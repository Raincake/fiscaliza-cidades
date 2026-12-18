"""Peças comuns dos programas de coleta. Só biblioteca padrão.

Um tema com coleta automática é um arquivo coletores/<tema>.py com:
  UFS = None                        estados em que a fonte existe; None vale no Brasil todo, ('SP',) só em São Paulo
  def coletar(c):                   c tem cidade (pasta), ibge (7 dígitos, texto), uf, nome
      return fichas, extra          fichas: lista de ficha(...); None é ignorado. extra: dicionário, pode ser {}
A conferência do mesmo tema fica em conferencias/<tema>.py, escrita por quem não coletou, sem usar nada daqui."""
import datetime, json, os, time, urllib.parse, urllib.request

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
BRASILIA = datetime.timezone(datetime.timedelta(hours=-3))
HOJE = datetime.datetime.now(BRASILIA).date().isoformat()
TES = 'https://apidatalake.tesouro.gov.br/ords/siconfi/tt/'
IBGE = 'https://servicodados.ibge.gov.br/api/v3/agregados/'


def agora():
    """Momento real da coleta, no horário de Brasília."""
    return datetime.datetime.now(BRASILIA).isoformat(timespec='seconds')


def baixar(u, n=5, dados=None, cabecalho=None):
    for t in range(n):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, data=dados, headers={'User-Agent': 'Mozilla/5.0', **(cabecalho or {})}), timeout=180).read()
        except Exception as e:
            erro = e
            time.sleep(2 + 2 * t)
    raise SystemExit(f'fonte fora do ar: {u}\n{erro}')


def pega(u):
    return json.loads(baixar(u))


def guardado(tema, nome, u):
    """Arquivo grande, que serve a várias cidades: baixa uma vez para _brutos/<tema>/ (fora do repositório) e devolve o caminho."""
    p = os.path.join(RAIZ, '_brutos', tema, nome)
    if not os.path.exists(p):
        print(f'  baixando {nome} (só na primeira cidade)…', flush=True)
        b = baixar(u)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p + '.parte', 'wb') as a:
            a.write(b)
        os.replace(p + '.parte', p)
    return p


def q(**k):
    return urllib.parse.urlencode(k, quote_via=urllib.parse.quote)


def num(x):
    try:
        return round(float(x), 4)
    except (TypeError, ValueError):
        return None


def ibge_serie(tabela, variavel, ibge, periodos='all', classificacao=None):
    """Uma série do IBGE. Devolve (endereço consultado, [{'periodo', 'valor'}]). Símbolos como "-", ".." e "X" ficam de fora.
    classificacao: '2[6794]|287[100362]'. Precisa resultar em uma série só; a conferência lê fonte.api do mesmo jeito."""
    u = IBGE + f'{tabela}/periodos/{periodos}/variaveis/{variavel}?localidades=N6%5B{ibge}%5D' + (f'&classificacao={urllib.parse.quote(classificacao)}' if classificacao else '')
    r = pega(u)
    if not r or len(r[0]['resultados']) != 1:
        raise SystemExit(f'O IBGE devolveu {len(r[0]["resultados"]) if r else 0} séries; era para ser uma: {u}')
    s = r[0]['resultados'][0]['series'][0]['serie']
    return u, [{'periodo': p if len(p) == 4 else f'{p[:4]}-{p[4:]}', 'valor': int(num(v)) if num(v) == int(num(v)) else num(v)} for p, v in sorted(s.items()) if num(v) is not None]


def ficha(id_, tema, valor, unidade, afirmacao, fonte, periodo, forca=4, serie=None, lacunas=None, nota=None, programa=None):
    if valor is None:
        return None
    f = dict(id=id_, tema=tema, valor=valor, unidade=unidade, afirmacao=afirmacao, forca=forca, etiqueta='oficial', periodo=periodo,
             fonte={**fonte, 'consultado_em': HOJE}, lacunas=lacunas or [], verificado_por=programa or f'skill/ferramentas/coletores/{tema}.py', historico=[])
    if serie:
        f['serie'] = serie
    if nota:
        f['nota'] = nota
    return f


def gravar(cidade, sub, nome, dado):
    p = os.path.join(RAIZ, 'cidades', cidade, *sub.split('/'))
    os.makedirs(p, exist_ok=True)
    with open(os.path.join(p, nome), 'w', encoding='utf8') as a:
        json.dump(dado, a, ensure_ascii=False, indent=1)
        a.write('\n')
