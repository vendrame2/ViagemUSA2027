// Posição do aparelho (GPS). Só pede permissão quando ligar() é chamado.
// Sem sinal / demora (dentro de prédios, entre arranha-céus) não desliga: o GPS continua tentando.
// Só a permissão negada (code 1) desliga.
import { ref } from 'vue'

const PERMISSAO_NEGADA = 1

export function useGeolocalizacao() {
  const ativo = ref(false)
  const posicao = ref(null) // { lat, lng, precisao }
  const erro = ref(null)
  let watchId = null

  function ligar() {
    if (ativo.value) return
    erro.value = null
    if (!('geolocation' in navigator)) { erro.value = 'indisponível'; return }
    ativo.value = true
    watchId = navigator.geolocation.watchPosition(
      p => { erro.value = null; posicao.value = { lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy } },
      e => { erro.value = e.message || 'indisponível'; if (e.code === PERMISSAO_NEGADA) desligar() },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 },
    )
  }

  // Ao desligar, some a última posição: um ponto velho no mapa enganaria ("você está aqui")
  function desligar() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId)
    watchId = null
    ativo.value = false
    posicao.value = null
  }

  return { ativo, posicao, erro, ligar, desligar }
}
