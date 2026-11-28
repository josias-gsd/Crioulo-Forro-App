# Auditoria do Fla Fôlô — 21/11/2026

**Âmbito e limites.** Analisei 181 ficheiros de texto (código, dados, regras, docs, scripts, relatórios). Não executei a app, não vi o ecrã, nem abri binários (imagens, PDFs, `node_modules`, índices Chroma, `dist/`, `.git`). Tudo o que está marcado como número vem de um comando reprodutível; o que é hipótese está dito.

## O que já está bom
- Arquitetura **offline-first** com fallback de conta local; progresso em AsyncStorage com sincronização.
- Dicionário estruturado (4.896 entradas, 6.010 sentidos, categorias, tags, relacionadas) e lições geradas a partir de uma única fonte.
- Chave OpenRouter fica no `server/`, não no app; `.env` está no `.gitignore`.
- Regras do chat por participantes; conteúdo público só de leitura.
- Cultura de testes: casos por categoria linguística, relatórios por data, mecanismo de "casos reportados pelo utilizador".
- i18n centralizado, documentação técnica existente, vocabulário paginado.

## Prioridade 0 — antes de dar o app a testadores
| # | Achado | Evidência | Ação |
|---|---|---|---|
| 1 | **O áudio não toca em lado nenhum.** `audioService.js` é um stub (todas as funções devolvem `false`). Lições, vocabulário e mensagens de voz do chat chamam-no. Numa app de língua falada é a falha mais visível. | `src/services/audioService.js`; chamadas em `LessonActiveScreen.js:170`, `VocabularyScreen.js:210`, `ChatScreen.js:768`; nem `expo-audio` nem `expo-av` estão no `package.json` | Implementar com `expo-audio` e testar com os 2 `.aac` locais; depois ligar Cloudinary. |
| 2 | **O tradutor aponta para `localhost`.** Num APK, o PC não existe; PT→Forro falha. Além disso `.env` está no `.gitignore`, logo o build EAS não vê as `EXPO_PUBLIC_*`. | `.env`: `EXPO_PUBLIC_TRANSLATE_URL=http://localhost:3001`; `eas.json` sem `env` | Publicar `server/` (serviço gratuito com HTTPS) e definir variáveis com `eas env:create`. |
| 3 | **Roda a chave OpenRouter.** O ZIP/RAR enviado continha `server/.env` com chave real (não a usei nem a imprimi). Qualquer partilha de pasta expõe-na. | `server/.env` (73 car., prefixo `sk-or`) | Gerar nova chave, revogar a antiga; confirmar `git log --all -- .env server/.env` vazio. |
| 4 | **Server sem proteção:** `cors()` aberto, sem autenticação nem limite de pedidos. Quem souber a URL gasta a tua quota. | `server/server.js` | Ver `.agents/skills/firebase-security-review/references/server-hardening.md`. |
| 5 | **Dados pessoais legíveis e ranking manipulável.** `users` é legível por qualquer sessão (incl. anónimas) e há pesquisa por email; `progress` aceita qualquer `xp` do dono. | `firestore.rules`; `userService.js` (`getUserByEmail`) | Separar `users`/`usersPrivate`, limitar XP; testar no emulador. |
| 6 | **Leituras Firestore a crescer com o nº de utilizadores.** Ranking e pesquisa fazem `getDocs(collection(users))` completo. | `leaderboardService.js`, `userService.js:157` | `orderBy('xp').limit(50)` sobre doc público. |

## Prioridade 1 — antes da defesa
| # | Achado | Evidência | Ação |
|---|---|---|---|
| 7 | **A avaliação não sustenta conclusões.** 1.200 casos, **todos `review`** (0 `verified`); gerados por template (ex.: `copula_descricao` = 70 inputs únicos em 100 casos); e testam `src/legacy/translationEngine.js`, que a app já não usa. O "98,3%" é do motor arquivado, não do tradutor atual. | `scripts/translationTest/cases/*.json`, `setup.js`, relatório de 11/06 | Skill `translation-eval`: conjunto-ouro validado por falantes + comparação de sistemas. |
| 8 | **A comparação ignora diacríticos.** `normalize.js` remove acentos; se ê/ô distinguem palavras, o acerto fica inflacionado. | `scripts/translationTest/normalize.js` | Reportar estrito e leniente (o novo `run_eval.mjs` já o faz). |
| 9 | **O tradutor em produção é zero-shot num modelo gratuito**, sem recuperação do dicionário (RAG removido) e sem timeout, retry nem cache no cliente. Há um dicionário de 4.896 entradas e um motor de regras parados. | `server/server.js`, `translationService.js` | Arquitetura híbrida (abaixo). |
| 10 | **Dados com lacunas.** Só 1 entrada tem áudio; 77 (1,6%) têm exemplos e há exemplos com campos vazios; 7 sentidos sem tradução; 58 palavras repetidas; categorias `expressão`/`expressao`; 444 tags (muitas com <3 usos); apóstrofos mistos. | `check_dictionary.mjs` | Skill `dictionary-data-qa`. |
| 11 | **Código fora de uso e documentação desatualizada.** 12 ficheiros órfãos em `src/` (legacy, ml, sinónimos); `chroma-db` (dois diretórios), `tools/platform-tools`, `dist`, PDFs duplicados em `server/pdfs` e `server/corpus`. A ficha diz Expo 54 (o projeto usa 58), cita scripts que não existem (`validate:radicals`, `test:translations`, `ml:train`) e diz "motor de regras removido". `server/corpus/*.pdf` não está no `.gitignore`. | `find_dead_weight.mjs`, `preflight.mjs` | Skill `repo-cleanup`; arquivar o motor de regras com tag git. |
| 12 | **Chat/comunidade sem garantias de moderação.** O bloqueio no chat parece apenas estado local; não há política de privacidade referida em `app.json`. | `ChatScreen.js:461` (a confirmar) | Denúncia + bloqueio persistente; política publicada. |

## Prioridade 2 — qualidade a prazo
- Ecrãs gigantes: ChatScreen ≈1.960 linhas, CommunityScreen ≈1.510, ProfileScreen ≈1.150; muitos `useState` (27/26/14). Dividir por responsabilidade, um de cada vez.
- Sem ESLint, Prettier, testes nem CI. Começar por testes de `progressService` (XP/streak) e do verificador do dicionário.
- Streak usa data UTC; pode virar o dia à hora errada para utilizadores fora de UTC (diáspora). Confirmar e corrigir.
- Ícone/splash `Fla-Folo-Icon.png` ≈ 3,9 MB. `console.log` espalhados (≥60). `@firebase/auth` importado sem estar no `package.json`. Lista fixa de nomes (`ALLOWED_USER_NAMES`) em código de produção. `seedContentService` tenta escrever em coleções que as regras proíbem escrever.
- Dicionário (~2,3 MB de JSON) carregado por importação estática: **hipótese** de custo no arranque; medir antes de mexer.

## Arquitetura recomendada para o tradutor (híbrida)
1. **Cobertura exata**: frase igual a exemplo de lição/dicionário → resposta direta, offline.
2. **Recuperação + LLM**: extrair lemas da frase, buscar as N entradas relevantes do dicionário e injetá-las no prompt (poucos tokens, ancorado em dados; melhor que anexar PDFs inteiros a cada pedido).
3. **Regras como rede de segurança** offline para os padrões que dominam (negação, pronomes, TMA) — reaproveitar `src/legacy` já avaliado com casos verificados.
4. **Transparência**: mostrar confiança só se calibrada; botão "reportar tradução errada" alimenta `userReported.json` (a infraestrutura já existe).
5. **Cache** local e no servidor.
Em termos de monografia, comparar S0 dicionário, S1 regras, S2 LLM, S3 LLM+glossário, S4 híbrido é uma contribuição clara (ver `translation-eval/references/metodologia.md`).

## Plano sugerido
- **Semana 1**: itens 1–6 (áudio, publicar server, rodar chave, regras, leituras).
- **Semana 2**: itens 7–10 (conjunto-ouro com falantes, dados, tradutor híbrido).
- **Semana 3**: limpeza (11), testes com utilizadores (SUS + pré/pós), capítulos da monografia.
