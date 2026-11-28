import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

export default function ScreenHeader({ title, subtitle, onBack, rightAction }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();

  return (
    <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
      {onBack ? (
        <Pressable
          accessibilityLabel={t("common.back")}
          accessibilityRole="button"
          hitSlop={8}
          onPress={onBack}
          style={[styles.backButton, { backgroundColor: colors.primarySoft }]}
        >
          <Ionicons color={colors.primary} name="chevron-back" size={23} />
        </Pressable>
      ) : null}
      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text> : null}
      </View>
      {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  backButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  titleBlock: {
    flex: 1,
  },
  rightAction: {
    marginLeft: 8,
  },
  title: {
    fontSize: 21,
    fontWeight: "900",
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
});
