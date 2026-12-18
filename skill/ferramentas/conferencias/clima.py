"""Conferência de Meio ambiente e clima: refaz os números nas fontes, sem usar o programa de coleta.

  · Inventário Florestal de SP: lê a tabela do PDF com o pdftotext. Sem esse leitor, ou em outro estado, a ficha fica "à mão";
  · INPE, PRODES: baixa o arquivo do painel e soma os períodos da cidade; a área vem do IBGE;
  · INPE, Queimadas: conta as linhas dos arquivos anuais (usa _brutos/clima/ se já estiverem lá);
  · Atlas de Desastres: lê a base em _brutos/clima/ e conta duas vezes, pela coluna do código e pelo código dentro do protocolo;
  · CEMADEN: conta as estações da lista, sem repetir identificação;
  · ANA: soma os dias da estação, conta os dias medidos e vê se faltou ou sobrou algum ano na série;
  · CETESB: lê a tabela do litoral inteiro e compara também com as outras duas tabelas que ela publica;
  · Tesouro: a linha citada e, na função inteira, a soma das subfunções."""
import csv, datetime, io, os, re, shutil, subprocess, time, unicodedata, urllib.parse, urllib.request, zipfile
from xml.etree import ElementTree as X

from conferir_fontes import RAIZ, abre, tesouro

BRUTOS = os.path.join(RAIZ, '_brutos', 'clima')
DIAS_MINIMOS = 350
guarda = {}


def lembra(chave, faz):
    if chave not in guarda:
        guarda[chave] = faz()
    return guarda[chave]


def baixa(url):
    def faz():
        for t in range(6):
            try:
                return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=300).read()
            except Exception as e:
                if t == 5:
                    raise SystemExit(f'fonte fora do ar: {url}\n{e}')
                time.sleep(3 + 5 * t)
    return lembra(url, faz)


def bruto(url, obrigatorio=False):
    """Arquivo grande: usa o de _brutos/clima/ se existir."""
    arq = os.path.join(BRUTOS, urllib.parse.unquote(url.rsplit('/', 1)[1]))
    if os.path.exists(arq):
        with open(arq, 'rb') as a:
            return a.read()
    if obrigatorio:
        raise SystemExit(f'Falta um arquivo grande. Baixe {url} e guarde em {arq}')
    return baixa(url)


def limpo(s):
    s = unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().upper()
    return re.sub(r'[^A-Z0-9]+', ' ', s).strip()


def lugar(c):
    """(cidade, estado) como no cadastro do IBGE, pelo código."""
    m = abre(f'https://servicodados.ibge.gov.br/api/v1/localidades/municipios/{c["ibge"]}')
    uf = abre(f'https://servicodados.ibge.gov.br/api/v1/localidades/estados/{c["ibge"][:2]}')
    return limpo(m['nome']), limpo(uf['nome'])


def com_serie(f, valores, vazio=None):
    """Compara a série inteira e o valor principal com {período: valor}."""
    return [(s['periodo'], s['valor'], valores.get(s['periodo'], vazio)) for s in (f.get('serie') or []) + [f]]


# ---------- Inventário Florestal (SP) ----------

def inventario(f, c):
    if c['uf'] != 'SP' or not shutil.which('pdftotext'):
        return []
    url = f['fonte']['url']
    texto = lembra(('pdf', url), lambda: subprocess.run(['pdftotext', '-layout', '-', '-'], input=bruto(url), capture_output=True).stdout.decode('utf8', 'ignore'))

    def hectares(v):  # a tabela perde o zero do fim: "7.93" é 7.930
        inteiro, _, resto = v.partition('.')
        return int(inteiro + (resto.ljust(3, '0') if resto else ''))
    achei = [m for m in re.finditer(r'^\s*(\S.*?)\s{2,}([\d.]+)\s+([\d.]+)\s+([\d,]+)\s*$', texto, re.M) if limpo(m[1]) == lugar(c)[0]]
    if len(achei) != 1:
        return [(f['periodo'], f['valor'], None)]
    superficie, nativa, pct = hectares(achei[0][2]), hectares(achei[0][3]), float(achei[0][4].replace(',', '.'))
    r = [(f['periodo'] + ', coluna do percentual', f['valor'], pct), (f['periodo'] + ', conta refeita', f['valor'], round(nativa / superficie * 100, 1))]
    return r + [(p['nome'], p['valor'], superficie if 'uperf' in p['nome'] else nativa) for p in f['fonte'].get('partes') or []]


# ---------- INPE: PRODES e focos ----------

def prodes(f, c):
    """[(ano inicial, ano final, km²)] de todos os biomas citados na ficha."""
    citados = ' '.join([f['fonte']['url'], f['fonte'].get('trecho', '')] + [p.get('url', '') for p in f['fonte'].get('partes') or []])
    saida = []
    for base, bioma in sorted(set(re.findall(r'(https://\S+?/files)/data/(prodes_\w+)\.json', citados))):
        nomes = next(l for l in abre(f'{base}/config/loinames/{bioma}.json')['lois'] if l['name'] == 'mun')
        gid = [l['gid'] for l in nomes['loinames'] if str(l.get('codibge')) == c['ibge']]
        if len(gid) != 1:
            return None
        for p in abre(f'{base}/data/{bioma}.json')['periods']:
            area = sum(a['area'] for x in p['features'] if x['loi'] == nomes['gid'] and x['loiname'] == gid[0] for a in x['areas'])
            saida.append((p['startDate']['year'], p['endDate']['year'], area))
    return saida


def confere_prodes(f, c):
    P = prodes(f, c)
    if not P:
        return [(f['periodo'], f['valor'], None)]
    if f['unidade'] == '%':
        area = next(p for p in f['fonte']['partes'] if p.get('api'))
        s = abre(area['api'])[0]['resultados'][0]['series'][0]['serie']
        km2 = float(s[max(k for k, v in s.items() if re.fullmatch(r'[\d.]+', str(v)))])
        total = sum(a for _, _, a in P)
        r = [(p['nome'], p['valor'], km2 if p is area else round(total, 4)) for p in f['fonte']['partes']]
        return r + [(f['periodo'], f['valor'], round(total / km2 * 100, 2))]
    inicio = re.search(r'começam em (\d{4})', f['fonte']['trecho'])
    anos = {str(b) for _, b, _ in P}
    if inicio:  # soma desde o mapa inicial
        return com_serie(f, {a: round(sum(x for i, b, x in P if i >= int(inicio[1]) and b <= int(a)) * 100, 2) for a in anos})
    return com_serie(f, {a: round(sum(x for _, b, x in P if str(b) == a) * 100, 2) for a in anos})


def focos(f, c):
    cidade, estado = lugar(c)

    def conta(ano):
        def faz():
            n = {}
            z = zipfile.ZipFile(io.BytesIO(bruto(re.sub(r'\d{4}(?=\.zip$)', ano, f['fonte']['url']))))
            for nome in z.namelist():
                if nome.lower().endswith('.csv'):
                    for l in csv.DictReader(io.TextIOWrapper(z.open(nome), 'utf8')):
                        k = (l['municipio'], l['estado'])
                        n[k] = n.get(k, 0) + 1
            return n
        return sum(v for k, v in lembra(('focos', ano), faz).items() if limpo(k[0]) == cidade and limpo(k[1]) == estado)
    return com_serie(f, {s['periodo']: conta(s['periodo']) for s in (f.get('serie') or []) + [f]})


# ---------- Atlas de Desastres ----------

def desastres(f, c):
    def faz():  # há quebra de linha dentro dos campos: só o leitor de CSV separa as linhas direito
        csv.field_size_limit(10 ** 8)
        return list(csv.DictReader(io.StringIO(bruto(f['fonte']['url'], True).decode('latin1'), newline=''), delimiter=';'))
    base = lembra('atlas', faz)
    cortes = [('coluna do código', [l for l in base if (l['Cod_IBGE_Mun'] or '').strip() == c['ibge']]),
              ('código no protocolo', [l for l in base if f'-{c["ibge"]}-' in (l['Protocolo_S2iD'] or '')])]
    n = lambda v: float((v or '0').strip().replace('.', '').replace(',', '.') or 0)
    ano = lambda l: l['Data_Evento'].strip()[-4:]
    trecho, r = f['fonte']['trecho'], []
    for nome, L in cortes:
        if 'Data_Evento' in trecho:
            por_ano = {}
            for l in L:
                por_ano[ano(l)] = por_ano.get(ano(l), 0) + 1
            r += [(f'{p}, {nome}', v, x) for p, v, x in com_serie(f, por_ano, 0)]
            r.append((f'registros fora da série, {nome}', 0, len(L) - sum(por_ano.get(s['periodo'], 0) for s in f['serie'])))
            continue
        if 'Status' in trecho:
            v = sum(1 for l in L if l['Status'].strip() == 'Reconhecido')
        elif 'DH_' in trecho:
            v = sum(n(l[k]) for l in L for k in re.findall(r'DH_[A-Z_]+', trecho))
        else:
            v = len(L)
        r.append((f'{f["periodo"]}, {nome}', f['valor'], v))
    return r


# ---------- CEMADEN e ANA ----------

def cemaden(f, c):
    L = [e for e in abre(f['fonte']['url']) if str(e.get('codibge')) == c['ibge']]
    return [(f['periodo'], f['valor'], len({e['idestacao'] for e in L}))]


def chuva(f, c):
    """Mês já revisado pela ANA (nível 2) vale mais que o bruto (nível 1). Dia sem leitura não entra como zero."""
    estacao = re.search(r'codEstacao=(\d+)', f['fonte']['url'])[1]
    meses = {}
    for linha in X.fromstring(baixa(f['fonte']['url'])).iter('SerieHistorica'):
        campo = {x.tag: (x.text or '').strip() for x in linha}
        if campo.get('EstacaoCodigo', '').lstrip('0') != estacao.lstrip('0'):
            continue
        a, m = int(campo['DataHora'][:4]), int(campo['DataHora'][5:7])
        ultimo = (datetime.date(a + m // 12, m % 12 + 1, 1) - datetime.timedelta(1)).day
        dias = [float(campo[f'Chuva{d:02d}']) for d in range(1, ultimo + 1) if campo.get(f'Chuva{d:02d}')]
        nivel = int(campo['NivelConsistencia'])
        if nivel > meses.get((a, m), (0,))[0]:
            meses[a, m] = (nivel, dias)
    total, medidos = {}, {}
    for a in {a for a, _ in meses}:
        doze = [meses[a, m][1] for m in range(1, 13) if (a, m) in meses]
        medidos[str(a)] = sum(map(len, doze))
        if len(doze) == 12 and medidos[str(a)] >= DIAS_MINIMOS:
            total[str(a)] = round(sum(map(sum, doze)), 1)
    r = com_serie(f, total)
    r.append(('anos na série', len(f.get('serie') or [f]), len(total)))
    dito = re.search(r'em (\d{4}) foram (\d+)', f.get('nota') or '')
    return r + ([(f'{dito[1]}, dias medidos', int(dito[2]), medidos.get(dito[1]))] if dito else [])


# ---------- CETESB (SP) ----------

def praias(f, c):
    if c['uf'] != 'SP':
        return []
    servico = re.match(r'(.+/Hosted/)([^/]+)', f['fonte']['url'])

    def tabela(nome):
        p = abre(f'{servico[1]}{nome}/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=false&resultRecordCount=2000&f=json')
        return [x['attributes'] for x in p['features'] if limpo(x['attributes']['municipio']) == lugar(c)[0]]
    alvo = {'OTIMA', 'BOA'} if 'ótima' in f['afirmacao'] else {'RUIM', 'PESSIMA'}

    def notas(L, ano):
        v = [limpo(p.get(f'ano_{ano}') or '') for p in L]
        v = [x for x in v if x in ('OTIMA', 'BOA', 'REGULAR', 'RUIM', 'PESSIMA')]
        return sum(x in alvo for x in v), len(v)
    pct = lambda L, ano: (lambda a, b: round(a / b * 100, 2) if b else None)(*notas(L, ano))
    atual, outra = tabela(servico[2]), tabela('classificacao_anual_balneabilidade_2005_2024')
    r = [(s['periodo'], s['valor'], pct(atual, s['periodo'])) for s in (f.get('serie') or []) + [f]]
    r += [(s['periodo'] + ', outra tabela', s['valor'], pct(outra, s['periodo'])) for s in f.get('serie') or [] if int(s['periodo']) <= 2024]
    ano = [{f'ano_{p["ano"]}': p['clas_anual']} for p in tabela('Balneabilidade_Praia') if str(p['ano']) == f['periodo'] and p['clas_anual']]
    if ano:  # a tabela que guarda as semanas
        r.append((f['periodo'] + ', tabela das semanas', f['valor'], pct(ano, f['periodo'])))
    bons, todos = notas(atual, f['periodo'])
    return r + [(p['nome'], p['valor'], todos if p['nome'] == 'Pontos com nota' else bons) for p in f['fonte'].get('partes') or []]


# ---------- Tesouro ----------

def dca(f, c):
    conta, coluna = f['fonte']['trecho'].rsplit(' · ', 1)
    codigo = conta.split(' - ')[0]
    r = []
    for s in (f.get('serie') or []) + [f]:
        itens = [i for i in tesouro('dca', an_exercicio=s['periodo'], id_ente=c['ibge'], no_anexo='DCA-Anexo I-E') if i['coluna'] == coluna]
        v = [i['valor'] for i in itens if i['conta'].split(' - ')[0].strip() == codigo]
        r.append((s['periodo'], s['valor'], v[0] if len(v) == 1 else None))
        partes = [i['valor'] for i in itens if re.match(rf'({codigo}\.\d|FU{codigo} )', i['conta'])]
        if '.' not in codigo and partes:
            r.append((s['periodo'] + ', soma das subfunções', s['valor'], round(sum(partes), 2)))
    return r


CAMINHOS = (('inventario-florestal', inventario), ('/prodes/', confere_prodes), ('/queimadas/', focos), ('atlasdigital', desastres),
            ('cemaden.gov.br', cemaden), ('HidroSerieHistorica', chuva), ('arcgis.cetesb', praias), ('/dca?', dca))


def confere(f, c):
    url = f['fonte'].get('url') or ''
    return next((faz(f, c) for parte, faz in CAMINHOS if parte in url), None)
