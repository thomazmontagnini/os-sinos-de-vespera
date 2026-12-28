// Mochila (tecla I): espaços, peças achadas, comparação e os avisos "Caiu" e "Pegou". Só mostra o que a regra diz; quem equipa e tira é o main.
import { ESPACOS, nivelBasta, pecaDe } from '../regras/itens.js';
import { comparaPeca } from '../regras/combate.js';

const $ = (id) => document.getElementById(id);
const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };
const numero = (n, casas) => n.toFixed(casas).replace('.', ',');
const cria = (tag, classe = '', texto = '') => Object.assign(document.createElement(tag), { className: classe, textContent: texto });

const NOME = { maos: 'Mãos', peito: 'Peito', acessorio: 'Acessório' };
const LINHAS = [['dano', 'Dano por golpe', 0], ['golpes', 'Golpes por segundo', 2], ['vida', 'Vida máxima', 0], ['dps', 'Dano por segundo', 1]];
const SINAL = { 1: ['▲', 'sobe'], '-1': ['▼', 'desce'], 0: ['', ''] };

// ícones provisórios, na cor da raridade (a do texto em volta)
const FORMAS = {
  maos: 'M7 21v-6l-3-4 2-1.5 2 2V5h2v6V3h2v8V4h2v7V6h2v9l-2 6z',
  peito: 'M8 3l-5 3 2 5 2-1v11h10V10l2 1 2-5-5-3-2 3h-4z',
  acessorio: 'M9 3h6l2 3-3 3a6.5 6.5 0 1 1-4 0L7 6zm3 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
};
function iconeDaPeca(cfg, id) {
  const { espaco, raridade } = pecaDe(cfg, id), el = cria('i', `icone ${raridade}`);
  el.innerHTML = `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${FORMAS[espaco]}"/></svg>`;
  return el;
}

const atributosDe = (p) => [p.dano && `+${p.dano} de dano`, p.cadencia && `+${p.cadencia}% de velocidade de ataque`, p.vida && `+${p.vida} de vida`].filter(Boolean).join(' · ');

export function criaMochila({ mundo, cfg, equipa, tira }) {
  const painel = $('mochila'), botao = $('botao-mochila'), lista = $('pecas'), avisos = $('achou');
  const cartoes = new Map();
  let vista = null, resta = [];

  // nenhum botão fica com o foco: Espaço é só o golpe
  function faz(b, acao) {
    b.tabIndex = -1;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', acao);
    return b;
  }
  faz($('fecha-mochila'), () => abre(false));

  const espacos = ESPACOS.map((espaco) => {
    const el = cria('div', 'linha'), icone = cria('span', 'lugar-icone'), texto = cria('div', '', NOME[espaco]), nome = cria('small');
    const b = faz(cria('button', '', 'Tirar'), () => tira(espaco));
    texto.append(nome);
    el.append(icone, texto, b);
    $('espacos').append(el);
    return { espaco, icone, nome, b };
  });

  function cartao(id) {
    const p = pecaDe(cfg, id), el = cria('div', 'peca'), topo = cria('div', 'topo-peca'), nome = cria('div', p.raridade, p.nome);
    nome.append(cria('small', '', `${NOME[p.espaco]} · ${p.raridade} · nível ${p.nivel}`));
    const b = faz(cria('button'), () => equipa(id)), resumo = cria('b'), conta = cria('div', 'conta');
    topo.append(iconeDaPeca(cfg, id), nome, resumo, b);
    const linhas = LINHAS.map(([chave, rotulo, casas]) => {
      const valor = cria('span');
      conta.append(cria('span', '', rotulo), valor);
      return { chave, casas, valor };
    });
    el.append(topo, cria('p', '', atributosDe(p)));
    if (p.habilidade) el.append(cria('p', 'nota', 'O efeito de habilidade ainda não vale.'));
    el.append(conta);
    lista.append(el);
    return { el, b, resumo, conta, linhas };
  }

  function preenche() {
    const { achados, equipado } = mundo.itens, { nivel } = mundo.progresso;
    let melhor = false;
    for (const e of espacos) {
      const id = equipado[e.espaco];
      e.icone.replaceChildren(...(id ? [iconeDaPeca(cfg, id)] : []));
      e.nome.textContent = id ? pecaDe(cfg, id).nome : 'vazio';
      e.nome.className = id ? pecaDe(cfg, id).raridade : '';
      e.b.hidden = !id;
    }
    for (const [id, c] of cartoes) if (!achados.includes(id)) { c.el.remove(); cartoes.delete(id); }
    for (const id of achados) {
      if (!cartoes.has(id)) cartoes.set(id, cartao(id));
      const c = cartoes.get(id), veste = Object.values(equipado).includes(id), pode = nivelBasta(cfg, nivel, id), { linhas, resumo } = comparaPeca(mundo, id);
      melhor ||= !veste && pode && resumo === 'Melhor';
      c.resumo.textContent = veste ? '' : resumo;
      c.resumo.className = resumo.toLowerCase();
      c.b.textContent = veste ? 'Equipada' : pode ? 'Equipar' : `precisa nível ${pecaDe(cfg, id).nivel}`;
      c.b.disabled = veste || !pode;
      c.conta.hidden = veste;
      for (const { chave, casas, valor } of c.linhas) {
        const { antes, depois, muda } = linhas[chave], [seta, classe] = SINAL[muda];
        valor.textContent = muda ? `${numero(antes, casas)} → ${numero(depois, casas)} ${seta}` : `${numero(antes, casas)} (igual)`;
        valor.className = classe;
      }
    }
    $('sem-pecas').hidden = achados.length > 0;
    botao.dataset.melhor = String(melhor);
    botao.title = melhor ? 'Há uma peça melhor que a atual' : '';
  }

  function abre(sim) { painel.hidden = !sim; }

  return {
    alterna: () => abre(painel.hidden),
    fecha: () => abre(false),
    // some com os avisos (recomeçar do zero)
    limpa() { resta = []; avisos.replaceChildren(); },
    // peças que caíram ou foram pegas neste quadro; chamar antes de o combate consumir os eventos
    ouve() {
      for (const e of mundo.eventos) {
        if (e.tipo !== 'caiu' && e.tipo !== 'pegou') continue;
        const p = pecaDe(cfg, e.id), el = cria('div', '', e.tipo === 'caiu' ? 'Caiu: ' : 'Pegou: ');
        el.append(cria('b', p.raridade, p.nome));
        avisos.append(el);
        resta.push({ el, t: cfg.visual.avisoPeca });
        if (resta.length > 3) resta.shift().el.remove();     // pegando várias seguidas, só os últimos
      }
    },
    mostra(dt, esconde) {
      avisos.hidden = esconde;
      resta = resta.filter((a) => {
        a.t -= dt;
        if (a.t <= 0) { a.el.remove(); return false; }
        a.el.style.opacity = Math.min(1, a.t / 0.5);
        return true;
      });
      // só refaz a tela quando algo de que ela depende mudou
      const { nivel, forca, agilidade, vitalidade } = mundo.progresso, { achados, equipado } = mundo.itens;
      const agora = [nivel, forca, agilidade, vitalidade, ...achados, '|', ...ESPACOS.map((e) => equipado[e])].join();
      if (agora !== vista) { vista = agora; preenche(); }
    },
  };
}
