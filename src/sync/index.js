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
 *   save(plano: Plano): void                chamada a cada mudança; o adaptador remoto deve agrupar (debounce)
 *   pull?(): Promise<Plano | null>          versão remota mais nova, ao abrir o app
 *   subscribe?(cb: (Plano) => void): () => void   mudanças feitas por outra pessoa (realtime)
 *
 * Plano (mesmo formato do JSON exportado):
 *   { version: 1, days: [{ uid, date, title, start, back, note,
 *       stops: [{ uid, id?, atividade?: { tipo, titulo, onde, pos?: { lat, lng }, endereco? },
 *                 dur, note, mode, fixo?, prioridade?, planoB?: { chuva?, cansaco? }, durPlanoB? }] }],
 *     covers, curadoria }
 *   Parada do catálogo tem id; atividade própria não tem id e tem atividade. fixo = "HH:MM";
 *   prioridade = essencial | complementar | opcional.
 */
import { localAdapter } from './local.js'

const adapters = { local: localAdapter }

const provider = import.meta.env.VITE_SYNC_PROVIDER || 'local'
if (!adapters[provider]) console.warn(`VITE_SYNC_PROVIDER="${provider}" não existe; usando "local".`)

export const storage = adapters[provider] || localAdapter
