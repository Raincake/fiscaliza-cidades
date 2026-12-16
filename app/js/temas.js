// temas.js — a entrada da cidade (um cartão por tema), o seletor de tema do cabeçalho e a página de cada tema.
// Estado e nomes vêm de cidades/<cidade>/temas.json; os números, de temas/<tema>.json. Nada de uma cidade fica aqui.
// Estados: "pronto" aparece; "em revisão" aparece só no site local, com aviso; "na fila" é só o nome, sem número.
import { el, link, data, copiar, json, RAIZ, PUBLICADO } from './util.js';
import { selo } from './selo.js';
import * as C from './calculo.js';
import { hero, detalhe, dobra, chips } from './hero.js';
import { colunas, linhas, barras, mapaAreas, tabela, aoTerLargura } from './graficos.js';
import { TEXTOS } from './temas-textos.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeP = (p, curto) => { const [a, m] = String(p).split('-'); return m ? (curto ? `${MESES[m - 1].slice(0, 3)}/${a.slice(2)}` : `${MESES[m - 1]} de ${a}`) : a; };
const nf = (v, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const emReais = (f) => f.unidade.startsWith('R$');
/** "R$ 1,51 bilhão" → número e unidade, para o número grande. */
export const partes = (v) => { const t = C.brlCurto(v).replace(/ /g, ' ').match(/^(-?R\$ ?[\d.,]+)\s*(.*)$/); return t ? { numero: t[1], unidade: t[2] } : { numero: C.brlCurto(v), unidade: '' }; };
const curto = (v) => (v < 0 ? '−' : '') + C.brlCurto(Math.abs(v)).replace(/ milhões| milhão/, ' mi').replace(/ bilhões| bilhão/, ' bi');
const valorTxt = (f, v) => (v === null || v === undefined ? 'sem dado' : f.unidade === 'R$/hab.' ? `R$ ${nf(v)} por morador` : emReais(f) ? curto(v) + f.unidade.replace(/^R\$/, '').replace('/mês', ' por mês') : f.unidade === '%' ? `${nf(v, 1)}%` : `${nf(v, v % 1 ? 1 : 0)} ${f.unidade.replace('t/ano', 'toneladas por ano')}`);

export const todos = (ctx) => (ctx.temas?.grupos || []).flatMap((g) => g.temas);
/** O estado que a tela pode mostrar: na página publicada, só "pronto" passa. */
export const estadoVisivel = (t) => (t.estado === 'pronto' || (t.estado === 'em revisão' && !PUBLICADO && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) ? t.estado : 'na fila');
const aberto = (ctx, t) => estadoVisivel(t) !== 'na fila' && (t.id === 'limpeza' || !!ctx.temaDados?.[t.id]);
export const hrefTema = (id) => (id === 'limpeza' ? '#dinheiro' : `#tema-${id}`);

/** Lê os arquivos dos temas que podem aparecer. `vizinhas` traz os mesmos indicadores das outras cidades, para comparar. */
export async function carregarTemas(base, e, cidade) {
  const pega = (n) => (e ? Promise.resolve(e[n] ?? null) : json(base + n + '.json').catch(() => null));
  const temas = await pega('temas');
  const lista = (temas?.grupos || []).flatMap((g) => g.temas).filter((t) => t.arquivo && estadoVisivel(t) !== 'na fila');
  const temaDados = {};
  await Promise.all(lista.map(async (t) => { const d = await pega(t.arquivo.replace(/\.json$/, '')); if (d) temaDados[t.id] = d; }));
  let vizinhas = e?.vizinhas || null;
  if (!e && lista.length) {
    const indice = await json(`${RAIZ}cidades/indice.json`).catch(() => null);
    vizinhas = {};
    await Promise.all((indice?.cidades || []).filter((c) => c.cidade !== cidade).map(async (c) => {
      const b = `${RAIZ}cidades/${c.cidade}/`, estados = await json(b + 'temas.json').catch(() => null);
      if (!estados) return;
      const v = (vizinhas[c.cidade] = { nome: c.nome, temas: {} });
      await Promise.all(estados.grupos.flatMap((g) => g.temas).filter((t) => t.arquivo && estadoVisivel(t) !== 'na fila').map(async (t) => {
        const d = await json(b + t.arquivo).catch(() => null);
        if (d) v.temas[t.id] = Object.fromEntries(d.fichas.filter((f) => TEXTOS[t.id]?.itens[f.id]).map((f) => [f.id, { valor: f.valor, serie: f.serie }]));
      }));
    }));
  }
  return { temas, temaDados, vizinhas: vizinhas || {}, areas: await pega('areas') };
}

// ---------------- Entrada da cidade ----------------
export function entrada(ctx) {
  const nome = ctx.config.nome_exibicao;
  const etiquetaEstado = (t) => (estadoVisivel(t) === 'em revisão' ? el('span', { class: 'estado-tema' }, 'em revisão') : null);
  const cartao = (t) => {
    let d;
    if (t.id === 'limpeza') d = ctx.limpeza; else { const x = ctx.temaDados[t.id], f = x.fichas.find((z) => z.id === x.destaque.ficha); d = { numero: x.destaque.numero, frase: x.destaque.frase, fonte: f?.fonte?.titulo.replace(/ · /g, ', '), forca: f?.forca }; }
    return el('a', { class: 'cartao-tema', href: hrefTema(t.id) }, el('span', { class: 'kicker' }, t.nome, etiquetaEstado(t)), el('strong', { class: d.ambar ? 'ambar' : '' }, d.numero), el('span', {}, d.frase), el('small', {}, d.fonte, d.forca !== undefined ? `, nível ${d.forca}` : ''));
  };
  const ab = todos(ctx).filter((t) => aberto(ctx, t)).sort((a, b) => (b.id === 'limpeza') - (a.id === 'limpeza'));
  const fila = todos(ctx).filter((t) => !aberto(ctx, t));
  return el('div', { class: 'entrada' },
    el('h2', { class: 'entrada__titulo', id: 't-cidade' }, `O que você quer saber de ${nome}?`),
    el('p', { class: 'suave' }, 'Cada tema começa com um número e a fonte dele. Escolha um para ver o resto.'),
    ab.length ? el('div', { class: 'cartoes-tema' }, ab.map(cartao)) : el('p', { class: 'cartao cartao--ambar', style: 'margin:24px 0' }, el('span', {}, el('strong', {}, 'Ainda sem dados. '), 'Nenhum tema desta cidade foi pesquisado. Os temas aparecem aqui quando ficarem prontos. ', el('a', { href: '#replicar' }, 'Como montar a página da cidade →'))),
    fila.length ? el('p', { class: 'suave entrada__fila' }, el('strong', {}, 'Na fila, ainda sem pesquisa: '), fila.map((t) => t.nome.toLowerCase()).join(', '), '.') : null,
    el('div', { class: 'acoes' }, ctx.limpeza && !ctx.limpeza.ambar ? el('a', { class: 'botao', href: '#parte-1' }, 'Começar pela história do lixo →') : null, el('a', { class: 'botao', href: '#comparar' }, 'Comparar cidades →')));
}

// ---------------- Cabeçalho: seletor de tema ----------------
export function iniciarSeletor(ctx) {
  const botao = document.getElementById('botao-temas'), painel = document.getElementById('menu-temas'), nome = document.getElementById('tema-atual');
  if (!ctx.temas) { botao.hidden = true; return; }
  const linha = (t) => el('li', {}, aberto(ctx, t)
    ? el('a', { href: hrefTema(t.id), 'data-tema-id': t.id }, el('span', {}, t.nome), el('small', { class: estadoVisivel(t) === 'pronto' ? 'pronto' : 'revisao' }, estadoVisivel(t)))
    : el('span', { class: 'na-fila' }, el('span', {}, t.nome), el('small', {}, 'na fila')));
  painel.replaceChildren(el('div', { class: 'menu-temas__grade' }, ctx.temas.grupos.map((g) => el('div', {}, el('h2', {}, g.nome), el('ul', {}, g.temas.map(linha))))),
    el('p', { class: 'menu-temas__pe' }, el('a', { href: '#cidade' }, `Todos os temas de ${ctx.config.nome_exibicao} →`)));
  const abrir = (ab, foco) => { painel.hidden = !ab; botao.setAttribute('aria-expanded', String(ab)); if (ab) (painel.querySelector('[aria-current]') || painel.querySelector('a'))?.focus({ preventScroll: true }); else if (foco) botao.focus(); };
  botao.addEventListener('click', (e) => { e.stopPropagation(); abrir(painel.hidden); });
  painel.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('a')) abrir(false); });
  document.addEventListener('click', () => abrir(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden) abrir(false, true); });
  painel.addEventListener('keydown', (e) => { // setas passam pelos temas abertos
    const as = [...painel.querySelectorAll('a')], i = as.indexOf(document.activeElement), j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: as.length - 1 }[e.key];
    if (i >= 0 && j !== undefined) { e.preventDefault(); as[(j + as.length) % as.length].focus(); }
  });
  document.addEventListener('fc:aba', (e) => {
    const t = todos(ctx).find((x) => x.id === e.detail.tema);
    nome.textContent = t ? t.nome : 'Escolher';
    painel.querySelectorAll('[data-tema-id]').forEach((a) => (a.dataset.temaId === t?.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  });
}

// ---------------- Página de um tema ----------------
/** Lê e grava na URL o indicador, o período e a correção do tema aberto, sem mexer no resto do endereço. */
const daURL = () => { const p = new URLSearchParams(location.search); return { ind: p.get('ver'), per: p.get('periodo'), real: p.get('valor') === '2025' }; };
export function gravarURL(o) {
  const p = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries({ ver: o?.ind, periodo: o?.per, valor: o?.real ? '2025' : null })) if (v) p.set(k, v); else p.delete(k);
  history.replaceState(history.state, '', `${location.pathname}${p.toString() ? '?' + p : ''}${location.hash}`);
}

function baixar(nome, linhasCSV) {
  const t = linhasCSV.map((l) => l.map((v) => { const s = String(v ?? '').replace(/"/g, '""'); return /[;"\n]/.test(s) ? `"${s}"` : s; }).join(';')).join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob(['﻿' + t], { type: 'text/csv;charset=utf-8' })), download: nome });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

let caixaDica = null;
/** Balão curto que acompanha o ponteiro (ou fica no bloco, no teclado). */
function dica(d, ev, alvo) {
  if (!d) { caixaDica?.remove(); caixaDica = null; return; }
  if (!caixaDica) document.body.append(caixaDica = el('div', { class: 'dica', 'aria-hidden': 'true' }));
  caixaDica.textContent = `${d.pai ? d.pai + ', ' : ''}${d.nome}: ${curto(d.valor)}`;
  const r = alvo?.getBoundingClientRect(), x = ev ? ev.clientX + 12 : r.left + 8, y = ev ? ev.clientY + 14 : r.top + 26;
  caixaDica.style.left = Math.max(8, Math.min(x, innerWidth - caixaDica.offsetWidth - 8)) + 'px';
  caixaDica.style.top = y + 'px';
}

export function paginaTema(ctx, t) {
  const X = ctx.temaDados[t.id], nome = ctx.config.nome_exibicao, cidade = ctx.config.cidade;
  const fichas = X.fichas.filter((f) => (f.forca ?? 0) >= 2); // nível 1 e 0 não entram em número, gráfico nem tabela
  const T = TEXTOS[t.id] || { antes: 'Qual é o número de ', itens: Object.fromEntries(fichas.map((f) => [f.id, f.afirmacao[0].toLowerCase() + f.afirmacao.slice(1)])), acao: 'Ver os números ↓' };
  const opcoes = Object.entries(T.itens).filter(([id]) => fichas.some((f) => f.id === id && f.valor !== null));
  const ini = location.hash === `#tema-${t.id}` ? daURL() : {};
  const S = { ind: opcoes.some(([id]) => id === ini.ind) ? ini.ind : opcoes.some(([id]) => id === X.destaque.ficha) ? X.destaque.ficha : opcoes[0][0], per: ini.per || null, real: !!ini.real, ano: 'tudo', tres: true, area: null };
  const ipca = X.extra?.ipca_dezembro, fim = ipca && Object.keys(ipca).sort().at(-1);
  const corr = (f, p, v) => (S.real && ipca?.[p] && f.unidade === 'R$' ? v * (ipca[fim] / ipca[p]) : v);
  const ficha = () => fichas.find((f) => f.id === S.ind);
  const serie = (f = ficha()) => (f.serie || []).filter((s) => s.valor !== null && s.valor !== undefined).map((s) => ({ p: s.periodo, v: corr(f, s.periodo, s.valor) }));
  const acerta = () => { const s = serie(); S.per = s.length ? (s.some((x) => x.p === S.per) ? S.per : s.at(-1).p) : null; };
  acerta();
  const padrao = JSON.stringify([X.destaque.ficha, serie(fichas.find((f) => f.id === X.destaque.ficha)).at(-1)?.p || null, false]);
  const mensal = () => /-/.test(S.per || '');
  const meu = () => location.hash === `#tema-${t.id}` || document.getElementById(`aba-tema-${t.id}`)?.contains(document.getElementById(location.hash.slice(1)));
  const salvar = () => { if (meu()) gravarURL(JSON.stringify([S.ind, S.per, S.real]) === padrao ? null : S); };
  document.addEventListener('fc:aba', (e) => { if (e.detail.nome === `tema-${t.id}`) salvar(); });
  const vizinhas = () => Object.entries(ctx.vizinhas).filter(([, c]) => c.temas[t.id]?.[S.ind]).map(([id, c]) => ({ id, nome: c.nome, f: { ...ficha(), ...c.temas[t.id][S.ind] } }));
  const escolherP = (p) => { S.per = p; topo.atualizar(); };

  // A fonte do ano escolhido é o mesmo relatório do Tesouro, com o ano trocado no endereço.
  const fonteDe = (f) => ({ ...f.fonte, titulo: f.fonte.titulo.replace(/ · /g, ', '), url: f.serie && S.per && !mensal() ? f.fonte.url.replace(/an_exercicio=\d{4}/, `an_exercicio=${S.per}`) : f.fonte.url });
  function dados() {
    const f = ficha(), s = serie(), i = s.findIndex((x) => x.p === S.per), v = i >= 0 ? s[i].v : f.valor;
    const ant = mensal() ? s.find((x) => x.p === `${S.per.slice(0, 4) - 1}${S.per.slice(4)}`) : s[i - 1];
    const pct = f.unidade === '%', n = emReais(f) ? partes(v) : pct ? { numero: nf(v), unidade: 'de cada 100' } : { numero: nf(v), unidade: '' };
    let texto = '';
    if (ant && ant.v) {
      const d = (v / ant.v - 1) * 100, quando = nomeP(ant.p), infl = f.unidade === 'R$' && ipca ? (S.real ? ', já descontada a inflação' : ', sem descontar a inflação') : '';
      texto = Math.abs(d) < 1 ? `Quase igual a ${quando}${infl}.` : `${nf(Math.abs(d))}% a ${d > 0 ? 'mais' : 'menos'} que em ${quando}${infl}.`;
    } else if (!s.length) { const o = vizinhas(); if (o.length) texto = o.map((c) => `Em ${c.nome}, ${pct ? nf(c.f.valor) : valorTxt(f, c.f.valor)}`).join('. ') + '.'; } else texto = 'É o começo da série: não há período anterior para comparar.';
    // Repasses internos: dinheiro que um órgão da prefeitura paga a outro. A pessoa precisa saber se o total conta isso.
    const ri = f.repasses, interno = ri?.serie.find((x) => x.periodo === S.per)?.valor;
    if (interno) texto += ` ${ri.incluidos ? 'Inclui' : 'Ficam de fora'} ${curto(corr(f, S.per, interno))} que um órgão da prefeitura paga a outro.`;
    const u = fonteDe(f);
    return { ...n, texto, forca: f.forca, ficha: { ...f, fonte: u }, fonte: u, acao: [T.acao, `#detalhe-${t.id}`] };
  }
  const barrasCidades = () => barras([{ nome, f: ficha(), aqui: true }, ...vizinhas()].sort((a, b) => b.f.valor - a.f.valor).map((c, i, l) => ({ nome: c.nome, aqui: c.aqui, txt: ficha().unidade === '%' ? nf(c.f.valor) : valorTxt(ficha(), c.f.valor), pct: ficha().unidade === '%' ? c.f.valor : (c.f.valor / l[0].f.valor) * 100 })));
  const grafico = (alvo, primeira) => {
    const s = serie(), f = ficha();
    if (!s.length) return alvo.replaceChildren(barrasCidades());
    const rotulo = `${T.antes}${T.itens[S.ind]}: ${nome}`;
    if (s.length > 8) linhas(alvo, [{ nome, cor: 'var(--cid-1)', pts: s }], { escolhido: S.per, aoEscolher: escolherP, altura: 210, animar: primeira, nomeP, fmt: (v) => nf(v, f.unidade === '%' ? 1 : 0), rotulo });
    else colunas(alvo, s.map((x) => ({ ...x, txt: valorTxt(f, x.v) })), { escolhido: S.per, aoEscolher: escolherP, altura: 210, animar: primeira, rotulo });
  };

  const doDetalhe = []; // partes que se refazem quando a pergunta muda
  const vivo = (fn, classe = 'parte-detalhe') => { const n = el('section', { class: classe }); const f = () => { const c = fn(); n.hidden = !c; n.replaceChildren(...[c].flat().filter(Boolean)); }; f(); doDetalhe.push(f); return n; };
  const topo = hero({
    id: `t-tema-${t.id}`, kicker: t.nome, aviso: estadoVisivel(t) === 'em revisão' ? 'em revisão' : null, dados, grafico,
    frase: () => {
      const s = serie(), p = [T.antes, { rotulo: 'O que ver', itens: opcoes, valor: S.ind, ao: (v) => { S.ind = v; acerta(); } }];
      if (s.length && mensal()) {
        // Mês e ano em menus separados. Mês sem dado aparece apagado; ao trocar o ano, fica o mesmo mês ou o mais perto que existe.
        const [a, m] = S.per.split('-'), tem = new Set(s.map((x) => x.p)), doAno = (ano) => s.filter((x) => x.p.startsWith(ano)).map((x) => x.p);
        p.push(' em ', { rotulo: `Mês de ${a}`, grade: 3, itens: MESES.map((n, i) => { const k = `${a}-${String(i + 1).padStart(2, '0')}`; return [k, n, !tem.has(k)]; }), valor: S.per, ao: (v) => { S.per = v; } },
          ' de ', { rotulo: 'Ano', grade: 2, itens: [...new Set(s.map((x) => x.p.slice(0, 4)))].map((x) => [x, x]), valor: a, ao: (v) => { const l = doAno(v); S.per = l.includes(`${v}-${m}`) ? `${v}-${m}` : `${v}-${m}` > l.at(-1) ? l.at(-1) : l[0]; } }, '?');
      } else if (s.length) p.push(' em ', { rotulo: 'Ano', grade: 2, itens: s.map((x) => [x.p, nomeP(x.p)]), valor: S.per, ao: (v) => { S.per = v; } }, '?');
      else p.push(ficha().periodo ? ` em ${ficha().periodo}?` : '?');
      return p;
    },
    passos: () => {
      const s = serie(), i = s.findIndex((x) => x.p === S.per), ir = (x) => (x ? { nome: nomeP(x.p), ao: () => { S.per = x.p; } } : null);
      return s.length > 1 ? { atual: nomeP(S.per), anterior: ir(s[i - 1]), proximo: ir(s[i + 1]) } : null;
    },
    aoMudar: () => { if (!topo) return; salvar(); doDetalhe.forEach((f) => f()); },
  });

  const partesD = [];
  // Orçamento: correção pela inflação, mapa das áreas e tabela das áreas.
  if (ipca) partesD.push(chips('Inflação', [[false, 'Valor da época'], [true, `Em reais de ${fim}`]], S.real, (v) => { S.real = v; topo.atualizar(); }),
    el('p', { class: 'suave nota' }, `Correção pelo ${X.extra.ipca_fonte || 'IPCA, IBGE'}.`));
  if (T.areas && ctx.areas) {
    const A = ctx.areas, real = (p, v) => (S.real && ipca?.[p] ? v * (ipca[fim] / ipca[p]) : v), P = () => (A.anos.includes(S.per) ? S.per : A.anos.at(-1));
    const alvo = el('div', { class: 'g' }), titulo = el('h4', {}), intro = el('p', { class: 'suave' });
    const tab = vivo(() => [el('h4', {}, 'Quanto foi pago em cada área'), el('p', { class: 'suave' }, `${A.areas.length} áreas, de ${A.anos[0]} a ${A.anos.at(-1)}, em milhões de reais${S.real ? ` de ${fim}` : ''}. Toque num nome para ver no mapa acima.`),
      tabela('Despesa paga por área', ['Área', ...A.anos], A.areas.map((a) => Object.assign([el('button', { type: 'button', class: 'link-botao', 'aria-pressed': String(a.id === S.area), onclick: () => escolherArea(a.id) }, a.nome), ...A.anos.map((p) => (a.v[p] ? nf(real(p, a.v[p]) / 1e6, 1) : 'sem registro'))], { marcada: a.id === S.area }))),
      el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => baixar(`fiscaliza-cidades-${cidade}-areas.csv`, [['cidade', 'codigo', 'area', 'subarea', 'ano', 'valor_pago', 'fonte'], ...A.areas.flatMap((a) => [a, ...a.f.map((f) => ({ ...f, pai: a.nome }))].flatMap((x) => A.anos.filter((p) => x.v[p] !== undefined).map((p) => [nome, x.id, x.pai || x.nome, x.pai ? x.nome : 'total da área', p, x.v[p].toFixed(2).replace('.', ','), A.fonte.url.replace(/an_exercicio=\d{4}/, `an_exercicio=${p}`)])))]) }, 'Baixar em planilha (CSV)')]);
    const resumoArea = el('p', { class: 'mapa-areas__resumo', 'aria-live': 'polite' });
    let desenhar = null;
    const pintar = (parado) => {
      const p = P(), a = A.areas.find((x) => x.id === S.area), rotulo = `Para onde foi o dinheiro em ${p}`;
      titulo.textContent = rotulo;
      intro.textContent = `Cada bloco é uma área; quanto maior, mais dinheiro pago.${A.internas[p] ? ` Ficam de fora ${curto(real(p, A.internas[p]))} que um órgão da prefeitura paga a outro.` : ''}`;
      const ant = a && A.anos[A.anos.indexOf(p) - 1], d = a && ant && a.v[ant] ? (real(p, a.v[p] || 0) / real(ant, a.v[ant]) - 1) * 100 : null;
      resumoArea.replaceChildren(...(a ? [el('strong', {}, a.nome), `: ${a.v[p] ? C.brlCurto(real(p, a.v[p])) : 'sem registro'} em ${p}, ${nf(((a.v[p] || 0) / A.total[p]) * 100, 1)}% do total.${d === null ? '' : ` ${nf(Math.abs(d))}% a ${d >= 0 ? 'mais' : 'menos'} que em ${ant}.`}`] : ['Toque num bloco para ver o valor, a parte do total e a mudança de um ano para o outro.']));
      if (!alvo.clientWidth) return;
      desenhar ||= mapaAreas(alvo, { altura: () => (alvo.clientWidth < 600 ? 480 : 440), formato: curto, dica, aoEscolher: escolherArea });
      desenhar({ areas: A.areas.map((x) => ({ id: x.id, nome: x.nome, valor: real(p, x.v[p] || 0), filhos: x.f.map((f) => ({ id: f.id, nome: f.nome, valor: real(p, f.v[p] || 0) })) })), escolhida: S.area, rotulo, parado });
    };
    function escolherArea(id) { S.area = S.area === id ? null : id; pintar(); doDetalhe.forEach((f) => f !== pintar && f()); }
    aoTerLargura(alvo, () => pintar(true));
    doDetalhe.push(() => pintar());
    pintar(true);
    partesD.push(el('section', { class: 'parte-detalhe' }, titulo, intro, alvo, resumoArea, el('div', { class: 'linha-fonte' }, selo(A.forca, A, { estilo: 'segmentos' }), link(A.fonte.url, A.fonte.titulo + ' ↗'))), tab);
  }
  // Séries com muitos períodos: linha grande com filtro de ano e comparação entre cidades.
  if (opcoes.some(([id]) => (fichas.find((f) => f.id === id).serie || []).length > 8)) {
    const alvo = el('div', { class: 'g' }), titulo = el('h4', {}), chave = el('div', {});
    const anos = [...new Set(opcoes.flatMap(([id]) => serie(fichas.find((f) => f.id === id)).map((x) => x.p.slice(0, 4))))].sort();
    const corta = (s) => (S.ano === 'tudo' ? s : s.filter((x) => x.p.startsWith(S.ano)));
    const pintar = (primeira) => {
      titulo.textContent = `Mês a mês: ${T.antes.toLowerCase()}${T.itens[S.ind]}`;
      const ss = [{ nome, cor: 'var(--cid-1)', pts: corta(serie()) }, ...(S.tres ? vizinhas().map((c, i) => ({ nome: c.nome, cor: `var(--cid-${i + 2})`, pts: corta(serie(c.f)) })) : [])];
      if (alvo.clientWidth && ss[0].pts.length > 1) linhas(alvo, ss, { escolhido: S.per, aoEscolher: escolherP, altura: 300, animar: primeira === true, nomeP, fmt: (v) => nf(v), rotulo: titulo.textContent });
    };
    aoTerLargura(alvo, pintar);
    doDetalhe.push(() => pintar());
    partesD.push(el('div', { class: 'filtros-detalhe' }, chips('Período', [['tudo', 'Tudo'], ...anos.map((a) => [a, a])], S.ano, (v) => { S.ano = v; pintar(true); tab(); }), Object.keys(ctx.vizinhas).length ? chips('Cidades', [[true, 'Todas'], [false, `Só ${nome}`]], S.tres, (v) => { S.tres = v; pintar(true); }) : null),
      el('section', { class: 'parte-detalhe' }, titulo, el('p', { class: 'suave' }, 'O número é da quantidade, não da parte da população: cidade maior tende a ter mais. Toque na linha para escolher o mês.'), alvo));
    // Mês que a fonte não publicou não entra na linha: a página diz quais são.
    const buracos = () => { const ps = serie().map((x) => x.p).filter((p) => /^\d{4}-\d{2}$/.test(p)), faltam = []; for (let [a, m] = ps[0]?.split('-').map(Number) || [0, 0], k = ps[0]; k && k < ps.at(-1); m === 12 ? (a++, m = 1) : m++, k = `${a}-${String(m).padStart(2, '0')}`) if (!ps.includes(k)) faltam.push(nomeP(k)); return faltam; };
    const n = el('section', { class: 'parte-detalhe' });
    const tab = () => { const v = vizinhas().map((c) => ({ nome: c.nome, m: new Map(serie(c.f).map((x) => [x.p, x.v])) }));
      n.replaceChildren(...[buracos().length ? el('p', { class: 'suave' }, `Sem dado publicado: ${buracos().join(', ')}. A linha passa direto por ${buracos().length === 1 ? 'esse mês' : 'esses meses'}.`) : null, el('h4', {}, 'Os números de cada mês')].filter(Boolean), tabela('Valores por mês', ['Mês', nome, ...v.map((c) => c.nome)], corta(serie()).reverse().map((x) => Object.assign([nomeP(x.p), nf(x.v), ...v.map((c) => (c.m.has(x.p) ? nf(c.m.get(x.p)) : 'não publicado'))], { marcada: x.p === S.per })))); };
    tab(); doDetalhe.push(tab);
    partesD.push(n);
  }
  // Todos os indicadores do tema.
  const anuais = fichas.filter((f) => (f.serie || []).length > 2 && f.serie.every((s) => /^\d{4}$/.test(s.periodo)));
  if (anuais.length > 3) {
    const ps = [...new Set(anuais.flatMap((f) => f.serie.map((s) => s.periodo)))].sort();
    partesD.push(vivo(() => [el('h4', {}, 'Ano a ano, todos os indicadores'), S.real ? el('p', { class: 'suave' }, `Valores em reais de ${fim}.`) : null, tabela('Indicadores por ano', ['Indicador', ...ps], anuais.map((f) => Object.assign([f.afirmacao.replace(/ em 20\d\d(?=[.,]|$)/, '').replace(/do orçamento de 20\d\d/, 'do orçamento de cada ano').replace(/(no fim|das despesas|pagos|arrecadou) (de|em) 20\d\d/g, (_, a, b) => `${a} ${b} cada ano`).replace(/,\s*(?=[.,]|$)/g, ''), ...ps.map((p) => { const s = f.serie.find((x) => x.periodo === p); return s ? valorTxt(f, corr(f, p, s.valor)) : 'sem dado'; })], { marcada: f.id === S.ind })))]));
  }
  const csvTema = () => baixar(`fiscaliza-cidades-${cidade}-${t.id}.csv`, [['cidade', 'indicador', 'periodo', 'valor', 'unidade', 'nivel_de_confianca', 'fonte', 'endereco'], ...fichas.flatMap((f) => (f.serie?.length ? f.serie.map((s) => [s.periodo, s.valor]) : [[f.periodo, f.valor]]).map(([p, v]) => [nome, f.afirmacao, p, String(v ?? '').replace('.', ','), f.unidade, f.forca, f.fonte.titulo, f.fonte.url]))]);
  const todosNumeros = [tabela('Todos os números do tema', ['Indicador', 'Valor', 'Período', 'Confiança', 'Fonte'], fichas.filter((f) => f.valor !== null).map((f) => [[f.afirmacao, f.nota ? el('small', { class: 'suave', style: 'display:block' }, f.nota) : null], valorTxt(f, f.valor), f.periodo ? nomeP(f.periodo) : '', selo(f.forca, f, { compacto: true, estilo: 'segmentos' }), link(f.fonte.url, 'abrir ↗', { 'aria-label': `Abrir a fonte de ${f.afirmacao}` })])),
    el('button', { type: 'button', class: 'botao botao--pequeno', style: 'margin-top:14px', onclick: csvTema }, 'Baixar em planilha (CSV)')];
  // Já há outra tabela na tela: a lista completa com as fontes fica numa dobra.
  const temOutra = anuais.length > 3 || opcoes.some(([id]) => (fichas.find((f) => f.id === id).serie || []).length > 8);
  partesD.push(temOutra ? dobra('Todos os números, com a fonte', `${fichas.length} indicadores e planilha`, ...todosNumeros) : el('section', { class: 'parte-detalhe' }, el('h4', {}, 'Todos os números, com a fonte'), ...todosNumeros));
  partesD.push(
    el('p', { class: 'suave nota' }, `Dados coletados em ${data(X.coletado_em)}.`));
  return el('div', {}, topo, detalhe(`detalhe-${t.id}`, ...partesD.filter(Boolean)));
}

/** As abas comuns de um tema, sempre na mesma ordem: Resumo, Fatos, O que falta, Pedir e Comparar. */
export function abasTema(ctx, t) {
  const X = ctx.temaDados[t.id], nome = ctx.config.nome_exibicao, base = `tema-${t.id}`;
  const cab = (id, parte, titulo, intro) => el('header', { class: 'cabeca' }, el('p', { class: 'kicker' }, `${t.nome} / ${parte}`), el('h2', { id }, titulo), intro ? el('p', {}, intro) : null);
  const nada = (txt) => el('p', { class: 'cartao cartao--ambar' }, txt);
  const fontes = (ids) => el('div', { class: 'linha-fonte' }, (ids || []).map((id) => X.fichas.find((z) => z.id === id)).filter(Boolean).slice(0, 2).flatMap((z) => [selo(z.forca, z, { compacto: true, estilo: 'segmentos' }), link(z.fonte.url, z.fonte.titulo + ' ↗')]));
  const pergunta = (p) => el('li', {}, el('p', {}, p.texto), el('p', { class: 'suave' }, `Para: ${p.orgao}. Base: ${p.base}.`),
    el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => copiar([p.destinatario ? `${p.destinatario}:` : `À Prefeitura de ${nome}, ${p.orgao}:`, p.texto, `Base: ${p.base}.`, 'Pedido com base na Lei 12.527/2011 (Lei de Acesso à Informação).'].join('\n\n')) }, 'Copiar pergunta'));
  const comparar = () => {
    const viz = Object.values(ctx.vizinhas).filter((c) => c.temas[t.id]);
    const itens = Object.entries(TEXTOS[t.id]?.itens || {}).map(([id, txt]) => ({ id, txt, f: X.fichas.find((f) => f.id === id) })).filter((x) => x.f && x.f.valor !== null && viz.some((c) => c.temas[t.id][x.id]));
    if (!itens.length) return [cab(`t-${base}-comparar`, 'comparar', 'Ainda sem cidade para comparar.'), nada(Object.keys(ctx.vizinhas).length ? 'As cidades vizinhas ainda não têm este tema pesquisado.' : 'Nenhuma vizinha foi escolhida ainda. Dá para comparar com até 2.')];
    return [cab(`t-${base}-comparar`, 'comparar', `${nome} ao lado de ${viz.map((c) => c.nome).join(' e ')}.`, 'A mesma fonte e o mesmo período para todas. A comparação ajuda a fazer perguntas; não prova nada sozinha.'),
      ...itens.map(({ id, txt, f }) => {
        const p = f.serie?.at(-1)?.periodo || null;
        const doP = (z) => (p ? z.serie?.find((s) => s.periodo === p)?.valor : z.valor) ?? null;
        const l = [{ nome, aqui: true, v: doP(f) }, ...viz.filter((c) => c.temas[t.id][id]).map((c) => ({ nome: c.nome, v: doP(c.temas[t.id][id]) }))], max = Math.max(...l.map((c) => c.v || 0), 1);
        return el('section', { class: 'parte-detalhe' }, el('h4', {}, `${TEXTOS[t.id].antes}${txt}${p || f.periodo ? ` em ${nomeP(p || f.periodo)}` : ''}?`),
          barras(l.map((c) => ({ nome: c.nome, aqui: c.aqui, txt: c.v === null ? 'sem dado neste período' : valorTxt(f, c.v), pct: f.unidade === '%' ? c.v || 0 : ((c.v || 0) / max) * 100 }))), fontes([id]));
      }),
      el('p', { class: 'suave nota' }, 'São totais: cidade maior tende a ter mais. ', el('a', { href: '#comparar' }, 'Ver a despesa de cada área, total e por morador →'))];
  };
  const PARTES = [
    ['', 'Resumo', () => paginaTema(ctx, t)],
    ['-fatos', 'Fatos', () => [cab(`t-${base}-fatos`, 'fatos', 'O que os documentos mostram.', 'Nada aqui é acusação. Cada fato leva à fonte.'), X.fatos?.length ? el('ul', { class: 'lista-fatos' }, X.fatos.map((f) => el('li', {}, el('h5', {}, f.titulo), el('p', {}, f.texto), fontes(f.fichas)))) : nada('Nenhum fato escrito ainda para este tema.')]],
    ['-falta', 'O que falta', () => [cab(`t-${base}-falta`, 'o que falta', 'O que ainda não dá para saber.', 'São os limites destes dados. Sem documento, o número não aparece.'), X.lacunas?.length ? el('ul', { class: 'lista-lacunas' }, X.lacunas.map((l) => el('li', {}, l))) : nada('Nenhuma lacuna registrada ainda. Isso não quer dizer que está tudo publicado.')]],
    ['-pedir', 'Pedir', () => [cab(`t-${base}-pedir`, 'pedir', 'Pergunte a quem responde.', 'Copie a pergunta e envie pelo canal oficial de pedido de informação do órgão indicado em cada uma. Nenhuma foi enviada por esta ferramenta.'), X.perguntas?.length ? el('ul', { class: 'lista-fatos' }, X.perguntas.map(pergunta)) : nada('Nenhuma pergunta escrita ainda para este tema.'),
      ctx.config.sic?.site_pedido ? el('p', { class: 'suave' }, `Canal da prefeitura de ${nome}: `, link(ctx.config.sic.site_pedido, ctx.config.sic.canal), '.') : null]],
    ['-comparar', 'Comparar', comparar],
  ];
  return {
    nav: el('nav', { class: 'abas', role: 'tablist', 'aria-label': t.nome, 'data-grupo': base, hidden: true }, PARTES.map(([s, rot]) => el('a', { role: 'tab', id: `tab-${base}${s}`, href: `#${base}${s}`, 'aria-controls': `aba-${base}${s}` }, rot))),
    paineis: PARTES.map(([s, , fn]) => el('div', { class: 'aba', id: `aba-${base}${s}`, dataset: { aba: base + s }, role: 'tabpanel', 'aria-labelledby': `tab-${base}${s}`, hidden: true }, el('section', { class: 'secao', id: base + s, 'aria-labelledby': `t-${base}${s}` }, fn()))),
  };
}
