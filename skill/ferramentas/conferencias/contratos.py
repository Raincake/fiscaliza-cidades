"""Conferência de Licitações, contratos e obras: refaz os números no PNCP, no TCE-SP e no Obrasgov.

Não usa o programa de coleta. Pede sempre outro recorte da mesma fonte: no PNCP, o ano em dois semestres; no painel de
obras, o resumo por situação, filtrado pelo contratante; no Obrasgov, todas as obras "Em execução" do estado, filtradas
pelo CNPJ. O CNPJ da prefeitura vem do Tesouro. No pago por modalidade, o total do TCE-SP também tem de bater com o da DCA.
As licitações do TCE-SP somam mais de 1 GB: cada arquivo é lido, contado e apagado; fica só a contagem, na pasta temporária."""
import csv, datetime, http.cookiejar, io, json, os, re, shutil, subprocess, tempfile, time, unicodedata, urllib.parse, urllib.request, zipfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor

from conferir_fontes import RAIZ, abre, tesouro

PNCP = 'https://pncp.gov.br/api/consulta/v1/'
OBRASGOV = 'https://api-publica.obrasgov.gestao.gov.br/obras/projeto-investimento?'
PAINEL = 'https://paineldeobras.tce.sp.gov.br/'
TCE = 'https://transparencia.tce.sp.gov.br'
COMPRAS = {'ctr_compras': range(2, 10), 'ctr_diretas': (8, 9), 'ctr_pregoes': (6, 7)}
guarda = {}


def limpo(s):
    return unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper().strip()


def cnpj(ibge):
    if 'entes' not in guarda:
        r, n = {}, 0
        while True:
            d = abre(f'https://apidatalake.tesouro.gov.br/ords/siconfi/tt/entes?limit=5000&offset={n}')
            r.update({str(i['cod_ibge']): i['cnpj'] for i in d['items']})
            if not d.get('hasMore'):
                break
            n += len(d['items'])
        guarda['entes'] = r
    return guarda['entes'][ibge]


def pncp(caminho, **k):
    """Resposta vazia quer dizer nenhum registro. Muitos pedidos seguidos dão 429: espera e tenta de novo."""
    url = PNCP + caminho + '?' + urllib.parse.urlencode(k)
    if url not in guarda:
        for t in range(9):
            try:
                time.sleep(0.7)
                s = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read()
                guarda[url] = json.loads(s) if s.strip() else {'totalRegistros': 0, 'totalPaginas': 0, 'data': []}
                break
            except Exception as e:
                if t == 8:
                    raise SystemExit(f'fonte fora do ar: {url}\n{e}')
                time.sleep(5 + 5 * t)
    return guarda[url]


def semestres(ano):
    return ((ano + '0101', ano + '0630'), (ano + '0701', ano + '1231'))


def compras(ano, modalidades, c):
    n = 0
    for m in modalidades:
        for de, ate in semestres(ano):
            d = pncp('contratacoes/publicacao', pagina=1, tamanhoPagina=10, codigoModalidadeContratacao=m, cnpj=cnpj(c['ibge']), uf=c['uf'], codigoMunicipioIbge=c['ibge'], dataInicial=de, dataFinal=ate)
            if any(x['modalidadeId'] != m or x['orgaoEntidade']['cnpj'] != cnpj(c['ibge']) or x['dataPublicacaoPncp'][:4] != ano for x in d['data']):
                return None  # o portal ignorou um filtro
            n += d['totalRegistros']
    return n


def contratos(ano, c):
    """Contratos do ano, um por número de controle, sem os que trazem dinheiro para a prefeitura."""
    r = {}
    for de, ate in semestres(ano):
        p = 1
        while True:
            d = pncp('contratos', cnpjOrgao=cnpj(c['ibge']), dataInicial=de, dataFinal=ate, pagina=p, tamanhoPagina=200)
            r.update({x['numeroControlePNCP']: x for x in d['data'] if x['receita'] is False})
            if p >= d['totalPaginas']:
                break
            p += 1
    return r.values()


def atraso(x):
    return (datetime.date.fromisoformat(x['dataPublicacaoPncp'][:10]) - datetime.date.fromisoformat(x['dataAssinatura'][:10])).days


def federais(c):
    """Obras "Em execução" do estado com dinheiro federal e com a prefeitura entre tomadores ou executores."""
    if 'federais' not in guarda:
        r, p = {}, 1
        while True:
            d = abre(OBRASGOV + urllib.parse.urlencode({'situacao': 'Em execução', 'uf_principal': c['uf'], 'pagina': p, 'tamanho_da_pagina': 200}))
            r.update({x['id_projeto_investimento']: x for x in d['data'] if x['natureza_intervencao'] == 'Obra' and x['situacao'] == 'Em execução'})
            if p >= d['total_pages']:
                break
            p += 1
        guarda['federais'] = list(r.values())
    meu = cnpj(c['ibge'])
    return [x for x in guarda['federais'] if meu in [t.get('cnpj_tomador') for t in x['tomadores'] or []] + [e.get('cnpj_executor') for e in x['executores'] or []]
            and any(i['desc_nome_fonte_recurso'] == 'Federal' for i in x['investimentos_previstos'] or [])]


def painel(consulta, **k):
    """Consulta do painel de obras, com a sessão anônima que a página dá a qualquer visitante."""
    if 'sessao' not in guarda:
        guarda['sessao'] = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        guarda['sessao'].open(PAINEL, timeout=120).read()
    k = {'Periodo': 1, 'Municipio': -1, 'Situacao': -1, 'FonteRecurso': -1, 'Contratante': -1, 'Contratado': -1, **k}
    chave = (consulta, str(k))
    if chave not in guarda:
        corpo = {'path': '/public/Obra/painel_obras.cda', 'dataAccessId': consulta, 'outputIndexId': 1, 'pageSize': 0, 'pageStart': 0, **{'paramp' + a: b for a, b in k.items()}}
        guarda[chave] = json.loads(guarda['sessao'].open(PAINEL + 'pentaho/plugin/cda/api/doQuery', urllib.parse.urlencode(corpo).encode(), timeout=120).read())['resultset']
    return guarda[chave]


def obras(c):
    """{situação: (quantas, valor)} só da prefeitura, e a data-base do painel."""
    quem = [i for i, nome in painel('selContratante', Municipio=c['ibge']) if limpo(nome).startswith('PREFEITURA')]
    r = defaultdict(lambda: [0, 0])
    for i in quem:
        for j, consulta in enumerate(('obrasSituacao_geral', 'obrasSituacao_valor_geral')):
            for s, v in painel(consulta, Municipio=c['ibge'], Contratante=i):
                r[s][j] += v
    return r, '-'.join(re.search(r'(\d\d)/(\d\d)/(\d{4})', painel('selPeriodo')[0][1]).groups()[::-1])


def texto(zip_):
    """Linhas do CSV que está no zip. Deflate64 não abre no Python: passa pelo unzip do sistema."""
    z = zipfile.ZipFile(zip_)
    nome = next(n for n in z.namelist() if n.lower().endswith('.csv'))
    if z.getinfo(nome).compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
        return z.open(nome)
    return subprocess.Popen(['unzip', '-p', zip_, nome], stdout=subprocess.PIPE).stdout


def pago(ano, url, c):
    """Pago pela prefeitura no ano, {modalidade: valor}. Anula se o total do arquivo não bater com a DCA."""
    if url not in guarda:
        local = os.path.join(RAIZ, '_brutos', 'contratos', url.rsplit('/', 1)[1])
        if not os.path.exists(local):
            raise SystemExit(f'Falta {local}. Baixe de {url}')
        soma, total = defaultdict(int), 0
        with texto(local) as a:
            for l in csv.DictReader(io.TextIOWrapper(a, 'latin1', newline=''), delimiter=';'):
                if l['tp_despesa'] == 'Valor Pago' and l['ano_exercicio'] == ano:
                    v = round(float(l['vl_despesa'].replace('.', '').replace(',', '.')) * 100)  # centavos
                    total += v
                    if limpo(l['ds_orgao']).startswith('PREFEITURA'):
                        soma[limpo(l['ds_modalidade_lic'])] += v
        dca = [i['valor'] for i in tesouro('dca', an_exercicio=ano, id_ente=c['ibge'], no_anexo='DCA-Anexo I-D') if i['conta'].startswith('Total') and i['coluna'] == 'Despesas Pagas']
        if dca and abs(total / 100 - dca[0]) > dca[0] * 0.002:
            print(f'  AVISO {c["cidade"]}, {ano}: total pago no TCE-SP {total / 100:,.2f} × DCA {dca[0]:,.2f}')
        guarda[url] = soma
    s = guarda[url]
    direto = sum(v for m, v in s.items() if m.startswith(('DISPENSA', 'INEXIG')))
    fora = sum(v for m, v in s.items() if m.startswith('OUTROS') or not m)
    return {'ctr_pago_direto': direto / 100, 'ctr_pago_licitado': (sum(s.values()) - direto - fora) / 100}


def conta_mes(url):
    """De um arquivo mensal: {município|entidade: {licitação: [modalidade, {participantes}]}}."""
    with tempfile.TemporaryDirectory() as pasta:
        z = os.path.join(pasta, 'a.zip')
        for t in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=300) as d, open(z, 'wb') as a:
                    shutil.copyfileobj(d, a)
                break
            except Exception:
                if t == 3:
                    raise
                time.sleep(5)
        r, prefeitura = {}, {}
        csv.field_size_limit(10 ** 8)
        with texto(z) as a:
            linhas = csv.reader(io.TextIOWrapper(a, 'utf8', 'replace', newline=''), delimiter=';')
            col = [limpo(x) for x in next(linhas)]
            mun, ent, cod, mod, doc = (next(i for i, x in enumerate(col) if x.strip('﻿" ').startswith(n)) for n in ('MUNICIPIO', 'ENTIDADE', 'CODIGO DA LICITACAO', 'MODALIDADE', 'CNPJ DO PARTICIPANTE'))
            for l in linhas:
                if len(l) <= doc:
                    continue
                if l[ent] not in prefeitura:
                    prefeitura[l[ent]] = limpo(l[ent]).startswith('PREFEITURA')
                if prefeitura[l[ent]]:
                    x = r.setdefault(l[mun] + '|' + l[ent], {}).setdefault(l[cod].strip(), ['', set()])
                    x[0] = x[0] or limpo(l[mod])
                    if l[doc].strip():
                        x[1].add(re.sub(r'\D', '', l[doc]) or l[doc].strip())
        return r


def participantes(ano, c):
    """(licitações com um só participante, licitações com participante) da prefeitura no ano."""
    cache = os.path.join(tempfile.gettempdir(), f'fiscaliza-licitacoes-tce-{ano}-{datetime.date.today()}.json')
    if not os.path.exists(cache):
        pagina = urllib.request.urlopen(urllib.request.Request(TCE + '/conjunto-de-dados', headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read().decode('utf8')
        links = sorted(set(re.findall(r'href="([^"]*/licitacao-' + ano + r'-\d\d[^"]*\.zip)"', pagina)))
        if len(links) != 12:
            return None
        ano_todo = {}
        with ProcessPoolExecutor(3) as p:
            for mes in p.map(conta_mes, [urllib.parse.urljoin(TCE, u) for u in links]):
                for quem, lic in mes.items():
                    for cod, (m, docs) in lic.items():
                        x = ano_todo.setdefault(quem, {}).setdefault(cod, ['', set()])
                        x[0] = x[0] or m
                        x[1] |= docs
        with open(cache, 'w') as a:  # só a contagem, sem CNPJ nem nome
            json.dump({q: [[m, len(d)] for m, d in lic.values()] for q, lic in ano_todo.items()}, a)
    with open(cache) as a:
        tudo = json.load(a)
    lic = [x for q, v in tudo.items() if limpo(q.split('|')[0]) == limpo(c['nome']) for x in v]
    valem = [n for m, n in lic if m and not re.search('DIRETA|DISPENSA|INEXIG|EMERGENCIAL', m) and n]
    return sum(n == 1 for n in valem), len(valem)


def confere(f, c):
    i, r = f['id'], []
    serie = f.get('serie') or [{'periodo': f['periodo'], 'valor': f['valor']}]
    partes = f['fonte'].get('partes') or []
    if i in COMPRAS:
        r = [(s['periodo'], s['valor'], compras(s['periodo'], COMPRAS[i], c)) for s in serie]
        for p in partes:
            m = int(re.search(r'codigoModalidadeContratacao=(\d+)', p['url'])[1])
            r.append((p['nome'], p['valor'], compras(f['periodo'], (m,), c)))
    elif i in ('ctr_contratos', 'ctr_contratado', 'ctr_contratos_tarde'):
        conta = {'ctr_contratos': len, 'ctr_contratado': lambda l: round(sum(x['valorGlobal'] or 0 for x in l), 2), 'ctr_contratos_tarde': lambda l: sum(atraso(x) > 60 for x in l)}[i]
        r = [(s['periodo'], s['valor'], conta(contratos(s['periodo'], c))) for s in serie]
        r += [(p['nome'], p['valor'], len(contratos(f['periodo'], c))) for p in partes]
    elif i in ('ctr_obras_federais_execucao', 'ctr_obras_federais_valor'):
        o = federais(c)
        v = len(o) if i.endswith('execucao') else round(sum(p['vl_investimento_previsto'] or 0 for x in o for p in x['investimentos_previstos']), 2)
        r = [(f['periodo'], f['valor'], v)]
    elif c['uf'] != 'SP':
        return []
    elif i.startswith('ctr_pago_'):
        for s in serie:
            p = pago(s['periodo'], re.sub(r'\d{4}\.zip$', s['periodo'] + '.zip', f['fonte']['url']), c)
            r.append((s['periodo'], s['valor'], round(100 * p['ctr_pago_direto'] / sum(p.values()), 1) if i.endswith('pct') else p[i]))
        for p in partes:
            m = limpo(p['trecho'].split(' = ')[1])
            r.append((p['nome'], p['valor'], guarda[p['url']].get(m, 0) / 100))
    elif i == 'ctr_um_so_pct':
        for s in serie:
            p = participantes(s['periodo'], c)
            r.append((s['periodo'], s['valor'], round(100 * p[0] / p[1], 1) if p and p[1] else None))
            if s['periodo'] == f['periodo'] and p:
                r += [(x['nome'], x['valor'], p[0] if 'um só' in x['nome'] else p[1]) for x in partes]
    elif i.startswith('ctr_obras'):
        o, base = obras(c)
        if base[:7] != f['periodo']:
            return [('data-base do painel, ' + base, f['valor'], None)]  # o painel mudou: colete de novo
        v = {'ctr_obras': sum(x[0] for x in o.values()), 'ctr_obras_atrasadas': o['Em execução - atrasada'][0], 'ctr_obras_paradas': o['Paralisada'][0], 'ctr_obras_valor': round(sum(x[1] for x in o.values()), 2)}
        r = [(f['periodo'], f['valor'], v[i])]
    return r
