# Os temas: o que dá para fazer com dado oficial

> Levantamento de 2026-12-15. **Testado** = a fonte respondeu com dado de um município. **A testar** = a fonte existe, mas o dado municipal ainda não foi aberto. Os limites de cada fonte podem mudar.

A ordem é a sugerida para começar. A pessoa pode escolher qualquer uma.

| # | Tema | id | Fonte oficial | Atualiza | Esforço | Situação |
|---|---|---|---|---|---|---|
| 1 | Orçamento e contas | `orcamento` | Tesouro, SICONFI (DCA, RREO, RGF) | 2 a 4 meses | baixo | coleta automática |
| 2 | Saneamento e água | `saneamento` | Censo 2022 (6803, 6805, 6892); SINISA | 10 anos / ano | baixo | coleta automática |
| 3 | Assistência social e primeira infância | `assistencia` | MDS, dados do CadÚnico e do Bolsa Família | mês | baixo | coleta automática |
| 4 | Limpeza urbana | `limpeza` | Diário Oficial, PNCP, Tribunal de Contas, LDO e LOA | diário / mês | alto | guiada pelas subskills |
| 5 | Saúde | `saude` | SIOPS (gasto); CNES (unidades) | 2 meses / mês | baixo | testado |
| 6 | Licitações, contratos e obras | `contratos` | PNCP; Tribunal de Contas do estado; Obrasgov | diário / mês | médio | PNCP testado |
| 7 | Demografia | `demografia` | IBGE, agregados 6579 (estimativa) e 9606 (Censo 2022) | ano / 10 anos | baixo | testado |
| 8 | Emprego e renda | `emprego` | IBGE, Cadastro de Empresas (9509) e PIB (5938); Novo CAGED | ano / mês | baixo a médio | IBGE testado |
| 9 | Educação | `educacao` | INEP (Censo Escolar, IDEB); SIOPE | ano / 2 anos | médio | a testar |
| 10 | Meio ambiente e clima | `clima` | CEMADEN; INPE Queimadas; MapBiomas | hora a ano | médio | CEMADEN testado |
| 11 | Desigualdade | `desigualdade` | Censo 2022 (10295); CadÚnico | 10 anos / mês | médio | a testar |
| 12 | Igualdade de gênero | `genero` | Censo 2022; TSE; MDS | variada | médio | MDS testado |
| 13 | Habitação | `habitacao` | Censo 2022; Ministério das Cidades | irregular | médio | a testar |
| 14 | Mobilidade | `mobilidade` | SENATRAN (frota); DATASUS (mortes no trânsito) | mês / ano | médio | a testar |
| 15 | Inclusão digital | `digital` | Anatel (banda larga); Censo 2022 | mês / 10 anos | médio | a testar |
| 16 | Segurança e justiça | `seguranca` | Secretaria de Segurança do estado | mês | médio | muda em cada estado |
| 17 | Políticas urbanas | `urbanas` | IBGE MUNIC; leis municipais | irregular | alto | a testar |
| 18 | Capacitação profissional | `capacitacao` | Censo Escolar; SISTEC | ano | alto | a testar |
| 19 | Governança regional | `regional` | CNPJ e contratos de consórcios; MUNIC | irregular | alto | a testar |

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
