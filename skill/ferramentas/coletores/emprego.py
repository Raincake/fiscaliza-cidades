"""Emprego e renda: Novo CAGED e RAIS Mensal (Ministério do Trabalho), Cadastro de Empresas, PIB e Censo 2022 (IBGE).

O Novo CAGED e a RAIS Mensal saem em planilha com todos os municípios do Brasil. O programa acha sozinho a edição mais
nova e guarda a planilha em _brutos/emprego/. Cada edição do Novo CAGED revisa os meses anteriores: vale sempre a última."""
import html, os, re, zipfile
import xml.etree.ElementTree as ET
from coletores.comum import HOJE, baixar, ficha, gravar, guardado, ibge_serie, num

UFS = None
T = 'emprego'
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
RID = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
MTE = 'Ministério do Trabalho e Emprego'
PDET = 'https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/acoes-e-programas/programas-projetos-acoes-obras-e-atividades/estatisticas-trabalho'
DRIVE = '1F89h6odTPGIGMb9eDiJKCute9W89QmqN'  # pasta pública "Tabelas.xlsx", ligada na página do Novo CAGED
MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
TOTAL = '2[6794]|86[95251]'


def pasta_drive(i):
    t = baixar(f'https://drive.google.com/embeddedfolderview?id={i}').decode('utf8', 'replace')
    return {html.unescape(m[2]).strip(): m[1] for m in re.finditer(r'id="entry-([\w-]+)".*?flip-entry-title">([^<]+)', t, re.S)}


def planilha(nome, u):
    p = guardado(T, nome, u)
    if not zipfile.is_zipfile(p):
        os.remove(p)
        raise SystemExit(f'A fonte não devolveu uma planilha: {u}\nO Google Drive às vezes pede para confirmar antes de baixar. Tente de novo mais tarde, ou abra o endereço no navegador, baixe e salve em {p}')
    return p


def ultimo_caged():
    """(endereço da planilha, caminho no disco, nome do arquivo) da divulgação mais nova."""
    anos = {k: v for k, v in pasta_drive(DRIVE).items() if re.fullmatch(r'\d{4}', k)}
    for ano in sorted(anos, reverse=True):
        meses = {k: v for k, v in pasta_drive(anos[ano]).items() if re.fullmatch(r'\d{6}', k)}
        for mes in sorted(meses, reverse=True):
            for nome, i in pasta_drive(meses[mes]).items():
                if nome.endswith('.xlsx'):
                    return f'https://drive.google.com/file/d/{i}/view', planilha(f'novo-caged-{mes}-{i[:8]}.xlsx', f'https://drive.google.com/uc?export=download&id={i}'), nome
    raise SystemExit('Novo CAGED: nenhuma planilha na pasta de tabelas')


def ultima_rais():
    pagina = baixar(PDET).decode('utf8', 'replace')
    m = re.search(r'href="([^"]*/rais-mensal/\d{4}/[^"/]+/[^"]+)"', pagina)
    if not m:
        raise SystemExit('RAIS Mensal: a página do ministério não traz mais o endereço da última edição')
    x = re.search(r'href="([^"]*tabela[^"]*\.xlsx)', baixar(m[1]).decode('utf8', 'replace'))
    if not x:
        raise SystemExit(f'RAIS Mensal: sem planilha em {m[1]}')
    u = x[1] if x[1].startswith('http') else m[1].rsplit('/', 1)[0] + '/' + x[1].rsplit('/', 1)[-1]
    return u, planilha(os.path.basename(u), u)


def letra(n):
    s = ''
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def anda(col, k):
    n = 0
    for x in col:
        n = n * 26 + ord(x) - 64
    return letra(n + k)


def aba_municipal(caminho, aba, ibge6):
    """(título, linhas do cabeçalho, linha da cidade) de uma aba com uma linha por município."""
    z = zipfile.ZipFile(caminho)
    ss = []
    for _, e in ET.iterparse(z.open('xl/sharedStrings.xml')):
        if e.tag == NS + 'si':
            ss.append(''.join(t.text or '' for t in e.iter(NS + 't')))
            e.clear()
    rel = {r.get('Id'): r.get('Target') for r in ET.parse(z.open('xl/_rels/workbook.xml.rels')).getroot()}
    alvo = next((rel[s.get(RID)].lstrip('/') for s in ET.parse(z.open('xl/workbook.xml')).iter(NS + 'sheet') if s.get('name') == aba), None)
    if not alvo:
        raise SystemExit(f'{os.path.basename(caminho)}: não existe a aba {aba}')
    topo, achadas = [], []
    for _, e in ET.iterparse(z.open(alvo if alvo.startswith('xl/') else 'xl/' + alvo)):
        if e.tag != NS + 'row':
            continue
        d = {}
        for c in e.iter(NS + 'c'):
            v = c.find(NS + 'v')
            if v is not None and v.text is not None:
                x = ss[int(v.text)] if c.get('t') == 's' else v.text
                d[re.match('[A-Z]+', c.get('r'))[0]] = x.strip()
        e.clear()
        if d.get('C') == ibge6:
            achadas.append(d)
        elif len(topo) < 8 and d and not re.fullmatch(r'\d{6}', d.get('C', '')):
            topo.append(d)
    if len(achadas) != 1:
        raise SystemExit(f'{os.path.basename(caminho)}, {aba}: {len(achadas)} linhas com o código {ibge6}; era para ser uma')
    titulo = next((v for d in topo for v in d.values() if v.upper().startswith('TABELA')), '')
    return titulo, topo, achadas[0]


def caged(cidade, ibge):
    url, caminho, arquivo = ultimo_caged()
    titulo, topo, linha = aba_municipal(caminho, 'Tabela 8.1', ibge[:6])
    if 'POR MUNICÍPIO' not in titulo or 'COM AJUSTES' not in titulo:
        raise SystemExit(f'Novo CAGED: a Tabela 8.1 mudou de assunto: {titulo}')
    i = next(k for k, d in enumerate(topo) if 'Janeiro/2020' in d.values())
    meses, nomes, meio = topo[i], topo[i + 1], []
    for col, v in meses.items():
        m = re.fullmatch(r'(\w+)/(\d{4})', v)
        if not m or m[1].lower() not in MESES:
            continue
        if [nomes.get(anda(col, k)) for k in range(4)] != ['Estoque', 'Admissões', 'Desligamentos', 'Saldos']:
            raise SystemExit(f'Novo CAGED: colunas fora do esperado em {v}')
        x = [num(linha.get(anda(col, k))) for k in range(4)]
        if None in x:  # traço ou vazio: mês sem dado para a cidade
            continue
        meio.append(dict(periodo=f'{m[2]}-{MESES.index(m[1].lower()) + 1:02d}', coluna=v, **dict(zip(('estoque', 'admissoes', 'desligamentos', 'saldo'), map(int, x)))))
    for a, b in zip(meio, meio[1:]):
        if b['admissoes'] - b['desligamentos'] != b['saldo'] or a['estoque'] + b['saldo'] != b['estoque']:
            print(f'  ATENÇÃO Novo CAGED {b["periodo"]}: estoque do mês anterior mais saldo não dá o estoque do mês')
    gravar(cidade, 'fontes/temas', 'novo-caged.json', dict(ibge=ibge[:6], consultado_em=HOJE, url=url, arquivo=arquivo, tabela=titulo, linha=linha.get('D'), meses=meio))
    ult, ref = meio[-1], f'linha {ibge[:6]} {linha.get("D")}'

    def fo(coluna, **k):
        return dict(titulo=f'Novo CAGED, {arquivo}, Tabela 8.1 (série com ajustes)', orgao=MTE, url=url, trecho=f'Tabela 8.1 · {ref} · {coluna}', arquivo_local=f'cidades/{cidade}/fontes/temas/novo-caged.json', **k)

    def serie(k):
        return [{'periodo': m['periodo'], 'valor': m[k]} for m in meio]

    nota = 'Só emprego com carteira assinada (CLT), no município onde fica o local de trabalho. Os meses já divulgados são revisados a cada edição.'
    F = [ficha(id_, T, ult[k], un, txt, fo(f'{ult["coluna"]} · {col}'), ult['periodo'], serie=serie(k), nota=nota) for id_, k, un, txt, col in (
        ('emp_carteira', 'estoque', 'empregos', 'Empregos com carteira assinada ativos no fim do mês', 'Estoque'),
        ('emp_saldo_mes', 'saldo', 'empregos', 'Saldo do mês: contratações com carteira menos desligamentos', 'Saldos'),
        ('emp_admissoes', 'admissoes', 'contratações', 'Contratações com carteira assinada no mês', 'Admissões'),
        ('emp_desligamentos', 'desligamentos', 'desligamentos', 'Desligamentos de empregos com carteira no mês (demissões, pedidos de saída, fim de contrato e outros)', 'Desligamentos'))]
    anos = {}
    for m in meio:
        anos.setdefault(m['periodo'][:4], []).append(m)
    anos = {a: v for a, v in anos.items() if len(v) == 12}
    if anos:
        a, v = max(anos.items())
        F.append(ficha('emp_saldo_ano', T, sum(m['saldo'] for m in v), 'empregos', 'Saldo do ano: soma das contratações menos os desligamentos de janeiro a dezembro',
                       fo(f'Janeiro/{a} a Dezembro/{a} · Saldos', conta='Soma dos 12 saldos mensais do ano', partes=[{'nome': f'Saldo de {m["coluna"]}', 'valor': m['saldo'], 'url': url, 'trecho': f'{m["coluna"]} · Saldos'} for m in v]),
                       a, serie=[{'periodo': x, 'valor': sum(m['saldo'] for m in y)} for x, y in anos.items()], nota='Só anos com os 12 meses divulgados. ' + nota))

        def extremos(y):
            return min(y, key=lambda m: m['estoque']), max(y, key=lambda m: m['estoque'])

        def vai_e_vem(y):
            menor, maior = extremos(y)
            return round((maior['estoque'] - menor['estoque']) / menor['estoque'] * 100, 2) if menor['estoque'] else None
        menor, maior = extremos(v)
        F.append(ficha('emp_vai_e_vem', T, vai_e_vem(v), '%', 'Quanto o mês do ano com mais empregos com carteira ficou acima do mês com menos',
                       fo(f'Janeiro/{a} a Dezembro/{a} · Estoque', conta='(maior estoque do ano − menor estoque do ano) ÷ menor estoque do ano × 100',
                          partes=[{'nome': f'{n} estoque de {a} ({m["coluna"]})', 'valor': m['estoque'], 'url': url, 'trecho': f'{m["coluna"]} · Estoque'} for n, m in (('Maior', maior), ('Menor', menor))]),
                       a, serie=[{'periodo': x, 'valor': vai_e_vem(y)} for x, y in anos.items() if vai_e_vem(y) is not None],
                       nota='A conta mistura a mudança entre as estações com o crescimento ou a queda ao longo do ano. ' + nota))
    return F


def rais(cidade, ibge):
    url, caminho = ultima_rais()
    titulo, topo, linha = aba_municipal(caminho, 'Tabela 7.1', ibge[:6])
    if 'ESTOQUE DE EMPREGOS FORMAIS' not in titulo:
        raise SystemExit(f'RAIS Mensal: a Tabela 7.1 mudou de assunto: {titulo}')
    cab = next(d for d in topo if any('Código do Município' in v for v in d.values()))
    curto = [m[:3] for m in MESES]
    s, colunas = [], {}
    for col, v in cab.items():
        m = re.fullmatch(r'(\w{3})/(\d{4})', v)
        if m and m[1].lower() in curto and num(linha.get(col)) is not None:
            p = f'{m[2]}-{curto.index(m[1].lower()) + 1:02d}'
            s.append({'periodo': p, 'valor': int(num(linha[col]))})
            colunas[p] = v
    gravar(cidade, 'fontes/temas', 'rais-mensal.json', dict(ibge=ibge[:6], consultado_em=HOJE, url=url, tabela='Tabela 7.1', titulo_na_planilha=titulo, linha=linha.get('D'), meses=s))
    return [ficha('emp_vinculos_formais', T, s[-1]['valor'], 'vínculos', 'Vínculos formais ativos no mês, com servidores públicos e empregados domésticos registrados',
                  dict(titulo='RAIS Mensal, planilha de tabelas, Tabela 7.1', orgao=MTE, url=url, trecho=f'Tabela 7.1 · linha {ibge[:6]} {linha.get("D")} · coluna {colunas[s[-1]["periodo"]]}', arquivo_local=f'cidades/{cidade}/fontes/temas/rais-mensal.json'),
                  s[-1]['periodo'], serie=s, nota='Quem tem dois empregos conta duas vezes. A RAIS e o Novo CAGED usam métodos diferentes: a diferença entre os dois não é o número de servidores.')]


def do_ibge(ibge):
    fichas = [
        # id, tabela, variável, classificação, unidade, título, linha no SIDRA, afirmação, nota
        ('emp_salario_medio', 9509, 10143, None, 'R$/mês', 'Cadastro Central de Empresas, tabela 9509', 'Salário médio mensal em reais', 'Salário médio mensal de quem é empregado em empresas e órgãos públicos da cidade', 'Valores de cada ano, sem descontar a inflação. Conta o local de trabalho, não onde a pessoa mora. Não inclui donos, sócios nem informais.'),
        ('emp_salario_minimos', 9509, 1606, None, 'salários mínimos', 'Cadastro Central de Empresas, tabela 9509', 'Salário médio mensal', 'Salário médio mensal de quem é empregado em empresas e órgãos públicos da cidade, em salários mínimos', 'Conta o local de trabalho, não onde a pessoa mora. Não inclui donos, sócios nem informais.'),
        ('emp_renda_mediana', 10295, 13534, TOTAL + '|58[95253]', 'R$/mês', 'Censo 2022, tabela 10295', 'Valor do rendimento nominal mediano mensal domiciliar per capita', 'Renda por pessoa da casa que divide a população ao meio: metade dos moradores vive com até esse valor por mês', 'Soma toda a renda da casa (trabalho, aposentadoria, benefícios) e divide pelos moradores. Valor de 2022.'),
        ('emp_ocupacao', 10268, 675, TOTAL + '|58[82072]', '%', 'Censo 2022, tabela 10268', 'Nível de ocupação, na semana de referência · 14 anos ou mais', 'Moradores de 14 anos ou mais que estavam trabalhando na semana de referência do Censo', 'Conta trabalho com e sem carteira. Quem não trabalhava não é, por isso, desempregado: inclui estudantes e aposentados.'),
        ('emp_com_carteira_censo', 10261, 1004090, '11913[31722]|' + TOTAL, '%', 'Censo 2022, tabela 10261', 'Empregado no setor privado, exclusive trabalhador doméstico - com carteira de trabalho assinada', 'Dos moradores de 14 anos ou mais que trabalhavam, quantos eram empregados do setor privado com carteira', 'Conta o trabalho principal de quem mora na cidade, mesmo que trabalhe em outra. Sem os empregados domésticos.'),
        ('emp_conta_propria', 10261, 1004090, '11913[79378]|' + TOTAL, '%', 'Censo 2022, tabela 10261', 'Conta própria (sem empregados)', 'Dos moradores de 14 anos ou mais que trabalhavam, quantos eram por conta própria, com ou sem CNPJ', 'Conta o trabalho principal de quem mora na cidade, mesmo que trabalhe em outra.'),
        ('emp_setor_publico', 10261, 1004090, '11913[31727]|' + TOTAL, '%', 'Censo 2022, tabela 10261', 'Empregado no setor público', 'Dos moradores de 14 anos ou mais que trabalhavam, quantos eram empregados do setor público (prefeitura, estado e União)', 'Militares, policiais militares, bombeiros e empregados de estatais são contados à parte e ficam fora.'),
    ]
    F = []
    for id_, tab, var, cls, un, tit, linha, txt, nota in fichas:
        u, s = ibge_serie(tab, var, ibge, classificacao=cls)
        if s:
            F.append(ficha(id_, T, s[-1]['valor'], un, txt, dict(titulo=tit, orgao='IBGE', url=u, api=u, trecho=linha), s[-1]['periodo'], serie=s if len(s) > 1 else None, nota=nota))
    u, s = ibge_serie(5938, 37, ibge)
    if s:
        F.append(ficha('emp_pib', T, int(s[-1]['valor'] * 1000), 'R$', 'PIB da cidade: valor de tudo o que foi produzido no ano, com impostos',
                       dict(titulo='PIB dos Municípios, tabela 5938', orgao='IBGE', url=u, trecho='Produto Interno Bruto a preços correntes (Mil Reais)', conta='Valor da fonte, em mil reais, × 1.000',
                            partes=[{'nome': 'PIB a preços correntes, em mil reais', 'valor': s[-1]['valor'], 'url': u, 'trecho': 'Produto Interno Bruto a preços correntes'}]),
                       s[-1]['periodo'], serie=[{'periodo': x['periodo'], 'valor': int(x['valor'] * 1000)} for x in s],
                       nota='Valores de cada ano, sem descontar a inflação. PIB não é a renda de quem mora na cidade: inclui o lucro e os impostos de empresas de fora que produzem ali.'))
    return F


def coletar(c):
    return caged(c['cidade'], c['ibge']) + rais(c['cidade'], c['ibge']) + do_ibge(c['ibge']), {}
