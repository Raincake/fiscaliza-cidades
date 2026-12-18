# integridade-fornecedor

Verifica uma empresa contratada pela prefeitura usando só registros públicos. O checklist completo está em `INTEGRIDADE.md`.

1. Pegue o CNPJ no extrato do contrato (Diário Oficial ou PNCP). Em consórcio, verifique também cada empresa consorciada.
   - **Empresa se identifica só pelo CNPJ.** Contratos, pagamentos e sanções são buscados pelo CNPJ, e cada registro só entra se o CNPJ do fornecedor bater (no PNCP, o campo `niFornecedor`). Nome parecido não vale como prova.
   - **Só na própria cidade.** Por padrão, levante contratos e pagamentos apenas da cidade analisada. Contratos da mesma empresa em outras cidades são informação extra: pesquise só se a pessoa pedir.
   - **Busca por palavras** serve só para achar o mesmo serviço, setor ou assunto em outras cidades (por exemplo, "roçada mecanizada"), nunca para atribuir um contrato a uma empresa.
   - **Consulte o cadastro com o programa:** `node skill/ferramentas/consultar_cnpj.mjs <cidade>`. Ele valida os dígitos, consulta cada CNPJ de `empresas.json` (a contratada, as do consórcio e as sócias) e grava `cadastro.json` com situação, matriz ou filial, endereço, data e fonte. Não escreva situação nem endereço à mão em outro arquivo.
   - **Matriz e filial são a mesma empresa.** O programa acha a matriz (ela nem sempre termina em 0001) e as filiais pelos 8 primeiros caracteres. O que muda é o tipo de registro:
     - **Punição, dívida, multa, processo ou irregularidade numa filial** (CEIS, CNEP, suspensa, inapta): aparece como da empresa, dizendo em qual filial foi registrada, a data, o motivo e o alcance que a fonte informa. Nunca deixe de fora porque "é só da filial".
     - **Filial que a própria empresa fechou** (baixada por encerramento voluntário): não é problema. Não vira alerta nem fato, e nunca escreva "empresa baixada" por causa dela.
     - **Situação do cadastro:** a página mostra a da matriz e a da filial, cada uma com a sua etiqueta.
     - Não conclua efeito jurídico, por exemplo se a punição impede o contrato. Mostre o registro e o que a fonte diz.
   - **CEIS e CNEP:** o mesmo programa baixa os arquivos do dia da CGU, busca pelos 8 primeiros caracteres e acerta a verificação em `empresas.json`.
   - **Situação ruim pede uma segunda conferência, feita por uma pessoa.** Suspensa, inapta, baixada ou nula fica "Em verificação" na página e nos textos. O programa mostra o CNPJ e o link oficial. O site da Receita tem captcha: **não abra nem contorne**; peça à pessoa. Só depois que ela disser o que leu, rode `--confirmar <cnpj> --situacao <como está lá> --desde AAAA-MM-DD`. Nunca confirme por conta própria.
   - **O CNPJ é o do contrato?** Compare com o documento e com quem recebe os pagamentos. O programa avisa quando não acha o CNPJ nas cópias guardadas ou quando outro da mesma empresa aparece.
   - **Repita antes de cada publicação.** Consulta com mais de 30 dias gera aviso. Se a situação mudou, as travas param até alguém reler os textos e rodar `--revisado <cnpj>`.
   - **Endereço:** a página mostra o do cadastro, com a etiqueta matriz ou filial, e o clique abre o Google Maps. É o endereço declarado, não prova de que a empresa funciona lá. Empresa de uma pessoa só (MEI, empresário individual) mostra apenas a cidade, e precisa de `"tarjar": true`. Nunca guarde nome de sócio, telefone ou e-mail.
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
1. Depois de `consultar_cnpj.mjs`, rode `node app/js/gerar-atividades.mjs <cidade>`. As atividades entram em `empresas.json`, pela ligação do CNPJ completo. Atividade registrada é o que a empresa pode fazer, não prova do que ela faz.
2. No PNCP, baixe os itens de cada compra da cidade (`/api/pncp/v1/orgaos/<cnpj do órgão>/compras/<ano>/<número>/itens`) e o resultado de cada item (`/itens/<n>/resultados`).
3. Monte `cidades/<cidade>/precos.json`:
   - `compras`: em ordem de data, com `id`, `rotulo`, `nome`, `situacao`, `data`, `meses`, `url` e, se houve contrato, `empresa` e `cnpj`;
   - `servicos`: `nome` simples, `nome_oficial` (texto do item), `unidade`, `precos` por compra (`estimado`, `contratado`, `quantidade`, `item`), `outras` (o mesmo serviço em outras cidades, com `tipo`, `data`, `obs` e `url`) e `nota`, quando a descrição mudou entre as compras;
   - `pagamentos`: por CNPJ, com período e fonte.
4. **Compare primeiro dentro da própria cidade**, estimativa com estimativa, só se a unidade for a mesma. A página faz a pergunta sozinha quando a mudança passa de 20%.
5. Em outras cidades, use só serviço com descrição e unidade compatíveis e diga o que difere. Sem exemplos, deixe `outras` vazio: a página mostra "sem base para comparar".
6. Se a ficha usada nas contas for só uma parte do contrato, ponha o valor cheio em `contrato_total`, dentro da empresa.

## Destaque, linha do tempo e pagamentos de uma empresa
Use quando as datas contam uma história que a pessoa precisa ver junta, por exemplo um contrato que continuou depois que o CNPJ foi suspenso. Vale para qualquer empresa e só aparece se os campos existirem em `empresas.json`:
- `etiqueta`: estado do contrato em poucas palavras ("contrato rescindido em 2026"). A empresa continua na lista.
- `destaque`: `texto` com os fatos e as datas, `aviso` com o que aquilo **não** prova, e `pedido`, se houver modelo.
- `linha_do_tempo`: lista em ordem, cada ponto com `data`, `texto`, `fonte` e `url` do documento.
- `pagamentos`: `titulo`, `periodo`, `total`, `itens` (`periodo`, `valor`), `antes` (o histórico anterior), `nota`, `fonte`, `url`, `consultado_em` e `conferido` (`em`, `como`).

Some os pagamentos pelo CNPJ completo e só pelas linhas de valor pago. Empenho anulado não é devolução. **Refaça a soma por outro caminho** antes de mostrar e diga no texto se a fonte não informa o número do contrato. Peça o ok da pessoa antes de criar o destaque.
