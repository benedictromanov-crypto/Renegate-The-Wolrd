import { ASSETS } from '../config/assetsManifest.js';

const QUOTES = [
  'A torre não esquece. Apenas coleciona.',
  'Seu nome ecoa uma vez, depois silencia.',
  'O abismo sempre cobra o que empresta.',
  'Mais um degrau pintado de vermelho.',
  'A coragem foi real. O fim, também.',
];

const CSS = `
.death{position:relative;min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:radial-gradient(circle,#2a0507,#000 75%);color:#d8cbb0;text-align:center;animation:death-fade 1.6s ease both}
.death__killer{max-width:min(320px,80%);max-height:40vh;object-fit:contain;filter:drop-shadow(0 0 28px #8b0f14)}
.death__divider{max-width:min(360px,80%)}
.death__quote{color:#c9a227;font-style:italic;font-size:1.25rem;margin:0}
.death__stats{display:grid;grid-template-columns:auto auto;gap:4px 18px;margin:0;text-align:left}
.death__stats dt{opacity:.65}.death__stats dd{margin:0}
.death__badge{border:1px solid #c9a227;color:#c9a227;padding:4px 12px;letter-spacing:.08em}
.death__actions{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
.death__actions button{padding:10px 22px;background:#1a0b0c;color:#d8cbb0;border:1px solid #8b0f14;cursor:pointer}
.death__actions button:hover,.death__actions button:focus-visible{background:#8b0f14}
.death [hidden]{display:none}
@keyframes death-fade{0%{opacity:0;filter:brightness(0)}45%{opacity:1;filter:brightness(.4) sepia(1) saturate(8) hue-rotate(-40deg)}100%{filter:none}}
@media (prefers-reduced-motion:reduce){.death{animation:none}}
`;

function injectStyle() {
  if (document.getElementById('death-ui-style')) return;
  const style = document.createElement('style');
  style.id = 'death-ui-style';
  style.textContent = CSS;
  document.head.append(style);
}

function node(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

function image(className, src, alt) {
  const img = node('img', className);
  img.alt = alt;
  if (src) img.src = src;
  else img.hidden = true;
  img.addEventListener('error', () => { img.hidden = true; });
  return img;
}

export class DeathUI {
  constructor() {
    this.el = null;
    this.handlers = {};
  }

  mount(el, { onRestart, onCodex } = {}) {
    this.el = el;
    this.handlers = { onRestart, onCodex };
    injectStyle();
  }

  onEnter(deathData = {}) {
    if (!this.el) return;
    const {
      killerImage, heroName, floor, biomeName, killerName,
      turns, kills, crits, isNewCodex,
    } = deathData;

    const root = node('div', 'death');
    const divider = ASSETS.ui?.divider_ornate ?? ASSETS.divider_ornate;

    const stats = node('dl', 'death__stats');
    const rows = [
      ['Herói', heroName ?? '—'],
      ['Andar', floor ?? '—'],
      ['Bioma', biomeName || 'Torre Abissal'],
      ['Algoz', killerName ?? '—'],
      ['Turnos', turns ?? 0],
      ['Abates', kills ?? 0],
      ['Críticos', crits ?? 0],
    ];
    for (const [label, value] of rows) {
      stats.append(node('dt', '', label), node('dd', '', String(value)));
    }

    const actions = node('div', 'death__actions');
    const restart = this.#button('NOVA DESCIDA', () => this.handlers.onRestart?.());
    actions.append(restart, this.#button('VER CÓDICE', () => this.handlers.onCodex?.()));

    root.append(
      image('death__killer', killerImage, killerName ?? 'Algoz'),
      image('death__divider', typeof divider === 'string' ? divider : divider?.src, ''),
      node('p', 'death__quote', QUOTES[Math.floor(Math.random() * QUOTES.length)]),
      stats,
    );
    if (isNewCodex) root.append(node('span', 'death__badge', 'NOVA MORTE REGISTRADA NO CÓDICE'));
    root.append(actions);

    this.el.replaceChildren(root);
    restart.focus({ preventScroll: true });
  }

  #button(label, onClick) {
    const b = node('button', '', label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
}
