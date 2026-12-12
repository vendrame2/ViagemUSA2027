# Distância a pé pelas ruas (#8) — desenho curto

**Intenção:** o painel do dia e o da viagem dizem quanto se anda a pé. Hoje é sempre estimativa (linha reta × 1,3). Quando a rota pelas ruas já é conhecida, usar a distância real e dizer de onde vem o número, sem falsa precisão.

**Decisão do dono (12/12/2026):** aprovado como proposto (rota guardada + botão; horários continuam pela estimativa).

**Abordagens:**
- **A. Somar a rota guardada nos trechos que a têm, e um botão para buscar as que faltam** *(escolhida)*. Usa o cache que o mapa já preenche (`nyc2027-rotas-v1`); busca só ao tocar.
- B. Buscar todas as rotas ao abrir o painel: o servidor público recusa rajadas (429) e no celular pode não haver rede.
- C. Usar a rota real também nos horários: o roteiro mudaria conforme o que está guardado em cada aparelho.

**Desenho:**
- `src/lib/rotas.js`: `rotaGuardada(a, b)` (síncrona, só o cache), `comprimentoKm(coords)` (soma em linha reta dos pontos da rota) e `versaoRotas` (ref que muda a cada rota guardada, para os painéis recalcularem).
- `caminhadaDoDia(d, st, byId, rotaDe)` (pura, `src/lib/calculos.js`): para os trechos a pé de `trechosReais` (inclusive a volta ao hotel), soma o comprimento da rota quando `rotaDe(a, b)` a tem, senão `leg.km`; devolve `{ km, trechos, pelasRuas }`.
- Origem do número: todos os trechos pelas ruas → "pelas ruas"; nenhum → "estimado (linha reta × 1,3)"; alguns → "parcial: N de M trechos pelas ruas"; sem trechos a pé → "estimado (linha reta × 1,3)".
- Painel do dia: "Caminhada" com esse número e essa origem; botão "Calcular pelas ruas" quando faltam trechos, que busca as rotas que faltam (fila e intervalo de `rotaAPe`), mostra "calculando N de M…" e, sem conexão ou com falha, "Sem conexão com o serviço de rotas: fica a estimativa".
- Painel da viagem: total e coluna por dia com a mesma soma; origem "pelas ruas", "estimado" ou "parcial".
- Esforço e horários continuam pela estimativa (estáveis entre aparelhos), e o texto do esforço segue dizendo "× 1,5" sobre a caminhada estimada.
- Testes: unitários de `comprimentoKm` e `caminhadaDoDia` (com `rotaDe` falso); e2e com rota guardada (painel diz "pelas ruas"), botão com o servidor simulado e sem conexão.
