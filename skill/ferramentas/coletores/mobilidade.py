"""Mobilidade: frota, ida ao trabalho, calçada, ponto de ônibus, via para bicicleta, mortes no trânsito e gasto com transporte.

Fontes: SENATRAN (a série anual, pelo IBGE; o mês mais novo, pela planilha), Censo 2022, SIM/DATASUS, Infosiga (só em SP), MUNIC 2024 do IBGE e Tesouro (DCA).
A planilha da SENATRAN não tem código IBGE: a linha é achada pela UF e pelo nome oficial do IBGE, e precisa ser uma só."""
import difflib, html, json, re, unicodedata, urllib.parse, zipfile
import xml.etree.ElementTree as ET
from .comum import HOJE, IBGE, TES, baixar, ficha, gravar, guardado, ibge_serie, num, pega, q

UFS = None
T = 'mobilidade'
PESQUISA = 'https://servicodados.ibge.gov.br/api/v1/pesquisas/22/'
LOCAL = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios/'
SENATRAN = 'https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-Senatran/frota-de-veiculos-'
TABNET = 'http://tabnet.datasus.gov.br/cgi/'
INFOSIGA = 'https://infosiga.detran.sp.gov.br/'
MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
X = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


def limpo(s):
    """Só letras e números, sem acento, em maiúsculas: para comparar nomes."""
    return re.sub(r'[^A-Z0-9]', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper())


def celulas(caminho):
    """Linhas da primeira aba de um .xlsx, cada uma como {coluna: texto}."""
    z = zipfile.ZipFile(caminho)
    nomes = z.namelist()
    textos = [''.join(t.text or '' for t in s.iter(X + 't')) for s in ET.fromstring(z.read('xl/sharedStrings.xml')).iter(X + 'si')] if 'xl/sharedStrings.xml' in nomes else []
    for linha in ET.fromstring(z.read(min(n for n in nomes if n.startswith('xl/worksheets/sheet')))).iter(X + 'row'):
        o = {}
        for c in linha:
            v = c.find(X + 'v')
            t = v.text if v is not None else ''.join(x.text or '' for x in c.iter(X + 't'))
            o[re.match('[A-Z]+', c.get('r')).group()] = (textos[int(t)] if c.get('t') == 's' and t else t or '').strip()
        yield o


# ---------- frota ----------
def frota_anual(ibge):
    """Frota em dezembro de cada ano. O IBGE republica a planilha da SENATRAN com o código do município."""
    u = PESQUISA + 'indicadores/28120%7C28128%7C28129/resultados/' + ibge
    r = {x['id']: {a: int(v) for a, v in x['res'][0]['res'].items() if num(v) is not None} for x in pega(u)}
    return u, {'total': r[28120], 'motocicleta': r[28128], 'motoneta': r[28129]}


def frota_mes(uf, oficial, dezembro):
    """Mês mais novo da planilha 'frota por município e tipo'. Devolve {'periodo', 'pagina', 'arquivo', 'linha'} ou None.
    dezembro: frota do fim do último ano, para confirmar a linha quando a grafia do nome é outra."""
    ano = int(HOJE[:4])
    for a in (ano, ano - 1):
        pagina = SENATRAN + str(a)
        try:
            h = baixar(pagina, 2).decode('utf8', 'ignore')
        except SystemExit:
            continue
        achados = []
        for link in set(re.findall(r'href="([^"]+\.xlsx[^"]*)"', h)):
            n = limpo(link.split('.xlsx')[0].rsplit('/', 1)[-1])
            m = [i + 1 for i, x in enumerate(MESES) if x.upper() in n]
            if n.startswith('FROTA') and 'MUNIC' in n and ('TIPO' in n or 'MODELO' in n) and m:
                achados.append((m[0], link))
        if not achados:
            continue
        mes, link = max(achados)
        arquivo = urllib.parse.urljoin(pagina, link)
        linhas = list(celulas(guardado(T, f'frota-municipio-tipo-{a}-{mes:02d}.xlsx', arquivo)))
        titulo = next(v for v in linhas[0].values() if v)
        if MESES[mes - 1].upper() + str(a) not in limpo(titulo):
            print(f'  ATENÇÃO: o título da planilha da SENATRAN ("{titulo}") não é de {mes:02d}/{a}; o mês mais novo ficou de fora')
            return None
        cab = next(l for l in linhas if 'MUNICIPIO' in map(limpo, l.values()))
        tab = [{limpo(cab[k]): v for k, v in l.items() if k in cab} for l in linhas]
        certas = [l for l in tab if l.get('UF') == uf and limpo(l.get('MUNICIPIO')) == limpo(oficial)]
        if not certas:  # grafia diferente da do IBGE: só vale uma linha parecida, do mesmo estado e com frota próxima da de dezembro
            certas = [l for l in tab if l.get('UF') == uf and difflib.SequenceMatcher(None, limpo(l.get('MUNICIPIO')), limpo(oficial)).ratio() >= 0.8 and abs(int(l['TOTAL']) / dezembro - 1) < 0.15]
            if len(certas) == 1:
                print(f'  ATENÇÃO: na planilha da SENATRAN, "{oficial}"/{uf} está como "{certas[0]["MUNICIPIO"]}", com frota próxima da de dezembro. Confira')
        if len(certas) != 1:
            print(f'  ATENÇÃO: {len(certas)} linhas para "{oficial}"/{uf} na planilha da SENATRAN; o mês mais novo ficou de fora. Confira o nome à mão em _brutos/{T}/')
            return None
        return {'periodo': f'{a}-{mes:02d}', 'pagina': pagina, 'arquivo': arquivo, 'titulo': titulo, 'linha': certas[0]}
    print('  ATENÇÃO: não achei a planilha mensal da SENATRAN; a frota ficou só com a série anual')


# ---------- Censo 2022 ----------
def censo(tabela, variavel, ibge, classificacao):
    """Um valor do Censo. No IBGE, "-" é zero de verdade; "..", "..." e "X" não são número e ficam sem valor."""
    u, s = ibge_serie(tabela, variavel, ibge, '2022', classificacao)
    if s:
        return u, s[0]['valor']
    r = pega(u)[0]['resultados'][0]['series']
    return u, 0 if r and r[0]['serie'].get('2022') == '-' else None


# ---------- mortes: SIM ----------
def sim(uf, ibge):
    """Mortes por acidente de transporte terrestre (CID V01 a V89), por cidade de residência. Só anos com dado final."""
    form = TABNET + f'deftohtm.exe?sim/cnv/ext10{uf.lower()}.def'
    h = baixar(form).decode('latin1')
    def lista(nome):
        return re.search(r'<SELECT[^>]*NAME="' + nome + r'".*?</SELECT>', h, re.S | re.I).group(0)
    cidade = re.search(r'VALUE="(\d+)">\s*' + ibge[:6] + r'\b', lista('SMunic.pio')).group(1)
    cids = [v for v, c in re.findall(r'VALUE="(\d+)">\s*V(\d\d)\b', lista('SCategoria_CID10')) if 1 <= int(c) <= 89]
    anos = [(v, '20' + v[-6:-4]) for v in re.findall(r'VALUE="(\w+\.dbf)"', lista('Arquivos')) if int(v[-6:-4]) < 90 and int(v[-6:-4]) >= 10]
    d = [('Linha', 'Ano_do_Óbito'), ('Coluna', '--Não-Ativa--'), ('Incremento', 'Óbitos_p/Residênc')] + [('Arquivos', v) for v, _ in anos]
    for campo in re.findall(r'<SELECT[^>]*NAME="(S[^"]+)"', h):
        d += [(campo, cidade)] if re.match('SMunic.pio$', campo) else [(campo, v) for v in cids] if campo == 'SCategoria_CID10' else [(campo, 'TODAS_AS_CATEGORIAS__')]
    d += [('zeradas', 'exibirlz'), ('formato', 'prn'), ('mostre', 'Mostra')]
    r = html.unescape(baixar(TABNET + f'tabcgi.exe?sim/cnv/ext10{uf.lower()}.def', dados=urllib.parse.urlencode(d, encoding='latin1').encode()).decode('latin1'))
    final = re.search(r'Dados finais dispon[^<]*?at[^<\d]*(\d{4})[^<]*', r)
    if not final:
        raise SystemExit('O TabNet mudou a nota que diz até que ano os dados são finais; confira o SIM à mão')
    v = {a: int(n) for a, n in re.findall(r'"(\d{4})";(\d+)', r)}
    # ano pedido, final e fora da tabela = nenhuma morte registrada (o TabNet esconde linhas zeradas)
    s = [{'periodo': a, 'valor': v.get(a, 0)} for a in sorted(a for _, a in anos) if a <= final.group(1)]
    return form, s, {a: n for a, n in v.items() if a > final.group(1)}, re.sub(r'\s+', ' ', final.group(0)).strip()


# ---------- mortes: Infosiga (só SP) ----------
def infosiga(oficial):
    """Mortes por cidade onde foi o sinistro. Usa o total do ano do Painel Municipal, com o mês de dezembro."""
    def envia(caminho, corpo):
        return json.loads(baixar(INFOSIGA + 'painel/' + caminho, dados=json.dumps(corpo).encode(), cabecalho={'Content-Type': 'application/json'}))
    nomes = [n for n in envia('municipios', {'regioes': []}) if limpo(n) == limpo(oficial)]
    if len(nomes) != 1:
        print(f'  ATENÇÃO: {len(nomes)} cidades com o nome "{oficial}" no Infosiga; essa parte ficou de fora')
        return None
    lim = pega(INFOSIGA + 'painel/minMaxDates')
    ini, fim = int(str(lim['min'])[:4]), int(str(lim['max'])[:4])
    ultimo = fim if str(lim['max'])[4:6] == '12' else fim - 1  # ano incompleto fica fora; antes de `ini` o painel devolve 0, que não é zero
    s = []
    for a in range(ini, ultimo + 1):
        corpo = {'regioes': [], 'municipios': nomes, 'tiposVia': [], 'tiposVeiculo': [], 'mes': f'12/{a}'}
        r = envia('resumoMunicipal', corpo)
        if r['refAno'] != str(a):
            raise SystemExit(f'O Infosiga respondeu {r["refAno"]} para o ano {a}')
        s.append({'periodo': str(a), 'valor': int(r['anoAtual']['obitos'].replace('.', ''))})
    return {'serie': s, 'corpo': corpo, 'dados_de': lim['min'], 'dados_ate': lim['max']}


# ---------- dinheiro ----------
def transporte(ibge):
    """Função 26 (Transporte) na DCA. Devolve (série do que foi pago, resumo por ano)."""
    s, resumo = [], {}
    for a in range(2018, int(HOJE[:4])):
        itens = pega(TES + 'dca?' + q(an_exercicio=a, no_anexo='DCA-Anexo I-E', id_ente=ibge, limit=5000))['items']
        pagas = {i['conta']: i['valor'] for i in itens if i['coluna'] == 'Despesas Pagas'}
        if not pagas:
            continue  # declaração não entregue: diferente de não ter gasto
        # linhas que só aparecem com outra função: 453 é Transportes Coletivos Urbanos
        resumo[str(a)] = {k: v for k, v in pagas.items() if k.startswith(('26 ', '26.')) or '.453 ' in k}
        v = next((v for k, v in pagas.items() if k.startswith('26 ')), None)
        if v is not None:
            s.append({'periodo': str(a), 'valor': v})
    return s, resumo


# ---------- plano, conselho e fundo de transporte ----------
MUNIC = 'https://ftp.ibge.gov.br/Perfil_Municipios/2024/Base_de_Dados/Base_MUNIC_2024_20251107.xlsx'
ESTRUTURAS = [('Mtra07', 'plano municipal de transporte'), ('Mtra10', 'conselho de transporte'), ('Mtra16', 'fundo de transporte')]
OUTRAS = [('Mtra24a1', 'ciclovia'), ('Mtra24a2', 'ciclofaixa'), ('Mtra25', 'bicicletário público'), ('Mtra19', 'ônibus municipal')]


def munic(ibge, arq):
    """O que a prefeitura respondeu ao IBGE em 2024, na aba Transporte e mobilidade urbana. Devolve (ficha ou None, respostas)."""
    resp = {}
    with zipfile.ZipFile(guardado(T, 'munic-2024.xlsx', MUNIC)) as z:
        textos = [''.join(t.text or '' for t in x.iter(X + 't')) for x in ET.parse(z.open('xl/sharedStrings.xml')).getroot()]
        rid = next(x.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id') for x in ET.parse(z.open('xl/workbook.xml')).getroot().iter(X + 'sheet') if x.get('name').startswith('Transporte'))
        alvo = next(x.get('Target') for x in ET.parse(z.open('xl/_rels/workbook.xml.rels')).getroot() if x.get('Id') == rid)
        topo = None
        for _, e in ET.iterparse(z.open(alvo.lstrip('/') if alvo.startswith('/') else 'xl/' + alvo)):
            if e.tag != X + 'row':
                continue
            d = {}
            for x in e.iter(X + 'c'):
                v = x.find(X + 'v')
                if v is not None and v.text is not None:
                    d[re.match('[A-Z]+', x.get('r')).group()] = (textos[int(v.text)] if x.get('t') == 's' else v.text).strip()
            e.clear()
            if topo is None:
                topo = d
            elif d.get('A') == ibge:
                resp = {topo[k]: v for k, v in d.items() if k in topo and topo[k].startswith('Mtra')}
                break
    tres = [resp.get(k) for k, _ in ESTRUTURAS]
    if set(tres) - {'Sim', 'Não'} or not tres:
        print(f'  MUNIC 2024: sem resposta completa sobre plano, conselho e fundo de transporte: {tres}')
        return None, resp
    diz = lambda r, lista: ', '.join(n for k, n in lista if resp.get(k) == r) or 'nenhum item'
    return ficha('mob_estruturas_transporte', T, tres.count('Sim'), 'de 3 estruturas', 'Quantas destas 3 estruturas a cidade tinha: plano municipal de transporte, conselho e fundo de transporte',
                 dict(titulo='Pesquisa de Informações Básicas Municipais, MUNIC 2024', orgao='IBGE, com respostas da prefeitura', url=MUNIC, arquivo_local=arq, trecho=f'aba Transporte e mobilidade urbana, linha Cod Munic {ibge}, colunas ' + ', '.join(k.upper() for k, _ in ESTRUTURAS),
                      conta='número de respostas "Sim"', partes=[dict(nome=n[0].upper() + n[1:], valor=int(resp[k] == 'Sim'), url=MUNIC, trecho=f'coluna {k.upper()}: {resp[k]}') for k, n in ESTRUTURAS]),
                 '2024', forca=3, nota=f'A prefeitura também disse ter: {diz("Sim", OUTRAS)}. E não ter: {diz("Não", OUTRAS)}. São respostas sem documento anexo.'), resp


def coletar(c):
    cidade, ibge, uf = c['cidade'], c['ibge'], c['uf']
    oficial = pega(LOCAL + ibge)['nome']
    F, resumo = [], {'ibge': ibge, 'municipio': oficial, 'consultado_em': HOJE}
    arq = f'cidades/{cidade}/fontes/temas/mobilidade-resumo.json'

    # frota
    u, fr = frota_anual(ibge)
    anos = sorted(fr['total'])
    a = anos[-1]
    motos = {x: fr['motocicleta'][x] + fr['motoneta'][x] for x in anos if x in fr['motocicleta'] and x in fr['motoneta']}
    am = max(motos)
    f22 = {'titulo': 'Frota de veículos (Pesquisa 22 do IBGE, com dados da SENATRAN)', 'orgao': 'SENATRAN, Ministério dos Transportes, republicado pelo IBGE', 'url': u, 'arquivo_local': arq}
    placa = ['Conta os veículos registrados na cidade, não os que circulam nela: turistas e carros com registro em outra cidade ficam fora, e sucata sem baixa continua na conta.']
    F.append(ficha('mob_frota', T, fr['total'][a], 'veículos', f'Veículos registrados na cidade em dezembro de {a}, de todos os tipos, inclusive reboques', {**f22, 'trecho': 'indicador 28120 - Veículo'}, a, serie=[{'periodo': x, 'valor': fr['total'][x]} for x in anos], lacunas=placa))
    m = frota_mes(uf, oficial, fr['total'][a])
    if m:
        F.append(ficha('mob_frota_mes', T, int(m['linha']['TOTAL']), 'veículos', f'Veículos registrados na cidade no mês mais novo publicado ({m["periodo"][5:]}/{m["periodo"][:4]}), de todos os tipos', {'titulo': m['titulo'], 'orgao': 'SENATRAN, Ministério dos Transportes', 'url': m['pagina'], 'arquivo': m['arquivo'], 'arquivo_local': arq, 'trecho': f"linha UF {m['linha']['UF']}, MUNICIPIO {m['linha']['MUNICIPIO']} · coluna TOTAL"}, m['periodo'], lacunas=placa))
        resumo['senatran_mes'] = m
    F.append(ficha('mob_motos', T, motos[am], 'motos', f'Motos registradas na cidade em dezembro de {am}: motocicletas mais motonetas (scooters)', {**f22, 'trecho': 'indicadores 28128 - Motocicleta e 28129 - Motoneta', 'conta': f"{fr['motocicleta'][am]} motocicletas + {fr['motoneta'][am]} motonetas = {motos[am]}", 'partes': [{'nome': n, 'valor': fr[k][am], 'url': PESQUISA + f'indicadores/{i}/resultados/{ibge}', 'trecho': f'indicador {i}, ano {am}'} for n, k, i in (('Motocicleta', 'motocicleta', 28128), ('Motoneta', 'motoneta', 28129))]}, am, serie=[{'periodo': x, 'valor': motos[x]} for x in sorted(motos)], lacunas=placa))
    up, pop = ibge_serie(6579, 9324, ibge)
    pop = {x['periodo']: x['valor'] for x in pop}
    juntos = [x for x in anos if x in pop]
    if juntos:
        x = juntos[-1]
        v = round(100 * fr['total'][x] / pop[x], 1)
        F.append(ficha('mob_veiculos_100hab', T, v, 'veículos', f'Veículos registrados para cada 100 moradores em {x}: frota de dezembro dividida pela população estimada pelo IBGE no mesmo ano', {**f22, 'trecho': 'indicador 28120 - Veículo ÷ população residente estimada (tabela 6579)', 'conta': f"{fr['total'][x]} veículos ÷ {pop[x]} moradores × 100 = {v}".replace('.', ','), 'partes': [{'nome': 'Veículos', 'valor': fr['total'][x], 'url': u, 'trecho': f'indicador 28120, ano {x}'}, {'nome': 'População estimada', 'valor': pop[x], 'api': up, 'trecho': f'variável 9324, ano {x}'}]}, x, lacunas=placa))
    resumo['frota_dezembro'] = fr

    # Censo: ida ao trabalho
    def sidra(t, api, trecho, **k):
        return {'titulo': f'Censo 2022, tabela {t}', 'orgao': 'IBGE', 'url': f'https://sidra.ibge.gov.br/tabela/{t}', **({'api': api} if api else {}), 'trecho': trecho, **k}
    amostra = ['O Censo só pergunta sobre o deslocamento em parte das casas (amostra): o número é uma estimativa.', 'Conta o transporte em que a pessoa passa mais tempo, e só a ida ao trabalho principal.']
    for id_, cat, rotulo, frase in (('mob_trabalho_bicicleta', 79194, 'Bicicleta', 'usam bicicleta'), ('mob_trabalho_carro', 79197, 'Automóvel', 'usam automóvel'), ('mob_trabalho_onibus', 79208, 'Ônibus', 'usam ônibus'), ('mob_trabalho_moto', 79195, 'Motocicleta', 'usam motocicleta'), ('mob_trabalho_a_pe', 79193, 'A pé', 'vão a pé')):
        api, v = censo(10332, 1013377, ibge, f'2088[{cat}]|1568[120704]|86[95251]')
        F.append(ficha(id_, T, v, '%', f'Parte das pessoas que trabalham fora de casa e {frase} na maior parte do tempo de ida ao trabalho', sidra(10332, api, f'Meio de transporte em que passa mais tempo para chegar ao local de trabalho: {rotulo} · percentual do total geral'), '2022', lacunas=amostra))
    cls = '|2088[79488]|86[95251]|469[79176]'
    partes = []
    for cat, rotulo in ((19431, 'Mais de meia hora até uma hora'), (19432, 'Mais de uma hora até duas horas'), (79191, 'Mais de duas horas até quatro horas'), (79192, 'Mais de quatro horas'), (31609, 'Total')):
        api, v = censo(10330, 13376, ibge, f'537[{cat}]' + cls)
        partes.append({'nome': rotulo, 'valor': v, 'api': api, 'trecho': f'Tempo habitual de deslocamento: {rotulo}'})
    if all(p['valor'] is not None for p in partes) and partes[-1]['valor']:
        soma = sum(p['valor'] for p in partes[:-1])
        v = round(100 * soma / partes[-1]['valor'], 2)
        F.append(ficha('mob_tempo_meia_hora', T, v, '%', 'Parte das pessoas que levam mais de meia hora para chegar ao trabalho, entre as que trabalham fora de casa e voltam 3 dias ou mais por semana', sidra(10330, None, 'Tempo habitual de deslocamento: soma das quatro faixas acima de meia hora ÷ Total', conta=f"({' + '.join(str(p['valor']) for p in partes[:-1])}) ÷ {partes[-1]['valor']} × 100 = {str(v).replace('.', ',')}%", partes=partes), '2022', lacunas=amostra[:1]))

    # Censo: rua em volta da casa
    entorno = ['O IBGE olhou as ruas de áreas escolhidas, com características de cidade: casas em outras áreas ficam fora da conta.', 'A pesquisa vê se existe no trecho da rua, não se está em bom estado ou se serve ao caminho todo.']
    for id_, cat, rotulo, frase, nota in (
            ('mob_calcada', 72266, 'Existência de calçada / passeio - Existe', 'moram em trecho de rua com calçada', 'Conta calçada com ou sem pavimento, do lado da rua em que está a casa.'),
            ('mob_rampa', 72274, 'Existência de rampa para cadeirante - Existe', 'moram em trecho de rua com rampa para cadeirante na calçada', 'Entra no total quem mora em trecho sem calçada, onde a rampa não foi pesquisada.'),
            ('mob_ponto_onibus', 72258, 'Existência de ponto de ônibus / van - Existe', 'moram em trecho de rua com ponto de ônibus ou van', 'Conta só ponto com placa, pintura ou abrigo, dos dois lados do trecho. Não mede a distância até o ponto mais perto.'),
            ('mob_via_bicicleta', 72262, 'Existência de via sinalizada para bicicleta - Existe', 'moram em trecho de rua com via sinalizada para bicicleta', 'Conta ciclovia, ciclofaixa e rua ou calçada com sinalização para bicicleta, dos dois lados do trecho.')):
        api, v = censo(6591, 1009598, ibge, f'2[6794]|58[95253]|14[{cat}]')
        F.append(ficha(id_, T, v, '%', f'Parte dos moradores das áreas pesquisadas que {frase}', sidra(6591, api, rotulo + ' · percentual do total geral'), '2022', lacunas=entorno, nota=nota))

    # mortes
    form, s, previa, aviso = sim(uf, ibge)
    if s:
        F.append(ficha('mob_mortes_moradores', T, s[-1]['valor'], 'pessoas', f'Moradores da cidade que morreram por acidente de transporte terrestre em {s[-1]["periodo"]}, em qualquer lugar', {'titulo': 'Sistema de Informações sobre Mortalidade (SIM), causas externas', 'orgao': 'Ministério da Saúde, DATASUS', 'url': form, 'arquivo_local': arq, 'trecho': f'Linha: Ano do Óbito · Conteúdo: Óbitos p/Residênc · Município {ibge[:6]} · Categoria CID10 de V01 a V89'}, s[-1]['periodo'], serie=s, lacunas=['Conta pela cidade onde a pessoa morava, não pela cidade do acidente.', 'Mortes registradas sem a causa exata podem ficar fora.']))
    resumo['sim'] = {'nota_da_fonte': aviso, 'serie': s, 'previa_fora_da_serie': previa}
    if uf == 'SP':
        i = infosiga(oficial)
        if i:
            z = i['serie'][-1]
            F.append(ficha('mob_mortes_local', T, z['valor'], 'pessoas', f'Pessoas que morreram em até 30 dias por acidentes de trânsito ocorridos na cidade em {z["periodo"]}, moradoras ou não', {'titulo': 'Infosiga, Painel Municipal', 'orgao': 'Detran-SP, governo do estado de São Paulo', 'url': INFOSIGA, 'arquivo_local': arq, 'trecho': f'Óbitos, total do ano até dezembro (POST painel/resumoMunicipal, mes 12/{z["periodo"]}, campo anoAtual.obitos)'}, z['periodo'], serie=i['serie'], lacunas=['Conta pela cidade do acidente, inclusive nas rodovias que passam por ela, que podem ser do estado ou da União.', 'Só existe no estado de São Paulo.']))
            resumo['infosiga'] = i
    else:
        print(f'  Mortes por cidade do acidente (Infosiga): a fonte só existe em SP. Em {uf}, essa ficha foi pulada; as mortes de moradores vêm do SIM')

    # plano, conselho e fundo de transporte
    f, resumo['munic_2024'] = munic(ibge, arq)
    F.append(f)

    # dinheiro
    s, dca = transporte(ibge)
    resumo['dca_transporte'] = dca
    if s and s[-1]['periodo'] == max(dca):
        z = s[-1]
        F.append(ficha('mob_despesa_transporte', T, z['valor'], 'R$', f'O que a prefeitura pagou das despesas de {z["periodo"]} na função Transporte', {'titulo': 'SICONFI · DCA, Anexo I-E, função 26', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': TES + 'dca?' + q(an_exercicio=z['periodo'], no_anexo='DCA-Anexo I-E', id_ente=ibge), 'arquivo_local': arq, 'trecho': '26 - Transporte · Despesas Pagas'}, z['periodo'], serie=s, lacunas=['Obras de rua e outros serviços ligados ao trânsito podem estar em outras funções, como Urbanismo.'], nota='Conta só o orçamento do próprio ano. O que ficou de anos anteriores está em outro anexo.'))
    elif dca:
        print(f'  Sem a linha "26 - Transporte" na declaração de {max(dca)} ao Tesouro: ficha de gasto pulada. Isso não prova que não houve gasto; pode estar em outra função')
    gravar(cidade, 'fontes/temas', 'mobilidade-resumo.json', resumo)
    return F, {}
