# publicar

Coloca a página no ar ou atualiza a que já está. Só com o pedido da pessoa.

## Uma pasta só
| Pasta | Para quê | Vai ao ar? |
|---|---|---|
| `site/` | a página pronta, com os dados já dentro | **sim, só ela, inteira** |
| `app/`, `cidades/`, `skill/`, `docs/`, `midia/` | oficina: código, dados, análise, cálculo e instruções | não |
| `cidades/<cidade>/fontes/`, `_brutos/` | cópias dos documentos, só neste computador | não |

`site/` é refeita a cada vez. Nunca edite nela: mude a oficina e gere de novo. Todas as cidades seguem esta mesma estrutura.

## Passos
1. **Pergunte onde.** GitHub Pages (`https://<usuario>.github.io/<repositorio>/`) ou endereço próprio.
2. **Temas.** Mostre à pessoa quais estão "pronto" (vão ao ar) e quais estão "em revisão" (aparecem só como "na fila").
3. **Confira.** `python3 skill/ferramentas/conferir_fontes.py <cidade>`, para a principal e cada vizinha. Repita também `node skill/ferramentas/consultar_cnpj.mjs <cidade>`: a situação de uma empresa muda.
4. **Gere.** `node publicar.mjs --url <endereço>`. As travas rodam antes; se uma falhar, nada é gerado.
5. **Mostre.** Com `python3 servidor-local.py`, abra `http://localhost:5240/publicado/`. Espere o ok.
6. **Envie.**
   - **GitHub Pages:** grave e envie a pasta `site/` para o repositório (`git add site cidades`, commit, push). O arquivo `.github/workflows/publicar.yml` publica sozinho. Na primeira vez, a pessoa precisa ativar: aba **Actions** → botão verde para permitir; depois **Settings → Pages → Source: GitHub Actions**.
   - **Endereço próprio:** envie **o conteúdo** de `site/` (não a pasta) para a raiz da hospedagem e apague de lá o que não existe mais em `site/`.
7. **Abra o endereço** e confira a cidade, a data no rodapé e um número de cada tema.

## Cuidados
- Empresa de uma pessoa só (`"tarjar": true`): o programa tira o nome e o CNPJ dos arquivos de `site/` e para se algum texto ainda os citar. No repositório, `cidades/<cidade>/empresas.json` continua com eles: se o repositório for público, não envie esse CNPJ.
- No fork, o repositório inteiro é público, inclusive os temas em revisão em `cidades/`. A trava vale para a página, não para os arquivos.
- `site/PUBLICACAO.txt` diz quando e com que dados a página foi gerada.
