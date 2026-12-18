# Painéis Sobre, Fontes e Ajuda

> São três painéis que abrem por cima da página, sem tirar a pessoa do que ela está vendo.

## 1. Como abrem
- Os botões **Sobre · Fontes · Ajuda** ficam fixos no topo. No celular, ficam num menu de pixel.
- Cada painel ocupa a tela inteira no celular e uma lateral larga no computador. Fecha com ✕, com Esc ou tocando fora.
- Cada painel tem endereço próprio (`#sobre`, `#fontes`, `#ajuda`, `#ajuda/calculos`). Assim o link compartilhado abre direto no painel, e o botão Voltar do navegador fecha o painel.
- Os painéis têm links entre si. Exemplo: "ver todas as fontes" dentro da Ajuda abre o painel Fontes.

## 2. Sobre
Traz o objetivo, "O custo de não tapar um buraco", "Varrer para debaixo do tapete", como ler o selo de confiança, "Faça na sua cidade", licença. **A lista de fontes sai do Sobre** e vai para o painel Fontes.

## 3. Fontes
É uma tabela gerada a partir de `dados.json` e `FONTES.md`. Cada fonte mostra:
- o nome e o órgão;
- o link, o que ela fornece e o formato;
- a data da consulta e o selo de confiança;
- quantos dados da página vêm dela.

Filtros: **por fonte**, **por nota** e **por tema** (lixo, taxa, gastos, empresas, alagamentos). Há ainda uma lista à parte, **"Projetos e ferramentas abertas que usamos"**: Querido Diário, Base dos Dados, Transparência Brasil, OpenLitterMap e Marine Debris Tracker.

## 4. Ajuda, em três partes

### 4.1 Resumo para quem não é da área
Texto curto, sem jargão:

> Esta página junta informações que a prefeitura e outros órgãos já publicam (leis, contratos, pagamentos, chuva) e coloca tudo num só lugar.
> Cada número tem barrinhas, como o sinal do celular: 4 barras é comprovado por documento, 1 barra é só falado, 0 não foi comprovado.
> Quando alguma coisa não está publicada, a página mostra isso também.
> As estimativas são contas abertas: você pode mudar os valores e ver o resultado.
> Nada aqui é opinião. Se um dado não tem fonte, ele não aparece.

Logo abaixo fica a **legenda do selo** (barras, número, nome curto e cor). Depois do texto vem um diagrama simples: **fontes públicas → coleta → conferência → selo de confiança → página**.

### 4.2 Números grandes (o que foi consultado)
Os números servem para mostrar que tudo vem de consultas reais e públicas: edições do Diário Oficial lidas, documentos guardados, registros de despesa analisados, empresas verificadas, dados por selo e falhas documentais. Cada um tem a fonte e a data embaixo.

Abaixo dos números da cidade, uma faixa mostra o **tamanho das bases nacionais** usadas, por exemplo todos os municípios no SICONFI e todas as sanções no CEIS e no CNEP. Isso deixa claro que a ferramenta serve para qualquer cidade.

Os números são gerados por um script (`app/js/contagem.js` ou similar) a partir dos arquivos do projeto, nunca digitados à mão. Na página, cada um mostra a data da última atualização.

### 4.3 Como funciona por dentro
Uma seção por etapa, cada uma com um exemplo real:

1. **Onde consultamos.** Quais sistemas, como cada um é acessado (API aberta, download ou consulta manual com captcha) e por que alguns precisam de pedido de informação.
2. **Como conferimos.** A ficha de cada dado, o trecho copiado da fonte e a árvore de notas 4–E.
3. **Como cruzamos.**
   - contratado × pago (Diário Oficial × Tribunal de Contas do estado);
   - custo declarado × soma dos contratos (taxa do lixo);
   - datas da situação da empresa × datas do contrato (integridade);
   - chuva × ocorrências × lixo por local (alagamentos). Aqui só existe correlação quando há dado dos dois lados.
4. **Como calculamos.** As fórmulas da cascata, os parâmetros com mínimo, provável e máximo, a separação entre **gasto** e **evitável**, e por que a fração atribuível ao lixo é conservadora. Cada fórmula aparece também escrita em texto.
5. **O que não fazemos.** Não estimamos sem fonte, não acusamos, não contornamos captcha e não publicamos dados pessoais.
6. **Como repetir na sua cidade.** Link para a skill e o guia.
7. **Por que é seguro usar e copiar.** Texto final: tudo é público, cada número tem fonte, fatos e não culpados, direito de resposta, sem dados pessoais, correções registradas e licenças abertas com atribuição.

### 4.4 Glossário (`#ajuda/glossario`)
Cada selo da página tem um link "o que é isso?" que abre o termo correspondente aqui.
- **Falha documental**: um documento que deveria ser público não foi publicado, ou foi publicado sem as informações necessárias. Exemplo: a meta de coleta não informa de onde vem o lixo.
- **Lacuna de transparência**: uma informação de interesse público que não está disponível ao cidadão, nem no portal nem em resposta a pedido de informação.
- **Diligência não documentada**: uma verificação obrigatória por lei, como a consulta a cadastros de empresas punidas antes de contratar, que não tem registro público de ter sido feita. Isso não quer dizer que não foi feita; quer dizer que não foi possível comprovar.
- **Selo de confiança (0 a 4 barras)**, **gasto × evitável**, **processo × condenação × sanção**, **consta / nada consta**.

## 5. Blocos novos da Ajuda (2026-11-14)

### 5.1 Legenda do selo de confiança (`#ajuda/selo`)
Mostra a tabela de 0 a 4 barras de `REGRAS.md` §2, com o desenho de cada selo, o nome curto, a pergunta que ele responde e um exemplo real da cidade. Embaixo vem uma frase: *"Quanto mais barras, mais dá para confiar. Toque em qualquer selo da página para ver o documento."*

### 5.2 Por que é seguro usar e copiar (`#ajuda/seguranca`)
Abre pela navegação da Ajuda; o rodapé leva a "Como conferimos" (ver `DESIGN-SYSTEM.md`, Navegação). O conteúdo protege quem usa, quem reproduz e quem divulga:
1. **Tudo vem de fonte pública.** A lei obriga a publicação (Constituição, art. 5º, XXXIII, e art. 37; Lei de Acesso à Informação; Lei de Responsabilidade Fiscal; Lei 14.133/2021). Cada número tem link.
2. **Documentos oficiais podem ser copiados.** Atos oficiais não têm direito autoral (Lei 9.610/1998, art. 8º, IV).
3. **Fatos, não culpados.** A página usa o termo exato de cada registro, como "consta no cadastro", "processo em andamento" ou "não publicado". Nunca diz "fraude" nem atribui intenção.
4. **Direito de resposta.** Quem for citado pode responder, e quem publica a página deve mostrar a resposta junto do dado.
5. **Sem dados pessoais desnecessários.** Não há CPF, endereço nem vida privada (LGPD, art. 7º, §3º).
6. **Erros são corrigidos.** Cada correção fica registrada com data.
7. **Para quem vai divulgar:** compartilhe o número **com o link da fonte**, use as frases da própria página, não acrescente acusações e cite o Fiscaliza Cidades (licença CC BY 4.0). Quem publica responde pelo que escreve.
8. **Ponto de atenção:** discurso de ódio, discriminação e perseguição são crimes (Lei 7.716/1989; STF, ADO 26). Calúnia, difamação e injúria também (Código Penal, arts. 138 a 140).

### 5.3 Faça você mesmo um pedido de informação (`#ajuda/pedido`)
Para qualquer pessoa, sem precisar do projeto:
1. **O que é:** pela Lei 12.527/2011, qualquer pessoa pode pedir informação à prefeitura, de graça, **sem dizer o motivo**.
2. **Por onde:** procure "acesso à informação" ou "SIC" no portal da transparência. Também pode haver Fala.BR ou e-SIC.
3. **O que precisa:** nome e documento. Algumas plataformas, como o Fala.BR, permitem pedir que a identidade seja preservada.
4. **Prazo:** 20 dias, que podem ser estendidos por mais 10 (lei federal). O decreto da cidade pode trazer prazo menor.
5. **Se não responderem:** cabe recurso em até 10 dias. Há um modelo pronto.
6. **Modelos prontos:** os pedidos P1 a P10, com botão **"copiar texto"**, e um gerador que troca o nome da cidade.
7. **Dica:** um assunto por pedido, peça documentos que já existem (contrato, planilha, medição) e peça em planilha.
8. **Quer fazer em público?** No [Queremos Saber](https://queremossaber.org.br) o pedido e a resposta ficam visíveis para todos.

### 5.4 Outras explicações úteis
- **Empenhado, liquidado e pago:** "empenhado" é o dinheiro reservado, "liquidado" é o serviço conferido e "pago" é o dinheiro que saiu de fato. A página usa o **pago**.
- **PPA, LDO e LOA:** o PPA é o plano de 4 anos, a LDO traz as metas do ano seguinte e a LOA é o orçamento com valores. Meta não é gasto.
- **Contrato, aditamento e emergencial:** aditamento muda prazo ou valor. Emergencial é a contratação sem licitação por até 1 ano, em situação de urgência (Lei 14.133, art. 75, VIII).
- **CEIS e CNEP:** cadastros nacionais de empresas punidas. Uma sanção pode valer só para o órgão que a aplicou.
- **Por que alguns números aparecem como faixa:** quando não há documento, a página mostra o mínimo e o máximo possíveis, e não um número "chutado".

### 5.5 Documentos enviados por moradores: a régua de autenticidade (`#ajuda/documentos`)
Explica em linguagem simples:
- **Por que aceitar documentos:** quanto mais documentos, mais completa fica a conta. Muita coisa só sai por pedido formal.
- **Como sabemos que o documento é da prefeitura:** a régua de 0 a 4 barras, com o mesmo desenho do selo. Os níveis são:
  - **4 · Autenticado:** tem assinatura digital ICP-Brasil ou um código de verificação que abre o mesmo documento no site oficial;
  - **3 · Origem confirmada:** o protocolo existe e o e-mail veio de endereço oficial;
  - **2 · Coerente:** o conteúdo bate com o Diário Oficial, o PNCP ou o TCE;
  - **1 · Só enviado:** fica guardado, mas não entra nas contas;
  - **0 · Recusado:** tem sinais de edição.
- **Como conferir uma assinatura digital você mesmo:** use o [validador oficial do ITI](https://validar.iti.gov.br).
- A régua diz **se o documento é da prefeitura**. O selo de confiança diz **quanto cada número dentro dele é comprovado**. São duas medidas diferentes.

### 5.6 Proteção de dados pessoais (LGPD) (`#ajuda/privacidade`)
- **A plataforma nunca divulga dados pessoais.** Antes de publicar um documento, a ferramenta `verificar-documento` **substitui de verdade** nome, CPF, RG, endereço, telefone, e-mail e assinatura por uma tarja. A informação é **apagada do arquivo**, não só pintada por cima. Por isso ninguém consegue copiar, selecionar ou recuperar o texto que estava embaixo.
- **O original, sem tarja, fica só com quem pediu** a informação. A plataforma não guarda esse original.
- **Empresas aparecem com nome e CNPJ**, porque a LGPD protege só pessoas físicas, e contratos públicos são públicos por lei.
- **Sócios de empresas:** os nomes não são repetidos aqui. A página mostra um link para o cadastro oficial da Receita Federal.
- **Microempreendedor individual (MEI) e empresário individual:** o CNPJ se confunde com a pessoa. A página mostra só a qualificação ("fornecedor: microempreendedor individual") e o valor do contrato, com o nome e o CNPJ tarjados.
- **Servidores públicos:** aparece o cargo, não o nome.
