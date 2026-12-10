// Adaptador "local": guarda o plano no localStorage do navegador.
// A chave é a mesma do planejador HTML antigo, para manter o formato.
export const STORE_KEY = 'nyc2027-plan-v1'

export const localAdapter = {
  name: 'local',
  load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) } catch { return null }
  },
  save(plan) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(plan)) } catch (e) { console.warn('Não consegui salvar o plano no navegador.', e) }
  },
}
