// O ar do lugar (spec 20): névoa, bruma rente ao chão, raios de sol, bichinhos e folhas, e o escuro nas bordas da tela.
// Tudo acompanha a câmera e é reaproveitado; nada fica espalhado pelo mapa. Quanto há de cada coisa vem de desenho/clima.js.
import * as THREE from 'three';

// A névoa do three.js conta a distância até a câmera, que aqui é quase igual em toda a tela. Esta conta a distância do ponto que a câmera olha.
// Guarda os dois números nos campos que já existem: near = quanto cobre ao longe (0 a 1); far = quanto cobre rente ao chão (0 a 1).
const trechos = THREE.ShaderChunk;
trechos.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vNevoa;\n#endif';
trechos.fog_vertex = '#ifdef USE_FOG\n\tvNevoa = transpose( mat3( viewMatrix ) ) * mvPosition.xyz + cameraPosition;\n#endif';
trechos.fog_pars_fragment = '#ifdef USE_FOG\n\tuniform vec3 fogColor;\n\tuniform float fogNear;\n\tuniform float fogFar;\n\tvarying vec3 vNevoa;\n#endif';
trechos.fog_fragment = `#ifdef USE_FOG
  vec3 nvOlhar = - vec3( viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2] );
  vec2 nvCentro = cameraPosition.xz + nvOlhar.xz * ( cameraPosition.y - 0.9 ) / max( - nvOlhar.y, 0.1 );
  float nvLonge = distance( vNevoa.xz, nvCentro );
  float nvBaixa = ( 1.0 - smoothstep( 0.0, 1.5, vNevoa.y ) ) * ( 0.25 + 0.75 * smoothstep( 3.0, 15.0, nvLonge ) );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, 1.0 - ( 1.0 - fogNear * smoothstep( 9.0, 27.0, nvLonge ) ) * ( 1.0 - fogFar * nvBaixa ) );
#endif`;

// ruído que se repete sem emenda, para a bruma e as manchas de sol
function ruido() {
  const n = 128, dados = new Uint8Array(n * n * 4), sorte = (a, b, k) => { const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let v = 0;
    for (const [c, forca] of [[4, 0.5], [8, 0.28], [16, 0.15], [32, 0.07]]) {
      const x = (i / n) * c, y = (j / n) * c, a = Math.floor(x), b = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - a), w = s(y - b), p = (q, r) => sorte((a + q) % c, (b + r) % c, c);
      v += forca * ((p(0, 0) * (1 - u) + p(1, 0) * u) * (1 - w) + (p(0, 1) * (1 - u) + p(1, 1) * u) * w);
    }
    dados.fill(Math.round(v * 255), (j * n + i) * 4, (j * n + i) * 4 + 4);
  }
  const t = new THREE.DataTexture(dados, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// a cor vai para a tela como está escrita, sem luz nem sombra
const crua = (cor) => new THREE.Color().setHex(cor, THREE.LinearSRGBColorSpace);
// soma: 1 acende o que está atrás, 0 cobre
const MISTURA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// quantas, tamanho (m), forma (0 ponto de luz, 1 folha, 2 borboleta, 3 agulha), caixa em volta da câmera, velocidade, balanço (m), cores
const BICHINHOS = {
  borboleta: { quantas: 26, tam: 0.17, forma: 2, caixa: [30, 1.5, 30], base: 0.6, vel: [0.35, 0, 0.2], agita: [1.6, 0.35, 1.6], cores: [0xffc23a, 0xf4f1ff], soma: 0 },
  folha: { quantas: 70, tam: 0.13, forma: 1, caixa: [32, 6, 32], base: 0, vel: [0.55, -0.75, 0.2], agita: [0.7, 0.1, 0.7], cores: [0xe07a2c, 0xc9a13a], soma: 0 },
  poeira: { quantas: 150, tam: 0.06, forma: 0, caixa: [30, 4.5, 30], base: 0.3, vel: [0.12, 0.06, 0.05], agita: [0.5, 0.3, 0.5], cores: [0xfff0b0, 0xffe08a], soma: 1 },
  agulha: { quantas: 80, tam: 0.12, forma: 3, caixa: [32, 6, 32], base: 0, vel: [0.25, -0.6, 0.1], agita: [0.3, 0.1, 0.3], cores: [0x7f9a62, 0x9a8a55], soma: 0 },
  vagalume: { quantas: 46, tam: 0.17, forma: 0, caixa: [30, 1.7, 30], base: 0.4, vel: [0.1, 0, 0.08], agita: [1.1, 0.4, 1.1], cores: [0xd8ff6a, 0xffe27a], soma: 1 },
  cinza: { quantas: 150, tam: 0.055, forma: 1, caixa: [32, 6, 32], base: 0, vel: [0.5, -0.32, 0.3], agita: [0.6, 0.25, 0.6], cores: [0x9aa0a8, 0xc3c0ba], soma: 0 },
};

function criaBichinho({ quantas, tam, forma, caixa, base, vel, agita, cores, soma }, comum, k) {
  const g = new THREE.InstancedBufferGeometry(), quadro = new THREE.PlaneGeometry(2, 2), sorte = (i, q) => { const v = Math.sin((i + 1) * 12.9898 + q * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
  g.index = quadro.index;
  g.setAttribute('position', quadro.attributes.position);
  g.setAttribute('semente', new THREE.InstancedBufferAttribute(Float32Array.from({ length: quantas * 4 }, (_, i) => sorte(Math.floor(i / 4), i % 4)), 4));
  g.instanceCount = quantas;
  const material = new THREE.ShaderMaterial({
    ...MISTURA,
    uniforms: {
      ...comum, quanto: { value: 0 }, tam: { value: tam }, forma: { value: forma }, soma: { value: soma }, base: { value: base },
      caixa: { value: new THREE.Vector3(...caixa) }, vel: { value: new THREE.Vector3(...vel) }, agita: { value: new THREE.Vector3(...agita) }, corA: { value: crua(cores[0]) }, corB: { value: crua(cores[1]) },
    },
    vertexShader: `attribute vec4 semente; uniform vec3 centro, caixa, vel, agita, corA, corB; uniform float tempo, quanto, tam, forma, base;
      varying vec2 vUv2; varying vec3 vCor; varying float vForca;
      void main() {
        float s = semente.w, t = tempo * (0.7 + 0.6 * s) + s * 50.0;
        vec3 p = semente.xyz * caixa + vel * t + agita * vec3(sin(t * 0.7 + s * 9.0), sin(t * 1.9 + s * 20.0), cos(t * 0.6 + s * 14.0));
        p.xz = mod(p.xz - centro.xz + caixa.xz * 0.5, caixa.xz) - caixa.xz * 0.5;
        p.y = mod(p.y, caixa.y);
        vec2 beira = smoothstep(vec2(0.5), vec2(0.4), abs(p.xz) / caixa.xz);
        float alto = p.y / caixa.y;
        vForca = beira.x * beira.y * smoothstep(0.0, 0.08, alto) * smoothstep(1.0, 0.85, alto) * clamp((quanto - fract(s * 17.0) * 0.9) * 10.0, 0.0, 1.0);
        if (forma < 0.5) vForca *= 0.72 + 0.28 * sin(t * 0.9 + s * 30.0);
        vCor = mix(corA, corB, step(0.5, fract(s * 7.0)));
        vUv2 = position.xy;
        vec2 q = position.xy * tam * (0.75 + 0.5 * s);
        if (forma > 1.5 && forma < 2.5) q.x *= 0.25 + 0.75 * abs(sin(t * 7.0));
        else if (forma > 0.5) q.y *= 0.3 + 0.7 * abs(sin(t * 1.7));
        float a = forma < 0.5 ? 0.0 : forma > 1.5 && forma < 2.5 ? sin(t * 0.6) * 0.9 : t * 1.1;
        q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
        vec4 mv = viewMatrix * vec4(centro.x + p.x, base + p.y, centro.z + p.z, 1.0);
        mv.xy += q;
        gl_Position = vForca < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float forma, soma; varying vec2 vUv2; varying vec3 vCor; varying float vForca;
      float bola(vec2 p, vec2 c, vec2 r) { return 1.0 - smoothstep(0.8, 1.0, length((p - c) / r)); }
      void main() {
        vec2 p = vUv2; float a; vec3 cor = vCor;
        if (forma < 0.5) { float d = max(0.0, 1.0 - length(p)); a = d * d * 0.8 + smoothstep(0.6, 0.85, d); }
        else if (forma < 1.5) { a = 1.0 - smoothstep(0.42, 0.55, abs(p.y) + p.x * p.x * 0.5); cor *= 0.82 + 0.3 * step(0.0, p.y); }
        else if (forma < 2.5) {
          p.x = abs(p.x);
          a = max(bola(p, vec2(0.5, 0.3), vec2(0.48, 0.5)), bola(p, vec2(0.36, -0.4), vec2(0.34, 0.42)));
          float dentro = max(bola(p, vec2(0.46, 0.27), vec2(0.36, 0.38)), bola(p, vec2(0.33, -0.36), vec2(0.23, 0.3)));
          cor = mix(vec3(0.16, 0.09, 0.05), cor, dentro);
          float corpo = bola(p, vec2(0.0), vec2(0.09, 0.6)); a = max(a, corpo); cor = mix(cor, vec3(0.12, 0.07, 0.05), corpo);
        } else a = 1.0 - smoothstep(0.08, 0.16, abs(p.y));
        a *= vForca;
        gl_FragColor = vec4(cor * a, a * (1.0 - soma));
      }`,
  });
  const malha = new THREE.Mesh(g, material);
  malha.frustumCulled = false;
  malha.visible = false;
  return malha;
}

const RAIOS = 16;

export function criaAr({ cena, chao, metade }) {
  const textura = ruido(), grupo = new THREE.Group(), nevoa = new THREE.Fog(0x000000, 0, 0);
  const comum = { centro: { value: new THREE.Vector3() }, tempo: { value: 0 } };
  cena.add(grupo);

  const soltos = Object.entries(BICHINHOS).map(([nome, b], k) => { const malha = criaBichinho(b, comum, k); grupo.add(malha); return [nome, malha]; });

  // bruma: dois panos rentes ao chão, que correm com o vento; perto do herói é mais rala
  const corre = { value: new THREE.Vector2() }, bruma = { value: 0 }, corBruma = { value: new THREE.Color() };
  const panos = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
    ...MISTURA,
    uniforms: { ...comum, textura: { value: textura }, corre, bruma, cor: corBruma },
    vertexShader: 'uniform vec3 centro; varying vec3 vP; void main() { vP = position; vP.xz += centro.xz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `uniform sampler2D textura; uniform vec2 corre; uniform vec3 centro, cor; uniform float bruma; varying vec3 vP;
      void main() {
        float a = texture2D(textura, (vP.xz - corre + vP.y * 9.0) * 0.032).r * 0.62 + texture2D(textura, (vP.xz - corre * 1.7) * 0.079 + 0.4).r * 0.38, d = distance(vP.xz, centro.xz);
        a = smoothstep(0.42, 0.78, a) * bruma * (0.35 + 0.65 * smoothstep(2.0, 9.0, d)) * (1.0 - smoothstep(24.0, 32.0, d));
        gl_FragColor = vec4(cor * a, a);
      }`,
  }));
  {
    const pos = [], indice = [];
    [0.3, 0.85].forEach((y, k) => { for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) pos.push(x * 32, y, z * 32); indice.push(...[0, 1, 2, 0, 2, 3].map((i) => i + k * 4)); });
    panos.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    panos.geometry.setIndex(indice);
  }
  panos.renderOrder = -2;

  // raios de sol: faixas de luz na direção do sol, presas ao chão
  const raios = { value: 0 }, dirSol = { value: new THREE.Vector3(0, 1, 0) }, corSol = { value: new THREE.Color() };
  const feixes = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.ShaderMaterial({
    ...MISTURA,
    side: THREE.DoubleSide,
    uniforms: { ...comum, raios, dirSol, cor: corSol },
    vertexShader: `attribute vec3 semente; uniform vec3 centro, dirSol; uniform float tempo; varying vec2 vQ; varying float vForca;
      void main() {
        vec2 p = mod(semente.xy * 40.0 - centro.xz + 20.0, 40.0) - 20.0, beira = smoothstep(vec2(20.0), vec2(14.0), abs(p));
        vForca = beira.x * beira.y * (0.75 + 0.25 * sin(tempo * 0.35 + semente.z * 40.0)) * smoothstep(1.5, 5.0, length(p));
        vQ = position.xy;
        vec3 pe = vec3(centro.x + p.x, 0.0, centro.z + p.y), lado = normalize(cross(dirSol, cameraPosition - pe));
        gl_Position = projectionMatrix * viewMatrix * vec4(pe + dirSol * position.y * 13.0 + lado * position.x * (0.5 + 1.1 * semente.z), 1.0);
      }`,
    fragmentShader: `uniform vec3 cor; uniform float raios; varying vec2 vQ; varying float vForca;
      void main() { float l = 1.0 - vQ.x * vQ.x; gl_FragColor = vec4(cor * (raios * vForca * l * l * smoothstep(0.0, 0.12, vQ.y) * (1.0 - vQ.y)), 0.0); }`,
  }));
  {
    const quadro = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), sorte = (i) => { const v = Math.sin(i * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
    feixes.geometry.index = quadro.index;
    feixes.geometry.setAttribute('position', quadro.attributes.position);
    feixes.geometry.setAttribute('semente', new THREE.InstancedBufferAttribute(Float32Array.from({ length: RAIOS * 3 }, (_, i) => sorte(i)), 3));
    feixes.geometry.instanceCount = RAIOS;
  }

  // a tela toda: escuro nas bordas e, de manhã, um clarão do lado do sol. Vem antes de círculo, barras e avisos, que não escurecem
  const borda = { value: 0 }, clarao = { value: new THREE.Color() };
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
    uniforms: { borda, clarao },
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float borda; uniform vec3 clarao; varying vec2 vQ;
      void main() { float s = clamp(0.5 + (vQ.y * 0.55 - vQ.x * 0.45) * 0.5, 0.0, 1.0); gl_FragColor = vec4(clarao * s * s, 1.0 - borda * smoothstep(0.55, 1.4, length(vQ))); }`,
  }));
  tela.renderOrder = -1;
  for (const m of [panos, feixes, tela]) m.frustumCulled = false;
  grupo.add(panos, feixes, tela);

  // manchas de sol no chão, como a luz que passa pelas copas
  const manchas = { value: 0 };
  chao.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { manchas, ruidoSol: { value: textura }, metade: { value: new THREE.Vector2(metade[0], metade[1]) } });
    s.fragmentShader = `uniform float manchas; uniform sampler2D ruidoSol; uniform vec2 metade;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 noChao = vMapUv * metade * 2.0;
      float sol1 = smoothstep(0.44, 0.6, texture2D(ruidoSol, noChao * 0.05).r * 0.7 + texture2D(ruidoSol, noChao * 0.17).r * 0.3);
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.7, 0.78, 0.78), vec3(1.22, 1.16, 1.0), sol1), manchas);`);
  };

  const parado = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    grupo,
    nevoa,
    parado: () => parado.matches,
    // a: os números do lugar; foco: onde a câmera olha; vento: [x, z] em m/s; sol: direção
    passo(dt, a, foco, vento, sol) {
      const anda = parado.matches ? 0 : dt;
      comum.centro.value.copy(foco);
      comum.tempo.value += anda;
      corre.value.x += vento[0] * anda;
      corre.value.y += vento[1] * anda;
      nevoa.color.fromArray(a.nevoa);
      nevoa.near = a.longe[0];
      nevoa.far = a.baixa[0];
      bruma.value = a.bruma[0];
      corBruma.value.copy(nevoa.color).multiplyScalar(1.7).convertLinearToSRGB();
      raios.value = a.raios[0];
      dirSol.value.copy(sol).normalize();
      corSol.value.fromArray(a.sol);
      borda.value = a.borda[0];
      clarao.value.fromArray(a.clarao);
      manchas.value = a.manchas[0];
      panos.visible = bruma.value > 0.01;
      feixes.visible = raios.value > 0.005;
      for (const [nome, malha] of soltos) { malha.material.uniforms.quanto.value = a[nome][0]; malha.visible = a[nome][0] > 0.01; }
    },
    apaga() { manchas.value = 0; },
  };
}
