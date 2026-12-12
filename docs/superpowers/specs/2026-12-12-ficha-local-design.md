# Ficha do local (#20) — desenho curto

**Intenção:** a ficha do local (ao tocar num local ou parada) dá o essencial para decidir e para combinar com a família: resumo de relance, informações para copiar, o que há perto, e fotos confiáveis com crédito — sem que uma foto quebrada atrapalhe.

**Decisões do dono (12/12/2026):** aprovado como proposto; "foto errada" fica no plano compartilhado (como a capa escolhida).

**Abordagens:** A. acrescentar à ficha atual (escolhida); B. ficha nova em abas (muda o que a família já conhece); C. só a galeria (não cobre copiar/perto/resumo).

**Desenho:**
- **Copiar** (`textoParaCopiar(local, registro, regiao)`, puro): nome; endereço (se conhecido); "Horário: <resumo>" (se conhecido); link do Google Maps; site oficial (só https). Botão "Copiar" ao lado de "Como chegar"/"Maps"; área de transferência com alternativa; aviso "Copiado".
- **Resumo** (`gradeResumo(registro, local)`, puro), no alto dos detalhes: Duração sugerida (mín.–máx.), Entrada (preço curto), Esforço (detalhes ou catálogo), Acessibilidade (cadeira de rodas: sim/parcial/não), Ambiente (interno/externo/misto), Reserva (não necessária/recomendada/obrigatória). Sem valor → "a verificar" (nunca como fato); "varia" marcado. Ícones Lucide.
- **Perto daqui:** os 5 locais do catálogo mais próximos (linha reta), sem o próprio e sem os "Descartado"; distância; tocar abre a ficha (reaproveita `pertoDaqui`).
- **Fotos:**
  - `buscarFotos` passa a trazer a licença (`LicenseShortName`) de cada foto; a galeria mostra "autor · licença".
  - Capa escolhida guarda `artist`/`licenca`; a capa mostra em letra pequena "foto: autor · licença" ou, sem isso, "foto: Wikimedia" com o link da página.
  - Capa que não carrega: escolhida → automática → a próxima foto que não falhou → ícone (sem rede: ícone). Nunca trava a ficha.
  - "Foto não é deste local" (na galeria): guarda a foto em `plan.fotosOcultas[localId]` (até 30 por local); some da galeria e da capa (que passa para a próxima). "Voltar à capa automática" tira a escolha manual.
  - `fotosOcultas` é campo opcional do plano (v1): normalizado (só ids do catálogo, só textos), no schema e no PLANO.md; não vai para o contexto da IA.
- **Testes:** unitários (copiar, grade, licença, normalização de `fotosOcultas`); e2e (copiar, grade, perto daqui, galeria com crédito, foto errada, voltar à automática, capa que falha cai na alternativa).
