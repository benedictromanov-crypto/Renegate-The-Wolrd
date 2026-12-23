// Tela de seleção de herói (monta em #screen-select)
import { ASSETS, SPRITE_META } from '../config/assetsManifest.js';
import { HEROES } from '../data/heroes.js';
import { SKILLS } from '../data/skills.js';
import { ENEMIES } from '../data/enemies.js';
import { SpriteInstance } from '../engine/spriteAnimator.js';
import { loadSave, updatePrefs } from '../engine/storage.js';
import {
  isFullscreen, toggleFullscreen, isLandscapeLocked, toggleLandscape,
} from '../engine/displayControls.js';

const HERO = HEROES.guerreiro_bastardo;
const CODEX_TOTAL = Object.keys(ENEMIES).length;
const STAT_LABELS = {
  hp: 'HP', recurso: 'Recurso', acc: 'ACC', crit: 'CRIT',
  dmg: 'DMG', dodge: 'DODGE', prot: 'PROT', spd: 'SPD',
};
const ORDER_MODES = [
  ['canonical', 'Oficial'],
  ['shuffle_middle', 'Embaralhar 2–9'],
];

// Estilos que complementam o screens.css
const CSS = `
#screen-select > * { flex-shrink: 0; }
#screen-select .game-title { cursor: pointer; }
#screen-select .hero-subtitle { margin: 0; letter-spacing: 0.3em; text-align: center; }
#screen-select .hero-preview { width: min(280px, 100%); height: 260px; }
#screen-select .portrait-frame { position: relative; width: clamp(130px, 40vw, 190px); aspect-ratio: 1; }
#screen-select .portrait-frame img { position: absolute; }
#screen-select .portrait-art { inset: 12%; width: 76%; height: 76%; object-fit: cover; }
#screen-select .portrait-border { inset: 0; width: 100%; height: 100%; pointer-events: none; }
#screen-select .hero-skill { display: flex; align-items: center; gap: 12px; text-align: left; }
#screen-select .hero-skill img { flex: none; width: 56px; height: 56px; object-fit: contain; }
#screen-select .stat-name { font-size: 0.7rem; letter-spacing: 0.05em; }
#screen-select .order-field { display: flex; flex-direction: column; align-items: center; gap: 6px; width: min(360px, 100%); }
#screen-select .order-field select { width: 100%; min-height: 44px; padding: 8px; background: #0b0908; color: var(--bone); border: 1px solid var(--gold-dim); border-radius: 4px; }
#screen-select .btn-start[hidden] { display: none; }
#screen-select .record { margin: 0; color: var(--gold); text-align: center; }
`;

let root = null;
let refs = {};
let callbacks = {};
let sprite = null;
let spriteReady = null;
let rafId = null;
let lastTime = 0;
let active = false;
let toastTimer = null;

function injectStyles() {
  if (document.getElementById('hero-select-styles')) return;
  const style = document.createElement('style');
  style.id = 'hero-select-styles';
  style.textContent = CSS;
  document.head.append(style);
}

// A chave do SPRITE_META é o nome do arquivo (ex.: bastard_idle)
function createSprite() {
  const path = HERO.sprites.idle;
  const key = Array.isArray(path) ? 'bastardo_idle' : path.split('/').pop().replace(/\.\w+$/, '');
  const meta = SPRITE_META[key];
  if (!meta) {
    console.warn(`[heroSelectUI] SPRITE_META ausente: ${key}`);
    return null;
  }
  return new SpriteInstance({ animations: { idle: { path, meta } } });
}

function template() {
  const skill = SKILLS[HERO.skills[0]];
  const stats = SPRITE_META.icons_stats_strip.order
    .map((id) => `
      <li class="stat">
        <span class="stat-icon stat-icon--${id}" aria-hidden="true"></span>
        <span class="stat-name">${STAT_LABELS[id]}</span>
        <span class="stat-value">${HERO.stats[id]}</span>
      </li>`)
    .join('');
  const options = ORDER_MODES
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join('');

  return `
    <div class="display-bar">
      <button type="button" class="btn-display" data-ref="fullscreen"></button>
      <button type="button" class="btn-display" data-ref="landscape"></button>
    </div>
    <p class="display-toast" data-ref="toast" role="status" hidden></p>
    <h1 class="game-title" role="button" tabindex="0">ABYSSAL TOWER</h1>
    <p class="hero-subtitle">ESCOLHA SEU HERÓI</p>
    <div class="divider" aria-hidden="true"></div>
    <canvas class="hero-preview" role="img" aria-label="${HERO.name}"></canvas>
    <article class="hero-card">
      <div class="portrait-frame">
        <img class="portrait-art" src="${HERO.sprites.portrait}" alt="Retrato: ${HERO.name}">
        <img class="portrait-border" src="${ASSETS.ui.frame_square_hollow}" alt="">
      </div>
      <h2 class="hero-name">${HERO.name}</h2>
      <div class="hero-skill">
        <img src="${skill.icon}" alt="">
        <p class="hero-desc"><strong>${skill.name}</strong><br>${skill.description}</p>
      </div>
      <ul class="stat-grid">${stats}</ul>
    </article>
    <input class="name-input" type="text" maxlength="20" autocomplete="off"
      placeholder="NOME DO HERÓI" aria-label="Nome do herói">
    <label class="order-field">Ordem dos Biomas
      <select data-ref="order">${options}</select>
    </label>
    <button type="button" class="btn-start" data-ref="start">INICIAR</button>
    <button type="button" class="btn-start" data-ref="continue" hidden></button>
    <button type="button" class="btn-start" data-ref="codex"></button>
    <button type="button" class="btn-start" data-ref="tree">ÁRVORE</button>
    <p class="record" data-ref="record"></p>
  `;
}

function refreshDisplayButtons() {
  if (!refs.fullscreen) return;
  refs.fullscreen.textContent = isFullscreen() ? 'Sair Tela Cheia' : 'Tela Cheia';
  refs.landscape.textContent = isLandscapeLocked() ? 'Rotação Livre' : 'Horizontal';
}

function showToast(message) {
  clearTimeout(toastTimer);
  refs.toast.textContent = message;
  refs.toast.hidden = false;
  toastTimer = setTimeout(() => { refs.toast.hidden = true; }, 2500);
}

async function runDisplayToggle(toggle) {
  const result = await toggle();
  if (!result.ok) showToast(result.message);
  refreshDisplayButtons();
}

// Atualiza o que depende do save
function refresh() {
  const save = loadSave();
  const run = save.currentRun;
  const hasRun = Boolean(run?.hero);
  refs.continue.hidden = !hasRun;
  if (hasRun) refs.continue.textContent = `CONTINUAR (-${Math.abs(run.tower?.currentFloor ?? 1)})`;

  const deaths = Object.keys(save.codex).filter((id) => Object.hasOwn(ENEMIES, id)).length;
  refs.codex.textContent = `CÓDICE DE MORTES (${deaths}/${CODEX_TOTAL})`;

  // Os andares são negativos; compara sempre em valor absoluto
  const deepest = Math.max(Math.abs(save.deepestFloor), Math.abs(run?.tower?.deepestFloor ?? 0));
  refs.record.textContent = deepest ? `Recorde mais fundo: -${deepest}` : 'Recorde mais fundo: —';

  const mode = save.prefs.biomeOrderMode;
  refs.order.value = ORDER_MODES.some(([value]) => value === mode) ? mode : 'canonical';
}

function start() {
  if (loadSave().currentRun && !window.confirm('Iniciar apagará a jornada salva. Continuar?')) return;
  callbacks.onStart?.({
    heroId: HERO.id,
    heroName: refs.name.value.trim() || HERO.name,
    biomeOrderMode: refs.order.value,
  });
}

// Ajusta o buffer do canvas ao tamanho exibido e à densidade da tela
function drawPreview() {
  const canvas = refs.canvas;
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const dpr = window.devicePixelRatio || 1;
  const bufferW = Math.round(width * dpr);
  const bufferH = Math.round(height * dpr);
  if (canvas.width !== bufferW || canvas.height !== bufferH) {
    canvas.width = bufferW;
    canvas.height = bufferH;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  sprite.draw(ctx, width / 2, height * 0.94, height * 0.82);
}

function tick(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  sprite.update(dt);
  drawPreview();
  rafId = requestAnimationFrame(tick);
}

function stopLoop() {
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = null;
}

async function startLoop() {
  if (!sprite) return;
  await (spriteReady ??= sprite.load());
  // A tela pode ter saído durante o carregamento
  if (!active || rafId !== null) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(tick);
}

export const HeroSelectUI = {
  // callbacks: { onStart({ heroId, heroName, biomeOrderMode }), onContinue(), onCodex(), onTitleClick() }
  mount(el, handlers = {}) {
    stopLoop();
    root = el;
    callbacks = handlers;
    injectStyles();
    root.innerHTML = template();

    const bg = ASSETS.ui.bg_menu_crypt;
    const gradient = 'radial-gradient(ellipse at 50% 20%, #241a17 0%, #0b0908 70%)';
    // Se a imagem faltar ou falhar, o gradiente de baixo aparece
    root.style.background = bg ? `url('${bg}') center / cover, ${gradient}` : gradient;

    const pick = (selector) => root.querySelector(selector);
    refs = {
      title: pick('.game-title'),
      canvas: pick('.hero-preview'),
      name: pick('.name-input'),
      order: pick('[data-ref="order"]'),
      start: pick('[data-ref="start"]'),
      continue: pick('[data-ref="continue"]'),
      codex: pick('[data-ref="codex"]'),
      tree: pick('[data-ref="tree"]'),
      record: pick('[data-ref="record"]'),
      fullscreen: pick('[data-ref="fullscreen"]'),
      landscape: pick('[data-ref="landscape"]'),
      toast: pick('[data-ref="toast"]'),
    };

    refs.title.addEventListener('click', () => callbacks.onTitleClick?.());
    refs.title.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      callbacks.onTitleClick?.();
    });
    refs.order.addEventListener('change', () => updatePrefs({ biomeOrderMode: refs.order.value }));
    refs.start.addEventListener('click', start);
    refs.name.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') start();
    });
    refs.continue.addEventListener('click', () => callbacks.onContinue?.());
    refs.codex.addEventListener('click', () => callbacks.onCodex?.());
    refs.tree.addEventListener('click', () => callbacks.onOpenSkillTree?.());

    refs.fullscreen.addEventListener('click', () => runDisplayToggle(toggleFullscreen));
    refs.landscape.addEventListener('click', () => runDisplayToggle(toggleLandscape));
    refreshDisplayButtons();

    sprite = createSprite();
    spriteReady = null;
    refresh();
  },

  onEnter() {
    if (!root) return;
    active = true;
    refresh();
    refreshDisplayButtons();
    document.addEventListener('fullscreenchange', refreshDisplayButtons);
    document.addEventListener('webkitfullscreenchange', refreshDisplayButtons);
    startLoop();
  },

  onLeave() {
    active = false;
    stopLoop();
    document.removeEventListener('fullscreenchange', refreshDisplayButtons);
    document.removeEventListener('webkitfullscreenchange', refreshDisplayButtons);
  },
};
