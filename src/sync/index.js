/**
 * Camada de persistência do plano.
 *
 * Hoje: só o adaptador "local" (localStorage). O plano é compartilhado com a
 * família por Exportar/Importar JSON numa pasta do OneDrive.
 *
 * Futuro (Supabase): criar src/sync/supabase.js com o mesmo contrato, registrá-lo
 * em `adapters` abaixo e ligar com VITE_SYNC_PROVIDER=supabase (ver README e .env.example).
 * O store já chama pull() na abertura e subscribe() se existirem.
 *
 * Contrato de um adaptador:
 *   name: string
 *   load(): Plano | null                    leitura inicial, síncrona (cache local)
 *   save(plano: Plano): {ok, liberou}|void  chamada a cada mudança; o adaptador remoto deve agrupar (debounce);
 *                                           ok false = não salvou (o app mostra a faixa "sem espaço")
 *   pull?(): Promise<Plano | null>          versão remota mais nova, ao abrir o app
 *   subscribe?(cb: (Plano) => void): () => void   mudanças feitas por outra pessoa (realtime)
 *
 * Plano: mesmo formato do JSON exportado (dias, capas, curadoria, fotos escondidas, grupo, eventos,
 * lançamentos, limites do esforço…) — ver docs/contrato-dados/PLANO.md e plano.schema.json.
 * O que vem de um adaptador remoto passa por prepararPlano (migração + normalização), como na importação.
 */
import { localAdapter } from './local.js'

const adapters = { local: localAdapter }

const provider = import.meta.env.VITE_SYNC_PROVIDER || 'local'
if (!adapters[provider]) console.warn(`VITE_SYNC_PROVIDER="${provider}" não existe; usando "local".`)

export const storage = adapters[provider] || localAdapter
