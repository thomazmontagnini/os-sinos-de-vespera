// Skills do Tanker (spec 16): escolher por nível, a potência P, o efeito de cada uma e quando a caça as usa sozinha.
// As recargas e o Bastião em curso ficam no herói (combate.js): morrer ou recomeçar zera. Sem desenho.
import { alcanca, cura, fere, naVista } from './combate.js';
import { escolhasDoNivel } from './progresso.js';

const EPS = 1e-9;

export const escolhasLivres = (mundo) => Math.max(0, escolhasDoNivel(mundo.cfg, mundo.progresso.nivel) - mundo.skills.length);

// Em que nível vem a próxima escolha; null se não há mais
export const proximaEscolha = (mundo) => mundo.cfg.skills.niveis.find((n) => n > mundo.progresso.nivel) ?? null;

// Um clique na lista. Vale também caído. Não há como desfazer.
export function aprende(mundo, nome) {
  if (!Object.hasOwn(mundo.cfg.skills.lista, nome) || mundo.skills.includes(nome) || escolhasLivres(mundo) < 1) return false;
  mundo.skills.push(nome);
  return true;
}

export const potencia = (mundo) => mundo.cfg.skills.base + mundo.heroi.dano;

// Dano do Giro e do Abalo, cura do Bastião. A folga cobre a conta que cairia um fio abaixo do meio (110 × 1,35).
export const valorDa = (mundo, nome) => Math.floor(potencia(mundo) * mundo.cfg.skills.lista[nome].parte + 0.5 + EPS);

export const pronta = (mundo, nome) => mundo.skills.includes(nome) && !mundo.heroi.morto && mundo.heroi.recarga[nome] <= EPS;

// Usa, pela tecla, pelo ícone ou pela caça. Não é ordem: não mexe no alvo, no passo nem no golpe em curso.
// Devolve true se gastou a recarga.
export function usa(mundo, nome) {
  if (!pronta(mundo, nome)) return false;
  const h = mundo.heroi, s = mundo.cfg.skills.lista[nome], valor = valorDa(mundo, nome);
  if (nome === 'bastiao') {
    h.recarga[nome] = s.recarga;
    h.bastiao = s.dura;
    mundo.eventos.push({ tipo: 'skill', nome });
    cura(mundo, valor);
    return true;
  }
  const acertados = mundo.lobos.filter((l) => !l.morto && alcanca(mundo, l, s.raio));
  if (nome === 'abalo' && !acertados.length) { mundo.eventos.push({ tipo: 'semAlvo' }); return false; }
  h.recarga[nome] = s.recarga;
  mundo.eventos.push({ tipo: 'skill', nome });
  for (const l of acertados) {
    if (s.atordoa) l.atordoado = s.atordoa;
    fere(mundo, l, valor);
  }
  return true;
}

// Na caça: Bastião, depois Abalo, depois Giro. soDefesa: voltando ao círculo ou precisando descansar, só o Bastião,
// porque os outros acertariam quem está quieto. Devolve true se usou uma.
export function usaSozinho(mundo, soDefesa) {
  const h = mundo.heroi, { bastiao, abalo, giro } = mundo.cfg.skills.lista;
  const ataca = (l) => !l.morto && l.alerta && naVista(mundo, h, l);
  if (pronta(mundo, 'bastiao') && h.vida < h.vidaMax * bastiao.sozinho && mundo.lobos.some(ataca)) return usa(mundo, 'bastiao');
  if (soDefesa) return false;
  const ha = (raio) => mundo.lobos.some((l) => !l.morto && (l === h.alvo || l.alerta) && alcanca(mundo, l, raio));
  if (pronta(mundo, 'abalo') && ha(abalo.sozinho)) return usa(mundo, 'abalo');
  if (pronta(mundo, 'giro') && ha(giro.sozinho)) return usa(mundo, 'giro');
  return false;
}
