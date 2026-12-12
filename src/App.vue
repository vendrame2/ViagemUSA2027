<script setup>
import { List, Map as MapIcon, Download, Upload, Printer, RotateCcw, Trash2, History, BarChart3, Users, Wallet, Ticket, CalendarDays } from 'lucide-vue-next'
import Catalogo from './components/Catalogo.vue'
import Dias from './components/Dias.vue'
import Divisoria from './components/Divisoria.vue'
import { MapaSobDemanda as Mapa } from './components/MapaSobDemanda.js'
import Roteiro from './components/Roteiro.vue'
import Ficha from './components/Ficha.vue'
import FolhaDeslizante from './components/FolhaDeslizante.vue'
import MenuAcoes from './components/MenuAcoes.vue'
import EditarDia from './components/EditarDia.vue'
import Galeria from './components/Galeria.vue'
import EscolherDia from './components/EscolherDia.vue'
import EscolherAtividade from './components/EscolherAtividade.vue'
import IndicadoresDia from './components/IndicadoresDia.vue'
import { defineAsyncComponent } from 'vue'
import { topoJanela, carregandoJanela } from './lib/useJanela.js'
import ImprimirModal from './components/ImprimirModal.vue'
import ImpressaoPlano from './components/ImpressaoPlano.vue'
import { items, plannedCount, ui, salvamento, notify, exportJson, resetPlan, clearPlan, fecharFicha, executarAcaoToast, mostrarAvisoImportar, dispensarAvisoImportar } from './store.js'
import { isMobile } from './lib/useMobile.js'
import { useOnline } from './lib/useOnline.js'
import { recarregarParaAtualizar, reabrirDepoisDaRecarga } from './lib/recarga.js'

// janelas carregadas sob demanda (fora do JS inicial; o service worker guarda os chunks para o uso offline).
// Se o arquivo da janela não carrega (app atualizado no servidor), recarrega uma vez e reabre a janela.
const janela = (loader, flag) => defineAsyncComponent({
  loader: carregandoJanela(loader),
  onError() { if (!recarregarParaAtualizar(ui, flag)) notify('Não foi possível abrir agora: verifique a conexão e tente de novo.') },
})
const IndicadoresViagem = janela(() => import('./components/IndicadoresViagem.vue'), 'indicadoresViagem')
const GrupoViagem = janela(() => import('./components/GrupoViagem.vue'), 'grupo')
const CustosViagem = janela(() => import('./components/CustosViagem.vue'), 'custos')
const ImportarModal = janela(() => import('./components/ImportarModal.vue'), 'showImport')
const VersoesModal = janela(() => import('./components/VersoesModal.vue'), 'showVersoes')
const ReservasViagem = janela(() => import('./components/ReservasViagem.vue'), 'reservas')
const ReservaParada = janela(() => import('./components/ReservaParada.vue'), 'reserva')
const EventosViagem = janela(() => import('./components/EventosViagem.vue'), 'eventos')
reabrirDepoisDaRecarga(ui)

const online = useOnline()

const printPlan = () => { ui.imprimir = true }
const recarregar = () => location.reload()
// ir para Locais fecha a ficha (senão ela cobriria a lista); "Ver no mapa" leva a ficha para o Roteiro
function irPara(tab) { if (tab === 'locais') fecharFicha(); ui.tab = tab }
</script>

<template>
  <div class="app">
    <div v-if="ui.planoBloqueado" class="aviso-bloqueio" role="alert">{{ ui.planoBloqueado }}
      <button type="button" @click="recarregar">Atualizar</button></div>
    <div v-else-if="salvamento.semEspaco" class="aviso-bloqueio" role="alert"><span id="aviso-sem-espaco">Sem espaço no navegador: as últimas mudanças não foram salvas neste aparelho. Exporte o plano para não perdê-las.</span>
      <button type="button" aria-describedby="aviso-sem-espaco" @click="exportJson">Exportar</button></div>
    <div v-if="!online" class="faixa-offline" role="status">Sem internet — mapa só das áreas já vistas; fotos indisponíveis</div>
    <div v-if="mostrarAvisoImportar" class="aviso-importar" role="status">
      <span>Importe o plano da família: o app instalado não vê o que foi feito no navegador.</span>
      <button type="button" class="primary" @click="ui.showImport = true">Importar</button>
      <button type="button" @click="dispensarAvisoImportar">Entendi</button>
    </div>
    <!-- PC: três painéis -->
    <template v-if="!isMobile">
      <header>
        <h1>NYC 2027</h1>
        <span class="sub">{{ items.length }} locais · {{ plannedCount }} agendados · Hotel New Yorker (481 8th Ave)</span>
        <span class="sp"></span>
        <div class="actions">
          <button @click="exportJson" title="Baixar o plano em JSON"><Download class="ic" aria-hidden="true" />Exportar</button>
          <button @click="ui.showImport = true" title="Carregar um plano JSON"><Upload class="ic" aria-hidden="true" />Importar</button>
          <button @click="ui.grupo = true" title="Quem viaja (fica só neste aparelho e no plano exportado)"><Users class="ic" aria-hidden="true" />Grupo</button>
          <button @click="ui.indicadoresViagem = true" title="Indicadores da viagem e limites do esforço"><BarChart3 class="ic" aria-hidden="true" />Indicadores</button>
          <button @click="ui.custos = true" title="Lançamentos e totais dos custos da viagem"><Wallet class="ic" aria-hidden="true" />Custos</button>
          <button @click="ui.reservas = true" title="Reservas registradas e as que faltam"><Ticket class="ic" aria-hidden="true" />Reservas</button>
          <button @click="ui.eventos = true" title="Eventos do período (confirmados ou previstos)"><CalendarDays class="ic" aria-hidden="true" />Eventos</button>
          <button @click="printPlan" title="Imprimir os dias"><Printer class="ic" aria-hidden="true" />Imprimir</button>
          <button @click="ui.showVersoes = true" title="Cópias guardadas antes de importar, limpar ou usar a proposta"><History class="ic" aria-hidden="true" />Versões</button>
          <button @click="resetPlan" title="Voltar à proposta do Roteiro_USA_2027.md"><RotateCcw class="ic" aria-hidden="true" />Proposta inicial</button>
          <button @click="clearPlan" title="Esvaziar todos os dias"><Trash2 class="ic" aria-hidden="true" />Limpar</button>
        </div>
      </header>
      <div class="main">
        <Catalogo />
        <Dias />
        <Divisoria />
        <Mapa />
      </div>
    </template>

    <!-- celular: abas Locais · Roteiro -->
    <template v-else>
      <div class="tela-m">
        <section v-show="ui.tab === 'locais'" class="tela-locais">
          <div class="topo-m">
            <h1>NYC 2027</h1>
            <span class="sub">{{ plannedCount }} agendados</span>
            <span class="sp"></span>
            <MenuAcoes />
          </div>
          <Catalogo />
          <template v-if="ui.ficha && ui.tab === 'locais'">
            <div class="veu" @click="fecharFicha"></div>
            <FolhaDeslizante class="sobreposta" model-value="cheia" :topo="40" @update:model-value="v => v !== 'cheia' && fecharFicha()">
              <Ficha />
            </FolhaDeslizante>
          </template>
        </section>
        <Roteiro v-show="ui.tab === 'roteiro'" :visible="ui.tab === 'roteiro'" />
      </div>
      <nav class="tabbar">
        <button type="button" :class="{ on: ui.tab === 'locais' }" @click="irPara('locais')"><List class="ic" aria-hidden="true" />Locais</button>
        <button type="button" :class="{ on: ui.tab === 'roteiro' }" @click="irPara('roteiro')"><MapIcon class="ic" aria-hidden="true" />Roteiro</button>
      </nav>
    </template>

    <!-- com uma janela aberta, o aviso vai para dentro dela (aria-modal: o leitor de tela não sai da janela) -->
    <Teleport :to="topoJanela || 'body'" :disabled="!topoJanela">
      <div class="toast" v-if="ui.toast" role="status">
        <span>{{ ui.toast }}</span>
        <button v-if="ui.toastAcao" type="button" @click="executarAcaoToast">{{ ui.toastAcao.rotulo }}</button>
      </div>
    </Teleport>
    <Galeria />
    <EscolherDia />
    <EscolherAtividade />
    <IndicadoresDia />
    <IndicadoresViagem v-if="ui.indicadoresViagem" />
    <GrupoViagem v-if="ui.grupo" />
    <CustosViagem v-if="ui.custos" />
    <ImportarModal v-if="ui.showImport" />
    <VersoesModal v-if="ui.showVersoes" />
    <ReservasViagem v-if="ui.reservas" />
    <EventosViagem v-if="ui.eventos" />
    <ReservaParada v-if="ui.reserva" />
    <EditarDia />
    <ImprimirModal />
    <Teleport to="body"><ImpressaoPlano /></Teleport>
  </div>
</template>
