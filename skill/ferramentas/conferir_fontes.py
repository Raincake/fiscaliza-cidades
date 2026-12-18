#!/usr/bin/env python3
"""Dupla conferência: baixa as fontes de novo e refaz cada número, sem usar nada do programa que coletou.

Uso:  python3 skill/ferramentas/conferir_fontes.py <cidade> [<tema> …] [--sinisa PASTA] [--so-ler]
Confere todas as fichas dos temas com coleta automática, inclusive as séries:
  · Tesouro (DCA, RGF, RREO): acha a linha citada na ficha e compara o valor;
  · receita e despesa de cada ano: compara com um segundo documento, o RREO, Anexo 14;
  · Censo, estimativa de população, SIOPS e MDS: consulta a fonte outra vez;
  · SINISA: abre a planilha oficial e lê a coluna do campo citado.
Grava o resultado em "dupla_conferencia", no arquivo do tema, e termina com erro se algo não bater.
Os temas com conferencias/<tema>.py usam a função confere(f, c) desse arquivo, que devolve a mesma lista de confere().
O que foi escrito à mão aparece em "manual": abra a fonte e confira. --so-ler não grava nada. Só biblioteca padrão."""
import datetime, glob, importlib, io, json, os, re, sys, time, urllib.parse, urllib.request, zipfile
from xml.etree import ElementTree as X

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TESOURO = 'https://apidatalake.tesouro.gov.br/ords/siconfi/tt/'
memoria = {}


def abre(url):
    if url not in memoria:
        for t in range(5):
            try:
                memoria[url] = json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read())
                break
            except Exception as e:
                if t == 4:
                    raise SystemExit(f'fonte fora do ar: {url}\n{e}')
                time.sleep(2 + t)
    return memoria[url]


def tesouro(doc, **k):
    return abre(TESOURO + doc + '?' + urllib.parse.urlencode({**k, 'limit': 5000}, quote_via=urllib.parse.quote))['items']


def igual(a, b, folga=0.011):
    return a is not None and b is not None and abs(float(a) - float(b)) <= folga


def planilha(pasta, modulo, ref, campo, ibge):
    """Valor de um campo do SINISA, lido direto da planilha oficial."""
    onde = {'Água': 'SINISA_Resultados_Ref%s.zip' % ref, 'Esgoto': 'SINISA_ESGOTO', 'Resíduos Sólidos': 'SINISA_RESIDUOS', 'Águas Pluviais': 'SINISA_AGUASPLUVIAIS'}[modulo]
    chave = (modulo, ref)
    if chave not in memoria:
        achados = {}
        zips = [z for z in glob.glob(os.path.join(pasta, '*.zip')) if os.path.basename(z).startswith(onde)]
        if not zips:
            raise SystemExit(f'Faltam as planilhas do SINISA em {pasta}. Rode antes: python3 skill/ferramentas/coletar_temas.py <cidade> saneamento, ou use --sinisa PASTA.')
        def entra(z):
            for n in z.namelist():
                if n.lower().endswith('.zip'):
                    entra(zipfile.ZipFile(io.BytesIO(z.read(n))))
                elif n.lower().endswith('.xlsx') and not re.search(r'Locais|UF_|UF Macro|Consolidado', n):
                    le(zipfile.ZipFile(io.BytesIO(z.read(n))))
        def le(x):
            textos = []
            if 'xl/sharedStrings.xml' in x.namelist():
                raiz = X.fromstring(x.read('xl/sharedStrings.xml'))
                textos = [''.join(t.text or '' for t in si.iter() if t.tag.endswith('}t')) for si in raiz]
            for folha in (n for n in x.namelist() if re.match(r'xl/worksheets/sheet\d+\.xml$', n)):
                titulo, minhas = {}, []
                for _, linha in X.iterparse(x.open(folha)):
                    if not linha.tag.endswith('}row'):
                        continue
                    cel = {}
                    for c in linha:
                        v = next((i.text for i in c if i.tag.endswith('}v')), None)
                        if v is not None:
                            cel[re.sub(r'\d', '', c.get('r'))] = textos[int(v)] if c.get('t') == 's' else v
                    if int(linha.get('r')) < 16:
                        titulo.update({k: re.sub(r'[\s*]', '', t) for k, t in cel.items() if re.fullmatch(r'[A-Z]{3}\d{4}[A-Z]?\s*\*?', t.strip())})
                    if ibge in [t.split('.')[0] for t in list(cel.values())[:8]]:
                        minhas.append(cel)
                    linha.clear()
                if len(minhas) == 1:
                    for k, cod in titulo.items():
                        achados.setdefault(cod, minhas[0].get(k))
        for z in zips:
            entra(zipfile.ZipFile(z))
        memoria[chave] = achados
    try:
        return round(float(memoria[chave].get(campo)), 4)
    except (TypeError, ValueError):
        return None


def confere(f, ibge, pasta):
    """Lista de (o que foi comparado, valor na página, valor na fonte). Vazia: não há como refazer sozinho."""
    fo, r = f['fonte'], []
    url, trecho, titulo = fo.get('url') or '', fo.get('trecho') or '', fo.get('titulo') or ''
    if fo.get('linhas'):
        ano = re.search(r'an_exercicio=(\d{4})', url)[1]
        def soma(linhas):
            total = 0
            for l in linhas:
                v = [i['valor'] for i in tesouro('dca', an_exercicio=ano, id_ente=ibge, no_anexo=l['anexo']) if i['conta'] == l['conta'] and i['coluna'] == l['coluna']]
                if len(v) != 1:
                    return None
                total += l['sinal'] * v[0]
            return total
        v = soma(fo['linhas'])
        if fo.get('divisor') and v is not None:
            d = soma(fo['divisor'])
            v = round(v / d * 100, 2) if d else None
        return [(ano, f['valor'], v)]
    if re.search(r'/dca\?', url) and ' · ' in trecho:  # uma linha só da DCA, ano a ano (por exemplo, a despesa de uma área)
        conta, coluna = trecho.rsplit(' · ', 1)
        for s in f.get('serie') or []:
            itens = tesouro('dca', an_exercicio=s['periodo'], id_ente=ibge, no_anexo=urllib.parse.unquote(re.search(r'no_anexo=([^&]+)', url)[1]))
            v = [i['valor'] for i in itens if i['conta'].startswith(conta) and i['coluna'] == coluna]
            r.append((s['periodo'], s['valor'], v[0] if len(v) == 1 else None))
        return r
    if 'no_anexo=RGF' in url or 'no_anexo=RREO' in url:
        conta, _, coluna = trecho.partition(' · ')
        for s in f.get('serie') or [{'periodo': re.search(r'an_exercicio=(\d{4})', url)[1], 'valor': f['valor']}]:
            itens = abre(re.sub(r'an_exercicio=\d{4}', 'an_exercicio=' + s['periodo'], url) + '&limit=5000')['items']
            if 'RGF-Anexo%2001' in url:
                v = [i['valor'] for i in itens if i['conta'].startswith('DESPESA TOTAL COM PESSOAL') and i['coluna'].startswith('% sobre a RCL')]
            elif 'RGF-Anexo%2002' in url:
                v = [i['valor'] for i in itens if i['conta'].startswith('% da DCL sobre a RCL') and '3º Quadrimestre' in i['coluna']]
            else:
                v = [i['valor'] for i in itens if i['conta'] == conta and i['coluna'] == coluna]
            r.append((s['periodo'], s['valor'], v[0] if v else None))
        return r
    if 'siops' in url:
        for s in f.get('serie') or []:
            itens = abre(re.sub(r'/\d{4}/2$', f"/{s['periodo']}/2", url))
            v = [i['vl_coluna2'] for i in itens if i['dsItem'].strip().startswith('PERCENTUAL DA RECEITA')]
            r.append((s['periodo'], s['valor'], v[0] if v else None))
        return r
    if fo.get('api') and 'servicodados.ibge.gov.br/api/v3/agregados' in fo['api'] and len(abre(fo['api'])[0]['resultados']) == 1:  # uma série só do IBGE
        s = {p if len(p) == 4 else f'{p[:4]}-{p[4:]}': v for p, v in abre(fo['api'])[0]['resultados'][0]['series'][0]['serie'].items()}
        n = lambda v: float(v) if re.fullmatch(r'-?[\d.]+', str(v)) else None
        r = [(x['periodo'], x['valor'], n(s.get(x['periodo']))) for x in f.get('serie') or [{'periodo': f['periodo'], 'valor': f['valor']}]]
        return r + ([(f['periodo'], f['valor'], n(s.get(f['periodo'])))] if f.get('serie') else [])
    if fo.get('api') and 'classificacao' in fo['api']:  # Censo
        for x in abre(fo['api'])[0]['resultados']:
            if next(iter(x['classificacoes'][0]['categoria'].values())).strip().startswith(trecho):
                return [(f['periodo'], f['valor'], next(iter(x['series'][0]['serie'].values())))]
        return [(f['periodo'], f['valor'], None)]
    if 'misocial' in url:
        campo = trecho.replace('campo ', '')
        meses = {m['anomes_s']: m.get(campo) for m in abre(url)['response']['docs']}
        return [(s['periodo'], s['valor'], meses.get(s['periodo'].replace('-', ''))) for s in f['serie']]
    m = re.search(r'SINISA, módulo (.+), ano de referência', titulo)
    if m:
        campo = trecho.replace('campo ', '')
        return [(s['periodo'], s['valor'], planilha(pasta, m[1], s['periodo'], campo, ibge)) for s in f.get('serie') or [{'periodo': f['periodo'], 'valor': f['valor']}]]
    return r


def segundo_documento(fichas, ibge):
    """Receita, empenhado e pago de todos os anos, contra o RREO (outro documento, enviado em outra data)."""
    F, r = {f['id']: f for f in fichas}, []
    for id_, conta in (('orc_receita', 'Receitas Realizadas'), ('orc_despesa_empenhada', 'Despesas Empenhadas'), ('orc_despesa_paga', 'Despesas Pagas')):
        f = F.get(id_)
        if not f:
            continue
        rep = {s['periodo']: s['valor'] for s in (f.get('repasses') or {}).get('serie', [])} if not (f.get('repasses') or {}).get('incluidos') else {}
        for s in f['serie']:
            v = [i['valor'] for i in tesouro('rreo', an_exercicio=s['periodo'], nr_periodo=6, co_tipo_demonstrativo='RREO', no_anexo='RREO-Anexo 14', id_ente=ibge) if i['conta'] == conta]
            if v:
                r.append((id_, s['periodo'], round(s['valor'] + rep.get(s['periodo'], 0), 2), v[0]))
    return r


def principal():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    args = sys.argv[1:]
    if '--sinisa' in args:
        i = args.index('--sinisa')
        del args[i:i + 2]
    cidade, *so = [a for a in args if not a.startswith('--')]
    base = os.path.join(RAIZ, 'cidades', cidade)
    cfg = json.load(open(os.path.join(base, 'config.json'), encoding='utf8'))
    ibge = str(cfg['ibge'])
    aqui = os.path.dirname(os.path.abspath(__file__))
    sys.path.insert(0, aqui)
    pasta = sys.argv[sys.argv.index('--sinisa') + 1] if '--sinisa' in sys.argv else os.path.join(RAIZ, '_brutos', 'sinisa')
    ruim = 0
    for p in sorted(glob.glob(os.path.join(base, 'temas', '*.json'))):
        d = json.load(open(p, encoding='utf8'))
        tema = os.path.basename(p)[:-5]
        if so and tema not in so:
            continue
        proprio = importlib.import_module(f'conferencias.{tema}') if os.path.exists(os.path.join(aqui, 'conferencias', tema + '.py')) else None
        ok, difere, manual, n = [], [], [], 0
        for f in d.get('fichas', []):
            r = []
            if f['id'] == 'orc_receita_hab':
                u = f['periodo']
                pop = next(iter(abre(f'https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/{u}/variaveis/9324?localidades=N6%5B{ibge}%5D')[0]['resultados'][0]['series'][0]['serie'].values()))
                rec = next(x for x in d['fichas'] if x['id'] == 'orc_receita')
                r = [(u, f['valor'], round(confere(rec, ibge, pasta)[0][2] / int(pop), 2))]
            else:
                r = (proprio.confere(f, {'cidade': cidade, 'ibge': ibge, 'uf': cfg.get('uf'), 'nome': cfg.get('nome_exibicao')}) if proprio else None) or confere(f, ibge, pasta)
            n += len(r)
            erros = [x for x in r if not igual(x[1], x[2])]
            if not r:
                manual.append(f['id'])
            elif erros:
                difere.append(f['id'])
                for e in erros[:3]:
                    print(f'  DIFERE {cidade}, {f["id"]}, {e[0]}: página {e[1]} × fonte {e[2]}')
            else:
                ok.append(f['id'])
        avisos = []
        if d.get('tema') == 'orcamento':
            for id_, ano, a, b in segundo_documento(d['fichas'], ibge):
                n += 1
                if not igual(a, b, 1):
                    avisos.append(f'{id_}, {ano}: DCA {a:.2f} × RREO {b:.2f}')
                    print(f'  AVISO {cidade}: os dois documentos da própria prefeitura diferem em {id_}, {ano}: {a:,.2f} × {b:,.2f}')
        print(f'{cidade}, {d.get("tema")}: {len(ok)} fichas conferem, {len(difere)} diferem, {len(manual)} à mão · {n} valores comparados')
        ruim += len(difere)
        if '--so-ler' not in sys.argv:
            d['dupla_conferencia'] = {'em': datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))).date().isoformat(), 'valores': n, 'ok': ok, 'difere': difere, 'manual': manual, 'avisos': avisos}
            with open(p, 'w', encoding='utf8') as a:
                json.dump(d, a, ensure_ascii=False, indent=1)
                a.write('\n')
    raise SystemExit(1 if ruim else 0)


if __name__ == '__main__':
    principal()
