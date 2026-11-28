import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { dictionaryVocabularyWords } from "../data/dictionaryContent";
import { XP_REWARDS } from "../services/progressService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";
import { buildQuizOptions, getPlayableVocabularyWords, pickRandomItems } from "../utils/gameContent";

const QUIZ_QUESTION_LIMIT = 15;

const buildQuestions = (t) => {
  const words = getPlayableVocabularyWords(dictionaryVocabularyWords);
  const selected = pickRandomItems(words, QUIZ_QUESTION_LIMIT);

  return selected.map((word) => {
    const correctValue = word.portuguese;
    const mapper = (item) => item.portuguese;
    const { options, correctIndex } = buildQuizOptions(correctValue, words, mapper);

    return {
      word: word.forro,
      options,
      correct: correctIndex,
      correctValue,
    };
  });
};

export default function GameQuizScreen({ onBack, onComplete }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [sessionKey, setSessionKey] = useState(0);
  const questions = useMemo(() => buildQuestions(t), [t, sessionKey]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [showResults, setShowResults] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [answers, setAnswers] = useState([]);
  const nextQuestionTimer = useRef(null);
  const question = questions[currentQuestion] || {
    word: t("quiz.empty"),
    options: ["OK"],
    correct: 0,
    correctValue: "OK",
  };
  const progress = Math.round(((currentQuestion + 1) / Math.max(questions.length, 1)) * 100);

  const nextQuestion = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion((value) => value + 1);
      setSelectedAnswer(null);
      setIsAnswered(false);
      setTimeLeft(15);
      return;
    }

    setShowResults(true);
  };

  useEffect(() => {
    if (isAnswered || showResults) return undefined;

    const timer = setInterval(() => {
      setTimeLeft((value) => {
        if (value <= 1) {
          setAnswers((current) => [
            ...current,
            {
              word: question.word,
              selected: null,
              correct: question.correctValue,
              isCorrect: false,
            },
          ]);
          setIsAnswered(true);
          setStreak(0);
          nextQuestionTimer.current = setTimeout(nextQuestion, 700);
          return 15;
        }

        return value - 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [currentQuestion, isAnswered, showResults]);

  useEffect(() => () => {
    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
  }, []);

  const handleAnswer = (index) => {
    if (isAnswered) return;

    setSelectedAnswer(index);
    setIsAnswered(true);
    setAnswers((current) => [
      ...current,
      {
        word: question.word,
        selected: question.options[index],
        correct: question.correctValue,
        isCorrect: index === question.correct,
      },
    ]);

    if (index === question.correct) {
      setScore((value) => value + 100 + timeLeft * 5 + streak * 20);
      setStreak((value) => value + 1);
      setCorrectCount((value) => value + 1);
    } else {
      setStreak(0);
    }

    if (nextQuestionTimer.current) clearTimeout(nextQuestionTimer.current);
    nextQuestionTimer.current = setTimeout(nextQuestion, 900);
  };

  const restart = () => {
    if (nextQuestionTimer.current) {
      clearTimeout(nextQuestionTimer.current);
      nextQuestionTimer.current = null;
    }
    setSessionKey((value) => value + 1);
    setCurrentQuestion(0);
    setSelectedAnswer(null);
    setIsAnswered(false);
    setScore(0);
    setStreak(0);
    setTimeLeft(15);
    setShowResults(false);
    setShowSummary(false);
    setCorrectCount(0);
    setAnswers([]);
  };

  if (showResults) {
    return (
      <View style={[styles.resultScreen, { backgroundColor: colors.background }]}>
        <ScrollView contentContainerStyle={styles.resultBody} showsVerticalScrollIndicator={false}>
          <View style={styles.quizCircle}>
            <Ionicons color={falaColors.white} name="trophy-outline" size={58} />
          </View>
          <Text style={[styles.resultTitle, { color: colors.text }]}>{t("target.complete")}</Text>
          <Text style={[styles.resultSubtitle, { color: colors.muted }]}>{t("target.goodWork")}</Text>

          <View style={styles.resultRow}>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>+{XP_REWARDS.gameQuiz}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>XP</Text>
            </View>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>{correctCount}/{questions.length}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>{t("game.correct")}</Text>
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
                  {answers.map((answer, index) => (
                    <View key={`${answer.word}-${index}`} style={styles.summaryItem}>
                      <Text style={[styles.summaryWord, { color: colors.text }]}>{answer.word}</Text>
                      <Text style={[styles.summaryAnswer, { color: answer.isCorrect ? "#16A34A" : "#DC2626" }]}>
                        {answer.isCorrect ? "[OK] " : "[X] "}{answer.selected || t("target.noAnswer")}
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

          <Pressable onPress={() => onComplete("target")} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{t("game.continue")}</Text>
          </Pressable>
          <Pressable onPress={restart} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>{t("game.playAgain")}</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.card }]}>
        <Pressable onPress={onBack} style={styles.iconButton}>
          <Ionicons color={colors.muted} name="close" size={23} />
        </Pressable>
        <View style={styles.scorePill}>
          <Ionicons color={falaColors.accent} name="star" size={16} />
          <Text style={styles.scoreText}>{score}</Text>
        </View>
        <Text style={[styles.counter, { color: colors.text }]}>{currentQuestion + 1}/{questions.length}</Text>
      </View>
      <View style={[styles.progressTrack, { backgroundColor: colors.cardSoft }]}>
        <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${progress}%` }]} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.timerPill, timeLeft <= 5 && styles.dangerTimer]}>
          <Ionicons color={timeLeft <= 5 ? "#DC2626" : falaColors.muted} name="time-outline" size={18} />
          <Text style={[styles.timerText, timeLeft <= 5 && styles.dangerText]}>{timeLeft}s</Text>
        </View>

        <View style={[styles.questionCard, sharedShadow, { backgroundColor: colors.card }]}>
          <Text style={[styles.question, { color: colors.text }]}>{t("target.prompt")}</Text>
          <Text style={[styles.word, { color: colors.primary }]}>{question.word}</Text>
        </View>

        <View style={styles.options}>
          {question.options.map((option, index) => {
            const showCorrect = isAnswered && index === question.correct;
            const showWrong = isAnswered && selectedAnswer === index && index !== question.correct;

            return (
              <Pressable
                key={`${option}-${index}`}
                disabled={isAnswered}
                onPress={() => handleAnswer(index)}
                style={[styles.option, { backgroundColor: colors.card, borderColor: colors.border }, showCorrect && styles.correctOption, showWrong && styles.wrongOption]}
              >
                <View style={[styles.optionIndex, showCorrect && styles.correctIndex, showWrong && styles.wrongIndex]}>
                  <Text style={styles.optionIndexText}>{String.fromCharCode(65 + index)}</Text>
                </View>
                <Text style={[styles.optionText, { color: colors.text }]}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  header: {
    alignItems: "center",
    backgroundColor: falaColors.white,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  scorePill: {
    alignItems: "center",
    backgroundColor: "#FEF3C7",
    borderRadius: 999,
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  scoreText: {
    color: "#92400E",
    fontWeight: "900",
  },
  counter: {
    color: falaColors.muted,
    fontWeight: "900",
    width: 44,
    textAlign: "right",
  },
  progressTrack: {
    backgroundColor: falaColors.cardSoft,
    height: 6,
  },
  progressFill: {
    backgroundColor: falaColors.primary,
    height: "100%",
  },
  content: {
    padding: 18,
    paddingBottom: 34,
  },
  timerPill: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: falaColors.cardSoft,
    borderRadius: 999,
    flexDirection: "row",
    gap: 7,
    marginBottom: 18,
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  dangerTimer: {
    backgroundColor: "#FEE2E2",
  },
  timerText: {
    color: falaColors.muted,
    fontSize: 18,
    fontWeight: "900",
  },
  dangerText: {
    color: "#DC2626",
  },
  questionCard: {
    backgroundColor: falaColors.card,
    borderRadius: 22,
    marginBottom: 18,
    padding: 24,
  },
  question: {
    color: falaColors.text,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 28,
    textAlign: "center",
  },
  word: {
    color: falaColors.primary,
    fontSize: 30,
    fontWeight: "900",
    marginTop: 10,
    textAlign: "center",
  },
  options: {
    gap: 12,
  },
  option: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 17,
    borderWidth: 2,
    flexDirection: "row",
    gap: 12,
    padding: 14,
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
    borderRadius: 13,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  correctIndex: {
    backgroundColor: "#16A34A",
  },
  wrongIndex: {
    backgroundColor: "#EF4444",
  },
  optionIndexText: {
    color: falaColors.text,
    fontWeight: "900",
  },
  optionText: {
    color: falaColors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
  },
  resultScreen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  resultBody: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  quizCircle: {
    alignItems: "center",
    backgroundColor: falaColors.accent,
    borderRadius: 58,
    height: 116,
    justifyContent: "center",
    marginBottom: 24,
    width: 116,
  },
  resultTitle: {
    color: falaColors.text,
    fontSize: 29,
    fontWeight: "900",
  },
  resultSubtitle: {
    color: falaColors.muted,
    marginTop: 6,
  },
  resultRow: {
    flexDirection: "row",
    gap: 14,
    marginVertical: 28,
    width: "100%",
  },
  resultCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderRadius: 18,
    flex: 1,
    padding: 18,
  },
  resultValue: {
    color: falaColors.primary,
    fontSize: 24,
    fontWeight: "900",
  },
  resultLabel: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 5,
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
