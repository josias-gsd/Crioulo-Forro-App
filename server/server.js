/**
 * API Express: POST /translate { texto }
 * Tradução PT → Crioulo Forro via OpenRouter.
 * PDFs (Google Drive / URLs públicas) — opcional em OPENROUTER_PDF_URLS (depois).
 */
import dotenv from "dotenv";
import express from "express";
import rateLimit from "express-rate-limit";

dotenv.config();

const PORT = Number(process.env.PORT || 3001);
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const OPENROUTER_MODEL =
  process.env.OPENROUTER_MODEL || "google/gemma-4-31b-it:free";
const OPENROUTER_URL =
  process.env.OPENROUTER_URL || "https://openrouter.ai/api/v1/chat/completions";
/** URLs públicas de PDF (ex.: links Drive "anyone with the link"), separadas por vírgula */
const PDF_URLS = String(process.env.OPENROUTER_PDF_URLS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2kb" }));

const translateRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Limite de pedidos atingido. Tenta novamente dentro de um minuto." },
});

const TRANSLATION_CACHE_LIMIT = 100;
const translationCache = new Map();

const getCachedTranslation = (texto) => {
  if (!translationCache.has(texto)) return null;
  const value = translationCache.get(texto);
  translationCache.delete(texto);
  translationCache.set(texto, value);
  return value;
};

const cacheTranslation = (texto, result) => {
  if (translationCache.has(texto)) translationCache.delete(texto);
  translationCache.set(texto, result);
  if (translationCache.size > TRANSLATION_CACHE_LIMIT) {
    translationCache.delete(translationCache.keys().next().value);
  }
};

const SYSTEM_PROMPT = `És um tradutor especializado de Português europeu/brasileiro para Crioulo Forro (São Tomé e Príncipe).

Regras:
- Traduz a frase completa para Forro natural e idiomático.
- Se houver documentos/PDF anexados (dicionário, léxico, morfossintaxe), usa-os como referência principal. Não inventes termos que contradigam esses documentos.
- Se o termo não aparecer nos documentos, traduz com o melhor conhecimento disponível e indica confiança "media" ou "baixa".
- Não expliques a tradução em prosa longa; responde só com JSON válido.
- Mantém o sentido da frase original (tempo verbal, polidez, interrogação).

Formato de resposta (JSON estrito, sem markdown):
{"traducao":"...","explicacao":"nota curta opcional","confianca":"alta|media|baixa","fontes":["nome-ou-id"]}`;

const buildUserPrompt = (texto) =>
  `Traduz para Crioulo Forro a seguinte frase em português:

"""${texto}"""

Responde apenas com o JSON pedido.`;

const toDriveDownloadUrl = (url) => {
  const match = String(url).match(
    /drive\.google\.com\/file\/d\/([^/]+)/i,
  );
  return match
    ? `https://drive.google.com/uc?export=download&id=${match[1]}`
    : url;
};

const getPdfFilename = (url, index) => {
  const match = String(url).match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  return match ? `documento-${index + 1}.pdf` :
    `${decodeURIComponent(String(url).split("/").pop()?.split("?")[0] || `documento-${index + 1}`)}`
      .replace(/\.pdf$/i, "") + ".pdf";
};

const downloadPdfParts = async () => {
  const parts = [];

  for (const [index, url] of PDF_URLS.entries()) {
    const response = await fetch(toDriveDownloadUrl(url), {
      headers: { "User-Agent": "Crioulo-Forro-Translator/1.0" },
    });
    const bytes = Buffer.from(await response.arrayBuffer());
    const isPdf = bytes.subarray(0, 5).toString() === "%PDF-";

    if (!response.ok || !isPdf) {
      const contentType = response.headers.get("content-type") || "unknown";
      throw new Error(
        `PDF ${index + 1} indisponível. Verifica se o link do Google Drive é público e aponta para um PDF. HTTP ${response.status}, tipo ${contentType}.`,
      );
    }

    parts.push({
      type: "file",
      file: {
        filename: getPdfFilename(url, index),
        file_data: `data:application/pdf;base64,${bytes.toString("base64")}`,
      },
    });
  }

  return parts;
};

const buildUserContent = async (texto) => {
  const parts = [{ type: "text", text: buildUserPrompt(texto) }];
  if (PDF_URLS.length) parts.push(...(await downloadPdfParts()));
  return parts;
};

const parseModelJson = (rawText) => {
  const text = String(rawText || "").trim();
  if (!text) throw new Error("Resposta vazia do OpenRouter");

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Resposta do OpenRouter não contém JSON");
  }

  const parsed = JSON.parse(candidate.slice(start, end + 1));
  return {
    traducao: String(parsed.traducao || "").trim(),
    explicacao: String(parsed.explicacao || "").trim(),
    confianca: ["alta", "media", "baixa"].includes(parsed.confianca)
      ? parsed.confianca
      : "media",
    fontes: Array.isArray(parsed.fontes)
      ? parsed.fontes.map((f) => String(f))
      : PDF_URLS.length
        ? PDF_URLS
        : ["modelo"],
  };
};

const translateWithOpenRouter = async (texto) => {
  if (!OPENROUTER_API_KEY) {
    throw new Error(
      "OPENROUTER_API_KEY em falta. Define a chave em server/.env (https://openrouter.ai/keys).",
    );
  }

  const body = {
    models: [OPENROUTER_MODEL, "openrouter/free"],
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: await buildUserContent(texto) },
    ],
  };

  // PDFs via engine gratuito (texto estruturado). Só envia plugin se houver URLs.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  let response;
  try {
    response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://github.com/crioulo-forro-app",
        "X-Title": "Crioulo Forro Translator",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      const timeoutError = new Error("O serviço de tradução demorou demasiado tempo a responder.");
      timeoutError.status = 504;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 429) {
      const rateError = new Error(
        "O serviço de tradução está temporariamente lotado. Tenta novamente dentro de alguns instantes.",
      );
      rateError.status = 429;
      throw rateError;
    }
    const providerDetails = data?.error?.metadata?.raw;
    const msg =
      data?.error?.message ||
      data?.error ||
      `OpenRouter HTTP ${response.status}`;
    const formattedMessage =
      typeof msg === "string" ? msg : JSON.stringify(msg);
    const err = new Error(
      providerDetails
        ? `${formattedMessage} — ${providerDetails}`
        : formattedMessage,
    );
    err.status = response.status;
    throw err;
  }

  const raw =
    data?.choices?.[0]?.message?.content ||
    data?.choices?.[0]?.message?.reasoning ||
    "";

  const parsed = parseModelJson(raw);
  if (!parsed.traducao) {
    throw new Error("OpenRouter não devolveu campo traducao");
  }
  return {
    ...parsed,
    modelo: data?.model || OPENROUTER_MODEL,
  };
};

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    motor: "openrouter",
    model: OPENROUTER_MODEL,
    openrouterConfigured: Boolean(OPENROUTER_API_KEY),
  });
});

app.post("/translate", translateRateLimit, async (req, res) => {
  try {
    const texto = String(req.body?.texto || "").trim();
    if (!texto) {
      return res.status(400).json({ error: 'Campo "texto" é obrigatório.' });
    }
    if (texto.length > 300) {
      return res.status(413).json({ error: "O texto deve ter no máximo 300 caracteres." });
    }
    if (!OPENROUTER_API_KEY) {
      return res.status(503).json({
        error:
          "OPENROUTER_API_KEY em falta. Define a chave em server/.env (https://openrouter.ai/keys).",
      });
    }

    const cached = getCachedTranslation(texto);
    const result = cached || (await translateWithOpenRouter(texto));
    if (!cached) cacheTranslation(texto, result);
    res.json({
      ...result,
      motor: "openrouter",
      modelo: result.modelo || OPENROUTER_MODEL,
    });
  } catch (error) {
    console.error("[server] /translate:", error?.message || error);
    const message = error?.message || "Erro interno no OpenRouter";
    const status =
      error?.status ||
      (/OPENROUTER_API_KEY|API key|401|403/i.test(message)
        ? 503
        : /429|quota|rate|UNAVAILABLE|high demand|capacity/i.test(message)
          ? 429
          : 500);
    res.status(status).json({ error: message });
  }
});

app.use((error, _req, res, next) => {
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ error: "O pedido excede o limite de 2 KB." });
  }
  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).json({ error: "O corpo do pedido não é JSON válido." });
  }
  return next(error);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `[server] OpenRouter modelo=${OPENROUTER_MODEL} | pdfs=${PDF_URLS.length}`,
  );
  console.log(`[server] A escutar em http://0.0.0.0:${PORT}`);
  console.log(`[server] POST /translate  { "texto": "..." }`);
  console.log(`[server] GET  /health`);
  if (!OPENROUTER_API_KEY) {
    console.warn(
      "[server] Aviso: OPENROUTER_API_KEY não definida. /translate devolve 503.",
    );
  }
});
