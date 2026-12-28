// Mapa de teste de 40 x 40 m. Cada bloco: centro (x, z), largura em x, profundidade em z, altura.
const muro = (x, z, larg, prof, alt = 1.6) => ({ tipo: 'muro', x, z, larg, prof, alt });
const caixa = (x, z, lado = 1) => ({ tipo: 'caixa', x, z, larg: lado, prof: lado, alt: lado });

export const MAPA = {
  metade: 20,
  inicio: { x: 0, z: 0 },
  // ponto de origem de cada lobo: os dois primeiros juntos, o terceiro atrás do muro comprido.
  // 'manso' só revida se apanhar (spec 05; quais são é provisório)
  lobos: [[-3.2, 7.6], [-2.1, 8.2], [0, -4.8, 'manso'], [9, 1.5, 'manso'], [-7.5, -6], [5.5, -11]],
  blocos: [
    // muro comprido, para contornar
    muro(-0.5, -3.5, 7, 0.6),
    // beco: dois muros compridos e o fundo fechado
    muro(4.7, 2.5, 0.6, 8), muro(6.9, 2.5, 0.6, 8), muro(5.8, -1.8, 2.8, 0.6),
    // lugar fechado, sem passagem
    muro(-7, 1, 5, 0.6), muro(-7, 5.4, 5, 0.6), muro(-9.2, 3.2, 0.6, 3.8), muro(-4.8, 3.2, 0.6, 3.8),
    // canto em L e muros soltos
    muro(-9, -9, 8, 0.6), muro(-12.7, -5.7, 0.6, 6),
    muro(10, -8, 0.6, 9), muro(1, 12, 10, 0.6), muro(-13, 11, 0.6, 7),
    caixa(2.2, 2.0), caixa(-2.6, 2.6, 0.8), caixa(-2.2, -6.8), caixa(-1.1, -7.1, 0.8),
    caixa(9, 6), caixa(10.1, 6.3, 0.8), caixa(12, -1, 1.2), caixa(-14, 0), caixa(4, 16), caixa(14, 13, 1.4), caixa(-6, 15),
  ],
};
