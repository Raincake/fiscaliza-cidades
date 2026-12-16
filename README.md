<p align="center"><img src="midia/capa-sofa-quadro.jpg" alt="Um sofá abandonado na areia molhada de uma praia, com o mar subindo ao redor no fim da tarde" width="360"></p>

# Fiscaliza Cidades

**Uma skill para a sua IA montar uma página que mostra como a prefeitura da sua cidade usa o dinheiro público. Cada número vem com a fonte oficial, para qualquer pessoa conferir.**

Este repositório vem sem nenhuma cidade. Você diz qual é a sua, e a sua IA pesquisa, confere e preenche.

## Comece aqui

1. **Faça a sua cópia.** Clique em **Fork**, no alto desta página. Precisa de uma conta gratuita no GitHub.
2. **Abra a cópia na sua IA** (veja a lista abaixo).
3. **Cole este pedido**, trocando os nomes:

> Leia `skill/SKILL.md` e monte o Fiscaliza Cidades para **Nome da Cidade/UF**. Para comparar, use **Vizinha 1/UF** e **Vizinha 2/UF**. Depois me mostre a lista de temas, na ordem que você sugere, para eu escolher por onde começar.

Não sabe quais vizinhas escolher? Escreva só a sua cidade e peça uma sugestão.

## Fork ou só no seu computador?

| | **Fork no GitHub** (recomendado) | **Só no computador** |
|---|---|---|
| Quem consegue ver | Qualquer pessoa com o link | Só você, nesse computador |
| Custo | Grátis | Grátis |
| Precisa de | Conta no GitHub | Python 3 e Node.js instalados |
| Bom para | Publicar e compartilhar com a cidade | Testar ou consultar sozinho |

Dá para começar no computador e publicar depois.

**Atenção:** o fork é público. Tudo o que for enviado a ele pode ser visto por qualquer pessoa, inclusive temas ainda em revisão.

### Publicar: uma pasta só, `site/`
Tudo o que vai ao ar fica na pasta **`site/`**. O resto do projeto é a oficina: dados, análise, cálculo e a skill. A pasta `site/` aparece quando a sua IA gera a página pela primeira vez.

1. Peça à sua IA: *"Publique seguindo `skill/subskills/publicar.md`"*. Ela confere os números nas fontes, gera `site/` e mostra a página para você aprovar.
2. **Pelo GitHub (grátis):** no seu fork, abra a aba **Actions** e permita os fluxos. Depois, em **Settings → Pages → Source**, escolha **GitHub Actions**. Cada vez que `site/` mudar, o GitHub publica sozinho em `https://<seu-usuario>.github.io/<nome-do-repositorio>/`.
3. **Em endereço próprio:** envie o conteúdo da pasta `site/` para a sua hospedagem. Não precisa de mais nada.

### Usar no computador
1. Clique em **Code → Download ZIP** e abra a pasta.
2. Nessa pasta, rode `python3 servidor-local.py`.
3. Abra `http://localhost:5240/`. Se a porta estiver em uso, rode `python3 servidor-local.py 5241` e troque o número no endereço. A tela de começo monta o pedido para a sua IA.

## Qual IA usar

Ela precisa **ler e gravar os arquivos do projeto, rodar comandos e acessar a internet**. Conferido na documentação oficial em 15/12/2026; planos e nomes mudam.

| IA | No computador | Direto no GitHub, sem instalar | Plano |
|---|---|---|---|
| [Claude Code](https://code.claude.com/docs/en/overview) | Sim | [Sim](https://code.claude.com/docs/en/claude-code-on-the-web) | Pago |
| [Codex, da OpenAI](https://learn.chatgpt.com/docs/pricing) | Sim | [Sim](https://learn.chatgpt.com/docs/environments/cloud-environments), em plano pago | Gratuito limitado ou pago |
| [Antigravity, do Google](https://antigravity.google/docs/plans) | Sim | [Sim](https://antigravity.google/docs/remote-agents), em plano pago | Gratuito com limite semanal ou pago |
| [GitHub Copilot](https://docs.github.com/en/copilot/get-started/plans) | Sim, no VS Code | [Sim](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-cloud-agent) | Gratuito limitado ou pago |
| [Grok Build, antigo Cursor](https://docs.grok.com/build/agents-window/cloud-agent) | Sim | Sim, em plano pago | Gratuito limitado ou pago |

**Como pedir em cada uma**
- **No computador** (todas): abra a pasta do projeto no programa e cole o pedido.
- **Claude Code na web:** escolha o seu fork em claude.ai/code e cole o pedido.
- **Codex na nuvem:** conecte o GitHub, escolha o seu fork e cole o pedido.
- **Antigravity na web:** escolha o seu fork e cole o pedido.
- **GitHub Copilot:** no seu fork, abra o agente e cole o pedido.
- **Grok Build:** nos agentes de nuvem, escolha o seu fork e cole o pedido.

**A IA diz que não consegue abrir os sites do governo?** Várias começam com a internet limitada. Libere, nas configurações dela, estes endereços: `servicodados.ibge.gov.br`, `apidatalake.tesouro.gov.br`, `pncp.gov.br`, `aplicacoes.mds.gov.br`, `siops-consulta-publica-api.saude.gov.br` e `www.gov.br`.

**E a conversa comum do ChatGPT, do Claude ou do Gemini?** Ela ajuda a entender um documento, mas em geral não grava os arquivos da sua cópia. Para montar a cidade, use uma das opções acima.

## O que você escolhe

- **1 cidade principal**, a que você quer fiscalizar.
- **Até 2 vizinhas**, só para comparar os mesmos números.
- **Os temas**, um por vez. A IA sugere uma ordem, e você pode escolher outra. Os que ainda não foram pesquisados aparecem no menu como "na fila", sem número.

| Coleta automática, boa para começar | Pesquisa guiada pela IA |
|---|---|
| Orçamento e contas · Saneamento e água · Assistência social | Limpeza urbana, saúde, educação, contratos, segurança, moradia e mais 9 |

**Quanto gasta?** Em dois testes, configurar a cidade, coletar os 3 temas automáticos e comparar com 2 vizinhas levou de 12 a 28 minutos e de 290 a 320 mil tokens. Em outra IA, varia.

A lista completa, com a fonte de cada tema, está em [docs/TEMAS.md](docs/TEMAS.md).

## Regras que a IA segue

1. Nada entra sem fonte real: link, documento, data e o trecho exato.
2. Todo número tem um selo de confiança de 0 a 4.
3. O que a prefeitura não publica vira pedido de informação, nunca estimativa.
4. Sem acusação, sem propaganda eleitoral e sem dados pessoais.
5. Só você marca um tema como "pronto", depois de revisar.

As regras completas estão em [docs/REGRAS.md](docs/REGRAS.md). **Quem publica responde pelo que publica:** confira os números antes de divulgar.

## O que tem na pasta

```
skill/        as instruções para a IA e os programas de coleta
site/         o que vai ao ar, e só isso; gerada pela IA, não edite à mão
app/          o código da página (HTML, sem instalação)
cidades/      os dados da sua cidade; começa só com o modelo
docs/         regras, temas, fontes e modelos de pedido de informação
midia/        vídeo e imagem de exemplo, para trocar pelos da sua cidade
```

## Vídeo da sua cidade
O sofá na praia é só um exemplo. Grave um vídeo vertical, curto e sem fala, de algo real da sua cidade. Não use IA para gerar nem alterar a imagem.

## Licença
**MIT** para o código e **CC BY 4.0** para o resto ([LICENCA.md](LICENCA.md)). Pode copiar, adaptar e publicar, citando o projeto original.
