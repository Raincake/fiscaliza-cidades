// temas.js — a entrada da cidade (um cartão por tema), o seletor de tema do cabeçalho e a página de cada tema.
// Estado e nomes vêm de cidades/<cidade>/temas.json; os números, de temas/<tema>.json. Nada de uma cidade fica aqui.
// Estados: "pronto" aparece; "em revisão" aparece só no site local, com aviso; "na fila" é só o nome, sem número.
import { el, link, data, copiar, json, RAIZ, PUBLICADO } from './util.js';
import { selo } from './selo.js';
import * as C from './calculo.js';
import { hero, detalhe, dobra, chips } from './hero.js';
import { colunas, linhas, barras, mapaAreas, tabela, aoTerLargura } from './graficos.js';
import { TEXTOS } from './temas-textos.js';
import { MESES, nomeP, nf, emReais, cemReais, partes, curto, valorTxt, soNumero, variosPorAno } from './formato.js';
import { listaIndicadores, lacunasDe, contaMotivos, secoesFalta, botaoCopiar } from './partes-tema.js';
import { NOMES } from './indicadores.js';

export { partes };

const slugEstado = { pronto: 'pronto', 'em revisão': 'revisao', 'na fila': 'fila' };
/** Momento da coleta mais nova entre os temas abertos. A hora só existe quando o programa a gravou (coletado_as). */
const ultimaColeta = (ctx) => { const l = Object.values(ctx.temaDados || {}).map((d) => d.coletado_as || d.coletado_em); if (ctx.dados?.length) l.push(ctx.config.atualizado_em); return l.filter(Boolean).sort().at(-1); };
const dataHora = (q) => data(q.slice(0, 10)) + (q.length > 10 ? `, ${q.slice(11, 16)}` : '');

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
  await Promise.all(lista.map(async (t) => { const d = await pega(t.arquivo.replace(/\.json$/, '')); if (d?.destaque?.ficha) temaDados[t.id] = d; })); // sem destaque, o tema só empresta os números à comparação de outra cidade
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
    el('div', { class: 'acoes' }, el('a', { class: 'botao', href: '#comparar' }, 'Comparar cidades →')));
}

// ---------------- Cabeçalho: seletor de tema ----------------
export function iniciarSeletor(ctx) {
  const botao = document.getElementById('botao-temas'), painel = document.getElementById('menu-temas'), nome = document.getElementById('tema-atual');
  if (!ctx.temas) { botao.hidden = true; return; }
  // A bolinha nunca é a única pista: cheia, meia e vazada, com o estado em texto para leitor de tela e a legenda embaixo.
  const estado = (t) => (aberto(ctx, t) ? estadoVisivel(t) : 'na fila');
  const bolinha = (e) => el('span', { class: `bolinha bolinha--${slugEstado[e]}`, 'aria-hidden': 'true' });
  const linha = (t) => { const e = estado(t), c = [bolinha(e), el('span', {}, t.nome), el('span', { class: 'visualmente-oculto' }, `, ${e}`)]; return el('li', {}, e === 'na fila' ? el('span', { class: 'na-fila' }, c) : el('a', { href: hrefTema(t.id), 'data-tema-id': t.id }, c)); };
  const usados = new Set(todos(ctx).map(estado)), quando = ultimaColeta(ctx);
  painel.replaceChildren(el('div', { class: 'menu-temas__grade' }, ctx.temas.grupos.map((g) => el('div', {}, el('h2', {}, g.nome), el('ul', {}, g.temas.map(linha))))),
    el('div', { class: 'menu-temas__pe' }, el('a', { href: '#cidade' }, `Todos os temas de ${ctx.config.nome_exibicao} →`),
      quando ? el('p', { class: 'menu-temas__data' }, `Dados atualizados em ${dataHora(quando)}`) : null,
      el('ul', { class: 'menu-temas__legenda', 'aria-label': 'Legenda' }, Object.keys(slugEstado).filter((e) => usados.has(e)).map((e) => el('li', {}, bolinha(e), e === 'na fila' ? 'na fila, sem pesquisa' : e)))));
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
    nome.textContent = t ? t.nome : ['cidade', 'comparar'].includes(e.detail.modo) ? 'Todos os temas' : 'Escolher';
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

/** Total que cresce com o tamanho da cidade. Parte, valor por morador, nota e média não entram. */
const quantidade = (f) => !/^(%|R\$\/hab\.|R\$\/mês|anos|pontos|pessoas por casa|milímetros|salários mínimos|mortes por mil.*|de \d.*|áreas)$/.test(f.unidade) && !/^(reg_|mob_veiculos_100hab|emp_vai_e_vem)/.test(f.id);

export function paginaTema(ctx, t) {
  const X = ctx.temaDados[t.id], nome = ctx.config.nome_exibicao, cidade = ctx.config.cidade;
  const fichas = X.fichas.filter((f) => (f.forca ?? 0) >= 2); // nível 1 e 0 não entram em número, gráfico nem tabela
  const T = TEXTOS[t.id] || { antes: 'Qual é o número de ', itens: Object.fromEntries(fichas.map((f) => [f.id, f.afirmacao[0].toLowerCase() + f.afirmacao.slice(1)])), acao: 'Ver os números ↓' };
  const opcoes = Object.entries(T.itens).filter(([id]) => fichas.some((f) => f.id === id && f.valor !== null));
  const ini = location.hash === `#tema-${t.id}` ? daURL() : {};
  const S = { ind: opcoes.some(([id]) => id === ini.ind) ? ini.ind : opcoes.some(([id]) => id === X.destaque.ficha) ? X.destaque.ficha : opcoes[0][0], per: ini.per || null, real: !!ini.real, ano: 'tudo', area: null };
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
  // "Ver o número": abre o Resumo já no indicador; com vários, abre a lista completa com as fontes.
  document.addEventListener('fc:ver', (e) => {
    if (e.detail.tema !== t.id) return;
    location.hash = `#tema-${t.id}`;
    if (e.detail.ficha) { S.ind = e.detail.ficha; S.ano = 'tudo'; acerta(); topo.atualizar(); return; }
    if (listaTodos.matches('details')) listaTodos.open = true;
    setTimeout(() => listaTodos.scrollIntoView({ block: 'start' }), 60);
  });
  const umSo = () => serie().length < 2; // um período só: sem linha, sem setas e sem filtro
  const escolherP = (p) => { S.per = p; topo.atualizar(); };

  // A fonte do ano escolhido é o mesmo relatório do Tesouro, com o ano trocado no endereço.
  const fonteDe = (f) => ({ ...f.fonte, titulo: f.fonte.titulo.replace(/ · /g, ', '), url: f.serie && S.per && !mensal() ? f.fonte.url.replace(/an_exercicio=\d{4}/, `an_exercicio=${S.per}`) : f.fonte.url });
  function dados() {
    const f = ficha(), s = serie(), i = s.findIndex((x) => x.p === S.per), v = i >= 0 ? s[i].v : f.valor;
    const ant = (mensal() && s.find((x) => x.p === `${S.per.slice(0, 4) - 1}${S.per.slice(4)}`)) || s[i - 1];
    const pct = f.unidade === '%', n = emReais(f) ? partes(v) : cemReais(f) ? { numero: `R$ ${nf(v)}`, unidade: 'de cada R$ 100' } : pct ? { numero: nf(v), unidade: 'de cada 100' } : { numero: (v > 0 && s.some((x) => x.v < 0) ? '+' : '') + nf(v, v % 1 ? 1 : 0).replace('-', '−'), unidade: '' };
    let texto = '';
    if (ant && (ant.v < 0 || v < 0)) texto = `Em ${nomeP(ant.p)}, foram ${valorTxt(f, ant.v)}.`; // saldo: porcentagem não faz sentido com número negativo
    else if (ant && pct) texto = nf(ant.v) === nf(v) ? `Quase igual a ${nomeP(ant.p)}.` : `Em ${nomeP(ant.p)}, ${cemReais(f) ? `eram R$ ${nf(ant.v)} de cada R$ 100` : `eram ${nf(ant.v)} de cada 100`}.`;
    else if (ant && !emReais(f) && Math.max(ant.v, v) < 100) texto = ant.v === v ? `Igual a ${nomeP(ant.p)}.` : `${T.liga?.[S.ind] ? 'Até' : 'Em'} ${nomeP(ant.p)}, ${ant.v === 1 ? 'foi' : 'foram'} ${valorTxt(f, ant.v)}.`; // número pequeno: porcentagem exagera a mudança
    else if (ant && ant.v) {
      const d = (v / ant.v - 1) * 100, quando = nomeP(ant.p), infl = emReais(f) ? (S.real && ipca && f.unidade === 'R$' ? ', já descontada a inflação' : ', sem descontar a inflação') : '';
      texto = Math.abs(d) < 1 ? `Quase igual a ${quando}${infl}.` : `${nf(Math.abs(d))}% a ${d > 0 ? 'mais' : 'menos'} que em ${quando}${infl}.`;
    } else if (umSo()) texto = `Único ano disponível${f.periodo ? `: ${nomeP(s[0]?.p || f.periodo)}` : ''}.`;
    else texto = ant ? `Em ${nomeP(ant.p)}, ${ant.v === 1 ? 'foi' : 'foram'} ${valorTxt(f, ant.v)}.` : 'É o começo da série: não há período anterior para comparar.';
    // Aviso escrito na ficha da cidade: muda a leitura da linha inteira, por isso fica junto do número.
    if (f.aviso_serie) texto += ` ${f.aviso_serie}`;
    if (T.avisos?.[f.id]) texto += ` ${T.avisos[f.id]}`;
    // Repasses internos: dinheiro que um órgão da prefeitura paga a outro. A pessoa precisa saber se o total conta isso.
    const ri = f.repasses, interno = ri?.serie.find((x) => x.periodo === S.per)?.valor;
    if (interno) texto += ` ${ri.incluidos ? 'Inclui' : 'Ficam de fora'} ${curto(corr(f, S.per, interno))} que um órgão da prefeitura paga a outro.`;
    const u = fonteDe(f);
    return { ...n, texto, forca: f.forca, ficha: { ...f, fonte: u }, fonte: u, acao: [T.acao, `#detalhe-${t.id}`] };
  }
  const grafico = (alvo, primeira) => {
    const s = serie(), f = ficha();
    // Só a cidade principal: as vizinhas ficam na aba Comparar. Um período só não vira gráfico; parte de 100 vira uma barra.
    if (umSo()) { const v = s[0]?.v ?? f.valor; return alvo.replaceChildren(...(f.unidade === '%' && v >= 0 && v <= 100 ? [barras([{ nome: NOMES[f.id]?.[0] || nome, aqui: true, txt: cemReais(f) ? `R$ ${nf(v)} de R$ 100` : `${nf(v)} de 100`, pct: v }])] : [])); }
    const rotulo = `${T.antes}${T.itens[S.ind]}: ${nome}`;
    if (s.length > 8) linhas(alvo, [{ nome, cor: 'var(--cid-1)', pts: s }], { escolhido: S.per, aoEscolher: escolherP, altura: 210, animar: primeira, nomeP, fmt: (v) => nf(v, f.unidade === '%' ? 1 : 0), rotulo });
    else colunas(alvo, s.map((x) => ({ ...x, rotulo: nomeP(x.p, true), txt: soNumero(f, x.v) })), { escolhido: S.per, aoEscolher: escolherP, altura: 210, animar: primeira, rotulo });
  };

  const doDetalhe = []; // partes que se refazem quando a pergunta muda
  const vivo = (fn, classe = 'parte-detalhe') => { const n = el('section', { class: classe }); const f = () => { const c = fn(); n.hidden = !c; n.replaceChildren(...[c].flat().filter(Boolean)); }; f(); doDetalhe.push(f); return n; };
  const topo = hero({
    id: `t-tema-${t.id}`, kicker: t.nome, aviso: estadoVisivel(t) === 'em revisão' ? 'em revisão' : null, dados, grafico,
    frase: () => {
      const s = serie(), p = [T.antes, { rotulo: 'O que ver', itens: opcoes, valor: S.ind, ao: (v) => { S.ind = v; S.ano = 'tudo'; acerta(); } }];
      const liga = T.liga?.[S.ind] || ' em ';
      if (umSo()) p.push(s[0]?.p || ficha().periodo ? `${liga}${nomeP(s[0]?.p || ficha().periodo)}?` : '?');
      else if (mensal()) {
        // Mês e ano em menus separados. Mês sem dado aparece apagado; ao trocar o ano, fica o mesmo mês ou o mais perto que existe.
        const [a, m] = S.per.split('-'), tem = new Set(s.map((x) => x.p)), doAno = (ano) => s.filter((x) => x.p.startsWith(ano)).map((x) => x.p);
        p.push(liga, { rotulo: `Mês de ${a}`, grade: 3, itens: MESES.map((n, i) => { const k = `${a}-${String(i + 1).padStart(2, '0')}`; return [k, n, !tem.has(k)]; }), valor: S.per, ao: (v) => { S.per = v; } },
          ' de ', { rotulo: 'Ano', grade: 2, itens: [...new Set(s.map((x) => x.p.slice(0, 4)))].map((x) => [x, x]), valor: a, ao: (v) => { const l = doAno(v); S.per = l.includes(`${v}-${m}`) ? `${v}-${m}` : `${v}-${m}` > l.at(-1) ? l.at(-1) : l[0]; } }, '?');
      } else p.push(liga, { rotulo: 'Ano', grade: 2, itens: s.map((x) => [x.p, nomeP(x.p)]), valor: S.per, ao: (v) => { S.per = v; } }, '?');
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
  // Período a período, do indicador escolhido. Um período só: a parte some. O filtro de ano só existe em série mensal.
  const maiuscula = (x) => x.replace(/^./, (y) => y.toLowerCase()), perg = () => maiuscula(T.antes + T.itens[S.ind]).replace(/,$/, '');
  const doFiltro = (s) => (S.ano === 'tudo' ? s : s.filter((x) => x.p.startsWith(S.ano)));
  // O desenho fica no mesmo elemento: ao andar com as setas do teclado, o foco não se perde.
  const alvoG = el('div', { class: 'g' }), tituloG = el('h4', {}), introG = el('p', { class: 'suave' }), filtroG = el('div', { class: 'filtros-detalhe' });
  const linhaGrande = el('section', { class: 'parte-detalhe' }, filtroG, tituloG, introG, alvoG);
  let filtroDe = null;
  const pintarG = (primeira) => {
    const s = serie();
    linhaGrande.hidden = s.length <= 8; // até 8 períodos, o gráfico do topo já mostra tudo
    if (linhaGrande.hidden) return;
    const meses = variosPorAno(s), anos = meses ? [...new Set(s.map((x) => x.p.slice(0, 4)))].filter((a) => s.filter((x) => x.p.startsWith(a)).length > 1) : [];
    const nova = filtroDe !== S.ind;
    if (nova) {
      filtroDe = S.ind;
      filtroG.replaceChildren(...(anos.length > 1 ? [chips('Período', [['tudo', 'Tudo'], ...anos.map((a) => [a, a])], S.ano, (v) => {
        S.ano = v; filtroDe = S.ind;
        if (v !== 'tudo' && !S.per.startsWith(v)) S.per = doFiltro(serie()).at(-1).p; // o número do topo entra no ano escolhido
        topo.atualizar(); pintarG(true);
      })] : []));
    }
    // Trocou o período no topo para fora do ano filtrado: o filtro abre de novo.
    if (S.ano !== 'tudo' && !S.per.startsWith(S.ano)) { S.ano = 'tudo'; filtroDe = null; return pintarG(primeira); }
    tituloG.textContent = `${meses ? 'Mês a mês' : 'Ano a ano'}: ${perg()}`;
    introG.textContent = `Toque na linha para escolher o ${meses ? 'mês' : 'ano'}.`;
    if (alvoG.clientWidth) linhas(alvoG, [{ nome, cor: 'var(--cid-1)', pts: doFiltro(s) }], { escolhido: S.per, aoEscolher: escolherP, altura: 300, animar: primeira === true || nova, nomeP, fmt: (v) => nf(v, ficha().unidade === '%' ? 1 : 0), rotulo: tituloG.textContent });
  };
  aoTerLargura(alvoG, pintarG);
  doDetalhe.push(() => pintarG());
  pintarG();
  // Mês que a fonte não publicou não entra na linha: a página diz quais são.
  const buracos = () => { const ps = variosPorAno(serie()) ? serie().map((x) => x.p).filter((p) => /^\d{4}-\d{2}$/.test(p)) : [], faltam = []; for (let [a, m] = ps[0]?.split('-').map(Number) || [0, 0], k = ps[0]; k && k < ps.at(-1); m === 12 ? (a++, m = 1) : m++, k = `${a}-${String(m).padStart(2, '0')}`) if (!ps.includes(k)) faltam.push(nomeP(k)); return faltam; };
  const numerosPeriodo = vivo(() => {
    const s = serie(), f = ficha(), meses = variosPorAno(s), b = buracos();
    if (s.length <= 8) return null; // já estão escritos no gráfico do topo
    return [el('h4', {}, `Os números de cada ${meses ? 'mês' : 'ano'}${S.ano === 'tudo' ? '' : ` de ${S.ano}`}`), b.length ? el('p', { class: 'suave' }, `Sem dado publicado: ${b.join(', ')}. A linha passa direto por ${b.length === 1 ? 'esse mês' : 'esses meses'}.`) : null,
      tabela(`Valores por ${meses ? 'mês' : 'ano'}`, [meses ? 'Mês' : 'Ano', nome], doFiltro(s).reverse().map((x) => Object.assign([nomeP(x.p), valorTxt(f, x.v)], { marcada: x.p === S.per })))];
  });
  partesD.push(linhaGrande, numerosPeriodo);
  // Todos os indicadores do tema, um por linha.
  const todosInd = vivo(() => listaIndicadores({ fichas, valor: corr, marcada: S.ind, tema: t.nome, cidade: nome, emReaisDe: S.real && ipca ? fim : null }));
  partesD.push(todosInd);
  const csvTema = () => baixar(`fiscaliza-cidades-${cidade}-${t.id}.csv`, [['cidade', 'indicador', 'periodo', 'valor', 'unidade', 'nivel_de_confianca', 'fonte', 'endereco'], ...fichas.flatMap((f) => (f.serie?.length ? f.serie.map((s) => [s.periodo, s.valor]) : [[f.periodo, f.valor]]).map(([p, v]) => [nome, f.afirmacao, p, String(v ?? '').replace('.', ','), f.unidade, f.forca, f.fonte.titulo, f.fonte.url]))]);
  const todosNumeros = [tabela('Todos os números do tema', ['Indicador', 'Valor', 'Período', 'Confiança', 'Fonte'], fichas.filter((f) => f.valor !== null).map((f) => [[f.afirmacao, f.nota ? el('small', { class: 'suave', style: 'display:block' }, f.nota) : null], valorTxt(f, f.valor), f.periodo ? nomeP(f.periodo) : '', selo(f.forca, f, { compacto: true, estilo: 'segmentos' }), link(f.fonte.url, 'abrir ↗', { 'aria-label': `Abrir a fonte de ${f.afirmacao}` })])),
    el('button', { type: 'button', class: 'botao botao--pequeno', style: 'margin-top:14px', onclick: csvTema }, 'Baixar em planilha (CSV)')];
  // Se há outra parte aberta na tela, a lista completa com as fontes fica numa dobra.
  const listaTodos = !todosInd.hidden ? dobra('Todos os números, com a fonte', `${fichas.length} indicadores e planilha`, ...todosNumeros) : el('section', { class: 'parte-detalhe' }, el('h4', {}, 'Todos os números, com a fonte'), ...todosNumeros);
  partesD.push(listaTodos);
  partesD.push(
    el('p', { class: 'suave nota' }, `Dados coletados em ${dataHora(X.coletado_as || X.coletado_em)}.`));
  return el('div', {}, topo, detalhe(`detalhe-${t.id}`, ...partesD.filter(Boolean)));
}

/** As abas comuns de um tema, sempre na mesma ordem: Resumo, Fatos, O que falta, Pedir e Comparar. */
export function abasTema(ctx, t) {
  const X = ctx.temaDados[t.id], nome = ctx.config.nome_exibicao, base = `tema-${t.id}`;
  const cab = (id, parte, titulo, intro) => el('header', { class: 'cabeca' }, el('p', { class: 'kicker' }, `${t.nome} / ${parte}`), el('h2', { id }, titulo), intro ? el('p', {}, intro) : null);
  const nada = (txt) => el('p', { class: 'cartao cartao--ambar' }, txt);
  // Toda ficha usada aparece: as que vêm do mesmo endereço dividem um link só.
  const fontes = (ids, extras = []) => { const g = new Map(); for (const z of (ids || []).map((id) => X.fichas.find((f) => f.id === id)).filter(Boolean)) if (!g.has(z.fonte.url)) g.set(z.fonte.url, z); return el('div', { class: 'linha-fonte linha-fonte--varias' }, [...g.values()].map((z) => el('span', {}, selo(z.forca, z, { compacto: true, estilo: 'segmentos' }), link(z.fonte.url, z.fonte.titulo + ' ↗'))), extras.map((x) => el('span', {}, link(x.url, x.titulo + ' ↗')))); };
  const textoPedido = (p) => [p.destinatario ? `${p.destinatario}:` : `À Prefeitura de ${nome}, ${p.orgao}:`, p.texto, `Base: ${p.base}.`, 'Pedido com base na Lei 12.527/2011 (Lei de Acesso à Informação).'].join('\n\n');
  const pergunta = (p) => el('li', {}, el('p', {}, p.texto), el('p', { class: 'suave' }, `Para: ${p.orgao}. Base: ${p.base}.`), botaoCopiar(textoPedido(p)));
  // O botão de cada item de "O que falta": a pergunta pronta, o número de que ele fala ou o convite para ajudar.
  const acaoFalta = (l) => {
    const p = l.pergunta && (X.perguntas || []).find((q) => q.id === l.pergunta);
    if (p) return botaoCopiar(textoPedido(p));
    const fs = (l.fichas || []).filter((id) => X.fichas.some((f) => f.id === id && f.valor !== null && (f.forca ?? 0) >= 2)), noTopo = fs.find((id) => TEXTOS[t.id]?.itens[id]);
    if (l.tipo === 'nao-pesquisado') return el('a', { class: 'botao botao--pequeno', href: '#replicar' }, 'Ajudar a achar →');
    if (!fs.length) return null;
    return el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => document.dispatchEvent(new CustomEvent('fc:ver', { detail: { tema: t.id, ficha: fs.length === 1 ? noTopo : null } })) }, fs.length === 1 ? 'Ver o número →' : `Ver ${fs.length} números →`);
  };
  const comparar = () => {
    const viz = Object.values(ctx.vizinhas).filter((c) => c.temas[t.id]);
    const itens = Object.entries(TEXTOS[t.id]?.itens || {}).map(([id, txt]) => ({ id, txt, f: X.fichas.find((f) => f.id === id) })).filter((x) => x.f && x.f.valor !== null && !TEXTOS[t.id].semComparar?.includes(x.id) && viz.some((c) => c.temas[t.id][x.id]));
    if (!itens.length) return [cab(`t-${base}-comparar`, 'comparar', 'Ainda sem cidade para comparar.'), nada(Object.keys(ctx.vizinhas).length ? 'As cidades vizinhas ainda não têm este tema pesquisado.' : 'Nenhuma vizinha foi escolhida ainda. Dá para comparar com até 2.')];
    return [cab(`t-${base}-comparar`, 'comparar', `${nome} ao lado de ${viz.map((c) => c.nome).join(' e ')}.`, 'A mesma fonte e o mesmo período para todas. A comparação ajuda a fazer perguntas; não prova nada sozinha.'),
      ...itens.map(({ id, txt, f }) => {
        const p = f.serie?.at(-1)?.periodo || null;
        const doP = (z) => (p ? z.serie?.find((s) => s.periodo === p)?.valor : z.valor) ?? null;
        const l = [{ nome, aqui: true, v: doP(f) }, ...viz.filter((c) => c.temas[t.id][id]).map((c) => ({ nome: c.nome, v: doP(c.temas[t.id][id]) }))], max = Math.max(...l.map((c) => c.v || 0), 1);
        return el('section', { class: 'parte-detalhe' }, el('h4', {}, `${TEXTOS[t.id].antes}${txt}${p || f.periodo ? `${TEXTOS[t.id].liga?.[id] || ' em '}${nomeP(p || f.periodo)}` : ''}?`),
          barras(l.map((c) => ({ nome: c.nome, aqui: c.aqui, txt: c.v === null ? 'sem dado neste período' : valorTxt(f, c.v), pct: f.unidade === '%' ? c.v || 0 : ((c.v || 0) / max) * 100 }))), [TEXTOS[t.id].avisosComparar?.[id], f.aviso_comparar, quantidade(f) ? 'É um total: cidade maior tende a ter mais.' : null].filter(Boolean).map((x) => el('p', { class: 'suave nota' }, x)), fontes([id]));
      }),
      el('p', { class: 'suave nota' }, el('a', { href: '#comparar' }, 'Ver a despesa de cada área, total e por morador →'))];
  };
  const PARTES = [
    ['', 'Resumo', () => paginaTema(ctx, t)],
    ['-fatos', 'Fatos', () => [cab(`t-${base}-fatos`, 'fatos', 'O que os documentos mostram.', 'Nada aqui é acusação. Cada fato leva à fonte.'), X.fatos?.length ? fatosDe() : nada('Nenhum fato escrito ainda para este tema.')]],
    ['-falta', 'O que falta', () => { const ls = lacunasDe(t.id, X); return [cab(`t-${base}-falta`, 'o que falta', `O que falta em ${t.nome}`, contaMotivos(ls).length > 1 ? 'Motivos diferentes, do que mais precisa de resposta ao que é só cuidado na leitura.' : null), ls.length ? secoesFalta(ls, acaoFalta) : nada('Nenhuma lacuna registrada ainda. Isso não quer dizer que está tudo publicado.')]; }],
    ['-pedir', 'Pedir', () => [cab(`t-${base}-pedir`, 'pedir', 'Pergunte a quem responde.', 'Copie a pergunta e envie pelo canal oficial de pedido de informação do órgão indicado em cada uma. Nenhuma foi enviada por esta ferramenta.'), X.perguntas?.length ? el('ul', { class: 'lista-fatos' }, X.perguntas.map(pergunta)) : nada('Nenhuma pergunta escrita ainda para este tema.'),
      ctx.config.sic?.site_pedido ? el('p', { class: 'suave' }, `Canal da prefeitura de ${nome}: `, link(ctx.config.sic.site_pedido, ctx.config.sic.canal), '.') : null]],
    ['-comparar', 'Comparar', comparar],
  ];
  const fatosDe = () => el('ul', { class: 'lista-fatos' }, (X.fatos || []).map((f) => el('li', {}, el('h5', {}, f.titulo), el('p', {}, f.texto), fontes(f.fichas, f.fontes_extra))));
  return {
    // As mesmas peças, para a soma de "Todos os temas".
    soma: { fatos: X.fatos?.length || 0, perguntas: X.perguntas?.length || 0, lacunas: lacunasDe(t.id, X), verFatos: fatosDe, verFalta: () => secoesFalta(lacunasDe(t.id, X), acaoFalta), verPerguntas: () => el('ul', { class: 'lista-fatos' }, (X.perguntas || []).map(pergunta)) },
    nav: el('nav', { class: 'abas', role: 'tablist', 'aria-label': t.nome, 'data-grupo': base, hidden: true }, PARTES.map(([s, rot]) => el('a', { role: 'tab', id: `tab-${base}${s}`, href: `#${base}${s}`, 'aria-controls': `aba-${base}${s}` }, rot))),
    paineis: PARTES.map(([s, , fn]) => el('div', { class: 'aba', id: `aba-${base}${s}`, dataset: { aba: base + s }, role: 'tabpanel', 'aria-labelledby': `tab-${base}${s}`, hidden: true }, el('section', { class: 'secao', id: base + s, 'aria-labelledby': `t-${base}${s}` }, fn()))),
  };
}
