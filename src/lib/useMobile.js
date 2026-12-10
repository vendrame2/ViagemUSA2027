// true quando a tela é de celular (mesmo breakpoint do CSS: 768px)
import { ref } from 'vue'

export const MOBILE_QUERY = '(max-width: 768px)'
const mq = window.matchMedia(MOBILE_QUERY)
export const isMobile = ref(mq.matches)
mq.addEventListener('change', e => { isMobile.value = e.matches })
