// Minimapa no canto e mapa grande por cima do jogo (Tab ou M), em canvas 2D (spec 18). Os dois mostram só a região em volta do herói.
// Nada aqui muda o jogo.
import { anguloNoMapa, escalaGrande, ladoCanto, ladoGirado, noMapa, vistaDoMapa } from '../regras/minimapa.js';

const COR = {
  fora: '#07090b', chao: '#4a6b3f', samambaia: '#547a45', pinheiral: '#385634', mata: '#304a2d', segura: '#7fae6e', contorno: '#b4e6a4',
  trilha: '#c9a571', agua: '#3f86b5', pedra: '#8b8f93', muro: '#ddd6c0', madeira: '#b07a48', porta: '#35d3c0', borda: '#ddd6c0',
  heroi: '#ffffff', bicho: '#ff4a36', circulo: '#ffd766', escuro: '#14100a',
};
const PONTOS = 6;                // pixels por metro do fundo guardado
const MENOR = 1.8;               // marco menor que isto, em metros, é desenhado com este tamanho
// cor de cada tipo de bloco; árvore e pinheiro ficam de fora de propósito
const TIPOS = {
  agua: COR.agua, pedra: COR.pedra, ruina: COR.muro, arco: COR.muro, coluna: COR.muro, placa: COR.muro, pilar: COR.muro,
  tora: COR.madeira, barraca: COR.madeira, caixote: COR.madeira,
};

export function criaMinimapa({ mapa, mundo, caca, cfg, raio, painelAberto }) {
  const { giro } = cfg.camera, lado = ladoGirado(mapa, giro) + 4, $ = (id) => document.getElementById(id);
  const telas = { canto: $('minimapa'), grande: $('mapa-grande') };
  const ctx = Object.fromEntries(Object.entries(telas).map(([nome, el]) => [nome, el.getContext('2d')]));
  let grande = false, vista = null, medir = true, falta = 0;

  // o fundo, desenhado uma vez em metros do mundo, já girado
  function camada(desenha) {
    const tela = document.createElement('canvas');
    tela.width = tela.height = Math.ceil(lado * PONTOS);
    const c = tela.getContext('2d');
    c.scale(PONTOS, PONTOS);
    c.translate(lado / 2, lado / 2);
    c.rotate((giro * Math.PI) / 180);
    desenha(c);
    return tela;
  }
  // folga: um pouco maior, para blocos vizinhos se juntarem
  const bloco = (c, b, folga = 0.3) => { const l = Math.max(MENOR, b.larg) + folga, p = Math.max(MENOR, b.prof) + folga; c.fillRect(b.x - l / 2, b.z - p / 2, l, p); };
  const mundoTodo = (c) => { c.beginPath(); c.rect(-mapa.metadeX, -mapa.metadeZ, mapa.metadeX * 2, mapa.metadeZ * 2); };
  const chao = camada((c) => {
    mundoTodo(c);
    c.fillStyle = COR.chao;
    c.fill();
    c.clip();
    for (const [tom, x, z, rx, rz] of mapa.manchas) {
      c.fillStyle = COR[tom];
      c.beginPath();
      c.ellipse(x, z, rx, rz, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = COR.mata;
    for (const b of mapa.blocos) if (b.tipo === 'mata') bloco(c, b);
    c.fillStyle = COR.segura;
    for (const s of mapa.seguras) c.fillRect(s.x - s.larg / 2, s.z - s.prof / 2, s.larg, s.prof);
  });
  const tracos = camada((c) => {
    c.save();
    mundoTodo(c);
    c.clip();
    c.strokeStyle = COR.contorno;
    c.lineWidth = 0.8;
    c.setLineDash([2.4, 1.6]);
    for (const s of mapa.seguras) c.strokeRect(s.x - s.larg / 2, s.z - s.prof / 2, s.larg, s.prof);
    c.setLineDash([]);
    Object.assign(c, { strokeStyle: COR.trilha, lineCap: 'round', lineJoin: 'round' });
    for (const [larg, pontos] of mapa.caminhos) {
      c.lineWidth = larg;
      c.beginPath();
      for (const [x, z] of pontos) c.lineTo(x, z);
      c.stroke();
    }
    for (const b of mapa.blocos) if (TIPOS[b.tipo]) { c.fillStyle = TIPOS[b.tipo]; bloco(c, b); }
    c.restore();
    mundoTodo(c);
    c.strokeStyle = COR.borda;
    c.lineWidth = 0.9;
    c.stroke();
    // a porta: um losango na tela, com beirada escura
    const p = mapa.blocos.find((b) => b.tipo === 'porta');
    c.fillStyle = COR.porta;
    c.strokeStyle = COR.escuro;
    c.fillRect(p.x - 2.2, p.z - 2.2, 4.4, 4.4);
    c.strokeRect(p.x - 2.2, p.z - 2.2, 4.4, 4.4);
  });

  // a cor da raridade está num lugar só: o estilo da página
  const amostra = document.body.appendChild(document.createElement('i')), raridades = {};
  for (const nome of Object.keys(cfg.itens.raridades)) {
    amostra.className = nome;
    raridades[nome] = getComputedStyle(amostra).color;
  }
  amostra.remove();

  // o mapa segura o clique, sem tirar o foco do jogo
  for (const tipo of ['mousedown', 'contextmenu']) telas.canto.addEventListener(tipo, (e) => e.preventDefault());

  const nitidez = () => Math.min(devicePixelRatio || 1, 1.5);
  function ajusta(nome, largura, altura) {
    const el = telas[nome], n = nitidez();
    el.width = Math.round(largura * n);
    el.height = Math.round(altura * n);
    el.style.width = `${largura}px`;
    el.style.height = `${altura}px`;
  }
  // desenho pronto para carimbar, com "l" pixels de lado
  let t = 1, ponto = null, nevoa = null;          // t: tamanho dos sinais; nevoa: apaga a beirada do mapa grande
  function selo(l, desenha) {
    const tela = document.createElement('canvas'), n = nitidez(), c = tela.getContext('2d');
    tela.width = tela.height = Math.ceil(l * n);
    c.scale(tela.width / l, tela.height / l);
    desenha(c, l);
    return { tela, l };
  }
  const carimba = (c, { tela, l }, x, y) => c.drawImage(tela, x - l / 2, y - l / 2, l, l);

  // tamanho das duas telas e o que depende dele; só refaz quando a janela muda (o zoom do navegador também avisa por resize)
  addEventListener('resize', () => { medir = true; });
  function mede() {
    medir = false;
    const canto = ladoCanto(cfg, innerHeight), raioNaTela = cfg.mapa.grande.raio * escalaGrande(cfg, innerHeight);
    ajusta('canto', canto, canto);
    ajusta('grande', raioNaTela * 2, raioNaTela * 2);
    for (const lugar of ['top', 'right']) telas.canto.style[lugar] = `${cfg.mapa.canto.borda}px`;
    telas.grande.style.left = `${innerWidth / 2 - raioNaTela}px`;
    telas.grande.style.top = `${innerHeight / 2 - raioNaTela}px`;
    nevoa = ctx.grande.createRadialGradient(raioNaTela, raioNaTela, raioNaTela * 0.75, raioNaTela, raioNaTela, raioNaTela);
    nevoa.addColorStop(0, '#000f');
    nevoa.addColorStop(1, '#0000');
    t = Math.max(0.72, Math.min(1.4, innerHeight / 1080));
    ponto = selo(7.4 * t, (c, l) => {
      c.beginPath();
      c.arc(l / 2, l / 2, 3.2 * t, 0, Math.PI * 2);
      Object.assign(c, { fillStyle: COR.bicho, strokeStyle: COR.escuro });
      c.fill();
      c.stroke();
    });
  }

  // o herói fica sempre no meio. k: pixels por metro
  function desenha(nome, x, z, rumo) {
    const c = ctx[nome], n = nitidez(), larg = telas[nome].width / n, alt = telas[nome].height / n, porCima = nome === 'grande';
    const k = porCima ? escalaGrande(cfg, innerHeight) : larg / cfg.mapa.canto.metros;
    const centro = noMapa(x, z, giro);
    const onde = (px, pz) => { const [u, v] = noMapa(px, pz, giro); return [larg / 2 + (u - centro[0]) * k, alt / 2 + (v - centro[1]) * k]; };
    c.setTransform(n, 0, 0, n, 0, 0);
    if (porCima) c.clearRect(0, 0, larg, alt);
    else { c.fillStyle = COR.fora; c.fillRect(0, 0, larg, alt); }
    const [fx, fy] = onde(0, 0), l = lado * k;
    c.globalAlpha = porCima ? cfg.mapa.grande.chao : 1;
    c.drawImage(chao, fx - l / 2, fy - l / 2, l, l);
    c.globalAlpha = porCima ? cfg.mapa.grande.tracos : 1;
    c.drawImage(tracos, fx - l / 2, fy - l / 2, l, l);
    c.globalAlpha = 1;
    if (porCima) {
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = nevoa;
      c.fillRect(0, 0, larg, alt);
      c.globalCompositeOperation = 'source-over';
    }

    if (caca.centro) {
      c.beginPath();
      c.arc(...onde(...caca.centro), raio() * k, 0, Math.PI * 2);
      c.strokeStyle = COR.escuro;
      c.lineWidth = 3.5 * t;
      c.stroke();
      c.strokeStyle = COR.circulo;
      c.lineWidth = 2 * t;
      c.stroke();
    }
    for (const b of mundo.lobos) if (!b.morto && Math.hypot(b.x - x, b.z - z) <= cfg.mapa.bichos) carimba(c, ponto, ...onde(b.x, b.z));
    c.lineWidth = 1;
    c.strokeStyle = COR.escuro;
    const q = 9 * t;
    for (const p of mundo.chao) {
      if (porCima && Math.hypot(p.x - x, p.z - z) > cfg.mapa.grande.raio) continue;
      const [px, py] = onde(p.x, p.z);
      c.fillStyle = raridades[p.raridade];
      c.fillRect(px - q / 2, py - q / 2, q, q);
      c.strokeRect(px - q / 2, py - q / 2, q, q);
    }

    // a seta do herói
    c.save();
    c.translate(...onde(x, z));
    c.rotate(anguloNoMapa(rumo, giro));
    c.scale(t, t);
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(-8, 7.5);
    c.lineTo(-4, 0);
    c.lineTo(-8, -7.5);
    c.closePath();
    Object.assign(c, { fillStyle: COR.heroi, strokeStyle: COR.escuro, lineWidth: 2, lineJoin: 'round' });
    c.stroke();
    c.fill();
    c.restore();
  }

  return {
    get vista() { return vista; },
    alterna() { grande = !grande; },
    fecha() { grande = false; },
    // a cada quadro: x, z e rumo do herói, como desenhados. Em tela de mais de 60 quadros por segundo, redesenha só 60 vezes
    mostra(dt, x, z, rumo, perto, teste) {
      const nova = vistaDoMapa({ grande, painel: painelAberto(), perto, teste });
      if (nova !== vista) {
        vista = nova;
        falta = 0;
        for (const [nome, el] of Object.entries(telas)) el.hidden = nome !== vista;
      }
      if (!vista) return;
      falta -= dt;
      if (medir) mede();
      else if (falta > 0.002) return;
      falta = Math.max(0, falta) + 1 / 60;
      desenha(vista, x, z, rumo);
    },
  };
}
