// Grade de células livres e bloqueadas. Cada bloco cresce pelo raio do herói: assim o herói vira um ponto.
export const DIRECOES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const EPS = 1e-6, SETOR = 2, SOBRA = 0.5;       // setor: lado, em metros, dos quadros que separam os blocos por lugar

// mapa: "metade" (quadrado) ou "metadeX" e "metadeZ"
export function criaGrade(mapa, raio, celula) {
  const metadeX = mapa.metadeX ?? mapa.metade, metadeZ = mapa.metadeZ ?? mapa.metade;
  const nx = Math.round((metadeX * 2) / celula), nz = Math.round((metadeZ * 2) / celula), total = nx * nz;
  const caixas = mapa.blocos.map((b) => ({
    x0: b.x - b.larg / 2 - raio + EPS, x1: b.x + b.larg / 2 + raio - EPS,
    z0: b.z - b.prof / 2 - raio + EPS, z1: b.z + b.prof / 2 + raio - EPS,
  }));
  const g = { nx, nz, celula, metadeX, metadeZ, limiteX: metadeX - raio, limiteZ: metadeZ - raio, raio, blocos: mapa.blocos };
  g.setores = setores(g, caixas);
  g.centro = (c) => [((c % nx) + 0.5) * celula - metadeX, (((c / nx) | 0) + 0.5) * celula - metadeZ];
  g.livre = new Uint8Array(total);
  for (let c = 0; c < total; c++) g.livre[c] = pontoLivre(g, ...g.centro(c)) ? 1 : 0;
  // ligações entre vizinhas, conferidas contra os blocos; diagonal não corta quina
  g.liga = new Uint8Array(total);
  for (let c = 0; c < total; c++) {
    if (!g.livre[c]) continue;
    const i = c % nx, j = (c / nx) | 0, [x, z] = g.centro(c), semBloco = !setor(g, x, z).caixas.length;
    for (let d = 0; d < 8; d++) {
      const [dx, dz] = DIRECOES[d], a = i + dx, b = j + dz;
      if (a < 0 || b < 0 || a >= nx || b >= nz || !g.livre[b * nx + a]) continue;
      if (dx && dz && (!g.livre[j * nx + a] || !g.livre[b * nx + i])) continue;
      if (semBloco || retaLivre(g, x, z, ...g.centro(b * nx + a))) g.liga[c] |= 1 << d;
    }
  }
  // regiões ligadas: destino em outra região é impossível
  g.regiao = new Int32Array(total);
  let regiao = 0;
  for (let c = 0; c < total; c++) {
    if (!g.livre[c] || g.regiao[c]) continue;
    g.regiao[c] = ++regiao;
    const fila = [c];
    while (fila.length) {
      const k = fila.pop();
      for (let d = 0; d < 8; d++) {
        const v = k + DIRECOES[d][1] * nx + DIRECOES[d][0];
        if (g.liga[k] & (1 << d) && !g.regiao[v]) { g.regiao[v] = regiao; fila.push(v); }
      }
    }
  }
  return g;
}

// Em cada setor, os blocos (e as caixas crescidas) que o tocam com alguma sobra: ninguém confere o mapa inteiro.
function setores(g, caixas) {
  const larg = Math.ceil((g.metadeX * 2) / SETOR), prof = Math.ceil((g.metadeZ * 2) / SETOR);
  const lista = Array.from({ length: larg * prof }, () => ({ blocos: [], caixas: [] }));
  const corta = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v / SETOR)));
  caixas.forEach((c, k) => {
    const i1 = corta(c.x1 + SOBRA + g.metadeX, larg), j1 = corta(c.z1 + SOBRA + g.metadeZ, prof);
    for (let j = corta(c.z0 - SOBRA + g.metadeZ, prof); j <= j1; j++) for (let i = corta(c.x0 - SOBRA + g.metadeX, larg); i <= i1; i++) {
      lista[j * larg + i].blocos.push(g.blocos[k]);
      lista[j * larg + i].caixas.push(c);
    }
  });
  return { larg, prof, lista, corta };
}

function setor(g, x, z) {
  const { larg, prof, lista, corta } = g.setores;
  return lista[corta(z + g.metadeZ, prof) * larg + corta(x + g.metadeX, larg)];
}

// blocos a até "raio + 0,5 m" do ponto (e alguns a mais)
export const blocosPerto = (g, x, z) => setor(g, x, z).blocos;

const dentro = (g, x, z) => Math.abs(x) <= g.limiteX && Math.abs(z) <= g.limiteZ;

export function pontoLivre(g, x, z) {
  if (!dentro(g, x, z)) return false;
  for (const c of setor(g, x, z).caixas) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return false;
  return true;
}

function corta(c, ax, az, dx, dz) {
  let t0 = 0, t1 = 1;
  if (dx) {
    const a = (c.x0 - ax) / dx, b = (c.x1 - ax) / dx;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  } else if (ax <= c.x0 || ax >= c.x1) return false;
  if (dz) {
    const a = (c.z0 - az) / dz, b = (c.z1 - az) / dz;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  } else if (az <= c.z0 || az >= c.z1) return false;
  return t1 - t0 > 1e-9;
}

// O trecho reto de A até B passa sem entrar em nenhum bloco?
export function retaLivre(g, ax, az, bx, bz) {
  if (!dentro(g, ax, az) || !dentro(g, bx, bz)) return false;
  const dx = bx - ax, dz = bz - az, { larg, prof, lista, corta: indice } = g.setores;
  const j0 = indice(Math.min(az, bz) + g.metadeZ, prof), j1 = indice(Math.max(az, bz) + g.metadeZ, prof);
  // faixa por faixa de setores, só os que a reta cruza (a sobra das caixas cobre o arredondamento)
  for (let j = j0; j <= j1; j++) {
    let xa = ax, xb = bx;
    if (dz) {
      const ta = (j * SETOR - g.metadeZ - az) / dz, tb = ((j + 1) * SETOR - g.metadeZ - az) / dz;
      xa = ax + dx * Math.max(0, Math.min(ta, tb));
      xb = ax + dx * Math.min(1, Math.max(ta, tb));
    }
    const i1 = indice(Math.max(xa, xb) + g.metadeX, larg);
    for (let i = indice(Math.min(xa, xb) + g.metadeX, larg); i <= i1; i++) {
      for (const c of lista[j * larg + i].caixas) if (corta(c, ax, az, dx, dz)) return false;
    }
  }
  return true;
}

// Ponto livre mais perto de (x, z), procurando em anéis até "alcance". null se não houver.
export function pontoPerto(g, x, z, alcance) {
  const lx = Math.max(-g.limiteX, Math.min(g.limiteX, x)), lz = Math.max(-g.limiteZ, Math.min(g.limiteZ, z));
  if (pontoLivre(g, lx, lz)) return [lx, lz];
  for (let r = 0.05; r <= alcance; r += 0.05) {
    const voltas = Math.max(16, Math.ceil(r * 40));
    for (let k = 0; k < voltas; k++) {
      const a = (k / voltas) * Math.PI * 2, px = lx + Math.cos(a) * r, pz = lz + Math.sin(a) * r;
      if (pontoLivre(g, px, pz)) return [px, pz];
    }
  }
  return null;
}
