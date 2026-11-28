/**
 * Carrega pares PT↔Forro a partir de assets (dadostfl.js, tarefa.js)
 * e exemplos do dicionário JSON — para ingest Chroma e glossário em memória.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const ASSETS_DIR = path.join(ROOT, "assets");
const DICTIONARY_DIR = path.join(ROOT, "src", "data", "dictionary");

const normalizeKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[?!.,;:'"«»()[\]{}]+/g, "")
    .replace(/\s+/g, " ");

const stripCommentWrapper = (raw) => {
  let text = String(raw || "");
  // Remove /* ... */ wrappers comuns nestes ficheiros
  text = text.replace(/^[\s\S]*?\/\*/, "").replace(/\*\/[\s\S]*$/, "");
  return text;
};

/**
 * Parse dadostfl.js: PT: "..." | ST: ...
 * @returns {{ pt: string, forro: string, fonte: string }[]}
 */
export const parseDadostfl = (raw) => {
  const text = stripCommentWrapper(raw);
  const pairs = [];
  const re =
    /PT:\s*"([^"]+)"\s*\|\s*ST:\s*(.+?)(?=\n\s*(?:PT:|\.?\s*$|\n\s*\.)|\n\s*\n|$)/gi;

  let match;
  while ((match = re.exec(text)) !== null) {
    const pt = match[1].trim();
    // Remove (Lit: ...) notes from PT side already inside quotes sometimes
    const forro = match[2].replace(/\s+$/, "").trim();
    if (!pt || !forro) continue;
    pairs.push({ pt, forro, fonte: "dadostfl.js" });
  }

  // Fallback line-by-line if regex missed some
  if (pairs.length < 20) {
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/PT:\s*"([^"]+)"\s*\|\s*ST:\s*(.+)\s*$/i);
      if (!m) continue;
      pairs.push({
        pt: m[1].trim(),
        forro: m[2].trim(),
        fonte: "dadostfl.js",
      });
    }
  }

  return dedupePairs(pairs);
};

/**
 * Parse tarefa.js: "Português: Forro" (com alternativas /)
 */
export const parseTarefa = (raw) => {
  const text = stripCommentWrapper(raw);
  const pairs = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line === ".") continue;
    if (/^\d+\.\s/.test(line)) continue; // secções
    if (!line.includes(":")) continue;

    const colon = line.indexOf(":");
    const left = line.slice(0, colon).trim();
    const right = line.slice(colon + 1).trim();
    if (!left || !right) continue;
    // Evitar linhas só com continuação " / Foo"
    if (left.startsWith("/")) continue;

    const pts = left.split("/").map((s) => s.trim()).filter(Boolean);
    const sts = right.split("/").map((s) => s.trim()).filter(Boolean);

    if (pts.length === sts.length && pts.length > 1) {
      for (let i = 0; i < pts.length; i += 1) {
        pairs.push({ pt: pts[i], forro: sts[i], fonte: "tarefa.js" });
      }
    } else {
      // Guarda o primeiro PT significativo + forro completo (ou primeiro ST)
      pairs.push({
        pt: pts[0],
        forro: sts.length === 1 ? sts[0] : right,
        fonte: "tarefa.js",
      });
      // Também indexa variantes PT isoladas → primeiro ST quando útil
      if (pts.length > 1 && sts.length === 1) {
        for (let i = 1; i < pts.length; i += 1) {
          pairs.push({ pt: pts[i], forro: sts[0], fonte: "tarefa.js" });
        }
      }
    }
  }

  return dedupePairs(pairs);
};

const dedupePairs = (pairs) => {
  const seen = new Set();
  const out = [];
  for (const pair of pairs) {
    const key = `${normalizeKey(pair.pt)}||${normalizeKey(pair.forro)}`;
    if (!key.startsWith("||") && !seen.has(key)) {
      seen.add(key);
      out.push(pair);
    }
  }
  return out;
};

export const loadPhrasePairsFromAssets = async () => {
  const pairs = [];

  try {
    const dadostfl = await readFile(
      path.join(ASSETS_DIR, "dadostfl.js"),
      "utf8",
    );
    pairs.push(...parseDadostfl(dadostfl));
  } catch (error) {
    console.warn(
      `[phraseCorpus] dadostfl.js: ${error?.message || error}`,
    );
  }

  try {
    const tarefa = await readFile(path.join(ASSETS_DIR, "tarefa.js"), "utf8");
    pairs.push(...parseTarefa(tarefa));
  } catch (error) {
    console.warn(`[phraseCorpus] tarefa.js: ${error?.message || error}`);
  }

  return dedupePairs(pairs);
};

/** Exemplos PT↔forro embutidos no dicionário JSON. */
export const loadPhrasePairsFromDictionaryExamples = async () => {
  const pairs = [];
  let files = [];
  try {
    files = (await readdir(DICTIONARY_DIR)).filter((n) => n.endsWith(".json"));
  } catch {
    return pairs;
  }

  for (const file of files) {
    let entries;
    try {
      entries = JSON.parse(
        await readFile(path.join(DICTIONARY_DIR, file), "utf8"),
      );
    } catch {
      continue;
    }
    if (!Array.isArray(entries)) continue;

    for (const entry of entries) {
      if (!Array.isArray(entry?.senses)) continue;
      for (const sense of entry.senses) {
        for (const ex of sense.examples || []) {
          if (ex && typeof ex === "object" && ex.portuguese && ex.crioulo) {
            pairs.push({
              pt: String(ex.portuguese).trim(),
              forro: String(ex.crioulo).trim(),
              fonte: `dicionario:${entry.word}`,
            });
          }
        }
      }
    }
  }

  return dedupePairs(pairs);
};

export const loadAllPhrasePairs = async () => {
  const [assets, examples] = await Promise.all([
    loadPhrasePairsFromAssets(),
    loadPhrasePairsFromDictionaryExamples(),
  ]);
  return dedupePairs([...assets, ...examples]);
};

export { normalizeKey, ASSETS_DIR, DICTIONARY_DIR };
