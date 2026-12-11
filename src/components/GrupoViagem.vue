<script setup>
import { computed, ref } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X, Plus, Trash2, Lock } from 'lucide-vue-next'
import { FAIXAS, PESSOAS_MAX, resumoGrupo, novaPessoa } from '../lib/grupo.js'
import { plan, ui, notify } from '../store.js'

// Tela "Grupo da viagem": uma linha por pessoa, sem nome. Dado pessoal: fica só neste aparelho e no
// plano exportado (OneDrive). Idade/altura gravam ao confirmar o campo e só se válidas.
const fechar = () => { ui.grupo = false }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.grupo, fechar })
const pessoas = computed(() => plan.grupo?.pessoas || [])
const resumo = computed(() => resumoGrupo(plan.grupo))
const erro = ref(null) // { i, campo, msg } — erro de um campo de uma pessoa

function adicionar() {
  if (!plan.grupo) plan.grupo = { pessoas: [] }
  if (plan.grupo.pessoas.length < PESSOAS_MAX) plan.grupo.pessoas.push(novaPessoa('adulto'))
}
function tirar(i) {
  const antes = JSON.parse(JSON.stringify(plan.grupo)) // o grupo inteiro (inclusive "contexto para IA")
  plan.grupo.pessoas.splice(i, 1)
  if (!plan.grupo.pessoas.length) delete plan.grupo
  erro.value = null
  notify(`Pessoa ${i + 1} tirada`, { rotulo: 'Desfazer', fn: () => { plan.grupo = antes } })
}
const LIMITES = { idade: [0, 120, 'idade de 0 a 120 anos (número inteiro)'], alturaCm: [40, 250, 'altura de 40 a 250 cm (número inteiro)'] }
// grava ao confirmar o campo; inválido (inclusive texto que o campo numérico não aceita, como "-")
// não grava nem apaga: o campo volta ao valor salvo e o erro aparece na linha da pessoa
function definir(p, campo, ev, i) {
  const el = ev.target
  const [min, max, msg] = LIMITES[campo]
  const recusar = () => { erro.value = { i, campo, msg: `Pessoa ${i + 1}: ${msg}` }; el.value = p[campo] ?? '' }
  if (el.validity?.badInput) return recusar()
  if (el.value === '') { delete p[campo]; erro.value = null; return }
  const v = Number(el.value)
  if (Number.isInteger(v) && v >= min && v <= max) { p[campo] = v; erro.value = null }
  else recusar()
}
const invalido = (i, campo) => erro.value?.i === i && erro.value?.campo === campo
function contextoIA(marcado) {
  if (marcado) plan.grupo.contextoIA = true
  else delete plan.grupo.contextoIA
}
</script>

<template>
  <div class="modal" v-if="ui.grupo" @click.self="fechar">
    <div ref="caixa" class="box grupo-viagem" role="dialog" aria-modal="true" aria-label="Grupo da viagem">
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
          <label>Idade <input type="number" inputmode="numeric" min="0" max="120" step="1" :value="p.idade ?? ''" :aria-label="`Idade da Pessoa ${i + 1}`"
            :aria-invalid="invalido(i, 'idade')" :aria-describedby="invalido(i, 'idade') ? 'grupo-erro' : undefined" @change="definir(p, 'idade', $event, i)"></label>
          <label>Altura (cm) <input type="number" inputmode="numeric" min="40" max="250" step="1" :value="p.alturaCm ?? ''" :aria-label="`Altura (cm) da Pessoa ${i + 1}`"
            :aria-invalid="invalido(i, 'alturaCm')" :aria-describedby="invalido(i, 'alturaCm') ? 'grupo-erro' : undefined" @change="definir(p, 'alturaCm', $event, i)"></label>
          <button type="button" class="perigo" :aria-label="`Tirar Pessoa ${i + 1}`" title="Tirar" @click="tirar(i)"><Trash2 class="ic" aria-hidden="true" />Tirar</button>
          <p v-if="erro?.i === i" id="grupo-erro" class="grupo-erro" role="alert">{{ erro.msg }}</p>
        </li>
      </ul>
      <p v-else class="ind-vazio">Grupo não configurado: indicadores e alertas tratam o grupo como desconhecido.</p>

      <div class="grupo-rodape">
        <button type="button" aria-label="Adicionar pessoa" :disabled="pessoas.length >= PESSOAS_MAX" @click="adicionar"><Plus class="ic" aria-hidden="true" />pessoa</button>
        <span class="grupo-resumo">{{ resumo.texto }}</span>
      </div>
      <label v-if="pessoas.length" class="grupo-ia"><input type="checkbox" :checked="plan.grupo?.contextoIA === true" @change="contextoIA($event.target.checked)"> Incluir no contexto para IA</label>
      <p class="ind-nota">Idade e altura são opcionais: servem para comparar com as restrições dos locais (idade e altura mínimas).</p>
    </div>
  </div>
</template>
