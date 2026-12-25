import * as THREE from 'three';
import {
    BIOME_THEMES,
    GEO,
    WORLD_SCALE,
    angleToYaw,
    animateCharacterRig,
    createCharacterRig,
    createCorpseMesh,
    createObstacleMesh,
    createResourceMesh,
    createTerrainGroup,
    toWorldX,
    toWorldZ
} from './models3d.js';
import { loadHeroGlbRig } from './glbLoader.js';

const MAX_PARTICLES = 360;
const MAX_PROJECTILES = 64;
const MAX_LIGHTNING = 24;
const MAX_TELEGRAPHS = 24;
const MAX_TRAILS = 24;

export function createScene3D(canvas, overlayCanvas) {
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });
    } catch (error) {
        console.warn('WebGL không khả dụng; chuyển về chế độ Canvas 2D.', error);
        return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const overlayCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 220);

    // Core lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0x5eead4, 0x0b261d, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.6);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 95;
    const shadowBound = 32;
    sunLight.shadow.camera.left = -shadowBound;
    sunLight.shadow.camera.right = shadowBound;
    sunLight.shadow.camera.top = shadowBound;
    sunLight.shadow.camera.bottom = -shadowBound;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const playerLight = new THREE.PointLight(0x35e8ff, 3.6, 18, 1.4);
    scene.add(playerLight);

    const bossLight = new THREE.PointLight(0xf15dff, 0, 24, 1.3);
    scene.add(bossLight);

    // Dynamic world containers
    const worldGroup = new THREE.Group();
    const entityGroup = new THREE.Group();
    const fxGroup = new THREE.Group();
    scene.add(worldGroup, entityGroup, fxGroup);

    // Active playable Hero persistent rig (supports procedural fallback + async Meshy GLB swap)
    let playerRig = createCharacterRig({ type: 'hunter', radius: 22 });
    let heroAuraOverride = null;
    let heroSwapToken = 0;
    entityGroup.add(playerRig.root);

    // Tracked entity maps
    let terrainHandle = null;
    const obstacleMeshes = [];
    const resourceMap = new Map();
    const enemyMap = new Map();
    const shadowMap = new Map();
    const corpseMap = new Map();

    // Pooled instanced particles (single GPU draw call for up to 360 particles)
    const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const particleMesh = new THREE.InstancedMesh(GEO.octa, particleMat, MAX_PARTICLES);
    particleMesh.frustumCulled = false;
    particleMesh.count = 0;
    const initColor = new THREE.Color(0xffffff);
    const dummyObj = new THREE.Object3D();
    for (let i = 0; i < MAX_PARTICLES; i++) {
        particleMesh.setColorAt(i, initColor);
        particleMesh.setMatrixAt(i, dummyObj.matrix);
    }
    fxGroup.add(particleMesh);

    // Pooled projectiles
    const projectilePool = [];
    for (let i = 0; i < MAX_PROJECTILES; i++) {
        const group = new THREE.Group();
        group.visible = false;
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const glowMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.42
        });
        const orb = new THREE.Mesh(GEO.sphere, coreMat);
        const orbGlow = new THREE.Mesh(GEO.sphere, glowMat);
        orbGlow.scale.setScalar(1.9);
        const arrowShaft = new THREE.Mesh(GEO.box, coreMat);
        arrowShaft.scale.set(0.1, 0.1, 1.25);
        const arrowHead = new THREE.Mesh(GEO.cone, glowMat);
        arrowHead.scale.set(0.28, 0.45, 0.28);
        arrowHead.rotation.x = Math.PI / 2;
        arrowHead.position.z = 0.72;
        group.add(orb, orbGlow, arrowShaft, arrowHead);
        group.userData = { orb, orbGlow, arrowShaft, arrowHead, coreMat, glowMat };
        fxGroup.add(group);
        projectilePool.push(group);
    }

    // Pooled 3D lightning bolts
    const lightningPool = [];
    for (let i = 0; i < MAX_LIGHTNING; i++) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3));
        const mat = new THREE.LineBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 1 });
        const line = new THREE.Line(geo, mat);
        line.visible = false;
        line.frustumCulled = false;
        fxGroup.add(line);
        lightningPool.push(line);
    }

    // Pooled 3D ground telegraph indicators
    const telegraphPool = [];
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
        const group = new THREE.Group();
        group.visible = false;
        const fillMat = new THREE.MeshBasicMaterial({
            color: 0xfb7185,
            transparent: true,
            opacity: 0.2,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xfb7185,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const disc = new THREE.Mesh(GEO.disc, fillMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.y = 0.07;
        const ring = new THREE.Mesh(GEO.ring, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.09;
        group.add(disc, ring);
        group.userData = { disc, ring, fillMat, ringMat };
        fxGroup.add(group);
        telegraphPool.push(group);
    }

    // Pooled 3D phantom motion trails
    const trailPool = [];
    for (let i = 0; i < MAX_TRAILS; i++) {
        const mat = new THREE.MeshBasicMaterial({
            color: 0x35e8ff,
            transparent: true,
            opacity: 0.35,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(GEO.cylTaper, mat);
        mesh.scale.set(0.9, 1.9, 0.7);
        mesh.visible = false;
        fxGroup.add(mesh);
        trailPool.push(mesh);
    }

    // Reusable math scratch objects (zero per-frame allocations)
    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const ndcPointer = new THREE.Vector2();
    const hitPoint = new THREE.Vector3();
    const projectVec = new THREE.Vector3();
    const tempColor = new THREE.Color();
    const cameraTarget = new THREE.Vector3();
    const smoothFocus = new THREE.Vector3();
    const smoothLead = new THREE.Vector3();
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();
    const smoothLookAt = new THREE.Vector3();
    let hasCameraInit = false;
    let zoomFactor = 1.0;
    let currentFov = 42;
    let viewWidth = window.innerWidth;
    let viewHeight = window.innerHeight;
    let lobbyOrbitAngle = 0.18;
    let lobbyPoseTimer = 0;
    let lobbyComboStep = 2;

    function clearTrackedMap(map) {
        map.forEach(entry => {
            const obj = entry.root || entry;
            entityGroup.remove(obj);
            if (typeof entry.dispose === 'function') entry.dispose();
            else if (obj.userData && typeof obj.userData.dispose === 'function') obj.userData.dispose();
        });
        map.clear();
    }

    function clearDungeonWorld() {
        if (terrainHandle) {
            worldGroup.remove(terrainHandle.group);
            terrainHandle.dispose();
            terrainHandle = null;
        }
        obstacleMeshes.forEach(mesh => {
            worldGroup.remove(mesh);
            if (mesh.userData && typeof mesh.userData.dispose === 'function') mesh.userData.dispose();
        });
        obstacleMeshes.length = 0;
        resourceMap.forEach(mesh => {
            worldGroup.remove(mesh);
            if (mesh.userData && typeof mesh.userData.dispose === 'function') mesh.userData.dispose();
        });
        resourceMap.clear();
        clearTrackedMap(enemyMap);
        clearTrackedMap(shadowMap);
        clearTrackedMap(corpseMap);
        hasCameraInit = false;
    }

    function applyBiomeLighting(biome) {
        const theme = BIOME_THEMES[biome] || BIOME_THEMES.forest;
        scene.background = new THREE.Color(theme.bg);
        scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity);
        sunLight.color.setHex(theme.sunColor);
        sunLight.intensity = theme.sunIntensity;
        hemiLight.color.setHex(theme.hemiSky);
        hemiLight.groundColor.setHex(theme.hemiGround);
    }

    function loadDungeon({ worldWidth, worldHeight, biome, obstacles, resources }) {
        clearDungeonWorld();
        applyBiomeLighting(biome);
        terrainHandle = createTerrainGroup(worldWidth, worldHeight, biome);
        worldGroup.add(terrainHandle.group);

        obstacles.forEach(obstacle => {
            const mesh = createObstacleMesh(obstacle);
            worldGroup.add(mesh);
            obstacleMeshes.push(mesh);
        });

        resources.forEach(node => {
            const mesh = createResourceMesh(node);
            worldGroup.add(mesh);
            resourceMap.set(node, mesh);
        });
    }

    function resize(width, height) {
        viewWidth = Math.max(1, width);
        viewHeight = Math.max(1, height);
        camera.aspect = viewWidth / viewHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(viewWidth, viewHeight, false);
        if (overlayCanvas) {
            overlayCanvas.width = viewWidth;
            overlayCanvas.height = viewHeight;
        }
    }

    function handleWheel(deltaY) {
        zoomFactor = Math.max(0.72, Math.min(1.38, zoomFactor + Math.sign(deltaY) * 0.08));
    }

    function screenToWorld(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndcPointer, camera);
        const intersected = raycaster.ray.intersectPlane(groundPlane, hitPoint);
        if (!intersected) return null;
        return {
            x: hitPoint.x / WORLD_SCALE,
            y: hitPoint.z / WORLD_SCALE
        };
    }

    function projectToScreen(wx, wy, wz) {
        projectVec.set(wx, wy, wz).project(camera);
        if (projectVec.z < -1 || projectVec.z > 1) return null;
        return {
            x: (projectVec.x * 0.5 + 0.5) * viewWidth,
            y: (-projectVec.y * 0.5 + 0.5) * viewHeight
        };
    }

    function syncCollection(items, map, factory) {
        const active = new Set(items);
        for (const [key, entry] of map.entries()) {
            if (!active.has(key)) {
                const obj = entry.root || entry;
                entityGroup.remove(obj);
                if (typeof entry.dispose === 'function') entry.dispose();
                else if (obj.userData && typeof obj.userData.dispose === 'function') obj.userData.dispose();
                map.delete(key);
            }
        }
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!map.has(item)) {
                const created = factory(item);
                entityGroup.add(created.root || created);
                map.set(item, created);
            }
        }
    }

    function renderOverlay(state) {
        if (!overlayCtx) return;
        overlayCtx.clearRect(0, 0, viewWidth, viewHeight);
        if (state.gameState !== 'playing') return;

        overlayCtx.textAlign = 'center';

        // Shadow soldier overhead bars & mining status
        for (let i = 0; i < state.shadowSoldiers.length; i++) {
            const shadow = state.shadowSoldiers[i];
            const pos = projectToScreen(toWorldX(shadow.x), 3.0, toWorldZ(shadow.y));
            if (!pos || pos.x < -80 || pos.x > viewWidth + 80 || pos.y < -40 || pos.y > viewHeight + 40) continue;

            const barW = 42;
            overlayCtx.fillStyle = 'rgba(2, 6, 23, 0.88)';
            overlayCtx.fillRect(Math.round(pos.x - barW / 2), Math.round(pos.y), barW, 5);
            overlayCtx.fillStyle = '#c084fc';
            overlayCtx.fillRect(Math.round(pos.x - barW / 2), Math.round(pos.y), Math.round(barW * Math.max(0, shadow.hp / shadow.maxHp)), 4);

            overlayCtx.font = 'bold 11px Rajdhani, sans-serif';
            overlayCtx.lineWidth = 3;
            overlayCtx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
            const label = `${shadow.displayName} LV.${shadow.level}`;
            overlayCtx.strokeText(label, pos.x, pos.y - 4);
            overlayCtx.fillStyle = '#f0d9ff';
            overlayCtx.fillText(label, pos.x, pos.y - 4);

            if (shadow.isMining) {
                const foot = projectToScreen(toWorldX(shadow.x), 0.3, toWorldZ(shadow.y));
                if (foot) {
                    overlayCtx.strokeText('KHAI THÁC', foot.x, foot.y + 18);
                    overlayCtx.fillStyle = '#86efac';
                    overlayCtx.fillText('KHAI THÁC', foot.x, foot.y + 18);
                }
            }
        }

        // Enemy & Boss overhead bars & telegraph warnings
        for (let i = 0; i < state.enemies.length; i++) {
            const enemy = state.enemies[i];
            const barHeight = enemy.isBoss ? 5.2 : 3.2;
            const pos = projectToScreen(toWorldX(enemy.x), barHeight, toWorldZ(enemy.y));
            if (pos && pos.x >= -100 && pos.x <= viewWidth + 100 && pos.y >= -50 && pos.y <= viewHeight + 50) {
                const barW = enemy.isBoss ? 84 : 48;
                overlayCtx.fillStyle = 'rgba(2, 6, 23, 0.92)';
                overlayCtx.fillRect(Math.round(pos.x - barW / 2), Math.round(pos.y), barW, 6);
                overlayCtx.fillStyle = enemy.color || '#fb7185';
                overlayCtx.fillRect(Math.round(pos.x - barW / 2), Math.round(pos.y), Math.round(barW * Math.max(0, enemy.hp / enemy.maxHp)), 5);

                overlayCtx.font = enemy.isBoss ? 'bold 12px "Courier New", monospace' : 'bold 10px "Courier New", monospace';
                overlayCtx.lineWidth = 3;
                overlayCtx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
                const title = enemy.isBoss ? '◆ THỦ LĨNH ◆' : enemy.name;
                overlayCtx.strokeText(title, pos.x, pos.y - 5);
                overlayCtx.fillStyle = enemy.isBoss ? '#fde68a' : '#f8fafc';
                overlayCtx.fillText(title, pos.x, pos.y - 5);
            }

            if (enemy.castTimer > 0) {
                const warn = projectToScreen(toWorldX(enemy.castX), 1.4, toWorldZ(enemy.castY));
                if (warn) {
                    const text = `${enemy.castName} · ${(enemy.castTimer / 60).toFixed(1)}s`;
                    overlayCtx.font = 'bold 12px "Courier New", monospace';
                    overlayCtx.lineWidth = 3;
                    overlayCtx.strokeStyle = 'rgba(2, 6, 23, 0.95)';
                    overlayCtx.strokeText(text, warn.x, warn.y);
                    overlayCtx.fillStyle = '#fef3c7';
                    overlayCtx.fillText(text, warn.x, warn.y);
                }
            }
        }

        // Nearby THU PHỤC corpse prompts
        for (let i = 0; i < state.corpses.length; i++) {
            const corpse = state.corpses[i];
            if (Math.hypot(corpse.x - state.player.x, corpse.y - state.player.y) > 135) continue;
            const pos = projectToScreen(toWorldX(corpse.x), corpse.isBoss ? 3.4 : 2.3, toWorldZ(corpse.y));
            if (!pos) continue;
            overlayCtx.font = 'bold 12px Orbitron, sans-serif';
            overlayCtx.lineWidth = 3;
            overlayCtx.strokeStyle = 'rgba(15, 5, 35, 0.95)';
            const prompt = corpse.failed ? '[E] THU PHỤC LẠI (QC)' : corpse.isBoss ? '[E] THU PHỤC THỦ LĨNH' : '[E] THU PHỤC';
            overlayCtx.strokeText(prompt, pos.x, pos.y);
            overlayCtx.fillStyle = '#d8b4fe';
            overlayCtx.fillText(prompt, pos.x, pos.y);
        }

        // Floating damage & status numbers
        for (let i = 0; i < state.floatingTexts.length; i++) {
            const ft = state.floatingTexts[i];
            const anchorY = ft.startY ?? ft.y;
            const rise = (anchorY - ft.y) * 0.045;
            const pos = projectToScreen(toWorldX(ft.x), 2.5 + rise, toWorldZ(anchorY));
            if (!pos) continue;
            overlayCtx.save();
            overlayCtx.globalAlpha = Math.max(0, Math.min(1, ft.life / 50));
            overlayCtx.font = ft.isCrit ? '900 19px Orbitron, sans-serif' : '700 15px Rajdhani, sans-serif';
            overlayCtx.lineWidth = 3.5;
            overlayCtx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
            overlayCtx.strokeText(ft.text, pos.x, pos.y);
            overlayCtx.fillStyle = ft.color;
            overlayCtx.fillText(ft.text, pos.x, pos.y);
            overlayCtx.restore();
        }
    }

    function render(state, step = 1) {
        const { player, enemies, shadowSoldiers, corpses, resourceNodes, particles, combatEffects, projectiles, screenShakeTime, screenShakeIntensity, gameState } = state;

        // 1. Update active Hero 3D rig (Meshy GLB or procedural) & aura light
        if (lobbyPoseTimer > 0) lobbyPoseTimer = Math.max(0, lobbyPoseTimer - step);
        const isLobbyView = gameState === 'lobby';
        const heroState = {
            x: player.x,
            y: player.y,
            angle: isLobbyView ? Math.PI / 2 : (player.visualAngle ?? player.angle),
            animPhase: isLobbyView ? performance.now() * 0.004 : player.cloakAnim,
            moving: isLobbyView ? false : player.isMoving,
            moveRatio: isLobbyView ? 0 : (player.moveRatio ?? (player.isMoving ? 1 : 0)),
            dashing: isLobbyView ? false : (player.dashTime > 0),
            comboStep: isLobbyView ? lobbyComboStep : (player.activeComboStep ?? 0),
            turnTilt: isLobbyView ? 0 : (player.turnTilt || 0),
            attacking: isLobbyView ? lobbyPoseTimer > 8 : (player.swordArc > 0 || player.skillAnimationTimer > 0),
            stealth: isLobbyView ? false : player.stealthTimer > 0,
            hitFlash: isLobbyView ? false : player.hitFlash > 0,
            swordArc: isLobbyView ? Math.max(0, lobbyPoseTimer / 22) : player.swordArc,
            skillAnimation: isLobbyView ? null : player.skillAnimation,
            skillRatio: isLobbyView ? 0 : Math.min(1, (player.skillAnimationTimer || 0) / 30)
        };
        if (playerRig.isGlb) {
            playerRig.update(heroState, step);
        } else {
            animateCharacterRig(playerRig, heroState);
        }

        const px = toWorldX(player.x);
        const pz = toWorldZ(player.y);
        playerLight.position.set(px, 2.5, pz);
        if (player.skillAnimation === 'rulerAuthority') {
            playerLight.color.setHex(0x67e8f9);
            playerLight.intensity = 6.5;
        } else if (player.stealthTimer > 0 || player.skillAnimation === 'shadowExtraction') {
            playerLight.color.setHex(0xc084fc);
            playerLight.intensity = 4.6;
        } else {
            playerLight.color.setHex(playerRig.defaultAccentHex);
            playerLight.intensity = 3.8;
        }

        // 2. Sync & animate enemies + boss point light
        syncCollection(enemies, enemyMap, enemy => createCharacterRig({
            type: enemy.type,
            isShadow: false,
            isBoss: enemy.isBoss,
            radius: enemy.radius
        }));

        let activeBoss = null;
        let telegraphIdx = 0;
        for (let i = 0; i < enemies.length; i++) {
            const enemy = enemies[i];
            const rig = enemyMap.get(enemy);
            animateCharacterRig(rig, {
                x: enemy.x,
                y: enemy.y,
                angle: enemy.angle,
                animPhase: enemy.wingAnim,
                moving: enemy.isAggroed,
                attacking: enemy.castTimer > 0 || enemy.attackCooldown > 40,
                hitFlash: enemy.hitFlash > 0
            });
            if (enemy.isBoss) activeBoss = enemy;

            if (enemy.castTimer > 0 && telegraphIdx < MAX_TELEGRAPHS) {
                const tg = telegraphPool[telegraphIdx++];
                tg.visible = true;
                tg.position.set(toWorldX(enemy.castX), 0, toWorldZ(enemy.castY));
                const radius3D = enemy.castRadius * WORLD_SCALE;
                const progress = 1 - enemy.castTimer / Math.max(1, enemy.castDuration || 36);
                const pulseScale = radius3D * (0.65 + progress * 0.35);
                tg.userData.disc.scale.set(pulseScale, pulseScale, 1);
                tg.userData.ring.scale.set(radius3D, radius3D, 1);
                const warnHex = enemy.type === 'mage' ? 0xdf83ff
                    : enemy.type === 'archer' ? 0xcaff58
                        : enemy.type === 'wraith' ? 0xc4b5fd : 0xff557d;
                tg.userData.fillMat.color.setHex(warnHex);
                tg.userData.ringMat.color.setHex(warnHex);
            }
        }
        for (let i = telegraphIdx; i < MAX_TELEGRAPHS; i++) telegraphPool[i].visible = false;

        if (activeBoss) {
            bossLight.position.set(toWorldX(activeBoss.x), 3.6, toWorldZ(activeBoss.y));
            bossLight.color.set(activeBoss.color || '#f15dff');
            bossLight.intensity = 5.2;
        } else {
            bossLight.intensity = 0;
        }

        // 3. Sync & animate shadow soldiers
        syncCollection(shadowSoldiers, shadowMap, shadow => createCharacterRig({
            type: shadow.type,
            isShadow: true,
            isBoss: false,
            radius: shadow.radius
        }));
        for (let i = 0; i < shadowSoldiers.length; i++) {
            const shadow = shadowSoldiers[i];
            const rig = shadowMap.get(shadow);
            animateCharacterRig(rig, {
                x: shadow.x,
                y: shadow.y,
                angle: shadow.angle,
                animPhase: shadow.animFrame * 0.28,
                moving: !shadow.isMining,
                attacking: shadow.attackCooldown > 42 || shadow.isMining,
                hitFlash: shadow.hitFlash > 0
            });
        }

        // 4. Sync & animate corpses
        syncCollection(corpses, corpseMap, createCorpseMesh);
        corpseMap.forEach(mesh => {
            mesh.userData.outerRing.rotation.z += 0.04 * step;
            mesh.userData.pillar.rotation.y += 0.03 * step;
            const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.14;
            mesh.userData.outerRing.scale.set(1.5 * pulse, 1.5 * pulse, 1);
        });

        // 5. Update resource nodes visibility & spin
        for (let i = 0; i < resourceNodes.length; i++) {
            const node = resourceNodes[i];
            const mesh = resourceMap.get(node);
            if (!mesh) continue;
            mesh.visible = node.amount > 0;
            if (!mesh.visible) continue;
            mesh.userData.spinner.rotation.y += 0.025 * step;
            mesh.userData.spinner.position.y = 0.85 + Math.sin(node.pulse) * 0.14;
            const haloScale = 0.95 + Math.sin(node.pulse) * 0.12;
            mesh.userData.halo.scale.set(haloScale, haloScale, 1);
        }

        // 6. Update pooled 3D projectiles
        const projCount = Math.min(projectiles.length, MAX_PROJECTILES);
        for (let i = 0; i < projCount; i++) {
            const p = projectiles[i];
            const mesh = projectilePool[i];
            mesh.visible = true;
            mesh.position.set(toWorldX(p.x), 1.3, toWorldZ(p.y));
            mesh.rotation.y = angleToYaw(p.angle);
            const isArrow = p.style === 'arrow';
            mesh.userData.orb.visible = !isArrow;
            mesh.userData.orbGlow.visible = !isArrow;
            mesh.userData.arrowShaft.visible = isArrow;
            mesh.userData.arrowHead.visible = isArrow;
            mesh.userData.glowMat.color.set(p.color || '#38bdf8');
            if (!isArrow) {
                const s = Math.max(0.35, p.radius * WORLD_SCALE * 1.1);
                mesh.userData.orb.scale.setScalar(s);
                mesh.userData.orbGlow.scale.setScalar(s * 1.85);
            }
        }
        for (let i = projCount; i < MAX_PROJECTILES; i++) projectilePool[i].visible = false;

        // 7. Update pooled 3D lightning bolts
        const boltCount = Math.min(combatEffects.length, MAX_LIGHTNING);
        for (let i = 0; i < boltCount; i++) {
            const bolt = combatEffects[i];
            const line = lightningPool[i];
            const points = bolt.points || [];
            const usable = Math.min(points.length, 24);
            if (usable < 2) {
                line.visible = false;
                continue;
            }
            const arr = line.geometry.attributes.position.array;
            for (let j = 0; j < usable; j++) {
                arr[j * 3] = toWorldX(points[j].x);
                arr[j * 3 + 1] = 1.35 + Math.sin((j / (usable - 1)) * Math.PI) * 0.9;
                arr[j * 3 + 2] = toWorldZ(points[j].y);
            }
            line.geometry.setDrawRange(0, usable);
            line.geometry.attributes.position.needsUpdate = true;
            line.material.color.set(bolt.color || '#67e8f9');
            line.material.opacity = Math.max(0, bolt.life / bolt.maxLife);
            line.visible = true;
        }
        for (let i = boltCount; i < MAX_LIGHTNING; i++) lightningPool[i].visible = false;

        // 8. Update pooled 3D phantom trails
        const trails = player.phantomTrails || [];
        const trailCount = Math.min(trails.length, MAX_TRAILS);
        for (let i = 0; i < trailCount; i++) {
            const tr = trails[i];
            const mesh = trailPool[i];
            mesh.visible = tr.life > 0;
            mesh.position.set(toWorldX(tr.x), 1.0, toWorldZ(tr.y));
            mesh.rotation.y = angleToYaw(tr.angle);
            mesh.material.color.set(tr.color || '#35e8ff');
            mesh.material.opacity = Math.max(0, (tr.life / 18) * 0.45);
        }
        for (let i = trailCount; i < MAX_TRAILS; i++) trailPool[i].visible = false;

        // 9. Update instanced 3D particles in 1 draw call
        const pCount = Math.min(particles.length, MAX_PARTICLES);
        for (let i = 0; i < pCount; i++) {
            const p = particles[i];
            const progress = 1 - Math.max(0, p.life / p.maxLife);
            const yPos = p.shape === 'flame'
                ? 0.45 + progress * 2.8
                : 1.15 + Math.sin(progress * Math.PI) * 1.1;
            const s = Math.max(0.08, p.size * WORLD_SCALE * 1.35 * (1 - progress * 0.65));
            dummyObj.position.set(toWorldX(p.x), yPos, toWorldZ(p.y));
            dummyObj.scale.set(
                p.shape === 'spark' ? s * 1.8 : s,
                p.shape === 'flame' ? s * 1.5 : s,
                s
            );
            dummyObj.rotation.set(progress * 4, progress * 6, 0);
            dummyObj.updateMatrix();
            particleMesh.setMatrixAt(i, dummyObj.matrix);
            tempColor.set(p.color || '#ffffff');
            particleMesh.setColorAt(i, tempColor);
        }
        particleMesh.count = pCount;
        particleMesh.instanceMatrix.needsUpdate = true;
        if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

        // 10. Smooth 3/4 Action-RPG Camera with Directional Look-Ahead & Dash FOV Kick
        const leadAlpha = 1 - Math.exp(-0.1 * step);
        const targetLeadX = gameState === 'playing' ? (player.vx || 0) * 0.52 : 0;
        const targetLeadZ = gameState === 'playing' ? (player.vy || 0) * 0.52 : 0;
        smoothLead.x += (targetLeadX - smoothLead.x) * leadAlpha;
        smoothLead.z += (targetLeadZ - smoothLead.z) * leadAlpha;

        cameraTarget.set(px + smoothLead.x, 0.8, pz + smoothLead.z);
        if (!hasCameraInit) {
            smoothFocus.copy(cameraTarget);
        } else {
            const lerpAlpha = 1 - Math.exp(-0.2 * step);
            smoothFocus.lerp(cameraTarget, lerpAlpha);
        }

        const targetFov = (gameState === 'playing' && player.dashTime > 0) ? 45.8 : 42;
        if (Math.abs(targetFov - currentFov) > 0.04) {
            currentFov += (targetFov - currentFov) * (1 - Math.exp(-0.22 * step));
            camera.fov = currentFov;
            camera.updateProjectionMatrix();
        }

        if (gameState === 'lobby') {
            const sway = Math.sin(performance.now() * 0.00055) * 0.16;
            const viewAngle = lobbyOrbitAngle + sway;
            const isPortrait = camera.aspect < 1;
            const orbitRadius = isPortrait ? 10.6 : 7.8;
            const orbitHeight = isPortrait ? 4.2 : 3.4;
            desiredCamPos.set(
                smoothFocus.x + Math.sin(viewAngle) * orbitRadius,
                orbitHeight,
                smoothFocus.z + Math.cos(viewAngle) * orbitRadius
            );
            // Offset target slightly lower so the full 3D hero (ground ring to crown/wings) sits above the bottom CTA.
            desiredLookAt.set(smoothFocus.x, isPortrait ? 0.6 : 0.95, smoothFocus.z);
        } else {
            const shakeX = screenShakeTime > 0 ? (Math.random() - 0.5) * screenShakeIntensity * 0.09 : 0;
            const shakeZ = screenShakeTime > 0 ? (Math.random() - 0.5) * screenShakeIntensity * 0.09 : 0;
            const portraitBoost = camera.aspect < 1 ? 1 + (1 - camera.aspect) * 0.8 : 1;
            desiredCamPos.set(
                smoothFocus.x + shakeX,
                26 * zoomFactor * portraitBoost,
                smoothFocus.z + 21 * zoomFactor * portraitBoost + shakeZ
            );
            desiredLookAt.set(smoothFocus.x, 0.8, smoothFocus.z);
        }

        if (!hasCameraInit) {
            camera.position.copy(desiredCamPos);
            smoothLookAt.copy(desiredLookAt);
            hasCameraInit = true;
        } else {
            const camLerp = 1 - Math.exp(-0.14 * step);
            camera.position.lerp(desiredCamPos, camLerp);
            smoothLookAt.lerp(desiredLookAt, camLerp);
        }
        camera.lookAt(smoothLookAt);

        // Snap directional light shadow frustum to texel grid around Kaelen to prevent shadow shimmer
        const snapX = Math.round(smoothFocus.x * 2) / 2;
        const snapZ = Math.round(smoothFocus.z * 2) / 2;
        sunLight.position.set(snapX + 18, 34, snapZ + 14);
        sunLight.target.position.set(snapX, 0, snapZ);

        renderer.render(scene, camera);
        renderOverlay(state);
    }

    resize(window.innerWidth, window.innerHeight);

    function setHeroAura(hex) {
        heroAuraOverride = hex;
        if (playerRig.isGlb) {
            playerRig.setAuraColor(hex);
            return;
        }
        const color = hex ?? playerRig.baseAccentHex ?? playerRig.defaultAccentHex;
        playerRig.accentMat.color.setHex(color);
        playerRig.auraMat.color.setHex(color);
        playerRig.defaultAccentHex = color;
    }

    function swapPlayerRig(nextRig) {
        const prevPos = playerRig.root.position.clone();
        const prevYaw = playerRig.root.rotation.y;
        entityGroup.remove(playerRig.root);
        playerRig.dispose();
        playerRig = nextRig;
        playerRig.root.position.copy(prevPos);
        playerRig.root.rotation.y = prevYaw;
        entityGroup.add(playerRig.root);
        if (heroAuraOverride !== null) setHeroAura(heroAuraOverride);
    }

    function setHeroAppearance(hero) {
        const token = ++heroSwapToken;
        const fallbackRig = createCharacterRig({ type: 'hunter', radius: 22, hero });
        fallbackRig.baseAccentHex = fallbackRig.defaultAccentHex;
        swapPlayerRig(fallbackRig);

        loadHeroGlbRig(hero).then(glbRig => {
            if (!glbRig || token !== heroSwapToken) return;
            swapPlayerRig(glbRig);
            lobbyOrbitAngle = 0.18;
        });
    }

    function spinLobby(deltaX) {
        lobbyOrbitAngle -= deltaX * 0.01;
    }

    function triggerLobbyShowcase() {
        lobbyComboStep = (lobbyComboStep + 1) % 3;
        lobbyPoseTimer = 24;
    }

    return {
        loadDungeon,
        setHeroAura,
        setHeroAppearance,
        spinLobby,
        triggerLobbyShowcase,
        resize,
        handleWheel,
        screenToWorld,
        render
    };
}
