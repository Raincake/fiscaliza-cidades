# configurar

Começa o Fiscaliza Cidades com a pessoa. Faça uma pergunta por vez e pule o que ela já respondeu.

**Se a pessoa colou o pedido da página** (tem as linhas "Cidade principal:", "Vizinhas para comparar:", "Coleta:" e "Temas, nesta ordem:"), ele já responde os passos 1, 2 e 5:
- Use a cidade e as vizinhas como estão. Se ali disser "sugira duas e espere", faça o passo 2.
- O código entre parênteses é o `id` do tema. Pesquise **só esses temas, na ordem da lista**, um por vez. Não acrescente outro: no fim, sugira o próximo.
- "Coleta: use a coleta pronta" quer dizer rodar o programa dos temas que têm um (`coletar_temas.py`) e pesquisar os outros com o roteiro. "Pesquise do zero" quer dizer procurar as fontes de novo, sem o programa, mesmo nos temas que têm um. Os dois caminhos trazem dados atuais.
- Se disser "mostre a lista inteira", faça o passo 5 e espere a escolha.
- Campo entre colchetes, como "[sua cidade]", ficou vazio: pergunte.

1. **Cidade principal.** Peça nome e UF.
2. **Duas vizinhas, para comparar.** Se a pessoa não souber, rode `python3 skill/ferramentas/configurar.py --vizinhas "Cidade/UF"` e sugira duas de tamanho parecido, dizendo o motivo. Ela pode escolher outras, de qualquer lugar, ou nenhuma. Se ela já disse as vizinhas e os temas no mesmo pedido, não pergunte de novo: configure tudo e pesquise os temas na ordem em que ela pediu.
3. **Criar.** `python3 skill/ferramentas/configurar.py "Cidade/UF" "Vizinha 1/UF" "Vizinha 2/UF"`. O programa confere nome e código no IBGE. Se ele recusar um nome, mostre as opções parecidas e pergunte; não escolha sozinho.
4. **Base da comparação.** `python3 skill/ferramentas/configurar.py --base` baixa a despesa por área do Tesouro e monta Comparar. Se faltar um ano, diga qual. Se as vizinhas entrarem depois, rode de novo.
5. **Escolher o tema.** Rode `python3 skill/ferramentas/configurar.py --temas` e mostre a lista **inteira**, numerada, com:
   - o seu primeiro sugerido e o motivo em uma frase;
   - quais têm coleta automática;
   - o aviso de que a pessoa pode escolher qualquer um, em qualquer ordem.
6. **Pesquisar um tema por vez**, com `temas.md`. **Nas vizinhas, colete só os números que entram na comparação:** sem fatos, perguntas nem lacunas. Detalhe uma vizinha só se a pessoa pedir. Para entrar na comparação, o tema da vizinha precisa do mesmo estado que o da principal ("em revisão" e, depois, "pronto"). Ela não precisa de `destaque`: sem ele, o tema não abre na página da vizinha, só empresta os números.
7. **Mudar o estado** quando houver dado: `python3 skill/ferramentas/configurar.py --estado <cidade> <tema> "em revisão"`. Para "pronto", espere a pessoa revisar e pedir.
8. **Conferir.** `python3 skill/ferramentas/conferir_fontes.py <cidade>` (os números, nas fontes) e `node skill/ferramentas/conferir.mjs` (a página). Corrija tudo o que ele acusar antes de mostrar, enviar ou publicar.
9. **Mostrar.** `python3 servidor-local.py` e `http://localhost:5240/` (se a porta estiver em uso: `python3 servidor-local.py 5241`). Depois, volte ao passo 5 com o próximo tema.

## Estados
| Estado | Na página |
|---|---|
| na fila | só o nome, sem número |
| em revisão | aparece no computador de quem monta, com aviso. No ar, a página mostra "na fila", mas o arquivo enviado ao GitHub continua público |
| pronto | aparece para todos |

## Qual IA
Pergunte se o plano é gratuito ou pago logo no começo e grave em `config.json`, no campo `ia`. Enquanto não souber, deixe vazio: a página não mostra.

## Canais oficiais
Na primeira pesquisa, descubra e grave em `config.json` (campos `canais` e `sic`): Diário Oficial, portal da transparência, canal de pedido de informação, decreto com os prazos e Tribunal de Contas. O passo a passo está em `pedido-lai.md` §1.
