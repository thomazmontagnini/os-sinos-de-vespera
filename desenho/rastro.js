// Rastro curto da lâmina: uma fita que liga por onde a espada passou nos últimos instantes. Uma malha só, reaproveitada.
import * as THREE from 'three';

const AMOSTRAS = 16, PARTES = 5, LINHAS = (AMOSTRAS - 1) * PARTES + 1;

export function criaRastro(cfg) {
  const pos = new Float32Array(LINHAS * 6), cor = new Float32Array(LINHAS * 8).fill(1), indice = [];
  for (let i = 0; i < LINHAS - 1; i++) indice.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(cor, 4).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(indice);
  const malha = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xb4bec8, vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  malha.frustumCulled = false;
  malha.visible = false;
  let passou = [], vezes = 1;
  const cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
  return {
    malha,
    // o da skill com corte é avermelhado e mais forte
    corta(sim) { malha.material.color.set(sim ? 0xff4a32 : 0xb4bec8); vezes = sim ? 2 : 1; },
    limpa() { passou = []; malha.visible = false; },
    // corta: a lâmina está no trecho rápido do golpe
    atualiza(dt, espada, corta) {
      for (const p of passou) p.idade += dt;
      passou = passou.filter((p) => p.idade < cfg.dura);
      if (corta) {
        espada.updateWorldMatrix(true, false);
        const v = [0, 0, 0, 0, 0, 0];
        new THREE.Vector3(0, cfg.base, 0).applyMatrix4(espada.matrixWorld).toArray(v, 0);
        new THREE.Vector3(0, cfg.ponta, 0).applyMatrix4(espada.matrixWorld).toArray(v, 3);
        passou.unshift({ v, idade: 0 });
        passou.length = Math.min(passou.length, AMOSTRAS);
      }
      const n = passou.length;
      malha.visible = n > 1;
      if (n < 2) return;
      let l = 0;
      for (let i = 0; i < n - 1; i++) for (let s = 0; s < PARTES + (i === n - 2); s++, l++) {
        const u = s / PARTES, a = passou[Math.max(0, i - 1)].v, b = passou[i].v, c = passou[i + 1].v, d = passou[Math.min(n - 1, i + 2)].v;
        for (let k = 0; k < 6; k++) pos[l * 6 + k] = cr(a[k], b[k], c[k], d[k], u);
        const idade = passou[i].idade + (passou[i + 1].idade - passou[i].idade) * u, forca = vezes * cfg.forca * (1 - idade / cfg.dura) ** 1.5 * (i + u < n - 1 ? 1 : 0);
        cor[l * 8 + 3] = 0;               // some para o lado da mão
        cor[l * 8 + 7] = forca;
      }
      g.setDrawRange(0, (l - 1) * 6);
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
    },
  };
}
