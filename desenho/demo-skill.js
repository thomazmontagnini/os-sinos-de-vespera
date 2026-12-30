// A demonstração pequena de uma skill com as melhorias pegas (spec 22): só desenho, nada da luta de verdade. Partiu do esboço aprovado por Thomaz.
// Chão visto do alto: 1 unidade = 1 pixel, y achatado.
const TAU = Math.PI * 2, CHATO = 0.62, OURO = '255,215,154', VERDE = '120,220,190';
const BICHOS = [[62, -22], [-58, -34], [-70, 30], [34, 52], [112, -8], [10, -74]];

export function criaDemo(tela) {
  const g = tela.getContext('2d'), calmo = matchMedia('(prefers-reduced-motion: reduce)');
  let relogio = 0, desde = 0, sujo = true;

  function quadro(id, tem, arma) {
    const W = tela.clientWidth, H = tela.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (!W) return;
    if (tela.width !== Math.round(W * d) || tela.height !== Math.round(H * d)) { tela.width = Math.round(W * d); tela.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0);
    const chao = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.62);
    chao.addColorStop(0, '#46552f'); chao.addColorStop(1, '#141a12');
    g.fillStyle = chao; g.fillRect(0, 0, W, H);
    g.translate(W / 2, H / 2 + 12);
    const e = Math.min(1, H / 230);      // tela baixa: tudo menor
    g.scale(e, e);
    // t: de 0 a 1 em cada volta; p: a skill abrindo; some: ela acabando
    const agora = relogio * 1000, t = calmo.matches ? 0.42 : ((relogio - desde) / 2.6) % 1, p = Math.max(0, Math.min(1, (t - 0.15) / 0.35)), some = Math.max(0, 1 - Math.max(0, t - 0.5) / 0.42);
    const roda = (r, cor, largura, cheio) => {
      g.beginPath(); g.ellipse(0, 0, Math.max(0, r), Math.max(0, r * CHATO), 0, 0, TAU);
      if (cheio) { g.fillStyle = cheio; g.fill(); }
      g.strokeStyle = cor; g.lineWidth = largura; g.stroke();
    };
    const barreira = (r, forca, cor = VERDE) => {
      for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + agora / 2600; g.fillStyle = `rgba(${cor},${0.5 * forca})`; g.fillRect(Math.cos(a) * r - 7, Math.sin(a) * r * CHATO - 26, 14, 26); }
      roda(r, `rgba(${cor},${forca})`, 3);
    };
    const arco = (r, de, ate, cor, largura) => { g.save(); g.scale(1, CHATO); g.beginPath(); g.arc(0, 0, r, de, ate); g.strokeStyle = cor; g.lineWidth = largura; g.stroke(); g.restore(); };
    let alcance = 0;
    if (id === 'giro') {
      alcance = tem('praca') ? 92 : 70;
      if (t > 0.15 && t < 0.95) {
        const a = p * TAU * 1.15;
        for (let i = 0; i < 14; i++) arco(alcance - 7, a - (i + 1) * 0.13, a - i * 0.13, `rgba(${tem('limalha') ? '230,90,70' : OURO},${(1 - i / 14) * some})`, tem('duelo') ? 24 : 15);
        roda(alcance, `rgba(${OURO},${0.45 * some})`, 2);
        if (tem('amparo') && t > 0.35) barreira(27, some);
      }
    } else if (id === 'abalo') {
      alcance = tem('largo') ? 111 : 88;
      if (t > 0.15) {
        roda(alcance * p, `rgba(${OURO},${some})`, tem('tempera') ? 9 : 5, `rgba(190,120,60,${0.25 * some})`);
        g.strokeStyle = `rgba(20,12,6,${0.9 * some})`; g.lineWidth = 3;
        for (let i = 0; i < 9; i++) {
          const a = (i * TAU) / 9 + 0.2, r = alcance * p;
          g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 9); g.lineTo(Math.cos(a + 0.12) * r * 0.55, Math.sin(a + 0.12) * r * 0.34); g.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.56); g.stroke();
        }
        if (tem('ombro') && t > 0.4) barreira(24, some, '205,205,195');
      }
    } else {
      if (t > 0.12) barreira(34, tem('firme') ? 1 : Math.min(1, some * 1.4), '255,180,90');
      if (tem('bagagem')) for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(${VERDE},.5)`; g.fillRect(-52 - i * 9, -6 + i * 6, 22, 2); }
      if (tem('bigorna') && t > 0.2) { const a = ((t * 5) % 1) * 2.2 - 1.1; arco(46, a - 0.8, a, `rgba(${OURO},.9)`, 8); }
    }
    const bate = t > 0.3 && t < 0.5, bichos = BICHOS.map(([x, y], i) => ({ x, y, i })).filter((b) => id !== 'giro' || !tem('duelo') || !b.i);
    for (const b of [{ x: 0, y: 0, heroi: true }, ...bichos].sort((a, c) => a.y - c.y)) {
      const { x, y } = b;
      g.fillStyle = '#0006'; g.beginPath(); g.ellipse(x, y + 2, 14, 6, 0, 0, TAU); g.fill();
      if (b.heroi) {
        g.fillStyle = '#8f989c'; g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x - 8, y - 26); g.lineTo(x + 8, y - 26); g.lineTo(x + 11, y); g.fill();
        g.fillStyle = '#caa27c'; g.beginPath(); g.arc(x, y - 32, 7, 0, TAU); g.fill();
        g.fillStyle = '#b57a35'; g.beginPath(); if (arma === 'escudo') g.rect(x + 7, y - 28, 11, 22); else g.arc(x + 12, y - 17, 7, 0, TAU); g.fill();
        g.strokeStyle = '#e8e6de'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 11, y - 14); g.lineTo(x - 19, y + 6); g.stroke();
        continue;
      }
      const pega = alcance && Math.hypot(x, y / CHATO) < alcance + 14, treme = pega && bate ? Math.sin(agora / 22) * 3 : 0;
      g.fillStyle = pega && bate ? '#fff1d8' : pega && id === 'giro' && tem('praca') && t > 0.4 ? '#5d8aa0' : '#8a4a3a';
      g.beginPath(); g.ellipse(x + treme, y - 10, 15, 11, 0, 0, TAU); g.fill();
      g.beginPath(); g.arc(x + treme + (x > 0 ? -13 : 13), y - 17, 7, 0, TAU); g.fill();
      if (id === 'giro' && tem('limalha') && pega && t > 0.45) { g.fillStyle = '#e0483a'; for (let i = 0; i < 3; i++) g.fillRect(x - 7 + i * 7, y - 2 + ((t * 30 + i * 5) % 12), 3, 5); }
    }
  }

  return {
    // mudou a skill, uma melhoria ou a arma: começa de novo
    recomeca() { desde = relogio; sujo = true; },
    // tem(id): a melhoria está pega?
    mostra(dt, id, tem, arma) {
      relogio += dt;
      if (calmo.matches && !sujo) return;
      sujo = false;
      quadro(id, tem, arma);
    },
  };
}
