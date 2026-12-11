// Janela carregada sob demanda que não carrega: quase sempre o app foi atualizado no servidor e esta
// página ainda roda a versão anterior (o arquivo antigo da janela não existe mais). Recarrega uma vez
// e reabre a mesma janela; se falhar de novo logo em seguida (sem conexão), não insiste: avisa.
const CHAVE = 'nyc2027-recarga-v1'
const JANELA_MS = 60_000

export function recarregarParaAtualizar(ui, flag, agora = Date.now(), recarregar = () => location.reload()) {
  const valor = ui[flag]
  ui[flag] = flag === 'reserva' ? null : false // destrava: dá para tentar de novo
  let ultima = 0
  try { ultima = JSON.parse(sessionStorage.getItem(CHAVE) || '{}').em || 0 } catch { /* sem sessionStorage */ }
  if (agora - ultima < JANELA_MS) return false
  try { sessionStorage.setItem(CHAVE, JSON.stringify({ em: agora, flag, valor })) } catch { return false }
  recarregar()
  return true
}

// depois da recarga: reabre a janela que o usuário tinha pedido (uma vez)
export function reabrirDepoisDaRecarga(ui) {
  try {
    const r = JSON.parse(sessionStorage.getItem(CHAVE) || 'null')
    if (r?.flag && r.valor && !r.reaberto && r.flag in ui) {
      ui[r.flag] = r.valor
      sessionStorage.setItem(CHAVE, JSON.stringify({ ...r, reaberto: true }))
    }
  } catch { /* sem sessionStorage */ }
}
