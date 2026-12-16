# Preços de referência: de onde vem o "custo normal"

> Versão 1 · 2026-11-14. Responde à pergunta: **qual é a fonte que diz quanto um serviço deveria custar?**

## 1. Quem define o teto de uma licitação

A prefeitura não escolhe o preço de forma livre. A **Lei 14.133/2021, art. 23**, manda que o valor estimado seja compatível com o mercado e diz de onde ele deve sair ([texto da lei](https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14133.htm)):

| Tipo de serviço | Fontes de preço (na ordem da lei) |
|---|---|
| **Serviços em geral** (§1º), como coleta e limpeza | I. Painel de Preços do governo federal, até a mediana · II. contratações parecidas feitas no último ano · III. tabelas de referência e mídia especializada · IV. no mínimo 3 orçamentos de fornecedores · V. base nacional de notas fiscais |
| **Obras e engenharia** (§2º), como drenagem e galerias | I. **SINAPI** (Caixa) ou **SICRO** (DNIT), até a mediana · II. tabelas e mídia especializada · III. contratações parecidas · IV. notas fiscais |
| Estados e municípios (§3º) | Podem usar tabela própria quando não houver dinheiro da União. Exemplos: **SIURB** (cidade de SP) e CPOS (estado de SP) |

Outros pontos da lei:
- O orçamento pode ser **sigiloso** (art. 24), mas não para os órgãos de controle. Depois da licitação ele tem de ser divulgado.
- **Sobrepreço** é o orçamento acima do mercado (art. 6º, LVI). **Superfaturamento** é o dano depois de assinado o contrato: medir mais do que foi feito, executar mal e coisas do tipo (art. 6º, LVII).

**O que isso quer dizer para o projeto:** todo edital precisa ter uma pesquisa de preços com fontes. Pedir essa pesquisa por LAI ("cópia da pesquisa de preços e da memória de cálculo do valor estimado do contrato X") mostra se o teto foi bem feito. Esse pedido entra nos modelos.

## 2. Fontes de preço que já testamos

| Fonte | Serve para | Acesso | Situação |
|---|---|---|---|
| **API de preços do Compras.gov.br**: `https://dadosabertos.compras.gov.br/modulo-pesquisa-preco/3_consultarServico?codigoItemCatalogo=<CATSER>&estado=SP` | Preços pagos em contratações públicas por código de serviço | Aberta, sem chave | Testado. CATSER **14265** coleta de lixo (214 registros em SP) · **16527** limpeza de fossa, esgoto e boca de lobo (183) · **14672** limpeza urbana (81). **Atenção:** as unidades são misturadas, então é preciso filtrar pela unidade de medida antes de comparar |
| **PNCP**: campos `valorTotalEstimado` e `valorTotalHomologado` | Teto e valor final de cada licitação | Aberta, sem chave | Testado |
| **SIURB/SP** (jul/2026, desonerada) | Hidrojato para drenagem: R$ 517,74/h (6071000) · desassoreamento de galeria: R$ 253,57/m³ (7022000) | Planilha aberta | Testado |
| **SINAPI** | Mão de obra e equipamentos para montar uma composição de limpeza de boca de lobo | Aberta | **Não existe composição pronta** de limpeza de boca de lobo |
| **CADTERC** (estado de SP) | Serviços terceirizados | Aberta | **Não tem volume de coleta nem de limpeza urbana.** Não serve |
| **SNIS**, IN023 (R$/t coletada) e IN043 (R$/km varrido) | Comparar com outras cidades | Download | Só até cerca de 2022. O **SINISA não tem mais esses indicadores** |
| [cesta-de-precos-pncp](https://github.com/Transparencia-Brasil/cesta-de-precos-pncp) (Transparência Brasil) | Comparar preços de contratos parecidos | Código aberto, ativo | A integrar |

## 3. Como a calculadora usa os preços

1. **Primeiro**, o preço do próprio contrato da cidade (nota 4).
2. **Se não houver**, a mediana de contratos parecidos no estado (API Compras/PNCP), com o código CATSER, a unidade e o período citados.
3. **Para drenagem**, o SIURB ou o SINAPI, com código, data-base e informação de desoneração.
4. A comparação "contrato da cidade × mediana do estado" aparece como **pergunta**, nunca como acusação. Uma diferença grande pode ter motivo, como distância do aterro, tamanho da cidade ou população flutuante.

## 4. Margem de negociação
A diferença entre o **teto** (`valorTotalEstimado`) e o **valor homologado** mostra quanto a disputa reduziu o preço. Quando essa diferença é muito pequena, ou quando só há um participante, vale olhar a concorrência daquela licitação (ver `INTEGRIDADE.md`).
