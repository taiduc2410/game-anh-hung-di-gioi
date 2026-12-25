const palette = {
    ink: '#070914',
    shade: '#141727',
    cyan: '#35e8ff',
    violet: '#c35aff',
    white: '#eafcff'
};

export function drawShadowStickFigure(ctx, {
    x = 0,
    y = 0,
    size = 1,
    angle = 0,
    accent = palette.cyan,
    type = 'hunter',
    frame = 0,
    attacking = false,
    stealth = false,
    boss = false,
    hitFlash = false
} = {}) {
    const stride = Math.sin(frame * 0.22) * (attacking ? 0.25 : 0.8);
    const pulse = 0.55 + (Math.sin(frame * 0.12) + 1) * 0.18;
    const glow = hitFlash ? '#ffffff' : (stealth ? palette.violet : accent);
    const bodyInk = hitFlash ? '#ffffff' : palette.ink;
    const bodyShade = hitFlash ? '#e2e8f0' : palette.shade;
    const baseAlpha = stealth ? 0.48 : 1;

    // Two-pass translucent halo replaces expensive Canvas shadowBlur per stroke.
    const line = (points, width, color, halo = false) => {
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i][0], points[i][1]);
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (halo) {
            ctx.save();
            ctx.globalAlpha = baseAlpha * 0.28;
            ctx.lineWidth = width + 3.2;
            ctx.strokeStyle = glow;
            ctx.stroke();
            ctx.restore();
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
    };

    const facingLeft = Math.cos(angle) < 0;
    const drawScale = size * (boss ? 1.45 : 1);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facingLeft ? -drawScale : drawScale, drawScale);
    ctx.globalAlpha = baseAlpha;

    ctx.fillStyle = 'rgba(1, 4, 14, 0.62)';
    ctx.beginPath();
    ctx.ellipse(-2, 15, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = baseAlpha * pulse * 0.3;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, 3, 19, 23, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = baseAlpha * pulse;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalAlpha = baseAlpha;

    if (type === 'mage' || type === 'wraith') {
        ctx.fillStyle = bodyInk;
        ctx.beginPath();
        ctx.moveTo(-9, -1);
        ctx.lineTo(-3, 8);
        ctx.lineTo(-13, 19);
        ctx.lineTo(5, 13);
        ctx.lineTo(13, 20);
        ctx.lineTo(8, 1);
        ctx.closePath();
        ctx.fill();
        line([[-6, 1], [-1, 8], [-8, 15]], 2, glow, true);
    } else if (type === 'knight' || type === 'orc' || type === 'ant' || boss) {
        ctx.fillStyle = bodyInk;
        ctx.beginPath();
        ctx.moveTo(-11, -2);
        ctx.lineTo(-8, -13);
        ctx.lineTo(-2, -8);
        ctx.lineTo(3, -15);
        ctx.lineTo(10, -8);
        ctx.lineTo(11, -1);
        ctx.lineTo(7, 5);
        ctx.lineTo(-8, 5);
        ctx.closePath();
        ctx.fill();
        line([[-10, -2], [-7, -12], [-2, -7], [2, -14], [9, -7], [10, -2]], 1.5, glow, true);
    } else {
        ctx.fillStyle = bodyInk;
        ctx.beginPath();
        ctx.arc(1, -7, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    if (type === 'archer') {
        line([[-9, -1], [-15, 6], [-12, 13]], 4, bodyInk);
        line([[-9, -1], [-15, 6], [-12, 13]], 1.4, glow);
    } else if (type === 'wolf') {
        line([[-10, 2], [-18, 8], [-22, 5]], 4, bodyInk);
        line([[-10, 2], [-18, 8], [-22, 5]], 1.2, glow);
    } else {
        ctx.fillStyle = bodyInk;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(-6, 12);
        ctx.lineTo(-13, 20);
        ctx.lineTo(2, 17);
        ctx.lineTo(4, 2);
        ctx.closePath();
        ctx.fill();
        line([[-7, 3], [-8, 12], [-12, 18]], 1.4, glow);
    }

    const attackPose = attacking ? 1 : 0;
    line([[-3, -2], [-1, 1], [4 + attackPose * 3, 3]], 6, bodyInk);
    line([[-3, -2], [-1, 1], [4 + attackPose * 3, 3]], 2.2, bodyShade);
    line([[-3, -2], [-1, 1], [4 + attackPose * 3, 3]], 0.8, glow);
    line([[-2, 2], [-7 + stride * 3, 7], [-11 + stride * 5, 13]], 5, bodyInk);
    line([[-2, 2], [-7 + stride * 3, 7], [-11 + stride * 5, 13]], 2, bodyShade);
    line([[-2, 2], [-7 + stride * 3, 7], [-11 + stride * 5, 13]], 0.8, glow);
    line([[-4, 7], [-6 - stride * 5, 12], [-9 - stride * 8, 17]], 6, bodyInk);
    line([[-4, 7], [-6 - stride * 5, 12], [-9 - stride * 8, 17]], 2.3, bodyShade);
    line([[-4, 7], [-6 - stride * 5, 12], [-9 - stride * 8, 17]], 0.8, glow);
    line([[-4, 7], [1 + stride * 5, 12], [4 + stride * 8, 18]], 6, bodyInk);
    line([[-4, 7], [1 + stride * 5, 12], [4 + stride * 8, 18]], 2.3, bodyShade);
    line([[-4, 7], [1 + stride * 5, 12], [4 + stride * 8, 18]], 0.8, glow);
    line([[-9 - stride * 8, 17], [-5 - stride * 8, 17]], 3.5, glow);
    line([[4 + stride * 8, 18], [8 + stride * 8, 18]], 3.5, glow);

    if (type === 'archer') {
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(8, 1, 11, -1.25, 1.25);
        ctx.stroke();
        line([[8, 1], [17, 1]], 1.2, palette.white);
    } else if (type === 'mage' || type === 'wraith') {
        line([[3, 2], [8, 7], [10, 14]], 4, bodyInk);
        line([[3, 2], [8, 7], [10, 14]], 1.3, glow, true);
        ctx.fillStyle = glow;
        ctx.globalAlpha = baseAlpha * 0.35;
        ctx.beginPath();
        ctx.arc(10, 14, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = baseAlpha;
        ctx.fillStyle = palette.white;
        ctx.beginPath();
        ctx.arc(10, 14, 2.5, 0, Math.PI * 2);
        ctx.fill();
    } else {
        line([[3, 2], [7, 3], [10 + attackPose * 5, 1]], 6, bodyInk);
        line([[3, 2], [7, 3], [10 + attackPose * 5, 1]], 2, bodyShade);
        line([[3, 2], [7, 3], [10 + attackPose * 5, 1]], 0.8, glow);
        line([[10 + attackPose * 5, 1], [20 + attackPose * 5, -7]], 2.6, palette.white, true);
        line([[10 + attackPose * 5, 1], [20 + attackPose * 5, -7]], 1, glow);
    }

    ctx.fillStyle = palette.white;
    ctx.fillRect(4, -8, 4, 1.8);
    ctx.restore();
}

export function drawHeroPixelArt(ctx, {
    x = 0,
    y = 0,
    pixelSize = 2.5,
    angle = 0,
    stealth = false,
    animationFrame = 0,
    ability = false,
    hitFlash = false
} = {}) {
    drawShadowStickFigure(ctx, {
        x,
        y,
        size: pixelSize / 2.2,
        angle,
        accent: ability ? palette.white : palette.cyan,
        frame: animationFrame,
        stealth,
        type: 'hunter',
        attacking: ability,
        hitFlash
    });
}

export function drawHeroPortrait(canvas, hero = null) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Không thể khởi tạo canvas chân dung anh hùng.');
    }

    const accent = hero?.colors?.accent
        ? `#${hero.colors.accent.toString(16).padStart(6, '0')}`
        : palette.cyan;
    const type = hero?.weapon === 'bow' ? 'archer'
        : hero?.weapon === 'staff' ? 'mage'
            : hero?.weapon === 'greatsword' ? 'knight' : 'hunter';

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    drawShadowStickFigure(ctx, {
        x: canvas.width / 2,
        y: canvas.height / 2 + 4,
        size: Math.min(canvas.width / 42, canvas.height / 48),
        accent,
        type,
        boss: hero?.rank === 'SSS',
        frame: 8
    });
}
