import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { CHAPTERS, getChapter } from '../src/data/story.js';
import {
    HERO_LIST,
    HERO_MAX_STARS,
    HERO_RANKS,
    HERO_ROSTER,
    PITY_SS_THRESHOLD,
    PITY_S_THRESHOLD,
    SUMMON_BANNERS,
    applySummonResults,
    getCollectionBonus,
    getHeroMultiplier,
    rollSummonBanner
} from '../src/data/heroes.js';
import { purchaseProduct, showRewardedAd } from '../src/game/monetization.js';
import {
    WORLD_HEIGHT,
    WORLD_WIDTH,
    buildClearanceGrid,
    computeFrameStep,
    findNavigationWaypoint,
    isInAttackArc,
    lerpAngle,
    moveEntity,
    overlapsDungeonObstacle
} from '../src/game/navigation.js';
import { MagicProjectile, PhantomTrail } from '../src/game/effects.js';
import { loadPlayerProfile } from '../src/data/profile.js';
import { CREATURE_STATS, DUNGEONS, EQUIP_MAX_LEVEL, PATROL_CAP_HOURS, PROFILE_STORAGE_KEY, RESOURCE_TYPES, RUN_CARDS, SHADOW_MAX_STARS, calcPatrolRewards, createRunMods, dungeonPowerScale, equipBonusScale, equipUpgradeCost, mergeShadowGroup, starMultiplier } from '../src/data/gameData.js';
import {
    BIOME_THEMES,
    angleToYaw,
    animateCharacterRig,
    createCharacterRig,
    createCorpseMesh,
    createObstacleMesh,
    createResourceMesh
} from '../src/game/models3d.js';
import { computeDaggerOverlayPose } from '../src/game/daggerRigAnim.js';

// 1. Delta-time step normalization across refresh rates & tab-switch spikes
assert.equal(computeFrameStep(0, 1000), 1);
assert.ok(Math.abs(computeFrameStep(1000, 1000 + 1000 / 60) - 1) < 1e-6);
assert.ok(Math.abs(computeFrameStep(1000, 1000 + 1000 / 120) - 0.5) < 1e-6);
assert.equal(computeFrameStep(1000, 6000), 3); // Clamped to 50ms => 3 frames

// 2. Axis-separated wall sliding & dash anti-tunneling
const wall = [{ x: 400, y: 300, width: 40, height: 120 }];
const slider = { x: 420, y: 277, radius: 22 };
moveEntity(slider, 6, 6, WORLD_WIDTH, WORLD_HEIGHT, wall);
assert.ok(slider.x > 420, 'Should slide along X even when Y hits horizontal wall');
assert.equal(slider.y, 277, 'Should stop along blocked Y axis');

const dasher = { x: 365, y: 360, radius: 20 };
moveEntity(dasher, 90, 0, WORLD_WIDTH, WORLD_HEIGHT, wall);
assert.ok(dasher.x <= 380, `Dash should not tunnel through 40px wall (got x=${dasher.x})`);

// 3. Attack hitbox includes target radius & wraps across +/-PI
assert.equal(isInAttackArc(100, 100, 0, 220, 100, 46, 90), true, 'Boss at dist 120 with radius 46 must be hit');
assert.equal(isInAttackArc(100, 100, Math.PI - 0.1, 40, 115, 20, 90), true, 'Arc across +/-PI boundary must hit');
assert.equal(isInAttackArc(100, 100, 0, 30, 100, 18, 90), false, 'Target behind attacker outside point-blank must miss');

// 3b. Shortest-arc angle interpolation & banking delta across +/-PI
const wrapTurn = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
assert.ok(wrapTurn.delta > 0 && Math.abs(wrapTurn.delta - 0.1) < 1e-6, 'Must turn shortest arc across +PI/-PI');
assert.ok(Math.abs(Math.abs(wrapTurn.angle) - Math.PI) < 1e-6, 'Halfway between PI-0.1 and -PI+0.1 is PI');
const snapTurn = lerpAngle(0, Math.PI / 2, 1);
assert.ok(Math.abs(snapTurn.angle - Math.PI / 2) < 1e-6 && Math.abs(snapTurn.delta - Math.PI / 2) < 1e-6);

// 4. Clearance grid & A* pathfinding routes around obstacles
const barrier = [{ x: 500, y: 250, width: 50, height: 260 }];
const navGrid = buildClearanceGrid(WORLD_WIDTH, WORLD_HEIGHT, barrier);
const mover = { x: 420, y: 380, radius: 22 };
const waypoint = findNavigationWaypoint(mover, 620, 380, WORLD_WIDTH, WORLD_HEIGHT, barrier, navGrid);
assert.ok(!overlapsDungeonObstacle(waypoint.x, waypoint.y, mover.radius, barrier), 'Waypoint must be obstacle-free');
assert.ok(waypoint.x !== mover.x || waypoint.y !== mover.y, 'Should produce a path around the barrier');

// 5. Projectiles respect deltaTime, obstacle collisions, and live target pool
const hits = [];
const bystander = { x: 160, y: 100, radius: 20, isDead: false, takeDamage: dmg => hits.push(dmg) };
const proj = new MagicProjectile(100, 100, 0, '#fff', 25, { speed: 10, faction: 'enemy' });
for (let i = 0; i < 12; i++) proj.update([bystander], 0.5, (x, y, r) => overlapsDungeonObstacle(x, y, r, []));
assert.deepEqual(hits, [25], 'Enemy projectile must hit any target in its path at 120Hz step');
assert.equal(proj.life, 0);

const blockedProj = new MagicProjectile(385, 360, 0, '#fff', 25, { speed: 25, faction: 'ally' });
blockedProj.update([], 1, (x, y, r) => overlapsDungeonObstacle(x, y, r, wall));
assert.equal(blockedProj.life, 0, 'Projectile must stop on dungeon obstacle');

const trail = new PhantomTrail(0, 0, 0, '#fff');
trail.update(0.5);
assert.equal(trail.life, 17.5, 'PhantomTrail decays via update(step), not draw()');

// 6. Profile loader handles corrupt & out-of-range storage safely
globalThis.localStorage = {
    store: { [PROFILE_STORAGE_KEY]: JSON.stringify({ level: -5, gold: 120, equipped: { weapon: 'shadowCloak' }, equipmentOwned: ['shadowCloak'] }) },
    getItem(key) { return this.store[key] ?? null; }
};
const profile = loadPlayerProfile();
assert.equal(profile.level, 1);
assert.equal(profile.gold, 120);
assert.equal(profile.equipped.weapon, null, 'Armor equipped in weapon slot must be cleared');

// 7. 3D yaw mapping, Three.js constants, and procedural rig/obstacle/resource construction
assert.ok(THREE.SRGBColorSpace && THREE.ACESFilmicToneMapping && THREE.PCFSoftShadowMap, 'Three.js renderer constants exist');
const yAxis = new THREE.Vector3(0, 1, 0);
[
    [0, 1, 0],
    [Math.PI / 2, 0, 1],
    [Math.PI, -1, 0],
    [-Math.PI / 2, 0, -1]
].forEach(([angle, expX, expZ]) => {
    const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(yAxis, angleToYaw(angle));
    assert.ok(Math.abs(fwd.x - expX) < 1e-6 && Math.abs(fwd.z - expZ) < 1e-6, `Yaw mismatch for angle=${angle}`);
});

const hunterRig = createCharacterRig({ type: 'hunter', radius: 22 });
animateCharacterRig(hunterRig, { x: 100, y: 200, angle: 0.5, animPhase: 3, moving: true, moveRatio: 0.7, dashing: true, comboStep: 2, turnTilt: 0.18, attacking: true, stealth: true, hitFlash: true, swordArc: 0.8 });
assert.equal(hunterRig.slashMesh.visible, true);
assert.ok(hunterRig.bodyGroup.rotation.x > 0.3, 'Dash pose should pitch forward');
hunterRig.dispose();

const greatswordHero = HERO_LIST.find(h => h.weapon === 'greatsword');
const gsRig = createCharacterRig({ type: 'hunter', radius: 22, hero: greatswordHero });
animateCharacterRig(gsRig, { x: 100, y: 200, angle: 0, animPhase: 1, moving: false, comboStep: 2, attacking: true, swordArc: 0.7 });
assert.ok(gsRig.slashMesh.scale.x > 1.6, 'Greatsword 3rd-hit finisher preserves baseSlashScale * finisherBoost');
gsRig.dispose();

// 7b. Rigged kaelen-animated.glb asset integrity (skeleton + Idle/Run/Combo clips + mobile polycount)
const kaelenBuf = fs.readFileSync(new URL('../assets/models/kaelen-animated.glb', import.meta.url));
const kaelenGltf = JSON.parse(kaelenBuf.subarray(20, 20 + kaelenBuf.readUInt32LE(12)).toString('utf8'));
assert.ok(kaelenGltf.skins?.length >= 1, 'kaelen-animated.glb must contain a humanoid skin');
assert.ok(kaelenGltf.animations?.length >= 3, 'kaelen-animated.glb must contain Idle, Run, and Attack clips');
const animNames = kaelenGltf.animations.map(a => a.name.toLowerCase());
assert.ok(animNames.some(n => n.includes('idle')), 'Missing Idle animation clip');
assert.ok(animNames.some(n => n.includes('run')), 'Missing Run animation clip');
assert.ok(animNames.some(n => n.includes('combo') || n.includes('attack') || n.includes('punch') || n.includes('slash')), 'Missing Attack/Combo clip');

// 7c. Dual-dagger 3-hit combo & skill overlay poses on real skeleton
const dHit1 = computeDaggerOverlayPose({ attackProgress: 0.4, comboStep: 0 });
const dHit2 = computeDaggerOverlayPose({ attackProgress: 0.4, comboStep: 1 });
const dHit3 = computeDaggerOverlayPose({ attackProgress: 0.5, comboStep: 2 });
assert.ok(dHit1.rightArm[0] < -1.0 && dHit1.spine[1] > 0.2, 'Hit 1 slashes right dagger across torso');
assert.ok(dHit2.leftArm[0] < -1.0 && dHit2.spine[1] < -0.2, 'Hit 2 slashes left dagger across torso');
assert.ok(dHit3.leftArm[0] < -0.8 && dHit3.rightArm[0] < -0.8 && dHit3.spinY > 2.0, 'Hit 3 spins twin daggers 360°');
const dSkill = computeDaggerOverlayPose({ skillAnimation: 'shadowExtraction', skillRatio: 0.5 });
assert.ok(dSkill.leftArm[0] < -1.0 && dSkill.rightArm[0] < -1.0, 'Shadow extraction raises both arms');

Object.keys(CREATURE_STATS).forEach(type => {
    const isBoss = ['ant', 'demonKing', 'iceMonarch', 'orcKing'].includes(type);
    const enemyRig = createCharacterRig({ type, isBoss, radius: CREATURE_STATS[type].radius });
    animateCharacterRig(enemyRig, { x: 50, y: 80, angle: 1.2, animPhase: 2, moving: true, attacking: true, hitFlash: false });
    enemyRig.dispose();

    const shadowRig = createCharacterRig({ type, isShadow: true, radius: 18 });
    animateCharacterRig(shadowRig, { x: 60, y: 90, angle: -0.7, animPhase: 4, moving: true, attacking: false, hitFlash: true });
    shadowRig.dispose();
});

assert.equal(Object.keys(BIOME_THEMES).length, 7);
['tree', 'swampTree', 'ice', 'obsidian', 'ruin', 'dune', 'rock'].forEach(kind => {
    const mesh = createObstacleMesh({ x: 100, y: 100, width: 50, height: 50, kind });
    assert.ok(mesh.children.length > 0);
    mesh.userData.dispose();
});
Object.entries(RESOURCE_TYPES).forEach(([type, def]) => {
    const mesh = createResourceMesh({ x: 200, y: 200, type, color: def.color, amount: 3, pulse: 0 });
    assert.ok(mesh.children.length > 0);
    mesh.userData.dispose();
});
const corpseMesh = createCorpseMesh({ x: 300, y: 300, isBoss: true });
corpseMesh.userData.dispose();

// 8. Mobile-roguelite meta layer: difficulty curve, cards, star merge, patrol, story, monetization hooks
assert.ok(dungeonPowerScale(0) < 0.6 && dungeonPowerScale(0) < dungeonPowerScale(7), 'First rift is easy and difficulty rises');
assert.ok(dungeonPowerScale(8) > dungeonPowerScale(7), 'Second campaign loop is harder than the last tier');
assert.equal(DUNGEONS[0].rank, 'E-RANK');

const mods = createRunMods();
RUN_CARDS.forEach(card => card.apply(mods));
assert.ok(mods.damageMult > 1 && mods.attackCdMult < 1 && mods.extraSlots === 1 && mods.lifesteal > 0);
assert.equal(new Set(RUN_CARDS.map(card => card.id)).size, RUN_CARDS.length, 'Card ids are unique');

const roster = [
    { id: 'a', type: 'wolf', level: 2, rank: 0, stars: 1 },
    { id: 'b', type: 'wolf', level: 5, rank: 0 },
    { id: 'c', type: 'wolf', level: 1, rank: 0, stars: 1 },
    { id: 'd', type: 'wolf', level: 9, rank: 0, stars: 2 },
    { id: 'e', type: 'orc', level: 1, rank: 0, stars: 1 }
];
assert.equal(mergeShadowGroup(roster, 'orc', 1), null, 'Needs three of the same type');
const survivor = mergeShadowGroup(roster, 'wolf', 1);
assert.equal(survivor.id, 'b', 'Highest-level shadow survives');
assert.equal(survivor.stars, 2);
assert.deepEqual(roster.map(entry => entry.id).sort(), ['b', 'd', 'e']);
assert.equal(starMultiplier(1), 1);
assert.equal(starMultiplier(5), 2);

const patrolNow = Date.now();
assert.equal(calcPatrolRewards(patrolNow, patrolNow, 0).gold, 0);
const capped = calcPatrolRewards(patrolNow - 100 * 3600000, patrolNow, 3);
assert.equal(capped.hours, PATROL_CAP_HOURS, 'Offline patrol is capped');
assert.equal(capped.gold, PATROL_CAP_HOURS * 25 * 4);
assert.ok(equipBonusScale(5) > equipBonusScale(0));
assert.ok(equipUpgradeCost('weapon', 3).gold > equipUpgradeCost('weapon', 0).gold);

assert.equal(CHAPTERS.length, DUNGEONS.length, 'One story chapter per rift');
CHAPTERS.forEach(chapter => assert.ok(chapter.intro.length >= 2 && chapter.outro));
assert.ok(getChapter(9).title.startsWith('Vòng 2'), 'Chapters keep going after the first loop');

const ipSource = [
    ...fs.readdirSync(new URL('../src', import.meta.url), { recursive: true })
        .filter(file => file.endsWith('.js'))
        .map(file => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')),
    fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
].join('\n');
['Jinwoo', 'Solo Leveling', 'Igris', 'Beru', 'Tusk', 'Kargal', 'ARISE', 'Jeju'].forEach(word => {
    assert.ok(!ipSource.includes(word), `Source must not contain third-party IP term: ${word}`);
});

const htmlSource = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cssSource = fs.readFileSync(new URL('../assets/css/game.css', import.meta.url), 'utf8');
assert.ok(!htmlSource.includes('https://') && !cssSource.includes('https://'), 'Bundle must be 100% offline with zero CDN URLs');

globalThis.window = {};
assert.equal(await purchaseProduct('unknown_product'), false);
assert.equal(await purchaseProduct('remove_ads'), true, 'Browser mock purchase succeeds');
globalThis.window = { RiftAds: { showRewarded: () => false } };
assert.equal(await showRewardedAd(), false, 'Native ad bridge result is respected');
globalThis.window = { RiftAds: { showRewarded: async () => true } };
assert.equal(await showRewardedAd(), true);

globalThis.localStorage.store[PROFILE_STORAGE_KEY] = JSON.stringify({
    equipmentOwned: ['monarchBlades'],
    equipLevels: { monarchBlades: 99, ghost: 3 },
    auraSkin: 'aura_gold',
    ownedAuras: ['aura_void', 'bogus'],
    adFree: 'yes',
    shadowRoster: [{ id: 'shadow-1-1', type: 'wolf', stars: 9 }]
});
const meta = loadPlayerProfile();
assert.equal(meta.equipLevels.monarchBlades, EQUIP_MAX_LEVEL);
assert.equal(meta.equipLevels.ghost, undefined);
assert.equal(meta.auraSkin, 'default', 'Aura that is not owned falls back to default');
assert.deepEqual(meta.ownedAuras, ['aura_void']);
assert.equal(meta.adFree, false, 'Only a real boolean true enables ad-free');
assert.equal(meta.shadowRoster[0].stars, SHADOW_MAX_STARS);

// 9. Hero Gacha, Rank Tiers (B..SSS), Pity, Awakening, Collection Bonus & 3D Hero Rigs
assert.deepEqual(Object.keys(HERO_RANKS), ['B', 'A', 'SR', 'S', 'SS', 'SSS']);
assert.equal(HERO_LIST.length, 15, '15 playable heroes across B..SSS');
HERO_LIST.forEach(hero => {
    const rig = createCharacterRig({ type: 'hunter', radius: 22, hero });
    animateCharacterRig(rig, { x: 100, y: 100, angle: 0.4, animPhase: 2, moving: true, attacking: true, swordArc: 0.5 });
    if (hero.rank === 'SSS') assert.ok(rig.leftWing && rig.rightWing, `SSS hero ${hero.id} must have 3D wings`);
    rig.dispose();
});

// Worst-case RNG (0) still enforces 10x guarantee on premium (SR+) and mythic (S+) and mythic never drops B
const worstPremiumTen = rollSummonBanner('premium', 10, { total: 0, sinceS: 0, sinceSS: 0 }, () => 0);
assert.equal(worstPremiumTen.pulls.length, 10);
assert.ok(worstPremiumTen.pulls.some(h => HERO_RANKS[h.rank].order >= HERO_RANKS.SR.order), 'Premium 10x guarantees SR+');

const worstMythicTen = rollSummonBanner('mythic', 10, { total: 0, sinceS: 0, sinceSS: 0 }, () => 0);
assert.ok(worstMythicTen.pulls.every(h => h.rank !== 'B'), 'Mythic banner must never drop B-rank');
assert.ok(worstMythicTen.pulls.some(h => HERO_RANKS[h.rank].order >= HERO_RANKS.S.order), 'Mythic 10x guarantees S+');

// Hard pity at 30 (S+) and 60 (SS/SSS)
const sPity = rollSummonBanner('premium', 1, { total: 29, sinceS: PITY_S_THRESHOLD - 1, sinceSS: 29 }, () => 0);
assert.ok(HERO_RANKS[sPity.pulls[0].rank].order >= HERO_RANKS.S.order, '30th pull without S+ must trigger S+ pity');
assert.equal(sPity.pity.sinceS, 0);

const ssPity = rollSummonBanner('premium', 1, { total: 59, sinceS: 10, sinceSS: PITY_SS_THRESHOLD - 1 }, () => 0);
assert.ok(HERO_RANKS[ssPity.pulls[0].rank].order >= HERO_RANKS.SS.order, '60th pull without SS+ must trigger SS/SSS pity');
assert.equal(ssPity.pity.sinceSS, 0);
assert.equal(ssPity.pity.sinceS, 0);

// Duplicate awakening & overflow gem refund at 5★
const gachaProfile = { gems: 0, ownedHeroes: { kaelen: { stars: 1, dupes: 0 } } };
const r1 = applySummonResults(gachaProfile, [HERO_ROSTER.erebos]);
assert.equal(r1[0].outcome, 'new');
assert.ok(getCollectionBonus(gachaProfile) > 1);
assert.ok(getHeroMultiplier('erebos', gachaProfile) > getHeroMultiplier('kaelen', gachaProfile));
for (let i = 0; i < HERO_MAX_STARS - 1; i++) {
    const up = applySummonResults(gachaProfile, [HERO_ROSTER.erebos]);
    assert.equal(up[0].outcome, 'starup');
}
assert.equal(gachaProfile.ownedHeroes.erebos.stars, HERO_MAX_STARS);
const overflow = applySummonResults(gachaProfile, [HERO_ROSTER.erebos]);
assert.equal(overflow[0].outcome, 'maxed');
assert.ok(overflow[0].refundGems > 0 && gachaProfile.gems === overflow[0].refundGems);

console.log('All engine core & 3D checks passed.');
