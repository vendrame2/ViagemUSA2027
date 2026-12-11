// @vitest-environment happy-dom
import { test, expect, vi, beforeEach } from 'vitest'
import { createApp, defineComponent, h, ref, nextTick } from 'vue'
import { useJanela } from '../../src/lib/useJanela.js'

// janela de teste: abre com `aberta`, fecha pela função dada
function montar({ fechar, foco = false } = {}) {
  const aberta = ref(false)
  const campo = ref(null)
  const caixa = ref(null)
  const Comp = defineComponent({
    setup() {
      const f = fechar || (() => { aberta.value = false })
      useJanela(caixa, { aberta: () => aberta.value, fechar: f, ...(foco && { foco: () => campo.value }) })
      return () => (aberta.value
        ? h('div', { ref: caixa, role: 'dialog' }, [h('button', { id: 'b1' }, 'um'), h('input', { ref: campo, id: 'c1' }), h('button', { id: 'b2' }, 'dois')])
        : null)
    },
  })
  const el = document.createElement('div')
  document.body.appendChild(el)
  const app = createApp(Comp)
  app.mount(el)
  return { aberta, app, el }
}
const tecla = (key, extra = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }))
const espera = async () => { await nextTick(); await nextTick() }

let gatilho
beforeEach(() => {
  document.body.innerHTML = ''
  gatilho = document.createElement('button')
  gatilho.id = 'abrir'
  document.body.appendChild(gatilho)
  gatilho.focus()
})

test('ao abrir, o foco entra na janela (1º focável, ou o indicado)', async () => {
  const j = montar()
  j.aberta.value = true
  await espera()
  expect(document.activeElement.id).toBe('b1')
  const k = montar({ foco: true })
  k.aberta.value = true
  await espera()
  expect(document.activeElement.id).toBe('c1')
})

test('Esc fecha só a janela de cima, e o foco volta a quem abriu', async () => {
  const a = montar()
  a.aberta.value = true
  await espera()
  const deA = document.activeElement
  const b = montar()
  b.aberta.value = true
  await espera()
  tecla('Escape')
  await espera()
  expect(b.aberta.value).toBe(false)
  expect(a.aberta.value).toBe(true)
  expect(document.activeElement).toBe(deA)
  tecla('Escape')
  await espera()
  expect(a.aberta.value).toBe(false)
  expect(document.activeElement).toBe(gatilho)
})

test('fechar que não fecha (pergunta cancelada) deixa o foco onde estava', async () => {
  const fechar = vi.fn()
  const j = montar({ fechar })
  j.aberta.value = true
  await espera()
  document.getElementById('b2').focus()
  tecla('Escape')
  await espera()
  expect(fechar).toHaveBeenCalledOnce()
  expect(document.activeElement.id).toBe('b2')
})

test('Tab fica preso na janela', async () => {
  const j = montar()
  j.aberta.value = true
  await espera()
  document.getElementById('b2').focus()
  tecla('Tab')
  expect(document.activeElement.id).toBe('b1')
  tecla('Tab', { shiftKey: true })
  expect(document.activeElement.id).toBe('b2')
  // foco fora da janela (ex.: clicou no fundo): Tab volta para dentro
  gatilho.focus()
  tecla('Tab')
  expect(document.activeElement.id).toBe('b1')
})

test('desmontar a janela aberta tira da pilha e devolve o foco', async () => {
  const j = montar()
  j.aberta.value = true
  await espera()
  j.app.unmount()
  await espera()
  expect(document.activeElement).toBe(gatilho)
  tecla('Escape') // nada a fechar: não quebra
})
