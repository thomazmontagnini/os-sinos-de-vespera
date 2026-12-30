// Junta tudo: regra em passo fixo, desenho a cada quadro.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { BOSQUE } from './regras/bosque.js';
import { criaGrade } from './regras/grade.js';
import { direcaoTeclas } from './regras/movimento.js';
import { criaMundo, ordenaAndar, ordenaAtaque, ordenaPegar, desistePeca, passoMundo, beber, equipa, esvaziaArvore, jogaFora, pegaPonto, recomeca, tira, tiraPonto, trocaPonto } from './regras/combate.js';
import { criaCaca, alternaCaca, apagaCaca, comandoJogador, mudaRaio, passoCaca, raioDe, situacao, poucaVida } from './regras/caca.js';
import { leSalvo, pontosLivres, textoDoSalvo } from './regras/progresso.js';
import { aprende, armaDe, devolveMelhoria, devolveMelhorias, pegaMelhoria, pontosDeSkillLivres, usa } from './regras/skills.js';
import { velocidades } from './regras/efeitos.js';
import { andaVista, criaVista, dePerto, enquadra, ocupado, passoVista, poeVista, rolaVista } from './regras/zoom.js';
import { criaPassoFixo } from './regras/passo-fixo.js';
import { criaCena } from './desenho/cena.js';
import { criaMapa } from './desenho/mapa.js';
import { carregaModelo, criaPersonagem } from './desenho/personagem.js';
import { criaCamera } from './desenho/camera.js';
import { carregaArmas } from './desenho/armado.js';
import { criaTeste } from './desenho/teste50.js';
import { criaCombateVisual } from './desenho/combate.js';
import { criaArvore } from './desenho/arvore.js';
import { carregaIcones } from './desenho/icones.js';
import { criaAvisoMorte } from './desenho/aviso-morte.js';
import { criaChao } from './desenho/chao.js';
import { criaCirculo } from './desenho/circulo.js';
import { criaClima } from './desenho/clima.js';
import { criaMinimapa } from './desenho/minimapa.js';
import { criaPainel } from './desenho/painel.js';
import { criaMochila } from './desenho/mochila.js';
import { criaSkills } from './desenho/skills.js';
import { criaEntrada } from './entrada.js';
import { criaGuarda } from './guarda.js';

const $ = (id) => document.getElementById(id);

async function abre() {
  const grade = criaGrade(BOSQUE, CONFIG.heroi.raio, CONFIG.grade.celula);
  const guarda = criaGuarda(CONFIG.salvar.cada), salvo = guarda.le(), lido = leSalvo(CONFIG, salvo);
  if (salvo && !lido) guarda.copia('estragado');
  else if (lido?.antigo) guarda.copia(`versao${lido.antigo}`);
  if (lido?.descartou) guarda.copia('itens');
  if (lido?.descartouSkills) guarda.copia('skills');
  if (lido?.descartouMelhorias) guarda.copia('melhorias');
  if (lido?.descartouArvore) guarda.copia('arvore');
  const mundo = criaMundo({ mapa: BOSQUE, grade, cfg: CONFIG, sorteio: Math.random, salvo: lido });
  const { heroi, lobos } = mundo;
  const caca = criaCaca(lido?.raio);
  const { renderer, cena, luz, seguirLuz, pintaCeu, marcar, apagaMarca } = criaCena($('jogo'), CONFIG.perto.ceu);
  const mapa = criaMapa(BOSQUE, grade, CONFIG);
  cena.add(mapa.grupo);
  const clima = criaClima({ cena, renderer, luz, mapa: BOSQUE, chao: mapa.chao, lampioes: mapa.lampioes, cfg: CONFIG });
  const [modelo, armas] = await Promise.all([carregaModelo(CONFIG.modelo), carregaArmas(CONFIG.armas)]);
  console.log(`Trilhas de animação: ${modelo.trilhas.antes} -> ${modelo.trilhas.depois}`);
  const boneco = criaPersonagem(modelo, CONFIG.passada, { capa: CONFIG.capa, armas, golpe: CONFIG.golpe, duracao: CONFIG.combate.heroi.intervalo });
  cena.add(boneco.objeto);
  const circulo = criaCirculo();
  cena.add(circulo.grupo);
  const vista = criaCamera(CONFIG.camera);
  const teste = criaTeste({ cfg: CONFIG, camera: vista.camera, renderer, cena, modelo });

  const zoom = criaVista(CONFIG), quadroAgora = () => enquadra(CONFIG, zoom.agora);
  // naPeca: o clique, talvez ainda segurado, foi numa peça; é uma ordem só
  let guardado = null, repete = 0, naPeca = false, rumo = heroi.rumo;
  const anterior = { x: heroi.x, z: heroi.z };
  const anteriores = lobos.map((l) => ({ x: l.x, z: l.z }));
  const combate = criaCombateVisual({ cena, camera: vista.camera, renderer, mundo, cfg: CONFIG, boneco, realce: clima.realce });

  const chao = criaChao({ cena, camera: vista.camera, tela: renderer.domElement, mundo, cfg: CONFIG });

  const avisoMorte = criaAvisoMorte({ mundo, caca, cfg: CONFIG });
  const painel = criaPainel({ mundo, cfg: CONFIG });
  const arvore = criaArvore({
    mundo,
    cfg: CONFIG,
    pega: (id, letra) => pegaPonto(mundo, id, letra),
    troca: (id, letra) => trocaPonto(mundo, id, letra),
    tira: (id) => tiraPonto(mundo, id),
    esvazia: () => esvaziaArvore(mundo),
    recomeca() {
      recomeca(mundo);
      apagaCaca(caca);
      avisoMorte.limpa();
      mochila.limpa();
      saltou();
      grava();
    },
  });
  const mochila = criaMochila({ mundo, cfg: CONFIG, equipa: (uid) => equipa(mundo, uid), tira: (espaco) => tira(mundo, espaco), jogaFora: (uid) => jogaFora(mundo, uid) });
  const skills = criaSkills({
    mundo,
    cfg: CONFIG,
    escolhe: (nome) => aprende(mundo, nome),
    melhora: (id) => pegaMelhoria(mundo, id),
    devolve: (id) => devolveMelhoria(mundo, id),
    devolveTudo: () => devolveMelhorias(mundo),
    usa: (tecla) => dispara(`Key${tecla}`),
  });
  const minimapa = criaMinimapa({
    mapa: BOSQUE,
    mundo,
    caca,
    cfg: CONFIG,
    raio: () => raioDe(caca, mundo),
    painelAberto: () => ['arvore', 'mochila', 'skills'].some((id) => !$(id).hidden),
  });
  // uma das duas árvores cobre a tela toda; o jogo continua por trás
  const cobre = () => arvore.aberta || skills.aberta;
  const fechaPaineis = () => { arvore.fecha(); mochila.fecha(); skills.fecha(); };
  // Teste dos 50: o jogo está parado e o salvo não é tocado
  const texto = () => textoDoSalvo(mundo.progresso, heroi.pocoes, caca.raio, mundo.itens, mundo.chao, mundo.skills, mundo.melhorias);
  const grava = () => { if (!teste.rodando) guarda.grava(texto()); };
  addEventListener('pagehide', grava);
  document.addEventListener('visibilitychange', () => { if (document.hidden) grava(); });

  // a câmera está abaixo da vista do jogo, ou subindo: o que está sob o cursor muda a cada quadro
  const baixa = () => zoom.volta !== null || zoom.agora < CONFIG.zoom.min - 0.01;

  // Nome da peça, depois bicho, depois bloco da peça, depois chão. Devolve true se a ordem foi pegar uma peça.
  // repetindo: o botão continua segurado; só um clique novo desfaz o golpe em curso ou pega peça
  function manda(repetindo = false) {
    if (heroi.morto) return false;
    const { x, y } = entrada.mouse, tela = renderer.domElement;
    const busca = (peca) => { marcar(peca.x, peca.z, ordenaPegar(mundo, peca.uid) !== null); return true; };
    const nome = repetindo ? null : chao.nomeEm(x, y);
    if (nome) return busca(nome);
    // de perto, um clique alto na tela cairia do outro lado do mapa
    const longe = baixa() ? CONFIG.perto.clique : Infinity, ate = (o) => Math.hypot(o.x - heroi.x, o.z - heroi.z);
    const lobo = vista.noCorpo(x, y, tela, lobos.filter((l) => !l.morto && ate(l) <= longe), CONFIG.folgaAlvo, (l) => CONFIG.visual.voo[l.tipo] ?? 0);
    if (lobo) { ordenaAtaque(mundo, lobo); return false; }
    const bloco = repetindo ? null : vista.noBloco(x, y, tela, mundo.chao.filter((c) => ate(c) <= longe), CONFIG.folgaAlvo);
    if (bloco) return busca(bloco);
    const p = vista.noChao(x, y, tela);
    if (!p) return false;
    if (ate(p) > longe) {
      const f = longe / ate(p);
      p.set(heroi.x + (p.x - heroi.x) * f, 0, heroi.z + (p.z - heroi.z) * f);
    }
    const fim = ordenaAndar(mundo, p.x, p.z, repetindo);
    if (fim) marcar(fim[0], fim[1], true);
    else marcar(p.x, p.z, false);
    return false;
  }

  // o que também não pode ficar atrás de árvore: o alvo, quem ataca e as peças no chão, perto do herói
  const aMostra = () => [...lobos.filter((l) => !l.morto && (l.alerta || l === heroi.alvo)), ...mundo.chao]
    .filter((o) => Math.hypot(o.x - heroi.x, o.z - heroi.z) <= CONFIG.transparencia.outros);

  // velocidade do herói no mundo, suavizada, para a capa
  const vel = new THREE.Vector3(), ondeEstava = new THREE.Vector3(heroi.x, 0, heroi.z);
  function vesteCapa(dt, x, z) {
    if (!boneco.capa) return;
    if (boneco.capa.novo) { vel.set(0, 0, 0); ondeEstava.set(x, 0, z); }
    if (dt > 0) {
      const f = 1 - Math.exp(-dt * CONFIG.capa.suave);
      vel.x += ((x - ondeEstava.x) / dt - vel.x) * f;
      vel.z += ((z - ondeEstava.z) / dt - vel.z) * f;
      ondeEstava.set(x, 0, z);
    }
    boneco.capa.atualiza(dt, vel);
  }
  const recomecaCapa = () => { if (boneco.capa) boneco.capa.novo = true; };

  function fimDoTeste() {
    Object.assign(heroi, guardado.heroi);
    poeVista(zoom, guardado.zoom);
    Object.assign(anterior, { x: heroi.x, z: heroi.z });
    mapa.blocos.visible = true;
    combate.mostra(true);
    recomecaCapa();
    ajusta();
    vista.segue(heroi.x, heroi.z, quadroAgora(), null);
    guardado = null;
    $('andamento').textContent = '';
  }

  const entrada = criaEntrada(renderer.domElement, {
    clique() {
      if (teste.rodando) return;
      repete = CONFIG.repeteClique;
      comandoJogador(caca, mundo);       // antes da ordem: larga o alvo da caça
      naPeca = manda();
    },
    caca() { if (!teste.rodando) { desistePeca(mundo); alternaCaca(caca, mundo); } },
    circulo(sentido) { if (arvore.aberta) arvore.zoom(1.3 ** sentido); else if (!teste.rodando && !skills.aberta) mudaRaio(caca, mundo, sentido); },
    naArvore: cobre,
    arvore() { if (!teste.rodando) { mochila.fecha(); skills.fecha(); minimapa.fecha(); arvore.alterna(); if (arvore.aberta) entrada.solta(); } },
    mochila() { if (!teste.rodando) { arvore.fecha(); skills.fecha(); mochila.alterna(); } },
    skills() { if (!teste.rodando) { arvore.fecha(); mochila.fecha(); minimapa.fecha(); skills.alterna(); if (skills.aberta) entrada.solta(); } },
    mapa() { if (!teste.rodando) { arvore.fecha(); skills.fecha(); if (!dePerto(zoom, CONFIG)) minimapa.alterna(); } },
    alternaCorrida() { heroi.correndo = !heroi.correndo; },
    rola(delta) {
      if (teste.rodando) return;
      const antes = dePerto(zoom, CONFIG);
      rolaVista(zoom, CONFIG, delta, !caca.ligada && !ocupado(heroi));
      if (!antes && dePerto(zoom, CONFIG)) fechaPaineis();
    },
    teste() {
      if (teste.rodando) return;
      $('resultado').hidden = true;
      fechaPaineis();
      desistePeca(mundo);
      guardado = { heroi: { x: heroi.x, z: heroi.z, rumo: heroi.rumo, rota: [], estado: 'parado' }, zoom: zoom.distancia };
      Object.assign(heroi, { x: 0, z: 0, rumo: CONFIG.camera.giro * (Math.PI / 180), rota: [], estado: 'parado' });
      Object.assign(anterior, { x: 0, z: 0 });
      rumo = heroi.rumo;
      poeVista(zoom, CONFIG.zoom.max);
      mapa.blocos.visible = false;          // os bonecos andam sem colisão
      combate.mostra(false);                // e o combate fica pausado
      recomecaCapa();
      vista.segue(0, 0, quadroAgora(), null);
      teste.comeca();
      ajusta();
    },
    cancela() {
      if (arvore.aberta && arvore.fechaFicha()) return;      // Esc fecha antes a janelinha
      fechaPaineis();
      minimapa.fecha();
      $('resultado').hidden = true;
      if (teste.rodando) { teste.termina(); fimDoTeste(); }
    },
  });

  // só para testar (config.js, xpTeste): clicar passa para a próxima velocidade
  const trocaXp = () => {
    const { xpTeste } = CONFIG.progresso;
    mundo.vezesXp = xpTeste[(xpTeste.indexOf(mundo.vezesXp) + 1) % xpTeste.length];
    $('botao-xp').textContent = mundo.vezesXp > 1 ? `XP de teste: ${mundo.vezesXp}×` : 'XP normal';
  };
  trocaXp();                             // começa em 1, o último da lista: ao abrir vale o primeiro
  $('botao-xp').addEventListener('mousedown', (e) => e.preventDefault());
  $('botao-xp').addEventListener('click', (e) => { e.currentTarget.blur(); trocaXp(); });
  $('botao-teste').addEventListener('click', (e) => { e.currentTarget.blur(); dispara('KeyB'); });
  // os botões nunca ficam com o foco: Espaço é só o golpe
  for (const [id, tecla] of [['botao-caca', 'KeyT'], ['botao-pocao', 'KeyR'], ['botao-arvore', 'KeyP'], ['botao-mochila', 'KeyI'], ['botao-skills', 'KeyK'], ['botao-menor', 'Minus'], ['botao-maior', 'Equal']]) {
    $(id).addEventListener('mousedown', (e) => e.preventDefault());
    $(id).addEventListener('click', (e) => { e.currentTarget.blur(); dispara(tecla); });
  }
  $('fechar').addEventListener('click', () => { $('resultado').hidden = true; });
  $('copiar').addEventListener('click', () => navigator.clipboard.writeText($('texto').textContent));
  // o aviso de caça desligada espera o jogador: sai no primeiro clique ou tecla (as de trocar de janela não contam).
  // Com uma árvore por cima ele não se vê: continua esperando
  const viu = () => { if (!cobre()) avisoMorte.visto(); };
  addEventListener('pointerdown', viu, true);
  addEventListener('keydown', (e) => { if (!e.repeat && !['Alt', 'Control', 'Shift', 'Meta', 'Tab'].includes(e.key)) viu(); }, true);
  const dispara = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));

  addEventListener('resize', ajusta);
  // durante o teste desenha sempre no tamanho da spec, encaixado na janela
  function ajusta() {
    const [largura, altura] = teste.rodando ? CONFIG.teste.desenho : [innerWidth, innerHeight];
    renderer.setPixelRatio(teste.rodando ? 1 : Math.min(devicePixelRatio || 1, 1.5));
    renderer.setSize(largura, altura, false);
    const escala = Math.min(innerWidth / largura, innerHeight / altura);
    renderer.domElement.style.width = `${largura * escala}px`;
    renderer.domElement.style.height = `${altura * escala}px`;
    vista.camera.aspect = largura / altura;
    vista.camera.updateProjectionMatrix();
  }
  ajusta();

  const fixo = criaPassoFixo(CONFIG.passoFixo, CONFIG.maxPassos);
  function regra(dt) {
    anterior.x = heroi.x; anterior.z = heroi.z;
    lobos.forEach((l, i) => { anteriores[i].x = l.x; anteriores[i].z = l.z; });
    const golpe = entrada.golpe(), pocao = entrada.pocao(), pedidas = entrada.skills();
    if (teste.rodando) return;
    const jaHouve = mundo.eventos.length;
    for (const nome of pedidas) usa(mundo, nome);      // como a poção: não é comando
    if (pocao) beber(mundo);             // não é comando: não pausa a caça nem interrompe o descanso
    const t = entrada.teclas();
    const direcao = direcaoTeclas(t.cima, t.baixo, t.esquerda, t.direita, CONFIG.camera.giro);
    if (!direcao && entrada.mouse.segurando && !naPeca) {
      repete -= dt;
      // segurando num lobo, fica nele até cair; o resto segue o cursor
      if (repete <= 0 && !baixa()) { repete = CONFIG.repeteClique; if (!heroi.alvo) manda(true); }
    }
    const comando = golpe || t.cima || t.baixo || t.esquerda || t.direita || entrada.mouse.segurando;
    passoCaca(caca, mundo, comando, dt);
    const morto = heroi.morto;
    passoMundo(mundo, { direcao, golpe }, dt);
    // bater por skill também devolve a câmera de perto
    const agiu = mundo.eventos.slice(jaHouve).some((e) => (e.tipo === 'dano' && e.quem === 'heroi') || (e.tipo === 'skill' && e.nome !== 'bastiao'));
    passoVista(zoom, CONFIG, agiu || ocupado(heroi, golpe || direcao), caca.ligada);
    if (morto && !heroi.morto) saltou();
  }

  // o herói mudou de lugar de uma vez: nada de suavizar o caminho até lá
  function saltou() {
    Object.assign(anterior, { x: heroi.x, z: heroi.z });
    lobos.forEach((l, i) => Object.assign(anteriores[i], { x: l.x, z: l.z }));
    rumo = heroi.rumo;
    recomecaCapa();
    entrada.mouse.segurando = false;
    poeVista(zoom, zoom.distancia);
    vista.segue(heroi.x, heroi.z, quadroAgora(), null);
  }

  function mostraCaca() {
    const botao = $('botao-caca'), qual = situacao(caca);
    const agora = qual === 'pausada' ? 'cacando' : qual;      // a espera depois de uma ordem não aparece na tela
    const texto = agora === 'cacando' ? 'Caçando (T)' : agora === 'descansando' ? 'Descansando (T)' : agora === 'voltando' ? 'Voltando ao círculo (T)'
      : agora === 'caido' ? 'Caído (T)' : 'Caça desligada (T)';
    if (botao.textContent !== texto) botao.textContent = texto;
    if (botao.dataset.caca !== agora) botao.dataset.caca = agora;
    const mortes = caca.ligada && !teste.rodando ? caca.quedas.length : 0, conta = `Mortes: ${mortes}`;
    if ($('mortes').hidden === mortes > 0) $('mortes').hidden = !mortes;
    if (mortes && $('mortes').textContent !== conta) $('mortes').textContent = conta;
    const raio = raioDe(caca, mundo), { min, max } = CONFIG.circulo, tamanho = `Círculo ${raio} m`;
    if ($('raio').textContent !== tamanho) $('raio').textContent = tamanho;
    $('botao-menor').disabled = raio <= min;
    $('botao-maior').disabled = raio >= max;
    $('sem-bichos').hidden = !caca.vazio || teste.rodando;
    circulo.mostra(teste.rodando || dePerto(zoom, CONFIG) ? null : caca.centro, raio);
  }

  function mostraPocao() {
    const botao = $('botao-pocao'), texto = `Poção (R): ${heroi.pocoes}`, vazio = String(!heroi.pocoes);
    if (botao.textContent !== texto) botao.textContent = texto;
    if (botao.dataset.vazio !== vazio) botao.dataset.vazio = vazio;
  }

  // nome do lugar ao entrar nele, e ao entrar na área segura
  let mostrado = null, resta = 0;
  function mostraLugar(dt) {
    const el = $('lugar');
    if (mundo.lugar !== mostrado) {
      mostrado = mundo.lugar;
      resta = CONFIG.visual.avisoLugar;
      el.querySelector('span').textContent = mostrado.nome;
      el.querySelector('small').hidden = !mostrado.segura;
    }
    resta = Math.max(0, resta - dt);
    el.hidden = !resta || teste.rodando;
    el.style.opacity = Math.min(1, resta / 0.6);
  }

  let antes = null, quadros = 0, soma = 0;
  function quadro(agora) {
    const ms = antes === null ? 0 : agora - antes;
    antes = agora;
    const dt = Math.min(0.1, ms / 1000);
    const sobra = fixo(dt, regra);
    const x = anterior.x + (heroi.x - anterior.x) * sobra, z = anterior.z + (heroi.z - anterior.z) * sobra;
    // de perto, só o desenho se vira para a câmera; o rumo da regra não muda
    const limpo = dePerto(zoom, CONFIG) && !teste.rodando, para = limpo ? CONFIG.camera.giro * (Math.PI / 180) : heroi.rumo;
    const volta = Math.atan2(Math.sin(para - rumo), Math.cos(para - rumo));
    rumo += volta * (1 - Math.exp(-dt * CONFIG.heroi.giro));
    boneco.objeto.position.set(x, 0, z);
    boneco.objeto.rotation.y = rumo;
    if (teste.rodando) teste.anda(dt);
    else {
      mochila.ouve();
      combate.consome();                    // antes de animar: o golpe começa no mesmo quadro
    }
    boneco.anima(dt, heroi.estado, velocidades(mundo)[heroi.correndo ? 'correr' : 'andar'], heroi.morto && !teste.rodando);
    andaVista(zoom, CONFIG, dt);
    const enquadre = quadroAgora();
    vista.segue(x, z, enquadre, dt);
    clima.passo(dt, x, z, vista.foco, teste.rodando);      // no Teste dos 50, a luz de antes: a medida continua comparável
    pintaCeu(enquadre.perto);
    document.body.classList.toggle('perto', limpo);
    seguirLuz(vista.foco.x, vista.foco.z);
    mapa.descobre(x, z, dt, enquadre, dePerto(zoom, CONFIG) || teste.rodando ? [] : aMostra());
    apagaMarca(dt, heroi.rota.length > 0 && !heroi.alvo);
    // pouca vida: barra e texto piscam juntos
    const alerta = poucaVida(mundo) && (agora / 1000) % CONFIG.visual.piscaVida < CONFIG.visual.piscaVida / 2;
    if (!teste.rodando) combate.desenha(dt, sobra, anteriores, x, z, alerta, limpo, enquadre.some);
    // depois da animação, da posição e do tombo
    const antesDaCapa = performance.now();
    vesteCapa(dt, x, z);
    const custo = window.jogo.custoCapa;
    custo.push(performance.now() - antesDaCapa);
    if (custo.length > 600) custo.shift();
    if (!cobre()) renderer.render(cena, vista.camera);      // uma árvore cobre tudo; a regra continua

    if (teste.rodando && ms > 0) {
      const { andamento, resultado } = teste.mede(ms);
      if (andamento) $('andamento').textContent = andamento;
      if (resultado) {
        window.jogo.resultado = resultado;
        $('texto').textContent = resultado.texto;
        $('resultado').hidden = false;
        console.log(resultado.texto);
        fimDoTeste();
      }
    }
    const { vale } = heroi.efeitos.barreira, vida = `Vida ${heroi.vida}/${heroi.vidaMax}${vale ? ` (+${vale})` : ''}`;
    if ($('vida').textContent !== vida) $('vida').textContent = vida;
    $('vida').classList.toggle('alerta', alerta);
    mostraCaca();
    mostraPocao();
    painel.mostra(dt);
    arvore.mostra(dt);
    mochila.mostra(dt, teste.rodando);
    skills.mostra(dt, teste.rodando);
    const antesDoMapa = performance.now();
    minimapa.mostra(dt, x, z, rumo, limpo, teste.rodando);
    const custoDoMapa = window.jogo.custoMapa;
    custoDoMapa.push(performance.now() - antesDoMapa);
    if (custoDoMapa.length > 600) custoDoMapa.shift();
    chao.mostra(teste.rodando, limpo);
    renderer.domElement.style.cursor = chao.nomeEm(entrada.mouse.x, entrada.mouse.y) ? 'pointer' : '';
    mostraLugar(dt);
    avisoMorte.mostra(dt, teste.rodando);
    if (!teste.rodando) guarda.anda(dt, texto);
    if ($('sem-salvar').hidden === guarda.falhou) $('sem-salvar').hidden = !guarda.falhou;
    quadros++; soma += ms;
    if (soma >= 500) {
      $('fps').textContent = `${Math.round((quadros * 1000) / soma)} FPS | ${heroi.correndo ? 'correndo' : 'andando'}`;
      quadros = 0; soma = 0;
    }
    requestAnimationFrame(quadro);
  }

  // leitura para conferência automática
  window.jogo = {
    heroi,
    pronto: null,
    resultado: null,
    estado: () => ({
      x: heroi.x, z: heroi.z, estado: heroi.estado, correndo: heroi.correndo, rota: heroi.rota.length, zoom: zoom.distancia, enquadre: quadroAgora(), rumoDesenhado: rumo,
      distancia: vista.distancia, giro: vista.camera.quaternion.toArray(), teste: teste.rodando,
      chamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles,
      caca: { ligada: caca.ligada, situacao: situacao(caca), falta: caca.pausa, centro: caca.centro, raio: raioDe(caca, mundo), voltando: caca.voltando, vazio: caca.vazio, regresso: caca.regresso, mortes: caca.quedas.length, forte: caca.forte }, poucaVida: poucaVida(mundo),
      skills: { aprendidas: [...mundo.skills], melhorias: [...mundo.melhorias], pontos: pontosDeSkillLivres(mundo), arma: armaDe(mundo), recarga: { ...heroi.recarga }, bastiao: heroi.bastiao },
      pocoes: heroi.pocoes, descanso: { descansando: caca.descansando, precisa: caca.precisa },
      progresso: { ...mundo.progresso, livres: pontosLivres(CONFIG, mundo.progresso) },
      itens: { achados: [...mundo.itens.achados], equipado: { ...mundo.itens.equipado } }, chao: mundo.chao.map((p) => ({ ...p })), pegar: heroi.pegar, dano: heroi.dano, ritmo: heroi.ritmo, correr: heroi.correr, andar: heroi.andar, curaAbate: heroi.curaAbate,
      efeitos: heroi.efeitos, vida: heroi.vida, vidaMax: heroi.vidaMax, morto: heroi.morto, rumo: heroi.rumo, alvo: heroi.alvo?.id ?? null,
      geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures,
      lobos: lobos.map(({ id, tipo, x, z, vida, morto, alerta, manso, volta }) => ({ id, tipo, x, z, vida, morto, alerta, manso, volta })),
    }),
    // onde um ponto do chão aparece na tela, em pixels
    naTela(px, pz) {
      const v = vista.camera.position.clone().set(px, 0, pz).project(vista.camera);
      return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
    },
    teste,
    // a capa: tempo de processador por quadro (ms) e posições dos nós
    custoCapa: [],
    // o mesmo para o mapa, e qual das duas vistas está na tela
    custoMapa: [],
    vistaMapa: () => minimapa.vista,
    nosDaCapa: () => boneco.capa?.nos(),
    mundo,
    mapa,
    clima,
    lugar: () => mundo.lugar,
    caca,
    circulo,
    arvore,
    boneco,
    cfg: CONFIG,
  };

  vista.segue(heroi.x, heroi.z, quadroAgora(), null);
  clima.passo(0, heroi.x, heroi.z, vista.foco, false);
  renderer.compile(cena, vista.camera);     // tudo pronto antes de começar: nada trava ao aparecer pela primeira vez
  renderer.render(cena, vista.camera);
  window.jogo.pronto = performance.now();
  console.log(`Aberto em ${(window.jogo.pronto / 1000).toFixed(2)} s`);
  $('carregando').hidden = true;
  carregaIcones();                          // depois de abrir: não atrasa o começo
  requestAnimationFrame(quadro);
}

abre().catch((erro) => {
  console.error(erro);
  $('carregando').textContent = `Não consegui abrir o jogo: ${erro.message}`;
});
