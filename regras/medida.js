// Contas do teste de desempenho. Entrada: tempos de quadro em milissegundos.
export function resume(tempos) {
  const t = [...tempos].sort((a, b) => a - b), n = t.length, soma = t.reduce((a, b) => a + b, 0);
  const percentil = (p) => (n ? t[Math.max(0, Math.ceil(p * n) - 1)] : 0);
  return { quadros: n, fps: soma ? (n * 1000) / soma : 0, p50: percentil(0.5), p95: percentil(0.95), pior: n ? t[n - 1] : 0 };
}
