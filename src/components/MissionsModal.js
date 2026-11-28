import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, Animated, StyleSheet, Text, View } from "react-native";
import { useEffect, useRef } from "react";

import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useAppTheme } from "../styles/themeContext";

export default function MissionsModal({ visible, missions = [], onClose, onClaim }) {
  const { colors } = useAppTheme();
  const completedCount = missions.filter((mission) => mission.completed).length;
  const cardAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.spring(cardAnimation, { toValue: 1, damping: 18, stiffness: 220, mass: 0.7, useNativeDriver: true }).start();
    } else {
      cardAnimation.setValue(0);
    }
  }, [cardAnimation, visible]);

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View style={[styles.card, sharedShadow, { backgroundColor: colors.card, opacity: cardAnimation, transform: [{ translateY: cardAnimation.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }, { scale: cardAnimation.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}>
          <Pressable onPress={onClose} style={styles.closeButton}>
            <Ionicons color={colors.muted} name="close" size={22} />
          </Pressable>

          <View style={styles.header}>
            <Ionicons color={colors.primary} name="book-outline" size={28} />
            <Text style={[styles.title, { color: colors.text }]}>Missões diárias</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {completedCount}/{missions.length} concluídas hoje
            </Text>
          </View>

          <View style={styles.list}>
            {missions.map((mission) => {
              const percent = Math.min(100, Math.round(((mission.progress || 0) / mission.target) * 100));
              const canClaim = mission.completed && !mission.claimed;

              return (
                <View
                  key={mission.id}
                  style={[styles.missionRow, { backgroundColor: colors.background, borderColor: colors.border }]}
                >
                  <View style={styles.missionInfo}>
                    <Text style={[styles.missionLabel, { color: colors.text }]}>{mission.label}</Text>
                    <Text style={[styles.missionProgress, { color: colors.muted }]}>
                      {mission.progress || 0}/{mission.target}
                    </Text>
                    <View style={[styles.track, { backgroundColor: colors.cardSoft }]}>
                      <View style={[styles.fill, { backgroundColor: colors.primary, width: `${percent}%` }]} />
                    </View>
                  </View>
                  <View style={styles.rewardBlock}>
                    <Text style={[styles.reward, { color: colors.primary }]}>+{mission.reward} XP</Text>
                    {canClaim ? (
                      <Pressable
                        onPress={() => onClaim?.(mission.id)}
                        style={[styles.claimButton, { backgroundColor: colors.primary }]}
                      >
                        <Text style={styles.claimText}>Receber</Text>
                      </Pressable>
                    ) : mission.claimed ? (
                      <Ionicons color={colors.primary} name="checkmark-circle" size={24} />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.42)",
  },
  card: {
    borderRadius: 24,
    maxWidth: 420,
    padding: 20,
    width: "100%",
  },
  closeButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    position: "absolute",
    right: 12,
    top: 12,
    width: 36,
    zIndex: 2,
  },
  header: {
    alignItems: "center",
    marginBottom: 18,
    paddingTop: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: "900",
    marginTop: 8,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 4,
  },
  list: {
    gap: 10,
  },
  missionRow: {
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 12,
  },
  missionInfo: {
    flex: 1,
  },
  missionLabel: {
    fontSize: 14,
    fontWeight: "900",
  },
  missionProgress: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
    marginTop: 2,
  },
  track: {
    borderRadius: 999,
    height: 6,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
  },
  rewardBlock: {
    alignItems: "flex-end",
    justifyContent: "center",
    minWidth: 78,
  },
  reward: {
    fontSize: 13,
    fontWeight: "900",
  },
  claimButton: {
    borderRadius: 12,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  claimText: {
    color: falaColors.white,
    fontSize: 12,
    fontWeight: "900",
  },
});
