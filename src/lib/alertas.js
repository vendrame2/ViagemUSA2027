// Alertas do roteiro (validação inteligente): regras fixas, sem IA, que só alertam — nunca impedem.
// Cada alerta diz o motivo e a fonte; só há alerta quando o dado é suficiente. Função pura.
import { ehAtividade, nomeDaParada } from './atividades.js'
import { toMin, hhmm, fmtKm, fmtMin, origensDoDia } from './calculos.js'
import { HOTEL } from './constantes.js'
import { dataISODoDia } from './datas.js'
import { reservaAtiva, reservaDaParada } from './reservas.js'
import { dentroDoEvento, textoDatas } from './eventos.js'

export const NIVEIS = [
  { k: 'conflito', rotulo: 'Conflito' },
  { k: 'atencao', rotulo: 'Atenção' },
  { k: 'verificar', rotulo: 'Verificar' },
]
const ORDEM = Object.fromEntries(NIVEIS.map((n, i) => [n.k, i]))

// Limites das regras (ver o design): caminhada, locais por dia, intervalos sem refeição/pausa,
// trecho longo e idade da informação
export const LIMITES_ALERTA = { caminhadaKm: 8, muitas: 8, refeicaoMin: 300, pausaMin: 180, trechoMin: 40, antigoDias: 180, prazoCancelamentoDias: 7 }
const REFEICOES = new Set(['cafe', 'almoco', 'jantar', 'lanche'])
const PAUSAS = new Set([...REFEICOES, 'descanso', 'hotel', 'livre'])
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab']
const NOME_DIA = { dom: 'no domingo', seg: 'na segunda', ter: 'na terça', qua: 'na quarta', qui: 'na quinta', sex: 'na sexta', sab: 'no sábado' }
const valor = (r, campo) => r?.[campo]?.valor

function diaDaSemana(day) {
  const iso = dataISODoDia(day.date)
  if (!iso) return null
  const [a, m, d] = iso.split('-').map(Number)
  return SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]
}
const SEGUINTE = Object.fromEntries(SEMANA.map((d, i) => [d, SEMANA[(i + 1) % 7]]))
const diasEntre = (de, ate) => (Date.parse(ate + 'T00:00:00Z') - Date.parse(de + 'T00:00:00Z')) / 86400000
const dataBR = iso => iso.split('-').reverse().join('/')

// Maior intervalo do dia sem uma parada que "serve" (refeição, pausa): da saída, ou do fim da última,
// até o início da próxima, ou até o fim do dia
function maiorIntervalo(day, st, serve) {
  const ini = toMin(day.start), fim = ini + st.totalMin
  let cursor = ini, maior = { de: ini, ate: ini, min: 0 }
  day.stops.forEach((s, k) => {
    if (!serve(s)) return
    if (st.inicios[k] - cursor > maior.min) maior = { de: cursor, ate: st.inicios[k], min: st.inicios[k] - cursor }
    cursor = st.fins[k]
  })
  if (fim - cursor > maior.min) maior = { de: cursor, ate: fim, min: fim - cursor }
  return maior
}

// Restrição comparada com o perfil do grupo: alguém abaixo do mínimo → atenção; todos atendem → sem
// alerta; falta idade/altura de alguém → verificar. Adulto/idoso sem idade conta como acima de 18 anos e
// sem altura como acima de 140 cm (as restrições do catálogo são para crianças).
function avaliarRestricao(rest, grupo) {
  const base = textoRestricao(rest)
  const pessoas = grupo?.pessoas || []
  const criterios = []
  const anos = v => (v === 0 ? 'menos de 1 ano' : v === 1 ? '1 ano' : `${v} anos`)
  if (rest.idade_minima) criterios.push({ campo: 'idade', min: rest.idade_minima, fmt: anos, nome: 'idade mínima', falta: 'sem idade', adultoOk: rest.idade_minima <= 18 })
  if (rest.altura_minima_cm) criterios.push({ campo: 'alturaCm', min: rest.altura_minima_cm, fmt: v => `${v} cm`, nome: 'altura mínima', falta: 'sem altura', adultoOk: rest.altura_minima_cm <= 140 })
  if (!pessoas.length || !criterios.length) return { nivel: 'verificar', motivo: base }
  const abaixo = [], faltas = {}
  for (const c of criterios) {
    pessoas.forEach((p, i) => {
      const v = p[c.campo]
      if (v === undefined) { if (!(p.faixa !== 'crianca' && c.adultoOk)) faltas[c.falta] = (faltas[c.falta] || 0) + 1 }
      else if (v < c.min) abaixo.push(`Pessoa ${i + 1} (${c.fmt(v)}) abaixo da ${c.nome} de ${c.fmt(c.min)}`)
    })
  }
  if (abaixo.length) return { nivel: 'atencao', motivo: abaixo.join('; ') + (rest.texto ? `. ${rest.texto}` : '') }
  const ff = Object.entries(faltas).map(([k, n]) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'} ${k}`)
  if (ff.length) return { nivel: 'verificar', motivo: `${base} — ${ff.join(', ')} no perfil do grupo` }
  return null
}

// Horário de funcionamento x visita (minutos desde 00:00 do dia; depois da meia-noite passa de 1440).
// A parte da visita depois da meia-noite confere com o dia seguinte da semana (intervalos vão até 24:00
// e recomeçam em 00:00). Dia sem a lista = desconhecido (sem alerta); lista vazia = fechado.
// Devolve null (ok ou sem dado) ou { fechado, dias } com os dias da semana conferidos.
function conferirHorario(semana, dia, ini, fim) {
  const partes = fim <= 1440 ? [[dia, ini, fim]]
    : ini >= 1440 ? [[SEGUINTE[dia], ini - 1440, fim - 1440]]
      : [[dia, ini, 1440], [SEGUINTE[dia], 0, fim - 1440]]
  // só as partes de dias conhecidos são conferidas (a outra não esconde o problema desta)
  const conhecidas = partes.filter(([d]) => Array.isArray(semana[d]))
  const ok = ([d, a, b]) => semana[d].some(iv => { const [x, y] = iv.split('-').map(toMin); return a >= x && b <= y })
  const fora = conhecidas.filter(pt => !ok(pt))
  if (!fora.length) return null
  // fechado: todas as partes conhecidas caem em dias sem horário
  const fechado = fora.length === conhecidas.length && fora.every(([d]) => !semana[d].length)
  return { fechado, dias: conhecidas.map(([d]) => d) }
}
const textoHorarios = (semana, d) => (semana[d].length ? `aberto ${semana[d].join(', ')} ${NOME_DIA[d]}` : `fechado ${NOME_DIA[d]}`)

function textoRestricao(r) {
  const partes = []
  if (r.idade_minima) partes.push(`idade mínima de ${r.idade_minima} anos`)
  if (r.altura_minima_cm) partes.push(`altura mínima de ${r.altura_minima_cm} cm`)
  if (r.texto) partes.push(r.texto)
  return partes.join('; ')
}

// local de gastronomia ou mercado (detalhes turísticos) também conta como refeição
const ehLocalDeComer = (s, detalhes) => ['gastronomia', 'mercado'].includes(detalhes?.[s.id]?.categoria)

export function alertasDaViagem(days, stats, byId, detalhes, hojeISO, grupo, eventos) {
  const L = LIMITES_ALERTA
  const eventosPorUid = new Map((eventos || []).map(e => [e.uid, e]))
  const vistos = new Map() // local → data do primeiro dia em que aparece
  return days.map((day, i) => {
    const st = stats[i]
    const lista = []
    const nome = s => nomeDaParada(s, byId)
    const add = (regra, nivel, titulo, motivo, fonte, stop, k = -1) =>
      lista.push({ regra, nivel, titulo, motivo, fonte, stopUid: stop?.uid, chave: `${regra}:${day.uid}:${stop?.uid || ''}`, k })
    if (!day.stops.length) return lista
    const semana = diaDaSemana(day)
    const noDia = new Set()
    const jaAvaliado = new Set() // regras do local (reserva, restrição, informação antiga): uma vez por local no dia
    let origens = null // calculadas só quando há trecho longo

    day.stops.forEach((s, k) => {
      if (st.atrasos[k] > 0) add('fixo', 'conflito', 'Conflito de horário', `${nome(s)}: chega ${st.atrasos[k]} min depois do horário fixo (${s.fixo}).`, 'roteiro', s, k)
      // atividade ligada a um evento do período
      const ev = s.evento && eventosPorUid.get(s.evento)
      if (ev) {
        const isoEv = dataISODoDia(day.date)
        if (ev.status === 'cancelado') add('evento-cancelado', 'atencao', 'Evento cancelado', `${nome(s)} está no roteiro, mas o evento foi cancelado.`, 'eventos', s, k)
        else {
          if (ev.status === 'previsao') add('evento-previsao', 'verificar', 'Evento sem confirmação', `${ev.nome}: datas previstas por edições anteriores — confirme na fonte oficial.`, 'eventos', s, k)
          if (isoEv && !dentroDoEvento(ev, isoEv)) add('evento-data', 'verificar', 'Evento fora das datas', `${ev.nome}: ${textoDatas(ev)}; este dia é ${dataBR(isoEv)}.`, 'eventos', s, k)
          const rs = reservaDaParada(s)
          const pelaReserva = reservaAtiva(rs) && rs.horario
          if (ev.horario && s.fixo !== ev.horario && !pelaReserva)
            add('evento-horario', 'verificar', 'Horário diferente do evento', `${nome(s)}: horário fixo ${s.fixo || 'nenhum'}; o evento é às ${ev.horario}.`, 'eventos', s, k)
        }
      }
      // reservas registradas pela família (locais e atividades)
      const rv = reservaDaParada(s)
      if (rv) {
        if (rv.status === 'pendente') add('reserva-pendente', 'atencao', 'Reserva pendente', `${nome(s)}: reserva necessária e ainda pendente.`, 'reserva', s, k)
        else if (rv.status === 'indisponivel') add('reserva-indisponivel', 'atencao', 'Compra da reserva indisponível', `${nome(s)}: compra indisponível no momento — acompanhe as vendas ou veja uma alternativa.`, 'reserva', s, k)
        else if (rv.status === 'cancelada') add('reserva-cancelada', 'verificar', 'Reserva cancelada', `${nome(s)} continua no roteiro com a reserva cancelada.`, 'reserva', s, k)
        const isoDia = dataISODoDia(day.date)
        if (rv.data && isoDia && rv.data !== isoDia && reservaAtiva(rv))
          add('reserva-data', 'verificar', 'Data da reserva diferente do dia', `${nome(s)}: reserva para ${dataBR(rv.data)}, e a parada está em ${dataBR(isoDia)}.`, 'reserva', s, k)
        const faltam = rv.prazoCancelamento && hojeISO && reservaAtiva(rv) ? diasEntre(hojeISO, rv.prazoCancelamento) : -1
        if (faltam >= 0 && faltam <= L.prazoCancelamentoDias)
          add('reserva-prazo', 'atencao', 'Prazo de cancelamento', `${nome(s)}: cancelar sem custo até ${dataBR(rv.prazoCancelamento)} (${faltam === 0 ? 'hoje' : `em ${faltam} ${faltam === 1 ? 'dia' : 'dias'}`}).`, 'reserva', s, k)
      }
      if (k >= 1 && st.legs[k].mode && st.legs[k].min >= L.trechoMin) {
        // origem: a posição real antes desta parada (o hotel depois de uma atividade "no hotel")
        const o = (origens ||= origensDoDia(day, byId))[k]
        const de = o === HOTEL ? 'do hotel' : `de ${o.name}`
        add('sequencia', 'verificar', 'Rever sequência', `Trecho de ${st.legs[k].min} min ${de} até ${nome(s)}.`, 'roteiro (estimado)', s, k)
      }
      if (ehAtividade(s)) return

      // repetição logo em seguida é âncora proposital (a proposta repete o local de propósito);
      // dia com a mesma data é cenário alternativo (cópia do dia), não duplicação
      const anterior = day.stops[k - 1]
      if (noDia.has(s.id)) { if (anterior?.id !== s.id) add('duplicado', 'verificar', 'Verificar duplicação', `${nome(s)} aparece mais de uma vez neste dia.`, 'roteiro', s, k) }
      else if (vistos.has(s.id) && (vistos.get(s.id) !== day.date || !day.date))
        add('duplicado', 'verificar', 'Verificar duplicação', `${nome(s)} já está em ${vistos.get(s.id) || 'outro dia'}.`, 'roteiro', s, k)
      noDia.add(s.id)

      if (!detalhes) return
      const r = detalhes[s.id]
      const sem = valor(r, 'horarios')?.semana
      const conf = semana && sem && typeof sem === 'object' ? conferirHorario(sem, semana, st.inicios[k], st.fins[k]) : null
      if (conf?.fechado) {
        const depois = !conf.dias.includes(semana) ? ' (a visita é depois da meia-noite)' : ''
        add('fechado', 'conflito', 'Fechado neste dia', `${nome(s)} não abre ${conf.dias.map(d => NOME_DIA[d]).join(' nem ')}${depois}.`, 'detalhes turísticos', s, k)
      } else if (conf) add('fechado', 'conflito', 'Fora do horário de funcionamento',
        `${nome(s)}: visita ${hhmm(st.inicios[k])}–${hhmm(st.fins[k])}; ${conf.dias.map(d => textoHorarios(sem, d)).join('; ')}.`, 'detalhes turísticos', s, k)
      if (jaAvaliado.has(s.id)) return
      jaAvaliado.add(s.id)
      // local repetido no dia: o alerta vale se alguma ocorrência está sem reserva (e aponta para ela),
      // como a lista de reservas, que mostra cada ocorrência
      const semReserva = valor(r, 'reserva')?.tipo === 'obrigatoria' && day.stops.find(x => x.id === s.id && !reservaDaParada(x))
      if (semReserva) add('reserva', 'atencao', 'Atenção à reserva', `${nome(s)} exige reserva — confirme antes da viagem.`, 'detalhes turísticos', semReserva, day.stops.indexOf(semReserva))
      const rest = valor(r, 'restricoes')
      const avaliada = rest && textoRestricao(rest) ? avaliarRestricao(rest, grupo) : null
      if (avaliada) {
        add('restricao', avaliada.nivel, 'Restrição de idade ou altura', `${nome(s)}: ${avaliada.motivo}`,
          grupo?.pessoas?.length ? 'detalhes turísticos + perfil do grupo' : 'detalhes turísticos', s, k)
        // "atenção" tem chave própria: dispensar o "verificar" de antes não esconde que alguém ficou abaixo do mínimo
        if (avaliada.nivel === 'atencao') lista[lista.length - 1].chave = `restricao:atencao:${day.uid}:${s.uid}`
      }
      if (typeof r?.verificado_em === 'string' && hojeISO && diasEntre(r.verificado_em, hojeISO) > L.antigoDias)
        add('antigo', 'verificar', 'Informações antigas', `${nome(s)}: detalhes verificados em ${dataBR(r.verificado_em)}.`, 'detalhes turísticos', s, k)
    })
    for (const id of noDia) if (!vistos.has(id)) vistos.set(id, day.date)
    // dia anterior para a fadiga: o mais próximo com outra data (pula cópias do mesmo dia)
    let ant = i - 1
    while (ant >= 0 && (days[ant].date === day.date && day.date)) ant--

    if (st.walkKm > L.caminhadaKm) add('caminhada', 'atencao', 'Muita caminhada', `${fmtKm(st.walkKm)} a pé neste dia (estimado).`, 'roteiro (estimado)')
    if (st.level.cls === 'bad') {
      add('esforco', 'atencao', 'Esforço físico elevado',
        `${st.esforco.total.toFixed(1).replace('.', ',')} pontos de esforço, acima do limite do moderado (${st.esforco.limites.moderado}).`, 'roteiro')
      if (ant >= 0 && days[ant].stops.length && stats[ant].level.cls === 'bad')
        add('fadiga', 'atencao', 'Fadiga acumulada', `Dia pesado logo depois de outro dia pesado${days[ant].date ? ` (${days[ant].date})` : ''}.`, 'roteiro')
    }
    const locais = new Set(day.stops.filter(s => !ehAtividade(s)).map(s => s.id)).size
    if (locais > L.muitas) add('muitas', 'verificar', 'Muitas atrações', `${locais} locais neste dia.`, 'roteiro')
    if (st.totalMin > L.refeicaoMin) {
      // o app só sabe o que está no roteiro: refeição = atividade de refeição ou local de comer
      const g = maiorIntervalo(day, st, s => (ehAtividade(s) ? REFEICOES.has(s.atividade.tipo) : ehLocalDeComer(s, detalhes)))
      if (g.min > L.refeicaoMin) add('refeicao', 'atencao', 'Programar refeição', `Nenhuma refeição no roteiro entre ${hhmm(g.de)} e ${hhmm(g.ate)} (${fmtMin(g.min)}).`, 'roteiro')
    }
    const g = maiorIntervalo(day, st, s => (ehAtividade(s) ? PAUSAS.has(s.atividade.tipo) : Boolean(byId[s.id]?.flags.includes('🪑')) || ehLocalDeComer(s, detalhes)))
    if (g.min > L.pausaMin) add('pausa', 'atencao', 'Programar pausa', `Nenhuma pausa no roteiro entre ${hhmm(g.de)} e ${hhmm(g.ate)} (${fmtMin(g.min)}).`, 'roteiro')

    // evento do período com impacto alto (lotação ou mobilidade) neste dia: um alerta por evento
    const isoDia = dataISODoDia(day.date)
    for (const ev of eventos || []) {
      if (ev.status === 'cancelado' || !dentroDoEvento(ev, isoDia)) continue
      const impacto = [ev.lotacao === 'alto' && 'lotação alta', ev.mobilidade === 'alto' && 'impacto alto na mobilidade'].filter(Boolean)
      if (!impacto.length) continue
      lista.push({ regra: 'evento-periodo', nivel: 'verificar', titulo: 'Evento no período', fonte: 'eventos', chave: `evento-periodo:${day.uid}:${ev.uid}`, k: -1,
        motivo: `${ev.nome}${ev.status === 'previsao' ? ' (previsão)' : ''}: ${impacto.join(', ')} — considere no roteiro.` })
    }

    return lista.sort((a, b) => ORDEM[a.nivel] - ORDEM[b.nivel] || a.k - b.k).map(({ k, ...a }) => a)
  })
}

// Alertas dispensados: só chaves de dias, paradas e eventos que ainda existem (as de um dia apagado ou de
// uma parada tirada nunca mais aparecem), sem repetidas, no máximo DISPENSADOS_MAX — as mais recentes.
// Chaves: regra:dia:parada (parada vazia = alerta do dia), restricao:atencao:dia:parada, evento-periodo:dia:evento
export const DISPENSADOS_MAX = 500
export function limparDispensados(chaves, days, eventos) {
  const dias = new Map((days || []).map(d => [d.uid, new Set((d.stops || []).map(s => s.uid))]))
  const evs = new Set((eventos || []).map(e => e.uid))
  const vale = k => {
    const p = k.split(':')
    const [dia, ref] = p[0] === 'restricao' && p[1] === 'atencao' ? [p[2], p[3]] : [p[1], p[2]]
    const paradas = dias.get(dia)
    return Boolean(paradas) && typeof ref === 'string' && (ref === '' || paradas.has(ref) || evs.has(ref))
  }
  return [...new Set((chaves || []).filter(k => typeof k === 'string' && k && vale(k)))].slice(-DISPENSADOS_MAX)
}
