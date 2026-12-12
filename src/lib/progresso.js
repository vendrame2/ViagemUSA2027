// Modo "Agora": onde o grupo está no dia e os horários ajustados ao que já aconteceu.
// Função pura: recebe o dia, o resumo do dia do plano (dayStats), o andamento do aparelho
// ({ [stopUid]: { inicio?, fim?, pulada?, ajuste? } } — ou o formato antigo { [stopUid]: 'HH:MM' }),
// o horário atual em minutos desde 00:00 e statsDe(dia) → dayStats (para o dia sem as puladas e com
// as durações ajustadas; sem ele, puladas e ajustes não entram no cálculo).
// Previsto é sempre o dia do plano. Só chegada (inicio) e saída (fim) mudam a posição no dia; sem
// nenhuma, vale o relógio ("pelo horário"). O horário fixo de cada parada vale também no recálculo.
import { toMin, aplicarFixo } from './calculos.js'
import { normalizarAndamento, diaEfetivo } from './andamento.js'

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
      inicioReal: real(m.inicio), fimReal: real(m.fim), dur: b ? b.dur : (s.dur || 0),
      // parada já começada ou feita: a espera/atraso planejados do horário fixo não valem mais
      espera: b && !feita && !m.inicio ? b.espera : 0, atraso: b && !feita && !m.inicio ? b.atraso : 0 }
    if (feita) { p.ini = p.inicioReal ?? p.ini; p.fim = p.fimReal }
    return p
  })
  const backMin = stE.backLeg?.min || 0
  const volta = fim => (day.back && n ? fim + backMin : null)
  const ultimoFim = () => { for (let i = n - 1; i >= 0; i--) if (!paradas[i].pulada) return paradas[i].fim; return null }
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

  // Sem chegada nem saída marcadas: vale o relógio
  let k = -1
  for (let i = n - 1; i >= 0; i--) { const m = marca(i); if (!paradas[i].pulada && (m.inicio || m.fim)) { k = i; break } }
  if (k < 0) {
    const vivas = paradas.map((p, i) => i).filter(i => !paradas[i].pulada)
    const atual = vivas.find(i => paradas[i].ini <= agoraMin && agoraMin < paradas[i].fim) ?? null
    const proxima = atual !== null ? seguinte(atual) : (vivas.find(i => paradas[i].ini > agoraMin) ?? null)
    const alvo = atual ?? proxima
    return resultado({ atual, proxima, alvo, estado: alvo === null ? 'fim' : atual !== null ? 'agora' : 'a-caminho', pelaHora: true, voltaAjustada: volta(ultimoFim()) })
  }

  // Com marcas: a última (pelo índice) decide onde o grupo está
  const dur = i => paradas[i].dur
  const trecho = i => (base[i]?.leg ? base[i].leg.min + (base[i].leg.folga || 0) : 0) // deslocamento + folga do dia
  const comFixo = (p, i, chegada) => Object.assign(p, aplicarFixo(chegada, day.stops[i].fixo))
  const emK = paradas[k]
  let estado, alvo
  if (!emK.feita) {
    estado = 'agora'; alvo = k
    emK.ini = emK.inicioReal
    emK.fim = Math.max(emK.ini + dur(k), agoraMin)
  } else {
    alvo = seguinte(k)
    estado = alvo === null ? 'fim' : 'a-caminho'
    if (alvo !== null) {
      const p = paradas[alvo]
      comFixo(p, alvo, emK.fimReal + trecho(alvo))
      p.fim = Math.max(p.ini + dur(alvo), agoraMin)
    }
  }
  if (alvo === null) return resultado({ estado, voltaAjustada: null })
  let fim = paradas[alvo].fim
  for (let i = alvo + 1; i < n; i++) {
    if (!livre(i)) continue
    comFixo(paradas[i], i, fim + trecho(i))
    paradas[i].fim = paradas[i].ini + dur(i)
    fim = paradas[i].fim
  }
  return resultado({ atual: alvo, proxima: seguinte(alvo), alvo, estado, voltaAjustada: volta(fim) })
}
