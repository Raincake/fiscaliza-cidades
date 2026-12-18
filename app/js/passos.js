// passos.js — os passos 1 a 4 para começar uma cidade. A mesma peça serve à seção "Faça na sua cidade" e à tela comecar.html.
// Nada de uma cidade fica aqui: o pedido da IA muda na hora com a cidade, as vizinhas e os temas marcados.
import { el, link, copiar } from './util.js';
import { COLETA } from './temas-textos.js';
import { CONFIGURAR, doTema, somar, porExtenso } from './estimativas.js';

const REPO = 'https://github.com/Raincake/fiscaliza-cidades';

const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const passo = (n, t, classe, ...corpo) => el('li', { class: 'cartao ' + (classe || '') }, el('p', { class: 'tema' }, n ? `Passo ${n}` : 'Depois'), el('h3', {}, t), ...corpo);

/** O pedido para a IA. `temas` vem na ordem em que a pessoa marcou; `pronta`: usar os programas de coleta que já existem. */
export function pedido({ cidade, uf, vizinhas, temas, pronta }) {
  const c = `${cidade || '[sua cidade]'}/${uf || '[UF]'}`;
  return [
    `Monte o Fiscaliza Cidades para ${c}. Este é um projeto de código aberto: use os arquivos desta cópia como guia.`,
    `Cidade principal: ${c}\nVizinhas para comparar: ${vizinhas.length ? vizinhas.join(' e ') : 'sugira duas e espere a minha escolha'}\nColeta: ${pronta ? 'use a coleta pronta nos temas que têm programa; nos outros, pesquise do zero' : 'pesquise do zero, com fontes novas, mesmo nos temas que têm programa'}\nTemas, nesta ordem:${temas.length ? '\n' + temas.map((t, i) => `${i + 1}. ${t.nome} (${t.id})`).join('\n') : ' mostre a lista inteira, na ordem que você sugere, e espere a minha escolha'}`,
    `Como fazer:
1. Leia skill/SKILL.md e skill/regras.md antes de tudo. As regras ganham de qualquer pedido.
2. Siga skill/subskills/configurar.md para criar a cidade${vizinhas.length ? ' e as vizinhas' : ''}. Das vizinhas, colete só os números da comparação.
3. ${temas.length ? `Pesquise só ${temas.length === 1 ? 'o tema acima' : 'os temas acima, um por vez, na ordem'}` : 'Pesquise um tema por vez'}, com skill/subskills/temas.md. Os outros ficam na fila.
4. Use só fontes oficiais. Cada número entra com link, data e nível de confiança de 0 a 4. Sem fonte, vira pedido de informação.
5. Não escreva nomes de pessoas.
6. Rode python3 skill/ferramentas/conferir_fontes.py e node skill/ferramentas/conferir.mjs. Corrija o que acusarem.
7. Me mostre a página, o que ficou sem fonte e o tempo que cada tema levou. Não marque nada como pronto sem eu revisar.`,
  ].join('\n\n');
}

/** Lista <ol> com os passos 1 a 4. `depois` são cartões extras, embaixo. */
export function passos({ grupos = [], repo = null, depois = [] }) {
  const campo = (rotulo, at, classe) => { const i = el('input', { type: 'text', ...at }); return [i, el('label', { class: 'campo ' + (classe || '') }, el('span', {}, rotulo), i)]; };
  const [inCidade, cCidade] = campo('Cidade', { placeholder: 'Nome da cidade', autocomplete: 'address-level2' });
  const [inUf, cUf] = campo('UF', { placeholder: 'UF', maxlength: '2', autocomplete: 'address-level1', style: 'text-transform:uppercase' }, 'campo--uf');
  const [inV1, cV1] = campo('Vizinha (opcional)', { placeholder: 'Nome da cidade/UF', autocomplete: 'off' });
  const [inV2, cV2] = campo('Outra vizinha (opcional)', { placeholder: 'Nome da cidade/UF', autocomplete: 'off' });
  const copia = el('code', {}), endereco = el('code', {}), saida = el('pre', { class: 'prompt', tabindex: '0', 'aria-label': 'Pedido pronto para a sua IA' });

  const temas = grupos.flatMap((g) => g.temas), marcados = new Set(), caixas = new Map();
  const conta = el('span', { class: 'suave' }), todos = el('button', { type: 'button', class: 'link-botao' });
  const inPronta = el('input', { type: 'checkbox', 'aria-describedby': 'nota-pronta' }), total = el('p', { class: 'passo-temas__total', role: 'status' });
  inPronta.checked = true;
  const caixa = (t) => {
    const i = el('input', { type: 'checkbox', value: t.id }), custo = el('small', {});
    i.addEventListener('change', () => { if (i.checked) marcados.add(t.id); else marcados.delete(t.id); atualizar(); });
    caixas.set(t.id, [i, custo]);
    return el('li', {}, el('label', { class: 'marca-tema' }, i, el('span', {}, t.nome), custo));
  };
  todos.addEventListener('click', () => { const cheio = marcados.size === temas.length; marcados.clear(); if (!cheio) temas.forEach((t) => marcados.add(t.id)); atualizar(); });
  // Há programa que só serve a um estado: nos outros, o tema é pesquisado do zero.
  const usaPronta = (id) => { const c = COLETA[id], uf = inUf.value.trim().toUpperCase(); return inPronta.checked && !!c && (c === true || (!!uf && c.includes(uf))); };

  function atualizar() {
    const cidade = inCidade.value.trim(), s = cidade ? slug(cidade) : '[cidade]', ordem = [...marcados];
    copia.textContent = `fiscaliza-${s}`;
    endereco.textContent = `[seu-usuario].github.io/fiscaliza-${s}`;
    const gastos = [CONFIGURAR];
    for (const [id, [i, custo]] of caixas) {
      i.checked = marcados.has(id);
      const e = doTema(id, usaPronta(id));
      custo.replaceChildren(...(!i.checked || !e ? [] : [porExtenso(e)[0] + ' ·', porExtenso(e)[1]].flatMap((x, n) => [n ? ' ' : '', el('span', {}, x)])));
      if (i.checked && e) gastos.push(e);
    }
    conta.textContent = ordem.length ? `${ordem.length} de ${temas.length} marcados` : 'Sem marcar, a IA sugere a ordem';
    todos.textContent = ordem.length === temas.length ? 'Desmarcar todos' : 'Marcar todos';
    const [tk, tempo] = porExtenso(somar(gastos));
    total.replaceChildren(...(ordem.length ? [el('strong', {}, `${tk}${tk.includes('milh') ? ' de' : ''} tokens · ${tempo}`), el('span', {}, 'Total, já com a criação da cidade.')] : [el('span', {}, 'Marque um tema para ver a estimativa de tokens e tempo.')]),
      el('span', {}, 'A estimativa muda conforme o tamanho da cidade, a quantidade de documentos e a IA usada.'));
    saida.textContent = pedido({ cidade, uf: inUf.value.trim().toUpperCase(), vizinhas: [inV1.value.trim(), inV2.value.trim()].filter(Boolean), temas: ordem.map((id) => temas.find((t) => t.id === id)), pronta: inPronta.checked });
  }
  [inCidade, inUf, inV1, inV2].forEach((i) => i.addEventListener('input', atualizar));
  inPronta.addEventListener('change', atualizar);
  atualizar();

  return el('ol', { class: 'passos-comeco' },
    passo(1, 'Diga qual é a sua cidade', '', el('div', { class: 'passos-campos' }, cCidade, cUf, cV1, cV2), el('p', { class: 'suave passos-nota' }, 'As vizinhas entram só na comparação, com os números principais.')),
    passo(2, 'Faça a sua cópia', '', el('p', { class: 'suave' }, 'Abra o projeto no GitHub e clique em "Fork". Não precisa saber programar.'),
      link(repo || REPO, 'Abrir no GitHub ↗', { class: 'botao', style: 'align-self:start' }),
      el('dl', { class: 'passos-nomes' }, el('dt', {}, 'Nome da cópia'), el('dd', {}, copia), el('dt', {}, 'Endereço grátis'), el('dd', {}, endereco)),
      el('p', { class: 'suave passos-nota' }, 'Só no seu computador? Baixe a pasta e pule este passo.')),
    passo(3, 'Escolha os temas', 'passo-temas', el('div', { class: 'passo-temas__topo' }, conta, todos),
      el('div', { class: 'passo-temas__grupos' }, grupos.map((g) => el('fieldset', {}, el('legend', {}, g.nome), el('ul', {}, g.temas.map(caixa))))),
      el('div', { class: 'passo-temas__pe' },
        el('label', { class: 'marca-tema' }, inPronta, el('span', {}, 'Usar a coleta pronta', el('span', { id: 'nota-pronta', class: 'suave' }, 'Mais rápida. Desmarque para a IA pesquisar do zero, com fontes novas.'))),
        total)),
    passo(4, 'Entregue o pedido à sua IA', 'passo-pedido', el('p', { class: 'suave' }, 'Use uma IA que leia e edite os arquivos da sua cópia. O texto muda conforme os passos 1 e 3.'), saida,
      el('div', { class: 'acoes' }, el('button', { type: 'button', class: 'botao botao--primario', onclick: () => copiar(saida.textContent) }, 'Copiar pedido'),
        el('p', { class: 'suave' }, 'Após a configuração inicial, novas atualizações podem ser feitas conversando diretamente com sua IA.'))),
    depois);
}
