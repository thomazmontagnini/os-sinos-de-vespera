// Caça automática: dentro de um círculo, escolhe o lobo pelo menor caminho e usa o mesmo ataque do clique; sem ninguém,
// volta ao centro. O círculo é uma marca no chão: só ligar a caça o põe (spec 15). Roda no passo fixo, antes do mundo.
import { caminho } from './caminho.js';
import { pontoPerto } from './grade.js';
import { vaiPara } from './movimento.js';
import { aoAlcance, ordenaAtaque, beber, cura } from './combate.js';
import { usaSozinho } from './skills.js';

const EPS = 1e-9;

// pausa: segundos que faltam para a caça voltar, contados do fim da ordem do jogador; espera: até a próxima procura;
// escolha: o alvo que a caça pegou sozinha; precisa: ficou sem poção e com pouca vida, até encher; descansando: parado recuperando; pulso: tempo até a próxima cura
// raio: tamanho escolhido pelo jogador (null: o inicial); centro: [x, z], só com a caça ligada; voltando: a rota é a do centro;
// ordem: o jogador mandou, e falta ver onde ele parou ('luta': no bicho clicado, até cair);
// vazio: nenhum bicho mora no círculo; mora: a última conta disso
// mortes (spec 10). tempo: segundos desde que ligou; quedas: em que tempo caiu, desde que ligou; caiu: morto, esperando;
// regresso: voltando a pé ao centro, da trilha ou de uma ordem, só se defendendo;
// forte: a caça desligou por mortes demais, e o aviso fica até o jogador agir
// skill: quanto falta para poder usar outra skill sozinho (spec 16)
export const criaCaca = (raio = null) => ({
  ligada: false, pausa: 0, espera: 0, escolha: null, precisa: false, descansando: false, pulso: 0,
  raio, centro: null, voltando: false, ordem: false, vazio: false, mora: null,
  tempo: 0, quedas: [], caiu: false, regresso: false, forte: false, skill: 0,
});

// desliga e apaga o círculo; o tamanho continua
export const apagaCaca = (caca) => Object.assign(caca, criaCaca(caca.raio));

export const raioDe = (caca, mundo) => caca.raio ?? mundo.cfg.circulo.raio;

// botões e teclas − e +: sentido -1 ou 1. Vale também com a caça desligada
export function mudaRaio(caca, mundo, sentido) {
  const { min, max, toque } = mundo.cfg.circulo;
  caca.raio = Math.max(min, Math.min(max, raioDe(caca, mundo) + sentido * toque));
  Object.assign(caca, { espera: 0, vazio: false, mora: null });
}

const doCentro = (caca, x, z) => Math.hypot(x - caca.centro[0], z - caca.centro[1]);
const noCirculo = (caca, mundo, l) => doCentro(caca, l.x, l.z) <= raioDe(caca, mundo) + EPS;
// está em cima do herói, atacando: contra esse ele se defende, dentro ou fora do círculo
const ataca = (mundo, l) => l.alerta && aoAlcance(mundo, l);
// o caminho não passa da folga além da borda
const cabe = (caca, mundo, rota) => rota.every(([x, z]) => doCentro(caca, x, z) <= raioDe(caca, mundo) + mundo.cfg.circulo.folga);

function poeCentro(caca, mundo) {
  Object.assign(caca, { centro: [mundo.heroi.x, mundo.heroi.z], vazio: false, mora: null });
}

// algum bicho nasce no círculo, num ponto a que se chega por dentro dele? (os abatidos contam: vão renascer)
function moraAlguem(caca, mundo) {
  return mundo.lobos.some(({ origem: [x, z] }) => {
    if (doCentro(caca, x, z) > raioDe(caca, mundo) + EPS) return false;
    const rota = caminho(mundo.grade, caca.centro, [x, z], raioDe(caca, mundo) * 6);
    return rota.length > 0 && cabe(caca, mundo, rota);
  });
}

export const situacao = (caca) => (!caca.ligada ? 'desligada' : caca.caiu ? 'caido' : caca.pausa > 0 ? 'pausada' : caca.descansando ? 'descansando'
  : caca.regresso ? 'voltando' : 'cacando');

// A última queda foi a de número "limite" dentro da janela? A caça desliga quando ele reaparecer na trilha.
export function mortesDemais(caca, mundo) {
  const { limite, janela } = mundo.cfg.caca.mortes, { quedas } = caca;
  return quedas.length >= limite && quedas.at(-1) - quedas.at(-limite) <= janela + EPS;
}

// Caiu caçando: anota, espera mais que no manual e esquece o que estava fazendo. O círculo fica.
function cai(caca, mundo) {
  caca.quedas.push(caca.tempo);
  mundo.heroi.volta = mundo.cfg.caca.mortes.espera;
  Object.assign(caca, { caiu: true, regresso: false, pausa: 0, espera: 0, escolha: null, precisa: false, descansando: false, voltando: false, ordem: false, vazio: false });
}

// Reapareceu na trilha: volta a pé ao mesmo círculo ou, se morreu demais, desliga.
function levanta(caca, mundo) {
  if (mortesDemais(caca, mundo)) { apagaCaca(caca); caca.forte = true; return; }
  Object.assign(caca, { caiu: false, regresso: true });
}

export function poucaVida(mundo) {
  const h = mundo.heroi;
  return !h.morto && h.vida < h.vidaMax * mundo.cfg.caca.poucaVida;
}

// até onde o herói anda para chegar no lobo (o mesmo destino que o ataque usa)
const destino = (mundo, lobo) => pontoPerto(mundo.grade, lobo.x, lobo.z, mundo.cfg.folgaClique);

// serve: recebe a rota e diz se ela pode ser usada
function mede(mundo, ate, limite, serve = () => true) {
  const h = mundo.heroi, rota = caminho(mundo.grade, [h.x, h.z], ate, limite);
  let total = 0, x = h.x, z = h.z;
  for (const [a, b] of rota) { total += Math.hypot(a - x, b - z); x = a; z = b; }
  return rota.length && serve(rota) ? total : Infinity;
}

// metros de caminho até o lobo; Infinity se não há como chegar
export function comprimento(mundo, lobo) {
  const ate = destino(mundo, lobo);
  return ate ? mede(mundo, ate) : Infinity;
}

// O vivo de menor caminho; empate: menor número. null se nenhum dá para alcançar. serve: quais lobos contam; passa: quais rotas
export function escolheAlvo(mundo, serve = () => true, passa = () => true) {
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
    const d = mede(mundo, ate, menor * 1.1 + 2, (rota) => passa(rota, lobo));
    if (d < menor - EPS || (d < Infinity && d <= menor + EPS && lobo.id < melhor.id)) { melhor = lobo; menor = d; }
  }
  return melhor;
}

function para(mundo) {
  Object.assign(mundo.heroi, { alvo: null, rota: [] });
}

// tecla T ou botão. Morto, só desliga
export function alternaCaca(caca, mundo) {
  if (mundo.heroi.morto && !caca.ligada) return;
  const ligada = !caca.ligada;
  apagaCaca(caca);
  caca.ligada = ligada;
  if (ligada) poeCentro(caca, mundo);
  else para(mundo);
}

// Clique, tecla de andar ou Espaço: pausa e larga o alvo que a caça escolheu (o que o jogador clicou fica).
// Chamar antes de dar a ordem.
export function comandoJogador(caca, mundo) {
  if (!caca.ligada || mundo.heroi.morto) return;
  if (caca.voltando || (caca.escolha && mundo.heroi.alvo === caca.escolha)) para(mundo);
  Object.assign(caca, { escolha: null, descansando: false, voltando: false, regresso: false, ordem: true, vazio: false });
  caca.pausa = mundo.cfg.caca.volta;
}

// comando: true enquanto o jogador segura mouse, tecla de andar ou Espaço
export function passoCaca(caca, mundo, comando, dt) {
  const h = mundo.heroi;
  if (!caca.ligada) return;
  caca.tempo += dt;
  caca.skill = Math.max(0, caca.skill - dt);
  if (h.morto) { if (!caca.caiu) cai(caca, mundo); return; }
  if (caca.caiu) levanta(caca, mundo);
  if (!caca.ligada) return;
  if (comando) { comandoJogador(caca, mundo); return; }
  if (caca.pausa > 0) {
    if (h.alvo) caca.ordem = 'luta';                              // o bicho clicado: luta como na caça; a espera vem depois
    else {
      // ainda indo para onde o jogador clicou: a espera só conta depois de chegar
      caca.pausa = h.rota.length ? mundo.cfg.caca.volta : caca.pausa - dt;
      if (caca.pausa > EPS) return;
    }
    caca.pausa = caca.espera = 0;
  }
  const max = h.vidaMax, d = mundo.cfg.descanso;
  if (h.vida < max * d.bebe) beber(mundo);
  // sem poção e com pouca vida, descansa; uma vez decidido, só volta a caçar com a vida cheia
  if (h.vida >= max) caca.precisa = caca.descansando = false;
  else if (!h.pocoes && h.vida < max * d.abaixo) caca.precisa = true;
  // precisando descansar não começa luta nova: larga quem escolheu e ainda não está atacando
  if (caca.precisa && h.alvo && h.alvo === caca.escolha && !h.alvo.alerta) { para(mundo); caca.espera = 0; }
  // quem a caça escolheu e saiu do círculo (ou só se alcança por fora dele) é largado, a não ser que esteja em cima dele;
  // no regresso, larga qualquer um que se afaste: não persegue
  if (h.alvo && h.alvo === caca.escolha && !ataca(mundo, h.alvo)
    && (caca.regresso || doCentro(caca, h.alvo.x, h.alvo.z) > raioDe(caca, mundo) + mundo.cfg.circulo.folga || !cabe(caca, mundo, h.rota))) {
    para(mundo);
    caca.espera = 0;
  }
  // skills. Com a ordem do jogador acabando de terminar e ninguém clicado, ainda não: falta ver se ele parou fora do círculo
  if (caca.skill <= EPS && (h.alvo || !caca.ordem) && usaSozinho(mundo, caca.regresso || caca.precisa)) caca.skill = mundo.cfg.skills.espera;
  // guarda o alvo até morrer; só larga se ficar sem caminho
  if (h.alvo) {
    if (h.rota.length || aoAlcance(mundo, h.alvo) || comprimento(mundo, h.alvo) < Infinity) { caca.descansando = false; return; }
    para(mundo);
  }
  // o bicho clicado caiu (ou ficou sem caminho): a espera começa agora
  if (caca.ordem === 'luta') {
    Object.assign(caca, { ordem: true, pausa: mundo.cfg.caca.volta });
    return;
  }
  // o que o jogador mandou acabou: se ele parou fora do círculo, volta a pé ao centro; dentro, caça dali
  if (caca.ordem) {
    caca.ordem = false;
    caca.regresso = !noCirculo(caca, mundo, h);
  }
  // com regresso, vale mesmo sem estar andando para lá: a luta pode acabar em cima do centro
  if ((caca.voltando || caca.regresso) && doCentro(caca, h.x, h.z) <= mundo.cfg.circulo.chegou) {
    para(mundo);
    caca.voltando = caca.regresso = false;
  }
  caca.espera -= dt;
  if (caca.espera <= EPS) {
    // precisando descansar, só enfrenta quem já está atacando (alertado e com caminho até ele);
    // no regresso, só quem está em cima dele
    const lobo = escolheAlvo(mundo, (l) => (!caca.regresso && noCirculo(caca, mundo, l) && (!caca.precisa || l.alerta)) || ataca(mundo, l),
      (rota, l) => ataca(mundo, l) || cabe(caca, mundo, rota));
    if (lobo) {
      Object.assign(caca, { espera: 0, escolha: lobo, descansando: false, voltando: false, vazio: false });
      ordenaAtaque(mundo, lobo);
      return;
    }
    caca.espera = mundo.cfg.caca.procura;
    if (caca.precisa) {
      if (!caca.descansando) {
        para(mundo);
        Object.assign(caca, { descansando: true, voltando: false, pulso: 0 });
      }
    } else {
      caca.vazio = !(caca.mora ??= moraAlguem(caca, mundo));
      if (!h.rota.length && doCentro(caca, h.x, h.z) > mundo.cfg.circulo.chegou) {
        caca.voltando = vaiPara(h, mundo.grade, ...caca.centro, mundo.cfg.folgaClique) !== null;
      }
    }
  }
  if (!caca.descansando) return;
  caca.pulso += dt;
  if (caca.pulso < d.cada - EPS) return;
  caca.pulso -= d.cada;
  cura(mundo, d.cura, true);
  if (h.vida >= max) caca.precisa = caca.descansando = false;
}
