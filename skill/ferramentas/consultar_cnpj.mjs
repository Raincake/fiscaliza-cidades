// consultar_cnpj.mjs: confere os CNPJs de uma cidade e grava cidades/<cidade>/cadastro.json, que a tela Empresas lê.
// Uso: node skill/ferramentas/consultar_cnpj.mjs <cidade>                 consulta todos os CNPJs de empresas.json
//      node skill/ferramentas/consultar_cnpj.mjs <cidade> <cnpj> …        consulta só estes
//        Nos dois casos: procura as filiais da empresa e busca punições (CEIS e CNEP) pelos 8 primeiros caracteres do CNPJ.
//      … <cidade> --confirmar <cnpj> --situacao suspensa --desde AAAA-MM-DD   grava o que uma PESSOA leu no site da Receita
//      … <cidade> --revisado <cnpj>                                       alguém viu a mudança de situação e acertou os textos
// O que ele faz: valida os dígitos; consulta a cópia aberta do cadastro; se for filial, acha a matriz pelos 8 primeiros
// caracteres (a matriz nem sempre é a 0001); guarda situação, endereço, data e fonte. Só usa o Node, sem instalar nada.
// Matriz e filial são a mesma empresa: punição ou irregularidade de uma filial aparece como da empresa, dizendo em qual filial.
// Filial que a empresa fechou por vontade própria não é problema: fica "Fechada" e não vira alerta nem fato.
// Situação ruim NUNCA é gravada em cadastro.json sem a conferência de uma pessoa: fica "Em verificação",
// e o que a cópia diz fica só em fontes/integridade/, neste computador. Nome de sócio, telefone e e-mail não são guardados.
// Empresa de uma pessoa só (MEI, empresário individual): guarda apenas a cidade, sem nome nem CNPJ.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { limpar, valido, completar, formatar, cnpjsDe, consultaOficial, raizDe, titulo, EM_VERIFICACAO, FECHADA } from '../../app/js/cnpj.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2), opcao = (n) => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1] || ''; };
const sair = (t) => { console.error(t); process.exit(1); };
const cidade = args[0], base = join(raiz, 'cidades', cidade || '');
if (!cidade || cidade.startsWith('-') || !existsSync(join(base, 'empresas.json'))) sair('Uso: node skill/ferramentas/consultar_cnpj.mjs <cidade> [cnpj…]');
const ler = (p, vazio) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : vazio);
const gravar = (p, d) => writeFileSync(p, JSON.stringify(d, null, 1) + '\n');
const arqCad = join(base, 'cadastro.json'), arqEmp = join(base, 'empresas.json'), pasta = join(base, 'fontes', 'integridade'), arqConf = join(pasta, 'conferencias.json');
mkdirSync(pasta, { recursive: true });
const cad = ler(arqCad, { cnpjs: {} }), empresas = ler(arqEmp, []), conf = ler(arqConf, {});
const d0 = new Date(), hoje = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, '0')}-${String(d0.getDate()).padStart(2, '0')}`;
const br = (d) => (d ? d.split('-').reverse().join('/') : 'data não informada');
const frase = (s) => s[0].toUpperCase() + s.slice(1).toLowerCase();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const cidadeBR = (d) => `${d.municipio}-${d.uf}`;
const copiaDe = (n) => { const l = readdirSync(pasta).filter((x) => x.startsWith(`cadastro-${n}-`)).sort(); return l.length ? ler(join(pasta, l.at(-1))) : null; };

/** Chave em cadastro.json: o CNPJ. Empresa de uma pessoa só fica pelo id, porque o CNPJ dela se confunde com a pessoa. */
const idDe = (n) => empresas.find((e) => limpar(e.cnpj) === n)?.id;
const entrada = (n) => cad.cnpjs[n] || cad.cnpjs[idDe(n)];
const cnpjDaChave = (k) => (valido(k) ? k : limpar(empresas.find((e) => e.id === k)?.cnpj));

/** Situação que pode aparecer na página. A conferência só vale enquanto a cópia disser o mesmo que dizia naquele dia. */
function aplicar(n, d) {
  const x = entrada(n); if (!x) return;
  const c = conf[n], chave = `${d.descricao_situacao_cadastral} ${d.data_situacao_cadastral}`;
  if (c && c.copia === chave) Object.assign(x, { situacao: c.situacao, situacao_em: c.desde, conferencia: { em: c.em, por: 'uma pessoa, no site da Receita', url: consultaOficial(n) } });
  else if (d.descricao_situacao_cadastral === 'ATIVA') Object.assign(x, { situacao: 'Ativa', situacao_em: d.data_situacao_cadastral, conferencia: null });
  else if (x.tipo === 'filial' && d.fechamento_voluntario) Object.assign(x, { situacao: FECHADA, situacao_em: d.data_situacao_cadastral, conferencia: null });
  else Object.assign(x, { situacao: EM_VERIFICACAO, situacao_em: null, conferencia: null });
}
/** Acerta, em empresas.json, a verificação "Situação na Receita" de cada CNPJ: data nova se está ativa, espera se não está. */
function acertarVerificacoes() {
  const s = cad.sancoes;
  if (s) for (const e of empresas) {
    const v = (e.verificacoes ||= []).find((y) => /ceis/i.test(y.verificacao)) || (e.verificacoes.push({ verificacao: 'Sanções (CEIS e CNEP)' }), e.verificacoes.at(-1));
    const l = cnpjsDe([e]).flatMap((n) => (s.raizes[raizDe(n)] || []).map((r) => ({ ...r, dona: n })));
    const contado = v.resultado === 'registro' && l.every((r) => v.texto.includes(r.processo) && v.texto.includes(br(r.inicio)) && entrada(r.cnpj)?.tipo === 'matriz');
    Object.assign(v, { fonte: `CGU, dados abertos (arquivos de ${br(s.edicao)})`, url: s.urls[l[0]?.cadastro === 'CNEP' ? 1 : 0], data: s.consultado_em, resultado: l.length ? 'registro' : 'nada consta' });
    if (!l.length) v.texto = 'Nada consta no CEIS nem no CNEP para a matriz e todas as filiais (busca pelos 8 primeiros dígitos do CNPJ).';
    else if (!contado) v.texto = l.map((r) => { const x = entrada(r.cnpj); return `${r.dona === limpar(e.cnpj) ? '' : `${titulo(entrada(r.dona)?.razao_social)}: `}consta no ${r.cadastro}: ${r.categoria}, por ${r.orgao}, processo ${r.processo || 'não informado'}, de ${br(r.inicio)} a ${r.fim ? br(r.fim) : 'data não informada'}${r.fim && r.fim < hoje ? ' (prazo já vencido)' : ''}. Abrangência: ${r.abrangencia || 'não informada'}. Registrada na ${x?.tipo === 'filial' ? `filial de ${titulo(x.endereco.municipio)}-${x.endereco.uf} (${formatar(r.cnpj)})` : 'matriz'}.`; }).join(' ').replace(/^./, (a) => a.toUpperCase());
  }
  for (const e of empresas) for (const v of e.verificacoes || []) {
    const x = /situação na receita/i.test(v.verificacao) && entrada(limpar((v.url || '').split('/').pop())); if (!x) continue;
    v.data = x.consultado_em;
    if (x.situacao === EM_VERIFICACAO) Object.assign(v, { resultado: 'em verificação', texto: 'Em verificação. Falta uma pessoa conferir no site da Receita.' });
    else if (x.conferencia && v.resultado === 'em verificação') Object.assign(v, { resultado: x.situacao === 'Ativa' ? 'nada consta' : 'registro', texto: `${x.situacao} desde ${br(x.situacao_em)}. Conferida por uma pessoa no site da Receita em ${br(x.conferencia.em)}.` });
  }
  gravar(arqEmp, empresas);
}
function terminar() {
  cad.cnpjs = Object.fromEntries(Object.entries(cad.cnpjs).sort(([a], [b]) => (a < b ? -1 : 1)));
  cad.aviso = 'Gerado por skill/ferramentas/consultar_cnpj.mjs. Não edite à mão.';
  gravar(arqCad, cad); acertarVerificacoes();
  const falta = Object.entries(cad.cnpjs).filter(([, x]) => x.situacao === EM_VERIFICACAO);
  if (falta.length) {
    console.log('\nFALTA UMA PESSOA CONFERIR no site da Receita (tem captcha; a IA não abre nem contorna):');
    for (const [k, x] of falta) { const n = cnpjDaChave(k), d = copiaDe(n); console.log(`  · ${x.razao_social || 'empresa de uma pessoa só'} · ${formatar(n)} · a cópia diz: ${d?.descricao_situacao_cadastral} desde ${br(d?.data_situacao_cadastral)}\n    ${consultaOficial(n)}`); }
    console.log(`  Depois da resposta da pessoa: node skill/ferramentas/consultar_cnpj.mjs ${cidade} --confirmar <cnpj> --situacao <como está lá> --desde AAAA-MM-DD`);
  }
}

if (args.includes('--confirmar')) {
  const n = limpar(opcao('--confirmar')), s = opcao('--situacao'), desde = opcao('--desde'), d = copiaDe(n);
  if (!d || !entrada(n)) sair(`Consulte ${n} antes de confirmar.`);
  if (!/^(ativa|suspensa|inapta|baixada|nula)$/i.test(s || '') || !/^\d{4}-\d\d-\d\d$/.test(desde || '')) sair('Diga --situacao (ativa, suspensa, inapta, baixada ou nula) e --desde AAAA-MM-DD, como a pessoa leu no site da Receita.');
  if (s.toUpperCase() !== d.descricao_situacao_cadastral || desde !== d.data_situacao_cadastral) console.log(`ATENÇÃO: a cópia diz ${d.descricao_situacao_cadastral} desde ${br(d.data_situacao_cadastral)}. Vale o site da Receita.`);
  conf[n] = { situacao: frase(s), desde, em: hoje, copia: `${d.descricao_situacao_cadastral} ${d.data_situacao_cadastral}` };
  gravar(arqConf, conf); aplicar(n, d); terminar();
  console.log(`${formatar(n)}: ${frase(s)} desde ${br(desde)}, conferida por uma pessoa em ${br(hoje)}. Acerte os textos e rode as travas.`);
  process.exit(0);
}
if (args.includes('--revisado')) {
  const n = limpar(opcao('--revisado')); if (!entrada(n)) sair(`${n} não está em cadastro.json.`);
  delete entrada(n).mudanca; gravar(arqCad, cad); console.log(`${formatar(n)}: mudança revisada.`); process.exit(0);
}

const FONTES = [['Receita Federal, cópia aberta em minhareceita.org', (n) => `https://minhareceita.org/${n}`], ['Receita Federal, cópia aberta em brasilapi.com.br', (n) => `https://brasilapi.com.br/api/cnpj/v1/${n}`]];
/** Cadastro de um CNPJ. null = não existe. Se nenhuma fonte responder, para tudo: falta de resposta não é "não existe". */
async function consultar(n) {
  for (const [fonte, url] of FONTES) for (let t = 0; t < 3; t++) {
    await espera(300 + t * 2500);
    let r; try { r = await fetch(url(n), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(25000) }); } catch { continue; }
    if (r.status === 404) return null;
    if (!r.ok) continue;
    const d = await r.json().catch(() => null);
    if (d && limpar(d.cnpj) === n && d.descricao_situacao_cadastral && [1, 2].includes(Number(d.identificador_matriz_filial))) return { d, fonte, url: url(n) };
  }
  return sair(`Sem resposta para ${formatar(n)}. Nada foi gravado. Tente mais tarde.`);
}
async function acharMatriz(n, limite = 60) {
  for (let i = 1; i <= limite; i++) { const m = completar(n.slice(0, 8) + String(i).padStart(4, '0')); if (m === n) continue; const r = await consultar(m); if (Number(r?.d.identificador_matriz_filial) === 1) return [m, r]; }
  return null;
}
/** Empresário individual (2135), atividades de pessoa física (grupo 4), EIRELI e MEI: o endereço pode ser a casa da pessoa. */
const umaPessoa = (d) => d.opcao_pelo_mei === true || /^(2135|2305|2313|4\d{3})$/.test(String(d.codigo_natureza_juridica));

const pedidos = args.slice(1).filter((a) => !a.startsWith('--')).map(limpar), lista = pedidos.length ? pedidos : cnpjsDe(empresas);
const ruins = lista.filter((n) => !valido(n));
if (ruins.length) sair(`CNPJ com dígito errado: ${ruins.map((n) => (n.length === 14 ? formatar(n) : n)).join(', ')}. Confira no documento. Nada foi gravado.`);
const edicao = await fetch('https://minhareceita.org/updated', { signal: AbortSignal.timeout(20000) }).then((r) => r.json()).then((x) => x.message).catch(() => null);
const lidos = new Map(), filiais = new Set();
for (const n of lista) {
  const r = await consultar(n); if (!r) sair(`${formatar(n)} não existe no cadastro. Confira no documento. Nada foi gravado.`);
  let matriz = null;
  if (Number(r.d.identificador_matriz_filial) === 2) { const m = await acharMatriz(n); if (m) { matriz = m[0]; lidos.set(m[0], { ...m[1], matriz: null }); } }
  lidos.set(n, { ...r, matriz });
}
// Filiais: anda pelos números 0001, 0002… e para depois de 5 seguidos sem registro.
for (const r of new Set(lista.map(raizDe))) {
  const dela = [...lidos].find(([k, v]) => raizDe(k) === r && Number(v.d.identificador_matriz_filial) === 1)?.[0];
  for (let i = 1, vazios = 0; i <= 200 && vazios < 5; i++) {
    const n = completar(r + String(i).padStart(4, '0')); if (lidos.has(n)) { vazios = 0; continue; }
    const x = await consultar(n); if (!x) { vazios++; continue; }
    vazios = 0; lidos.set(n, { ...x, matriz: Number(x.d.identificador_matriz_filial) === 2 ? dela || null : null }); filiais.add(n);
  }
}
// Punições: arquivos abertos da CGU, do dia mais novo que existir. Ficam em _brutos/cgu/, que não vai para lugar nenhum.
const iso = (t) => (/^\d\d\/\d\d\/\d{4}$/.test(t || '') ? t.split('/').reverse().join('-') : null);
async function baixarCGU() {
  const bruto = join(raiz, '_brutos', 'cgu'); mkdirSync(bruto, { recursive: true });
  for (let k = 0; k < 12; k++) {
    const dia = new Date(d0 - k * 864e5).toISOString().slice(0, 10).replace(/-/g, ''), saida = [], urls = [];
    for (const t of ['CEIS', 'CNEP']) {
      const url = `https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/${t.toLowerCase()}/${dia}_${t}.zip`, p = join(bruto, `${dia}_${t}.zip`);
      if (!existsSync(p)) { const r = await fetch(url, { signal: AbortSignal.timeout(90000) }).catch(() => null); if (!r?.ok) break; writeFileSync(p, Buffer.from(await r.arrayBuffer())); }
      saida.push([t, descompactar(readFileSync(p))]); urls.push(url);
    }
    if (saida.length === 2) return { edicao: `${dia.slice(0, 4)}-${dia.slice(4, 6)}-${dia.slice(6)}`, saida, urls };
  }
  return sair('Os arquivos CEIS e CNEP não responderam. Nada foi gravado. Tente mais tarde.');
}
/** Primeiro arquivo de um zip, em latin1. */
function descompactar(b) {
  const f = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), c = b.readUInt32LE(f + 16), o = b.readUInt32LE(c + 42), ini = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28), dado = b.subarray(ini, ini + b.readUInt32LE(c + 20));
  return (b.readUInt16LE(c + 10) ? inflateRawSync(dado) : dado).toString('latin1');
}
function linhasCSV(t) {
  const l = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (aspas) { if (x === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += x; } else if (x === '"') aspas = true; else if (x === ';') { linha.push(campo); campo = ''; } else if (x === '\n') { linha.push(campo.replace(/\r$/, '')); l.push(linha); linha = []; campo = ''; } else campo += x; }
  if (campo || linha.length) l.push([...linha, campo]);
  return l;
}
const cgu = await baixarCGU(), raizes = Object.fromEntries([...new Set(lista.map(raizDe))].map((r) => [r, []]));
for (const [t, txt] of cgu.saida) {
  const [cab, ...ls] = linhasCSV(txt), col = (re) => { const i = cab.findIndex((h) => re.test(h)); if (i < 0) sair(`O arquivo ${t} mudou: falta a coluna ${re}. Nada foi gravado.`); return i; };
  const C = { tipo: col(/^TIPO DE PESSOA/), cnpj: col(/^CPF OU CNPJ/), processo: col(/^N.MERO DO PROCESSO/), categoria: col(/^CATEGORIA/), inicio: col(/^DATA IN.CIO/), fim: col(/^DATA FINAL/), abrangencia: col(/^ABRA/), orgao: col(/^.RG.O SANCIONADOR/) };
  if (ls.length < 500) sair(`O arquivo ${t} veio incompleto (${ls.length} linhas). Nada foi gravado.`);
  for (const l of ls) { const n = limpar(l[C.cnpj]); if (l[C.tipo] !== 'J' || !raizes[raizDe(n)]) continue;
    raizes[raizDe(n)].push({ cadastro: t, cnpj: n, processo: l[C.processo].trim(), categoria: l[C.categoria].trim().toLowerCase(), inicio: iso(l[C.inicio]), fim: iso(l[C.fim]), abrangencia: l[C.abrangencia].trim(), orgao: l[C.orgao].trim() }); }
  console.log(`${t} de ${br(cgu.edicao)}: ${ls.length} registros lidos`);
}
for (const n of new Set(Object.values(raizes).flat().map((r) => r.cnpj))) if (!lidos.has(n)) { const x = await consultar(n); if (x) lidos.set(n, { ...x, matriz: null }); }
for (const [n, v] of lidos) if (Number(v.d.identificador_matriz_filial) === 2 && !v.matriz) v.matriz = [...lidos].find(([k, y]) => raizDe(k) === raizDe(n) && Number(y.d.identificador_matriz_filial) === 1)?.[0] || null;
cad.sancoes = { edicao: cgu.edicao, consultado_em: hoje, urls: cgu.urls, raizes: { ...(cad.sancoes?.raizes || {}), ...raizes } };
if (pedidos.length) console.log('Só estes CNPJs foram consultados. Antes de publicar, rode sem CNPJ para atualizar todos.');
const punidos = new Set(Object.values(raizes).flat().map((r) => r.cnpj)), contagem = new Map();
for (const [n, { d, fonte, url, matriz }] of lidos) {
  d.fechamento_voluntario = Number(d.identificador_matriz_filial) === 2 && d.descricao_situacao_cadastral === 'BAIXADA' && /ENCERRAMENTO.*VOLUNTARIA/i.test(d.descricao_motivo_situacao_cadastral || '');
  // Filial que ninguém citou e está ativa ou foi fechada pela empresa só entra na contagem.
  if (filiais.has(n) && !punidos.has(n) && (d.descricao_situacao_cadastral === 'ATIVA' || d.fechamento_voluntario)) { const k = raizDe(n), c = contagem.get(k) || { ativas: 0, fechadas: 0 }; c[d.fechamento_voluntario ? 'fechadas' : 'ativas']++; contagem.set(k, c); delete cad.cnpjs[n]; continue; }
  const so1 = umaPessoa(d), antes = entrada(n), dono = empresas.find((e) => limpar(e.cnpj) === n);
  const end = so1 ? { municipio: d.municipio, uf: d.uf } : { logradouro: [d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(' '), numero: d.numero, complemento: d.complemento, bairro: d.bairro, municipio: d.municipio, uf: d.uf, cep: String(d.cep || '').replace(/\D/g, '').padStart(8, '0') };
  const x = { razao_social: so1 ? null : d.razao_social, tipo: Number(d.identificador_matriz_filial) === 1 ? 'matriz' : 'filial', matriz, uma_pessoa: so1, abertura: d.data_inicio_atividade, endereco: end, consultado_em: hoje, edicao: fonte.includes('minhareceita') ? edicao : null, fonte, url: so1 ? null : url };
  // Cópia local: só os campos usados. Nada de sócio, telefone ou e-mail.
  const guardar = { cnpj: n, ...x, fechamento_voluntario: d.fechamento_voluntario, descricao_situacao_cadastral: d.descricao_situacao_cadastral, data_situacao_cadastral: d.data_situacao_cadastral, motivo: d.descricao_motivo_situacao_cadastral, natureza_juridica: d.natureza_juridica, capital_social: d.capital_social, cnae_fiscal_descricao: d.cnae_fiscal_descricao, cnaes_secundarios: d.cnaes_secundarios };
  gravar(join(pasta, `cadastro-${n}-${hoje}.json`), guardar);
  delete cad.cnpjs[n]; cad.cnpjs[so1 && dono ? dono.id : n] = x; aplicar(n, d);
  if (antes?.mudanca) x.mudanca = antes.mudanca;
  else if (antes && antes.situacao !== EM_VERIFICACAO && antes.situacao !== x.situacao) x.mudanca = { de: antes.situacao, para: x.situacao, em: hoje };
  if (so1 && !dono?.tarjar) console.log(`ATENÇÃO: ${formatar(n)} é empresa de uma pessoa só. Ponha "tarjar": true em empresas.json.`);
  console.log(`${formatar(n)} · ${x.razao_social || 'empresa de uma pessoa só'} · ${x.tipo}${matriz ? ` (matriz ${formatar(matriz)})` : ''} · ${x.situacao} · ${cidadeBR(d)}`);
  if (x.tipo === 'filial' && !matriz) console.log('  ATENÇÃO: é filial e a matriz não foi achada. Procure o CNPJ da matriz no contrato.');
}
for (const [r, c] of contagem) console.log(`Filiais de ${cad.cnpjs[[...lidos.keys()].find((n) => raizDe(n) === r && cad.cnpjs[n])]?.razao_social || r}: ${c.ativas} ativa(s), ${c.fechadas} fechada(s) pela empresa.`);
for (const r of Object.values(raizes).flat()) console.log(`PUNIÇÃO: ${formatar(r.cnpj)} · ${r.cadastro} · ${r.categoria} · ${r.orgao} · ${br(r.inicio)} a ${r.fim ? br(r.fim) : '—'} · ${r.abrangencia}`);
// O CNPJ da base tem de ser o do contrato ou do pagamento. Procura nas cópias guardadas em fontes/.
const textos = []; (function anda(p) { for (const n of readdirSync(p)) { const q = join(p, n), s = statSync(q); if (s.isDirectory()) anda(q); else if (/\.(json|csv|txt|html|xml)$/.test(n) && p !== pasta && s.size < 4e7) textos.push(readFileSync(q, 'utf8')); } })(join(base, 'fontes'));
textos.push(...['precos', 'dados'].map((n) => JSON.stringify(ler(join(base, `${n}.json`), []))));
for (const e of empresas) {
  const n = limpar(e.cnpj); if (!n || !lista.includes(n)) continue;
  if (!textos.some((t) => t.includes(n) || t.includes(formatar(n)))) console.log(`CONFIRA: ${e.nome_curto || e.razao_social} (${formatar(n)}) não aparece nos contratos e pagamentos guardados em fontes/ (PDF não é lido aqui). Veja o CNPJ no documento.`);
  const outros = [...new Set(textos.flatMap((t) => [...t.matchAll(new RegExp(`\\b${n.slice(0, 8)}[0-9]{6}\\b`, 'g'))].map((m) => m[0])))].filter((m) => m !== n && valido(m));
  if (outros.length) console.log(`CONFIRA: ${e.nome_curto || e.razao_social} também aparece nos documentos como ${outros.map(formatar).join(', ')}. Veja qual CNPJ assina e recebe.`);
}
terminar();
