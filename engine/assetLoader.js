// Carregamento e cache de imagens do Abyssal Tower (nunca lança erro)
const imageCache = new Map(); // chave -> imagem pronta
const pendingCache = new Map(); // chave -> Promise em andamento

const ALPHA_OPAQUE = 250;
const MIN_WHITE_BORDER_RATIO = 0.6;

const cacheKey = (path, clean) => `${clean ? 'clean' : 'raw'}:${path}`;

function loadRaw(path) {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        console.warn(`[assetLoader] falha ao carregar: ${path}`);
        resolve(null);
      };
      img.src = path;
    } catch (error) {
      console.warn(`[assetLoader] erro ao carregar: ${path}`, error);
      resolve(null);
    }
  });
}

// Índices dos pixels das 4 bordas
function getBorderIndices(width, height) {
  const indices = [];
  for (let x = 0; x < width; x++) {
    indices.push(x, (height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    indices.push(y * width, y * width + width - 1);
  }
  return indices;
}

export function removeWhiteBgFromEdges(img, tolerance = 26) {
  try {
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return img;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, width, height);
    const { data } = imageData;

    const minChannel = 255 - tolerance;
    const isWhite = (i) =>
      data[i * 4] >= minChannel &&
      data[i * 4 + 1] >= minChannel &&
      data[i * 4 + 2] >= minChannel;

    const border = getBorderIndices(width, height);
    // Borda com transparência: a imagem já foi recortada
    if (border.some((i) => data[i * 4 + 3] < ALPHA_OPAQUE)) return img;

    const whiteCount = border.filter(isWhite).length;
    if (whiteCount / border.length < MIN_WHITE_BORDER_RATIO) return img;

    // Flood-fill: apaga só o branco conectado às bordas
    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let tail = 0;
    const visit = (i) => {
      if (visited[i]) return;
      visited[i] = 1;
      if (isWhite(i)) queue[tail++] = i;
    };

    border.forEach(visit);
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      const x = i % width;
      data[i * 4 + 3] = 0;
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i < width * (height - 1)) visit(i + width);
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  } catch (error) {
    console.warn('[assetLoader] não foi possível remover o fundo branco', error);
    return img;
  }
}

export function loadImage(path, options = { cleanWhiteBg: false }) {
  const clean = Boolean(options?.cleanWhiteBg);
  const key = cacheKey(path, clean);

  if (imageCache.has(key)) return Promise.resolve(imageCache.get(key));
  if (pendingCache.has(key)) return pendingCache.get(key);

  // Falhas não entram no cache, permitindo nova tentativa
  const promise = loadRaw(path).then((img) => {
    pendingCache.delete(key);
    if (!img) return null;
    const result = clean ? removeWhiteBgFromEdges(img) : img;
    imageCache.set(key, result);
    return result;
  });

  pendingCache.set(key, promise);
  return promise;
}

// Prioriza a versão sem fundo, se existir
export function getCachedImage(path) {
  return (
    imageCache.get(cacheKey(path, true)) ??
    imageCache.get(cacheKey(path, false)) ??
    null
  );
}

export async function preloadList(paths, onProgress) {
  const list = Array.isArray(paths) ? paths : [];
  let loaded = 0;

  return Promise.all(
    list.map(async (path) => {
      const image = await loadImage(path);
      loaded++;
      try {
        onProgress?.(loaded, list.length, path);
      } catch (error) {
        console.warn('[assetLoader] erro no callback de progresso', error);
      }
      return image;
    })
  );
}
