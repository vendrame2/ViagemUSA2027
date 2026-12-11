// true enquanto o aparelho tem conexão; os ouvintes saem junto com o componente que os criou
import { ref, onScopeDispose, getCurrentScope } from 'vue'

export function useOnline() {
  const online = ref(navigator.onLine)
  const ligado = () => { online.value = true }
  const desligado = () => { online.value = false }
  window.addEventListener('online', ligado)
  window.addEventListener('offline', desligado)
  if (getCurrentScope()) onScopeDispose(() => {
    window.removeEventListener('online', ligado)
    window.removeEventListener('offline', desligado)
  })
  return online
}
