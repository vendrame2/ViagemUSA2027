<script setup>
import { ref, computed, watch } from 'vue'
import { TriangleAlert } from 'lucide-vue-next'
import { ui, byId, importPlan, comparacaoImportacao } from '../store.js'
import { lerPlano } from '../lib/validacao.js'

const text = ref('')
// comparação Atual × Arquivo assim que o texto é um plano válido
// leitura (JSON → migração → normalização, com erro compreensível e avisos do que será ignorado)
const lido = computed(() => (text.value.trim() ? lerPlano(text.value, byId) : null))
const comparacao = computed(() => comparacaoImportacao(lido.value))
const diaMes = iso => { const d = new Date(iso); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') }
const erroVazio = ref(false)
watch(text, () => { erroVazio.value = false }) // inclusive quando o texto vem do arquivo escolhido
function close() { ui.showImport = false; text.value = '' }
// o erro (JSON inválido, não é plano, versão mais nova) já aparece no lugar: Importar não faz nada
function doImport() {
  if (!text.value.trim()) { erroVazio.value = true; return }
  if (!comparacao.value || comparacao.value.erro) return
  if (importPlan(lido.value)) close()
}
function onFile(e) { const f = e.target.files[0]; if (f) f.text().then(t => { text.value = t }) }
</script>

<template>
  <div class="modal" v-if="ui.showImport" @click.self="close">
    <div class="box">
      <h3 style="margin-top:0">Importar plano</h3>
      <p style="font-size:13px">Escolha o arquivo .json exportado (por exemplo, da pasta compartilhada do OneDrive) ou cole o conteúdo abaixo. O plano atual será substituído.</p>
      <input type="file" accept=".json,application/json" @change="onFile">
      <textarea v-model="text" placeholder="{ ... }" aria-label="Conteúdo do plano (JSON)"></textarea>
      <p v-if="comparacao?.erro" class="import-erro" role="status"><TriangleAlert class="ic" aria-hidden="true" />{{ comparacao.erro }}</p>
      <p v-else-if="erroVazio" class="import-erro" role="alert"><TriangleAlert class="ic" aria-hidden="true" />Escolha um arquivo ou cole o conteúdo do plano.</p>
      <template v-if="comparacao && !comparacao.erro">
        <table class="comparacao">
          <thead><tr><th></th><th>Atual</th><th>Arquivo</th></tr></thead>
          <tbody>
            <tr v-for="l in comparacao.linhas" :key="l.campo" :class="{ perde: l.perde }">
              <td>{{ l.rotulo }}</td><td>{{ l.atual }}</td><td>{{ l.arquivo }}<span v-if="l.perde" class="perde-aviso"> <TriangleAlert class="ic" aria-hidden="true" />serão perdidas</span></td>
            </tr>
          </tbody>
        </table>
        <div v-if="comparacao.avisos.length" class="import-avisos" role="status">
          <p><b>Ao importar:</b></p>
          <ul><li v-for="a in comparacao.avisos" :key="a">{{ a }}</li></ul>
        </div>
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
