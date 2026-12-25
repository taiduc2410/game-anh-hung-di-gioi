import { drawShadowStickFigure } from './sprites.js';

export class Particle {
    constructor(x, y, color, vx, vy, size, life, shape = 'circle') {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = vx;
        this.vy = vy;
        this.size = size;
        this.maxLife = life;
        this.life = life;
        this.shape = shape;
    }

    update(step = 1) {
        this.x += this.vx * step;
        this.y += this.vy * step;
        this.life -= step;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
        ctx.fillStyle = this.color;
        ctx.beginPath();

        if (this.shape === 'spark') {
            ctx.rect(this.x, this.y, this.size * 2, this.size * 0.6);
        } else if (this.shape === 'flame') {
            ctx.arc(this.x, this.y - (this.maxLife - this.life) * 0.5, this.size, 0, Math.PI * 2);
        } else {
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
    }
}

// Damage Floater Text
export class FloatingText {
    constructor(x, y, text, color, isCrit = false) {
        this.x = x;
        this.y = y;
        this.startY = y;
        this.text = text;
        this.color = color;
        this.isCrit = isCrit;
        this.life = 50;
        this.vy = -1.8;
    }

    update(step = 1) {
        this.y += this.vy * step;
        this.life -= step;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, this.life / 50);
        ctx.font = this.isCrit ? '900 20px Orbitron' : '700 16px Rajdhani';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
        ctx.strokeText(this.text, this.x, this.y);
        ctx.fillStyle = this.color;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

// Phantom Motion Trail Clones
export class PhantomTrail {
    constructor(x, y, angle, color) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.color = color;
        this.life = 18;
    }

    update(step = 1) {
        this.life -= step;
    }

    draw(ctx) {
        if (this.life <= 0) return;
        ctx.save();
        ctx.globalAlpha = Math.max(0, (this.life / 18) * 0.75);
        drawShadowStickFigure(ctx, {
            x: this.x,
            y: this.y,
            angle: this.angle,
            accent: this.color,
            size: 0.62,
            frame: 5,
            stealth: true
        });
        ctx.restore();
    }
}

export class MagicProjectile {
    constructor(x, y, angle, color, damage, options = {}) {
        this.x = x;
        this.y = y;
        this.startX = x;
        this.startY = y;
        this.angle = angle;
        this.color = color;
        this.damage = damage;
        this.speed = options.speed || 13;
        this.radius = options.radius || 9;
        this.style = options.style || 'orb';
        this.faction = options.faction || 'ally';
        this.isCrit = Boolean(options.isCrit);
        this.targets = options.targets || null;
        this.life = 54;
    }

    update(targets, step = 1, isBlocked = null) {
        if (this.life <= 0) return;
        const previousX = this.x;
        const previousY = this.y;
        this.x += Math.cos(this.angle) * this.speed * step;
        this.y += Math.sin(this.angle) * this.speed * step;
        this.life -= step;

        const obstacleRadius = this.radius * 0.55;
        if (isBlocked && (
            isBlocked((previousX + this.x) * 0.5, (previousY + this.y) * 0.5, obstacleRadius)
            || isBlocked(this.x, this.y, obstacleRadius)
        )) {
            this.life = 0;
            return;
        }

        const pool = this.targets || targets;
        const hit = pool.find(target => {
            if (!target || target.isDead || typeof target.takeDamage !== 'function') return false;
            const segmentX = this.x - previousX;
            const segmentY = this.y - previousY;
            const lengthSquared = segmentX * segmentX + segmentY * segmentY;
            const progress = lengthSquared
                ? Math.max(0, Math.min(1, ((target.x - previousX) * segmentX + (target.y - previousY) * segmentY) / lengthSquared))
                : 0;
            return Math.hypot(target.x - (previousX + progress * segmentX), target.y - (previousY + progress * segmentY))
                < target.radius + this.radius;
        });

        if (hit) {
            hit.takeDamage(this.damage, this.isCrit);
            this.life = 0;
            return;
        }
        if (Math.hypot(this.x - this.startX, this.y - this.startY) > 700) this.life = 0;
    }

    draw(ctx) {
        ctx.save();
        const alpha = Math.max(0, Math.min(1, this.life / 8));
        ctx.globalAlpha = alpha;
        const trailLength = this.style === 'arrow' ? 17 : 20;
        const tailX = this.x - Math.cos(this.angle) * trailLength;
        const tailY = this.y - Math.sin(this.angle) * trailLength;

        if (this.style !== 'arrow') {
            ctx.globalAlpha = alpha * 0.3;
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 11;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(this.x, this.y);
            ctx.stroke();
            ctx.globalAlpha = alpha;
        }

        ctx.strokeStyle = this.color;
        ctx.lineWidth = this.style === 'arrow' ? 3 : 5;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(this.x, this.y);
        ctx.stroke();
        if (this.style === 'arrow') {
            ctx.translate(this.x, this.y);
            ctx.rotate(this.angle);
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(-4, -2, 16, 4);
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.moveTo(14, 0);
            ctx.lineTo(7, -5);
            ctx.lineTo(7, 5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(-6, -4, 5, 2);
            ctx.fillRect(-6, 2, 5, 2);
        } else {
            ctx.fillStyle = this.color;
            ctx.globalAlpha = alpha * 0.35;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.95, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius * 0.55, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

export class LightningEffect {
    constructor(x1, y1, x2, y2, color = '#67e8f9', life = 12) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.color = color;
        this.life = life;
        this.maxLife = life;
        const segments = Math.max(3, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 28));
        const distance = Math.hypot(x2 - x1, y2 - y1) || 1;
        this.points = [{ x: x1, y: y1 }];
        for (let index = 1; index < segments; index++) {
            const progress = index / segments;
            const offset = (Math.random() - 0.5) * 24;
            this.points.push({
                x: x1 + (x2 - x1) * progress - ((y2 - y1) / distance) * offset,
                y: y1 + (y2 - y1) * progress + ((x2 - x1) / distance) * offset
            });
        }
        this.points.push({ x: x2, y: y2 });
    }

    update(step = 1) {
        this.life -= step;
    }

    draw(ctx) {
        ctx.save();
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.lineCap = 'square';
        ctx.lineJoin = 'bevel';
        ctx.beginPath();
        this.points.forEach((point, index) => {
            if (index === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
        });
        ctx.globalAlpha = alpha * 0.3;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 13;
        ctx.stroke();
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }
}
