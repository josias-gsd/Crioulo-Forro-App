import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Animated, ScrollView, StyleSheet, Text, View } from "react-native";

import AvatarInitials from "../components/AvatarInitials";
import { getLeaderboard } from "../services/leaderboardService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

export default function LeadersScreen({ isOnline = true, profile }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showConfetti, setShowConfetti] = useState(false);
  const visibleUsers = users;
  const top3 = visibleUsers.slice(0, 3);
  const rest = visibleUsers.slice(3);
  const hasUsers = visibleUsers.length > 0;

  useEffect(() => {
    if (!isOnline) {
      Alert.alert(t("leaders.offlineTitle"), t("leaders.offlineMessage"));
    }
  }, [isOnline]);

  useEffect(() => {
    let mounted = true;

    const loadLeaderboard = async () => {
      try {
        const remoteUsers = await getLeaderboard(profile?.uid, profile);
        if (mounted) {
          setUsers(remoteUsers);
        }
      } catch (error) {
        console.log("Leaderboard load failed:", error?.message || error);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    loadLeaderboard();

    return () => {
      mounted = false;
    };
  }, [profile?.uid]);

  const isCurrentUserFirst = top3[0]?.isYou;

  useEffect(() => {
    if (!isCurrentUserFirst) return undefined;

    setShowConfetti(true);
    const timer = setTimeout(() => setShowConfetti(false), 1800);

    return () => clearTimeout(timer);
  }, [isCurrentUserFirst]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t("tabs.leaders")}</Text>
        <Text style={[styles.headerSubtitle, { color: colors.muted }]}>{t("leaders.subtitle")}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null}
        {!isLoading && !hasUsers ? (
          <View style={styles.emptyState}>
            <Ionicons color={colors.muted} name="people-outline" size={46} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("leaders.emptyTitle")}</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              {t("leaders.emptyText")}
            </Text>
          </View>
        ) : null}

        {hasUsers ? (
          <View style={[styles.podium, { backgroundColor: colors.primarySoft }]}>
            <PodiumUser user={top3[1]} place="second" colors={colors} t={t} />
            <PodiumUser user={top3[0]} place="first" colors={colors} t={t} />
            <PodiumUser user={top3[2]} place="third" colors={colors} t={t} />
            {showConfetti ? <ConfettiBurst /> : null}
          </View>
        ) : null}

        {hasUsers ? <View style={styles.list}>
          {rest.map((user) => (
            <View
              key={user.rank}
              style={[
                styles.rankCard,
                sharedShadow,
                {
                  backgroundColor: user.isYou ? colors.primarySoft : colors.card,
                  borderColor: user.isYou ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={[styles.rankNumber, { color: colors.muted }]}>{user.rank}</Text>
              <AvatarInitials name={user.name} photo={user.photo} highlighted={user.isYou} />
              <View style={styles.rankInfo}>
                <View style={styles.nameRow}>
                  <Text style={[styles.rankName, { color: colors.text }]}>{user.name}</Text>
                  {user.isYou ? <Text style={styles.youBadge}>{t("leaders.you")}</Text> : null}
                </View>
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons color={colors.primary} name="medal-outline" size={15} />
                    <Text style={[styles.metaText, { color: colors.muted }]}>{user.xp.toLocaleString()} XP</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons color="#EA580C" name="flame-outline" size={15} />
                    <Text style={[styles.metaText, { color: colors.muted }]}>{t("leaders.days", { count: user.streak })}</Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View> : null}
      </ScrollView>
    </View>
  );
}

function PodiumUser({ user, place, colors, t }) {
  if (!user) {
    return <View style={[styles.podiumUser, place === "first" && styles.firstUser]} />;
  }

  const isFirst = place === "first";
  const badgeColor = isFirst ? "#EAB308" : place === "second" ? "#A3A3A3" : "#B45309";

  return (
    <View style={[styles.podiumUser, isFirst && styles.firstUser]}>
      <View style={styles.avatarWrap}>
        {isFirst ? (
          <Ionicons color="#EAB308" name="trophy" size={25} style={styles.crown} />
        ) : null}
        <AvatarInitials name={user.name} photo={user.photo} size={isFirst ? 82 : 66} highlighted />
      </View>
      <View style={[styles.placeBadge, { backgroundColor: badgeColor }, isFirst && styles.firstBadge]}>
        <Text style={styles.placeText}>{user.rank}</Text>
      </View>
      <Text numberOfLines={1} style={[styles.podiumName, { color: colors.text }, isFirst && styles.firstName]}>
        {user.isYou ? t("leaders.you") : user.name}
      </Text>
      <Text style={[styles.podiumXp, { color: colors.primary }, isFirst && styles.firstXp]}>
        {user.xp.toLocaleString()} XP
      </Text>
    </View>
  );
}

function ConfettiBurst() {
  const motion = useRef(new Animated.Value(0)).current;
  const pieces = Array.from({ length: 34 }, (_, index) => ({
    id: index,
    dx: ((index * 37) % 220) - 110,
    dy: -36 - ((index * 29) % 120),
    fall: 50 + ((index * 19) % 90),
    color: ["#EAB308", "#0B6E4F", "#2563EB", "#EF4444", "#D97706"][index % 5],
    rotate: `${(index * 31) % 220}deg`,
  }));

  useEffect(() => {
    Animated.timing(motion, {
      duration: 1500,
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [motion]);

  return (
    <View pointerEvents="none" style={styles.confettiLayer}>
      {pieces.map((piece) => (
        <Animated.View
          key={piece.id}
          style={[
            styles.confettiPiece,
            {
              backgroundColor: piece.color,
              left: "50%",
              top: "48%",
              opacity: motion.interpolate({
                inputRange: [0, 0.7, 1],
                outputRange: [1, 1, 0],
              }),
              transform: [
                { rotate: piece.rotate },
                {
                  translateY: motion.interpolate({
                    inputRange: [0, 0.45, 1],
                    outputRange: [0, piece.dy, piece.fall],
                  }),
                },
                {
                  translateX: motion.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, piece.dx],
                  }),
                },
                {
                  scale: motion.interpolate({
                    inputRange: [0, 0.25, 1],
                    outputRange: [0.4, 1.2, 0.8],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  header: {
    backgroundColor: falaColors.white,
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    color: falaColors.text,
    fontSize: 25,
    fontWeight: "900",
  },
  headerSubtitle: {
    color: falaColors.muted,
    fontSize: 14,
    marginTop: 2,
  },
  content: {
    paddingBottom: 112,
  },
  loadingRow: {
    alignItems: "center",
    paddingTop: 12,
  },
  podium: {
    alignItems: "flex-end",
    backgroundColor: falaColors.primarySoft,
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 28,
    position: "relative",
  },
  podiumUser: {
    alignItems: "center",
    flex: 1,
  },
  firstUser: {
    paddingBottom: 6,
  },
  avatarWrap: {
    alignItems: "center",
  },
  crown: {
    marginBottom: -3,
    zIndex: 1,
  },
  placeBadge: {
    alignItems: "center",
    borderRadius: 16,
    height: 32,
    justifyContent: "center",
    marginTop: 8,
    width: 32,
  },
  firstBadge: {
    height: 40,
    width: 40,
  },
  placeText: {
    color: falaColors.white,
    fontWeight: "900",
  },
  podiumName: {
    color: falaColors.text,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 6,
    textAlign: "center",
  },
  firstName: {
    fontSize: 15,
    fontWeight: "900",
    maxWidth: 118,
  },
  podiumXp: {
    color: falaColors.primary,
    fontSize: 12,
    fontWeight: "900",
    marginTop: 2,
  },
  firstXp: {
    fontSize: 13,
  },
  list: {
    gap: 10,
    padding: 16,
  },
  emptyState: {
    alignItems: "center",
    paddingHorizontal: 26,
    paddingVertical: 76,
  },
  emptyTitle: {
    color: falaColors.text,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 14,
    textAlign: "center",
  },
  emptyText: {
    color: falaColors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    textAlign: "center",
  },
  rankCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    gap: 13,
    padding: 14,
  },
  youCard: {
    backgroundColor: falaColors.primarySoft,
    borderColor: falaColors.primary,
  },
  rankNumber: {
    color: falaColors.muted,
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center",
    width: 24,
  },
  rankInfo: {
    flex: 1,
  },
  nameRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  rankName: {
    color: falaColors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  youBadge: {
    backgroundColor: falaColors.primary,
    borderRadius: 999,
    color: falaColors.white,
    fontSize: 11,
    fontWeight: "900",
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  metaRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 5,
  },
  metaItem: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
  },
  metaText: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  confettiLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  confettiPiece: {
    borderRadius: 2,
    height: 10,
    position: "absolute",
    width: 5,
  },
});
