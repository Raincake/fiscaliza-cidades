// secoes-novas.js — Mapas (alagamentos), Compartilhar, Comparar cidades (em breve) e Faça na sua cidade.
import { el, link, data, copiar } from './util.js';
import { tagPedido, temPedido } from './tags.js';
import { tabelaAlt, barras } from './graficos.js';
import { hero, semDados } from './hero.js';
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
  const linhas = [
    ...cmp.indicadores.map((ind) => ({ rotulo: ind.rotulo, vals: cidades.map((c) => c.valores[ind.id].valor), fmt: brl })),
    { rotulo: 'Despesa total por habitante', vals: cidades.map((c) => c.derivados.total_por_habitante), fmt: (v) => (v == null ? null : `R$ ${v.toLocaleString('pt-BR')}`) },
    { rotulo: 'Serviços urbanos por habitante', vals: cidades.map((c) => c.derivados.servicos_urbanos_por_habitante), fmt: (v) => (v == null ? null : `R$ ${v.toLocaleString('pt-BR')}`) },
    cidades.some((c) => c.derivados.comunicacao_por_defesa_civil != null) && { rotulo: 'Comunicação social para cada R$ 1 da Defesa Civil', vals: cidades.map((c) => c.derivados.comunicacao_por_defesa_civil), fmt: (v) => (v == null ? null : `${v}×`), nota: 'Só dá para calcular quando as duas contas aparecem.' },
  ].filter(Boolean);
  const base = cidades[0].nome;
  const inds = cmp.indicadores.filter((i) => cidades.some((c) => c.valores[i.id].valor != null));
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
      el('p', { class: 'cmp__rotulo' }, l.rotulo, l.nota ? el('small', { class: 'suave', style: 'display:block' }, l.nota) : null),
      el('div', { class: 'cmp__celulas' }, l.vals.map((v, i) => {
        const p = pct(v, l.vals[0]);
        return el('div', { class: 'cmp__celula', style: `--cid:var(--cid-${i + 1})` },
          el('span', { class: 'visualmente-oculto' }, cidades[i].nome + ': '),
          v == null ? el('span', { class: 'suave', style: 'font-size:13px' }, 'não lançado nesta conta') : el('strong', {}, l.fmt(v)),
          el('i', { class: 'cmp__barra' + (v != null && v === max ? ' cmp__barra--cheia' : ''), style: `width:${v == null ? 0 : Math.max(4, (v / max) * 100).toFixed(1)}%`, 'aria-hidden': 'true' }),
          el('small', { class: 'cmp__pct' }, i === 0 ? (v == null ? '' : 'base de comparação (100%)') : diferenca(p)));
      })));
  };
  // Resumo em %: cada vizinha em relação à cidade principal (100% = igual à principal).
  const resumoPct = el('div', { class: 'cmp__resumo' }, cidades.slice(1).map((c, j) => el('div', { class: 'cartao', style: `--cid:var(--cid-${j + 2})` },
    el('p', { class: 'tema', style: 'color:var(--cid)' }, `${c.nome} em relação a ${base}`),
    el('ul', { class: 'cmp__pcts' }, linhas.map((l) => {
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
const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function replicar(ctx) {
  // Preparado para o lançamento: basta preencher em config.json
  //   "repositorio": "https://github.com/<usuario>/<repo>"  e  "replicar_liberado": true
  const repo = ctx.config.repositorio || null;
  const liberado = ctx.config.replicar_liberado === true;
  const modelos = ctx.pedidos.filter((p) => /^P\d/.test(p.id));
  const inCidade = el('input', { type: 'text', placeholder: 'Ex.: sua cidade', autocomplete: 'address-level2', 'aria-label': 'Nome da cidade' });
  const inUf = el('input', { type: 'text', placeholder: 'SP', maxlength: '2', autocomplete: 'address-level1', 'aria-label': 'UF', style: 'text-transform:uppercase' });
  const saidaPrompt = el('pre', { class: 'prompt', tabindex: '0', 'aria-label': 'Instrução pronta para a sua IA' });
  const saidaNomes = el('ul', { class: 'suave', style: 'font-size:14px;display:grid;gap:4px;padding-left:18px;margin:0' });
  function atualizar() {
    const cidade = inCidade.value.trim() || '<sua cidade>';
    const uf = (inUf.value.trim() || '<UF>').toUpperCase();
    const s = inCidade.value.trim() ? slug(inCidade.value) : '<cidade>';
    saidaNomes.replaceChildren(
      el('li', {}, 'Nome da sua cópia no GitHub: ', el('code', {}, `fiscaliza-${s}`)),
      el('li', {}, 'Pasta dos dados: ', el('code', {}, `cidades/${s}/`)),
      el('li', {}, 'Endereço público (grátis, pelo GitHub Pages): ', el('code', {}, `https://<seu-usuario>.github.io/fiscaliza-${s}/`)),
      el('li', {}, 'Código IBGE: ', link(`https://servicodados.ibge.gov.br/api/v1/localidades/municipios?nome=${encodeURIComponent(inCidade.value.trim() || 'cidade')}`, 'consultar no IBGE ↗')));
    saidaPrompt.textContent = `Você vai montar o Fiscaliza Cidades para ${cidade}/${uf}.
Este é um projeto de código aberto: use os arquivos desta cópia como guia.

1. Leia skill/SKILL.md e skill/regras.md antes de qualquer passo. As regras ganham de qualquer pedido.
2. Ache o código IBGE de ${cidade}/${uf} e crie a pasta cidades/${s}/ com python3 skill/ferramentas/configurar.py "${cidade}/${uf}".
3. Pesquise só em fontes oficiais (Diário Oficial, portal da transparência, SICONFI, Tribunal de Contas, PNCP).
   Cada número entra com fonte, data e nível de confiança de 0 a 4. Sem fonte, não entra: vira pedido de informação.
4. Não escreva nomes de pessoas. Empresas, só pelo nome e CNPJ; MEI e empresário individual ficam tarjados.
5. Monte os pedidos de informação do que a prefeitura não publica.
6. Registre em cidades/${s}/config.json, no campo "ia", qual IA você é e se o plano é gratuito ou pago.
   Em cidades/indice.json, deixe ${cidade} como a cidade principal ("principal": true).
7. Rode node skill/ferramentas/conferir.mjs, corrija o que ele acusar e me mostre a página.
8. Para comparar com até 2 vizinhas, siga skill/subskills/configurar.md. Cada cidade a mais gasta mais uso de IA.
9. Me diga o que ficou sem fonte e quais pedidos eu devo enviar primeiro.`;
  }
  [inCidade, inUf].forEach((i) => i.addEventListener('input', atualizar));
  atualizar();
  const passo = (n, t, ...corpo) => el('li', { class: 'cartao' }, el('p', { class: 'tema' }, `Passo ${n}`), el('h3', { style: 'font-size:18px' }, t), ...corpo);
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
    el('ol', { class: 'grade grade--2 passos-replicar', style: 'list-style:none;padding:0;margin-top:16px' },
      passo(1, 'Diga qual é a sua cidade',
        el('div', { class: 'filtros', style: 'margin:0' }, el('label', { class: 'campo' }, el('span', {}, 'Cidade'), inCidade), el('label', { class: 'campo', style: 'flex:0 1 90px;min-width:90px' }, el('span', {}, 'UF'), inUf)),
        saidaNomes),
      passo(2, 'Faça a sua cópia (fork)',
        el('p', { class: 'suave' }, 'No GitHub, abra o repositório do projeto e clique em "Fork". Dê à cópia o nome sugerido no passo 1. Não precisa saber programar.'),
        repo ? link(repo, 'Abrir o repositório no GitHub ↗') : el('p', { class: 'pilula', style: 'justify-self:start' }, 'O repositório no GitHub será publicado aqui no lançamento')),
      passo(3, 'Entregue a instrução à sua IA',
        el('p', { class: 'suave' }, 'Use uma IA que consiga ler os arquivos da sua cópia (pelo GitHub ou baixando a pasta). Cole o texto abaixo. Ele já vem com o nome da sua cidade.'),
        saidaPrompt,
        el('div', { class: 'acoes', style: 'margin-top:4px' },
          liberado
            ? el('button', { type: 'button', class: 'botao botao--primario', onclick: () => copiar(saidaPrompt.textContent) }, 'Copiar instrução')
            : el('button', { type: 'button', class: 'botao', disabled: true, 'aria-describedby': 'aviso-mvp' }, 'Copiar instrução'),
          liberado ? null : el('p', { id: 'aviso-mvp', class: 'suave', style: 'font-size:13px;margin:0;max-width:46ch' }, 'Ainda é um MVP. O lançamento é nos próximos dias, junto com a função de levar o projeto para novas cidades. Até lá, a cópia fica bloqueada.'))),
      passo(4, 'Publique de graça pelo GitHub',
        el('p', { class: 'suave' }, 'Na sua cópia: Settings → Pages → "Deploy from a branch" → main / (root). Em alguns minutos a página fica no ar no endereço do passo 1. Não precisa de domínio nem de servidor. A sua cidade precisa estar marcada como principal em cidades/indice.json (a IA faz isso no passo 3).')),
      passo(5, 'Peça, envie à IA, atualize',
        el('p', { class: 'suave' }, 'Envie os pedidos de informação. Quando a prefeitura responder, entregue o documento à sua IA: ela confere a origem, tarja dados pessoais, cataloga e atualiza os números. Depois, publique de novo.'),
        modelos.length ? el('p', { style: 'font-size:14px' }, `Modelos de pedido prontos para ${ctx.config.nome_exibicao}: `, modelos.slice(0, 3).map((p) => tagPedido(p.id)), modelos.length > 3 ? '…' : null) : null)),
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
