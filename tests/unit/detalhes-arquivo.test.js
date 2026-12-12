import { test, expect } from 'vitest'
import { lerJson } from '../../scripts/detalhes/arquivo.mjs'

test('lerJson tira o BOM e dá erro compreensível com o nome do arquivo', () => {
  expect(lerJson('﻿{"a":1}', 'r1.json')).toEqual({ a: 1 })
  expect(() => lerJson('{"a":', 'r1.json')).toThrow(/r1\.json não é um JSON válido/)
})
