import {
    AURA_SKINS,
    EQUIPMENT_ITEMS,
    EQUIPMENT_SLOTS,
    EQUIP_MAX_LEVEL,
    PROFILE_STORAGE_KEY,
    SHADOW_ARCHETYPES,
    SHADOW_MAX_RANK,
    SHADOW_MAX_STARS,
    SHADOW_RANKS,
    createShadowRecord,
    reserveShadowRosterSequence
} from './gameData.js';
import { HERO_MAX_STARS, HERO_ROSTER, STARTING_GEMS } from './heroes.js';

export function createDefaultProfile() {
    return {
        level: 1,
        exp: 0,
        maxExp: 100,
        hp: 120,
        mp: 60,
        availablePoints: 0,
        gold: 0,
        gems: STARTING_GEMS,
        activeHeroId: 'kaelen',
        ownedHeroes: { kaelen: { stars: 1, dupes: 0 } },
        summonPity: { total: 0, sinceS: 0, sinceSS: 0 },
        stats: { str: 10, agi: 10, int: 10, vit: 10 },
        inventory: {
            dungeonCore: 0,
            potions: 0,
            ore: 0,
            manaCrystal: 0,
            herb: 0,
            ember: 0,
            iceShard: 0,
            relic: 0
        },
        equipmentOwned: [],
        equipLevels: {},
        equipped: { weapon: null, armor: null, accessory: null },
        adFree: false,
        starterClaimed: false,
        auraSkin: 'default',
        ownedAuras: [],
        storySeen: [],
        lastPatrolAt: Date.now(),
        shadowRank: 0,
        shadowRoster: [],
        shadowSoldiers: 0,
        dungeonsCleared: 0
    };
}

export function loadPlayerProfile() {
    let rawProfile;
    try {
        rawProfile = localStorage.getItem(PROFILE_STORAGE_KEY);
    } catch (error) {
        console.error('Không thể truy cập hồ sơ trong bộ nhớ trình duyệt.', error);
        return createDefaultProfile();
    }
    if (!rawProfile) return createDefaultProfile();

    let storedProfile;
    try {
        storedProfile = JSON.parse(rawProfile);
    } catch (error) {
        console.error('Không thể đọc hồ sơ đã lưu; tạo hồ sơ mới.', error);
        return createDefaultProfile();
    }

    if (!storedProfile || typeof storedProfile !== 'object' || Array.isArray(storedProfile)) {
        console.error('Hồ sơ đã lưu không đúng định dạng; tạo hồ sơ mới.');
        return createDefaultProfile();
    }

    const defaults = createDefaultProfile();
    const profile = {
        ...defaults,
        ...storedProfile,
        stats: { ...defaults.stats, ...(storedProfile.stats || {}) },
        inventory: { ...defaults.inventory, ...(storedProfile.inventory || {}) },
        equipped: { ...defaults.equipped, ...(storedProfile.equipped || {}) },
        shadowRoster: Array.isArray(storedProfile.shadowRoster)
            ? storedProfile.shadowRoster
                .filter(shadow => shadow && typeof shadow === 'object')
                .map(shadow => ({
                    id: typeof shadow.id === 'string' ? shadow.id : createShadowRecord('goblin').id,
                    name: typeof shadow.name === 'string' ? shadow.name : 'Bóng Tối',
                    title: typeof shadow.title === 'string' ? shadow.title : 'Lính Bóng Tối',
                    type: SHADOW_ARCHETYPES[shadow.type] ? shadow.type : 'goblin',
                    level: Number.isFinite(shadow.level) ? Math.max(1, Math.floor(shadow.level)) : 1,
                    exp: Number.isFinite(shadow.exp) ? Math.max(0, shadow.exp) : 0,
                    maxExp: Number.isFinite(shadow.maxExp) && shadow.maxExp > 0 ? shadow.maxExp : 100,
                    rank: Number.isFinite(shadow.rank) ? Math.max(0, Math.min(SHADOW_RANKS.length - 1, Math.floor(shadow.rank))) : 0,
                    stars: Number.isFinite(shadow.stars) ? Math.max(1, Math.min(SHADOW_MAX_STARS, Math.floor(shadow.stars))) : 1,
                    baseHp: Number.isFinite(shadow.baseHp) && shadow.baseHp > 0 ? shadow.baseHp : 150 + (Number.isFinite(shadow.level) ? shadow.level : 1) * 15,
                    baseDamage: Number.isFinite(shadow.baseDamage) && shadow.baseDamage > 0 ? shadow.baseDamage : 12 + (Number.isFinite(shadow.level) ? shadow.level : 1) * 1.5,
                    baseSpeed: Number.isFinite(shadow.baseSpeed) && shadow.baseSpeed > 0 ? shadow.baseSpeed : 3.1
                }))
            : []
    };

    ['level', 'exp', 'maxExp', 'hp', 'mp', 'availablePoints', 'gold', 'gems', 'shadowSoldiers', 'dungeonsCleared'].forEach(key => {
        if (!Number.isFinite(profile[key]) || profile[key] < 0 || (key === 'maxExp' && profile[key] === 0)) {
            profile[key] = defaults[key];
        }
    });
    profile.gems = Math.floor(profile.gems);
    const cleanHeroes = { kaelen: { stars: 1, dupes: 0 } };
    if (storedProfile.ownedHeroes && typeof storedProfile.ownedHeroes === 'object' && !Array.isArray(storedProfile.ownedHeroes)) {
        Object.entries(storedProfile.ownedHeroes).forEach(([heroId, entry]) => {
            if (!HERO_ROSTER[heroId] || !entry || typeof entry !== 'object') return;
            cleanHeroes[heroId] = {
                stars: Number.isFinite(entry.stars) ? Math.max(1, Math.min(HERO_MAX_STARS, Math.floor(entry.stars))) : 1,
                dupes: Number.isFinite(entry.dupes) ? Math.max(0, Math.floor(entry.dupes)) : 0
            };
        });
    }
    profile.ownedHeroes = cleanHeroes;
    profile.activeHeroId = cleanHeroes[storedProfile.activeHeroId] ? storedProfile.activeHeroId : 'kaelen';
    const rawPity = storedProfile.summonPity && typeof storedProfile.summonPity === 'object' ? storedProfile.summonPity : {};
    profile.summonPity = {
        total: Number.isFinite(rawPity.total) && rawPity.total >= 0 ? Math.floor(rawPity.total) : 0,
        sinceS: Number.isFinite(rawPity.sinceS) && rawPity.sinceS >= 0 ? Math.floor(rawPity.sinceS) : 0,
        sinceSS: Number.isFinite(rawPity.sinceSS) && rawPity.sinceSS >= 0 ? Math.floor(rawPity.sinceSS) : 0
    };
    profile.dungeonsCleared = Math.floor(profile.dungeonsCleared);
    if (!Number.isFinite(profile.shadowRank)) profile.shadowRank = defaults.shadowRank;
    profile.shadowRank = Math.max(0, Math.min(SHADOW_MAX_RANK, Math.floor(profile.shadowRank)));
    Object.keys(defaults.stats).forEach(key => {
        if (!Number.isFinite(profile.stats[key]) || profile.stats[key] < 1) profile.stats[key] = defaults.stats[key];
    });
    Object.keys(defaults.inventory).forEach(key => {
        if (!Number.isFinite(profile.inventory[key]) || profile.inventory[key] < 0) profile.inventory[key] = 0;
    });
    profile.equipmentOwned = Array.isArray(profile.equipmentOwned)
        ? [...new Set(profile.equipmentOwned.filter(item => EQUIPMENT_ITEMS[item]))]
        : [];
    const cleanLevels = {};
    Object.keys(EQUIPMENT_ITEMS).forEach(itemId => {
        const level = Number(profile.equipLevels?.[itemId]);
        if (Number.isFinite(level) && level > 0) cleanLevels[itemId] = Math.min(EQUIP_MAX_LEVEL, Math.floor(level));
    });
    profile.equipLevels = cleanLevels;
    profile.adFree = profile.adFree === true;
    profile.starterClaimed = profile.starterClaimed === true;
    profile.ownedAuras = Array.isArray(profile.ownedAuras) ? profile.ownedAuras.filter(id => AURA_SKINS[id] && id !== 'default') : [];
    if (!AURA_SKINS[profile.auraSkin] || (profile.auraSkin !== 'default' && !profile.ownedAuras.includes(profile.auraSkin))) {
        profile.auraSkin = 'default';
    }
    profile.storySeen = Array.isArray(profile.storySeen) ? profile.storySeen.filter(Number.isInteger) : [];
    if (!Number.isFinite(profile.lastPatrolAt) || profile.lastPatrolAt > Date.now()) profile.lastPatrolAt = Date.now();
    if (!Array.isArray(storedProfile.shadowRoster)) {
        for (let index = 0; index < profile.shadowSoldiers; index++) {
            profile.shadowRoster.push(createShadowRecord('goblin', Math.max(1, Math.floor(profile.level / 2)), 0));
        }
    }
    profile.shadowRoster.forEach(shadow => reserveShadowRosterSequence(shadow.id));
    profile.shadowSoldiers = profile.shadowRoster.length;
    Object.keys(EQUIPMENT_SLOTS).forEach(slot => {
        const itemId = profile.equipped[slot];
        const item = EQUIPMENT_ITEMS[itemId];
        if (!item || item.slot !== slot || !profile.equipmentOwned.includes(itemId)) {
            profile.equipped[slot] = null;
        }
    });
    return profile;
}
