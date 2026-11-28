import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, setDoc } from "firebase/firestore";

import { db } from "./firebase";
import { COLLECTIONS } from "./firestoreSchema";

const PROGRESS_PREFIX = "falaFolo.progress.";

export const XP_REWARDS = {
  lessonComplete: 15,
  exercisePartial: 5,
  exercisePerfect: 10,
  gameQuiz: 20,
  gameMemory: 30,
  gameSpeed: 25,
};

export const STREAK_MIN_DAILY_XP = 10;

const MISSION_POOL = [
  {
    id: "lesson",
    label: "Concluir 1 lição",
    type: "lesson",
    target: 1,
    reward: 10,
  },
  { id: "xp20", label: "Ganhar 20 XP", type: "xp", target: 20, reward: 8 },
  { id: "game", label: "Jogar 1 jogo", type: "game", target: 1, reward: 12 },
  {
    id: "exercise",
    label: "Acertar exercícios",
    type: "exercise",
    target: 3,
    reward: 10,
  },
  {
    id: "lesson2",
    label: "Concluir 2 lições",
    type: "lesson",
    target: 2,
    reward: 18,
  },
];

const getTodayKey = () => new Date().toISOString().slice(0, 10);

const getYesterdayKey = () => {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return date.toISOString().slice(0, 10);
};

const daysBetween = (fromDate, toDate) => {
  const from = new Date(`${fromDate}T00:00:00`);
  const to = new Date(`${toDate}T00:00:00`);
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
};

const pickDailyMissions = (dateKey) => {
  const seed = dateKey.split("-").reduce((sum, part) => sum + Number(part), 0);
  const shuffled = [...MISSION_POOL].sort((a, b) => {
    const aScore = (a.id.charCodeAt(0) + seed) % 17;
    const bScore = (b.id.charCodeAt(0) + seed) % 17;
    return aScore - bScore;
  });

  return shuffled.slice(0, 3).map((mission) => ({
    ...mission,
    progress: 0,
    completed: false,
    claimed: false,
  }));
};

export const defaultProgress = {
  xp: 0,
  streak: 0,
  dailyXp: 0,
  dailyDate: null,
  lastStreakDate: null,
  dailyCompletedLessons: 0,
  dailyGoalLessons: 1,
  completedLessons: [],
  lessonProgress: {},
  favoriteWords: [],
  dailyMissions: [],
  missionsDate: null,
  dailyStats: {
    lessons: 0,
    games: 0,
    exercises: 0,
    xp: 0,
  },
  lastActiveAt: null,
};

const storageKey = (userId) => `${PROGRESS_PREFIX}${userId}`;

const readLocalProgress = async (userId) => {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  return raw ? JSON.parse(raw) : null;
};

const writeLocalProgress = async (userId, progress) => {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(progress));
};

const syncRemoteProgress = async (userId, progress) => {
  if (!db) {
    console.log("Firebase not available for progress sync");
    return;
  }

  try {
    await setDoc(
      doc(db, COLLECTIONS.progress, userId),
      {
        ...progress,
        lastActiveAt: new Date().toISOString(),
      },
      { merge: true },
    );
  } catch (error) {
    console.log("Progress cloud sync skipped:", error?.message || error);
  }
};

const normalizeProgress = (progress) => {
  const today = getTodayKey();
  const base = { ...defaultProgress, ...(progress || {}) };

  if (base.missionsDate !== today) {
    base.dailyMissions = pickDailyMissions(today);
    base.missionsDate = today;
    base.dailyStats = { lessons: 0, games: 0, exercises: 0, xp: 0 };
  }

  if (base.dailyDate !== today) {
    base.dailyXp = 0;
    base.dailyCompletedLessons = 0;
    base.dailyDate = today;

    if (base.lastStreakDate && daysBetween(base.lastStreakDate, today) > 1) {
      base.streak = 0;
    }
  }

  return base;
};

const saveProgress = async (userId, progress) => {
  const normalized = normalizeProgress(progress);
  normalized.lastActiveAt = new Date().toISOString();
  await writeLocalProgress(userId, normalized);
  await syncRemoteProgress(userId, normalized);
  return normalized;
};

export const getUserProgress = async (userId) => {
  const local = await readLocalProgress(userId);
  let progress = normalizeProgress(local || defaultProgress);

  if (!db || !userId) {
    console.log("Firebase not available or no userId for getUserProgress");
    return progress;
  }

  try {
    const snap = await getDoc(doc(db, COLLECTIONS.progress, userId));
    if (snap.exists()) {
      const remote = normalizeProgress({ ...defaultProgress, ...snap.data() });
      if (!local || (remote.xp || 0) > (local.xp || 0)) {
        progress = remote;
        await writeLocalProgress(userId, progress);
      }
    }
  } catch (error) {
    console.log("Progress cloud load skipped:", error?.message || error);
  }

  return progress;
};

export const saveUserProgress = async (userId, progress) =>
  saveProgress(userId, progress);

export const saveLessonCheckpoint = async (
  userId,
  currentProgress,
  lessonId,
  checkpoint,
) => {
  if (!userId || !lessonId) return currentProgress || defaultProgress;

  const progress = normalizeProgress({
    ...defaultProgress,
    ...(currentProgress || {}),
  });
  progress.lessonProgress = {
    ...(progress.lessonProgress || {}),
    [lessonId]: checkpoint,
  };

  return saveProgress(userId, progress);
};

export const createInitialProgress = async (userId) => {
  const progress = normalizeProgress(defaultProgress);
  return saveProgress(userId, progress);
};

const updateMissionProgress = (progress, patch) => {
  const missions = (progress.dailyMissions || []).map((mission) => {
    const delta = patch[mission.type] || 0;
    if (!delta || mission.completed) return mission;

    const nextProgress = Math.min(
      mission.target,
      (mission.progress || 0) + delta,
    );
    return {
      ...mission,
      progress: nextProgress,
      completed: nextProgress >= mission.target,
    };
  });

  return missions;
};

const applyAutomaticMissionRewards = (progress, previousMissions = []) => {
  const previousCompleted = new Set(
    previousMissions.filter((mission) => mission.completed).map((mission) => mission.id),
  );
  const newRewards = (progress.dailyMissions || []).filter(
    (mission) => mission.completed && !mission.claimed && !previousCompleted.has(mission.id),
  );
  if (!newRewards.length) return 0;

  const rewardTotal = newRewards.reduce((sum, mission) => sum + (mission.reward || 0), 0);
  const rewardIds = new Set(newRewards.map((mission) => mission.id));
  progress.dailyMissions = progress.dailyMissions.map((mission) =>
    rewardIds.has(mission.id) ? { ...mission, claimed: true } : mission,
  );
  progress.xp = (progress.xp || 0) + rewardTotal;
  progress.dailyXp = (progress.dailyXp || 0) + rewardTotal;
  progress.dailyStats = {
    ...progress.dailyStats,
    xp: (progress.dailyStats?.xp || 0) + rewardTotal,
  };
  return rewardTotal;
};

const qualifiesForStreak = (progress) =>
  (progress.dailyStats?.lessons || 0) >= 1 ||
  (progress.dailyXp || 0) >= STREAK_MIN_DAILY_XP;

const applyStreak = (progress) => {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  if (!qualifiesForStreak(progress)) {
    return progress;
  }

  if (progress.lastStreakDate === today) {
    return progress;
  }

  let nextStreak = 1;
  if (progress.lastStreakDate === yesterday) {
    nextStreak = (progress.streak || 0) + 1;
  } else if (
    progress.lastStreakDate &&
    daysBetween(progress.lastStreakDate, today) === 1
  ) {
    nextStreak = (progress.streak || 0) + 1;
  }

  return {
    ...progress,
    streak: nextStreak,
    lastStreakDate: today,
  };
};

export const addXp = async (
  userId,
  currentProgress,
  amount,
  source = "generic",
) => {
  if (!amount || amount <= 0) return currentProgress || defaultProgress;

  const progress = normalizeProgress({
    ...defaultProgress,
    ...(currentProgress || {}),
  });
  const today = getTodayKey();

  progress.xp = (progress.xp || 0) + amount;
  progress.dailyXp = (progress.dailyXp || 0) + amount;
  progress.dailyDate = today;
  progress.dailyStats = {
    ...progress.dailyStats,
    xp: (progress.dailyStats?.xp || 0) + amount,
  };

  if (source === "exercise") {
    progress.dailyStats.exercises = (progress.dailyStats?.exercises || 0) + 1;
  }

  const previousMissions = progress.dailyMissions || [];
  progress.dailyMissions = updateMissionProgress(progress, { xp: amount });
  applyAutomaticMissionRewards(progress, previousMissions);
  const withStreak = applyStreak(progress);

  return saveProgress(userId, withStreak);
};

export const getExerciseXp = (accuracy) => {
  if (accuracy >= 100) return XP_REWARDS.exercisePerfect;
  if (accuracy >= 50) return XP_REWARDS.exercisePartial;
  return 0;
};

export const completeLesson = async (
  userId,
  currentProgress,
  lesson,
  exerciseAccuracy = 0,
) => {
  const progress = normalizeProgress({
    ...defaultProgress,
    ...(currentProgress || {}),
  });
  const lessonId = lesson.id;
  const alreadyCompleted = progress.completedLessons.includes(lessonId);
  const exerciseXp = alreadyCompleted ? 0 : getExerciseXp(exerciseAccuracy);
  const lessonXp = alreadyCompleted ? 0 : XP_REWARDS.lessonComplete;
  const totalXp = lessonXp + exerciseXp;
  const previousMissions = progress.dailyMissions || [];
  progress.lessonProgress = { ...(progress.lessonProgress || {}) };
  delete progress.lessonProgress[lessonId];

  if (!alreadyCompleted) {
    progress.completedLessons = [...progress.completedLessons, lessonId];
    progress.dailyCompletedLessons = (progress.dailyCompletedLessons || 0) + 1;
    progress.dailyStats = {
      ...progress.dailyStats,
      lessons: (progress.dailyStats?.lessons || 0) + 1,
    };
    progress.dailyMissions = updateMissionProgress(progress, { lesson: 1 });

    if (exerciseAccuracy >= 50) {
      progress.dailyMissions = updateMissionProgress(progress, { exercise: 1 });
    }
  }

  if (totalXp > 0) {
    progress.xp = (progress.xp || 0) + totalXp;
    progress.dailyXp = (progress.dailyXp || 0) + totalXp;
    progress.dailyDate = getTodayKey();
    progress.dailyStats = {
      ...progress.dailyStats,
      xp: (progress.dailyStats?.xp || 0) + totalXp,
    };
    progress.dailyMissions = updateMissionProgress(progress, { xp: totalXp });
  }

  applyAutomaticMissionRewards(progress, previousMissions);

  const withStreak = applyStreak(progress);
  return saveProgress(userId, withStreak);
};

export const completeGame = async (userId, currentProgress, gameId) => {
  const xpMap = {
    quiz: XP_REWARDS.gameQuiz,
    target: XP_REWARDS.gameQuiz,
    memory: XP_REWARDS.gameMemory,
    speed: XP_REWARDS.gameSpeed,
  };
  const amount = xpMap[gameId] || XP_REWARDS.gameQuiz;

  const progress = normalizeProgress({
    ...defaultProgress,
    ...(currentProgress || {}),
  });
  const previousMissions = progress.dailyMissions || [];
  progress.dailyStats = {
    ...progress.dailyStats,
    games: (progress.dailyStats?.games || 0) + 1,
  };
  progress.dailyMissions = updateMissionProgress(progress, { game: 1 });

  progress.xp = (progress.xp || 0) + amount;
  progress.dailyXp = (progress.dailyXp || 0) + amount;
  progress.dailyDate = getTodayKey();
  progress.dailyStats.xp = (progress.dailyStats?.xp || 0) + amount;
  progress.dailyMissions = updateMissionProgress(progress, { xp: amount });
  applyAutomaticMissionRewards(progress, previousMissions);

  const withStreak = applyStreak(progress);
  return saveProgress(userId, withStreak);
};

export const claimMissionReward = async (
  userId,
  currentProgress,
  missionId,
) => {
  const progress = normalizeProgress({
    ...defaultProgress,
    ...(currentProgress || {}),
  });
  const mission = (progress.dailyMissions || []).find(
    (item) => item.id === missionId,
  );

  if (!mission || !mission.completed || mission.claimed) {
    return progress;
  }

  progress.dailyMissions = progress.dailyMissions.map((item) =>
    item.id === missionId ? { ...item, claimed: true } : item,
  );

  progress.xp = (progress.xp || 0) + (mission.reward || 0);
  progress.dailyXp = (progress.dailyXp || 0) + (mission.reward || 0);
  progress.dailyStats.xp =
    (progress.dailyStats?.xp || 0) + (mission.reward || 0);

  const withStreak = applyStreak(progress);
  return saveProgress(userId, withStreak);
};
