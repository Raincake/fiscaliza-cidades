// publicar.mjs — gera a pasta site/, a única que vai ao ar. Tudo o que está nela é público, e nada fora dela é preciso.
// Serve igual para hospedagem própria (envie o conteúdo de site/) e para o GitHub Pages (.github/workflows/publicar.yml).
// Cada cidade de cidades/indice.json vira uma página estática com os dados embutidos no HTML:
//   a cidade principal fica na raiz (/), as outras em /<cidade>/ (ex.: /ubatuba/, /sao-sebastiao/).
// Só entra o que a página precisa: nada de pastas internas (as que começam com _), docs, .md, cópias de fontes ou scripts .mjs.
//
// Uso:  node publicar.mjs [cidade-principal] [--url https://endereco-publico/]
// Antes de gerar, roda as travas (skill/ferramentas/conferir.mjs). Se uma falhar, site/ fica como estava.
// Não edite site/ à mão: a pasta é refeita a cada vez.
import { readFileSync, writeFileSync, mkdirSync, rmSync, renameSync, cpSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { numerosPrincipais } from './app/js/numeros-principais.mjs';
import { vigentes } from './app/js/validade.js';
import { limpar, formatar } from './app/js/cnpj.js';
import { TEXTOS } from './app/js/temas-textos.js';

const raiz = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const pedida = (args.find((a) => !a.startsWith('--') && !/^https?:/.test(a)) || '').toLowerCase();
const iUrl = args.indexOf('--url');
const urlBase = iUrl >= 0 ? args[iUrl + 1].replace(/\/?$/, '/') : null;
const pronta = join(raiz, 'site');
const saida = join(raiz, '_site-novo'); // só troca site/ no fim: se algo falhar no meio, a pasta que já existe continua inteira
const lerJSON = (p) => JSON.parse(readFileSync(p, 'utf8'));

// Cidades: as do índice que têm pasta com config.json. A principal vai para a raiz.
const indiceOriginal = existsSync(join(raiz, 'cidades', 'indice.json')) ? lerJSON(join(raiz, 'cidades', 'indice.json')) : { cidades: [] };
let cidades = (indiceOriginal.cidades || []).filter((c) => existsSync(join(raiz, 'cidades', c.cidade, 'config.json')));
const principal = pedida || (cidades.find((c) => c.principal) || cidades[0] || {}).cidade;
if (!cidades.some((c) => c.cidade === principal)) cidades.unshift({ cidade: principal, principal: true });
cidades = cidades.map((c) => ({ ...c, principal: c.cidade === principal, pasta: c.cidade === principal ? '' : `${c.cidade}/` }));
for (const c of cidades) if (urlBase) c.url_publica = urlBase + c.pasta;
if (!principal) { console.error('Nenhuma cidade em cidades/indice.json. Comece por skill/subskills/configurar.md.'); process.exit(1); }
if (spawnSync('node', [join(raiz, 'skill', 'ferramentas', 'conferir.mjs')], { stdio: 'inherit' }).status !== 0) { console.error('\nNada foi gerado: corrija o que as travas acusaram.'); process.exit(1); }
const indicePublico = { cidades: cidades.map(({ cidade, nome, uf, principal: p, prototipo, url_publica }) => ({ cidade, nome, uf, principal: p, prototipo, url_publica })) };

// 0. Regra (2026-11-24): o vídeo de cada cidade parte dos big numbers dela. Se os números principais mudaram
//    e o vídeo não foi regravado, nada é gerado. Cidade sem vídeo pode ser publicada. Ver docs/VIDEOS-COMPARTILHAR.md.
const semVideo = [];
for (const c of cidades) {
  const pv = join(raiz, 'cidades', c.cidade, 'videos', 'videos.json');
  const lista = existsSync(pv) ? vigentes(lerJSON(pv)?.videos) : [];
  if (!lista.length) { console.log(`${c.cidade}: sem vídeo-resumo (opcional).`); continue; }
  const atual = JSON.stringify(numerosPrincipais(c.cidade));
  if (!lista.some((v) => JSON.stringify(v.numeros) === atual)) semVideo.push(`${c.cidade}: números atuais ${atual}`);
}
if (semVideo.length) {
  console.error('Vídeo-resumo desatualizado. Regrave com os números de hoje ou tire-o de videos.json antes de publicar:');
  for (const l of semVideo) console.error('  · ' + l);
  console.error('  Como: docs/VIDEOS-COMPARTILHAR.md.');
  console.error('  e registre em videos.json com "numeros": $(node app/js/numeros-principais.mjs <cidade>).');
  process.exit(1);
}

rmSync(saida, { recursive: true, force: true });
mkdirSync(saida, { recursive: true });

// 1. App e páginas, uma vez na raiz. O JS e o CSS ficam numa pasta com versão (o servidor guarda esses arquivos
//    no navegador por anos; pasta nova a cada publicação = todo mundo recebe a versão nova).
const versao = 'v-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
const ok = (o) => { const n = o.split('/').pop(); return n !== 'design-system.html' && !n.endsWith('.mjs') && !n.endsWith('.md') && !n.startsWith('_') && !n.startsWith('.'); };
for (const d of ['js', 'css']) cpSync(join(raiz, 'app', d), join(saida, versao, d), { recursive: true, filter: ok });
if (existsSync(join(raiz, '404.html'))) {
  writeFileSync(join(saida, '404.html'), readFileSync(join(raiz, '404.html'), 'utf8').split('data-ir="app/').join('data-ir="'));
}
// Endereços antigos (/app/…) levam à raiz, mantendo o #trecho.
mkdirSync(join(saida, 'app'), { recursive: true });
writeFileSync(join(saida, 'app', 'index.html'), '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=../"><title>Fiscaliza Cidades</title></head><body><a href="../">Abrir o Fiscaliza Cidades</a><script>location.replace("../" + location.hash)</script></body></html>\n');

const ARQUIVOS = ['config', 'dados', 'fatos', 'falhas-documentais', 'pedidos', 'empresas', 'cadastro', 'taxa', 'contagem', 'mapas/alagamentos', 'comparacao', 'precos', 'areas'];

// Trava dos temas: só "pronto" vai ao ar. "em revisão" vira "na fila" (só o nome, sem número) e o arquivo dele não é copiado.
// Só a pessoa responsável pelo projeto muda um tema para "pronto", em cidades/<cidade>/temas.json. Fichas de nível 1 ou 0 também ficam de fora.
function temasPublicos(cidade) {
  const p = join(raiz, 'cidades', cidade, 'temas.json');
  if (!existsSync(p)) return null;
  const temas = lerJSON(p), arquivos = {}, segurados = [];
  delete temas.estados;
  for (const g of temas.grupos) g.temas = g.temas.map((t) => {
    const arq = t.arquivo && join(raiz, 'cidades', cidade, t.arquivo);
    if (t.estado !== 'pronto' || (t.arquivo && !existsSync(arq))) { if (t.estado !== 'na fila') segurados.push(t.nome); return { id: t.id, nome: t.nome, estado: 'na fila' }; }
    if (arq) {
      const d = lerJSON(arq);
      delete d.estado;
      d.fichas = d.fichas.filter((f) => (f.forca ?? 0) >= 2).map(({ verificado_por, fonte: { arquivo_local, ...fonte }, ...f }) => ({ ...f, fonte }));
      arquivos[t.arquivo.replace(/\.json$/, '')] = d;
    }
    return t;
  });
  return { temas, arquivos, segurados };
}
// Os mesmos indicadores das outras cidades, para comparar no gráfico: só os que entram na pergunta, só de temas prontos.
function vizinhasDe(cidade, publicos) {
  const saida = {};
  for (const c of cidades) {
    const x = c.cidade !== cidade && publicos[c.cidade];
    if (!x) continue;
    saida[c.cidade] = { nome: c.nome, temas: {} };
    for (const t of x.temas.grupos.flatMap((g) => g.temas).filter((z) => z.arquivo)) saida[c.cidade].temas[t.id] = Object.fromEntries(x.arquivos[t.arquivo.replace(/\.json$/, '')].fichas.filter((f) => TEXTOS[t.id]?.itens[f.id]).map((f) => [f.id, { valor: f.valor, serie: f.serie }]));
  }
  return saida;
}
// Empresa de uma pessoa só ("tarjar": true): nome e CNPJ se confundem com a pessoa. Saem dos arquivos, não só da tela.
let segredos = [];
function tarjarDados(cidade, dados) {
  segredos = [];
  for (const e of (dados.empresas || []).filter((x) => x.tarjar)) {
    const n = limpar(e.cnpj);
    segredos.push(...[n, n && formatar(n), e.razao_social, e.nome_curto].filter((s) => s && s.length > 3));
    for (const k of ['razao_social', 'nome_curto', 'cnpj', 'qsa_url', 'atividades']) delete e[k];
    for (const v of e.verificacoes || []) if (n && limpar(v.url).includes(n)) v.url = null;
    for (const x of [...(dados.precos?.compras || []), ...(dados.precos?.pagamentos || [])]) if (x.empresa === e.id || (n && limpar(x.cnpj) === n)) { x.empresa = e.id; delete x.cnpj; }
    if (n && dados.cadastro?.cnpjs?.[n]) { const { razao_social, url, ...resto } = dados.cadastro.cnpjs[n]; delete dados.cadastro.cnpjs[n]; dados.cadastro.cnpjs[e.id] = { ...resto, endereco: { municipio: resto.endereco.municipio, uf: resto.endereco.uf } }; }
    if (n && dados.cadastro?.sancoes?.raizes?.[n.slice(0, 8)]) delete dados.cadastro.sancoes.raizes[n.slice(0, 8)];
  }
}
const publicos = Object.fromEntries(cidades.map((c) => [c.cidade, temasPublicos(c.cidade)]));
const gerado = new Date().toISOString();
const resumo = [];
const paginas = [];

for (const c of cidades) {
  const pastaCidade = join(raiz, 'cidades', c.cidade);
  const destino = join(saida, c.pasta);
  const pre = c.pasta ? '../' : '';
  mkdirSync(destino, { recursive: true });

  // 2. Dados da cidade: só os JSON que a página lê.
  const dados = {};
  for (const nome of ARQUIVOS) {
    const p = join(pastaCidade, nome + '.json');
    if (!existsSync(p)) continue;
    dados[nome] = ['fatos', 'falhas-documentais', 'pedidos', 'empresas'].includes(nome) ? vigentes(lerJSON(p)) : lerJSON(p); // item vencido nem entra na cópia
  }
  tarjarDados(c.cidade, dados);
  if (publicos[c.cidade]) Object.assign(dados, { temas: publicos[c.cidade].temas, ...publicos[c.cidade].arquivos });
  // Sem "Orçamento e contas" pronto, a divisão por área também espera.
  if (!dados['temas/orcamento']) delete dados.areas;
  if (c.url_publica) dados.config.url_publica = c.url_publica;
  if (existsSync(join(pastaCidade, 'videos', 'videos.json'))) {
    dados['videos/videos'] = lerJSON(join(pastaCidade, 'videos', 'videos.json'));
    for (const v of dados['videos/videos']?.videos || []) {
      if (!existsSync(join(pastaCidade, 'videos', v.arquivo))) continue;
      mkdirSync(join(destino, 'cidades', c.cidade, 'videos'), { recursive: true });
      cpSync(join(pastaCidade, 'videos', v.arquivo), join(destino, 'cidades', c.cidade, 'videos', v.arquivo));
    }
  }
  for (const [nome, valor] of Object.entries(dados)) {
    mkdirSync(dirname(join(destino, 'cidades', c.cidade, nome + '.json')), { recursive: true });
    writeFileSync(join(destino, 'cidades', c.cidade, nome + '.json'), JSON.stringify(valor, null, 1) + '\n');
  }
  dados.indice = indicePublico;
  dados.vizinhas = vizinhasDe(c.cidade, publicos);

  // 3. Mídia da cidade (vídeo do Sobre, quadro, imagem de compartilhamento).
  for (const m of [dados.config.video, dados.config.poster, dados.config.og_image].filter(Boolean)) {
    if (existsSync(join(raiz, m))) { mkdirSync(dirname(join(destino, m)), { recursive: true }); cpSync(join(raiz, m), join(destino, m)); }
  }

  // 4. Páginas: index com os dados embutidos e a privacidade, apontando para o JS/CSS com versão.
  const assets = (t) => t.split('href="css/').join(`href="${pre}${versao}/css/`).split('src="js/').join(`src="${pre}${versao}/js/`).split("from './js/").join(`from './${pre}${versao}/js/`);
  let html = assets(readFileSync(join(raiz, 'app', 'index.html'), 'utf8'));
  // O <head> do app foi escrito para uma cidade (título, descrição, prévia nas redes, JSON-LD). Redes sociais não rodam
  // o JS, então cada cópia troca o nome no próprio HTML. Se a cidade não tem imagem própria, a legenda diz de onde ela é.
  const principalNome = cidades.find((x) => x.principal)?.nome, n = dados.config.nome_exibicao;
  {
    const [cabeca, corpo] = [html.slice(0, html.indexOf('</head>')), html.slice(html.indexOf('</head>'))];
    const altModelo = (cabeca.match(/<meta property="og:image:alt" content="([^"]*)"/) || [])[1];
    let novo = cabeca;
    for (const [de, para] of [['Fiscaliza Cidades: ', `Fiscaliza Cidades ${n}: `], ['a prefeitura usa', `a prefeitura de ${n} usa`], ['fornecedores da prefeitura,', `fornecedores da Prefeitura de ${n},`], ['"name":"Brasil"', `"name":"${n}, ${dados.config.uf}, Brasil"`]]) {
      if (!novo.includes(de)) { console.error(`${c.cidade}: o <head> do app não tem mais "${de}".`); process.exit(1); }
      novo = novo.split(de).join(para);
    }
    if (altModelo && n !== principalNome) novo = novo.replace(/(<meta property="og:image:alt" content=")[^"]*"/, `$1${(dados.config.og_image_alt || `${altModelo.replace(/\.$/, '')} (imagem de ${principalNome}, a cidade principal do projeto).`).replace(/"/g, '&quot;')}"`);
    html = novo + corpo;
  }
  for (const s of segredos) { const achou = JSON.stringify(dados).toLowerCase().includes(s.toLowerCase()); if (achou) { console.error(`${c.cidade}: o nome ou o CNPJ de uma empresa de uma pessoa só aparece em algum texto. Tire de lá antes de publicar. site/ ficou como estava.`); process.exit(1); } }
  const json = JSON.stringify(dados).replace(/</g, '\\u003c');
  html = html.replace(/<script type="module" src="[^"]*js\/main\.js"><\/script>/, (tag) =>
    `<meta name="fiscaliza:raiz" content="./">\n<meta name="fiscaliza:gerado" content="${gerado}">\n<script type="application/json" id="dados-embutidos">${json}</script>\n${tag}`);
  html = html.replace('content="../midia/', 'content="midia/');
  if (dados.config.url_publica) html = html.replace(/(<meta property="og:image" content=")midia\//, `$1${dados.config.url_publica}midia/`);
  html = html.replace(/href="\.\/" id="canonical"/, `href="${dados.config.url_publica || './'}" id="canonical"`);
  if (!html.includes('id="dados-embutidos"') || !html.includes('fiscaliza:raiz')) { console.error(`${c.cidade}: o index.html ficou sem os dados embutidos ou sem a raiz.`); process.exit(1); }
  writeFileSync(join(destino, 'index.html'), html);
  const priv = assets(readFileSync(join(raiz, 'app', 'privacidade.html'), 'utf8')).replace(/fetch\('\.\.\/cidades\/indice\.json'\)[^;]*?\/config\.json`\)\)/, `fetch('cidades/${c.cidade}/config.json')`);
  writeFileSync(join(destino, 'privacidade.html'), priv);
  paginas.push(`/${c.pasta}`);
  resumo.push(`${dados.config.nome_exibicao} (/${c.pasta}): ${dados.dados.length} fichas, ${(dados.fatos || []).length} fatos, ${(dados['falhas-documentais'] || []).length} lacunas, ${(dados.pedidos || []).length} pedidos, ${Object.keys(publicos[c.cidade]?.arquivos || {}).length} temas prontos além da limpeza${publicos[c.cidade]?.segurados.length ? ` (segurados: ${publicos[c.cidade].segurados.join(', ')})` : ''}${c.prototipo ? ' · protótipo' : ''}`);
}

// 5. Conferências: nada interno pode ter ido junto.
const tudo = [];
(function andar(d) { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? andar(p) : tudo.push(p.slice(saida.length + 1)); } })(saida);
const proibidos = tudo.filter((p) => p.endsWith('.md') || p.endsWith('.mjs') || p.split('/').some((s) => s.startsWith('_') || s.startsWith('.')));
if (proibidos.length) { console.error('Arquivos internos na cópia:', proibidos); process.exit(1); }
writeFileSync(join(saida, 'PUBLICACAO.txt'), [
  'Fiscaliza Cidades',
  `Gerado em ${gerado} por publicar.mjs. Esta pasta é refeita a cada publicação: não edite à mão. Versão do JS/CSS: ${versao}.`,
  ...resumo,
  `Arquivos: ${tudo.length + 1}. Google Analytics só fora do localhost, sem cookies.`,
].join('\n') + '\n');
rmSync(pronta, { recursive: true, force: true });
renameSync(saida, pronta);
console.log(`site/ pronta: ${tudo.length + 1} arquivos · páginas ${paginas.join(', ')}`);
