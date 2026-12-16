// gerar-areas.mjs — monta cidades/<cidade>/areas.json: quanto foi pago em cada área e subárea, por ano.
// Lê as cópias do SICONFI (DCA, Anexo I-E) em cidades/<cidade>/fontes/siconfi/. Uso: node app/js/gerar-areas.mjs <cidade>
// Confere duas somas: áreas = despesa sem repasses internos; subáreas = área. Se não bater, para e avisa.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const cidade = process.argv[2];
if (!cidade) { console.error('Uso: node app/js/gerar-areas.mjs <cidade>'); process.exit(1); }
const pasta = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'cidades', cidade);
const fontes = join(pasta, 'fontes', 'siconfi');
const areas = new Map(), total = {}, internas = {}, anos = [];
let ibge = null;
for (const arq of readdirSync(fontes).filter((n) => /^dca_I-E_\d{4}\.json$/.test(n)).sort()) {
  const ano = arq.match(/(\d{4})/)[1];
  anos.push(ano);
  for (const i of JSON.parse(readFileSync(join(fontes, arq), 'utf8')).items) {
    if (i.coluna !== 'Despesas Pagas') continue;
    ibge = i.cod_ibge;
    if (i.conta.startsWith('Despesas Exceto')) total[ano] = i.valor;
    if (i.conta === 'Despesas Intraorçamentárias') internas[ano] = i.valor;
    const a = i.conta.match(/^(\d\d) - (.+)/), s = i.conta.match(/^(\d\d)\.(\d+) - (.+)/) || i.conta.match(/^FU(\d\d)() - (.+)/);
    const area = (id) => areas.get(id) || areas.set(id, { id, nome: '', v: {}, f: new Map() }).get(id);
    if (a) { area(a[1]).nome = a[2]; area(a[1]).v[ano] = i.valor; }
    if (s) { const id = `${s[1]}.${s[2] || 'demais'}`, m = area(s[1]).f; if (!m.has(id)) m.set(id, { id, nome: s[2] ? s[3] : 'Outros gastos da área', v: {} }); m.get(id).v[ano] = i.valor; }
  }
  const soma = [...areas.values()].reduce((x, a) => x + (a.v[ano] || 0), 0);
  if (Math.abs(soma - total[ano]) > 1) { console.error(`${cidade} ${ano}: a soma das áreas (${soma}) não bate com o total (${total[ano]}).`); process.exit(1); }
  for (const a of areas.values()) { const d = (a.v[ano] || 0) - [...a.f.values()].reduce((x, f) => x + (f.v[ano] || 0), 0); if (Math.abs(d) > 1) { console.error(`${cidade} ${ano}: subáreas de ${a.nome} não somam o total da área (diferença ${d}).`); process.exit(1); } }
}
const peso = (x) => Object.values(x.v).reduce((s, v) => s + v, 0);
const lista = [...areas.values()].map((a) => ({ ...a, f: [...a.f.values()].sort((x, y) => peso(y) - peso(x)) })).sort((x, y) => peso(y) - peso(x));
writeFileSync(join(pasta, 'areas.json'), JSON.stringify({
  fonte: { titulo: 'SICONFI · DCA, Anexo I-E, despesas pagas', orgao: 'Tesouro Nacional, com dados enviados pela prefeitura', url: `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca?an_exercicio=${anos.at(-1)}&no_anexo=DCA-Anexo%20I-E&id_ente=${ibge}` },
  forca: 4, anos, total, internas, areas: lista,
}) + '\n');
console.log(`${cidade}: ${lista.length} áreas, ${lista.reduce((s, a) => s + a.f.length, 0)} subáreas, ${anos[0]} a ${anos.at(-1)}. Somas conferidas.`);
