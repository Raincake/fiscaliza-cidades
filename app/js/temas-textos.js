// temas-textos.js — como cada indicador entra na pergunta do topo. Vale para qualquer cidade: aqui não há número.
// Tema sem entrada aqui também funciona: a pergunta usa a frase de cada ficha.
//   antes + itens[id] + " em " + período + "?"     resposta[id]: frase de quem lê só o número (leitor de tela e comparação)
export const TEXTOS = {
  orcamento: {
    antes: 'Quanto ', acao: 'Ver para onde foi ↓', areas: true,
    itens: { orc_receita: 'entrou nos cofres da prefeitura', orc_despesa_paga: 'a prefeitura pagou das contas do próprio ano', orc_iptu: 'entrou de IPTU', orc_investimento_pago: 'foi pago em investimentos do próprio ano', orc_obras_pago: 'foi pago em obras do próprio ano' },
  },
  saneamento: {
    antes: 'Quantas casas tinham ', acao: 'Ver os outros números ↓',
    itens: { san_esgoto_casas: 'esgoto ligado à rede', san_agua_casas: 'água da rede geral' },
  },
  assistencia: {
    antes: 'Quantas famílias ', acao: 'Ver mês a mês ↓',
    itens: { ass_familias_cadunico: 'estavam no Cadastro Único', ass_familias_bolsa: 'recebiam o Bolsa Família', ass_familias_pobreza: 'do cadastro estavam na pobreza' },
  },
};
// Contratos de lixo e limpeza na pergunta "Quanto custa por ano …?". A cidade pode trocar em config.contratos_nomes.
export const CONTRATOS_NOMES = {
  contrato_coleta: 'a coleta de lixo', contrato_destinacao: 'o transporte e o destino do lixo', contrato_seletiva: 'a coleta seletiva', contrato_limpeza_emergencial: 'a limpeza de ruas e praias',
};
