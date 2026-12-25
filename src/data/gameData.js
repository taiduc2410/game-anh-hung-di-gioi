export const PROFILE_STORAGE_KEY = 'rift-sovereign-profile';

export const EQUIPMENT_ITEMS = {
    monarchBlades: {
        name: 'Song Đao Hắc Tinh',
        slot: 'weapon',
        bonus: { str: 5 },
        color: 'text-cyan-300',
        rarity: 'Sử Thi'
    },
    shadowCloak: {
        name: 'Áo Choàng Bóng Tối',
        slot: 'armor',
        bonus: { vit: 2, agi: 2 },
        color: 'text-purple-300',
        rarity: 'Hiếm'
    },
    rulerRing: {
        name: 'Nhẫn Hắc Tinh',
        slot: 'accessory',
        bonus: { int: 3 },
        color: 'text-amber-300',
        rarity: 'Sử Thi'
    },
    huntersDagger: {
        name: 'Song Đoản Đao Thợ Săn',
        slot: 'weapon',
        bonus: { str: 2, agi: 3 },
        color: 'text-emerald-300',
        rarity: 'Hiếm'
    },
    antKingArmor: {
        name: 'Giáp Chitin Vua Kiến',
        slot: 'armor',
        bonus: { vit: 5, str: 2 },
        color: 'text-rose-300',
        rarity: 'Sử Thi'
    },
    manaPendant: {
        name: 'Linh Phù Ma Lực',
        slot: 'accessory',
        bonus: { int: 5 },
        color: 'text-blue-300',
        rarity: 'Hiếm'
    },
    voidStinger: {
        name: 'Nanh Độc Hư Không',
        slot: 'accessory',
        bonus: { str: 3, agi: 3 },
        color: 'text-fuchsia-300',
        rarity: 'Huyền Thoại'
    },
    monarchGreaves: {
        name: 'Hộ Ngoa Hắc Tinh',
        slot: 'armor',
        bonus: { agi: 4, vit: 2 },
        color: 'text-amber-300',
        rarity: 'Huyền Thoại'
    }
};

export const EQUIPMENT_SLOTS = {
    weapon: 'Vũ khí',
    armor: 'Giáp',
    accessory: 'Phụ kiện'
};

// Ordered easy -> hard so a level-1 hero starts in an E-rank rift; index also drives enemy power scaling.
export const DUNGEONS = [
    { name: 'Tàn Tích Ngầm: Hầm Mộ Cổ', rank: 'E-RANK', biome: 'cave', boss: 'demonKing', enemies: ['skeleton', 'slime', 'wraith', 'goblin', 'archer'], resources: ['ore', 'manaCrystal', 'relic'] },
    { name: 'Rừng Độc: Đầm Lầy Thì Thầm', rank: 'D-RANK', biome: 'swamp', boss: 'ant', enemies: ['spider', 'slime', 'goblin', 'wraith', 'archer'], resources: ['herb', 'manaCrystal', 'relic'] },
    { name: 'Biển Cát Đỏ: Sa Mạc Lưu Đày', rank: 'C-RANK', biome: 'desert', boss: 'orcKing', enemies: ['scorpion', 'skeleton', 'wyvern', 'orc', 'archer'], resources: ['ore', 'ember', 'relic'] },
    { name: 'Vết Nứt Hư Không: Rừng Kiến Đen', rank: 'B-RANK', biome: 'forest', boss: 'ant', enemies: ['goblin', 'wolf', 'knight', 'spider', 'archer'], resources: ['manaCrystal', 'herb', 'ore'] },
    { name: 'Pháo Đài Orc: Thung Lũng Chiến Tranh', rank: 'A-RANK', biome: 'plains', boss: 'orcKing', enemies: ['orc', 'wolf', 'knight', 'wyvern', 'archer'], resources: ['ore', 'herb', 'ember'] },
    { name: 'Hầm Băng Vĩnh Cửu', rank: 'A-RANK', biome: 'ice', boss: 'iceMonarch', enemies: ['wolf', 'knight', 'iceGolem', 'mage', 'archer'], resources: ['iceShard', 'ore', 'manaCrystal'] },
    { name: 'Lâu Đài Quỷ: Đồng Bằng Tro Tàn', rank: 'S-RANK', biome: 'volcanic', boss: 'demonKing', enemies: ['orc', 'mage', 'skeleton', 'wraith', 'archer'], resources: ['ore', 'ember', 'manaCrystal'] },
    { name: 'Miệng Núi Lửa: Lò Rèn Hắc Diệm', rank: 'S-RANK', biome: 'volcanic', boss: 'demonKing', enemies: ['iceGolem', 'wraith', 'wyvern', 'scorpion', 'archer'], resources: ['ember', 'ore', 'manaCrystal'] }
];

// Enemy HP/damage multiplier: 0.55 at the first E-rank rift, +0.12 per stage, +0.20 bonus per completed campaign loop.
export const dungeonPowerScale = index => {
    const safeIndex = Math.max(0, Math.floor(index));
    return 0.55 + safeIndex * 0.12 + Math.floor(safeIndex / DUNGEONS.length) * 0.2;
};

// Roguelite cards offered every few kills inside a run; each mutates the run-only modifier bag.
export function createRunMods() {
    return {
        damageMult: 1, attackCdMult: 1, speedMult: 1, lifesteal: 0,
        extraSlots: 0, shadowDamageMult: 1, regenPerSec: 0, magnet: 0, critBonus: 0, reachMult: 1
    };
}

export const RUN_CARDS = [
    { id: 'blade', name: 'Lưỡi Đao Hắc Tinh', icon: '⚔', desc: '+25% sát thương đòn đánh.', apply: m => { m.damageMult += 0.25; } },
    { id: 'haste', name: 'Nhịp Chém Cuồng Loạn', icon: '⚡', desc: 'Đánh nhanh hơn 20%.', apply: m => { m.attackCdMult *= 0.8; } },
    { id: 'wind', name: 'Bước Chân Hư Không', icon: '🌀', desc: '+15% tốc độ di chuyển.', apply: m => { m.speedMult += 0.15; } },
    { id: 'vampire', name: 'Khát Máu', icon: '🩸', desc: 'Hồi 8% sát thương gây ra thành máu.', apply: m => { m.lifesteal += 0.08; } },
    { id: 'legion', name: 'Khế Ước Quân Đoàn', icon: '👥', desc: '+1 chỗ triệu hồi trong trận này.', apply: m => { m.extraSlots += 1; } },
    { id: 'shadowfury', name: 'Cuồng Nộ Bóng Tối', icon: '👻', desc: 'Lính bóng gây thêm 30% sát thương.', apply: m => { m.shadowDamageMult += 0.3; } },
    { id: 'regen', name: 'Mạch Sống Vết Nứt', icon: '💚', desc: 'Hồi 2 HP mỗi giây.', apply: m => { m.regenPerSec += 2; } },
    { id: 'magnet', name: 'Từ Trường Tinh Thể', icon: '🧲', desc: 'Tự khai thác tài nguyên từ xa hơn.', apply: m => { m.magnet += 60; } },
    { id: 'crit', name: 'Mắt Săn Mồi', icon: '🎯', desc: '+12% tỷ lệ chí mạng.', apply: m => { m.critBonus += 0.12; } },
    { id: 'reach', name: 'Bàn Tay Vĩnh Hằng', icon: '✋', desc: 'Bàn Tay Hư Không gây thêm 50% sát thương.', apply: m => { m.reachMult += 0.5; } }
];

export const SHADOW_MAX_STARS = 5;
export const starMultiplier = stars => 1 + (Math.max(1, stars) - 1) * 0.25;

export const EQUIP_MAX_LEVEL = 5;
export const equipBonusScale = level => 1 + 0.25 * Math.max(0, level);
const UPGRADE_EXTRA = { weapon: 'ember', armor: 'iceShard', accessory: 'manaCrystal' };
export function equipUpgradeCost(slot, level) {
    return {
        gold: 40 * (level + 1),
        resources: { ore: 3 + level * 3, [UPGRADE_EXTRA[slot] || 'manaCrystal']: 2 + level * 2 }
    };
}

export const PATROL_CAP_HOURS = 8;

export function calcPatrolRewards(lastAt, now, cleared) {
    const hours = Math.max(0, Math.min(PATROL_CAP_HOURS, (now - lastAt) / 3600000));
    const tier = 1 + Math.max(0, cleared);
    return {
        hours,
        gold: Math.floor(hours * 25 * tier),
        gems: Math.floor(hours * 8 * tier),
        ore: Math.floor(hours * 2 * tier),
        herb: Math.floor(hours * tier),
        core: Math.floor(hours / 4)
    };
}

// Merges three same-type, same-star shadows into one with +1 star. Mutates and returns the survivor, or null.
export function mergeShadowGroup(roster, type, stars) {
    if (stars >= SHADOW_MAX_STARS) return null;
    const group = roster
        .filter(shadow => shadow.type === type && (shadow.stars || 1) === stars)
        .sort((a, b) => b.level - a.level || b.rank - a.rank);
    if (group.length < 3) return null;
    const [survivor, ...fodder] = group;
    fodder.slice(0, 2).forEach(entry => roster.splice(roster.indexOf(entry), 1));
    survivor.stars = stars + 1;
    return survivor;
}

export const AURA_SKINS = {
    default: { name: 'Hào Quang Thiên Thanh', color: 0x35e8ff },
    aura_crimson: { name: 'Hào Quang Đỏ Huyết', color: 0xff3b5c },
    aura_gold: { name: 'Hào Quang Hoàng Kim', color: 0xfbbf24 },
    aura_void: { name: 'Hào Quang Hư Không', color: 0xb44bff }
};

export const ENEMY_NAMES = {
    goblin: 'Yêu Tinh',
    orc: 'Orc',
    wolf: 'Sói Ma Ảnh',
    mage: 'Pháp Sư',
    knight: 'Kỵ Sĩ Hắc Ám',
    spider: 'Nhện Độc Hầm Ngục',
    skeleton: 'Kiếm Sĩ Xương',
    slime: 'Slime Axit',
    wraith: 'Oán Linh',
    iceGolem: 'Người Đá Băng',
    wyvern: 'Thằn Lằn Bay',
    scorpion: 'Bọ Cạp Cát',
    archer: 'Cung Thủ Hầm Ngục'
};

export const SHADOW_ARCHETYPES = {
    goblin: { title: 'Yêu Tinh', names: ['Kiba', 'Raku', 'Moro'] },
    orc: { title: 'Chiến Binh Orc', names: ['Gruk', 'Harkan', 'Brakka'] },
    wolf: { title: 'Sói Ma Ảnh', names: ['Grey', 'Fang', 'Lupus'] },
    mage: { title: 'Pháp Sư Bóng Tối', names: ['Noctis', 'Vex', 'Mira'] },
    knight: { title: 'Kỵ Sĩ Hắc Ám', names: ['Valen', 'Amon', 'Raven'] },
    ant: { title: 'Kỵ Sĩ Kiến', names: ['Zhor', 'Vexa', 'Antari'] },
    demonKing: { title: 'Quỷ Binh', names: ['Garu', 'Dread', 'Maw'] },
    iceMonarch: { title: 'Băng Linh', names: ['Frost', 'Glace', 'Rime'] },
    orcKing: { title: 'Tù Trưởng Orc', names: ['Gormak', 'Grom', 'Thokk'] },
    spider: { title: 'Nhện Độc', names: ['Venom', 'Silk', 'Skitter'] },
    skeleton: { title: 'Kiếm Sĩ Xương', names: ['Marrow', 'Rattle', 'Oss'] },
    slime: { title: 'Slime Axit', names: ['Glob', 'Mire', 'Bloop'] },
    wraith: { title: 'Oán Linh', names: ['Shade', 'Wisp', 'Dusk'] },
    iceGolem: { title: 'Người Đá Băng', names: ['Shard', 'Boreal', 'Glint'] },
    wyvern: { title: 'Thằn Lằn Bay', names: ['Skyrend', 'Gale', 'Razor'] },
    scorpion: { title: 'Bọ Cạp Cát', names: ['Dune', 'Sting', 'Khepri'] },
    archer: { title: 'Cung Thủ Bóng Tối', names: ['Hawkeye', 'Nock', 'Vesper'] }
};

export const CREATURE_STATS = {
    goblin: { hp: 60, speed: 2.7, damage: 12, exp: 30, radius: 18 },
    orc: { hp: 140, speed: 1.8, damage: 22, exp: 60, radius: 26 },
    wolf: { hp: 72, speed: 3.8, damage: 14, exp: 38, radius: 17 },
    mage: { hp: 90, speed: 1.15, damage: 18, exp: 55, radius: 20 },
    knight: { hp: 210, speed: 1.35, damage: 28, exp: 78, radius: 25 },
    ant: { hp: 1200, speed: 2.3, damage: 38, exp: 350, radius: 42 },
    demonKing: { hp: 1500, speed: 1.8, damage: 42, exp: 390, radius: 43 },
    iceMonarch: { hp: 1350, speed: 2, damage: 40, exp: 390, radius: 40 },
    orcKing: { hp: 1650, speed: 1.7, damage: 46, exp: 420, radius: 46 },
    spider: { hp: 88, speed: 3.2, damage: 17, exp: 44, radius: 19 },
    skeleton: { hp: 112, speed: 2.1, damage: 20, exp: 52, radius: 21 },
    slime: { hp: 150, speed: 1.35, damage: 24, exp: 58, radius: 23 },
    wraith: { hp: 96, speed: 2.6, damage: 19, exp: 62, radius: 20 },
    iceGolem: { hp: 250, speed: 1.05, damage: 32, exp: 92, radius: 29 },
    wyvern: { hp: 135, speed: 2.9, damage: 23, exp: 84, radius: 25 },
    scorpion: { hp: 125, speed: 2.4, damage: 22, exp: 68, radius: 22 },
    archer: { hp: 82, speed: 1.8, damage: 16, exp: 54, radius: 20 }
};

export const RESOURCE_TYPES = {
    ore: { name: 'Quặng hầm ngục', color: '#cbd5e1', icon: '◆', inventoryKey: 'ore' },
    manaCrystal: { name: 'Tinh thể ma lực', color: '#67e8f9', icon: '✦', inventoryKey: 'manaCrystal' },
    herb: { name: 'Thảo dược', color: '#86efac', icon: '✿', inventoryKey: 'herb' },
    ember: { name: 'Lõi hắc diệm', color: '#fb923c', icon: '✹', inventoryKey: 'ember' },
    iceShard: { name: 'Mảnh băng vĩnh cửu', color: '#bae6fd', icon: '❄', inventoryKey: 'iceShard' },
    relic: { name: 'Di vật cổ', color: '#fcd34d', icon: '⬡', inventoryKey: 'relic' }
};

export const SHADOW_RANKS = ['Binh Sĩ', 'Tinh Anh', 'Đội Trưởng', 'Tướng Lĩnh', 'Nguyên Soái'];
export const SHADOW_MAX_RANK = 5;
export const shadowUpgradeCost = rank => 2 + rank * 2;
export const shadowSummonCost = shadow => 8 + Math.max(1, shadow.level) * 3 + shadow.rank * 2;
export const shadowUpkeepCost = shadow => 0.55 + Math.max(1, shadow.level) * 0.22 + shadow.rank * 0.12;

let shadowRosterSequence = 0;

export function createShadowRecord(type, level = 1, rank = 0, sourceStats = null) {
    const archetype = SHADOW_ARCHETYPES[type] || SHADOW_ARCHETYPES.goblin;
    const name = archetype.names[shadowRosterSequence % archetype.names.length];
    const shadowLevel = sourceStats ? 1 : Math.max(1, Math.floor(level));
    const shadowRank = Math.max(0, Math.min(SHADOW_RANKS.length - 1, Math.floor(rank)));
    return {
        id: `shadow-${Date.now()}-${shadowRosterSequence++}`,
        name,
        title: archetype.title,
        type: SHADOW_ARCHETYPES[type] ? type : 'goblin',
        level: shadowLevel,
        exp: 0,
        maxExp: 100,
        rank: shadowRank,
        stars: 1,
        baseHp: sourceStats
            ? Math.round(sourceStats.maxHp * 0.6)
            : 150 + shadowLevel * 15,
        baseDamage: sourceStats
            ? Math.round(sourceStats.damage * 0.6)
            : 12 + shadowLevel * 1.5,
        baseSpeed: sourceStats?.speed || 3.1 + shadowRank * 0.08
    };
}

export function reserveShadowRosterSequence(id) {
    const suffix = Number(id.match(/(\d+)$/)?.[1]);
    if (Number.isFinite(suffix)) shadowRosterSequence = Math.max(shadowRosterSequence, suffix + 1);
}
