// Regra do combate: vida, golpe, mordida, morte e volta. Roda no passo fixo; o desenho só lê e consome os eventos.
import { criaHeroi, vaiPara, passo } from './movimento.js';
import { caminho, haCaminho, livreMaisPerto } from './caminho.js';
import { colide } from './colisao.js';
import { blocosPerto, criaGrade, pontoLivre, pontoPerto } from './grade.js';
import { emSegura, passoLugar } from './lugares.js';
import { achaPeca, compara, mochilaCheia, nivelBasta, novosItens, pecaDe, sobraNoChao, somaPecas, vestida, vestindo } from './itens.js';
import { atributos, ganhaAbate, noMaximo, novoProgresso, pontosLivres, danoDoBicho, vidaDoBicho } from './progresso.js';
import * as arvore from './arvore.js';
import { arredonda, golpeAcertou, novosEfeitos, passoEfeitos, pressa, rebites, recebe, velocidades } from './efeitos.js';

const EPS = 1e-9;
const distancia = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const rumoPara = (de, para) => Math.atan2(para.x - de.x, para.z - de.z);

// "lobos" são todos os bichos do mapa: o nome vem da spec 02. O tipo de cada um diz os números.
const tipoDe = (mundo, l) => mundo.cfg.combate[l.tipo];
const segura = (mundo) => emSegura(mundo.mapa, mundo.heroi.x, mundo.heroi.z);

// O trecho entre A e B passa sem cortar um bloco? (o golpe não atravessa muro; tronco e água, os "vazados", só seguram o passo)
export function seEnxergam(blocos, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  return !blocos.some((q) => {
    if (q.vazado) return false;
    let t0 = 0, t1 = 1;
    for (const [o, d, centro, lado] of [[a.x, dx, q.x, q.larg], [a.z, dz, q.z, q.prof]]) {
      const min = centro - lado / 2, max = centro + lado / 2;
      if (d) {
        const u = (min - o) / d, v = (max - o) / d;
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      } else if (o <= min || o >= max) return false;
    }
    return t1 - t0 > EPS;
  });
}

// O mesmo, para qualquer distância: "blocosPerto" só cobre o que está em volta de um ponto
export function naVista(mundo, a, b) {
  const n = Math.ceil(distancia(a, b) / 1.5);
  for (let i = 0; i <= n; i++) {
    const t = n && i / n;
    if (!seEnxergam(blocosPerto(mundo.grade, a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t), a, b)) return false;
  }
  return true;
}

const finaisDe = (mundo, equipado) => atributos(mundo.cfg, mundo.progresso, somaPecas(mundo.cfg, mundo.itens, equipado));

// dano, vidaMax, ritmo, poder, poderPct, cura, moedasPct, intervalo, contato, curaAbate, correr e andar do herói já vêm com o nível, a árvore e as peças somados
function novoHeroi(h, mundo) {
  const finais = finaisDe(mundo);
  return Object.assign(h, criaHeroi(mundo.mapa.inicio.x, mundo.mapa.inicio.z), finais, {
    correndo: h.correndo ?? true, vida: finais.vidaMax, cd: 0, alvo: null, pegar: null, recalcula: 0, morto: false, volta: 0, pulso: 0,
    golpe: null, corte: 0, semBater: Infinity,     // golpe: o que começou e ainda não tocou
    // pegar: uid da peça no chão em que o jogador clicou
    troca: null,                                   // a vida antes de trocar de peça (ver refaz)
    recarga: Object.fromEntries(Object.keys(mundo.cfg.skills.lista).map((nome) => [nome, 0])),     // skills (spec 16), em segundos
    bastiao: 0,                                    // quanto falta do Bastião
    efeitos: novosEfeitos(),                       // os das árvores (efeitos.js)
    pocoes: h.pocoes ?? mundo.cfg.combate.pocao.quantas,     // morrer não devolve poção
  });
}

const sorteado = (mundo, [min, max]) => min + mundo.sorteio() * (max - min);

function novoLobo(l, mundo) {
  const [x, z, jeito, tipo = 'lobo'] = l.origem, c = mundo.cfg.combate[tipo], vida = vidaDoBicho(mundo.cfg, mundo.progresso, tipo);
  return Object.assign(l, {
    tipo,
    manso: jeito === 'manso',                     // não percebe o herói: só se alerta ao apanhar
    x, z, rumo: Math.PI / 4, rota: [], correndo: true, estado: 'parado', preso: 0,
    vida, vidaMax: vida, cd: c.primeiro, alerta: false, recalcula: 0, morto: false, volta: 0,
    voltando: false, golpeado: null,              // desistiu e vai para a origem; onde apanhou além do limite
    espera: sorteado(mundo, c.passeio.para), antes: [x, z], empacado: 0, atordoado: 0,
    lento: 0, corte: null,                        // das melhorias do Giro: segundos mais devagar; o corte, { valor, pulso, resta }
  });
}

// sorteio: função que devolve de 0 a 1 (Math.random no jogo, fixa no teste); salvo: o que leSalvo devolveu, já conferido
// sorteioItens: o das peças que caem. É separado para uma peça nunca mudar o que os bichos fazem na mesma semente
export function criaMundo({ mapa, grade, cfg, sorteio, sorteioItens = Math.random, salvo = null }) {
  const mundo = { mapa, grade, cfg, sorteio, sorteioItens, eventos: [], progresso: salvo ? { ...salvo.progresso } : novoProgresso(), lugar: null, mudandoLugar: 0, troco: 0,
    vezesXp: 1 };                                  // só o botão de teste muda (config.js, xpTeste)
  mundo.skills = [...salvo?.skills ?? []];         // as aprendidas, na ordem da escolha (spec 16)
  mundo.melhorias = [...salvo?.melhorias ?? []];   // as delas, por id, na ordem em que foram pegas (spec 22)
  mundo.itens = salvo?.itens ? { achados: [...salvo.itens.achados], equipado: { ...salvo.itens.equipado } } : novosItens();
  // peças no chão (spec 13): o exemplar (itens.js) com x e z. O uid é de cada uma e nunca se repete, no chão ou na mochila
  const doSalvo = salvo?.chao ?? [];
  Object.assign(mundo, { chao: [], uid: Math.max(0, ...[...mundo.itens.achados, ...doSalvo].map((p) => p.uid)) });
  // para os bichos, área segura é parede: não entram, não passeiam e não fazem caminho por ela
  mundo.gradeBichos = mapa.seguras ? criaGrade({ ...mapa, blocos: [...mapa.blocos, ...mapa.seguras] }, grade.raio, grade.celula) : grade;
  mundo.heroi = novoHeroi(salvo ? { pocoes: salvo.pocoes } : {}, mundo);
  // o mapa pode ter mudado desde que foi salvo: a peça vai para onde dá para chegar
  mundo.chao = doSalvo.map((p) => ({ ...p, ...ondeCabe(mundo, p.x, p.z) }));
  mundo.lobos = mapa.lobos.map((origem, id) => novoLobo({ id, origem }, mundo));
  return mundo;
}

// A árvore (spec 19): pegar um ponto (e o caminho até ele), trocar o atributo de um, tirar um (e os que ficam soltos) e devolver todos.
// Vale na hora, também caído. Devolvem false se não dá.
function poeArvore(mundo, nova) {
  if (!nova) return false;
  mundo.progresso.arvore = nova;
  refaz(mundo, mundo.itens.equipado);
  return true;
}
export const pegaPonto = (mundo, id, letra) => poeArvore(mundo, arvore.pega(mundo.progresso.arvore, id, pontosLivres(mundo.cfg, mundo.progresso), letra));
export const trocaPonto = (mundo, id, letra) => poeArvore(mundo, arvore.troca(mundo.progresso.arvore, id, letra));
export const tiraPonto = (mundo, id) => poeArvore(mundo, arvore.solta(mundo.progresso.arvore, id));
export const esvaziaArvore = (mundo) => poeArvore(mundo, {});

// Mudou de peça, de árvore ou de nível: vale na hora; o golpe em curso termina no ritmo em que começou. A vida guarda a proporção, sem nunca curar:
// arredonda para baixo e, enquanto ela não muda por outro motivo, parte sempre do valor de antes da primeira mudança.
function refaz(mundo, equipado) {
  const h = mundo.heroi;
  mundo.itens.equipado = equipado;
  const t = h.troca && h.troca.vida === h.vida && h.troca.max === h.vidaMax ? h.troca : { deVida: h.vida, deMax: h.vidaMax };
  Object.assign(h, finaisDe(mundo));
  if (h.morto) return;
  h.vida = Math.max(1, Math.floor((t.deVida * h.vidaMax) / t.deMax));
  h.troca = { deVida: t.deVida, deMax: t.deMax, vida: h.vida, max: h.vidaMax };
}

// Equipa uma peça da mochila; a que estava no espaço volta para ela. Vale também caído.
export function equipa(mundo, uid) {
  const { cfg, itens } = mundo, peca = pecaDe(itens, uid);
  if (!peca || vestida(itens, uid) || !nivelBasta(cfg, mundo.progresso.nivel, peca)) return false;
  refaz(mundo, vestindo(cfg, itens.equipado, peca));
  return true;
}

// Tirar põe a peça na mochila: com ela cheia, não dá
export function tira(mundo, espaco) {
  if (!mundo.itens.equipado[espaco] || mochilaCheia(mundo.cfg, mundo.itens)) return false;
  refaz(mundo, { ...mundo.itens.equipado, [espaco]: null });
  return true;
}

// Apaga uma peça da mochila, para sempre. A que está vestida, não.
export function jogaFora(mundo, uid) {
  const { itens } = mundo;
  if (!pecaDe(itens, uid) || vestida(itens, uid)) return false;
  itens.achados = itens.achados.filter((p) => p.uid !== uid);
  return true;
}

// Como o herói fica com a peça, comparado com o que está no mesmo espaço
export const comparaPeca = (mundo, uid) => compara(finaisDe(mundo), finaisDe(mundo, vestindo(mundo.cfg, mundo.itens.equipado, pecaDe(mundo.itens, uid))));

// Recomeça do zero: progresso, skills, peças (também as do chão), poções, herói no começo e lobos nas origens.
export function recomeca(mundo) {
  mundo.progresso = novoProgresso();
  mundo.skills = [];
  mundo.melhorias = [];
  mundo.itens = novosItens();
  mundo.chao = [];
  mundo.eventos.length = 0;
  mundo.heroi.pocoes = undefined;
  novoHeroi(mundo.heroi, mundo);
  mundo.eventos.push({ tipo: 'volta', quem: 'heroi' });
  for (const l of mundo.lobos) { novoLobo(l, mundo); mundo.eventos.push({ tipo: 'volta', quem: l.id }); }
}

// clique no chão: larga o alvo e anda. repetindo: o botão continua segurado, não é uma ordem nova
export function ordenaAndar(mundo, x, z, repetindo = false) {
  const h = mundo.heroi;
  if (h.morto) return null;
  if (!repetindo) perdeGolpe(mundo);
  h.alvo = h.pegar = null;
  const g = mundo.grade, folga = mundo.cfg.folgaClique, fim = vaiPara(h, g, x, z, folga);
  // lugar fechado (há chão ali, mas sem passagem): continua parado
  if (fim || pontoPerto(g, x, z, folga)) return fim;
  // clique no meio da mata: vai até o ponto livre mais perto dela
  const perto = livreMaisPerto(g, h.x, h.z, x, z);
  return perto && vaiPara(h, g, ...perto, folga);
}

// clique num lobo: vai até o alcance e bate até ele cair
export function ordenaAtaque(mundo, lobo) {
  const h = mundo.heroi;
  if (h.morto || lobo.morto || h.alvo === lobo) return;
  Object.assign(h, { alvo: lobo, pegar: null, rota: [], recalcula: 0 });
}

const naMao = (mundo, peca) => distancia(mundo.heroi, peca) <= mundo.cfg.itens.pega + EPS
  && seEnxergam(blocosPerto(mundo.grade, mundo.heroi.x, mundo.heroi.z), mundo.heroi, peca);

// Clique numa peça do chão, pelo uid: larga o alvo, vai até ela e pega; já perto, pega na hora. Só esta: nada é pego sem clique.
// Devolve a peça, ou null se não dá para ir. Com a mochila cheia ele nem vai, e continua o que fazia.
export function ordenaPegar(mundo, uid) {
  const h = mundo.heroi, peca = mundo.chao.find((p) => p.uid === uid);
  if (h.morto || !peca) return null;
  if (mochilaCheia(mundo.cfg, mundo.itens)) { mundo.eventos.push({ tipo: 'cheia' }); return null; }
  perdeGolpe(mundo);
  Object.assign(h, { alvo: null, pegar: uid, rota: [] });
  if (naMao(mundo, peca)) pega(mundo, peca);
  else if (!vaiPara(h, mundo.grade, peca.x, peca.z, mundo.cfg.folgaClique)) { h.pegar = null; return null; }
  return peca;
}

function pega(mundo, peca) {
  Object.assign(mundo.heroi, { pegar: null, rota: [] });
  if (mochilaCheia(mundo.cfg, mundo.itens)) { mundo.eventos.push({ tipo: 'cheia' }); return; }      // encheu no caminho
  const { x, z, ...guardada } = peca;
  mundo.chao = mundo.chao.filter((p) => p !== peca);
  mundo.itens.achados.push(guardada);
  mundo.eventos.push({ tipo: 'pegou', ...guardada });
}

// Ia buscar uma peça e não vai mais: para, e ela continua no chão. Chamar ao ligar ou desligar a caça.
export function desistePeca(mundo) {
  if (mundo.heroi.pegar !== null) Object.assign(mundo.heroi, { pegar: null, rota: [] });
}

// Onde a peça fica: no próprio ponto; se dali não dá para chegar a pé, no ponto livre mais perto; sem nenhum, no pé do herói.
function ondeCabe(mundo, x, z) {
  const h = mundo.heroi, g = mundo.grade, chega = haCaminho(g, [h.x, h.z], [x, z]);
  const [px, pz] = chega ? [x, z] : livreMaisPerto(g, h.x, h.z, x, z) ?? pontoPerto(g, h.x, h.z, mundo.cfg.folgaClique) ?? [h.x, h.z];
  return { x: px, z: pz };
}

// Põe a peça (um exemplar, sem uid) no chão, onde o bicho morreu. Cheio, sai a mais antiga da raridade mais baixa, que pode
// ser a própria que caiu: aí devolve null.
export function solta(mundo, sorteada, x, z) {
  const peca = { uid: ++mundo.uid, ...sorteada, ...ondeCabe(mundo, x, z) };
  mundo.chao.push(peca);
  if (mundo.chao.length > mundo.cfg.itens.chao) {
    const sai = sobraNoChao(mundo.cfg, mundo.chao);
    mundo.chao = mundo.chao.filter((p) => p !== sai);
    if (sai.uid === mundo.heroi.pegar) desistePeca(mundo);
    if (sai === peca) return null;
  }
  mundo.eventos.push({ tipo: 'caiu', ...peca });
  return peca;
}

// de dentro da área segura também não se bate em quem está fora
export const aoAlcance = (mundo, lobo) => distancia(mundo.heroi, lobo) <= mundo.cfg.combate.heroi.alcance + EPS
  && !segura(mundo) && seEnxergam(blocosPerto(mundo.grade, mundo.heroi.x, mundo.heroi.z), mundo.heroi, lobo);

// o alcance das skills, maior que o do golpe: muro e área segura valem igual
export const alcanca = (mundo, lobo, raio) => distancia(mundo.heroi, lobo) <= raio + EPS && !segura(mundo) && naVista(mundo, mundo.heroi, lobo);

// Começa um golpe: gasta o intervalo já; o dano só sai no contato. corte: 1 (diagonal) ou 2 (de volta), alternados.
export function golpeia(mundo) {
  const h = mundo.heroi, c = mundo.cfg.combate.heroi;
  if (h.morto || h.cd > EPS) return false;
  h.corte = h.semBater > c.emenda || h.corte === 2 ? 1 : 2;
  // cd abaixo de zero: o que passou do intervalo dentro do passo; descontar isso faz cada ponto de Destreza contar
  const f = pressa(mundo);
  Object.assign(h, { cd: h.intervalo / f + Math.min(0, h.cd), semBater: 0, golpe: { falta: h.contato / f, corte: h.corte, noAlvo: h.alvo !== null } });
  mundo.eventos.push({ tipo: 'golpe', corte: h.corte, ritmo: h.ritmo * f });
  return true;
}

// O golpe que ainda não tocou se perde; o intervalo gasto não volta.
function perdeGolpe(mundo) {
  if (!mundo.heroi.golpe) return;
  mundo.heroi.golpe = null;
  mundo.eventos.push({ tipo: 'golpePerdido' });
}

// A lâmina passa: acerta todos os lobos que estão agora no meio círculo à frente, dentro do alcance.
function contato(mundo) {
  const h = mundo.heroi, { corte } = h.golpe, { dano } = h;
  h.golpe = null;
  const fx = Math.sin(h.rumo), fz = Math.cos(h.rumo);
  const acertados = mundo.lobos.filter((l) => !l.morto && (l.x - h.x) * fx + (l.z - h.z) * fz >= -EPS && aoAlcance(mundo, l));
  mundo.eventos.push({ tipo: 'contato', corte, acertos: acertados.length });
  if (!acertados.length) return;
  const { todos, terceiro, nele } = golpeAcertou(mundo, acertados);
  for (const l of acertados) fere(mundo, l, arredonda(dano * (1 + todos + (l === terceiro ? nele : 0))), l === terceiro ? { forte: true } : {});
}

// Tira vida de um bicho, por golpe ou skill: ele revida e, sem vida, morre com tudo o que um abate dá.
// como: { forte } no terceiro golpe seguido; { corte } no corte da Limalha viva, que não provoca de novo quem já desistiu
export function fere(mundo, l, valor, como = {}) {
  l.vida = Math.max(0, l.vida - valor);
  if (!como.corte) provoca(mundo, l);
  mundo.eventos.push({ tipo: 'dano', quem: l.id, x: l.x, z: l.z, valor, ...como });
  if (!l.vida) mata(mundo, l);
}

function mata(mundo, l) {
  const h = mundo.heroi, c = tipoDe(mundo, l);
  Object.assign(l, { morto: true, rota: [], estado: 'parado', alerta: false, corte: null, volta: sorteado(mundo, c.volta) });
  if (h.efeitos.seguidos.quem === l.id) h.efeitos.seguidos = { quem: null, conta: 0 };      // o que renascer é outro
  mundo.eventos.push({ tipo: 'morte', quem: l.id });
  if (h.alvo === l) { h.alvo = null; h.rota = []; }
  const { abate } = mundo.cfg.progresso, xp = noMaximo(mundo.cfg, mundo.progresso) ? 0 : abate.xp * mundo.vezesXp;
  // a parte da moeda que não completou uma inteira fica para o próximo abate
  const inteiras = Math.floor((mundo.troco += abate.moedas * h.moedasPct) + EPS);
  mundo.troco -= inteiras;
  if (ganhaAbate(mundo.cfg, mundo.progresso, c.saque, mundo.vezesXp, inteiras)) refaz(mundo, mundo.itens.equipado);      // o nível já dá dano e vida
  mundo.eventos.push({ tipo: 'ganho', x: l.x, z: l.z, moedas: abate.moedas + inteiras, xp });
  const peca = achaPeca(mundo.cfg, !mundo.itens.achados.length && !mundo.chao.length, l.tipo, mundo.sorteioItens);
  if (peca) solta(mundo, peca, l.x, l.z);
  cura(mundo, h.curaAbate);
}

// Devolve vida ao herói sem passar do máximo. repouso: pulso do descanso (número discreto na tela).
export function cura(mundo, quanto, repouso = false) {
  const h = mundo.heroi, valor = Math.min(quanto, h.vidaMax - h.vida);
  if (valor <= 0) return;
  h.vida += valor;
  mundo.eventos.push({ tipo: 'cura', x: h.x, z: h.z, valor, repouso });
}

// Poção: sem recarga. Morto, sem poção ou com a vida cheia, nada é gasto.
export function beber(mundo) {
  const h = mundo.heroi;
  if (h.morto || !h.pocoes || h.vida >= h.vidaMax) return false;
  h.pocoes--;
  cura(mundo, mundo.cfg.combate.pocao.cura);
  return true;
}

function morde(mundo, l) {
  const h = mundo.heroi, c = tipoDe(mundo, l), cheio = danoDoBicho(mundo.cfg, mundo.progresso, l.tipo);
  const { dano, barrado } = recebe(mundo, cheio);
  l.cd = c.intervalo;
  h.vida = Math.max(0, h.vida - dano);
  mundo.eventos.push({ tipo: 'dano', quem: 'heroi', x: h.x, z: h.z, valor: dano, ...(barrado && { barrado }) });
  if (h.vida) { cura(mundo, rebites(mundo)); return; }
  perdeGolpe(mundo);
  h.rumo = rumoPara(h, l);            // tomba para trás, para longe de quem o derrubou
  Object.assign(h, { morto: true, bastiao: 0, efeitos: novosEfeitos(), alvo: null, pegar: null, rota: [], estado: 'parado', volta: mundo.cfg.combate.heroi.volta });
  mundo.eventos.push({ tipo: 'morte', quem: 'heroi' });
}

function passoHeroi(mundo, direcao, golpe, dt) {
  const h = mundo.heroi, { grade, cfg } = mundo;
  if (direcao) {
    if (h.golpe?.noAlvo) perdeGolpe(mundo);     // largou o alvo; com Espaço, bate andando
    h.alvo = h.pegar = null;
  }
  const alvo = h.alvo, perto = alvo && aoAlcance(mundo, alvo);
  if (perto) h.rota = [];
  else if (alvo) {
    h.recalcula -= dt;
    if (h.recalcula <= 0 || !h.rota.length) {
      // longe, refaz o caminho com menos pressa: é comprido, e o fim dele quase não muda
      h.recalcula = Math.max(cfg.repeteClique, Math.min(1, (distancia(h, alvo) - 6) * 0.05));
      vaiPara(h, grade, alvo.x, alvo.z, cfg.folgaClique);
    }
  }
  passo(h, grade, direcao, velocidades(mundo), dt);
  if (h.pegar !== null) {
    const peca = mundo.chao.find((p) => p.uid === h.pegar);
    if (peca && naMao(mundo, peca)) pega(mundo, peca);
    else if (!peca || !h.rota.length) h.pegar = null;     // travou no caminho: desiste
  }
  if (perto) h.rumo = rumoPara(h, alvo);
  if (h.golpe && (h.golpe.falta -= dt) <= EPS) contato(mundo);
  if (golpe || (perto && !alvo.morto)) golpeia(mundo);
}

const daOrigem = (l) => Math.hypot(l.x - l.origem[0], l.z - l.origem[1]);
const alemDoLimite = (c, l) => daOrigem(l) > c.passeio.raio + c.desiste;

// Apanhou: revida, mesmo voltando. Além do limite, só persegue até "desiste" de onde apanhou.
function provoca(mundo, l) {
  l.golpeado = alemDoLimite(tipoDe(mundo, l), l) ? { x: l.x, z: l.z } : null;
  Object.assign(l, { alerta: true, voltando: false });
}

function passoLobo(mundo, l, dt) {
  const c = tipoDe(mundo, l), h = mundo.heroi;
  // voltando não percebe ninguém: sem isto ele ficaria indo e vindo na beira do limite
  if (!l.manso && !l.voltando && !l.alerta && distancia(l, h) <= c.percebe && !segura(mundo)) l.alerta = true;
  if (l.alerta && (segura(mundo) || (alemDoLimite(c, l) && !(l.golpeado && distancia(l, l.golpeado) <= c.desiste)))) {
    Object.assign(l, { alerta: false, voltando: true, golpeado: null, rota: [], empacado: 0 });
  }
  if (l.alerta) persegue(mundo, l, dt);
  else {
    l.recalcula = 0;                    // ao se alertar, o caminho é refeito na hora
    if (l.voltando) volta(mundo, l, dt);
    else passeia(mundo, l, dt);
  }
}

// Praça aberta: por uns segundos o bicho anda mais devagar
const freio = (mundo, l) => (l.lento > EPS ? 1 - mundo.cfg.skills.melhorias.praca.lento : 1);

// O que o Giro deixou no bicho corre mesmo longe do herói: a lentidão acaba, o corte tira vida a cada pulso
function passoMarcas(mundo, l, dt) {
  l.lento = Math.max(0, l.lento - dt);
  if (!l.corte) return;
  const c = l.corte;
  c.resta -= dt;
  c.pulso -= dt;
  if (c.resta <= EPS) l.corte = null;
  if (c.pulso > EPS) return;
  c.pulso += mundo.cfg.skills.melhorias.limalha.pulso;
  fere(mundo, l, c.valor, { corte: true });
}

// Anda pela rota e conta há quanto tempo alguém no caminho não o deixa avançar.
function segue(mundo, l, cheia, dt) {
  const velocidade = cheia * freio(mundo, l);
  const andou = Math.hypot(l.x - l.antes[0], l.z - l.antes[1]);
  l.empacado = l.rota.length && andou < velocidade * dt * 0.3 ? l.empacado + dt : 0;
  l.antes = [l.x, l.z];
  passo(l, mundo.gradeBichos, null, { correr: velocidade, andar: velocidade }, dt);
}

function passeia(mundo, l, dt) {
  const c = tipoDe(mundo, l).passeio;
  if (l.espera > 0) {
    l.estado = 'parado';
    l.espera -= dt;
    return;
  }
  if (!l.rota.length) {                 // uma tentativa por passo; ponto ruim, tenta outro no próximo
    l.rota = pontoDePasseio(mundo, l);
    l.empacado = 0;
    if (!l.rota.length) { l.estado = 'parado'; return; }
  }
  segue(mundo, l, c.velocidade, dt);
  if (l.rota.length && l.empacado <= 0.5) return;
  Object.assign(l, { rota: [], espera: sorteado(mundo, c.para) });
}

// Caminho até um ponto sorteado em volta da origem; [] se o ponto não serve ou se a ida sairia da região do lobo.
function pontoDePasseio(mundo, l) {
  const { raio, inicio } = tipoDe(mundo, l).passeio, [ox, oz] = l.origem, de = mundo.mapa.inicio;
  const r = raio * Math.sqrt(mundo.sorteio()), a = mundo.sorteio() * Math.PI * 2;
  const x = ox + Math.sin(a) * r, z = oz + Math.cos(a) * r;
  if (Math.hypot(x - de.x, z - de.z) < inicio) return [];
  const rota = caminho(mundo.gradeBichos, [l.x, l.z], [x, z], raio * 6);
  return rota.every(([px, pz]) => Math.hypot(px - ox, pz - oz) <= raio + EPS) ? rota : [];
}

function volta(mundo, l, dt) {
  const c = tipoDe(mundo, l), [ox, oz] = l.origem;
  if (daOrigem(l) <= mundo.cfg.folgaClique) {    // chegou; pode haver outro lobo bem em cima do ponto
    Object.assign(l, { voltando: false, vida: l.vidaMax, corte: null, rota: [], estado: 'parado', espera: sorteado(mundo, c.passeio.para) });
    return;
  }
  if (!l.rota.length) l.rota = caminho(mundo.gradeBichos, [l.x, l.z], [ox, oz]);
  segue(mundo, l, c.voltando, dt);
  if (l.empacado <= 0.2) return;
  l.x += Math.cos(l.rumo) * c.voltando * dt;     // alguém parado no caminho: passa pelo lado
  l.z -= Math.sin(l.rumo) * c.voltando * dt;
}

function persegue(mundo, l, dt) {
  const h = mundo.heroi, c = tipoDe(mundo, l), g = mundo.gradeBichos;
  const d = distancia(l, h);
  const perto = d <= c.morde && seEnxergam(blocosPerto(g, l.x, l.z), l, h);
  if (perto) l.rota = [];
  else {
    l.recalcula -= dt;
    if (l.recalcula <= 0 || !l.rota.length) {
      l.recalcula = c.rota;
      const fim = pontoPerto(g, h.x, h.z, mundo.cfg.folgaClique);
      l.rota = fim ? caminho(g, [l.x, l.z], fim) : [];
    }
  }
  const velocidade = c.velocidade * freio(mundo, l);
  passo(l, g, null, { correr: velocidade, andar: velocidade }, dt);
  if (perto) {
    l.rumo = rumoPara(l, h);
    if (l.cd <= EPS) morde(mundo, l);
  }
}

// Longe do herói e sem nada para resolver, o bicho dorme: não passeia nem colide. Renascer não depende disso.
const dorme = (mundo, l) => !l.alerta && !l.voltando && distancia(l, mundo.heroi) > mundo.cfg.combate.dorme;

// Lobos não se empilham nem entram no herói; quem ficou atrás contorna para achar vaga. Ninguém vai parar na parede.
function separa(mundo, dt) {
  const h = mundo.heroi, raio = (l) => tipoDe(mundo, l).raio, vivos = mundo.lobos.filter((l) => !l.morto && !dorme(mundo, l));
  const afasta = (a, b, minimo, parteA) => {
    let dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz);
    if (d >= minimo) return false;
    if (d < 1e-6) { dx = Math.cos(a.id * 2.4); dz = Math.sin(a.id * 2.4); d = 1e-6; } else { dx /= d; dz /= d; }
    const falta = minimo - d;
    a.x += dx * falta * parteA; a.z += dz * falta * parteA;
    if (parteA < 1) { b.x -= dx * falta * (1 - parteA); b.z -= dz * falta * (1 - parteA); }
    return true;
  };
  for (let i = 0; i < vivos.length; i++) for (let j = i + 1; j < vivos.length; j++) {
    const a = vivos[i], b = vivos[j];
    if (!afasta(a, b, raio(a) + raio(b), 0.5)) continue;
    const [atras, frente] = distancia(a, h) > distancia(b, h) ? [a, b] : [b, a];
    const d = distancia(atras, h), c = tipoDe(mundo, atras);
    if (h.morto || !atras.alerta || atras.atordoado > EPS || d <= c.morde) continue;
    const velocidade = c.velocidade * freio(mundo, atras), eu = rumoPara(h, atras), lado = Math.sin(eu - rumoPara(h, frente)) >= 0 ? 1 : -1;
    atras.x += Math.cos(eu) * lado * velocidade * dt;
    atras.z -= Math.sin(eu) * lado * velocidade * dt;
  }
  for (const l of vivos) {
    if (!h.morto) afasta(l, h, raio(l) + mundo.cfg.heroi.raio, 1);
    colide(l, mundo.gradeBichos);
  }
}

export function passoMundo(mundo, { direcao = null, golpe = false }, dt) {
  const h = mundo.heroi;
  if (h.morto) {
    h.volta -= dt;
    if (h.volta > EPS) return;
    novoHeroi(h, mundo);
    for (const l of mundo.lobos) novoLobo(l, mundo);
    mundo.eventos.push({ tipo: 'volta', quem: 'heroi' });
    return;
  }
  h.cd = h.cd > EPS ? h.cd - dt : 0;
  h.semBater += dt;
  for (const l of mundo.lobos) {
    if (l.morto) {
      l.volta -= dt;
      if (l.volta <= EPS) { novoLobo(l, mundo); mundo.eventos.push({ tipo: 'volta', quem: l.id }); }
    } else {
      l.cd = Math.max(0, l.cd - dt);
      passoMarcas(mundo, l, dt);
    }
  }
  passoHeroi(mundo, direcao, golpe, dt);
  for (const l of mundo.lobos) {
    if (h.morto) break;
    if (l.morto || dorme(mundo, l)) continue;
    // atordoado não anda nem morde; o relógio da mordida, acima, continua
    if (l.atordoado > EPS) { l.atordoado -= dt; l.estado = 'parado'; } else passoLobo(mundo, l, dt);
  }
  separa(mundo, dt);
  h.bastiao = Math.max(0, h.bastiao - dt);
  passoEfeitos(h, dt);
  if (!h.morto && h.cura && (h.pulso += dt) >= 1 - EPS) { h.pulso = 0; cura(mundo, h.cura, true); }      // da árvore: vida por segundo
  for (const nome in h.recarga) h.recarga[nome] = Math.max(0, h.recarga[nome] - dt);
  passoLugar(mundo, dt);
}
