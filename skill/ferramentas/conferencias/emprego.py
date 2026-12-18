"""Conferência de Emprego e renda: lê as planilhas do Ministério do Trabalho com leitor próprio e pede o resto ao IBGE.

Não usa o programa de coleta. As planilhas baixadas à mão ficam em _brutos/emprego/. A soma dos microdados do
Novo CAGED (.7z) usa o comando bsdtar, que já vem no macOS; sem ele, a ficha fica à mão."""
import csv, glob, io, os, re, shutil, subprocess, unicodedata, zipfile
from xml.etree import ElementTree as X

from conferir_fontes import RAIZ, abre

PASTA = os.path.join(RAIZ, '_brutos', 'emprego')
MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()
M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
IBGE = 'https://servicodados.ibge.gov.br/api/v3/agregados/'
guarda = {}


def limpo(s):
    return re.sub(r'\W+', '', unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().lower())


def arquivo(padrao, ajuda):
    a = sorted(glob.glob(os.path.join(PASTA, padrao)))
    if not a:
        raise SystemExit(f'Falta a planilha {ajuda}. Baixe pelo endereço da ficha e guarde em {PASTA} com o nome {padrao}.')
    return a[-1]


def coluna(ref):
    n = 0
    for l in re.match('[A-Z]+', ref)[0]:
        n = n * 26 + ord(l) - 64
    return n


def linhas(caminho, aba, ibge6):
    """(cabeçalho, linha da cidade): {número da coluna: texto} de cada linha do alto da aba e da linha da cidade."""
    chave = (caminho, aba, ibge6)
    if chave in guarda:
        return guarda[chave]
    z = zipfile.ZipFile(caminho)
    rid = next(s.get(R + 'id') for s in X.fromstring(z.read('xl/workbook.xml')).iter(M + 'sheet') if s.get('name').strip() == aba)
    alvo = next(r.get('Target') for r in X.fromstring(z.read('xl/_rels/workbook.xml.rels')) if r.get('Id') == rid)
    if (caminho, 'textos') not in guarda:
        guarda[caminho, 'textos'] = [''.join(t.text or '' for t in si.iter(M + 't')) for si in X.fromstring(z.read('xl/sharedStrings.xml'))]
    textos, alto, minhas = guarda[caminho, 'textos'], [], []
    for _, l in X.iterparse(z.open('xl/' + alvo.lstrip('/').replace('xl/', ''))):
        if l.tag != M + 'row':
            continue
        cel = {}
        for k in l.iter(M + 'c'):
            v = k.find(M + 'v')
            if v is not None:
                cel[coluna(k.get('r'))] = textos[int(v.text)] if k.get('t') == 's' else v.text
        l.clear()
        if len(alto) < 12:
            alto.append(cel)
        if any(str(v).split('.')[0] == ibge6 for v in list(cel.values())[:4]):
            minhas.append(cel)
    if len(minhas) != 1:
        raise SystemExit(f'{os.path.basename(caminho)}, {aba}: esperava 1 linha da cidade {ibge6}, achei {len(minhas)}')
    guarda[chave] = alto, minhas[0]
    return guarda[chave]


def mes(rotulo):
    """'Janeiro/2020', 'Jan/2025' ou número de data do Excel viram 'AAAA-MM'."""
    m = re.match(r'\s*([A-Za-zç]{3,9})\s*/\s*(20\d\d)', str(rotulo))
    if m:
        n = next((i + 1 for i, x in enumerate(MESES) if x.startswith(m[1].lower())), None)
        return n and f'{m[2]}-{n:02d}'
    if re.fullmatch(r'4\d{4}(\.0)?', str(rotulo)):
        import datetime
        return (datetime.date(1899, 12, 30) + datetime.timedelta(int(float(rotulo)))).strftime('%Y-%m')


def caged(ibge6):
    """{campo: {mês: valor}} da Tabela 8.1. O nome do mês vale até o próximo mês do cabeçalho."""
    alto, minha = linhas(arquivo('novo-caged-*.xlsx', 'de tabelas do Novo CAGED'), 'Tabela 8.1', ibge6)
    i = next(n for n, l in enumerate(alto) if sum(1 for v in l.values() if mes(v)) > 12)
    datas, campos, r, atual = alto[i], alto[i + 1], {}, None
    for k in range(1, max(minha) + 1):
        if k in datas:
            atual = mes(datas[k])
        if atual and k in campos and minha.get(k) is not None:
            r.setdefault(limpo(campos[k]), {})[atual] = float(minha[k])
    return r


def rais(ibge6):
    alto, minha = linhas(arquivo('tabela_rais_mensal_*.xlsx', 'da RAIS Mensal'), 'Tabela 7.1', ibge6)
    datas = next(l for l in alto if sum(1 for v in l.values() if mes(v)) > 5)
    return {mes(v): float(minha[k]) for k, v in datas.items() if mes(v) and k in minha}


def movimentos(nome, ibge6):
    """{(seção, subclasse, sinal): quantos} de um mês dos microdados, só da cidade. None se não há como abrir o arquivo."""
    achados = glob.glob(os.path.join(PASTA, '**', nome), recursive=True)
    if not achados or not shutil.which('bsdtar'):
        return None
    if (nome, ibge6) not in guarda:
        p = subprocess.Popen(['bsdtar', '-xOf', achados[0]], stdout=subprocess.PIPE)
        le = csv.reader(io.TextIOWrapper(p.stdout, encoding='utf8'), delimiter=';')
        cab = [limpo(x) for x in next(le)]
        a, b, s, v = (cab.index(x) for x in ('municipio', 'secao', 'subclasse', 'saldomovimentacao'))
        r = {}
        for l in le:
            if l[a] == ibge6:
                k = (l[b], l[s], int(l[v]))
                r[k] = r.get(k, 0) + 1
        if p.wait():
            raise SystemExit(f'{nome}: o arquivo não abriu inteiro')
        guarda[nome, ibge6] = r
    return guarda[nome, ibge6]


def compara(f, ref):
    r = [(s['periodo'], s['valor'], ref.get(s['periodo'])) for s in f.get('serie') or []] + [(f['periodo'], f['valor'], ref.get(f['periodo']))]
    tem = {s['periodo'] for s in f.get('serie') or []}
    return r + [(k + ', falta na ficha', None, v) for k, v in ref.items() if tem and k not in tem]


def confere(f, c):
    i, cod = f['id'], c['ibge'][:6]
    campos = {'emp_carteira': 'estoque', 'emp_saldo_mes': 'saldos', 'emp_admissoes': 'admissoes', 'emp_desligamentos': 'desligamentos'}
    if i in campos or i in ('emp_saldo_ano', 'emp_vai_e_vem'):
        T = caged(cod)
        if i in campos:
            r = compara(f, T[campos[i]])
            if i == 'emp_saldo_mes':  # o saldo tem de ser contratações menos desligamentos, e a diferença entre dois estoques
                r += [(k + ', contas', v, T['admissoes'][k] - T['desligamentos'][k]) for k, v in T['saldos'].items()]
                ms = sorted(T['estoque'])
                r += [(b + ', estoques', T['saldos'][b], T['estoque'][b] - T['estoque'][a]) for a, b in zip(ms, ms[1:])]
            return r
        anos = {k[:4] for k in T['saldos'] if sum(1 for x in T['saldos'] if x[:4] == k[:4]) == 12}
        if i == 'emp_saldo_ano':
            ref = {a: sum(v for k, v in T['saldos'].items() if k[:4] == a) for a in anos}
            p = {f'Saldo de {MESES[int(k[5:]) - 1].capitalize()}/{k[:4]}': v for k, v in T['saldos'].items()}
        else:
            E = {a: {k: v for k, v in T['estoque'].items() if k[:4] == a} for a in anos}
            ref = {a: round((max(e.values()) / min(e.values()) - 1) * 100, 2) for a, e in E.items()}
            e = E[f['periodo']]
            p = {x['nome']: (max if x['nome'].startswith('Maior') else min)(e.values()) for x in f['fonte']['partes']}
        return compara(f, ref) + [('parte: ' + x['nome'], x['valor'], p.get(x['nome'])) for x in f['fonte'].get('partes') or []]
    if i == 'emp_vinculos_formais':
        return compara(f, rais(cod))
    if i == 'emp_pib':
        s = abre(f'{IBGE}5938/periodos/all/variaveis/37?localidades=N6%5B{c["ibge"]}%5D')[0]
        if s['unidade'] != 'Mil Reais':
            raise SystemExit(f'PIB: a unidade da fonte mudou para {s["unidade"]}')
        d = {k: float(v) for k, v in s['resultados'][0]['series'][0]['serie'].items()}
        return compara(f, {k: v * 1000 for k, v in d.items()}) + [('parte, em mil reais', f['fonte']['partes'][0]['valor'], d[f['periodo']])]
    m = re.search(r'CAGEDMOV\d{6}\.7z', f['fonte'].get('arquivo') or '')
    secao = re.search(r'seção ([A-Z])\b', f['fonte'].get('trecho') or '')
    if m and secao:
        d = movimentos(m[0], cod)
        if d is None:
            return []
        conta = lambda sinal, s=None, sub=None: sum(v for (a, b, g), v in d.items() if g == sinal and (s is None or a == s) and (sub is None or b == sub))
        r = [(f['periodo'], f['valor'], conta(1, secao[1]) - conta(-1, secao[1]))]
        for p in f['fonte'].get('partes') or []:
            s, sub, g = (re.search(x, p['trecho']) for x in (r'seção ([A-Z])\b', r'subclasse (\d+)', r'saldomovimentação (-?1)'))
            r.append(('parte: ' + p['nome'], p['valor'], conta(int(g[1]), s and s[1], sub and sub[1])))
        return r
    return None  # salário, renda e ocupação: uma série só do IBGE, já conferida pelo programa geral
