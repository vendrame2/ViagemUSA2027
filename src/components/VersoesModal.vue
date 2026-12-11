<script setup>
import { ui, versoes, restaurarVersao, dataHora } from '../store.js'
import { resumoPlano } from '../lib/versoes.js'

// Cópias guardadas neste aparelho antes de importar, usar a proposta inicial, limpar ou restaurar
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const linhaResumo = p => { const r = resumoPlano(p); return [plural(r.dias, 'dia', 'dias'), plural(r.paradas, 'parada', 'paradas'), plural(r.avaliacoes, 'avaliação', 'avaliações')].join(' · ') }
</script>

<template>
  <div class="modal" v-if="ui.showVersoes" @click.self="ui.showVersoes = false">
    <div class="box versoes">
      <h3 style="margin-top:0">Versões anteriores</h3>
      <p v-if="!versoes.length" class="versoes-vazio">Nenhuma cópia ainda. Elas são criadas antes de importar, usar a proposta inicial, limpar ou restaurar.</p>
      <template v-else>
        <p class="versoes-ajuda">{{ versoes.length === 1 ? '1 cópia, guardada' : `Últimas ${versoes.length} cópias, guardadas` }} só neste aparelho.</p>
        <ul class="versoes-lista">
          <li v-for="(v, i) in versoes" :key="v.em + i" class="versao">
            <div class="versao-txt">
              <b>{{ dataHora(v.em) }}</b> · {{ v.motivo }}
              <div class="versao-resumo">{{ linhaResumo(v.plano) }}</div>
            </div>
            <button type="button" @click="restaurarVersao(i)">Restaurar</button>
          </li>
        </ul>
      </template>
      <div class="modal-acts">
        <button type="button" @click="ui.showVersoes = false">Fechar</button>
      </div>
    </div>
  </div>
</template>
