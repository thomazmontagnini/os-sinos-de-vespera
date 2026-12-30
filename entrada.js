// Mouse e teclado. Só recolhe o que o jogador fez; quem decide é o main.
const SKILLS = { KeyQ: 'giro', KeyF: 'abalo', KeyC: 'bastiao' };
const ANDAR = { KeyW: 'cima', ArrowUp: 'cima', KeyS: 'baixo', ArrowDown: 'baixo', KeyA: 'esquerda', ArrowLeft: 'esquerda', KeyD: 'direita', ArrowRight: 'direita' };

export function criaEntrada(tela, acoes) {
  const apertadas = new Set();
  const mouse = { x: 0, y: 0, segurando: false };
  let espaco = false, apertou = false, bebeu = false, skills = [];
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // com uma das duas árvores aberta, andar, bater, skill, corrida e teste não chegam ao jogo; as setas e o Espaço são dela
    if (acoes.naArvore() && (ANDAR[e.code] || SKILLS[e.code] || ['Space', 'KeyZ', 'KeyB'].includes(e.code))) return;
    if (ANDAR[e.code]) { apertadas.add(e.code); e.preventDefault(); return; }
    // o preventDefault impede rolar a página e "clicar" no botão focado
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) espaco = apertou = true; return; }
    if (e.code === 'Tab') e.preventDefault();        // não troca o foco; Alt+Tab já saiu lá em cima
    if (e.repeat) return;
    // pelo sinal, que muda de lugar entre teclados; o código cobre os botões da tela e o "=" sem Shift
    if (e.key === '-' || e.code === 'Minus' || e.code === 'NumpadSubtract') acoes.circulo(-1);
    else if (e.key === '+' || e.code === 'Equal' || e.code === 'NumpadAdd') acoes.circulo(1);
    else if (e.code === 'KeyZ') acoes.alternaCorrida();
    else if (e.code === 'KeyB') acoes.teste();
    else if (e.code === 'KeyT') acoes.caca();
    else if (e.code === 'KeyP') acoes.arvore();
    else if (e.code === 'KeyI') acoes.mochila();
    else if (e.code === 'KeyK') acoes.skills();
    else if (e.code === 'Tab' || e.code === 'KeyM') acoes.mapa();
    else if (e.code === 'KeyR') bebeu = true;
    else if (SKILLS[e.code]) skills.push(SKILLS[e.code]);
    else if (e.code === 'Escape') acoes.cancela();
  });
  addEventListener('keyup', (e) => {
    if (e.code === 'Space') { if (!acoes.naArvore()) e.preventDefault(); espaco = false; }
    apertadas.delete(e.code);
  });
  const solta = () => { apertadas.clear(); mouse.segurando = false; espaco = apertou = bebeu = false; skills = []; };
  addEventListener('blur', solta);
  tela.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    Object.assign(mouse, { x: e.clientX, y: e.clientY, segurando: true });
    tela.setPointerCapture(e.pointerId);
    acoes.clique();
  });
  tela.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  for (const tipo of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    tela.addEventListener(tipo, () => { mouse.segurando = false; });
  }
  tela.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    if (e.target.closest?.('#mochila, #arvore, #skills')) return;      // ali o scroll rola a lista, ou aproxima a árvore
    e.preventDefault();
    acoes.rola(e.deltaY * (e.deltaMode === 1 ? 33 : 1));
  }, { passive: false });
  return {
    mouse,
    // larga tudo o que estava apertado (a árvore abriu por cima)
    solta,
    // Espaço segurado, ou um toque que ainda não foi visto pela regra
    golpe() {
      const sim = espaco || apertou;
      apertou = false;
      return sim;
    },
    // um toque em R (ou no botão) que ainda não foi visto pela regra
    pocao() {
      const sim = bebeu;
      bebeu = false;
      return sim;
    },
    // as skills pedidas por Q, F e C (ou pelos ícones) que ainda não foram vistas pela regra
    skills() {
      const quais = skills;
      skills = [];
      return quais;
    },
    teclas() {
      const t = { cima: false, baixo: false, esquerda: false, direita: false };
      for (const c of apertadas) t[ANDAR[c]] = true;
      return t;
    },
  };
}
