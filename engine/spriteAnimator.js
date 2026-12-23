// Animação de spritesheets no canvas (personagens e tocha)
import { loadImage } from './assetLoader.js';
import { ASSETS, SPRITE_META } from '../config/assetsManifest.js';

const ALPHA_MIN = 24; // ignora névoa quase invisível no bbox
const bboxCache = new WeakMap(); // imagem -> Map(grade:frame -> bbox)
let scanCanvas = null;

const imgW = (img) => img.naturalWidth || img.width;
const imgH = (img) => img.naturalHeight || img.height;

// Corrige a grade quando a proporção real da imagem não bate com a meta
function fitGrid(meta, img) {
  const total = meta.totalFrames || meta.cols * meta.rows;
  const aspect = imgW(img) / imgH(img);
  let { cols, rows } = meta;
  if (total === 32) [cols, rows] = aspect > 10 ? [32, 1] : aspect < 0.9 ? [4, 8] : [8, 4];
  else if (total === 12) [cols, rows] = aspect > 4 ? [12, 1] : [4, 3];
  return { ...meta, cols, rows, totalFrames: total };
}

function frameRect(img, meta, index) {
  const w = imgW(img) / meta.cols;
  const h = imgH(img) / meta.rows;
  return { x: (index % meta.cols) * w, y: Math.floor(index / meta.cols) * h, w, h };
}

// Limites verticais opacos da célula; sem acesso aos pixels, usa a célula inteira
function alphaBBox(img, meta, index) {
  let frames = bboxCache.get(img);
  if (!frames) bboxCache.set(img, (frames = new Map()));
  const key = `${meta.cols}x${meta.rows}:${index}`;
  if (frames.has(key)) return frames.get(key);

  const rect = frameRect(img, meta, index);
  const w = Math.max(1, Math.floor(rect.w));
  const h = Math.max(1, Math.floor(rect.h));
  let box = { top: 0, bottom: h };
  try {
    scanCanvas ??= document.createElement('canvas');
    scanCanvas.width = w;
    scanCanvas.height = h;
    const ctx = scanCanvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] >= ALPHA_MIN) {
          if (top < 0) top = y;
          bottom = y + 1;
          break;
        }
      }
    }
    if (top >= 0) box = { top, bottom };
  } catch (error) {
    console.warn('[spriteAnimator] bbox indisponível', error);
  }
  frames.set(key, box);
  return box;
}

export class SpriteInstance {
  constructor({ animations, facing = 'right', nativeFacing = 'right' }) {
    this.animations = animations;
    this.facing = facing; // lado para onde deve olhar
    this.nativeFacing = nativeFacing; // lado para onde a arte foi desenhada
    this.sheets = {}; // key -> { img, meta, bodyH, baselines } ou { frames, meta, bodyRatio }
    this.offsetX = 0;
    this.offsetY = 0;
    this.flashMs = 0;
    this.flashCanvas = null;
    this.play('idle');
  }

  async load() {
    await Promise.all(
      Object.entries(this.animations).map(async ([key, { path, meta }]) => {
        if (Array.isArray(path) || meta.mode === 'frames') {
          await this.loadFrames(key, [path].flat(), meta);
          return;
        }
        const img = await loadImage(path, { cleanWhiteBg: Boolean(meta.cleanWhiteBg) });
        if (!img) return;
        const grid = fitGrid(meta, img);
        const first = alphaBBox(img, grid, 0);
        // Linha dos pés por linha da grade (mediana: efeitos no chão não deslocam o corpo)
        const baselines = Array.from({ length: grid.rows }, (_, row) => {
          const bottoms = [];
          for (let col = 0; col < grid.cols; col++) {
            const index = row * grid.cols + col;
            if (index < grid.totalFrames) bottoms.push(alphaBBox(img, grid, index).bottom);
          }
          bottoms.sort((a, b) => a - b);
          return bottoms[Math.floor(bottoms.length / 2)] ?? first.bottom;
        });
        this.sheets[key] = { img, meta: grid, bodyH: first.bottom - first.top, baselines };
      }),
    );
    return this;
  }

  // Sequência de imagens individuais (um frame por arquivo)
  async loadFrames(key, paths, meta) {
    const cleanWhiteBg = Boolean(meta.cleanWhiteBg);
    const loaded = await Promise.all(paths.map((p) => loadImage(p, { cleanWhiteBg })));
    const frames = loaded.filter(Boolean);
    if (frames.length < paths.length) {
      console.warn(`[spriteAnimator] ${key}: ${frames.length}/${paths.length} frames carregados`);
    }
    if (!frames.length) return;
    // Escala única, medida no 1º frame válido: o herói não pula nem encolhe
    const box = alphaBBox(frames[0], { cols: 1, rows: 1 }, 0);
    const bodyRatio = (box.bottom - box.top) / Math.floor(imgH(frames[0]));
    this.sheets[key] = { frames, meta: { ...meta, totalFrames: frames.length }, bodyRatio };
  }

  play(animKey, { loop = true, fps, onFrame, onComplete } = {}) {
    const key = this.animations[animKey] ? animKey : 'idle';
    this.current = { key, loop, fps, onFrame, onComplete, frame: 0, time: 0, done: false, started: false };
  }

  // dt em segundos
  update(dt) {
    this.flashMs = Math.max(0, this.flashMs - dt * 1000);
    const anim = this.current;
    if (anim.done) return;

    const meta = this.sheets[anim.key]?.meta ?? this.animations[anim.key]?.meta;
    if (!meta) return;
    const fps = anim.fps ?? meta.fps;
    if (!(fps > 0)) return;

    if (!anim.started) {
      anim.started = true;
      anim.onFrame?.(0);
    }
    anim.time += dt;
    const step = 1 / fps;
    // Percorre frame a frame para nunca pular o strikeFrame
    while (this.current === anim && anim.time >= step) {
      anim.time -= step;
      if (anim.frame + 1 < meta.totalFrames) anim.frame++;
      else if (anim.loop) anim.frame = 0;
      else {
        anim.done = true;
        anim.onComplete?.();
        return;
      }
      anim.onFrame?.(anim.frame);
    }
  }

  // anchorX = centro do personagem; anchorY = chão; targetHeight = altura do corpo em px
  draw(ctx, anchorX, anchorY, targetHeight) {
    const active = this.sheets[this.current.key];
    const sheet = active ?? this.sheets.idle;
    if (!sheet) return;
    const { meta } = sheet;
    const frame = active ? this.current.frame : 0;
    let img;
    let rect;
    let dw;
    let dh;
    let dy;

    if (sheet.frames) {
      img = sheet.frames[frame % sheet.frames.length];
      rect = { x: 0, y: 0, w: imgW(img), h: imgH(img) };
      ({ dw, dh, dy } = this.frameLayout(img, sheet, targetHeight));
    } else {
      img = sheet.img;
      const scale = targetHeight / sheet.bodyH;
      rect = frameRect(img, meta, frame);
      dw = rect.w * scale;
      dh = rect.h * scale;
      dy = -sheet.baselines[Math.floor(frame / meta.cols)] * scale;
    }
    const dx = -dw / 2;

    ctx.save();
    ctx.translate(anchorX + this.offsetX, anchorY + this.offsetY);
    // meta.flipX: sprite desenhado ao contrário do padrão
    const mirrored = (this.facing !== this.nativeFacing) !== Boolean(meta.flipX);
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, dx, dy, dw, dh);
    if (active && meta.mode === 'frames' && meta.crossfade === true) {
      this.drawCrossfade(ctx, sheet, targetHeight);
    }
    if (this.flashMs > 0) ctx.drawImage(this.whiteFrame(img, rect), dx, dy, dw, dh);
    ctx.restore();
  }

  // Tamanho e posição de um frame individual, com os pés reais no chão
  frameLayout(img, sheet, targetHeight) {
    const dh = targetHeight / sheet.bodyRatio;
    const dw = dh * (imgW(img) / imgH(img));
    const dy = -(alphaBBox(img, { cols: 1, rows: 1 }, 0).bottom / Math.floor(imgH(img))) * dh;
    return { dw, dh, dy };
  }

  // Próximo frame por cima do atual (opaco), com alpha = progresso do frame
  drawCrossfade(ctx, sheet, targetHeight) {
    const { frame, time, loop, done, fps = sheet.meta.fps } = this.current;
    const count = sheet.frames.length;
    if (done || count < 2 || !(fps > 0) || (!loop && frame >= count - 1)) return;
    const img = sheet.frames[(frame + 1) % count];
    const { dw, dh, dy } = this.frameLayout(img, sheet, targetHeight);
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * Math.min(1, time * fps);
    ctx.drawImage(img, -dw / 2, dy, dw, dh);
    ctx.globalAlpha = alpha;
  }

  whiteFrame(img, rect) {
    this.flashCanvas ??= document.createElement('canvas');
    const canvas = this.flashCanvas;
    canvas.width = Math.ceil(rect.w);
    canvas.height = Math.ceil(rect.h);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  triggerFlash(ms = 110) {
    this.flashMs = ms;
  }

  setOffset(x, y) {
    this.offsetX = x;
    this.offsetY = y;
  }
}

export class TorchAnimator {
  constructor(canvas, fps = 7) {
    this.canvas = canvas;
    this.fps = fps;
    this.rafId = null;
    this.running = false;
  }

  async start() {
    if (this.running) return;
    this.running = true;
    const run = (this.run = {}); // invalida um start() antigo ainda carregando
    const img = await loadImage(ASSETS.ui.torch_idle);
    if (!img || !this.running || run !== this.run) {
      if (run === this.run) this.running = false;
      return;
    }
    const meta = SPRITE_META.torch_idle;
    const ctx = this.canvas.getContext('2d');
    let shown = -1;
    const tick = (now) => {
      const frame = Math.floor((now / 1000) * this.fps) % meta.totalFrames;
      if (frame !== shown) {
        shown = frame;
        const rect = frameRect(img, meta, frame);
        const scale = Math.min(this.canvas.width / rect.w, this.canvas.height / rect.h);
        const dw = rect.w * scale;
        const dh = rect.h * scale;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h,
          (this.canvas.width - dw) / 2, this.canvas.height - dh, dw, dh);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }
}
