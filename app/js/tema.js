// tema.js — tema claro e escuro. Ordem: escolha salva > preferência do navegador > escuro.
// O <head> de cada página tem um script curto que aplica o tema antes de pintar (sem piscar).
const CHAVE = 'fiscaliza:tema';

function salvo() {
  try { const t = localStorage.getItem(CHAVE); return t === 'claro' || t === 'escuro' ? t : null; } catch { return null; }
}
function doSistema() {
  return matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro';
}
export function temaAtual() { return document.documentElement.dataset.tema || 'escuro'; }

function aplicar(t, aoMudar) {
  document.documentElement.dataset.tema = t;
  document.querySelectorAll('.botao-tema').forEach((b) => {
    b.setAttribute('aria-label', t === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro');
    b.title = b.getAttribute('aria-label');
  });
  aoMudar?.(t);
  if (aoMudar) document.dispatchEvent(new CustomEvent('fc:tema', { detail: t }));
}

/** Liga os botões de tema da página. `aoMudar` redesenha o que é pintado em canvas. */
export function iniciarTema(aoMudar) {
  aplicar(salvo() || doSistema(), null);
  document.querySelectorAll('.botao-tema').forEach((b) => b.addEventListener('click', () => {
    const novo = temaAtual() === 'escuro' ? 'claro' : 'escuro';
    try { localStorage.setItem(CHAVE, novo); } catch { /* sem memória: vale só nesta visita */ }
    aplicar(novo, aoMudar);
  }));
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (!salvo()) aplicar(doSistema(), aoMudar); });
}

/** SVG do botão: sol (no escuro, para ir ao claro) e lua (no claro). Só o ícone. */
export const ICONE_TEMA = `<svg class="sol" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 0h2v2H7zM7 14h2v2H7zM0 7h2v2H0zM14 7h2v2h-2zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1z"/></svg><svg class="lua" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M6 1h4v1H8v1H7v2H6v6h1v2h1v1h2v1h3v1H6v-1H4v-1H3v-1H2V9H1V6h1V4h1V3h1V2h2z"/></svg>`;
