// Progresso do herói: ganho, nível, pontos, efeito nos atributos e o que vai para o salvo.
// Não conhece tela nem navegador: quem guarda e lê o texto é o guarda.js.
import { leItens } from './itens.js';

export const MATERIAIS = ['couro', 'fibra', 'po'];
const ATRIBUTOS = ['forca', 'agilidade', 'vitalidade'];
const EPS = 1e-9;

export const novoProgresso = () => ({ nivel: 1, xp: 0, moedas: 0, couro: 0, fibra: 0, po: 0, forca: 0, agilidade: 0, vitalidade: 0 });

export const noMaximo = (cfg, p) => p.nivel >= cfg.progresso.maximo;
const ganhos = (cfg, p) => cfg.progresso.pontos * (p.nivel - 1);
const gastos = (p) => ATRIBUTOS.reduce((soma, a) => soma + p[a], 0);
export const pontosLivres = (cfg, p) => ganhos(cfg, p) - gastos(p);

// Quantas skills já deu para escolher até este nível (spec 16)
export const escolhasDoNivel = (cfg, nivel) => cfg.skills.niveis.filter((n) => n <= nivel).length;

// XP para sair do nível (regra da demo, src/game.js): minutos desejados x XP por minuto, em degraus. 0 no último nível.
export function barraDoNivel(cfg, nivel) {
  const { maximo, abate, barra: b } = cfg.progresso;
  if (nivel < 1 || nivel >= maximo) return 0;
  const i = b.minutos.findIndex(([n], k) => k > 0 && nivel <= n);
  const [n0, m0] = b.minutos[i - 1], [n1, m1] = b.minutos[i];
  const minutos = m0 + ((m1 - m0) * (nivel - n0)) / (n1 - n0);
  const missoes = nivel === 1 ? 2 : 4 + 2 * Math.floor((nivel - 2) / 5);
  return b.degrau * Math.round((abate.xp * (3 * missoes + b.abates[nivel - 1] * minutos)) / b.parte / b.degrau);
}

// Um abate; saque: { material: quantidade } do bicho; vezes: XP acelerado, só para testar. Devolve quantos níveis subiu; o XP que sobra passa para a barra seguinte.
export function ganhaAbate(cfg, p, saque = cfg.combate.lobo.saque, vezes = 1) {
  const { abate, limite } = cfg.progresso;
  p.moedas = Math.min(limite.moedas, p.moedas + abate.moedas);
  for (const nome in saque) p[nome] = Math.min(limite.material, p[nome] + saque[nome]);
  if (noMaximo(cfg, p)) return 0;
  const antes = p.nivel;
  p.xp += abate.xp * vezes;
  while (!noMaximo(cfg, p) && p.xp >= barraDoNivel(cfg, p.nivel)) p.xp -= barraDoNivel(cfg, p.nivel++);
  if (noMaximo(cfg, p)) p.xp = 0;
  return p.nivel - antes;
}

export function poePonto(cfg, p, atributo) {
  if (!ATRIBUTOS.includes(atributo) || pontosLivres(cfg, p) < 1) return false;
  p[atributo]++;
  return true;
}

// Valores finais do herói; os de base, no config.js, não mudam.
// ritmo: quantas vezes mais rápido que sem Agilidade. O intervalo de base é o que o passo fixo já dava (32 passos).
// pecas: a soma do que está equipado (somaPecas, em itens.js). curaAbate: vida por abate; correr e andar: m/s.
export function atributos(cfg, p, pecas = { dano: 0, cadencia: 0, vida: 0, curaAbate: 0, movimento: 0 }) {
  const c = cfg.combate.heroi, q = cfg.progresso.porPonto, ritmo = 1 + q.agilidade * p.agilidade + pecas.cadencia / 100;
  const intervalo = Math.ceil(c.intervalo / cfg.passoFixo - EPS) * cfg.passoFixo;
  const passo = 1 + Math.min(cfg.itens.tetoMovimento, pecas.movimento) / 100;
  return {
    dano: c.dano + q.forca * p.forca + pecas.dano, vidaMax: c.vida + q.vitalidade * p.vitalidade + pecas.vida, ritmo,
    intervalo: intervalo / ritmo, contato: c.contato / ritmo,
    curaAbate: cfg.combate.curaAbate + pecas.curaAbate, correr: cfg.heroi.correr * passo, andar: cfg.heroi.andar * passo,
  };
}

export const vidaDoLobo = (cfg, p) => vidaDoBicho(cfg, p, 'lobo');
export const vidaDoBicho = (cfg, p, tipo) => Math.round(cfg.combate[tipo].vida * (1 + cfg.progresso.vidaLobo * (p.nivel - 1)));
export const danoDoBicho = (cfg, p, tipo) => Math.round(cfg.combate[tipo].dano * (1 + cfg.progresso.danoBicho * (p.nivel - 1)));

// versão 1 (spec 07): só couro. versão 2 (spec 08): fibra e pó de bronze também.
// versão 3 (spec 14): cada peça é um exemplar, e as do chão também são salvas
const VERSAO = 3;
// raio: tamanho do círculo da caça (spec 09); só entra no texto depois que o jogador mexe nele.
// É opcional e não muda a versão: os salvos de antes valem, e quem não o conhece ignora.
// skills: nomes das aprendidas; também opcional, só entra depois da primeira escolha (spec 16).
// itens, equipado e chao também são opcionais: entram no texto depois da primeira peça. Os números da base não são gravados.
export function textoDoSalvo(progresso, pocoes, raio, itens, chao, skills) {
  const pecas = itens?.achados.length ? { itens: itens.achados, equipado: itens.equipado } : {};
  return JSON.stringify({ versao: VERSAO, ...progresso, pocoes, raio: raio ?? undefined, skills: skills?.length ? skills : undefined, ...pecas, chao: chao?.length ? chao : undefined });
}

// As skills do texto que podem existir: nome conhecido, sem repetir e até as escolhas do nível. demais: true se saiu alguma.
function leSkills(cfg, nivel, v = []) {
  const vale = Array.isArray(v) ? [...new Set(v)].filter((nome) => typeof nome === 'string' && Object.hasOwn(cfg.skills.lista, nome)).slice(0, escolhasDoNivel(cfg, nivel)) : [];
  return { skills: vale, demais: vale.length !== v?.length };
}

// Devolve { progresso, pocoes } (com antigo: a versão, se não é a de hoje; raio se havia um que serve; itens e chao se há peça;
// skills se há alguma; descartou e descartouSkills: true se alguma peça ou skill do texto não valia), ou null se não há salvo ou se qualquer valor não pode existir no jogo.
export function leSalvo(cfg, texto) {
  let d;
  try { d = JSON.parse(texto); } catch { return null; }
  if (d === null || typeof d !== 'object' || ![1, 2, VERSAO].includes(d.versao)) return null;
  const antigo = d.versao < VERSAO && d.versao;
  if (antigo === 1) Object.assign(d, { fibra: 0, po: 0 });
  const { maximo, limite } = cfg.progresso;
  const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  if (!inteiro(d.nivel, 1, maximo) || !inteiro(d.xp, 0, Math.max(0, barraDoNivel(cfg, d.nivel) - 1))) return null;
  if (!inteiro(d.moedas, 0, limite.moedas) || !MATERIAIS.every((nome) => inteiro(d[nome], 0, limite.material))) return null;
  if (!inteiro(d.pocoes, 0, cfg.combate.pocao.quantas)) return null;
  if (!ATRIBUTOS.every((a) => inteiro(d[a], 0, ganhos(cfg, d))) || gastos(d) > ganhos(cfg, d)) return null;
  const progresso = novoProgresso();
  for (const campo in progresso) progresso[campo] = d[campo];
  const { min, max } = cfg.circulo;      // raio estranho não derruba o progresso: vale o tamanho inicial
  const { itens, chao, descartou } = leItens(cfg, d.nivel, d);      // peça que não vale também não derruba o progresso
  const { skills, demais } = leSkills(cfg, d.nivel, d.skills);      // nem skill que não poderia existir
  return {
    progresso, pocoes: d.pocoes, ...(antigo && { antigo }), ...(inteiro(d.raio, min, max) && { raio: d.raio }),
    ...(itens.achados.length && { itens }), ...(chao.length && { chao }), ...(descartou && { descartou }),
    ...(skills.length && { skills }), ...(demais && { descartouSkills: true }),
  };
}
