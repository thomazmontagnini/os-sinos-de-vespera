// Em que lugar do mapa um ponto está, e se ali é área segura. Mapa sem lugares ou sem áreas seguras também serve.
export const emSegura = (mapa, x, z) => !!mapa.seguras?.some((s) => Math.abs(x - s.x) <= s.larg / 2 && Math.abs(z - s.z) <= s.prof / 2);

export const lugarEm = (mapa, x, z) => mapa.lugares?.find((l) => x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1) ?? null;

const DEMORA = 0.4;                     // na divisa o nome não fica piscando

// Atualiza mundo.lugar ({ id, nome, segura } ou null) com o lugar do herói; o primeiro vale na hora.
export function passoLugar(mundo, dt) {
  const { x, z } = mundo.heroi, l = lugarEm(mundo.mapa, x, z);
  if (!l) return;
  const segura = emSegura(mundo.mapa, x, z), antes = mundo.lugar;
  if (antes?.id === l.id && antes.segura === segura) { mundo.mudandoLugar = 0; return; }
  mundo.mudandoLugar += dt;
  if (antes && mundo.mudandoLugar < DEMORA) return;
  mundo.lugar = { id: l.id, nome: l.nome, segura };
  mundo.mudandoLugar = 0;
}
