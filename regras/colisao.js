// Empurra o herói (um círculo) para fora dos blocos e para dentro do mapa. É o que faz deslizar na parede.
import { blocosPerto } from './grade.js';

export function colide(p, g) {
  const { raio } = g;
  for (let volta = 0; volta < 3; volta++) {
    for (const b of blocosPerto(g, p.x, p.z)) {
      const hx = b.larg / 2, hz = b.prof / 2, dx = p.x - b.x, dz = p.z - b.z;
      const ex = dx - Math.max(-hx, Math.min(hx, dx)), ez = dz - Math.max(-hz, Math.min(hz, dz));
      const d = Math.hypot(ex, ez);
      if (d >= raio) continue;
      if (d > 1e-6) {
        p.x += (ex / d) * (raio - d); p.z += (ez / d) * (raio - d);
      } else if (hx - Math.abs(dx) < hz - Math.abs(dz)) {   // centro dentro do bloco: sai pela face mais perto
        p.x = b.x + (Math.sign(dx) || 1) * (hx + raio);
      } else {
        p.z = b.z + (Math.sign(dz) || 1) * (hz + raio);
      }
    }
    p.x = Math.max(-g.limiteX, Math.min(g.limiteX, p.x));
    p.z = Math.max(-g.limiteZ, Math.min(g.limiteZ, p.z));
  }
  return p;
}
