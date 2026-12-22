import { ASSETS } from '../config/assetsManifest.js';

const CSS = `
.descent{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:radial-gradient(circle,#141012,#000 80%);color:#d8cbb0;text-align:center;animation:descent-in .8s ease both}
.descent h2{margin:0;letter-spacing:.2em;color:#c9a227}
.descent__divider{max-width:min(360px,80%);animation:descent-drop 1.2s ease both}
.descent__floor{font-size:2.2rem;margin:0}
.descent__biome{margin:0;opacity:.8}
.descent__biome--new{opacity:1;color:#c9a227;font-size:1.4rem;text-shadow:0 0 14px #8b0f14}
.descent__heal{color:#7fbf6a;margin:0}
.descent__blessing{border:1px solid #c9a227;color:#c9a227;padding:6px 14px;margin:0}
.descent__stats{display:grid;grid-template-columns:auto auto;gap:4px 18px;margin:0;text-align:left}
.descent__stats dt{opacity:.65}.descent__stats dd{margin:0}
.descent button{padding:10px 24px;background:#1a0b0c;color:#d8cbb0;border:1px solid #8b0f14;cursor:pointer}
.descent button:hover,.descent button:focus-visible{background:#8b0f14}
@keyframes descent-in{from{opacity:0}to{opacity:1}}
@keyframes descent-drop{from{opacity:0;transform:translateY(-40px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.descent,.descent__divider{animation:none}}
`;

const LABELS = {
  heroName: 'Herói',
  floor: 'Andar',
  biomeName: 'Bioma',
  hp: 'HP',
  maxHp: 'HP Máx',
  level: 'Nível',
  gold: 'Ouro',
  turns: 'Turnos',
  kills: 'Abates',
  crits: 'Críticos',
};

function injectStyle() {
  if (document.getElementById('transition-ui-style')) return;
  const style = document.createElement('style');
  style.id = 'transition-ui-style';
  style.textContent = CSS;
  document.head.append(style);
}

function node(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

function divider() {
  const asset = ASSETS.ui?.divider_ornate ?? ASSETS.divider_ornate;
  const src = typeof asset === 'string' ? asset : asset?.src;
  const img = node('img', 'descent__divider');
  img.alt = '';
  if (src) img.src = src;
  else img.hidden = true;
  img.addEventListener('error', () => { img.hidden = true; });
  return img;
}

// Andares são exibidos sempre como negativos
const depth = (floor) => `-${Math.abs(Number(floor) || 0)}`;

export class TransitionUI {
  constructor() {
    this.transitionEl = null;
    this.victoryEl = null;
    this.handlers = {};
    this.pending = false;
    this.onKey = this.#handleKey.bind(this);
  }

  mount(transitionEl, victoryEl, { onContinue, onRestart } = {}) {
    this.transitionEl = transitionEl;
    this.victoryEl = victoryEl;
    this.handlers = { onContinue, onRestart };
    injectStyle();
    document.removeEventListener('keydown', this.onKey);
    document.addEventListener('keydown', this.onKey);
  }

  showTransition(info = {}) {
    if (!this.transitionEl) return;
    const { fromFloor, toFloor, biomeName, isBiomeStart, healed, blessing } = info;
    const root = node('div', 'descent');

    root.append(
      node('h2', '', 'DESCENDO...'),
      divider(),
      node('p', 'descent__floor', `${depth(fromFloor)} → ${depth(toFloor)}`),
      node('p', `descent__biome${isBiomeStart ? ' descent__biome--new' : ''}`, biomeName || 'Torre Abissal'),
      node('p', 'descent__heal', `HP curado: +${healed ?? 0}`),
    );
    if (blessing) {
      root.append(node('p', 'descent__blessing', 'Bênção de Marco: +6 HP Máx, +1 Dano'));
    }

    const button = node('button', '', `DESCER AO ANDAR ${depth(toFloor)}`);
    button.type = 'button';
    button.addEventListener('click', () => this.#continue(info));
    root.append(button);

    this.pending = true;
    this.transitionEl.replaceChildren(root);
    button.focus({ preventScroll: true });
  }

  showVictory(summary = {}) {
    if (!this.victoryEl) return;
    this.pending = false;
    const root = node('div', 'descent');

    const stats = node('dl', 'descent__stats');
    const data = { ...summary, floor: depth(summary.floor ?? 100) };
    for (const [key, value] of Object.entries(data)) {
      if (value === null || value === undefined || typeof value === 'object') continue;
      if (!LABELS[key]) continue;
      stats.append(node('dt', '', LABELS[key]), node('dd', '', String(value)));
    }

    const button = node('button', '', 'NOVA DESCIDA');
    button.type = 'button';
    button.addEventListener('click', () => this.handlers.onRestart?.());

    root.append(node('h2', '', 'O ABISMO FOI SILENCIADO'), divider(), stats, button);
    this.victoryEl.replaceChildren(root);
    button.focus({ preventScroll: true });
  }

  getTransitionController() {
    return { onEnter: (d) => this.showTransition(d) };
  }

  getVictoryController() {
    return { onEnter: (d) => this.showVictory(d) };
  }

  #continue(info) {
    // Evita avanço duplo (clique + tecla)
    if (!this.pending) return;
    this.pending = false;
    this.handlers.onContinue?.(info);
  }

  #handleKey(e) {
    if (!this.pending || e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    const button = this.transitionEl?.querySelector('button');
    if (!button || button.getClientRects().length === 0) return;
    e.preventDefault();
    button.click();
  }
}
