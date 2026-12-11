<script setup>
import { computed, ref } from 'vue'
import { useJanela } from '../lib/useJanela.js'
import { X, Ticket } from 'lucide-vue-next'
import { STATUS_RESERVA, resumoReserva, reservaDaParada } from '../lib/reservas.js'
import { ehAtividade, nomeDaParada } from '../lib/atividades.js'
import { plan, ui, byId, necessidadeDosDetalhes, estadoDetalhes } from '../store.js'

// "Reservas da viagem": por dia, as reservas registradas (com o status) e as paradas que os detalhes
// turísticos dizem exigir ou recomendar reserva e que ainda não têm uma ("sem reserva registrada").
const fechar = () => { ui.reservas = false }
const caixa = ref(null)
useJanela(caixa, { aberta: () => ui.reservas, fechar })
const NEC = { obrigatoria: 'exige reserva', recomendada: 'reserva recomendada' }
const CONTAGEM = { nao_necessaria: ['não necessária', 'não necessárias'], pendente: ['pendente', 'pendentes'], indisponivel: ['com compra indisponível', 'com compra indisponível'],
  confirmada: ['confirmada', 'confirmadas'], paga: ['paga', 'pagas'], cancelada: ['cancelada', 'canceladas'], sem: ['sem reserva registrada', 'sem reserva registrada'] }
const dias = computed(() => plan.days.map((d, i) => {
  const vistos = new Set()
  const itens = []
  for (const s of d.stops) {
    const r = reservaDaParada(s)
    if (r) { itens.push({ s, r, nome: nomeDaParada(s, byId), texto: resumoReserva(r), status: r.status }); continue }
    if (ehAtividade(s) || vistos.has(s.id)) continue
    vistos.add(s.id)
    const nec = necessidadeDosDetalhes(s)
    if (NEC[nec]) itens.push({ s, nome: nomeDaParada(s, byId), texto: `sem reserva registrada (${NEC[nec]})`, status: 'sem' })
  }
  return { uid: d.uid, rotulo: d.date || `Dia ${i + 1}`, itens }
}).filter(d => d.itens.length))
const resumo = computed(() => {
  const n = {}
  for (const d of dias.value) for (const it of d.itens) n[it.status] = (n[it.status] || 0) + 1
  return [...STATUS_RESERVA.map(s => s.k), 'sem'].filter(k => n[k]).map(k => `${n[k]} ${CONTAGEM[k][n[k] === 1 ? 0 : 1]}`).join(' · ')
})
</script>

<template>
  <div class="modal" @click.self="fechar">
    <div ref="caixa" class="box reservas-viagem" role="dialog" aria-modal="true" aria-label="Reservas da viagem">
      <div class="phhead">
        <h3>Reservas da viagem</h3>
        <button class="x" type="button" aria-label="Fechar" @click="fechar"><X class="ic" /></button>
      </div>
      <p v-if="resumo" class="reservas-resumo">{{ resumo }}</p>
      <p v-if="estadoDetalhes !== 'ok'" class="custos-nota">{{ estadoDetalhes === 'carregando' ? 'Detalhes turísticos carregando' : 'Detalhes turísticos indisponíveis agora' }}: as reservas exigidas ou recomendadas por eles não aparecem nesta lista.</p>
      <section v-for="d in dias" :key="d.uid" class="ind-secao">
        <h4>{{ d.rotulo }}</h4>
        <ul class="reservas-lista">
          <li v-for="it in d.itens" :key="it.s.uid" :class="{ 'reserva-falta': it.status === 'sem' }">
            <div class="custos-item"><b>{{ it.nome }}</b><span>{{ it.texto }}</span></div>
            <button type="button" :aria-label="`${it.r ? 'Abrir' : 'Registrar'} reserva de ${it.nome}`" @click="ui.reserva = { stopUid: it.s.uid }">
              <Ticket class="ic" aria-hidden="true" />{{ it.r ? 'Abrir' : 'Registrar' }}</button>
          </li>
        </ul>
      </section>
      <p v-if="!dias.length" class="ind-vazio">{{ estadoDetalhes === 'ok' ? 'Nenhuma reserva registrada, e os detalhes turísticos não apontam reservas exigidas nas paradas do roteiro.' : 'Nenhuma reserva registrada.' }}</p>
      <p class="ind-nota">Registre ou edite a reserva pela ficha da parada (linha "Reserva") ou aqui.</p>
    </div>
  </div>
</template>
