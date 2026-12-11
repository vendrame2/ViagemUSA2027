// Prioridade de uma parada no dia (local ou atividade): o que não pode cair, o que enriquece e o
// que dá para pular. Sem o campo, a parada não está classificada.
export const PRIORIDADES = [
  { k: 'essencial', rotulo: 'Essencial' },
  { k: 'complementar', rotulo: 'Complementar' },
  { k: 'opcional', rotulo: 'Opcional' },
]
export const prioridadeValida = v => PRIORIDADES.some(p => p.k === v)
