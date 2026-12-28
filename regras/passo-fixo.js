// Acumula o tempo dos quadros e chama a regra em passos iguais. Devolve a fração que sobrou (para suavizar o desenho).
export function criaPassoFixo(dt, maximo) {
  let sobra = 0;
  return (tempo, regra) => {
    sobra = Math.min(sobra + Math.max(0, tempo), dt * maximo);
    while (sobra >= dt - 1e-9) { regra(dt); sobra -= dt; }
    return Math.max(0, sobra / dt);
  };
}
