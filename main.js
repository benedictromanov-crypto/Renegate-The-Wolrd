// Integração do Abyssal Tower v1.0.0
import { GAME_CONFIG } from './config/gameConfig.js';
import { eventBus } from './engine/eventBus.js';
import { saveProgress, clearCurrentRun, registerDeathCodex } from './engine/storage.js';
import { gameState, createHeroInstance, recordDeath, setScreen, ensureEquipment, getRunMods } from './engine/gameState.js';
import { TowerManager } from './engine/towerManager.js';
import { CombatEngine } from './engine/combatEngine.js';
import { audioManager } from './engine/audioManager.js';
import { applyEquipChange } from './engine/statusManager.js';
import { rollRelicDrop, RELICS } from './data/relics.js';
import { rollCurioForFloor } from './data/curios.js';
import { rollCampfirePacts } from './data/campfirePacts.js';
import { resetTorch, getLight, getCharges, drainTorch, rewardTorchCharge, scaleTreePoints } from './engine/lightStress.js';
import { screenManager } from './ui/screenManager.js';
import { HeroSelectUI } from './ui/heroSelectUI.js';
import { CodexUI } from './ui/codexUI.js';
import { CombatUI } from './ui/combatUI.js';
import { DeathUI } from './ui/deathUI.js';
import { TransitionUI } from './ui/transitionUI.js';
import { SkillTreeUI, getUnlockedTreeIds, awardTreePoints } from './ui/skillTreeUI.js';
import { applyTreeBonusesToHero } from './data/skillTreeData.js';
import { ENEMIES } from './data/enemies.js';
import { getBiomeInfoForFloor, buildBiomeOrder, getLawMods } from './data/biomes.js';
import { DEATH_QUOTES, pickRandomQuote } from './data/quotes.js';

const END_DELAY_MS = 800;
const WAVE_DELAY_MS = 750;
const MAX_DEPTH = Math.abs(GAME_CONFIG.floorFinal);

const $ = (id) => document.getElementById(id);
const combatEngine = new CombatEngine(CombatUI.getCombatHooks());
const deathUI = new DeathUI();
const transitionUI = new TransitionUI();

let flow = 0; // invalida operações assíncronas de fluxos abandonados
let sandbox = false; // modo debug: nada é gravado no save

function show(name, payload) {
  setScreen(name);
  return screenManager.show(name, payload);
}

// Achata os atributos que o motor lê direto no herói e nos inimigos
function normalizeHero(hero) {
  const { stats } = hero;
  ensureEquipment(hero);
  hero.maxHp ??= stats.maxHp;
  hero.hp ??= stats.hp;
  hero.dmgRange ??= [...stats.dmgRange];
  hero.dmg = hero.dmgRange; // mesma referência: a bênção de marco altera os dois
}

function abortCombat() {
  flow += 1;
  clearTimeout(combatEngine.enemyTimer);
  combatEngine.busy = false;
  gameState.combat = null;
}

function biomeInfoFor(floor) {
  gameState.biomeOrder ??= buildBiomeOrder();
  return getBiomeInfoForFloor(floor, gameState.biomeOrder);
}

const lawMods = (floor) => getLawMods(floor, gameState.biomeOrder);
const lawTreePoints = (points, floor) => Math.round(points * (lawMods(floor).treePointsMult ?? 1));

// bônus "do próximo andar": consumidos ao entrar nele, valem em todas as ondas
function applyFloorMods(data) {
  const { tower } = gameState;
  if (tower.nextFloorEnemyHpMult || tower.nextFloorCritBonus) {
    tower.floorMods = {
      floor: data.floor,
      enemyHpMult: tower.nextFloorEnemyHpMult ?? 1,
      critBonus: tower.nextFloorCritBonus ?? 0,
    };
    delete tower.nextFloorEnemyHpMult;
    delete tower.nextFloorCritBonus;
    if (!sandbox) TowerManager._saveRun();
  }
  if (tower.floorMods?.floor !== data.floor) {
    delete tower.floorMods;
    return;
  }
  data.enemy.maxHp = Math.round(data.enemy.maxHp * tower.floorMods.enemyHpMult);
  data.enemy.hp = data.enemy.maxHp;
}

const clamp = (min, max, value) => Math.min(max, Math.max(min, value));

function randomRelic(equipment) {
  const owned = new Set(Object.values(equipment).map((item) => item?.id));
  const pool = RELICS.filter((item) => item.rarity !== 'boss' && !owned.has(item.id));
  return structuredClone(pool[Math.floor(Math.random() * pool.length)] ?? null);
}

function resolveCurio(choice) {
  const { hero, tower } = gameState;
  const { text, effects: fx } = choice.resolve();
  if (fx.maxHp) {
    hero.maxHp += fx.maxHp;
    hero.hp += fx.maxHp;
  }
  if (fx.hpPct) {
    const healMult = fx.hpPct > 0 ? getRunMods().healMult : 1;
    hero.hp += Math.sign(fx.hpPct) * Math.round(hero.maxHp * Math.abs(fx.hpPct) * healMult);
  }
  hero.hp = clamp(1, hero.maxHp, hero.hp);
  if (fx.dmg) hero.dmgRange.forEach((value, i) => { hero.dmgRange[i] = value + fx.dmg; });
  if (fx.light || fx.lightSet) tower.light = clamp(0, 100, fx.lightSet ?? getLight() + fx.light);
  if (fx.charges) tower.torchCharges = clamp(0, 3, getCharges() + fx.charges);
  if (fx.resource) hero.stats.recurso = clamp(0, 100, (hero.stats.recurso ?? 0) + fx.resource);
  if (fx.enemyHpMult) tower.nextFloorEnemyHpMult = fx.enemyHpMult;
  if (fx.crit) tower.nextFloorCritBonus = fx.crit;
  const relic = fx.relic ? randomRelic(hero.equipment) : null;
  if (!sandbox) {
    if (fx.depthPoints || fx.bossPoints) {
      // o curio pertence ao andar recém-vencido (a torre já avançou)
      const wonFloor = Math.abs(tower.currentFloor) - 1;
      const scaled = { ...fx };
      for (const key of ['depthPoints', 'bossPoints']) {
        if (scaled[key]) scaled[key] = lawTreePoints(scaled[key], wonFloor);
      }
      awardTreePoints(scaled);
    }
    TowerManager._saveRun();
  }
  return {
    text: fx.relic && !relic ? 'Nada resta para saquear.' : text,
    relic,
    currentItem: relic ? hero.equipment[relic.slot] : null,
  };
}

function choosePact(pact) {
  TowerManager.applyCampfirePact(pact, { save: !sandbox });
  const { depthPoints, bossPoints } = pact.fx ?? {};
  if (!sandbox && (depthPoints || bossPoints)) awardTreePoints({ depthPoints, bossPoints });
  const { hero } = gameState;
  return `HP ${hero.hp}/${hero.maxHp} · Luz ${getLight()}`;
}

async function startEncounter(forcedEnemyId, prepared) {
  abortCombat();
  const current = flow;
  let data;
  if (prepared) {
    data = prepared;
  } else if (sandbox) {
    Object.assign(gameState.tower, { waveFloor: null, waveQueue: null, waveIndex: 1, waveTotal: 1 });
    const floor = gameState.tower.currentFloor;
    const template = ENEMIES[forcedEnemyId] ?? TowerManager.getEnemyPoolForFloor(floor);
    data = { floor, biomeInfo: biomeInfoFor(floor), enemy: TowerManager.createEnemyInstance(template, floor) };
  } else {
    data = TowerManager.prepareCurrentFloor();
    // o recorde é gravado em valor absoluto
    saveProgress({ deepestFloor: Math.abs(data.floor) });
  }
  applyFloorMods(data);
  data.enemy.dmg = data.enemy.dmgRange;
  gameState.biomeName = data.biomeInfo.biome.name;

  try {
    await CombatUI.startEncounter({ ...data, hero: gameState.hero });
  } catch (error) {
    console.error('[main] falha ao montar o combate', error);
  }
  if (current !== flow) return;
  await show('combat');
  if (current !== flow) return;
  combatEngine.startCombat(data.enemy);
}

function startRun({ heroId, heroName, biomeOrderMode }) {
  sandbox = false;
  TowerManager.startNewRun(heroId, heroName, biomeOrderMode);
  normalizeHero(gameState.hero);
  applyTreeBonusesToHero(gameState.hero, getUnlockedTreeIds());
  gameState.hero.dmg = gameState.hero.dmgRange; // a árvore recria o array
  Object.assign(gameState.tower, { kills: 0, turnsTotal: 0, critsLanded: 0 });
  resetTorch();
  TowerManager._saveRun();
  startEncounter();
}

function continueRun() {
  sandbox = false;
  if (!TowerManager.resumeSavedRun()) return;
  normalizeHero(gameState.hero);
  startEncounter();
}

function backToSelect() {
  abortCombat();
  show('select');
}

function leaveCombat() {
  // depois do fim da luta, o fluxo de vitória/morte segue sozinho
  if (!gameState.combat?.active) return;
  if (!sandbox) TowerManager._saveRun();
  backToSelect();
}

function addCombatTotals() {
  const { tower, combat } = gameState;
  tower.turnsTotal = (tower.turnsTotal ?? 0) + (combat?.turns ?? 0);
  tower.critsLanded = (tower.critsLanded ?? 0) + (combat?.critsLanded ?? 0);
}

function later(callback) {
  const current = flow;
  setTimeout(() => {
    if (current === flow) callback();
  }, END_DELAY_MS);
}

function onVictory() {
  addCombatTotals();
  const { hero, tower } = gameState;
  tower.kills = (tower.kills ?? 0) + 1;
  const fromFloor = tower.currentFloor;
  const isFinal = Math.abs(fromFloor) >= MAX_DEPTH;
  // bônus da árvore usa a luz em que a luta aconteceu; o dreno vem depois
  const bossPoints = lawTreePoints(scaleTreePoints(Math.max(1, Math.floor(Math.abs(fromFloor) / 10))), fromFloor);
  const lightBefore = getLight();
  drainTorch();
  // a lei só ajusta se houve dreno (tocha ativa)
  if (getLight() < lightBefore) {
    tower.light = clamp(0, 100, getLight() - (lawMods(fromFloor).lightDrainMod ?? 0) - getRunMods().lightDrainMod);
  }

  // ainda há inimigos no andar: sem cura e sem transição
  if (!sandbox && TowerManager.hasMoreEnemiesInFloor()) {
    CombatUI.showWaveBanner(`ONDA ${tower.waveIndex + 1}/${tower.waveTotal}!`);
    const current = flow;
    setTimeout(() => {
      if (current !== flow) return;
      const enemy = TowerManager.nextEnemyInFloor();
      startEncounter(null, { floor: fromFloor, biomeInfo: biomeInfoFor(fromFloor), enemy });
    }, WAVE_DELAY_MS);
    return;
  }
  if (!sandbox && gameState.combat?.enemy?.isMilestone) {
    awardTreePoints({ bossPoints });
  }
  if (!sandbox) rewardTorchCharge(fromFloor);

  let healed = 0;
  let blessing = false;
  if (!isFinal && !sandbox) {
    const before = hero.hp;
    TowerManager.recoverAfterVictory();
    blessing = TowerManager.applyMilestoneBoon();
    healed = hero.hp - before;
  } else if (!isFinal) {
    const before = hero.hp;
    hero.hp = Math.min(hero.maxHp, before
      + Math.round(hero.maxHp * GAME_CONFIG.combat.postCombatHealPct * (lawMods(fromFloor).healMult ?? 1) * getRunMods().healMult));
    healed = hero.hp - before;
  }

  // avança já na vitória para o save nunca repetir um andar vencido
  if (sandbox) {
    if (!isFinal) tower.currentFloor -= 1;
  } else {
    TowerManager.advanceToNextFloor();
  }

  if (isFinal) {
    const summary = {
      heroName: hero.name, floor: fromFloor, hp: hero.hp, maxHp: hero.maxHp,
      turns: tower.turnsTotal, kills: tower.kills, crits: tower.critsLanded,
    };
    later(() => {
      audioManager.play('victoryChord');
      show('victory', summary);
    });
    return;
  }

  const next = biomeInfoFor(tower.currentFloor);
  const depth = Math.abs(fromFloor);
  const relic = rollRelicDrop(fromFloor, depth % 10 === 0, hero.equipment);
  later(() => show('transition', {
    fromFloor,
    toFloor: tower.currentFloor,
    biomeName: next.biome.name,
    isBiomeStart: next.isBiomeStart,
    healed,
    blessing,
    relic,
    currentItem: relic ? hero.equipment[relic.slot] : null,
    curio: rollCurioForFloor(fromFloor, Boolean(relic)),
    pacts: depth % 10 === 0 ? rollCampfirePacts(3) : null,
  }));
}

function onHeroDeath(payload) {
  addCombatTotals();
  const { tower } = gameState;
  const floor = tower.currentFloor;
  const killer = ENEMIES[payload.killerId];
  const data = {
    ...payload,
    floor,
    biomeName: payload.biomeName || biomeInfoFor(floor).biome.name,
    killerImage: killer?.deathImage ?? payload.killerImage,
    quote: pickRandomQuote(DEATH_QUOTES[payload.killerId]) || payload.quote,
    turns: tower.turnsTotal,
    kills: tower.kills ?? 0,
    crits: tower.critsLanded,
  };

  let isNewCodex = false;
  if (!sandbox) {
    recordDeath(data);
    isNewCodex = registerDeathCodex(data);
    clearCurrentRun();
    awardTreePoints({ depthPoints: lawTreePoints(scaleTreePoints(Math.max(1, Math.floor(Math.abs(floor) / 3))), floor) });
  }
  later(() => {
    audioManager.play('deathBell');
    show('death', { ...data, isNewCodex });
  });
}

/* ---------- Debug ---------- */

const panel = $('debug-panel');

function enterSandbox(floor) {
  if (!sandbox || !gameState.hero) {
    abortCombat();
    sandbox = true;
    gameState.hero = createHeroInstance('guerreiro_bastardo', 'Debug');
    normalizeHero(gameState.hero);
    gameState.biomeOrder = buildBiomeOrder();
    gameState.tower = { currentFloor: -1, kills: 0, turnsTotal: 0, critsLanded: 0 };
    resetTorch();
  }
  gameState.tower.currentFloor = -floor;
}

function mountDebugPanel() {
  const options = Object.values(ENEMIES).map((e) => `<option value="${e.id}">${e.name}</option>`).join('');
  panel.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;max-width:240px;padding:8px;'
    + 'background:#0b0908ee;color:#e4d8c3;border:1px solid #c9a44c;font:13px Georgia,serif';
  panel.innerHTML = `
    <details open>
      <summary>DEBUG (não salva)</summary>
      <div style="display:grid;gap:6px;margin-top:6px">
        <label>Andar -<input data-d="floor" type="number" min="1" max="${MAX_DEPTH}" value="1" style="width:64px"></label>
        <button type="button" data-d="jump">Saltar para o andar</button>
        <select data-d="enemy">${options}</select>
        <button type="button" data-d="spawn">Spawnar Inimigo</button>
        <button type="button" data-d="death">Testar Morte</button>
        <button type="button" data-d="heal">Curar Herói</button>
        <button type="button" data-d="kill">Matar Herói</button>
      </div>
    </details>`;

  const field = (name) => panel.querySelector(`[data-d="${name}"]`);
  const floor = () => Math.min(MAX_DEPTH, Math.max(1, Math.abs(parseInt(field('floor').value, 10)) || 1));

  const testDeath = (enemyId) => {
    enterSandbox(floor());
    abortCombat();
    const killer = ENEMIES[enemyId];
    show('death', {
      killerId: killer.id,
      killerName: killer.name,
      killerImage: killer.deathImage,
      heroName: gameState.hero.name,
      floor: -floor(),
      biomeName: biomeInfoFor(floor()).biome.name,
      turns: 0, kills: 0, crits: 0,
      isNewCodex: false,
    });
  };

  const actions = {
    jump: () => { enterSandbox(floor()); startEncounter(); },
    spawn: () => { enterSandbox(floor()); startEncounter(field('enemy').value); },
    death: () => testDeath(field('enemy').value),
    heal: () => { if (gameState.hero) gameState.hero.hp = gameState.hero.maxHp; },
    kill: () => {
      const enemyId = gameState.combat?.enemy?.id ?? field('enemy').value;
      testDeath(enemyId);
      gameState.hero.hp = 0;
    },
  };
  panel.addEventListener('click', (event) => actions[event.target.dataset?.d]?.());
  // teclas do painel não disparam atalhos do jogo
  panel.addEventListener('keydown', (event) => event.stopPropagation());
}

function toggleDebug(force) {
  if (!panel.childElementCount) mountDebugPanel();
  panel.hidden = typeof force === 'boolean' ? !force : !panel.hidden;
}

let taps = 0;
let lastTap = 0;
function onTitleClick() {
  const now = performance.now();
  taps = now - lastTap < 600 ? taps + 1 : 1;
  lastTap = now;
  if (taps >= 5) {
    taps = 0;
    toggleDebug();
  }
}

/* ---------- Boot ---------- */

function boot() {
  HeroSelectUI.mount($('screen-select'), {
    onStart: startRun,
    onContinue: continueRun,
    onCodex: () => show('codex'),
    onOpenSkillTree: () => show('skilltree'),
    onTitleClick,
  });
  CodexUI.mount($('screen-codex'), { onBack: () => show('select') });
  SkillTreeUI.mount($('screen-skilltree'), { onBack: () => show('select') });
  CombatUI.mount($('screen-combat'), {
    onSkill: (skillId) => combatEngine.executeHeroSkill(skillId),
    onMenu: leaveCombat,
  });
  deathUI.mount($('screen-death'), { onRestart: backToSelect, onCodex: () => show('codex') });
  // Enter/Espaço = Descer já é tratado pela TransitionUI
  transitionUI.mount($('screen-transition'), $('screen-victory'), {
    onContinue: () => {
      audioManager.play('descend');
      startEncounter();
    },
    onRestart: backToSelect,
    onResolveCurio: resolveCurio,
    onPact: choosePact,
    onEquip: (relic) => {
      applyEquipChange(gameState.hero, relic);
      if (!sandbox) TowerManager._saveRun();
    },
  });

  screenManager.register('select', $('screen-select'), HeroSelectUI);
  screenManager.register('combat', $('screen-combat'), CombatUI);
  screenManager.register('transition', $('screen-transition'), transitionUI.getTransitionController());
  screenManager.register('death', $('screen-death'), deathUI);
  screenManager.register('victory', $('screen-victory'), transitionUI.getVictoryController());
  screenManager.register('codex', $('screen-codex'), CodexUI);
  screenManager.register('skilltree', $('screen-skilltree'), SkillTreeUI);

  eventBus.on('combat:victory', onVictory);
  eventBus.on('hero:death', onHeroDeath);
  eventBus.on('hit:resolved', ({ result, skill }) => {
    audioManager.play(!result.hit ? 'miss' : result.crit ? 'critHit' : skill.sfx);
  });

  // áudio só pode iniciar após gesto do usuário
  const unlock = () => audioManager.unlock();
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
  document.addEventListener('keydown', unlock, { once: true, capture: true });
  document.addEventListener('click', (event) => {
    if (event.target.closest?.('button') && !panel.contains(event.target)) audioManager.play('uiClick');
  });
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey && event.shiftKey && event.code === 'KeyD') {
      event.preventDefault();
      toggleDebug();
    }
  });

  panel.hidden = true;
  if (new URLSearchParams(location.search).get('debug') === '1') toggleDebug(true);

  show('select');
}

boot();
