# temas

> A escolha do tema com a pessoa está em `configurar.md`. O estado muda com `python3 skill/ferramentas/configurar.py --estado <cidade> <tema> "em revisão"`.

Pesquisa um tema do observatório numa cidade. A lista dos 19 temas, com fonte e esforço, está em `docs/TEMAS.md`.

1. **Coletar.** Para orçamento, saneamento e assistência social: `python3 skill/ferramentas/coletar_temas.py <cidade>`. O programa usa o código IBGE de `config.json` e grava fichas com séries em `cidades/<cidade>/temas/`.
2. **Conferir.** Leia os avisos "ATENÇÃO" do programa. Compare os valores com os das cidades vizinhas e com os outros documentos da cidade. Mudança brusca entre dois anos pede abertura mês a mês (no Tesouro, RREO Anexo 3; em SP, receitas do TCE-SP) antes de virar fato.
3. **Escrever** no arquivo do tema:
   - `destaque`: `numero`, `frase` e `ficha`. É o que aparece no cartão de entrada.
   - `fatos`: `titulo`, `texto` e `fichas` usadas. Sem opinião e sem causa que o documento não diga.
   - `perguntas`: `texto`, `base` (documento) e `orgao`. Todo número sem explicação vira pergunta. Se quem responde não é a prefeitura (por exemplo, a companhia estadual de água), preencha também `destinatario`, com o começo do pedido: "À Companhia X, do governo do estado".
   - `lacunas`: o que o dado não mostra.
   - **Só afirme o que a fonte citada mostra.** "A prefeitura não publica" pede uma lacuna com a prova da busca. Sem busca, escreva "ainda não pesquisado".
   - **Orçamento:** "investimentos" (conta 4.4) não é o mesmo que "obras": a conta inclui equipamentos, imóveis, sentenças judiciais e outros gastos. Para falar de obras, use `orc_obras_pago`. As partes de cada ano estão em `fontes/temas/siconfi-resumo.json`.
   - **Pago:** "Despesas Pagas" do Tesouro conta só o orçamento do próprio ano. O que sobrou de anos anteriores está em `orc_investimento_anteriores` (Anexo I-F). Não escreva "tudo o que pagou", e some os dois antes de falar em queda.
   - **Indicador:** leia a definição no glossário da fonte antes de escrever a frase. Média por evento não é total do ano.
   - **Contrato:** valor estimado de uma compra aberta não é contrato nem gasto.
   - **Repasses internos:** o programa já tira da receita e da despesa o dinheiro que um órgão da prefeitura paga a outro. Nunca misture com totais que contam esse dinheiro.
   - **Receita não é só imposto:** o total inclui empréstimos e venda de bens ou títulos. Veja `orc_emprestimos` e `orc_venda_bens` e, se pesarem, diga na frase do destaque.
   - **Nome certo para cada dinheiro.** Use a palavra que o documento sustenta:

     | Palavra | Quando usar |
     |---|---|
     | entrou nos cofres (receita) | o total, com impostos, transferências, empréstimos e venda de bens |
     | arrecadou | só impostos e taxas da própria prefeitura, como IPTU e ISS |
     | recebeu do estado ou da União | transferências |
     | pegou emprestado | operações de crédito |
     | vendeu | alienação de bens e títulos |
     | previu, quer gastar | lei de diretrizes (LDO) ou projeto de orçamento |
     | pode gastar | orçamento aprovado (LOA) |
     | abriu compra, estimou | licitação ou dispensa sem contrato |
     | contratou | contrato assinado |
     | se comprometeu a gastar | empenhado |
     | pagou | pago, dizendo se conta só o orçamento do ano |
   - **Mudança brusca:** o programa avisa quando um valor muda mais de 50% em um ano. Procure a explicação num documento oficial; sem ela, vira pergunta.
4. **Selo.** Dado declarado pelo município sem documento de origem (SINISA) tem selo 3. Número improvável desce para 1 e fica fora dos fatos.
5. **Dupla conferência.** Rode `python3 skill/ferramentas/conferir_fontes.py <cidade>`. Ele baixa as fontes de novo, por um caminho separado do programa que coletou, e compara todos os números e séries. Se algo diferir, corrija e rode outra vez. As fichas listadas como "à mão" são conferidas no passo 6.
6. **Conferência independente.** Antes de pedir que a pessoa marque "pronto", outra IA (ou uma conversa nova), que não coletou os dados, abre uma amostra nas fontes: os números do destaque e dos fatos e mais 5 fichas. Grave no arquivo do tema: `"conferencia": {"em": "AAAA-MM-DD", "por": "<IA>", "fichas": ["id", …], "resultado": "ok"}`. Se algum não bater, corrija e confira de novo.
7. **Estado** em `cidades/<cidade>/temas.json`: `na fila` (só o nome), `em revisão` (pesquisado, não publicado) ou `pronto` (revisado por uma pessoa). Só a pessoa responsável muda para `pronto`.
8. Uma nova coleta não apaga os textos nem as fichas escritas à mão (com outro nome em `verificado_por`), mas pode mudar os números. Confira os textos depois e rode `atualizar-dados.md`.
