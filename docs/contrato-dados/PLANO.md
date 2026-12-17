# Modelo de dados do planejador NYC 2027

Este documento é para quem mantém o app e para ferramentas externas, como IAs e scripts. Ele descreve:

- o catálogo;
- os detalhes turísticos;
- o plano da família e como as partes se relacionam;
- o que é guardado, onde e por quanto tempo;
- as regras de validação, normalização e migração;
- o contexto para IA;
- as limitações conhecidas.

Os testes (`tests/unit/docs-modelo.test.js`) conferem parte da coerência com o código:
- os exemplos valem pelos esquemas;
- o exemplo de contexto é o que o código gera;
- este documento cita todos os campos e valores dos esquemas, as chaves de armazenamento e as mensagens de erro.

O resto é revisto a cada mudança.

| Arquivo | O que é |
|---|---|
| `docs/contrato-dados/plano.schema.json` + `plano.exemplo.json` | Esquema e exemplo do plano (JSON Schema 2020-12) |
| `docs/contrato-dados/contexto-ia.schema.json` + `contexto-ia.exemplo.json` | Contexto para IA |
| `docs/contrato-dados/resposta-ia.schema.json` + `resposta-ia.exemplo.json` | Resposta esperada de uma IA |
| `docs/contrato-dados/LOCAIS_DETALHES_SCHEMA.md` + `locais-detalhes.schema.json` | Contrato dos detalhes turísticos |

## 1. Visão geral

```mermaid
flowchart LR
  CAT["Catálogo<br/>src/data/locais.json<br/>(186 locais, regiões)"]
  DET["Detalhes turísticos<br/>public/dados/locais-detalhes.json<br/>(preços, horários, reservas…)"]
  PLANO["Plano da família<br/>(localStorage + JSON exportado)"]
  DER["Dados derivados<br/>(não gravados)"]
  CAT -- "id" --> PLANO
  CAT -- "id" --> DET
  PLANO --> DER
  DET --> DER
  CAT --> DER
```

| Fonte | Quem escreve | Onde fica | Muda com |
|---|---|---|---|
| **Catálogo** | o repositório | `src/data/locais.json`, dentro do app | uma nova versão do app |
| **Detalhes turísticos** | pesquisa externa, validada pelo contrato | `public/dados/locais-detalhes.json`, baixado 1,5 s depois de abrir | uma nova versão do app |
| **Plano** | a família, no app | no aparelho (`localStorage`) e no JSON exportado (OneDrive) | cada edição |
| **Dados derivados** | o app, a cada mudança | só na memória | o plano, os detalhes ou o relógio |

## 2. Catálogo

`src/data/locais.json` tem duas partes:

- `regions`: código da região para o nome, por exemplo `"01"` para "Midtown / Times Square / Rockefeller Center";
- `items`: os locais.

Campos de cada local:

| Campo | Conteúdo |
|---|---|
| `id` | `NYC-RR-NN`, a região e um número; estável, é a chave usada em todo o plano |
| `name` | nome do local |
| `region` | código da região |
| `flags` | marcas: ⭐ Prioridade, 🧒 Criança, 🪑 Descanso, 🌧️ Bom com chuva, 🆕 Novo, 🔁 2014 |
| `prio` | prioridade do catálogo |
| `effort` | esforço: Baixo, Moderado, Alto ou Variável |
| `desc` | descrição curta |
| `lat`, `lng` | coordenadas |

Os ids nunca mudam. Um id que deixa de existir faz a parada ser ignorada na importação, e a importação avisa.

## 3. Detalhes turísticos

São opcionais, por local, e cada campo traz um "envelope" com `valor`, `status` e `fonte`. Incluem preços, horários, reserva, restrições de idade e altura, relação entre locais e outros dados. O contrato completo está em `LOCAIS_DETALHES_SCHEMA.md`.

Sem eles, o app mostra "indisponível" ou "carregando", nunca um valor inventado.

## 4. Plano

O plano é um objeto JSON na **versão 1**. Os campos opcionais ausentes valem o padrão.

### 4.1 Topo

| Campo | Conteúdo |
|---|---|
| `version` | sempre `1` (seção 7) |
| `exported` | data e hora da exportação (só no arquivo exportado) |
| `days` | os dias (4.2), em ordem de data: ao abrir, importar ou mudar uma data, o app põe os dias em ordem (mesma data mantém a ordem entre eles; dia sem data fica na posição em que está) |
| `covers` | capa escolhida por local: `{ "NYC-01-02": { "thumb": …, "big": … } }`, com `thumb` (miniatura) e `big` (imagem grande); pode levar `page`, `artist` e `licenca` para o crédito |
| `fotosOcultas` | fotos marcadas como "não é deste local": `{ "NYC-01-02": ["Arquivo.jpg", …] }` (nome do arquivo, até 30 por local); somem da galeria e da capa; não vão para o contexto da IA |
| `curadoria` | avaliação da família por local: `c` (`imperdivel`, `quero`, `talvez`, `alternativa` ou `descartado`) e `nota` (até 500 caracteres) |
| `limitesEsforco` | `leve` e `moderado`, inteiros de 1 a 50 com `leve` menor que `moderado`; ausente vale o padrão |
| `grupo` | perfil do grupo: `pessoas` (1 a 20), cada uma com `uid`, `faixa` (`adulto`, `crianca` ou `idoso`) e, opcionalmente, `idade` e `alturaCm`; mais `contextoIA` (true = entra no contexto para IA). É dado pessoal: fica só no aparelho e no plano exportado |
| `cambio` | `brlPorUsd` (de 0,5 a 20) e `data` (AAAA-MM-DD), informados à mão |
| `eventos` | eventos do período (4.5) |
| `lancamentos` | lançamentos de custos (4.6) |
| `alertasDispensados` | chaves de alertas dispensados, até 500 (ficam as mais recentes): `regra:dia:parada`, `restricao:atencao:dia:parada` ou `evento-periodo:dia:evento`. Chaves de dias, paradas ou eventos que não existem mais são descartadas |

### 4.2 Dia

| Campo | Conteúdo |
|---|---|
| `uid` | identificador do dia |
| `date` | rótulo "DD/MM ddd", por exemplo "17/05 seg", com o ano (2027) implícito; um dia novo sem data seguinte recebe "Dia N", e o rótulo pode ficar vazio |
| `title` | tema do dia |
| `start` | hora de saída do hotel (HH:MM) |
| `back` | volta ao hotel no fim do dia |
| `note` | observações do dia |
| `folga` | minutos de folga entre as atividades, de 0 a 120 |
| `stops` | paradas (4.3) |

### 4.3 Parada

Uma parada é **ou** um local do catálogo (`id`) **ou** uma atividade própria (`atividade`), nunca as duas coisas.

| Campo | Conteúdo |
|---|---|
| `uid` | identificador da parada; o andamento do modo Agora (chegada, saída, pulo, duração ajustada — só no aparelho) depende dele |
| `id` | local do catálogo |
| `atividade` | atividade própria (abaixo) |
| `dur` | duração em minutos |
| `note` | nota da parada |
| `mode` | como chegar: `auto`, `walk`, `subway`, `car` ou `ferry` |
| `fixo` | horário fixo (HH:MM). Se a parada tiver reserva ativa com horário, `fixo` é o horário da reserva |
| `prioridade` | `essencial`, `complementar` ou `opcional` (prioridade no dia) |
| `planoB` | alternativas por motivo: `chuva` e `cansaco`, cada uma o id de um local do catálogo |
| `durPlanoB` | duração já planejada de cada alternativa: `{ id: minutos }` |
| `reserva` | reserva da parada (4.4) |
| `evento` | `uid` do evento do qual a atividade foi criada |

**Atividade própria:**

| Campo | Conteúdo |
|---|---|
| `tipo` | `cafe`, `almoco`, `jantar`, `lanche`, `descanso`, `livre`, `hotel`, `checkin`, `checkout`, `transfer`, `aeroporto`, `voo`, `encontro`, `compras` ou `evento` |
| `titulo` | 1 a 60 caracteres |
| `onde` | `aqui`, `hotel` ou `local` (num endereço) |
| `pos` | `lat` e `lng`; só dentro da área do destino do dia, e nunca inventada |
| `endereco` | até 200 caracteres |

### 4.4 Reserva (`stop.reserva`)

| Campo | Conteúdo |
|---|---|
| `status` | `nao_necessaria`, `pendente` (necessária e pendente), `indisponivel` (compra indisponível), `confirmada`, `paga` ou `cancelada` |
| `necessidade` | `obrigatoria`, `recomendada` ou `nao_necessaria` |
| `data` | AAAA-MM-DD |
| `horario` | HH:MM. Numa reserva ativa (pendente, indisponível, confirmada ou paga), vira o horário fixo da parada |
| `valor`, `moeda` | total da reserva (de 0 a 1.000.000) em `USD` ou `BRL`; sem moeda válida, vale `USD` |
| `participantes` | uids do grupo; sem a lista, a reserva é de todos |
| `link` | só `https://`, sem usuário ou senha embutidos |
| `prazoCancelamento` | AAAA-MM-DD |
| `obs` | até 200 caracteres |
| `local` | id do local em que a reserva foi feita. Com o plano B em uso (outro local na parada), a reserva fica guardada sem efeito. Um id inexistente é trocado pelo local da parada, sem aviso |

Os formulários da reserva (observações e link) e dos lançamentos (descrição e observação) recusam texto que pareça número de cartão, CPF ou senha. A importação, as notas, os eventos e a curadoria não passam por essa verificação. **Não é um cofre: os dados não são criptografados.**

### 4.5 Evento (`plano.eventos[]`, até 100)

| Campo | Conteúdo |
|---|---|
| `uid` | identificador do evento |
| `nome` | 1 a 60 caracteres |
| `inicio`, `fim` | AAAA-MM-DD, com `fim` maior ou igual a `inicio`; sem `fim`, é um dia só |
| `horario`, `horarioFim` | HH:MM; `horarioFim` só existe com `horario` |
| `local` | até 120 caracteres |
| `descricao` | até 300 caracteres |
| `preco` | texto, até 80 caracteres |
| `link` | só https |
| `reserva` | `obrigatoria`, `recomendada` ou `nao_necessaria` |
| `status` | `confirmado`, `previsao` (pelas edições anteriores) ou `cancelado`. Um evento novo começa como previsão |
| `mobilidade`, `lotacao` | impacto `baixo`, `medio` ou `alto` |
| `verificadoEm` | AAAA-MM-DD |
| `fonte` | até 80 caracteres |

### 4.6 Lançamento de custos (`plano.lancamentos[]`, até 300)

| Campo | Conteúdo |
|---|---|
| `uid` | identificador do lançamento |
| `categoria` | `ingressos`, `alimentacao`, `transporte`, `hospedagem`, `estacionamento`, `pedagios`, `taxas`, `impostos`, `gorjetas`, `compras` ou `outros` |
| `descricao` | até 80 caracteres |
| `valor`, `moeda` | de 0 a 1.000.000, em `USD` ou `BRL` |
| `situacao` | `estimado`, `confirmado`, `pago` ou `pendente` |
| `dia`, `parada` | uids. A parada ligada manda no dia: se ela mudar de dia, o lançamento acompanha |
| `participantes` | uids do grupo; sem a lista, o lançamento é de todos |
| `desconto` | maior que 0 e até o valor |
| `obs` | até 200 caracteres |

### 4.7 Relacionamentos

| De | Para | Regra |
|---|---|---|
| `stop.id`, `planoB.*`, `durPlanoB` (chaves), `curadoria` e `covers` (chaves) | catálogo (`id`) | um id inexistente é ignorado, com aviso |
| `reserva.local` | catálogo (`id`) | um id inexistente é trocado pelo local da parada, sem aviso |
| `stop.evento` | `eventos[].uid` | só em atividade; some se o evento não existir |
| `lancamento.dia` / `lancamento.parada` | `days[].uid` / `stops[].uid` | uma parada ligada que mudou de dia leva o lançamento junto |
| `participantes` (reserva e lançamento) | `grupo.pessoas[].uid` | quem saiu do grupo não conta; sem ninguém válido, vale "todos" |
| ingresso lançado ou reserva com valor | parada, por "dia\|local" | substitui a estimativa automática daquele local naquele dia |
| `alertasDispensados` | alertas (`regra:dia:parada`) | dispensar não esconde outro alerta de outro nível |

### 4.8 Dados derivados (não gravados)

São recalculados a cada mudança e nunca vão para o JSON do plano:

- estatísticas do dia: horários, trechos, km a pé, esforço;
- alertas;
- indicadores do dia e da viagem;
- estimativa de custo dos ingressos (detalhes × grupo);
- lançamentos derivados das reservas (uid `reserva:<stopUid>`).

## 5. Persistência

| Chave | Onde | Conteúdo |
|---|---|---|
| `nyc2027-plan-v1` | `localStorage` | o plano, gravado a cada mudança (adaptador `src/sync/local.js`); sem espaço, o app apaga os caches de rotas, endereços e capas e as cópias mais antigas de Versões (a mais nova fica) e, se nem assim couber, mostra uma faixa com Exportar (`src/lib/espaco.js`) |
| `nyc2027-versoes-v1` | `localStorage` | cópias do plano feitas antes de importar, limpar, voltar à proposta ou restaurar (Versões anteriores), no máximo 10; a mais antiga sai |
| `nyc2027-editado-v1` | `localStorage` | data da última alteração local (avisa quando um arquivo importado é mais antigo); ao importar, recebe a data do arquivo, e o Desfazer da importação devolve a anterior |
| `nyc2027-importado-v1` | `localStorage` | última importação: `{ em, arquivo }` (quando importou e o `exported` do arquivo, ou `null`); mostrada na importação e em Versões; o Desfazer da importação devolve a anterior |
| `nyc2027-andamento-v1` | `localStorage` | andamento do modo Agora, por uid de parada: `{ inicio?, fim?, pulada?, ajuste? }` (chegada e saída reais, parada pulada, duração ajustada em minutos sobre a do plano). Só no aparelho: nunca vai no plano, no arquivo exportado, no contexto para IA nem em Versões |
| `nyc2027-andamento-sim-v1` | `localStorage` | o mesmo andamento no modo de simulação (`?hoje=`) |
| `nyc2027-progress-v1` | `localStorage` | formato antigo, só os "Feito" (`{ uid: 'HH:MM' }`): lido uma vez para criar o andamento e mantido em dia para um app antigo em cache |
| `nyc2027-progress-sim-v1` | `localStorage` | o mesmo, no modo de simulação |
| `nyc2027-prefs-v1` | `localStorage` | preferências do mapa |
| `nyc2027-aviso-importar-v1` | `localStorage` | aviso de importação já dispensado |
| `nyc2027-geo-v1` | `localStorage` | cache das buscas de endereço (Nominatim) |
| `nyc2027-rotas-v1` | `localStorage` | cache das rotas a pé (OSRM) |
| `nyc2027-covers-cache-v1` | `localStorage` | cache das fotos dos locais |
| `nyc2027-recarga-v1` | `sessionStorage` | marca da recarga automática quando uma janela não carrega depois de uma atualização do app |

- **Compartilhar com a família:** "Exportar" baixa `nyc2027-plano-AAAA-MM-DD.json`, o plano com `exported` (a data desta exportação, por cima de qualquer valor antigo) e sem as referências mantidas para o Desfazer. No celular, a folha de compartilhamento permite salvar no OneDrive. "Importar" lê o arquivo (seção 6).
- **Sincronização:** o contrato de um adaptador remoto (`load`, `save`, `pull`, `subscribe`) está em `src/sync/index.js`. Hoje só existe o adaptador local.
- **Caches do app instalado (service worker):**
  - todos os arquivos do app, que valem até a próxima versão;
  - mapas já vistos, no cache `osm-tiles`, com até 3000 imagens por 30 dias;
  - fotos, no cache `wikimedia-img`, com até 500;
  - respostas da Wikipédia e do Commons, no cache `wiki-api`, com até 300.
  
  Nenhum desses caches guarda o plano.

## 6. Validação e normalização

Todo plano que vem de fora da memória passa por migração (seção 7) e normalização (`normalizarPlano`, `src/lib/plano.js`):
- o arquivo importado, por `lerPlano`;
- uma cópia de Versões ou do Desfazer, a sincronização e o próprio `localStorage` ao abrir, por `prepararPlano`.

Ao aplicar o plano, ele inteiro segue o arquivo ou a cópia, inclusive campos que esta versão do app não conhece. A exceção é a "Proposta inicial", que troca só os dias e as capas.

**O normalizador garante:**

- uids únicos e em texto; um uid repetido ou inválido é refeito;
- ids do catálogo existentes;
- posições dentro da área do destino;
- referências válidas (4.7);
- tipos básicos corretos: duração em número maior ou igual a 0, modo conhecido, textos em texto, início do dia em HH:MM;
- limites de tamanho e de quantidade;
- horário fixo igual ao da reserva ativa.

**Idempotência:** normalizar um plano já normalizado não muda nada. Exportar e reimportar preserva tudo.

**Importação** (`lerPlano`, `src/lib/validacao.js`):

- **Erros compreensíveis**, e nada é importado:
  - "O arquivo não é um JSON válido (pode ter sido cortado ou editado à mão).";
  - "Este JSON não é um plano do app: falta a lista de dias (days).";
  - versão mais nova (seção 7), ou "Não há como converter este plano da versão N para a N+1.";
  - "Não foi possível ler este plano (formato inesperado)." para qualquer falha inesperada.
- **Avisos antes de importar** ("Ao importar:"): quase tudo o que o normalizador ignora ou corrige é contado e listado. Isso inclui:
  - dias e paradas inválidos;
  - locais desconhecidos, com os ids;
  - atividades de tipo desconhecido;
  - campos inválidos ou do tipo errado;
  - campos ignorados dentro de reservas, atividades, eventos, lançamentos, pessoas e avaliações;
  - blocos no formato errado;
  - posições fora da área;
  - identificadores refeitos;
  - capas, avaliações, pessoas, eventos e lançamentos inválidos;
  - câmbio e limites inválidos;
  - no "Só o roteiro", lançamentos de custo que perdem a ligação com a parada ou o dia que sai do roteiro (aviso próprio; as ligações que já estavam penduradas para o Desfazer não contam). A "Proposta inicial" avisa o mesmo antes de trocar os dias.
- **Exceções, que acontecem sem aviso:**
  - textos longos são cortados no limite: nota da curadoria (500), observações (200), descrição do lançamento (80), descrição do evento (300);
  - moeda inválida vira `USD`;
  - `reserva.local` inexistente vira o local da parada;
  - uma parada com `id` válido e `atividade` perde a `atividade`; um `id` desconhecido com `atividade` válida vira atividade;
  - uids repetidos ou inválidos em eventos, lançamentos e pessoas são refeitos;
  - chaves desconhecidas dentro de `grupo` são descartadas, e `alertasDispensados` é filtrado;
  - **ao abrir o app, ao exportar e ao importar "Tudo"**, saem sem aviso as referências que o próprio app mantém para o Desfazer: `evento` de uma atividade cujo evento foi removido, `parada`/`dia` de um lançamento cuja parada ou dia foi removido e `participantes` que saíram do grupo;
  - **ao abrir o app**, o plano guardado é normalizado sem a lista de avisos. Se algo foi ignorado (ex.: um local que saiu do catálogo, uma data `2027-02-30` de um JSON editado à mão), o plano como estava é guardado em Versões antes de ser sobrescrito, e o app avisa com um atalho para Versões. A limpeza de `alertasDispensados` não conta.
- **Comparação Atual × Arquivo**, com cópia automática em Versões e Desfazer.

**Validação formal:** o JSON Schema descreve o plano normalizado. Os testes validam com ele:

- o exemplo;
- a proposta;
- o roteiro de referência;
- entradas inválidas depois de normalizadas.

O app não carrega o validador de esquema: o normalizador faz esse papel em tempo de execução.

## 7. Versão e migração

- `VERSAO_PLANO = 1` (`src/lib/versao.js`). As migrações ficam em `MIGRACOES`, de N para N+1, e são aplicadas em sequência na leitura.
- Arquivo sem `version` (os mais antigos) é lido como v1. Com `version` inválida, também é lido como v1, com aviso.
- **Versão mais nova que a do app:**
  - na importação, o plano é recusado com "Este plano é de uma versão mais nova do app (vN). Atualize a página (ou o app) e importe de novo.";
  - ao abrir o app com um plano assim no aparelho, ele não é aberto nem sobrescrito: aparece o aviso com "Atualizar", e nada é salvo até a página ser atualizada.
- **Quando precisa de versão nova:**
  - campos opcionais novos **no topo do plano, nos dias ou nas paradas** podem ficar na v1. Versões antigas do app preservam campos extras nesses níveis ao normalizar, ao importar ("Tudo"), em Versões, no Desfazer e no "Só o roteiro", que completa com o plano atual;
  - um **campo novo dentro de uma entrada** (reserva, atividade, evento, lançamento, pessoa, avaliação) exige versão nova com migração, porque versões antigas do app descartam essas chaves, com aviso;
  - mudar o significado ou o formato de um campo também exige versão nova;
  - **invariante:** toda versão futura mantém `version` como inteiro no topo do plano. O app reconhece uma versão mais nova pelo `version`, antes de olhar o formato, mesmo que `days` tenha mudado.

## 8. Contexto para IA

Fica na janela Importar, bloco "Planejar com uma IA" (`src/lib/contextoIA.js`). Nada é enviado pelo app: o arquivo é baixado no aparelho, e a família escolhe a IA.

**Contexto** (`nyc2027-contexto-ia`, versão 1, compacto) traz:

| Campo | Conteúdo |
|---|---|
| `instrucoes` | texto em pt-BR para a IA |
| `privacidade` | o que foi incluído ou omitido |
| `regioes`, `catalogo` | todos os locais, com marcas por nome |
| `plano` | o plano, com as omissões abaixo |
| `resumoDosDias` | horários, caminhada, esforço e alertas |
| `custos` | só os totais |
| `respostaEsperada` | o formato da resposta |
| `esquemaPlano` | o esquema do plano, embutido |

**Privacidade:**

- O perfil do grupo só entra se marcado. Sem ele, os alertas são refeitos sem o perfil, para não levar idade nem altura de ninguém, e as reservas vão sem `participantes`.
- Notas e observações são opcionais.
- Links de reserva, capas, `exported`, `alertasDispensados` e os lançamentos individuais nunca entram.
- Os endereços das atividades entram, para a IA saber onde ficam.

**Resposta** (`nyc2027-plano-ia`): `{ formato, versao, explicacao, plano: { version, days } }`.

- O app aceita a resposta pura, dentro de um bloco de código Markdown (```` ``` ```` ou `~~~`, com qualquer etiqueta), com texto em volta ou com BOM.
- A explicação é mostrada como texto puro, até 2000 caracteres.

**"Só o roteiro"** (padrão para respostas de IA):

- os dias vêm da resposta e o resto vem do plano atual;
- dias e paradas que já existem (mesmo uid; parada no mesmo local) recuperam do plano atual todo campo que a resposta não traz:
  - sem aviso, o que o contexto retirou: notas; link, observação e participantes da reserva;
  - com aviso ("Campos que o arquivo não trazia foram mantidos do plano atual"), o resto: reserva, evento, plano B e suas durações, prioridade, horário fixo, duração, data, tema, início, volta, folga e campos extras;
- um dia devolvido sem `stops` fica sem paradas.

**Contratos:** as instruções e `resposta-ia.schema.json` são o contrato para quem gera a resposta. O leitor do app é mais tolerante: aceita também o contexto devolvido, um envelope sem `plano` (dias no topo) e dias incompletos.

Depois, a importação segue o fluxo da seção 6.

## 9. Limitações conhecidas

- **Um destino só (Nova York).** O rótulo do dia não guarda o ano, que é implícito (2027). Mais destinos é a issue #22.
- **Datas AAAA-MM-DD** com o formato certo, mas inexistentes (ex.: 2027-02-30), passam na validação.
- **Campos desconhecidos dentro de entradas** são descartados, com aviso (seção 7). No topo, nos dias e nas paradas, são preservados.
- **O plano não é criptografado:** a família não deve guardar cartão, documentos ou senhas. O app recusa o que parece número de cartão (teste de Luhn), CPF ou senha, mas a detecção não é perfeita.
- **O app só sabe o que está no roteiro.** As refeições, por exemplo, contam apenas se estiverem lá como atividade ou como local de comer.
- **Sem integração remota:** a sincronização entre aparelhos é pelo arquivo exportado.
