// @vitest-environment happy-dom
import { test, expect, vi, beforeEach } from 'vitest'
import { useGeolocalizacao } from '../../src/lib/useGeolocalizacao.js'

let ok, falha, clearWatch
beforeEach(() => {
  clearWatch = vi.fn()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { watchPosition: (s, e) => { ok = s; falha = e; return 7 }, clearWatch },
  })
})

test('timeout/sem sinal não desliga o rastreio', () => {
  const g = useGeolocalizacao()
  g.ligar()
  falha({ code: 3, message: 'Timeout expired' })
  expect(g.ativo.value).toBe(true)
  expect(clearWatch).not.toHaveBeenCalled()
  expect(g.erro.value).toBeTruthy()
  ok({ coords: { latitude: 1, longitude: 2, accuracy: 30 } })
  expect(g.erro.value).toBeNull()
})

test('permissão negada desliga', () => {
  const g = useGeolocalizacao()
  g.ligar()
  falha({ code: 1, message: 'denied' })
  expect(g.ativo.value).toBe(false)
  expect(clearWatch).toHaveBeenCalledWith(7)
})

test('desligar apaga a última posição', () => {
  const g = useGeolocalizacao()
  g.ligar()
  ok({ coords: { latitude: 1, longitude: 2, accuracy: 30 } })
  expect(g.posicao.value).not.toBeNull()
  g.desligar()
  expect(g.posicao.value).toBeNull()
})
