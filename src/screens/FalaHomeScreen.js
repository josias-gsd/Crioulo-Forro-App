import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useEffect, useState } from "react";

import FalaIcon from "../components/FalaIcon";
import MissionsModal from "../components/MissionsModal";
import { featureItems } from "../data/falaForroData";
import { claimMissionReward } from "../services/progressService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

export default function FalaHomeScreen({
  onNavigate,
  profile,
  progress,
  onProgressUpdate,
  onProfileUpdate,
  autoShowMissions = false,
  onMissionsShown,
}) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [showMissions, setShowMissions] = useState(false);
  const displayName = profile?.nome || profile?.displayName || "Joao";
  const profilePhoto = profile?.foto || profile?.photoURL || null;
  const welcomeText = profile?.isReturning ? t("home.welcomeBack") : t("home.welcome");
  const missions = progress?.dailyMissions || [];
  const completedMissions = missions.filter((mission) => mission.completed).length;
  const missionGoal = Math.max(missions.length, 1);
  const dailyPercent = Math.min(100, Math.round((completedMissions / missionGoal) * 100));
  const allMissionsCompleted = missions.length > 0 && completedMissions === missions.length;
  const streak = progress?.streak || 0;

  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleClaimMission = async (missionId) => {
    if (!profile?.uid) return;

    try {
      const nextProgress = await claimMissionReward(profile.uid, progress, missionId);
      onProgressUpdate?.(nextProgress);
    } catch (error) {
      console.log("Mission claim failed:", error);
    }
  };

  // Após a primeira lição, abre o modal de missões automaticamente
  useEffect(() => {
    if (!autoShowMissions) return undefined;

    const timer = setTimeout(() => {
      setShowMissions(true);
      onMissionsShown?.();
    }, 3000);

    return () => clearTimeout(timer);
  }, [autoShowMissions, onMissionsShown]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.background }]}>
        <Pressable onPress={() => onNavigate("profile")} style={styles.profile} testID="home-profile">
          <View style={styles.avatar}>
            {profilePhoto ? (
              <Image source={{ uri: profilePhoto }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </View>
          <View>
            <Text style={[styles.welcome, { color: colors.muted }]}>{welcomeText}</Text>
            <Text style={[styles.name, { color: colors.text }]}>{displayName}</Text>
          </View>
        </Pressable>
        <View style={styles.headerActions}>
          <View style={[styles.streak, { backgroundColor: colors.primarySoft }]}>
            <Ionicons color={colors.secondary} name="flame-outline" size={18} />
            <Text style={[styles.streakText, { color: colors.primary }]}>{streak}</Text>
          </View>
        </View>
      </View>
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Pressable onPress={() => setShowMissions(true)} style={[styles.progressCard, sharedShadow]} testID="home-missions">
          <View style={styles.progressTop}>
            <View>
              <Text style={styles.progressLabel}>{t("home.dailyProgress")}</Text>
              <View style={styles.percentRow}>
                <Text style={styles.percent}>{dailyPercent}</Text>
                <Text style={styles.percentSymbol}>%</Text>
              </View>
            </View>
            <FalaIcon label="book-outline" color="rgba(255, 255, 255, 0.25)" />
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${dailyPercent}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {allMissionsCompleted
              ? "Parabéns! Concluíste todas as missões de hoje."
              : `${completedMissions} de ${missionGoal} missões concluídas hoje`}
          </Text>
        </Pressable>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("home.startLearning")}</Text>
        <View style={styles.grid}>
          {featureItems.map((feature) => (
            <Pressable
              key={feature.id}
              onPress={() => onNavigate(feature.id)}
              testID={`home-feature-${feature.id}`}
              style={({ pressed }) => [
                styles.featureCard,
                sharedShadow,
                { backgroundColor: colors.card, borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <FalaIcon label={feature.icon} color={feature.color} />
              <Text style={[styles.featureLabel, { color: colors.text }]}>{t(`features.${feature.id}`)}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <MissionsModal
        missions={missions}
        visible={showMissions}
        onClose={() => setShowMissions(false)}
        onClaim={handleClaimMission}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  content: {
    paddingBottom: 190,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  profile: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  avatar: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderColor: falaColors.primarySoft,
    borderRadius: 24,
    borderWidth: 3,
    height: 50,
    justifyContent: "center",
    overflow: "hidden",
    width: 50,
  },
  avatarImage: {
    height: "100%",
    width: "100%",
  },
  avatarText: {
    color: falaColors.white,
    fontWeight: "900",
  },
  welcome: {
    color: falaColors.muted,
    fontSize: 13,
  },
  name: {
    color: falaColors.text,
    fontSize: 22,
    fontWeight: "900",
  },
  streak: {
    alignItems: "center",
    backgroundColor: falaColors.primarySoft,
    borderRadius: 18,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  streakText: {
    color: falaColors.primary,
    fontSize: 16,
    fontWeight: "900",
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  progressCard: {
    backgroundColor: falaColors.primary,
    borderRadius: 24,
    marginBottom: 28,
    padding: 18,
  },
  progressTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  progressLabel: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 12,
    fontWeight: "800",
  },
  percentRow: {
    alignItems: "flex-end",
    flexDirection: "row",
  },
  percent: {
    color: falaColors.white,
    fontSize: 36,
    fontWeight: "900",
  },
  percentSymbol: {
    color: falaColors.white,
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 5,
  },
  progressTrack: {
    backgroundColor: "rgba(255,255,255,0.32)",
    borderRadius: 999,
    height: 11,
    overflow: "hidden",
  },
  progressFill: {
    backgroundColor: falaColors.white,
    borderRadius: 999,
    height: "100%",
  },
  progressText: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 12,
    marginTop: 8,
  },
  sectionTitle: {
    color: falaColors.text,
    fontSize: 19,
    fontWeight: "900",
    marginBottom: 14,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  featureCard: {
    alignItems: "center",
    backgroundColor: falaColors.white,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
    minHeight: 132,
    padding: 18,
    width: "47.8%",
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  featureLabel: {
    color: falaColors.text,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },
});
