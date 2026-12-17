<script setup>
import { computed, ref, watch } from 'vue'
import { plan } from '../store.js'
import { cambioIncomum, emReais, fmtBRL, fmtTaxa, fmtUSD, normalizarCambio } from '../lib/custos.js'
import { lerTaxa, escreverDinheiro } from '../lib/dinheiro.js'

// Câmbio US$→R$ (manual, com data): o mesmo campo em Indicadores e em Custos da viagem
const hojeLocal = () => new Date().toLocaleDateString('sv') // AAAA-MM-DD no fuso do aparelho
const brl = ref('')
const dataCambio = ref(hojeLocal())
const erro = ref('')
// os campos acompanham o plano: ao abrir a janela e quando o câmbio muda por fora (Desfazer, importar)
const sincronizar = () => { brl.value = escreverDinheiro(plan.cambio?.brlPorUsd); dataCambio.value = plan.cambio?.data ?? hojeLocal(); erro.value = '' }
watch(() => plan.cambio, sincronizar, { immediate: true })
// grava ao confirmar o campo e só se válido; valor vazio tira o câmbio (volta a só US$)
function aplicar() {
  if (String(brl.value ?? '').trim() === '') { delete plan.cambio; erro.value = ''; return }
  if (dataCambio.value > hojeLocal()) { erro.value = 'A data do câmbio não pode ser futura'; return }
  const taxa = lerTaxa(brl.value)
  if (Number.isNaN(taxa)) { erro.value = 'Use vírgula para os decimais (ex.: 5,4321)'; return }
  const c = normalizarCambio({ brlPorUsd: taxa, data: dataCambio.value })
  if (c) { plan.cambio = c; erro.value = '' }
  else erro.value = 'Câmbio de 0,50 a 20 reais por dólar, com a data'
}
// o que está no campo, ainda sem gravar: o exemplo e o aviso aparecem enquanto se digita
const digitado = computed(() => normalizarCambio({ brlPorUsd: lerTaxa(brl.value), data: hojeLocal() }))
</script>

<template>
  <section class="ind-secao ind-cambio">
    <h4>Câmbio</h4>
    <p>Os custos são somados em dólar. Informe o câmbio para ver em real.</p>
    <div class="ind-limites-campos">
      <label>1 US$ = R$ <input type="text" inputmode="decimal" autocomplete="off" placeholder="ex.: 5,40" v-model="brl" aria-label="R$ por US$" :aria-invalid="!!erro" @change="aplicar"></label>
      <label>em <input type="date" :max="hojeLocal()" v-model="dataCambio" aria-label="Data do câmbio" @change="aplicar"></label>
      <span v-if="digitado" class="custos-previa">{{ fmtUSD(100) }} = {{ fmtBRL(emReais(100, digitado)) }}</span>
    </div>
    <p v-if="erro" class="ind-erro" role="alert">{{ erro }}</p>
    <p v-else-if="cambioIncomum(digitado)" class="cambio-aviso" role="status">{{ fmtTaxa(digitado.brlPorUsd) }} por dólar está fora do comum: confira a vírgula (ex.: 5,40).</p>
    <p v-else-if="!plan.cambio" class="ind-nota">Informe o câmbio para ver em R$.</p>
  </section>
</template>
