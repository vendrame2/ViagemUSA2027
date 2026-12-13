// Modo "Agora": onde o grupo está no dia e os horários ajustados ao que já aconteceu.
// Função pura: recebe o dia, o resumo do dia do plano (dayStats), o andamento do aparelho
// ({ [stopUid]: { inicio?, fim?, pulada?, ajuste? } } — ou o formato antigo { [stopUid]: 'HH:MM' }),
// o horário atual em minutos desde 00:00 e statsDe(dia) → dayStats (para o dia sem as puladas e com
// as durações ajustadas; sem ele, puladas e ajustes não entram no cálculo).
// Previsto é sempre o dia do plano. Só chegada (inicio) e saída (fim) mudam a posição no dia; sem
// nenhuma, vale o relógio ("pelo horário") sobre as janelas do PLANO (um pulo ou um −15 não leva o grupo
// para outra parada; um +15 estende a janela da parada). Do alvo em diante, os horários são recalculados
// a partir do que aconteceu (nunca no passado), com os trechos do dia efetivo e o horário fixo.
import { toMin, aplicarFixo } from './calculos.js'
import { normalizarAndamento, diaEfetivo, durEfetiva } from './andamento.js'

export function progressoDoDia(day, st, marcas, agoraMin, statsDe = null) {
  const n = day.stops.length
  const todas = normalizarAndamento(marcas)
  const a = Object.fromEntries(day.stops.filter(s => todas[s.uid]).map(s => [s.uid, todas[s.uid]])) // só as do dia
  const usaEfetivo = Boolean(statsDe) && day.stops.some(s => a[s.uid]?.pulada || a[s.uid]?.ajuste)
  const marca = i => a[day.stops[i].uid] || {}
  const pulada = i => usaEfetivo && Boolean(marca(i).pulada)

  // horários-base: os do dia efetivo (sem puladas, com ajustes), nos índices originais
  const { dia: diaEf, idx } = usaEfetivo ? diaEfetivo(day, a) : { dia: day, idx: day.stops.map((_, i) => i) }
  const stE = usaEfetivo ? statsDe(diaEf) : st
  const base = new Array(n).fill(null)
  idx.forEach((i, e) => { base[i] = { ini: stE.inicios[e], fim: stE.fins[e], espera: stE.esperas[e], atraso: stE.atrasos[e], leg: stE.legs[e], dur: diaEf.stops[e].dur || 0 } })

  const real = h => (h ? toMin(h) : null)
  const paradas = day.stops.map((s, i) => {
    const b = base[i], m = marca(i)
    const feita = Boolean(m.fim)
    const p = { ini: b ? b.ini : null, fim: b ? b.fim : null, iniPrevisto: st.inicios[i], fimPrevisto: st.fins[i], feita, pulada: pulada(i),
      inicioReal: real(m.inicio), fimReal: real(m.fim), dur: b ? b.dur : (m.ajuste ? durEfetiva(s.dur, m.ajuste) : (s.dur || 0)), leg: b ? b.leg : null,
      // parada já começada ou feita: a espera/atraso planejados do horário fixo não valem mais
      espera: b && !feita && !m.inicio ? b.espera : 0, atraso: b && !feita && !m.inicio ? b.atraso : 0 }
    if (feita) { p.ini = p.inicioReal ?? p.ini; p.fim = p.fimReal }
    return p
  })
  const backMin = (stE.backLeg?.min || 0) + (stE.backLeg?.folga || 0) // deslocamento + folga do dia
  const volta = fim => (day.back && n && fim !== null ? fim + backMin : null)
  const resultado = (extra) => {
    const alvo = extra.alvo ?? null
    const desvioMin = alvo !== null && paradas[alvo].fim !== null ? paradas[alvo].fim - paradas[alvo].fimPrevisto : 0
    const faltamMin = extra.estado === 'agora' && alvo !== null ? Math.max(0, paradas[alvo].fim - agoraMin) : 0
    return { atual: null, proxima: null, estado: null, alvo: null, pelaHora: false, paradas, voltaAjustada: null,
      ...extra, desvioMin, atrasoMin: Math.max(0, desvioMin), adiantadoMin: Math.max(0, -desvioMin), faltamMin }
  }
  if (!n) return resultado({ voltaAjustada: null })

  const livre = i => !paradas[i].pulada && !paradas[i].feita
  const seguinte = (de) => { for (let i = de + 1; i < n; i++) if (livre(i)) return i; return null }

  const dur = i => paradas[i].dur
  const trecho = i => (base[i]?.leg ? base[i].leg.min + (base[i].leg.folga || 0) : 0) // deslocamento + folga do dia
  const comFixo = (p, i, chegada) => Object.assign(p, aplicarFixo(chegada, day.stops[i].fixo))

  // Onde o grupo está: com marcas, a última (pelo índice) decide; sem nenhuma, o relógio sobre o plano
  let k = -1
  for (let i = n - 1; i >= 0; i--) { const m = marca(i); if (!paradas[i].pulada && (m.inicio || m.fim)) { k = i; break } }
  const pelaHora = k < 0
  let estado, alvo = null
  if (pelaHora) {
    const primeiraLivreDesde = de => { for (let j = de; j < n; j++) if (livre(j)) return j; return null }
    estado = 'fim'
    for (let i = 0; i < n; i++) {
      const fimJanela = st.fins[i] + Math.max(0, marca(i).ajuste || 0)
      if (agoraMin < st.inicios[i]) { alvo = primeiraLivreDesde(i); break }
      if (agoraMin < fimJanela) { alvo = paradas[i].pulada ? primeiraLivreDesde(i + 1) : i; estado = paradas[i].pulada ? 'a-caminho' : 'agora'; break }
    }
    if (alvo !== null && estado === 'fim') estado = 'a-caminho'
    if (alvo === null) estado = 'fim'
  } else {
    alvo = paradas[k].feita ? seguinte(k) : k
    estado = alvo === null ? 'fim' : paradas[k].feita ? 'a-caminho' : 'agora'
  }
  if (alvo === null) {
    // dia terminado: a volta ao hotel sai da última saída real (ou do último horário previsto)
    let ultimo = null
    for (let i = n - 1; i >= 0 && ultimo === null; i--) if (!paradas[i].pulada) ultimo = paradas[i].fim
    return resultado({ estado, pelaHora, voltaAjustada: volta(ultimo) })
  }

  // Horários do alvo
  const p = paradas[alvo]
  if (estado === 'agora') {
    p.ini = pelaHora ? st.inicios[alvo] : p.inicioReal
    p.fim = Math.max(p.ini + dur(alvo), agoraMin)
  } else {
    const chegada = pelaHora ? base[alvo].ini - base[alvo].espera : paradas[k].fimReal + trecho(alvo)
    comFixo(p, alvo, Math.max(chegada, agoraMin))
    p.fim = p.ini + dur(alvo)
  }
  // e das seguintes, a partir dele
  let fim = p.fim
  for (let i = alvo + 1; i < n; i++) {
    if (!livre(i)) continue
    comFixo(paradas[i], i, fim + trecho(i))
    paradas[i].fim = paradas[i].ini + dur(i)
    fim = paradas[i].fim
  }
  const proxima = seguinte(alvo)
  return resultado({ atual: estado === 'agora' || !pelaHora ? alvo : null, proxima: estado === 'agora' || !pelaHora ? proxima : alvo,
    alvo, estado, pelaHora, voltaAjustada: volta(fim) })
}
