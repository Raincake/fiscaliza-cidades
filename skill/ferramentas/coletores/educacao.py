"""Educação: matrículas, creche e tempo integral (Censo Escolar), IDEB, alfabetização no 2º ano, atraso e abandono (INEP), gasto (Tesouro e SIOPE) e frequência por idade (Censo 2022).

As planilhas do INEP trazem todos os municípios. Cada uma é baixada uma vez para _brutos/educacao/ (cerca de 1,5 GB no total, por causa das sinopses) e
resumida em _brutos/educacao/resumo/, para as próximas cidades não relerem o arquivo grande. Para reler, apague a pasta resumo.
A coluna é achada pelo texto do cabeçalho, não pela letra: o INEP mudou a posição das colunas em 2025.
"--" e "-" nas planilhas do INEP querem dizer que não há turma ou resultado; ficam fora da série, nunca viram zero."""
import datetime, io, json, os, re, shutil, ssl, subprocess, time, urllib.error, urllib.request, zipfile
import xml.etree.ElementTree as ET
from .comum import HOJE, RAIZ, TES, ficha, gravar, ibge_serie, num, pega, q

UFS = None
T = 'educacao'
DOWN = 'https://download.inep.gov.br/'
PAGINA = 'https://www.gov.br/inep/pt-br/'
DADOS = PAGINA + 'acesso-a-informacao/dados-abertos/'
SIN = DOWN + 'dados_abertos/sinopses_estatisticas/'
IND = DOWN + 'informacoes_estatisticas/indicadores_educacionais/'
# Edição nova do INEP: acrescente o ano aqui, com o endereço que está na página oficial.
SINOPSES = {
    '2019': DOWN + 'informacoes_estatisticas/sinopses_estatisticas/sinopses_educacao_basica/sinopse_estatistica_educacao_basica_2019.zip',
    '2020': SIN + 'sinopses_estatisticas_censo_escolar_2020.zip',
    '2021': SIN + 'sinopses_estatisticas_censo_escolar_2021.zip',
    '2022': SIN + 'sinopses_estatisticas_censo_escolar_2022.zip',
    '2023': SIN + 'sinopse_estatistica_censo_escolar_2023.zip',
    '2024': SIN + 'sinopse_estatistica_censo_escolar_2024.zip',
    '2025': SIN + 'sinopse_estatistica_censo_escolar_2025.zip',
}
ANOS = [str(a) for a in range(2019, 2026)]
IDEB = '2025'
ALFA = ('2025', DOWN + 'avaliacao_da_alfabetizacao/resultados/resultados_e_metas_municipios_2025_3.xlsx')
SIOPE = 'https://www.fnde.gov.br/olinda-ide/servico/DADOS_ABERTOS_SIOPE/versao/v1/odata/Indicadores_Siope(Ano_Consulta=@Ano_Consulta,Num_Peri=@Num_Peri,Sig_UF=@Sig_UF)'
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
RID = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'


# ---------- baixar ----------
def arquivo(u):
    """Baixa uma vez. O servidor do INEP não envia o certificado intermediário, e o Python recusa a conexão.
    A conferência do certificado continua ligada: nesse caso quem baixa é o curl do sistema, que também confere. Se ele recusar, o programa para."""
    nome = os.path.basename(u)
    p = os.path.join(RAIZ, '_brutos', T, nome)
    if os.path.exists(p):
        return p
    os.makedirs(os.path.dirname(p), exist_ok=True)
    print(f'  baixando {nome} (só na primeira cidade)…', flush=True)
    ajuda = f'Abra {u} no navegador e salve o arquivo em {p}'
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=300) as r, open(p + '.parte', 'wb') as a:
            shutil.copyfileobj(r, a)
    except urllib.error.URLError as e:
        if not isinstance(getattr(e, 'reason', None), ssl.SSLCertVerificationError):
            raise SystemExit(f'O INEP não entregou {nome}: {e}\n{ajuda}')
        if not shutil.which('curl') or subprocess.run(['curl', '-fsSL', '--retry', '3', '-o', p + '.parte', u]).returncode:
            raise SystemExit(f'O certificado do INEP não pôde ser conferido.\n{ajuda}')
    if not zipfile.is_zipfile(p + '.parte'):
        os.remove(p + '.parte')
        raise SystemExit(f'O INEP devolveu outra coisa no lugar de {nome}.\n{ajuda}')
    os.replace(p + '.parte', p)
    return p


# ---------- planilhas ----------
def abrir(p):
    z = zipfile.ZipFile(p)
    if 'xl/workbook.xml' not in z.namelist():
        z = zipfile.ZipFile(io.BytesIO(z.read(next(n for n in z.namelist() if n.lower().endswith('.xlsx')))))
    textos = []
    for _, e in ET.iterparse(z.open('xl/sharedStrings.xml')):
        if e.tag == NS + 'si':
            textos.append(''.join(t.text or '' for t in e.iter(NS + 't')))
            e.clear()
    rel = {r.get('Id'): r.get('Target').lstrip('/') for r in ET.parse(z.open('xl/_rels/workbook.xml.rels')).getroot()}
    abas = [(s.get('name').strip(), rel[s.get(RID)]) for s in ET.parse(z.open('xl/workbook.xml')).iter(NS + 'sheet')]
    return z, textos, [(n, a if a.startswith('xl/') else 'xl/' + a) for n, a in abas]


def linhas(z, textos, alvo):
    for _, e in ET.iterparse(z.open(alvo)):
        if e.tag != NS + 'row':
            continue
        d = {}
        for c in e.iter(NS + 'c'):
            v, i = c.find(NS + 'v'), c.find(NS + 'is')
            x = textos[int(v.text)] if c.get('t') == 's' and v is not None else v.text if v is not None else ''.join(t.text or '' for t in i.iter(NS + 't')) if i is not None else ''
            if x and x.strip():
                d[re.match('[A-Z]+', c.get('r'))[0]] = x.strip()
        yield d
        e.clear()


def indice(col):
    n = 0
    for ch in col:
        n = n * 26 + ord(ch) - 64
    return n


def caminhos(cab):
    """{coluna: (textos do cabeçalho, de cima para baixo)}, respeitando as células juntadas. Números de nota no fim do texto saem."""
    cols = sorted({c for d in cab for c in d}, key=indice)
    r = {c: () for c in cols}
    for d in cab:
        pai, texto, novo = None, None, {}
        for c in cols:
            if r[c] != pai:
                pai, texto = r[c], None
            if c in d:
                texto = re.sub(r'\s*\d+(-\d+)?$', '', re.sub(r'\s+', ' ', d[c])).strip()
            novo[c] = r[c] + ((texto,) if texto else ())
        r = novo
    return r


def ler(z, textos, alvo):
    """(caminhos das colunas, linhas de dados). O cabeçalho começa na linha que tem "Código do Município"."""
    cab, dados, dentro = [], [], False
    for d in linhas(z, textos, alvo):
        v = list(d.values())
        if any(x.isdigit() and len(x) == 7 for x in v[:5]):
            dados.append(d)
        elif dados:
            continue
        elif any(x.lower() == 'código do município' for x in v):
            dentro = True
            cab.append(d)
        elif dentro and d and v[0] != 'Brasil' and not any('CO_MUNICIPIO' in x or x == 'Brasil' for x in v):
            cab.append(d)
    return caminhos(cab), dados


def codigo(d):
    return next(x for x in list(d.values())[:5] if x.isdigit() and len(x) == 7)


def escolher(cam, quantas, fim, *tem):
    curto = lambda p: [re.sub(r' (de )?8 e 9 anos$', '', x) for x in p]  # o nome mudou entre as edições
    c = [k for k, p in cam.items() if p and p[-1] == fim and all(t in curto(p) for t in tem)]
    if len(c) != quantas:
        raise SystemExit(f'O cabeçalho do INEP mudou: {len(c)} colunas com {tem} e {fim}; eram para ser {quantas}')
    return c


def primeira(cam, grupo):
    """A primeira coluna de um grupo do cabeçalho; precisa ser a do total."""
    c = min((k for k, p in cam.items() if any(x.startswith(grupo) for x in p)), key=indice)
    if cam[c][-1] != 'Total':
        raise SystemExit(f'O cabeçalho do INEP mudou: a primeira coluna de {grupo} é {cam[c]}')
    return c


def resumo(nome, fazer):
    """Guarda em _brutos/educacao/resumo/ o que interessa de uma planilha, para todos os municípios."""
    p = os.path.join(RAIZ, '_brutos', T, 'resumo', nome + '.json')
    if not os.path.exists(p):
        print(f'  lendo {nome}…', flush=True)
        r = fazer()
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'w', encoding='utf8') as a:
            json.dump(r, a, ensure_ascii=False)
    return json.load(open(p, encoding='utf8'))


def rotulo(cam, cols):
    return ' + '.join(f'{" · ".join(cam[c][1:])} (coluna {c})' for c in cols)


def sinopse(ano):
    """{'onde': {campo: tabela e colunas}, 'dados': {código: {campo: número}}}"""
    z, textos, abas = abrir(arquivo(SINOPSES[ano]))
    inteiro = lambda d, cols: sum(int(float(d[c])) for c in cols) if all(c in d for c in cols) else None
    titulos = {
        'basica': r'Matrículas da Educação Básica, por Localização',
        'infantil': r'Matrículas da Educação Infantil( Regular)?, por Etapa de Ensino',
        'iniciais': r'Matrículas nos Anos Iniciais do Ensino Fundamental Regular em Tempo Integral',
        'finais': r'Matrículas nos Anos Finais do Ensino Fundamental Regular em Tempo Integral',
    }
    onde, dados = {}, {}
    for nome, alvo in abas:
        if not re.search(r'(^|\s)1\.\d+$', nome):
            continue
        topo = []
        for i, d in enumerate(linhas(z, textos, alvo)):
            topo += d.values()
            if i == 4:
                break
        titulo = next((x for x in topo if re.match(r'1\.\d+\s*–', x)), '')
        chave = next((k for k, t in titulos.items() if re.search(t, titulo)), None)
        if not chave:
            continue
        cam, ls = ler(z, textos, alvo)
        um = lambda n, fim, *tem: escolher(cam, n, fim, *tem)
        if chave == 'basica':
            campos = {'municipal': um(1, 'Municipal', 'Urbana') + um(1, 'Municipal', 'Rural'), 'todas': [primeira(cam, 'Número de Matrículas')]}
        elif chave == 'infantil':
            campos = {'creche_municipal': um(1, 'Municipal', 'Creche'), 'creche_todas': [primeira(cam, 'Creche')], 'pre_municipal': um(1, 'Municipal', 'Pré-Escola')}
        else:
            campos = {chave + '_integral': um(1, 'Municipal', 'Tempo Integral'), chave + '_parcial': um(1, 'Municipal', 'Tempo Parcial')}
        tab = titulo.split()[0]
        for k, cols in campos.items():
            onde[k] = f'Tabela {tab}, {rotulo(cam, cols)}'
        for d in ls:
            dados.setdefault(codigo(d), {}).update({k: inteiro(d, cols) for k, cols in campos.items()})
    if len(onde) != 9:
        raise SystemExit(f'Faltam tabelas na sinopse de {ano}: {sorted(onde)}')
    return {'onde': onde, 'dados': dados}


def indicador(u, campos):
    """Planilhas de indicadores: uma linha por município, localização e rede. Fica a linha com localização "Total"."""
    z, textos, abas = abrir(arquivo(u))
    cam, ls = ler(z, textos, abas[0][1])
    loc, dep = escolher(cam, 1, 'Localização')[0], escolher(cam, 1, 'Dependência Administrativa')[0]
    cols = {k: escolher(cam, 1, fim, *tem)[0] for k, (rede, fim, *tem) in campos.items()}
    dados = {}
    for d in ls:
        if d.get(loc) == 'Total':
            for k, (rede, *_) in campos.items():
                if d.get(dep) == rede:
                    dados.setdefault(codigo(d), {})[k] = num(d.get(cols[k]))
    return {'onde': {k: f'Localização: Total, Dependência Administrativa: {campos[k][0]}, {" · ".join(cam[c])} (coluna {c})' for k, c in cols.items()}, 'dados': dados}


def por_codigo(u, linha_da_cidade, campos):
    """Planilhas com uma linha de nomes de campo (IDEB e alfabetização)."""
    z, textos, abas = abrir(arquivo(u))
    nomes, dados = None, {}
    for d in linhas(z, textos, abas[0][1]):
        if 'CO_MUNICIPIO' in d.values():
            nomes = d
        elif nomes:
            x = {nomes[c]: v for c, v in d.items() if c in nomes}
            if x.get('CO_MUNICIPIO', '').isdigit() and linha_da_cidade(x) is not None:
                r = {k: num(v.replace(',', '.')) for k, v in x.items() if re.match(campos, k)}
                dados.setdefault(x['CO_MUNICIPIO'], {})[linha_da_cidade(x)] = {k: v for k, v in r.items() if v is not None}
    if not dados:
        raise SystemExit(f'A planilha {u} mudou de formato')
    return dados


def siope(uf, ano):
    """Investimento por aluno da educação básica (indicador 56) de todos os municípios do estado: {código de 6 dígitos: valor}.
    O serviço do FNDE cai com frequência. A resposta boa fica em _brutos; sem resposta, devolve None."""
    p = os.path.join(RAIZ, '_brutos', T, f'siope-{uf}-{ano}.json')
    if not os.path.exists(p):
        u = SIOPE + f"?@Ano_Consulta={ano}&@Num_Peri=6&@Sig_UF=%27{uf}%27&$format=json&$filter=COD_INDI%20eq%2056"
        for t in range(3):
            try:
                v = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read())['value']
                break
            except (OSError, ValueError, KeyError):
                time.sleep(5)
        else:
            return None
        if not v:
            return {}
        with open(p, 'w', encoding='utf8') as a:
            json.dump(v, a, ensure_ascii=False)
    return {str(i['COD_MUNI']): num(i['VAL_INDI']) for i in json.load(open(p, encoding='utf8')) if i['COD_INDI'] == 56 and i['COD_MUNI']}


def coletar(c):
    ibge, F = c['ibge'], []
    local = f'cidades/{c["cidade"]}/fontes/temas/educacao-resumo.json'
    bruto = dict(ente=ibge, consultado_em=HOJE)
    inep = lambda titulo, url, trecho, **k: {'titulo': titulo, 'orgao': 'INEP, Ministério da Educação', 'url': url, 'arquivo_local': local, 'trecho': trecho, **k}
    serie = lambda d: [{'periodo': a, 'valor': int(v) if v == int(v) else v} for a, v in sorted(d.items()) if v is not None]

    def add(id_, s, un, txt, fonte, forca=4, **k):
        if s:
            u = s[-1]['periodo']
            F.append(ficha(id_, T, s[-1]['valor'], un, txt(u), fonte(u), u, forca, serie=s if len(s) > 1 else None, **k))

    # 1. Aprendizado: alfabetização no 2º ano e IDEB
    ano, url = ALFA
    al = resumo('alfabetizacao-' + ano, lambda: por_codigo(url, lambda x: 'm' if x.get('NO_TP_REDE') == 'MUNICIPAL' else None, r'PC_|META_')).get(ibge, {}).get('m', {})
    bruto['alfabetizacao'] = al
    fa = lambda campo: lambda u: inep(f'Indicador Criança Alfabetizada, resultados e metas dos municípios, edição {ano}', url, f'campo {campo}{u}, rede municipal', pagina=PAGINA + 'areas-de-atuacao/avaliacao-e-exames-educacionais/avaliacao-da-alfabetizacao/resultados/' + ano)
    s = serie({k[-4:]: v for k, v in al.items() if k.startswith('PC_ALUNO_ALFABETIZADO_')})
    add('edu_alfabetizados_2ano', s, '%', lambda u: f'Alunos do 2º ano do ensino fundamental da rede municipal considerados alfabetizados na avaliação de {u}', fa('PC_ALUNO_ALFABETIZADO_'),
        nota=f'Considera alfabetizado quem passa de 743 pontos na escala do Saeb. Em {ano}, {al["PC_AVALIADOS_LP"]:.0f}% dos alunos da rede fizeram a prova.' if al.get('PC_AVALIADOS_LP') else None,
        lacunas=['a edição mais nova publica os percentuais sem casas decimais, também para os anos anteriores'])
    s_meta = serie({k[-4:]: v for k, v in al.items() if k.startswith('META_FINAL_') and s and k[-4:] <= s[-1]['periodo']})
    add('edu_alfabetizados_meta', s_meta, '%', lambda u: f'Meta do governo federal para {u}: alunos do 2º ano da rede municipal alfabetizados', fa('META_FINAL_'),
        nota=f'A meta sobe a cada ano até {al["META_FINAL_2030"]:.0f}% em 2030.' if al.get('META_FINAL_2030') else None)
    for id_, etapa, aba, rede, nome in (('edu_ideb_iniciais', 'anos_iniciais', 'iniciais', 'Municipal', 'nos anos iniciais (1º ao 5º) da rede municipal'),
                                        ('edu_ideb_finais', 'anos_finais', 'finais', 'Municipal', 'nos anos finais (6º ao 9º) da rede municipal'),
                                        ('edu_ideb_medio', 'ensino_medio', 'medio', 'Estadual', 'no ensino médio da rede estadual na cidade')):
        url_i = f'{DOWN}ideb/resultados/divulgacao_{etapa}_municipios_{IDEB}.zip'
        d = resumo(f'ideb-{aba}-{IDEB}', lambda: por_codigo(url_i, lambda x: x.get('REDE'), r'VL_(OBSERVADO|PROJECAO|NOTA|INDICADOR)')).get(ibge, {}).get(rede, {})
        bruto['ideb_' + aba] = d
        add(id_, serie({k[-4:]: round(v, 1) for k, v in d.items() if k.startswith('VL_OBSERVADO_')}), 'pontos', lambda u: f'IDEB {u} {nome}, de 0 a 10',
            lambda u: inep(f'IDEB {IDEB}, municípios', url_i, f'campo VL_OBSERVADO_{u}, rede {rede}', pagina=PAGINA + 'areas-de-atuacao/pesquisas-estatisticas-e-indicadores/ideb/resultados'),
            nota='O IDEB junta a taxa de aprovação e as notas de português e matemática no Saeb. Sai a cada dois anos. As metas valeram até 2021: para 2023 e 2025 não há meta.',
            lacunas=['o IDEB de 2021 foi afetado pela pandemia, diz o INEP'])

    # 2. Matrículas
    S = {a: resumo('sinopse-' + a, lambda: sinopse(a)) for a in sorted(SINOPSES)}
    M = {a: x['dados'].get(ibge, {}) for a, x in S.items()}
    bruto['sinopse'] = {'onde': {a: x['onde'] for a, x in S.items()}, 'valores': M}
    NOTA_M = 'Conta matrículas, não pessoas: o mesmo aluno pode ter mais de uma. Não inclui atividade complementar nem atendimento educacional especializado.'
    fs = lambda k: lambda u: inep(f'Censo Escolar {u}, Sinopse Estatística da Educação Básica', SINOPSES[u], S[u]['onde'][k], pagina=DADOS + 'sinopses-estatisticas/educacao-basica')
    campo = lambda k: serie({a: m.get(k) for a, m in M.items()})
    add('edu_matriculas_municipal', campo('municipal'), 'matrículas', lambda u: f'Matrículas na rede municipal em {u}, da creche à educação de jovens e adultos', fs('municipal'), nota=NOTA_M)
    add('edu_creche_municipal', campo('creche_municipal'), 'matrículas', lambda u: f'Matrículas em creche na rede municipal em {u}', fs('creche_municipal'), nota=NOTA_M + ' Creches privadas ou filantrópicas com convênio contam na rede privada.')
    add('edu_creche_todas', campo('creche_todas'), 'matrículas', lambda u: f'Matrículas em creche em {u}, somando todas as redes', fs('creche_todas'), nota=NOTA_M)
    INT = ('iniciais_integral', 'finais_integral')
    FUND = INT + ('iniciais_parcial', 'finais_parcial')
    integral = {a: round(100 * sum(m[k] for k in INT) / sum(m[k] for k in FUND), 2) for a, m in M.items() if a >= '2022' and all(m.get(k) is not None for k in FUND) and sum(m[k] for k in FUND)}

    def f_integral(u):
        m, o = M[u], S[u]['onde']
        return inep(f'Censo Escolar {u}, Sinopse Estatística da Educação Básica', SINOPSES[u], f"{o[INT[0]]}; {o[INT[1]]}; dividido pela soma de tempo integral e parcial", pagina=DADOS + 'sinopses-estatisticas/educacao-basica',
                    conta=f"({m[INT[0]]} + {m[INT[1]]}) ÷ ({' + '.join(str(m[k]) for k in FUND)}) × 100",
                    partes=[{'nome': k.replace('_', ', tempo ').replace('iniciais', 'Anos iniciais').replace('finais', 'Anos finais'), 'valor': m[k], 'url': SINOPSES[u], 'trecho': o[k]} for k in FUND])
    add('edu_integral_pct', serie(integral), '%', lambda u: f'Matrículas do ensino fundamental da rede municipal em tempo integral em {u}: matrículas em tempo integral divididas pelo total do 1º ao 9º ano', f_integral,
        nota='Tempo integral: 35 horas semanais ou mais, somando aulas, atividades complementares e atendimento especializado. A série começa em 2022 porque até 2021 o INEP usava outra regra (7 horas por dia).')

    # 3. Atraso e abandono
    TDI = {a: resumo('atraso-' + a, lambda: indicador(f'{IND}{a}/TDI_{a}_MUNICIPIOS.zip', {'municipal': ('Municipal', 'Total', 'Ensino Fundamental'), 'estadual_medio': ('Estadual', 'Total', 'Ensino Médio')})) for a in ANOS}
    REN = {a: resumo('abandono-' + a, lambda: indicador(f'{IND}{a}/tx_rend_municipios_{a}.zip', {'municipal': ('Municipal', 'Total', 'Taxa de Abandono', 'Ensino Fundamental'), 'estadual_medio': ('Estadual', 'Total', 'Taxa de Abandono', 'Ensino Médio')})) for a in ANOS}
    for nome, X in (('atraso', TDI), ('abandono', REN)):
        bruto[nome] = {a: x['dados'].get(ibge, {}) for a, x in X.items()}

    def taxa(id_, X, k, un, txt, titulo, endereco, pagina, **kw):
        add(id_, serie({a: x['dados'].get(ibge, {}).get(k) for a, x in X.items()}), un, txt, lambda u: inep(f'{titulo} {u}, municípios', endereco.format(u), X[u]['onde'][k], pagina=DADOS + 'indicadores-educacionais/' + pagina + '/' + u), **kw)
    e_tdi, e_ren = IND + '{0}/TDI_{0}_MUNICIPIOS.zip', IND + '{0}/tx_rend_municipios_{0}.zip'
    n_tdi = 'Conta como atrasado quem tem dois anos ou mais acima da idade esperada para a série.'
    n_ab = 'Abandono é deixar de frequentar a escola durante o ano letivo. Taxa publicada com uma casa decimal.'
    taxa('edu_atraso_municipal', TDI, 'municipal', '%', lambda u: f'Alunos do ensino fundamental da rede municipal com atraso de dois anos ou mais em {u}', 'Taxa de distorção idade-série', e_tdi, 'taxas-de-distorcao-idade-serie', nota=n_tdi)
    taxa('edu_abandono_municipal', REN, 'municipal', '%', lambda u: f'Alunos do ensino fundamental da rede municipal que abandonaram a escola em {u}', 'Taxas de rendimento escolar', e_ren, 'taxas-de-rendimento-escolar', nota=n_ab)
    taxa('edu_abandono_medio', REN, 'estadual_medio', '%', lambda u: f'Alunos do ensino médio da rede estadual na cidade que abandonaram a escola em {u}', 'Taxas de rendimento escolar', e_ren, 'taxas-de-rendimento-escolar', nota=n_ab)

    # 4. Dinheiro: Tesouro (DCA, Anexo I-E) e SIOPE
    pago, hoje = {}, datetime.date.today().year
    for a in range(2018, hoje):
        it = pega(TES + 'dca?' + q(an_exercicio=a, no_anexo='DCA-Anexo I-E', id_ente=ibge, limit=5000))['items']
        pago[str(a)] = next((i['valor'] for i in it if i['coluna'] == 'Despesas Pagas' and i['conta'].startswith('12 - ')), None)  # a primeira linha é a do bloco sem repasses entre órgãos
    bruto['dca_despesas_pagas'] = pago
    add('edu_despesa_paga', serie(pago), 'R$', lambda u: f'O que a prefeitura pagou das despesas de {u} com educação',
        lambda u: {'titulo': 'SICONFI · DCA, Anexo I-E, função 12', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': TES + 'dca?' + q(an_exercicio=u, no_anexo='DCA-Anexo I-E', id_ente=ibge), 'arquivo_local': local, 'trecho': '12 - Educação · Despesas Pagas'},
        nota='Conta só o orçamento do próprio ano, sem as contas de anos anteriores pagas depois. Também não conta o que a educação paga a outros órgãos da própria prefeitura. Valores sem correção pela inflação. Inclui o dinheiro do Fundeb e dos repasses que passam pelo orçamento municipal.')
    aluno, caiu = {}, False
    for a in range(hoje - 1, 2017, -1):
        guardado = os.path.exists(os.path.join(RAIZ, '_brutos', T, f'siope-{c["uf"]}-{a}.json'))
        v = siope(c['uf'], a) if guardado or not caiu else None
        if v is None:
            caiu = True
            print(f'  ATENÇÃO: o SIOPE não respondeu para {a}. O ano ficou fora de edu_gasto_aluno; rode outra vez mais tarde.')
        else:
            aluno[str(a)] = v.get(ibge[:6])
    bruto['siope_investimento_por_aluno'] = aluno
    add('edu_gasto_aluno', serie(aluno), 'R$', lambda u: f'Gasto com educação por aluno da educação básica em {u}, no ano inteiro, declarado pela prefeitura no SIOPE',
        lambda u: {'titulo': f'SIOPE, indicadores, 6º bimestre de {u}', 'orgao': 'FNDE, Ministério da Educação, com dados declarados pela prefeitura', 'url': SIOPE + f"?@Ano_Consulta={u}&@Num_Peri=6&@Sig_UF=%27{c['uf']}%27&$format=json&$filter=COD_MUNI%20eq%20{ibge[:6]}%20and%20COD_INDI%20eq%2056", 'arquivo_local': local, 'trecho': 'COD_INDI 56, "Investimento educacional por aluno da educação básica", campo VAL_INDI'},
        3, nota='SIOPE é o sistema em que as prefeituras declaram o que gastam com educação. Valores sem correção pela inflação.', lacunas=['o dado aberto traz o resultado pronto, sem a conta nem o número de alunos usado'])

    # 5. Censo 2022
    for id_, tab, var, cls, txt, trecho in (
            ('edu_creche_frequencia', 10056, 3795, '58[99749]|2[6794]|86[95251]', 'Crianças de 0 a 3 anos que frequentavam escola ou creche, pública ou privada', 'Taxa de frequência escolar bruta · 0 a 3 anos'),
            ('edu_adultos_alfabetizados', 9543, 2513, '2[6794]|86[95251]|287[100362]', 'Pessoas de 15 anos ou mais que sabem ler e escrever', 'Taxa de alfabetização das pessoas de 15 anos ou mais de idade · Total')):
        api, s = ibge_serie(tab, var, ibge, '2022', cls)
        if s:
            F.append(ficha(id_, T, s[-1]['valor'], '%', txt, {'titulo': f'Censo 2022, tabela {tab}', 'orgao': 'IBGE', 'url': f'https://sidra.ibge.gov.br/tabela/{tab}', 'api': api, 'trecho': trecho}, '2022'))
    gravar(c['cidade'], 'fontes/temas', 'educacao-resumo.json', bruto)
    return F, {}
