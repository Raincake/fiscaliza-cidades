// conferir.mjs: as travas do projeto, num comando só. Termina com erro se alguma falhar.
// Uso: node skill/ferramentas/conferir.mjs        Rode antes de mostrar, enviar ou publicar.
//  1. Tela de cidade vazia não afirma nada sobre a prefeitura        5. Mesma base de despesa em todas as telas
//  2. Todo link de pedido leva a um pedido que existe                6. Seta só com diferença ("27% abaixo")
//  3. O trecho citado e as linhas da fonte refazem o valor           7. Tema "pronto" passou por conferência independente
//  4. O rótulo diz o que a conta inclui                              8. Nada de uma cidade fica no código, na skill ou nos docs
//  9. Indicador com vários anos tem nome curto, sem ano fixo         11. CNPJ certo, consultado e com data; punição de filial não fica de fora
//     Filial fechada não é empresa fechada; situação ruim só entra depois que uma pessoa confere na Receita
// 10. Cada lacuna diz o motivo, e o destaque abre na própria pergunta 12. A lista de skills da página é a da pasta skill/
// 13. Mortalidade de bebês fica fora: dado, texto e consulta         14. Linha do tempo e pagamentos da empresa com fonte e soma certa
// Também roda os testes de conta e confere os JSON e as citações entre documentos. Só usa o Node, sem instalar nada.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { vigentes } from '../../app/js/validade.js';
import { limpar, valido, formatar, cnpjsDe, raizDe, EM_VERIFICACAO, FECHADA } from '../../app/js/cnpj.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => (existsSync(join(raiz, p)) ? JSON.parse(readFileSync(join(raiz, p), 'utf8')) : null);
const falhas = new Map();
const falha = (trava, txt) => falhas.set(trava, [...(falhas.get(trava) || []), txt]);
const avisos = [];

// ---------- Página sem navegador: o mínimo de DOM para montar as seções e ler o texto ----------
class No {
  constructor(tag) { this.tag = tag; this.value = ''; this.nos = []; this.at = {}; this.dataset = {}; this.style = { setProperty() {} }; this.hidden = false; this.clientWidth = 0; const c = new Set(); this.classList = { add: (...x) => x.forEach((y) => c.add(y)), remove: (...x) => x.forEach((y) => c.delete(y)), toggle: (x, s) => ((s ?? !c.has(x)) ? c.add(x) : c.delete(x)), contains: (x) => c.has(x) }; }
  append(...f) { for (const x of f.flat()) this.nos.push(x instanceof No ? x : new Texto(String(x))); }
  prepend(...f) { const a = this.nos; this.nos = []; this.append(...f); this.nos.push(...a); }
  appendChild(x) { this.append(x); return x; }
  replaceChildren(...f) { this.nos = []; this.append(...f); }
  setAttribute(k, v) { this.at[k] = String(v); }
  getAttribute(k) { return this.at[k] ?? null; }
  removeAttribute(k) { delete this.at[k]; }
  addEventListener() {} removeEventListener() {} dispatchEvent() {} focus() {} click() {} remove() {} scrollIntoView() {}
  /** Só por nome de etiqueta ('select'); outros seletores devolvem null. */
  querySelector(q) { const n = /^[a-z0-9]+$/.test(q) ? this.todos().slice(1).find((x) => x.tag === q) : null; if (n && q === 'select') n.value ??= ''; return n || null; } querySelectorAll() { return []; } closest() { return null; } matches() { return false; } contains() { return false; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  getContext() { return new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 0 }) : k === 'createImageData' || k === 'getImageData' ? (w = 1, h = 1) => ({ data: new Uint8ClampedArray(4 * w * h) }) : () => ({ addColorStop() {} })), set: () => true }); }
  toDataURL() { return ''; }
  get textContent() { return this.nos.map((n) => n.textContent).join(''); }
  set textContent(v) { this.nos = v === '' ? [] : [new Texto(String(v))]; }
  set innerHTML(v) { this.textContent = String(v).replace(/<[^>]*>/g, ' '); }
  get children() { return this.nos.filter((n) => !(n instanceof Texto)); }
  get parentElement() { return null; }
  /** Texto como se lê na tela: cada bloco separado por espaço. */
  texto() { return this.nos.map((n) => (n instanceof Texto ? n.t : n.texto())).join(' ').replace(/\s+/g, ' '); }
  todos() { return [this, ...this.children.flatMap((n) => n.todos())]; }
}
class Texto extends No { constructor(t) { super('#texto'); this.t = t; } get textContent() { return this.t; } texto() { return this.t; } todos() { return []; } }
const doc = new No('document');
Object.assign(doc, { createElement: (t) => new No(t), createElementNS: (_, t) => new No(t), createTextNode: (t) => new Texto(t), getElementById: () => null, documentElement: new No('html'), body: new No('body'), head: new No('head') });
const global_ = { document: doc, window: globalThis, Node: No, location: { search: '', hash: '', pathname: '/app/', href: 'http://localhost/app/', hostname: 'localhost' }, localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} }, matchMedia: () => ({ matches: true, addEventListener() {} }), getComputedStyle: () => ({ getPropertyValue: () => '' }), ResizeObserver: class { observe() {} disconnect() {} }, IntersectionObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: () => 0, addEventListener() {}, removeEventListener() {}, innerWidth: 1280, innerHeight: 800, history: { replaceState() {}, state: null }, Image: class {}, queueMicrotask: () => {} };
for (const [k, v] of Object.entries(global_)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
const mod = (n) => import(pathToFileURL(join(raiz, 'app', 'js', n)).href);
const [C, S, N, T, E, Con, P, Calc, Soma, Ind, Txt] = await Promise.all(['calculo.js', 'secoes.js', 'secoes-novas.js', 'temas.js', 'empresas.js', 'contagem.js', 'paineis-conteudo.js', 'calculadora.js', 'todos-os-temas.js', 'indicadores.js', 'temas-textos.js'].map(mod));

const indice = ler('cidades/indice.json')?.cidades || [];
function contexto(cidade) {
  const j = (n) => ler(`cidades/${cidade}/${n}.json`), dados = j('dados') || [], temas = j('temas'), temaDados = {}, vizinhas = {};
  const abertos = (c, t) => (t?.grupos || []).flatMap((g) => g.temas).filter((x) => x.arquivo && x.estado !== 'na fila').map((x) => [x.id, ler(`cidades/${c}/${x.arquivo}`)]).filter(([, d]) => d);
  for (const [id, d] of abertos(cidade, temas)) if (d.destaque?.ficha) temaDados[id] = d;
  if (cidade !== 'modelo') for (const c of indice) if (c.cidade !== cidade) vizinhas[c.cidade] = { nome: c.nome, temas: Object.fromEntries(abertos(c.cidade, ler(`cidades/${c.cidade}/temas.json`)).map(([id, d]) => [id, Object.fromEntries(d.fichas.map((f) => [f.id, { valor: f.valor, serie: f.serie }]))])) };
  const ctx = { config: j('config'), dados, fatos: vigentes(j('fatos')), falhas: vigentes(j('falhas-documentais')), pedidos: vigentes(j('pedidos')), empresas: vigentes(j('empresas')), taxa: j('taxa') || {}, contagem: j('contagem'), mapa: j('mapas/alagamentos'), comparacao: j('comparacao'), videos: j('videos/videos'), precos: j('precos'), cadastro: j('cadastro'), areas: j('areas'), temas, temaDados, vizinhas, idx: C.indexar(dados), estado: { tema: null, p: {}, e: [] }, salvar() {}, etapasPadrao: [], total: { min: 0, provavel: 0, max: 0 } };
  S.definirContratos(ctx.config.contratos);
  const g = S.gastoContratos(ctx.idx);
  ctx.limpeza = g == null ? { numero: 'Sem número', ambar: true, frase: '' } : { numero: C.brlCurto(g), frase: '', fonte: '', forca: 4 };
  return ctx;
}
const SECOES = { cidade: T.entrada, resumo: S.resumo, fatos: S.fatos, taxa: S.taxa, contratos: S.dinheiro, calculadora: Calc.domino, empresas: E.empresas, 'o que falta': S.falhas, cobertura: S.cobertura, pedir: S.pedido, mapa: N.mapa, comparar: N.comparar, replicar: N.replicar, 'painel Sobre': P.sobre, 'painel Fontes': P.fontes, 'painel Ajuda': P.ajuda };
const AFIRMA = /(?:prefeitura|munic[ií]pio)\s+(?:ainda\s+)?(?:não|nunca|deixou de|esconde|omite)\s|(?:não (?:foi|foram)|ainda não) (?:encontrad|publicad|achad)|não documentad|\b(?:ouvimos|procuramos a|foi ouvida|foram ouvid|consultamos)\b/i;
/** O Glossário explica termos, não fala da cidade. O resto da Ajuda passa pela trava. */
const DEFINICAO = /Glossário\s+Falha documental[\s\S]*?numa consulta de cadastro\./g;
const telas = {};
for (const c of ['modelo', ...indice.map((x) => x.cidade)]) {
  const ctx = contexto(c), ids = new Set(ctx.pedidos.map((p) => p.id));
  const partes = Object.entries(SECOES).map(([n, fn]) => [n, () => fn(ctx)]);
  for (const t of T.todos(ctx).filter((x) => ctx.temaDados[x.id])) partes.push([t.nome, () => { const r = T.abasTema(ctx, t), n = new No('div'); n.append(r.nav, ...r.paineis); return n; }]);
  // "Todos os temas": as mesmas abas, com tudo aberto, para ler o que a pessoa leria.
  partes.push(['Todos os temas', () => { const somas = [[{ id: 'limpeza', nome: 'Limpeza urbana' }, Soma.somaLimpeza(ctx)], ...T.todos(ctx).filter((x) => ctx.temaDados[x.id]).map((t) => [t, T.abasTema(ctx, t).soma])], r = Soma.abasCidade(ctx, somas), n = new No('div'); n.append(r.nav, ...r.paineis, ...somas.flatMap(([, s]) => [s.verFatos(), s.verFalta(), s.verPerguntas()])); return n; }]);
  for (const [nome, fn] of partes) {
    let no;
    try { no = fn(); } catch (e) { falha('A página monta em todas as cidades', `${c}, ${nome}: ${e.message}`); continue; }
    const txt = no.texto(); (telas[c] ||= {})[nome] = txt;
    if (/\bNaN\b|undefined|Infinity|\[object/.test(txt)) falha('A página monta em todas as cidades', `${c}, ${nome}: ${txt.match(/.{0,40}(NaN|undefined|Infinity|\[object).{0,30}/)[0]}`);
    if (c === 'modelo' && nome !== 'replicar') { const m = txt.replace(DEFINICAO, '').match(new RegExp(`.{0,50}(?:${AFIRMA.source}).{0,40}`, 'i')); if (m) falha('1. Cidade vazia não afirma nada', `${nome}: "${m[0].trim()}"`); }
    for (const a of no.todos()) { const h = a.at.href || ''; if (h.startsWith('#pedido-') && !ids.has(h.slice(8))) falha('2. Pedido só aparece se existir', `${c}, ${nome}: ${h}`); }
    for (const m of txt.matchAll(/[▲▼]\s*[\d.,]+\s*%(.{0,12})/g)) if (!/^\s*(acima|abaixo)/.test(m[1])) falha('6. Seta só para diferença', `${c}, ${nome}: "${m[0].trim()}"`);
  }
}

// ---------- Dados de cada cidade ----------
const TIPOS = new Set(['sem-resposta', 'nao-pesquisado', 'cuidado']); // "antigo" sai sozinho do período das fichas
for (const [id, [nome, apoio, sentido]] of Object.entries(Ind.NOMES)) { const m = `${nome} ${apoio}`.match(/\b(?:19|20)\d\d\b/); if (m) falha('9. Nome curto, sem ano', `${id}: "${m[0]}" no nome de uma linha com vários anos`); if (![1, 0, -1].includes(sentido)) falha('9. Nome curto, sem ano', `${id}: falta o sentido (1, 0 ou -1)`); }
const simples = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const T11 = '11. CNPJ conferido, com matriz e filiais';
/** Frase que diz que um CNPJ não está ativo. "Suspensão no CEIS" e contrato rescindido são outra coisa e não entram. */
const RUIM = /\b(suspens[oa]s?|inapt[oa]s?|baixad[oa]s?|nul[oa]|extint[oa]|encerrad[oa]|fechad[oa]|cancelad[oa])\b/, DE_CNPJ = /\b(cnpj|receita federal|na receita|cadastral|filial|empresa (suspensa|inapta|baixada|nula|extinta|encerrada|fechada|cancelada))\b/, SEMPRE = /\binapt[oa]s?\b|inexistencia de fato/;
const dias = (d) => Math.floor((Date.now() - new Date(`${d}T12:00:00`)) / 864e5);
for (const { cidade: c } of indice) {
  const cadastro = ler(`cidades/${c}/cadastro.json`) || {}, cad = cadastro.cnpjs || {}, emp = ler(`cidades/${c}/empresas.json`) || [], precos = ler(`cidades/${c}/precos.json`) || {}, j = (n) => ler(`cidades/${c}/${n}.json`) || [];
  const chave = (n) => (cad[n] ? n : emp.find((e) => limpar(e.cnpj) === n)?.id), rode = `Rode node skill/ferramentas/consultar_cnpj.mjs ${c}.`;
  // a) Dígitos: todo CNPJ escrito em qualquer dado público da cidade.
  const publicos = ['empresas', 'fatos', 'falhas-documentais', 'pedidos', 'dados', 'precos', ...(ler(`cidades/${c}/temas.json`)?.grupos || []).flatMap((g) => g.temas).filter((x) => x.arquivo).map((x) => x.arquivo.replace(/\.json$/, ''))];
  for (const n of publicos) for (const m of JSON.stringify(j(n)).matchAll(/\b[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d\d(?!\d)/g)) if (!valido(m[0])) falha(T11, `${c}, ${n}: o CNPJ ${m[0]} tem dígito errado`);
  // b) Toda empresa da tela foi consultada, com data e fonte. Filial só entra com a matriz ao lado.
  for (const n of cnpjsDe(emp)) {
    const x = cad[chave(n)];
    if (!valido(n)) falha(T11, `${c}: ${n} tem dígito errado`);
    else if (!x) falha(T11, `${c}: ${formatar(n)} não foi consultado. ${rode}`);
  }
  for (const [n, x] of Object.entries(cad)) {
    const quem = `${c}: ${x.razao_social || n}${x.razao_social ? ` (${formatar(n)})` : ''}`;
    if (!/^\d{4}-\d\d-\d\d$/.test(x.consultado_em || '') || !x.fonte) falha(T11, `${quem} está sem a data ou a fonte da consulta. ${rode}`);
    else if (dias(x.consultado_em) > 30) avisos.push(`${quem}: consulta de ${dias(x.consultado_em)} dias atrás. ${rode}`);
    if (!['matriz', 'filial'].includes(x.tipo) || !x.endereco?.municipio) falha(T11, `${quem} não diz se é matriz ou filial, ou está sem cidade. ${rode}`);
    if (x.tipo === 'filial' && cad[x.matriz]?.tipo !== 'matriz') falha(T11, `${quem} é filial, e falta o cadastro da matriz. Ela nem sempre termina em 0001. ${rode}`);
    if (x.situacao === FECHADA && x.tipo !== 'filial') falha(T11, `${quem}: "Fechada" só vale para filial`);
    if (![EM_VERIFICACAO, FECHADA, 'Ativa'].includes(x.situacao) && !x.conferencia?.em) falha(T11, `${quem} aparece como "${x.situacao}" sem a conferência de uma pessoa no site da Receita`);
    if (x.conferencia?.em && x.situacao !== 'Ativa' && dias(x.conferencia.em) > 30) avisos.push(`${quem}: uma pessoa conferiu na Receita há ${dias(x.conferencia.em)} dias. Vale conferir de novo.`);
    if (x.mudanca) falha(T11, `${quem} mudou de "${x.mudanca.de}" para "${x.mudanca.para}". Leia os textos que falam dela e rode o programa com --revisado`);
    if (x.uma_pessoa && (x.razao_social || x.url || Object.keys(x.endereco).some((k) => !['municipio', 'uf'].includes(k)) || !emp.find((e) => e.id === n)?.tarjar)) falha(T11, `${c}, ${n}: empresa de uma pessoa só mostra apenas a cidade, com "tarjar": true em empresas.json`);
  }
  // Punições: busca pelos 8 primeiros caracteres, para a matriz e todas as filiais. O que estiver lá aparece na empresa, com a filial identificada.
  const san = cadastro.sancoes, raizes = new Set(cnpjsDe(emp).map(raizDe));
  if (raizes.size && !/^\d{4}-\d\d-\d\d$/.test(san?.consultado_em || '')) falha(T11, `${c}: falta a busca de punições no CEIS e no CNEP. ${rode}`);
  else if (raizes.size) {
    if (dias(san.consultado_em) > 30) avisos.push(`${c}: a busca no CEIS e no CNEP é de ${dias(san.consultado_em)} dias atrás. ${rode}`);
    for (const r of raizes) if (!san.raizes[r]) falha(T11, `${c}: a empresa de CNPJ ${r} não foi buscada no CEIS e no CNEP. ${rode}`);
    for (const e of emp) for (const r of new Set(cnpjsDe([e]).map(raizDe))) for (const s of san.raizes[r] || []) {
      const v = (e.verificacoes || []).find((x) => /ceis/i.test(x.verificacao)), filial = cad[s.cnpj]?.tipo !== 'matriz';
      if (v?.resultado !== 'registro' || !v.texto.includes(s.inicio.split('-').reverse().join('/')) || (filial && !(/filial/i.test(v.texto) && v.texto.includes(formatar(s.cnpj))))) falha(T11, `${c}, ${e.id}: punição no ${s.cadastro} (${s.orgao}, ${s.inicio}) registrada no CNPJ ${formatar(s.cnpj)}${filial ? ', uma filial,' : ''} não aparece na empresa. ${rode}`);
    }
  }
  // c) Frase ruim sobre um CNPJ: precisa da conferência de uma pessoa. De filial, diz qual. Filial fechada pela empresa não é problema: não vira frase.
  const bloco = (onde, txt, cnpj) => {
    for (const f of txt.split(/[.;!?]\s+|\n/)) {
      const s = simples(f); if (!(SEMPRE.test(s) || (RUIM.test(s) && DE_CNPJ.test(s)))) continue;
      const nums = cnpj ? [limpar(cnpj)] : [...new Set([...txt.matchAll(/\b[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d\d|\b\d{14}\b/g)].map((m) => limpar(m[0])))].filter(valido);
      const alvo = nums.length ? nums : Object.entries(cad).filter(([, x]) => x.razao_social && simples(txt).includes(simples(x.razao_social).split(' ').slice(0, 2).join(' '))).map(([n]) => n);
      if (!alvo.some((n) => { const x = cad[chave(n)]; return x?.conferencia?.em && !['Ativa', FECHADA, EM_VERIFICACAO].includes(x.situacao) && (x.tipo === 'matriz' || (/\bfilial\b/.test(simples(txt)) && !/\b(baixad|extint|encerrad|fechad)/.test(s))); }))
        falha(T11, `${c}, ${onde}: "${f.trim().slice(0, 90)}" (${alvo.map(formatar).join(', ') || 'sem dizer o CNPJ'}). Filial fechada pela empresa não é problema e não vira texto. Outra situação ruim só entra com a conferência de uma pessoa no site da Receita e, se for de filial, dizendo qual`);
    }
  };
  const texto = (o) => Object.values(o || {}).flatMap((v) => (v && typeof v === 'object' ? texto(v) : typeof v === 'string' ? [v] : [])).join('\n');
  for (const e of emp) {
    if (e.atividades?.situacao) bloco(`empresas, ${e.id}`, `Situação cadastral: ${e.atividades.situacao}`, e.cnpj);
    for (const m of [...(e.membros || []), ...(e.consorciadas || [])]) if (m.situacao) bloco(`empresas, ${e.id}`, `Situação cadastral: ${m.situacao}`, m.cnpj);
    for (const v of e.verificacoes || []) bloco(`empresas, ${e.id}`, `${v.verificacao}: ${v.texto}`, limpar((v.url || '').split('/').pop()).length === 14 ? v.url.split('/').pop() : e.cnpj);
    for (const x of [e.destaque?.texto, e.pagamentos?.titulo, e.pagamentos?.nota, ...(e.linha_do_tempo || []).map((y) => y.texto)].filter(Boolean)) bloco(`empresas, ${e.id}`, x, e.cnpj);
    for (const f of e.fatos || []) bloco(`empresas, ${e.id}`, f.texto, e.cnpj);
  }
  for (const n of ['fatos', 'falhas-documentais', 'pedidos', 'dados']) for (const x of j(n)) bloco(`${n}, ${x.id}`, texto(x));
  // História da empresa: cada data com fonte, em ordem; a soma dos pagamentos bate e foi refeita por um segundo caminho; ponto ruim vem com o aviso.
  for (const e of emp) {
    const T14 = '14. Linha do tempo com fonte e soma certa', q = `${c}, ${e.id}`, l = e.linha_do_tempo || [], p = e.pagamentos;
    l.forEach((x, i) => { if (!/^\d{4}-\d\d(-\d\d)?$/.test(x.data || '') || !x.texto || !x.fonte || !/^https?:/.test(x.url || '')) falha(T14, `${q}: "${x.texto || x.data}" precisa de data, texto, fonte e link`); if (i && x.data < l[i - 1].data) falha(T14, `${q}: ${x.data} está fora de ordem`); });
    if (e.destaque && (!e.destaque.texto || !e.destaque.aviso)) falha(T14, `${q}: o destaque precisa do texto e do aviso sobre o que ele não prova`);
    if (p) {
      const s = (p.itens || []).reduce((a, x) => a + x.valor, 0);
      if (Math.abs(s - p.total) > 0.005) falha(T14, `${q}: o total mostra ${p.total}; os períodos somam ${s.toFixed(2)}`);
      if (!p.fonte || !p.url || !p.consultado_em) falha(T14, `${q}: pagamentos sem fonte, link ou data`);
      if (!p.conferido?.em || !p.conferido.como) falha(T14, `${q}: falta a segunda soma dos pagamentos, por outro caminho (campo "conferido")`);
    }
  }
  // d) O CNPJ que recebe ou assina é o mesmo da empresa mostrada.
  for (const x of [...(precos.pagamentos || []), ...(precos.compras || [])].filter((y) => y.empresa)) { const e = emp.find((y) => y.id === x.empresa); if (!e || limpar(e.cnpj) !== limpar(x.cnpj)) falha(T11, `${c}, precos: ${x.empresa} está com o CNPJ ${x.cnpj ? formatar(x.cnpj) : '(vazio)'}; em empresas.json é ${e ? formatar(e.cnpj) : '(não existe)'}`); }
}
const perto = (a, b) => Math.abs(a - b) < 0.02;
for (const { cidade: c } of indice) {
  const cmp = ler(`cidades/${c}/comparacao.json`), areas = ler(`cidades/${c}/areas.json`), ibge = String(ler(`cidades/${c}/config.json`).ibge);
  for (const t of (ler(`cidades/${c}/temas.json`)?.grupos || []).flatMap((g) => g.temas).filter((x) => x.arquivo)) {
    const d = ler(`cidades/${c}/${t.arquivo}`), onde = `${c}, ${t.id}`;
    if (!d) { falha('JSON e arquivos', `${onde}: falta ${t.arquivo}`); continue; }
    for (const f of d.fichas) if ((f.serie || []).length > 1 && !Ind.NOMES[f.id] && d.destaque) falha('9. Nome curto, sem ano', `${onde}: ${f.id} tem vários períodos e não está em app/js/indicadores.js (nome, apoio e sentido)`);
    if (d.destaque?.ficha && Txt.TEXTOS[t.id] && !Txt.TEXTOS[t.id].itens[d.destaque.ficha]) falha('10. Motivo e destaque', `${onde}: o cartão mostra ${d.destaque.ficha}, que não é uma das perguntas em app/js/temas-textos.js; a página abriria em outro número`);
    for (const l of d.lacunas || []) {
      const ids = new Set(d.fichas.map((f) => f.id)), curta = String(l.titulo || l.texto || l).slice(0, 50);
      if (typeof l === 'string' || !TIPOS.has(l.tipo) || !l.titulo || !l.texto) falha('10. Motivo e destaque', `${onde}: a lacuna "${curta}" precisa de tipo (${[...TIPOS].join(', ')}), titulo e texto`);
      else { for (const x of l.fichas || []) if (!ids.has(x)) falha('10. Motivo e destaque', `${onde}: a lacuna "${curta}" cita a ficha ${x}, que não existe`); if (l.pergunta && !(d.perguntas || []).some((p) => p.id === l.pergunta)) falha('10. Motivo e destaque', `${onde}: a lacuna "${curta}" cita a pergunta ${l.pergunta}, que não existe`); }
    }
    for (const f of d.fichas) {
      const { linhas, divisor, trecho } = f.fonte, soma = (l) => l.reduce((s, x) => s + x.sinal * x.valor, 0);
      if (!trecho || !f.fonte.url) falha('3. O trecho bate com o valor', `${onde}: ${f.id} sem trecho ou link`);
      if (!linhas) { if (t.id === 'orcamento' && /no_anexo=DCA|\/dca\?/.test(f.fonte.url) && f.unidade !== 'R$/hab.') falha('3. O trecho bate com o valor', `${onde}: ${f.id} não guarda as linhas do documento. Rode a coleta de novo.`); continue; }
      const v = divisor ? Math.round(soma(linhas) / soma(divisor) * 10000) / 100 : soma(linhas);
      if (!linhas.length || !perto(v, f.valor)) falha('3. O trecho bate com o valor', `${onde}: ${f.id} mostra ${f.valor}; as linhas da fonte dão ${v}`);
      for (const x of linhas) if (!trecho.includes(x.conta) && !(/\.91\.00\.00 /.test(x.conta) && /modalidade 91/.test(trecho)) && !(/^4\.4\.\d\d\.51\.00 /.test(x.conta) && /Obras e Instalações/.test(trecho)) ) falha('3. O trecho bate com o valor', `${onde}: ${f.id} usa "${x.conta}", que o trecho não cita`);
    }
    if (t.id === 'orcamento') {
      const r = ler(`cidades/${c}/fontes/temas/siconfi-resumo.json`), ano = Object.keys(r?.anos || {}).at(-1), p = Object.entries(r?.anos?.[ano]?.invest_pago_partes || {});
      const outros = p.filter(([k]) => !/\.5[12]\.00 /.test(k)).reduce((s, [, v]) => s + v, 0) / (p.reduce((s, [, v]) => s + v, 0) || 1);
      const rot = d.fichas.find((f) => f.id === 'orc_investimento_pago')?.afirmacao || '';
      if (outros > 0.05 && !/outros/.test(rot)) falha('4. Nome fiel à conta', `${onde}: ${Math.round(outros * 100)}% do investimento não é obra nem equipamento, e o rótulo não diz`);
      for (const x of [d.destaque?.frase, ...(d.fatos || []).map((f) => `${f.titulo} ${f.texto}`)]) if (/pag[oa]s? em obras e equipamentos/i.test(x || '')) falha('4. Nome fiel à conta', `${onde}: "obras e equipamentos" no lugar de investimentos`);
      // "Arrecadou" é só imposto e taxa. O total, que inclui empréstimos e venda de bens, é "entrou nos cofres" ou "receita".
      for (const [x, ids] of [[d.destaque?.frase, [d.destaque?.ficha]], ...(d.fatos || []).map((f) => [`${f.titulo} ${f.texto}`, f.fichas || []]), ...d.fichas.map((f) => [f.afirmacao, [f.id]])]) if (/arrecad/i.test(x || '') && ids.some((i) => /^orc_(receita|saldo)/.test(i))) falha('4. Nome fiel à conta', `${onde}: "arrecadou" para o total da receita ("${x.slice(0, 60)}…")`);
      const paga = d.fichas.find((f) => f.id === 'orc_despesa_paga'), doAno = (a) => paga?.serie?.find((s) => s.periodo === String(a))?.valor;
      if (cmp && !cmp.populacao_fonte) falha('5. Mesma base em todas as telas', `${c}: Comparar não diz de onde vem a população. Rode app/js/gerar-comparacao.mjs de novo.`);
      const eu = cmp?.cidades.find((x) => String(x.ibge) === ibge)?.valores.total?.valor;
      if (eu && doAno(cmp.ano) && !perto(eu, doAno(cmp.ano))) falha('5. Mesma base em todas as telas', `${c} ${cmp.ano}: Orçamento mostra ${C.brlCurto(doAno(cmp.ano))} pagos; Comparar, ${C.brlCurto(eu)}`);
      for (const a of areas?.anos || []) if (doAno(a) && !perto(areas.total[a], doAno(a))) { falha('5. Mesma base em todas as telas', `${c} ${a}: Orçamento ${C.brlCurto(doAno(a))}; mapa das áreas ${C.brlCurto(areas.total[a])}`); break; }
    }
    if (t.estado === 'pronto') {
      const dc = d.dupla_conferencia;
      if (!dc || dc.difere?.length || dc.em < d.coletado_em || d.fichas.some((f) => ![...dc.ok, ...dc.manual].includes(f.id))) falha('8. Dupla conferência nas fontes', `${onde}: rode python3 skill/ferramentas/conferir_fontes.py ${c}`);
      const k = d.conferencia, ids = new Set(d.fichas.map((f) => f.id)), usadas = new Set([d.destaque?.ficha, ...(d.fatos || []).flatMap((f) => f.fichas || [])].filter(Boolean));
      if (!k || k.resultado !== 'ok' || !k.por || !(k.fichas || []).every((x) => ids.has(x))) falha('7. Conferência independente', `${onde}: está "pronto" sem a conferência de uma IA que não coletou os dados (temas.md, passo 6)`);
      else { const f = [...usadas].filter((x) => !k.fichas.includes(x)); if (f.length) falha('7. Conferência independente', `${onde}: a amostra não incluiu ${f.join(', ')}`); if (k.em < d.coletado_em) falha('7. Conferência independente', `${onde}: a coleta é mais nova que a conferência`); }
    }
  }
}

// ---------- Código, skill e documentos ----------
// O que a página chama de "automática" tem programa, e vale para os mesmos estados.
{ const { COLETA } = await mod('temas-textos.js'), pasta = join(raiz, 'skill', 'ferramentas', 'coletores'), tem = { orcamento: true, saneamento: true, assistencia: true };
  for (const n of readdirSync(pasta)) if (/^[a-z]+\.py$/.test(n) && n !== 'comum.py') { const m = readFileSync(join(pasta, n), 'utf8').match(/^UFS = \(([^)]*)\)/m); tem[n.slice(0, -3)] = m ? [...m[1].matchAll(/'(\w\w)'/g)].map((x) => x[1]).join(', ') : true; }
  for (const k of new Set([...Object.keys(COLETA), ...Object.keys(tem)])) if (COLETA[k] !== tem[k]) falha('JSON e arquivos', `coleta automática de ${k}: a página diz ${COLETA[k] ?? 'que não há'}; os programas, ${tem[k] ?? 'que não há'} (app/js/temas-textos.js, COLETA)`); }
{ const { texto } = await mod('gerar-skills.mjs'), p = join(raiz, 'app', 'js', 'skills-lista.js'); if (!existsSync(p) || readFileSync(p, 'utf8') !== texto(raiz)) falha('12. Lista de skills em dia', 'rode node app/js/gerar-skills.mjs'); }
const arquivos = [];
(function anda(d) { for (const n of readdirSync(d)) { if (/^(_|\.)|^__pycache__$/.test(n) && n !== '.gitignore') continue; const p = join(d, n); statSync(p).isDirectory() ? anda(p) : arquivos.push(p); } })(raiz);
const nomes = [...new Set(indice.flatMap((c) => [simples(c.nome), String(ler(`cidades/${c.cidade}/config.json`)?.ibge), ...simples(c.nome).split(' ').filter((p) => p.length >= 7).map((p) => p.slice(0, 7))]))].filter(Boolean);
const LOCAL = /\/Users\/\w|(?<![\w.])\/home\/[a-z]|[A-Z]:\\Users\\|~\/(?:Documents|Desktop|Downloads)/;
const FIXO = /\|\|\s*'20\d\d'|=\s*20\d\d;|idx\.get\(['`][a-z_]+_20\d\d['`]\)/;
const docs = new Set(arquivos.map((p) => basename(p)));
for (const p of arquivos) {
  const r = relative(raiz, p);
  // Mortalidade de bebês não é pesquisada em nenhuma cidade: nem o dado, nem o texto, nem a consulta.
  if (/\.(md|js|mjs|json|html|py)$/.test(r) && r !== 'skill/ferramentas/conferir.mjs' && (!r.includes('/fontes/') || r.includes('/fontes/temas/'))) { const m = simples(readFileSync(p, 'utf8')).match(/mortalidade[_ ]infantil|obitos? infant|mortes_menores_de_1_ano|(?:mortes?|obitos?)[^.\n]{0,40}(?:menos de 1 ano|menores de 1 ano|bebes|criancas menores)|sim\/cnv\/inf/); if (m) falha('13. Indicador retirado não volta', `${r}: "${m[0]}"`); }
  if (r.endsWith('.json')) { try { JSON.parse(readFileSync(p, 'utf8')); } catch (e) { falha('JSON e arquivos', `${r}: ${e.message}`); } }
  const comum = /^(app|skill|docs|cidades\/modelo)\/|^(index|404)\.html$|^servidor-local\.py$/.test(r) && !r.startsWith('docs/video/');
  if (!comum || !/\.(md|js|mjs|json|html|css|py)$/.test(r) || r === 'skill/ferramentas/conferir.mjs') continue;
  const t = readFileSync(p, 'utf8');
  t.split('\n').forEach((l, i) => {
    const s = simples(l), n = nomes.find((x) => s.includes(x)), m = l.match(LOCAL) || (r.startsWith('app/js/') && !r.endsWith('.test.mjs') && l.match(FIXO));
    if (n) falha('8. Nada de uma cidade no que é comum', `${r}:${i + 1}: "${n}"`);
    if (m) falha('8. Nada de uma cidade no que é comum', `${r}:${i + 1}: "${m[0]}"`);
  });
  for (const m of t.matchAll(/([A-Za-z][A-Za-z0-9-]+\.md)\b/g)) if (!docs.has(m[1])) falha('JSON e arquivos', `${r}: cita ${m[1]}, que não existe`);
}
for (const t of ['app/js/calculo.test.mjs', 'cidades/conferir-cidades.test.mjs']) if (existsSync(join(raiz, t))) { const x = spawnSync(process.execPath, [join(raiz, t)], { encoding: 'utf8' }); if (x.status !== 0) falha('Testes de conta', `${t}: ${(x.stderr || x.stdout).trim().split('\n').slice(0, 3).join(' ')}`); }

console.log(`Conferido: ${Object.keys(telas).length} cidade(s) com o modelo, ${Object.values(telas).reduce((s, x) => s + Object.keys(x).length, 0)} telas, ${arquivos.length} arquivos.`);
if (falhas.size) {
  for (const [t, l] of falhas) { console.error(`\nFALHOU · ${t} (${l.length})`); for (const x of l.slice(0, 12)) console.error('  · ' + x); if (l.length > 12) console.error(`  · e mais ${l.length - 12}`); }
  process.exit(1);
}
if (avisos.length) { console.log(`\nAVISOS (${avisos.length})`); for (const x of avisos) console.log('  · ' + x); console.log(''); }
console.log('Todas as travas passaram.');
process.exit(0);
