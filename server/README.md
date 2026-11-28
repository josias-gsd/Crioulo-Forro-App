# Tradutor OpenRouter

Backend Express: Português → Crioulo Forro via **OpenRouter**.  
Modelo free por omissão: `google/gemma-4-31b-it:free` (forte em multilíngue / tradução).

## Setup

1. Cria chave em https://openrouter.ai/keys → `server/.env`
2. No `.env`:

```
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=google/gemma-4-31b-it:free
PORT=3001
```

3. (Opcional, depois) PDFs no Google Drive com link público:

```
OPENROUTER_PDF_URLS=https://drive.google.com/uc?export=download&id=ID1,https://drive.google.com/uc?export=download&id=ID2
```

Links do formato `https://drive.google.com/file/d/ID/view` também são convertidos automaticamente. Cada arquivo precisa estar compartilhado como “qualquer pessoa com o link” e ser um PDF.

4. `npm install` e `npm start`

## Endpoints

- `GET /health`
- `POST /translate` `{ "texto": "..." }`

## Nota

Escuta em `0.0.0.0` para o Expo Go no telemóvel alcançar o PC (usa o IP da LAN na app, ou deixa `EXPO_PUBLIC_TRANSLATE_URL=http://localhost:3001` — o cliente reescreve para o host do Metro).

Free tier OpenRouter: ~20 req/min e limite diário baixo sem créditos na conta.
