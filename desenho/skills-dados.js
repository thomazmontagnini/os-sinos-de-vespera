// O que só o desenho da árvore de skills usa (spec 22): lugares, linhas, símbolos e textos. Os números vêm do config.js e entram na hora.
const virgula = (n) => String(+n.toFixed(2)).replace('.', ',');
const pct = (n) => `${virgula(n * 100)}%`;

// símbolos simples, num quadro de 24 (as armas, em volta do zero): as armas usam sempre; as skills, até os ícones pintados chegarem (icones.js)
export const FORMAS = {
  giro: 'M19 8a8 8 0 1 0 1 6M20 3v5h-5M12 9v6', abalo: 'M12 3v8M8 7l4 4 4-4M3 15l4 1 2 4 3-5 3 5 2-4 4-1', bastiao: 'M12 3l8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6zM12 8v8M8 12h8',
  tranca: 'M4 4v16M8 6h5v12H8zM16 12h6M19 9l3 3-3 3', capa: 'M3 19c0-9 4-14 9-14s9 5 9 14M7 19c0-6 2-9 5-9s5 3 5 9', ponte: 'M2 9h20M4 9v11M20 9v11M7 20c0-9 10-9 10 0M8 9V5M16 9V5',
  estoque: 'M3 21l4-4M5 15l4 4M8 16L20 4M14 4h6v6', retorno: 'M10 5a7 7 0 1 0 0 14M10 10v4M21 9h-8M16 5l-4 4 4 4', martelo: 'M6 4h11v6H6zM11 10v11M20 13l2-2M20 17h2M3 13l-2-2',
  escudo: 'M-17-24h34v22c0 14-7 22-17 28-10-6-17-14-17-28zM0-24v50M-17-3h34', broquel: 'M0-20a20 20 0 1 0 .1 0M0-6a6 6 0 1 0 .1 0M-24 24l48-48',
};

// os dos ícones de baixo, cheios (spec 16)
export const ICONES = {
  giro: 'M12 3a9 9 0 0 1 8.700 6.700l2.300-.700-3.200 5.400-4.800-4 2.400-.600A6 6 0 0 0 6.600 9.300L4.200 7.500A9 9 0 0 1 12 3zm0 18a9 9 0 0 1-8.700-6.700L1 15l3.200-5.400 4.800 4-2.400.600a6 6 0 0 0 10.800.500l2.400 1.800A9 9 0 0 1 12 21z',
  abalo: 'M10 2h4v8h4l-6 7-6-7h4zM2 19h5l2-2 3 4 3-4 2 2h5v3H2z',
  bastiao: 'M12 2l8 3v6c0 5-3.200 9-8 11-4.800-2-8-6-8-11V5zm-1.500 5v3.500H7v3h3.500V17h3v-3.500H17v-3h-3.500V7z',
};

// Os dois desenhos: tela larga e celular em pé. quadro: o viewBox; r: raio da bola (r2, as em breve); bolinha: raio da melhoria; alvo: o do toque dela; volta: a que distância
// ela fica; losango: meia largura; heroi: [x, y, raio da pintura]; letra: [nome, linha de baixo]; dupla: quem tem o nome em duas linhas.
// lugares: [x, y, onde começa o nome, da bola para baixo]; linhas: [de, até, x e y por onde a curva puxa, uma ou duas vezes]
// giros: em que ângulo da bola fica cada melhoria, longe da linha que chega
export const LARGO = {
  quadro: [-50, 26, 1100, 648], r: 40, r2: 36, bolinha: 18, alvo: 20, volta: 71, losango: 48, heroi: [500, 262, 124], letra: [22, 19.5], dupla: ['retorno'],
  giros: { giro: [-162, -124, -56, -18], abalo: [175, 215, 255], bastiao: [5, -35, -75] },
  lugares: {
    giro: [500, 566, 68], abalo: [318, 496, 68], bastiao: [682, 496, 68], escudo: [255, 262, 76], broquel: [745, 262, 76],
    tranca: [180, 128, -72], capa: [52, 262, 62], ponte: [85, 440, 62], estoque: [820, 128, -72], retorno: [948, 262, 62], martelo: [915, 440, 62],
  },
  linhas: [
    ['heroi', 'escudo', 390, 262], ['heroi', 'broquel', 610, 262], ['heroi', 'giro', 500, 430], ['heroi', 'abalo', 425, 450], ['heroi', 'bastiao', 575, 450],
    ['escudo', 'tranca', 235, 180], ['escudo', 'capa', 150, 262], ['escudo', 'ponte', 156, 276], ['broquel', 'estoque', 765, 180], ['broquel', 'retorno', 850, 262], ['broquel', 'martelo', 844, 276],
  ],
};
export const ESTREITO = {
  quadro: [0, 0, 390, 512], r: 26, r2: 22, bolinha: 15, alvo: 22, volta: 50, losango: 30, heroi: [195, 84, 58], letra: [12, 11.5], dupla: ['tranca', 'capa', 'ponte', 'estoque', 'retorno', 'martelo'],
  giros: { giro: [-172, -118, -62, -8], abalo: [160, 214, 268], bastiao: [20, -34, -88] },
  lugares: {
    giro: [195, 448, 45], abalo: [78, 336, 45], bastiao: [312, 336, 45], escudo: [70, 90, -58], broquel: [320, 90, -58],
    tranca: [30, 184, 37], capa: [90, 184, 37], ponte: [150, 184, 37], estoque: [240, 184, 37], retorno: [300, 184, 37], martelo: [360, 184, 37],
  },
  linhas: [
    ['heroi', 'escudo', 130, 90], ['heroi', 'broquel', 260, 90], ['heroi', 'giro', 195, 250], ['heroi', 'abalo', 195, 308, 190, 332], ['heroi', 'bastiao', 195, 308, 200, 332],
    ['escudo', 'tranca', 43, 140], ['escudo', 'capa', 86, 140], ['escudo', 'ponte', 135, 125], ['broquel', 'estoque', 255, 125], ['broquel', 'retorno', 304, 140], ['broquel', 'martelo', 347, 140],
  ],
};

// s: a skill do config; valor: dano ou cura de agora; raio e dura: já com as melhorias
export const EFEITO = {
  giro: (s, { valor, raio }) => `Gira a espada: ${valor} de dano em todos a até ${virgula(raio)} m.`,
  abalo: (s, { valor, raio }) => `Bate no chão: ${valor} de dano em todos a até ${virgula(raio)} m, que ficam parados por ${s.atordoa} s.`,
  bastiao: (s, { valor, dura }) => `Cura ${valor} de vida e, por ${dura} s, você sofre ${pct(1 - s.recebe)} menos dano.`,
};
// n: a melhoria do config; s: a skill dela; P: a potência de agora; dano: o do herói; arredonda: o da regra
export const MELHORA = {
  praca: (n, s) => `Alcança ${virgula(n.raio)} m, em vez de ${virgula(s.raio)} m, e quem ele acerta anda ${pct(n.lento)} mais devagar por ${n.dura} s.`,
  limalha: (n, s, { dano, arredonda }) => `Deixa um corte que tira ${pct(n.parte)} do seu dano por segundo (agora ${arredonda(dano * n.parte)}), por ${n.dura} s. De novo, só renova.`,
  amparo: (n, s, { P, arredonda }) => `Quando acerta, você ganha por ${n.dura} s uma barreira de ${pct(n.parte)} da potência (agora ${arredonda(P * n.parte)}), gasta antes da vida.`,
  duelo: (n) => `Se acertar um bicho só, bate mais ${pct(n.mais)} do seu dano.`,
  largo: (n, s) => `Alcança ${virgula(n.raio)} m, em vez de ${virgula(s.raio)} m.`,
  ombro: (n) => `Quando acerta, o próximo golpe que você receber em até ${n.ate} s tira ${pct(n.menos)} menos.`,
  tempera: (n) => `Quando acerta, os ${n.golpes} golpes normais seguintes, em até ${n.ate} s, batem ${pct(n.mais)} mais.`,
  firme: (n, s) => `Dura ${n.dura} s, em vez de ${s.dura} s.`,
  bagagem: (n) => `Ao usar, você anda ${pct(n.mais)} mais rápido por ${n.dura} s.`,
  bigorna: (n) => `Ao usar, você ataca ${pct(n.mais)} mais rápido por ${n.dura} s.`,
};
// as que ainda não existem: sem número, que ainda pode mudar
export const EM_BREVE = {
  tranca: 'Empurra o escudo à frente. Se acertar, você ganha uma barreira.', capa: 'Cobre você e um aliado com uma barreira.', ponte: 'Ergue uma barreira enorme para o grupo e fere quem está na área.',
  estoque: 'Uma estocada rápida e forte num bicho só.', retorno: 'Levanta o broquel. O primeiro golpe dói menos e volta para quem bateu.', martelo: 'Duas pancadas pesadas no mesmo bicho.',
};
