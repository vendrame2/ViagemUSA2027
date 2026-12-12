# Modo Agora aprimorado (#14) — design

## Intenção

Durante a viagem (16–21/05/2027), no celular, acompanhar o dia rápido: o que está acontecendo, o que vem depois, quanto falta e se o grupo está atrasado ou adiantado. Registrar o que aconteceu de fato (chegada, saída, parada pulada, visita mais longa ou mais curta) e ver o resto do dia se ajustar. Tudo também sem internet.

## Decisões do dono

- "Feito", horários reais, **"pular" e "alterar duração" ficam só no aparelho** (decidido em 12/12/2026). O plano compartilhado (JSON do OneDrive) não muda pelo modo Agora.
- Alertar, nunca impedir. Informação desconhecida não aparece como fato.
- Ícones de traço Lucide, sem emoji na interface; alvos de toque ≥ 44 px; campos com fonte ≥ 16 px no celular.

## Como funciona hoje

- `CartaoAgora.vue` aparece no topo do dia de hoje (linha do tempo, PC e celular): "Agora" (nome, "atrasado N min"), "Próxima" (hora, modo e km do trecho), "Como chegar" e "Feito".
- `feitos` (`src/store.js`): `{ [stopUid]: 'HH:MM' }` em `nyc2027-progress-v1` (`nyc2027-progress-sim-v1` na simulação). `marcarFeito` marca a parada e as anteriores do dia ainda não marcadas. `desfazerFeito` desmarca uma.
- `progressoDoDia(day, st, feitos, agoraMin)` (`src/lib/progresso.js`, pura) devolve `{ atual, proxima, atrasoMin, paradas[{ ini, fim, iniPrevisto, fimPrevisto, feita, espera, atraso }], voltaAjustada }`. Recalcula as seguintes a partir do último "Feito", respeitando o horário fixo (`aplicarFixo`) e a folga do dia.
- A linha do tempo (`Dia.vue`) mostra a hora ajustada com a prevista riscada, o selo "agora" e o ✓ de feita. A ficha da parada (`NesteDia.vue`) mostra "Feito às HH:MM" e Desfazer.
- Relógio em America/New_York; `?hoje=AAAA-MM-DD&hora=HH:MM` simula (marcações numa chave separada).
- Sem internet: catálogo e plano são locais; `dados/locais-detalhes.json` está no precache do service worker (conferido em `dist/sw.js`). Só 63 dos 186 locais têm `endereco` nos detalhes (a rodada 2, #21, pode completar).

## Objetivos

1. **Ver:** atual (início real ou previsto, quanto falta, atraso ou adiantamento), próxima (hora ajustada, trecho), endereço quando conhecido, observação da parada, reserva (status, horário, observação) e horário fixo.
2. **Marcar:** "Cheguei" (início real), "Feito" (fim real), "Pular", "−15/+15 min" na duração da atual, "Corrigir horário" (início e fim reais).
3. **Recalcular** as seguintes com tudo isso, preservando os horários fixos.
4. **Alternativas próximas:** o plano B da parada (se houver) e locais do catálogo perto da parada atual.
5. **Sem internet:** tudo acima funciona offline.

## Não-objetivos

- Sincronizar o andamento entre aparelhos (cada um marca o seu).
- Detectar chegada pelo GPS, navegação curva a curva, notificações.
- Mudar o plano compartilhado a partir do modo Agora (para trocar de fato um local continua valendo o plano B da ficha, que já existe).

## Anti-objetivos (falha mesmo se "funcionar")

- Cartão lotado, lento de ler ou com alvos pequenos no celular.
- Perder marcações de "Feito" já feitas no aparelho.
- Andamento aparecer no JSON exportado, no contexto para IA ou nas Versões.

## Abordagens

- **A. Ampliar o cartão atual e o cálculo do progresso** *(escolhida — decisão minha, o dono delegou o como)*. O cartão já está no lugar certo (topo do dia de hoje) e o cálculo já respeita fixos; acrescenta campos e ações. Menor custo e nada novo para aprender na viagem.
- **B. Tela própria "Viagem"** em tela cheia. Mais espaço, mas é mais uma navegação, duplica o que a linha do tempo mostra e pesa mais no JS.
- **C. Botões em cada parada da linha do tempo.** Tudo à mão, mas polui a lista e deixa alvos pequenos; o dia vira um formulário.

## Desenho

### 1. Andamento guardado no aparelho

- Chave nova `nyc2027-andamento-v1` (simulação: `nyc2027-andamento-sim-v1`), valor `{ [stopUid]: { inicio?: 'HH:MM', fim?: 'HH:MM', pulada?: true, ajuste?: minutos } }`. Entrada vazia some.
- `ajuste` é a diferença sobre a duração do plano (ex.: `+15`), não um valor absoluto: uma mudança no plano (importar) continua aparecendo, e "voltar ao previsto" é `ajuste: 0`. A duração efetiva fica entre 5 e 600 min.
- **Migração sem perda:** se a chave nova não existe, cada `'HH:MM'` de `nyc2027-progress-v1` vira `{ fim: 'HH:MM' }`. A chave antiga continua sendo gravada com os `fim` (um app antigo em cache ainda vê os "Feito").
- `feitos` continua existindo para quem já o usa (derivado: `uid → fim`), para não espalhar a mudança.
- Nunca entra em exportar, contexto para IA, Versões ou Desfazer de plano.
- Normalização ao ler: horas `HH:MM` válidas, `ajuste` inteiro de −595 a +595, `pulada` só `true`; o resto é descartado em silêncio (dado do próprio aparelho).

### 2. Cálculo (função pura, extensão de `progressoDoDia`)

- **Previsto** é sempre o dia do plano como está (`dayStats` do plano): é dele o "(prev. 10:00)" e a base do atraso.
- **Dia efetivo:** as paradas puladas saem e as durações com `ajuste` entram; os trechos e os fixos vêm de `dayStats` desse dia efetivo (assim o trecho depois de uma pulada parte da parada anterior de verdade). Os índices voltam para o dia original; a pulada fica com `pulada: true` e sem horário.
- **Posição no dia** (decide o que o cartão mostra e sobre qual parada as ações agem). Só `inicio` e `fim` mudam a posição; `pulada` e `ajuste` não.
  - **Sem `inicio`/`fim` no dia:** vale o relógio, como hoje. Dentro do horário de uma parada → **"Agora (pelo horário)"** nela. Num trecho ou antes da 1ª parada → **"A caminho de X (pelo horário)"**, X = a próxima não pulada.
  - **Última marca é `inicio` sem `fim` na parada k** → **"Agora"** em k.
  - **Última marca é `fim` na parada k** → **"A caminho de"** j, a próxima não pulada depois de k (sem j: "Última parada do dia", com a volta ao hotel).
- **Início real:** com `inicio` e sem `fim`, a parada começa em `inicio` e termina em `inicio + duração` (ou no relógio, se já passou). Com `fim`, está feita.
- **Seguintes:** a partir do fim da atual (ou do último fim real), trecho + folga, respeitando o horário fixo (`aplicarFixo`), como hoje.
- **Atraso e adiantamento:** diferença entre o fim ajustado da atual e o previsto; mostra "atrasado N min" ou "adiantado N min" só a partir de 5 min.
- **Quanto falta:** fim ajustado da atual − relógio, quando positivo.
- **Ações e marcas nas anteriores:** "Cheguei" (em j) grava `inicio`; "Feito" (em k) grava `fim` (e `inicio`, se faltava, igual ao previsto ajustado). Os dois marcam as anteriores não marcadas e não puladas como feitas com esse horário, como o "Feito" faz hoje. "Pular" e "±15" agem só na parada mostrada e não marcam as anteriores. Toda ação tem Desfazer no aviso, que volta exatamente ao estado anterior (inclusive as anteriores marcadas por ela): um "Cheguei" na parada errada (o relógio apontou outra) se desfaz num toque.
- **Fora do escopo:** dia que passa da meia-noite (o cartão segue o dia do calendário de Nova York; nenhum dia do roteiro passa).

### 3. Cartão (UI)

Esboço no celular:

```
AGORA   Top of the Rock                     atrasado 12 min
        chegou 10:12 (prev. 10:00) · faltam 25 min
        30 Rockefeller Plaza · reserva confirmada · fixo 10:00
        › subir até o 70º andar                    [observação]
        [ Feito ]  [ Pular ]  [ −15 ]  [ +15 ]  [ Corrigir ]
PRÓXIMA St. Patrick's Cathedral · ~11:05 · a pé 300 m
        [ Como chegar ]  [ Perto daqui ]
```

- **Estados do cartão** (seção 2): "Agora" mostra Feito · Pular · −15 · +15 · Corrigir sobre a parada atual, e "Próxima" com "Como chegar" para ela. "A caminho de X" mostra a chegada prevista em X, "Como chegar" para X (hoje, depois de um "Feito", o link leva à parada seguinte da seguinte — corrigir) e Cheguei · Pular sobre X; a linha "Depois" mostra a seguinte. "(pelo horário)" quando a posição vem do relógio.
- Linha de contexto (endereço · reserva · fixo) só com o que existe; endereço da atividade (`atividade.endereco`) ou dos detalhes (`endereco`); sem endereço, nada (não inventa).
- Observação da parada recolhida numa linha (toque abre).
- "Pular" e "Desfazer" no aviso (toast), como as outras ações do app. "−15/+15" imediatos, com limite de 5 a 600 min. "Corrigir" abre uma janela pequena (padrão `useJanela`) com início e fim reais da atual ou da última feita.
- "Perto daqui" abre uma lista a partir de onde o grupo está (a parada "Agora"; "a caminho": a última feita; sem nenhuma, o hotel): primeiro o plano B da parada para onde o grupo vai (a "Próxima" ou o X do "a caminho"), se houver; depois até 5 locais do catálogo mais perto (linha reta), sem os já no dia e sem os "Descartado". Tocar abre a ficha do local (informações e link de mapas). O modo Agora não muda o plano: para trocar de fato, o plano B da ficha da parada (já existe); para ir a outro lugar sem mudar o plano, basta "Pular" a parada planejada.
- **Plano B com andamento:** "Usar" passa a ser recusado também quando a parada tem `inicio` (já recusa com "Feito"), e ao trocar o local a parada perde `pulada` e `ajuste` (eram do local que saiu).
- PC: o mesmo cartão, no mesmo lugar.

### 4. Linha do tempo e ficha

- Parada pulada: nome riscado e selo "pulada"; não conta no tempo do dia em andamento.
- Ficha (`NesteDia.vue`): "Chegou às · Saiu às", "Pulada" com Desfazer, além do "Feito" de hoje.
- **Duração na ficha, no dia de hoje durante a viagem:** o controle de duração passa a gravar o mesmo `ajuste` do aparelho (decisão do dono: alterar duração durante a viagem fica só no aparelho), mostrando "(previsto N min)" e "voltar ao previsto". Nos outros dias, e fora da viagem, continua mudando o plano como hoje.

### 5. Sem internet

- No dia da viagem, o app pede os detalhes turísticos ao abrir (para garantir o cache), sem esperar a primeira ficha.
- "Como chegar" continua como link (o app de mapas do celular pode ter mapas baixados); o endereço fica visível para copiar.

### 6. Testes

- Unitários: migração do formato antigo; início real; pulada (trecho recalculado); duração ajustada; fixos preservados; adiantamento; normalização das entradas.
- E2E com `?hoje=&hora=`: Cheguei → Feito; Pular e Desfazer; −15/+15; Corrigir; "Perto daqui"; offline; "Feito" antigo preservado depois da atualização; exportar sem andamento.

## Decisões minhas na revisão do desenho (para o dono conferir)

- Estado "A caminho de X" entre paradas, com Cheguei e Como chegar para X (corrige o link que hoje aponta uma parada adiante).
- Antes de qualquer chegada/saída marcada, a posição vem do relógio e o cartão diz "(pelo horário)"; Cheguei/Feito errados se desfazem pelo aviso.
- Pular e ±15 não marcam as paradas anteriores nem mudam a posição.
- "Perto daqui" só informa (não muda o plano); o plano B mostrado é o da parada para onde o grupo vai.
- Ajuste de duração guardado como diferença sobre o plano; no dia de hoje, a ficha usa o mesmo ajuste.
- Dia que passa da meia-noite fica fora.

## Deixado ao construtor

- Nomes e divisão de componentes e arquivos; estilos dentro do padrão do app.
- Se e quando limpar entradas de paradas que não existem mais.
- Texto exato das mensagens (português claro, curto).
