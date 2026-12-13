<script setup>
import { computed, ref, watch } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X } from 'lucide-vue-next'
import DistribuicaoTempo from './DistribuicaoTempo.vue'
import { indicadoresDaViagem } from '../lib/indicadores.js'
import { resumoGrupo } from '../lib/grupo.js'
import { fmtKm, fmtMin, LIMITES_PADRAO, normalizarLimites } from '../lib/calculos.js'
import { plan, byId, stats, ui, alertasDoDia, custos, estadoDetalhes, lancamentosDoDia, lancamentosDaViagem, caminhadas } from '../store.js'
import { blocoCusto } from '../lib/custosTexto.js'
import { fmtUSD, normalizarCambio } from '../lib/custos.js'
import { lerTaxa, escreverDinheiro } from '../lib/dinheiro.js'

// Painel "Indicadores da viagem": somas de todos os dias, uma linha por dia e os limites do
// esforço da família (gravados no plano, valem para o rótulo de todos os dias)
const fechar = () => { ui.indicadoresViagem = false }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.indicadoresViagem, fechar })
const v = computed(() => (ui.indicadoresViagem ? indicadoresDaViagem(plan.days, stats.value, byId) : null))
const NIVEL = { '': 'esf-leve', warn: 'esf-mod', bad: 'esf-pes' }
const tempoOuTraco = m => (m ? fmtMin(m) : '—')

// caminhada pelas ruas onde a rota já está guardada (#8); de onde vem o total
const camTotal = computed(() => {
  const cs = caminhadas.value, trechos = cs.reduce((s, c) => s + c.trechos, 0), pelasRuas = cs.reduce((s, c) => s + c.pelasRuas, 0)
  const km = cs.reduce((s, c) => s + c.km, 0)
  return { km, origem: !trechos || !pelasRuas ? 'estimado' : pelasRuas === trechos ? 'pelas ruas' : 'parcial pelas ruas' }
})
const tiles = computed(() => [
  { rotulo: 'Dias', valor: `${v.value.diasComParadas} de ${v.value.dias}`, fonte: 'com paradas' },
  { rotulo: 'Atrações', valor: String(v.value.paradasLocais), fonte: `${v.value.locaisDiferentes} locais diferentes` },
  { rotulo: 'Atividades', valor: String(v.value.atividades), fonte: 'refeições, descanso…' },
  { rotulo: 'Caminhada', valor: fmtKm(camTotal.value.km), fonte: `média ${fmtKm(v.value.diasComParadas ? camTotal.value.km / v.value.diasComParadas : 0)} por dia com paradas · ${camTotal.value.origem}` },
  { rotulo: 'Tempo total', valor: tempoOuTraco(v.value.totalMin), fonte: 'soma dos dias' },
  { rotulo: 'Deslocamentos', valor: tempoOuTraco(v.value.deslocamentoMin), fonte: 'estimado por trecho' },
  { rotulo: 'Dias pesados', valor: String(v.value.diasPesados), fonte: `acima de ${limites.value.moderado} pontos` },
  { rotulo: 'Alertas', valor: String(totalAlertas.value), fonte: `${conflitos.value} ${conflitos.value === 1 ? 'conflito' : 'conflitos'} · veja em cada dia` },
  { rotulo: 'Grupo', ...grupoTile.value },
  { rotulo: 'Custo familiar', ...blocoCusto(custos.value, plan.cambio, estadoDetalhes.value, lancamentosDaViagem.value) },
])
// perfil do grupo (dado pessoal, só no aparelho e no plano exportado)
const grupoTile = computed(() => {
  const r = resumoGrupo(plan.grupo)
  return r.total ? { valor: String(r.total), fonte: r.texto.split(': ')[1] } : { valor: '—', fonte: 'não configurado' }
})
const alertasPorDia = computed(() => plan.days.map((_, i) => alertasDoDia(i)))
const totalAlertas = computed(() => alertasPorDia.value.reduce((a, l) => a + l.length, 0))
const conflitos = computed(() => alertasPorDia.value.reduce((a, l) => a + l.filter(x => x.nivel === 'conflito').length, 0))

// ---------- câmbio US$→R$ (manual, com data) ----------
const hojeLocal = () => new Date().toLocaleDateString('sv') // AAAA-MM-DD no fuso do aparelho
const brl = ref('')
const dataCambio = ref(hojeLocal())
const erroCambio = ref('')
// os campos acompanham o plano: ao abrir a janela e quando o câmbio muda por fora (Desfazer, importar)
const sincronizarCambio = () => { brl.value = escreverDinheiro(plan.cambio?.brlPorUsd); dataCambio.value = plan.cambio?.data ?? hojeLocal(); erroCambio.value = '' }
sincronizarCambio()
watch(() => ui.indicadoresViagem, aberto => { if (aberto) sincronizarCambio() }, { immediate: true })
watch(() => plan.cambio, sincronizarCambio)
// grava ao confirmar o campo e só se válido; valor vazio tira o câmbio (volta a só US$)
function aplicarCambio() {
  if (String(brl.value ?? '').trim() === '') { delete plan.cambio; erroCambio.value = ''; return }
  if (dataCambio.value > hojeLocal()) { erroCambio.value = 'A data do câmbio não pode ser futura'; return }
  const taxa = lerTaxa(brl.value)
  if (Number.isNaN(taxa)) { erroCambio.value = 'Use vírgula para os decimais (ex.: 5,4321)'; return }
  const c = normalizarCambio({ brlPorUsd: taxa, data: dataCambio.value })
  if (c) { plan.cambio = c; erroCambio.value = '' }
  else erroCambio.value = 'Câmbio de 0,50 a 20 reais por dólar, com a data'
}

// ---------- limites do esforço ----------
const limites = computed(() => normalizarLimites(plan.limitesEsforco) || LIMITES_PADRAO)
const leve = ref(limites.value.leve)
const moderado = ref(limites.value.moderado)
const erro = ref('')
// campos acompanham o plano: ao abrir e quando ele muda por fora (Desfazer, importar…)
const sincronizar = () => { leve.value = limites.value.leve; moderado.value = limites.value.moderado; erro.value = '' }
watch(() => ui.indicadoresViagem, aberto => { if (aberto) sincronizar() }, { immediate: true })
watch(limites, sincronizar)
// ao digitar só avisa; grava ao confirmar o campo (sair dele ou Enter) e só se válido —
// assim um valor intermediário ("6" a caminho de "60") nunca vai para o plano da família
function validar() {
  const l = { leve: Number(leve.value), moderado: Number(moderado.value) }
  const ok = normalizarLimites(l)
  erro.value = ok ? ''
    : [l.leve, l.moderado].every(x => Number.isInteger(x) && x >= 1 && x <= 50)
      ? 'O limite do leve precisa ser menor que o do moderado'
      : 'Use números inteiros de 1 a 50'
  return ok
}
function aplicar() {
  const ok = validar()
  if (ok) plan.limitesEsforco = ok
}
function restaurar() {
  delete plan.limitesEsforco
  leve.value = LIMITES_PADRAO.leve
  moderado.value = LIMITES_PADRAO.moderado
  erro.value = ''
}
// coluna "Custo": marca "est." quando o valor vem (também) das estimativas de ingressos
function custoDoDiaTexto(i) {
  const r = custos.value.porDia[i]
  if (!r) return { valor: '—', estimado: false }
  const b = blocoCusto(r, undefined, estadoDetalhes.value, lancamentosDoDia(plan.days[i].uid))
  return { valor: b.valor, estimado: /US\$/.test(b.valor) && /estimad/.test(b.fonte || '') }
}
</script>

<template>
  <div class="modal" v-if="v" @click.self="fechar">
    <div ref="caixa" class="box indicadores ind-viagem" role="dialog" aria-modal="true" aria-label="Indicadores da viagem">
      <div class="phhead">
        <h3>Indicadores da viagem</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>

      <div class="ind-tiles">
        <div v-for="t in tiles" :key="t.rotulo" class="ind-tile">
          <span class="ind-rot">{{ t.rotulo }}</span>
          <b class="ind-val">{{ t.valor }}</b>
          <small class="ind-fonte">{{ t.fonte }}</small>
        </div>
      </div>

      <DistribuicaoTempo :tempo="v.tempo" vazio="Nenhuma parada na viagem." />

      <section class="ind-secao">
        <h4>Dia a dia</h4>
        <p v-if="!plan.days.length" class="ind-vazio">Nenhum dia no roteiro.</p>
        <!-- a tabela rola dentro da janela no celular (não a janela inteira) -->
        <div v-else class="ind-rolagem">
        <table class="ind-tabela ind-dias">
          <thead><tr><th>Dia</th><th class="ind-num">Caminhada</th><th class="ind-num">Tempo</th><th class="ind-num">Fim</th><th class="ind-col-esf">Esforço</th><th class="ind-num">Alertas</th><th class="ind-num">Custo</th></tr></thead>
          <tbody>
            <tr v-for="d in v.porDia" :key="d.i">
              <td><b>{{ d.date }}</b> <span class="ind-dia-tema">{{ d.title }}</span></td>
              <td class="ind-min">{{ d.paradas ? fmtKm(caminhadas[d.i]?.km ?? d.km) : '—' }}</td>
              <td class="ind-min">{{ tempoOuTraco(d.totalMin) }}</td>
              <td class="ind-min">{{ d.fim || '—' }}</td>
              <td class="ind-col-esf"><span v-if="d.level.label" class="esf" :class="NIVEL[d.level.cls]">{{ d.level.label }}</span></td>
              <td class="ind-min">{{ alertasPorDia[d.i].length || '—' }}</td>
              <td class="ind-min">{{ custoDoDiaTexto(d.i).valor }}<small v-if="custoDoDiaTexto(d.i).estimado" class="ind-est" title="Estimado pelos detalhes turísticos e pelo grupo"> est.</small></td>
            </tr>
          </tbody>
        </table>
        </div>
      </section>

      <section class="ind-secao ind-cambio">
        <h4>Câmbio</h4>
        <p>Os custos vêm em dólar (ingressos estimados pelos detalhes turísticos e pelo grupo). Informe o câmbio para ver em real.</p>
        <div class="ind-limites-campos">
          <label>1 US$ = R$ <input type="text" inputmode="decimal" autocomplete="off" placeholder="ex.: 5,40" v-model="brl" aria-label="R$ por US$" :aria-invalid="!!erroCambio" @change="aplicarCambio"></label>
          <label>em <input type="date" :max="hojeLocal()" v-model="dataCambio" aria-label="Data do câmbio" @change="aplicarCambio"></label>
        </div>
        <p v-if="erroCambio" class="ind-erro" role="alert">{{ erroCambio }}</p>
        <p v-else-if="!plan.cambio" class="ind-nota">Informe o câmbio para ver em R$.</p>
      </section>

      <section class="ind-secao ind-limites">
        <h4>Limites do esforço</h4>
        <p>Pontos de cada dia: atrações (esforço do catálogo) + caminhada (km × 1,5) + 2 se o tempo ativo passar de 9 h. Os limites valem para toda a família (vão no plano).</p>
        <div class="ind-limites-campos">
          <label>Leve até <input type="number" min="1" max="50" step="1" v-model.number="leve" aria-label="Leve até" :aria-invalid="!!erro" @input="validar" @change="aplicar"> pontos</label>
          <label>Moderado até <input type="number" min="1" max="50" step="1" v-model.number="moderado" aria-label="Moderado até" :aria-invalid="!!erro" @input="validar" @change="aplicar"> pontos</label>
          <button type="button" @click="restaurar">Restaurar padrão</button>
        </div>
        <p v-if="erro" class="ind-erro" role="alert">{{ erro }}</p>
        <p class="ind-nota">Acima do moderado, o dia é pesado. Estimativa para planejar, não avaliação médica.</p>
      </section>
    </div>
  </div>
</template>
