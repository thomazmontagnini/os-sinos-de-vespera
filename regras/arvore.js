// Árvore do Guerreiro (spec 19): os pontos, as ligações, a rota, pegar, trocar, tirar e a leitura do salvo. Sem desenho.
// O que está pego é um objeto { id: valor }, como vai para o salvo: 'F', 'D' ou 'I' num ponto de atributo, 1 num de efeito.
// Nada aqui muda o objeto recebido: pegar, trocar e tirar devolvem outro. Quem aplica no herói é combate.js; os números estão no config.js.
export const ATRIBUTOS = { F: 'forca', D: 'destreza', I: 'inteligencia' };
export const COMECO = 'gES';
const SUGERIDO = 'F';                    // o atributo de quem está do lado do Guerreiro

// Só passivas. Posições do esboço aprovado, com os ramos em losango para nenhuma linha cruzar outra. tipo: 'comeco', 'atributo', 'efeito' ou 'breve' (aparece, mas não se pega nem atravessa)
export const PONTOS = {};
const poe = (tipo, lista) => { for (const [id, x, y, nome] of lista) PONTOS[id] = { id, x, y, tipo, ...(nome && { nome }) }; };
poe('comeco', [[COMECO, 2, 543, 'Guerreiro']]);
poe('atributo', [
  ['sES-1', 91, 739], ['sES-1b', 181, 851], ['sES1', -91, 739], ['sES1b', -181, 851], ['i5', 266, 991], ['i6', 0, 1056], ['i7', -266, 991],
  ['m10', 435, 1622], ['m11', 230, 1750], ['m12', 0, 1766], ['m13', -230, 1750], ['m14', -435, 1622],
]);
poe('efeito', [
  ['cES1S', 280, 1126, 'Guarda da Ponte'], ['cES1D', 392, 1230, 'Ombro de pedra'], ['cES1E', 168, 1230, 'Bagagem leve'], ['cES1A', 280, 1340, 'Escudo da Várzea'],
  ['cES1P', 405, 1440, 'Giro de amparo'], ['cES1B', 155, 1440, 'Praça aberta'], ['cES1T', 280, 1510, 'Rebites'],
  ['cES2S', -280, 1126, 'Esgrimista da Forja'], ['cES2D', -168, 1230, 'Fio da têmpera'], ['cES2E', -392, 1230, 'Tempo de bigorna'],
  ['cES2A', -280, 1340, 'Lâmina do Rebate'], ['cES2P', -155, 1440, 'Limalha viva'], ['cES2B', -405, 1440, 'Círculo de duelo'],
]);
poe('breve', [
  ['cES2T', -280, 1510],
]);
// só estes entram em conta; o começo já é do herói
export const ABERTOS = Object.values(PONTOS).filter((p) => p.tipo === 'atributo' || p.tipo === 'efeito').map((p) => p.id);
const aberto = (id) => Object.hasOwn(PONTOS, id) && (PONTOS[id].tipo === 'atributo' || PONTOS[id].tipo === 'efeito');

// [de, até, curva]: quanto a linha arqueia, em fração do comprimento
export const LIGACOES = [
  ['gES', 'sES-1', -0.12], ['sES-1', 'sES-1b', -0.1], ['sES-1b', 'i5', -0.08], ['gES', 'sES1', 0.12], ['sES1', 'sES1b', 0.1], ['sES1b', 'i7', 0.08],
  ['i5', 'i6', 0.07], ['i6', 'i7', 0.07], ['m10', 'm11', 0.05], ['m11', 'm12', 0.05], ['m12', 'm13', 0.05], ['m13', 'm14', 0.05],
  ['cES1S', 'i5', 0.04], ['cES1P', 'm10', 0.1], ['cES1B', 'm11', -0.1], ['cES2S', 'i7', 0.04], ['cES2P', 'm13', 0.1], ['cES2B', 'm14', -0.1],
  // cada ramo é um losango: o primeiro ponto abre em dois, que se juntam no do meio e descem cada um para a estrada
  ...[1, 2].flatMap((r) => [['S', 'D', 0.1], ['S', 'E', -0.1], ['D', 'P', -0.05], ['E', 'B', 0.05], ['D', 'A', 0.1], ['E', 'A', -0.1]].map(([a, b, c]) => [`cES${r}${a}`, `cES${r}${b}`, c])),
  ['cES1A', 'cES1T', 0],
];
const VIZINHOS = Object.fromEntries(Object.keys(PONTOS).map((id) => [id, []]));
for (const [a, b] of LIGACOES) { VIZINHOS[a].push(b); VIZINHOS[b].push(a); }
export const vizinhos = (id) => VIZINHOS[id];

export const pego = (tem, id) => Object.hasOwn(tem, id);
export const quantos = (tem) => Object.keys(tem).length;

// O caminho mais curto do que já é seu até o ponto, com ele no fim; [] se já é seu, null se não se chega
export function rota(tem, alvo) {
  if (pego(tem, alvo) || alvo === COMECO) return [];
  if (!aberto(alvo)) return null;
  const fila = [COMECO, ...Object.keys(tem)], pai = Object.fromEntries(fila.map((id) => [id, null]));
  for (let i = 0; i < fila.length; i++) {
    if (fila[i] === alvo) {
      const volta = [];
      for (let id = alvo; pai[id] !== null; id = pai[id]) volta.unshift(id);
      return volta;
    }
    for (const id of VIZINHOS[fila[i]]) if (!(id in pai)) { pai[id] = fila[i]; fila.push(id); }
  }
  return null;
}

const valorNovo = (id) => (PONTOS[id].tipo === 'atributo' ? SUGERIDO : 1);
const letraVale = (letra) => typeof letra === 'string' && Object.hasOwn(ATRIBUTOS, letra);

// Pega o ponto e o caminho até ele. letra: o atributo do ponto clicado; no caminho vai o sugerido. null se não dá
export function pega(tem, alvo, livres, letra = SUGERIDO) {
  const r = rota(tem, alvo);
  if (!r?.length || r.length > livres || !letraVale(letra)) return null;
  const novo = { ...tem };
  for (const id of r) novo[id] = valorNovo(id);
  if (PONTOS[alvo].tipo === 'atributo') novo[alvo] = letra;
  return novo;
}

// Troca o atributo de um ponto já pego, e só dele
export function troca(tem, id, letra) {
  if (!pego(tem, id) || PONTOS[id].tipo !== 'atributo' || !letraVale(letra)) return null;
  return { ...tem, [id]: letra };
}

// Quem sai junto se este sair: ele e os que ficam sem ligação com o começo
export function saem(tem, id) {
  if (!pego(tem, id)) return [];
  const ficam = new Set([COMECO]), fila = [COMECO];
  while (fila.length) for (const v of VIZINHOS[fila.pop()]) if (v !== id && pego(tem, v) && !ficam.has(v)) { ficam.add(v); fila.push(v); }
  return Object.keys(tem).filter((i) => !ficam.has(i));
}

export function solta(tem, id) {
  const fora = saem(tem, id);
  return fora.length ? Object.fromEntries(Object.entries(tem).filter(([i]) => !fora.includes(i))) : null;
}

// Pontos de Força, Destreza e Inteligência que a árvore dá
export function somaArvore(cfg, tem) {
  const soma = { forca: 0, destreza: 0, inteligencia: 0 };
  for (const [id, v] of Object.entries(tem)) if (PONTOS[id].tipo === 'atributo') soma[ATRIBUTOS[v]] += cfg.arvore.cada;
  return soma;
}

// Lê o campo do salvo: fica só o que podia existir, ligado ao começo e dentro do total. descartou: true se saiu algum ponto.
export function leArvore(total, escrito) {
  if (escrito === undefined) return { arvore: {}, descartou: false };
  if (escrito === null || typeof escrito !== 'object' || Array.isArray(escrito)) return { arvore: {}, descartou: true };
  const todos = Object.entries(escrito), valem = todos.filter(([id, v]) => aberto(id) && (PONTOS[id].tipo === 'atributo' ? letraVale(v) : v === 1));
  const arvore = {};
  // na ordem em que foram escritos, cada um depois de alguém a que se liga
  for (let achou = true; achou && quantos(arvore) < total;) {
    const proximo = valem.find(([id]) => !pego(arvore, id) && VIZINHOS[id].some((v) => v === COMECO || pego(arvore, v)));
    achou = !!proximo;
    if (proximo) arvore[proximo[0]] = proximo[1];
  }
  return { arvore, descartou: quantos(arvore) !== todos.length };
}
