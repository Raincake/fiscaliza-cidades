# pedido-lai

Monta pedidos de informação (Lei 12.527/2011) para a prefeitura de qualquer cidade e controla os prazos.

## 1. Descobrir o canal da cidade (não supor)
Cada prefeitura usa um canal diferente:
- e-SIC próprio;
- Fala.BR da CGU, para os municípios que aderiram;
- central 156;
- e-mail da Ouvidoria;
- atendimento presencial.

Passos:
1. Abra o portal da transparência da prefeitura. Pela LAI, art. 8, ele é obrigatório e precisa ter o link do SIC.
2. Procure "acesso à informação", "SIC", "e-SIC" e "ouvidoria" no site da prefeitura.
3. Ache o **decreto municipal** que regulamenta a LAI. Ele define prazos e instâncias de recurso, que podem ser mais curtos que os 20+10 dias da lei federal. Busque "decreto acesso à informação <cidade>" no Diário Oficial.
4. A Câmara Municipal tem um SIC separado.
5. Registre o canal, o decreto e os prazos em `cidades/<cidade>/config.json` (campos `canais` e `sic`), com o link de cada um.

## 2. Montar os pedidos
- Faça um pedido por assunto e por secretaria. Peça documentos que já existem (medição, contrato, planilha), não análises.
- Peça os arquivos em formato aberto (xlsx ou csv).
- Não escreva o motivo do pedido. A lei proíbe exigir justificativa (LAI, art. 10, §3º).
- Use os modelos de `PEDIDOS-LAI.md` e troque os números de contrato pelos que aparecem no Diário Oficial da cidade.

## 3. Quem envia
O pedido precisa ser feito em nome de uma pessoa física (com nome e CPF) ou de uma empresa ou entidade (com CNPJ). A skill **prepara o texto**, e o usuário envia pelo canal oficial. A skill nunca envia nada sozinha.

## 4. Prazos e recurso
- Anote o protocolo, a data e o prazo em `cidades/<cidade>/pedidos/controle.json`.
- Quando o prazo vencer sem resposta, ou a resposta vier incompleta, prepare o recurso com o modelo de `PEDIDOS-LAI.md` §5.
- Quando a resposta chegar, guarde o PDF, rode `verificar-fonte` nos números e suba a nota dos dados que foram documentados.

## Fontes para achar o canal
- **156:** código da Anatel que cada prefeitura pede à operadora. Não existe em toda cidade.
- **Fala.BR:** lista de órgãos que aderiram em https://falabr.cgu.gov.br/web/orgao (coluna "Adesão à LAI").
- **Site oficial de qualquer prefeitura e câmara:** planilha de dados abertos do PNTP/ATRICON, em https://pntp.atricon.org.br/dados-abertos/. A mesma planilha traz a nota de transparência do portal.

## Lacunas típicas: o que quase nunca é público e quase sempre exige pedido
Use esta lista em qualquer cidade. Em cada item, troque os números de contrato e os nomes de empresas pelos que aparecem no Diário Oficial ou no PNCP **da cidade analisada**.
1. Toneladas de lixo por origem e por mês (domiciliar, praia, varrição, entulho, seletiva).
2. Quem presta cada serviço hoje, sobretudo depois de contratos emergenciais ou rescindidos.
3. Tabela de valores, memória de cálculo, arrecadação e fundo da taxa do lixo.
4. Contratos, parcerias e atos de uso de espaço público em shows e eventos, incluindo camarotes pagos.
5. As consultas ao CEIS e ao CNEP e as certidões juntadas antes de cada contrato e prorrogação (Lei 14.133, art. 91, §4º).
6. Cadastro de bocas de lobo, desobstruções e obras de drenagem.
7. Pontos de alagamento, ocorrências e plano de redução de riscos.
8. A pesquisa de preços que definiu o teto de cada licitação.
9. O método das metas da LDO e do PPA (por exemplo, a meta de reciclagem).
10. Medições mensais dos contratos (o que foi medido e o que foi pago).

A skill **não protocola**: ela prepara o texto e mostra o canal. Quem pede é o morador.
