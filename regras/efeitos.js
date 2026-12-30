// Efeitos das duas árvores na luta (specs 19 e 22): a barreira e tudo o que dura uns segundos no herói. Sem desenho.
// O estado fica em heroi.efeitos (o que fica no bicho, corte e lentidão, está em combate.js); morrer ou recomeçar zera.
import { pego } from './arvore.js';

const EPS = 1e-9;
export const arredonda = (v) => Math.floor(v + 0.5 + EPS);

// barreira: { vale, resta }; ombro e escudo: por quanto tempo o próximo golpe recebido vem menor; marcha e ritmo: andar e atacar mais rápido;
// tempera: golpes normais que ainda batem mais; seguidos: golpes normais no mesmo alvo; rebites e lamina: até poder de novo
export const novosEfeitos = () => ({
  barreira: { vale: 0, resta: 0 }, ombro: 0, escudo: 0, marcha: 0, ritmo: 0, tempera: { golpes: 0, resta: 0 },
  seguidos: { quem: null, conta: 0 }, rebites: 0, lamina: 0,
});

// Os números do ponto se o herói o tem, ou null
export const no = (mundo, id) => (pego(mundo.progresso.arvore, id) ? mundo.cfg.arvore.nos[id] : null);

// O mesmo, para uma melhoria da árvore de skills. O que já está valendo quando ela é devolvida termina o tempo
export const melhoria = (mundo, id) => (mundo.melhorias.includes(id) ? mundo.cfg.skills.melhorias[id] : null);

// Potência P das skills (spec 16), com a Inteligência e a árvore
export const potencia = (mundo) => arredonda((mundo.cfg.skills.base + mundo.heroi.dano + mundo.heroi.poder) * (1 + mundo.heroi.poderPct));

export function passoEfeitos(h, dt) {
  const e = h.efeitos, conta = (v) => Math.max(0, v - dt);
  for (const nome of ['ombro', 'escudo', 'marcha', 'ritmo', 'rebites', 'lamina']) e[nome] = conta(e[nome]);
  if ((e.barreira.resta = conta(e.barreira.resta)) <= EPS) e.barreira = { vale: 0, resta: 0 };
  if ((e.tempera.resta = conta(e.tempera.resta)) <= EPS) e.tempera = { golpes: 0, resta: 0 };
}

// Não soma com a que já está: fica a maior
export function poeBarreira(mundo, vale, dura) {
  const e = mundo.heroi.efeitos;
  if (vale >= e.barreira.vale) e.barreira = { vale, resta: dura + (no(mundo, 'cES1A')?.mais ?? 0) };
}

// Um golpe de "cheio" chega no herói: o que sai da vida e o que a barreira segurou. Gasta o Ombro e o Escudo.
export function recebe(mundo, cheio) {
  const h = mundo.heroi, e = h.efeitos, { arvore, skills } = mundo.cfg;
  let passa = h.bastiao > EPS ? skills.lista.bastiao.recebe : 1;
  if (e.ombro > EPS) passa *= 1 - skills.melhorias.ombro.menos;
  if (e.escudo > EPS) passa *= 1 - arvore.nos.cES2S.menos;
  e.ombro = e.escudo = 0;
  const dano = Math.max(1, Math.ceil(cheio * passa - EPS)), barrado = Math.min(dano, e.barreira.vale);
  e.barreira.vale -= barrado;
  return { dano: dano - barrado, barrado };
}

// Quantas vezes mais rápido ele ataca, e a que velocidade anda, neste instante
export const pressa = (mundo) => (mundo.heroi.efeitos.ritmo > EPS ? 1 + mundo.cfg.skills.melhorias.bigorna.mais : 1);
export function velocidades(mundo) {
  const h = mundo.heroi, f = h.efeitos.marcha > EPS ? 1 + mundo.cfg.skills.melhorias.bagagem.mais : 1;
  return { correr: h.correr * f, andar: h.andar * f };
}

// Um golpe normal acertou estes bichos. Devolve quanto a mais ele bate em todos, e em qual deles é o terceiro seguido.
export function golpeAcertou(mundo, acertados) {
  const h = mundo.heroi, e = h.efeitos, feito = { todos: 0, terceiro: null, nele: 0 };
  if (e.tempera.golpes) {
    feito.todos = mundo.cfg.skills.melhorias.tempera.mais;
    e.tempera.golpes--;
  }
  const s = no(mundo, 'cES2S');
  if (!s) { e.seguidos = { quem: null, conta: 0 }; return feito; }
  // o alvo dele; batendo sem alvo (Espaço), o mesmo de antes ou o mais perto
  const longe = (l) => Math.hypot(l.x - h.x, l.z - h.z);
  const alvo = acertados.find((l) => l === h.alvo) ?? acertados.find((l) => l.id === e.seguidos.quem) ?? acertados.reduce((a, b) => (longe(b) < longe(a) ? b : a));
  e.seguidos = { quem: alvo.id, conta: e.seguidos.quem === alvo.id ? e.seguidos.conta + 1 : 1 };
  if (e.seguidos.conta < s.cada) return feito;
  e.seguidos.conta = 0;
  e.escudo = s.ate;
  const lamina = no(mundo, 'cES2A');
  if (lamina && e.lamina <= EPS && h.recarga.abalo > EPS) {
    h.recarga.abalo = Math.max(0, h.recarga.abalo - lamina.tira);
    e.lamina = lamina.espera;
  }
  return Object.assign(feito, { terceiro: alvo, nele: s.mais });
}

// Depois do golpe recebido, vivo: quanto o Rebites devolve (0 se não é a hora)
export function rebites(mundo) {
  const h = mundo.heroi, r = no(mundo, 'cES1T');
  if (!r || h.efeitos.rebites > EPS || h.vida >= h.vidaMax * r.abaixo) return 0;
  h.efeitos.rebites = r.espera;
  return arredonda(potencia(mundo) * r.parte);
}
