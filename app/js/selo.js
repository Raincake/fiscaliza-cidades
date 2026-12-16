// selo.js — o selo de confiança: régua + número + nome curto. A cor nunca vai sozinha.
// As 5 cores dos níveis são tokens fixos (--n0 a --n4, css/base.css). O estilo da régua pode variar
// por categoria (ver docs/DESIGN-SYSTEM.md §Régua): 'sinal', 'wifi', 'meialua' ou 'segmentos'.
import { el, link, data } from './util.js';

export const SELOS = {
  4: { nome: 'Comprovado', pergunta: 'Tem documento oficial e completo?', frase: 'Documento oficial completo.' },
  3: { nome: 'Oficial, mas incompleto', pergunta: 'Tem documento, mas falta explicar?', frase: 'O documento existe, mas falta explicar origem, método ou categoria.' },
  2: { nome: 'Conferido por cidadãos', pergunta: 'Alguém de fora provou?', frase: 'Registro de cidadãos com provas para conferir (fotos, peso, data).' },
  1: { nome: 'Só falado', pergunta: 'Só disseram, sem papel?', frase: 'Dito à imprensa ou nas redes, sem documento.' },
  0: { nome: 'Não conferido', pergunta: 'Ninguém comprovou', frase: 'Ainda sem conferência. Não entra nas contas e vira pedido de informação.' },
};
export const AVISO_ORIGEM = 'divulgado sem documentação de origem';
export const ESTILOS = ['sinal', 'wifi', 'meialua', 'segmentos'];

const ON = 'currentColor';
const OFF = 'var(--linha)';

/** SVG da régua no estilo pedido. Segmentos acesos usam a cor do nível (currentColor do selo). */
export function reguaSVG(forca, estilo = 'sinal') {
  const n = Math.max(0, Math.min(4, Number(forca) || 0));
  const on = (i) => i < n;
  let corpo = '', vb = '0 0 16 14', w = 17, h = 15;
  if (estilo === 'wifi') {
    // ponto + 3 arcos
    vb = '0 0 16 14';
    corpo += `<rect x="7" y="11" width="2" height="2" fill="${on(0) ? ON : OFF}"/>`;
    const arcos = [[4, 'M5 9.5a4 4 0 0 1 6 0'], [6.5, 'M3 7a7 7 0 0 1 10 0'], [9, 'M1 4.5a10 10 0 0 1 14 0']];
    arcos.forEach(([, d], i) => { corpo += `<path d="${d}" fill="none" stroke="${on(i + 1) ? ON : OFF}" stroke-width="1.6" stroke-linecap="square"/>`; });
  } else if (estilo === 'meialua') {
    // medidor de meia-lua: 4 fatias
    vb = '0 0 20 11'; w = 22; h = 12;
    const cx = 10, cy = 10, r1 = 9, r0 = 5;
    for (let i = 0; i < 4; i++) {
      const a0 = Math.PI + (i * Math.PI) / 4 + 0.06, a1 = Math.PI + ((i + 1) * Math.PI) / 4 - 0.06;
      const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
      corpo += `<path d="M${p(r0, a0)} L${p(r1, a0)} A${r1} ${r1} 0 0 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z" fill="${on(i) ? ON : OFF}"/>`;
    }
  } else if (estilo === 'segmentos') {
    // barras coloridas horizontais
    vb = '0 0 27 6'; w = 30; h = 7;
    for (let i = 0; i < 4; i++) corpo += `<rect x="${i * 7}" y="0" width="6" height="6" rx="1" fill="${on(i) ? ON : OFF}"/>`;
  } else {
    // sinal de celular: barras verticais crescentes
    for (let i = 0; i < 4; i++) {
      const bh = 4 + i * 3;
      corpo += `<rect x="${i * 4}" y="${13 - bh}" width="3" height="${bh}" fill="${on(i) ? ON : OFF}"/>`;
    }
  }
  return `<svg class="regua regua--${estilo}" viewBox="${vb}" width="${w}" height="${h}" shape-rendering="${estilo === 'meialua' || estilo === 'wifi' ? 'geometricPrecision' : 'crispEdges'}" aria-hidden="true">${corpo}</svg>`;
}
/** Compatibilidade com o nome antigo. */
export const barrasSVG = (f) => reguaSVG(f, 'sinal');

/** HTML estático de um selo (sem clique), para legendas. */
export function seloEstatico(forca, estilo = 'sinal', compacto = false) {
  return `<span class="selo selo--fixo${compacto ? ' selo--compacto' : ''}" data-n="${forca}">${reguaSVG(forca, estilo)}<span class="selo__num">${forca}</span><span class="selo__nome">${SELOS[forca].nome}</span></span>`;
}

/**
 * Selo clicável. `ficha` (opcional) dá a fonte para o balão.
 * opções: {compacto, estilo, fonte: {titulo, url, trecho}}
 */
export function selo(forca, ficha = null, opcoes = {}) {
  if (forca === null || forca === undefined) {
    return el('span', { class: 'pilula pilula--estimativa', title: 'Estimativa: conta aberta, não é dado' }, 'Estimativa');
  }
  const s = SELOS[forca];
  const b = el('button', {
    type: 'button',
    class: 'selo' + (opcoes.compacto ? ' selo--compacto' : ''),
    'data-n': String(forca),
    'aria-label': `Confiança ${forca} de 4: ${s.nome}. Toque para ver a fonte.`,
    'aria-haspopup': 'dialog',
  });
  b.innerHTML = reguaSVG(forca, opcoes.estilo || 'sinal') + `<span class="selo__num" aria-hidden="true">${forca}</span><span class="selo__nome" aria-hidden="true">${s.nome}</span>`;
  b.addEventListener('click', (ev) => { ev.stopPropagation(); abrirBalao(b, forca, ficha, opcoes.fonte); });
  return b;
}

/** Selo + aviso quando a força for 3 ou 1. */
export function seloComAviso(forca, ficha, opcoes) {
  const frag = el('span', { class: 'selo-bloco' }, selo(forca, ficha, opcoes));
  if (forca === 3 || forca === 1) frag.append(el('span', { class: 'aviso-origem' }, AVISO_ORIGEM));
  return frag;
}

export function etiqueta(et) {
  const nomes = { oficial: 'Oficial', conta: 'Conta', imprensa: 'Imprensa', referencia: 'Referência', estimativa: 'Estimativa', falta: 'Falta', lai: 'LAI', medido: 'Medido' };
  return el('span', { class: 'pilula' + (et === 'falta' ? ' pilula--falta' : et === 'estimativa' ? ' pilula--estimativa' : '') }, nomes[et] || et);
}

// ---------- Balão ----------
let aberto = null;
function abrirBalao(alvo, forca, ficha, fonteExtra) {
  const bal = document.getElementById('balao');
  if (aberto === alvo) return fecharBalao();
  const s = SELOS[forca];
  const f = fonteExtra || ficha?.fonte;
  bal.replaceChildren(...[
    el('p', {}, el('strong', {}, `${forca} · ${s.nome}. `), s.frase),
    ficha?.afirmacao ? el('p', {}, ficha.afirmacao) : null,
    ficha?.nota ? el('p', { class: 'suave' }, ficha.nota) : null,
    f?.trecho ? el('span', { class: 'mono' }, (f.trecho_literal ? 'Trecho exato: ' : 'Trecho registrado: ') + f.trecho) : null,
    f ? el('p', { class: 'mono', style: 'background:none;padding:0' }, [f.titulo, f.publicado_em ? `publicado em ${data(f.publicado_em)}` : null, f.consultado_em ? `consultado em ${data(f.consultado_em)}` : null].filter(Boolean).join(' · ')) : null,
    el('div', { class: 'balao__acoes' },
      f?.url ? link(f.url, 'Ver o documento →') : null,
      el('a', { href: '#ajuda/selo' }, 'O que é isso?')),
  ].filter(Boolean));
  bal.hidden = false;
  const r = alvo.getBoundingClientRect();
  const larg = Math.min(360, innerWidth - 32);
  bal.style.left = Math.max(16, Math.min(r.left + scrollX, scrollX + innerWidth - larg - 16)) + 'px';
  bal.style.top = r.bottom + scrollY + 8 + 'px';
  aberto = alvo;
  alvo.setAttribute('aria-expanded', 'true');
  bal.querySelector('a')?.focus({ preventScroll: true });
}
export function fecharBalao() {
  const bal = document.getElementById('balao');
  if (!bal || bal.hidden) return;
  bal.hidden = true;
  if (aberto) { aberto.setAttribute('aria-expanded', 'false'); aberto.focus({ preventScroll: true }); }
  aberto = null;
}
document.addEventListener('click', (e) => { if (!e.target.closest('#balao')) fecharBalao(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharBalao(); });
