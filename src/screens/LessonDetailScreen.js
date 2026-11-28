import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import FalaIcon from "../components/FalaIcon";
import ScreenHeader from "../components/ScreenHeader";
import { completeLesson } from "../services/progressService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const fallbackBlocks = [
  {
    type: "tip",
    title: "Conteúdo em preparação",
    text: "Esta lição já está pronta para receber frases, exemplos e exercícios reais quando forneceres o conteúdo em Forro.",
  },
];

const cleanLessonText = (value) =>
  String(value || "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\([^)]*$/g, "")
    .trim();

export default function LessonDetailScreen({
  lesson,
  onBack,
  onComplete,
  profile,
  progress,
}) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [isSaving, setIsSaving] = useState(false);
  const completed = progress?.completedLessons?.includes(lesson.id);
  const blocks = lesson.blocks?.length
    ? lesson.blocks
    : [{ type: "tip", title: t("lesson.fallbackTitle"), text: t("lesson.fallbackText") }];

  const handleComplete = async () => {
    if (!profile?.uid || completed || isSaving) return;

    setIsSaving(true);

    try {
      const nextProgress = await completeLesson(profile.uid, progress, lesson);
      onComplete(nextProgress);
    } catch (error) {
      console.log("Lesson completion failed:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t("lesson.title")} subtitle={t("lesson.subtitle")} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.heroCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <FalaIcon label={lesson.icon || "book-outline"} color={lesson.color || colors.primary} size={58} />
          <View style={styles.heroText}>
            <Text style={[styles.title, { color: colors.text }]}>{lesson.title}</Text>
            <Text style={[styles.description, { color: colors.muted }]}>{lesson.description}</Text>
          </View>
          <View style={[styles.xpPill, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.xpText, { color: colors.primary }]}>+{lesson.xp || 0} XP</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("lesson.content")}</Text>
          <Text style={[styles.sectionHint, { color: colors.muted }]}>{t("lesson.blocks", { count: blocks.length })}</Text>
        </View>

        <View style={styles.blocks}>
          {blocks.map((block, index) => (
            <LessonBlock key={`${block.title}-${index}`} block={block} colors={colors} index={index} onAudioUnavailable={() => Alert.alert(t("audio.unavailable"))} />
          ))}
        </View>

        <View style={[styles.practiceCard, sharedShadow, { backgroundColor: colors.primarySoft }]}>
          <View style={[styles.practiceIcon, { backgroundColor: colors.card }]}>
            <Ionicons color={colors.primary} name="checkmark-done-outline" size={28} />
          </View>
          <Text style={[styles.practiceTitle, { color: colors.text }]}>{t("lesson.reviewTitle")}</Text>
          <Text style={[styles.practiceText, { color: colors.muted }]}>
            {t("lesson.reviewText")}
          </Text>
        </View>

        <Pressable
          disabled={completed || isSaving}
          onPress={handleComplete}
          style={[styles.completeButton, { backgroundColor: colors.primary }, completed && styles.completedButton]}
        >
          {isSaving ? <ActivityIndicator color={falaColors.white} /> : null}
          {!isSaving ? (
            <>
              <Ionicons
                color={falaColors.white}
                name={completed ? "checkmark-circle-outline" : "flag-outline"}
                size={22}
              />
              <Text style={styles.completeText}>
                {completed ? t("lesson.completed") : t("lesson.complete")}
              </Text>
            </>
          ) : null}
        </Pressable>
      </ScrollView>
    </View>
  );
}

function LessonBlock({ block, colors, index, onAudioUnavailable }) {
  if (block.type === "phrase") {
    return (
      <View style={[styles.blockCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.blockNumber, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.blockNumberText, { color: colors.primary }]}>{index + 1}</Text>
        </View>
        <View style={styles.blockBody}>
          <Text style={[styles.blockTitle, { color: colors.muted }]}>{cleanLessonText(block.title)}</Text>
          <Text style={[styles.forroText, { color: colors.text }]}>{cleanLessonText(block.forro)}</Text>
          <Text style={[styles.portugueseText, { color: colors.muted }]}>{cleanLessonText(block.portuguese)}</Text>
        </View>
        <Pressable onPress={onAudioUnavailable} hitSlop={8}>
          <Ionicons color={colors.primary} name="volume-high-outline" size={22} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.tipCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Ionicons color={falaColors.secondary} name="bulb-outline" size={24} />
      <View style={styles.blockBody}>
        <Text style={[styles.blockTitle, { color: colors.muted }]}>{cleanLessonText(block.title)}</Text>
        <Text style={[styles.tipText, { color: colors.text }]}>{cleanLessonText(block.text)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 112,
  },
  heroCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: "row",
    gap: 14,
    padding: 16,
  },
  heroText: {
    flex: 1,
  },
  title: {
    color: falaColors.text,
    fontSize: 21,
    fontWeight: "900",
  },
  description: {
    color: falaColors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
  },
  xpPill: {
    backgroundColor: falaColors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  xpText: {
    color: falaColors.primary,
    fontSize: 12,
    fontWeight: "900",
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 22,
  },
  sectionTitle: {
    color: falaColors.text,
    fontSize: 18,
    fontWeight: "900",
  },
  sectionHint: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "800",
  },
  blocks: {
    gap: 12,
    marginTop: 12,
  },
  blockCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 15,
  },
  tipCard: {
    alignItems: "flex-start",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 15,
  },
  blockNumber: {
    alignItems: "center",
    backgroundColor: falaColors.primarySoft,
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  blockNumberText: {
    color: falaColors.primary,
    fontWeight: "900",
  },
  blockBody: {
    flex: 1,
  },
  blockTitle: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  forroText: {
    color: falaColors.text,
    fontSize: 18,
    fontWeight: "900",
    marginTop: 5,
  },
  portugueseText: {
    color: falaColors.muted,
    fontSize: 14,
    marginTop: 2,
  },
  tipText: {
    color: falaColors.text,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 5,
  },
  practiceCard: {
    alignItems: "center",
    backgroundColor: falaColors.primarySoft,
    borderRadius: 22,
    marginTop: 18,
    padding: 18,
  },
  practiceIcon: {
    alignItems: "center",
    backgroundColor: falaColors.white,
    borderRadius: 22,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  practiceTitle: {
    color: falaColors.text,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 10,
  },
  practiceText: {
    color: falaColors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    textAlign: "center",
  },
  completeButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 18,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    marginTop: 18,
    minHeight: 56,
  },
  completedButton: {
    backgroundColor: falaColors.success || falaColors.primary,
    opacity: 0.82,
  },
  completeText: {
    color: falaColors.white,
    fontSize: 16,
    fontWeight: "900",
  },
});
