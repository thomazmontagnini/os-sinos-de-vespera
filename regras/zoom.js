// Distância da câmera pelo scroll, sempre dentro dos limites.
export function aplicaZoom(distancia, rolagem, { min, max, rolagem: k }) {
  const nova = distancia * Math.exp((Number.isFinite(rolagem) ? rolagem : 0) * k);
  return Math.min(max, Math.max(min, nova));
}
