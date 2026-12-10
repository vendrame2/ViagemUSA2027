// true enquanto o aparelho tem conexão
import { ref } from 'vue'

export function useOnline() {
  const online = ref(navigator.onLine)
  window.addEventListener('online', () => { online.value = true })
  window.addEventListener('offline', () => { online.value = false })
  return online
}
