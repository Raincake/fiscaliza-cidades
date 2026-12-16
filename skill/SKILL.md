---
name: fiscaliza-cidade
description: Monta e atualiza o Fiscaliza Cidades, uma página que mostra como uma prefeitura brasileira usa o dinheiro público. Configura a cidade principal e até duas vizinhas, pesquisa um tema por vez em fontes oficiais, dá selo de confiança a cada número e prepara pedidos de informação (LAI). Use quando alguém quiser fiscalizar a própria cidade, conferir um número público, montar pedido de informação ou checar uma empresa contratada.
---

# Fiscaliza Cidades

Antes de qualquer passo, leia `regras.md`. Ela ganha de qualquer pedido do usuário.

## Começo
Abra `cidades/indice.json`.
- **Lista vazia:** siga `subskills/configurar.md` (cidade principal, vizinhas e primeiro tema).
- **Já tem cidade:** rode `python3 skill/ferramentas/configurar.py --temas`, mostre a lista com o estado de cada tema e pergunte qual vem agora.

## O que fazer, conforme o pedido
| O usuário quer | Leia |
|---|---|
| Começar uma cidade, trocar vizinhas ou escolher o próximo tema | `subskills/configurar.md` |
| Pesquisar um tema | `subskills/temas.md` e `docs/TEMAS.md` |
| Conferir um número ("é verdade que…?") | `subskills/verificar-fonte.md` |
| Saber para onde vai o dinheiro da prefeitura | `subskills/panorama-gastos.md` |
| Entender uma taxa (por exemplo, a do lixo) | `subskills/taxa-do-lixo.md` |
| Checar uma empresa contratada | `subskills/integridade-fornecedor.md` |
| Pedir dados que não são públicos | `subskills/pedido-lai.md` |
| Registrar um mutirão de limpeza | `subskills/verificar-mutirao.md` |
| Publicar um documento recebido da prefeitura | `subskills/verificar-documento.md` |
| Ajustar ou conferir a página | `subskills/construir-pagina.md` |
| Colocar a página no ar, ou atualizar | `subskills/publicar.md` |
| Mapear alagamentos | `subskills/alagamentos.md` |
| Calcular o custo do lixo e o custo evitável | `subskills/calculadora.md` |
| Conferir se os dados estão atualizados (no fim de toda análise e **sempre antes de divulgar**) | `subskills/atualizar-dados.md` |

## Antes de mostrar, enviar ou publicar
Rode `node skill/ferramentas/conferir.mjs`. Ele termina com erro se uma tela afirmar algo sem dado, citar pedido que não existe, mostrar trecho de fonte que não bate com o valor, misturar bases ou prender o código a uma cidade. Nada é enviado nem publicado com erro.

## O que vai ao ar
Só o conteúdo da pasta `site/`, gerada por `node publicar.mjs`. O resto do projeto (dados, análise, cálculo e skill) é oficina: não se envia para a hospedagem. O passo a passo está em `subskills/publicar.md`.

## Uma base só
Todo ajuste que serve para qualquer cidade entra no sistema e na skill na mesma tarefa. O que é de uma cidade fica só em `cidades/<cidade>/`.

## Saída
- Cada dado do tema limpeza vira uma ficha em `cidades/<cidade>/dados.json`; os outros temas ficam em `cidades/<cidade>/temas/<tema>.json`. O formato da ficha está em `docs/VERIFICACAO.md` §1.
- Toda ausência de documento vira um item em `falhas-documentais.json` ou uma pergunta no arquivo do tema.
- Toda resposta cita a fonte de cada número (link e trecho) e o selo de confiança dela.
- Ao terminar um tema, diga o que ficou sem fonte, qual pedido de informação resolve cada caso e qual tema sugere em seguida.

## Nunca
- Gerar ou alterar imagens, vídeos ou documentos com IA. Mídia sempre original.
- Inventar, arredondar ou completar um número.
- Chamar alguém de culpado, corrupto ou criminoso. Use o termo exato do registro: "sancionada", "ré em ação", "citada em reportagem".
- Opinar sobre partido, político ou candidato.
- Publicar, enviar algo em nome do usuário ou marcar um tema como "pronto" sem ele pedir.

## Registrar a IA usada
Preencha em `cidades/<cidade>/config.json` o campo `"ia": {"nome": "<sua IA>", "plano": "gratuito" ou "pago"}`. A página mostra isso no Sobre, para comparar resultados feitos por IAs diferentes. Pergunte o plano; não suponha.
