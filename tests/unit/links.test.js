import { test, expect } from 'vitest'
import { comoChegarUrl } from '../../src/lib/links.js'

const L = { name: 'FAO Schwarz', lat: 40.7587, lng: -73.9776 }

test('travelmode por modo', () => {
  expect(comoChegarUrl(L, 'walk')).toBe('https://www.google.com/maps/dir/?api=1&destination=40.7587,-73.9776&travelmode=walking')
  expect(comoChegarUrl(L, 'subway')).toContain('travelmode=transit')
  expect(comoChegarUrl(L, 'car')).toContain('travelmode=driving')
  expect(comoChegarUrl(L, 'ferry')).not.toContain('travelmode')
  expect(comoChegarUrl(L, null)).not.toContain('travelmode')
})
