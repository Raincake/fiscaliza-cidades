// contagem.js — números da Ajuda contados a partir dos arquivos, nunca digitados à mão.
// No navegador: contarDados() conta dados.json, falhas e pedidos na hora.
// Os números que dependem de pastas (PDFs, planilhas) vêm de cidades/<cidade>/contagem.json,
// gerado por `node app/js/gerar-contagem.mjs <cidade>`.

export function contarDados(dados, falhas, pedidos) {
  const porSelo = { 4: 0, 3: 0, 2: 0, 1: 0, 0: 0 };
  let estimativas = 0;
  for (const f of dados) {
    if (f.forca === null || f.forca === undefined) estimativas++;
    else porSelo[f.forca]++;
  }
  return {
    dados: dados.length,
    porSelo,
    estimativas,
    falhas: falhas.length,
    pedidos: pedidos.filter((p) => /^P\d/.test(p.id)).length,
  };
}

export function contarEmpresas(empresas) {
  let n = empresas.length;
  for (const e of empresas) n += (e.membros || []).filter((m) => m.papel === 'consorciada').length;
  return n;
}
