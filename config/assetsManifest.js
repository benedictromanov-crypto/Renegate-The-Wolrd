// Manifesto de assets do Abyssal Tower (nomes idênticos aos do repositório: maiúsculas e espaços contam)
const UI = 'assets/ui/';
const HERO = 'assets/hero/';
const SKILLS = 'assets/skills/';
const VFX = 'assets/vfx/';
const ENEMIES = 'assets/enemies/';
const DEATHS = 'assets/deaths/';
const BIOMES = 'assets/biomes/';

// Sequência <dir>/01.png ... NN.png
const makeSeq = (dir, count = 12) =>
  Array.from({ length: count }, (_, i) => `${dir}/${String(i + 1).padStart(2, '0')}.png`);

export const ASSETS = {
  ui: {
    panel_stone_grid: `${UI}Trilha_Fundo.jpg`,
    panel_ornate_wide: `${UI}Log_Panel.png`,
    bar_slate_wide: `${UI}Hud_Panel.jpg`,
    bar_thin_dark: `${UI}Top_Banner.png`,
    divider_ornate: `${UI}Divider.png`,
    frame_square_hollow: `${UI}Portrait_Frame.png`,
    slot_square_ornate: `${UI}Slot_Frame.png`,
    bar_frame_hollow: `${UI}Hp_Frame.png`,
    torch_idle: `${UI}Tocha_icon.png`,
    icons_stats_strip: `${UI}Icon_Stats.png`,
    icons_equip_slots: `${UI}Equip_Slots.png`,
    icons_combat_skull: `${UI}Turn_Icon.png`,
    icons_descend_chevrons: `${UI}Marcador_Turno.png`,
    icon_chevron_up: `${UI}Turn_Marker.png`,
    icons_medallions: `${UI}Floor_Nodes.png`,
    bg_menu_crypt: null, // opcional, ainda sem arquivo
  },
  hero: {
    portrait: `${HERO}bastard_portrait.png`,
    idle: Array.from({ length: 12 }, (_, i) => `${HERO}bastard_idle_${String(i + 1).padStart(2, '0')}.png`),
  },
  skills: {
    bastard_skill_perfurar: makeSeq(`${SKILLS}bastardo_perfurar`),
    perfurar_escudo: `${UI}Attack_Perfurar.png`,
    perfurar_armadura: `${UI}Skill_Perfurar_Icone.png`,
  },
  vfx: {
    vfx_perfurar_hit: `${VFX}skill_perfurar_vfx.png`,
    vfx_slime_acid: `${VFX}skill_corrosive_acid_vfx.png`,
    vfx_espectro_drain: `${VFX}skill_soul_slash_vfx.png`,
    vfx_vault_breaker: `${VFX}vault_breaker_spike_eruption_vfx.png`,
    vfx_ashen_flare: `${VFX}ashen_skull_flare_vfx.png`,
    vfx_crimson_volley: `${VFX}burial_cocoon_crimson_thread_volley_vfx.png`,
  },
  // Idle em assets/enemies/<id>/ e ataque em assets/skills/<id>/ (sem fallback)
  enemies: {
    slime: { idle: makeSeq(`${ENEMIES}slime`), attack: makeSeq(`${SKILLS}slime`) },
    morto_vivo: { idle: makeSeq(`${ENEMIES}morto_vivo`), attack: makeSeq(`${SKILLS}morto_vivo`) },
    espectro: { idle: makeSeq(`${ENEMIES}espectro`), attack: makeSeq(`${SKILLS}espectro`) },
    esqueleto: { idle: makeSeq(`${ENEMIES}esqueleto`), attack: makeSeq(`${SKILLS}esqueleto`) },
    armadura_viva: { idle: makeSeq(`${ENEMIES}armadura_viva`), attack: makeSeq(`${SKILLS}armadura_viva`) },
    gargula_pilar: { idle: makeSeq(`${ENEMIES}gargula_pilar`), attack: makeSeq(`${SKILLS}gargula_pilar`) },
    turiferario_ruinas: { idle: makeSeq(`${ENEMIES}turiferario_ruinas`), attack: makeSeq(`${SKILLS}turiferario_ruinas`) },
    tecela_mortalha: { idle: makeSeq(`${ENEMIES}tecela_mortalha`), attack: makeSeq(`${SKILLS}tecela_mortalha`) },
  },
  deaths: {
    slime: `${DEATHS}slime_bastard_death.jpg`,
    morto_vivo: `${DEATHS}undead_bastard_death.jpg`,
    espectro: `${DEATHS}sombra_bastard_death.jpg`,
    esqueleto: `${DEATHS}skeleton_bastard_death.jpg`,
    armadura_viva: `${DEATHS}live_armor_bastard_death.jpg`,
    gargula_pilar: `${DEATHS}the_living_pillar_gargoyle_bastard_death.jpg`,
    turiferario_ruinas: `${DEATHS}the_ruin_censer_bearer_bastard_death.jpg`,
    tecela_mortalha: `${DEATHS}the_shroud_weaver_arachnid_bastard_death.jpg`,
  },
  biomes: Object.fromEntries(
    [
      'b01_ruinas', 'b02_esgotos', 'b03_ossario', 'b04_floresta', 'b05_prisao',
      'b06_forjas', 'b07_catedral', 'b08_arquivo', 'b09_carne', 'b10_coracao',
    ].map((id) => [id, `${BIOMES}${id}.jpg`]),
  ),
};

// As imagens PNG já têm transparência, por isso cleanWhiteBg fica desligado
const sheet = (cols, rows, fps) => ({
  cols,
  rows,
  totalFrames: cols * rows,
  fps,
  cleanWhiteBg: false,
});

// VFX: 32 frames em grade 8x4; herói e inimigos: 12 PNGs avulsos
const enemyIdle = () => ({
  mode: 'frames', totalFrames: 12, fps: 1, aspect: 1, crossfade: true, cleanWhiteBg: true,
});
const enemyAttack = () => ({
  mode: 'frames', totalFrames: 12, fps: 14, aspect: 1, crossfade: false, cleanWhiteBg: true,
});
const fxSheet = () => sheet(8, 4, 24);

// Tiras de ícones estáticos (fps 0)
const strip = (cols) => sheet(cols, 1, 0);

export const SPRITE_META = {
  torch_idle: sheet(4, 1, 8),
  icons_stats_strip: { ...strip(8), order: ['hp', 'recurso', 'acc', 'crit', 'dmg', 'dodge', 'prot', 'spd'] },
  icons_equip_slots: { ...strip(3), order: ['weapon', 'armor', 'ring'] },
  icons_medallions: { ...strip(3), order: ['stone', 'gold', 'combat'] },
  icons_combat_skull: { ...strip(2), order: ['sword', 'skull'] },
  icons_descend_chevrons: { ...strip(2), order: ['gold', 'red'] },
  bastardo_idle: { mode: 'frames', totalFrames: 12, fps: 1, aspect: 1, cleanWhiteBg: true, crossfade: true },
  bastard_skill_perfurar: { mode: 'frames', totalFrames: 12, fps: 14, aspect: 1, crossfade: false, cleanWhiteBg: true },
  vfx_perfurar_hit: fxSheet(),
  vfx_slime_acid: fxSheet(),
  vfx_espectro_drain: fxSheet(),
  slime: enemyIdle(),
  slime_attack: enemyAttack(),
  morto_vivo: enemyIdle(),
  morto_vivo_attack: enemyAttack(),
  espectro: enemyIdle(),
  espectro_attack: enemyAttack(),
  esqueleto: enemyIdle(),
  esqueleto_attack: enemyAttack(),
  armadura_viva: enemyIdle(),
  armadura_viva_attack: enemyAttack(),
  vfx_vault_breaker: fxSheet(),
  vfx_ashen_flare: fxSheet(),
  vfx_crimson_volley: fxSheet(),
  gargula_pilar: enemyIdle(),
  gargula_pilar_attack: enemyAttack(),
  turiferario_ruinas: enemyIdle(),
  turiferario_ruinas_attack: enemyAttack(),
  tecela_mortalha: { mode: 'frames', totalFrames: 12, fps: 10, aspect: 1, crossfade: false, cleanWhiteBg: true },
  tecela_mortalha_attack: enemyAttack(),
};

export function getBiomeTriptychPath(biomeId) {
  return `${BIOMES}${biomeId}.jpg`;
}
