// Que clima vale em cada ponto do mapa (spec 20): só a mistura, sem luz nem desenho.
export const CLIMAS = ['trilha', 'clareira', 'pinhal', 'arco', 'cripta'];

const suave = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Pesos na ordem de CLIMAS, que somam 1; null em mapa sem clima.
// Cada divisa passa aos poucos; a noite cresce perto da porta, venha o herói de onde vier.
export function climaEm(mapa, { passagem, noite: [dentro, fora] }, x, z) {
  if (!mapa.divisas || !mapa.escada) return null;
  const { oeste, leste, norte } = mapa.divisas, meio = passagem / 2;
  const sul = suave(norte - meio, norte + meio, z), aLeste = suave(leste - meio, leste + meio, x), aOeste = 1 - suave(oeste - meio, oeste + meio, x);
  const noite = 1 - suave(dentro, fora, Math.hypot(x - mapa.escada.x, z - mapa.escada.z)), dia = 1 - noite;
  return [dia * sul * aOeste, dia * sul * (1 - aOeste) * (1 - aLeste), dia * sul * (1 - aOeste) * aLeste, dia * (1 - sul), noite];
}

// Leva a mistura desenhada até a do lugar: em um segundo anda a fração "troca" do que falta. Sem mistura ainda, começa nela.
export function passoClima(agora, alvo, dt, troca) {
  if (!agora || !alvo) return alvo && [...alvo];
  const k = 1 - (1 - troca) ** dt;
  return agora.map((v, i) => v + (alvo[i] - v) * k);
}
