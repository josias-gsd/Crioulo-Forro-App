import { Image, StyleSheet, Text, View } from "react-native";

import { falaColors } from "../styles/falaForroTheme";

export default function AvatarInitials({ name, photo, size = 48, highlighted }) {
  const initials = String(name || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (photo) {
    return (
      <Image
        source={{ uri: photo }}
        style={[
          styles.avatar,
          {
            height: size,
            width: size,
            borderRadius: size / 2,
          },
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.avatar,
        {
          height: size,
          width: size,
          borderRadius: size / 2,
          backgroundColor: highlighted ? falaColors.primary : falaColors.primarySoft,
        },
      ]}
    >
      <Text
        style={[
          styles.initials,
          { color: highlighted ? falaColors.white : falaColors.primary },
        ]}
      >
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    fontSize: 14,
    fontWeight: "900",
  },
});
