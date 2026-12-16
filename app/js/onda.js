// onda.js — hover com onda de pixels: a cor cresce em dither (Bayer 8×8) a partir do ponto onde o
// mouse entrou, e recolhe quando sai. Padrão para botões e listas clicáveis.
// Só interface: nunca em foto ou vídeo. Com movimento reduzido, vira uma transição simples de cor.
import { bayer } from './dither.js';
import { movimentoReduzido } from './util.js';

const SELETOR = '.botao:not([disabled]), .lista-clicavel > li > a, .placar__item';
const CELULA = 4;      // tamanho do "pixel" da onda, em px de tela
const DURACAO = 420;   // ms
const expoOut = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

const estados = new WeakMap();

function pintar(st) {
  const { g, W, H, ox, oy, cor } = st;
  const t = st.t;
  g.clearRect(0, 0, W, H);
  if (t <= 0) return;
  g.fillStyle = cor;
  const max = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) || 1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - ox, y - oy) / max + (bayer(x, y) - 0.5) * 0.34;
      if (d < t * 1.42 - 0.2) g.fillRect(x, y, 1, 1);
    }
  }
}

function animar(st, alvo) {
  cancelAnimationFrame(st.raf);
  const de = st.t, ini = performance.now();
  const passo = (agora) => {
    const k = expoOut(Math.min(1, (agora - ini) / DURACAO));
    st.t = de + (alvo - de) * k;
    pintar(st);
    if (k < 1) st.raf = requestAnimationFrame(passo);
    else if (alvo === 0) st.cv.remove();
  };
  st.raf = requestAnimationFrame(passo);
}

function entrar(no, ev) {
  const r = no.getBoundingClientRect();
  if (!r.width || !r.height) return;
  let st = estados.get(no);
  if (!st || !st.cv.isConnected) {
    const cv = document.createElement('canvas');
    cv.className = 'onda';
    cv.setAttribute('aria-hidden', 'true');
    no.prepend(cv);
    st = { cv, g: cv.getContext('2d'), t: 0, raf: 0 };
    estados.set(no, st);
  }
  st.W = st.cv.width = Math.ceil(r.width / CELULA);
  st.H = st.cv.height = Math.ceil(r.height / CELULA);
  st.ox = (ev.clientX - r.left) / CELULA;
  st.oy = (ev.clientY - r.top) / CELULA;
  st.cor = getComputedStyle(no).getPropertyValue('--onda').trim() || '#c2f58a';
  no.classList.add('onda-ativa');
  animar(st, 1);
}

function sair(no, ev) {
  const st = estados.get(no);
  no.classList.remove('onda-ativa');
  if (!st) return;
  const r = no.getBoundingClientRect();
  if (ev) { st.ox = (ev.clientX - r.left) / CELULA; st.oy = (ev.clientY - r.top) / CELULA; }
  animar(st, 0);
}

export function iniciarOnda() {
  if (movimentoReduzido() || !matchMedia('(hover: hover)').matches) {
    document.documentElement.classList.add('sem-onda');
    return;
  }
  document.addEventListener('pointerover', (ev) => {
    const no = ev.target.closest?.(SELETOR);
    if (!no || no.contains(ev.relatedTarget)) return;
    entrar(no, ev);
  });
  document.addEventListener('pointerout', (ev) => {
    const no = ev.target.closest?.(SELETOR);
    if (!no || no.contains(ev.relatedTarget)) return;
    sair(no, ev);
  });
  // Ao trocar de aba ou abrir painel, nada fica pintado por engano.
  addEventListener('hashchange', () => document.querySelectorAll('.onda-ativa').forEach((n) => sair(n)));
}
