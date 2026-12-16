# configurar

Começa o Fiscaliza Cidades com a pessoa. Faça uma pergunta por vez e pule o que ela já respondeu.

1. **Cidade principal.** Peça nome e UF.
2. **Duas vizinhas, para comparar.** Se a pessoa não souber, rode `python3 skill/ferramentas/configurar.py --vizinhas "Cidade/UF"` e sugira duas de tamanho parecido, dizendo o motivo. Ela pode escolher outras, de qualquer lugar, ou nenhuma.
3. **Criar.** `python3 skill/ferramentas/configurar.py "Cidade/UF" "Vizinha 1/UF" "Vizinha 2/UF"`. O programa confere nome e código no IBGE. Se ele recusar um nome, mostre as opções parecidas e pergunte; não escolha sozinho.
4. **Base da comparação.** `python3 skill/ferramentas/configurar.py --base` baixa a despesa por área do Tesouro e monta Comparar. Se faltar um ano, diga qual.
5. **Escolher o tema.** Rode `python3 skill/ferramentas/configurar.py --temas` e mostre a lista **inteira**, numerada, com:
   - o seu primeiro sugerido e o motivo em uma frase;
   - quais têm coleta automática;
   - o aviso de que a pessoa pode escolher qualquer um, em qualquer ordem.
6. **Pesquisar um tema por vez**, com `temas.md`. Nas vizinhas, colete só os números que entram na comparação.
7. **Mudar o estado** quando houver dado: `python3 skill/ferramentas/configurar.py --estado <cidade> <tema> "em revisão"`. Para "pronto", espere a pessoa revisar e pedir.
8. **Mostrar.** `python3 servidor-local.py` e `http://localhost:5240/`. Depois, volte ao passo 5 com o próximo tema.

## Estados
| Estado | Na página |
|---|---|
| na fila | só o nome, sem número |
| em revisão | aparece no computador de quem monta, com aviso. No ar, a página mostra "na fila", mas o arquivo enviado ao GitHub continua público |
| pronto | aparece para todos |

## Canais oficiais
Na primeira pesquisa, descubra e grave em `config.json`: Diário Oficial, portal da transparência, canal de pedido de informação, decreto com os prazos e Tribunal de Contas. O passo a passo está em `pedido-lai.md` §1.
