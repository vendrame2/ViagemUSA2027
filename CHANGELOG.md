# Changelog

Mudanças do planejador NYC 2027, das mais novas para as mais antigas. O site publicado (GitHub Pages) corresponde à última versão marcada como publicada. Formato inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Não publicado]

Nada por enquanto.

## 2026-12-17 — publicado

### Corrigido

- **Câmbio à vista e fácil de achar (#41):** toda conversão para real mostra a taxa usada, além da data; o campo do câmbio aparece também em Custos da viagem, com um exemplo enquanto se digita, e a ficha ganha um botão "Câmbio" que leva direto a ele; taxa fora do comum (ex.: 0,55 em vez de 5,50) ganha um aviso para conferir a vírgula.
- **Dias em ordem de data (#42):** mudar a data de um dia leva o dia para a posição certa (antes só o rótulo mudava); trocar as datas de dois dias troca os roteiros de lugar. Planos guardados ou importados fora de ordem são arrumados ao abrir.

## 2026-12-12 — publicado (4ª publicação do dia)

### Corrigido

- **Rodada 5 das pendências menores (#23, #24, #25, #38):** ferramentas dos detalhes (fontes com a mesma página contam uma vez; correção repetida fica a com fonte; datas inexistentes recusadas sem quebrar; caminho com espaço; categoria a escolher para local sem registro); "Próximo não avaliado" na ordem da tela; limites do esforço próprios em Versões e na importação; restaurar cópia avisa só de itens de fato inválidos; Desfazer de "Incluir no dia" volta ao dia anterior; "próxima" depois do destino pelo horário; origem do Ambiente pelo status; "est." no custo estimado do dia; plano B no celular sem nome espremido; testes que faltavam no celular (prioridade, plano B, evento em previsão, folga no "Editar dia").

## 2026-12-12 — publicado (3ª publicação do dia)

### Adicionado

- **Topo do PC (decisão do dono):** Versões, Proposta inicial e Limpar num menu "Mais"; até 1100 px os botões do topo ficam só com o ícone (o nome segue na dica e no leitor de tela), e o topo cabe numa linha de 800 a 1600 px.
- **Card resumido da lista (#19):** cada local mostra, quando se sabe, categoria, duração recomendada, preço curto e reserva ("Observatório · 1h30 · a partir de US$ 42 · reserva recomendada"); "reserva obrigatória" em destaque.
- **Ficha do local (#20):** botão "Copiar" (nome, endereço, horário, link do mapa e site, para mandar à família); resumo de relance no alto (duração, entrada, esforço, acessibilidade, ambiente, reserva, com "a verificar" no que não se sabe); "Perto daqui" com os 5 locais mais próximos; fotos com autor e licença, "Foto não é deste local", "Voltar à capa automática" e capa que não carrega caindo numa alternativa.
- **Nome do lugar pelo link (#39):** colar um link do Google Maps (ou o texto compartilhado pelo app) numa atividade traz o nome do lugar: preenche o título se ele ainda é o padrão; se já foi escrito, aparece "Usar o nome do link".
- **Layout do PC (#40):** dias empilhados em ordem, um aberto por vez; os outros numa linha (paradas, início→fim, esforço, alertas) que abre o dia ao tocar e aceita soltar local ou parada (vai para o fim daquele dia, sem trocar o dia aberto). "Todos os dias no mapa" no lugar das abas, "+ dia" no fim da pilha, cabeçalho enxuto com "Ajustes do dia" recolhido (data, saída, volta, folga e observação, com prévia da observação) e alça arrastável entre os dias e o mapa (mouse e teclado, guardada no aparelho; acima de 1100 px).
- **Rodada complementar dos detalhes (#21):** `npm run detalhes:pedido` gera o pedido do próximo lote para a pesquisa externa, e a mesclagem em modo complemento troca só os campos trazidos.

### Corrigido

- A volta automática ao hotel ganha a folga do dia, como a atividade "Volta ao hotel" (decisão do dono).
- **Rodada 4 das pendências menores (#23, #24, #25, #38):** Modo Agora (−15 não aumenta parada de 0 min; parada pulada mostra a duração ajustada; hora apagada pela metade no Corrigir é recusada; "Dada como feita às…" nas paradas marcadas ao marcar uma seguinte; "a caminho" na linha do tempo; plano B "o grupo já chegou", mapa vai ao novo local e transporte volta ao automático); Versões sem cópias idênticas seguidas; avisos de importação com o limite real; limites do esforço na comparação da importação; nota da avaliação sem salvar a cada tecla; acessibilidade (contraste do "Descartado", aviso com Desfazer dentro da janela aberta, Esc durante o carregamento, rádios em grupo, "Versões" com um nome só); horário fixo e título da atividade sem piscar ou ficar vazio; Início do evento sugere maio de 2027; aviso ao incluir o mesmo evento de novo; alerta de reserva com o local repetido; rótulos distintos nos custos; coordenadas com vírgula e "O"; aviso longo quebra a linha no celular; Corrigir pelo cartão Agora legível; ferramentas dos detalhes mais seguras antes dos lotes (fontes de exemplo recusadas, até 20 locais, BOM, "não se aplica" preservado, rodada sem mudança não regrava).
- Importar (ou usar a Proposta inicial) durante a viagem abre o dia de hoje, não o primeiro.
- O mapa não quebra mais quando a janela cruza a largura do celular no meio de uma animação de zoom.

## 2026-12-12 — publicado (2ª publicação do dia)

### Adicionado

- **Modo Agora aprimorado (#14):** no dia da viagem, o cartão mostra se o grupo está numa parada ("Agora") ou indo para ela ("A caminho de"), previsto × real, atraso ou adiantamento, quanto falta, endereço, reserva, horário fixo e a observação. Dá para marcar chegada, saída, pular, ±15 min e corrigir horário (com Desfazer), e o resto do dia se recalcula respeitando os horários fixos. "Perto daqui" mostra o plano B e os locais mais próximos, sem internet. Tudo isso fica só no aparelho: o plano compartilhado não muda, e os "Feito" já marcados continuam. Antes de qualquer marca, o cartão segue o relógio e diz "(pelo horário)".

- **Comparação detalhada na importação (#15):** a janela de importação mostra, item a item, os dias e as paradas que entram, saem ou mudam (inclusive de dia e de ordem), e as avaliações novas, trocadas ou removidas; o que só existe neste aparelho fica marcado, mesmo quando o arquivo é mais novo ("O arquivo é mais novo, mas não tem coisas deste aparelho: …"). A última alteração, a última importação e a data do arquivo aparecem na importação e em Versões.

- **Caminhada pelas ruas (#8):** os painéis do dia e da viagem somam a rota pelas ruas onde ela já é conhecida e dizem de onde vem o número ("pelas ruas", "estimado" ou "parcial"); "Calcular pelas ruas" busca as rotas que faltam no dia. Horários e esforço seguem a estimativa.

### Alterado

- O mapa (Leaflet) carrega sob demanda, logo depois da abertura: o JS inicial caiu de 195 para 150 KB (gzip), abrindo espaço para as próximas funcionalidades. A verificação de tamanho recusa o Leaflet no JS inicial; se o mapa não carregar, o app avisa, e a impressão sai sem os mapas.
- Atividades paralelas de parte do grupo ficaram fora do escopo (#7): o grupo viaja junto; alternativas para todos seguem no plano B.

### Corrigido

- Modo Agora: depois de um "Feito", o "Como chegar" levava à parada seguinte da seguinte; agora leva à parada para onde o grupo vai.
- Desfazer uma importação devolve também as datas: reimportar o mesmo arquivo não acusa mais "arquivo mais antigo" à toa.

## 2026-12-12 — publicado

### Adicionado

- **Atividades próprias no roteiro (#5):** refeições, descanso, check-in, voo e outras, com horário fixo e espera ou atraso calculados.
- **Atividade num endereço (#6):** posição no mapa só dentro da área do destino do dia, nunca inventada.
- **Planejamento diário avançado (#7):** prioridade no dia, folga entre atividades, duplicar o dia como cenário e plano B (chuva ou cansaço) com troca e Desfazer.
- **Indicadores do dia e da viagem (#8):** distribuição do tempo, ambiente, esforço explicado e limites de esforço da família.
- **Alertas do roteiro (#9):** conflito, atenção e verificar, com motivo e fonte, e a opção de dispensar.
- **Perfil do grupo (#10):** uma linha por pessoa, sem nome, guardada só no aparelho e no plano exportado.
- **Custos (#11):**
  - estimativa dos ingressos (detalhes turísticos × grupo), sem contar duas vezes;
  - câmbio US$→R$ informado à mão, com data;
  - lançamentos com categoria, situação, participantes e desconto;
  - totais por situação, categoria, dia, pessoa e destino.
- **Reservas (#12):** status, horário (vira o horário fixo), valor (entra nos custos), link https, prazo de cancelamento e alertas de pendência. O app recusa o que parece cartão, CPF ou senha.
- **Eventos do período (#13):** um evento novo começa como previsão. Ele pode entrar no dia como atividade, aparece no painel do dia, nos alertas e na impressão.
- **Versionamento do plano (#16):**
  - esquema JSON (`docs/contrato-dados/plano.schema.json`);
  - migração em sequência;
  - versão mais nova recusada, também ao abrir o app;
  - importação com erros compreensíveis e a lista do que será ignorado.
- **Planejar com uma IA (#17):**
  - contexto autocontido (o grupo só se marcado, notas opcionais, nada enviado pelo app);
  - resposta lida pela mesma importação, com "Só o roteiro".
- **Documentação do modelo de dados (#18):** `docs/contrato-dados/PLANO.md`, os esquemas do contexto e da resposta da IA com exemplos, e este CHANGELOG.

### Alterado

- Os últimos símbolos de texto da interface (importação) viraram ícones de traço (Lucide), como no resto do app.
- Janelas (custos, grupo, indicadores da viagem, importar, versões, reservas, eventos) carregadas sob demanda. Se o app foi atualizado no servidor, a janela recarrega a página uma vez e reabre.
- Menu "⋯" do celular rola dentro da tela.
- Importar mostra o erro na própria janela, sem caixa de alerta.
- Todas as janelas fecham com Esc (só a de cima), levam o foco para dentro, prendem o Tab e devolvem o foco ao botão que abriu. Com um formulário alterado (evento, reserva, texto colado em Importar), fechar pergunta antes de descartar.
- A posição de uma atividade aceita coordenadas em graus, minutos e segundos (40°44'54"N 73°59'08"W), e o mapa vai até o pino ao abrir a atividade ou definir a posição.

### Corrigido

- Plano salvo com algo inválido (ex.: data 2027-02-30 de um JSON editado à mão) não perde mais o item em silêncio ao abrir o app: o plano como estava fica em Versões, e o app avisa.
- Alertas: visita que passa da meia-noite confere o horário do dia seguinte; "Rever sequência" cita a origem real do trecho (o hotel depois de uma atividade no hotel); alertas dispensados de dias e paradas apagados são limpos.
- Modo Agora: parada já feita sem o chip de espera; duplicar ou remover um dia anterior não leva mais a tela para hoje; sem "Como chegar" para uma atividade no hotel já estando no hotel.
- Navegador sem espaço: o app apaga o que refaz sozinho (rotas, endereços, capas) e as cópias mais antigas de Versões para salvar o plano; se nem assim couber, uma faixa avisa e oferece Exportar (antes a falha ia só para o console).
- Exportar: o arquivo sempre leva a data desta exportação e sai sem as referências guardadas para o Desfazer, que outro aparelho acusava como "ignoradas"; importar um arquivo antigo assim também não as acusa mais.
- "Proposta inicial" e importar "Só o roteiro" avisam quando um lançamento de custo ligado a uma parada ou dia perde a ligação.
- Plano B: parada já feita não oferece "Usar" (o Feito passaria para o outro local).
- Reservas: o detector de cartão confere a bandeira (prefixo e tamanho), e não recusa mais bilhetes aéreos e códigos de reserva longos.

## 2026-12-10 — publicado

- Planejador migrado para Vite + Vue 3, publicado no GitHub Pages e utilizável offline (PWA), com ícones de traço (Lucide) na interface.
- Catálogo de 186 locais com mapa, filtros, ficha (fotos, detalhes turísticos) e lista.
- Roteiro por dias com arrastar e soltar, trechos a pé, de metrô, de carro ou de barco, e impressão com mapa.
- Modo Agora durante a viagem (feito, atraso, simulação).
- Curadoria pessoal dos locais (imperdível, quero, talvez, alternativa, descartado) com filtros.
- Cópias de segurança antes de importar, limpar ou usar a proposta, com Versões anteriores, comparação e Desfazer.
- Detalhes turísticos dos 186 locais (preços, horários, reservas, restrições), com contrato e validação.
- Proposta v3 com 57 itens em cinco dias.
