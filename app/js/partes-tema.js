// partes-tema.js — duas peças que todo tema usa: a lista de indicadores ano a ano e "O que falta" por motivo.
import { el, copiar } from './util.js';
import { NOMES, MOTIVOS, antigos } from './indicadores.js';
import { nomeP, nf, emReais, soNumero, variosPorAno } from './formato.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (tag, at, ...f) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); n.append(...f); return n; };
const COR = { bom: 'bom', ruim: 'ruim', neutro: 'neutro' };
const seta = (sobe) => sv('svg', { viewBox: '0 0 10 10', width: '11', height: '11', 'aria-hidden': 'true' }, sv('path', { fill: 'currentColor', d: sobe ? 'M5 1 9.5 9H.5z' : 'M5 9 .5 1h9z' }));
const linha = (vs) => {
  const m = Math.min(...vs), vao = Math.max(...vs) - m || 1, W = 260, H = 36, q = vs.map((v, i) => [3 + (i * (W - 6)) / Math.max(1, vs.length - 1), H - 6 - ((v - m) / vao) * (H - 12)]), u = q.at(-1);
  return el('span', { class: 'ind__linha', 'aria-hidden': 'true' }, sv('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' }, sv('path', { d: 'M' + q.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L'), fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' })), el('i', { style: `top:${((u[1] / H) * 100).toFixed(1)}%` }));
};

/** A mudança do último período: com o mesmo mês do ano anterior ou, sem ele, com o ponto anterior. */
export function mudanca(f, pts) {
  const u = pts.at(-1), [a, m] = u.p.split('-'), doAno = pts.find((x) => x.p === `${a - 1}${m ? '-' + m : ''}`), ant = doAno || pts.at(-2);
  if (!ant) return null;
  const d = u.v - ant.v, sentido = NOMES[f.id]?.[2] || 0, pct = f.unidade === '%', quando = doAno ? 'em 1 ano' : `desde ${nomeP(ant.p, true)}`;
  // Porcentagem de número pequeno ou que cruza o zero engana: aí vale a diferença.
  const rel = !pct && ant.v > 0 && u.v >= 0 && (emReais(f) || ant.v >= 100);
  const txt = rel ? `${nf(Math.abs(d / ant.v) * 100, Math.abs(d / ant.v) < 0.1 ? 1 : 0)}%` : pct ? `${nf(Math.abs(d), 1)} ${nf(Math.abs(d), 1) === '1,0' || Math.abs(d) < 1 ? 'ponto' : 'pontos'}` : emReais(f) ? soNumero(f, Math.abs(d)) : nf(Math.abs(d), d % 1 ? 1 : 0);
  if (/^0(,0)?( |%|$)/.test(txt)) return { classe: COR.neutro, txt: `igual ${doAno ? 'ao ano anterior' : `a ${nomeP(ant.p, true)}`}`, sobe: null };
  return { classe: !sentido ? COR.neutro : d * sentido > 0 ? COR.bom : COR.ruim, sobe: d > 0, txt: `${txt} ${quando}` };
}

/** Todos os indicadores com mais de um período. valor(f, periodo, v) corrige pela inflação, se a pessoa pediu. Devolve null se houver menos de dois. */
export function listaIndicadores({ fichas, valor = (f, p, v) => v, marcada, tema, cidade, emReaisDe }) {
  const itens = fichas.map((f) => ({ f, pts: (f.serie || []).filter((s) => s.valor !== null && s.valor !== undefined).map((s) => ({ p: s.periodo, v: valor(f, s.periodo, s.valor) })) })).filter((x) => x.pts.length > 1);
  if (itens.length < 2) return null;
  const anos = itens.flatMap((x) => [x.pts[0].p.slice(0, 4), x.pts.at(-1).p.slice(0, 4)]).sort();
  const classes = new Set();
  const lista = el('div', { class: 'ind' }, itens.map(({ f, pts }) => {
    const [nome, apoio] = NOMES[f.id] || [f.afirmacao, ''], m = mudanca(f, pts), u = pts.at(-1), meses = variosPorAno(pts);
    if (m?.sobe !== null) classes.add(m.classe);
    // Série de muitos meses: ao abrir, o mesmo mês de cada ano. A lista completa fica no gráfico e na planilha.
    const abre = meses ? pts.filter((x) => x.p.slice(5) === u.p.slice(5)) : pts.slice(-12);
    return el('details', { class: `ind__item${f.id === marcada ? ' ind__item--marcada' : ''}` },
      el('summary', {}, el('span', { class: 'ind__nome' }, el('strong', {}, nome), apoio ? el('small', {}, apoio) : null),
        el('span', { class: `ind__cor ind__cor--${m?.classe || COR.neutro}` }, linha(pts.slice(meses ? -60 : -12).map((x) => x.v))),
        el('span', { class: 'ind__valor' }, soNumero(f, u.v), el('small', {}, nomeP(u.p, true))),
        m ? el('span', { class: `ind__muda ind__cor--${m.classe}` }, m.sobe === null ? null : seta(m.sobe), m.sobe === null ? null : el('span', { class: 'visualmente-oculto' }, m.sobe ? 'subiu ' : 'caiu '), m.txt, m.classe === COR.neutro ? null : el('span', { class: 'visualmente-oculto' }, m.classe === COR.bom ? ', melhorou' : ', piorou')) : null),
      el('div', { class: 'ind__anos' }, abre.map((x) => el('span', {}, el('small', {}, nomeP(x.p, true)), soNumero(f, x.v))), f.nota ? el('p', { class: 'suave' }, f.nota) : null));
  }));
  const legenda = (classe, txt) => (classes.has(classe) ? el('span', { class: `ind__muda ind__cor--${classe}` }, seta(true), txt) : null);
  return [el('h4', {}, 'Ano a ano, todos os indicadores'), el('p', { class: 'suave' }, `${tema} em ${cidade}, de ${anos[0]} a ${anos.at(-1)}. Toque numa linha para ver cada ano.`), lista,
    el('div', { class: 'ind__legenda' }, legenda(COR.bom, 'melhorou'), legenda(COR.ruim, 'piorou'), legenda(COR.neutro, 'mudou, sem ser bom ou ruim'),
      itens.some((x) => emReais(x.f)) ? el('span', {}, emReaisDe ? `Valores em reais de ${emReaisDe}.` : 'Valores em reais sem descontar a inflação.') : null)];
}

/** As lacunas de um tema num formato só, com os dados antigos que a própria ficha mostra. Texto solto (formato velho) entra como "cuidado ao ler". */
export const lacunasDe = (tema, X) => [...(X.lacunas || []).map((l) => (typeof l === 'string' ? { tipo: 'cuidado', texto: l } : l)), ...antigos(tema, (X.fichas || []).filter((f) => (f.forca ?? 0) >= 2))];
/** Quantas há de cada motivo, na ordem da tela. */
export const contaMotivos = (ls) => MOTIVOS.map(([id, nome]) => [nome, ls.filter((l) => l.tipo === id).length]).filter(([, n]) => n);

/** As quatro seções. `acao(lacuna)` devolve o botão do item, ou null. */
export function secoesFalta(ls, acao) {
  return el('div', { class: 'falta-secoes' }, MOTIVOS.map(([id, nome, explica, cor]) => {
    const l = ls.filter((x) => x.tipo === id);
    return !l.length ? null : el('section', { class: 'falta-secao' }, el('div', {}, el('h3', {}, el('i', { style: `background:var(${cor})`, 'aria-hidden': 'true' }), nome), el('p', {}, explica)),
      el('ul', {}, l.map((x) => el('li', { id: x.id || null, class: x.id ? 'lacuna' : null }, el('div', {}, x.titulo ? el('strong', {}, x.titulo) : null, el('p', {}, x.texto), x.prova || null), acao?.(x) || null))));
  }));
}

export const botaoCopiar = (texto, rotulo = 'Copiar pergunta') => el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => copiar(texto) }, rotulo);
