// indicadores.js — nome curto, apoio e sentido de cada indicador, e o que é dado antigo. Vale para qualquer cidade: aqui não há número de cidade.
// NOMES[id] = [nome, apoio, sentido]
//   nome e apoio: sem ano, porque servem a uma linha de vários anos (a trava em conferir.mjs reprova ano aqui).
//   sentido: definido à mão. 1 = subir é bom; -1 = subir é ruim; 0 = nem um nem outro. Na dúvida, 0.
//   Gasto, receita e salário em reais são 0: subir pode ser só a inflação. Crime registrado é 0: pode ser mais registro. Vítima é -1.
export const NOMES = {
  ass_familias_cadunico: ['Famílias no Cadastro Único', 'famílias inscritas', 0],
  ass_pessoas_cadunico: ['Pessoas no Cadastro Único', 'pessoas inscritas', 0],
  ass_familias_pobreza: ['Famílias em situação de pobreza', 'dentro do Cadastro Único', 0],
  ass_familias_bolsa: ['Famílias com Bolsa Família', 'que receberam no mês', 0],
  ass_valor_bolsa: ['Valor pago pelo Bolsa Família', 'por mês, dinheiro federal', 0],
  ass_mulheres_responsaveis: ['Mulheres responsáveis no Bolsa Família', 'em cada 100 famílias', 0],
  ass_primeira_infancia: ['Crianças com Benefício Primeira Infância', 'de até 6 anos', 0],
  ass_bpc: ['Pessoas que recebem o BPC', 'idosos e pessoas com deficiência', 0],
  ass_cadastro_atualizado: ['Famílias com cadastro em dia', 'em cada 100 inscritas', 1],
  ass_cras: ['CRAS em funcionamento', 'porta de entrada da assistência social', 0],
  ass_creas: ['CREAS em funcionamento', 'atendimento a direitos violados', 0],
  ass_despesa_paga: ['Gasto pago com assistência social', 'do orçamento do próprio ano', 0],

  cli_desmatamento_recente: ['Vegetação nativa retirada, soma', 'desde agosto do ano do mapa inicial, até julho de cada ano', 0],
  cli_desmatamento_ano: ['Vegetação nativa retirada no ano', 'de agosto do ano anterior a julho', -1],
  cli_focos: ['Focos de calor', 'vistos pelo satélite de referência', 0],
  cli_desastres_ano: ['Desastres registrados', 'na base federal', 0],
  cli_chuva_ano: ['Chuva no ano', 'em uma estação da cidade', 0],
  cli_praias_boas: ['Praias com nota ótima ou boa', 'em cada 100 pontos medidos', 1],
  cli_praias_ruins: ['Praias com nota ruim ou péssima', 'em cada 100 pontos medidos', -1],
  cli_despesa_paga: ['Gasto pago com gestão ambiental', 'do orçamento do próprio ano', 0],
  cli_despesa_preservacao: ['Gasto com preservação e conservação', 'parte da gestão ambiental', 0],

  ctr_compras: ['Compras publicadas no portal nacional', 'com e sem licitação', 0],
  ctr_diretas: ['Compras sem licitação publicadas', 'dispensa e inexigibilidade, no portal nacional', 0],
  ctr_pregoes: ['Pregões publicados', 'no portal nacional', 0],
  ctr_contratos: ['Contratos publicados', 'no portal nacional', 0],
  ctr_contratado: ['Valor dos contratos publicados', 'contratado, não pago', 0],
  ctr_contratos_tarde: ['Contratos publicados com atraso', 'mais de 60 dias depois da assinatura', -1],
  ctr_pago_licitado: ['Pago por compras com licitação', 'do orçamento do próprio ano', 0],
  ctr_pago_direto: ['Pago por compras sem licitação', 'dispensa e inexigibilidade', 0],
  ctr_pago_direto_pct: ['Pago sem licitação', 'em cada R$ 100 de compras', 0],
  ctr_um_so_pct: ['Licitações com um só participante', 'em cada 100 com participante informado', 0],

  dem_populacao_estimada: ['População estimada', 'pelo IBGE, em 1º de julho', 0],
  dem_populacao_censo: ['População contada no Censo', 'moradores', 0],
  dem_idosos: ['Moradores com 60 anos ou mais', 'contados no Censo', 0],
  dem_idosos_pct: ['Parte com 60 anos ou mais', 'em cada 100 moradores', 0],
  dem_criancas: ['Moradores de até 14 anos', 'contados no Censo', 0],
  dem_criancas_pct: ['Parte com até 14 anos', 'em cada 100 moradores', 0],
  dem_casas_temporada: ['Casas de temporada', 'de uso ocasional, sem morador fixo', 0],
  dem_casas_temporada_pct: ['Parte das casas que é de temporada', 'em cada 100 casas', 0],
  dem_casas_vagas: ['Casas vagas', 'sem morador e sem uso de temporada', 0],
  dem_moradores_por_casa: ['Moradores por casa', 'média das casas ocupadas', 0],
  dem_nascimentos: ['Bebês nascidos', 'filhos de moradoras', 0],
  dem_obitos: ['Mortes de moradores', 'por todas as causas', 0],
  dem_pretos_pardos_pct: ['Moradores pretos e pardos', 'em cada 100, pela autodeclaração', 0],

  edu_alfabetizados_2ano: ['Alunos alfabetizados no 2º ano', 'em cada 100 que fizeram a prova, rede municipal', 1],
  edu_alfabetizados_meta: ['Meta de alfabetização no 2º ano', 'definida pelo governo federal', 0],
  edu_ideb_iniciais: ['IDEB do 1º ao 5º ano', 'rede municipal, de 0 a 10', 1],
  edu_ideb_finais: ['IDEB do 6º ao 9º ano', 'rede municipal, de 0 a 10', 1],
  edu_ideb_medio: ['IDEB do ensino médio', 'rede estadual, de 0 a 10', 1],
  edu_matriculas_municipal: ['Matrículas na rede municipal', 'da creche à educação de adultos', 0],
  edu_creche_municipal: ['Matrículas em creche municipal', 'na rede da prefeitura', 0],
  edu_creche_todas: ['Matrículas em creche', 'somando todas as redes', 0],
  edu_integral_pct: ['Tempo integral no fundamental', 'em cada 100 matrículas da rede municipal', 0],
  edu_atraso_municipal: ['Alunos com atraso escolar', 'dois anos ou mais, em cada 100 do fundamental municipal', -1],
  edu_abandono_municipal: ['Abandono no ensino fundamental', 'em cada 100 alunos da rede municipal', -1],
  edu_abandono_medio: ['Abandono no ensino médio', 'em cada 100 alunos da rede estadual', -1],
  edu_despesa_paga: ['Gasto pago com educação', 'do orçamento do próprio ano', 0],

  emp_carteira: ['Empregos com carteira', 'ativos no fim do mês', 1],
  emp_saldo_mes: ['Saldo de empregos no mês', 'contratações menos desligamentos', 0],
  emp_admissoes: ['Contratações no mês', 'com carteira assinada', 0],
  emp_desligamentos: ['Desligamentos no mês', 'de empregos com carteira', 0],
  emp_saldo_ano: ['Saldo de empregos no ano', 'contratações menos desligamentos', 0],
  emp_vai_e_vem: ['Variação do emprego dentro do ano', 'do mês com menos ao mês com mais', 0],
  emp_vinculos_formais: ['Vínculos formais', 'com servidores e domésticos registrados', 0],
  emp_salario_medio: ['Salário médio', 'de quem é empregado na cidade, por mês', 0],
  emp_salario_minimos: ['Salário médio em salários mínimos', 'de quem é empregado na cidade', 0],
  emp_pib: ['PIB da cidade', 'tudo o que foi produzido no ano', 0],

  gen_chefia: ['Casas com mulher responsável', 'em cada 100 casas', 0],
  gen_eleitoras: ['Mulheres no eleitorado', 'em cada 100 pessoas aptas a votar', 0],
  gen_candidatas: ['Mulheres candidatas a vereadora', 'em cada 100 candidaturas', 0],
  gen_vereadoras: ['Vereadoras eleitas', 'na eleição municipal', 0],
  gen_violencia: ['Notificações de violência', 'contra mulheres e meninas', 0],
  gen_violencia_em_casa: ['Violência dentro de casa', 'em cada 100 notificações', 0],

  mob_frota: ['Veículos registrados', 'em dezembro, todos os tipos', 0],
  mob_motos: ['Motos registradas', 'em dezembro', 0],
  mob_mortes_moradores: ['Moradores mortos no trânsito', 'em qualquer lugar', -1],
  mob_mortes_local: ['Mortes por acidentes na cidade', 'moradores ou não, em até 30 dias', -1],
  mob_despesa_transporte: ['Gasto pago com transporte', 'do orçamento do próprio ano', 0],

  orc_receita: ['Entrou nos cofres', 'impostos, transferências, empréstimos e venda de bens', 0],
  orc_despesa_empenhada: ['Despesa contratada', 'o que a prefeitura se comprometeu a gastar', 0],
  orc_despesa_paga: ['Despesa paga', 'do orçamento do próprio ano', 0],
  orc_saldo: ['Diferença entre receita e despesa', 'o que entrou menos o que foi contratado', 0],
  orc_emprestimos: ['Empréstimos recebidos', 'operações de crédito', 0],
  orc_venda_bens: ['Venda de bens e títulos', 'da prefeitura', 0],
  orc_iptu: ['IPTU arrecadado', 'no ano', 0],
  orc_transferencias_pct: ['Dinheiro do estado e da União', 'em cada R$ 100 de receita, sem o Fundeb', 0],
  orc_investimento_pago: ['Investimentos pagos', 'do orçamento do próprio ano', 0],
  orc_investimento_empenhado: ['Investimentos contratados', 'obras, equipamentos e outros gastos', 0],
  orc_obras_pago: ['Obras pagas', 'do orçamento do próprio ano', 0],
  orc_investimento_anteriores: ['Investimentos de anos anteriores', 'pagos no ano (restos a pagar)', 0],
  orc_pessoal_pct: ['Gasto com pessoal', 'em cada R$ 100 de receita corrente; o limite é 54', 0],
  orc_divida_pct: ['Dívida líquida', 'em cada R$ 100 de receita corrente; o limite é 120', 0],
  orc_educacao_pct: ['Impostos aplicados em educação', 'em cada R$ 100; o mínimo é 25', 0],
  orc_saude_pct: ['Impostos aplicados em saúde', 'em cada R$ 100; o mínimo é 15', 0],

  reg_consorcio_pago: ['Pago a consórcios públicos', 'do orçamento do próprio ano', 0],
  reg_rateio_pago: ['Cota paga a consórcios', 'rateio do próprio ano', 0],
  reg_rateio_anteriores: ['Cota de anos anteriores', 'paga no ano', 0],
  reg_convenios_estado: ['Convênios com o estado', 'dinheiro recebido no ano', 0],
  reg_convenios_uniao: ['Convênios com a União', 'dinheiro recebido no ano', 0],
  reg_consorcio_areas: ['Áreas com consórcio público', 'segundo a prefeitura', 0],

  san_agua_atendimento: ['População com rede de água', 'em cada 100 moradores', 1],
  san_esgoto_atendimento: ['População com rede de esgoto', 'em cada 100 moradores', 1],
  san_esgoto_tratado: ['Esgoto tratado', 'em cada 100 litros coletados', 1],
  san_esgoto_tratado_casas: ['Casas com esgoto coletado e tratado', 'em cada 100', 1],
  san_perdas_agua: ['Água perdida na distribuição', 'em cada 100 litros', -1],
  san_paralisacoes: ['Paralisações da água', 'de 6 horas ou mais', -1],
  san_intermitencia: ['Imóveis atingidos por paralisação', 'em cada 100, na média', -1],

  sau_despesa_paga: ['Gasto pago com saúde', 'do orçamento do próprio ano', 0],
  sau_parte_despesa: ['Parte do gasto que vai para a saúde', 'em cada R$ 100 pagos', 0],
  sau_despesa_hab: ['Gasto com saúde por morador', 'pago pela prefeitura no ano', 0],
  sau_hospitalar_paga: ['Gasto com hospitais e especialidades', 'inclui pronto atendimento', 0],
  sau_repasses_sus: ['Recebido da União e do estado', 'para a saúde, no ano', 0],
  sau_ubs: ['Postos e unidades básicas', 'da prefeitura', 0],
  sau_leitos_sus: ['Leitos do SUS', 'para internação, nos hospitais da cidade', 0],
  sau_leitos_nao_sus: ['Leitos fora do SUS', 'para internação, nos hospitais da cidade', 0],
  sau_leitos_uti_sus: ['Leitos de UTI do SUS', 'com cuidados intermediários', 0],
  sau_equipes: ['Equipes de Saúde da Família', 'contadas pelo Ministério da Saúde', 0],
  sau_cobertura: ['Cobertura da atenção primária', 'capacidade das equipes, em cada 100 moradores', 1],
  sau_nascidos: ['Bebês nascidos', 'filhos de moradoras', 0],
  sau_prenatal: ['Pré-natal com 7 ou mais consultas', 'em cada 100 nascidos', 1],
  sau_internacoes: ['Internações pelo SUS', 'de moradores, em qualquer hospital', 0],
  sau_internacoes_fora: ['Internações em outra cidade', 'em cada 100 de moradores pelo SUS', 0],

  seg_homicidio_vitimas: ['Vítimas de homicídio', 'com intenção de matar, na cidade', -1],
  seg_homicidio_ate_mes: ['Vítimas de homicídio no ano, até o mês', 'de janeiro até o mês mais novo', -1],
  seg_roubos: ['Roubos registrados', 'sem contar os de veículo', 0],
  seg_roubos_ate_mes: ['Roubos no ano, até o mês', 'de janeiro até o mês mais novo', 0],
  seg_furtos: ['Furtos registrados', 'sem contar os de veículo', 0],
  seg_furtos_mes: ['Furtos no mês', 'sem contar os de veículo', 0],
  seg_veiculos: ['Veículos furtados ou roubados', 'ocorrências registradas', 0],
  seg_lesao_dolosa: ['Agressões registradas', 'lesão corporal com intenção', 0],
  seg_transito_morte: ['Mortes no trânsito registradas', 'ocorrências de homicídio sem intenção', -1],
  seg_estupro: ['Registros de estupro', 'com os de vulnerável', 0],
  seg_prisoes: ['Prisões feitas', 'pelas polícias, na cidade', 0],
  seg_trafico: ['Ocorrências de tráfico', 'registradas na cidade', 0],
  seg_mortes_agressao: ['Moradores mortos por agressão', 'em qualquer lugar', -1],
  seg_despesa_paga: ['Gasto pago com segurança', 'do orçamento do próprio ano', 0],
  seg_despesa_demais: ['Gasto com segurança sem detalhe', 'registrado só como "Demais Subfunções"', 0],
};

// Dado antigo: período de 3 anos atrás ou mais. Cada grupo diz se existe edição mais nova. `lei: true` não é dado parado.
const CENSO = 'O Censo é feito a cada dez anos e não há edição mais nova.';
const MUNIC = 'O IBGE repete essas perguntas às prefeituras só em alguns anos. As pesquisas de 2024 e de 2025 não trazem esta parte.';
export const ANTIGOS = {
  clima: [{ titulo: 'Mapa da vegetação nativa', ids: ['cli_mata_nativa'], texto: 'Não achamos edição mais nova do inventário do estado com dados por cidade.' }],
  demografia: [
    { titulo: 'Idade, cor ou raça e população contada', ids: ['dem_populacao_censo', 'dem_crescimento_2010_2022', 'dem_idosos', 'dem_idosos_pct', 'dem_criancas', 'dem_criancas_pct', 'dem_idade_mediana', 'dem_pretos_pardos_pct'], texto: `${CENSO} Só a população total tem estimativa todo ano.` },
    { titulo: 'Casas: de temporada, vagas e com morador', ids: ['dem_casas_temporada', 'dem_casas_temporada_pct', 'dem_casas_vagas', 'dem_casas_com_morador', 'dem_moradores_por_casa'], texto: CENSO }],
  educacao: [{ titulo: 'Creche e adultos que sabem ler', ids: ['edu_creche_frequencia', 'edu_adultos_alfabetizados'], texto: `${CENSO} O Censo Escolar sai todo ano, mas conta matrículas, não a parte das crianças atendidas.` }],
  emprego: [
    { titulo: 'Renda, ocupação e tipo de trabalho', ids: ['emp_renda_mediana', 'emp_ocupacao', 'emp_com_carteira_censo', 'emp_conta_propria', 'emp_setor_publico'], texto: `${CENSO} A pesquisa de emprego mais nova do IBGE não traz número por cidade, a não ser nas capitais.` },
    { titulo: 'PIB da cidade', ids: ['emp_pib'], texto: 'É o ano mais novo que o IBGE publicou por cidade. O resultado costuma sair dois anos depois.' }],
  genero: [
    { titulo: 'Renda, trabalho, estudo e casas chefiadas por mulheres', ids: ['gen_chefia', 'gen_sem_conjuge_filhos', 'gen_renda_mulheres', 'gen_razao_renda', 'gen_razao_renda_superior', 'gen_ocupacao_mulheres', 'gen_ocupacao_homens', 'gen_superior_mulheres', 'gen_superior_homens'], texto: `${CENSO} Para emprego formal, a RAIS é anual e separa homens e mulheres; ainda não a usamos.` },
    { titulo: 'Serviços e estruturas para mulheres', ids: ['gen_estruturas', 'gen_servicos'], texto: MUNIC }],
  mobilidade: [
    { titulo: 'Como as pessoas vão ao trabalho', ids: ['mob_trabalho_bicicleta', 'mob_trabalho_carro', 'mob_trabalho_onibus', 'mob_trabalho_moto', 'mob_trabalho_a_pe', 'mob_tempo_meia_hora'], texto: CENSO },
    { titulo: 'Calçada, rampa, ponto e via para bicicleta', ids: ['mob_calcada', 'mob_rampa', 'mob_ponto_onibus', 'mob_via_bicicleta'], texto: `${CENSO} Obras feitas depois não aparecem.` }],
  regional: [
    { titulo: 'Viagens para saúde e estudo', ids: ['reg_saude_alta_regiao', 'reg_ensino_regiao'], texto: 'É a edição mais nova da pesquisa do IBGE sobre a influência das cidades.' },
    { ids: ['reg_conselho_prefeituras'], lei: true }],
  saneamento: [{ titulo: 'Água e esgoto em cada casa', ids: ['san_esgoto_casas', 'san_agua_casas'], texto: `${CENSO} O dado anual do governo federal é declarado pela cidade e conta de outro jeito.` }],
  seguranca: [{ titulo: 'Tamanho da guarda municipal', ids: ['seg_guarda_efetivo'], texto: MUNIC }],
};

export const ANOS_ANTIGO = 3;
/** Grupos de dado antigo de um tema, só com as fichas que a cidade tem. `hoje`: ano atual. */
export function antigos(tema, fichas, hoje = new Date().getFullYear()) {
  const velha = (f) => f.valor !== null && /^\d{4}/.test(String(f.periodo || '')) && Number(String(f.periodo).slice(0, 4)) <= hoje - ANOS_ANTIGO;
  const grupos = ANTIGOS[tema] || [], vistos = new Set(grupos.flatMap((g) => g.ids));
  const out = grupos.filter((g) => !g.lei).map((g) => ({ ...g, fichas: fichas.filter((f) => g.ids.includes(f.id) && velha(f)) })).filter((g) => g.fichas.length);
  // Ficha velha fora dos grupos (tema novo, escrito à mão): aparece com o próprio nome e sem prometer que não há edição mais nova.
  for (const f of fichas) if (velha(f) && !vistos.has(f.id)) out.push({ titulo: NOMES[f.id]?.[0] || f.afirmacao, texto: 'Ainda não conferimos se há edição mais nova.', fichas: [f] });
  return out.map((g) => ({ tipo: 'antigo', titulo: g.titulo, texto: `Último dado: ${[...new Set(g.fichas.map((f) => String(f.periodo).slice(0, 4)))].sort().join(' e ')}. ${g.texto}`, fichas: g.fichas.map((f) => f.id) }));
}

// Os quatro motivos de "O que falta", do que mais precisa de resposta ao que é só cuidado na leitura.
export const MOTIVOS = [
  ['sem-resposta', 'Sem resposta oficial', 'Procuramos, e a fonte não traz o dado.', '--n1'],
  ['antigo', 'Dado antigo', 'É o mais novo que achamos, mas já tem alguns anos.', '--n2'],
  ['nao-pesquisado', 'Ainda não pesquisamos', 'Pode estar publicado. Falta procurar.', '--n3'],
  ['cuidado', 'Cuidado ao ler', 'O dado existe, mas tem um limite.', '--texto-2'],
];
