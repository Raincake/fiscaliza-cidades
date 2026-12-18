// calculadora.js — efeito dominó: abas por assunto à esquerda; à direita, o total com o que entra na conta e o que fica de fora.
// As contas são as de calculo.js (docs/METODOLOGIA.md). Preço documentado pela cidade fica fixo; quantidade é de quem simula.
import { el, link } from './util.js';
import { seloComAviso } from './selo.js';
import * as C from './calculo.js';
import { graficoCascata, tabelaAlt } from './graficos.js';
import { hero, detalhe, dobra } from './hero.js';
import { tagPedido, temPedido } from './tags.js';
import { gastoContratos, pesquisada } from './secoes.js';

// Cada número que a pessoa pode testar. Valores guardados em unidade interna (fração = 0 a 1).
//   un: unidade ao lado do número (um, vários)     pergunta: o que a pessoa responde
const PASSOS = {
  param_t_difuso_ano: { passo: 50, min: 0, max: 5000, un: ['tonelada', 'toneladas'], pergunta: 'Quantas toneladas de lixo jogado na rua e na praia por ano?' },
  param_horas_hidrojato_ano: { passo: 8, min: 0, max: 10000, un: ['hora', 'horas'], pergunta: 'Quantas horas de caminhão hidrojato por ano?' },
  param_intervencoes_ano: { passo: 5, min: 0, max: 500, un: ['boca de lobo', 'bocas de lobo'], pergunta: 'Quantas por ano?' },
  param_km_valas_ano: { passo: 1, min: 0, max: 2000, un: ['km', 'km'], pergunta: 'Quantos quilômetros por ano?' },
  param_fracao_recuperavel: { passo: 1, min: 0, max: 50, un: ['% reciclado', '% reciclados'], pct: true, pergunta: 'Que parte dos recicláveis daria para recuperar?' },
  preco_hidrojato_h: { passo: 10, min: 0, max: 3000, un: ['real por hora', 'reais por hora'], preco: 'por hora' },
  param_preco_intervencao: { passo: 100, min: 0, max: 50000, un: ['real cada', 'reais cada'], preco: 'cada' },
  preco_valas_km: { passo: 100, min: 0, max: 100000, un: ['real por km', 'reais por km'], preco: 'por km' },
};
const DOCUMENTO = { coleta_destinacao_rs_t: 'preço da coleta e do destino por tonelada', destinacao_rs_t: 'preço do destino final por tonelada', reciclaveis_secos_mes: 'recicláveis secos por mês', meta_reciclagem_ano: 'meta de reciclagem por ano' };
const ASSUNTOS = [['Recolher', ['e1']], ['Bocas de lobo', ['e2', 'e3']], ['Valas e córregos', ['e4']], ['Alagamento', ['e5', 'e6']], ['Saúde', ['e7']], ['Turismo', ['e8']], ['Reciclagem', ['e9']]];
const CURTO = { e1: 'Recolher', e2: 'Desentupir', e3: 'Refazer bocas de lobo', e4: 'Valas e córregos', e5: 'Alagamento', e6: 'Alagamento', e7: 'Saúde', e8: 'Turismo', e9: 'Reciclagem' };
const TITULO = { e5: 'Danos em casas e comércios', e6: 'Danos em ruas e prédios públicos', e7: 'Doenças ligadas ao lixo e à enchente', e8: 'Turistas que evitam lugar sujo', e1: 'Recolher o lixo da rua e da praia', e2: 'Desentupir bocas de lobo', e3: 'Refazer bocas de lobo quebradas', e4: 'Limpar valas, córregos e galerias', e9: 'Aterrar o que podia ser reciclado' };
const porId = Object.fromEntries(C.ETAPAS.map((e) => [e.id, e]));
const intervalo = (min, max, fmt = C.brl) => (min === max ? fmt(min) : `${fmt(min)} a ${fmt(max)}`);
/** Simulação pequena: com uma casa, para o total bater com as linhas. */
const valorCurto = (v) => (v >= 1e3 && v < 1e6 ? `R$ ${C.num(v / 1e3, 1).replace(/,0$/, '')} mil` : C.brlCurto(v));
/** "R$ 12,4 mil a R$ 20,4 mil" → "R$ 12,4 a 20,4 mil", quando a unidade é a mesma. */
const faixaCurta = (t) => {
  const [a, b] = [valorCurto(t.min), valorCurto(t.max)].map((x) => x.replace(/ /g, ' ')), ua = a.split(' ').slice(2).join(' '), ub = b.split(' ').slice(2).join(' ');
  return a === b ? a : ua === ub && ua ? `${a.slice(0, -ua.length - 1)} a ${b.slice(3)}` : `${a} a ${b}`;
};

/** Botões − e + com o número no meio. */
function controle(id, cfg, rotulo, valor, aoMudar) {
  const mostrar = (v) => (cfg.pct ? Math.round(v * 100) : v), ler = (n) => (cfg.pct ? n / 100 : n);
  const inp = el('input', { type: 'number', inputmode: 'decimal', min: cfg.min, max: cfg.max, step: cfg.passo, 'aria-label': rotulo }), un = el('span', { class: 'calc__un' });
  const pintar = (v) => { inp.value = String(mostrar(v || 0)); un.textContent = cfg.un[mostrar(v || 0) === 1 ? 0 : 1]; };
  const definir = (n, livre) => { const v = ler(Math.max(cfg.min, Math.min(cfg.max, livre ? n : Math.round(n / cfg.passo) * cfg.passo || 0))); pintar(v); aoMudar(v); };
  const atual = () => Number(String(inp.value).replace(',', '.')) || 0;
  inp.addEventListener('change', () => definir(atual(), true)); // número digitado vale como foi escrito
  const no = el('div', { class: 'calc__controle', role: 'group', 'aria-label': rotulo },
    el('button', { type: 'button', class: 'botao', 'aria-label': `Diminuir: ${rotulo}`, onclick: () => definir(atual() - cfg.passo) }, '−'), inp,
    el('button', { type: 'button', class: 'botao', 'aria-label': `Aumentar: ${rotulo}`, onclick: () => definir(atual() + cfg.passo) }, '+'), un);
  pintar(valor);
  no.pintar = pintar;
  return no;
}

export function domino(ctx) {
  const { idx, estado, salvar } = ctx;
  const gasto = gastoContratos(idx), controles = {}, resultado = el('div', { class: 'cartao calc__res', 'aria-live': 'polite' });
  const grafico = el('div', { class: 'grafico grafico-cascata' }), tabela = el('div', {}), origens = el('div', { class: 'origens' });
  const nomes = Object.fromEntries(C.ETAPAS.map((e) => [e.id, `${String(e.n).padStart(2, '0')}. ${e.nome}`]));
  const v = (id) => (id in estado.p ? estado.p[id] : 0), simula = (id) => PASSOS[id] && C.ehFalta(idx.get(id));
  /** Documentos sem os quais a conta da etapa não existe, porque a pessoa não tem como simular. */
  const semDoc = (e) => e.params.filter((id) => !PASSOS[id] && C.ehFalta(idx.get(id)));
  const preenchida = (e) => !e.semPreco && !semDoc(e).length && e.params.every((id) => !simula(id) || v(id) > 0);
  const naConta = (e) => preenchida(e) && estado.e.includes(e.id);
  const ligar = (e, on) => { estado.e = on ? [...new Set([...estado.e, e.id])] : estado.e.filter((x) => x !== e.id); };

  // ---------- Os cartões de cada assunto ----------
  const precoDoc = (f, cfg) => { const t = C.trio(f); return el('p', { class: 'calc__preco' }, `Preço na cidade: ${intervalo(t.min, t.max)} ${cfg}. `, seloComAviso(f.forca, f, { compacto: true, estilo: 'segmentos' }), ' ', f.fonte?.url ? link(f.fonte.url, 'Ver fonte ↗') : null); };
  const etapa = (e) => {
    const falta = semDoc(e);
    if (e.semPreco || falta.length) {
      return el('div', { class: 'cartao calc__q', id: `etapa-${e.id}` }, el('h3', {}, TITULO[e.id] || CURTO[e.id]),
        el('p', { class: 'suave' }, e.foraDaSoma ? 'Fica fora da soma, mesmo com dados: turismo depende de muitas outras causas.' : falta.length ? `Falta documento: ${falta.map((id) => DOCUMENTO[id] || id.replace(/_/g, ' ')).join(' e ')}.` : pesquisada(ctx) ? 'Sem documento com a quantidade e o custo, não há conta a fazer.' : 'Ainda não pesquisado nesta cidade.'),
        el('p', { class: 'calc__preco' }, `A conta seria: ${e.formula}. `, temPedido(ctx, e.pedido) ? ['Para ter este número: ', tagPedido(e.pedido)] : null));
    }
    const campos = e.params.filter(simula).sort((a, b) => !!PASSOS[a].preco - !!PASSOS[b].preco).map((id) => {
      const cfg = PASSOS[id], rot = cfg.pergunta || `Qual preço testar, ${cfg.preco}? A cidade não publica este valor.`;
      const c = controle(id, cfg, rot, v(id), (n) => { if (n > 0) estado.p[id] = n; else delete estado.p[id]; ligar(e, preenchida(e)); recalcular(); });
      controles[id] = c;
      return el('div', { class: 'calc__campo' }, el('p', { class: 'suave' }, rot), c);
    });
    const docs = e.params.filter((id) => !simula(id)).map((id) => { const f = idx.get(id), t = C.trio(f); return PASSOS[id]?.preco ? precoDoc(f, PASSOS[id].preco) : /rs_t$/.test(id) ? precoDoc(f, 'por tonelada') : el('p', { class: 'calc__preco' }, `${f.afirmacao}: ${intervalo(t.min, t.max, (n) => C.comUnidade(n, f.unidade))}. `, seloComAviso(f.forca, f, { compacto: true, estilo: 'segmentos' }), ' ', f.fonte?.url ? link(f.fonte.url, 'Ver fonte ↗') : null); });
    return el('div', { class: 'cartao calc__q', id: `etapa-${e.id}` }, el('h3', {}, TITULO[e.id]), campos, docs);
  };
  let aberto = Math.max(0, ASSUNTOS.findIndex(([, ids]) => ids.some((id) => naConta(porId[id]))));
  if (!estado.e.length) aberto = 1;
  const paineis = ASSUNTOS.map(([, ids], i) => el('div', { id: `calc-painel-${i}`, role: 'tabpanel', 'aria-labelledby': `calc-aba-${i}`, class: 'calc__painel' }, ids.map((id) => etapa(porId[id]))));
  const abas = ASSUNTOS.map(([nome], i) => el('button', { type: 'button', role: 'tab', id: `calc-aba-${i}`, 'aria-controls': `calc-painel-${i}`, onclick: () => abrir(i) }, nome, el('i', { 'aria-hidden': 'true' }), el('span', { class: 'visualmente-oculto' })));
  function abrir(i, foco) {
    aberto = (i + abas.length) % abas.length;
    abas.forEach((a, k) => { a.setAttribute('aria-selected', String(k === aberto)); a.tabIndex = k === aberto ? 0 : -1; });
    paineis.forEach((p, k) => { p.hidden = k !== aberto; });
    if (foco) abas[aberto].focus();
  }
  const barra = el('div', { class: 'calc__abas', role: 'tablist', 'aria-label': 'Assuntos da calculadora' }, abas);
  barra.addEventListener('keydown', (ev) => { const j = { ArrowRight: aberto + 1, ArrowLeft: aberto - 1, Home: 0, End: abas.length - 1 }[ev.key]; if (j !== undefined) { ev.preventDefault(); abrir(j, true); } });

  // ---------- O quadro do total ----------
  const quanto = (e) => e.params.filter(simula).map((id) => { const c = PASSOS[id], n = c.pct ? Math.round(v(id) * 100) : v(id); return c.preco ? `${C.brl(n)} ${c.preco}` : `${C.num(n, Number.isInteger(n) ? 0 : 2)} ${c.un[n === 1 ? 0 : 1]}`.replace(' %', '%'); }).join(', ');
  const ln = (nome, apoio, valor, classe) => el('li', {}, el('span', {}, nome, apoio ? el('small', {}, apoio) : null), el('span', { class: classe }, valor));
  function pintarTotal(r) {
    const t = r.total, dentro = C.ETAPAS.filter(naConta), fora = C.ETAPAS.filter((e) => !naConta(e));
    const motivo = (e) => (e.foraDaSoma ? 'fora por regra' : e.semPreco || semDoc(e).length ? (pesquisada(ctx) ? 'sem documento' : 'sem pesquisa') : preenchida(e) ? 'fora da conta' : e.params.some((id) => simula(id) && !PASSOS[id].preco && !v(id)) ? 'sem quantidade' : 'sem preço');
    const grupos = new Map();
    for (const e of fora) { const m = motivo(e); grupos.set(m, [...new Set([...(grupos.get(m) || []), CURTO[e.id]])]); }
    const frase = (l) => [l[0], ...l.slice(1).map((x) => x[0].toLowerCase() + x.slice(1))].join(', ');
    resultado.replaceChildren(...[
      el('p', { class: 'suave' }, 'Sua simulação, por ano'),
      dentro.length ? el('p', { class: 'calc__total' }, t.min === t.max ? valorCurto(t.provavel) : [valorCurto(t.min), el('br'), `a ${valorCurto(t.max)}`]) : el('p', { class: 'calc__total calc__total--vazio' }, 'Sem conta ainda'),
      el('p', { class: 'suave' }, dentro.length ? 'As quantidades são suas. Os preços são de documentos, menos os que você testou.' : 'Informe uma quantidade ao lado para ver o valor.'),
      dentro.length ? el('h4', {}, 'O que está na conta') : null,
      dentro.length ? el('ul', {}, dentro.map((e) => { const x = r.linhas.find((l) => l.id === e.id).valor; return ln(CURTO[e.id], quanto(e), faixaCurta(x)); })) : null,
      el('h4', {}, 'O que ficou de fora'),
      el('ul', {}, [...grupos].map(([m, l]) => ln(frase(l), null, m, /documento|pesquisa/.test(m) ? 'calc__alerta' : 'suave'))),
      gasto == null ? null : el('p', { class: 'calc__nota' }, `Não se soma ao que a cidade paga em contratos de lixo e limpeza: ${C.brlCurto(gasto)} por ano.`),
      dentro.length ? el('button', { type: 'button', class: 'link-botao', onclick: recomecar }, 'Recomeçar simulação') : null].filter(Boolean));
  }

  // Parte documentada pela cidade e parte simulada, sempre separadas.
  const docDomino = C.documentadoDomino(idx);
  function pintarOrigens(lig, linhasConta) {
    const daEtapa = (id) => linhasConta.find((l) => l.id === id)?.valor?.provavel || 0, o = C.separarOrigens(idx, lig, estado.p);
    const fichaDoc = (f, extra) => { const t = C.trio(f); return el('li', {}, el('span', {}, f.afirmacao, ': ', el('strong', {}, intervalo(t.min, t.max, (n) => C.comUnidade(n, f.unidade))), f.periodo ? el('span', { class: 'suave' }, ` · ${f.periodo}`) : null), extra || null, el('div', { class: 'linha-fonte' }, seloComAviso(f.forca, f, { estilo: 'sinal' }), f.fonte?.url ? link(f.fonte.url, 'ver fonte ↗') : null)); };
    const docs = [...o.cidade.map(({ f }) => fichaDoc(f)), ...docDomino.map((f) => fichaDoc(f, el('p', { class: 'suave', style: 'margin:2px 0 0' }, daEtapa(f.domino) > 0 ? `Gasto real, fora da soma. Sua simulação de "${CURTO[f.domino].toLowerCase()}" equivale a ${C.pct(daEtapa(f.domino) / f.valor)} deste valor.` : 'Gasto real, fora da soma: serve de base para conferir a simulação.')))];
    const sims = o.simulado.map(({ id }) => el('li', {}, `${PASSOS[id].pergunta || `Preço testado, ${PASSOS[id].preco}`} `, el('strong', {}, PASSOS[id].pct ? C.pct(v(id)) : PASSOS[id].preco ? C.brl(v(id)) : C.num(v(id), Number.isInteger(v(id)) ? 0 : 2))));
    origens.replaceChildren(el('div', { class: 'cartao' }, el('p', { class: 'tema' }, 'Parte documentada pela cidade'), docs.length ? el('ul', { class: 'origens__lista' }, docs) : el('p', { class: 'suave' }, 'Nenhum número desta conta tem documento da cidade ainda.')),
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, 'Parte que você simulou'), sims.length ? el('ul', { class: 'origens__lista' }, sims) : el('p', { class: 'suave' }, 'Informe uma quantidade para simular.')));
  }
  function recalcular() {
    const lig = new Set(C.ETAPAS.filter(naConta).map((e) => e.id)), r = C.cascata(idx, lig, estado.p);
    ctx.total = r.total;
    pintarTotal(r); pintarOrigens(lig, r.linhas);
    abas.forEach((a, i) => { const on = ASSUNTOS[i][1].some((id) => lig.has(id)); a.classList.toggle('calc__ok', on); a.querySelector('.visualmente-oculto').textContent = on ? ', na conta' : ''; });
    parteConta.hidden = !lig.size;
    graficoCascata(grafico, r.linhas, nomes);
    tabela.replaceChildren(tabelaAlt('a conta de cada etapa', ['Etapa', 'Mínimo', 'Central', 'Máximo'], r.linhas.filter((l) => l.valor).map((l) => [nomes[l.id], C.brl(l.valor.min), C.brl(l.valor.provavel), C.brl(l.valor.max)])));
    salvar();
  }
  function recomecar() { estado.p = {}; estado.e = ctx.etapasPadrao.slice(); for (const c of Object.values(controles)) c.pintar(0); recalcular(); abas[aberto].focus(); }
  const parteConta = dobra('A conta, etapa por etapa', 'gráfico e tabela', grafico, tabela);

  // Preço da tonelada: só números documentados da própria cidade.
  const tons = [['coleta_destinacao_rs_t', 'da coleta ao destino final', 'É o preço por tonelada da coleta somado ao do destino final.'], ['destinacao_rs_t', 'só no destino final', 'É o preço por tonelada do transporte e do destino final, sem a coleta.']].map(([id, nome, texto]) => ({ id, nome, texto, f: idx.get(id) })).filter((x) => x.f && C.ehDaCidade(x.f) && Number.isFinite(x.f.valor) && x.f.forca >= 3);
  let qualTon = tons[0]?.id;
  const topo = hero({
    id: 't-domino', kicker: 'Limpeza urbana / calculadora',
    frase: () => (tons.length ? ['Quanto custa cada tonelada de lixo, ', { rotulo: 'Parte do serviço', itens: tons.map((x) => [x.id, x.nome]), valor: qualTon, ao: (n) => { qualTon = n; } }, '?'] : ['Quanto custa cada tonelada de lixo?']),
    dados: () => {
      const x = tons.find((y) => y.id === qualTon);
      if (!x) return { numero: 'Sem número', ambar: true, texto: 'O preço por tonelada desta cidade ainda não tem documento.', acao: ['Abrir a calculadora ↓', '#detalhe-domino'] };
      return { numero: C.brl(x.f.valor).replace(/,00$/, ''), texto: x.texto, forca: x.f.forca, ficha: x.f, fonte: { titulo: (x.f.fonte?.titulo || 'Documento de origem').replace(/ · /g, ', '), url: x.f.fonte?.url }, acao: ['Abrir a calculadora ↓', '#detalhe-domino'] };
    },
  });
  abrir(aberto);
  queueMicrotask(recalcular);
  return el('div', {}, topo,
    el('div', { class: 'detalhe', id: 'detalhe-domino', tabindex: '-1' },
      el('h3', { class: 'detalhe__titulo' }, 'Quanto custa o lixo fora do lugar?'),
      el('p', { class: 'suave' }, 'Escolha um assunto, informe a quantidade e veja a conta. É uma simulação sua, não um gasto da prefeitura.'),
      el('div', { class: 'calc' }, barra, el('div', { class: 'calc__duo' }, resultado, el('div', {}, paineis))),
      dobra('De onde vem a conta', 'documento da cidade e simulação sua', origens, el('p', { style: 'margin-top:14px' }, el('a', { href: '#ajuda/calculos' }, 'Ver premissas e fórmulas →'))),
      parteConta));
}
