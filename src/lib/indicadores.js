// Indicadores de um dia (painel "Indicadores"): tempos por categoria, contagens e o que os
// detalhes turísticos dizem dos locais. Função pura; sem detalhes, os campos que dependem deles
// ficam null ("indisponível" na tela). Cores: paleta categórica validada, em ordem fixa.
import { ehAtividade } from './atividades.js'

// tinta: cor do texto dentro da parte, a de maior contraste com a cor (todas ≥ 4,5:1, AA)
export const CATEGORIAS_TEMPO = [
  { k: 'visitas', rotulo: 'Visitas', cor: '#257de0', tinta: '#0b0b0b' },
  { k: 'deslocamento', rotulo: 'Deslocamento', cor: '#f47230', tinta: '#0b0b0b' },
  { k: 'refeicoes', rotulo: 'Refeições', cor: '#00b894', tinta: '#0b0b0b' },
  { k: 'descanso', rotulo: 'Descanso', cor: '#f2a600', tinta: '#0b0b0b' },
  { k: 'livre', rotulo: 'Livre', cor: '#ee7fac', tinta: '#0b0b0b' },
  { k: 'outras', rotulo: 'Outras atividades', cor: '#008a17', tinta: '#ffffff' },
  { k: 'margem', rotulo: 'Margem', cor: '#6a4ce2', tinta: '#ffffff' },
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

// Viagem inteira: somas dos dias (sem detalhes), distribuição do tempo total e uma linha por dia
export function indicadoresDaViagem(days, stats, byId) {
  const dias = days.map((d, i) => indicadoresDoDia(d, stats[i], byId, null))
  const soma = f => dias.reduce((a, x) => a + f(x), 0)
  const min = Object.fromEntries(CATEGORIAS_TEMPO.map(c => [c.k, 0]))
  dias.forEach(x => x.tempo.forEach(t => { min[t.k] += t.min }))
  const partes = CATEGORIAS_TEMPO.filter(c => min[c.k] > 0)
  const pcts = porcentagens(partes.map(c => min[c.k]))
  const diasComParadas = days.filter(d => d.stops.length).length
  const caminhadaKm = soma(x => x.caminhadaKm)
  return {
    dias: days.length, diasComParadas,
    paradasLocais: soma(x => x.atracoes),
    locaisDiferentes: new Set(days.flatMap(d => d.stops.filter(s => !ehAtividade(s)).map(s => s.id))).size,
    atividades: soma(x => x.atividades),
    caminhadaKm, mediaKm: diasComParadas ? caminhadaKm / diasComParadas : 0,
    totalMin: soma(x => x.totalMin), deslocamentoMin: soma(x => x.deslocamentoMin),
    tempo: partes.map((c, i) => ({ ...c, min: min[c.k], pct: pcts[i] })),
    porDia: days.map((d, i) => ({ i, date: d.date, title: d.title, paradas: d.stops.length, km: stats[i].walkKm, totalMin: stats[i].totalMin, fim: stats[i].end, level: stats[i].level })),
    diasPesados: stats.filter(s => s.level.cls === 'bad').length,
  }
}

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
  min.margem += st.backLeg.folga || 0

  const partes = CATEGORIAS_TEMPO.filter(c => min[c.k] > 0)
  const pcts = porcentagens(partes.map(c => min[c.k]))
  const tempo = partes.map((c, i) => ({ ...c, min: min[c.k], pct: pcts[i] }))

  // detalhes turísticos dos locais do dia (cada local uma vez)
  let ambiente = null, reservas = null, fatores = null, ambienteOrigem = null
  if (detalhes) {
    ambiente = { interno: 0, externo: 0, misto: 0, semInfo: 0 }
    reservas = { obrigatoria: 0, recomendada: 0, semInfo: 0 }
    // fator sem a chave nos detalhes é desconhecido, nunca "não" (contrato dos detalhes)
    const ids = new Set(day.stops.filter(s => !ehAtividade(s)).map(s => s.id))
    const fator = () => ({ sim: 0, semInfo: 0 })
    fatores = { locais: ids.size, escadas: fator(), ingreme: fator(), emPeAlto: fator() }
    const contar = (f, v, positivo) => { if (v === undefined) f.semInfo++; else if (v === positivo) f.sim++ }
    for (const id of ids) {
      const r = detalhes[id]
      const amb = valor(r, 'clima')?.ambiente
      if (amb in ambiente && amb !== 'semInfo') {
        ambiente[amb]++
        // origem: "confirmado" só se todos os registros com ambiente estão confirmados
        ambienteOrigem = r.clima.status === 'confirmado' && ambienteOrigem !== 'estimado' ? 'confirmado' : 'estimado'
      } else ambiente.semInfo++
      const res = valor(r, 'reserva')?.tipo
      if (res === 'obrigatoria' || res === 'recomendada') reservas[res]++
      else if (!res) reservas.semInfo++
      const esf = valor(r, 'esforco') || {}
      contar(fatores.escadas, esf.escadas, 'sim')
      contar(fatores.ingreme, esf.inclinacao, 'ingreme')
      contar(fatores.emPeAlto, esf.tempo_em_pe, 'alto')
    }
  }

  return {
    caminhadaKm: st.walkKm, totalMin: st.totalMin, fim: st.end, atracoes, atividades,
    deslocamentoMin: min.deslocamento, descansoMin: min.descanso, tempo, ambiente, ambienteOrigem, reservas, fatores, esforco: st.esforco, ativoMin: st.ativoMin,
  }
}
