// graficos.js — todos os gráficos do site, em SVG puro. Animação: GSAP. Sem d3 e sem outra biblioteca (decisão do projeto, 2026-12-15).
// Regras: cores só por token, valor escrito no gráfico, teclado quando o gráfico é clicável e tabela equivalente ao lado.
//   colunas()  poucos períodos (até 8)      linhas()  muitos períodos, 1 a 3 séries
//   barras()   comparar itens               mapaAreas()  muitos itens dentro de um total (mapa de blocos)
//   graficoCascata()  valores que se somam
import { el, movimentoReduzido } from './util.js';
import { brlCurto, num } from './calculo.js';

const NS = 'http://www.w3.org/2000/svg';
const no = (pai, tag, at = {}, texto) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(at)) if (v !== null && v !== undefined) n.setAttribute(k, v);
  if (texto !== undefined) n.textContent = texto;
  pai?.append(n);
  return n;
};
const gs = () => (movimentoReduzido() ? null : window.gsap);
const novoSVG = (alvo, W, H, at) => { alvo.replaceChildren(); return no(alvo, 'svg', { viewBox: `0 0 ${W} ${H}`, ...at }); };
/** Enter e espaço valem como clique. */
const tecla = (n, fn) => n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });

/** Chama fn quando o elemento aparece ou muda de largura (aba escondida tem largura 0). */
export function aoTerLargura(alvo, fn) {
  let antes = 0;
  new ResizeObserver(() => { const w = alvo.clientWidth; if (w && w !== antes) { const primeira = !antes; antes = w; fn(primeira); } else if (!w) antes = 0; }).observe(alvo);
}

/** Tabela de texto equivalente, num <details>. */
export function tabelaAlt(titulo, colunas, linhas) {
  return el('details', { class: 'tabela-alt' }, el('summary', {}, `Ver em tabela: ${titulo}`), tabela(titulo, colunas, linhas));
}
/** Tabela com rolagem própria. `linhas` é uma lista de listas; linha.marcada destaca. */
export function tabela(titulo, colunas, linhas) {
  return el('div', { class: 'tabela-caixa' }, colunas.length > 3 ? el('p', { class: 'tabela-dica suave' }, 'Arraste a tabela para o lado para ver tudo →') : null, el('div', { class: 'rolar-x tabela-dados', tabindex: '0', role: 'region', 'aria-label': titulo }, el('table', {},
    el('thead', {}, el('tr', {}, colunas.map((c, i) => el('th', { class: i ? 'n' : '', scope: 'col' }, c)))),
    el('tbody', {}, linhas.map((l) => el('tr', { class: l.marcada ? 'marcada' : '' }, l.map((v, i) => el(i ? 'td' : 'th', i ? { class: 'n' } : { scope: 'row' }, v))))))));
}

/** Colunas em blocos de pixel. pontos: [{p, v, txt, rotulo}]. Tocar numa coluna escolhe o período. */
export function colunas(alvo, pontos, { escolhido, aoEscolher, altura = 200, animar = true, rotulo = 'Valor por período' }) {
  const W = alvo.clientWidth, H = altura, max = Math.max(...pontos.map((p) => p.v), 0), min = Math.min(...pontos.map((p) => p.v), 0), vao = max - min || 1, casa = W / pontos.length;
  const util = H - 24 - 26 - (min < 0 ? 18 : 0), base = 26 + (max / vao) * util || H - 24; // altura do zero
  const larg = Math.min(64, casa - 16), passo = 6, foco = alvo.contains(document.activeElement) && document.activeElement.dataset.p;
  const svg = novoSVG(alvo, W, H, { role: 'group', 'aria-label': rotulo });
  pontos.forEach((p, i) => {
    const x = casa * (i + 0.5), h = (Math.abs(p.v) / vao) * util, neg = p.v < 0;
    const g = no(svg, 'g', { class: 'col', role: 'button', tabindex: '0', 'data-p': p.p, 'aria-pressed': String(p.p === escolhido), 'aria-label': `${p.rotulo || p.p}: ${p.txt}` });
    no(g, 'rect', { class: 'col__alvo', x: casa * i, width: casa, height: H });
    for (let y = 0; y < h; y += passo) { const t = Math.min(passo - 1, h - y); no(g, 'rect', { class: 'bl', x: x - larg / 2, y: neg ? base + y : base - y - t, width: larg, height: t }); }
    no(g, 'text', { class: 'g-meio g-valor', x, y: neg ? base + h + 16 : base - h - 9 }, p.txt.replace('R$ ', ''));
    no(g, 'text', { class: 'g-meio', x, y: H - 5 }, p.rotulo || p.p);
    if (aoEscolher) { g.addEventListener('click', () => aoEscolher(p.p)); tecla(g, () => aoEscolher(p.p)); }
    if (foco === p.p) g.focus({ preventScroll: true });
  });
  if (animar) gs()?.from(svg.querySelectorAll('.bl'), { opacity: 0, y: 8, duration: 0.5, ease: 'expo.out', stagger: { amount: 0.35, from: 'start' } });
}

/** Linha do tempo com muitos períodos. series: [{nome, cor, pts: [{p, v}]}]; os períodos vêm da primeira série. */
export function linhas(alvo, series, { escolhido, aoEscolher, altura = 220, animar = true, nomeP, fmt, rotulo }) {
  const W = alvo.clientWidth, H = altura, e = 8, d = series.length > 1 ? 108 : 14, base = H - 26, ps = series[0].pts.map((p) => p.p);
  const todos = series.flatMap((s) => s.pts.map((p) => p.v)), max = Math.max(...todos, 0) * 1.08, min = Math.min(...todos, 0) * 1.08, vao = max - min || 1, x = (i) => e + ((W - e - d) * i) / Math.max(1, ps.length - 1), y = (v) => base - ((v - min) / vao) * (base - 26), zero = y(0);
  const foco = alvo.contains(document.activeElement);
  const svg = novoSVG(alvo, W, H, { class: 'linha-tempo', role: 'slider', tabindex: '0', 'aria-label': rotulo, 'aria-valuemin': 0, 'aria-valuemax': ps.length - 1 });
  no(svg, 'line', { class: 'g-base', x1: 0, x2: W, y1: zero, y2: zero });
  const anual = !/-/.test(ps[0]) || new Set(ps.map((p) => p.slice(0, 4))).size === ps.length, // um período por ano, com ou sem o mês
     cada = Math.ceil((ps.length * 46) / (W - e - d)); // anos demais para a largura: escreve um a cada tantos
  const marca = (p, i) => (anual ? (ps.length - 1 - i) % cada === 0 : p.endsWith('-01') || ps.length < 9);
  ps.forEach((p, i) => { if (marca(p, i)) { no(svg, 'line', { class: 'g-base', x1: x(i), x2: x(i), y1: base, y2: base + 5 }); no(svg, 'text', { class: 'g-meio', x: x(i), y: H - 6 }, ps.length < 9 && /-/.test(p) ? nomeP(p, true) : p.slice(0, 4)); } });
  const nomes = [];
  const valores = series.map((s) => new Map(s.pts.map((p) => [p.p, p.v])));
  series.forEach((s, k) => {
    const pts = ps.map((p, i) => (valores[k].has(p) ? [x(i), y(valores[k].get(p))] : null)).filter(Boolean);
    if (!pts.length) return;
    const texto = pts.map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ');
    if (series.length === 1) no(svg, 'polygon', { points: `${pts[0][0]},${zero} ${texto} ${pts.at(-1)[0]},${zero}`, fill: s.cor, opacity: 0.12 });
    const l = no(svg, 'polyline', { points: texto, fill: 'none', stroke: s.cor, 'stroke-width': 2, 'stroke-linejoin': 'round' });
    if (animar && gs()) { const t = l.getTotalLength(); gs().fromTo(l, { strokeDasharray: t, strokeDashoffset: t }, { strokeDashoffset: 0, duration: 1, ease: 'expo.out', onComplete: () => { l.style.strokeDasharray = ''; l.style.strokeDashoffset = ''; } }); }
    if (series.length > 1) nomes.push({ nome: s.nome, y: pts.at(-1)[1] + 4 });
  });
  nomes.sort((a, b) => a.y - b.y).forEach((n, i, t) => { if (i && n.y - t[i - 1].y < 15) n.y = t[i - 1].y + 15; no(svg, 'text', { class: 'g-valor', x: W - d + 8, y: n.y }, n.nome); });
  const mira = no(svg, 'g', { class: 'mira' }), risco = no(mira, 'line', { y1: 16, y2: base }), bolas = series.map((s) => no(mira, 'circle', { r: 5, fill: s.cor })), txt = no(mira, 'text', { class: 'g-meio g-valor', y: 11 });
  let i0 = Math.max(0, ps.indexOf(escolhido));
  const mostrar = (i) => {
    risco.setAttribute('x1', x(i)); risco.setAttribute('x2', x(i));
    bolas.forEach((b, k) => { const v = valores[k].get(ps[i]); b.style.display = v === undefined ? 'none' : ''; if (v !== undefined) { b.setAttribute('cx', x(i)); b.setAttribute('cy', y(v)); } });
    const v = valores[0].get(ps[i]);
    txt.textContent = `${nomeP(ps[i], true)}: ${v === undefined ? 'não publicado' : fmt(v)}`;
    txt.setAttribute('x', Math.min(Math.max(x(i), 60), W - 64));
    svg.setAttribute('aria-valuenow', i); svg.setAttribute('aria-valuetext', series.map((s, k) => `${series.length > 1 ? s.nome + ', ' : ''}${nomeP(ps[i])}: ${valores[k].has(ps[i]) ? fmt(valores[k].get(ps[i])) : 'não publicado'}`).join('; '));
  };
  const onde = (ev) => { const r = svg.getBoundingClientRect(); return Math.max(0, Math.min(ps.length - 1, Math.round((((ev.clientX - r.left) * W) / r.width - e) / (W - e - d) * (ps.length - 1)))); };
  svg.addEventListener('pointermove', (ev) => mostrar(onde(ev)));
  svg.addEventListener('pointerleave', () => mostrar(i0));
  svg.addEventListener('click', (ev) => aoEscolher?.(ps[onde(ev)]));
  svg.addEventListener('keydown', (ev) => {
    const j = { ArrowRight: i0 + 1, ArrowUp: i0 + 1, ArrowLeft: i0 - 1, ArrowDown: i0 - 1, Home: 0, End: ps.length - 1 }[ev.key];
    if (j === undefined) return;
    ev.preventDefault(); i0 = Math.max(0, Math.min(ps.length - 1, j)); mostrar(i0); aoEscolher?.(ps[i0]);
  });
  mostrar(i0);
  if (foco) svg.focus({ preventScroll: true });
}

/** Barras horizontais, em HTML. itens: [{nome, pct, txt, aqui, ao}]. */
export function barras(itens) {
  return el('ul', { class: 'barras' }, itens.map((b) => {
    const dentro = [el('span', {}, b.nome), el('b', {}, b.txt), el('i', { style: `width:${Math.max(0, Math.min(100, b.pct)).toFixed(1)}%`, 'aria-hidden': 'true' })];
    return el('li', { class: b.aqui ? 'aqui' : '' }, b.ao ? el('button', { type: 'button', 'aria-pressed': String(!!b.aqui), onclick: b.ao }, dentro) : el('div', {}, dentro));
  }));
}

// Divide um retângulo em blocos quase quadrados ("squarified treemap", Bruls, Huizing e van Wijk, 2000).
function dividir(itens, x0, y0, x1, y1) {
  const saida = new Map();
  let resto = itens.filter((d) => d.valor > 0), soma = resto.reduce((s, d) => s + d.valor, 0);
  while (resto.length) {
    const w = x1 - x0, h = y1 - y0, deitado = w < h, lado = Math.min(w, h), k = (w * h) / soma;
    let n = 0, parte = 0, melhor = Infinity, menor = Infinity, maior = 0;
    for (; n < resto.length; n++) {
      const a = resto[n].valor * k, s = parte + a, mi = Math.min(menor, a), ma = Math.max(maior, a);
      const pior = Math.max((lado * lado * ma) / (s * s), (s * s) / (lado * lado * mi));
      if (pior > melhor) break;
      melhor = pior; parte = s; menor = mi; maior = ma;
    }
    n = Math.max(1, n);
    const fundo = parte / lado || 0;
    let p = deitado ? x0 : y0;
    for (const d of resto.slice(0, n)) {
      const t = (d.valor * k) / fundo || 0;
      saida.set(d.id, deitado ? { x: p, y: y0, w: t, h: fundo } : { x: x0, y: p, w: fundo, h: t });
      p += t; soma -= d.valor;
    }
    if (deitado) y0 += fundo; else x0 += fundo;
    resto = resto.slice(n);
  }
  return saida;
}

/** Mapa de blocos: áreas e subáreas. Devolve desenhar({areas, escolhida, rotulo}); cada troca anima os blocos que ficaram. */
export function mapaAreas(alvo, { altura, formato, aoEscolher, dica }) {
  alvo.replaceChildren();
  const svg = no(alvo, 'svg', { role: 'group' }), vivos = new Map();
  const ir = (n, at, parado) => (!parado && gs() ? gs().to(n, { attr: at, duration: 0.9, ease: 'expo.out', overwrite: true }) : Object.entries(at).forEach(([k, v]) => n.setAttribute(k, v)));
  return ({ areas, escolhida, rotulo, parado }) => {
    const W = alvo.clientWidth, H = altura();
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-label', rotulo);
    const caixas = dividir(areas, 0, 0, W, H), blocos = [];
    for (const a of areas) {
      const c = caixas.get(a.id);
      if (!c) continue;
      const topo = c.h > 46 && c.w > 70 ? 22 : 0;
      blocos.push({ ...c, id: a.id, nome: a.nome, valor: a.valor, area: a.id, grupo: true, mudo: !topo });
      for (const [id, f] of dividir(a.filhos, c.x + 1, c.y + topo + 1, c.x + c.w - 1, c.y + c.h - 1)) { const d = a.filhos.find((z) => z.id === id); blocos.push({ ...f, id, nome: d.nome, valor: d.valor, area: a.id, pai: a.nome }); }
    }
    const ficam = new Set(blocos.map((d) => d.id));
    for (const [id, b] of vivos) if (!ficam.has(id)) { b.g.remove(); vivos.delete(id); }
    for (const d of blocos) {
      let b = vivos.get(d.id);
      const novo = !b;
      if (novo) {
        const g = no(svg, 'g', { transform: `translate(${d.x},${d.y})` });
        b = { g, r: no(g, 'rect', { rx: 2 }), t: no(g, 'text', { x: 7, y: 15 }), v: no(g, 'text', { x: 7, y: 31, class: 'g-valor' }) };
        g.addEventListener('pointermove', (e) => dica(b.d, e)); g.addEventListener('pointerleave', () => dica(null)); g.addEventListener('click', () => aoEscolher(b.d.area));
        if (d.grupo) { g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); tecla(g, () => aoEscolher(b.d.area)); g.addEventListener('focus', () => dica(b.d, null, g)); g.addEventListener('blur', () => dica(null)); } else g.setAttribute('aria-hidden', 'true');
        vivos.set(d.id, b);
      }
      b.d = d;
      const n = Math.floor((d.w - 14) / 6.8), nome = d.mudo || d.h < 20 || n < 5 ? '' : d.nome.length <= n ? d.nome : d.nome.slice(0, n - 1).trim() + '…';
      b.t.textContent = nome;
      b.v.textContent = nome && !d.grupo && d.h > 38 && n >= formato(d.valor).length ? formato(d.valor) : '';
      b.g.setAttribute('class', `bloco${d.grupo ? ' bloco--grupo' : ''}${escolhida === d.area ? ' bloco--sim' : ''}`);
      if (d.grupo) { b.g.setAttribute('aria-label', `${d.nome}: ${formato(d.valor)}`); b.g.setAttribute('aria-pressed', String(escolhida === d.area)); }
      ir(b.g, { transform: `translate(${d.x},${d.y})` }, novo || parado);
      ir(b.r, { width: Math.max(0, d.w - 2), height: Math.max(0, d.h - 2) }, novo || parado);
    }
    // Ordem do desenho sem mexer em quem já está no lugar certo (mexer tira o foco do teclado).
    blocos.forEach((d, i) => { const g = vivos.get(d.id).g; if (svg.children[i] !== g) svg.insertBefore(g, svg.children[i] || null); });
  };
}

/** Cascata em blocos que se empilham (valor provável acumulado). */
export function graficoCascata(alvo, linhasConta, nomes) {
  const vis = linhasConta.filter((l) => l.valor && l.valor.provavel > 0);
  if (!vis.length) { alvo.replaceChildren(el('p', { class: 'etiqueta' }, 'Nenhuma etapa com valor para empilhar.')); return null; }
  const W = 360, Hl = 34, H = vis.length * Hl + 30, passo = 6, escala = (W - 8) / Math.max(...vis.map((l) => l.acumulado.provavel));
  const svg = novoSVG(alvo, W, H, { role: 'img', 'aria-label': 'Cascata do valor provável evitável: ' + vis.map((l) => `${nomes[l.id]}, ${brlCurto(l.valor.provavel)}`).join('; ') });
  vis.forEach((l, i) => {
    const fim = l.acumulado.provavel * escala;
    for (let p = (l.acumulado.provavel - l.valor.provavel) * escala; p < fim - 0.5; p += passo) no(svg, 'rect', { class: 'px', x: p, y: i * Hl + 4, width: Math.min(passo - 1, fim - p), height: 16, fill: 'var(--verde-texto)' });
    no(svg, 'text', { x: 0, y: i * Hl + 32 }, `${nomes[l.id]} · ${brlCurto(l.valor.provavel)}`);
  });
  return svg;
}

export { num };
