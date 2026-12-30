// A árvore na tela (spec 19, tecla P): a árvore inteira, que se arrasta e aproxima, a janelinha ao lado do ponto,
// a plaquinha que só mostra o que ele dá (mouse em cima ou setas) e o resumo do herói.
// Só mostra o que a regra diz; quem pega, troca, tira e recomeça é o main. Geometria e desenho do esboço aprovado por Thomaz.
import { ABERTOS, ATRIBUTOS, COMECO, LIGACOES, PONTOS, pego, quantos, rota, saem, somaArvore } from '../regras/arvore.js';
import { pontosLivres } from '../regras/progresso.js';
import { arredonda, potencia } from '../regras/efeitos.js';
import { CLASSES, DOS_RAMOS, DO_NORTE, ESTRADA, LINHAS, NORTE, PROVISORIOS, RAMOS, TORRES } from './arvore-dados.js';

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

// por que uma passiva do Guerreiro está com cadeado
const PORQUE = { cES2T: 'Este efeito depende da esquiva, que ainda não existe no jogo.' };

const RAIO = { 1: 15, 2: 30, 3: 50, 4: 66 };
const tamanhoDe = (p) => (p.tipo === 'comeco' ? 4 : p.tipo === 'atributo' ? 1 : 2);
const FORMAS = {
  escudo: 'M0-9L8-6V1C8 6 4 9 0 11C-4 9-8 6-8 1V-6Z', espada: 'M-8 9L-4 5M-7 3L-2 8M-4 5L8-9M8-9L8-4L-2 6', estrela: 'M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z',
  malho: 'M-7-8H7V-1H-7ZM0-1V10', folha: 'M0 10V-2M0-10C8-5 8 3 0 6C-8 3-8-5 0-10', cristal: 'M0-11L6-3L3 10H-3L-6-3ZM-6-3H6', onda: 'M-10-3C-6-9-3-9 0-3S6 3 10-3M-10 5C-6-1-3-1 0 5S6 11 10 5', neve: 'M0-10V10M-9-5L9 5M-9 5L9-5',
  roda: 'M0-9A9 9 0 1 1-.1-9M0-9V9M-9 0H9', cadeado: 'M-7-1H7V9H-7ZM-4.5-1V-5A4.5 4.5 0 0 1 4.5-5V-1M0 3V6', casa: 'M-9 0L0-9L9 0M-6-2V9H6V-2', sino: 'M0-13C8-13 9-4 10 3L13 8H-13L-10 3C-9-4-8-13 0-13ZM-3 8A3 3 0 0 0 3 8',
};
const FORMA_DE = { A: 'escudo', S: 'estrela', P: 'estrela', D: 'malho', B: 'malho', E: 'folha', T: 'folha' };
// a moldura pintada é torta: centro e escala medidos na imagem de 1254 px
const ARO = { e: 1242 / 1254, x: 625.5, y: 613 };
const LADO = 1500;                                     // o quadro da pintura de cada torre
const NOME_DO_RAMO = { cES1: [312, 1080], cES2: [-312, 1080] };      // no Guerreiro sai do primeiro ponto, para fora; nos outros fica embaixo do ramo
const TODAS = { larg: 6050, alt: 6000 };
const CAIXA = { y: 1130, larg: 1000, alt: 1340 };      // a parte do Guerreiro, do retrato à estrada de fora

// pega, troca, tira, esvazia e recomeca mudam a regra; fechou(): chamado ao fechar
export function criaArvore({ mundo, cfg, pega, troca, tira, esvazia, recomeca, aoFechar }) {
  const caixa = $('arvore'), tela = $('arvore-mapa'), ficha = $('ficha'), plaquinha = $('plaquinha'), resumo = $('resumo'), c = tela.getContext('2d');
  const { heroi } = mundo, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icones = Object.fromEntries(Object.entries(FORMAS).map(([nome, d]) => [nome, new Path2D(d)]));
  // sePega: um dos 25. Os outros só mostram o que são: 'ponto' (com efeito), 'bolinha' (atributo), 'classe' e 'norte'
  const nos = Object.values(PONTOS).filter((p) => p.tipo !== 'breve').map((p) => ({ ...p, t: tamanhoDe(p), forma: FORMA_DE[p.id.at(-1)] }));
  const ponto = (de) => ([id, x, y, tam, forma, nome, ef]) => ({ id, x, y, t: tam, forma, nome, ef, tipo: 'ponto', ...de(id, tam) });
  const doRamo = (id) => RAMOS.find((r) => id.startsWith(r[0])), daClasse = (id) => CLASSES.find((k) => k[0] === id);
  const adiante = [
    // fechado: no caminho do próprio Guerreiro, mas depende de algo que o jogo ainda não tem
    ...DOS_RAMOS.map(ponto((id) => ({ fechado: PONTOS[id]?.tipo === 'breve', fonte: `${daClasse(doRamo(id)[1])[3]}, ${doRamo(id)[2]}`, cor: daClasse(doRamo(id)[1])[4] }))),
    ...PROVISORIOS.map(ponto((id) => { const g = TORRES.find((q) => id.startsWith(q[0])); return { fonte: `${g ? g[3] : 'Comunidade do reino'} (provisório)`, cor: g ? g[5] : '#9a8a6a' }; })),
    ...ESTRADA.map(([id, x, y]) => ({ id, x, y, t: 1, tipo: 'bolinha', cor: '#8a7048' })),
    ...CLASSES.filter((k) => k[0] !== COMECO).map(([id, x, y, nome]) => ({ id, x, y, t: 4, tipo: 'classe', nome })),
    ...DO_NORTE.map(([id, x, y, tam]) => ({ id, x, y, t: tam, tipo: 'norte' })),
  ];
  const todos = [...adiante, ...nos], porId = Object.fromEntries(todos.map((n) => [n.id, n])), ponta = (id) => porId[id];
  // valem: as linhas por onde se pega hoje. viz: por onde se anda na árvore inteira, só para dizer a distância
  const par = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`), valem = new Set(LIGACOES.map(([a, b]) => par(a, b)));
  const riscos = [...LINHAS.filter(([a, b]) => !valem.has(par(a, b))), ...LIGACOES], viz = Object.fromEntries(todos.map((n) => [n.id, []]));
  for (const [a, b] of riscos) { viz[a].push(b); viz[b].push(a); }

  let W = 0, H = 0, D = 1, cam = { x: 0, y: 0, z: 0.4 }, voo = null, sujo = true, vista = '';
  // olho: o ponto da janelinha; sobre: o da plaquinha, do mouse ou das setas (teclado); caminho: o que um deles custaria
  let olho = null, sobre = null, teclado = false, caminho = [], trilha = new Set(), rato = '';

  // as imagens só vêm quando a árvore abre pela primeira vez
  const img = {}, retrato = (id) => (id === COMECO ? 'retrato' : `retrato-${id.slice(1)}`);
  let pediu = false;
  function carrega() {
    if (pediu) return;
    pediu = true;
    for (const nome of ['aro', 'guerreiro', ...CLASSES.map((k) => retrato(k[0])), ...TORRES.map((g) => g[0])]) {
      const i = new Image();
      i.onload = () => { img[nome] = i; sujo = true; };
      i.src = `assets/arvore/${nome}.webp`;
    }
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
  const naTela = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2];
  const noMapa = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - H / 2) / cam.z + cam.y];
  const tem = () => mundo.progresso.arvore, livres = () => pontosLivres(cfg, mundo.progresso);
  const estreita = () => W < 700, cabe = () => Math.min(W / TODAS.larg, H / TODAS.alt);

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
    const r = RAIO[n.t], abre = sePega(n), cor = n.tipo === 'atributo' ? COR[tem()[n.id] ?? 'F'] : n.cor ?? BRONZE;
    if (n.t === 4) {
      const foto = img[retrato(n.id)], minha = n.id === COMECO;
      c.save();
      c.beginPath(); c.arc(n.x, n.y, 58, 0, 7);
      c.fillStyle = '#0b0c0c'; c.fill(); c.clip();
      if (foto) c.drawImage(foto, n.x - 86, n.y - 62, 172, 172);
      c.restore();
      c.beginPath(); c.arc(n.x, n.y, 60, 0, 7);
      c.strokeStyle = minha ? '#ffd79a' : '#a2783f'; c.lineWidth = minha ? 8 : 5; c.stroke();
      return;
    }
    c.globalAlpha = n.tipo === 'norte' ? 0.45 : 1;
    if (on) brilho(n.x, n.y, r * 0.6, r * 2.3, cor, 'cc');
    const borda = n.fechado && !vai ? '#5b4c35' : on ? '#ffe3b0' : vai ? '#e6dfd0' : n.t === 1 ? '#8a7048' : '#94703f';
    if (n.t === 3 && !n.fechado) {
      c.save();
      c.translate(n.x, n.y); c.scale(3.5, 3.5);
      c.fillStyle = '#0a0b0be0'; c.strokeStyle = vai ? borda : '#a2783f'; c.lineWidth = 1.1;
      c.fill(icones.sino); c.stroke(icones.sino);
      c.restore();
      return;
    }
    c.beginPath(); c.arc(n.x, n.y, n.fechado ? RAIO[2] : r, 0, 7);
    if (abre) {
      const g = c.createRadialGradient(n.x - r * 0.3, n.y - r * 0.4, r * 0.1, n.x, n.y, r);
      g.addColorStop(0, on ? '#fff3da' : '#3a342a'); g.addColorStop(on ? 0.45 : 0.7, on ? cor : '#121110'); g.addColorStop(1, on ? cor : '#0a0a0a');
      c.fillStyle = g;
    } else c.fillStyle = '#0a0b0be0';                    // o que ainda não se pega é vazado: contorno só, sem miolo nem segundo aro
    c.fill();
    c.lineWidth = n.t === 2 ? (abre ? 5 : 3.5) : 3.5;
    c.strokeStyle = borda;
    c.stroke();
    const desenho = n.fechado ? 'cadeado' : n.forma;
    if (n.t !== 1) {
      if (abre) { c.beginPath(); c.arc(n.x, n.y, r + 6, 0, 7); c.lineWidth = 1.6; c.stroke(); }
      if (icones[desenho]) {
        c.save();
        c.translate(n.x, n.y); c.scale(1.55, 1.55);
        c.lineWidth = 1.5; c.lineJoin = 'round'; c.strokeStyle = on ? '#1a1006' : n.fechado ? '#8a7a5c' : cor;
        c.stroke(icones[desenho]);
        c.restore();
      }
    } else if (!on && abre) {              // vazio: só o aro e um miolo sem cor, porque o atributo ainda não foi escolhido
      c.beginPath(); c.arc(n.x, n.y, r * 0.38, 0, 7);
      c.fillStyle = '#8a7048'; c.fill();
    }
    c.globalAlpha = 1;
  }
  // Escreve se houver lugar: um letreiro nunca passa por cima de outro. lado: -1 termina em x, 1 começa em x, 0 no meio
  // folga: pode andar para caber na tela. cuida: 1 foge também dos pontos, 2 das linhas. sub: segunda linha, menor
  let postos = [], bolas = [], fios = [];
  function letreiro(s, x, y, px, cor, lado = 0, { folga = false, cuida = 0, sub = '', igual = false } = {}) {
    c.font = `600 ${px}px Georgia, serif`;
    const larg = c.measureText(s).width, menor = igual ? px : px * 0.82;
    if (sub) c.font = `600 ${menor}px Georgia, serif`;
    const larga = Math.max(larg, sub ? c.measureText(sub).width : 0);
    let a = x + (lado * larga) / 2 - larga / 2;
    if (folga) a = Math.max(6, Math.min(W - 6 - larga, a));
    const q = [a - 4, y - px * 0.85, a + larga + 4, y + px * (sub ? 1.25 : 0.3)], bate = (o) => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1];
    if (q[2] < 0 || q[0] > W || q[3] < 0 || q[1] > H || postos.some((o) => bate(cuida > 1 ? [o[0], o[1] - 7, o[2], o[3] + 7] : o)) || (cuida && bolas.some(bate))) return false;
    if (cuida > 1 && fios.some(([u, v]) => u > q[0] - 2 && u < q[2] + 2 && v > q[1] - 2 && v < q[3] + 2)) return false;
    postos.push(q);
    const poe = (t, b, tam, tinta) => {
      c.font = `600 ${tam}px Georgia, serif`;
      const k = a + ((1 - lado) / 2) * (larga - c.measureText(t).width);      // alinhado do lado do ponto
      c.lineWidth = tam * 0.28; c.strokeStyle = '#050606d9'; c.strokeText(t, k, b); c.fillStyle = tinta; c.fillText(t, k, b);
    };
    poe(s, y, px, cor);
    if (sub) poe(sub, y + px * 0.98, menor, igual ? cor : '#857b67');
    return true;
  }
  // onde estão os pontos e as linhas na tela, para os nomes não caírem em cima
  function obstaculos() {
    const { z } = cam;
    bolas = todos.filter((n) => naVista(n)).map((n) => { const [x, y] = naTela(n.x, n.y), r = (n.t === 2 || n.fechado ? 37 : RAIO[n.t]) * z; return [x - r, y - r, x + r, y + r]; });
    fios = [];
    for (const [a, b, curva = 0] of riscos) {
      const p = porId[a], q = porId[b];
      if (!naVista(p) && !naVista(q)) continue;
      const dx = q.x - p.x, dy = q.y - p.y, mx = (p.x + q.x) / 2 + dy * curva * 2, my = (p.y + q.y) / 2 - dx * curva * 2, n = Math.ceil((Math.hypot(dx, dy) * z) / 8);
      for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; fios.push(naTela(u * u * p.x + 2 * u * t * mx + t * t * q.x, u * u * p.y + 2 * u * t * my + t * t * q.y)); }
    }
  }
  function nomes(on) {
    const { z } = cam, longe = z <= 0.24, meuRamo = (r) => r[1] === COMECO;
    postos = [];
    c.setTransform(D, 0, 0, D, 0, 0);
    c.textAlign = 'left'; c.lineJoin = 'round';
    const pc = estreita() && longe ? 12 : Math.max(15, Math.min(24, z * 34)), pt = estreita() && longe ? 13 : Math.max(17, Math.min(34, z * 105));
    // classe: do retrato para fora
    for (const [id, x0, y0, nome] of CLASSES) {
      const r = Math.hypot(x0, y0), k = (r + 74) / r, [x, y] = naTela(x0 * k, y0 * k), meio = Math.abs(x0) < 100;
      letreiro(nome, x, meio ? y + (y0 > 0 ? pc : -4) : y + pc * 0.35, pc, id === COMECO ? '#ffe3b0' : '#e6dfd0', meio ? 0 : Math.sign(x0));
    }
    for (const [, x0, y0, nome, tema, cor] of TORRES) {
      // no celular o lugar de sempre pode estar tomado pelo nome de uma classe: desce mais um pouco
      for (const longeDela of [470, 620, 770]) {
        const [x, y] = naTela(x0, y0 + (y0 < -100 ? -longeDela : longeDela));
        if (x < 0 || x > W || !letreiro(nome, x, y, pt, '#e6dfd0', 0, { folga: true })) continue;
        if (!longe) letreiro(tema, x, y + pt * 0.85, Math.max(14, pt * 0.56), cor, 0, { folga: true });
        break;
      }
    }
    { const [x, y] = naTela(NORTE.x, NORTE.y + 430); letreiro('Norte', x, y, pt, '#a7adb2'); }
    if (longe) return;
    obstaculos();
    for (const r of [...RAMOS].sort((a, b) => meuRamo(b) - meuRamo(a))) {
      const px = Math.max(14, Math.min(30, z * 34)), cor = meuRamo(r) ? '#ffe3b0' : '#e6dfd0', dele = NOME_DO_RAMO[r[0]];
      if (!dele) {
        // embaixo do ramo, mesmo que ali já seja fora da tela; em cima pareceria do vizinho, só se não couber
        const poe = (alturas, cuida) => alturas.some((d) => [0, -70, 70].some((e) => {
          const [x, y] = naTela(r[4] + e, r[5] + d);
          return y > H + px || letreiro(r[2], x, y, px, cor, 0, { cuida });
        }));
        const desce = [290, 270, 315, 340], sobe = [-262, -290, -320];
        poe(desce, 2) || poe(desce, 1) || poe(sobe, 2) || poe(sobe, 1) || poe(desce, 0);
        continue;
      }
      const [x, y] = naTela(...dele), lado = Math.sign(dele[0]);
      c.font = `600 ${px}px Georgia, serif`;
      // o resumo taparia o nome: vai em duas linhas, mais perto do ponto
      if (!estreita() && x + lado * c.measureText(r[2]).width < resumo.offsetLeft + resumo.offsetWidth + 8 && y + px > resumo.offsetTop) {
        const [um, ...dois] = r[2].split(' ');
        letreiro(um, x, y - px * 1.16, px, cor, lado); letreiro(dois.join(' '), x, y, px, cor, lado);
      } else letreiro(r[2], x, y, px, cor, lado, { folga: naVista(porId[`${r[0]}S`], 0) });      // num celular a palavra não cabe para fora: encosta na borda
    }
    if (z <= 0.72) return;
    const px = Math.min(18, 12 + z * 3), perto = (n) => Math.hypot(n.x - cam.x, n.y - cam.y);
    const grandes = todos.filter((n) => n.nome && (n.t === 2 || n.t === 3) && naVista(n)), deRamo = (n) => /^c.*S$/.test(n.id);      // o primeiro do ramo tem o nome dele
    for (const n of grandes.sort((a, b) => sePega(b) - sePega(a) || perto(a) - perto(b))) {
      if (deRamo(n)) continue;
      const [x, y] = naTela(n.x, n.y), d = (n.t === 3 && !n.fechado ? 52 : 42) * z, cor = on(n.id) ? '#ffe3b0' : n.fechado ? '#968b75' : '#d5ccba', sub = n.fechado ? 'em breve' : '', sobe = sub ? px * 0.95 : 0;
      // embaixo, em cima, do lado de fora do ramo, do outro, nos cantos: primeiro onde não há nada, depois onde só passa uma linha
      const eixo = porId[`${n.id.slice(0, 4)}A`]?.x ?? n.x, fora = n.x < eixo - 5 ? -1 : 1, doLado = (h) => [x + h * (d + 5), y + 5 - sobe / 2, h];
      const vagas = [[x, y + d + px * 0.85, 0], [x, y - d - 4 - sobe, 0], ...(n.forma === 'escudo' ? [[x, y - 78 * z, 0], [x, y + 78 * z + px * 0.6, 0]] : []), doLado(fora), doLado(-fora),
        ...[[fora, -1], [-fora, -1], [fora, 1], [-fora, 1]].map(([h, v]) => [x + h * (d + 4), y + (v > 0 ? d * 0.75 + px * 0.6 : -d * 0.75 - sobe), h])];
      const tenta = (cuida) => vagas.some(([a, b, lado]) => letreiro(n.nome, a, b, px, cor, lado, { cuida, sub }));
      // o do meio do ramo tem pouco espaço: se não couber numa linha, vai em duas
      const [um, ...resto] = n.nome.split(' '), emDuas = () => n.forma === 'escudo' && resto.length > 0
        && [[x, y - d - 4 - px, 0], [x, y + d + px * 0.85, 0], [x + d + 5, y - 2, 1], [x - d - 5, y - 2, -1]].some(([a, b, lado]) => letreiro(um, a, b, px, cor, lado, { cuida: 2, sub: resto.join(' '), igual: true }));
      if (!tenta(2) && !emDuas()) tenta(1);
    }
  }

  const naVista = (n, folga = 160) => { const [x, y] = naTela(n.x, n.y); return x > -folga && x < W + folga && y > -folga && y < H + folga; };
  function desenha() {
    const { z } = cam, meus = tem(), on = (id) => id === COMECO || pego(meus, id), vai = new Set(caminho);
    c.setTransform(D, 0, 0, D, 0, 0);
    c.fillStyle = '#070808'; c.fillRect(0, 0, W, H);
    c.setTransform(D * z, 0, 0, D * z, D * (W / 2 - cam.x * z), D * (H / 2 - cam.y * z));
    const perto = (x, y, r) => naVista({ x, y }, r * z);
    for (const [id, x, y] of TORRES) {
      if (!perto(x, y, LADO / 2)) continue;
      const pintura = mole(id, 0.45);
      if (pintura) { c.globalAlpha = 0.85; c.drawImage(pintura, x - LADO / 2, y - LADO / 2, LADO, LADO); c.globalAlpha = 1; }
    }
    for (const r of RAMOS) if (perto(r[4], r[5], 320)) brilho(r[4], r[5], 20, 320, daClasse(r[1])[4], '4a');
    // o centro: a pintura do Guerreiro na moldura
    if (perto(0, 0, 640)) {
      c.fillStyle = '#050606'; c.beginPath(); c.arc(0, 0, 530, 0, 7); c.fill();
      const heroiPintado = mole('guerreiro', 0.86);
      if (heroiPintado) c.drawImage(heroiPintado, -520, -520, 1040, 1040);
      if (img.aro) {
        c.globalCompositeOperation = 'lighten';
        c.drawImage(img.aro, -ARO.x * ARO.e, -ARO.y * ARO.e, 1242, 1242);
        c.globalCompositeOperation = 'source-over';
      }
    }
    c.lineCap = 'round';
    for (const e of riscos) {
      const a = ponta(e[0]), b = ponta(e[1]);
      if (Math.max(a.x, b.x) + 90 < cam.x - W / 2 / z || Math.min(a.x, b.x) - 90 > cam.x + W / 2 / z || Math.max(a.y, b.y) + 90 < cam.y - H / 2 / z || Math.min(a.y, b.y) - 90 > cam.y + H / 2 / z) continue;
      const aceso = on(e[0]) && on(e[1]) && valem.has(par(e[0], e[1])), indo = !aceso && trilha.has(par(e[0], e[1]));
      linha(e);
      if (a.tipo === 'norte') { c.strokeStyle = '#5e4c33'; c.lineWidth = 4.5; c.globalAlpha = 0.3; c.stroke(); c.globalAlpha = 1; continue; }
      if (a.fechado || b.fechado) {                    // até um cadeado: tracejada e fraca
        c.strokeStyle = indo ? '#d8cdb4' : '#5b4c35'; c.lineWidth = indo ? 5 : 3.5; c.setLineDash([3, 11]); c.stroke(); c.setLineDash([]);
        continue;
      }
      c.strokeStyle = '#000'; c.lineWidth = 11; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1;
      if (aceso) { c.strokeStyle = '#f0a94a55'; c.lineWidth = 17; c.stroke(); }
      c.strokeStyle = aceso ? '#ffd79a' : indo ? '#d8cdb4' : '#6e5a3c';
      c.lineWidth = aceso ? 5 : indo ? 6 : 4.5;
      c.stroke();
    }
    for (const n of todos) if (perto(n.x, n.y, 90)) bola(n, on(n.id), vai.has(n.id));
    for (const id of new Set([olho, sobre])) {
      const n = id && porId[id];
      if (!n) continue;
      c.beginPath(); c.arc(n.x, n.y, RAIO[n.t] + 15, 0, 7);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.setLineDash([9, 8]); c.stroke(); c.setLineDash([]);
    }
    nomes(on);
  }

  // --- janelinha e plaquinha
  const deAtributo = (k) => [`+${cfg.arvore.cada} de ${NOME[k]}`, DA[k](cfg.progresso.porPonto, cfg.arvore.cada)];
  const sePega = (n) => n.tipo === 'atributo' || n.tipo === 'efeito';
  // Do que já é seu até um ponto que ainda não abre, pela árvore inteira. Só informa: quem deixa pegar é a regra
  function distancia(alvo) {
    const fila = [COMECO, ...Object.keys(tem())], pai = Object.fromEntries(fila.map((id) => [id, null]));
    for (let i = 0; i < fila.length && !(alvo in pai); i++) for (const id of viz[fila[i]]) if (!(id in pai) && porId[id].t !== 4) { pai[id] = fila[i]; fila.push(id); }
    const r = [];
    for (let id = alvo; pai[id]; id = pai[id]) r.unshift(id);
    return r;
  }
  // r: o que falta pegar até ele; faltam: vazio se os pontos livres dão
  function custo(n) {
    if (n.tipo === 'ponto' || n.tipo === 'bolinha') return { meu: false, r: distancia(n.id), faltam: '' };
    const meu = pego(tem(), n.id), r = (sePega(n) && !meu && rota(tem(), n.id)) || [], falta = Math.max(0, r.length - livres());
    return { meu, r, faltam: !falta ? '' : falta === 1 ? 'Falta 1 ponto' : `Faltam ${falta} pontos` };
  }
  // o que as duas dizem igual: nome, efeito e aviso; num ponto que não se pega, tudo
  function oQueE(n) {
    if (n.tipo === 'norte') return `<p class="tit">Norte</p><p class="fraco">${NORTE.texto}</p>`;
    if (n.tipo === 'classe') return `<h3>${n.nome}</h3>${RAMOS.filter((r) => r[1] === n.id).map((r) => `<p><b>${r[2]}</b><br>${r[3]}</p>`).join('')}<p class="fraco">Outra classe sai daqui.</p>`;
    if (n.tipo === 'ponto' || n.tipo === 'bolinha') {
      return `${n.tipo === 'bolinha' ? asTres() : `<h3>${n.nome}</h3><p class="fraco">${n.fonte}</p><p>${n.ef}</p>`}<p class="fraco">Custa ${pontos(custo(n).r.length)}</p><p class="ainda">Ainda não dá para pegar${n.fechado ? `. ${PORQUE[n.id]}` : ''}</p>`;
    }
    if (n.tipo === 'comeco') return '<p class="tit">Guerreiro</p><p class="fraco">Seu caminho começa aqui. Não custa ponto.</p>';
    const pede = PRECISA[n.id], skill = cfg.skills.lista[pede];
    const aviso = skill ? !mundo.skills.includes(pede) && `Precisa do ${skill.nome}. Até você escolher essa skill, o efeito fica guardado.`
      : pede && !pego(tem(), pede) && `Precisa do ponto ${PONTOS[pede].nome}.`;
    return `<h3>${n.nome}</h3><p>${EFEITO[n.id](cfg.arvore.nos[n.id], potencia(mundo), cfg)}</p>${aviso ? `<p class="falta">${aviso}</p>` : ''}`;
  }
  const atributo = (k, nome) => `<div><i style="background:${COR[k]}"></i><span>${nome}<small>${deAtributo(k)[1]}</small></span></div>`;
  const asTres = () => `<p class="tit">+${cfg.arvore.cada} de ${NOME.F}, ${NOME.D} ou ${NOME.I}</p><div class="atributos">${Object.keys(ATRIBUTOS).map((k) => atributo(k, NOME[k])).join('')}</div>`;
  function conteudo(n) {
    if (!sePega(n)) return oQueE(n);
    const { meu, r, faltam } = custo(n), fora = meu ? saem(tem(), n.id).length : 0;
    const preco = r.length > 1 ? `Caminho até aqui: ${pontos(r.length)}` : 'Custa 1 ponto', trava = faltam ? 'disabled' : '';
    const tirar = `<button class="tira" data-tira>${fora > 1 ? `Tirar este e mais ${fora - 1} que ${fora === 2 ? 'fica solto' : 'ficam soltos'}` : 'Tirar este ponto'}</button>`;
    if (n.tipo === 'atributo') {
      return `<p class="tit">${meu ? 'Trocar só este ponto' : preco}</p>${faltam ? `<p class="falta">${faltam}</p>` : ''}
        <div class="atributos">${Object.keys(ATRIBUTOS).map((k) => `<button data-letra="${k}" aria-pressed="${meu && tem()[n.id] === k}" ${trava}><i style="background:${COR[k]}"></i><span>${deAtributo(k)[0]}<small>${deAtributo(k)[1]}</small></span></button>`).join('')}</div>
        ${r.length > 1 ? `<p class="fraco">Os outros do caminho vão com ${NOME.F}; dá para trocar depois.</p>` : ''}
        ${meu ? tirar : ''}`;
    }
    return `${oQueE(n)}
      ${meu ? '' : `<p class="fraco">${preco}</p>`}
      ${meu ? tirar : `<button class="forte" data-pega ${trava}>${faltam || (r.length > 1 ? `Pegar os ${r.length} pontos` : 'Pegar')}</button>`}`;
  }
  // só de leitura
  function resumido(n) {
    if (!sePega(n)) return oQueE(n);
    const { meu, r, faltam } = custo(n), k = tem()[n.id];
    const da = n.tipo === 'efeito' ? oQueE(n) : meu ? `<div class="atributos">${atributo(k, deAtributo(k)[0])}</div>` : asTres();
    return `${da}<p class="fraco">${meu ? 'Já é seu' : `Custa ${pontos(r.length)}`}</p>${faltam ? `<p class="falta">${faltam}</p>` : ''}`;
  }
  function preenche() {
    const n = porId[olho ?? sobre];
    caminho = n ? custo(n).r : [];
    // as linhas por onde se passa: a primeira sai de um ponto que já é dele
    const vale = n && sePega(n) ? (a, b) => valem.has(par(a, b)) : (a, b) => viz[a].includes(b);
    const saida = caminho.length && [COMECO, ...Object.keys(tem())].find((id) => vale(id, caminho[0]));
    trilha = new Set(caminho.map((id, i) => par(i ? caminho[i - 1] : saida, id)));
    if (olho) ficha.innerHTML = `<button class="fecha" data-fecha aria-label="Fechar">×</button>${conteudo(n)}`;
    else if (n) plaquinha.innerHTML = resumido(n);
    (olho ? ficha : plaquinha).classList.toggle('larga', n?.tipo === 'efeito' || n?.tipo === 'ponto');
    ficha.hidden = !olho;
    plaquinha.hidden = !!olho || !n;
    sujo = true;
    gruda();
  }
  function mostraPonto(id, porTecla = false) { olho = id; sobre = null; teclado = porTecla; preenche(); }
  // null: some
  function aponta(id, porTecla = false) {
    teclado = porTecla;
    if (id === sobre) return;
    sobre = id;
    tela.classList.toggle('alvo', !!id && !porTecla);
    if (olho) sujo = true; else preenche();
  }
  function fechaFicha() {
    if (!olho) return false;
    sobre = teclado ? olho : null;           // aberta pelas setas: o ponto continua sendo o dele
    olho = null;
    preenche();
    tela.focus({ preventScroll: true });
    return true;
  }
  // ao lado do ponto, sem cobri-lo, e inteira na tela: à direita, à esquerda, embaixo ou em cima. Anda junto com o mapa
  function gruda() {
    const n = porId[olho ?? sobre], el = olho ? ficha : plaquinha;
    if (!n) return;
    const [x, y] = naTela(n.x, n.y), w = el.offsetWidth, h = el.offsetHeight, d = RAIO[n.t] * cam.z + 16, fora = x < -20 || x > W + 20 || y < -20 || y > H + 20;
    if (fora && olho) { fechaFicha(); return; }
    plaquinha.style.visibility = fora ? 'hidden' : '';
    const dentro = (v, max) => Math.max(8, Math.min(max - 8, v));
    // a plaquinha foge do lado por onde o caminho chega, para não tapar o que ele acendeu
    const antes = !olho && porId[caminho.at(-2)], esquerda = antes && antes.x > n.x && x - d - w >= 8;
    let a = esquerda ? x - d - w : x + d, b = dentro(y - h / 2, H - h);
    if (a + w > W - 8) a = x - d - w;
    if (a < 8) {
      a = dentro(x - w / 2, W - w);
      b = y + d + h <= H - 8 ? y + d : dentro(y - d - h, H - h);
    }
    el.style.transform = `translate(${Math.round(a)}px, ${Math.round(b)}px)`;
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
    aponta(null);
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
  // a árvore inteira, também sem ficar atrás do resumo se houver espaço
  function tudo() {
    const topo = estreita() ? resumo.offsetHeight + 16 : 0, z = cabe(), sobra = (W - TODAS.larg * z) / 2;
    const tapa = estreita() ? 0 : Math.max(0, Math.min(sobra, resumo.offsetWidth + 32 - sobra));
    vai(-tapa / z, -topo / 2 / z, z);
  }
  $('arvore-mais').addEventListener('click', () => zoom(1.4));
  $('arvore-menos').addEventListener('click', () => zoom(1 / 1.4));
  $('arvore-tudo').addEventListener('click', () => { fechaFicha(); aponta(null); tudo(); });

  // o ponto mais perto do cursor
  function acha(x, y) {
    const [a, b] = noMapa(x, y);
    let melhor = null, menor = Infinity;
    for (const n of todos) {
      const d = Math.hypot(n.x - a, n.y - b);
      if (d < Math.max(RAIO[n.t] + 8, 20 / cam.z) && d < menor) { menor = d; melhor = n; }
    }
    return melhor;
  }
  const dedos = new Map();
  let andou = 0, pinca = 0;
  tela.addEventListener('pointerdown', (e) => {
    tela.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    andou = dedos.size > 1 ? 99 : 0;
    voo = null; pinca = 0;
    if (e.pointerType !== 'mouse') aponta(null);
    tela.classList.add('arrasta');
  });
  tela.addEventListener('pointermove', (e) => {
    const p = dedos.get(e.pointerId);
    if (!p) {
      const onde = `${e.clientX},${e.clientY}`;
      if (e.pointerType !== 'mouse' || onde === rato) return;      // mouse parado não toma o lugar das setas
      rato = onde;
      aponta(acha(e.clientX, e.clientY)?.id ?? null);
      return;
    }
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    andou += Math.hypot(dx, dy);
    if (dedos.size === 1) {
      if (andou > 5) { aponta(null); cam.x = limita(cam.x - dx / cam.z); cam.y = limita(cam.y - dy / cam.z); sujo = true; }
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
  tela.addEventListener('pointerleave', () => { rato = ''; if (!teclado) aponta(null); });
  tela.addEventListener('pointerup', larga);
  tela.addEventListener('pointercancel', larga);
  caixa.addEventListener('contextmenu', (e) => e.preventDefault());
  tela.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), e.clientX, e.clientY); }, { passive: false });
  // setas andam de ponto em ponto, com a plaquinha; Enter abre a janelinha e vai para o primeiro botão dela
  caixa.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) {
      e.preventDefault();
      const de = olho ?? sobre;
      if (!de) { aponta(COMECO, true); tela.focus(); return; }
      const o = porId[de];
      let melhor = null, menor = 0.25;
      for (const id of viz[de]) {
        const n = porId[id], x = n.x - o.x, y = n.y - o.y, q = (x * d[0] + y * d[1]) / Math.hypot(x, y);
        if (q > menor) { menor = q; melhor = n; }
      }
      tela.focus();
      if (melhor) { olho = null; aponta(melhor.id, true); vai(melhor.x, melhor.y, Math.max(cam.z, 0.45)); }
    } else if (e.key === 'Enter' && e.target === tela && (olho ?? sobre)) { e.preventDefault(); if (!olho) mostraPonto(sobre, true); ficha.querySelector('button:not(.fecha):not(:disabled)')?.focus(); }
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
    olho = sobre = null; teclado = false; rato = '';
    tela.classList.remove('alvo');
    dedos.clear();
    pergunta(false);
    preenche();
    if (sim) { carrega(); mostraResumo(); mede(); noGuerreiro(); tela.focus({ preventScroll: true }); } else { document.activeElement?.blur(); aoFechar?.(); }
  }

  return {
    get aberta() { return !caixa.hidden; },
    alterna: () => abre(caixa.hidden),
    fecha: () => abre(false),
    fechaFicha, zoom,
    // onde um ponto aparece na tela (conferência automática)
    onde: (id) => naTela(porId[id].x, porId[id].y),
    olha(x, y, z) { cam = { x, y, z }; voo = null; sujo = true; aponta(null); },
    // a cada quadro. A vida muda sempre; o resto só quando algo de que depende mudou
    mostra(dt) {
      if (caixa.hidden) return;
      const { nivel, arvore } = mundo.progresso, agora = [nivel, JSON.stringify(arvore), mundo.skills, heroi.dano, heroi.poder].join();
      escreve(linhas.vida, heroi.morto ? 'caído' : `${heroi.vida}/${heroi.vidaMax}`);
      if (agora !== vista) { vista = agora; mostraResumo(); preenche(); }
      if (voo) {
        voo.t = Math.min(1, voo.t + dt / 0.6);
        const s = 1 - (1 - voo.t) ** 3;
        for (const q of ['x', 'y', 'z']) cam[q] = voo.de[q] + (voo[q] - voo.de[q]) * s;
        sujo = true;
        if (voo.t >= 1) voo = null;
      }
      if (sujo) { sujo = false; desenha(); }
      gruda();
    },
  };
}
