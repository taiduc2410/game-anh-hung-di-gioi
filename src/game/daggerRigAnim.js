import * as THREE from 'three';

const ZERO_VEC = [0, 0, 0];

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
}

// Computes additive character-space bone Euler offsets [rx, ry, rz] (radians) layered onto Kaelen's 72-bone rig.
// Character frame: +X = character Left, +Y = Up, +Z = Forward.
// Around +X: negative swings arm FORWARD (+Z), positive sweeps arm BACKWARD (-Z).
// Around +Y: positive turns toward LEFT (+X), negative turns toward RIGHT (-X).
// Around +Z: positive raises LEFT arm outward (+X), negative raises RIGHT arm outward (-X).
export function computeDaggerOverlayPose({
    attackProgress = -1,
    comboStep = 0,
    skillAnimation = null,
    skillRatio = 0,
    dashing = false,
    stealth = false,
    moving = false
} = {}) {
    // Default assassin ready stance: keeps both daggers slightly flared & visible (never clipping into coat).
    const baseFlare = moving ? 0.14 : 0.16;
    const pose = {
        spine: [0, 0, 0],
        leftArm: [moving ? 0 : -0.10, 0, baseFlare],
        leftForeArm: [moving ? -0.18 : -0.34, 0, 0],
        rightArm: [moving ? 0 : -0.10, 0, -baseFlare],
        rightForeArm: [moving ? -0.18 : -0.34, 0, 0],
        spinY: 0
    };

    if (dashing) {
        pose.spine = [0.22, 0, 0];
        pose.leftArm = [0.72, 0, 0.34];
        pose.leftForeArm = [-0.25, 0, 0];
        pose.rightArm = [0.72, 0, -0.34];
        pose.rightForeArm = [-0.25, 0, 0];
        return pose;
    }

    if (attackProgress >= 0 && attackProgress < 1) {
        const t = attackProgress;
        // Fast windup (0..0.18), explosive slash (0.18..0.62), smooth recovery (0.62..1.0)
        const easeOut = 1 - smoothstep(0.62, 1.0, t);
        const strike = smoothstep(0.14, 0.42, t);

        if (comboStep === 2) {
            // Hit 3: Twin-Dagger 360° X-Cross Whirlwind Finisher
            const burst = smoothstep(0.18, 0.52, t);
            const armY = lerp(-0.65, 0.85, burst) * easeOut;
            const armZ = lerp(0.15, 0.78, burst) * easeOut;
            pose.spine = [0.18 * easeOut, 0, 0];
            pose.leftArm = [-1.25 * easeOut, armY, armZ];
            pose.leftForeArm = [-0.32 * easeOut, 0, 0];
            pose.rightArm = [-1.25 * easeOut, -armY, -armZ];
            pose.rightForeArm = [-0.32 * easeOut, 0, 0];
            pose.spinY = smoothstep(0.08, 0.86, t) * Math.PI * 2;
        } else if (comboStep === 1) {
            // Hit 2: Left-Hand Reverse Cross Slash (Upper-Left -> Lower-Right)
            pose.spine = [0.14 * easeOut, lerp(0.42, -0.58, strike) * easeOut, 0];
            pose.leftArm = [
                lerp(-1.25, -1.35, strike) * easeOut,
                lerp(0.65, -0.95, strike) * easeOut,
                lerp(0.58, -0.22, strike) * easeOut
            ];
            pose.leftForeArm = [lerp(-0.85, -0.22, strike) * easeOut, 0, 0];
            // Off-hand right dagger guards back cleanly
            pose.rightArm = [0.48 * easeOut, 0, -0.32 * easeOut];
            pose.rightForeArm = [-0.45 * easeOut, 0, 0];
        } else {
            // Hit 1: Right-Hand Diagonal Cross Slash (Upper-Right -> Lower-Left)
            pose.spine = [0.14 * easeOut, lerp(-0.42, 0.58, strike) * easeOut, 0];
            pose.rightArm = [
                lerp(-1.25, -1.35, strike) * easeOut,
                lerp(-0.65, 0.95, strike) * easeOut,
                lerp(-0.58, 0.22, strike) * easeOut
            ];
            pose.rightForeArm = [lerp(-0.85, -0.22, strike) * easeOut, 0, 0];
            // Off-hand left dagger guards back cleanly
            pose.leftArm = [0.48 * easeOut, 0, 0.32 * easeOut];
            pose.leftForeArm = [-0.45 * easeOut, 0, 0];
        }
        return pose;
    }

    if (skillAnimation && skillRatio > 0) {
        const w = Math.sin(Math.min(1, skillRatio) * Math.PI);
        if (skillAnimation === 'rulerAuthority') {
            // Telekinetic thrust: right arm straight forward, left dagger swept back
            pose.spine = [0.14 * w, 0.36 * w, 0];
            pose.rightArm = [-1.45 * w, 0.12 * w, -0.15 * w];
            pose.rightForeArm = [-0.15 * w, 0, 0];
            pose.leftArm = [0.55 * w, 0, 0.38 * w];
            pose.leftForeArm = [-0.35 * w, 0, 0];
        } else if (skillAnimation === 'shadowExtraction') {
            // Sovereign command: both arms raised wide summoning shadows
            pose.spine = [-0.18 * w, 0, 0];
            pose.leftArm = [-1.35 * w, 0.35 * w, 0.72 * w];
            pose.leftForeArm = [-0.28 * w, 0, 0];
            pose.rightArm = [-1.35 * w, -0.35 * w, -0.72 * w];
            pose.rightForeArm = [-0.28 * w, 0, 0];
        } else if (skillAnimation === 'shadowCommanding') {
            pose.spine = [0.22 * w, 0, 0];
            pose.leftArm = [0.65 * w, 0, 0.42 * w];
            pose.rightArm = [0.65 * w, 0, -0.42 * w];
        }
        return pose;
    }

    if (stealth) {
        pose.spine = [0.20, 0, 0];
        pose.leftArm = [0.55, 0, 0.24];
        pose.leftForeArm = [-0.28, 0, 0];
        pose.rightArm = [0.55, 0, -0.24];
        pose.rightForeArm = [-0.28, 0, 0];
    }

    return pose;
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qChar = new THREE.Quaternion();
const _qBodyInv = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qParentInChar = new THREE.Quaternion();
const _qLocalDelta = new THREE.Quaternion();

function applyCharacterSpaceRotation(bone, bodyGroup, eulerArr) {
    if (!bone || !eulerArr) return;
    const [rx, ry, rz] = eulerArr;
    if (Math.abs(rx) < 1e-4 && Math.abs(ry) < 1e-4 && Math.abs(rz) < 1e-4) return;

    _euler.set(rx, ry, rz, 'YXZ');
    _qChar.setFromEuler(_euler);

    bodyGroup.getWorldQuaternion(_qBodyInv).invert();
    bone.parent.getWorldQuaternion(_qParentWorld);
    _qParentInChar.copy(_qBodyInv).multiply(_qParentWorld);

    // Local delta equivalent to character-space rotation qChar: qParentInChar^-1 * qChar * qParentInChar
    _qLocalDelta.copy(_qParentInChar).invert().multiply(_qChar).multiply(_qParentInChar);
    bone.quaternion.premultiply(_qLocalDelta);
    bone.updateMatrixWorld(true);
}

// Applies the additive dual-dagger upper-body pose cleanly after AnimationMixer evaluates lower-body mocap.
export function applyDaggerBoneOverlay(bones, bodyGroup, pose) {
    if (!bones || !pose) return;
    bodyGroup.updateMatrixWorld(true);
    applyCharacterSpaceRotation(bones.spine, bodyGroup, pose.spine || ZERO_VEC);
    applyCharacterSpaceRotation(bones.leftArm, bodyGroup, pose.leftArm || ZERO_VEC);
    applyCharacterSpaceRotation(bones.leftForeArm, bodyGroup, pose.leftForeArm || ZERO_VEC);
    applyCharacterSpaceRotation(bones.rightArm, bodyGroup, pose.rightArm || ZERO_VEC);
    applyCharacterSpaceRotation(bones.rightForeArm, bodyGroup, pose.rightForeArm || ZERO_VEC);
}
