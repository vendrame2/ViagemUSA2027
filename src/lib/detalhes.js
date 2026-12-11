// Detalhes turísticos (public/dados/locais-detalhes.json): baixados só quando a primeira ficha
// abre (fora do JS inicial) e guardados pelo service worker para uso offline.
// Sem o arquivo, com JSON inválido ou sem rede, a ficha continua só com o catálogo.
import { ref, watch } from 'vue'

let promessa = null

export function carregarDetalhes() {
  if (!promessa) {
    promessa = fetch(import.meta.env.BASE_URL + 'dados/locais-detalhes.json')
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then(d => {
        if (!d || typeof d.locais !== 'object' || !d.locais) throw new Error('formato inesperado')
        return { locais: d.locais, fontes: d.fontes && typeof d.fontes === 'object' ? d.fontes : {} }
      })
      .catch(e => {
        console.warn('Detalhes turísticos indisponíveis:', e.message)
        promessa = null // tenta de novo na próxima ficha (ex.: a conexão voltou)
        return null
      })
  }
  return promessa
}

// estado: 'carregando' | 'ok' | 'sem_registro' | 'indisponivel'
export function useDetalhes(localIdRef) {
  const estado = ref('carregando')
  const registro = ref(null)
  const fontes = ref({})
  const locais = ref({})
  watch(localIdRef, async id => {
    estado.value = 'carregando'
    registro.value = null
    if (!id) return
    const d = await carregarDetalhes()
    if (id !== localIdRef.value) return // outra ficha abriu enquanto baixava
    if (!d) { estado.value = 'indisponivel'; return }
    locais.value = d.locais
    fontes.value = d.fontes
    const r = d.locais[id]
    registro.value = r && typeof r === 'object' ? r : null
    estado.value = registro.value ? 'ok' : 'sem_registro'
  }, { immediate: true })
  return { estado, registro, fontes, locais }
}
