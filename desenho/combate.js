// Desenho do combate: bichos em blocos (provisórios), barras de vida, números, rastro da lâmina, piscar, recuo e tombo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { criaRastro } from './rastro.js';
import { criaEfeitos } from './efeitos.js';
import { melhoria } from '../regras/efeitos.js';

// Junta caixas coloridas num corpo só. Todo bicho olha para +z.
function corpoDeBlocos(monta) {
  const partes = [];
  // gira: em volta de z, antes de ir para o lugar (asas e folhas)
  const bloco = (larg, alt, prof, x, y, z, cor, gira = 0) => {
    const g = new THREE.BoxGeometry(larg, alt, prof).rotateZ(gira).translate(x, y, z), c = new THREE.Color(cor);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
    partes.push(g);
  };
  monta(bloco);
  const junta = mergeGeometries(partes);
  for (const g of partes) g.dispose();
  return junta;
}

// Lobo: baixo e comprido, cinza-arroxeado, focinho e olhos claros na frente, rabo atrás.
function lobo(bloco) {
  bloco(0.42, 0.38, 0.78, 0, 0.48, -0.05, 0x6f675c);          // corpo
  bloco(0.46, 0.42, 0.3, 0, 0.52, 0.2, 0x857b6c);             // peito
  bloco(0.34, 0.32, 0.32, 0, 0.72, 0.48, 0x8d8272);           // cabeça
  bloco(0.18, 0.15, 0.24, 0, 0.66, 0.74, 0xc4b69c);           // focinho
  bloco(0.09, 0.08, 0.05, 0, 0.71, 0.87, 0x1a1512);           // nariz
  for (const l of [-1, 1]) {
    bloco(0.09, 0.18, 0.07, l * 0.12, 0.95, 0.42, 0x4a433a);  // orelha
    bloco(0.07, 0.06, 0.03, l * 0.09, 0.78, 0.65, 0xffd24a);  // olho
    bloco(0.11, 0.32, 0.12, l * 0.16, 0.16, 0.24, 0x4a433a);  // patas
    bloco(0.11, 0.32, 0.12, l * 0.16, 0.16, -0.32, 0x4a433a);
  }
  bloco(0.12, 0.12, 0.42, 0, 0.64, -0.62, 0x4a433a);          // rabo
}

// Broto: gota de névoa verde-água, larga embaixo, com duas folhas em cima.
function broto(bloco) {
  bloco(0.92, 0.16, 0.92, 0, 0.08, 0, 0x2fd0b4);
  bloco(0.78, 0.36, 0.78, 0, 0.32, 0, 0x45e6b8);
  bloco(0.54, 0.2, 0.54, 0, 0.58, 0, 0x8df5d2);
  bloco(0.07, 0.24, 0.07, 0, 0.78, 0, 0x5c8f1e);
  for (const l of [-1, 1]) {
    bloco(0.42, 0.06, 0.24, l * 0.22, 0.94, 0, 0xa8dc2c, l * 0.4);
    bloco(0.13, 0.11, 0.04, l * 0.17, 0.38, 0.4, 0x0f2b26);
    bloco(0.06, 0.06, 0.05, l * 0.15, 0.37, 0.41, 0xf2ff7a);
  }
}

// Morcego: corpo pequeno e asas abertas de bronze. Desenhado no chão; quem levanta é cfg.visual.voo.
function morcego(bloco) {
  bloco(0.3, 0.3, 0.34, 0, 0.5, 0, 0x7a4416);
  bloco(0.28, 0.26, 0.26, 0, 0.66, 0.22, 0xa8621c);
  for (const l of [-1, 1]) {
    bloco(0.08, 0.22, 0.06, l * 0.1, 0.88, 0.2, 0xe09a38);
    bloco(0.06, 0.06, 0.03, l * 0.07, 0.69, 0.36, 0xfff27a);
    bloco(0.5, 0.06, 0.46, l * 0.36, 0.64, 0, 0xe09a38, l * 0.35);
    bloco(0.44, 0.05, 0.34, l * 0.76, 0.68, -0.05, 0xb8701f, l * -0.25);
    bloco(0.05, 0.14, 0.05, l * 0.08, 0.3, 0, 0x4a280c);
  }
}

const CORPOS = { lobo, broto, morcego };

export function criaCombateVisual({ cena, camera, renderer, mundo, cfg, boneco, realce }) {
  const v = cfg.visual, grupo = new THREE.Group(), camada = document.getElementById('numeros');
  cena.add(grupo);

  const corpos = Object.fromEntries(Object.entries(CORPOS).map(([tipo, monta]) => [tipo, corpoDeBlocos(monta)]));
  const vooDe = (l) => v.voo[l.tipo] ?? 0;
  // realce ({ value }, do clima): no escuro o bicho mostra um pouco da própria cor. Vale também para as cópias
  const comRealce = (m) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.realce = realce;
      s.fragmentShader = `uniform float realce;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * realce;');
    };
    return m;
  };
  const pelo = comRealce(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  const clarao = comRealce(pelo.clone());
  clarao.emissive.setHex(0x9a5a3a);                              // clareia sem apagar a forma
  // o bronze do morcego acende junto com o escuro
  const bronze = Object.assign(comRealce(pelo.clone()), { emissive: new THREE.Color(0xb05a12) }), couro = (l) => (l.tipo === 'morcego' ? bronze : pelo);
  const barraMat = (color) => new THREE.SpriteMaterial({ color, depthTest: false, toneMapped: false, fog: false });
  const fundo = barraMat(0x140c0a), vermelho = barraMat(0xc8452f), verde = barraMat(0x5fbf5a), queimado = barraMat(0xd99a1c);
  const fundoAlerta = barraMat(0xff2a1a), cheiaAlerta = barraMat(0xfff0c0);      // pouca vida: a barra do herói pisca

  function criaBarra(cor, larg) {
    const barra = new THREE.Group(), atras = new THREE.Sprite(fundo), cheia = new THREE.Sprite(cor);
    atras.scale.set(larg + 0.06, 0.15, 1);
    atras.center.set(0.5, 0.5);
    atras.renderOrder = 10;
    cheia.renderOrder = 11;
    // o centro na ponta esquerda faz a barra esvaziar da direita para a esquerda, de frente para a câmera
    barra.mostra = (fracao) => {
      cheia.visible = fracao > 0;
      const l = Math.max(1e-3, larg * fracao);
      cheia.scale.set(l, 0.1, 1);
      cheia.center.set((larg / 2) / l, 0.5);
    };
    barra.add(atras, cheia);
    barra.pinta = (material) => { cheia.material = material; };
    barra.alerta = (sim) => {
      atras.material = sim ? fundoAlerta : fundo;
      cheia.material = sim ? cheiaAlerta : cor;
      atras.scale.set(larg + (sim ? 0.14 : 0.06), sim ? 0.23 : 0.15, 1);
    };
    grupo.add(barra);
    return barra;
  }

  const lobos = mundo.lobos.map((l) => {
    const malha = new THREE.Mesh(corpos[l.tipo], pelo);
    malha.castShadow = malha.receiveShadow = true;
    malha.rotation.order = 'YXZ';
    grupo.add(malha);
    return { malha, barra: criaBarra(vermelho, 0.8), rumo: Math.PI / 4, pisca: 0, morto: 0, recuo: 1, rx: 0, rz: 0, some: 1, vulto: null };
  });
  // de perto, o bicho entre a câmera e o herói some aos poucos; g: para que lado fica a câmera
  const g = (cfg.camera.giro * Math.PI) / 180, ux = Math.sin(g), uz = Math.cos(g);
  function tiraDaFrente(d, dx, dz, perto, dt) {
    const frente = dx * ux + dz * uz, tapa = perto > 0 && frente > -0.3 && Math.abs(dx * uz - dz * ux) < 1.9;
    d.some += ((tapa ? 1 - perto : 1) - d.some) * (1 - Math.exp(-dt * cfg.transparencia.suave));
    if (!perto || d.some > 0.99) { d.some = 1; return; }
    d.vulto ??= Object.assign(comRealce(pelo.clone()), { transparent: true, depthWrite: false });
    d.vulto.opacity = d.some;
    d.malha.material = d.vulto;
    if (d.some < 0.02) d.malha.visible = false;
  }

  const heroi = { barra: criaBarra(verde, 1.0), pisca: 0, morto: 0 };

  const rastro = criaRastro(cfg.golpe.rastro), { armado } = boneco, { contato } = cfg.combate.heroi;
  grupo.add(rastro.malha);
  const efeitos = criaEfeitos({ grupo, mundo });
  let daSkill = false;                                           // o gesto na tela é o de uma skill: o golpe normal não mexe nele

  let numeros = [];
  function numero(texto, classe, x, z, y) {
    const el = document.createElement('span');
    el.className = classe;
    el.textContent = texto;
    camada.append(el);
    numeros.push({ el, p: new THREE.Vector3(x, y, z), t: 0, larg: el.offsetWidth, alt: el.offsetHeight * 0.75, lado: null, cima: 0 });
  }

  // Número novo em cima de outro vai para o lado, ou para cima, até caber inteiro. Depois não muda mais de lugar.
  const VAGAS = [[0, 0], [1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [2, 0], [-2, 0], [0, 2], [1, 2], [-1, 2]];
  function achaVaga(n, x, y) {
    const cabe = ([a, b]) => numeros.every((o) => o === n || o.lado === null
      || Math.abs(x + a * (n.larg + 6) - o.x) >= (n.larg + o.larg) / 2 + 4 || Math.abs(y - b * (n.alt + 4) - o.y) >= (n.alt + o.alt) / 2);
    const [a, b] = VAGAS.find(cabe) ?? VAGAS[0];
    n.lado = a * (n.larg + 6);
    n.cima = b * (n.alt + 4);
  }

  function evento(e) {
    if (e.tipo === 'golpe') {
      daSkill = false;
      rastro.corta(false);
      armado.bate(e.corte, e.ritmo);
    } else if (e.tipo === 'skill') {
      efeitos.usou(e.nome);
      if (e.nome === 'bastiao') return;                         // só a casca e a cura
      daSkill = true;
      rastro.corta(e.nome === 'giro' && !!melhoria(mundo, 'limalha'));
      armado.bate(e.nome === 'giro' ? 1 : 2, mundo.heroi.ritmo);
    } else if (e.tipo === 'contato') {
      if (!daSkill) armado.toca(e.acertos > 0, contato);
    } else if (e.tipo === 'golpePerdido') {
      if (!daSkill) armado.larga();
    } else if (e.tipo === 'dano') {
      const quem = e.quem === 'heroi' ? heroi : lobos[e.quem];
      quem.pisca = v.piscar;
      if (quem !== heroi && !e.corte) {                         // cede para longe do herói
        const dx = e.x - mundo.heroi.x, dz = e.z - mundo.heroi.z, d = Math.hypot(dx, dz) || 1;
        Object.assign(quem, { recuo: 0, rx: dx / d, rz: dz / d });
      }
      if (e.barrado) numero(`(${e.barrado})`, 'barrado', e.x, e.z, 2.3);      // o que a barreira segurou
      if (e.valor) numero(e.valor, e.quem === 'heroi' ? 'ferido' : e.forte ? 'golpe forte' : e.corte ? 'corte' : 'golpe', e.x, e.z, e.quem === 'heroi' ? 2.3 : 1.3 + vooDe(mundo.lobos[e.quem]));
    } else if (e.tipo === 'cura') {
      numero(`+${e.valor}`, e.repouso ? 'cura repouso' : 'cura', e.x, e.z, 2.5);
    } else if (e.tipo === 'ganho') {
      numero(e.xp ? `+${e.xp} XP` : `+${e.moedas} moedas`, 'ganho', e.x, e.z, 1.9);
    } else if (e.tipo === 'volta') {
      if (e.quem === 'heroi') armado.recomeca();
      else lobos[e.quem].rumo = mundo.lobos[e.quem].rumo;
    }
  }

  const ponto = new THREE.Vector3();
  return {
    // eventos da regra; chamado uma vez por quadro
    consome() {
      for (const e of mundo.eventos) evento(e);
      mundo.eventos.length = 0;
    },
    // dt do quadro; anterior: posições antes do último passo, para suavizar; limpo: sem barras; perto: de 0 a 1, quanto some do bicho que cobre o herói
    desenha(dt, sobra, anteriores, x, z, alerta, limpo, perto) {
      bronze.emissiveIntensity = realce.value;
      mundo.lobos.forEach((l, i) => {
        const d = lobos[i], a = anteriores[i];
        // longe da tela: nem desenha
        if (Math.hypot(l.x - x, l.z - z) > v.bichos) {
          Object.assign(d, { morto: l.morto ? v.some : 0, pisca: 0, recuo: 1, rumo: l.rumo });
          d.malha.visible = d.barra.visible = false;
          return;
        }
        d.morto = l.morto ? d.morto + dt : 0;
        d.pisca = Math.max(0, d.pisca - dt);
        d.recuo = Math.min(1, d.recuo + dt / 0.22);
        const cede = cfg.golpe.recuo * Math.sin(Math.PI * Math.sqrt(d.recuo));     // vai rápido, volta devagar
        const px = (l.morto ? l.x : a.x + (l.x - a.x) * sobra) + d.rx * cede, pz = (l.morto ? l.z : a.z + (l.z - a.z) * sobra) + d.rz * cede;
        d.rumo += Math.atan2(Math.sin(l.rumo - d.rumo), Math.cos(l.rumo - d.rumo)) * (1 - Math.exp(-dt * cfg.heroi.giro));
        const tombo = Math.min(1, d.morto / v.tombo);
        const some = Math.max(0, (d.morto - v.some * 0.6) / (v.some * 0.4));
        d.malha.visible = some < 1;
        d.malha.material = d.pisca > 0 ? clarao : couro(l);
        d.malha.position.set(px, vooDe(l) * (1 - tombo) + tombo * 0.22 - some * 0.5, pz);
        d.malha.rotation.set(0, d.rumo, tombo * (Math.PI / 2));
        tiraDaFrente(d, px - x, pz - z, perto, dt);
        d.barra.visible = !l.morto && !limpo;
        d.barra.pinta(l.manso && !l.alerta ? queimado : vermelho);     // manso: amarelo queimado até ser provocado
        d.barra.position.set(px, 1.25 + vooDe(l), pz);
        d.barra.mostra(l.vida / l.vidaMax);
      });

      efeitos.desenha(dt, x, z, (i) => { const { x: px, z: pz } = lobos[i].malha.position; return [px, 1.6 + vooDe(mundo.lobos[i]), pz]; });
      const h = mundo.heroi;
      heroi.morto = h.morto ? heroi.morto + dt : 0;
      heroi.pisca = Math.max(0, heroi.pisca - dt);
      const tombo = Math.min(1, heroi.morto / v.tombo);
      boneco.objeto.visible = heroi.morto < v.someHeroi;
      boneco.objeto.rotation.x = -tombo * (Math.PI / 2);
      if (!h.morto) boneco.objeto.rotation.y += efeitos.volta();
      boneco.objeto.position.y = tombo * 0.2;
      boneco.pisca(heroi.pisca > 0);
      heroi.barra.visible = !h.morto && !limpo;
      heroi.barra.position.set(x, 2.15, z);
      heroi.barra.mostra(h.vida / h.vidaMax);
      heroi.barra.alerta(alerta);

      const corta = !h.morto && armado.gesto?.startsWith('golpe') && armado.tempo > contato - 0.07 && armado.tempo < contato + 0.075;
      rastro.atualiza(dt, armado.espada, corta);

      numeros = numeros.filter((n) => {
        n.t += dt;
        if (n.t >= v.numero) { n.el.remove(); return false; }
        ponto.copy(n.p);
        ponto.y += n.t * 0.7;
        ponto.project(camera);
        const r = renderer.domElement.getBoundingClientRect();
        const px = r.left + ((ponto.x + 1) / 2) * r.width, py = r.top + ((1 - ponto.y) / 2) * r.height;
        if (n.lado === null) achaVaga(n, px, py);
        n.x = px + n.lado;
        n.y = py - n.cima;
        n.el.style.left = `${n.x}px`;
        n.el.style.top = `${n.y}px`;
        n.el.style.opacity = Math.min(1, (v.numero - n.t) / 0.25);
        return true;
      });
    },
    // Teste dos 50: os lobos somem; o que era passageiro é descartado
    mostra(sim) {
      grupo.visible = sim;
      for (const p of armado.pecas) p.visible = sim;            // no teste, o herói conta como os outros
      armado.recomeca();
      if (sim) return;
      for (const n of numeros) n.el.remove();
      numeros = [];
      rastro.limpa();
      efeitos.limpa();
      boneco.objeto.visible = true;
      boneco.objeto.rotation.x = 0;
      boneco.objeto.position.y = 0;
      boneco.pisca(false);
    },
  };
}
