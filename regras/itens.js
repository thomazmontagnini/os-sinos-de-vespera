// Peças que caem (spec 12): sorteio, mochila, o que está equipado e a soma dos atributos. Não conhece tela nem mundo.
// O salvo guarda só os IDs: os atributos vêm sempre do catálogo, no config.js.
export const ESPACOS = ['maos', 'peito', 'acessorio'];
const EPS = 1e-9;

// achados: IDs, na ordem em que vieram; equipado: um ID por espaço, ou null
export const novosItens = () => ({ achados: [], equipado: { maos: null, peito: null, acessorio: null } });

export const pecaDe = (cfg, id) => cfg.itens.catalogo.find((p) => p.id === id) ?? null;

// A peça que cai deste tipo de bicho com o número n (de 0 a 1), ou null. A fila é sempre a mesma:
// peça que o herói já tem deixa a fatia vazia, e não passa a chance para as outras.
export function sorteiaPeca(cfg, itens, tipo, n) {
  let ate = 0;
  for (const [id, chance] of cfg.itens.quedas[tipo] ?? []) {
    ate += chance;
    if (n < ate - EPS) return itens.achados.includes(id) ? null : id;
  }
  return null;
}

// Um abate: no máximo uma peça, que já entra na mochila. Com a mochila vazia, a primeira é garantida.
export function achaPeca(cfg, itens, tipo, sorteio) {
  const id = itens.achados.length ? sorteiaPeca(cfg, itens, tipo, sorteio()) : cfg.itens.primeira;
  if (id) itens.achados.push(id);
  return id;
}

export const nivelBasta = (cfg, nivel, id) => nivel >= pecaDe(cfg, id).nivel;

// O que fica equipado ao vestir a peça, sem mexer no que está
export const vestindo = (cfg, equipado, id) => ({ ...equipado, [pecaDe(cfg, id).espaco]: id });

// Soma das peças equipadas. cadencia: pontos percentuais de velocidade de ataque
export function somaPecas(cfg, equipado) {
  const soma = { dano: 0, cadencia: 0, vida: 0 };
  for (const espaco of ESPACOS) {
    const peca = equipado[espaco] && pecaDe(cfg, equipado[espaco]);
    if (peca) for (const nome in soma) soma[nome] += peca[nome] ?? 0;
  }
  return soma;
}

// antes e depois: atributos finais do herói. Melhor: algo sobe e nada desce; Pior: o contrário; Troca: os dois.
export function compara(antes, depois) {
  const numeros = (a) => ({ dano: a.dano, golpes: 1 / a.intervalo, vida: a.vidaMax, dps: a.dano / a.intervalo });
  const a = numeros(antes), b = numeros(depois), linhas = {};
  for (const nome in a) linhas[nome] = { antes: a[nome], depois: b[nome], muda: Math.abs(b[nome] - a[nome]) < EPS ? 0 : Math.sign(b[nome] - a[nome]) };
  const base = [linhas.dano, linhas.golpes, linhas.vida], sobe = base.some((l) => l.muda > 0), desce = base.some((l) => l.muda < 0);
  return { linhas, resumo: sobe && desce ? 'Troca' : sobe ? 'Melhor' : desce ? 'Pior' : 'Igual' };
}

// Lê os campos "itens" e "equipado" do salvo, que podem faltar. Tira o que não vale e diz se tirou algo.
export function leItens(cfg, nivel, { itens, equipado }) {
  const lido = novosItens();
  let descartou = false;
  if (Array.isArray(itens)) {
    for (const id of itens) {
      if (pecaDe(cfg, id) && !lido.achados.includes(id)) lido.achados.push(id);
      else descartou = true;
    }
  } else if (itens !== undefined) descartou = true;
  if (equipado !== null && typeof equipado === 'object' && !Array.isArray(equipado)) {
    for (const [espaco, id] of Object.entries(equipado)) {
      if (id === null && ESPACOS.includes(espaco)) continue;
      if (lido.achados.includes(id) && pecaDe(cfg, id).espaco === espaco && nivelBasta(cfg, nivel, id)) lido.equipado[espaco] = id;
      else descartou = true;
    }
  } else if (equipado !== undefined) descartou = true;
  return { itens: lido, descartou };
}
