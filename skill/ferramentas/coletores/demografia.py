"""Demografia: quantas pessoas moram na cidade, idade, casas com e sem morador, nascimentos e mortes.

Tudo vem da API de agregados do IBGE e vale para qualquer município:
  6579 estimativa anual · 202 censos de 1970 a 2010 · 4709, 9606, 9515, 4711 e 4712 Censo 2022 · 1310 domicílios em 2000 e 2010
  156 moradores por casa até 2010 · 2612 nascimentos · 2654 óbitos (Registro Civil)
Cuidados que o programa já toma:
  · a estimativa só entra depois do último Censo: antes disso a base é outra, e a quebra não é crescimento nem queda;
  · estimativa e Censo nunca ficam na mesma série;
  · cor ou raça entra só como total do município.
Série que junta tabelas diferentes não leva fonte.api: cada parcela tem o próprio endereço em fonte.partes."""
import urllib.parse

from coletores.comum import HOJE, IBGE, ficha, gravar, ibge_serie, num, pega

UFS = None
T = 'demografia'
CENSO = '2022'  # último Censo; as tabelas abaixo são dele
TOTAL_COR, TOTAL_SEXO, TOTAL_IDADE = '95251', '6794', '100362'
CRIANCAS = {'93070': '0 a 4 anos', '93084': '5 a 9 anos', '93085': '10 a 14 anos'}
DE_60_A_64 = {'93095': '60 a 64 anos'}
DE_65 = {'93096': '65 a 69 anos', '93097': '70 a 74 anos', '93098': '75 a 79 anos', '49108': '80 a 84 anos', '49109': '85 a 89 anos', '60040': '90 a 94 anos', '60041': '95 a 99 anos', '6653': '100 anos ou mais'}
IDOSOS = {**DE_60_A_64, **DE_65}
COR = {'2776': 'Branca', '2777': 'Preta', '2778': 'Amarela', '2779': 'Parda', '2780': 'Indígena'}


def endereco(tabela, variavel, ibge, periodos, classificacao):
    return IBGE + f'{tabela}/periodos/{periodos}/variaveis/{variavel}?localidades=N6%5B{ibge}%5D&classificacao={urllib.parse.quote(classificacao)}'


def contagem(v):
    """No IBGE, "-" é zero de verdade; "..", "..." e "X" são falta de dado."""
    n = 0 if v == '-' else num(v)
    return n if n is None else int(n)


def serie(tabela, variavel, ibge, classificacao=None):
    """ibge_serie, mas um município sem dado na tabela (criado depois do Censo, por exemplo) devolve série vazia."""
    try:
        return ibge_serie(tabela, variavel, ibge, classificacao=classificacao)
    except SystemExit as e:
        if 'fora do ar' in str(e):
            raise
        print(f'  ATENÇÃO tabela {tabela}: sem dado para este município')
        return '', []


def categorias(u, classe):
    """{categoria: {ano: valor}} de uma consulta com várias categorias de uma classificação."""
    r = {}
    for x in (pega(u) or [{'resultados': []}])[0]['resultados']:
        cod = next(k for c in x['classificacoes'] if c['id'] == classe for k in c['categoria'])
        for s in x['series']:
            r[cod] = {a: contagem(v) for a, v in s['serie'].items()}
    return r


def soma(dados, quais, ano):
    v = [dados.get(k, {}).get(ano) for k in quais]
    return None if None in v else int(sum(v))


def pontos(d):
    return [{'periodo': a, 'valor': v} for a, v in sorted(d.items()) if v is not None]


def ultimo(s):
    return (s[-1]['valor'], s[-1]['periodo']) if s else (None, None)


def coletar(c):
    ibge, bruto = c['ibge'], {}

    def fonte(tabela, nome, trecho, api=None, url=None, **k):
        f = {'titulo': nome, 'orgao': 'IBGE', 'url': url or f'https://sidra.ibge.gov.br/tabela/{tabela}', 'trecho': trecho, 'arquivo_local': f"cidades/{c['cidade']}/fontes/temas/demografia-ibge.json"}
        if api:
            f['api'] = api
        return {**f, **k}

    def simples(nome, tabela, variavel, classificacao=None):
        u, s = serie(tabela, variavel, ibge, classificacao)
        bruto[nome] = {'api': u, 'serie': s}
        return u, s

    # ---------- população ----------
    u_est, est = simples('estimativa', 6579, 9324)
    est = [x for x in est if x['periodo'] > CENSO]
    u_ant, ant = simples('censos_anteriores', 202, 93, '2[0]|1[0]')
    u_22, p22 = simples('censo_2022', 4709, 93)
    u_var, var = simples('variacao_2010_2022', 4709, 5936)
    u_med, med = simples('idade_mediana', 9515, 10613)
    u_env, env = simples('indice_envelhecimento', 9515, 10612)
    censos = [x for x in ant if x['periodo'] < CENSO] + p22

    # ---------- idade ----------
    u_id = endereco(9606, 93, ibge, f'2010%7C{CENSO}', f'86[{TOTAL_COR}]|2[{TOTAL_SEXO}]|287[{",".join([TOTAL_IDADE, *CRIANCAS, *IDOSOS])}]')
    idade = categorias(u_id, '287')
    bruto['idade'] = {'api': u_id, 'categorias': {TOTAL_IDADE: 'Total', **CRIANCAS, **IDOSOS}, 'valores': idade}
    total = idade.get(TOTAL_IDADE, {})

    def grupo(quais):
        n = {a: soma(idade, quais, a) for a in total}
        return pontos(n), pontos({a: round(v / total[a] * 100, 2) if v is not None and total[a] else None for a, v in n.items()})

    cri, cri_pct = grupo(CRIANCAS)
    ido, ido_pct = grupo(IDOSOS)
    n65, n14 = soma(idade, DE_65, CENSO), soma(idade, CRIANCAS, CENSO)
    if n65 is not None and n14 and env and abs(n65 / n14 * 100 - env[-1]['valor']) > 0.006:  # confere a soma das faixas com o índice publicado
        print(f"  ATENÇÃO idades: {n65 / n14 * 100:.2f} na nossa soma, {env[-1]['valor']} no índice de envelhecimento do IBGE")

    # ---------- cor ou raça (só o total do município) ----------
    u_cor = endereco(9606, 93, ibge, f'2010%7C{CENSO}', f'86[{",".join([TOTAL_COR, *COR])}]|2[{TOTAL_SEXO}]|287[{TOTAL_IDADE}]')
    cor = categorias(u_cor, '86')
    bruto['cor_ou_raca'] = {'api': u_cor, 'categorias': {TOTAL_COR: 'Total', **COR}, 'valores': cor}
    t_cor = cor.get(TOTAL_COR, {})
    negra = {a: soma(cor, ('2777', '2779'), a) for a in t_cor}
    negra_pct = pontos({a: round(v / t_cor[a] * 100, 2) if v is not None and t_cor[a] else None for a, v in negra.items()})

    # ---------- casas ----------
    CASAS = {'total': ('0', '59993', 'Total', 'Total'), 'temporada': ('90765', '60003', 'Particular - não ocupado - uso ocasional', 'Particular permanente não ocupado - uso ocasional'), 'vagas': ('90766', '60002', 'Particular - não ocupado - vago', 'Particular permanente não ocupado - vago')}
    u_c1 = endereco(1310, 617, ibge, '2000%7C2010', f'3[{",".join(x[0] for x in CASAS.values())}]|1[0]')
    u_c2 = endereco(4711, 617, ibge, CENSO, f'3[{",".join(x[1] for x in CASAS.values())}]')
    c1, c2 = categorias(u_c1, '3'), categorias(u_c2, '3')
    bruto['casas'] = {'api_2000_2010': u_c1, 'api_2022': u_c2, 'valores_2000_2010': c1, 'valores_2022': c2}
    casas = {k: {**c1.get(x[0], {}), **c2.get(x[1], {})} for k, x in CASAS.items()}
    temp_pct = pontos({a: round(v / casas['total'][a] * 100, 2) if v is not None and casas['total'].get(a) else None for a, v in casas['temporada'].items()})
    u_oc, ocup = simples('casas_com_morador', 4711, 617, '3[59998]')
    u_mo1, mo1 = simples('moradores_por_casa_ate_2010', 156, 619)
    u_mo2, mo2 = simples('moradores_por_casa_2022', 4712, 5930)

    # ---------- nascimentos e óbitos ----------
    u_n, nasc = simples('nascimentos', 2612, 218)
    u_o, obit = simples('obitos', 2654, 343)

    gravar(c['cidade'], 'fontes/temas', 'demografia-ibge.json', dict(ibge=ibge, consultado_em=HOJE, **bruto))

    def parte(nome, valor, api, trecho):
        return {'nome': nome, 'valor': valor, 'api': api, 'trecho': trecho}

    def faixas(quais):
        return [parte(f'Pessoas de {n}', idade.get(k, {}).get(CENSO), u_id, f'Idade: {n}') for k, n in quais.items()]

    def casa(k):
        return parte({'total': 'Todos os domicílios', 'temporada': 'Domicílios de uso ocasional', 'vagas': 'Domicílios vagos'}[k] + f', {CENSO}', casas[k].get(CENSO), u_c2, f'Espécie: {CASAS[k][3]}')

    def duas(k):
        return [casa(k)] + [parte(f'{CASAS[k][2]}, {a}', casas[k].get(a), u_c1, f'Espécie: {CASAS[k][2]}') for a in ('2010', '2000') if casas[k].get(a) is not None]

    ve, ae = ultimo(est)
    vn, an = ultimo(nasc)
    vo, ao = ultimo(obit)
    v = lambda s: ultimo(s)[0] if ultimo(s)[1] == CENSO else None
    censo9606 = 'Censo 2022, tabela 9606'
    REGISTRO = 'Conta o que aconteceu no ano e foi registrado em cartório até março do ano seguinte. Registro feito depois disso fica de fora.'
    LIMITES = 'São os números de cada Censo. Os limites do município podem ter mudado entre um Censo e outro.'
    d10 = next((x['valor'] for x in censos if x['periodo'] == '2010'), None)
    if d10 and v(p22) and v(var) is not None and v(p22) - d10 != v(var):
        LIMITES += f' O IBGE recalculou 2010 com os limites atuais: comparando o mesmo território, a diferença até 2022 é de {format(v(var), '+,').replace(',', '.')} pessoas.'
    for x, y in zip(censos, censos[1:]):
        if y['valor'] < 0.9 * x['valor']:
            print(f"  ATENÇÃO: a população do Censo cai de {x['valor']} em {x['periodo']} para {y['valor']} em {y['periodo']}. Veja se o limite do município mudou antes de falar em perda de moradores.")
    F = [
        ficha('dem_populacao_estimada', T, ve, 'pessoas', f'Moradores em 1º de julho de {ae}, segundo a estimativa do IBGE', fonte(6579, 'Estimativas da População, tabela 6579', 'População residente estimada', u_est), ae, serie=est,
              nota='É um cálculo, não uma contagem. A série começa depois do Censo 2022, porque as estimativas mais antigas usavam outra base. O IBGE avisa que a diferença entre a estimativa e o Censo não indica crescimento.'),
        ficha('dem_populacao_censo', T, v(censos), 'pessoas', 'Moradores contados no Censo', fonte(4709, 'Censos Demográficos, tabelas 202 (1970 a 2010) e 4709 (2022)', 'População residente', url=u_22,
              partes=[parte('População em 2022', v(p22), u_22, 'População residente')] + [parte(f"População em {x['periodo']}", x['valor'], u_ant, 'População residente · Sexo: Total · Situação do domicílio: Total') for x in reversed(ant) if x['periodo'] < CENSO]), CENSO, serie=censos, nota=LIMITES),
        ficha('dem_crescimento_2010_2022', T, v(var), 'pessoas', 'Diferença entre os moradores contados no Censo de 2022 e no de 2010', fonte(4709, 'Censo 2022, tabela 4709', 'Variação absoluta da população residente 2010 compatibilizada', u_var), CENSO, nota='O IBGE ajusta o número de 2010 aos limites atuais do município. Número negativo quer dizer que a cidade perdeu moradores.'),
        ficha('dem_idosos', T, v(ido), 'pessoas', 'Moradores com 60 anos ou mais', fonte(9606, censo9606, 'População residente · Idade: soma das faixas de 60 a 64 anos até 100 anos ou mais', url=u_id, conta='soma das 9 faixas de idade, de 60 a 64 anos até 100 anos ou mais', partes=faixas(IDOSOS)), CENSO, serie=ido, nota='O Estatuto da Pessoa Idosa (Lei 10.741/2003) considera idosa a pessoa com 60 anos ou mais.'),
        ficha('dem_idosos_pct', T, v(ido_pct), '%', 'Parte dos moradores com 60 anos ou mais: pessoas de 60 anos ou mais divididas por todos os moradores', fonte(9606, censo9606, 'População residente · Idade: faixas de 60 anos ou mais ÷ Total', url=u_id, conta='pessoas de 60 anos ou mais ÷ população total × 100', partes=faixas(IDOSOS) + [parte('População total', total.get(CENSO), u_id, 'Idade: Total')]), CENSO, serie=ido_pct),
        ficha('dem_criancas', T, v(cri), 'pessoas', 'Crianças e adolescentes de até 14 anos', fonte(9606, censo9606, 'População residente · Idade: 0 a 4 anos + 5 a 9 anos + 10 a 14 anos', url=u_id, conta='0 a 4 anos + 5 a 9 anos + 10 a 14 anos', partes=faixas(CRIANCAS)), CENSO, serie=cri),
        ficha('dem_criancas_pct', T, v(cri_pct), '%', 'Parte dos moradores com até 14 anos: pessoas de 0 a 14 anos divididas por todos os moradores', fonte(9606, censo9606, 'População residente · Idade: faixas de 0 a 14 anos ÷ Total', url=u_id, conta='pessoas de 0 a 14 anos ÷ população total × 100', partes=faixas(CRIANCAS) + [parte('População total', total.get(CENSO), u_id, 'Idade: Total')]), CENSO, serie=cri_pct),
        ficha('dem_idade_mediana', T, v(med), 'anos', 'Idade que divide os moradores ao meio: metade é mais nova, metade é mais velha', fonte(9515, 'Censo 2022, tabela 9515', 'Idade mediana', u_med), CENSO),
        ficha('dem_casas_temporada', T, casas['temporada'].get(CENSO), 'casas', 'Casas e apartamentos de uso ocasional: usados em fins de semana, férias ou para outro fim, sem morador fixo', fonte(4711, 'Censos Demográficos, tabelas 4711 (2022) e 1310 (2000 e 2010)', CASAS['temporada'][3], url=u_c2, partes=duas('temporada')), CENSO, serie=pontos(casas['temporada'])),
        ficha('dem_casas_temporada_pct', T, ultimo(temp_pct)[0] if ultimo(temp_pct)[1] == CENSO else None, '%', 'Parte das casas que é de uso ocasional: domicílios de uso ocasional divididos por todos os domicílios da cidade', fonte(4711, 'Censos Demográficos, tabelas 4711 (2022) e 1310 (2000 e 2010)', f"{CASAS['temporada'][3]} ÷ Total", url=u_c2, conta='domicílios de uso ocasional ÷ total de domicílios recenseados × 100', partes=[casa('temporada'), casa('total')]), CENSO, serie=temp_pct, nota='O total inclui os domicílios coletivos, como hotéis, pensões e asilos.'),
        ficha('dem_casas_vagas', T, casas['vagas'].get(CENSO), 'casas', 'Casas e apartamentos vagos: sem morador na data do Censo e sem uso de temporada', fonte(4711, 'Censos Demográficos, tabelas 4711 (2022) e 1310 (2000 e 2010)', CASAS['vagas'][3], url=u_c2, partes=duas('vagas')), CENSO, serie=pontos(casas['vagas']), nota='Vaga não quer dizer abandonada: a casa pode estar à venda ou para alugar.'),
        ficha('dem_casas_com_morador', T, v(ocup), 'casas', 'Casas e apartamentos com morador fixo', fonte(4711, 'Censo 2022, tabela 4711', 'Particular permanente ocupado', u_oc), CENSO),
        ficha('dem_moradores_por_casa', T, v(mo2), 'pessoas por casa', 'Média de moradores em cada casa ocupada', fonte(4712, 'Censos Demográficos, tabelas 4712 (2022) e 156 (1991 a 2010)', 'Média de moradores em domicílios particulares permanentes ocupados', url=u_mo2, partes=[parte('Média em 2022', v(mo2), u_mo2, 'Média de moradores em domicílios particulares permanentes ocupados')] + [parte(f"Média em {x['periodo']}", x['valor'], u_mo1, 'Média de moradores em domicílios particulares ocupados') for x in reversed(mo1)]), CENSO, serie=mo1 + mo2, nota='Até 2010 a média inclui as moradias improvisadas. Em 2022, só as permanentes.'),
        ficha('dem_nascimentos', T, vn, 'nascimentos', f'Bebês nascidos vivos em {an}, filhos de mães que moram na cidade', fonte(2612, 'Estatísticas do Registro Civil, tabela 2612', 'Nascidos vivos ocorridos no ano', u_n), an, serie=nasc, nota=REGISTRO + ' Vale o município onde a mãe mora, mesmo que o parto tenha sido em outro lugar.'),
        ficha('dem_obitos', T, vo, 'mortes', f'Mortes de moradores da cidade em {ao}', fonte(2654, 'Estatísticas do Registro Civil, tabela 2654', 'Número de óbitos ocorridos no ano', u_o), ao, serie=obit, nota=REGISTRO + ' Vale o município onde a pessoa morava, mesmo que tenha morrido em outro lugar.'),
        ficha('dem_pretos_pardos_pct', T, v(negra_pct), '%', 'Parte dos moradores que se declara preta ou parda: pessoas pretas e pardas divididas por todos os moradores', fonte(9606, censo9606, 'População residente · Cor ou raça: (Preta + Parda) ÷ Total', url=u_cor, conta='(pessoas pretas + pessoas pardas) ÷ população total × 100', partes=[parte(f'Cor ou raça: {n}', cor.get(k, {}).get(CENSO), u_cor, f'Cor ou raça: {n}') for k, n in (('2777', 'Preta'), ('2779', 'Parda'), (TOTAL_COR, 'Total'))]), CENSO, serie=negra_pct, nota='A cor ou raça é a que a própria pessoa, ou quem respondeu pela casa, declarou ao Censo.'),
    ]
    for x in F:
        if x is None:
            print('  ATENÇÃO: uma ficha ficou sem valor e não foi gravada')
    return F, {}
