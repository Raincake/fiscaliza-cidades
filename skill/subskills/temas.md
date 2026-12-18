# temas

> A escolha do tema com a pessoa está em `configurar.md`. O estado muda com `python3 skill/ferramentas/configurar.py --estado <cidade> <tema> "em revisão"`.

Pesquisa um tema do observatório numa cidade. A lista dos 19 temas, com fonte e esforço, está em `docs/TEMAS.md`.

1. **Coletar.** Se o tema tem programa (veja em `python3 skill/ferramentas/configurar.py --temas`): `python3 skill/ferramentas/coletar_temas.py <cidade> <tema>`. O programa usa o código IBGE de `config.json` e grava fichas com séries, com a data e a hora da coleta, em `cidades/<cidade>/temas/`. Sem programa, siga as fontes de `docs/TEMAS.md` e escreva as fichas à mão, no mesmo formato.
   - **Programa novo:** um arquivo `skill/ferramentas/coletores/<tema>.py`, com as peças de `coletores/comum.py`. Serve a qualquer cidade; se a fonte existe só em um estado, declare `UFS = ('UF',)`. Depois, acrescente o tema em `COLETA`, no `app/js/temas-textos.js`.
   - **Conta nossa** (percentual, taxa): guarde a conta em `fonte.conta` e cada parcela em `fonte.partes`.
   - **Hora:** `coletado_as` é o momento real, no horário de Brasília. Se você não sabe a hora, deixe só a data em `coletado_em`.
   - **Um tema por vez.** Se a sua IA permite, use um subagente por tema: cabe melhor e mostra o tempo e os tokens de cada um.
2. **Conferir.** Leia os avisos "ATENÇÃO" do programa. Compare os valores com os das cidades vizinhas e com os outros documentos da cidade. Mudança brusca entre dois anos pede abertura mês a mês (no Tesouro, RREO Anexo 3; em SP, receitas do TCE-SP) antes de virar fato.
3. **Escrever** no arquivo do tema da cidade principal (a vizinha fica só com as fichas, sem texto: elas bastam para a comparação. Detalhe uma vizinha só se a pessoa pedir):
   - `destaque`: `numero`, `frase` e `ficha`. É o que aparece no cartão de entrada.
   - `fatos`: `titulo`, `texto` e `fichas` usadas. Sem opinião e sem causa que o documento não diga.
   - `perguntas`: `texto`, `base` (documento) e `orgao`. Todo número sem explicação vira pergunta. Se quem responde não é a prefeitura (por exemplo, a companhia estadual de água), preencha também `destinatario`, com o começo do pedido: "À Companhia X, do governo do estado".
   - `lacunas`: o que falta, um item por assunto: `{"tipo", "titulo", "texto", "fichas", "pergunta"}`. `fichas` (os números de que fala) e `pergunta` (o `id` da pergunta pronta) são opcionais e viram o botão do item.

     | `tipo` | Quando usar |
     |---|---|
     | `sem-resposta` | você procurou na fonte certa e ela não traz o dado. Diga onde procurou |
     | `nao-pesquisado` | ninguém procurou ainda, ou a fonte não abriu. É o padrão na dúvida |
     | `cuidado` | o dado existe, mas tem um limite de leitura |

     "Dado antigo" não se escreve aqui: a página monta sozinha com as fichas de três anos atrás ou mais. O texto de cada grupo, que diz se existe edição mais nova, fica em `ANTIGOS`, no `app/js/indicadores.js`.
   - **Indicador com vários anos:** ponha em `NOMES`, no `app/js/indicadores.js`, o nome curto, o apoio (os dois sem ano) e o sentido: 1 se subir é bom, -1 se subir é ruim, 0 se nem um nem outro. O sentido é escolhido à mão; na dúvida, 0. Valor em reais e crime registrado são 0.
   - **Destaque:** a ficha dele precisa estar nas perguntas do tema, em `app/js/temas-textos.js`. Sem isso, a página abre em outro número.
   - **Comparação justa:** antes de comparar um gasto entre cidades, veja em que conta cada uma registra. A mesma limpeza pode estar em Urbanismo numa cidade e em Gestão Ambiental na outra. Se for assim, tire da comparação ou avise em `aviso_comparar`.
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
5. **Dupla conferência.** Rode `python3 skill/ferramentas/conferir_fontes.py <cidade>`. Ele baixa as fontes de novo, por um caminho separado do programa que coletou, e compara todos os números e séries. Se algo diferir, corrija e rode outra vez. Para um tema só: `conferir_fontes.py <cidade> <tema>`. A conferência de um tema novo fica em `skill/ferramentas/conferencias/<tema>.py`, escrita por quem não coletou e sem usar o programa de coleta. As fichas listadas como "à mão" são conferidas no passo 6.
6. **Conferência independente.** Antes de pedir que a pessoa marque "pronto", outra IA (ou uma conversa nova), que não coletou os dados, abre uma amostra nas fontes: os números do destaque e dos fatos e mais 5 fichas. Grave no arquivo do tema: `"conferencia": {"em": "AAAA-MM-DD", "por": "<IA>", "fichas": ["id", …], "resultado": "ok"}`. Se algum não bater, corrija e confira de novo.
7. **Estado** em `cidades/<cidade>/temas.json`: `na fila` (só o nome), `em revisão` (pesquisado, não publicado) ou `pronto` (revisado por uma pessoa). Só a pessoa responsável muda para `pronto`.
8. Nota ou selo mudado na conferência: acrescente à ficha `"revisado": ["nota"]` (ou `["nota", "forca"]`). A próxima coleta atualiza o número e mantém esses campos. Se uma cidade mudou a forma de registrar e isso engana a comparação, escreva `"aviso_comparar"` na ficha da cidade principal: ele aparece embaixo do gráfico, em Comparar. Se engana a leitura da própria linha, use `"aviso_serie"`: aparece junto do número.
9. Uma nova coleta não apaga os textos nem as fichas escritas à mão (com outro nome em `verificado_por`), mas pode mudar os números. Confira os textos depois e rode `atualizar-dados.md`.
