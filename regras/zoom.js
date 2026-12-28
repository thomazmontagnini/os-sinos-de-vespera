// Distância da câmera: o scroll, a descida até a frente do herói (spec 11) e a volta ao normal. Sem tela nem three.js.
export function aplicaZoom(distancia, rolagem, { min, max, rolagem: k }) {
  const nova = distancia * Math.exp((Number.isFinite(rolagem) ? rolagem : 0) * k);
  return Math.min(max, Math.max(min, nova));
}

const suave = (t) => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v); };
const mistura = (a, b, t) => a + (b - a) * t;
// parte do caminho de "de" até "ate", medida como o scroll anda: em proporção, não em metros
const parte = (d, de, ate) => suave(Math.log(d / de) / Math.log(ate / de));
const escala = (cfg) => cfg.heroi.altura / cfg.perto.altura;

// o mais perto que o scroll chega com o herói parado
export const limitePerto = (cfg) => Math.min(cfg.zoom.min, cfg.perto.rosto.distancia * escala(cfg));

// Para onde a câmera olha a cada distância. De zoom.min para cima é sempre a vista do jogo.
// perto: 0 na vista do jogo, 1 do corpo inteiro para baixo; some: quanto apagar do que cobre o herói (1 já no começo da descida)
export function enquadra(cfg, distancia) {
  const { inclinacao, alvo } = cfg.camera, { corpo, rosto } = cfg.perto, e = escala(cfg), de = cfg.zoom.min;
  if (distancia >= de) return { distancia, inclinacao, alvo, perto: 0, some: 0 };
  const perto = parte(distancia, de, corpo.distancia * e), fim = parte(Math.min(distancia, corpo.distancia * e), corpo.distancia * e, rosto.distancia * e);
  return {
    distancia,
    inclinacao: mistura(inclinacao, corpo.inclinacao, perto),
    alvo: mistura(mistura(alvo, corpo.alvo * e, perto), rosto.alvo * e, fim),
    perto,
    some: Math.min(1, perto * 4),
  };
}

// distancia: a que o scroll pediu; agora: a desenhada; jogo: a última em que o herói andou ou lutou;
// volta: { de, t } enquanto a câmera sobe sozinha
export const criaVista = (cfg) => ({ distancia: cfg.zoom.inicial, agora: cfg.zoom.inicial, jogo: cfg.zoom.inicial, volta: null });

export const dePerto = (vista, cfg) => vista.distancia < cfg.zoom.min;

// põe a câmera numa distância de uma vez, sem caminho
export const poeVista = (vista, distancia) => Object.assign(vista, { distancia, agora: distancia, volta: null });

// livre: o herói está parado e a caça desligada; só assim o scroll passa de zoom.min
export function rolaVista(vista, cfg, rolagem, livre) {
  vista.distancia = aplicaZoom(vista.distancia, rolagem, livre ? { ...cfg.zoom, min: limitePerto(cfg) } : cfg.zoom);
}

// Andando, com alvo, no meio de um golpe ou morto. comando: o jogador segura tecla de andar ou Espaço
export const ocupado = (heroi, comando = false) => Boolean(comando || heroi.morto || heroi.alvo || heroi.golpe
  || heroi.estado !== 'parado' || heroi.rota.length || heroi.semBater < heroi.intervalo);

// A cada passo da regra. agiu: andou, lutou, apanhou ou morreu; cacando: a caça está ligada
export function passoVista(vista, cfg, agiu, cacando) {
  if ((agiu || cacando) && dePerto(vista, cfg)) {
    vista.volta = { de: vista.agora, t: 0 };
    vista.distancia = vista.jogo;
  } else if (agiu) vista.jogo = vista.distancia;
}

// A cada quadro: leva a distância desenhada até a pedida
export function andaVista(vista, cfg, dt) {
  if (vista.volta) {
    const v = vista.volta;
    v.t += dt;
    vista.agora = v.de * (vista.distancia / v.de) ** suave(v.t / cfg.perto.volta);
    if (v.t >= cfg.perto.volta) Object.assign(vista, { agora: vista.distancia, volta: null });
    return;
  }
  vista.agora += (vista.distancia - vista.agora) * (1 - Math.exp(-dt * cfg.camera.suave));
}
