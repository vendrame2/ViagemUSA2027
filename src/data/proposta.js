// Proposta revisada NYC 2027: cinco dias de turismo (16–20/05) e saída em 21/05.
// Mantém o contrato original do aplicativo. Horários específicos nas notas são metas,
// não travas de horário. Durações incluem apenas permanência, salvo indicação.
import catalog from './locais.json'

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
      Object.assign(makeDay('16/05 dom', 'Chegada, Rockefeller e Broadway', [
        ['NYC-02-06', 60, 'Almoço leve, descanso e banheiros; início condicionado à chegada.'],
        ['NYC-01-04', 20, 'Opcional; respeitar celebrações.'],
        ['NYC-01-02', 25, 'Praça e fotos.'],
        ['NYC-01-06', 25, 'Visita curta; opcional se houver cansaço.'],
        ['NYC-01-05', 35, 'Piano e brinquedos.'],
        ['NYC-01-01', 45, 'Meta: após 18h30, depois do check-in e descanso. Passear pela Broadway/Theater District, apenas fachadas e letreiros, sem espetáculo.'],
        ['NYC-01-08', 20, 'Opcional; retirar se houver cansaço.'],
      ], 'Chegada prevista 07h30 (confirmar), imigração, transfer e malas. Check-in 16h; interromper o circuito para descansar no hotel e jantar. Retomar Times Square à noite somente se todos estiverem dispostos. A pausa no hotel não é calculada automaticamente. Esforço moderado.'), { start: '12:30' }),
      makeDay('17/05 seg', 'SUMMIT, Central Park e dinossauros', [
        ['NYC-02-08', 10, 'Foto externa; opcional.'],
        ['NYC-02-03', 30, 'Main Concourse e Whispering Gallery dentro da mesma visita.'],
        ['NYC-02-02', 90, 'Meta: ingresso por volta de 10h; reservar após confirmar calendário. Único observatório do roteiro.'],
        ['NYC-02-05', 30, 'Visita curta; opcional se atrasar.'],
        ['NYC-06-09', 25, 'Carrossel; usar transporte até o parque para poupar caminhada. Almoçar antes ou nas proximidades.'],
        ['NYC-06-12', 40, 'Pausa no gramado ou almoço/piquenique conforme clima.'],
        ['NYC-06-13', 20, 'Trecho curto, com bancos.'],
        ['NYC-06-02', 25, 'Verificar obras e acesso sem escadas; opcional.'],
        ['NYC-06-03', 15, 'Opcional; retirar se atrasar ou houver cansaço.'],
        ['NYC-06-04', 20, 'Mosaico Imagine; depois café e descanso no Upper West Side.'],
        ['NYC-06-16', 60, 'Chegar às 16h15; meta de entrada 16h30 na última hora gratuita, se política e fechamento às 17h30 forem mantidos. Solicitar na bilheteria; priorizar dinossauros. Não incluir planetário. Ajustar pausas e horário manualmente.'],
      ], 'Esforço alto. Priorizar SUMMIT e museu; reduzir Central Park se necessário. Almoço e café não têm parada independente. Usar ônibus ou carro entre Midtown e Central Park se conveniente. Horário do museu é meta manual, não horário fixo do app. Confirmar gratuidade e funcionamento antes da viagem.'),
      Object.assign(makeDay('18/05 ter', 'Statue of Liberty pelo ferry, Downtown e Brooklyn Bridge', [
        ['NYC-05-28', 90, 'Staten Island Ferry ida e volta, incluindo desembarque e reembarque em St. George; vista da Statue of Liberty, sem desembarque em Liberty Island.'],
        ['NYC-05-03', 20, 'Passeio curto e pausa.'],
        ['NYC-05-06', 15, 'Foto; evitar fila longa.'],
        ['NYC-05-07', 15, 'Trecho histórico.'],
        ['NYC-05-08', 10, 'Fachada externa.'],
        ['NYC-05-10', 20, 'Opcional; almoço sentado nas proximidades após visita.'],
        ['NYC-05-16', 25, 'Somente memorial externo.'],
        ['NYC-05-19', 30, 'Pausa, banheiros e arquitetura.'],
        ['NYC-05-21', 15, 'Descanso e decisão sobre a travessia.'],
        ['NYC-09-01', 75, 'Travessia Manhattan → Brooklyn. Plano B: quem preferir caminhar menos segue de ferry Pier 11 → DUMBO; reencontro em Jane’s Carousel. Considerar caminhada adicional até DUMBO.'],
        ['NYC-09-04', 15, 'Foto clássica de Washington Street.'],
        ['NYC-09-05', 25, 'Carrossel se aberto; ponto de reencontro.'],
        ['NYC-09-02', 25, 'Trecho curto da orla, sem percorrer todo o parque.'],
        ['NYC-09-07', 60, 'Jantar e descanso. Retorno a Manhattan pelo NYC Ferry a partir de DUMBO, se conveniente; confirmar rota e horário.'],
      ], 'Esforço muito alto. Prever almoço de 60 min e pausas não representadas como paradas. Se houver cansaço, trocar a travessia a pé pelo ferry para todos ou parte da família; encurtar Downtown e Brooklyn. Não adicionar visita a Liberty Island. O retorno de ferry é anotado, não roteado automaticamente.'), { start: '09:00' }),
      Object.assign(makeDay('19/05 qua', 'Greenwich Village, SoHo e Museum of Ice Cream', [
        ['NYC-04-01', 15, 'Foto externa; breve passeio pelo Village no caminho.'],
        ['NYC-04-02', 30, 'Praça, músicos e descanso.'],
        ['NYC-04-09', 35, 'Fachadas e vitrines; caminho até o museu.'],
        ['NYC-04-07', 105, 'Meta: ingresso por volta de 11h30; confirmar horário e reservar.'],
        ['NYC-04-10', 20, 'Visita opcional antes de seguir ao sul.'],
        ['NYC-04-12', 65, 'Almoço sentado em Little Italy.'],
        ['NYC-04-13', 30, 'Café e doces.'],
        ['NYC-04-14', 25, 'Opcional; retorno cedo ao hotel se necessário.'],
      ], 'Esforço moderado. Dia de recuperação após Downtown; manter o Museum of Ice Cream como prioridade, sem preencher a noite.'), { start: '09:30' }),
      Object.assign(makeDay('20/05 qui', 'Intrepid, Hudson Yards, High Line e Chelsea', [
        ['NYC-11-02', 150, 'Flight Deck, Hangar Deck e Space Shuttle Pavilion (Enterprise) na mesma visita; não somar ingresso ou duração do pavilhão. Submarino opcional apenas se adequado.'],
        ['NYC-03-03', 60, 'Deslocar do Intrepid de ônibus ou carro para poupar pernas. Almoço sentado no complexo.'],
        ['NYC-03-05', 15, 'Apenas exterior, sem subir escadas.'],
        ['NYC-03-01', 60, 'Sentido sul até Chelsea Market; confirmar elevadores. Pino do catálogo é representativo, não a entrada da trilha.'],
        ['NYC-03-02', 45, 'Lanche e descanso.'],
        ['NYC-03-06', 35, 'Trecho baixo, evitar subidas longas.'],
        ['NYC-03-07', 25, 'Opcional, somente se houver energia; elevadores e vista panorâmica.'],
      ], 'Esforço alto. Priorizar Intrepid, High Line e Chelsea Market. Encurtar ou retirar Pier 57 para descansar e organizar malas antes do voo. Confirmar horário do museu, acessibilidade e transporte.'), { start: '10:00' }),
      Object.assign(makeDay('21/05 sex', 'Check-out e voo para Orlando', []), { back: false, note: 'Check-out e transfer; horário do voo pendente. Sem turismo programado.' }),
    ],
  }
}
