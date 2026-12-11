# Atividade com endereço e posição no mapa: design

Status: aguardando aprovação do dono (revisão de quem vai construir já feita). Issue #6. Depende das atividades próprias (#5, já na `main` local).

## Intenção

Hoje uma atividade acontece "onde você estiver" ou "no hotel". Quando o lugar já está escolhido, como um restaurante para o almoço ou um ponto de encontro, o dia precisa da posição real dele. Com ela, o app calcula km e minutos de verdade até lá e a partir dali, e mostra o lugar no mapa.

O dono vai tirar esses lugares quase sempre do **Google Maps**, muitas vezes com o endereço junto. O "Compartilhar" do Google Maps (no celular e no PC) gera um link curto, `maps.app.goo.gl/…`, sem coordenadas, e um site estático não consegue abrir esse link para descobrir o lugar. Por isso o caminho principal é o **endereço**, localizado por uma consulta ao OpenStreetMap (Nominatim), a mesma base do mapa e das rotas a pé.

Testado: a consulta aceita pedidos direto do navegador (CORS), e um endereço real de Manhattan voltou a cerca de 30 m do lugar certo.

## Objetivos

1. **Terceira opção de "onde"** no painel da atividade, **"Num endereço"** (`onde: 'local'`), além de "Onde você estiver" e "No hotel".
   - A posição fica guardada na atividade com um endereço opcional, só texto.
2. **Definir a posição**, pelo campo **"Endereço ou link"** do painel (aparece com "Num endereço"):
   - **Colar coordenadas**, como `40.7484, -73.9857`, que é o formato do Google Maps ao tocar e segurar no mapa. A posição é gravada direto.
   - **Colar o link longo do Google Maps**, da barra de endereço do PC. A ordem de leitura é:
     1. `!3d<lat>!4d<lng>`, a posição do lugar;
     2. depois `?q=`, `query=` ou `ll=` com coordenadas;
     3. por último `@<lat>,<lng>`, que é o centro da tela e não o lugar.

     A posição é gravada direto.
   - **Colar só um endereço, ou o texto inteiro que o Google Maps compartilha** (nome, endereço e link curto):
     - O texto, sem os links, vira o endereço.
     - Ao tocar **Localizar**, o app consulta o texto inteiro e lista até 5 resultados dentro da área do destino do dia, cada um com o endereço completo.
     - Se nada for encontrado e o texto tiver mais de uma linha, o app faz uma **segunda e última** consulta sem a primeira linha. No texto compartilhado pelo Google Maps, essa linha é o nome do lugar, que o OpenStreetMap nem sempre conhece. A segunda consulta vai pelo menos 1 s depois da primeira.
     - Num teste, nome mais endereço de um lugar desconhecido do OpenStreetMap não achou nada, e só o endereço achou.
     - Escolher um grava a posição. Sem resultado, aparece "Nenhum lugar encontrado em Nova York" (o destino do dia) e nada é gravado.
   - **Marcar no mapa:** o botão **Marcar no mapa** põe o mapa em modo de escolha, com a faixa "Toque no mapa onde fica · Cancelar". O ponto tocado é gravado.
   - **Link curto sozinho** (`maps.app.goo.gl`, `goo.gl/maps`): aparece o aviso "Este link curto não traz a posição. Cole o endereço ou marque no mapa".
3. **Área do destino do dia** (pedido do dono: o contexto é o dia):
   - A área válida vem do **destino do dia**, e não de um valor fixo no código. Ela vale para validar o ponto (colado, marcado ou da busca), para limitar a busca de endereço e para o aviso.
   - Por enquanto existe um único destino, **Nova York**, e todo dia é desse destino. A área de Nova York vai de 40,45 a 41,0 de latitude e de −74,30 a −73,65 de longitude. Cobre os cinco distritos, Jersey City e Hoboken, e os aeroportos JFK, LaGuardia e Newark.
   - O destino de cada dia (Nova York, Orlando…), com a área e o hotel de cada um, é da preparação para múltiplos destinos (#22). Lá, Orlando entra como mais um destino, sem mexer de novo nas atividades. Aqui não se cria Orlando, porque sem o hotel de lá os trechos seriam calculados a partir do hotel de Nova York.
   - Coordenadas fora da área do destino do dia são recusadas com o aviso "Fora da área de Nova York (destino deste dia)". **O app nunca grava posição fora da área do dia e nunca inventa uma.**
   - Ao mover uma atividade com posição para outro dia, a posição continua valendo se estiver na área do destino do novo dia. Hoje é sempre a mesma.
4. **Cálculo do dia:** com posição, a atividade entra no trajeto como um local.
   - O trecho vai da posição anterior até ela, com km e minutos reais.
   - O modo do trecho pode ser escolhido como num local ("Chegar": automático, a pé, metrô/ônibus, táxi, barco).
   - A próxima parada sai dela. A volta ao hotel sai dela, se for a última.
   - Continua sem pontos de esforço próprios, e a duração dela não conta como tempo ativo. O trecho a pé até ela conta nos km a pé.
5. **Mapa (tela e impressão):**
   - A atividade com posição tem **pino próprio, com o ícone do tipo e sem número**, na cor do dia. Os números continuam só dos locais.
   - O tooltip traz o título e o horário. Tocar no pino abre o painel da atividade.
   - As linhas passam por ela, inclusive o trajeto a pé pelas ruas.
6. **Como chegar:**
   - No modo Agora, com a próxima parada sendo uma atividade com posição, "Como chegar" leva até a posição dela.
   - O painel da atividade com posição ganha os links **Como chegar** e **Ver no Google Maps**.
7. **Impressão:** a linha da atividade mostra o endereço, quando houver.
8. **Persistência:**
   - Os dados ficam em `atividade: { tipo, titulo, onde, pos?: { lat, lng }, endereco? }`.
   - `onde: 'local'` só vale com `pos` válida, ou seja, números dentro da área do destino do dia. Sem isso, a normalização usa o "onde" padrão do tipo.
   - `pos` e `endereco` ficam guardados mesmo quando a pessoa muda o "onde", para ela poder voltar atrás sem perder o que escolheu.
   - `endereco` é texto aparado, com até 200 caracteres.
   - Uma versão anterior do app (só com "aqui" e "hotel") lê `onde: 'local'` como o padrão do tipo, sem quebrar.

## Não objetivos

- Busca enquanto digita (autocompletar): as regras do Nominatim proíbem.
- Abrir links curtos do Google Maps.
- Mostrar o endereço de um ponto marcado no mapa (geocodificação reversa).
- Posição para os locais do catálogo, ou editar o catálogo.
- Destino por dia, Orlando e hotel por destino: ficam para a preparação de múltiplos destinos (#22). Aqui só se lê a área a partir do dia, com um único destino.

## Anti-objetivos

- Gravar uma posição que a pessoa não escolheu. Um resultado da busca é sempre escolhido da lista, e um ponto marcado é onde ela tocou.
- Gravar posição fora da área do destino do dia, ou "aproximada" sem que a pessoa veja qual é. A lista mostra o endereço completo de cada resultado.
- Mandar qualquer dado para fora sem a pessoa pedir. A única consulta externa acontece ao tocar **Localizar**.
- Título ou endereço digitado pela pessoa ser interpretado como HTML, por exemplo nos tooltips do Leaflet, que aceitam HTML.

## Restrições

- **Estrutura:** o app continua estático no GitHub Pages, com JSON `version: 1`. Os campos novos são opcionais.
- **Regras do Nominatim:**
  - no máximo duas consultas por toque em Localizar (a segunda só quando a primeira não achou nada), nunca mais de uma por segundo;
  - nada de consulta automática;
  - crédito "© OpenStreetMap" junto dos resultados;
  - resultados guardados no aparelho, para não repetir a mesma consulta;
  - parâmetros `format=jsonv2`, `limit=5`, `countrycodes=us`, e a área do destino do dia como `viewbox`, com `bounded=1`.
- **Sem internet:** Localizar fica desativado, com o aviso "Sem internet: cole coordenadas ou marque no mapa". Colar coordenadas e marcar no mapa continuam funcionando.
- **Limites do projeto:**
  - O JS inicial fica em no máximo 200 KB gzip, e não se importa o conjunto inteiro de ícones (`icons` do lucide-vue-next).
  - No celular, os alvos de toque têm pelo menos 44 px e os campos pelo menos 16 px.
- **Testes:**
  - Nunca acessam o Nominatim real: a rede é interceptada, como já é feito com o OSM e o OSRM.
  - Usam a proposta de referência congelada.
- **Repositório público:** nenhum dado da família. Os exemplos de endereço são lugares públicos genéricos.

## Abordagens consideradas

1. **Só sem serviço externo:** colar coordenadas ou link longo, ou marcar no mapa; o endereço é só texto.
   - A favor: não depende de nada de fora.
   - Contra: o que o celular compartilha não serve sozinho, então no celular seria sempre marcar no mapa.
2. **A anterior mais "Localizar" pelo endereço, via Nominatim (escolhida pelo dono).** Casa com o jeito de pegar o lugar (Google Maps com endereço), funciona com o texto que o celular compartilha e mantém "marcar no mapa" como plano B.
3. **Cadastrar o lugar como local do catálogo:** descartada. Mistura o plano da família com o catálogo e foi rejeitada no design das atividades.

## Decisões tomadas

- **Abordagem 2** (dono).
- **Minhas, a partir da conversa** (o dono pode mudar qualquer uma):
  - A área vem do destino do dia (pedido do dono). Há um único destino agora, e Orlando fica para a #22. Os limites da área de Nova York incluem Newark e Jersey City.
  - Ordem de leitura do link (`!3d!4d` antes de `@`).
  - A busca lista até 5 resultados e é a pessoa quem escolhe; nenhum é gravado sozinho.
  - O título da atividade não muda sozinho com o nome do lugar.
  - O modo do trecho até a atividade com posição pode ser escolhido como num local.
  - `pos` e `endereco` ficam guardados ao trocar o "onde".
  - Pino com o ícone do tipo, sem número.
  - Segunda consulta só com o endereço quando a primeira, com o nome, não achar nada.
  - `pos` e `endereco` ficam dentro de `atividade`. Uma versão do app com as atividades mas sem esta funcionalidade os apagaria ao abrir o plano. Essa versão nunca foi publicada, e as duas funcionalidades serão publicadas juntas. A versão publicada hoje já descarta as atividades inteiras, risco que o design das atividades aceitou. Se um dia a decisão for publicar as atividades sem esta funcionalidade, rever este ponto.

## Fica a critério de quem implementa

- Onde fica a lógica nova. A sugestão é dois módulos puros:
  - um para ler texto, coordenadas e link e validar a área;
  - um para a consulta, com fila e cache, no estilo de `src/lib/rotas.js`.
- As expressões exatas da leitura do link e das coordenadas, inclusive o sinal da longitude, vírgula ou espaço, e `N/W`.
- O fluxo de "Marcar no mapa" no celular (a folha recolhe e o mapa fica livre) e no PC (cursor de mira).
- Como o ícone do tipo entra no pino do Leaflet. Por exemplo, montar o componente num elemento e passar esse elemento ao `divIcon`, sem importar todos os ícones.
- O visual da lista de resultados e dos avisos, dentro do estilo atual.
