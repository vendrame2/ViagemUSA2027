// Comportamento comum das janelas (modais): ao abrir, o foco entra na janela; Esc fecha só a de cima;
// Tab fica preso na janela (e no aviso com "Desfazer", que fica fora dela); ao fechar, o foco volta
// ao botão que abriu. `fechar` pode perguntar antes (rascunho) e não fechar: aí o foco fica onde está.
import { watch, nextTick, onScopeDispose, shallowRef } from 'vue'

const pilha = []
// a janela de cima (elemento): o aviso com Desfazer é posto dentro dela (com aria-modal, o leitor de tela
// não alcança o que fica fora); null sem janela aberta
export const topoJanela = shallowRef(null)
const atualizarTopo = () => { topoJanela.value = pilha.length ? pilha[pilha.length - 1].dom || null : null }
// janelas carregadas sob demanda ainda chegando: o Esc não fecha a de baixo nesse meio-tempo
let carregando = 0
export const carregandoJanela = loader => () => { carregando++; return loader().finally(() => { carregando-- }) }
const FOCAVEIS = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
const visivel = el => (el.checkVisibility ? el.checkVisibility() : true)
// um grupo de rádios (mesmo name) é uma parada só do Tab: o marcado, ou o 1º se nenhum está marcado
function focaveis(raiz) {
  if (!raiz) return []
  const grupos = new Set()
  return [...raiz.querySelectorAll(FOCAVEIS)].filter(el => {
    if (!visivel(el)) return false
    if (el.type !== 'radio' || !el.name) return true
    if (grupos.has(el.name)) return false
    const marcado = raiz.querySelector(`input[type="radio"][name="${CSS.escape(el.name)}"]:checked`)
    if (marcado && marcado !== el) return false
    grupos.add(el.name)
    return true
  })
}

function aoTeclar(e) {
  const topo = pilha[pilha.length - 1]
  if (!topo || e.defaultPrevented || e.isComposing) return
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    if (carregando > 0) return // a janela pedida ainda está chegando: Esc não fecha a de baixo
    topo.fechar()
  } else if (e.key === 'Tab') {
    const el = topo.el()
    if (!el) return
    // a janela e o aviso com Desfazer (fora dela) formam o ciclo
    const aviso = document.querySelector('.toast')
    const lista = [...focaveis(el), ...(aviso && !el.contains(aviso) ? focaveis(aviso) : [])]
    if (!lista.length) { e.preventDefault(); el.focus(); return }
    const i = lista.indexOf(document.activeElement)
    const prox = i < 0 ? (e.shiftKey ? lista.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + lista.length) % lista.length
    e.preventDefault()
    lista[prox].focus()
  }
}

// caixa: ref do elemento da janela (o que tem role="dialog"); aberta: getter; fechar: função;
// foco (opcional): getter do elemento que recebe o foco ao abrir (senão, o 1º focável)
export function useJanela(caixa, { aberta, fechar, foco } = {}) {
  let entrada = null

  async function abrir() {
    if (entrada) return
    entrada = { el: () => caixa.value, fechar: () => fechar(), gatilho: document.activeElement, dom: null }
    if (!pilha.length) document.addEventListener('keydown', aoTeclar)
    pilha.push(entrada)
    const minha = entrada
    await nextTick()
    const el = caixa.value
    if (entrada !== minha || !el) return
    minha.dom = el
    atualizarTopo()
    if (el.contains(document.activeElement)) return // o próprio componente já pôs o foco
    const alvo = foco?.() || focaveis(el)[0]
    if (alvo) alvo.focus()
    else { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); el.focus() }
  }

  function fechou() {
    const e = entrada
    if (!e) return
    entrada = null
    const i = pilha.indexOf(e)
    if (i >= 0) pilha.splice(i, 1)
    atualizarTopo()
    if (!pilha.length) document.removeEventListener('keydown', aoTeclar)
    nextTick(() => {
      const a = document.activeElement
      // só devolve o foco se ele se perdeu (estava na janela, que saiu da tela)
      const perdido = !a || a === document.body || !a.isConnected || Boolean(e.dom?.contains(a))
      if (!perdido) return
      if (e.gatilho?.isConnected && e.gatilho !== document.body) e.gatilho.focus()
      else {
        const topo = pilha[pilha.length - 1]
        const el = topo?.el()
        if (el) (focaveis(el)[0] || el).focus()
      }
    })
  }

  watch(() => Boolean(aberta()), v => (v ? abrir() : fechou()), { immediate: true })
  onScopeDispose(fechou)
}
