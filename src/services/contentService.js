import { collection, getDocs, orderBy, query } from "firebase/firestore";

import { loadVocabularyContent } from "./vocabularyService";
import { tarefaAlphabetItems } from "../data/tarefaContent";
import { db } from "./firebase";
import { COLLECTIONS } from "./firestoreSchema";

const readCollection = async (
  collectionName,
  fallback,
  sortField = "order",
) => {
  if (!db) {
    console.log(`Firebase not available for ${collectionName}, using fallback`);
    return fallback;
  }

  try {
    const snap = await getDocs(
      query(collection(db, collectionName), orderBy(sortField)),
    );
    const items = snap.docs.map((document) => ({
      id: document.id,
      ...document.data(),
    }));

    return items.length ? items : fallback;
  } catch (error) {
    console.log(
      `Using local fallback for ${collectionName}:`,
      error?.message || error,
    );
    return fallback;
  }
};

const withLocalLessonAssets = (remoteLessons) =>
  remoteLessons.map((lesson) => {
    const localLesson = lessonItems.find(
      (item) => String(item.id) === String(lesson.id),
    );

    if (!localLesson) {
      return lesson;
    }

    return {
      ...localLesson,
      ...lesson,
      blocks: (lesson.blocks?.length ? lesson.blocks : localLesson.blocks)?.map(
        (block, index) => {
          const localBlock = localLesson.blocks?.[index] || {};

          return {
            ...block,
            audio: block.audio || localBlock.audio,
            audioKey: block.audioKey || localBlock.audioKey,
          };
        },
      ),
    };
  });

export const getLessonsContent = async () => lessonItems;

export const getAlphabetContent = async () => tarefaAlphabetItems;

export const getVocabularyContent = async () => loadVocabularyContent();
