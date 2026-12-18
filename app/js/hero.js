// hero.js — a pergunta que vira filtro: o topo de cada tema e de cada aba.
// A pessoa troca as palavras da pergunta; o número, a frase, a fonte e o gráfico mudam juntos. O detalhe vem embaixo.
// Poucas coisas no topo: pergunta, número, uma frase, a fonte e uma ação.
import { el, link, movimentoReduzido } from './util.js';
import { selo, seloComAviso } from './selo.js';
import { aoTerLargura } from './graficos.js';

let fechaAberto = null;
/** Palavra da pergunta que abre um menu com todas as opções à vista. Teclado: setas, Home, End, primeira letra, Enter e Esc. */
function palavra(p, depois, fim) {
  const escolhido = p.itens.find(([v]) => String(v) === String(p.valor)) || p.itens[0];
  // A última palavra, a seta e o "?" andam juntos: nada cai sozinho na linha de baixo.
  const partesT = escolhido[1].split(' '), ultima = partesT.pop(), inicio = partesT.join(' ');
  const b = el('button', { type: 'button', class: 'troca__palavra', 'data-troca': p.rotulo, 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': `${p.rotulo}: ${escolhido[1]}` }, ...(inicio ? [el('u', {}, inicio + ' ')] : []), el('span', { class: 'troca__fim' }, el('u', {}, ultima), el('i', { 'aria-hidden': 'true' }), fim));
  const abrir = () => {
    fechaAberto?.();
    const ops = p.itens.map(([v, t, sem, nota]) => el('button', { type: 'button', role: 'option', class: 'opcoes__item', tabindex: '-1', 'data-valor': v, 'aria-selected': String(v === escolhido[0]), disabled: !!sem, title: sem ? 'Sem dado publicado' : null, onclick: () => { fechar(); if (v === escolhido[0]) return b.focus({ preventScroll: true }); p.ao(v); b.focus({ preventScroll: true }); depois(); } }, t, nota ? el('small', {}, nota) : null));
    const vivas = ops.filter((o) => !o.disabled);
    const painel = el('div', { class: 'opcoes' + (p.grade ? ' opcoes--grade' : ''), style: p.grade ? `--colunas:${p.grade}` : null }, el('p', { class: 'kicker', 'aria-hidden': 'true' }, p.rotulo), el('div', { role: 'listbox', 'aria-label': p.rotulo, class: 'opcoes__lista' }, ops));
    const fora = (e) => { if (!painel.contains(e.target) && !b.contains(e.target)) fechar(); };
    const fechar = () => { painel.remove(); b.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', fora, true); removeEventListener('hashchange', fechar); if (fechaAberto === fechar) fechaAberto = null; };
    painel.addEventListener('keydown', (e) => {
      const i = vivas.indexOf(document.activeElement), g = p.grade || 1;
      const todas = ops.indexOf(document.activeElement);
      // Na grade, para cima e para baixo andam uma linha; mês sem dado é pulado.
      const vertical = (d) => { for (let k = todas + d * g; k >= 0 && k < ops.length; k += d * g) if (!ops[k].disabled) return vivas.indexOf(ops[k]); return i; };
      let j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: vivas.length - 1 }[e.key];
      if (e.key === 'ArrowDown') j = p.grade ? vertical(1) : i + 1;
      if (e.key === 'ArrowUp') j = p.grade ? vertical(-1) : i - 1;
      if (j === undefined && e.key.length === 1 && /\p{L}|\d/u.test(e.key)) { const q = [...vivas.slice(i + 1), ...vivas.slice(0, i + 1)].find((o) => o.textContent.toLowerCase().startsWith(e.key.toLowerCase())); if (q) j = vivas.indexOf(q); }
      if (j !== undefined) { e.preventDefault(); e.stopPropagation(); vivas[(j + vivas.length) % vivas.length].focus(); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); b.focus({ preventScroll: true }); }
      if (e.key === 'Tab') fechar();
    });
    b.after(painel);
    b.setAttribute('aria-expanded', 'true');
    // Nunca passa da margem da tela, dos dois lados.
    const m = 16, r = painel.getBoundingClientRect(), largura = document.documentElement.clientWidth;
    if (r.right > largura - m) painel.style.left = `${Math.max(m - r.left, largura - m - r.right)}px`;
    if (!movimentoReduzido()) window.gsap?.from(painel, { opacity: 0, y: -8, duration: 0.35, ease: 'expo.out', clearProps: 'transform,opacity' });
    document.addEventListener('pointerdown', fora, true);
    addEventListener('hashchange', fechar);
    fechaAberto = fechar;
    (ops.find((o) => o.getAttribute('aria-selected') === 'true' && !o.disabled) || vivas[0])?.focus({ preventScroll: true });
    const embaixo = painel.getBoundingClientRect().bottom - innerHeight + m;
    if (embaixo > 0) scrollBy({ top: embaixo, behavior: movimentoReduzido() ? 'instant' : 'smooth' });
  };
  b.addEventListener('click', () => (b.getAttribute('aria-expanded') === 'true' ? fechaAberto?.() : abrir()));
  b.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); abrir(); } });
  return b;
}

/** Setas acima do gráfico: período anterior e próximo. Na ponta da série a seta fica apagada, sem perder o foco. */
function passador(ler, depois) {
  const seta = (lado, sinal) => el('button', { type: 'button', class: 'passos__seta', onclick: () => { const d = ler()?.[lado]; if (d) { d.ao(); depois(); } } }, el('span', { 'aria-hidden': 'true' }, sinal));
  const antes = seta('anterior', '←'), adiante = seta('proximo', '→'), atual = el('span', { class: 'passos__atual' });
  const no = el('div', { class: 'passos', role: 'group', 'aria-label': 'Trocar o período' }, antes, atual, adiante);
  no.pintar = () => {
    const p = ler();
    no.hidden = !p;
    if (!p) return;
    atual.textContent = p.atual;
    for (const [b, d, t] of [[antes, p.anterior, 'anterior'], [adiante, p.proximo, 'próximo']]) { b.setAttribute('aria-disabled', String(!d)); b.setAttribute('aria-label', d ? `Período ${t}: ${d.nome}` : `Não há período ${t}`); }
  };
  return no;
}

/**
 * cfg.id        id do título (aria-labelledby da seção)
 * cfg.kicker    nome do tema ou da aba
 * cfg.frase()   pedaços da pergunta: texto ou { rotulo, itens: [[valor, texto, semDado, nota]], valor, ao(valor), grade }
 *               grade: número de colunas do menu (meses e anos); sem ela, o menu é uma lista
 * cfg.passos()  { atual, anterior, proximo } para as setas acima do gráfico (opcional); cada um é { nome, ao } ou null
 * cfg.dados()   { numero, unidade, texto, forca, ficha, fonte: {titulo, url}, ambar, acao: [texto, href], extra }
 * cfg.grafico(alvo, primeira)  desenha ao lado (opcional); é chamado de novo quando a largura muda
 */
export function hero(cfg) {
  const titulo = el('h2', { class: 'pergunta', id: cfg.id, tabindex: '-1' });
  const numero = el('p', { class: 'hero__numero' }), texto = el('p', { class: 'hero__texto' }), fonte = el('div', { class: 'hero__fonte' }), acao = el('a', { class: 'botao botao--primario' }), extra = el('div', { class: 'hero__extra' });
  const vaga = cfg.grafico ? el('div', { class: 'hero__grafico g' }) : null;
  const passos = cfg.passos ? passador(cfg.passos, () => atualizar()) : null;
  const no = el('header', { class: 'hero' + (vaga ? ' hero--duplo' : '') },
    el('p', { class: 'kicker' }, cfg.kicker, cfg.aviso ? el('span', { class: 'estado-tema' }, cfg.aviso) : null),
    titulo, el('div', { class: 'hero__corpo' }, el('div', { class: 'hero__lado' }, el('div', { 'aria-live': 'polite', 'aria-atomic': 'true' }, numero, texto), el('div', { class: 'hero__pe' }, acao, fonte), extra), passos ? el('div', { class: 'hero__quadro' }, passos, vaga) : vaga));

  function frase() {
    const foco = titulo.contains(document.activeElement) ? document.activeElement.dataset.troca : null;
    const pedacos = cfg.frase(), nos = [];
    pedacos.forEach((p, i) => {
      if (typeof p === 'string') { if (!(p.length < 3 && typeof pedacos[i - 1] === 'object')) nos.push(p); return; }
      const fim = typeof pedacos[i + 1] === 'string' && pedacos[i + 1].length < 3 ? pedacos[i + 1] : null;
      nos.push(el('span', { class: 'troca' }, palavra(p, atualizar, fim)));
    });
    titulo.replaceChildren(...nos);
    if (foco) titulo.querySelector(`[data-troca="${foco}"]`)?.focus({ preventScroll: true });
    passos?.pintar();
  }
  function atualizar({ quieto } = {}) {
    frase();
    const d = cfg.dados();
    no.classList.toggle('hero--ambar', !!d.ambar);
    numero.replaceChildren(...[d.numero, d.unidade ? el('small', {}, ' ' + d.unidade) : null].filter(Boolean));
    texto.replaceChildren(d.texto || '');
    fonte.replaceChildren(...[d.forca === null || d.forca === undefined ? null : (d.ficha ? seloComAviso : selo)(d.forca, d.ficha || null, { estilo: 'segmentos', ...(d.ficha ? {} : { fonte: d.fonte }) }), d.fonte?.url ? link(d.fonte.url, d.fonte.titulo + (d.fonte.url.startsWith('#') ? '' : ' ↗')) : d.fonte ? el('span', {}, d.fonte.titulo) : null].filter(Boolean));
    acao.hidden = !d.acao;
    if (d.acao) { acao.textContent = d.acao[0]; acao.setAttribute('href', d.acao[1]); }
    extra.replaceChildren(...[d.extra].flat().filter(Boolean));
    if (!quieto && !movimentoReduzido()) window.gsap?.fromTo([numero, texto], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.04, clearProps: 'transform,opacity' });
    if (vaga?.clientWidth) cfg.grafico(vaga, false);
    if (!quieto) cfg.aoMudar?.();
  }
  atualizar({ quieto: true });
  if (vaga) aoTerLargura(vaga, (primeira) => cfg.grafico(vaga, primeira));
  no.atualizar = atualizar;
  return no;
}

/** Porta do detalhe: separa o resumo da parte para quem quer ir mais fundo. */
export const detalhe = (id, ...filhos) => el('div', { class: 'detalhe', id, tabindex: '-1' }, el('h3', { class: 'detalhe__titulo' }, 'Para quem quer ir mais fundo'), ...filhos);

/** Bloco fechado: o conteúdo continua na página, atrás de um clique. */
export const dobra = (titulo, apoio, ...filhos) => el('details', { class: 'dobra' }, el('summary', {}, el('span', {}, titulo), apoio ? el('small', {}, apoio) : null), el('div', { class: 'dobra__corpo' }, ...filhos));

/** Grupo de botões em que um fica escolhido. */
export function chips(rotulo, itens, valor, ao) {
  const bs = itens.map(([v, t]) => el('button', { type: 'button', class: 'botao botao--pequeno', 'aria-pressed': String(v === valor), onclick: () => { bs.forEach((b, i) => b.setAttribute('aria-pressed', String(itens[i][0] === v))); ao(v); } }, t));
  return el('div', { class: 'chips-filtro', role: 'group', 'aria-label': rotulo }, el('span', { 'aria-hidden': 'true' }, rotulo), el('div', {}, bs));
}

/** Lista longa: mostra os primeiros `n` itens visíveis e um botão para o resto (o corte é no CSS, .curta-N). */
export function curta(lista, n, rotulo) {
  lista.classList.add('curta', `curta-${n}`);
  const b = el('button', { type: 'button', class: 'botao ver-todos', onclick: () => { lista.classList.remove('curta', `curta-${n}`); lista.querySelector(':scope > :not([hidden])')?.querySelector('a, button')?.focus({ preventScroll: true }); } }, rotulo);
  return [lista, b];
}

/** Cidade que ainda não tem esta parte: mesmo lugar do topo, sem número e sem conta. */
export const semDados = (id, kicker, texto) => el('header', { class: 'hero hero--ambar' }, el('p', { class: 'kicker' }, kicker), el('h2', { class: 'pergunta', id }, 'Ainda sem dados'),
  el('p', { class: 'hero__texto' }, texto), el('div', { class: 'hero__pe' }, el('a', { class: 'botao botao--primario', href: '#replicar' }, 'Como montar a página da cidade →')));
