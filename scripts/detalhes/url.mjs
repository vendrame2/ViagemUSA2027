// URL de fonte comparável (usada pela validação e pela mesclagem): sem fragmento, sem barra final, sem
// parâmetros de rastreio (utm_*, fbclid, gclid), host em minúsculas e sem www. (a mesma página não é conflito)
const RASTREIO = /^(utm_.*|fbclid|gclid)$/i
export function normalizarUrl(url) {
  try {
    const u = new URL(url)
    u.hash = ''
    for (const k of [...u.searchParams.keys()]) if (RASTREIO.test(k)) u.searchParams.delete(k)
    return (u.protocol + '//' + u.host.toLowerCase().replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search) // www. ou não: a mesma página
  } catch { return String(url || '').trim().replace(/\/+$/, '') }
}
