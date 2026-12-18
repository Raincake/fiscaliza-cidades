// validade.js: item ligado a um evento sai sozinho depois dele. No JSON da cidade: "mostrar_ate": "AAAA-MM-DD" (o dia ainda vale).
// "mostrar_de" é o contrário: o item só aparece a partir daquele dia. Com os dois, um vídeo-resumo dá lugar a outro sozinho.
// Serve para fatos, falhas, pedidos, empresas e vídeos, em qualquer cidade. Vale também no site publicado, sem publicar de novo.

/** Dia de hoje em Brasília, AAAA-MM-DD. */
export const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const vigentes = (lista, dia = hoje()) => (lista || []).filter((x) => (!x.mostrar_ate || x.mostrar_ate >= dia) && (!x.mostrar_de || x.mostrar_de <= dia));
