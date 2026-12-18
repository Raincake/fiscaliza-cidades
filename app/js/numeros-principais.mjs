// numeros-principais.mjs — os big numbers de uma cidade, calculados no Node a partir dos JSON dela.
// São os mesmos da História e de Compartilhar (compartilhar.js › principais): quanto custa, R$ por tonelada,
// o que chama atenção e o que falta. Cada vídeo em videos/videos.json guarda esses números em "numeros";
// assim dá para saber quando regravar.
// Uso: node app/js/numeros-principais.mjs <cidade>   (imprime o JSON para colar em videos.json)
import { vigentes } from './validade.js';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './calculo.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PADRAO = ['contrato_coleta', 'contrato_destinacao', 'contrato_seletiva', 'contrato_limpeza_emergencial'];

export function numerosPrincipais(cidade) {
  const pasta = join(raiz, 'cidades', cidade);
  const ler = (n) => (existsSync(join(pasta, n)) ? JSON.parse(readFileSync(join(pasta, n), 'utf8')) : null);
  const config = ler('config.json'), dados = ler('dados.json') || [], fatos = vigentes(ler('fatos.json')), falhas = vigentes(ler('falhas-documentais.json'));
  const idx = C.indexar(dados);
  const n = {};
  try { n.gasto = C.brlCurto(C.somarGasto(idx, config.contratos?.length ? config.contratos : PADRAO)).replace(' milhões', ' mi'); } catch { /* sem os contratos */ }
  const t = C.precoTonelada(idx);
  if (t) n.tonelada = t.numero;
  const rz = C.razoes(idx)?.at(-1);
  if (rz) n.razao = `${rz.razao}×`;
  else {
    const id = config.historia?.fato || fatos.find((f) => f.tema === 'gastos' && f.numero_destaque)?.id || fatos.find((f) => f.numero_destaque)?.id;
    const f = fatos.find((x) => x.id === id);
    if (f) n[f.id] = f.numero_destaque;
  }
  n.lacunas = String(falhas.length);
  return n;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('Uso: node app/js/numeros-principais.mjs <cidade>'); process.exit(1); }
  console.log(JSON.stringify(numerosPrincipais(process.argv[2])));
}
