// conferir.mjs: as travas do projeto, num comando só. Termina com erro se alguma falhar.
// Uso: node skill/ferramentas/conferir.mjs        Rode antes de mostrar, enviar ou publicar.
//  1. Tela de cidade vazia não afirma nada sobre a prefeitura        5. Mesma base de despesa em todas as telas
//  2. Todo link de pedido leva a um pedido que existe                6. Seta só com diferença ("27% abaixo")
//  3. O trecho citado e as linhas da fonte refazem o valor           7. Tema "pronto" passou por conferência independente
//  4. O rótulo diz o que a conta inclui                              8. Nada de uma cidade fica no código, na skill ou nos docs
// Também roda os testes de conta e confere os JSON e as citações entre documentos. Só usa o Node, sem instalar nada.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => (existsSync(join(raiz, p)) ? JSON.parse(readFileSync(join(raiz, p), 'utf8')) : null);
const falhas = new Map();
const falha = (trava, txt) => falhas.set(trava, [...(falhas.get(trava) || []), txt]);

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
const [C, S, N, T, E, Con, P] = await Promise.all(['calculo.js', 'secoes.js', 'secoes-novas.js', 'temas.js', 'empresas.js', 'contagem.js', 'paineis-conteudo.js'].map(mod));

const indice = ler('cidades/indice.json')?.cidades || [];
function contexto(cidade) {
  const j = (n) => ler(`cidades/${cidade}/${n}.json`), dados = j('dados') || [], temas = j('temas'), temaDados = {}, vizinhas = {};
  const abertos = (c, t) => (t?.grupos || []).flatMap((g) => g.temas).filter((x) => x.arquivo && x.estado !== 'na fila').map((x) => [x.id, ler(`cidades/${c}/${x.arquivo}`)]).filter(([, d]) => d);
  for (const [id, d] of abertos(cidade, temas)) temaDados[id] = d;
  if (cidade !== 'modelo') for (const c of indice) if (c.cidade !== cidade) vizinhas[c.cidade] = { nome: c.nome, temas: Object.fromEntries(abertos(c.cidade, ler(`cidades/${c.cidade}/temas.json`)).map(([id, d]) => [id, Object.fromEntries(d.fichas.map((f) => [f.id, { valor: f.valor, serie: f.serie }]))])) };
  const ctx = { config: j('config'), dados, fatos: j('fatos') || [], falhas: j('falhas-documentais') || [], pedidos: j('pedidos') || [], empresas: j('empresas') || [], taxa: j('taxa') || {}, contagem: j('contagem'), mapa: j('mapas/alagamentos'), comparacao: j('comparacao'), videos: j('videos/videos'), precos: j('precos'), areas: j('areas'), temas, temaDados, vizinhas, idx: C.indexar(dados), estado: { tema: null, p: {}, e: [] }, salvar() {}, etapasPadrao: [], total: { min: 0, provavel: 0, max: 0 } };
  S.definirContratos(ctx.config.contratos);
  const g = S.gastoContratos(ctx.idx);
  ctx.limpeza = g == null ? { numero: 'Sem número', ambar: true, frase: '' } : { numero: C.brlCurto(g), frase: '', fonte: '', forca: 4 };
  return ctx;
}
const SECOES = { cidade: T.entrada, historia: S.historia, resumo: S.resumo, fatos: S.fatos, taxa: S.taxa, contratos: S.dinheiro, calculadora: S.domino, empresas: E.empresas, 'o que falta': S.falhas, cobertura: S.cobertura, pedir: S.pedido, mapa: N.mapa, comparar: N.comparar, replicar: N.replicar, 'painel Sobre': P.sobre, 'painel Fontes': P.fontes, 'painel Ajuda': P.ajuda };
const AFIRMA = /(?:prefeitura|munic[ií]pio)\s+(?:ainda\s+)?(?:não|nunca|deixou de|esconde|omite)\s|(?:não (?:foi|foram)|ainda não) (?:encontrad|publicad|achad)|não documentad|\b(?:ouvimos|procuramos a|foi ouvida|foram ouvid|consultamos)\b/i;
/** O Glossário explica termos, não fala da cidade. O resto da Ajuda passa pela trava. */
const DEFINICAO = /Glossário\s+Falha documental[\s\S]*?numa consulta de cadastro\./g;
const telas = {};
for (const c of ['modelo', ...indice.map((x) => x.cidade)]) {
  const ctx = contexto(c), ids = new Set(ctx.pedidos.map((p) => p.id));
  const partes = Object.entries(SECOES).map(([n, fn]) => [n, () => fn(ctx)]);
  for (const t of T.todos(ctx).filter((x) => ctx.temaDados[x.id])) partes.push([t.nome, () => { const r = T.abasTema(ctx, t), n = new No('div'); n.append(r.nav, ...r.paineis); return n; }]);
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
const perto = (a, b) => Math.abs(a - b) < 0.02;
for (const { cidade: c } of indice) {
  const cmp = ler(`cidades/${c}/comparacao.json`), areas = ler(`cidades/${c}/areas.json`), ibge = String(ler(`cidades/${c}/config.json`).ibge);
  for (const t of (ler(`cidades/${c}/temas.json`)?.grupos || []).flatMap((g) => g.temas).filter((x) => x.arquivo)) {
    const d = ler(`cidades/${c}/${t.arquivo}`), onde = `${c}, ${t.id}`;
    if (!d) { falha('JSON e arquivos', `${onde}: falta ${t.arquivo}`); continue; }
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
const arquivos = [];
(function anda(d) { for (const n of readdirSync(d)) { if (/^(_|\.)|^__pycache__$/.test(n) && n !== '.gitignore') continue; const p = join(d, n); statSync(p).isDirectory() ? anda(p) : arquivos.push(p); } })(raiz);
const simples = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const nomes = [...new Set(indice.flatMap((c) => [simples(c.nome), String(ler(`cidades/${c.cidade}/config.json`)?.ibge), ...simples(c.nome).split(' ').filter((p) => p.length >= 7).map((p) => p.slice(0, 7))]))].filter(Boolean);
const LOCAL = /\/Users\/\w|\/home\/\w|[A-Z]:\\Users\\|~\/(?:Documents|Desktop|Downloads)/;
const FIXO = /\|\|\s*'20\d\d'|=\s*20\d\d;|idx\.get\(['`][a-z_]+_20\d\d['`]\)/;
const docs = new Set(arquivos.map((p) => basename(p)));
for (const p of arquivos) {
  const r = relative(raiz, p);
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
console.log('Todas as travas passaram.');
process.exit(0);
