// Pino de uma atividade com posição (ícone do tipo, sem número) e tooltip em texto puro.
// O Leaflet aceita HTML em divIcon e tooltip: o título e o endereço são da pessoa, então vão
// como elementos com textContent, nunca como string de HTML.
import L from 'leaflet'
import { h, render } from 'vue'
import { ICONE_ATIVIDADE } from './icones.js'

export function iconeAtividade(tipo, cor, tamanho, selecionado = false) {
  const el = document.createElement('div')
  el.className = 'pin-atividade' + (selecionado ? ' sel' : '')
  el.style.background = cor
  el.style.width = el.style.height = tamanho + 'px'
  render(h(ICONE_ATIVIDADE[tipo], { size: Math.round(tamanho * 0.6), 'aria-hidden': 'true' }), el)
  return L.divIcon({ className: '', html: el, iconSize: [tamanho, tamanho], iconAnchor: [tamanho / 2, tamanho / 2] })
}

export function tooltipTexto(linhas) {
  const el = document.createElement('div')
  linhas.forEach((t, i) => {
    if (i) el.appendChild(document.createElement('br'))
    el.appendChild(document.createTextNode(t))
  })
  return el
}
