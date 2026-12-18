#!/usr/bin/env python3
"""Começa o Fiscaliza Cidades: cidade principal, até 2 vizinhas e lista de temas.

Uso:
  python3 skill/ferramentas/configurar.py "Cidade/UF" ["Vizinha 1/UF"] ["Vizinha 2/UF"]
  python3 skill/ferramentas/configurar.py --vizinhas "Cidade/UF"        cidades da região, com a população (IBGE)
  python3 skill/ferramentas/configurar.py --temas [cidade]              os temas, na ordem sugerida, com o estado
  python3 skill/ferramentas/configurar.py --base                        baixa a despesa por área (SICONFI) e monta a comparação
  python3 skill/ferramentas/configurar.py --estado <cidade> <tema> "em revisão"

Só usa a biblioteca padrão. Confere nome e código no IBGE e nunca apaga uma pasta de cidade que já existe.
"""
import datetime, hashlib, json, os, re, shutil, subprocess, sys, time, unicodedata, urllib.parse, urllib.request

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CIDADES = os.path.join(RAIZ, 'cidades')
IBGE = 'https://servicodados.ibge.gov.br/api/v1/localidades/'
DCA = 'https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca?'
# Ordem sugerida: primeiro o que tem coleta automática, depois o que tem fonte testada, por fim o resto.
ORDEM = ['orcamento', 'saneamento', 'assistencia', 'limpeza', 'saude', 'contratos', 'demografia', 'emprego', 'educacao', 'clima',
         'desigualdade', 'genero', 'habitacao', 'mobilidade', 'digital', 'seguranca', 'urbanas', 'capacitacao', 'regional']


def simples(t):
    return ''.join(c for c in unicodedata.normalize('NFD', t) if unicodedata.category(c) != 'Mn').lower().strip()


def slug(t):
    return re.sub(r'[^a-z0-9]+', '-', simples(t)).strip('-')


def ler(p):
    with open(p, encoding='utf8') as a:
        return json.load(a)


def gravar(p, d):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf8') as a:
        json.dump(d, a, ensure_ascii=False, indent=1)
        a.write('\n')


def baixar(u):
    for t in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=90).read()
            return json.loads(b)
        except Exception as e:
            erro = e
            time.sleep(2 * (t + 1))
    raise SystemExit(f'A fonte não respondeu: {u}\n{erro}\nTente de novo mais tarde. Nada foi inventado no lugar.')


def municipios(uf):
    lista = baixar(IBGE + f'estados/{urllib.parse.quote(uf)}/municipios')
    if not lista:
        raise SystemExit(f'UF não encontrada: {uf}')
    return lista


def achar(texto):
    m = re.fullmatch(r'\s*(.+?)\s*[/,-]\s*([A-Za-z]{2})\s*', texto)
    if not m:
        raise SystemExit(f'Escreva "Cidade/UF". Recebi: {texto}')
    nome, uf = m[1], m[2].upper()
    lista = municipios(uf)
    igual = [x for x in lista if simples(x['nome']) == simples(nome)]
    if len(igual) == 1:
        return {'nome': igual[0]['nome'], 'uf': uf, 'ibge': str(igual[0]['id']), 'regiao': (igual[0].get('regiao-imediata') or {}).get('id')}
    perto = [x['nome'] for x in lista if simples(nome) in simples(x['nome']) or simples(nome)[:5] == simples(x['nome'])[:5]]
    raise SystemExit(f'O IBGE não tem "{nome}" em {uf}.' + (f' Parecidas: {", ".join(perto[:8])}.' if perto else ''))


def criar(c, principal):
    pasta = os.path.join(CIDADES, c['slug'])
    if os.path.exists(pasta):
        atual = ler(os.path.join(pasta, 'config.json'))
        if str(atual.get('ibge')) != c['ibge']:
            raise SystemExit(f'cidades/{c["slug"]}/ já existe com outro código do IBGE ({atual.get("ibge")}).')
        print(f'  cidades/{c["slug"]}/ já existia: nada foi apagado.')
        return
    shutil.copytree(os.path.join(CIDADES, 'modelo'), pasta, ignore=shutil.ignore_patterns('LEIA-ME.md'))
    p = os.path.join(pasta, 'config.json')
    cfg = ler(p)
    cfg.update(cidade=c['slug'], uf=c['uf'], ibge=c['ibge'], nome_exibicao=c['nome'], prototipo=not principal, atualizado_em=datetime.date.today().isoformat(),
               assinatura=hashlib.sha256(f'{c["nome"]}|fiscaliza-cidade'.encode()).hexdigest())
    gravar(p, cfg)
    print(f'  cidades/{c["slug"]}/ criada: {c["nome"]}/{c["uf"]}, IBGE {c["ibge"]}')


def configurar(nomes):
    if len(nomes) > 3:
        raise SystemExit('Uma cidade principal e, no máximo, 2 vizinhas.')
    achadas = [achar(n) for n in nomes]
    if len({c['ibge'] for c in achadas}) != len(achadas):
        raise SystemExit('A mesma cidade apareceu duas vezes.')
    vistos = [slug(c['nome']) for c in achadas]
    for c in achadas:
        c['slug'] = slug(c['nome']) + (f'-{c["uf"].lower()}' if vistos.count(slug(c['nome'])) > 1 or slug(c['nome']) == 'modelo' else '')
    for i, c in enumerate(achadas):
        criar(c, i == 0)
    p = os.path.join(CIDADES, 'indice.json')
    ind = ler(p)
    antigas = [x['cidade'] for x in ind['cidades'] if x['cidade'] not in [c['slug'] for c in achadas]]
    ind['cidades'] = [{'cidade': c['slug'], 'nome': c['nome'], 'uf': c['uf'], 'ibge': c['ibge'], 'url_publica': '', **({'principal': True} if i == 0 else {'prototipo': True})} for i, c in enumerate(achadas)]
    gravar(p, ind)
    if antigas:
        print(f'  Saíram da lista, mas as pastas continuam: {", ".join(antigas)}')
    print(f'\nPrincipal: {achadas[0]["nome"]}/{achadas[0]["uf"]}. Vizinhas: {", ".join(c["nome"] for c in achadas[1:]) or "nenhuma"}.')
    print('Próximo: python3 skill/ferramentas/configurar.py --base   e depois   --temas')


def populacao(ibges):
    """{código: (habitantes, ano)} pela estimativa mais nova do IBGE."""
    r = {}
    for i in range(0, len(ibges), 60):
        u = 'https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N6' + urllib.parse.quote(f'[{",".join(ibges[i:i + 60])}]')
        for x in baixar(u)[0]['resultados'][0]['series']:
            ano, v = next(iter(x['serie'].items()))
            if str(v).isdigit():
                r[str(x['localidade']['id'])] = (int(v), ano)
    return r


def vizinhas(nome):
    c = achar(nome)
    todas = {str(x['id']): x for x in municipios(c['uf'])}
    regiao = [i for i, x in todas.items() if (x.get('regiao-imediata') or {}).get('id') == c['regiao'] and i != c['ibge']]
    pop = populacao(list(todas))
    eu = pop.get(c['ibge'])
    if not eu:
        raise SystemExit(f'O IBGE não trouxe a população de {c["nome"]}.')
    n = lambda v: f'{v:,}'.replace(',', '.')
    mostra = lambda ids: '\n'.join(f'  {todas[i]["nome"]}: {n(pop[i][0])} habitantes' for i in ids) or '  nenhuma'
    perto = lambda i: abs(pop[i][0] / eu[0] - 1)
    regiao = sorted([i for i in regiao if i in pop], key=perto)
    print(f'{c["nome"]}/{c["uf"]}: {n(eu[0])} habitantes (IBGE, estimativa de {eu[1]}).\nMesma região imediata, da mais parecida para a menos:\n{mostra(regiao)}')
    if not [i for i in regiao if 0.5 <= pop[i][0] / eu[0] <= 2]:
        outras = sorted([i for i in pop if i in todas and i != c['ibge'] and i not in regiao], key=perto)[:6]
        print(f'Nenhuma tem de metade ao dobro do tamanho. Parecidas no estado:\n{mostra(outras)}')
    print('A pessoa escolhe até 2, de qualquer lugar. Cidades de tamanho parecido comparam melhor.')


def do_indice():
    ind = ler(os.path.join(CIDADES, 'indice.json'))['cidades']
    if not ind:
        raise SystemExit('Nenhuma cidade configurada. Comece com: configurar.py "Cidade/UF"')
    return sorted(ind, key=lambda x: not x.get('principal'))


def temas(cidade=None):
    cidade = cidade or do_indice()[0]['cidade']
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from coletar_temas import com_programa
    tem, uf = com_programa(), ler(os.path.join(CIDADES, cidade, 'config.json')).get('uf')
    todos = {t['id']: t for g in ler(os.path.join(CIDADES, cidade, 'temas.json'))['grupos'] for t in g['temas']}
    print(f'Temas de {cidade}, na ordem sugerida. A pessoa pode escolher qualquer um.')
    for n, i in enumerate([*[x for x in ORDEM if x in todos], *[x for x in todos if x not in ORDEM]], 1):
        obs = 'coleta automática' if i in tem and (not tem[i] or uf in tem[i]) else 'pesquisa guiada pela IA'
        print(f'{n:>3}. {todos[i]["nome"]} ({i}): {todos[i]["estado"]}, {obs}')


def estado(cidade, tema, novo):
    if novo not in ('na fila', 'em revisão', 'pronto'):
        raise SystemExit('Estados: "na fila", "em revisão" ou "pronto".')
    p = os.path.join(CIDADES, cidade, 'temas.json')
    d = ler(p)
    t = next((t for g in d['grupos'] for t in g['temas'] if t['id'] == tema), None)
    if not t:
        raise SystemExit(f'Tema desconhecido: {tema}')
    if novo == 'na fila':
        t.pop('arquivo', None)
    elif tema != 'limpeza':
        arq = os.path.join(CIDADES, cidade, 'temas', tema + '.json')
        if not os.path.exists(arq):
            raise SystemExit(f'Falta cidades/{cidade}/temas/{tema}.json. Pesquise antes de mudar o estado.')
        x = ler(arq)
        ficha = (x.get('destaque') or {}).get('ficha')
        principal = next((c.get('principal') for c in do_indice() if c['cidade'] == cidade), False)
        if principal and not ficha:
            raise SystemExit('Falta o "destaque" do tema (numero, frase e ficha existente). Veja skill/subskills/temas.md.')
        if ficha and ficha not in [f['id'] for f in x.get('fichas', [])]:
            raise SystemExit(f'O "destaque" cita a ficha "{ficha}", que não existe neste tema.')
        t['arquivo'] = f'temas/{tema}.json'
    t['estado'] = novo
    if novo == 'pronto':
        t['revisado_em'] = datetime.date.today().isoformat()
    else:
        t.pop('revisado_em', None)
    d['atualizado_em'] = datetime.date.today().isoformat()
    gravar(p, d)
    print(f'{cidade}: {t["nome"]} está "{novo}".' + (' Só a pessoa responsável decide isso, depois de revisar.' if novo == 'pronto' else ''))


def base():
    lista = do_indice()
    ano = datetime.date.today().year
    for c in lista:
        ibge = str(c['ibge'])
        achados = []
        for a in range(ano - 5, ano):
            d = baixar(DCA + urllib.parse.urlencode({'an_exercicio': a, 'no_anexo': 'DCA-Anexo I-E', 'id_ente': ibge, 'limit': 5000}))
            if d.get('items'):
                gravar(os.path.join(CIDADES, c['cidade'], 'fontes', 'siconfi', f'dca_I-E_{a}.json'), d)
                achados.append(a)
        print(f'{c["nome"]}: despesa por área de {", ".join(map(str, achados)) or "nenhum ano"} (SICONFI).')
        c['anos'] = achados
        if achados:
            r = subprocess.run(['node', os.path.join(RAIZ, 'app', 'js', 'gerar-areas.mjs'), c['cidade']], capture_output=True, text=True)
            print('  ' + (r.stdout or r.stderr).strip())
    comuns = set.intersection(*[set(c['anos']) for c in lista])
    if len(lista) > 1 and comuns:
        a = max(comuns)
        for c in lista[1:]:
            os.makedirs(os.path.join(CIDADES, lista[0]['cidade'], 'fontes', 'comparacao'), exist_ok=True)
            shutil.copy(os.path.join(CIDADES, c['cidade'], 'fontes', 'siconfi', f'dca_I-E_{a}.json'), os.path.join(CIDADES, lista[0]['cidade'], 'fontes', 'comparacao', f'dca_I-E_{a}_{c["ibge"]}.json'))
        r = subprocess.run(['node', os.path.join(RAIZ, 'app', 'js', 'gerar-comparacao.mjs'), lista[0]['cidade'], *[str(c['ibge']) for c in lista[1:]], f'--ano={a}'], capture_output=True, text=True)
        print((r.stdout or r.stderr).strip())


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] in ('-h', '--help'):
        raise SystemExit(__doc__)
    if a[0] == '--vizinhas' and len(a) == 2:
        vizinhas(a[1])
    elif a[0] == '--temas':
        temas(a[1] if len(a) > 1 else None)
    elif a[0] == '--base':
        base()
    elif a[0] == '--estado' and len(a) == 4:
        estado(*a[1:])
    elif a[0].startswith('--'):
        raise SystemExit(__doc__)
    else:
        configurar(a)
