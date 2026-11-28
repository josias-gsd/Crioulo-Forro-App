import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { dictionaryVocabularyWords } from "../data/dictionaryContent";
import { XP_REWARDS } from "../services/progressService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

import { getPlayableVocabularyWords, pickRandomItems } from "../utils/gameContent";

const shuffle = (items) => {
  const nextItems = [...items];

  for (let index = nextItems.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [nextItems[index], nextItems[randomIndex]] = [nextItems[randomIndex], nextItems[index]];
  }

  return nextItems;
};

const buildCards = () => {
  const pairs = pickRandomItems(
    getPlayableVocabularyWords(dictionaryVocabularyWords),
    6,
  );
  const cards = pairs.flatMap((pair) => [
    { id: `${pair.id}-forro`, pairId: pair.id, text: pair.forro, type: "Forro" },
    { id: `${pair.id}-pt`, pairId: pair.id, text: pair.portuguese, type: "PT" },
  ]);

  return shuffle(cards.map((card) => ({ ...card, flipped: false, matched: false })));
};

export default function GameMemoryScreen({ onBack, onComplete }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const initialCards = useMemo(buildCards, []);
  const [cards, setCards] = useState(initialCards);
  const [flippedIds, setFlippedIds] = useState([]);
  const [moves, setMoves] = useState(0);
  const [matches, setMatches] = useState(0);
  const [checking, setChecking] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const matchingTimer = useRef(null);

  useEffect(() => () => {
    if (matchingTimer.current) clearTimeout(matchingTimer.current);
  }, []);

  useEffect(() => {
    if (!cards.length || matches !== cards.length / 2) return;

    const timer = setTimeout(() => setShowResults(true), 500);
    return () => clearTimeout(timer);
  }, [matches, cards.length]);

  const restart = () => {
    if (matchingTimer.current) {
      clearTimeout(matchingTimer.current);
      matchingTimer.current = null;
    }
    setCards(buildCards());
    setFlippedIds([]);
    setMoves(0);
    setMatches(0);
    setChecking(false);
    setShowResults(false);
  };

  const handleCardPress = (card) => {
    if (checking || card.flipped || card.matched || flippedIds.length >= 2) return;

    const nextFlipped = [...flippedIds, card.id];
    setCards((current) =>
      current.map((item) => item.id === card.id ? { ...item, flipped: true } : item)
    );
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((value) => value + 1);
      setChecking(true);

      const [firstId, secondId] = nextFlipped;
      const first = cards.find((item) => item.id === firstId);
      const second = cards.find((item) => item.id === secondId);
      const matched = first?.pairId === second?.pairId && first?.type !== second?.type;

      matchingTimer.current = setTimeout(() => {
        matchingTimer.current = null;
        if (matched) {
          setCards((current) =>
            current.map((item) =>
              item.pairId === first.pairId ? { ...item, matched: true } : item
            )
          );
          setMatches((value) => value + 1);
        } else {
          setCards((current) =>
            current.map((item) =>
              nextFlipped.includes(item.id) ? { ...item, flipped: false } : item
            )
          );
        }

        setFlippedIds([]);
        setChecking(false);
      }, matched ? 450 : 850);
    }
  };

  const score = Math.max(100, 1200 - moves * 25 + matches * 50);

  if (showResults) {
    return (
      <View style={[styles.resultScreen, { backgroundColor: colors.background }]}>
        <View style={styles.resultBody}>
          <View style={styles.memoryCircle}>
            <Ionicons color={falaColors.white} name="extension-puzzle-outline" size={58} />
          </View>
          <Text style={[styles.resultTitle, { color: colors.text }]}>{t("memory.complete")}</Text>
          <Text style={[styles.resultSubtitle, { color: colors.muted }]}>{t("memory.foundAll")}</Text>

          <View style={styles.resultRow}>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>+{XP_REWARDS.gameMemory}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>XP</Text>
            </View>
            <View style={[styles.resultCard, sharedShadow, { backgroundColor: colors.card }]}>
              <Text style={[styles.resultValue, { color: colors.primary }]}>{moves}</Text>
              <Text style={[styles.resultLabel, { color: colors.muted }]}>{t("memory.moves")}</Text>
            </View>
          </View>

          <Pressable onPress={() => onComplete("memory")} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{t("game.continue")}</Text>
          </Pressable>
          <Pressable onPress={restart} style={styles.secondaryButton}>
            <Text style={styles.secondaryButtonText}>{t("game.playAgain")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable onPress={onBack} style={styles.iconButton}>
          <Ionicons color={colors.muted} name="close" size={23} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t("memory.title")}</Text>
        <View style={[styles.movesPill, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.movesText, { color: colors.primary }]}>{moves}</Text>
        </View>
      </View>

      <View style={styles.progressBlock}>
        <View style={styles.progressLabels}>
          <Text style={[styles.progressLabel, { color: colors.muted }]}>{t("memory.pairsFound")}</Text>
          <Text style={[styles.progressValue, { color: colors.text }]}>{matches}/{cards.length / 2}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: colors.cardSoft }]}>
          <View style={[styles.fill, { backgroundColor: colors.primary, width: `${(matches / Math.max(cards.length / 2, 1)) * 100}%` }]} />
        </View>
      </View>

      <View style={styles.grid}>
        {cards.map((card) => {
          const visible = card.flipped || card.matched;

          return (
            <Pressable
              key={card.id}
              disabled={visible || checking}
              onPress={() => handleCardPress(card)}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, visible && styles.visibleCard, card.matched && styles.matchedCard]}
            >
              {visible ? (
                <>
                  <Text style={styles.cardType}>{card.type}</Text>
                  <Text style={styles.cardText} numberOfLines={2}>{card.text}</Text>
                </>
              ) : (
                <Text style={styles.hiddenText}>?</Text>
              )}
            </Pressable>
          );
        })}
      </View>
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
  movesPill: {
    backgroundColor: falaColors.primarySoft,
    borderRadius: 999,
    minWidth: 36,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  movesText: {
    color: falaColors.primary,
    fontWeight: "900",
    textAlign: "center",
  },
  progressBlock: {
    padding: 16,
  },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  progressLabel: {
    color: falaColors.muted,
    fontSize: 13,
  },
  progressValue: {
    color: falaColors.text,
    fontWeight: "900",
  },
  track: {
    backgroundColor: falaColors.cardSoft,
    borderRadius: 999,
    height: 8,
    marginTop: 9,
    overflow: "hidden",
  },
  fill: {
    backgroundColor: falaColors.primary,
    height: "100%",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    padding: 16,
  },
  card: {
    alignItems: "center",
    aspectRatio: 1,
    backgroundColor: falaColors.cardSoft,
    borderColor: falaColors.border,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: "center",
    padding: 8,
    width: "31.5%",
  },
  visibleCard: {
    backgroundColor: falaColors.primary,
    borderColor: falaColors.primary,
  },
  matchedCard: {
    backgroundColor: "#E6F7EE",
    borderColor: "#16A34A",
  },
  cardType: {
    color: falaColors.white,
    fontSize: 10,
    fontWeight: "900",
    marginBottom: 5,
  },
  cardText: {
    color: falaColors.white,
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  hiddenText: {
    color: falaColors.muted,
    fontSize: 28,
    fontWeight: "900",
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
  memoryCircle: {
    alignItems: "center",
    backgroundColor: "#A855F7",
    borderRadius: 58,
    height: 116,
    justifyContent: "center",
    marginBottom: 24,
    width: 116,
  },
  resultTitle: {
    color: falaColors.text,
    fontSize: 28,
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
});
