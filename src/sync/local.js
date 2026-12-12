// Adaptador "local": guarda o plano no localStorage do navegador.
// A chave é a mesma do planejador HTML antigo, para manter o formato.
import { gravarComEspaco } from '../lib/espaco.js'

export const STORE_KEY = 'nyc2027-plan-v1'

export const localAdapter = {
  name: 'local',
  load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) } catch { return null }
  },
  // sem espaço, libera caches e cópias antigas (ver espaco.js); { ok, liberou } para o app avisar
  save(plan) {
    try { return gravarComEspaco(localStorage, STORE_KEY, JSON.stringify(plan)) } catch { return { ok: false, liberou: false } }
  },
}
