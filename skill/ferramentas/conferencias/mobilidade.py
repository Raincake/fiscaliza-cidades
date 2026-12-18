"""Conferência de Mobilidade: refaz os números no IBGE, na SENATRAN, no DATASUS, no Infosiga e no Tesouro.

Não usa o programa de coleta. Caminhos diferentes dos citados nas fichas:
  · Censo 2022: pede o número de pessoas e refaz a porcentagem, em vez de ler a porcentagem pronta;
  · frota: um pedido por indicador; o mês mais novo vem da planilha da SENATRAN, com a soma dos tipos;
  · mortes de moradores: pede ao TabNet todas as causas externas e soma V01 a V89;
  · mortes na cidade: soma os 12 meses de cada ano no Infosiga, em vez do total do ano;
  · despesa: além da linha da função, soma as subfunções da DCA.
O Infosiga só tem cidades de São Paulo: em outro estado, a ficha dele fica "à mão"."""
import glob, io, json, os, re, urllib.parse
from concurrent.futures import ThreadPoolExecutor

from conferir_fontes import RAIZ, abre
from conferencias.seguranca import baixa, dca, limpo, linhas, nome_oficial, sim

IBGE = 'https://servicodados.ibge.gov.br/api/'
INFOSIGA = 'https://infosiga.detran.sp.gov.br/painel/grafRM01'


def num(v):
    return 0 if v in ('-', None) else float(v)


def frota(indicador, c):
    r = abre(f'{IBGE}v1/pesquisas/22/indicadores/{indicador}/resultados/{c["ibge"][:6]}')
    return {a: float(v) for a, v in r[0]['res'][0]['res'].items() if re.fullmatch(r'\d+', str(v))}


def populacao(c):
    s = abre(f'{IBGE}v3/agregados/6579/periodos/all/variaveis/9324?localidades=N6%5B{c["ibge"]}%5D')[0]['resultados'][0]['series'][0]['serie']
    return {a: float(v) for a, v in s.items() if str(v).isdigit()}


def censo(tabela, variavel, filtros, c):
    """Um valor do Censo 2022. filtros: {classificação: categoria}."""
    q = urllib.parse.quote('|'.join(f'{k}[{v}]' for k, v in filtros.items()), safe='')
    r = abre(f'{IBGE}v3/agregados/{tabela}/periodos/2022/variaveis/{variavel}?localidades=N6%5B{c["ibge"]}%5D&classificacao={q}')
    return num(next(iter(r[0]['resultados'][0]['series'][0]['serie'].values())))


def categorias(tabela, classificacao):
    m = abre(f'{IBGE}v3/agregados/{tabela}/metadados')
    return {limpo(x['nome']): x['id'] for x in next(k for k in m['classificacoes'] if str(k['id']) == str(classificacao))['categorias']}


def planilha_senatran(f, c):
    ano, mes = f['periodo'].split('-')
    local = glob.glob(os.path.join(RAIZ, '_brutos', 'mobilidade', f'frota-municipio-tipo-{ano}-{mes}.xlsx'))
    dados = io.BytesIO(baixa(f['fonte']['arquivo'])) if f['fonte'].get('arquivo') else None
    if dados is None or dados.getvalue()[:2] != b'PK':
        if not local:
            raise SystemExit(f'Falta a planilha da SENATRAN de {mes}/{ano}. Baixe em {f["fonte"]["url"]} e guarde em _brutos/mobilidade/frota-municipio-tipo-{ano}-{mes}.xlsx')
        dados = local[0]
    cab = None
    for l in linhas(dados):
        v = [limpo(x) for x in l.values()]
        if cab is None:
            if 'uf' in v and 'municipio' in v:
                cab = {k: limpo(x) for k, x in l.items()}
            continue
        d = {cab[k]: x for k, x in l.items() if k in cab}
        if d.get('uf') == c['uf'] and limpo(d.get('municipio')) == limpo(nome_oficial(c)):
            tipos = sum(float(x) for k, x in d.items() if k not in ('uf', 'municipio', 'total'))
            return [(f['periodo'], f['valor'], float(d['total'])), (f['periodo'] + ', soma dos tipos', f['valor'], tipos)]
    return [(f['periodo'], f['valor'], None)]


def infosiga(c, ano):
    corpo = json.dumps({'regioes': [], 'municipios': [limpo(nome_oficial(c)).upper()], 'tiposVia': [], 'tiposVeiculo': [], 'mes': f'12/{ano}'}).encode()
    r = json.loads(baixa(INFOSIGA, corpo, 'application/json'))
    meses = dict(zip(r['categorias'], r['dados']))
    if sorted(meses) != [f'{m:02d}/{ano}' for m in range(1, 13)]:
        return None
    return sum(v or 0 for v in meses.values())


def confere(f, c):
    fo, S = f['fonte'], f.get('serie') or []
    url, id_ = fo.get('url') or '', f['id']
    todos = S + [f]
    ano = f['periodo'][:4]
    if id_ == 'mob_frota':
        v = frota(28120, c)
        return [(s['periodo'], s['valor'], v.get(s['periodo'])) for s in todos]
    if id_ == 'mob_motos':
        a, b = frota(28128, c), frota(28129, c)
        r = [(s['periodo'], s['valor'], a[s['periodo']] + b[s['periodo']] if s['periodo'] in a and s['periodo'] in b else None) for s in todos]
        return r + [(f'{ano}, {p["nome"]}', p['valor'], x.get(ano)) for p, x in zip(fo['partes'], (a, b))]
    if id_ == 'mob_veiculos_100hab':
        v, p = frota(28120, c).get(ano), populacao(c).get(ano)
        return [(ano, f['valor'], round(v / p * 100, 1) if v and p else None), (ano + ', frota', fo['partes'][0]['valor'], v), (ano + ', população', fo['partes'][1]['valor'], p)]
    if id_ == 'mob_frota_mes':
        return planilha_senatran(f, c)
    if 'tabela/10332' in url:
        nome = re.search(r': (.+?) ·', fo['trecho'])[1]
        fixo = {1568: 120704, 86: 95251}
        parte = censo(10332, 13377, {2088: categorias(10332, 2088)[limpo(nome)], **fixo}, c)
        return [(ano, f['valor'], round(parte / censo(10332, 13377, {2088: 79488, **fixo}, c) * 100, 2))]
    if 'tabela/10330' in url:
        cat, fixo = categorias(10330, 537), {2088: 79488, 86: 95251, 469: 79176}
        v = {n: censo(10330, 13376, {537: i, **fixo}, c) for n, i in cat.items()}
        longe = ['mais de meia hora ate uma hora', 'mais de uma hora ate duas horas', 'mais de duas horas ate quatro horas', 'mais de quatro horas']
        r = [(ano, f['valor'], round(sum(v[n] for n in longe) / v['total'] * 100, 2))]
        return r + [(f'{ano}, {p["nome"]}', p['valor'], v.get(limpo(p['nome']))) for p in fo['partes']]
    if 'tabela/6591' in url:
        nome = fo['trecho'].split(' · ')[0]
        fixo = {2: 6794, 58: 95253}
        parte = censo(6591, 9598, {14: categorias(6591, 14)[limpo(nome)], **fixo}, c)
        return [(ano, f['valor'], round(parte / censo(6591, 9598, {14: 200, **fixo}, c) * 100, 2))]
    if 'sim/cnv/ext10' in url:
        t = sim(c, 'V01', 'V89')
        return [(s['periodo'], s['valor'], t.get(s['periodo'])) for s in todos]
    if 'infosiga' in url:
        if c['uf'] != 'SP':
            return []
        anos = sorted({s['periodo'] for s in todos})
        with ThreadPoolExecutor(4) as t:
            v = dict(zip(anos, t.map(lambda a: infosiga(c, a), anos)))
        return [(s['periodo'], s['valor'], v[s['periodo']]) for s in todos]
    if '/dca?' in url:
        return dca(f, c)
    return []
