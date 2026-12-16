# panorama-gastos

Mostra para onde vai o dinheiro da prefeitura, só com fontes de força 4.

1. **Por área:** consulte a API SICONFI DCA Anexo I-E, ano a ano, pelo código IBGE. Use o valor **pago**. Destaque Defesa Civil (06.182), resíduos (17.512), serviços urbanos (15.452), comunicação social (04.131), cultura (13), turismo (23.695), saúde e educação.
2. **Por fornecedor:** use a API de despesas do TCE do estado (em SP, `transparencia.tce.sp.gov.br/api/json/despesas/<municipio>/<ano>/<mes>`) e agrupe por CNPJ ou nome. Guarde os dados brutos numa pasta `_` local, porque são grandes.
3. **Contratos:** busque no PNCP pelo `cnpjOrgao` e no Diário Oficial (extratos, aditamentos e inexigibilidades).
4. **Eventos:** são contratos de inexigibilidade de artistas, produtoras, som e estrutura. Um evento divulgado sem contrato encontrado **não** é tratado como gasto público. Ele vira pedido de informação (modelo P9).
5. Quando o lixo não estiver na função própria (17.512), registre isso como falha documental, porque impede comparar a cidade com outras.
6. Saída: tabela por ano, com link para cada fonte, e a lista de perguntas abertas. Sem adjetivos.
