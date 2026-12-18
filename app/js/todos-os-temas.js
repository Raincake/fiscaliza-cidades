// todos-os-temas.js — as abas de "Todos os temas" (#cidade): Resumo, Fatos, O que falta, Pedir e Comparar, somando todos os temas abertos.
// Cada tema traz as próprias peças (abasTema › soma); a Limpeza urbana tem arquivos só dela e entra por aqui.
import { el, link } from './util.js';
import { seloComAviso } from './selo.js';
import { dobra } from './hero.js';
import { secoesFalta, contaMotivos, botaoCopiar } from './partes-tema.js';
import { falhasComoLacunas, provaDa } from './secoes.js';


const n = (q, um, varios) => `${q} ${q === 1 ? um : varios}`;

/** A Limpeza urbana no mesmo formato dos outros temas. */
export function somaLimpeza(ctx) {
  const pedidos = ctx.pedidos.filter((p) => /^P\d/.test(p.id)), lacunas = falhasComoLacunas(ctx);
  return {
    fatos: ctx.fatos.length, perguntas: pedidos.length, lacunas,
    verFatos: () => el('ul', { class: 'lista-fatos' }, ctx.fatos.map((f) => el('li', {}, el('h5', {}, f.titulo), el('p', {}, f.texto),
      el('div', { class: 'linha-fonte linha-fonte--varias' }, f.fontes.map((x, i) => el('span', {}, i ? null : seloComAviso(f.forca, null, { compacto: true, estilo: 'segmentos', fonte: x }), link(x.url, x.titulo + ' ↗'))))))),
    verFalta: () => secoesFalta(lacunas.map((l) => ({ ...l, id: null, prova: provaDa(l) })), (l) => (l.pedido ? el('a', { class: 'botao botao--pequeno', href: `#pedido-${l.pedido}` }, 'Ver o pedido →') : null)),
    verPerguntas: () => el('ul', { class: 'lista-fatos' }, pedidos.map((p) => el('li', {}, el('h5', {}, p.titulo), el('p', { class: 'suave' }, `Para: ${p.orgao}.`), el('div', { class: 'acoes', style: 'margin:0' }, botaoCopiar(p.texto, 'Copiar pedido'), el('a', { class: 'botao botao--pequeno', href: `#pedido-${p.id}` }, 'Ler o texto →'))))),
  };
}

/** `somas`: [[tema, soma]] na ordem dos cartões da entrada. */
export function abasCidade(ctx, somas) {
  const nome = ctx.config.nome_exibicao;
  const pagina = (parte, rotulo, titulo, intro, conta, ver, um, varios) => {
    const com = somas.filter(([, s]) => conta(s)), sem = somas.filter(([, s]) => !conta(s)), total = com.reduce((s, [, x]) => s + conta(x), 0);
    const suf = { '-fatos': 'fatos', '-falta': 'falta', '-pedir': 'pedir' }[parte], aLimpeza = { '-fatos': '#fatos', '-falta': '#falhas', '-pedir': '#pedido' }[parte];
    return [el('header', { class: 'cabeca' }, el('p', { class: 'kicker' }, `Todos os temas / ${rotulo}`), el('h2', { id: `t-cidade${parte}` }, titulo(total)), el('p', {}, intro)),
      com.length ? el('div', { class: 'soma' }, com.map(([t, s]) => { const d = dobra(t.nome, n(conta(s), um, varios), el('div', {})), corpo = d.querySelector?.('.dobra__corpo');
        // O conteúdo só é montado ao abrir: são muitos temas.
        const encher = () => { if (!corpo || corpo.dataset.cheio) return; corpo.dataset.cheio = '1'; corpo.replaceChildren(ver(s), el('p', { style: 'margin:18px 0 0' }, el('a', { href: t.id === 'limpeza' ? aLimpeza : `#tema-${t.id}-${suf}` }, `Abrir em ${t.nome} →`))); };
        d.addEventListener('toggle', () => d.open && encher());
        return d; })) : el('p', { class: 'cartao cartao--ambar' }, 'Nenhum tema desta cidade foi pesquisado ainda.'),
      com.length && sem.length ? el('p', { class: 'suave nota' }, `Ainda sem nada escrito: ${sem.map(([t]) => t.nome).join(', ')}.`) : null].filter(Boolean);
  };
  const motivos = contaMotivos(somas.flatMap(([, s]) => s.lacunas)).map(([m, q]) => `${m.toLowerCase()}, ${q}`).join('; ');
  const PARTES = [
    ['', 'Resumo', null],
    ['-fatos', 'Fatos', () => pagina('-fatos', 'fatos', (q) => (q ? `${n(q, 'fato', 'fatos')} sobre ${nome}, com a fonte.` : 'Ainda sem fatos escritos.'), 'Nada aqui é acusação. Abra um tema para ler.', (s) => s.fatos, (s) => s.verFatos(), 'fato', 'fatos')],
    ['-falta', 'O que falta', () => pagina('-falta', 'o que falta', () => `O que falta em ${nome}`, motivos ? `Somando os temas: ${motivos}.` : 'Nenhuma lacuna registrada ainda.', (s) => s.lacunas.length, (s) => s.verFalta(), 'item', 'itens')],
    ['-pedir', 'Pedir', () => pagina('-pedir', 'pedir', (q) => (q ? `${n(q, 'pergunta pronta', 'perguntas prontas')} para enviar.` : 'Ainda sem perguntas escritas.'), 'Copie e envie pelo canal oficial do órgão indicado. Nenhuma foi enviada por esta ferramenta.', (s) => s.perguntas, (s) => s.verPerguntas(), 'pergunta', 'perguntas')],
  ];
  const aba = (id, href, rot, controla) => el('a', { role: 'tab', id, href, 'aria-controls': controla }, rot);
  return {
    nav: el('nav', { class: 'abas', role: 'tablist', 'aria-label': 'Todos os temas', 'data-grupo': 'cidade', hidden: true }, PARTES.map(([s, rot]) => aba(`tab-cidade${s}`, `#cidade${s}`, rot, `aba-cidade${s}`)), aba('tab-cidade-comparar', '#comparar', 'Comparar', 'aba-comparar')),
    paineis: PARTES.filter(([, , fn]) => fn).map(([s, , fn]) => el('div', { class: 'aba', id: `aba-cidade${s}`, dataset: { aba: `cidade${s}` }, role: 'tabpanel', 'aria-labelledby': `tab-cidade${s}`, hidden: true }, el('section', { class: 'secao', id: `cidade${s}`, 'aria-labelledby': `t-cidade${s}` }, fn()))),
  };
}

