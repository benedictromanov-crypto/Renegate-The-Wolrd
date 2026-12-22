// Manifesto de assets do Abyssal Tower
const UI = 'assets/ui/';
const HERO = 'assets/hero/';
const SKILLS = 'assets/skills/';
const VFX = 'assets/vfx/';
const ENEMIES = 'assets/enemies/';
const DEATHS = 'assets/deaths/';

export const ASSETS = {
  ui: {
    panel_stone_grid: `${UI}panel_stone_grid.png`,
    panel_ornate_wide: `${UI}panel_ornate_wide.png`,
    bar_slate_wide: `${UI}bar_slate_wide.png`,
    bar_thin_dark: `${UI}bar_thin_dark.png`,
    divider_ornate: `${UI}divider_ornate.png`,
    frame_square_hollow: `${UI}frame_square_hollow.png`,
    slot_square_ornate: `${UI}slot_square_ornate.png`,
    bar_frame_hollow: `${UI}bar_frame_hollow.png`,
    torch_idle: `${UI}torch_idle.png`,
    icons_stats_strip: `${UI}icons_stats_strip.png`,
    icons_equip_slots: `${UI}icons_equip_slots.png`,
    icons_combat_skull: `${UI}icons_combat_skull.png`,
    icons_descend_chevrons: `${UI}icons_descend_chevrons.png`,
    icon_chevron_up: `${UI}icon_chevron_up.png`,
    icons_medallions: `${UI}icons_medallions.png`,
    bg_menu_crypt: `${UI}bg_menu_crypt.png`, // opcional
  },
  hero: {
    bastardo_portrait: `${HERO}bastardo_portrait.png`,
    bastardo_idle: `${HERO}bastardo_idle.png`,
    bastardo_attack_perfurar: `${HERO}bastardo_attack_perfurar.png`,
  },
  skills: {
    perfurar_escudo: `${SKILLS}perfurar_escudo.png`,
    perfurar_armadura: `${SKILLS}perfurar_armadura.png`,
  },
  vfx: {
    vfx_perfurar_hit: `${VFX}vfx_perfurar_hit.png`,
  },
  enemies: {
    slime: { idle: `${ENEMIES}slime_idle.png`, attack: `${ENEMIES}slime_attack.png` },
    morto_vivo: { idle: `${ENEMIES}morto_vivo_idle.png`, attack: `${ENEMIES}morto_vivo_attack.png` },
    espectro: { idle: `${ENEMIES}espectro_idle.png`, attack: `${ENEMIES}espectro_attack.png` },
    esqueleto: { idle: `${ENEMIES}esqueleto_idle.png`, attack: `${ENEMIES}esqueleto_attack.png` },
    armadura_viva: { idle: `${ENEMIES}armadura_viva_idle.png`, attack: `${ENEMIES}armadura_viva_attack.png` },
  },
  deaths: {
    slime: `${DEATHS}death_slime.png`,
    morto_vivo: `${DEATHS}death_morto_vivo.png`,
    espectro: `${DEATHS}death_espectro.png`,
    esqueleto: `${DEATHS}death_esqueleto.png`,
    armadura_viva: `${DEATHS}death_armadura_viva.png`,
  },
};

const sheet = (cols, rows, fps) => ({
  cols,
  rows,
  totalFrames: cols * rows,
  fps,
  cleanWhiteBg: true,
});

// Inimigos: grade 4x3 = 4 linhas x 3 colunas
const enemySheet = () => sheet(3, 4, 10);

export const SPRITE_META = {
  torch_idle: sheet(4, 1, 8),
  bastardo_idle: sheet(4, 1, 6),
  bastardo_attack_perfurar: sheet(5, 1, 12),
  vfx_perfurar_hit: sheet(4, 1, 14),
  slime: enemySheet(),
  morto_vivo: enemySheet(),
  espectro: enemySheet(),
  esqueleto: enemySheet(),
  armadura_viva: enemySheet(),
};

export function getBiomeTriptychPath(biomeId) {
  return `assets/biomes/${biomeId}.png`;
}
