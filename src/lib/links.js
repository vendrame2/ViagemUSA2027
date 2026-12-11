// Links externos: Google Maps (busca e rotas) e Google Imagens
const TRAVELMODE = { walk: 'walking', subway: 'transit', car: 'driving' }

export const googleMaps = i => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(i.name + ' New York City')
// Um ponto (atividade num endereço) no Google Maps
export const googleMapsPos = p => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
export const googleImagens = i => 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(i.name + ' New York City')

// Abre o Google Maps já em navegação até o local; o modo vem do trecho (barco e "sem trecho" ficam sem modo)
export function comoChegarUrl(local, mode) {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${local.lat},${local.lng}`
  return TRAVELMODE[mode] ? `${url}&travelmode=${TRAVELMODE[mode]}` : url
}
