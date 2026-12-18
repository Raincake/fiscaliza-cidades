"""Conferência de Igualdade de gênero: IBGE, TSE, MUNIC 2023 e SINAN, lidos de novo, com leitor próprio.

Não usa o programa de coleta. Os arquivos grandes do TSE e a planilha da MUNIC ficam em _brutos/genero/.
Do arquivo de candidatos são lidas só as colunas de cargo, gênero, tipo de eleição e resultado: nenhum nome sai daqui.
As cadeiras são conferidas num segundo documento do TSE, o de vagas (consulta_vagas)."""
import collections, csv, html, io, os, re, time, unicodedata, urllib.parse, urllib.request, zipfile
from xml.etree import ElementTree as X

from conferir_fontes import RAIZ, abre

PASTA = os.path.join(RAIZ, '_brutos', 'genero')
API = 'https://servicodados.ibge.gov.br/api/v3/agregados/'
TSE = 'https://cdn.tse.jus.br/estatistica/sead/odsele/'
M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
guarda = {}


def uma_vez(funcao):
    def g(*a, **k):
        chave = (funcao.__name__, a, tuple(sorted(k.items())))
        if chave not in guarda:
            guarda[chave] = funcao(*a, **k)
        return guarda[chave]
    return g


def liso(s):
    return re.sub(r'\W+', ' ', unicodedata.normalize('NFD', html.unescape(str(s))).encode('ascii', 'ignore').decode().lower()).strip()


def arquivo(nome, endereco):
    p = os.path.join(PASTA, nome)
    if not os.path.exists(p):
        raise SystemExit(f'Falta {nome}. Baixe de {endereco} e guarde em {PASTA}.')
    return p


# ---------- IBGE ----------

@uma_vez
def ibge(cidade, tabela, variavel, **classes):
    """{categorias escolhidas: {ano: valor}}. Categorias e variável são achadas pelo nome, no cadastro da tabela."""
    meta = abre(f'{API}{tabela}/metadados')
    var = [v['id'] for v in meta['variaveis'] if liso(v['nome']).startswith(liso(variavel)) and 'percentual' not in v['nome']]
    var = [v['id'] for v in meta['variaveis'] if liso(v['nome']) == liso(variavel)] or var
    if len(var) != 1:
        raise SystemExit(f'a tabela {tabela} do IBGE não tem uma só variável "{variavel}"')
    filtro = []
    for c in meta['classificacoes']:
        quer = next((v for k, v in classes.items() if liso(c['nome']).startswith(k.replace('_', ' '))), 'Total')
        ids = [str(k['id']) for k in c['categorias'] if liso(k['nome']) == liso(quer)]
        filtro.append(f'{c["id"]}[{ids[0]}]')
    url = f'{API}{tabela}/periodos/all/variaveis/{var[0]}?localidades=N6[{cidade}]&classificacao=' + '|'.join(filtro)
    s = abre(url.replace('[', '%5B').replace(']', '%5D').replace('|', '%7C'))[0]['resultados'][0]['series'][0]['serie']
    return {a: float(v) if re.fullmatch(r'-?[\d.]+', str(v)) else None for a, v in s.items()}


# ---------- TSE ----------

@uma_vez
def codigo_tse(cidade):
    z = zipfile.ZipFile(arquivo('municipio_tse_ibge.zip', TSE + 'municipio_tse_ibge/municipio_tse_ibge.zip'))
    n = next(n for n in z.namelist() if n.endswith('.csv'))
    for l in csv.DictReader(io.TextIOWrapper(z.open(n), 'latin1'), delimiter=';'):
        if l['CD_MUNICIPIO_IBGE'] == cidade:
            return l['CD_MUNICIPIO_TSE'].zfill(5)
    raise SystemExit(f'município {cidade} não está na tabela de códigos do TSE')


def linhas_tse(z, nome, codigo):
    """Só as linhas que citam o código, sem passar o arquivo inteiro pelo leitor de CSV. O chamador confere a coluna."""
    a = z.open(nome)
    cab = next(csv.reader([a.readline().decode('latin1')], delimiter=';'))
    marca = f'"{codigo}"'.encode()
    for l in a:
        if marca in l:
            yield dict(zip(cab, next(csv.reader([l.decode('latin1')], delimiter=';'))))


def do_estado(z, uf):
    nomes = [n for n in z.namelist() if n.endswith('.csv')]
    return next((n for n in nomes if n.endswith(f'_{uf}.csv')), nomes[0])


@uma_vez
def eleitorado(ano, codigo, uf):
    z = zipfile.ZipFile(arquivo(f'perfil_eleitorado_{ano}.zip', f'{TSE}perfil_eleitorado/perfil_eleitorado_{ano}.zip'))
    r = collections.Counter()
    for l in linhas_tse(z, do_estado(z, uf), codigo):
        if l['CD_MUNICIPIO'].zfill(5) == codigo:
            r[l['DS_GENERO']] += int(l.get('QT_ELEITORES') or l.get('QT_ELEITORES_PERFIL'))
    return r


@uma_vez
def vereadores(ano, codigo, uf):
    """{(gênero, resultado): quantidade}, só da eleição ordinária. Suplente fica com o próprio rótulo."""
    z = zipfile.ZipFile(arquivo(f'consulta_cand_{ano}.zip', f'{TSE}consulta_cand/consulta_cand_{ano}.zip'))
    r, vistos = collections.Counter(), set()
    for l in linhas_tse(z, do_estado(z, uf), codigo):
        if l['SG_UE'].zfill(5) == codigo and l['CD_CARGO'] == '13' and liso(l['NM_TIPO_ELEICAO']) == 'eleicao ordinaria' and l['SQ_CANDIDATO'] not in vistos:
            vistos.add(l['SQ_CANDIDATO'])
            r[l['DS_GENERO'], l['DS_SIT_TOT_TURNO'].strip('#')] += 1
    return r


@uma_vez
def cadeiras(ano, codigo):
    url = f'{TSE}consulta_vagas/consulta_vagas_{ano}.zip'
    z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read()))
    n = next(n for n in z.namelist() if n.endswith('_BRASIL.csv'))
    v = [int(l.get('QT_VAGA') or l.get('QT_VAGAS')) for l in linhas_tse(z, n, codigo) if l['SG_UE'].zfill(5) == codigo and l['CD_CARGO'] == '13' and liso(l['NM_TIPO_ELEICAO']) == 'eleicao ordinaria']
    return v[0] if len(v) == 1 else None


def votacao(ano, codigo, uf):
    d = vereadores(ano, codigo, uf)
    com = lambda g, teste: sum(n for (gen, res), n in d.items() if gen == g and teste(res))
    return {'eleitas': com('FEMININO', lambda x: x.startswith('ELEITO')), 'eleitos': com('MASCULINO', lambda x: x.startswith('ELEITO')),
            'candidatas': com('FEMININO', lambda x: x not in ('NULO', 'NE', '')), 'todos': sum(n for (g, x), n in d.items() if x not in ('NULO', 'NE', '')),
            'candidatos': com('MASCULINO', lambda x: x not in ('NULO', 'NE', ''))}


# ---------- MUNIC ----------

def coluna(ref):
    return re.sub(r'\d', '', ref)


@uma_vez
def munic(cidade):
    """{código da pergunta: resposta}, de todas as abas."""
    z = zipfile.ZipFile(arquivo('munic-2023.xlsx', 'https://ftp.ibge.gov.br/Perfil_Municipios/2023/Base_de_Dados/Base_MUNIC_2023.xlsx'))
    textos = [''.join(t.text or '' for t in si.iter(M + 't')) for si in X.fromstring(z.read('xl/sharedStrings.xml'))]
    r = {}
    for folha in (n for n in z.namelist() if re.match(r'xl/worksheets/sheet\d+\.xml$', n)):
        cab = None
        for _, l in X.iterparse(z.open(folha)):
            if l.tag != M + 'row':
                continue
            cel = {}
            for k in l.iter(M + 'c'):
                v = k.find(M + 'v')
                if v is not None:
                    cel[coluna(k.get('r'))] = textos[int(v.text)] if k.get('t') == 's' else v.text
            l.clear()
            if cab is None:
                cab = cel
                if 'CodMun' not in cab.values():
                    break
            elif any(cab.get(k) == 'CodMun' and v.split('.')[0] == cidade for k, v in cel.items()):
                r.update({cab[k]: v for k, v in cel.items() if k in cab})
                break
    return r


# ---------- SINAN ----------

@uma_vez
def formulario(uf):
    url = f'http://tabnet.datasus.gov.br/cgi/deftohtm.exe?sinannet/cnv/viole{uf.lower()}.def'
    for t in range(4):
        try:
            return html.unescape(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read().decode('latin1'))
        except OSError as e:
            if t == 3:
                raise SystemExit(f'TabNet fora do ar: {e}')
            time.sleep(3)


def opcoes(form, campo):
    bloco = re.search(r'NAME="' + re.escape(campo) + r'"[^>]*>(.*?)</SELECT>', form, re.S | re.I)[1]
    return [(v, t.strip()) for v, t in re.findall(r'<OPTION VALUE="([^"]*)"[^>]*>([^<\n]*)', bloco, re.I)]


@uma_vez
def sinan(cidade, uf, por):
    """{linha: {ano: fichas}}: tabela com o ano nas colunas (o outro jeito de montar a mesma conta)."""
    form = formulario(uf)
    campo = lambda inicio: next(n for n in re.findall(r'NAME="([^"]+)"', form, re.I) if liso(n).replace('_', ' ').startswith(liso(inicio)))
    escolhe = lambda c, teste: next(v for v, t in opcoes(form, c) if teste(t))
    municipio, sexo, lesao = campo('SMunicipio de residencia'), campo('SSexo'), campo('SLesao')
    pares = [('Linha', next(v for v, _ in opcoes(form, 'Linha') if liso(v).replace('_', ' ') == por)), ('Coluna', next(v for v, _ in opcoes(form, 'Coluna') if liso(v).replace('_', ' ') == 'ano da notific')),
             ('Incremento', opcoes(form, 'Incremento')[0][0])]
    pares += [('Arquivos', v) for v, _ in opcoes(form, 'Arquivos')]
    pares += [(municipio, escolhe(municipio, lambda t: t.startswith(cidade[:6]))), (sexo, escolhe(sexo, lambda t: liso(t) == 'feminino')), (lesao, escolhe(lesao, lambda t: liso(t) == 'nao'))]
    pares += [('formato', 'prn'), ('mostre', 'Mostra')]
    corpo = urllib.parse.urlencode(pares, encoding='latin1').encode()
    url = f'http://tabnet.datasus.gov.br/cgi/tabcgi.exe?sinannet/cnv/viole{uf.lower()}.def'
    for t in range(4):
        try:
            texto = urllib.request.urlopen(urllib.request.Request(url, corpo, headers={'User-Agent': 'Mozilla/5.0'}), timeout=180).read().decode('latin1')
            break
        except OSError as e:
            if t == 3:
                raise SystemExit(f'TabNet fora do ar: {e}')
            time.sleep(3)
    linhas = [next(csv.reader([l], delimiter=';')) for l in re.search(r'<PRE>(.*?)</PRE>', texto, re.S | re.I)[1].splitlines() if ';' in l]
    anos = linhas[0][1:]
    return {liso(html.unescape(l[0])): {a: int(re.sub(r'\D', '', v) or 0) for a, v in zip(anos, l[1:])} for l in linhas[1:]}


# ---------- comparação ----------

def serie(f, conta):
    r = [(s['periodo'], s['valor'], conta(s['periodo'])) for s in f.get('serie') or []]
    return r + [(f['periodo'] + ', valor do cartão', f['valor'], conta(f['periodo']))]


def partes(f, valor):
    r = []
    for p in f['fonte'].get('partes') or []:
        ano = re.search(r'\b(19|20)\d\d\b', p['nome'])
        r.append(('parte: ' + p['nome'], p['valor'], valor(p, ano[0] if ano else f['periodo'])))
    return r


def pct(a, b):
    return round(a / b * 100, 2) if a is not None and b else None


def confere(f, c):
    i, id_ = c['ibge'], f['id']
    if id_ == 'gen_chefia':
        def casas(ano, sexo):
            if ano == '2010':
                return ibge(i, 3222, 'Domicílios particulares permanentes', sexo=sexo)['2010']
            return ibge(i, 9880, 'Domicílios particulares', sexo=sexo)[ano]
        total = lambda a: casas(a, 'Mulheres') + casas(a, 'Homens')
        r = serie(f, lambda a: pct(casas(a, 'Mulheres'), total(a)))
        r += partes(f, lambda p, a: casas(a, 'Homens') if 'homem' in p['nome'] else casas(a, 'Mulheres') if 'mulher' in p['nome'] else casas(a, 'Total'))
        return r + [('2022, mulheres + homens = total', casas('2022', 'Total'), total('2022'))]
    if id_ == 'gen_sem_conjuge_filhos':
        tipo = 'Domicílio com responsável sem cônjuge com filho(s) e/ou enteado(s)'
        v = {s: ibge(i, 9882, 'Domicílios particulares', presenca=tipo, sexo=s)['2022'] for s in ('Mulheres', 'Homens', 'Total')}
        return serie(f, lambda a: v['Mulheres']) + partes(f, lambda p, a: v['Homens'] + v['Mulheres'])
    if id_ in ('gen_renda_mulheres', 'gen_razao_renda', 'gen_razao_renda_superior'):
        nivel = 'Superior completo' if id_.endswith('superior') else 'Total'
        m, h = (ibge(i, 10281, 'Valor do rendimento nominal médio mensal de todos os trabalhos', sexo=s, nivel=nivel)['2022'] for s in ('Mulheres', 'Homens'))
        if id_ == 'gen_renda_mulheres':
            return serie(f, lambda a: m)
        # outro recorte: a média das pessoas tem de ser a média de mulheres e homens, com o peso de cada grupo
        n = {s: ibge(i, 10281, 'Pessoas de 14 anos ou mais de idade, ocupadas na semana de referência e com rendimento de trabalho', sexo=s, nivel=nivel)['2022'] for s in ('Mulheres', 'Homens', 'Total')}
        geral = ibge(i, 10281, 'Valor do rendimento nominal médio mensal de todos os trabalhos', sexo='Total', nivel=nivel)['2022']
        pesada = (m * n['Mulheres'] + h * n['Homens']) / n['Total']
        r = serie(f, lambda a: pct(m, h)) + partes(f, lambda p, a: h if 'homens' in p['nome'] else m)
        return r + [('média geral × média pesada dos dois grupos', geral, geral if abs(geral - pesada) < 1 else pesada)]
    if id_ in ('gen_ocupacao_mulheres', 'gen_ocupacao_homens'):
        s = 'Mulheres' if id_.endswith('mulheres') else 'Homens'
        idade = '14 anos ou mais'
        taxa = ibge(i, 10268, 'Nível de ocupação', sexo=s, grupo=idade)['2022']
        ocupadas, todas = (ibge(i, 10268, v, sexo=s, grupo=idade)['2022'] for v in ('Pessoas de 10 anos ou mais de idade ocupadas na semana de referência', 'Pessoas de 10 anos ou mais de idade'))
        return serie(f, lambda a: taxa) + [('refeita: ocupadas ÷ pessoas da mesma idade', f['valor'], pct(ocupadas, todas))]
    if id_ in ('gen_superior_mulheres', 'gen_superior_homens'):
        s = 'Mulheres' if id_.endswith('mulheres') else 'Homens'
        com, todas = (ibge(i, 10061, 'Pessoas de 18 anos ou mais de idade', sexo=s, nivel=n, grupo='25 anos ou mais')['2022'] for n in ('Superior completo', 'Total'))
        return serie(f, lambda a: pct(com, todas)) + partes(f, lambda p, a: com if 'superior' in p['nome'] else todas)
    if id_ == 'gen_eleitoras':
        e = lambda a: eleitorado(a, codigo_tse(i), c['uf'])
        return serie(f, lambda a: pct(e(a)['FEMININO'], sum(e(a).values()))) + partes(f, lambda p, a: e(a)['FEMININO'] if p['nome'] == 'Eleitoras' else sum(e(a).values()))
    if id_ in ('gen_candidatas', 'gen_vereadoras'):
        v = lambda a: votacao(a, codigo_tse(i), c['uf'])
        if id_ == 'gen_candidatas':
            return serie(f, lambda a: pct(v(a)['candidatas'], v(a)['todos'])) + partes(f, lambda p, a: v(a)['candidatos' if 'homens' in p['nome'] else 'candidatas'])
        r = serie(f, lambda a: v(a)['eleitas']) + partes(f, lambda p, a: v(a)['eleitos' if 'homens' in p['nome'] else 'eleitas'])
        r += [(s['periodo'] + ', eleitas + eleitos × vagas (consulta_vagas)', v(s['periodo'])['eleitas'] + v(s['periodo'])['eleitos'], cadeiras(s['periodo'], codigo_tse(i))) for s in f['serie']]
        dito = re.search(r'(\d+) cadeiras', f['afirmacao'])
        return r + ([('cadeiras citadas na frase', int(dito[1]), cadeiras(f['periodo'], codigo_tse(i)))] if dito else [])
    if id_ in ('gen_estruturas', 'gen_servicos'):
        d = munic(i)
        cod = re.findall(r'M(?:PPM|SEG)\d+(?:a\d)?', f['fonte']['trecho'].split('colunas')[1])
        dito = lambda p: {'sim': 1, 'nao': 0}.get(liso(d.get(re.search(r'coluna (\w+)', p['trecho'])[1])))
        return [(f['periodo'], f['valor'], sum(d.get(k) == 'Sim' for k in cod))] + partes(f, lambda p, a: dito(p)) + [('itens perguntados', int(re.search(r'\d+', f['unidade'])[0]), len(cod))]
    if id_ in ('gen_violencia', 'gen_violencia_em_casa'):
        t = sinan(i, c['uf'], 'local ocorrencia')
        total, casa = t['total'], t.get('residencia', {})
        if id_ == 'gen_violencia':
            r = serie(f, lambda a: total.get(a))
            tem = {s['periodo'] for s in f['serie']}
            mais = sinan(i, c['uf'], 'faixa etaria')['total']  # outro recorte da mesma fonte
            r += [(a + ', por faixa etária', total[a], mais.get(a)) for a in tem]
            return r + [(a + ', 5 ou mais e fora da série', None, n) for a, n in total.items() if a.isdigit() and n >= 5 and a not in tem and a < f['periodo']]
        return serie(f, lambda a: pct(casa.get(a), total.get(a))) + partes(f, lambda p, a: casa[a] if 'Residência' in p['nome'] else total[a])
    return None
