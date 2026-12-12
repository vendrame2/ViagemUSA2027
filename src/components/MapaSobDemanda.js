// Mapa carregado sob demanda: o Leaflet (~40 KB gzip) sai do JS inicial e chega logo depois da abertura.
// Enquanto carrega (ou se não carrega), um painel guarda o lugar do mapa (o layout não pula) e, no PC,
// mostra a ficha do local, que normalmente fica sobre o mapa. O service worker guarda o chunk para o uso
// offline. Se não carrega em 15 s, avisa com "Atualizar" (tentar de novo não adianta: o navegador
// guarda a falha do import até a página ser recarregada).
import { defineAsyncComponent, defineComponent, h } from 'vue'
import Ficha from './Ficha.vue'
import { ui, notify } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

const LugarDoMapa = defineComponent({
  name: 'LugarDoMapa',
  setup: () => () => h('section', { class: 'pane mapwrap', 'aria-busy': 'true' },
    !isMobile.value && ui.ficha && !ui.marcarNoMapa ? [h(Ficha, { class: 'ficha-painel' })] : []),
})

export const MapaSobDemanda = defineAsyncComponent({
  loader: () => import('./Mapa.vue'),
  loadingComponent: LugarDoMapa,
  errorComponent: LugarDoMapa,
  delay: 0,
  timeout: 15000,
  onError(erro, tentarDeNovo, desistir) {
    desistir()
    notify('Não foi possível carregar o mapa agora: verifique a conexão e atualize a página.', { rotulo: 'Atualizar', fn: () => location.reload() })
  },
})
