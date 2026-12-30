// Barra de XP, moedas, materiais e aviso de nível. Só mostra o que a regra diz.
import { barraDoNivel, noMaximo, podePegar, pontosLivres } from '../regras/progresso.js';

const $ = (id) => document.getElementById(id);
const numero = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };

export function criaPainel({ mundo, cfg }) {
  const aviso = $('aviso'), botao = $('botao-arvore');
  let visto = mundo.progresso.nivel, avisa = 0;

  return {
    mostra(dt) {
      const p = mundo.progresso, livres = pontosLivres(cfg, p), cheio = noMaximo(cfg, p), barra = barraDoNivel(cfg, p.nivel);
      if (p.nivel > visto) {
        const mais = (p.nivel - visto) * cfg.progresso.pontos;
        escreve(aviso, `Nível ${p.nivel}!  +${mais} ${mais === 1 ? 'ponto' : 'pontos'} (P)`);
        avisa = cfg.visual.avisoNivel;
      }
      if (p.nivel < visto) avisa = 0;
      visto = p.nivel;
      avisa = Math.max(0, avisa - dt);
      aviso.hidden = !avisa;
      aviso.style.opacity = Math.min(1, avisa / 0.4);

      escreve($('nivel'), `Nível ${p.nivel}`);
      escreve($('xp'), cheio ? 'nível máximo' : `${numero(p.xp)} / ${numero(barra)} XP`);
      const largura = `${cheio ? 100 : (100 * p.xp) / barra}%`;
      if ($('xp-cheio').style.width !== largura) $('xp-cheio').style.width = largura;
      escreve($('moedas'), `Moedas ${numero(p.moedas)}`);
      for (const [nome, rotulo] of [['couro', 'Couro'], ['fibra', 'Fibra'], ['po', 'Pó']]) escreve($(nome), `${rotulo} ${numero(p[nome])}`);
      escreve(botao, livres ? `Árvore (P): ${livres}` : 'Árvore (P)');
      botao.dataset.livres = String(podePegar(cfg, p));      // com tudo pego, os que sobram não chamam
    },
  };
}
