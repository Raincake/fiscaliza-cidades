"""Conferência de Segurança: refaz os números na SSP-SP, no DATASUS, no IBGE e no Tesouro.

Não usa o programa de coleta. Caminhos diferentes dos citados nas fichas:
  · SSP-SP: lê a planilha que a página exporta (ExportarMensal) e soma os meses; furtos, roubos e veículos são
    comparados também com a tabela anual (OcorrenciasAnuais), que é outra consulta da SSP;
  · mortes por agressão: pede ao TabNet todas as causas, por categoria da CID, e soma X85 a Y09;
  · guarda municipal: lê a MUNIC em _brutos/seguranca/;
  · despesa: além da linha da função, soma as subfunções da DCA.
A SSP-SP só tem cidades de São Paulo: em outro estado, as fichas dela ficam "à mão"."""
import html, io, os, re, time, unicodedata, urllib.parse, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from xml.etree import ElementTree as X

from conferir_fontes import RAIZ, abre, tesouro

SSP = 'https://www.ssp.sp.gov.br/v1/'
TABNET = 'http://tabnet.datasus.gov.br/cgi/'
MESES = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split()
guarda = {}


def baixa(url, corpo=None, tipo=None):
    chave = (url, corpo)
    if chave not in guarda:
        for t in range(5):
            try:
                cab = {'User-Agent': 'Mozilla/5.0', **({'Content-Type': tipo} if tipo else {})}
                guarda[chave] = urllib.request.urlopen(urllib.request.Request(url, corpo, headers=cab), timeout=180).read()
                break
            except Exception as e:
                if t == 4:
                    raise SystemExit(f'fonte fora do ar: {url}\n{e}')
                time.sleep(2 + 2 * t)
    return guarda[chave]


def limpo(s):
    s = unicodedata.normalize('NFD', html.unescape(str(s))).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\W+', ' ', re.sub(r'\(\d\)', '', s)).strip()


def nome_oficial(c):
    """Nome do município no cadastro do IBGE, pelo código."""
    return abre(f'https://servicodados.ibge.gov.br/api/v1/localidades/municipios/{c["ibge"]}')['nome']


def linhas(arquivo, aba=None):
    """Linhas de uma planilha xlsx, como {coluna: texto}. Sem aba, lê a primeira."""
    z = zipfile.ZipFile(arquivo)
    textos = []
    if 'xl/sharedStrings.xml' in z.namelist():
        textos = [''.join(t.text or '' for t in s.iter() if t.tag.endswith('}t')) for s in X.fromstring(z.read('xl/sharedStrings.xml'))]
    alvo = {r.get('Id'): r.get('Target') for r in X.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
    abas = [(s.get('name'), next(v for k, v in s.items() if k.endswith('}id'))) for s in X.fromstring(z.read('xl/workbook.xml')).iter() if s.tag.endswith('}sheet')]
    ident = next(i for n, i in abas if aba is None or limpo(n) == limpo(aba))
    for _, r in X.iterparse(z.open('xl/' + alvo[ident].replace('/xl/', ''))):
        if not r.tag.endswith('}row'):
            continue
        d = {}
        for cel in r:
            v = next((i.text for i in cel if i.tag.endswith('}v')), None)
            if cel.get('t') == 'inlineStr':
                v = ''.join(t.text or '' for t in cel.iter() if t.tag.endswith('}t'))
            if v is not None:
                d[re.sub(r'\d', '', cel.get('r'))] = textos[int(v)] if cel.get('t') == 's' else v
        r.clear()
        yield d


# ---------- SSP-SP ----------

def codigo_ssp(c):
    lista = abre(SSP + 'Municipios/RecuperaMunicipios')['data']
    achei = [m['codMunicipio'] for m in lista if limpo(m['nome']) == limpo(nome_oficial(c))]
    if len(achei) != 1:
        raise SystemExit(f'SSP-SP: não achei {nome_oficial(c)} na lista de municípios')
    return achei[0]


def ssp_ano(ano, grupo, cod):
    """{natureza: [12 meses]}, da planilha exportada."""
    q = urllib.parse.urlencode({'ano': ano, 'grupoDelito': grupo, 'tipoGrupo': 'MUNICÍPIO', 'idGrupo': cod})
    L = list(linhas(io.BytesIO(baixa(SSP + 'OcorrenciasMensais/ExportarMensal?' + q))))
    col = {limpo(v): k for k, v in L[0].items()}
    return {limpo(l['A']): [int(str(l.get(col[m], '0')).replace('.', '') or 0) for m in MESES] for l in L[1:] if l.get('A') and len(l) > 12}


def ssp_anual(cod):
    return {str(a['ano']): a for a in abre(SSP + f'OcorrenciasAnuais/recuperaDadosMunicipio?idMunicipio={cod}')['data']}


def confere_ssp(f, c):
    fo, cod = f['fonte'], codigo_ssp(c)
    grupo = re.search(r'grupoDelito=(\d+)', fo['url'])[1]
    nomes = [limpo(p) for p in re.findall(r'(?:^|, mais )(.+?)(?: ·|,)', fo['trecho'])]
    soma_meses = 'soma de janeiro' in fo['trecho']
    S = f.get('serie') or [f]
    anos = sorted({s['periodo'][:4] for s in S})
    with ThreadPoolExecutor(4) as t:
        dados = dict(zip(anos, t.map(lambda a: ssp_ano(a, grupo, cod), anos)))

    def valor(periodo, naturezas):
        ano, mes = periodo[:4], int(periodo[5:7] or 0)
        v = [dados[ano].get(n) for n in naturezas]
        if None in v:
            return None
        corte = slice(0, 12) if not mes else slice(0, mes) if soma_meses else slice(mes - 1, mes)
        return sum(sum(x[corte]) for x in v)
    r = [(s['periodo'], s['valor'], valor(s['periodo'], nomes)) for s in S]
    r.append((f['periodo'], f['valor'], valor(f['periodo'], nomes)))
    for p in fo.get('partes') or []:
        r.append((f"{f['periodo']}, {p['nome']}", p['valor'], valor(f['periodo'], [limpo(p['trecho'].split(' · ')[0])])))
    campo = {('total de roubo outros',): 'roubo', ('furto outros',): 'furto', ('furto de veiculo', 'roubo de veiculo'): 'frv'}.get(tuple(sorted(nomes)))
    if campo:  # segunda consulta: a tabela anual da SSP
        anual = ssp_anual(cod)
        r += [(s['periodo'] + ', tabela anual', s['valor'], anual[s['periodo']][campo]) for s in S if len(s['periodo']) == 4 and s['periodo'] in anual]
    return r


# ---------- DATASUS ----------

def sim(c, inicio, fim):
    """{ano: mortes de moradores} por causas externas entre duas categorias da CID-10, por ano do óbito.
    Pede a tabela inteira (categoria nas linhas, ano nas colunas) e soma aqui. Ano em prévia fica fora."""
    tabela = f'sim/cnv/ext10{c["uf"].lower()}.def'
    form = baixa(TABNET + 'deftohtm.exe?' + tabela).decode('latin1')
    campos = {html.unescape(m[1]): [(html.unescape(v), html.unescape(n).strip()) for v, n in re.findall(r'<option[^>]*value="([^"]*)"[^>]*>([^<]*)', m[2], re.I)]
              for m in re.finditer(r'<select[^>]*\bname="([^"]+)"[^>]*>(.*?)</select>', form, re.S | re.I)}
    finais = re.search(r'Dados finais dispon\S+ at\S+ (\d{4})', html.unescape(form))
    if not finais:
        raise SystemExit(f'TabNet, {tabela}: a nota não diz até que ano o dado é final')
    cidade = [v for v, n in campos['SMunicípio'] if n.startswith(c['ibge'][:6])]
    if len(cidade) != 1:
        raise SystemExit(f'TabNet, {tabela}: a cidade {c["ibge"]} não está na lista')
    pede = lambda campo, nome: next(v for v, n in campos[campo] if limpo(n) == limpo(nome))
    arquivos = [(v, n) for v, n in campos['Arquivos'] if int(n) <= int(finais[1])]
    corpo = [('Linha', pede('Linha', 'Categoria CID10')), ('Coluna', pede('Coluna', 'Ano do Óbito')), ('Incremento', pede('Incremento', 'Óbitos p/Residênc'))]
    corpo += [('Arquivos', v) for v, _ in arquivos] + [('SMunicípio', cidade[0]), ('formato', 'prn'), ('mostre', 'Mostra')]
    pagina = baixa(TABNET + 'tabcgi.exe?' + tabela, urllib.parse.urlencode(corpo, encoding='latin1').encode()).decode('latin1')
    m = re.search(r'<pre>(.*?)(</pre>|$)', pagina, re.S | re.I)
    L = [[x.strip().strip('"') for x in l.split(';')] for l in html.unescape(re.sub('<[^>]+>', '', m[1] if m else '')).splitlines() if ';' in l]
    if not L:
        raise SystemExit(f'TabNet, {tabela}: resposta sem tabela')
    n = lambda v: int(v.replace('.', '')) if v not in ('-', '') else 0
    total = {a: 0 for _, a in arquivos}
    for l in L[1:]:
        if re.match(r'[A-Z]\d\d', l[0]) and inicio <= l[0][:3] <= fim:
            for a, v in zip(L[0][1:], l[1:]):
                if a in total:
                    total[a] += n(v)
    return total


# ---------- IBGE e Tesouro ----------

def munic(f, c):
    ano = re.search(r'MUNIC (\d{4})', f['fonte']['titulo'])[1]
    aba, coluna = re.search(r'aba (.+?), linha', f['fonte']['trecho'])[1], re.search(r'coluna (\w+)', f['fonte']['trecho'])[1]
    arq = os.path.join(RAIZ, '_brutos', 'seguranca', f'munic-{ano}.xlsx')
    if not os.path.exists(arq):
        raise SystemExit(f'Falta a planilha da MUNIC {ano}. Baixe {f["fonte"]["url"]} e guarde em {arq}')
    chave = (arq, aba, c['ibge'])
    if chave not in guarda:
        cab = None
        for l in linhas(arq, aba):
            if cab is None:
                cab = l
            elif c['ibge'] in [str(v).split('.')[0] for v in list(l.values())[:3]]:
                guarda[chave] = {cab[k]: v for k, v in l.items() if k in cab}
                break
    v = guarda.get(chave, {}).get(coluna)
    return [(f['periodo'], f['valor'], float(v) if re.fullmatch(r'\d+(\.0)?', str(v)) else None)]


def dca(f, c):
    """Despesa por função: a linha citada e, se for a função inteira, a soma das subfunções dela."""
    conta, coluna = f['fonte']['trecho'].rsplit(' · ', 1)
    r = []
    for s in f.get('serie') or [f]:
        itens = [i for i in tesouro('dca', an_exercicio=s['periodo'], id_ente=c['ibge'], no_anexo='DCA-Anexo I-E') if i['coluna'] == coluna]
        v = [i['valor'] for i in itens if limpo(i['conta']) == limpo(conta)]
        r.append((s['periodo'], s['valor'], v[0] if len(v) == 1 else None))
        m = re.match(r'(\d\d) - ', conta)
        partes = [i['valor'] for i in itens if m and re.match(rf'({m[1]}\.\d|FU{m[1]} )', i['conta'])]
        if partes:
            r.append((s['periodo'] + ', soma das subfunções', s['valor'], round(sum(partes), 2)))
    if f.get('serie'):
        r.append((f['periodo'], f['valor'], next((x[2] for x in r if x[0] == f['periodo']), None)))
    return r


def confere(f, c):
    url = f['fonte'].get('url') or ''
    if 'ssp.sp.gov.br' in url:
        return confere_ssp(f, c) if c['uf'] == 'SP' else []
    if 'sim/cnv/ext10' in url:
        t = sim(c, 'X85', 'Y09')
        return [(s['periodo'], s['valor'], t.get(s['periodo'])) for s in (f.get('serie') or []) + [f]]
    if 'MUNIC' in f['fonte'].get('titulo', ''):
        return munic(f, c)
    if '/dca?' in url:
        return dca(f, c)
    return []
