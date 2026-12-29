// Skills na tela (spec 16): a lista (tecla K) e os ícones acima da barra. Só mostra o que a regra diz; quem escolhe e usa é o main.
import { escolhasDoNivel } from '../regras/progresso.js';
import { escolhasLivres, proximaEscolha, valorDa } from '../regras/skills.js';

const $ = (id) => document.getElementById(id);
const cria = (tag, classe = '', texto = '') => Object.assign(document.createElement(tag), { className: classe, textContent: texto });
const escreve = (el, texto) => { if (el.textContent !== texto) el.textContent = texto; };
const virgula = (n) => String(n).replace('.', ',');

// símbolos provisórios
const FORMAS = {
  giro: 'M12 3a9 9 0 0 1 8.700 6.700l2.300-.700-3.200 5.400-4.800-4 2.400-.600A6 6 0 0 0 6.600 9.300L4.200 7.500A9 9 0 0 1 12 3zm0 18a9 9 0 0 1-8.700-6.700L1 15l3.200-5.400 4.800 4-2.400.600a6 6 0 0 0 10.800.500l2.400 1.800A9 9 0 0 1 12 21z',
  abalo: 'M10 2h4v8h4l-6 7-6-7h4zM2 19h5l2-2 3 4 3-4 2 2h5v3H2z',
  bastiao: 'M12 2l8 3v6c0 5-3.200 9-8 11-4.800-2-8-6-8-11V5zm-1.500 5v3.500H7v3h3.500V17h3v-3.500H17v-3h-3.500V7z',
};
const EFEITO = {
  giro: (s, valor) => `${valor} de dano em todos à sua volta.`,
  abalo: (s, valor) => `${valor} de dano em todos à sua volta, que ficam parados por ${s.atordoa} s.`,
  bastiao: (s, valor) => `Cura ${valor} de vida e, por ${s.dura} s, você sofre ${Math.round((1 - s.recebe) * 100)}% menos dano.`,
};

// escolhe(nome): um clique na lista; usa(tecla): o ícone vale como a tecla; ocupada(): há outro painel aberto?
export function criaSkills({ mundo, cfg, escolhe, usa, ocupada }) {
  const painel = $('skills'), botao = $('botao-skills'), icones = $('icones'), { lista } = cfg.skills;
  let vistas = 0;                       // escolhas do nível que já fizeram a lista abrir

  // nenhum botão fica com o foco: Espaço é só o golpe
  function faz(b, acao) {
    b.tabIndex = -1;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', acao);
    return b;
  }
  function simbolo(nome) {
    const el = cria('i', 'icone');
    el.innerHTML = `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${FORMAS[nome]}"/></svg>`;
    return el;
  }
  const abre = (sim) => { painel.hidden = !sim; };
  faz($('fecha-skills'), () => abre(false));

  const linhas = Object.entries(lista).map(([nome, s]) => {
    const linha = cria('div', `linha ${nome}`), texto = cria('div'), efeito = cria('small'), estado = cria('small', 'estado');
    const b = faz(cria('button', '', 'Escolher'), () => escolhe(nome));
    b.dataset.skill = nome;
    texto.append(cria('b', '', `${s.nome} (${s.tecla})`), efeito, cria('small', '', `Recarga: ${virgula(s.recarga)} s`), estado);
    linha.append(simbolo(nome), texto, b);
    $('lista-skills').append(linha);
    return { nome, s, efeito, estado, b };
  });

  const quadros = Object.fromEntries(Object.entries(lista).map(([nome, s]) => {
    const el = faz(cria('button', nome), () => usa(s.tecla)), falta = cria('span', 'falta');
    el.dataset.skill = nome;
    el.append(cria('kbd', '', s.tecla), simbolo(nome), cria('small', '', s.nome), falta);
    return [nome, { el, falta }];
  }));
  let mostrados = '';

  return {
    alterna: () => abre(painel.hidden),
    fecha: () => abre(false),
    // esconde: no Teste dos 50
    mostra(esconde) {
      icones.hidden = esconde || !mundo.skills.length;
      document.body.classList.toggle('com-skills', !icones.hidden);
      if (esconde) return;
      const { skills, heroi, progresso } = mundo, livres = escolhasLivres(mundo), ganhas = escolhasDoNivel(cfg, progresso.nivel);
      // chegou uma escolha: abre sozinha, uma vez
      if (ganhas > vistas && livres && !ocupada()) abre(true);
      vistas = ganhas;
      escreve(botao, livres ? `Skills (K): ${livres} para escolher` : 'Skills (K)');
      if (botao.dataset.livres !== String(livres > 0)) botao.dataset.livres = String(livres > 0);

      if (mostrados !== skills.join()) {
        mostrados = skills.join();
        icones.replaceChildren(...skills.map((nome) => quadros[nome].el));
      }
      for (const nome of skills) {
        const { el, falta } = quadros[nome], resta = heroi.recarga[nome], pronta = String(resta <= 1e-9 && !heroi.morto);
        if (el.dataset.pronta !== pronta) el.dataset.pronta = pronta;
        escreve(falta, resta > 1e-9 ? String(Math.ceil(resta - 1e-9)) : '');
      }

      if (painel.hidden) return;
      const proxima = proximaEscolha(mundo);
      escreve($('escolhas'), livres > 1 ? `${livres} skills para escolher` : livres ? '1 skill para escolher' : proxima ? `Próxima escolha no nível ${proxima}` : 'Você já tem as três.');
      for (const { nome, s, efeito, estado, b } of linhas) {
        const tem = skills.includes(nome);
        escreve(efeito, EFEITO[nome](s, valorDa(mundo, nome)));
        b.hidden = tem || !livres;
        estado.hidden = !b.hidden;
        escreve(estado, tem ? 'Aprendida' : `Próxima escolha no nível ${proxima}`);
        estado.classList.toggle('tem', tem);
      }
    },
  };
}
