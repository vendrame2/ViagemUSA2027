# Redesign de UX do Planejador NYC 2027

Data: 10/12/2026 · Status: proposta para aprovação

Mockups aprovados: `docs/superpowers/specs/mockups/` (visual B, mapa+folha, ficha do local, layout do PC).

## 1. Intenção

O planejador (Vite + Vue 3, publicado em https://vendrame2.github.io/ViagemUSA2027/) é usado por um grupo familiar que inclui criança e pessoas com dificuldade para caminhar longas distâncias, numa viagem a NYC em maio de 2027.

O app terá dois usos:

1. **Planejar agora** (dezembro/2026 até maio/2027), no PC e no celular: escolher locais, montar os dias e ajustar a ordem e a duração.
2. **Usar na rua durante a viagem**, no celular: ver o que fazer agora e qual é a próxima parada, saber como chegar e onde a família está no mapa.

O dono pediu ícones minimalistas no lugar dos emojis, cores mais coesas, melhor usabilidade e um mapa melhor. O app precisa funcionar bem no celular, e não só no PC.

## 2. Objetivos

- **G1. Visual "B · Neutro minimalista"** (escolhido no mockup): fundo branco e cinza, ícones de traço finos, uma cor de destaque (o azul da UI) e as cores dos dias usadas só como acento (linha do tempo, pins e trajeto).
- **G2. Celular com duas abas: Locais e Roteiro.** O Roteiro mostra o mapa em cima e o dia numa folha deslizante (bottom sheet).
- **G3. Ficha do local única**, aberta a partir do pin, da parada ou da lista.
- **G4. Lista de Locais com miniatura de foto** e capa escolhível.
- **G5. Mapa mais legível:** OSM com fundo neutro, pins no estilo B e catálogo escondido por padrão.
- **G6. Modo "Agora" para a viagem:** dia de hoje, parada atual e próxima, "Como chegar", localização pelo GPS e botões grandes.
- **G7. Funcionar sem internet** naquilo que for permitido (PWA) e poder ser instalado na tela inicial.
- **G8. PC continua com três painéis**, no visual novo e com a mesma ficha.
- **G9. Nada do que existe hoje se perde** (ver §6.10).

## 3. Não-objetivos

- Backend ou sync em tempo real. O Supabase fica para depois e o contrato em `src/sync/` continua como está. O compartilhamento segue por Exportar/Importar JSON no OneDrive.
- Navegação passo a passo dentro do app. "Como chegar" abre o Google Maps.
- Baixar o mapa com antecedência para uso offline, porque a política do OSM proíbe.
- App de loja (Capacitor) e a parte de Orlando.
- Modo escuro e tradução.

## 4. Anti-objetivos (falha mesmo que "funcione")

- Texto principal difícil de ler no celular para quem tem visão reduzida. Conteúdo primário abaixo de 14 px ou meta-informação abaixo de 12 px conta como falha.
- Perder planos existentes ou quebrar a importação dos JSON já exportados.
- Usar qualquer tile que não seja `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, ou pré-baixar tiles.
- Ficar lento no 4G. Orçamento: JS inicial de até ~200 KB gzip. Hoje são ~145 KB.
- Arrastar e soltar pior do que hoje, tanto com mouse quanto com toque.
- Pedir permissão de localização ao abrir o app. Só se pede quando a pessoa toca em "minha localização".

## 5. Restrições

- **Hospedagem:** só estática, no GitHub Pages em `/ViagemUSA2027/`. O deploy é o workflow atual.
- **Mapa:** só tiles do OpenStreetMap. As rotas a pé continuam no OSRM do openstreetmap.de, que já é usado hoje.
- **Formato do plano:** `{version:1, days:[{uid,date,title,start,back,note,stops:[{uid,id,dur,note,mode}]}]}`.
  - Só se acrescentam campos **opcionais**.
  - JSON antigo tem que importar e JSON novo tem que abrir sem erro.
  - A chave do localStorage continua `nyc2027-plan-v1`.
- **Base de código:** Vue 3 + Vite 8, store em `src/store.js`, cálculos em `src/lib/calculos.js` e persistência em `src/sync/`.
- **Repositório:** é SHA-256, e o git só roda pelo WSL.
- **Fotos:** só da Wikimedia Commons e da Wikipédia, sem chave de API. As miniaturas precisam ter largura padrão (120, 250, 330, 500 ou 960 px); outras larguras falham.

## 6. Design

### 6.1 Abordagens consideradas

| | Abordagem | Prós | Contras |
|---|---|---|---|
| **A (escolhida)** | Refazer as telas sobre o código atual, com componentes próprios (folha deslizante, ficha, abas), ícones Lucide e `vite-plugin-pwa` | Reaproveita o store, os cálculos, o exportar/importar e os testes; controle total do visual B; bundle leve | Os gestos da folha são código próprio e precisam de teste cuidadoso no iOS e no Android |
| B | Ionic Vue (componentes "nativos") | Folha, abas e gestos já vêm prontos | Bundle muito maior; o visual próprio do Ionic briga com o B; boa parte das telas seria reescrita |
| C | App de loja (Capacitor) | Experiência nativa | Desproporcional para 6 dias de viagem; o PWA já permite instalar |

O dono escolheu a **A**.

### 6.2 Linguagem visual (G1)

- **Ícones:** `lucide-vue-next` (npm), com traço de 1,75 a 2 px.
  - Mapeamento dos emojis atuais:

    | Atual | Lucide |
    |---|---|
    | ⭐ | `Star` |
    | 🧒 | `Baby` (ou similar) |
    | 🪑 | `Armchair` |
    | 🌧️ | `CloudRain` (ou `Umbrella`) |
    | 🆕 | `Sparkles` |
    | 🔁 | `Repeat` |
    | 🚶 | `Footprints` |
    | 🚇 | `TrainFront` |
    | 🚕 | `CarTaxiFront` |
    | ⛴️ | `Ship` |
    | 🏨 | `BedDouble` |

  - Abas: `List` (Locais) e `Map` (Roteiro).
  - Todo ícone sem texto ao lado leva `aria-label` e `title`.
  - Na ficha, as marcas aparecem com ícone **e** nome ("Prioridade", "Criança", "Descanso", "Bom com chuva", "Novo", "2014").
- **Paleta:** tinta `#111827`, cinzas `#6b7280` / `#9ca3af` / `#e5e7eb` / `#f3f4f6` e destaque `#2563eb`.
  - As cores dos dias continuam como acento. A lista atual de 10 cores pode ser ajustada para contraste AA sobre branco.
  - O nível de esforço do dia vira uma etiqueta: "leve" verde suave, "moderado" âmbar suave, "pesado p/ os avós" vermelho suave.
- **Tipografia:** fonte do sistema.
  - Celular: corpo 15 px, títulos 17 a 18 px, meta-informação mínima 12 px.
  - Campos de formulário com 16 px no celular, para o iOS não dar zoom.
- **Toque:** alvos de pelo menos 44 × 44 px no celular.
- **Linha do tempo:** a parada é um círculo vazado com o número, na cor do dia. O trecho entre paradas é uma linha vertical clara com ícone do modo, distância e tempo. O hotel abre e fecha o dia.

### 6.3 Estrutura no celular (G2)

- **Breakpoint:** ≤ 768 px, o mesmo de hoje.
- **Duas abas fixas embaixo:** **Locais** e **Roteiro**. A barra respeita `safe-area-inset-bottom`.
- **Roteiro:**
  - O mapa ocupa a tela inteira, por trás da folha.
  - Seletor de dia flutuando no topo: chips "Todos · 16 · 17 · …", com rolagem horizontal, e um "+" no fim para adicionar dia.
  - **Folha deslizante com 3 alturas:**
    - **recolhida:** só o cabeçalho do dia, cerca de 120 px;
    - **meio:** cerca de 50% da tela, é o padrão;
    - **cheia:** até logo abaixo do seletor de dia.
  - Arrastar pela alça ou pelo cabeçalho muda a altura. Dentro da folha a lista rola normalmente, e na altura cheia a folha só desce quando a lista está no topo.
  - O mapa enquadra o trajeto descontando a altura da folha (padding inferior).
  - **Cabeçalho do dia na folha:**
    - título;
    - saída → volta;
    - km a pé;
    - etiqueta de esforço;
    - menu "⋯" com: editar dia (título, saída, volta ao hotel, observações), remover dia e imprimir.
  - **"Todos":** a folha mostra todos os dias empilhados e abertos, como no celular hoje, cada um com cabeçalho compacto. Tocar no cabeçalho de um dia seleciona esse dia.
  - Arrastar para reordenar continua: segurar ~200 ms e arrastar, usando `delayOnTouchOnly`.
    - Em "Todos" também dá para arrastar uma parada de um dia para outro, como hoje.
  - **Sem conflito de gestos:** a folha só muda de altura quando se arrasta pela alça ou pelo cabeçalho fixo. Arrastar dentro da área da lista rola a lista ou arrasta paradas, nunca a folha.
    - Durante um arraste de parada, a folha fica travada.
    - Com uma parada sendo arrastada perto da borda, a lista rola sozinha (autoscroll do Sortable).
  - "Mover para outro dia" na ficha é um atalho extra, não um substituto.
- **Locais:**
  - Busca fixa no topo.
  - Chips de filtro rápido com ícone + nome: Prioridade, Criança, Descanso, Chuva.
  - "Filtros" abre um painel com região, prioridade, esforço, "ocultar já agendados" e a legenda das marcas.
  - Itens agrupados por região, cada um com:
    - miniatura de 48 px;
    - nome;
    - meta (esforço e ícones das marcas);
    - bolinhas das cores dos dias em que o local já está;
    - botão "+" redondo, que abre o seletor de dia.
- **Ações gerais** (Exportar, Importar, Imprimir, Proposta inicial, Limpar): ficam num menu "⋯" no topo da aba Locais e no menu "⋯" do cabeçalho do Roteiro.
  - No celular, Exportar usa a folha de compartilhamento, como hoje.

### 6.4 Ficha do local (G3)

Um único componente, que abre de três lugares:

| Origem | Como aparece | Rodapé |
|---|---|---|
| Pin no mapa ou parada no Roteiro | Substitui o conteúdo da folha, com "‹ 17 seg · parada 2 de 4" para voltar ao dia. O pin cresce e o mapa centraliza no local. | Seção **Neste dia** |
| Item da lista de Locais | Folha por cima da lista, com fundo escurecido. Fecha arrastando para baixo ou pelo ×. | Botão **Adicionar a um dia** (mostra em quais dias o local já está) |
| Pin de um local fora do dia (catálogo visível) | Como no Roteiro, mas sem a seção "Neste dia". | Botão **Adicionar a um dia** |

**Conteúdo:**
- Foto de capa com o contador de fotos (abre a galeria).
- Nome.
- Etiquetas: marcas com nome, esforço e prioridade.
- Descrição, região e ID.
- Ações:
  - **Fotos:** galeria em tela cheia, como hoje, com deslizar.
  - **Como chegar:** abre `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG&travelmode=…`.
    - O modo vem do trecho: `walk` vira walking, `subway` vira transit e `car` vira driving.
    - `ferry` e "fora do dia" ficam sem `travelmode`.
  - **Maps ↗:** a busca atual.

**Seção "Neste dia"** (só quando a ficha vem de uma parada):
- Horário previsto (só leitura).
- Duração, com stepper − / + de 15 em 15 min e valor editável.
- Como chegar a esta parada: modo do trecho (auto, a pé, metrô/ônibus, táxi/Uber, barco), com distância e tempo.
- Nota.
- "Mover para outro dia".
- "Tirar do dia".

Esses controles **saem** do cartão da parada na lista: a linha do tempo mostra só número, nome, horário, duração e os ícones das marcas.

### 6.5 Fotos e capa (G4)

- **Capa padrão:** a imagem principal (pageimage) da Wikipédia para a busca do local, a mesma que a galeria já usa (`PHOTO_Q` vale também aqui). Se não houver, a primeira imagem da Commons. Se nada vier, um quadrado neutro com o ícone da região ou de "foto".
- **Miniaturas na lista:**
  - Carregam só quando o item aparece na tela (IntersectionObserver).
  - O resultado (URL da miniatura de 250 px) fica guardado em cache no localStorage (chave separada, por exemplo `nyc2027-covers-cache-v1`), para não repetir a consulta.
  - Respeitar as larguras padrão da Wikimedia.
- **"Usar como capa":** botão na galeria. Grava no plano em `plan.covers = { [localId]: { thumb, big, page } }`.
  - É um campo opcional novo, que vai no JSON exportado, então a família vê a mesma capa.
  - Na importação, um `covers` ausente vira `{}`. A capa escolhida vence a padrão.

**Importação preserva uids (correção necessária):** hoje `importPlan` gera uids novos para todas as paradas, o que apagaria as marcações de "Feito" ao importar um plano atualizado no meio da viagem.
- A partir de agora, a importação mantém o `uid` de cada dia e de cada parada.
- Gera uid novo só quando ele falta ou está repetido dentro do arquivo.

### 6.6 Mapa (G5)

- Tiles: só a URL OSM acima, com `referrerPolicy` como hoje.
- **Fundo neutro:** filtro CSS no painel de tiles (`grayscale(1) contrast(.9) brightness(1.07)` ou próximo), sem trocar de provedor.
  - Opção "fundo colorido" no menu de camadas do mapa, lembrada no localStorage.
- **Pins:**
  - círculo cheio na cor do dia com o número em branco e borda branca;
  - selecionado: aumenta e ganha um halo;
  - hotel: quadrado escuro com ícone de cama.
- **Trajeto:** linha cheia nos trechos a pé, tracejada nos de transporte (como hoje). "Trajeto pelas ruas (a pé)" continua como opção no menu de camadas.
- **Catálogo** (os 186 pontos): escondido por padrão. O chip "Mostrar outros locais" exibe os locais que passam no filtro da aba Locais, como pontos pequenos cinza.
- **Menu de camadas** (botão flutuante): fundo neutro/colorido, outros locais, trajeto pelas ruas.
- O atributo "© OpenStreetMap" continua visível.

### 6.7 Modo "Agora" (G6)

- **Quando vale:** quando a data local do aparelho, no fuso America/New_York, cai num dia do plano.
  - Os dias são identificados pelo prefixo `DD/MM` de `day.date`, com o ano 2027 implícito.
  - Para testar antes da viagem: `?hoje=2027-05-17&hora=10:30` na URL simula data e hora.
- **Ao abrir:** a aba Roteiro e o dia de hoje vêm selecionados.
- **Parada atual e próxima (decidido com o dono):**
  - Cada parada pode ser marcada como **feita** (botão "Feito ✓" na parada atual e na ficha), e a marcação pode ser desfeita.
  - A marcação é guardada **só neste aparelho**, em `nyc2027-progress-v1`, no formato `{ [stopUid]: horaHHMM em que foi marcada }`. Não vai no JSON.
  - **Sem nenhuma parada do dia marcada:** vale o relógio.
    - **Atual** = a parada cujo intervalo previsto contém "agora".
    - Num deslocamento entre paradas, ou antes da primeira, não há atual, e a **próxima** é a parada seguinte.
    - Exemplo: no plano proposto, dia 17 às 10:30, a atual é St. Patrick's (10:08–10:38) e a próxima é FAO Schwarz.
  - **Com marcações:** **atual** = a primeira parada (na ordem) que não foi marcada; **próxima** = a seguinte não marcada. Parada pulada = parada marcada.
  - **Horários se ajustam sozinhos (opção "a", escolhida pelo dono):**
    - Depois de marcar "Feito" às HH:MM, os horários das paradas seguintes e a volta ao hotel são recalculados a partir de HH:MM. Usa o mesmo cálculo de `dayStats`: trecho + duração em sequência.
    - Se a atual já passou do fim previsto, ela aparece como "atrasado X min", e as seguintes são recalculadas a partir de "agora + o que falta da atual" (mínimo 0).
    - É **só exibição**: `plan` e o JSON não mudam.
    - Na linha do tempo do dia atual, o horário ajustado aparece no lugar do previsto, e o previsto riscado ao lado quando a diferença for de 5 min ou mais.
    - O nível de esforço e "volta ~" do cabeçalho usam os horários ajustados.
- **Destaque na linha do tempo:**
  - "AGORA" na atual e "PRÓXIMA" na seguinte;
  - paradas feitas aparecem esmaecidas com ✓;
  - um cartão fixo no topo da folha mostra: "Próxima: FAO Schwarz · 10:44 · a pé 60 m" e o botão grande **Como chegar**.
- **Minha localização:**
  - botão flutuante no mapa (ícone `LocateFixed`);
  - o primeiro toque pede permissão e liga o `watchPosition`;
  - mostra um ponto azul com círculo de precisão; outro toque centraliza;
  - desliga quando a aba sai de foco ou o app vai para segundo plano.
  - Negado ou indisponível: aviso discreto, sem bloquear.
- Fora dos dias da viagem, o app abre como hoje e nada disso aparece (o botão de localização continua).
- O cálculo de atual, próxima e horários ajustados fica numa função pura (por exemplo `progressoDoDia(day, stats, feitos, agora)` em `src/lib/`), testável sem navegador.

### 6.8 Offline e instalação (G7)

`vite-plugin-pwa` (Workbox), com `registerType: 'autoUpdate'`.

- **Precache:** app shell, JS, CSS, `locais.json` e ícones.
- **Cache em tempo de execução:**

  | O quê | Estratégia | Limites |
  |---|---|---|
  | Tiles OSM | CacheFirst | ~3000 entradas, 30 dias, só respostas 200 |
  | Miniaturas Wikimedia | StaleWhileRevalidate | ~500 entradas |
  | APIs Wikipedia/Commons | NetworkFirst | timeout curto |

  Só se guardam tiles **já vistos**: nada de pré-busca (política do OSM).
- **Manifest:**
  - nome "NYC 2027", `display: standalone` e `theme_color #111827`;
  - ícones 192 e 512 PNG gerados a partir de um SVG simples, sem emoji, no estilo B;
  - `start_url` e `scope` em `/ViagemUSA2027/`.
- **Sem conexão:** faixa discreta "Sem internet — mapa só das áreas já vistas; fotos indisponíveis".
- **Antes da viagem:** o README e uma dica no app orientam abrir cada dia uma vez com wi-fi.

### 6.9 PC (G8)

- Continua com três painéis: **Locais | Dias | Mapa**, no visual B.
- **Locais:** mesma lista do celular, com miniatura, e arrastar para um dia como hoje.
- **Dias:**
  - colunas por dia no formato de linha do tempo compacta;
  - cabeçalho do dia com título editável, saída, volta ao hotel e observações, que no PC continuam visíveis;
  - arrastar para reordenar e mover entre colunas como hoje.
- **Ficha:** abre como painel lateral sobre a borda esquerda do painel do mapa, com 360 px de largura, no lugar do cartão atual. O conteúdo é igual ao do celular.
- A duração na coluna é texto clicável que abre a ficha já com foco no stepper.
- Cabeçalho com as ações gerais em botões com ícone + texto.
- Entre 769 e 1100 px: três painéis mais estreitos, como hoje.

### 6.10 O que precisa continuar funcionando (G9)

Do app atual, tudo continua:

- busca e filtros por região, prioridade, marcas e esforço, e "ocultar já agendados";
- 186 locais em 12 regiões;
- adicionar e remover dia, com título, saída, volta ao hotel e observações;
- horários calculados, duração, nota e modo por trecho;
- resumo do dia: paradas, km a pé, total, volta e nível de esforço;
- galeria Wikimedia/Wikipédia;
- links do Google Maps e do Google Imagens;
- Exportar/Importar JSON, com folha de compartilhamento no celular;
- Imprimir, Proposta inicial e Limpar;
- trajeto pelas ruas (OSRM);
- localStorage e o deploy no Pages.

## 7. Testes e aceitação

- `npm run build` sem avisos novos e bundle dentro do orçamento (§4).
- **Suíte E2E** (Playwright, com o Chrome do sistema), cobrindo:
  - **PC:**
    - 186 locais;
    - arrastar do catálogo e reordenar;
    - ficha abre pelo pin, pela parada e pelo item;
    - importar um JSON com `covers`.
  - **Fixtures:**
    - O repositório é **público**, então o plano real da família **não** entra no git.
    - Um fixture sintético, gerado a partir da proposta (`tests/fixtures/plano-exemplo.json`, no formato do Exportar antigo, sem `covers`), fica no repo.
    - O JSON real exportado em 10/12/2026 (`nyc2027-plano-2026-12-10.json`, na pasta da viagem no OneDrive) é usado só localmente, via variável de ambiente (por exemplo `PLANO_REAL=/caminho/arquivo.json`). O teste correspondente é pulado se a variável não existir.
  - **Celular (touch):**
    - 2 abas;
    - folha nas 3 alturas;
    - "+" adiciona;
    - ficha com "Neste dia" altera a duração;
    - reordenar por toque;
    - galeria em tela cheia e "usar como capa" persiste e sai no export.
  - **Modo Agora** com `?hoje=2027-05-17&hora=10:30`, no plano proposto:
    - destaca St. Patrick's como atual e FAO Schwarz como próxima;
    - "Feito" em St. Patrick's torna FAO a atual e recalcula os horários seguintes;
    - recarregar mantém as marcações;
    - importar o mesmo plano de novo mantém as marcações.
  - Testes unitários da função de progresso (relógio, marcações, atraso).
  - **Offline:** com o service worker ativo e a rede desligada, o app abre e o plano aparece.
  - **Tiles:** só hosts `[abc].tile.openstreetmap.org`.
  - Zero erros e zero `[Vue warn]` no console.
- **Verificação visual:** capturas de tela no PC (1440×900) e no celular (390×844), comparadas a olho com os mockups aprovados em `docs/superpowers/specs/mockups/`:
  - `1-direcao-visual.png`: opção B;
  - `2-mapa-folha.png`: opção 2 e fundo neutro;
  - `3-ficha-local.png`;
  - `4-pc.png`.

  Os mockups são de referência de estilo e estrutura, não de pixel.

## 8. Fica a critério de quem implementar

- Implementação da folha deslizante: pointer events e transform, snap e inércia.
- Ícone Lucide exato para "criança" e "chuva", e o ajuste fino da paleta dos dias.
- Organização dos componentes: por exemplo `Roteiro.vue`, `FolhaDia.vue`, `Ficha.vue`, `ListaLocais.vue`, `SeletorDia.vue` e `useGeolocalizacao.js`.
- Onde a suíte E2E fica: em `tests/e2e` com script `npm run test:e2e`, fora do workflow de deploy.
- Os textos exatos dos avisos.
