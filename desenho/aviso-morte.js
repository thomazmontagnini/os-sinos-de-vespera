// Aviso de morte (spec 10): caiu, onde, quanto falta para voltar e o que vem depois. Só lê a regra.
import { lugarEm } from '../regras/lugares.js';
import { mortesDemais } from '../regras/caca.js';

const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };

export function criaAvisoMorte({ mundo, caca, cfg }) {
  const el = document.getElementById('morte'), [titulo, linha1, linha2] = ['b', 'span', 'small'].map((q) => el.querySelector(q));
  const { heroi, mapa } = mundo, { limite, janela } = cfg.caca.mortes;
  const nome = (x, z) => lugarEm(mapa, x, z)?.nome ?? 'Bosque', vezes = `${limite} mortes em ${janela / 60} minutos`;
  let morto = false, resta = 0, lugar = '', indo = false;     // indo: o texto na tela é o da volta ao círculo

  function diz(a, b, c) { escreve(titulo, a); escreve(linha1, b); escreve(linha2, c); }

  return {
    // o jogador fez algo: o aviso que esperava por ele sai
    visto() { caca.forte = false; },
    limpa() { morto = false; resta = 0; },
    mostra(dt, esconde) {
      const caido = heroi.morto || caca.caiu;     // a caça só vê que ele levantou no passo seguinte
      if (caido) {
        if (heroi.morto) lugar = nome(heroi.x, heroi.z);
        diz('Você caiu', `${lugar} · volta em ${Math.max(1, Math.ceil(heroi.volta - 1e-9))} s`,
          !caca.ligada ? `Você vai voltar em: ${nome(mapa.inicio.x, mapa.inicio.z)}`
            : mortesDemais(caca, mundo) ? `${vezes}: a caça vai desligar` : 'Depois você volta sozinho ao círculo');
      } else if (caca.forte) {
        diz('Caça desligada', `${vezes}: este lugar está forte demais`, `${lugar}. Você está em: ${nome(mapa.inicio.x, mapa.inicio.z)}`);
      } else if (morto) {
        resta = cfg.visual.avisoVolta;
        indo = caca.regresso;
        if (indo) diz('De pé outra vez', 'Voltando ao círculo', `Mortes nesta caça: ${caca.quedas.length}`);
        else diz('De pé outra vez', `Você está em: ${nome(heroi.x, heroi.z)}`, 'Nada se perdeu');
      }
      if (indo && !caca.regresso) { indo = false; resta = 0; }     // chegou, ou o jogador assumiu
      morto = caido;
      const fixo = morto || caca.forte;
      resta = fixo ? 0 : Math.max(0, resta - dt);
      el.hidden = esconde || !(fixo || resta);
      el.style.opacity = fixo ? 1 : Math.min(1, resta / 0.5);
    },
  };
}
