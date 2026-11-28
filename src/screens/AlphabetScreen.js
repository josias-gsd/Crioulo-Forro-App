import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { alphabetItems } from "../data/falaForroData";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

export default function AlphabetScreen({ onBack }) {
  const { colors, darkMode } = useAppTheme();
  const { t } = useLocalization();
  const alphabet = useMemo(() => alphabetItems, []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentLetter = alphabet[currentIndex] || alphabetItems[0];
  const displayLetter = String(
    currentLetter.grapheme || currentLetter.letter || "",
  ).toUpperCase();

  const goToNext = () => {
    setCurrentIndex((index) => (index >= alphabet.length - 1 ? 0 : index + 1));
  };

  const goToPrevious = () => {
    setCurrentIndex((index) => Math.max(index - 1, 0));
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.background }]}>
        <Pressable onPress={onBack} style={styles.headerButton}>
          <Ionicons color={colors.text} name="arrow-back" size={24} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t("alphabet.title")}</Text>
        <View style={styles.headerButton} />
      </View>

      <View style={styles.content}>
        <Pressable
          onPress={() => Alert.alert(t("audio.unavailable"))}
          style={[styles.soundButton, sharedShadow, { backgroundColor: colors.card }]}
        >
          <Ionicons color={colors.primary} name="volume-high-outline" size={32} />
        </Pressable>

        <View
          style={[
            styles.letterCard,
            sharedShadow,
            {
              backgroundColor: colors.card,
              borderColor: darkMode ? colors.border : "rgba(11,110,79,0.14)",
            },
          ]}
        >
          <Text style={[styles.letter, { color: colors.primary }]}>
            {displayLetter}
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.word, { color: colors.text }]}>{currentLetter.example}</Text>
          {currentLetter.translation ? (
            <Text style={[styles.translation, { color: colors.muted }]}>{currentLetter.translation}</Text>
          ) : null}
        </View>

        <View style={styles.navigation}>
          <Pressable
            disabled={currentIndex === 0}
            onPress={goToPrevious}
            style={[
              styles.navButton,
              { borderColor: colors.border },
              currentIndex === 0 && styles.disabledButton,
            ]}
          >
            <Ionicons color={colors.text} name="arrow-back" size={24} />
          </Pressable>

          <Pressable
            onPress={goToNext}
            style={[styles.nextButton, { backgroundColor: colors.primary }]}
          >
            <Ionicons color={falaColors.white} name="arrow-forward" size={28} />
          </Pressable>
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
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  headerButton: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  headerTitle: {
    color: falaColors.text,
    flex: 1,
    fontSize: 21,
    fontWeight: "900",
    textAlign: "center",
  },
  content: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    paddingBottom: 112,
    paddingHorizontal: 24,
  },
  soundButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 66,
    justifyContent: "center",
    marginBottom: 24,
    width: 66,
  },
  letterCard: {
    alignItems: "center",
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 28,
    paddingVertical: 34,
    width: "100%",
  },
  letter: {
    color: falaColors.primary,
    fontSize: 96,
    fontWeight: "900",
    lineHeight: 104,
  },
  divider: {
    height: 1,
    marginVertical: 18,
    width: 64,
  },
  word: {
    color: falaColors.text,
    fontSize: 30,
    fontWeight: "900",
    textAlign: "center",
  },
  translation: {
    color: falaColors.muted,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 4,
    opacity: 0.7,
    textAlign: "center",
  },
  navigation: {
    alignItems: "center",
    flexDirection: "row",
    gap: 24,
    marginTop: 34,
  },
  navButton: {
    alignItems: "center",
    borderRadius: 28,
    borderWidth: 2,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  nextButton: {
    alignItems: "center",
    borderRadius: 32,
    height: 64,
    justifyContent: "center",
    width: 64,
  },
  disabledButton: {
    opacity: 0.35,
  },
});
