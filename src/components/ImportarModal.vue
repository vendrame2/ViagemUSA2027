<script setup>
import { ref } from 'vue'
import { ui, importPlan, notify } from '../store.js'

const text = ref('')
function close() { ui.showImport = false; text.value = '' }
function doImport() {
  try { importPlan(text.value); close(); notify('Plano importado') } catch { alert('JSON inválido ou fora do formato do plano.') }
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
      <div class="modal-acts">
        <button @click="close">Cancelar</button>
        <button class="primary" @click="doImport">Importar</button>
      </div>
    </div>
  </div>
</template>
