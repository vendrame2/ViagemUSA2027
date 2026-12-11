// Versão do JSON do plano e migrações. Todos os campos novos até aqui são opcionais e compatíveis,
// então o plano segue na v1; uma mudança incompatível entra como MIGRACOES[1] (v1 → v2) e assim por
// diante, aplicadas em sequência na leitura. Arquivo sem "version" (os mais antigos) é v1.
export const VERSAO_PLANO = 1
export const MIGRACOES = {} // { n: plano vn → plano vn+1 }

export class ErroPlano extends Error {
  constructor(msg, versao) { super(msg); this.versao = versao }
}

// versão do plano maior que a do app (0 se não): checada antes do formato, que pode ter mudado
export function versaoMaisNova(p, atual = VERSAO_PLANO) {
  const v = p?.version
  return Number.isInteger(v) && v > atual ? v : 0
}

export function migrarPlano(p, { migracoes = MIGRACOES, atual = VERSAO_PLANO } = {}) {
  const v = p.version
  const valida = v === undefined || (Number.isInteger(v) && v >= 1)
  const de = Number.isInteger(v) && v >= 1 ? v : 1
  if (de > atual) throw new ErroPlano(`Este plano é de uma versão mais nova do app (v${de}). Atualize a página (ou o app) e importe de novo.`, de)
  let plano = p
  for (let n = de; n < atual; n++) {
    if (typeof migracoes[n] !== 'function') throw new ErroPlano(`Não há como converter este plano da versão ${n} para a ${n + 1}.`)
    plano = migracoes[n](plano)
  }
  return { plano: { ...plano, version: atual }, de, migrado: de < atual, versaoInvalida: !valida }
}
