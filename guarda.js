// Guarda o progresso no navegador. O texto vem pronto da regra; aqui só se lê e grava.
const CHAVE = 'vespera.jogo.1';

export function criaGuarda(cada) {
  let ultimo = null, falta = cada, outraAba = false;
  let preso = false;                    // há um salvo que não conseguimos copiar: não gravar por cima
  const guarda = {
    falhou: false,                      // o navegador não deixa gravar (o jogo segue, sem salvar)
    le() {
      try { return ultimo = localStorage.getItem(CHAVE); } catch { guarda.falhou = true; return null; }
    },
    // Antes de gravar por cima de um salvo antigo ou que não deu para ler, guarda uma cópia dele ao lado.
    copia(nome) {
      try { localStorage.setItem(`${CHAVE}.${nome}`, ultimo); } catch { preso = guarda.falhou = true; }
    },
    // só grava se mudou
    grava(texto) {
      falta = cada;
      if (texto === ultimo || outraAba || preso) return;
      try { localStorage.setItem(CHAVE, texto); ultimo = texto; guarda.falhou = false; } catch { guarda.falhou = true; }
    },
    // chamado a cada quadro; no máximo uma gravação a cada "cada" segundos
    anda(dt, texto) {
      falta -= dt;
      if (falta <= 0) guarda.grava(texto());
    },
  };
  // Outra aba gravou enquanto esta estava escondida: ao voltar, recarrega, para não apagar o progresso mais novo.
  addEventListener('storage', (e) => { if (e.key === CHAVE && document.hidden) outraAba = true; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && outraAba) location.reload(); });
  return guarda;
}
