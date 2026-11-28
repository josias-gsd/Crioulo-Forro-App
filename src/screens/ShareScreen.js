import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";

import FalaIcon from "../components/FalaIcon";
import ScreenHeader from "../components/ScreenHeader";
import { APP_DOWNLOAD_URL, APP_SHARE_MESSAGE } from "../config/appLinks";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const shareMessage = `${APP_SHARE_MESSAGE} ${APP_DOWNLOAD_URL}`;

export default function ShareScreen({ onBack }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef(null);

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
  }, []);

  const handleNativeShare = async () => {
    try {
      await Share.share({
        message: shareMessage,
        url: APP_DOWNLOAD_URL,
        title: "Fla Fôlô",
      });
    } catch (error) {
      console.log("Share failed:", error?.message || error);
      Alert.alert("Partilha", "Nao foi possivel abrir as apps de partilha.");
    }
  };

  const handleCopyLink = async () => {
    await Clipboard.setStringAsync(shareMessage);
    setCopied(true);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={t("share.title")}
        subtitle={t("share.subtitle")}
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.inviteCard, sharedShadow]}>
          <View style={styles.inviteTop}>
            <FalaIcon label="share-social-outline" color="rgba(255,255,255,0.25)" />
            <View style={styles.inviteText}>
              <Text style={styles.inviteTitle}>{t("share.inviteTitle")}</Text>
              <Text style={styles.inviteSubtitle}>{t("share.inviteSubtitle")}</Text>
            </View>
          </View>
          <Text style={styles.inviteBody}>{t("share.inviteBody")}</Text>
        </View>

        <Pressable
          onPress={handleNativeShare}
          style={[styles.primaryShareButton, { backgroundColor: colors.primary }]}
        >
          <Ionicons color={falaColors.white} name="share-social-outline" size={22} />
          <Text style={styles.primaryShareText}>Partilhar app</Text>
        </Pressable>

        <View style={[styles.card, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.cardLabel, { color: colors.muted }]}>Link de download</Text>
          <View style={styles.codeRow}>
            <View style={[styles.codeBox, { backgroundColor: colors.cardSoft }]}>
              <Text style={[styles.codeText, { color: colors.text }]} numberOfLines={2}>
                {APP_DOWNLOAD_URL}
              </Text>
            </View>
            <Pressable onPress={handleCopyLink} style={[styles.copyButton, { backgroundColor: colors.primary }]}>
              <Ionicons
                color={falaColors.white}
                name={copied ? "checkmark-outline" : "copy-outline"}
                size={23}
              />
            </Pressable>
          </View>
        </View>

        <View style={[styles.qrCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.qrBox, { backgroundColor: colors.cardSoft }]}>
            <Ionicons color={colors.muted} name="qr-code-outline" size={72} />
          </View>
          <Text style={[styles.qrLabel, { color: colors.muted }]}>{t("share.qrLabel")}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  content: {
    gap: 16,
    padding: 16,
    paddingBottom: 112,
  },
  inviteCard: {
    backgroundColor: falaColors.primary,
    borderRadius: 24,
    padding: 20,
  },
  inviteTop: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  inviteText: {
    flex: 1,
  },
  inviteTitle: {
    color: falaColors.white,
    fontSize: 20,
    fontWeight: "900",
  },
  inviteSubtitle: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 14,
    marginTop: 2,
  },
  inviteBody: {
    color: "rgba(255,255,255,0.92)",
    fontSize: 14,
    lineHeight: 21,
  },
  primaryShareButton: {
    alignItems: "center",
    borderRadius: 18,
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    minHeight: 54,
    paddingHorizontal: 18,
  },
  primaryShareText: {
    color: falaColors.white,
    fontSize: 16,
    fontWeight: "900",
  },
  card: {
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  cardLabel: {
    color: falaColors.muted,
    fontSize: 13,
    marginBottom: 10,
  },
  codeRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  codeBox: {
    backgroundColor: falaColors.cardSoft,
    borderRadius: 15,
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  codeText: {
    color: falaColors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  copyButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 15,
    height: 50,
    justifyContent: "center",
    width: 50,
  },
  qrCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
  },
  qrBox: {
    alignItems: "center",
    backgroundColor: falaColors.cardSoft,
    borderRadius: 18,
    height: 132,
    justifyContent: "center",
    width: 132,
  },
  qrLabel: {
    color: falaColors.muted,
    fontSize: 13,
    marginTop: 12,
  },
});
