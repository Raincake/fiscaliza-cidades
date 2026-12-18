// secoes.js — monta as seções da página a partir de cidades/<cidade>/*.json.
// Textos de título seguem o Figma do projeto; números vêm sempre dos dados, com fonte.
import { el, link, data, copiar } from './util.js';
import { selo, seloComAviso, etiqueta, SELOS } from './selo.js';
import * as C from './calculo.js';
import { tabelaAlt, barras } from './graficos.js';
import { hero, detalhe, dobra, curta, semDados } from './hero.js';
import { secoesFalta } from './partes-tema.js';
import { partes, todos } from './temas.js';
import { CONTRATOS_NOMES } from './temas-textos.js';
import { tagPedido, temPedido } from './tags.js';
import { botaoCompartilhar } from './compartilhar.js';

// Contratos de lixo e limpeza que formam o "quanto custa". Cada cidade pode dizer os seus em config.contratos
// (ex.: um contrato integrado + a coleta seletiva). Sem isso, vale a lista padrão.
const CONTRATOS_PADRAO = ['contrato_coleta', 'contrato_destinacao', 'contrato_seletiva', 'contrato_limpeza_emergencial'];
let CONTRATOS = CONTRATOS_PADRAO;
export function definirContratos(lista) { CONTRATOS = Array.isArray(lista) && lista.length ? lista : CONTRATOS_PADRAO; }
const TEMAS = { lixo: 'Lixo e limpeza', gastos: 'Gastos', empresas: 'Empresas', eventos: 'Eventos', transparencia: 'Transparência', taxa: 'Taxa do lixo', alagamentos: 'Drenagem e alagamentos', saude: 'Saúde' };

// ---------------- Peças comuns ----------------
function cabeca(id, kicker, titulo, intro) {
  return el('header', { class: 'cabeca' }, el('p', { class: 'kicker' }, kicker), el('h2', { id }, titulo), intro ? el('p', {}, intro) : null);
}
const verFonte = (f) => (f?.fonte?.url ? link(f.fonte.url, 'ver fonte ↗') : null);
/** Linha "selo · etiqueta · ver fonte" de uma ficha. */
function linhaFonte(f, extra, estilo) {
  return el('div', { class: 'linha-fonte' }, seloComAviso(f.forca, f, { estilo }), etiqueta(f.etiqueta), verFonte(f), extra || null);
}
const pedidoLink = (id) => tagPedido(id);
const botao = (href, texto, primario) => el('a', { class: 'botao' + (primario ? ' botao--primario' : ''), href }, texto);
const pedidosProntos = (ctx) => ctx.pedidos.filter((p) => /^P\d/.test(p.id));
const dois = (n) => String(n).padStart(2, '0');

export function faixa(t) {
  const span = t.max - t.min || 1;
  const pos = ((t.provavel - t.min) / span) * 100;
  return el('div', { class: 'faixa', role: 'img', 'aria-label': `Faixa de ${C.brlCurto(t.min)} a ${C.brlCurto(t.max)}, valor central ${C.brlCurto(t.provavel)}` },
    el('span', {}, 'mín. ' + C.brlCurto(t.min)),
    el('span', { class: 'faixa__barra', 'aria-hidden': 'true' }, el('span', { class: 'faixa__ponto', style: `left:${pos}%` })),
    el('span', {}, 'máx. ' + C.brlCurto(t.max)));
}

// ---------------- Cidades com dados parciais ----------------
// Uma cidade nova (protótipo) pode não ter todos os documentos. Cada parte que depende de um número
// tenta montar; se faltar dado, mostra o que falta em vez de quebrar a página.
export const tenta = (fn, alt = null) => { try { const v = fn(); return v === undefined ? alt : v; } catch { return alt; } };
export const gastoContratos = (idx) => tenta(() => C.somarGasto(idx, CONTRATOS));
export const razoesSeguras = (idx) => tenta(() => C.razoes(idx));
/** Alguém já pesquisou a limpeza urbana desta cidade? "Não encontrado" só vale para quem procurou. */
export const pesquisada = (ctx) => {
  const t = todos(ctx).find((x) => x.id === 'limpeza');
  return (t && t.estado !== 'na fila') || ctx.falhas.length > 0 || ctx.dados.some((f) => f.etiqueta !== 'falta');
};
/** Lacuna registrada, com prova, sobre alagamentos. Sem ela, a página não diz que a prefeitura deixou de publicar. */
export const lacunaAlagamento = (ctx) => {
  const l = ctx.falhas.filter((f) => f.tema === 'alagamentos' && !f.resolvida_em);
  return l.find((f) => f.pedido === 'P5') || l[0] || null;
};
// Fichas que faltam numa cidade: soma só o que tem selo 4 e marca o resto como "Ainda sem documento".
const comSelo4 = (idx, ids) => ids.map((id) => idx.get(id)).filter((f) => f && f.forca === 4 && Number.isFinite(f.valor));
const somaSelo4 = (idx, ids) => comSelo4(idx, ids).reduce((s, f) => s + f.valor, 0);
const semDoc = () => el('span', { class: 'tarja' }, el('span', {}, 'Ainda sem documento'));

// ---------------- Em resumo ----------------
export function resumo(ctx) {
  const { idx } = ctx;
  const ton = C.precoTonelada(idx);
  const gasto = gastoContratos(idx);
  const r25 = (razoesSeguras(idx) || []).at(-1);
  const nPed = pedidosProntos(ctx).length;
  const ja = pesquisada(ctx), alag = lacunaAlagamento(ctx);
  const vazio = (kicker) => el('article', { class: 'cartao resumo-cartao' }, el('p', { class: 'tema' }, kicker), el('p', { class: 'numero numero--grande numero--ambar' }, 'Sem número'), el('p', { class: 'unidade' }, ja ? 'documento ainda não encontrado' : 'ainda não pesquisado'), el('p', { class: 'suave' }, 'Sem fonte, o número não aparece.'), el('a', { class: 'ir', href: '#falhas' }, 'Ver o que falta →'));
  const cartao = (kicker, numero, cls, unidade, linha, fonteNo, seloNo, ir, irTexto, partilha) => el('article', { class: 'cartao resumo-cartao' },
    el('div', { class: 'cartao__topo' }, el('p', { class: 'tema' }, kicker), botaoCompartilhar({ id: partilha, titulo: kicker })),
    el('p', { class: `numero ${cls}` }, numero),
    el('p', { class: 'unidade' }, unidade),
    el('p', { class: 'suave' }, linha),
    el('div', { class: 'linha-fonte' }, fonteNo, seloNo),
    el('a', { class: 'ir', href: ir }, irTexto));
  return el('div', {},
    cabeca('t-resumo', 'A cidade em poucas contas', 'O essencial. Sem perder a fonte.', 'Leia o resumo ou abra cada conta. Cada número leva ao documento de onde saiu.'),
    el('div', { class: 'grade grade--2' },
      gasto == null ? vazio('01 / Quanto custa') : cartao('01 / Quanto custa', C.brlCurto(gasto).replace(' milhões', ' mi'), '', 'por ano em lixo e limpeza', `${C.brlCurto(gasto / 365)} por dia.`,
        el('a', { href: '#contratos' }, 'Contratos de lixo e limpeza ↗'), selo(4, null, { compacto: true, estilo: 'segmentos', fonte: { titulo: `Soma de ${CONTRATOS.length} contratos oficiais`, url: '#contratos' } }), '#contratos', `Ver os ${CONTRATOS.length} contratos →`, 'gasto'),
      !ton ? vazio('02 / O dominó do lixo') : cartao('02 / O dominó do lixo', ton.numero, 'numero--verde', ton.unidade, 'É o preço por tonelada da coleta somado ao do destino final.',
        link(ton.f.fonte?.url, `${ton.f.fonte?.titulo || 'Documento de origem'} ↗`), seloComAviso(ton.f.forca, ton.f, { compacto: true, estilo: 'segmentos' }), '#domino', 'Abrir a calculadora →', 'tonelada'),
      !r25 ? vazio('03 / Diferença de tamanho') : cartao('03 / Diferença de tamanho', `${r25.razao} vezes`, '', 'comunicação social / Defesa Civil', `Comparação de valores pagos em ${r25.ano}.`,
        link(r25.dc.fonte.url, `Despesas pagas em ${r25.ano} (SICONFI) ↗`), selo(4, r25.dc, { compacto: true, estilo: 'segmentos' }), '#fatos', 'Conferir o fato →', 'razao'),
      !ctx.falhas.length ? vazio('04 / O que não aparece') : cartao('04 / O que não aparece', `${ctx.falhas.length} lacunas`, 'numero--ambar', `e ${nPed} pedidos para buscar respostas`, 'Sem documento não significa sem custo.',
        el('a', { href: '#falhas' }, 'Mapa de ausências documentais ↗'), el('span', { class: 'tarja' }, el('span', {}, 'Não documentado')), '#pedido', 'Escolher um pedido →', 'lacunas')),
    el('div', { class: 'cartao cartao--ambar lacuna-zero' },
      el('strong', {}, 'SEM NÚMERO ≠ ZERO'),
      el('p', { style: 'font-size:18px' }, 'O prejuízo dos alagamentos ficou fora da estimativa.'),
      alag ? el('p', { class: 'suave' }, alag.falta, ' Prova da falta: ', link(alag.url, alag.evidencia), '.', temPedido(ctx, alag.pedido) ? [' Para abrir essa conta: ', tagPedido(alag.pedido)] : null)
        : el('p', { class: 'suave' }, 'Os danos dos alagamentos ainda não foram pesquisados nesta cidade.')),
    el('div', { class: 'acoes' }, botao('#fatos', 'Explorar todos os dados →', true)));
}

// ---------------- Fatos ----------------
export function fatos(ctx) {
  if (!ctx.fatos.length) return semDados('t-fatos', 'Limpeza urbana / fatos', 'Os fatos aparecem aqui quando houver dados desta cidade, cada um com a sua fonte.');
  const { estado, salvar } = ctx;
  const temas = ['todos', ...new Set(ctx.fatos.map((f) => f.tema))];
  const lista = el('div', { class: 'grade grade--2 grade--fatos', id: 'lista-fatos' });
  const contagem = el('p', { class: 'etiqueta', 'aria-live': 'polite', style: 'margin:0 0 12px' });
  let nivel = '';
  const botoes = temas.map((t) => el('button', { type: 'button', class: 'botao', 'aria-pressed': String((estado.tema || 'todos') === t), dataset: { tema: t }, onclick: () => filtrar(t) }, t === 'todos' ? 'Todos' : TEMAS[t] || t));
  const sel = el('select', { id: 'f-fatos-nivel' }, el('option', { value: '' }, 'Confiança: todos'), [4, 3, 2, 1, 0].filter((n) => ctx.fatos.some((f) => f.forca === n)).map((n) => el('option', { value: String(n) }, `${n} · ${SELOS[n].nome}`)));
  sel.addEventListener('change', () => { nivel = sel.value; aplicar(); });
  function aplicar() {
    let n = 0;
    for (const c of lista.children) {
      c.hidden = (!!estado.tema && c.dataset.tema !== estado.tema) || (nivel !== '' && c.dataset.n !== nivel);
      if (!c.hidden) n++;
    }
    contagem.textContent = `${n} de ${ctx.fatos.length} fatos`;
  }
  function filtrar(t) {
    estado.tema = t === 'todos' ? null : t;
    botoes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tema === t)));
    aplicar();
    salvar();
    topo.atualizar({ quieto: true });
  }
  const doTema = () => ctx.fatos.filter((f) => !estado.tema || f.tema === estado.tema);
  let vez = 0;
  const topo = hero({
    id: 't-fatos', kicker: 'Limpeza urbana / fatos',
    frase: () => ['Que fato chama atenção em ', { rotulo: 'Tema', itens: temas.map((t) => [t, t === 'todos' ? 'todos os temas' : (TEMAS[t] || t).toLowerCase()]), valor: estado.tema || 'todos', ao: (t) => { vez = 0; filtrar(t); } }, '?'],
    dados: () => {
      const l = doTema(), f = l[vez % l.length], ficha = f.dados?.[0] ? ctx.idx.get(f.dados[0]) : null;
      return { numero: f.numero_destaque, texto: f.titulo + '.', forca: f.forca, ficha, fonte: { titulo: f.fontes[0].titulo.replace(/ · /g, ', '), url: f.fontes[0].url }, acao: [l.length > 1 ? `Ver os ${l.length} fatos ↓` : 'Ver o fato completo ↓', '#detalhe-fatos'],
        extra: l.length > 1 ? el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => { vez++; topo.atualizar(); } }, `Mostrar outro fato (${(vez % l.length) + 1} de ${l.length})`) : null };
    },
  });
  for (const f of ctx.fatos) {
    const ficha0 = f.dados?.[0] ? ctx.idx.get(f.dados[0]) : null;
    const textoCopia = `${f.titulo}\n\n${f.texto}\n\nFontes:\n${f.fontes.map((x) => `- ${x.titulo}: ${x.url}`).join('\n')}\n\nFiscaliza Cidades ${ctx.config.nome_exibicao} (CC BY 4.0)`;
    lista.append(el('article', { class: 'cartao', dataset: { tema: f.tema, n: String(f.forca) }, id: `fato-${f.id}` },
      el('p', { class: 'tema' }, `${f.id} · ${TEMAS[f.tema] || f.tema}`),
      el('p', { class: 'numero numero--grande' }, f.numero_destaque),
      el('h3', {}, f.titulo),
      el('p', { class: 'suave', style: 'font-size:14px' }, f.texto),
      el('ul', { class: 'linha-fonte', style: 'list-style:none;padding:0;display:grid;gap:4px' }, f.fontes.map((x) => el('li', {}, link(x.url, x.titulo + ' ↗')))),
      el('div', {}, seloComAviso(f.forca, ficha0, { estilo: 'meialua', ...(ficha0 ? {} : { fonte: { titulo: f.fontes[0]?.titulo, url: f.fontes[0]?.url } }) })),
      el('div', { class: 'acoes', style: 'margin-top:auto;padding-top:4px' },
        el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => copiar(textoCopia) }, 'Copiar texto + fontes'),
        botaoCompartilhar({ id: f.id, titulo: f.titulo }),
        temPedido(ctx, f.pedido) ? el('span', { class: 'suave', style: 'font-size:13px' }, 'Pedido ', tagPedido(f.pedido)) : null)));
  }
  queueMicrotask(() => filtrar(estado.tema || 'todos'));
  return el('div', {},
    topo,
    detalhe('detalhe-fatos',
      el('p', { class: 'suave' }, 'Nada aqui é acusação. Copie o texto já com os links das fontes.'),
      el('div', { class: 'filtros', role: 'group', 'aria-label': 'Filtrar fatos por tema' }, botoes),
      el('div', { class: 'filtros' }, el('label', { class: 'campo', style: 'flex:0 1 280px' }, el('span', {}, 'Filtrar por confiança'), sel)),
      contagem,
      curta(lista, 6, `Mostrar todos os fatos`)));
}

// ---------------- Taxa do lixo ----------------
export function taxa(ctx) {
  if (!ctx.taxa?.pergunta) return semDados('t-taxa', 'Limpeza urbana / taxa do lixo', 'Ainda não pesquisamos se esta cidade cobra taxa do lixo, nem com qual conta.');
  const { idx } = ctx;
  const t = ctx.taxa;
  const cmp = t.comparacao || {};
  const contratosTaxa = comSelo4(idx, cmp.contratos || []);
  const soma = somaSelo4(idx, cmp.contratos || []);
  const dec = idx.get(cmp.declarado), rec = idx.get(cmp.receita_prevista), res = idx.get(cmp.reserva);
  const anoRec = String(rec?.id || '').match(/(\d{4})$/)?.[1] || '';
  // Uma previsão por documento: a atual e as anteriores que ficaram no histórico da ficha.
  const previsoes = rec ? [{ id: 'atual', nome: rec.fase === 'PLOA' ? 'o projeto do orçamento' : `a ${rec.fase || 'LDO'} ${anoRec}`, valor: rec.valor, fonte: rec.fonte, ficha: rec },
    ...(rec.historico || []).filter((h) => h.fonte_curta && h.url).map((h, i) => ({ id: String(i), nome: `a ${h.fonte_curta}`, valor: h.valor, fonte: { titulo: h.fonte_curta, url: h.url } }))] : [];
  let qual = 'atual';
  const perguntaCurta = t.pergunta.split(/(?<=\?) /)[0], situacaoCurta = t.situacao.split(/(?<=[a-zç]\.) /)[0];
  const topo = hero({
    id: 't-taxa', kicker: 'Limpeza urbana / taxa do lixo',
    frase: () => (rec ? [`Quanto a taxa do lixo deve arrecadar${anoRec ? ` em ${anoRec}` : ''}, segundo `, { rotulo: 'Documento', itens: previsoes.map((p) => [p.id, p.nome]), valor: qual, ao: (v) => { qual = v; } }, '?'] : [perguntaCurta]),
    dados: () => {
      if (!rec) return { numero: 'Sem número', ambar: true, texto: situacaoCurta, acao: ['Ver o que foi conferido ↓', '#detalhe-taxa'] };
      const p = previsoes.find((x) => x.id === qual), o = previsoes.find((x) => x.id !== qual), d = o ? (p.valor / o.valor - 1) * 100 : 0;
      return { ...partes(p.valor), texto: o ? `${C.num(Math.abs(d))}% a ${d > 0 ? 'mais' : 'menos'} do que previa ${o.nome}.` : '', forca: rec.forca, ficha: p.ficha, fonte: { titulo: p.fonte.titulo.replace(/ · /g, ', '), url: p.fonte.url }, acao: ['Ver custos e linha do tempo ↓', '#detalhe-taxa'] };
    },
  });
  return el('div', {}, topo, detalhe('detalhe-taxa',
    rec ? el('p', { class: 'intro' }, t.pergunta) : null,
    el('div', { class: 'confronto' },
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, 'Custo declarado pela prefeitura'), ...(dec ? [el('p', { class: 'numero numero--grande' }, 'R$ ' + C.num(dec.valor / 1e6) + ' mi'), el('p', { class: 'suave' }, `Na criação da taxa.${ctx.falhas.some((f) => f.tema === 'taxa' && !f.resolvida_em) ? ' A planilha do custo não foi publicada.' : ''}`), linhaFonte(dec, null, 'sinal')] : [el('p', { class: 'numero numero--grande' }, '—'), semDoc()])),
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, `Soma de ${contratosTaxa.length} de ${(cmp.contratos || []).length} contratos de lixo / ano`),
        ...(contratosTaxa.length ? [el('p', { class: 'numero numero--grande' }, C.brlCurto(soma).replace(' milhões', ' mi')), el('p', { class: 'suave' }, contratosTaxa.map((f) => f.afirmacao.split(':')[0]).join(' · ')),
          el('div', { class: 'linha-fonte' }, selo(4, null, { estilo: 'sinal', fonte: { titulo: `Soma de ${contratosTaxa.length} contratos oficiais`, url: '#dinheiro', trecho: contratosTaxa.map((f) => C.brl(f.valor)).join(' + ') } }), etiqueta('conta'))] : [el('p', { class: 'numero numero--grande' }, '—'), semDoc()]))),
    el('ul', { class: 'lista-valores' },
      el('li', {}, el('span', {}, rec ? `Receita da taxa prevista para ${anoRec} (${rec.fase === 'PLOA' ? 'projeto da LOA' : rec.fase || 'LDO'})` : 'Receita prevista da taxa'), ...(rec ? [el('span', { class: 'v' }, C.brlCurto(rec.valor)), linhaFonte(rec, null, 'sinal'), ...(rec.historico || []).filter((h) => h.fonte_curta).map((h) => el('small', { class: 'suave' }, `Antes: ${C.brlCurto(h.valor)} (${h.fonte_curta})`))] : [semDoc()])),
      el('li', {}, el('span', {}, res ? 'Reserva de contingência somada ao custo (art. 13)' : 'Reserva de contingência somada ao custo'), ...(res ? [el('span', { class: 'v' }, `+${res.valor}%`), linhaFonte(res, null, 'sinal')] : [semDoc()]))),
    dobra('A trajetória da cobrança', `${(t.linha_do_tempo || []).length} passos, com fonte`, (t.argumento || []).map((p) => el('p', { class: 'intro' }, p)), el('ol', { class: 'tempo' }, (t.linha_do_tempo || []).map((l) => el('li', { class: l.falha ? 'falha' : '' },
      el('time', { datetime: l.data }, data(l.data)),
      el('p', {}, l.fato),
      el('div', { class: 'linha-fonte' }, l.falha ? el('span', { class: 'tarja' }, el('span', {}, 'Não documentado')) : seloComAviso(l.forca, null, { estilo: 'sinal', fonte: { titulo: l.fonte, url: l.url } }), link(l.url, l.fonte)))))),
    el('p', { class: 'cartao' }, el('span', {}, el('strong', {}, 'Situação: '), t.situacao)),
    dobra('O que a lei federal manda considerar', null,
    el('div', { class: 'cartao cartao--verde' },
      el('ul', { style: 'margin:0;padding-left:18px;display:grid;gap:8px' }, (t.lei_federal || []).map((l) => el('li', {}, l.texto, ' ', l.url ? link(l.url, 'texto da lei ↗') : null)))),
    el('p', { class: 'intro', style: 'margin-top:16px' }, t.conclusao)),
    dobra('O que cobrar antes de qualquer taxa', null, el('ol', { class: 'intro' }, (t.cobrar_antes || []).map((c) => el('li', {}, c)))),
    temPedido(ctx, 'P8') ? el('div', { class: 'acoes' }, el('span', {}, 'Para abrir essa conta: ', tagPedido('P8', { grande: true }))) : null));
}

// ---------------- Dinheiro ----------------
export function listaContratos(idx) {
  const ordenados = comSelo4(idx, CONTRATOS).sort((a, b) => b.valor - a.valor);
  return el('ul', { class: 'lista-valores', id: 'contratos', tabindex: '-1' }, ordenados.map((f) =>
    el('li', {}, el('span', {}, f.afirmacao.split(':')[0], el('br'), el('small', {}, f.periodo)), el('span', { class: 'v' }, C.brlCurto(f.valor)), linhaFonte(f, null, 'segmentos'))));
}

export function dinheiro(ctx) {
  const { idx } = ctx;
  const gasto = somaSelo4(idx, CONTRATOS);
  const nContratos = comSelo4(idx, CONTRATOS).length;
  const ja = pesquisada(ctx);
  // O ano que vale é o último fechado em comum: o de Comparar ou o mais novo das fichas pagas.
  const anoPago = C.porAno(idx, 'area_total_pago').at(-1)?.ano || C.porAno(idx, 'comunicacao_pago').at(-1)?.ano || C.porAno(idx, 'defesa_civil_pago').at(-1)?.ano;
  const doAno = (prefixo, nome, sub, cor = '') => { const l = C.porAno(idx, prefixo), x = (/_(pago|pncp)$/.test(prefixo) && l.find((y) => y.ano === anoPago)) || l.at(-1); return { id: x?.f.id, nome, sub: x ? sub(x.ano) : '', cor }; };
  const itens = [
    doAno('defesa_civil_pago', 'Defesa Civil', (a) => `pago em ${a}`, 'ambar'),
    doAno('drenagem_ldo', 'Drenagem', (a) => `previsto na LDO ${a}`, 'verde'),
    { id: 'contrato_seletiva', nome: 'Coleta seletiva', sub: 'contrato, 12 meses', cor: 'verde' },
    doAno('shows_pncp', 'Shows (contratos no PNCP)', (a) => a),
    doAno('publicidade_pago', 'Agência de publicidade', (a) => `pago em ${a}`),
    doAno('comunicacao_pago', 'Comunicação social', (a) => `pago em ${a} (SICONFI)`),
  ];
  const lista = el('ul', { class: 'blocos-lista' }, itens.map((it) => {
    const f = idx.get(it.id);
    if (!f || !Number.isFinite(f.valor)) return el('li', { class: 'blocos-item' }, el('h3', {}, it.nome, ' ', el('small', {}, it.sub)), semDoc());
    const b = C.blocos(f.valor);
    const grade = el('a', { class: 'blocos-grade', href: f.fonte.url, target: '_blank', rel: 'noopener', 'aria-label': `${b.inteiros} blocos de R$ 100 mil${b.fracao ? ' e uma parte' : ''}. Abrir o documento de origem.` });
    for (let i = 0; i < b.inteiros; i++) grade.append(el('i', { class: it.cor }));
    if (b.fracao > 0) grade.append(el('i', { class: 'parcial', title: `${C.num(b.fracao * 100)}% de um bloco` }));
    return el('li', { class: 'blocos-item' },
      el('h3', {}, it.nome, ' ', el('small', {}, it.sub)),
      el('span', { class: 'numero numero--medio' }, C.brlCurto(f.valor)),
      linhaFonte(f, null, 'segmentos'), grade);
  }));
  const areas = ['total', 'educacao', 'saude', 'urbanismo', 'servicos_urbanos', 'administracao', 'seguranca', 'cultura', 'turismo', 'saneamento']
    .map((a) => idx.get(`area_${a}_pago_${anoPago}`)).filter(Boolean);
  // Drenagem: cada documento que a cidade tem, em ordem de ano. O pago fecha o ano mais antigo da lista.
  const passosD = ['ldo', 'loa', 'ploa'].flatMap((d, i) => C.porAno(idx, `drenagem_${d}`).map((x) => ({ ...x, i, rot: `${d === 'ldo' ? 'LDO' : 'LOA'} ${x.ano} · ${['meta', 'orçamento', 'projeto'][i]}` }))).sort((a, b) => a.ano - b.ano || a.i - b.i);
  const anoD = passosD[0]?.ano, pagoD = C.porAno(idx, 'drenagem_pago').find((x) => x.ano === anoD);
  const cs = comSelo4(idx, CONTRATOS).sort((a, b) => b.valor - a.valor);
  const nomeC = (f) => ctx.config.contratos_nomes?.[f.id] || CONTRATOS_NOMES[f.id] || f.afirmacao.split(/[:(,]/)[0].trim().toLowerCase();
  let qual = '';
  const topo = hero({
    id: 't-dinheiro', kicker: 'Limpeza urbana / contratos',
    frase: () => ['Quanto custa por ano ', { rotulo: 'Contrato', itens: [['', 'cuidar do lixo e da limpeza'], ...cs.map((f) => [f.id, nomeC(f)])], valor: qual, ao: (v) => { qual = v; } }, '?'],
    dados: () => {
      const f = cs.find((x) => x.id === qual);
      if (!cs.length) return { numero: 'Sem número', ambar: true, texto: pesquisada(ctx) ? 'Os contratos desta cidade ainda não foram encontrados.' : 'Os contratos desta cidade ainda não foram pesquisados.', acao: ['Ver o que falta →', '#falhas'] };
      if (f) return { ...partes(f.valor), texto: `É ${C.num((f.valor / gasto) * 100)}% do que a cidade contrata em lixo e limpeza. Vale de ${f.periodo.replace(' a ', ' até ')}.`, forca: f.forca, ficha: f, fonte: { titulo: f.fonte.titulo.split(' (')[0].replace(/ · /g, ', '), url: f.fonte.url }, acao: ['Ver cada contrato ↓', '#contratos'] };
      const faltam = CONTRATOS.length - nContratos;
      return { ...partes(gasto), texto: `São ${nContratos} contratos, ${C.brlCurto(gasto / 365)} por dia. É o valor contratado, não o pago.${faltam ? ` Faltam documentos de ${faltam}.` : ''}`, forca: 4, fonte: { titulo: `Soma de ${nContratos} contratos oficiais`, url: '#contratos' }, acao: ['Ver cada contrato ↓', '#contratos'] };
    },
    grafico: (alvo) => alvo.replaceChildren(barras(cs.map((f) => ({ nome: nomeC(f)[0].toUpperCase() + nomeC(f).slice(1), pct: (f.valor / cs[0].valor) * 100, txt: C.brlCurto(f.valor).replace(/ milh.*/, ' mi'), aqui: f.id === qual, ao: () => { qual = qual === f.id ? '' : f.id; topo.atualizar(); alvo.querySelectorAll('button')[cs.indexOf(f)]?.focus({ preventScroll: true }); } })))),
  });
  const passo = (rot, f) => (f ? el('div', {}, el('span', { class: 'tema' }, rot), el('strong', { class: 'numero numero--medio' }, C.brlCurto(f.valor)), linhaFonte(f, null, 'segmentos')) : el('div', { class: 'falta' }, el('span', { class: 'tema' }, rot), semDoc()));
  return el('div', {},
    topo,
    detalhe('detalhe-dinheiro',
    el('h3', { class: 'subtitulo' }, 'Os contratos, do maior para o menor'),
    el('p', { class: 'intro' }, 'São valores contratados. O valor pago por contrato ainda não está somado nesta página.'),
    listaContratos(idx),
    !ja ? el('p', { class: 'cartao cartao--ambar' }, 'A limpeza urbana desta cidade ainda não foi pesquisada.') : dobra('Comparar sem esconder a escala', 'blocos de R$ 100 mil',
    el('p', { class: 'intro' }, 'Cada bloco vale R$ 100 mil. Toque nos blocos para abrir o documento de origem.'),
    el('p', { class: 'legenda-bloco' }, el('i', { 'aria-hidden': 'true' }), '= R$ 100 mil · bloco em xadrez = parte de um bloco'),
    lista,
    tabelaAlt('valores dos blocos', ['Item', 'Valor', 'Blocos'], itens.map((it) => { const f = idx.get(it.id); return f && Number.isFinite(f.valor) ? [`${it.nome} (${it.sub})`, C.brl(f.valor), C.num(f.valor / C.BLOCO, 1)] : [it.nome, 'Ainda sem documento', '—']; }))),
    !passosD.length ? null : dobra('Drenagem: seguir cada passo', 'previsto, aprovado, pago',
    el('p', { class: 'intro' }, 'Previsto → aprovado → pago. LDO e LOA são intenção; o que importa é o que foi pago.'),
    el('div', { class: 'cadeia' },
      passosD.filter((x) => x.ano === anoD).map((x) => passo(x.rot, x.f)),
      pagoD ? passo(`Pago em ${anoD}`, pagoD.f) : el('div', { class: 'falta' }, el('span', { class: 'tema' }, `Pago em ${anoD}`), el('strong', {}, 'ainda não levantado'), el('p', { style: 'font-size:13px;margin:0', class: 'suave' }, 'Vem pelos empenhos do Tribunal de Contas', temPedido(ctx, 'P4') ? [' e pelo ', pedidoLink('P4')] : null, '.')),
      passosD.filter((x) => x.ano !== anoD).map((x) => passo(x.rot, x.f))),
    el('p', { class: 'intro' }, 'Diferença grande entre previsto e pago é pergunta, não acusação.')),
    !areas.length ? null : dobra(`Despesa paga por área em ${anoPago}`, 'resumo; a divisão completa está em Orçamento e contas',
    el('div', { class: 'rolar-x' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', {}, 'Área'), el('th', { class: 'n' }, `Pago em ${anoPago}`), el('th', {}, 'Confiança'))),
      el('tbody', {}, areas.map((f) => el('tr', {}, el('td', {}, f.area), el('td', { class: 'n' }, C.brlCurto(f.valor)), el('td', {}, selo(4, f, { compacto: true, estilo: 'segmentos' }))))))),
    ctx.config.notas?.dinheiro_areas ? el('p', { class: 'intro', style: 'margin-top:12px' }, ctx.config.notas.dinheiro_areas, ' ', el('a', { href: '#falhas' }, 'falha documental'), '.') : null),
    !ja ? null : dobra('O que dá para fazer', '4 propostas',
    el('ul', { class: 'intro', style: 'display:grid;gap:6px' },
      el('li', {}, ctx.config.propostas?.lixeiras || 'Mais lixeiras e ecopontos nos lugares de maior movimento.'),
      el('li', {}, 'Cesto ou grade retentora removível na boca de lobo: quando uma boca for aberta para reparo, instalar um dispositivo que permita limpar sem quebrar.'),
      el('li', {}, 'Plano público de manutenção das galerias antes do verão.'),
      el('li', {}, 'Coleta seletiva porta a porta com cooperativas, com meta compatível com a média nacional.')),
    el('p', { class: 'suave', style: 'font-size:14px' }, 'O custo de cada proposta ainda não está documentado', temPedido(ctx, 'P4') ? [': ele é pedido no ', pedidoLink('P4'), ' (item 5)'] : null, '.'))));
}

// ---------------- O que falta: contador de/para ----------------
/** As falhas documentais e os dados antigos da Limpeza no formato das lacunas dos outros temas. Sem `tipo`, a falha é "sem resposta oficial": cada uma traz a prova da busca. */
export const falhasComoLacunas = (ctx) => [...ctx.falhas.filter((f) => !f.resolvida_em).map((f) => ({ ...f, id: `falha-${f.id}`, tipo: f.tipo || 'sem-resposta', titulo: f.titulo || TEMAS[f.tema] || null, texto: f.falta, pedido: temPedido(ctx, f.pedido) ? f.pedido : null })), ...(ctx.config.lacunas_limpeza || [])];
export const provaDa = (l) => (l.evidencia ? el('small', {}, l.tipo === 'sem-resposta' ? 'Prova da falta: ' : 'Fonte: ', l.url ? link(l.url, l.evidencia) : l.evidencia) : null);
export function falhas(ctx) {
  const lacunas = falhasComoLacunas(ctx);
  if (!lacunas.length) return semDados('t-falhas', 'Limpeza urbana / o que falta', `Nenhuma lacuna registrada ainda. Isso não quer dizer que a prefeitura documenta tudo${pesquisada(ctx) ? '' : ': a pesquisa desta cidade não começou'}.`);
  const total = ctx.falhas.length, fechadas = ctx.falhas.filter((f) => f.resolvida_em).length, abertas = total - fechadas;
  const destaque = lacunaAlagamento(ctx);
  const params = [...new Set(C.ETAPAS.flatMap((e) => e.params))].map((id) => ctx.idx.get(id)).filter((f) => f && f.etiqueta === 'falta');
  return el('div', {},
    cabeca('t-falhas', 'Limpeza urbana / o que falta', 'O que falta em Limpeza urbana', 'Sem documento não significa sem custo. Cada item traz a prova da falta ou a fonte.'),
    secoesFalta(lacunas.map((l) => ({ ...l, prova: provaDa(l) })), (l) => (l.pedido ? el('a', { class: 'botao botao--pequeno', href: `#pedido-${l.pedido}` }, 'Ver o pedido →') : null)),
    el('div', { class: 'detalhe', id: 'detalhe-falhas', tabindex: '-1' },
    dobra('Como uma lacuna fecha', 'peça, guarde e envie a resposta',
    el('div', { class: 'depara' },
      el('div', { class: 'depara__numeros' },
        el('div', { class: 'depara__bloco' }, el('span', { class: 'numero numero--ambar' }, String(abertas)), el('span', {}, 'abertas hoje')),
        el('span', { class: 'depara__seta', 'aria-hidden': 'true' }, '→'),
        el('div', { class: 'depara__bloco' }, el('span', { class: 'numero numero--verde' }, '0'), el('span', {}, 'a meta: nenhuma sem documento')),
        el('div', { class: 'depara__bloco', style: 'margin-left:auto' }, el('span', { class: 'numero' }, String(fechadas)), el('span', {}, 'fechadas com documento'))),
      el('div', { class: 'depara__barra', role: 'img', 'aria-label': `${fechadas} de ${total} lacunas fechadas` }, ctx.falhas.map((f) => el('i', { class: f.resolvida_em ? 'ok' : '', title: `${f.id}: ${f.resolvida_em ? 'fechada' : 'aberta'}` })))),
    el('ol', { class: 'como-fecha' },
      el('li', {}, el('strong', {}, 'Peça o documento'), el('span', { class: 'suave' }, 'Cada lacuna tem um pedido pronto. Copie e envie no canal oficial.')),
      el('li', {}, el('strong', {}, 'Guarde a resposta original'), el('span', { class: 'suave' }, 'O arquivo, o e-mail completo e o número do protocolo, sem editar.')),
      el('li', {}, el('strong', {}, 'Envie ao projeto'), el('span', { class: 'suave' }, 'Aqui não há formulário nem upload. A IA do projeto confere a origem, tarja dados pessoais e cataloga o documento. ', el('a', { href: '#ajuda/documentos' }, 'Como enviar →'))),
      el('li', {}, el('strong', {}, 'O número muda'), el('span', { class: 'suave' }, 'A lacuna fecha, o dado entra com a nova fonte e o contador acima diminui.'))),
    el('div', { class: 'cartao cartao--verde envio-ia' },
      el('p', { class: 'tema' }, 'Depois de pedir'),
      el('p', { style: 'font-size:20px;font-weight:500' }, 'Recebeu a resposta? Envie o documento para a IA atualizar.'),
      el('p', { class: 'suave' }, 'Sem esse envio, a lacuna continua aberta aqui, mesmo que a prefeitura tenha respondido. A IA confere a origem, tarja dados pessoais, cataloga o documento e atualiza o número desta página.'),
      el('div', { class: 'acoes', style: 'margin-top:4px' }, botao('#ajuda/documentos', 'Como enviar o documento →', true), botao('#replicar', 'Tem a sua própria cópia? Use a sua IA')))),
    destaque ? el('div', { class: 'cartao cartao--ambar', style: 'margin-top:24px' },
      el('p', { class: 'tema', style: 'color:var(--ambar)' }, 'Sem número para o prejuízo dos alagamentos'),
      el('p', { style: 'font-size:17px' }, destaque.falta),
      el('p', { class: 'suave' }, 'O que falta: danos, locais, datas e custo de cada ocorrência. Prova da falta: ', link(destaque.url, destaque.evidencia), '.'),
      el('div', { class: 'acoes', style: 'margin-top:4px' }, temPedido(ctx, 'P5') ? botao('#pedido-P5', 'Abrir o pedido de danos →', true) : null, botao('#cobertura', 'Ver cobertura por tema →'))) : null,
    dobra('O que a calculadora espera', `${params.length} números`, el('p', { class: 'intro' }, 'Estes números deixariam a calculadora do dominó completa. Quando um documento chegar, a etapa liga sozinha com o valor oficial.'),
    el('ul', { class: 'lista-clicavel' }, params.map((f, i) => el('li', {},
      el('a', { href: temPedido(ctx, f.pedido) ? `#pedido-${f.pedido}` : '#pedido' },
        el('span', { class: 'n' }, dois(i + 1)),
        el('span', {}, el('span', { class: 'titulo' }, f.afirmacao), el('span', { class: 'sub' }, `Unidade: ${f.unidade.replace('/ano', ' por ano')}`)),
        temPedido(ctx, f.pedido) ? el('span', { class: 'seta' }, tagPedido(f.pedido, { link: false })) : el('span', { class: 'seta' }, 'Pedir →'))))))));
}

// ---------------- O que conseguimos ver ----------------
export function cobertura(ctx) {
  const temas = ['lixo', 'taxa', 'gastos', 'empresas', 'eventos', 'alagamentos', 'transparencia'];
  const linhas = temas.map((t) => {
    const nd = ctx.dados.filter((f) => f.tema === t && f.etiqueta !== 'falta').length;
    const nfa = ctx.fatos.filter((f) => f.tema === t).length;
    const fl = ctx.falhas.filter((f) => f.tema === t);
    const peds = [...new Set(fl.map((f) => f.pedido))].filter((p) => temPedido(ctx, p));
    const andamento = ctx.pedidos.filter((p) => p.tema === t && p.enviado_em);
    const temModelo = peds.length > 0 || ctx.pedidos.some((p) => p.tema === t), pesquisado = nd + nfa + fl.length > 0;
    const espera = el('span', { class: 'marca-espera', 'aria-hidden': 'true' }, '…');
    return el('tr', {},
      el('td', {}, TEMAS[t]),
      el('td', {}, nd + nfa ? [el('span', { class: 'marca-ok', 'aria-hidden': 'true' }, '✓'), `${nd} dados e ${nfa} fatos com fonte`] : [espera, pesquisado ? 'nenhum dado publicado' : 'ainda sem pesquisa']),
      el('td', {}, !pesquisado ? 'ainda sem pesquisa' : el('span', { class: 'marca-x', 'aria-hidden': 'true' }, '✕'), !pesquisado ? null : fl.length ? [`${fl.length} lacuna${fl.length > 1 ? 's' : ''}${peds.length ? ' · ' : ''}`, ...peds.flatMap((p, i) => [i ? ', ' : '', pedidoLink(p)])] : 'nenhuma registrada'),
      el('td', {}, el('span', { class: 'marca-espera', 'aria-hidden': 'true' }, '…'), andamento.length ? `${andamento.length} enviado(s)` : temModelo ? 'modelo pronto, não enviado' : 'ainda sem modelo'));
  });
  return el('div', {},
    cabeca('t-cobertura', 'Cobertura / o que conseguimos ver', 'O que está aberto. O que ainda falta.', 'Dado coletado, ausência comprovada e pedido enviado são situações diferentes.'),
    el('div', { class: 'rolar-x' }, el('table', { class: 'cobertura' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Tema'), el('th', {}, 'Público e coletado'), el('th', {}, 'Não publicado'), el('th', {}, 'Já foi pedido'))),
      el('tbody', {}, linhas))),
    el('div', { class: 'cartao', style: 'margin-top:16px' },
      el('p', {}, 'Pronto para pedir não significa pedido enviado.'),
      el('p', { class: 'suave' }, 'Depois do envio, o protocolo, a data e a resposta ficam juntos aqui. ', el('a', { href: '#pedido' }, 'Escolher um modelo →'))));
}

// ---------------- Pedir ----------------
export function pedido(ctx) {
  if (!pedidosProntos(ctx).length) return semDados('t-pedido', 'Limpeza urbana / pedir', 'Os modelos de pedido nascem das lacunas desta cidade e ainda não foram escritos.');
  const s = ctx.config.sic;
  const nome = ctx.config.nome_exibicao;
  const temasP = [...new Set(pedidosProntos(ctx).map((p) => p.tema))];
  let temaP = '';
  const lista = el('div', { class: 'grade grade--2', id: 'lista-pedidos', tabindex: '-1' }, ctx.pedidos.map((p) => {
      const dias = p.enviado_em ? C.diasEntre(p.enviado_em, new Date().toISOString().slice(0, 10)) : null;
      return el('article', { class: 'cartao pedido' + (p.id === 'recurso' ? ' cartao--verde' : ''), id: `pedido-${p.id}`, tabindex: '-1' },
        el('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center' }, el('span', { style: 'display:inline-flex;align-items:center;gap:10px' }, tagPedido(p.id, { link: false, grande: true }), el('span', { class: 'tema' }, TEMAS[p.tema] || 'Geral')), el('span', { class: 'pilula' + (p.status.startsWith('urgente') ? ' pilula--falta' : '') }, p.status)),
        el('h3', {}, p.id === 'recurso' ? 'Se a resposta não trouxer o documento' : p.titulo),
        el('p', { class: 'suave', style: 'font-size:13px' }, `Para: ${p.orgao}. `, p.id === 'recurso' ? `Prazo para recorrer: ${s.recurso_dias} dias.` : dias === null ? `Prazo: ${s.prazo_dias} dias depois do envio.` : el('span', { class: 'dias' }, `${dias} de ${s.prazo_dias} dias`)),
        el('details', { class: 'pedido__texto' }, el('summary', {}, 'Ler o texto do pedido'), el('pre', { tabindex: '0', 'aria-label': `Texto do pedido ${p.id}` }, p.texto)),
        el('div', { class: 'acoes', style: 'margin-top:4px' }, el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => copiar(p.texto) }, p.id === 'recurso' ? 'Copiar recurso' : 'Copiar modelo')));
    }));
  const doTema = () => pedidosProntos(ctx).filter((p) => !temaP || p.tema === temaP);
  const topo = hero({
    id: 't-pedido', kicker: 'Limpeza urbana / pedir',
    frase: () => ['O que você quer perguntar à prefeitura sobre ', { rotulo: 'Assunto', itens: [['', 'qualquer assunto'], ...temasP.map((t) => [t, (TEMAS[t] || t).toLowerCase()])], valor: temaP, ao: (v) => { temaP = v; } }, '?'],
    dados: () => { const l = doTema(), n = l.length; return { numero: String(n), unidade: n === 1 ? 'pedido pronto' : 'pedidos prontos', texto: n === 1 ? `${l[0].titulo}.` : `É só copiar e enviar. O prazo de resposta é de ${s.prazo_dias} dias.`, acao: [n === 1 ? 'Ver o pedido ↓' : 'Escolher um pedido ↓', '#lista-pedidos'] }; },
    aoMudar: () => ctx.pedidos.forEach((p) => { const a = document.getElementById(`pedido-${p.id}`); if (a) a.hidden = !!temaP && p.tema !== temaP && p.id !== 'recurso'; }),
  });
  return el('div', {},
    topo,
    detalhe('detalhe-pedido',
    el('p', { class: 'suave' }, 'Pedir é um direito de qualquer pessoa. Nenhum destes modelos foi enviado por esta ferramenta.'),
    curta(lista, 4, 'Mostrar todos os pedidos'),
    el('h4', { style: 'font-size:20px;margin:28px 0 12px' }, 'Como pedir'),
    el('div', { class: 'passos-pedido' },
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, '1. Escolha e copie'), el('p', {}, 'Peça o documento, não uma opinião.')),
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, '2. Envie no canal oficial'), el('p', {}, `Em ${nome}: `, link(s.site_pedido, s.canal), '.')),
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, '3. Guarde o protocolo'), el('p', {}, `Prazo: ${s.prazo} dias. Acompanhe a resposta.`)),
      el('div', { class: 'cartao cartao--verde' }, el('p', { class: 'tema' }, '4. Envie a resposta à IA'), el('p', {}, 'Sem isso, o número não muda aqui. ', el('a', { href: '#ajuda/documentos' }, 'Como enviar →')))),
    el('details', { class: 'cartao', style: 'margin-bottom:20px' },
      el('summary', {}, 'Passo a passo completo do pedido de informação'),
      el('ol', { style: 'padding-left:20px;margin:8px 0 0;display:grid;gap:6px;font-size:14px' },
        el('li', {}, el('strong', {}, 'O que é: '), 'pela Lei 12.527/2011, qualquer pessoa pode pedir informação à prefeitura, de graça, sem dizer o motivo.'),
        el('li', {}, el('strong', {}, 'Por onde: '), `em ${nome}, pela ${s.canal}: `, link(s.site_pedido, 'site'), `, app ou telefone ${s.telefone}, pelo e-mail da Ouvidoria (${s.email}) ou pessoalmente. `, link(s.url, 'Página oficial'), '.'),
        el('li', {}, el('strong', {}, 'O que precisa: '), 'nome e documento. Algumas plataformas, como o Fala.BR, permitem pedir que a identidade seja preservada.'),
        el('li', {}, el('strong', {}, 'Prazo: '), `em ${nome}, ${s.prazo} dias (`, link(s.decreto_url, s.decreto), '). Na lei federal, 20 + 10 dias.'),
        el('li', {}, el('strong', {}, 'Se não responderem: '), `cabe recurso em até ${s.recurso_dias} dias. O modelo está no fim da lista.`),
        el('li', {}, el('strong', {}, 'Dica: '), 'um assunto por pedido, peça documentos que já existem (contrato, planilha, medição) e peça em planilha.'),
        el('li', {}, el('strong', {}, 'Quer fazer em público? '), 'No ', link('https://queremossaber.org.br', 'Queremos Saber'), ' o pedido e a resposta ficam visíveis para todos.'))),
    el('p', { class: 'suave', style: 'margin-top:16px;font-size:14px' }, 'Peça acesso aos registros existentes. Se não houver registro, peça que isso seja informado expressamente.')));
}

export { CONTRATOS, TEMAS, SELOS };
