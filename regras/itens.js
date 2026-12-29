// Peças que caem (specs 12 a 14): sorteio, mochila, o que está equipado e a soma dos atributos. Não conhece tela nem mundo.
// Cada peça é um exemplar: { uid, base, raridade, atributos }. A base dá nome, espaço, nível e o número dela, sempre do config.js;
// o salvo só guarda o exemplar. uid: de cada uma, nunca repete; é por ele que se veste, pega e joga fora.
export const ESPACOS = ['arma', 'maos', 'peito', 'acessorio', 'botas'];
const EPS = 1e-9;
const nadaSomado = () => ({ dano: 0, cadencia: 0, vida: 0, curaAbate: 0, movimento: 0 });

// achados: exemplares, na ordem em que vieram, com os vestidos; equipado: o uid de cada espaço, ou null
export const novosItens = () => ({ achados: [], equipado: Object.fromEntries(ESPACOS.map((e) => [e, null])) });

export const baseDe = (cfg, id) => cfg.itens.bases.find((b) => b.id === id) ?? null;
export const exemplar = (base, raridade = 'normal', atributos = {}) => ({ base, raridade, atributos });
export const pecaDe = (itens, uid) => itens.achados.find((p) => p.uid === uid) ?? null;
export const vestida = (itens, uid) => Object.values(itens.equipado).includes(uid);
export const naMochila = (itens) => itens.achados.filter((p) => !vestida(itens, p.uid));
export const mochilaCheia = (cfg, itens) => naMochila(itens).length >= cfg.itens.mochila;
export const nivelBasta = (cfg, nivel, peca) => nivel >= baseDe(cfg, peca.base).nivel;

const umDe = (lista, sorteio) => lista[Math.min(lista.length - 1, Math.floor(sorteio() * lista.length))];
const inteiroEntre = ([min, max], sorteio) => Math.min(max, min + Math.floor(sorteio() * (max - min + 1)));

export function sorteiaRaridade(cfg, n) {
  let ate = 0;
  for (const [nome, r] of Object.entries(cfg.itens.raridades)) if (n < (ate += r.chance) - EPS) return nome;
  return 'normal';
}

// Tantos atributos quantos a raridade pede, dos que o espaço aceita, sem repetir
export function sorteiaAtributos(cfg, espaco, raridade, sorteio) {
  const { porEspaco, faixas, raridades } = cfg.itens, restam = [...porEspaco[espaco]], sorteados = {};
  for (let faltam = inteiroEntre(raridades[raridade].sorteados, sorteio); faltam > 0; faltam--) {
    const nome = umDe(restam, sorteio);
    restam.splice(restam.indexOf(nome), 1);
    sorteados[nome] = inteiroEntre(faixas[nome], sorteio);
  }
  return sorteados;
}

// Um abate deste tipo de bicho: um exemplar ainda sem uid, ou null. semPecas: nenhuma na mochila nem no chão, a primeira é garantida.
export function achaPeca(cfg, semPecas, tipo, sorteio) {
  const { chance, quedas, primeira } = cfg.itens;
  if (semPecas && primeira) return exemplar(primeira);
  if (sorteio() >= chance - EPS) return null;
  const raridade = sorteiaRaridade(cfg, sorteio());
  // único: só as peças de nome próprio; nenhuma existe ainda, e a chance dele é zero
  const bases = quedas[tipo].filter((id) => !!baseDe(cfg, id).unico === (raridade === 'unico'));
  if (!bases.length) return null;
  const base = umDe(bases, sorteio);
  return exemplar(base, raridade, sorteiaAtributos(cfg, baseDe(cfg, base).espaco, raridade, sorteio));
}

// Qual sai do chão para caber outra: a mais antiga da raridade mais baixa. A que acabou de cair também conta.
export function sobraNoChao(cfg, chao) {
  const ordem = Object.keys(cfg.itens.raridades), valor = (p) => ordem.indexOf(p.raridade);
  return chao.reduce((a, b) => (valor(b) < valor(a) ? b : a));
}

// O que fica equipado ao vestir a peça, sem mexer no que está
export const vestindo = (cfg, equipado, peca) => ({ ...equipado, [baseDe(cfg, peca.base).espaco]: peca.uid });

// Soma das peças vestidas, base e sorteados. cadencia e movimento: pontos percentuais
export function somaPecas(cfg, itens, equipado = itens.equipado) {
  const soma = nadaSomado();
  for (const uid of Object.values(equipado)) {
    const peca = uid !== null && pecaDe(itens, uid);
    if (peca) for (const nome in soma) soma[nome] += (baseDe(cfg, peca.base)[nome] ?? 0) + (peca.atributos[nome] ?? 0);
  }
  return soma;
}

// antes e depois: atributos finais do herói. Melhor: algo sobe e nada desce; Pior: o contrário; Troca: os dois.
export function compara(antes, depois) {
  const numeros = (a) => ({ dano: a.dano, golpes: 1 / a.intervalo, vida: a.vidaMax, cura: a.curaAbate, corrida: a.correr, dps: a.dano / a.intervalo });
  const a = numeros(antes), b = numeros(depois), linhas = {};
  for (const nome in a) linhas[nome] = { antes: a[nome], depois: b[nome], muda: Math.abs(b[nome] - a[nome]) < EPS ? 0 : Math.sign(b[nome] - a[nome]) };
  const { dps, ...base } = linhas, sobe = Object.values(base).some((l) => l.muda > 0), desce = Object.values(base).some((l) => l.muda < 0);
  return { linhas, resumo: sobe && desce ? 'Troca' : sobe ? 'Melhor' : desce ? 'Pior' : 'Igual' };
}

const objeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// O exemplar escrito no salvo, só com o que ele tem de ter, ou null se não podia existir no jogo
function leExemplar(cfg, p) {
  if (!objeto(p) || !Number.isSafeInteger(p.uid) || p.uid < 1 || p.uid > cfg.itens.maiorUid) return null;
  const { raridades, porEspaco, faixas } = cfg.itens, base = baseDe(cfg, p.base);
  if (!base || typeof p.raridade !== 'string' || !Object.hasOwn(raridades, p.raridade) || !!base.unico !== (p.raridade === 'unico') || !objeto(p.atributos)) return null;
  const sorteados = Object.entries(p.atributos), [min, max] = raridades[p.raridade].sorteados;
  if (sorteados.length < min || sorteados.length > max) return null;
  for (const [nome, v] of sorteados) {
    if (!porEspaco[base.espaco].includes(nome) || !Number.isInteger(v) || v < faixas[nome][0] || v > faixas[nome][1]) return null;
  }
  return { uid: p.uid, base: base.id, raridade: p.raridade, atributos: Object.fromEntries(sorteados) };
}

// Os salvos até a versão 2 guardavam só os IDs, um de cada: cada um vira um exemplar normal da mesma base
function daVersao2({ itens, equipado }) {
  if (!Array.isArray(itens)) return { itens, equipado };
  const uidDe = new Map();
  const exemplares = itens.map((id, i) => {
    if (typeof id !== 'string' || uidDe.has(id)) return null;
    uidDe.set(id, i + 1);
    return { uid: i + 1, ...exemplar(id) };
  });
  const troca = (id) => (id === null ? null : uidDe.get(id) ?? -1);      // -1: não estava na mochila
  return { itens: exemplares, equipado: objeto(equipado) ? Object.fromEntries(Object.entries(equipado).map(([e, id]) => [e, troca(id)])) : equipado };
}

// Lê "itens", "equipado" e "chao" do salvo, que podem faltar. Tira só a peça que não vale e diz se tirou alguma.
export function leItens(cfg, nivel, salvo) {
  const { itens, equipado, chao } = salvo.versao < 3 ? daVersao2(salvo) : salvo, lido = novosItens(), usados = new Set();
  let descartou = false;
  const lista = (v, serve = () => true, extra = () => ({})) => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) { descartou = true; return []; }
    return v.flatMap((escrito) => {
      const p = leExemplar(cfg, escrito);
      if (!p || usados.has(p.uid) || !serve(escrito)) { descartou = true; return []; }
      usados.add(p.uid);
      return [{ ...p, ...extra(escrito) }];
    });
  };
  lido.achados = lista(itens);
  if (objeto(equipado)) {
    for (const [espaco, uid] of Object.entries(equipado)) {
      if (uid === null && ESPACOS.includes(espaco)) continue;
      const p = pecaDe(lido, uid);
      if (p && baseDe(cfg, p.base).espaco === espaco && nivelBasta(cfg, nivel, p)) lido.equipado[espaco] = uid;
      else descartou = true;
    }
  } else if (equipado !== undefined) descartou = true;
  const demais = new Set(naMochila(lido).slice(cfg.itens.mochila));
  if (demais.size) { descartou = true; lido.achados = lido.achados.filter((p) => !demais.has(p)); }
  const noChao = lista(chao, (p) => Number.isFinite(p.x) && Number.isFinite(p.z), ({ x, z }) => ({ x, z }));
  if (noChao.length > cfg.itens.chao) { descartou = true; noChao.length = cfg.itens.chao; }
  return { itens: lido, chao: noChao, descartou };
}
