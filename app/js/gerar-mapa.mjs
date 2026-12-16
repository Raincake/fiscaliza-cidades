// gerar-mapa.mjs — monta cidades/<cidade>/mapas/alagamentos.json a partir das cópias das APIs
// guardadas em cidades/<cidade>/fontes/apis/ (nada é digitado à mão). Ver docs/ALAGAMENTOS.md.
// Uso: node app/js/gerar-mapa.mjs <cidade>
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cidade = process.argv[2]; if (!process.argv[2]) { console.error('Uso: node app/js/gerar-mapa.mjs <cidade>'); process.exit(1); }
const pasta = join(raiz, 'cidades', cidade);
const apis = join(pasta, 'fontes', 'apis');
const config = JSON.parse(readFileSync(join(pasta, 'config.json'), 'utf8'));
const ler = (nome) => (existsSync(join(apis, nome)) ? JSON.parse(readFileSync(join(apis, nome), 'utf8')) : null);
// Camada vazia: diz o que falta só quando uma lacuna, com prova, aponta para ela ("mapa": "ocorrencias" ou "lixo_por_local" em falhas-documentais.json).
const lista = (nome) => (existsSync(join(pasta, nome)) ? JSON.parse(readFileSync(join(pasta, nome), 'utf8')) : []);
const falhas = lista('falhas-documentais.json').filter((f) => !f.resolvida_em), pedidos = new Set(lista('pedidos.json').map((p) => p.id));
const vazia = (titulo, camada, pedido, falta) => ({ titulo, itens: [], falta: falta || falhas.find((f) => f.mapa === camada)?.falta || 'Ainda sem documento desta cidade.', pedido: pedidos.has(pedido) ? pedido : null });
const dataArquivo = (nome) => (existsSync(join(apis, nome)) ? statSync(join(apis, nome)).mtime.toISOString().slice(0, 10) : null);

// Drenagem mapeada no OpenStreetMap (Overpass): só elementos de drenagem com centro.
const osmNome = `osm_${cidade}_drenagem_lixo.json`;
const osm = ler(osmNome);
const drenagem = (osm?.elements || [])
  .filter((e) => e.tags?.waterway && e.center)
  .map((e) => ({ lat: +e.center.lat.toFixed(5), lon: +e.center.lon.toFixed(5), tipo: e.tags.tunnel === 'culvert' ? 'bueiro' : 'vala', osm: `https://www.openstreetmap.org/${e.type}/${e.id}` }));

// Pluviômetros do CEMADEN no município (acumulados no momento da cópia).
const cem = ler(`cem_getJson2_${config.uf}.json`) || [];
const num = (v) => (v === '-' || v === null || v === undefined ? null : Number(v));
const pluviometros = cem.filter((x) => String(x.codibge) === String(config.ibge)).map((x) => ({
  id: x.idestacao, nome: x.nomeestacao, acc24: num(x.acc24hr), acc72: num(x.acc72hr), leitura: x.datahoraUltimovalor,
}));
// Coordenadas: só das estações com série horária copiada (o arquivo por estação traz latitude e longitude).
for (const p of pluviometros) {
  const h = ler(`cem_horario_${p.id}.json`);
  if (h?.estacao) { p.lat = h.estacao.latitude; p.lon = h.estacao.longitude; }
}

const saida = {
  cidade, gerado_em: new Date().toISOString().slice(0, 10),
  aviso: 'Gerado por app/js/gerar-mapa.mjs a partir de cidades/<cidade>/fontes/apis/. Não editar à mão.',
  camadas: {
    drenagem: {
      titulo: 'Drenagem mapeada no OpenStreetMap', itens: drenagem,
      fonte: { titulo: 'OpenStreetMap, consulta Overpass (dados ODbL)', url: 'https://www.openstreetmap.org/copyright', consultado_em: osm?.osm3s?.timestamp_osm_base?.slice(0, 10) || dataArquivo(osmNome) },
    },
    pluviometros: {
      titulo: 'Pluviômetros do CEMADEN', itens: pluviometros,
      fonte: { titulo: 'CEMADEN, pluviômetros por UF (JSON público, não é API oficial)', url: 'https://resources.cemaden.gov.br/graficos/interativo/getJson2.php?uf=' + config.uf, consultado_em: dataArquivo(`cem_getJson2_${config.uf}.json`) },
    },
    ocorrencias: vazia('Ocorrências de alagamento', 'ocorrencias', 'P5'),
    lixo_por_local: vazia('Lixo recolhido pela prefeitura, por local', 'lixo_por_local', 'P3'),
    risco_oficial: vazia('Áreas de risco e suscetibilidade (bases oficiais)', 'risco_oficial', 'P5', config.mapa?.risco_falta || 'Ainda sem documento: as camadas oficiais de risco desta cidade ainda não foram conferidas.'),
  },
};

mkdirSync(join(pasta, 'mapas'), { recursive: true });
writeFileSync(join(pasta, 'mapas', 'alagamentos.json'), JSON.stringify(saida, null, 1) + '\n');
console.log(`mapas/alagamentos.json: ${drenagem.length} pontos de drenagem, ${pluviometros.length} pluviômetros (${pluviometros.filter((p) => p.lat).length} com coordenada).`);
