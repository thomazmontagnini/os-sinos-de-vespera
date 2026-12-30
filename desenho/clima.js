// O clima na tela (spec 20): luz, céu e a luz que o herói leva; o ar do lugar está em ar.js. Quem diz a mistura é regras/clima.js; os números estão em config.js.
import * as THREE from 'three';
import { CLIMAS, climaEm, passoClima } from '../regras/clima.js';
import { criaAr } from './ar.js';
import { criaLampioes } from './lampioes.js';

// só segura o que passa do branco; o escuro e as cores ficam como estão
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; vec3 alem = max( color - 0.55, 0.0 ); return min( color, 0.55 ) + 0.45 * alem / ( alem + 0.45 ); }');

const CORES = ['sol', 'ceu', 'chao', 'fundo', 'nevoa', 'clarao'];

export function criaClima({ cena, renderer, luz, mapa, chao, lampioes, cfg }) {
  const { lugares, ligado, troca } = cfg.clima, { ambiente, sol, posSol, escuro, ceuPerto } = luz;
  const g = (cfg.camera.giro * Math.PI) / 180, realce = { value: 0 };
  const climas = CLIMAS.map((nome) => Object.fromEntries(Object.entries(lugares[nome]).map(([k, v]) => [k, CORES.includes(k) ? new THREE.Color(v).toArray() : [v].flat()])));
  const agora = Object.fromEntries(Object.entries(climas[0]).map(([k, v]) => [k, v.map(() => 0)]));

  // sem sombra; alta e do lado da câmera, para mostrar a frente do herói e de quem está em volta
  const doHeroi = new THREE.PointLight(0xffdcae, 0, 11, 1.2);
  cena.add(doHeroi);
  const ar = criaAr({ cena, chao, metade: [mapa.metadeX, mapa.metadeZ] }), luzes = criaLampioes({ cena, lista: lampioes }), porta = CLIMAS.indexOf('cripta');

  const antes = { ceu: ambiente.color.clone(), chao: ambiente.groundColor.clone(), ambiente: ambiente.intensity, sol: sol.color.clone(), forca: sol.intensity, de: posSol.clone(), maciez: sol.shadow.radius, escuro: escuro.clone(), ceuPerto: ceuPerto.clone() };
  let pesos = null, valendo = null;
  // liga e desliga de uma vez; acender ou apagar luz recompila os materiais, por isso só aqui
  function vale(sim) {
    if (valendo === sim) return;
    valendo = sim;
    doHeroi.visible = ar.grupo.visible = sim;
    luzes.mostra(sim);
    cena.fog = sim ? ar.nevoa : null;
    renderer.toneMapping = sim ? THREE.CustomToneMapping : THREE.NoToneMapping;
    if (sim) return;
    ambiente.color.copy(antes.ceu);
    ambiente.groundColor.copy(antes.chao);
    ambiente.intensity = antes.ambiente;
    sol.color.copy(antes.sol);
    sol.intensity = antes.forca;
    sol.shadow.radius = antes.maciez;
    posSol.copy(antes.de);
    escuro.copy(antes.escuro);
    ceuPerto.copy(antes.ceuPerto);
    renderer.toneMappingExposure = 1;
    realce.value = 0;
    ar.apaga();
  }

  return {
    realce,
    get pesos() { return pesos; },
    // x, z: onde o herói está desenhado; foco: onde a câmera olha; semClima: a luz de antes
    passo(dt, x, z, foco, semClima) {
      const alvo = ligado && !semClima ? climaEm(mapa, cfg.clima, x, z) : null;
      vale(alvo !== null);
      if (!alvo) return;
      pesos = passoClima(pesos, alvo, dt, troca);
      for (const [k, v] of Object.entries(agora)) for (let c = 0; c < v.length; c++) v[c] = pesos.reduce((s, p, i) => s + p * climas[i][k][c], 0);
      ambiente.color.fromArray(agora.ceu);
      ambiente.groundColor.fromArray(agora.chao);
      ambiente.intensity = agora.ambiente[0];
      sol.color.fromArray(agora.sol);
      sol.intensity = agora.forca[0];
      sol.shadow.radius = agora.maciez[0];
      posSol.fromArray(agora.de).setLength(30);
      escuro.fromArray(agora.fundo).multiplyScalar(0.25);
      ceuPerto.fromArray(agora.fundo);
      renderer.toneMappingExposure = agora.exposicao[0];
      realce.value = agora.realce[0];
      doHeroi.intensity = agora.heroi[0];
      doHeroi.position.set(x + Math.sin(g) * 1.6, 4.3, z + Math.cos(g) * 1.6);
      luzes.passo(dt, ar.parado() ? 0 : dt, x, z, agora.lampiao[0]);
      // a bruma anda devagar com o vento; perto da cripta, corre para a porta
      const dx = (mapa.escada.x - x) || 1, dz = (mapa.escada.z - z) || 1, d = Math.hypot(dx, dz), corre = pesos[porta];
      ar.passo(dt, agora, foco, [0.35 * (1 - corre) + 1.5 * corre * dx / d, 0.2 * (1 - corre) + 1.5 * corre * dz / d], posSol);
    },
  };
}
