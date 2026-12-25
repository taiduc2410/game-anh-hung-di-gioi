import * as THREE from 'three';

export const WORLD_SCALE = 0.05;

export function toWorldX(x) {
    return x * WORLD_SCALE;
}

export function toWorldZ(y) {
    return y * WORLD_SCALE;
}

export function angleToYaw(angle) {
    return Math.PI / 2 - angle;
}

export const BIOME_THEMES = {
    forest: {
        bg: 0x061311,
        fog: 0x091d19,
        fogDensity: 0.0085,
        sunColor: 0xb7f7dc,
        sunIntensity: 1.55,
        hemiSky: 0x5eead4,
        hemiGround: 0x0b261d,
        grass: ['#27592c', '#2f6835', '#214c26'],
        path: ['#7c6544', '#947a52'],
        stone: '#b0966a',
        wallColor: 0x1e293b,
        runeColor: 0x22d3ee
    },
    plains: {
        bg: 0x131622,
        fog: 0x1a1e2e,
        fogDensity: 0.0072,
        sunColor: 0xfde68a,
        sunIntensity: 1.7,
        hemiSky: 0x93c5fd,
        hemiGround: 0x363b22,
        grass: ['#5c6834', '#69733b', '#4e592c'],
        path: ['#87724d', '#9e865c'],
        stone: '#bca06c',
        wallColor: 0x334155,
        runeColor: 0xfbbf24
    },
    ice: {
        bg: 0x071724,
        fog: 0x0b2336,
        fogDensity: 0.0082,
        sunColor: 0xcffafe,
        sunIntensity: 1.85,
        hemiSky: 0x7dd3fc,
        hemiGround: 0x164e63,
        grass: ['#2c5d66', '#376d77', '#234f57'],
        path: ['#6d8990', '#87a4aa'],
        stone: '#b8d4d9',
        wallColor: 0x1e3a5f,
        runeColor: 0x38bdf8
    },
    volcanic: {
        bg: 0x16090b,
        fog: 0x240f12,
        fogDensity: 0.0095,
        sunColor: 0xfdba74,
        sunIntensity: 1.65,
        hemiSky: 0xfb7185,
        hemiGround: 0x3b1315,
        grass: ['#352b29', '#44332d', '#2b2226'],
        path: ['#784231', '#94523b'],
        stone: '#c7693a',
        wallColor: 0x291a1c,
        runeColor: 0xf97316
    },
    cave: {
        bg: 0x0a0817,
        fog: 0x130f29,
        fogDensity: 0.0105,
        sunColor: 0xc4b5fd,
        sunIntensity: 1.35,
        hemiSky: 0xa78bfa,
        hemiGround: 0x1e1b2e,
        grass: ['#2c2a3a', '#383448', '#242230'],
        path: ['#625d70', '#797187'],
        stone: '#9f91b3',
        wallColor: 0x1e1b2e,
        runeColor: 0xa855f7
    },
    swamp: {
        bg: 0x081310,
        fog: 0x0f221b,
        fogDensity: 0.0102,
        sunColor: 0xbef264,
        sunIntensity: 1.4,
        hemiSky: 0x86efac,
        hemiGround: 0x1a2e23,
        grass: ['#32472f', '#3c5335', '#273a2a'],
        path: ['#62563c', '#7a6c4c'],
        stone: '#9c8f5c',
        wallColor: 0x1a2923,
        runeColor: 0x84cc16
    },
    desert: {
        bg: 0x1c120b,
        fog: 0x2c1c12,
        fogDensity: 0.0075,
        sunColor: 0xfef08a,
        sunIntensity: 1.85,
        hemiSky: 0xfcd34d,
        hemiGround: 0x5c3d22,
        grass: ['#856237', '#946f40', '#755430'],
        path: ['#b08d56', '#c4a268'],
        stone: '#dec58b',
        wallColor: 0x452c1b,
        runeColor: 0xf59e0b
    }
};

export const ARCHETYPE_COLORS = {
    hunter: { body: 0x0f172a, trim: 0x1e293b, accent: 0x35e8ff },
    goblin: { body: 0x365314, trim: 0x4d7c0f, accent: 0xb9ff3b },
    orc: { body: 0x7f1d1d, trim: 0x991b1b, accent: 0xff526b },
    wolf: { body: 0x0c4a6e, trim: 0x0369a1, accent: 0x48d9ff },
    mage: { body: 0x3b0764, trim: 0x581c87, accent: 0xd174ff },
    archer: { body: 0x365314, trim: 0x4d7c0f, accent: 0xb5ff4a },
    knight: { body: 0x1f2937, trim: 0x475569, accent: 0xffb14a },
    spider: { body: 0x292524, trim: 0x3f6212, accent: 0xa6ff42 },
    skeleton: { body: 0x475569, trim: 0xcbd5e1, accent: 0xe8f2ff },
    slime: { body: 0x0891b2, trim: 0x22d3ee, accent: 0x67e8f9 },
    wraith: { body: 0x312e81, trim: 0x4c1d95, accent: 0xc4b5fd },
    iceGolem: { body: 0x155e75, trim: 0x0891b2, accent: 0x77edff },
    wyvern: { body: 0x4c0519, trim: 0x881337, accent: 0xff668b },
    scorpion: { body: 0x713f12, trim: 0xa16207, accent: 0xffd34f },
    ant: { body: 0x2e1065, trim: 0x581c87, accent: 0xf15dff },
    demonKing: { body: 0x4c0519, trim: 0x881337, accent: 0xff557d },
    iceMonarch: { body: 0x083344, trim: 0x0e7490, accent: 0x58e8ff },
    orcKing: { body: 0x450a0a, trim: 0x991b1b, accent: 0xff9d4b }
};

// Shared immutable unit geometries reused across every mesh to keep GPU allocation tiny.
export const GEO = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    cylTaper: new THREE.CylinderGeometry(0.28, 0.5, 1, 7),
    cone: new THREE.ConeGeometry(0.5, 1, 7),
    coneSharp: new THREE.ConeGeometry(0.45, 1, 5),
    sphere: new THREE.SphereGeometry(0.5, 10, 8),
    octa: new THREE.OctahedronGeometry(0.5, 0),
    dodeca: new THREE.DodecahedronGeometry(0.5, 0),
    ring: new THREE.RingGeometry(0.76, 1, 24),
    disc: new THREE.CircleGeometry(1, 24),
    torus: new THREE.TorusGeometry(0.5, 0.08, 6, 18),
    slashArc: new THREE.RingGeometry(1.15, 2.35, 20, 1, -1.15, 2.3)
};

function makeMat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
        color,
        roughness: opts.roughness ?? 0.65,
        metalness: opts.metalness ?? 0.2,
        emissive: opts.emissive ?? 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 0,
        transparent: opts.transparent ?? false,
        opacity: opts.opacity ?? 1,
        flatShading: opts.flatShading ?? true,
        side: opts.side ?? THREE.FrontSide
    });
}

function addPart(parent, geo, mat, { pos = [0, 0, 0], scale = [1, 1, 1], rot = [0, 0, 0], castShadow = true } = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

export function createTerrainGroup(worldWidth, worldHeight, biome) {
    const theme = BIOME_THEMES[biome] || BIOME_THEMES.forest;
    const width3D = worldWidth * WORLD_SCALE;
    const depth3D = worldHeight * WORLD_SCALE;

    const texWidth = 2048;
    const texHeight = Math.round(texWidth * (worldHeight / worldWidth));
    const canvas = document.createElement('canvas');
    canvas.width = texWidth;
    canvas.height = texHeight;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = theme.grass[0];
    ctx.fillRect(0, 0, texWidth, texHeight);

    const tileHash = (c, r) => {
        const v = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
        return Math.floor((v - Math.floor(v)) * 4294967295) >>> 0;
    };

    const tile = 24;
    const cols = Math.ceil(texWidth / tile);
    const rows = Math.ceil(texHeight / tile);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const seed = tileHash(c, r);
            const jx = (seed % 11) - 5;
            const jy = ((seed >>> 4) % 11) - 5;
            ctx.fillStyle = theme.grass[(seed >>> 8) % theme.grass.length];
            ctx.fillRect(c * tile + jx, r * tile + jy, 14 + ((seed >>> 12) % 16), 12 + ((seed >>> 16) % 14));
            if ((seed >>> 20) % 5 === 0) {
                const gx = c * tile + 6 + ((seed >>> 3) % 14);
                const gy = r * tile + 6 + ((seed >>> 7) % 14);
                ctx.fillStyle = biome === 'ice' ? 'rgba(186,230,253,0.38)'
                    : biome === 'volcanic' ? 'rgba(251,146,60,0.28)'
                        : biome === 'desert' ? 'rgba(254,240,138,0.2)'
                            : 'rgba(134,239,172,0.22)';
                ctx.fillRect(gx, gy, 3, 7);
                ctx.fillRect(gx + 4, gy + 2, 3, 5);
            }
        }
    }

    const pathPoints = [
        [0.14, 0.22], [0.27, 0.19], [0.34, 0.31], [0.48, 0.36],
        [0.58, 0.48], [0.71, 0.52], [0.77, 0.68], [0.88, 0.86]
    ].map(([px, py]) => ({ x: px * texWidth, y: py * texHeight }));

    ctx.beginPath();
    pathPoints.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.22)';
    ctx.lineWidth = Math.round(texWidth * 0.088);
    ctx.stroke();
    ctx.strokeStyle = theme.path[0];
    ctx.lineWidth = Math.round(texWidth * 0.078);
    ctx.stroke();
    ctx.strokeStyle = theme.path[1];
    ctx.lineWidth = Math.round(texWidth * 0.064);
    ctx.stroke();

    const distToSeg = (pt, a, b) => {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l2 = dx * dx + dy * dy;
        const t = l2 ? Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l2)) : 0;
        return Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
    };
    const distToPath = pt => {
        let min = Infinity;
        for (let i = 0; i < pathPoints.length - 1; i++) {
            min = Math.min(min, distToSeg(pt, pathPoints[i], pathPoints[i + 1]));
        }
        return min;
    };

    const halfRoad = texWidth * 0.029;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const seed = tileHash(c + 17, r + 31);
            if ((seed % 5) < 2) continue;
            const sx = c * tile + ((seed >>> 3) % 16);
            const sy = r * tile + ((seed >>> 7) % 16);
            if (distToPath({ x: sx, y: sy }) >= halfRoad - 6 + ((seed >>> 11) % 14)) continue;
            const sw = 10 + ((seed >>> 15) % 11);
            const sh = 7 + ((seed >>> 19) % 8);
            ctx.fillStyle = 'rgba(15, 10, 8, 0.26)';
            ctx.fillRect(sx + 2, sy + sh - 1, sw, 4);
            ctx.fillStyle = (seed >>> 23) % 3 === 0 ? theme.path[0] : theme.stone;
            ctx.fillRect(sx + 1, sy, sw - 2, sh);
            ctx.fillRect(sx, sy + 1, sw, sh - 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.fillRect(sx + 2, sy + 1, Math.max(2, sw - 5), 2);
        }
    }

    // Boss arena magic rune circle at end of path
    const bossEnd = pathPoints[pathPoints.length - 1];
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(bossEnd.x, bossEnd.y, texWidth * 0.055, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bossEnd.x, bossEnd.y, texWidth * 0.038, 0, Math.PI * 2);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;

    const group = new THREE.Group();
    const groundGeo = new THREE.PlaneGeometry(width3D, depth3D);
    const groundMat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.9,
        metalness: 0.05
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(width3D / 2, 0, depth3D / 2);
    ground.receiveShadow = true;
    group.add(ground);

    // Arena perimeter boundary walls with glowing rune strip
    const wallMat = makeMat(theme.wallColor, { roughness: 0.85 });
    const runeMat = new THREE.MeshBasicMaterial({ color: theme.runeColor });
    const wallHeight = 2.6;
    const wallThick = 1.6;
    const borders = [
        { pos: [width3D / 2, wallHeight / 2, wallThick / 2], scale: [width3D, wallHeight, wallThick] },
        { pos: [width3D / 2, wallHeight / 2, depth3D - wallThick / 2], scale: [width3D, wallHeight, wallThick] },
        { pos: [wallThick / 2, wallHeight / 2, depth3D / 2], scale: [wallThick, wallHeight, depth3D] },
        { pos: [width3D - wallThick / 2, wallHeight / 2, depth3D / 2], scale: [wallThick, wallHeight, depth3D] }
    ];
    borders.forEach(b => {
        addPart(group, GEO.box, wallMat, { pos: b.pos, scale: b.scale, castShadow: false });
        addPart(group, GEO.box, runeMat, {
            pos: [b.pos[0], wallHeight + 0.08, b.pos[2]],
            scale: [b.scale[0] > wallThick ? b.scale[0] : 0.25, 0.16, b.scale[2] > wallThick ? b.scale[2] : 0.25],
            castShadow: false
        });
    });

    return {
        group,
        dispose() {
            groundGeo.dispose();
            groundMat.dispose();
            texture.dispose();
            wallMat.dispose();
            runeMat.dispose();
        }
    };
}

export function createObstacleMesh(obstacle) {
    const group = new THREE.Group();
    const cx = (obstacle.x + obstacle.width / 2) * WORLD_SCALE;
    const cz = (obstacle.y + obstacle.height / 2) * WORLD_SCALE;
    const w = obstacle.width * WORLD_SCALE;
    const d = obstacle.height * WORLD_SCALE;
    group.position.set(cx, 0, cz);

    const materials = [];
    const track = mat => { materials.push(mat); return mat; };

    if (obstacle.kind === 'tree' || obstacle.kind === 'swampTree') {
        const isSwamp = obstacle.kind === 'swampTree';
        const trunkMat = track(makeMat(isSwamp ? 0x3b2c20 : 0x452c1b, { roughness: 0.9 }));
        const leafDark = track(makeMat(isSwamp ? 0x264430 : 0x14532d, { roughness: 0.85 }));
        const leafBright = track(makeMat(isSwamp ? 0x4d7344 : 0x16a34a, { roughness: 0.8 }));
        const trunkH = 1.6 + w * 0.35;
        addPart(group, GEO.cylTaper, trunkMat, { pos: [0, trunkH / 2, 0], scale: [w * 0.28, trunkH, w * 0.28] });
        addPart(group, GEO.cone, leafDark, { pos: [0, trunkH + 0.85, 0], scale: [w * 1.15, 2.4, d * 1.15] });
        addPart(group, GEO.cone, leafBright, { pos: [0, trunkH + 2.0, 0], scale: [w * 0.85, 2.0, d * 0.85] });
        addPart(group, GEO.cone, leafBright, { pos: [0, trunkH + 3.0, 0], scale: [w * 0.5, 1.4, d * 0.5] });
    } else if (obstacle.kind === 'ice') {
        const iceMat = track(makeMat(0x38bdf8, { roughness: 0.2, metalness: 0.35, emissive: 0x0c4a6e, emissiveIntensity: 0.55, transparent: true, opacity: 0.88 }));
        const baseMat = track(makeMat(0x1e3a5f, { roughness: 0.5 }));
        addPart(group, GEO.dodeca, baseMat, { pos: [0, 0.5, 0], scale: [w * 0.95, 1.1, d * 0.95] });
        addPart(group, GEO.coneSharp, iceMat, { pos: [0, 2.0, 0], scale: [w * 0.55, 3.6, d * 0.55] });
        addPart(group, GEO.coneSharp, iceMat, { pos: [w * 0.28, 1.3, d * 0.15], scale: [w * 0.35, 2.3, d * 0.35], rot: [0.2, 0, -0.3] });
        addPart(group, GEO.coneSharp, iceMat, { pos: [-w * 0.26, 1.2, -d * 0.12], scale: [w * 0.35, 2.1, d * 0.35], rot: [-0.2, 0, 0.28] });
    } else if (obstacle.kind === 'obsidian') {
        const rockMat = track(makeMat(0x1f1720, { roughness: 0.45, metalness: 0.4 }));
        const lavaMat = track(makeMat(0xf97316, { emissive: 0xf97316, emissiveIntensity: 1.2, roughness: 0.3 }));
        addPart(group, GEO.dodeca, rockMat, { pos: [0, 0.85, 0], scale: [w * 1.0, 1.8, d * 1.0] });
        addPart(group, GEO.coneSharp, rockMat, { pos: [0.1, 2.1, -0.1], scale: [w * 0.55, 2.6, d * 0.55], rot: [0.1, 0.4, -0.12] });
        addPart(group, GEO.torus, lavaMat, { pos: [0, 0.35, 0], scale: [w * 0.9, d * 0.9, 0.8], rot: [Math.PI / 2, 0, 0], castShadow: false });
    } else if (obstacle.kind === 'ruin') {
        const stoneMat = track(makeMat(0x474159, { roughness: 0.85 }));
        const runeMat = track(makeMat(0xa855f7, { emissive: 0xa855f7, emissiveIntensity: 1.0 }));
        addPart(group, GEO.box, stoneMat, { pos: [0, 0.35, 0], scale: [w * 1.0, 0.7, d * 0.95] });
        addPart(group, GEO.box, stoneMat, { pos: [-w * 0.32, 1.65, 0], scale: [w * 0.26, 2.4, d * 0.36] });
        addPart(group, GEO.box, stoneMat, { pos: [w * 0.32, 1.35, 0], scale: [w * 0.26, 1.8, d * 0.36] });
        addPart(group, GEO.box, stoneMat, { pos: [-w * 0.1, 2.8, 0], scale: [w * 0.78, 0.38, d * 0.4], rot: [0, 0, -0.12] });
        addPart(group, GEO.box, runeMat, { pos: [-w * 0.32, 1.6, d * 0.2], scale: [0.14, 1.4, 0.06], castShadow: false });
    } else if (obstacle.kind === 'dune') {
        const sandMat = track(makeMat(0xc99c57, { roughness: 0.95 }));
        const rockMat = track(makeMat(0x7c512c, { roughness: 0.85 }));
        addPart(group, GEO.dodeca, sandMat, { pos: [0, 0.55, 0], scale: [w * 1.15, 1.25, d * 0.95] });
        addPart(group, GEO.dodeca, rockMat, { pos: [w * 0.22, 0.8, 0.1], scale: [w * 0.5, 1.1, d * 0.5] });
    } else {
        const rockMat = track(makeMat(0x525866, { roughness: 0.85 }));
        const highlightMat = track(makeMat(0x788296, { roughness: 0.8 }));
        addPart(group, GEO.dodeca, rockMat, { pos: [0, 0.75, 0], scale: [w * 1.0, 1.6, d * 1.0] });
        addPart(group, GEO.dodeca, highlightMat, { pos: [-w * 0.2, 1.15, d * 0.1], scale: [w * 0.55, 1.1, d * 0.55] });
    }

    group.userData.dispose = () => materials.forEach(m => m.dispose());
    return group;
}

export function createResourceMesh(node) {
    const group = new THREE.Group();
    group.position.set(toWorldX(node.x), 0, toWorldZ(node.y));

    const color = new THREE.Color(node.color);
    const baseMat = makeMat(0x1e293b, { roughness: 0.85 });
    const crystalMat = makeMat(color, {
        roughness: 0.22,
        metalness: 0.35,
        emissive: color,
        emissiveIntensity: 0.9
    });
    const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide
    });

    addPart(group, GEO.cylTaper, baseMat, { pos: [0, 0.18, 0], scale: [1.1, 0.36, 1.1], castShadow: false });
    const spinner = new THREE.Group();
    spinner.position.y = 0.85;
    group.add(spinner);

    if (node.type === 'herb') {
        addPart(spinner, GEO.cone, crystalMat, { pos: [0, 0.1, 0], scale: [0.4, 0.9, 0.4] });
        addPart(spinner, GEO.cone, crystalMat, { pos: [0.28, -0.05, 0], scale: [0.35, 0.7, 0.35], rot: [0, 0, -0.6] });
        addPart(spinner, GEO.cone, crystalMat, { pos: [-0.28, -0.05, 0], scale: [0.35, 0.7, 0.35], rot: [0, 0, 0.6] });
    } else if (node.type === 'relic') {
        addPart(spinner, GEO.octa, crystalMat, { pos: [0, 0.15, 0], scale: [0.85, 0.85, 0.85] });
        addPart(spinner, GEO.torus, ringMat, { pos: [0, 0.15, 0], scale: [1.15, 1.15, 1.15], rot: [Math.PI / 3, 0, 0], castShadow: false });
    } else if (node.type === 'ember') {
        addPart(spinner, GEO.dodeca, crystalMat, { pos: [0, 0.1, 0], scale: [0.8, 0.8, 0.8] });
    } else {
        addPart(spinner, GEO.octa, crystalMat, { pos: [0, 0.25, 0], scale: [0.55, 1.25, 0.55] });
        addPart(spinner, GEO.octa, crystalMat, { pos: [0.35, -0.05, 0.12], scale: [0.35, 0.8, 0.35], rot: [0.2, 0, -0.35] });
        addPart(spinner, GEO.octa, crystalMat, { pos: [-0.32, -0.08, -0.1], scale: [0.35, 0.75, 0.35], rot: [-0.15, 0, 0.35] });
    }

    const halo = addPart(group, GEO.ring, ringMat, {
        pos: [0, 0.05, 0],
        scale: [1.05, 1.05, 1],
        rot: [-Math.PI / 2, 0, 0],
        castShadow: false
    });

    group.userData = {
        spinner,
        halo,
        dispose() {
            baseMat.dispose();
            crystalMat.dispose();
            ringMat.dispose();
        }
    };
    return group;
}

export function createCorpseMesh(corpse) {
    const group = new THREE.Group();
    group.position.set(toWorldX(corpse.x), 0, toWorldZ(corpse.y));
    const scale = corpse.isBoss ? 1.6 : 1.0;
    group.scale.setScalar(scale);

    const coreMat = makeMat(0x1f0a38, { emissive: 0x7e22ce, emissiveIntensity: 0.9, roughness: 0.4 });
    const ringMat = new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide
    });
    const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    addPart(group, GEO.dodeca, coreMat, { pos: [0, 0.3, 0], scale: [0.95, 0.45, 0.95], castShadow: false });
    const outerRing = addPart(group, GEO.ring, ringMat, {
        pos: [0, 0.08, 0],
        scale: [1.5, 1.5, 1],
        rot: [-Math.PI / 2, 0, 0],
        castShadow: false
    });
    const pillar = addPart(group, GEO.cylTaper, pillarMat, {
        pos: [0, 1.4, 0],
        scale: [0.9, 2.8, 0.9],
        castShadow: false
    });

    group.userData = {
        outerRing,
        pillar,
        dispose() {
            coreMat.dispose();
            ringMat.dispose();
            pillarMat.dispose();
        }
    };
    return group;
}

// Articulated stylized 3D character rig used for playable Heroes, Shadow Soldiers, Enemies, and Bosses.
export function createCharacterRig({ type = 'hunter', isShadow = false, isBoss = false, radius = 22, hero = null }) {
    const root = new THREE.Group();
    const scale = isBoss
        ? Math.max(1.45, (radius / 22) * 1.15)
        : Math.max(0.75, Math.min(1.45, radius / 22));
    root.scale.setScalar(scale);

    const preset = (type === 'hunter' && hero?.colors) ? hero.colors : (ARCHETYPE_COLORS[type] || ARCHETYPE_COLORS.goblin);
    const accentHex = isShadow
        ? (type === 'archer' ? 0xb5ff4a : type === 'wolf' ? 0x48d9ff : type === 'ant' ? 0xf15dff : 0xc084fc)
        : preset.accent;

    const bodyMat = makeMat(isShadow ? 0x0c0718 : preset.body, {
        roughness: isShadow ? 0.35 : 0.6,
        metalness: isShadow ? 0.35 : 0.25,
        emissive: isShadow ? 0x3b0764 : 0x000000,
        emissiveIntensity: isShadow ? 0.45 : 0,
        transparent: isShadow || type === 'wraith' || type === 'slime',
        opacity: type === 'slime' ? 0.85 : isShadow ? 0.92 : 1
    });
    const trimMat = makeMat(isShadow ? 0x24103e : preset.trim, {
        roughness: 0.5,
        metalness: 0.35,
        transparent: isShadow,
        opacity: isShadow ? 0.92 : 1
    });
    const accentMat = new THREE.MeshBasicMaterial({ color: accentHex });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf0fdff });
    const auraMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: isBoss ? 0.72 : (type === 'hunter' || isShadow ? 0.55 : 0.26),
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const materials = [bodyMat, trimMat, accentMat, whiteMat, auraMat];
    const rig = {
        root,
        bodyMat,
        trimMat,
        accentMat,
        auraMat,
        defaultBodyEmissive: bodyMat.emissive.getHex(),
        defaultBodyEmissiveIntensity: bodyMat.emissiveIntensity,
        defaultAccentHex: accentHex,
        type,
        isShadow,
        isBoss,
        bodyGroup: new THREE.Group(),
        leftLeg: null,
        rightLeg: null,
        leftArm: null,
        rightArm: null,
        leftWing: null,
        rightWing: null,
        cloak: null,
        auraRing: null,
        slashMesh: null,
        dispose() {
            materials.forEach(m => m.dispose());
            if (this.slashMat) this.slashMat.dispose();
        }
    };

    root.add(rig.bodyGroup);

    // Ground aura ring
    rig.auraRing = addPart(root, GEO.ring, auraMat, {
        pos: [0, 0.06, 0],
        scale: [isBoss ? 1.55 : 1.05, isBoss ? 1.55 : 1.05, 1],
        rot: [-Math.PI / 2, 0, 0],
        castShadow: false
    });
    if (isBoss) {
        addPart(root, GEO.ring, auraMat, {
            pos: [0, 0.08, 0],
            scale: [1.15, 1.15, 1],
            rot: [-Math.PI / 2, 0, 0],
            castShadow: false
        });
    }

    const body = rig.bodyGroup;

    if (type === 'wolf') {
        addPart(body, GEO.box, bodyMat, { pos: [0, 0.75, 0], scale: [0.65, 0.55, 1.45] });
        addPart(body, GEO.box, trimMat, { pos: [0, 0.92, 0.72], scale: [0.5, 0.45, 0.55] });
        addPart(body, GEO.box, bodyMat, { pos: [0, 0.85, 1.08], scale: [0.3, 0.24, 0.35] });
        addPart(body, GEO.cone, accentMat, { pos: [-0.16, 1.25, 0.66], scale: [0.15, 0.28, 0.15] });
        addPart(body, GEO.cone, accentMat, { pos: [0.16, 1.25, 0.66], scale: [0.15, 0.28, 0.15] });
        addPart(body, GEO.box, whiteMat, { pos: [-0.14, 0.96, 0.99], scale: [0.1, 0.07, 0.05], castShadow: false });
        addPart(body, GEO.box, whiteMat, { pos: [0.14, 0.96, 0.99], scale: [0.1, 0.07, 0.05], castShadow: false });
        rig.cloak = addPart(body, GEO.cone, trimMat, { pos: [0, 0.9, -0.92], scale: [0.22, 0.75, 0.22], rot: [-1.1, 0, 0] });
        rig.leftLeg = addPart(body, GEO.box, trimMat, { pos: [-0.24, 0.32, 0.45], scale: [0.18, 0.64, 0.2] });
        rig.rightLeg = addPart(body, GEO.box, trimMat, { pos: [0.24, 0.32, 0.45], scale: [0.18, 0.64, 0.2] });
        rig.leftArm = addPart(body, GEO.box, trimMat, { pos: [-0.24, 0.32, -0.45], scale: [0.18, 0.64, 0.2] });
        rig.rightArm = addPart(body, GEO.box, trimMat, { pos: [0.24, 0.32, -0.45], scale: [0.18, 0.64, 0.2] });
        return rig;
    }

    if (type === 'slime') {
        addPart(body, GEO.sphere, bodyMat, { pos: [0, 0.62, 0], scale: [1.35, 1.05, 1.35] });
        addPart(body, GEO.octa, accentMat, { pos: [0, 0.58, 0], scale: [0.55, 0.55, 0.55], castShadow: false });
        addPart(body, GEO.box, whiteMat, { pos: [-0.22, 0.72, 0.58], scale: [0.14, 0.14, 0.08], castShadow: false });
        addPart(body, GEO.box, whiteMat, { pos: [0.22, 0.72, 0.58], scale: [0.14, 0.14, 0.08], castShadow: false });
        return rig;
    }

    if (type === 'spider' || type === 'scorpion') {
        addPart(body, GEO.sphere, bodyMat, { pos: [0, 0.55, -0.45], scale: [0.95, 0.72, 1.05] });
        addPart(body, GEO.box, trimMat, { pos: [0, 0.5, 0.32], scale: [0.68, 0.48, 0.7] });
        addPart(body, GEO.box, accentMat, { pos: [-0.18, 0.58, 0.66], scale: [0.12, 0.1, 0.08], castShadow: false });
        addPart(body, GEO.box, accentMat, { pos: [0.18, 0.58, 0.66], scale: [0.12, 0.1, 0.08], castShadow: false });
        [-0.35, 0, 0.35].forEach(z => {
            addPart(body, GEO.box, trimMat, { pos: [-0.68, 0.32, z], scale: [0.75, 0.12, 0.12], rot: [0, 0, 0.4] });
            addPart(body, GEO.box, trimMat, { pos: [0.68, 0.32, z], scale: [0.75, 0.12, 0.12], rot: [0, 0, -0.4] });
        });
        if (type === 'scorpion') {
            rig.cloak = new THREE.Group();
            rig.cloak.position.set(0, 0.75, -0.8);
            addPart(rig.cloak, GEO.box, trimMat, { pos: [0, 0.45, -0.15], scale: [0.22, 0.85, 0.22], rot: [0.4, 0, 0] });
            addPart(rig.cloak, GEO.cone, accentMat, { pos: [0, 0.92, 0.15], scale: [0.24, 0.48, 0.24], rot: [1.1, 0, 0] });
            body.add(rig.cloak);
        }
        return rig;
    }

    if (type === 'wyvern') {
        addPart(body, GEO.box, bodyMat, { pos: [0, 1.55, 0], scale: [0.65, 0.52, 1.45] });
        addPart(body, GEO.cone, trimMat, { pos: [0, 1.72, 0.92], scale: [0.48, 0.78, 0.48], rot: [Math.PI / 2, 0, 0] });
        addPart(body, GEO.box, accentMat, { pos: [-0.14, 1.82, 0.86], scale: [0.1, 0.08, 0.06], castShadow: false });
        addPart(body, GEO.box, accentMat, { pos: [0.14, 1.82, 0.86], scale: [0.1, 0.08, 0.06], castShadow: false });
        rig.cloak = addPart(body, GEO.cone, trimMat, { pos: [0, 1.45, -1.05], scale: [0.24, 1.0, 0.24], rot: [-Math.PI / 2.2, 0, 0] });
        rig.leftWing = new THREE.Group();
        rig.leftWing.position.set(-0.32, 1.65, 0.1);
        addPart(rig.leftWing, GEO.box, trimMat, { pos: [-0.85, 0, -0.05], scale: [1.65, 0.08, 0.75] });
        addPart(rig.leftWing, GEO.box, accentMat, { pos: [-1.45, 0.02, 0.25], scale: [0.6, 0.06, 0.1], castShadow: false });
        body.add(rig.leftWing);
        rig.rightWing = new THREE.Group();
        rig.rightWing.position.set(0.32, 1.65, 0.1);
        addPart(rig.rightWing, GEO.box, trimMat, { pos: [0.85, 0, -0.05], scale: [1.65, 0.08, 0.75] });
        addPart(rig.rightWing, GEO.box, accentMat, { pos: [1.45, 0.02, 0.25], scale: [0.6, 0.06, 0.1], castShadow: false });
        body.add(rig.rightWing);
        return rig;
    }

    // Humanoid / Monarch / Boss rigs
    const isBulky = type === 'orc' || type === 'orcKing' || type === 'iceGolem' || type === 'knight' || type === 'demonKing';
    const isCaster = type === 'mage' || type === 'wraith' || type === 'iceMonarch';
    const torsoW = isBulky ? 0.92 : 0.68;
    const torsoH = isBulky ? 1.05 : 0.92;

    if (isCaster) {
        addPart(body, GEO.cone, bodyMat, { pos: [0, 0.95, 0], scale: [1.1, 1.75, 1.0] });
        addPart(body, GEO.box, accentMat, { pos: [0, 0.95, 0.38], scale: [0.12, 1.15, 0.08], castShadow: false });
    } else {
        rig.leftLeg = new THREE.Group();
        rig.leftLeg.position.set(-0.2, 0.76, 0);
        addPart(rig.leftLeg, GEO.box, trimMat, { pos: [0, -0.36, 0], scale: [0.24, 0.76, 0.26] });
        body.add(rig.leftLeg);

        rig.rightLeg = new THREE.Group();
        rig.rightLeg.position.set(0.2, 0.76, 0);
        addPart(rig.rightLeg, GEO.box, trimMat, { pos: [0, -0.36, 0], scale: [0.24, 0.76, 0.26] });
        body.add(rig.rightLeg);

        addPart(body, GEO.box, bodyMat, { pos: [0, 1.24, 0], scale: [torsoW, torsoH, 0.48] });
        addPart(body, GEO.box, accentMat, { pos: [0, 1.28, 0.25], scale: [torsoW * 0.42, 0.12, 0.06], castShadow: false });
    }

    // Head & distinct headgear / horns / crown
    const headY = isCaster ? 1.92 : 1.94;
    addPart(body, type === 'ant' ? GEO.octa : GEO.box, bodyMat, { pos: [0, headY, 0.02], scale: [0.5, 0.5, 0.5] });
    // Glowing eyes
    addPart(body, GEO.box, whiteMat, { pos: [-0.11, headY + 0.02, 0.28], scale: [0.12, 0.07, 0.05], castShadow: false });
    addPart(body, GEO.box, whiteMat, { pos: [0.11, headY + 0.02, 0.28], scale: [0.12, 0.07, 0.05], castShadow: false });

    if (type === 'mage') {
        addPart(body, GEO.cone, trimMat, { pos: [0, headY + 0.46, 0], scale: [0.85, 0.7, 0.85] });
    } else if (type === 'knight' || (isShadow && type === 'knight')) {
        addPart(body, GEO.cone, accentMat, { pos: [0, headY + 0.42, -0.18], scale: [0.22, 0.72, 0.45], rot: [-0.55, 0, 0] });
    } else if (type === 'demonKing' || type === 'orc' || type === 'orcKing') {
        addPart(body, GEO.cone, accentMat, { pos: [-0.26, headY + 0.34, 0], scale: [0.18, 0.58, 0.18], rot: [0, 0, 0.42] });
        addPart(body, GEO.cone, accentMat, { pos: [0.26, headY + 0.34, 0], scale: [0.18, 0.58, 0.18], rot: [0, 0, -0.42] });
    } else if (type === 'iceMonarch') {
        [-0.18, 0, 0.18].forEach((x, idx) => {
            addPart(body, GEO.coneSharp, accentMat, { pos: [x, headY + 0.42 + (idx === 1 ? 0.14 : 0), 0], scale: [0.14, 0.48, 0.14] });
        });
    } else if (type === 'ant') {
        addPart(body, GEO.cone, accentMat, { pos: [-0.18, headY + 0.36, 0.16], scale: [0.12, 0.5, 0.12], rot: [0.4, 0, 0.3] });
        addPart(body, GEO.cone, accentMat, { pos: [0.18, headY + 0.36, 0.16], scale: [0.12, 0.5, 0.12], rot: [0.4, 0, -0.3] });
        rig.leftWing = addPart(body, GEO.box, accentMat, { pos: [-0.58, 1.55, -0.35], scale: [0.95, 0.08, 0.42], rot: [0.2, 0.45, 0.25], castShadow: false });
        rig.rightWing = addPart(body, GEO.box, accentMat, { pos: [0.58, 1.55, -0.35], scale: [0.95, 0.08, 0.42], rot: [0.2, -0.45, -0.25], castShadow: false });
    }

    // Flowing shadow/hunter cloak
    if (type === 'hunter' || isShadow || isBoss) {
        rig.cloak = new THREE.Group();
        rig.cloak.position.set(0, 1.62, -0.26);
        addPart(rig.cloak, GEO.box, bodyMat, { pos: [0, -0.58, -0.06], scale: [torsoW * 0.95, 1.18, 0.1], rot: [0.18, 0, 0] });
        addPart(rig.cloak, GEO.box, accentMat, { pos: [0, -1.16, -0.16], scale: [torsoW * 0.95, 0.07, 0.11], castShadow: false });
        body.add(rig.cloak);
    }

    // Arms & Archetype Weapons
    rig.leftArm = new THREE.Group();
    rig.leftArm.position.set(-(torsoW / 2 + 0.15), 1.56, 0);
    addPart(rig.leftArm, GEO.box, trimMat, { pos: [0, -0.3, 0], scale: [0.22, 0.65, 0.22] });
    body.add(rig.leftArm);

    rig.rightArm = new THREE.Group();
    rig.rightArm.position.set(torsoW / 2 + 0.15, 1.56, 0);
    addPart(rig.rightArm, GEO.box, trimMat, { pos: [0, -0.3, 0], scale: [0.22, 0.65, 0.22] });
    body.add(rig.rightArm);

    if (type === 'hunter') {
        const weapon = hero?.weapon || 'daggers';
        const rank = hero?.rank || 'B';

        // Prestige 3D rank flair: S shoulder spikes, SS floating crown halo, SSS energy wings + double ring.
        if (rank === 'S' || rank === 'SS' || rank === 'SSS') {
            addPart(body, GEO.cone, accentMat, { pos: [-0.52, 1.72, 0], scale: [0.22, 0.34, 0.22], rot: [0, 0, 0.45], castShadow: false });
            addPart(body, GEO.cone, accentMat, { pos: [0.52, 1.72, 0], scale: [0.22, 0.34, 0.22], rot: [0, 0, -0.45], castShadow: false });
        }
        if (rank === 'SS' || rank === 'SSS') {
            addPart(body, GEO.torus, accentMat, { pos: [0, 2.38, -0.05], scale: [0.72, 0.72, 0.72], rot: [Math.PI / 2, 0, 0], castShadow: false });
        }
        if (rank === 'SSS') {
            addPart(root, GEO.ring, auraMat, { pos: [0, 0.08, 0], scale: [1.45, 1.45, 1], rot: [-Math.PI / 2, 0, 0], castShadow: false });
            rig.leftWing = new THREE.Group();
            rig.leftWing.position.set(-0.34, 1.55, -0.26);
            addPart(rig.leftWing, GEO.box, accentMat, { pos: [-0.72, 0.25, -0.1], scale: [1.35, 0.14, 0.42], rot: [0.18, 0.35, 0.28], castShadow: false });
            addPart(rig.leftWing, GEO.box, whiteMat, { pos: [-0.85, 0.02, -0.14], scale: [1.0, 0.08, 0.24], rot: [0.12, 0.35, 0.1], castShadow: false });
            body.add(rig.leftWing);

            rig.rightWing = new THREE.Group();
            rig.rightWing.position.set(0.34, 1.55, -0.26);
            addPart(rig.rightWing, GEO.box, accentMat, { pos: [0.72, 0.25, -0.1], scale: [1.35, 0.14, 0.42], rot: [0.18, -0.35, -0.28], castShadow: false });
            addPart(rig.rightWing, GEO.box, whiteMat, { pos: [0.85, 0.02, -0.14], scale: [1.0, 0.08, 0.24], rot: [0.12, -0.35, -0.1], castShadow: false });
            body.add(rig.rightWing);
        }

        if (weapon === 'greatsword') {
            addPart(rig.rightArm, GEO.box, whiteMat, { pos: [0, -0.52, 0.82], scale: [0.14, 0.2, 1.65], castShadow: false });
            addPart(rig.rightArm, GEO.box, accentMat, { pos: [0, -0.52, 0.86], scale: [0.24, 0.24, 1.38], castShadow: false });
            addPart(rig.rightArm, GEO.box, trimMat, { pos: [0, -0.52, 0.12], scale: [0.46, 0.14, 0.14], castShadow: false });
        } else if (weapon === 'staff') {
            addPart(rig.rightArm, GEO.cyl, trimMat, { pos: [0, -0.05, 0.38], scale: [0.11, 2.0, 0.11] });
            addPart(rig.rightArm, GEO.octa, accentMat, { pos: [0, 1.05, 0.38], scale: [0.38, 0.38, 0.38], castShadow: false });
            addPart(rig.rightArm, GEO.torus, whiteMat, { pos: [0, 1.05, 0.38], scale: [0.55, 0.55, 0.55], castShadow: false });
        } else if (weapon === 'bow') {
            addPart(rig.rightArm, GEO.torus, accentMat, { pos: [0, -0.35, 0.48], scale: [0.95, 1.25, 0.65], rot: [0, Math.PI / 2, 0], castShadow: false });
            addPart(rig.rightArm, GEO.box, whiteMat, { pos: [0, -0.35, 0.72], scale: [0.06, 0.06, 0.95], castShadow: false });
        } else {
            // Dual Daggers
            addPart(rig.rightArm, GEO.box, whiteMat, { pos: [0, -0.55, 0.48], scale: [0.08, 0.12, 0.95], castShadow: false });
            addPart(rig.rightArm, GEO.box, accentMat, { pos: [0, -0.55, 0.52], scale: [0.14, 0.16, 0.78], castShadow: false });
            addPart(rig.leftArm, GEO.box, whiteMat, { pos: [0, -0.55, 0.42], scale: [0.08, 0.12, 0.85], castShadow: false });
            addPart(rig.leftArm, GEO.box, accentMat, { pos: [0, -0.55, 0.46], scale: [0.14, 0.16, 0.7], castShadow: false });
        }

        // 3D Attack Slash Ribbon attached to Hero
        rig.slashMat = new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        rig.slashMesh = new THREE.Mesh(GEO.slashArc, rig.slashMat);
        rig.slashMesh.rotation.x = -Math.PI / 2;
        rig.slashMesh.rotation.z = -Math.PI / 2;
        rig.slashMesh.position.y = 1.25;
        rig.baseSlashScale = weapon === 'greatsword' ? 1.3 : 1;
        if (rig.baseSlashScale !== 1) rig.slashMesh.scale.setScalar(rig.baseSlashScale);
        root.add(rig.slashMesh);
    } else if (type === 'archer') {
        addPart(rig.rightArm, GEO.torus, accentMat, { pos: [0, -0.35, 0.42], scale: [0.85, 1.15, 0.6], rot: [0, Math.PI / 2, 0], castShadow: false });
    } else if (isCaster) {
        addPart(rig.rightArm, GEO.cyl, trimMat, { pos: [0, -0.1, 0.36], scale: [0.1, 1.8, 0.1] });
        addPart(rig.rightArm, GEO.octa, accentMat, { pos: [0, 0.9, 0.36], scale: [0.32, 0.32, 0.32], castShadow: false });
    } else if (type !== 'iceGolem') {
        const bladeLen = isBoss ? 1.55 : isBulky ? 1.25 : 0.95;
        addPart(rig.rightArm, GEO.box, whiteMat, { pos: [0, -0.5, bladeLen * 0.45], scale: [0.1, 0.14, bladeLen], castShadow: false });
        addPart(rig.rightArm, GEO.box, accentMat, { pos: [0, -0.5, bladeLen * 0.48], scale: [0.16, 0.18, bladeLen * 0.8], castShadow: false });
    }

    return rig;
}

export function animateCharacterRig(rig, {
    x,
    y,
    angle,
    animPhase = 0,
    moving = false,
    moveRatio = null,
    dashing = false,
    comboStep = 0,
    turnTilt = 0,
    attacking = false,
    stealth = false,
    hitFlash = false,
    swordArc = 0
}) {
    rig.root.position.set(toWorldX(x), 0, toWorldZ(y));
    rig.root.rotation.y = angleToYaw(angle);

    const speedFactor = moveRatio !== null ? moveRatio : (moving ? 1 : 0);
    const stride = speedFactor > 0.05
        ? Math.sin(animPhase * 0.95) * 0.78 * speedFactor
        : Math.sin(animPhase * 0.18) * 0.07;
    const isHover = rig.type === 'wraith' || rig.type === 'mage' || rig.type === 'wyvern';

    if (rig.type === 'slime') {
        const bounce = Math.abs(Math.sin(animPhase * 0.45));
        rig.bodyGroup.position.y = bounce * 0.32;
        rig.bodyGroup.scale.set(1 + (1 - bounce) * 0.16, 0.86 + bounce * 0.26, 1 + (1 - bounce) * 0.16);
    } else if (isHover) {
        rig.bodyGroup.position.y = 0.25 + Math.sin(animPhase * 0.35) * 0.2;
    } else {
        rig.bodyGroup.position.y = speedFactor > 0.05
            ? Math.abs(Math.sin(animPhase * 0.95)) * 0.16 * speedFactor
            : Math.sin(animPhase * 0.22) * 0.025;
    }

    // Dynamic body lean: forward pitch when running/dashing, twist on alternating combo slashes, subtle bank on turns.
    const slashDir = comboStep === 1 ? -1 : 1;
    rig.bodyGroup.rotation.x = dashing ? 0.38 : attacking ? 0.16 : speedFactor * 0.18;
    rig.bodyGroup.rotation.y = attacking ? Math.sin(Math.min(1, swordArc) * Math.PI) * 0.55 * slashDir : 0;
    rig.bodyGroup.rotation.z = dashing ? 0 : Math.max(-0.22, Math.min(0.22, -turnTilt * 1.4));

    if (rig.leftLeg && rig.rightLeg) {
        rig.leftLeg.rotation.x = dashing ? 0.75 : stride;
        rig.rightLeg.rotation.x = dashing ? -0.55 : -stride;
    }
    if (rig.leftArm && rig.rightArm) {
        if (dashing) {
            rig.rightArm.rotation.x = 0.85;
            rig.leftArm.rotation.x = 0.85;
        } else if (attacking) {
            rig.rightArm.rotation.x = comboStep === 1 ? -0.8 : -1.45;
            rig.leftArm.rotation.x = rig.type === 'hunter' ? (comboStep === 1 ? -1.45 : -0.85) : 0.45;
        } else {
            rig.rightArm.rotation.x = -stride * 0.85;
            rig.leftArm.rotation.x = stride * 0.85;
        }
    }
    if (rig.leftWing && rig.rightWing) {
        const flap = Math.sin(animPhase * (dashing ? 1.5 : 0.8)) * (dashing ? 0.65 : 0.45);
        rig.leftWing.rotation.z = flap;
        rig.rightWing.rotation.z = -flap;
    }
    if (rig.cloak) {
        rig.cloak.rotation.x = (dashing ? 0.72 : speedFactor * 0.42 + 0.1) + Math.sin(animPhase * 0.55) * 0.12;
    }
    if (rig.auraRing) {
        rig.auraRing.rotation.z += dashing ? 0.09 : 0.022;
    }

    if (rig.slashMesh && rig.slashMat) {
        if (swordArc > 0) {
            rig.slashMesh.visible = true;
            rig.slashMat.opacity = Math.min(0.9, swordArc * 0.95);
            rig.slashMat.color.setHex(stealth ? 0xc084fc : (comboStep === 2 ? 0xfbbf24 : rig.defaultAccentHex));
            const sweep = (1 - swordArc) * 1.15 - 0.55;
            rig.slashMesh.rotation.z = -Math.PI / 2 + sweep * slashDir;
            const finisherBoost = comboStep === 2 ? 1.32 : 1.0;
            rig.slashMesh.scale.setScalar(finisherBoost * (rig.baseSlashScale || 1));
        } else {
            rig.slashMesh.visible = false;
        }
    }

    // Hit flash & stealth visual overrides
    if (hitFlash) {
        rig.bodyMat.emissive.setHex(0xffffff);
        rig.bodyMat.emissiveIntensity = 1.6;
    } else if (stealth) {
        rig.bodyMat.emissive.setHex(0x9333ea);
        rig.bodyMat.emissiveIntensity = 0.8;
    } else {
        rig.bodyMat.emissive.setHex(rig.defaultBodyEmissive);
        rig.bodyMat.emissiveIntensity = rig.defaultBodyEmissiveIntensity;
    }

    if (rig.type === 'hunter') {
        const targetOpacity = stealth ? 0.42 : 1;
        if (rig.bodyMat.opacity !== targetOpacity) {
            rig.bodyMat.transparent = stealth;
            rig.bodyMat.opacity = targetOpacity;
            rig.trimMat.transparent = stealth;
            rig.trimMat.opacity = targetOpacity;
            rig.accentMat.color.setHex(stealth ? 0xc084fc : rig.defaultAccentHex);
            rig.auraMat.color.setHex(stealth ? 0xa855f7 : rig.defaultAccentHex);
        }
    }
}
