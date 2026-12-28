// Teste de desempenho: 50 cópias do personagem andando em volta, câmera parada no zoom mais afastado.
import * as THREE from 'three';
import { criaPersonagem } from './personagem.js';
import { resume } from '../regras/medida.js';

export function placaDeVideo(renderer) {
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'não informada pelo navegador';
}

export function criaTeste({ cfg, camera, renderer, cena, modelo }) {
  const t = cfg.teste;
  let bonecos = null, tempos = [], relogio = 0, escondeu = false, ultimo = { triangulos: 0, chamadas: 0 };
  const g = (cfg.camera.giro * Math.PI) / 180;
  const direita = [Math.cos(g), -Math.sin(g)], frente = [-Math.sin(g), -Math.cos(g)];
  const ponto = new THREE.Vector3();
  document.addEventListener('visibilitychange', () => { if (bonecos && document.hidden) escondeu = true; });

  // grade alinhada à tela, em volta do centro (0, 0)
  function comeca() {
    const linhas = Math.ceil(t.bonecos / t.colunas);
    bonecos = Array.from({ length: t.bonecos }, (_, n) => {
      const p = criaPersonagem(modelo, cfg.passada);
      const u = ((n % t.colunas) - (t.colunas - 1) / 2) * t.espacoX;
      const v = (Math.floor(n / t.colunas) - (linhas - 1) / 2) * t.espacoY + 0.7;
      p.centro = [u * direita[0] + v * frente[0], u * direita[1] + v * frente[1]];
      p.fase = n * 2.39996;
      p.mixer.update((n * 0.137) % 1.5);
      cena.add(p.objeto);
      return p;
    });
    tempos = []; relogio = 0; escondeu = document.hidden;
    anda(0);
  }

  function anda(dt) {
    const giro = cfg.heroi.andar / t.volta;
    for (const p of bonecos) {
      p.fase += giro * dt;
      p.objeto.position.set(p.centro[0] + Math.cos(p.fase) * t.volta, 0, p.centro[1] - Math.sin(p.fase) * t.volta);
      p.objeto.rotation.y = p.fase + Math.PI;   // olha para onde anda (tangente do círculo)
      p.anima(dt, 'andar', cfg.heroi.andar);
    }
  }

  function naTela() {
    return bonecos.filter((p) => [0, 1.88].every((y) => {
      ponto.copy(p.objeto.position).setY(y).project(camera);
      return Math.abs(ponto.x) <= 1 && Math.abs(ponto.y) <= 1;
    })).length;
  }

  function termina() {
    for (const p of bonecos) p.solta();
    bonecos = null;
  }

  return {
    get rodando() { return bonecos !== null; },
    comeca,
    termina,
    anda,
    // chamado depois de desenhar; devolve o texto de andamento ou o resultado final
    mede(ms) {
      relogio += ms / 1000;
      if (relogio < t.aquecimento) return { andamento: `Teste: aquecendo… ${Math.ceil(t.aquecimento - relogio)} s` };
      tempos.push(ms);
      ultimo = { triangulos: renderer.info.render.triangles, chamadas: renderer.info.render.calls };
      const medido = relogio - t.aquecimento;
      if (medido < t.duracao) return { andamento: `Teste: ${Math.ceil(t.duracao - medido)} s restantes (Esc cancela)` };

      const r = resume(tempos), placa = placaDeVideo(renderer);
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      const resultado = {
        ...r,
        ...ultimo,
        triangulosPersonagens: Math.round(modelo.triangulos * (t.bonecos + 1)),
        bonecos: t.bonecos,
        naTela: naTela(),
        placa,
        software: /swiftshader|llvmpipe|software|basic render/i.test(placa),
        janela: `${innerWidth}x${innerHeight}`,
        desenho: `${buffer.x}x${buffer.y}`,
        escala: devicePixelRatio,
        navegador: navigator.userAgent,
        nucleos: navigator.hardwareConcurrency,
        escondeu,
        quando: new Date().toLocaleString('pt-BR'),
      };
      resultado.texto = texto(resultado, t);
      termina();
      return { resultado };
    },
    estado: () => ({ naTela: bonecos ? naTela() : 0, posicoes: bonecos?.map((p) => [p.objeto.position.x, p.objeto.position.z]) }),
  };
}

function texto(r, t) {
  const n = (v, c = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: c });
  const meta = (limite) => (r.p95 <= limite ? 'passou' : 'NÃO passou');
  const avisos = [
    r.software && 'NÃO VALE: desenho feito por software, sem placa de vídeo.',
    r.escondeu && 'NÃO VALE: a janela ficou escondida durante o teste.',
    /headless/i.test(r.navegador) && 'NÃO é a medida oficial: navegador sem janela (conferência automática).',
    r.desenho !== t.desenho.join('x') && `Atenção: a spec pede ${t.desenho.join('x')}; o desenho foi em ${r.desenho}.`,
  ].filter(Boolean);
  return [
    `Teste dos ${r.bonecos} (${t.duracao} s, ${r.quando})`,
    `FPS médio: ${n(r.fps)}`,
    `Tempo de quadro, 95%: ${n(r.p95)} ms (metade: ${n(r.p50)} ms, pior: ${n(r.pior)} ms)`,
    `Meta com placa dedicada (${n(t.teto60)} ms): ${meta(t.teto60)}`,
    `Meta de notebook sem placa dedicada (${n(t.teto30)} ms): ${meta(t.teto30)} (só vale medido nesse aparelho)`,
    `Triângulos por quadro, com a sombra: ${r.triangulos.toLocaleString('pt-BR')}`,
    `Triângulos dos 51 personagens: ${r.triangulosPersonagens.toLocaleString('pt-BR')}`,
    `Draw calls: ${r.chamadas}`,
    `Bonecos inteiros na tela: ${r.naTela} de ${r.bonecos}`,
    `Placa de vídeo: ${r.placa}`,
    `Janela: ${r.janela} | desenho: ${r.desenho} | escala do sistema: ${r.escala}`,
    `Núcleos: ${r.nucleos}`,
    `Navegador: ${r.navegador}`,
    'O navegador não desenha mais rápido que o monitor: o FPS não passa da taxa dele.',
    ...avisos,
  ].join('\n');
}
