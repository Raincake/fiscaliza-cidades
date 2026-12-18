#!/usr/bin/env python3
"""Coleta os temas de uma cidade que têm programa de coleta.

Uso:  python3 skill/ferramentas/coletar_temas.py <cidade> <tema> [<tema> …] [--sinisa PASTA] [--com-repasses]
      python3 skill/ferramentas/coletar_temas.py <cidade>       refaz os temas já pesquisados
Só usa a biblioteca padrão. Lê o código IBGE em cidades/<cidade>/config.json e grava:
  cidades/<cidade>/temas/<tema>.json      (fichas com séries e a hora da coleta)
  cidades/<cidade>/fontes/temas/*.json    (recorte do que veio de cada fonte)
Orçamento, saneamento e assistência estão neste arquivo. Os outros temas, em coletores/<tema>.py, um por arquivo.
--sinisa: pasta com os .zip do SINISA (baixe os da lista SINISA abaixo). Sem ela, o script baixa.
A receita e a despesa saem sem os repasses internos (o dinheiro que um órgão da prefeitura paga a outro), a mesma
base da tela Comparar. --com-repasses: só para estudo, conta os repasses. A trava "mesma base" barra essa versão.

Regras: número só entra como a fonte publicou; campo vazio ou zerado por falta de envio não vira zero;
um mês ou ano que falta fica fora da série (nunca é completado).
"""
import datetime, glob, importlib, io, json, os, re, sys, urllib.parse, zipfile
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from coletores import comum
from coletores.comum import HOJE, IBGE, RAIZ, TES, agora, baixar, gravar, num, pega, q  # noqa: E402

MDS = 'https://aplicacoes.mds.gov.br/sagi/servicos/misocial'
MC = 'https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/saneamento/sinisa/'
SINISA = {  # chave: (endereço, nomes dos arquivos dentro do zip)
    'agua2024': (MC + 'resultados-sinisa/SINISA_Resultados_Ref2024.zip', r'Base Municipal.*(Indicadores|T.{1,2}cnica)'),
    'agua2023': (MC + 'arquivos/SINISA_Resultados_Ref2023.zip', r'Base Municipal.*(Indicadores|T.{1,2}cnica)'),
    'esgoto2024': (MC + 'resultados-sinisa/SINISA_ESGOTO_Planilhas_2024.zip', r'Base Municipal.*Indicadores'),
    'residuos2024': (MC + 'resultados-sinisa/SINISA_RESIDUOS_planilhas_2024.zip', r'Formulario_Manejo'),
    'drenagem2024': (MC + 'resultados-sinisa/SINISA_AGUASPLUVIAIS_Informacoes_Indicadores_2025.zip', r'Formularios_(Financeiros|Infraestruturas|Tecnicos)'),
}
SIOPS = 'https://siops-consulta-publica-api.saude.gov.br/v1/'
PAGINA_SINISA = MC + 'resultados-sinisa/resultados-sinisa-2025'


PROGRAMA = 'skill/ferramentas/coletar_temas.py'
GUARDADOS = os.path.join(RAIZ, '_brutos', 'sinisa')  # fora do repositório; serve às próximas cidades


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
        print(f'  baixando {os.path.basename(url)} do SINISA (os 5 arquivos somam cerca de 75 MB; só na primeira cidade)…', flush=True)
        b = baixar(url)
        os.makedirs(pasta, exist_ok=True)
        with open(nome, 'wb') as a:
            a.write(b)
    r = {}
    def abrir(z):
        for i in z.namelist():
            if i.endswith('.zip'):
                abrir(zipfile.ZipFile(io.BytesIO(z.read(i))))
            elif i.endswith('.xlsx') and re.search(filtro, i, re.I):
                r.update(linhas_cidade(z.read(i), ibge))
    abrir(zipfile.ZipFile(nome))
    return r


# ---------- ficha ----------
def ficha(*a, **k):
    return comum.ficha(*a, programa=PROGRAMA, **k)


def orcamento(cidade, ibge):
    T, anos, bruto, S = 'orcamento', [], {}, {}
    def por(nome, ano, v):
        if v is not None:
            S.setdefault(nome, []).append({'periodo': str(ano), 'valor': v})
    SEM = '--com-repasses' not in sys.argv
    OBRAS, INTERNA = r'4\.4\.\d\d\.51\.00 ', r'\d\.\d\.91\.00\.00 '  # modalidade 91: um órgão da prefeitura paga a outro
    nomes, usadas = {}, {}  # nome oficial de cada conta e as linhas do documento usadas no último ano: a ficha cita as duas
    for ano in range(2022, datetime.date.today().year):
        dca = pega(TES + 'dca?' + q(an_exercicio=ano, id_ente=ibge, limit=5000))['items']
        if not dca:
            continue
        anos.append(ano)
        def linha(i, sinal=1):
            return {'anexo': i['anexo'], 'conta': i['conta'], 'coluna': i['coluna'], 'valor': i['valor'], 'sinal': sinal}
        def rec(cod):
            it = [i for i in dca if i['anexo'] == 'DCA-Anexo I-C' and i['cod_conta'] == cod]
            if it:
                nomes[cod] = it[0]['conta']
            usadas[cod] = [linha(i, 1 if i['coluna'] == 'Receitas Brutas Realizadas' else -1) for i in it]
            b = sum(i['valor'] for i in it if i['coluna'] == 'Receitas Brutas Realizadas')
            return round(b - sum(i['valor'] for i in it if i['coluna'] != 'Receitas Brutas Realizadas'), 2) if it else None
        def des(prefixo, coluna):
            x = next((i for i in dca if i['anexo'] == 'DCA-Anexo I-D' and i['coluna'] == coluna and i['conta'].startswith(prefixo)), None)
            usadas[prefixo, coluna] = [linha(x)] if x else []
            return x and x['valor']
        def soma(padrao, coluna):
            v = [i for i in dca if i['anexo'] == 'DCA-Anexo I-D' and i['coluna'] == coluna and re.match(padrao, i['conta'])]
            usadas[padrao, coluna] = [linha(i) for i in v]
            return round(sum(i['valor'] for i in v), 2) if v else None
        def resto(prefixo):
            v = [i for i in dca if i['anexo'] == 'DCA-Anexo I-F' and i['coluna'] in ('Restos a Pagar Processados Pagos', 'Restos a Pagar Não Processados Pagos') and i['conta'].startswith(prefixo)]
            usadas['resto', prefixo] = [linha(i) for i in v]
            return round(sum(i['valor'] for i in v), 2) if v else None
        r = dict(receita=rec('TotalReceitas'), iptu=rec('RO1.1.1.2.50.0.0'), iss=rec('RO1.1.1.4.51.1.0'), itbi=rec('RO1.1.1.2.53.0.0'), icms=rec('RO1.7.2.1.50.0.0'), fpm=rec('RO1.7.1.1.51.0.0'),
                 emprestimos=rec('RO2.1.0.0.00.0.0'), venda_bens=rec('RO2.2.0.0.00.0.0'), uniao=rec('RO1.7.1.0.00.0.0'), estado=rec('RO1.7.2.0.00.0.0'), empenhada=des('Total Geral', 'Despesas Empenhadas'), paga=des('Total Geral', 'Despesas Pagas'),
                 invest_empenhado=des('4.4.00', 'Despesas Empenhadas'), invest_pago=des('4.4.00', 'Despesas Pagas'),
                 obras_empenhado=soma(OBRAS, 'Despesas Empenhadas'), obras_pago=soma(OBRAS, 'Despesas Pagas'),
                 invest_resto=resto('4.4.00'), receita_interna=rec('ReceitasIntraOrcamentarias'), empenhada_interna=soma(INTERNA, 'Despesas Empenhadas'), paga_interna=soma(INTERNA, 'Despesas Pagas'))
        rgf = pega(TES + 'rgf?' + q(an_exercicio=ano, in_periodicidade='Q', nr_periodo=3, co_tipo_demonstrativo='RGF', co_poder='E', id_ente=ibge, limit=5000))['items']
        r['pessoal_pct'] = next((i['valor'] for i in rgf if i['anexo'] == 'RGF-Anexo 01' and i['conta'].startswith('DESPESA TOTAL COM PESSOAL') and i['coluna'].startswith('%')), None)
        r['divida_pct'] = next((i['valor'] for i in rgf if i['anexo'] == 'RGF-Anexo 02' and i['conta'].startswith('% da DCL') and '3º' in i['coluna']), None)
        s14 = pega(TES + 'rreo?' + q(an_exercicio=ano, nr_periodo=6, co_tipo_demonstrativo='RREO', no_anexo='RREO-Anexo 14', id_ente=ibge, limit=5000))['items']
        def ap(txt):
            x = next((i for i in s14 if txt in i['conta'] and i['coluna'].startswith('% Aplicado')), None)
            if x:
                nomes[txt] = f"{x['conta']} · {x['coluna']}"
            return x and x['valor']
        r['educacao_pct'] = ap('Manutenção e Desenvolvimento do En')
        sio = pega(SIOPS + f'rreo/municipal/{ibge[:2]}/{ibge[:6]}/{ano}/2')
        r['saude_pct'] = next((i['vl_coluna2'] for i in sio if i['dsItem'].strip().startswith('PERCENTUAL DA RECEITA')), None) or None
        r['receita_rreo'] = next((i['valor'] for i in s14 if i['conta'] == 'Receitas Realizadas'), None)
        bruto[ano] = {**r, 'invest_pago_partes': {i['conta']: i['valor'] for i in dca if i['anexo'] == 'DCA-Anexo I-D' and i['coluna'] == 'Despesas Pagas' and re.match(r'4\.4\.\d\d\.(?!00)\d\d\.00 ', i['conta'])}}
        if SEM:  # a mesma base nos dois lados: receita e despesa, as duas sem repasses
            r['receita'] = rec('ReceitasExcetoIntraOrcamentarias')
            for k in ('empenhada', 'paga'):
                if r[k] is not None:
                    r[k] = round(r[k] - (r[k + '_interna'] or 0), 2)
        for k, v in r.items():
            por(k, ano, v)
        if r['receita'] and r['empenhada']:
            por('saldo', ano, round(r['receita'] - r['empenhada'], 2))
        if r['receita'] and r['uniao'] is not None and r['estado'] is not None:
            por('transf_pct', ano, round((r['uniao'] + r['estado']) / r['receita'] * 100, 2))
    u = anos[-1]
    menos = lambda l: [{**x, 'sinal': -x['sinal']} for x in l]
    def despesa(coluna):
        return usadas['Total Geral', coluna] + (menos(usadas[INTERNA, coluna]) if SEM else [])
    def cita(f, linhas, divisor=None):  # a trava refaz o valor com estas linhas, copiadas do documento
        if f:
            f['fonte']['linhas'] = linhas
            if divisor:
                f['fonte']['divisor'] = divisor
        return f
    ipca = pega(IBGE + '1737/periodos/' + urllib.parse.quote('|'.join(f'{a}12' for a in anos)) + '/variaveis/2266?localidades=N1%5Ball%5D')[0]['resultados'][0]['series'][0]['serie']
    pop = pega(IBGE + f'6579/periodos/{u}/variaveis/9324?localidades=N6%5B{ibge}%5D')[0]['resultados'][0]['series'][0]['serie'].get(str(u))
    pop_txt = f'{int(pop):,}'.replace(',', '.') if pop else ''
    def ult(k):
        s = S.get(k) or []
        return s[-1]['valor'] if s and s[-1]['periodo'] == str(u) else None
    def fo(doc, trecho, ep, **k):
        return {'titulo': f'SICONFI · {doc}', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': TES + ep + '?' + q(**k, id_ente=ibge), 'arquivo_local': f'cidades/{cidade}/fontes/temas/siconfi-resumo.json', 'trecho': trecho}
    # Cada ficha cita a própria conta, com o nome que está no documento.
    LIQ = 'receitas brutas realizadas menos deduções'
    nome = lambda cod: nomes.get(cod, cod)
    ic = lambda trecho: fo('DCA, Anexo I-C (receitas)', trecho, 'dca', an_exercicio=u, no_anexo='DCA-Anexo I-C')
    idd = lambda trecho: fo('DCA, Anexo I-D (despesas)', trecho, 'dca', an_exercicio=u, no_anexo='DCA-Anexo I-D')
    tot_r = nome('ReceitasExcetoIntraOrcamentarias' if SEM else 'TotalReceitas')
    tot_d = lambda coluna: f'Total Geral da Despesa · {coluna}' + (', menos as contas da modalidade 91 (operações entre órgãos)' if SEM else '')
    base = 'sem os repasses entre órgãos dela' if SEM else 'contando os repasses entre órgãos dela'
    def repasses(f, k):  # a página mostra ao lado do número quanto é
        if f and S.get(k):
            f['repasses'] = {'incluidos': not SEM, 'serie': S[k]}
        return f
    r1 = fo('RGF, Anexo 1, 3º quadrimestre', 'DESPESA TOTAL COM PESSOAL - DTP · % sobre a RCL Ajustada', 'rgf', an_exercicio=u, in_periodicidade='Q', nr_periodo=3, co_tipo_demonstrativo='RGF', no_anexo='RGF-Anexo 01', co_poder='E')
    r2 = fo('RGF, Anexo 2, 3º quadrimestre', '% da DCL sobre a RCL AJUSTADA (III/VI)', 'rgf', an_exercicio=u, in_periodicidade='Q', nr_periodo=3, co_tipo_demonstrativo='RGF', no_anexo='RGF-Anexo 02', co_poder='E')
    r14 = fo('RREO, Anexo 14, 6º bimestre', nomes.get('Manutenção e Desenvolvimento do En', '% Aplicado Até o Bimestre'), 'rreo', an_exercicio=u, nr_periodo=6, co_tipo_demonstrativo='RREO', no_anexo='RREO-Anexo 14')
    DOANO = 'Conta só o que era do orçamento do próprio ano. Contas de anos anteriores pagas agora (restos a pagar) ficam em outro anexo.'
    INV = "A conta 4.4 reúne obras, equipamentos, imóveis, sentenças judiciais e outros gastos."
    F = [
        repasses(ficha('orc_receita', T, ult('receita'), 'R$', f'Tudo o que entrou nos cofres da prefeitura em {u}, contando impostos, transferências, empréstimos e venda de bens, já sem o que vai para o Fundeb e {base}', ic(f'{tot_r} · {LIQ}'), str(u), serie=S.get('receita')), 'receita_interna'),
        repasses(ficha('orc_despesa_empenhada', T, ult('empenhada'), 'R$', f'Tudo o que a prefeitura se comprometeu a gastar (empenhou) em {u}, {base}', idd(tot_d('Despesas Empenhadas')), str(u), serie=S.get('empenhada')), 'empenhada_interna'),
        repasses(ficha('orc_despesa_paga', T, ult('paga'), 'R$', f'O que a prefeitura pagou das despesas de {u}, {base}', idd(tot_d('Despesas Pagas')), str(u), serie=S.get('paga'), nota=DOANO), 'paga_interna'),
        ficha('orc_saldo', T, ult('saldo'), 'R$', f'Diferença entre o que entrou e o que foi empenhado em {u}', fo('DCA, Anexos I-C e I-D', f"{tot_r} · {LIQ} (Anexo I-C) − {tot_d('Despesas Empenhadas')} (Anexo I-D)", 'dca', an_exercicio=u), str(u), serie=S.get('saldo'), nota='Conta: receita total menos despesa empenhada. Inclui o dinheiro da previdência dos servidores, que é guardado para aposentadorias. Não é dinheiro livre.'),
        ficha('orc_receita_hab', T, round(ult('receita') / int(pop), 2) if pop and ult('receita') else None, 'R$/hab.', f'Receita por morador em {u}, contando empréstimos e venda de bens, {base}', ic(f'{tot_r} · {LIQ} ÷ população estimada (IBGE, tabela 6579)'), str(u), nota=f'Conta: receita total dividida por {pop_txt} habitantes (IBGE, estimativa de {u}). Não conta turistas nem donos de segunda moradia.'),
        ficha('orc_emprestimos', T, ult('emprestimos'), 'R$', f'Empréstimos que entraram em {u} (operações de crédito)', ic(f"{nome('RO2.1.0.0.00.0.0')} · {LIQ}"), str(u), serie=S.get('emprestimos'), nota='Faz parte da receita total, mas é dinheiro que a prefeitura terá de pagar.'),
        ficha('orc_venda_bens', T, ult('venda_bens'), 'R$', f'Venda de bens e títulos da prefeitura em {u} (alienação de bens)', ic(f"{nome('RO2.2.0.0.00.0.0')} · {LIQ}"), str(u), serie=S.get('venda_bens'), nota='Faz parte da receita total, mas não se repete todo ano.'),
        ficha('orc_iptu', T, ult('iptu'), 'R$', f'IPTU arrecadado em {u}', ic(f"{nome('RO1.1.1.2.50.0.0')} · {LIQ}"), str(u), serie=S.get('iptu')),
        ficha('orc_transferencias_pct', T, ult('transf_pct'), '%', f'Parte da receita que veio de transferências correntes do estado e da União, sem o Fundeb, em {u}', ic(f"({nome('RO1.7.1.0.00.0.0')} + {nome('RO1.7.2.0.00.0.0')}) ÷ {tot_r} · {LIQ}"), str(u), serie=S.get('transf_pct')),
        ficha('orc_investimento_pago', T, ult('invest_pago'), 'R$', f'Investimentos (conta 4.4: obras, equipamentos e outros gastos) do orçamento de {u} pagos no próprio ano', idd('4.4.00.00.00 - Investimentos · Despesas Pagas'), str(u), serie=S.get('invest_pago'), nota=INV + ' ' + DOANO),
        ficha('orc_investimento_empenhado', T, ult('invest_empenhado'), 'R$', f'Investimentos (conta 4.4: obras, equipamentos e outros gastos) empenhados em {u}', idd('4.4.00.00.00 - Investimentos · Despesas Empenhadas'), str(u), serie=S.get('invest_empenhado'), nota=INV),
        ficha('orc_obras_pago', T, ult('obras_pago'), 'R$', f'Obras e instalações do orçamento de {u} pagas no próprio ano', idd('4.4.90.51.00 - Obras e Instalações · Despesas Pagas'), str(u), serie=S.get('obras_pago'), nota='É uma parte dos investimentos. Soma o elemento 51 (Obras e Instalações) dentro da conta 4.4. ' + DOANO),
        ficha('orc_investimento_anteriores', T, ult('invest_resto'), 'R$', f'Investimentos de anos anteriores que só foram pagos em {u} (restos a pagar)', fo('DCA, Anexo I-F (restos a pagar)', '4.4.00.00.00 - Investimentos · Restos a Pagar Processados Pagos + Restos a Pagar Não Processados Pagos', 'dca', an_exercicio=u, no_anexo='DCA-Anexo I-F'), str(u), serie=S.get('invest_resto')),
        ficha('orc_pessoal_pct', T, ult('pessoal_pct'), '%', f'Gasto com pessoal em relação à receita corrente líquida, no fim de {u}. O limite da lei para a prefeitura é 54%', r1, str(u), serie=S.get('pessoal_pct')),
        ficha('orc_divida_pct', T, ult('divida_pct'), '%', f'Dívida líquida em relação à receita corrente líquida, no fim de {u}. O limite é 120%', r2, str(u), serie=S.get('divida_pct'), nota='Número negativo quer dizer que havia mais dinheiro em caixa e a receber do que dívida.'),
        ficha('orc_educacao_pct', T, ult('educacao_pct'), '%', f'Parte dos impostos aplicada em educação em {u}. O mínimo é 25%', r14, str(u), serie=S.get('educacao_pct')),
        ficha('orc_saude_pct', T, ult('saude_pct'), '%', f'Parte dos impostos aplicada em saúde em {u}. O mínimo é 15%', {'titulo': 'SIOPS · RREO, Anexo 12, 6º bimestre', 'orgao': 'Ministério da Saúde, com dados enviados pela prefeitura', 'url': SIOPS + f'rreo/municipal/{ibge[:2]}/{ibge[:6]}/{u}/2', 'arquivo_local': f'cidades/{cidade}/fontes/temas/siconfi-resumo.json', 'trecho': 'PERCENTUAL DA RECEITA DE IMPOSTOS E TRANSFERÊNCIAS CONSTITUCIONAIS E LEGAIS APLICADO EM ASPS · despesas liquidadas'}, str(u), serie=S.get('saude_pct'), nota='Usa a despesa liquidada (serviço já conferido). Pela empenhada, o percentual pode ser um pouco maior.'),
    ]
    REC = usadas['ReceitasExcetoIntraOrcamentarias' if SEM else 'TotalReceitas']
    linhas = {
        'orc_receita': REC, 'orc_despesa_empenhada': despesa('Despesas Empenhadas'), 'orc_despesa_paga': despesa('Despesas Pagas'), 'orc_saldo': REC + menos(despesa('Despesas Empenhadas')),
        'orc_emprestimos': usadas['RO2.1.0.0.00.0.0'], 'orc_venda_bens': usadas['RO2.2.0.0.00.0.0'], 'orc_iptu': usadas['RO1.1.1.2.50.0.0'], 'orc_investimento_pago': usadas['4.4.00', 'Despesas Pagas'], 'orc_investimento_empenhado': usadas['4.4.00', 'Despesas Empenhadas'], 'orc_obras_pago': usadas[OBRAS, 'Despesas Pagas'], 'orc_investimento_anteriores': usadas['resto', '4.4.00'],
    }
    for f in F:
        if f and f['id'] in linhas:
            cita(f, linhas[f['id']])
        elif f and f['id'] == 'orc_transferencias_pct':
            cita(f, usadas['RO1.7.1.0.00.0.0'] + usadas['RO1.7.2.0.00.0.0'], REC)
    gravar(cidade, 'fontes/temas', 'siconfi-resumo.json', dict(ente=ibge, consultado_em=HOJE, anos=bruto, ipca_dezembro=ipca))  # sempre com os totais do documento
    for f in F:  # mudança brusca pede explicação num documento antes de virar fato
        if f and f['unidade'] == 'R$' and len(f.get('serie') or []) > 1:
            x, y = f['serie'][-2:]
            if abs(y['valor'] - x['valor']) > max(0.5 * abs(x['valor']), 0.01 * abs(ult('receita') or 0)):
                print(f"  ATENÇÃO {f['id']}: de R$ {x['valor']:,.0f} em {x['periodo']} para R$ {y['valor']:,.0f} em {y['periodo']}. Procure o motivo num documento oficial; sem ele, vira pergunta.")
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
        ficha('san_esgoto_tratado', T, num(es.get('IES2004')), '%', 'Parte do esgoto coletado que recebe tratamento', fs('Esgoto', 'IES2004'), '2024', 3, None, decl),
        ficha('san_esgoto_tratado_casas', T, num(es.get('IES0007')), '%', 'Casas com esgoto coletado e tratado, entre todas as da cidade', fs('Esgoto', 'IES0007'), '2024', 3, None, decl),
        ficha('san_perdas_agua', T, num(ag.get('IAG2013')), '%', 'Água perdida na distribuição: vazamentos, consumo clandestino e água medida a menos', fs('Água', 'IAG2013'), '2024', 3, s2('IAG2013'), decl),
        ficha('san_paralisacoes', T, num(ag.get('GTA3001')), 'paralisações', 'Paralisações no abastecimento de água, de 6 horas ou mais', fs('Água', 'GTA3001'), '2024', 3, s2('GTA3001'), decl),
        ficha('san_intermitencia', T, num(ag.get('IAG3007')), '%', 'Imóveis atingidos, em média, por cada paralisação de 6 horas ou mais', fs('Água', 'IAG3007'), '2024', 3, s2('IAG3007'), decl, nota='É a média por paralisação, não o total do ano. Um imóvel atingido várias vezes conta mais de uma vez, e um prédio pode contar como vários imóveis.'),
        ficha('san_residuos_coletados', T, num(re_.get('GTR1028')), 't/ano', 'Lixo urbano coletado, segundo o município', fs('Resíduos Sólidos', 'GTR1028'), '2024', 3, None, decl),
        ficha('san_residuos_recuperados', T, num(re_.get('GTR1029')), 't/ano', 'Material reciclado ou recuperado, segundo o município', fs('Resíduos Sólidos', 'GTR1029'), '2024', 3, None, decl),
        ficha('san_drenagem_despesa', T, num(dr.get('GFI2317')), 'R$', 'Gasto com o serviço de drenagem declarado pelo município', fs('Águas Pluviais', 'GFI2317'), '2024', 3, None, decl),
        ficha('san_bocas_lobo', T, num(dr.get('GAP0306')), 'unidades', 'Bocas de lobo e outras captações de chuva declaradas pelo município', fs('Águas Pluviais', 'GAP0306'), '2024', 3, None, decl),
        ficha('san_ruas_rede_chuva_km', T, num(dr.get('GAP0305')), 'km', 'Ruas com rede de chuva subterrânea', fs('Águas Pluviais', 'GAP0305'), '2024', 3, None, decl),
        ficha('san_ruas_km', T, num(dr.get('GAP0304')), 'km', 'Ruas urbanas no total', fs('Águas Pluviais', 'GAP0304'), '2024', 3, None, decl),
        ficha('san_inundacoes_fora_s2id', T, num(dr.get('GAP2209')), 'inundações', 'Inundações em 2024 que não foram registradas no sistema nacional da Defesa Civil', fs('Águas Pluviais', 'GAP2209'), '2024', 3, None, decl),
        ficha('san_domicilios_risco', T, num(dr.get('GAP2110')), 'domicílios', 'Domicílios em risco de inundação declarados pelo município', fs('Águas Pluviais', 'GAP2110'), '2024', 3, None, decl),
    ]
    for f in F:
        if f and f['valor'] == 0 and f['id'] in ('san_residuos_recuperados', 'san_drenagem_despesa', 'san_bocas_lobo', 'san_ruas_km'):
            print(f"  ATENÇÃO {f['id']}: zero declarado. Confira em outro documento antes de usar; improvável desce para selo 1.")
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
        F.append(ficha('ass_despesa_paga', T, s[-1]['valor'], 'R$', f'O que a prefeitura pagou das despesas de {ult} com assistência social', {'titulo': 'SICONFI · DCA, Anexo I-E, função 08', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': TES + 'dca?' + q(an_exercicio=ult, no_anexo='DCA-Anexo I-E', id_ente=ibge), 'trecho': '08 - Assistência Social · Despesas Pagas'}, str(ult), serie=s))
    return F, {}


DAQUI = ('orcamento', 'saneamento', 'assistencia')


def com_programa():
    """{tema: estados em que funciona (None = todos)}"""
    r = {t: None for t in DAQUI}
    for p in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'coletores', '*.py'))):
        t = os.path.basename(p)[:-3]
        if t != 'comum' and not t.startswith('_'):
            r[t] = getattr(importlib.import_module(f'coletores.{t}'), 'UFS', None)
    return r


def principal():
    if len(sys.argv) < 2 or sys.argv[1].startswith('-'):
        raise SystemExit(__doc__)
    args = sys.argv[1:]
    pasta = GUARDADOS
    if '--sinisa' in args:
        i = args.index('--sinisa')
        pasta = args[i + 1]
        del args[i:i + 2]
    cidade, *temas = [a for a in args if not a.startswith('--')]
    cfg = json.load(open(os.path.join(RAIZ, 'cidades', cidade, 'config.json'), encoding='utf8'))
    c = {'cidade': cidade, 'ibge': str(cfg['ibge']), 'uf': cfg.get('uf'), 'nome': cfg.get('nome_exibicao')}
    tem = com_programa()
    temas = temas or [t for t in tem if os.path.exists(os.path.join(RAIZ, 'cidades', cidade, 'temas', t + '.json'))]
    if not temas or [t for t in temas if t not in tem]:
        raise SystemExit('Diga o tema. Com programa de coleta: ' + ', '.join(tem) + '. Os outros são pesquisa guiada (skill/subskills/temas.md).')
    daqui = {'orcamento': lambda: orcamento(cidade, c['ibge']), 'saneamento': lambda: saneamento(cidade, c['ibge'], pasta), 'assistencia': lambda: assistencia(cidade, c['ibge'])}
    for tema in temas:
        if tem[tema] and c['uf'] not in tem[tema]:
            print(f'{cidade}: {tema} só tem programa para {", ".join(tem[tema])}. Em {c["uf"]}, siga a pesquisa guiada de skill/subskills/temas.md.')
            continue
        print(f'{cidade}: coletando {tema}…', flush=True)
        programa = PROGRAMA if tema in daqui else f'skill/ferramentas/coletores/{tema}.py'
        F, extra = daqui[tema]() if tema in daqui else importlib.import_module(f'coletores.{tema}').coletar(c)
        F = [f for f in F if f]
        ant = os.path.join(RAIZ, 'cidades', cidade, 'temas', tema + '.json')
        velho = json.load(open(ant, encoding='utf8')) if os.path.exists(ant) else {}
        # campos corrigidos na conferência ("revisado": ["nota", "forca"]) continuam corrigidos; o número é sempre o da fonte
        for f in F:
            v = next((x for x in velho.get('fichas', []) if x['id'] == f['id'] and x.get('revisado')), None)
            if v:
                f.update({k: v[k] for k in v['revisado'] if k in v}, revisado=v['revisado'])
                if v['valor'] != f['valor']:
                    print(f"  ATENÇÃO {f['id']}: o valor mudou ({v['valor']} → {f['valor']}). Releia {' e '.join(v['revisado'])}, escritos na conferência.")
        # ficha escrita ou corrigida por pessoa (verificado_por diferente do programa) fica como está
        for f in velho.get('fichas', []):
            if f.get('verificado_por') != programa:
                novo = next((x for x in F if x['id'] == f['id']), None)
                if novo and novo['valor'] != f['valor']:
                    print(f'  ATENÇÃO {f["id"]}: a ficha corrigida à mão ({f["valor"]}) ficou; a fonte diz {novo["valor"]}')
                F = [x for x in F if x['id'] != f['id']] + [f]
        for f in F:  # mudança brusca pede explicação num documento antes de virar fato (orçamento tem o próprio aviso)
            s = [x for x in f.get('serie') or [] if len(x['periodo']) == 4][-8:]  # os 8 anos que a página mostra lado a lado
            saltos = [(a, b) for a, b in zip(s, s[1:]) if max(abs(a['valor']), abs(b['valor'])) >= 50 and abs(b['valor'] - a['valor']) > 0.5 * abs(a['valor'])]
            if tema != 'orcamento' and saltos:
                print(f"  ATENÇÃO {f['id']}: mudou mais de 50% em " + '; '.join(f"{b['periodo']} ({a['valor']:,.0f} → {b['valor']:,.0f})" for a, b in saltos) + '. Procure o motivo num documento oficial, ou uma linha que falta na fonte; sem ele, vira pergunta.')
        # textos escritos e revisados (destaque, fatos, lacunas) não são apagados numa nova coleta
        gravar(cidade, 'temas', tema + '.json', {**{k: velho[k] for k in velho if k not in ('fichas', 'coletado_em', 'coletado_as', 'extra')}, 'tema': tema, 'coletado_em': HOJE, 'coletado_as': agora(), 'extra': extra, 'fichas': F})
        print(cidade, tema, len(F), 'fichas')


if __name__ == '__main__':
    principal()
