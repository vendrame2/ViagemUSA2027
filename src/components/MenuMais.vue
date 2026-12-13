<script setup>
import { nextTick, ref } from 'vue'
import { Ellipsis, History, RotateCcw, Trash2 } from 'lucide-vue-next'
import { ui, resetPlan, clearPlan } from '../store.js'

// Topo do PC: as ações menos usadas (Versões, Proposta inicial, Limpar) num menu "Mais", para o topo
// caber numa linha (decisão do dono, 12/12). Esc fecha e devolve o foco; setas andam entre os itens.
const aberto = ref(false)
const botao = ref(null)
const lista = ref(null)
const itens = () => [...(lista.value?.querySelectorAll('[role="menuitem"]') || [])]
function alternar() {
  aberto.value = !aberto.value
  if (aberto.value) nextTick(() => itens()[0]?.focus())
}
function fechar() { aberto.value = false; botao.value?.focus() }
// o item some com o menu: o foco volta ao "Mais" antes da ação (a janela aberta o devolve ali ao fechar)
function act(fn) { fechar(); fn() }
function tecla(e) {
  const l = itens(), i = l.indexOf(document.activeElement)
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar() }
  else if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length]?.focus() }
  else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length]?.focus() }
  else if (e.key === 'Tab') aberto.value = false
}
</script>

<template>
  <div class="menu-mais">
    <button ref="botao" type="button" aria-haspopup="menu" :aria-expanded="aberto" title="Versões, proposta inicial e limpar" @click="alternar">
      <Ellipsis class="ic" aria-hidden="true" /><span class="rotulo">Mais</span>
    </button>
    <template v-if="aberto">
      <div class="menu-veu" @click="aberto = false"></div>
      <div ref="lista" class="menu-lista" role="menu" @keydown="tecla">
        <button type="button" role="menuitem" title="Cópias guardadas antes de importar, limpar ou usar a proposta" @click="act(() => ui.showVersoes = true)"><History class="ic" aria-hidden="true" />Versões</button>
        <button type="button" role="menuitem" title="Voltar à proposta do Roteiro_USA_2027.md" @click="act(resetPlan)"><RotateCcw class="ic" aria-hidden="true" />Proposta inicial</button>
        <button type="button" role="menuitem" title="Esvaziar todos os dias" @click="act(clearPlan)"><Trash2 class="ic" aria-hidden="true" />Limpar</button>
      </div>
    </template>
  </div>
</template>
