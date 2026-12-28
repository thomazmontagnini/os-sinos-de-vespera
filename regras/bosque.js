// O bosque da Vila do Moinho (spec 08): 120 x 80 m. Norte em cima (-z), leste à direita (+x); cada letra vale 2 x 2 m.
//   #  mata fechada    R  pedra       P  pinheiro    A  árvore larga
//   M  muro em ruína   C  coluna      .  chão livre
// Os lugares e os nomes são os de content/vila/locais.json; a posição de cada um segue o bosque da demo.
const PLANTA = [
  '############################################################',
  '############################################################',
  '####################################################RR######',
  '############################################################',
  '#############R...#......R########################.......####',
  '###########....R...M.......##################R...........###',
  '#######..##...................###......###................##',
  '######R....................C........R..........C..........R#',
  '#######...........C...R.......C...C......M.C..............R#',
  '#######..................M......M.........................R#',
  '######....#########.###..................................#R#',
  '######....R###############R..............................###',
  '######...#RR##############R#....##.##.M.########........####',
  '######...#################.....######...###########...######',
  '#####....################....######R....############..######',
  '####....################.....#######....###########...######',
  '###......##############R.....######R....#########R....######',
  '##...R.....R########.#.....##########...###R######...R######',
  '#............####...........#########.......#RR###...#######',
  'R..............#............R########.P...P...#......#######',
  '#...............................##R.....P.......P...########',
  '#.....A....................................P........########',
  '##..A......###...........A.......................P..RR######',
  '##R......R##R......A........................P.......########',
  '##R#....#####....R................P...P.........P.P..R######',
  '##R###R######.R.............####....P...P...P.P......#######',
  '##R#########R.......A.......##R.......P..........P.P.#######',
  '#############...A......A....###..P........P..P.......#######',
  '##############.............#####....P...P.......P.P.R#######',
  '##############.....A..................P....P.P......########',
  '###############...................P...............R#########',
  '###############.......R.....R#..#......P..P.P.P..###########',
  '################R...#...####RR####R.............#####R######',
  '#################R#####R#############R###..#.P.######...####',
  '#####################################R###RR#...##RR......###',
  '#############################################...R...R....###',
  '##############################################....R......R##',
  '###############################################........#####',
  '#################################################R##R#R#####',
  '############################################################',
];

const METADE_X = 60, METADE_Z = 40, LADO = 2;

// número fixo de 0 a 1 para cada letra: o mapa é sempre o mesmo
const acaso = (i, j, k) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

function peca(letra, i, j) {
  const x = i * LADO - METADE_X + LADO / 2, z = j * LADO - METADE_Z + LADO / 2, [a, b, c] = [0, 1, 2].map((k) => acaso(i, j, k));
  // o que fica solto no meio não segue o quadriculado
  const solta = (folga) => ({ x: x + (a - 0.5) * folga, z: z + (b - 0.5) * folga });
  switch (letra) {
    case '#': return { tipo: 'mata', x, z, larg: LADO + a * 0.3, prof: LADO + b * 0.3, alt: 1.7 + c * 1.1 };
    case 'R': return { tipo: 'pedra', x, z, larg: 1.7 + a * 0.5, prof: 1.7 + b * 0.5, alt: 0.9 + c * 1.2 };
    case 'P': return { tipo: 'pinheiro', ...solta(0.8), larg: 0.7, prof: 0.7, alt: 5 + c * 1.6 };
    case 'A': return { tipo: 'arvore', ...solta(0.6), larg: 1, prof: 1, alt: 4.6 + c };
    case 'M': return { tipo: 'ruina', ...solta(0.4), larg: c < 0.5 ? 2.6 : 0.8, prof: c < 0.5 ? 0.8 : 2.6, alt: 1.1 + b * 1.5 };
    case 'C': return { tipo: 'coluna', ...solta(0.6), larg: 0.9, prof: 0.9, alt: 1.4 + c * 2 };
    default: return null;
  }
}

const BROTO = 'broto', LOBO = 'lobo', MORCEGO = 'morcego';

export const BOSQUE = {
  metadeX: METADE_X,
  metadeZ: METADE_Z,
  inicio: { x: -52, z: 0 },
  // retângulos em ordem: vale o primeiro que contém o ponto
  lugares: [
    { id: 'trilha', nome: 'Trilha do correio', x0: -60, x1: -35, z0: -40, z1: 40 },
    { id: 'arco', nome: 'Arco dos morcegos', x0: -35, x1: 60, z0: -40, z1: -10 },
    { id: 'pinhal', nome: 'Pinhal dos assobios', x0: -3, x1: 60, z0: -10, z1: 40 },
    { id: 'clareira', nome: 'Clareira das samambaias', x0: -35, x1: -3, z0: -10, z1: 40 },
  ],
  // áreas seguras: para os bichos valem como parede
  seguras: [
    { x: -47.5, z: 0, larg: 25, prof: 80 },             // a trilha inteira
    { x: 45.5, z: -26, larg: 29, prof: 28 },            // em volta da escada da cripta
  ],
  escada: { x: 43, z: -29.5 },                          // onde se para na frente da porta fechada
  // segundos: a caça só volta a um bicho abatido há menos que isto se não houver outro (senão ficaria no primeiro grupo)
  ronda: 120,
  // caminhos de terra, só desenho: [largura, pontos]
  caminhos: [
    [2.6, [[-60, -2], [-44, 0], [-30, 1], [-14, -1], [-1, -14], [5, -19], [18, -19], [34, -20], [43, -29]]],
    [1.5, [[-46, -1], [-45, -12], [-43, -23], [-33, -25], [-18, -26], [-8, -24], [5, -19]]],
    [1.5, [[-14, 0], [-4, 6], [10, 6], [28, 5], [40, 3], [44, -4], [47, -10], [46, -15], [43, -27]]],
  ],
  // [x, z, 'manso' ou '', tipo]. Mansos: os três brotos mais perto da trilha
  lobos: [
    [-26, 5, 'manso', BROTO], [-24.4, 6.2, 'manso', BROTO], [-23, 17, 'manso', BROTO],
    [-13, 8, '', BROTO], [-11.6, 9.2, '', BROTO], [-13.8, 10, '', BROTO], [-9, 21, '', BROTO], [-7.5, 20, '', BROTO],
    [12.5, 2.5, '', LOBO], [13.8, 3.3, '', LOBO], [24, 9, '', LOBO], [25.6, 10, '', LOBO], [24.2, 11.6, '', LOBO],
    [13, 22, '', LOBO], [14.4, 23, '', LOBO], [48, 30, '', LOBO], [49.4, 31.2, '', LOBO],
    [-21, -26, '', MORCEGO], [-19.6, -25, '', MORCEGO], [-3, -20, '', MORCEGO], [-1.6, -19, '', MORCEGO],
    [16, -21, '', MORCEGO], [17.4, -20, '', MORCEGO], [16.8, -22.4, '', MORCEGO],
  ],
  blocos: [
    ...PLANTA.flatMap((linha, j) => [...linha].map((letra, i) => peca(letra, i, j)).filter(Boolean)),
    { tipo: 'placa', x: -49, z: -4, larg: 0.4, prof: 0.4, alt: 2.2 },
    // entrada da cripta, fechada
    { tipo: 'porta', x: 43, z: -31.7, larg: 3, prof: 1, alt: 3.6 },
    { tipo: 'pilar', x: 40.8, z: -31.5, larg: 1.4, prof: 1.4, alt: 4.6 }, { tipo: 'pilar', x: 45.2, z: -31.5, larg: 1.4, prof: 1.4, alt: 4.6 },
    // canto escondido: tronco caído
    { tipo: 'tora', x: 51.6, z: 28.4, larg: 3.4, prof: 1, alt: 1 },
  ],
};
