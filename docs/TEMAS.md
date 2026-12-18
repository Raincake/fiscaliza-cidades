# Os temas: o que dá para fazer com dado oficial

> Levantamento de 2026-12-16. **Coleta pronta** = há programa, testado em cidades de mais de um estado, menos onde diz "só em SP". **A testar** = a fonte existe, mas o dado municipal ainda não foi aberto. Os limites de cada fonte podem mudar.

A ordem é a sugerida para começar. A pessoa pode escolher qualquer uma.

| # | Tema | id | Fonte oficial | Atualiza | Situação |
|---|---|---|---|---|---|
| 1 | Orçamento e contas | `orcamento` | Tesouro, SICONFI (DCA, RREO, RGF) | 2 a 4 meses | coleta pronta |
| 2 | Saneamento e água | `saneamento` | Censo 2022 (6803, 6805, 6892); SINISA | 10 anos / ano | coleta pronta |
| 3 | Assistência social e primeira infância | `assistencia` | MDS, dados do CadÚnico e do Bolsa Família | mês | coleta pronta |
| 4 | Limpeza urbana | `limpeza` | Diário Oficial, PNCP, Tribunal de Contas, LDO e LOA | diário / mês | pesquisa guiada pelas subskills |
| 5 | Saúde | `saude` | Tesouro (DCA); SIOPS; DATASUS (CNES, SINASC, SIM, SIH); cobertura da atenção primária | mês / ano | coleta pronta |
| 6 | Licitações, contratos e obras | `contratos` | PNCP; Obrasgov; em SP, Tribunal de Contas (despesas, licitações e painel de obras) | diário / mês | coleta pronta; parte só em SP |
| 7 | Demografia | `demografia` | IBGE: estimativas, Censos e Registro Civil | ano / 10 anos | coleta pronta |
| 8 | Emprego e renda | `emprego` | Novo CAGED; RAIS Mensal; IBGE (Cadastro de Empresas, Censo 2022, PIB) | mês / ano | coleta pronta; a planilha do CAGED pode exigir baixar à mão |
| 9 | Educação | `educacao` | INEP (alfabetização, IDEB, Censo Escolar, rendimento); Censo 2022; Tesouro (DCA); SIOPE | ano / 2 anos | coleta pronta |
| 10 | Meio ambiente e clima | `clima` | INPE (PRODES, Queimadas); Atlas de Desastres; ANA; CEMADEN; Tesouro; em SP, Inventário Florestal e CETESB | mês / ano | coleta pronta; parte só em SP |
| 11 | Desigualdade | `desigualdade` | Censo 2022 (10295); CadÚnico | 10 anos / mês | a testar |
| 12 | Igualdade de gênero | `genero` | Censo 2022; TSE; IBGE MUNIC; DATASUS (SINAN) | variada | coleta pronta |
| 13 | Habitação | `habitacao` | Censo 2022; Ministério das Cidades | irregular | a testar |
| 14 | Mobilidade | `mobilidade` | IBGE (frota, Censo 2022); SENATRAN; DATASUS (SIM); Tesouro; em SP, Infosiga | mês / ano | coleta pronta; parte só em SP |
| 15 | Inclusão digital | `digital` | Anatel (banda larga); Censo 2022 | mês / 10 anos | a testar |
| 16 | Segurança | `seguranca` | Secretaria de Segurança do estado; DATASUS (SIM); IBGE MUNIC; Tesouro | mês / ano | coleta pronta só em SP |
| 17 | Políticas urbanas | `urbanas` | IBGE MUNIC; leis municipais | irregular | a testar |
| 18 | Capacitação profissional | `capacitacao` | Censo Escolar; SISTEC | ano | a testar |
| 19 | Governança regional | `regional` | Tesouro (rateio e convênios); IBGE (MUNIC, regiões metropolitanas, REGIC); em SP, Tribunal de Contas | ano | coleta pronta; parte só em SP |

**Coleta pronta:** há um programa em `skill/ferramentas/` que busca os números pelo código da cidade.

**Segurança fora de SP:** mortes por agressão (SIM), guarda municipal (MUNIC) e gasto (Tesouro) são nacionais. As ocorrências vêm da secretaria do estado ou da planilha do SINESP VDE (gov.br/mj), que traz o nome do município e nem sempre tem roubo e furto.

## Cuidados
- O Censo é de 2022. A página precisa dizer o ano.
- CadÚnico mede quem está cadastrado, não toda a pobreza da cidade.
- Tema com dado pessoal sensível usa só o total do município.
- Tema sem pesquisa aparece como "na fila", nunca com número solto.

## Armadilhas já encontradas
| Armadilha | O que fazer |
|---|---|
| O campo `bpc_residencia_total_i` do MDS repete o mesmo valor em todos os meses | usar `bpc_ben_i` |
| Campos do MDS vêm zerados no mês mais novo | zero vira "ainda não publicado", e o mês fica fora |
| No SINISA há municípios com valores impossíveis | número improvável desce para selo 1 e não vira fato |
| Saúde tem valores um pouco diferentes no SIOPS e no Tesouro | escolher uma fonte e dizer qual |
| O lixo coletado no SINISA soma o domiciliar e o da limpeza urbana | só o domiciliar se compara à meta de coleta |
| No RREO, a coluna `<MR-5>` de dezembro é julho | contar os meses de trás para frente |
| A população do SICONFI pode ser de outro ano | dizer a fonte e o ano em toda conta por morador |
| IBGE, estimativa de população (6579) | a base mudou depois do Censo 2022: estimativa e Censo não se comparam, nem estimativas de bases diferentes |
| IBGE, Censo a Censo | o limite do município pode ter mudado: use a variação que o IBGE já ajusta (4709) |
| Nos agregados do IBGE, "-" é zero; "..", "..." e "X" são falta de dado | nunca gravar 0 no lugar deles |
| No TabNet do DATASUS, "-" é zero, mas ano ainda não publicado também sai "-" | usar só os anos que a página lista como finais |
| SINAN (violência) mistura lesão autoprovocada | filtrar "Não"; com menos de 5 casos, não publicar o número |
| Cobertura da atenção primária passa de 100% | é capacidade das equipes, não atendimento |
| SIOPS e Tesouro podem dar repasses diferentes no mesmo ano | citar os dois e perguntar |
| A prefeitura pode deixar de declarar uma linha num ano | a queda é falsa: conferir no RREO antes de escrever |
| Novo CAGED revisa os meses anteriores a cada edição | usar sempre a última, na série com ajustes |
| CAGED conta o local de trabalho; o Censo, a moradia | não somar nem dividir um pelo outro |
| INEP muda tabelas e colunas da Sinopse de um ano para o outro | achar a coluna pelo cabeçalho |
| IDEB não tem meta para 2023 e 2025 | não comparar com a meta antiga |
| Creche conveniada conta como rede privada | dizer de que rede é o número |
| SSP-SP: `tipoGrupo` sem acento devolve o total do estado, sem avisar | conferir com a tabela anual |
| Crime registrado, notificação e desastre registrado não são o total do que aconteceu | dizer isso no texto |
| O Atlas de Desastres pode ter registro provisório ou repetido | comparar mortes com o boletim oficial; abaixo do oficial, selo 1 |
| Foco de calor não é incêndio confirmado; estação de chuva mede um ponto | dizer isso no texto |
| SENATRAN não traz código do IBGE e tem nomes repetidos entre estados | filtrar por estado e nome, ou usar a Pesquisa 22 do IBGE |
| Consórcio de empresas tem nome igual ao de consórcio público | separar pela natureza jurídica do CNPJ (1210 ou 1228) |
| Rateio zero no Tesouro não prova que não houve pagamento | pode estar na conta de serviços |
| PNCP: a publicação cresceu desde 2023 | aumento de um ano para o outro pode ser só mais publicação |
| PNCP: concessão entra pelo valor de todos os anos, e há valor repetido ou trocado | olhar os maiores contratos antes de somar |
| Dados de candidatos do TSE trazem nomes | gravar só contagens |
