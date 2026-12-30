// O bosque em formas simples: chão pintado, mata, árvores, pedras, lago e ruínas. Cada forma é um InstancedMesh.
// O que fica na frente do herói (ou do alvo, de quem ataca e das peças no chão) vai para uma cópia transparente da mesma forma, um pedaço por vez.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { emSegura } from '../regras/lugares.js';
import { climaEm } from '../regras/clima.js';

const acaso = (a, b, k = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// caixa de 1 m com a base no chão e o topo mais estreito
function bloco(topo = 1) {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setXYZ(i, p.getX(i) * topo, p.getY(i), p.getZ(i) * topo);
  g.computeVertexNormals();
  return g;
}
const junta = (partes) => mergeGeometries(partes.map((g) => (g.index ? g.toNonIndexed() : g)));

const FORMAS = {
  mata: () => bloco(0.72),
  pedra: () => bloco(0.62),
  cubo: () => bloco(),
  tronco: () => new THREE.CylinderGeometry(0.32, 0.5, 1, 7).translate(0, 0.5, 0),
  pinheiro: () => junta([new THREE.ConeGeometry(1, 0.6, 7).translate(0, 0.3, 0), new THREE.ConeGeometry(0.72, 0.55, 7).translate(0, 0.725, 0)]),      // 1 m de altura
  copa: () => new THREE.IcosahedronGeometry(1, 1),
  folhas: () => junta([0, 1, 2, 3].map((k) => new THREE.ConeGeometry(0.09, 0.55, 3).rotateX(0.95).translate(0, 0.2, 0.2).rotateY(k * Math.PI / 2 + 0.4))),
  cogumelo: () => junta([new THREE.CylinderGeometry(0.05, 0.07, 0.2, 6).translate(0, 0.1, 0), new THREE.ConeGeometry(0.17, 0.16, 7).translate(0, 0.26, 0)]),
  // de pé, ponta para cima, comprida em x
  telhado: () => { const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2); g.computeBoundingBox(); const { min, max } = g.boundingBox; return g.translate(0, -min.y, 0).scale(1, 1 / (max.y - min.y), 1 / (max.z - min.z)); },
  // flor de quatro pétalas e moita de capim (spec 20)
  flor: () => junta([0, 1, 2, 3].map((k) => new THREE.ConeGeometry(0.075, 0.14, 4).rotateX(-1.3).translate(0, 0, 0.07).rotateY(k * Math.PI / 2))),
  capim: () => junta([0, 1, 2, 3, 4].map((k) => new THREE.ConeGeometry(0.022, 0.34, 3).rotateX(0.15 + (k % 3) * 0.16).translate(0, 0.15, 0.04 + (k % 2) * 0.03).rotateY(k * 1.26))),
  // árvore morta: galhos em volta do topo do tronco
  galhos: () => junta([0, 1, 2, 3, 4, 5, 6].map((k) => { const comp = 0.8 + acaso(k, 1) * 0.6; return new THREE.CylinderGeometry(0.015, 0.075, comp, 5).translate(0, comp / 2, 0).rotateX(0.35 + acaso(k, 2) * 0.75).rotateY(k * 0.9).translate(0, -0.55 + k * 0.09, 0); })),
  sino: () => new THREE.CylinderGeometry(0.12, 0.34, 0.55, 8),
};

function materialDaPeca(opcoes, inteira) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true, transparent: !inteira, depthWrite: inteira, ...opcoes });
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute float some;\nvarying float vSome;\n${s.vertexShader}`.replace('#include <project_vertex>',
      `#include <project_vertex>\nvSome = some;\nif (some ${inteira ? '<' : '>='} 0.995) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
    s.fragmentShader = `varying float vSome;\n${s.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vSome;');
  };
  m.customProgramCacheKey = () => `mapa-${inteira}`;
  return m;
}

const SETOR = 40;                       // metros: a placa de vídeo só recebe os pedaços do mapa que aparecem

// Uma forma repetida muitas vezes. "some" (1 = inteiro) decide em qual das duas malhas cada pedaço aparece.
class Peca {
  constructor(geometria, materiais) { Object.assign(this, { geometria, materiais, itens: [] }); }

  poe(x, y, z, sx, sy, sz, cor, giro = 0) {
    this.itens.push({ x, y, z, sx, sy, sz, cor, giro });
    return [this, this.itens.length - 1];
  }

  monta(grupo) {
    const n = this.itens.length;
    if (!n) return;
    this.some = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1);
    this.geometria.setAttribute('some', this.some);
    const inteira = new THREE.InstancedMesh(this.geometria, this.materiais[0], n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), cima = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), e = new THREE.Vector3(), c = new THREE.Color();
    this.itens.forEach((o, i) => {
      inteira.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(cima, o.giro), e.set(o.sx, o.sy, o.sz)));
      inteira.setColorAt(i, c.set(o.cor));
    });
    inteira.castShadow = inteira.receiveShadow = true;
    const clara = new THREE.InstancedMesh(this.geometria, this.materiais[1], n);
    clara.instanceMatrix = inteira.instanceMatrix;
    clara.instanceColor = inteira.instanceColor;
    clara.visible = false;
    this.clara = clara;
    grupo.add(inteira, clara);
  }
}

const escolhe = (cores, a) => cores[Math.floor(a * cores.length) % cores.length];

// distância do ponto a uma linha quebrada
function ateLinha(x, z, pontos) {
  let menor = Infinity;
  for (let i = 1; i < pontos.length; i++) {
    const [ax, az] = pontos[i - 1], dx = pontos[i][0] - ax, dz = pontos[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    menor = Math.min(menor, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return menor;
}

// 3 pontos de cor por metro: cada lugar com seu tom, caminhos de terra e a área segura um pouco mais clara
function pintaChao(mapa) {
  const k = 3, larg = mapa.metadeX * 2 * k, prof = mapa.metadeZ * 2 * k, cores = new Uint8Array(larg * prof * 4);
  const manchas = { samambaia: [112, 150, 66], pinheiral: [46, 66, 52], mata: [66, 92, 48] };
  const tons = { trilha: [116, 142, 70], clareira: [92, 128, 58], pinhal: [74, 88, 52], arco: [94, 102, 92] }, terra = [150, 118, 78], terraFria = [150, 134, 104];
  const { oeste: O, leste: L, norte: N } = mapa.divisas;
  for (let j = 0; j < prof; j++) for (let i = 0; i < larg; i++) {
    const x = (i + 0.5) / k - mapa.metadeX, z = (j + 0.5) / k - mapa.metadeZ;
    const mole = Math.sin(x * 0.7 + z * 0.3) + Math.sin(z * 0.9 - x * 0.4);     // divisas tortas
    const norte = 1 - suave(N - 2, N + 2, z + mole), leste = suave(L - 3, L + 3, x + mole), oeste = 1 - suave(O - 2, O + 2, x + mole);
    let cor = [0, 1, 2].map((c) => {
      const meio = tons.clareira[c] + (tons.pinhal[c] - tons.clareira[c]) * leste, sul = meio + (tons.trilha[c] - meio) * oeste;
      return sul + (tons.arco[c] - sul) * norte;
    });
    for (const [tom, mx, mz, rx, rz] of mapa.manchas) {
      const d = Math.hypot((x - mx) / rx, (z - mz) / rz) + mole * 0.03;
      if (d < 1.12) cor = cor.map((v, c) => v + (manchas[tom][c] - v) * 0.75 * (1 - suave(0.85, 1.12, d)));
    }
    let chao = 0;
    for (const [l, pontos] of mapa.caminhos) chao = Math.max(chao, 1 - suave(l / 2 - 0.35, l / 2 + 0.35, ateLinha(x, z, pontos) + mole * 0.12));
    // no arco e na noite da cripta a terra perde a cor
    const { x: ex, z: ez } = mapa.escada, frio = Math.max(norte, 1 - suave(20, 45, Math.hypot(x - ex, z - ez)));
    const luz = 0.9 + acaso(Math.floor(x), Math.floor(z)) * 0.12 + acaso(i, j) * 0.07 + (emSegura(mapa, x, z) ? 0.1 : 0);
    cores.set([0, 1, 2].map((c) => Math.min(255, (cor[c] + (terra[c] + (terraFria[c] - terra[c]) * frio - cor[c]) * chao) * luz)).concat(255), ((prof - 1 - j) * larg + i) * 4);     // a textura começa pelo sul
  }
  const textura = new THREE.DataTexture(cores, larg, prof);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.magFilter = THREE.LinearFilter;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.generateMipmaps = true;
  textura.anisotropy = 4;
  textura.needsUpdate = true;
  return textura;
}

function textoDaPlaca(texto) {
  const tela = document.createElement('canvas');
  tela.width = 512; tela.height = 128;
  const c = tela.getContext('2d');
  c.fillStyle = '#7a5230'; c.fillRect(0, 0, 512, 128);
  c.strokeStyle = '#3f2814'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 118);
  c.fillStyle = '#f6e6bd'; c.font = 'bold 60px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(texto, 256, 68);
  const t = new THREE.CanvasTexture(tela);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function criaMapa(mapa, grade, cfg) {
  const grupo = new THREE.Group(), blocos = new THREE.Group();
  const lado = (x, z) => new THREE.PlaneGeometry(x, z).rotateX(-Math.PI / 2);
  const chao = new THREE.Mesh(lado(mapa.metadeX * 2, mapa.metadeZ * 2), new THREE.MeshStandardMaterial({ map: pintaChao(mapa), roughness: 1 }));
  chao.receiveShadow = true;
  const fora = new THREE.Mesh(lado(mapa.metadeX * 2 + 80, mapa.metadeZ * 2 + 80), new THREE.MeshStandardMaterial({ color: 0x1c2a1a, roughness: 1 }));
  fora.position.y = -0.05;
  grupo.add(chao, fora, blocos);

  // p.mata.poe(...): guarda o pedaço na forma do setor em que ele está
  const pecas = [];
  const forma = (geometria, opcoes = {}) => {
    const setores = new Map(), materiais = [true, false].map((inteira) => materialDaPeca(opcoes, inteira));
    return {
      poe(x, y, z, ...resto) {
        const chave = `${Math.floor(x / SETOR)},${Math.floor(z / SETOR)}`;
        let peca = setores.get(chave);
        if (!peca) { peca = new Peca(geometria.clone(), materiais); setores.set(chave, peca); pecas.push(peca); }
        return peca.poe(x, y, z, ...resto);
      },
    };
  };
  const p = Object.fromEntries(Object.entries(FORMAS).map(([nome, faz]) => [nome, forma(faz())]));
  const agua = forma(bloco(), { roughness: 0.25, metalness: 0.1 });
  p.brilho = forma(bloco(), { emissive: 0x1d8f86, emissiveIntensity: 0.9 });
  p.sino = forma(FORMAS.sino(), { emissive: 0x8a4c10, emissiveIntensity: 0.45 });
  const VERDES = [0x2f5a35, 0x37663a, 0x2a5038, 0x44703a], OUTONO = [0xc8702a, 0xb85a24, 0x4f7f3a, 0x5d8a3e], PEDRAS = [0x85888a, 0x777b7c, 0x8f918c];
  // o que pode esconder o herói, separado em quadros de 10 m: só os quadros em volta dele são conferidos
  const tampas = [], quadros = new Map(), quadro = (x, z) => `${Math.floor(x / 10)},${Math.floor(z / 10)}`;
  // beira: até onde a copa avança sobre quem está na frente do tronco, do lado da câmera
  const tampa = (x, z, r, alt, ...partes) => {
    const t = { x, z, r, alt, partes, some: 1, beira: 0, baixo: false, malha: null }, chave = quadro(x, z);
    tampas.push(t);
    if (!quadros.has(chave)) quadros.set(chave, []);
    quadros.get(chave).push(t);
    return t;
  };
  // coisa pequena: só sai da frente na câmera de perto
  const baixa = (x, z, r, alt, ...partes) => Object.assign(tampa(x, z, r, alt, ...partes), { baixo: true });
  function planta(x, z, alt, tronco, a) {               // pinheiro
    const r = 1.25 + a * 0.35, base = 2.3;               // a copa começa alta: dá para ver quem passa por baixo
    const t = tampa(x, z, r, alt, p.tronco.poe(x, 0, z, tronco, base + 0.6, tronco, 0x5a4330), p.pinheiro.poe(x, base, z, r, alt - base, r, escolhe([0x24503a, 0x2b5a3c, 0x1f4736], a * 7 % 1), a * 6));
    t.beira = r + 0.2;
  }
  // quanto o lugar é do arco ou da cripta, de 0 a 1: ali a árvore perde a cor, e parte delas morreu
  const CINZAS = [0x8d9878, 0x9a9a7c, 0x7a8c74, 0x858e7c], tinta = new THREE.Color(), alvoTinta = new THREE.Color();
  const sombrio = (x, z) => { const c = climaEm(mapa, cfg.clima, x, z); return c ? c[3] + c[4] : 0; };
  const tinge = (de, para, quanto) => (quanto ? tinta.set(de).lerp(alvoTinta.set(para), quanto).getHex() : de);
  function frondosa(x, z, alt, tronco, a) {
    const r = 1.3 + a * 0.3, y = alt - r * 0.8, frio = sombrio(x, z);
    const casca = tinge(0x6a4a30, 0x6a6058, frio);
    if (acaso(x, z, 7) < frio * 0.42) { tampa(x, z, r, alt, p.tronco.poe(x, 0, z, tronco, y + 0.3, tronco, casca), p.galhos.poe(x, y + 0.3, z, r, r, r, casca, a * 6)); return; }
    tampa(x, z, r, alt, p.tronco.poe(x, 0, z, tronco, y, tronco, casca), p.copa.poe(x, y, z, r, r * 0.8, r, tinge(escolhe(OUTONO, a * 5 % 1), escolhe(CINZAS, a * 5 % 1), frio), a * 6));
  }

  const desenha = {
    mata(b, a) {
      const topo = p.mata.poe(b.x, 0, b.z, b.larg * 1.12, b.alt, b.prof * 1.12, escolhe(VERDES, a));
      tampa(b.x, b.z, 1.2, b.alt, topo);
      if (a > 0.7) (a > 0.93 ? frondosa : planta)(b.x, b.z, 5 + a * 2, 0.8, acaso(b.x, b.z, 3));
    },
    pedra(b, a) { tampa(b.x, b.z, 1, b.alt, p.pedra.poe(b.x, 0, b.z, b.larg * 1.08, b.alt, b.prof * 1.08, escolhe(PEDRAS, a))); },
    pinheiro: (b, a) => planta(b.x, b.z, b.alt, b.larg, a),
    arvore: (b, a) => frondosa(b.x, b.z, b.alt, b.larg, a),
    ruina: (b, a) => tampa(b.x, b.z, 1.2, b.alt, p.cubo.poe(b.x, 0, b.z, b.larg, b.alt, b.prof, escolhe(PEDRAS, a)),
      p.cubo.poe(b.x - b.larg * 0.2, b.alt, b.z - b.prof * 0.2, b.larg * 0.6, 0.35, b.prof * 0.6, escolhe(PEDRAS, a + 0.4))),
    agua(b) { agua.poe(b.x, 0.02, b.z, b.larg, 0.03, b.prof, escolhe([0x2c6f92, 0x2f7699, 0x296a8b], acaso(b.x, b.z, 5))); },
    arco(b, a) { tampa(b.x, b.z, 2, b.alt, p.pedra.poe(b.x, 0, b.z, b.larg * 1.05, b.alt * 0.35, b.prof * 1.05, 0x777b7c), p.cubo.poe(b.x, 0, b.z, b.larg * 0.85, b.alt, b.prof * 0.85, escolhe(PEDRAS, a))); },
    barraca(b) {
      baixa(b.x, b.z, 1.6, b.alt, p.telhado.poe(b.x, 0, b.z, b.larg, b.alt, b.prof, 0xa9855a));
    },
    caixote: (b) => baixa(b.x, b.z, 0.7, b.alt, p.cubo.poe(b.x, 0, b.z, b.larg, b.alt, b.prof, 0x7a5230), p.cubo.poe(b.x, b.alt, b.z, b.larg * 1.06, 0.06, b.prof * 1.06, 0x5a3b20)),
    coluna: (b, a) => tampa(b.x, b.z, 0.6, b.alt, p.cubo.poe(b.x, 0, b.z, 0.9, 0.3, 0.9, 0x8f918c), p.tronco.poe(b.x, 0, b.z, 0.85, b.alt, 0.85, 0xa3a49c)),
    pilar(b) {
      tampa(b.x, b.z, 0.9, b.alt, p.cubo.poe(b.x, 0, b.z, b.larg, b.alt, b.prof, 0x8f918c), p.cubo.poe(b.x, b.alt, b.z, b.larg * 1.25, 0.4, b.prof * 1.25, 0x7d817c));
      p.sino.poe(b.x + Math.sign(b.x - mapa.escada.x) * 1.35, 3, b.z + 0.4, 1, 1, 1, 0xc8882e);
    },
    porta(b) {
      p.brilho.poe(b.x, 0, b.z, b.larg, b.alt, b.prof, 0x1f4f52);
      for (const dx of [-0.75, 0, 0.75]) p.cubo.poe(b.x + dx, 0, b.z + b.prof / 2, 0.14, b.alt, 0.12, 0x3a3f42);      // grade fechada
      p.cubo.poe(b.x, b.alt, b.z, b.larg + 3, 0.9, b.prof + 0.3, 0x8f918c);
      [2.2, 3, 3.8].forEach((l, i) => p.cubo.poe(b.x, 0, b.z + 1 + i * 0.55, l + 1.2, 0.09 - i * 0.03, 0.55, 0x9a9c94));    // degraus
    },
    placa(b) {
      const poste = p.cubo.poe(b.x, 0, b.z, 0.2, b.alt, 0.2, 0x5a4330);
      const t = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 0.12), new THREE.MeshStandardMaterial({ map: textoDaPlaca('Vila do Moinho'), roughness: 1 }));
      t.position.set(b.x + 0.15, b.alt - 0.2, b.z + 0.15);
      t.rotation.y = (cfg.camera.giro * Math.PI) / 180;
      t.castShadow = true;
      blocos.add(t);
      baixa(b.x, b.z, 1.3, b.alt + 0.2, poste).malha = t;
    },
    tora(b) {
      baixa(b.x, b.z, b.larg / 2, b.alt, p.cubo.poe(b.x, 0, b.z, b.larg, b.alt * 0.9, b.prof, 0x6a4a30),
        p.cubo.poe(b.x, b.alt * 0.85, b.z, b.larg * 0.8, 0.2, b.prof * 0.8, 0x55803c),
        ...[-1, 1].map((s) => p.cubo.poe(b.x + s * (b.larg / 2), 0.2, b.z, 0.06, b.alt * 0.5, b.prof * 0.6, 0x24170e)));
    },
  };
  for (const b of mapa.blocos) desenha[b.tipo](b, acaso(b.x, b.z));
  // a pedra que atravessa o arco, lá no alto
  const { verga: v } = mapa;
  tampa(v.x, v.z, v.larg / 2, v.y + v.alt, p.cubo.poe(v.x - v.larg * 0.14, v.y, v.z, v.larg * 0.72, v.alt, v.prof, 0x85888a), p.cubo.poe(v.x + v.larg * 0.38, v.y, v.z, v.larg * 0.2, v.alt * 0.8, v.prof, 0x777b7c));
  // além da borda, só para a vista não acabar no vazio
  for (let i = -3; i < mapa.metadeX / 2 + 3; i++) for (let j = -3; j < mapa.metadeZ / 2 + 3; j++) {
    const x = i * 4 - mapa.metadeX + 2, z = j * 4 - mapa.metadeZ + 2, a = acaso(x, z);
    if (Math.abs(x) < mapa.metadeX && Math.abs(z) < mapa.metadeZ) continue;
    if (z < -mapa.metadeZ || x > mapa.metadeX) p.pedra.poe(x, 0, z, 4.4, 2.6 + a * 2, 4.4, escolhe(PEDRAS, a));
    else p.mata.poe(x, 0, z, 4.6, 2 + a * 1.4, 4.6, escolhe(VERDES, a));
  }
  // margem do lago: pedras na beira de cada quadro de água
  const daAgua = new Set(mapa.blocos.filter((b) => b.tipo === 'agua').map((b) => `${b.x},${b.z}`));
  for (const b of mapa.blocos) if (b.tipo === 'agua') for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (daAgua.has(`${b.x + dx * 2},${b.z + dz * 2}`)) continue;
    for (const k of [-0.6, 0.05, 0.7]) {
      const a = acaso(b.x + dx + k, b.z + dz - k), t = 0.4 + a * 0.35, x = b.x + dx * 0.95 + dz * k, z = b.z + dz * 0.95 + dx * k;
      baixa(x, z, 0.4, t, p.pedra.poe(x, 0, z, t * 1.3, t * 0.7, t * 1.2, escolhe(PEDRAS, a), a * 6));
    }
  }
  for (const { tipo, x, z } of mapa.enfeites) {
    if (tipo === 'toco') { baixa(x, z, 0.4, 0.4, p.tronco.poe(x, 0, z, 0.9, 0.4, 0.9, 0x6a4a30)); continue; }
    for (let k = 0; k < 7; k++) p.pedra.poe(x + Math.cos(k * 0.9) * 0.6, 0, z + Math.sin(k * 0.9) * 0.6, 0.32, 0.22, 0.32, 0x6d7072, k);
    p.cubo.poe(x, 0, z, 0.8, 0.1, 0.16, 0x241c18, 0.6);
    p.cubo.poe(x, 0.05, z, 0.8, 0.1, 0.16, 0x2b211b, 2.2);
  }

  // enfeite sem colisão: samambaias na clareira, cogumelos no canto escondido, pedras claras na divisa da área segura
  const livre = (x, z) => grade.livre[Math.floor((z + mapa.metadeZ) / grade.celula) * grade.nx + Math.floor((x + mapa.metadeX) / grade.celula)];
  const naTerra = (x, z) => mapa.caminhos.some(([l, pontos]) => ateLinha(x, z, pontos) < l / 2 + 0.3);
  const { oeste, leste, norte } = mapa.divisas, [, fx, fz, frx, frz] = mapa.manchas.find(([tom]) => tom === 'samambaia');
  for (let k = 0; k < 7000; k++) {
    const x = oeste + acaso(k, 1) * (leste - oeste), z = norte + acaso(k, 2) * (mapa.metadeZ - norte);
    // cheia na clareira, moitas soltas no resto do oeste
    if (livre(x, z) && !naTerra(x, z) && acaso(Math.floor(x / 4), Math.floor(z / 4)) > (Math.hypot((x - fx) / frx, (z - fz) / frz) < 1 ? 0.2 : 0.75)) baixa(x, z, 0.8, 0.8, p.folhas.poe(x, 0, z, 1.3 + acaso(k, 3), 1.3, 1.3 + acaso(k, 3), escolhe([0x5fae4a, 0x4b9a48, 0x77b852], acaso(k, 4)), k));
  }
  for (const c of mapa.cantos) for (let k = 0; k < 22; k++) {
    const x = c.x + (acaso(k, c.x) - 0.5) * 15, z = c.z + (acaso(k, c.z) - 0.5) * 12;
    if (livre(x, z)) baixa(x, z, 0.25, 0.5, p.cogumelo.poe(x, 0, z, 1.4, 1.4, 1.4, 0xc23a2c));
  }
  for (const s of mapa.seguras) {
    const [x0, x1, z0, z1] = [s.x - s.larg / 2, s.x + s.larg / 2, s.z - s.prof / 2, s.z + s.prof / 2];
    const marco = (x, z) => { if (Math.abs(x) < mapa.metadeX && Math.abs(z) < mapa.metadeZ && livre(x, z) && !naTerra(x, z)) baixa(x, z, 0.3, 0.3, p.pedra.poe(x, 0, z, 0.42, 0.3, 0.42, 0xe8e2cc, x + z)); };
    for (let v = z0; v <= z1; v += 1.1) { marco(x0, v); marco(x1, v); }
    for (let v = x0; v <= x1; v += 1.1) { marco(v, z0); marco(v, z1); }
  }
  // capim e flores baixas na trilha e na clareira, em canteiros de uma cor só
  const FLORES = [0xfff6e0, 0xffd23f, 0xf08bb0, 0xb79cf0, 0xff7a4a];
  for (let k = 0; k < 7000; k++) {
    const x = -mapa.metadeX + acaso(k, 11) * (leste - 6 + mapa.metadeX), z = norte + 6 + acaso(k, 12) * (mapa.metadeZ - norte - 6), cx = Math.floor(x / 5), cz = Math.floor(z / 5), canteiro = acaso(cx, cz, 5);
    const flor = canteiro > 0.5 && Math.hypot(x / 5 - cx - 0.5, z / 5 - cz - 0.5) < 0.2 + canteiro * 0.3;
    if ((!flor && (x > oeste + 8 || acaso(k, 13) > 0.6)) || !livre(x, z) || naTerra(x, z)) continue;
    const a = acaso(k, 14), t = 0.9 + a * 0.6, capim = p.capim.poe(x, 0, z, t, t, t, escolhe([0x86b04a, 0x74a344, 0x98ba52], a), k);
    if (flor) baixa(x, z, 0.2, 0.4, capim, p.flor.poe(x, 0.3 * t, z, 1.1 + a * 0.5, 1.2, 1.1 + a * 0.5, escolhe(FLORES, canteiro * 9 % 1), k));
    else baixa(x, z, 0.2, 0.4, capim);
  }
  // lampiões do Correio: aqui só poste e braço; a parte que pende e a luz estão em lampioes.js. Os apagados ficam inteiros aqui
  const lampioes = [], giro45 = (cfg.camera.giro * Math.PI) / 180, FERRO = 0x3a322a, LENHO = 0x5a4330;
  for (const [x, z, lado, jeito] of mapa.lampioes ?? []) {
    const bx = x + Math.cos(giro45) * 0.55 * lado, bz = z - Math.sin(giro45) * 0.55 * lado, apagado = (y) => [p.cubo.poe(bx, y, bz, 0.3, 0.42, 0.3, 0x2b3036, giro45), p.cubo.poe(bx, y + 0.42, bz, 0.36, 0.07, 0.36, FERRO, giro45)];
    if (jeito === 'caido') { baixa(x, z, 1.4, 0.4, p.cubo.poe(x - lado * 0.9, 0.02, z + 0.5, 2.7, 0.15, 0.15, LENHO, giro45 + 0.5), p.cubo.poe(x - lado * 0.9 - 1.1, 0, z + 1.8, 0.5, 0.12, 0.5, FERRO, 0.4), ...apagado(0)); continue; }
    baixa(x, z, 0.7, 2.9, p.cubo.poe(x, 0, z, 0.15, 2.8, 0.15, LENHO, giro45), p.cubo.poe(x, 0, z, 0.32, 0.22, 0.32, 0x7d817c, giro45),
      p.cubo.poe(x + (bx - x) * 0.55, 2.6, z + (bz - z) * 0.55, 0.85, 0.09, 0.09, LENHO, giro45), ...(jeito === 'apagado' ? apagado(2) : []));
    if (jeito === 'aceso') lampioes.push({ x: bx, y: 2.6, z: bz });
  }
  // um em cada pilar da cripta, e a luz verde que sai da porta
  for (const b of mapa.blocos) if (b.tipo === 'pilar') {
    const z = b.z + b.prof / 2 + 0.4;
    p.cubo.poe(b.x, 3, z - 0.2, 0.09, 0.09, 0.6, FERRO);
    lampioes.push({ x: b.x, y: 3, z });
  } else if (b.tipo === 'porta') lampioes.push({ x: b.x, y: 1.7, z: b.z + 2.4, porta: true });
  for (const peca of pecas) peca.monta(blocos);

  const g = (cfg.camera.giro * Math.PI) / 180, ux = Math.sin(g), uz = Math.cos(g), rad = Math.PI / 180;
  const { resta, folga, folgaOutros, suave: ritmo } = cfg.transparencia;
  let sumindo = new Set();
  return {
    grupo,
    blocos,
    chao: chao.material,
    lampioes,
    // apaga aos poucos o que está entre a câmera e o herói; volta quando ele sai
    // quadro: o de regras/zoom.js. De perto o que tapa some de vez, e só conta o que está até a câmera
    // outros: pontos { x, z } que também não podem ficar tapados
    descobre(x, z, dt, { distancia, inclinacao, some: quanto }, outros = []) {
      const k = 1 - Math.exp(-dt * ritmo), claras = new Set(), sobe = Math.tan(inclinacao * rad);
      const ate = quanto ? distancia * Math.cos(inclinacao * rad) + 0.6 : Infinity, sobra = resta * (1 - quanto);
      const pontos = [{ x, z, larga: folga + 0.4 * quanto }, ...outros.map((o) => ({ x: o.x, z: o.z, larga: folgaOutros }))];
      const perto = new Set(sumindo);
      for (const o of pontos) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of quadros.get(quadro(o.x + a * 10, o.z + b * 10)) ?? []) perto.add(t);
      sumindo = new Set();
      for (const t of perto) {
        const tapa = pontos.some((o) => {
          const dx = t.x - o.x, dz = t.z - o.z, frente = dx * ux + dz * uz, lado = Math.abs(dx * uz - dz * ux);
          return (frente > -0.3 && frente - t.r < ate && lado < t.r + o.larga && (frente - t.r) * sobe < t.alt) || Math.hypot(dx, dz) < t.beira;
        });
        const alvo = tapa && (quanto || !t.baixo) ? sobra : 1;
        if (t.some !== alvo) {
          t.some += (alvo - t.some) * k;
          if (Math.abs(alvo - t.some) < 0.006) t.some = alvo;
          if (t.malha) t.malha.visible = t.some > 0.5;
          for (const [peca, i] of t.partes) { peca.some.setX(i, t.some); peca.some.needsUpdate = true; }
        }
        if (t.some >= 1) continue;
        sumindo.add(t);
        for (const [peca] of t.partes) claras.add(peca);
      }
      for (const peca of pecas) if (peca.clara) peca.clara.visible = claras.has(peca);
    },
    tampas,
  };
}
