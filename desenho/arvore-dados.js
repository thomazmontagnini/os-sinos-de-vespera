// O que só o desenho da árvore usa (spec 19): cores, nomes dos ramos, torres e a margem fechada. Os pontos e as ligações estão em regras/arvore-pontos.js.
import { COMECOS } from '../regras/arvore-pontos.js';

const CORES = { gES: '#b98a52', gLA: '#a8483c', gAR: '#6f8f4e', gAS: '#8a5a86', gMG: '#6a78b8', gAC: '#c9ab6a' };
// [id, x, y, nome, cor]
export const CLASSES = COMECOS.map((c) => [...c, CORES[c[0]]]);

// [id, classe, nome, sobre, x, y do meio]
export const RAMOS = [
  ['cES1', 'gES', 'Guarda da Ponte', 'Proteger e interceptar', 313, 1336],
  ['cES2', 'gES', 'Esgrimista da Forja', 'Bloqueio e contra-ataque', -313, 1336],
  ['cLA1', 'gLA', 'Ponta de Balsa', 'Perfuração em linha e distância ideal', 1313, 397],
  ['cLA2', 'gLA', 'Vigia do Vau', 'Controle de passagem e cobertura', 1000, 939],
  ['cAR1', 'gAR', 'Batedora do Estuário', 'Precisão a distância', -1313, -397],
  ['cAR2', 'gAR', 'Tecelã de Redes', 'Armadilhas e controle de rotas', -1000, -939],
  ['cAS1', 'gAS', 'Corta-Lacres', 'Explosão em um alvo marcado', -1000, 939],
  ['cAS2', 'gAS', 'Fio de Sombra', 'Cortes persistentes e mobilidade', -1313, 397],
  ['cMG1', 'gMG', 'Fundidor de Ecos', 'Explosão e dano contínuo', -313, -1336],
  ['cMG2', 'gMG', 'Cartógrafo da Bruma', 'Dano em área e concentração de alvos', 313, -1336],
  ['cAC1', 'gAC', 'Cuidador da Ronda', 'Cura direta e prevenção', 1000, -939],
  ['cAC2', 'gAC', 'Cantor do Cais', 'Apoio ofensivo e cura em área', 1313, -397],
];

// [id, x, y, nome, tema, cor]
export const TORRES = [
  ['varzea', 2330, 0, 'Torre da Várzea', 'Cura e volta para casa', '#d8a24a'],
  ['hortas', 1648, 1648, 'Agulha das Hortas', 'Vida e raízes', '#7f9a4e'],
  ['bandeiras', 0, 2330, 'Torre das Bandeiras', 'Escudo e comando', '#d58173'],
  ['sal', -1648, 1648, 'Campanário do Sal', 'Golpe crítico e reflexo', '#c9c6b8'],
  ['mare', -2330, 0, 'Farol de Maré', 'Passo, alcance e esquiva', '#5b93a0'],
  ['escoria', -1648, -1648, 'Torre da Escória', 'Fogo e golpe pesado', '#c4622d'],
  ['neves', 1648, -1648, 'Mirante das Neves', 'Frio, tempo e skills', '#9fb6cf'],
];

// margem fechada: [id, x, y, tamanho]
export const NORTE = { x: 0, y: -2330, texto: 'Os mapas do reino param nesta margem.' };
export const DO_NORTE = [
  ['norte0', 0, -1930, 1], ['norte1', 160, -2042, 1], ['norte2', 272, -2210, 2], ['norte3', 248, -2410, 1], ['norte4', 100, -2538, 1],
  ['norte5', -80, -2550, 2], ['norte6', -208, -2430, 1], ['norte7', -208, -2270, 1], ['norte8', -88, -2170, 2], ['norte9', 60, -2210, 1],
  ['norte10', 20, -2362, 2], ['norte11', -160, -2030, 1],
];

export const LINHAS_DO_NORTE = [
  ['norte0', 'norte1'], ['norte1', 'norte2', -0.05], ['norte2', 'norte3', 0.05], ['norte3', 'norte4'], ['norte4', 'norte5', -0.05],
  ['norte5', 'norte6', 0.05], ['norte6', 'norte7'], ['norte7', 'norte8', -0.05], ['norte8', 'norte9', 0.05], ['norte9', 'norte10'],
  ['norte0', 'norte11', 0.05], ['norte11', 'norte7', -0.05],
];
