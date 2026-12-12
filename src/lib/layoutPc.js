// Layout do PC (#40): limites da divisão ajustável entre os dias e o mapa, e a prévia da observação do dia.

export const PADRAO_MAPA = 0.42
// larguras em px: abaixo de larguraMinima (= catalogo + minDias + alca + minMapa, onde a grade cabe) não há
// alça e vale o layout fixo da faixa média (style.css, @media max-width:1111px)
export const LIMITES = { larguraMinima: 1112, catalogo: 320, alca: 12, minDias: 380, minMapa: 400 }

// Fração da largura de .main ocupada pelo mapa, recortada para o mapa ter ≥ minMapa (a ficha do local é
// um painel de 360 px sobre ele) e a coluna dos dias ≥ minDias. null: janela estreita demais (sem alça).
export function limitarLarguraMapa(fracao, larguraMain) {
  const L = LIMITES
  if (!(larguraMain >= L.larguraMinima)) return null
  const f = Number.isFinite(fracao) && fracao > 0 ? fracao : PADRAO_MAPA
  const min = L.minMapa
  const max = Math.max(min, larguraMain - L.catalogo - L.alca - L.minDias)
  const px = Math.min(max, Math.max(min, f * larguraMain))
  return px === f * larguraMain ? f : px / larguraMain
}

// primeira linha não vazia de um texto (a observação do dia no resumo de "Ajustes do dia")
export function primeiraLinha(texto) {
  return String(texto || '').split('\n').map(l => l.trim()).find(Boolean) || ''
}
