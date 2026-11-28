/**
 * Tradução PT → Forro via backend OpenRouter.
 * No Expo Go (telemóvel), localhost é reescrito para o IP do Metro/PC.
 */
import Constants from "expo-constants";
import { Platform } from "react-native";

const DEFAULT_TRANSLATE_URL = "http://localhost:3001";

const getMetroHost = () => {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    Constants.manifest?.debuggerHost ||
    "";
  const host = String(hostUri).split(":")[0].trim();
  if (!host || host === "localhost" || host === "127.0.0.1") return "";
  return host;
};

const resolveTranslateBaseUrl = () => {
  const configured = (
    process.env.EXPO_PUBLIC_TRANSLATE_URL ||
    process.env.EXPO_PUBLIC_RAG_URL ||
    DEFAULT_TRANSLATE_URL
  ).replace(/\/$/, "");

  const metroHost = getMetroHost();
  const localhostMatch = configured.match(
    /^(https?):\/\/(localhost|127\.0\.0\.1)(:(\d+))?$/i,
  );

  // Em device físico, localhost aponta para o telemóvel — usar IP do PC.
  if (localhostMatch && metroHost && Platform.OS !== "web") {
    const port = localhostMatch[4] || "3001";
    return `${localhostMatch[1]}://${metroHost}:${port}`;
  }

  return configured;
};

export const getTranslateBaseUrl = resolveTranslateBaseUrl;

export const translateWithOpenRouter = async (texto) => {
  const trimmed = String(texto || "").trim();
  if (!trimmed) {
    return {
      traducao: "",
      explicacao: "",
      confianca: "baixa",
      fontes: [],
      motor: "openrouter",
      modelo: "",
    };
  }

  const baseUrl = resolveTranslateBaseUrl();
  let lastError;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
      const response = await fetch(`${baseUrl}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texto: trimmed }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || `OpenRouter HTTP ${response.status}`);
      }

      return {
        traducao: String(payload.traducao || "").trim(),
        explicacao: String(payload.explicacao || "").trim(),
        confianca: payload.confianca || "media",
        fontes: Array.isArray(payload.fontes) ? payload.fontes : [],
        motor: payload.motor || "openrouter",
        modelo: payload.modelo || "",
        alternativas: [],
      };
    } catch (error) {
      lastError = error?.name === "AbortError"
        ? new Error("O serviço de tradução demorou demasiado tempo a responder.")
        : error;
      if (attempt === 0) continue;
    } finally {
      clearTimeout(timeout);
    }
  }

  if (lastError?.name === "TypeError") {
    throw new Error("Não foi possível contactar o serviço de tradução. Verifica a ligação à internet.");
  }
  throw lastError || new Error("Não foi possível concluir a tradução. Tenta novamente.");
};

/** Alias legado */
export const translateWithGemini = translateWithOpenRouter;
export const translateWithRAG = translateWithOpenRouter;

export const translateHybrid = async (texto) => {
  const trimmed = String(texto || "").trim();
  if (!trimmed) {
    return {
      traducao_principal: "",
      alternativas: [],
      motor: "openrouter",
      cobertura: 1,
      explicacao: "",
      fontes: [],
      confianca: "alta",
      modelo: "",
    };
  }

  const result = await translateWithOpenRouter(trimmed);
  return {
    traducao_principal: result.traducao,
    alternativas: [],
    motor: result.motor || "openrouter",
    cobertura: 1,
    explicacao: result.explicacao,
    fontes: result.fontes,
    confianca: result.confianca,
    modelo: result.modelo,
  };
};
