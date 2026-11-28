import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import FalaIcon from "../components/FalaIcon";
import ScreenHeader from "../components/ScreenHeader";
import { achievementItems, gameItems } from "../data/falaForroData";
import { sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

export default function GamesScreen({ onBack, onStartGame, progress }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const achievementTitleKeys = ["games.firstWin", "games.tenGames"];
  const earnedAchievements = achievementItems.map((achievement) => ({
    ...achievement,
    unlocked: achievement.id === 1
      ? (progress?.dailyStats?.games || 0) >= 1
      : (progress?.dailyStats?.games || 0) >= 10,
  }));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t("games.title")} subtitle={t("games.subtitle")} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.list}>
          {gameItems.filter((game) => game.id !== "quiz").map((game) => (
            <Pressable
              key={game.id}
              onPress={() => onStartGame?.(game.id)}
              style={({ pressed }) => [
                styles.gameCard,
                sharedShadow,
                { backgroundColor: colors.card, borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <FalaIcon label={game.icon} color={colors.primary} />
              <View style={styles.gameText}>
                <Text style={[styles.gameTitle, { color: colors.text }]}>{t(`games.${game.id}.title`)}</Text>
                <Text style={[styles.gameDescription, { color: colors.muted }]}>{t(`games.${game.id}.description`)}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("games.achievements")}</Text>
        <View style={styles.achievements}>
          {earnedAchievements.filter((achievement) => achievement.unlocked).map((achievement) => (
            <View
              key={achievement.id}
              style={[
                styles.achievement,
                { backgroundColor: achievement.unlocked ? colors.primarySoft : colors.cardSoft },
                !achievement.unlocked && styles.lockedAchievement,
              ]}
            >
              <Ionicons color={colors.primary} name={achievement.icon} size={25} />
              <Text style={[styles.achievementTitle, { color: colors.primary }]}>
                {t(achievementTitleKeys[achievement.id - 1])}
              </Text>
            </View>
          ))}
          {!earnedAchievements.some((achievement) => achievement.unlocked) ? (
            <Text style={[styles.emptyAchievements, { color: colors.muted }]}>{t("games.noAchievements")}</Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 112,
  },
  list: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  gameCard: {
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1,
    minHeight: 188,
    padding: 14,
    width: "48.1%",
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  gameText: {
    flex: 1,
    width: "100%",
  },
  gameTitle: {
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
  },
  gameDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 12,
    marginTop: 24,
  },
  achievements: {
    flexDirection: "row",
    gap: 10,
  },
  emptyAchievements: {
    fontSize: 14,
    paddingVertical: 12,
  },
  achievement: {
    alignItems: "center",
    borderRadius: 16,
    flex: 1,
    minHeight: 94,
    padding: 12,
  },
  lockedAchievement: {
    opacity: 0.55,
  },
  achievementTitle: {
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
    textAlign: "center",
  },
});
