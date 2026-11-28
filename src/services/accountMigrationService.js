import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  createInitialProgress,
  getUserProgress,
  saveUserProgress,
} from "./progressService";
import { saveUser } from "./userService";

const PROFILE_KEY = "falaFolo.profile";

/**
 * Preserva progresso e perfil quando o utilizador passa de anónimo/offline
 * para conta email/Google (incluindo quando o UID muda).
 */
export const migrateAccountData = async (previousProfile, nextUser, loginTipo) => {
  const oldUid = previousProfile?.uid;
  const newUid = nextUser?.uid;
  if (!newUid) return previousProfile || null;

  const oldProgress = oldUid ? await getUserProgress(oldUid) : null;
  let newProgress = await getUserProgress(newUid);

  if (!oldUid || oldUid === newUid) {
    const hasSavedProgress = newProgress?.lastActiveAt;
    if (!hasSavedProgress) {
      newProgress = await createInitialProgress(newUid);
    }
  }

  const mergedProgress = oldUid && oldUid !== newUid && oldProgress
    ? {
        ...newProgress,
        xp: Math.max(newProgress.xp || 0, oldProgress.xp || 0),
        streak: Math.max(newProgress.streak || 0, oldProgress.streak || 0),
        completedLessons: [
          ...new Set([
            ...(newProgress.completedLessons || []),
            ...(oldProgress.completedLessons || []),
          ]),
        ],
        favoriteWords: [
          ...new Set([
            ...(newProgress.favoriteWords || []),
            ...(oldProgress.favoriteWords || []),
          ]),
        ],
        dailyXp: Math.max(newProgress.dailyXp || 0, oldProgress.dailyXp || 0),
        dailyStats: {
          lessons: Math.max(newProgress.dailyStats?.lessons || 0, oldProgress.dailyStats?.lessons || 0),
          games: Math.max(newProgress.dailyStats?.games || 0, oldProgress.dailyStats?.games || 0),
          exercises: Math.max(newProgress.dailyStats?.exercises || 0, oldProgress.dailyStats?.exercises || 0),
          xp: Math.max(newProgress.dailyStats?.xp || 0, oldProgress.dailyStats?.xp || 0),
        },
        lastStreakDate: newProgress.lastStreakDate || oldProgress.lastStreakDate,
      }
    : oldProgress || newProgress;

  if (mergedProgress) {
    await saveUserProgress(newUid, mergedProgress);
  }

  const nextProfile = {
    ...previousProfile,
    uid: newUid,
    email: nextUser.email || previousProfile?.email || "",
    nome: previousProfile?.nome || nextUser.displayName || "",
    foto: previousProfile?.foto || nextUser.photoURL || null,
    loginTipo,
    isOffline: false,
    isReturning: true,
    isFirstSession: false,
    emailVerified: Boolean(nextUser.emailVerified),
    atualizadoEm: new Date().toISOString(),
  };

  await saveUser(newUid, nextProfile);
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));

  return { profile: nextProfile, progress: mergedProgress };
};
