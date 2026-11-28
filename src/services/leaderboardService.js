import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from "firebase/firestore";

import { db } from "./firebase";
import { COLLECTIONS } from "./firestoreSchema";
import { defaultProgress } from "./progressService";
import { isAllowedAppUser } from "./userService";

export const getLeaderboard = async (currentUserId, currentProfile = null) => {
  if (!db) {
    return currentProfile?.uid
      ? [{ rank: 1, uid: currentProfile.uid, name: currentProfile.nome || "Utilizador", photo: currentProfile.foto || null, xp: 0, streak: 0, isYou: true }]
      : [];
  }

  try {
    const progressQuery = query(
      collection(db, COLLECTIONS.progress),
      orderBy("xp", "desc"),
      limit(50),
    );
    const progressSnap = await getDocs(progressQuery);
    const ranking = [];

    for (const progressDoc of progressSnap.docs) {
      const userSnap = await getDoc(doc(db, COLLECTIONS.users, progressDoc.id));
      const user = userSnap.exists()
        ? { uid: userSnap.id, ...userSnap.data() }
        : null;
      if (!isAllowedAppUser(user)) continue;

      const progress = { ...defaultProgress, ...progressDoc.data() };
      ranking.push({
        rank: ranking.length + 1,
        uid: progressDoc.id,
        name: user.nome || "Utilizador",
        photo: user.foto || null,
        xp: progress.xp || 0,
        streak: progress.streak || 0,
        isYou: progressDoc.id === currentUserId,
      });
    }

    if (currentProfile?.uid && !ranking.some((item) => item.uid === currentProfile.uid)) {
      ranking.push({
        rank: ranking.length + 1,
        uid: currentProfile.uid,
        name: currentProfile.nome || "Utilizador",
        photo: currentProfile.foto || null,
        xp: currentProfile.xp || 0,
        streak: currentProfile.streak || 0,
        isYou: true,
      });
    }

    return ranking.map((user, index) => ({ ...user, rank: index + 1 }));
  } catch (error) {
    console.log("getLeaderboard error:", error?.message);
    return currentProfile?.uid
      ? [{ rank: 1, uid: currentProfile.uid, name: currentProfile.nome || "Utilizador", photo: currentProfile.foto || null, xp: 0, streak: 0, isYou: true }]
      : [];
  }
};
