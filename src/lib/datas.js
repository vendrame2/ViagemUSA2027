// Datas dos dias. O plano guarda o rótulo "DD/MM ddd" (ex.: "16/05 dom"), com o ano da viagem implícito;
// aqui convertemos para/de AAAA-MM-DD (o formato do <input type="date">).
const ANO = 2027
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

// AAAA-MM-DD de uma data que existe (2027-02-30 não passa)
export function dataISOValida(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(s + 'T00:00:00Z')
  return !isNaN(d) && d.toISOString().slice(0, 10) === s
}

export function dataISODoDia(rotulo) {
  const m = /^(\d{2})\/(\d{2})/.exec(rotulo || '')
  return m ? `${ANO}-${m[2]}-${m[1]}` : ''
}

export function rotuloData(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '')
  if (!m) return ''
  const semana = SEMANA[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()]
  return `${m[3]}/${m[2]} ${semana}`
}

// Rótulo do dia seguinte à última data do plano; null se nenhum dia tem data
export function proximaData(days) {
  const isos = days.map(d => dataISODoDia(d.date)).filter(Boolean).sort()
  if (!isos.length) return null
  const [a, m, d] = isos[isos.length - 1].split('-').map(Number)
  const seguinte = new Date(Date.UTC(a, m - 1, d + 1))
  return rotuloData(seguinte.toISOString().slice(0, 10))
}

// Os dias em ordem de data (lista nova, mesmos objetos). Mesma data (cenários) mantém a ordem entre eles;
// dia sem data ("Dia 2", vazio) fica na posição em que está.
export function diasEmOrdem(days) {
  const comData = days.filter(d => dataISODoDia(d.date))
    .sort((a, b) => dataISODoDia(a.date).localeCompare(dataISODoDia(b.date)))
  return days.map(d => (dataISODoDia(d.date) ? comData.shift() : d))
}
