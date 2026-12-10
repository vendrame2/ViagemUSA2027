// Rota a pé pelas ruas (OSRM do OpenStreetMap). Devolve [[lat, lng], …] ou null se falhar
// (quem chama desenha a linha reta). Resultado guardado em memória.
const cache = {}

export async function rotaAPe(a, b) {
  const key = [a.lat, a.lng, b.lat, b.lng].join()
  if (cache[key]) return cache[key]
  try {
    const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`)
    const j = await r.json()
    return (cache[key] = j.routes[0].geometry.coordinates.map(([x, y]) => [y, x]))
  } catch { return null }
}
