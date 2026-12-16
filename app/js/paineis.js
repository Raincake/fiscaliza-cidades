// paineis.js — Sobre, Fontes e Ajuda por cima da página, com hash próprio (#sobre, #fontes, #ajuda/bloco).
// Voltar do navegador fecha; Esc e ✕ fecham; o foco fica preso no painel.
import { bayer, lerCor } from './dither.js';
import { movimentoReduzido } from './util.js';
import { fecharBalao } from './selo.js';

const PAINEIS = { sobre: 'Sobre', fontes: 'Fontes', ajuda: 'Ajuda' };
let construtores = {};
let quemAbriu = null;
let navegou = false;
let profundidade = 0; // quantos passos de histórico o painel criou
let atual = null;

export function lerHash() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  const [nome, bloco] = h.split('/');
  return PAINEIS[nome] ? { nome, bloco: bloco || null } : null;
}

export function iniciarPaineis(cons) {
  construtores = cons;
  const painel = document.getElementById('painel');
  painel.addEventListener('click', (e) => { if (e.target.closest('[data-fechar]')) fechar(); });
  painel.addEventListener('keydown', prenderFoco);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden) { e.preventDefault(); fechar(); } });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && lerHashDe(a.getAttribute('href')) && a.getAttribute('href') !== location.hash) { quemAbriu = quemAbriu || a; navegou = true; }
  });
  addEventListener('hashchange', aplicar);
  aplicar();
}
const lerHashDe = (h) => PAINEIS[h.replace(/^#/, '').split('/')[0]];

function aplicar() {
  const alvo = lerHash();
  if (navegou) profundidade++; else if (profundidade > 0) profundidade--;
  navegou = false;
  const painel = document.getElementById('painel');
  if (!alvo) { if (!painel.hidden) esconder(); return; }
  fecharBalao();
  const corpo = document.getElementById('painel-corpo');
  if (atual !== alvo.nome) {
    document.getElementById('painel-titulo').textContent = PAINEIS[alvo.nome];
    corpo.replaceChildren(construtores[alvo.nome]());
    corpo.scrollTop = 0;
    atual = alvo.nome;
  }
  const estavaFechado = painel.hidden;
  if (estavaFechado) {
    quemAbriu = quemAbriu || document.activeElement;
    painel.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    revelarPixel(painel.querySelector('.painel__pixel'));
  }
  requestAnimationFrame(() => {
    const destino = alvo.bloco ? corpo.querySelector(`#ajuda-${CSS.escape(alvo.bloco)}, [data-bloco="${CSS.escape(alvo.bloco)}"]`) : null;
    if (destino) { destino.scrollIntoView({ block: 'start' }); destino.focus?.({ preventScroll: true }); }
    else if (estavaFechado) painel.querySelector('.painel__caixa').focus();
  });
}

function esconder() {
  const painel = document.getElementById('painel');
  painel.hidden = true;
  document.documentElement.style.overflow = '';
  atual = null;
  const q = quemAbriu; quemAbriu = null; profundidade = 0;
  const alvo = q && document.contains(q) && q.offsetParent !== null ? q : document.getElementById('botao-menu')?.offsetParent ? document.getElementById('botao-menu') : null;
  alvo?.focus({ preventScroll: true });
}

export function fechar() {
  if (profundidade > 0) history.go(-profundidade);
  else { history.replaceState(null, '', location.pathname + location.search); esconder(); }
}

function prenderFoco(e) {
  if (e.key !== 'Tab') return;
  const caixa = document.querySelector('.painel__caixa');
  const foco = [...caixa.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter((n) => n.offsetParent !== null);
  if (!foco.length) return;
  const [pri, ult] = [foco[0], foco[foco.length - 1]];
  if (e.shiftKey && (document.activeElement === pri || document.activeElement === caixa)) { e.preventDefault(); ult.focus(); }
  else if (!e.shiftKey && document.activeElement === ult) { e.preventDefault(); pri.focus(); }
}

/** Transição: a tela se revela por pixels, com borda serrilhada e easing expo-out. */
function revelarPixel(cv) {
  if (!cv || movimentoReduzido()) return;
  const W = Math.ceil(cv.clientWidth / 16), H = Math.ceil(cv.clientHeight / 16);
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const cor = lerCor('--verde');
  const ini = performance.now(), dur = 420;
  const expoOut = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
  (function passo(agora) {
    const t = expoOut((agora - ini) / dur);
    g.clearRect(0, 0, W, H);
    g.fillStyle = cor;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const frente = x / W + (bayer(x, y) - 0.5) * 0.25; // borda serrilhada
      if (frente > t * 1.3) g.fillRect(x, y, 1, 1);
    }
    if (agora - ini < dur) requestAnimationFrame(passo); else g.clearRect(0, 0, W, H);
  })(ini);
}
