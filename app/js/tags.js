// tags.js — a tag de pedido (P1, P2… P9b, recurso): uma cor por pedido, sempre a mesma em toda a página.
// O desenho (borda + pixels nos cantos) acompanha o tamanho da caixa; ver css/componentes.css (.tag-pedido).
import { el } from './util.js';

export const CORES_PEDIDO = {
  P1: '#8fd3ff', P2: '#f5b25a', P3: '#c2f58a', P4: '#7ed8c3', P5: '#ff9b8a', P6: '#d7a8ff',
  P7: '#ffd36b', P8: '#9fb4ff', P9: '#ff9fd0', P9b: '#ffc6e4', P10: '#b8e986', recurso: '#dfe5dc',
};

/** O modelo do pedido existe nesta cidade? Sem ele, o link não levaria a lugar nenhum: a frase que o cita não aparece. */
export const temPedido = (ctx, id) => ctx.pedidos.some((p) => p.id === id);

/** Tag de pedido. Por padrão é um link para o modelo do pedido. opções: {link, grande, rotulo} */
export function tagPedido(id, opcoes = {}) {
  if (!id) return null;
  const { link = true, grande = false, rotulo } = opcoes;
  const attrs = {
    class: 'tag-pedido' + (grande ? ' tag-pedido--grande' : ''),
    style: `--tag:${CORES_PEDIDO[id] || '#dfe5dc'}`,
    title: rotulo || (id === 'recurso' ? 'Modelo de recurso' : `Pedido de informação ${id}`),
  };
  const texto = id === 'recurso' ? 'Recurso' : id;
  return link ? el('a', { ...attrs, href: `#pedido-${id}` }, texto) : el('span', attrs, texto);
}
