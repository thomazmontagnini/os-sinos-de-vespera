// Capa em tecido: grade de partículas presa nos ombros, que move os ossos Capa_linha_coluna do GLB.
// Trazida da prévia da praça do sino (mesmos ajustes); o Guerreiro não tem ossos de saia.
import * as THREE from 'three';

const H = 1 / 120, VOLTAS = 7;

// null se o modelo não tiver os ossos
export function criaCapa(raiz, cfg) {
  raiz.updateMatrixWorld(true);
  const ossos = {};
  let malha = null;
  raiz.traverse((o) => {
    if (o.isBone) ossos[o.name.replace('mixamorig', '').replace(':', '')] = o;
    if (o.isSkinnedMesh) malha ??= o;
  });
  const celulas = Object.keys(ossos).map((k) => k.match(/^Capa_(\d+)_(\d+)$/)).filter(Boolean);
  if (!celulas.length) return null;
  const NL = Math.max(...celulas.map((m) => +m[1])) + 1, NC = Math.max(...celulas.map((m) => +m[2])) + 1, n = NL * NC;
  const esqueleto = malha.skeleton;
  const descanso = (o) => esqueleto.boneInverses[esqueleto.bones.indexOf(o)].clone().invert();

  // posições de descanso; a linha 0 (presa nos ombros) continua a linha 1 para cima
  const rep = new Float64Array(n * 3), osso = [], inicial = [], v = new THREE.Vector3();
  for (let i = NC; i < n; i++) {
    const o = ossos[`Capa_${(i / NC) | 0}_${i % NC}`];
    o.matrixAutoUpdate = false;
    osso[i] = o;
    inicial[i] = descanso(o);
    v.setFromMatrixPosition(inicial[i]).toArray(rep, i * 3);
  }
  for (let c = 0; c < NC; c++) for (let k = 0; k < 3; k++) {
    const a = rep[(NC + c) * 3 + k], b = rep[(2 * NC + c) * 3 + k];
    rep[c * 3 + k] = a + (a - b) * (k === 1 ? 1 : 0.75);
  }
  const p = rep.slice(), a = rep.slice(), ult = rep.slice(), des = new Float64Array(n * 3);

  const fios = [];
  const liga = (i, j, forca) => fios.push([i, j, Math.hypot(rep[i * 3] - rep[j * 3], rep[i * 3 + 1] - rep[j * 3 + 1], rep[i * 3 + 2] - rep[j * 3 + 2]), forca]);
  for (let r = 0; r < NL; r++) for (let c = 0; c < NC; c++) {
    const i = r * NC + c;
    if (r + 1 < NL) liga(i, i + NC, 1);
    if (c + 1 < NC) liga(i, i + 1, 0.9);
    if (r + 1 < NL && c + 1 < NC) { liga(i, i + NC + 1, 0.35); liga(i + 1, i + NC, 0.35); }
    if (r + 2 < NL) liga(i, i + 2 * NC, 0.1);
    if (c + 2 < NC) liga(i, i + 2, 0.12);
  }

  // corpo: cápsulas medidas na própria malha (os vértices que cada osso manda)
  const g = malha.geometry, pos = g.attributes.position, indice = g.attributes.skinIndex, peso = g.attributes.skinWeight;
  const nomes = esqueleto.bones.map((b) => b.name.replace('mixamorig', '').replace(':', '')), grupo = {};
  let topo = 0;
  for (let q = 0; q < pos.count; q++) {
    topo = Math.max(topo, pos.getY(q));
    let m = 0;
    for (let e = 1; e < 4; e++) if (peso.getComponent(q, e) > peso.getComponent(q, m)) m = e;
    if (peso.getComponent(q, m) > 0.6) (grupo[nomes[indice.getComponent(q, m)]] ??= []).push(new THREE.Vector3().fromBufferAttribute(pos, q));
  }
  const folga = cfg.folga * topo;
  const lugar = (nome) => new THREE.Vector3().setFromMatrixPosition(descanso(ossos[nome]));
  const percentil = (lista, f) => {
    const s = [...lista].sort((x, y) => x - y);
    return s[Math.max(0, Math.min(s.length - 1, Math.round(f * (s.length - 1))))];
  };
  const capsulas = [];
  const capsula = (nome, A, B, raio) => {
    const local = descanso(ossos[nome]).invert();
    capsulas.push({
      osso: ossos[nome], A: A.clone().applyMatrix4(local), B: B.clone().applyMatrix4(local), raio,
      a0: new THREE.Vector3(), b0: new THREE.Vector3(), a1: new THREE.Vector3(), b1: new THREE.Vector3(),
    });
  };
  const raioDe = (vs, A, B, f) => {
    const linha = new THREE.Line3(A, B);
    return percentil(vs.map((q) => linha.closestPointToPoint(q, true, v).distanceTo(q)), f);
  };
  const deitada = (nome, vs) => {       // tronco: cápsula de lado a lado
    if (!vs || vs.length < 12) return;
    const eixo = (k) => vs.map((q) => q[k]);
    const z0 = percentil(eixo('z'), 0.04), z1 = percentil(eixo('z'), 0.9), x0 = percentil(eixo('x'), 0.04), x1 = percentil(eixo('x'), 0.96);
    const y = percentil(eixo('y'), 0.5), r = Math.min((z1 - z0) / 2, (x1 - x0) / 2);
    capsula(nome, new THREE.Vector3(x0 + r, y, z0 + r), new THREE.Vector3(x1 - r, y, z0 + r), r);
  };
  const quadril = grupo.Hips ?? [], meio = percentil(quadril.map((q) => q.y).concat(0), 0.5);
  deitada('Hips', quadril.filter((q) => q.y >= meio));
  deitada('Hips', quadril.filter((q) => q.y < meio));
  deitada('Spine', grupo.Spine);
  deitada('Spine1', grupo.Spine1);
  for (const s of ['Left', 'Right']) {
    for (const [de, ate, f] of [['UpLeg', 'Leg', 0.7], ['Leg', 'Foot', 0.7], ['Arm', 'ForeArm', 0.88], ['ForeArm', 'Hand', 0.88]]) {
      if (!grupo[s + de]) continue;
      const A = lugar(s + de), B = lugar(s + ate);
      capsula(s + de, A, B, raioDe(grupo[s + de], A, B, f));
    }
    const pe = (grupo[s + 'Foot'] ?? []).concat(grupo[s + 'ToeBase'] ?? []);
    if (pe.length) {
      const xs = pe.map((q) => q.x), zs = pe.map((q) => q.z);
      const x = percentil(xs, 0.5), w = (percentil(xs, 0.95) - percentil(xs, 0.05)) / 2;
      capsula(s + 'Foot', new THREE.Vector3(x, w, percentil(zs, 0.02) + w), new THREE.Vector3(x, w, percentil(zs, 0.98) - w), w);
    }
    const mao = grupo[s + 'Hand'];
    if (mao) {
      const A = lugar(s + 'Hand');
      const B = mao.reduce((soma, q) => soma.add(q), new THREE.Vector3()).divideScalar(mao.length).sub(A).multiplyScalar(1.5).add(A);
      capsula(s + 'Hand', A, B, raioDe(mao, A, B, 0.7));
    }
  }

  // referencial de um nó a partir dos vizinhos
  function referencial(q, i, m) {
    const r = (i / NC) | 0, c = i % NC, u = Math.max(0, r - 1) * NC + c, d = Math.min(NL - 1, r + 1) * NC + c;
    const e = r * NC + Math.max(0, c - 1), f = r * NC + Math.min(NC - 1, c + 1);
    let yx = q[u * 3] - q[d * 3], yy = q[u * 3 + 1] - q[d * 3 + 1], yz = q[u * 3 + 2] - q[d * 3 + 2];
    let xx = q[f * 3] - q[e * 3], xy = q[f * 3 + 1] - q[e * 3 + 1], xz = q[f * 3 + 2] - q[e * 3 + 2];
    let l = 1 / (Math.hypot(yx, yy, yz) || 1);
    yx *= l; yy *= l; yz *= l;
    let zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx;
    l = 1 / (Math.hypot(zx, zy, zz) || 1);
    zx *= l; zy *= l; zz *= l;
    xx = yy * zz - yz * zy; xy = yz * zx - yx * zz; xz = yx * zy - yy * zx;
    return m.set(xx, yx, zx, q[i * 3], xy, yy, zy, q[i * 3 + 1], xz, yz, zz, q[i * 3 + 2], 0, 0, 0, 1);
  }
  const correcao = [];
  for (let i = NC; i < n; i++) correcao[i] = referencial(rep, i, new THREE.Matrix4()).invert().multiply(inicial[i]);

  const ombros = ossos.Spine2, ombrosDescanso = descanso(ombros), ombrosInverso = ombrosDescanso.clone().invert();
  const pino0 = new Float64Array(NC * 3), pino1 = new Float64Array(NC * 3);
  const E = new THREE.Matrix4(), S = new THREE.Matrix4(), forma = new THREE.Matrix4(), volta = new THREE.Matrix4(), pai = new THREE.Matrix4(), m = new THREE.Matrix4();
  const giro = new THREE.Quaternion(), tronco = new THREE.Quaternion(), peito = new THREE.Vector3(), alvo = new THREE.Vector3();
  const velAntes = new THREE.Vector3(), acel = new THREE.Vector3();
  let acumulado = 0, tempo = 0, deitado = false;

  // um passo de 1/120 s; f: fração do quadro, para o corpo não saltar dentro dele
  function passo(f, vel, fx, fz) {
    tempo += H;
    const e = forma.elements, sp = Math.hypot(vel.x, vel.z), queda = 9.8 * cfg.peso * H * H;
    for (let i = 0; i < NC * 3; i++) { a[i] = p[i]; p[i] = pino0[i] + (pino1[i] - pino0[i]) * f; }
    for (let r = 1; r < NL; r++) for (let c = 0; c < NC; c++) {
      const k = (r * NC + c) * 3, w = r / (NL - 1);
      const vx = (p[k] - a[k]) / H, vy = (p[k + 1] - a[k + 1]) / H, vz = (p[k + 2] - a[k + 2]) / H;
      // normal do pano
      const u = k - NC * 3, d = r + 1 < NL ? k + NC * 3 : k, l = c ? k - 3 : k, q = c + 1 < NC ? k + 3 : k;
      const ax = p[d] - p[u], ay = p[d + 1] - p[u + 1], az = p[d + 2] - p[u + 2], bx = p[q] - p[l], by = p[q + 1] - p[l + 1], bz = p[q + 2] - p[l + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const nl = 1 / (Math.hypot(nx, ny, nz) || 1);
      nx *= nl; ny *= nl; nz *= nl;
      // vento relativo: o personagem avança, o ar fica
      const rx = vx + vel.x, ry = vy, rz = vz + vel.z, mr = Math.hypot(rx, ry, rz), pn = rx * nx + ry * ny + rz * nz;
      const kd = (0.35 + 0.1 * mr) * cfg.vento, kn = (0.55 + 0.52 * mr) * cfg.vento;
      // rajada que desce dos ombros para a barra; mais forte correndo; cantos fora de fase
      const canto = Math.abs(c / (NC - 1) - 0.5) * 2;
      const onda = (Math.sin(tempo * (5 + sp * 2.1) - r * 1.05 + c * 0.55) + 0.6 * Math.sin(tempo * (3.1 + sp * 1.3) - r * 0.7 - c * 0.9 + 1.7))
        * (0.12 + 0.95 * sp + 0.1 * sp * sp) * w * (0.7 + 0.6 * canto) * (deitado ? 0 : cfg.onda);
      let forcaX = -kd * rx - kn * pn * nx + onda * nx - acel.x * 0.55;
      const forcaY = -kd * ry - kn * pn * ny + onda * ny;
      let forcaZ = -kd * rz - kn * pn * nz + onda * nz - acel.z * 0.55;
      // tira boa parte do empurrão de lado
      const lado = forcaX * fz - forcaZ * fx, corte = 0.75 * Math.min(1, sp);
      forcaX -= lado * fz * corte; forcaZ += lado * fx * corte;
      const X = p[k], Y = p[k + 1], Z = p[k + 2];
      const solto = deitado ? 0.9 : 0.992;        // no chão, assenta logo
      let x = X + (X - a[k]) * solto + forcaX * H * H, y = Y + (Y - a[k + 1]) * solto + forcaY * H * H - queda, z = Z + (Z - a[k + 2]) * solto + forcaZ * H * H;
      // memória de forma: leve, mais forte em cima; segura o "U" da capa
      const s = deitado ? 0 : Math.min(0.5, (0.012 * (1 - w) * (1 - w) + 0.0011) * cfg.forma), R0 = rep[k], R1 = rep[k + 1], R2 = rep[k + 2];
      x += (e[0] * R0 + e[4] * R1 + e[8] * R2 + e[12] - x) * s;
      y += (e[1] * R0 + e[5] * R1 + e[9] * R2 + e[13] - y) * s * 0.5;
      z += (e[2] * R0 + e[6] * R1 + e[10] * R2 + e[14] - z) * s;
      a[k] = X; a[k + 1] = Y; a[k + 2] = Z; p[k] = x; p[k + 1] = y; p[k + 2] = z;
    }
    for (let it = 0; it < VOLTAS; it++) {
      for (const [i, j, d, forca] of fios) {
        if (i < NC && j < NC) continue;
        const I = i * 3, J = j * 3, x = p[J] - p[I], y = p[J + 1] - p[I + 1], z = p[J + 2] - p[I + 2], L = Math.hypot(x, y, z) || 1e-6;
        const q = ((L - d) / L) * forca, wi = i < NC ? 0 : j < NC ? 1 : 0.5, wj = j < NC ? 0 : i < NC ? 1 : 0.5;
        p[I] += x * q * wi; p[I + 1] += y * q * wi; p[I + 2] += z * q * wi;
        p[J] -= x * q * wj; p[J + 1] -= y * q * wj; p[J + 2] -= z * q * wj;
      }
      if (it % 2 === 0 || it === VOLTAS - 1) colide(f, fx, fz);
    }
    // o pano não estica: limite de 6% em cada fio vertical e horizontal
    for (let volta2 = 0; volta2 < 2; volta2++) {
      for (const [i, j, d, forca] of fios) {
        if (forca < 0.8 || j < NC) continue;
        const I = i * 3, J = j * 3, x = p[J] - p[I], y = p[J + 1] - p[I + 1], z = p[J + 2] - p[I + 2], L = Math.hypot(x, y, z);
        if (L < d * 1.06) continue;
        const k = (L - d * 1.06) / L, wj = j - i === NC || i < NC ? 1 : 0.5, wi = 1 - wj;
        p[J] -= x * k * wj; p[J + 1] -= y * k * wj; p[J + 2] -= z * k * wj;
        p[I] += x * k * wi; p[I + 1] += y * k * wi; p[I + 2] += z * k * wi;
        if (wj === 1) { a[J] -= x * k * 0.8; a[J + 1] -= y * k * 0.8; a[J + 2] -= z * k * 0.8; }
      }
      if (!volta2) colide(f, fx, fz);
    }
  }

  function colide(f, fx, fz) {
    // com o corpo tombado as cápsulas jogariam o pano por cima dele: deitado, só o chão segura
    for (const c of deitado ? [] : capsulas) {
      const ax = c.a0.x + (c.a1.x - c.a0.x) * f, ay = c.a0.y + (c.a1.y - c.a0.y) * f, az = c.a0.z + (c.a1.z - c.a0.z) * f;
      const bx = c.b0.x + (c.b1.x - c.b0.x) * f - ax, by = c.b0.y + (c.b1.y - c.b0.y) * f - ay, bz = c.b0.z + (c.b1.z - c.b0.z) * f - az;
      const bb = bx * bx + by * by + bz * bz, R = c.raio + folga;
      for (let j = NC * 3; j < n * 3; j += 3) {
        let x = p[j] - ax, y = p[j + 1] - ay, z = p[j + 2] - az;
        const t = Math.max(0, Math.min(1, (x * bx + y * by + z * bz) / bb));
        x -= bx * t; y -= by * t; z -= bz * t;
        const d2 = x * x + y * y + z * z;
        if (d2 >= R * R) continue;
        let d = Math.sqrt(d2) || 1e-6;
        const frente = (x * fx + z * fz) / d;
        // nunca empurra a capa para a frente do corpo: vira a saída para trás
        if (frente > -0.15) { x -= fx * (frente + 0.35) * d; z -= fz * (frente + 0.35) * d; d = Math.hypot(x, y, z) || 1e-6; }
        const q = (R - Math.sqrt(d2)) / d;
        p[j] += x * q; p[j + 1] += y * q; p[j + 2] += z * q;
        for (let k = j; k < j + 3; k++) a[k] += (p[k] - a[k]) * 0.12;
      }
    }
    for (let j = NC * 3 + 1; j < n * 3; j += 3) if (p[j] < 0.03) p[j] = 0.03;     // chão
  }

  const capa = {
    novo: true,     // true: recomeça o pano no lugar (o personagem saltou)
    // depois da animação e de posicionar o personagem; vel: velocidade dele no mundo
    atualiza(dt, vel) {
      raiz.updateMatrixWorld(true);
      // o pano é simulado no mundo, sem o deslocamento do personagem no chão
      E.makeTranslation(-raiz.position.x, 0, -raiz.position.z);
      S.multiplyMatrices(E, ombros.matrixWorld).multiply(ombrosInverso);
      pino0.set(pino1);
      for (let c = 0; c < NC; c++) v.fromArray(rep, c * 3).applyMatrix4(S).toArray(pino1, c * 3);
      for (const c of capsulas) {
        c.a0.copy(c.a1); c.b0.copy(c.b1);
        c.a1.copy(c.A).applyMatrix4(c.osso.matrixWorld).applyMatrix4(E);
        c.b1.copy(c.B).applyMatrix4(c.osso.matrixWorld).applyMatrix4(E);
      }
      // forma de repouso: acompanha o corpo, mas só 25% do giro do tronco (o pano não vira leme)
      giro.setFromAxisAngle(alvo.set(0, 1, 0), raiz.rotation.y).slerp(tronco.setFromRotationMatrix(S), 0.25);
      peito.setFromMatrixPosition(ombrosDescanso);
      alvo.copy(peito).applyMatrix4(S);
      forma.makeRotationFromQuaternion(giro).setPosition(alvo.sub(peito.applyQuaternion(giro)));
      // frente do personagem; tombando, deixa de valer
      const emPe = Math.max(0, Math.cos(raiz.rotation.x));
      deitado = emPe < 0.95;
      const fx = Math.sin(raiz.rotation.y) * emPe, fz = Math.cos(raiz.rotation.y) * emPe;
      if (capa.novo) {
        capa.novo = false;
        acumulado = 0;
        pino0.set(pino1);
        for (const c of capsulas) { c.a0.copy(c.a1); c.b0.copy(c.b1); }
        for (let i = 0; i < n; i++) v.fromArray(rep, i * 3).applyMatrix4(S).toArray(p, i * 3);
        a.set(p); ult.set(p); velAntes.copy(vel); acel.set(0, 0, 0);
      }
      acumulado = Math.min(acumulado + dt, 0.1);
      const passos = Math.floor(acumulado / H + 1e-6);
      if (dt > 0) {
        acel.copy(vel).sub(velAntes).divideScalar(Math.max(dt, H)).clampLength(0, 14);
        velAntes.copy(vel);
      }
      for (let s = 1; s <= passos; s++) { ult.set(p); passo(s / passos, vel, fx, fz); }
      acumulado -= passos * H;
      // mistura os dois últimos passos: nada treme quando o FPS não casa com 120
      const al = Math.min(1, acumulado / H);
      for (let i = 0; i < n * 3; i++) des[i] = ult[i] + (p[i] - ult[i]) * al;
      des.set(pino1, 0);
      pai.copy(ombros.matrixWorld).invert().multiply(volta.copy(E).invert());
      for (let i = NC; i < n; i++) {
        osso[i].matrix.multiplyMatrices(pai, referencial(des, i, m)).multiply(correcao[i]);
        osso[i].matrixWorldNeedsUpdate = true;
      }
      ombros.updateMatrixWorld(true);
    },
    // medidas para conferência: nós da malha do pano no mundo
    nos: () => Array.from({ length: n - NC }, (_, k) => {
      const j = (k + NC) * 3;
      return [p[j] + raiz.position.x, p[j + 1], p[j + 2] + raiz.position.z];
    }),
  };
  return capa;
}
