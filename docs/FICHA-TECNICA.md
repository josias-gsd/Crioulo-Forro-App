# Fla Fôlô — Ficha Técnica

App mobile para aprender **Crioulo Forro** de São Tomé e Príncipe. Construído com **React Native + Expo SDK 58**, com conteúdo offline, progresso local e sincronização opcional via **Firebase**.

---

## Stack tecnológica

| Camada | Tecnologia |
|--------|------------|
| Framework | React Native 0.88.1, React 19.3, Expo ~58 |
| Navegação | Estado interno em `FalaForroApp.js` + `BottomNav` |
| Persistência local | `@react-native-async-storage/async-storage` |
| Backend | Firebase Auth + Firestore |
| Mídia | Expo AV, Cloudinary (áudio/fotos) |
| Tradução PT→Forro | OpenRouter (`google/gemma-4-31b-it:free`) via `server/` |
| Tradução Forro→PT | Dicionário local (`src/data/dictionaryContent.js`) |

---

## Fluxo do utilizador

```
App.js
  ├─ Boot → perfil em cache?
  ├─ Sem perfil → OnboardingFlow
  │     └─ isFirstSession: true
  └─ Com perfil → FalaForroApp
        ├─ Primeira sessão → Lição 1 (Saudações)
        ├─ Conclusão → ecrã XP + streak
        ├─ Home
        └─ Após 3s → modal Missões diárias
```

---

## Estrutura de pastas

```
App.js                    # Entrada: boot, auth state, onboarding vs app
assets/
  audio/lessons/          # Áudios locais offline (ex.: non-ba-ple.aac)
  tarefa.js               # Fonte das 15 lições + alfabeto fonético
  dadostfl.js             # Corpus de frases PT↔Forro (conteúdo / referência)
src/
  FalaForroApp.js         # Shell: tabs, ecrãs, progresso, auth modal
  components/             # UI reutilizável (AuthModal, MissionsModal, BottomNav…)
  config/                 # Google Auth, links de partilha
  data/                   # Dicionário, lições, vocabulário, conteúdo gerado
  onboarding/             # Fluxo inicial em 5 passos
  screens/                # Ecrãs da app
  services/               # Auth, progresso, áudio, tradução OpenRouter, Firebase
  styles/                 # Tema, cores, localização PT
server/                   # Backend OpenRouter
scripts/                  # Geração de conteúdo / utilitários
docs/                     # Documentação técnica
```

---

## Ficheiros principais

### Entrada e navegação

| Ficheiro | Função |
|----------|--------|
| `App.js` | Carrega perfil local, observa Firebase Auth, mostra onboarding ou app |
| `src/FalaForroApp.js` | Gere tabs (Home, Chat, Ranking, Perfil) e todos os ecrãs secundários |
| `src/components/BottomNav.js` | Barra inferior de navegação |

### Onboarding e autenticação

| Ficheiro | Função |
|----------|--------|
| `src/onboarding/OnboardingFlow.js` | Nome, objetivo, nível, foto; cria perfil e progresso |
| `src/components/AuthModal.js` | Login email/senha e Google via `expo-auth-session` |
| `src/services/authService.js` | Firebase: anónimo, email, Google, logout |
| `src/services/sessionService.js` | Perfil local + ID offline de fallback |
| `src/config/googleAuth.js` | Lê `EXPO_PUBLIC_GOOGLE_*` do `.env` |

### Conteúdo e lições

| Ficheiro | Função |
|----------|--------|
| `assets/tarefa.js` | Texto fonte das 15 lições e alfabeto |
| `scripts/generateLessonContent.js` | Gera `src/data/tarefaContent.js` |
| `src/data/tarefaContent.js` | 15 lições + 30 letras (auto-gerado) |
| `src/data/falaForroData.js` | Exporta lições, alfabeto, features da home |
| `src/data/dictionaryContent.js` | Dicionário PT↔Forro (~4900 entradas) |
| `src/data/localLessonAudio.js` | Mapa de áudios locais por `audioKey` |
| `src/screens/LessonActiveScreen.js` | Lição ativa: frases, exercícios, XP |
| `src/screens/AlphabetScreen.js` | Alfabeto fonético (A→Z) |

### Progresso, XP e missões

| Ficheiro | Função |
|----------|--------|
| `src/services/progressService.js` | XP, streak, missões diárias, AsyncStorage + Firestore |
| `src/components/MissionsModal.js` | Modal com até 3 missões e prémios |
| `src/screens/FalaHomeScreen.js` | Home com streak, progresso e atalhos |

### Tradução

| Ficheiro | Função |
|----------|--------|
| `src/services/translationService.js` | Cliente → `server` OpenRouter |
| `server/server.js` | API OpenRouter |
| `src/screens/TranslatorScreen.js` | UI do tradutor |

### Vocabulário e jogos

| Ficheiro | Função |
|----------|--------|
| `src/screens/VocabularyScreen.js` | Lista paginada (40 palavras por vez) |
| `src/screens/GameQuizScreen.js` | Quiz rápido (máx. 15 perguntas) |
| `src/screens/GameMemoryScreen.js` | Jogo de memória |
| `src/screens/GameSpeedScreen.js` | Contra o tempo |

### Partilha e links

| Ficheiro | Função |
|----------|--------|
| `src/config/appLinks.js` | URL de download e mensagem de partilha |
| `src/screens/ShareScreen.js` | `Share.share()` nativo + copiar link |

---

## Sistema de XP e streak

| Ação | XP |
|------|-----|
| Concluir lição | 15 |
| Exercício 50–99% | 5 |
| Exercício 100% | 10 |
| Quiz | 20 |
| Memória | 30 |
| Contra tempo | 25 |

**Streak:** conta quando concluis 1 lição **ou** ganhas ≥10 XP no dia. Se passar 1 dia sem cumprir, volta a 0.

---

## Modo offline

- Lições, alfabeto, vocabulário, dicionário e tradutor por regras funcionam **sem internet**
- Progresso guardado em AsyncStorage
- Login anónimo tenta Firebase; se falhar, cria `local_*` offline
- **Online obrigatório:** ranking, chat, login Google/email (sincronização)

---

## Scripts úteis

```bash
npm start                    # Expo dev server
npm run generate:lessons     # Regenera tarefaContent.js
npm run generate:synonyms    # Regenera os sinónimos portugueses
npm run server               # Inicia o backend Express
npm run test:rules           # Testa as regras do Firestore com o emulador
```

---

## Autenticação Google — configurar OAuth 2.0

### Erro comum: "Erro de autorização / OAuth 2.0 policy"

Este erro aparece quando o **Google Cloud Console** não reconhece a app que faz o pedido de login.

### Passos (obrigatório)

1. **Firebase Console** → Authentication → Sign-in method → **Google** → Ativar
2. Copiar o **Web client ID** (`xxxxx.apps.googleusercontent.com`)
3. Colocar no `.env`:
   ```
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=SEU_WEB_CLIENT_ID
   ```
4. **Google Cloud Console** → APIs & Services → **OAuth consent screen**
   - Tipo: External (ou Internal se for workspace)
   - Preencher nome da app, email de suporte
   - Adicionar scopes: `email`, `profile`, `openid`
   - Em **Test users**, adicionar os emails que vão testar (enquanto app estiver em "Testing")
5. **Credentials** → OAuth 2.0 Client IDs:
   - **Web client** (o mesmo do Firebase)
   - **Android**: package `com.josiasgentil.CriouloForroApp` + SHA-1 do keystore
   - **iOS**: bundle ID do projeto
6. **Authorized redirect URIs** no Web client:
   - Para Expo Go: `https://auth.expo.io/@SEU_USERNAME/Crioulo-Forro-App`
   - Para build standalone: scheme `criouloforro://` (já em `app.json`)
7. Reiniciar: `npx expo start --clear`

### Emails reais

- Login **email/senha** usa Firebase Authentication com emails verdadeiros
- Login **Google** usa conta Google real (não simulada)
- Login **anónimo** no onboarding é temporário; convém converter para email/Google depois

### Obter SHA-1 (Android)

```bash
# Debug keystore
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
```

Adicionar o SHA-1 no cliente OAuth Android do Google Cloud.

---

## Áudio de teste nas lições

A frase **"Bom dia"** da Lição 1 (Saudações) usa `audioKey: "non-ba-ple"` → ficheiro `assets/audio/lessons/non-ba-ple.aac`.

Para adicionar mais áudios:
1. Colocar `.aac` em `assets/audio/lessons/`
2. Registar em `src/data/localLessonAudio.js`
3. Adicionar `audioKey` no bloco da frase (ou via `generateLessonContent.js`)

---

## Limpeza realizada

- Removidos artefactos locais de desenvolvimento (`tools/platform-tools`, `dist` e logs Expo); são regeneráveis e estão ignorados pelo Git.
- O motor de regras em `src/legacy/` foi preservado como baseline da monografia através da tag `archive/legacy-rules`.
- Componentes RAG/Chroma, ML Seq2Seq e extração local de PDFs não fazem parte do fluxo actual da app.
- Tradutor PT→Forro: **OpenRouter + Gemma 4 31B gratuito** (`server/`).

---

## Variáveis de ambiente

App (`.env`):

```
EXPO_PUBLIC_TRANSLATE_URL=http://localhost:3001
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=
EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=
```

Server (`server/.env`):

```
OPENROUTER_API_KEY=
OPENROUTER_MODEL=google/gemma-4-31b-it:free
OPENROUTER_PDF_URLS=
PORT=3001
```

Ver `.env.example` para lista completa.
