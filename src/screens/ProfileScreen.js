import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Image,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";

import AvatarInitials from "../components/AvatarInitials";
import { logout } from "../services/authService";
import { uploadProfilePhotoAsync } from "../services/cloudinaryService";
import { clearLocalProfile, saveLocalProfile } from "../services/sessionService";
import { saveUser } from "../services/userService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const stats = [
  { key: "streak", label: "Dias seguidos", icon: "flame-outline", color: "#EA580C" },
  { key: "xp", label: "XP total", icon: "trophy-outline", color: "#EAB308" },
  { key: "lessons", label: "Lições", icon: "book-outline", color: "#0B6E4F" },
];

const achievements = [
  { icon: "trophy-outline", label: "Campeão", achieved: true },
  { icon: "locate-outline", label: "Focado", achieved: true },
  { icon: "library-outline", label: "Estudioso", achieved: true },
  { icon: "star-outline", label: "Estrela", achieved: false },
  { icon: "diamond-outline", label: "Diamante", achieved: false },
  { icon: "flame-outline", label: "Em chamas", achieved: false },
  { icon: "school-outline", label: "Graduado", achieved: false },
  { icon: "sparkles-outline", label: "Lenda", achieved: false },
];

const achievementLabelKeys = [
  "achievements.champion",
  "achievements.focused",
  "achievements.studious",
  "achievements.star",
  "achievements.diamond",
  "achievements.onFire",
  "achievements.graduate",
  "achievements.legend",
];

const DEFAULT_PROFILE_DESCRIPTION = "A aprender crioulo forro todos os dias.";

const languages = [
  { code: "pt", name: "Português" },
  { code: "en", name: "English" },
  { code: "fr", name: "Francês" },
];

export default function ProfileScreen({
  hasUnreadNotifications = false,
  profile,
  progress,
  onNotificationsOpen,
  onLogout,
  onProfileUpdate,
  onTabSwipe,
}) {
  const { colors, darkMode, setDarkMode } = useAppTheme();
  const { t } = useLocalization();
  const [notifications, setNotifications] = useState(true);
  const [showAllAchievements, setShowAllAchievements] = useState(false);
  const [showLanguages, setShowLanguages] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const [showSideMenu, setShowSideMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showDescriptionEditor, setShowDescriptionEditor] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [sideMessage, setSideMessage] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState(profile?.idioma || "pt");
  const [nameDraft, setNameDraft] = useState(profile?.nome || "");
  const [descriptionDraft, setDescriptionDraft] = useState(
    profile?.descricao?.trim() || DEFAULT_PROFILE_DESCRIPTION,
  );
  const displayName = profile?.nome || profile?.displayName || "João Dias";
  const profileEmail = profile?.email?.trim();
  const profilePhoto = profile?.foto || profile?.photoURL || null;
  const profileDescription = profile?.descricao?.trim() || DEFAULT_PROFILE_DESCRIPTION;
  const statsWithValues = stats.map((stat) => {
    if (stat.key === "streak") return { ...stat, value: String(progress?.streak || 0) };
    if (stat.key === "xp") return { ...stat, value: String(progress?.xp || 0) };
    return { ...stat, value: String(progress?.completedLessons?.length || 0) };
  });
  const completedLessons = progress?.completedLessons?.length || 0;
  const xp = progress?.xp || 0;
  const streak = progress?.streak || 0;
  const achievementState = [
    completedLessons >= 1,
    streak >= 3,
    completedLessons >= 5,
    xp >= 100,
    xp >= 500,
    streak >= 7,
    completedLessons >= 10,
    xp >= 1000,
  ];
  const localizedAchievements = achievements.map((achievement, index) => ({
    ...achievement,
    achieved: achievementState[index],
    label: t(achievementLabelKeys[index]),
  }));
  const visibleAchievements = showAllAchievements ? localizedAchievements : localizedAchievements.slice(0, 4);
  const selectedLanguageName =
    languages.find((language) => language.code === selectedLanguage)?.name || "Português";

  useEffect(() => {
    setSelectedLanguage(profile?.idioma || "pt");
  }, [profile?.idioma]);

  useEffect(() => {
    setDescriptionDraft(profile?.descricao?.trim() || DEFAULT_PROFILE_DESCRIPTION);
    setNameDraft(profile?.nome || "");
  }, [profile?.descricao, profile?.nome]);

  const profileSwipeResponder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => Math.abs(gesture.dx) > 52 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 48 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      onTabSwipe?.(gesture.dx < 0 ? "left" : "right");
    },
  });

  const handleLanguageSelect = async (languageCode) => {
    setSelectedLanguage(languageCode);
    setShowLanguages(false);

    const nextProfile = {
      ...(profile || {}),
      idioma: languageCode,
    };

    onProfileUpdate?.(nextProfile);

    setShowLogoutConfirm(false);

    try {
      await saveLocalProfile(nextProfile);

      if (nextProfile.uid) {
        await saveUser(nextProfile.uid, { idioma: languageCode });
      }
    } catch (error) {
      console.log("Language save failed:", error);
    }
  };

  const handleSaveDescription = async () => {
    const descricao = descriptionDraft.trim() || DEFAULT_PROFILE_DESCRIPTION;
    const nextProfile = {
      ...(profile || {}),
      descricao,
    };

    onProfileUpdate?.(nextProfile);
    setShowDescriptionEditor(false);

    try {
      await saveLocalProfile(nextProfile);

      if (nextProfile.uid) {
        await saveUser(nextProfile.uid, { descricao });
      }
    } catch (error) {
      console.log("Description save failed:", error);
    }
  };

  const handleSaveProfile = async () => {
    const nome = nameDraft.trim();
    const descricao = descriptionDraft.trim() || DEFAULT_PROFILE_DESCRIPTION;
    const nextProfile = { ...(profile || {}), nome, descricao };

    onProfileUpdate?.(nextProfile);
    setShowEditProfile(false);

    try {
      await saveLocalProfile(nextProfile);
      if (nextProfile.uid) await saveUser(nextProfile.uid, { nome, descricao });
    } catch (error) {
      console.log("Profile save failed:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.log("Firebase logout failed:", error?.message || error);
    }

    await clearLocalProfile();
    onLogout?.();
  };

  const handleChangePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.82,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    const localUri = result.assets[0].uri;
    const nextProfile = { ...(profile || {}), foto: localUri };
    onProfileUpdate?.(nextProfile);
    await saveLocalProfile(nextProfile);

    try {
      const upload = await uploadProfilePhotoAsync(localUri, profile?.uid);
      const remoteProfile = { ...nextProfile, foto: upload.url };
      onProfileUpdate?.(remoteProfile);
      await saveLocalProfile(remoteProfile);
      if (remoteProfile.uid) {
        await saveUser(remoteProfile.uid, { foto: upload.url });
      }
    } catch (error) {
      console.log("Profile photo upload failed:", error?.message || error);
      if (nextProfile.uid) {
        await saveUser(nextProfile.uid, { foto: localUri });
      }
    }
  };

  const handleSideAction = (label) => {
    if (label === "Contacte-nos") {
      Linking.openURL("mailto:suporte@flafolo.app?subject=Ajuda%20e%20feedback").catch(() => {});
      setShowSideMenu(false);
      return;
    }

    if (label === "Editar perfil") {
      setShowSideMenu(false);
      setShowEditProfile(true);
      return;
    }

    setSideMessage(label);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]} {...profileSwipeResponder.panHandlers}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t("profile.title")}</Text>
        <View style={styles.headerActions}>
          <Pressable onPress={() => {
            onNotificationsOpen?.();
            setShowNotifications(true);
          }} style={styles.settingsButton}>
            <Ionicons color={colors.text} name="notifications-outline" size={23} />
            {hasUnreadNotifications ? (
              <View style={[styles.notificationDot, { backgroundColor: colors.success, borderColor: colors.card }]} />
            ) : null}
          </Pressable>
          <Pressable onPress={() => setShowSideMenu(true)} style={styles.settingsButton}>
            <Ionicons color={colors.text} name="menu-outline" size={24} />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.profileBlock}>
          <View style={styles.avatarArea}>
            <Pressable onPress={() => setShowPhotoPreview(true)}>
              {profilePhoto ? (
                <Image source={{ uri: profilePhoto }} style={styles.profileImage} />
              ) : (
                <AvatarInitials name={displayName} size={112} highlighted />
              )}
            </Pressable>
            <Pressable onPress={handleChangePhoto} style={styles.cameraButton}>
              <Ionicons color={falaColors.white} name="camera-outline" size={18} />
            </Pressable>
          </View>
          <Text style={[styles.name, { color: colors.text }]}>{displayName}</Text>
          {profileEmail ? (
            <Text style={[styles.email, { color: colors.muted }]}>{profileEmail}</Text>
          ) : null}
          <Pressable
            onPress={() => setShowDescriptionEditor(true)}
            style={[styles.descriptionBadge, { backgroundColor: colors.primarySoft }]}
          >
            <Text style={[styles.descriptionText, { color: colors.primary }]} numberOfLines={2}>
              {profileDescription}
            </Text>
            <Ionicons color={colors.primary} name="pencil-outline" size={15} />
          </Pressable>
        </View>

        <View style={styles.statsGrid}>
          {statsWithValues.map((stat) => (
            <View key={stat.key} style={[styles.statCard, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons color={stat.color} name={stat.icon} size={25} />
              <Text style={[styles.statValue, { color: colors.text }]}>{stat.value}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>{t(`profile.stats.${stat.key}`)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("profile.achievements")}</Text>
          <Pressable onPress={() => setShowAllAchievements((value) => !value)}>
            <Text style={styles.sectionAction}>
              {showAllAchievements ? t("profile.viewLess") : t("profile.viewAll", { count: achievements.length })}
            </Text>
          </Pressable>
        </View>

        {showAllAchievements ? (
          <View style={styles.achievementGrid}>
            {visibleAchievements.map((achievement) => (
              <AchievementCard
                key={achievement.label}
                achievement={achievement}
                colors={colors}
                compact={false}
              />
            ))}
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.achievementRow}
          >
            {visibleAchievements.map((achievement) => (
              <AchievementCard
                key={achievement.label}
                achievement={achievement}
                colors={colors}
                compact
              />
            ))}
          </ScrollView>
        )}

        <Text style={[styles.sectionTitle, styles.settingsSectionTitle, { color: colors.text }]}>{t("profile.settings")}</Text>
        <View style={[styles.settingsList, sharedShadow, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingRow
            icon="notifications-outline"
            label={t("profile.notifications")}
            colors={colors}
            right={
              <Switch
                onValueChange={setNotifications}
                thumbColor={falaColors.white}
                trackColor={{ false: colors.cardSoft, true: colors.primary }}
                value={notifications}
              />
            }
          />
          <SettingRow
            icon="moon-outline"
            label={t("profile.darkMode")}
            colors={colors}
            right={
              <Switch
                onValueChange={setDarkMode}
                thumbColor={falaColors.white}
                trackColor={{ false: colors.cardSoft, true: colors.primary }}
                value={darkMode}
              />
            }
          />
          <SettingRow
            icon="globe-outline"
            label={t("profile.language")}
            colors={colors}
            onPress={() => setShowLanguages((value) => !value)}
            right={
              <View style={styles.languageRight}>
                <Text style={[styles.rightText, { color: colors.muted }]}>{selectedLanguageName}</Text>
                <Ionicons
                  color={colors.muted}
                  name={showLanguages ? "chevron-down" : "chevron-forward"}
                  size={18}
                />
              </View>
            }
          />
          {showLanguages ? (
            <View style={[styles.languageList, { backgroundColor: colors.cardSoft, borderBottomColor: colors.border }]}>
              {languages.map((language) => (
                <Pressable
                  key={language.code}
                  onPress={() => handleLanguageSelect(language.code)}
                  style={styles.languageItem}
                >
                  <Text style={[styles.languageName, { color: colors.text }]}>{language.name}</Text>
                  {selectedLanguage === language.code ? (
                    <Ionicons color={colors.primary} name="checkmark" size={20} />
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}
          <SettingRow icon="help-circle-outline" label={t("profile.help")} colors={colors} />
          <SettingRow
            icon="log-out-outline"
            label={t("profile.logout")}
            colors={colors}
            danger
            last
            onPress={() => setShowLogoutConfirm(true)}
          />
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.muted }]}>Fla Fôlô</Text>
          <Text style={[styles.footerVersion, { color: colors.muted }]}>{t("profile.version")}</Text>
        </View>
      </ScrollView>
      <Modal animationType="fade" transparent visible={showPhotoPreview} onRequestClose={() => setShowPhotoPreview(false)}>
        <Pressable onPress={() => setShowPhotoPreview(false)} style={styles.photoOverlay}>
          {profilePhoto ? (
            <Image source={{ uri: profilePhoto }} style={styles.previewImage} />
          ) : (
            <AvatarInitials name={displayName} size={180} highlighted />
          )}
        </Pressable>
      </Modal>
      <Modal animationType="fade" transparent visible={showSideMenu} onRequestClose={() => setShowSideMenu(false)}>
        <Pressable onPress={() => setShowSideMenu(false)} style={styles.sideOverlay} {...profileSwipeResponder.panHandlers}>
          <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.sideMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Pressable onPress={() => setShowSideMenu(false)} style={styles.sideClose}>
              <Ionicons color={colors.text} name="close" size={22} />
            </Pressable>
            <View style={styles.sideBrand}>
              <Image source={require("../../assets/Fla-Folo-Icon.png")} style={styles.sideLogo} />
              <Text style={[styles.sideTitle, { color: colors.text }]}>Fla Fôlô</Text>
              <Text style={[styles.sideDescription, { color: colors.muted }]}>
                O melhor app para aprender crioulo forro.
              </Text>
            </View>
            <View style={styles.sideActions}>
              <SideMenuRow colors={colors} icon="create-outline" label="Editar perfil" onPress={() => handleSideAction("Editar perfil")} />
              <SideMenuRow colors={colors} icon="star-outline" label="Avaliar aplicativo" onPress={() => handleSideAction("Avaliar aplicativo")} />
              <SideMenuRow colors={colors} icon="information-circle-outline" label="Sobre nos" onPress={() => handleSideAction("Sobre nos")} />
              <SideMenuRow colors={colors} icon="shield-checkmark-outline" label="Politica de privacidade" onPress={() => handleSideAction("Politica de privacidade")} />
              <SideMenuRow colors={colors} icon="help-circle-outline" label="Ajuda e feedback" onPress={() => handleSideAction("Ajuda e feedback")} />
              <SideMenuRow colors={colors} icon="mail-outline" label="Contacte-nos" onPress={() => handleSideAction("Contacte-nos")} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <NotificationsModal
        colors={colors}
        onClose={() => setShowNotifications(false)}
        visible={showNotifications}
      />
      <InfoModal
        colors={colors}
        onClose={() => setSideMessage(null)}
        title={sideMessage}
        visible={Boolean(sideMessage)}
      />
      <Modal animationType="fade" transparent visible={showEditProfile} onRequestClose={() => setShowEditProfile(false)}>
        <Pressable onPress={() => setShowEditProfile(false)} style={styles.confirmOverlay}>
          <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.infoCard, sharedShadow, { backgroundColor: colors.card }]}>
            <Text style={[styles.confirmTitle, { color: colors.text }]}>Editar perfil</Text>
            <Pressable onPress={handleChangePhoto} style={styles.editPhotoButton}>
              {profilePhoto ? <Image source={{ uri: profilePhoto }} style={styles.editPhoto} /> : <AvatarInitials name={nameDraft || displayName} size={78} highlighted />}
              <View style={[styles.editPhotoBadge, { backgroundColor: colors.primary }]}>
                <Ionicons color={falaColors.white} name="camera-outline" size={15} />
              </View>
            </Pressable>
            <TextInput
              onChangeText={setNameDraft}
              placeholder="Nome"
              placeholderTextColor={colors.muted}
              style={[styles.profileInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardSoft }]}
              value={nameDraft}
            />
            <TextInput
              multiline
              onChangeText={setDescriptionDraft}
              placeholder="Descrição"
              placeholderTextColor={colors.muted}
              style={[styles.descriptionInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardSoft }]}
              value={descriptionDraft}
            />
            <View style={styles.confirmActions}>
              <Pressable onPress={() => setShowEditProfile(false)} style={[styles.confirmButton, { borderColor: colors.border }]}>
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancelar</Text>
              </Pressable>
              <Pressable onPress={handleSaveProfile} style={[styles.confirmButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                <Text style={styles.logoutText}>Guardar</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <Modal
        animationType="fade"
        transparent
        visible={showDescriptionEditor}
        onRequestClose={() => setShowDescriptionEditor(false)}
      >
        <Pressable onPress={() => setShowDescriptionEditor(false)} style={styles.confirmOverlay}>
          <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.infoCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.confirmTitle, { color: colors.text }]}>Descricao</Text>
            <TextInput
              multiline
              onChangeText={setDescriptionDraft}
              placeholder="Escreve uma pequena descricao..."
              placeholderTextColor={colors.muted}
              style={[
                styles.descriptionInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardSoft },
              ]}
              value={descriptionDraft}
            />
            <View style={styles.confirmActions}>
              <Pressable onPress={() => setShowDescriptionEditor(false)} style={[styles.confirmButton, { borderColor: colors.border }]}>
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancelar</Text>
              </Pressable>
              <Pressable onPress={handleSaveDescription} style={[styles.confirmButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                <Text style={styles.logoutText}>Guardar</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <Modal
        animationType="fade"
        transparent
        visible={showLogoutConfirm}
        onRequestClose={() => setShowLogoutConfirm(false)}
      >
        <Pressable onPress={() => setShowLogoutConfirm(false)} style={styles.confirmOverlay}>
          <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.confirmCard, sharedShadow, { backgroundColor: colors.card }]}>
            <Text style={[styles.confirmTitle, { color: colors.text }]}>Sair da conta?</Text>
            <Text style={[styles.confirmText, { color: colors.muted }]}>
              Vais voltar ao onboarding para poder entrar ou criar outro usuario.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable onPress={() => setShowLogoutConfirm(false)} style={[styles.confirmButton, { borderColor: colors.border }]}>
                <Text style={[styles.cancelText, { color: colors.text }]}>Cancelar</Text>
              </Pressable>
              <Pressable onPress={handleLogout} style={[styles.confirmButton, styles.logoutButton]}>
                <Text style={styles.logoutText}>Sair</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SideMenuRow({ colors, icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.sideRow, { borderBottomColor: colors.border }]}>
      <Ionicons color={colors.primary} name={icon} size={21} />
      <Text style={[styles.sideRowText, { color: colors.text }]}>{label}</Text>
      <Ionicons color={colors.muted} name="chevron-forward" size={18} />
    </Pressable>
  );
}

function NotificationsModal({ colors, onClose, visible }) {
  const notifications = [
    { icon: "flame-outline", title: "Sequencia ativa", text: "Continua hoje para manter o teu ritmo." },
    { icon: "chatbubble-outline", title: "Nova mensagem", text: "Tens conversas recentes para responder." },
    { icon: "trophy-outline", title: "Ranking", text: "Ganha XP para subir no top 3." },
  ];

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.confirmOverlay}>
        <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.infoCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.confirmTitle, { color: colors.text }]}>Notificacoes</Text>
          {notifications.map((item) => (
            <View key={item.title} style={[styles.notificationItem, { borderBottomColor: colors.border }]}>
              <Ionicons color={colors.primary} name={item.icon} size={22} />
              <View style={styles.notificationText}>
                <Text style={[styles.notificationTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.notificationBody, { color: colors.muted }]}>{item.text}</Text>
              </View>
            </View>
          ))}
          <Pressable onPress={onClose} style={[styles.infoButton, { backgroundColor: colors.primary }]}>
            <Text style={styles.logoutText}>Fechar</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function InfoModal({ colors, onClose, title, visible }) {
  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.confirmOverlay}>
        <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.infoCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.confirmTitle, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.confirmText, { color: colors.muted }]}>
            Esta opcao ja esta ligada ao menu e pode receber conteudo real quando estiveres pronto.
          </Text>
          <Pressable onPress={onClose} style={[styles.infoButton, { backgroundColor: colors.primary }]}>
            <Text style={styles.logoutText}>OK</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function SettingRow({ icon, label, right, rightText, danger, last, onPress, colors = falaColors }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.settingRow, !last && styles.settingBorder, { borderBottomColor: colors.border }]}
    >
      <View style={styles.settingLeft}>
        <Ionicons color={danger ? "#EF4444" : colors.muted} name={icon} size={22} />
        <Text style={[styles.settingLabel, { color: colors.text }, danger && styles.dangerText]}>{label}</Text>
      </View>
      {right || (rightText ? <Text style={[styles.rightText, { color: colors.muted }]}>{rightText}</Text> : null)}
    </Pressable>
  );
}

function AchievementCard({ achievement, compact, colors = falaColors }) {
  return (
    <View
      style={[
        styles.achievementCard,
        compact ? styles.achievementCardCompact : styles.achievementCardGrid,
        achievement.achieved
          ? { backgroundColor: colors.primarySoft, borderColor: colors.primary }
          : { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View
        style={[
          styles.achievementIcon,
          { backgroundColor: achievement.achieved ? colors.primarySoft : colors.cardSoft },
        ]}
      >
        <Ionicons
          color={achievement.achieved ? colors.primary : colors.muted}
          name={achievement.icon}
          size={26}
        />
      </View>
      <Text
        style={[
          styles.achievementLabel,
          { color: achievement.achieved ? colors.primary : colors.muted },
        ]}
        numberOfLines={2}
      >
        {achievement.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  header: {
    alignItems: "center",
    backgroundColor: falaColors.white,
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  headerTitle: {
    color: falaColors.text,
    fontSize: 19,
    fontWeight: "900",
  },
  settingsButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    position: "relative",
    width: 36,
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  notificationDot: {
    borderColor: falaColors.white,
    borderRadius: 6,
    borderWidth: 2,
    height: 11,
    position: "absolute",
    right: 5,
    top: 5,
    width: 11,
  },
  content: {
    paddingBottom: 112,
  },
  profileBlock: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  avatarArea: {
    position: "relative",
  },
  profileImage: {
    borderRadius: 56,
    height: 112,
    width: 112,
  },
  cameraButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderColor: falaColors.white,
    borderRadius: 20,
    borderWidth: 4,
    bottom: 0,
    height: 40,
    justifyContent: "center",
    position: "absolute",
    right: 0,
    width: 40,
  },
  photoOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.82)",
    flex: 1,
    justifyContent: "center",
    padding: 22,
  },
  previewImage: {
    borderRadius: 16,
    height: 340,
    maxWidth: 340,
    width: "100%",
  },
  sideOverlay: {
    alignItems: "flex-end",
    backgroundColor: "rgba(0,0,0,0.32)",
    flex: 1,
  },
  sideMenu: {
    borderLeftWidth: 1,
    borderTopLeftRadius: 24,
    height: "100%",
    paddingHorizontal: 18,
    paddingTop: 34,
    width: "82%",
  },
  sideClose: {
    alignItems: "center",
    alignSelf: "flex-end",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  sideBrand: {
    alignItems: "center",
    paddingBottom: 16,
  },
  sideLogo: {
    borderRadius: 18,
    height: 64,
    width: 64,
  },
  sideTitle: {
    fontSize: 22,
    fontWeight: "900",
    marginTop: 12,
  },
  sideDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
    marginTop: 5,
    textAlign: "center",
  },
  sideActions: {
    marginTop: 8,
  },
  sideRow: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 52,
  },
  sideRowText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
  },
  name: {
    color: falaColors.text,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 14,
  },
  email: {
    fontSize: 13,
    marginTop: 3,
  },
  profileInput: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 15,
    marginTop: 16,
    minHeight: 50,
    paddingHorizontal: 12,
  },
  editPhotoButton: {
    alignSelf: "center",
    marginTop: 14,
    position: "relative",
  },
  editPhoto: {
    borderRadius: 42,
    height: 84,
    width: 84,
  },
  editPhotoBadge: {
    alignItems: "center",
    borderRadius: 14,
    bottom: 0,
    height: 28,
    justifyContent: "center",
    position: "absolute",
    right: -2,
    width: 28,
  },
  descriptionBadge: {
    alignItems: "center",
    backgroundColor: falaColors.primarySoft,
    borderRadius: 999,
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
    maxWidth: "92%",
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  descriptionText: {
    color: falaColors.primary,
    flexShrink: 1,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 18,
    textAlign: "center",
  },
  statsGrid: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
  },
  statCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 18,
    borderWidth: 1,
    flex: 1,
    minHeight: 118,
    padding: 13,
  },
  statValue: {
    color: falaColors.text,
    fontSize: 23,
    fontWeight: "900",
    marginTop: 8,
  },
  statLabel: {
    color: falaColors.muted,
    fontSize: 11,
    marginTop: 2,
    textAlign: "center",
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 24,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    color: falaColors.text,
    fontSize: 18,
    fontWeight: "900",
  },
  settingsSectionTitle: {
    marginLeft: 20,
    marginTop: 24,
  },
  sectionAction: {
    color: falaColors.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  achievementRow: {
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  achievementGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    overflow: "hidden",
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  achievementCard: {
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    minHeight: 116,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  achievementCardCompact: {
    width: 96,
  },
  achievementCardGrid: {
    width: "47.8%",
  },
  achievementOn: {
    backgroundColor: falaColors.primarySoft,
    borderColor: "rgba(11,110,79,0.28)",
  },
  achievementOff: {
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    opacity: 0.55,
  },
  achievementIcon: {
    alignItems: "center",
    borderRadius: 15,
    height: 52,
    justifyContent: "center",
    width: 52,
  },
  achievementIconOn: {
    backgroundColor: "rgba(11,110,79,0.12)",
  },
  achievementIconOff: {
    backgroundColor: falaColors.cardSoft,
  },
  achievementLabel: {
    fontSize: 11,
    fontWeight: "900",
    marginTop: 7,
    textAlign: "center",
  },
  achievementLabelOn: {
    color: falaColors.primary,
  },
  achievementLabelOff: {
    color: falaColors.muted,
  },
  settingsList: {
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 20,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 12,
    overflow: "hidden",
  },
  settingRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  settingBorder: {
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
  },
  settingLeft: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  settingLabel: {
    color: falaColors.text,
    fontSize: 15,
    fontWeight: "700",
  },
  dangerText: {
    color: "#EF4444",
  },
  rightText: {
    color: falaColors.muted,
    fontSize: 13,
  },
  languageRight: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
  },
  languageList: {
    backgroundColor: falaColors.cardSoft,
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
    paddingVertical: 6,
  },
  languageItem: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: 52,
  },
  languageName: {
    color: falaColors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  footer: {
    alignItems: "center",
    marginTop: 28,
  },
  footerText: {
    color: falaColors.muted,
    fontSize: 12,
  },
  footerVersion: {
    color: "rgba(95,107,95,0.55)",
    fontSize: 11,
    marginTop: 2,
  },
  confirmOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.38)",
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  confirmCard: {
    borderRadius: 24,
    padding: 20,
    width: "100%",
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  confirmText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
    textAlign: "center",
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  confirmButton: {
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 50,
  },
  logoutButton: {
    backgroundColor: "#EF4444",
    borderColor: "#EF4444",
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "900",
  },
  logoutText: {
    color: falaColors.white,
    fontSize: 15,
    fontWeight: "900",
  },
  infoCard: {
    borderRadius: 22,
    padding: 18,
    width: "100%",
  },
  notificationItem: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 64,
  },
  notificationText: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 15,
    fontWeight: "900",
  },
  notificationBody: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  infoButton: {
    alignItems: "center",
    borderRadius: 14,
    justifyContent: "center",
    marginTop: 14,
    minHeight: 48,
  },
  descriptionInput: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 14,
    minHeight: 104,
    padding: 12,
    textAlignVertical: "top",
  },
});
