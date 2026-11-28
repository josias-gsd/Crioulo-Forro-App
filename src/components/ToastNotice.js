import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { falaColors } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";

export default function ToastNotice({ colors = falaColors, message, onHide, title }) {
  const { t } = useLocalization();
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => onHide?.(), 3200);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;

  return (
    <View pointerEvents="box-none" style={styles.layer}>
      <View style={[styles.toast, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Ionicons color={colors.primary} name="sparkles-outline" size={19} />
        </View>
        <View style={styles.body}>
          <Text style={[styles.title, { color: colors.text }]}>{title || t("common.notification")}</Text>
          <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>
        </View>
        <Pressable
          accessibilityLabel={t("common.close")}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onHide}
          style={styles.close}
        >
          <Ionicons color={colors.muted} name="close" size={18} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    left: 0,
    paddingHorizontal: 16,
    position: "absolute",
    right: 0,
    top: 10,
    zIndex: 100,
  },
  toast: {
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    elevation: 8,
    flexDirection: "row",
    gap: 10,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: "#000",
    shadowOffset: { height: 5, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  icon: {
    alignItems: "center",
    borderRadius: 14,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  body: { flex: 1 },
  title: { fontSize: 14, fontWeight: "900" },
  message: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  close: { padding: 3 },
});
