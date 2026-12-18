// estimativas.js — textos fixos da tela "Faça na sua cidade": quanto cada tema costuma gastar.
// São estimativas informativas, não dado da página. A maioria parte de coletas e testes de dezembro de 2026 em cidades de
// SP, PE e BA; onde diz "parecido", o tema não foi medido e segue um tema com o mesmo tipo de fonte.
// [tokens menor, tokens maior, minutos menor, minutos maior]; tokens em milhares.
export const CONFIGURAR = [146, 146, 10, 10];
const PRONTA = {
  orcamento: [150, 170, 3, 8], // parecido com regional e saude
  saneamento: [145, 165, 4, 9], // parecido com clima, saude e regional
  assistencia: [140, 160, 3, 7], // parecido com genero e saude
  contratos: [200, 220, 17, 39],
  seguranca: [160, 180, 4, 9], // parecido com mobilidade; só em SP
  emprego: [135, 150, 2, 5],
  educacao: [135, 150, 12, 28],
  genero: [140, 155, 3, 7],
  clima: [140, 155, 4, 9],
  demografia: [145, 165, 3, 6],
  regional: [165, 185, 4, 8],
  mobilidade: [165, 185, 4, 9],
  saude: [180, 200, 9, 20],
};
const ZERO = {
  orcamento: [220, 310, 15, 25], // parecido com regional e saude
  saneamento: [230, 350, 18, 29], // parecido com clima, saude e regional
  assistencia: [225, 340, 12, 22], // parecido com genero e saude
  urbanas: [255, 400, 18, 30], // parecido com regional
  habitacao: [210, 320, 10, 18], // parecido com demografia e mobilidade
  desigualdade: [195, 300, 8, 16], // parecido com demografia e genero
  capacitacao: [260, 400, 20, 40], // parecido com emprego e educacao
  digital: [215, 330, 12, 20], // parecido com mobilidade
  limpeza: [250, 300, 16, 17],
  contratos: [285, 400, 83, 95],
  demografia: [190, 280, 6, 12],
  seguranca: [200, 320, 10, 17],
  emprego: [210, 300, 10, 16],
  mobilidade: [215, 330, 12, 18],
  saude: [215, 305, 18, 24],
  genero: [240, 395, 10, 20],
  regional: [255, 410, 18, 29],
  clima: [270, 570, 37, 51],
  educacao: [340, 615, 42, 65],
};
export const doTema = (id, pronta) => (pronta && PRONTA[id]) || ZERO[id] || null;
export const somar = (lista) => [0, 1, 2, 3].map((i) => lista.reduce((s, e) => s + e[i], 0));

/** "190 ~ 280 mil", "830 mil ~ 1,2 milhão": a unidade só se repete quando muda. Acima de 1 milhão, uma casa; abaixo, de 5 em 5 mil. */
const faixa = ([a, b], partes) => { const [x, y] = [a, b].map(partes); return x[0] === y[0] && x[1] === y[1] ? x.join(' ') : x[1] === y[1] ? `${x[0]} ~ ${y[0]} ${y[1]}` : `${x.join(' ')} ~ ${y.join(' ')}`; };
const emTokens = (v) => { const r = Math.round(v / 5) * 5; if (r < 1000) return [String(r), 'mil']; const m = Math.round(r / 100) / 10; return [m.toLocaleString('pt-BR'), m < 2 ? 'milhão' : 'milhões']; };
/** Abaixo de 2 h, em minutos; daí em diante, em horas, de meia em meia. */
const emTempo = (v, max = v) => (v < 120 && (max < 120 || v < 60) ? [String(v), 'min'] : [(Math.round(v / 30) / 2).toLocaleString('pt-BR'), 'h']);
export const porExtenso = ([a, b, c, d]) => [faixa([a, b], emTokens), faixa([c, d], (v) => emTempo(v, d))];
