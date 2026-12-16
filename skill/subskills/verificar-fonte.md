# verificar-fonte

Confere um número ou fato e devolve a ficha com o selo de confiança.

1. Ache o documento original. Não use matéria, post ou resumo quando o documento existir: Diário Oficial, lei, contrato, empenho no TCE ou PNCP.
2. Copie o **trecho exato**, com a página. Confira a unidade (t, t/mês, %, R$) e o período (mês, ano, contrato).
3. Salve uma cópia em `cidades/<cidade>/fontes/`.
4. Dê a nota (0–4) pela árvore de `VERIFICACAO.md` §2. Registre as lacunas.
5. Se o número que o usuário trouxe for diferente do documento, diga isso claramente e mostre os dois.
6. Se dois documentos oficiais divergirem, mostre os dois e rebaixe a nota.
7. Saída: a ficha JSON + uma frase para o usuário com link e trecho.

Preço de referência (custo "normal"): só de tabela oficial (SINAPI, SICRO, SIURB, CADTERC ou o painel de preços), com código, data-base e se é com ou sem desoneração. Sem isso, o preço não entra.
