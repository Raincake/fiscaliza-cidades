// paineis-conteudo.js — o conteúdo dos painéis Sobre, Fontes e Ajuda.
import { el, link, data, RAIZ } from './util.js';
import { selo, SELOS, seloEstatico, ESTILOS } from './selo.js';
import { adicionarNome } from './nome.js';
import * as C from './calculo.js';
import { contarDados, contarEmpresas } from './contagem.js';
import { TEMAS } from './secoes.js';

const h3 = (id, txt) => el('h3', { id, tabindex: '-1' }, txt);

/** Legenda do selo (0 a 4). `exemplos` = {forca: texto}. Régua + número + nome, nunca só cor. */
export function legendaSelo(exemplos = {}, estilo = 'sinal') {
  return el('ul', { class: 'niveis-lista' }, [4, 3, 2, 1, 0].map((f) => {
    const s = el('span', {});
    s.innerHTML = seloEstatico(f, estilo);
    return el('li', {}, s, el('span', {}, el('strong', { style: 'color:var(--texto);font-weight:500' }, SELOS[f].pergunta + ' '), SELOS[f].frase, exemplos[f] ? el('small', { style: 'display:block;margin-top:2px' }, 'Exemplo: ' + exemplos[f]) : null));
  }));
}

/** Os 4 estilos de régua lado a lado, com as mesmas cores. */
function estilosRegua() {
  const nomes = { sinal: 'Sinal de celular · linhas de fonte e calculadora', wifi: 'Sinal de internet · tabela de fontes', meialua: 'Meia-lua · cartões de fatos', segmentos: 'Barras coloridas · dinheiro e empresas' };
  return el('div', { class: 'rolar-x' }, el('table', {},
    el('thead', {}, el('tr', {}, el('th', {}, 'Estilo'), [4, 3, 2, 1, 0].map((n) => el('th', {}, String(n))))),
    el('tbody', {}, ESTILOS.map((e) => {
      const tds = [4, 3, 2, 1, 0].map((n) => { const td = el('td', {}); td.innerHTML = seloEstatico(n, e, true); return td; });
      return el('tr', {}, el('td', {}, nomes[e]), ...tds);
    }))));
}

// ---------------- Sobre ----------------
export function sobre(ctx) {
  const nome = ctx.config.nome_exibicao;
  const cv = el('canvas', { class: 'marca', 'aria-label': `Fiscaliza Cidades · ${nome}`, dataset: { alto: '36' } });
  queueMicrotask(() => adicionarNome(cv));
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const video = ctx.config.video
    ? el('video', { class: 'sobre-video', muted: true, loop: true, playsinline: true, preload: 'metadata', poster: RAIZ + ctx.config.poster, 'aria-label': ctx.config.video_descricao, ...(reduzido ? {} : { autoplay: true }) },
    el('source', { src: RAIZ + ctx.config.video, type: 'video/mp4' }))
    : el('div', { class: 'sobre-video', style: 'display:grid;place-items:center;padding:16px;text-align:center;color:var(--texto-2);font-size:13px' }, 'Vídeo original desta cidade ainda não gravado.');
  if (video.tagName === 'VIDEO') video.muted = true;
  // Cidade sem vídeo próprio usa o da cidade principal, com a origem escrita na tela.
  const origem = ctx.config.video_origem;
  const videoBloco = origem && video.tagName === 'VIDEO' ? el('figure', { style: 'margin:0' }, video, el('figcaption', { class: 'suave', style: 'font-size:13px;margin-top:6px' }, `Vídeo gravado em ${origem}, a cidade principal do projeto. Ainda não há vídeo original de ${nome}.`)) : video;
  const ferramentas = [
    ['verificar-fonte', 'Confere cada número no documento original, copia o trecho e dá o selo de confiança', 'Diário Oficial, SICONFI, TCE, PNCP'],
    ['panorama-gastos', 'Mostra para onde vai o dinheiro, por área e por fornecedor', 'SICONFI (Tesouro Nacional), Tribunal de Contas do estado, PNCP, Base dos Dados'],
    ['taxa-do-lixo', 'Compara o custo declarado da taxa com a soma dos contratos e com a lei federal', 'Diário Oficial, LDO/LOA, SICONFI'],
    ['integridade-fornecedor', 'Consulta registros públicos das empresas contratadas (situação cadastral, sanções, outros contratos)', 'Receita Federal (dados abertos), CEIS/CNEP (CGU), TCU, PNCP, cesta de preços da Transparência Brasil'],
    ['pedido-lai', 'Ensina a pedir informação à prefeitura e prepara o texto do pedido', 'Lei de Acesso à Informação, Fala.BR, Queremos Saber'],
    ['verificar-documento', 'Confere se um documento recebido é mesmo da prefeitura, tarja dados pessoais e tira os números', 'Validador ITI (ICP-Brasil), Diário Oficial, PNCP'],
    ['verificar-mutirao', 'Confere relatos de mutirões de limpeza feitos por cidadãos', 'OpenLitterMap, Marine Debris Tracker'],
    ['alagamentos', 'Monta o mapa de chuva e de alagamentos', 'CEMADEN, Serviço Geológico do Brasil, bases do estado, OpenStreetMap'],
    ['calculadora', 'Faz a conta de quanto custa e de quanto seria evitável', 'dados conferidos pelas ferramentas acima'],
    ['construir-pagina', 'Monta a página da cidade com poucos recursos de IA', 'este projeto'],
  ];
  return el('div', {},
    el('div', { class: 'sobre-topo' },
      el('div', { class: 'sobre-video__caixa' },
        videoBloco,
        el('a', { class: 'botao sobre-video__botao', href: '#replicar', 'aria-label': 'Faça na sua cidade: instruções para copiar o projeto' }, el('span', {}, 'Faça na sua cidade'), el('span', { 'aria-hidden': 'true' }, '→'))),
      el('div', { class: 'sobre-titulos' },
        el('p', { class: 'kicker' }, 'Sobre nós / controle social, sem ataque'),
        el('h3', { style: 'margin-top:0;font-size:clamp(26px,4vw,34px)' }, 'A cidade é de todos. A conta também.'),
        el('p', { class: 'suave' }, 'Um laboratório aberto e independente para tornar as informações públicas mais fáceis de entender.'),
        cv,
        el('p', { class: 'kicker', style: 'margin-top:8px' }, 'Vídeo original / sem mídia gerada'),
        el('p', { class: 'suave', style: 'font-size:13px' }, 'Um sofá na areia molhada, fim de tarde; o mar continua subindo. Registro original do projeto: sem som, sem filtro e sem edição por IA.'))),
    el('div', { class: 'cartao', style: 'margin:0 0 16px' },
      el('p', { style: 'font-size:19px' }, 'Menos “confie em mim”. Mais “confira aqui”.'),
      el('p', { class: 'suave' }, `Esta é a página de ${nome}. Reunimos fatos, explicamos as contas e mostramos o que falta. Sem opinião, sem acusação e sem nomes de pessoas.`)),
    ctx.config.ia?.nome ? el('p', { class: 'ficha-ia' }, el('span', { class: 'tema' }, 'Ficha dos dados'), `Catalogados com a IA ${ctx.config.ia.nome}${ctx.config.ia.plano ? `, plano ${ctx.config.ia.plano}` : ''}.`, el('a', { href: '#replicar' }, 'Por que registramos isso →')) : null,
    el('h3', {}, 'Como o trabalho é feito'),
    el('ol', { class: 'lista-clicavel', style: 'counter-reset:none' }, ['Buscar o documento oficial.', 'Conferir período, unidade e contexto.', 'Abrir o cálculo e indicar a confiança.', 'Publicar a fonte e corrigir com transparência.'].map((t, i) => el('li', {}, el('div', { class: 'linha' }, el('span', { class: 'n' }, '0' + (i + 1)), el('span', { class: 'titulo' }, t), el('span', {}))))),
    el('p', {}, 'O Fiscaliza Cidades reúne, num só lugar, informações públicas sobre como a prefeitura usa o dinheiro da cidade. Cada número vem com o link da fonte oficial, para qualquer pessoa conferir.'),
    el('p', {}, 'O primeiro tema do projeto foi a ', el('strong', {}, 'limpeza urbana'), ', que passa pela coleta, pela limpeza das ruas, pelas bocas de lobo, pela drenagem e pelos alagamentos. Os outros temas entram um por vez, quando a pesquisa fica pronta.'),
    el('h3', {}, '“O custo de não tapar um buraco”'),
    el('p', {}, 'No Reino Unido, um levantamento da Cycling UK calculou quanto custa deixar um buraco aberto na rua. Tapar sai, em média, £53. Não tapar sai £1.372,57, somando danos e indenizações. ', link('https://www.cyclinguk.org', '(fonte: cyclinguk.org)')),
    el('p', {}, 'Com o lixo, a lógica é parecida. O lixo que fica na rua pode ser levado pela chuva e entupir a boca de lobo, e a água sem saída pode alagar a rua. Cada etapa pode ter um custo. Se e quanto isso acontece em cada cidade, só os dados dela dizem.'),
    el('h3', {}, '“Varrer para debaixo do tapete”'),
    el('p', {}, 'O que não é medido parece não existir. Por isso a página também mostra o que ', el('strong', {}, 'não está documentado'), ': números divulgados sem origem, sem local ou sem método. A falta de um dado também é uma informação.'),
    el('h3', {}, 'Como ler cada número'),
    el('p', {}, 'Todo número tem um ', el('strong', {}, 'selo de confiança'), ' com barras, como o sinal do celular. Quanto mais barras, mais comprovado ele é.'),
    legendaSelo(),
    el('p', {}, 'A página separa sempre duas coisas: ', el('strong', {}, 'quanto a cidade gasta'), ', só com documentos oficiais, e ', el('strong', {}, 'quanto disso seria evitável'), ', que é uma estimativa com a conta aberta.'),
    el('h3', {}, 'Como o trabalho é feito: as ferramentas (skills)'),
    el('p', {}, 'O Fiscaliza Cidades funciona como uma ', el('strong', {}, 'skill'), ', um conjunto de instruções para assistentes de IA. Ela é dividida em partes, e cada parte cuida de uma tarefa.'),
    el('div', { class: 'rolar-x' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', {}, 'Ferramenta'), el('th', {}, 'O que faz'), el('th', {}, 'Usa'))),
      el('tbody', {}, ferramentas.map(([a, b, c]) => el('tr', {}, el('td', {}, el('strong', {}, a)), el('td', {}, b), el('td', {}, c)))))),
    el('p', {}, 'Também são usados o ', el('strong', {}, 'Querido Diário'), ' (Open Knowledge Brasil), para buscar em diários oficiais, e o ', el('strong', {}, 'IBGE'), ', para população e domicílios.'),
    el('h3', {}, 'Leve a ideia para a sua cidade'),
    el('p', {}, 'Comece por uma pergunta simples. Guarde os documentos. Mostre o caminho até cada número. Você pode adaptar os modelos de pedido e repetir o método com os dados do seu município.'),
    el('p', {}, 'O Fiscaliza Cidades foi feito para ser copiado. Qualquer pessoa pode baixar o projeto, adaptar para a própria cidade e publicar, citando o projeto original. O código usa a licença MIT e o resto usa CC BY 4.0.'),
    el('h3', {}, 'Projetos que inspiram'),
    el('ul', {},
      el('li', {}, el('strong', {}, 'Queremos Saber'), ' (Fiquem Sabendo): pedidos de informação públicos'),
      el('li', {}, el('strong', {}, 'FixMyStreet'), ' e ', el('strong', {}, 'WhatDoTheyKnow'), ' (mySociety): relatos de problemas urbanos e pedidos abertos'),
      el('li', {}, el('strong', {}, 'Operação Serenata de Amor'), ' (Open Knowledge Brasil): fiscalização de gastos com dados')),
    el('p', {}, 'As fontes completas estão no painel ', el('a', { href: '#fontes' }, 'Fontes'), '.'),
    el('div', { class: 'salvaguarda' },
      el('h3', { style: 'margin-top:0' }, 'Sobre este projeto'),
      el('p', {}, 'O Fiscaliza Cidades é um ', el('strong', {}, 'laboratório aberto e independente'), ' de tecnologia para facilitar o acesso a informações públicas. A ', link('https://raincake.com.br', 'Raincake'), ' mantém o código da ferramenta. As análises, os dados e as publicações de cada cidade são ', el('strong', {}, 'de responsabilidade de quem as publica'), '.'),
      el('p', {}, 'Todas as informações reunidas aqui são ', el('strong', {}, 'de domínio público'), ' e vêm de órgãos e fontes oficiais, indicadas ao lado de cada dado. Nomes de empresas, órgãos e marcas aparecem só porque constam nesses registros públicos. ', el('strong', {}, 'Eles não têm relação com o projeto'), ', e a citação não é acusação nem juízo de valor.')));
}

// ---------------- Fontes ----------------
/** Fichas da limpeza urbana (dados.json) e de todos os temas abertos. */
const todasFichas = (ctx) => [...ctx.dados, ...Object.values(ctx.temaDados || {}).flatMap((t) => t.fichas || [])];
const nomesTemas = (ctx) => Object.fromEntries((ctx.temas?.grupos || []).flatMap((g) => g.temas).map((t) => [t.id, t.nome]));
export function fontes(ctx) {
  const grupos = new Map();
  for (const f of todasFichas(ctx)) {
    if (!f.fonte?.url || f.fonte.url.startsWith('#')) continue;
    const chave = f.fonte.url;
    const g = grupos.get(chave) || { titulo: f.fonte.titulo, orgao: f.fonte.orgao, url: f.fonte.url, local: f.fonte.arquivo_local, consultado: f.fonte.consultado_em, publicado: f.fonte.publicado_em, fichas: [] };
    g.fichas.push(f);
    grupos.set(chave, g);
  }
  const lista = [...grupos.values()].sort((a, b) => (a.orgao || '').localeCompare(b.orgao || '') || a.titulo.localeCompare(b.titulo));
  const orgaos = [...new Set(lista.map((g) => g.orgao))].sort();
  const sel = (rot, id, opcoes) => el('label', { class: 'campo' }, el('span', {}, rot), el('select', { id }, el('option', { value: '' }, 'Todos'), opcoes.map(([v, t]) => el('option', { value: v }, t))));
  const fOrg = sel('Órgão', 'f-org', orgaos.map((o) => [o, o]));
  const fNota = sel('Confiança', 'f-nota', [4, 3, 2, 1, 0].map((n) => [String(n), `${n} · ${SELOS[n].nome}`]));
  const fTema = sel('Tema', 'f-tema', Object.entries({ ...TEMAS, ...nomesTemas(ctx) }).filter(([k]) => todasFichas(ctx).some((d) => d.tema === k)));
  const corpo = el('tbody', {});
  const contagem = el('p', { class: 'etiqueta', 'aria-live': 'polite' });
  function render() {
    const o = fOrg.querySelector('select').value, n = fNota.querySelector('select').value, t = fTema.querySelector('select').value;
    const q = busca.value.trim().toLowerCase();
    const vis = lista.filter((g) => (!q || (g.titulo + ' ' + g.orgao + ' ' + g.fichas.map((f) => f.afirmacao).join(' ')).toLowerCase().includes(q)) && (!o || g.orgao === o) && (!n || g.fichas.some((f) => String(f.forca) === n)) && (!t || g.fichas.some((f) => f.tema === t)));
    contagem.textContent = `${vis.length} fontes · ${vis.reduce((s, g) => s + g.fichas.length, 0)} dados`;
    corpo.replaceChildren(...vis.map((g) => {
      const forcas = g.fichas.map((f) => f.forca).filter((x) => x !== null);
      const max = forcas.length ? Math.max(...forcas) : null;
      return el('tr', {},
        el('td', {}, el('strong', {}, g.titulo), el('br'), el('small', {}, g.orgao)),
        el('td', {}, link(g.url, 'abrir ↗'), g.local ? el('small', { style: 'display:block' }, 'cópia guardada') : null),
        el('td', {}, el('small', {}, g.fichas.map((f) => f.afirmacao).slice(0, 3).join(' · ') + (g.fichas.length > 3 ? ' …' : ''))),
        el('td', {}, data(g.consultado)),
        el('td', {}, max === null ? 'estimativa' : selo(max, g.fichas.find((f) => f.forca === max), { compacto: true, estilo: 'wifi' })),
        el('td', { class: 'n' }, g.fichas.length));
    }));
  }
  const busca = el('input', { type: 'search', placeholder: 'Buscar documento ou assunto…', 'aria-label': 'Buscar documento ou assunto' });
  const fBusca = el('label', { class: 'campo', style: 'flex-basis:100%' }, el('span', {}, 'Buscar'), busca);
  busca.addEventListener('input', render);
  [fOrg, fNota, fTema].forEach((s) => s.querySelector('select').addEventListener('change', render));
  render();
  const abertos = [
    ['Querido Diário', 'https://queridodiario.ok.org.br', 'busca em diários oficiais (nem toda cidade está coberta)'],
    ['Base dos Dados', 'https://basedosdados.org', 'SNIS, SICONFI e despesas municipais tratados'],
    ['Transparência Brasil · cesta de preços', 'https://github.com/Transparencia-Brasil/cesta-de-precos-pncp', 'comparar preços de contratos parecidos'],
    ['OpenLitterMap', 'https://github.com/OpenLitterMap/openlittermap-web', 'mapa aberto de lixo por cidadãos'],
    ['Marine Debris Tracker', 'https://debristracker.org', 'protocolo de registro de lixo marinho'],
  ];
  return el('div', {},
    el('p', { class: 'kicker' }, 'Fontes / a conta precisa de um caminho de volta'),
    el('h3', { style: 'margin-top:0;font-size:clamp(26px,4vw,34px)' }, 'Não acredite sem poder conferir.'),
    el('p', { class: 'suave' }, 'Cada dado leva ao documento, à página ou ao registro que permite refazer a leitura. Sem documento, não há link inventado, data presumida ou dado promovido a comprovado.'),
    el('div', { class: 'filtros' }, fBusca, fOrg, fNota, fTema),
    contagem,
    el('div', { class: 'rolar-x' }, el('table', {},
      el('thead', {}, el('tr', {}, el('th', {}, 'Fonte'), el('th', {}, 'Link'), el('th', {}, 'O que fornece'), el('th', {}, 'Consulta'), el('th', {}, 'Selo'), el('th', { class: 'n' }, 'Dados'))),
      corpo)),
    el('h3', {}, 'Projetos e ferramentas abertas que usamos'),
    el('ul', {}, abertos.map(([n, u, d]) => el('li', {}, link(u, n), `: ${d}`))));
}

// ---------------- Ajuda ----------------
export function ajuda(ctx) {
  const c = contarDados(todasFichas(ctx), ctx.falhas, ctx.pedidos);
  const item = (n, rot, fonte, dt) => el('div', {}, el('span', { class: 'numero' }, n), el('span', {}, rot), el('small', {}, `${fonte} · ${dt}`));
  const it = Object.fromEntries((ctx.contagem?.itens || []).map((i) => [i.id, i]));
  const g = ctx.contagem?.gerado_em ? data(ctx.contagem.gerado_em) : 'sem data';
  const fmtMil = (n) => (n >= 10000 ? `${C.num(Math.round(n / 1000))} mil` : C.num(n));
  const nums = [
    it.documentos && item(C.num(it.documentos.numero), it.documentos.rotulo, it.documentos.fonte, g),
    it.tce && item(fmtMil(it.tce.numero), `${it.tce.rotulo} (${it.tce.periodo})`, it.tce.fonte, g),
    it.siconfi && item(`${it.siconfi.numero} anos`, `de despesa por área (${it.siconfi.periodo})`, it.siconfi.fonte, g),
    it.shows && item(C.num(it.shows.numero), it.shows.rotulo, it.shows.fonte, g),
    item(C.num(contarEmpresas(ctx.empresas)), `empresas fornecedoras verificadas${it.checagens ? ` em ${it.checagens.numero} tipos de checagem` : ''}`, 'Receita (dados abertos), CGU, TCU, PNCP', g),
    it.pluviometros && item(C.num(it.pluviometros.numero), it.pluviometros.rotulo, it.pluviometros.fonte, g),
    item(C.num(c.pedidos), 'pedidos de informação preparados', 'Lei 12.527/2011', data(ctx.config.atualizado_em)),
    item(C.num(c.dados), `dados na página: ${[4, 3, 2, 1, 0].map((n) => `${c.porSelo[n]} com selo ${n}`).join(', ')}, ${c.estimativas} estimativas`, 'dados.json', data(ctx.config.atualizado_em)),
    item(C.num(c.falhas), 'falhas documentais encontradas', 'falhas-documentais.json', data(ctx.config.atualizado_em)),
  ].filter(Boolean);
  const idx = ctx.idx;
  // Exemplo de cada selo: a ficha preferida se a cidade tiver, senão a primeira ficha com aquele selo, senão um texto geral.
  const primeira = (n) => ctx.dados.find((f) => f.forca === n && f.afirmacao)?.afirmacao;
  const defesa = C.porAno(idx, 'defesa_civil_pago').at(-1);
  const exemplos = {
    4: defesa ? `Defesa Civil: ${C.brl(defesa.f.valor)} pagos em ${defesa.ano} (SICONFI)` : primeira(4) || 'Lei, contrato ou pagamento com número exato e origem clara',
    3: primeira(3) || 'Documento oficial sem método ou sem separação',
    2: primeira(2) || 'Ainda nenhum registro de cidadãos verificado',
    1: primeira(1) || 'Ainda nenhuma fala sem documento registrada',
    0: 'Não entra nas contas: vira pedido de informação',
  };
  const nav = [['resumo', 'Resumo'], ['selo', 'Selo'], ['numeros', 'Números'], ['funciona', 'Como funciona'], ['calculos', 'Cálculos'], ['glossario', 'Glossário'], ['seguranca', 'Segurança'], ['pedido', 'Pedido'], ['explicacoes', 'Explicações'], ['documentos', 'Documentos'], ['privacidade', 'Privacidade']];
  return el('div', {},
    el('nav', { class: 'painel__nav', 'aria-label': 'Blocos da Ajuda' }, nav.map(([id, t]) => el('a', { class: 'botao botao--pequeno', href: `#ajuda/${id}` }, t))),
    el('p', { class: 'kicker' }, 'Ajuda / leia, confira, compartilhe'),
    el('h3', { style: 'margin-top:0;font-size:clamp(26px,4vw,34px)' }, 'Números grandes. Explicação pequena.'),
    el('p', { class: 'suave' }, 'Você não precisa entender de orçamento para acompanhar o caminho do dinheiro.'),
    h3('ajuda-resumo', 'Resumo para quem não é da área'),
    el('p', {}, 'Esta página junta informações que a prefeitura e outros órgãos já publicam (leis, contratos, pagamentos, chuva) e coloca tudo num só lugar.'),
    el('p', {}, 'Cada número tem uma régua de 0 a 4, como o sinal do celular: 4 é comprovado por documento, 1 é só falado, 0 não foi comprovado.'),
    el('p', {}, 'Quando alguma coisa não está publicada, a página mostra isso também. As estimativas são contas abertas: você pode mudar os valores e ver o resultado. Nada aqui é opinião. Se um dado não tem fonte, ele não aparece.'),
    el('div', { class: 'diagrama', 'aria-label': 'Fontes públicas, coleta, conferência, selo de confiança, página' }, ['Fontes públicas', 'Coleta', 'Conferência', 'Selo de confiança', 'Página'].flatMap((t, i) => [i ? el('b', { 'aria-hidden': 'true' }, '→') : null, el('span', {}, t)])),

    h3('ajuda-selo', 'Legenda do selo de confiança'),
    legendaSelo(exemplos),
    el('p', {}, 'Quanto mais cheia a régua, mais dá para confiar. Toque em qualquer selo da página para ver o documento.'),
    el('h4', {}, 'A mesma régua, em quatro desenhos'),
    el('p', { class: 'suave' }, 'O desenho muda conforme o assunto, mas as cores, o número e o nome de cada nível são sempre os mesmos.'),
    estilosRegua(),
    el('h4', {}, 'Como ler as contas'),
    el('ul', { class: 'suave' },
      el('li', {}, 'Milhão: mil grupos de mil reais.'),
      el('li', {}, 'Por dia: total anual dividido pelos dias do ano.'),
      el('li', {}, '10 vezes: para cada R$ 1 em uma área, R$ 10 na outra, no mesmo período e base.'),
      el('li', {}, 'Estimativa: uma faixa possível, não uma economia já realizada. Não soma com gasto oficial.')),
    el('h4', {}, 'Palavras que aparecem por aqui'),
    el('p', { class: 'suave' }, 'Previsto: planejado. Aprovado: autorizado no orçamento. Pago: dinheiro que saiu. Contrato: acordo para um serviço. Aditivo: mudança nesse acordo. Lacuna: informação que falta.'),
    el('p', { style: 'font-size:15px' }, 'Por que um registro de cidadão (2) fica acima de uma fala oficial (1)? Porque o 2 tem prova que dá para conferir (foto, peso, data) e o 1 não tem nenhuma. Dados com 3 ou 1 barra aparecem com o aviso "divulgado sem documentação de origem". Nível 0 não entra nas contas.'),

    h3('ajuda-numeros', 'O que foi consultado'),
    el('p', {}, 'Os números abaixo são contados a partir dos arquivos do projeto, nunca digitados à mão.'),
    el('div', { class: 'numeros-grandes' }, nums),

    h3('ajuda-funciona', 'Como funciona por dentro'),
    el('h4', {}, '1. Onde a ferramenta sabe consultar'),
    el('ul', {},
      el('li', {}, 'API aberta, sem chave: SICONFI (Tesouro Nacional), alguns Tribunais de Contas dos estados, PNCP, Receita Federal (via minhareceita.org e brasilapi.com.br), TCU, CEMADEN.'),
      el('li', {}, 'Download: Diário Oficial do município, CEIS e CNEP (CGU), PNTP/ATRICON, tabelas oficiais de preço.'),
      el('li', {}, 'O que já foi consultado para esta cidade está no painel Fontes, com a data.'),
      el('li', {}, 'Consulta manual com captcha (não contornamos): CNIA (CNJ), punidos pelo Tribunal de Contas do estado, CNDT (TST) e junta comercial.'),
      el('li', {}, 'O que nenhum sistema publica vira pedido de informação.')),
    el('h4', {}, '2. Como conferimos'),
    el('p', {}, 'Cada dado tem uma ficha com o valor, a fonte, o trecho copiado da fonte, a data de publicação e a de consulta. Exemplo: uma meta de reciclagem que está na lei, mas sem o método, recebe 3 barras.'),
    el('h4', {}, '3. Como cruzamos'),
    el('ul', {},
      el('li', {}, 'Contratado × pago (Diário Oficial × Tribunal de Contas).'),
      el('li', {}, 'Custo declarado × soma dos contratos (taxa do lixo).'),
      el('li', {}, 'Datas da situação da empresa × datas do contrato (integridade).'),
      el('li', {}, 'Chuva × ocorrências × lixo por local (alagamentos). Só existe correlação quando há dado dos dois lados.')),
    h3('ajuda-calculos', '4. Como calculamos'),
    el('p', {}, 'Duas linhas que nunca se misturam: ', el('strong', {}, 'quanto a cidade gasta'), ' (só selo 4) e ', el('strong', {}, 'quanto disso é evitável'), ' (estimativa com mínimo, provável e máximo). A faixa total é a soma dos mínimos e a soma dos máximos.'),
    el('ol', {}, C.ETAPAS.map((e) => el('li', {}, el('strong', {}, e.nome), ': ', el('span', { class: 'mono' }, e.formula), e.semPreco ? ' (sem números documentados)' : ''))),
    el('p', {}, 'A estimativa só existe dentro da calculadora (Dominó). Ela usa apenas números da própria cidade, com documento. O que a cidade não publica (quantidades, preços, a parte dos recicláveis que dava para recuperar) começa vazio: você preenche e vê a conta mudar. Preço de tabela de outra cidade não entra sozinho na conta.'),
    el('h4', {}, '5. O que não fazemos'),
    el('p', {}, 'Não estimamos sem fonte, não acusamos, não contornamos captcha e não publicamos dados pessoais.'),
    el('h4', {}, '6. Como repetir na sua cidade'),
    el('p', {}, 'Tudo o que é da cidade fica numa pasta própria (cidades/<cidade>/). O código é o mesmo. Veja a skill (', el('code', {}, 'skill/SKILL.md'), ', na cópia do projeto) e o passo a passo em ', el('a', { href: '#replicar' }, 'Faça na sua cidade'), '.'),
    el('h4', {}, '7. Por que é seguro usar e copiar'),
    el('p', {}, el('a', { href: '#ajuda/seguranca' }, 'Veja o bloco Segurança.')),

    h3('ajuda-glossario', 'Glossário'),
    el('dl', {},
      el('dt', {}, el('strong', { style: 'font-weight:500' }, 'Falha documental')), el('dd', {}, 'Um documento que deveria ser público não foi publicado, ou foi publicado sem as informações necessárias. Exemplo: uma meta de coleta que não informa de onde vem o lixo.'),
      el('dt', {}, el('strong', { style: 'font-weight:500' }, 'Lacuna de transparência')), el('dd', {}, 'Uma informação de interesse público que não está disponível ao cidadão, nem no portal nem em resposta a pedido de informação.'),
      el('dt', {}, el('strong', { style: 'font-weight:500' }, 'Diligência não documentada')), el('dd', {}, 'Uma verificação obrigatória por lei, como a consulta a cadastros de empresas punidas antes de contratar, que não tem registro público de ter sido feita. Não quer dizer que não foi feita; quer dizer que não foi possível comprovar.'),
      el('dt', {}, el('strong', { style: 'font-weight:500' }, 'Gasto × evitável')), el('dd', {}, 'Gasto é o que a cidade paga, com documento. Evitável é a parte que se gastaria a menos com prevenção: é estimativa, com a conta aberta.'),
      el('dt', {}, el('strong', { style: 'font-weight:500' }, 'Processo × condenação × sanção')), el('dd', {}, 'Processo em andamento ainda não foi julgado. Condenação é decisão da Justiça. Sanção é punição registrada por um órgão (por exemplo, no CEIS).'),
      el('dt', {}, el('strong', { style: 'font-weight:500' }, 'Consta / nada consta')), el('dd', {}, 'O termo exato que a fonte devolve numa consulta de cadastro.')),

    h3('ajuda-seguranca', 'Por que é seguro usar e copiar'),
    el('ol', {},
      el('li', {}, el('strong', {}, 'Tudo vem de fonte pública. '), 'A lei obriga a publicação (Constituição, art. 5º, XXXIII, e art. 37; Lei de Acesso à Informação; Lei de Responsabilidade Fiscal; Lei 14.133/2021). Cada número tem link.'),
      el('li', {}, el('strong', {}, 'Documentos oficiais podem ser copiados. '), 'Atos oficiais não têm direito autoral (Lei 9.610/1998, art. 8º, IV).'),
      el('li', {}, el('strong', {}, 'Fatos, não culpados. '), 'A página usa o termo exato de cada registro, como "consta no cadastro", "processo em andamento" ou "não publicado". Nunca diz "fraude" nem atribui intenção.'),
      el('li', {}, el('strong', {}, 'Direito de resposta. '), 'Quem for citado pode responder, e quem publica a página deve mostrar a resposta junto do dado.'),
      el('li', {}, el('strong', {}, 'Sem dados pessoais desnecessários. '), 'Não há CPF, endereço nem vida privada (LGPD, art. 7º, §3º).'),
      el('li', {}, el('strong', {}, 'Erros são corrigidos. '), 'Cada correção fica registrada com data.'),
      el('li', {}, el('strong', {}, 'Para quem vai divulgar: '), 'compartilhe o número com o link da fonte, use as frases da própria página, não acrescente acusações e cite o Fiscaliza Cidades (licença CC BY 4.0). Quem publica responde pelo que escreve.'),
      el('li', {}, el('strong', {}, 'Ponto de atenção: '), 'discurso de ódio, discriminação e perseguição são crimes (Lei 7.716/1989; STF, ADO 26). Calúnia, difamação e injúria também (Código Penal, arts. 138 a 140).')),

    h3('ajuda-pedido', 'Faça você mesmo um pedido de informação'),
    el('p', {}, 'Qualquer pessoa pode pedir, de graça e sem dizer o motivo. O passo a passo e os modelos prontos, com botão de copiar, estão na seção ', el('a', { href: '#pedido' }, 'Faça você mesmo um pedido'), '.'),

    h3('ajuda-explicacoes', 'Outras explicações úteis'),
    el('ul', {},
      el('li', {}, el('strong', {}, 'Empenhado, liquidado e pago: '), '"empenhado" é o dinheiro reservado, "liquidado" é o serviço conferido e "pago" é o dinheiro que saiu de fato. A página usa o pago.'),
      el('li', {}, el('strong', {}, 'PPA, LDO e LOA: '), 'o PPA é o plano de 4 anos, a LDO traz as metas do ano seguinte e a LOA é o orçamento com valores. Meta não é gasto.'),
      el('li', {}, el('strong', {}, 'Contrato, aditamento e emergencial: '), 'aditamento muda prazo ou valor. Emergencial é a contratação sem licitação por até 1 ano, em situação de urgência (Lei 14.133, art. 75, VIII).'),
      el('li', {}, el('strong', {}, 'CEIS e CNEP: '), 'cadastros nacionais de empresas punidas. Uma sanção pode valer só para o órgão que a aplicou.'),
      el('li', {}, el('strong', {}, 'Por que alguns números aparecem como faixa: '), 'quando não há documento, a página mostra o mínimo e o máximo possíveis, e não um número "chutado".')),

    h3('ajuda-documentos', 'Documentos enviados por moradores'),
    el('p', {}, 'Quanto mais documentos, mais completa fica a conta: muita coisa só sai por pedido formal. Antes de entrar, cada documento passa por uma régua de autenticidade, com o mesmo desenho do selo:'),
    el('ul', {},
      el('li', {}, el('strong', {}, '4 · Autenticado: '), 'tem assinatura digital ICP-Brasil ou um código de verificação que abre o mesmo documento no site oficial.'),
      el('li', {}, el('strong', {}, '3 · Origem confirmada: '), 'o protocolo existe e o e-mail veio de endereço oficial.'),
      el('li', {}, el('strong', {}, '2 · Coerente: '), 'o conteúdo bate com o Diário Oficial, o PNCP ou o TCE.'),
      el('li', {}, el('strong', {}, '1 · Só enviado: '), 'fica guardado, mas não entra nas contas.'),
      el('li', {}, el('strong', {}, '0 · Recusado: '), 'tem sinais de edição.')),
    el('p', {}, 'Para conferir uma assinatura digital você mesmo, use o ', link('https://validar.iti.gov.br', 'validador oficial do ITI'), '. A régua diz se o documento é da prefeitura; o selo diz quanto cada número dentro dele é comprovado.'),
    el('p', { class: 'cartao' }, 'Esta página não tem formulário nem upload. Os documentos vão para a IA do projeto, que confere a origem, tarja dados pessoais, cataloga e atualiza os dados; o número muda na página. A forma de envio ainda está sendo definida.'),

    h3('ajuda-privacidade', 'Proteção de dados pessoais (LGPD)'),
    el('ul', {},
      el('li', {}, 'A plataforma nunca divulga dados pessoais. Antes de publicar um documento, nome, CPF, RG, endereço, telefone, e-mail e assinatura são substituídos por uma tarja. A informação é apagada do arquivo, não só pintada por cima.'),
      el('li', {}, 'O original, sem tarja, fica só com quem pediu a informação.'),
      el('li', {}, 'Empresas aparecem com nome e CNPJ, porque a LGPD protege só pessoas físicas, e contratos públicos são públicos por lei.'),
      el('li', {}, 'Sócios de empresas: os nomes não são repetidos aqui. A página mostra um link para o cadastro oficial da Receita Federal.'),
      el('li', {}, 'Microempreendedor individual (MEI) e empresário individual: a página mostra só a qualificação e o valor do contrato, com o nome e o CNPJ tarjados.'),
      el('li', {}, 'Servidores públicos: aparece o cargo, não o nome.')),
    el('p', {}, el('a', { href: 'privacidade.html' }, 'Privacidade e dados (LGPD): a página completa →')),
    el('p', {}, el('a', { href: '#fontes' }, 'Ver todas as fontes →')));
}
