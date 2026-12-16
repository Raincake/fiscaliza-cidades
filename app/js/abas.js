// abas.js — o que aparece na tela, tudo pelo endereço (#…).
//   Cidade    → sem # ou #cidade: um cartão por tema
//   Tema      → #tema-orcamento, #tema-saneamento… (temas.js monta as páginas a partir de temas.json)
//               cada tema tem as mesmas 5 abas: Resumo, Fatos (-fatos), O que falta (-falta), Pedir (-pedir) e Comparar (-comparar)
//   Limpeza urbana tem as 5 e mais as próprias, depois do traço; os endereços antigos continuam valendo:
//   História  → #parte-1 … #parte-4 (uma parte por vez; sem a barra de assuntos)
//   Em resumo → #resumo (aba Início)
//   Explorar  → #dinheiro, #domino, #falhas, #pedido, #fatos, #taxa, #empresas e qualquer âncora dentro delas
//   Mapa      → #mapa-alagamentos · Compartilhar → #compartilhar-videos (abre em Vídeos; Imagens em #compartilhar) · Comparar → #comparar
//   Projeto   → #replicar (código aberto: faça na sua cidade)
// Voltar do navegador volta de aba. Painéis (#sobre, #fontes, #ajuda) abrem por cima e não mudam a aba.
const PAINEIS = /^(sobre|fontes|ajuda)(\/|$)/;
const APELIDOS = { abertura: 'parte-1', inicio: 'resumo', historia: 'parte-1', temas: 'cidade', limpeza: 'dinheiro' };
let ultimo = null;

export function iniciarAbas() {
  const abas = [...document.querySelectorAll('.abas [role=tab]')];
  const paineis = [...document.querySelectorAll('[data-aba]')];
  const partes = [...document.querySelectorAll('.parte')];
  const nav = document.getElementById('navegacao');

  function mostrar(nome, parteId) {
    for (const p of paineis) p.hidden = p.dataset.aba !== nome;
    for (const a of abas) {
      const ativa = a.getAttribute('aria-controls') === `aba-${nome}`;
      a.setAttribute('aria-selected', String(ativa));
      a.tabIndex = ativa ? 0 : -1;
      if (ativa) a.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (nome === 'historia') for (const p of partes) p.hidden = p.id !== (parteId || 'parte-1');
    const MODOS = { historia: 'historia', inicio: 'resumo', mapas: 'mapas', compartilhar: 'compartilhar', videos: 'compartilhar', comparar: 'comparar', replicar: 'projeto', cidade: 'cidade' };
    const modo = nome.startsWith('tema-') ? 'tema' : MODOS[nome] || 'explorar';
    const grupo = modo === 'compartilhar' ? modo : ['explorar', 'resumo', 'mapas', 'historia', 'comparar'].includes(modo) ? 'limpeza' : modo === 'tema' ? nome.replace(/-(fatos|falta|pedir|comparar)$/, '') : null;
    const tema = modo === 'tema' ? grupo.slice(5) : grupo === 'limpeza' ? 'limpeza' : null;
    document.querySelectorAll('.abas[data-grupo]').forEach((n) => { n.hidden = n.dataset.grupo !== grupo; });
    document.dispatchEvent(new CustomEvent('fc:aba', { detail: { nome, modo, tema } }));
    document.querySelectorAll('[data-modo]').forEach((b) => {
      if (b.dataset.modo === modo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    nav.hidden = !grupo;
    document.documentElement.dataset.modo = modo;
    window.ScrollTrigger?.refresh();
  }

  function aplicar() {
    let h = decodeURIComponent(location.hash.slice(1));
    if (PAINEIS.test(h)) { if (!ultimo) mostrar('cidade'); return; } // painel por cima: a aba fica como está
    h = APELIDOS[h] || h;
    const alvo = h ? document.getElementById(h) : null;
    const painel = alvo?.closest('[data-aba]');
    const nome = painel ? painel.dataset.aba : 'cidade';
    const parteId = alvo?.classList.contains('parte') ? alvo.id : null;
    const mesmo = ultimo === h; // voltando de um painel: não mexe na rolagem
    for (let d = alvo?.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; // dentro de uma dobra
    if (alvo?.matches('.pedido, .lacuna, .cartao')) { alvo.hidden = false; alvo.parentElement.classList.remove('curta'); } // escondido por filtro ou lista curta
    mostrar(nome, parteId);
    ultimo = h;
    if (mesmo) return;
    const primeiro = painel && (painel.querySelector('.secao') === alvo || parteId);
    if (!alvo || primeiro) scrollTo({ top: 0 });
    else alvo.scrollIntoView({ block: 'start' });
    if (alvo && alvo.matches('[tabindex]')) alvo.focus({ preventScroll: true });
  }

  // Setas do teclado entre as abas.
  document.querySelectorAll('.abas').forEach((lista) => lista.addEventListener('keydown', (e) => {
    const abas = [...lista.querySelectorAll('[role=tab]')];
    const i = abas.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === 'ArrowRight') j = (i + 1) % abas.length;
    if (e.key === 'ArrowLeft') j = (i - 1 + abas.length) % abas.length;
    if (e.key === 'Home') j = 0;
    if (e.key === 'End') j = abas.length - 1;
    if (j !== null) { e.preventDefault(); abas[j].focus(); abas[j].click(); }
  }));
  // Setas também passam as partes da história.
  document.addEventListener('keydown', (e) => {
    if (document.documentElement.dataset.modo !== 'historia' || e.target.closest('input, textarea, select, [role=tablist]')) return;
    if (!document.getElementById('painel').hidden) return;
    const atual = partes.findIndex((p) => !p.hidden);
    if (e.key === 'ArrowRight' && atual < partes.length - 1) location.hash = partes[atual + 1].id;
    if (e.key === 'ArrowLeft' && atual > 0) location.hash = partes[atual - 1].id;
  });

  addEventListener('hashchange', aplicar);
  aplicar();
  // Altura da barra de assuntos fixa, para a rolagem até uma âncora não ficar escondida embaixo dela.
  const medir = () => document.documentElement.style.setProperty('--nav-h', (nav.hidden ? 0 : nav.offsetHeight) + 'px');
  new ResizeObserver(medir).observe(nav);
  medir();
}
