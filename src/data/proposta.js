// Proposta v3: reproduz a visualização de 57 itens em cinco dias.
// Horários nas notas são referências, não horários fixos do motor do app.
// Paradas sem ID próprio usam âncora real do catálogo; podem repetir marcadores.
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
      Object.assign(makeDay("16/05 dom", "Midtown, SUMMIT e Broadway", [
        ["NYC-02-03", 30, "09:00 — Grand Central Terminal; incluir Whispering Gallery se houver tempo."],
        ["NYC-02-08", 15, "09:30 — Exterior."],
        ["NYC-02-02", 120, "10:00 — SUMMIT; ingresso com horário a reservar somente após ajustar a chegada."],
        ["NYC-02-05", 30, "12:00 — Visita breve; confirmar abertura no domingo."],
        ["NYC-02-06", 75, "12:30 — Almoço e descanso."],
        ["NYC-01-04", 25, "14:00 — St. Patrick's Cathedral"],
        ["NYC-01-02", 25, "14:30 — Rockefeller Center"],
        ["NYC-01-06", 40, "15:00 — LEGO Store"],
        ["NYC-01-05", 60, "15:45 — FAO Schwarz"],
        ["NYC-01-02", 90, "17:00 — Descanso e jantar — referência regional; idealmente voltar ao hotel, sem revisitar Rockefeller."],
        ["NYC-01-01", 30, "18:30 — Broadway — Theater District: passeio externo pelas fachadas, sem peça. Referência: Times Square."],
        ["NYC-01-01", 30, "19:00 — Times Square."],
        ["NYC-01-08", 30, "19:30 — Opcional."],
      ], "Dia de chegada prevista às 07h30; horários nominais da proposta, não garantidos. Ajustar após imigração, transfer e malas; remarcar SUMMIT se necessário. Check-in às 16h (a confirmar). Broadway sem espetáculo."), { start: "09:00" }),
      Object.assign(makeDay("17/05 seg", "Central Park e Natural History Museum", [
        ["NYC-06-01", 20, "10:00 — The Plaza — exterior; referência Central Park, entrada sudeste, não o marcador central."],
        ["NYC-06-01", 30, "10:20 — Gapstow Bridge — referência Central Park, perto da entrada sudeste."],
        ["NYC-06-09", 45, "11:00 — Central Park Carousel"],
        ["NYC-06-15", 90, "12:00 — Almoço ou piquenique."],
        ["NYC-06-13", 25, "13:30 — The Mall and Literary Walk"],
        ["NYC-06-02", 25, "14:00 — Bethesda Terrace and Fountain"],
        ["NYC-06-03", 25, "14:30 — Opcional; verificar obras e acesso."],
        ["NYC-06-04", 25, "15:00 — Strawberry Fields"],
        ["NYC-06-04", 35, "15:30 — Café e descanso no Upper West Side; referência Strawberry Fields, não nova visita."],
        ["NYC-06-16", 15, "16:15 — Chegada ao museu e bilheteria; aguardar janela gratuita."],
        ["NYC-06-16", 60, "16:30 — Entrada pretendida na última hora; gratuidade a reconfirmar. Dinossauros primeiro."],
      ], "Visita curta ao museu na última hora; reconfirmar gratuidade e horário. Priorizar dinossauros. Pausas e atalhos conforme disposição."), { start: "10:00" }),
      Object.assign(makeDay("18/05 ter", "Intrepid, Hudson Yards e Chelsea", [
        ["NYC-11-02", 150, "10:00 — Inclui Space Shuttle Pavilion; não contabilizar ingresso ou duração separadamente."],
        ["NYC-11-02", 60, "12:30 — Almoço e descanso na região; referência Intrepid."],
        ["NYC-03-03", 30, "13:30 — Transporte até Hudson Yards; referência de destino, não visita adicional."],
        ["NYC-03-05", 25, "14:00 — Exterior; sem subir escadas."],
        ["NYC-03-01", 60, "14:30 — Sentido sul; verificar elevadores."],
        ["NYC-03-02", 50, "15:30 — Lanche."],
        ["NYC-03-06", 40, "16:30 — Little Island"],
        ["NYC-03-07", 35, "17:15 — Opcional."],
      ], "Intrepid inclui Flight Deck, Space Shuttle Pavilion e Hangar Deck. Evitar escadas desnecessárias; usar ônibus ou carro até Hudson Yards."), { start: "10:00" }),
      Object.assign(makeDay("19/05 qua", "Downtown, Statue of Liberty e Brooklyn", [
        ["NYC-05-28", 30, "09:00 — Whitehall Terminal — chegada e embarque; referência Staten Island Ferry."],
        ["NYC-05-28", 75, "09:30 — Staten Island Ferry ida e volta; contemplar Statue of Liberty sem desembarque na ilha."],
        ["NYC-05-03", 15, "11:00 — The Battery"],
        ["NYC-05-06", 15, "11:20 — Charging Bull"],
        ["NYC-05-07", 20, "11:40 — Wall Street e exterior da NYSE."],
        ["NYC-05-10", 25, "12:00 — Trinity Church"],
        ["NYC-05-10", 60, "12:30 — Almoço na região; referência Trinity Church, não nova visita."],
        ["NYC-05-16", 25, "13:30 — Memorial externo."],
        ["NYC-05-19", 25, "14:00 — Oculus"],
        ["NYC-05-21", 20, "14:30 — City Hall Park"],
        ["NYC-09-01", 75, "15:00 — Travessia Manhattan → Brooklyn; alternativa de ferry para quem preferir caminhar menos."],
        ["NYC-09-03", 30, "16:15 — DUMBO e Washington Street."],
        ["NYC-09-05", 25, "16:45 — Jane's Carousel"],
        ["NYC-09-02", 40, "17:15 — Brooklyn Bridge Park"],
        ["NYC-09-07", 60, "18:00 — Jantar."],
        ["NYC-11-05", 35, "19:00 — NYC Ferry: embarque em DUMBO, retorno a Manhattan/Pier 11; marcador genérico do catálogo não representa o embarque."],
      ], "Dia de maior esforço. Quem preferir caminhar menos pode substituir a ponte por NYC Ferry, com reencontro em Jane’s Carousel. Sem desembarque na Liberty Island."), { start: "09:00" }),
      Object.assign(makeDay("20/05 qui", "Greenwich Village, SoHo e Museum of Ice Cream", [
        ["NYC-04-01", 20, "09:30 — Exterior."],
        ["NYC-04-02", 35, "10:00 — Washington Square Park"],
        ["NYC-04-09", 40, "10:45 — SoHo"],
        ["NYC-04-07", 90, "11:30 — Reservar ingresso com horário."],
        ["NYC-04-12", 60, "13:00 — Almoço."],
        ["NYC-04-10", 25, "14:00 — Basilica of St. Patrick's Old Cathedral"],
        ["NYC-04-13", 25, "14:30 — Café e descanso."],
        ["NYC-04-14", 25, "15:00 — Chinatown"],
        ["NYC-04-14", 25, "15:30 — Columbus Park — opcional; referência Chinatown, não nova visita."],
      ], "Dia mais leve antes do voo; reservar Museum of Ice Cream, manter flexibilidade."), { start: "09:30" }),
      Object.assign(makeDay('21/05 sex', 'Check-out e voo para Orlando', []), { back: false, note: 'Check-out e transfer; horário do voo pendente.' }),
    ],
  }
}
