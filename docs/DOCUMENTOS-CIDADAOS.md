# Documentos enviados por cidadãos

> Versão 1 · 2026-11-14. Exemplos: resposta a pedido de informação, ofício, planilha que a prefeitura mandou por e-mail. Quanto mais documentos, melhor, desde que cada um seja conferido e proteja quem enviou.

## 1. Como entra
1. A pessoa envia o arquivo **original**, sem editar, junto com o "envelope" dele: o e-mail completo, o número do protocolo e o print da tela do sistema de onde baixou.
2. A subskill `verificar-documento` faz quatro coisas:
   - confere a origem e dá a **régua de autenticidade**;
   - tarja os dados pessoais;
   - extrai os números para fichas em `dados.json`;
   - registra as lacunas.
3. Publica-se **a cópia tarjada** em `cidades/<cidade>/documentos-cidadaos/AAAA-MM-DD_<tema>/`, com a ficha de verificação. O original sem tarja **fica só com quem enviou**: o projeto não guarda dados pessoais.
4. O documento aparece como **"documento obtido por cidadão via pedido de informação"**. É fonte de pesquisa, com autoria anônima.

## 2. Régua de autenticidade (0 a 4 barras, mesmo desenho do selo de confiança)
| Barras | Nome na tela | Quando |
|---|---|---|
| ▮▮▮▮ 4 | **Autenticado** | Tem **assinatura digital ICP-Brasil** válida, conferida no validador oficial do governo ([validar.iti.gov.br](https://validar.iti.gov.br)), **ou** tem código de autenticidade/QR que abre o mesmo documento no site oficial |
| ▮▮▮▯ 3 | **Origem confirmada** | Sem assinatura digital, mas o protocolo existe no sistema oficial (e-SIC, Fala.BR) **e** o e-mail veio de um domínio oficial (por exemplo, `@<cidade>.<uf>.gov.br`), com cabeçalho que comprova o envio (DKIM/SPF) |
| ▮▮▯▯ 2 | **Coerente** | A origem não foi confirmada, mas o conteúdo bate com outras fontes públicas: número de contrato, CNPJ, valores e datas iguais aos do Diário Oficial, do PNCP ou do TCE |
| ▮▯▯▯ 1 | **Só enviado** | Não dá para confirmar a origem nem cruzar o conteúdo. Fica guardado e não entra nas contas |
| ▯▯▯▯ 0 | **Recusado** | Sinais de edição (metadados incoerentes, fontes misturadas, valores que contradizem documento oficial sem explicação) ou envio sem o original |

Observação: a régua mede **se o documento é da prefeitura**. O selo de confiança de cada número tirado dele continua valendo à parte. Por exemplo, uma resposta autenticada pode dizer "não dispomos dessa informação". Nesse caso o documento recebe 4 na régua, e o dado que faltou vira falha documental.

## 3. O que é tarjado
| Tarjar sempre | Manter |
|---|---|
| Nome, CPF, RG, endereço, telefone e e-mail de quem pediu | Nome do órgão, número do protocolo, datas |
| Dados de terceiros pessoas físicas (moradores, trabalhadores, voluntários) | Razão social e CNPJ de empresas contratadas (não são dados pessoais) |
| Nome e CNPJ de MEI ou empresário individual (aparece só a qualificação "microempreendedor individual") | Cargo de quem assina pela prefeitura |
| Assinatura manuscrita e número de matrícula | Valores, quantidades, contratos |

O **nome do servidor** que assina um ato oficial no exercício do cargo é, em regra, público. Mesmo assim, por cautela, a página mostra **só o cargo**. Esse ponto vai para o advogado.

## 4. Formas de envio (a decidir)
Pull request no GitHub (para quem sabe usar), e-mail do projeto ou formulário simples. Em qualquer caso, quem envia declara que o documento é original e que o recebeu da prefeitura.
