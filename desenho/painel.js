// Barra de XP, aviso de nível e painel de pontos. Só mostra o que a regra diz; quem gasta e recomeça é o main.
import { barraDoNivel, noMaximo, pontosLivres } from '../regras/progresso.js';

const $ = (id) => document.getElementById(id);
const numero = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const virgula = (n, casas) => n.toFixed(casas).replace('.', ',');
const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };

export function criaPainel({ mundo, cfg, gasta, recomeca }) {
  const painel = $('painel'), aviso = $('aviso'), { heroi } = mundo;
  let visto = mundo.progresso.nivel, avisa = 0;

  const linhas = [...painel.querySelectorAll('[data-atributo]')].map((el) => {
    const nome = el.dataset.atributo, botao = el.querySelector('button');
    botao.addEventListener('click', () => gasta(nome));
    return { nome, botao, pontos: el.querySelector('b'), efeito: el.querySelector('small') };
  });
  const pergunta = (sim) => { $('recomecar').hidden = sim; $('confirma').hidden = !sim; };
  $('recomecar').addEventListener('click', () => pergunta(true));
  $('confirma-nao').addEventListener('click', () => pergunta(false));
  $('confirma-sim').addEventListener('click', () => { pergunta(false); recomeca(); });
  $('fecha-painel').addEventListener('click', () => abre(false));
  // nenhum botão fica com o foco: Espaço é só o golpe
  for (const b of painel.querySelectorAll('button')) {
    b.tabIndex = -1;
    b.addEventListener('mousedown', (e) => e.preventDefault());
  }

  function abre(sim) {
    painel.hidden = !sim;
    pergunta(false);
  }

  return {
    alterna: () => abre(painel.hidden),
    fecha: () => abre(false),
    mostra(dt) {
      const p = mundo.progresso, livres = pontosLivres(cfg, p), cheio = noMaximo(cfg, p), barra = barraDoNivel(cfg, p.nivel);
      if (p.nivel > visto) {
        escreve(aviso, `Nível ${p.nivel}!  +${(p.nivel - visto) * cfg.progresso.pontos} pontos (P)`);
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
      escreve($('botao-painel'), livres ? `Evoluir (P): ${livres}` : 'Evoluir (P)');
      $('botao-painel').dataset.livres = String(livres > 0);

      if (painel.hidden) return;
      escreve($('livres'), livres === 1 ? '1 ponto para gastar' : `${livres} pontos para gastar`);
      const efeito = {
        forca: `Dano ${heroi.dano}`,
        agilidade: `${virgula(1 / heroi.intervalo, 2)} golpes por segundo`,
        vitalidade: `Vida máxima ${heroi.vidaMax}`,
      };
      for (const l of linhas) {
        escreve(l.pontos, String(p[l.nome]));
        escreve(l.efeito, efeito[l.nome]);
        l.botao.disabled = !livres;
      }
    },
  };
}
