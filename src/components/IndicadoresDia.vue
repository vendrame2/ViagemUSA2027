<script setup>
import { computed, ref, watch } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X } from 'lucide-vue-next'
import DistribuicaoTempo from './DistribuicaoTempo.vue'
import AlertasDia from './AlertasDia.vue'
import { indicadoresDoDia } from '../lib/indicadores.js'
import { carregarDetalhes } from '../lib/detalhes.js'
import { fmtKm, fmtMin, origemCaminhada } from '../lib/calculos.js'
import { plan, byId, stats, ui, custos, estadoDetalhes, lancamentosDoDia, caminhadas, calcularPelasRuas, buscaRotas } from '../store.js'
import { blocoCusto } from '../lib/custosTexto.js'
import { eventosDoDia, rotuloStatusEvento, textoDatas, textoImpacto } from '../lib/eventos.js'

// Painel "Indicadores" de um dia: números com a origem, distribuição do tempo, ambiente e esforço
// explicado. Detalhes turísticos baixados sob demanda (como na ficha); sem eles, "indisponível".
const dia = computed(() => (ui.indicadoresDia !== null ? plan.days[ui.indicadoresDia] : null))
const fechar = () => { ui.indicadoresDia = null }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.indicadoresDia !== null && dia.value, fechar })
// eventos do período que caem neste dia (com o status: confirmado, previsão ou cancelado)
const eventosNoDia = computed(() => (dia.value ? eventosDoDia(plan.eventos, dia.value) : []))

const detalhes = ref(undefined) // undefined = carregando · null = indisponível · objeto = locais
watch(dia, async d => {
  if (!d || detalhes.value) return
  detalhes.value = undefined
  const r = await carregarDetalhes()
  detalhes.value = r ? r.locais : null
}, { immediate: true })

const ind = computed(() => dia.value && indicadoresDoDia(dia.value, stats.value[ui.indicadoresDia], byId, detalhes.value || null))
// caminhada pelas ruas (#8): soma a rota onde ela já está guardada; o botão busca as que faltam
const cam = computed(() => caminhadas.value[ui.indicadoresDia] || { km: 0, trechos: 0, pelasRuas: 0 })
const busca = computed(() => (dia.value ? buscaRotas[dia.value.uid] || null : null))
const faltamRotas = computed(() => cam.value.trechos > 0 && cam.value.pelasRuas < cam.value.trechos)
// um aviso sempre presente (o leitor de tela anuncia a troca do texto)
const textoRotas = computed(() => {
  const b = busca.value
  if (b?.emCurso) return `calculando ${b.feitas + 1} de ${b.total}…`
  if (!b?.terminou) return ''
  if (!faltamRotas.value) return 'Caminhada calculada pelas ruas.'
  return b.faltaram ? 'Sem conexão com o serviço de rotas: fica a estimativa' : ''
})
const statusRotas = ref(null)
async function pelasRuas() {
  const uid = dia.value.uid
  await calcularPelasRuas(ui.indicadoresDia)
  // terminou com tudo pelas ruas e o painel ainda é desse dia: o foco vai para o aviso (o botão sumiu)
  if (dia.value?.uid === uid && !faltamRotas.value) statusRotas.value?.focus()
}
const carregando = computed(() => detalhes.value === undefined)
const tempoOuTraco = m => (m ? fmtMin(m) : '—')
const virgula = s => s.replace('.', ',')
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
// pontos com 1 casa; logo acima de um limite, 2 casas para o total não contradizer o nível
const pontos = (x, total = false) => {
  const lim = ind.value?.esforco.limites
  const perto = total && lim && [lim.leve, lim.moderado].some(l => x > l && x < l + 0.05)
  return virgula(x.toFixed(perto ? 2 : 1))
}
const nomePontos = x => (Math.abs(x) < 2 ? 'ponto' : 'pontos') // 1,5 ponto · 2 pontos
const km = x => virgula(x.toFixed(2)) + ' km'
// fator dos detalhes: quantos locais têm e quantos não têm a informação
function fatorTexto(rotulo, f, n) {
  if (f.semInfo === n) return `${rotulo}: sem informação`
  const conhecidos = n - f.semInfo
  return `${rotulo}: ${f.sim} de ${plural(conhecidos, 'local', 'locais')} com informação` + (f.semInfo ? ` (${f.semInfo} sem informação)` : '')
}

const tiles = computed(() => {
  const i = ind.value
  const reservas = carregando.value ? { valor: '…', fonte: 'carregando detalhes' }
    : !i.reservas ? { valor: '—', fonte: 'indisponível (sem os detalhes turísticos)' }
      : { valor: plural(i.reservas.obrigatoria, 'obrigatória', 'obrigatórias'),
        fonte: (i.reservas.recomendada ? `${plural(i.reservas.recomendada, 'recomendada', 'recomendadas')} · ` : '')
          + (i.reservas.semInfo ? `parcial: ${plural(i.reservas.semInfo, 'local sem informação', 'locais sem informação')}` : 'detalhes turísticos') }
  return [
    { rotulo: 'Caminhada', valor: fmtKm(cam.value.km), fonte: origemCaminhada(cam.value) },
    { rotulo: 'Tempo total', valor: tempoOuTraco(i.totalMin), fonte: 'da saída ao fim' },
    { rotulo: 'Fim previsto', valor: i.fim ? '~' + i.fim : '—', fonte: dia.value.back ? 'com a volta ao hotel' : 'última parada' },
    { rotulo: 'Atrações', valor: String(i.atracoes), fonte: 'locais do catálogo' },
    { rotulo: 'Atividades', valor: String(i.atividades), fonte: 'refeições, descanso…' },
    { rotulo: 'Deslocamentos', valor: tempoOuTraco(i.deslocamentoMin), fonte: 'estimado por trecho' },
    { rotulo: 'Descanso', valor: tempoOuTraco(i.descansoMin), fonte: 'atividades de descanso' },
    { rotulo: 'Reservas', ...reservas },
    { rotulo: 'Custo familiar', ...blocoCusto(custos.value.porDia[ui.indicadoresDia] || { usd: 0, estimadas: 0, semPreco: 0 }, plan.cambio, estadoDetalhes.value, lancamentosDoDia(plan.days[ui.indicadoresDia]?.uid)) },
  ]
})


// medidor de 5 blocos pelos limites da família: leve 1–2, moderado 3–4, pesado 5
const blocos = computed(() => {
  const { total: t, limites: { leve, moderado } } = ind.value.esforco
  if (!dia.value.stops.length) return 0
  return t <= leve / 2 ? 1 : t <= leve ? 2 : t <= (leve + moderado) / 2 ? 3 : t <= moderado ? 4 : 5
})
const nivel = computed(() => stats.value[ui.indicadoresDia]?.level || { label: '', cls: '' })
const NIVEL = { '': 'esf-leve', warn: 'esf-mod', bad: 'esf-pes' }
const COR_NIVEL = { '': 'var(--ok)', warn: 'var(--warn)', bad: 'var(--bad)' }
</script>

<template>
  <div class="modal" v-if="dia && ind" @click.self="fechar">
    <div ref="caixa" class="box indicadores" role="dialog" aria-modal="true" :aria-label="'Indicadores · ' + dia.date">
      <div class="phhead">
        <h3>Indicadores · {{ dia.date }}</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>
      <p v-if="dia.title" class="ind-tema">{{ dia.title }}</p>

      <AlertasDia :dia="ui.indicadoresDia" />

      <div class="ind-tiles">
        <div v-for="t in tiles" :key="t.rotulo" class="ind-tile">
          <span class="ind-rot">{{ t.rotulo }}</span>
          <b class="ind-val">{{ t.valor }}</b>
          <small class="ind-fonte">{{ t.fonte }}</small>
        </div>
      </div>
      <div v-if="faltamRotas || busca?.emCurso" class="ind-rotas">
        <button type="button" :disabled="Boolean(busca?.emCurso)" @click="pelasRuas">Calcular pelas ruas</button>
      </div>
      <p ref="statusRotas" class="ind-rotas-status" :class="{ 'ind-rotas-erro': textoRotas.startsWith('Sem conexão') }" role="status" tabindex="-1">{{ textoRotas }}</p>

      <DistribuicaoTempo :tempo="ind.tempo" vazio="Nenhuma parada neste dia." />

      <section v-if="eventosNoDia.length" class="ind-secao ind-eventos">
        <h4>Eventos neste dia</h4>
        <ul>
          <li v-for="ev in eventosNoDia" :key="ev.uid"><b>{{ ev.nome }}</b> — {{ rotuloStatusEvento(ev.status) }} · {{ textoDatas(ev) }}<template v-if="textoImpacto(ev)"> · {{ textoImpacto(ev) }}</template></li>
        </ul>
      </section>

      <section class="ind-secao">
        <h4>Ambiente</h4>
        <p v-if="carregando">Carregando os detalhes turísticos…</p>
        <p v-else-if="!ind.ambiente">Ambiente indisponível (sem os detalhes turísticos).</p>
        <p v-else>{{ plural(ind.ambiente.externo, 'externo', 'externos') }} · {{ plural(ind.ambiente.interno, 'interno', 'internos') }} · {{ plural(ind.ambiente.misto, 'misto', 'mistos') }}<template v-if="ind.ambiente.semInfo"> · {{ ind.ambiente.semInfo }} sem informação</template>
          <small class="ind-fonte"> — detalhes turísticos ({{ ind.ambienteOrigem || 'estimado' }})</small></p>
      </section>

      <section class="ind-secao">
        <h4>Esforço físico <span v-if="nivel.label" class="esf" :class="NIVEL[nivel.cls]">{{ nivel.label }}</span></h4>
        <div class="ind-medidor" role="img" :aria-label="`Esforço ${nivel.label || 'sem paradas'}: ${blocos} de 5`">
          <i v-for="n in 5" :key="n" :style="{ background: n <= blocos ? COR_NIVEL[nivel.cls] : null }"></i>
        </div>
        <ul class="ind-explica">
          <li>Atrações: {{ pontos(ind.esforco.atracoes) }} {{ nomePontos(ind.esforco.atracoes) }} (esforço do catálogo: baixo 1, moderado 2, alto 3)</li>
          <li>{{ cam.pelasRuas ? 'Caminhada estimada (linha reta × 1,3)' : 'Caminhada' }}: {{ km(ind.caminhadaKm) }} × 1,5 = {{ pontos(ind.esforco.caminhada) }} {{ nomePontos(ind.esforco.caminhada) }}</li>
          <li>Tempo ativo: {{ tempoOuTraco(ind.ativoMin) }}<template v-if="ind.esforco.tempo"> — acima de 9 h, +2 pontos</template><template v-else> (só soma acima de 9 h)</template></li>
          <li><b>Total: {{ pontos(ind.esforco.total, true) }} {{ nomePontos(ind.esforco.total) }}</b> — leve até {{ ind.esforco.limites.leve }}, moderado até {{ ind.esforco.limites.moderado }}, pesado acima</li>
          <li v-if="ind.fatores && ind.fatores.locais">Nos detalhes turísticos (informativo, não soma pontos):
            {{ fatorTexto('escadas', ind.fatores.escadas, ind.fatores.locais) }};
            {{ fatorTexto('subida íngreme', ind.fatores.ingreme, ind.fatores.locais) }};
            {{ fatorTexto('muito tempo em pé', ind.fatores.emPeAlto, ind.fatores.locais) }}</li>
          <li v-else-if="!carregando">Fatores dos locais (escadas, subidas, tempo em pé): indisponível.</li>
        </ul>
        <p class="ind-nota">Estimativa para planejar o dia, não avaliação médica.</p>
      </section>
    </div>
  </div>
</template>
