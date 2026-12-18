"""Conferência de População e moradia: pede os dados de novo ao IBGE e refaz somas e percentuais.

Não usa o programa de coleta. As categorias (idade, cor, tipo de casa) são achadas pelo nome, no cadastro de cada tabela."""
import re

from conferir_fontes import abre

API = 'https://servicodados.ibge.gov.br/api/v3/agregados/'


def categorias(tabela, classe):
    for c in abre(f'{API}{tabela}/metadados')['classificacoes']:
        if c['nome'] == classe:
            return c['id'], {k['nome'].strip(): k['id'] for k in c['categorias']}
    raise SystemExit(f'a tabela {tabela} do IBGE não tem a classificação {classe}')


def numero(v):
    return float(v) if re.fullmatch(r'-?\d+(\.\d+)?', str(v)) else 0.0 if v == '-' else None


def pede(c, tabela, variavel, classe=None, nomes=None, fixas=()):
    """{categoria: {ano: valor}}. Sem classe, a chave é None."""
    filtro = [f'{categorias(tabela, k)[0]}[{categorias(tabela, k)[1][n]}]' for k, n in fixas]
    if classe:
        id_, cats = categorias(tabela, classe)
        filtro.append(f'{id_}[{",".join(str(cats[n]) for n in nomes)}]')
    url = f'{API}{tabela}/periodos/all/variaveis/{variavel}?localidades=N6[{c["ibge"]}]'
    if filtro:
        url += '&classificacao=' + '|'.join(filtro)
    r = {}
    for x in abre(url.replace('[', '%5B').replace(']', '%5D').replace('|', '%7C'))[0]['resultados']:
        nome = None
        for k in x['classificacoes']:
            if k['nome'] == classe:
                nome = next(iter(k['categoria'].values())).strip()
        r[nome] = {a: numero(v) for a, v in x['series'][0]['serie'].items()}
    return r


def soma(partes, ano):
    v = [p.get(ano) for p in partes]
    return None if not v or None in v else sum(v)


def faixas(tabela, de, ate):
    """Nomes das faixas de 5 anos entre duas idades, achadas pelo nome, sem repetir as idades simples."""
    r = []
    for n in categorias(tabela, 'Idade')[1]:
        m = re.fullmatch(r'(\d+) a (\d+) anos', n)
        if m and int(m[2]) - int(m[1]) == 4 and de <= int(m[1]) and int(m[2]) <= ate:
            r.append(n)
        elif re.fullmatch(r'100 anos ou mais', n) and ate > 100:
            r.append(n)
    return r


def serie(f, fonte, rotulo=''):
    """Compara todos os anos da ficha e o valor principal; acusa também ano da fonte que falta na ficha."""
    r = [(s['periodo'] + rotulo, s['valor'], fonte.get(s['periodo'])) for s in f.get('serie') or []]
    r.append((f['periodo'] + rotulo, f['valor'], fonte.get(f['periodo'])))
    tem = {s['periodo'] for s in f.get('serie') or []}
    if tem:
        r += [(a + ', falta na ficha', None, v) for a, v in fonte.items() if v is not None and a not in tem]
    return r


def partes(f, valores):
    """Cada parcela citada tem de existir na fonte, com o mesmo valor."""
    return [('parte: ' + p['nome'], p['valor'], valores(p)) for p in f['fonte'].get('partes') or []]


def ano_de(p, f):
    m = re.search(r'\b(19|20)\d\d\b', p['nome'])
    return m[0] if m else f['periodo']


def idade(f, c, de, ate, pct):
    nomes = faixas(9606, de, ate)
    fixas = (('Cor ou raça', 'Total'), ('Sexo', 'Total'))
    d = pede(c, 9606, 93, 'Idade', nomes + ['Total'], fixas)
    total = d['Total']
    conta = {a: soma([d[n] for n in nomes], a) for a in total}
    ref = {a: round(conta[a] / total[a] * 100, 2) for a in conta} if pct else conta
    r = serie(f, ref) + partes(f, lambda p: d.get(re.sub('^Idade: ', '', p['trecho']), {}).get(ano_de(p, f)))
    # outro recorte: a tabela 9514, só do Censo de 2022, com homens e mulheres somados
    n2 = faixas(9514, de, ate)
    s = [pede(c, 9514, 93, 'Idade', n2 + ['Total'], (('Sexo', g), ('Forma de declaração da idade', 'Total'))) for g in ('Homens', 'Mulheres')]
    v = sum(soma([x[n] for n in n2], '2022') for x in s)
    if pct:
        v = round(v / sum(x['Total']['2022'] for x in s) * 100, 2)
    return r + [('2022, tabela 9514', next(x['valor'] for x in f['serie'] if x['periodo'] == '2022'), v)]


def casas(f, c, tipo, pct):
    novo, velho = 'Particular permanente não ocupado - ' + tipo, 'Particular - não ocupado - ' + tipo
    a = pede(c, 4711, 617, 'Espécie', list(categorias(4711, 'Espécie')[1]))
    b = pede(c, 1310, 617, 'Espécie', list(categorias(1310, 'Espécie')[1]), (('Situação do domicílio', 'Total'),))
    v, t = {**b[velho], **a[novo]}, {**b['Total'], **a['Total']}
    r = serie(f, {k: round(v[k] / t[k] * 100, 2) for k in v} if pct else v)
    def valor(p):
        nome = re.sub('^Espécie: ', '', p['trecho'])
        ano = ano_de(p, f)
        return (a if ano == '2022' else b).get(nome, {}).get(ano)
    r += partes(f, valor)
    # o total tem de ser a soma das espécies, sem sobra
    soma22 = soma([a[n] for n in ('Particular permanente ocupado', 'Particular permanente não ocupado - vago', 'Particular permanente não ocupado - uso ocasional', 'Particular improvisado', 'Coletivo')], '2022')
    return r + [('2022, soma das espécies', a['Total']['2022'], soma22)]


def confere(f, c):
    i = f['id']
    if i == 'dem_populacao_censo':
        velho = pede(c, 202, 93, 'Sexo', ['Total'], (('Situação do domicílio', 'Total'),))['Total']
        ref = {**velho, **pede(c, 4709, 93)[None]}
        r = serie(f, ref) + partes(f, lambda p: ref.get(ano_de(p, f)))
        outro = pede(c, 9606, 93, 'Idade', ['Total'], (('Cor ou raça', 'Total'), ('Sexo', 'Total')))['Total']
        return r + [(s['periodo'] + ', tabela 9606', s['valor'], outro[s['periodo']]) for s in f['serie'] if s['periodo'] in outro]
    if i == 'dem_crescimento_2010_2022':
        # O IBGE ajusta 2010 aos limites atuais do município: a subtração simples dos dois Censos pode dar outro número, e não é erro.
        return [(f['periodo'], f['valor'], pede(c, 4709, 5936)[None]['2022'])]
    if i in ('dem_idosos', 'dem_idosos_pct'):
        return idade(f, c, 60, 200, i.endswith('pct'))
    if i in ('dem_criancas', 'dem_criancas_pct'):
        return idade(f, c, 0, 14, i.endswith('pct'))
    if i in ('dem_casas_temporada', 'dem_casas_temporada_pct'):
        return casas(f, c, 'uso ocasional', i.endswith('pct'))
    if i == 'dem_casas_vagas':
        return casas(f, c, 'vago', False)
    if i == 'dem_casas_com_morador':
        v = pede(c, 4711, 617, 'Espécie', ['Particular permanente ocupado'])['Particular permanente ocupado']['2022']
        return [(f['periodo'], f['valor'], v), ('2022, tabela 4712', f['valor'], pede(c, 4712, 381)[None]['2022'])]
    if i == 'dem_moradores_por_casa':
        ref = {**pede(c, 156, 619)[None], **pede(c, 4712, 5930)[None]}
        r = serie(f, ref) + partes(f, lambda p: ref.get(ano_de(p, f)))
        for t, gente, lares in ((156, 134, 2048), (4712, 382, 381)):  # refaz a média: moradores ÷ casas
            g, l = pede(c, t, gente)[None], pede(c, t, lares)[None]
            r += [(s['periodo'] + ', moradores ÷ casas', s['valor'], round(g[s['periodo']] / l[s['periodo']], 2)) for s in f['serie'] if g.get(s['periodo']) and l.get(s['periodo'])]
        return r
    if i == 'dem_pretos_pardos_pct':
        d = pede(c, 9606, 93, 'Cor ou raça', ['Total', 'Preta', 'Parda'], (('Sexo', 'Total'), ('Idade', 'Total')))
        ref = {a: round((d['Preta'][a] + d['Parda'][a]) / d['Total'][a] * 100, 2) for a in d['Total']}
        return serie(f, ref) + partes(f, lambda p: d.get(re.sub('^Cor ou raça: ', '', p['trecho']), {}).get(ano_de(p, f)))
    return None  # estimativa, idade mediana, nascimentos e mortes: uma série só, já conferida pelo programa geral
