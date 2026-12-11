// Modo "Agora": parada atual, próxima e horários ajustados ao que já foi feito.
// Função pura: recebe o dia, o resumo do dia (dayStats), as marcações de "Feito"
// ({ [stopUid]: 'HH:MM' }) e o horário atual em minutos desde 00:00.
// O horário fixo de cada parada vale também no recálculo depois de um "Feito" (espera/atraso).
import { toMin, aplicarFixo } from './calculos.js'

export function progressoDoDia(day, st, feitos, agoraMin) {
  const n = day.stops.length
  const feita = day.stops.map(s => Boolean(feitos[s.uid]))
  const paradas = day.stops.map((s, i) => ({
    ini: st.inicios[i], fim: st.fins[i], iniPrevisto: st.inicios[i], fimPrevisto: st.fins[i], feita: feita[i],
    // parada já feita: a espera/atraso planejados do horário fixo não valem mais
    espera: feita[i] ? 0 : st.esperas[i], atraso: feita[i] ? 0 : st.atrasos[i],
  }))
  const volta = fim => (day.back && n ? fim + st.backLeg.min : null)
  const vazio = { atual: null, proxima: null, atrasoMin: 0, paradas, voltaAjustada: n ? volta(st.fins[n - 1]) : null }
  if (!n) return vazio

  // Sem nenhuma marcação: vale o relógio
  if (!feita.some(Boolean)) {
    const atual = paradas.findIndex(p => p.iniPrevisto <= agoraMin && agoraMin < p.fimPrevisto)
    if (atual >= 0) return { ...vazio, atual, proxima: atual + 1 < n ? atual + 1 : null }
    const proxima = paradas.findIndex(p => p.iniPrevisto > agoraMin)
    return { ...vazio, proxima: proxima >= 0 ? proxima : null }
  }

  // Com marcações: atual = primeira não marcada
  const atual = feita.indexOf(false)
  if (atual < 0) return { ...vazio, voltaAjustada: null }

  let anteriorMarcada = -1
  for (let i = atual - 1; i >= 0; i--) if (feita[i]) { anteriorMarcada = i; break }
  const dur = i => day.stops[i].dur || 0
  const a = paradas[atual]
  // chegada recalculada a partir do "Feito" anterior, respeitando o horário fixo
  const comFixo = (p, i, chegada) => Object.assign(p, aplicarFixo(chegada, day.stops[i].fixo))
  const trecho = i => st.legs[i].min + (st.legs[i].folga || 0) // deslocamento + folga do dia
  if (anteriorMarcada >= 0) comFixo(a, atual, toMin(feitos[day.stops[anteriorMarcada].uid]) + trecho(atual))
  a.fim = Math.max(a.ini + dur(atual), agoraMin)
  const atrasoMin = Math.max(0, agoraMin - a.fimPrevisto)

  let fim = a.fim, proxima = null
  for (let i = atual + 1; i < n; i++) {
    if (feita[i]) continue
    if (proxima === null) proxima = i
    comFixo(paradas[i], i, fim + trecho(i))
    paradas[i].fim = paradas[i].ini + dur(i)
    fim = paradas[i].fim
  }
  return { atual, proxima, atrasoMin, paradas, voltaAjustada: volta(fim) }
}
