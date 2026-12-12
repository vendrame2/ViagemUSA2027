# Pesquisa turística — rodada de enriquecimento do catálogo NYC 2027

Você é a equipe de pesquisa turística de um aplicativo de planejamento de viagem (Nova York, 16 a 21 de maio de 2027, viagem em família). Sua tarefa é pesquisar as atrações listadas no fim deste prompt e entregar **um arquivo JSON** no formato exato descrito aqui. O arquivo será validado automaticamente (JSON Schema + regras) e revisado por uma pessoa antes de entrar no app. **Respostas fora do formato são descartadas.** Em caso de dúvida, **omita** a informação; nunca suponha.

## 1. Contexto

- O app é um site estático, sem servidor, que funciona offline no celular.
- O catálogo base tem 186 atrações e é **somente leitura** para você. Leia aqui:
  https://raw.githubusercontent.com/vendrame2/ViagemUSA2027/main/src/data/locais.json
  Cada atração tem `id`, `name`, `region`, `flags`, `prio`, `effort`, `desc`, `lat` e `lng`.
- Os planos de viagem guardam **só o `id`** de cada atração. Um ID inexistente ou alterado é descartado.
- O repositório é **público**: não escreva dados pessoais no arquivo.
- **Perfil do grupo** (use só para a curadoria de `publico` e das recomendações; **não** copie para o arquivo):
  <PREENCHA AQUI: composição do grupo e observações de mobilidade, se quiser>

## 2. O que entregar

1. Um bloco ```json com o arquivo completo (sem comentários, sem vírgulas sobrando, aspas duplas).
2. Depois do bloco, um relatório de até 10 linhas: atrações com poucas fontes, conflitos entre fontes, o que verificar mais perto de maio de 2027 e as correções sugeridas ao catálogo.

**Não edite nem reescreva o `locais.json`.**

## 3. Estrutura exata do arquivo

Raiz:

| Campo | Regra |
|---|---|
| `schema` | sempre `"nyc2027-locais-detalhes"` |
| `versao` | sempre `1` |
| `gerado_em` | `"AAAA-MM-DD"` |
| `rodada` | `"AAAA-MM-DD-rN"` (ex.: `"2026-12-20-r1"`) |
| `fontes` | `{ "<chave>": { "titulo": "≤120", "url": "https://…", "consultado_em": "AAAA-MM-DD" } }` |
| `locais` | `{ "<ID do catálogo>": { …registro… } }` |
| `correcoes_sugeridas` | lista opcional (seção 4, item 7) |

### 3.1 Registro de cada atração

Obrigatórios: `verificado_em` (AAAA-MM-DD) e `categoria`. **Todo o resto é opcional**: campo ausente significa "não verificado".

**Campos editoriais** (sem envelope):

| Campo | Formato |
|---|---|
| `categoria` | `museu`, `parque`, `jardim`, `observatorio`, `monumento`, `igreja`, `arquitetura`, `experiencia_interativa`, `gastronomia`, `compras`, `teatro`, `esporte`, `transporte_panoramico`, `bairro`, `mercado`, `atracao_infantil`, `zoologico_aquario`, `curiosidade_turistica`, `logistica` (uma, a principal) |
| `descricao` | 40 a 600 caracteres, PT-BR, com suas palavras: o que é, o que se encontra, o que se faz e o diferencial |
| `destaques` | 1 a 4 itens de até 60 caracteres (experiências ou pontos principais). **Requisito central**, logo depois da descrição |
| `fontes_editoriais` | 1 a 4 chaves de fontes publicadas que embasam a descrição e os destaques (contam no limite de 4 fontes) |
| `curiosidades` | 1 a 2 itens `{ "texto": "≤160", "fonte": "<chave publicada>" }` (curiosidade **sempre com fonte**) |
| `dicas_foto` | 1 a 2 itens de até 100 caracteres |
| `recomendacoes` | 1 a 2 itens de até 140 caracteres, só o que nenhum outro campo cobre |

**Campos informativos** usam um envelope:
`{ "valor": …, "status": "…", "fonte": "<chave ou curadoria>", "obs": "≤200, opcional", "referencia": "AAAA-MM, quando exigido" }`

| Campo | `valor` |
|---|---|
| `endereco` | texto (5 a 150), como na fonte |
| `site_oficial` / `ingressos_url` | URL `https://` oficial (≤ 300) |
| `duracao_min` | `{ "minima"?, "recomendada", "maxima"? }` em minutos inteiros de 5 a 720, com mínima ≤ recomendada ≤ máxima |
| `horarios` | `{ "resumo" (≤140, sempre), "fechado"? (≤100), "melhor_periodo"? (≤100), "semana"? }`, **exige `referencia`**. `semana` (opcional): `{ "seg": ["10:00-17:30"], …, "dom": [] }`, com chaves `seg` `ter` `qua` `qui` `sex` `sab` `dom`, até 3 intervalos `HH:MM-HH:MM` por dia (início < fim; meia-noite = `24:00`). Lista vazia = fechado; dia omitido = não sabe |
| `reserva` | `{ "tipo": "nao_necessaria" / "recomendada" / "obrigatoria", "antecedencia"? (≤60) }` |
| `restricoes` | `{ "idade_minima"?, "altura_minima_cm"?, "texto"? (≤120) }`, com ao menos um |
| `precos` | `{ "tipo": "gratuito" / "fixo" / "a_partir_de" / "doacao_sugerida" / "dinamico", "moeda": "USD", "adulto"?, "crianca"?, "idoso"?, "faixa_crianca"? (≤40), "faixa_idoso"? (≤40), "gratis"? (≤60), "taxas"? (≤100), "obs_desconto"? (≤120) }`, **exige `referencia`** |
| `esforco` | `"caminhada"`, `"tempo_em_pe"` e `"intensidade_sensorial"`: `baixo` / `moderado` / `alto`; `"escadas"`: `nao` / `evitaveis` / `sim`; `"inclinacao"`: `plana` / `leve` / `ingreme` (todas opcionais) |
| `acessibilidade` | `"cadeira_rodas"`, `"elevador"`, `"rampas"`, `"banheiros"`, `"assentos"`, `"areas_descanso"`: cada um `sim` / `parcial` / `nao` (todas opcionais) |
| `publico` | `"crianca"`, `"adulto"`, `"idoso"`: cada um `otimo` / `ok` / `atencao`, com o motivo em `obs` |
| `clima` | `"ambiente"`: `interno` / `externo` / `misto`; `"chuva"` e `"calor"`: `bom` / `parcial` / `ruim`; `"sol"` (exposição): `baixa` / `media` / `alta`; `"area_coberta"`: `sim` / `parcial` / `nao` |
| `transporte` | `{ "metro"?: [ até 2 × { "estacao" (≤60), "linhas": ["B", "C"], "distancia_m"? (0–3000), "acessivel"? (sim / parcial / nao) } ], "alternativas"? (≤160) }` |

**Relação com outra atração** (só na atração que faz parte de outra):
`"relacao": { "parte_de": "<ID existente>", "tipo": "subatracao" ou "experiencia_interna", "ingresso": "incluido" / "separado" / "parcial" / "desconhecido", "fonte"?, "obs"? }`
- `incluido`, `separado` e `parcial` **exigem fonte publicada**. Sem confirmação, use `desconhecido`.
- `"relacionados": ["<ID>", …]` é opcional, com até 4 IDs ligados por tema (não por proximidade, que o app calcula sozinho).
- Pares já conhecidos (subatração → principal): `NYC-02-04` → `NYC-02-03`; `NYC-06-17` e `NYC-06-18` → `NYC-06-16`; `NYC-07-02` → `NYC-07-01`; `NYC-11-03` → `NYC-11-02`.
- **Nunca invente IDs.** Uma parte interna que não existe no catálogo vai em `destaques` da atração principal.

### 3.2 Status e o que não se sabe

| Status | Quando | `valor` | `fonte` |
|---|---|---|---|
| `confirmado` | A fonte afirma e vale para o período | sim | publicada |
| `estimado` | Dado atual ou anterior a confirmar, **ou** sua curadoria | sim | publicada ou `curadoria` |
| `variavel` | Muda por data ou evento sem valor de referência estável (ex.: reserva exigida só no pico). **Nunca em `precos`** | sim | publicada |
| `desconhecido` | Pesquisou e não achou (prefira **omitir** o campo) | não | não |
| `nao_se_aplica` | Não faz sentido (ex.: `ingressos_url` de um parque gratuito) | não | não |

- **Sem informação: omita o campo.** Dentro de objetos (acessibilidade, preços etc.), omita a chave. **Nunca use `null`.**
- **Preço 0 = grátis.** Preço omitido = desconhecido.
- **Não presuma desconto para idoso.** Sem preço de idoso publicado, omita `idoso`.
- **Falta de informação de acessibilidade não é "nao".** Use `nao` só se a fonte disser que não há.
- `"fonte": "curadoria"` marca uma avaliação sua (duração sugerida, esforço, público, clima) e exige `"status": "estimado"`.
- **Maio de 2027:** horário e preço publicados hoje são `estimado`, com `referencia` igual ao mês da fonte. Use `confirmado` só se a fonte valer para maio de 2027.
- **Em preços, tipo e status são independentes.** `tipo` é a estrutura: `gratuito`, `fixo`, `a_partir_de`, `doacao_sugerida` ou `dinamico` (varia por data e horário). `status` é a confirmação temporal: `confirmado` ou `estimado`. Exemplo: preço dinâmico de hoje = `"tipo": "dinamico"` + `"status": "estimado"`.
- **Entrada livre não é "desconhecido".** Loja, igreja ou praça sem ingresso: `precos` com `"tipo": "gratuito"`; sem reserva: `"reserva": { "valor": { "tipo": "nao_necessaria" }, … }`. Espaço público sem horário: `horarios` com `"status": "nao_se_aplica"`.

## 4. Critérios de pesquisa e de fontes

1. **Ordem de preferência:** site oficial da atração, depois órgãos oficiais (NYC Parks, MTA, NPS), depois fontes secundárias confiáveis (explique em `obs`).
2. **No máximo 4 fontes publicadas por atração**, somando campos, curiosidades, relação e `fontes_editoriais`. Todas ficam no dicionário `fontes` da raiz, e os campos apontam a chave (ex.: `"amnh-ingressos"`). Reaproveite a mesma chave entre atrações (ex.: `"mta-estacoes"`). Chaves: minúsculas, números e hífen.
3. **Proibido:** sites de reviews, estimativas de fila, revendedores de ingresso, links de afiliados e dados pessoais.
4. **Acessibilidade de estação:** use a lista oficial da MTA. Se só algumas plataformas ou entradas forem acessíveis, use `parcial` e explique. Não registre problemas temporários.
5. **Curadoria do público:** é uma avaliação turística, não médica. Nunca infira limitação só pela idade; avalie o local (subidas, tempo em pé, assentos, estímulo sensorial).
6. **Não copie textos longos das fontes;** resuma.
7. **Erro no catálogo** (nome, coordenada, local fechado, duplicado, relação): **não corrija.** Registre em `correcoes_sugeridas`:
   `{ "id": "<ID>", "tipo": "erro" / "desatualizado" / "fechado_definitivamente" / "duplicado" / "relacao", "campo": "name" / "desc" / "lat" / "lng" / "region" / "prio" / "effort" / "flags" / "outro", "atual"?, "sugerido"?, "fonte"?, "motivo": "5 a 200 caracteres" }`

## 5. Limites de tamanho (obrigatórios)

O app tem um orçamento de 200 KB compactados para o código inicial, com deploy bloqueado acima disso. Este arquivo fica fora desse orçamento, porque é baixado só quando a ficha abre, mas vai inteiro para o celular para uso offline. Por isso:

- **Cada atração: no máximo 3.000 bytes** (JSON sem espaços, em UTF-8). É um teto, não um alvo.
- **Média da rodada: no máximo 2.750 bytes; alvo de ~2.400.** O arquivo final, com 186 atrações e as fontes, precisa caber em 560 KB.
- **Uma atração com todos os campos no máximo pode passar do teto.** Preencha por prioridade: descrição, destaques, duração, preços, reserva, horários, clima, esforço, acessibilidade, público, site oficial, transporte, relação, endereço, ingressos, restrições, curiosidades, dicas de foto, recomendações.
- **Se puder rodar Python, meça:**
  `len(json.dumps(registro, ensure_ascii=False, separators=(',', ':')).encode('utf-8'))`

## 6. Exemplo válido

Atenção: os valores e as URLs `example.org` são **ilustrativos**. Copie só o formato, nunca os dados.

```json
{
 "schema": "nyc2027-locais-detalhes",
 "versao": 1,
 "gerado_em": "2026-12-15",
 "rodada": "2026-12-15-r0",
 "fontes": {
  "ex-topofrock": {
   "titulo": "[EXEMPLO] Site oficial do observatório",
   "url": "https://www.example.org/top-of-the-rock",
   "consultado_em": "2026-12-15"
  },
  "ex-amnh-ingressos": {
   "titulo": "[EXEMPLO] Página oficial de ingressos do museu",
   "url": "https://www.example.org/amnh/ingressos",
   "consultado_em": "2026-12-15"
  },
  "ex-littleisland": {
   "titulo": "[EXEMPLO] Site oficial do parque",
   "url": "https://www.example.org/little-island",
   "consultado_em": "2026-12-15"
  }
 },
 "locais": {
  "NYC-01-03": {
   "verificado_em": "2026-12-15",
   "categoria": "observatorio",
   "descricao": "[EXEMPLO] Observatório com terraços em três níveis e vista ampla do Central Park e do Empire State. Elevador rápido até o topo; parte da visita é ao ar livre.",
   "fontes_editoriais": [
    "ex-topofrock"
   ],
   "dicas_foto": [
    "Empire State ao fundo, do terraço sul"
   ],
   "site_oficial": {
    "valor": "https://www.example.org/top-of-the-rock",
    "status": "confirmado",
    "fonte": "ex-topofrock"
   },
   "duracao_min": {
    "valor": {
     "minima": 45,
     "recomendada": 75,
     "maxima": 120
    },
    "status": "estimado",
    "fonte": "curadoria"
   },
   "reserva": {
    "valor": {
     "tipo": "recomendada",
     "antecedencia": "1 a 2 semanas para o pôr do sol"
    },
    "status": "estimado",
    "fonte": "ex-topofrock",
    "referencia": "2026-12"
   },
   "precos": {
    "valor": {
     "tipo": "dinamico",
     "moeda": "USD",
     "adulto": 40,
     "crianca": 34,
     "faixa_crianca": "6–12 anos"
    },
    "status": "estimado",
    "fonte": "ex-topofrock",
    "referencia": "2026-12",
    "obs": "Tipo dinâmico (varia por horário); valor de referência. Sem preço próprio de idoso publicado."
   },
   "clima": {
    "valor": {
     "ambiente": "misto",
     "chuva": "parcial",
     "calor": "parcial",
     "sol": "alta",
     "area_coberta": "parcial"
    },
    "status": "estimado",
    "fonte": "curadoria"
   },
   "horarios": {
    "valor": {
     "resumo": "Diariamente 9h–24h (última subida 23h10)",
     "semana": {
      "seg": [
       "09:00-24:00"
      ],
      "ter": [
       "09:00-24:00"
      ],
      "qua": [
       "09:00-24:00"
      ],
      "qui": [
       "09:00-24:00"
      ],
      "sex": [
       "09:00-24:00"
      ],
      "sab": [
       "09:00-24:00"
      ],
      "dom": [
       "09:00-24:00"
      ]
     }
    },
    "status": "estimado",
    "fonte": "ex-topofrock",
    "referencia": "2026-12"
   }
  },
  "NYC-06-18": {
   "verificado_em": "2026-12-15",
   "categoria": "museu",
   "descricao": "[EXEMPLO] Ala do museu de história natural com arquitetura orgânica, insetário e borboletário. É visitada a partir do museu principal, sem deslocamento externo.",
   "destaques": [
    "Átrio central",
    "Borboletário"
   ],
   "duracao_min": {
    "valor": {
     "minima": 30,
     "recomendada": 60
    },
    "status": "estimado",
    "fonte": "curadoria"
   },
   "horarios": {
    "status": "desconhecido",
    "obs": "Segue o museu principal; horário próprio do borboletário não encontrado."
   },
   "precos": {
    "valor": {
     "tipo": "a_partir_de",
     "moeda": "USD",
     "adulto": 5
    },
    "status": "estimado",
    "fonte": "ex-amnh-ingressos",
    "referencia": "2026-12",
    "obs": "Algumas exibições internas cobram à parte."
   },
   "clima": {
    "valor": {
     "ambiente": "interno",
     "chuva": "bom",
     "calor": "bom"
    },
    "status": "estimado",
    "fonte": "curadoria"
   },
   "relacao": {
    "parte_de": "NYC-06-16",
    "tipo": "subatracao",
    "ingresso": "parcial",
    "fonte": "ex-amnh-ingressos",
    "obs": "Entrada geral inclui a ala; algumas exibições são pagas à parte."
   },
   "relacionados": [
    "NYC-06-17"
   ]
  },
  "NYC-03-06": {
   "verificado_em": "2026-12-15",
   "categoria": "parque",
   "descricao": "[EXEMPLO] Parque suspenso sobre pilares no rio Hudson, com jardins, mirantes e anfiteatro. Bom para um passeio curto ao ar livre com vista do rio.",
   "endereco": {
    "valor": "Pier 55, Hudson River Park, New York, NY",
    "status": "confirmado",
    "fonte": "ex-littleisland"
   },
   "precos": {
    "valor": {
     "tipo": "gratuito",
     "moeda": "USD",
     "adulto": 0,
     "crianca": 0,
     "idoso": 0
    },
    "status": "confirmado",
    "fonte": "ex-littleisland",
    "referencia": "2026-12",
    "obs": "Preço zero informado pela fonte (diferente de desconhecido)."
   },
   "ingressos_url": {
    "status": "nao_se_aplica"
   },
   "reserva": {
    "valor": {
     "tipo": "recomendada",
     "antecedencia": "só em horários de pico"
    },
    "status": "variavel",
    "fonte": "ex-littleisland",
    "referencia": "2026-12"
   },
   "esforco": {
    "valor": {
     "caminhada": "moderado",
     "inclinacao": "ingreme"
    },
    "status": "estimado",
    "fonte": "curadoria",
    "obs": "Caminhos inclinados até os mirantes; há trechos planos."
   },
   "acessibilidade": {
    "status": "desconhecido",
    "obs": "Fonte não detalha rampas e elevadores (não significa ausência)."
   },
   "publico": {
    "valor": {
     "crianca": "otimo",
     "adulto": "otimo",
     "idoso": "atencao"
    },
    "status": "estimado",
    "fonte": "curadoria",
    "obs": "Atenção pelas subidas; priorizar trechos planos."
   },
   "clima": {
    "valor": {
     "ambiente": "externo",
     "chuva": "ruim",
     "calor": "parcial",
     "sol": "alta",
     "area_coberta": "nao"
    },
    "status": "estimado",
    "fonte": "curadoria"
   },
   "recomendacoes": [
    "Entrar pelo lado mais plano e subir só a um mirante."
   ]
  }
 },
 "correcoes_sugeridas": [
  {
   "id": "NYC-06-15",
   "tipo": "relacao",
   "campo": "outro",
   "atual": null,
   "sugerido": "parte de NYC-06-01",
   "motivo": "[EXEMPLO] Atividade que acontece dentro de outra atração do catálogo."
  }
 ]
}
```

## 7. Checklist antes de responder

- [ ] JSON válido: aspas duplas, sem comentários, sem vírgulas sobrando, sem `null`.
- [ ] `schema` = `"nyc2027-locais-detalhes"` e `versao` = `1`.
- [ ] Só IDs da seção 8, escritos exatamente como no catálogo; nenhum ID inventado.
- [ ] Toda atração com `verificado_em` e `categoria`.
- [ ] Todo campo com `valor` tem `status` e `fonte`; toda `fonte` existe em `fontes` (ou é `curadoria` com `estimado`).
- [ ] `horarios` e `precos` com `referencia` (AAAA-MM).
- [ ] Preços de 2027 sem publicação específica como `estimado` (nunca `variavel`; dinâmico vai em `tipo`); desconto de idoso só se publicado; entrada livre como `gratuito`.
- [ ] Descrição e destaques preenchidos em todas as atrações (requisitos centrais).
- [ ] Intervalos de `semana` com início < fim.
- [ ] Nada desconhecido escrito como "nao"; o que não se sabe foi omitido.
- [ ] No máximo 4 fontes por atração; URLs `https://`; nenhum review, revendedor ou afiliado.
- [ ] Textos nos limites (descrição ≤ 600; destaques ≤ 60; curiosidades ≤ 160; dicas ≤ 100; recomendações ≤ 140; obs ≤ 200).
- [ ] Cada atração ≤ 3.000 bytes e média da rodada ≤ 2.750.
- [ ] Nenhum dado pessoal; relatório de até 10 linhas depois do bloco JSON.

## 8. Atrações desta rodada (até 20)

<COLE AQUI OS IDs, ex.: NYC-02-03, NYC-02-04, NYC-06-16, NYC-06-17, NYC-06-18, …>


## Rodada complementar (modo complemento)

Para completar só o que falta (rodada 2 em diante), não use este texto inteiro: gere o próximo pedido com

```
npm run detalhes:pedido
```

O comando grava `dados/pedidos/pedido-AAAA-MM-DD-rN.md` (fora do Git) com tudo o que a IA precisa: o id da rodada, as regras e os formatos de `precos`, `reserva`, `horarios` e `endereco`, as fontes que os locais já usam (prontas para copiar), o limite de fontes de cada local e a tabela dos até 20 locais com os campos que faltam (museus e observatórios sem preço primeiro, depois os de prioridade alta). Cole o texto numa IA com busca na web, salve o JSON da resposta como `dados/rodadas/AAAA-MM-DD-rN.json` e rode `npm run detalhes:validar -- <arquivo>` (que também confere se mescla) e `npm run detalhes:mesclar -- <arquivo>`. O próximo `npm run detalhes:pedido` já pula os locais pedidos.
