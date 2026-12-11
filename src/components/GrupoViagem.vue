<script setup>
import { computed, ref } from 'vue'
import { X, Plus, Trash2, Lock } from 'lucide-vue-next'
import { FAIXAS, PESSOAS_MAX, resumoGrupo, novaPessoa } from '../lib/grupo.js'
import { plan, ui } from '../store.js'

// Tela "Grupo da viagem": uma linha por pessoa, sem nome. Dado pessoal: fica só neste aparelho e no
// plano exportado (OneDrive). Idade/altura gravam ao confirmar o campo e só se válidas.
const fechar = () => { ui.grupo = false }
const pessoas = computed(() => plan.grupo?.pessoas || [])
const resumo = computed(() => resumoGrupo(plan.grupo))
const erro = ref('')

function adicionar() {
  if (!plan.grupo) plan.grupo = { pessoas: [] }
  if (plan.grupo.pessoas.length < PESSOAS_MAX) plan.grupo.pessoas.push(novaPessoa('adulto'))
}
function tirar(i) {
  plan.grupo.pessoas.splice(i, 1)
  if (!plan.grupo.pessoas.length) delete plan.grupo
  erro.value = ''
}
const LIMITES = { idade: [0, 120, 'Idade de 0 a 120 anos (número inteiro)'], alturaCm: [40, 250, 'Altura de 40 a 250 cm (número inteiro)'] }
function definir(p, campo, texto) {
  const [min, max, msg] = LIMITES[campo]
  if (texto === '') { delete p[campo]; erro.value = ''; return }
  const v = Number(texto)
  if (Number.isInteger(v) && v >= min && v <= max) { p[campo] = v; erro.value = '' }
  else erro.value = msg
}
function contextoIA(marcado) {
  if (marcado) plan.grupo.contextoIA = true
  else delete plan.grupo.contextoIA
}
</script>

<template>
  <div class="modal" v-if="ui.grupo" @click.self="fechar">
    <div class="box grupo-viagem" role="dialog" aria-label="Grupo da viagem">
      <div class="phhead">
        <h3>Grupo da viagem</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>
      <p class="grupo-aviso"><Lock class="ic" aria-hidden="true" />Fica só neste aparelho e no plano que você exportar (OneDrive). Não vai para o site. Sem nomes: cada pessoa aparece pela ordem.</p>

      <ul v-if="pessoas.length" class="grupo-lista">
        <li v-for="(p, i) in pessoas" :key="p.uid" class="grupo-pessoa">
          <b>Pessoa {{ i + 1 }}</b>
          <select :value="p.faixa" :aria-label="`Faixa da Pessoa ${i + 1}`" @change="p.faixa = $event.target.value">
            <option v-for="f in FAIXAS" :key="f.k" :value="f.k">{{ f.rotulo }}</option>
          </select>
          <label>Idade <input type="number" min="0" max="120" step="1" :value="p.idade ?? ''" :aria-label="`Idade da Pessoa ${i + 1}`" @change="definir(p, 'idade', $event.target.value)"></label>
          <label>Altura (cm) <input type="number" min="40" max="250" step="1" :value="p.alturaCm ?? ''" :aria-label="`Altura (cm) da Pessoa ${i + 1}`" @change="definir(p, 'alturaCm', $event.target.value)"></label>
          <button type="button" class="perigo" :aria-label="`Tirar Pessoa ${i + 1}`" title="Tirar" @click="tirar(i)"><Trash2 class="ic" aria-hidden="true" />Tirar</button>
        </li>
      </ul>
      <p v-else class="ind-vazio">Grupo não configurado: indicadores e alertas tratam o grupo como desconhecido.</p>
      <p v-if="erro" class="grupo-erro" role="alert">{{ erro }}</p>

      <div class="grupo-rodape">
        <button type="button" aria-label="Adicionar pessoa" :disabled="pessoas.length >= PESSOAS_MAX" @click="adicionar"><Plus class="ic" aria-hidden="true" />pessoa</button>
        <span class="grupo-resumo">{{ resumo.texto }}</span>
      </div>
      <label v-if="pessoas.length" class="grupo-ia"><input type="checkbox" :checked="plan.grupo?.contextoIA === true" @change="contextoIA($event.target.checked)"> Incluir no contexto para IA</label>
      <p class="ind-nota">Idade e altura são opcionais: servem para comparar com as restrições dos locais (idade e altura mínimas).</p>
    </div>
  </div>
</template>
