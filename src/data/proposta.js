// Proposta inicial de dias, tirada do Roteiro_USA_2027.md (v1.2).
// Também define como nascem paradas e dias (makeStop / makeDay).
import catalog from './locais.json'

// Duração padrão (min) de uma parada conforme o esforço do local
export const DUR = { Baixo: 45, Moderado: 120, Alto: 180, 'Variável': 90 }

const effortOf = Object.fromEntries(catalog.items.map(i => [i.id, i.effort]))

let uidc = Date.now()
export const uid = () => 'u' + (uidc++).toString(36)

export const makeStop = (id, dur, note = '') => ({
  uid: uid(), id, dur: dur ?? DUR[effortOf[id]] ?? 60, note, mode: 'auto',
})

export const makeDay = (date, title, ids, note = '') => ({
  uid: uid(), date, title, start: '09:00', back: true, note,
  stops: ids.map(x => (Array.isArray(x) ? makeStop(...x) : makeStop(x))),
})

export function proposal() {
  return {
    version: 1,
    days: [
      Object.assign(makeDay('16/05 dom', 'Chegada e descanso', [['NYC-02-06', 45], ['NYC-02-07', 20], ['NYC-01-01', 40]], 'Chegada 07h30 (confirmar), imigração, transfer, deixar malas. Check-in 16h. Jantar perto do hotel.'), { start: '12:30' }),
      makeDay('17/05 seg', 'Rockefeller e Top of the Rock', [['NYC-01-02', 45], ['NYC-01-04', 30], ['NYC-01-05', 60], ['NYC-01-03', 75]], 'Voltar ao hotel para descansar à tarde; Times Square à noite se não visitada.'),
      Object.assign(makeDay('18/05 ter', 'Liberdade e Lower Manhattan', [['NYC-05-03', 30], ['NYC-05-01', 180], ['NYC-05-16', 45], ['NYC-05-19', 30], ['NYC-05-07', 20]], 'Alternativa: Staten Island Ferry só pela vista. Wall Street opcional.'), { start: '08:30' }),
      makeDay('19/05 qua', 'Museu de História Natural e Central Park', [['NYC-06-16', 150], ['NYC-06-18', 60], ['NYC-06-04', 20], ['NYC-06-12', 45]], 'Trecho curto do Central Park depois do almoço.'),
      makeDay('20/05 qui', 'Chelsea e DUMBO', [['NYC-03-02', 60], ['NYC-03-01', 40], ['NYC-03-06', 40], ['NYC-09-03', 40], ['NYC-09-05', 30], ['NYC-09-02', 45], ['NYC-01-11', 150]], 'DUMBO só se houver energia; senão escolher uma região. Broadway opcional.'),
      Object.assign(makeDay('21/05 sex', 'Check-out e voo para Orlando', []), { back: false, note: 'Check-out e transfer; horário do voo pendente.' }),
    ],
  }
}
