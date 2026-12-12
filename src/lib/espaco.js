// Gravação com o navegador sem espaço: libera primeiro o que o app refaz sozinho (caches) e depois as
// cópias de Versões, da mais antiga para a mais nova (a mais nova fica), tentando de novo a cada passo.
// Se nem assim cabe, as Versões voltam (apagá-las não adiantou); só os caches ficam apagados.
// liberou: algo ficou apagado (para avisar). O armazenamento entra como parâmetro (localStorage no app).
import { CHAVE_VERSOES, lerVersoes } from './versoes.js'

// rotas a pé (rotas.js), endereços localizados (geocodificar.js) e capas (fotos.js)
export const CACHES_REFEITOS = ['nyc2027-rotas-v1', 'nyc2027-geo-v1', 'nyc2027-covers-cache-v1']

export function gravarComEspaco(storage, chave, texto, caches = CACHES_REFEITOS) {
  const gravou = () => { try { storage.setItem(chave, texto); return true } catch { return false } }
  if (gravou()) return { ok: true, liberou: false }
  let liberou = false
  for (const c of caches) {
    if (storage.getItem(c) === null) continue
    storage.removeItem(c)
    liberou = true
    if (gravou()) return { ok: true, liberou }
  }
  const original = storage.getItem(CHAVE_VERSOES)
  const versoes = lerVersoes(storage)
  while (versoes.length > 1) {
    versoes.pop()
    try { storage.setItem(CHAVE_VERSOES, JSON.stringify(versoes)) } catch { continue }
    if (gravou()) return { ok: true, liberou: true }
  }
  if (original !== null) try { storage.setItem(CHAVE_VERSOES, original) } catch { /* fica a lista menor */ }
  return { ok: false, liberou }
}
