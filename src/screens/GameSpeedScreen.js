import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { dictionaryVocabularyWords } from "../data/dictionaryContent";
import { XP_REWARDS } from "../services/progressService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

import { buildQuizOptions, getPlayableVocabularyWords, pickRandomItems } from "../utils/gameContent";

const SPEED_QUESTION_LIMIT = 18;

const buildQuestions = () => {
  const words = getPlayableVocabularyWords(dictionaryVocabularyWords);
  const selected = pickRandomItems(words, SPEED_QUESTION_LIMIT);

  return selected.map((word) => {
    const { options } = buildQuizOptions(word.portuguese, words, (item) => item.portuguese);
    return {
      word: word.forro,
      correct: word.portuguese,
      options,
    };
  });
};

export default function GameSpeedScreen({ onBack, onComplete }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [sessionKey, setSessionKey] = useState(0);
  const questions = useMemo(() => buildQuestions(), [sessionKey]);
  const [started, setStarted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [showResults, setShowResults] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [answerSummary, setAnswerSummary] = useState([]);
  const nextQuestionTimer = useRef(null);
  const question = questions[currentQuestion % Math.max(questions.length, 1)] || {
    word: "Forro",
    correct: t("translator.portuguese"),
    options: [t("translator.portuguese")],
  };

  useEffect(() => {
    if (!started || showResults) return undefined;

    const timer = setInterval(() => {
      setTimeLeft((value) => {
        if (value <= 1) {
          setShowResults(true);
          return 0;
        }

        return value - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      if (nextQuestionTimer.current) {
        clearTimeout(nextQuestionTimer.current);
        nextQuestionTimer.current = null;
      }
    };
  }, [started, showResults]);

  const startGame = () => {
    setSessionKey((value) => value + 1);
    setStarted(true);
    setTimeLeft(60);
    setCurrentQuestion(0);
    setScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setFeedback(null);
    setShowResults(false);
    setShowSummary(false);
    setAnswerSummary([]);
  };

  const handleAnswer = (answer) => {
    if (feedback || showResults) return;

    const correct = answer === question.correct;
    setAnswerSummary((current) => [
      ...current,
      { word: question.word, selected: answer, correct: question.correct, isCorrect: correct },
    ]);

    if (correct) {
      setScore((value) => value + 100 + Math.floor(timeLeft / 2));
      setCorrectCount((value) => value + 1);
      setFeedback("correct");
    } else {
      setWrongCount((value) => value + 1);
      setFeedback("wrong");
    }

    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
    nextQuestionTimer.current = setTimeout(() => {
      nextQuestionTimer.current = null;
      setFeedback(null);
      setCurrentQuestion((value) => value + 1);
    }, 350);
  };

  if (!started) {
    return (
      <View style={[styles.introScreen, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <Pressable onPress={onBack} style={styles.iconButton}>
            <Ionicons color={colors.muted} name="close" size={23} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t("speed.title")}</Text>
          <View style={styles.iconButton} />
        </View>

        <View style={styles.introBody}>
          <View style={styles.speedCircle}>
            <Ionicons color={falaColors.white} name="time-outline" size={54} />
          </View>
          <Text style={[styles.introTitle, { color: colors.text }]}>{t("speed.title")}</Text>
          <Text style={[styles.introText, { color: colors.muted }]}>{t("speed.intro")}</Text>

          <View style={[styles.tipCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.tipTitle, { color: colors.text }]}>{t("speed.howToPlay")}</Text>
            <Text style={[styles.tipText, { color: colors.muted }]}>{t("speed.howToPlayText")}</Text>
          </View>

          <Pressable onPress={startGame} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{t("speed.start")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (showResults) {
    return (
      <View style={[styles.introScreen, { backgroundColor: colors.background }]}>
        <View style={styles.introBody}>
          <View style={styles.speedCircle}>
            <Ionicons color={falaColors.white} name="trophy-outline" size={58} />
          </View>
          <Text style={[styles.introTitle, { color: colors.text }]}>{t("speed.timeUp")}</Text>
          <Text style={[styles.introText, { color: colors.muted }]}>{t("speed.goodSpeed")}</Text>

          <View style={styles.resultRow}>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>+{XP_REWARDS.gameSpeed}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>XP</Text>
            </View>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>{correctCount}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>{t("game.correct")}</Text>
            </View>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>{wrongCount}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>{t("game.wrong")}</Text>
            </View>
          </View>

          <Pressable onPress={() => setShowSummary((value) => !value)} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>{showSummary ? t("target.hideSummary") : t("target.summary")}</Text>
          </Pressable>
          <Modal transparent visible={showSummary} onRequestClose={() => setShowSummary(false)}>
            <Pressable onPress={() => setShowSummary(false)} style={styles.summaryOverlay}>
              <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.summaryModal, { backgroundColor: colors.card }]}>
                <View style={styles.summaryHeader}>
                  <Text style={[styles.summaryTitle, { color: colors.text }]}>{t("target.summary")}</Text>
                  <Pressable onPress={() => setShowSummary(false)}>
                    <Ionicons color={colors.muted} name="close" size={22} />
                  </Pressable>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {answerSummary.map((answer, index) => (
                    <View key={`${answer.word}-${index}`} style={styles.summaryItem}>
                      <Text style={[styles.summaryWord, { color: colors.text }]}>{answer.word}</Text>
                      <Text style={[styles.summaryAnswer, { color: answer.isCorrect ? "#16A34A" : "#DC2626" }]}>
                        {answer.isCorrect ? "[OK] " : "[X] "}{answer.selected}
                      </Text>
                      {!answer.isCorrect ? (
                        <Text style={[styles.summaryCorrection, { color: colors.muted }]}>{t("target.correction")}: {answer.correct}</Text>
                      ) : null}
                    </View>
                  ))}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>

          <Pressable onPress={() => onComplete("speed")} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{t("game.continue")}</Text>
          </Pressable>
          <Pressable onPress={startGame} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>{t("game.playAgain")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }, feedback === "correct" && styles.correctBg, feedback === "wrong" && styles.wrongBg]}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable onPress={onBack} style={styles.iconButton}>
          <Ionicons color={colors.muted} name="close" size={23} />
        </Pressable>
        <View style={[styles.timePill, timeLeft <= 10 && styles.dangerPill]}>
          <Ionicons color={timeLeft <= 10 ? "#DC2626" : "#2563EB"} name="time-outline" size={17} />
          <Text style={[styles.timeText, timeLeft <= 10 && styles.dangerText]}>{timeLeft}s</Text>
        </View>
        <View style={styles.scorePill}>
          <Text style={styles.scoreText}>{score}</Text>
        </View>
      </View>

      <View style={styles.speedStats}>
        <View style={styles.speedStat}>
          <Text style={styles.goodStat}>{correctCount}</Text>
          <Text style={[styles.speedStatLabel, { color: colors.muted }]}>{t("game.correct")}</Text>
        </View>
        <View style={styles.speedStat}>
          <Text style={styles.badStat}>{wrongCount}</Text>
          <Text style={[styles.speedStatLabel, { color: colors.muted }]}>{t("game.wrong")}</Text>
        </View>
      </View>

      <View style={styles.playBody}>
        <View style={[styles.wordCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={styles.wordEyebrow}>Forro</Text>
          <Text style={[styles.word, { color: colors.text }]}>{question.word}</Text>
        </View>
        <Text style={[styles.prompt, { color: colors.muted }]}>{t("speed.prompt")}</Text>

        <View style={styles.optionsGrid}>
          {question.options.map((option, index) => (
            <Pressable key={`${option}-${index}`} onPress={() => handleAnswer(option)} style={[styles.option, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.optionText, { color: colors.text }]}>{option}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  correctBg: {
    backgroundColor: "#ECFDF5",
  },
  wrongBg: {
    backgroundColor: "#FEF2F2",
  },
  introScreen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  header: {
    alignItems: "center",
    backgroundColor: falaColors.white,
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 14,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  headerTitle: {
    color: falaColors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  introBody: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  speedCircle: {
    alignItems: "center",
    backgroundColor: "#2563EB",
    borderRadius: 54,
    height: 108,
    justifyContent: "center",
    marginBottom: 22,
    width: 108,
  },
  introTitle: {
    color: falaColors.text,
    fontSize: 27,
    fontWeight: "900",
  },
  introText: {
    color: falaColors.muted,
    lineHeight: 21,
    marginTop: 7,
    textAlign: "center",
  },
  tipCard: {
    backgroundColor: falaColors.card,
    borderRadius: 20,
    marginVertical: 26,
    padding: 18,
    width: "100%",
  },
  tipTitle: {
    color: falaColors.text,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 8,
  },
  tipText: {
    color: falaColors.muted,
    lineHeight: 21,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 18,
    minHeight: 56,
    justifyContent: "center",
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
  timePill: {
    alignItems: "center",
    backgroundColor: "#DBEAFE",
    borderRadius: 999,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dangerPill: {
    backgroundColor: "#FEE2E2",
  },
  timeText: {
    color: "#2563EB",
    fontWeight: "900",
  },
  dangerText: {
    color: "#DC2626",
  },
  scorePill: {
    backgroundColor: "#FEF3C7",
    borderRadius: 999,
    minWidth: 48,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  scoreText: {
    color: "#92400E",
    fontWeight: "900",
    textAlign: "center",
  },
  speedStats: {
    flexDirection: "row",
    gap: 42,
    justifyContent: "center",
    paddingVertical: 18,
  },
  speedStat: {
    alignItems: "center",
  },
  goodStat: {
    color: "#16A34A",
    fontSize: 27,
    fontWeight: "900",
  },
  badStat: {
    color: "#EF4444",
    fontSize: 27,
    fontWeight: "900",
  },
  speedStatLabel: {
    color: falaColors.muted,
    fontSize: 12,
  },
  playBody: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 18,
  },
  wordCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderRadius: 22,
    marginBottom: 22,
    paddingHorizontal: 38,
    paddingVertical: 28,
  },
  wordEyebrow: {
    color: "#2563EB",
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  word: {
    color: falaColors.text,
    fontSize: 32,
    fontWeight: "900",
    marginTop: 7,
    textAlign: "center",
  },
  prompt: {
    color: falaColors.muted,
    marginBottom: 14,
  },
  optionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    width: "100%",
  },
  option: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: "center",
    minHeight: 64,
    padding: 12,
    width: "48%",
  },
  optionText: {
    color: falaColors.text,
    fontWeight: "900",
    textAlign: "center",
  },
  resultRow: {
    flexDirection: "row",
    gap: 10,
    marginVertical: 28,
    width: "100%",
  },
  resultCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderRadius: 18,
    flex: 1,
    padding: 14,
  },
  resultValue: {
    color: falaColors.primary,
    fontSize: 22,
    fontWeight: "900",
  },
  resultLabel: {
    color: falaColors.muted,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 5,
  },
  summary: {
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 14,
    padding: 14,
    width: "100%",
  },
  summaryOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.48)",
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  summaryModal: {
    borderRadius: 24,
    maxHeight: "78%",
    padding: 18,
    width: "100%",
  },
  summaryHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: "900",
  },
  summaryItem: {
    borderBottomColor: "rgba(148, 163, 184, 0.2)",
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  summaryWord: {
    fontSize: 15,
    fontWeight: "900",
    textAlign: "center",
  },
  summaryAnswer: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 4,
    textAlign: "center",
  },
  summaryCorrection: {
    fontSize: 13,
    marginTop: 3,
    textAlign: "center",
  },
});
