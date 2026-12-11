# Changelog

Mudanças do planejador NYC 2027, das mais novas para as mais antigas. O site publicado (GitHub Pages) corresponde à última versão marcada como publicada. Formato inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [Não publicado]

Tudo isto está na `main` local e nas branches de cada funcionalidade no GitHub, ainda sem publicação no site.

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

## 2026-12-10 — publicado

- Planejador migrado para Vite + Vue 3, publicado no GitHub Pages e utilizável offline (PWA), com ícones de traço (Lucide) na interface.
- Catálogo de 186 locais com mapa, filtros, ficha (fotos, detalhes turísticos) e lista.
- Roteiro por dias com arrastar e soltar, trechos a pé, de metrô, de carro ou de barco, e impressão com mapa.
- Modo Agora durante a viagem (feito, atraso, simulação).
- Curadoria pessoal dos locais (imperdível, quero, talvez, alternativa, descartado) com filtros.
- Cópias de segurança antes de importar, limpar ou usar a proposta, com Versões anteriores, comparação e Desfazer.
- Detalhes turísticos dos 186 locais (preços, horários, reservas, restrições), com contrato e validação.
- Proposta v3 com 57 itens em cinco dias.
