import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";

import FalaForroApp from "./src/FalaForroApp";
import OnboardingFlow from "./src/onboarding/OnboardingFlow";
import {
  clearLocalProfile,
  getLocalProfile,
  saveLocalProfile,
} from "./src/services/sessionService";
import { falaColors } from "./src/styles/falaForroTheme";

/**
 * Ponto de entrada da app Fla Fôlô.
 * Decide entre onboarding, sessão autenticada ou carregamento inicial.
 */
export default function App() {
  const [profile, setProfile] = useState(null);
  const [pendingAuthProfile, setPendingAuthProfile] = useState(null);
  const [isBooting, setIsBooting] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadCachedProfile = async () => {
      try {
        // Seed de conteúdo em background - não bloqueia boot
        const cachedProfile = await getLocalProfile();
        if (cachedProfile && mounted) {
          setProfile(cachedProfile);
        }
      } catch (error) {
        console.log("Profile load failed:", error);
        // Cria perfil fallback mesmo se tudo falhar
        if (mounted) {
          // Sem perfil local, o utilizador deve passar pelo onboarding.
          setProfile(null);
        }
      } finally {
        if (mounted) {
          setIsBooting(false);
        }
      }
    };

    // Carrega perfil em cache sem esperar por autenticação
    loadCachedProfile();

    return () => {
      mounted = false;
    };
  }, []);

  const handleOnboardingComplete = async (nextProfile) => {
    await saveLocalProfile(nextProfile);
    setPendingAuthProfile(null);
    setProfile(nextProfile);
  };

  const handleLogout = async () => {
    await clearLocalProfile();
    setProfile(null);
  };

  return (
    <>
      <StatusBar backgroundColor={falaColors.background} style="dark" />
      {isBooting ? (
        <View style={styles.loadingScreen}>
          <Image source={require("./assets/Fla-Folo-Icon.png")} style={styles.loadingIcon} />
          <ActivityIndicator color={falaColors.primary} size="large" />
          <Text style={styles.loadingText}>A preparar o Fla Fôlô...</Text>
        </View>
      ) : profile ? (
        <FalaForroApp profile={profile} onLogout={handleLogout} />
      ) : (
        <OnboardingFlow
          initialAuthProfile={pendingAuthProfile}
          onComplete={handleOnboardingComplete}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    alignItems: "center",
    backgroundColor: falaColors.background,
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    color: falaColors.muted,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 14,
  },
  loadingIcon: {
    borderRadius: 28,
    height: 104,
    marginBottom: 18,
    width: 104,
  },
});
