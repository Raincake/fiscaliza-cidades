# calculadora

Monta os parâmetros da página: quanto a cidade gasta e quanto disso é evitável.

1. **Gasto** (só nota 4): contratos de coleta, destinação, seletiva, limpeza urbana e drenagem, conferidos pelo valor **pago** (TCE ou portal), não só pelo contratado.
2. **Evitável** (estimativa): cada etapa da cascata de `METODOLOGIA.md` §3, com mínimo, provável e máximo. Para cada parâmetro, cite a fonte do preço de referência e de onde vem a fração atribuível.
3. Etapas que dependem de dado sem documento ficam **desligadas por padrão** e aparecem com o aviso "a prefeitura não documenta".
4. Nunca use a percepção do usuário como número. Ela vira pergunta em pedido de informação.
5. Teste as fórmulas com `app/js/calculo.js` antes de atualizar a página.

## Preço oficial da própria cidade (regra de 2026-11-24)
- A calculadora só usa sozinha número **da própria cidade**. Preço de tabela de outro lugar (SIURB, de São Paulo) e premissa do projeto ficam vazios: a pessoa simula.
- Durante a coleta, procure o preço unitário nos documentos da cidade: planilha de contrato, ata de registro de preço, licitação de limpeza de bocas de lobo, desassoreamento ou reforma. Achou? Registre em `dados.json` com o mesmo id do parâmetro (`preco_hidrojato_h`, `param_preco_intervencao`, `preco_valas_km`), `etiqueta: "oficial"` (ou `"conta"` se for divisão de valores oficiais), selo e fonte com link. Assim ele entra na conta e aparece como documentado.
- Faixa (mínimo a máximo) só quando o documento traz uma faixa ou mais de um preço. Número simulado é um valor só.


## Unidades das etapas
As prefeituras costumam contratar assim, então a calculadora conta assim:
- **Etapa 2:** horas de caminhão hidrojato/sugador (`param_horas_hidrojato_ano`) × R$ por hora (`preco_hidrojato_h`). Fonte típica: contrato ou ata de locação de caminhão combinado, ou item "limpeza mecânica dos sistemas de drenagem" (INFRA 67200) em planilha de obra.
- **Etapa 3:** bocas de lobo refeitas (`param_intervencoes_ano`) × R$ por boca de lobo (`param_preco_intervencao`). Prefira reforma; sem ela, a construção de boca de lobo simples, dito na ficha.
- **Etapa 4:** km de valas e córregos limpos (`param_km_valas_ano`) × R$ por km (`preco_valas_km`).
- Planilha oficial da prefeitura que adota composição SIURB, CDHU ou SINAPI conta como documento da cidade; a origem da composição vai em `lacunas`.
- Gasto real da cidade numa etapa (contrato de hidrojato, limpeza de valas, desassoreamento) leva `"domino": "e2"` (a etapa). Aparece em "Parte documentada pela cidade", fora da soma, com a simulação da etapa comparada a ele.
- Busca: PNCP (`/api/search`, `/compras/{ano}/{seq}/itens` e `/resultados`), portal de licitações e Diário Oficial. Sem nome de pessoa física nem de empresa individual.
