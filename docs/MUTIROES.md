# Mutirões cidadãos — como um registro entra

> Versão 1 · 2026-11-14.

## Por que registrar
- Nem os mutirões cidadãos nem a limpeza da prefeitura têm hoje registro público com local, data, peso e tipo de lixo.
- Sem registro, a prefeitura pode divulgar ações próprias nas mesmas datas, e o trabalho voluntário perde a autoria.
- Também sem registro, os números oficiais de limpeza não têm com o que ser comparados.

O projeto não estima o lixo da cidade a partir dos mutirões. O mutirão é tratado como **evidência documentada**, com autoria e data, de quanto lixo havia num lugar e num dia.

## Como entra (a página não é editável)
1. A pessoa ou o coletivo manda um **relato**: um arquivo em `cidades/<cidade>/mutiroes/relatos/AAAA-MM-DD_<local>.md`, criado por pull request, e-mail ou formulário externo (a decidir).
2. A subskill `verificar-mutirao` confere as provas e dá a nota.
3. Os relatos aprovados viram linhas em `cidades/<cidade>/mutiroes/mutiroes.json`. A página só lê esse arquivo.
4. Os relatos reprovados ficam guardados com o motivo, para que a pessoa possa completar.

## Modelo de relato
```markdown
---
data: 2026-11-08
organizador: Nome do coletivo (ou pessoa, se ela autorizar)
local: Praia ou bairro, trecho entre <ponto A> e <ponto B>
coordenadas: [-00.00, -00.00]  # início e fim, se possível
extensao_m: 850
duracao_min: 120
voluntarios: 25
peso_total_kg: 430
como_pesou: balança de gancho / balança da cooperativa / estimativa por saco
categorias_kg: { plastico: 120, vidro: 40, metal: 15, isopor: 30, outros: 225 }
destino: cooperativa X / coleta da prefeitura / ecoponto
provas:
  - fotos com data e local (nome dos arquivos)
  - foto da balança com o peso
  - publicação pública do evento (link) feita ANTES da data
  - comprovante de entrega na cooperativa (se houver)
  - registro no OpenLitterMap ou no Marine Debris Tracker (se houver)
---
Observações em texto livre (o que mais apareceu, choveu nos dias anteriores, etc.).
```

## Notas do `verificar-mutirao`
| Prova | Pontos |
|---|---|
| Publicação do evento feita antes da data (link público) | obrigatória |
| Fotos com metadados de data e local coerentes (EXIF), ou carimbo de app | obrigatória |
| Foto da balança ou comprovante de pesagem da cooperativa | +2 |
| Registro em plataforma aberta (OpenLitterMap / Marine Debris Tracker) | +2 |
| Matéria de imprensa ou post de terceiros | +1 |
| Categorias pesadas separadamente | +1 |

- **2 barras, Conferido por cidadãos:** as duas obrigatórias e pelo menos 2 pontos.
- **0 barra, Não conferido:** o resto. Fica guardado, mas não entra na página.

A subskill **nunca** aumenta o peso, preenche um campo vazio ou "arredonda". Campo vazio fica vazio.

## Privacidade
- Voluntários não são nomeados.
- O organizador só é nomeado com autorização escrita no relato.
- Fotos com rosto só são publicadas com autorização. A verificação pode usar a foto sem publicá-la.

## Protocolo de campo (sugestão para os próximos mutirões)
- Publicar o evento antes, com data e local.
- Marcar início e fim no GPS.
- Pesar por saco numa balança de gancho e fotografar o visor.
- Separar pelo menos plástico, vidro, metal e outros.
- Registrar no OpenLitterMap, que usa categorias padronizadas e é aberto.
- Guardar a nota de entrega da cooperativa.
