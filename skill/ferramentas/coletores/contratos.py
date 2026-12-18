"""Licitações, contratos e obras da prefeitura.

Vale no Brasil todo: compras e contratos publicados no PNCP (Portal Nacional de Contratações Públicas) e obras com dinheiro federal (Obrasgov).
Só em São Paulo, do Tribunal de Contas do estado: dinheiro pago com e sem licitação, licitações com um só participante e painel de obras.
Em outro estado, essa parte é pulada com aviso e o resto sai normalmente.

Só entra o CNPJ da prefeitura (config.json, campo cnpj_prefeitura). Câmara, autarquias, fundações e fundos com CNPJ próprio ficam de fora.
Nomes de pessoas e de fornecedores que vêm nas respostas são descartados na leitura: nunca vão para o recorte.

Cuidados com as fontes:
- PNCP: sem uf e codigoMunicipioIbge a mesma consulta leva de 20 a 40 segundos; com eles, menos de 1. Muitos pedidos seguidos devolvem 429: o programa espera.
- PNCP: cada página baixada no dia fica em _brutos/contratos/, para continuar de onde parou.
- TCE-SP: alguns .zip de licitação usam compressão Deflate64, que o Python não lê; aí o programa chama o unzip do sistema.
- Painel de obras do TCE-SP: a consulta só responde com o cookie que a página inicial entrega a qualquer visitante."""
import collections, csv, datetime, http.cookiejar, io, os, re, subprocess, tempfile, time, unicodedata, urllib.error, urllib.request, zipfile
from .comum import HOJE, RAIZ, baixar, ficha, gravar, guardado, json, pega, q

UFS = None
T = 'contratos'
PNCP = 'https://pncp.gov.br/api/consulta/v1/'
LICITA = {2: 'Diálogo competitivo', 3: 'Concurso', 4: 'Concorrência eletrônica', 5: 'Concorrência presencial', 6: 'Pregão eletrônico', 7: 'Pregão presencial'}
DIRETA = {8: 'Dispensa', 9: 'Inexigibilidade'}  # compra direta, prevista na Lei 14.133 (arts. 74 e 75)
INICIO = 2024  # primeiro ano em que a Lei 14.133, que manda publicar no PNCP, valeu sozinha: as leis antigas acabaram em 30/12/2023
DEMORA = 60  # dias corridos: folga larga sobre os 20 dias úteis do art. 94 da Lei 14.133
OBRASGOV = 'https://api-publica.obrasgov.gestao.gov.br/obras/'
TCE = 'https://transparencia.tce.sp.gov.br'
PAINEL = 'https://paineldeobras.tce.sp.gov.br/'
CDA = PAINEL + 'pentaho/plugin/cda/api/doQuery?path=/public/Obra/painel_obras.cda&'
ESTE = int(HOJE[:4])
ANOS = range(INICIO, ESTE)  # anos completos
BRUTOS = os.path.join(RAIZ, '_brutos', T)


def simples(x):
    return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', x.lower()).encode('ascii', 'ignore').decode())


# ---------- PNCP ----------
def pagina(recurso, **k):
    """Uma página da API, sem os campos com nomes. Guarda a do dia em _brutos."""
    u = PNCP + recurso + '?' + q(**k)
    p = os.path.join(BRUTOS, 'pncp-' + HOJE, re.sub(r'\W+', '_', recurso + '_' + q(**k)) + '.json')
    if os.path.exists(p):
        return json.load(open(p, encoding='utf8'))
    for t in range(10):
        time.sleep(1.5)
        try:
            b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read()
            break
        except Exception as e:
            erro = e
            time.sleep(30 if getattr(e, 'code', 0) == 429 else 8)
    else:
        raise SystemExit(f'O PNCP não respondeu em 10 tentativas. Rode de novo mais tarde: as páginas já baixadas hoje ficam guardadas.\n{u}\n{erro}')
    d = json.loads(b) if b.strip() else {'data': [], 'totalPaginas': 0, 'totalRegistros': 0}  # 204: nenhuma compra
    for i in d['data']:
        for campo in ('usuarioNome', 'nomeRazaoSocialFornecedor', 'niFornecedor', 'nomeFornecedorSubContratado', 'niFornecedorSubContratado'):
            i.pop(campo, None)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + '.parte', 'w', encoding='utf8') as a:
        json.dump(d, a, ensure_ascii=False)
    os.replace(p + '.parte', p)
    return d


def todas(recurso, tamanho, **k):
    n, r, total = 1, {}, 0
    while True:
        d = pagina(recurso, pagina=n, tamanhoPagina=tamanho, **k)
        total = d['totalRegistros']
        r.update({i['numeroControlePNCP']: i for i in d['data']})
        if n >= d['totalPaginas']:
            break
        n += 1
    if len(r) != total:
        print(f'  ATENÇÃO: o PNCP diz {total} registros e vieram {len(r)} diferentes ({recurso}, {k})')
    return list(r.values())


def periodo(ano):
    return dict(dataInicial=f'{ano}0101', dataFinal=f'{ano}1231' if ano < ESTE else HOJE.replace('-', ''))


def demora(i):
    """Dias corridos entre a assinatura e a publicação do contrato."""
    d = [datetime.date.fromisoformat(i[k][:10]) for k in ('dataAssinatura', 'dataPublicacaoPncp')]
    return (d[1] - d[0]).days


def cnpj_prefeitura(c):
    """Do config.json ou, se faltar, da própria API: esfera municipal, razão social de município ou prefeitura, o CNPJ que mais aparece."""
    p = os.path.join(RAIZ, 'cidades', c['cidade'], 'config.json')
    d = re.sub(r'\D', '', str(json.load(open(p, encoding='utf8')).get('cnpj_prefeitura') or '')) if os.path.exists(p) else ''
    if len(d) == 14:
        return d
    n = collections.Counter()
    for ano in (ESTE - 1, ESTE):
        for m in (6, 8):
            for i in pagina('contratacoes/publicacao', pagina=1, tamanhoPagina=50, codigoModalidadeContratacao=m, uf=c['uf'], codigoMunicipioIbge=c['ibge'], **periodo(ano))['data']:
                o = i['orgaoEntidade']
                if o['esferaId'] == 'M' and o['poderId'] != 'L' and re.match(r'(MUNIC[IÍ]PIO|PREFEITURA)', o['razaoSocial'].upper()):
                    n[o['cnpj']] += 1
    if not n:
        raise SystemExit('Não achei o CNPJ da prefeitura no PNCP. Preencha cnpj_prefeitura em config.json.')
    print(f'  CNPJ da prefeitura achado no PNCP: {n.most_common(1)[0][0]}. Confira e grave em config.json.')
    return n.most_common(1)[0][0]


def linha(*v):
    return '; '.join('' if x is None else {True: 'sim', False: 'não'}[x] if isinstance(x, bool) else f'{x:.2f}' if isinstance(x, float) else str(x) for x in v)


def pncp(c, cnpj, extra):
    lugar = dict(cnpj=cnpj, uf=c['uf'], codigoMunicipioIbge=c['ibge'])
    compras, contratos = {}, {}
    for ano in [*ANOS, ESTE]:
        print(f'  PNCP {ano}…', flush=True)
        compras[ano] = {m: todas('contratacoes/publicacao', 50, codigoModalidadeContratacao=m, **lugar, **periodo(ano)) for m in {**LICITA, **DIRETA}}
        contratos[ano] = todas('contratos', 500, cnpjOrgao=cnpj, **periodo(ano))
    gravar(c['cidade'], 'fontes/temas', 'contratos-pncp.json', dict(
        orgao_cnpj=cnpj, consultado_em=HOJE, observacao='Sem nomes de pessoas e de fornecedores. O número de controle abre a compra no portal.',
        compras_colunas='numero; publicada; modalidade; situacao; registro_de_preco; estimado; homologado',
        compras=[linha(i['numeroControlePNCP'], i['dataPublicacaoPncp'][:10], i['modalidadeNome'], i['situacaoCompraNome'], i['srp'], i['valorTotalEstimado'], i['valorTotalHomologado']) for a in compras for m in compras[a] for i in compras[a][m]],
        contratos_colunas='numero; publicado; assinado; vigencia_ate; tipo; categoria; receita; valor_inicial; valor_global',
        contratos=[linha(i['numeroControlePNCP'], i['dataPublicacaoPncp'][:10], i['dataAssinatura'], i['dataVigenciaFim'], i['tipoContrato']['nome'], i['categoriaProcesso']['nome'], i['receita'], i['valorInicial'], i['valorGlobal']) for a in contratos for i in contratos[a]]))
    extra['compras_ano_corrente'] = dict(ate=HOJE, modalidades={n: len(compras[ESTE][m]) for m, n in {**LICITA, **DIRETA}.items()}, contratos=len(contratos[ESTE]))
    for a in contratos:
        for i in sorted(contratos[a], key=lambda i: -(i['valorGlobal'] or 0))[:3]:
            print(f'  confira os maiores contratos de {a}: R$ {i["valorGlobal"]:,.2f}  {i["numeroControlePNCP"]}')

    def url(ano, m):
        return PNCP + 'contratacoes/publicacao?' + q(pagina=1, tamanhoPagina=50, codigoModalidadeContratacao=m, **lugar, **periodo(ano))
    u = ESTE - 1
    n = {a: {m: len(compras[a][m]) for m in compras[a]} for a in compras}
    if not sum(n[u].values()):
        print(f'  aviso: nenhuma compra da prefeitura publicada no PNCP em {u}; as fichas do PNCP ficam de fora')
        return []
    grupos = dict(tudo={**LICITA, **DIRETA}, lic=LICITA, dir=DIRETA, pregao={m: LICITA[m] for m in (6, 7)})
    soma = {g: {a: sum(n[a][m] for m in ms) for a in ANOS} for g, ms in grupos.items()}

    def fonte(g, conta, partes=None):
        return dict(titulo='Portal Nacional de Contratações Públicas (PNCP), API de consulta', orgao='Governo federal, com dados enviados pela prefeitura', url=url(u, 8 if g in ('tudo', 'dir') else 6),
                    trecho='campo totalRegistros da consulta de contratações por data de publicação, uma consulta por modalidade (codigoModalidadeContratacao)',
                    arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/contratos-pncp.json', conta=conta,
                    partes=partes or [dict(nome=f'{nome} (modalidade {m}), {u}', valor=n[u][m], url=url(u, m), trecho='totalRegistros') for m, nome in grupos[g].items()])

    def contagem(id_, g, oque, **k):
        return ficha(id_, T, soma[g][u], 'compras', f'{oque} que a prefeitura publicou no PNCP em {u}', fonte(g, 'soma das modalidades listadas'), str(u),
                     serie=[dict(periodo=str(a), valor=soma[g][a]) for a in ANOS], nota='Conta o ano em que a compra entrou no portal, com as que depois foram revogadas, anuladas ou suspensas.', **k)
    cresce = ['O uso do PNCP cresceu desde 2023. Número maior de um ano para o outro pode ser só mais publicação, e não mais compras.']
    F = [contagem('ctr_compras', 'tudo', 'Compras e contratações (com e sem licitação)', lacunas=cresce),
         contagem('ctr_diretas', 'dir', 'Compras sem licitação (dispensa e inexigibilidade)', lacunas=cresce + ['Dispensa e inexigibilidade são previstas em lei.']),
         contagem('ctr_pregoes', 'pregao', 'Pregões', lacunas=cresce)]
    gasto = {a: [i for i in contratos[a] if not i['receita']] for a in ANOS}
    if gasto[u]:
        v = {a: round(sum(i['valorGlobal'] or 0 for i in gasto[a]), 2) for a in ANOS if gasto[a]}
        k = PNCP + 'contratos?' + q(cnpjOrgao=cnpj, pagina=1, tamanhoPagina=500, **periodo(u))
        fk = dict(titulo='Portal Nacional de Contratações Públicas (PNCP), API de consulta', orgao='Governo federal, com dados enviados pela prefeitura', url=k, arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/contratos-pncp.json')
        so = ['Só entra o contrato que a prefeitura enviou ao portal. Contrato antigo, ainda em vigor, pode não estar aqui.']
        maior = max(gasto[u], key=lambda i: i['valorGlobal'] or 0)
        peso = round(100 * (maior['valorGlobal'] or 0) / v[u]) if v[u] else 0
        valor = so + ([f'Um só contrato responde por {peso}% da soma de {u} (número {maior["numeroControlePNCP"]} no portal). Concessões entram pelo valor de todos os anos do contrato.'] if peso > 25 else [])
        for a in gasto:  # mesmo valor alto e mesma data de assinatura em dois registros: pode ser contrato repetido ou valor digitado errado
            for k2, i2 in sorted(collections.Counter((i['valorGlobal'], i['dataAssinatura']) for i in gasto[a] if (i['valorGlobal'] or 0) >= 100000).items()):
                if i2 > 1:
                    print(f'  ATENÇÃO: {i2} contratos publicados em {a} com o mesmo valor (R$ {k2[0]:,.2f}) e a mesma assinatura ({k2[1]}): confira no portal')
        F += [ficha('ctr_contratos', T, len(gasto[u]), 'contratos', f'Contratos que a prefeitura publicou no PNCP em {u}, sem contar os que trazem dinheiro para ela', {**fk, 'trecho': 'registros da consulta de contratos com o campo receita igual a false'},
                    str(u), forca=3, serie=[dict(periodo=str(a), valor=len(gasto[a])) for a in ANOS if gasto[a]], lacunas=so),
              ficha('ctr_contratado', T, v[u], 'R$', f'Soma do valor dos contratos que a prefeitura publicou no PNCP em {u}. É o valor contratado, que pode valer para mais de um ano, e não o valor pago',
                    {**fk, 'trecho': 'soma do campo valorGlobal dos contratos com receita igual a false'}, str(u), forca=3, serie=[dict(periodo=str(a), valor=x) for a, x in v.items()], lacunas=valor)]
        tarde = {a: sum(demora(i) > DEMORA for i in gasto[a]) for a in ANOS if gasto[a]}
        lei = [f'A Lei 14.133, art. 94, dá até 20 dias úteis depois da assinatura para publicar o contrato de licitação, e 10 dias úteis para o de compra direta. Aqui contamos só os que passaram de {DEMORA} dias corridos.',
               'A data de publicação é a do portal. Contrato enviado de novo pode aparecer com data mais nova.']
        F.append(ficha('ctr_contratos_tarde', T, tarde[u], 'contratos', f'Contratos da prefeitura publicados no PNCP em {u} mais de {DEMORA} dias depois da assinatura',
                       {**fk, 'trecho': 'campos dataAssinatura e dataPublicacaoPncp', 'conta': f'contratos com receita igual a false em que dataPublicacaoPncp menos dataAssinatura passa de {DEMORA} dias',
                        'partes': [dict(nome=f'Contratos publicados em {u}', valor=len(gasto[u]), url=k, trecho='registros com receita igual a false')]}, str(u), serie=[dict(periodo=str(a), valor=x) for a, x in tarde.items()], lacunas=lei))
        extra['contratos_ano_corrente'] = dict(ate=HOJE, publicados=sum(not i['receita'] for i in contratos[ESTE]), tarde=sum(not i['receita'] and demora(i) > DEMORA for i in contratos[ESTE]))
    return F


# ---------- Obrasgov ----------
def obrasgov(c, cnpj, extra):
    def og(caminho, **k):
        r, n = [], 1
        while True:
            d = pega(OBRASGOV + caminho + '?' + q(**k, pagina=n, tamanho_da_pagina=100))
            r += d['data']
            if n >= d['total_pages']:
                return r
            n += 1
    data = pega(OBRASGOV + 'data-atualizacao')['data_ultima_atualizacao'][:10]
    lugar = OBRASGOV + 'geometria?' + q(cod_ibge=c['ibge'], pagina=1, tamanho_da_pagina=100)
    ids = sorted({g['id_projeto_investimento'] for g in og('geometria', cod_ibge=c['ibge'])})
    L = []
    for i in ids:
        for p in og('projeto-investimento', id_projeto_investimento=i):
            papeis = [x.get('cnpj_tomador') or '' for x in p['tomadores']] + [x.get('cnpj_executor') or '' for x in p['executores']]
            L.append(dict(id=i, natureza=p['natureza_intervencao'], situacao=p['situacao'], da_prefeitura=any(x[:8] == cnpj[:8] for x in papeis), fim_previsto=p['dt_final_prevista'], ano_cadastro=p['ano_cadastro'],
                          fontes=sorted({x['desc_nome_fonte_recurso'] for x in p['investimentos_previstos']}), previsto=round(sum(x['vl_investimento_previsto'] or 0 for x in p['investimentos_previstos']), 2)))
        time.sleep(.2)
    gravar(c['cidade'], 'fontes/temas', 'contratos-obrasgov.json', dict(atualizado_em=data, consultado_em=HOJE, lugar=lugar, obras=L))
    P = [x for x in L if x['da_prefeitura'] and x['natureza'] == 'Obra' and 'Federal' in x['fontes']]
    if not P:
        print('  aviso: o Obrasgov não traz obra federal da prefeitura neste município')
        return []
    extra['obras_federais_por_situacao'] = dict(collections.Counter(x['situacao'] for x in P).most_common())
    f = dict(titulo='Obrasgov.br, API de dados abertos', orgao='Ministério da Gestão e da Inovação em Serviços Públicos', url=lugar, arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/contratos-obrasgov.json',
             conta='obras do município (consulta geometria, por cod_ibge); para cada uma, projeto-investimento?id_projeto_investimento=…; ficam as de natureza "Obra", com fonte de recurso Federal e com o CNPJ da prefeitura em tomadores ou executores')
    comp = ['A situação é a que o órgão responsável informou ao sistema e pode estar desatualizada.', 'Obra de fundo ou autarquia com CNPJ próprio fica de fora.']
    ex = [x for x in P if x['situacao'] == 'Em execução']
    F = [ficha('ctr_obras_federais_execucao', T, len(ex), 'obras', 'Obras com dinheiro federal que estão com a prefeitura e aparecem no Obrasgov como "Em execução"',
               {**f, 'trecho': 'campo situacao igual a "Em execução"', 'partes': [dict(nome=f'Obras federais da prefeitura com situação "{k}"', valor=v, url=lugar, trecho=f'situacao = {k}') for k, v in collections.Counter(x['situacao'] for x in P).most_common()]}, data[:7], forca=3, lacunas=comp)]
    if ex:
        F.append(ficha('ctr_obras_federais_valor', T, round(sum(x['previsto'] for x in ex), 2), 'R$', 'Investimento previsto nas obras com dinheiro federal que estão com a prefeitura e aparecem como "Em execução". É previsão, não gasto',
                       {**f, 'trecho': 'soma do campo vl_investimento_previsto das obras com situacao "Em execução"'}, data[:7], forca=3, lacunas=comp))
    return F


# ---------- Tribunal de Contas do Estado de São Paulo ----------
def tce_pago(c, extra):
    """Pagamentos da prefeitura por modalidade de licitação, dos arquivos de despesa por município."""
    achou = [m['municipio'] for m in pega(TCE + '/api/json/municipios') if simples(m['municipio_extenso']) == simples(c['nome'])]
    if len(achou) != 1:
        print(f'  aviso: o TCE-SP não tem um município com o nome exato "{c["nome"]}"')
        return []
    D, dif = {}, {}
    for ano in range(ESTE - 5, ESTE):
        p = guardado(T, f'despesas-{achou[0]}-{ano}.zip', f'{TCE}/sites/default/files/csv/despesas-{achou[0]}-{ano}.zip')
        s, meses = collections.Counter(), set()
        with zipfile.ZipFile(p) as z:
            for x in csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]), encoding='latin1', newline=''), delimiter=';'):
                if x['tp_despesa'] == 'Valor Pago' and x['ds_orgao'].upper().startswith('PREFEITURA'):
                    s[x['ds_modalidade_lic'].strip()] += round(100 * float(x['vl_despesa'].replace('.', '').replace(',', '.')))
                    meses.add(x['mes_referencia'])
        if len(meses) != 12:
            print(f'  ATENÇÃO: despesas de {ano} no TCE-SP têm {len(meses)} meses; o ano fica de fora')
            continue
        D[str(ano)] = {k: v / 100 for k, v in sorted(s.items())}
    if not D:
        return []
    gravar(c['cidade'], 'fontes/temas', 'contratos-tce-pago.json', dict(fonte=f'{TCE}/sites/default/files/csv/despesas-{achou[0]}-ANO.zip', consultado_em=HOJE, filtro='tp_despesa = "Valor Pago" e ds_orgao começa com PREFEITURA; soma de vl_despesa por ds_modalidade_lic', pago=D))
    direta = {a: round(sum(v for k, v in d.items() if k.startswith(('DISPENSA', 'INEXIG'))), 2) for a, d in D.items()}
    lic = {a: round(sum(v for k, v in d.items() if k and not k.startswith(('DISPENSA', 'INEXIG', 'OUTROS'))), 2) for a, d in D.items()}
    u = max(D)
    url = f'{TCE}/sites/default/files/csv/despesas-{achou[0]}-{u}.zip'
    f = dict(titulo='Portal da Transparência Municipal, despesas por município', orgao='Tribunal de Contas do Estado de São Paulo, com dados enviados pela prefeitura', url=url, arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/contratos-tce-pago.json')
    partes = [dict(nome=f'{k.capitalize() or "Sem informação"}, pago em {u}', valor=v, url=url, trecho=f'ds_modalidade_lic = {k}') for k, v in D[u].items() if not k.startswith('OUTROS')]
    filtro = 'soma de vl_despesa, com tp_despesa "Valor Pago" e ds_orgao da prefeitura, por ds_modalidade_lic'
    fora = ['Salários, encargos, dívida e parte dos repasses a entidades aparecem como "Outros/não aplicável" e não entram.']

    def s(d):
        return [dict(periodo=a, valor=v) for a, v in d.items()]
    return [
        ficha('ctr_pago_licitado', T, lic[u], 'R$', f'Quanto a prefeitura pagou em {u} por compras feitas com licitação (pregão, concorrência e outras modalidades)', {**f, 'trecho': filtro, 'conta': 'soma das modalidades que não são dispensa, inexigível nem outros/não aplicável', 'partes': [p for p in partes if 'DISP' not in p['trecho'] and 'INEX' not in p['trecho']]}, u, serie=s(lic), lacunas=fora),
        ficha('ctr_pago_direto', T, direta[u], 'R$', f'Quanto a prefeitura pagou em {u} por compras feitas sem licitação (dispensa e inexigibilidade)', {**f, 'trecho': filtro, 'conta': 'dispensa + inexigível', 'partes': [p for p in partes if 'DISP' in p['trecho'] or 'INEX' in p['trecho']]}, u, serie=s(direta), lacunas=fora + ['Dispensa e inexigibilidade são previstas em lei.']),
        ficha('ctr_pago_direto_pct', T, round(100 * direta[u] / (direta[u] + lic[u]), 1), '%', f'De cada R$ 100 que a prefeitura pagou em {u} por compras com modalidade informada, quanto foi sem licitação (dispensa e inexigibilidade, divididas pela soma do pago com e sem licitação)',
              {**f, 'trecho': filtro, 'conta': '(dispensa + inexigível) ÷ (dispensa + inexigível + todas as modalidades de licitação) × 100', 'partes': partes}, u, serie=[dict(periodo=a, valor=round(100 * direta[a] / (direta[a] + lic[a]), 1)) for a in D], lacunas=fora),
    ]


def linhas(p):
    """As linhas do .csv que está dentro do .zip, mesmo em Deflate64."""
    with zipfile.ZipFile(p) as z:
        for i in z.infolist():
            if i.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
                with z.open(i) as a:
                    yield from csv.reader(io.TextIOWrapper(a, encoding='utf8', errors='replace', newline=''), delimiter=';')
            else:
                with subprocess.Popen(['unzip', '-p', p, i.filename], stdout=subprocess.PIPE) as sp:
                    yield from csv.reader(io.TextIOWrapper(sp.stdout, encoding='utf8', errors='replace', newline=''), delimiter=';')
                if sp.returncode:
                    raise SystemExit(f'O unzip do sistema não abriu {i.filename} (código {sp.returncode})')


def participantes(ano, enderecos):
    """{município: {entidade: {modalidade: [licitações com participante, com um só, sem participante informado]}}} do estado todo. Guarda só a contagem."""
    p = os.path.join(BRUTOS, f'tce-participantes-{ano}.json')
    if os.path.exists(p):
        return json.load(open(p, encoding='utf8'))
    quem = {}
    for u in enderecos:
        print(f'  lendo {os.path.basename(u)} do TCE-SP (12 arquivos por ano; só na primeira cidade)…', flush=True)
        with tempfile.NamedTemporaryFile(suffix='.zip') as t:
            t.write(baixar(u))
            t.flush()
            L = linhas(t.name)
            topo = next(L)
            m, e, n, mod, cnpj, nome = (topo.index(x) for x in ('Município', 'Entidade', 'Código da Licitação', 'Modalidade de licitação', 'CNPJ do participante candidato', 'Nome do participante candidato'))
            for x in L:
                if len(x) == len(topo) and x[m] != 'Município':
                    s = quem.setdefault((x[m], x[e], x[n].strip(), x[mod]), set())
                    if x[cnpj].strip() or x[nome].strip():
                        s.add(hash(x[cnpj].strip() or x[nome].strip()))
    r = {}
    for (m, e, _, mod), s in quem.items():
        v = r.setdefault(m, {}).setdefault(e, {}).setdefault(mod, [0, 0, 0])
        v[0] += bool(s)
        v[1] += len(s) == 1
        v[2] += not s
    os.makedirs(BRUTOS, exist_ok=True)
    with open(p + '.parte', 'w', encoding='utf8') as a:
        json.dump(r, a, ensure_ascii=False)
    os.replace(p + '.parte', p)
    return r


def tce_participantes(c, extra):
    pg = baixar(TCE + '/conjunto-de-dados').decode('utf8', 'replace')
    D, vazia = {}, {}
    for ano in range(ESTE - 3, ESTE):
        L = {re.search(r'licitacao-(\d{4}-\d\d)', x)[1]: TCE + x for x in re.findall(rf'/sites[^"]*/licitacao-{ano}-\d\d[^"/]*\.zip', pg)}
        if len(L) != 12:
            print(f'  aviso: o TCE-SP tem {len(L)} dos 12 arquivos de licitação de {ano}; o ano fica de fora')
            continue
        for m, es in participantes(ano, [L[k] for k in sorted(L)]).items():
            if simples(m) == simples(c['nome']):
                for e, mods in es.items():
                    if e.upper().startswith('PREFEITURA'):
                        D[str(ano)] = {k: dict(com_participante=v[0], um_so=v[1], sem_informacao=v[2]) for k, v in sorted(mods.items()) if k and 'Direta' not in k}
                        vazia[str(ano)] = sum(mods.get('', [0, 0, 0])[i] for i in (0, 2))  # sem modalidade nem data de edital
    D = {a: d for a, d in D.items() if sum(v['com_participante'] for v in d.values())}
    if not D:
        print('  aviso: sem participantes de licitação desta prefeitura no TCE-SP')
        return []
    gravar(c['cidade'], 'fontes/temas', 'contratos-tce-participantes.json', dict(fonte=TCE + '/conjunto-de-dados', arquivos='licitacao-ANO-MÊS.zip, os 12 meses de cada ano', consultado_em=HOJE,
           metodo='Para cada Código da Licitação da prefeitura, quantos CNPJ do participante candidato diferentes. Contratação direta (dispensa e inexigibilidade) e registro sem modalidade ficam de fora.', licitacoes=D, registros_sem_modalidade=vazia))
    com, um = ({a: sum(v[k] for v in d.values()) for a, d in D.items()} for k in ('com_participante', 'um_so'))
    u = max(D)
    sem = sum(v['sem_informacao'] for v in D[u].values())
    f = dict(titulo='Conjunto de dados: licitações e contratos (Audesp Fase IV)', orgao='Tribunal de Contas do Estado de São Paulo, com dados enviados pela prefeitura', url=TCE + '/conjunto-de-dados', arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/contratos-tce-participantes.json')
    partes = [dict(nome=f'Licitações com um só participante, {u}', valor=um[u], url=f['url'], trecho='CNPJ do participante candidato'), dict(nome=f'Licitações com participante informado, {u}', valor=com[u], url=f['url'], trecho='CNPJ do participante candidato')]
    lac = [f'Licitações da prefeitura sem nenhum participante informado em {u}, que não entram: {sem}.'] if sem else []
    if vazia.get(u):
        lac.append(f'Registros da prefeitura sem a modalidade em {u}, que não entram: {vazia[u]}.')
    conta = 'contagem de "CNPJ do participante candidato" diferentes em cada "Código da Licitação", nos 12 arquivos mensais do ano, só da prefeitura e sem contratação direta'
    return [ficha('ctr_um_so_pct', T, round(100 * um[u] / com[u], 1), '%', f'De cada 100 licitações da prefeitura em {u} com participante informado, quantas tiveram um só (licitações com um participante divididas pelas que informam participante)',
                  {**f, 'trecho': 'colunas "Código da Licitação" e "CNPJ do participante candidato"', 'conta': 'licitações com um só participante ÷ licitações com participante informado × 100; ' + conta, 'partes': partes}, u, serie=[dict(periodo=a, valor=round(100 * um[a] / com[a], 1)) for a in com], lacunas=lac)]


def tce_obras(c, extra):
    ab = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    ab.addheaders = [('User-Agent', 'Mozilla/5.0')]
    try:
        ab.open(PAINEL, timeout=120).read()

        def consulta(nome, **k):
            return json.loads(ab.open(CDA + q(dataAccessId=nome, **{'paramp' + a: v for a, v in k.items()}), timeout=120).read())
        per = consulta('selPeriodo')['resultset']
        num, texto = max(per)
        r = consulta('obrasTabela', Municipio=c['ibge'], Periodo=num, Situacao=-1, FonteRecurso=-1, Contratante=-1, Contratado=-1)
    except (urllib.error.URLError, ValueError, TimeoutError, ConnectionError) as e:
        print(f'  aviso: o painel de obras do TCE-SP não respondeu; as fichas dele ficam de fora ({e})')
        return []
    col = [m['colName'] for m in r['metadata']]
    L = [dict(zip(col, x)) for x in r['resultset']]
    base = datetime.datetime.strptime(re.search(r'\d\d/\d\d/\d{4}', texto)[0], '%d/%m/%Y').date().isoformat()
    L = [dict(situacao=x['ds_situacao'], esfera=x['esfera'], contratante=x['ds_entidade'], ano_do_contrato=x['ano_ajuste'], valor_inicial=x['vl_ajuste']) for x in L]
    gravar(c['cidade'], 'fontes/temas', 'contratos-tce-obras.json', dict(fonte=PAINEL, consulta='obrasTabela', data_base=base, consultado_em=HOJE, observacao='Sem o nome das empresas.', obras=L))
    M = [x for x in L if x['contratante'].upper().startswith('PREFEITURA')]
    if not M:
        print('  aviso: o painel de obras do TCE-SP não traz obra desta prefeitura')
        return []
    n = collections.Counter(x['situacao'] for x in M)
    if set(n) - {'Em execução - no prazo', 'Em execução - atrasada', 'Paralisada'}:
        print(f'  ATENÇÃO: situação nova no painel de obras do TCE-SP: {dict(n)}')
    extra['obras_tce_data_base'] = base
    f = dict(titulo='Painel de Obras', orgao='Tribunal de Contas do Estado de São Paulo, com dados enviados pela prefeitura', url=PAINEL, arquivo_local=f'cidades/{c["cidade"]}/fontes/temas/contratos-tce-obras.json', conta='no painel, filtre o município e conte as linhas da tabela em que o contratante é a prefeitura')
    dia = f'{base[8:]}/{base[5:7]}/{base[:4]}'
    lac = [f'A data-base do painel é {dia}. Obra concluída sai da lista.']

    def o(id_, valor, oque, trecho, uni='obras'):
        return ficha(id_, T, valor, uni, f'{oque}, com data-base de {dia}', {**f, 'trecho': trecho}, base[:7], lacunas=lac)
    return [o('ctr_obras', len(M), 'Obras contratadas pela prefeitura que estavam em andamento ou paradas no painel do Tribunal de Contas', 'tabela de obras, coluna Situação, todas as linhas'),
            o('ctr_obras_atrasadas', n['Em execução - atrasada'], 'Obras da prefeitura em andamento e atrasadas, segundo o painel do Tribunal de Contas', 'situação "Em execução - atrasada"'),
            o('ctr_obras_paradas', n['Paralisada'], 'Obras da prefeitura paradas, segundo o painel do Tribunal de Contas', 'situação "Paralisada"'),
            o('ctr_obras_valor', round(sum(x['valor_inicial'] or 0 for x in M), 2), 'Soma do valor inicial dos contratos das obras da prefeitura que estavam em andamento ou paradas no painel do Tribunal de Contas. É o valor contratado, não o pago', 'coluna do valor inicial do contrato (vl_ajuste)', 'R$')]


def coletar(c):
    extra = {}
    cnpj = cnpj_prefeitura(c)
    F = pncp(c, cnpj, extra) + obrasgov(c, cnpj, extra)
    if c['uf'] == 'SP':
        F += tce_pago(c, extra) + tce_participantes(c, extra) + tce_obras(c, extra)
    else:
        print(f'  aviso: pagamentos por modalidade, participantes de licitação e painel de obras vêm do Tribunal de Contas de São Paulo. Para {c["uf"]}, procure os dados abertos do tribunal de contas do estado ou dos municípios.')
    return F, extra
