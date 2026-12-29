// Mochila (tecla I): espaços do corpo, 30 lugares, a peça escolhida com a comparação, e os avisos do meio da tela ("Caiu", "Pegou"...).
// Só mostra o que a regra diz; quem equipa, tira e joga fora é o main.
import { ESPACOS, baseDe, mochilaCheia, naMochila, nivelBasta, pecaDe, vestida } from '../regras/itens.js';
import { comparaPeca } from '../regras/combate.js';

const $ = (id) => document.getElementById(id);
const numero = (n, casas) => n.toFixed(casas).replace('.', ',');
const cria = (tag, classe = '', texto = '') => Object.assign(document.createElement(tag), { className: classe, textContent: texto });

const NOME = { arma: 'Arma', maos: 'Mãos', peito: 'Peito', acessorio: 'Acessório', botas: 'Botas' };
const LINHAS = [['dano', 'Dano por golpe', 0], ['golpes', 'Golpes por segundo', 2], ['dps', 'Dano por segundo', 1], ['vida', 'Vida máxima', 0], ['cura', 'Vida por abate', 0], ['corrida', 'Corrida (metros por segundo)', 2]];
const ATRIBUTO = { dano: 'de dano', cadencia: '% de velocidade de ataque', vida: 'de vida', curaAbate: 'de vida por abate', movimento: '% de movimento' };
const DE_SEMPRE = 'espada e escudo de sempre';      // a arma que o Tanker já segura não é item
const AVISO = { cheia: 'Mochila cheia', semAlvo: 'Nenhum inimigo ao alcance' };      // por tipo de evento; semAlvo é do Abalo
const SINAL = { Melhor: '▲', Pior: '▼', Troca: '◆', Igual: '=' };

// ícones provisórios, na cor da raridade (a do texto em volta)
const FORMAS = {
  arma: 'M20 2l-1 5-8 8-2-2 8-8zM7 12l5 5-1.500 1.500-1.800-1.800L5 20.400 3.600 19l3.700-3.700-1.800-1.800z',
  maos: 'M7 21v-6l-3-4 2-1.5 2 2V5h2v6V3h2v8V4h2v7V6h2v9l-2 6z',
  peito: 'M8 3l-5 3 2 5 2-1v11h10V10l2 1 2-5-5-3-2 3h-4z',
  acessorio: 'M9 3h6l2 3-3 3a6.5 6.5 0 1 1-4 0L7 6zm3 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  botas: 'M8 3h7v10l5 3.500V21H7v-4z',
};
function icone(espaco) {
  const el = cria('i', 'icone');
  el.innerHTML = `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${FORMAS[espaco]}"/></svg>`;
  return el;
}

const frase = (nome, v) => `+${v}${ATRIBUTO[nome][0] === '%' ? '' : ' '}${ATRIBUTO[nome]}`;
const frases = (numeros) => Object.keys(ATRIBUTO).filter((nome) => numeros[nome]).map((nome) => frase(nome, numeros[nome])).join(' · ');

export function criaMochila({ mundo, cfg, equipa, tira, jogaFora }) {
  const painel = $('mochila'), botao = $('botao-mochila'), grade = $('lugares'), detalhe = $('detalhe'), avisos = $('achou');
  let vista = null, resta = [], escolhida = null, perguntando = false;

  // nenhum botão fica com o foco: Espaço é só o golpe
  function faz(b, acao) {
    b.tabIndex = -1;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', acao);
    return b;
  }
  const escolhe = (uid) => { escolhida = uid; perguntando = false; vista = null; };
  faz($('fecha-mochila'), () => abre(false));

  // um lugar: serve para o corpo e para a mochila. Mostra a peça, o sinal da comparação e o nível que falta
  function criaLugar(pai) {
    const lugar = { uid: null };
    lugar.el = faz(cria('button', 'lugar-peca'), () => { if (lugar.uid !== null) escolhe(lugar.uid); });
    pai.append(lugar.el);
    return lugar;
  }
  function poeNoLugar(lugar, peca, resumo = '') {
    const { el } = lugar, b = peca && baseDe(cfg, peca.base), falta = peca && !nivelBasta(cfg, mundo.progresso.nivel, peca);
    lugar.uid = peca?.uid ?? null;
    el.className = `lugar-peca${peca ? ` ${peca.raridade} cheio` : ''}${lugar.uid !== null && lugar.uid === escolhida ? ' escolhida' : ''}${falta ? ' travada' : ''}`;
    el.title = peca ? b.nome : '';
    el.replaceChildren(...(peca ? [icone(b.espaco)] : []));
    if (falta) el.append(cria('small', 'nivel', `nv ${b.nivel}`));
    else if (resumo) el.append(cria('small', resumo.toLowerCase(), SINAL[resumo]));
  }

  const corpo = ESPACOS.map((espaco) => {
    const el = cria('div'), lugar = criaLugar(el);
    el.append(cria('small', '', NOME[espaco]));
    $('espacos').append(el);
    return { espaco, lugar };
  });
  const lugares = Array.from({ length: cfg.itens.mochila }, () => criaLugar(grade));

  function mostraEscolhida(resumos) {
    const { itens } = mundo, peca = escolhida === null ? null : pecaDe(itens, escolhida);
    detalhe.replaceChildren();
    if (!peca) {
      const texto = naMochila(itens).length ? 'Clique numa peça para ver, vestir ou jogar fora.' : itens.achados.length ? 'Mochila vazia.' : 'Nenhuma ainda. Clique nas peças caídas para pegar.';
      detalhe.append(cria('p', 'nota', texto));
      if (itens.equipado.arma === null) detalhe.append(cria('p', 'nota', `Arma: ${DE_SEMPRE}.`));
      return;
    }
    const b = baseDe(cfg, peca.base), r = cfg.itens.raridades[peca.raridade], veste = vestida(itens, peca.uid), resumo = resumos.get(peca.uid);
    const topo = cria('div', 'topo-peca'), nome = cria('div', peca.raridade, b.nome), acoes = cria('div', 'acoes');
    nome.append(cria('small', '', `${NOME[b.espaco]} · ${r.nome} · nível ${b.nivel}`));
    topo.append(nome, cria('b', veste ? '' : resumo.resumo.toLowerCase(), veste ? 'Vestida' : `${SINAL[resumo.resumo]} ${resumo.resumo}`));
    detalhe.append(topo, cria('p', '', frases(b)));
    if (Object.keys(peca.atributos).length) detalhe.append(cria('p', peca.raridade, frases(peca.atributos)));
    if (b.habilidade) detalhe.append(cria('p', 'nota', 'O efeito de habilidade ainda não vale.'));
    detalhe.append(acoes);
    const botaoDe = (texto, acao, classe = '') => { const q = faz(cria('button', classe, texto), acao); acoes.append(q); return q; };
    if (veste) {
      const cheia = mochilaCheia(cfg, itens);
      botaoDe(cheia ? 'Tirar: mochila cheia' : 'Tirar', () => { tira(b.espaco); }).disabled = cheia;
      return;
    }
    const some = () => { jogaFora(peca.uid); escolhe(null); };
    if (perguntando) {
      acoes.append(cria('span', '', 'Apagar para sempre?'));
      botaoDe('Jogar fora', some, 'perigo');
      botaoDe('Cancelar', () => escolhe(peca.uid));
    } else {
      const pode = nivelBasta(cfg, mundo.progresso.nivel, peca);
      botaoDe(pode ? 'Equipar' : `precisa nível ${b.nivel}`, () => equipa(peca.uid)).disabled = !pode;
      botaoDe('Jogar fora', () => { if (r.confirma) { escolhe(peca.uid); perguntando = true; } else some(); });
    }
    const uid = itens.equipado[b.espaco], atual = uid !== null ? baseDe(cfg, pecaDe(itens, uid).base).nome : b.espaco === 'arma' && DE_SEMPRE;
    detalhe.append(cria('p', 'nota', atual ? `No lugar de: ${atual}` : 'O espaço está vazio.'));
    const conta = cria('div', 'conta');
    for (const [chave, rotulo, casas] of LINHAS) {
      const { antes, depois, muda } = resumo.linhas[chave];
      if (muda) conta.append(cria('span', '', rotulo), cria('span', muda > 0 ? 'sobe' : 'desce', `${numero(antes, casas)} → ${numero(depois, casas)} ${muda > 0 ? '▲' : '▼'}`));
    }
    if (!conta.childElementCount) conta.append(cria('span', '', 'Não muda nada.'));
    detalhe.append(conta);
  }

  function preenche() {
    const { itens, progresso } = mundo, soltas = naMochila(itens), resumos = new Map(soltas.map((p) => [p.uid, comparaPeca(mundo, p.uid)]));
    const melhor = soltas.find((p) => resumos.get(p.uid).resumo === 'Melhor' && nivelBasta(cfg, progresso.nivel, p));
    if (escolhida !== null && !pecaDe(itens, escolhida)) escolhe(null);
    for (const { espaco, lugar } of corpo) poeNoLugar(lugar, itens.equipado[espaco] === null ? null : pecaDe(itens, itens.equipado[espaco]));
    lugares.forEach((l, i) => poeNoLugar(l, soltas[i] ?? null, soltas[i] && resumos.get(soltas[i].uid).resumo));
    $('usados').textContent = `${soltas.length}/${cfg.itens.mochila}`;
    $('usados').className = mochilaCheia(cfg, itens) ? 'pior' : '';
    mostraEscolhida(resumos);
    botao.dataset.melhor = String(!!melhor);
    botao.title = melhor ? 'Há uma peça melhor que a atual' : '';
    return melhor;
  }

  // ao abrir já mostra a primeira peça Melhor, se houver
  function abre(sim) {
    painel.hidden = !sim;
    escolhe(null);
    if (sim) escolhe(preenche()?.uid ?? null);
  }

  function avisa(...partes) {
    const el = cria('div');
    el.append(...partes);
    avisos.append(el);
    resta.push({ el, t: cfg.visual.avisoPeca });
    if (resta.length > 3) resta.shift().el.remove();     // pegando várias seguidas, só os últimos
    return el;
  }

  return {
    alterna: () => abre(painel.hidden),
    fecha: () => abre(false),
    // some com os avisos (recomeçar do zero)
    limpa() { resta = []; avisos.replaceChildren(); },
    // o que caiu, foi pego ou não coube neste quadro; chamar antes de o combate consumir os eventos
    ouve() {
      for (const e of mundo.eventos) {
        if (e.tipo === 'caiu' || e.tipo === 'pegou') avisa(e.tipo === 'caiu' ? 'Caiu: ' : 'Pegou: ', cria('b', e.raridade, baseDe(cfg, e.base).nome));
        else if (AVISO[e.tipo]) {
          // clicando várias vezes, um aviso só
          resta = resta.filter((a) => a.el.dataset.aviso !== e.tipo || a.el.remove());
          avisa(cria('b', 'pior', AVISO[e.tipo])).dataset.aviso = e.tipo;
        }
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
      const agora = [nivel, forca, agilidade, vitalidade, ...achados.map((p) => p.uid), '|', ...ESPACOS.map((e) => equipado[e])].join();
      if (agora !== vista) { vista = agora; preenche(); }
    },
  };
}
