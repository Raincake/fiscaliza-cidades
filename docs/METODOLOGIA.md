# Metodologia — como medir o lixo e calcular o prejuízo

> Valores entre `⟨ ⟩` são parâmetros que a página deixa ajustar; os padrões e as fontes ficam em `cidades/<cidade>/dados.json`.

## 1. Três quantidades de lixo diferentes (não misturar)

| Nome | O que é | Fonte |
|---|---|---|
| **Lixo coletado** | O que o caminhão recolhe porta a porta (domiciliar + comercial pequeno). | LDO/LOA, SNIS/SINISA, contrato |
| **Lixo de limpeza urbana** | Varrição, praias, capina, bocas de lobo, entulho em terrenos. Pago pela prefeitura, mas fora da coleta domiciliar. | Contrato de limpeza urbana, medições mensais (pedir via LAI) |
| **Lixo difuso** | O que ficou no chão e ninguém recolheu ainda: praia, mangue, rio, sarjeta. É o que vai para a boca de lobo. É o que os mutirões medem. | Mutirões (medido), estimativa |

A calculadora fala principalmente do **lixo difuso** e do **custo que ele gera depois**. O lixo coletado entra como contexto (escala, custo por tonelada, reciclagem).

## 2. Lixo difuso: o que dá para afirmar (revisão 2, 2026-11-14)

**Quase nenhuma cidade tem dado confiável sobre a quantidade de lixo difuso.**
- A prefeitura costuma divulgar o total só à imprensa, sem local, data, pesagem ou separação entre praia, rua e varrição. Uma fala assim tem selo 1.
- Os mutirões cidadãos também não têm registro público padronizado.

Por isso a calculadora:
1. **não estima** o total de lixo difuso a partir dos mutirões nem a partir da declaração oficial;
2. mostra a declaração oficial com o aviso "divulgado sem documentação de origem" e registra essa ausência em **falhas documentais**;
3. usa os mutirões verificados (força 2, ver `MUTIROES.md`) como **evidência pontual**: "em tal data, em tal trecho, havia X kg", com autoria;
4. deixa a quantidade como parâmetro ajustável, com faixa larga e o motivo da incerteza escrito, até que o pedido de informação P3 traga dado por praia.

O protocolo de campo dos mutirões está em `MUTIROES.md`. As categorias seguem OpenLitterMap / Ocean Conservancy, para dar para comparar com outras cidades.

## 2.1 Custo de operação × custo evitável (a regra mais importante)
Limpar a cidade sempre vai custar algo. "Prejuízo" é só a parte **evitável**: o que se gastaria a menos com prevenção (lixeira, educação, seletiva, cesto retentor, manutenção antes do verão). A página mostra duas linhas, sem misturar:
- **Quanto a cidade gasta** com lixo, limpeza e drenagem (dados oficiais, sem estimativa).
- **Quanto disso é evitável** (estimativa, com faixa e fração ajustável).
Assim a prefeitura não consegue rebater com "vocês contaram o serviço normal como prejuízo".

## 3. A cascata de custos (o "dominó")

Cada etapa tem fórmula, parâmetros e etiqueta de fonte. A página mostra a cascata acumulando.

| # | Etapa | Fórmula (simplificada) | Dados necessários |
|---|---|---|---|
| 1 | **Recolher o lixo difuso** | t difuso × ⟨R$/t limpeza urbana⟩ | contrato de limpeza urbana (R$/t ou R$/km varrido) |
| 2 | **Desentupir bocas de lobo e redes** | horas de caminhão hidrojato/ano × ⟨R$ por hora⟩ | horas usadas (pedido P4); preço por hora do contrato, ata ou planilha **da própria cidade** (2026-11-24) |
| 3 | **Obra emergencial** | bocas de lobo refeitas/ano × ⟨R$ por boca de lobo⟩ | ordens de serviço (pedido P4); preço de reforma ou, sem ele, de construção na planilha de obra da cidade |
| 4 | **Limpar valas, córregos e galerias** | km limpos/ano × ⟨R$ por km⟩ | contrato de limpeza de valas da cidade; sem preço da cidade, a pessoa simula |
| 5 | **Alagamento — imóveis** | domicílios afetados × ⟨dano médio por domicílio⟩ × ⟨fração atribuível ao lixo⟩ | Defesa Civil (pontos e ocorrências), IBGE (domicílios), estudos de dano |
| 6 | **Alagamento — bens públicos** | reparos de vias, equipamentos, horas extras | Defesa Civil, decretos de emergência |
| 7 | **Saúde** | casos de leptospirose/diarreia × ⟨custo SUS por caso⟩ | DATASUS/SINAN (casos por município) |
| 8 | **Turismo** (fora da soma padrão; aparece à parte, ligável) | turistas × ⟨% que evita lugar sujo⟩ × ⟨gasto médio⟩ | estudos de percepção de praia; dados de turismo municipais |
| 9 | **Aterro e reciclagem perdida** | t não reciclada × (⟨R$/t transbordo+aterro⟩ + ⟨valor do material⟩) | contrato de transbordo/aterro, preços de recicláveis (CEMPRE) |

### 3.1 A "fração atribuível ao lixo" (o ponto mais frágil)
Alagamento tem muitas causas: maré alta, chuva extrema, impermeabilização, rede subdimensionada. Não dá para dizer que 100% é culpa do lixo. A página usa `⟨fração atribuível⟩` com padrão conservador (ex.: 10%–30%) e explica o porquê. Isso protege o projeto da crítica "vocês exageraram". Melhor errar para menos e ainda assim mostrar um número grande.

### 3.2 Saída da conta
```
custo_anual = Σ etapas (mínimo, provável, máximo)
custo_por_habitante = custo_anual / população (IBGE)
custo_por_dia = custo_anual / 365
equivalências = "isso daria para pagar X cestos retentores / Y meses de coleta seletiva / Z salários de agente de limpeza"
```
As equivalências são o que vira post.

## 4. Propostas que reduzem cada etapa (o lado construtivo)

| Etapa | Proposta | O que pedir/medir |
|---|---|---|
| 1 | Mais lixeiras e ecopontos na orla; lixeira em temporada | nº de lixeiras por km de praia |
| 2–3 | **Cesto/grade retentora removível na boca de lobo** (modelo "bueiro ecológico" de São Paulo): quando uma boca de lobo for aberta para reparo, instalar dispositivo que permita limpar sem quebrar | custo do cesto vs. custo de uma quebra; cidades que já usam |
| 4 | Plano de manutenção preventiva antes do verão (calendário público) | cronograma de limpeza de galerias |
| 9 | Coleta seletiva porta a porta + cooperativa | meta da LDO vs. média do estado |


## 5. Planejado × executado (fiscalização de verdade)
LDO e LOA são **intenção**. O que importa é o que foi **empenhado, liquidado e pago**. Quando o Tribunal de Contas do estado tem API (em SP, o TCE-SP tem), ela traz cada empenho por fornecedor e mês; com ela a página mostra, por contrato e por ação (drenagem, conservação, seletiva):
- previsto na LDO → aprovado na LOA → pago no ano;
- meta física (t) → realizado (t, quando o e-SIC responder).
Diferença grande entre previsto e pago é pergunta, não acusação.

## 6. População
Per capita usa a população residente (IBGE). Em cidade turística, mostre também "por domicílio" e avise que parte do lixo é de quem visita.

## 7. Incerteza
- Cada parâmetro tem `min`, `provavel`, `max`.
- A faixa total é a soma dos mínimos e a dos máximos (simples e honesto). Se quiser refinar depois: Monte Carlo com 10 mil sorteios, mostrando percentis 10–90.
- Etiqueta de confiança por etapa: alta (oficial/LAI), média (medido/referência local), baixa (referência de fora/estimativa).
