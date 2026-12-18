// secoes-novas.js — Mapas (alagamentos), Compartilhar, Comparar cidades (em breve) e Faça na sua cidade.
import { el, link, data } from './util.js';
import { passos, passo } from './passos.js';
import { tagPedido, temPedido } from './tags.js';
import { tabelaAlt, barras } from './graficos.js';
import { hero, semDados, dobra } from './hero.js';
import { SKILLS } from './skills-lista.js';
import { partes } from './temas.js';
import * as C from './calculo.js';
import { selo } from './selo.js';
import * as P from './compartilhar.js';

const cabeca = (id, kicker, titulo, intro) => el('header', { class: 'cabeca' }, el('p', { class: 'kicker' }, kicker), el('h2', { id }, titulo), intro ? el('p', {}, intro) : null);
const cor = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const num = (v, casas = 1) => (v === null || v === undefined ? '—' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: casas })} mm`);

// ---------------- Mapas › Alagamentos ----------------
function carregarLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((ok, erro) => {
    const css = el('link', { rel: 'stylesheet', href: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css' });
    const js = el('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js' });
    js.onload = () => ok(window.L); js.onerror = erro;
    document.head.append(css, js);
  });
}

/** Há algum ponto com coordenada? Sem dado de lugar, a aba Mapa não aparece. */
export const temMapa = (ctx) => { const c = ctx.mapa?.camadas; return !!c && [c.drenagem, c.pluviometros, c.ocorrencias, c.lixo_por_local].some((x) => x?.itens?.some((p) => p.lat)); };
export function mapa(ctx) {
  const m = ctx.mapa;
  if (!m) return el('div', {}, cabeca('t-mapa', 'Mapas / alagamentos', 'O mapa desta cidade ainda não foi montado.', 'Ele mostra drenagem e chuva com dado aberto, quando o tema é pesquisado.'));
  const { drenagem, pluviometros, ocorrencias, lixo_por_local: lixo, risco_oficial: risco } = m.camadas;
  const comCoord = pluviometros.itens.filter((p) => p.lat);
  const caixa = el('div', { class: 'mapa', role: 'region', 'aria-label': `Mapa de ${ctx.config.nome_exibicao} com ${drenagem.itens.length} pontos de drenagem e ${comCoord.length} pluviômetro com localização. A tabela abaixo traz os mesmos dados em texto.` });
  const ligadas = { drenagem: true, pluviometros: true };
  let mapaL = null, grupos = {};

  function estilo() {
    return { drenagem: cor('--texto-2'), bueiro: cor('--n3'), chuva: cor('--n2') };
  }
  function montarCamadas(L) {
    const c = estilo();
    Object.values(grupos).forEach((g) => g.remove());
    grupos = {
      drenagem: L.layerGroup(drenagem.itens.map((d) => L.circleMarker([d.lat, d.lon], { radius: d.tipo === 'bueiro' ? 6 : 4, color: d.tipo === 'bueiro' ? c.bueiro : c.drenagem, weight: 2, fillOpacity: 0.85 })
        .bindPopup(`<strong>${d.tipo === 'bueiro' ? 'Bueiro (passagem sob a via)' : 'Vala de drenagem'}</strong><br>OpenStreetMap · <a href="${d.osm}" target="_blank" rel="noopener">ver no mapa ↗</a>`))),
      pluviometros: L.layerGroup(comCoord.map((p) => L.circleMarker([p.lat, p.lon], { radius: 8 + Math.min(18, (p.acc72 || 0) / 2), color: c.chuva, weight: 2, fillOpacity: 0.35 })
        .bindPopup(`<strong>Pluviômetro ${p.nome}</strong><br>24 h: ${num(p.acc24)} · 72 h: ${num(p.acc72)}<br>Leitura de ${p.leitura}<br><a href="${pluviometros.fonte.url}" target="_blank" rel="noopener">CEMADEN ↗</a>`))),
    };
    for (const [k, g] of Object.entries(grupos)) if (ligadas[k]) g.addTo(mapaL);
  }
  let enquadrado = false;
  const pontosMapa = () => [...drenagem.itens, ...comCoord].map((p) => [p.lat, p.lon]);
  function enquadrar() {
    // Só enquadra quando a caixa já tem tamanho (aba visível); senão o mapa abre no zoom máximo.
    if (!mapaL || !caixa.clientWidth || !caixa.clientHeight) return false;
    mapaL.invalidateSize();
    if (!enquadrado) { mapaL.fitBounds(pontosMapa(), { padding: [24, 24], maxZoom: 14 }); enquadrado = true; }
    return true;
  }
  async function iniciar() {
    if (!caixa.clientWidth) { setTimeout(iniciar, 120); return; }
    if (mapaL) { enquadrar(); return; }
    if (!pontosMapa().length) { caixa.replaceChildren(el('p', { class: 'suave', style: 'padding:16px' }, 'Nenhum ponto de drenagem ou de chuva foi coletado ainda para esta cidade.')); return; }
    try {
      const L = await carregarLeaflet();
      mapaL = L.map(caixa, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, className: 'mapa__fundo', referrerPolicy: 'strict-origin-when-cross-origin', /* o OSM exige saber o site de origem; o servidor manda same-origin */ attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · CEMADEN' }).addTo(mapaL);
      mapaL.setView(pontosMapa()[0], 12);
      enquadrar();
      montarCamadas(L);
    } catch {
      caixa.replaceChildren(el('p', { class: 'suave', style: 'padding:16px' }, 'O mapa não carregou (sem internet?). Os mesmos dados estão na tabela abaixo.'));
    }
  }
  document.addEventListener('fc:aba', (e) => { if (e.detail.nome === 'mapas') setTimeout(iniciar, 0); });
  document.addEventListener('fc:tema', () => { if (mapaL && window.L) montarCamadas(window.L); });

  const chave = (id, rotulo, n, corVar) => {
    const inp = el('input', { type: 'checkbox', checked: true });
    inp.addEventListener('change', () => { ligadas[id] = inp.checked; if (grupos[id] && mapaL) inp.checked ? grupos[id].addTo(mapaL) : grupos[id].remove(); });
    return el('label', { class: 'interruptor' }, inp, el('span', { class: 'interruptor__trilho', 'aria-hidden': 'true' }), el('i', { class: 'mapa__ponto', style: `background:var(${corVar})`, 'aria-hidden': 'true' }), `${rotulo} (${n})`);
  };
  const vazia = (c) => el('li', { class: 'cartao cartao--ambar' },
    el('div', { style: 'display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center' }, el('strong', { style: 'font-weight:500' }, c.titulo), el('span', { class: 'tarja' }, el('span', {}, 'Camada vazia'))),
    el('p', { class: 'suave', style: 'font-size:14px' }, c.falta, temPedido(ctx, c.pedido) ? [' Para preencher: ', tagPedido(c.pedido)] : null));

  return el('div', {},
    cabeca('t-mapa', 'Mapas / alagamentos', 'Onde a chuva cai. Por onde a água deveria sair.', 'O mapa junta o que existe em dados abertos. O que ainda não tem documento aparece como camada vazia.'),
    el('div', { class: 'grade grade--3', style: 'margin-bottom:16px' },
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, 'Drenagem mapeada'), el('p', { class: 'numero numero--grande' }, String(drenagem.itens.length)), el('p', { class: 'suave' }, 'trechos no OpenStreetMap, feito por voluntários')),
      el('div', { class: 'cartao' }, el('p', { class: 'tema' }, 'Pluviômetros'), el('p', { class: 'numero numero--grande' }, String(pluviometros.itens.length)), el('p', { class: 'suave' }, 'estações do CEMADEN na cidade')),
      el('div', { class: 'cartao cartao--ambar' }, el('p', { class: 'tema' }, 'Alagamentos no mapa'), el('p', { class: 'numero numero--grande numero--ambar' }, '0'), el('p', { class: 'suave' }, 'pontos ou ocorrências com documento'))),
    el('div', { class: 'filtros', role: 'group', 'aria-label': 'Camadas do mapa' },
      chave('drenagem', 'Drenagem', drenagem.itens.length, '--texto-2'),
      chave('pluviometros', 'Chuva (pluviômetro com localização)', comCoord.length, '--n2')),
    caixa,
    el('p', { class: 'linha-fonte', style: 'margin-top:8px' }, 'Fontes: ', link(drenagem.fonte.url, drenagem.fonte.titulo), ` (consulta de ${data(drenagem.fonte.consultado_em)})`, ' · ', link(pluviometros.fonte.url, pluviometros.fonte.titulo), ` (cópia de ${data(pluviometros.fonte.consultado_em)})`, el('span', { class: 'pilula' }, 'Medido')),
    el('p', { class: 'suave', style: 'font-size:14px' }, `Só ${comCoord.length} dos ${pluviometros.itens.length} pluviômetros tem a localização copiada até agora; os outros aparecem na tabela. O endereço do CEMADEN mostra só as últimas horas e não guarda histórico.`),
    tabelaAlt('chuva nos pluviômetros', ['Estação', '24 h', '72 h', 'Leitura'], pluviometros.itens.map((p) => [p.nome, num(p.acc24), num(p.acc72), p.leitura])),
    el('h3', { class: 'subtitulo' }, 'Camadas que faltam'),
    el('ul', { class: 'grade grade--3', style: 'list-style:none;padding:0' }, [ocorrencias, lixo, risco].map(vazia)),
    el('p', { class: 'suave', style: 'font-size:14px;margin-top:16px' }, 'O cruzamento entre lixo e alagamento só aparece quando houver dado dos dois lados, no mesmo lugar. Até lá, a página mostra o que falta em vez de inventar uma relação.'));
}

// ---------------- Compartilhar ----------------
export function compartilhar(ctx) {
  const lista = P.itens(ctx);
  if (!lista.length) return semDados('t-compartilhar', 'Compartilhar', 'As imagens nascem dos números e fatos desta cidade. Elas aparecem aqui quando houver dados com fonte.');
  let item = lista[0], formato = 'quadrado';
  const cv = el('canvas', { class: 'partilha__imagem', role: 'img', 'aria-label': 'Prévia da imagem' });
  const titulo = el('p', { class: 'suave', style: 'font-size:14px;margin:0' });
  const redesenhar = async () => { await P.desenhar(cv, item, formato, ctx); cv.setAttribute('aria-label', `Prévia da imagem: ${item.numero} ${item.titulo}`); titulo.textContent = `${item.numero} · ${item.titulo}`; marcar(); };
  const formatos = [['quadrado', 'Quadrado 1:1'], ['story', 'Story 9:16']].map(([f, t]) => el('button', { type: 'button', class: 'botao botao--pequeno', 'aria-pressed': String(f === formato), onclick: () => { formato = f; formatos.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === f))); redesenhar(); }, dataset: { f } }, t));
  const opcoes = el('ul', { class: 'lista-clicavel partilha__lista' }, lista.map((it) => el('li', {}, el('a', { href: '#compartilhar', dataset: { id: it.id }, onclick: (e) => { e.preventDefault(); item = it; redesenhar(); cv.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } },
    el('span', { class: 'n' }, it.id.length <= 3 ? it.id : '★'),
    el('span', {}, el('span', { class: 'titulo' }, it.numero), el('span', { class: 'sub' }, it.titulo)),
    el('span', { class: 'seta' }, '→')))));
  function marcar() { opcoes.querySelectorAll('a').forEach((a) => (a.dataset.id === item.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); }
  P.aoEscolher((it) => { const achado = lista.find((x) => x.id === it.id); if (achado) { item = achado; redesenhar(); } });
  queueMicrotask(redesenhar);
  return el('div', {},
    cabeca('t-compartilhar', 'Compartilhar / com a fonte junto', 'Leve o número. Leve a fonte também.', 'Escolha um fato, veja a imagem e compartilhe. A imagem é desenhada pela página, com o nível de confiança e a fonte; o texto copiado leva os links.'),
    el('div', { class: 'partilha' },
      el('div', { class: 'partilha__previa' }, cv, titulo),
      el('div', { class: 'partilha__controles' },
        el('p', { class: 'tema' }, 'Formato'),
        el('div', { class: 'filtros', style: 'margin:0' }, formatos),
        el('div', { class: 'acoes', style: 'margin-top:8px' },
          el('button', { type: 'button', class: 'botao botao--primario', onclick: () => P.enviar(cv, item, ctx) }, 'Compartilhar imagem'),
          el('button', { type: 'button', class: 'botao', onclick: () => P.enviar(cv, item, ctx, true) }, 'Baixar imagem'),
          el('button', { type: 'button', class: 'botao', onclick: () => copiar(P.textoDoItem(item, ctx)) }, 'Copiar texto + fontes')),
        el('div', { class: 'cartao', style: 'background:var(--fundo);margin-top:8px' },
          el('p', { class: 'tema' }, 'Antes de postar'),
          el('ul', { class: 'suave', style: 'margin:0;padding-left:18px;font-size:14px;display:grid;gap:4px' },
            el('li', {}, 'Use o fato com a fonte, a data e o contexto.'),
            el('li', {}, 'Não inclua nomes de pessoas.'),
            el('li', {}, 'Um registro não é condenação. Uma estimativa não é gasto.'))))),
    el('h3', { class: 'subtitulo' }, 'Tudo o que dá para compartilhar'),
    opcoes);
}

// ---------------- Comparar cidades (até 2 vizinhas) ----------------
const brl = (v) => (v === null || v === undefined ? null : v >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : v >= 1e3 ? `R$ ${Math.round(v / 1e3).toLocaleString('pt-BR')} mil` : `R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`);

export function comparar(ctx) {
  const cmp = ctx.comparacao;
  const nome = ctx.config.nome_exibicao;
  if (!cmp) return el('div', {}, cabeca('t-comparar', 'Comparar cidades', 'Ainda sem cidade para comparar.', `Esta página pode comparar ${nome} com até 2 vizinhas. Elas aparecem aqui quando forem escolhidas e os dados delas, coletados.`));
  const cidades = cmp.cidades;
  // Título de cada coluna da tabela: fica preso no topo durante a rolagem.
  const coluna = (c, i) => el('div', { class: 'cmp__cidade', style: `--cid:var(--cid-${i + 1})` },
    el('p', { class: 'cmp__nome' }, c.nome, i === 0 ? el('span', { class: 'pilula' }, 'principal') : null),
    el('p', { class: 'cmp__hab' }, `${c.populacao.toLocaleString('pt-BR')} `, el('span', { class: 'cmp__hab-longo' }, 'habitantes'), el('abbr', { title: 'habitantes' }, 'hab.')));
  // Linhas: valores pagos e contas por habitante, cada célula com barra proporcional ao maior da linha.
  // Conta que cada cidade registra num lugar diferente: os valores aparecem, mas sem "acima" nem "abaixo".
  const avisos = cmp.avisos || {};
  const linhas = [
    ...cmp.indicadores.map((ind) => ({ rotulo: ind.rotulo, aviso: avisos[ind.id], vals: cidades.map((c) => c.valores[ind.id].valor), fmt: brl })),
    { rotulo: 'Despesa total por habitante', vals: cidades.map((c) => c.derivados.total_por_habitante), fmt: (v) => (v == null ? null : `R$ ${v.toLocaleString('pt-BR')}`) },
    !avisos.servicos_urbanos && { rotulo: 'Serviços urbanos por habitante', vals: cidades.map((c) => c.derivados.servicos_urbanos_por_habitante), fmt: (v) => (v == null ? null : `R$ ${v.toLocaleString('pt-BR')}`) },
  ].filter(Boolean);
  const base = cidades[0].nome;
  const inds = cmp.indicadores.filter((i) => !avisos[i.id] && cidades.some((c) => c.valores[i.id].valor != null));
  let qual = inds[0].id;
  const doInd = () => cidades.map((c, i) => ({ nome: c.nome, v: c.valores[qual].valor, aqui: i === 0, hab: c.populacao }));
  const topo = hero({
    id: 't-comparar', kicker: 'Comparar cidades',
    frase: () => ['Quanto cada prefeitura pagou em ', { rotulo: 'Conta', itens: inds.map((i) => [i.id, i.id === 'total' ? 'todas as contas' : i.rotulo.replace(/ \(.*\)/, '').toLowerCase().replace('defesa civil', 'Defesa Civil')]), valor: qual, ao: (v) => { qual = v; } }, ` em ${cmp.ano}?`],
    dados: () => { const l = doInd(), eu = l[0], o = l.slice(1).filter((c) => c.v != null); return { ...(eu.v == null ? { numero: 'Não lançado', ambar: true } : partes(eu.v)), texto: `${eu.v == null ? `O relatório de ${nome} não traz esta conta.` : `em ${nome}${qual === 'total' ? ', sem os repasses entre órgãos da própria prefeitura' : ''}. Dá R$ ${Math.round(eu.v / eu.hab).toLocaleString('pt-BR')} por morador.`}${o.length ? ` ${o.map((c) => `Em ${c.nome}, R$ ${Math.round(c.v / c.hab).toLocaleString('pt-BR')}`).join('. ')}.` : ''}`, forca: 4, fonte: { titulo: cidades[0].fonte.titulo.replace(/ · /g, ', '), url: cidades[0].fonte.url }, acao: ['Ver todas as contas ↓', '#detalhe-comparar'] }; },
    grafico: (alvo) => { const l = doInd(), max = Math.max(...l.map((c) => c.v || 0)); alvo.replaceChildren(barras(l.map((c) => ({ nome: c.nome, aqui: c.aqui, txt: c.v == null ? 'não lançado' : C.brlCurto(c.v), pct: ((c.v || 0) / max) * 100 })))); },
  });
  const pct = (v, b) => (v == null || b == null || !b ? null : Math.round((v / b) * 100));
  // Acima da principal = vermelho ▲ (gasta mais); abaixo = verde ▼ (gasta menos). A cor indica tamanho, não se é bom ou ruim.
  const diferenca = (p) => {
    if (p == null) return el('span', { class: 'suave' }, 'sem base para comparar');
    if (p === 100) return el('span', { class: 'cmp__dif' }, `${p}% de ${base} · igual`);
    const acima = p > 100;
    return el('span', { class: 'cmp__dif ' + (acima ? 'cmp__dif--acima' : 'cmp__dif--abaixo') },
      el('b', {}, `${acima ? '▲' : '▼'} ${Math.abs(p - 100).toLocaleString('pt-BR')}% ${acima ? 'acima' : 'abaixo'}`),
      el('em', {}, acima ? `gasta mais que ${base}` : `gasta menos que ${base}`),
      el('span', { class: 'suave' }, `(${p.toLocaleString('pt-BR')}% de ${base})`));
  };
  const linha = (l) => {
    const max = Math.max(...l.vals.filter((v) => v != null), 1);
    return el('li', { class: 'cmp__linha' },
      el('p', { class: 'cmp__rotulo' }, l.rotulo, l.nota || l.aviso ? el('small', { class: l.aviso ? 'cmp__aviso' : 'suave', style: 'display:block' }, l.aviso || l.nota) : null),
      el('div', { class: 'cmp__celulas' }, l.vals.map((v, i) => {
        const p = pct(v, l.vals[0]);
        return el('div', { class: 'cmp__celula', style: `--cid:var(--cid-${i + 1})` },
          el('span', { class: 'visualmente-oculto' }, cidades[i].nome + ': '),
          v == null ? el('span', { class: 'suave', style: 'font-size:13px' }, 'não lançado nesta conta') : el('strong', {}, l.fmt(v)),
          el('i', { class: 'cmp__barra' + (v != null && v === max ? ' cmp__barra--cheia' : ''), style: `width:${v == null ? 0 : Math.max(4, (v / max) * 100).toFixed(1)}%`, 'aria-hidden': 'true' }),
          el('small', { class: 'cmp__pct' }, i === 0 ? (v == null || l.aviso ? '' : 'base de comparação (100%)') : l.aviso ? null : diferenca(p)));
      })));
  };
  // Resumo em %: cada vizinha em relação à cidade principal (100% = igual à principal).
  const resumoPct = el('div', { class: 'cmp__resumo' }, cidades.slice(1).map((c, j) => el('div', { class: 'cartao', style: `--cid:var(--cid-${j + 2})` },
    el('p', { class: 'tema', style: 'color:var(--cid)' }, `${c.nome} em relação a ${base}`),
    el('ul', { class: 'cmp__pcts' }, linhas.filter((l) => !l.aviso).map((l) => {
      const p = pct(l.vals[j + 1], l.vals[0]);
      return el('li', {},
        el('span', {}, l.rotulo),
        el('strong', { class: p == null || p === 100 ? '' : p > 100 ? 'cmp__dif--acima' : 'cmp__dif--abaixo' }, p == null ? '—' : p === 100 ? 'igual' : `${p > 100 ? '▲' : '▼'} ${Math.abs(p - 100).toLocaleString('pt-BR')}% ${p > 100 ? 'acima' : 'abaixo'}`),
        el('i', { class: 'cmp__escala', 'aria-hidden': 'true' }, el('b', { class: p > 100 ? 'acima' : 'abaixo', style: `width:${p == null ? 0 : Math.min(100, p / 2).toFixed(1)}%` })));
    })),
    el('p', { class: 'suave', style: 'font-size:12px;margin:0' }, `A linha no meio marca o mesmo valor de ${base}. Barra cheia: o dobro ou mais.`))));

  return el('div', {},
    topo,
    cabeca('t-comparar-tudo', 'Para quem quer ir mais fundo', `${nome} ao lado de ${cidades.slice(1).map((c) => c.nome).join(' e ')}.`, `Os mesmos números, da mesma fonte e do mesmo ano (${cmp.ano}), para ${cidades.length === 2 ? 'as duas' : 'as três'} cidades. A comparação ajuda a fazer perguntas; não prova nada sozinha.`),
    el('div', { class: 'cmp__mais', id: 'detalhe-comparar' },
      el('div', {}, el('h3', {}, cidades.length < 3 ? 'Quer ver outra cidade aqui?' : 'Quer comparar a sua cidade?'),
        el('p', { class: 'suave' }, cidades.length < 3 ? 'Dá para comparar com até 2 vizinhas. Peça à IA que monta esta página.' : 'Esta página já compara o máximo, que são 3 cidades. Com a ajuda da sua IA, monte a da sua e escolha até 2 vizinhas.')),
      el('a', { class: 'botao botao--primario', href: '#replicar' }, cidades.length < 3 ? '+ Comparar mais cidades' : '+ Comparar outras cidades')),
    el('div', { class: 'linha-fonte', style: 'margin:4px 0 16px' }, selo(4, null, { compacto: true, estilo: 'segmentos', fonte: { titulo: cidades[0].fonte.titulo.replace(/ · [^·]+$/, ''), url: cidades[0].fonte.url } }), 'Fontes: ', cidades.flatMap((c, i) => [i ? ' · ' : '', link(c.fonte.url, c.nome + ' ↗')])),
    el('p', { class: 'cmp__legenda' }, el('span', { class: 'cmp__dif--acima' }, '▲ vermelho: gasta mais que ', base), el('span', { class: 'cmp__dif--abaixo' }, '▼ verde: gasta menos que ', base), el('span', { class: 'suave' }, 'A cor mostra o tamanho, não se é bom ou ruim.')),
    el('div', { class: 'cmp__tabela', style: `--n:${cidades.length}` },
      el('div', { class: 'cmp__topo' }, cidades.map(coluna)),
      el('ul', { class: 'cmp' }, linhas.map(linha))),
    el('h3', { class: 'subtitulo' }, `Diferença para ${base}`),
    resumoPct,
    cmp.extras.map((x) => el('div', { class: 'cartao', style: 'margin-top:12px' },
      el('p', { class: 'tema' }, x.titulo),
      el('div', { class: 'cmp__celulas' }, cidades.map((c, i) => el('div', { class: 'cmp__celula', style: `--cid:var(--cid-${i + 1})` }, el('span', { class: 'visualmente-oculto' }, c.nome + ': '), el('strong', { style: 'font-weight:500' }, x.valores[c.ibge])))),
      el('p', { class: 'suave', style: 'font-size:13px' }, x.fonte, '.', temPedido(ctx, 'P5') ? [' Para pedir os estudos de risco: ', tagPedido('P5')] : null))),
    el('div', { class: 'cartao cartao--ambar', style: 'margin-top:12px' },
      el('p', { style: 'font-size:15px' }, 'Cada prefeitura classifica a despesa do seu jeito. "Não lançado nesta conta" quer dizer que o valor não aparece naquela função no relatório: pode estar em outra. Diferença de classificação é pergunta, não conclusão.')),
    el('p', { class: 'suave', style: 'margin-top:16px;font-size:14px' }, `População usada nas contas por morador: ${cmp.populacao_fonte || 'a que o Tesouro traz no mesmo relatório'}. `, el('a', { href: '#replicar' }, 'Como fazer na sua cidade →')));
}

// ---------------- Faça na sua cidade (código aberto) ----------------
/** Todas as skills do projeto, lidas da pasta skill/ (gerar-skills.mjs). Biblioteca e projeto de referência não são skill: ficam em linha separada. */
function listaSkills() {
  const deFora = SKILLS.some((s) => s.criador);
  return el('div', { class: 'skills' }, dobra('As skills do projeto', `${SKILLS.length}: para que servem e quando são usadas`,
    el('p', { class: 'suave' }, 'Skill é um texto que ensina a IA a fazer uma tarefa. ', deFora ? 'O nome do criador aparece em verde nas que vieram de outra pessoa.' : 'Todas foram escritas para este projeto; nenhuma é de terceiros.'),
    el('ul', { class: 'skills__lista' }, SKILLS.map((s) => el('li', {}, el('div', {}, el('strong', {}, s.nome), s.principal ? el('small', {}, 'a principal, que chama as outras') : null, s.criador ? link(s.criador.url, s.criador.nome + ' ↗', { class: 'skills__criador' }) : null),
      el('p', {}, s.para, el('small', {}, s.principal ? s.quando : `Quando: ${s.quando[0].toLowerCase()}${s.quando.slice(1)}`))))),
    el('p', { class: 'suave' }, el('strong', {}, 'Bibliotecas na página: '), link('https://github.com/greensock/GSAP', 'GSAP'), ' (animação) e ', link('https://github.com/Leaflet/Leaflet', 'Leaflet'), ' (mapa).'),
    el('p', { class: 'suave' }, el('strong', {}, 'Projetos de referência: '), link('https://github.com/okfn-brasil/querido-diario', 'Querido Diário'), ', ', link('https://github.com/okfn-brasil/serenata-de-amor', 'Serenata de Amor'), ', ', link('https://github.com/mysociety/alaveteli', 'Alaveteli'), ', ', link('https://github.com/mysociety/fixmystreet', 'FixMyStreet'), ' e ', link('https://github.com/Transparencia-Brasil/cesta-de-precos-pncp', 'Cesta de Preços'), '.')));
}

export function replicar(ctx) {
  const modelos = ctx.pedidos.filter((p) => /^P\d/.test(p.id));
  return el('div', {},
    el('p', { class: 'pilula pilula--falta', style: 'margin-bottom:12px' }, 'Protótipo · em teste'),
    cabeca('t-replicar', 'Código aberto / faça na sua cidade', 'Leve o Fiscaliza Cidades para a sua prefeitura.', 'O projeto é aberto para isso: qualquer pessoa pode copiar, apontar para a própria cidade e deixar a sua inteligência artificial fazer a catalogação das informações públicas, com o mesmo método e as mesmas regras.'),
    el('div', { class: 'cartao', style: 'margin-bottom:12px' },
      el('p', { class: 'tema' }, 'Uma cidade por cópia'),
      el('p', { style: 'font-size:17px' }, 'A ideia é que cada pessoa fiscalize a própria cidade, com a própria cópia e a própria IA.'),
      el('p', { class: 'suave' }, 'O Fiscaliza Cidades não quer virar um site que junta todas as cidades. Muitas cópias independentes, feitas por muitas pessoas e por IAs diferentes, permitem no futuro cruzar os resultados e ver o que se repete. Por isso cada cópia registra qual IA catalogou os dados.'),
      ctx.config.ia?.nome ? el('p', { class: 'ficha-ia' }, el('span', { class: 'tema' }, 'Nesta cópia'), `${ctx.config.nome_exibicao}: dados catalogados com ${ctx.config.ia.nome}${ctx.config.ia.plano ? `, plano ${ctx.config.ia.plano}` : ''}.`) : null),
    el('div', { class: 'cartao cartao--verde destaque-ia' },
      el('p', { style: 'font-size:20px;font-weight:500' }, 'Funciona com IA gratuita ou paga.'),
      el('p', { class: 'suave', style: 'font-size:13px' }, 'Com modelos pagos, a IA consegue ler mais documentos por vez e ir mais longe na pesquisa, porque o limite de uso é maior. Com os gratuitos o método é o mesmo; só leva mais etapas.')),
    passos({ grupos: ctx.temas?.grupos, repo: ctx.config.repositorio || null, depois: [
      passo(null, 'Publique de graça pelo GitHub', 'passo-depois',
        el('p', { class: 'suave' }, 'Vai ao ar só a pasta site, que a sua IA gera. No fork: aba Actions (permitir) e Settings → Pages → Source: GitHub Actions. O passo a passo está em skill/subskills/publicar.md.')),
      passo(null, 'Peça, envie à IA, atualize', 'passo-depois',
        el('p', { class: 'suave' }, 'Envie os pedidos de informação. Quando a prefeitura responder, entregue o documento à sua IA: ela confere a origem, tarja dados pessoais, cataloga e atualiza os números. Depois, publique de novo.'),
        modelos.length ? el('p', { style: 'font-size:14px' }, `Modelos de pedido prontos para ${ctx.config.nome_exibicao}: `, modelos.slice(0, 3).map((p) => tagPedido(p.id)), modelos.length > 3 ? '…' : null) : null),
    ] }),
    el('div', { class: 'cartao', style: 'margin-top:12px' },
      el('p', { class: 'tema' }, 'Quem confere os dados'),
      el('p', { style: 'font-size:17px' }, 'A IA coleta. Depois, outro olhar confere cada número na fonte.'),
      el('p', { class: 'suave' }, 'A conferência pode ser feita por outra IA, por outra conversa com a mesma IA ou por uma pessoa. Quem confere não usa o que a coleta escreveu: abre os documentos de novo e refaz as contas. Só a pessoa responsável pela cidade decide o que fica "pronto" e vai ao ar.')),
    listaSkills(),
    el('p', { class: 'suave', style: 'margin-top:16px;font-size:14px' }, 'Licença: código MIT e conteúdo CC BY 4.0. Cite o projeto original. O nome "Fiscaliza Cidades" não pode ser usado para discurso de ódio, perseguição ou desinformação.'));
}

// ---------------- Compartilhar › Vídeos ----------------
import * as V from './video.js';
import { RAIZ } from './util.js';

export function videos(ctx) {
  const lista = P.itens(ctx);
  if (!lista.length) return semDados('t-videos', 'Compartilhar / vídeos', 'Os vídeos nascem dos números e fatos desta cidade. Eles aparecem aqui quando houver dados com fonte.');
  const marcados = new Set(P.principais(ctx, lista));
  let formato = 'vertical', player = null;
  const cv = el('canvas', { class: 'partilha__imagem video__tela', role: 'img', 'aria-label': 'Prévia do vídeo' });
  const status = el('p', { class: 'suave', 'aria-live': 'polite', style: 'font-size:13px;margin:0' });
  const pedido = el('pre', { class: 'prompt', tabindex: '0', 'aria-label': 'Pedido para a IA gerar o vídeo maior' });
  const escolhidos = () => lista.filter((x) => marcados.has(x.id));
  async function reiniciar() {
    player?.parar();
    const its = escolhidos();
    if (!its.length) { status.textContent = 'Escolha pelo menos uma informação.'; return; }
    player = await V.tocar(cv, V.trechos(its, ctx), formato, ctx);
    const seg = V.duracao(V.trechos(its, ctx));
    status.textContent = `Prévia: ${its.length} informação(ões) + fecho = ${seg} s.`;
    gerar.textContent = `Gerar vídeo de ${seg} s`;
    pedido.textContent = V.pedidoLongo(escolhidos(), formato, ctx);
    cv.classList.toggle('video__tela--horizontal', formato === 'horizontal');
  }
  const formatos = Object.entries(V.FORMATOS).map(([f, x]) => el('button', { type: 'button', class: 'botao botao--pequeno', 'aria-pressed': String(f === formato), dataset: { f }, onclick: () => { formato = f; formatos.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === f))); reiniciar(); } }, x.rotulo));
  const caixas = el('ul', { class: 'video__escolha' }, lista.map((it) => {
    const inp = el('input', { type: 'checkbox', checked: marcados.has(it.id) });
    inp.addEventListener('change', () => { inp.checked ? marcados.add(it.id) : marcados.delete(it.id); reiniciar(); });
    return el('li', {}, el('label', {}, inp, el('span', {}, el('strong', {}, it.numero), ' ', it.titulo)));
  }));
  const gerar = el('button', { type: 'button', class: 'botao botao--primario' }, 'Gerar vídeo');
  gerar.addEventListener('click', async () => {
    const its = escolhidos();
    if (!its.length) return;
    gerar.disabled = true; player?.parar();
    try {
      const { blob, extensao } = await V.gravar(cv, V.trechos(its, ctx), formato, ctx, (p) => { status.textContent = `Gravando… ${Math.round(p * 100)}% (mantenha esta aba aberta)`; });
      const a = el('a', { href: URL.createObjectURL(blob), download: `fiscaliza-${ctx.config.cidade}-resumo-${formato}.${extensao}` });
      document.body.append(a); a.click(); a.remove();
      status.textContent = `Vídeo pronto (${extensao.toUpperCase()}). O download começou.`;
    } catch (e) { status.textContent = e.message; }
    gerar.disabled = false;
    reiniciar();
  });
  const prontos = ctx.videos?.videos || [];
  const urlVideo = (v) => `${RAIZ}cidades/${ctx.config.cidade}/videos/${v.arquivo}`;
  document.addEventListener('fc:aba', (e) => { if (e.detail.nome === 'videos') reiniciar(); else player?.parar(); });
  return el('div', {},
    cabeca('t-videos', 'Compartilhar / vídeos', 'Um resumo em vídeo, do seu tamanho.', 'Cada informação marcada vira um trecho de 5 segundos, mais o fecho (3 informações = 20 s). Marque quantas quiser: no mesmo quadro: só os números e os textos mudam, com pixels nas cores do projeto fazendo a troca. Tudo desenhado pela página, com a fonte junto.'),
    el('div', { class: 'partilha' },
      el('div', { class: 'partilha__previa' }, cv, status),
      el('div', { class: 'partilha__controles' },
        el('p', { class: 'tema' }, 'Formato'),
        el('div', { class: 'filtros', style: 'margin:0' }, formatos),
        el('p', { class: 'tema' }, 'Informações (cada uma soma 5 s ao vídeo)'),
        caixas,
        el('div', { class: 'acoes', style: 'margin-top:4px' }, gerar))),
    el('h3', { class: 'subtitulo' }, 'Prefere que a IA grave?'),
    el('div', { class: 'cartao' },
      el('p', {}, 'O navegador grava em tempo real, então um vídeo longo pede a aba aberta até o fim. Se preferir, copie o pedido e cole no chat da IA que cuida desta página: ela grava em MP4 com o mesmo padrão, e o vídeo aparece aqui embaixo para baixar.'),
      pedido,
      el('div', { class: 'acoes', style: 'margin-top:4px' }, el('button', { type: 'button', class: 'botao botao--primario', onclick: () => copiar(pedido.textContent) }, 'Copiar pedido'), el('span', { class: 'suave', style: 'font-size:13px' }, 'Padrão para qualquer IA: docs/VIDEOS-COMPARTILHAR.md'))),
    el('h3', { class: 'subtitulo' }, 'Vídeos prontos para baixar'),
    prontos.length
      ? el('ul', { class: 'lista-clicavel' }, prontos.map((v, k) => el('li', {}, el('a', { href: urlVideo(v), download: v.arquivo },
        el('span', { class: 'n' }, String(k + 1).padStart(2, '0')),
        el('span', {}, el('span', { class: 'titulo' }, v.titulo), el('span', { class: 'sub' }, `${v.formato} · ${v.duracao} s · ${data(v.gerado_em)}`)),
        el('span', { class: 'seta' }, 'Baixar ↓')))))
      : el('p', { class: 'suave' }, 'Nenhum vídeo maior gerado ainda. Quando a IA gerar, ele aparece aqui.'));
}

/** Modo de gravação (usado pela IA com a ferramenta de vídeo): só o vídeo, tela cheia. */
export async function modoGravacao(ctx, params) {
  const lista = P.itens(ctx);
  const pedidos = params.get('video');
  const ids = !pedidos || pedidos === 'principais' ? P.principais(ctx, lista) : pedidos.split(',');
  const its = ids.map((id) => lista.find((x) => x.id === id)).filter(Boolean);
  const formato = params.get('formato') === 'horizontal' ? 'horizontal' : 'vertical';
  const cv = el('canvas', { class: 'video__gravacao', 'aria-label': 'Vídeo-resumo' });
  document.body.replaceChildren(cv);
  document.documentElement.classList.add('modo-gravacao');
  const segs = V.trechos(its, ctx);
  const { W, H } = V.FORMATOS[formato];
  cv.width = W; cv.height = H;
  window.fcVideoDuracao = V.duracao(segs);
  window.fcVideoTocar = () => V.tocar(cv, segs, formato, ctx, { repetir: false });
  const g = cv.getContext('2d');
  V.quadro(g, W, H, segs, 0.6, ctx);
  window.fcVideoPronto = true;
}
