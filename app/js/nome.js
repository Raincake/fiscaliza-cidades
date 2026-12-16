// nome.js — o nome "Fiscaliza Cidades · {CIDADE}" desenhado em <canvas>, não como texto do DOM.
//
// LIMITE (importante): isto NÃO é segurança. Qualquer pessoa pode editar o HTML, o JS ou o
// config.json e publicar outra coisa. É só um SINAL de que a página foi mexida: se a assinatura
// (SHA-256 de nome_exibicao + "|fiscaliza-cidade") não bater, ou se alguém trocar o aria-label do
// canvas no DOM, o nome passa a ser desenhado com outra fonte (IBM Plex Mono em vez de
// Geist). Quem conhece a página percebe a troca. Só a skill principal muda nome_exibicao.

const SUFIXO = '|fiscaliza-cidade';
const canvases = new Set();
let estado = { nome: '', integro: true };

export async function sha256(texto) {
  if (!crypto?.subtle) return null; // fora de contexto seguro não dá para conferir
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function cor(nome) {
  return getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
}

function desenhar(cv) {
  const texto = `Fiscaliza Cidades · ${estado.nome}`;
  // Íntegro: "Fiscaliza Cidades" em Geist. Mexido: tudo em IBM Plex Mono (quem conhece percebe).
  const fonte = estado.integro ? 'Geist' : 'IBM Plex Mono';
  const alto = Number(cv.dataset.alto || 42);
  const dpr = Math.max(1, Math.ceil(devicePixelRatio || 1));
  const g = cv.getContext('2d');
  const px1 = Math.round(alto * 0.5), px2 = Math.max(9, Math.round(alto * 0.24));
  const f1 = `600 ${px1}px "${fonte}", system-ui, sans-serif`;
  const f2 = `400 ${px2}px "IBM Plex Mono", monospace`;
  const cidade = estado.nome.toUpperCase();
  g.font = f1; const l1 = g.measureText('Fiscaliza Cidades').width;
  // data-so-nome: a cidade já aparece no seletor ao lado; o canvas desenha só o nome (o aria-label segue completo).
  const soNome = 'soNome' in cv.dataset;
  g.font = f2; const l2 = soNome ? 0 : g.measureText(cidade).width + cidade.length * 0.6;
  const larg = Math.ceil(Math.max(l1, l2)) + 4;
  cv.width = larg * dpr; cv.height = alto * dpr;
  cv.style.width = larg + 'px'; cv.style.height = alto + 'px';
  g.scale(dpr, dpr);
  g.textBaseline = 'alphabetic';
  g.fillStyle = cor('--texto');
  g.font = f1; g.fillText('Fiscaliza Cidades', 1, Math.round(alto * (soNome ? 0.67 : 0.52)));
  if (soNome) return vigiar(cv, texto);
  g.fillStyle = cor('--texto-2');
  g.font = f2;
  if ('letterSpacing' in g) g.letterSpacing = '0.6px';
  g.fillText(cidade, 1, alto - 3);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  vigiar(cv, texto);
}

function vigiar(cv, texto) {
  cv.__fc_obs?.disconnect();
  if (cv.getAttribute('aria-label') !== texto) cv.setAttribute('aria-label', texto);
  const obs = new MutationObserver(() => {
    if (cv.getAttribute('aria-label') !== texto && estado.integro) {
      estado.integro = false; // mexeram no DOM: troca a fonte em todos os nomes
      canvases.forEach(desenhar);
    }
  });
  obs.observe(cv, { attributes: true, attributeFilter: ['aria-label', 'role'] });
  cv.__fc_obs = obs;
}

/** Inicia a marca. `config` vem de cidades/<cidade>/config.json. */
export async function iniciarNome(config, ...cvs) {
  estado.nome = config.nome_exibicao;
  const h = await sha256(config.nome_exibicao + SUFIXO);
  estado.integro = h === null ? true : h === config.assinatura;
  try { await Promise.all([document.fonts.load('600 21px "Geist"'), document.fonts.load('400 10px "IBM Plex Mono"')]); } catch { /* sem fonte web */ }
  cvs.filter(Boolean).forEach((cv) => { canvases.add(cv); cv.setAttribute('role', 'img'); desenhar(cv); });
  return estado.integro;
}

export function adicionarNome(cv) {
  canvases.add(cv); cv.setAttribute('role', 'img'); desenhar(cv);
}

export function redesenharNomes() { canvases.forEach(desenhar); }
