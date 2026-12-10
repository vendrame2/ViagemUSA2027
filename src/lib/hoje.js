// Data e hora "de agora" no fuso de Nova York, com simulação para testes
// (?hoje=AAAA-MM-DD&hora=HH:MM), e o dia do plano que corresponde a ela.
const ANO_VIAGEM = '2027'
const FUSO = 'America/New_York'

export function lerSimulacao(search) {
  const q = new URLSearchParams(search || '')
  const data = q.get('hoje')
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return null
  const hora = q.get('hora')
  return { data, hora: hora && /^\d{2}:\d{2}$/.test(hora) ? hora : null }
}

export function agoraNY(sim, now = new Date()) {
  if (sim) {
    const [h, m] = (sim.hora || '12:00').split(':').map(Number)
    return { data: sim.data, minutos: h * 60 + m }
  }
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(now).map(p => [p.type, p.value]),
  )
  const hora = Number(partes.hour) % 24 // alguns motores devolvem "24" à meia-noite
  return { data: `${partes.year}-${partes.month}-${partes.day}`, minutos: hora * 60 + Number(partes.minute) }
}

// Índice do dia do plano cuja data (prefixo "DD/MM" de day.date) é dataISO; -1 se nenhum
export function indiceDoDia(days, dataISO) {
  const [ano, mes, dia] = (dataISO || '').split('-')
  if (ano !== ANO_VIAGEM) return -1
  return days.findIndex(d => typeof d?.date === 'string' && d.date.slice(0, 5) === `${dia}/${mes}`)
}
