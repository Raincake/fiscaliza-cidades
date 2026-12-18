# Design system: Fiscaliza Cidades

> Versão 2.0 · 2026-12-15: pergunta que vira filtro, navegação por cidade e tema, gráficos sem biblioteca. (1.1 em 2026-11-18.) Substitui a versão 0.1 (papel claro, Pixelify e Silkscreen).
> Anda junto com `app/design-system.html` (sem link público, `noindex`), que mostra os componentes reais funcionando.
> **Qualquer mudança de design atualiza os dois arquivos** e, se mexer em token, `app/css/base.css`.

A identidade vem do Figma do projeto (arquivo `ssxnU3v89ctZ8IYGfuziKr`, telas de computador e celular). O Figma não tem auto layout nem componentes; este documento organiza o que está lá como sistema. Na página, tudo é montado com `flex` e `grid`.

## Princípios
- **Pouco em cima, tudo embaixo** (2026-12-15). No topo de cada tela: uma pergunta, um número, uma frase, a fonte e uma ação. O detalhe vem depois, em "Para quem quer ir mais fundo". Nada é apagado: o que é longo fica numa dobra ou atrás de "Mostrar todos".
- **Laudo, não propaganda.** Fundo sólido escuro, texto claro, uma cor de ação (verde) e uma de lacuna (âmbar). Cor sempre com significado.
- **Número grande, explicação pequena.** O número vem primeiro; a fonte, logo abaixo.
- **Big numbers sempre em destaque** (decisão de 2026-11-18): números gigantes e grandes em verde (`--verde-texto`), ou em âmbar quando são lacuna; a legenda logo abaixo usa a mesma cor, para ligar número e explicação. Números pequenos do texto de apoio ficam na cor do texto.
- **Gasto e evitável nunca se misturam.** Gasto só com confiança 4; total da simulação sempre com "≈", faixa e a pílula "Estimativa".
- **Pixel só na interface.** Onda de hover, régua, tarja e transições em pixel. Foto e vídeo nunca recebem filtro, dither ou IA (`REGRAS.md` §9).
- **Fundo:** cor sólida (`--fundo`). No futuro, um canvas com animações coloridas em pixel. ASCII não é mais usado (o Figma tinha desenhos em ASCII nas telas da história; ficaram de fora).

## Cores (`app/css/base.css`)
O tema escuro é o padrão e vem do Figma. O claro foi criado para este sistema. O verde dos botões é o mesmo nos dois.

| Token | Escuro (Figma) | Claro | Uso |
|---|---|---|---|
| `--fundo` | `#080e12` | `#f3f5f1` | fundo da página |
| `--superficie` | `#10191e` | `#ffffff` | cartões, seletores, botão secundário |
| `--superficie-2` | `#172329` | `#e7ece6` | camada acima do cartão |
| `--linha` | `#28353c` | `#cfd8d2` | bordas e divisórias |
| `--texto` | `#f1f4ef` | `#0b1418` | texto principal |
| `--texto-2` | `#a5b4bb` | `#4a5a61` | texto de apoio, abas inativas |
| `--verde` | `#c2f58a` | `#c2f58a` | fundo do botão principal, modo e aba ativos, chip escolhido |
| `--sobre-verde` | `#080e12` | `#080e12` | texto em cima do verde |
| `--verde-texto` | `#c2f58a` | `#3a6d0e` | verde como texto (kicker, economia, link de destaque) |
| `--ambar` | `#f2c078` | `#8f5a00` | lacuna, "sem número", "não documentado", aviso de origem |
| `--sinal` | `#ff8f80` | `#b3261e` | só quando uma checagem de empresa encontra registro |
| `--onda` / `--onda-texto` | `#c2f58a` / `#080e12` | `#0b1418` / `#f3f5f1` | cor que a onda pinta no hover e o texto por cima |
| `--onda-lista` | `#1c2d22` | `#e1eed2` | onda mais suave para listas clicáveis |

## Régua de confiança (0 a 4)
Cores fixas, iguais em qualquer desenho de régua:

| Nível | Nome curto | Escuro | Claro |
|---|---|---|---|
| 4 | Comprovado | `--n4` `#c2f58a` | `#3a7a10` |
| 3 | Oficial, mas incompleto | `--n3` `#7ed8c3` | `#0d7666` |
| 2 | Conferido por cidadãos | `--n2` `#8fb8ff` | `#2c5bc0` |
| 1 | Só falado | `--n1` `#f2c078` | `#925800` |
| 0 | Não conferido | `--n0` `#8a979d` (borda tracejada) | `#66747a` |

Regras:
- A régua **sempre** vai com o número e o nome curto (`reguaSVG` + número + nome em `js/selo.js`). Nunca só a cor.
- Níveis 3 e 1 levam o aviso "divulgado sem documentação de origem" em âmbar.
- Estimativa não tem nível: usa a pílula "Estimativa" em verde.
- Ao tocar no selo, abre o balão com a frase do nível, o trecho e o link do documento.

O desenho da régua muda por categoria (opção `estilo` de `selo()`):

| Estilo | Desenho | Onde aparece |
|---|---|---|
| `sinal` | barras verticais crescentes (sinal de celular) | linhas de fonte, taxa do lixo, calculadora |
| `wifi` | ponto + 3 arcos (sinal de internet) | tabela de fontes |
| `meialua` | medidor de meia-lua em 4 fatias | cartões de fatos |
| `segmentos` | 4 barras coloridas horizontais | dinheiro, contratos, empresas, resumo |

## Tipografia
Duas famílias do Figma, livres (OFL) no Google Fonts.

| Papel | Fonte | Tamanho |
|---|---|---|
| Número gigante | Geist 500 | 64–104px, `letter-spacing: -.02em` |
| Título de destaque | Geist 500 | 32–44px, linha 1.2 |
| Título de seção | Geist 500 | 28–36px |
| Número de cartão | Geist 500 | 36–48px |
| Texto | Geist 400 | 16px/1.5 |
| Texto de apoio | Geist 400, `--texto-2` | 13–17px |
| Kicker, rótulos, número de lista, trecho de documento | IBM Plex Mono 400 | 11–12px, maiúsculas no kicker |
| Marca | `[fc]` em Plex Mono verde + "Fiscaliza Cidades" Geist 600 e a cidade em Plex Mono, desenhados em canvas (`js/nome.js`) | 42px de altura |

Raio: `--raio` 6px (cartões e botões), `--raio-p` 4px. Espaços em múltiplos de 4. Margem lateral no celular: 16px.

## Componentes
- **Pergunta que vira filtro** (`.hero`, `js/hero.js`): as palavras em verde são menus. Trocar uma palavra muda número, frase, fonte, gráfico e detalhe, e grava a escolha no endereço (`ver`, `periodo`, `valor`). Cada palavra é um botão que abre um menu com todas as opções à vista, alvo de 44 px e teclado completo (setas, Home, End, primeira letra, Enter e Esc). Lista comum: uma coluna. Mês e ano: `grade`, em blocos. **Mês e ano são sempre dois menus**; mês sem dado aparece apagado. No máximo 3 menus por pergunta, contando mês e ano.
- **Setas de período** (`.passos`, `cfg.passos` de `hero()`): anterior e próximo acima do gráfico. Menu, setas e gráfico trocam a mesma escolha; pergunta, número e frase mudam juntos. Na ponta da série, a seta fica apagada.
- **Detalhe** (`.detalhe`): começa com "Para quem quer ir mais fundo". Filtros (`chips()`), gráficos, tabela, planilha CSV, fatos, perguntas e lacunas.
- **Dobra** (`.dobra`, `dobra()`): bloco fechado com título e uma linha de apoio. Um endereço que aponta para dentro dela a abre sozinho (`js/abas.js`).
- **Lista curta** (`curta()`): mostra os primeiros 4 ou 6 itens visíveis e o botão "Mostrar todos".
- **Cartão de tema** (`.cartao-tema`): na entrada da cidade. Nome do tema, um número, uma frase, a fonte e o nível.
- **Botão principal** (`.botao.botao--primario`): fundo verde, texto escuro. Um por bloco, para a próxima ação ("E depois da coleta? →").
- **Botão secundário** (`.botao`): superfície + linha. Ações de apoio ("Ver os contratos ↗"). Variantes: `--pequeno`, `--icone`, `--largo`.
- **Chip de filtro**: `.botao` com `aria-pressed`; o escolhido fica verde.
- **Hover com onda de pixels** (`js/onda.js`): a cor cresce em dither Bayer 8×8 a partir do ponto onde o mouse entrou (420 ms, expo-out) e recolhe ao sair. Vale para botões e listas clicáveis. Com movimento reduzido ou toque, vira troca simples de cor.
- **Ícone de tema** (`.botao-tema`): só o ícone, à direita do menu. Sol no escuro, lua no claro. Começa pela preferência do navegador; sem preferência, escuro. A escolha fica no navegador (`fiscaliza:tema`).
- **Campo e lista suspensa** (`.campo`): rótulo em Plex Mono; campo em superfície. A lista aberta contrasta com o fundo (claro no tema escuro, escuro no claro) e o item escolhido fica verde. Usa `appearance: base-select` onde o navegador aceita.
- **Cartão** (`.cartao`): superfície, raio 6, 20px. Variantes `--verde` e `--ambar` (filete à esquerda) e `--destaque`.
- **Cabeça de seção** (`.cabeca`): kicker verde "ASSUNTO / SUBTÍTULO" + título + uma frase de apoio.
- **Fonte e confiança** (`.fonte-caixa`): link para o documento + selo.
- **Tarja "não documentado"** (`.tarja`): moldura em xadrez âmbar + palavra.
- **Faixa** (`.faixa`): mínimo, barra em xadrez verde com o ponto central, máximo.
- **Lista clicável** (`.lista-clicavel`): número em mono, título, apoio e seta.
- **Contador de/para** (`.depara`): abertas → meta, fechadas, e uma barra com uma casa por lacuna.
- **Botões − e +** (`.passo`): centralizados, número no meio (campo editável) e a referência embaixo ("toneladas por ano"). Vazio mostra "—".
- **Interruptor** (`.interruptor`): trilho com quadrado que desliza; ligado em verde.
- **Tag de pedido** (`.tag-pedido`, `js/tags.js`): P1, P2… P9b e Recurso. Cada pedido tem **uma cor fixa** (tabela abaixo), texto escuro em Plex Mono negrito, borda na cor escurecida e **um pixel quadrado em cada canto** que acompanha o tamanho da caixa (`--px`; 4px na tag normal, 6px na `--grande`). Aparece em todo lugar onde um pedido é citado e leva ao modelo do pedido. O texto é sempre escuro (`#0b0f08`), para ter contraste em qualquer cor.
- **Botão de compartilhar** (`.botao--partilha`): ícone de pixel ao lado de cada número importante (resumo, fatos). Abre a tela Compartilhar com o fato escolhido.
- **Imagem de compartilhamento** (`js/compartilhar.js`): desenhada pela interface em 1080×1080 ou 1080×1920, sempre com número, título, nível de confiança (ou "estimativa"/"não documentado"), fonte e endereço; faixa de pixels na cor do nível. Nunca usa foto nem IA.
- **Vídeo-resumo** (`js/video.js`, padrão em `docs/VIDEOS-COMPARTILHAR.md`): trechos de 5 s no mesmo layout; a troca é feita por pixels nas cores do projeto (verde, azul, lilás, âmbar, verde-água) cobrindo e revelando o texto; barra de progresso em blocos e faixa de pixels viva no pé. Compartilhar tem duas abas: Imagens e Vídeos.
- **Placar clicável:** cada item muda de fundo no hover (onda suave) e a seta "→" anda 4px.
- **Resultado da calculadora** (`.resultado`): fica preso no topo enquanto a pessoa preenche; valor em verde, faixa e a lembrança de que é outra conta.

## Cores das tags de pedido
| Pedido | Cor | Pedido | Cor |
|---|---|---|---|
| P1 | `#8fd3ff` | P7 | `#ffd36b` |
| P2 | `#f5b25a` | P8 | `#9fb4ff` |
| P3 | `#c2f58a` | P9 | `#ff9fd0` |
| P4 | `#7ed8c3` | P9b | `#ffc6e4` |
| P5 | `#ff9b8a` | P10 | `#b8e986` |
| P6 | `#d7a8ff` | Recurso | `#dfe5dc` |

Pedido novo ganha cor nova em `js/tags.js` e nesta tabela.

## Gráficos: SVG puro + GSAP
Decisão do projeto em 2026-12-15, depois de comparar com e sem d3 (o desenho ficou igual; sem d3, baixa cerca de 1,5 KB em vez de 78 KB): **nenhuma biblioteca de gráfico**. Tudo fica em `js/graficos.js`.

| Quando | Função | Teclado |
|---|---|---|
| Até 8 períodos | `colunas()`, em blocos de pixel; a coluna também escolhe o período | Tab e Enter |
| Muitos períodos, 1 a 3 cidades | `linhas()`, com mira e valor | setas, Home e End |
| Comparar poucos itens | `barras()`, em HTML | Tab e Enter, quando clicável |
| Muitos itens dentro de um total | `mapaAreas()`, mapa de blocos (áreas e subáreas) | Tab e Enter em cada área |
| Valores que se somam | `graficoCascata()` | não é clicável |

Regras:
- Barras e colunas começam no zero. Um eixo só. O valor fica escrito no gráfico.
- A cidade aberta é sempre `--cid-1`; as outras, `--cid-2` e `--cid-3`, com o nome no fim da linha. Cor nunca vai sozinha.
- No mapa de blocos, o tamanho é o valor e o verde é só a escolha.
- Toda visualização tem tabela ao lado, e a fonte fica junto.
- Ficha de nível 1 ou 0 não entra em número do topo, gráfico nem tabela.
- Valor corrigido pela inflação usa o IPCA de `temas/orcamento.json` e diz isso na frase.
- O gráfico desenha quando ganha largura (`aoTerLargura`), então aba escondida não gasta nada.

## Navegação
- **Cabeçalho:** marca (leva à entrada da cidade), seletores **Cidade** e **Tema**, Compartilhar, "Menu +" e o ícone do tema. No celular são duas linhas; ao rolar, só a dos seletores fica presa.
- **Entrada da cidade** (`#cidade`, ou endereço sem `#`): "O que você quer saber de {cidade}?", com um cartão por tema aberto e a lista dos que estão na fila.
- **Tema** (`#tema-<id>`): nomes, grupos e estados vêm de `cidades/<cidade>/temas.json`; os números, de `temas/<id>.json`; as palavras da pergunta, de `js/temas-textos.js`. Estados: "pronto" aparece; "em revisão" aparece só no site local, com aviso; "na fila" é só o nome. No ar, o que não está "pronto" aparece como "na fila", sem número.
- **Trocar de cidade** mantém o tema, o indicador, o período e a altura da página.
- **Todos os temas** (`#cidade`): as mesmas abas dos temas (Resumo, Fatos, O que falta, Pedir, Comparar), somando todos. Cada tema é uma dobra (`js/todos-os-temas.js`).
- **Limpeza urbana** é o tema com abas próprias: Contratos, Empresas, Taxa do lixo, Calculadora e Mapa. Mapa só aparece quando a cidade tem dado com lugar (coordenada). Os endereços antigos (`#dinheiro`, `#empresas`…) continuam valendo; os da antiga História (`#parte-1` a `#parte-4`) abrem o Resumo.
- **Todos os indicadores** (`.ind`, `js/partes-tema.js`): uma linha por indicador, com a linha do tempo, o último valor e a mudança de um ano. Verde melhorou, âmbar piorou, cinza quando subir não é bom nem ruim. A cor nunca é a única pista: há seta, texto e legenda. Tocar abre os anos. Nome, apoio e sentido em `js/indicadores.js`.
- **O que falta** (`.falta-secoes`): uma seção por motivo: sem resposta oficial (`--n1`), dado antigo (`--n2`), ainda não pesquisamos (`--n3`) e cuidado ao ler (`--texto-2`).
- **Calculadora** (`.calc`, `js/calculadora.js`): abas por assunto à esquerda e o total à direita, com o que entra na conta e o que fica de fora. No celular, o total vem antes dos campos.
- **Filtro de período:** só em série mensal. Um período só: sem linha, sem setas, com "Único ano disponível". Cidades só se comparam na aba Comparar.
- **Resumo:** os 4 cartões e o placar "o tamanho das coisas", que antes aparecia em todas as telas.
- **Mapa › Alagamentos:** Leaflet + OpenStreetMap (carregado só ao abrir a aba). Fundo do mapa em cinza (invertido no tema escuro); pontos nas cores dos tokens; camadas sem dado aparecem como cartão âmbar com a tag do pedido. Dados em `cidades/<cidade>/mapas/alagamentos.json`, gerados por `node app/js/gerar-mapa.mjs <cidade>`.
- **Comparar cidades:** a cidade principal e no máximo 2 vizinhas, uma coluna e uma cor por cidade (`--cid-1` verde, `--cid-2` azul, `--cid-3` lilás; no claro `#3a7a10`, `#2c5bc0`, `#7b3fc4`). Cada indicador mostra o valor, uma barra **em pixel** (blocos de 10 px com 2 px de folga, como os blocos do Dinheiro) proporcional ao maior da linha e, embaixo, a % em relação à cidade principal (que é a base 100%). Abaixo das barras, um resumo por vizinha em %, com a escala até 200% e a marca de 100% no meio; "não lançado nesta conta" quando o relatório não traz a função. Botão "+ Comparar mais cidades" com a legenda sobre o custo de IA. Dados em `cidades/<cidade>/comparacao.json` (`node app/js/gerar-comparacao.mjs <cidade> <ibge-1> <ibge-2>`), coletados só no fim do processo. O título das colunas (`.cmp__topo`, nome e habitantes) fica preso embaixo do cabeçalho durante a rolagem, alinhado aos valores. A chamada "+ Comparar mais cidades" vem antes da tabela.
- **Sobre:** vídeo vertical (9:16, altura de 46vh) à esquerda, sem corte; títulos à direita; botão quadrado verde "Faça na sua cidade" colado no canto inferior direito do vídeo, sem margem. "Menos confie em mim" vem depois do vídeo, seguido da ficha da IA usada (`config.ia`).
- **Faça na sua cidade** (`#replicar`, pelo menu): tutorial de código aberto com instrução pronta para IA; destaque "Funciona com IA gratuita ou paga" e legenda fina sobre os limites maiores dos modelos pagos.
- **Rodapé:** o convite "Quer ver os números da sua cidade?" com o botão "Faça na sua cidade" (some na própria tela #replicar) e uma linha: Como conferimos, Fontes, Níveis de confiança, Privacidade e a data dos dados. Os níveis, as notas e a licença ficam na Ajuda e no Sobre.
- **Páginas avulsas:** `404.html` na raiz (autossuficiente: CSS e JS dentro, funciona em qualquer endereço e no GitHub Pages) e `app/privacidade.html` (mesmo CSS e tema). `index.html` da raiz só leva ao app.

## Servidor local e publicação
- `servidor-local.py` (usado pelo `launch.json`): nunca lista pastas, nunca entrega nomes com `_` ou `.`, sem cache, 404 próprio.
- Google Analytics 4 (`app/js/medicao.js`): só fora do localhost, sem cookies; IDs em `config.json` → `analytics.ga_projeto` e, opcional, `analytics.ga_proprio`.

## Acessibilidade e movimento
- Contraste AA nos dois temas (por isso existe `--verde-texto`).
- Área de toque de 44px; foco visível em verde.
- `prefers-reduced-motion` desliga a onda, a revelação em pixel dos painéis e as animações.
- Todo gráfico tem tabela equivalente em texto.

## Pendências de design
- Nomes das 9 etapas do dominó: o Figma usa nomes de "mecanismo" (Lixo na rua, Chuva leva o lixo…). A página mantém os nomes da metodologia (`calculo.js`), porque cada etapa tem uma fórmula própria. Decidir com a pessoa responsável pelo projeto.
- Fundo em canvas com animações em pixel: futuro.
