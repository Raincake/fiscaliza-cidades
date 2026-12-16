# Fontes abertas e APIs

> Levantamento de novembro de 2026. ✅ = respondeu sem chave no teste. Troque `<ibge>` pelo código de 7 dígitos da cidade.

## Servem para qualquer município
| Fonte | Para que serve | Acesso |
|---|---|---|
| **IBGE**: https://servicodados.ibge.gov.br/api/docs | Código da cidade, população (tabela 6579, variável 9324), domicílios | ✅ |
| **SICONFI**: https://apidatalake.tesouro.gov.br/docs/siconfi/ | Receita, despesa por área, pessoal | ✅ `/ords/siconfi/tt/dca?an_exercicio=2025&id_ente=<ibge>&no_anexo=DCA-Anexo I-E` |
| **PNCP**: https://pncp.gov.br/api/consulta/swagger-ui/index.html | Licitações e contratos | ✅ filtro `codigoMunicipioIbge` |
| **SINISA**: https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/saneamento/sinisa | Água, esgoto, lixo e drenagem | Planilhas |
| **SNIS (até 2022)** | Série antiga de saneamento | Planilhas |
| **MDS**: https://aplicacoes.mds.gov.br/sagi/servicos/misocial | CadÚnico e Bolsa Família por mês | ✅ |
| **SIOPS**: https://siops-consulta-publica-api.saude.gov.br/v1/ | Gasto com saúde | ✅ |
| **S2iD e Atlas de Desastres**: https://s2id.mi.gov.br · https://atlasdigital.mdr.gov.br | Ocorrências de alagamento e danos. Nem todo município registra | Consulta |
| **CEIS e CNEP (CGU)** | Empresas punidas | CSV diário |
| **Receita, dados abertos**: https://minhareceita.org | Situação do CNPJ | ✅ |
| **Portal da Transparência federal**: https://api.portaldatransparencia.gov.br | Transferências da União | Chave grátis |
| **DATASUS** | Casos e internações por município | TabNet |
| **Querido Diário**: https://queridodiario.ok.org.br | Busca em diários oficiais. Nem toda cidade está coberta | API aberta |
| **Base dos Dados**: https://basedosdados.org | Bases públicas já tratadas | Conta Google |

## Mudam em cada lugar
- **Diário Oficial e portal da transparência** da prefeitura. O link oficial de qualquer prefeitura está na planilha do [PNTP/ATRICON](https://pntp.atricon.org.br/dados-abertos/).
- **Tribunal de Contas do estado:** pagamentos por fornecedor. Em São Paulo há API aberta (`https://transparencia.tce.sp.gov.br/api/json/despesas/<municipio>/<ano>/<mes>`). Nos outros estados, procure no portal do tribunal.
- **Segurança pública:** cada estado publica do seu jeito.

## Projetos abertos para conhecer
[querido-diario](https://github.com/okfn-brasil/querido-diario) · [serenata-de-amor](https://github.com/okfn-brasil/serenata-de-amor) · [Transparência Brasil](https://github.com/Transparencia-Brasil) · [Queremos Saber](https://queremossaber.org.br) · [Achados e Pedidos](https://www.achadosepedidos.org.br) · [Alaveteli](https://github.com/mysociety/alaveteli) · [FixMyStreet](https://github.com/mysociety/fixmystreet) · [OpenLitterMap](https://github.com/OpenLitterMap/openlittermap-web) · [Marine Debris Tracker](https://debristracker.org)

## A inspiração
Cycling UK, "o custo de não tapar um buraco": consertar custa em média £53; não consertar, £1.372,57 por buraco. https://www.cyclinguk.org/article/cost-not-filling-hole
