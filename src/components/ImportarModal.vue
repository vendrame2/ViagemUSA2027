<script setup>
import { ref, computed, watch } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { TriangleAlert, Download, Lock, ChevronDown } from 'lucide-vue-next'
import { ui, plan, byId, importPlan, comparacaoImportacao, baixarArquivo, dadosParaContexto, dataHora, linhaDoAparelho } from '../store.js'
import { diferencasPlanos, resumoPerdas } from '../lib/diferencas.js'
import { soltarReferencias } from '../lib/plano.js'
import { lerPlano, ehRespostaDeIA } from '../lib/validacao.js'
import { montarContexto } from '../lib/contextoIA.js'
import catalogo from '../data/locais.json'
import esquema from '../../docs/contrato-dados/plano.schema.json'

const text = ref('')
// "Tudo" substitui o plano; "Só o roteiro" usa os dias do arquivo e mantém o resto do plano atual
// (já vem marcado quando o arquivo é a resposta de uma IA)
const modo = ref('tudo')
const modoManual = ref(false) // a escolha da pessoa vale até o texto ser apagado
const ehDeIA = computed(() => ehRespostaDeIA(text.value))
watch(ehDeIA, ia => { if (!modoManual.value && ia) modo.value = 'roteiro' })
watch(text, t => { if (!t.trim()) { modoManual.value = false; modo.value = 'tudo' } })
// leitura (JSON → migração → normalização, com erro compreensível e avisos do que será ignorado)
const lido = computed(() => (text.value.trim() ? lerPlano(text.value, byId, modo.value === 'roteiro' ? { base: plan } : {}) : null))
const comparacao = computed(() => comparacaoImportacao(lido.value))
// O que muda item a item (#15): seções com as perdas primeiro, até 30 linhas cada
const LIMITE_LINHAS = 30
// linha de sim/não (limites do esforço próprios) em vez de 1/0
const valorLinha = (l, v) => (l.campo === 'limites' ? (v ? 'sim' : 'não') : v)
const diferencas = computed(() => {
  const c = comparacao.value
  if (!c || c.erro || !lido.value?.plano) return null
  // sem as referências que o app deixa penduradas para o Desfazer (o arquivo exportado não as leva)
  const d = diferencasPlanos(soltarReferencias(plan), lido.value.plano, byId, { inicial: c.inicial })
  const SECOES = [['dias', 'Dias'], ['paradas', 'Paradas'], ...(modo.value === 'roteiro' ? [] : [['avaliacoes', 'Avaliações'], ['outros', 'Outros']])]
  const secoes = SECOES.map(([k, rotulo]) => {
    const ls = [...d[k].filter(l => l.perda), ...d[k].filter(l => !l.perda)]
    return { k, rotulo, total: ls.length, linhas: ls.slice(0, LIMITE_LINHAS), resto: Math.max(0, ls.length - LIMITE_LINHAS), temPerda: ls.some(l => l.perda) }
  }).filter(s => s.total)
  // o que falta no arquivo, por tipo (as seções e, da tabela, grupo, lançamentos e eventos)
  const perdido = campo => { const l = c.linhas.find(x => x.campo === campo); return l?.perde ? l.atual - l.arquivo : 0 }
  const falta = resumoPerdas(d.perdas, { pessoas: perdido('pessoas'), lancamentos: perdido('lancamentos'), eventos: perdido('eventos') })
  return { secoes, falta }
})
const linhaAparelho = computed(() => (comparacao.value && !comparacao.value.erro ? linhaDoAparelho(comparacao.value.editadoEm, comparacao.value.importado) : ''))
const erroVazio = ref(false)
watch(text, () => { erroVazio.value = false }) // inclusive quando o texto vem do arquivo escolhido
function close() { ui.showImport = false; text.value = '' }
// fechar pela pessoa (Esc, fundo, Cancelar): com texto colado, pergunta antes de descartar
function fechar() { if (text.value.trim() && !confirm('Descartar o texto colado?')) return; close() }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.showImport, fechar })
// o erro (JSON inválido, não é plano, versão mais nova) já aparece no lugar: Importar não faz nada
function doImport() {
  if (!text.value.trim()) { erroVazio.value = true; return }
  if (!comparacao.value || comparacao.value.erro) return
  if (importPlan(lido.value)) close()
}
function onFile(e) { const f = e.target.files[0]; if (f) f.text().then(t => { text.value = t }) }

// ---------- planejar com uma IA: baixar o contexto (nada é enviado pelo app) ----------
const iaGrupo = ref(plan.grupo?.contextoIA === true)
const iaNotas = ref(true)
function baixarContexto() {
  const grupo = Boolean(plan.grupo) && iaGrupo.value
  const ctx = montarContexto({ plano: JSON.parse(JSON.stringify(plan)), catalogo, ...dadosParaContexto({ grupo }), esquema, opcoes: { grupo, notas: iaNotas.value } })
  baixarArquivo(`nyc2027-contexto-ia-${new Date().toLocaleDateString('sv')}.json`, JSON.stringify(ctx), 'Contexto para IA · NYC 2027')
}
</script>

<template>
  <div class="modal" v-if="ui.showImport" @click.self="fechar">
    <div ref="caixa" class="box" role="dialog" aria-modal="true" aria-labelledby="titulo-importar">
      <h3 id="titulo-importar" style="margin-top:0">Importar plano</h3>
      <p style="font-size:13px">Escolha o arquivo .json exportado (por exemplo, da pasta compartilhada do OneDrive) ou cole o conteúdo abaixo. O plano atual será substituído (inteiro, ou só o roteiro, se você escolher).</p>
      <section class="import-ia" aria-labelledby="import-ia-titulo">
        <h4 id="import-ia-titulo">Planejar com uma IA</h4>
        <p>1) Baixe o contexto; 2) envie à IA que preferir e peça a reorganização; 3) cole ou abra a resposta abaixo. <Lock class="ic" aria-hidden="true" />Nenhum dado é enviado pelo app: o arquivo fica neste aparelho até você escolher para onde mandar.</p>
        <label v-if="plan.grupo"><input type="checkbox" v-model="iaGrupo"> Incluir o perfil do grupo</label>
        <label><input type="checkbox" v-model="iaNotas"> Incluir notas e observações</label>
        <button type="button" @click="baixarContexto"><Download class="ic" aria-hidden="true" />Baixar contexto para IA</button>
        <p class="import-ia-nota">Ao enviar, peça: <q>Siga as instruções do campo "instrucoes" deste arquivo e responda só com o JSON pedido.</q></p>
        <p class="import-ia-nota">Links de reserva, capas e os lançamentos de custos (só os totais) não entram; os endereços das atividades entram, para a IA saber onde ficam.</p>
      </section>
      <input type="file" accept=".json,application/json" aria-label="Escolher arquivo do plano" @change="onFile">
      <textarea v-model="text" placeholder="{ ... }" aria-label="Conteúdo do plano (JSON)"></textarea>
      <p v-if="comparacao?.erro" class="import-erro" role="status"><TriangleAlert class="ic" aria-hidden="true" />{{ comparacao.erro }}</p>
      <p v-else-if="erroVazio" class="import-erro" role="alert"><TriangleAlert class="ic" aria-hidden="true" />Escolha um arquivo ou cole o conteúdo do plano.</p>
      <template v-if="comparacao && !comparacao.erro">
        <blockquote v-if="lido?.explicacao" class="import-explicacao"><b>Explicação da IA:</b> {{ lido.explicacao }}</blockquote>
        <fieldset class="import-modo">
          <legend>O que importar</legend>
          <label><input type="radio" name="modo-importar" value="tudo" v-model="modo" @change="modoManual = true"> Tudo (substitui o plano inteiro)</label>
          <label><input type="radio" name="modo-importar" value="roteiro" v-model="modo" @change="modoManual = true"> Só o roteiro (dias e paradas; mantém grupo, avaliações, capas, custos, câmbio e eventos)</label>
        </fieldset>
        <div class="import-datas">
          <p v-if="linhaAparelho">{{ linhaAparelho }}</p>
          <p>{{ comparacao.arquivoEm ? 'Arquivo: exportado em ' + dataHora(comparacao.arquivoEm) : 'Arquivo: sem data de exportação' }}</p>
        </div>
        <section v-if="diferencas" class="import-dif" aria-labelledby="titulo-dif">
          <h4 id="titulo-dif">O que muda</h4>
          <p v-if="!diferencas.secoes.length" class="nota-copia">{{ modo === 'roteiro' ? 'O roteiro do arquivo é igual ao deste aparelho.' : 'O roteiro e as avaliações do arquivo são iguais aos deste aparelho.' }}</p>
          <details v-for="s in diferencas.secoes" :key="s.k" class="dif-secao" :open="s.temPerda">
            <summary><ChevronDown class="seta" aria-hidden="true" />{{ s.rotulo }} ({{ s.total }})</summary>
            <ul>
              <li v-for="(l, i) in s.linhas" :key="i" :class="{ 'dif-perda': l.perda }">{{ l.texto }}<span v-if="l.perda" class="dif-aqui"> <TriangleAlert class="ic" aria-hidden="true" />só neste aparelho</span></li>
            </ul>
            <p v-if="s.resto" class="dif-resto">e mais {{ s.resto }}</p>
          </details>
        </section>
        <p v-if="comparacao.maisNovo && diferencas?.falta" class="aviso-novo"><TriangleAlert class="ic" aria-hidden="true" />O arquivo é mais novo, mas não tem coisas deste aparelho: {{ diferencas.falta }}</p>
        <table class="comparacao">
          <thead><tr><th></th><th>Atual</th><th>Arquivo</th></tr></thead>
          <tbody>
            <tr v-for="l in comparacao.linhas" :key="l.campo" :class="{ perde: l.perde }">
              <td>{{ l.rotulo }}</td><td>{{ valorLinha(l, l.atual) }}</td><td>{{ valorLinha(l, l.arquivo) }}<span v-if="l.perde" class="perde-aviso"> <TriangleAlert class="ic" aria-hidden="true" />{{ l.campo === 'limites' ? 'voltam os padrões' : 'serão perdidas' }}</span></td>
            </tr>
          </tbody>
        </table>
        <div v-if="comparacao.avisos.length" class="import-avisos" role="status">
          <p><b>Ao importar:</b></p>
          <ul><li v-for="a in comparacao.avisos" :key="a">{{ a }}</li></ul>
        </div>
        <p v-if="comparacao.inicial" class="nota-copia">O plano atual ainda é a proposta inicial, sem alterações.</p>
        <p v-if="comparacao.maisAntigo" class="aviso-antigo"><TriangleAlert class="ic" aria-hidden="true" />Arquivo ({{ dataHora(comparacao.arquivoEm) }}) mais antigo que a última alteração deste plano ({{ dataHora(comparacao.editadoEm) }})</p>
        <p class="nota-copia">Uma cópia do plano atual fica em Versões.</p>
      </template>
      <div class="modal-acts">
        <button @click="fechar">Cancelar</button>
        <button class="primary" @click="doImport">Importar</button>
      </div>
    </div>
  </div>
</template>
