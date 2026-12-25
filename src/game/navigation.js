export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 2000;
export const NAV_CELL_SIZE = 36;

export function computeFrameStep(lastTimestamp, currentTimestamp) {
    if (!lastTimestamp || currentTimestamp <= lastTimestamp) return 1;
    const dtSeconds = Math.min(0.05, (currentTimestamp - lastTimestamp) / 1000);
    return dtSeconds * 60;
}

export function lerpAngle(current, target, alpha) {
    const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
    const clampedAlpha = Math.max(0, Math.min(1, alpha));
    const delta = diff * clampedAlpha;
    return {
        angle: Math.atan2(Math.sin(current + delta), Math.cos(current + delta)),
        delta
    };
}

export function overlapsDungeonObstacle(x, y, radius, obstacles) {
    for (let i = 0; i < obstacles.length; i++) {
        const obstacle = obstacles[i];
        const closestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
        const closestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
        const dx = x - closestX;
        const dy = y - closestY;
        if (dx * dx + dy * dy < radius * radius) return true;
    }
    return false;
}

// Axis-separated sliding with substepping so fast dashes cannot tunnel through obstacles.
export function moveEntity(entity, dx, dy, worldWidth, worldHeight, obstacles) {
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return;
    const steps = Math.max(1, Math.ceil(distance / 14));
    const stepX = dx / steps;
    const stepY = dy / steps;

    for (let i = 0; i < steps; i++) {
        const nextX = Math.max(48, Math.min(worldWidth - 48, entity.x + stepX));
        if (!overlapsDungeonObstacle(nextX, entity.y, entity.radius, obstacles)) {
            entity.x = nextX;
        }
        const nextY = Math.max(48, Math.min(worldHeight - 48, entity.y + stepY));
        if (!overlapsDungeonObstacle(entity.x, nextY, entity.radius, obstacles)) {
            entity.y = nextY;
        }
    }
}

export function isInAttackArc(attackerX, attackerY, attackAngle, targetX, targetY, targetRadius, hitRadius, halfArc = 1.3) {
    const dist = Math.hypot(targetX - attackerX, targetY - attackerY);
    if (dist >= hitRadius + targetRadius) return false;
    if (dist < targetRadius + 12) return true;
    const targetAngle = Math.atan2(targetY - attackerY, targetX - attackerX);
    const angleDiff = Math.abs(Math.atan2(Math.sin(targetAngle - attackAngle), Math.cos(targetAngle - attackAngle)));
    return angleDiff < halfArc;
}

export function segmentBlocked(x1, y1, x2, y2, radius, obstacles) {
    const distance = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.ceil(distance / 18);
    for (let step = 1; step < steps; step++) {
        const progress = step / steps;
        if (overlapsDungeonObstacle(x1 + (x2 - x1) * progress, y1 + (y2 - y1) * progress, radius, obstacles)) {
            return true;
        }
    }
    return false;
}

export function buildClearanceGrid(worldWidth, worldHeight, obstacles, cellSize = NAV_CELL_SIZE) {
    const columns = Math.ceil(worldWidth / cellSize);
    const rows = Math.ceil(worldHeight / cellSize);
    const clearance = new Float32Array(columns * rows);

    for (let row = 0; row < rows; row++) {
        const cy = Math.min(worldHeight - 1, (row + 0.5) * cellSize);
        for (let column = 0; column < columns; column++) {
            const cx = Math.min(worldWidth - 1, (column + 0.5) * cellSize);
            let minDistSq = Infinity;
            for (let i = 0; i < obstacles.length; i++) {
                const obstacle = obstacles[i];
                const closestX = Math.max(obstacle.x, Math.min(cx, obstacle.x + obstacle.width));
                const closestY = Math.max(obstacle.y, Math.min(cy, obstacle.y + obstacle.height));
                const dx = cx - closestX;
                const dy = cy - closestY;
                const distSq = dx * dx + dy * dy;
                if (distSq < minDistSq) minDistSq = distSq;
            }
            clearance[row * columns + column] = Math.sqrt(minDistSq);
        }
    }

    return { cellSize, columns, rows, clearance };
}

const DIRECTIONS = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]
];

export function findNavigationWaypoint(entity, targetX, targetY, worldWidth, worldHeight, obstacles, navGrid) {
    const minClearance = entity.radius + 3;
    if (!segmentBlocked(entity.x, entity.y, targetX, targetY, minClearance, obstacles)) {
        return { x: targetX, y: targetY };
    }

    const grid = navGrid || buildClearanceGrid(worldWidth, worldHeight, obstacles);
    const { cellSize, columns, rows, clearance } = grid;
    const total = columns * rows;

    const toCol = x => Math.max(0, Math.min(columns - 1, Math.floor(x / cellSize)));
    const toRow = y => Math.max(0, Math.min(rows - 1, Math.floor(y / cellSize)));
    const startCol = toCol(entity.x);
    const startRow = toRow(entity.y);
    const goalCol = toCol(targetX);
    const goalRow = toRow(targetY);
    const startKey = startRow * columns + startCol;

    const heuristic = (col, row) => {
        const dx = Math.abs(col - goalCol);
        const dy = Math.abs(row - goalRow);
        return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy);
    };

    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const parent = new Int32Array(total);
    parent.fill(-1);
    const closed = new Uint8Array(total);

    const heapKeys = [];
    const heapScores = [];
    const pushHeap = (key, fScore) => {
        let index = heapKeys.length;
        heapKeys.push(key);
        heapScores.push(fScore);
        while (index > 0) {
            const parentIdx = (index - 1) >> 1;
            if (heapScores[parentIdx] <= heapScores[index]) break;
            [heapKeys[parentIdx], heapKeys[index]] = [heapKeys[index], heapKeys[parentIdx]];
            [heapScores[parentIdx], heapScores[index]] = [heapScores[index], heapScores[parentIdx]];
            index = parentIdx;
        }
    };
    const popHeap = () => {
        const top = heapKeys[0];
        const lastKey = heapKeys.pop();
        const lastScore = heapScores.pop();
        if (heapKeys.length > 0) {
            heapKeys[0] = lastKey;
            heapScores[0] = lastScore;
            let index = 0;
            const length = heapKeys.length;
            while (true) {
                const left = (index << 1) + 1;
                const right = left + 1;
                let smallest = index;
                if (left < length && heapScores[left] < heapScores[smallest]) smallest = left;
                if (right < length && heapScores[right] < heapScores[smallest]) smallest = right;
                if (smallest === index) break;
                [heapKeys[smallest], heapKeys[index]] = [heapKeys[index], heapKeys[smallest]];
                [heapScores[smallest], heapScores[index]] = [heapScores[index], heapScores[smallest]];
                index = smallest;
            }
        }
        return top;
    };

    gScore[startKey] = 0;
    pushHeap(startKey, heuristic(startCol, startRow));

    let reached = -1;
    let bestKey = startKey;
    let bestH = heuristic(startCol, startRow);
    let expanded = 0;
    const maxExpanded = 1200;

    while (heapKeys.length > 0 && expanded < maxExpanded) {
        const currentKey = popHeap();
        if (closed[currentKey]) continue;
        closed[currentKey] = 1;
        expanded++;

        const col = currentKey % columns;
        const row = (currentKey - col) / columns;

        if (Math.abs(col - goalCol) <= 1 && Math.abs(row - goalRow) <= 1) {
            reached = currentKey;
            break;
        }

        const currentH = heuristic(col, row);
        if (currentH < bestH) {
            bestH = currentH;
            bestKey = currentKey;
        }

        const currentG = gScore[currentKey];
        for (let i = 0; i < DIRECTIONS.length; i++) {
            const [dx, dy, cost] = DIRECTIONS[i];
            const nextCol = col + dx;
            const nextRow = row + dy;
            if (nextCol < 0 || nextRow < 0 || nextCol >= columns || nextRow >= rows) continue;
            const nextKey = nextRow * columns + nextCol;
            if (closed[nextKey]) continue;
            if (clearance[nextKey] < minClearance) continue;
            if (dx !== 0 && dy !== 0) {
                if (clearance[row * columns + nextCol] < minClearance
                    || clearance[nextRow * columns + col] < minClearance) continue;
            }

            const tentativeG = currentG + cost;
            if (tentativeG < gScore[nextKey]) {
                gScore[nextKey] = tentativeG;
                parent[nextKey] = currentKey;
                pushHeap(nextKey, tentativeG + heuristic(nextCol, nextRow));
            }
        }
    }

    let waypointKey = reached >= 0 ? reached : bestKey;
    if (waypointKey === startKey) return { x: entity.x, y: entity.y };
    while (parent[waypointKey] !== startKey && parent[waypointKey] !== -1) {
        waypointKey = parent[waypointKey];
    }

    const col = waypointKey % columns;
    const row = (waypointKey - col) / columns;
    return {
        x: Math.max(48, Math.min(worldWidth - 48, (col + 0.5) * cellSize)),
        y: Math.max(48, Math.min(worldHeight - 48, (row + 0.5) * cellSize))
    };
}

export function findOpenPoint(x, y, radius, worldWidth, worldHeight, obstacles, maxDistance = 500) {
    for (let attempt = 0; attempt < 64; attempt++) {
        const angle = attempt * 2.399;
        const distance = Math.min(maxDistance, attempt * 8);
        const candidateX = Math.max(48, Math.min(worldWidth - 48, x + Math.cos(angle) * distance));
        const candidateY = Math.max(48, Math.min(worldHeight - 48, y + Math.sin(angle) * distance));
        if (!overlapsDungeonObstacle(candidateX, candidateY, radius, obstacles)) {
            return { x: candidateX, y: candidateY };
        }
    }
    return {
        x: Math.max(48, Math.min(worldWidth - 48, x)),
        y: Math.max(48, Math.min(worldHeight - 48, y))
    };
}
