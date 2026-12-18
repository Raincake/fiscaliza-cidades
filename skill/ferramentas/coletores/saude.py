"""Saúde: gasto (Tesouro e SIOPS), rede (CNES), equipes (Relatórios Públicos da APS), nascimentos e internações (TabNet do DATASUS).

O TabNet só responde a formulário (POST). A url da ficha abre o formulário; o trecho diz o que marcar nele para refazer o número.
No TabNet, "-" é zero de verdade (está na legenda da tabela); um período que a fonte ainda não publicou não aparece na lista de arquivos e fica fora da série."""
import concurrent.futures, datetime, html, json, os, re, urllib.parse
from .comum import HOJE, RAIZ, TES, baixar, ficha, gravar, ibge_serie, pega, q

UFS = None
T = 'saude'
TAB = 'http://tabnet.datasus.gov.br/cgi/'
SIOPS = 'https://siops-consulta-publica-api.saude.gov.br/v1/'
APS = 'https://relatorioaps-prd.saude.gov.br/cobertura/aps?'
CNES = 'https://apidadosabertos.saude.gov.br/cnes/estabelecimentos/'
MESES = 'Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split()
UBS = ('POSTO DE SAUDE', 'CENTRO DE SAUDE/UNIDADE BASICA', 'UNIDADE DE SAUDE DA FAMILIA')
_formularios = {}


def formulario(d):
    """Os campos de um formulário do TabNet: {campo: [(valor, texto)]}, e as notas da fonte."""
    if d not in _formularios:
        b = baixar(TAB + 'deftohtm.exe?' + d).decode('latin1')
        campos = {m[1]: [(v, html.unescape(t).strip()) for v, t in re.findall(r'(?i)<option[^>]*value="?([^">]*)"?[^>]*>\s*([^<\n]*)', m[2])] for m in re.finditer(r'(?is)<select[^>]*name="?([^" >]+)"?[^>]*>(.*?)</select>', b)}
        if 'Arquivos' not in campos:
            raise SystemExit(f'O TabNet não devolveu o formulário {d}')
        _formularios[d] = campos, re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', b)))
    return _formularios[d]


def tabnet(d, ibge, linha, incremento, arquivos, coluna='--Não-Ativa--', filtros=None):
    """Devolve {linha: {coluna: número}}, só da cidade. filtros: {campo: (textos das opções)}."""
    campos, _ = formulario(d)
    filtros = dict(filtros or {})
    cidade = [v for v, t in campos['SMunicípio'] if t.startswith(ibge[:6])]
    if len(cidade) != 1:
        raise SystemExit(f'O TabNet não tem a cidade {ibge[:6]} em {d}')
    pares = [('Linha', linha), ('Coluna', coluna), ('Incremento', incremento)] + [('Arquivos', a) for a in arquivos]
    for c, op in campos.items():
        if not c.startswith('S'):
            continue
        if c == 'SMunicípio':
            v = cidade
        elif c[1:] in filtros:
            quer = filtros.pop(c[1:])
            v = [x for x, t in op if t in quer]
            if len(v) != len(quer):
                raise SystemExit(f'Opções mudaram no TabNet, {d}, {c[1:]}: {quer}')
        else:
            v = ['TODAS_AS_CATEGORIAS__']
        pares += [(c, x) for x in v]
    if filtros:
        raise SystemExit(f'Campo não existe no TabNet, {d}: {list(filtros)}')
    pares += [('formato', 'prn'), ('mostre', 'Mostra')]
    corpo = '&'.join(urllib.parse.quote(k, encoding='latin1') + '=' + urllib.parse.quote(v, encoding='latin1') for k, v in pares).encode()
    r = html.unescape(re.sub('<[^>]+>', '', baixar(TAB + 'tabcgi.exe?' + d, dados=corpo).decode('latin1')))
    if f': {ibge[:6]} ' not in r and 'Nenhum registro' not in r:
        raise SystemExit(f'O TabNet não confirmou a cidade em {d}')
    ls = [[c.strip().strip('"') for c in x.strip().split(';')] for x in r.split('\n') if x.startswith('"')]
    n = lambda x: 0 if x in ('-', '') else float(x.replace('.', '').replace(',', '.')) if ',' in x else int(x.replace('.', ''))
    return {x[0]: dict(zip(ls[0][1:], map(n, x[1:]))) for x in ls[1:]} if ls else {}


def arquivos(d):
    """{período: arquivo}; período "2025" ou "2025-12"."""
    r = {}
    for v, t in formulario(d)[0]['Arquivos']:
        m = re.match(r'(\w{3})/(\d{4})$', t)
        r[f'{m[2]}-{MESES.index(m[1]) + 1:02d}' if m else t] = v
    return r


def final(d):
    """Último ano com dado final, dito na nota da própria fonte."""
    m = re.search(r'Dados finais dispon[ií]veis at[eé] (\d{4})', formulario(d)[1])
    if not m:
        raise SystemExit(f'A nota do TabNet sobre dados finais mudou: {d}')
    return int(m[1])


def serie(d):
    return [{'periodo': k, 'valor': v} for k, v in sorted(d.items()) if v is not None]


def cidade_do_hospital(codigos):
    """{código CNES: município de 6 dígitos}, guardado em _brutos para as próximas cidades."""
    p = os.path.join(RAIZ, '_brutos', T, 'cnes-municipio.json')
    sabe = json.load(open(p, encoding='utf8')) if os.path.exists(p) else {}
    falta = [c for c in codigos if c not in sabe]
    if falta:
        with concurrent.futures.ThreadPoolExecutor(6) as ex:
            for c, r in zip(falta, ex.map(lambda c: pega(CNES + str(int(c))), falta)):
                if r.get('codigo_municipio'):
                    sabe[c] = str(r['codigo_municipio'])
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'w', encoding='utf8') as a:
            json.dump(sabe, a, indent=0, sort_keys=True)
    sem = [c for c in codigos if c not in sabe]
    if sem:
        raise SystemExit(f'CNES sem município para os hospitais {sem}')
    return sabe


def coletar(c):
    ibge, uf, F, bruto = c['ibge'], c['uf'].lower(), [], {}
    local = f'cidades/{c["cidade"]}/fontes/temas/saude-resumo.json'
    ano_atual = datetime.date.today().year

    # 1. Gasto: Tesouro (DCA, Anexo I-E)
    contas = {'saude': r'10 - ', 'hospitalar': r'10\.302 - ', 'tudo': r'Despesas Exceto Intra'}
    G = {k: {} for k in contas}
    for ano in range(2018, ano_atual):
        pagas = [i for i in pega(TES + 'dca?' + q(an_exercicio=ano, no_anexo='DCA-Anexo I-E', id_ente=ibge, limit=5000))['items'] if i['coluna'] == 'Despesas Pagas']
        for k, p in contas.items():  # a primeira linha é a do bloco sem repasses entre órgãos
            G[k][str(ano)] = next((i['valor'] for i in pagas if re.match(p, i['conta'])), None)
    bruto['dca_despesas_pagas'] = G
    s = serie(G['saude'])
    if s:
        u = s[-1]['periodo']
        url = TES + 'dca?' + q(an_exercicio=u, no_anexo='DCA-Anexo I-E', id_ente=ibge)
        dca = lambda trecho, **k: {'titulo': 'SICONFI · DCA, Anexo I-E, função 10', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': url, 'arquivo_local': local, 'trecho': trecho, **k}
        nota = 'Conta só o orçamento do próprio ano, sem as contas de anos anteriores pagas depois.'
        parte = lambda nome, k, t: {'nome': nome, 'valor': G[k][u], 'url': url, 'trecho': t + ' · Despesas Pagas'}
        F.append(ficha('sau_despesa_paga', T, G['saude'][u], 'R$', f'O que a prefeitura pagou das despesas de {u} com saúde', dca('10 - Saúde · Despesas Pagas'), u, serie=s, nota=nota + ' Inclui dinheiro da prefeitura, do estado e da União que passa pelo orçamento municipal.'))
        F.append(ficha('sau_parte_despesa', T, round(100 * G['saude'][u] / G['tudo'][u], 2), '%', f'Parte do que a prefeitura pagou em {u} que foi para a saúde: despesa paga com saúde dividida pela despesa paga total, sem os repasses entre órgãos da prefeitura',
                       dca('10 - Saúde ÷ Despesas Exceto Intraorçamentárias · Despesas Pagas', conta=f'{G["saude"][u]:.2f} ÷ {G["tudo"][u]:.2f} × 100', partes=[parte('Pago com saúde', 'saude', '10 - Saúde'), parte('Total pago', 'tudo', 'Despesas Exceto Intraorçamentárias')]), u,
                       serie=serie({a: round(100 * v / G['tudo'][a], 2) if v and G['tudo'][a] else None for a, v in G['saude'].items()}), nota=nota))
        api, pop = ibge_serie(6579, 9324, ibge)
        pop = {x['periodo']: x['valor'] for x in pop}
        hab = {a: round(v / pop[a], 2) for a, v in G['saude'].items() if v and a in pop}
        bruto['populacao_estimada_ibge'] = {a: pop[a] for a in hab}
        if hab:
            h = max(hab)
            url_h = url.replace(f'an_exercicio={u}', f'an_exercicio={h}')
            F.append(ficha('sau_despesa_hab', T, hab[h], 'R$/hab.', f'Despesa com saúde paga pela prefeitura por morador em {h}: despesa paga dividida pela população estimada pelo IBGE para o mesmo ano',
                           {**dca('10 - Saúde · Despesas Pagas ÷ população residente estimada (IBGE, tabela 6579)', conta=f'{G["saude"][h]:.2f} ÷ {pop[h]}', partes=[{'nome': 'Pago com saúde', 'valor': G['saude'][h], 'url': url_h, 'trecho': '10 - Saúde · Despesas Pagas'}, {'nome': 'População estimada', 'valor': pop[h], 'api': api, 'trecho': f'variável 9324, período {h}'}]), 'url': url_h}, h,
                           serie=serie(hab), nota='O IBGE não publicou estimativa para 2022 e 2023, e esses anos ficam fora. Até 2021, a estimativa usava uma base anterior ao Censo de 2022. Por isso, os valores até 2021 e os de 2024 em diante não se comparam diretamente. A conta usa só moradores: turistas e quem tem casa de temporada também usam a rede.'))
        F.append(ficha('sau_hospitalar_paga', T, G['hospitalar'].get(u), 'R$', f'O que a prefeitura pagou das despesas de {u} com hospitais, pronto atendimento e especialidades', dca('10.302 - Assistência Hospitalar e Ambulatorial · Despesas Pagas'), u, serie=serie(G['hospitalar']), nota=nota + ' A prefeitura escolhe em que linha registra cada gasto: parte do pessoal pode estar em "Administração Geral".'))

    # 2. Dinheiro do SUS recebido: SIOPS
    R = {}
    for ano in range(2018, ano_atual):
        url = SIOPS + f'rreo/municipal/{ibge[:2]}/{ibge[:6]}/{ano}/2'
        d = {i['dsItem'].strip(): i['vl_coluna3'] for i in pega(url)}
        if 'Provenientes da União' in d and 'Provenientes dos Estados' in d and d['Provenientes da União'] > 0:
            R[str(ano)] = dict(uniao=d['Provenientes da União'], estado=d['Provenientes dos Estados'], url=url)
    bruto['siops_transferencias'] = R
    if R:
        u = max(R)
        x = R[u]
        zero = [a for a, v in R.items() if not v['estado']]
        F.append(ficha('sau_repasses_sus', T, round(x['uniao'] + x['estado'], 2), 'R$', f'Dinheiro que a prefeitura recebeu da União e do estado para a saúde em {u}',
                       {'titulo': 'SIOPS · RREO, Anexo 12, 6º bimestre', 'orgao': 'Ministério da Saúde, com dados enviados pela prefeitura', 'url': x['url'], 'arquivo_local': local, 'trecho': 'Receitas de transferências para a saúde · Provenientes da União + Provenientes dos Estados · receitas realizadas (vl_coluna3)',
                        'conta': f'{x["uniao"]:.2f} + {x["estado"]:.2f}', 'partes': [{'nome': 'Da União', 'valor': x['uniao'], 'url': x['url'], 'trecho': 'Provenientes da União · vl_coluna3'}, {'nome': 'Do estado', 'valor': x['estado'], 'url': x['url'], 'trecho': 'Provenientes dos Estados · vl_coluna3'}]}, u,
                       serie=serie({a: round(v['uniao'] + v['estado'], 2) for a, v in R.items()}), nota='Não inclui o que o estado e a União gastam direto na cidade, como um hospital estadual.' + (f' Em {", ".join(zero)}, a prefeitura declarou zero do estado.' if zero else '')))

    # 3. Rede: CNES no TabNet, dezembro de cada ano e o mês mais novo
    def fonte(d, nome, orgao, trecho, **k):
        return {'titulo': nome, 'orgao': orgao, 'url': TAB + 'deftohtm.exe?' + d, 'arquivo_local': local, 'trecho': trecho, **k}

    def cnes(d, incremento, **k):
        a = arquivos(d)
        meses = [m for m in a if m == max(a) or (m.endswith('-12') and m >= '2015')]
        t = tabnet(d, ibge, 'Ano/mês_compet.', incremento, [a[m] for m in meses], **k)
        col = 'Administração Pública Municipal' if k.get('coluna') else None
        r = {}
        for m in meses:  # linha ausente = nenhuma unidade registrada
            l = t.get(f'{m[:4]}/{MESES[int(m[5:]) - 1]}', {})
            r[m] = l.get(col, 0) if col else next(iter(l.values()), 0)
        return r, max(a)
    MS = 'Ministério da Saúde, com dados enviados pelos estabelecimentos e gestores'
    CN = 'CNES, Cadastro Nacional de Estabelecimentos de Saúde · TabNet, '
    d = f'cnes/cnv/estab{uf}.def'
    v, u = cnes(d, 'Quantidade', coluna='Esfera_Jurídica', filtros={'Tipo_de_Estabelecimento': UBS})
    bruto['cnes_ubs_municipais'] = v
    F.append(ficha('sau_ubs', T, v[u], 'unidades', 'Postos e unidades básicas de saúde da prefeitura', fonte(d, CN + 'Estabelecimentos por Tipo', MS, 'Linha: Ano/mês compet. · Coluna: Esfera Jurídica (Administração Pública Municipal) · Tipo de Estabelecimento: ' + ', '.join(UBS)), u, serie=serie(v), nota='Só unidades de natureza municipal e ativas no cadastro. O número não diz o tamanho, o horário nem quantas equipes há em cada uma.'))
    L, N = {}, {}
    for chave, d, inc in (('sus', f'cnes/cnv/leiint{uf}.def', 'Qtd_SUS'), ('nao_sus', f'cnes/cnv/leiint{uf}.def', 'Quantidade_Não_SUS'), ('compl_sus', f'cnes/cnv/leiuti{uf}.def', 'Quantidade_SUS')):
        L[chave], u = cnes(d, inc)
        natureza = tabnet(d, ibge, 'Esfera_Jurídica', inc, [arquivos(d)[u]])
        n = {k.strip('. '): next(iter(x.values())) for k, x in natureza.items()}
        bruto['cnes_leitos_' + chave] = {'serie': L[chave], 'mes': u, 'por_natureza': n}
        if n.get('Total', 0) != L[chave][u]:
            raise SystemExit(f'Leitos por natureza não somam o total em {d}')
        # de quem são os leitos: só as linhas de detalhe, sem os subtotais nem o total
        N[chave] = [{'nome': k, 'valor': v, 'url': TAB + 'deftohtm.exe?' + d, 'trecho': f'Linha: Esfera Jurídica ({k}) · Conteúdo: {inc.replace("_", " ")}'} for k, v in n.items() if v and k not in ('Total', 'Administração Pública', 'Entidades Empresariais')]
    d, nota = f'cnes/cnv/leiint{uf}.def', 'Leitos registrados por hospitais públicos, filantrópicos e particulares da cidade: não são só da prefeitura. Não conta UTI. Leito registrado não é leito vago, nem reservado a moradores. O município pode contratar e pagar, pelo SUS, leitos de um hospital que não é dele: o CNES mostra isso no tipo de gestão.'
    conta = lambda k: {'conta': ' + '.join(str(x['valor']) for x in N[k]), 'partes': N[k]} if N[k] else {}
    F.append(ficha('sau_leitos_sus', T, L['sus'][u], 'leitos', 'Leitos de internação para o SUS nos hospitais da cidade', fonte(d, CN + 'Leitos de internação', MS, 'Linha: Ano/mês compet. · Conteúdo: Qtd SUS', **conta('sus')), u, serie=serie(L['sus']), nota=nota))
    F.append(ficha('sau_leitos_nao_sus', T, L['nao_sus'][u], 'leitos', 'Leitos de internação que não são do SUS nos hospitais da cidade', fonte(d, CN + 'Leitos de internação', MS, 'Linha: Ano/mês compet. · Conteúdo: Quantidade Não SUS', **conta('nao_sus')), u, serie=serie(L['nao_sus']), nota=nota))
    F.append(ficha('sau_leitos_uti_sus', T, L['compl_sus'][u], 'leitos', 'Leitos do SUS de UTI e de cuidados intermediários nos hospitais da cidade', fonte(f'cnes/cnv/leiuti{uf}.def', CN + 'Leitos Complementares', MS, 'Linha: Ano/mês compet. · Conteúdo: Quantidade SUS', **conta('compl_sus')), u, serie=serie(L['compl_sus']), nota='A fonte chama de "leitos complementares": soma UTI, cuidados intermediários e isolamento (e, nos anos da pandemia, os de Covid-19), de adultos, crianças e recém-nascidos. Não são só da prefeitura.'))

    # 4. Equipes de atenção primária
    url = APS + q(unidadeGeografica='MUNICIPIO', coUf=ibge[:2], coMunicipio=ibge[:6], nuCompInicio='202101', nuCompFim=f'{ano_atual}12')
    r = sorted(({**x, 'mes': f'{x["nuComp"][3:]}-{x["nuComp"][:2]}'} for x in pega(url)), key=lambda x: x['mes'])
    if r:
        x = r[-1]
        bruto['aps_cobertura'] = [{k: y[k] for k in ('mes', 'qtPopulacao', 'nuAnoReferencia', 'qtEsf', 'qtEap30', 'qtEap20', 'qtCapacidadeEquipe', 'qtCobertura')} for y in r]
        aps = lambda t, **k: {'titulo': 'Relatórios Públicos da APS · Cobertura da Atenção Primária', 'orgao': 'Ministério da Saúde', 'url': url, 'arquivo_local': local, 'trecho': f'nuComp {x["nuComp"]} · {t}', **k}
        F.append(ficha('sau_equipes', T, x['qtEsf'], 'equipes', 'Equipes de Saúde da Família que o Ministério da Saúde conta na cobertura da atenção primária', aps('campo qtEsf'), x['mes'], serie=[{'periodo': y['mes'], 'valor': y['qtEsf']} for y in r]))
        F.append(ficha('sau_cobertura', T, x['qtCobertura'], '%', 'Cobertura da atenção primária: quantas pessoas as equipes têm capacidade de acompanhar, dividido pela população',
                       aps('campo qtCobertura', conta=f'{x["qtCapacidadeEquipe"]} ÷ {x["qtPopulacao"]} × 100', partes=[{'nome': 'Capacidade das equipes', 'valor': x['qtCapacidadeEquipe'], 'url': url, 'trecho': 'qtCapacidadeEquipe'}, {'nome': 'População usada pelo Ministério', 'valor': x['qtPopulacao'], 'url': url, 'trecho': f'qtPopulacao, referência {x["nuAnoReferencia"]}'}]), x['mes'],
                       serie=[{'periodo': y['mes'], 'valor': y['qtCobertura']} for y in r], nota='Mede capacidade, não atendimento: cada equipe de Saúde da Família conta como 3.500 pessoas (Nota Técnica 2/2025 do Ministério da Saúde). Pode passar de 100%. A população usada na conta muda de um ano para o outro, e isso também mexe no percentual.'))

    # 5. Nascimentos e pré-natal, pelo município onde a mãe morava
    dn = f'sinasc/cnv/nv{uf}.def'
    fim = final(dn)
    an = arquivos(dn)
    anos = [str(a) for a in range(fim - 12, fim + 1)]
    t = tabnet(dn, ibge, 'Ano_do_nascimento', 'Nascim_p/resid.mãe', [an[a] for a in anos], coluna='Consult_pré-natal')
    nasc = {a: t.get(a, {}).get('Total', 0) for a in anos}
    sete = {a: t.get(a, {}).get('7 ou mais consultas', 0) for a in anos}
    u = str(fim)
    SN = 'SINASC, Sistema de Informações sobre Nascidos Vivos · TabNet'
    if nasc[u]:
        F.append(ficha('sau_nascidos', T, nasc[u], 'bebês', f'Bebês nascidos vivos em {u}, filhos de mães que moram na cidade', fonte(dn, SN, 'Ministério da Saúde', 'Linha: Ano do nascimento · Conteúdo: Nascim p/resid.mãe'), u, serie=serie(nasc), nota='Conta pelo endereço da mãe, mesmo que o parto tenha sido em outra cidade.'))
        F.append(ficha('sau_prenatal', T, round(100 * sete[u] / nasc[u], 2), '%', f'Bebês nascidos em {u} cujas mães fizeram 7 ou mais consultas de pré-natal, divididos por todos os nascidos vivos de mães da cidade',
                       fonte(dn, SN, 'Ministério da Saúde', 'Linha: Ano do nascimento · Coluna: Consult pré-natal (7 ou mais consultas ÷ Total) · Conteúdo: Nascim p/resid.mãe', conta=f'{sete[u]} ÷ {nasc[u]} × 100', partes=[{'nome': '7 ou mais consultas', 'valor': sete[u], 'url': TAB + 'deftohtm.exe?' + dn, 'trecho': f'linha {u}, coluna 7 ou mais consultas'}, {'nome': 'Nascidos vivos', 'valor': nasc[u], 'url': TAB + 'deftohtm.exe?' + dn, 'trecho': f'linha {u}, coluna Total'}]), u,
                       serie=serie({a: round(100 * sete[a] / nasc[a], 2) if nasc[a] else None for a in anos}), nota='Soma a rede pública e a particular. O total inclui os registros sem informação de consultas.'))
    bruto['nascidos_vivos'], bruto['sete_ou_mais_consultas'] = nasc, sete

    # 6. Internações do SUS de quem mora na cidade, e quantas foram em hospital de outra
    d = f'sih/cnv/nr{uf}.def'
    a = arquivos(d)
    anos = [str(x) for x in range(2018, ano_atual) if f'{x}-12' in a]
    arq = [a[f'{x}-{m:02d}'] for x in anos for m in range(1, 13)]
    t = tabnet(d, ibge, 'Ano_processamento', 'Internações', arq)
    tot = {x: next(iter(t.get(x, {}).values()), 0) for x in anos}
    h = {k[:7]: v for k, v in tabnet(d, ibge, 'Estabelecimento', 'Internações', arq, coluna='Ano_processamento').items() if k[:7].isdigit() and v.get('Total')}
    onde = cidade_do_hospital(sorted(h))
    aqui = {x: sum(v.get(x, 0) for k, v in h.items() if onde[k] == ibge[:6]) for x in anos}
    bruto['internacoes_sus'] = {'total': tot, 'em_hospitais_da_cidade': aqui, 'cnes_dos_hospitais_da_cidade': [k for k in h if onde[k] == ibge[:6]]}
    u = anos[-1]
    SI = 'SIH/SUS, Morbidade Hospitalar do SUS por local de residência · TabNet'
    if tot[u]:
        F.append(ficha('sau_internacoes', T, tot[u], 'internações', f'Internações pelo SUS de moradores da cidade em {u}, em qualquer hospital', fonte(d, SI, 'Ministério da Saúde', 'Linha: Ano processamento · Conteúdo: Internações'), u, serie=serie(tot), nota='Conta internações, não pessoas: quem foi internado duas vezes aparece duas vezes. Inclui partos e procedimentos de hospital-dia. Não inclui plano de saúde nem particular.'))
        F.append(ficha('sau_internacoes_fora', T, round(100 * (tot[u] - aqui[u]) / tot[u], 2), '%', f'Internações de moradores pelo SUS em {u} que foram em hospitais de outras cidades, divididas por todas as internações de moradores pelo SUS',
                       fonte(d, SI + ', com o município de cada hospital no CNES', 'Ministério da Saúde', 'Linha: Estabelecimento · Coluna: Ano processamento · Conteúdo: Internações. Hospitais da cidade, pelo código CNES: ' + ', '.join(bruto['internacoes_sus']['cnes_dos_hospitais_da_cidade']), conta=f'({tot[u]} − {aqui[u]}) ÷ {tot[u]} × 100',
                             partes=[{'nome': 'Internações de moradores', 'valor': tot[u], 'url': TAB + 'deftohtm.exe?' + d, 'trecho': f'Linha: Ano processamento, {u}'}, {'nome': 'Em hospitais da própria cidade', 'valor': aqui[u], 'url': TAB + 'deftohtm.exe?' + d, 'trecho': f'Linha: Estabelecimento, {u}, soma dos hospitais da cidade'}]), u,
                       serie=serie({x: round(100 * (tot[x] - aqui[x]) / tot[x], 2) if tot[x] else None for x in anos}), nota='Ser internado em outra cidade pode ser o previsto: o SUS organiza hospitais e especialidades por região.'))
    gravar(c['cidade'], 'fontes/temas', 'saude-resumo.json', dict(ibge=ibge, consultado_em=HOJE, **bruto))
    return F, {}
