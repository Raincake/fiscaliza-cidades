// Grava em cidades/<cidade>/empresas.json as atividades (CNAE) de cada empresa, lidas da cópia mais nova do cadastro
// (cadastro-<cnpj>-<data>.json, em fontes/integridade/). A ligação é feita só pelo CNPJ completo.
// Antes, rode node skill/ferramentas/consultar_cnpj.mjs <cidade>. Situação, matriz ou filial e endereço ficam em cadastro.json.
// Uso: node app/js/gerar-atividades.mjs <cidade>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { limpar } from './cnpj.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cidade = process.argv[2]; if (!process.argv[2]) { console.error('Uso: node app/js/gerar-atividades.mjs <cidade>'); process.exit(1); }
const base = join(raiz, 'cidades', cidade);
const arquivo = join(base, 'empresas.json');
const empresas = JSON.parse(readFileSync(arquivo, 'utf8'));
const copias = readdirSync(join(base, 'fontes', 'integridade')).filter((n) => /^cadastro-[0-9A-Z]{14}-[\d-]{10}\.json$/.test(n)).sort();
for (const e of empresas) {
  if (e.tarjar) { delete e.atividades; continue; }
  const cnpj = limpar(e.cnpj);
  const copia = copias.findLast((n) => n.startsWith(`cadastro-${cnpj}-`));
  if (!copia) { console.warn(`sem cópia do cadastro: ${e.id} (${cnpj})`); continue; }
  const d = JSON.parse(readFileSync(join(base, 'fontes', 'integridade', copia), 'utf8'));
  if (limpar(d.cnpj) !== cnpj) throw new Error(`CNPJ não bate em ${copia}`);
  e.atividades = {
    principal: d.cnae_fiscal_descricao,
    secundarias: (d.cnaes_secundarios || []).filter((c) => c.codigo).map((c) => c.descricao),
    abertura: d.abertura,
    fonte: d.fonte,
    url: d.url,
    consultado_em: d.consultado_em,
  };
  console.log(e.id, '·', d.cnae_fiscal_descricao, '+', e.atividades.secundarias.length);
}
writeFileSync(arquivo, JSON.stringify(empresas, null, 1) + '\n');
