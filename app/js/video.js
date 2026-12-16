// video.js — vídeo-resumo desenhado pela interface (sem foto, sem IA, sem gravação de tela).
// Padrão (docs/VIDEOS-COMPARTILHAR.md): trechos de 5 s no MESMO layout; a cada troca, pixels nas cores
// do projeto cobrem o número e o texto antigos e revelam os novos. Começo, meio e fim.
//   Cada informação = 5 s, mais o fecho (3 informações = 20 s). A pessoa escolhe quantas quiser.
import { bayer } from './dither.js';
import { SELOS } from './selo.js';

export const SEG = 5;          // segundos por trecho
const TROCA = 0.55;            // segundos de pixels cobrindo / revelando
const COR = { fundo: '#080e12', sup: '#10191e', linha: '#28353c', texto: '#f1f4ef', texto2: '#a5b4bb', verde: '#c2f58a', ambar: '#f2c078', n: { 4: '#c2f58a', 3: '#7ed8c3', 2: '#8fb8ff', 1: '#f2c078', 0: '#8a979d' } };
const PALETA = ['#c2f58a', '#8fb8ff', '#d7a8ff', '#f2c078', '#7ed8c3'];
export const FORMATOS = { vertical: { W: 1080, H: 1920, rotulo: 'Vertical 9:16' }, horizontal: { W: 1920, H: 1080, rotulo: 'Horizontal 16:9' } };

/** Trechos do vídeo: as informações escolhidas + o fecho com o endereço. */
export function trechos(itens, ctx) {
  const endereco = (ctx.config.url_publica || location.host + location.pathname).replace(/^https?:\/\//, '').replace(/\/$/, '');
  return [...itens.map((it) => ({ ...it, tipo: 'item' })),
    { tipo: 'fim', tema: 'Confira você mesmo', numero: endereco, titulo: 'Cada número com a fonte oficial. Faça também na sua cidade.', forca: null }];
}
export const duracao = (segs) => segs.length * SEG;

function quebrar(g, texto, larg) {
  const linhas = []; let l = '';
  for (const p of String(texto || '').split(/\s+/)) { const t = l ? l + ' ' + p : p; if (g.measureText(t).width > larg && l) { linhas.push(l); l = p; } else l = t; }
  if (l) linhas.push(l);
  return linhas;
}
function escrever(g, texto, x, y, larg, alt, max) {
  let ls = quebrar(g, texto, larg);
  if (ls.length > max) { ls = ls.slice(0, max); ls[max - 1] = ls[max - 1].replace(/\s*\S*$/, '') + '…'; }
  ls.forEach((ln, i) => g.fillText(ln, x, y + i * alt));
  return y + ls.length * alt;
}

/** Desenha o quadro do instante t (segundos). Função pura sobre o canvas: a prévia e a gravação usam a mesma. */
export function quadro(g, W, H, segs, t, ctx) {
  const vert = H > W, M = vert ? 88 : 120, total = duracao(segs);
  const i = Math.min(segs.length - 1, Math.floor(t / SEG)), local = t - i * SEG, s = segs[i];
  g.fillStyle = COR.fundo; g.fillRect(0, 0, W, H);
  // Cabeçalho fixo
  g.textBaseline = 'alphabetic';
  g.fillStyle = COR.verde; g.font = '400 44px "IBM Plex Mono", monospace'; g.fillText('[fc]', M, M + 40);
  g.fillStyle = COR.texto; g.font = '600 38px "Geist", sans-serif'; g.fillText('Fiscaliza Cidades', M + 128, M + 26);
  g.fillStyle = COR.texto2; g.font = '400 22px "IBM Plex Mono", monospace'; g.fillText(ctx.config.nome_exibicao.toUpperCase(), M + 128, M + 60);
  // Conteúdo que muda
  const topo = vert ? 560 : 300, larg = W - 2 * M;
  const corNum = s.tipo === 'fim' ? COR.verde : s.cor === 'verde' ? COR.verde : s.cor === 'ambar' ? COR.ambar : COR.texto;
  g.fillStyle = COR.verde; g.font = '400 30px "IBM Plex Mono", monospace';
  g.fillText(String(s.tema).toUpperCase(), M, topo);
  let tam = s.tipo === 'fim' ? (vert ? 96 : 110) : vert ? 200 : 190;
  g.font = `500 ${tam}px "Geist", sans-serif`;
  while (g.measureText(s.numero).width > larg && tam > (s.tipo === 'fim' ? 28 : 54)) { tam -= 6; g.font = `500 ${tam}px "Geist", sans-serif`; }
  g.fillStyle = corNum; g.fillText(s.numero, M - 6, topo + tam + 10);
  g.fillStyle = COR.texto; g.font = `500 ${vert ? 50 : 46}px "Geist", sans-serif`;
  let y = escrever(g, s.titulo, M, topo + tam + 96, vert ? larg : larg * 0.8, vert ? 64 : 58, vert ? 5 : 2);
  if (s.tipo === 'item') {
    if (s.forca != null) {
      const c = COR.n[s.forca];
      for (let k = 0; k < 4; k++) { g.fillStyle = k < s.forca ? c : COR.linha; const h = 12 + k * 9; g.fillRect(M + k * 13, y + 60 - h, 10, h); }
      g.fillStyle = c; g.font = '500 32px "Geist", sans-serif'; g.fillText(`${s.forca} · ${SELOS[s.forca].nome}`, M + 66, y + 56);
    } else {
      g.fillStyle = s.falta ? COR.ambar : COR.verde; g.font = '500 32px "Geist", sans-serif';
      g.fillText(s.falta ? 'Não documentado · vira pedido de informação' : 'Estimativa · conta aberta, com faixa', M, y + 56);
    }
    g.fillStyle = COR.texto2; g.font = '400 26px "IBM Plex Mono", monospace';
    escrever(g, 'Fonte: ' + (s.fonte?.titulo || 'ver na página'), M, y + 116, larg, 34, 2);
  }
  // Troca: pixels nas cores do projeto cobrem o texto antigo e revelam o novo (onda da esquerda para a direita).
  let cobre = 0;
  if (local > SEG - TROCA && i < segs.length - 1) cobre = (local - (SEG - TROCA)) / TROCA;
  else if (local < TROCA) cobre = 1 - local / TROCA;
  if (cobre > 0) {
    const P = vert ? 30 : 32, y0 = topo - 60, y1 = vert ? H - 360 : H - 200;
    const cols = Math.ceil(W / P), lin = Math.ceil((y1 - y0) / P);
    for (let yy = 0; yy < lin; yy++) for (let xx = 0; xx < cols; xx++) {
      const lim = bayer(xx, yy) * 0.55 + (xx / cols) * 0.45;
      if (lim < cobre) { g.fillStyle = PALETA[(xx * 7 + yy * 13 + i * 3) % PALETA.length]; g.fillRect(xx * P, y0 + yy * P, P - 2, P - 2); }
    }
  }
  // Faixa de pixels viva no pé (anda devagar) + progresso: um bloco por trecho, enchendo.
  const Pp = 12, faixa = 8, base = H - faixa * Pp, passo = Math.floor(t * 4);
  for (let yy = 0; yy < faixa; yy++) for (let xx = 0; xx < W / Pp; xx++) {
    if (bayer(xx + passo, yy) < ((yy + 1) / faixa) * 0.75) { g.fillStyle = corNum; g.globalAlpha = 0.55 + 0.35 * bayer(xx, yy + passo); g.fillRect(xx * Pp, base + yy * Pp, Pp - 1, Pp - 1); }
  }
  g.globalAlpha = 1;
  const bw = (larg - (segs.length - 1) * 12) / segs.length, by = base - 56;
  segs.forEach((_, k) => {
    const feito = Math.max(0, Math.min(1, (t - k * SEG) / SEG));
    g.fillStyle = COR.linha; g.fillRect(M + k * (bw + 12), by, bw, 10);
    g.fillStyle = COR.verde; g.fillRect(M + k * (bw + 12), by, Math.floor((bw * feito) / 10) * 10, 10);
  });
  return t >= total;
}

async function fontes() {
  try { await Promise.all(['500 120px "Geist"', '600 40px "Geist"', '400 30px "IBM Plex Mono"'].map((f) => document.fonts.load(f))); } catch { /* sem fonte web */ }
}

/** Toca o vídeo num canvas (prévia ou modo de gravação). Devolve {parar}. */
export async function tocar(cv, segs, formato, ctx, { repetir = true, aoFim } = {}) {
  const { W, H } = FORMATOS[formato];
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  await fontes();
  let ini = performance.now(), vivo = true;
  const passo = () => {
    if (!vivo) return;
    let t = (performance.now() - ini) / 1000;
    if (t >= duracao(segs)) { if (repetir) { ini = performance.now(); t = 0; } else { quadro(g, W, H, segs, duracao(segs) - 0.001, ctx); aoFim?.(); return; } }
    quadro(g, W, H, segs, t, ctx);
    document.hidden ? setTimeout(passo, 33) : requestAnimationFrame(passo);
  };
  passo();
  return { parar: () => { vivo = false; } };
}

/** Grava o vídeo no próprio navegador (MediaRecorder). MP4 quando o navegador aceita; senão WebM. */
export async function gravar(cv, segs, formato, ctx, aoProgresso) {
  const tipos = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const tipo = tipos.find((x) => window.MediaRecorder?.isTypeSupported?.(x));
  if (!tipo || !cv.captureStream) throw new Error('Este navegador não grava vídeo. Use Chrome, Edge ou Safari atualizados.');
  const { W, H } = FORMATOS[formato];
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  await fontes();
  quadro(g, W, H, segs, 0, ctx);
  const rec = new MediaRecorder(cv.captureStream(30), { mimeType: tipo, videoBitsPerSecond: 8e6 });
  const partes = [];
  rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
  const fim = new Promise((ok) => { rec.onstop = ok; });
  rec.start(250);
  const total = duracao(segs), ini = performance.now();
  await new Promise((ok) => {
    const passo = () => {
      const t = (performance.now() - ini) / 1000;
      quadro(g, W, H, segs, Math.min(t, total), ctx);
      aoProgresso?.(Math.min(1, t / total));
      if (t >= total + 0.2) return ok();
      document.hidden ? setTimeout(passo, 33) : requestAnimationFrame(passo);
    };
    passo();
  });
  rec.stop();
  await fim;
  return { blob: new Blob(partes, { type: tipo.split(';')[0] }), extensao: tipo.includes('mp4') ? 'mp4' : 'webm' };
}

/** Pedido pronto para a IA gerar um vídeo maior com os trechos escolhidos. */
export function pedidoLongo(itens, formato, ctx) {
  const segs = trechos(itens, ctx);
  const ids = itens.map((i) => i.id).join(',');
  const fmt = formato === 'vertical' ? '9x16' : '16x9';
  return `Gere um vídeo-resumo do Fiscaliza Cidades de ${ctx.config.nome_exibicao}, seguindo docs/VIDEOS-COMPARTILHAR.md.

Formato: ${FORMATOS[formato].rotulo} (${fmt}) · ${segs.length} trechos de ${SEG} s = ${duracao(segs)} s.
Trechos, nesta ordem:
${itens.map((it, k) => `${k + 1}. [${it.id}] ${it.numero} · ${it.titulo}`).join('\n')}
${itens.length + 1}. Fecho com o endereço da página.

Como fazer:
1. Com o servidor local ligado, grave no navegador a página app/?cidade=${ctx.config.cidade}&video=${ids}&formato=${formato}&modo=video
2. Copie o resultado para cidades/${ctx.config.cidade}/videos/ (nome AAAA-MM-DD_resumo-${fmt}.mp4) e acrescente a entrada em cidades/${ctx.config.cidade}/videos/videos.json.
3. Me avise quando terminar: o vídeo aparece em Compartilhar › Vídeos para baixar.
Regras: só números da página, com fonte; sem nomes de pessoas; nada gerado por IA na imagem (tudo é desenhado pela página).`;
}
