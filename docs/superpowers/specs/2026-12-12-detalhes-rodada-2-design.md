# Rodada 2 dos detalhes turísticos (#21) — desenho curto

**Intenção:** completar as lacunas que mais pesam (preço, reserva, horários e endereço; 117 a 141 locais sem cada um) com uma pesquisa feita pelo dono numa IA externa, em lotes, e deixar a mesclagem pronta para rodadas incrementais sem perder o que já existe.

**Decisões do dono (12/12/2026):** desenho aprovado; escopo da pesquisa: o essencial (preço, reserva, horários, endereço), prioridade alta primeiro.

**Abordagens:**
- **A. Rodada "complemento": só os campos pedidos, mesclados campo a campo** *(escolhida)*. Pedidos curtos, lote a lote; nada existente se perde.
- B. Rodada completa por local (regra atual: substitui o registro inteiro): a IA teria de repetir tudo o que já existe, com mais erro e pedidos longos.
- C. Editar o consolidado à mão: sem fonte nem validação.

**Desenho:**
- **Contrato:** campo de raiz opcional `modo`: `"completo"` (padrão, regra atual) ou `"complemento"`. No complemento, cada local traz `categoria` (cópia), `verificado_em` e só os campos pesquisados; a mesclagem troca esses campos e mantém os outros; `verificado_em` fica o mais novo. Documentado em `LOCAIS_DETALHES_SCHEMA.md` §11 e no schema.
- **Mesclagem (`scripts/detalhes/mesclar.mjs`):**
  - conflito de fonte compara a URL normalizada (sem barra final, sem `#…`, host em minúsculas);
  - erros do schema dizem o local e o campo ("NYC-01-03 › precos.valor.tipo: …");
  - resumo do que mudou: locais novos, campos acrescentados e substituídos por campo;
  - `gerado_em` na data local (não UTC);
  - no complemento, um campo com valor que volta sem valor é recusado com aviso (fica o existente).
- **Gerador do pedido (`scripts/detalhes/pedido.mjs`, `npm run detalhes:pedido -- [lote]`):**
  - campos: `precos`, `reserva`, `horarios`, `endereco` (o que faltar em cada local);
  - ordem: museus e observatórios sem preço, depois prioridade alta, depois o resto (por id); lotes de 20;
  - o texto traz: regras do complemento (só os campos pedidos, `categoria` copiada, `verificado_em`), "entrada livre = `gratuito`", "sem reserva = `nao_necessaria`", as fontes já consolidadas (chave e URL, para reaproveitar e não colidir), e a lista do lote (id, nome, categoria, região, campos que faltam);
  - grava em `dados/pedidos/` (fora do Git) e diz quantos lotes faltam.
- **Fluxo:** gerar o lote → o dono cola na IA → salva a resposta em `dados/rodadas/` → `npm run detalhes:validar` → `npm run detalhes:mesclar` → commit.
- **Testes:** unitários do pedido (ordem, campos, lotes, fontes listadas), da mesclagem em complemento (campo a campo, nada se perde, `verificado_em`), da URL normalizada, dos erros com campo, do resumo e da data local.
