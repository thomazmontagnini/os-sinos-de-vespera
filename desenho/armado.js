// O herói com armas: espada e escudo presos aos ossos e as animações em duas camadas (pernas | tronco e braços).
// As pernas vêm sempre das animações originais do corpo; o golpe só as assume com o herói parado.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const PERNA = /Hips|UpLeg|Leg|Foot|Toe/;
const parte = (clipe, pernas) => new THREE.AnimationClip(clipe.name, clipe.duration, clipe.tracks.filter((t) => PERNA.test(t.name) === pernas));

export async function carregaArmas(cfg) {
  const carregador = new GLTFLoader();
  const [golpes, ...pecas] = await Promise.all([cfg.golpes, cfg.espada.url, cfg.escudo.url].map((url) => carregador.loadAsync(url)));
  const malhas = pecas.map(({ scene }) => {
    let malha = null;
    scene.traverse((o) => { if (o.isMesh) malha = o; });
    malha.castShadow = malha.receiveShadow = true;
    malha.material.metalness = 0.4;     // multiplica o mapa; sem mapa de ambiente, metal cheio fica preto
    return malha;
  });
  const clipes = Object.fromEntries(golpes.animations.map((c) => [c.name, c]));
  return { cfg, malhas, clipes };
}

// base: clipes do corpo (parado, andar, correr); estados: os nomes deles
export function criaArmado({ objeto, mixer, armas, base, estados, ajuste, duracao }) {
  const pecas = [armas.cfg.espada, armas.cfg.escudo].map(({ osso, pos, giro }, i) => {
    const peca = armas.malhas[i].clone();
    peca.position.fromArray(pos);
    peca.quaternion.fromArray(giro);
    objeto.getObjectByName(osso).add(peca);
    return peca;
  });

  const liga = (clipe) => {
    const a = mixer.clipAction(clipe).play();
    a.setEffectiveWeight(0);
    return a;
  };
  const andam = {};
  for (const nome of estados) andam[nome] = { pernas: liga(parte(base(nome), true)), tronco: liga(armas.clipes[`${nome}-armado`]) };
  // tempo destes é posto à mão
  const gesto = {};
  for (const nome of ['golpe1', 'golpe2', 'recolhe1', 'recolhe2', 'caido']) {
    const c = armas.clipes[nome], solto = armas.clipes[`${nome}-andando`], pernas = parte(c, true);
    gesto[nome] = { fim: c.duration, peso: 0, pernas: pernas.tracks.length ? liga(pernas) : null, tronco: liga(parte(c, false)), solto: solto ? liga(solto) : null };
    for (const a of [gesto[nome].pernas, gesto[nome].tronco, gesto[nome].solto]) if (a) a.timeScale = 0;
  }

  let atual = null, tempo = 0, trava = 0, atraso = 0, firme = 1, ritmo = 1;
  // tempo, trava e atraso contam no tempo do clipe; ritmo: quanto a Agilidade acelera o golpe e a recolhida
  const comeca = (nome) => { atual = nome; tempo = trava = atraso = 0; };
  const perto = (rapidez, dt) => 1 - Math.exp(-dt * rapidez);

  return {
    pecas,
    espada: pecas[0],
    materiais: pecas.map((p) => (p.material = p.material.clone())),
    get gesto() { return atual; },
    get tempo() { return tempo; },
    bate(corte, rapidez = 1) { ritmo = rapidez; comeca(`golpe${corte}`); },
    // a regra diz que a lâmina passou: acerta o relógio do gesto e, se pegou, segura a lâmina um instante
    toca(acertou, contato) {
      if (!atual?.startsWith('golpe')) return;
      tempo = contato;
      trava = acertou ? ajuste.trava : 0;
    },
    larga() { atual = null; },
    recomeca() {
      atual = null; firme = 1;
      for (const g of Object.values(gesto)) g.peso = 0;
    },
    // peso: mistura de parado/andar/correr; ritmo: velocidade de cada passada
    anima(dt, estado, peso, passadas, morto) {
      const parado = estado === 'parado';
      firme += ((parado || morto ? 1 : 0) - firme) * perto(ajuste.troca, dt);
      if (morto && atual !== 'caido') { ritmo = 1; comeca('caido'); }
      if (atual) {
        const passou = dt * ritmo, preso = Math.min(trava, passou), sobra = passou - preso;
        trava -= preso; atraso += preso;
        const recupera = Math.min(atraso, sobra * 0.4);     // devolve o que a parada tirou, sem mudar o fim do golpe
        atraso -= recupera;
        tempo += sobra + recupera;
        if (atual.startsWith('recolhe') && !parado) atual = null;
        else if (tempo >= gesto[atual].fim && atual !== 'caido') {
          if (atual.startsWith('recolhe') || !parado) atual = null;
          else if (tempo >= duracao + ritmo / 30) comeca(atual.replace('golpe', 'recolhe'));   // espera o próximo golpe um instante
        }
      }
      let soma = 0;
      for (const nome in gesto) {
        const g = gesto[nome], alvo = nome === atual ? 1 : 0;
        g.peso += (alvo - g.peso) * perto(alvo || atual?.startsWith('golpe') ? ajuste.entra * ritmo : ajuste.sai, dt);
        if (nome === 'caido' && alvo) g.peso = Math.min(1, tempo / 0.3);
        if (g.peso < 0.002) g.peso = 0;
        soma += g.peso;
      }
      const norma = soma > 1 ? 1 / soma : 1;
      let pernas = 0, tronco = 0;
      for (const nome in gesto) {
        const g = gesto[nome], p = g.peso * norma;
        if (nome === atual) for (const a of [g.pernas, g.tronco, g.solto]) if (a) a.time = Math.min(tempo, g.fim);
        const naPerna = g.pernas ? p * firme : 0;
        g.pernas?.setEffectiveWeight(naPerna);
        g.tronco.setEffectiveWeight(g.solto ? p * firme : p);
        g.solto?.setEffectiveWeight(p * (1 - firme));
        pernas += naPerna; tronco += p;
      }
      for (const nome of estados) {
        const a = andam[nome];
        a.pernas.setEffectiveWeight(peso[nome] * (1 - pernas));
        a.tronco.setEffectiveWeight(peso[nome] * (1 - tronco));
        a.pernas.timeScale = a.tronco.timeScale = morto ? 0 : passadas[nome];
      }
      mixer.update(dt);
    },
  };
}
