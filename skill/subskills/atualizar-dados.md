# atualizar-dados

Atualiza os dados já compilados de uma cidade, sempre com documento. Funciona como uma busca no estilo RAG: cada número do projeto é comparado com a fonte de origem e com a versão mais nova dela, como a LDO trocada pelo projeto da LOA, um contrato prorrogado ou um decreto novo.

## Quando rodar
Sempre no fim de uma análise:
- depois de criar uma cidade nova;
- quando o usuário acrescentar dados ou áreas;
- **sempre antes da divulgação final** (antes de enviar ao GitHub ou de qualquer post).

Também quando alguém trouxer um número diferente do que está na página.

## Passo a passo
1. **Ache o número no projeto.** `grep -rn` pelo valor em formato brasileiro e no formato do JSON (`25,53`, `25.525.513`, `25525513`). Procure em `docs/`, `cidades/<cidade>/*.json`, `app/` e `skill/`. Anote o `id` da ficha e a rubrica exata (linha da receita, ação, programa, contrato).
2. **Confira o documento atual.** Leia o PDF ou o JSON guardado em `cidades/<cidade>/fontes/` (`pdftotext -layout` ou `-raw`). Confirme a linha exata e copie o trecho literal com a página.
3. **Procure a versão mais nova, nesta ordem** (o que mais muda vem primeiro):
   1. Orçamento: LDO → **projeto da LOA (PLOA)** → LOA aprovada → créditos adicionais (decretos de suplementação). O PLOA costuma ir à Câmara em outubro, e a pauta da sessão traz o PDF.
   2. Contratos: termos aditivos e prorrogações no PNCP (`/api/pncp/v1/orgaos/<cnpj>/contratos/<ano>/<seq>/termos`), extratos no Diário Oficial e licitação nova.
   3. Empresas: situação do CNPJ (`node skill/ferramentas/consultar_cnpj.mjs <cidade>`) e sanções (CEIS/CNEP).
   4. Pagamentos: empenhos no Tribunal de Contas do estado, quando ele publica, dos meses mais recentes; SICONFI (DCA/RREO).
   5. Diário Oficial: as edições publicadas depois da data `consultado_em` da ficha.
   6. IBGE (população), quando a conta for por habitante.
4. **Classifique cada número:**
   | Status | Quando |
   |---|---|
   | ok | A fonte de origem continua igual e não há versão mais nova |
   | atualizado | Há documento oficial novo, com número exato e trecho copiado |
   | divergente sem fonte | Alguém falou outro número, mas não há documento oficial |
   | não verificável | A fonte não respondeu, pede chave ou login |
5. **Atualize só o que tiver documento oficial.**
   - Fase nova do mesmo dado (LDO → PLOA → LOA): crie uma ficha nova (`<dado>_ploa_<ano>`, `"fase": "PLOA"`) e **mantenha a ficha antiga**, que continua certa para aquele documento.
   - Mesmo documento corrigido (termo aditivo, errata): troque o valor da ficha.
   - Nos dois casos, o valor anterior entra em `historico`: `{"data", "valor", "fonte_curta", "nota": "antes: R$ X, fonte A; atualizado em AAAA-MM-DD, fonte B", "url"}`. A página mostra o "Antes" quando há `fonte_curta`.
   - Projeto de lei é documento oficial com número exato (selo 4), mas a ficha leva em `lacunas` que o valor pode mudar com emendas.
   - Em toda ficha conferida, ponha a data de hoje em `fonte.consultado_em`, mesmo que o valor não tenha mudado. O rodapé "Dados de" da página usa a data mais recente entre essas e `config.json › atualizado_em`. Atualize também esse campo.
   - Salve o documento novo em `cidades/<cidade>/fontes/` (Diário Oficial em `diario-oficial/do-pdf-<ID>.pdf`; documentos da Câmara em `camara/`).
   - Mude os textos que citam o valor: `docs/*.md`, `fatos.json`, `taxa.json` e os rótulos do `app/`.
   - **Divergente sem fonte nunca troca valor.** Vira nota no relatório ou falha documental.
6. **Rode as contas**, se algum valor usado nelas mudou: `node app/js/calculo.test.mjs` e `node app/js/gerar-contagem.mjs <cidade>`. Se mudou um big number, rode `node app/js/numeros-principais.mjs <cidade>`.
7. **Relatório** em `docs/VALIDACAO-<AAAA-MM-DD>.md`, com a tabela: dado | valor no projeto | valor atual | fonte nova (link e trecho) | status | o que mudou nos arquivos. No fim do relatório, liste o que não foi verificado e o motivo.

## Economia
Para buscas amplas, use um subagente por cidade ou por fonte. Cada um só lê e devolve a tabela, sem editar arquivos. Quem edita é a conversa principal, um arquivo por vez.

## Nunca
- Trocar um número porque "alguém disse" ou porque saiu na imprensa.
- Apagar o valor antigo sem guardá-lo em `historico`.
- Publicar o resultado sem o ok do usuário.

Exemplo: alguém diz que "a LDO é R$ 38 milhões", mas a LDO diz R$ 25 milhões e os R$ 38 milhões estão no projeto da LOA. Os dois são oficiais, só que são documentos diferentes. A ficha da LDO fica, e a do projeto entra com o valor anterior no histórico.
