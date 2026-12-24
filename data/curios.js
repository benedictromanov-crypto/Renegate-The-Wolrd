// Curios: eventos de risco entre andares (só dados e sorteio)
const CHANCE = 0.38;

const only = (text, effects) => () => ({ text, effects });
const gamble = (chance, win, lose) => () => (Math.random() < chance ? win : lose);
const choice = (label, resolve) => ({ label, resolve });

export const CURIOS = Object.freeze([
  {
    id: 'altar_sangue',
    title: 'Altar de Sangue Seco',
    story: 'A pedra escura ainda guarda o formato de quem se ajoelhou aqui. Ela tem sede.',
    choices: [
      choice('Sacrificar 20% HP', only('O altar bebe. Sua lâmina agora pesa como um juramento. +2 de Dano.', { hpPct: -0.20, dmg: 2 })),
      choice('Ignorar', only('Você vira as costas e a chama se firma. +15 de Luz.', { light: 15 })),
    ],
  },
  {
    id: 'lanterna_peregrino',
    title: 'Lanterna do Peregrino Morto',
    story: 'Dedos ressecados ainda apertam a alça. O vidro está morno.',
    choices: [
      choice('Vasculhar', gamble(0.65,
        { text: 'Óleo e pavio intactos. +40 de Luz e +1 carga de tocha.', effects: { light: 40, charges: 1 } },
        { text: 'Uma armadilha estala entre os ossos. -15% de HP.', effects: { hpPct: -0.15 } })),
      choice('Seguir em frente', only('Você poupa o morto e guarda o fôlego. +10 de Recurso.', { resource: 10 })),
    ],
  },
  {
    id: 'espelho_fendido',
    title: 'Espelho Fendido do Abismo',
    story: 'Seu reflexo pisca um instante depois de você.',
    choices: [
      choice('Encarar', gamble(0.5,
        { text: 'O reflexo revela um segredo antigo. +2 Pontos da Copa.', effects: { depthPoints: 2 } },
        { text: 'O reflexo sopra a sua chama. -20 de Luz.', effects: { light: -20 } })),
      choice('Quebrar', only('Os estilhaços vibram com força roubada. +35 de Recurso.', { resource: 35 })),
    ],
  },
  {
    id: 'fenda_fragmento',
    title: 'Fenda do Fragmento',
    story: 'Uma ferida no ar pulsa no ritmo de algo muito abaixo.',
    choices: [
      choice('Tocar', only('A Raiz responde: +1 Ponto de Boss. No próximo andar, os inimigos terão +20% de HP.', { bossPoints: 1, enemyHpMult: 1.2 })),
      choice('Selar', only('A fenda se fecha e o calor volta ao corpo. Você recupera 15% de HP.', { hpPct: 0.15 })),
    ],
  },
  {
    id: 'ultimo_heroi',
    title: 'Cadáver do Último Herói',
    story: 'Ele chegou até aqui. A armadura ainda está voltada para a descida.',
    choices: [
      choice('Saquear', only('Sob o peitoral, algo ainda sussurra.', { relic: true })),
      choice('Respeitar', only('Você fecha os olhos dele. +20% de HP e +10 de Luz.', { hpPct: 0.20, light: 10 })),
    ],
  },
  {
    id: 'confessionario',
    title: 'Confessionário de Pedra',
    story: 'Atrás da treliça, alguém respira e espera os seus pecados.',
    choices: [
      choice('Orar', only('A voz concede absolvição. +25% de HP e +15 de Luz.', { hpPct: 0.25, light: 15 })),
      choice('Profanar', only('Você arranca as oferendas, e a pedra cobra. +60 de Recurso e -15% de HP.', { resource: 60, hpPct: -0.15 })),
    ],
  },
  {
    id: 'fonte_oleo',
    title: 'Fonte de Óleo Negro',
    story: 'O líquido sobe contra a gravidade e cheira a vela apagada.',
    choices: [
      choice('Beber', only('A carne engrossa por dentro. +8 de HP máximo e -10 de Luz.', { maxHp: 8, light: -10 })),
      choice('Acender', only('A fonte inteira arde. Luz em 100 e +1 carga de tocha.', { lightSet: 100, charges: 1 })),
    ],
  },
  {
    id: 'relogio',
    title: 'Relógio Sem Ponteiros',
    story: 'Ele continua batendo, contando algo que não são horas.',
    choices: [
      choice('Girar', gamble(0.5,
        { text: 'O instante se curva a seu favor. +10% de crítico no próximo andar.', effects: { crit: 10 } },
        { text: 'Anos pesam sobre os ombros num só golpe. -15% de HP.', effects: { hpPct: -0.15 } })),
      choice('Deixar em paz', only('O tique-taque acalma o seu passo. +20 de Recurso.', { resource: 20 })),
    ],
  },
]);

export function rollCurioForFloor(floor, hasRelicDrop) {
  const depth = Math.abs(floor);
  if (hasRelicDrop || depth % 10 === 0 || depth >= 100 || Math.random() >= CHANCE) return null;
  return CURIOS[Math.floor(Math.random() * CURIOS.length)];
}
