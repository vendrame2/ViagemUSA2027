// Indicadores de um dia (painel "Indicadores"): tempos por categoria, contagens e o que os
// detalhes turísticos dizem dos locais. Função pura; sem detalhes, os campos que dependem deles
// ficam null ("indisponível" na tela). Cores: paleta categórica validada, em ordem fixa.
import { ehAtividade } from './atividades.js'

export const CATEGORIAS_TEMPO = [
  { k: 'visitas', rotulo: 'Visitas', cor: '#257de0' },
  { k: 'deslocamento', rotulo: 'Deslocamento', cor: '#f47230' },
  { k: 'refeicoes', rotulo: 'Refeições', cor: '#00b894' },
  { k: 'descanso', rotulo: 'Descanso', cor: '#f2a600' },
  { k: 'livre', rotulo: 'Livre', cor: '#ee7fac' },
  { k: 'outras', rotulo: 'Outras atividades', cor: '#008a17' },
  { k: 'margem', rotulo: 'Margem', cor: '#6a4ce2' },
]
const CATEGORIA_DA_ATIVIDADE = { cafe: 'refeicoes', almoco: 'refeicoes', jantar: 'refeicoes', lanche: 'refeicoes', descanso: 'descanso', hotel: 'descanso', livre: 'livre' }

// Percentuais inteiros que somam 100 (maiores restos)
function porcentagens(valores) {
  const total = valores.reduce((a, b) => a + b, 0)
  if (!total) return valores.map(() => 0)
  const brutos = valores.map(v => (v * 100) / total)
  const pcts = brutos.map(Math.floor)
  let falta = 100 - pcts.reduce((a, b) => a + b, 0)
  brutos.map((b, i) => [b - Math.floor(b), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (falta > 0) { pcts[i]++; falta-- } })
  return pcts
}

const valor = (reg, campo) => reg?.[campo]?.valor

export function indicadoresDoDia(day, st, byId, detalhes) {
  const min = Object.fromEntries(CATEGORIAS_TEMPO.map(c => [c.k, 0]))
  let atracoes = 0, atividades = 0
  day.stops.forEach((s, k) => {
    const dur = s.dur || 0
    if (ehAtividade(s)) { atividades++; min[CATEGORIA_DA_ATIVIDADE[s.atividade.tipo] || 'outras'] += dur }
    else { atracoes++; min.visitas += dur }
    min.deslocamento += st.legs[k].min
    min.margem += (st.esperas[k] || 0) + (st.legs[k].folga || 0)
  })
  min.deslocamento += st.backLeg.min || 0

  const partes = CATEGORIAS_TEMPO.filter(c => min[c.k] > 0)
  const pcts = porcentagens(partes.map(c => min[c.k]))
  const tempo = partes.map((c, i) => ({ ...c, min: min[c.k], pct: pcts[i] }))

  // detalhes turísticos dos locais do dia (cada local uma vez)
  let ambiente = null, reservas = null, fatores = null
  if (detalhes) {
    ambiente = { interno: 0, externo: 0, misto: 0, semInfo: 0 }
    reservas = { obrigatoria: 0, recomendada: 0, semInfo: 0 }
    fatores = { escadas: 0, ingreme: 0, emPeAlto: 0 }
    for (const id of new Set(day.stops.filter(s => !ehAtividade(s)).map(s => s.id))) {
      const r = detalhes[id]
      const amb = valor(r, 'clima')?.ambiente
      if (amb in ambiente && amb !== 'semInfo') ambiente[amb]++
      else ambiente.semInfo++
      const res = valor(r, 'reserva')?.tipo
      if (res === 'obrigatoria' || res === 'recomendada') reservas[res]++
      else if (!res) reservas.semInfo++
      const esf = valor(r, 'esforco') || {}
      if (esf.escadas === 'sim') fatores.escadas++
      if (esf.inclinacao === 'ingreme') fatores.ingreme++
      if (esf.tempo_em_pe === 'alto') fatores.emPeAlto++
    }
  }

  return {
    caminhadaKm: st.walkKm, totalMin: st.totalMin, fim: st.end, atracoes, atividades,
    deslocamentoMin: min.deslocamento, descansoMin: min.descanso, tempo, ambiente, reservas, fatores, esforco: st.esforco, ativoMin: st.ativoMin,
  }
}
