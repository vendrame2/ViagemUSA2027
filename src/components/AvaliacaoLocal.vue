<script setup>
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { CLASSES, NOTA_MAX, classeDe } from '../lib/curadoria.js'
import { plan, classificar, anotar, irParaProximoNaoAvaliado } from '../store.js'

// Curadoria pessoal na ficha: classe do local (tocar de novo desmarca), nota livre e
// "Próximo não avaliado" para percorrer a lista em sequência.
const props = defineProps({ localId: { type: String, required: true } })
const atual = computed(() => classeDe(plan.curadoria, props.localId))
const nota = computed(() => plan.curadoria[props.localId]?.nota ?? '')
const idTitulo = 'aval-tit-' + useId() // único mesmo com a mesma ficha aberta em duas abas (celular)
// rascunho da nota: o campo mostra o que se digita (uma nota só com espaços não é limpa no meio da digitação)
// e o plano é gravado depois de uma pausa ou ao sair do campo (não a cada tecla, que salvava e redesenhava o mapa)
const campo = ref(null)
const rascunho = ref(nota.value)
let pendente = null // { id, texto } ainda não gravado
let timer = null
function gravar() {
  clearTimeout(timer); timer = null
  if (pendente) { const { id, texto } = pendente; pendente = null; anotar(id, texto) }
}
function digitar(v) {
  rascunho.value = v
  pendente = { id: props.localId, texto: v }
  clearTimeout(timer)
  timer = setTimeout(gravar, 600)
}
// outro local: grava o que ficou do anterior e mostra a nota do novo
watch(() => props.localId, () => { gravar(); rascunho.value = nota.value })
// a nota mudou por fora (importar, Desfazer, outra janela): o campo acompanha, se não estiver sendo editado
watch(nota, v => { if (!pendente && document.activeElement !== campo.value) rascunho.value = v })
// fechar ou recarregar a página (ou ir para outro app) logo depois de digitar não perde a nota
const aoEsconder = () => { if (document.visibilityState === 'hidden') gravar() }
window.addEventListener('pagehide', gravar)
document.addEventListener('visibilitychange', aoEsconder)
onBeforeUnmount(() => { gravar(); window.removeEventListener('pagehide', gravar); document.removeEventListener('visibilitychange', aoEsconder) })
</script>

<template>
  <section class="avaliacao" :aria-labelledby="idTitulo">
    <h4 :id="idTitulo">Sua avaliação</h4>
    <div class="aval-classes">
      <button v-for="c in CLASSES" :key="c.k" type="button" class="aval-btn" :class="'cur-' + c.k"
        :aria-pressed="atual === c.k" @click="classificar(localId, c.k)">{{ c.rotulo }}</button>
    </div>
    <textarea ref="campo" class="aval-nota" aria-label="Nota" placeholder="Nota (opcional)" rows="2" :maxlength="NOTA_MAX"
      :value="rascunho" @input="digitar($event.target.value)" @blur="gravar"></textarea>
    <button type="button" class="aval-proximo" @click="irParaProximoNaoAvaliado(localId)">
      Próximo não avaliado<ArrowRight class="ic" aria-hidden="true" />
    </button>
  </section>
</template>
