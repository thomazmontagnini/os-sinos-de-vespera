// Câmera no alto que segue o herói e nunca gira em volta dele. A inclinação só muda na vista de perto (spec 11).
import * as THREE from 'three';

export function criaCamera(cfg) {
  const camera = new THREE.PerspectiveCamera(cfg.campo, 1, 0.5, 200);
  const g = (cfg.giro * Math.PI) / 180, recuo = new THREE.Vector3();
  const foco = new THREE.Vector3(0, cfg.alvo, 0);
  let distancia = null, inclinacao = null;
  function inclina(graus) {
    if (graus === inclinacao) return;
    inclinacao = graus;
    const i = (graus * Math.PI) / 180;
    recuo.set(Math.sin(g) * Math.cos(i), Math.sin(i), Math.cos(g) * Math.cos(i));
    camera.position.copy(recuo);
    camera.lookAt(0, 0, 0);
  }
  inclina(cfg.inclinacao);
  const raio = new THREE.Raycaster(), chao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const alvo = new THREE.Vector3(), tela = new THREE.Vector2();
  const cauda = new THREE.Vector3(), focinho = new THREE.Vector3();
  function mira(px, py, elemento) {
    const r = elemento.getBoundingClientRect();
    tela.set(((px - r.left) / r.width) * 2 - 1, 1 - ((py - r.top) / r.height) * 2);
    raio.setFromCamera(tela, camera);
  }
  return {
    camera,
    foco,
    get distancia() { return distancia; },
    // quadro: { distancia, inclinacao, alvo }, de regras/zoom.js; dt null: vai de uma vez
    segue(x, z, quadro, dt) {
      const k = distancia === null || dt === null ? 1 : 1 - Math.exp(-dt * cfg.suave);
      foco.x += (x - foco.x) * k;
      foco.z += (z - foco.z) * k;
      foco.y = quadro.alvo;
      distancia = quadro.distancia;
      inclina(quadro.inclinacao);
      camera.position.copy(foco).addScaledVector(recuo, distancia);
      camera.updateMatrixWorld();
    },
    // ponto do chão sob o cursor, ou null
    noChao(px, py, elemento) {
      mira(px, py, elemento);
      return raio.ray.intersectPlane(chao, alvo);
    },
    // a coisa no chão ({ x, z }) mais perto do cursor, a até "folga" metros; ou null
    noBloco(px, py, elemento, coisas, folga) {
      mira(px, py, elemento);
      let melhor = null, menor = folga * folga;
      for (const c of coisas) {
        const d = raio.ray.distanceSqToPoint(cauda.set(c.x, 0.1, c.z));
        if (d < menor) { menor = d; melhor = c; }
      }
      return melhor;
    },
    // o corpo (do rabo ao focinho) mais perto do cursor, a até "folga" metros; ou null. voo: quanto cada um é desenhado acima do chão
    noCorpo(px, py, elemento, corpos, folga, voo = () => 0) {
      mira(px, py, elemento);
      let melhor = null, menor = folga * folga;
      for (const c of corpos) {
        const fx = Math.sin(c.rumo), fz = Math.cos(c.rumo), y = voo(c);
        cauda.set(c.x - fx * 0.4, y + 0.5, c.z - fz * 0.4);
        focinho.set(c.x + fx * 0.65, y + 0.65, c.z + fz * 0.65);
        const d = raio.ray.distanceSqToSegment(cauda, focinho);
        if (d < menor) { menor = d; melhor = c; }
      }
      return melhor;
    },
  };
}
