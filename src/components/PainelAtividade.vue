<script setup>
import { computed, ref, watch } from 'vue'
import { X, Search, Crosshair, Navigation, ExternalLink } from 'lucide-vue-next'
import NesteDia from './NesteDia.vue'
import { TIPOS_ATIVIDADE, TIPO, TITULO_MAX, temPosicao, destinoDaParada } from '../lib/atividades.js'
import { ICONE_ATIVIDADE } from '../lib/icones.js'
import { lerTexto } from '../lib/posicao.js'
import { buscarEndereco } from '../lib/geocodificar.js'
import { destinoDoDia } from '../lib/destinos.js'
import { comoChegarUrl, googleMapsPos } from '../lib/links.js'
import { useOnline } from '../lib/useOnline.js'
import { isMobile } from '../lib/useMobile.js'
import { plan, byId, stats, ui, fecharFicha, localizarParada, definirPosicao } from '../store.js'
import { rotuloStatusEvento, textoDatas } from '../lib/eventos.js'

// Painel de uma atividade própria (no lugar da ficha do local): título, tipo, onde (aqui, hotel ou
// num endereço) e a seção "Neste dia" (horário, horário fixo, duração, nota, mover e tirar)
const props = defineProps({ stopUid: { type: String, required: true }, embutida: Boolean })
const pos = computed(() => localizarParada(props.stopUid))
const stop = computed(() => pos.value && plan.days[pos.value.dayIdx].stops[pos.value.stopIdx])
const atividade = computed(() => stop.value?.atividade)
// atividade criada de um evento do período: o status e as datas dele (previsão nunca vira fato)
const evento = computed(() => stop.value?.evento && (plan.eventos || []).find(e => e.uid === stop.value.evento))

// título: o campo apagado não grava vazio no plano (fica o anterior até sair do campo); ao sair, vazio volta
// ao rótulo do tipo
function digitarTitulo(e) { const a = atividade.value; if (a && e.target.value.trim()) a.titulo = e.target.value }
function fecharTitulo(e) {
  const a = atividade.value
  if (!a) return
  a.titulo = e?.target && !e.target.value.trim() ? TIPO[a.tipo].rotulo : a.titulo.trim() || TIPO[a.tipo].rotulo
  if (e?.target) e.target.value = a.titulo
}
// trocar o tipo renomeia só o título que ainda é o rótulo do tipo anterior; duração e onde ficam
function trocarTipo(novo) {
  const a = atividade.value
  if (a.titulo === TIPO[a.tipo].rotulo) a.titulo = TIPO[novo].rotulo
  a.tipo = novo
}

// ---------- num endereço: colar coordenadas/link, localizar o endereço ou marcar no mapa ----------
const MSG = {
  curto: 'Este link curto não traz a posição. Cole o endereço ou marque no mapa',
  semPosicao: 'Este link não traz a posição. Cole o endereço ou marque no mapa',
  erro: 'Não consegui consultar agora. Tente de novo ou marque no mapa',
  offline: 'Sem internet: cole coordenadas ou marque no mapa',
}
const online = useOnline()
const destino = computed(() => pos.value && destinoDoDia(plan.days[pos.value.dayIdx]))
const texto = ref('')
const aviso = ref('')
const resultados = ref(null) // { uid, endereco, lista } — da atividade em que a busca começou
const buscando = ref(false)
// trocar de atividade com o painel aberto (mesma instância) descarta a busca em andamento
let busca = 0
watch(() => props.stopUid, () => {
  texto.value = atividade.value?.endereco || ''
  aviso.value = ''
  resultados.value = null
  buscando.value = false
  busca++
}, { immediate: true })

const lido = computed(() => lerTexto(texto.value))
// nome do lugar no link ou no texto compartilhado (#39): é sugestão — preenche o título só se ele ainda é
// o padrão do tipo; com título escrito, a pessoa escolhe "Usar o nome do link"
const tituloPadrao = a => !a.titulo.trim() || a.titulo === TIPO[a.tipo].rotulo
const nomeSugerido = computed(() => { const n = lido.value.nome, a = atividade.value; return n && a && n !== a.titulo ? n : '' })
function aplicarNome(uid, nome) { const a = atividade.value; if (uid === props.stopUid && a && nome && tituloPadrao(a)) a.titulo = nome }
function usarNome() { if (nomeSugerido.value) atividade.value.titulo = nomeSugerido.value }
// sem internet só o endereço fica impedido; coordenadas e links funcionam
const podeLocalizar = computed(() => !buscando.value && lido.value.tipo !== 'vazio' && (online.value || lido.value.tipo !== 'endereco'))
const mensagem = computed(() => aviso.value || (!online.value ? MSG.offline : ''))
const comPosicao = computed(() => Boolean(stop.value) && temPosicao(stop.value))
const modoTrecho = computed(() => pos.value && stats.value[pos.value.dayIdx]?.legs[pos.value.stopIdx]?.mode)

async function localizar() {
  aviso.value = ''
  resultados.value = null
  const r = lido.value
  if (r.tipo === 'link-curto') { aviso.value = MSG.curto; return }
  if (r.tipo === 'link-sem-posicao') { aviso.value = MSG.semPosicao; return }
  if (r.tipo === 'pos') { if (definirPosicao(props.stopUid, r.pos)) aplicarNome(props.stopUid, r.nome); return }
  if (r.tipo !== 'endereco') return
  const minha = ++busca, uid = props.stopUid, nome = destino.value.nome
  buscando.value = true
  const lista = await buscarEndereco(r.consultas, destino.value.area)
  if (minha !== busca) return // outra atividade foi aberta no meio da busca
  buscando.value = false
  if (lista === null) aviso.value = MSG.erro
  else if (!lista.length) aviso.value = `Nenhum lugar encontrado em ${nome}`
  else resultados.value = { uid, endereco: r.endereco, lista, nome: r.nome } // o nome do texto desta busca
}
// o endereço só é gravado junto com a posição escolhida (sem resultado, nada é gravado)
function escolher(r) {
  const { uid, endereco, nome } = resultados.value
  if (definirPosicao(uid, { lat: r.lat, lng: r.lng }, endereco)) { resultados.value = null; aplicarNome(uid, nome) }
}
function marcarNoMapa() {
  ui.marcarNoMapa = props.stopUid
  ui.marcarEndereco = lido.value.tipo === 'endereco' ? lido.value.endereco : null
  if (isMobile.value) ui.folha = 'recolhida'
}
</script>

<template>
  <aside v-if="atividade" class="ficha painel-atividade" :aria-label="'Atividade: ' + atividade.titulo">
    <button v-if="!embutida" class="x fechar" type="button" aria-label="Fechar" @click="fecharFicha"><X class="ic" /></button>
    <div class="pa-topo">
      <span class="pa-icone"><component :is="ICONE_ATIVIDADE[atividade.tipo]" class="ic" aria-hidden="true" /></span>
      <input class="pa-titulo" :value="atividade.titulo" :maxlength="TITULO_MAX" aria-label="Título" @input="digitarTitulo" @blur="fecharTitulo">
    </div>
    <p v-if="evento" class="evento-linha" :class="{ 'evento-previsao': evento.status === 'previsao', 'evento-cancelado': evento.status === 'cancelado' }">
      <span>Evento · {{ rotuloStatusEvento(evento.status) }} · {{ textoDatas(evento) }}<template v-if="evento.local"> · {{ evento.local }}</template></span>
      <button type="button" class="evento-ver" @click="ui.eventos = true">Ver eventos</button>
    </p>
    <label class="pa-linha">
      <span>Tipo</span>
      <select :value="atividade.tipo" aria-label="Tipo" @change="trocarTipo($event.target.value)">
        <option v-for="t in TIPOS_ATIVIDADE" :key="t.k" :value="t.k">{{ t.rotulo }}</option>
      </select>
    </label>
    <fieldset class="onde">
      <legend>Onde</legend>
      <label><input type="radio" :name="'onde-' + stopUid" value="aqui" v-model="atividade.onde"> Onde você estiver</label>
      <label><input type="radio" :name="'onde-' + stopUid" value="hotel" v-model="atividade.onde"> No hotel</label>
      <label><input type="radio" :name="'onde-' + stopUid" value="local" v-model="atividade.onde"> Num endereço</label>
    </fieldset>
    <section v-if="atividade.onde === 'local'" class="pa-endereco">
      <textarea v-model="texto" rows="2" aria-label="Endereço ou link" placeholder="Cole o endereço, o link do Google Maps ou as coordenadas"></textarea>
      <div class="pa-botoes">
        <button type="button" :disabled="!podeLocalizar" @click="localizar"><Search class="ic" aria-hidden="true" />{{ buscando ? 'Localizando…' : 'Localizar' }}</button>
        <button type="button" @click="marcarNoMapa"><Crosshair class="ic" aria-hidden="true" />Marcar no mapa</button>
      </div>
      <p v-if="mensagem" class="pa-aviso" role="status">{{ mensagem }}</p>
      <button v-if="nomeSugerido && !tituloPadrao(atividade)" type="button" class="pa-usar-nome" @click="usarNome">Usar o nome do link: {{ nomeSugerido }}</button>
      <div v-if="resultados" class="pa-resultados">
        <ul>
          <li v-for="(r, i) in resultados.lista" :key="i"><button type="button" @click="escolher(r)">{{ r.nome }}</button></li>
        </ul>
        <small>© OpenStreetMap</small>
      </div>
      <div v-if="comPosicao" class="pa-posicao">
        <span>Posição: {{ atividade.pos.lat.toFixed(5) }}, {{ atividade.pos.lng.toFixed(5) }}</span>
        <a class="btn" :href="comoChegarUrl(destinoDaParada(stop, byId), modoTrecho)" target="_blank" rel="noopener"><Navigation class="ic" aria-hidden="true" />Como chegar</a>
        <a class="btn" :href="googleMapsPos(atividade.pos)" target="_blank" rel="noopener"><ExternalLink class="ic" aria-hidden="true" />Ver no Google Maps</a>
      </div>
      <p v-else class="pa-sem-pos">Sem posição: o dia segue como "onde você estiver".</p>
    </section>
    <NesteDia :stop-uid="stopUid" />
  </aside>
</template>
