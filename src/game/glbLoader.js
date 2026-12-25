import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import kaelenAnimatedUrl from '../../assets/models/kaelen-animated.glb?url';
import { GEO, angleToYaw, toWorldX, toWorldZ } from './models3d.js';
import { applyDaggerBoneOverlay, computeDaggerOverlayPose } from './daggerRigAnim.js';

export const HERO_GLB_MODELS = {
    kaelen: {
        url: kaelenAnimatedUrl,
        height: 2.35,
        yawOffset: 0,
        attachDaggers: true,
        useDaggerCombo: true
    }
};

const loader = new GLTFLoader();
const rigPromiseCache = new Map();

function countSceneTriangles(object) {
    let tris = 0;
    object.traverse(child => {
        if (!child.isMesh || !child.geometry) return;
        const geom = child.geometry;
        if (geom.index) tris += geom.index.count / 3;
        else if (geom.attributes.position) tris += geom.attributes.position.count / 3;
    });
    return Math.round(tris);
}

function collectMeshMaterials(object) {
    const seen = new Set();
    const entries = [];
    object.traverse(child => {
        if (!child.isMesh) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(mat => {
            if (!mat || seen.has(mat)) return;
            seen.add(mat);
            entries.push({
                mat,
                baseEmissive: mat.emissive ? mat.emissive.getHex() : 0x000000,
                baseEmissiveIntensity: mat.emissiveIntensity ?? 0,
                baseTransparent: Boolean(mat.transparent),
                baseOpacity: mat.opacity ?? 1
            });
        });
    });
    return entries;
}

export function pickAnimationClip(clips, keywords) {
    return clips.find(clip => {
        const lower = (clip.name || '').toLowerCase();
        return keywords.some(word => lower.includes(word));
    }) || null;
}

// Attaches stylized obsidian + glowing energy daggers directly onto LeftHand & RightHand skeleton bones.
function attachHandDaggers(model, accentHex) {
    const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.25,
        metalness: 0.85
    });
    const edgeMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.3,
        roughness: 0.2,
        metalness: 0.4
    });
    const hiltMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.7
    });

    const createDagger = isLeft => {
        const group = new THREE.Group();
        // Classic forward assassin dagger grip: blade projects cleanly forward-outward from palm so both daggers read clearly.
        group.position.set(isLeft ? -0.015 : 0.015, 0.08, 0.025);
        group.rotation.set(-Math.PI * 0.42, 0, isLeft ? 0.18 : -0.18);

        const hilt = new THREE.Mesh(GEO.cyl, hiltMat);
        hilt.scale.set(0.016, 0.12, 0.016);
        group.add(hilt);

        const guard = new THREE.Mesh(GEO.box, hiltMat);
        guard.position.y = 0.065;
        guard.scale.set(0.095, 0.018, 0.026);
        group.add(guard);

        const core = new THREE.Mesh(GEO.box, bladeMat);
        core.position.y = 0.27;
        core.scale.set(0.044, 0.38, 0.012);
        group.add(core);

        const edge = new THREE.Mesh(GEO.box, edgeMat);
        edge.position.set(0, 0.28, 0);
        edge.scale.set(0.056, 0.35, 0.007);
        group.add(edge);

        const tip = new THREE.Mesh(GEO.cone, edgeMat);
        tip.position.y = 0.51;
        tip.scale.set(0.03, 0.12, 0.012);
        group.add(tip);

        return group;
    };

    const leftHand = model.getObjectByName('LeftHand');
    const rightHand = model.getObjectByName('RightHand');
    if (leftHand) leftHand.add(createDagger(true));
    if (rightHand) rightHand.add(createDagger(false));

    return edgeMat;
}

function measureModelBounds(model) {
    model.updateMatrixWorld(true);
    const box = new THREE.Box3();
    let hasBounds = false;

    model.traverse(child => {
        if (!child.isMesh) return;
        if (child.isSkinnedMesh) {
            child.computeBoundingBox();
            if (child.boundingBox && !child.boundingBox.isEmpty()) {
                const temp = child.boundingBox.clone().applyMatrix4(child.matrixWorld);
                box.union(temp);
                hasBounds = true;
            }
        } else {
            box.expandByObject(child);
            hasBounds = true;
        }
    });

    if (!hasBounds || box.isEmpty()) {
        box.setFromObject(model);
    }
    return box;
}

function buildGlbRig(gltf, hero, config) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const model = gltf.scene;
    const accentHex = hero?.colors?.accent ?? 0x35e8ff;

    // 1. Set up AnimationMixer first so SkinnedMesh evaluates in its true upright Idle pose before measuring bounds.
    let mixer = null;
    let activeAction = null;
    const actions = {};
    if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        const idleClip = pickAnimationClip(gltf.animations, ['idle', 'stand', 'breath']) || gltf.animations[0];
        const runClip = pickAnimationClip(gltf.animations, ['run', 'walk', 'move', 'sprint', 'jog']) || idleClip;
        const attackClip = pickAnimationClip(gltf.animations, ['attack', 'slash', 'combo', 'punch', 'hit', 'strike']) || null;
        const dashClip = pickAnimationClip(gltf.animations, ['dash', 'roll', 'dodge', 'evade']) || runClip;
        if (idleClip) actions.idle = mixer.clipAction(idleClip);
        if (runClip) actions.run = mixer.clipAction(runClip);
        if (attackClip) actions.attack = mixer.clipAction(attackClip);
        if (dashClip) actions.dash = mixer.clipAction(dashClip);
        if (actions.idle) {
            actions.idle.play();
            activeAction = actions.idle;
            mixer.update(0);
        }
    }

    // 2. Normalize height & plant soles cleanly on y = 0
    const box = measureModelBounds(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetHeight = config.height || 2.35;
    const safeHeight = size.y > 0.4 ? size.y : 1.9;
    const scale = targetHeight / safeHeight;
    model.scale.setScalar(scale);
    model.position.set(
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale
    );
    if (config.yawOffset) model.rotation.y = config.yawOffset;

    const triCount = countSceneTriangles(model);
    const allowMeshShadow = triCount <= 80000;
    model.traverse(child => {
        if (!child.isMesh) return;
        child.castShadow = allowMeshShadow;
        child.receiveShadow = true;
        if (child.isSkinnedMesh) child.frustumCulled = false;
    });
    bodyGroup.add(model);

    const daggerEdgeMat = config.attachDaggers ? attachHandDaggers(model, accentHex) : null;

    if (!allowMeshShadow) {
        const shadowMat = new THREE.MeshBasicMaterial({
            color: 0x020617,
            transparent: true,
            opacity: 0.48,
            depthWrite: false
        });
        const shadowBlob = new THREE.Mesh(GEO.disc, shadowMat);
        shadowBlob.rotation.x = -Math.PI / 2;
        shadowBlob.position.y = 0.03;
        shadowBlob.scale.set(0.92, 0.92, 1);
        root.add(shadowBlob);
    }

    const auraMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const auraRing = new THREE.Mesh(GEO.ring, auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.06;
    auraRing.scale.set(1.12, 1.12, 1);
    root.add(auraRing);

    const slashMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
    });
    const slashMesh = new THREE.Mesh(GEO.slashArc, slashMat);
    slashMesh.rotation.x = -Math.PI / 2;
    slashMesh.rotation.z = -Math.PI / 2;
    slashMesh.position.y = 1.25;
    if (hero?.weapon === 'greatsword') slashMesh.scale.setScalar(1.3);
    root.add(slashMesh);

    const meshMaterials = collectMeshMaterials(model);
    const upperBones = config.useDaggerCombo ? {
        spine: model.getObjectByName('Spine02') || model.getObjectByName('Spine01') || model.getObjectByName('Spine'),
        leftArm: model.getObjectByName('LeftArm'),
        leftForeArm: model.getObjectByName('LeftForeArm'),
        rightArm: model.getObjectByName('RightArm'),
        rightForeArm: model.getObjectByName('RightForeArm')
    } : null;

    let attackHoldSec = 0;
    let prevAttacking = false;
    let attackAnimTime = -1;
    let attackAnimDur = 0.26;
    let attackAnimCombo = 0;
    let prevSwordArc = 0;

    const rig = {
        isGlb: true,
        root,
        bodyGroup,
        auraRing,
        auraMat,
        slashMesh,
        slashMat,
        baseAccentHex: accentHex,
        defaultAccentHex: accentHex,
        triCount,
        setAuraColor(hex) {
            const color = hex ?? this.baseAccentHex;
            this.auraMat.color.setHex(color);
            if (daggerEdgeMat) {
                daggerEdgeMat.color.setHex(color);
                daggerEdgeMat.emissive.setHex(color);
            }
            this.defaultAccentHex = color;
        },
        update(state, step = 1) {
            const {
                x, y, angle, animPhase = 0, moving = false, moveRatio = null,
                dashing = false, comboStep = 0, turnTilt = 0,
                attacking = false, stealth = false, hitFlash = false, swordArc = 0,
                skillAnimation = null, skillRatio = 0
            } = state;
            const dt = step / 60;
            const speedFactor = moveRatio !== null ? moveRatio : (moving ? 1 : 0);
            const slashDir = comboStep === 1 ? -1 : 1;

            this.root.position.set(toWorldX(x), 0, toWorldZ(y));
            this.root.rotation.y = angleToYaw(angle);
            this.auraRing.rotation.z += (dashing ? 0.1 : 0.022) * step;

            if (mixer) {
                if (config.useDaggerCombo) {
                    // Use real mocap Idle/Run for footwork + crisp 3-hit Dual-Dagger upper-body skeletal combo (replaces Punch_Combo_1).
                    if (swordArc > prevSwordArc + 0.15) {
                        attackAnimTime = 0;
                        attackAnimCombo = comboStep;
                        attackAnimDur = comboStep === 2 ? 0.36 : 0.26;
                    }
                    prevSwordArc = swordArc;
                    if (attackAnimTime >= 0) {
                        attackAnimTime += dt;
                        if (attackAnimTime >= attackAnimDur) attackAnimTime = -1;
                    }

                    const wanted = (dashing && actions.dash) ? actions.dash
                        : (speedFactor > 0.14 && actions.run) ? actions.run : actions.idle;
                    const fadeSec = dashing ? 0.08 : 0.14;
                    if (wanted) {
                        wanted.timeScale = wanted === actions.run
                            ? (dashing ? 1.5 : 0.72 + speedFactor * 0.58)
                            : 1;
                        if (wanted !== activeAction) {
                            if (activeAction) activeAction.fadeOut(fadeSec);
                            wanted.reset().fadeIn(fadeSec).play();
                            activeAction = wanted;
                        }
                    }
                    mixer.update(dt);

                    const overlayPose = computeDaggerOverlayPose({
                        attackProgress: attackAnimTime >= 0 ? attackAnimTime / attackAnimDur : -1,
                        comboStep: attackAnimCombo,
                        skillAnimation,
                        skillRatio,
                        dashing,
                        stealth,
                        moving: speedFactor > 0.14
                    });

                    this.bodyGroup.position.y = 0;
                    this.bodyGroup.rotation.x = dashing ? 0.18 : 0;
                    this.bodyGroup.rotation.y = overlayPose.spinY;
                    this.bodyGroup.rotation.z = dashing ? 0 : Math.max(-0.14, Math.min(0.14, -turnTilt * 0.75));
                    applyDaggerBoneOverlay(upperBones, this.bodyGroup, overlayPose);
                } else {
                    // Generic rigged GLB with its own weapon-matched attack clip
                    if (attacking && !prevAttacking) {
                        attackHoldSec = 0.48;
                    } else if (attacking) {
                        attackHoldSec = Math.max(attackHoldSec, 0.24);
                    } else if (attackHoldSec > 0) {
                        attackHoldSec = Math.max(0, attackHoldSec - dt);
                    }
                    prevAttacking = attacking;

                    let wanted = actions.idle;
                    let fadeSec = 0.16;
                    if (dashing && actions.dash) {
                        wanted = actions.dash;
                        fadeSec = 0.08;
                    } else if (attackHoldSec > 0 && actions.attack) {
                        wanted = actions.attack;
                        fadeSec = 0.1;
                    } else if (speedFactor > 0.14 && actions.run) {
                        wanted = actions.run;
                        fadeSec = 0.12;
                    }

                    if (wanted) {
                        if (wanted === actions.run) {
                            wanted.timeScale = dashing ? 1.5 : 0.72 + speedFactor * 0.58;
                        } else if (wanted === actions.attack) {
                            wanted.timeScale = 1.65;
                        } else {
                            wanted.timeScale = 1;
                        }
                        if (wanted !== activeAction) {
                            if (activeAction) activeAction.fadeOut(fadeSec);
                            wanted.reset().fadeIn(fadeSec).play();
                            activeAction = wanted;
                        }
                    }
                    mixer.update(dt);

                    this.bodyGroup.position.y = 0;
                    this.bodyGroup.rotation.x = dashing ? 0.2 : 0;
                    this.bodyGroup.rotation.y = 0;
                    this.bodyGroup.rotation.z = dashing ? 0 : Math.max(-0.14, Math.min(0.14, -turnTilt * 0.75));
                }
            } else {
                this.bodyGroup.position.y = Math.sin(animPhase * 0.22) * 0.03;
                this.bodyGroup.rotation.x = dashing ? 0.34 : speedFactor * 0.14;
                this.bodyGroup.rotation.y = attacking ? Math.sin(Math.min(1, swordArc) * Math.PI) * 0.45 * slashDir : 0;
                this.bodyGroup.rotation.z = dashing ? 0 : Math.max(-0.16, Math.min(0.16, -turnTilt * 0.9));
            }

            if (swordArc > 0) {
                this.slashMesh.visible = true;
                this.slashMat.opacity = Math.min(0.95, swordArc * 1.0);
                this.slashMat.color.setHex(stealth ? 0xc084fc : (comboStep === 2 ? 0xfbbf24 : this.defaultAccentHex));
                const sweep = (1 - swordArc) * 1.25 - 0.6;
                this.slashMesh.rotation.x = -Math.PI / 2 + (comboStep === 0 ? 0.38 : comboStep === 1 ? -0.38 : 0.1);
                this.slashMesh.rotation.z = -Math.PI / 2 + sweep * slashDir;
                this.slashMesh.scale.setScalar(comboStep === 2 ? 1.42 : 1.08);
            } else {
                this.slashMesh.visible = false;
            }

            for (let i = 0; i < meshMaterials.length; i++) {
                const entry = meshMaterials[i];
                const { mat } = entry;
                if (mat.emissive) {
                    if (hitFlash) {
                        mat.emissive.setHex(0xffffff);
                        mat.emissiveIntensity = 1.4;
                    } else if (stealth) {
                        mat.emissive.setHex(0x9333ea);
                        mat.emissiveIntensity = 0.7;
                    } else {
                        mat.emissive.setHex(entry.baseEmissive);
                        mat.emissiveIntensity = entry.baseEmissiveIntensity;
                    }
                }
                const targetOpacity = stealth ? 0.45 : entry.baseOpacity;
                if (mat.opacity !== targetOpacity) {
                    mat.transparent = stealth || entry.baseTransparent;
                    mat.opacity = targetOpacity;
                }
            }
        },
        dispose() {}
    };

    return rig;
}

export function hasHeroGlbModel(heroId) {
    return Boolean(HERO_GLB_MODELS[heroId]);
}

export function loadHeroGlbRig(hero) {
    if (!hero || !HERO_GLB_MODELS[hero.id]) return Promise.resolve(null);
    if (rigPromiseCache.has(hero.id)) return rigPromiseCache.get(hero.id);

    const config = HERO_GLB_MODELS[hero.id];
    const promise = new Promise(resolve => {
        loader.load(
            config.url,
            gltf => resolve(buildGlbRig(gltf, hero, config)),
            undefined,
            error => {
                console.warn(`Không thể nạp model 3D ${hero.id}; dùng model mặc định.`, error);
                rigPromiseCache.delete(hero.id);
                resolve(null);
            }
        );
    });
    rigPromiseCache.set(hero.id, promise);
    return promise;
}
