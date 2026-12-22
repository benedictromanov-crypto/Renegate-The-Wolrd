import { loadImage } from './assetLoader.js';
import { ASSETS, SPRITE_META } from '../config/assetsManifest.js';

const TEXT_STYLES = {
  dmg: { color: '#f2ece0', size: 22 },
  crit: { color: '#e8b923', size: 32 },
  miss: { color: '#9a968c', size: 18 },
  heal: { color: '#6fbf5a', size: 22 },
  info: { color: '#8fb8d8', size: 18 },
};

const MAX_PARTICLES = 300;
const rand = (min, max) => min + Math.random() * (max - min);

// Ajusta a grade quando a proporção da imagem indica que cols/rows não batem com a folha real
function resolveGrid(img, meta) {
  let cols = meta.cols || 1;
  let rows = meta.rows || 1;
  const total = meta.totalFrames || cols * rows;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const candidates = { 32: [[8, 4], [4, 8]], 12: [[4, 3], [3, 4]] }[total];
  if (candidates && w && h) {
    // Frames de VFX são aproximadamente quadrados: escolhe a grade com célula mais próxima de 1:1
    const skew = ([c, r]) => Math.abs(Math.log((w / c) / (h / r)));
    let best = [cols, rows];
    for (const grid of candidates) {
      if (skew(grid) + 0.05 < skew(best)) best = grid;
    }
    [cols, rows] = best;
  }

  return {
    cols,
    rows,
    totalFrames: Math.min(total, cols * rows),
    frameW: w / cols,
    frameH: h / rows,
  };
}

export class VfxManager {
  constructor() {
    this.sprites = [];
    this.particles = [];
    this.texts = [];
    this.shakes = new Map();
    this.hitstop = 0;
  }

  async playSpriteVfx(vfxKey, x, y, scale = 1, flipX = false) {
    const src = ASSETS.vfx?.[vfxKey];
    const meta = SPRITE_META[vfxKey];
    if (!src || !meta) {
      this.playProceduralHit(x, y);
      return false;
    }
    try {
      const img = await loadImage(src);
      if (!img || !(img.naturalWidth || img.width)) throw new Error('imagem vazia');
      this.sprites.push({
        img,
        x,
        y,
        scale,
        flipX,
        ...resolveGrid(img, meta),
        fps: meta.fps || 16,
        time: 0,
      });
      return true;
    } catch (err) {
      console.warn(`VFX "${vfxKey}" indisponível:`, err);
      this.playProceduralHit(x, y);
      return false;
    }
  }

  playProceduralHit(x, y, color = '#a82424', style = 'slash') {
    const isMist = style === 'mist' || style === 'nevoa';
    const isSpark = style === 'spark' || style === 'fagulha';
    const isSlash = style === 'slash';
    const count = isMist ? 12 : 16;

    for (let i = 0; i < count; i++) {
      // Corte: partículas saem nas duas direções de uma diagonal
      const angle = isSlash
        ? -Math.PI / 4 + (i % 2 ? Math.PI : 0) + rand(-0.3, 0.3)
        : rand(0, Math.PI * 2);
      const speed = isMist ? rand(10, 45) : rand(60, 220);
      const life = isMist ? rand(0.45, 0.8) : rand(0.2, 0.45);
      this.particles.push({
        x: x + rand(-6, 6),
        y: y + rand(-6, 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (isMist ? 20 : 0),
        gravity: isMist ? -15 : isSpark ? 260 : 480,
        size: isMist ? rand(6, 12) : rand(2, 4.5),
        color,
        style,
        life,
        maxLife: life,
      });
    }

    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
  }

  spawnFloatingText(x, y, text, type = 'dmg') {
    const { color, size } = TEXT_STYLES[type] || TEXT_STYLES.dmg;
    const life = type === 'crit' ? 1.2 : 0.9;
    this.texts.push({
      x: x + rand(-10, 10),
      y,
      text: String(text),
      color,
      size,
      life,
      maxLife: life,
    });
  }

  triggerShake(targetEl, intensity = 6, ms = 180) {
    if (!targetEl?.style) return;
    const current = this.shakes.get(targetEl);
    this.shakes.set(targetEl, {
      intensity,
      duration: ms / 1000,
      time: ms / 1000,
      // Preserva o transform original mesmo com tremores sobrepostos
      base: current ? current.base : targetEl.style.transform,
    });
  }

  triggerHitstop(ms = 75) {
    this.hitstop = Math.max(this.hitstop, ms / 1000);
  }

  isInHitstop() {
    return this.hitstop > 0;
  }

  // dt em segundos; durante o hitstop os VFX congelam, mas o tremor continua
  update(dt) {
    for (const [el, shake] of this.shakes) {
      shake.time -= dt;
      if (shake.time <= 0) {
        el.style.transform = shake.base;
        this.shakes.delete(el);
        continue;
      }
      const power = shake.intensity * (shake.time / shake.duration);
      el.style.transform =
        `${shake.base} translate(${rand(-power, power)}px, ${rand(-power, power)}px)`.trim();
    }

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    this.sprites = this.sprites.filter((s) => {
      s.time += dt;
      return Math.floor(s.time * s.fps) < s.totalFrames;
    });

    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.life > 0;
    });

    this.texts = this.texts.filter((t) => {
      t.life -= dt;
      t.y -= 40 * dt;
      return t.life > 0;
    });
  }

  draw(ctx) {
    ctx.save();

    for (const s of this.sprites) {
      const frame = Math.min(Math.floor(s.time * s.fps), s.totalFrames - 1);
      const sx = (frame % s.cols) * s.frameW;
      const sy = Math.floor(frame / s.cols) * s.frameH;
      const w = s.frameW * s.scale;
      const h = s.frameH * s.scale;
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.flipX) ctx.scale(-1, 1);
      ctx.drawImage(s.img, sx, sy, s.frameW, s.frameH, -w / 2, -h / 2, w, h);
      ctx.restore();
    }

    for (const p of this.particles) {
      const ratio = p.life / p.maxLife;
      ctx.globalAlpha = p.style === 'mist' || p.style === 'nevoa' ? ratio * 0.45 : ratio;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.style === 'slash' || p.style === 'spark' || p.style === 'fagulha') {
        ctx.lineWidth = p.size * 0.7;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 2);
      ctx.font = `bold ${t.size}px Georgia, serif`;
      ctx.lineWidth = Math.max(3, t.size / 6);
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }

    ctx.restore();
  }
}
