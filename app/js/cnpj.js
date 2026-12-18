// cnpj.js: contas e textos de CNPJ, usados pela tela Empresas, pelo programa de consulta e pelas travas.
// Desde julho de 2026 um CNPJ novo pode ter letras nas 12 primeiras posições. A conta dos dígitos vale para os dois formatos.

export const limpar = (c) => String(c ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
const digito = (s) => { let p = 2, t = 0; for (let i = s.length - 1; i >= 0; i--) { t += (s.charCodeAt(i) - 48) * p; p = p === 9 ? 2 : p + 1; } const r = t % 11; return r < 2 ? 0 : 11 - r; };
/** Os 12 primeiros caracteres com os dois dígitos calculados. */
export const completar = (base) => { const a = base + digito(base); return a + digito(a); };
export function valido(c) { const n = limpar(c); return /^[0-9A-Z]{12}\d\d$/.test(n) && !/^(.)\1+$/.test(n) && completar(n.slice(0, 12)) === n; }
export const formatar = (c) => limpar(c).replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5');

/** Situação que não é "ativa" só aparece com este nome até uma pessoa conferir no site da Receita. */
export const EM_VERIFICACAO = 'Em verificação';
/** Filial que a própria empresa encerrou. Não é problema: a empresa continua. */
export const FECHADA = 'Fechada';
/** Os 8 primeiros caracteres são da empresa inteira: matriz e filiais. */
export const raizDe = (c) => limpar(c).slice(0, 8);
/** Página oficial da Receita. Tem captcha: quem abre é uma pessoa. */
export const consultaOficial = (c) => `https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp?cnpj=${limpar(c)}`;

const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o']);
/** "AVENIDA ANA COSTA" → "Avenida Ana Costa". Só muda maiúsculas e minúsculas; o cadastro não tem acentos. */
export const titulo = (t) => String(t ?? '').trim().replace(/\s+/g, ' ').toLowerCase().split(' ').map((p, i) => (i && MINUSCULAS.has(p) ? p : /^[ivx]+$/.test(p) ? p.toUpperCase() : p.replace(/^([^a-zà-ú0-9]*)([a-zà-ú])/, (_, x, l) => x + l.toUpperCase()).replace(/([-/.])([a-zà-ú])/g, (_, s, l) => s + l.toUpperCase()))).join(' ');

const numero = (n) => (!n || /^s\/?n\.?$/i.test(n.trim()) ? 's/n' : n.trim());
const cidadeUF = (e) => `${titulo(e.municipio)}-${e.uf}`;
/** Endereço como está no cadastro. Sem rua guardada (empresa de uma pessoa só), devolve a cidade. */
export function endereco(e) {
  if (!e) return '';
  if (!e.logradouro) return cidadeUF(e);
  return [titulo(e.logradouro), numero(e.numero), titulo(e.complemento), titulo(e.bairro), cidadeUF(e), e.cep ? `CEP ${e.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2')}` : ''].filter(Boolean).join(', ');
}
/** Busca no Google Maps. Sala e andar ficam de fora, porque atrapalham a busca. Sem rua, não há link. */
export function mapa(e) {
  if (!e?.logradouro) return null;
  const n = numero(e.numero), q = [titulo(e.logradouro), n === 's/n' ? '' : n, titulo(e.bairro), cidadeUF(e), e.cep, 'Brasil'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Filiais da empresa com situação ruim, confirmada ou em verificação. A empresa responde por elas. */
export const filiaisRuins = (cadastro, cnpj) => Object.entries(cadastro?.cnpjs || {}).filter(([n, x]) => x.tipo === 'filial' && n !== limpar(cnpj) && raizDe(n) === raizDe(cnpj) && !['Ativa', FECHADA].includes(x.situacao));
/** Todos os CNPJs de empresa citados em empresas.json: a contratada, as do consórcio e as sócias. */
export const cnpjsDe = (empresas) => [...new Set((empresas || []).flatMap((e) => [e.cnpj, ...[...(e.membros || []), ...(e.consorciadas || [])].map((m) => m.cnpj)]).map(limpar).filter(Boolean))];
