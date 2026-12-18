// temas-textos.js — como cada indicador entra na pergunta do topo. Vale para qualquer cidade: aqui não há número.
// Tema sem entrada aqui também funciona: a pergunta usa a frase de cada ficha.
//   antes + itens[id] + " em " + período + "?"     liga[id]: troca o " em "     a primeira de `itens` deve ser a do destaque, quando a cidade não tem outra
//   avisos[id]: frase junto do número     avisosComparar[id]: frase embaixo do gráfico, em Comparar     semComparar: indicadores que não se comparam
export const TEXTOS = {
  orcamento: {
    antes: 'Quanto ', acao: 'Ver para onde foi ↓', areas: true,
    itens: { orc_receita: 'entrou nos cofres da prefeitura', orc_despesa_paga: 'a prefeitura pagou das contas do próprio ano', orc_iptu: 'entrou de IPTU', orc_investimento_pago: 'foi pago em investimentos do próprio ano', orc_obras_pago: 'foi pago em obras do próprio ano' },
  },
  saneamento: {
    antes: 'Que parte das casas tinha ', acao: 'Ver os outros números ↓',
    itens: { san_esgoto_casas: 'esgoto ligado à rede', san_agua_casas: 'água da rede geral' },
  },
  assistencia: {
    antes: 'Quantas famílias ', acao: 'Ver mês a mês ↓',
    itens: { ass_familias_cadunico: 'estavam no Cadastro Único', ass_familias_bolsa: 'recebiam o Bolsa Família', ass_familias_pobreza: 'do cadastro estavam na pobreza' },
  },
  demografia: {
    antes: '', acao: 'Ver os números ↓',
    itens: { dem_populacao_censo: 'Quantas pessoas moravam na cidade', dem_idosos: 'Quantos moradores tinham 60 anos ou mais', dem_casas_temporada_pct: 'Que parte das casas era de temporada', dem_casas_vagas: 'Quantas casas estavam vagas', dem_nascimentos: 'Quantos bebês nasceram', dem_obitos: 'Quantos moradores morreram' },
  },
  emprego: {
    antes: '', acao: 'Ver os números ↓',
    avisosComparar: { emp_salario_medio: 'Conta quem trabalha na cidade, mesmo que more em outra.' },
    itens: { emp_carteira: 'Quantos empregos com carteira assinada havia', emp_saldo_mes: 'Quantos empregos com carteira a cidade ganhou ou perdeu', emp_vai_e_vem: 'Quanto o emprego com carteira variou entre os meses', emp_salario_medio: 'Qual era o salário médio de quem é empregado na cidade', emp_renda_mediana: 'Metade dos moradores vivia com até quanto por mês', emp_conta_propria: 'Que parte de quem trabalhava era por conta própria' },
  },
  saude: {
    antes: '', acao: 'Ver os números ↓',
    avisos: { sau_despesa_hab: 'Até 2021, a população usada na conta é a de antes do Censo de 2022: não compare com 2024 em diante.' },
    avisosComparar: { sau_despesa_hab: 'O que o estado gasta direto nos hospitais da cidade não entra na conta.' },
    itens: { sau_parte_despesa: 'De cada R$ 100 pagos pela prefeitura, quanto foi para a saúde', sau_despesa_hab: 'Quanto a prefeitura pagou em saúde por morador', sau_leitos_sus: 'Quantos leitos de internação do SUS havia nos hospitais da cidade', sau_internacoes_fora: 'Que parte das internações de moradores pelo SUS foi em outra cidade', sau_cobertura: 'Qual era a cobertura das equipes de atenção primária', sau_prenatal: 'Que parte dos bebês nasceu após 7 ou mais consultas de pré-natal', sau_ubs: 'Quantos postos e unidades básicas de saúde a prefeitura tinha' },
  },
  seguranca: {
    antes: '', acao: 'Ver os números ↓',
    liga: { seg_homicidio_ate_mes: ' até ' },
    avisos: { seg_homicidio_ate_mes: 'São poucos casos, e o número varia muito de um ano para o outro.', seg_homicidio_vitimas: 'São poucos casos, e o número varia muito de um ano para o outro.' },
    itens: { seg_homicidio_ate_mes: 'Quantas pessoas foram vítimas de homicídio no ano,', seg_roubos: 'Quantos roubos foram registrados na cidade', seg_furtos: 'Quantos furtos foram registrados na cidade', seg_homicidio_vitimas: 'Quantas pessoas foram vítimas de homicídio', seg_lesao_dolosa: 'Quantas agressões foram registradas na cidade', seg_prisoes: 'Quantas prisões as polícias fizeram na cidade', seg_despesa_paga: 'Quanto a prefeitura pagou com segurança pública' },
  },
  mobilidade: {
    antes: '', acao: 'Ver os números ↓',
    itens: { mob_trabalho_bicicleta: 'Quantos em cada 100 trabalhadores iam de bicicleta ao trabalho', mob_frota_mes: 'Quantos veículos estavam registrados na cidade', mob_motos: 'Quantas motos estavam registradas na cidade', mob_tempo_meia_hora: 'Quantos em cada 100 trabalhadores levavam mais de meia hora até o trabalho', mob_ponto_onibus: 'Quantos em cada 100 moradores tinham ponto de ônibus no trecho da rua onde moram', mob_mortes_moradores: 'Quantos moradores morreram em acidentes de trânsito' },
  },
  genero: {
    antes: '', acao: 'Ver os números ↓',
    itens: { gen_razao_renda: 'Quantos reais as mulheres recebiam pelo trabalho para cada R$ 100 dos homens', gen_chefia: 'Que parte das casas tinha uma mulher como responsável', gen_ocupacao_mulheres: 'Que parte das mulheres estava trabalhando', gen_vereadoras: 'Quantas mulheres foram eleitas vereadoras', gen_servicos: 'Quantos serviços para mulheres em situação de violência existiam', gen_superior_mulheres: 'Que parte das mulheres tinha ensino superior completo' },
  },
  educacao: {
    antes: '', acao: 'Ver os números ↓',
    itens: { edu_alfabetizados_2ano: 'Que parte dos alunos do 2º ano da rede municipal que fizeram a prova estava alfabetizada', edu_ideb_iniciais: 'Qual foi a nota do IDEB do 1º ao 5º ano da rede municipal', edu_creche_municipal: 'Quantas matrículas havia nas creches da prefeitura', edu_matriculas_municipal: 'Quantas matrículas havia na rede municipal', edu_abandono_medio: 'Que parte dos alunos do ensino médio estadual abandonou a escola', edu_despesa_paga: 'Quanto a prefeitura pagou em educação' },
  },
  regional: {
    antes: '', acao: 'Ver os números ↓',
    semComparar: ['reg_rm_municipios'],
    itens: { reg_consorcio_pago: 'Quanto a prefeitura pagou a consórcios públicos', reg_rateio_pago: 'Quanto a prefeitura pagou como cota em consórcios públicos', reg_convenios_estado: 'Quanto a prefeitura recebeu do governo do estado por convênios', reg_consorcio_areas: 'Em quantas áreas a prefeitura disse participar de consórcio público', reg_saude_alta_regiao: 'Das viagens a outras cidades para saúde de alta complexidade, qual parte ficou na região metropolitana', reg_rm_municipios: 'Quantas cidades formavam a região metropolitana' },
  },
  clima: {
    antes: '', acao: 'Ver os números ↓',
    itens: { cli_mata_nativa: 'Quanto da cidade era coberto por vegetação nativa', cli_praias_boas: 'Que parte dos pontos de praia teve nota ótima ou boa', cli_praias_ruins: 'Que parte dos pontos de praia teve nota ruim ou péssima', cli_focos: 'Quantos focos de calor o satélite viu', cli_desmatado_total: 'Que parte da área da cidade já tinha perdido a vegetação nativa' },
  },
  contratos: {
    antes: '', acao: 'Ver os números ↓',
    semComparar: ['ctr_pago_direto_pct'], // cada prefeitura classifica a compra de um jeito
    avisos: { ctr_compras: 'Pode ser só mais publicação no portal: não é, por si, aumento de compras.' },
    avisosComparar: { ctr_compras: 'Mostra o que cada cidade publicou. Quem publica mais aparece com mais.', ctr_diretas: 'Mostra o que cada cidade publicou. Quem publica mais aparece com mais.' },
    itens: { ctr_obras_atrasadas: 'Quantas obras da prefeitura estavam atrasadas', ctr_compras: 'Quantas compras a prefeitura publicou no portal nacional', ctr_diretas: 'Quantas compras sem licitação a prefeitura publicou no portal nacional', ctr_pago_direto_pct: 'De cada R$ 100 pagos por compras, quanto foi sem licitação', ctr_um_so_pct: 'De cada 100 licitações, quantas tiveram um só participante', ctr_obras: 'Quantas obras a prefeitura tinha na lista do Tribunal de Contas', ctr_obras_paradas: 'Quantas obras da prefeitura estavam paradas' },
  },
};
// Temas com programa de coleta em skill/ferramentas: true vale no Brasil todo; 'SP', só naquele estado. A trava confere com os programas.
export const COLETA = { orcamento: true, saneamento: true, assistencia: true, demografia: true, emprego: true, saude: true, seguranca: 'SP', mobilidade: true, genero: true, educacao: true, regional: true, clima: true, contratos: true };
// Contratos de lixo e limpeza na pergunta "Quanto custa por ano …?". A cidade pode trocar em config.contratos_nomes.
export const CONTRATOS_NOMES = {
  contrato_coleta: 'a coleta de lixo', contrato_destinacao: 'o transporte e o destino do lixo', contrato_seletiva: 'a coleta seletiva', contrato_limpeza_emergencial: 'a limpeza de ruas e praias',
};
