# integridade-fornecedor

Verifica uma empresa contratada pela prefeitura usando só registros públicos. O checklist completo está em `INTEGRIDADE.md`.

1. Pegue o CNPJ no extrato do contrato (Diário Oficial ou PNCP). Em consórcio, verifique também cada empresa consorciada.
   - **Empresa se identifica só pelo CNPJ.** Contratos, pagamentos e sanções são buscados pelo CNPJ, e cada registro só entra se o CNPJ do fornecedor bater (no PNCP, o campo `niFornecedor`). Nome parecido não vale como prova.
   - **Só na própria cidade.** Por padrão, levante contratos e pagamentos apenas da cidade analisada. Contratos da mesma empresa em outras cidades são informação extra: pesquise só se a pessoa pedir.
   - **Busca por palavras** serve só para achar o mesmo serviço, setor ou assunto em outras cidades (por exemplo, "roçada mecanizada"), nunca para atribuir um contrato a uma empresa.
2. Rode os itens 1 a 14 do checklist. Os itens com API ou CSV aberto rodam automaticamente. Os itens com captcha (CNIA, TCE apenados, CNDT, Junta Comercial) **não são contornados**: liste para o usuário consultar à mão.
3. Para cada item, registre um destes resultados:
   - **"nada consta"**, com a fonte e a data;
   - o **registro exato**, com a fonte e a data;
   - **"fonte inacessível"**, com o motivo.
4. Compare as datas dos registros com as datas do contrato e das prorrogações. Exemplo: CNPJ suspenso antes da prorrogação. Escreva só o fato com as duas datas. Não conclua nada.
5. Sanções: sempre registre a **abrangência** (só no órgão sancionador, na esfera ou no país inteiro) e a data final. Uma sanção restrita a outro órgão não impede o contrato, mas entra como fato: o contrato foi prorrogado enquanto a sanção existia? Faça o mesmo com sanções vencidas, sócios em comum com empresas sancionadas e "mesmo grupo econômico" citado em atos oficiais.
6. Verifique se a prefeitura juntou as consultas obrigatórias (Lei 14.133, art. 91, §4º). Se não houver documento público, crie o pedido de informação P10 e registre a falha documental.
7. Linguagem: siga `INTEGRIDADE.md` §1 e §5. Nunca use "desonestidade", "fraude", "laranja" ou "fantasma".
8. Sócios pessoas físicas: não publique o CPF nem dados além do QSA. Doação eleitoral só entra com revisão jurídica.

## Atividades e preço por serviço (aba Empresas)
1. Guarde o cadastro em `cidades/<cidade>/fontes/integridade/minhareceita-<cnpj>.json` e rode `node app/js/gerar-atividades.mjs <cidade>`. As atividades entram em `empresas.json`, pela ligação do CNPJ completo. Atividade registrada é o que a empresa pode fazer, não prova do que ela faz.
2. No PNCP, baixe os itens de cada compra da cidade (`/api/pncp/v1/orgaos/<cnpj do órgão>/compras/<ano>/<número>/itens`) e o resultado de cada item (`/itens/<n>/resultados`).
3. Monte `cidades/<cidade>/precos.json`:
   - `compras`: em ordem de data, com `id`, `rotulo`, `nome`, `situacao`, `data`, `meses`, `url` e, se houve contrato, `empresa` e `cnpj`;
   - `servicos`: `nome` simples, `nome_oficial` (texto do item), `unidade`, `precos` por compra (`estimado`, `contratado`, `quantidade`, `item`), `outras` (o mesmo serviço em outras cidades, com `tipo`, `data`, `obs` e `url`) e `nota`, quando a descrição mudou entre as compras;
   - `pagamentos`: por CNPJ, com período e fonte.
4. **Compare primeiro dentro da própria cidade**, estimativa com estimativa, só se a unidade for a mesma. A página faz a pergunta sozinha quando a mudança passa de 20%.
5. Em outras cidades, use só serviço com descrição e unidade compatíveis e diga o que difere. Sem exemplos, deixe `outras` vazio: a página mostra "sem base para comparar".
6. Se a ficha usada nas contas for só uma parte do contrato, ponha o valor cheio em `contrato_total`, dentro da empresa.
