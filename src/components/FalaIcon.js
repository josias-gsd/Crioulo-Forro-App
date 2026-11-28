import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

import { useAppTheme } from "../styles/themeContext";

export default function FalaIcon({ label, color, muted, size = 48 }) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.icon,
        {
          backgroundColor: muted ? colors.cardSoft : color || colors.primary,
          height: size,
          width: size,
        },
      ]}
    >
      <Ionicons
        color={muted ? colors.muted : colors.card}
        name={label}
        size={Math.round(size * 0.52)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    alignItems: "center",
    borderRadius: 14,
    justifyContent: "center",
  },
});
