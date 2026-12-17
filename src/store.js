// Estado compartilhado do app: catálogo, plano (dias e paradas), filtros e UI.
import { reactive, computed, watch, ref, nextTick } from 'vue'
import catalog from './data/locais.json'
import { proposal, makeStop, makeDay } from './data/proposta.js'
import { normalizarPlano, prepararPlano, prepararSalvo, ehProposta, copiaDoDia, paraExportar, temDadosProprios, novosAvisos, houvePerdas, soltarReferencias } from './lib/plano.js'
import { ErroPlano, versaoMaisNova } from './lib/versao.js'
import { COLORS, MODES } from './lib/constantes.js'
import { dayStats, hhmm, caminhadaDoDia, trechosReais } from './lib/calculos.js'
import { rotaGuardada, rotaAPe, versaoRotas } from './lib/rotas.js'
import { progressoDoDia } from './lib/progresso.js'
import { chaveFoto } from './lib/fotos.js'
import { migrarAndamento, fimsDoAndamento, durEfetiva, comChegada, comSaida, comPulo, comAjuste, comHorarios, novaDuracao } from './lib/andamento.js'
import { proximaData, rotuloData, diasEmOrdem } from './lib/datas.js'
import { lerSimulacao, agoraNY, indiceDoDia } from './lib/hoje.js'
import { storage } from './sync/index.js'
import { NOTA_MAX, proximoNaoAvaliado, classeDe, contarClasses } from './lib/curadoria.js'
import { CHAVE_EDITADO, lerVersoes, salvarVersao, compararPlanos, maisAntigo } from './lib/versoes.js'
import { isMobile } from './lib/useMobile.js'
import { nomeDaParada, criarAtividade, ehAtividade, fixoValido, ENDERECO_MAX } from './lib/atividades.js'
import { destinoDoDia, dentroDaArea } from './lib/destinos.js'
import { usarPlanoB, normalizarDurPlanoB } from './lib/planoB.js'
import { alertasDaViagem, DISPENSADOS_MAX } from './lib/alertas.js'
import { carregarDetalhes, detalhesDados, detalhesEstado } from './lib/detalhes.js'
import { custoDaViagem, custoDaParada } from './lib/custos.js'
import { lancamentosDasReservas, reservaAtiva, reservaDaParada, aplicarReserva, trocarLocalDaParada } from './lib/reservas.js'
import { atividadeDoEvento, posicaoPorHorario, sincronizarComEvento } from './lib/eventos.js'
import { normalizarLancamentos, refsDoPlano, ligacoesDeIngresso, totaisDeCustos, somaLancamentos, paradaDia, diaEfetivo, soltosAoTrocar } from './lib/lancamentos.js'

// ---------- catálogo ----------
export const items = catalog.items
export const regions = catalog.regions
export const regionKeys = Object.keys(regions).sort()
export const byId = Object.fromEntries(items.map(i => [i.id, i]))

export const color = i => COLORS[i % COLORS.length]
export const modeIcon = k => (MODES.find(m => m.k === k) || {}).icon || ''
export const cloneStop = item => makeStop(item.id)

// ---------- plano ----------
const saved = storage.load()
// plano guardado por uma versão mais nova do app (ex.: este aparelho abriu uma versão antiga em cache):
// não é aberto nem sobrescrito — o app avisa e não salva até a página ser atualizada
let bloqueioInicial = ''
// itens ignorados ao ler o plano salvo (ex.: data 2027-02-30 de um JSON editado à mão): o plano como
// estava vai para Versões antes de ser sobrescrito, e o app avisa (ver avisarAbertura)
let perdasNaAbertura = false
function planoInicial() {
  // a versão vem antes do formato: uma versão futura pode ter mudado "days" (e não pode ser sobrescrita)
  const nova = saved && typeof saved === 'object' ? versaoMaisNova(saved) : 0
  if (nova) {
    bloqueioInicial = `Este aparelho guarda um plano de uma versão mais nova do app (v${nova}). Atualize a página para abri-lo; até lá, nada é salvo.`
    return normalizarPlano(proposal(), byId)
  }
  if (!saved || !Array.isArray(saved.days)) return normalizarPlano(proposal(), byId)
  try {
    const { plano, perdas } = prepararSalvo(saved, byId)
    if (perdas) {
      perdasNaAbertura = true
      try { salvarVersao(localStorage, { em: new Date().toISOString(), motivo: 'antes de abrir (itens inválidos ignorados)', plano: saved }) } catch { /* sem espaço: segue */ }
    }
    plano.days = diasEmOrdem(plano.days) // antes da #42, trocar a data não mudava a ordem dos dias
    return plano
  } catch (e) {
    if (!(e instanceof ErroPlano)) throw e
    bloqueioInicial = `Este aparelho guarda um plano de uma versão mais nova do app (v${e.versao}). Atualize a página para abri-lo; até lá, nada é salvo.`
    return normalizarPlano(proposal(), byId)
  }
}
export const plan = reactive(planoInicial())
const lerVersoesLocais = () => { try { return lerVersoes(localStorage) } catch { return [] } }
export const versoes = ref(lerVersoesLocais())
// semEspaco: a última gravação falhou mesmo depois de liberar caches e cópias antigas (faixa com Exportar)
export const salvamento = reactive({ semEspaco: false })
let avisouPoucoEspaco = false // uma vez por sessão: com o navegador no limite, cada edição liberaria de novo
// immediate: grava já na abertura — senão a proposta inicial ganharia uids novos a cada
// carga até a 1ª edição, e as marcações de "Feito" (por uid) se perderiam
watch(plan, v => {
  if (bloqueioInicial) return
  const r = storage.save(v)
  if (!r) return
  if (r.liberou) {
    versoes.value = lerVersoesLocais()
    // o aviso espera o módulo terminar de carregar (na abertura, ui ainda não existe)
    if (r.ok && !avisouPoucoEspaco) {
      avisouPoucoEspaco = true
      queueMicrotask(() => notify('Pouco espaço no navegador: cópias antigas e dados temporários foram apagados para salvar o plano'))
    }
  }
  salvamento.semEspaco = !r.ok
}, { deep: true, immediate: true })

// Última alteração local do plano (para avisar quando um arquivo importado é mais antigo).
// A gravação da abertura não conta; ao importar vale o "exported" do arquivo.
let editadoForcado = null
watch(plan, () => {
  const em = editadoForcado || new Date().toISOString()
  editadoForcado = null
  try { localStorage.setItem(CHAVE_EDITADO, em) } catch { /* opcional */ }
}, { deep: true })

// ---------- cópias de segurança (antes de importar, proposta inicial, limpar e restaurar) ----------
const copiaDoPlano = () => JSON.parse(JSON.stringify(plan))
// Guarda uma cópia do plano atual e a devolve (para o Desfazer). Sem espaço no navegador,
// pergunta antes de seguir; null = a pessoa cancelou.
export function prepararTroca(motivo) {
  const copia = copiaDoPlano()
  let ok = false
  try { ok = salvarVersao(localStorage, { em: new Date().toISOString(), motivo, plano: copia }) } catch { ok = false }
  versoes.value = lerVersoesLocais()
  if (!ok && !confirm('Não consegui guardar uma cópia do plano atual (sem espaço no navegador). Continuar mesmo assim?')) return null
  return copia
}
// Volta um plano guardado (cópia ou versão), curadoria inclusive
export function restaurarPlano(p) { replacePlan(prepararPlano(p, byId), { keepActive: true }) }
const avisoComDesfazer = (msg, copia) => notify(msg, { rotulo: 'Desfazer', fn: () => restaurarPlano(copia) })
export const dataHora = iso => {
  const d = new Date(iso)
  if (isNaN(d)) return ''
  const z = n => String(n).padStart(2, '0')
  return `${z(d.getDate())}/${z(d.getMonth() + 1)} ${z(d.getHours())}:${z(d.getMinutes())}`
}
// Restaura a versão i; o plano escolhido é pego antes de guardar a cópia nova (que desloca a lista)
export function restaurarVersao(i) {
  const v = versoes.value[i]
  if (!v) return
  let escolhido
  const avisos = novosAvisos()
  // sem as referências que o app deixa penduradas para o Desfazer (não são itens inválidos)
  try { escolhido = prepararPlano(soltarReferencias(JSON.parse(JSON.stringify(v.plano))), byId, avisos) } catch (e) {
    notify(e instanceof ErroPlano ? e.message : 'Esta cópia está danificada e não pode ser restaurada')
    return
  }
  // cópia guardada com itens inválidos (ex.: a de "antes de abrir"): eles continuam fora ao restaurar
  const extra = houvePerdas(avisos) ? '\n\nAlguns itens desta cópia são inválidos e continuam fora. Para o arquivo como estava, use "Baixar".' : ''
  if (!confirm(`Restaurar a versão de ${dataHora(v.em)}? O plano atual vira uma cópia.${extra}`)) return
  const copia = prepararTroca('antes de restaurar')
  if (!copia) return
  replacePlan(escolhido, { keepActive: true })
  ui.showVersoes = false
  avisoComDesfazer('Versão restaurada', copia)
}

// ---------- UI ----------
const PREFS_KEY = 'nyc2027-prefs-v1'
function carregarPrefs() {
  const padrao = { fundoNeutro: false, mostrarCatalogo: false, trajetoRuas: false, larguraMapa: null } // colorido, como o mapa do projeto AIS; larguraMapa: PC (#40), null = padrão
  try { return { ...padrao, ...JSON.parse(localStorage.getItem(PREFS_KEY)) } } catch { return padrao }
}
export const ui = reactive({
  planoBloqueado: bloqueioInicial, // plano salvo é de uma versão mais nova do app (mensagem)
  active: 0,            // índice do dia em foco, ou 'all'
  mapaTodos: false,     // PC: mapa com todos os dias sem fechar o dia aberto (#40); não é guardado
  ajustesDia: false,    // PC: "Ajustes do dia" aberto (vale para todos os dias até fechar); não é guardado
  ficha: null,          // { localId, stopUid, foco } da ficha aberta, ou null
  focusSeq: 0,          // incrementa a cada seleção, para o mapa centralizar
  mapa: carregarPrefs(), // { fundoNeutro, mostrarCatalogo, trajetoRuas }, lembrado no aparelho
  tab: 'roteiro',       // aba no celular: 'locais' | 'roteiro'
  folha: 'meio',        // altura da folha do Roteiro: 'recolhida' | 'meio' | 'cheia'
  editarDia: null,      // índice do dia em edição (celular)
  menu: false,          // menu do cabeçalho no celular
  showImport: false,
  showVersoes: false,   // tela "Versões"
  pickFor: null,        // id do local que está escolhendo um dia ("+ dia")
  atividadePara: null,  // índice do dia que está escolhendo o tipo de atividade ("+ atividade")
  marcarNoMapa: null,   // uid da atividade cuja posição está sendo marcada com um toque no mapa
  indicadoresDia: null, // índice do dia com o painel de indicadores aberto
  indicadoresViagem: false, // painel de indicadores da viagem aberto
  grupo: false,         // tela do grupo da viagem aberta
  custos: false,        // tela dos custos da viagem aberta ('cambio': já no campo do câmbio)
  reserva: null,        // formulário da reserva de uma parada: { stopUid }
  reservas: false,      // lista das reservas da viagem aberta
  eventos: false,       // lista dos eventos do período aberta
  marcarEndereco: null, // endereço digitado no painel ao começar a marcar (vai junto com o ponto)
  fotoItem: null,       // local com a galeria aberta
  toast: '',
  toastAcao: null,      // { rotulo, fn } — ex.: Desfazer
  regioesRecolhidas: [], // grupos de região recolhidos na lista de locais
  arrastando: false,
  origemArraste: null,  // PC (#40): { diaUid, k } da parada sendo arrastada (o Desfazer de soltar numa linha recolhida)
  imprimir: false,      // modal de opções de impressão aberto
  impressao: { escopo: 'todos', dia: 0, mapa: false, ruas: false, notas: true }, // o que sai no papel (também no Ctrl+P)    // uma parada está sendo arrastada (trava a folha no celular)
})
// o mapa mostra todos os dias: visão "Todos" (celular, ou nenhum dia aberto no PC) ou o botão "Todos os dias no mapa" (PC)
export const verTodosNoMapa = computed(() => ui.active === 'all' || (!isMobile.value && ui.mapaTodos))

watch(() => ui.mapa, v => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(v)) } catch { /* opcional */ } }, { deep: true })

let toastTimer
export function notify(msg, acao = null) {
  ui.toast = msg
  ui.toastAcao = acao
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { ui.toast = ''; ui.toastAcao = null }, acao ? 6000 : 2200)
}
// plano salvo com itens ignorados na abertura: avisa, com atalho para Versões (onde está o plano como estava)
if (perdasNaAbertura) notify('Itens inválidos do plano salvo foram ignorados ao abrir. O plano como estava ficou em Versões.', { rotulo: 'Ver versões', fn: () => { ui.showVersoes = true } })
export function executarAcaoToast() {
  const a = ui.toastAcao
  ui.toast = ''; ui.toastAcao = null
  a?.fn()
}

// ---------- filtros ----------
// curadoria: classes escolhidas (OU entre elas); foraDoRoteiro: Imperdível/Quero ainda sem dia
export const filters = reactive({ q: '', regioes: [], prio: [], flags: [], effort: [], hideUsed: false, curadoria: [], foraDoRoteiro: false })
export const toggle = (arr, v) => { const k = arr.indexOf(v); k < 0 ? arr.push(v) : arr.splice(k, 1) }
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// dias em que cada local aparece
export const usage = computed(() => {
  const u = {}
  // atividades (sem id) não são locais do catálogo
  plan.days.forEach((d, i) => d.stops.forEach(s => { if (s.id) (u[s.id] = u[s.id] || []).push({ color: color(i), label: d.date }) }))
  return u
})
export const plannedCount = computed(() => Object.keys(usage.value).length)

export const filtered = computed(() => {
  const t = norm(filters.q.trim())
  return items.filter(i =>
    (!t || norm(i.name + ' ' + i.desc + ' ' + i.id).includes(t))
    && (!filters.regioes.length || filters.regioes.includes(i.region))
    && (!filters.prio.length || filters.prio.includes(i.prio))
    && (!filters.effort.length || filters.effort.includes(i.effort))
    && filters.flags.every(f => i.flags.includes(f))
    && (!filters.hideUsed || !usage.value[i.id])
    && (!filters.curadoria.length || filters.curadoria.includes(classeDe(plan.curadoria, i.id)))
    && (!filters.foraDoRoteiro || desejadoForaDoRoteiro(i.id)))
})
const desejadoForaDoRoteiro = id => ['imperdivel', 'quero'].includes(classeDe(plan.curadoria, id)) && !usage.value[id]
// contagens sobre o catálogo inteiro (não mudam com os outros filtros)
export const contagemCuradoria = computed(() => contarClasses(plan.curadoria, items.map(i => i.id)))
export const foraDoRoteiroCount = computed(() => items.filter(i => desejadoForaDoRoteiro(i.id)).length)
export const activeFilterCount = computed(() =>
  filters.regioes.length + filters.prio.length + filters.flags.length + filters.effort.length + (filters.hideUsed ? 1 : 0)
  + filters.curadoria.length + (filters.foraDoRoteiro ? 1 : 0))

export const groupedCatalog = computed(() => {
  const g = {}
  filtered.value.forEach(i => (g[i.region] = g[i.region] || []).push(i))
  return Object.keys(g).sort().map(r => ({ region: r, items: g[r] }))
})

export const stats = computed(() => plan.days.map(d => dayStats(d, byId, plan.limitesEsforco)))
// caminhada de cada dia pelas ruas onde a rota já está guardada (só para mostrar; horários e esforço
// seguem a estimativa). versaoRotas faz recalcular quando chega uma rota nova.
export const caminhadas = computed(() => { versaoRotas.value; return plan.days.map((d, i) => caminhadaDoDia(d, stats.value[i], byId, rotaGuardada)) })
// "Calcular pelas ruas": busca, uma a uma (fila de rotaAPe), as rotas a pé que faltam no dia. O estado
// fica por dia (uid), não no painel: fechar e abrir outro dia não mistura as buscas, e o mesmo dia não
// começa uma segunda busca enquanto a primeira não termina.
export const buscaRotas = reactive({}) // { [dayUid]: { emCurso, feitas, total, faltaram, terminou } }
export async function calcularPelasRuas(dayIdx) {
  const d = plan.days[dayIdx]
  if (!d || buscaRotas[d.uid]?.emCurso) return
  const faltam = trechosReais(d, stats.value[dayIdx], byId).filter(t => t.leg.mode === 'walk' && !rotaGuardada(t.a, t.b))
  buscaRotas[d.uid] = { emCurso: true, feitas: 0, total: faltam.length, faltaram: 0, terminou: false }
  const e = buscaRotas[d.uid]
  for (let k = 0; k < faltam.length; k++) {
    e.feitas = k
    if (!(await rotaAPe(faltam[k].a, faltam[k].b))) e.faltaram++
  }
  Object.assign(e, { feitas: faltam.length, emCurso: false, terminou: true })
}

// ---------- alertas do roteiro ----------
// detalhes turísticos baixados em segundo plano logo depois da abertura (dados, fora do JS inicial),
// para as regras que dependem deles; sem eles, valem só as regras do roteiro
// (estado compartilhado: qualquer carga bem-sucedida — ficha, painel — atualiza custos e alertas)
export const detalhesLocais = detalhesDados
export const estadoDetalhes = detalhesEstado
setTimeout(() => carregarDetalhes(), 1500)
export const alertas = computed(() => alertasDaViagem(plan.days, stats.value, byId, detalhesLocais.value, relogio.data, plan.grupo, plan.eventos))
// custos estimados dos ingressos (detalhes × perfil do grupo)
// (paradas com ingresso lançado saem da estimativa: o lançamento substitui)
// ingressos lançados por "dia|local" (valem para o local naquele dia, mesmo repetido ou movido)
// lançamentos da família + os que vêm do valor das reservas (derivados, não gravados)
export const todosLancamentos = computed(() => [...(plan.lancamentos || []), ...lancamentosDasReservas(plan.days, byId)])
const ligacoes = computed(() => ligacoesDeIngresso(plan.days, todosLancamentos.value))
const excluidas = computed(() => new Set(ligacoes.value.keys()))
const pDia = computed(() => paradaDia(plan.days))
// dia em que um lançamento conta (o da parada ligada, que pode ter mudado de dia)
export const diaDoLancamento = l => diaEfetivo(l, pDia.value)
export const custos = computed(() => custoDaViagem(plan.days, byId, detalhesLocais.value, plan.grupo, excluidas.value))
export const custoParada = (dayIdx, k) => custoDaParada(plan.days[dayIdx], k, byId, detalhesLocais.value, plan.grupo, excluidas.value)
// totais da família: estimativa automática + lançamentos
// lançamentos (em US$; real sem câmbio à parte) de um dia — ou da viagem inteira, sem filtro
export const lancamentosDoDia = dayUid => somaLancamentos(todosLancamentos.value, plan.cambio, l => diaDoLancamento(l) === dayUid)
export const lancamentosDaViagem = computed(() => somaLancamentos(todosLancamentos.value, plan.cambio))
// ingressos lançados para o local desta parada neste dia (substituem a estimativa na ficha)
export function ingressosDaParada(dayIdx, k) {
  const d = plan.days[dayIdx], s = d?.stops[k]
  return s ? ligacoes.value.get(`${d.uid}|${s.id}`) || [] : []
}
export const totaisCustos = computed(() => totaisDeCustos({ days: plan.days, lancamentos: todosLancamentos.value, custosAuto: custos.value, grupo: plan.grupo, cambio: plan.cambio }))
const dispensados = computed(() => new Set(plan.alertasDispensados || []))
export const alertasDoDia = i => (alertas.value[i] || []).filter(a => !dispensados.value.has(a.chave))
export const dispensadosDoDia = i => (alertas.value[i] || []).filter(a => dispensados.value.has(a.chave))
// ficam as 500 mais recentes; as chaves de dias/paradas/eventos apagados saem ao abrir o plano
// (normalizarPlano), não aqui: o Desfazer de uma remoção traz de volta os alertas dispensados dela
export function dispensarAlerta(chave) {
  const l = plan.alertasDispensados || []
  if (!l.includes(chave)) plan.alertasDispensados = [...l, chave].slice(-DISPENSADOS_MAX)
}
export function restaurarAlerta(chave) {
  const l = (plan.alertasDispensados || []).filter(k => k !== chave)
  if (l.length) plan.alertasDispensados = l
  else delete plan.alertasDispensados
}
export const selId = computed(() => ui.ficha?.localId ?? null)
export const sel = computed(() => selId.value && byId[selId.value])

// ---------- ações ----------
// Ficha do local: aberta pela lista/pin (só localId) ou por uma parada (stopUid).
// A parada é localizada pelo uid, então o mesmo local repetido no dia não se confunde.
export function abrirFicha(localId, stopUid = null, foco = null) {
  ui.ficha = { localId, stopUid, foco }
  // aberta por uma parada: o mapa passa a mostrar o dia dela (exceto na visão "Todos")
  const pos = localizarParada(stopUid)
  if (pos && !verTodosNoMapa.value) ui.active = pos.dayIdx
  ui.focusSeq++
}
export function fecharFicha() { ui.ficha = null }
// ficha de uma atividade cuja parada sumiu (dia removido, limpar, importar, Desfazer…): fecha, em vez
// de deixar a folha/painel em branco (a ficha de um local segue mostrando o local)
watch(() => Boolean(ui.ficha && !ui.ficha.localId && ui.ficha.stopUid && !localizarParada(ui.ficha.stopUid)), sumiu => { if (sumiu) fecharFicha() })
// grava (ou tira, com nova = null) a reserva de uma parada, mantendo o horário fixo em acordo:
// o fixo que vinha da reserva antiga sai; uma reserva ativa com horário define o fixo
export function definirReserva(stopUid, nova) {
  const p = localizarParada(stopUid)
  if (!p) return
  aplicarReserva(plan.days[p.dayIdx].stops[p.stopIdx], nova)
}
// troca o local da parada (plano B e o Desfazer dele) mantendo o horário fixo em acordo com a reserva
// que passa a valer: a do local que sai deixa de mandar; a do local que entra (se houver) volta a mandar
const trocarLocal = trocarLocalDaParada
// necessidade de reserva segundo os detalhes turísticos (obrigatoria · recomendada · nao_necessaria) ou null
export function necessidadeDosDetalhes(s) {
  const t = s?.id && detalhesLocais.value?.[s.id]?.reserva?.valor?.tipo
  return ['obrigatoria', 'recomendada', 'nao_necessaria'].includes(t) ? t : null
}

export function localizarParada(stopUid) {
  if (!stopUid) return null
  for (let dayIdx = 0; dayIdx < plan.days.length; dayIdx++) {
    const stopIdx = plan.days[dayIdx].stops.findIndex(s => s.uid === stopUid)
    if (stopIdx >= 0) return { dayIdx, stopIdx }
  }
  return null
}
export function setActive(i) { ui.active = i }
// PC (#40): abrir um dia pela pilha; quem abre outro dia quer ver o caminho dele (desliga "Todos os dias no mapa")
export function abrirDiaPc(i) { ui.active = i; ui.mapaTodos = false }

// manterAberto (PC): adicionar a outro dia sem fechar o dia em que se está trabalhando
export function addTo(i, id, { manterAberto = false } = {}) {
  plan.days[i].stops.push(makeStop(id))
  if (!manterAberto) ui.active = i
  notify(`${byId[id].name} → ${plan.days[i].date}`)
}

// Atividade própria (refeição, descanso, check-in…) no fim do dia; depois pode ser arrastada
export function addAtividade(dayIdx, tipo) {
  const s = criarAtividade(tipo)
  const dia = plan.days[dayIdx]
  if (!s || !dia) return
  dia.stops.push(s)
  ui.active = dayIdx
  notify(`${s.atividade.titulo} → ${dia.date}`)
}

// Evento do período num dia, como atividade "Evento" (título, horário fixo, reserva pendente…):
// com horário, entra na ordem do dia (antes da 1ª parada que começa depois); sem, no fim
export function incluirEvento(eventoUid, dayIdx) {
  const ev = (plan.eventos || []).find(e => e.uid === eventoUid)
  const dia = plan.days[dayIdx]
  if (!ev || !dia) return
  const jaEstava = noRoteiro(eventoUid) // incluir de novo é permitido (dois dias de festival), mas avisado
  const k = posicaoPorHorario(dia, stats.value[dayIdx], ev.horario)
  const s = atividadeDoEvento(ev)
  const ativoAntes = ui.active // o Desfazer volta ao dia em que se estava
  dia.stops.splice(k, 0, s)
  ui.active = dayIdx
  notify(`${ev.nome} → ${dia.date}${ev.horario ? ` (${ev.horario}, na ordem do dia)` : ' (no fim do dia)'}${jaEstava.length ? ` · já estava em ${jaEstava.join(', ')}` : ''}`, { rotulo: 'Desfazer', fn: () => {
    const p = localizarParada(s.uid)
    if (p) plan.days[p.dayIdx].stops.splice(p.stopIdx, 1)
    ui.active = ativoAntes
  } })
}
// evento editado: as atividades ligadas a ele acompanham (no que não foi mudado à mão)
export function atualizarAtividadesDoEvento(antigo, novo) {
  for (const d of plan.days) for (const s of d.stops) {
    if (s.evento !== antigo.uid || !s.atividade) continue
    const r = reservaDaParada(s)
    sincronizarComEvento(s, antigo, novo, Boolean(reservaAtiva(r) && r.horario))
  }
}
// quantas atividades do roteiro estão ligadas a um evento, e em que dias
export function noRoteiro(eventoUid) {
  return plan.days.map((d, i) => (d.stops.some(s => s.evento === eventoUid) ? d.date || `Dia ${i + 1}` : null)).filter(Boolean)
}
export const atividadesDoEvento = eventoUid => plan.days.reduce((n, d) => n + d.stops.filter(s => s.evento === eventoUid).length, 0)

// Posição de uma atividade "num endereço": só dentro da área do destino do dia, nunca inventada
// (vem de coordenadas coladas, de um resultado escolhido na busca ou de um toque no mapa).
// O endereço acompanha a posição: o informado junto com ela, ou nenhum (um endereço antigo não
// pode ficar ao lado de outro ponto). false = recusada (fora da área), com aviso.
const seisCasas = x => Math.round(Number(x) * 1e6) / 1e6
export function definirPosicao(stopUid, p, endereco) {
  const lugar = localizarParada(stopUid)
  if (!lugar) return false
  const dia = plan.days[lugar.dayIdx]
  const s = dia.stops[lugar.stopIdx]
  if (!ehAtividade(s)) return false
  const destino = destinoDoDia(dia)
  const pos = { lat: seisCasas(p?.lat), lng: seisCasas(p?.lng) }
  if (!dentroDaArea(pos, destino.area)) {
    notify(`Fora da área de ${destino.nome} (destino deste dia)`)
    return false
  }
  s.atividade.pos = pos
  s.atividade.onde = 'local'
  const texto = typeof endereco === 'string' ? endereco.trim().slice(0, ENDERECO_MAX) : ''
  if (texto) s.atividade.endereco = texto
  else delete s.atividade.endereco
  if (ui.marcarNoMapa === stopUid) pararMarcacao()
  return true
}

// Modo "Marcar no mapa": termina ao gravar, ao cancelar ou quando a atividade dele sai da tela
export function pararMarcacao() {
  ui.marcarNoMapa = null
  ui.marcarEndereco = null
  if (isMobile.value) ui.folha = 'meio'
}
watch(() => ui.ficha?.stopUid, uid => { if (ui.marcarNoMapa && uid !== ui.marcarNoMapa) pararMarcacao() })

// Plano B (chuva/cansaço) de uma parada de local do catálogo; id null tira
export function definirPlanoB(stopUid, motivo, id) {
  const p = localizarParada(stopUid)
  if (!p) return
  const s = plan.days[p.dayIdx].stops[p.stopIdx]
  if (ehAtividade(s)) return
  const pb = { ...(s.planoB || {}) }
  if (id && byId[id] && id !== s.id) pb[motivo] = id
  else delete pb[motivo]
  if (Object.keys(pb).length) s.planoB = pb
  else delete s.planoB
  const dp = normalizarDurPlanoB(s.durPlanoB, s.planoB, byId)
  if (dp) s.durPlanoB = dp
  else delete s.durPlanoB
}
// Usa o plano B: a parada vira o local alternativo (o original fica como plano B de volta), com Desfazer
export function aplicarPlanoB(stopUid, motivo) {
  const p = localizarParada(stopUid)
  // parada com chegada ou saída marcada não troca de local: o andamento é da parada e passaria para o
  // local alternativo; pulo e duração ajustada eram do local que sai e saem com ele (o Desfazer devolve)
  const m = andamento[stopUid]
  if (!p || m?.inicio || m?.fim) return
  const s = plan.days[p.dayIdx].stops[p.stopIdx]
  const novo = usarPlanoB(s, motivo, byId)
  if (!novo) return
  const antes = { id: s.id, dur: s.dur, planoB: { ...s.planoB }, durPlanoB: s.durPlanoB ? { ...s.durPlanoB } : undefined }
  const modoAntes = s.mode
  const nomeOriginal = byId[s.id].name
  const aplicar = trocarLocal
  aplicar(s, novo)
  // o transporte escolhido à mão era para chegar ao local que saiu: a alternativa volta ao automático
  if (modoAntes && modoAntes !== 'auto') s.mode = 'auto'
  if (m) trocarAndamento(comAjuste(comPulo(andamento, stopUid, false), stopUid, 0))
  // a ficha aberta nesta parada passa a mostrar o novo local
  const fichaSegue = localId => { if (ui.ficha?.stopUid === stopUid) ui.ficha = { ...ui.ficha, localId } }
  fichaSegue(novo.id)
  ui.focusSeq++ // o mapa vai até o novo local
  notify(`Plano B: ${byId[novo.id].name} no lugar de ${nomeOriginal}`, {
    rotulo: 'Desfazer',
    fn: () => {
      const q = localizarParada(stopUid)
      if (!q) return
      const sq = plan.days[q.dayIdx].stops[q.stopIdx]
      aplicar(sq, antes)
      if (modoAntes !== undefined) sq.mode = modoAntes
      if (m) andamento[stopUid] = { ...m }
      fichaSegue(antes.id)
      ui.focusSeq++
    },
  })
}

// Move uma parada para o fim de outro dia (alternativa ao arrastar, no celular)
export function moveStop(from, idx, to) {
  if (from === to) return
  const [s] = plan.days[from].stops.splice(idx, 1)
  if (!s) return
  plan.days[to].stops.push(s)
  notify(`${nomeDaParada(s, byId)} → ${plan.days[to].date}`)
}

// Tira a parada do dia, com "Desfazer" no aviso (apagar com um toque é fácil de errar)
export function tirarParada(dayIdx, stopIdx) {
  const dia = plan.days[dayIdx]
  const [s] = dia.stops.splice(stopIdx, 1)
  if (!s) return
  if (ui.ficha?.stopUid === s.uid) fecharFicha()
  notify(`${nomeDaParada(s, byId)} saiu de ${dia.date}`, {
    rotulo: 'Desfazer',
    fn: () => { const d = plan.days.find(x => x.uid === dia.uid); if (d) d.stops.splice(Math.min(stopIdx, d.stops.length), 0, s) },
  })
}

// Folga entre atividades do dia (min), escolhida numa lista; 0 tira o campo (comportamento de antes)
export const FOLGAS = [0, 5, 10, 15, 20, 30]
// opções da folga: as padrão mais o valor atual (um plano importado pode trazer, p. ex., 45)
export const opcoesFolga = atual => [...new Set([...FOLGAS, Number(atual) || 0])].sort((a, b) => a - b)
export function definirFolga(dia, valor) {
  const m = Number(valor)
  if (m > 0) dia.folga = m
  else delete dia.folga
}

export function addDay() {
  const n = plan.days.length
  // dia novo já com a data seguinte à última do plano (padrão "DD/MM ddd"); sem datas, "Dia N"
  plan.days.push(makeDay(proximaData(plan.days) || 'Dia ' + (n + 1), '', []))
  ui.active = n
}

export function definirDataDia(dia, iso) { const r = rotuloData(iso); if (r) dia.date = r }
// Dias em ordem de data depois de mudar uma data (#42): o dia aberto e a janela do dia seguem o mesmo dia,
// não o índice. true se a ordem mudou.
export function porDiasEmOrdem() {
  const ordem = diasEmOrdem(plan.days)
  if (ordem.every((d, i) => d.uid === plan.days[i].uid)) return false
  const abertos = ['active', 'editarDia', 'indicadoresDia'].map(k => [k, plan.days[ui[k]]?.uid]).filter(([, uid]) => uid)
  plan.days.splice(0, plan.days.length, ...ordem)
  for (const [k, uid] of abertos) ui[k] = plan.days.findIndex(d => d.uid === uid)
  notify('Dias reordenados pela data')
  return true
}

// Parada de mesma posição em outro dia (cópia ↔ original); null se não houver
function paradaCorrespondente(de, para, stopUid) {
  const k = de.stops.findIndex(s => s.uid === stopUid)
  return k >= 0 ? para.stops[k]?.uid ?? null : null
}

// Cenário alternativo: cópia independente do dia logo depois dele, com Desfazer.
// O app passa a mostrar a cópia; uma ficha aberta numa parada do original passa para a cópia
// (senão a pessoa editaria o original achando que mexe no cenário).
export function duplicarDia(i) {
  const original = plan.days[i]
  if (!original) return
  const copia = copiaDoDia(original)
  plan.days.splice(i + 1, 0, copia)
  ui.active = i + 1
  const naCopia = ui.ficha?.stopUid && paradaCorrespondente(original, copia, ui.ficha.stopUid)
  if (naCopia) ui.ficha = { ...ui.ficha, stopUid: naCopia }
  notify('Dia duplicado', { rotulo: 'Desfazer', fn: () => desfazerDuplicacao(original.uid, copia.uid) })
}
function desfazerDuplicacao(origUid, copiaUid) {
  const k = plan.days.findIndex(d => d.uid === copiaUid)
  if (k < 0) return
  const orig = plan.days.find(d => d.uid === origUid)
  // ficha numa parada da cópia volta à mesma parada do original (ou fecha)
  if (ui.ficha?.stopUid && plan.days[k].stops.some(s => s.uid === ui.ficha.stopUid)) {
    const volta = orig && paradaCorrespondente(plan.days[k], orig, ui.ficha.stopUid)
    if (volta) ui.ficha = { ...ui.ficha, stopUid: volta }
    else fecharFicha()
  }
  const ativo = ui.active
  plan.days.splice(k, 1)
  // volta ao dia em que estava: a cópia aberta → o original; um dia depois dela → um índice antes
  if (ativo === k) {
    const j = plan.days.findIndex(d => d.uid === origUid)
    ui.active = j >= 0 ? j : Math.min(k, plan.days.length - 1)
  } else if (typeof ativo === 'number' && ativo > k) ui.active = ativo - 1
}

export function removeDay(i) {
  const d = plan.days[i]
  const nome = d.date || `Dia ${i + 1}`
  if (d.stops.length && !confirm(`Remover o dia ${nome}${d.title ? ` («${d.title}»)` : ''} e as paradas dele?`)) return
  const [tirado] = plan.days.splice(i, 1)
  // a tela continua no dia em que estava (um dia depois do removido sobe um índice)
  const ativo = ui.active
  if (!plan.days.length) ui.active = 'all'
  else if (typeof ativo === 'number' && ativo > i) ui.active = ativo - 1
  else if (ativo === i) ui.active = Math.min(i, plan.days.length - 1)
  notify(`Dia ${nome} removido`, { rotulo: 'Desfazer', fn: () => {
    const k = Math.min(i, plan.days.length)
    plan.days.splice(k, 0, tirado)
    // estava no dia removido: volta a ele; um dia depois dele volta ao índice de antes; "Todos" continua
    const a = ui.active
    if (ativo === i) ui.active = k
    else if (typeof a === 'number' && a >= k) ui.active = a + 1
  } })
}

// manterCuradoria: "Proposta inicial" troca só os dias; importar substitui tudo
function replacePlan(p, { keepActive = false, manterCuradoria = false } = {}) {
  plan.days.splice(0, plan.days.length, ...diasEmOrdem(p.days))
  plan.covers = p.covers || {}
  if (!manterCuradoria) {
    // o plano inteiro segue o arquivo/cópia, inclusive campos que esta versão do app não conhece
    // (a "Proposta inicial" troca só os dias e as capas); "exported" é do arquivo, não do plano
    for (const k of Object.keys(plan)) if (k !== 'days' && k !== 'covers' && !(k in p)) delete plan[k]
    for (const [k, v] of Object.entries(p)) if (k !== 'days' && k !== 'covers' && k !== 'exported') plan[k] = v
    if (!plan.curadoria) plan.curadoria = {}
  }
  // "Proposta inicial" troca os dias: lançamentos perdem o dia/parada que sumiu (viram da viagem inteira)
  const lancs = normalizarLancamentos(plan.lancamentos, refsDoPlano(plan.days, plan.grupo))
  if (lancs) plan.lancamentos = lancs
  else delete plan.lancamentos
  if (!keepActive) ui.active = diaHojeIdx.value >= 0 ? diaHojeIdx.value : 0 // durante a viagem, o dia de hoje
  else if (ui.active !== 'all' && ui.active >= plan.days.length) ui.active = plan.days.length ? plan.days.length - 1 : 'all'
}

export function resetPlan() {
  const nova = normalizarPlano(proposal(), byId)
  // os dias da proposta são outros: lançamento ligado a um dia ou parada passa a valer para a viagem inteira
  const { soltos } = soltosAoTrocar(plan.lancamentos, plan.days, nova.days)
  const aviso = soltos ? `\n\n${soltos === 1 ? '1 lançamento de custo ligado a um dia ou parada passa' : `${soltos} lançamentos de custo ligados a dias ou paradas passam`} a valer para a viagem inteira.` : ''
  if (!confirm('Substituir o plano atual pela proposta inicial do roteiro?' + aviso)) return
  const copia = prepararTroca('antes da proposta inicial')
  if (!copia) return
  replacePlan(nova, { manterCuradoria: true })
  avisoComDesfazer('Proposta inicial aplicada', copia)
}
export function clearPlan() {
  if (!confirm('Esvaziar todos os dias?')) return
  const copia = prepararTroca('antes de limpar')
  if (!copia) return
  plan.days.forEach(d => d.stops.splice(0))
  avisoComDesfazer('Dias esvaziados', copia)
}

// ---------- Exportar / Importar (compartilhamento via OneDrive) ----------
export async function exportJson() {
  const name = 'nyc2027-plano-' + new Date().toISOString().slice(0, 10) + '.json'
  return baixarArquivo(name, JSON.stringify(paraExportar(plan, new Date().toISOString()), null, 2), 'Plano NYC 2027')
}
// Resumo dos dias e totais dos custos para o contexto para IA (o resto vem do plano e do catálogo).
// Sem o grupo (grupo: false), os alertas são refeitos sem o perfil: a restrição de idade/altura não
// pode levar a idade ou a altura de ninguém
export function dadosParaContexto({ grupo = false } = {}) {
  const todos = grupo ? alertas.value : alertasDaViagem(plan.days, stats.value, byId, detalhesLocais.value, relogio.data, undefined, plan.eventos)
  const resumoDosDias = plan.days.map((d, i) => {
    const st = stats.value[i]
    const doDia = (todos[i] || []).filter(a => !dispensados.value.has(a.chave))
    return { uid: d.uid, data: d.date, tema: d.title, saida: d.start, fim: st.end || null, kmAPe: Math.round(st.walkKm * 10) / 10,
      esforco: st.level.label || null, alertas: doDia.map(a => `${a.titulo}: ${a.motivo}`) }
  })
  const t = totaisCustos.value
  const custos = { usd: Math.round(t.usd * 100) / 100, brlSemCambio: t.brlSemCambio, incompleto: t.incompleto,
    porCategoria: t.porCategoria.map(c => ({ categoria: c.rotulo, usd: Math.round(c.usd * 100) / 100, brlSemCambio: c.brlSemCambio, estimado: c.estimado })) }
  return { resumoDosDias, custos }
}
// Baixa um arquivo de texto (no celular, pela folha de compartilhamento: salvar no OneDrive, enviar…)
export async function baixarArquivo(name, text, titulo) {
  // No celular, a folha de compartilhamento permite salvar direto no app do OneDrive
  if (isMobile.value && navigator.canShare) {
    const file = new File([text], name, { type: 'application/json' })
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: titulo || name }); return } catch (e) { if (e.name === 'AbortError') return }
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// ---------- impressão ----------
// Imprime com as opções escolhidas; com mapa, espera os tiles de cada mapa carregarem antes
const PADRAO_IMPRESSAO = { escopo: 'todos', dia: 0, mapa: false, ruas: false, notas: true }
let aguardando = null
export function mapaImpressaoPronto(dayUid) {
  if (!aguardando) return
  aguardando.delete(dayUid)
  if (!aguardando.size) { aguardando = null; dispararImpressao() }
}
// o mapa da impressão não carregou (sem rede e sem cache): imprime sem os mapas, avisando
export function mapaImpressaoFalhou() {
  if (!aguardando) return
  aguardando = null
  ui.impressao.mapa = false
  notify('Não foi possível carregar os mapas: a impressão sai sem eles')
  dispararImpressao()
}
function dispararImpressao() {
  window.addEventListener('afterprint', () => { Object.assign(ui.impressao, PADRAO_IMPRESSAO) }, { once: true })
  setTimeout(() => window.print(), 50)
}
export function imprimir(opcoes) {
  Object.assign(ui.impressao, opcoes)
  if (!opcoes.mapa) { dispararImpressao(); return }
  notify(opcoes.ruas ? 'Preparando a impressão (mapas e rotas a pé)…' : 'Preparando a impressão (mapas)…')
  const dias = plan.days.filter((d, i) => opcoes.escopo === 'todos' || i === opcoes.dia)
  aguardando = new Set(dias.map(d => d.uid))
}

// ---------- modo Agora (durante a viagem) ----------
// Relógio em America/New_York; ?hoje=AAAA-MM-DD&hora=HH:MM simula para testar antes da viagem
const sim = lerSimulacao(location.search)
export const relogio = reactive(agoraNY(sim))
const atualizarRelogio = () => Object.assign(relogio, agoraNY(sim))
if (!sim) {
  setInterval(atualizarRelogio, 30000)
  // app aberto em segundo plano (PWA): ao voltar, o relógio é atualizado na hora
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') atualizarRelogio() })
}
export const diaHojeIdx = computed(() => indiceDoDia(plan.days, relogio.data))

// Andamento do dia (chegada, saída, pulo, duração ajustada — ver lib/andamento.js) fica só neste aparelho,
// fora do JSON compartilhado (decisão do dono). A chave antiga, só com os "Feito" ({ uid: 'HH:MM' }),
// continua sendo gravada: um app antigo em cache ainda a lê. Na simulação (?hoje=) as marcações ficam em
// chaves separadas, para não contaminar a viagem real.
const ANDAMENTO_KEY = sim ? 'nyc2027-andamento-sim-v1' : 'nyc2027-andamento-v1'
const PROGRESS_KEY = sim ? 'nyc2027-progress-sim-v1' : 'nyc2027-progress-v1'
const lerChave = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
export const andamento = reactive(migrarAndamento(lerChave(ANDAMENTO_KEY), lerChave(PROGRESS_KEY)))
// immediate: na 1ª abertura depois da atualização, a chave nova nasce com os "Feito" da antiga
watch(andamento, v => {
  try { localStorage.setItem(ANDAMENTO_KEY, JSON.stringify(v)); localStorage.setItem(PROGRESS_KEY, JSON.stringify(fimsDoAndamento(v))) } catch { /* opcional */ }
}, { deep: true, immediate: true })
export const marcaDe = stopUid => andamento[stopUid]
function trocarAndamento(novo) {
  for (const k of Object.keys(andamento)) delete andamento[k]
  Object.assign(andamento, novo)
}
const copiaAndamento = () => JSON.parse(JSON.stringify(andamento))
// aplica um andamento novo com aviso e Desfazer (volta exatamente ao de antes)
function mudarAndamento(msg, novo) {
  const antes = copiaAndamento()
  trocarAndamento(novo)
  notify(msg, { rotulo: 'Desfazer', fn: () => trocarAndamento(antes) })
}
// parada pelo uid, com o dia e o nome (para os avisos); null se sumiu
function paradaDoAndamento(stopUid) {
  const pos = localizarParada(stopUid)
  if (!pos) return null
  const day = plan.days[pos.dayIdx]
  return { ...pos, day, stop: day.stops[pos.stopIdx], nome: nomeDaParada(day.stops[pos.stopIdx], byId) }
}
const horaAgora = () => { atualizarRelogio(); return hhmm(relogio.minutos) }

// Chegada e saída marcam também as anteriores do dia ainda sem marca (se está aqui, já passou por elas)
export function marcarChegada(stopUid) {
  const p = paradaDoAndamento(stopUid)
  if (!p) return
  const hora = horaAgora()
  mudarAndamento(`Chegada em ${p.nome} às ${hora}`, comChegada(andamento, p.day, p.stopIdx, hora))
}
export function marcarFeito(stopUid) {
  const p = paradaDoAndamento(stopUid)
  if (!p) return
  const hora = horaAgora()
  // sem chegada marcada, vale o início previsto (já ajustado ao que aconteceu)
  const ini = progressoDe(p.dayIdx)?.paradas[p.stopIdx]?.ini
  mudarAndamento(`${p.nome}: feito às ${hora}`, comSaida(andamento, p.day, p.stopIdx, hora, Number.isFinite(ini) ? hhmm(ini) : ''))
}
export function pularParada(stopUid) {
  const p = paradaDoAndamento(stopUid)
  if (p) mudarAndamento(`${p.nome} pulada`, comPulo(andamento, stopUid, true))
}
export function voltarParada(stopUid) {
  const p = paradaDoAndamento(stopUid)
  if (p) mudarAndamento(`${p.nome} de volta ao dia`, comPulo(andamento, stopUid, false))
}
// duração ajustada só no aparelho: diferença sobre a do plano, com a duração efetiva entre 5 e 600 min
export function ajustarDuracao(stopUid, delta) {
  const p = paradaDoAndamento(stopUid)
  if (!p) return
  const dur = Number(p.stop.dur) || 0
  const ajuste = andamento[stopUid]?.ajuste || 0
  const nova = novaDuracao(dur, ajuste, delta)
  if (nova === (ajuste ? durEfetiva(dur, ajuste) : dur)) return // −15 numa parada de 0 min: nada muda
  mudarAndamento(`${p.nome}: ${nova} min`, comAjuste(andamento, stopUid, nova - dur))
}
export function voltarAoPrevisto(stopUid) {
  const p = paradaDoAndamento(stopUid)
  if (p) mudarAndamento(`${p.nome}: duração prevista (${Number(p.stop.dur) || 0} min)`, comAjuste(andamento, stopUid, 0))
}
// Corrige chegada/saída à mão (vazio apaga); true ou a mensagem do que está errado (nada é gravado)
export function corrigirHorarios(stopUid, { inicio = '', fim = '' }) {
  if (!paradaDoAndamento(stopUid)) return 'Esta parada não está mais no roteiro.'
  if ((inicio && !fixoValido(inicio)) || (fim && !fixoValido(fim))) return 'Hora inválida: use HH:MM.'
  if (inicio && fim && fim < inicio) return 'A saída não pode ser antes da chegada.'
  trocarAndamento(comHorarios(andamento, stopUid, { inicio, fim }))
  return true
}
// desfaz o "Feito" (só a saída; a chegada fica), com aviso e Desfazer
export function desfazerFeito(stopUid) {
  const p = paradaDoAndamento(stopUid)
  if (p) mudarAndamento(`${p.nome}: saída desfeita`, comHorarios(andamento, stopUid, { inicio: andamento[stopUid]?.inicio || '', fim: '' }))
}
// parada que muda de dia perde o andamento (pulo, ajuste, chegada e saída eram do dia de onde saiu)
const diaDaParada = () => Object.fromEntries(plan.days.flatMap(d => d.stops.map(s => [s.uid, d.uid])))
watch(diaDaParada, (novo, antigo) => {
  for (const uid of Object.keys(andamento)) if (antigo[uid] && novo[uid] && antigo[uid] !== novo[uid]) delete andamento[uid]
})
export const ehHojeNaViagem = dayIdx => dayIdx === diaHojeIdx.value

// Progresso só existe para o dia de hoje
export function progressoDe(dayIdx) {
  if (dayIdx !== diaHojeIdx.value || !plan.days[dayIdx]) return null
  return progressoDoDia(plan.days[dayIdx], stats.value[dayIdx], andamento, relogio.minutos, d => dayStats(d, byId, plan.limitesEsforco))
}

// Durante a viagem o app abre no dia de hoje, na aba Roteiro — e acompanha a virada do dia
if (diaHojeIdx.value >= 0) { ui.active = diaHojeIdx.value; ui.tab = 'roteiro' }
// pelo uid do dia de hoje, não pelo índice: duplicar ou remover um dia anterior muda o índice, mas a
// tela deve ficar onde a pessoa está (a virada do dia, importar e trocar a data levam ao novo "hoje")
watch(() => plan.days[diaHojeIdx.value]?.uid, u => { if (u) ui.active = diaHojeIdx.value })

// ---------- app instalado (tela inicial) ----------
// No iPhone o app instalado tem armazenamento próprio, separado do Safari: abre só com a proposta.
const AVISO_KEY = 'nyc2027-aviso-importar-v1'
const instalado = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
export const avisoImportar = reactive({ dispensado: (() => { try { return localStorage.getItem(AVISO_KEY) === '1' } catch { return false } })() })
// só quando nada foi feito aqui: com avaliações, grupo, lançamentos ou eventos, importar substituiria isso
export const mostrarAvisoImportar = computed(() => instalado && !avisoImportar.dispensado && ehProposta(plan, proposal()) && !temDadosProprios(plan))
export function dispensarAvisoImportar() {
  avisoImportar.dispensado = true
  try { localStorage.setItem(AVISO_KEY, '1') } catch { /* opcional */ }
}

// ---------- capas ----------
// Capa escolhida na galeria; vai no JSON exportado, então a família vê a mesma foto
export function definirCapa(localId, capa) { plan.covers[localId] = capa }
// "Voltar à capa automática": tira a escolha manual (#20)
export function voltarCapaAutomatica(localId) { delete plan.covers[localId] }
// Fotos marcadas como "não é deste local" (#20), no plano compartilhado (como a capa escolhida)
// "Reexibir fotos escondidas": devolve todas as fotos escondidas do local, com Desfazer
export function reexibirFotos(localId) {
  const antes = plan.fotosOcultas?.[localId]
  if (!antes) return
  delete plan.fotosOcultas[localId]
  if (!Object.keys(plan.fotosOcultas).length) delete plan.fotosOcultas
  notify('Fotos escondidas de volta', { rotulo: 'Desfazer', fn: () => { if (!plan.fotosOcultas) plan.fotosOcultas = {}; plan.fotosOcultas[localId] = antes } })
}
export const fotoOculta = (localId, url) => (plan.fotosOcultas?.[localId] || []).includes(chaveFoto(url))
export function esconderFoto(localId, url) {
  const k = chaveFoto(url)
  if (!k || fotoOculta(localId, url)) return
  const antes = { lista: plan.fotosOcultas?.[localId], capa: plan.covers[localId] }
  if (!plan.fotosOcultas) plan.fotosOcultas = {}
  plan.fotosOcultas[localId] = [...(antes.lista || []), k].slice(-30)
  if (antes.capa && chaveFoto(antes.capa.big) === k) delete plan.covers[localId] // a capa era a foto errada
  notify('Foto escondida neste local', { rotulo: 'Desfazer', fn: () => {
    if (antes.lista) plan.fotosOcultas[localId] = antes.lista
    else { delete plan.fotosOcultas[localId]; if (!Object.keys(plan.fotosOcultas).length) delete plan.fotosOcultas }
    if (antes.capa) plan.covers[localId] = antes.capa
  } })
}
export const capaEscolhida = localId => plan.covers?.[localId] || null

// ---------- curadoria (classificação pessoal de cada local) ----------
function entradaCuradoria(id) { return (plan.curadoria[id] = plan.curadoria[id] || {}) }
function limparEntrada(id) { if (plan.curadoria[id] && !Object.keys(plan.curadoria[id]).length) delete plan.curadoria[id] }
// escolher a classe já marcada volta para "não avaliado" (a nota fica)
export function classificar(id, classe) {
  const e = entradaCuradoria(id)
  if (e.c === classe) delete e.c
  else e.c = classe
  limparEntrada(id)
}
export function anotar(id, nota) {
  const e = entradaCuradoria(id)
  const t = String(nota ?? '').slice(0, NOTA_MAX)
  if (t.trim()) e.nota = t
  else delete e.nota
  limparEntrada(id)
}
export function irParaProximoNaoAvaliado(atualId) {
  // na ordem em que a lista aparece (por região, como na tela)
  const id = proximoNaoAvaliado(groupedCatalog.value.flatMap(g => g.items.map(i => i.id)), plan.curadoria, atualId)
  if (id) abrirFicha(id)
  else notify('Nenhum outro local não avaliado na lista')
}

// Importa o plano lido (lerPlano); false se ele não serve ou se a pessoa cancelou
// Devolve false se a pessoa cancelou (sem espaço para a cópia)
// lido: resultado de lerPlano (src/lib/validacao.js, carregado com a janela de importação)
// Última importação ({ em, arquivo: exported do arquivo ou null }) e última alteração, para a janela de
// importação e Versões (#15)
export const CHAVE_IMPORTADO = 'nyc2027-importado-v1'
export function lerImportado() {
  try { const v = JSON.parse(localStorage.getItem(CHAVE_IMPORTADO)); return v && typeof v.em === 'string' ? v : null } catch { return null }
}
export function ultimaAlteracao() { try { return localStorage.getItem(CHAVE_EDITADO) } catch { return null } }
const isoValido = s => typeof s === 'string' && !Number.isNaN(Date.parse(s))
// "Este aparelho: alterado em … · última importação … (arquivo de …)"; '' sem nenhuma das duas
export function linhaDoAparelho(editadoEm = ultimaAlteracao(), importado = lerImportado()) {
  const partes = []
  if (isoValido(editadoEm)) partes.push(`alterado em ${dataHora(editadoEm)}`)
  if (importado && isoValido(importado.em)) partes.push(`última importação ${dataHora(importado.em)}${isoValido(importado.arquivo) ? ` (arquivo de ${dataHora(importado.arquivo)})` : ''}`)
  return partes.length ? 'Este aparelho: ' + partes.join(' · ') : ''
}
const gravarOuTirar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* opcional */ } }
export function importPlan(lido) {
  if (!lido || lido.erro) return false
  // só depois de validado e normalizado: a cópia e a marca de edição não podem sair de um arquivo ruim
  const copia = prepararTroca('antes de importar')
  if (!copia) return false
  const antes = { editado: ultimaAlteracao(), importado: lerImportado() }
  const arquivo = isoValido(lido.bruto.exported) ? lido.bruto.exported : null
  editadoForcado = arquivo
  replacePlan(lido.plano)
  nextTick(() => { editadoForcado = null }) // plano igual ao do arquivo: o vigia não roda e a marca não pode sobrar
  gravarOuTirar(CHAVE_IMPORTADO, JSON.stringify({ em: new Date().toISOString(), arquivo }))
  // o Desfazer devolve o plano e as datas de antes (reimportar o mesmo arquivo não acusa "mais antigo" à toa)
  notify('Plano importado', { rotulo: 'Desfazer', fn: () => {
    restaurarPlano(copia)
    gravarOuTirar(CHAVE_IMPORTADO, antes.importado ? JSON.stringify(antes.importado) : null)
    nextTick(() => gravarOuTirar(CHAVE_EDITADO, antes.editado)) // depois do vigia, que grava "agora"
  } })
  return true
}
// Comparação Atual × Arquivo para o modal de importação, com os avisos do que será ignorado;
// { erro } se o texto não serve (mensagem compreensível); null se ainda não há texto
export function comparacaoImportacao(lido) {
  if (!lido) return null
  if (lido.erro) return { erro: lido.erro }
  let editadoEm = null
  try { editadoEm = localStorage.getItem(CHAVE_EDITADO) } catch { /* sem registro */ }
  // plano ainda igual à proposta inicial: perder as paradas e notas dela não é perda de trabalho
  const inicial = ehProposta(plan, proposal())
  const notaPropria = Object.values(plan.curadoria).some(e => e.nota)
  const linhas = compararPlanos(plan, lido.plano).map(l =>
    inicial && (l.campo === 'paradas' || (l.campo === 'notas' && !notaPropria)) ? { ...l, perde: false } : l)
  const arquivoEm = isoValido(lido.bruto.exported) ? lido.bruto.exported : null
  const maisNovo = Boolean(arquivoEm && isoValido(editadoEm) && Date.parse(arquivoEm) > Date.parse(editadoEm))
  return { linhas, inicial, maisAntigo: maisAntigo(arquivoEm, editadoEm), maisNovo, editadoEm, arquivoEm, importado: lerImportado(), avisos: lido.avisos }
}

// ---------- sync futuro (no-op com o adaptador local) ----------
if (storage.pull) {
  storage.pull().then(p => { if (p && Array.isArray(p.days)) replacePlan(prepararPlano(p, byId), { keepActive: true }) })
    .catch(e => console.warn('Falha ao buscar o plano remoto.', e))
}
if (storage.subscribe) {
  storage.subscribe(p => {
    if (!p || !Array.isArray(p.days)) return
    try { replacePlan(prepararPlano(p, byId), { keepActive: true }) } catch (e) { console.warn('Plano remoto ignorado:', e.message) }
  })
}
