// medicao.js — Google Analytics 4 só nas páginas públicas (GitHub Pages ou servidor no ar).
// Nunca roda em servidor local (localhost, 127.0.0.1, *.local, arquivo aberto do disco) nem em testes.
// Sem cookies: Consent Mode com analytics_storage negado (o GA manda só sinais anônimos, sem _ga).
// IDs em cidades/<cidade>/config.json → "analytics": { "ga_projeto": "G-…", "ga_proprio": "G-…" }.
//   ga_projeto: o GA do Fiscaliza Cidades, para acompanhar o alcance e divulgar o impacto do projeto.
//   ga_proprio: opcional, para quem publicar a própria cópia e quiser medir também. Os dois podem rodar juntos.
const LOCAL = /^(localhost|127\.0\.0\.1|\[?::1\]?|0\.0\.0\.0)$|\.local$|\.localhost$|\.test$/;

export function medicaoPermitida() {
  if (location.protocol === 'file:') return false;
  if (LOCAL.test(location.hostname)) return false;
  if (navigator.webdriver) return false; // navegador automatizado (testes de agente): GA bloqueado
  return true;
}

export function iniciarMedicao(config) {
  const a = config?.analytics || {};
  const ids = [a.ga_projeto, a.ga_proprio].filter((id) => typeof id === 'string' && /^G-[A-Z0-9]+$/.test(id));
  if (!ids.length || !medicaoPermitida()) return false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  window.gtag('js', new Date());
  // Parâmetros do projeto: qual cidade e qual IA catalogou os dados (para contar, no futuro, resultados por IA).
  // No GA, registre "cidade_projeto", "ia_usada" e "ia_plano" como dimensões personalizadas.
  const extras = { cidade_projeto: config.cidade, ia_usada: config.ia?.nome || 'não informada', ia_plano: config.ia?.plano || 'não informado' };
  for (const id of ids) window.gtag('config', id, { anonymize_ip: true, ...extras });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids[0])}`;
  document.head.append(s);
  return true;
}
