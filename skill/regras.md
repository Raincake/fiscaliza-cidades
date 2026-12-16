# Regras essenciais do Fiscaliza Cidades

> Versão 1 · 2026-11-14. Valem para a página, a skill, os posts e qualquer pauta. Se uma regra impedir algo, a regra ganha.

## 1. Nada sem fonte
1. Todo número, fato ou afirmação tem **fonte real e consultável**: URL, nome do documento, data, página/trecho. Quem lê precisa conseguir conferir sozinho e poder divulgar a fonte junto com a pauta.
2. Sem fonte, não entra. Se for estimativa, a conta é mostrada inteira e cada parâmetro tem fonte.
3. **Dado muda** (2026-11-24): orçamento passa de LDO para projeto e para lei, contratos são prorrogados. Antes de divulgar, rode a subskill `atualizar-dados`. O valor anterior nunca é apagado: vai para o `historico` da ficha, com a fonte e a data da troca. Número diferente sem documento oficial não troca o valor.
4. Opinião, percepção pessoal e "achismo" não entram na página nem no Sobre. Entram como **pergunta** (pedido de informação) até virar dado.

## 2. Todo dado tem um selo de confiança (0 a 4 barras)
Cada dado mostra quantas barras de confiança tem, como o sinal do celular: **mais barras, mais comprovado**. A verificação está em `docs/VERIFICACAO.md`.

| Barras | Nome curto (o que aparece na tela) | Pergunta que responde | Quando usar | Cor (ver `docs/DESIGN-SYSTEM.md`) |
|---|---|---|---|---|
| ▮▮▮▮ **4** | **Comprovado** | "Tem documento oficial e completo?" Sim | Lei, contrato ou pagamento com número exato e origem clara | `--n4` verde-limão |
| ▮▮▮▯ **3** | **Oficial, mas incompleto** | "Tem documento, mas falta explicar?" | Documento oficial sem método ou sem separação. Ex.: uma meta em toneladas sem dizer de onde vem o lixo | `--n3` verde-água |
| ▮▮▯▯ **2** | **Conferido por cidadãos** | "Alguém de fora provou?" | Mutirão ou registro com fotos, pesagem e data, conferido pela verificação | `--n2` azul |
| ▮▯▯▯ **1** | **Só falado** | "Só disseram, sem papel?" | Fala de órgão público na imprensa ou nas redes, sem documento. | `--n1` âmbar |
| ▯▯▯▯ **0** | **Não conferido** | "Ninguém comprovou" | Não entra nas contas; vira pergunta (pedido de informação) | `--n0` cinza, borda tracejada |

Por que um registro de cidadão (2) fica acima de uma fala oficial (1)? Porque o 2 tem prova que dá para conferir (foto, peso, data) e o 1 não tem nenhuma.

Regras de UX: a cor nunca aparece sozinha. Sempre vão juntos **régua + número + nome curto** (a régua pode ser sinal de celular, sinal de internet, meia-lua ou barras coloridas; as cores dos níveis são sempre as mesmas), para quem não enxerga cor e para impressão em preto e branco. Ao tocar no selo, abre a explicação de uma linha e o link da fonte.

Dados com 3 ou 1 barra aparecem com o aviso **"divulgado sem documentação de origem"**. A falta de documentação também é um achado e vira item da lista de **falhas documentais** da prefeitura.

## 3. Gasto e prejuízo nunca se misturam
- **Quanto a cidade gasta**: só força 4.
- **Quanto disso é evitável**: estimativa, com faixa mínima–máxima e conta aberta, **só dentro da calculadora** (Dominó).
- **Só dado da própria cidade** (2026-11-24): a página e a calculadora usam números documentados da própria cidade. Preço de tabela de outro lugar (ex.: SIURB, de São Paulo) e premissa do projeto não entram sozinhos na conta: começam vazios e a pessoa simula. A exceção é **Comparar cidades**, que mostra as outras cidades de propósito e deve estar sempre atualizado.
- **Imagens e vídeos de cada cidade partem dos big numbers dela** (2026-11-24): quanto custa, R$ por tonelada, o que chama atenção e o que falta (`app/js/numeros-principais.mjs`). Quando esses números mudarem, regrave.
- **Fora da calculadora não há estimativa.** O padrão do dominó na História, no Resumo, no placar e no Compartilhar é o **preço por tonelada** da própria cidade (coleta + destino final; se não houver, só o destino final).

## 4. Mutirões cidadãos têm registro próprio
- Os mutirões feitos por pessoas físicas e coletivos têm autoria e data registradas pelo projeto, para não serem confundidos com ações da prefeitura no mesmo dia.
- Os dados de mutirão **não são editados na página**. Entram por relato, que passa pela subskill `verificar-mutirao` (ver `docs/MUTIROES.md`).
- Os números da prefeitura sobre limpeza não são tratados como verdade por padrão: precisam de origem, local e categoria. Sem isso, ficam com 3 ou 1 barra.

## 5. Empresas e pessoas
- Integridade de fornecedor é avaliada **só com registros públicos** (sanções, processos, notícias), sempre com fonte e data, sem juízo de culpa.
- **Processo em andamento** não é **condenação**. **Notícia** não é **sanção**. A página usa as palavras certas.
- **Empresas podem ser citadas pelo nome e pelo CNPJ.** A LGPD protege só pessoas físicas (arts. 1º e 5º, I). A razão social, o CNPJ, o contrato e os valores de uma empresa contratada são públicos por lei.
- **Sócios pessoas físicas:** a página não repete os nomes. Mostra o link para o quadro de sócios na fonte oficial (Receita Federal), com a frase: *"Dado pessoal público: consulte na fonte oficial."* A exceção é quando o próprio ato oficial cita a pessoa, e mesmo assim sem CPF, endereço ou vida privada. Isso é **proteção de dados**, não falta de transparência, e não deve ser apresentado como falha da prefeitura.
- **MEI e empresário individual (EI):** prefeituras podem contratar esse tipo de fornecedor. A Lei Complementar 123/2006 até dá preferência a micro e pequenas empresas (arts. 42 a 49). Nesse caso, o CNPJ e o nome se confundem com a pessoa física. A página **mostra só a qualificação** ("fornecedor: microempreendedor individual") e o valor do contrato, e **tarja o nome e o CNPJ**.
- **ME e EPP** são **tamanhos** de empresa, não tipos de pessoa. Uma ME constituída como sociedade (LTDA) é pessoa jurídica e pode ser citada normalmente. Para decidir, o que conta é a **natureza jurídica** no cadastro da Receita: "Empresário (Individual)" ou MEI → tarja; sociedade → nome e CNPJ visíveis.

## 6. Tom
- Fiscalização, não ataque. Nada de xingamento, apelido, insinuação ou ataque pessoal a servidores e políticos.
- Cada problema aparece junto com uma **proposta** que reduz o custo.
- Sem propaganda eleitoral: não pede voto, não cita partido nem candidato.
- **Direito de resposta**: antes de publicar uma pauta, enviar à prefeitura com prazo curto. A resposta (ou o silêncio) entra na página.

## 7. Replicável
Nada de uma cidade fica preso no código. Tudo que é local fica em `cidades/<cidade>/`. A mesma regra vale para qualquer cidade: o código não afirma nada sobre uma prefeitura. O que é dito vem dos dados dela, com prova; sem pesquisa, a página diz "ainda não pesquisado".

## 8. Uso responsável
O projeto é aberto e pode ser copiado com atribuição (`LICENCA.md`). Discurso de ódio, discriminação, perseguição pessoal, assédio e desinformação vão contra o propósito do projeto e contra a lei brasileira. Quem usa a ferramenta dessa forma perde o direito ao nome "Fiscaliza Cidades".

## 9. Mídia original, sem IA
Fotos, vídeos e documentos aparecem **como foram feitos**. É permitido cortar, redimensionar, extrair um quadro e tarjar dados pessoais. Não é permitido usar filtro, efeito, retoque, dither ou **qualquer geração ou manipulação por IA**, nem para ilustrar. O estilo pixel fica só na interface.

## 10. Documentos enviados por cidadãos
Respostas de pedidos de informação e outros documentos enviados por pessoas entram só depois de passar pela subskill `verificar-documento` (ver `docs/DOCUMENTOS-CIDADAOS.md`). Ela confere de onde o documento veio, remove dados pessoais e dá a ele uma régua de autenticidade.
