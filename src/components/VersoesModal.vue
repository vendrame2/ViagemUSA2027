<script setup>
import { ref } from 'vue'
import { Download } from 'lucide-vue-next'
import { useJanela } from '../lib/useJanela.js'
import { ui, versoes, restaurarVersao, dataHora, baixarArquivo, linhaDoAparelho } from '../store.js'
import { resumoPlano } from '../lib/versoes.js'

// Cópias guardadas neste aparelho antes de importar, usar a proposta inicial, limpar ou restaurar
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const fechar = () => { ui.showVersoes = false }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.showVersoes, fechar })
// baixar a cópia como estava (ex.: a guardada ao abrir um plano com itens inválidos, para conferir ou corrigir)
const baixar = v => baixarArquivo(`nyc2027-versao-${String(v.em).slice(0, 10)}.json`, JSON.stringify(v.plano, null, 2), 'Versão do plano NYC 2027')
const linhaResumo = p => { const r = resumoPlano(p); return [plural(r.dias, 'dia', 'dias'), plural(r.paradas, 'parada', 'paradas'), plural(r.avaliacoes, 'avaliação', 'avaliações'), r.limites && 'limites do esforço próprios'].filter(Boolean).join(' · ') }
</script>

<template>
  <div class="modal" v-if="ui.showVersoes" @click.self="fechar">
    <div ref="caixa" class="box versoes" role="dialog" aria-modal="true" aria-labelledby="titulo-versoes">
      <h3 id="titulo-versoes" style="margin-top:0">Versões</h3>
      <p v-if="linhaDoAparelho()" class="import-datas">{{ linhaDoAparelho() }}</p>
      <p v-if="!versoes.length" class="versoes-vazio">Nenhuma cópia ainda. Elas são criadas antes de importar, usar a proposta inicial, limpar ou restaurar.</p>
      <template v-else>
        <p class="versoes-ajuda">{{ versoes.length === 1 ? '1 cópia, guardada' : `Últimas ${versoes.length} cópias, guardadas` }} só neste aparelho.</p>
        <ul class="versoes-lista">
          <li v-for="(v, i) in versoes" :key="v.em + i" class="versao">
            <div class="versao-txt">
              <b>{{ dataHora(v.em) }}</b> · {{ v.motivo }}
              <div class="versao-resumo">{{ linhaResumo(v.plano) }}</div>
            </div>
            <div class="versao-acoes">
              <button type="button" :aria-label="`Baixar a versão de ${dataHora(v.em)}`" @click="baixar(v)"><Download class="ic" aria-hidden="true" />Baixar</button>
              <button type="button" @click="restaurarVersao(i)">Restaurar</button>
            </div>
          </li>
        </ul>
      </template>
      <div class="modal-acts">
        <button type="button" @click="fechar">Fechar</button>
      </div>
    </div>
  </div>
</template>
