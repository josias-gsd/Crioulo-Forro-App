import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const CHECK_URL = "https://www.gstatic.com/generate_204";

const checkNativeConnection = async () => {
  const response = await Promise.race([
    fetch(CHECK_URL),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error("connection-timeout")), 5000);
    }),
  ]);

  return Boolean(response?.ok);
};

export default function NetworkStatusBar({ onStatusChange }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [isOnline, setIsOnline] = useState(true);
  const [visible, setVisible] = useState(false);
  const checkedOnceRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    let hideTimer;

    const setConnectionState = (nextOnline) => {
      if (!mounted) return;

      setIsOnline((currentOnline) => {
        if (!checkedOnceRef.current || currentOnline !== nextOnline) {
          setVisible(true);
          clearTimeout(hideTimer);
          hideTimer = setTimeout(() => {
            if (mounted) {
              setVisible(false);
            }
          }, 3500);
        }

        return nextOnline;
      });
      onStatusChange?.(nextOnline);
      checkedOnceRef.current = true;
    };

    const updateWebConnection = () => {
      if (typeof navigator !== "undefined" && mounted) {
        setConnectionState(navigator.onLine);
      }
    };

    const refreshConnection = async () => {
      if (Platform.OS === "web" && typeof navigator !== "undefined") {
        updateWebConnection();
        return;
      }

      try {
        const nextOnline = await checkNativeConnection();
        setConnectionState(nextOnline);
      } catch {
        setConnectionState(false);
      }
    };

    refreshConnection();
    const interval = setInterval(refreshConnection, 30000);

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("online", updateWebConnection);
      window.addEventListener("offline", updateWebConnection);
    }

    return () => {
      mounted = false;
      clearTimeout(hideTimer);
      clearInterval(interval);

      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("online", updateWebConnection);
        window.removeEventListener("offline", updateWebConnection);
      }
    };
  }, [onStatusChange]);

  if (!visible) {
    return null;
  }

  return (
    <View style={[styles.bar, { backgroundColor: isOnline ? colors.success : colors.danger }]}>
      <View style={styles.content}>
        <View style={[styles.dot, { backgroundColor: colors.card }]} />
        <Text style={[styles.text, { color: colors.card }]}>
          {isOnline ? t("status.online") : t("status.offline")}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    justifyContent: "center",
    minHeight: 24,
    paddingHorizontal: 16,
  },
  content: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  dot: {
    borderRadius: 4,
    height: 8,
    opacity: 0.92,
    width: 8,
  },
  text: {
    fontSize: 12,
    fontWeight: "800",
  },
});
