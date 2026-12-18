"""Conferência de Saúde: refaz os números no Tesouro, no SIOPS, no DATASUS e no Ministério da Saúde.

Não usa o programa de coleta. No TabNet, pede sempre outro recorte da mesma tabela (por cidade, por gestão ou por
mês, em vez do recorte citado na ficha). "-" é zero, mas só vale se o arquivo do período já estiver publicado."""
import html, re, time, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

from conferir_fontes import abre, tesouro

TABNET = 'http://tabnet.datasus.gov.br/cgi/'
IBGE = 'https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/all/variaveis/9324?localidades=N6%5B{}%5D'
MESES = 'jan fev mar abr mai jun jul ago set out nov dez'.split()
guarda = {}


def texto(url, corpo=None):
    chave = (url, corpo)
    if chave not in guarda:
        for t in range(5):
            try:
                guarda[chave] = urllib.request.urlopen(urllib.request.Request(url, corpo, headers={'User-Agent': 'Mozilla/5.0'}), timeout=180).read().decode('latin1')
                break
            except Exception as e:
                if t == 4:
                    raise SystemExit(f'fonte fora do ar: {url}\n{e}')
                time.sleep(2 + 2 * t)
    return guarda[chave]


def limpo(s):
    s = unicodedata.normalize('NFD', html.unescape(s)).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[\W_]+', ' ', s).strip()


def formulario(tabela):
    """{campo: {rótulo: código}} do formulário da tabela."""
    if tabela not in guarda:
        r = {}
        for m in re.finditer(r'<select[^>]*\bname="([^"]+)"[^>]*>(.*?)</select>', texto(TABNET + 'deftohtm.exe?' + tabela), re.S | re.I):
            r[html.unescape(m[1])] = {html.unescape(b).strip(): a for a, b in re.findall(r'<option[^>]*value="([^"]*)"[^>]*>([^<]*)', m[2], re.I)}
        guarda[tabela] = r
    return guarda[tabela]


def codigo(opcoes, rotulo, onde):
    for k, v in opcoes.items():
        if limpo(k) == limpo(rotulo):
            return v
    raise SystemExit(f'TabNet, {onde}: não achei "{rotulo}"')


def periodo(rotulo):
    """'Out/2026', '2026/Outubro' e '2025' viram '2026-10' e '2025'."""
    ano = re.search(r'\b(19|20)\d\d\b', rotulo)
    mes = next((i + 1 for i, m in enumerate(MESES) if re.search(r'(^|[^a-z])' + m, limpo(rotulo))), None)
    return ano and (f'{ano[0]}-{mes:02d}' if mes else ano[0])


def tabnet(tabela, linha, coluna, conteudo, periodos, c, **filtros):
    """{linha: {coluna: valor}}. periodos: lista de 'AAAA-MM' ou 'AAAA' (um ano junta os 12 meses, se a tabela é mensal)."""
    F = formulario(tabela)
    arquivos = {periodo(k): v for k, v in F['Arquivos'].items()}
    usa = [v for k, v in arquivos.items() if k in periodos or k[:4] in periodos]
    for p in periodos:
        if not any(k == p or k[:4] == p for k in arquivos):
            return {}
    cidade = next((v for k, v in F['SMunicípio'].items() if k.startswith(c['ibge'][:6])), None)
    if cidade is None:
        raise SystemExit(f'TabNet, {tabela}: a cidade {c["ibge"]} não está na lista')
    corpo = [('Linha', codigo(F['Linha'], linha, tabela)), ('Coluna', codigo(F['Coluna'], coluna, tabela) if coluna else '--Não-Ativa--'), ('Incremento', codigo(F['Incremento'], conteudo, tabela))]
    corpo += [('Arquivos', a) for a in usa] + [('SMunicípio', cidade)]
    for campo, rotulos in filtros.items():
        nome = next(k for k in F if limpo(k) == limpo('S' + campo.replace('_', ' ')))
        corpo += [(nome, codigo(F[nome], r, tabela)) for r in rotulos]
    corpo += [('formato', 'prn'), ('mostre', 'Mostra')]
    pagina = texto(TABNET + 'tabcgi.exe?' + tabela, urllib.parse.urlencode(corpo, encoding='latin1').encode())
    m = re.search(r'<pre>(.*?)(</pre>|&\s*$)', pagina, re.S | re.I)
    if not m:
        if 'Nenhum registro' in pagina:
            return {}
        raise SystemExit(f'TabNet, {tabela}: resposta sem tabela')
    L = [[x.strip().strip('"') for x in html.unescape(l).split(';')] for l in re.sub('<[^>]+>', '', m[1]).strip().splitlines() if ';' in l]
    cab = L[0][1:]
    return {l[0]: {k: float(v.replace('.', '').replace(',', '.')) if v not in ('-', '') else 0.0 for k, v in zip(cab, l[1:])} for l in L[1:]}


def por_periodo(tabela, coluna, conteudo, periodos, c, **filtros):
    """{período: total}: cidade nas linhas e período nas colunas, um recorte diferente do citado nas fichas."""
    t = tabnet(tabela, 'Município', coluna, conteudo, periodos, c, **filtros)
    minha = [v for k, v in t.items() if k.startswith(c['ibge'][:6])]
    v = {periodo(k): x for k, x in (minha[0] if minha else {}).items() if limpo(k) != 'total'}
    publicados = {periodo(k) for k in formulario(tabela)['Arquivos']}
    publicados |= {p[:4] for p in publicados}
    return {p: v.get(p, 0.0) if p in publicados else None for p in periodos}


def anos(f):
    return [s['periodo'] for s in f.get('serie') or []]


def compara(f, ref):
    return [(s['periodo'], s['valor'], ref.get(s['periodo'])) for s in f.get('serie') or []] + [(f['periodo'], f['valor'], ref.get(f['periodo']))]


def partes(f, ref):
    return [('parte: ' + p['nome'], p['valor'], ref.get(p['nome'])) for p in f['fonte'].get('partes') or []]


def dca(c, ano, conta, anexo='DCA-Anexo I-E', coluna='Despesas Pagas'):
    v = [i['valor'] for i in tesouro('dca', an_exercicio=ano, id_ente=c['ibge'], no_anexo=anexo) if i['conta'].startswith(conta) and i['coluna'] == coluna]
    return v[0] if len(v) == 1 else None


def populacao(c):
    return {a: int(v) for a, v in abre(IBGE.format(c['ibge']))[0]['resultados'][0]['series'][0]['serie'].items() if v.isdigit()}


def repasses(c, ano):
    itens = abre(f'https://siops-consulta-publica-api.saude.gov.br/v1/rreo/municipal/{c["ibge"][:2]}/{c["ibge"][:6]}/{ano}/2')
    r = {}
    for nome in ('Provenientes da União', 'Provenientes dos Estados'):
        v = [i['vl_coluna3'] for i in itens if i['dsItem'].strip() == nome]
        r[nome] = v[0] if len(v) == 1 else None
    return r


def leitos(f, c, tabela, conteudo):
    P = anos(f)
    r = compara(f, por_periodo(tabela, 'Ano/mês compet.', conteudo, P, c))
    esfera = tabnet(tabela, 'Esfera Jurídica', None, conteudo, [f['periodo']], c)
    v = {re.sub(r'^\.+\s*', '', k): next(iter(x.values())) for k, x in esfera.items()}
    r += [('parte: ' + p['nome'], p['valor'], next((x for k, x in v.items() if limpo(p['nome']) in limpo(k)), None)) for p in f['fonte'].get('partes') or []]
    if esfera:
        gestao = tabnet(tabela, 'Tipo de Gestão', None, conteudo, [f['periodo']], c)
        r.append(('soma por tipo de gestão', f['valor'], sum(next(iter(x.values())) for k, x in gestao.items() if limpo(k) != 'total')))
    return r


def cidade_do_hospital(cnes):
    return str(abre(f'https://apidadosabertos.saude.gov.br/cnes/estabelecimentos/{int(cnes)}').get('codigo_municipio'))


def confere(f, c):
    i = f['id']
    if i in ('sau_despesa_paga', 'sau_hospitalar_paga'):
        conta = '10 - ' if i == 'sau_despesa_paga' else '10.302 - '
        r = compara(f, {a: dca(c, a, conta) for a in anos(f)})
        if i == 'sau_despesa_paga':  # a função tem de ser a soma das subfunções
            itens = [x for x in tesouro('dca', an_exercicio=f['periodo'], id_ente=c['ibge'], no_anexo='DCA-Anexo I-E') if x['coluna'] == 'Despesas Pagas']
            r.append(('soma das subfunções', f['valor'], round(sum(x['valor'] for x in itens if re.match(r'(10\.\d{3}|FU10) - ', x['conta'])), 2)))
        return r
    if i == 'sau_parte_despesa':
        T = {a: dca(c, a, 'Despesas Exceto Intraor') for a in anos(f)}
        S = {a: dca(c, a, '10 - ') for a in anos(f)}
        return compara(f, {a: round(S[a] / T[a] * 100, 2) for a in T}) + partes(f, {'Pago com saúde': S[f['periodo']], 'Total pago': T[f['periodo']]})
    if i == 'sau_despesa_hab':
        pop, u = populacao(c), f['periodo']
        S = {a: dca(c, a, '10 - ') for a in anos(f)}
        r = compara(f, {a: round(S[a] / pop[a], 2) if a in pop else None for a in S})
        return r + partes(f, {'Pago com saúde': S[u], 'População estimada': pop[u]})
    if i == 'sau_repasses_sus':
        R = {a: repasses(c, a) for a in anos(f)}
        u = R[f['periodo']]
        return compara(f, {a: round(sum(v.values()), 2) if None not in v.values() else None for a, v in R.items()}) + partes(f, {'Da União': u['Provenientes da União'], 'Do estado': u['Provenientes dos Estados']})
    if i == 'sau_ubs':
        tipos = [t.strip() for t in re.search(r'Tipo de Estabelecimento: (.+)$', f['fonte']['trecho'])[1].split(',')]
        return compara(f, por_periodo(f'cnes/cnv/estab{c["uf"].lower()}.def', 'Ano/mês compet.', 'Quantidade', anos(f), c, Esfera_Jurídica=['Administração Pública Municipal'], Tipo_de_Estabelecimento=tipos))
    uf = c['uf'].lower()
    if i in ('sau_leitos_sus', 'sau_leitos_nao_sus'):
        return leitos(f, c, f'cnes/cnv/leiint{uf}.def', 'Qtd SUS' if i == 'sau_leitos_sus' else 'Quantidade Não SUS')
    if i == 'sau_leitos_uti_sus':
        return leitos(f, c, f'cnes/cnv/leiuti{uf}.def', 'Quantidade SUS')
    if i in ('sau_equipes', 'sau_cobertura'):
        D = {}
        P = anos(f)
        url = 'https://relatorioaps-prd.saude.gov.br/cobertura/aps?' + urllib.parse.urlencode({'unidadeGeografica': 'MUNICIPIO', 'coUf': c['ibge'][:2], 'coMunicipio': c['ibge'][:6], 'nuCompInicio': P[0].replace('-', ''), 'nuCompFim': P[-1].replace('-', '')})
        for x in abre(url):
            D[x['nuComp'][3:] + '-' + x['nuComp'][:2]] = x
        u = D[f['periodo']]
        r = [('último mês publicado', len(P), len(D))]
        if i == 'sau_equipes':
            return compara(f, {k: x['qtEsf'] for k, x in D.items()}) + r
        r += partes(f, {'Capacidade das equipes': u['qtCapacidadeEquipe'], 'População usada pelo Ministério': u['qtPopulacao']})
        r += [(k + ', refeito', x['qtCobertura'], round(x['qtCapacidadeEquipe'] / x['qtPopulacao'] * 100, 2)) for k, x in D.items()]
        return compara(f, {k: x['qtCobertura'] for k, x in D.items()}) + r
    nasc, inter = f'sinasc/cnv/nv{uf}.def', f'sih/cnv/nr{uf}.def'
    if i == 'sau_nascidos':
        return compara(f, por_periodo(nasc, 'Ano do nascimento', 'Nascim p/resid.mãe', anos(f), c))
    if i == 'sau_prenatal':
        t = tabnet(nasc, 'Consult pré-natal', 'Ano do nascimento', 'Nascim p/resid.mãe', anos(f), c)
        sete = next(v for k, v in t.items() if limpo(k).startswith('7 ou mais'))
        tudo = next(v for k, v in t.items() if limpo(k) == 'total')
        u = f['periodo']
        return compara(f, {a: round(sete[a] / tudo[a] * 100, 2) for a in anos(f)}) + partes(f, {'7 ou mais consultas': sete[u], 'Nascidos vivos': tudo[u]})
    if i == 'sau_internacoes':
        return compara(f, por_periodo(inter, 'Ano processamento', 'Internações', anos(f), c))
    if i == 'sau_internacoes_fora':
        t = tabnet(inter, 'Estabelecimento', 'Ano processamento', 'Internações', anos(f), c)
        listados = next(v for k, v in t.items() if limpo(k) == 'total')
        # a lista de hospitais só tem os do estado; o total por cidade tem também as internações em outros estados
        tudo = por_periodo(inter, 'Ano processamento', 'Internações', anos(f), c)
        hosp = {re.match(r'\d{7}', k)[0]: v for k, v in t.items() if re.match(r'\d{7}', k)}
        with ThreadPoolExecutor(8) as ex:  # pergunta ao CNES a cidade de cada hospital que aparece na tabela
            onde = dict(zip(hosp, ex.map(cidade_do_hospital, hosp)))
        aqui = {a: sum(v[a] for k, v in hosp.items() if onde[k] == c['ibge'][:6]) for a in anos(f)}
        u = f['periodo']
        codigos = set(re.findall(r'\b\d{7}\b', f['fonte']['trecho']))
        r = compara(f, {a: round((tudo[a] - aqui[a]) / tudo[a] * 100, 2) for a in anos(f)})
        r += partes(f, {'Internações de moradores': tudo[u], 'Em hospitais da própria cidade': aqui[u]})
        return r + [('hospitais da cidade no CNES', len(codigos), len(codigos & {k for k in hosp if onde[k] == c['ibge'][:6]})), ('soma dos hospitais', listados[u], sum(v[u] for v in hosp.values()))]
    return None
