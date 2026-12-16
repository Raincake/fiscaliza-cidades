# temas

> A escolha do tema com a pessoa está em `configurar.md`. O estado muda com `python3 skill/ferramentas/configurar.py --estado <cidade> <tema> "em revisão"`.

Pesquisa um tema do observatório numa cidade. A lista dos 18 temas, com fonte e esforço, está em `docs/TEMAS.md`.

1. **Coletar.** Para orçamento, saneamento e assistência social: `python3 skill/ferramentas/coletar_temas.py <cidade>`. O programa usa o código IBGE de `config.json` e grava fichas com séries em `cidades/<cidade>/temas/`.
2. **Conferir.** Leia os avisos "ATENÇÃO" do programa. Compare os valores com os das cidades vizinhas e com os outros documentos da cidade. Mudança brusca entre dois anos pede abertura mês a mês (no Tesouro, RREO Anexo 3; em SP, receitas do TCE-SP) antes de virar fato.
3. **Escrever** no arquivo do tema:
   - `destaque`: `numero`, `frase` e `ficha`. É o que aparece no cartão de entrada.
   - `fatos`: `titulo`, `texto` e `fichas` usadas. Sem opinião e sem causa que o documento não diga.
   - `perguntas`: `texto`, `base` (documento) e `orgao`. Todo número sem explicação vira pergunta.
   - `lacunas`: o que o dado não mostra.
4. **Selo.** Dado declarado pelo município sem documento de origem (SINISA) tem selo 3. Número improvável desce para 1 e fica fora dos fatos.
5. **Estado** em `cidades/<cidade>/temas.json`: `na fila` (só o nome), `em revisão` (pesquisado, não publicado) ou `pronto` (revisado por uma pessoa). Só a pessoa responsável muda para `pronto`.
6. Uma nova coleta não apaga os textos, mas pode mudar os números. Confira os textos depois e rode `atualizar-dados.md`.
