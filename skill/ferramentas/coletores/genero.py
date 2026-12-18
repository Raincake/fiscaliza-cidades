"""Igualdade de gênero: chefia da casa, trabalho, rendimento e estudo (IBGE, Censo 2022), eleitoras, candidatas e eleitas para a Câmara
(TSE, dados abertos), estruturas e serviços para mulheres (IBGE, MUNIC 2023) e notificações de violência (SINAN, no TabNet do DATASUS).

Do TSE saem só contagens por sexo: nenhum nome, número ou partido é lido para o recorte. Os arquivos grandes ficam em _brutos/genero/.
O salário de homens e mulheres no Cadastro de Empresas do IBGE (tabela 7528) não tem município; por isso o rendimento vem do Censo."""
import collections, csv, html, io, json, os, re, urllib.parse, zipfile
import xml.etree.ElementTree as ET
from .comum import HOJE, RAIZ, baixar, ficha, gravar, guardado, ibge_serie

UFS = None
T = 'genero'
CDN = 'https://cdn.tse.jus.br/estatistica/sead/odsele/'
TSE = 'Tribunal Superior Eleitoral'
ELEICOES = ('2016', '2020', '2024')
VEREADOR = '13'
MULHER, HOMEM = '4', '2'  # CD_GENERO, no leiame.pdf do próprio arquivo
MUNIC = 'https://ftp.ibge.gov.br/Perfil_Municipios/2023/Base_de_Dados/Base_MUNIC_2023.xlsx'
TAB = 'http://tabnet.datasus.gov.br/cgi/'
POUCOS = 5  # assunto sensível: contagem menor que esta não é publicada
N = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
ESTRUTURAS = (('Política para Mulheres', 'MPPM01', 'órgão de políticas para as mulheres'), ('Política para Mulheres', 'MPPM11', 'plano municipal de políticas para as mulheres'),
              ('Política para Mulheres', 'MPPM13', 'conselho municipal de direitos da mulher'))
SERVICOS = (('Segurança Pública', 'MSEG168', 'delegacia especializada no atendimento à mulher'), ('Política para Mulheres', 'MPPM20', 'casa-abrigo ou serviço de acolhimento'),
            ('Política para Mulheres', 'MPPM24a1', 'centro especializado de atendimento à mulher'), ('Política para Mulheres', 'MPPM24a2', 'serviço especializado em violência sexual'),
            ('Política para Mulheres', 'MPPM24a3', 'centro integrado de atendimento'), ('Política para Mulheres', 'MPPM24a4', 'unidade móvel de atendimento'),
            ('Política para Mulheres', 'MPPM24a5', 'casa de acolhimento de curta duração (casa de passagem)'))


def serie(d):
    return [{'periodo': k, 'valor': v} for k, v in sorted(d.items())]


# ---------- IBGE ----------
def do_ibge(ibge):
    orgao, F = 'IBGE', []

    def um(tab, var, cls):
        u, s = ibge_serie(tab, var, ibge, classificacao=cls)
        return u, (s[-1]['valor'] if s else None)

    # chefia da casa: 2010 (tabela 3222) e 2022 (tabela 9880)
    u22, m22 = um(9880, 800, '11561[100681]|125[2932]|68[9902]|12237[104570]|11562[72593]')
    ut, t22 = um(9880, 800, '11561[100679]|125[2932]|68[9902]|12237[104570]|11562[72593]')
    u10, m10 = um(3222, 96, '11561[100681]|317[0]|1[0]|386[0]|68[0]')
    uh, h10 = um(3222, 96, '11561[100680]|317[0]|1[0]|386[0]|68[0]')
    if m22 and t22:
        s = {'2022': round(100 * m22 / t22, 2)}
        partes = [dict(nome='Domicílios com mulher responsável, 2022', valor=m22, api=u22, trecho='Domicílios particulares · Sexo da pessoa responsável: Mulheres'),
                  dict(nome='Todos os domicílios particulares ocupados, 2022', valor=t22, api=ut, trecho='Domicílios particulares · Sexo da pessoa responsável: Total')]
        if m10 and h10:
            s['2010'] = round(100 * m10 / (m10 + h10), 2)
            partes += [dict(nome='Domicílios com mulher responsável, 2010', valor=m10, api=u10, trecho='Domicílios particulares permanentes · Sexo da pessoa responsável: Mulheres'),
                       dict(nome='Domicílios com homem responsável, 2010', valor=h10, api=uh, trecho='Domicílios particulares permanentes · Sexo da pessoa responsável: Homens')]
        F.append(ficha('gen_chefia', T, s['2022'], '%', 'Casas em que a pessoa responsável é uma mulher: domicílios com mulher responsável divididos por todos os domicílios com moradores',
                       dict(titulo='Censos Demográficos, tabelas 9880 (2022) e 3222 (2010)', orgao=orgao, url=u22, trecho='Domicílios particulares · Sexo da pessoa responsável: Mulheres ÷ Total',
                            conta='2022: domicílios com mulher responsável ÷ total × 100. 2010: mulheres ÷ (mulheres + homens) × 100, porque a fonte não traz o total', partes=partes),
                       '2022', serie=serie(s), nota='Responsável é a pessoa que os moradores indicaram ao recenseador. Não quer dizer que ela more sozinha nem que seja a única renda. Em 2010 a conta não inclui moradias improvisadas.'))
    ua, a = um(9882, 800, '1887[72607]|11561[100681]')
    ub, b = um(9882, 800, '1887[72607]|11561[100679]')
    if a and b:
        F.append(ficha('gen_sem_conjuge_filhos', T, a, 'casas', 'Casas em que a responsável é uma mulher que vive sem cônjuge e com filhos ou enteados',
                       dict(titulo='Censo 2022, tabela 9882', orgao=orgao, url=ua, api=ua, trecho='Domicílio com responsável sem cônjuge com filho(s) e/ou enteado(s) · Mulheres',
                            partes=[dict(nome='O mesmo tipo de casa, com homem ou mulher responsável', valor=b, api=ub, trecho='Domicílio com responsável sem cônjuge com filho(s) e/ou enteado(s) · Total')]),
                       '2022', nota='Conta filhos de qualquer idade, inclusive adultos.'))

    # rendimento do trabalho (tabela 10281)
    rend = lambda sexo, nivel: um(10281, 13536, f'2[{sexo}]|86[95251]|1568[{nivel}]|526[15349]')
    linha = 'Valor do rendimento nominal médio mensal de todos os trabalhos'
    tit = 'Censo 2022, tabela 10281'
    uf, f = rend(5, 120704)
    if f:
        F.append(ficha('gen_renda_mulheres', T, f, 'R$/mês', 'Rendimento médio por mês, somados todos os trabalhos, das mulheres de 14 anos ou mais com trabalho pago',
                       dict(titulo=tit, orgao=orgao, url=uf, api=uf, trecho=f'{linha} · Mulheres'), '2022', nota='Valor de 2022, antes dos descontos. Vale para quem mora na cidade, mesmo que trabalhe em outra, com ou sem carteira.'))
    aviso = 'A conta compara médias. Não separa por função, horas de trabalho, setor ou tempo de experiência, e não diz o motivo da diferença.'
    for id_, nivel, quem, trecho in (('gen_razao_renda', 120704, '', 'Nível de instrução: Total'), ('gen_razao_renda_superior', 99713, ', só entre quem tem ensino superior completo', 'Nível de instrução: Superior completo')):
        uf, f = rend(5, nivel)
        uh, h = rend(4, nivel)
        if f and h:
            F.append(ficha(id_, T, round(100 * f / h, 2), '%', f'Rendimento médio do trabalho das mulheres dividido pelo dos homens{quem}. 100% seria igual',
                           dict(titulo=tit, orgao=orgao, url=uf, trecho=f'{linha} · Mulheres ÷ Homens · {trecho}', conta=f'{f:.2f} ÷ {h:.2f} × 100',
                                partes=[dict(nome='Rendimento médio das mulheres', valor=f, api=uf, trecho=f'{linha} · Mulheres · {trecho}'), dict(nome='Rendimento médio dos homens', valor=h, api=uh, trecho=f'{linha} · Homens · {trecho}')]),
                           '2022', nota=aviso))

    # trabalho (tabela 10268) e estudo (tabela 10061)
    for sexo, quem, cod in (('mulheres', 'Mulheres', 5), ('homens', 'Homens', 4)):
        u, v = um(10268, 675, f'2[{cod}]|86[95251]|58[82072]')
        F.append(ficha(f'gen_ocupacao_{sexo}', T, v, '%', f'{quem} de 14 anos ou mais que estavam trabalhando na semana de referência do Censo', dict(titulo='Censo 2022, tabela 10268', orgao=orgao, url=u, api=u, trecho=f'Nível de ocupação, na semana de referência · {quem} · 14 anos ou mais'),
                       '2022', nota='Conta trabalho pago, com ou sem carteira, e ajuda sem pagamento no trabalho de parente. Cuidar da própria casa e de filhos não entra. Quem não trabalhava não é, por isso, desempregado: inclui estudantes e aposentados.'))
    for sexo, quem, cod in (('mulheres', 'Mulheres', 5), ('homens', 'Homens', 4)):
        ua, a = um(10061, 2667, f'1568[99713]|58[108866]|2[{cod}]|86[95251]')
        ub, b = um(10061, 2667, f'1568[120704]|58[108866]|2[{cod}]|86[95251]')
        if a and b:
            F.append(ficha(f'gen_superior_{sexo}', T, round(100 * a / b, 2), '%', f'{quem} de 25 anos ou mais com ensino superior completo, divididos por todos os de mesmo sexo e idade' if cod == 4 else f'{quem} de 25 anos ou mais com ensino superior completo, divididas por todas as de mesmo sexo e idade',
                           dict(titulo='Censo 2022, tabela 10061', orgao=orgao, url=ua, trecho=f'{quem} · 25 anos ou mais · Superior completo ÷ Total', conta=f'{a} ÷ {b} × 100',
                                partes=[dict(nome=f'{quem} de 25 anos ou mais com superior completo', valor=a, api=ua, trecho=f'Superior completo · 25 anos ou mais · {quem}'), dict(nome=f'{quem} de 25 anos ou mais', valor=b, api=ub, trecho=f'Total · 25 anos ou mais · {quem}')]), '2022'))
    return F


# ---------- TSE ----------
def linhas(p, nome):
    with zipfile.ZipFile(p) as z, z.open(nome) as a:
        yield from csv.DictReader(io.TextIOWrapper(a, encoding='latin1'), delimiter=';')


def codigo_tse(ibge):
    p = guardado(T, 'municipio_tse_ibge.zip', CDN + 'municipio_tse_ibge/municipio_tse_ibge.zip')
    return next((x['CD_MUNICIPIO_TSE'].zfill(5) for x in linhas(p, 'municipio_tse_ibge.csv') if x['CD_MUNICIPIO_IBGE'] == ibge), None)


def resumo(nome, conta):
    """Contagem do estado inteiro, guardada em _brutos para as próximas cidades."""
    p = os.path.join(RAIZ, '_brutos', T, nome)
    if not os.path.exists(p):
        d = conta()
        with open(p, 'w', encoding='utf8') as a:
            json.dump(d, a, sort_keys=True)
    with open(p, encoding='utf8') as a:
        return json.load(a)


def eleitorado(ano, uf):
    p = guardado(T, f'perfil_eleitorado_{ano}.zip', CDN + f'perfil_eleitorado/perfil_eleitorado_{ano}.zip')

    def conta():
        with zipfile.ZipFile(p) as z:
            nome = next(n for n in (f'perfil_eleitorado_{ano}_{uf}.csv', f'perfil_eleitorado_{ano}.csv') if n in z.namelist())
        d, col = collections.defaultdict(lambda: collections.defaultdict(int)), None
        for x in linhas(p, nome):
            if x['SG_UF'] == uf:
                col = col or next(c for c in ('QT_ELEITORES', 'QT_ELEITORES_PERFIL') if c in x)
                d[x['CD_MUNICIPIO'].zfill(5)][x['DS_GENERO'].strip()] += int(x[col])
        return d
    return resumo(f'eleitorado-{ano}-{uf}.json', conta)


def candidaturas(ano, uf):
    p = guardado(T, f'consulta_cand_{ano}.zip', CDN + f'consulta_cand/consulta_cand_{ano}.zip')

    def conta():
        d, vistos = collections.defaultdict(lambda: collections.defaultdict(int)), set()
        for x in linhas(p, f'consulta_cand_{ano}_{uf}.csv'):
            if x['CD_CARGO'] != VEREADOR or 'ORDIN' not in x['NM_TIPO_ELEICAO'].upper():
                continue
            chave = x['CD_ELEICAO'], x['SQ_CANDIDATO']
            if chave in vistos:
                raise SystemExit(f'TSE {ano}: candidatura repetida no arquivo')
            vistos.add(chave)
            r = x['DS_SIT_TOT_TURNO'].strip('#')
            r = 'eleito' if r.startswith('ELEITO') else 'sem resultado' if r in ('NULO', 'NE', '') else 'não eleito ou suplente'
            d[x['SG_UE'].zfill(5)][f'{x["CD_GENERO"]} {r}'] += 1
        return d
    return resumo(f'candidaturas-vereador-{ano}-{uf}.json', conta)


def do_tse(c):
    cod, uf = codigo_tse(c['ibge']), c['uf']
    if not cod:
        print('  TSE: município fora da tabela de códigos. Sem fichas de eleição.')
        return [], {}
    local, E, C = f'cidades/{c["cidade"]}/fontes/temas/genero-resumo.json', {}, {}
    for a in ELEICOES:
        e, k = eleitorado(a, uf).get(cod), candidaturas(a, uf).get(cod)
        if e:
            E[a] = {'mulheres': e.get('FEMININO', 0), 'homens': e.get('MASCULINO', 0), 'não informado': e.get('NÃO INFORMADO', 0)}
            E[a]['total'] = sum(e.values())
        if k:
            n = lambda g, *r: sum(k.get(f'{g} {x}', 0) for x in r)
            C[a] = {s: {'disputaram': n(g, 'eleito', 'não eleito ou suplente'), 'eleitos': n(g, 'eleito'), 'sem_resultado': n(g, 'sem resultado')} for s, g in (('mulheres', MULHER), ('homens', HOMEM))}
            if sum(k.values()) != sum(v['disputaram'] + v['sem_resultado'] for v in C[a].values()):
                raise SystemExit(f'TSE {a}: há candidatura com outro código de gênero; confira antes de contar')
    F = []
    if E:
        u = max(E)
        url = CDN + f'perfil_eleitorado/perfil_eleitorado_{u}.zip'
        x = E[u]
        F.append(ficha('gen_eleitoras', T, round(100 * x['mulheres'] / x['total'], 2), '%', 'Mulheres entre as pessoas aptas a votar na eleição municipal: eleitoras divididas por todo o eleitorado',
                       dict(titulo=f'Perfil do eleitorado {u}, dados abertos', orgao=TSE, url=url, pagina=f'https://dadosabertos.tse.jus.br/dataset/eleitorado-{u}', arquivo_local=local, trecho=f'CD_MUNICIPIO {cod} · DS_GENERO: FEMININO · soma de QT_ELEITORES',
                            conta=f'{x["mulheres"]} ÷ {x["total"]} × 100', partes=[dict(nome='Eleitoras', valor=x['mulheres'], url=url, trecho='DS_GENERO: FEMININO'), dict(nome='Todo o eleitorado', valor=x['total'], url=url, trecho='soma de QT_ELEITORES, todos os gêneros')]),
                       u, serie=serie({a: round(100 * v['mulheres'] / v['total'], 2) for a, v in E.items()}), nota='Conta o título de eleitor registrado na cidade, não quem foi votar.'))
    if C:
        u = max(C)
        url, m, h = CDN + f'consulta_cand/consulta_cand_{u}.zip', C[u]['mulheres'], C[u]['homens']
        fo = lambda trecho, **k: dict(titulo=f'Candidatos {u}, dados abertos', orgao=TSE, url=url, pagina=f'https://dadosabertos.tse.jus.br/dataset/candidatos-{u}', arquivo_local=local, trecho=f'SG_UE {cod} · CD_CARGO 13 (vereador) · {trecho}', **k)
        parte = lambda nome, v, t: dict(nome=nome, valor=v, url=url, trecho=t)
        tot = lambda v, k: v['mulheres'][k] + v['homens'][k]
        F.append(ficha('gen_candidatas', T, round(100 * m['disputaram'] / tot(C[u], 'disputaram'), 2), '%', 'Mulheres entre as candidaturas a vereador que chegaram ao resultado da votação: candidatas divididas por todas as candidaturas',
                       fo('DS_GENERO: FEMININO, com DS_SIT_TOT_TURNO preenchido', conta=f'{m["disputaram"]} ÷ {tot(C[u], "disputaram")} × 100', partes=[parte('Candidatas', m['disputaram'], 'DS_GENERO: FEMININO · DS_SIT_TOT_TURNO diferente de #NULO'), parte('Candidatos homens', h['disputaram'], 'DS_GENERO: MASCULINO · DS_SIT_TOT_TURNO diferente de #NULO')]),
                       u, serie=serie({a: round(100 * v['mulheres']['disputaram'] / tot(v, 'disputaram'), 2) for a, v in C.items()}), nota='Ficam fora os pedidos de registro sem resultado de votação, como renúncias e parte dos indeferidos.'))
        F.append(ficha('gen_vereadoras', T, m['eleitos'], 'vereadoras', f'Mulheres eleitas para a Câmara Municipal, que teve {tot(C[u], "eleitos")} cadeiras em disputa em {u}',
                       fo('DS_GENERO: FEMININO · DS_SIT_TOT_TURNO: ELEITO POR QP ou ELEITO POR MÉDIA', partes=[parte(f'{n} em {a}', v, f'arquivo consulta_cand_{a}.zip · DS_SIT_TOT_TURNO começa com ELEITO') | {'url': CDN + f'consulta_cand/consulta_cand_{a}.zip'} for a in sorted(C, reverse=True) for n, v in (('Eleitas', C[a]['mulheres']['eleitos']), ('Eleitos homens', C[a]['homens']['eleitos']))]),
                       u, serie=serie({a: v['mulheres']['eleitos'] for a, v in C.items()}), nota='É o resultado da eleição. Licenças, cassações e posse de suplentes podem ter mudado quem ocupa a cadeira depois.'))
    return F, {'codigo_tse': cod, 'eleitorado': E, 'vereador': C}


# ---------- MUNIC ----------
def munic(ibge, abas):
    """{coluna: resposta} da cidade, nas abas pedidas."""
    r = {}
    with zipfile.ZipFile(guardado(T, 'munic-2023.xlsx', MUNIC)) as z:
        txt = [''.join(t.text or '' for t in s.iter(N + 't')) for s in ET.parse(z.open('xl/sharedStrings.xml')).getroot()]
        rid = {s.get('name'): s.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id') for s in ET.parse(z.open('xl/workbook.xml')).getroot().iter(N + 'sheet')}
        alvos = {x.get('Id'): x.get('Target') for x in ET.parse(z.open('xl/_rels/workbook.xml.rels')).getroot()}
        for aba in abas:
            topo, alvo = None, alvos[rid[aba]]
            for _, e in ET.iterparse(z.open(alvo.lstrip('/') if alvo.startswith('/') else 'xl/' + alvo)):
                if e.tag != N + 'row':
                    continue
                d = {}
                for x in e.iter(N + 'c'):
                    v = x.find(N + 'v')
                    if v is not None:
                        d[re.match('[A-Z]+', x.get('r'))[0]] = txt[int(v.text)] if x.get('t') == 's' else v.text
                e.clear()
                if topo is None:
                    topo = d
                elif d.get('A') == ibge:
                    r.update({topo[k]: v.strip() for k, v in d.items() if k in topo})
                    break
    return r


def do_munic(c):
    m = munic(c['ibge'], sorted({a for a, _, _ in ESTRUTURAS + SERVICOS}))
    local, F, guarda = f'cidades/{c["cidade"]}/fontes/temas/genero-resumo.json', [], {}
    for id_, lista, unidade, texto, extra in (
            ('gen_estruturas', ESTRUTURAS, 'de 3 estruturas', 'Quantas destas 3 estruturas a cidade tinha: órgão de políticas para as mulheres, plano municipal e conselho de direitos da mulher', ''),
            ('gen_servicos', SERVICOS, 'de 7 tipos de serviço', 'Quantos dos 7 tipos de serviço para mulheres em situação de violência, perguntados pelo IBGE, existiam na cidade', ' A delegacia é do governo do estado; os outros podem ser da prefeitura, do estado ou de parceiros.')):
        resp = {col: m.get(col) for _, col, _ in lista}
        guarda.update(resp)
        if set(resp.values()) - {'Sim', 'Não'}:
            print(f'  MUNIC 2023: sem resposta completa em {id_}: {resp}')
            continue
        diz = lambda r: ', '.join(n for _, col, n in lista if resp[col] == r) or 'nenhum item'
        F.append(ficha(id_, T, sum(v == 'Sim' for v in resp.values()), unidade, texto,
                       dict(titulo='Pesquisa de Informações Básicas Municipais, MUNIC 2023', orgao='IBGE, com respostas da prefeitura', url=MUNIC, arquivo_local=local, trecho=f'linha CodMun {c["ibge"]}, colunas ' + ', '.join(resp),
                            conta='número de respostas "Sim"', partes=[dict(nome=n[0].upper() + n[1:], valor=int(resp[col] == 'Sim'), url=MUNIC, trecho=f'aba {aba}, coluna {col}: {resp[col]}') for aba, col, n in lista]),
                       '2023', forca=3, nota=f'A prefeitura respondeu "Sim" para: {diz("Sim")}. Respondeu "Não" para: {diz("Não")}.{extra} A pesquisa não mede o tamanho nem a qualidade do atendimento.'))
    return F, guarda


# ---------- SINAN ----------
def do_sinan(c):
    d = f'sinannet/cnv/viole{c["uf"].lower()}.def'
    b = baixar(TAB + 'deftohtm.exe?' + d).decode('latin1')
    campos = {m[1]: [(v, html.unescape(t).strip()) for v, t in re.findall(r'(?i)<option[^>]*value="?([^">]*)"?[^>]*>\s*([^<\n]*)', m[2])] for m in re.finditer(r'(?is)<select[^>]*name="?([^" >]+)"?[^>]*>(.*?)</select>', b)}
    notas = re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', b)))
    provisorio = {a for x in re.findall(r'Dados de ([\d e,]+?) atualizados em [^.]*?sujeitos à revisão', notas) for a in re.findall(r'\d{4}', x)}
    if 'Arquivos' not in campos or not provisorio:
        raise SystemExit(f'SINAN: o formulário ou a nota sobre dados sujeitos à revisão mudou em {d}')
    quer = {'SMunicípio_de_residência': lambda t: t.startswith(c['ibge'][:6]), 'SSexo': lambda t: t == 'Feminino', 'SLesão_Autoprov': lambda t: t == 'Não'}
    pares = [('Linha', 'Ano_da_Notific'), ('Coluna', 'Local_ocorrência'), ('Incremento', 'Freqüência')] + [('Arquivos', v) for v, _ in campos['Arquivos']]
    for campo, op in campos.items():
        if campo.startswith('S'):
            v = [x for x, t in op if quer[campo](t)] if campo in quer else ['TODAS_AS_CATEGORIAS__']
            if len(v) != 1:
                raise SystemExit(f'SINAN: opção não encontrada em {campo}')
            pares.append((campo, v[0]))
    if set(quer) - set(campos):
        raise SystemExit(f'SINAN: faltam campos em {d}')
    pares += [('formato', 'prn'), ('mostre', 'Mostra')]
    r = html.unescape(re.sub('<[^>]+>', '', baixar(TAB + 'tabcgi.exe?' + d, dados='&'.join(urllib.parse.quote(k, encoding='latin1') + '=' + urllib.parse.quote(v, encoding='latin1') for k, v in pares).encode()).decode('latin1')))
    if f': {c["ibge"][:6]} ' not in r or 'Sexo: Feminino' not in r or not re.search(r'Lesão Autoprov: Não', r):
        raise SystemExit('SINAN: a resposta não confirmou a cidade e os filtros')
    ls = [[x.strip().strip('"') for x in l.strip().split(';')] for l in r.split('\n') if l.startswith('"')]
    num = lambda x: 0 if x == '-' else int(x.replace('.', ''))  # "-" é zero, diz a legenda
    t = {l[0]: dict(zip(ls[0][1:], map(num, l[1:]))) for l in ls[1:] if l[0].isdigit() and l[0] not in provisorio}
    tot = {a: v['Total'] for a, v in t.items() if v['Total'] >= POUCOS}
    casa = {a: v['Residência'] for a, v in t.items() if v['Residência'] >= POUCOS and v['Total'] - v['Residência'] >= POUCOS}
    poucos = sorted(set(t) - set(tot))
    if poucos:
        print(f'  SINAN: menos de {POUCOS} notificações em {", ".join(poucos)}. Esses anos ficam fora da série: diga nas lacunas.')
    guarda = {'formulario': d, 'filtros': 'Sexo: Feminino · Lesão Autoprov: Não · por município de residência', 'anos_sujeitos_a_revisao': sorted(provisorio), f'anos_com_menos_de_{POUCOS}': poucos, 'notificacoes': tot, 'na_residencia': casa}
    if not tot:
        return [], guarda
    fo = lambda trecho, **k: dict(titulo='SINAN, Violência interpessoal/autoprovocada · TabNet', orgao='Ministério da Saúde', url=TAB + 'deftohtm.exe?' + d, arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/genero-resumo.json',
                                  trecho='Linha: Ano da Notific · Sexo: Feminino · Lesão Autoprov: Não · Município de residência: a cidade · ' + trecho, **k)
    u = max(tot)
    nota = f'Conta fichas preenchidas por serviços, como hospitais e postos de saúde, para moradoras de qualquer idade. Não é o total de casos: só entra o que foi notificado. O número pode subir porque mais serviços passaram a notificar. Ficam fora as lesões provocadas pela própria pessoa e as fichas sem essa resposta. Ano com menos de {POUCOS} não é mostrado.'
    F = [ficha('gen_violencia', T, tot[u], 'notificações', 'Notificações de violência contra mulheres e meninas da cidade, cometida por outra pessoa, feitas pelos serviços de saúde e de atendimento', fo('coluna Total'), u, serie=serie(tot), nota=nota)]
    if u in casa:
        F.append(ficha('gen_violencia_em_casa', T, round(100 * casa[u] / tot[u], 2), '%', 'Parte dessas notificações em que a violência aconteceu dentro de uma residência: as com local "Residência" divididas por todas',
                       fo('Coluna: Local ocorrência · Residência ÷ Total', conta=f'{casa[u]} ÷ {tot[u]} × 100', partes=[dict(nome='Notificações com local "Residência"', valor=casa[u], url=TAB + 'deftohtm.exe?' + d, trecho='coluna Residência'), dict(nome='Todas as notificações', valor=tot[u], url=TAB + 'deftohtm.exe?' + d, trecho='coluna Total')]),
                       u, serie=serie({a: round(100 * v / tot[a], 2) for a, v in casa.items()}), nota='O total inclui fichas com local ignorado ou em branco. ' + nota))
    return F, guarda


def coletar(c):
    F = do_ibge(c['ibge'])
    bruto = {}
    for nome, f in (('tse', do_tse), ('munic_2023', do_munic), ('sinan', do_sinan)):
        fs, bruto[nome] = f(c)
        F += fs
    gravar(c['cidade'], 'fontes/temas', 'genero-resumo.json', dict(ibge=c['ibge'], consultado_em=HOJE, **bruto))
    return F, {}
