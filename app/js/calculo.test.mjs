// Rode com: node app/js/calculo.test.mjs
// Testa as contas com números inventados e confere as fichas de cada cidade de cidades/indice.json.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
import * as C from './calculo.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (p) => JSON.parse(readFileSync(join(raiz, p), 'utf8'));
let ok = 0;
function caso(nome, fn) {
  try { fn(); ok++; console.log('ok  ', nome); }
  catch (e) { console.error('FALHOU', nome, '\n   ', e.message); process.exitCode = 1; }
}
const ficha = (id, x) => ({ id, etiqueta: 'oficial', forca: 4, ...x });

caso('soma só fichas com selo 4', () => {
  const idx = C.indexar([ficha('a', { valor: 100.5 }), ficha('b', { valor: 200.25 }), ficha('c', { valor: 9, forca: 3 })]);
  assert.equal(C.somarGasto(idx, ['a', 'b']), 300.75);
  assert.throws(() => C.somarGasto(idx, ['c']));
});
caso('faixa sem valor provável usa o meio', () => {
  assert.deepEqual(C.trio({ min: 100, max: 300 }), { min: 100, provavel: 200, max: 300 });
  assert.deepEqual(C.trio({ valor: 5 }), { min: 5, provavel: 5, max: 5 });
  assert.equal(C.trio({}), null);
});
caso('sem dados, nenhuma etapa entra na conta', () => {
  assert.deepEqual(C.ETAPAS.filter((e) => C.ligadaPorPadrao(e, C.indexar([]))).map((e) => e.id), []);
});
caso('preço oficial da cidade entra sozinho; simulado é um valor só', () => {
  const idx = C.indexar([{ id: 'param_horas_hidrojato_ano', etiqueta: 'falta', forca: 0, valor: null }, ficha('preco_hidrojato_h', { min: 300, max: 500 })]);
  const e2 = C.ETAPAS.find((e) => e.id === 'e2');
  assert.deepEqual(C.calcularEtapa(e2, idx, { param_horas_hidrojato_ano: 10 }), { min: 3000, provavel: 4000, max: 5000 });
  assert.deepEqual(C.calcularEtapa(e2, idx, { param_horas_hidrojato_ano: 10, preco_hidrojato_h: 400 }), { min: 4000, provavel: 4000, max: 4000 });
});
caso('blocos de R$ 100 mil', () => {
  assert.deepEqual(C.blocos(250000), { inteiros: 2, fracao: 0.5 });
  assert.deepEqual(C.blocos(0), { inteiros: 0, fracao: 0 });
});
caso('formatação em português', () => {
  assert.equal(C.brl(1234.5), 'R$ 1.234,50');
  assert.equal(C.brlCurto(12340000), 'R$ 12,34 milhões');
  assert.equal(C.pct(0.0123, 2), '1,23%');
  assert.equal(C.diasEntre('2026-01-01', '2026-01-21'), 20);
});
caso('endereço guarda e lê a simulação', () => {
  const q = new URLSearchParams();
  C.ajustesParaURL({ param_t_difuso_ano: 150, outro_id: 3 }, q);
  assert.deepEqual(C.lerAjustes(C.ajustesDaURL(q)), { outro_id: 3, param_t_difuso_ano: 150 });
  assert.deepEqual(C.etapasDaURL('129'), ['e1', 'e2', 'e9']);
});

for (const { cidade, ibge } of ler('cidades/indice.json').cidades) {
  caso(`${cidade}: configuração e fichas`, () => {
    const cfg = ler(`cidades/${cidade}/config.json`);
    assert.equal(cfg.cidade, cidade);
    assert.match(String(cfg.ibge), /^\d{7}$/);
    if (ibge) assert.equal(String(cfg.ibge), String(ibge));
    const fichas = [...ler(`cidades/${cidade}/dados.json`)];
    for (const t of ler(`cidades/${cidade}/temas.json`).grupos.flatMap((g) => g.temas)) {
      if (!t.arquivo) continue;
      assert.ok(existsSync(join(raiz, 'cidades', cidade, t.arquivo)), `falta ${t.arquivo}`);
      fichas.push(...ler(`cidades/${cidade}/${t.arquivo}`).fichas);
    }
    assert.equal(new Set(fichas.map((f) => f.id)).size, fichas.length, 'há ids repetidos');
    for (const f of fichas) {
      assert.ok(f.fonte?.url && f.fonte?.trecho, `${f.id}: falta link ou trecho da fonte`);
      assert.ok(f.forca === null || (Number.isInteger(f.forca) && f.forca >= 0 && f.forca <= 4), `${f.id}: selo fora de 0 a 4`);
    }
  });
}
console.log(`\n${ok} casos ok${process.exitCode ? ', com falhas' : ''}.`);
