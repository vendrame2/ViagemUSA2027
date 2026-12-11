<script setup>
import { ref, computed } from 'vue'
import { TriangleAlert } from 'lucide-vue-next'
import { ui, importPlan, comparacaoImportacao } from '../store.js'

const text = ref('')
// comparação Atual × Arquivo assim que o texto é um plano válido
const comparacao = computed(() => comparacaoImportacao(text.value))
const diaMes = iso => { const d = new Date(iso); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') }
function close() { ui.showImport = false; text.value = '' }
function doImport() {
  let ok
  try { ok = importPlan(text.value) } catch { alert('JSON inválido ou fora do formato do plano.'); return }
  if (ok) close()
}
function onFile(e) { const f = e.target.files[0]; if (f) f.text().then(t => { text.value = t }) }
</script>

<template>
  <div class="modal" v-if="ui.showImport" @click.self="close">
    <div class="box">
      <h3 style="margin-top:0">Importar plano</h3>
      <p style="font-size:13px">Escolha o arquivo .json exportado (por exemplo, da pasta compartilhada do OneDrive) ou cole o conteúdo abaixo. O plano atual será substituído.</p>
      <input type="file" accept=".json,application/json" @change="onFile">
      <textarea v-model="text" placeholder="{ ... }"></textarea>
      <template v-if="comparacao">
        <table class="comparacao">
          <thead><tr><th></th><th>Atual</th><th>Arquivo</th></tr></thead>
          <tbody>
            <tr v-for="l in comparacao.linhas" :key="l.campo" :class="{ perde: l.perde }">
              <td>{{ l.rotulo }}</td><td>{{ l.atual }}</td><td>{{ l.arquivo }}<span v-if="l.perde" class="perde-aviso"> <TriangleAlert class="ic" aria-hidden="true" />serão perdidas</span></td>
            </tr>
          </tbody>
        </table>
        <p v-if="comparacao.inicial" class="nota-copia">O plano atual ainda é a proposta inicial, sem alterações.</p>
        <p v-if="comparacao.maisAntigo" class="aviso-antigo"><TriangleAlert class="ic" aria-hidden="true" />Arquivo mais antigo que a última alteração deste plano ({{ diaMes(comparacao.editadoEm) }})</p>
        <p class="nota-copia">Uma cópia do plano atual fica em Versões anteriores.</p>
      </template>
      <div class="modal-acts">
        <button @click="close">Cancelar</button>
        <button class="primary" @click="doImport">Importar</button>
      </div>
    </div>
  </div>
</template>
