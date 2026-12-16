// cidades.js — seletor de cidades ao lado do nome. Cada cidade tem a própria página e o próprio link
// (uma cidade por cópia); o seletor só aponta para elas, abrindo na mesma aba, no mesmo tema
// e na mesma altura da página. Protótipo: a lista vem de
// cidades/indice.json e, no futuro, do repositório principal.
import { el, RAIZ, PUBLICADO, json } from './util.js';

export async function iniciarCidades(ctx, embutido) {
  const botao = document.getElementById('botao-cidades');
  const menu = document.getElementById('menu-cidades');
  if (!botao || !menu) return;
  const indice = embutido || await json(RAIZ + 'cidades/indice.json').catch(() => null);
  const cidades = indice?.cidades || [{ cidade: ctx.config.cidade, nome: ctx.config.nome_exibicao, uf: ctx.config.uf }];
  const atual = ctx.config.cidade;
  // O tema, o indicador, o período e a posição seguem para a outra cidade: o endereço é montado na hora do clique.
  const destino = (c) => {
    const p = new URLSearchParams(location.search), q = new URLSearchParams();
    if (!(PUBLICADO && c.url_publica)) q.set('cidade', c.cidade);
    for (const k of ['ver', 'periodo', 'valor']) if (p.get(k)) q.set(k, p.get(k));
    return `${PUBLICADO && c.url_publica ? c.url_publica : location.pathname}${q.toString() ? '?' + q : ''}${location.hash}`;
  };
  const ir = (c) => (e) => {
    e.currentTarget.href = destino(c);
    try { sessionStorage.setItem('fiscaliza:rolagem', JSON.stringify({ y: scrollY, h: location.hash, t: Date.now() })); } catch { /* sem memória */ }
  };
  const busca = el('input', { type: 'search', placeholder: 'Buscar cidade…', 'aria-label': 'Buscar cidade' });
  const lista = el('ul', { class: 'lista-clicavel cidades-menu__lista' }, cidades.map((c) => el('li', { dataset: { nome: `${c.nome} ${c.uf}`.toLowerCase() } },
    c.cidade === atual
      ? el('div', { class: 'linha', 'aria-current': 'page' }, el('span', { class: 'n' }, c.uf), el('span', {}, el('span', { class: 'titulo' }, c.nome), el('span', { class: 'sub' }, 'Você está aqui')), el('span', { class: 'seta' }, '●'))
      : el('a', { href: destino(c), 'data-cidade-ir': '', onclick: ir(c) }, el('span', { class: 'n' }, c.uf), el('span', {}, el('span', { class: 'titulo' }, c.nome), el('span', { class: 'sub' }, c.prototipo ? 'Vizinha, para comparar' : 'Mesmo tema')), el('span', { class: 'seta' }, '→')))));
  busca.addEventListener('input', () => {
    const q = busca.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    for (const li of lista.children) li.hidden = !!q && !li.dataset.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q);
  });
  menu.replaceChildren(
    el('div', { class: 'menu-projeto__cab' }, el('p', { class: 'kicker' }, 'Cidades'), el('button', { class: 'botao botao--pequeno', type: 'button', 'data-fechar-cidades': '' }, 'Fechar ×')),
    el('label', { class: 'campo', style: 'margin:4px 0 8px' }, el('span', {}, 'Buscar'), busca),
    lista,
    el('details', { class: 'cidades-menu__sobre' }, el('summary', {}, 'Como funciona esta lista'),
  el('p', { class: 'cidades-menu__texto' }, 'Cada cidade tem a própria página, com o próprio link, feita por quem mora lá. A ideia é ter muitas páginas independentes, não um site só para todas.'),
      el('p', { class: 'cidades-menu__texto suave' }, 'A lista tem a cidade principal e as vizinhas escolhidas para comparar. Ela vem de cidades/indice.json.')),
    el('a', { class: 'botao botao--primario botao--largo', href: '#replicar', 'data-fechar-cidades': '', style: 'margin-top:10px' }, '+ Adicionar a minha cidade', el('span', { 'aria-hidden': 'true' }, '→')),
    el('p', { class: 'suave', style: 'font-size:12px;margin:6px 0 0' }, 'Leva ao passo a passo para montar a página da sua cidade com a ajuda de uma IA.'));
  const abrir = (ab) => { menu.hidden = !ab; botao.setAttribute('aria-expanded', String(ab)); if (ab) busca.focus({ preventScroll: true }); };
  botao.addEventListener('click', (e) => { e.stopPropagation(); abrir(menu.hidden); });
  menu.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('[data-fechar-cidades]')) abrir(false); });
  document.addEventListener('click', () => { if (!menu.hidden) abrir(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { abrir(false); botao.focus(); } });
}

/** Depois de trocar de cidade, volta à mesma altura da página (só se a troca acabou de acontecer). */
export function restaurarRolagem() {
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem('fiscaliza:rolagem') || 'null'); sessionStorage.removeItem('fiscaliza:rolagem'); } catch { return; }
  if (!r || r.h !== location.hash || Date.now() - r.t > 15000) return;
  // Os gráficos ganham altura aos poucos: insiste por até 1 s e para se a pessoa rolar.
  let n = 0;
  const parar = () => { clearInterval(t); for (const ev of ['wheel', 'touchstart', 'keydown']) removeEventListener(ev, parar); };
  const t = setInterval(() => { scrollTo({ top: r.y, behavior: 'instant' }); if (++n > 16) parar(); }, 60);
  for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, parar, { passive: true });
}
