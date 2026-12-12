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
    .toEqual({ ...pos(40.7222, -73.9874), nome: "Katz's Delicatessen" })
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
    nome: "Katz's Delicatessen",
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

// ---------- #39: nome do lugar a partir do link ----------
const ELLEN = 'https://www.google.com/maps/place/Ellen%E2%80%99s+Stardust+Diner/@40.7617835,-73.9834774,1436m/data=!3m1!1e3!4m6!3m5!1s0x89c25856265dceff:0x1e8167222d4fd3db!8m2!3d40.7618723!4d-73.9834356!16s%2Fm%2F03wd_38?hl=pt-PT&entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D'
const BROOKLYN = 'https://www.google.com/maps/place/Brooklyn+Diner+USA/@40.765626,-73.9808191,844m/data=!3m2!1e3!5s0x89c258f84ba28233:0xddd78328f479a8a1!4m14!1m7!3m6!1s0x89c258f7986e5f8f:0x5acf86cddfd87133!2sBrooklyn+Diner+USA!8m2!3d40.765626!4d-73.9808191!16s%2Fg%2F1tnbm122!3m5!1s0x89c258f7986e5f8f:0x5acf86cddfd87133!8m2!3d40.765626!4d-73.9808191!16s%2Fg%2F1tnbm122?hl=pt-PT&entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D'
test('link do Google Maps traz o nome do lugar junto com a posição (apóstrofo tipográfico preservado)', () => {
  expect(lerTexto(ELLEN)).toEqual({ ...pos(40.7618723, -73.9834356), nome: 'Ellen’s Stardust Diner' })
  expect(lerTexto(BROOKLYN)).toEqual({ ...pos(40.765626, -73.9808191), nome: 'Brooklyn Diner USA' })
})
test('sem /place/, o nome vem do !2s; "nome" que é coordenada ou vazio não conta; link curto continua sem nome', () => {
  expect(lerTexto('https://www.google.com/maps/@40.7,-73.9,15z/data=!4m5!3m4!1s0x0:0x0!2sJoe%27s+Pizza!8m2!3d40.73!4d-73.99').nome).toBe("Joe's Pizza")
  expect(lerTexto('https://www.google.com/maps/place/40.7618,-73.9834/@40.7618,-73.9834,17z')).toEqual(pos(40.7618, -73.9834))
  expect(lerTexto('https://www.google.com/maps/place//@40.7618,-73.9834,17z')).toEqual(pos(40.7618, -73.9834))
  expect(lerTexto('https://maps.app.goo.gl/AbCdEf')).toEqual({ tipo: 'link-curto' })
})
test('nome do link é cortado no limite do título (60)', () => {
  const longo = 'A'.repeat(80)
  expect(lerTexto(`https://www.google.com/maps/place/${longo}/@40.7,-73.9,17z`).nome).toHaveLength(60)
})

// ---------- revisão do #39 ----------
test('um % solto no link não estraga o nome; / e @ codificados no nome ficam', () => {
  expect(lerTexto(ELLEN.replace('hl=pt-PT', 'q=100%')).nome).toBe('Ellen’s Stardust Diner')
  expect(lerTexto('https://www.google.com/maps/place/A%2FB+Cafe/@40.7,-73.9,17z/data=!3d40.71!4d-73.99').nome).toBe('A/B Cafe')
  expect(lerTexto('https://www.google.com/maps/place/Bar+%40+Hotel/@40.7,-73.9,17z/data=!3d40.71!4d-73.99').nome).toBe('Bar @ Hotel')
})
test('o !2s para no fim do parâmetro; link de fora do Google não dá nome', () => {
  expect(lerTexto('https://www.google.com/maps/@40.7,-73.9,15z/data=!4m5!3m4!1s0x0:0x0!8m2!3d40.73!4d-73.99!2sJoe%27s+Pizza?hl=pt-PT&entry=ttu').nome).toBe("Joe's Pizza")
  expect(lerTexto('https://example.com/maps/place/Fake+Place/@40.7,-73.9,17z/data=!3d40.71!4d-73.99')).not.toHaveProperty('nome')
})
test('o nome vem do mesmo link que deu a posição', () => {
  const r = lerTexto('https://www.google.com/maps/@40.7536,-73.9832,15z\nhttps://www.google.com/maps/place/Outro+Lugar/')
  expect(r.tipo).toBe('pos')
  expect(r).not.toHaveProperty('nome')
})
test('corte em 60 sem espaço no fim', () => {
  const nome = 'A'.repeat(59) + '+B'
  expect(lerTexto(`https://www.google.com/maps/place/${nome}/@40.7,-73.9,17z`).nome).toBe('A'.repeat(59))
})
test('texto sem link do Google não sugere nome; 1ª linha que é coordenada também não', () => {
  expect(lerTexto('Rua das Flores, 10\nSão Paulo')).not.toHaveProperty('nome')
  expect(lerTexto("Katz's Delicatessen\n205 E Houston St\nhttps://maps.app.goo.gl/AbCdEf").nome).toBe("Katz's Delicatessen")
  expect(lerTexto('40.7, -73.9 x\n205 E Houston St\nhttps://maps.app.goo.gl/AbCdEf').nome).toBe('40.7, -73.9 x')
  expect(lerTexto('Parque, 12\n205 E Houston St\nhttps://example.com/x')).not.toHaveProperty('nome')
})
test('1ª linha só com coordenadas não vira nome', () => {
  expect(lerTexto('40.7, -73.9\n205 E Houston St\nhttps://maps.app.goo.gl/AbCdEf')).not.toHaveProperty('nome')
})
test('graus/minutos/segundos com vírgula decimal e "O" de oeste', () => {
  const r = lerTexto(`40°44'54,4"N 73°59'08,5"O`)
  expect(r.tipo).toBe('pos')
  expect(r.pos.lat).toBeCloseTo(40.748444, 5)
  expect(r.pos.lng).toBeCloseTo(-73.985694, 5)
  const d = lerTexto('40.7484° N, 73.9857° O')
  expect(d.pos.lng).toBeCloseTo(-73.9857, 4)
})
