import { loadImage } from './assetLoader.js';
import { BIOMES } from '../data/biomes.js';

const VARIANTS = ['a', 'b', 'c'];
const DARK = 24;
const WINDOW = 0.06;
const MAX_EDGE = 3;
const cache = new Map();

async function loadBiomeImage(biomeId) {
  const fallback = BIOMES.b01_ruinas?.file;
  const path = BIOMES[biomeId]?.file || fallback || Object.values(BIOMES)[0]?.file;
  try {
    const img = await loadImage(path);
    if (img?.width) return img;
    throw new Error(`Imagem inválida: ${path}`);
  } catch (err) {
    if (!fallback || fallback === path) throw err;
    const img = await loadImage(fallback);
    if (img?.width) return img;
    throw new Error(`Imagem inválida: ${fallback}`);
  }
}

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// Brilho médio de um retângulo RGBA
function brightness(data, stride, x0, y0, w, h) {
  let sum = 0;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const i = (y * stride + x) * 4;
      sum += data[i] + data[i + 1] + data[i + 2];
    }
  }
  return sum / (w * h * 3);
}

// Sequência de colunas escuras mais próxima do alvo: [início, fim) ou null
function findDivider(data, width, height, target) {
  const from = Math.max(0, Math.floor(target - width * WINDOW));
  const to = Math.min(width - 1, Math.ceil(target + width * WINDOW));
  let best = null;
  let start = -1;
  for (let x = from; x <= to + 1; x++) {
    const dark = x <= to && brightness(data, width, x, 0, 1, height) < DARK;
    if (dark && start < 0) start = x;
    if (!dark && start >= 0) {
      const dist = Math.abs((start + x) / 2 - target);
      if (!best || dist < best.dist) best = { start, end: x, dist };
      start = -1;
    }
  }
  return best && [best.start, best.end];
}

function detectLayout(img) {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const third = width / 3;
  const exact = {
    top: 0,
    bottom: height,
    spans: [0, 1, 2].map((i) => [Math.round(i * third), Math.round((i + 1) * third)]),
  };
  try {
    const ctx = createCanvas(width, height).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, width, height);

    const isDark = (x, y, w, h) => brightness(data, width, x, y, w, h) < DARK;
    let left = 0;
    let right = width;
    let top = 0;
    let bottom = height;
    while (left < MAX_EDGE && isDark(left, 0, 1, height)) left++;
    while (width - right < MAX_EDGE && isDark(right - 1, 0, 1, height)) right--;
    while (top < MAX_EDGE && isDark(0, top, width, 1)) top++;
    while (height - bottom < MAX_EDGE && isDark(0, bottom - 1, width, 1)) bottom--;

    const [s1, e1] = findDivider(data, width, height, third) || [exact.spans[0][1], exact.spans[0][1]];
    const [s2, e2] = findDivider(data, width, height, 2 * third) || [exact.spans[1][1], exact.spans[1][1]];
    const spans = [[left, s1], [e1, s2], [e2, right]];
    if (bottom <= top || spans.some(([x0, x1]) => x1 <= x0)) return exact;
    return { top, bottom, spans };
  } catch {
    return exact;
  }
}

async function buildPanels(biomeId) {
  const img = await loadBiomeImage(biomeId);
  const { top, bottom, spans } = detectLayout(img);
  const panels = {};
  spans.forEach(([x0, x1], i) => {
    const w = x1 - x0;
    const h = bottom - top;
    const canvas = createCanvas(w, h);
    canvas.getContext('2d').drawImage(img, x0, top, w, h, 0, 0, w, h);
    panels[VARIANTS[i]] = canvas;
  });
  return panels;
}

export async function getBiomePanelCanvas(biomeId, variant = 'a') {
  if (!cache.has(biomeId)) {
    // Guarda a Promise para evitar carga duplicada; falha não fica em cache
    cache.set(biomeId, buildPanels(biomeId).catch((err) => {
      cache.delete(biomeId);
      throw err;
    }));
  }
  const panels = await cache.get(biomeId);
  return panels[variant] || panels.a;
}
