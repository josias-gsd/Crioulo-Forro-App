# Publicar o servidor no Render

## Criar o serviço

1. No Render, cria um **Web Service** ligado ao repositório Git.
2. Define `Root Directory` como `server`.
3. Usa `npm install` como **Build Command**.
4. Usa `npm start` como **Start Command**.
5. Escolhe a instância gratuita, se estiver disponível para a conta/região.

O Render fornece HTTPS automaticamente. Usa o URL `https://...onrender.com` no cliente através de `EXPO_PUBLIC_TRANSLATE_URL`.

## Variáveis de ambiente

Define no painel do serviço, nunca no repositório:

- `OPENROUTER_API_KEY` — chave privada da API OpenRouter.
- `OPENROUTER_MODEL` — opcional; por omissão usa `google/gemma-4-31b-it:free`.
- `OPENROUTER_PDF_URLS` — opcional; URLs públicas dos PDFs de referência, separadas por vírgulas.
- `PORT` — opcional; o Render fornece a porta e o servidor usa `process.env.PORT`.

Não publiques `server/.env`. Depois de configurar as variáveis, faz um redeploy.

## Verificar

```bash
curl https://SEU-SERVICO.onrender.com/health
curl -X POST https://SEU-SERVICO.onrender.com/translate \
  -H "Content-Type: application/json" \
  -d '{"texto":"Bom dia"}'
```

Espera `200` no `/health` e uma resposta JSON com `traducao` no `/translate`. O plano gratuito pode adormecer o serviço; o primeiro pedido depois disso pode demorar.

Como alternativa, usa outro serviço gratuito com Node.js e HTTPS. Define o diretório `server`, executa `npm install`/`npm start` e configura as mesmas variáveis.
