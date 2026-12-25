export const HERO_RANKS = {
    B: { id: 'B', order: 1, label: 'B', name: 'Hạng B', color: '#94a3b8', bg: 'rgba(51, 65, 85, 0.7)', border: '#64748b', statMult: 1.0, hex: 0x94a3b8 },
    A: { id: 'A', order: 2, label: 'A', name: 'Hạng A', color: '#34d399', bg: 'rgba(6, 78, 59, 0.65)', border: '#10b981', statMult: 1.15, hex: 0x34d399 },
    SR: { id: 'SR', order: 3, label: 'SR', name: 'Hạng SR', color: '#38bdf8', bg: 'rgba(12, 74, 110, 0.7)', border: '#0ea5e9', statMult: 1.32, hex: 0x38bdf8 },
    S: { id: 'S', order: 4, label: 'S', name: 'Hạng S', color: '#c084fc', bg: 'rgba(88, 28, 135, 0.72)', border: '#a855f7', statMult: 1.55, hex: 0xc084fc },
    SS: { id: 'SS', order: 5, label: 'SS', name: 'Hạng SS', color: '#fbbf24', bg: 'rgba(120, 53, 15, 0.75)', border: '#f59e0b', statMult: 1.85, hex: 0xfbbf24 },
    SSS: { id: 'SSS', order: 6, label: 'SSS', name: 'Hạng SSS', color: '#fb7185', bg: 'rgba(136, 19, 55, 0.8)', border: '#f43f5e', statMult: 2.25, hex: 0xfb7185 }
};

export const HERO_RANK_ORDER = ['SSS', 'SS', 'S', 'SR', 'A', 'B'];
export const HERO_MAX_STARS = 5;
export const STARTING_GEMS = 1000;

export const HERO_ROSTER = {
    kaelen: {
        id: 'kaelen', name: 'Kaelen Voss', title: 'Thợ Săn Hắc Tinh', rank: 'B',
        weapon: 'daggers', weaponLabel: 'Song Đao',
        colors: { body: 0x0f172a, trim: 0x1e293b, accent: 0x35e8ff },
        bonusStats: { str: 0, agi: 0, int: 0, vit: 0 },
        passiveDesc: '+10% EXP nhận được sau mỗi hầm.',
        passive: { expMult: 1.1 }
    },
    rina: {
        id: 'rina', name: 'Rina Sato', title: 'Trinh Sát Vết Nứt', rank: 'B',
        weapon: 'bow', weaponLabel: 'Cung Nhanh',
        colors: { body: 0x14261c, trim: 0x264d36, accent: 0x86efac },
        bonusStats: { str: 0, agi: 3, int: 0, vit: 0 },
        passiveDesc: 'Tấn công tầm xa bằng cung; +12% tốc độ chạy.',
        passive: { speedMult: 1.12 }
    },
    bram: {
        id: 'bram', name: 'Bram Ironhide', title: 'Khiên Vệ Ngầm', rank: 'B',
        weapon: 'greatsword', weaponLabel: 'Đại Kiếm',
        colors: { body: 0x1e293b, trim: 0x475569, accent: 0x94a3b8 },
        bonusStats: { str: 1, agi: 0, int: 0, vit: 4 },
        passiveDesc: 'Chém rộng hơn 15%; +20% máu tối đa.',
        passive: { hpMult: 1.2, hitRadiusBonus: 14 }
    },
    lira: {
        id: 'lira', name: 'Lira Vance', title: 'Học Giả Ma Tinh', rank: 'A',
        weapon: 'staff', weaponLabel: 'Pháp Trượng',
        colors: { body: 0x1e1b4b, trim: 0x3730a3, accent: 0x34d399 },
        bonusStats: { str: 0, agi: 1, int: 4, vit: 1 },
        passiveDesc: 'Bắn cầu ma lực tầm xa; +25% hồi Mana.',
        passive: { mpRegenMult: 1.25 }
    },
    kuro: {
        id: 'kuro', name: 'Kuro Ashblade', title: 'Sát Thủ Tro Tàn', rank: 'A',
        weapon: 'daggers', weaponLabel: 'Song Đao',
        colors: { body: 0x1c1917, trim: 0x44403c, accent: 0x4ade80 },
        bonusStats: { str: 2, agi: 4, int: 0, vit: 0 },
        passiveDesc: '+12% tỷ lệ chí mạng và đánh nhanh hơn 10%.',
        passive: { critBonus: 0.12, attackCdMult: 0.9 }
    },
    dorian: {
        id: 'dorian', name: 'Dorian Frost', title: 'Kỵ Sĩ Sương Giá', rank: 'A',
        weapon: 'greatsword', weaponLabel: 'Băng Kiếm',
        colors: { body: 0x0c4a6e, trim: 0x0369a1, accent: 0x67e8f9 },
        bonusStats: { str: 3, agi: 0, int: 1, vit: 3 },
        passiveDesc: '+25% sát thương Bàn Tay Hư Không và chém rộng.',
        passive: { reachMult: 1.25, hitRadiusBonus: 18 }
    },
    vespera: {
        id: 'vespera', name: 'Vespera Nyx', title: 'Xạ Thủ Bóng Đêm', rank: 'SR',
        weapon: 'bow', weaponLabel: 'Hắc Cung',
        colors: { body: 0x172554, trim: 0x1e40af, accent: 0x38bdf8 },
        bonusStats: { str: 2, agi: 5, int: 2, vit: 1 },
        passiveDesc: 'Bắn 2 mũi tên song song mỗi đòn đánh thường.',
        passive: { multiShot: 2, critBonus: 0.08 }
    },
    thorne: {
        id: 'thorne', name: 'Thorne Vex', title: 'Lữ Khách Lôi Ảnh', rank: 'SR',
        weapon: 'daggers', weaponLabel: 'Lôi Đao',
        colors: { body: 0x0f172a, trim: 0x1d4ed8, accent: 0x7dd3fc },
        bonusStats: { str: 4, agi: 4, int: 2, vit: 1 },
        passiveDesc: 'Mỗi đòn chém phóng tia sét lan gây thêm 25% sát thương.',
        passive: { lightningBonus: 0.25 }
    },
    sera: {
        id: 'sera', name: 'Sera Lumina', title: 'Thánh Pháp Sư', rank: 'SR',
        weapon: 'staff', weaponLabel: 'Thánh Trượng',
        colors: { body: 0x1e293b, trim: 0x0284c7, accent: 0xbae6fd },
        bonusStats: { str: 0, agi: 2, int: 6, vit: 3 },
        passiveDesc: 'Tự hồi 3 HP/giây và +1 giới hạn triệu hồi.',
        passive: { regenPerSec: 3, extraSlots: 1 }
    },
    zane: {
        id: 'zane', name: 'Zane Draven', title: 'Kiếm Ma Hắc Diệm', rank: 'S',
        weapon: 'greatsword', weaponLabel: 'Ma Kiếm',
        colors: { body: 0x2e1065, trim: 0x581c87, accent: 0xd8b4fe },
        bonusStats: { str: 7, agi: 3, int: 2, vit: 4 },
        passiveDesc: '+25% sát thương cận chiến, tầm chém +25% & sét hắc diệm.',
        passive: { damageMult: 1.25, hitRadiusBonus: 26, lightningBonus: 0.2 }
    },
    nyxia: {
        id: 'nyxia', name: 'Nyxia Shade', title: 'Nữ Chúa Chiêu Hồn', rank: 'S',
        weapon: 'staff', weaponLabel: 'Hồn Trượng',
        colors: { body: 0x1a0b2e, trim: 0x6b21a8, accent: 0xe879f9 },
        bonusStats: { str: 1, agi: 2, int: 9, vit: 3 },
        passiveDesc: '+2 giới hạn triệu hồi và +30% sát thương Quân Đoàn.',
        passive: { extraSlots: 2, shadowDamageMult: 1.3, mpRegenMult: 1.35 }
    },
    aurelius: {
        id: 'aurelius', name: 'Aurelius Sol', title: 'Thánh Hoàng Kim Quang', rank: 'SS',
        weapon: 'greatsword', weaponLabel: 'Hoàng Kiếm',
        colors: { body: 0x451a03, trim: 0x92400e, accent: 0xfbbf24 },
        bonusStats: { str: 9, agi: 5, int: 5, vit: 7 },
        passiveDesc: 'Hút 10% máu mỗi đòn, chém cực rộng & +30% sát thương.',
        passive: { lifesteal: 0.1, damageMult: 1.3, hitRadiusBonus: 32, hpMult: 1.2 }
    },
    sylvara: {
        id: 'sylvara', name: 'Sylvara Void', title: 'Ma Nữ Hư Không', rank: 'SS',
        weapon: 'staff', weaponLabel: 'Trượng Hư Vô',
        colors: { body: 0x3b0764, trim: 0x9a3412, accent: 0xfcd34d },
        bonusStats: { str: 2, agi: 5, int: 12, vit: 5 },
        passiveDesc: 'Bắn chùm 3 cầu ma lực, +40% Bàn Tay Hư Không & +2 slot lính.',
        passive: { multiShot: 3, reachMult: 1.4, extraSlots: 2, mpRegenMult: 1.5 }
    },
    erebos: {
        id: 'erebos', name: 'Erebos Prime', title: 'Chúa Tể Hắc Tinh Nguyên Thủy', rank: 'SSS',
        weapon: 'daggers', weaponLabel: 'Song Đao Thần',
        colors: { body: 0x1a050d, trim: 0x7f1d1d, accent: 0xfb7185 },
        bonusStats: { str: 13, agi: 11, int: 11, vit: 10 },
        passiveDesc: '+3 slot triệu hồi, +40% công Quân Đoàn, sét lan 35% & hút 12% máu.',
        passive: { extraSlots: 3, shadowDamageMult: 1.4, lightningBonus: 0.35, lifesteal: 0.12, attackCdMult: 0.82 }
    },
    seraphina: {
        id: 'seraphina', name: 'Seraphina Eclipse', title: 'Nữ Thần Nhật Thực', rank: 'SSS',
        weapon: 'bow', weaponLabel: 'Cung Nhật Thực',
        colors: { body: 0x2a0818, trim: 0x9f1239, accent: 0xfda4af },
        bonusStats: { str: 10, agi: 14, int: 11, vit: 8 },
        passiveDesc: 'Bắn chùm 3 mũi tên ánh sáng, +22% chí mạng & hồi 12 MP mỗi khi hạ quái.',
        passive: { multiShot: 3, critBonus: 0.22, mpOnKill: 12, speedMult: 1.18, attackCdMult: 0.85 }
    }
};

export const HERO_LIST = Object.values(HERO_ROSTER).sort(
    (a, b) => HERO_RANKS[b.rank].order - HERO_RANKS[a.rank].order
);

export const SUMMON_BANNERS = {
    standard: {
        id: 'standard',
        name: 'Gói Thợ Săn Thường',
        subtitle: 'Dùng Vàng tích lũy · Phù hợp cày đội hình đầu game',
        currency: 'gold',
        singleCost: 150,
        tenCost: 1350,
        guaranteeTenRank: 'A',
        usesPity: false,
        rates: { B: 0.50, A: 0.32, SR: 0.13, S: 0.042, SS: 0.007, SSS: 0.001 }
    },
    premium: {
        id: 'premium',
        name: 'Gói Triệu Hồi Hắc Tinh',
        subtitle: '×10 đảm bảo SR+ · Bảo hiểm 30 lượt S+ · 60 lượt SS/SSS',
        currency: 'gems',
        singleCost: 100,
        tenCost: 900,
        guaranteeTenRank: 'SR',
        usesPity: true,
        rates: { B: 0.32, A: 0.28, SR: 0.21, S: 0.12, SS: 0.05, SSS: 0.02 }
    },
    mythic: {
        id: 'mythic',
        name: 'Gói Thần Thoại SSS Rate-Up',
        subtitle: 'Không ra hạng B · ×10 đảm bảo S+ · Tăng mạnh tỷ lệ SS & SSS',
        currency: 'gems',
        singleCost: 180,
        tenCost: 1600,
        guaranteeTenRank: 'S',
        usesPity: true,
        rates: { B: 0, A: 0.24, SR: 0.36, S: 0.25, SS: 0.10, SSS: 0.05 }
    }
};

export const PITY_S_THRESHOLD = 30;
export const PITY_SS_THRESHOLD = 60;

function pickRankFromRates(rates, minOrder = 1, rng = Math.random) {
    const entries = Object.entries(rates).filter(([rank, weight]) => weight > 0 && HERO_RANKS[rank].order >= minOrder);
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = rng() * total;
    for (const [rank, weight] of entries) {
        roll -= weight;
        if (roll <= 0) return rank;
    }
    return entries[entries.length - 1][0];
}

function pickHeroOfRank(rank, rng = Math.random) {
    const pool = HERO_LIST.filter(hero => hero.rank === rank);
    return pool[Math.floor(rng() * pool.length)] || HERO_ROSTER.kaelen;
}

export function rollSummonBanner(bannerId, count, pityState = { total: 0, sinceS: 0, sinceSS: 0 }, rng = Math.random) {
    const banner = SUMMON_BANNERS[bannerId];
    if (!banner) return { pulls: [], pity: { ...pityState } };

    const pity = {
        total: pityState.total || 0,
        sinceS: pityState.sinceS || 0,
        sinceSS: pityState.sinceSS || 0
    };
    const pulls = [];
    const tenMinOrder = count >= 10 ? HERO_RANKS[banner.guaranteeTenRank].order : 1;
    let bestOrderInBatch = 0;

    for (let i = 0; i < count; i++) {
        let minOrder = 1;
        if (banner.usesPity) {
            if (pity.sinceSS + 1 >= PITY_SS_THRESHOLD) minOrder = HERO_RANKS.SS.order;
            else if (pity.sinceS + 1 >= PITY_S_THRESHOLD) minOrder = HERO_RANKS.S.order;
        }
        if (i === count - 1 && count >= 10 && bestOrderInBatch < tenMinOrder) {
            minOrder = Math.max(minOrder, tenMinOrder);
        }

        const rank = pickRankFromRates(banner.rates, minOrder, rng);
        const hero = pickHeroOfRank(rank, rng);
        const order = HERO_RANKS[rank].order;
        if (order > bestOrderInBatch) bestOrderInBatch = order;

        if (banner.usesPity) {
            pity.total++;
            if (order >= HERO_RANKS.SS.order) {
                pity.sinceSS = 0;
                pity.sinceS = 0;
            } else if (order >= HERO_RANKS.S.order) {
                pity.sinceS = 0;
                pity.sinceSS++;
            } else {
                pity.sinceS++;
                pity.sinceSS++;
            }
        }
        pulls.push(hero);
    }

    return { pulls, pity };
}

// Applies summoned heroes into profile: unlocks new ones, upgrades stars on dupes, refunds gems if already 5★.
export function applySummonResults(profile, pulls) {
    if (!profile.ownedHeroes || typeof profile.ownedHeroes !== 'object') {
        profile.ownedHeroes = { kaelen: { stars: 1, dupes: 0 } };
    }
    return pulls.map(hero => {
        const existing = profile.ownedHeroes[hero.id];
        if (!existing) {
            profile.ownedHeroes[hero.id] = { stars: 1, dupes: 0 };
            return { hero, outcome: 'new', stars: 1, refundGems: 0 };
        }
        existing.dupes = (existing.dupes || 0) + 1;
        if ((existing.stars || 1) < HERO_MAX_STARS) {
            existing.stars = (existing.stars || 1) + 1;
            return { hero, outcome: 'starup', stars: existing.stars, refundGems: 0 };
        }
        const refundGems = HERO_RANKS[hero.rank].order * 25;
        profile.gems = (profile.gems || 0) + refundGems;
        return { hero, outcome: 'maxed', stars: existing.stars, refundGems };
    });
}

export function getCollectionBonus(profile) {
    const ownedCount = Object.keys(profile?.ownedHeroes || {}).filter(id => HERO_ROSTER[id]).length;
    return 1 + Math.max(0, ownedCount - 1) * 0.02;
}

export function getHeroMultiplier(heroId, profile) {
    const hero = HERO_ROSTER[heroId] || HERO_ROSTER.kaelen;
    const rankMult = HERO_RANKS[hero.rank].statMult;
    const stars = Math.max(1, Math.min(HERO_MAX_STARS, profile?.ownedHeroes?.[hero.id]?.stars || 1));
    const starMult = 1 + (stars - 1) * 0.15;
    return rankMult * starMult * getCollectionBonus(profile);
}
