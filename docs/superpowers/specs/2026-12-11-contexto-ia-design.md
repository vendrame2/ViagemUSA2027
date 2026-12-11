# Contexto para IA e importação de planejamento feito por IA: design curto

Status: decisões minhas, que o dono pode mudar (ele pediu para seguir). Issue #17. Depende do versionamento (#16).

## Intenção

Permitir que a família use uma IA externa, à escolha dela, para analisar e reorganizar o roteiro.

O app gera um JSON autocontido e devolve a resposta pelo **mesmo fluxo seguro da importação**: validação, cópia, comparação e Desfazer.

Nada é enviado automaticamente. Não há integração com APIs de IA.

## Decisões

- **Onde fica:** na janela **Importar**, que já carrega sob demanda. Um bloco "Planejar com uma IA" explica os três passos:
  1. baixar o contexto;
  2. enviar para a IA escolhida;
  3. colar ou abrir a resposta aqui.

  Assim não entra mais um botão no topo.
- **Contexto** (`nyc2027-contexto-ia`, versão 1, JSON compacto, sem indentação). Campos:
  - `instrucoes`: texto em pt-BR para a IA. Diz o que pode mudar, o que não pode e o formato da resposta;
  - `privacidade`: o que foi incluído ou omitido;
  - `regioes` e `catalogo`: os 186 locais, com id, nome, região, prioridade, esforço, marcas com nome, descrição e coordenadas;
  - `plano`: o plano normalizado;
  - `resumoDosDias`: saída, fim, km a pé, esforço e alertas do dia;
  - `custos`: totais por categoria;
  - `respostaEsperada`;
  - `esquemaPlano`: o JSON Schema embutido.
- **Privacidade:**
  - O **perfil do grupo** só entra se a opção estiver marcada. Ela começa como "Incluir no contexto para IA" do grupo (#10).
  - **Notas e observações** podem ser excluídas: notas dos dias e das paradas, notas da curadoria e observações de reservas e lançamentos.
  - **Links de reserva** e **capas** nunca entram.
- **Resposta esperada:**

  ```json
  { "formato": "nyc2027-plano-ia", "versao": 1, "explicacao": "…", "plano": { "version": 1, "days": [ … ] } }
  ```

  Só os dias contam.
- **Leitura:** a importação aceita:
  - o envelope `nyc2027-plano-ia`, com a `explicacao` da IA mostrada como texto puro (até 2000 caracteres);
  - o próprio contexto devolvido;
  - um plano comum;
  - a resposta dentro de um bloco de código Markdown (```json … ```).
- **"Só o roteiro":** é uma escolha na importação, que já vem marcada quando o arquivo é de IA. O plano é montado com os dias do arquivo mais o resto do plano atual: grupo, avaliações, capas, limites, câmbio, eventos, lançamentos e alertas dispensados. Depois é normalizado, com os avisos do que foi ignorado. A comparação mostra esse resultado.
- **Exportação comum:** não muda e continua compacta para o OneDrive.

## Não objetivos

- Chamar uma IA pelo app.
- Mesclar parcialmente dias, por exemplo só o dia 3.

## Restrições

- Nada é enviado.
- Texto vindo da IA sem `v-html`.
- Dados de teste fictícios.
- JS inicial com no máximo 200 KB: tudo fica no chunk da janela Importar.
