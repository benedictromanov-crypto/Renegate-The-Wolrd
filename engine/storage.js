// Persistência local (localStorage) do Abyssal Tower
const SAVE_KEY = 'abyssal_tower_save_v1';
const SAVE_VERSION = 1;

// Cópia em memória usada quando o armazenamento falha (cota cheia ou bloqueado)
let memoryFallback = null;

const createDefaultSave = () => ({
  version: SAVE_VERSION,
  deepestFloor: 0,
  currentRun: null,
  codex: {},
  prefs: { muted: false, biomeOrderMode: 'canonical', fastMode: false },
});

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function safeParse(raw) {
  try {
    const parsed = JSON.parse(raw);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// Completa campos ausentes e descarta tipos inválidos
function normalizeSave(data) {
  const base = createDefaultSave();
  if (!isObject(data) || data.version !== SAVE_VERSION) return base;
  return {
    version: SAVE_VERSION,
    deepestFloor: Number.isFinite(data.deepestFloor) ? data.deepestFloor : 0,
    currentRun: isObject(data.currentRun) ? data.currentRun : null,
    codex: isObject(data.codex) ? data.codex : {},
    prefs: { ...base.prefs, ...(isObject(data.prefs) ? data.prefs : {}) },
    ...(isObject(data.metaTree) && { metaTree: data.metaTree }),
  };
}

const isQuotaError = (error) =>
  error?.name === 'QuotaExceededError' ||
  error?.name === 'NS_ERROR_DOM_QUOTA_REACHED';

// Reduz o códex para caber na cota: sem imagens embutidas e só a última frase
function compactSave(save) {
  const codex = Object.fromEntries(
    Object.entries(save.codex).map(([id, entry]) => [
      id,
      {
        ...entry,
        image: entry.image?.startsWith('data:') ? null : entry.image,
        quotes: (entry.quotes ?? []).slice(-1),
      },
    ]),
  );
  return { ...save, codex };
}

// Retorna true se o save foi gravado em disco
function writeSave(save) {
  try {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (error) {
      if (!isQuotaError(error)) throw error;
      localStorage.setItem(SAVE_KEY, JSON.stringify(compactSave(save)));
    }
    memoryFallback = null;
    return true;
  } catch (error) {
    memoryFallback = structuredClone(save);
    console.warn('[storage] não foi possível salvar o progresso:', error);
    return false;
  }
}

export function loadSave() {
  if (memoryFallback) return structuredClone(memoryFallback);
  try {
    return normalizeSave(safeParse(localStorage.getItem(SAVE_KEY)));
  } catch {
    return createDefaultSave();
  }
}

export function saveProgress(partial = {}) {
  const save = loadSave();
  const next = normalizeSave({
    ...save,
    ...partial,
    version: SAVE_VERSION,
    prefs: { ...save.prefs, ...partial.prefs },
  });
  // O recorde de andar nunca regride
  next.deepestFloor = Math.max(save.deepestFloor, next.deepestFloor);
  return writeSave(next);
}

export function saveCurrentRun(runSnapshot) {
  return saveProgress({ currentRun: runSnapshot });
}

export function clearCurrentRun() {
  return saveProgress({ currentRun: null });
}

export function registerDeathCodex({ killerId, killerName, killerImage, quote, floor }) {
  const save = loadSave();
  const isFirst = !Object.hasOwn(save.codex, killerId);
  const previous = isFirst ? {} : save.codex[killerId];
  const quotes = previous.quotes ?? [];
  // worstFloor = andar mais baixo em que este inimigo já matou o herói
  const floors = [previous.worstFloor, floor].filter(Number.isFinite);

  save.codex[killerId] = {
    id: killerId,
    name: killerName ?? previous.name,
    image: killerImage ?? previous.image ?? null,
    count: (previous.count ?? 0) + 1,
    worstFloor: floors.length ? Math.min(...floors) : null,
    quotes: quote && !quotes.includes(quote) ? [...quotes, quote] : quotes,
  };

  writeSave(save);
  return isFirst;
}

export function updatePrefs(prefsPartial) {
  return saveProgress({ prefs: prefsPartial });
}
