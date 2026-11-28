import { Ionicons } from "@expo/vector-icons";
import { Animated, Dimensions, Platform, Pressable, StatusBar, StyleSheet, Text, View } from "react-native";
import { useEffect, useRef } from "react";

import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const tabs = [
  { id: "home", icon: "home", outlineIcon: "home-outline", labelKey: "tabs.home" },
  { id: "chat", icon: "chatbubble", outlineIcon: "chatbubble-outline", labelKey: "tabs.chat" },
  { id: "leaders", icon: "trophy", outlineIcon: "trophy-outline", labelKey: "tabs.leaders" },
  { id: "profile", icon: "person", outlineIcon: "person-outline", labelKey: "tabs.profile" },
];

export default function BottomNav({ activeTab, onTabChange, tabBadges = {} }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const windowSize = Dimensions.get("window");
  const screenSize = Dimensions.get("screen");
  const androidNavigationInset = Platform.OS === "android"
    ? Math.max(12, screenSize.height - windowSize.height - (StatusBar.currentHeight || 0) + 10)
    : 16;
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.id === activeTab));
  const indicatorX = useRef(new Animated.Value(activeIndex)).current;

  useEffect(() => {
    Animated.spring(indicatorX, {
      toValue: activeIndex,
      damping: 18,
      stiffness: 220,
      mass: 0.7,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, indicatorX]);

  const itemWidth = Math.max(1, (windowSize.width - 40) / tabs.length);
  return (
    <View style={[styles.wrapper, { backgroundColor: colors.card, borderColor: colors.border, bottom: androidNavigationInset + 8 }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.activeIndicator,
          {
            backgroundColor: colors.primarySoft,
            transform: [{ translateX: indicatorX.interpolate({ inputRange: [0, tabs.length - 1], outputRange: [0, itemWidth * (tabs.length - 1)] }) }],
            width: Math.max(1, itemWidth - 14),
          },
        ]}
      />
      {tabs.map((tab) => {
        const active = activeTab === tab.id;

        return (
          <Pressable
            accessibilityLabel={t(tab.labelKey)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            key={tab.id}
            onPress={() => onTabChange(tab.id)}
            style={styles.tab}
            testID={`tab-${tab.id}`}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                color={active ? colors.primary : colors.muted}
                name={active ? tab.icon : tab.outlineIcon}
                size={23}
              />
              {tabBadges[tab.id] ? (
                <View style={[styles.badgeDot, { backgroundColor: colors.success, borderColor: colors.card }]} />
              ) : null}
            </View>
            <Text style={[styles.label, { color: active ? colors.primary : colors.muted }]}>
              {t(tab.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    borderRadius: 28,
    borderWidth: 1,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-around",
    left: 12,
    paddingBottom: 8,
    paddingHorizontal: 8,
    paddingTop: 8,
    position: "absolute",
    right: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
  activeIndicator: {
    borderRadius: 20,
    height: 44,
    left: 15,
    position: "absolute",
    top: 10,
  },
  tab: {
    alignItems: "center",
    borderRadius: 16,
    gap: 3,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  iconWrap: {
    height: 24,
    position: "relative",
    width: 24,
  },
  badgeDot: {
    borderRadius: 6,
    borderWidth: 2,
    height: 11,
    position: "absolute",
    right: -3,
    top: -3,
    width: 11,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
  },
});
