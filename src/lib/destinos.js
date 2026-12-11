// Destinos da viagem e a área de cada um (validar posições e limitar a busca de endereço).
// Por enquanto só Nova York; o destino de cada dia (Orlando…) vem com a issue #22.
export const DESTINOS = {
  nyc: { k: 'nyc', nome: 'Nova York', area: { sul: 40.45, norte: 41.0, oeste: -74.30, leste: -73.65 } },
}

// Destino de um dia do plano (hoje todo dia é Nova York)
export function destinoDoDia(day) { return DESTINOS.nyc } // eslint-disable-line no-unused-vars

const numero = v => typeof v === 'number' && Number.isFinite(v)
export function dentroDaArea(pos, area) {
  return Boolean(pos) && numero(pos.lat) && numero(pos.lng)
    && pos.lat >= area.sul && pos.lat <= area.norte && pos.lng >= area.oeste && pos.lng <= area.leste
}
