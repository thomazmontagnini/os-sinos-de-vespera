// Lampiões do Correio (spec 20): o desenho e as luzes. São só três luzes, sempre as mesmas, que vão para o que está mais perto do herói.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LUZES = 3;

// miolo claro no centro e apagando para fora
function halo() {
  const n = 64, dados = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = Math.max(0, 1 - Math.hypot(i - 31.5, j - 31.5) / 31.5);
    dados.set([255, 255, 255, Math.round(255 * d * d * d)], (j * n + i) * 4);
  }
  const t = new THREE.DataTexture(dados, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// lista: { x, y, z, porta? }: o ponto em que o lampião pende. A porta da cripta entra só como luz verde.
export function criaLampioes({ cena, lista }) {
  const grupo = new THREE.Group();
  cena.add(grupo);
  const caixa = (l, a, p, x, y, z) => new THREE.BoxGeometry(l, a, p).translate(x, y, z);
  const ferro = mergeGeometries([caixa(0.03, 0.16, 0.03, 0, -0.08, 0), caixa(0.34, 0.06, 0.34, 0, -0.18, 0), caixa(0.22, 0.05, 0.22, 0, -0.13, 0), caixa(0.32, 0.05, 0.32, 0, -0.6, 0),
    ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => caixa(0.03, 0.4, 0.03, a * 0.13, -0.39, b * 0.13))]);
  const vidro = caixa(0.22, 0.36, 0.22, 0, -0.39, 0);
  const deFerro = new THREE.MeshStandardMaterial({ color: 0x2c2620, roughness: 0.7, metalness: 0.3 }), aceso = new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false, fog: false });
  const brilho = new THREE.SpriteMaterial({ map: halo(), color: 0xffa84a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const pontos = lista.map((l, i) => {
    const p = { ...l, forca: 0, fase: i * 1.7, corpo: null };
    if (l.porta) return p;
    p.corpo = new THREE.Group();
    const luz = new THREE.Sprite(brilho);
    luz.position.y = -0.39;
    luz.scale.setScalar(3.4);
    p.corpo.add(new THREE.Mesh(ferro, deFerro), new THREE.Mesh(vidro, aceso), luz);
    p.corpo.position.set(l.x, l.y, l.z);
    grupo.add(p.corpo);
    return p;
  });
  const luzes = Array.from({ length: LUZES }, () => { const luz = new THREE.PointLight(0xffa24a, 0, 15, 1.4); cena.add(luz); return { luz, dono: null }; });
  let relogio = 0;
  return {
    // forca: a do clima; anda: 0 com movimento reduzido
    passo(dt, anda, x, z, forca) {
      relogio += anda;
      for (const p of pontos) p.longe = Math.hypot(p.x - x, p.z - z);
      const perto = [...pontos].sort((a, b) => a.longe - b.longe).slice(0, LUZES);
      // o que deixou de ser dos mais perto apaga aos poucos; só então a luz dele muda de dono
      for (const p of pontos) p.forca = Math.max(0, Math.min(1, p.forca + (perto.includes(p) && p.longe < 30 ? dt : -dt) * 1.5));
      for (const l of luzes) if (l.dono && !l.dono.forca && !perto.includes(l.dono)) l.dono = null;
      for (const p of perto) if (!luzes.some((l) => l.dono === p)) { const livre = luzes.find((l) => !l.dono); if (livre) livre.dono = p; else p.forca = 0; }
      for (const { luz, dono } of luzes) {
        if (!dono) { luz.intensity = 0; continue; }
        luz.position.set(dono.x, dono.y - (dono.porta ? 0 : 0.4), dono.z);
        luz.color.setHex(dono.porta ? 0x35d6c4 : 0xffa24a);
        luz.intensity = forca * dono.forca * (dono.porta ? 0.55 : 1) * (1 + 0.05 * Math.sin(relogio * 1.3 + dono.fase));
      }
      brilho.opacity = Math.min(0.75, 0.12 + forca * 0.03);
      for (const p of pontos) if (p.corpo) {
        p.corpo.visible = p.longe < 45;
        p.corpo.rotation.set(0.05 * Math.sin(relogio * 1.1 + p.fase), Math.PI / 4, 0.07 * Math.sin(relogio * 0.8 + p.fase * 2));
      }
    },
    mostra(sim) { for (const { luz } of luzes) luz.visible = sim; },
  };
}
