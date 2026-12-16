# configurar

Começa o Fiscaliza Cidades com a pessoa. Faça uma pergunta por vez e pule o que ela já respondeu.

1. **Cidade principal.** Peça nome e UF.
2. **Duas vizinhas, para comparar.** Se a pessoa não souber, rode `python3 skill/ferramentas/configurar.py --vizinhas "Cidade/UF"` e sugira duas de tamanho parecido, dizendo o motivo. Ela pode escolher outras, de qualquer lugar, ou nenhuma. Se ela já disse as vizinhas e os temas no mesmo pedido, não pergunte de novo: configure tudo e pesquise os temas na ordem em que ela pediu.
3. **Criar.** `python3 skill/ferramentas/configurar.py "Cidade/UF" "Vizinha 1/UF" "Vizinha 2/UF"`. O programa confere nome e código no IBGE. Se ele recusar um nome, mostre as opções parecidas e pergunte; não escolha sozinho.
4. **Base da comparação.** `python3 skill/ferramentas/configurar.py --base` baixa a despesa por área do Tesouro e monta Comparar. Se faltar um ano, diga qual. Se as vizinhas entrarem depois, rode de novo.
5. **Escolher o tema.** Rode `python3 skill/ferramentas/configurar.py --temas` e mostre a lista **inteira**, numerada, com:
   - o seu primeiro sugerido e o motivo em uma frase;
   - quais têm coleta automática;
   - o aviso de que a pessoa pode escolher qualquer um, em qualquer ordem.
6. **Pesquisar um tema por vez**, com `temas.md`. Nas vizinhas, colete só os números que entram na comparação. Para aparecer, o tema da vizinha também precisa de `destaque` e do estado "em revisão".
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
