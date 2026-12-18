// empresas.js — aba Empresas: a pergunta escolhe a empresa e o serviço; embaixo vêm as atividades, o preço de cada
// serviço dentro da própria cidade, o contrato e os registros. Empresa é sempre identificada pelo CNPJ.
// Situação, matriz ou filial e endereço vêm só de cadastro.json (skill/ferramentas/consultar_cnpj.mjs). Dados: empresas.json e precos.json.
import { el, link, data, copiar, movimentoReduzido } from './util.js';
import { selo } from './selo.js';
import * as C from './calculo.js';
import { tagPedido, temPedido } from './tags.js';
import { hero, detalhe, dobra, semDados } from './hero.js';
import { barras } from './graficos.js';
import { partes } from './temas.js';
import { limpar, formatar, endereco, mapa, titulo, filiaisRuins, EM_VERIFICACAO, FECHADA } from './cnpj.js';

const SVG = 'http://www.w3.org/2000/svg';
const sv = (tag, at = {}, texto) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); if (texto !== undefined) n.textContent = texto; return n; };
const soNum = limpar;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesAno = (d) => { const [a, m] = d.split('-'); return `${MESES[m - 1]} de ${a}`; };
const arred = (v) => (v >= 1000 ? Math.round(v) : Math.round(v * 100) / 100);
const preco = (v) => 'R$ ' + v.toLocaleString('pt-BR', v >= 1000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtd = (v) => (v >= 1e6 ? `${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} milhões` : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 }));
const pct = (a, b) => (b / a - 1) * 100;

/** Compras em que o serviço aparece, na ordem do tempo. */
const etapas = (ctx, s) => ctx.precos.compras.filter((c) => s.precos[c.id]).map((c) => ({ ...c, ...s.precos[c.id] }));
/** Maior mudança entre duas estimativas seguidas, se passar de 20%. É a base da pergunta. */
export function maiorMudanca(lista) {
  let m = null;
  for (let i = 1; i < lista.length; i++) {
    const p = pct(lista[i - 1].estimado, lista[i].estimado);
    if (Math.abs(p) >= 20 && (!m || Math.abs(p) > Math.abs(m.pct))) m = { de: lista[i - 1], para: lista[i], pct: p };
  }
  return m;
}

function grafico(ctx, s, ids, largo) {
  const lista = ctx.precos.compras.filter((c) => ids.has(c.id));
  const W = largo ? 560 : 400, H = 250, base = H - 50;
  const ps = lista.map((c) => s.precos[c.id]);
  const max = Math.max(...ps.flatMap((p) => (p ? [p.estimado, p.contratado || 0] : [0]))) * 1.1;
  const x = (i) => (lista.length === 1 ? W / 2 : W * 0.16 + (W * 0.68 * i) / (lista.length - 1));
  const y = (v) => base - (v / max) * (base - 44);
  const frase = lista.map((c, i) => (ps[i] ? `${c.rotulo}: estimado ${preco(ps[i].estimado)}${ps[i].contratado ? `, contratado ${preco(ps[i].contratado)}` : ''}` : `${c.rotulo}: não consta`)).join('; ');
  const g = sv('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${s.nome}, preço por ${s.unidade}. ${frase}.`, class: 'precos__grafico' });
  g.append(sv('line', { x1: 0, x2: W, y1: base, y2: base, class: 'pg-base' }));
  const pts = ps.map((p, i) => (p ? `${x(i)},${y(p.estimado)}` : null)).filter(Boolean);
  if (pts.length > 1) g.append(sv('polyline', { points: pts.join(' '), class: 'pg-linha' }));
  lista.forEach((c, i) => {
    g.append(sv('text', { x: x(i), y: H - 12, 'text-anchor': 'middle' }, c.rotulo));
    const p = ps[i];
    if (!p) { g.append(sv('text', { x: x(i), y: base - 12, 'text-anchor': 'middle' }, 'não consta')); return; }
    const desce = i > 0 && ps[i - 1] && ps[i - 1].estimado > p.estimado * 1.4;
    g.append(sv('circle', { cx: x(i), cy: y(p.estimado), r: 5.5, class: 'pg-est' }),
      sv('text', { x: x(i) + (desce ? 18 : 0), y: y(p.estimado) - (desce ? 20 : 13), 'text-anchor': 'middle', class: 'pg-valor' }, preco(p.estimado)));
    if (p.contratado) {
      const yc = y(p.contratado);
      g.append(sv('circle', { cx: x(i), cy: yc, r: 5.5, class: 'pg-cont' }),
        sv('text', { x: x(i) + 12, y: yc + 19, class: 'pg-contv' }, preco(p.contratado)));
    }
  });
  return g;
}

function tabela(ctx, servicos, ids, escolher) {
  const cs = ctx.precos.compras.filter((c) => ids.has(c.id));
  const linhas = servicos.map((s) => {
    const m = maiorMudanca(etapas(ctx, s));
    return el('tr', { dataset: { servico: s.id } }, el('th', { scope: 'row' }, el('button', { type: 'button', class: 'link-botao', onclick: () => escolher(s.id) }, s.nome), el('small', {}, `por ${s.unidade}`)),
      cs.flatMap((c) => {
        const p = s.precos[c.id];
        return [el('td', {}, p ? preco(p.estimado) : 'não consta'), c.empresa ? el('td', { class: 'contratado' }, p?.contratado ? preco(p.contratado) : '–') : null];
      }),
      cs.length > 1 ? el('td', { class: m ? 'mudou' : '' }, m ? `${m.pct > 0 ? '+' : '−'}${Math.abs(m.pct).toFixed(0)}%` : 'menos de 20%') : null);
  });
  return el('div', { class: 'precos__todos' },
    el('div', { class: 'precos__rola', tabindex: '0', role: 'region', 'aria-label': 'Tabela de preços' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Serviço'),
        cs.flatMap((c) => [el('th', { scope: 'col' }, 'Estimado', el('br'), c.rotulo), c.empresa ? el('th', { scope: 'col', class: 'contratado' }, 'Contratado', el('br'), c.rotulo) : null]),
        cs.length > 1 ? el('th', { scope: 'col' }, 'Maior mudança', el('br'), 'na estimativa') : null)),
      el('tbody', {}, linhas))));
}

const legenda = () => el('p', { class: 'precos__legenda' }, el('strong', {}, 'Como ler os preços de outras cidades. '),
  'Cada prefeitura mede e descreve o serviço de um jeito: por km, por hora, com ou sem recolher o material. Use a diferença como pergunta, não como prova.');

function painelServico(ctx, s, ids) {
  const lista = etapas(ctx, s).filter((c) => ids.has(c.id));
  const m = maiorMudanca(lista);
  const pergunta = m ? `Por que a estimativa de “${s.nome}” ${m.pct > 0 ? 'subiu' : 'caiu'} de ${preco(m.de.estimado)} para ${preco(m.para.estimado)} por ${s.unidade} entre ${mesAno(m.de.data)} e ${mesAno(m.para.data)}?` : null;
  const textoPergunta = m ? [`À Prefeitura de ${ctx.config.nome_exibicao}:`, pergunta, 'Peço cópia da pesquisa de preços e da memória de cálculo das duas estimativas, com base na Lei 12.527/2011 (Lei de Acesso à Informação).', `Fontes (PNCP, consulta em ${data(ctx.precos.consultado_em)}):`, `${m.de.nome}, item ${m.de.item}: ${m.de.url}`, `${m.para.nome}, item ${m.para.item}: ${m.para.url}`].join('\n') : '';
  const ficha = { afirmacao: `${s.nome_oficial} · preço por ${s.unidade}`, fonte: { titulo: ctx.precos.fonte, url: lista[0].url, consultado_em: ctx.precos.consultado_em } };
  const no = el('div', { class: 'precos__painel' },
    el('h4', {}, s.nome),
    el('p', { class: 'suave precos__qtd' }, 'Quantidade pedida: ', lista.map((c) => `${qtd(c.quantidade)}${s.unidade === 'm²' && c.quantidade >= 1e6 ? ' de' : ''} ${s.unidade === 'tonelada' ? 'toneladas' : s.unidade === 'mês' ? 'meses' : s.unidade} em ${c.meses} meses (${c.rotulo})`).join('; '), '.'),
    s.nota ? el('p', { class: 'suave' }, s.nota) : null,
    m ? el('div', { class: 'precos__pergunta' }, el('p', {}, el('span', { class: 'etiqueta' }, 'Pergunta para a prefeitura'), pergunta),
      el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => copiar(textoPergunta) }, 'Copiar pergunta com fontes'))
      : el('p', { class: 'suave' }, lista.length > 1 ? 'As estimativas da prefeitura mudaram menos de 20% entre uma compra e outra.' : 'Este serviço só aparece numa compra. Ainda não há o que comparar dentro da cidade.'),
    el('div', { class: 'linha-fonte' }, selo(4, ficha, { estilo: 'segmentos' }), lista.map((c) => link(c.url, `${c.nome} (${c.situacao}) ↗`))),
    el('div', { class: 'precos__outras' }, el('h4', {}, 'O mesmo serviço em outras cidades'),
      s.outras.length ? el('ul', {}, s.outras.map((o) => el('li', {}, el('span', {}, link(o.url, o.cidade)), el('span', { class: 'num' }, `${preco(o.valor)}/${o.unidade}`),
        el('small', {}, `${o.tipo === 'estimado' ? 'Estimativa' : 'Contratado'}, ${data(o.data)}. ${o.obs}`)))) : el('p', { class: 'suave' }, 'Sem base para comparar: ainda não há um serviço igual, na mesma medida, neste levantamento.')));
  return no;
}

/** Serviços com preço no contrato desta empresa, e as compras em que eles aparecem. */
function precosDa(ctx, e) {
  const ganhas = (ctx.precos?.compras || []).filter((c) => c.cnpj && c.cnpj === soNum(e.cnpj));
  if (!ganhas.length || e.tarjar) return null;
  const servicos = ctx.precos.servicos.filter((s) => ganhas.some((c) => s.precos[c.id]?.contratado));
  return { ganhas, servicos, ids: new Set(ctx.precos.compras.filter((c) => servicos.some((s) => s.precos[c.id])).map((c) => c.id)) };
}

function blocoPrecos(ctx, P, escolher) {
  if (!P) return el('section', { class: 'emp__bloco' }, el('h4', {}, 'Preço de cada serviço'), el('p', { class: 'suave' }, 'Ainda não levantamos o preço por serviço deste contrato. O que se sabe é o valor total.'));
  const area = el('div', { 'aria-live': 'polite' }), tab = tabela(ctx, P.servicos, P.ids, escolher);
  const no = el('section', { class: 'emp__bloco' }, area, el('h4', {}, `Os ${P.servicos.length} serviços, lado a lado`), P.ganhas.filter((c) => c.nota).map((c) => el('p', { class: 'suave' }, c.nota)), tab, legenda());
  no.mostrar = (id) => { area.replaceChildren(painelServico(ctx, P.servicos.find((s) => s.id === id), P.ids)); tab.querySelectorAll('[data-servico]').forEach((l) => l.classList.toggle('marcada', l.dataset.servico === id)); };
  return no;
}

function atividades(e) {
  const a = e.atividades;
  if (!a || e.tarjar) return null;
  const chip = (t, p) => el('li', { class: p ? 'principal' : '' }, t, p ? ' (principal)' : '');
  const V = 5, resto = a.secundarias.slice(V);
  return el('div', { class: 'emp__atividades' }, el('h4', {}, 'O que ela está registrada para fazer'),
    el('ul', { class: 'chips' }, chip(a.principal, true), a.secundarias.slice(0, V).map((t) => chip(t))),
    resto.length ? el('details', {}, el('summary', {}, `Ver mais ${resto.length} atividades`), el('ul', { class: 'chips' }, resto.map((t) => chip(t)))) : null,
    el('p', { class: 'suave' }, 'É o registro na Receita. Não prova o que ela faz de fato. ', link(a.url, 'ver fonte ↗'), a.consultado_em ? ` · consulta em ${data(a.consultado_em)}` : ''));
}

const cadastroDe = (ctx, e) => ctx.cadastro?.cnpjs?.[limpar(e.cnpj)] || ctx.cadastro?.cnpjs?.[e.id];
const situacao = (c) => (!c ? 'cadastro ainda não consultado' : c.situacao === EM_VERIFICACAO ? 'situação em verificação' : c.situacao === FECHADA ? `fechada pela empresa em ${data(c.situacao_em)}` : c.situacao.toLowerCase() + (c.situacao === 'Ativa' ? '' : ` desde ${data(c.situacao_em)}, conferida na Receita em ${data(c.conferencia?.em)}`));
/** Filial com situação ruim aparece na empresa, dizendo qual filial: a empresa responde por ela. */
const linhasFiliais = (ctx, cnpj) => filiaisRuins(ctx.cadastro, cnpj).map(([n, x]) => el('p', { class: 'ende' }, el('span', { class: 'pilula' }, 'filial'), el('span', {}, `${titulo(x.endereco.municipio)}-${x.endereco.uf}, ${formatar(n)}: ${situacao(x)}`)));
/** Se o contrato usa uma filial, diz a situação das duas. */
const situacaoDe = (ctx, c) => (c?.tipo === 'filial' ? `filial ${situacao(c).replace('situação ', '')} · matriz ${situacao(ctx.cadastro.cnpjs[c.matriz]).replace('situação ', '')}` : situacao(c));
/** Endereço do cadastro, com a etiqueta matriz ou filial. O clique abre o Google Maps em outra aba; nada do Google carrega antes. */
function linhaEndereco(c) {
  const texto = endereco(c.endereco), url = mapa(c.endereco);
  return el('p', { class: 'ende' }, el('span', { class: 'pilula' }, c.tipo), url
    ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', title: 'Abrir no Google Maps', 'aria-label': `${texto}. Abrir no Google Maps, em outra aba` }, texto, ' ↗') : el('span', {}, texto));
}
/** Contrato com CNPJ de filial mostra os dois endereços: o da filial e o da matriz. */
function enderecos(ctx, c) {
  const m = c.tipo === 'filial' ? ctx.cadastro.cnpjs[c.matriz] : null;
  return [linhaEndereco(c), m ? linhaEndereco(m) : null];
}
function blocoEndereco(ctx, e) {
  const c = cadastroDe(ctx, e); if (!c) return null;
  return el('div', { class: 'emp__endereco' }, el('h4', {}, c.uma_pessoa ? 'Cidade no cadastro' : 'Endereço no cadastro'), enderecos(ctx, c), c.uma_pessoa ? null : linhasFiliais(ctx, e.cnpj),
    el('p', { class: 'suave' }, c.uma_pessoa ? 'É uma empresa de uma pessoa só. O endereço pode ser a casa dela, por isso mostramos apenas a cidade. ' : 'É o que está na Receita. O mapa não prova que a empresa funciona lá. ', c.url ? link(c.url, 'ver fonte ↗') : null, c.url ? ' · ' : '', `consulta em ${data(c.consultado_em)}`));
}
/** Frase de destaque, linha do tempo e pagamentos de uma empresa. Tudo vem de empresas.json: destaque, linha_do_tempo e pagamentos. */
function blocoHistoria(ctx, e) {
  const d = e.destaque, l = e.linha_do_tempo || [], p = e.pagamentos; if (e.tarjar || (!d && !l.length && !p)) return null;
  const valores = (itens) => el('ul', { class: 'emp__valores' }, itens.map((x) => el('li', {}, el('span', {}, x.periodo[0].toUpperCase() + x.periodo.slice(1)), el('span', { class: 'num' }, C.brl(x.valor)), x.nota ? el('small', {}, x.nota) : null)));
  return el('section', { class: 'emp__bloco emp__historia' },
    d ? el('div', { class: 'emp__destaque' }, el('p', {}, d.texto)) : null,
    d?.aviso ? el('p', { class: 'emp__aviso' }, d.aviso, temPedido(ctx, d.pedido) ? [' Pedido das certidões: ', tagPedido(d.pedido)] : null) : null,
    el('div', { class: 'emp__historia-grade' },
      l.length ? el('div', {}, el('h4', {}, 'Linha do tempo'), el('ol', { class: 'emp__linha' }, l.map((x) => el('li', {}, el('time', { class: 'mono', datetime: x.data }, data(x.data)), el('p', {}, x.texto), el('small', {}, link(x.url, `${x.fonte} ↗`)))))) : null,
      p ? el('div', { class: 'emp__pagos' }, el('h4', {}, p.titulo), el('p', { class: 'numero' }, C.brl(p.total)), el('p', { class: 'suave' }, `De ${p.periodo}.`), valores(p.itens), el('p', { class: 'suave' }, p.nota),
        p.antes?.length ? el('details', {}, el('summary', {}, 'Pagamentos anteriores'), valores(p.antes)) : null,
        el('p', { class: 'suave' }, link(p.url, `${p.fonte} ↗`), ` · consulta em ${data(p.consultado_em)}`)) : null));
}
function blocoMembros(ctx, e) {
  const l = [...(e.membros || []), ...(e.consorciadas || [])]; if (!l.length || e.tarjar) return null;
  const socias = l.every((m) => m.papel === 'sócia');
  return el('section', { class: 'emp__bloco' }, el('h4', {}, socias ? (l.length > 1 ? 'Empresas sócias' : 'Empresa sócia') : 'Empresas do consórcio'),
    el('ul', { class: 'emp__membros' }, l.map((m) => {
      const c = ctx.cadastro?.cnpjs?.[limpar(m.cnpj)], nome = m.razao_social === m.razao_social.toUpperCase() ? titulo(m.razao_social) : m.razao_social;
      return el('li', {}, el('strong', {}, nome, m.papel === 'líder' ? ' (líder)' : ''), el('p', { class: 'mono suave emp__cnpj' }, `${formatar(m.cnpj)} · ${situacaoDe(ctx, c)}`), c ? enderecos(ctx, c) : null, linhasFiliais(ctx, m.cnpj),
        c ? el('p', { class: 'suave' }, c.url ? link(c.url, 'ver fonte ↗') : null, ` · consulta em ${data(c.consultado_em)}`) : null);
    })));
}

function contrato(ctx, e, f) {
  const pago = (ctx.precos?.pagamentos || []).find((p) => (p.empresa ? p.empresa === e.id : p.cnpj === soNum(e.cnpj)));
  const linha = (t, v, obs) => el('li', {}, el('span', {}, t), el('span', { class: 'num' }, v), el('small', {}, obs));
  const pedido = `Pesquise no PNCP e no Tribunal de Contas do estado os contratos e pagamentos do CNPJ ${e.cnpj} em outras cidades. Aceite só registros em que o CNPJ do fornecedor seja exatamente esse, nunca pelo nome. Traga cidade, objeto, valor, datas e link de cada um, e siga as regras de skill/subskills/integridade-fornecedor.md.`;
  return el('section', { class: 'emp__bloco' }, el('h4', {}, 'Contrato com a cidade'),
    el('ul', { class: 'emp__valores' },
      (f?.historico || []).filter((h) => Number.isFinite(h.valor)).map((h) => linha(data(h.data), C.brlCurto(h.valor), h.nota)),
      f ? linha('Valor atual', C.brlCurto(f.valor), f.periodo || '') : null,
      pago ? linha('Já recebido', C.brlCurto(pago.valor), el('span', {}, `${pago.periodo} · `, link(pago.url, pago.fonte))) : null),
    f ? el('div', { class: 'linha-fonte' }, selo(f.forca, f, { estilo: 'segmentos' }), f.fonte?.url ? link(f.fonte.url, 'ver fonte ↗') : null) : null,
    e.tarjar ? null : el('div', { class: 'emp__pedir' }, el('div', {}, el('h4', {}, 'Ela atende outras cidades?'), el('p', { class: 'suave' }, 'Ainda não pesquisamos. Copie o pedido e cole na sua IA: a busca é feita só pelo CNPJ e pode entrar aqui como informação extra.')),
      el('button', { type: 'button', class: 'botao botao--pequeno', onclick: () => copiar(pedido) }, 'Copiar pedido')));
}

function registros(ctx, e) {
  // Só diz que a prefeitura não publicou quando há uma lacuna registrada, com prova.
  const lacuna = ctx.falhas.find((f) => f.tema === 'empresas' && f.pedido === e.pedido && !f.resolvida_em);
  const marca = (r) => (r === 'registro' ? '!' : r === 'nada consta' ? '✓' : '…');
  return dobra('Registros públicos', 'sanções, processos e cadastro', 
    el('p', { class: 'suave' }, '“Nada consta” vale para a base consultada e para a data da consulta. Ter um registro não prova irregularidade. Processo em andamento não é condenação. Notícia não é sanção.'),
    el('div', { class: 'linha-fonte' }, el('span', { class: 'tarja' }, el('span', {}, lacuna ? 'Falha documental' : 'Ainda sem documento')), el('span', {}, `${lacuna ? 'A prefeitura não publicou a verificação' : 'Verificação'} de integridade (Lei 14.133/2021, art. 91, §4º).${temPedido(ctx, e.pedido) ? ' Pedido: ' : ''}`), temPedido(ctx, e.pedido) ? tagPedido(e.pedido) : null),
    el('div', { class: 'emp__checagens' },
      el('dl', {},
        el('dt', {}, 'Tipo'), el('dd', {}, e.natureza),
        el('dt', {}, 'Contrato'), el('dd', {}, e.contrato),
        e.tarjar ? null : [el('dt', {}, 'Sócios'), el('dd', {}, 'Dado pessoal público: ', link(e.qsa_url, 'consulte na fonte oficial'), '.')]),
      el('p', { class: 'etiqueta' }, 'Verificações'),
      el('ul', { class: 'verificacoes' }, e.verificacoes.map((v) => el('li', { class: v.resultado === 'registro' ? 'registro' : v.resultado === 'nada consta' ? '' : 'espera' },
        el('span', { class: 'marca-v', 'aria-hidden': 'true' }, marca(v.resultado)),
        el('span', {}, el('strong', {}, `${v.verificacao}: `), v.texto, ' ', v.url ? link(v.url, v.fonte) : `(${v.fonte})`, ` · ${data(v.data)}`)))),
      e.fatos.length ? el('div', {}, el('p', { class: 'etiqueta' }, 'Fatos com fonte'),
        el('ul', { class: 'verificacoes' }, e.fatos.map((x) => el('li', {}, el('span', { class: 'marca-v', 'aria-hidden': 'true' }, '·'), el('span', {}, el('span', { class: 'pilula' }, x.tipo), ' ', x.texto, ' ', link(x.url, x.fonte)))))) : null));
}

export function empresas(ctx) {
  if (!ctx.empresas.length) return semDados('t-empresas', 'Limpeza urbana / empresas', 'Nenhuma empresa contratada foi registrada ainda. Elas entram pelo CNPJ, com o contrato e a fonte.');
  const comPreco = (e) => !!precosDa(ctx, e);
  const ordem = [...ctx.empresas].sort((a, b) => comPreco(b) - comPreco(a));
  const nome = (e) => (e.tarjar ? `Fornecedor: ${e.natureza}` : e.razao_social);
  const curto = (e) => (e.tarjar ? `fornecedor ${e.natureza.toLowerCase()}` : e.nome_curto || e.razao_social);
  const valorDe = (e) => e.contrato_total || ctx.idx.get(e.dado_valor); // contrato_total: quando a ficha usada nas contas é só uma parte do contrato
  let atual = ordem[0], servico = null;
  const P = new Map(ordem.map((e) => [e.id, precosDa(ctx, e)]));
  const blocos = new Map(ordem.map((e) => [e.id, blocoPrecos(ctx, P.get(e.id), (id) => { servico = id; topo.atualizar(); topo.scrollIntoView({ block: 'start' }); })]));
  const fichas = ordem.map((e) => {
    const f = valorDe(e), a = e.atividades, c = cadastroDe(ctx, e);
    return el('article', { class: 'empresa emp', id: `empresa-${e.id}`, tabindex: '-1', 'aria-label': nome(e), hidden: true },
      el('div', { class: 'emp__topo' }, el('div', {},
        el('p', { class: 'mono suave emp__cnpj' }, [e.tarjar ? '██.███.███/████-██' : e.cnpj, situacaoDe(ctx, c), a?.abertura ? `aberta em ${a.abertura.slice(0, 4)}` : null].filter(Boolean).join(' · ')),
        el('h4', { class: 'emp__nome' }, nome(e)), e.etiqueta && !e.tarjar ? el('p', {}, el('span', { class: 'pilula' }, e.etiqueta)) : null, el('p', { class: 'suave' }, e.servico + '.'), blocoEndereco(ctx, e)), atividades(e)), blocoHistoria(ctx, e), blocoMembros(ctx, e),
      blocos.get(e.id), contrato(ctx, e, f), registros(ctx, e));
  });
  const lista = (e) => etapas(ctx, P.get(e.id).servicos.find((s) => s.id === servico)).filter((c) => P.get(e.id).ids.has(c.id));
  function mostrar(id) {
    atual = ordem.find((e) => e.id === id) || ordem[0];
    const p = P.get(atual.id);
    servico = p ? (p.servicos.some((s) => s.id === servico) ? servico : (p.servicos.map((s) => ({ s, m: maiorMudanca(etapas(ctx, s)) })).filter((x) => x.m).sort((a, b) => Math.abs(b.m.pct) - Math.abs(a.m.pct))[0]?.s || p.servicos[0]).id) : null;
    ordem.forEach((e, i) => { fichas[i].hidden = e !== atual; });
  }
  mostrar(location.hash.startsWith('#empresa-') ? location.hash.slice(9) : ordem[0]?.id);
  const topo = hero({
    id: 't-empresas', kicker: 'Limpeza urbana / empresas',
    frase: () => {
      const emp = { rotulo: 'Empresa', itens: ordem.map((e) => [e.id, curto(e), false, e.tarjar ? null : e.etiqueta]), valor: atual.id, ao: (v) => { mostrar(v); history.replaceState(history.state, '', `${location.pathname}${location.search}#empresa-${v}`); } };
      const p = P.get(atual.id);
      return p ? ['Qual o preço da empresa ', emp, ' para ', { rotulo: 'Serviço', itens: p.servicos.map((s) => [s.id, s.nome[0].toLowerCase() + s.nome.slice(1)]), valor: servico, ao: (v) => { servico = v; } }, '?'] : ['Qual o valor do contrato da empresa ', emp, '?'];
    },
    dados: () => {
      const p = P.get(atual.id), f = valorDe(atual);
      if (!p) return f ? { ...partes(f.valor), texto: `${atual.servico}.${f.periodo ? ` Período: ${f.periodo}.` : ''}`, forca: f.forca, ficha: f, fonte: { titulo: (f.fonte?.titulo || 'Documento do contrato').split(' (')[0].replace(/ · /g, ', '), url: f.fonte?.url }, acao: ['Ver contrato e registros ↓', `#empresa-${atual.id}`] }
        : { numero: 'Sem número', ambar: true, texto: 'O valor deste contrato ainda não tem documento.', acao: ['Ver os registros ↓', `#empresa-${atual.id}`] };
      const s = p.servicos.find((x) => x.id === servico), l = lista(atual), c = l.find((x) => x.contratado && x.cnpj === soNum(atual.cnpj)) || l.find((x) => x.contratado), m = maiorMudanca(l);
      return { numero: preco(c.contratado), unidade: `por ${s.unidade}`, texto: m ? `A estimativa da prefeitura ${m.pct > 0 ? 'subiu' : 'caiu'} ${Math.abs(m.pct).toFixed(0)}%, de ${preco(m.de.estimado)} para ${preco(m.para.estimado)}, entre ${mesAno(m.de.data)} e ${mesAno(m.para.data)}.` : l.length > 1 ? 'A estimativa da prefeitura mudou menos de 20% entre uma compra e outra.' : 'Este serviço só aparece numa compra. Ainda não há o que comparar.',
        forca: 4, ficha: { afirmacao: `${s.nome_oficial} · preço por ${s.unidade}`, fonte: { titulo: ctx.precos.fonte, url: c.url, consultado_em: ctx.precos.consultado_em } }, fonte: { titulo: `${c.nome}, PNCP`, url: c.url }, acao: [`Ver os ${p.servicos.length} serviços ↓`, `#empresa-${atual.id}`] };
    },
    grafico: (alvo, primeira) => {
      const p = P.get(atual.id), f = valorDe(atual);
      if (p) {
        const svg = grafico(ctx, p.servicos.find((x) => x.id === servico), p.ids, false);
        alvo.replaceChildren(el('div', { class: 'precos__chave' }, el('span', {}, el('i', { class: 'bola' }), 'quanto a prefeitura estimou'), el('span', {}, el('i', { class: 'bola bola--cheia' }), 'preço no contrato')), svg);
        if (primeira && !movimentoReduzido()) window.gsap?.from(svg.querySelectorAll('circle, .pg-linha'), { opacity: 0, y: 14, duration: 0.7, ease: 'expo.out', stagger: 0.05 });
        return;
      }
      const h = [...(f?.historico || []).filter((x) => Number.isFinite(x.valor)).map((x) => ({ nome: data(x.data), v: x.valor })), ...(f ? [{ nome: 'Hoje', v: f.valor, aqui: true }] : [])], max = Math.max(...h.map((x) => x.v));
      alvo.replaceChildren(...(h.length > 1 ? [barras(h.map((x) => ({ nome: x.nome, aqui: x.aqui, txt: C.brlCurto(x.v), pct: (x.v / max) * 100 })))] : []));
    },
    aoMudar: () => blocos.get(atual.id).mostrar?.(servico),
  });
  blocos.get(atual.id).mostrar?.(servico);
  addEventListener('hashchange', () => { const id = location.hash.replace(/^#empresa-/, ''); if (location.hash.startsWith('#empresa-') && ordem.some((e) => e.id === id) && id !== atual.id) { mostrar(id); topo.atualizar(); } });
  return el('div', {}, topo, detalhe('detalhe-empresas', el('p', { class: 'suave' }, `${ordem.length} empresas contratadas, identificadas pelo CNPJ. São registros, não julgamentos. Nome e CNPJ de empresa são públicos por lei; aqui nunca aparecem pessoas.`), fichas));
}
