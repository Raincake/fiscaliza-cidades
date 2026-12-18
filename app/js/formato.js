// formato.js — como valores e períodos dos indicadores aparecem escritos. Usado pela página de tema e pelas peças de partes-tema.js.
import * as C from './calculo.js';

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const nomeP = (p, curto) => { const [a, m] = String(p).split('-'); return m ? (curto ? `${MESES[m - 1].slice(0, 3)}/${a.slice(2)}` : `${MESES[m - 1]} de ${a}`) : a; };
export const nf = (v, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const emReais = (f) => f.unidade.startsWith('R$');
/** Parte de R$ 100: "R$ 81", e não "81%" nem "81 de cada 100". */
const CEM_REAIS = new Set(['gen_razao_renda', 'gen_razao_renda_superior', 'ctr_pago_direto_pct', 'sau_parte_despesa']);
export const cemReais = (f) => f.unidade === '%' && CEM_REAIS.has(f.id);
/** "R$ 1,51 bilhão" → número e unidade, para o número grande. Abaixo de R$ 100 mil o valor aparece inteiro: "R$ 4 mil" esconderia um salário de R$ 3.620. */
const brl = (v) => (Math.abs(v) < 1e5 ? `R$ ${nf(v)}` : C.brlCurto(v));
export const partes = (v) => { const t = brl(v).replace(/ /g, ' ').match(/^(-?R\$ ?[\d.,]+)\s*(.*)$/); return t ? { numero: t[1], unidade: t[2] } : { numero: brl(v), unidade: '' }; };
export const curto = (v) => (v < 0 ? '−' : '') + brl(Math.abs(v)).replace(/ milhões| milhão/, ' mi').replace(/ bilhões| bilhão/, ' bi');
/** "1 focos" → "1 foco". Só a primeira palavra da unidade muda. */
const singular = (u) => u.replace(/^\S+/, (p) => p.replace(/ções$/, 'ção').replace(/ões$/, 'ão').replace(/eis$/, 'el').replace(/([rz])es$/, '$1').replace(/s$/, '')).replace(/^(salário) mínimos/, '$1 mínimo');
export const unidade = (v, u) => (Math.abs(v) === 1 ? singular(u) : u);
export const valorTxt = (f, v) => (v === null || v === undefined ? 'sem dado' : f.unidade === 'R$/hab.' ? `R$ ${nf(v)} por morador` : emReais(f) ? curto(v) + f.unidade.replace(/^R\$/, '').replace('/mês', ' por mês') : cemReais(f) ? `R$ ${nf(v)} de cada R$ 100` : f.unidade === '%' ? `${nf(v, 1)}%` : `${nf(v, v % 1 ? 1 : 0).replace('-', '−')} ${unidade(v, f.unidade.replace('t/ano', 'toneladas por ano'))}`);
/** Só o número, para tabela e linha de um indicador: o nome ao lado já diz o que é. */
export const soNumero = (f, v) => (v === null || v === undefined ? 'sem dado' : emReais(f) ? curto(v) : cemReais(f) ? `R$ ${nf(v, 1)}` : nf(v, v % 1 ? 1 : 0).replace('-', '−'));
/** Série com mais de um período no mesmo ano. "2024-12, 2025-12" é anual, embora traga o mês. */
export const variosPorAno = (pts) => new Set(pts.map((x) => x.p.slice(0, 4))).size < pts.length;
