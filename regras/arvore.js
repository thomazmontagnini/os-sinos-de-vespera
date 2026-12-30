// Árvore (spec 19): os pontos, as ligações, a rota, pegar, trocar, tirar e a leitura do salvo. Sem desenho.
// O que está pego é um objeto { id: valor }, como vai para o salvo: 'F', 'D' ou 'I' num ponto de atributo, 1 nos outros.
// Nada aqui muda o objeto recebido: pegar, trocar e tirar devolvem outro. Quem aplica no herói é combate.js; os números estão no config.js.
import { COMECOS, DOS_RAMOS, DO_REINO, EFEITOS, ESTRADA, LIGACOES } from './arvore-pontos.js';

export const ATRIBUTOS = { F: 'forca', D: 'destreza', I: 'inteligencia' };
export const COMECO = 'gES';
const SUGERIDO = 'F';                    // o atributo de quem está do lado do Guerreiro

// tipo: 'comeco' (já é dele), 'classe' (começo de outra: não se pega nem se atravessa), 'atributo', 'efeito' (os 5 do Guerreiro) ou 'bonus'
// t: tamanho no mapa (1 bolinha, 2 grande, 3 sino, 4 começo); ef: o texto escrito do ponto, se há; forma: o desenho dele
export const PONTOS = {};
for (const [id, x, y, nome] of COMECOS) PONTOS[id] = { id, x, y, t: 4, tipo: id === COMECO ? 'comeco' : 'classe', nome };
for (const [id, x, y] of ESTRADA) PONTOS[id] = { id, x, y, t: 1, tipo: 'atributo' };
for (const [id, x, y, nome] of EFEITOS) PONTOS[id] = { id, x, y, t: 2, tipo: 'efeito', nome };
for (const [id, x, y, t, forma, nome, ef] of [...DOS_RAMOS, ...DO_REINO]) PONTOS[id] = { id, x, y, t, tipo: 'bonus', forma, nome, ef };
const aberto = (id) => Object.hasOwn(PONTOS, id) && !['comeco', 'classe'].includes(PONTOS[id].tipo);
// todos os que se pegam; o começo já é do herói
export const ABERTOS = Object.keys(PONTOS).filter(aberto);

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
    for (const id of VIZINHOS[fila[i]]) if (!(id in pai) && aberto(id)) { pai[id] = fila[i]; fila.push(id); }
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

// O que um ponto de bônus dá: { da, provisorio }. da: o que está escrito, quando é um número simples que o jogo já sabe contar;
// senão, provisorio, um bônus simples pelo desenho e pelo tamanho, até o efeito próprio existir. Os números estão no config.js.
export function bonusDe(cfg, id) {
  const { t, forma } = PONTOS[id], { escritos, provisorios } = cfg.arvore;
  const escrito = escritos[t > 1 ? id : id.match(/^[a-z]{3,}/)?.[0] ?? 'comunidade'];
  return escrito ? { da: escrito, provisorio: false } : { da: provisorios[t][provisorios.parecido[forma] ?? forma], provisorio: true };
}

// Tudo o que os pontos de bônus dão, somado. Os que terminam em Pct são frações e somam entre si; quem as aplica, uma vez só, é progresso.js
export function somaBonus(cfg, tem) {
  const soma = { dano: 0, vida: 0, potencia: 0, cura: 0, correr: 0, danoPct: 0, vidaPct: 0, ritmoPct: 0, potenciaPct: 0, moedasPct: 0 };
  for (const id of Object.keys(tem)) if (PONTOS[id].tipo === 'bonus') for (const [nome, v] of Object.entries(bonusDe(cfg, id).da)) soma[nome] += v;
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
