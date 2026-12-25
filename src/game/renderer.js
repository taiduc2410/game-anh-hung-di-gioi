const BIOME_PALETTES = {
    forest: { grass: ['#397b3c', '#438444', '#347438'], path: ['#9a8057', '#b39a6d', '#8b744f'], stone: '#c1a77a' },
    plains: { grass: ['#788344', '#858b49', '#68783e'], path: ['#a18a60', '#b49b6d', '#90784f'], stone: '#c4a873' },
    ice: { grass: ['#39717a', '#43818a', '#32656f'], path: ['#829da0', '#9db7b8', '#6f8b90'], stone: '#c5dadd' },
    volcanic: { grass: ['#453b37', '#55423a', '#382f35'], path: ['#8d5541', '#a76549', '#68423a'], stone: '#d97745' },
    cave: { grass: ['#393747', '#454154', '#302e3a'], path: ['#777184', '#92889c', '#605b70'], stone: '#b8a9c9' },
    swamp: { grass: ['#41583d', '#4b6243', '#354a39'], path: ['#76694a', '#90805a', '#5e5d42'], stone: '#b2a36e' },
    desert: { grass: ['#9b7545', '#aa844d', '#89653e'], path: ['#c5a267', '#d2b57a', '#ae895a'], stone: '#ead39b' }
};

const terrainCache = { key: null, canvas: null };

function buildTerrainCanvas(worldWidth, worldHeight, currentBiome) {
    const offscreen = document.createElement('canvas');
    offscreen.width = worldWidth;
    offscreen.height = worldHeight;
    const ctx = offscreen.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const palette = BIOME_PALETTES[currentBiome] || BIOME_PALETTES.forest;
    const tileSize = 32;
    const endColumn = Math.ceil(worldWidth / tileSize);
    const endRow = Math.ceil(worldHeight / tileSize);
    const pathPoints = [
        [0.14, 0.22], [0.27, 0.19], [0.34, 0.31], [0.48, 0.36],
        [0.58, 0.48], [0.71, 0.52], [0.77, 0.68], [0.88, 0.86]
    ].map(([x, y]) => ({ x: x * worldWidth, y: y * worldHeight }));

    const distanceToSegment = (point, start, end) => {
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const lengthSquared = dx * dx + dy * dy;
        const projection = lengthSquared
            ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared))
            : 0;
        return Math.hypot(point.x - (start.x + projection * dx), point.y - (start.y + projection * dy));
    };
    const distanceToPath = point => {
        let minimum = Infinity;
        for (let index = 0; index < pathPoints.length - 1; index++) {
            minimum = Math.min(minimum, distanceToSegment(point, pathPoints[index], pathPoints[index + 1]));
        }
        return minimum;
    };
    const tileHash = (column, row) => {
        const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453;
        return Math.floor((value - Math.floor(value)) * 4294967295) >>> 0;
    };

    ctx.fillStyle = palette.grass[0];
    ctx.fillRect(0, 0, worldWidth, worldHeight);

    for (let row = 0; row < endRow; row++) {
        for (let column = 0; column < endColumn; column++) {
            const seed = tileHash(column, row);
            const tileX = column * tileSize;
            const tileY = row * tileSize;

            const patchX = tileX + 3 + ((seed >>> 5) % 14);
            const patchY = tileY + 3 + ((seed >>> 9) % 14);
            ctx.fillStyle = palette.grass[(seed >>> 4) % palette.grass.length];
            ctx.fillRect(patchX, patchY, 10 + ((seed >>> 14) % 13), 6 + ((seed >>> 18) % 9));

            if ((seed >>> 23) % 13 < 6) {
                const grassX = tileX + 5 + ((seed >>> 7) % 18);
                const grassY = tileY + 5 + ((seed >>> 12) % 18);
                ctx.fillStyle = currentBiome === 'ice' ? '#a5f3fc' : ((seed >>> 16) % 4 === 0 ? '#d9f99d' : '#225b32');
                ctx.fillRect(grassX, grassY, 3, 6);
                ctx.fillRect(grassX - 3, grassY + 2, 3, 4);
                ctx.fillRect(grassX + 3, grassY + 1, 3, 5);
            }
        }
    }

    ctx.beginPath();
    pathPoints.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
    });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = palette.path[0];
    ctx.lineWidth = 202;
    ctx.stroke();
    ctx.strokeStyle = palette.path[1];
    ctx.lineWidth = 184;
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    for (let row = 0; row < endRow; row++) {
        for (let column = 0; column < endColumn; column++) {
            const seed = tileHash(column, row);
            const tileX = column * tileSize;
            const tileY = row * tileSize;
            const center = { x: tileX + tileSize / 2, y: tileY + tileSize / 2 };
            if (distanceToPath(center) >= 78 + (seed % 18)) continue;

            const stoneX = tileX + 3 + ((seed >>> 5) % 5);
            const stoneY = tileY + 4 + ((seed >>> 9) % 5);
            const stoneWidth = 12 + ((seed >>> 13) % 8);
            const stoneHeight = 9 + ((seed >>> 17) % 7);
            ctx.fillStyle = 'rgba(70, 52, 36, 0.36)';
            ctx.fillRect(stoneX + 1, stoneY + stoneHeight - 2, stoneWidth, 4);
            ctx.fillStyle = palette.stone;
            ctx.fillRect(stoneX + 2, stoneY, stoneWidth - 4, stoneHeight);
            ctx.fillRect(stoneX, stoneY + 2, stoneWidth, stoneHeight - 4);
            ctx.fillStyle = palette.path[1];
            ctx.fillRect(stoneX + 3, stoneY + 2, stoneWidth - 7, 2);

            if ((seed >>> 23) % 3 === 0) {
                const secondX = tileX + 17 + ((seed >>> 25) % 5);
                const secondY = tileY + 17 + ((seed >>> 28) % 5);
                ctx.fillStyle = palette.stone;
                ctx.fillRect(secondX + 2, secondY, 10, 7);
                ctx.fillRect(secondX, secondY + 2, 14, 3);
            }
        }
    }

    ctx.strokeStyle = 'rgba(71, 85, 105, 0.95)';
    ctx.lineWidth = 32;
    ctx.strokeRect(16, 16, worldWidth - 32, worldHeight - 32);
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, worldWidth - 64, worldHeight - 64);

    return offscreen;
}

export function drawDungeonMap({ ctx, worldWidth, worldHeight, canvas, cameraX, cameraY, currentBiome, dungeonObstacles, resourceNodes = [] }) {
    const cacheKey = `${worldWidth}x${worldHeight}:${currentBiome}`;
    if (terrainCache.key !== cacheKey) {
        terrainCache.canvas = buildTerrainCanvas(worldWidth, worldHeight, currentBiome);
        terrainCache.key = cacheKey;
    }

    const sx = Math.max(0, Math.floor(cameraX));
    const sy = Math.max(0, Math.floor(cameraY));
    const ex = Math.min(worldWidth, Math.ceil(cameraX + canvas.width));
    const ey = Math.min(worldHeight, Math.ceil(cameraY + canvas.height));
    const sw = ex - sx;
    const sh = ey - sy;
    if (sw > 0 && sh > 0) {
        ctx.drawImage(terrainCache.canvas, sx, sy, sw, sh, sx, sy, sw, sh);
    }

    dungeonObstacles.forEach(obstacle => {
        if (obstacle.x + obstacle.width < cameraX - 80 || obstacle.x > cameraX + canvas.width + 80
            || obstacle.y + obstacle.height < cameraY - 80 || obstacle.y > cameraY + canvas.height + 80) return;
        ctx.save();
        ctx.translate(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2);
        if (obstacle.kind === 'tree' || obstacle.kind === 'swampTree') {
            const crown = Math.round(obstacle.width * 0.38 / 8) * 8;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
            ctx.fillRect(-crown, crown / 2, crown * 2 + 12, 12);
            ctx.fillStyle = '#24180f';
            ctx.fillRect(-8, -2, 16, obstacle.height * 0.58);
            ctx.fillStyle = obstacle.kind === 'swampTree' ? '#182c25' : '#0b261d';
            ctx.fillRect(-crown - 8, -crown / 2, crown * 2 + 16, crown + 16);
            ctx.fillStyle = obstacle.kind === 'swampTree' ? '#36533c' : '#14532d';
            ctx.fillRect(-crown, -crown, crown * 2, crown * 2);
            ctx.fillStyle = obstacle.kind === 'swampTree' ? '#476b47' : '#166534';
            ctx.fillRect(-crown + 8, -crown - 8, crown * 2 - 16, 12);
            ctx.fillStyle = obstacle.kind === 'swampTree' ? '#84a85b' : '#22c55e';
            ctx.fillRect(-crown + 8, -crown + 8, 8, 8);
            ctx.fillRect(crown - 16, 4, 8, 8);
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(-crown + 20, -crown + 16, 8, 8);
            ctx.fillRect(crown - 28, -crown + 32, 8, 8);
            ctx.fillStyle = '#15803d';
            ctx.fillRect(-crown - 8, -crown / 2, 10, crown);
            ctx.fillRect(crown - 2, -crown / 2, 10, crown - 8);
        } else if (obstacle.kind === 'crystal') {
            ctx.fillStyle = '#3b1f2d';
            ctx.fillRect(-12, -10, 24, 24);
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(-6, -18, 12, 28);
            ctx.fillRect(-16, -7, 9, 16);
            ctx.fillRect(7, -5, 10, 17);
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(-2, -14, 4, 8);
        } else if (obstacle.kind === 'dune') {
            ctx.fillStyle = '#d6ad65';
            ctx.fillRect(-28, -10, 56, 20);
            ctx.fillRect(-18, -18, 36, 8);
            ctx.fillStyle = '#f2d08a';
            ctx.fillRect(-14, -15, 22, 4);
        } else if (obstacle.kind === 'ruin') {
            ctx.fillStyle = '#383344';
            ctx.fillRect(-24, -20, 48, 40);
            ctx.fillStyle = '#8c8295';
            ctx.fillRect(-20, -16, 40, 6);
            ctx.fillRect(-16, -10, 7, 23);
            ctx.fillRect(9, -10, 7, 23);
            ctx.fillRect(-22, 13, 44, 6);
        } else {
            ctx.fillStyle = obstacle.kind === 'ice' ? '#274859' : '#282a23';
            const halfWidth = Math.round(obstacle.width / 2 / 8) * 8;
            const halfHeight = Math.round(obstacle.height / 2 / 8) * 8;
            ctx.fillRect(-halfWidth + 8, -halfHeight, halfWidth * 2 - 16, halfHeight * 2);
            ctx.fillRect(-halfWidth, -halfHeight + 8, halfWidth * 2, halfHeight * 2 - 16);
            ctx.fillStyle = obstacle.kind === 'ice' ? '#7dd3fc' : obstacle.kind === 'obsidian' ? '#fb7185' : '#64748b';
            ctx.fillRect(-halfWidth + 12, -halfHeight + 8, 8, 8);
        }
        ctx.restore();
    });

    resourceNodes.forEach(node => {
        if (node.amount <= 0 || node.x < cameraX - 40 || node.x > cameraX + canvas.width + 40
            || node.y < cameraY - 40 || node.y > cameraY + canvas.height + 40) return;
        ctx.save();
        ctx.translate(Math.round(node.x), Math.round(node.y));
        ctx.globalAlpha = 0.78 + Math.sin(node.pulse) * 0.16;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
        ctx.fillRect(-14, 9, 28, 7);
        ctx.fillStyle = node.color;
        if (node.type === 'herb') {
            ctx.fillRect(-3, -8, 6, 18);
            ctx.fillRect(-10, -4, 8, 5);
            ctx.fillRect(2, -7, 8, 5);
            ctx.fillRect(-8, -11, 6, 5);
        } else if (node.type === 'ember') {
            ctx.fillRect(-10, -5, 20, 13);
            ctx.fillRect(-5, -11, 10, 7);
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(-2, -5, 4, 6);
        } else if (node.type === 'iceShard' || node.type === 'manaCrystal') {
            ctx.fillRect(-4, -15, 8, 23);
            ctx.fillRect(-9, -8, 7, 14);
            ctx.fillRect(3, -10, 7, 16);
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.fillRect(-1, -12, 2, 8);
        } else if (node.type === 'relic') {
            ctx.fillRect(-10, -10, 20, 20);
            ctx.fillStyle = '#422006';
            ctx.fillRect(-4, -4, 8, 8);
            ctx.fillStyle = '#fff7ed';
            ctx.fillRect(-2, -2, 4, 4);
        } else {
            ctx.fillRect(-12, -7, 24, 15);
            ctx.fillRect(-7, -12, 15, 6);
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(-7, -5, 5, 3);
        }
        ctx.strokeStyle = node.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(-14, -16, 28, 28);
        ctx.restore();
    });
}
