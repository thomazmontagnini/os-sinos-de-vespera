// Regra de movimento do herói: rota do clique ou direção das teclas, num passo de tempo fixo.
import { caminho } from './caminho.js';
import { colide } from './colisao.js';
import { pontoPerto } from './grade.js';

export const criaHeroi = (x, z) => ({ x, z, rumo: Math.PI / 4, rota: [], correndo: true, estado: 'parado', preso: 0 });

// Direção no mundo a partir das teclas, relativa à câmera (giro em graus). null se nada ou se anulam.
export function direcaoTeclas(cima, baixo, esquerda, direita, giro) {
  const a = (direita ? 1 : 0) - (esquerda ? 1 : 0), b = (cima ? 1 : 0) - (baixo ? 1 : 0);
  if (!a && !b) return null;
  const r = (giro * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), x = c * a - s * b, z = -s * a - c * b;
  const m = Math.hypot(x, z);
  return { x: x / m, z: z / m };
}

// Destino do clique. Devolve o ponto final, ou null se não há como chegar (e o herói para).
export function vaiPara(h, g, x, z, folga) {
  const alvo = pontoPerto(g, x, z, folga);
  h.rota = alvo ? caminho(g, [h.x, h.z], alvo) : [];
  return h.rota.length ? h.rota[h.rota.length - 1] : null;
}

export function passo(h, g, direcao, velocidades, dt) {
  const vel = h.correndo ? velocidades.correr : velocidades.andar, ax = h.x, az = h.z;
  if (direcao) {
    h.rota = [];
    h.x += direcao.x * vel * dt;
    h.z += direcao.z * vel * dt;
  } else {
    let resto = vel * dt;
    while (h.rota.length && resto > 1e-9) {
      const [px, pz] = h.rota[0], d = Math.hypot(px - h.x, pz - h.z);
      if (d <= resto) { h.x = px; h.z = pz; h.rota.shift(); resto -= d; }
      else { h.x += ((px - h.x) / d) * resto; h.z += ((pz - h.z) / d) * resto; resto = 0; }
    }
  }
  colide(h, g);
  const dx = h.x - ax, dz = h.z - az, andou = Math.hypot(dx, dz) > vel * dt * 0.2;
  h.estado = andou ? (h.correndo ? 'correr' : 'andar') : 'parado';
  if (andou) h.rumo = Math.atan2(dx, dz);
  else if (direcao) h.rumo = Math.atan2(direcao.x, direcao.z);
  // segurança: se algo travar a rota, desiste em vez de empurrar
  h.preso = h.rota.length && !andou ? h.preso + dt : 0;
  if (h.preso > 0.5) h.rota = [];
}
