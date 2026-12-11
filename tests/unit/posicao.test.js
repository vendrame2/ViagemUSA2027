import { test, expect } from 'vitest'
import { lerTexto } from '../../src/lib/posicao.js'

const pos = (lat, lng) => ({ tipo: 'pos', pos: { lat, lng } })

test('coordenadas', () => {
  for (const t of ['40.7484, -73.9857', '40.7484,-73.9857', '40.7484 -73.9857', ' 40.7484 , -73.9857 ', '40.7484° N, 73.9857° W']) {
    expect(lerTexto(t), t).toEqual(pos(40.7484, -73.9857))
  }
  expect(lerTexto('95, 10').tipo).not.toBe('pos')
})

test('link longo: !3d!4d vence @', () => {
  expect(lerTexto('https://www.google.com/maps/place/Katz%27s+Delicatessen/@40.7223,-73.9894,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d40.7222!4d-73.9874!16s%2Fg%2F1'))
    .toEqual(pos(40.7222, -73.9874))
})

test('link com q/query/@', () => {
  expect(lerTexto('https://www.google.com/maps?q=40.75,-73.99')).toEqual(pos(40.75, -73.99))
  expect(lerTexto('https://www.google.com/maps/search/?api=1&query=40.75,-73.99')).toEqual(pos(40.75, -73.99))
  expect(lerTexto('https://www.google.com/maps?ll=40.75,-73.99&z=15')).toEqual(pos(40.75, -73.99))
  expect(lerTexto('https://www.google.com/maps/@40.7536,-73.9832,15z')).toEqual(pos(40.7536, -73.9832))
})

test('link curto', () => {
  expect(lerTexto('https://maps.app.goo.gl/AbCdEf')).toEqual({ tipo: 'link-curto' })
  expect(lerTexto('https://goo.gl/maps/AbCdEf')).toEqual({ tipo: 'link-curto' })
})

test('texto compartilhado', () => {
  expect(lerTexto("Katz's Delicatessen\n205 E Houston St, New York, NY 10002, United States\nhttps://maps.app.goo.gl/AbCdEf")).toEqual({
    tipo: 'endereco',
    endereco: "Katz's Delicatessen, 205 E Houston St, New York, NY 10002, United States",
    consultas: ["Katz's Delicatessen, 205 E Houston St, New York, NY 10002, United States", '205 E Houston St, New York, NY 10002, United States'],
  })
})

test('só endereço', () => {
  expect(lerTexto('205 E Houston St, New York')).toEqual({ tipo: 'endereco', endereco: '205 E Houston St, New York', consultas: ['205 E Houston St, New York'] })
})

test('vazio', () => {
  expect(lerTexto('  ')).toEqual({ tipo: 'vazio' })
  expect(lerTexto(undefined)).toEqual({ tipo: 'vazio' })
})

test('link sem coordenadas avisa em vez de ficar mudo', () => {
  expect(lerTexto('https://example.com/x')).toEqual({ tipo: 'link-sem-posicao' })
  expect(lerTexto('https://www.google.com/maps/search/?api=1&query=Katz%27s')).toEqual({ tipo: 'link-sem-posicao' })
})

test('@ fora de link é endereço, não coordenada', () => {
  expect(lerTexto('Restaurant @12,5 stars').tipo).toBe('endereco')
})

test('q= com vírgula codificada ou +', () => {
  expect(lerTexto('https://www.google.com/maps?q=40.75%2C%20-73.99')).toEqual(pos(40.75, -73.99))
  expect(lerTexto('https://www.google.com/maps?q=40.75,+-73.99')).toEqual(pos(40.75, -73.99))
})

test('hemisfério com sinal não inverte duas vezes', () => {
  expect(lerTexto('-40.7484 S, -73.9857 W')).toEqual(pos(-40.7484, -73.9857))
})
