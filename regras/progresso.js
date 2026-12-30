// Progresso do herói: ganho, nível, pontos, efeito nos atributos e o que vai para o salvo.
// Não conhece tela nem navegador: quem guarda e lê o texto é o guarda.js.
import { ABERTOS, leArvore, pego, quantos, somaArvore, somaBonus } from './arvore.js';
import { arredonda } from './efeitos.js';
import { leItens } from './itens.js';

export const MATERIAIS = ['couro', 'fibra', 'po'];
const EPS = 1e-9;

// arvore: os pontos pegos, { id: valor } (arvore.js); nunca muda por dentro, é sempre trocada por outra
export const novoProgresso = () => ({ nivel: 1, xp: 0, moedas: 0, couro: 0, fibra: 0, po: 0, arvore: {} });

export const noMaximo = (cfg, p) => p.nivel >= cfg.progresso.maximo;
const ganhos = (cfg, p) => cfg.progresso.pontos * (p.nivel - 1);
export const pontosLivres = (cfg, p) => ganhos(cfg, p) - quantos(p.arvore);
// há ponto livre e ainda um lugar aberto para ele
export const podePegar = (cfg, p) => pontosLivres(cfg, p) > 0 && quantos(p.arvore) < ABERTOS.length;

// Quantas skills já deu para escolher até este nível (spec 16)
export const escolhasDoNivel = (cfg, nivel) => cfg.skills.niveis.filter((n) => n <= nivel).length;
// Quantos pontos de skill, ao todo, até este nível (spec 22); são separados dos da árvore de passivas
export const pontosDeSkill = (cfg, nivel) => Math.floor(nivel / cfg.skills.porPonto);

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

// Um abate; saque: { material: quantidade } do bicho; vezes: XP acelerado, só para testar; amais: moedas além das de sempre. Devolve quantos níveis subiu; o XP que sobra passa para a barra seguinte.
export function ganhaAbate(cfg, p, saque = cfg.combate.lobo.saque, vezes = 1, amais = 0) {
  const { abate, limite } = cfg.progresso;
  p.moedas = Math.min(limite.moedas, p.moedas + abate.moedas + amais);
  for (const nome in saque) p[nome] = Math.min(limite.material, p[nome] + saque[nome]);
  if (noMaximo(cfg, p)) return 0;
  const antes = p.nivel;
  p.xp += abate.xp * vezes;
  while (!noMaximo(cfg, p) && p.xp >= barraDoNivel(cfg, p.nivel)) p.xp -= barraDoNivel(cfg, p.nivel++);
  if (noMaximo(cfg, p)) p.xp = 0;
  return p.nivel - antes;
}

// Valores finais do herói; os de base, no config.js, não mudam.
// ritmo: quantas vezes mais rápido que sem Destreza. O intervalo de base é o que o passo fixo já dava (32 passos).
// poder: o que a Inteligência soma na potência das skills. pecas: a soma do que está equipado (somaPecas, em itens.js). curaAbate: vida por abate; correr e andar: m/s.
// Da árvore: poderPct multiplica a potência inteira (efeitos.js); cura: vida por segundo; moedasPct: moedas a mais por abate.
// As porcentagens de dano e de vida multiplicam o total, com nível, Força e peças, uma vez só; arredonda para o inteiro mais perto.
export function atributos(cfg, p, pecas = { dano: 0, cadencia: 0, vida: 0, curaAbate: 0, movimento: 0 }) {
  const c = cfg.combate.heroi, q = cfg.progresso.porPonto, tem = somaArvore(cfg, p.arvore), b = somaBonus(cfg, p.arvore);
  const ritmo = 1 + q.destreza * tem.destreza + pecas.cadencia / 100 + b.ritmoPct, { porNivel } = cfg.progresso, acima = p.nivel - 1;
  const intervalo = Math.ceil(c.intervalo / cfg.passoFixo - EPS) * cfg.passoFixo;
  const passo = 1 + Math.min(cfg.itens.tetoMovimento, pecas.movimento) / 100;
  return {
    dano: arredonda((Math.floor(c.dano + porNivel.dano * acima + EPS) + q.forca.dano * tem.forca + pecas.dano + b.dano) * (1 + b.danoPct)),
    vidaMax: arredonda((c.vida + porNivel.vida * acima + q.forca.vida * tem.forca + (pego(p.arvore, 'cES1S') ? cfg.arvore.nos.cES1S.vida : 0) + pecas.vida + b.vida) * (1 + b.vidaPct)),
    ritmo, poder: q.inteligencia * tem.inteligencia + b.potencia, poderPct: b.potenciaPct, cura: b.cura, moedasPct: b.moedasPct,
    intervalo: intervalo / ritmo, contato: c.contato / ritmo,
    curaAbate: cfg.combate.curaAbate + pecas.curaAbate, correr: cfg.heroi.correr * passo + b.correr, andar: cfg.heroi.andar * passo + b.correr,
  };
}

export const vidaDoLobo = (cfg, p) => vidaDoBicho(cfg, p, 'lobo');
export const vidaDoBicho = (cfg, p, tipo) => Math.round(cfg.combate[tipo].vida * (1 + cfg.progresso.vidaLobo * (p.nivel - 1)));
export const danoDoBicho = (cfg, p, tipo) => Math.round(cfg.combate[tipo].dano * (1 + cfg.progresso.danoBicho * (p.nivel - 1)));

// versão 1 (spec 07): só couro. versão 2 (spec 08): fibra e pó de bronze também.
// versão 3 (spec 14): cada peça é um exemplar, e as do chão também são salvas
// versão 4 (spec 19): a árvore no lugar de Força, Agilidade e Vitalidade. Os pontos dos salvos de antes voltam livres
const VERSAO = 4;
// raio: tamanho do círculo da caça (spec 09); só entra no texto depois que o jogador mexe nele.
// É opcional e não muda a versão: os salvos de antes valem, e quem não o conhece ignora.
// skills: nomes das aprendidas; também opcional, só entra depois da primeira escolha (spec 16). melhorias: os ids das pegas, igual (spec 22).
// itens, equipado e chao também são opcionais: entram no texto depois da primeira peça. Os números da base não são gravados.
export function textoDoSalvo(progresso, pocoes, raio, itens, chao, skills, melhorias) {
  const pecas = itens?.achados.length ? { itens: itens.achados, equipado: itens.equipado } : {};
  return JSON.stringify({ versao: VERSAO, ...progresso, pocoes, raio: raio ?? undefined, skills: skills?.length ? skills : undefined, melhorias: melhorias?.length ? melhorias : undefined, ...pecas, chao: chao?.length ? chao : undefined });
}

// As skills do texto que podem existir: nome conhecido, sem repetir e até as escolhas do nível. demais: true se saiu alguma.
function leSkills(cfg, nivel, v = []) {
  const vale = Array.isArray(v) ? [...new Set(v)].filter((nome) => typeof nome === 'string' && Object.hasOwn(cfg.skills.lista, nome)).slice(0, escolhasDoNivel(cfg, nivel)) : [];
  return { skills: vale, demais: vale.length !== v?.length };
}

// As melhorias do texto que podem existir: id conhecido, sem repetir, de skill que ele tem e até os pontos do nível
function leMelhorias(cfg, nivel, skills, v = []) {
  const { melhorias: todas } = cfg.skills;
  const vale = Array.isArray(v) ? [...new Set(v)].filter((id) => typeof id === 'string' && Object.hasOwn(todas, id) && skills.includes(todas[id].skill)).slice(0, pontosDeSkill(cfg, nivel)) : [];
  return { melhorias: vale, sobraram: vale.length !== v?.length };
}

// Devolve { progresso, pocoes } (com antigo: a versão, se não é a de hoje; raio se havia um que serve; itens e chao se há peça;
// skills e melhorias se há alguma; descartou, descartouSkills, descartouMelhorias e descartouArvore: true se alguma peça, skill, melhoria ou ponto do texto não valia), ou null se não há salvo ou se qualquer valor não pode existir no jogo.
export function leSalvo(cfg, texto) {
  let d;
  try { d = JSON.parse(texto); } catch { return null; }
  if (d === null || typeof d !== 'object' || ![1, 2, 3, VERSAO].includes(d.versao)) return null;
  const antigo = d.versao < VERSAO && d.versao;
  if (antigo === 1) Object.assign(d, { fibra: 0, po: 0 });
  const { maximo, limite } = cfg.progresso;
  const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  if (!inteiro(d.nivel, 1, maximo) || !inteiro(d.xp, 0, Math.max(0, barraDoNivel(cfg, d.nivel) - 1))) return null;
  if (!inteiro(d.moedas, 0, limite.moedas) || !MATERIAIS.every((nome) => inteiro(d[nome], 0, limite.material))) return null;
  if (!inteiro(d.pocoes, 0, cfg.combate.pocao.quantas)) return null;
  const progresso = novoProgresso(), escrita = leArvore(ganhos(cfg, d), antigo ? undefined : d.arvore);      // ponto que não vale não derruba o resto
  for (const campo in progresso) progresso[campo] = d[campo];
  progresso.arvore = escrita.arvore;
  const { min, max } = cfg.circulo;      // raio estranho não derruba o progresso: vale o tamanho inicial
  const { itens, chao, descartou } = leItens(cfg, d.nivel, d);      // peça que não vale também não derruba o progresso
  const { skills, demais } = leSkills(cfg, d.nivel, d.skills);      // nem skill que não poderia existir
  const { melhorias, sobraram } = leMelhorias(cfg, d.nivel, skills, d.melhorias);
  return {
    progresso, pocoes: d.pocoes, ...(antigo && { antigo }), ...(inteiro(d.raio, min, max) && { raio: d.raio }),
    ...(itens.achados.length && { itens }), ...(chao.length && { chao }), ...(descartou && { descartou }),
    ...(skills.length && { skills }), ...(demais && { descartouSkills: true }),
    ...(melhorias.length && { melhorias }), ...(sobraram && { descartouMelhorias: true }),
    ...(escrita.descartou && { descartouArvore: true }),
  };
}
