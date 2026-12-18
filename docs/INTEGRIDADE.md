# Integridade dos fornecedores

> Como verificar uma empresa contratada e o que escrever.

## 1. Como chamamos a falta de informação

| Use | Não use | Por quê |
|---|---|---|
| **falha documental**, **lacuna de transparência**, **informação não publicada**, **diligência não documentada** | "desonestidade", "fraude", "esconde", "acoberta" | Falar em desonestidade é atribuir intenção, e sem prova isso pode virar calúnia ou difamação (Código Penal, arts. 138 e 139) e gerar ação de indenização. Dizer que a informação não foi publicada é um fato que dá para verificar |

No card de cada empresa, nesta ordem:
1. **Selo** em pixel: `FALHA DOCUMENTAL` (tarja `--sinal`, padrão Bayer).
2. **Frase**: "A prefeitura não publicou a verificação de integridade desta empresa."
3. **Base**: "A Lei 14.133/2021, art. 91, §4º, exige essa verificação antes de assinar ou prorrogar."
4. **Ação**: "Pedimos o documento (P10, protocolo…)" e o link "o que é isso?", que abre o glossário da Ajuda.

O card usa só o selo. Os três termos ("falha documental", "lacuna de transparência", "diligência não documentada") são explicados no glossário da Ajuda, para o card não ficar pesado.

## 2. A lei já exige que a prefeitura verifique o fornecedor
A **Lei 14.133/2021, art. 91, §4º**, manda a administração fazer três coisas antes de assinar ou prorrogar um contrato:
- consultar o **CEIS** e o **CNEP**;
- emitir certidões negativas de inidoneidade, impedimento e débitos trabalhistas;
- **juntar essas consultas ao processo**.

Portanto, essas consultas devem existir em cada processo. Se não estão publicadas, o caminho é pedir cópia por LAI (pedido P10). Se o processo não tiver a consulta, isso é uma falha documental com base legal. Antes de publicar, conferir a redação exata do artigo no texto oficial.

### P10. Pedido sobre a verificação dos fornecedores
```
Com base na Lei 12.527/2011, solicito, para os Contratos [números], cópia das consultas ao CEIS e ao CNEP e das certidões juntadas ao processo antes da assinatura e de cada prorrogação (art. 91, §4º, da Lei 14.133/2021, ou norma equivalente vigente à época), bem como a documentação de habilitação jurídica, fiscal e econômico-financeira apresentada pelas contratadas, e eventual avaliação de programa de integridade (art. 25, §4º, da Lei 14.133/2021, quando aplicável).
```

## 3. O que conta como resultado
- **Nada encontrado** nas fontes X, Y e Z, com data da consulta: é um resultado válido e aparece assim na página.
- **Registro encontrado**: aparece com o termo exato da fonte ("sancionada no CEIS até…", "ré em ação civil pública nº…", "citada em reportagem de…"), mais o link e a data.
- **Fonte inacessível** (exige cadastro, pagamento ou login): aparece como lacuna de transparência do sistema, não da empresa.

## 4. Checklist de integridade (base da subskill `integridade-fornecedor`)

| # | Ponto | Fonte | Acesso | Sinal de alerta objetivo |
|---|---|---|---|---|
| 1 | Situação e idade do CNPJ | https://minhareceita.org/<cnpj> · https://brasilapi.com.br/api/cnpj/v1/<cnpj> | API aberta | Suspensa, inapta ou nula, na matriz ou numa filial (dizendo qual); baixada, só na matriz. Filial que a empresa fechou não é problema, e a matriz nem sempre termina em 0001; "inexistência de fato"; aberta de 12 a 24 meses antes da licitação; CNAE sem relação com o objeto |
| 2 | Capacidade econômica | Receita (capital), edital, balanço | Aberto | Capital muito abaixo do valor anual do contrato ou do mínimo do edital (Lei 14.133, art. 69) |
| 3 | Endereço | Receita + mapa | Aberto | Endereço residencial ou sala virtual; mesmo endereço de concorrentes ou consorciadas |
| 4 | Sócios e vínculos | QSA da Receita; CNPJ dos sócios PJ | API aberta | Sócia PJ inapta ou baixada; sócio, endereço ou contador em comum entre licitantes; troca de sócios perto da licitação |
| 5 | Histórico societário | JUCESP (pago) · DOE Empresarial | Pago / aberto | Saída de sócios antes do certame; sucessão para escapar de sanção (Lei 14.133, art. 160) |
| 6 | CEIS / CNEP | CSV diário: `https://dadosabertos-download.cgu.gov.br/PortalDaTransparencia/saida/ceis/AAAAMMDD_CEIS.zip` (e `/cnep/`) | CSV aberto (web com anti-robô; API com chave) | Registro vigente na matriz ou em qualquer filial (buscar pelos 8 primeiros dígitos). Ver a **abrangência** e a data final |
| 7 | Consulta consolidada do TCU | `https://certidoes-apf.apps.tcu.gov.br/api/rest/publico/certidoes/<cnpj>?seEmitirPDF=false` | API aberta | "Consta" em Inidôneos, CEIS ou CNEP |
| 8 | Improbidade | CNIA/CNJ | Captcha, consulta manual | Condenação com proibição de contratar |
| 9 | Tribunal de Contas do estado | Lista de punidos do tribunal (em SP, TCE-SP apenados, com captcha) · jurisprudência · notícias | Manual | Impedimento; contrato julgado irregular; licitação suspensa |
| 10 | Execução em outros contratos | PNCP `/api/search/?q=<cnpj>&tipos_documento=contrato` · diários oficiais de outras cidades | API aberta | Rescisões, não renovação, multas, emergenciais seguidas |
| 11 | Passivo trabalhista e fiscal | CNDT (TST), CND federal, CRF (FGTS), tribunais | Manual | Ações coletivas, depósitos em juízo, greves por atraso de salário |
| 12 | Imprensa e Ministério Público | busca por nome e CNPJ + "paralisação", "greve", "operação", "ação civil pública" | Aberto | Operação policial, ação civil pública, paralisação de serviço essencial |
| 13 | Programa de integridade | edital e proposta; Decreto 11.129/2022, arts. 56–57 | — | Contrato de grande vulto sem programa (Lei 14.133, art. 25, §4º) |
| 14 | Doações eleitorais de sócios | TSE (DivulgaCandContas, dados abertos) | CSV aberto | Registrar como fato, **sem sugerir ilícito**. Só publicar com revisão jurídica |

Base legal: Lei 14.133/2021 (arts. 14, 25 §4º, 60, 67, 69, 75 VIII, 91 §4º, 155–163) · Lei 12.846/2013 · Decreto 11.129/2022 · Lei 8.666/1993, art. 87 (contratos antigos) · Lei 8.429/1992, art. 12.

## 5. Publicação (LGPD e cuidado jurídico)
- Mostrar só a **empresa**: CNPJ, situação, sanção e fatos com fonte. Sócio pessoa física aparece só quando o próprio registro oficial o cita, e sem CPF.
- Usar sempre o termo exato: "consta no CEIS", "processo em andamento", "citada em reportagem". **Nunca** "fraude", "laranja", "empresa fantasma" nem "desonestidade". "Inexistência de fato" só aparece **entre aspas, como termo da Receita**.
- Guardar a data de cada consulta, porque cadastros mudam. Com mais de 30 dias, consultar de novo.
- Matriz e filial são a mesma empresa. Punição ou irregularidade de filial aparece como da empresa, dizendo qual filial. Filial fechada pela própria empresa não vira alerta nem fato.
- Situação ruim só vai ao ar depois que **uma pessoa** conferir no site da Receita. Até lá, a página diz "em verificação".
- Endereço: o do cadastro, com a etiqueta matriz ou filial. Empresa de uma pessoa só mostra apenas a cidade.
- Dar direito de resposta à empresa e à prefeitura antes de publicar.
- Fazer revisão jurídica antes da primeira publicação desta seção.
