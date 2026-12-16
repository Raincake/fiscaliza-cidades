// util.js — pequenas ajudas de DOM, cópia e memória do navegador.

/** Caminho até a raiz do projeto. Local: o app fica em /app/ ("../"). Publicado: o app fica na raiz ("./").
 */
export const RAIZ = document.querySelector('meta[name="fiscaliza:raiz"]')?.content ?? '../';
export const PUBLICADO = RAIZ === './';

/** Cria elemento: el('a', {href, class}, 'texto', filho…). Texto é sempre texto (nada de innerHTML com dados). */
export function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, v);
  }
  for (const f of filhos.flat()) {
    if (f === null || f === undefined || f === false) continue;
    n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return n;
}

export function link(url, texto, attrs = {}) {
  if (!url) return el('span', {}, texto);
  const interno = url.startsWith('#') || url.startsWith('../') || url.startsWith('./');
  return el('a', { href: url, ...(interno ? {} : { target: '_blank', rel: 'noopener' }), ...attrs }, texto);
}

/** "2026-10-29" → "29/10/2026"; "2026-07" → "07/2026". */
export function data(iso) {
  if (!iso) return 'data não registrada';
  const [a, m, d] = String(iso).split('-');
  return d ? `${d}/${m}/${a}` : m ? `${m}/${a}` : a;
}

export function avisar(texto) {
  const a = document.getElementById('aviso-copia');
  if (!a) return;
  a.textContent = texto;
  a.classList.add('visivel');
  clearTimeout(avisar._t);
  avisar._t = setTimeout(() => a.classList.remove('visivel'), 2200);
}

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const t = el('textarea', { 'aria-hidden': 'true', style: 'position:fixed;opacity:0' });
    t.value = texto;
    document.body.append(t);
    t.select();
    try { document.execCommand('copy'); } catch { /* sem cópia */ }
    t.remove();
  }
  avisar('Texto copiado');
}

// Memória do navegador: só conveniência; a URL sempre ganha.
export const memoria = {
  ler(chave) {
    try { return JSON.parse(localStorage.getItem(chave) || 'null'); } catch { return null; }
  },
  gravar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* bloqueado */ }
  },
};

export const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function json(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}
