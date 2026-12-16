// calculo.js — fórmulas puras da página (sem DOM). Testadas por calculo.test.mjs (node).
// Regra do projeto: gasto (só selo 4) e evitável (estimativa com faixa) nunca se misturam.

export const BLOCO = 100000; // 1 bloco de pixel = R$ 100 mil

/** Índice de fichas por id. */
export function indexar(dados) {
  const m = new Map();
  // `param`: liga uma ficha da cidade (com o nome e o ano dela) ao parâmetro da calculadora, que é igual em todas.
  for (const f of dados) { m.set(f.id, f); if (f.param) m.set(f.param, f); }
  return m;
}

/** Soma o campo `valor` das fichas pedidas. Lança erro se faltar uma (melhor quebrar do que somar errado). */
export function somar(idx, ids) {
  let total = 0;
  for (const id of ids) {
    const f = idx.get(id);
    if (!f || typeof f.valor !== 'number') throw new Error(`ficha sem valor: ${id}`);
    total += f.valor;
  }
  return arred(total, 2);
}

/** Soma só se todas as fichas tiverem selo 4 (regra do gasto). */
export function somarGasto(idx, ids) {
  for (const id of ids) {
    const f = idx.get(id);
    if (!f || f.forca !== 4) throw new Error(`gasto só com selo 4: ${id}`);
  }
  return somar(idx, ids);
}

export function razao(a, b) {
  if (!b) return null;
  return a / b;
}

/** Variação relativa (depois − antes) / antes. */
export function variacao(antes, depois) {
  if (!antes) return null;
  return (depois - antes) / antes;
}

export function arred(n, casas = 0) {
  const p = 10 ** casas;
  return Math.round((n + Number.EPSILON) * p) / p;
}

/** Quantos blocos de R$ 100 mil cabem num valor (arredonda para cima a partir de qualquer fração visível). */
export function blocos(valor, unidade = BLOCO) {
  if (!valor || valor <= 0) return { inteiros: 0, fracao: 0 };
  const q = valor / unidade;
  const inteiros = Math.floor(q);
  return { inteiros, fracao: arred(q - inteiros, 3) };
}

/** Valor acumulado de um gasto anual desde `segundos` atrás (contador da abertura). */
export function acumulado(valorAnual, segundos) {
  return (valorAnual / (365 * 24 * 3600)) * segundos;
}

/** Trio {min, provavel, max} de uma ficha. Sem `provavel`, usa o meio da faixa. */
export function trio(f) {
  if (!f) return null;
  if (typeof f.valor === 'number') return { min: f.valor, provavel: f.valor, max: f.valor };
  if (typeof f.min === 'number' && typeof f.max === 'number') {
    const p = typeof f.provavel === 'number' ? f.provavel : (f.min + f.max) / 2;
    return { min: f.min, provavel: p, max: f.max };
  }
  return null; // sem documento
}

// ---------- O dominó (METODOLOGIA.md §3) ----------
// Cada etapa: parâmetros (ids de fichas em dados.json) e uma conta por cenário.
// `qtd` = parâmetro de quantidade (o que a prefeitura não documenta) e `preco` = preço de referência.
export const ETAPAS = [
  { id: 'e1', n: 1, nome: 'Recolher o lixo difuso', params: ['param_t_difuso_ano', 'coleta_destinacao_rs_t'],
    formula: 'R$ por tonelada (coleta + destinação) × toneladas de lixo difuso por ano',
    conta: (v) => v.param_t_difuso_ano * v.coleta_destinacao_rs_t },
  { id: 'e2', n: 2, nome: 'Desentupir bocas de lobo e redes', params: ['param_horas_hidrojato_ano', 'preco_hidrojato_h'],
    formula: 'R$ por hora de caminhão hidrojato × horas por ano',
    conta: (v) => v.param_horas_hidrojato_ano * v.preco_hidrojato_h },
  { id: 'e3', n: 3, nome: 'Obra emergencial (quebrar e refazer a boca de lobo)', params: ['param_intervencoes_ano', 'param_preco_intervencao'],
    formula: 'R$ por boca de lobo refeita × bocas de lobo refeitas por ano',
    conta: (v) => v.param_intervencoes_ano * v.param_preco_intervencao },
  { id: 'e4', n: 4, nome: 'Limpar valas, córregos e galerias', params: ['param_km_valas_ano', 'preco_valas_km'],
    formula: 'R$ por km limpo × km de valas e córregos limpos por ano',
    conta: (v) => v.param_km_valas_ano * v.preco_valas_km },
  { id: 'e5', n: 5, nome: 'Alagamento: casas e comércios', params: [], semPreco: true, pedido: 'P5',
    formula: 'domicílios afetados × dano médio × fração atribuível ao lixo' },
  { id: 'e6', n: 6, nome: 'Alagamento: bens públicos', params: [], semPreco: true, pedido: 'P5',
    formula: 'reparos de vias, equipamentos e horas extras' },
  { id: 'e7', n: 7, nome: 'Saúde', params: [], semPreco: true, pedido: 'P6',
    formula: 'casos de leptospirose e diarreia × custo SUS por caso' },
  { id: 'e8', n: 8, nome: 'Turismo (fora da soma)', params: [], semPreco: true, foraDaSoma: true, pedido: null,
    formula: 'turistas × % que evita lugar sujo × gasto médio' },
  { id: 'e9', n: 9, nome: 'Aterrar o que podia ser reciclado', params: ['reciclaveis_secos_mes', 'param_fracao_recuperavel', 'meta_reciclagem_ano', 'destinacao_rs_t'],
    formula: 'máx(0, recicláveis secos por mês × 12 × parte recuperável − meta de reciclagem) × R$ por tonelada de destinação',
    conta: (v) => Math.max(0, v.reciclaveis_secos_mes * 12 * v.param_fracao_recuperavel - v.meta_reciclagem_ano) * v.destinacao_rs_t },
];

/** Fichas com o ano no id (ex.: defesa_civil_pago_2025), do ano mais antigo ao mais novo. Nenhum ano fica escrito no código. */
export const porAno = (idx, prefixo) => [...idx.values()].filter((f) => f.id.startsWith(prefixo + '_') && /^\d{4}$/.test(f.id.slice(prefixo.length + 1)) && Number.isFinite(f.valor))
  .map((f) => ({ ano: f.id.slice(-4), f })).sort((a, b) => a.ano - b.ano);
/** Comunicação ÷ Defesa Civil, ano a ano. Só vale se o ano mais novo das duas contas for o mesmo. */
export function razoes(idx) {
  const com = porAno(idx, 'comunicacao_pago'), dc = porAno(idx, 'defesa_civil_pago').filter((x) => x.f.valor > 0);
  if (!com.length || com.at(-1).ano !== dc.at(-1)?.ano) return null;
  return dc.filter((d) => com.some((c) => c.ano === d.ano)).map((d) => { const c = com.find((x) => x.ano === d.ano).f; return { ano: d.ano, com: c, dc: d.f, razao: Math.round(razao(c.valor, d.f.valor)) }; }).slice(-4);
}

/** Só entra sozinho na conta o dado da própria cidade. Preço de referência de outro lugar (ex.: SIURB, de São Paulo)
 *  e premissa do projeto não contam: viram simulação, que a pessoa preenche na calculadora (regra de 2026-11-24). */
export function ehDaCidade(f) {
  return !!f && f.etiqueta !== 'referencia' && f.etiqueta !== 'estimativa';
}

/** Um parâmetro "falta" é o que a cidade não documenta: começa em 0 e só entra se a pessoa simular. */
export function ehFalta(f) {
  return !f || f.etiqueta === 'falta' || f.forca === 0 || !ehDaCidade(f);
}

/** De onde vem cada número da conta: 'cidade' (documento da própria cidade), 'simulado' (a pessoa preencheu) ou 'vazio'. */
export function origemParam(id, idx, ajustes = {}) {
  if (id in ajustes && Number.isFinite(ajustes[id])) return 'simulado';
  return ehFalta(idx.get(id)) ? 'vazio' : 'cidade';
}

/** Separa a conta das etapas ligadas em "documentado pela cidade" e "simulado por você" (opção C, 2026-11-24). */
export function separarOrigens(idx, ligadas, ajustes = {}) {
  const out = { cidade: [], simulado: [], vazio: [] };
  const vistos = new Set();
  for (const e of ETAPAS) {
    if (!ligadas.has(e.id) || e.semPreco) continue;
    for (const id of e.params) {
      if (vistos.has(id)) continue;
      vistos.add(id);
      out[origemParam(id, idx, ajustes)].push({ etapa: e.id, id, f: idx.get(id) || null });
    }
  }
  return out;
}

/** Gasto que a própria cidade já documenta dentro do dominó (ficha com o campo `domino`, a etapa ligada a ela).
 *  Só selo 4 e só da cidade. É mostrado à parte e nunca entra na soma da estimativa (regra do gasto × evitável). */
export function documentadoDomino(idx) {
  return [...idx.values()].filter((f) => f.domino && ehDaCidade(f) && f.forca === 4 && Number.isFinite(f.valor));
}

/** Etapa ligada por padrão só se nenhum parâmetro estiver sem documento. */
export function ligadaPorPadrao(etapa, idx) {
  if (etapa.semPreco) return false;
  return etapa.params.every((id) => !ehFalta(idx.get(id)));
}

/**
 * Calcula uma etapa nos três cenários.
 * `ajustes` = {idParametro: número} vindos da URL/controles: substituem o trio inteiro.
 */
export function calcularEtapa(etapa, idx, ajustes = {}) {
  if (etapa.semPreco) return null;
  const cen = { min: {}, provavel: {}, max: {} };
  for (const id of etapa.params) {
    let t;
    if (id in ajustes && Number.isFinite(ajustes[id])) t = { min: ajustes[id], provavel: ajustes[id], max: ajustes[id] };
    else if (ehFalta(idx.get(id))) t = { min: 0, provavel: 0, max: 0 };
    else t = trio(idx.get(id));
    if (!t) throw new Error(`parâmetro sem valor: ${id}`);
    for (const k of ['min', 'provavel', 'max']) cen[k][id] = t[k];
  }
  return {
    min: arred(etapa.conta(cen.min), 2),
    provavel: arred(etapa.conta(cen.provavel), 2),
    max: arred(etapa.conta(cen.max), 2),
  };
}

/** Padrão do dominó fora da calculadora: quanto a cidade paga por tonelada de lixo, só com documento da própria cidade.
 *  Primeiro coleta + destino final; se não houver, só o destino final. */
export function precoTonelada(idx) {
  const opcoes = [['coleta_destinacao_rs_t', 'por tonelada de lixo, da coleta ao destino final'], ['destinacao_rs_t', 'por tonelada de lixo, só o destino final']];
  for (const [id, unidade] of opcoes) {
    const f = idx.get(id);
    if (f && ehDaCidade(f) && Number.isFinite(f.valor) && f.forca >= 3) return { f, unidade, numero: brl(f.valor).replace(/,00$/, '') };
  }
  return null;
}

/** A cascata: cada etapa ligada soma ao total; a faixa é soma dos mínimos e soma dos máximos (METODOLOGIA §7). */
export function cascata(idx, ligadas, ajustes = {}) {
  const linhas = [];
  const total = { min: 0, provavel: 0, max: 0 };
  for (const e of ETAPAS) {
    const ligada = ligadas.has(e.id) && !e.semPreco;
    const r = ligada ? calcularEtapa(e, idx, ajustes) : null;
    if (r && !e.foraDaSoma) for (const k of ['min', 'provavel', 'max']) total[k] += r[k];
    linhas.push({ id: e.id, ligada, valor: r, acumulado: { ...total } });
  }
  for (const k of ['min', 'provavel', 'max']) total[k] = arred(total[k], 2);
  return { linhas, total };
}

// ---------- Estado na URL ----------
/** "a:1.5,b:20" → {a: 1.5, b: 20}. Ignora lixo e ids desconhecidos. */
export function lerAjustes(texto, idsValidos) {
  const out = {};
  if (!texto) return out;
  for (const par of String(texto).split(',')) {
    const [id, v] = par.split(':');
    const n = Number(v);
    if (id && Number.isFinite(n) && (!idsValidos || idsValidos.has(id))) out[id] = n;
  }
  return out;
}

export function escreverAjustes(ajustes) {
  return Object.keys(ajustes).sort().map((k) => `${k}:${ajustes[k]}`).join(',');
}

/** Nomes curtos na URL (2026-11-24): `?t=150&d=250&dr=200&e=1249` no lugar de `?p=param_t_difuso_ano%3A150,...`.
 *  Cada id da calculadora tem uma letra; a etapa vira só o número. Links antigos com `p=` continuam valendo. */
export const CURTOS = {
  param_t_difuso_ano: 't',
  param_horas_hidrojato_ano: 'h', preco_hidrojato_h: 'hr',
  param_intervencoes_ano: 'o', param_preco_intervencao: 'or',
  param_km_valas_ano: 'k', preco_valas_km: 'kr',
  param_fracao_recuperavel: 'r',
};
const LONGOS = Object.fromEntries(Object.entries(CURTOS).map(([id, c]) => [c, id]));

/** Lê os ajustes da URL (nomes curtos + `p=` antigo) e devolve no formato interno "id:valor,id:valor". */
export function ajustesDaURL(params) {
  const pares = params.get('p') ? String(params.get('p')).split(',') : [];
  for (const [c, id] of Object.entries(LONGOS)) if (params.has(c)) pares.push(`${id}:${params.get(c)}`);
  return pares.join(',') || null;
}

/** Escreve os ajustes com nomes curtos. O que não tiver nome curto vai em `p=`, como antes. */
export function ajustesParaURL(ajustes, q) {
  const resto = {};
  for (const k of Object.keys(ajustes).sort()) {
    if (CURTOS[k]) q.set(CURTOS[k], String(ajustes[k])); else resto[k] = ajustes[k];
  }
  const p = escreverAjustes(resto);
  if (p) q.set('p', p);
}

/** Etapas na URL: "e1,e2,e9" ↔ "129" (as etapas vão de 1 a 9). Nenhuma = "0". Aceita o formato antigo. */
export function etapasDaURL(texto) {
  if (texto == null || texto === '') return null;
  const t = String(texto);
  if (t === '-' || t === '0') return [];
  if (/e\d/.test(t)) return t.split(',').filter(Boolean);
  return [...t].filter((c) => /[1-9]/.test(c)).map((c) => `e${c}`);
}

export function etapasParaURL(lista) {
  const s = lista.map((id) => id.replace(/^e/, '')).sort().join('');
  return s || '0';
}

/** A URL ganha da memória do navegador; a memória só preenche o que a URL não trouxe. */
export function mesclarEstado(daURL, daMemoria) {
  const out = { ...(daMemoria || {}) };
  for (const [k, v] of Object.entries(daURL || {})) if (v !== undefined && v !== null && v !== '') out[k] = v;
  return out;
}

// ---------- Formatação pt-BR ----------
const nf = (casas) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

export function brl(v, casas = 2) {
  return 'R$ ' + nf(casas).format(v);
}

/** R$ em milhões ou mil, para títulos: "R$ 55,49 milhões", "R$ 63 mil". */
export function brlCurto(v) {
  const a = Math.abs(v);
  if (a >= 1e9) return 'R$ ' + nf(2).format(v / 1e9) + (a < 2e9 ? ' bilhão' : ' bilhões');
  if (a >= 1e6) return 'R$ ' + nf(2).format(v / 1e6) + (a < 2e6 ? ' milhão' : ' milhões');
  if (a >= 1e3) return 'R$ ' + nf(0).format(v / 1e3) + ' mil';
  return brl(v);
}

/** Valor com a unidade da ficha: "R$ 331,18/t", "80 t", "962 t/mês". */
export function comUnidade(v, unidade) {
  if (unidade && unidade.startsWith('R$')) return brl(v) + unidade.slice(2);
  const casas = Number.isInteger(v) ? 0 : 2;
  return `${nf(casas).format(v)} ${unidade || ''}`.trim();
}

export function num(v, casas = 0) {
  return nf(casas).format(v);
}

export function pct(fr, casas = 0) {
  return nf(casas).format(fr * 100) + '%';
}

/** Dias entre duas datas ISO (contador do pedido). */
export function diasEntre(a, b) {
  const d = (new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000;
  return Math.round(d);
}
