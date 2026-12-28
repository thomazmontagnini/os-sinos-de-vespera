// Caça automática: escolhe o lobo pelo menor caminho e usa o mesmo ataque do clique. Roda no passo fixo, antes do mundo.
import { caminho } from './caminho.js';
import { pontoPerto } from './grade.js';
import { aoAlcance, ordenaAtaque, beber, cura } from './combate.js';

const EPS = 1e-9;

// pausa: segundos que faltam para voltar; espera: até a próxima procura; escolha: o alvo que a caça pegou sozinha;
// precisa: ficou sem poção e com pouca vida, até encher; descansando: parado recuperando; pulso: tempo até a próxima cura
export const criaCaca = () => ({ ligada: false, pausa: 0, espera: 0, escolha: null, precisa: false, descansando: false, pulso: 0 });

export const situacao = (caca) => (!caca.ligada ? 'desligada' : caca.pausa > 0 ? 'pausada' : caca.descansando ? 'descansando' : 'cacando');

export function poucaVida(mundo) {
  const h = mundo.heroi;
  return !h.morto && h.vida < h.vidaMax * mundo.cfg.caca.poucaVida;
}

// até onde o herói anda para chegar no lobo (o mesmo destino que o ataque usa)
const destino = (mundo, lobo) => pontoPerto(mundo.grade, lobo.x, lobo.z, mundo.cfg.folgaClique);

function mede(mundo, ate, limite) {
  const h = mundo.heroi, rota = caminho(mundo.grade, [h.x, h.z], ate, limite);
  let total = 0, x = h.x, z = h.z;
  for (const [a, b] of rota) { total += Math.hypot(a - x, b - z); x = a; z = b; }
  return rota.length ? total : Infinity;
}

// metros de caminho até o lobo; Infinity se não há como chegar
export function comprimento(mundo, lobo) {
  const ate = destino(mundo, lobo);
  return ate ? mede(mundo, ate) : Infinity;
}

// O vivo de menor caminho; empate: menor número. null se nenhum dá para alcançar. serve: quais lobos contam
export function escolheAlvo(mundo, serve = () => true) {
  const h = mundo.heroi, lista = [];
  for (const lobo of mundo.lobos) {
    const ate = !lobo.morto && serve(lobo) && destino(mundo, lobo);
    if (ate) lista.push({ lobo, ate, reto: Math.hypot(ate[0] - h.x, ate[1] - h.z) });
  }
  // nenhum caminho é menor que a reta: quando a reta já passa do melhor, não precisa procurar mais
  lista.sort((a, b) => a.reto - b.reto);
  let melhor = null, menor = Infinity;
  for (const { lobo, ate, reto } of lista) {
    if (reto > menor + EPS) break;
    // a folga cobre a diferença entre o caminho pela grade e o encurtado: quem poderia ganhar nunca é cortado
    const d = mede(mundo, ate, menor * 1.1 + 2);
    if (d < menor - EPS || (d < Infinity && d <= menor + EPS && lobo.id < melhor.id)) { melhor = lobo; menor = d; }
  }
  return melhor;
}

function para(mundo) {
  Object.assign(mundo.heroi, { alvo: null, rota: [] });
}

// tecla T ou botão
export function alternaCaca(caca, mundo) {
  if (mundo.heroi.morto) return;
  const ligada = !caca.ligada;
  Object.assign(caca, criaCaca(), { ligada });
  if (!ligada) para(mundo);
}

// Clique, tecla de andar ou Espaço: pausa e larga o alvo que a caça escolheu (o que o jogador clicou fica).
// Chamar antes de dar a ordem.
export function comandoJogador(caca, mundo) {
  if (!caca.ligada) return;
  if (caca.escolha && mundo.heroi.alvo === caca.escolha) para(mundo);
  caca.escolha = null;
  caca.descansando = false;
  caca.pausa = mundo.cfg.caca.volta;
}

// comando: true enquanto o jogador segura mouse, tecla de andar ou Espaço
export function passoCaca(caca, mundo, comando, dt) {
  const h = mundo.heroi;
  if (h.morto) { Object.assign(caca, criaCaca()); return; }
  if (!caca.ligada) return;
  if (comando) { comandoJogador(caca, mundo); return; }
  if (caca.pausa > 0) {
    caca.pausa -= dt;
    if (caca.pausa > EPS) return;
    caca.pausa = caca.espera = 0;
  }
  const max = h.vidaMax, d = mundo.cfg.descanso;
  if (h.vida < max * d.bebe) beber(mundo);
  // sem poção e com pouca vida, descansa; uma vez decidido, só volta a caçar com a vida cheia
  if (h.vida >= max) caca.precisa = caca.descansando = false;
  else if (!h.pocoes && h.vida < max * d.abaixo) caca.precisa = true;
  // precisando descansar não começa luta nova: larga quem escolheu e ainda não está atacando
  if (caca.precisa && h.alvo && h.alvo === caca.escolha && !h.alvo.alerta) { para(mundo); caca.espera = 0; }
  // guarda o alvo até morrer; só larga se ficar sem caminho
  if (h.alvo) {
    if (h.rota.length || aoAlcance(mundo, h.alvo) || comprimento(mundo, h.alvo) < Infinity) { caca.descansando = false; return; }
    para(mundo);
  }
  caca.espera -= dt;
  if (caca.espera <= EPS) {
    // precisando descansar, só enfrenta quem já está atacando (alertado e com caminho até ele)
    // no mapa com ronda, deixa para depois quem acabou de renascer, mesmo atacando: assim
    // o herói avança em vez de ficar para sempre num grupo que não para de voltar
    const lobo = caca.precisa ? escolheAlvo(mundo, (l) => l.alerta)
      : escolheAlvo(mundo, (l) => !l.ronda) ?? escolheAlvo(mundo);
    if (lobo) {
      Object.assign(caca, { espera: 0, escolha: lobo, descansando: false });
      ordenaAtaque(mundo, lobo);
      return;
    }
    caca.espera = mundo.cfg.caca.procura;
    if (caca.precisa && !caca.descansando) {
      para(mundo);
      Object.assign(caca, { descansando: true, pulso: 0 });
    }
  }
  if (!caca.descansando) return;
  caca.pulso += dt;
  if (caca.pulso < d.cada - EPS) return;
  caca.pulso -= d.cada;
  cura(mundo, d.cura, true);
  if (h.vida >= max) caca.precisa = caca.descansando = false;
}
