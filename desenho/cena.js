// Renderizador, luzes e marca do clique.
import * as THREE from 'three';

export function criaCena(tela, ceu) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  tela.prepend(renderer.domElement);

  const cena = new THREE.Scene();
  const escuro = new THREE.Color(0x0b0d10), ceuPerto = new THREE.Color(ceu);
  cena.background = escuro.clone();
  const ambiente = new THREE.HemisphereLight(0xbfd0e0, 0x4a4034, 2.0);
  cena.add(ambiente);

  const sol = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.0005;
  sol.shadow.normalBias = 0.03;
  Object.assign(sol.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  cena.add(sol, sol.target);
  const posSol = new THREE.Vector3(-6, 22, 12);

  const marca = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.32, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }),
  );
  cena.add(marca);

  return {
    renderer,
    cena,
    // o que o clima muda (desenho/clima.js)
    luz: { ambiente, sol, posSol, escuro, ceuPerto },
    // de perto (0 a 1), um vão entre as árvores mostra verde escuro, não preto
    pintaCeu(perto) { cena.background.lerpColors(escuro, ceuPerto, perto); },
    // a luz (e a área com sombra) acompanha o que a câmera olha
    seguirLuz(x, z) {
      sol.target.position.set(x, 0, z);
      sol.position.set(x, 0, z).add(posSol);
    },
    marcar(x, z, chegou) {
      marca.position.set(x, 0.02, z);
      marca.material.color.set(chegou ? 0xe8cf8a : 0xd0533f);
      marca.material.opacity = 1;
    },
    apagaMarca(dt, indoPara) {
      const piso = indoPara ? 0.55 : 0;
      marca.material.opacity = Math.max(piso, marca.material.opacity - dt * 1.2);
      marca.visible = marca.material.opacity > 0.01;
    },
  };
}
