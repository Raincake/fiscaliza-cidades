// hero.js — a pergunta que vira filtro: o topo de cada tema e de cada aba.
// A pessoa troca as palavras da pergunta; o número, a frase, a fonte e o gráfico mudam juntos. O detalhe vem embaixo.
// Poucas coisas no topo: pergunta, número, uma frase, a fonte e uma ação.
import { el, link, movimentoReduzido } from './util.js';
import { selo, seloComAviso } from './selo.js';
import { aoTerLargura } from './graficos.js';

/**
 * cfg.id        id do título (aria-labelledby da seção)
 * cfg.kicker    nome do tema ou da aba
 * cfg.frase()   pedaços da pergunta: texto ou { rotulo, itens: [[valor, texto]], valor, ao(valor) }
 * cfg.dados()   { numero, unidade, texto, forca, ficha, fonte: {titulo, url}, ambar, acao: [texto, href], extra }
 * cfg.grafico(alvo, primeira)  desenha ao lado (opcional); é chamado de novo quando a largura muda
 */
export function hero(cfg) {
  const titulo = el('h2', { class: 'pergunta', id: cfg.id, tabindex: '-1' });
  const numero = el('p', { class: 'hero__numero' }), texto = el('p', { class: 'hero__texto' }), fonte = el('div', { class: 'hero__fonte' }), acao = el('a', { class: 'botao botao--primario' }), extra = el('div', { class: 'hero__extra' });
  const vaga = cfg.grafico ? el('div', { class: 'hero__grafico g' }) : null;
  const no = el('header', { class: 'hero' + (vaga ? ' hero--duplo' : '') },
    el('p', { class: 'kicker' }, cfg.kicker, cfg.aviso ? el('span', { class: 'estado-tema' }, cfg.aviso) : null),
    titulo, el('div', { class: 'hero__corpo' }, el('div', { class: 'hero__lado' }, el('div', { 'aria-live': 'polite', 'aria-atomic': 'true' }, numero, texto), el('div', { class: 'hero__pe' }, acao, fonte), extra), vaga));

  function frase() {
    const foco = titulo.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    // O texto visível quebra linha como texto comum; o <select> de verdade fica por cima, invisível e com foco visível.
    const pedacos = cfg.frase(), nos = [];
    pedacos.forEach((p, i) => {
      if (typeof p === 'string') { if (!(p.length < 3 && typeof pedacos[i - 1] === 'object')) nos.push(p); return; }
      const escolhido = p.itens.find(([v]) => String(v) === String(p.valor)) || p.itens[0], fim = typeof pedacos[i + 1] === 'string' && pedacos[i + 1].length < 3 ? pedacos[i + 1] : null;
      const s = el('select', { 'aria-label': p.rotulo }, p.itens.map(([v, t]) => el('option', { value: v, selected: v === escolhido[0] }, t)));
      s.addEventListener('change', () => { p.ao(s.value); atualizar(); });
      nos.push(el('span', { class: 'troca' }, el('span', { 'aria-hidden': 'true' }, el('u', {}, escolhido[1]), el('i', {})), s, fim));
    });
    titulo.replaceChildren(...nos);
    if (foco) [...titulo.querySelectorAll('select')].find((s) => s.getAttribute('aria-label') === foco)?.focus({ preventScroll: true });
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
