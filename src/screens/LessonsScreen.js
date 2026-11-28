import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import FalaIcon from "../components/FalaIcon";
import ScreenHeader from "../components/ScreenHeader";
import { lessonItems } from "../data/falaForroData";
import { getLessonsContent } from "../services/contentService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const normalizeSearchText = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

export default function LessonsScreen({ onBack, onLessonSelect, progress }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [lessons, setLessons] = useState(lessonItems);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadLessons = async () => {
      const nextLessons = await getLessonsContent();
      if (mounted) {
        setLessons(nextLessons);
      }
    };

    loadLessons();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredLessons = useMemo(() => {
    const query = normalizeSearchText(searchQuery);

    if (!query) {
      return lessons;
    }

    return lessons.filter((lesson) => {
      const blockText = lesson.blocks
        ?.map((block) => [block.title, block.forro, block.portuguese, block.text].join(" "))
        .join(" ");
      const searchableText = normalizeSearchText([
        lesson.title,
        lesson.description,
        blockText,
      ].join(" "));

      return searchableText.includes(query);
    });
  }, [lessons, searchQuery]);

  const toggleSearch = () => {
    setSearchOpen((current) => {
      if (current) {
        setSearchQuery("");
      }

      return !current;
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={t("lessons.title")}
        subtitle={t("lessons.subtitle")}
        onBack={onBack}
        rightAction={
          <Pressable onPress={toggleSearch} style={[styles.searchButton, { backgroundColor: colors.cardSoft }]} testID="lessons-search-toggle">
            <Ionicons
              color={colors.text}
              name={searchOpen ? "close-outline" : "search-outline"}
              size={20}
            />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {searchOpen ? (
          <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons color={colors.muted} name="search-outline" size={20} />
            <TextInput
              autoFocus
              onChangeText={setSearchQuery}
              placeholder={t("lessons.searchPlaceholder")}
              placeholderTextColor={colors.muted}
              style={[styles.searchInput, { color: colors.text }]}
              testID="lessons-search-input"
              value={searchQuery}
            />
          </View>
        ) : null}

        <View style={styles.grid}>
          {filteredLessons.map((lesson) => {
            const completedIds = progress?.completedLessons || [];
            const completed = completedIds.includes(lesson.id);
            const checkpoint = progress?.lessonProgress?.[lesson.id];
            const lessonPosition = lessons.findIndex((item) => item.id === lesson.id);
            const unlocked =
              lessonPosition <= 0 || completedIds.includes(lessons[lessonPosition - 1]?.id);
            const active = !completed && unlocked;
            const lessonProgress = completed
              ? 100
              : checkpoint?.percent ?? (
                checkpoint?.totalSteps
                  ? Math.round(((checkpoint.currentStep + 1) / checkpoint.totalSteps) * 100)
                  : lesson.progress || 0
              );
            const statusLabel = completed
              ? t("lessons.completed")
              : unlocked
                ? t("lessons.available")
                : t("lessons.locked");

            return (
              <Pressable
                key={lesson.id}
                disabled={!unlocked}
                onPress={() => unlocked && onLessonSelect(lesson)}
                testID={`lessons-item-${lesson.id}`}
                style={[
                  styles.card,
                  sharedShadow,
                  { backgroundColor: colors.card, borderColor: active ? colors.primary : colors.border },
                  active && styles.activeCard,
                  !unlocked && styles.lockedCard,
                ]}
              >
                {unlocked ? (
                  <FalaIcon label={lesson.icon} color={lesson.color} />
                ) : (
                  <View style={[styles.lockIcon, { backgroundColor: colors.cardSoft }]}>
                    <Ionicons color={colors.muted} name="lock-closed-outline" size={24} />
                  </View>
                )}
                <Text style={[styles.title, { color: colors.text }]}>{lesson.title}</Text>
                <Text style={[styles.progressLabel, { color: colors.muted }]}>{t("lessons.progress", { progress: lessonProgress })}</Text>
                <View style={[styles.track, { backgroundColor: colors.cardSoft }]}>
                  <View style={[styles.fill, { backgroundColor: colors.primary, width: `${lessonProgress}%` }]} />
                </View>
                <View style={styles.footer}>
                  <Text style={[styles.stateText, { color: unlocked ? colors.primary : colors.muted }]}>{statusLabel}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {!filteredLessons.length ? (
          <Text style={[styles.emptyText, { color: colors.muted }]}>{t("lessons.empty")}</Text>
        ) : null}
      </ScrollView>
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
    paddingBottom: 128,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  searchButton: {
    alignItems: "center",
    backgroundColor: falaColors.cardSoft,
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  searchBox: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: {
    color: falaColors.text,
    flex: 1,
    fontSize: 15,
    paddingVertical: 4,
  },
  card: {
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    minHeight: 188,
    padding: 14,
    width: "48.1%",
  },
  activeCard: {
    borderColor: falaColors.primary,
    borderWidth: 2,
  },
  lockedCard: {
    opacity: 0.58,
  },
  lockIcon: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  title: {
    color: falaColors.text,
    fontSize: 14,
    fontWeight: "900",
    marginTop: 12,
  },
  progressLabel: {
    color: falaColors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
    minHeight: 34,
  },
  track: {
    backgroundColor: falaColors.cardSoft,
    borderRadius: 999,
    height: 7,
    marginTop: 12,
    overflow: "hidden",
  },
  fill: {
    backgroundColor: falaColors.primary,
    height: "100%",
  },
  footer: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 10,
  },
  stateText: {
    color: falaColors.primary,
    fontSize: 11,
    fontWeight: "900",
  },
  emptyText: {
    color: falaColors.muted,
    fontSize: 14,
    fontWeight: "700",
    paddingTop: 24,
    textAlign: "center",
  },
});
