// Mapa carregado sob demanda: o Leaflet (~40 KB gzip) sai do JS inicial e chega logo depois da abertura.
// Enquanto carrega, um painel vazio guarda o lugar (o layout não pula); o service worker guarda o chunk
// para o uso offline. Se não carrega (sem rede e sem cache), tenta mais uma vez e avisa.
import { defineAsyncComponent, h } from 'vue'
import { notify } from '../store.js'

const lugar = { name: 'MapaCarregando', render: () => h('section', { class: 'pane mapwrap', 'aria-busy': 'true' }) }

export const MapaSobDemanda = defineAsyncComponent({
  loader: () => import('./Mapa.vue'),
  loadingComponent: lugar,
  errorComponent: lugar,
  delay: 0,
  onError(erro, tentarDeNovo, desistir, tentativas) {
    if (tentativas <= 1) tentarDeNovo()
    else { desistir(); notify('Não foi possível carregar o mapa agora: verifique a conexão e atualize a página.') }
  },
})
