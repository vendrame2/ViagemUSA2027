// Valores em dinheiro digitados em pt-BR: milhar com ponto, centavos com vírgula ("1.000,50").
// Campo de texto (não numérico): o campo numérico do navegador lê "1.000" como 1 e "10,50" como 1050
// conforme o idioma. O ambíguo é recusado (NaN), nunca adivinhado.
export function lerDinheiro(texto) {
  const s = String(texto ?? '').replace(/R\$|US\$|\s/g, '')
  if (/^\d+$/.test(s)) return Number(s)
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, '')) // 1.000
  if (/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(s) || /^\d+,\d{1,2}$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.')) // 1.000,50 · 10,50
  if (/^\d+\.\d{1,2}$/.test(s)) return Number(s) // 10.5: ponto com 1–2 casas é decimal
  return NaN
}
// taxa de câmbio (R$ por US$): sem milhar, até 4 casas decimais com vírgula ou ponto (cotação do
// banco ou PTAX: 5,4321); NaN se não dá para ler
export function lerTaxa(texto) {
  const s = String(texto ?? '').trim()
  return /^\d+([.,]\d{1,4})?$/.test(s) ? Number(s.replace(',', '.')) : NaN
}

// valor para o campo de edição: vírgula decimal, sem milhar
export const escreverDinheiro = v => (typeof v === 'number' && Number.isFinite(v) ? String(v).replace('.', ',') : '')
