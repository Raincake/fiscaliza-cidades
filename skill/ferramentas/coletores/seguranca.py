"""Segurança: ocorrências e produção da polícia (Secretaria da Segurança Pública de SP), mortes por agressão (SIM, no TabNet do DATASUS),
guarda municipal (IBGE, MUNIC 2023) e gasto da prefeitura (Tesouro, função 06).

Só totais do município. A API da SSP devolve o total do ESTADO, sem avisar, quando o tipo de grupo vai sem acento: precisa ser "MUNICÍPIO".
Por isso o programa confere o ano fechado mais novo com a tabela anual, que usa outro endereço.
Para outros estados: as fichas do SIM, da MUNIC e do Tesouro são nacionais; as ocorrências estão no SINESP VDE, do Ministério da Justiça (uma planilha por ano)."""
import datetime, re, unicodedata, zipfile
import xml.etree.ElementTree as ET
from .comum import HOJE, TES, baixar, ficha, gravar, guardado, json, q
from .saude import arquivos, final, serie, tabnet

UFS = ('SP',)
T = 'seguranca'
SSP = 'https://www.ssp.sp.gov.br/v1/'
PAGINA = 'https://www.ssp.sp.gov.br/estatistica/dados-mensais'
CRIMES, POLICIA = 6, 9  # grupos da página da SSP: "Criminal" e "Produtividade Policial"
MESES = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split()
NOMES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()
USADOS = {38, 41, 43, 30, 21, 22, 37, 24, 36, 75, 88}  # códigos de delito que viram ficha (38 só confere)
INICIO = 2002  # até junho de 2001 a SSP contava pelo local do registro, não pelo da ocorrência (nota da página)
ESTUPRO = 2010  # a Lei 12.015, de agosto de 2009, mudou a definição do crime
POUCOS = 5  # assunto sensível: total menor que isto não é publicado
MUNIC = 'https://ftp.ibge.gov.br/Perfil_Municipios/2023/Base_de_Dados/Base_MUNIC_2023.xlsx'
SIM = 'sim/cnv/ext10%s.def'
N = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


def ssp(caminho):
    r = json.loads(baixar(SSP + caminho))
    if not r.get('success'):
        raise SystemExit(f'A SSP recusou a consulta: {caminho}')
    return r['data']


def simples(x):
    return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', x.lower()).encode('ascii', 'ignore').decode())


def mensal(ano, grupo, cod):
    return 'OcorrenciasMensais/RecuperaDadosMensaisAgrupados?' + q(ano=ano, grupoDelito=grupo, tipoGrupo='MUNICÍPIO', idGrupo=cod)


def planilha(p, aba, chave):
    """Uma linha de uma aba do .xlsx: {título da coluna: valor}, para a linha em que a primeira coluna é a chave."""
    with zipfile.ZipFile(p) as z:
        txt = [''.join(t.text or '' for t in s.iter(N + 't')) for s in ET.parse(z.open('xl/sharedStrings.xml')).getroot()]
        rid = {s.get('name'): s.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id') for s in ET.parse(z.open('xl/workbook.xml')).getroot().iter(N + 'sheet')}[aba]
        alvo = next(r.get('Target') for r in ET.parse(z.open('xl/_rels/workbook.xml.rels')).getroot() if r.get('Id') == rid)
        topo = None
        for _, e in ET.iterparse(z.open(alvo.lstrip('/') if alvo.startswith('/') else 'xl/' + alvo)):
            if e.tag != N + 'row':
                continue
            d = {}
            for c in e.iter(N + 'c'):
                v = c.find(N + 'v')
                if v is not None:
                    d[re.match('[A-Z]+', c.get('r'))[0]] = txt[int(v.text)] if c.get('t') == 's' else v.text
            e.clear()
            if topo is None:
                topo = d
            elif d.get('A') == chave:
                return {topo[k]: v for k, v in d.items() if k in topo}
    return None


def ocorrencias(c, local, bruto):
    achou = [m for m in ssp('Municipios/RecuperaMunicipios') if simples(m['nome']) == simples(c['nome'])]
    if len(achou) != 1:
        raise SystemExit(f'A SSP não tem um município com o nome exato "{c["nome"]}" ({len(achou)} encontrados). Confira a lista em {SSP}Municipios/RecuperaMunicipios')
    cod, este = achou[0]['idMunicipio'], datetime.date.today().year
    D = {}
    for grupo in (CRIMES, POLICIA):
        for ano in range(INICIO, este + 1):
            r = ssp(mensal(ano, grupo, cod))
            for x in (r[0]['listaDados'] if r else []):
                if x['idDelito'] not in USADOS:
                    continue
                v = [x[m] for m in MESES]
                if x['total'] is None or None in v[:x['publicado']]:
                    continue
                if sum(v[:x['publicado']]) != x['total']:
                    raise SystemExit(f'SSP: a soma dos meses não bate com o total em {ano}, {x["delito"]["delito"]}')
                D.setdefault((grupo, x['idDelito']), {'nome': x['delito']['delito'].strip(), 'anos': {}})['anos'][ano] = (x['publicado'], v)
    ref = D[CRIMES, 38]['anos']
    cheio = max(a for a, (n, _) in ref.items() if n == 12)
    novo = max(ref)
    mes = ref[novo][0]
    anual = next(x for x in ssp(f'OcorrenciasAnuais/recuperaDadosMunicipio?idMunicipio={cod}') if x['ano'] == cheio)
    for campo, d in (('homicidio', 38), ('roubo', 30), ('furto', 21)):
        if anual[campo] != sum(D[CRIMES, d]['anos'][cheio][1]):
            raise SystemExit(f'SSP: {campo} de {cheio} difere entre a tabela mensal e a anual. Pode ter vindo o total do estado.')
    bruto['ssp'] = {'codigo_na_ssp': cod, 'pagina': PAGINA, 'meses_publicados': {str(a): n for a, (n, _) in sorted(ref.items())}, 'por_mes': {}}

    def total(grupo, d, inicio=INICIO, minimo=0):
        return {str(a): sum(v) for a, (n, v) in sorted(D[grupo, d]['anos'].items()) if n == 12 and a >= inicio and sum(v) >= minimo}

    def guarda(grupo, d):
        if d == 36:  # estupro: só o total do ano, nunca mês a mês
            bruto['ssp']['estupro_total_do_ano'] = total(CRIMES, 36, ESTUPRO, POUCOS)
            return
        bruto['ssp']['por_mes'][D[grupo, d]['nome']] = {str(a): v[:n] for a, (n, v) in sorted(D[grupo, d]['anos'].items())}

    def fonte(grupo, d, ano, trecho, **k):
        guarda(grupo, d)
        return {'titulo': 'SSP-SP, Dados estatísticos mensais · ' + ('Criminal' if grupo == CRIMES else 'Produtividade Policial'), 'orgao': 'Secretaria da Segurança Pública do Estado de São Paulo', 'url': SSP + mensal(ano, grupo, cod), 'pagina': PAGINA, 'arquivo_local': local, 'trecho': f'{D[grupo, d]["nome"]} · {trecho}', **k}

    F = []

    def anual_(id_, grupo, d, unidade, texto, nota=None, **k):
        s = total(grupo, d, **k)
        if s:
            u = max(s)
            F.append(ficha(id_, T, s[u], unidade, texto, fonte(grupo, d, u, 'total do ano'), u, serie=serie(s), nota=nota))

    def ate_mes(id_, d, unidade, texto, nota):
        s = {f'{a}-{mes:02d}': sum(v[:mes]) for a, (n, v) in sorted(D[CRIMES, d]['anos'].items()) if n >= mes}
        u = max(s)
        F.append(ficha(id_, T, s[u], unidade, f'{texto} de janeiro a {NOMES[mes - 1]} de cada ano', fonte(CRIMES, d, novo, f'soma de janeiro a {NOMES[mes - 1]}'), u, serie=serie(s), nota=nota))

    reg = 'Só entra o que foi registrado em boletim de ocorrência.'
    anual_('seg_homicidio_vitimas', CRIMES, 41, 'vítimas', 'Vítimas de homicídio doloso (com intenção de matar) na cidade', 'Conta pessoas mortas, não ocorrências: um caso pode ter mais de uma vítima. Inclui homicídio doloso por acidente de trânsito. Não inclui roubo seguido de morte (latrocínio).')
    ate_mes('seg_homicidio_ate_mes', 41, 'vítimas', 'Vítimas de homicídio doloso na cidade', 'O mesmo número de meses em todos os anos, para poder comparar. Os meses mais novos podem ser corrigidos pela fonte.')
    anual_('seg_roubos', CRIMES, 30, 'roubos', 'Roubos registrados na cidade, sem contar os de veículo', reg + ' Roubo é quando há ameaça ou violência. Soma roubo a banco e de carga; o de veículo está em outra ficha.')
    ate_mes('seg_roubos_ate_mes', 30, 'roubos', 'Roubos registrados na cidade, sem contar os de veículo,', 'O mesmo número de meses em todos os anos, para poder comparar. Os meses mais novos podem ser corrigidos pela fonte.')
    anual_('seg_furtos', CRIMES, 21, 'furtos', 'Furtos registrados na cidade, sem contar os de veículo', reg + ' Furto é levar sem ameaça nem violência.')
    s = {f'{a}-{i + 1:02d}': x for a, (n, v) in sorted(D[CRIMES, 21]['anos'].items()) if a >= novo - 5 for i, x in enumerate(v[:n])}
    u = max(s)
    F.append(ficha('seg_furtos_mes', T, s[u], 'furtos', 'Furtos registrados em cada mês, sem contar os de veículo', fonte(CRIMES, 21, novo, f'campo {MESES[mes - 1]}'), u, serie=serie(s), nota=reg + ' Os meses mais novos podem ser corrigidos pela fonte.'))
    f, r = total(CRIMES, 22), total(CRIMES, 37)
    s = {a: f[a] + r[a] for a in f if a in r}
    u = max(s)
    guarda(CRIMES, 37)
    url = SSP + mensal(u, CRIMES, cod)
    F.append(ficha('seg_veiculos', T, s[u], 'veículos', 'Furtos e roubos de veículo registrados na cidade, somados', fonte(CRIMES, 22, u, f'total do ano, mais {D[CRIMES, 37]["nome"]}, total do ano', conta=f'{f[u]} + {r[u]}', partes=[{'nome': 'Furtos de veículo', 'valor': f[u], 'url': url, 'trecho': 'FURTO DE VEÍCULO · total'}, {'nome': 'Roubos de veículo', 'valor': r[u], 'url': url, 'trecho': 'ROUBO DE VEÍCULO · total'}]), u, serie=serie(s), nota='Conta ocorrências registradas.'))
    anual_('seg_lesao_dolosa', CRIMES, 24, 'ocorrências', 'Ocorrências de lesão corporal dolosa (agressão com intenção de ferir) registradas na cidade', reg)
    anual_('seg_transito_morte', CRIMES, 43, 'ocorrências', 'Ocorrências de homicídio culposo (sem intenção) por acidente de trânsito registradas na cidade', 'Conta ocorrências, não pessoas: um acidente pode ter mais de uma morte.')
    anual_('seg_estupro', CRIMES, 36, 'registros', 'Registros de estupro na cidade, somados os de estupro de vulnerável', f'Muitos casos não são denunciados. O total de registros não mede quantos aconteceram, e um aumento pode significar mais denúncias. A série começa em {ESTUPRO} porque a lei mudou a definição do crime em agosto de 2009 (Lei 12.015). Ano com menos de {POUCOS} registros não é mostrado.', inicio=ESTUPRO, minimo=POUCOS)
    ação = 'Mede o trabalho das polícias, não a quantidade de crimes: mais ação da polícia aumenta o número.'
    anual_('seg_prisoes', POLICIA, 88, 'prisões', 'Prisões feitas pelas polícias na cidade', ação)
    anual_('seg_trafico', POLICIA, 75, 'ocorrências', 'Ocorrências de tráfico de drogas registradas na cidade', ação)
    return F


def coletar(c):
    ibge, uf, bruto = c['ibge'], c['uf'].lower(), {}
    local = f'cidades/{c["cidade"]}/fontes/temas/seguranca-resumo.json'
    F = ocorrencias(c, local, bruto)

    # mortes por agressão de quem morava na cidade (SIM)
    d = SIM % uf
    ano = arquivos(d)
    fim = final(d)
    t = tabnet(d, ibge, 'Ano_do_Óbito', 'Óbitos_p/Residênc', [v for a, v in ano.items() if int(a) <= fim], filtros={'Grande_Grupo_CID10': ('X85-Y09 Agressões',)})
    s = {a: next(iter(v.values())) for a, v in t.items() if a.isdigit()}
    bruto['sim_agressoes_por_residencia'] = s = {a: v for a, v in s.items() if v >= POUCOS}
    if s:
        u = max(s)
        F.append(ficha('seg_mortes_agressao', T, s[u], 'mortes', 'Mortes por agressão de moradores da cidade, em qualquer lugar onde tenham morrido', {'titulo': 'SIM, Sistema de Informações sobre Mortalidade · TabNet, Óbitos por causas externas', 'orgao': 'Ministério da Saúde', 'url': 'http://tabnet.datasus.gov.br/cgi/deftohtm.exe?' + d, 'arquivo_local': local, 'trecho': 'Linha: Ano do Óbito · Conteúdo: Óbitos p/Residênc · Município: a cidade · Grande Grupo CID10: X85-Y09 Agressões'}, u, serie=serie(s), nota=f'Vem das declarações de óbito e conta onde a pessoa morava. A Secretaria da Segurança conta onde o crime aconteceu, por isso os números não são iguais. Só anos com dado final. Ano com menos de {POUCOS} mortes não é mostrado.'))

    # guarda municipal (MUNIC 2023)
    m = planilha(guardado(T, 'munic-2023.xlsx', MUNIC), 'Segurança Pública', ibge)
    if not m:
        raise SystemExit(f'A MUNIC 2023 não tem o município {ibge}')
    bruto['munic_2023'] = {k: m.get(k) for k in ('MSEG07', 'MSEG13', 'MSEG14', 'MSEG15', 'MSEG27', 'MSEG271b', 'MSEG281', 'MSEG282', 'MSEG283')}
    if m['MSEG27'] == 'Sim' and str(m['MSEG283']).isdigit():
        F.append(ficha('seg_guarda_efetivo', T, int(m['MSEG283']), 'guardas', 'Pessoas no efetivo da guarda municipal em 31 de dezembro', {'titulo': 'Pesquisa de Informações Básicas Municipais, MUNIC 2023', 'orgao': 'IBGE, com respostas da prefeitura', 'url': MUNIC, 'arquivo_local': local, 'trecho': f'aba Segurança Pública, linha CodMun {ibge}, coluna MSEG283 (Efetivo em 31 de dezembro de 2022: Total)'}, '2022', forca=3, nota='Informado pela prefeitura ao IBGE. A guarda é municipal; as polícias Civil e Militar são do governo do estado.' + (f' Ano de criação informado na pesquisa: {m["MSEG271b"]}.' if str(m.get('MSEG271b')).isdigit() else '')))
    else:
        print(f'  MUNIC 2023: guarda municipal = {m["MSEG27"]}, efetivo = {m["MSEG283"]}. Sem ficha de efetivo.')

    # gasto da prefeitura (DCA, Anexo I-E, função 06)
    pago, demais = {}, {}
    for a in range(2014, datetime.date.today().year):
        it = json.loads(baixar(TES + 'dca?' + q(an_exercicio=a, no_anexo='DCA-Anexo I-E', id_ente=ibge, limit=5000)))['items']
        for i in it:
            if i['coluna'] == 'Despesas Pagas':
                if i['conta'].startswith('06 - '):
                    pago[str(a)] = i['valor']
                elif i['conta'].startswith('FU06 - '):
                    demais[str(a)] = i['valor']
    bruto['dca_funcao_06_paga'], bruto['dca_demais_subfuncoes_paga'] = pago, demais
    dca = lambda a, trecho: {'titulo': 'SICONFI · DCA, Anexo I-E, função 06', 'orgao': 'Tesouro Nacional, com dados enviados pela prefeitura', 'url': TES + 'dca?' + q(an_exercicio=a, no_anexo='DCA-Anexo I-E', id_ente=ibge), 'arquivo_local': local, 'trecho': trecho}
    if pago:
        u = max(pago)
        F.append(ficha('seg_despesa_paga', T, pago[u], 'R$', f'O que a prefeitura pagou das despesas de {u} com segurança pública', dca(u, '06 - Segurança Pública · Despesas Pagas'), u, serie=serie(pago), nota='Só a prefeitura. As polícias Civil e Militar são pagas pelo governo do estado e não estão aqui. Pode incluir a defesa civil. Valores da época, sem descontar a inflação.'))
    if demais and max(demais) == max(pago):
        u = max(demais)
        F.append(ficha('seg_despesa_demais', T, demais[u], 'R$', f'Parte do pago em {u} com segurança pública que aparece só como "Demais Subfunções", sem dizer o serviço', dca(u, 'FU06 - Demais Subfunções · Despesas Pagas'), u, serie=serie(demais), nota='O quadro do Tesouro não detalha esse pedaço. O detalhe pode existir em outros documentos da prefeitura.'))

    gravar(c['cidade'], 'fontes/temas', 'seguranca-resumo.json', dict(ibge=ibge, consultado_em=HOJE, **bruto))
    return F, {}
