// O círculo da caça no chão: um aro claro com beirada escura, sem luz nem sombra, para aparecer igual em todo lugar.
import * as THREE from 'three';

const LARGURA = 0.34, FAIXAS = [[0, 0x1c1204, 0], [0.18, 0x1c1204, 0.75], [0.3, 0xffd766, 1], [0.7, 0xffd766, 1], [0.82, 0x1c1204, 0.75], [1, 0x1c1204, 0]], LADOS = 160;

function aro(raio) {
  const pos = [], cor = [], indice = [], c = new THREE.Color(), n = FAIXAS.length;
  for (let i = 0; i <= LADOS; i++) {
    const a = (i / LADOS) * Math.PI * 2;
    for (const [onde, tom, forca] of FAIXAS) {
      const r = raio + (onde - 0.5) * LARGURA;
      pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
      c.set(tom);
      cor.push(c.r, c.g, c.b, forca);
    }
    if (i < LADOS) for (let k = 0; k < n - 1; k++) { const p = i * n + k; indice.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 4));
  g.setIndex(indice);
  return g;
}

export function criaCirculo() {
  const grupo = new THREE.Group();
  const material = (opcoes) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, ...opcoes });
  // duas camadas: a do chão, inteira; e uma fraca que atravessa mato, pedra e árvore, para o aro nunca sumir
  const chao = new THREE.Mesh(new THREE.BufferGeometry(), material({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  const porCima = new THREE.Mesh(chao.geometry, material({ opacity: 0.62, depthTest: false }));
  chao.renderOrder = 1;
  porCima.renderOrder = 2;
  grupo.add(chao, porCima);
  grupo.position.y = 0.05;
  grupo.visible = false;
  let feito = null;
  return {
    grupo,
    // centro: [x, z] ou null para esconder
    mostra(centro, raio) {
      grupo.visible = centro !== null;
      if (!centro) return;
      grupo.position.x = centro[0];
      grupo.position.z = centro[1];
      if (raio === feito) return;
      feito = raio;
      chao.geometry.dispose();
      chao.geometry = porCima.geometry = aro(raio);
    },
  };
}
