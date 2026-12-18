// main.js — carrega os dados da cidade e monta a página. Nada de uma cidade fica no código.
import { empresas } from './empresas.js';
import { vigentes } from './validade.js';
import { json, memoria, el, movimentoReduzido, RAIZ, PUBLICADO } from './util.js';
import * as C from './calculo.js';
import * as S from './secoes.js';
import { domino } from './calculadora.js';
import { abasCidade, somaLimpeza } from './todos-os-temas.js';
import { selo } from './selo.js';
import { iniciarNome, redesenharNomes } from './nome.js';
import { iniciarPaineis } from './paineis.js';
import { iniciarAbas } from './abas.js';
import { sobre, fontes, ajuda } from './paineis-conteudo.js';
import { aplicarPadroes } from './dither.js';
import { iniciarTema } from './tema.js';
import { iniciarOnda } from './onda.js';
import * as N from './secoes-novas.js';
import { iniciarMedicao } from './medicao.js';
import { iniciarCidades, restaurarRolagem } from './cidades.js';
import { carregarTemas, entrada, iniciarSeletor, abasTema, todos, estadoVisivel, gravarURL } from './temas.js';

const params = new URLSearchParams(location.search);
// Publicado (uma cidade por cópia): a cidade vem dos dados embutidos e o endereço fica limpo, sem ?cidade=.
const cidadeFixa = PUBLICADO ? embutidos()?.config?.cidade : null;
/** Sem ?cidade=, abre a principal de cidades/indice.json. Sem nenhuma cidade, abre a tela de começo. */
async function cidadePrincipal() {
  const i = await json(RAIZ + 'cidades/indice.json').catch(() => null);
  const c = i?.cidades?.find((x) => x.principal) || i?.cidades?.[0];
  if (c) return c.cidade;
  location.replace('comecar.html');
  return new Promise(() => {});
}
const cidade = (params.get('cidade') || cidadeFixa || await cidadePrincipal()).toLowerCase().replace(/[^a-z0-9-]/g, '');
const base = `${RAIZ}cidades/${cidade}/`;

/** Dados embutidos no HTML publicado ou lidos dos JSON da cidade. */
function embutidos() {
  try { const n = document.getElementById('dados-embutidos'); return n ? JSON.parse(n.textContent) : null; } catch { return null; }
}

async function carregar() {
  const e = embutidos();
  const pega = (nome, opcional) => (e && nome in e ? Promise.resolve(e[nome]) : opcional ? json(base + nome + '.json').catch(() => null) : json(base + nome + '.json'));
  const [config, dados, fatos, falhas, pedidos, empresas, taxa, contagem, mapa, comparacao, videos, precos, cadastro, temas] = await Promise.all([
    pega('config'), pega('dados'), pega('fatos'), pega('falhas-documentais'), pega('pedidos'), pega('empresas'), pega('taxa'), pega('contagem', true), pega('mapas/alagamentos', true), pega('comparacao', true), pega('videos/videos', true), pega('precos', true), pega('cadastro', true), carregarTemas(base, e, cidade),
  ]);
  return { config, dados, fatos: vigentes(fatos), falhas: vigentes(falhas), pedidos: vigentes(pedidos), empresas: vigentes(empresas), taxa, contagem, mapa, comparacao, videos: videos && { ...videos, videos: vigentes(videos.videos) }, precos, cadastro, ...temas, idx: C.indexar(dados) };
}

function metadados(config) {
  const n = config.nome_exibicao;
  const titulo = `Fiscaliza Cidades ${n}: gastos públicos com fonte oficial`;
  const desc = `Veja como a prefeitura de ${n} usa o dinheiro público: contratos, pagamentos, taxa do lixo e o que não é publicado. Cada número com link para a fonte oficial.`;
  document.title = titulo;
  document.querySelector('meta[name=description]').content = desc;
  document.getElementById('og-title').content = titulo;
  document.getElementById('og-desc').content = desc;
  if (config.og_image_alt) document.getElementById('og-alt').content = config.og_image_alt;
  const raiz = config.url_publica || new URL(RAIZ, location.href).href;
  document.getElementById('og-image').content = new URL(config.og_image, raiz).href;
  document.getElementById('canonical').href = PUBLICADO ? raiz : new URL(`app/?cidade=${config.cidade}`, raiz).href;
  document.querySelectorAll('[data-cidade]').forEach((n2) => { n2.textContent = n; });
}

function estadoInicial(ctx) {
  const chave = `fiscaliza:${cidade}`;
  const ids = new Set(ctx.dados.flatMap((f) => [f.id, f.param].filter(Boolean)));
  const etapasURL = C.etapasDaURL(params.get('e'));
  const daURL = { tema: params.get('tema'), p: C.ajustesDaURL(params), e: etapasURL ? etapasURL.join(',') || '-' : null };
  const mem = memoria.ler(chave) || {};
  const m = C.mesclarEstado(daURL, mem);
  const etapasValidas = new Set(C.ETAPAS.filter((e) => !e.semPreco).map((e) => e.id));
  const estado = {
    tema: m.tema && ctx.fatos.some((f) => f.tema === m.tema) ? m.tema : null,
    p: C.lerAjustes(m.p, ids),
    e: m.e ? (C.etapasDaURL(m.e) || []).filter((x) => etapasValidas.has(x)) : ctx.etapasPadrao.slice(),
  };
  const salvar = () => {
    const q = new URLSearchParams();
    if (!cidadeFixa || params.get('cidade')) q.set('cidade', cidade);
    const agora = new URLSearchParams(location.search); // indicador e período da página de tema ficam onde estão
    for (const k of ['ver', 'periodo', 'valor']) if (agora.get(k)) q.set(k, agora.get(k));
    if (estado.tema) q.set('tema', estado.tema);
    C.ajustesParaURL(estado.p, q);
    const p = C.escreverAjustes(estado.p);
    const e = C.etapasParaURL(estado.e);
    if (e !== C.etapasParaURL(ctx.etapasPadrao)) q.set('e', e);
    history.replaceState(history.state, '', `${location.pathname}${q.toString() ? '?' + q : ''}${location.hash}`);
    memoria.gravar(chave, { tema: estado.tema, p, e: q.get('e') });
  };
  return { estado, salvar };
}

/** Placar "o tamanho das coisas": fica no Resumo da Limpeza urbana; cada número leva ao detalhe. */
function placar(ctx) {
  const gasto = S.gastoContratos(ctx.idx);
  const semNumero = C.ETAPAS.filter((e) => !C.ligadaPorPadrao(e, ctx.idx)).length;
  const ton = C.precoTonelada(ctx.idx);
  const item = (href, valor, rotulo, mais, classe = '') => el('li', {}, el('a', { href, class: 'placar__item ' + classe },
    el('strong', {}, valor), el('span', {}, rotulo), el('span', { class: 'placar__mais' }, mais)));
  document.getElementById('placar').replaceChildren(
    el('p', { class: 'placar__titulo' }, 'O tamanho das coisas'),
    el('ul', { class: 'placar__lista' },
      gasto == null ? item('#falhas', 'Sem número', 'Gasto anual em contratos', S.pesquisada(ctx) ? 'Contratos não encontrados →' : 'Ainda não pesquisado →', 'placar__item--ambar') : item('#contratos', C.brlCurto(gasto).replace(' milhões', ' mi'), 'Gasto anual em contratos', 'Ver contratos →'),
      !ton ? item('#domino', 'Sem número', 'Lixo: R$ por tonelada', S.pesquisada(ctx) ? 'Documento não encontrado →' : 'Ainda não pesquisado →', 'placar__item--ambar') : item('#domino', ton.numero, 'Lixo: R$ por tonelada', 'Abrir a calculadora →'),
      item(N.temMapa(ctx) ? '#mapa-alagamentos' : '#falhas', 'Sem número', 'Danos dos alagamentos', S.lacunaAlagamento(ctx) ? 'Lacuna, não é zero →' : 'Ainda não pesquisado →', 'placar__item--ambar'),
      item('#falhas', String(ctx.falhas.length), 'Informações sem documento', 'Ver o que falta →'),
      item('#domino', `${semNumero} de ${C.ETAPAS.length}`, 'Etapas sem números oficiais', 'Abrir a conta →'),
      item('#pedido', String(ctx.pedidos.filter((p) => /^P\d/.test(p.id)).length), 'Pedidos prontos', 'Copiar e enviar →')),
    el('div', { class: 'placar__nota' }, el('p', { class: 'kicker' }, 'Atualizado em ' + ctx.config.atualizado_em.split('-').reverse().join('/')), el('p', { style: 'margin:0' }, 'Cada número abre o detalhe, com a fonte oficial ao lado.')));
}

function iniciarMenu() {
  const botaoMenu = document.getElementById('botao-menu');
  const menu = document.getElementById('menu-projeto');
  const abrir = (ab) => { menu.hidden = !ab; botaoMenu.setAttribute('aria-expanded', String(ab)); if (ab) menu.querySelector('a')?.focus(); };
  botaoMenu.addEventListener('click', (e) => { e.stopPropagation(); abrir(menu.hidden); });
  menu.addEventListener('click', (e) => { if (e.target.closest('a, [data-fechar-menu]')) abrir(false); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('#menu-projeto')) abrir(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { abrir(false); botaoMenu.focus(); } });
}

async function iniciar() {
  aplicarPadroes();
  iniciarTema(() => { aplicarPadroes(); redesenharNomes(); });
  iniciarOnda();
  iniciarMenu();

  let ctx;
  try { ctx = await carregar(); } catch (e) {
    document.getElementById('s-cidade').replaceChildren(el('p', {}, `Não foi possível carregar os dados de "${cidade}". `, String(e.message)));
    console.error(e);
    return;
  }
  // Data da última atualização: a mais recente entre o config e as conferências das fichas (fonte.consultado_em).
  // Assim, quem atualiza um dado não precisa lembrar de mudar o rodapé.
  ctx.config.atualizado_em = [ctx.config.atualizado_em, ...ctx.dados.map((f) => f.fonte?.consultado_em), ...Object.values(ctx.temaDados || {}).map((d) => d.coletado_em)]
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort().at(-1) || ctx.config.atualizado_em;
  S.definirContratos(ctx.config.contratos);
  metadados(ctx.config);
  if (params.get('modo') === 'video') { ctx.etapasPadrao = []; ctx.total = C.cascata(ctx.idx, new Set(C.ETAPAS.filter((e) => C.ligadaPorPadrao(e, ctx.idx)).map((e) => e.id))).total; return N.modoGravacao(ctx, params); }
  iniciarMedicao(ctx.config);
  iniciarCidades(ctx, embutidos()?.indice);
  await iniciarNome(ctx.config, document.getElementById('marca'));
  ctx.etapasPadrao = C.ETAPAS.filter((e) => C.ligadaPorPadrao(e, ctx.idx)).map((e) => e.id);
  ctx.total = S.tenta(() => C.cascata(ctx.idx, new Set(ctx.etapasPadrao)).total, { min: 0, provavel: 0, max: 0 });
  Object.assign(ctx, estadoInicial(ctx));
  document.getElementById('atualizado').parentElement.hidden = !ctx.dados.length && !Object.keys(ctx.temaDados || {}).length; // cidade vazia não tem data de dados
  document.getElementById('atualizado').textContent = ctx.config.atualizado_em.split('-').reverse().join('/');

  // Cartão da Limpeza urbana na entrada da cidade: a mesma soma da aba Contratos.
  const gasto = S.gastoContratos(ctx.idx), nc = (ctx.config.contratos || ['', '', '', '']).length;
  ctx.limpeza = gasto == null ? { numero: 'Sem número', ambar: true, frase: S.pesquisada(ctx) ? 'Os contratos de lixo e limpeza ainda não foram encontrados.' : 'Os contratos de lixo e limpeza ainda não foram pesquisados.', fonte: 'Ver o que falta' } : { numero: C.brlCurto(gasto), frase: `por ano em ${nc} contratos de lixo e limpeza.`, fonte: `Soma de ${nc} contratos oficiais`, forca: 4 };
  // Uma página por tema aberto, criada a partir de temas.json.
  const vagaTemas = document.getElementById('abas-temas'), somas = [];
  if (ctx.limpeza && S.pesquisada(ctx)) somas.push([todos(ctx).find((x) => x.id === 'limpeza') || { id: 'limpeza', nome: 'Limpeza urbana' }, somaLimpeza(ctx)]);
  for (const t of todos(ctx).filter((x) => ctx.temaDados[x.id] && estadoVisivel(x) !== 'na fila')) {
    try {
      const { nav, paineis, soma } = abasTema(ctx, t);
      document.getElementById('navegacao').append(nav);
      vagaTemas.append(...paineis);
      somas.push([t, soma]);
    } catch (e) { console.error(`tema ${t.id}:`, e); }
  }
  // "Todos os temas" tem as mesmas abas, somando os temas abertos.
  if (somas.length) { const { nav, paineis } = abasCidade(ctx, somas); document.getElementById('navegacao').prepend(nav); vagaTemas.append(...paineis); }
  // Mapa só aparece com dado de lugar: ponto com coordenada.
  if (!N.temMapa(ctx)) document.getElementById('tab-mapas').remove();
  document.addEventListener('fc:aba', (e) => { if (e.detail.modo !== 'tema') gravarURL(null); document.getElementById('rodape-convite').hidden = e.detail.nome === 'replicar'; }); // na tela do convite, ele some do rodapé

  const montar = [['s-cidade', entrada], ['s-resumo', S.resumo], ['s-fatos', S.fatos], ['s-taxa', S.taxa], ['s-dinheiro', S.dinheiro], ['s-domino', domino], ['s-empresas', empresas], ['s-falhas', S.falhas], ['s-cobertura', S.cobertura], ['s-pedido', S.pedido], ['s-mapa', N.mapa], ['s-compartilhar', N.compartilhar], ['s-videos', N.videos], ['s-comparar', N.comparar], ['s-replicar', N.replicar]];
  for (const [id, fn] of montar) {
    try { document.getElementById(id).replaceChildren(fn(ctx)); } catch (e) { console.error(`seção ${id}:`, e); document.getElementById(id).replaceChildren(el('div', { class: 'cartao cartao--ambar' }, el('p', { class: 'tema' }, 'Dados ainda não coletados'), el('p', {}, `Esta parte ainda não tem os documentos de ${ctx.config.nome_exibicao}. Sem fonte, nada aparece.`), el('a', { href: '#falhas' }, 'Ver o que falta e os pedidos prontos →'))); }
  }
  placar(ctx);
  iniciarPaineis({ sobre: () => sobre(ctx), fontes: () => fontes(ctx), ajuda: () => ajuda(ctx) });

  // Revela as seções por rolagem (GSAP), só com movimento permitido.
  const gs = window.gsap, ST = window.ScrollTrigger;
  if (gs && ST && !movimentoReduzido()) {
    gs.registerPlugin(ST);
        // Blocos do gráfico caem e se empilham: uma animação por gráfico, não por bloco.
    gs.utils.toArray('.grafico svg').forEach((svg) => {
      const px = svg.querySelectorAll('.px');
      if (px.length) gs.from(px, { opacity: 0, y: -12, duration: 0.25, stagger: 0.012, ease: 'expo.out', scrollTrigger: { trigger: svg, start: 'top 85%', once: true } });
    });
  }
  iniciarSeletor(ctx);
  iniciarAbas();
  restaurarRolagem();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
else iniciar();
