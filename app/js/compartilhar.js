// compartilhar.js — transforma um fato em imagem (desenhada pela interface, sem IA e sem foto),
// sempre com a fonte e o nível de confiança junto. Formatos: 1:1 (feed) e 9:16 (story).
import { el, copiar, avisar } from './util.js';
import { SELOS } from './selo.js';
import { bayer } from './dither.js';
import * as C from './calculo.js';

const CORES = { fundo: '#080e12', sup: '#10191e', linha: '#28353c', texto: '#f1f4ef', texto2: '#a5b4bb', verde: '#c2f58a', ambar: '#f2c078', n: { 4: '#c2f58a', 3: '#7ed8c3', 2: '#8fb8ff', 1: '#f2c078', 0: '#8a979d' } };
export const ICONE_COMPARTILHAR = '<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 1h2v1h1v1h1v1H9v6H7V4H5V3h1V2h1zM2 7h3v2H4v4h8V9h-1V7h3v8H2z"/></svg>';

let atual = null;          // item escolhido para a imagem
const ouvintes = new Set();
export const escolhido = () => atual;
export function aoEscolher(fn) { ouvintes.add(fn); }

/** Escolhe um item e abre a tela Compartilhar. */
export function abrir(item) {
  atual = item;
  ouvintes.forEach((fn) => fn(item));
  if (location.hash !== '#compartilhar') location.hash = 'compartilhar';
}

/** Botão pequeno de compartilhar (ícone), para pôr ao lado de qualquer número importante. */
export function botaoCompartilhar(item) {
  const b = el('button', { type: 'button', class: 'botao botao--pequeno botao--partilha', 'aria-label': `Compartilhar como imagem: ${item.titulo}`, title: 'Compartilhar como imagem' });
  b.innerHTML = ICONE_COMPARTILHAR;
  b.addEventListener('click', (e) => { e.stopPropagation(); abrir(item); });
  return b;
}

/** Lista de tudo o que vale divulgar: os números do resumo e cada fato com fonte. */
export function itens(ctx) {
  const { idx } = ctx;
  const ton = C.precoTonelada(idx);
  const CONTRATOS = ctx.config?.contratos?.length ? ctx.config.contratos : ['contrato_coleta', 'contrato_destinacao', 'contrato_seletiva', 'contrato_limpeza_emergencial'];
  let gasto = null; try { gasto = C.somarGasto(idx, CONTRATOS); } catch { /* cidade sem os contratos */ }
  const dc = idx.get('defesa_civil_pago_2025'), com = idx.get('comunicacao_pago_2025');
  const nome = ctx.config.nome_exibicao;
  const lista = [
    gasto != null && { id: 'gasto', tema: 'Quanto custa', numero: C.brlCurto(gasto).replace(' milhões', ' mi'), titulo: `por ano em contratos de lixo e limpeza em ${nome}`, texto: `${C.brlCurto(gasto / 365)} por dia. Soma de ${CONTRATOS.length} contratos oficiais.`, forca: 4, fonte: { titulo: 'Contratos no Diário Oficial e no PNCP', url: '#contratos' } },
    ton && { id: 'tonelada', tema: 'O dominó do lixo', numero: ton.numero, cor: 'verde', titulo: `${ton.unidade} em ${nome}`, texto: 'Cada tonelada que vai parar na rua volta para essa conta.', forca: ton.f.forca, fonte: { titulo: ton.f.fonte?.titulo, url: ton.f.fonte?.url } },
    com && dc && dc.valor > 0 && { id: 'razao', tema: 'Diferença de tamanho', numero: `${Math.round(com.valor / dc.valor)}×`, titulo: 'mais para comunicação social do que para a Defesa Civil em 2025', texto: 'Comparação de valores pagos. Não prova irregularidade.', forca: 4, fonte: { titulo: dc.fonte.titulo, url: dc.fonte.url } },
    { id: 'lacunas', tema: 'O que não aparece', numero: String(ctx.falhas.length), cor: 'ambar', titulo: 'informações que a prefeitura não documenta', texto: `${ctx.pedidos.filter((p) => /^P\d/.test(p.id)).length} pedidos de informação prontos para enviar.`, forca: null, falta: true, fonte: { titulo: 'Lista de falhas documentais, cada uma com a prova', url: '#falhas' } },
  ].filter(Boolean);
  for (const f of ctx.fatos) {
    lista.push({ id: f.id, tema: f.tema, numero: f.numero_destaque, titulo: f.titulo, texto: f.texto, forca: f.forca, fonte: f.fontes[0] ? { titulo: f.fontes[0].titulo, url: f.fontes[0].url } : null, fontes: f.fontes });
  }
  // Os números principais (os mesmos da História) vêm primeiro: imagens e vídeos partem deles.
  const ordem = principais(ctx, lista);
  return [...ordem.map((id) => lista.find((x) => x.id === id)), ...lista.filter((x) => !ordem.includes(x.id))];
}

/** Os big numbers da cidade, na ordem da História: quanto custa, R$ por tonelada, o que chama atenção e o que falta.
 *  Toda imagem e vídeo de uma cidade (nova ou com dados atualizados) parte destes ids. */
export function principais(ctx, lista = null) {
  const L = lista || itens(ctx);
  const tem = (id) => L.some((x) => x.id === id);
  const fatos = ctx.fatos || [];
  const fato = ctx.config.historia?.fato || fatos.find((f) => f.tema === 'gastos' && f.numero_destaque)?.id || fatos.find((f) => f.numero_destaque)?.id;
  return ['gasto', 'tonelada', tem('razao') ? 'razao' : fato, 'lacunas'].filter((id) => id && tem(id));
}

/** Texto que acompanha a imagem: o fato com as fontes, para colar na legenda. */
export function textoDoItem(item, ctx) {
  const fontes = (item.fontes || (item.fonte ? [item.fonte] : [])).map((x) => `- ${x.titulo}: ${absoluto(x.url)}`).join('\n');
  return `${item.numero} ${item.titulo}\n\n${item.texto || ''}\n\nFontes:\n${fontes}\n\nFiscaliza Cidades ${ctx.config.nome_exibicao} (CC BY 4.0) · ${endereco(ctx)}`;
}
const absoluto = (u) => (u && u.startsWith('#') ? location.origin + location.pathname + location.search.replace(/&.*$/, '') + u : u);
const endereco = (ctx) => (ctx.config.url_publica || (location.host + location.pathname)).replace(/^https?:\/\//, '').replace(/\/$/, '');

// ---------- Desenho ----------
function quebrar(g, texto, larg) {
  const palavras = String(texto || '').split(/\s+/);
  const linhas = [];
  let l = '';
  for (const p of palavras) {
    const t = l ? l + ' ' + p : p;
    if (g.measureText(t).width > larg && l) { linhas.push(l); l = p; } else l = t;
  }
  if (l) linhas.push(l);
  return linhas;
}
function bloco(g, texto, x, y, larg, alt, max) {
  let linhas = quebrar(g, texto, larg);
  if (linhas.length > max) { linhas = linhas.slice(0, max); linhas[max - 1] = linhas[max - 1].replace(/\s*\S*$/, '') + '…'; }
  linhas.forEach((ln, i) => g.fillText(ln, x, y + i * alt));
  return y + linhas.length * alt;
}

export async function desenhar(cv, item, formato, ctx) {
  const W = 1080, H = formato === 'story' ? 1920 : 1080, M = 88;
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  try { await Promise.all(['500 120px "Geist"', '600 40px "Geist"', '400 30px "Geist"', '400 26px "IBM Plex Mono"'].map((f) => document.fonts.load(f))); } catch { /* sem fonte web */ }
  g.fillStyle = CORES.fundo; g.fillRect(0, 0, W, H);
  // faixa de pixels em dither no pé (interface, não foto)
  const cor = item.cor === 'verde' ? CORES.verde : item.cor === 'ambar' ? CORES.ambar : item.forca != null ? CORES.n[item.forca] : CORES.verde;
  const P = 12, faixa = 10;
  for (let y = 0; y < faixa; y++) for (let x = 0; x < W / P; x++) {
    if (bayer(x, y) < (y + 1) / faixa * 0.85) { g.fillStyle = cor; g.globalAlpha = 0.9; g.fillRect(x * P, H - (faixa - y) * P, P - 1, P - 1); }
  }
  g.globalAlpha = 1;
  // marca
  g.textBaseline = 'alphabetic';
  g.fillStyle = CORES.verde; g.font = '400 44px "IBM Plex Mono", monospace'; g.fillText('[fc]', M, M + 40);
  g.fillStyle = CORES.texto; g.font = '600 38px "Geist", sans-serif'; g.fillText('Fiscaliza Cidades', M + 128, M + 26);
  g.fillStyle = CORES.texto2; g.font = '400 22px "IBM Plex Mono", monospace'; g.fillText(ctx.config.nome_exibicao.toUpperCase(), M + 128, M + 60);
  // kicker
  let y = formato === 'story' ? 520 : 290;
  g.fillStyle = CORES.verde; g.font = '400 28px "IBM Plex Mono", monospace';
  g.fillText(String(item.tema).toUpperCase(), M, y);
  // número (encolhe até caber)
  let tam = formato === 'story' ? 200 : 170;
  g.font = `500 ${tam}px "Geist", sans-serif`;
  while (g.measureText(item.numero).width > W - 2 * M && tam > 60) { tam -= 6; g.font = `500 ${tam}px "Geist", sans-serif`; }
  y += tam + 10;
  g.fillStyle = item.cor === 'verde' ? CORES.verde : item.cor === 'ambar' ? CORES.ambar : CORES.texto;
  g.fillText(item.numero, M - 6, y);
  // título e texto
  g.fillStyle = CORES.texto; g.font = '500 46px "Geist", sans-serif';
  y = bloco(g, item.titulo, M, y + 76, W - 2 * M, 58, formato === 'story' ? 5 : 3);
  if (item.texto) { g.fillStyle = CORES.texto2; g.font = '400 32px "Geist", sans-serif'; y = bloco(g, item.texto, M, y + 30, W - 2 * M, 44, formato === 'story' ? 8 : 2); }
  // selo + fonte no rodapé
  let yb = H - faixa * P - 190;
  if (item.forca != null) {
    const s = SELOS[item.forca], c = CORES.n[item.forca];
    for (let i = 0; i < 4; i++) { g.fillStyle = i < item.forca ? c : CORES.linha; const h = 12 + i * 9; g.fillRect(M + i * 13, yb - h, 10, h); }
    g.fillStyle = c; g.font = '500 30px "Geist", sans-serif'; g.fillText(`${item.forca} · ${s.nome}`, M + 66, yb - 4);
  } else {
    g.fillStyle = item.falta ? CORES.ambar : CORES.verde; g.font = '500 30px "Geist", sans-serif'; g.fillText(item.falta ? 'Não documentado · vira pedido de informação' : 'Estimativa · conta aberta, com faixa', M, yb - 4);
  }
  g.fillStyle = CORES.texto2; g.font = '400 24px "IBM Plex Mono", monospace';
  bloco(g, 'Fonte: ' + (item.fonte?.titulo || 'ver na página'), M, yb + 48, W - 2 * M, 32, 2);
  g.fillStyle = CORES.texto; g.font = '500 26px "Geist", sans-serif';
  g.fillText(endereco(ctx), M, H - faixa * P - 36);
}

/** Compartilha a imagem (no celular abre a folha de compartilhar) ou baixa o arquivo. */
export async function enviar(cv, item, ctx, soBaixar = false) {
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const nome = `fiscaliza-${ctx.config.cidade}-${item.id}.png`.toLowerCase();
  const arquivo = new File([blob], nome, { type: 'image/png' });
  const texto = textoDoItem(item, ctx);
  if (!soBaixar && navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: `${item.numero} ${item.titulo}`, text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  if (!soBaixar) { await copiar(texto); avisar('Imagem baixada e texto com fontes copiado'); }
}
