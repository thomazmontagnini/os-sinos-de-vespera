// Skills do Guerreiro (specs 16 e 22): escolher por nível, as melhorias, a arma, a potência P, o efeito de cada uma e quando a caça as usa sozinha.
// As recargas e o Bastião em curso ficam no herói (combate.js): morrer ou recomeçar zera. Sem desenho.
import { alcanca, cura, fere, naVista } from './combate.js';
import { arredonda, melhoria, poeBarreira, potencia } from './efeitos.js';
import { baseDe, pecaDe } from './itens.js';
import { escolhasDoNivel, pontosDeSkill } from './progresso.js';

const EPS = 1e-9;

export const escolhasLivres = (mundo) => Math.max(0, escolhasDoNivel(mundo.cfg, mundo.progresso.nivel) - mundo.skills.length);

// Em que nível vem a próxima escolha; null se não há mais
export const proximaEscolha = (mundo) => mundo.cfg.skills.niveis.find((n) => n > mundo.progresso.nivel) ?? null;

// Um clique na lista. Vale também caído. Não há como desfazer.
export function aprende(mundo, nome) {
  if (!Object.hasOwn(mundo.cfg.skills.lista, nome) || mundo.skills.includes(nome) || escolhasLivres(mundo) < 1) return false;
  mundo.skills.push(nome);
  return true;
}

// Pontos de skill ainda não gastos
export const pontosDeSkillLivres = (mundo) => pontosDeSkill(mundo.cfg, mundo.progresso.nivel) - mundo.melhorias.length;

const existe = (mundo, id) => typeof id === 'string' && Object.hasOwn(mundo.cfg.skills.melhorias, id);
export const podeMelhorar = (mundo, id) => existe(mundo, id) && !mundo.melhorias.includes(id)
  && mundo.skills.includes(mundo.cfg.skills.melhorias[id].skill) && pontosDeSkillLivres(mundo) > 0;

// Um clique na melhoria: pega por um ponto. Vale também caído, a partir do próximo uso da skill
export function pegaMelhoria(mundo, id) {
  if (!podeMelhorar(mundo, id)) return false;
  mundo.melhorias.push(id);
  return true;
}

// Devolver é de graça, a qualquer hora, como na árvore de passivas
export function devolveMelhoria(mundo, id) {
  if (!mundo.melhorias.includes(id)) return false;
  mundo.melhorias = mundo.melhorias.filter((q) => q !== id);
  return true;
}
export function devolveMelhorias(mundo) { mundo.melhorias = []; }

// O tipo da arma equipada; sem peça, a que ele carrega desde o começo
export function armaDe(mundo) {
  const peca = pecaDe(mundo.itens, mundo.itens.equipado.arma);
  return (peca && baseDe(mundo.cfg, peca.base).arma) || mundo.cfg.skills.semPeca;
}
// s: a skill, do config. Sem arma escrita, serve para as duas
export const armaServe = (mundo, s) => !s.arma || s.arma === armaDe(mundo);

export { potencia };

// Dano do Giro e do Abalo, cura do Bastião. A folga cobre a conta que cairia um fio abaixo do meio (110 × 1,35).
export const valorDa = (mundo, nome) => arredonda(potencia(mundo) * mundo.cfg.skills.lista[nome].parte);

// Alcance do Giro e do Abalo. Com a Praça aberta e o Mais largo é maior; a caça continua a usá-los à mesma distância
const MAIOR = { giro: 'praca', abalo: 'largo' };
export const raioDa = (mundo, nome) => melhoria(mundo, MAIOR[nome])?.raio ?? mundo.cfg.skills.lista[nome].raio;
// Segundos de Bastião
export const duraBastiao = (mundo) => (melhoria(mundo, 'firme') ?? mundo.cfg.skills.lista.bastiao).dura;

export const pronta = (mundo, nome) => mundo.skills.includes(nome) && !mundo.heroi.morto && mundo.heroi.recarga[nome] <= EPS && armaServe(mundo, mundo.cfg.skills.lista[nome]);

// Usa, pela tecla, pelo ícone ou pela caça. Não é ordem: não mexe no alvo, no passo nem no golpe em curso.
// Devolve true se gastou a recarga.
export function usa(mundo, nome) {
  if (!pronta(mundo, nome)) return false;
  const h = mundo.heroi, s = mundo.cfg.skills.lista[nome], P = potencia(mundo), { dano } = h, { efeitos } = h;
  let valor = valorDa(mundo, nome);
  if (nome === 'bastiao') {
    h.recarga[nome] = s.recarga;
    h.bastiao = duraBastiao(mundo);
    efeitos.marcha = melhoria(mundo, 'bagagem')?.dura ?? efeitos.marcha;
    efeitos.ritmo = melhoria(mundo, 'bigorna')?.dura ?? efeitos.ritmo;
    mundo.eventos.push({ tipo: 'skill', nome });
    cura(mundo, valor);
    return true;
  }
  const acertados = mundo.lobos.filter((l) => !l.morto && alcanca(mundo, l, raioDa(mundo, nome)));
  if (nome === 'abalo' && !acertados.length) { mundo.eventos.push({ tipo: 'semAlvo' }); return false; }
  h.recarga[nome] = s.recarga;
  mundo.eventos.push({ tipo: 'skill', nome });
  // melhorias: só as desta skill
  const minha = (id) => (mundo.cfg.skills.melhorias[id].skill === nome ? melhoria(mundo, id) : null), duelo = minha('duelo'), corte = minha('limalha'), praca = minha('praca');
  if (duelo && acertados.length === 1) valor = arredonda(P * s.parte + dano * duelo.mais);
  for (const l of acertados) {
    if (s.atordoa) l.atordoado = s.atordoa;
    if (praca) l.lento = praca.dura;
    fere(mundo, l, valor);
    if (corte && !l.morto) l.corte = { valor: arredonda(dano * corte.parte), pulso: l.corte?.pulso ?? corte.pulso, resta: corte.dura };
  }
  if (!acertados.length) return true;
  const amparo = minha('amparo'), ombro = minha('ombro'), tempera = minha('tempera');
  if (amparo) poeBarreira(mundo, arredonda(P * amparo.parte), amparo.dura);
  if (ombro) efeitos.ombro = ombro.ate;
  if (tempera) efeitos.tempera = { golpes: tempera.golpes, resta: tempera.ate };
  return true;
}

// Na caça: Bastião, depois Abalo, depois Giro. soDefesa: voltando ao círculo ou precisando descansar, só o Bastião,
// porque os outros acertariam quem está quieto. Devolve true se usou uma.
export function usaSozinho(mundo, soDefesa) {
  const h = mundo.heroi, { bastiao, abalo, giro } = mundo.cfg.skills.lista;
  const ataca = (l) => !l.morto && l.alerta && naVista(mundo, h, l);
  if (pronta(mundo, 'bastiao') && h.vida < h.vidaMax * bastiao.sozinho && mundo.lobos.some(ataca)) return usa(mundo, 'bastiao');
  if (soDefesa) return false;
  const ha = (raio) => mundo.lobos.some((l) => !l.morto && (l === h.alvo || l.alerta) && alcanca(mundo, l, raio));
  if (pronta(mundo, 'abalo') && ha(abalo.sozinho)) return usa(mundo, 'abalo');
  if (pronta(mundo, 'giro') && ha(giro.sozinho)) return usa(mundo, 'giro');
  return false;
}
