# Curadoria pessoal dos locais — design (curto)

Status: aprovado pelo dono em 10/12/2026.

## Intenção

Uma pessoa monta o roteiro. A curadoria é o **guia dela** para percorrer os 186 locais do catálogo, separar o que achou interessante e depois montar os dias a partir dessa separação. Os demais só recebem o plano pronto (JSON via OneDrive). A curadoria vem da SPEC de evolução, §7.

## Objetivos

- Classificar cada local como Não avaliado (padrão), Imperdível, Quero conhecer, Talvez, Alternativa ou Descartado.
- Escrever uma nota livre por local.
- Filtrar a lista por classificação e ver quantos locais há em cada uma, mais o progresso ("Avaliados N de 186").
- Achar rápido os locais desejados que ainda estão fora do roteiro: o atalho "Quero e fora do roteiro (N)" cobre Imperdível e Quero conhecer.
- Percorrer os não avaliados em sequência a partir da ficha, com "Próximo não avaliado →".
- Salvar no navegador, incluir no JSON exportado e restaurar na importação.

## Não objetivos (desta etapa)

- Classificação por pessoa ou consenso. É uma curadoria só, da família, decidida pelo dono.
- Mesclar curadorias na importação. Importar continua substituindo o plano inteiro, curadoria inclusive.
- Estado "Cancelado" e favorito separado. Descartado e Imperdível cobrem esses casos.
- Sincronização remota.

## Anti-objetivos

- Mudar o catálogo (`src/data/locais.json`) ou a prioridade original dele (Alta, Média, …). A curadoria é uma camada à parte.
- Esconder Descartado da lista sem pedido explícito. Ele fica apagado para não se perder.
- Criar cores novas no mapa que se confundam com as cores dos dias.

## Restrições

- App estático no GitHub Pages, dados no localStorage, sem backend.
- O plano JSON continua `version: 1`. O campo novo é opcional. Um JSON antigo sem ele abre normalmente, e uma versão antiga do app, ao receber um JSON novo, ignora o campo.
- Orçamento de JS inicial de no máximo 200 KB gzip.
- Repositório público: nenhum detalhe da família em docs ou testes.

## Abordagens consideradas

1. **Curadoria dentro do plano (escolhida).** Usa o mesmo caminho das capas escolhidas: localStorage, exportar e importar. É um arquivo só para compartilhar.
2. **Chave e arquivo separados.** Seriam dois arquivos para levar ao OneDrive, e a importação do plano não traria a curadoria.
3. **Tela de triagem dedicada.** Dá mais trabalho, e o botão "Próximo não avaliado" na ficha entrega o mesmo fluxo.

## O que foi decidido

- **Dados:** `plan.curadoria = { "<id do catálogo>": { "c": "imperdivel" | "quero" | "talvez" | "alternativa" | "descartado", "nota"?: string } }`.
  - Local ausente conta como Não avaliado.
  - A normalização descarta IDs fora do catálogo e classes desconhecidas.
  - Uma nota sem classe é guardada, e o local continua Não avaliado.
- **Ficha:** bloco "Sua avaliação" com 5 botões de classe, uma nota e "Próximo não avaliado →".
  - Tocar no botão já marcado volta o local para Não avaliado.
  - "Próximo não avaliado" segue a ordem da lista com os filtros atuais.
- **Lista:** selo com a classe ao lado do nome; o item Descartado fica apagado.
- **Filtros:** chips das 6 classes com contagem, combináveis entre si; o atalho "Quero e fora do roteiro (N)"; e a linha "Avaliados N de 186".
- **Mapa:** a camada "outros locais" já respeita os filtros da lista. Pontos de Imperdível ficam maiores e com contorno; os de Descartado, quase transparentes.
- **Proposta inicial e Limpar:** mexem só nos dias e preservam a curadoria. Importar substitui tudo.

## Fica a critério de quem implementa

- Rótulos curtos e cores dos selos, dentro da paleta atual e sem usar as cores dos dias.
- Onde o atalho e os chips entram no painel de filtros, e o comportamento no celular (alvos de toque de pelo menos 44 px).
- O limite de tamanho da nota. Decisão minha: 500 caracteres.
