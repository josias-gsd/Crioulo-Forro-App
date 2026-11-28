import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { dictionaryVocabularyWords } from "../data/dictionaryContent";
import { getLocalLessonAudio } from "../data/localLessonAudio";
import { playAudioAsync, stopCurrentAudioAsync } from "../services/audioService";
import { getWordAudioUrl } from "../services/cloudinaryService";
import {
  XP_REWARDS,
  completeLesson,
  getExerciseXp,
  saveLessonCheckpoint,
} from "../services/progressService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";
import { buildQuizOptions, createSeededRandom, shuffleArray } from "../utils/gameContent";

const LESSON_EXERCISE_COUNT = 6;

const cleanLessonText = (value) =>
  String(value || "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\([^)]*$/g, "")
    .trim();

const buildLessonSteps = (lesson, t) => {
  const phrases = (lesson.blocks?.filter((block) => block.type === "phrase") || []).map((phrase) => ({
    ...phrase,
    title: cleanLessonText(phrase.title),
    forro: cleanLessonText(phrase.forro),
    portuguese: cleanLessonText(phrase.portuguese),
    forroAlternates: (phrase.forroAlternates || []).map(cleanLessonText).filter(Boolean),
  }));
  const vocabularySteps = phrases.map((phrase) => ({
    type: "vocabulary",
    word: phrase.forro,
    translation: phrase.portuguese,
    alternates: phrase.forroAlternates || [],
    audio: phrase.audio,
    audioKey: phrase.audioKey,
  }));

  const random = createSeededRandom(Number(lesson.id) * 1009 + phrases.length);
  const exercisePhrases = shuffleArray(phrases, random).slice(
    0,
    Math.min(LESSON_EXERCISE_COUNT, phrases.length),
  );
  const optionPool = shuffleArray([
    ...phrases,
    ...dictionaryVocabularyWords.slice(0, 60),
  ], random);

  const exerciseSteps = exercisePhrases.map((phrase, index) => {
    const askForro = index % 2 === 0;
    const correctValue = askForro ? phrase.forro : phrase.portuguese;
    const mapper = askForro ? (item) => item.forro : (item) => item.portuguese;
    const { options, correctIndex } = buildQuizOptions(correctValue, optionPool, mapper, random);

    return {
      type: "choice",
      question: askForro
        ? t("lessonActive.translateToForro", { word: phrase.portuguese })
        : t("lessonActive.meaning", { word: phrase.forro }),
      options,
      correctAnswer: correctIndex,
    };
  });

  return [...vocabularySteps, ...exerciseSteps].filter(
    (step) => step.type === "vocabulary" || step.options?.length,
  );
};

export default function LessonActiveScreen({
  lesson,
  onBack,
  onComplete,
  profile,
  progress,
  onProgressUpdate,
  isFirstSession = false,
}) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [checked, setChecked] = useState(false);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [showCompletion, setShowCompletion] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState(1);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const checkpointRestored = useRef(false);
  const skipCheckpointSave = useRef(true);
  const nextStepTimer = useRef(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const steps = useMemo(() => buildLessonSteps(lesson, t), [lesson, t]);
  const totalSteps = steps.length || 1;
  const step = steps[currentStep] || {
    type: "vocabulary",
    word: lesson.title,
    translation: lesson.description,
  };
  const progressPercent = Math.round(((currentStep + 1) / totalSteps) * 100);
  const isCorrect = checked && selectedAnswer === step.correctAnswer;

  useEffect(() => {
    if (checkpointRestored.current || !progress) return;

    const checkpoint = progress.lessonProgress?.[lesson.id];
    if (checkpoint) {
      setCurrentStep(Math.min(checkpoint.currentStep || 0, Math.max(steps.length - 1, 0)));
      setCorrectAnswers(checkpoint.correctAnswers || 0);
    }
    skipCheckpointSave.current = true;
    checkpointRestored.current = true;
  }, [lesson.id, progress, steps.length]);

  const persistCheckpoint = () => {
    if (!profile?.uid || checkpointRestored.current === false || showCompletion) return;

    saveLessonCheckpoint(profile.uid, progressRef.current, lesson.id, {
      currentStep,
      correctAnswers,
      totalSteps,
      percent: Math.round(((currentStep + 1) / totalSteps) * 100),
      updatedAt: new Date().toISOString(),
    })
      .then((nextProgress) => onProgressUpdate?.(nextProgress))
      .catch((error) => console.log("Lesson checkpoint save failed:", error));
  };

  useEffect(() => {
    if (skipCheckpointSave.current) {
      skipCheckpointSave.current = false;
      return;
    }
    persistCheckpoint();
  }, [currentStep, correctAnswers]);

  const playAudioPreview = async (notify = true) => {
    const localAudio = getLocalLessonAudio(step.audioKey);
    const remoteAudio = getWordAudioUrl(step.audio, step.word);
    const audioSource = localAudio || remoteAudio;

    if (!audioSource) {
      console.log("Lesson audio source missing:", step.audioKey || step.audio || step.word);
      setIsPlayingAudio(false);
      if (notify) Alert.alert(t("audio.unavailable"));
      return;
    }

    setIsPlayingAudio(true);

    try {
      if (__DEV__ && typeof audioSource === "string") {
        console.log("Playing lesson audio:", audioSource);
      }
      const played = await playAudioAsync(audioSource, {
        rate: audioSpeed,
        onPlaybackStatusUpdate: (status) => {
          if (status?.didJustFinish || status?.error) {
            setIsPlayingAudio(false);
          }
        },
      });
      if (!played && notify) Alert.alert(t("audio.unavailable"));
    } catch (error) {
      console.log("Lesson audio playback skipped:", error?.message || error);
      setIsPlayingAudio(false);
      if (notify) Alert.alert(t("audio.unavailable"));
    }
  };

  useEffect(() => {
    if (step.type !== "vocabulary") return undefined;

    playAudioPreview(false);
    return () => {
      stopCurrentAudioAsync();
    };
  }, [currentStep, lesson?.id, step.type, audioSpeed]);

  useEffect(() => {
    return () => {
      if (nextStepTimer.current) clearTimeout(nextStepTimer.current);
      stopCurrentAudioAsync();
    };
  }, []);

  const resetAnswer = () => {
    setSelectedAnswer(null);
    setChecked(false);
  };

  const handleNext = () => {
    stopCurrentAudioAsync();
    if (currentStep < totalSteps - 1) {
      setCurrentStep((value) => value + 1);
      resetAnswer();
      return;
    }

    setShowCompletion(true);
  };

  const cycleSpeed = () => {
    setAudioSpeed((speed) => {
      if (speed === 1) return 0.75;
      if (speed === 0.75) return 0.5;
      return 1;
    });
  };

  const handleAnswer = (index) => {
    if (checked) return;

    setSelectedAnswer(index);

    if (index === step.correctAnswer) {
      setCorrectAnswers((value) => value + 1);
    }

    setChecked(true);

    if (nextStepTimer.current) clearTimeout(nextStepTimer.current);
    nextStepTimer.current = setTimeout(() => {
      nextStepTimer.current = null;
      handleNext();
    }, 650);
  };

  const handleFinish = async () => {
    if (isSaving) return;

    const exercises = steps.filter((item) => item.type === "choice").length || 1;
    const exerciseTotal = steps.filter((item) => item.type === "choice").length;
    const exerciseCorrect = Math.min(correctAnswers, exerciseTotal);
    const accuracy = exerciseTotal ? Math.round((exerciseCorrect / exerciseTotal) * 100) : 0;

    if (!profile?.uid) {
      onComplete(progress);
      return;
    }

    setIsSaving(true);

    try {
      const nextProgress = await completeLesson(profile.uid, progress, lesson, accuracy);
      onComplete(nextProgress);
    } catch (error) {
      console.log("Lesson completion failed:", error);
      onComplete(progress);
    } finally {
      setIsSaving(false);
    }
  };

  if (showCompletion) {
    const exerciseTotal = steps.filter((item) => item.type === "choice").length;
    const exerciseCorrect = Math.min(correctAnswers, exerciseTotal);
    const accuracy = exerciseTotal ? Math.round((exerciseCorrect / exerciseTotal) * 100) : 0;
    const alreadyCompleted = progress?.completedLessons?.includes(lesson.id);
    const exerciseXp = alreadyCompleted ? 0 : getExerciseXp(accuracy);
    const lessonXp = alreadyCompleted ? 0 : XP_REWARDS.lessonComplete;
    const totalXp = lessonXp + exerciseXp;
    const earnedStreak = isFirstSession ? Math.max(progress?.streak || 0, 1) : progress?.streak || 0;

    return (
      <View style={[styles.completionScreen, { backgroundColor: colors.background }]}>
        <View style={styles.completionBody}>
          <View style={styles.trophyCircle}>
            <Ionicons color={falaColors.white} name="trophy-outline" size={58} />
          </View>
          <Text style={[styles.completionTitle, { color: colors.text }]}>
            {isFirstSession ? "Parabéns pela primeira lição!" : t("lessonActive.congrats")}
          </Text>
          <Text style={[styles.completionText, { color: colors.muted }]}>
            {isFirstSession
              ? "Ganhaste XP e iniciaste o teu streak diário."
              : t("lessonActive.success")}
          </Text>

          <View style={styles.resultRow}>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>+{totalXp}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>XP</Text>
            </View>
            <View style={[styles.resultCard, accuracy === 100 ? styles.perfectResultCard : null, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>{accuracy}%</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>{t("lessonActive.accuracy")}</Text>
            </View>
            {(isFirstSession || earnedStreak > 0) ? (
              <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
                <Text style={[styles.resultValue, { color: colors.primary }]}>{earnedStreak}</Text>
                <Text style={[styles.resultLabel, { color: colors.muted }]}>Streak</Text>
              </View>
            ) : null}
          </View>

          <Pressable disabled={isSaving} onPress={handleFinish} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
            {isSaving ? <ActivityIndicator color={falaColors.white} /> : null}
            {!isSaving ? <Text style={styles.primaryButtonText}>{t("lessonActive.continue")}</Text> : null}
          </Pressable>
          <Pressable
            onPress={() => {
              setCurrentStep(0);
              setCorrectAnswers(0);
              setShowCompletion(false);
              resetAnswer();
            }}
            style={styles.secondaryButton}
          >
            <Text style={[styles.secondaryButtonText, { color: colors.muted }]}>{t("lessonActive.repeat")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.lessonHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => {
            stopCurrentAudioAsync();
            persistCheckpoint();
            onBack();
          }}
          style={styles.closeButton}
        >
          <Ionicons color={colors.muted} name="close" size={23} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.stepCount, { color: colors.text }]}>
            {currentStep + 1}/{totalSteps}
          </Text>
          <View style={[styles.progressTrack, { backgroundColor: colors.cardSoft }]}>
            <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${progressPercent}%` }]} />
          </View>
        </View>
        <View style={styles.closeButtonPlaceholder} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {step.type === "vocabulary" ? (
          <View style={styles.studyBlock}>
            <Pressable
              onPress={playAudioPreview}
              style={[
                styles.audioButton,
                isPlayingAudio && styles.audioButtonPlaying,
                sharedShadow,
              ]}
            >
              <Ionicons
                color={falaColors.white}
                name={isPlayingAudio ? "volume-high" : "play"}
                size={34}
              />
            </Pressable>

            <View style={[styles.wordCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.cardEyebrow, { color: colors.primary }]}>Forro</Text>
              <Text style={[styles.studyWord, { color: colors.text }]}>{step.word}</Text>
              {step.alternates?.length ? (
                <Text style={[styles.studyAlternate, { color: colors.muted }]}>
                  {step.alternates.join(" · ")}
                </Text>
              ) : null}
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <Text style={[styles.cardEyebrowMuted, { color: colors.muted }]}>Português</Text>
              <Text style={[styles.studyTranslation, { color: colors.muted }]}>{step.translation}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.exerciseBlock}>
            <Text style={[styles.exerciseBadge, { backgroundColor: colors.primarySoft, color: colors.primary }]}>{t("lessonActive.exercise")}</Text>
            <Text style={[styles.question, { color: colors.text }]}>{step.question}</Text>

            <View style={styles.options}>
              {step.options.map((option, index) => {
                const selected = selectedAnswer === index;
                const correct = checked && index === step.correctAnswer;
                const wrong = checked && selected && index !== step.correctAnswer;

                return (
                  <Pressable
                    key={`${option}-${index}`}
                    disabled={checked}
                    onPress={() => handleAnswer(index)}
                    style={[
                      styles.option,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      selected && styles.selectedOption,
                      correct && styles.correctOption,
                      wrong && styles.wrongOption,
                    ]}
                  >
                    <View style={[styles.optionIndex, { backgroundColor: selected ? colors.primary : colors.cardSoft }]}>
                      <Text style={[styles.optionIndexText, { color: selected ? falaColors.white : colors.muted }]}>
                        {String.fromCharCode(65 + index)}
                      </Text>
                    </View>
                    <Text style={[styles.optionText, { color: colors.text }]}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>

            {checked ? (
              <View style={[styles.feedback, isCorrect ? styles.goodFeedback : styles.badFeedback]}>
                <Text style={[styles.feedbackText, isCorrect ? styles.goodText : styles.badText]}>
                  {isCorrect ? t("lessonActive.correct") : t("lessonActive.wrong")}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.card }]}>
        <Pressable
          disabled={currentStep === 0}
          onPress={() => {
            setCurrentStep((value) => Math.max(0, value - 1));
            resetAnswer();
          }}
          style={[styles.navButton, { backgroundColor: colors.card, borderColor: colors.border }, currentStep === 0 && styles.disabledButton]}
        >
          <Ionicons color={colors.primary} name="chevron-back" size={23} />
        </Pressable>

        <Pressable onPress={cycleSpeed} style={[styles.speedButton, { backgroundColor: colors.cardSoft, borderColor: colors.border }]}>
          <Ionicons color={colors.muted} name="volume-medium-outline" size={18} />
          <Text style={[styles.speedText, { color: colors.muted }]}>{audioSpeed}x</Text>
        </Pressable>

        <Pressable
          disabled={step.type !== "vocabulary" && !checked}
          onPress={handleNext}
          style={[
            styles.navButton,
            styles.forwardButton,
            { backgroundColor: colors.primary, borderColor: colors.primary },
            step.type !== "vocabulary" && !checked && styles.disabledButton,
          ]}
        >
          <Ionicons color={falaColors.white} name="chevron-forward" size={24} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  lessonHeader: {
    alignItems: "center",
    backgroundColor: falaColors.white,
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    paddingBottom: Platform.OS === "android" ? 28 : 14,
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  closeButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  closeButtonPlaceholder: {
    width: 36,
  },
  headerCenter: {
    flex: 1,
  },
  stepCount: {
    color: falaColors.text,
    fontSize: 13,
    fontWeight: "900",
    marginBottom: 7,
    textAlign: "center",
  },
  progressTrack: {
    backgroundColor: falaColors.cardSoft,
    borderRadius: 999,
    height: 7,
    overflow: "hidden",
  },
  progressFill: {
    backgroundColor: falaColors.primary,
    height: "100%",
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 18,
    paddingBottom: 110,
  },
  studyBlock: {
    alignItems: "center",
  },
  audioButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 44,
    height: 88,
    justifyContent: "center",
    marginBottom: 24,
    width: 88,
  },
  audioButtonPlaying: {
    transform: [{ scale: 1.06 }],
  },
  wordCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 22,
    borderWidth: 1,
    padding: 26,
    width: "100%",
  },
  cardEyebrow: {
    color: falaColors.primary,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  cardEyebrowMuted: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  studyWord: {
    color: falaColors.text,
    fontSize: 32,
    fontWeight: "900",
    marginTop: 8,
    textAlign: "center",
  },
  studyAlternate: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 6,
    opacity: 0.65,
    textAlign: "center",
  },
  studyTranslation: {
    color: falaColors.muted,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 8,
    textAlign: "center",
  },
  divider: {
    backgroundColor: falaColors.border,
    height: 1,
    marginVertical: 18,
    width: 64,
  },
  exerciseBlock: {
    flex: 1,
  },
  exerciseBadge: {
    alignSelf: "flex-start",
    backgroundColor: falaColors.primarySoft,
    borderRadius: 999,
    color: falaColors.primary,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 10,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  question: {
    color: falaColors.text,
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 28,
    marginBottom: 18,
  },
  options: {
    gap: 11,
  },
  option: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 16,
    borderWidth: 2,
    flexDirection: "row",
    gap: 12,
    padding: 13,
  },
  selectedOption: {
    backgroundColor: falaColors.primarySoft,
    borderColor: falaColors.primary,
  },
  correctOption: {
    backgroundColor: "#E6F7EE",
    borderColor: "#16A34A",
  },
  wrongOption: {
    backgroundColor: "#FEE2E2",
    borderColor: "#EF4444",
  },
  optionIndex: {
    alignItems: "center",
    backgroundColor: falaColors.cardSoft,
    borderRadius: 12,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  selectedIndex: {
    backgroundColor: falaColors.primary,
  },
  optionIndexText: {
    color: falaColors.muted,
    fontWeight: "900",
  },
  selectedIndexText: {
    color: falaColors.white,
  },
  optionText: {
    color: falaColors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
  },
  feedback: {
    borderRadius: 15,
    marginTop: 14,
    padding: 13,
  },
  goodFeedback: {
    backgroundColor: "#E6F7EE",
  },
  badFeedback: {
    backgroundColor: "#FEE2E2",
  },
  feedbackText: {
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
  },
  goodText: {
    color: "#15803D",
  },
  badText: {
    color: "#B91C1C",
  },
  footer: {
    alignItems: "center",
    backgroundColor: falaColors.white,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    left: 0,
    paddingBottom: Platform.OS === "android" ? 18 : 14,
    paddingHorizontal: 24,
    paddingTop: 14,
    position: "absolute",
    right: 0,
  },
  navButton: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 31,
    borderWidth: 1,
    height: 62,
    justifyContent: "center",
    width: 62,
  },
  forwardButton: {
    backgroundColor: falaColors.primary,
    borderColor: falaColors.primary,
  },
  speedButton: {
    alignItems: "center",
    backgroundColor: falaColors.cardSoft,
    borderColor: falaColors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 2,
    height: 42,
    justifyContent: "center",
    minWidth: 74,
    paddingHorizontal: 10,
  },
  speedText: {
    color: falaColors.muted,
    fontSize: 13,
    fontWeight: "900",
  },
  disabledButton: {
    opacity: 0.45,
  },
  completionScreen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  completionBody: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  trophyCircle: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 58,
    height: 116,
    justifyContent: "center",
    marginBottom: 24,
    width: 116,
  },
  completionTitle: {
    color: falaColors.text,
    fontSize: 31,
    fontWeight: "900",
    textAlign: "center",
  },
  completionText: {
    color: falaColors.muted,
    fontSize: 15,
    marginTop: 6,
    textAlign: "center",
  },
  resultRow: {
    alignItems: "stretch",
    flexDirection: "row",
    gap: 14,
    justifyContent: "center",
    marginVertical: 28,
    width: "100%",
  },
  resultCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderRadius: 18,
    flex: 1,
    minWidth: 88,
    padding: 18,
  },
  perfectResultCard: {
    borderColor: falaColors.primary,
    borderWidth: 2,
  },
  resultValue: {
    color: falaColors.primary,
    fontSize: 25,
    fontWeight: "900",
  },
  resultLabel: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 4,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 18,
    justifyContent: "center",
    minHeight: 56,
    width: "100%",
  },
  primaryButtonText: {
    color: falaColors.white,
    fontSize: 17,
    fontWeight: "900",
  },
  secondaryButton: {
    marginTop: 14,
    padding: 12,
  },
  secondaryButtonText: {
    color: falaColors.muted,
    fontWeight: "900",
  },
});
