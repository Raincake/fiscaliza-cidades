// Grava em cidades/<cidade>/empresas.json as atividades (CNAE) de cada empresa, lidas das cópias
// minhareceita-<cnpj>.json guardadas em fontes/. A ligação é feita só pelo CNPJ completo.
// Uso: node app/js/gerar-atividades.mjs <cidade>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cidade = process.argv[2]; if (!process.argv[2]) { console.error('Uso: node app/js/gerar-atividades.mjs <cidade>'); process.exit(1); }
const base = join(raiz, 'cidades', cidade);
const arquivo = join(base, 'empresas.json');
const empresas = JSON.parse(readFileSync(arquivo, 'utf8'));
const copias = readdirSync(join(base, 'fontes'), { recursive: true }).filter((n) => /minhareceita-\d{14}\.json$/.test(n));
for (const e of empresas) {
  if (e.tarjar) { delete e.atividades; continue; }
  const cnpj = e.cnpj.replace(/\D/g, '');
  const copia = copias.find((n) => n.endsWith(`minhareceita-${cnpj}.json`));
  if (!copia) { console.warn(`sem cópia do cadastro: ${e.id} (${cnpj})`); continue; }
  const d = JSON.parse(readFileSync(join(base, 'fontes', copia), 'utf8'));
  if (String(d.cnpj).replace(/\D/g, '') !== cnpj) throw new Error(`CNPJ não bate em ${copia}`);
  const receita = e.verificacoes.find((v) => /receita/i.test(v.verificacao));
  e.atividades = {
    principal: d.cnae_fiscal_descricao,
    secundarias: (d.cnaes_secundarios || []).filter((c) => c.codigo).map((c) => c.descricao),
    situacao: d.descricao_situacao_cadastral,
    abertura: d.data_inicio_atividade,
    fonte: 'Receita Federal via minhareceita.org',
    url: `https://minhareceita.org/${cnpj}`,
    consultado_em: receita?.data || null,
  };
  console.log(e.id, '·', d.cnae_fiscal_descricao, '+', e.atividades.secundarias.length);
}
writeFileSync(arquivo, JSON.stringify(empresas, null, 1) + '\n');
