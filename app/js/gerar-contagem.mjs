// Gera cidades/<cidade>/contagem.json contando os arquivos de fonte guardados.
// Uso: node app/js/gerar-contagem.mjs <cidade>
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cidade = process.argv[2]; if (!process.argv[2]) { console.error('Uso: node app/js/gerar-contagem.mjs <cidade>'); process.exit(1); }
const base = join(raiz, 'cidades', cidade);
const fontes = join(base, 'fontes');
const cfg = JSON.parse(readFileSync(join(base, 'config.json'), 'utf8'));
const ls = (p) => (existsSync(p) ? readdirSync(p).filter((n) => !n.startsWith('.')) : []);
const itens = [];

const pdfs = ls(join(fontes, 'diario-oficial')).filter((n) => n.endsWith('.pdf'));
itens.push({ id: 'documentos', numero: pdfs.length, rotulo: 'documentos oficiais do Diário Oficial arquivados como prova', fonte: 'Diário Oficial do município' });

// Registros de despesa do Tribunal de Contas do estado, se houver a pasta local de dados brutos (fora do repositório).
const nomeTce = `TCE-${cfg.uf}`, tce = join(raiz, '_dados-brutos', cidade, nomeTce.toLowerCase());
const arqTce = ls(tce).filter((n) => n.endsWith('.json'));
if (arqTce.length) {
  let n = 0; const meses = [];
  for (const a of arqTce) {
    const d = JSON.parse(readFileSync(join(tce, a), 'utf8'));
    if (Array.isArray(d) && d.length) { n += d.length; meses.push(a.replace('.json', '')); }
  }
  meses.sort((a, b) => { const [ya, ma] = a.split('_').map(Number); const [yb, mb] = b.split('_').map(Number); return ya - yb || ma - mb; });
  itens.push({ id: 'tce', numero: n, rotulo: 'registros de despesa da prefeitura analisados', fonte: `${nomeTce}, API pública`, periodo: `${meses[0]} a ${meses[meses.length - 1]}`.replaceAll('_', '/') });
}

const sic = ls(join(fontes, 'siconfi')).filter((n) => n.endsWith('.json'));
itens.push({ id: 'siconfi', numero: sic.length, rotulo: 'anos de despesa por área', fonte: 'SICONFI / Tesouro Nacional', periodo: sic.map((n) => n.match(/\d{4}/)[0]).sort().join(', ') });

const csv = join(fontes, 'pncp', 'shows_pncp_prefeitura.csv');
if (existsSync(csv)) {
  const linhas = readFileSync(csv, 'utf8').trim().split('\n').length - 1;
  itens.push({ id: 'shows', numero: linhas, rotulo: 'contratos de shows e eventos encontrados', fonte: 'PNCP' });
}

const cem = join(fontes, 'apis', `cem_getJson2_${cfg.uf}.json`);
if (existsSync(cem)) {
  const d = JSON.parse(readFileSync(cem, 'utf8'));
  itens.push({ id: 'pluviometros', numero: d.filter((x) => String(x.codibge) === cfg.ibge).length, rotulo: 'pluviômetros monitorados na cidade', fonte: 'CEMADEN' });
}

// Tipos de checagem de integridade: linhas da tabela do checklist em docs/INTEGRIDADE.md.
const integ = join(raiz, 'docs', 'INTEGRIDADE.md');
if (existsSync(integ)) {
  const sec = readFileSync(integ, 'utf8').split(/\n## \d+\. Checklist/)[1]?.split('\n## ')[0] || '';
  itens.push({ id: 'checagens', numero: sec.split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l)).length, rotulo: 'tipos de checagem de integridade por empresa', fonte: 'Receita (dados abertos), CGU, TCU, PNCP' });
}

const out = { cidade, gerado_em: new Date().toISOString().slice(0, 10), itens };
writeFileSync(join(base, 'contagem.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out, null, 1));
