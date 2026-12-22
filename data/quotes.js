// Frases do narrador
export const DEATH_QUOTES = {
  slime: [
    'Dissolvido pela mais humilde das criaturas. O orgulho arde mais que o ácido.',
    'O aço se corrói, a carne cede, e do bravo resta apenas uma mancha sobre a pedra.',
    'Não houve glória nem duelo, apenas a fome lenta e paciente do lodo.',
  ],
  morto_vivo: [
    'Os mortos não odeiam. Apenas acolhem mais um em suas fileiras.',
    'Garras imundas, correntes arrastadas... e um novo hóspede para a escuridão sem fim.',
    'Aquilo que já morreu não conhece cansaço. Você, infelizmente, conhecia.',
  ],
  esqueleto: [
    'Uma lâmina enferrujada, empunhada por ossos sem nome, encerra mais uma linhagem.',
    'O guerreiro tombou diante do que um dia também foi guerreiro. Eis o destino de todos.',
    'Entre o ranger dos ossos, ouve-se algo parecido com uma risada.',
  ],
  espectro: [
    'O frio atravessa a carne e leva consigo aquilo que nenhum aço pode defender.',
    'Um sussurro, um toque, e a chama da vida se apaga sem deixar fumaça.',
    'Como ferir o que já não possui corpo? Como salvar o que já não possui esperança?',
  ],
  armadura_viva: [
    'Ferro sem alma, golpe sem piedade. A muralha avançou, e o homem se partiu.',
    'Não havia ninguém dentro da armadura. Nem rosto para suplicar, nem coração para comover.',
    'O estrondo ecoa pelos salões: metal triunfante sobre ossos estilhaçados.',
  ],
  gargula_pilar: [
    'A pedra suportou o teto por mil anos. Suportar o seu peso, por um instante, foi nada.',
    'Aquilo que parecia ornamento abriu os olhos, e a abóbada reclamou mais um corpo.',
    'Esmagado sob a paciência do granito, que não sente pressa nem remorso.',
  ],
  turiferario_ruinas: [
    'O incenso sobe, a cinza desce, e a sua missa fúnebre termina antes da primeira prece.',
    'Ele balançou o turíbulo como quem abençoa. Era, afinal, uma extrema-unção.',
    'Caveiras em brasa iluminaram as ruínas por um momento. Depois, apenas fuligem.',
  ],
  tecela_mortalha: [
    'Fio por fio, a mortalha foi tecida. A medida era exatamente a sua.',
    'O casulo se fecha, macio como um berço e silencioso como um túmulo.',
    'Quanto mais lutou, mais se enredou. A tecelã agradece o entusiasmo.',
  ],
  default: [
    'A torre reclama o que sempre foi seu.',
    'Mais uma tocha se apaga nas profundezas, e a escuridão não sente falta da luz.',
    'A coragem trouxe você até aqui. Ela não o levará de volta.',
  ],
};

export const UI_QUOTES = {
  critical: [
    'Um golpe magnífico! A própria escuridão recua!',
    'Precisão implacável: a carne se abre como um pergaminho velho.',
    'Eis o instante em que o destino hesita, e o aço decide!',
  ],
  dodge: [
    'O golpe encontra apenas o ar e a frustração.',
    'Um passo ao lado, e a morte erra o seu convidado.',
    'Ágil como a sombra que a tocha não alcança.',
  ],
  newBiome: [
    'As paredes mudam, mas a fome que habita nelas permanece.',
    'Um novo abismo se revela. O anterior era misericordioso em comparação.',
    'Desça com cautela: aqui o silêncio tem dentes.',
  ],
  milestone: [
    'Dez andares vencidos. Saboreie o fôlego, pois ele é emprestado.',
    'A vontade endurece a cada degrau descido. Que ela não se quebre.',
    'Um marco na escuridão: poucos chegaram tão fundo, menos ainda retornaram.',
  ],
  victory: [
    'O centésimo andar silencia. Onde tantos apodreceram, você permaneceu de pé.',
    'O abismo, enfim, desvia o olhar. Que a luz ainda o reconheça lá em cima.',
    'Vitória! Mas lembre-se: a torre é paciente, e não esquece quem a humilhou.',
  ],
};

export function pickRandomQuote(list) {
  if (!list?.length) return '';
  return list[Math.floor(Math.random() * list.length)];
}
