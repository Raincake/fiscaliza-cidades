# construir-pagina

Monta ou atualiza a página de uma cidade **gastando poucos tokens**. O padrão da página (cores, fontes, componentes, régua 0–4 e navegação) está em `docs/DESIGN-SYSTEM.md`, com os componentes funcionando em `app/design-system.html`.

## Economia (o motivo desta subskill)
1. **Separe a pesquisa da construção.** Pesquise e documente numa conversa e construa a página em outra, que lê só os arquivos da cidade. Uma conversa longa encarece cada resposta.
2. **Leia por trecho.** Abra só as tabelas de que precisa, nunca as pastas de dados brutos nem os PDFs.
3. **Não refaça pesquisa.** Se faltar um número, ele não entra: vira pedido de informação.
4. **Delegue buscas largas** (muitas fontes ao mesmo tempo) a subagentes e guarde só a conclusão.
5. **Verifique por texto primeiro** (console, `read_page`, testes) e **tire foto da tela só no fim**, em escala menor.
6. **Para outra cidade**, troque só `cidades/<cidade>/`. O código da página é o mesmo para todas.

## Passos
1. Gere `config.json`, incluindo a `assinatura` do nome (`configurar.py` faz isso). Só esta subskill e a skill principal mudam o nome exibido.
2. Converta as fichas documentadas em `dados.json`, `fatos.json`, `falhas-documentais.json` e `pedidos.json`, com selo de 0 a 4 e fonte com link. Item ligado a um evento leva `"mostrar_ate": "AAAA-MM-DD"` (o dia do evento): no dia seguinte ele sai sozinho da página, das listas e das contagens, sem publicar de novo.
3. Prepare a mídia da cidade: vídeo vertical, **sem áudio** (`ffmpeg -an -c:v copy`), quadro para `poster` e recorte 1200×630 para `og:image`. Não use filtros nem IA.
4. Preencha título, descrição e palavra-chave "fiscaliza cidades {cidade}".
5. Rode os testes da calculadora e confira a página no navegador.
6. Gere a divisão da despesa: `node app/js/gerar-areas.mjs <cidade>`. Ele confere se as áreas somam o total e para se não bater.
7. Confira a **estrutura da tela** (abaixo) em 1280 e 375 px, nos temas claro e escuro, com teclado e com movimento reduzido.

## Estrutura de toda tela: pergunta em cima, detalhe embaixo
1. **Topo (`hero()` de `app/js/hero.js`):** uma pergunta com até 2 palavras que viram menu (3 quando o período é mês e ano, em menus separados), um número, uma frase, a fonte com o nível e uma ação. Não acrescente nada ao topo.
2. **Detalhe (`detalhe()`):** filtros, gráficos, tabela, planilha, fatos, perguntas e lacunas. O que é longo vai para `dobra()` ou `curta()`. Nenhum dado é apagado para caber.
3. **Gráficos:** só as funções de `app/js/graficos.js` (SVG puro e GSAP). Não adicione d3, Chart.js nem outra biblioteca. Todo gráfico tem tabela equivalente e funciona com teclado.
4. **Tema novo:** a página nasce sozinha de `temas.json` e `temas/<id>.json`. Só falta escrever as palavras da pergunta em `app/js/temas-textos.js` (sem isso, ela usa a frase de cada ficha).
5. **Estado do tema:** só a pessoa responsável pelo projeto muda para "pronto". O resto aparece como "em revisão" só no computador; no ar, aparece "na fila", sem número.
6. **Nomes curtos** para a pergunta: `nome_curto` em `empresas.json` e, se precisar, `contratos_nomes` em `config.json`.
