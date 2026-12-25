import {
    CREATURE_STATS,
    AURA_SKINS,
    EQUIP_MAX_LEVEL,
    PATROL_CAP_HOURS,
    RUN_CARDS,
    SHADOW_MAX_STARS,
    createRunMods,
    calcPatrolRewards,
    mergeShadowGroup,
    dungeonPowerScale,
    equipBonusScale,
    equipUpgradeCost,
    starMultiplier,
    DUNGEONS,
    ENEMY_NAMES,
    EQUIPMENT_ITEMS,
    EQUIPMENT_SLOTS,
    PROFILE_STORAGE_KEY,
    RESOURCE_TYPES,
    SHADOW_ARCHETYPES,
    SHADOW_MAX_RANK,
    SHADOW_RANKS,
    createShadowRecord,
    shadowSummonCost,
    shadowUpkeepCost,
    shadowUpgradeCost
} from '../data/gameData.js';
import { loadPlayerProfile } from '../data/profile.js';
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
} from '../data/heroes.js';
import { HERO_NAME, getChapter } from '../data/story.js';
import { PRODUCTS, purchaseProduct, showRewardedAd } from './monetization.js';
import { sfx } from './audio.js';
import { drawHeroPixelArt, drawHeroPortrait, drawShadowStickFigure } from './sprites.js';
import { drawDungeonMap } from './renderer.js';
import { createScene3D } from './scene3d.js';
import { FloatingText, LightningEffect, MagicProjectile, Particle, PhantomTrail } from './effects.js';
import {
    WORLD_HEIGHT,
    WORLD_WIDTH,
    buildClearanceGrid,
    computeFrameStep,
    findNavigationWaypoint as computeNavigationWaypoint,
    findOpenPoint as computeOpenPoint,
    isInAttackArc,
    lerpAngle,
    moveEntity as moveEntityInWorld,
    overlapsDungeonObstacle as overlapsObstacle
} from './navigation.js';

let playerProfile = loadPlayerProfile();

// Run-scoped state (reset every dungeon)
let runMods = createRunMods();
let activePowerScale = 1;
let activeDungeonIndex = 0;
let selectedDungeon = playerProfile.dungeonsCleared;
let runReviveUsed = false;
let usingTouch = false;
const isTouchDevice = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

function currentDungeonIndex() {
    return Math.max(0, Math.min(selectedDungeon, playerProfile.dungeonsCleared));
}

function dungeonAt(index) {
    return DUNGEONS[index % DUNGEONS.length];
}

function getActiveHero() {
    return HERO_ROSTER[playerProfile.activeHeroId] || HERO_ROSTER.kaelen;
}

function savePlayerProfile() {
    playerProfile.level = player.level;
    playerProfile.exp = player.exp;
    playerProfile.maxExp = player.maxExp;
    playerProfile.hp = player.hp;
    playerProfile.mp = player.mp;
    playerProfile.availablePoints = player.availablePoints;
    playerProfile.gold = player.gold;
    playerProfile.stats = { ...player.baseStats };
    playerProfile.shadowSoldiers = playerProfile.shadowRoster.length;

    try {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(playerProfile));
        document.getElementById('profile-save-error').classList.add('hidden');
    } catch (error) {
        console.error('Không thể lưu hồ sơ nhân vật vào trình duyệt.', error);
        const saveError = document.getElementById('profile-save-error');
        saveError.innerText = 'Không lưu được hồ sơ. Hãy kiểm tra dung lượng lưu trữ của trình duyệt.';
        saveError.classList.remove('hidden');
    }
}

let lobbyNoticeTimer = null;

function notifyLobby(message) {
    if (gameState !== 'lobby') {
        const systemNotice = document.getElementById('system-action-notice');
        systemNotice.innerText = message;
        systemNotice.classList.remove('hidden');
        return;
    }
    const notice = document.getElementById('lobby-notice');
    notice.innerText = message;
    notice.classList.remove('hidden');
    if (lobbyNoticeTimer) clearTimeout(lobbyNoticeTimer);
    lobbyNoticeTimer = setTimeout(() => notice.classList.add('hidden'), 3200);
}

// Canvas Setup (WebGL 3D primary, Canvas 2D fallback if WebGL is unavailable)
const canvas = document.getElementById('gameCanvas');
const overlayCanvas = document.getElementById('gameOverlayCanvas');
const scene3d = createScene3D(canvas, overlayCanvas);
const ctx = scene3d ? null : canvas.getContext('2d');
if (scene3d) {
    canvas.classList.add('canvas-3d');
} else if (ctx) {
    ctx.imageSmoothingEnabled = false;
}
drawHeroPortrait(document.getElementById('hud-player-avatar'));
drawHeroPortrait(document.getElementById('lobby-player-art'));
const worldWidth = WORLD_WIDTH;
const worldHeight = WORLD_HEIGHT;
let cameraX = 0;
let cameraY = 0;
let currentBiome = 'forest';
let resourceNodes = [];
let dungeonObstacles = [];
let dungeonNavGrid = null;

function rebuildDungeonObstacles() {
    dungeonObstacles = createDungeonObstacles();
    dungeonNavGrid = buildClearanceGrid(worldWidth, worldHeight, dungeonObstacles);
}

function createDungeonObstacles() {
    const obstacles = [];
    const cols = 9;
    const rows = 7;
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < cols; column++) {
            const density = {
                forest: 0.46, swamp: 0.4, ice: 0.24, volcanic: 0.28,
                cave: 0.32, desert: 0.12, plains: 0.12
            }[currentBiome] || 0.12;
            if (Math.random() > density) continue;
            const cellWidth = worldWidth / cols;
            const cellHeight = worldHeight / rows;
            const size = density > 0.35 ? 40 + Math.random() * 24 : 34 + Math.random() * 20;
            const obstacleKind = {
                forest: 'tree',
                swamp: 'swampTree',
                ice: 'ice',
                volcanic: 'obsidian',
                cave: 'ruin',
                desert: 'dune',
                plains: 'rock'
            }[currentBiome] || 'rock';
            obstacles.push({
                x: (column + 0.2 + Math.random() * 0.55) * cellWidth,
                y: (row + 0.2 + Math.random() * 0.55) * cellHeight,
                width: size,
                height: size * (density > 0.35 ? 1.1 : 0.8),
                kind: obstacleKind
            });
        }
    }
    return obstacles;
}

function overlapsDungeonObstacle(x, y, radius) {
    return overlapsObstacle(x, y, radius, dungeonObstacles);
}

function moveEntity(entity, dx, dy) {
    moveEntityInWorld(entity, dx, dy, worldWidth, worldHeight, dungeonObstacles);
}

function findNavigationWaypoint(entity, targetX, targetY) {
    return computeNavigationWaypoint(entity, targetX, targetY, worldWidth, worldHeight, dungeonObstacles, dungeonNavGrid);
}

function findOpenPoint(x, y, radius, maxDistance = 500) {
    return computeOpenPoint(x, y, radius, worldWidth, worldHeight, dungeonObstacles, maxDistance);
}

function createDungeonResources() {
    const resources = [];
    const types = activeDungeon.resources || ['ore', 'manaCrystal', 'herb'];
    for (let index = 0; index < 32; index++) {
        let point = null;
        for (let attempt = 0; attempt < 30; attempt++) {
            const candidateX = 100 + Math.random() * (worldWidth - 200);
            const candidateY = 100 + Math.random() * (worldHeight - 200);
            if (Math.hypot(candidateX - player.x, candidateY - player.y) < 300) continue;
            if (overlapsDungeonObstacle(candidateX, candidateY, 25)) continue;
            if (enemies.some(enemy => Math.hypot(enemy.x - candidateX, enemy.y - candidateY) < enemy.radius + 70)) continue;
            if (resources.some(node => Math.hypot(node.x - candidateX, node.y - candidateY) < 100)) continue;
            point = { x: candidateX, y: candidateY };
            break;
        }
        if (!point) continue;
        const type = types[index % types.length];
        resources.push({
            ...point,
            type,
            color: RESOURCE_TYPES[type].color,
            amount: 3 + (index % 3),
            pulse: Math.random() * Math.PI * 2
        });
    }
    return resources;
}

function harvestResource(node, amount = 1) {
    if (!node || node.amount <= 0) return false;
    const gathered = Math.min(amount, node.amount);
    node.amount -= gathered;
    const resource = RESOURCE_TYPES[node.type];
    playerProfile.inventory[resource.inventoryKey] += gathered;
    for (let index = 0; index < gathered * 5; index++) {
        particles.push(new Particle(
            node.x,
            node.y,
            resource.color,
            (Math.random() - 0.5) * 5,
            -Math.random() * 5,
            3,
            24,
            'spark'
        ));
    }
    floatingTexts.push(new FloatingText(node.x, node.y - 25, `+${gathered} ${resource.name}`, resource.color, true));
    savePlayerProfile();
    if (gameState === 'lobby') updateLobbyUI();
    return true;
}

function harvestNearestResource() {
    if (gameState !== 'playing' || isGamePaused) return false;
    const node = resourceNodes
        .filter(resource => resource.amount > 0)
        .reduce((nearest, resource) => {
            const distance = Math.hypot(resource.x - player.x, resource.y - player.y);
            return distance < nearest.distance ? { resource, distance } : nearest;
        }, { resource: null, distance: 76 }).resource;
    if (!node) {
        floatingTexts.push(new FloatingText(player.x, player.y - 30, 'ĐẾN GẦN TÀI NGUYÊN ĐỂ KHAI THÁC', '#fbbf24'));
        return false;
    }
    return harvestResource(node);
}

const hudCache = {};

function setHudText(id, text) {
    const key = `t:${id}`;
    if (hudCache[key] === text) return;
    hudCache[key] = text;
    document.getElementById(id).innerText = text;
}

function setHudWidth(id, width) {
    const key = `w:${id}`;
    if (hudCache[key] === width) return;
    hudCache[key] = width;
    document.getElementById(id).style.width = width;
}

function setHudHidden(id, hidden) {
    const key = `h:${id}`;
    if (hudCache[key] === hidden) return;
    hudCache[key] = hidden;
    document.getElementById(id).classList.toggle('hidden', hidden);
}

function clearHudCache() {
    Object.keys(hudCache).forEach(key => { delete hudCache[key]; });
}

const IN_GAME_MODALS = ['system-modal', 'summon-modal', 'army-management-modal', 'card-modal', 'ad-modal', 'story-modal'];
const LOCKED_MODALS = ['card-modal', 'ad-modal', 'story-modal'];

function isModalOpen(id) {
    return !document.getElementById(id).classList.contains('hidden');
}

function anyInGameModalOpen() {
    return IN_GAME_MODALS.some(isModalOpen);
}

function hideModalElement(id) {
    const element = document.getElementById(id);
    element.classList.add('hidden');
    if (id !== 'system-modal') element.classList.remove('flex');
}

function syncPauseState() {
    const modalOpen = anyInGameModalOpen();
    const showPauseBanner = gameState === 'playing' && modalOpen && !LOCKED_MODALS.some(isModalOpen);
    isGamePaused = gameState !== 'playing' || modalOpen;
    document.getElementById('pause-banner').classList.toggle('hidden', !showPauseBanner);
}

function closeAllInGameModals() {
    IN_GAME_MODALS.forEach(hideModalElement);
    syncPauseState();
}

function resizeCanvas() {
    if (scene3d) {
        scene3d.resize(window.innerWidth, window.innerHeight);
    } else if (ctx) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        ctx.imageSmoothingEnabled = false;
    }
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
rebuildDungeonObstacles();

// Game Pause & Time Freeze
let gameState = 'lobby';
let isGamePaused = true;
let freezeFrameTimer = 0;

// Inputs
const keys = {};
const mouse = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    clientX: window.innerWidth / 2,
    clientY: window.innerHeight / 2
};

window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;

    // Choice modals (card / ad / story) must be answered with their own buttons.
    if (LOCKED_MODALS.some(isModalOpen)) return;

    if (k === 'escape' && isModalOpen('gacha-result-modal')) {
        closeGachaResultModal();
        return;
    }
    if (k === 'escape' && isModalOpen('lobby-stats-drawer')) {
        closeStatsDrawer();
        return;
    }
    if (k === 'escape' && gameState === 'playing' && anyInGameModalOpen()) {
        closeAllInGameModals();
        return;
    }
    if (k === 'c' && gameState === 'playing') {
        toggleSystemMenu();
        return;
    }
    if (k === 'r' && gameState === 'playing') {
        if (isModalOpen('summon-modal')) closeSummonModal();
        else if (!isGamePaused) openSummonModal();
        return;
    }
    if (gameState !== 'playing' || isGamePaused) return;

    if (k === 'shift') { e.preventDefault(); player.useDash(); }
    if (k === '1') useCombatPotion();
    if (k === 'q') player.useStealth();
    if (k === 'f') harvestNearestResource();
    if (k === 'e') {
        if (!tryExtractNearestCorpse()) player.useReach();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
    usingTouch = false;
    const rect = canvas.getBoundingClientRect();
    mouse.clientX = e.clientX;
    mouse.clientY = e.clientY;
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});

canvas.addEventListener('wheel', (e) => {
    if (scene3d && gameState === 'playing' && !isGamePaused) {
        e.preventDefault();
        scene3d.handleWheel(e.deltaY);
    }
}, { passive: false });

// Touch Joystick
let joystickActive = false;
let joystickVector = { x: 0, y: 0 };
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');

// Floating one-thumb joystick: it appears wherever the thumb lands on the game canvas.
let joystickTouchId = null;
let joystickOrigin = { x: 0, y: 0 };
const JOYSTICK_RADIUS = 56;

function resetJoystick() {
    joystickTouchId = null;
    joystickActive = false;
    joystickVector = { x: 0, y: 0 };
    joystickKnob.style.transform = 'translate(0px, 0px)';
    joystickZone.classList.add('hidden');
}

canvas.addEventListener('touchstart', e => {
    if (gameState !== 'playing' || isGamePaused || joystickTouchId !== null) return;
    e.preventDefault();
    usingTouch = true;
    const touch = e.changedTouches[0];
    joystickTouchId = touch.identifier;
    joystickOrigin = { x: touch.clientX, y: touch.clientY };
    joystickZone.style.left = `${touch.clientX - 64}px`;
    joystickZone.style.top = `${touch.clientY - 64}px`;
    joystickZone.classList.remove('hidden');
    joystickKnob.style.transform = 'translate(0px, 0px)';
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (joystickTouchId === null) return;
    const touch = Array.from(e.changedTouches).find(entry => entry.identifier === joystickTouchId);
    if (!touch) return;
    e.preventDefault();
    let dx = touch.clientX - joystickOrigin.x;
    let dy = touch.clientY - joystickOrigin.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOYSTICK_RADIUS) {
        dx = (dx / dist) * JOYSTICK_RADIUS;
        dy = (dy / dist) * JOYSTICK_RADIUS;
    }
    joystickVector = { x: dx / JOYSTICK_RADIUS, y: dy / JOYSTICK_RADIUS };
    joystickActive = Math.hypot(joystickVector.x, joystickVector.y) > 0.15;
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}, { passive: false });

const endJoystickTouch = e => {
    if (joystickTouchId === null) return;
    if (Array.from(e.changedTouches).some(entry => entry.identifier === joystickTouchId)) resetJoystick();
};
canvas.addEventListener('touchend', endJoystickTouch);
canvas.addEventListener('touchcancel', endJoystickTouch);

// Screen Shake FX
let screenShakeTime = 0;
let screenShakeIntensity = 0;

function triggerScreenShake(intensity, duration) {
    screenShakeIntensity = intensity;
    screenShakeTime = duration;
}

// Kaelen Voss - AAA Character Model
class Player {
    constructor() {
        this.x = worldWidth * 0.14;
        this.y = worldHeight * 0.22;
        this.radius = 22;

        this.level = playerProfile.level;
        this.exp = playerProfile.exp;
        this.maxExp = playerProfile.maxExp;
        this.availablePoints = playerProfile.availablePoints;
        this.gold = playerProfile.gold;
        this.baseStats = { ...playerProfile.stats };

        this.updateDerivedStats();
        this.hp = Math.min(this.maxHp, playerProfile.hp);
        this.mp = Math.min(this.maxMp, playerProfile.mp);

        this.stealthTimer = 0;
        this.stealthCd = 0;
        this.dashCd = 0;
        this.reachCd = 0;
        this.attackCd = 0;
        this.summonManaTimer = 0;

        this.angle = 0;
        this.visualAngle = 0;
        this.turnTilt = 0;
        this.vx = 0;
        this.vy = 0;
        this.moveRatio = 0;
        this.attackFaceTimer = 0;
        this.dashTime = 0;
        this.dashDirX = 1;
        this.dashDirY = 0;
        this.invulnTimer = 0;
        this.dashDodgeNotified = false;
        this.comboStep = 0;
        this.activeComboStep = 0;
        this.comboResetTimer = 0;
        this.dustTimer = 0;
        this.cloakAnim = 0;
        this.swordArc = 0;
        this.phantomTrails = [];
        this.trailTimer = 0;
        this.isMoving = false;
        this.dashAnimTimer = 0;
        this.skillAnimation = null;
        this.skillAnimationTimer = 0;
        this.hitFlash = 0;
        this.isDead = false;
    }

    updateDerivedStats() {
        const hero = getActiveHero();
        const passive = hero.passive || {};
        const heroMult = getHeroMultiplier(hero.id, playerProfile);
        const equipmentBonus = Object.values(playerProfile.equipped).reduce((total, itemId) => {
            const item = EQUIPMENT_ITEMS[itemId];
            if (item) {
                Object.keys(item.bonus).forEach(stat => {
                    total[stat] += Math.round(item.bonus[stat] * equipBonusScale(playerProfile.equipLevels?.[itemId] || 0));
                });
            }
            return total;
        }, { str: 0, agi: 0, int: 0, vit: 0 });

        this.str = this.baseStats.str + equipmentBonus.str + (hero.bonusStats.str || 0);
        this.agi = this.baseStats.agi + equipmentBonus.agi + (hero.bonusStats.agi || 0);
        this.int = this.baseStats.int + equipmentBonus.int + (hero.bonusStats.int || 0);
        this.vit = this.baseStats.vit + equipmentBonus.vit + (hero.bonusStats.vit || 0);
        this.maxHp = Math.round((120 + (this.vit - 10) * 25) * heroMult * (passive.hpMult || 1));
        this.maxMp = Math.round((60 + (this.int - 10) * 20) * (1 + (heroMult - 1) * 0.55));
        this.baseDamage = Math.round((22 + (this.str - 10) * 5) * heroMult * (passive.damageMult || 1));
        this.speed = (3.8 + (this.agi - 10) * 0.14) * runMods.speedMult * (passive.speedMult || 1);
        this.critChance = Math.min(0.85, 0.08 + (this.agi - 10) * 0.015 + runMods.critBonus + (passive.critBonus || 0));
        this.maxShadows = 2 + Math.floor(this.int / 5) + runMods.extraSlots + (passive.extraSlots || 0);

        document.getElementById('hud-shadow-max').innerText = this.maxShadows;
        document.getElementById('hud-gold').innerText = this.gold;
    }

    takeDamage(amount, isCrit = false) {
        if (this.isDead || gameState !== 'playing') return;
        if (this.invulnTimer > 0) {
            if (!this.dashDodgeNotified) {
                this.dashDodgeNotified = true;
                floatingTexts.push(new FloatingText(this.x, this.y - 26, 'NÉ ĐÒN!', '#67e8f9', true));
            }
            return;
        }
        this.hp -= amount;
        this.hitFlash = 6;
        floatingTexts.push(new FloatingText(
            this.x,
            this.y - 20,
            `${Math.round(amount)}${isCrit ? '!' : ''}`,
            isCrit ? '#fbbf24' : '#ffffff',
            isCrit
        ));

        for (let index = 0; index < 8; index++) {
            particles.push(new Particle(
                this.x,
                this.y,
                '#f43f5e',
                (Math.random() - 0.5) * 5,
                (Math.random() - 0.5) * 5,
                3.5,
                18
            ));
        }

        if (this.hp <= 0) {
            if (!runReviveUsed) {
                runReviveUsed = true;
                this.hp = 1;
                offerRewardedAd({
                    title: 'HỒI SINH 1 LẦN',
                    desc: 'Bạn đã gục ngã. Xem quảng cáo để hồi sinh với 50% HP và tiếp tục trận.',
                    onReward: () => {
                        this.hp = Math.ceil(this.maxHp * 0.5);
                        floatingTexts.push(new FloatingText(this.x, this.y - 40, 'HỒI SINH!', '#86efac', true));
                    },
                    onDecline: () => {
                        this.isDead = true;
                        gameOver(false);
                    }
                });
                return;
            }
            this.isDead = true;
            gameOver(false);
        }
    }

    update(step = 1) {
        if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - step);
        if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - step);
        if (this.attackFaceTimer > 0) this.attackFaceTimer = Math.max(0, this.attackFaceTimer - step);
        if (this.comboResetTimer > 0) {
            this.comboResetTimer = Math.max(0, this.comboResetTimer - step);
            if (this.comboResetTimer === 0) this.comboStep = 0;
        }

        let dx = 0;
        let dy = 0;

        if (keys['w'] || keys['arrowup']) dy -= 1;
        if (keys['s'] || keys['arrowdown']) dy += 1;
        if (keys['a'] || keys['arrowleft']) dx -= 1;
        if (keys['d'] || keys['arrowright']) dx += 1;

        if (joystickActive) {
            dx = joystickVector.x;
            dy = joystickVector.y;
        }

        if (this.dashTime > 0) {
            this.dashTime = Math.max(0, this.dashTime - step);
            const dashSpeed = Math.max(this.speed * 2.8, 10.5);
            this.vx = this.dashDirX * dashSpeed;
            this.vy = this.dashDirY * dashSpeed;
            moveEntity(this, this.vx * step, this.vy * step);

            this.trailTimer += step;
            if (this.trailTimer >= 1.1) {
                this.trailTimer -= 1.1;
                this.phantomTrails.push(new PhantomTrail(this.x, this.y, this.visualAngle, '#38bdf8'));
            }
        } else {
            const inputLen = Math.hypot(dx, dy);
            const nx = inputLen > 0 ? (joystickActive && inputLen <= 1 ? dx : dx / inputLen) : 0;
            const ny = inputLen > 0 ? (joystickActive && inputLen <= 1 ? dy : dy / inputLen) : 0;
            const currentSpeed = this.stealthTimer > 0 ? this.speed * 1.6 : this.speed;
            const targetVx = nx * currentSpeed;
            const targetVy = ny * currentSpeed;
            const velAlpha = 1 - Math.exp(-(inputLen > 0 ? 0.34 : 0.28) * step);
            this.vx += (targetVx - this.vx) * velAlpha;
            this.vy += (targetVy - this.vy) * velAlpha;
            if (Math.hypot(this.vx, this.vy) < 0.04) {
                this.vx = 0;
                this.vy = 0;
            }
            if (this.vx !== 0 || this.vy !== 0) {
                moveEntity(this, this.vx * step, this.vy * step);
            }
        }

        const speedMag = Math.hypot(this.vx, this.vy);
        this.moveRatio = Math.min(1, speedMag / Math.max(0.1, this.speed));
        this.isMoving = this.moveRatio > 0.08;
        this.cloakAnim += (this.isMoving ? 0.12 + this.moveRatio * 0.3 : 0.05) * step;

        if (this.dashTime <= 0 && this.moveRatio > 0.35) {
            if (this.stealthTimer > 0) {
                this.trailTimer += step;
                if (this.trailTimer >= 2.2) {
                    this.trailTimer -= 2.2;
                    this.phantomTrails.push(new PhantomTrail(this.x, this.y, this.visualAngle, '#a855f7'));
                }
            }
            if (this.moveRatio > 0.45) {
                this.dustTimer += step;
                if (this.dustTimer >= 9) {
                    this.dustTimer -= 9;
                    for (let i = 0; i < 2; i++) {
                        particles.push(new Particle(
                            this.x + (Math.random() - 0.5) * 14,
                            this.y + (Math.random() - 0.5) * 14,
                            '#94a3b8',
                            -this.vx * 0.12 + (Math.random() - 0.5) * 0.9,
                            -this.vy * 0.12 - Math.random() * 0.6,
                            2.4,
                            14,
                            'circle'
                        ));
                    }
                }
            }
        }

        this.phantomTrails.forEach(t => t.update(step));
        this.phantomTrails = this.phantomTrails.filter(t => t.life > 0);

        this.x = Math.max(48, Math.min(worldWidth - 48, this.x));
        this.y = Math.max(48, Math.min(worldHeight - 48, this.y));

        if (usingTouch) {
            if (dx !== 0 || dy !== 0) this.angle = Math.atan2(dy, dx);
        } else if (scene3d) {
            const worldMouse = scene3d.screenToWorld(mouse.clientX, mouse.clientY);
            if (worldMouse) {
                this.angle = Math.atan2(worldMouse.y - this.y, worldMouse.x - this.x);
            }
        } else {
            this.angle = Math.atan2(mouse.y + cameraY - this.y, mouse.x + cameraX - this.x);
        }

        const desiredFace = this.dashTime > 0
            ? Math.atan2(this.dashDirY, this.dashDirX)
            : this.attackFaceTimer > 0
                ? this.angle
                : this.moveRatio > 0.12
                    ? Math.atan2(this.vy, this.vx)
                    : this.angle;
        const turnRate = this.dashTime > 0 ? 0.65 : this.attackFaceTimer > 0 ? 0.48 : 0.26;
        const turned = lerpAngle(this.visualAngle, desiredFace, 1 - Math.exp(-turnRate * step));
        this.visualAngle = turned.angle;
        this.turnTilt += (turned.delta - this.turnTilt) * (1 - Math.exp(-0.25 * step));

        const passive = getActiveHero().passive || {};
        const totalRegen = runMods.regenPerSec + (passive.regenPerSec || 0);
        if (totalRegen > 0 && this.hp > 0 && this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + (totalRegen / 60) * step);
        }
        this.autoHarvestTimer = (this.autoHarvestTimer || 0) + step;
        if (this.autoHarvestTimer >= 30) {
            this.autoHarvestTimer = 0;
            autoHarvestNearby(this);
        }

        // Mana Regen
        if (this.mp < this.maxMp) {
            this.mp += (((1.5 + this.int * 0.04) * (passive.mpRegenMult || 1)) / 60) * step;
            if (this.mp > this.maxMp) this.mp = this.maxMp;
        }
        this.summonManaTimer += step;
        if (this.summonManaTimer >= 60) {
            this.summonManaTimer -= 60;
            maintainSummonedShadows();
        }

        // Cooldowns
        if (this.stealthTimer > 0) this.stealthTimer = Math.max(0, this.stealthTimer - step);
        if (this.stealthCd > 0) this.stealthCd = Math.max(0, this.stealthCd - step);
        if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - step);
        if (this.dashAnimTimer > 0) this.dashAnimTimer = Math.max(0, this.dashAnimTimer - step);
        if (this.skillAnimationTimer > 0) {
            this.skillAnimationTimer = Math.max(0, this.skillAnimationTimer - step);
            if (this.skillAnimationTimer === 0) this.skillAnimation = null;
        }
        if (this.reachCd > 0) this.reachCd = Math.max(0, this.reachCd - step);
        if (this.attackCd > 0) this.attackCd = Math.max(0, this.attackCd - step);
        if (this.swordArc > 0) this.swordArc = Math.max(0, this.swordArc - 0.15 * step);

        // HUD Bars
        setHudWidth('hud-hp-bar', `${Math.max(0, (this.hp / this.maxHp) * 100).toFixed(1)}%`);
        setHudText('hud-hp-text', `${Math.ceil(Math.max(0, this.hp))} / ${this.maxHp}`);
        setHudWidth('hud-mp-bar', `${Math.max(0, (this.mp / this.maxMp) * 100).toFixed(1)}%`);
        setHudText('hud-mp-text', `${Math.ceil(Math.max(0, this.mp))} / ${this.maxMp}`);
        setHudWidth('hud-exp-bar', `${Math.min(100, (this.exp / this.maxExp) * 100).toFixed(1)}%`);

        this.updateCdUI('cooldown-dash', this.dashCd);
        this.updateCdUI('cooldown-stealth', this.stealthCd);
        this.updateCdUI('cooldown-reach', this.reachCd);
        this.updateAutoCombat();
    }

    updateCdUI(elemId, current) {
        if (current > 0) {
            setHudHidden(elemId, false);
            setHudText(elemId, (current / 60).toFixed(1) + 's');
        } else {
            setHudHidden(elemId, true);
        }
    }

    playSkillAnimation(name, duration) {
        this.skillAnimation = name;
        this.skillAnimationTimer = duration;
    }

    attack(targetAngle = this.angle) {
        if (this.attackCd > 0) return;
        const hero = getActiveHero();
        const passive = hero.passive || {};
        const isRangedHero = hero.weapon === 'bow' || hero.weapon === 'staff';
        this.angle = targetAngle;
        this.attackFaceTimer = 18;

        const currentCombo = this.comboStep;
        this.activeComboStep = currentCombo;
        this.comboStep = (currentCombo + 1) % 3;
        this.comboResetTimer = 68;
        const isFinisher = !isRangedHero && currentCombo === 2;

        const baseCd = isRangedHero ? 20 : (currentCombo === 1 ? 12.5 : isFinisher ? 16 : 14);
        this.attackCd = baseCd * runMods.attackCdMult * (passive.attackCdMult || 1);
        this.swordArc = isRangedHero ? 0 : 1.0;
        const accentColor = `#${hero.colors.accent.toString(16).padStart(6, '0')}`;
        const pColor = this.stealthTimer > 0 ? '#c084fc' : (isFinisher ? '#fbbf24' : accentColor);

        sfx.playSlash();

        if (isRangedHero) {
            const shots = passive.multiShot || 1;
            const spread = 0.14;
            const isCrit = Math.random() < this.critChance;
            let dmg = this.baseDamage * runMods.damageMult * (isCrit ? 2.1 : 1.0) * (shots > 1 ? 0.78 : 1.0);
            if (this.stealthTimer > 0) {
                dmg *= 2.3;
                this.stealthTimer = 0;
            }
            for (let i = 0; i < shots; i++) {
                const offset = (i - (shots - 1) / 2) * spread;
                const shotAngle = this.angle + offset;
                projectiles.push(new MagicProjectile(
                    this.x + Math.cos(shotAngle) * 20,
                    this.y + Math.sin(shotAngle) * 20,
                    shotAngle,
                    pColor,
                    dmg,
                    {
                        style: hero.weapon === 'bow' ? 'arrow' : 'orb',
                        speed: hero.weapon === 'bow' ? 14 : 11,
                        radius: hero.weapon === 'staff' ? 10 : 8,
                        faction: 'ally',
                        isCrit
                    }
                ));
            }
            if (runMods.lifesteal + (passive.lifesteal || 0) > 0) {
                this.hp = Math.min(this.maxHp, this.hp + dmg * (runMods.lifesteal + (passive.lifesteal || 0)) * 0.35);
            }
            return;
        }

        triggerScreenShake(isFinisher ? 5 : 2.8, isFinisher ? 10 : 7);
        this.phantomTrails.push(new PhantomTrail(this.x, this.y, this.visualAngle, pColor));
        moveEntity(this, Math.cos(this.angle) * (isFinisher ? 14 : 10), Math.sin(this.angle) * (isFinisher ? 14 : 10));

        const hitRadius = 90 + (passive.hitRadiusBonus || 0) + (isFinisher ? 20 : 0);
        const halfArc = isFinisher ? Math.PI : 1.3;
        const comboMult = isFinisher ? 1.32 : 1.0;
        const totalLifesteal = runMods.lifesteal + (passive.lifesteal || 0);

        // Slice Arc Particles (360° golden burst on 3rd-hit finisher)
        const sparkCount = isFinisher ? 28 : 18;
        for (let i = 0; i < sparkCount; i++) {
            const pAngle = isFinisher
                ? (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.2
                : this.angle + (Math.random() - 0.5) * 1.5;
            const speed = (isFinisher ? 7 : 6) + Math.random() * 6;
            particles.push(new Particle(
                this.x + Math.cos(pAngle) * (isFinisher ? 14 : 20),
                this.y + Math.sin(pAngle) * (isFinisher ? 14 : 20),
                pColor,
                Math.cos(pAngle) * speed,
                Math.sin(pAngle) * speed,
                isFinisher ? 4.2 : 3.5, 20, 'spark'
            ));
        }

        const hitTargets = [];
        enemies.forEach(enemy => {
            if (isInAttackArc(this.x, this.y, this.angle, enemy.x, enemy.y, enemy.radius, hitRadius, halfArc)) {
                let isCrit = Math.random() < this.critChance;
                let dmg = this.baseDamage * runMods.damageMult * comboMult * (isCrit ? 2.3 : 1.0);
                if (this.stealthTimer > 0) {
                    dmg *= 2.6;
                    this.stealthTimer = 0;
                }

                const pushAngle = Math.atan2(enemy.y - this.y, enemy.x - this.x);
                const knockDist = enemy.isBoss ? (isFinisher ? 5 : 2) : (isFinisher ? 18 : 9);
                moveEntity(enemy, Math.cos(pushAngle) * knockDist, Math.sin(pushAngle) * knockDist);

                enemy.takeDamage(dmg, isCrit);
                hitTargets.push({ enemy, dmg });
                sfx.playHit();
                if (totalLifesteal > 0) this.hp = Math.min(this.maxHp, this.hp + dmg * totalLifesteal);
            }
        });

        if (isFinisher && hitTargets.length > 0) {
            freezeFrameTimer = Math.max(freezeFrameTimer, 2.5);
        }

        if (passive.lightningBonus && hitTargets.length > 0) {
            const first = hitTargets[0];
            const chain = enemies.find(e => e !== first.enemy && !e.isDead && Math.hypot(e.x - first.enemy.x, e.y - first.enemy.y) < 190);
            if (chain) {
                combatEffects.push(new LightningEffect(first.enemy.x, first.enemy.y, chain.x, chain.y, pColor, 10));
                chain.takeDamage(first.dmg * passive.lightningBonus, false);
            }
        }
    }

    updateAutoCombat() {
        const hero = getActiveHero();
        const passive = hero.passive || {};
        const isRangedHero = hero.weapon === 'bow' || hero.weapon === 'staff';
        const nearbyEnemies = enemies
            .map(enemy => ({ enemy, distance: Math.hypot(enemy.x - this.x, enemy.y - this.y) }))
            .filter(entry => entry.distance < 360);

        if (autoSkillsEnabled && nearbyEnemies.length) {
            const shouldStealth = this.stealthCd <= 0
                && this.mp >= 20
                && this.stealthTimer <= 0
                && (this.hp / this.maxHp <= 0.55 || nearbyEnemies.length >= 3);
            if (shouldStealth) {
                this.useStealth();
            } else {
                const shouldUseReach = this.reachCd <= 0
                    && this.mp >= 25
                    && (nearbyEnemies.length >= 2 || nearbyEnemies.some(({ enemy }) => enemy.isBoss));
                if (shouldUseReach) this.useReach();
            }
        }

        const reachBase = isRangedHero ? 320 : 90 + (passive.hitRadiusBonus || 0);
        const attackTarget = nearbyEnemies
            .filter(({ distance, enemy }) => distance < reachBase + enemy.radius)
            .sort((a, b) => a.distance - b.distance)[0];
        if (attackTarget && this.attackCd <= 0) {
            this.attack(Math.atan2(
                attackTarget.enemy.y - this.y,
                attackTarget.enemy.x - this.x
            ));
        }
    }

    useDash() {
        if (this.dashCd > 0 || this.mp < 10 || this.dashTime > 0) return;
        this.mp -= 10;
        this.dashCd = 120;
        this.dashAnimTimer = 18;

        let dx = 0;
        let dy = 0;
        if (keys['w'] || keys['arrowup']) dy -= 1;
        if (keys['s'] || keys['arrowdown']) dy += 1;
        if (keys['a'] || keys['arrowleft']) dx -= 1;
        if (keys['d'] || keys['arrowright']) dx += 1;
        if (joystickActive) {
            dx = joystickVector.x;
            dy = joystickVector.y;
        }
        const len = Math.hypot(dx, dy);
        this.dashDirX = len > 0.1 ? dx / len : Math.cos(this.angle);
        this.dashDirY = len > 0.1 ? dy / len : Math.sin(this.angle);
        this.dashTime = 10;
        this.invulnTimer = 14;
        this.dashDodgeNotified = false;
        this.visualAngle = Math.atan2(this.dashDirY, this.dashDirX);

        sfx.playSlash();
        triggerScreenShake(2.5, 6);
        floatingTexts.push(new FloatingText(this.x, this.y - 32, 'LƯỚT · 10 MP', '#67e8f9', true));

        for (let i = 0; i < 18; i++) {
            particles.push(new Particle(
                this.x,
                this.y,
                '#38bdf8',
                -this.dashDirX * (2 + Math.random() * 4) + (Math.random() - 0.5) * 3,
                -this.dashDirY * (2 + Math.random() * 4) + (Math.random() - 0.5) * 3,
                3.8,
                22,
                'spark'
            ));
        }
    }

    useStealth() {
        if (this.stealthCd > 0 || this.mp < 20) return;
        this.mp -= 20;
        this.stealthCd = 480;
        this.stealthTimer = 180;
        this.playSkillAnimation('shadowCommanding', 30);
        sfx.playArise();

        floatingTexts.push(new FloatingText(this.x, this.y - 30, 'ẨN TÀNG · 20 MP', '#a855f7', true));
    }

    useReach() {
        if (this.reachCd > 0 || this.mp < 25) return;
        this.mp -= 25;
        this.reachCd = 300;
        this.playSkillAnimation('rulerAuthority', 30);
        sfx.playArise();
        triggerScreenShake(7, 14);

        // Vortex Gravity Wave
        enemies.forEach(enemy => {
            const dist = Math.hypot(enemy.x - this.x, enemy.y - this.y);
            if (dist < 340) {
                combatEffects.push(new LightningEffect(this.x, this.y, enemy.x, enemy.y, '#67e8f9', 16));
                const pullPoint = findOpenPoint(
                    this.x + Math.cos(this.angle) * 55,
                    this.y + Math.sin(this.angle) * 55,
                    enemy.radius
                );
                enemy.x = pullPoint.x;
                enemy.y = pullPoint.y;
                enemy.takeDamage(this.baseDamage * 1.3 * runMods.reachMult * (getActiveHero().passive?.reachMult || 1), true);
            }
        });

        floatingTexts.push(new FloatingText(this.x, this.y - 35, 'BÀN TAY · 25 MP', '#38bdf8', true));
    }

    addExp(amount) {
        this.exp += amount;
        while (this.exp >= this.maxExp) {
            this.exp -= this.maxExp;
            this.level++;
            this.maxExp = Math.floor(this.maxExp * 1.5);
            this.availablePoints += 5;
            this.hp = this.maxHp;
            this.mp = this.maxMp;

            sfx.playLevelUp();
            triggerScreenShake(6, 18);
            floatingTexts.push(new FloatingText(this.x, this.y - 45, 'LEVEL UP!', '#f59e0b', true));
            document.getElementById('hud-level').innerText = this.level;
            document.getElementById('stat-dot').classList.remove('hidden');
            updateSystemModalUI();
        }
        savePlayerProfile();
        updateLobbyUI();
    }

    draw(ctx) {
        // Draw Motion Trails
        this.phantomTrails.forEach(t => t.draw(ctx));

        ctx.save();
        ctx.translate(this.x, this.y);

        if (this.stealthTimer > 0) ctx.globalAlpha = 0.35;

        ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
        ctx.fillRect(-13, 15, 26, 7);
        ctx.fillStyle = this.stealthTimer > 0 ? '#c084fc' : '#22d3ee';
        ctx.fillRect(-5, 18, 10, 2);

        // Directional Sprite
        drawHeroPixelArt(ctx, {
            pixelSize: 2.5,
            angle: this.visualAngle,
            stealth: this.stealthTimer > 0,
            animationFrame: Math.floor(this.cloakAnim),
            ability: this.skillAnimationTimer > 0 || this.swordArc > 0,
            hitFlash: this.hitFlash > 0
        });

        // Attack Slice Ribbon
        if (this.swordArc > 0) {
            ctx.save();
            ctx.rotate(this.visualAngle);
            ctx.strokeStyle = 'rgba(0, 242, 254, 0.28)';
            ctx.lineWidth = 12;
            ctx.beginPath();
            ctx.arc(0, 0, 48, -1.2, 1.2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.restore();
        }

        ctx.restore();
    }
}

// Enemy Base & AAA Models (Ant Monarch, Orcs, Goblins)
class Enemy {
    constructor(x, y, type, isBoss = false) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.isBoss = isBoss;

        this.setupStats();
        this.hp = this.maxHp;
        this.angle = 0;
        this.hitFlash = 0;
        this.wingAnim = 0;
        this.soldierOrbitOffset = Math.random() * Math.PI * 2;
        this.attackCooldown = 0;
        this.skillCooldown = 180 + Math.floor(Math.random() * 100);
        this.isAggroed = false;
        this.aggroTarget = null;
        this.retargetTimer = 0;
        this.isDead = false;
        this.pathTimer = 0;
        this.pathWaypoint = null;
        this.castTimer = 0;
        this.castDuration = 1;
        this.castX = 0;
        this.castY = 0;
        this.castRadius = 0;
        this.castName = '';
        this.castSkillType = null;
    }

    setupStats() {
        const archetypes = {
            goblin: { name: 'Yêu Tinh Sát Thủ', color: '#84cc16' },
            orc: { name: 'Thượng Tộc Orc Chiến Binh', color: '#ef4444' },
            wolf: { name: 'Sói Ma Ảnh', color: '#38bdf8' },
            mage: { name: 'Pháp Sư Hầm Ngục', color: '#c084fc' },
            archer: { name: 'Cung Thủ Hầm Ngục', color: '#a3e635' },
            knight: { name: 'Kỵ Sĩ Hắc Ám', color: '#f97316' },
            ant: { name: 'CHÚA TỂ KIẾN HƯ KHÔNG (BOSS)', color: '#a855f7' },
            demonKing: { name: 'BẠCH QUỶ VƯƠNG (BOSS)', color: '#fb7185' },
            iceMonarch: { name: 'BĂNG TINH LINH VƯƠNG (BOSS)', color: '#38bdf8' },
            orcKing: { name: 'ĐẠI TÙ TRƯỞNG GORMAK (BOSS)', color: '#ef4444' },
            spider: { name: 'Nhện Độc Hầm Ngục', color: '#84cc16' },
            skeleton: { name: 'Kiếm Sĩ Xương', color: '#e2e8f0' },
            slime: { name: 'Slime Axit', color: '#22d3ee' },
            wraith: { name: 'Oán Linh', color: '#c4b5fd' },
            iceGolem: { name: 'Người Đá Băng', color: '#7dd3fc' },
            wyvern: { name: 'Thằn Lằn Bay', color: '#fb7185' },
            scorpion: { name: 'Bọ Cạp Cát', color: '#fbbf24' }
        };
        const archetype = archetypes[this.type] || archetypes.goblin;
        const creature = CREATURE_STATS[this.type] || CREATURE_STATS.goblin;
        this.name = archetype.name;
        this.radius = creature.radius;
        this.maxHp = Math.round((creature.hp + (this.isBoss ? 300 : 18)) * activePowerScale);
        this.speed = creature.speed;
        this.damage = creature.damage * activePowerScale;
        this.expVal = creature.exp;
        this.goldVal = Math.max(12, Math.round(creature.exp * 0.45));
        this.color = archetype.color;
        this.rangedAttackTimer = 55 + Math.floor(Math.random() * 35);
    }

    update(step = 1) {
        this.wingAnim += 0.3 * step;
        if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - step);
        if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - step);
        if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - step);
        const targets = [player, ...shadowSoldiers].filter(candidate =>
            candidate.hp > 0 && (candidate !== player || player.stealthTimer <= 0)
        );
        const isRanged = ['mage', 'archer', 'wyvern', 'wraith'].includes(this.type);
        const aggroRange = this.isBoss ? 650 : isRanged ? 460 : 320;
        const targetScore = candidate => {
            const distance = Math.hypot(candidate.x - this.x, candidate.y - this.y);
            const shadowThreat = candidate !== player
                ? 70 + (candidate.targetEnemy === this ? 150 : 0)
                : 0;
            return distance - shadowThreat;
        };

        if (this.retargetTimer > 0) this.retargetTimer = Math.max(0, this.retargetTimer - step);
        if (!this.isAggroed || this.retargetTimer <= 0
            || !this.aggroTarget || !targets.includes(this.aggroTarget)) {
            const currentTarget = targets.filter(candidate =>
                Math.hypot(candidate.x - this.x, candidate.y - this.y) < aggroRange
            ).reduce((best, candidate) =>
                !best || targetScore(candidate) < targetScore(best) ? candidate : best, null);
            if (currentTarget) {
                this.aggroTarget = currentTarget;
                this.isAggroed = true;
            } else if (!this.isAggroed) {
                this.aggroTarget = null;
            }
            this.retargetTimer = 24;
        }
        const target = this.isAggroed && targets.includes(this.aggroTarget) ? this.aggroTarget : null;
        const minDist = target ? Math.hypot(target.x - this.x, target.y - this.y) : Infinity;

        if (target) {
            this.angle = Math.atan2(target.y - this.y, target.x - this.x);
            const keepDistance = isRanged ? (this.type === 'archer' ? 300 : 250) : this.radius + target.radius + 4;
            if (minDist > keepDistance) {
                if (!this.pathWaypoint || this.pathTimer <= 0
                    || Math.hypot(this.pathWaypoint.x - this.x, this.pathWaypoint.y - this.y) < 12) {
                    this.pathWaypoint = findNavigationWaypoint(this, target.x, target.y);
                    this.pathTimer = 20;
                }
                this.pathTimer -= step;
                const stepAngle = Math.atan2(this.pathWaypoint.y - this.y, this.pathWaypoint.x - this.x);
                this.angle = stepAngle;
                moveEntity(this, Math.cos(stepAngle) * this.speed * step, Math.sin(stepAngle) * this.speed * step);
            }
        }

        if (this.castTimer > 0) {
            this.castTimer = Math.max(0, this.castTimer - step);
            if (this.castTimer === 0) {
                if (this.castSkillType === 'archer') {
                    const skillTarget = targets.reduce((nearest, victim) => {
                        const distance = Math.hypot(victim.x - this.castX, victim.y - this.castY);
                        return distance < nearest.distance ? { victim, distance } : nearest;
                    }, { victim: null, distance: 100 }).victim;
                    if (skillTarget) {
                        const baseAngle = Math.atan2(skillTarget.y - this.y, skillTarget.x - this.x);
                        [-0.18, 0, 0.18].forEach(offset => projectiles.push(new MagicProjectile(
                            this.x, this.y, baseAngle + offset, this.color, this.damage * 0.7,
                            { style: 'arrow', speed: 10, faction: 'enemy' }
                        )));
                    }
                } else {
                    targets.forEach(victim => {
                        if (Math.hypot(victim.x - this.castX, victim.y - this.castY) > this.castRadius) return;
                        if (this.castSkillType === 'wraith') {
                            combatEffects.push(new LightningEffect(this.x, this.y, victim.x, victim.y, this.color, 14));
                        } else {
                            for (let spark = 0; spark < 8; spark++) {
                                particles.push(new Particle(
                                    victim.x,
                                    victim.y,
                                    this.castSkillType === 'mage' ? '#c084fc' : '#fb7185',
                                    (Math.random() - 0.5) * 7,
                                    (Math.random() - 0.5) * 7,
                                    4,
                                    20,
                                    this.castSkillType === 'wyvern' ? 'flame' : 'circle'
                                ));
                            }
                        }
                        const damageMultiplier = this.castSkillType
                            ? this.castSkillType === 'mage' ? 1.15 : 0.8
                            : this.type === 'mage' ? 1 : 0.65;
                        victim.takeDamage(this.damage * damageMultiplier, true);
                    });
                }
            }
        } else if (target && isRanged && minDist < 410 && this.skillCooldown <= 0) {
            this.startSkillTelegraph(target);
            this.skillCooldown = this.isBoss ? 190 : 260 + Math.floor(Math.random() * 90);
        } else if (target && isRanged && minDist < 430) {
            this.rangedAttackTimer -= step;
            if (this.rangedAttackTimer <= 0) {
                const angle = Math.atan2(target.y - this.y, target.x - this.x);
                projectiles.push(new MagicProjectile(
                    this.x + Math.cos(angle) * this.radius,
                    this.y + Math.sin(angle) * this.radius,
                    angle,
                    this.type === 'archer' ? '#bef264' : this.color,
                    this.damage,
                    {
                        style: this.type === 'archer' ? 'arrow' : 'orb',
                        speed: this.type === 'archer' ? 10 : 7.5,
                        faction: 'enemy'
                    }
                ));
                this.rangedAttackTimer = this.type === 'archer' ? 78 : 92;
            }
        } else if (target && minDist < this.radius + target.radius + 8 && this.attackCooldown <= 0) {
            this.startTelegraph(target);
        }

        if (this.isBoss && Math.hypot(player.x - this.x, player.y - this.y) < 620) {
            if (!bossFound) {
                bossFound = true;
                document.getElementById('boss-title').innerHTML = `<i class="fa-solid fa-skull-crossbones"></i> ${this.name}`;
                setHudText('hud-wave-count', 'ĐÃ TÌM THẤY TRÙM');
            }
            setHudHidden('boss-hud', false);
            setHudWidth('boss-hp-bar', `${Math.max(0, (this.hp / this.maxHp) * 100).toFixed(1)}%`);
            setHudText('boss-hp-text', `${Math.ceil(Math.max(0, this.hp))} / ${this.maxHp}`);
        }
    }

    startTelegraph(target) {
        this.castSkillType = null;
        this.castX = target.x;
        this.castY = target.y;
        this.castRadius = this.radius + target.radius + 10;
        this.castTimer = this.isBoss ? 34 : 22;
        this.castDuration = this.castTimer;
        this.castName = this.isBoss ? 'TRỌNG KÍCH' : 'ĐÒN ĐÁNH';
        this.attackCooldown = 52;
    }

    startSkillTelegraph(target) {
        this.castSkillType = this.type;
        this.castX = target.x;
        this.castY = target.y;
        this.castRadius = this.type === 'archer' ? 100 : this.type === 'wraith' ? 42 : this.isBoss ? 110 : 82;
        this.castTimer = this.isBoss ? 48 : 36;
        this.castDuration = this.castTimer;
        this.castName = {
            mage: 'BÙNG NỔ MA LỰC',
            archer: 'LOẠN TIỄN',
            wraith: 'LÔI KÍCH OÁN LINH',
            wyvern: 'HƠI THỞ HẮC DIỆM'
        }[this.type] || 'KỸ NĂNG QUÁI';
    }

    takeDamage(amount, isCrit) {
        if (this.isDead) return;
        this.hp -= amount;
        this.hitFlash = 6;
        floatingTexts.push(new FloatingText(this.x, this.y - 20, `${Math.round(amount)}${isCrit ? '!' : ''}`, isCrit ? '#fbbf24' : '#ffffff', isCrit));

        for (let i = 0; i < 8; i++) {
            particles.push(new Particle(this.x, this.y, '#f43f5e', (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 3.5, 18));
        }

        if (this.hp <= 0) this.die();
    }

    die() {
        if (this.isDead) return;
        this.isDead = true;
        runGold += this.goldVal;
        setHudText('hud-gold', String(player.gold + runGold));
        totalKills++;
        const mpOnKill = getActiveHero().passive?.mpOnKill || 0;
        if (mpOnKill > 0) player.mp = Math.min(player.maxMp, player.mp + mpOnKill);
        shadowSoldiers.forEach(shadow => shadow.gainExperience(this.expVal));
        questKills++;
        updateQuestUI();

        corpses.push(new Corpse(this.x, this.y, this.type, this.isBoss, {
            maxHp: this.maxHp / activePowerScale,
            damage: this.damage / activePowerScale,
            speed: this.speed
        }));

        if (this.isBoss) {
            setHudHidden('boss-hud', true);
            bossDefeated = true;
            setHudText('hud-wave-count', 'TRÙM ĐÃ BỊ HẠ');
            // Dissolve remaining minions when the gate boss falls so players can safely extract and finish.
            enemies.forEach(remaining => {
                if (remaining === this) return;
                for (let i = 0; i < 6; i++) {
                    particles.push(new Particle(
                        remaining.x,
                        remaining.y,
                        '#a855f7',
                        (Math.random() - 0.5) * 4,
                        -Math.random() * 4,
                        4,
                        24,
                        'flame'
                    ));
                }
            });
            enemies = [];
            projectiles = projectiles.filter(projectile => projectile.faction === 'ally');
            openArmyManagementModal(true);
            return;
        }

        enemies = enemies.filter(e => e !== this);
        if (totalKills % 5 === 0) offerCardChoice();
    }
}

// Shadow Army (Valen, Iron & Knights)
class ShadowSoldier {
    constructor(x, y, shadowRecord) {
        this.x = x;
        this.y = y;
        this.type = shadowRecord.type;
        this.rosterId = shadowRecord.id;
        this.record = shadowRecord;
        this.displayName = shadowRecord.name;
        this.level = shadowRecord.level;
        this.rank = shadowRecord.rank;
        this.soldierId = shadowSoldierSequence++;
        this.radius = Math.max(14, (CREATURE_STATS[this.type]?.radius || 22) * 0.7);
        this.refreshStats(true);
        this.speed = (shadowRecord.baseSpeed || CREATURE_STATS[this.type]?.speed || 2) * 0.6;
        this.angle = 0;
        this.targetEnemy = null;
        this.attackCooldown = 0;
        this.animFrame = 0;
        this.pathTimer = 0;
        this.pathWaypoint = null;
        this.mineTimer = 0;
        this.resourceTarget = null;
        this.isMining = false;
        this.hitFlash = 0;
        this.isDead = false;
    }

    refreshStats(resetHealth = false) {
        const stats = getShadowStats(this.record);
        const healthRatio = this.maxHp ? this.hp / this.maxHp : 1;
        this.maxHp = stats.hp;
        this.damage = stats.damage;
        this.hp = resetHealth ? this.maxHp : Math.min(this.maxHp, this.maxHp * healthRatio);
    }

    gainExperience(amount) {
        this.record.exp += amount;
        while (this.record.exp >= this.record.maxExp) {
            this.record.exp -= this.record.maxExp;
            this.record.level++;
            this.record.maxExp = Math.floor(this.record.maxExp * 1.25);
            this.refreshStats();
            floatingTexts.push(new FloatingText(this.x, this.y - 38, `${this.displayName} LÊN CẤP ${this.record.level}!`, '#c084fc', true));
        }
        this.level = this.record.level;
        if (playerProfile.shadowRoster.includes(this.record)) savePlayerProfile();
        updateArmyManagementModal();
    }

    takeDamage(amount, isCrit = false) {
        if (this.hp <= 0) return;
        this.hp -= amount;
        this.hitFlash = 6;
        floatingTexts.push(new FloatingText(
            this.x,
            this.y - 20,
            `${Math.round(amount)}${isCrit ? '!' : ''}`,
            isCrit ? '#fbbf24' : '#e9d5ff',
            isCrit
        ));
        if (this.hp <= 0) this.isDead = true;
    }

    update(step = 1) {
        this.animFrame += step;
        if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - step);
        const targetDistance = this.targetEnemy ? Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.y - this.y) : Infinity;
        const targetTooFar = shadowCommand === 'follow'
            ? targetDistance > 420 || Math.hypot(this.targetEnemy.x - player.x, this.targetEnemy.y - player.y) > 420
            : shadowCommand === 'free' && targetDistance > 360;
        if (!enemies.includes(this.targetEnemy) || targetTooFar) {
            this.targetEnemy = null;
        }

        const attackRange = shadowCommand === 'attack' ? 560 : shadowCommand === 'free' ? 360 : 300;
        const targetLoad = enemy => shadowSoldiers.filter(shadow => shadow !== this && shadow.targetEnemy === enemy).length;
        const bestTarget = enemies.filter(enemy => {
            const closeToSoldier = Math.hypot(enemy.x - this.x, enemy.y - this.y) < attackRange;
            const closeToPlayer = shadowCommand === 'follow'
                && Math.hypot(enemy.x - player.x, enemy.y - player.y) < 360
                && Math.hypot(enemy.x - this.x, enemy.y - this.y) < 420;
            return closeToSoldier || closeToPlayer;
        }).reduce((best, enemy) => {
            const score = Math.hypot(enemy.x - this.x, enemy.y - this.y) + targetLoad(enemy) * 150;
            return !best || score < best.score ? { enemy, score } : best;
        }, null);
        if (bestTarget && (!this.targetEnemy
            || !enemies.includes(this.targetEnemy)
            || Math.hypot(this.targetEnemy.x - this.x, this.targetEnemy.y - this.y) + targetLoad(this.targetEnemy) * 150 > bestTarget.score + 180)) {
            this.targetEnemy = bestTarget.enemy;
        }

        if (this.targetEnemy) {
            const target = this.targetEnemy;
            const attackers = shadowSoldiers
                .filter(shadow => shadow.targetEnemy === target)
                .sort((a, b) => a.soldierId - b.soldierId);
            const slot = Math.max(0, attackers.indexOf(this));
            const slotAngle = (Math.PI * 2 * slot) / Math.max(1, attackers.length) + target.soldierOrbitOffset;
            const isRangedShadow = this.type === 'mage' || this.type === 'archer';
            const approachDistance = isRangedShadow ? (this.type === 'archer' ? 255 : 220) : target.radius + this.radius + 14;
            const goalX = target.x + Math.cos(slotAngle) * approachDistance;
            const goalY = target.y + Math.sin(slotAngle) * approachDistance;
            this.moveTo(goalX, goalY, step);

            const distanceToTarget = Math.hypot(target.x - this.x, target.y - this.y);
            if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - step);
            const reach = isRangedShadow ? (this.type === 'archer' ? 285 : 245) : target.radius + this.radius + 24;
            if (distanceToTarget <= reach && this.attackCooldown <= 0) {
                if (isRangedShadow) {
                    projectiles.push(new MagicProjectile(
                        this.x,
                        this.y,
                        Math.atan2(target.y - this.y, target.x - this.x),
                        this.type === 'archer' ? '#bef264' : '#c084fc',
                        this.damage,
                        { style: this.type === 'archer' ? 'arrow' : 'orb', faction: 'ally' }
                    ));
                } else {
                    combatEffects.push(new LightningEffect(this.x, this.y, target.x, target.y, '#c084fc', 8));
                    target.takeDamage(this.damage, false);
                }
                this.attackCooldown = isRangedShadow ? 92 : this.type === 'wolf' ? 42 : 56;
            }
        } else if (shadowCommand === 'free') {
            this.mineNearestResource(step);
        } else {
            this.isMining = false;
            this.followFormation(step);
        }

        if (this.hp <= 0) {
            shadowSoldiers = shadowSoldiers.filter(s => s !== this);
            updateShadowCountHUD();
        }
    }

    mineNearestResource(step = 1) {
        if (!this.resourceTarget || this.resourceTarget.amount <= 0) {
            this.resourceTarget = resourceNodes
                .filter(node => node.amount > 0)
                .reduce((nearest, node) => {
                    const distance = Math.hypot(node.x - this.x, node.y - this.y);
                    return distance < nearest.distance ? { node, distance } : nearest;
                }, { node: null, distance: Infinity }).node;
        }
        if (!this.resourceTarget) {
            this.isMining = false;
            this.followFormation(step);
            return;
        }

        const node = this.resourceTarget;
        const distance = Math.hypot(node.x - this.x, node.y - this.y);
        if (distance > 34) {
            this.isMining = false;
            this.moveTo(node.x, node.y, step);
            return;
        }

        this.isMining = true;
        this.mineTimer += step;
        if (this.mineTimer >= 75) {
            this.mineTimer -= 75;
            harvestResource(node);
            if (node.amount <= 0) this.resourceTarget = null;
        }
    }

    moveTo(goalX, goalY, step = 1) {
        if (!this.pathWaypoint || this.pathTimer <= 0
            || Math.hypot(this.pathWaypoint.x - this.x, this.pathWaypoint.y - this.y) < 10) {
            this.pathWaypoint = findNavigationWaypoint(this, goalX, goalY);
            this.pathTimer = 18;
        }
        this.pathTimer -= step;
        let moveX = this.pathWaypoint.x - this.x;
        let moveY = this.pathWaypoint.y - this.y;
        let moveLength = Math.hypot(moveX, moveY);
        if (moveLength > 0) {
            moveX /= moveLength;
            moveY /= moveLength;
        }

        shadowSoldiers.forEach(shadow => {
            if (shadow === this) return;
            const dx = this.x - shadow.x;
            const dy = this.y - shadow.y;
            const distance = Math.hypot(dx, dy);
            if (distance > 0 && distance < 54) {
                const separation = (54 - distance) / 54;
                moveX += (dx / distance) * separation * 1.4;
                moveY += (dy / distance) * separation * 1.4;
            }
        });

        moveLength = Math.hypot(moveX, moveY);
        if (moveLength > 0) {
            this.angle = Math.atan2(moveY, moveX);
            moveEntity(this, (moveX / moveLength) * this.speed * step, (moveY / moveLength) * this.speed * step);
        }
    }

    followFormation(step = 1) {
        const soldiers = shadowSoldiers.slice().sort((a, b) => a.soldierId - b.soldierId);
        const slot = Math.max(0, soldiers.indexOf(this));
        const angle = (Math.PI * 2 * slot) / Math.max(1, soldiers.length);
        this.moveTo(player.x + Math.cos(angle) * 82, player.y + Math.sin(angle) * 82, step);
    }
}

// Corpse Entity for Shadow Extraction
class Corpse {
    constructor(x, y, type, isBoss, sourceStats = null) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.isBoss = isBoss;
        this.sourceStats = sourceStats;
        this.timer = 600;
    }

    update(step = 1) {
        this.timer -= step;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        const pulse = Math.sin(Date.now() / 120) * 8;
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 + pulse);
        aura.addColorStop(0, 'rgba(168, 85, 247, 0.95)');
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, 32 + pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#3b0764';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// Global Game State
let player = new Player();
let enemies = [];
let shadowSoldiers = [];
let pendingShadows = [];
let shadowSoldierSequence = 0;
let corpses = [];
let particles = [];
let combatEffects = [];
let projectiles = [];
let floatingTexts = [];

let activeDungeon = DUNGEONS[0];
let bossFound = false;
let bossDefeated = false;
let totalKills = 0;
let totalShadowsArised = 0;
let runGold = 0;
let questKills = 0;
let questArised = 0;
let shadowCommand = 'follow';
let autoSkillsEnabled = true;

function setShadowCommand(command) {
    shadowCommand = command;
    const heroShort = getActiveHero().name.split(' ')[0];
    const labels = {
        attack: 'Tấn công mục tiêu gần nhất',
        follow: `Bảo vệ ${heroShort}`,
        free: 'Tự do chiến đấu và khai thác'
    };
    const label = `Lệnh hiện tại: ${labels[command]}`;
    document.getElementById('army-command-status').innerText = label;
    document.getElementById('army-command-status-modal').innerText = `Lệnh: ${labels[command]}`;
    shadowSoldiers.forEach(shadow => {
        shadow.targetEnemy = null;
        shadow.resourceTarget = null;
        shadow.mineTimer = 0;
    });
}

function updateAutoSkillsButton() {
    const button = document.getElementById('btn-auto-skills');
    const label = document.getElementById('auto-skills-label');
    button.setAttribute('aria-pressed', String(autoSkillsEnabled));
    label.innerText = `AUTO KỸ NĂNG: ${autoSkillsEnabled ? 'BẬT' : 'TẮT'}`;
    button.classList.toggle('border-emerald-400', autoSkillsEnabled);
    button.classList.toggle('bg-emerald-950/90', autoSkillsEnabled);
    button.classList.toggle('text-emerald-100', autoSkillsEnabled);
    button.classList.toggle('border-slate-500', !autoSkillsEnabled);
    button.classList.toggle('bg-slate-900/90', !autoSkillsEnabled);
    button.classList.toggle('text-slate-300', !autoSkillsEnabled);
}

function formatEquipmentBonus(item) {
    return Object.entries(item.bonus)
        .map(([stat, value]) => `+${value} ${stat.toUpperCase()}`)
        .join(' / ');
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

function getShadowStats(shadow) {
    const creature = CREATURE_STATS[shadow.type] || CREATURE_STATS.goblin;
    const rankBonus = 1 + shadow.rank * 0.1;
    const armyBonus = 1 + playerProfile.shadowRank * 0.08;
    return {
        hp: Math.round(((shadow.baseHp || creature.hp * 0.6) + (shadow.level - 1) * 12) * rankBonus * armyBonus * starMultiplier(shadow.stars || 1)),
        damage: Math.round(((shadow.baseDamage || creature.damage * 0.6) + (shadow.level - 1) * 0.8) * rankBonus * (1 + playerProfile.shadowRank * 0.06) * starMultiplier(shadow.stars || 1) * runMods.shadowDamageMult * (getActiveHero().passive?.shadowDamageMult || 1))
    };
}

function renderLobbyArmy() {
    const roster = playerProfile.shadowRoster;
    document.getElementById('lobby-army-owned-count').innerText = roster.length;
    document.getElementById('lobby-army-capacity').innerText = player.maxShadows;
    document.getElementById('lobby-army-mana').innerText = player.maxMp;
    document.getElementById('lobby-army-roster').innerHTML = roster.length
        ? roster.map(shadow => {
            const stats = getShadowStats(shadow);
            const crystals = 1 + Math.floor(shadow.rank / 3);
            return `<article class="lobby-item-card">
                <div class="min-w-0">
                    <div class="font-bold text-purple-200">${escapeHTML(shadow.name)} <span class="text-xs text-amber-300">LV.${shadow.level} ${'★'.repeat(shadow.stars || 1)}</span></div>
                    <div class="text-xs text-slate-400">${escapeHTML(shadow.title)} · ${SHADOW_RANKS[shadow.rank]}</div>
                    <div class="mt-1 text-xs text-cyan-200">HP ${stats.hp} · Công ${stats.damage} · EXP ${Math.floor(shadow.exp)}/${shadow.maxExp}</div>
                </div>
                <button class="lobby-action-button shrink-0" data-release-shadow="${escapeHTML(shadow.id)}">Giải trừ · +${crystals} tinh thạch</button>
            </article>`;
        }).join('')
        : '<p class="rounded-xl border border-dashed border-purple-800 p-6 text-center text-sm text-slate-400 md:col-span-2">Chưa sở hữu lính bóng tối. Hãy thu phục bóng từ xác quái trong hầm ngục.</p>';
}

function renderSummonModal() {
    const activeIds = new Set(shadowSoldiers.map(shadow => shadow.rosterId));
    const activeLimit = Math.max(0, player.maxShadows - shadowSoldiers.length);
    document.getElementById('summon-current-mana').innerText = `${Math.floor(player.mp)} / ${player.maxMp} MP`;
    document.getElementById('summon-army-list').innerHTML = playerProfile.shadowRoster.length
        ? playerProfile.shadowRoster.map(shadow => {
            const cost = shadowSummonCost(shadow);
            const stats = getShadowStats(shadow);
            const isActive = activeIds.has(shadow.id);
            const canSummon = !isActive && activeLimit > 0 && player.mp >= cost;
            return `<article class="lobby-item-card">
                <div class="min-w-0">
                    <div class="font-bold text-purple-200">${escapeHTML(shadow.name)} <span class="text-xs text-amber-300">LV.${shadow.level} ${'★'.repeat(shadow.stars || 1)}</span></div>
                    <div class="text-xs text-slate-400">${escapeHTML(shadow.title)} · ${SHADOW_RANKS[shadow.rank]} · HP ${stats.hp} · Công ${stats.damage}</div>
                    <div class="mt-1 text-xs text-cyan-300">Triệu hồi ${cost} MP · Duy trì ${shadowUpkeepCost(shadow).toFixed(1)} MP/giây</div>
                </div>
                <button class="lobby-action-button shrink-0" data-summon-shadow="${escapeHTML(shadow.id)}" ${canSummon ? '' : 'disabled'}>${isActive ? 'Đang triệu hồi' : 'Triệu hồi'}</button>
            </article>`;
        }).join('')
        : '<p class="rounded-xl border border-dashed border-purple-800 p-6 text-center text-sm text-slate-400">Quân đoàn chưa có lính. Thu phục quái trong hầm để thu nạp vào quân đoàn.</p>';

    const available = playerProfile.shadowRoster.filter(shadow => !activeIds.has(shadow.id));
    const nextSummons = available.slice(0, activeLimit);
    const nextCost = nextSummons.reduce((sum, shadow) => sum + shadowSummonCost(shadow), 0);
    const nextUpkeep = nextSummons.reduce((sum, shadow) => sum + shadowUpkeepCost(shadow), 0);
    document.getElementById('summon-cost-summary').innerText =
        `Đang gọi ${shadowSoldiers.length}/${player.maxShadows} · Toàn bộ gọi thêm: ${nextCost} MP · Duy trì: ${nextUpkeep.toFixed(1)} MP/giây`;
    document.getElementById('btn-summon-all').disabled = !nextSummons.length || player.mp < nextCost;
}

function updateArmyManagementModal(force = false) {
    if (!force && !isModalOpen('army-management-modal')) return;
    const pendingList = document.getElementById('army-pending-list');
    const activeList = document.getElementById('army-active-list');
    if (!pendingList || !activeList) return;
    document.getElementById('army-pending-count').innerText = pendingShadows.length;
    document.getElementById('btn-retain-all-shadows').disabled = pendingShadows.length === 0;
    const bossCorpseAvailable = corpses.some(corpse => corpse.isBoss);
    document.getElementById('btn-extract-boss').classList.toggle('hidden', !bossCorpseAvailable);
    document.getElementById('btn-complete-dungeon').classList.toggle('hidden', !bossDefeated);
    document.getElementById('army-boss-status').classList.toggle('hidden', !bossDefeated);
    pendingList.innerHTML = pendingShadows.length
        ? pendingShadows.map(shadow => {
            const stats = getShadowStats(shadow);
            return `<article class="lobby-item-card">
                <div class="min-w-0">
                    <div class="font-bold text-purple-200">${escapeHTML(shadow.name)} · LV.${shadow.level}</div>
                    <div class="text-xs text-slate-400">${escapeHTML(shadow.title)} · HP ${stats.hp} · Công ${stats.damage}</div>
                </div>
                <button class="lobby-action-button shrink-0" data-retain-shadow="${escapeHTML(shadow.id)}">Lưu giữ</button>
            </article>`;
        }).join('')
        : '<p class="text-xs text-slate-500">Chưa có bóng mới chờ lưu. Bóng không được lưu sẽ đổi thành tinh thạch khi kết thúc hầm ngục.</p>';

    activeList.innerHTML = playerProfile.shadowRoster.length
        ? playerProfile.shadowRoster.map(shadow => {
            const active = shadowSoldiers.some(soldier => soldier.rosterId === shadow.id);
            const stats = getShadowStats(shadow);
            return `<article class="lobby-item-card">
                <div class="min-w-0">
                    <div class="font-bold text-purple-200">${escapeHTML(shadow.name)} · LV.${shadow.level}</div>
                    <div class="text-xs text-slate-400">${escapeHTML(shadow.title)} · HP ${stats.hp} · Công ${stats.damage} · EXP ${Math.floor(shadow.exp)}/${shadow.maxExp}</div>
                </div>
                ${active
                    ? `<button class="lobby-action-button shrink-0" data-dismiss-shadow="${escapeHTML(shadow.id)}">Thu hồi</button>`
                    : `<button class="lobby-action-button shrink-0" data-summon-shadow="${escapeHTML(shadow.id)}" ${shadowSoldiers.length >= player.maxShadows || player.mp < shadowSummonCost(shadow) ? 'disabled' : ''}>Triệu hồi · ${shadowSummonCost(shadow)} MP</button>`}
            </article>`;
        }).join('')
        : '<p class="text-xs text-slate-500">Quân đoàn chưa có lính đã lưu.</p>';
    document.getElementById('army-mana-current').innerText = `${Math.floor(player.mp)} / ${player.maxMp} MP`;
    document.getElementById('army-active-count').innerText = `${shadowSoldiers.length} / ${player.maxShadows}`;
}

function openArmyManagementModal(force = false) {
    if (gameState !== 'playing') return;
    if (!force && isGamePaused) return;
    IN_GAME_MODALS.forEach(hideModalElement);
    const modal = document.getElementById('army-management-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    updateArmyManagementModal(true);
    syncPauseState();
}

function closeArmyManagementModal() {
    hideModalElement('army-management-modal');
    syncPauseState();
}

function retainShadow(shadowId) {
    const index = pendingShadows.findIndex(shadow => shadow.id === shadowId);
    if (index < 0) return;
    const [shadow] = pendingShadows.splice(index, 1);
    playerProfile.shadowRoster.push(shadow);
    playerProfile.shadowSoldiers = playerProfile.shadowRoster.length;
    savePlayerProfile();
    updateLobbyUI();
    updateArmyManagementModal();
}

function retainAllPendingShadows() {
    if (!pendingShadows.length) return;
    playerProfile.shadowRoster.push(...pendingShadows);
    playerProfile.shadowSoldiers = playerProfile.shadowRoster.length;
    const retainedCount = pendingShadows.length;
    pendingShadows = [];
    savePlayerProfile();
    updateLobbyUI();
    updateArmyManagementModal();
    floatingTexts.push(new FloatingText(player.x, player.y - 42, `ĐÃ LƯU ${retainedCount} BÓNG MỚI`, '#c084fc', true));
}

function extractBossCorpse() {
    const bossCorpse = corpses.find(corpse => corpse.isBoss);
    if (bossCorpse) extractCorpse(bossCorpse);
}

function completeDungeon() {
    if (!bossDefeated) return;
    const modal = document.getElementById('army-management-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    gameOver(true);
}

function dismissSummonedShadow(shadowId) {
    shadowSoldiers = shadowSoldiers.filter(shadow => shadow.rosterId !== shadowId);
    updateShadowCountHUD();
    updateArmyManagementModal();
    renderSummonModal();
}

function summonShadow(shadowId) {
    const shadow = playerProfile.shadowRoster.find(entry => entry.id === shadowId);
    if (!shadow || shadowSoldiers.some(active => active.rosterId === shadowId)) return false;
    if (shadowSoldiers.length >= player.maxShadows) {
        notifySummon('Đã đạt giới hạn triệu hồi theo chỉ số INT.');
        return false;
    }
    const cost = shadowSummonCost(shadow);
    if (player.mp < cost) {
        notifySummon(`Không đủ mana. Cần ${cost} MP để triệu hồi ${shadow.name}.`);
        return false;
    }
    player.mp -= cost;
    const angle = Math.random() * Math.PI * 2;
    const distance = 62 + Math.random() * 24;
    let summonX = Math.max(48, Math.min(worldWidth - 48, player.x + Math.cos(angle) * distance));
    let summonY = Math.max(48, Math.min(worldHeight - 48, player.y + Math.sin(angle) * distance));
    if (overlapsDungeonObstacle(summonX, summonY, 26)) {
        const clearPoint = findOpenPoint(summonX, summonY, 24);
        summonX = clearPoint.x;
        summonY = clearPoint.y;
    }
    shadowSoldiers.push(new ShadowSoldier(
        summonX,
        summonY,
        shadow
    ));
    updateShadowCountHUD();
    renderSummonModal();
    updateArmyManagementModal();
    return true;
}

function summonAllAffordable() {
    const activeIds = new Set(shadowSoldiers.map(shadow => shadow.rosterId));
    const availableSlots = Math.max(0, player.maxShadows - shadowSoldiers.length);
    let mana = player.mp;
    const choices = playerProfile.shadowRoster
        .filter(shadow => !activeIds.has(shadow.id))
        .slice(0, availableSlots);
    let summoned = 0;
    choices.forEach(shadow => {
        const cost = shadowSummonCost(shadow);
        if (mana >= cost) {
            if (summonShadow(shadow.id)) {
                mana -= cost;
                summoned++;
            }
        }
    });
    if (!summoned) notifySummon('Không đủ chỗ hoặc mana để triệu hồi thêm lính.');
    else notifySummon(`Đã triệu hồi ${summoned} lính. Hãy cân nhắc mana duy trì.`);
}

function notifySummon(message) {
    const notice = document.getElementById('summon-cost-summary');
    notice.innerText = message;
}

function maintainSummonedShadows() {
    if (!shadowSoldiers.length) return;
    let upkeep = shadowSoldiers.reduce((sum, shadow) => sum + shadowUpkeepCost(shadow.record), 0);
    let dismissed = 0;
    while (player.mp < upkeep && shadowSoldiers.length) {
        const mostExpensive = shadowSoldiers.reduce((highest, shadow) =>
            shadowUpkeepCost(shadow.record) > shadowUpkeepCost(highest.record) ? shadow : highest);
        upkeep -= shadowUpkeepCost(mostExpensive.record);
        shadowSoldiers = shadowSoldiers.filter(shadow => shadow !== mostExpensive);
        dismissed++;
    }
    if (player.mp >= upkeep) player.mp -= upkeep;
    updateShadowCountHUD();
    updateArmyManagementModal();
    if (dismissed) {
        floatingTexts.push(new FloatingText(player.x, player.y - 45, 'MANA CẠN · QUÂN ĐOÀN THU HẸP', '#ef4444', true));
        notifySummon(`Mana không đủ duy trì đội hình; ${dismissed} lính cấp cao đã trở về bóng tối.`);
    }
}

function finalizePendingShadows() {
    const converted = pendingShadows.length;
    pendingShadows = [];
    return converted;
}

function renderLobbyInventory() {
    const inventoryList = document.getElementById('lobby-inventory-list');
    const ownedEquipment = playerProfile.equipmentOwned;
    const gatheredResources = Object.values(RESOURCE_TYPES)
        .map(resource => `<span class="rounded-lg border border-slate-700 bg-slate-950/50 px-3 py-2">${resource.name}: <b style="color:${resource.color}">${playerProfile.inventory[resource.inventoryKey]}</b></span>`)
        .join('');
    const gearCards = ownedEquipment.length
        ? ownedEquipment.map(itemId => {
            const item = EQUIPMENT_ITEMS[itemId];
            const equipped = playerProfile.equipped[item.slot] === itemId;
            return `<div class="lobby-item-card">
                <div>
                    <div class="font-bold ${item.color}">${item.name}${equipped ? ' <span class="text-emerald-300">(ĐANG MẶC)</span>' : ''}</div>
                    <div class="text-xs text-slate-400">${item.rarity} · ${EQUIPMENT_SLOTS[item.slot]} · ${formatEquipmentBonus(item)}</div>
                </div>
                <button class="lobby-action-button" data-equip-item="${itemId}">${equipped ? 'Tháo' : 'Trang bị'}</button>
            </div>`;
        }).join('')
        : '<p class="text-sm text-slate-400">Chưa có trang bị. Hoàn thành hầm ngục để nhận vật phẩm.</p>';

    inventoryList.innerHTML = `
        <div class="lobby-item-card">
            <div><div class="font-bold text-purple-300">Quân Đoàn Bóng Tối · Bậc ${playerProfile.shadowRank}/${SHADOW_MAX_RANK}</div><div class="text-xs text-slate-400">Đang có ${shadowSoldiers.length} lính triệu hồi · ${playerProfile.shadowRoster.length} lính sở hữu</div></div>
            <span class="font-orbitron font-bold">+${playerProfile.shadowRank * 6}% sát thương</span>
        </div>
        <div class="lobby-item-card">
            <div><div class="font-bold text-cyan-300">Tinh Thạch Hầm Ngục</div><div class="text-xs text-slate-400">Nguyên liệu thu thập sau khi chinh phục cổng</div></div>
            <span class="font-orbitron font-bold">${playerProfile.inventory.dungeonCore}</span>
        </div>
        <div class="lobby-item-card">
            <div><div class="font-bold text-rose-300">Thuốc Hồi Phục</div><div class="text-xs text-slate-400">Hồi đầy HP và MP trước khi vào trận</div></div>
            <div class="flex items-center gap-2"><span>${playerProfile.inventory.potions}</span><button class="lobby-action-button" data-use-potion ${playerProfile.inventory.potions === 0 ? 'disabled' : ''}>Dùng</button></div>
        </div>
        <div class="lobby-item-card"><div><div class="font-bold text-emerald-300">TÀI NGUYÊN ĐÃ KHAI THÁC</div><div class="mt-2 flex flex-wrap gap-2 text-xs">${gatheredResources}</div></div></div>
        <div class="pt-3"><h3 class="mb-2 font-orbitron text-sm text-amber-300">TRANG BỊ TRONG KHO</h3><div class="space-y-2">${gearCards}</div></div>`;
}

function renderLobbyEquipment() {
    const slots = Object.entries(EQUIPMENT_SLOTS).map(([slot, label]) => {
        const itemId = playerProfile.equipped[slot];
        const item = itemId ? EQUIPMENT_ITEMS[itemId] : null;
        return `<div class="lobby-item-card">
            <div><div class="text-xs uppercase tracking-wider text-slate-400">${label}</div><div class="font-bold ${item ? item.color : 'text-slate-500'}">${item ? item.name : 'Chưa trang bị'}</div></div>
            ${item ? `<button class="lobby-action-button" data-equip-item="${itemId}">Tháo</button>` : ''}
        </div>`;
    }).join('');
    const ownedItems = playerProfile.equipmentOwned.map(itemId => {
        const item = EQUIPMENT_ITEMS[itemId];
        const equipped = playerProfile.equipped[item.slot] === itemId;
        return `<div class="lobby-item-card">
            <div><div class="font-bold ${item.color}">${item.name}</div><div class="text-xs text-slate-400">${item.rarity} · ${formatEquipmentBonus(item)}</div></div>
            <button class="lobby-action-button" data-equip-item="${itemId}">${equipped ? 'Đang mặc' : 'Trang bị'}</button>
        </div>`;
    }).join('');

    document.getElementById('lobby-equipment-slots').innerHTML = slots;
    document.getElementById('lobby-equipment-owned').innerHTML = ownedItems || '<p class="text-sm text-slate-400">Kho trang bị đang trống.</p>';
    const weaponButton = document.getElementById('lobby-buy-weapon');
    const ownsWeapon = playerProfile.equipmentOwned.includes('monarchBlades');
    weaponButton.disabled = ownsWeapon;
    weaponButton.innerText = ownsWeapon ? 'Đã sở hữu' : 'Mua';
}

function updateLobbyUI() {
    const dungeon = dungeonAt(currentDungeonIndex());
    const upgradeCost = playerProfile.shadowRank < SHADOW_MAX_RANK ? shadowUpgradeCost(playerProfile.shadowRank) : null;
    document.getElementById('lobby-gate-rank').innerText = `CỔNG HẦM NGỤC · ${dungeon.rank}`;
    document.getElementById('lobby-gate-name').innerText = dungeon.name;
    const biomeNames = {
        forest: 'cánh rừng rậm',
        ice: 'vùng băng giá',
        plains: 'thung lũng chiến trường',
        volcanic: 'vùng núi lửa',
        cave: 'tàn tích ngầm',
        swamp: 'đầm lầy độc',
        desert: 'sa mạc cát đỏ'
    };
    document.getElementById('lobby-gate-description').innerText =
        `Khám phá ${biomeNames[dungeon.biome] || 'vùng đất lạ'}, tìm mạch tài nguyên và dấu vết thủ lĩnh. Quái vật giữ từng khu vực, không xuất hiện theo đợt.`;
    document.getElementById('lobby-gate-enemies').innerText = `Quái: ${dungeon.enemies.map(type => ENEMY_NAMES[type]).join(' · ')}`;
    document.getElementById('lobby-shadow-rank').innerText = `${playerProfile.shadowRank} / ${SHADOW_MAX_RANK}`;
    document.getElementById('lobby-shadow-bonus').innerText = `Quân đoàn nhận +${playerProfile.shadowRank * 6}% sát thương và +${playerProfile.shadowRank * 8}% HP`;
    document.getElementById('lobby-shadow-upgrade-cost').innerText = upgradeCost === null ? 'Đã đạt tối đa' : `${upgradeCost} tinh thạch`;
    const shadowUpgradeButton = document.getElementById('btn-upgrade-shadows');
    shadowUpgradeButton.disabled = upgradeCost === null || playerProfile.inventory.dungeonCore < upgradeCost;
    shadowUpgradeButton.innerText = upgradeCost === null ? 'Đã tối đa' : 'NÂNG CẤP QUÂN ĐOÀN';
    document.getElementById('hud-level').innerText = player.level;
    document.getElementById('hud-gold').innerText = player.gold + (gameState === 'playing' ? runGold : 0);
    document.getElementById('hud-hp-bar').style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    document.getElementById('hud-hp-text').innerText = `${Math.ceil(player.hp)} / ${player.maxHp}`;
    document.getElementById('hud-mp-bar').style.width = `${Math.max(0, (player.mp / player.maxMp) * 100)}%`;
    document.getElementById('hud-mp-text').innerText = `${Math.ceil(player.mp)} / ${player.maxMp}`;
    document.getElementById('hud-exp-bar').style.width = `${Math.min(100, (player.exp / player.maxExp) * 100)}%`;
    document.getElementById('hud-shadow-count').innerText = shadowSoldiers.length;
    document.getElementById('hud-shadow-max').innerText = player.maxShadows;
    document.getElementById('lobby-level').innerText = player.level;
    document.getElementById('lobby-exp-text').innerText = `${player.exp} / ${player.maxExp} EXP`;
    document.getElementById('lobby-exp-bar').style.width = `${Math.min(100, (player.exp / player.maxExp) * 100)}%`;
    document.getElementById('lobby-gold').innerText = player.gold;
    document.getElementById('lobby-gems').innerText = playerProfile.gems;
    const coresEl = document.getElementById('lobby-cores');
    if (coresEl) coresEl.innerText = playerProfile.inventory.dungeonCore;
    document.getElementById('lobby-str').innerText = player.str;
    document.getElementById('lobby-agi').innerText = player.agi;
    document.getElementById('lobby-int').innerText = player.int;
    document.getElementById('lobby-vit').innerText = player.vit;
    document.getElementById('lobby-points').innerText = player.availablePoints;
    document.getElementById('lobby-shadow-count').innerText = playerProfile.shadowSoldiers;
    document.getElementById('lobby-dungeons-cleared').innerText = playerProfile.dungeonsCleared;
    document.getElementById('stat-available-points').innerText = player.availablePoints;
    document.getElementById('stat-str-val').innerText = player.str;
    document.getElementById('stat-agi-val').innerText = player.agi;
    document.getElementById('stat-int-val').innerText = player.int;
    document.getElementById('stat-vit-val').innerText = player.vit;
    document.querySelectorAll('.lobby-stat-add').forEach(button => {
        button.disabled = player.availablePoints === 0;
    });
    renderLobbyInventory();
    renderLobbyEquipment();
    renderLobbyArmy();
    renderMergePanel();
    renderLobbyWorkshop();
    renderSummonTab();
    renderHeroesTab();
    syncHeroIdentityUI();
    updateGateSelector();
    syncPotionHud();
    syncLobbyBadges(upgradeCost);
}

function syncLobbyBadges(upgradeCost) {
    const canUpgradeArmy = upgradeCost !== null && playerProfile.inventory.dungeonCore >= upgradeCost;
    const statDot = document.getElementById('badge-stat-points');
    if (statDot) statDot.classList.toggle('hidden', player.availablePoints <= 0 && !canUpgradeArmy);

    const summonDot = document.getElementById('badge-summon-ready');
    if (summonDot) summonDot.classList.toggle('hidden', playerProfile.gems < 100 && player.gold < 150);

    const patrol = calcPatrolRewards(playerProfile.lastPatrolAt, Date.now(), playerProfile.dungeonsCleared);
    const patrolDot = document.getElementById('badge-patrol-ready');
    if (patrolDot) patrolDot.classList.toggle('hidden', patrol.hours < 0.25);

    const ownedHeroCount = Object.keys(playerProfile.ownedHeroes).filter(id => HERO_ROSTER[id]).length;
    const dockHeroes = document.getElementById('dock-hero-count');
    if (dockHeroes) dockHeroes.innerText = `${ownedHeroCount}/${HERO_LIST.length}`;

    const groups = new Map();
    playerProfile.shadowRoster.forEach(s => {
        const key = `${s.type}|${s.stars || 1}`;
        groups.set(key, (groups.get(key) || 0) + 1);
    });
    const canMerge = [...groups.entries()].some(([k, c]) => c >= 3 && Number(k.split('|')[1]) < SHADOW_MAX_STARS);
    const mergeDot = document.getElementById('badge-army-merge');
    if (mergeDot) mergeDot.classList.toggle('hidden', !canMerge);
}

function spendStatPoint(stat) {
    if (gameState !== 'lobby') {
        notifyLobby('Điểm chỉ số chỉ có thể phân bổ tại sảnh.');
        return;
    }
    if (player.availablePoints <= 0 || !Object.prototype.hasOwnProperty.call(player.baseStats, stat)) return;

    player.baseStats[stat]++;
    player.availablePoints--;
    player.updateDerivedStats();
    savePlayerProfile();
    updateLobbyUI();
    updateSystemModalUI();
}

function openStatsDrawer() {
    const drawer = document.getElementById('lobby-stats-drawer');
    if (!drawer) return;
    drawer.classList.remove('hidden');
    drawer.classList.add('flex');
}

function closeStatsDrawer() {
    const drawer = document.getElementById('lobby-stats-drawer');
    if (!drawer) return;
    drawer.classList.add('hidden');
    drawer.classList.remove('flex');
}

function setLobbyTab(tabId) {
    const targetPanel = document.getElementById(tabId);
    if (!targetPanel) return;
    closeStatsDrawer();
    document.querySelectorAll('.lobby-tab-panel').forEach(panel => panel.classList.add('hidden'));
    document.querySelectorAll('.lobby-tab-button[data-lobby-tab]').forEach(button => button.classList.remove('active'));
    targetPanel.classList.remove('hidden');

    const isHome = tabId === 'lobby-overview';
    const sheetViewport = document.getElementById('lobby-sheet-viewport');
    if (sheetViewport) {
        sheetViewport.classList.toggle('hidden', isHome);
        sheetViewport.scrollTop = 0;
    }
    document.getElementById('lobby-screen').classList.toggle('lobby-sheet-open', !isHome);

    const dockTab = tabId === 'lobby-inventory' ? 'lobby-equipment' : tabId;
    const targetButton = document.querySelector(`[data-lobby-tab="${dockTab}"]`);
    if (targetButton) targetButton.classList.add('active');
}

function startDungeon() {
    const dungeon = dungeonAt(currentDungeonIndex());
    activeDungeon = dungeon;
    activeDungeonIndex = currentDungeonIndex();
    activePowerScale = dungeonPowerScale(activeDungeonIndex);
    runMods = createRunMods();
    runReviveUsed = false;
    resetJoystick();
    player.updateDerivedStats();
    currentBiome = dungeon.biome;
    rebuildDungeonObstacles();
    clearHudCache();
    gameState = 'playing';
    document.getElementById('lobby-screen').classList.add('hidden');
    document.getElementById('game-hud').classList.remove('hidden');
    document.getElementById('game-controls').classList.remove('hidden');
    document.getElementById('game-result-modal').classList.add('hidden');
    closeAllInGameModals();
    document.getElementById('boss-hud').classList.add('hidden');
    document.getElementById('hud-wave-count').innerText = 'TÌM TRÙM';
    document.getElementById('hud-gate-rank').innerHTML = `<i class="fa-solid fa-dungeon"></i> CỔNG HẦM NGỤC ${dungeon.rank}`;
    document.getElementById('hud-gate-name').innerText = dungeon.name;
    updateAutoSkillsButton();

    const spawnPoint = findOpenPoint(worldWidth * 0.14, worldHeight * 0.22, player.radius);
    player.x = spawnPoint.x;
    player.y = spawnPoint.y;
    player.vx = 0;
    player.vy = 0;
    player.moveRatio = 0;
    player.visualAngle = 0;
    player.turnTilt = 0;
    player.attackFaceTimer = 0;
    player.dashTime = 0;
    player.invulnTimer = 0;
    player.dashDodgeNotified = false;
    player.comboStep = 0;
    player.activeComboStep = 0;
    player.comboResetTimer = 0;
    player.dustTimer = 0;
    player.stealthTimer = 0;
    player.isDead = false;
    player.stealthCd = 0;
    player.dashCd = 0;
    player.reachCd = 0;
    player.attackCd = 0;
    player.skillAnimationTimer = 0;
    player.skillAnimation = null;
    player.summonManaTimer = 0;
    player.hitFlash = 0;
    player.trailTimer = 0;
    player.phantomTrails = [];
    enemies = [];
    corpses = [];
    particles = [];
    combatEffects = [];
    projectiles = [];
    floatingTexts = [];
    shadowSoldiers = [];
    pendingShadows = [];
    resourceNodes = [];
    setShadowCommand('follow');
    shadowSoldierSequence = 0;
    bossFound = false;
    bossDefeated = false;
    cameraX = 0;
    cameraY = 0;
    totalKills = 0;
    totalShadowsArised = 0;
    runGold = 0;
    questKills = 0;
    questArised = 0;
    updateQuestUI();
    updateShadowCountHUD();
    updateLobbyUI();
    clearHudCache();
    floatingTexts.push(new FloatingText(player.x - 90, player.y - 55, 'KHÁM PHÁ VÙNG ĐẤT · TÌM THỦ LĨNH', '#67e8f9', true));
    populateDungeon();
    if (isTouchDevice || usingTouch) summonAllAffordable();
    maybeShowChapterIntro();
}

function populateDungeon() {
    const patrolSites = [
        [0.34, 0.24], [0.56, 0.18], [0.20, 0.48],
        [0.52, 0.56], [0.76, 0.54], [0.34, 0.82], [0.68, 0.82]
    ];
    const count = 16;
    for (let index = 0; index < count; index++) {
        const [siteX, siteY] = patrolSites[index % patrolSites.length];
        const type = activeDungeon.enemies[index % activeDungeon.enemies.length];
        const point = findOpenPoint(
            worldWidth * siteX + (Math.random() - 0.5) * 140,
            worldHeight * siteY + (Math.random() - 0.5) * 120,
            CREATURE_STATS[type]?.radius || 20,
            30
        );
        const { x, y } = point;
        enemies.push(new Enemy(x, y, type));
    }

    const bossPoint = findOpenPoint(worldWidth * 0.88, worldHeight * 0.86, CREATURE_STATS[activeDungeon.boss].radius);
    enemies.push(new Enemy(bossPoint.x, bossPoint.y, activeDungeon.boss, true));
    resourceNodes = createDungeonResources();
    if (scene3d) {
        scene3d.loadDungeon({
            worldWidth,
            worldHeight,
            biome: currentBiome,
            obstacles: dungeonObstacles,
            resources: resourceNodes
        });
    }
    updateShadowCountHUD();
}

function returnToLobby() {
    gameState = 'lobby';
    runMods = createRunMods();
    activePowerScale = 1;
    resetJoystick();
    player.updateDerivedStats();
    closeAllInGameModals();
    shadowSoldiers = [];
    pendingShadows = [];
    document.getElementById('game-result-modal').classList.add('hidden');
    document.getElementById('lobby-screen').classList.remove('hidden');
    document.getElementById('game-hud').classList.add('hidden');
    document.getElementById('game-controls').classList.add('hidden');
    document.getElementById('joystick-zone').classList.add('hidden');
    updateLobbyUI();
    updateShadowCountHUD();
}

function equipInventoryItem(itemId) {
    const item = EQUIPMENT_ITEMS[itemId];
    if (!item || !playerProfile.equipmentOwned.includes(itemId)) return;

    playerProfile.equipped[item.slot] = playerProfile.equipped[item.slot] === itemId ? null : itemId;
    player.updateDerivedStats();
    player.hp = Math.min(player.hp, player.maxHp);
    player.mp = Math.min(player.mp, player.maxMp);
    savePlayerProfile();
    updateLobbyUI();
}

function upgradeShadowArmy() {
    if (gameState !== 'lobby') return;
    if (playerProfile.shadowRank >= SHADOW_MAX_RANK) {
        notifyLobby('Quân đoàn đã đạt bậc tối đa.');
        return;
    }
    const cost = shadowUpgradeCost(playerProfile.shadowRank);
    if (playerProfile.inventory.dungeonCore < cost) {
        notifyLobby(`Cần ${cost} tinh thạch hầm ngục để nâng cấp quân đoàn.`);
        return;
    }
    playerProfile.inventory.dungeonCore -= cost;
    playerProfile.shadowRank++;
    savePlayerProfile();
    updateLobbyUI();
    notifyLobby(`Quân đoàn bóng tối đã tăng lên bậc ${playerProfile.shadowRank}.`);
}

function releaseShadow(shadowId) {
    if (gameState !== 'lobby') return;
    const index = playerProfile.shadowRoster.findIndex(shadow => shadow.id === shadowId);
    if (index < 0) return;
    const [shadow] = playerProfile.shadowRoster.splice(index, 1);
    const crystalReward = 1 + Math.floor(shadow.rank / 3);
    playerProfile.inventory.dungeonCore += crystalReward;
    savePlayerProfile();
    updateLobbyUI();
    notifyLobby(`Đã giải trừ ${shadow.name}; nhận ${crystalReward} tinh thạch hầm ngục.`);
}

function openSummonModal() {
    if (gameState !== 'playing' || isGamePaused) return;
    IN_GAME_MODALS.forEach(hideModalElement);
    renderSummonModal();
    const modal = document.getElementById('summon-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    syncPauseState();
}

function closeSummonModal() {
    hideModalElement('summon-modal');
    syncPauseState();
}

document.querySelectorAll('.lobby-tab-button[data-lobby-tab]').forEach(button => {
    button.addEventListener('click', () => setLobbyTab(button.dataset.lobbyTab));
});
document.getElementById('lobby-overview').addEventListener('click', event => {
    const statButton = event.target.closest('[data-lobby-stat]');
    if (statButton) spendStatPoint(statButton.dataset.lobbyStat);
});
document.getElementById('lobby-inventory-list').addEventListener('click', event => {
    const equipButton = event.target.closest('[data-equip-item]');
    if (equipButton) equipInventoryItem(equipButton.dataset.equipItem);
    if (event.target.closest('[data-use-potion]') && playerProfile.inventory.potions > 0) {
        playerProfile.inventory.potions--;
        player.hp = player.maxHp;
        player.mp = player.maxMp;
        savePlayerProfile();
        updateLobbyUI();
        notifyLobby('Đã dùng thuốc hồi phục. HP và MP đã đầy.');
    }
});
document.getElementById('lobby-equipment-slots').addEventListener('click', event => {
    const equipButton = event.target.closest('[data-equip-item]');
    if (equipButton) equipInventoryItem(equipButton.dataset.equipItem);
});
document.getElementById('lobby-equipment-owned').addEventListener('click', event => {
    const equipButton = event.target.closest('[data-equip-item]');
    if (equipButton) equipInventoryItem(equipButton.dataset.equipItem);
});
document.getElementById('lobby-army-roster').addEventListener('click', event => {
    const releaseButton = event.target.closest('[data-release-shadow]');
    if (releaseButton) releaseShadow(releaseButton.dataset.releaseShadow);
});
document.getElementById('summon-army-list').addEventListener('click', event => {
    const summonButton = event.target.closest('[data-summon-shadow]');
    if (summonButton && summonShadow(summonButton.dataset.summonShadow)) {
        renderSummonModal();
    }
});
document.getElementById('btn-summon-all').addEventListener('click', summonAllAffordable);
document.getElementById('btn-close-summon').addEventListener('click', closeSummonModal);
document.getElementById('btn-close-summon-2').addEventListener('click', closeSummonModal);
document.getElementById('btn-enter-dungeon').addEventListener('click', startDungeon);
document.getElementById('btn-upgrade-shadows').addEventListener('click', upgradeShadowArmy);
document.getElementById('btn-lobby-open-inventory').addEventListener('click', () => setLobbyTab('lobby-inventory'));
document.getElementById('btn-lobby-open-equipment').addEventListener('click', () => setLobbyTab('lobby-equipment'));

// THU PHỤC Shadow Extraction
function extractCorpse(corpse) {
    if (!corpses.includes(corpse)) return false;
    if (corpse.failed) {
        offerRewardedAd({
            title: 'THU PHỤC LẠI 100%',
            desc: 'Linh hồn này vẫn còn lưu luyến. Xem quảng cáo để thu phục chắc chắn.',
            onReward: () => performExtraction(corpse)
        });
        return true;
    }
    const chance = corpse.isBoss ? 0.55 : 0.85;
    if (Math.random() < chance) return performExtraction(corpse);
    corpse.failed = true;
    sfx.playHit();
    floatingTexts.push(new FloatingText(corpse.x, corpse.y - 35, 'THU PHỤC THẤT BẠI · NHẤN [E] ĐỂ THỬ LẠI', '#fca5a5', true));
    return true;
}

function performExtraction(corpse) {
    if (!corpses.includes(corpse)) return false;
    freezeFrameTimer = 12;
    player.playSkillAnimation('shadowExtraction', 36);
    sfx.playArise();
    triggerScreenShake(12, 28);

    const rank = Math.min(SHADOW_RANKS.length - 1, Math.floor(player.level / 4) + (corpse.isBoss ? 1 : 0));
    const extractedShadow = createShadowRecord(corpse.type, player.level, rank, corpse.sourceStats);
    pendingShadows.push(extractedShadow);
    corpses = corpses.filter(entry => entry !== corpse);
    totalShadowsArised++;
    questArised++;
    updateShadowCountHUD();
    updateQuestUI();
    updateArmyManagementModal();

    for (let i = 0; i < 40; i++) {
        particles.push(new Particle(
            corpse.x, corpse.y, '#c084fc',
            (Math.random() - 0.5) * 8, -Math.random() * 10,
            5, 40, 'flame'
        ));
    }

    floatingTexts.push(new FloatingText(corpse.x, corpse.y - 35, `${extractedShadow.name} ĐÃ ĐƯỢC THU PHỤC!`, '#c084fc', true));
    return true;
}

function tryExtractNearestCorpse() {
    let nearest = null;
    let minDist = 85;
    corpses.forEach(corpse => {
        const distance = Math.hypot(corpse.x - player.x, corpse.y - player.y);
        if (distance < minDist) {
            minDist = distance;
            nearest = corpse;
        }
    });
    return nearest ? extractCorpse(nearest) : false;
}

function updateShadowCountHUD() {
    document.getElementById('hud-shadow-count').innerText = shadowSoldiers.length;
    document.getElementById('hud-shadow-max').innerText = player.maxShadows;
    updateArmyManagementModal();
}

function updateQuestUI() {
    document.getElementById('quest-kills-text').innerText = `${Math.min(15, questKills)} / 15`;
    document.getElementById('quest-arise-text').innerText = `${Math.min(3, questArised)} / 3`;
}

// System Menu Pause Control
const systemModal = document.getElementById('system-modal');

function toggleSystemMenu() {
    if (isModalOpen('system-modal')) {
        closeSystemMenu();
    } else {
        openSystemMenu();
    }
}

function openSystemMenu() {
    if (gameState !== 'playing') return;
    IN_GAME_MODALS.forEach(hideModalElement);
    document.getElementById('stat-dot').classList.add('hidden');
    updateSystemModalUI();
    systemModal.classList.remove('hidden');
    syncPauseState();
}

function closeSystemMenu() {
    hideModalElement('system-modal');
    syncPauseState();
}

document.getElementById('btn-open-system').addEventListener('click', openSystemMenu);
document.getElementById('btn-close-system').addEventListener('click', closeSystemMenu);
document.getElementById('btn-close-system-2').addEventListener('click', closeSystemMenu);

// System Tabs
document.querySelectorAll('.sys-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.sys-tab-btn').forEach(b => {
            b.classList.remove('active', 'bg-cyan-900/60', 'border', 'border-cyan-500/60', 'text-cyan-200');
            b.classList.add('bg-slate-900/80', 'text-slate-300');
        });
        btn.classList.add('active', 'bg-cyan-900/60', 'border', 'border-cyan-500/60', 'text-cyan-200');

        const targetTab = btn.getAttribute('data-tab');
        document.querySelectorAll('.sys-tab-content').forEach(c => c.classList.add('hidden'));
        document.getElementById(targetTab).classList.remove('hidden');
    });
});

function updateSystemModalUI() {
    document.getElementById('stat-available-points').innerText = player.availablePoints;
    document.getElementById('stat-str-val').innerText = player.str;
    document.getElementById('stat-agi-val').innerText = player.agi;
    document.getElementById('stat-int-val').innerText = player.int;
    document.getElementById('stat-vit-val').innerText = player.vit;
    document.querySelectorAll('.btn-add-stat').forEach(button => {
        button.disabled = gameState !== 'lobby' || player.availablePoints === 0;
    });
}

document.querySelectorAll('.btn-add-stat').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const stat = e.target.getAttribute('data-stat');
        spendStatPoint(stat);
    });
});

// Shop Buy Items
document.getElementById('btn-buy-weapon').addEventListener('click', () => {
    if (gameState !== 'lobby') {
        notifyLobby('Hãy mua và trang bị vật phẩm tại sảnh trước khi vào hầm.');
        return;
    }
    if (playerProfile.equipmentOwned.includes('monarchBlades')) {
        notifyLobby('Bạn đã sở hữu Song Đao Hắc Tinh.');
        return;
    }
    if (player.gold >= 50) {
        player.gold -= 50;
        if (!playerProfile.equipmentOwned.includes('monarchBlades')) {
            playerProfile.equipmentOwned.push('monarchBlades');
        }
        savePlayerProfile();
        updateLobbyUI();
        notifyLobby('Đã mua Song Đao Hắc Tinh. Mở tab Trang Bị để sử dụng.');
    } else {
        notifyLobby('Không đủ vàng để mua trang bị.');
    }
});
document.getElementById('lobby-buy-weapon').addEventListener('click', () => {
    document.getElementById('btn-buy-weapon').click();
});

document.getElementById('btn-buy-potion').addEventListener('click', () => {
    if (gameState !== 'lobby') {
        notifyLobby('Hãy mua vật phẩm hồi phục tại sảnh trước khi vào hầm.');
        return;
    }
    if (player.gold >= 30) {
        player.gold -= 30;
        playerProfile.inventory.potions++;
        savePlayerProfile();
        updateLobbyUI();
        notifyLobby('Đã mua thuốc hồi phục. Thuốc được lưu trong kho đồ.');
    } else {
        notifyLobby('Không đủ vàng để mua thuốc hồi phục.');
    }
});
document.getElementById('lobby-buy-potion').addEventListener('click', () => {
    document.getElementById('btn-buy-potion').click();
});

// Army UI Commands
document.getElementById('btn-army-attack').addEventListener('click', () => {
    setShadowCommand('attack');
    floatingTexts.push(new FloatingText(player.x, player.y - 20, 'LỆNH: TẤN CÔNG!', '#c084fc', true));
});
document.getElementById('btn-army-follow').addEventListener('click', () => {
    setShadowCommand('follow');
    floatingTexts.push(new FloatingText(player.x, player.y - 20, 'LỆNH: BẢO VỆ!', '#38bdf8', true));
});
document.getElementById('btn-army-free').addEventListener('click', () => {
    setShadowCommand('free');
    floatingTexts.push(new FloatingText(player.x, player.y - 20, 'LỆNH: TỰ DO HOẠT ĐỘNG!', '#86efac', true));
});
document.getElementById('btn-army-manage').addEventListener('click', openArmyManagementModal);
document.getElementById('btn-army-modal-attack').addEventListener('click', () => {
    setShadowCommand('attack');
    updateArmyManagementModal();
});
document.getElementById('btn-army-modal-follow').addEventListener('click', () => {
    setShadowCommand('follow');
    updateArmyManagementModal();
});
document.getElementById('btn-army-modal-free').addEventListener('click', () => {
    setShadowCommand('free');
    updateArmyManagementModal();
});
document.getElementById('btn-close-army-management').addEventListener('click', closeArmyManagementModal);
document.getElementById('btn-close-army-management-2').addEventListener('click', closeArmyManagementModal);
document.getElementById('btn-retain-all-shadows').addEventListener('click', retainAllPendingShadows);
document.getElementById('btn-extract-boss').addEventListener('click', extractBossCorpse);
document.getElementById('btn-complete-dungeon').addEventListener('click', completeDungeon);
document.getElementById('army-management-modal').addEventListener('click', event => {
    const retainButton = event.target.closest('[data-retain-shadow]');
    if (retainButton) retainShadow(retainButton.dataset.retainShadow);
    const summonButton = event.target.closest('[data-summon-shadow]');
    if (summonButton && summonShadow(summonButton.dataset.summonShadow)) updateArmyManagementModal();
    const dismissButton = event.target.closest('[data-dismiss-shadow]');
    if (dismissButton) dismissSummonedShadow(dismissButton.dataset.dismissShadow);
});

// Skill UI
document.getElementById('btn-auto-skills').addEventListener('click', () => {
    autoSkillsEnabled = !autoSkillsEnabled;
    updateAutoSkillsButton();
    floatingTexts.push(new FloatingText(
        player.x,
        player.y - 28,
        autoSkillsEnabled ? 'TỰ DÙNG KỸ NĂNG: BẬT' : 'TỰ DÙNG KỸ NĂNG: TẮT',
        autoSkillsEnabled ? '#86efac' : '#cbd5e1',
        true
    ));
});
document.getElementById('btn-skill-dash').addEventListener('click', () => { if (gameState === 'playing' && !isGamePaused) player.useDash(); });
document.getElementById('btn-skill-stealth').addEventListener('click', () => { if (gameState === 'playing' && !isGamePaused) player.useStealth(); });
document.getElementById('btn-skill-reach').addEventListener('click', () => { if (gameState === 'playing' && !isGamePaused) player.useReach(); });
document.getElementById('btn-skill-summon').addEventListener('click', openSummonModal);
document.getElementById('btn-skill-arise').addEventListener('click', () => { if (gameState === 'playing' && !isGamePaused) tryExtractNearestCorpse(); });
document.getElementById('btn-harvest-resource').addEventListener('click', harvestNearestResource);

// ---------- Mobile roguelite meta layer: rewarded ads, run cards, story, workshop, shop ----------
function setModalOpen(id) {
    IN_GAME_MODALS.forEach(hideModalElement);
    const modal = document.getElementById(id);
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    syncPauseState();
}

function autoHarvestNearby(hero) {
    const radius = 58 + runMods.magnet;
    const node = resourceNodes.find(entry => entry.amount > 0 && Math.hypot(entry.x - hero.x, entry.y - hero.y) < radius);
    if (node) harvestResource(node);
}

function syncPotionHud() {
    const count = playerProfile.inventory.potions || 0;
    const countEl = document.getElementById('hud-potion-count');
    if (countEl) countEl.innerText = String(count);
    const btn = document.getElementById('btn-use-potion');
    if (btn) btn.classList.toggle('opacity-45', count <= 0);
}

function useCombatPotion() {
    if (gameState !== 'playing' || isGamePaused) return;
    if ((playerProfile.inventory.potions || 0) <= 0) {
        floatingTexts.push(new FloatingText(player.x, player.y - 35, 'HẾT THUỐC HỒI PHỤC', '#fca5a5'));
        return;
    }
    if (player.hp >= player.maxHp && player.mp >= player.maxMp) return;
    playerProfile.inventory.potions--;
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    sfx.playLevelUp();
    floatingTexts.push(new FloatingText(player.x, player.y - 40, 'HỒI PHỤC TOÀN PHẦN!', '#86efac', true));
    savePlayerProfile();
    syncPotionHud();
}

document.getElementById('btn-use-potion').addEventListener('click', useCombatPotion);

let adBusy = false;
function offerRewardedAd({ title, desc, onReward, onDecline = () => {}, returnTo = null }) {
    const watchButton = document.getElementById('btn-ad-watch');
    const declineButton = document.getElementById('btn-ad-decline');
    document.getElementById('ad-title').innerText = title;
    document.getElementById('ad-desc').innerText = desc;
    watchButton.disabled = false;
    watchButton.innerText = playerProfile.adFree ? 'NHẬN NGAY (ĐÃ BỎ QUẢNG CÁO)' : 'XEM QUẢNG CÁO';
    setModalOpen('ad-modal');

    const finish = rewarded => {
        adBusy = false;
        hideModalElement('ad-modal');
        if (rewarded) onReward(); else onDecline();
        if (gameState === 'playing') {
            if (returnTo === 'card-modal' && pendingCards.length) setModalOpen('card-modal');
            else if (bossDefeated && !player.isDead) openArmyManagementModal(true);
        }
        syncPauseState();
    };
    watchButton.onclick = async () => {
        if (adBusy) return;
        adBusy = true;
        if (playerProfile.adFree) {
            finish(true);
            return;
        }
        watchButton.disabled = true;
        const rewarded = await showRewardedAd(seconds => {
            watchButton.innerText = `ĐANG XEM... ${Math.max(0, seconds)}s`;
        });
        watchButton.disabled = false;
        finish(rewarded);
    };
    declineButton.onclick = () => {
        if (!adBusy) finish(false);
    };
}

let pendingCards = [];
function rollCards() {
    pendingCards = [...RUN_CARDS].sort(() => Math.random() - 0.5).slice(0, 3);
    document.getElementById('card-choices').innerHTML = pendingCards.map(card => `
        <button class="card-choice" data-card="${card.id}">
            <span class="card-choice-icon">${card.icon}</span>
            <span class="card-choice-name">${card.name}</span>
            <span class="card-choice-desc">${card.desc}</span>
        </button>`).join('');
    document.getElementById('btn-card-reroll').innerText = playerProfile.adFree
        ? 'ĐỔI THẺ (MIỄN PHÍ)'
        : 'ĐỔI THẺ · XEM QUẢNG CÁO';
}

function offerCardChoice() {
    if (gameState !== 'playing' || bossDefeated || isModalOpen('army-management-modal')) return;
    rollCards();
    setModalOpen('card-modal');
}

function pickCard(cardId) {
    const card = RUN_CARDS.find(entry => entry.id === cardId);
    if (!card) return;
    card.apply(runMods);
    pendingCards = [];
    player.updateDerivedStats();
    shadowSoldiers.forEach(shadow => shadow.refreshStats());
    updateShadowCountHUD();
    floatingTexts.push(new FloatingText(player.x, player.y - 50, `${card.icon} ${card.name.toUpperCase()}`, '#fde68a', true));
    hideModalElement('card-modal');
    syncPauseState();
}

document.getElementById('card-choices').addEventListener('click', event => {
    const button = event.target.closest('[data-card]');
    if (button) pickCard(button.dataset.card);
});
document.getElementById('btn-card-reroll').addEventListener('click', () => {
    offerRewardedAd({
        title: 'ĐỔI BỘ THẺ',
        desc: 'Xem quảng cáo để rút lại 3 thẻ cường hóa khác.',
        onReward: rollCards,
        returnTo: 'card-modal'
    });
});

let storyLines = [];
let storyIndex = 0;
function renderStoryLine() {
    const line = storyLines[storyIndex];
    document.getElementById('story-speaker').innerText = line.who;
    document.getElementById('story-text').innerText = line.text;
    document.getElementById('btn-story-next').innerText = storyIndex >= storyLines.length - 1 ? 'BẮT ĐẦU' : 'TIẾP';
}
function closeStory() {
    hideModalElement('story-modal');
    syncPauseState();
}
function openStory(title, lines) {
    storyLines = lines;
    storyIndex = 0;
    document.getElementById('story-title').innerText = title;
    renderStoryLine();
    setModalOpen('story-modal');
}
function maybeShowChapterIntro() {
    if (playerProfile.storySeen.includes(activeDungeonIndex)) return;
    playerProfile.storySeen.push(activeDungeonIndex);
    savePlayerProfile();
    const chapter = getChapter(activeDungeonIndex);
    openStory(chapter.title, chapter.intro);
}
document.getElementById('btn-story-next').addEventListener('click', () => {
    storyIndex++;
    if (storyIndex >= storyLines.length) closeStory(); else renderStoryLine();
});
document.getElementById('btn-story-skip').addEventListener('click', closeStory);

function applyHeroAura() {
    const hero = getActiveHero();
    if (scene3d) {
        scene3d.setHeroAppearance(hero);
        if (playerProfile.auraSkin && playerProfile.auraSkin !== 'default' && AURA_SKINS[playerProfile.auraSkin]) {
            scene3d.setHeroAura(AURA_SKINS[playerProfile.auraSkin].color);
        } else {
            scene3d.setHeroAura(null);
        }
    }
    drawHeroPortrait(document.getElementById('hud-player-avatar'), hero);
    drawHeroPortrait(document.getElementById('lobby-player-art'), hero);
}

function syncHeroIdentityUI() {
    const hero = getActiveHero();
    const owned = playerProfile.ownedHeroes[hero.id] || { stars: 1 };
    const starsText = '★'.repeat(owned.stars || 1);
    const shortName = hero.name.split(' ')[0];

    const hudRank = document.getElementById('hud-hero-rank');
    hudRank.innerText = hero.rank;
    hudRank.className = `rank-pill rank-${hero.rank}`;
    document.getElementById('hud-hero-name').innerText = shortName;
    document.getElementById('lobby-header-hero').innerText = shortName.toUpperCase();

    const lobbyRank = document.getElementById('lobby-hero-rank');
    lobbyRank.innerText = hero.rank;
    lobbyRank.className = `rank-pill rank-${hero.rank}`;
    document.getElementById('lobby-hero-stars').innerText = starsText;
    document.getElementById('lobby-hero-title').innerText = `${hero.title} · ${hero.weaponLabel}`;
    document.getElementById('lobby-hero-name').innerText = hero.name;
    document.getElementById('lobby-hero-passive').innerText = hero.passiveDesc;
}

let heroRankFilter = 'ALL';
let lastSummonConfig = { bannerId: 'premium', count: 10 };
let lastBestPulledHeroId = null;

function selectActiveHero(heroId) {
    if (gameState !== 'lobby' || !HERO_ROSTER[heroId] || !playerProfile.ownedHeroes[heroId]) return;
    playerProfile.activeHeroId = heroId;
    player.updateDerivedStats();
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    applyHeroAura();
    if (scene3d) scene3d.triggerLobbyShowcase();
    savePlayerProfile();
    updateLobbyUI();
    const hero = HERO_ROSTER[heroId];
    notifyLobby(`Đã chọn [${hero.rank}] ${hero.name} ra trận!`);
}

function renderSummonTab() {
    const bannersEl = document.getElementById('lobby-summon-banners');
    if (!bannersEl) return;
    const pity = playerProfile.summonPity;
    const toS = Math.max(1, PITY_S_THRESHOLD - (pity.sinceS || 0));
    const toSS = Math.max(1, PITY_SS_THRESHOLD - (pity.sinceSS || 0));
    document.getElementById('summon-pity-status').innerText =
        `Bảo hiểm gói Ngọc: còn ${toS} lượt chắc chắn S+ · còn ${toSS} lượt chắc chắn SS–SSS (đã triệu hồi ${pity.total || 0} lượt)`;
    document.getElementById('summon-gems-balance').innerText = playerProfile.gems;
    document.getElementById('summon-gold-balance').innerText = player.gold;
    document.getElementById('btn-free-ad-summon').innerText = playerProfile.adFree
        ? 'TRIỆU HỒI MIỄN PHÍ (BỎ QC)'
        : 'TRIỆU HỒI MIỄN PHÍ (QC)';

    bannersEl.innerHTML = Object.values(SUMMON_BANNERS).map(banner => {
        const isGem = banner.currency === 'gems';
        const balance = isGem ? playerProfile.gems : player.gold;
        const unit = isGem ? 'Ngọc' : 'G';
        const borderClass = banner.id === 'mythic'
            ? 'border-rose-500/70'
            : banner.id === 'premium' ? 'border-purple-500/70' : 'border-amber-600/60';
        const titleClass = banner.id === 'mythic'
            ? 'text-rose-300'
            : banner.id === 'premium' ? 'text-purple-200' : 'text-amber-300';
        const ratesHtml = ['SSS', 'SS', 'S', 'SR', 'A', 'B']
            .filter(r => banner.rates[r] > 0)
            .map(r => `<span class="rank-pill rank-${r}">${r} ${(banner.rates[r] * 100).toFixed(banner.rates[r] < 0.01 ? 1 : 0)}%</span>`)
            .join('');
        return `<article class="lobby-panel flex flex-col justify-between gap-4 ${borderClass}">
            <div>
                <h3 class="font-orbitron text-base font-black ${titleClass}">${banner.name}</h3>
                <p class="mt-1 text-xs text-slate-300">${banner.subtitle}</p>
                <div class="mt-3 flex flex-wrap gap-1.5">${ratesHtml}</div>
            </div>
            <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
                <button class="lobby-action-button" data-summon-banner="${banner.id}" data-summon-count="1" ${balance < banner.singleCost ? 'disabled' : ''}>
                    ×1 · ${banner.singleCost} ${unit}
                </button>
                <button class="lobby-action-button border-amber-400/80 text-amber-200" data-summon-banner="${banner.id}" data-summon-count="10" ${balance < banner.tenCost ? 'disabled' : ''}>
                    ×10 · ${banner.tenCost} ${unit}
                </button>
            </div>
        </article>`;
    }).join('');
}

function renderHeroesTab() {
    const grid = document.getElementById('lobby-heroes-grid');
    if (!grid) return;
    const ownedIds = Object.keys(playerProfile.ownedHeroes).filter(id => HERO_ROSTER[id]);
    const bonusPct = Math.round((getCollectionBonus(playerProfile) - 1) * 100);
    document.getElementById('heroes-owned-count').innerText = `${ownedIds.length} / ${HERO_LIST.length}`;
    document.getElementById('heroes-collection-bonus').innerText =
        `Buff Bộ Sưu Tập: +${bonusPct}% toàn chỉ số (+2% mỗi anh hùng sở hữu)`;

    const filtered = HERO_LIST.filter(hero => heroRankFilter === 'ALL' || hero.rank === heroRankFilter);
    grid.innerHTML = filtered.map(hero => {
        const owned = playerProfile.ownedHeroes[hero.id];
        const isActive = playerProfile.activeHeroId === hero.id;
        const mult = Math.round(getHeroMultiplier(hero.id, playerProfile) * 100);
        const accentHex = `#${hero.colors.accent.toString(16).padStart(6, '0')}`;
        const borderStyle = owned ? `border-color:${HERO_RANKS[hero.rank].border}` : '';
        return `<article class="hero-card ${owned ? '' : 'hero-card-locked'}" style="${borderStyle}">
            <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="rank-pill rank-${hero.rank}">${hero.rank}</span>
                    <span class="text-xs font-bold text-amber-300">${owned ? '★'.repeat(owned.stars || 1) : 'CHƯA MỞ'}</span>
                </div>
                <div>
                    <div class="font-orbitron text-sm font-black" style="color:${accentHex}">${escapeHTML(hero.name)}</div>
                    <div class="text-xs text-slate-400">${escapeHTML(hero.title)} · ${hero.weaponLabel}</div>
                </div>
                <p class="text-xs text-cyan-200">${escapeHTML(hero.passiveDesc)}</p>
                <p class="text-[11px] text-slate-400">Hệ số sức mạnh: <b class="text-white">${mult}%</b> · +${hero.bonusStats.str} STR / +${hero.bonusStats.agi} AGI / +${hero.bonusStats.int} INT / +${hero.bonusStats.vit} VIT</p>
            </div>
            ${owned
                ? `<button class="lobby-action-button w-full" data-select-hero="${hero.id}" ${isActive ? 'disabled' : ''}>${isActive ? 'ĐANG RA TRẬN' : 'CHỌN RA TRẬN'}</button>`
                : `<button class="lobby-action-button w-full" data-goto-summon>TRIỆU HỒI ĐỂ SỞ HỮU</button>`}
        </article>`;
    }).join('');
}

function showGachaResultModal(bannerId, count, outcomes) {
    lastSummonConfig = { bannerId, count };
    const cardsEl = document.getElementById('gacha-result-cards');
    const bestOutcome = outcomes.reduce((best, item) =>
        !best || HERO_RANKS[item.hero.rank].order > HERO_RANKS[best.hero.rank].order ? item : best, null);
    lastBestPulledHeroId = bestOutcome ? bestOutcome.hero.id : null;

    const hasHighRank = outcomes.some(o => HERO_RANKS[o.hero.rank].order >= HERO_RANKS.S.order);
    document.getElementById('gacha-result-title').innerText = hasHighRank
        ? `CHÚC MỪNG! TRIỆU HỒI ĐƯỢC HẠNG ${bestOutcome.hero.rank}!`
        : 'KẾT QUẢ TRIỆU HỒI';
    document.getElementById('gacha-result-subtitle').innerText =
        `${SUMMON_BANNERS[bannerId]?.name || 'Triệu hồi'} · ${outcomes.length} lượt`;

    cardsEl.innerHTML = outcomes.map((item, idx) => {
        const { hero, outcome, stars, refundGems } = item;
        const badge = outcome === 'new'
            ? '<span class="rounded bg-emerald-600/80 px-1.5 py-0.5 text-[10px] font-black text-white">MỚI!</span>'
            : outcome === 'starup'
                ? `<span class="rounded bg-amber-600/80 px-1.5 py-0.5 text-[10px] font-black text-white">THỨC TỈNH ${stars}★</span>`
                : `<span class="rounded bg-fuchsia-700/80 px-1.5 py-0.5 text-[10px] font-black text-white">MAX +${refundGems} NGỌC</span>`;
        const accentHex = `#${hero.colors.accent.toString(16).padStart(6, '0')}`;
        return `<div class="gacha-card gacha-card-${hero.rank}" style="animation-delay:${idx * 45}ms">
            <div class="flex w-full items-center justify-between gap-1">
                <span class="rank-pill rank-${hero.rank}">${hero.rank}</span>
                ${badge}
            </div>
            <div class="mt-1 font-orbitron text-xs font-black" style="color:${accentHex}">${escapeHTML(hero.name)}</div>
            <div class="text-[10px] text-slate-300">${hero.weaponLabel}</div>
            <div class="text-xs text-amber-300">${'★'.repeat(stars)}</div>
        </div>`;
    }).join('');

    const equipBtn = document.getElementById('btn-gacha-equip-best');
    if (bestOutcome && playerProfile.activeHeroId !== bestOutcome.hero.id) {
        equipBtn.innerText = `RA TRẬN [${bestOutcome.hero.rank}] ${bestOutcome.hero.name}`;
        equipBtn.classList.remove('hidden');
    } else {
        equipBtn.classList.add('hidden');
    }

    const modal = document.getElementById('gacha-result-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeGachaResultModal() {
    const modal = document.getElementById('gacha-result-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function executeSummon(bannerId, count, isFree = false) {
    if (gameState !== 'lobby') return;
    const banner = SUMMON_BANNERS[bannerId];
    if (!banner) return;
    const cost = count >= 10 ? banner.tenCost : banner.singleCost;

    if (!isFree) {
        if (banner.currency === 'gems') {
            if (playerProfile.gems < cost) {
                notifyLobby(`Không đủ Ngọc Hắc Tinh (cần ${cost} Ngọc). Vượt hầm hoặc nhận Tuần Tra để kiếm thêm.`);
                return;
            }
            playerProfile.gems -= cost;
        } else {
            if (player.gold < cost) {
                notifyLobby(`Không đủ Vàng (cần ${cost} G).`);
                return;
            }
            player.gold -= cost;
        }
    }

    const { pulls, pity } = rollSummonBanner(bannerId, count, playerProfile.summonPity);
    playerProfile.summonPity = pity;
    const outcomes = applySummonResults(playerProfile, pulls);

    const bestOrder = Math.max(...outcomes.map(o => HERO_RANKS[o.hero.rank].order));
    if (bestOrder >= HERO_RANKS.S.order) sfx.playArise();
    else sfx.playLevelUp();

    player.updateDerivedStats();
    savePlayerProfile();
    updateLobbyUI();
    showGachaResultModal(bannerId, count, outcomes);
}

document.getElementById('btn-lobby-open-summon').addEventListener('click', () => setLobbyTab('lobby-summon'));
document.getElementById('btn-lobby-open-heroes').addEventListener('click', () => setLobbyTab('lobby-heroes'));
document.getElementById('lobby-summon-banners').addEventListener('click', event => {
    const button = event.target.closest('[data-summon-banner]');
    if (!button) return;
    executeSummon(button.dataset.summonBanner, Number(button.dataset.summonCount) || 1);
});
document.getElementById('btn-free-ad-summon').addEventListener('click', () => {
    if (gameState !== 'lobby') return;
    offerRewardedAd({
        title: 'TRIỆU HỒI HẮC TINH MIỄN PHÍ',
        desc: 'Xem quảng cáo để nhận ngay 1 lượt Triệu Hồi Gói Hắc Tinh Cao Cấp (có tính bảo hiểm S+/SS-SSS).',
        onReward: () => executeSummon('premium', 1, true)
    });
});
document.getElementById('heroes-rank-filters').addEventListener('click', event => {
    const button = event.target.closest('[data-hero-filter]');
    if (!button) return;
    heroRankFilter = button.dataset.heroFilter;
    document.querySelectorAll('#heroes-rank-filters [data-hero-filter]').forEach(btn => {
        btn.classList.toggle('active', btn === button);
    });
    renderHeroesTab();
});
document.getElementById('lobby-heroes-grid').addEventListener('click', event => {
    const selectBtn = event.target.closest('[data-select-hero]');
    if (selectBtn) selectActiveHero(selectBtn.dataset.selectHero);
    else if (event.target.closest('[data-goto-summon]')) setLobbyTab('lobby-summon');
});
document.getElementById('btn-close-gacha').addEventListener('click', closeGachaResultModal);
document.getElementById('btn-close-gacha-2').addEventListener('click', closeGachaResultModal);
document.getElementById('btn-gacha-equip-best').addEventListener('click', () => {
    if (lastBestPulledHeroId) selectActiveHero(lastBestPulledHeroId);
    closeGachaResultModal();
});
document.getElementById('btn-gacha-again').addEventListener('click', () => {
    closeGachaResultModal();
    executeSummon(lastSummonConfig.bannerId, lastSummonConfig.count);
});

function updateGateSelector() {
    const index = currentDungeonIndex();
    document.getElementById('lobby-gate-chapter').innerText =
        `${getChapter(index).title} · Độ khó ×${dungeonPowerScale(index).toFixed(2)}`;
    document.getElementById('btn-gate-prev').disabled = index <= 0;
    document.getElementById('btn-gate-next').disabled = index >= playerProfile.dungeonsCleared;
}
function previewSelectedBiomeInLobby() {
    const biome = dungeonAt(currentDungeonIndex()).biome;
    if (biome === currentBiome || !scene3d) return;
    currentBiome = biome;
    rebuildDungeonObstacles();
    const spawn = findOpenPoint(worldWidth * 0.14, worldHeight * 0.22, player.radius);
    player.x = spawn.x;
    player.y = spawn.y;
    scene3d.loadDungeon({ worldWidth, worldHeight, biome: currentBiome, obstacles: dungeonObstacles, resources: [] });
}
document.getElementById('btn-gate-prev').addEventListener('click', () => {
    selectedDungeon = Math.max(0, currentDungeonIndex() - 1);
    previewSelectedBiomeInLobby();
    updateLobbyUI();
});
document.getElementById('btn-gate-next').addEventListener('click', () => {
    selectedDungeon = Math.min(playerProfile.dungeonsCleared, currentDungeonIndex() + 1);
    previewSelectedBiomeInLobby();
    updateLobbyUI();
});

// Mobile Lobby interactions: Stats Drawer, quick shortcuts, and 3D stage drag-to-spin
document.getElementById('btn-open-stats-top').addEventListener('click', () => {
    setLobbyTab('lobby-overview');
    openStatsDrawer();
});
document.getElementById('btn-open-stats-drawer').addEventListener('click', openStatsDrawer);
document.getElementById('btn-close-stats-drawer').addEventListener('click', closeStatsDrawer);
document.getElementById('lobby-stats-drawer').addEventListener('click', event => {
    if (event.target === event.currentTarget) closeStatsDrawer();
});
document.getElementById('btn-gems-top').addEventListener('click', () => setLobbyTab('lobby-summon'));
document.getElementById('btn-quick-patrol').addEventListener('click', () => setLobbyTab('lobby-workshop'));
document.getElementById('lobby-sheet-viewport').addEventListener('click', event => {
    const switchBtn = event.target.closest('[data-switch-tab]');
    if (switchBtn) setLobbyTab(switchBtn.dataset.switchTab);
});

let stagePointerId = null;
let stageLastX = 0;
let stageDragDistance = 0;
const stageHit = document.getElementById('lobby-stage-hit');
stageHit.addEventListener('pointerdown', e => {
    if (gameState !== 'lobby') return;
    stagePointerId = e.pointerId;
    stageLastX = e.clientX;
    stageDragDistance = 0;
    stageHit.setPointerCapture?.(e.pointerId);
});
stageHit.addEventListener('pointermove', e => {
    if (stagePointerId !== e.pointerId || !scene3d) return;
    const dx = e.clientX - stageLastX;
    stageLastX = e.clientX;
    stageDragDistance += Math.abs(dx);
    scene3d.spinLobby(dx);
});
const endStagePointer = e => {
    if (stagePointerId !== e.pointerId) return;
    stagePointerId = null;
    if (stageDragDistance < 6 && scene3d) {
        scene3d.triggerLobbyShowcase();
        sfx.playSlash();
    }
};
stageHit.addEventListener('pointerup', endStagePointer);
stageHit.addEventListener('pointercancel', endStagePointer);

function renderMergePanel() {
    const groups = new Map();
    playerProfile.shadowRoster.forEach(shadow => {
        const key = `${shadow.type}|${shadow.stars || 1}`;
        groups.set(key, (groups.get(key) || 0) + 1);
    });
    const buttons = [...groups.entries()]
        .filter(([key, count]) => count >= 3 && Number(key.split('|')[1]) < SHADOW_MAX_STARS)
        .map(([key, count]) => {
            const [type, stars] = key.split('|');
            const title = SHADOW_ARCHETYPES[type]?.title || type;
            return `<button class="lobby-action-button" data-merge="${key}">GHÉP ${title} ${'★'.repeat(Number(stars))} → ${'★'.repeat(Number(stars) + 1)} (${count})</button>`;
        });
    document.getElementById('lobby-army-merge').innerHTML = buttons.length
        ? buttons.join('')
        : '<p class="text-xs text-slate-400">Gom 3 lính cùng loài và cùng số sao để ghép thành 1 lính mạnh hơn (+25% chỉ số mỗi sao, tối đa 5★).</p>';
}
document.getElementById('lobby-army-merge').addEventListener('click', event => {
    const button = event.target.closest('[data-merge]');
    if (!button || gameState !== 'lobby') return;
    const [type, stars] = button.dataset.merge.split('|');
    const survivor = mergeShadowGroup(playerProfile.shadowRoster, type, Number(stars));
    if (!survivor) return;
    playerProfile.shadowSoldiers = playerProfile.shadowRoster.length;
    savePlayerProfile();
    updateLobbyUI();
    notifyLobby(`${survivor.name} đã tiến hóa lên ${survivor.stars}★.`);
});

function renderLobbyWorkshop() {
    const container = document.getElementById('lobby-workshop-content');
    if (!container) return;
    const inventory = playerProfile.inventory;
    const patrol = calcPatrolRewards(playerProfile.lastPatrolAt, Date.now(), playerProfile.dungeonsCleared);
    const resourceName = key => RESOURCE_TYPES[key]?.name || key;
    const upgrades = playerProfile.equipmentOwned.map(itemId => {
        const item = EQUIPMENT_ITEMS[itemId];
        const level = playerProfile.equipLevels[itemId] || 0;
        const maxed = level >= EQUIP_MAX_LEVEL;
        const cost = equipUpgradeCost(item.slot, level);
        const costText = Object.entries(cost.resources).map(([key, amount]) => `${amount} ${resourceName(key)}`).join(' + ');
        const affordable = player.gold >= cost.gold && Object.entries(cost.resources).every(([key, amount]) => (inventory[key] || 0) >= amount);
        return `<div class="lobby-item-card">
            <div><div class="font-bold ${item.color}">${item.name} <span class="text-amber-300">+${level}</span></div>
            <div class="text-xs text-slate-400">${maxed ? 'Đã đạt cấp tối đa' : `${cost.gold} G + ${costText}`}</div></div>
            <button class="lobby-action-button" data-upgrade-item="${itemId}" ${maxed || !affordable ? 'disabled' : ''}>CƯỜNG HÓA</button>
        </div>`;
    }).join('') || '<p class="text-sm text-slate-400">Chưa có trang bị để cường hóa.</p>';

    const shop = Object.entries(PRODUCTS).map(([id, product]) => {
        let state = `<button class="lobby-action-button" data-buy="${id}">${product.price}</button>`;
        if (id === 'remove_ads' && playerProfile.adFree) state = '<span class="text-emerald-300 text-xs font-bold">ĐÃ SỞ HỮU</span>';
        if (id === 'starter_pack' && playerProfile.starterClaimed) state = '<span class="text-emerald-300 text-xs font-bold">ĐÃ NHẬN</span>';
        if (id.startsWith('aura_') && playerProfile.ownedAuras.includes(id)) {
            state = playerProfile.auraSkin === id
                ? '<span class="text-emerald-300 text-xs font-bold">ĐANG DÙNG</span>'
                : `<button class="lobby-action-button" data-aura="${id}">DÙNG</button>`;
        }
        return `<div class="lobby-item-card"><div><div class="font-bold text-fuchsia-300">${product.name}</div><div class="text-xs text-slate-400">${product.desc}</div></div>${state}</div>`;
    }).join('');
    const defaultAuraButton = playerProfile.auraSkin !== 'default'
        ? '<button class="lobby-action-button" data-aura="default">Dùng hào quang mặc định</button>' : '';

    container.innerHTML = `
        <section class="lobby-panel">
            <h3 class="font-orbitron text-sm font-bold text-emerald-300">TUẦN TRA TỰ ĐỘNG (OFFLINE)</h3>
            <p class="mt-1 text-xs text-slate-400">Quân đoàn tự đi tuần khi bạn rời game (tối đa ${PATROL_CAP_HOURS} giờ). Đã tích lũy ${patrol.hours.toFixed(1)} giờ: <b class="text-amber-300">+${patrol.gold} G</b> · <b class="text-fuchsia-300">+${patrol.gems} Ngọc</b> · +${patrol.ore} Quặng · +${patrol.herb} Thảo dược${patrol.core ? ` · +${patrol.core} Tinh thạch` : ''}</p>
            <div class="mt-3 flex flex-wrap gap-2">
                <button class="lobby-action-button" data-workshop="patrol-claim">NHẬN</button>
                <button class="lobby-action-button" data-workshop="patrol-double">NHÂN ĐÔI · ${playerProfile.adFree ? 'MIỄN PHÍ' : 'XEM QUẢNG CÁO'}</button>
            </div>
        </section>
        <section class="lobby-panel">
            <h3 class="font-orbitron text-sm font-bold text-cyan-300">CHẾ TẠO &amp; ĐỔI VẬT PHẨM</h3>
            <div class="mt-3 grid gap-2 md:grid-cols-2">
                <div class="lobby-item-card"><div><div class="font-bold text-rose-300">Thuốc Hồi Phục</div><div class="text-xs text-slate-400">3 Thảo dược + 1 Tinh thể ma lực (có ${inventory.herb}/${inventory.manaCrystal})</div></div><button class="lobby-action-button" data-workshop="craft-potion" ${inventory.herb < 3 || inventory.manaCrystal < 1 ? 'disabled' : ''}>CHẾ</button></div>
                <div class="lobby-item-card"><div><div class="font-bold text-amber-300">Bán Di Vật Cổ</div><div class="text-xs text-slate-400">1 Di vật = 40 G (có ${inventory.relic})</div></div><button class="lobby-action-button" data-workshop="sell-relic" ${inventory.relic < 1 ? 'disabled' : ''}>BÁN</button></div>
            </div>
        </section>
        <section class="lobby-panel">
            <h3 class="font-orbitron text-sm font-bold text-purple-300">CƯỜNG HÓA TRANG BỊ (Tối đa +${EQUIP_MAX_LEVEL})</h3>
            <div class="mt-3 space-y-2">${upgrades}</div>
        </section>
        <section class="lobby-panel">
            <h3 class="font-orbitron text-sm font-bold text-fuchsia-300">CỬA HÀNG</h3>
            <p class="mt-1 text-xs text-slate-500">Bản thử: thanh toán được mô phỏng, chưa trừ tiền thật. Bản mobile sẽ nối cổng thanh toán của cửa hàng ứng dụng.</p>
            <div class="mt-3 space-y-2">${shop}${defaultAuraButton}</div>
        </section>`;
}

function claimPatrol(multiplier) {
    if (gameState !== 'lobby') return;
    const reward = calcPatrolRewards(playerProfile.lastPatrolAt, Date.now(), playerProfile.dungeonsCleared);
    if (reward.hours < 0.05) {
        notifyLobby('Quân đoàn vừa tuần tra xong, hãy quay lại sau.');
        return;
    }
    player.gold += reward.gold * multiplier;
    playerProfile.gems += reward.gems * multiplier;
    playerProfile.inventory.ore += reward.ore * multiplier;
    playerProfile.inventory.herb += reward.herb * multiplier;
    playerProfile.inventory.dungeonCore += reward.core * multiplier;
    playerProfile.lastPatrolAt = Date.now();
    savePlayerProfile();
    updateLobbyUI();
    notifyLobby(`Nhận tuần tra ×${multiplier}: +${reward.gold * multiplier} G, +${reward.gems * multiplier} Ngọc, +${reward.ore * multiplier} Quặng.`);
}

function upgradeEquipment(itemId) {
    const item = EQUIPMENT_ITEMS[itemId];
    if (gameState !== 'lobby' || !item || !playerProfile.equipmentOwned.includes(itemId)) return;
    const level = playerProfile.equipLevels[itemId] || 0;
    if (level >= EQUIP_MAX_LEVEL) return;
    const cost = equipUpgradeCost(item.slot, level);
    const inventory = playerProfile.inventory;
    if (player.gold < cost.gold || !Object.entries(cost.resources).every(([key, amount]) => (inventory[key] || 0) >= amount)) {
        notifyLobby('Không đủ vàng hoặc nguyên liệu để cường hóa.');
        return;
    }
    player.gold -= cost.gold;
    Object.entries(cost.resources).forEach(([key, amount]) => { inventory[key] -= amount; });
    playerProfile.equipLevels[itemId] = level + 1;
    player.updateDerivedStats();
    savePlayerProfile();
    updateLobbyUI();
    notifyLobby(`${item.name} đã lên +${level + 1}.`);
}

async function buyProduct(productId) {
    if (gameState !== 'lobby' || !PRODUCTS[productId]) return;
    if (productId === 'remove_ads' && playerProfile.adFree) return;
    if (productId === 'starter_pack' && playerProfile.starterClaimed) return;
    if (productId.startsWith('aura_') && playerProfile.ownedAuras.includes(productId)) return;
    const ok = await purchaseProduct(productId);
    if (!ok) {
        notifyLobby('Giao dịch không thành công.');
        return;
    }
    if (productId === 'remove_ads') {
        playerProfile.adFree = true;
    } else if (productId === 'starter_pack') {
        const knight = createShadowRecord('knight', 5, 1);
        knight.stars = 3;
        playerProfile.shadowRoster.push(knight);
        if (!playerProfile.equipmentOwned.includes('monarchBlades')) playerProfile.equipmentOwned.push('monarchBlades');
        playerProfile.inventory.potions += 5;
        playerProfile.gems += 500;
        playerProfile.starterClaimed = true;
    } else if (productId === 'gem_pack') {
        playerProfile.gems += 1000;
    } else if (productId.startsWith('aura_')) {
        playerProfile.ownedAuras.push(productId);
        playerProfile.auraSkin = productId;
        applyHeroAura();
    }
    savePlayerProfile();
    updateLobbyUI();
    notifyLobby(`Đã nhận: ${PRODUCTS[productId].name}.`);
}

document.getElementById('lobby-workshop').addEventListener('click', async event => {
    if (gameState !== 'lobby') return;
    const workshop = event.target.closest('[data-workshop]')?.dataset.workshop;
    const upgradeId = event.target.closest('[data-upgrade-item]')?.dataset.upgradeItem;
    const buyId = event.target.closest('[data-buy]')?.dataset.buy;
    const auraId = event.target.closest('[data-aura]')?.dataset.aura;
    const inventory = playerProfile.inventory;

    if (workshop === 'patrol-claim') claimPatrol(1);
    else if (workshop === 'patrol-double') {
        offerRewardedAd({
            title: 'NHÂN ĐÔI TUẦN TRA',
            desc: 'Xem quảng cáo để nhận gấp đôi phần thưởng tuần tra đang tích lũy.',
            onReward: () => claimPatrol(2)
        });
    } else if (workshop === 'craft-potion' && inventory.herb >= 3 && inventory.manaCrystal >= 1) {
        inventory.herb -= 3;
        inventory.manaCrystal -= 1;
        inventory.potions += 1;
        savePlayerProfile();
        updateLobbyUI();
        notifyLobby('Đã chế 1 Thuốc Hồi Phục.');
    } else if (workshop === 'sell-relic' && inventory.relic >= 1) {
        inventory.relic -= 1;
        player.gold += 40;
        savePlayerProfile();
        updateLobbyUI();
        notifyLobby('Đã bán 1 Di vật cổ: +40 G.');
    } else if (upgradeId) upgradeEquipment(upgradeId);
    else if (buyId) await buyProduct(buyId);
    else if (auraId && (auraId === 'default' || playerProfile.ownedAuras.includes(auraId))) {
        playerProfile.auraSkin = auraId;
        applyHeroAura();
        savePlayerProfile();
        updateLobbyUI();
    }
});

function drawCombatantStickman(combatant, isShadow = false) {
    const accent = isShadow ? '#bd70ff' : ({
        goblin: '#b9ff3b',
        orc: '#ff526b',
        wolf: '#48d9ff',
        mage: '#d174ff',
        archer: '#b5ff4a',
        knight: '#ffb14a',
        spider: '#a6ff42',
        skeleton: '#e8f2ff',
        slime: '#45f3ff',
        wraith: '#c1a0ff',
        iceGolem: '#77edff',
        wyvern: '#ff668b',
        scorpion: '#ffd34f',
        ant: '#f15dff',
        demonKing: '#ff557d',
        iceMonarch: '#58e8ff',
        orcKing: '#ff9d4b'
    }[combatant.type] || '#5beaff');
    const size = isShadow
        ? Math.max(0.76, Math.min(1.3, combatant.radius / 22))
        : Math.max(0.8, Math.min(1.65, combatant.radius / 22));
    drawShadowStickFigure(ctx, {
        x: combatant.x,
        y: combatant.y,
        size,
        angle: combatant.angle,
        accent,
        type: combatant.type,
        frame: isShadow ? combatant.animFrame : combatant.wingAnim * 5,
        attacking: isShadow
            ? combatant.attackCooldown > 48
            : combatant.castTimer > 0 || combatant.attackCooldown > 45,
        boss: !isShadow && combatant.isBoss,
        hitFlash: combatant.hitFlash > 0
    });

    if (!isShadow && combatant.castTimer > 0) {
        const color = combatant.type === 'mage' ? '#df83ff'
            : combatant.type === 'archer' ? '#caff58'
                : combatant.type === 'wraith' ? '#c4b5fd' : '#ff748f';
        const progress = 1 - combatant.castTimer / Math.max(1, combatant.castDuration || (combatant.isBoss ? 48 : 36));
        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = `${color}24`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(combatant.castX, combatant.castY, combatant.castRadius * (0.68 + progress * 0.32), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px "Courier New"';
        ctx.textAlign = 'center';
        ctx.fillText(combatant.castName, combatant.castX, combatant.castY - combatant.castRadius - 9);
        ctx.restore();
    }

    const barWidth = isShadow ? 38 : combatant.isBoss ? 76 : 48;
    const barY = combatant.y - combatant.radius - (isShadow ? 16 : 17);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.fillRect(Math.round(combatant.x - barWidth / 2), Math.round(barY), barWidth, 6);
    ctx.fillStyle = accent;
    ctx.fillRect(
        Math.round(combatant.x - barWidth / 2),
        Math.round(barY),
        Math.round(barWidth * Math.max(0, combatant.hp / combatant.maxHp)),
        4
    );
    ctx.fillStyle = isShadow ? '#f0d9ff' : '#f8fafc';
    ctx.font = isShadow ? 'bold 10px Rajdhani' : combatant.isBoss ? 'bold 11px "Courier New"' : 'bold 9px "Courier New"';
    ctx.textAlign = 'center';
    const label = isShadow
        ? `${combatant.displayName} LV.${combatant.level}`
        : combatant.isBoss ? '◆ THỦ LĨNH ◆' : combatant.name;
    ctx.fillText(label, Math.round(combatant.x), Math.round(barY - 4));
    if (isShadow && combatant.isMining) {
        ctx.fillStyle = '#9affb3';
        ctx.fillText('KHAI THÁC', combatant.x, combatant.y + combatant.radius + 14);
    }
}

// MAIN GAME LOOP
let lastFrameTime = 0;

function gameLoop(timestamp = performance.now()) {
    const step = computeFrameStep(lastFrameTime, timestamp);
    lastFrameTime = timestamp;

    // UPDATE LOGIC (If not paused or in freeze frame)
    if (gameState === 'playing' && !isGamePaused) {
        if (freezeFrameTimer > 0) {
            freezeFrameTimer = Math.max(0, freezeFrameTimer - step);
        } else {
            player.update(step);
            shadowSoldiers.forEach(s => s.update(step));
            if (!bossDefeated) enemies.forEach(e => e.update(step));
            resourceNodes.forEach(node => { node.pulse += 0.08 * step; });
            corpses.forEach(c => c.update(step));
            corpses = corpses.filter(c => c.timer > 0);
            particles.forEach(p => p.update(step));
            particles = particles.filter(p => p.life > 0);
            combatEffects.forEach(effect => effect.update(step));
            combatEffects = combatEffects.filter(effect => effect.life > 0);
            const allyTargets = [
                ...(player.stealthTimer <= 0 && !player.isDead ? [player] : []),
                ...shadowSoldiers
            ];
            projectiles.forEach(projectile => {
                const targetPool = projectile.faction === 'enemy' ? allyTargets : enemies;
                projectile.update(targetPool, step, overlapsDungeonObstacle);
            });
            projectiles = projectiles.filter(projectile => projectile.life > 0);
            floatingTexts.forEach(t => t.update(step));
            floatingTexts = floatingTexts.filter(t => t.life > 0);
        }
    }

    const nearCorpse = gameState === 'playing' && corpses.some(c => Math.hypot(c.x - player.x, c.y - player.y) < 85);
    setHudHidden('btn-skill-arise', !nearCorpse);
    const nearbyResource = resourceNodes.some(node =>
        node.amount > 0 && Math.hypot(node.x - player.x, node.y - player.y) < 76);
    setHudHidden('btn-harvest-resource', gameState !== 'playing' || !nearbyResource || isGamePaused);

    if (scene3d) {
        scene3d.render({
            player,
            enemies,
            shadowSoldiers,
            corpses,
            resourceNodes,
            particles,
            combatEffects,
            projectiles,
            floatingTexts,
            screenShakeTime,
            screenShakeIntensity,
            gameState
        }, step);
        if (screenShakeTime > 0) screenShakeTime = Math.max(0, screenShakeTime - step);
    } else if (ctx) {
        ctx.save();
        if (screenShakeTime > 0) {
            const sx = (Math.random() - 0.5) * screenShakeIntensity;
            const sy = (Math.random() - 0.5) * screenShakeIntensity;
            ctx.translate(sx, sy);
            screenShakeTime = Math.max(0, screenShakeTime - step);
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        cameraX = worldWidth > canvas.width
            ? Math.max(0, Math.min(worldWidth - canvas.width, player.x - canvas.width / 2))
            : (worldWidth - canvas.width) / 2;
        cameraY = worldHeight > canvas.height
            ? Math.max(0, Math.min(worldHeight - canvas.height, player.y - canvas.height / 2))
            : (worldHeight - canvas.height) / 2;
        ctx.save();
        ctx.translate(-cameraX, -cameraY);
        drawDungeonMap({ ctx, worldWidth, worldHeight, canvas, cameraX, cameraY, currentBiome, dungeonObstacles, resourceNodes });

        corpses.forEach(c => c.draw(ctx));
        player.draw(ctx);
        shadowSoldiers.forEach(shadow => drawCombatantStickman(shadow, true));
        enemies.forEach(enemy => drawCombatantStickman(enemy));
        combatEffects.forEach(effect => effect.draw(ctx));
        projectiles.forEach(projectile => projectile.draw(ctx));
        particles.forEach(p => p.draw(ctx));
        floatingTexts.forEach(t => t.draw(ctx));

        ctx.restore();
        ctx.restore();
    }

    requestAnimationFrame(gameLoop);
}

function gameOver(isWin) {
    if (gameState !== 'playing') return;
    gameState = 'results';
    closeAllInGameModals();
    const expReward = Math.round((isWin ? 180 + totalKills * 20 : totalKills * 10) * (getActiveHero().passive?.expMult || 1));
    const goldReward = runGold;
    const gemsReward = isWin ? 60 + activeDungeonIndex * 15 : 15 + Math.min(20, totalKills * 2);
    player.gold += goldReward;
    playerProfile.gems += gemsReward;
    playerProfile.inventory.dungeonCore += isWin ? 2 : 1;
    let itemReward = isWin ? '2 Tinh Thạch Hầm Ngục' : '1 Tinh Thạch Hầm Ngục';
    const convertedShadows = finalizePendingShadows();
    if (convertedShadows) {
        playerProfile.inventory.dungeonCore += convertedShadows;
        itemReward += `, ${convertedShadows} Tinh Thạch từ bóng chưa lưu`;
    }

    if (isWin) {
        if (activeDungeonIndex >= playerProfile.dungeonsCleared) {
            playerProfile.dungeonsCleared++;
            selectedDungeon = playerProfile.dungeonsCleared;
        }
        const equipmentIds = Object.keys(EQUIPMENT_ITEMS);
        const equipmentId = equipmentIds[Math.floor(Math.random() * equipmentIds.length)];
        const equipment = EQUIPMENT_ITEMS[equipmentId];
        if (playerProfile.equipmentOwned.includes(equipmentId)) {
            playerProfile.inventory.dungeonCore++;
            itemReward += `, ${equipment.name} trùng (+1 Tinh Thạch)`;
        } else {
            playerProfile.equipmentOwned.push(equipmentId);
            itemReward += `, ${equipment.name}`;
        }
    }

    runGold = 0;
    player.addExp(expReward);
    player.hp = isWin ? player.maxHp : Math.max(Math.ceil(player.maxHp * 0.25), player.hp);
    savePlayerProfile();
    updateLobbyUI();

    const resultModal = document.getElementById('game-result-modal');
    const resultTitle = document.getElementById('result-title');
    const resultDesc = document.getElementById('result-desc');
    const resultBorder = document.getElementById('result-border');

    if (isWin) {
        resultTitle.innerText = "GATE CLEARED!";
        resultTitle.className = "font-orbitron font-black text-2xl md:text-3xl text-cyan-400 text-glow-cyan";
        resultDesc.innerText = `Bạn đã tìm thấy và đánh bại thủ lĩnh tại ${activeDungeon.name}. Bóng chưa lưu đã được đổi thành tinh thạch.`;
        resultBorder.style.borderColor = "#0284c7";
        resultDesc.innerText += `\n\n${getChapter(activeDungeonIndex).outro}`;
    } else {
        resultTitle.innerText = "BẠN ĐÃ GỤC NGÃ!";
        resultTitle.className = "font-orbitron font-black text-2xl md:text-3xl text-red-500 text-glow-purple";
        resultDesc.innerText = "Bạn đã nhận phần thưởng an ủi; bóng mới chưa lưu được đổi thành tinh thạch.";
        resultBorder.style.borderColor = "#dc2626";
    }

    document.getElementById('result-kills').innerText = totalKills;
    document.getElementById('result-shadows').innerText = totalShadowsArised;
    document.getElementById('result-exp').innerText = `+${expReward} EXP`;
    document.getElementById('result-gold').innerText = `+${goldReward} G`;
    document.getElementById('result-gems').innerText = `+${gemsReward} Ngọc`;
    document.getElementById('result-items').innerText = itemReward;
    document.getElementById('btn-restart-game').innerText = 'QUAY VỀ SẢNH';

    resultModal.classList.remove('hidden');
}

document.getElementById('btn-restart-game').addEventListener('click', () => {
    returnToLobby();
});

// INIT GAME
function initGame() {
    const startBiome = dungeonAt(currentDungeonIndex()).biome;
    currentBiome = startBiome;
    rebuildDungeonObstacles();
    const spawn = findOpenPoint(worldWidth * 0.14, worldHeight * 0.22, player.radius);
    player.x = spawn.x;
    player.y = spawn.y;
    if (scene3d) {
        scene3d.loadDungeon({
            worldWidth,
            worldHeight,
            biome: currentBiome,
            obstacles: dungeonObstacles,
            resources: resourceNodes
        });
    }
    applyHeroAura();
    updateLobbyUI();
    savePlayerProfile();
    requestAnimationFrame(gameLoop);
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initGame, { once: true });
} else {
    initGame();
}
