# Acompanhamento do projeto

Última atualização: 21/11/2026

Este documento regista o que foi concluído, o que falta fazer e as ações que dependem do utilizador. Deve ser atualizado no fim de cada tarefa relevante.

## Concluído

- Áudio centralizado em `src/services/audioService.js` com `expo-audio`, incluindo reprodução local/remota, velocidade, eventos de estado e libertação do player.
- Validados estruturalmente os dois assets locais: `assets/audio/lessons/non-ba-ple.aac` e `non-kole-ba-ke.aac`.
- Server protegido com `express-rate-limit`, `trust proxy`, limite de 2 KB, limite de 300 caracteres, timeout OpenRouter, cache LRU, mensagens para 429 e `/health` sem `pdfUrls`.
- CORS aberto removido do server.
- Criado `server/DEPLOY.md` com instruções para Render.
- Cliente do tradutor recebeu timeout, uma tentativa adicional e mensagem amigável offline.
- Auditoria `security_auditor` confirmou os achados de privacidade, XP e leituras completas.
- Firestore preparado para separar `users` e `usersPrivate`.
- Regras de `progress` exigem XP inteiro, não decrescente e máximo de 100 XP por escrita.
- Ranking limitado a 50 resultados ordenados por XP; `listUsers` limitado a 50.
- Pesquisa de contas por email removida do cliente.
- `ALLOWED_USER_NAMES`, `seedContentService` e a chamada de seed no arranque removidos.
- Testes de regras criados em `tests/firestore.rules.test.mjs`.
- `expo-audio ~58.0.12` instalado e bundle Android temporário validado sem o erro de resolução do módulo.
- Login Google ativado quando os IDs OAuth estão configurados; perfil usa `displayName`/`photoURL` como fallback e o botão tem `testID="auth-google-button"`.
- E2E iniciado: IDs estáveis adicionados ao onboarding, navegação inferior, Home, Lições e Tradutor; os fluxos existentes já encontram `onboarding-root` e `onboarding-continue`.
- Idiomas auditados por `ui_designer` e `frontend_engineer`; corrigidos Chat, Ranking, alertas de progresso e removida a opção “Forro” não suportada. As 200 chaves usadas por `t(...)` existem em PT, EN e FR.

## Ações do utilizador

- [ ] Substituir `https://SEU-SERVICO.onrender.com` pelo URL HTTPS real do server.
- [ ] Criar a variável EAS para `preview`:

  ```bash
  eas env:create --name EXPO_PUBLIC_TRANSLATE_URL --value "https://SEU-SERVICO.onrender.com" --environment preview --visibility plaintext
  ```

- [ ] Criar também a variável EAS para `production`, se houver build de produção:

  ```bash
  eas env:create --name EXPO_PUBLIC_TRANSLATE_URL --value "https://SEU-SERVICO.onrender.com" --environment production --visibility plaintext
  ```

- [ ] Fazer a migração administrativa dos utilizadores: copiar emails para `usersPrivate/{uid}` e remover dados privados de `users/{uid}` antes de publicar as novas regras.
- [ ] Testar e só depois publicar `firestore.rules` no Firebase.
- [ ] Rodar/revogar qualquer chave OpenRouter que tenha sido partilhada fora do server.
- [x] Instalar/confirmar `expo-audio` no projeto antes de gerar o build.
- [ ] Testar áudio num telemóvel real.
- [ ] Testar login Google num dispositivo real e confirmar nome, email e foto no ecrã Perfil.
- [ ] Rever visualmente Chat e Ranking em PT, EN e FR num dispositivo real.
- [x] Maestro CLI 2.13.0 instalado em `C:\maestro`; `maestro --help` e `--version` funcionaram. Java 21 está disponível, mas ainda não há dispositivo/emulador Android ligado.
- [ ] Acrescentar os `testID`s restantes aos elementos interactivos (o levantamento atual encontrou 184 sem ID; os fluxos existentes não dependem deles).
- [ ] Obter o URL atual `exp://IP:PORT` do Expo Go e correr o smoke E2E.
- [ ] Gerar APK preview:

  ```bash
  eas build --profile preview --platform android
  ```

## Testes pendentes

- [ ] Executar `npm run test:rules`; a tentativa atual falhou com erro genérico do Firebase CLI neste ambiente.
- [ ] Testar login/registo com conta existente e conversão de conta anónima.
- [ ] Testar comunidade, chat e ranking sem exposição de email.
- [ ] Testar sincronização de progresso offline com incrementos superiores a 100 XP numa só escrita.
- [ ] Testar o server publicado com `/health` e `/translate`.
- [x] `find_missing_testids.mjs`: 204 elementos detectados, 20 com IDs após esta tarefa; `check_testids.mjs`: todos os IDs usados pelos fluxos `.maestro` existem.
- [x] `maestro list-devices`: nenhum dispositivo local encontrado; o E2E real aguarda telemóvel/emulador.

## Procedimento da migração Firestore

1. Fazer uma exportação/backup do Firestore.
2. Criar uma pasta temporária fora do repositório e instalar `firebase-admin`.
3. Usar `GOOGLE_APPLICATION_CREDENTIALS` apontando para uma chave de service account guardada fora do projeto.
4. Executar primeiro em modo `--dry-run`, sem imprimir emails nem dados pessoais.
5. Com os totais confirmados, executar com `--apply`.
6. Confirmar que `users` só contém `nome`, `foto`, `loginTipo`, `updatedAt` e `createdAt`; os emails devem estar em `usersPrivate`.
7. Só depois testar e publicar `firestore.rules`.

O Admin SDK ignora as regras Firestore durante a migração, por isso a credencial deve ser usada apenas localmente e removida depois. A chave nunca deve entrar no Git, no APK, no `server/.env` ou numa mensagem.

## Alertas conhecidos

- A migração dos documentos antigos é obrigatória: as novas regras rejeitam documentos `users` que ainda contenham campos fora da lista pública.
- O teto de 100 XP por escrita reduz batota, mas não torna o XP totalmente autoritativo; isso exigiria lógica no servidor/Cloud Functions.
- O `release-preflight` ainda assinalou problemas não resolvidos: regras Firestore antigas, chave Firebase sem restrições/App Check, peso de `tools`/`dist`, documentação Expo desatualizada, política de privacidade e moderação do chat.
- O preflight local continuará a ver `localhost` até o URL HTTPS ser configurado localmente ou declarado no ambiente EAS.

## Regra de manutenção

No fim de cada tarefa, atualizar:

1. a data de atualização;
2. a lista de concluídos;
3. as ações pendentes do utilizador;
4. os testes executados e respetivo resultado;
5. novos bloqueios ou decisões necessárias.
\n+- [x] ADB confirmado por Wi-Fi em `C:\platform-tools\adb.exe`; dispositivo ligado e Expo acessível na porta 8081. O smoke Maestro chegou ao dispositivo, mas falhou ao instalar o driver por falta de espaço: restam cerca de 285 MB em `/data`.
- [ ] Libertar espaço no telemóvel (recomendo pelo menos 1 GB) e repetir o smoke com `--device 192.168.88.79:40307`.
