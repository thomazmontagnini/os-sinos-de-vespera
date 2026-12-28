// O bosque em formas simples: chão pintado, mata, árvores, pedras e ruínas. Cada forma é um InstancedMesh.
// O que fica na frente do herói vai para uma cópia transparente da mesma forma, um pedaço por vez.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { emSegura } from '../regras/lugares.js';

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
  pinheiro: () => junta([new THREE.ConeGeometry(1, 0.55, 7).translate(0, 0.27, 0), new THREE.ConeGeometry(0.72, 0.55, 7).translate(0, 0.6, 0)]),
  copa: () => new THREE.IcosahedronGeometry(1, 1),
  folhas: () => junta([0, 1, 2, 3].map((k) => new THREE.ConeGeometry(0.09, 0.55, 3).rotateX(0.95).translate(0, 0.2, 0.2).rotateY(k * Math.PI / 2 + 0.4))),
  cogumelo: () => junta([new THREE.CylinderGeometry(0.05, 0.07, 0.2, 6).translate(0, 0.1, 0), new THREE.ConeGeometry(0.17, 0.16, 7).translate(0, 0.26, 0)]),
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
  const tons = { trilha: [112, 122, 66], clareira: [92, 128, 58], pinhal: [74, 88, 52], arco: [94, 102, 92] }, terra = [150, 118, 78];
  const { oeste: O, leste: L, norte: N } = mapa.divisas;
  for (let j = 0; j < prof; j++) for (let i = 0; i < larg; i++) {
    const x = (i + 0.5) / k - mapa.metadeX, z = (j + 0.5) / k - mapa.metadeZ;
    const mole = Math.sin(x * 0.7 + z * 0.3) + Math.sin(z * 0.9 - x * 0.4);     // divisas tortas
    const norte = 1 - suave(N - 2, N + 2, z + mole), leste = suave(L - 3, L + 3, x + mole), oeste = 1 - suave(O - 2, O + 2, x + mole);
    const cor = [0, 1, 2].map((c) => {
      const sul = tons.clareira[c] + (tons.pinhal[c] - tons.clareira[c]) * leste, meio = sul + (tons.arco[c] - sul) * norte;
      return meio + (tons.trilha[c] - meio) * oeste;
    });
    let chao = 0;
    for (const [l, pontos] of mapa.caminhos) chao = Math.max(chao, 1 - suave(l / 2 - 0.35, l / 2 + 0.35, ateLinha(x, z, pontos) + mole * 0.12));
    const luz = 0.9 + acaso(Math.floor(x), Math.floor(z)) * 0.12 + acaso(i, j) * 0.07 + (emSegura(mapa, x, z) ? 0.1 : 0);
    cores.set([0, 1, 2].map((c) => Math.min(255, (cor[c] + (terra[c] - cor[c]) * chao) * luz)).concat(255), ((prof - 1 - j) * larg + i) * 4);     // a textura começa pelo sul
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
  p.brilho = forma(bloco(), { emissive: 0x1d8f86, emissiveIntensity: 0.9 });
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
    const r = 1.35 + a * 0.35;
    const t = tampa(x, z, r, alt, p.tronco.poe(x, 0, z, tronco, alt * 0.45, tronco, 0x5a4330), p.pinheiro.poe(x, alt * 0.26, z, r, alt * 0.86, r, escolhe([0x24503a, 0x2b5a3c, 0x1f4736], a * 7 % 1), a * 6));
    t.beira = r + 0.2;
  }
  function frondosa(x, z, alt, tronco, a) {
    const r = 1.9 + a * 0.4, y = alt - r * 0.75;
    tampa(x, z, r, alt, p.tronco.poe(x, 0, z, tronco, y, tronco, 0x6a4a30), p.copa.poe(x, y, z, r, r * 0.78, r, escolhe(OUTONO, a * 5 % 1), a * 6));
  }

  const desenha = {
    mata(b, a) {
      const topo = p.mata.poe(b.x, 0, b.z, b.larg * 1.12, b.alt, b.prof * 1.12, escolhe(VERDES, a));
      tampa(b.x, b.z, 1.2, b.alt, topo);
      if (a > 0.6) (a > 0.93 ? frondosa : planta)(b.x, b.z, 4.6 + a * 2, 0.8, acaso(b.x, b.z, 3));
    },
    pedra(b, a) { tampa(b.x, b.z, 1, b.alt, p.pedra.poe(b.x, 0, b.z, b.larg * 1.08, b.alt, b.prof * 1.08, escolhe(PEDRAS, a))); },
    pinheiro: (b, a) => planta(b.x, b.z, b.alt, b.larg, a),
    arvore: (b, a) => frondosa(b.x, b.z, b.alt, b.larg, a),
    ruina: (b, a) => tampa(b.x, b.z, 1.2, b.alt, p.cubo.poe(b.x, 0, b.z, b.larg, b.alt, b.prof, escolhe(PEDRAS, a)),
      p.cubo.poe(b.x - b.larg * 0.2, b.alt, b.z - b.prof * 0.2, b.larg * 0.6, 0.35, b.prof * 0.6, escolhe(PEDRAS, a + 0.4))),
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

  // enfeite sem colisão: samambaias na clareira, cogumelos no canto escondido, pedras claras na divisa da área segura
  const livre = (x, z) => grade.livre[Math.floor((z + mapa.metadeZ) / grade.celula) * grade.nx + Math.floor((x + mapa.metadeX) / grade.celula)];
  const naTerra = (x, z) => mapa.caminhos.some(([l, pontos]) => ateLinha(x, z, pontos) < l / 2 + 0.3);
  const { oeste, leste, norte } = mapa.divisas;
  for (let k = 0; k < 5000; k++) {
    const x = oeste + acaso(k, 1) * (leste - oeste), z = norte + acaso(k, 2) * (mapa.metadeZ - norte);
    if (livre(x, z) && !naTerra(x, z) && acaso(Math.floor(x / 4), Math.floor(z / 4)) > 0.45) baixa(x, z, 0.8, 0.8, p.folhas.poe(x, 0, z, 1.3 + acaso(k, 3), 1.3, 1.3 + acaso(k, 3), escolhe([0x5fae4a, 0x4b9a48, 0x77b852], acaso(k, 4)), k));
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
  for (const peca of pecas) peca.monta(blocos);

  const g = (cfg.camera.giro * Math.PI) / 180, ux = Math.sin(g), uz = Math.cos(g), rad = Math.PI / 180;
  const { resta, folga, suave: ritmo } = cfg.transparencia;
  let sumindo = new Set();
  return {
    grupo,
    blocos,
    // apaga aos poucos o que está entre a câmera e o herói; volta quando ele sai
    // quadro: o de regras/zoom.js. De perto o que tapa some de vez, e só conta o que está até a câmera
    descobre(x, z, dt, { distancia, inclinacao, some: quanto }) {
      const k = 1 - Math.exp(-dt * ritmo), claras = new Set(), sobe = Math.tan(inclinacao * rad);
      const ate = quanto ? distancia * Math.cos(inclinacao * rad) + 0.6 : Infinity, larga = folga + 0.4 * quanto, sobra = resta * (1 - quanto);
      const perto = new Set(sumindo);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of quadros.get(quadro(x + a * 10, z + b * 10)) ?? []) perto.add(t);
      sumindo = new Set();
      for (const t of perto) {
        const dx = t.x - x, dz = t.z - z, frente = dx * ux + dz * uz, lado = Math.abs(dx * uz - dz * ux);
        const tapa = (frente > -0.3 && frente - t.r < ate && lado < t.r + larga && (frente - t.r) * sobe < t.alt) || Math.hypot(dx, dz) < t.beira;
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
