// Busca de caminho (A*) na grade. Devolve pontos [x, z] sem o ponto de partida; [] se não há como chegar.
import { DIRECOES, pontoLivre, retaLivre, pontoPerto } from './grade.js';

const LONGE = 100;                      // metros

// células livres que se enxergam a partir do ponto, da mais perto para a mais longe
function celulasVistas(g, x, z) {
  const { nx, nz, celula } = g;
  const i = Math.floor((x + g.metadeX) / celula), j = Math.floor((z + g.metadeZ) / celula), vistas = [];
  for (let b = j - 3; b <= j + 3; b++) for (let a = i - 3; a <= i + 3; a++) {
    if (a < 0 || b < 0 || a >= nx || b >= nz || !g.livre[b * nx + a]) continue;
    const c = b * nx + a, [cx, cz] = g.centro(c);
    if (retaLivre(g, x, z, cx, cz)) vistas.push({ c, d: Math.hypot(cx - x, cz - z) });
  }
  return vistas.sort((p, q) => p.d - q.d).map((v) => v.c);
}

// Centro da célula livre mais perto de (x, z) a que se chega saindo de (deX, deZ). null se não houver.
export function livreMaisPerto(g, deX, deZ, x, z) {
  const daqui = celulasVistas(g, deX, deZ)[0];
  if (daqui === undefined) return null;
  const { nx, nz, celula } = g, regiao = g.regiao[daqui];
  const i = Math.max(0, Math.min(nx - 1, Math.floor((x + g.metadeX) / celula))), j = Math.max(0, Math.min(nz - 1, Math.floor((z + g.metadeZ) / celula)));
  let melhor = null, menor = Infinity;
  const olha = (a, b) => {
    if (a < 0 || b < 0 || a >= nx || b >= nz || g.regiao[b * nx + a] !== regiao) return;
    const c = g.centro(b * nx + a), d = Math.hypot(c[0] - x, c[1] - z);
    if (d < menor) { melhor = c; menor = d; }
  };
  // quadrados cada vez maiores em volta do clique; para quando o próximo já não pode ter nada mais perto
  olha(i, j);
  for (let r = 1; r < Math.max(nx, nz) && (r - 1) * celula <= menor; r++) {
    for (let k = -r; k <= r; k++) { olha(i + k, j - r); olha(i + k, j + r); }
    for (let k = 1 - r; k < r; k++) { olha(i - r, j + k); olha(i + r, j + k); }
  }
  return melhor;
}

// Memória da busca, guardada na grade: uma célula só vale se tiver o número da busca atual, então nada é limpo.
function memoria(g) {
  const total = g.nx * g.nz;
  g.busca ??= { vez: 0, vista: new Uint32Array(total), fechada: new Uint32Array(total), custo: new Float64Array(total), de: new Int32Array(total) };
  g.busca.vez++;
  return g.busca;
}

// teto: desiste quando o caminho pela grade passa disso (em células)
function aEstrela(g, inicio, fim, teto) {
  const { nx } = g, { vez, vista, fechada, custo, de } = memoria(g);
  const fx = fim % nx, fz = (fim / nx) | 0;
  const reto = (c) => {
    const a = Math.abs((c % nx) - fx), b = Math.abs(((c / nx) | 0) - fz);
    return Math.max(a, b) + 0.4142 * Math.min(a, b);
  };
  // ida muito longa: aceita um caminho até 1% mais comprido e abre muito menos células
  const peso = reto(inicio) * g.celula > LONGE ? 1.01 : 1, falta = (c) => reto(c) * peso;
  const monte = [[falta(inicio), inicio]];
  const poe = (item) => {
    let i = monte.push(item) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (monte[p][0] <= item[0]) break;
      monte[i] = monte[p]; i = p;
    }
    monte[i] = item;
  };
  const tira = () => {
    const topo = monte[0], ultimo = monte.pop();
    if (monte.length) {
      let i = 0;
      for (;;) {
        let f = i * 2 + 1;
        if (f >= monte.length) break;
        if (f + 1 < monte.length && monte[f + 1][0] < monte[f][0]) f++;
        if (monte[f][0] >= ultimo[0]) break;
        monte[i] = monte[f]; i = f;
      }
      monte[i] = ultimo;
    }
    return topo;
  };
  custo[inicio] = 0;
  de[inicio] = -1;
  vista[inicio] = vez;
  while (monte.length) {
    const [f, c] = tira();
    if (c === fim) break;
    if (f > teto) return [];
    if (fechada[c] === vez) continue;
    fechada[c] = vez;
    for (let d = 0; d < 8; d++) {
      if (!(g.liga[c] & (1 << d))) continue;
      const [dx, dz] = DIRECOES[d], v = c + dz * nx + dx, novo = custo[c] + (dx && dz ? 1.4142 : 1);
      if (vista[v] !== vez || novo < custo[v] - 1e-9) { vista[v] = vez; custo[v] = novo; de[v] = c; poe([novo + falta(v), v]); }
    }
  }
  if (vista[fim] !== vez) return [];
  const celulas = [];
  for (let c = fim; c >= 0; c = de[c]) celulas.push(c);
  return celulas.reverse();
}

// Dá para ir de um ponto livre ou não a outro? O mesmo sim ou não de "caminho", sem procurar o caminho.
export function haCaminho(g, de, para) {
  if (!pontoLivre(g, para[0], para[1])) return false;
  const saida = pontoLivre(g, de[0], de[1]) ? de : pontoPerto(g, de[0], de[1], 1);
  if (!saida) return false;
  if (retaLivre(g, saida[0], saida[1], para[0], para[1])) return true;
  const inicio = celulasVistas(g, saida[0], saida[1])[0];
  return inicio !== undefined && celulasVistas(g, para[0], para[1]).some((c) => g.regiao[c] === g.regiao[inicio]);
}

// limite: em metros; caminho mais comprido que isso não interessa a quem pediu, e a busca para antes
export function caminho(g, de, para, limite = Infinity) {
  if (!pontoLivre(g, para[0], para[1])) return [];
  // encostado numa quina, o herói pode estar dentro da folga: primeiro sai dela
  const saida = pontoLivre(g, de[0], de[1]) ? de : pontoPerto(g, de[0], de[1], 1);
  if (!saida) return [];
  const prefixo = saida === de ? [] : [saida];
  if (retaLivre(g, saida[0], saida[1], para[0], para[1])) return [...prefixo, [para[0], para[1]]];
  const inicio = celulasVistas(g, saida[0], saida[1])[0];
  if (inicio === undefined) return [];
  const fim = celulasVistas(g, para[0], para[1]).find((c) => g.regiao[c] === g.regiao[inicio]);
  if (fim === undefined) return [];
  const celulas = aEstrela(g, inicio, fim, limite / g.celula);
  if (!celulas.length) return [];
  const pontos = [...celulas.map((c) => g.centro(c)), [para[0], para[1]]];
  // encurta: de cada ponto, pula para o mais distante que se enxerga. Olha só as curvas, da última para a primeira,
  // e depois avança o que der no trecho reto seguinte
  const curvas = [];
  for (let i = 0; i < pontos.length; i++) {
    const a = pontos[i - 1], b = pontos[i], c = pontos[i + 1];
    if (!a || !c || Math.abs(b[0] - a[0] - c[0] + b[0]) > 1e-9 || Math.abs(b[1] - a[1] - c[1] + b[1]) > 1e-9) curvas.push(i);
  }
  const curto = [];
  let p = saida;
  const ve = (i) => retaLivre(g, p[0], p[1], pontos[i][0], pontos[i][1]);
  for (let i = 0; i < pontos.length;) {
    let k = curvas.length - 1;
    while (curvas[k] > i && !ve(curvas[k])) k--;
    let perto = Math.max(i, curvas[k]), longe = curvas[k + 1] ?? pontos.length;
    while (longe - perto > 1) {
      const meio = (perto + longe) >> 1;
      if (ve(meio)) perto = meio; else longe = meio;
    }
    p = pontos[perto];
    curto.push(p);
    i = perto + 1;
  }
  return [...prefixo, ...curto];
}
