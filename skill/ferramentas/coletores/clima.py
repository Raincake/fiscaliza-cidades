"""Meio ambiente e clima. Vale para qualquer cidade do Brasil; o que só existe em um estado é pulado com aviso nos outros.

Brasil: INPE PRODES (desmatamento), INPE Programa Queimadas (focos), Atlas Digital de Desastres (S2iD), CEMADEN (rede de estações),
ANA HidroWeb (chuva por ano em uma estação) e Tesouro (gasto com gestão ambiental).
Só São Paulo: Inventário Florestal 2020 (mata nativa que resta) e CETESB (nota anual das praias)."""
import csv, io, re, time, unicodedata, urllib.request, zipfile, zlib
from .comum import HOJE, TES, baixar, ficha, gravar, guardado, ibge_serie, pega, q

T = 'clima'
PRODES = 'https://terrabrasilis.dpi.inpe.br/app/prodes/dashboard/deforestation/files/'
BIOMAS = ('mata_atlantica', 'cerrado', 'caatinga', 'pampa', 'pantanal', 'amazon')  # amazon é o bioma; legal_amazon repetiria áreas
FOGO = 'https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual/Brasil_sat_ref/'
ATLAS = 'https://atlasdigital.mdr.gov.br'
CEMADEN = 'https://resources.cemaden.gov.br/graficos/interativo/getJson2.php?'
ANA = 'http://telemetriaws1.ana.gov.br/ServiceANA.asmx/'
CETESB = 'https://arcgis.cetesb.sp.gov.br/server/rest/services/Hosted/Balneabilidade_Historico_Anual_Litoral/FeatureServer/0/query?'
INVENTARIO = 'https://smastr16.blob.core.windows.net/home/2020/07/tabela-municipio-inventario-florestal-if-2020.pdf'
POUCOS = 5  # mortes: total menor que isto não é publicado


def limpo(s):
    """Sem acento, em maiúsculas: cada fonte escreve o nome da cidade de um jeito."""
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper().replace("'", ' ')).strip()


def serie(d):
    return [{'periodo': k, 'valor': v} for k, v in sorted(d.items()) if v is not None]


def tenta(nome, falhas, f, *a):
    """Uma fonte fora do ar não derruba as outras; a falha aparece no terminal e no recorte."""
    try:
        return [x for x in f(*a) if x]
    except (SystemExit, Exception) as e:
        print(f'  ATENÇÃO: {nome} ficou de fora: {str(e)[:200]}')
        falhas.append({'fonte': nome, 'motivo': str(e)[:200]})
        return []


def prodes(ibge, bruto, local):
    total, anos, biomas, depois, ultimo, desde = 0, {}, [], {}, [], []
    for b in BIOMAS:
        nomes = pega(PRODES + f'config/loinames/prodes_{b}.json')
        mun = next(x for x in nomes['lois'] if x['name'] == 'mun')
        ids = {n['gid'] for n in mun['loinames'] if str(n.get('codibge')) == ibge}
        if not ids:
            continue
        P = sorted(pega(PRODES + f'data/prodes_{b}.json')['periods'], key=lambda p: p['endDate']['year'])
        biomas.append(b)
        ultimo.append(P[-1]['endDate']['year'])
        desde.append(P[0]['endDate']['year'])
        um_ano = {}
        for p in P:
            km2 = sum(a['area'] for f in p['features'] if f['loi'] == mun['gid'] and f['loiname'] in ids for a in f['areas'])
            i, f = p['startDate']['year'], p['endDate']['year']
            total += km2
            if p is not P[0]:
                depois[f] = depois.get(f, 0) + km2
                if f - i == 1 and f >= 2019:  # antes de 2019 o mapa de alguns biomas saía a cada dois anos ou mais
                    um_ano[f] = km2
        anos[b] = um_ano
    if not biomas:
        return []
    comuns = set.intersection(*(set(x) for x in anos.values()))
    por_ano = {str(a): round(100 * sum(anos[b][a] for b in biomas), 2) for a in sorted(comuns)}  # km² para hectares
    soma, acum = 0, {}
    for a in sorted(depois):
        soma += depois[a]
        acum[str(a)] = round(100 * soma, 2)
    u_area, area = ibge_serie(4714, 6318, ibge)
    area = area[-1]
    fim, ini = str(max(ultimo)), min(desde)
    bruto['prodes'] = {'biomas': biomas, 'total_km2': total, 'hectares_por_ano': por_ano, 'hectares_acumulados_depois_do_mapa_inicial': acum, 'area_do_municipio_km2': area}
    url = PRODES + f'data/prodes_{biomas[0]}.json'
    cod = f'o código da cidade está em {PRODES}config/loinames/prodes_{biomas[0]}.json (lois "mun", codibge {ibge}, campo gid)'
    fo = lambda trecho, **k: {'titulo': 'PRODES, painel TerraBrasilis · ' + ', '.join(b.replace('_', ' ') for b in biomas), 'orgao': 'Instituto Nacional de Pesquisas Espaciais (INPE)', 'url': url, 'arquivo_local': local, 'trecho': trecho, **k}
    nota = 'O INPE compara imagens de satélite, de agosto de um ano a julho do seguinte, e só mapeia áreas a partir de 1 hectare (na floresta da Amazônia, 6,25). Corte autorizado e corte irregular aparecem juntos. Área que se recupera continua contada.'
    if len(set(ultimo)) > 1:
        nota += f' A cidade tem mais de um bioma, e em um deles os dados vão só até {min(ultimo)}.'
    r = [ficha('cli_desmatado_total', T, round(100 * total / area['valor'], 2), '%', f'Vegetação nativa já retirada até julho de {fim}, dividida pela área da cidade',
               fo(f'periods[].features[] com loi {mun["gid"]} e o gid da cidade, campo area em km², soma de todos os períodos; {cod}', conta=f'{total:.4f} km² ÷ {area["valor"]} km² × 100',
                  partes=[{'nome': 'Vegetação nativa retirada, soma de todos os períodos, em km²', 'valor': round(total, 4), 'url': url, 'trecho': 'periods[].features[].areas[].area'}, {'nome': f'Área da cidade em {area["periodo"]}, em km²', 'valor': area['valor'], 'api': u_area, 'trecho': 'Área da unidade territorial'}]), fim,
               nota=nota + ' O resto da área não é todo mata: inclui rio, praia, rocha e vegetação que nasceu de novo.'),
         ficha('cli_desmatamento_recente', T, acum[max(acum)], 'hectares', f'Vegetação nativa retirada depois do mapa inicial do INPE, de agosto de {ini} a julho de {max(acum)}',
               fo(f'soma do campo area (km² × 100 = hectares) dos períodos que começam em {ini} ou depois; {cod}'), max(acum), serie=serie(acum), nota=nota + ' Cada ponto da série soma tudo desde o mapa inicial.')]
    if por_ano:
        a = max(por_ano)
        r.append(ficha('cli_desmatamento_ano', T, por_ano[a], 'hectares', f'Vegetação nativa retirada de agosto de {int(a) - 1} a julho de {a}',
                       fo(f'campo area (km² × 100 = hectares) do período que termina em julho de {a}; {cod}'), a, serie=serie(por_ano), nota=nota + ' Zero quer dizer que o INPE não achou nenhuma área desse tamanho no período, não que nada foi cortado.'))
    return r


def queimadas(nome, estado, bruto, local):
    pasta = baixar(FOGO).decode('utf8', 'ignore')
    zips = sorted(set(re.findall(r'focos_br_ref_(\d{4})\.zip', pasta)))
    v = {}
    for a in zips:
        z = zipfile.ZipFile(guardado(T, f'focos_br_ref_{a}.zip', FOGO + f'focos_br_ref_{a}.zip'))
        with z.open(next(n for n in z.namelist() if n.endswith('.csv'))) as f:
            v[a] = sum(1 for x in csv.DictReader(io.TextIOWrapper(f, 'utf8')) if limpo(x['municipio']) == nome and limpo(x['estado']) == estado)
    u = max(v)
    bruto['focos_por_ano'] = v
    return [ficha('cli_focos', T, v[u], 'focos', f'Focos de calor vistos pelo satélite de referência em {u}', {'titulo': f'Programa Queimadas, focos do satélite de referência, {u}', 'orgao': 'Instituto Nacional de Pesquisas Espaciais (INPE)', 'url': FOGO + f'focos_br_ref_{u}.zip', 'arquivo_local': local, 'trecho': 'número de linhas com a cidade na coluna municipio e o estado na coluna estado'}, u, serie=serie(v),
                  nota='Foco é um ponto quente visto do espaço, não um incêndio confirmado. Um fogo grande pode gerar vários focos, e um pequeno, ou sob nuvens, pode não aparecer. O satélite passa poucas vezes por dia.')]


def desastres(ibge, bruto, local):
    pag = baixar(ATLAS + '/paginas/downloads.xhtml').decode('utf8', 'ignore')
    link = re.search(r'/arquivos/[^"]*BD_Atlas[^"]*\.csv', pag).group(0)
    t = open(guardado(T, link.rsplit('/', 1)[1], ATLAS + link), encoding='latin1', newline='').read()
    ini, fim = re.search(r'BD_Atlas_(\d{4})_(\d{4})', link).groups()
    L = [r for r in csv.DictReader(io.StringIO(t), delimiter=';') if r['Cod_IBGE_Mun'] == ibge]
    if not L:
        return []
    n = lambda r, k: int(float((r[k] or '0').replace(',', '.')))
    ano = lambda r: r['Data_Evento'][-4:]
    por_ano = {str(a): sum(ano(r) == str(a) for r in L) for a in range(int(ini), int(fim) + 1)}
    rec = [r for r in L if r['Status'] == 'Reconhecido']
    fora = sum(n(r, 'DH_DESABRIGADOS') + n(r, 'DH_DESALOJADOS') for r in L)
    mortes = sum(n(r, 'DH_MORTOS') for r in L)
    tipos = {}
    for r in L:
        tipos[r['descricao_tipologia']] = tipos.get(r['descricao_tipologia'], 0) + 1
    bruto['desastres'] = {'arquivo': ATLAS + link, 'registros_por_ano': por_ano, 'por_tipo': tipos, 'reconhecidos': [{'protocolo': r['Protocolo_S2iD'], 'data': r['Data_Evento'], 'tipo': r['descricao_tipologia']} for r in rec], 'desabrigados': sum(n(r, 'DH_DESABRIGADOS') for r in L), 'desalojados': sum(n(r, 'DH_DESALOJADOS') for r in L), 'mortes': mortes if mortes >= POUCOS or not mortes else f'menos de {POUCOS}'}
    fo = lambda trecho: {'titulo': f'Atlas Digital de Desastres no Brasil, base de {ini} a {fim}', 'orgao': 'Ministério da Integração e do Desenvolvimento Regional, com registros das cidades e dos estados', 'url': ATLAS + link, 'arquivo_local': local, 'trecho': f'linhas com Cod_IBGE_Mun {ibge} · {trecho}'}
    nota = 'Só conta o que foi registrado. Antes de 2013 os registros vinham em papel e podem estar incompletos. Os números são, na maioria, os do momento do registro e podem não ter sido atualizados depois.'
    mais = lambda id_, v, un, af, tr, **k: ficha(id_, T, v, un, af, fo(tr), fim, forca=3, nota=k.pop('nota', nota), **k)
    return [mais('cli_desastres_total', len(L), 'registros', f'Desastres registrados na cidade de {ini} a {fim}', 'número de linhas'),
            mais('cli_desastres_ano', por_ano[fim], 'registros', f'Desastres registrados na cidade em {fim}', f'número de linhas com Data_Evento em {fim}', serie=serie(por_ano)),
            mais('cli_desastres_reconhecidos', len(rec), 'registros', f'Desastres de {ini} a {fim} em que o governo federal reconheceu emergência ou calamidade', 'número de linhas com Status = Reconhecido'),
            mais('cli_desastres_fora_de_casa', fora, 'pessoas', f'Pessoas que tiveram de sair de casa em desastres registrados de {ini} a {fim}', 'soma das colunas DH_DESABRIGADOS e DH_DESALOJADOS', nota=nota + ' Quem saiu de casa em dois desastres conta duas vezes.'),
            mais('cli_desastres_mortes', mortes, 'mortes', f'Mortes anotadas nos registros de desastre de {ini} a {fim}', 'soma da coluna DH_MORTOS', nota=nota + ' O total pode ser menor que o de balanços oficiais feitos mais tarde.') if mortes >= POUCOS else None]


def cemaden(ibge, uf, bruto, local):
    u = CEMADEN + q(uf=uf)
    E = [x for x in pega(u) if str(x.get('codibge')) == ibge]
    bruto['cemaden_estacoes'] = sorted(x['nomeestacao'] for x in E)
    return [ficha('cli_estacoes_chuva', T, len(E), 'estações', 'Estações automáticas da rede do CEMADEN na cidade', {'titulo': 'Mapa Interativo, lista de estações do estado', 'orgao': 'Centro Nacional de Monitoramento e Alertas de Desastres Naturais (CEMADEN)', 'url': u, 'arquivo_local': local, 'trecho': f'número de itens com codibge {ibge}'}, HOJE[:7],
                  nota='Conta as estações da lista no dia da coleta, quase todas medidores de chuva, mesmo as que estavam sem enviar dado.')] if E else []


def ana(u):
    """Este servidor às vezes fica minutos sem responder: duas tentativas curtas em vez das cinco longas de baixar()."""
    for t in range(2):
        try:
            x = urllib.request.urlopen(ANA + u, timeout=60).read().decode('utf8', 'ignore')
            return re.findall(r'<(?:Table|SerieHistorica) [^>]*>.*?</(?:Table|SerieHistorica)>', x, re.S)
        except OSError as e:
            erro = e
            time.sleep(5)
    raise ValueError(f'o servidor da ANA não respondeu ({erro}); rode de novo mais tarde')


def campo(t, k):
    m = re.search(f'<{k}>([^<]*)</{k}>', t)
    return m.group(1).strip() if m else ''


def chuva(nome, oficial, estado, bruto, local):
    """A estação com mais anos completos, entre as que têm um ano completo recente. Ano completo: 12 meses e pelo menos 350 dias medidos."""
    este = int(HOJE[:4])
    inv = ana('HidroInventario?' + q(codEstDE='', codEstATE='', tpEst=2, nmEst='', nmRio='', codSubBacia='', codBacia='', nmMunicipio=oficial.upper(), nmEstado='', sgResp='', sgOper='', telemetrica=''))
    E = [(campo(t, 'Codigo'), campo(t, 'Nome'), campo(t, 'OperadoraSigla')) for t in inv if campo(t, 'Operando') == '1' and limpo(campo(t, 'nmMunicipio')) == nome and limpo(campo(t, 'nmEstado')) == estado and campo(t, 'OperadoraSigla') != 'CEMADEN']
    melhor, vistas = None, []
    for cod, est, op in E:
        u = 'HidroSerieHistorica?' + q(codEstacao=cod, dataInicio='01/01/2000', dataFim=f'31/12/{este - 1}', tipoDados=2, nivelConsistencia='')
        meses = {}
        for t in ana(u):
            dias = [campo(t, f'Chuva{d:02d}') for d in range(1, 32)]
            dias = [float(d) for d in dias if d]
            k, nivel = campo(t, 'DataHora')[:7], campo(t, 'NivelConsistencia')
            if dias and (k not in meses or nivel > meses[k][0]):  # 2 = revisado pela ANA; 1 = bruto
                meses[k] = (nivel, len(dias), sum(dias))
        anos = {}
        for a in {k[:4] for k in meses}:
            m = [v for k, v in meses.items() if k[:4] == a]
            if len(m) == 12 and sum(x[1] for x in m) >= 350:
                anos[a] = (round(sum(x[2] for x in m), 1), sum(x[1] for x in m), min(x[0] for x in m))
        vistas.append({'codigo': cod, 'nome': est, 'operadora': op, 'anos_completos': sorted(anos)})
        if anos and int(max(anos)) >= este - 3 and (not melhor or len(anos) > len(melhor[3])):
            melhor = (cod, est, op, anos, u)
    bruto['chuva_estacoes'] = vistas
    if not melhor:
        print('  ANA: ' + ('nenhuma estação da cidade tem ano completo recente de chuva' if any(x['anos_completos'] for x in vistas) else 'as estações da cidade não têm medição de chuva publicada, ou o serviço não respondeu') + '. Ficha de chuva não criada.')
        return []
    cod, est, op, anos, u = melhor
    f = max(anos)
    bruto['chuva'] = {'estacao': cod, 'anos': {a: {'milimetros': v[0], 'dias_medidos': v[1], 'nivel_consistencia': v[2]} for a, v in sorted(anos.items())}}
    return [ficha('cli_chuva_ano', T, anos[f][0], 'milímetros', f'Chuva medida em {f} na estação {est}, código {cod}', {'titulo': f'HidroWeb, série histórica de chuva, estação {cod} ({op})', 'orgao': 'Agência Nacional de Águas e Saneamento Básico (ANA)', 'url': ANA + u, 'arquivo_local': local, 'trecho': f'soma dos campos Chuva01 a Chuva31 dos 12 meses de {f}'}, f, forca=4 if min(v[2] for v in anos.values()) == '2' else 3, serie=serie({a: v[0] for a, v in anos.items()}),
                  nota=f'A estação mede um ponto, não a cidade toda. Só entram anos com os 12 meses e pelo menos 350 dias medidos; em {f} foram {anos[f][1]}. Dia sem medição não é contado, e por isso o total pode estar um pouco abaixo do real.' + (' São dados brutos, ainda sem a revisão da ANA.' if anos[f][2] == '1' else ''))]


def gasto(ibge, bruto, local):
    s, partes, u = {}, {}, lambda a: TES + 'dca?' + q(an_exercicio=a, no_anexo='DCA-Anexo I-E', id_ente=ibge)
    for a in range(2018, int(HOJE[:4])):
        pg = {x['conta']: x['valor'] for x in pega(u(a))['items'] if x['coluna'] == 'Despesas Pagas'}
        v = next((x for k, x in pg.items() if k.startswith('18 ')), None)
        if v is not None:
            s[str(a)], partes[str(a)] = v, {k: x for k, x in pg.items() if k.startswith('18.') or k.startswith('FU18')}
    if not s:
        return []
    f = max(s)
    bruto['gasto_gestao_ambiental'] = {'total': s, 'partes': partes}
    fo = lambda t: {'titulo': 'SICONFI · DCA, Anexo I-E, função 18', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': u(f), 'arquivo_local': local, 'trecho': t}
    pres = {a: next((v for k, v in p.items() if k.startswith('18.541')), None) for a, p in partes.items()}
    return [ficha('cli_despesa_paga', T, s[f], 'R$', f'O que a prefeitura pagou das despesas de {f} com gestão ambiental', fo('18 - Gestão Ambiental · Despesas Pagas'), f, serie=serie(s), nota='Cada prefeitura escolhe o que registra nesta conta. Limpeza urbana, esgoto e drenagem costumam ficar em outras.'),
            ficha('cli_despesa_preservacao', T, pres[f], 'R$', f'Parte da gestão ambiental de {f} registrada como preservação e conservação', fo('18.541 - Preservação e Conservação Ambiental · Despesas Pagas'), f, serie=serie(pres), nota='É a conta "Preservação e Conservação Ambiental". Salários e custos gerais da área podem estar em outra, a de administração geral.')]


def praias(nome, bruto, local):
    u = CETESB + q(where='1=1', outFields='*', returnGeometry='false', resultRecordCount=2000, f='json')
    r = pega(u)
    if r.get('exceededTransferLimit') or 'features' not in r:
        raise ValueError('a lista de praias da CETESB veio incompleta')
    P = [x['attributes'] for x in r['features'] if limpo(x['attributes']['municipio']) == nome]
    notas, boas, ruins = {}, {}, {}
    for k in sorted(k for k in (P[0] if P else {}) if re.fullmatch(r'ano_\d{4}', k)):
        c = [limpo(x[k]) for x in P]
        c = {n: c.count(n) for n in ('OTIMA', 'BOA', 'REGULAR', 'RUIM', 'PESSIMA')}
        if sum(c.values()):  # SEM DADO e NÃO CLASSIFICADO ficam de fora
            a, n = k[4:], sum(c.values())
            notas[a], boas[a], ruins[a] = c, round(100 * (c['OTIMA'] + c['BOA']) / n, 2), round(100 * (c['RUIM'] + c['PESSIMA']) / n, 2)
    if not notas:
        return []
    f = max(notas)
    c, n = notas[f], sum(notas[f].values())
    bruto['praias'] = {'notas_por_ano': notas, f'pontos_{f}': {x['praia']: x[f'ano_{f}'] for x in P}}
    url = CETESB + q(where=f"municipio='{P[0]['municipio']}'", outFields=f'municipio,praia,ano_{f}', returnGeometry='false', f='json')

    def uma(id_, d, a, b, texto):
        s = c[a] + c[b]
        return ficha(id_, T, d[f], '%', f'Pontos de praia com nota {texto} em {f}, divididos por todos os pontos com nota', {'titulo': 'Qualidade das praias litorâneas, classificação anual', 'orgao': 'Companhia Ambiental do Estado de São Paulo (CETESB)', 'url': url, 'arquivo_local': local, 'trecho': f'campo ano_{f}, um por ponto de praia', 'conta': f'({c[a]} + {c[b]}) ÷ {n} × 100', 'partes': [{'nome': f'Pontos com nota {texto}', 'valor': s, 'url': url, 'trecho': f'campo ano_{f}'}, {'nome': 'Pontos com nota', 'valor': n, 'url': url, 'trecho': f'campo ano_{f}'}]}, f, serie=serie(d),
                     nota='A nota vale para o ano inteiro, e para o ponto medido, não para a praia toda. Ótima e boa: própria para banho o ano todo. Ruim e péssima: imprópria em mais de 25% do tempo. Para saber se dá para entrar hoje, veja a bandeira da semana no site da CETESB.')
    return [uma('cli_praias_boas', boas, 'OTIMA', 'BOA', 'ótima ou boa'), uma('cli_praias_ruins', ruins, 'RUIM', 'PESSIMA', 'ruim ou péssima')]


def textos_pdf(b):
    """Textos de um PDF simples, um por bloco, sem programa de fora: junta as tabelas de letras e traduz os códigos."""
    S = []
    for s in re.findall(rb'stream\r?\n(.*?)endstream', b, re.S):
        try:
            S.append(zlib.decompress(s).decode('latin1'))
        except zlib.error:
            pass
    letra = {}
    for d in S:
        for bloco in re.findall(r'beginbfchar(.*?)endbfchar', d, re.S):
            letra.update({int(a, 16): chr(int(x, 16)) for a, x in re.findall(r'<(\w{4})> <(\w{4})>', bloco)})
        for bloco in re.findall(r'beginbfrange(.*?)endbfrange', d, re.S):
            for a, z, x in re.findall(r'<(\w{4})> <(\w{4})> <(\w{4})>', bloco):
                letra.update({int(a, 16) + i: chr(int(x, 16) + i) for i in range(int(z, 16) - int(a, 16) + 1)})
    for d in S:
        for bloco in re.split(r'\bTm\b', d)[1:]:
            h = ''.join(re.findall(r'<([0-9A-Fa-f]+)>', bloco))
            x = ''.join(letra.get(int(h[i:i + 4], 16), '?') for i in range(0, len(h), 4)).strip()
            if x:
                yield x


def mata(nome, bruto, local):
    X = list(textos_pdf(open(guardado(T, 'inventario-florestal-sp-2020.pdf', INVENTARIO), 'rb').read()))
    i = [k for k, x in enumerate(X) if limpo(x) == nome]
    if len(i) != 1:
        raise ValueError(f'a cidade apareceu {len(i)} vezes na tabela do Inventário Florestal')
    br = lambda s: float(s.replace('.', '').replace(',', '.'))
    sup, veg, pct = (br(x) for x in X[i[0] + 1:i[0] + 4])
    if abs(100 * veg / sup - pct) > 0.11:
        raise ValueError('a linha da cidade no Inventário Florestal não fecha a conta')
    bruto['inventario_florestal_2020'] = {'superficie_ha': sup, 'vegetacao_nativa_ha': veg, 'percentual': pct}
    return [ficha('cli_mata_nativa', T, pct, '%', 'Área da cidade coberta por vegetação nativa em 2020',
                  {'titulo': 'Inventário Florestal do Estado de São Paulo 2020, cobertura vegetal nativa por município', 'orgao': 'Instituto Florestal, Secretaria de Infraestrutura e Meio Ambiente de São Paulo', 'url': INVENTARIO, 'arquivo_local': local, 'trecho': 'linha da cidade, coluna "(%)*", percentual em relação à superfície',
                   'conta': f'{veg:.0f} ÷ {sup:.0f} × 100', 'partes': [{'nome': 'Cobertura vegetal nativa, em hectares', 'valor': int(veg), 'url': INVENTARIO, 'trecho': 'segunda coluna de números da linha da cidade'}, {'nome': 'Superfície da cidade, em hectares', 'valor': int(sup), 'url': INVENTARIO, 'trecho': 'primeira coluna de números da linha da cidade'}]}, '2020',
                  nota='Mapa feito com imagens de satélite. Conta mata, mangue, restinga e outras formações nativas, inclusive as que estão se recuperando.')]


def coletar(c):
    ibge, uf = c['ibge'], c['uf']
    m = pega(f'https://servicodados.ibge.gov.br/api/v1/localidades/municipios/{ibge}')
    oficial = m['nome']
    nome, estado = limpo(oficial), limpo(m['microrregiao']['mesorregiao']['UF']['nome'] if m.get('microrregiao') else m['regiao-imediata']['regiao-intermediaria']['UF']['nome'])
    bruto, falhas, F = {}, [], []
    local = f'cidades/{c["cidade"]}/fontes/temas/clima-resumo.json'
    if uf == 'SP':
        F += tenta('Inventário Florestal de São Paulo', falhas, mata, nome, bruto, local)
    F += tenta('INPE PRODES', falhas, prodes, ibge, bruto, local)
    F += tenta('INPE Queimadas', falhas, queimadas, nome, estado, bruto, local)
    F += tenta('Atlas Digital de Desastres', falhas, desastres, ibge, bruto, local)
    F += tenta('CEMADEN', falhas, cemaden, ibge, uf, bruto, local)
    F += tenta('ANA HidroWeb', falhas, chuva, nome, oficial, estado, bruto, local)
    if uf == 'SP':
        F += tenta('CETESB', falhas, praias, nome, bruto, local)
    else:
        print(f'  Mata nativa que resta e qualidade das praias só têm programa para SP. Em {uf}, procure o órgão ambiental do estado.')
    F += tenta('Tesouro', falhas, gasto, ibge, bruto, local)
    gravar(c['cidade'], 'fontes/temas', 'clima-resumo.json', dict(ibge=ibge, consultado_em=HOJE, falhas=falhas, **bruto))
    return F, {}
