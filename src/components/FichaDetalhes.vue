<script setup>
import { computed } from 'vue'
import { ExternalLink, Clock, Wallet, Footprints, Accessibility, Sun, CalendarCheck } from 'lucide-vue-next'
import { linkSeguro, seloStatus, textoSemana, subatracoesDe, precoTexto, ROTULOS, gradeResumo } from '../lib/detalhesFormato.js'
import { byId, abrirFicha } from '../store.js'
import { isMobile } from '../lib/useMobile.js'

// Seções da ficha com os detalhes turísticos (contrato locais-detalhes).
// Só aparecem seções com conteúdo; o que falta vira "não verificado" (nunca "não").
const props = defineProps({
  localId: { type: String, required: true },
  registro: { type: Object, required: true },
  fontes: { type: Object, default: () => ({}) },
  locais: { type: Object, default: () => ({}) },
})

const r = computed(() => props.registro)
// envelope do campo; dado malformado (fora do contrato) vira ausência, sem quebrar a ficha
const env = campo => { const e = r.value[campo]; return e && typeof e === 'object' && !Array.isArray(e) ? e : null }
const val = campo => env(campo)?.valor
const obs = campo => (typeof env(campo)?.obs === 'string' ? env(campo).obs : '')
const selo = campo => seloStatus(env(campo))
// "não se aplica" declarado aparece como selo; "desconhecido" vai para a lista "Ainda não verificado"
const naoSeAplica = campo => env(campo)?.status === 'nao_se_aplica' && !('valor' in env(campo))
const desconhecido = campo => env(campo)?.status === 'desconhecido' && !('valor' in env(campo))
const lista = obj => Object.entries(obj || {})

const noCatalogo = id => byId[id] ? id : null
const parteDe = computed(() => noCatalogo(r.value.relacao?.parte_de))
const partes = computed(() => subatracoesDe(props.localId, props.locais).filter(noCatalogo))
const relacionados = computed(() => (Array.isArray(r.value.relacionados) ? r.value.relacionados : []).filter(id => id !== props.localId && noCatalogo(id)))

const linhasPublico = computed(() => lista(val('publico')).map(([quem, nota]) => `${{ crianca: 'Criança', adulto: 'Adultos', idoso: 'Idosos' }[quem] || quem}: ${ROTULOS.adequacao[nota] || nota}`))
const linhasEsforco = computed(() => {
  const e = val('esforco') || {}
  return [
    e.caminhada && `Caminhada: ${ROTULOS.nivel3[e.caminhada]}`,
    e.tempo_em_pe && `Tempo em pé: ${ROTULOS.nivel3[e.tempo_em_pe]}`,
    e.escadas && `Escadas: ${ROTULOS.escadas[e.escadas]}`,
    e.inclinacao && `Inclinação: ${ROTULOS.inclinacao[e.inclinacao]}`,
    e.intensidade_sensorial && `Estímulo sensorial: ${ROTULOS.nivel3[e.intensidade_sensorial]}`,
  ].filter(Boolean)
})
const NOMES_ACESSO = { cadeira_rodas: 'Cadeira de rodas', elevador: 'Elevador', rampas: 'Rampas', banheiros: 'Banheiros', assentos: 'Assentos', areas_descanso: 'Áreas de descanso' }
const linhasAcesso = computed(() => lista(val('acessibilidade')).map(([k, v]) => `${NOMES_ACESSO[k] || k}: ${ROTULOS.simParcialNao[v] || v}`))
const linhasClima = computed(() => {
  const c = val('clima') || {}
  return [
    c.ambiente && `Ambiente ${ROTULOS.ambiente[c.ambiente]}`,
    c.chuva && `Chuva: ${ROTULOS.bomParcialRuim[c.chuva]}`,
    c.calor && `Calor: ${ROTULOS.bomParcialRuim[c.calor]}`,
    c.sol && `Exposição ao sol: ${ROTULOS.sol[c.sol]}`,
    c.area_coberta && `Área coberta: ${ROTULOS.simParcialNao[c.area_coberta]}`,
  ].filter(Boolean)
})

const duracao = computed(() => {
  const d = val('duracao_min')
  if (!d) return ''
  const faixa = d.minima || d.maxima ? ` (${d.minima ?? '?'}–${d.maxima ?? '?'} min)` : ''
  return `${d.recomendada} min${faixa}`
})

const linkSite = computed(() => linkSeguro(val('site_oficial')))
const linkIngressos = computed(() => linkSeguro(val('ingressos_url')))
// cada seção só aparece se tiver algo para mostrar (não basta a chave existir)
const temPlanejamento = computed(() => !!(duracao.value || val('horarios') || naoSeAplica('horarios') || val('reserva')
  || val('restricoes') || naoSeAplica('restricoes') || linkSite.value || linkIngressos.value))
const temPrecos = computed(() => !!(val('precos') || naoSeAplica('precos')))
const temConforto = computed(() => !!(linhasEsforco.value.length || linhasAcesso.value.length || linhasClima.value.length || naoSeAplica('acessibilidade')))
const temTransporte = computed(() => !!(val('endereco') || val('transporte')?.metro?.length || val('transporte')?.alternativas))
const temRelacoes = computed(() => parteDe.value || partes.value.length || relacionados.value.length)

// fontes usadas pelo registro (campos, curiosidades, relação e editoriais)
const fontesUsadas = computed(() => {
  const chaves = new Set(Array.isArray(r.value.fontes_editoriais) ? r.value.fontes_editoriais : [])
  JSON.stringify(r.value, (k, v) => { if (k === 'fonte' && typeof v === 'string' && v !== 'curadoria') chaves.add(v); return v })
  return [...chaves].map(k => props.fontes[k]).filter(f => f && typeof f === 'object')
})
const usaCuradoria = computed(() => JSON.stringify(r.value).includes('"fonte":"curadoria"'))

const PRINCIPAIS = { descricao: 'descrição', destaques: 'destaques', duracao_min: 'duração', precos: 'preços', reserva: 'reserva', horarios: 'horários', clima: 'clima', esforco: 'esforço', acessibilidade: 'acessibilidade', publico: 'público', transporte: 'como chegar' }
const OUTROS = { restricoes: 'restrições', endereco: 'endereço', site_oficial: 'site oficial', ingressos_url: 'ingressos' }
const naoVerificados = computed(() => [
  ...Object.entries(PRINCIPAIS).filter(([k]) => !(k in r.value) || desconhecido(k)),
  ...Object.entries(OUTROS).filter(([k]) => desconhecido(k)),
].map(([, nome]) => nome))

const abertaInicial = i => i < (isMobile.value ? 1 : 3)
// resumo de relance (#20), como a referência do dono: seis itens, "a verificar" no que não se sabe
const ICONE_GRADE = { 'Duração sugerida': Clock, Entrada: Wallet, 'Esforço': Footprints, Acessibilidade: Accessibility, Ambiente: Sun, Reserva: CalendarCheck }
const grade = computed(() => gradeResumo(props.registro, byId[props.localId]))
</script>

<template>
  <div class="ficha-detalhes">
    <div v-if="grade.length" class="ficha-grade">
      <div v-for="g in grade" :key="g.rotulo" class="fg-item" :class="{ 'fg-desconhecido': !g.conhecido }">
        <span class="fg-rot"><component :is="ICONE_GRADE[g.rotulo]" class="ic" aria-hidden="true" />{{ g.rotulo }}</span>
        <b class="fg-val">{{ g.valor }}</b>
      </div>
    </div>
    <details v-if="r.destaques?.length || linhasPublico.length" class="secao" :open="abertaInicial(0)">
      <summary>Visão geral</summary>
      <div class="secao-corpo">
        <ul v-if="r.destaques?.length" class="destaques"><li v-for="(d, i) in r.destaques" :key="i">{{ d }}</li></ul>
        <p v-if="linhasPublico.length">
          <b>Para o grupo:</b> {{ linhasPublico.join(' · ') }}
          <span v-if="selo('publico')" class="selo" :class="selo('publico').classe">{{ selo('publico').texto }}</span>
          <br v-if="obs('publico')"><span v-if="obs('publico')" class="obs">{{ obs('publico') }}</span>
        </p>
      </div>
    </details>

    <details v-if="temPlanejamento" class="secao" :open="abertaInicial(1)">
      <summary>Planejamento</summary>
      <div class="secao-corpo">
        <p v-if="duracao"><b>Duração sugerida:</b> {{ duracao }} <span v-if="selo('duracao_min')" class="selo" :class="selo('duracao_min').classe">{{ selo('duracao_min').texto }}</span></p>
        <p v-if="duracao && obs('duracao_min')" class="obs">{{ obs('duracao_min') }}</p>
        <template v-if="val('horarios') || naoSeAplica('horarios')">
          <p v-if="val('horarios')"><b>Horários:</b> {{ val('horarios').resumo }} <span v-if="selo('horarios')" class="selo" :class="selo('horarios').classe">{{ selo('horarios').texto }}</span></p>
          <p v-else><b>Horários:</b> <span class="selo selo-neutro">{{ selo('horarios')?.texto }}</span></p>
          <p v-if="obs('horarios')" class="obs">{{ obs('horarios') }}</p>
          <table v-if="textoSemana(val('horarios')?.semana).length" class="semana">
            <tr v-for="d in textoSemana(val('horarios').semana)" :key="d.dia"><th>{{ d.dia }}</th><td>{{ d.texto }}</td></tr>
          </table>
          <p v-if="val('horarios')?.fechado" class="obs">Fecha: {{ val('horarios').fechado }}</p>
          <p v-if="val('horarios')?.melhor_periodo" class="obs">Melhor período: {{ val('horarios').melhor_periodo }}</p>
        </template>
        <p v-if="val('reserva')"><b>Reserva:</b> {{ ROTULOS.reserva[val('reserva').tipo] }}<template v-if="val('reserva').antecedencia"> ({{ val('reserva').antecedencia }})</template>
          <span v-if="selo('reserva')" class="selo" :class="selo('reserva').classe">{{ selo('reserva').texto }}</span></p>
        <p v-if="val('reserva') && obs('reserva')" class="obs">{{ obs('reserva') }}</p>
        <p v-if="val('restricoes')"><b>Restrições:</b>
          <template v-if="val('restricoes').idade_minima != null"> idade mínima {{ val('restricoes').idade_minima }} anos.</template>
          <template v-if="val('restricoes').altura_minima_cm != null"> altura mínima {{ val('restricoes').altura_minima_cm }} cm.</template>
          <template v-if="val('restricoes').texto"> {{ val('restricoes').texto }}</template></p>
        <p v-else-if="naoSeAplica('restricoes')"><b>Restrições:</b> <span class="selo selo-neutro">{{ selo('restricoes')?.texto }}</span></p>
        <p v-if="(val('restricoes') || naoSeAplica('restricoes')) && obs('restricoes')" class="obs">{{ obs('restricoes') }}</p>
        <p v-if="linkSite || linkIngressos" class="links">
          <a v-if="linkSite" :href="linkSite" target="_blank" rel="noopener noreferrer">Site oficial<ExternalLink class="ic" aria-hidden="true" /></a>
          <a v-if="linkIngressos" :href="linkIngressos" target="_blank" rel="noopener noreferrer">Ingressos<ExternalLink class="ic" aria-hidden="true" /></a>
        </p>
        <p v-if="linkSite && obs('site_oficial')" class="obs">Site oficial: {{ obs('site_oficial') }}</p>
        <p v-if="linkIngressos && obs('ingressos_url')" class="obs">Ingressos: {{ obs('ingressos_url') }}</p>
      </div>
    </details>

    <details v-if="temPrecos" class="secao" :open="abertaInicial(2)">
      <summary>Preços</summary>
      <div class="secao-corpo">
        <p v-if="val('precos')">{{ precoTexto(val('precos')) }} <span v-if="selo('precos')" class="selo" :class="selo('precos').classe">{{ selo('precos').texto }}</span></p>
        <p v-else><span class="selo selo-neutro">{{ selo('precos')?.texto }}</span></p>
        <p v-if="val('precos')?.gratis" class="obs">Não pagam: {{ val('precos').gratis }}</p>
        <p v-if="val('precos')?.taxas" class="obs">Taxas: {{ val('precos').taxas }}</p>
        <p v-if="val('precos')?.obs_desconto" class="obs">Descontos: {{ val('precos').obs_desconto }}</p>
        <p v-if="obs('precos')" class="obs">{{ obs('precos') }}</p>
      </div>
    </details>

    <details v-if="temConforto" class="secao" :open="abertaInicial(3)">
      <summary>Acessibilidade e conforto</summary>
      <div class="secao-corpo">
        <p v-if="linhasEsforco.length">{{ linhasEsforco.join(' · ') }} <span v-if="selo('esforco')" class="selo" :class="selo('esforco').classe">{{ selo('esforco').texto }}</span></p>
        <p v-if="linhasEsforco.length && obs('esforco')" class="obs">{{ obs('esforco') }}</p>
        <p v-if="linhasAcesso.length">{{ linhasAcesso.join(' · ') }} <span v-if="selo('acessibilidade')" class="selo" :class="selo('acessibilidade').classe">{{ selo('acessibilidade').texto }}</span></p>
        <p v-else-if="naoSeAplica('acessibilidade')"><b>Acessibilidade:</b> <span class="selo selo-neutro">{{ selo('acessibilidade')?.texto }}</span></p>
        <p v-if="(linhasAcesso.length || naoSeAplica('acessibilidade')) && obs('acessibilidade')" class="obs">{{ obs('acessibilidade') }}</p>
        <p v-if="linhasClima.length">{{ linhasClima.join(' · ') }} <span v-if="selo('clima')" class="selo" :class="selo('clima').classe">{{ selo('clima').texto }}</span></p>
        <p v-if="linhasClima.length && obs('clima')" class="obs">{{ obs('clima') }}</p>
      </div>
    </details>

    <details v-if="temTransporte" class="secao" :open="abertaInicial(4)">
      <summary>Como chegar</summary>
      <div class="secao-corpo">
        <p v-if="val('endereco')">{{ val('endereco') }}</p>
        <p v-if="val('endereco') && obs('endereco')" class="obs">{{ obs('endereco') }}</p>
        <ul v-if="val('transporte')?.metro?.length" class="metro">
          <li v-for="(m, i) in val('transporte').metro" :key="i">
            Metrô {{ m.estacao }} · linhas {{ (m.linhas || []).join(', ') }}<template v-if="m.distancia_m != null"> · {{ m.distancia_m }} m</template><template v-if="m.acessivel"> · estação acessível: {{ ROTULOS.simParcialNao[m.acessivel] }}</template>
          </li>
        </ul>
        <p v-if="val('transporte')?.alternativas" class="obs">{{ val('transporte').alternativas }}</p>
        <p v-if="val('transporte') && obs('transporte')" class="obs">{{ obs('transporte') }}</p>
      </div>
    </details>

    <details v-if="temRelacoes" class="secao" open>
      <summary>{{ parteDe ? 'Parte de outra atração' : partes.length ? 'Também neste local' : 'Combina com' }}</summary>
      <div class="secao-corpo">
        <p v-if="parteDe">{{ r.relacao.tipo === 'experiencia_interna' ? 'Experiência dentro de' : 'Parte de' }}
          <button type="button" class="link-local" @click="abrirFicha(parteDe)">{{ byId[parteDe].name }}</button>
          · {{ ROTULOS.ingresso[r.relacao.ingresso] }}</p>
        <p v-if="partes.length">Também neste local:
          <button v-for="id in partes" :key="id" type="button" class="link-local" @click="abrirFicha(id)">{{ byId[id].name }}</button></p>
        <p v-if="relacionados.length">Combina com:
          <button v-for="id in relacionados" :key="id" type="button" class="link-local" @click="abrirFicha(id)">{{ byId[id].name }}</button></p>
      </div>
    </details>

    <details v-if="r.curiosidades?.length" class="secao">
      <summary>Curiosidades</summary>
      <div class="secao-corpo"><ul><li v-for="(c, i) in r.curiosidades" :key="i">{{ c.texto }}</li></ul></div>
    </details>
    <details v-if="r.dicas_foto?.length" class="secao">
      <summary>Dicas de foto</summary>
      <div class="secao-corpo"><ul><li v-for="(d, i) in r.dicas_foto" :key="i">{{ d }}</li></ul></div>
    </details>
    <details v-if="r.recomendacoes?.length" class="secao">
      <summary>Recomendações</summary>
      <div class="secao-corpo"><ul><li v-for="(d, i) in r.recomendacoes" :key="i">{{ d }}</li></ul></div>
    </details>

    <p v-if="naoVerificados.length" class="nao-verificado">Ainda não verificado: {{ naoVerificados.join(', ') }}.</p>

    <details class="secao">
      <summary>Fontes e atualização</summary>
      <div class="secao-corpo">
        <p>Verificado em {{ r.verificado_em?.split('-').reverse().join('/') }}.</p>
        <ul v-if="fontesUsadas.length" class="fontes">
          <li v-for="(f, i) in fontesUsadas" :key="i">
            <a v-if="linkSeguro(f.url)" :href="linkSeguro(f.url)" target="_blank" rel="noopener noreferrer">{{ f.titulo }}</a>
            <span v-else>{{ f.titulo }}</span>
          </li>
        </ul>
        <p v-if="usaCuradoria" class="obs">Itens marcados como "sugestão" são avaliação da curadoria, não informação oficial.</p>
      </div>
    </details>
  </div>
</template>
