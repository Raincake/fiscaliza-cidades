# Verificação de dados

> Versão 1 · 2026-11-14. Como um dado entra no projeto. Vale para pessoas e para a skill (`skill/`).

## 1. Ficha de cada dado

Todo dado, em `cidades/<cidade>/dados.json`, tem esta ficha:

```json
{
  "id": "meta_reciclagem_ano",
  "valor": 80,
  "unidade": "t",
  "afirmacao": "Meta de resíduos reciclados coletados em 2027",
  "forca": 3,
  "fonte": {
    "titulo": "Lei nº 0.000/2026 (LDO 2027), Anexo I, p. 8",
    "orgao": "Prefeitura da sua cidade",
    "url": "https://diariooficial.exemplo.gov.br/edicao/398",
    "arquivo_local": "cidades/<cidade>/fontes/diario-oficial/do-pdf-398.pdf",
    "trecho": "000002 - QUANTIDADE DE RESÍDUOS RECICLADOS COLETADOS TONELADAS 80,0000",
    "publicado_em": "2026-10-29",
    "consultado_em": "2026-11-14"
  },
  "lacunas": ["não diz o método", "não diz quais materiais", "não separa cooperativa e contrato"],
  "verificado_por": "skill:verificar-fonte",
  "historico": []
}
```

Regras da ficha:
- `trecho` copia o texto exato da fonte. É isso que permite a qualquer pessoa conferir.
- `arquivo_local` guarda uma cópia, porque páginas oficiais saem do ar.
- `lacunas` alimenta a lista de **falhas documentais**.
- Um valor que muda não é apagado: o antigo vai para `historico`, com data.

## 2. Como dar o selo de confiança (0 a 4 barras)

```
O dado está num documento oficial (lei, contrato, empenho, ata, relatório com assinatura)?
├─ sim → O documento diz origem, método e categoria do número?
│        ├─ sim → 4 Comprovado
│        └─ não → 3 Oficial incompleto  (+ registrar a lacuna como falha documental)
└─ não → É fala de órgão público (imprensa, rede social, release)?
         ├─ sim → 1 Só falado  (+ pedir o documento por LAI)
         └─ não → É registro cidadão com provas (ver MUTIROES.md)?
                  ├─ sim, verificado → 2 Conferido por cidadãos
                  └─ não → 0 Não conferido (não entra na conta)
```

**Rebaixar** a nota quando:
- dois documentos oficiais trazem números diferentes para a mesma coisa. Os dois aparecem, com a divergência marcada;
- o número é redondo demais, uma faixa ("15 a 20 t") ou não diz o período.

**Subir** a nota quando uma resposta de pedido de informação documentar o dado.

## 3. Falhas documentais

Arquivo `cidades/<cidade>/falhas-documentais.json`. É uma lista do que a prefeitura **deveria documentar e não documenta**. Cada item tem a evidência (o documento que mostra a ausência) e o pedido de informação que tenta suprir a falta. Se a falta explica uma camada vazia do mapa, acrescente `"mapa": "ocorrencias"` ou `"mapa": "lixo_por_local"`. Sem isso, o mapa diz só "Ainda sem documento desta cidade".

Exemplos comuns:
| Falha | Evidência |
|---|---|
| A meta de coleta não separa a origem do lixo (domiciliar, praia, varrição, entulho) | Anexo de metas da LDO |
| O lixo retirado das ruas é divulgado sem local, data ou pesagem | Declaração à imprensa, sem documento |
| Os pontos de alagamento não estão no Plano de Contingência | O próprio plano |

Na página, essa lista aparece como seção própria: **"O que a prefeitura não documenta"**.

## 4. Verificação por tipo de dado

| Tipo | Subskill | Checagem mínima |
|---|---|---|
| Número de documento oficial | `verificar-fonte` | Abrir o documento, copiar o trecho, conferir unidade e período, salvar uma cópia |
| Contrato e gasto | `panorama-gastos` | Cruzar Diário Oficial, Tribunal de Contas do estado (empenhos) e PNCP: o valor contratado bate com o pago? |
| Empresa fornecedora | `integridade-fornecedor` | Checklist de `INTEGRIDADE.md` |
| Mutirão / registro cidadão | `verificar-mutirao` | Checklist de `MUTIROES.md` |
| Alagamento | `alagamentos` | Fonte oficial (Defesa Civil, S2iD, CEMADEN) ou imprensa com data e local |
| Preço de referência | `verificar-fonte` | Tabela oficial (SINAPI, SIURB, CADTERC) com código, data-base e desoneração |

## 5. Antes de publicar
- [ ] Todo número da peça existe em `dados.json`, com selo 2 a 4. Dados de selo 1 só entram com aviso.
- [ ] Os links abrem e o trecho copiado bate com a fonte.
- [ ] Houve revisão independente, feita por alguém (ou um subagente) que não montou a peça.
- [ ] A prefeitura teve direito de resposta.
