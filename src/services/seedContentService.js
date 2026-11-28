import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";

import { alphabetItems, lessonItems } from "../data/falaForroData";
import {
  dictionaryVocabularyCategories,
  dictionaryVocabularyWords,
} from "../data/dictionaryContent";
import { db } from "./firebase";
import {
  COLLECTIONS,
  CONTENT_SEED_VERSION,
  META_DOCS,
} from "./firestoreSchema";

const normalizeId = (prefix, item, index) => {
  return String(item.id || item.letter || `${prefix}-${index + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
};

const addItemsToBatch = (batch, collectionName, items, prefix) => {
  items.forEach((item, index) => {
    const id = normalizeId(prefix, item, index);
    const itemRef = doc(db, collectionName, id);

    batch.set(
      itemRef,
      {
        ...item,
        id,
        order: item.order || index + 1,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  });
};

export const seedInitialContentIfNeeded = async () => {
  if (!db) {
    console.log("Firebase not available for seed");
    return { seeded: false, reason: "firebase-unavailable" };
  }

  try {
    const seedRef = doc(db, COLLECTIONS.appMeta, META_DOCS.contentSeed);
    const seedSnap = await getDoc(seedRef);

    if (seedSnap.exists() && seedSnap.data()?.version >= CONTENT_SEED_VERSION) {
      return { seeded: false, reason: "already-seeded" };
    }

    const batch = writeBatch(db);

    addItemsToBatch(batch, COLLECTIONS.lessons, lessonItems, "lesson");
    addItemsToBatch(batch, COLLECTIONS.alphabet, alphabetItems, "letter");
    addItemsToBatch(
      batch,
      COLLECTIONS.vocabularyCategories,
      dictionaryVocabularyCategories,
      "category",
    );
    addItemsToBatch(
      batch,
      COLLECTIONS.vocabularyWords,
      dictionaryVocabularyWords,
      "word",
    );

    batch.set(
      seedRef,
      {
        seededAt: serverTimestamp(),
        source: "local-placeholders",
        version: CONTENT_SEED_VERSION,
      },
      { merge: true },
    );

    await batch.commit();

    return { seeded: true, version: CONTENT_SEED_VERSION };
  } catch (error) {
    console.log("Seed failed:", error?.message);
    return { seeded: false, reason: "seed-error", error: error?.message };
  }
};
