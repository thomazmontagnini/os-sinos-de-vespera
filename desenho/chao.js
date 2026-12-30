// Peças no chão (spec 13): bloco, facho de luz e nome. Só mostra o que está em mundo.chao; quem manda pegar é o main.
import * as THREE from 'three';
import { baseDe } from '../regras/itens.js';

const ALTO = 3.2, VAO = 3;       // altura do facho, em metros; espaço entre os nomes, em pixels

// facho: um tubo fino que se apaga para cima
function facho() {
  const g = new THREE.CylinderGeometry(0.05, 0.09, ALTO, 10, 1, true).translate(0, ALTO / 2, 0), y = g.attributes.position;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: y.count }, (_, i) => [1, 1, 1, 1 - y.getY(i) / ALTO]).flat(), 4));
  return g;
}

export function criaChao({ cena, camera, tela, mundo, cfg }) {
  const grupo = new THREE.Group(), camada = document.getElementById('nomes'), pecas = new Map(), materiais = new Map();
  const paineis = ['mochila', 'minimapa'].map((id) => document.getElementById(id)), rodape = document.querySelector('.rodape');
  const caixa = new THREE.BoxGeometry(0.36, 0.22, 0.36).translate(0, 0.11, 0), tubo = facho(), ponto = new THREE.Vector3();
  const g = (cfg.camera.giro * Math.PI) / 180, ux = Math.sin(g), uz = Math.cos(g);
  cena.add(grupo);

  // a cor da raridade está num lugar só: o estilo da página
  function materiaisDe(raridade, el) {
    if (!materiais.has(raridade)) {
      const color = new THREE.Color(getComputedStyle(el).color), luz = { color, transparent: true, depthWrite: false, toneMapped: false, fog: false };
      materiais.set(raridade, {
        // quase toda a cor é dela mesma: igual no sol e na noite da cripta
        bloco: new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.16), emissive: color, emissiveIntensity: 0.6, roughness: 0.7, toneMapped: false, fog: false }),
        // só a parte que ficou atrás de árvore, muro ou bicho
        porCima: new THREE.MeshBasicMaterial({ ...luz, opacity: 0.7, depthFunc: THREE.GreaterDepth }),
        facho: new THREE.MeshBasicMaterial({ ...luz, opacity: 0.8, vertexColors: true, depthTest: false }),
      });
    }
    return materiais.get(raridade);
  }

  // prepara tudo ao abrir: sem isto o jogo trava um instante quando cai a primeira peça
  for (const raridade of Object.keys(cfg.itens.raridades)) {
    const el = Object.assign(document.createElement('div'), { className: raridade });
    camada.append(el);
    for (const [nome, m] of Object.entries(materiaisDe(raridade, el))) grupo.add(Object.assign(new THREE.Mesh(nome === 'facho' ? tubo : caixa, m), { visible: false }));
    el.remove();
  }

  function cria(p) {
    const { raridade } = p, { nome } = baseDe(cfg, p.base), el = Object.assign(document.createElement('div'), { className: raridade, textContent: nome });
    el.dataset.uid = p.uid;
    camada.append(el);
    const m = materiaisDe(raridade, el), corpo = new THREE.Group();
    const bloco = new THREE.Mesh(caixa, m.bloco), porCima = new THREE.Mesh(caixa, m.porCima), luz = new THREE.Mesh(tubo, m.facho);
    bloco.castShadow = true;
    porCima.renderOrder = 3;
    luz.renderOrder = 4;
    corpo.add(bloco, porCima, luz);
    corpo.position.set(p.x, 0, p.z);
    grupo.add(corpo);
    // frente: o quanto está para o lado da câmera, que nunca gira; por isso a ordem dos nomes não muda ao andar
    return { peca: p, el, corpo, larg: el.offsetWidth, alt: el.offsetHeight, frente: p.x * ux + p.z * uz, vaga: null };
  }

  // Um lugar para o nome dentro da tela, fora dos painéis e dos nomes já postos: sobe até caber; se passar do topo, desce;
  // com a coluna cheia, tenta ao lado dela.
  function achaVaga(n, x0, y, postos, tampas, fundo) {
    for (const [lados, sobe] of [[0, true], [0, false], [-1, true], [1, true], [-1, false], [1, false], [-2, true], [2, true]]) {
      const x = x0 + lados * (n.larg + VAO);
      let topo = Math.min(y, fundo - n.alt);
      for (let vez = 0; vez < 60 && topo >= 0 && topo + n.alt <= fundo; vez++) {
        const bate = (r) => topo < r.bottom + VAO && topo + n.alt + VAO > r.top;
        const lado = Math.min(innerWidth, ...tampas.filter(bate).map((r) => r.left)) - n.larg - VAO;
        const left = Math.max(VAO, Math.min(lado, x - n.larg / 2));
        const outro = postos.find((r) => bate(r) && left < r.right + VAO && left + n.larg + VAO > r.left);
        if (!outro) return { left, top: topo, right: left + n.larg, bottom: topo + n.alt };
        topo = sobe ? outro.top - n.alt - VAO : outro.bottom + VAO;
      }
    }
    return null;
  }

  // a janela estreita usa letra menor
  addEventListener('resize', () => { for (const n of pecas.values()) Object.assign(n, { larg: n.el.offsetWidth, alt: n.el.offsetHeight }); });

  return {
    // esconde: Teste dos 50; limpo: câmera de perto, sem nomes. Chamar depois de a câmera andar
    mostra(esconde, limpo) {
      grupo.visible = !esconde;
      camada.hidden = esconde;
      for (const [uid, n] of pecas) {
        if (mundo.chao.includes(n.peca)) continue;
        n.el.remove();
        grupo.remove(n.corpo);
        pecas.delete(uid);
      }
      if (esconde) { for (const n of pecas.values()) n.vaga = null; return; }
      for (const p of mundo.chao) if (!pecas.has(p.uid)) pecas.set(p.uid, cria(p));
      if (!pecas.size) return;
      const r = tela.getBoundingClientRect(), fundo = rodape.getBoundingClientRect().top - VAO, postos = [];
      const tampas = paineis.filter((q) => !q.hidden).map((q) => q.getBoundingClientRect());
      // os de baixo da tela primeiro: quem está atrás sobe
      for (const n of [...pecas.values()].sort((a, b) => b.frente - a.frente || a.peca.uid - b.peca.uid)) {
        ponto.set(n.peca.x, 0.4, n.peca.z).project(camera);
        const fora = limpo || ponto.z > 1 || Math.abs(ponto.x) > 1 || Math.abs(ponto.y) > 1;
        n.vaga = fora ? null : achaVaga(n, r.left + ((ponto.x + 1) / 2) * r.width, r.top + ((1 - ponto.y) / 2) * r.height - n.alt, postos, tampas, fundo);
        n.el.style.visibility = n.vaga ? '' : 'hidden';
        if (!n.vaga) continue;
        postos.push(n.vaga);
        n.el.style.transform = `translate(${Math.round(n.vaga.left)}px, ${Math.round(n.vaga.top)}px)`;
      }
    },
    // a peça cujo nome está sob o ponto da tela, ou null
    nomeEm(x, y) {
      for (const { peca, vaga } of pecas.values()) if (vaga && x >= vaga.left && x <= vaga.right && y >= vaga.top && y <= vaga.bottom) return peca;
      return null;
    },
  };
}
