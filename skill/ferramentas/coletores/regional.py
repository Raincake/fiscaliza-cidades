"""Governança regional: dinheiro para consórcios públicos e convênios (Tesouro, DCA), consórcios e conselhos declarados (IBGE, MUNIC),
região metropolitana (IBGE), para onde os moradores vão (IBGE, REGIC 2018) e, em SP, pagamentos a cada consórcio público (TCE-SP).

Consórcio público é de prefeituras ou estados; consórcio de empresas é um grupo de fornecedores. O nome é igual. O programa separa os dois
pela natureza jurídica do CNPJ (1210 e 1228 são consórcios públicos), lida numa cópia aberta do cadastro da Receita.
Linha que falta no anexo do Tesouro só vira 0 quando as outras linhas da mesma conta fecham o total; senão o ano fica fora."""
import csv, datetime, io, json, re, unicodedata, urllib.error, urllib.request, zipfile
import xml.etree.ElementTree as ET
from .comum import IBGE, TES, ficha, gravar, guardado, pega, q

UFS = None
T = 'regional'
INICIO = 2022
MUNIC = {2019: '2019/Base_de_Dados/Base_MUNIC_2019_20210817.xlsx', 2025: '2025/Base_de_Dados/Base_MUNIC_2025.xlsx'}
FTP = 'https://ftp.ibge.gov.br/Perfil_Municipios/'
GEO = 'https://geoftp.ibge.gov.br/organizacao_do_territorio/'
RM = GEO + 'estrutura_territorial/municipios_por_regioes_metropolitanas/Situacao_2020a2029/Composicao_RM_2025_v2.ods'
REGIC = GEO + 'divisao_regional/regioes_de_influencia_das_cidades/Regioes_de_influencia_das_cidades_2018_Resultados_definitivos/base_tabular/REGIC2018_Municipios_Ligacoes_e_atracao_xlsx.zip'
TCE = 'https://transparencia.tce.sp.gov.br/sites/default/files/csv/despesas-%s-%s.zip'
CNPJ = 'https://minhareceita.org/'
AREAS = ['educação', 'saúde', 'assistência e desenvolvimento social', 'turismo', 'cultura', 'habitação', 'meio ambiente', 'transporte',
         'desenvolvimento urbano', 'saneamento básico', 'gestão das águas', 'manejo de resíduos sólidos']  # MART01 a MART12, nas duas edições
REPASSE, COMPRA = ('71', '72', '73', '74'), ('93', '94')  # modalidades de aplicação que citam consórcio público no nome
PUBLICO = (1210, 1228)
N = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
TB, TX = '{urn:oasis:names:tc:opendocument:xmlns:table:1.0}', '{urn:oasis:names:tc:opendocument:xmlns:text:1.0}'


def planilha(arquivo, abas, coluna, chave):
    """Linhas de um .xlsx em que a coluna tem a chave. abas: função que escolhe pelo nome. Devolve [{título: valor}]."""
    fora = []
    with zipfile.ZipFile(arquivo) as z:
        txt = [''.join(t.text or '' for t in s.iter(N + 't')) for s in ET.parse(z.open('xl/sharedStrings.xml')).getroot()]
        rel = {r.get('Id'): r.get('Target') for r in ET.parse(z.open('xl/_rels/workbook.xml.rels')).getroot()}
        for s in ET.parse(z.open('xl/workbook.xml')).getroot().iter(N + 'sheet'):
            if not abas(s.get('name')):
                continue
            alvo, topo = rel[s.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')], None
            for _, e in ET.iterparse(z.open(alvo.lstrip('/') if alvo.startswith('/') else 'xl/' + alvo)):
                if e.tag != N + 'row':
                    continue
                d = {}
                for c in e.iter(N + 'c'):
                    v = c.find(N + 'v')
                    if v is not None and v.text is not None:
                        d[re.match('[A-Z]+', c.get('r'))[0]] = (txt[int(v.text)] if c.get('t') == 's' else v.text).strip()
                e.clear()
                if topo is None:
                    topo = d
                    col = next(k for k, v in d.items() if v in coluna)
                elif d.get(col) == chave:
                    fora.append({topo[k]: v for k, v in d.items() if k in topo})
    return fora


# ---------- Tesouro ----------
def anexo(ibge, ano, letra):
    u = TES + 'dca?' + q(an_exercicio=ano, no_anexo=f'DCA-Anexo I-{letra}', id_ente=ibge)
    r = pega(u)
    if r.get('hasMore'):
        raise SystemExit(f'O Tesouro cortou a resposta: {u}')
    return u, r['items']


def linhas(itens, coluna):
    """{código da conta: valor} de uma coluna. Só contas numeradas."""
    d = {}
    for i in itens:
        m = re.match(r'(\d[\d.]*\d) ?-', i['conta'])
        if m and i['coluna'].strip() == coluna and i['valor'] is not None:
            d[tuple(m[1].split('.'))] = i['valor']
    return d


def despesa(d, modalidades):
    """Soma das modalidades nos grupos de despesa. None se a conta do grupo não fecha e a linha pode estar faltando."""
    tudo = {k[:3]: v for k, v in d.items() if len(k) >= 5 and not any(int(x) for x in k[3:])}
    grupos = [k for k in tudo if k[2] == '00' and k[1] != '0']
    if not grupos:
        return None
    for g in grupos:
        if abs(tudo[g] - sum(v for k, v in tudo.items() if k[:2] == g[:2] and k[2] != '00')) > 0.05:
            return None
    return round(sum(v for k, v in tudo.items() if k[2] in modalidades), 2)


def receita(d, codigo):
    """Valor de uma conta de receita (ex.: '1.7.2.4'). Conta ausente só é 0 se as irmãs fecham o total da conta de cima."""
    alvo = codigo.split('.')
    conta = lambda n: tuple(alvo[:n] + ['0'] * (4 - n) + ['00', '0', '0'])
    if conta(4) in d:
        return d[conta(4)]
    for n in (3, 2, 1):
        if conta(n) not in d:
            continue
        irmas = sum(v for k, v in d.items() if k[:n] == tuple(alvo[:n]) and k[n] != '0' and not any(int(x) for x in k[n + 1:]))
        return 0 if abs(d[conta(n)] - irmas) <= 0.05 else None
    return None


def tesouro(c):
    recorte, rep, comp, ant, conv, partes = {}, [], [], [], {'estado': [], 'uniao': []}, {}
    for ano in range(INICIO, datetime.date.today().year):
        ud, desp = anexo(c['ibge'], ano, 'D')
        if not desp:
            continue
        pagas = linhas(desp, 'Despesas Pagas')
        uc, rec = anexo(c['ibge'], ano, 'C')
        brutas = linhas(rec, 'Receitas Brutas Realizadas')
        uf, restos = anexo(c['ibge'], ano, 'F')
        p = str(ano)
        for lista, v in ((rep, despesa(pagas, REPASSE)), (comp, despesa(pagas, COMPRA))):
            if v is None:
                print(f'  ATENÇÃO: no Tesouro, as linhas da despesa de {ano} não fecham o total; o ano ficou fora.')
            else:
                lista.append(dict(periodo=p, valor=v))
        a = [i for i in restos if i['coluna'].strip() in ('Restos a Pagar Processados Pagos', 'Restos a Pagar Não Processados Pagos')
             and re.match(r'\d\.\d\.(%s)\.00\.00' % '|'.join(REPASSE), i['conta'])]
        if a:
            ant.append(dict(periodo=p, valor=round(sum(i['valor'] for i in a), 2)))
        for quem, contas in (('estado', ('1.7.2.4', '2.4.2.2')), ('uniao', ('1.7.1.7', '2.4.1.4'))):
            vs = [receita(brutas, k) for k in contas]
            if None in vs:
                print(f'  ATENÇÃO: no Tesouro, a receita de convênios ({quem}) de {ano} não fecha; o ano ficou fora.')
                continue
            conv[quem].append(dict(periodo=p, valor=round(sum(vs), 2)))
            partes[quem] = [dict(nome=n, valor=v, url=uc, trecho=f'conta {k}.00.0.0, coluna Receitas Brutas Realizadas') for n, v, k in zip(('para despesas do dia a dia (corrente)', 'para investimento (capital)'), vs, contas)]
        recorte[p] = dict(despesa=ud, receita=uc, restos=uf, linhas=[
            {k: i[k] for k in ('anexo', 'coluna', 'conta', 'valor')} for i in desp + rec + restos
            if re.match(r'\d\.\d\.(7[0-6]|93|94|00)\.00\.00|(1\.7\.1\.[07]|1\.7\.2\.[04]|2\.4\.1\.[04]|2\.4\.2\.[02])\.00\.0\.0', i['conta'])])
    if not recorte:
        return []
    gravar(c['cidade'], 'fontes/temas', 'regional-tesouro.json', recorte)
    ult = max(recorte)

    def f(id_, serie, frase, url, trecho, lac=None, pt=None, conta=None):
        if not serie:
            return None
        fo = dict(titulo='Tesouro Nacional, SICONFI, Declaração de Contas Anuais', orgao='Secretaria do Tesouro Nacional', url=recorte[serie[-1]['periodo']][url],
                  arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/regional-tesouro.json', trecho=trecho)
        if pt:
            fo.update(conta=conta, partes=pt)
        return ficha(id_, T, serie[-1]['valor'], 'R$', frase + serie[-1]['periodo'], fo, serie[-1]['periodo'], serie=serie, lacunas=lac)
    sem = 'Não conta o que a prefeitura pagou a consórcios e registrou em outra conta, como a de serviços.'
    zero = ' Linha ausente = 0, porque as outras modalidades fecham o total de cada grupo' if rep and not rep[-1]['valor'] else ''
    return [
        f('reg_rateio_pago', rep, 'Pago a consórcios públicos como rateio (a cota de cada cidade), das despesas do próprio ano, em ', 'despesa',
          'Anexo I-D, coluna Despesas Pagas, modalidade 71 - Transferências a Consórcios Públicos mediante contrato de rateio (e 72 a 74, quando existem).' + zero, [sem]),
        f('reg_rateio_anteriores', ant, 'Rateio de consórcios públicos de anos anteriores que só foi pago em ', 'restos',
          'Anexo I-F, modalidades 71 a 74, colunas Restos a Pagar Processados Pagos + Restos a Pagar Não Processados Pagos'),
        f('reg_compras_consorcio', comp, 'Gasto direto em operações com consórcios públicos, das despesas do próprio ano, em ', 'despesa',
          'Anexo I-D, coluna Despesas Pagas, modalidades 93 e 94') if any(x['valor'] for x in comp) else None,
        f('reg_convenios_estado', conv['estado'], 'Dinheiro recebido do governo do estado por convênios, em ', 'receita', 'contas 1.7.2.4.00.0.0 + 2.4.2.2.00.0.0, coluna Receitas Brutas Realizadas',
          ['Não inclui a parte da cidade no ICMS e no IPVA nem outros repasses do estado que não são convênio.'], partes.get('estado'), 'convênios correntes + convênios de capital'),
        f('reg_convenios_uniao', conv['uniao'], 'Dinheiro recebido do governo federal por convênios, em ', 'receita', 'contas 1.7.1.7.00.0.0 + 2.4.1.4.00.0.0, coluna Receitas Brutas Realizadas',
          ['Não inclui o Fundo de Participação, o SUS, o Fundeb nem outros repasses federais que não são convênio.'], partes.get('uniao'), 'convênios correntes + convênios de capital'),
    ], ult


# ---------- cadastro de empresas ----------
def natureza(cnpj, cache):
    if cnpj not in cache:
        try:
            r = json.loads(urllib.request.urlopen(urllib.request.Request(CNPJ + cnpj, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
        except urllib.error.HTTPError as e:
            if e.code not in (400, 404):
                raise SystemExit(f'cadastro de CNPJ fora do ar: {CNPJ}{cnpj}\n{e}')
            print(f'  ATENÇÃO: o CNPJ {cnpj} não existe no cadastro; ficou sem natureza jurídica.')
            r = dict(razao_social='CNPJ não encontrado no cadastro', natureza_juridica=None, codigo_natureza_juridica=None)
        cache[cnpj] = dict(nome=r['razao_social'], natureza=r['natureza_juridica'], codigo=r['codigo_natureza_juridica'], url=CNPJ + cnpj)
    return cache[cnpj]


# ---------- IBGE: MUNIC ----------
def munic(c, cache):
    serie, recorte, cnpjs, det = [], {}, set(), {}
    conselhos = {}
    for ano, cam in MUNIC.items():
        p = guardado(T, cam.split('/')[-1], FTP + cam)
        r = {}
        for d in planilha(p, lambda n: n.startswith(('Articula', 'Legisla', 'Meio amb')), ('CodMun', 'COD_MUNICIPIO'), c['ibge']):
            r.update(d)
        perg = {k: v for k, v in r.items() if k.startswith('MART') and v != '-'}
        recorte[ano] = dict(url=FTP + cam, respostas={**perg, **{k: r[k] for k in ('MLEG23', 'MLEG232', 'MLEG25', 'MMAM10', 'MMAM101C', 'MMAM12') if k in r}})
        achou = {str(int(v)).zfill(14) for k, v in perg.items() if re.fullmatch(r'MART\d\d[123]2', k) and v.isdigit() and int(v)}
        cnpjs |= achou
        resp = [r.get(f'MART{i:02d}') for i in range(1, 13)]
        if r.get('MART01A') == 'Não':
            resp = ['Não'] * 12
        if all(x in ('Sim', 'Não') for x in resp):
            serie.append(dict(periodo=str(ano), valor=resp.count('Sim')))
            det[str(ano)] = [a for a, x in zip(AREAS, resp) if x == 'Sim']
        if ano == max(MUNIC):
            conselhos = r
            erradas = [a for i, a in enumerate(AREAS, 1) for v in [r.get(f'MART{i:02d}12', '-')] if v.isdigit() and int(v)
                       and natureza(v.zfill(14), cache)['codigo'] not in (None, *PUBLICO)]
    recorte['cnpjs_informados'] = {k: natureza(k, cache) for k in sorted(cnpjs)}
    gravar(c['cidade'], 'fontes/temas', 'regional-munic.json', recorte)
    ano = max(MUNIC)
    fo = lambda trecho: dict(titulo=f'IBGE, Pesquisa de Informações Básicas Municipais (MUNIC) {ano}', orgao='IBGE', url=FTP + MUNIC[ano],
                             arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/regional-munic.json', trecho=trecho)
    fs = []
    if serie and serie[-1]['periodo'] == str(ano):
        lac = ['É o que a prefeitura respondeu ao IBGE.', 'Em 2019 e em 2025, a pesquisa perguntou sobre as mesmas 12 áreas. Entre as duas edições, não há dado aqui.']
        if erradas:
            lac.append('O CNPJ informado para ' + ' e '.join(erradas) + ' é de um consórcio de empresas, não de um consórcio público.')
        fs.append(ficha('reg_consorcio_areas', T, serie[-1]['valor'], 'áreas', f'Áreas em que a prefeitura disse participar de consórcio público, entre as 12 da pesquisa, em {ano}',
                        fo('aba Articulação interinstitucional, "O município faz parte de consórcio público na área", colunas MART01 a MART12 com "Sim" (MART01A "Não" = nenhuma)'),
                        str(ano), forca=3, serie=serie, lacunas=lac, nota='; '.join(f'{p}: {", ".join(a) or "nenhuma"}' for p, a in det.items())))
    for id_, nome, existe, ativo, n, aba in (('reg_conselho_cidade_reunioes', 'conselho da cidade (política urbana)', 'MLEG23', 'MLEG232', 'MLEG25', 'Legislação e instr planejamento'),
                                             ('reg_conselho_ambiente_reunioes', 'conselho municipal de meio ambiente', 'MMAM10', 'MMAM101C', 'MMAM12', 'Meio ambiente')):
        v = conselhos.get(n, '-')
        if conselhos.get(existe) == 'Sim' and conselhos.get(ativo) == 'Ativo' and v.isdigit():
            fs.append(ficha(id_, T, int(v), 'reuniões', f'Reuniões do {nome} nos 12 meses antes da resposta à pesquisa de {ano}', fo(f'aba {aba}, "Quantidade de reuniões", coluna {n}'),
                            str(ano), forca=3, lacunas=['É o que a prefeitura respondeu ao IBGE. Não diz o que foi decidido.']))
        else:
            print(f'  {nome}: existe = {conselhos.get(existe)}, situação = {conselhos.get(ativo)}; sem ficha de reuniões.')
    return fs, cnpjs


# ---------- TCE-SP ----------
def tce(c, cache, cnpjs):
    nome = re.sub(r'[^a-z]+', '-', unicodedata.normalize('NFD', c['nome'].lower()).encode('ascii', 'ignore').decode()).strip('-')
    serie, recorte, pub = [], {}, {}
    for ano in range(INICIO, datetime.date.today().year):
        u, meses, soma = TCE % (nome, ano), set(), {}
        with zipfile.ZipFile(guardado(T, f'despesas-{nome}-{ano}.zip', u)) as z:
            for r in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), 'latin-1'), delimiter=';'):
                meses.add(int(r['mes_referencia']))
                m = re.search(r'PESSOA JUR.DICA - (\d{14})', r['identificador_despesa'])
                if not m or r['tp_despesa'] != 'Valor Pago':
                    continue
                if m[1] in cnpjs or re.search(r'CONS[OÓ]RCIO', r['ds_despesa'].upper()) or r['ds_elemento'][2:4] in REPASSE + COMPRA:
                    k = (m[1], r['ds_elemento'])
                    soma[k] = soma.get(k, 0) + float(r['vl_despesa'].replace(',', '.'))
        if meses != set(range(1, 13)):
            print(f'  TCE-SP: {ano} não tem os 12 meses; o ano ficou fora.')
            continue
        pub[ano] = [dict(nome=natureza(k[0], cache)['nome'], valor=round(v, 2), url=u, trecho=f'CNPJ {k[0]}, tp_despesa "Valor Pago", ds_elemento "{k[1]}"')
                    for k, v in sorted(soma.items()) if round(v, 2) and natureza(k[0], cache)['codigo'] in PUBLICO]
        serie.append(dict(periodo=str(ano), valor=round(sum(x['valor'] for x in pub[ano]), 2)))
        recorte[ano] = dict(url=u, consorcios_publicos=pub[ano], consorcios_de_empresas_fora_da_conta=sorted({natureza(k[0], cache)['nome'] for k in soma if natureza(k[0], cache)['codigo'] not in PUBLICO}))
    if not serie:
        return []
    recorte['cadastro'] = cache
    gravar(c['cidade'], 'fontes/temas', 'regional-tce.json', recorte)
    ult = int(serie[-1]['periodo'])
    fo = dict(titulo=f'TCE-SP, Portal da Transparência Municipal, despesas de {ult}', orgao='Tribunal de Contas do Estado de São Paulo', url=TCE % (nome, ult),
              arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/regional-tce.json',
              trecho='linhas com tp_despesa "Valor Pago" e CNPJ de natureza jurídica 121-0 ou 122-8 (consórcio público)' + ('' if pub[ult] else '. Nenhuma linha no ano'))
    if pub[ult]:
        fo.update(conta='soma dos pagamentos a cada consórcio público, por conta', partes=pub[ult])
    return [ficha('reg_consorcio_pago', T, serie[-1]['valor'], 'R$', f'Pago a consórcios públicos, em qualquer conta, das despesas do próprio ano, em {ult}', fo, str(ult), serie=serie,
                  lacunas=['Consórcio de empresas (fornecedores) não entra.', 'Pagamento de despesa que sobrou de anos anteriores (restos a pagar) não entra.',
                           'O programa procura pelo nome "consórcio", pela conta de rateio e pelos CNPJs que a prefeitura informou ao IBGE. Um consórcio com outro nome, fora dessas listas, pode escapar.',
                           f'A natureza de cada CNPJ vem de uma cópia aberta do cadastro da Receita Federal ({CNPJ}).'])]


# ---------- IBGE: região metropolitana e REGIC ----------
def regiao(c):
    raiz = ET.parse(zipfile.ZipFile(guardado(T, RM.split('/')[-1], RM)).open('content.xml')).getroot()
    tudo, topo = [], None
    for l in next(t for t in raiz.iter(TB + 'table') if 'Metropol' in t.get(TB + 'name')).iter(TB + 'table-row'):
        d = []
        for cel in l:
            if cel.tag.endswith('table-cell'):
                d += [' '.join(''.join(p.itertext()) for p in cel.iter(TX + 'p')).strip()] * min(int(cel.get(TB + 'number-columns-repeated', '1')), 30)
        if topo is None:
            topo = d
        else:
            tudo.append(dict(zip(topo, d)))
    minha = [x for x in tudo if x.get('COD_MUN') == c['ibge']]
    if not minha:
        print('  a cidade não está em nenhuma região metropolitana na lista do IBGE')
        return [], set()
    r = minha[0]
    cods = sorted({x['COD_MUN'] for x in tudo if x.get('COD_CATMETROPOL') == r['COD_CATMETROPOL']})
    sub = sorted({re.sub(r'\b(D[aeo]s?|E)\b', lambda m: m[0].lower(), x['NOME_MUN'].title()) for x in tudo if x.get('COD_SUBCATMETROPOL') == r['COD_SUBCATMETROPOL']}) if not r['COD_SUBCATMETROPOL'].endswith('00') else []
    u = IBGE + '6579/periodos/-1/variaveis/9324?localidades=N6%5B' + ','.join(cods) + '%5D'
    pop = {s['localidade']['id']: s['serie'] for s in pega(u)[0]['resultados'][0]['series']}
    ano = next(iter(pop[c['ibge']]))
    valores = {k: int(v[ano]) for k, v in pop.items()}
    if set(valores) != set(cods):
        raise SystemExit('A estimativa de população não veio para todas as cidades da região.')
    total, aqui = sum(valores.values()), valores[c['ibge']]
    gravar(c['cidade'], 'fontes/temas', 'regional-regiao.json', dict(lista=RM, linha=r, municipios=cods, mesma_sub_regiao=sub, populacao=dict(url=u, ano=ano, valores=valores)))
    loc = f'cidades/{c["cidade"]}/fontes/temas/regional-regiao.json'
    nome = r['NOME_CATMETROPOL']
    return [
        ficha('reg_rm_municipios', T, len(cods), 'municípios', f'Municípios da {nome}, em 2025', dict(titulo='IBGE, Composição dos recortes metropolitanos, 2025', orgao='IBGE', url=RM, arquivo_local=loc,
              trecho=f'linhas com COD_CATMETROPOL {r["COD_CATMETROPOL"]} ({nome}); norma citada: {r["LEG"]}, de {r["DATA"]}'), '2025',
              nota=(f'{r["NOME_SUBCATMETROPOL"]}: ' + ', '.join(sub)) if sub else None),
        ficha('reg_rm_populacao', T, round(aqui / total * 100, 2), '%', f'Parte dos moradores da {nome} que vive na cidade, pela estimativa de {ano}', dict(titulo='IBGE, Estimativas de População, tabela 6579', orgao='IBGE', url=u, arquivo_local=loc,
              trecho='variável População residente estimada, nos municípios da lista do IBGE', conta='população da cidade ÷ população de todos os municípios da região × 100',
              partes=[dict(nome='moradores da cidade', valor=aqui, url=u, trecho=f'município {c["ibge"]}, {ano}'), dict(nome=f'moradores dos {len(cods)} municípios', valor=total, url=u, trecho=f'soma dos {len(cods)} municípios, {ano}')]), ano),
    ], set(cods)


def viagens(c, cods):
    with zipfile.ZipFile(guardado(T, REGIC.split('/')[-1], REGIC)) as z:
        dentro = next(n for n in z.namelist() if 'Ligacoes_entre' in n)
        ls = planilha(io.BytesIO(z.read(dentro)), lambda n: n.startswith('BD_'), ('MUN_ORIGEM',), c['ibge'])
    if not ls or not cods:
        return []
    gravar(c['cidade'], 'fontes/temas', 'regional-regic.json', dict(url=REGIC, arquivo=dentro, linhas=[{k: l.get(k) for k in ('NOME_DESTINO', 'MUN_DESTINO', 'Q3', 'Q4', 'Q5', 'PERC_LIG')} for l in ls]))
    fs = []
    for id_, campo, oque in (('reg_saude_alta_regiao', 'Q4', 'para saúde de alta complexidade'), ('reg_ensino_regiao', 'Q5', 'para estudar no ensino superior')):
        if abs(sum(float(l.get(campo) or 0) for l in ls) - 100) > 0.5:
            continue
        pt = [dict(nome=l['NOME_DESTINO'], valor=round(float(l[campo]), 2), url=REGIC, trecho=f'coluna {campo}, MUN_DESTINO {l.get("MUN_DESTINO", "sem código")}', na_regiao=l.get('MUN_DESTINO') in cods)
              for l in sorted(ls, key=lambda l: -float(l.get(campo) or 0)) if float(l.get(campo) or 0)]
        v = round(sum(float(l.get(campo) or 0) for l in ls if l.get('MUN_DESTINO') in cods), 2)
        fs.append(ficha(id_, T, v, '%', f'Das viagens de moradores a outras cidades {oque}, parte que foi para a mesma região metropolitana, em 2018',
                        dict(titulo='IBGE, Regiões de Influência das Cidades (REGIC) 2018', orgao='IBGE', url=REGIC, arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/regional-regic.json',
                             trecho=f'arquivo {dentro}, coluna {campo}, linhas com MUN_ORIGEM {c["ibge"]}', conta='soma dos destinos com na_regiao = verdadeiro', partes=pt), '2018', forca=3,
                        lacunas=['É uma estimativa do IBGE, feita por questionário, só sobre quem vai a outra cidade. Não conta quem é atendido na própria cidade.', 'O dado é de 2018, o mais novo da pesquisa.']))
    return fs


def coletar(c):
    cache = {}
    fs, _ = tesouro(c) or ([], None)
    m, cnpjs = munic(c, cache)
    t = tce(c, cache, cnpjs) if c['uf'] == 'SP' else []
    if not t:
        print('  sem o valor pago a cada consórcio: a fonte aberta que temos é só de SP. Fica o rateio, do Tesouro.')
    r, cods = regiao(c)
    return t + fs + m + r + viagens(c, cods), {}
