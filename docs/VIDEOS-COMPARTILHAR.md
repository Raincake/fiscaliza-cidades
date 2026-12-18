# Vídeos de compartilhamento

Em **Compartilhar › Vídeos**, escolha o formato (9:16 ou 16:9), marque as informações e clique em gerar. O navegador grava e baixa o arquivo. Cada informação dura 5 segundos.

## Regras
- O vídeo parte dos números principais da cidade: quanto custa, R$ por tonelada, o que chama atenção e o que falta (`node app/js/numeros-principais.mjs <cidade>`).
- Só entra número que está na página, com o selo e a fonte. Estimativa não entra.
- Nenhum nome de pessoa.
- Nada de imagem gerada por IA: tudo é desenhado pela página.
- O fecho leva o endereço da página.
- Quando um número principal mudar, grave de novo.
- Se a mudança já tem data (um item com `mostrar_ate`), grave antes o vídeo do dia seguinte: `DIA=AAAA-MM-DD` no roteiro de gravação. Em `videos.json`, o atual leva `"mostrar_ate"` e o novo leva `"mostrar_de"`. A página troca sozinha no dia.

## Mostrar o vídeo na página
Salve em `cidades/<cidade>/videos/AAAA-MM-DD_resumo-9x16.mp4` e crie `cidades/<cidade>/videos/videos.json`:
```json
{"videos": [{"arquivo": "AAAA-MM-DD_resumo-9x16.mp4", "titulo": "Resumo da cidade", "formato": "9:16", "duracao": 20, "gerado_em": "AAAA-MM-DD", "itens": ["gasto", "tonelada", "razao", "lacunas"]}]}
```
