# NYC 2027 · Planejador de roteiros

Planejador da viagem a Nova York (16 a 21/05/2027), feito com Vite + Vue 3.

- Catálogo de 186 locais em 12 regiões, com busca e filtros por prioridade, esforço e marcas (⭐ 🧒 🪑 🌧️ 🆕 🔁).
- Colunas por dia: arrastar, reordenar e mover entre dias. Cada dia mostra horários, durações, notas, o modo de transporte entre paradas (🚶🚇🚕⛴️), km a pé, a volta ao hotel e o alerta "pesado p/ os avós".
- Mapa Leaflet com tiles do **OpenStreetMap** (só OSM). Tem pins numerados saindo do Hotel New Yorker: linha contínua nos trechos a pé, tracejada nos de transporte.
- Galeria de fotos da Wikimedia Commons e da Wikipédia (APIs públicas, sem chave).
- O plano fica salvo no navegador (localStorage) e é compartilhado por **Exportar/Importar JSON**.

Site publicado: https://vendrame2.github.io/ViagemUSA2027/

## Rodar localmente

Requer Node 20.19+ (ou 22.12+).

```bash
npm install
npm run dev       # http://localhost:5173/ViagemUSA2027/
npm run build     # gera dist/
npm run preview   # serve dist/ como no GitHub Pages
```

## Estrutura

```
src/
  data/locais.json      catálogo (regiões + 186 locais, um por linha)
  data/proposta.js      proposta inicial dos dias (Roteiro_USA_2027.md v1.2)
  store.js              estado: plano, filtros, resumo dos dias, ações, exportar/importar
  sync/                 persistência (hoje localStorage; ponto de entrada do Supabase)
  lib/                  constantes, cálculo de distâncias/tempos, busca de fotos, breakpoint
  components/
    Catalogo.vue        busca, filtros e lista (arrastar ou "+ dia")
    Dias.vue / Dia.vue  barra de dias e coluna de cada dia
    Mapa.vue            Leaflet + OpenStreetMap
    Detalhe.vue         detalhe do local (sobre o mapa no PC, folha fixa no celular)
    Galeria.vue         fotos (tela cheia no celular, deslizar para trocar)
    EscolherDia.vue     escolha do dia ao tocar "+ dia"
    ImportarModal.vue   importar plano JSON
```

Para editar um local, altere a linha dele em `src/data/locais.json`. O `id` (`NYC-RR-NN`) precisa continuar estável, porque os planos exportados guardam só o `id`.

## Layout

- **PC** (> 768 px): três painéis lado a lado (Locais · Dias · Mapa). Arraste do catálogo para um dia.
- **Celular**: abas embaixo (Locais · Dias · Mapa).
  - Em Locais, o botão **+ dia** de cada local agenda a visita.
  - Em Dias, segure a parada por um instante e arraste para reordenar. Na visão "Todos", dá para arrastar entre dias; também existe "⇄ mover para outro dia".
  - O menu ☰ tem Exportar/Importar.
  - No celular, Exportar abre a folha de compartilhamento, que permite salvar direto no OneDrive.

## Compartilhar o plano (OneDrive)

1. Quem editou clica em **⬇ Exportar** e salva o `.json` na pasta compartilhada do OneDrive.
2. Os outros abrem o site e clicam em **⬆ Importar** com esse arquivo. O plano local deles é substituído.

O formato do JSON é o mesmo do planejador HTML antigo, então arquivos exportados por ele continuam funcionando.

## Deploy (GitHub Pages)

O workflow `.github/workflows/deploy.yml` roda a cada push na `main`, e também manualmente pela aba Actions. Ele faz o build e publica `dist/` no Pages. O `base` do Vite é `/ViagemUSA2027/`, o nome do repositório.

Na primeira vez, configure em **Settings › Pages › Build and deployment › Source: GitHub Actions**.

## Futuro: sync com Supabase (não implementado)

A persistência passa por `src/sync/index.js`, que define o contrato de um adaptador (`load`, `save`, `pull?`, `subscribe?`). O `store.js` já chama `pull()` ao abrir e `subscribe()` se existirem. Para ligar o Supabase:

1. `npm install @supabase/supabase-js`
2. Criar `src/sync/supabase.js`:
   - `load()` lê o cache do localStorage.
   - `save()` grava no localStorage e faz upsert com debounce.
   - `pull()` busca a linha do plano.
   - `subscribe()` usa Realtime.
3. Registrar o adaptador em `adapters`, dentro de `src/sync/index.js`.
4. Em `.env.local` (ver `.env.example`): `VITE_SYNC_PROVIDER=supabase`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. No GitHub, cadastrar como *secrets* e passar ao `npm run build` no workflow.

Tabela sugerida (um plano compartilhado, guardado como JSON):

```sql
create table plans (
  id         text primary key,          -- ex.: 'nyc2027'
  data       jsonb not null,            -- { version, days: [...] } no mesmo formato do Exportar
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users
);
alter table plans enable row level security;
-- políticas: só membros da família (auth) leem e gravam
```

A chave `anon` é pública por natureza. A proteção vem do RLS e do login (por exemplo, magic link por e-mail), nunca de esconder a chave.
