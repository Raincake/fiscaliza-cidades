"""Conferência de Educação: INEP (planilhas oficiais), Tesouro, IBGE e SIOPE, lidos de novo, com leitor próprio.

Não usa o programa de coleta. As planilhas do INEP ficam em _brutos/educacao/ e são lidas em fluxo, sem descompactar no disco.
Nenhuma coluna é fixa: a tabela é achada pelo título e a coluna, pelo caminho do cabeçalho.
Segundo documento, quando existe:
  · alfabetização: a tabela por município dos microdados (lida do site do INEP, só a parte necessária);
  · matrículas: outra tabela da mesma Sinopse, com outro recorte.
O SIOPE é consultado na hora. Se o sistema do FNDE estiver fora do ar, a ficha sai "à mão": a cópia da coleta não serve de prova."""
import csv, glob, html, io, json, os, re, subprocess, unicodedata, urllib.request, zipfile

from conferir_fontes import RAIZ, abre, tesouro

PASTA = os.path.join(RAIZ, '_brutos', 'educacao')
guarda = {}


def uma_vez(funcao):
    def g(*a):
        chave = (funcao.__name__, a)
        if chave not in guarda:
            guarda[chave] = funcao(*a)
        return guarda[chave]
    return g


def liso(s):
    return re.sub(r'\W+', ' ', unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().lower()).strip()


def numero(v, casas=None):
    """Número da célula, ou None quando a fonte não traz valor ("-", "--", "ND", vazio)."""
    if not re.fullmatch(r'-?\d+(\.\d+)?(E-?\d+)?', str(v or '').strip()):
        return None
    return float(v) if casas is None else round(float(v), casas)


# ---------- leitor de planilha ----------

def acha(url):
    """O arquivo local de um endereço do INEP: mesmo nome, em _brutos/educacao/."""
    p = os.path.join(PASTA, url.split('?')[0].split('/')[-1])
    if not os.path.exists(p):
        raise SystemExit(f'Falta {os.path.basename(p)}. Baixe de {url} e guarde em {PASTA}.')
    return p


@uma_vez
def livro(p):
    """(planilha aberta, textos, {nome da folha: caminho}). Só uma planilha grande fica na memória por vez."""
    for k in [k for k in guarda if k[0] == 'livro']:
        del guarda[k]
    x = zipfile.ZipFile(p)
    if p.lower().endswith('.zip'):
        dentro = [i for i in x.infolist() if i.filename.lower().endswith('.xlsx')]
        if len(dentro) != 1:
            raise SystemExit(f'{os.path.basename(p)}: esperava uma planilha e achei {len(dentro)}.')
        x = zipfile.ZipFile(io.BytesIO(x.read(dentro[0])))
    textos = []
    if 'xl/sharedStrings.xml' in x.namelist():
        for m in re.finditer(r'<si>(.*?)</si>|<si/>', x.read('xl/sharedStrings.xml').decode(), re.S):
            textos.append(html.unescape(''.join(re.findall(r'<t(?:\s[^>]*)?>([^<]*)</t>', m[1] or ''))))
    alvo = {re.search(r'\bId="([^"]+)"', r)[1]: re.search(r'Target="([^"]+)"', r)[1] for r in re.findall(r'<Relationship\b[^>]*>', x.read('xl/_rels/workbook.xml.rels').decode())}
    folhas = {}
    for s in re.findall(r'<sheet\b[^>]*>', x.read('xl/workbook.xml').decode()):
        caminho = alvo[re.search(r'r:id="([^"]+)"', s)[1]].lstrip('/')
        folhas[html.unescape(re.search(r'name="([^"]*)"', s)[1])] = caminho if caminho.startswith('xl/') else 'xl/' + caminho
    return x, textos, folhas


def folhas(p):
    """Nomes das folhas. Fica na memória, para não abrir o arquivo de novo."""
    if ('folhas', p) not in guarda:
        guarda[('folhas', p)] = list(livro(p)[2])
    return guarda[('folhas', p)]


def linhas(x, textos, folha):
    """Cada linha da folha, como {coluna: texto}, sem carregar a folha inteira."""
    with x.open(folha) as a:
        resto = b''
        while True:
            pedaco = a.read(1 << 20)
            partes = (resto + pedaco).split(b'</row>')
            resto = partes.pop()
            for l in partes:
                cel = {}
                for m in re.finditer(rb'<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)', l, re.S):
                    v = re.search(rb'<v[^>]*>([^<]*)</v>', m[3] or b'')
                    if v:
                        cel[m[1].decode()] = textos[int(v[1])] if b't="s"' in m[2] else html.unescape(v[1].decode())
                    elif m[3]:
                        cel[m[1].decode()] = ''.join(html.unescape(t.decode()) for t in re.findall(rb'<t[^>]*>([^<]*)</t>', m[3]))
                yield {k: v for k, v in cel.items() if v.strip()}
            if not pedaco:
                return


def ordem(coluna):
    n = 0
    for c in coluna:
        n = n * 26 + ord(c) - 64
    return n


def caminhos(cabecalho):
    """{coluna: [título, subtítulo, …]}. Célula mesclada vale até a próxima, sem passar do título que está acima dela."""
    todas = sorted({k for l in cabecalho for k in l}, key=ordem)
    r = {}
    for col in todas:
        piso, cam = 0, []
        for l in cabecalho:
            antes = [k for k in l if piso <= ordem(k) <= ordem(col)]
            if antes:
                k = max(antes, key=ordem)
                piso = ordem(k)
                cam.append(re.sub(r'\d+( \d+)*$', '', liso(l[k])).strip())
        r[col] = cam
    return r


def da_cidade(p, folha, ibge):
    """(cabeçalho da folha, linhas da cidade)."""
    chave = ('da_cidade', p, folha, ibge)
    if chave not in guarda:
        x, textos, caminho = livro(p)
        cab, minhas, dados = [], [], False
        for l in linhas(x, textos, caminho[folha]):
            if any(re.fullmatch(r'\d{7}(\.0)?', v.strip()) for v in list(l.values())[:5]):
                dados = True
                if ibge in [v.strip().split('.')[0] for v in list(l.values())[:5]]:
                    minhas.append(l)
            elif not dados:
                cab.append(l)
        guarda[chave] = cab, minhas
    return guarda[chave]


def por_codigo(p, ibge, **onde):
    """A linha da cidade numa planilha que traz o nome de cada campo no cabeçalho, como {campo: texto}."""
    for folha in folhas(p):
        cab, minhas = da_cidade(p, folha, ibge)
        nomes = next((l for l in reversed(cab) if any(v.strip() == 'CO_MUNICIPIO' for v in l.values())), None)
        if not nomes:
            continue
        achadas = [c for c in ({nomes[k].strip(): v for k, v in l.items() if k in nomes} for l in minhas)
                   if all(liso(c.get(k)) == liso(v) for k, v in onde.items())]
        if len(achadas) > 1:
            raise SystemExit(f'{os.path.basename(p)}: mais de uma linha para {ibge} e {onde}.')
        return achadas[0] if achadas else {}
    raise SystemExit(f'{os.path.basename(p)}: cabeçalho com CO_MUNICIPIO não encontrado.')


def por_titulo(p, ibge, linha, coluna):
    """A célula da linha {título da coluna: valor} na coluna de um caminho do cabeçalho. Serve também às edições sem nome de campo."""
    folha = folhas(p)[0]
    cab, minhas = da_cidade(p, folha, ibge)
    cam = caminhos([l for l in cab if 'CO_MUNICIPIO' not in l.values() and all(numero(v) is None for v in l.values())])
    onde = {k: [c for c, v in cam.items() if k in v] for k in linha}
    cols = [c for c, v in cam.items() if v[-len(coluna):] == list(coluna)]
    achadas = [l for l in minhas if all(len(onde[k]) == 1 and liso(l.get(onde[k][0])) == v for k, v in linha.items())]
    if len(cols) != 1 or len(achadas) > 1:
        raise SystemExit(f'{os.path.basename(p)}: {len(cols)} colunas com {coluna} e {len(achadas)} linhas com {linha}.')
    return achadas[0].get(cols[0]) if achadas else None


# ---------- Sinopse Estatística ----------

@uma_vez
def titulos(p):
    """{folha: título da tabela}, só das tabelas de matrículas (as que começam com 1.)."""
    x, textos, caminho = livro(p)
    r = {}
    for f in caminho:
        if re.search(r'(^|\s)1\.\d+\s*$', f):
            for l in linhas(x, textos, caminho[f]):
                t = ' '.join(l.values())
                if re.match(r'\s*1\.\d+\s+\W', t):
                    r[f] = liso(t)
                    break
    return r


def sinopse(ano, ibge, tabela, nao, colunas):
    """Soma das colunas cujo caminho no cabeçalho termina e contém os nomes pedidos, na tabela achada pelo título."""
    ps = [p for p in glob.glob(os.path.join(PASTA, 'sinops*.zip')) if p.endswith(f'_{ano}.zip')]
    if len(ps) != 1:
        raise SystemExit(f'Falta a Sinopse Estatística do Censo Escolar de {ano}. Baixe de https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/sinopses-estatisticas/educacao-basica e guarde em {PASTA}.')
    nomes = titulos(ps[0])
    if ('lida', ps[0], ibge) not in guarda:  # lê de uma vez as tabelas usadas, para abrir cada Sinopse só uma vez
        guarda[('lida', ps[0], ibge)] = True
        for f, t in nomes.items():
            if any(q in t for q in ('dependencia administrativa', 'por etapa de ensino')) and any(q in t for q in ('matriculas da educacao basica', 'educacao infantil', 'creche', ' do ensino fundamental')):
                da_cidade(ps[0], f, ibge)
    fs = [f for f, t in nomes.items() if all(q in t for q in tabela) and not any(q in t for q in nao)]
    if len(fs) != 1:
        raise SystemExit(f'Sinopse {ano}: {len(fs)} tabelas com {tabela}.')
    cab, minhas = da_cidade(ps[0], fs[0], ibge)
    if len(minhas) != 1:
        return None
    cam, total = caminhos([l for l in cab if len(l) and all(numero(v) is None for v in l.values())]), 0  # sem as linhas de totais do país e do estado
    for fim, contem in colunas:
        c = [k for k, v in cam.items() if v and v[-1] == fim and all(any(q == n for n in v) for q in contem)]
        if len(c) != 1:
            raise SystemExit(f'Sinopse {ano}, {fs[0]}: {len(c)} colunas com {fim}, {contem}.')
        v = numero(minhas[0].get(c[0]))
        if v is None:
            return None
        total += v
    return total


SEM = ('tempo integral', 'sexo', 'faixa etaria')


def matriculas(ano, ibge):
    return sinopse(ano, ibge, ('matriculas da educacao basica', 'por localizacao', 'dependencia administrativa'), SEM, [('municipal', ('urbana',)), ('municipal', ('rural',))])


def creche_municipal(ano, ibge):
    return sinopse(ano, ibge, ('educacao infantil', 'etapa de ensino', 'dependencia administrativa'), SEM, [('municipal', ('creche',))])


def creche_municipal_2(ano, ibge):
    """Outra tabela: creche por localização (urbana + rural)."""
    return sinopse(ano, ibge, ('creche', 'por localizacao', 'dependencia administrativa'), SEM, [('municipal', ('urbana',)), ('municipal', ('rural',))])


def creche_todas(ano, ibge):
    return sinopse(ano, ibge, ('matriculas da educacao basica', 'por etapa de ensino'), SEM + ('dependencia',), [('creche', ())])


def creche_todas_2(ano, ibge):
    return sinopse(ano, ibge, ('educacao infantil', 'etapa de ensino', 'dependencia administrativa'), SEM, [('total', ('creche',))]) if int(ano) < 2025 else \
        sum(sinopse(ano, ibge, ('creche', 'por localizacao', 'dependencia administrativa'), SEM, [(f, (z,))]) for z in ('urbana', 'rural') for f in ('federal', 'estadual', 'municipal', 'particular', 'comunitaria', 'confessional', 'filantropica'))


def turno(ano, ibge, etapa, qual):
    return sinopse(ano, ibge, (etapa + ' do ensino fundamental', 'tempo integral', 'dependencia administrativa'), (), [('municipal', (qual,))])


def fundamental(ano, ibge, etapa):
    """Total da rede municipal na etapa, em outra tabela, para conferir a soma de integral e parcial."""
    return sinopse(ano, ibge, (etapa + ' do ensino fundamental', 'por localizacao', 'dependencia administrativa'), SEM, [('municipal', ('urbana',)), ('municipal', ('rural',))])


# ---------- microdados da alfabetização, pela internet ----------

class Remoto(io.RawIOBase):
    """Lê só os pedaços pedidos de um arquivo do INEP. Usa o curl do sistema, com a verificação do certificado ligada."""
    def __init__(self, url):
        self.url, self.p = url, 0
        r = subprocess.run(['curl', '-fsSI', '-m', '60', url], capture_output=True, text=True).stdout
        m = re.search(r'content-length:\s*(\d+)', r, re.I)
        if not m:
            raise OSError('sem resposta')
        self.n = int(m[1])

    def seekable(self):
        return True

    readable = seekable

    def tell(self):
        return self.p

    def seek(self, o, de=0):
        self.p = o + (0, self.p, self.n)[de]
        return self.p

    def readinto(self, b):
        fim = min(self.p + len(b), self.n) - 1
        if fim < self.p:
            return 0
        d = subprocess.run(['curl', '-fsS', '-m', '120', '-r', f'{self.p}-{fim}', self.url], capture_output=True).stdout
        if len(d) != fim - self.p + 1:
            raise OSError('leitura incompleta')
        b[:len(d)] = d
        self.p += len(d)
        return len(d)


@uma_vez
def microdados(pagina):
    """{código da cidade: % de alunos avaliados e alfabetizados na rede municipal}, da tabela por município."""
    try:
        t = urllib.request.urlopen(urllib.request.Request(pagina, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read().decode('utf8', 'ignore')
        url = re.search(r'https://download\.inep\.gov\.br/[^"]*microdados_AEEB_\d{4}[^"]*\.zip', t)[0]
        z = zipfile.ZipFile(io.BufferedReader(Remoto(url), 1 << 20))
        nome = next(n for n in z.namelist() if n.endswith('TS_MUNICIPIO.csv'))
        return {l['CO_MUNICIPIO']: numero(l['PC_ALUNO_ALFABETIZADO']) for l in csv.DictReader(io.StringIO(z.read(nome).decode('latin1')), delimiter=';') if l['ID_TIPO_REDE'] == '3'}
    except Exception as e:
        print(f'  AVISO: segundo documento da alfabetização fora do ar ({e}); conferido só na planilha.')
        return {}


# ---------- SIOPE ----------

@uma_vez
def siope(url):
    try:
        return json.loads(urllib.request.urlopen(urllib.request.Request(url.replace(' ', '%20'), headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read())['value']
    except Exception as e:
        print(f'  AVISO: SIOPE fora do ar ({e}); a ficha fica "à mão".')
        return None


# ---------- as fichas ----------

def confere(f, c):
    ibge, fo, i = c['ibge'], f['fonte'], f['id']
    serie = [(s['periodo'], s['valor']) for s in f.get('serie') or []] or [(f['periodo'], f['valor'])]
    ultimo = [(f['periodo'], f['valor'], dict(serie).get(f['periodo']))]
    cada = lambda conta: [(p, v, conta(p)) for p, v in serie] + ultimo
    url = fo.get('url') or ''

    if i in ('edu_alfabetizados_2ano', 'edu_alfabetizados_meta'):
        l = por_codigo(acha(url), ibge, NO_TP_REDE='municipal')
        campo = 'PC_ALUNO_ALFABETIZADO_%s' if i == 'edu_alfabetizados_2ano' else 'META_FINAL_%s'
        r = cada(lambda p: numero(l.get(campo % p)))
        if i == 'edu_alfabetizados_2ano':
            v = microdados(fo['pagina']).get(ibge)
            if v is not None:  # a planilha arredonda para inteiro; o microdado tem duas casas
                r.append((f['periodo'] + ', microdados', f['valor'], int(v + 0.5)))
            m = re.search(r'(\d+)% dos alunos', f.get('nota') or '')
            if m:
                r.append(('participação', int(m[1]), numero(l.get('PC_AVALIADOS_LP'))))
        return r

    if i.startswith('edu_ideb_'):
        rede = 'estadual' if i == 'edu_ideb_medio' else 'municipal'
        l = por_codigo(acha(url), ibge, REDE=rede)
        r = cada(lambda p: numero(l.get(f'VL_OBSERVADO_{p}'), 1))
        # nenhum ano que a fonte publica pode faltar na página
        return r + [(a, None, 'publicado na fonte') for a in sorted(k[-4:] for k in l if k.startswith('VL_OBSERVADO_')) if numero(l[f'VL_OBSERVADO_{a}']) is not None and a not in dict(serie)]

    if i == 'edu_atraso_municipal':
        return cada(lambda p: numero(por_codigo(acha(url.replace(f['periodo'], p)), ibge, NO_CATEGORIA='total', NO_DEPENDENCIA='municipal').get('FUN_CAT_0'), 1))
    if i in ('edu_abandono_municipal', 'edu_abandono_medio'):
        rede, etapa = ('estadual', 'ensino medio') if i == 'edu_abandono_medio' else ('municipal', 'ensino fundamental de 8 e 9 anos')
        return cada(lambda p: numero(por_titulo(acha(url.replace(f['periodo'], p)), ibge, {'localizacao': 'total', 'dependencia administrativa': rede}, ('taxa de abandono', etapa, 'total')), 1))

    if i == 'edu_matriculas_municipal':
        return cada(lambda p: matriculas(p, ibge))
    if i == 'edu_creche_municipal':
        return cada(lambda p: creche_municipal(p, ibge)) + [(p + ', outra tabela', v, creche_municipal_2(p, ibge)) for p, v in serie]
    if i == 'edu_creche_todas':
        return cada(lambda p: creche_todas(p, ibge)) + [(p + ', outra tabela', v, creche_todas_2(p, ibge)) for p, v in serie]

    if i == 'edu_integral_pct':
        e = ('anos iniciais', 'anos finais')
        def conta(p):
            n = [turno(p, ibge, x, 'tempo integral') for x in e]
            d = [turno(p, ibge, x, 'tempo parcial') for x in e]
            if None in n + d or [a + b for a, b in zip(n, d)] != [fundamental(p, ibge, x) for x in e]:
                return None
            return round(sum(n) / sum(n + d) * 100, 2)
        r = cada(conta)
        for x in fo.get('partes') or []:
            r.append((x['nome'], x['valor'], turno(f['periodo'], ibge, next(z for z in e if z in liso(x['nome'])), next(z for z in ('tempo integral', 'tempo parcial') if z in liso(x['nome'])))))
        return r

    if i == 'edu_despesa_paga':
        def paga(p):
            v = [x['valor'] for x in tesouro('dca', an_exercicio=p, id_ente=ibge, no_anexo='DCA-Anexo I-E') if re.match(r'12\s*-\s*educacao$', re.sub(r'[^a-z0-9 -]', '', unicodedata.normalize('NFD', x['conta']).encode('ascii', 'ignore').decode().lower())) and x['coluna'] == 'Despesas Pagas']
            return v[0] if len(v) == 1 else None
        return cada(paga)

    if i == 'edu_gasto_aluno':
        v = siope(url)
        if v is None:
            return []
        v = [x for x in v if str(x['COD_MUNI']) == ibge[:6] and x['COD_INDI'] == 56 and str(x['NUM_ANO']) == f['periodo'] and x['NUM_PERI'] == 6]
        return [(f['periodo'], f['valor'], float(v[0]['VAL_INDI']) if len(v) == 1 else None)]

    if 'servicodados.ibge.gov.br' in (fo.get('api') or ''):
        x = abre(fo['api'])[0]
        # a resposta tem de ser do recorte citado: a variável, a faixa de idade e "Total" no resto
        nomes = [liso(n) for k in x['resultados'][0]['classificacoes'] for n in k['categoria'].values()]
        faixa = re.search(r'0 a 3 anos|15 anos ou mais', fo['trecho'])[0]
        certo = len(x['resultados']) == 1 and liso(x['variavel']).startswith(liso(re.split(r' das | · ', fo['trecho'])[0])) and all(n in ('total', liso(faixa)) for n in nomes) and faixa in x['variavel'] + ' '.join(nomes)
        return [(f['periodo'], f['valor'], numero(x['resultados'][0]['series'][0]['serie'].get(f['periodo'])) if certo else None)]
    return []
