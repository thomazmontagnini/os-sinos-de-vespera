// Árvore do Guerreiro (spec 19): os pontos, as ligações, a rota, pegar, trocar, tirar e a leitura do salvo. Sem desenho.
// O que está pego é um objeto { id: valor }, como vai para o salvo: 'F', 'D' ou 'I' num ponto de atributo, 1 num de efeito.
// Nada aqui muda o objeto recebido: pegar, trocar e tirar devolvem outro. Quem aplica no herói é combate.js; os números estão no config.js.
export const ATRIBUTOS = { F: 'forca', D: 'destreza', I: 'inteligencia' };
export const COMECO = 'gES';
const SUGERIDO = 'F';                    // o atributo de quem está do lado do Guerreiro

// Posições e curvas do esboço aprovado. tipo: 'comeco', 'atributo', 'efeito' ou 'breve' (não se pega nem atravessa)
export const PONTOS = {};
const poe = (tipo, lista) => { for (const [id, x, y, nome] of lista) PONTOS[id] = { id, x, y, tipo, ...(nome && { nome }) }; };
poe('comeco', [[COMECO, 2, 543, 'Guerreiro']]);
poe('atributo', [
  ['sES-1', 91, 739], ['sES-1b', 181, 851], ['sES1', -91, 739], ['sES1b', -181, 851], ['i5', 266, 991], ['i6', 0, 1056], ['i7', -266, 991],
  ['m10', 435, 1622], ['m11', 230, 1750], ['m12', 0, 1766], ['m13', -230, 1750], ['m14', -435, 1622],
]);
poe('efeito', [
  ['cES1S', 264, 1126, 'Guarda da Ponte'], ['cES1D', 365, 1180, 'Ombro de pedra'], ['cES1E', 198, 1219, 'Bagagem leve'], ['cES1A', 309, 1318, 'Escudo da Várzea'],
  ['cES1P', 439, 1417, 'Giro de amparo'], ['cES1B', 237, 1465, 'Praça aberta'], ['cES1T', 337, 1437, 'Rebites'],
  ['cES2S', -264, 1126, 'Esgrimista da Forja'], ['cES2D', -198, 1219, 'Fio da têmpera'], ['cES2E', -365, 1180, 'Tempo de bigorna'],
  ['cES2A', -309, 1318, 'Lâmina do Rebate'], ['cES2P', -237, 1465, 'Limalha viva'], ['cES2B', -439, 1417, 'Círculo de duelo'],
]);
poe('breve', [
  ['cES1X', 452, 1289], ['cES1Y', 168, 1355], ['cES1U', 360, 1536], ['cES2X', -168, 1355], ['cES2Y', -452, 1289], ['cES2U', -360, 1536], ['cES2T', -337, 1437],
]);
// só estes entram em conta; o começo já é do herói
export const ABERTOS = Object.values(PONTOS).filter((p) => p.tipo === 'atributo' || p.tipo === 'efeito').map((p) => p.id);
const aberto = (id) => Object.hasOwn(PONTOS, id) && (PONTOS[id].tipo === 'atributo' || PONTOS[id].tipo === 'efeito');

// [de, até, curva]: quanto a linha arqueia, em fração do comprimento
export const LIGACOES = [
  ['gES', 'sES-1', -0.12], ['sES-1', 'sES-1b', -0.1], ['sES-1b', 'i5', -0.08], ['gES', 'sES1', 0.12], ['sES1', 'sES1b', 0.1], ['sES1b', 'i7', 0.08],
  ['i5', 'i6', 0.07], ['i6', 'i7', 0.07], ['m10', 'm11', 0.05], ['m11', 'm12', 0.05], ['m12', 'm13', 0.05], ['m13', 'm14', 0.05],
  ['cES1S', 'i5', 0.04], ['cES1P', 'm10', 0.1], ['cES1B', 'm11', -0.1], ['cES2S', 'i7', 0.04], ['cES2P', 'm13', 0.1], ['cES2B', 'm14', -0.1],
  // provisórias: valem enquanto os pontos apagados do meio de cada ramo não abrem
  ...[1, 2].flatMap((r) => [['S', 'D', 0.15], ['S', 'E', -0.15], ['D', 'P', 0], ['E', 'B', 0], ['D', 'A', 0], ['E', 'A', 0]].map(([a, b, c]) => [`cES${r}${a}`, `cES${r}${b}`, c])),
  ['cES1A', 'cES1T', 0],
];
// as que chegam nos apagados: só desenho
export const LIGACOES_BREVE = [
  ...[1, 2].flatMap((r) => [['D', 'X', 0.1], ['E', 'Y', -0.1], ['X', 'A', 0], ['A', 'Y', 0], ['X', 'P', 0.1], ['Y', 'B', -0.1], ['T', 'U', 0], ['P', 'U', 0.1], ['B', 'U', -0.1]]
    .map(([a, b, c]) => [`cES${r}${a}`, `cES${r}${b}`, c])),
  ['cES2A', 'cES2T', 0],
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
