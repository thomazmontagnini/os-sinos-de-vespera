// Os ícones do Guerreiro (spec 22): uma folha só, feita por nós, 6 por linha. Skill e melhoria são pintadas; passiva, gravada em bronze.
// Só vem depois de o jogo abrir. Até chegar, ou se não chegar, cada tela fica com o desenho simples dela.
const FOLHA = 'assets/icones/guerreiro.webp', LADO = 192, COLUNAS = 6, PEQUENO = 64;
const ORDEM = [
  'giro', 'abalo', 'bastiao', 'tranca', 'capa', 'ponte-de-bracos',
  'estoque', 'guarda', 'martelo', 'praca-aberta', 'limalha', 'amparo',
  'duelo', 'mais-largo', 'ombro', 'tempera', 'mais-firme', 'bagagem',
  'bigorna', 'ponte', 'escudo-varzea', 'rebites', 'esgrimista', 'lamina',
  'angulo', 'sino', 'forca', 'destreza', 'inteligencia', 'dano',
  'vida', 'velocidade', 'potencia', 'cura',
];
// na árvore de skills, os que têm no jogo um id diferente do nome do ícone
const DA_SKILL = { ponte: 'ponte-de-bracos', retorno: 'guarda', praca: 'praca-aberta', largo: 'mais-largo', firme: 'mais-firme' };
const LINHAS = Math.ceil(ORDEM.length / COLUNAS), lugar = (nome) => { const i = ORDEM.indexOf(nome); return [i % COLUNAS, Math.floor(i / COLUNAS)]; };

let folha = null, vindo = null;
// pode ser chamada de novo: a folha vem uma vez só. A classe com-icones troca os desenhos simples pelos pintados
export function carregaIcones() {
  return vindo ??= new Promise((pronto) => {
    const i = new Image();
    i.onload = () => { folha = i; document.documentElement.classList.add('com-icones'); pronto(); };
    i.src = FOLHA;
  });
}

// HTML: o elemento vira a janela para o ícone; a imagem está em .pintado, no index.html
export function pinta(el, id) {
  const [x, y] = lugar(DA_SKILL[id] ?? id);
  el.classList.add('pintado');
  el.style.backgroundPosition = `${(x / (COLUNAS - 1)) * 100}% ${(y / (LINHAS - 1)) * 100}%`;
  return el;
}
// SVG, em volta do zero
export function noSvg(id, raio) {
  const [x, y] = lugar(DA_SKILL[id] ?? id), d = raio * 2;
  return `<svg class="pintura" x="${-raio}" y="${-raio}" width="${d}" height="${d}" viewBox="${x * LADO} ${y * LADO} ${LADO} ${LADO}"><image href="${FOLHA}" width="${COLUNAS * LADO}" height="${LINHAS * LADO}"/></svg>`;
}
// Canvas: já recortado, claro ou escuro, em dois tamanhos, para não reduzir a folha a cada quadro. null: ainda não veio
const cortes = {};
export function noCanvas(nome, claro, pontos) {
  if (!folha) return null;
  const lado = pontos > PEQUENO ? LADO : PEQUENO, chave = `${nome}|${claro}|${lado}`;
  if (cortes[chave]) return cortes[chave];
  const o = document.createElement('canvas'), q = o.getContext('2d'), [x, y] = lugar(nome);
  o.width = o.height = lado;
  q.imageSmoothingQuality = 'high';
  q.drawImage(folha, x * LADO, y * LADO, LADO, LADO, 0, 0, lado, lado);
  if (!claro) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = '#0a0a0a60'; q.fillRect(0, 0, lado, lado); }
  return cortes[chave] = o;
}
