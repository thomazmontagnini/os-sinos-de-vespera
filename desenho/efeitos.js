// Efeitos das skills em blocos (spec 16): anéis no chão, a volta do corpo, a casca do Bastião e o bloco do atordoado.
import * as THREE from 'three';
import { melhoria } from '../regras/efeitos.js';
import { raioDa } from '../regras/skills.js';

const ANEIS = { giro: { cor: 0x6ceeff, dura: 0.46 }, abalo: { cor: 0xffc84a, dura: 0.53 } };
const CORTE = 0xff5a3c;                  // o Giro com a Limalha viva
const VOLTA = 0.32;                      // segundos da volta do corpo no Giro

export function criaEfeitos({ grupo, mundo }) {
  const { heroi } = mundo, plano = (extra) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, ...extra });

  const aneis = Object.fromEntries(Object.entries(ANEIS).map(([nome, { cor, dura }]) => {
    // um aro no chão, o mesmo aro fraco por cima do que o cobre (como o círculo da caça) e um disco por dentro; crescem até o alcance
    const chao = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, malha = new THREE.Group();
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72), plano({ color: cor, ...chao })), porCima = new THREE.Mesh(aro.geometry, plano({ color: cor, depthTest: false }));
    const disco = new THREE.Mesh(new THREE.CircleGeometry(0.9, 72), plano({ color: cor, ...chao }));
    malha.add(disco, aro, porCima);
    malha.rotation.x = -Math.PI / 2;
    malha.visible = false;
    porCima.renderOrder = 3;
    grupo.add(malha);
    return [nome, { malha, aro, porCima, disco, cor, dura, raio: 1, t: dura }];
  }));

  const casca = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), plano({ color: 0xffa53a, side: THREE.FrontSide }));
  casca.scale.set(0.85, 1.15, 0.85);
  casca.visible = false;
  casca.renderOrder = 4;
  grupo.add(casca);

  // a barreira (spec 19): casca azul-clara, mais justa que a do Bastião
  const barreira = new THREE.Mesh(casca.geometry, plano({ color: 0x9fd4ff, side: THREE.FrontSide }));
  barreira.scale.set(0.74, 1.06, 0.74);
  barreira.visible = false;
  barreira.renderOrder = 4;
  grupo.add(barreira);

  const cubo = new THREE.BoxGeometry(0.26, 0.26, 0.26), amarelo = new THREE.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false, fog: false });
  const tontos = mundo.lobos.map(() => {
    const m = new THREE.Mesh(cubo, amarelo);
    m.visible = false;
    grupo.add(m);
    return m;
  });
  let girando = VOLTA, relogio = 0;

  return {
    usou(nome) {
      if (nome === 'giro') girando = 0;
      if (!aneis[nome]) return;
      const a = aneis[nome], vermelho = nome === 'giro' && melhoria(mundo, 'limalha');
      Object.assign(a, { t: 0, raio: raioDa(mundo, nome) });
      a.malha.position.set(heroi.x, 0.07, heroi.z);
      // o disco de dentro avermelha; a borda fica na cor da skill
      a.disco.material.color.set(vermelho ? CORTE : a.cor);
    },
    // quanto somar ao rumo do corpo neste quadro
    volta: () => (girando < VOLTA ? Math.PI * 2 * (girando / VOLTA) : 0),
    // x, z: onde o herói está desenhado; onde(i): [x, y, z] em cima da cabeça do bicho
    desenha(dt, x, z, onde) {
      relogio += dt;
      girando = Math.min(VOLTA, girando + dt);
      for (const a of Object.values(aneis)) {
        a.t = Math.min(a.dura, a.t + dt);
        const p = a.t / a.dura, abriu = 1 - (1 - p) ** 3;
        a.malha.visible = p < 1;
        a.malha.scale.setScalar(Math.max(0.01, a.raio * abriu));
        a.aro.material.opacity = 0.95 * (1 - p * p);
        a.porCima.material.opacity = 0.3 * (1 - p * p);
        a.disco.material.opacity = 0.28 * (1 - p);
      }
      casca.visible = heroi.bastiao > 0 && !heroi.morto;
      casca.position.set(x, 1.0, z);
      // nos últimos instantes some, para avisar que vai acabar
      casca.material.opacity = (0.3 + 0.05 * Math.sin(relogio * 6)) * Math.min(1, heroi.bastiao / 0.5);
      const { vale, resta } = heroi.efeitos.barreira;
      barreira.visible = vale > 0 && !heroi.morto;
      barreira.position.set(x, 1.0, z);
      barreira.material.opacity = 0.34 * Math.min(1, resta / 0.4);
      mundo.lobos.forEach((l, i) => {
        const m = tontos[i];
        m.visible = !l.morto && l.atordoado > 0;
        if (!m.visible) return;
        m.position.set(...onde(i));
        m.rotation.set(0.6, relogio * 5, 0);
      });
    },
    limpa() {
      girando = VOLTA;
      for (const a of Object.values(aneis)) { a.t = a.dura; a.malha.visible = false; }
    },
  };
}
