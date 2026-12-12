// Contexto para IA (#17): JSON autocontido para a família levar a uma IA da escolha dela (nada é
// enviado pelo app). Traz instruções, catálogo, plano, resumo dos dias, custos e o esquema do plano.
// Privacidade: grupo só se escolhido; notas opcionais; links de reserva e capas nunca.
import { NOME_MARCA } from './icones.js'

export const FORMATO_CONTEXTO = 'nyc2027-contexto-ia'
export const FORMATO_RESPOSTA = 'nyc2027-plano-ia'

export const INSTRUCOES_IA = `Você está ajudando uma família a planejar uma viagem a Nova York (maio de 2027). Este arquivo foi gerado pelo app de planejamento dela e traz: o catálogo de locais (catalogo, com ids), as regiões, o plano atual (plano), um resumo de cada dia (resumoDosDias: horários, caminhada, esforço e alertas do app), os custos e o esquema JSON do plano (esquemaPlano).

O que você pode fazer: reorganizar os dias (ordem das paradas, troca entre dias, durações), tirar ou acrescentar locais do catálogo, acrescentar atividades próprias (refeições, descanso, tempo livre, encontro…) e sugerir horários fixos.

Regras:
1. Use só locais do catálogo, pelo id (ex.: "NYC-01-02"). Para um lugar fora do catálogo, use uma atividade própria (atividade.tipo, por exemplo "encontro", "livre" ou "evento") com o endereço em atividade.endereco.
2. Mantenha os mesmos dias, na mesma ordem (uid, date, start e back de cada um); reorganize as paradas dentro e entre eles.
3. Copie cada parada mantida com todos os campos (uid, reserva, evento, planoB, durPlanoB, prioridade, fixo, note), mudando só o necessário; paradas novas podem vir sem uid. dur é em minutos.
4. Respeite as reservas confirmadas ou pagas (stop.reserva) e os horários fixos delas (stop.fixo), e as datas dos eventos (plano.eventos).
5. Use a curadoria da família (plano.curadoria: imperdivel, quero, talvez, alternativa, descartado) como o sinal mais forte do que incluir; não inclua o que foi descartado.
6. Considere os limites de esforço da família (plano.limitesEsforco) e os alertas do resumo.
7. Não invente informações (preços, horários de funcionamento): o que não está no arquivo é desconhecido.
8. Não inclua dados pessoais.

Responda com um único JSON, sem texto fora dele:
{"formato":"${FORMATO_RESPOSTA}","versao":1,"explicacao":"resumo curto das mudanças, em português","plano":{"version":1,"days":[...]}}
Os dias seguem esquemaPlano ($defs.dia). Só os dias são usados: grupo, avaliações, custos, câmbio e eventos ficam como estão no app.
Marcas dos locais: Prioridade, Criança (bom para crianças), Descanso (lugar para sentar), Bom com chuva, Novo, 2014 (visitado na viagem de 2014).`

// opcoes: { grupo (incluir o perfil do grupo), notas (incluir notas e observações) }
export function montarContexto({ plano, catalogo, resumoDosDias = [], custos = null, esquema, opcoes = {}, agora = new Date().toISOString() }) {
  const p = JSON.parse(JSON.stringify(plano))
  delete p.covers
  delete p.fotosOcultas
  delete p.exported
  delete p.alertasDispensados
  delete p.lancamentos // os custos vão só pelos totais (custos): descrições e observações ficam no aparelho
  if (!opcoes.grupo) delete p.grupo
  else if (p.grupo) delete p.grupo.contextoIA
  for (const d of p.days) for (const s of d.stops) {
    if (!s.reserva) continue
    delete s.reserva.link // pode levar código de acesso
    if (!opcoes.grupo) delete s.reserva.participantes // sem o grupo, nem quem vai em cada reserva
  }
  if (!opcoes.notas) {
    for (const d of p.days) {
      d.note = ''
      for (const s of d.stops) { s.note = ''; if (s.reserva) delete s.reserva.obs }
    }
    for (const [id, e] of Object.entries(p.curadoria || {})) { delete e.nota; if (!Object.keys(e).length) delete p.curadoria[id] }
    for (const l of p.lancamentos || []) delete l.obs
  }
  return {
    formato: FORMATO_CONTEXTO,
    versao: 1,
    geradoEm: agora,
    instrucoes: INSTRUCOES_IA,
    privacidade: { grupo: opcoes.grupo ? 'incluído' : 'omitido', notas: opcoes.notas ? 'incluídas' : 'omitidas', linksDeReserva: 'omitidos', capas: 'omitidas',
      lancamentos: 'só os totais', enderecos: 'incluídos' },
    regioes: catalogo.regions,
    catalogo: catalogo.items.map(i => ({ id: i.id, nome: i.name, regiao: i.region, prioridade: i.prio, esforco: i.effort,
      marcas: (i.flags || []).map(f => NOME_MARCA[f] || f), descricao: i.desc, lat: i.lat, lng: i.lng })),
    plano: p,
    resumoDosDias,
    custos,
    respostaEsperada: { formato: FORMATO_RESPOSTA, versao: 1, explicacao: 'texto curto', plano: { version: 1, days: '[dias no formato esquemaPlano.$defs.dia]' } },
    esquemaPlano: esquema,
  }
}
