/**
 * Indexa dicionário Forro + frases paralelas (assets) + PDFs académicos no Chroma.
 * Uso: node ingest.js  (a partir de /server, com Ollama e Chroma a correr)
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Document } from "@langchain/core/documents";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { OllamaEmbeddings } from "@langchain/ollama";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { ChromaClient } from "chromadb";

import { loadAllPhrasePairs } from "./phraseCorpus.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const DICTIONARY_DIR = path.join(ROOT, "src", "data", "dictionary");
const CORPUS_DIR = path.join(__dirname, "corpus");
const COLLECTION_NAME = process.env.CHROMA_COLLECTION || "forro_rag";
const CHROMA_URL = process.env.CHROMA_URL || "http://localhost:8000";
const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";

const formatExamples = (examples) => {
  if (!Array.isArray(examples) || !examples.length) return null;
  return examples
    .map((ex) => {
      if (typeof ex === "string") return ex;
      if (ex && typeof ex === "object" && (ex.portuguese || ex.crioulo)) {
        return `PT: ${ex.portuguese || "?"} ↔ Forro: ${ex.crioulo || "?"}`;
      }
      return null;
    })
    .filter(Boolean)
    .join(" | ");
};

const formatSensePageContent = (entry, sense) => {
  const translations = (sense.translations || []).join(", ");
  const examples = formatExamples(sense.examples);

  return [
    `Palavra Forro: ${entry.word}`,
    entry.pronunciation ? `Pronúncia: ${entry.pronunciation}` : null,
    sense.category ? `Categoria: ${sense.category}` : null,
    translations ? `Traduções PT: ${translations}` : null,
    sense.definition ? `Definição: ${sense.definition}` : null,
    examples ? `Exemplos: ${examples}` : null,
    Array.isArray(entry.related_words) && entry.related_words.length
      ? `Palavras relacionadas: ${entry.related_words.join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");
};

const loadDictionaryDocuments = async () => {
  const files = (await readdir(DICTIONARY_DIR)).filter((name) =>
    name.endsWith(".json"),
  );
  const documents = [];

  for (const file of files) {
    const raw = await readFile(path.join(DICTIONARY_DIR, file), "utf8");
    let entries;
    try {
      entries = JSON.parse(raw);
    } catch (error) {
      console.warn(`[ingest] JSON inválido: ${file} — ${error.message}`);
      continue;
    }

    if (!Array.isArray(entries)) continue;

    for (const entry of entries) {
      if (!entry?.word || !Array.isArray(entry.senses)) continue;

      for (const sense of entry.senses) {
        documents.push(
          new Document({
            pageContent: formatSensePageContent(entry, sense),
            metadata: {
              tipo: "dicionario",
              palavra: entry.word,
              tags: Array.isArray(entry.tags) ? entry.tags.join(",") : "",
              letra: path.basename(file, ".json"),
            },
          }),
        );
      }
    }
  }

  return documents;
};

const loadPhraseDocuments = async () => {
  const pairs = await loadAllPhrasePairs();
  return pairs.map(
    (pair) =>
      new Document({
        pageContent: [
          "Par paralelo PT↔Forro (frase de referência)",
          `Português: ${pair.pt}`,
          `Forro: ${pair.forro}`,
          `Fonte: ${pair.fonte}`,
        ].join("\n"),
        metadata: {
          tipo: "frase_paralela",
          fonte: pair.fonte,
          pt: String(pair.pt).slice(0, 200),
        },
      }),
  );
};

const loadCorpusDocuments = async () => {
  let files = [];
  try {
    files = (await readdir(CORPUS_DIR)).filter((name) =>
      name.toLowerCase().endsWith(".pdf"),
    );
  } catch {
    console.warn(`[ingest] Pasta corpus em falta: ${CORPUS_DIR}`);
    return [];
  }

  if (!files.length) {
    console.log(
      "[ingest] Nenhum PDF em server/corpus — a indexar só o dicionário.",
    );
    return [];
  }

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 800,
    chunkOverlap: 150,
  });

  const documents = [];

  for (const file of files) {
    const pdfPath = path.join(CORPUS_DIR, file);
    try {
      const loader = new PDFLoader(pdfPath, { splitPages: true });
      const pages = await loader.load();
      const chunks = await splitter.splitDocuments(pages);

      for (const chunk of chunks) {
        documents.push(
          new Document({
            pageContent: chunk.pageContent,
            metadata: {
              tipo: "gramatica_academica",
              fonte: file,
              page: chunk.metadata?.loc?.pageNumber ?? chunk.metadata?.page,
            },
          }),
        );
      }
      console.log(`[ingest] PDF ${file}: ${chunks.length} chunks`);
    } catch (error) {
      console.warn(`[ingest] Falha ao ler ${file}: ${error.message}`);
    }
  }

  return documents;
};

const resetCollection = async () => {
  const client = new ChromaClient({ path: CHROMA_URL });
  try {
    await client.deleteCollection({ name: COLLECTION_NAME });
    console.log(`[ingest] Coleção anterior "${COLLECTION_NAME}" removida.`);
  } catch {
    // Coleção ainda não existe — ok.
  }
};

const main = async () => {
  console.log("[ingest] A carregar dicionário…");
  const dictionaryDocs = await loadDictionaryDocuments();
  console.log(`[ingest] Documentos de dicionário: ${dictionaryDocs.length}`);

  console.log("[ingest] A carregar frases paralelas (dadostfl + tarefa + exemplos)…");
  const phraseDocs = await loadPhraseDocuments();
  console.log(`[ingest] Documentos de frases: ${phraseDocs.length}`);

  console.log("[ingest] A carregar corpus PDF…");
  const corpusDocs = await loadCorpusDocuments();
  console.log(`[ingest] Documentos de gramática: ${corpusDocs.length}`);

  const allDocs = [...dictionaryDocs, ...phraseDocs, ...corpusDocs];
  if (!allDocs.length) {
    throw new Error("Nenhum documento para indexar.");
  }

  console.log(
    `[ingest] Embeddings Ollama (${EMBED_MODEL}) → Chroma ${CHROMA_URL}/${COLLECTION_NAME}`,
  );
  console.log(
    "[ingest] Garante que o Chroma está a correr com persistência em ./chroma-db",
  );
  console.log('         ex.: chroma run --path ./chroma-db --port 8000');

  await resetCollection();

  const embeddings = new OllamaEmbeddings({ model: EMBED_MODEL });
  const BATCH_SIZE = Number(process.env.INGEST_BATCH_SIZE || 64);

  console.log(
    `[ingest] A indexar ${allDocs.length} docs em lotes de ${BATCH_SIZE}…`,
  );

  let store = null;
  for (let i = 0; i < allDocs.length; i += BATCH_SIZE) {
    const batch = allDocs.slice(i, i + BATCH_SIZE);
    const batchNo = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(allDocs.length / BATCH_SIZE);

    if (!store) {
      store = await Chroma.fromDocuments(batch, embeddings, {
        collectionName: COLLECTION_NAME,
        url: CHROMA_URL,
        collectionMetadata: { "hnsw:space": "cosine" },
      });
    } else {
      await store.addDocuments(batch);
    }

    console.log(
      `[ingest] Lote ${batchNo}/${totalBatches} ok (${Math.min(i + BATCH_SIZE, allDocs.length)}/${allDocs.length})`,
    );
  }

  console.log(
    `[ingest] Concluído: ${allDocs.length} documentos em "${COLLECTION_NAME}".`,
  );
  console.log(
    "[ingest] Persistência local: pasta chroma-db (via `chroma run --path ./chroma-db`).",
  );
};

main().catch((error) => {
  console.error("[ingest] Erro:", error?.message || error);
  process.exit(1);
});
