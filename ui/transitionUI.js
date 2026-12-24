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

const SLOT_NAMES = { weapon: 'Arma', armor: 'Armadura', ring: 'Anel' };
const RARITY_NAMES = { common: 'Comum', cursed: 'Amaldiçoada', boss: 'Guardião' };

function relicCard(relic, current, onChoice) {
  const card = node('section', `relic-card relic-card--${relic.rarity}`);
  const list = (items, className) => {
    const ul = node('ul', className);
    ul.append(...items.map((text) => node('li', '', text)));
    return ul;
  };
  const actions = node('div', 'relic-card__actions');
  for (const [label, equip] of [['EQUIPAR', true], ['DESCARTAR', false]]) {
    const button = node('button', '', label);
    button.type = 'button';
    button.addEventListener('click', () => onChoice(equip));
    actions.append(button);
  }
  card.append(
    node('p', 'relic-card__kind', `${SLOT_NAMES[relic.slot]} · ${RARITY_NAMES[relic.rarity]}`),
    node('h3', 'relic-card__name', relic.name),
    list(relic.buffs, 'relic-buffs'),
    list(relic.curses, 'relic-curses'),
    node('p', 'relic-card__current', current ? `Substitui: ${current.name}` : 'Slot vazio'),
    actions,
  );
  return card;
}

function curioCard(curio, onChoice) {
  const card = node('section', 'curio-card');
  const actions = node('div', 'curio-card__actions');
  for (const option of curio.choices) {
    const button = node('button', '', option.label);
    button.type = 'button';
    button.addEventListener('click', () => onChoice(option), { once: true });
    actions.append(button);
  }
  card.append(node('h3', 'curio-card__title', curio.title), node('p', 'curio-card__story', curio.story), actions);
  return card;
}

function campfireSection(pacts, onPick) {
  const section = node('section', 'campfire');
  const list = node('div', 'campfire__cards');
  let decided = false;
  const decide = (pact, card) => {
    if (decided) return;
    decided = true;
    const result = pact ? onPick(pact) : null;
    for (const b of section.querySelectorAll('button')) b.disabled = true;
    card?.classList.add('is-chosen');
    skip.remove();
    section.append(node('p', 'campfire__outcome', pact
      ? `Pacto selado: ${pact.name}. ${result ?? ''}`.trim()
      : 'Você se afasta da fogueira.'));
    section.closest('.descent')?.querySelector('.descent__go:not(:disabled)')?.focus({ preventScroll: true });
  };
  for (const pact of pacts) {
    const card = node('button', 'pact-card');
    card.type = 'button';
    card.append(
      node('strong', 'pact-card__name', pact.name),
      node('span', 'pact-card__buff', pact.buff),
      node('span', pact.curse ? 'pact-card__curse' : 'pact-card__safe', pact.curse ?? 'Sem maldição'),
    );
    card.addEventListener('click', () => decide(pact, card));
    list.append(card);
  }
  const skip = node('button', 'campfire__skip', 'PULAR PACTO');
  skip.type = 'button';
  skip.addEventListener('click', () => decide(null));
  section.append(node('h3', 'campfire__title', '🔥 FOGUEIRA AMALDIÇOADA'), list, skip);
  return section;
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

  mount(transitionEl, victoryEl, { onContinue, onRestart, onEquip, onResolveCurio, onPact } = {}) {
    this.transitionEl = transitionEl;
    this.victoryEl = victoryEl;
    this.handlers = { onContinue, onRestart, onEquip, onResolveCurio, onPact };
    injectStyle();
    document.removeEventListener('keydown', this.onKey);
    document.addEventListener('keydown', this.onKey);
  }

  showTransition(info = {}) {
    if (!this.transitionEl) return;
    const { fromFloor, toFloor, biomeName, isBiomeStart, healed, blessing, relic, currentItem, curio, pacts } = info;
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
    button.className = 'descent__go';
    button.type = 'button';
    button.addEventListener('click', () => this.#continue(info));
    // obriga a decidir antes de descer
    const unlock = () => {
      button.disabled = false;
      button.focus({ preventScroll: true });
    };
    const offerRelic = (item, current) => {
      let decided = false;
      const card = relicCard(item, current, (equip) => {
        if (decided) return;
        decided = true;
        if (equip) this.handlers.onEquip?.(item);
        card.replaceChildren(node('p', 'relic-card__name', `${item.name} ${equip ? 'equipada' : 'descartada'}.`));
        unlock();
      });
      return card;
    };
    if (relic) {
      button.disabled = true;
      root.append(offerRelic(relic, currentItem));
    } else if (curio) {
      button.disabled = true;
      let resolved = false;
      const card = curioCard(curio, (option) => {
        if (resolved) return;
        resolved = true;
        const result = this.handlers.onResolveCurio?.(option);
        card.querySelector('.curio-card__actions').remove();
        if (result?.text) card.append(node('p', 'curio-card__outcome', result.text));
        if (result?.relic) card.after(offerRelic(result.relic, result.currentItem));
        else unlock();
      });
      root.append(card);
    }
    // opcional: não trava o botão de descer
    if (pacts?.length) root.append(campfireSection(pacts, (pact) => this.handlers.onPact?.(pact)));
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
    const button = this.transitionEl?.querySelector('.descent__go');
    // botões focados tratam a própria tecla
    if (e.target.closest?.('button')) return;
    if (!button || button.disabled || button.getClientRects().length === 0) return;
    e.preventDefault();
    button.click();
  }
}
