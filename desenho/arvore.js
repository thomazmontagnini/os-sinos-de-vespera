// A árvore na tela (spec 19, tecla P): mapa escuro que se arrasta e aproxima, a janelinha ao lado do ponto e o resumo do herói.
// Só mostra o que a regra diz; quem pega, troca, tira e recomeça é o main. Geometria e desenho do esboço aprovado por Thomaz.
import { ABERTOS, ATRIBUTOS, COMECO, LIGACOES, LIGACOES_BREVE, PONTOS, pego, quantos, rota, saem, somaArvore, vizinhos } from '../regras/arvore.js';
import { pontosLivres } from '../regras/progresso.js';
import { arredonda, potencia } from '../regras/efeitos.js';
import { LINHAS, PONTOS as FUNDO } from './arvore-fundo.js';

const $ = (id) => document.getElementById(id);
const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };
const virgula = (n) => String(+n.toFixed(2)).replace('.', ',');
const pct = (n) => `${virgula(n * 100)}%`;
const pontos = (n) => (n === 1 ? '1 ponto' : `${n} pontos`);

const NOME = { F: 'Força', D: 'Destreza', I: 'Inteligência' }, COR = { F: '#b4473a', D: '#6f9a52', I: '#5a86b8' }, BRONZE = '#b98a52';
const DA = {
  F: (q, n) => `+${n * q.forca.dano} de dano, +${n * q.forca.vida} de vida`,
  D: (q, n) => `+${pct(n * q.destreza)} de velocidade de ataque`,
  I: (q, n) => `+${n * q.inteligencia} na potência das skills`,
};
// o que cada ponto faz, com os números do config. P: a potência de agora; cfg: para os números de sempre das skills
const EFEITO = {
  cES1S: (n) => `+${n.vida} de vida.`,
  cES1D: (n) => `Quando o Abalo acerta, o próximo golpe que você receber em até ${n.ate} s tira ${pct(n.menos)} menos.`,
  cES1E: (n) => `Ao usar o Bastião, você anda ${pct(n.mais)} mais rápido por ${n.dura} s.`,
  cES1P: (n, P) => `Quando o Giro acerta, você ganha por ${n.dura} s uma barreira de ${pct(n.parte)} da potência (agora ${arredonda(P * n.parte)}), gasta antes da vida.`,
  cES1B: (n, P, cfg) => `O Giro alcança ${virgula(n.raio)} m, em vez de ${virgula(cfg.skills.lista.giro.raio)} m, e quem ele acerta anda ${pct(n.lento)} mais devagar por ${n.dura} s.`,
  cES1A: (n) => `Toda barreira sua dura ${n.mais} s a mais.`,
  cES1T: (n, P) => `Se um golpe deixar você vivo com menos de ${pct(n.abaixo)} da vida, recupera ${pct(n.parte)} da potência (agora ${arredonda(P * n.parte)}). No máximo uma vez a cada ${n.espera} s.`,
  cES2S: (n) => `Cada terceiro golpe normal seguido no mesmo alvo bate ${pct(n.mais)} mais, e o próximo golpe que você receber em até ${n.ate} s tira ${pct(n.menos)} menos.`,
  cES2D: (n) => `Quando o Abalo acerta, os ${n.golpes} golpes normais seguintes, em até ${n.ate} s, batem ${pct(n.mais)} mais.`,
  cES2E: (n) => `Ao usar o Bastião, você ataca ${pct(n.mais)} mais rápido por ${n.dura} s.`,
  cES2P: (n) => `O Giro deixa um corte que tira ${pct(n.parte)} do seu dano por segundo, por ${n.dura} s. De novo, só renova.`,
  cES2B: (n) => `O Giro que acerta um único bicho bate mais ${pct(n.mais)} do seu dano.`,
  cES2A: (n) => `O terceiro golpe do Esgrimista da Forja também tira ${virgula(n.tira)} s da recarga do Abalo, no máximo uma vez a cada ${n.espera} s.`,
};
// sem isto o efeito fica guardado: uma skill, ou outro ponto
const PRECISA = { cES1D: 'abalo', cES1E: 'bastiao', cES1P: 'giro', cES1B: 'giro', cES2D: 'abalo', cES2E: 'bastiao', cES2P: 'giro', cES2B: 'giro', cES1A: 'cES1P', cES2A: 'cES2S' };

const RAIO = { 1: 15, 2: 30, 3: 50, 4: 66 };
const tamanhoDe = (p) => (p.tipo === 'comeco' ? 4 : p.tipo === 'atributo' ? 1 : p.id.endsWith('U') ? 3 : 2);
const FORMAS = {
  escudo: 'M0-9L8-6V1C8 6 4 9 0 11C-4 9-8 6-8 1V-6Z', espada: 'M-8 9L-4 5M-7 3L-2 8M-4 5L8-9M8-9L8-4L-2 6', estrela: 'M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z',
  malho: 'M-7-8H7V-1H-7ZM0-1V10', folha: 'M0 10V-2M0-10C8-5 8 3 0 6C-8 3-8-5 0-10', sino: 'M0-13C8-13 9-4 10 3L13 8H-13L-10 3C-9-4-8-13 0-13ZM-3 8A3 3 0 0 0 3 8',
};
const FORMA_DE = { U: 'sino', X: 'espada', Y: 'espada', A: 'escudo', S: 'estrela', P: 'estrela', D: 'malho', B: 'malho', E: 'folha', T: 'folha' };
// a moldura pintada é torta: centro e escala medidos na imagem de 1254 px
const ARO = { e: 1242 / 1254, x: 625.5, y: 613 };
const TORRE = { x: 0, y: 2330, lado: 1500 };
const RAMOS = [['cES1S', 318, 1078], ['cES2S', -318, 1078]];      // o nome do ramo sai do primeiro ponto dele, para fora
const CAIXA = { y: 1130, larg: 1000, alt: 1340 };      // a parte do Guerreiro, do retrato à estrada de fora

// pega, troca, tira, esvazia e recomeca mudam a regra; fechou(): chamado ao fechar
export function criaArvore({ mundo, cfg, pega, troca, tira, esvazia, recomeca, aoFechar }) {
  const caixa = $('arvore'), tela = $('arvore-mapa'), ficha = $('ficha'), resumo = $('resumo'), c = tela.getContext('2d');
  const { heroi } = mundo, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icones = Object.fromEntries(Object.entries(FORMAS).map(([nome, d]) => [nome, new Path2D(d)]));
  const nos = Object.values(PONTOS).map((p) => ({ ...p, t: tamanhoDe(p), forma: FORMA_DE[p.id.at(-1)] }));
  const fundo = FUNDO.map(([x, y, t], i) => ({ id: `fundo${i}`, x, y, t, tipo: 'nevoa' }));
  const porId = Object.fromEntries([...nos, ...fundo].map((n) => [n.id, n])), ponta = (p) => (typeof p === 'number' ? fundo[p] : porId[p]);

  let W = 0, H = 0, D = 1, cam = { x: 0, y: 0, z: 0.4 }, voo = null, sujo = true, relogio = 0, ultimo = 0, vista = '';
  let olho = null, sobre = null, caminho = [];       // olho: o ponto da janelinha; caminho: o que ele custaria

  const img = {};
  for (const nome of ['aro', 'guerreiro', 'retrato', 'bandeiras']) {
    const i = new Image();
    i.onload = () => { img[nome] = i; sujo = true; };
    i.src = `assets/arvore/${nome}.webp`;
  }
  // imagem com a borda sumindo no escuro, feita uma vez
  const moles = {};
  function mole(nome, r0) {
    if (!img[nome] || moles[nome]) return moles[nome];
    const s = 700, o = document.createElement('canvas'), q = o.getContext('2d');
    o.width = o.height = s;
    q.drawImage(img[nome], 0, 0, s, s);
    q.globalCompositeOperation = 'destination-in';
    const g = q.createRadialGradient(s / 2, s / 2, s * 0.5 * r0, s / 2, s / 2, s * 0.5);
    g.addColorStop(0, '#000'); g.addColorStop(1, '#0000');
    q.fillStyle = g;
    q.fillRect(0, 0, s, s);
    return moles[nome] = o;
  }
  const nuvem = document.createElement('canvas');
  nuvem.width = nuvem.height = 256;
  {
    const q = nuvem.getContext('2d'), g = q.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(150,165,170,.5)'); g.addColorStop(0.5, 'rgba(120,135,140,.17)'); g.addColorStop(1, 'rgba(120,135,140,0)');
    q.fillStyle = g;
    q.fillRect(0, 0, 256, 256);
  }
  // névoa igual em toda a volta, menos na parte do Guerreiro
  const nevoas = Array.from({ length: 44 }, (_, i) => {
    const a = ((i * 137.5) % 360) * (Math.PI / 180), r = 950 + ((i * 331) % 1900);
    return [r * Math.cos(a), r * Math.sin(a), 1250, i * 1.7];
  }).filter(([x, y]) => !(y > 300 && y < 2150 && Math.abs(x) < 900));

  const naTela = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
  const noMapa = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - H / 2) / cam.z + cam.y];
  const tem = () => mundo.progresso.arvore, livres = () => pontosLivres(cfg, mundo.progresso);
  const estreita = () => W < 700, cabe = () => Math.min(W / 6050, H / 6000);

  // --- desenho
  function linha([a, b, curva = 0]) {
    const p = ponta(a), q = ponta(b), dx = q.x - p.x, dy = q.y - p.y;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.quadraticCurveTo((p.x + q.x) / 2 + dy * curva * 2, (p.y + q.y) / 2 - dx * curva * 2, q.x, q.y);
  }
  function brilho(x, y, de, ate, cor, forte) {
    const g = c.createRadialGradient(x, y, de, x, y, ate);
    g.addColorStop(0, cor + forte); g.addColorStop(1, `${cor}00`);
    c.fillStyle = g;
    c.fillRect(x - ate, y - ate, ate * 2, ate * 2);
  }
  function bola(n, on, vai) {
    const r = RAIO[n.t], breve = n.tipo === 'breve', cor = n.tipo === 'atributo' ? COR[tem()[n.id] ?? 'F'] : BRONZE;
    c.globalAlpha = breve ? 0.34 : 1;
    if (n.t === 4) {
      c.save();
      c.beginPath(); c.arc(n.x, n.y, 58, 0, 7);
      c.fillStyle = '#0b0c0c'; c.fill(); c.clip();
      if (img.retrato) c.drawImage(img.retrato, n.x - 86, n.y - 62, 172, 172);
      c.restore();
      c.beginPath(); c.arc(n.x, n.y, 60, 0, 7);
      c.strokeStyle = '#ffd79a'; c.lineWidth = 8; c.stroke();
      return;
    }
    if (on) brilho(n.x, n.y, r * 0.6, r * 2.3, cor, 'cc');
    if (n.t === 3) {
      c.save();
      c.translate(n.x, n.y); c.scale(3.5, 3.5);
      c.fillStyle = '#15130f'; c.strokeStyle = '#a2783f'; c.lineWidth = 1.1;
      c.fill(icones.sino); c.stroke(icones.sino);
      c.restore();
      return;
    }
    const g = c.createRadialGradient(n.x - r * 0.3, n.y - r * 0.4, r * 0.1, n.x, n.y, r);
    g.addColorStop(0, on ? '#fff3da' : '#3a342a'); g.addColorStop(on ? 0.45 : 0.7, on ? cor : '#121110'); g.addColorStop(1, on ? cor : '#0a0a0a');
    c.beginPath(); c.arc(n.x, n.y, r, 0, 7);
    c.fillStyle = g; c.fill();
    c.lineWidth = n.t === 2 ? 5 : 3.5;
    c.strokeStyle = on ? '#ffe3b0' : vai ? '#e6dfd0' : n.t === 2 ? '#94703f' : '#8a7048';
    c.stroke();
    if (n.t === 2) {
      c.beginPath(); c.arc(n.x, n.y, r + 6, 0, 7);
      c.lineWidth = 1.6; c.stroke();
      c.save();
      c.translate(n.x, n.y); c.scale(1.55, 1.55);
      c.lineWidth = 1.5; c.lineJoin = 'round'; c.strokeStyle = on ? '#1a1006' : cor;
      c.stroke(icones[n.forma]);
      c.restore();
    } else if (!on) {                      // vazio: só o aro e um miolo sem cor, porque o atributo ainda não foi escolhido
      c.beginPath(); c.arc(n.x, n.y, r * 0.38, 0, 7);
      c.fillStyle = '#8a7048'; c.fill();
    }
  }
  function letreiro(s, x, y, px, cor) {
    c.font = `600 ${px}px Georgia, serif`;
    c.lineWidth = px * 0.28; c.strokeStyle = '#050606d9'; c.strokeText(s, x, y);
    c.fillStyle = cor; c.fillText(s, x, y);
  }

  function desenha() {
    const { z } = cam, meus = tem(), on = (id) => id === COMECO || pego(meus, id), vai = new Set(caminho);
    c.setTransform(D, 0, 0, D, 0, 0);
    c.fillStyle = '#070808'; c.fillRect(0, 0, W, H);
    c.setTransform(D * z, 0, 0, D * z, D * (W / 2 - cam.x * z), D * (H / 2 - cam.y * z));
    // o próximo lugar, ao sul, bem escuro
    const torre = mole('bandeiras', 0.45);
    if (torre) { c.globalAlpha = 0.34; c.drawImage(torre, TORRE.x - TORRE.lado / 2, TORRE.y - TORRE.lado / 2, TORRE.lado, TORRE.lado); c.globalAlpha = 1; }
    for (const lado of [-1, 1]) brilho(lado * 313, 1336, 20, 320, BRONZE, '4a');
    // o centro: a pintura do Guerreiro na moldura
    c.fillStyle = '#050606'; c.beginPath(); c.arc(0, 0, 530, 0, 7); c.fill();
    const heroiPintado = mole('guerreiro', 0.86);
    if (heroiPintado) c.drawImage(heroiPintado, -520, -520, 1040, 1040);
    if (img.aro) {
      c.globalCompositeOperation = 'lighten';
      c.drawImage(img.aro, -ARO.x * ARO.e, -ARO.y * ARO.e, 1242, 1242);
      c.globalCompositeOperation = 'source-over';
    }
    // o resto da árvore, quase apagado
    c.lineCap = 'round';
    c.globalAlpha = 0.2;
    c.strokeStyle = '#8d8672'; c.lineWidth = 4;
    for (const e of LINHAS) { linha(e); c.stroke(); }
    c.fillStyle = '#0d0e0e'; c.lineWidth = 3.5;
    for (const n of fundo) { c.beginPath(); c.arc(n.x, n.y, n.t === 4 ? 58 : RAIO[n.t] * 0.9, 0, 7); c.globalAlpha = 0.9; c.fill(); c.globalAlpha = 0.24; c.stroke(); }
    c.globalAlpha = 0.34;
    c.strokeStyle = '#5e4c33'; c.lineWidth = 4;
    for (const e of LIGACOES_BREVE) { linha(e); c.stroke(); }
    c.globalAlpha = 1;
    for (const e of LIGACOES) {
      const [a, b] = e, aceso = on(a) && on(b), indo = !aceso && (vai.has(a) || on(a)) && (vai.has(b) || on(b)) && (vai.has(a) || vai.has(b));
      linha(e);
      c.strokeStyle = '#000'; c.lineWidth = 11; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1;
      if (aceso) { c.strokeStyle = '#f0a94a55'; c.lineWidth = 17; c.stroke(); }
      c.strokeStyle = aceso ? '#ffd79a' : indo ? '#d8cdb4' : '#6e5a3c';
      c.lineWidth = aceso ? 5 : indo ? 6 : 4.5;
      c.stroke();
    }
    for (const n of nos) bola(n, on(n.id), vai.has(n.id));
    c.globalAlpha = 1;
    for (const id of new Set([olho, sobre])) {
      const n = id && porId[id];
      if (!n) continue;
      c.beginPath(); c.arc(n.x, n.y, RAIO[n.t] + 15, 0, 7);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.setLineDash([9, 8]); c.stroke(); c.setLineDash([]);
    }
    for (const [x, y, s, f] of nevoas) {
      const d = calmo ? 0 : relogio * 0.06;
      c.globalAlpha = 0.24;
      c.drawImage(nuvem, x - s / 2 + 70 * Math.sin(d + f), y - s / 2 + 45 * Math.cos(d * 1.3 + f), s, s);
    }
    c.globalAlpha = 1;
    // nomes, sempre no tamanho da tela
    c.setTransform(D, 0, 0, D, 0, 0);
    c.textAlign = 'center'; c.lineJoin = 'round';
    if (z > 0.24) for (const [id, mx, my] of RAMOS) {
      const px = Math.max(14, Math.min(30, z * 34)), [x, y] = naTela(mx, my), lado = Math.sign(mx);
      c.font = `600 ${px}px Georgia, serif`;
      const larg = c.measureText(PONTOS[id].nome).width;
      // o resumo taparia o nome: vai em duas linhas, mais perto do ponto
      if (!estreita() && x + lado * larg < resumo.offsetLeft + resumo.offsetWidth + 8 && y + px > resumo.offsetTop) {
        const [um, ...dois] = PONTOS[id].nome.split(' ');
        [um, dois.join(' ')].forEach((t, i) => letreiro(t, x + (lado * c.measureText(t).width) / 2, y + (i - 1) * px * 1.1, px, '#ffe3b0'));
        continue;
      }
      // num celular a palavra não cabe para fora: encosta na borda
      letreiro(PONTOS[id].nome, x + (lado * larg) / 2 - lado * (z < 0.45 ? Math.max(0, Math.abs(x + lado * larg - W / 2) - W / 2 + 8) : 0), y, px, '#ffe3b0');
    }
    if (z > 0.72) for (const n of nos) if (n.tipo === 'efeito' && !n.id.endsWith('S')) { const [x, y] = naTela(n.x, n.y); letreiro(n.nome, x, y + 44 * z + 13, Math.min(18, 12 + z * 3), on(n.id) ? '#ffe3b0' : '#d5ccba'); }
  }

  // --- janelinha
  function conteudo(n) {
    const meu = pego(tem(), n.id);
    if (n.tipo === 'nevoa') return '<p class="tit">Ainda na névoa</p>';
    if (n.tipo === 'breve') return '<p class="tit">Em breve</p><p class="fraco">Este ponto ainda não abre.</p>';
    if (n.tipo === 'comeco') return '<p class="tit">Guerreiro</p><p class="fraco">Seu caminho começa aqui. Não custa ponto.</p>';
    const r = rota(tem(), n.id) ?? [], falta = meu ? 0 : Math.max(0, r.length - livres()), fora = meu ? saem(tem(), n.id).length : 0;
    caminho = meu ? [] : r;
    const faltam = falta === 1 ? 'Falta 1 ponto' : `Faltam ${falta} pontos`, preco = r.length > 1 ? `Caminho até aqui: ${pontos(r.length)}` : 'Custa 1 ponto', trava = falta ? 'disabled' : '';
    if (n.tipo === 'atributo') {
      return `<p class="tit">${meu ? 'Trocar só este ponto' : preco}</p>${falta ? `<p class="falta">${faltam}</p>` : ''}
        <div class="atributos">${Object.keys(ATRIBUTOS).map((k) => `<button data-letra="${k}" aria-pressed="${meu && tem()[n.id] === k}" ${trava}><i style="background:${COR[k]}"></i><span>+${cfg.arvore.cada} de ${NOME[k]}<small>${DA[k](cfg.progresso.porPonto, cfg.arvore.cada)}</small></span></button>`).join('')}</div>
        ${r.length > 1 ? `<p class="fraco">Os outros do caminho vão com ${NOME.F}; dá para trocar depois.</p>` : ''}
        ${meu ? `<button class="tira" data-tira>${fora > 1 ? `Tirar este e mais ${fora - 1} que ${fora === 2 ? 'fica solto' : 'ficam soltos'}` : 'Tirar este ponto'}</button>` : ''}`;
    }
    const pede = PRECISA[n.id], skill = cfg.skills.lista[pede];
    const aviso = skill ? !mundo.skills.includes(pede) && `Precisa do ${skill.nome}. Até você escolher essa skill, o efeito fica guardado.`
      : pede && !pego(tem(), pede) && `Precisa do ponto ${PONTOS[pede].nome}.`;
    return `<h3>${n.nome}</h3><p>${EFEITO[n.id](cfg.arvore.nos[n.id], potencia(mundo), cfg)}</p>${aviso ? `<p class="falta">${aviso}</p>` : ''}
      ${meu ? '' : `<p class="fraco">${preco}</p>`}
      ${meu ? `<button class="tira" data-tira>${fora > 1 ? `Tirar este e mais ${fora - 1} que ${fora === 2 ? 'fica solto' : 'ficam soltos'}` : 'Tirar este ponto'}</button>`
    : `<button class="forte" data-pega ${trava}>${falta ? faltam : r.length > 1 ? `Pegar os ${r.length} pontos` : 'Pegar'}</button>`}`;
  }
  function preenche() {
    caminho = [];
    if (olho) {
      const n = porId[olho];
      ficha.innerHTML = `<button class="fecha" data-fecha aria-label="Fechar">×</button>${conteudo(n)}`;
      ficha.classList.toggle('larga', n.tipo === 'efeito');
    }
    ficha.hidden = !olho;
    sujo = true;
  }
  const mostraPonto = (id) => { olho = id; preenche(); };
  function fechaFicha() {
    if (!olho) return false;
    olho = null;
    preenche();
    tela.focus({ preventScroll: true });
    return true;
  }
  // ao lado do ponto, sem cobri-lo, e inteira na tela: à direita, à esquerda, embaixo ou em cima. Anda junto com o mapa
  function gruda() {
    if (!olho) return;
    const n = porId[olho], [x, y] = naTela(n.x, n.y), w = ficha.offsetWidth, h = ficha.offsetHeight, d = RAIO[n.t] * cam.z + 16;
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) { fechaFicha(); return; }
    const dentro = (v, max) => Math.max(8, Math.min(max - 8, v));
    let a = x + d, b = dentro(y - h / 2, H - h);
    if (a + w > W - 8) a = x - d - w;
    if (a < 8) {
      a = dentro(x - w / 2, W - w);
      b = y + d + h <= H - 8 ? y + d : dentro(y - d - h, H - h);
    }
    ficha.style.transform = `translate(${Math.round(a)}px, ${Math.round(b)}px)`;
  }

  ficha.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !olho) return;
    const id = olho;
    if (b.dataset.letra) { if (pego(tem(), id)) troca(id, b.dataset.letra); else pega(id, b.dataset.letra); fechaFicha(); }
    else if ('pega' in b.dataset) { pega(id); fechaFicha(); }
    else if ('tira' in b.dataset) { tira(id); fechaFicha(); }
    else if ('fecha' in b.dataset) fechaFicha();
  });

  // --- resumo
  const pergunta = (sim) => { $('recomecar').hidden = $('devolver').hidden = sim; $('confirma').hidden = !sim; };
  $('devolver').addEventListener('click', () => { fechaFicha(); esvazia(); });
  $('recomecar').addEventListener('click', () => pergunta(true));
  $('confirma-nao').addEventListener('click', () => pergunta(false));
  $('confirma-sim').addEventListener('click', () => { pergunta(false); fechaFicha(); recomeca(); });
  $('fecha-arvore').addEventListener('click', () => abre(false));
  const linhas = Object.fromEntries([...resumo.querySelectorAll('[data-numero]')].map((el) => [el.dataset.numero, el]));
  function mostraResumo() {
    const p = mundo.progresso, soma = somaArvore(cfg, p.arvore), n = livres();
    escreve(linhas.nivel, `Nível ${p.nivel}`);
    escreve(linhas.livres, n === 1 ? '1 ponto livre' : `${n} pontos livres`);
    linhas.livres.classList.toggle('tem', n > 0);
    for (const nome of Object.values(ATRIBUTOS)) escreve(linhas[nome], String(soma[nome]));
    escreve(linhas.dano, String(heroi.dano));
    escreve(linhas.potencia, String(potencia(mundo)));
    linhas.fim.hidden = quantos(p.arvore) < ABERTOS.length;
    $('devolver').disabled = !quantos(p.arvore);
  }

  // --- olhar em volta
  const limita = (v) => Math.max(-3000, Math.min(3000, v));
  function zoom(k, x = W / 2, y = H / 2) {
    const [a, b] = noMapa(x, y), z = Math.max(cabe() * 0.8, Math.min(1.8, cam.z * k));
    cam = { z, x: limita(a - (x - W / 2) / z), y: limita(b - (y - H / 2) / z) };
    voo = null;
    sujo = true;
  }
  function vai(x, y, z) {
    if (calmo) { cam = { x, y, z }; sujo = true; } else voo = { de: { ...cam }, x, y, z, t: 0 };
  }
  // a parte do Guerreiro inteira, no espaço que o resumo deixa livre
  function noGuerreiro() {
    const topo = estreita() ? resumo.offsetHeight + 16 : 0, z = Math.min(1, (W - 24) / CAIXA.larg, (H - topo - 16) / CAIXA.alt);
    const tapa = estreita() ? 0 : Math.max(0, resumo.offsetWidth + 32 - (W - CAIXA.larg * z) / 2);
    cam = { x: -tapa / z, y: CAIXA.y - topo / 2 / z, z };
    voo = null;
  }
  $('arvore-mais').addEventListener('click', () => zoom(1.4));
  $('arvore-menos').addEventListener('click', () => zoom(1 / 1.4));
  $('arvore-tudo').addEventListener('click', () => { fechaFicha(); vai(0, 0, cabe()); });

  // o ponto sob o cursor; os da parte do Guerreiro ganham dos escuros
  function acha(x, y) {
    const [a, b] = noMapa(x, y);
    for (const lista of [nos, fundo]) {
      let melhor = null, menor = Infinity;
      for (const n of lista) {
        const d = Math.hypot(n.x - a, n.y - b);
        if (d < Math.max(RAIO[n.t] + 8, 20 / cam.z) && d < menor) { menor = d; melhor = n; }
      }
      if (melhor) return melhor;
    }
    return null;
  }
  const dedos = new Map();
  let andou = 0, pinca = 0;
  tela.addEventListener('pointerdown', (e) => {
    tela.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    andou = dedos.size > 1 ? 99 : 0;
    voo = null; pinca = 0;
    tela.classList.add('arrasta');
  });
  tela.addEventListener('pointermove', (e) => {
    const p = dedos.get(e.pointerId);
    if (!p) {
      const id = (e.pointerType === 'mouse' && acha(e.clientX, e.clientY)?.id) || null;
      if (id !== sobre) { sobre = id; tela.classList.toggle('alvo', !!id); sujo = true; }
      return;
    }
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    andou += Math.hypot(dx, dy);
    if (dedos.size === 1) {
      if (andou > 5) { cam.x = limita(cam.x - dx / cam.z); cam.y = limita(cam.y - dy / cam.z); sujo = true; }
      return;
    }
    const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinca) zoom(d / pinca, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    pinca = d;
  });
  const larga = (e) => {
    if (dedos.delete(e.pointerId) && andou <= 5 && e.type === 'pointerup') {
      const n = acha(e.clientX, e.clientY);
      if (n) mostraPonto(n.id); else fechaFicha();
    }
    pinca = 0;
    if (!dedos.size) tela.classList.remove('arrasta');
  };
  tela.addEventListener('pointerup', larga);
  tela.addEventListener('pointercancel', larga);
  caixa.addEventListener('contextmenu', (e) => e.preventDefault());
  tela.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), e.clientX, e.clientY); }, { passive: false });
  // setas andam de ponto em ponto; Enter vai para o primeiro botão da janelinha
  caixa.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) {
      e.preventDefault();
      if (!olho) { mostraPonto(COMECO); tela.focus(); return; }
      const o = porId[olho];
      let melhor = null, menor = 0.25;
      for (const id of vizinhos(olho) ?? []) {
        const n = porId[id], x = n.x - o.x, y = n.y - o.y, q = (x * d[0] + y * d[1]) / Math.hypot(x, y);
        if (q > menor) { menor = q; melhor = n; }
      }
      tela.focus();
      if (melhor) { mostraPonto(melhor.id); vai(melhor.x, melhor.y, Math.max(cam.z, 0.45)); }
    } else if (e.key === 'Enter' && e.target === tela && olho) { e.preventDefault(); ficha.querySelector('button:not(.fecha):not(:disabled)')?.focus(); }
  });

  function mede() {
    W = innerWidth; H = innerHeight; D = Math.min(1.5, devicePixelRatio || 1);
    tela.width = W * D; tela.height = H * D;
    sujo = true;
  }
  addEventListener('resize', () => { if (!caixa.hidden) mede(); });

  function abre(sim) {
    if (caixa.hidden !== sim) return;
    caixa.hidden = !sim;
    olho = sobre = null;
    dedos.clear();
    pergunta(false);
    preenche();
    if (sim) { mostraResumo(); mede(); noGuerreiro(); tela.focus({ preventScroll: true }); } else { document.activeElement?.blur(); aoFechar?.(); }
  }

  return {
    get aberta() { return !caixa.hidden; },
    alterna: () => abre(caixa.hidden),
    fecha: () => abre(false),
    fechaFicha, zoom,
    // onde um ponto aparece na tela (conferência automática)
    onde: (id) => naTela(porId[id].x, porId[id].y),
    // a cada quadro. A vida muda sempre; o resto só quando algo de que depende mudou
    mostra(dt) {
      if (caixa.hidden) return;
      const { nivel, arvore } = mundo.progresso, agora = [nivel, JSON.stringify(arvore), mundo.skills, heroi.dano, heroi.poder].join();
      escreve(linhas.vida, heroi.morto ? 'caído' : `${heroi.vida}/${heroi.vidaMax}`);
      if (agora !== vista) { vista = agora; mostraResumo(); preenche(); }
      relogio += dt;
      if (voo) {
        voo.t = Math.min(1, voo.t + dt / 0.6);
        const s = 1 - (1 - voo.t) ** 3;
        for (const q of ['x', 'y', 'z']) cam[q] = voo.de[q] + (voo[q] - voo.de[q]) * s;
        sujo = true;
        if (voo.t >= 1) voo = null;
      }
      if (sujo || (!calmo && relogio - ultimo > 0.066)) { sujo = false; ultimo = relogio; desenha(); }
      gruda();
    },
  };
}
