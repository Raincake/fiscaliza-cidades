"""Conferência de Governança regional: TCE-SP, Tesouro, MUNIC, regiões metropolitanas, REGIC e lei estadual, lidos de novo.

Não usa o programa de coleta. Os arquivos grandes ficam em _brutos/regional/.
Consórcio público é achado por uma rede mais larga que o nome: modalidades 71 a 74, a palavra "consórcio" e todos os CNPJs
que algum município do Brasil informou ao IBGE como consórcio (MUNIC). A natureza jurídica decide quem entra na conta.
O TCE-SP só cobre São Paulo: em outra UF, essas fichas ficam à mão."""
import csv, html, io, json, os, re, time, unicodedata, urllib.request, zipfile
from xml.etree import ElementTree as X

from conferir_fontes import RAIZ, abre, tesouro

PASTA = os.path.join(RAIZ, '_brutos', 'regional')
M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
TCE = 'https://transparencia.tce.sp.gov.br/'
PUBLICOS = {'1210', '1228'}  # natureza jurídica: consórcio público de direito público e de direito privado
guarda = {}


def uma_vez(funcao):
    def g(*a):
        if (funcao.__name__, a) not in guarda:
            guarda[funcao.__name__, a] = funcao(*a)
        return guarda[funcao.__name__, a]
    return g


def liso(s):
    return re.sub(r'\W+', ' ', unicodedata.normalize('NFD', html.unescape(str(s))).encode('ascii', 'ignore').decode().lower()).strip()


def reais(v):
    return float(v.replace('.', '').replace(',', '.'))


def arquivo(padrao, endereco):
    achado = [n for n in sorted(os.listdir(PASTA)) if re.fullmatch(padrao, n)] if os.path.isdir(PASTA) else []
    if not achado:
        raise SystemExit(f'Falta um arquivo em {PASTA}. Baixe de {endereco} e guarde com o nome original.')
    return os.path.join(PASTA, achado[-1])


# ---------- planilhas ----------

def folha(dados, aba):
    """Linhas {coluna: texto} de uma aba de .xlsx."""
    z = zipfile.ZipFile(dados)
    rel = {r.get('Id'): r.get('Target') for r in X.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
    alvo = next(rel[s.get(R + 'id')] for s in X.fromstring(z.read('xl/workbook.xml')).iter(M + 'sheet') if liso(aba) in liso(s.get('name')))
    textos = [''.join(t.text or '' for t in si.iter(M + 't')) for si in X.fromstring(z.read('xl/sharedStrings.xml'))]
    for _, l in X.iterparse(z.open('xl/' + alvo.lstrip('/').replace('xl/', ''))):
        if l.tag == M + 'row':
            cel = {}
            for k in l.iter(M + 'c'):
                v = k.find(M + 'v')
                if v is not None:
                    cel[re.sub(r'\d', '', k.get('r'))] = textos[int(v.text)] if k.get('t') == 's' else v.text
            l.clear()
            yield cel


@uma_vez
def munic(ano, aba):
    """{código do município: {pergunta: resposta}}"""
    cab, r = None, {}
    caminho = arquivo(rf'Base_MUNIC_{ano}\w*\.xlsx', f'https://ftp.ibge.gov.br/Perfil_Municipios/{ano}/Base_de_Dados/')
    for l in folha(caminho, aba):
        if cab is None:
            cab = l
            continue
        linha = {cab[k]: v for k, v in l.items() if k in cab}
        cod = next((v for k, v in linha.items() if re.sub(r'[\W_]', '', k).lower() in ('codmun', 'codmunic', 'codmunicipio')), '')
        r[cod.split('.')[0]] = linha
    return r


@uma_vez
def cnpjs_do_pais():
    """Todo CNPJ que algum município informou ao IBGE como o do seu consórcio público."""
    r = set()
    for ano in ('2019', '2025'):
        for linha in munic(ano, 'Articulação').values():
            for k, v in linha.items():
                n = re.sub(r'\D', '', str(v).split('.')[0])
                if re.fullmatch(r'MART\d{3,4}2', k) and 11 <= len(n) <= 14:
                    r.add(n.zfill(14))
    return r


@uma_vez
def regiao(ibge):
    """Municípios das regiões metropolitanas do município: (código, nome da região, {códigos})."""
    raiz = X.fromstring(zipfile.ZipFile(arquivo(r'Composicao_RM_.*\.ods', 'https://geoftp.ibge.gov.br/organizacao_do_territorio/estrutura_territorial/municipios_por_regioes_metropolitanas/')).read('content.xml'))
    T = '{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
    linhas, cab = [], None
    for l in raiz.iter(T + 'table-row'):
        cel = []
        for c in l:
            n = int(c.get(T + 'number-columns-repeated') or 1)
            if n < 50:
                cel += [''.join(c.itertext()).strip()] * n
        if 'COD_MUN' in cel:
            cab = cel
        elif cab and any(cel):
            linhas.append(dict(zip(cab, cel)))
    cats = {l['COD_CATMETROPOL']: l['NOME_CATMETROPOL'] for l in linhas if l.get('COD_MUN') == ibge and 'COD_CATMETROPOL' in l}
    return [(k, n, {l['COD_MUN'] for l in linhas if l.get('COD_CATMETROPOL') == k}) for k, n in cats.items()]


def da_ficha(f, ibge):
    """A região citada na ficha, pelo nome."""
    r = regiao(ibge)
    return next((x for x in r if liso(x[1]) in liso(f['afirmacao'])), r[0] if len(r) == 1 else None)


@uma_vez
def regic(ibge):
    z = zipfile.ZipFile(arquivo(r'REGIC2018_Municipios_Ligacoes.*\.zip', 'https://geoftp.ibge.gov.br/organizacao_do_territorio/divisao_regional/regioes_de_influencia_das_cidades/'))
    cab, r = None, []
    for l in folha(io.BytesIO(z.read(next(n for n in z.namelist() if 'Ligacoes_entre' in n and n.endswith('.xlsx')))), 'BD_LIG'):
        if cab is None:
            cab = {v: k for k, v in l.items()}
        elif l.get(cab['MUN_ORIGEM']) == ibge:
            r.append({n: l.get(k) for n, k in cab.items()})
    return r


# ---------- TCE-SP ----------

@uma_vez
def natureza(cnpj):
    """Código da natureza jurídica no cadastro da Receita, por duas cópias abertas."""
    for url in (f'https://minhareceita.org/{cnpj}', f'https://brasilapi.com.br/api/cnpj/v1/{cnpj}'):
        for t in range(3):
            try:
                return str(json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())['codigo_natureza_juridica'])
            except Exception:
                time.sleep(1 + t)
    raise SystemExit(f'não consegui ler a natureza jurídica do CNPJ {cnpj}')


@uma_vez
def pagos(cidade, ano):
    """({(cnpj, elemento): pago}, pago por rateio): só "Valor Pago" a consórcio público, em todos os órgãos da cidade."""
    z = zipfile.ZipFile(arquivo(rf'despesas-{cidade}-{ano}\.zip', f'{TCE}sites/default/files/csv/despesas-{cidade}-{ano}.zip'))
    soma, olhar, rateio = {}, set(), 0
    for l in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), 'latin1'), delimiter=';'):
        if l['tp_despesa'] != 'Valor Pago':
            continue
        doc, v = re.search(r'\d{14}', l['identificador_despesa'] or ''), reais(l['vl_despesa'])
        if re.match(r'\d\d7[1-4]', l['ds_elemento']):
            rateio += v
        if not doc:
            continue
        doc = doc[0]
        soma[doc, l['ds_elemento'][:8]] = soma.get((doc, l['ds_elemento'][:8]), 0) + v
        if re.match(r'\d\d7[1-4]', l['ds_elemento']) or 'consorcio' in liso(l['ds_despesa']) or doc in cnpjs_do_pais():
            olhar.add(doc)
    publicos = {d for d in olhar if natureza(d) in PUBLICOS}
    return {k: round(v, 2) for k, v in soma.items() if k[0] in publicos and round(v, 2)}, round(rateio, 2)


@uma_vez
def pagos_api(cidade, ano, cnpjs):
    """A mesma conta pela consulta mês a mês do portal, que é outro caminho."""
    total = 0
    for mes in range(1, 13):
        for l in abre(f'{TCE}api/json/despesas/{cidade}/{ano}/{mes}'):
            if l['evento'] == 'Valor Pago' and any(c in l['id_fornecedor'] for c in cnpjs):
                total += reais(l['vl_despesa'])
    return round(total, 2)


# ---------- Tesouro ----------

def dca(ibge, ano, anexo, conta, coluna):
    """Soma das linhas cuja conta casa com o padrão. Sem linha, vale 0 só se o anexo do ano existe."""
    itens = tesouro('dca', an_exercicio=ano, id_ente=ibge, no_anexo=anexo)
    return round(sum(i['valor'] for i in itens if re.match(conta, i['conta']) and re.fullmatch(coluna, i['coluna'])), 2) if itens else None


# ---------- comparação ----------

def serie(f, conta):
    return [(s['periodo'], s['valor'], conta(s['periodo'])) for s in f.get('serie') or []] + [(f['periodo'] + ', valor do cartão', f['valor'], conta(f['periodo']))]


def confere(f, c):
    i, id_, partes = c['ibge'], f['id'], f['fonte'].get('partes') or []
    if id_ == 'reg_consorcio_pago':
        if c['uf'] != 'SP':
            return []
        r = serie(f, lambda a: round(sum(pagos(c['cidade'], a)[0].values()), 2))
        d = dict(pagos(c['cidade'], f['periodo'])[0])
        for p in partes:
            r.append(('parte: ' + p['nome'], p['valor'], d.pop((re.search(r'CNPJ (\d{14})', p['trecho'])[1], re.search(r'ds_elemento "(\d{8})', p['trecho'])[1]), None)))
        r += [(f'consórcio público fora da ficha: {k}', None, v) for k, v in d.items()]
        todos = tuple(sorted({k[0] for s in f['serie'] for k in pagos(c['cidade'], s['periodo'])[0]}))
        return r + [(f['periodo'] + ', pela consulta mensal do TCE-SP', f['valor'], pagos_api(c['cidade'], f['periodo'], todos))]
    if id_ in ('reg_rateio_pago', 'reg_rateio_anteriores'):
        modalidade = r'\d\.\d\.7[1-4]\.00\.00'
        if id_ == 'reg_rateio_anteriores':
            return serie(f, lambda a: dca(i, a, 'DCA-Anexo I-F', modalidade, 'Restos a Pagar (Não )?Processados Pagos'))
        r = serie(f, lambda a: dca(i, a, 'DCA-Anexo I-D', modalidade, 'Despesas Pagas'))
        if c['uf'] == 'SP':  # segundo documento
            r += [(s['periodo'] + ', mesmas modalidades no TCE-SP', s['valor'], pagos(c['cidade'], s['periodo'])[1]) for s in f['serie']]
        return r
    if id_ in ('reg_convenios_estado', 'reg_convenios_uniao'):
        corrente, capital = (r'1\.7\.2\.4\.00', r'2\.4\.2\.2\.00') if id_.endswith('estado') else (r'1\.7\.1\.7\.00', r'2\.4\.1\.4\.00')
        v = lambda a, conta: dca(i, a, 'DCA-Anexo I-C', conta, 'Receitas Brutas Realizadas')
        r = serie(f, lambda a: v(a, f'{corrente}|{capital}'))
        return r + [('parte: ' + p['nome'], p['valor'], v(f['periodo'], capital if '(capital)' in p['nome'] else corrente)) for p in partes]
    if id_ == 'reg_consorcio_areas':
        def areas(a):
            l = munic(a, 'Articulação')[i]
            return 0 if l.get('MART01A') == 'Não' else sum(l.get(f'MART{n:02}') == 'Sim' for n in range(1, 13))
        return serie(f, areas)
    if id_ in ('reg_conselho_cidade_reunioes', 'reg_conselho_ambiente_reunioes'):
        aba, campo = ('Legislação', 'MLEG25') if 'cidade' in id_ else ('Meio ambiente', 'MMAM12')
        v = munic(f['periodo'], aba)[i].get(campo, '')
        return serie(f, lambda a: float(v) if re.fullmatch(r'[\d.]+', v) else None)
    if id_ in ('reg_rm_municipios', 'reg_rm_populacao', 'reg_saude_alta_regiao', 'reg_ensino_regiao'):
        rm = da_ficha(f, i) or (None, '', set())
        if id_ == 'reg_rm_municipios':
            return serie(f, lambda a: len(rm[2]))
        if id_ == 'reg_rm_populacao':
            s = abre(f'https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/{f["periodo"]}/variaveis/9324?localidades=N6%5BN3%5B{i[:2]}%5D%5D')[0]['resultados'][0]['series']
            pop = {x['localidade']['id']: int(x['serie'][f['periodo']]) for x in s}
            fora = rm[2] - set(pop)  # região que passa de um estado para outro
            if fora:
                s = abre(f'https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/{f["periodo"]}/variaveis/9324?localidades=N6%5B{",".join(sorted(fora))}%5D')[0]['resultados'][0]['series']
                pop.update({x['localidade']['id']: int(x['serie'][f['periodo']]) for x in s})
            total = sum(pop[m] for m in rm[2])
            return [(f['periodo'], f['valor'], round(pop[i] / total * 100, 2))] + [('parte: ' + p['nome'], p['valor'], pop[i] if 'da cidade' in p['nome'] else total) for p in partes]
        q = 'Q4' if 'saude' in id_ else 'Q5'
        d = {l['MUN_DESTINO']: float(l[q] or 0) for l in regic(i)}
        r = [(f['periodo'], f['valor'], round(sum(v for m, v in d.items() if m in rm[2]), 2)), ('todos os destinos somam 100', 100, round(sum(d.values()), 2))]
        for p in partes:
            m = re.search(r'MUN_DESTINO (\d+)', p['trecho'])[1]
            r += [('parte: ' + p['nome'], p['valor'], round(d.pop(m, 0), 2)), (p['nome'] + ' fica na região', int(p['na_regiao']), int(m in rm[2]))]
        return r + [(f'destino fora da ficha: {m}', None, v) for m, v in d.items() if v]
    if id_ == 'reg_conselho_prefeituras' and 'al.sp.gov.br' in f['fonte']['url']:
        url = f['fonte']['url']
        if url not in guarda:
            t = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read().decode('latin1')
            guarda[url] = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)))
        lista = re.search(r'Integram a Região .*? os Municípios de: (.*?)\.', guarda[url])[1]
        nomes = re.split(r', | e (?=[A-ZÁÉÍÓÚ])', lista)
        rm = da_ficha(f, i)
        frases = re.findall(r'"([^"]+)"', f['fonte']['trecho'])
        return [(f['periodo'], f['valor'], len(nomes)), ('mesma quantidade na lista do IBGE', f['valor'], len(rm[2]) if rm else None),
                ('a cidade está no art. 3º', 1, int(liso(c['nome']) in map(liso, nomes)))] + [(f'trecho citado existe na lei: {x[:40]}…', 1, int(liso(x) in liso(guarda[url]))) for x in frases]
    if id_.startswith('reg_') and f.get('verificado_por', '').startswith('Claude'):
        return []
    return None
