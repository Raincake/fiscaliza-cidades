// dither.js — Bayer 8×8, padrões e ícones em pixel. Só interface: nunca aplicado a foto ou vídeo
// (a camada sobre o vídeo é um desenho por cima, ver video.js).

/** Matriz Bayer 8×8 normalizada (0..1), a mesma da skill dither-chuva. */
export const BAYER8 = (() => {
  const m = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let r = 0, xx = x, yy = y;
      for (let i = 0; i < 3; i++) {
        const bx = xx % 2, by = yy % 2;
        const d = bx === 0 && by === 0 ? 0 : bx === 1 && by === 1 ? 1 : bx === 1 ? 2 : 3;
        r += d * 4 ** (2 - i);
        xx = Math.floor(xx / 2); yy = Math.floor(yy / 2);
      }
      m.push((r + 0.5) / 64);
    }
  }
  return m;
})();
export const bayer = (x, y) => BAYER8[(y & 7) * 8 + (x & 7)];

export function lerCor(nome) {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim() || '#141414';
}

/** Padrão Bayer em duas cores da paleta, como data URL (8×8 px). `nivel` = parte coberta pela cor A. */
export function padraoBayer(corA, corB, nivel = 0.5) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = bayer(x, y) < nivel ? corA : corB;
    g.fillRect(x, y, 1, 1);
  }
  return c.toDataURL();
}

/** Grava os padrões como variáveis CSS (recalcula quando o tema muda). */
export function aplicarPadroes() {
  const raiz = document.documentElement;
  const sinal = lerCor('--ambar'), papel = lerCor('--fundo');
  raiz.style.setProperty('--bayer-sinal', `url(${padraoBayer(sinal, papel, 0.72)})`);
}

// Ícones 7×7 em pixel ("#" = cor do selo, "o" = tinta, "." = vazio).
export const ICONES = {
  4: ['oooo...', 'o..oo..', 'o....o.', 'o...#.o', 'o#.#..o', 'o.#...o', 'ooooooo'], // documento com ✓
  3: ['oooo...', 'o..oo..', 'o....o.', 'o.##..o', 'o.##..o', 'o.....o', 'ooooooo'], // documento com furo
  2: ['.o.....', 'ooo.##.', '.o.#..#', 'ooo#..#', 'o.o.##.', 'o.o..#.', 'o.o...#'], // pessoa com lupa
  1: ['ooooooo', 'o.....o', 'o.#.#.o', 'o.....o', 'ooooooo', '.oo....', '.o.....'], // balão de fala
  0: ['..ooo..', '.o...o.', '.....o.', '....o..', '...o...', '.......', '...o...'], // interrogação
};

/** SVG do ícone em pixel. */
export function iconeSVG(forca, cor) {
  const linhas = ICONES[forca] || ICONES[0];
  let r = '';
  linhas.forEach((l, y) => [...l].forEach((ch, x) => {
    if (ch === 'o') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="currentColor"/>`;
    if (ch === '#') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${cor}"/>`;
  }));
  return `<svg class="selo__icone" viewBox="0 0 7 7" width="14" height="14" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}
