// "Perto daqui" do modo Agora: o plano B da parada para onde o grupo vai (se houver) e até 5 locais do
// catálogo mais perto de onde ele está (linha reta), sem os já no dia e sem os descartados na curadoria.
// Só informa: tocar abre a ficha; o plano não muda por aqui. Função pura (funciona sem internet).
import { hav } from './calculos.js'
import { classeDe } from './curadoria.js'
import { MOTIVOS } from './planoB.js'

export const PERTO_MAX = 5

export function pertoDaqui({ origem, day, paraIdx, items, byId, curadoria }) {
  const pb = paraIdx !== null && paraIdx !== undefined ? day.stops[paraIdx]?.planoB || {} : {}
  const planoB = MOTIVOS.filter(m => pb[m.k] && byId[pb[m.k]]).map(m => ({ motivo: m.k, id: pb[m.k] }))
  const fora = new Set([...day.stops.map(s => s.id).filter(Boolean), ...planoB.map(x => x.id)])
  const locais = items
    .filter(i => !fora.has(i.id) && classeDe(curadoria, i.id) !== 'descartado')
    .map(i => ({ id: i.id, km: hav(origem, i) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, PERTO_MAX)
  return { planoB, locais }
}
