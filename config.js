// Todas as constantes do jogo num lugar só. Metros, segundos e graus.
// Os números de combate vêm da demo, medidos em pontos de tela: 1 m = 84 pontos (spec 02).
// Mudados na spec 10, para cada lugar do bosque pedir um herói mais forte. Na demo eram: curaAbate 13; dano do lobo 9,
// do morcego 5 e do broto 5 (este não mudou), sem crescer com o nível do herói (danoBicho 0).
// Na spec 14 a vida do lobo foi de 93 para 105, por causa das peças.
const m = (pontos) => pontos / 84;

const LOBO = {
  nome: 'Lobo das fivelas', saque: { couro: 1 },
  vida: 105, dano: 4, velocidade: m(133), percebe: m(195), morde: m(74), intervalo: 1.65, primeiro: 0.9,
  volta: [6.9, 8.3], raio: 0.35,      // o mesmo raio do herói: os dois usam a mesma grade de caminho
  rota: 0.2,                          // de quanto em quanto tempo refaz o caminho
  // sem alvo (spec 06): anda até um ponto a até "raio" da origem, para um tempo sorteado e escolhe outro;
  // inicio: nenhum ponto de passeio mais perto que isto do começo do mapa
  passeio: { raio: 5, velocidade: 0.8, para: [2, 5], inicio: 3 },
  desiste: m(380),                    // além do raio do passeio: a partir daí larga o herói
  voltando: m(155),                   // velocidade de volta à origem; a vida só enche ao chegar
};

export const CONFIG = {
  passoFixo: 1 / 60,
  maxPassos: 8,                       // por quadro; evita disparada depois de um engasgo
  heroi: {
    raio: 0.35,
    altura: 1.88,                     // do personagem em uso
    correr: 4.0,                      // m/s, sem peças
    andar: 1.25,
    giro: 14,                         // rapidez com que o corpo vira (só desenho)
  },
  // velocidade em que cada animação não desliza o pé (medida do modelo)
  passada: { andar: 1.19, correr: 4.33 },
  grade: { celula: 0.25 },
  folgaClique: 1.0,                   // clique dentro de um bloco vai para o ponto livre até esta distância
  repeteClique: 0.1,                  // botão segurado: recalcula o destino
  camera: { inclinacao: 49, giro: 45, campo: 30, alvo: 0.9, suave: 9 },
  zoom: { min: 9, max: 27, inicial: 20.5, rolagem: 0.0009 },
  // câmera de perto (spec 11): abaixo de zoom.min, parado e sem caça, ela desce até a frente do herói. Para desligar: rosto.distancia 9.
  // altura: a do Guerreiro, em que as medidas foram tiradas (as outras alturas usam a mesma proporção); volta: segundos para subir;
  // clique: com a câmera baixa, o clique vale até esta distância do herói; ceu: a cor no lugar do fundo preto
  perto: {
    altura: 1.88, volta: 0.45, clique: 12, ceu: 0x24382a,
    corpo: { distancia: 4.9, inclinacao: 16, alvo: 0.98 },
    rosto: { distancia: 2.2, alvo: 1.45 },
  },
  combate: {
    heroi: {
      vida: 120, dano: 21, intervalo: 0.53, alcance: m(126), volta: 3,
      contato: 0.165,                 // do começo do golpe até a lâmina passar pela frente (igual ao clipe)
      emenda: 0.9,                    // sem bater por este tempo, a sequência recomeça no primeiro corte
    },
    // os tipos de bicho (spec 08; números de content/vila/monstros.json). O que não é repetido aqui é igual ao do lobo
    lobo: LOBO,
    broto: { ...LOBO, nome: 'Broto de névoa', saque: { fibra: 1 }, vida: 54, dano: 5, velocidade: m(101), volta: [5.5, 7.6] },
    morcego: { ...LOBO, nome: 'Morcego de bronze', saque: { po: 1 }, vida: 58, dano: 9, velocidade: m(101), volta: [6.2, 9] },
    curaAbate: 4,
    dorme: 45,                        // a mais desta distância do herói (m), o bicho quieto não passeia nem colide (spec 17)
    pocao: { quantas: 3, cura: 55 },  // poção rubra (spec 05): vale também no manual
  },
  // caça automática (spec 03). procura: sem alvo, de quanto em quanto tempo; volta: espera depois que a ordem do jogador termina (spec 15);
  // poucaVida: fração da vida abaixo da qual a barra pisca
  // mortes (spec 10). espera: segundos caído até reaparecer (no manual é combate.heroi.volta);
  // limite e janela: tantas mortes em tantos segundos desligam a caça
  caca: { procura: 0.25, volta: 0.5, poucaVida: 0.3, mortes: { espera: 10, limite: 3, janela: 600 } },
  // círculo da caça (spec 09), em metros. raio: ao ligar pela primeira vez; toque: quanto − e + mudam;
  // folga: além da borda, larga quem saiu; chegou: a esta distância do centro ele já voltou
  circulo: { raio: 8, min: 5, max: 14, toque: 1, folga: 2, chegou: 0.5 },
  // poção e descanso na caça (spec 05). bebe e abaixo: fração da vida (bebe sozinho; sem poção, descansa);
  // cura: vida por pulso; cada: segundos entre pulsos
  descanso: { bebe: 0.3, abaixo: 0.5, cura: 6, cada: 1 },
  // skills do Guerreiro (spec 16; raios e recargas da demo). niveis: em cada um, uma escolha; base: potência P = base + dano do herói + Inteligência;
  // espera: segundos entre duas usadas sozinhas. parte: fração de P (dano, ou cura no Bastião); atordoa e dura: segundos;
  // recebe: fração do dano que passa com o Bastião; sozinho: quando a caça usa (distância até o bicho, ou fração da vida)
  // árvore de skills (spec 22). porPonto: um ponto de skill a cada tantos níveis; armas: os tipos (itens.bases, "arma") e o que vale sem peça;
  // uma skill com "arma" só se usa com ela (nenhuma das três tem). melhorias: um ponto cada, da skill escrita; o id vai para o salvo e não muda.
  // menos: fração tirada do próximo golpe recebido; mais: fração a mais do dano, ou da velocidade; parte: fração de P (barreira), ou do dano (corte);
  // dura, ate e pulso: segundos. Números da antiga árvore de passivas (spec 19); PROVISÓRIOS: largo e firme.
  // breve: as que ainda não existem, só para mostrar
  skills: {
    niveis: [2, 5, 9], base: 41, espera: 0.32, porPonto: 3,
    armas: { escudo: 'Espada e escudo', broquel: 'Espada e broquel' }, semPeca: 'escudo',
    lista: {
      giro: { nome: 'Giro', tecla: 'Q', parte: 1, raio: m(219), recarga: 3.6, sozinho: m(198) },
      abalo: { nome: 'Abalo', tecla: 'F', parte: 1.35, raio: m(280), recarga: 7, atordoa: 2, sozinho: m(280) },
      bastiao: { nome: 'Bastião', tecla: 'C', parte: 0.6, recarga: 16, dura: 4, recebe: 0.45, sozinho: 0.6 },
    },
    melhorias: {
      praca: { skill: 'giro', nome: 'Praça aberta', raio: m(255), lento: 0.12, dura: 2 },
      limalha: { skill: 'giro', nome: 'Limalha viva', parte: 0.14, pulso: 1, dura: 3 },
      amparo: { skill: 'giro', nome: 'Giro de amparo', parte: 0.16, dura: 2 },
      duelo: { skill: 'giro', nome: 'Círculo de duelo', mais: 0.35 },
      largo: { skill: 'abalo', nome: 'Mais largo', raio: 4.2 },
      ombro: { skill: 'abalo', nome: 'Ombro de pedra', menos: 0.12, ate: 4 },
      tempera: { skill: 'abalo', nome: 'Fio da têmpera', golpes: 2, mais: 0.14, ate: 4 },
      firme: { skill: 'bastiao', nome: 'Mais firme', dura: 6 },
      bagagem: { skill: 'bastiao', nome: 'Bagagem leve', mais: 0.1, dura: 3 },
      bigorna: { skill: 'bastiao', nome: 'Tempo de bigorna', mais: 0.15, dura: 3 },
    },
    breve: {
      tranca: { nome: 'Tranca do cais', tecla: 'F', arma: 'escudo' },
      capa: { nome: 'Capa de balsa', tecla: 'C', arma: 'escudo' },
      ponte: { nome: 'Ponte de braços', tecla: 'V', arma: 'escudo' },
      estoque: { nome: 'Estoque de cobre', tecla: 'F', arma: 'broquel' },
      retorno: { nome: 'Guarda de retorno', tecla: 'C', arma: 'broquel' },
      martelo: { nome: 'Martelo sem fogo', tecla: 'V', arma: 'broquel' },
    },
  },
  // XP, nível e moedas (spec 07). Por nível acima do 1 (spec 19): porNivel, sozinho (o dano total arredonda para baixo), e um ponto de árvore;
  // porPonto: o que dá cada ponto de atributo: força = dano e vida, destreza = velocidade de ataque, inteligencia = potência das skills;
  // vidaLobo e danoBicho: a mais, de qualquer bicho, por nível do herói acima do 1
  progresso: {
    maximo: 60, pontos: 1,
    porNivel: { dano: 2.5, vida: 10 },
    abate: { xp: 10, moedas: 2 },     // o material é o "saque" de cada tipo de bicho
    porPonto: { forca: { dano: 1, vida: 2 }, destreza: 0.012, inteligencia: 2 },
    vidaLobo: 0.012,
    danoBicho: 0.02,
    limite: { moedas: 1e10, material: 1e8 },
    // só para testar: por quanto o botão "XP de teste" multiplica o XP do abate; ao abrir vale o primeiro. TIRAR antes de lançar
    xpTeste: [20, 100, 1],
    // a barra de XP da demo (src/game.js). minutos: [nível, minutos para subir]; abates: por minuto, em cada nível
    barra: {
      parte: 0.7, degrau: 50,
      minutos: [[1, 5], [10, 15], [20, 30], [30, 50], [40, 80], [50, 120], [59, 180]],
      abates: [
        36.95, 37.65, 38.23, 39.27, 40.47, 41.7, 42.33, 42.87, 43.22, 43.45, 43.62, 43.83, 43.83, 43.83, 43.83, 44.03, 44.13, 44.37, 44.43, 44.43,
        45.1, 45.4, 45.6, 45.6, 45.87, 45.97, 46.27, 46.53, 46.7, 46.7, 46.87, 47.3, 47.4, 47.63, 47.63, 47.8, 47.8, 47.8, 47.8, 47.8,
        47.8, 47.8, 47.8, 47.83, 47.83, 47.83, 47.83, 47.87, 47.87, 47.87, 48.03, 48.13, 48.23, 48.23, 48.23, 48.23, 48.23, 48.23, 48.23,
      ],
    },
  },
  // árvore (spec 19). cada: pontos de atributo de cada bolinha pequena; nos: os números dos 5 efeitos próprios (nomes em regras/arvore-pontos.js).
  // vida: a mais; menos: fração tirada do próximo golpe recebido; mais: fração a mais do dano, ou segundos na barreira; parte: fração de P;
  // dura, ate e espera: segundos (espera: no máximo uma vez a cada)
  arvore: {
    cada: 5,
    nos: {
      cES1S: { vida: 12 },
      cES1A: { mais: 1 },               // segundos a mais em toda barreira
      cES1T: { abaixo: 0.5, parte: 0.1, espera: 3 },
      cES2S: { cada: 3, mais: 0.25, menos: 0.15, ate: 2 },
      cES2A: { tira: 0.5, espera: 3 },
    },
    // os outros pontos: dano, vida e potencia somam; cura: vida por segundo; correr: m/s; os Pct são frações, somam entre si e entram uma vez só.
    // escritos: o que o texto do ponto diz, por torre (as bolinhas), nas comunidades, e nos grandes que são só número
    escritos: {
      comunidade: { danoPct: 0.01, vidaPct: 0.01 },
      varzea: { cura: 4 }, hortas: { vida: 14 }, escoria: { dano: 5 }, neves: { potencia: 6 }, mare: { correr: m(3) },      // na demo a velocidade é em pontos de tela
      e0: { danoPct: 0.04, vidaPct: 0.04 }, e5: { potenciaPct: 0.05, vidaPct: 0.05 }, hortas3: { vidaPct: 0.08 }, p0: { moedasPct: 0.1 },
    },
    // PROVISÓRIOS, até o efeito próprio de cada ponto existir: por tamanho (1 bolinha, 2 grande, 3 sino) e desenho. parecido: desenho que usa o número de outro
    provisorios: {
      1: { malho: { danoPct: 0.01 }, escudo: { vidaPct: 0.01 } },
      2: { malho: { danoPct: 0.04 }, escudo: { vidaPct: 0.04 }, folha: { ritmoPct: 0.04 }, estrela: { potenciaPct: 0.04 } },
      3: { sino: { danoPct: 0.05, vidaPct: 0.05 } },
      parecido: { cristal: 'malho', onda: 'folha', neve: 'estrela', roda: 'escudo', casa: 'escudo' },
    },
  },
  // peças que caem (specs 12 a 14). bases: nome, espaço, nível e número de docs/equipamentos/v2/pecas.csv (as Botas são novas, nome provisório).
  // cadencia (velocidade de ataque) e movimento: pontos percentuais; curaAbate: vida por abate. habilidade: tem um efeito escrito que
  // ainda não vale; arma: o tipo, que decide as skills que acendem (skills.armas); unico: peça de nome próprio, só na raridade "unico" (nenhuma por enquanto)
  itens: {
    bases: [
      { id: 'R01-01', nome: 'Luvas de batedor', espaco: 'maos', nivel: 1, dano: 4 },
      { id: 'R01-04', nome: 'Colete de viagem', espaco: 'peito', nivel: 2, vida: 25 },
      { id: 'BOTAS-1', nome: 'Botas de viagem', espaco: 'botas', nivel: 1, movimento: 8 },
      { id: 'R01-06', nome: 'Manoplas de aço', espaco: 'maos', nivel: 4, dano: 7 },
      { id: 'T01-ES1', nome: 'Gibão de escamas · Mel silvestre', espaco: 'peito', nivel: 2, vida: 34 },
      { id: 'W01-ES2', nome: 'Espada e broquel de forja · Mel silvestre', espaco: 'arma', arma: 'broquel', nivel: 1, dano: 9 },
      { id: 'R01-02', nome: 'Luvas de mensageiro', espaco: 'maos', nivel: 2, cadencia: 15 },
      { id: 'J01-ES1', nome: 'Argola de amarra · Mel silvestre', espaco: 'acessorio', nivel: 3, vida: 8, habilidade: true },
      { id: 'J01-ES2', nome: 'Anel de bigorna · Mel silvestre', espaco: 'acessorio', nivel: 3, dano: 1, habilidade: true },
      { id: 'W01-ES1', nome: 'Espada e escudo de balsa · Mel silvestre', espaco: 'arma', arma: 'escudo', nivel: 1, dano: 7, vida: 7 },
    ],
    // chance: por abate, de qualquer bicho; depois sorteia a raridade e, por igual, uma base das que aquele bicho solta
    chance: 0.015,
    quedas: {
      broto: ['R01-01', 'R01-04', 'BOTAS-1'],
      lobo: ['BOTAS-1', 'R01-06', 'T01-ES1', 'W01-ES2'],
      morcego: ['R01-02', 'J01-ES1', 'J01-ES2', 'W01-ES1'],
    },
    // da mais baixa para a mais alta. chance: das que caem; sorteados: quantos atributos, de tantos a tantos; confirma: pergunta antes de jogar fora
    raridades: {
      normal: { nome: 'normal', chance: 0.65, sorteados: [0, 0] },
      magico: { nome: 'mágico', chance: 0.28, sorteados: [1, 2] },
      raro: { nome: 'raro', chance: 0.07, sorteados: [3, 3], confirma: true },
      unico: { nome: 'único', chance: 0, sorteados: [0, 0], confirma: true },
    },
    // atributos sorteados: o que cada espaço aceita e a faixa de cada um (inteiros, por igual)
    porEspaco: {
      arma: ['dano', 'cadencia', 'vida'], maos: ['dano', 'cadencia', 'vida'], peito: ['dano', 'vida', 'curaAbate'],
      acessorio: ['dano', 'vida', 'curaAbate'], botas: ['vida', 'cadencia', 'movimento'],
    },
    faixas: { dano: [1, 2], cadencia: [3, 6], vida: [8, 20], curaAbate: [1, 1], movimento: [2, 7] },
    tetoMovimento: 20,                // %, somando tudo
    primeira: 'R01-01',               // normal, garantida com a mochila e o chão vazios
    mochila: 30,                      // lugares, sem contar o que está vestido
    chao: 20,                         // peças no chão, no máximo
    pega: 1.0,                        // a esta distância (m), sem muro no meio, o herói pega a peça em que o jogador clicou (spec 13)
    maiorUid: 1e12,                   // só para recusar salvo adulterado
  },
  salvar: { cada: 1 },                // segundos entre gravações, no máximo; ao esconder ou fechar a aba grava na hora
  folgaAlvo: 0.6,                     // clique a até esta distância do corpo do bicho, ou do bloco da peça no chão, conta como nele
  visual: { bichos: 40, piscar: 0.12, numero: 0.8, tombo: 0.35, some: 1.4, someHeroi: 2.4, piscaVida: 0.6, avisoNivel: 4, avisoLugar: 3, avisoVolta: 6, avisoPeca: 4, voo: { morcego: 0.9 } },      // bichos: só desenha os que estão a até esta distância do herói (m); voo: só desenho; o alcance é medido no chão
  // árvore ou muro na frente do herói, e também do alvo, de quem ataca e das peças no chão a até "outros" metros dele (spec 17).
  // resta: quanto continua visível; folga: metros em volta do herói; folgaOutros: em volta dos outros; suave: rapidez
  transparencia: { resta: 0.2, folga: 1.1, suave: 9, outros: 12, folgaOutros: 0.5 },
  // minimapa e mapa (spec 18); pixels valem em tela de 1080 de altura e acompanham a altura.
  // canto: lado e o menor lado (px), metros mostrados e distância da borda (px); grande (Tab ou M): px por metro, raio mostrado em volta do herói (m)
  // e quanto se vê do chão e dos traços; bichos: mostra os vivos a até esta distância do herói (m)
  mapa: {
    canto: { lado: 240, menor: 150, metros: 90, borda: 12 },
    grande: { escala: 4, raio: 60, chao: 0.15, tracos: 0.55 },
    bichos: 40,
  },
  // clima do bosque (spec 20): só desenho. ligado: false volta à luz de antes. passagem: metros da troca em volta de cada divisa; noite: da porta
  // da cripta até a primeira distância é noite, até a segunda ela vai sumindo; troca: fração do que falta, por segundo.
  // lugares: sol, ceu, chao (a luz que vem de baixo) e fundo (de perto, atrás de tudo) são cores; de: de onde vem o sol; maciez: borda da sombra;
  // lampiao: a luz de cada um; heroi: a luz que ele leva; realce: quanto o bicho clareia sozinho; exposicao: a imagem toda; nevoa: cor dela; longe e baixa: quanto cobre ao longe
  // e rente ao chão; bruma: panos que correm; borda: escuro nas bordas da tela; clarao: do lado do sol; manchas e raios: do sol;
  // o resto é o que voa: de 0 (nada) a 1 (tudo o que desenho/ar.js tem)
  clima: {
    ligado: true, passagem: 20, noite: [15, 45], troca: 0.5,
    lugares: {
      trilha: {
        sol: 0xffd9a2, forca: 5.6, de: [-4, 11, 13], maciez: 3, ceu: 0xc8d8f0, chao: 0xa89a70, ambiente: 2.2, fundo: 0x9fae72, lampiao: 9, heroi: 0, realce: 0.05, exposicao: 1,
        nevoa: 0xe9d9a8, longe: 0.22, baixa: 0, bruma: 0, borda: 0.1, clarao: 0x5a3c12, manchas: 0.25, raios: 0.1,
        borboleta: 1, folha: 0.12, poeira: 0.3, agulha: 0, vagalume: 0, cinza: 0,
      },
      clareira: {
        sol: 0xfff0cc, forca: 4.6, de: [-7, 19, 12], maciez: 2, ceu: 0xc6dcf2, chao: 0x7d8a5c, ambiente: 2.0, fundo: 0x7fa05c, lampiao: 5, heroi: 0, realce: 0.05, exposicao: 1,
        nevoa: 0xe2edc0, longe: 0.12, baixa: 0, bruma: 0, borda: 0.08, clarao: 0x2a2410, manchas: 0.9, raios: 0.12,
        borboleta: 0.6, folha: 0.7, poeira: 1, agulha: 0, vagalume: 0, cinza: 0,
      },
      pinhal: {
        sol: 0xd4e6b8, forca: 1.5, de: [-9, 15, 9], maciez: 3, ceu: 0x86b8b4, chao: 0x31504a, ambiente: 2.2, fundo: 0x1d3a36, lampiao: 10, heroi: 4, realce: 0.15, exposicao: 1,
        nevoa: 0x5f8f88, longe: 0.45, baixa: 0.16, bruma: 0.3, borda: 0.3, clarao: 0x04120e, manchas: 0.75, raios: 0.2,
        borboleta: 0, folha: 0, poeira: 0.15, agulha: 1, vagalume: 0.8, cinza: 0,
      },
      arco: {
        sol: 0xb4c4da, forca: 1.1, de: [-8, 16, 10], maciez: 4, ceu: 0x8c9db6, chao: 0x474b57, ambiente: 1.6, fundo: 0x2b3442, lampiao: 14, heroi: 7, realce: 0.25, exposicao: 1,
        nevoa: 0x66748a, longe: 0.65, baixa: 0.22, bruma: 0.5, borda: 0.42, clarao: 0x000000, manchas: 0, raios: 0,
        borboleta: 0, folha: 0, poeira: 0, agulha: 0, vagalume: 0, cinza: 0.8,
      },
      cripta: {
        sol: 0x7f98cc, forca: 0.4, de: [-7, 16, 11], maciez: 4, ceu: 0x4a5c80, chao: 0x1b2230, ambiente: 0.75, fundo: 0x080d16, lampiao: 13, heroi: 14, realce: 0.4, exposicao: 1,
        nevoa: 0x1f2c44, longe: 0.8, baixa: 0.2, bruma: 0.45, borda: 0.6, clarao: 0x000000, manchas: 0, raios: 0,
        borboleta: 0, folha: 0, poeira: 0, agulha: 0, vagalume: 0, cinza: 0.4,
      },
    },
  },
  // capa do herói (ajustes da praça do sino). vento: quanto o ar levanta; peso: gravidade; onda: ondulação;
  // forma: quanto guarda o corte; folga: distância do corpo / altura; suave: rapidez com que sente a mudança de velocidade
  capa: { vento: 1, peso: 1, onda: 1, forma: 1, folga: 0.0147, suave: 8 },
  modelo: 'assets/tanker.glb',
  // peças na mão do herói. pos e giro: encaixe no osso (saem de .claude/outputs/golpe-espada/scripts/comum.py)
  armas: {
    golpes: 'assets/tanker-golpes.glb',
    espada: { url: 'assets/tanker-espada.glb', osso: 'mixamorigRightHand', pos: [-0.031, 0.071, -0.013], giro: [0.50153, 0.71625, 0.27832, 0.39748] },
    escudo: { url: 'assets/tanker-escudo.glb', osso: 'mixamorigLeftForeArm', pos: [0.008, 0.17, -0.06], giro: [0, 1, 0, 0] },
  },
  // só desenho. entra/sai: rapidez da mistura (1/s); trava: parada da lâmina ao acertar (s); recuo: quanto o lobo cede (m)
  golpe: { entra: 38, sai: 11, troca: 14, trava: 0.04, recuo: 0.13, rastro: { base: 0.5, ponta: 0.84, dura: 0.085, forca: 0.32 } },
  teste: { desenho: [1920, 1080], bonecos: 50, aquecimento: 3, duracao: 60, colunas: 10, espacoX: 2.0, espacoY: 2.3, volta: 0.55, teto60: 16.7, teto30: 33.3 },
};
