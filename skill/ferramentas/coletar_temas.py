#!/usr/bin/env python3
"""Coleta os temas Orçamento e contas, Saneamento e água e Assistência social de uma cidade.

Uso:  python3 skill/ferramentas/coletar_temas.py <cidade> [--sinisa PASTA]
Só usa a biblioteca padrão. Lê o código IBGE em cidades/<cidade>/config.json e grava:
  cidades/<cidade>/temas/orcamento.json, saneamento.json e assistencia.json  (fichas com séries)
  cidades/<cidade>/fontes/temas/*.json                                       (recorte do que veio de cada fonte)
--sinisa: pasta com os .zip do SINISA (baixe os da lista SINISA abaixo). Sem ela, o script baixa.

Regras: número só entra como a fonte publicou; campo vazio ou zerado por falta de envio não vira zero;
um mês ou ano que falta fica fora da série (nunca é completado).
"""
import datetime, io, json, os, re, sys, tempfile, time, urllib.parse, urllib.request, zipfile
import xml.etree.ElementTree as ET

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HOJE = datetime.date.today().isoformat()
TES = 'https://apidatalake.tesouro.gov.br/ords/siconfi/tt/'
IBGE = 'https://servicodados.ibge.gov.br/api/v3/agregados/'
MDS = 'https://aplicacoes.mds.gov.br/sagi/servicos/misocial'
MC = 'https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/saneamento/sinisa/'
SINISA = {  # chave: (endereço, nomes dos arquivos dentro do zip)
    'agua2024': (MC + 'resultados-sinisa/SINISA_Resultados_Ref2024.zip', r'Base Municipal.*Indicadores'),
    'agua2023': (MC + 'arquivos/SINISA_Resultados_Ref2023.zip', r'Base Municipal.*Indicadores'),
    'esgoto2024': (MC + 'resultados-sinisa/SINISA_ESGOTO_Planilhas_2024.zip', r'Base Municipal.*Indicadores'),
    'residuos2024': (MC + 'resultados-sinisa/SINISA_RESIDUOS_planilhas_2024.zip', r'Formulario_Manejo'),
    'drenagem2024': (MC + 'resultados-sinisa/SINISA_AGUASPLUVIAIS_Informacoes_Indicadores_2025.zip', r'Formularios_(Financeiros|Infraestruturas|Tecnicos)'),
}
SIOPS = 'https://siops-consulta-publica-api.saude.gov.br/v1/'
PAGINA_SINISA = MC + 'resultados-sinisa/resultados-sinisa-2025'


def baixar(u, n=5):
    for t in range(n):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=180).read()
        except Exception as e:
            erro = e
            time.sleep(2 + 2 * t)
    raise SystemExit(f'fonte fora do ar: {u}\n{erro}')


def pega(u):
    return json.loads(baixar(u))


def q(**k):
    return urllib.parse.urlencode(k, quote_via=urllib.parse.quote)


# ---------- planilhas .xlsx sem dependência ----------
NS = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
RID = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'


def linhas_cidade(b, ibge):
    """{código do campo: valor} juntando todas as abas em que a cidade tem uma única linha."""
    z = zipfile.ZipFile(io.BytesIO(b))
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for _, e in ET.iterparse(z.open('xl/sharedStrings.xml')):
            if e.tag == NS + 'si':
                ss.append(''.join(t.text or '' for t in e.iter(NS + 't')))
                e.clear()
    rel = {r.get('Id'): r.get('Target') for r in ET.parse(z.open('xl/_rels/workbook.xml.rels')).getroot()}
    saida = {}
    for s in ET.parse(z.open('xl/workbook.xml')).iter(NS + 'sheet'):
        alvo = rel[s.get(RID)].lstrip('/')
        cab, achadas, n = {}, [], 0
        for _, e in ET.iterparse(z.open(alvo if alvo.startswith('xl/') else 'xl/' + alvo)):
            if e.tag != NS + 'row':
                continue
            n += 1
            d = {}
            for c in e.iter(NS + 'c'):
                v, i = c.find(NS + 'v'), c.find(NS + 'is')
                x = ss[int(v.text)] if c.get('t') == 's' and v is not None else v.text if v is not None else ''.join(t.text or '' for t in i.iter(NS + 't')) if i is not None else None
                if x and x.strip():
                    d[re.match('[A-Z]+', c.get('r'))[0]] = x.strip()
            if n <= 14:
                for col, v in d.items():
                    m = re.fullmatch(r'([A-Z]{3}\d{4}[A-Z]?)\s*\*?', v)
                    if m:
                        cab[col] = m[1]
            if any(str(v).split('.')[0] == ibge for v in list(d.values())[:8]):
                achadas.append(d)
            e.clear()
        if len(achadas) == 1:
            saida.update({cod: achadas[0].get(col) for col, cod in cab.items()})
    return saida


def sinisa(chave, ibge, pasta):
    url, filtro = SINISA[chave]
    nome = os.path.join(pasta, os.path.basename(url))
    if not os.path.exists(nome):
        open(nome, 'wb').write(baixar(url))
    r = {}
    def abrir(z):
        for i in z.namelist():
            if i.endswith('.zip'):
                abrir(zipfile.ZipFile(io.BytesIO(z.read(i))))
            elif i.endswith('.xlsx') and re.search(filtro, i, re.I):
                r.update(linhas_cidade(z.read(i), ibge))
    abrir(zipfile.ZipFile(nome))
    return r


def num(x):
    try:
        return round(float(x), 4)
    except (TypeError, ValueError):
        return None


# ---------- ficha ----------
def ficha(id_, tema, valor, unidade, afirmacao, fonte, periodo, forca=4, serie=None, lacunas=None, nota=None):
    if valor is None:
        return None
    f = dict(id=id_, tema=tema, valor=valor, unidade=unidade, afirmacao=afirmacao, forca=forca, etiqueta='oficial', periodo=periodo,
             fonte={**fonte, 'consultado_em': HOJE}, lacunas=lacunas or [], verificado_por='skill/ferramentas/coletar_temas.py', historico=[])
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


def orcamento(cidade, ibge):
    T, anos, bruto, S = 'orcamento', [], {}, {}
    def por(nome, ano, v):
        if v is not None:
            S.setdefault(nome, []).append({'periodo': str(ano), 'valor': v})
    for ano in range(2022, datetime.date.today().year):
        dca = pega(TES + 'dca?' + q(an_exercicio=ano, id_ente=ibge, limit=5000))['items']
        if not dca:
            continue
        anos.append(ano)
        def rec(cod):
            it = [i for i in dca if i['anexo'] == 'DCA-Anexo I-C' and i['cod_conta'] == cod]
            b = sum(i['valor'] for i in it if i['coluna'] == 'Receitas Brutas Realizadas')
            return round(b - sum(i['valor'] for i in it if i['coluna'] != 'Receitas Brutas Realizadas'), 2) if it else None
        def des(prefixo, coluna):
            return next((i['valor'] for i in dca if i['anexo'] == 'DCA-Anexo I-D' and i['coluna'] == coluna and i['conta'].startswith(prefixo)), None)
        r = dict(receita=rec('TotalReceitas'), iptu=rec('RO1.1.1.2.50.0.0'), iss=rec('RO1.1.1.4.51.1.0'), itbi=rec('RO1.1.1.2.53.0.0'), icms=rec('RO1.7.2.1.50.0.0'), fpm=rec('RO1.7.1.1.51.0.0'),
                 uniao=rec('RO1.7.1.0.00.0.0'), estado=rec('RO1.7.2.0.00.0.0'), empenhada=des('Total Geral', 'Despesas Empenhadas'), paga=des('Total Geral', 'Despesas Pagas'),
                 invest_empenhado=des('4.4.00', 'Despesas Empenhadas'), invest_pago=des('4.4.00', 'Despesas Pagas'))
        rgf = pega(TES + 'rgf?' + q(an_exercicio=ano, in_periodicidade='Q', nr_periodo=3, co_tipo_demonstrativo='RGF', co_poder='E', id_ente=ibge, limit=5000))['items']
        r['pessoal_pct'] = next((i['valor'] for i in rgf if i['anexo'] == 'RGF-Anexo 01' and i['conta'].startswith('DESPESA TOTAL COM PESSOAL') and i['coluna'].startswith('%')), None)
        r['divida_pct'] = next((i['valor'] for i in rgf if i['anexo'] == 'RGF-Anexo 02' and i['conta'].startswith('% da DCL') and '3º' in i['coluna']), None)
        s14 = pega(TES + 'rreo?' + q(an_exercicio=ano, nr_periodo=6, co_tipo_demonstrativo='RREO', no_anexo='RREO-Anexo 14', id_ente=ibge, limit=5000))['items']
        def ap(txt):
            return next((i['valor'] for i in s14 if txt in i['conta'] and i['coluna'].startswith('% Aplicado')), None)
        r['educacao_pct'] = ap('Manutenção e Desenvolvimento do En')
        sio = pega(SIOPS + f'rreo/municipal/{ibge[:2]}/{ibge[:6]}/{ano}/2')
        r['saude_pct'] = next((i['vl_coluna2'] for i in sio if i['dsItem'].strip().startswith('PERCENTUAL DA RECEITA')), None) or None
        r['receita_rreo'] = next((i['valor'] for i in s14 if i['conta'] == 'Receitas Realizadas'), None)
        bruto[ano] = r
        for k, v in r.items():
            por(k, ano, v)
        if r['receita'] and r['empenhada']:
            por('saldo', ano, round(r['receita'] - r['empenhada'], 2))
        if r['receita'] and r['uniao'] is not None and r['estado'] is not None:
            por('transf_pct', ano, round((r['uniao'] + r['estado']) / r['receita'] * 100, 2))
    u = anos[-1]
    ipca = pega(IBGE + '1737/periodos/' + urllib.parse.quote('|'.join(f'{a}12' for a in anos)) + '/variaveis/2266?localidades=N1%5Ball%5D')[0]['resultados'][0]['series'][0]['serie']
    pop = pega(IBGE + f'6579/periodos/{u}/variaveis/9324?localidades=N6%5B{ibge}%5D')[0]['resultados'][0]['series'][0]['serie'].get(str(u))
    def ult(k):
        s = S.get(k) or []
        return s[-1]['valor'] if s and s[-1]['periodo'] == str(u) else None
    def fo(doc, trecho, ep, **k):
        return {'titulo': f'SICONFI · {doc}', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': TES + ep + '?' + q(**k, id_ente=ibge), 'arquivo_local': f'cidades/{cidade}/fontes/temas/siconfi-resumo.json', 'trecho': trecho}
    ic = fo('DCA, Anexo I-C (receitas)', 'TOTAL DAS RECEITAS (III) = (I + II), receitas brutas realizadas menos deduções', 'dca', an_exercicio=u, no_anexo='DCA-Anexo I-C')
    idd = fo('DCA, Anexo I-D (despesas)', 'Total Geral da Despesa', 'dca', an_exercicio=u, no_anexo='DCA-Anexo I-D')
    r1 = fo('RGF, Anexo 1, 3º quadrimestre', 'DESPESA TOTAL COM PESSOAL - DTP · % sobre a RCL Ajustada', 'rgf', an_exercicio=u, in_periodicidade='Q', nr_periodo=3, co_tipo_demonstrativo='RGF', no_anexo='RGF-Anexo 01', co_poder='E')
    r2 = fo('RGF, Anexo 2, 3º quadrimestre', '% da DCL sobre a RCL AJUSTADA (III/VI)', 'rgf', an_exercicio=u, in_periodicidade='Q', nr_periodo=3, co_tipo_demonstrativo='RGF', no_anexo='RGF-Anexo 02', co_poder='E')
    r14 = fo('RREO, Anexo 14, 6º bimestre', '% Aplicado Até o Bimestre', 'rreo', an_exercicio=u, nr_periodo=6, co_tipo_demonstrativo='RREO', no_anexo='RREO-Anexo 14')
    F = [
        ficha('orc_receita', T, ult('receita'), 'R$', f'Tudo o que a prefeitura arrecadou em {u}, já sem o que vai para o Fundeb', ic, str(u), serie=S.get('receita')),
        ficha('orc_despesa_empenhada', T, ult('empenhada'), 'R$', f'Tudo o que a prefeitura se comprometeu a gastar (empenhou) em {u}', idd, str(u), serie=S.get('empenhada')),
        ficha('orc_despesa_paga', T, ult('paga'), 'R$', f'Tudo o que a prefeitura pagou em {u}', idd, str(u), serie=S.get('paga')),
        ficha('orc_saldo', T, ult('saldo'), 'R$', f'Diferença entre o que entrou e o que foi empenhado em {u}', ic, str(u), serie=S.get('saldo'), nota='Conta: receita total menos despesa empenhada. Inclui o dinheiro da previdência dos servidores, que é guardado para aposentadorias. Não é dinheiro livre.'),
        ficha('orc_receita_hab', T, round(ult('receita') / int(pop), 2) if pop and ult('receita') else None, 'R$/hab.', f'Arrecadação por morador em {u}', ic, str(u), nota=f'Conta: receita total dividida por {pop} habitantes (IBGE, estimativa de {u}). Não conta turistas nem donos de segunda moradia.'),
        ficha('orc_iptu', T, ult('iptu'), 'R$', f'IPTU arrecadado em {u}', ic, str(u), serie=S.get('iptu')),
        ficha('orc_transferencias_pct', T, ult('transf_pct'), '%', f'Parte da receita que veio do estado e da União em {u}', ic, str(u), serie=S.get('transf_pct')),
        ficha('orc_investimento_pago', T, ult('invest_pago'), 'R$', f'Investimento (obras e equipamentos) pago em {u}', idd, str(u), serie=S.get('invest_pago')),
        ficha('orc_investimento_empenhado', T, ult('invest_empenhado'), 'R$', f'Investimento (obras e equipamentos) empenhado em {u}', idd, str(u), serie=S.get('invest_empenhado')),
        ficha('orc_pessoal_pct', T, ult('pessoal_pct'), '%', f'Gasto com pessoal em relação à receita corrente líquida, no fim de {u}. O limite da lei para a prefeitura é 54%', r1, str(u), serie=S.get('pessoal_pct')),
        ficha('orc_divida_pct', T, ult('divida_pct'), '%', f'Dívida líquida em relação à receita corrente líquida, no fim de {u}. O limite é 120%', r2, str(u), serie=S.get('divida_pct'), nota='Número negativo quer dizer que havia mais dinheiro em caixa e a receber do que dívida.'),
        ficha('orc_educacao_pct', T, ult('educacao_pct'), '%', f'Parte dos impostos aplicada em educação em {u}. O mínimo é 25%', r14, str(u), serie=S.get('educacao_pct')),
        ficha('orc_saude_pct', T, ult('saude_pct'), '%', f'Parte dos impostos aplicada em saúde em {u}. O mínimo é 15%', {'titulo': 'SIOPS · RREO, Anexo 12, 6º bimestre', 'orgao': 'Ministério da Saúde, com dados enviados pela prefeitura', 'url': SIOPS + f'rreo/municipal/{ibge[:2]}/{ibge[:6]}/{u}/2', 'arquivo_local': f'cidades/{cidade}/fontes/temas/siconfi-resumo.json', 'trecho': 'PERCENTUAL DA RECEITA DE IMPOSTOS E TRANSFERÊNCIAS CONSTITUCIONAIS E LEGAIS APLICADO EM ASPS · despesas liquidadas'}, str(u), serie=S.get('saude_pct')),
    ]
    gravar(cidade, 'fontes/temas', 'siconfi-resumo.json', dict(ente=ibge, consultado_em=HOJE, anos=bruto, ipca_dezembro=ipca))
    for a in anos:  # conferência entre dois documentos: DCA × RREO
        b = bruto[a]
        if b['receita'] and b['receita_rreo'] and abs(b['receita'] - b['receita_rreo']) > 1:
            print(f'  ATENÇÃO {a}: receita da DCA {b["receita"]:,.2f} × RREO {b["receita_rreo"]:,.2f}')
    return F, {'ipca_dezembro': {k[:4]: float(v) for k, v in ipca.items()}, 'ipca_fonte': 'IBGE, IPCA número-índice, tabela 1737, dezembro de cada ano'}


def saneamento(cidade, ibge, pasta):
    T = 'saneamento'
    def censo(tab, cls, cat):
        v = {'6805': '1000381', '6803': '1000381', '6892': '1000381'}[tab]
        u = IBGE + f'{tab}/periodos/2022/variaveis/{v}?localidades=N6%5B{ibge}%5D&classificacao={cls}%5Ball%5D'
        for x in pega(u)[0]['resultados']:
            if list(x['classificacoes'][0]['categoria'].values())[0].strip().startswith(cat):
                return num(list(x['series'][0]['serie'].values())[0]), u, cat
        return None, u, cat
    d = {k: sinisa(k, ibge, pasta) for k in SINISA}
    def meta(tab):
        return pega(IBGE + tab + '/metadados')['classificacoes'][0]['id']
    e = censo('6805', meta('6805'), 'Rede geral, rede pluvial ou fossa ligada à rede')
    a = censo('6803', meta('6803'), 'Possui ligação à rede geral e a utiliza como forma principal')
    def fc(x, t):
        return {'titulo': f'Censo 2022, tabela {t}', 'orgao': 'IBGE', 'url': f'https://sidra.ibge.gov.br/tabela/{t}', 'api': x[1], 'trecho': x[2], 'publicado_em': None}
    def fs(mod, cod, ref=2024):
        return {'titulo': f'SINISA, módulo {mod}, ano de referência {ref}', 'orgao': 'Ministério das Cidades, com dados declarados pelo município ou pela empresa de água', 'url': PAGINA_SINISA, 'arquivo_local': f'cidades/{cidade}/fontes/temas/sinisa.json', 'trecho': f'campo {cod}', **({'publicado_em': '2025-12-18'} if mod == 'Resíduos Sólidos' else {})}  # data de geração impressa na planilha
    ag, ag3, es, re_, dr = (d[k] for k in ('agua2024', 'agua2023', 'esgoto2024', 'residuos2024', 'drenagem2024'))
    s2 = lambda c: [x for x in ({'periodo': '2023', 'valor': num(ag3.get(c))}, {'periodo': '2024', 'valor': num(ag.get(c))}) if x['valor'] is not None]
    decl = ['valor declarado no sistema federal, sem o documento de origem']
    F = [
        ficha('san_esgoto_casas', T, e[0], '%', 'Casas com esgoto ligado à rede geral, à rede de chuva ou a fossa ligada à rede', fc(e, 6805), '2022'),
        ficha('san_agua_casas', T, a[0], '%', 'Casas que usam a rede geral como principal fonte de água', fc(a, 6803), '2022'),
        ficha('san_agua_atendimento', T, num(ag.get('IAG0001')), '%', 'População atendida pela rede de água', fs('Água', 'IAG0001'), '2024', 3, s2('IAG0001'), decl),
        ficha('san_esgoto_atendimento', T, num(es.get('IES0001')), '%', 'População atendida pela rede coletora de esgoto', fs('Esgoto', 'IES0001'), '2024', 3, None, decl),
        ficha('san_perdas_agua', T, num(ag.get('IAG2013')), '%', 'Água perdida no caminho até as casas', fs('Água', 'IAG2013'), '2024', 3, s2('IAG2013'), decl),
        ficha('san_intermitencia', T, num(ag.get('IAG3007')), '%', 'Imóveis atingidos por falta de água intermitente', fs('Água', 'IAG3007'), '2024', 3, s2('IAG3007'), decl),
        ficha('san_residuos_coletados', T, num(re_.get('GTR1028')), 't/ano', 'Lixo urbano coletado, segundo o município', fs('Resíduos Sólidos', 'GTR1028'), '2024', 3, None, decl),
        ficha('san_residuos_recuperados', T, num(re_.get('GTR1029')), 't/ano', 'Material reciclado ou recuperado, segundo o município', fs('Resíduos Sólidos', 'GTR1029'), '2024', 3, None, decl),
        ficha('san_drenagem_despesa', T, num(dr.get('GFI2317')), 'R$', 'Gasto com o serviço de drenagem declarado pelo município', fs('Águas Pluviais', 'GFI2317'), '2024', 3, None, decl),
        ficha('san_bocas_lobo', T, num(dr.get('GAP0306')), 'unidades', 'Bocas de lobo e outras captações de chuva declaradas pelo município', fs('Águas Pluviais', 'GAP0306'), '2024', 3, None, decl),
        ficha('san_ruas_rede_chuva_km', T, num(dr.get('GAP0305')), 'km', 'Ruas com rede de chuva subterrânea', fs('Águas Pluviais', 'GAP0305'), '2024', 3, None, decl),
        ficha('san_ruas_km', T, num(dr.get('GAP0304')), 'km', 'Ruas urbanas no total', fs('Águas Pluviais', 'GAP0304'), '2024', 3, None, decl),
        ficha('san_inundacoes_fora_s2id', T, num(dr.get('GAP2209')), 'inundações', 'Inundações em 2024 que não foram registradas no sistema nacional da Defesa Civil', fs('Águas Pluviais', 'GAP2209'), '2024', 3, None, decl),
        ficha('san_domicilios_risco', T, num(dr.get('GAP2110')), 'domicílios', 'Domicílios em risco de inundação declarados pelo município', fs('Águas Pluviais', 'GAP2110'), '2024', 3, None, decl),
    ]
    gravar(cidade, 'fontes/temas', 'sinisa.json', dict(ibge=ibge, consultado_em=HOJE, paginas={k: v[0] for k, v in SINISA.items()}, campos=d))
    return F, {'mapa_risco_inundacao': dr.get('GAP2105'), 'despesa_total_municipio_2024': num(dr.get('GFI2300'))}


def assistencia(cidade, ibge):
    T = 'assistencia'
    url = MDS + '?' + q(q='*:*', fq=f'codigo_ibge:{ibge[:6]}', rows=60, wt='json', sort='anomes_s desc')
    d = sorted((x for x in pega(url)['response']['docs'] if x['anomes_s'] >= '202303'), key=lambda x: x['anomes_s'])
    def serie(c):  # zero nestes campos quer dizer "ainda não publicado"
        r = []
        for x in d:
            v = num(x.get(c))
            if v:
                r.append({'periodo': f"{x['anomes_s'][:4]}-{x['anomes_s'][4:]}", 'valor': int(v) if v == int(v) else v})
        return r
    fo = lambda c: {'titulo': 'MDS, MI Social', 'orgao': 'Ministério do Desenvolvimento e Assistência Social', 'url': url, 'arquivo_local': f'cidades/{cidade}/fontes/temas/mds-serie.json', 'trecho': f'campo {c}'}
    campos = [
        ('ass_familias_cadunico', 'cadun_qtd_familias_cadastradas_i', 'famílias', 'Famílias no Cadastro Único'),
        ('ass_pessoas_cadunico', 'cadun_qtd_pessoas_cadastradas_i', 'pessoas', 'Pessoas no Cadastro Único'),
        ('ass_familias_pobreza', 'cadun_qtd_familias_cadastradas_pobreza_pbf_i', 'famílias', 'Famílias do Cadastro Único em situação de pobreza, pela regra do Bolsa Família'),
        ('ass_familias_bolsa', 'qtd_familias_beneficiarias_bolsa_familia_s', 'famílias', 'Famílias que receberam o Bolsa Família'),
        ('ass_valor_bolsa', 'valor_repassado_bolsa_familia_s', 'R$/mês', 'Valor pago pelo Bolsa Família no mês (dinheiro federal)'),
        ('ass_mulheres_responsaveis', 'pbf_perc_familias_benef_rf_mulher_d', '%', 'Famílias do Bolsa Família que têm uma mulher como responsável'),
        ('ass_primeira_infancia', 'pbf_qtd_benef_primeira_infancia_bpi_i', 'crianças', 'Crianças de até 6 anos com o Benefício Primeira Infância'),
        ('ass_bpc', 'bpc_ben_i', 'pessoas', 'Idosos e pessoas com deficiência que recebem o BPC'),
        ('ass_cadastro_atualizado', 'cadun_taxa_atualizacao_cadastral_d', '%', 'Famílias com o cadastro em dia'),
        ('ass_cras', 'cadsuas_qtd_cras_i', 'unidades', 'CRAS em funcionamento (porta de entrada da assistência social)'),
        ('ass_creas', 'cadsuas_qtd_creas_i', 'unidades', 'CREAS em funcionamento (atendimento a direitos violados)'),
    ]
    F = []
    for id_, c, un, txt in campos:
        s = serie(c)
        if not s:
            continue
        if len(s) > 12 and len({x['valor'] for x in s}) == 1 and un != 'unidades':
            print(f'  ATENÇÃO {c}: mesmo valor em todos os meses, descartado')
            continue
        F.append(ficha(id_, T, s[-1]['valor'], un, txt, fo(c), s[-1]['periodo'], serie=s))
    gravar(cidade, 'fontes/temas', 'mds-serie.json', dict(ibge=ibge[:6], consultado_em=HOJE, url=url, meses=[{k: x.get(k) for k in ['anomes_s', *[c[1] for c in campos]]} for x in d]))
    # despesa do município com assistência social (DCA, Anexo I-E, função 08)
    s, ult = [], None
    for ano in range(2022, datetime.date.today().year):
        it = pega(TES + 'dca?' + q(an_exercicio=ano, no_anexo='DCA-Anexo I-E', id_ente=ibge, limit=5000))['items']
        pg = {i['conta']: i['valor'] for i in it if i['coluna'] == 'Despesas Pagas'}
        v = next((x for k, x in pg.items() if k.startswith('08 ')), None)
        if v:
            s.append({'periodo': str(ano), 'valor': v})
            ult = ano
    if s:
        F.append(ficha('ass_despesa_paga', T, s[-1]['valor'], 'R$', f'Quanto a prefeitura pagou em assistência social em {ult}', {'titulo': 'SICONFI · DCA, Anexo I-E, função 08', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': TES + 'dca?' + q(an_exercicio=ult, no_anexo='DCA-Anexo I-E', id_ente=ibge), 'trecho': '08 - Assistência Social · Despesas Pagas'}, str(ult), serie=s))
    return F, {}


def principal():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    cidade = sys.argv[1]
    cfg = json.load(open(os.path.join(RAIZ, 'cidades', cidade, 'config.json'), encoding='utf8'))
    ibge = str(cfg['ibge'])
    pasta = sys.argv[sys.argv.index('--sinisa') + 1] if '--sinisa' in sys.argv else tempfile.mkdtemp()
    for tema, fn in (('orcamento', lambda: orcamento(cidade, ibge)), ('saneamento', lambda: saneamento(cidade, ibge, pasta)), ('assistencia', lambda: assistencia(cidade, ibge))):
        F, extra = fn()
        F = [f for f in F if f]
        ant = os.path.join(RAIZ, 'cidades', cidade, 'temas', tema + '.json')
        velho = json.load(open(ant, encoding='utf8')) if os.path.exists(ant) else {}
        # textos escritos e revisados (destaque, fatos, lacunas) não são apagados numa nova coleta
        gravar(cidade, 'temas', tema + '.json', {**{k: velho[k] for k in velho if k not in ('fichas', 'coletado_em', 'extra')}, 'tema': tema, 'coletado_em': HOJE, 'extra': extra, 'fichas': F})
        print(cidade, tema, len(F), 'fichas')


if __name__ == '__main__':
    principal()
