# NYC 2027 · Planejador de roteiros

Planejador da viagem a Nova York (16 a 21/05/2027), feito com Vite + Vue 3.

- Catálogo de 186 locais em 12 regiões, com foto de capa, busca e filtros (prioridade, criança, descanso, chuva, esforço, região).
- **Ficha do local**: capa, marcas, descrição, galeria de fotos (Wikimedia Commons/Wikipédia), "Como chegar" (Google Maps) e, vinda de uma parada, a seção **Neste dia** (horário, horário fixo, prioridade no dia — essencial, complementar ou opcional —, duração, transporte, nota, mover, tirar). A prioridade aparece como selo na linha do tempo e na impressão.
- **Sua avaliação** (curadoria pessoal): na ficha, classifique cada local como Imperdível, Quero conhecer, Talvez, Alternativa ou Descartado e escreva uma nota. Use "Próximo não avaliado" para percorrer a lista. Em Filtros, cada classe aparece com sua contagem, e o atalho "Quero e fora do roteiro" ajuda a montar os dias. No mapa, Imperdível fica destacado e Descartado aparece apagado. A curadoria vai no JSON exportado.
- Dias como linha do tempo: hotel → paradas → volta, com trechos a pé/metrô/táxi/barco, km a pé e o alerta de dia "pesado". Arrastar, reordenar e mover entre dias.
- **Atividades próprias**: "+ atividade" no fim de cada dia (café, almoço, jantar, descanso, check-in/out, transfer, voo…). Ficam na sequência com o ícone do tipo (os números e os pinos contam só os locais) e são "onde você estiver" (sem deslocamento nem linha no mapa) ou "no hotel" (trecho real até o hotel). Tocar numa atividade abre o painel com título, tipo, onde, duração, horário fixo e nota.
- **Atividade num endereço**: escolha "Num endereço" no painel da atividade e cole as coordenadas, o link do Google Maps (o da barra de endereço do PC) ou o endereço — com o endereço (ou o texto que o Google Maps compartilha), **Localizar** busca no OpenStreetMap e você escolhe o lugar; dá também para **Marcar no mapa**. A atividade ganha pino com o ícone do tipo, trechos reais e "Como chegar". A posição precisa estar na área do destino do dia (hoje, Nova York); o app nunca inventa uma.
- **Horário fixo** em qualquer parada: chegando antes, a linha do tempo mostra "espera N min"; chegando depois, "atraso N min" em vermelho e o resto do dia segue da hora real. O cabeçalho mostra o tempo real do dia; o esforço conta só o tempo ativo (sem atividades, esperas e folgas).
- **Indicadores do dia**: botão de gráfico no cabeçalho do dia (no celular, no topo da folha ou no menu "⋯"). Mostra caminhada, tempo total, fim previsto, atrações, atividades, deslocamentos, descanso, reservas e custo familiar estimado dos ingressos (com o grupo configurado), a distribuição do tempo (visitas, deslocamento, refeições, descanso, livre, outras, margem), o ambiente dos locais e o esforço explicado ponto a ponto — cada número com a sua origem ("estimado", "parcial", "indisponível"). Estimativa para planejar, não avaliação médica.
- **Grupo da viagem**: botão "Grupo" no topo (no celular, menu "⋯"): uma linha por pessoa, sem nome (faixa adulto/criança/idoso, idade e altura opcionais). Fica só neste aparelho e no plano exportado — nunca vai para o site nem para o repositório. Os alertas comparam as restrições de idade/altura dos locais com o grupo; o perfil fica fora da exportação para IA, salvo se marcado.
- **Custos estimados dos ingressos**: com o grupo configurado, o app estima o ingresso de cada parada pelos preços dos detalhes turísticos (por faixa; idoso sem preço usa o de adulto com aviso; sem dado, "não estimado"), sem contar duas vezes local repetido no dia nem subatração incluída no ingresso do principal. Aparece em "Ingresso" na ficha e no "Custo familiar" dos painéis, sempre como estimativa. O câmbio US$→R$ é informado à mão (com a data) no painel da viagem.
- **Custos da viagem** (botão "Custos"; no celular, menu "⋯"): lançamentos da família (hospedagem, transporte, alimentação, ingressos comprados…) com categoria, situação (estimado, confirmado, pago, pendente), moeda (US$ ou R$), dia/parada, participantes, desconto e observação; totais por situação, categoria, dia, pessoa e destino somando a estimativa dos ingressos. Real sem câmbio fica à parte; ingresso lançado para uma parada substitui a estimativa dela.
- **Reservas**: na ficha de cada parada (linha "Reserva") e na lista "Reservas da viagem" (botão "Reservas"; no celular, menu "⋯"). Status (não necessária, necessária e pendente, compra indisponível, confirmada, paga, cancelada), necessidade, data, horário, valor, participantes, link https, prazo de cancelamento e observações. O horário de uma reserva ativa vira o horário fixo da parada; o valor entra nos custos no lugar da estimativa; pendências aparecem nos alertas. Não é um cofre: o app recusa o que parece cartão, CPF ou senha.
- **Eventos do período** (botão "Eventos"; no celular, menu "⋯"): feriados, jogos, festivais e exposições com datas, horário, local, preço, link oficial, reserva, impacto na mobilidade e na lotação, data da verificação e fonte. Datas sem confirmação ficam como "Previsão (edições anteriores)" — um evento novo começa assim. "Incluir no dia" cria a atividade "Evento" (horário fixo, reserva pendente se exigida); o painel do dia lista os eventos dele e os alertas avisam evento sem confirmação, cancelado, fora das datas ou de impacto alto.
- **Modelo de dados**: `docs/contrato-dados/PLANO.md` descreve o catálogo, os detalhes, o plano e seus relacionamentos, o que fica guardado, a validação, a migração e o contexto para IA (com esquemas e exemplos). Mudanças em `CHANGELOG.md`.
- **Importar com segurança**: a tela de importação explica o erro quando o arquivo não serve (JSON cortado, não é um plano, versão mais nova do app) e lista antes de importar o que será ignorado (local desconhecido, campo inválido…). O formato do plano está em `docs/contrato-dados/plano.schema.json` (com um exemplo).
- **Planejar com uma IA** (janela Importar): "Baixar contexto para IA" gera um JSON autocontido (instruções, catálogo, plano, resumo dos dias, custos e o esquema do plano) para levar à IA que a família escolher — nada é enviado pelo app; o perfil do grupo só entra se marcado, notas são opcionais, links de reserva e capas nunca. A resposta da IA volta pela mesma importação (validação, cópia, comparação e Desfazer), com a explicação dela e a opção "Só o roteiro", que troca só os dias e mantém grupo, avaliações, capas, custos, câmbio e eventos.
- **Alertas do roteiro**: regras fixas (sem IA) apontam atraso em horário fixo, local fechado ou fora do horário (quando os detalhes trazem os horários da semana), reserva obrigatória, muita caminhada, esforço elevado e fadiga em dias seguidos, falta de refeição ou de pausa, trecho longo, muitas atrações, duplicação, restrição de idade/altura e informação antiga. Selo "N alertas" no cabeçalho do dia; no painel do dia cada alerta mostra nível, motivo e fonte e pode ser dispensado (vale para a família, vai no plano). Só avisam, nunca bloqueiam.
- **Indicadores da viagem**: botão "Indicadores" no topo (no celular, menu "⋯"): totais da viagem, distribuição do tempo, uma linha por dia com o nível de esforço e os **limites do esforço** (leve até X pontos, moderado até Y), que a família pode ajustar — vão no plano compartilhado e valem para o rótulo de todos os dias.
- **Plano B** para chuva ou cansaço: na ficha de uma parada (Neste dia), escolha a alternativa — sugestões de locais "bom com chuva" ou de descanso perto dali, ou busca por nome. Na hora, **Usar** troca a parada pelo plano B (o original vira o plano B de volta) com Desfazer. Ícones na linha do tempo e linha "Plano B" na impressão.
- **Duplicar dia** (cenário alternativo): botão de cópia no cabeçalho do dia (no celular, menu "⋯"). A cópia entra logo depois do original, com a mesma data e "Cópia ·" no início do tema, e é independente — mudar uma não muda a outra; "Desfazer" no aviso remove a cópia.
- **Folga entre atividades**: no cabeçalho do dia (ou em "Editar dia" no celular), escolha 0 a 30 min de folga; ela é somada a cada troca de lugar a partir da segunda (não na saída do hotel nem na volta) e aparece na linha do trecho e na impressão.
- Mapa Leaflet com tiles do **OpenStreetMap** (só OSM) em fundo neutro, pins na cor do dia, "minha localização" e camadas.
- **Modo Agora** durante a viagem: abre no dia de hoje, destaca a parada atual e a próxima, "Feito" e horários que se ajustam aos atrasos.
- **Imprimir** com opções: todos os dias ou um dia, com ou sem o mapa do trajeto, com ou sem notas (o Ctrl+P direto sai o roteiro completo).
- Dias com data no padrão "16/05 dom": o "+ dia" já cria a data seguinte, e o calendário ao lado troca a data.
- Funciona sem internet (PWA) e pode ser instalado na tela inicial.
- O plano fica salvo no navegador e é compartilhado por **Exportar/Importar JSON**.

Site publicado: https://vendrame2.github.io/ViagemUSA2027/

## Rodar localmente

Requer Node 20.19+ (ou 22.12+).

```bash
npm install
npm run dev           # http://localhost:5173/ViagemUSA2027/
npm run build         # gera dist/ (com service worker)
npm run preview       # serve dist/ como no GitHub Pages
npm test              # testes unitários (Vitest)
npm run test:e2e      # E2E no Chrome do sistema (PC e celular), com rede local simulada
npm run check:bundle  # JS inicial ≤ 200 KB gzip
```

O plano real da família **não** fica no repositório (que é público). Para testar a importação dele:
`PLANO_REAL="/caminho/nyc2027-plano.json" npm run test:e2e`.

**Simular o modo Agora antes da viagem:** abra com `?hoje=2027-05-17&hora=10:30` no fim do endereço.

## Estrutura

```
src/
  data/locais.json         catálogo (regiões + 186 locais, um por linha)
  data/proposta.js         proposta inicial dos dias (Roteiro_USA_2027.md v1.2)
  store.js                 estado: plano, filtros, ficha, modo Agora, exportar/importar
  sync/                    persistência (hoje localStorage; ponto de entrada do Supabase)
  lib/                     plano, cálculos, atividades (tipos e horário fixo), destinos (área do dia), posicao e geocodificar (endereço da atividade), progresso (modo Agora), hoje (fuso NY), fotos/capas, links, ícones
  components/
    Catalogo.vue, ItemLocal.vue, Capa.vue, Marcas.vue   lista de locais
    Ficha.vue, NesteDia.vue                            ficha do local
    Dias.vue, Dia.vue, SeletorDia.vue, CartaoAgora.vue  dias (linha do tempo) e modo Agora
    EscolherAtividade.vue, PainelAtividade.vue  atividades próprias (escolha do tipo e painel)
    Mapa.vue                                           Leaflet + OpenStreetMap
    Roteiro.vue, FolhaDeslizante.vue, MenuAcoes.vue, EditarDia.vue   celular
    Galeria.vue, EscolherDia.vue, ImportarModal.vue
tests/unit, tests/e2e, tests/fixtures
```

Para editar um local, altere a linha dele em `src/data/locais.json`. O `id` (`NYC-RR-NN`) precisa continuar estável, porque os planos exportados guardam só o `id`.

## Layout

- **PC** (> 768 px): três painéis (Locais · Dias · Mapa). Os dias ficam empilhados, um aberto por vez (os outros numa linha; toque para abrir). Arraste da lista para o dia aberto ou para a linha de outro dia; clique num local, pin ou parada para abrir a ficha sobre o mapa. Acima de 1100 px, arraste a alça entre os dias e o mapa para mudar a largura (duplo clique volta ao padrão).
- **Celular**: duas abas embaixo.
  - **Locais**: busca, filtros e "+" em cada local para agendar; tocar abre a ficha por cima.
  - **Roteiro**: mapa em tela cheia + folha com o dia (puxe pela alça: recolhida, meio, cheia). Tocar numa parada abre a ficha na folha ("‹" volta). Segure uma parada para reordenar; em "Todos", dá para arrastar entre dias.
  - Menu "⋯": Editar dia, Exportar (abre a folha de compartilhamento, que permite salvar no OneDrive), Importar, Imprimir, Proposta inicial e Limpar.

## Na viagem: instalar e usar sem internet

- **Instalar:** abra o site no celular → menu do navegador → **Adicionar à tela inicial**. Ele abre como um app.
- **Depois de instalar, importe o plano dentro do app** (⋯ → Importar). No iPhone o app instalado guarda os dados
  separado do Safari e abre só com a proposta inicial; o app mostra um lembrete enquanto o plano não for importado.
- **Sem internet:** o app, os locais e o plano abrem offline. O mapa mostra só as áreas que já foram vistas
  (a política do OpenStreetMap proíbe baixar o mapa com antecedência), e as fotos precisam de conexão.
- **Antes de viajar:** com wi-fi, abra cada dia no Roteiro e dê uma olhada no mapa dele, para deixá-lo guardado.

## Detalhes turísticos: como receber uma rodada de pesquisa

A pesquisa das atrações é feita fora do repositório, por uma IA de pesquisa que usa o prompt `docs/prompts/prompt-enriquecimento-locais.md`, em rodadas de até 20 locais. O formato está no contrato `docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md`, com JSON Schema e exemplos na mesma pasta. O catálogo `src/data/locais.json` **não muda**.

1. Salve a resposta da IA (só o JSON) em um arquivo, por exemplo `rodada.json`, fora de `src/`.
2. Valide: `npm run detalhes:validar -- rodada.json`. Se houver erros, peça correção à IA.
3. Mescle: `npm run detalhes:mesclar -- rodada.json`. O comando:
   - grava o consolidado `public/dados/locais-detalhes.json`;
   - guarda a rodada em `dados/rodadas/`;
   - lista avisos, como campos que um registro novo removeu ou um registro mais antigo que o já mesclado.
4. Revise os avisos e o diff (`git diff public/dados`).
5. Rode `npm test`, que valida o consolidado, e faça o commit.

O app baixa os detalhes só quando a primeira ficha abre e os guarda para uso offline. Sem o arquivo, ou para um local ainda não pesquisado, a ficha continua com os dados do catálogo.

## Compartilhar o plano (OneDrive)

1. Quem editou clica em **⬇ Exportar** e salva o `.json` na pasta compartilhada do OneDrive.
2. Os outros abrem o site e clicam em **⬆ Importar** com esse arquivo. O plano local deles é substituído.

O formato do JSON é o mesmo do planejador HTML antigo, então arquivos exportados por ele continuam funcionando.

- **Cópias de segurança:** antes de importar, usar a proposta inicial, limpar ou restaurar, o app guarda uma cópia do plano. Ficam as últimas 10, só neste aparelho, em **Versões**. Depois de cada uma dessas ações aparece **Desfazer**. Antes de importar, o app mostra a comparação Atual × Arquivo (dias, paradas, avaliações, notas e capas) e avisa se o arquivo é mais antigo que a última alteração.

## Deploy (GitHub Pages)

O workflow `.github/workflows/deploy.yml` roda a cada push na `main`, e também manualmente pela aba Actions. Ele faz o build e publica `dist/` no Pages. O `base` do Vite é `/ViagemUSA2027/`, o nome do repositório.

Na primeira vez, configure em **Settings › Pages › Build and deployment › Source: GitHub Actions**.

## Futuro: sync com Supabase (não implementado)

A persistência passa por `src/sync/index.js`, que define o contrato de um adaptador (`load`, `save`, `pull?`, `subscribe?`). O `store.js` já chama `pull()` ao abrir e `subscribe()` se existirem. Para ligar o Supabase:

1. `npm install @supabase/supabase-js`
2. Criar `src/sync/supabase.js`:
   - `save()` grava no localStorage (pode reaproveitar `gravarComEspaco`, de `src/lib/espaco.js`, e devolver `{ ok, liberou }` para o app avisar quando faltar espaço) e faz upsert com debounce.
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
