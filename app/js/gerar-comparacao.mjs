// gerar-comparacao.mjs — monta cidades/<cidade>/comparacao.json com até 2 cidades vizinhas.
// A comparação vem DEPOIS do trabalho completo na cidade principal: a IA coleta as vizinhas no fim,
// pela mesma fonte e o mesmo período (SICONFI, DCA Anexo I-E, despesa paga), e grava as cópias em
// cidades/<cidade>/fontes/comparacao/dca_I-E_<ano>_<ibge>.json. Nada é digitado à mão.
// Uso: node app/js/gerar-comparacao.mjs <cidade> <ibge-1> <ibge-2> [--ano=AAAA]
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [cidade, ...vizinhas] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!cidade) { console.error('Uso: node app/js/gerar-comparacao.mjs <cidade> <ibge-1> <ibge-2> [--ano=AAAA]'); process.exit(1); }
if (vizinhas.length > 2) { console.error('No máximo 2 cidades vizinhas.'); process.exit(1); }
const pasta = join(raiz, 'cidades', cidade);
const config = JSON.parse(readFileSync(join(pasta, 'config.json'), 'utf8'));
// Sem --ano, vale o ano mais novo que a cidade principal já enviou ao Tesouro.
const ANO = Number((process.argv.find((a) => a.startsWith('--ano=')) || '').slice(6)) || Math.max(...readdirSync(join(pasta, 'fontes', 'siconfi')).map((n) => Number(n.match(/^dca_I-E_(\d{4})\.json$/)?.[1] || 0)));
const url = (ibge) => `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca?an_exercicio=${ANO}&id_ente=${ibge}&no_anexo=DCA-Anexo%20I-E`;

function ler(ibge) {
  const p = ibge === config.ibge ? join(pasta, 'fontes', 'siconfi', `dca_I-E_${ANO}.json`) : join(pasta, 'fontes', 'comparacao', `dca_I-E_${ANO}_${ibge}.json`);
  if (!existsSync(p)) throw new Error(`Falta a cópia do SICONFI para ${ibge}: ${p}`);
  const d = JSON.parse(readFileSync(p, 'utf8'));
  return d.items || d;
}

// Indicadores: os mesmos códigos de função/subfunção para todas as cidades.
const INDICADORES = [
  { id: 'total', rotulo: 'Despesa total paga', conta: /^Despesas Exceto Intraorçamentárias$/ },
  { id: 'saude', rotulo: 'Saúde', conta: /^10 - / },
  { id: 'educacao', rotulo: 'Educação', conta: /^12 - / },
  { id: 'urbanismo', rotulo: 'Urbanismo', conta: /^15 - / },
  { id: 'servicos_urbanos', rotulo: 'Serviços urbanos (limpeza e manutenção)', conta: /^15\.452 - / },
  { id: 'saneamento', rotulo: 'Saneamento', conta: /^17 - / },
  { id: 'comunicacao', rotulo: 'Comunicação social', conta: /^04\.131 - / },
  { id: 'defesa_civil', rotulo: 'Defesa Civil', conta: /^06\.182 - / },
];

// População: estimativa do IBGE do mesmo ano do gasto. O relatório do Tesouro costuma repetir a do ano anterior;
// ela só entra se o IBGE não tiver estimativa daquele ano, e o arquivo diz qual das duas foi usada.
let POP = null;
{
  const r = await fetch(`https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/${ANO}/variaveis/9324?localidades=N6%5B${[config.ibge, ...vizinhas].join(',')}%5D`).then((x) => x.json());
  POP = Object.fromEntries((r[0]?.resultados[0]?.series || []).map((s) => [s.localidade.id, Number(s.serie[ANO]) || null]));
}

function cidadeDados(ibge) {
  const itens = ler(ibge);
  const pagos = itens.filter((x) => x.coluna === 'Despesas Pagas');
  const nome = itens[0].instituicao.replace(/^Prefeitura Municipal de /, '').replace(/ - [A-Z]{2}$/, '');
  const pop = POP?.[ibge] || itens[0].populacao;
  const valores = {};
  for (const ind of INDICADORES) {
    const linha = pagos.find((x) => ind.conta.test(x.conta));
    valores[ind.id] = linha ? { valor: Math.round(linha.valor * 100) / 100, conta: linha.conta } : { valor: null, conta: null };
  }
  const v = (k) => valores[k].valor;
  const derivados = {
    total_por_habitante: v('total') && pop ? Math.round(v('total') / pop) : null,
    servicos_urbanos_por_habitante: v('servicos_urbanos') && pop ? Math.round(v('servicos_urbanos') / pop) : null,
    comunicacao_por_defesa_civil: v('comunicacao') && v('defesa_civil') ? Math.round(v('comunicacao') / v('defesa_civil')) : null,
  };
  return { ibge: String(ibge), nome, populacao: pop, populacao_fonte: POP?.[ibge] ? `IBGE, estimativa de ${ANO}` : 'Tesouro, no relatório enviado pela prefeitura', valores, derivados, fonte: { titulo: `SICONFI · DCA ${ANO}, Anexo I-E (despesa paga por função) · ${nome}`, url: url(ibge) } };
}

const cidades = [config.ibge, ...vizinhas].map(cidadeDados);
const saida = {
  cidade, ano: ANO, gerado_em: new Date().toISOString().slice(0, 10),
  aviso: 'Gerado por app/js/gerar-comparacao.mjs a partir das cópias do SICONFI. Não editar à mão.',
  regra: 'No máximo 2 cidades vizinhas, coletadas no fim do processo, com a mesma fonte e o mesmo período.',
  forca: 4,
  populacao_fonte: [...new Set(cidades.map((c) => c.populacao_fonte))].join('; '),
  indicadores: INDICADORES.map(({ id, rotulo }) => ({ id, rotulo })),
  cidades,
  extras: config.comparacao_extras || [], // quadros que só valem para estas cidades ficam no config da principal
};
writeFileSync(join(pasta, 'comparacao.json'), JSON.stringify(saida, null, 1) + '\n');
for (const c of cidades) console.log(`${c.nome}: pop. ${c.populacao} · total R$ ${c.valores.total.valor} · ${c.derivados.total_por_habitante}/hab`);
