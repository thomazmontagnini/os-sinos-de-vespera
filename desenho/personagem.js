// Carrega o GLB uma vez e cria cópias animadas. Cópias dividem geometria e textura; cada uma tem o seu mixer.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { criaCapa } from './capa.js';
import { criaArmado } from './armado.js';

const ESTADOS = ['parado', 'andar', 'correr'];

export async function carregaModelo(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  let triangulos = 0;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;            // a caixa da pose de descanso não acompanha a animação
    o.material.metalness = 0.3;         // sem mapa de ambiente, metal cheio fica preto
    o.material.side = THREE.FrontSide;
    triangulos += o.geometry.index.count / 3;
  });
  for (const nome of ESTADOS) {
    if (!gltf.animations.some((c) => c.name === nome)) throw new Error(`O modelo não tem a animação "${nome}"`);
  }
  const ossos = enxuga(gltf);
  return { gltf, triangulos, trilhas: ossos };
}

// Tira as trilhas que ficam paradas na pose de descanso em todas as animações (a capa, as escalas).
// O desenho é o mesmo e o processador faz bem menos conta por personagem.
function enxuga({ scene, animations }) {
  const mexem = new Set();
  let antes = 0;
  for (const clipe of animations) for (const trilha of clipe.tracks) {
    antes++;
    const ponto = trilha.name.lastIndexOf('.');
    const no = scene.getObjectByName(trilha.name.slice(0, ponto));
    const descanso = no?.[trilha.name.slice(ponto + 1)]?.toArray();
    if (!descanso || trilha.values.some((v, i) => Math.abs(v - descanso[i % descanso.length]) > 1e-4)) mexem.add(trilha.name);
  }
  for (const clipe of animations) clipe.tracks = clipe.tracks.filter((t) => mexem.has(t.name));
  return { antes, depois: animations.reduce((n, c) => n + c.tracks.length, 0) };
}

// heroi: { capa, armas, golpe, duracao }, só ele recebe tecido, espada, escudo e golpes.
// Sem isso (bonecos do teste) a capa fica presa na pose e tocam só as três animações do corpo.
export function criaPersonagem({ gltf }, passada, heroi) {
  const objeto = clone(gltf.scene), mixer = new THREE.AnimationMixer(objeto);
  objeto.rotation.order = 'YXZ';        // gira para o rumo e só então tomba
  // o herói tem material próprio (a textura continua a mesma): pisca e mostra o avesso da capa
  const proprios = [];
  if (heroi) objeto.traverse((o) => {
    if (!o.isMesh) return;
    proprios.push(o.material = o.material.clone());
    o.material.side = THREE.DoubleSide;
  });
  const tecido = heroi ? criaCapa(objeto, heroi.capa) : null;
  const acao = {}, peso = {}, ritmo = {}, clipe = (nome) => gltf.animations.find((c) => c.name === nome);
  for (const nome of ESTADOS) {
    peso[nome] = nome === 'parado' ? 1 : 0;
    ritmo[nome] = 1;
    if (heroi) continue;
    acao[nome] = mixer.clipAction(clipe(nome)).play();
    acao[nome].setEffectiveWeight(peso[nome]);
  }
  const armado = heroi ? criaArmado({ objeto, mixer, armas: heroi.armas, base: clipe, estados: ESTADOS, ajuste: heroi.golpe, duracao: heroi.duracao }) : null;
  if (armado) proprios.push(...armado.materiais);
  return {
    objeto,
    mixer,
    // velocidade = m/s da regra, para o pé não deslizar
    anima(dt, estado, velocidade, morto = false) {
      const f = 1 - Math.exp(-dt * 10);
      for (const nome of ESTADOS) {
        peso[nome] += ((nome === estado) - peso[nome]) * f;
        if (peso[nome] < 0.002) peso[nome] = 0;   // peso zero não é calculado
        acao[nome]?.setEffectiveWeight(peso[nome]);
      }
      if (estado !== 'parado') ritmo[estado] = velocidade / passada[estado];
      if (armado) { armado.anima(dt, estado, peso, ritmo, morto); return; }
      if (estado !== 'parado') acao[estado].setEffectiveTimeScale(ritmo[estado]);
      mixer.update(dt);
    },
    capa: tecido,
    armado,
    // pisca em vermelho (só o herói)
    pisca(sim) {
      for (const m of proprios) m.emissive.setHex(sim ? 0x902818 : 0x000000);
    },
    // libera só o que é desta cópia (a textura dos ossos e o material próprio)
    solta() {
      for (const m of proprios) m.dispose();
      objeto.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(objeto);
      objeto.traverse((o) => o.isSkinnedMesh && o.skeleton.dispose());
    },
  };
}
