# Cópias de segurança e comparação antes de importar — design (curto)

Status: aprovado pelo dono em 10/12/2026 (opção B, com "Desfazer" imediato).

## Intenção

A curadoria (avaliações e notas) agora viaja no mesmo JSON que os dias, e importar substitui o plano inteiro. Por isso, importar um arquivo antigo do OneDrive apaga sem aviso um trabalho que levou horas. O mesmo vale para "Proposta inicial" e "Limpar", que só pedem um "tem certeza?". O objetivo é que nenhuma troca grande do plano aconteça sem uma cópia para voltar, e que a importação mostre antes o que vai mudar. Isso vem da SPEC de evolução: backup antes de importar, restaurar e comparar.

## Objetivos

- Fazer uma cópia automática do plano antes de cada uma destas ações: **Importar**, **Proposta inicial**, **Limpar** e **Restaurar**.
- Guardar as **últimas 10** cópias, só neste aparelho, no localStorage. Elas não entram no JSON exportado.
- Mostrar um **Desfazer** imediato no aviso de baixo após cada uma dessas ações, no mesmo formato da lixeira das paradas.
- Na **importação**, depois de escolher ou colar o arquivo, mostrar a comparação Atual × Arquivo:
  - quantidades de dias, paradas, avaliações, notas e capas escolhidas;
  - um ⚠ quando o arquivo tem menos paradas, avaliações ou notas que o plano atual;
  - um ⚠ "Arquivo mais antigo que a última alteração deste plano" quando o `exported` do arquivo é anterior à última alteração registrada.
- Uma tela **Versões anteriores**, com botão no cabeçalho do PC e item no menu do celular:
  - cada cópia mostra data e hora, motivo ("antes de importar", …) e um resumo (dias, paradas, avaliações);
  - "Restaurar" pede confirmação e cria uma cópia do plano atual antes.
- **Sem espaço no navegador:** descartar a cópia mais antiga e tentar de novo. Se ainda falhar, perguntar antes de continuar. O plano nunca é trocado sem cópia sem que a pessoa saiba.

## Não objetivos

- Versões no OneDrive, sincronização ou backend.
- Mesclar arquivos na importação. Importar continua substituindo tudo.
- Copiar antes de edições pequenas (mover, tirar ou editar parada; excluir dia). A lixeira e o confirm atuais cobrem esses casos.
- Mudar o formato do JSON exportado. Ele continua `version: 1`, e o campo `exported` já existe.

## Restrições

- App estático, sem backend; tudo no localStorage.
- Chaves novas:
  - `nyc2027-versoes-v1`: lista de cópias, a mais nova primeiro;
  - `nyc2027-editado-v1`: data e hora ISO da última alteração local do plano.
- As marcações de "Feito" usam os uids das paradas. A cópia preserva os uids, então restaurar mantém os "Feito".
- JS inicial de no máximo 200 KB gzip. Alvos de toque no celular de pelo menos 44 px. Repositório público: nenhum dado da família em testes ou docs.

## Abordagens consideradas

1. **Cópias no localStorage (escolhida).** Usa o mesmo mecanismo do plano. Um plano tem de 3 a 20 KB, então 10 cópias ficam em no máximo cerca de 200 KB.
2. **IndexedDB.** É desnecessário para esse volume e traz API assíncrona e mais código.
3. **Baixar uma cópia como arquivo antes de importar.** Enche a pasta de downloads e não deixa restaurar com um toque.

## Decisões

- **"Última alteração":** registrada a cada mudança do plano depois da abertura; a gravação inicial da abertura não conta.
  - Ao importar, passa a ser o `exported` do arquivo, ou a hora atual se o arquivo não tiver esse campo. Assim, reimportar o mesmo arquivo não dispara o aviso.
  - Sem registro (planos anteriores a esta versão), o aviso de "mais antigo" não aparece.
- **"Notas" na comparação:** conta toda nota não vazia, seja do dia, da parada ou da avaliação.
- **Desfazer:** restaura a cópia feita logo antes, sem criar outra.
- **Restaurar uma versão:** normaliza o plano como uma importação. Uma cópia antiga sem curadoria volta sem curadoria.
- **JSON inválido na importação:** não cria cópia nem altera nada; a mensagem de erro continua a de hoje.

## Fica a critério de quem implementa

- O layout da tabela de comparação e da lista de versões, dentro do estilo dos modais atuais (`.modal .box`).
- O ícone do botão: lucide `History`.
