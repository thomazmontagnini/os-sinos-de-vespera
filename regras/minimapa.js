// Contas do mapa (spec 18), sem tela nem three.js. O mapa é visto de cima e girado como a câmera: em cima no mapa = em cima na tela.
const rad = (graus) => (graus * Math.PI) / 180;

// ponto do mundo -> ponto do mapa, em metros: [para a direita, para baixo]
export function noMapa(x, z, giro) {
  const s = Math.sin(rad(giro)), c = Math.cos(rad(giro));
  return [x * c - z * s, x * s + z * c];
}

// para onde aponta quem tem esse rumo: ângulo do canvas, em radianos (0 = direita, cresce para baixo)
export function anguloNoMapa(rumo, giro) {
  const [u, v] = noMapa(Math.sin(rumo), Math.cos(rumo), giro);
  return Math.atan2(v, u);
}

// lado do quadrado que cabe o retângulo do mundo depois de girado, em metros
export const ladoGirado = ({ metadeX, metadeZ }, giro) => 2 * Math.max(
  metadeX * Math.abs(Math.cos(rad(giro))) + metadeZ * Math.abs(Math.sin(rad(giro))),
  metadeX * Math.abs(Math.sin(rad(giro))) + metadeZ * Math.abs(Math.cos(rad(giro))),
);

// medidas em pixels, pela altura da tela; as do config.js valem em 1080
export const ladoCanto = (cfg, altura) => Math.round(Math.max(cfg.mapa.canto.menor, (cfg.mapa.canto.lado * altura) / 1080));
export const escalaGrande = (cfg, altura) => (cfg.mapa.grande.escala * altura) / 1080;
// Qual das duas vistas aparece: 'canto', 'grande' ou null.
// grande: aberto pelo jogador; painel: Mochila, Evoluir ou Skills aberto; perto: câmera de perto; teste: Teste dos 50
export function vistaDoMapa({ grande, painel, perto, teste }) {
  if (painel || perto || teste) return null;
  return grande ? 'grande' : 'canto';
}
