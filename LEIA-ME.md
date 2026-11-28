# Pacote de IA para o Fla Fôlô

## Instalar (Windows, PowerShell, na raiz do projeto `Crioulo-Forro-App`)
1. Copia **o conteúdo** desta pasta para a raiz do projeto (`AGENTS.md`, `CLAUDE.md`, `.agents/`, `.codex/`, `.claude/`, `docs/AUDITORIA.md`). Se já tiveres `AGENTS.md`/`docs/`, junta, não substituas.
2. Reinicia o Codex (as skills e agentes são lidos no arranque).
3. Confirma: pede ao Codex "lista as skills e os subagentes disponíveis".

Codex usa `AGENTS.md`, `.agents/skills/` e `.codex/agents/`. Claude Code usa `CLAUDE.md`, `.claude/skills/` e `.claude/agents/` (incluídos; geram-se a partir da mesma definição).

## Experimentar sem risco (só leitura, nada é alterado)
```
node .agents/skills/release-preflight/scripts/preflight.mjs
node .agents/skills/dictionary-data-qa/scripts/check_dictionary.mjs
node .agents/skills/repo-cleanup/scripts/find_dead_weight.mjs --list
```

## O que é uma skill e o que é um subagente
- **Skill** = receita escrita (SKILL.md + scripts) que o agente carrega quando o pedido corresponde à descrição. Serve para trabalho repetível: "faz sempre assim".
- **Subagente** = outro agente com instruções próprias, que trabalha em paralelo num contexto separado e devolve só o resumo. Serve para tarefas amplas e ruidosas (explorar, auditar). Gasta quota própria: no plano gratuito usa poucos de cada vez (`max_threads = 3`).

## Prompts para começar
- "Usa os subagentes `security_auditor` e `perf_reviewer` em paralelo para rever o projeto e devolve uma tabela única por prioridade."
- "Usa `code_mapper` para me dizer onde o áudio devia ser tocado nas lições e no vocabulário, e depois implementa com `expo-audio` só no `audioService.js`."
- "Usa a skill `translation-eval` e ajuda-me a montar a amostra de 150 frases para validação por falante nativo."
- "Corre a skill `repo-cleanup` e mostra-me a tabela do que apagar/arquivar. Não apagues nada ainda."
- "Usa `thesis_evidence_writer` para gerar o esqueleto do capítulo de Avaliação com marcadores de evidência."

## Testes de interface (Maestro)
1. Pede ao Codex para acrescentar `testID` aos elementos principais (um commit só para isso).
2. Instala o Maestro seguindo maestro.dev (precisa de Java e de um emulador Android ou telemóvel com depuração USB).
3. Usa: "Usa o subagente `e2e_tester` para escrever o fluxo de onboarding até à lição 1." Os modelos em `.agents/skills/maestro-e2e/references/flow-templates.md` são **não verificados**: valida-os no teu emulador.
4. Verificar ids sem correr nada: `node .agents/skills/maestro-e2e/scripts/check_testids.mjs`.

## Antes de tudo
Roda a chave OpenRouter (foi partilhada num ficheiro compactado). Ver `docs/AUDITORIA.md`, item 3.
