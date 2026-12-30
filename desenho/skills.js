// Skills na tela: a árvore delas (spec 22, tecla K), em tela cheia, e os ícones acima da barra (spec 16).
// Só mostra o que a regra diz; quem escolhe, melhora, devolve e usa é o main.
import { arredonda, melhoria } from '../regras/efeitos.js';
import { pontosDeSkill } from '../regras/progresso.js';
import { armaDe, duraBastiao, escolhasLivres, podeMelhorar, pontosDeSkillLivres, potencia, proximaEscolha, raioDa, valorDa } from '../regras/skills.js';
import { criaDemo } from './demo-skill.js';
import { noSvg, pinta as poeIcone } from './icones.js';
import { EFEITO, EM_BREVE, ESTREITO, FORMAS, ICONES, LARGO, MELHORA } from './skills-dados.js';

const $ = (id) => document.getElementById(id);
const cria = (tag, classe = '', texto = '') => Object.assign(document.createElement(tag), { className: classe, textContent: texto });
const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };
const virgula = (n) => String(n).replace('.', ',');
const minuscula = (s) => s[0].toLowerCase() + s.slice(1);
const pontos = (n) => (n === 1 ? '1 ponto de skill livre' : `${n} pontos de skill livres`);

// escolhe(nome), melhora(id), devolve(id) e devolveTudo() mudam a regra; usa(tecla): o ícone vale como a tecla
export function criaSkills({ mundo, cfg, escolhe, melhora, devolve, devolveTudo, usa }) {
  const caixa = $('skills'), mapa = $('skills-mapa'), painel = $('skills-painel'), dica = $('skills-dica'), botao = $('botao-skills'), icones = $('icones');
  const { lista, melhorias, breve, armas } = cfg.skills, demo = criaDemo($('skills-demo'));
  const delas = (nome) => Object.keys(melhorias).filter((id) => melhorias[id].skill === nome), tem = (id) => !!melhoria(mundo, id);
  let sel = 'giro', sobre = null, desenho = null, vista = '', largura = 0;

  // nenhum botão fica com o foco: Espaço é só o golpe
  function faz(b, acao) {
    b.tabIndex = -1;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', acao);
    return b;
  }

  // --- o que cada coisa diz
  const precisaDe = (arma) => `Precisa de ${minuscula(armas[arma])}`;
  const efeitoDa = (nome) => EFEITO[nome](lista[nome], { valor: valorDa(mundo, nome), raio: raioDa(mundo, nome), dura: duraBastiao(mundo) });
  const efeitoDaMelhoria = (id) => MELHORA[id](melhorias[id], lista[melhorias[id].skill], { P: potencia(mundo), dano: mundo.heroi.dano, arredonda });
  function comoAbrir() {
    const proxima = proximaEscolha(mundo);
    return escolhasLivres(mundo) ? '' : `Próxima escolha no nível ${proxima}.`;
  }
  // por que não dá para pegar esta melhoria; vazio se dá
  function falta(id) {
    const { skill } = melhorias[id];
    if (!mundo.skills.includes(skill)) return `Precisa do ${lista[skill].nome}.`;
    return pontosDeSkillLivres(mundo) > 0 ? '' : `Sem ponto de skill. Você ganha 1 a cada ${cfg.skills.porPonto} níveis.`;
  }
  const porQueNao = (nome) => { const { arma } = breve[nome]; return `Em breve: ainda não dá para escolher.${arma === armaDe(mundo) ? '' : ` ${precisaDe(arma)}.`}`; };
  const sobreArma = (arma) => (arma === armaDe(mundo) ? 'Equipada: as skills deste lado estão acesas.' : `${precisaDe(arma)} para acender este lado. Trocar de arma é na Mochila (I).`);

  // --- a árvore
  const duas = (nome) => {      // reparte o nome em duas linhas parecidas
    const p = nome.split(' ');
    return p.map((_, i) => [p.slice(0, i + 1).join(' '), p.slice(i + 1).join(' ')]).reduce((a, b) => (Math.max(...b.map((s) => s.length)) < Math.max(...a.map((s) => s.length)) ? b : a));
  };
  function monta() {
    desenho = largura < 700 ? ESTREITO : LARGO;
    const { quadro, r, r2, bolinha, alvo, volta, losango, heroi: [hx, hy, hr], letra: [grande, pequena], dupla, lugares, linhas, giros } = desenho, onde = (id) => (id === 'heroi' ? [hx, hy] : lugares[id]);
    const texto = (classe, y, t = '') => `<text class="${classe}" y="${y}">${t}</text>`, alto = grande * 1.05;
    const nomeDe = (id, y) => { const t = dupla.includes(id) ? duas(breve[id].nome) : [breve[id].nome]; return t.map((l, i) => texto('nome', y + i * alto, l)).join('') + texto('sub', y + t.length * alto); };
    let h = linhas.map(([a, b, ...puxa]) => `<path class="liga" data-liga="${b}" d="M${onde(a).slice(0, 2)}${puxa.length > 2 ? 'C' : 'Q'}${puxa} ${onde(b).slice(0, 2)}"/>`).join('');
    const aro = hr * 1.178;
    h += `<filter id="skills-cinza"><feColorMatrix type="saturate" values="0"/></filter><radialGradient id="skills-luz"><stop offset=".6" stop-color="#ffc267" stop-opacity=".75"/><stop offset="1" stop-color="#ffc267" stop-opacity="0"/></radialGradient>`;
    h += `<clipPath id="skills-recorte"><circle cx="${hx}" cy="${hy}" r="${hr}"/></clipPath><circle cx="${hx}" cy="${hy}" r="${hr}" fill="#070808"/>
      <image href="assets/arvore/guerreiro.webp" x="${hx - hr}" y="${hy - hr}" width="${hr * 2}" height="${hr * 2}" clip-path="url(#skills-recorte)"/>
      <image class="aro" href="assets/arvore/aro.webp" x="${hx - aro}" y="${hy - aro}" width="${aro * 2}" height="${aro * 2}"/>`;
    for (const arma in armas) {
      const [x, y, d] = lugares[arma];
      h += `<g class="no" data-arma="${arma}" transform="translate(${x} ${y})"><path class="fundo" d="M0-${losango}L${losango} 0 0 ${losango}-${losango} 0z"/><path class="ico" transform="scale(${losango / 62})" d="${FORMAS[arma]}"/>${texto('nome', d)}${texto('sub', d + alto)}</g>`;
    }
    const luz = (raio) => `<circle class="luz" r="${raio * 1.5}"/>`;
    const bola = (id, raio) => `${luz(raio)}<circle class="anel" r="${raio + 6}"/><circle class="fundo" r="${raio}"/>${noSvg(id, raio - 1)}<path class="ico" transform="scale(${raio / 20}) translate(-12 -12)" d="${FORMAS[id]}"/>`;
    for (const id in breve) { const [x, y, d] = lugares[id]; h += `<g class="no breve" data-skill="${id}" transform="translate(${x} ${y})">${bola(id, r2)}${nomeDe(id, d)}</g>`; }
    for (const nome in lista) {
      const [x, y, d] = lugares[nome];
      const voltas = delas(nome).map((id, i) => {
        const a = (giros[nome][i] * Math.PI) / 180, bx = (Math.cos(a) * volta).toFixed(1), by = (Math.sin(a) * volta).toFixed(1);
        return `<g class="mel" data-mel="${id}"><path class="liga" d="M0 0L${bx} ${by}"/><g transform="translate(${bx} ${by})">${luz(bolinha)}<circle class="alvo" r="${alvo}"/><circle class="fundo" r="${bolinha}"/>${noSvg(id, bolinha - 1)}</g></g>`;
      }).join('');
      h += `<g transform="translate(${x} ${y})">${voltas}<g class="no" data-skill="${nome}">${bola(nome, r)}${texto('nome', d, lista[nome].nome)}${texto('sub', d + alto)}</g></g>`;
    }
    mapa.setAttribute('viewBox', quadro.join(' '));
    mapa.style.setProperty('--letra', `${grande}px`);
    mapa.style.setProperty('--letrinha', `${pequena}px`);
    mapa.innerHTML = h;
  }
  const poe = (el, classes) => { for (const c in classes) el.classList.toggle(c, !!classes[c]); };
  function pinta() {
    const arma = armaDe(mundo), livres = escolhasLivres(mundo), proxima = proximaEscolha(mundo);
    for (const el of mapa.querySelectorAll('[data-arma]')) {
      const id = el.dataset.arma, on = id === arma, [nome, sub] = el.querySelectorAll('text');
      poe(el, { tem: on, fora: !on, sel: sel === id });
      escreve(nome, on ? armas[id] : 'Precisa de');
      escreve(sub, on ? 'equipada' : minuscula(armas[id]));
      sub.classList.toggle('nome', !on);
    }
    for (const el of mapa.querySelectorAll('.no[data-skill]')) {
      const id = el.dataset.skill, meu = mundo.skills.includes(id), sub = el.querySelector('.sub');
      poe(el, { tem: meu, abre: lista[id] && !meu && livres, fora: breve[id] && breve[id].arma !== arma, sel: sel === id });
      escreve(sub, breve[id] ? 'em breve' : meu ? `tecla ${lista[id].tecla}` : livres ? 'clique para abrir' : `escolha no nível ${proxima}`);
    }
    for (const el of mapa.querySelectorAll('[data-mel]')) poe(el, { tem: tem(el.dataset.mel), pode: podeMelhorar(mundo, el.dataset.mel) });
    for (const el of mapa.querySelectorAll('[data-liga]')) {
      const id = el.dataset.liga;
      poe(el, { tem: mundo.skills.includes(id) || id === arma, acesa: breve[id]?.arma === arma });
    }
  }

  // --- ao lado: a skill escolhida
  function mostraPainel() {
    const s = lista[sel], meu = mundo.skills.includes(sel), b = breve[sel];
    escreve($('skill-nome'), (s ?? b)?.nome ?? armas[sel]);
    escreve($('skill-tecla'), s ? `Tecla ${s.tecla}. Recarga: ${virgula(s.recarga)} s. Serve para as duas armas.` : b ? `Tecla ${b.tecla}. Só com ${minuscula(armas[b.arma])}.` : '');
    escreve($('skill-efeito'), s ? efeitoDa(sel) : b ? EM_BREVE[sel] : sobreArma(sel));
    escreve($('skill-aviso'), b ? porQueNao(sel) : s && !meu ? comoAbrir() : '');
    $('skill-abre').hidden = !s || meu || !escolhasLivres(mundo);
    $('skills-demo').hidden = $('skill-titulo').hidden = !s;
    $('skill-melhorias').replaceChildren(...(s ? delas(sel) : []).map((id) => {
      const el = faz(cria('button'), () => clica(id)), motivo = tem(id) ? '' : falta(id);
      el.dataset.melhoria = id;
      el.setAttribute('aria-pressed', tem(id));
      el.disabled = !!motivo;
      el.append(poeIcone(cria('i'), id), cria('b', '', melhorias[id].nome), cria('span', '', efeitoDaMelhoria(id)));
      return el;
    }));
    escreve($('skill-falta'), s && meu && delas(sel).some((id) => !tem(id) && falta(id)) ? falta(delas(sel).find((id) => !tem(id))) : '');
  }
  function mostraTopo() {
    const p = pontosDeSkillLivres(mundo), n = escolhasLivres(mundo), tudo = Object.keys(melhorias).every(tem);
    escreve($('skills-nivel'), `Nível ${mundo.progresso.nivel}`);
    escreve($('skills-pontos'), pontos(p));
    $('skills-pontos').classList.toggle('tem', p > 0);
    escreve($('skills-escolha'), n ? `${n === 1 ? '1 skill' : `${n} skills`} para abrir: clique numa bola` : proximaEscolha(mundo) ? `Próxima skill no nível ${proximaEscolha(mundo)}` : tudo ? 'Você pegou tudo. Mais skills vêm depois.' : '');
    $('skills-escolha').classList.toggle('tem', n > 0);
    $('skills-devolver').disabled = !mundo.melhorias.length;
  }

  // --- a plaquinha: só leitura, com o mouse em cima
  function mostraDica() {
    const el = sobre && mapa.querySelector(sobre);
    dica.hidden = !el;
    if (!el) return;
    const { skill, mel, arma } = el.dataset, linhas = [];
    if (mel) linhas.push(['b', melhorias[mel].nome], ['p', efeitoDaMelhoria(mel)], falta(mel) && !tem(mel) ? ['p', falta(mel), 'falta'] : ['p', tem(mel) ? 'Já é sua. Clique para devolver.' : 'Custa 1 ponto de skill. Clique para pegar.', 'fraco']);
    else if (arma) linhas.push(['b', armas[arma]], ['p', sobreArma(arma)]);
    else if (breve[skill]) linhas.push(['b', `${breve[skill].nome} (${breve[skill].tecla})`], ['p', EM_BREVE[skill]], ['p', porQueNao(skill), 'falta']);
    else {
      const meu = mundo.skills.includes(skill), depois = comoAbrir();
      linhas.push(['b', `${lista[skill].nome} (${lista[skill].tecla})`], ['p', efeitoDa(skill)], ['p', meu ? 'Já é sua.' : depois || 'Clique para abrir.', depois && !meu ? 'falta' : 'fraco']);
    }
    dica.replaceChildren(...linhas.map(([tag, t, classe]) => cria(tag, classe, t)));
    // ao lado do que está sob o mouse, sem cobrir, e inteira na tela
    const q = (el.querySelector('.fundo')).getBoundingClientRect(), w = dica.offsetWidth, a = dica.offsetHeight;
    const x = q.right + 14 + w <= innerWidth - 8 ? q.right + 14 : Math.max(8, q.left - 14 - w), y = Math.max(8, Math.min(innerHeight - a - 8, q.top + q.height / 2 - a / 2));
    dica.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  // o nó sob o ponteiro, como um seletor, que continua valendo se a árvore for montada de novo
  const noDe = (alvo) => {
    const el = alvo.closest?.('[data-mel], [data-skill], [data-arma]');
    return el && mapa.contains(el) ? Object.entries(el.dataset).map(([k, v]) => `[data-${k}="${v}"]`)[0] : null;
  };
  mapa.addEventListener('pointermove', (e) => {
    const novo = e.pointerType === 'mouse' ? noDe(e.target) : null;
    if (novo !== sobre) { sobre = novo; mostraDica(); }
  });
  mapa.addEventListener('pointerleave', () => { sobre = null; mostraDica(); });

  function escolhido(id) {
    if (sel === id) return;
    sel = id;
    painel.scrollTop = 0;
  }
  // pega ou devolve
  function clica(id) { if (tem(id)) devolve(id); else melhora(id); }
  mapa.addEventListener('click', (e) => {
    const el = e.target.closest('[data-mel], [data-skill], [data-arma]');
    if (!el) return;
    const { mel, skill, arma } = el.dataset;
    escolhido(mel ? melhorias[mel].skill : skill ?? arma);
    if (mel) clica(mel);
    else if (skill && lista[skill]) escolhe(skill);      // sem escolha livre, ou já aprendida, a regra recusa
    vista = '';
  });
  faz($('skill-abre'), () => escolhe(sel));
  faz($('skills-devolver'), () => devolveTudo());
  faz($('fecha-skills'), () => abre(false));
  caixa.addEventListener('contextmenu', (e) => e.preventDefault());

  function abre(sim) {
    if (caixa.hidden !== sim) return;
    caixa.hidden = !sim;
    sobre = null;
    dica.hidden = true;
    vista = '';
    if (!sim) return;
    // já na skill que falta abrir, se houver escolha
    if (escolhasLivres(mundo)) sel = Object.keys(lista).find((nome) => !mundo.skills.includes(nome)) ?? sel;
    demo.recomeca();
  }

  // --- os ícones de baixo
  function simbolo(nome) {
    const el = poeIcone(cria('i', 'icone'), nome);
    el.innerHTML = `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${ICONES[nome]}"/></svg>`;
    return el;
  }
  const quadros = Object.fromEntries(Object.entries(lista).map(([nome, s]) => {
    const el = faz(cria('button', nome), () => usa(s.tecla)), resta = cria('span', 'falta');
    el.dataset.skill = nome;
    el.append(cria('kbd', '', s.tecla), simbolo(nome), cria('small', '', s.nome), resta);
    return [nome, { el, resta }];
  }));
  let mostrados = '';
  function mostraIcones() {
    const { skills, heroi } = mundo;
    if (mostrados !== skills.join()) {
      mostrados = skills.join();
      icones.replaceChildren(...skills.map((nome) => quadros[nome].el));
    }
    for (const nome of skills) {
      const { el, resta } = quadros[nome], segundos = heroi.recarga[nome], pronta = String(segundos <= 1e-9 && !heroi.morto);
      if (el.dataset.pronta !== pronta) el.dataset.pronta = pronta;
      escreve(resta, segundos > 1e-9 ? String(Math.ceil(segundos - 1e-9)) : '');
    }
  }
  // o botão acende com o que há para gastar: uma skill para abrir ou um ponto que serve em alguma melhoria
  function mostraBotao() {
    const n = escolhasLivres(mundo), p = Object.keys(melhorias).some((id) => podeMelhorar(mundo, id)) ? pontosDeSkillLivres(mundo) : 0, aceso = String(n + p > 0);
    escreve(botao, `Skills (K)${n ? `: ${n} para abrir` : p ? `: ${p === 1 ? '1 ponto' : `${p} pontos`}` : ''}`);
    if (botao.dataset.livres !== aceso) botao.dataset.livres = aceso;
  }

  return {
    get aberta() { return !caixa.hidden; },
    alterna: () => abre(caixa.hidden),
    fecha: () => abre(false),
    // a cada quadro; esconde: no Teste dos 50. A árvore só é refeita quando algo de que ela depende mudou
    mostra(dt, esconde) {
      icones.hidden = esconde || !mundo.skills.length;
      document.body.classList.toggle('com-skills', !icones.hidden);
      if (esconde) return;
      mostraIcones();
      mostraBotao();
      if (caixa.hidden) return;
      const { heroi } = mundo;
      escreve($('skills-vida'), heroi.morto ? 'Caído' : `Vida ${heroi.vida}/${heroi.vidaMax}`);
      if (largura !== innerWidth) { largura = innerWidth; if (desenho !== (largura < 700 ? ESTREITO : LARGO)) monta(); vista = ''; }
      const agora = [sel, mundo.progresso.nivel, mundo.skills, mundo.melhorias, armaDe(mundo), potencia(mundo), heroi.dano, pontosDeSkill(cfg, mundo.progresso.nivel)].join('|');
      if (agora !== vista) { vista = agora; mostraTopo(); pinta(); mostraPainel(); mostraDica(); demo.recomeca(); }
      if (lista[sel]) demo.mostra(dt, sel, tem, armaDe(mundo));
    },
  };
}
