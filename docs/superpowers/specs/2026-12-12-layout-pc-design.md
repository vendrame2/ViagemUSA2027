# Layout do PC: dias empilhados e divisão ajustável — desenho

**Data:** 12/12/2026 · **Issue:** nova (a criar ao aprovar) · **Só PC** (largura > 768 px, `!isMobile`). O celular não muda.

## Intenção e porquê

O dono acha a tela do PC poluída: os 6 dias (11 com Orlando, #22) ficam abertos lado a lado num carrossel horizontal, cada cartão com todos os controles à mostra (saída, volta, folga, data, tema, observação, totais, alertas). O uso real no PC é **um dia por vez**: escolher na lista locais da mesma região, ir adicionando ao dia e ver no mapa como fica o caminho. Comparar dias lado a lado não é o fluxo principal; ver a carga dos outros dias de relance é útil.

Sucesso: o dia em que se trabalha ocupa o espaço do meio, os outros dias cabem numa linha cada (com a informação prática: paradas, horário, esforço, alertas), o cabeçalho do dia fica enxuto, e a largura do mapa se ajusta com o mouse.

## Objetivos

1. **Dias empilhados, um aberto por vez** (opção B escolhida pelo dono entre A "só o dia em foco", B "empilhados" e C "lado a lado com faixas"; ele achou a B mais agradável e com mais informação prática).
2. **Cabeçalho enxuto** e **"Ajustes do dia" recolhido**.
3. **Divisão ajustável** entre os dias e o mapa, arrastando com o mouse.

## Não objetivos

- Celular (abas, folha, "Todos" empilhado compacto) — sem mudança nenhuma.
- Impressão (`ImpressaoPlano.vue`, já independente da tela).
- Divisão ajustável entre a lista de locais e os dias (só dias × mapa foi pedido).
- Reordenar dias arrastando.

## Antiobjetivos (falharia mesmo "funcionando")

- Arrastar locais/paradas para outro dia ficar mais difícil do que hoje.
- O dia em que se trabalha fechar sozinho (por exemplo, ao soltar algo em outro dia).
- Uma informação que existe sumir sem pista (a observação do dia preenchida, alertas).
- O mapa ficar com pedaços cinza (Leaflet sem `invalidateSize`) ao mudar a largura.

## Abordagens consideradas

| | Como | Troca | Decisão |
|---|---|---|---|
| A | Só o dia escolhido, largo; abas trocam de dia; mover parada soltando na aba | Mais limpo, mas some a carga dos outros dias | — |
| **B** | Dias empilhados; o escolhido aberto, os outros recolhidos numa linha cada | Foco + visão geral; precisa de alvo de soltar nas linhas recolhidas | **Escolhida pelo dono** |
| C | Lado a lado; só o escolhido aberto, os outros em faixas verticais | Familiar, mas faixas leem mal e o dia aberto fica estreito | — |

## O desenho (decidido)

### Pilha de dias (`Dias.vue`, PC)

- No topo da coluna: título **"Dias"**, o botão **"Todos os dias no mapa"** (alternância, `aria-pressed`) e, no fim da pilha, o botão **"+ dia"** (`aria-label="Adicionar dia"`, o mesmo de hoje). As abas de dias (`SeletorDia variante="abas"`) **somem no PC** — a própria pilha escolhe o dia. `SeletorDia` continua igual no celular.
- **Ordem cronológica sempre**; o dia aberto fica no seu lugar, com as linhas recolhidas acima e abaixo.
- **Um dia aberto por vez** = `ui.active` (índice). Tocar na linha de um dia recolhido chama `setActive(i)`: abre aquele e recolhe o anterior. O mapa acompanha (já acompanha `ui.active`). Ao abrir, a pilha rola para mostrar o dia aberto (`scrollIntoView({ block: 'nearest' })`).
- O dia aberto ocupa a altura disponível da coluna; a lista de paradas rola dentro dele. **Altura mínima** do dia aberto: 320 px — com muitos dias (Orlando: ~11) numa tela baixa, a coluna inteira rola em vez de esmagar o dia aberto.
- **DOM:** continua **um elemento `.day` por dia, na ordem dos dias** (o recolhido ganha a classe `recolhido`). Assim `.day:nth(N)` segue sendo o dia N (testes e estilos).

### Linha do dia recolhido

- Um `<button class="dia-linha" aria-expanded="false">` (sem botões aninhados), numa linha só quando couber: ponto da cor do dia · data · tema (cortado com reticências) … à direita: **N paradas · início→fim · selo de esforço · ícone de alerta com a contagem** (só se houver alertas). Nome acessível começa com "Abrir": por exemplo "Abrir 17/05 seg · Rockefeller e Top".
- **Soltar sobre a linha** (um local arrastado da lista ou uma parada arrastada do dia aberto) leva para o **fim** daquele dia. Durante um arraste (`ui.arrastando`), as linhas recolhidas mostram que aceitam ("solte para levar a 17/05").
- **Ao soltar numa linha recolhida, o dia aberto continua aberto** (o dono está montando aquele dia). Um aviso confirma: "Grand Central Terminal levado para o fim de 17/05".
- **O mesmo vale para "+ Adicionar a um dia"** (na lista de locais e na ficha → escolher o dia → `addTo`): no PC, escolher um dia diferente do aberto **não troca o dia aberto** (o aviso que já existe confirma). No celular continua trocando, como hoje. **"Incluir no dia"** (Eventos) continua abrindo o dia escolhido nos dois (é uma escolha feita numa janela, e ver o resultado ajuda).
- Técnica (obrigatória, por causa do Sortable com `force-fallback`): uma lista `display:none`/`v-show` não recebe o soltar; a linha recolhida tem **o seu próprio contêiner de soltar visível** (mesmo grupo `plan`, aceita os clones da lista de locais), que move o item para o fim de `day.stops` e não chama `setActive`.

### Dia aberto: cabeçalho enxuto

- Linha 1: ponto · data · **tema editável na própria linha** (como hoje) · Duplicar dia · Remover dia.
- Linha 2: início→fim · km · tempo · selo de esforço · selo de alertas · botão "Indicadores do dia".
- **"Ajustes do dia"** recolhido (um `<details>`): dentro ficam **data (calendário), saída, volta ao hotel, folga e observação do dia**. Fechado por padrão; **se abrir em um dia, fica aberto ao trocar de dia** (um estado só, `ui.ajustesDia`, não guardado).
- **Prévia da observação:** com "Ajustes do dia" fechado e a observação preenchida, o resumo mostra a primeira linha dela, cortada com reticências ("Ajustes do dia · Chegada 07h30 (confirmar)…"), para a informação não sumir.

### "Todos os dias no mapa"

- Uma **bandeira só do PC**, `ui.mapaTodos` (não guardada): ligada, o mapa mostra todos os dias **sem fechar o dia aberto**. O mapa passa a calcular "todos" como `ui.active === 'all' || (!isMobile && ui.mapaTodos)`, e o título do mapa segue a mesma regra.
- **Abrir outro dia pela pilha desliga a bandeira** (o dono quer ver o caminho daquele dia): isso fica no toque da linha recolhida, não num observador de `ui.active` (que dispararia também em "+ dia", Duplicar e na troca de dia à meia-noite).
- **Com a bandeira ligada, tocar no pino de outro dia** abre a ficha **sem trocar o dia aberto** e sem desligar a bandeira — o mesmo que `abrirFicha` já faz hoje com `ui.active === 'all'` (`store.js:309`).
- **`ui.active === 'all'` no PC** (vindo do celular ao cruzar a largura, ou do plano sem dias, `store.js:566`): nenhum dia aberto, todas as linhas recolhidas, mapa com todos; tocar numa linha abre aquele dia. O botão aparece pressionado nesse estado.

### Divisão ajustável dias × mapa

- Uma alça vertical entre a coluna dos dias e o mapa, na grade de `.main` (`App.vue`), visível também antes do mapa carregar (o mapa é carregado sob demanda).
- **Só acima de 1100 px de largura.** Na faixa de 769–1100 px (regra `@media (max-width:1100px) and (min-width:769px)` de `style.css:254`), os mínimos não cabem juntos (lista 260 + dias + mapa) e a ficha do local (painel de 360 px sobre o mapa) cobriria o mapa: ali a alça não aparece e vale o layout fixo de hoje.
- **Arrastar com o mouse** muda a largura do mapa; **duplo clique** volta ao padrão (42%).
- **Teclado:** `role="separator"`, `aria-orientation="vertical"`, `aria-label="Largura do mapa"`, `aria-valuenow/min/max` em %, setas ←/→ mudam 2 pontos, Home/End vão ao mínimo/máximo, Enter volta ao padrão.
- **Limites:** mapa ≥ 400 px (a ficha do local é um painel de 360 px sobre o mapa, e o enquadramento reserva 370 px para ela) e coluna dos dias ≥ 380 px. Guardado **no aparelho** junto das preferências do mapa (`nyc2027-prefs-v1`, campo novo `larguraMapa` em fração da largura de `.main`). **Ao carregar e ao redimensionar a janela**, o valor guardado é recortado aos limites da largura atual (um valor salvo numa tela grande não esmaga os dias numa tela menor).
- O mapa redesenha ao mudar de largura: `ResizeObserver` no contêiner do mapa chamando `invalidateSize()` (a chamada de `Mapa.vue:200` só cobre o caminho dela).

## Restrições

- Ícones só Lucide de traço; nada de emoji na interface (os "📊 ⧉ 🗑" do esboço são só esboço).
- Alvos de toque/clique ≥ 44 px de altura onde já é regra no app (linha recolhida incluída).
- JS inicial ≤ 200 KB gzip (`npm run check:bundle`), sem dependência nova.
- Acessibilidade: a linha recolhida e a alça operáveis por teclado; foco visível.
- Testes: a suíte de ponta a ponta usa `.day:nth(N)` em ~20 arquivos (só PC). A migração vem **primeiro**, com auxiliares que ainda não fazem nada no layout atual (abrir o dia N se estiver recolhido; abrir "Ajustes do dia" se estiver fechado), mantendo a suíte verde antes de qualquer mudança visual.

## Decisões minhas (o dono pode mudar)

1. **Tema editável no cabeçalho**, não dentro de "Ajustes do dia" (o esboço punha ali): o tema já aparece no cabeçalho, e editá-lo na própria linha evita mostrá-lo duas vezes.
2. **Prévia da observação** no resumo de "Ajustes do dia", para a observação preenchida não sumir.
3. **Soltar numa linha recolhida não troca o dia aberto**, com aviso de confirmação.
4. **"Todos os dias no mapa" não fecha o dia aberto**; abrir outro dia desliga.
5. **"Ajustes do dia" aberto vale para todos os dias** até fechar.
6. **Altura mínima de 320 px** do dia aberto; a coluna rola com muitos dias.
7. **"+ Adicionar a um dia" no PC não troca o dia aberto** (igual a soltar numa linha recolhida); "Incluir no dia" de Eventos continua trocando.
8. **Com "Todos os dias no mapa" ligado, tocar num pino de outro dia não troca o dia aberto.**
9. **A alça só existe acima de 1100 px**, com mapa ≥ 400 px; abaixo disso, o layout fixo de hoje.

## Fica para quem constrói

- Espaçamentos, tamanhos de fonte e a cor exata do realce de "solte aqui", seguindo os tokens de `style.css`.
- Se o contêiner de soltar é a própria linha ou um envoltório dela.
- O texto exato do aviso de soltar (no padrão dos avisos atuais).
