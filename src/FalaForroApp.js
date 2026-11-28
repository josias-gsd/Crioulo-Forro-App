import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Appearance,
  Animated,
  BackHandler,
  PanResponder,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";

import BottomNav from "./components/BottomNav";
import AuthModal from "./components/AuthModal";
import NetworkStatusBar from "./components/NetworkStatusBar";
import ToastNotice from "./components/ToastNotice";
import AlphabetScreen from "./screens/AlphabetScreen";
import ChatScreen from "./screens/ChatScreen";
import CommunityScreen from "./screens/CommunityScreen";
import FalaHomeScreen from "./screens/FalaHomeScreen";
import GameMemoryScreen from "./screens/GameMemoryScreen";
import GameQuizScreen from "./screens/GameQuizScreen";
import GameSpeedScreen from "./screens/GameSpeedScreen";
import GamesScreen from "./screens/GamesScreen";
import LessonActiveScreen from "./screens/LessonActiveScreen";
import LessonDetailScreen from "./screens/LessonDetailScreen";
import LeadersScreen from "./screens/LeadersScreen";
import LessonsScreen from "./screens/LessonsScreen";
import ProfileScreen from "./screens/ProfileScreen";
import ShareScreen from "./screens/ShareScreen";
import TranslatorScreen from "./screens/TranslatorScreen";
import VocabularyScreen from "./screens/VocabularyScreen";
import { lessonItems } from "./data/falaForroData";
import {
  completeGame,
  getUserProgress,
  saveUserProgress,
} from "./services/progressService";
import { saveLocalProfile } from "./services/sessionService";
import { shareAppLink } from "./utils/shareApp";
import {
  configureThemeMode,
  falaColors,
  getThemeColors,
} from "./styles/falaForroTheme";
import {
  createTranslator,
  getSupportedLanguage,
  LocalizationContext,
} from "./styles/localizationContext";
import { ThemeContext } from "./styles/themeContext";

const THEME_STORAGE_KEY = "fala_forro_dark_mode";
const TAB_ORDER = ["home", "chat", "leaders", "profile"];

/**
 * Shell principal: navegação por tabs, ecrãs de aprendizagem e progresso do utilizador.
 */
export default function FalaForroApp({ onLogout, profile }) {
  const firstSessionLesson = profile?.isFirstSession
    ? lessonItems.find((item) => item.id === 1) || null
    : null;

  const [currentProfile, setCurrentProfile] = useState(profile);
  const [activeTab, setActiveTab] = useState("home");
  const [currentScreen, setCurrentScreen] = useState(
    firstSessionLesson ? "lessonActive" : "home",
  );
  const [progress, setProgress] = useState(null);
  const [selectedLesson, setSelectedLesson] = useState(firstSessionLesson);
  const [selectedRoom, setSelectedRoom] = useState("global");
  const [selectedRoomTitle, setSelectedRoomTitle] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalLocked, setAuthModalLocked] = useState(false);
  const authPromptTimer = useRef(null);
  const [newItemsByTab, setNewItemsByTab] = useState({
    chat: true,
    profile: true,
  });
  const [autoShowMissions, setAutoShowMissions] = useState(false);
  const [toast, setToast] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const tabTransition = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef(null);
  configureThemeMode(darkMode);
  const colors = getThemeColors(darkMode);
  const language = getSupportedLanguage(currentProfile?.idioma);
  const t = createTranslator(language);
  const shouldInviteAuth =
    currentProfile?.loginTipo !== "email" &&
    currentProfile?.loginTipo !== "google";

  useEffect(() => {
    setCurrentProfile(profile);
  }, [profile]);

  useEffect(() => {
    let mounted = true;

    const loadTheme = async () => {
      try {
        const storedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (mounted && storedTheme !== null) {
          setDarkMode(storedTheme === "true");
        }
      } catch (error) {
        console.log("Theme load failed:", error);
      } finally {
        if (mounted) {
          setThemeLoaded(true);
        }
      }
    };

    loadTheme();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!themeLoaded) return;

    AsyncStorage.setItem(THEME_STORAGE_KEY, String(darkMode)).catch((error) => {
      console.log("Theme save failed:", error);
    });
  }, [darkMode, themeLoaded]);

  useEffect(() => {
    Appearance.setColorScheme?.(darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    let mounted = true;

    const loadProgress = async () => {
      if (!currentProfile?.uid) return;

      try {
        const nextProgress = await getUserProgress(currentProfile.uid);
        if (mounted) {
          setProgress(nextProgress || {});
        }
      } catch (error) {
        console.log("Progress load failed:", error);
        if (mounted) {
          setProgress({});
        }
      }
    };

    loadProgress();

    return () => {
      mounted = false;
    };
  }, [currentProfile?.uid]);

  useEffect(() => {
    if (!shouldInviteAuth || !progress) return undefined;

    const hasCompletedLesson = (progress.completedLessons || []).length > 0;
    if (hasCompletedLesson) return undefined;

    authPromptTimer.current = setTimeout(() => {
      setAuthModalLocked(false);
      setShowAuthModal(true);
    }, 5 * 1000);

    return () => {
      if (authPromptTimer.current) {
        clearTimeout(authPromptTimer.current);
      }
    };
  }, [progress, shouldInviteAuth]);

  useEffect(() => () => {
    if (authPromptTimer.current) clearTimeout(authPromptTimer.current);
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const promptAuthSoon = (delay = 1400) => {
    if (!shouldInviteAuth) return;

    if (authPromptTimer.current) {
      clearTimeout(authPromptTimer.current);
    }

    authPromptTimer.current = setTimeout(() => {
      setAuthModalLocked(false);
      setShowAuthModal(true);
    }, delay);
  };

  const handleTabChange = (tab) => {
    const tabIndex = TAB_ORDER.indexOf(tab);
    const currentIndex = TAB_ORDER.indexOf(activeTab);
    const direction = tabIndex >= currentIndex ? 1 : -1;
    tabTransition.stopAnimation();
    tabTransition.setValue(direction * 28);

    if (tab !== "leaders" && authModalLocked) {
      setAuthModalLocked(false);
      setShowAuthModal(false);
    }

    setActiveTab(tab);
    Animated.spring(tabTransition, {
      toValue: 0,
      damping: 20,
      stiffness: 240,
      mass: 0.75,
      useNativeDriver: true,
    }).start();
    setNewItemsByTab((items) => ({ ...items, [tab]: false }));

    if (tab === "home") setCurrentScreen("home");
    if (tab === "chat") {
      setCurrentScreen("community");
      if (shouldInviteAuth) {
        setAuthModalLocked(false);
        setShowAuthModal(true);
      }
    }
    if (tab === "leaders") {
      setCurrentScreen("leaders");
      if (shouldInviteAuth && isOnline) {
        setAuthModalLocked(false);
        setShowAuthModal(true);
      }
    }
    if (tab === "profile") setCurrentScreen("profile");
  };

  const handleTabSwipe = (direction) => {
    const currentIndex = TAB_ORDER.indexOf(activeTab);
    const nextIndex = direction === "left"
      ? Math.min(TAB_ORDER.length - 1, currentIndex + 1)
      : Math.max(0, currentIndex - 1);
    if (nextIndex !== currentIndex) handleTabChange(TAB_ORDER[nextIndex]);
  };

  const swipeResponder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) =>
      ![
        "chatRoom",
        "lessonActive",
        "gameQuiz",
        "gameMemory",
        "gameSpeed",
        "community",
        "profile",
      ].includes(currentScreen) &&
      Math.abs(gesture.dx) > 58 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onMoveShouldSetPanResponder: (_, gesture) =>
      ![
        "chatRoom",
        "lessonActive",
        "gameQuiz",
        "gameMemory",
        "gameSpeed",
        "community",
        "profile",
      ].includes(currentScreen) &&
      Math.abs(gesture.dx) > 52 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderMove: (_, gesture) => {
      if (Math.abs(gesture.dx) > 42) {
        tabTransition.setValue(Math.max(-28, Math.min(28, gesture.dx * 0.35)));
      }
    },
    onPanResponderRelease: (_, gesture) => {
      const currentIndex = TAB_ORDER.indexOf(activeTab);
      if (currentIndex < 0) return;

      const nextIndex =
        gesture.dx < 0
          ? Math.min(TAB_ORDER.length - 1, currentIndex + 1)
          : Math.max(0, currentIndex - 1);

      if (nextIndex !== currentIndex) handleTabChange(TAB_ORDER[nextIndex]);
      else Animated.spring(tabTransition, { toValue: 0, damping: 20, stiffness: 240, useNativeDriver: true }).start();
    },
  });

  const handleNavigate = (screen) => {
    if (screen === "share") {
      shareAppLink();
      return;
    }

    if (screen === "profile") {
      setActiveTab("profile");
      setNewItemsByTab((items) => ({ ...items, profile: false }));
    }

    setCurrentScreen(screen);
  };

  const handleRoomSelect = (roomId, roomTitle) => {
    // Autenticação desabilitada por enquanto
    // if (shouldInviteAuth) {
    //   setAuthModalLocked(false);
    //   setShowAuthModal(true);
    //   return;
    // }

    setSelectedRoom(roomId);
    setSelectedRoomTitle(roomTitle || "");
    setCurrentScreen("chatRoom");
    if (shouldInviteAuth) {
      setAuthModalLocked(false);
      setShowAuthModal(true);
    }
  };

  const handleLessonSelect = (lesson) => {
    setSelectedLesson(lesson);
    setCurrentScreen("lessonActive");
  };

  const notifyProgressRewards = (previousProgress, nextProgress) => {
    const previous = previousProgress || {};
    const next = nextProgress || {};
    const messages = [];
    const xpDelta = (next.xp || 0) - (previous.xp || 0);
    const previousCompleted = new Set(
      (previous.dailyMissions || []).filter((mission) => mission.completed).map((mission) => mission.id),
    );
    const newlyCompleted = (next.dailyMissions || []).filter(
      (mission) => mission.completed && !previousCompleted.has(mission.id),
    );
    const previousClaimed = new Set(
      (previous.dailyMissions || []).filter((mission) => mission.claimed).map((mission) => mission.id),
    );
    const newlyClaimed = (next.dailyMissions || []).filter(
      (mission) => mission.claimed && !previousClaimed.has(mission.id),
    );
    const allCompleted =
      next.dailyMissions?.length > 0 &&
      next.dailyMissions.every((mission) => mission.completed) &&
      !(previous.dailyMissions?.length > 0 && previous.dailyMissions.every((mission) => mission.completed));

    if (xpDelta > 0) messages.push(t("rewards.xp", { count: xpDelta }));
    if (newlyCompleted.length) messages.push(t("rewards.completed", { count: newlyCompleted.length, suffix: newlyCompleted.length > 1 ? "ões" : "" }));
    if (newlyClaimed.length) messages.push(t("rewards.claimed", { count: newlyClaimed.reduce((sum, mission) => sum + (mission.reward || 0), 0) }));
    if (allCompleted) messages.push(t("rewards.allCompleted"));

    if (messages.length) {
      setToast({ title: t("rewards.title"), message: messages.join("\n") });
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 3200);
    }
  };

  const handleProgressUpdate = (nextProgress) => {
    notifyProgressRewards(progress, nextProgress);
    setProgress(nextProgress);
  };

  const handleLessonComplete = async (nextProgress) => {
    let resolvedProgress = nextProgress;

    if (currentProfile?.isFirstSession && (nextProgress?.streak || 0) < 1) {
      resolvedProgress = {
        ...nextProgress,
        streak: 1,
        lastStreakDate: new Date().toISOString().slice(0, 10),
      };

      if (currentProfile?.uid) {
        try {
          await saveUserProgress(currentProfile.uid, resolvedProgress);
        } catch (error) {
          console.log("First session streak save failed:", error);
        }
      }
    }

    handleProgressUpdate(resolvedProgress);

    if (currentProfile?.isFirstSession) {
      const updatedProfile = {
        ...currentProfile,
        isFirstSession: false,
        isReturning: false,
      };

      setCurrentProfile(updatedProfile);
      await saveLocalProfile(updatedProfile);
      setCurrentScreen("home");
      setActiveTab("home");
      setAutoShowMissions(true);
      return;
    }

    setCurrentScreen("lessons");
    promptAuthSoon(
      resolvedProgress?.streak > (progress?.streak || 0) ? 1200 : 2200,
    );
  };

  const handleBack = useCallback(() => {
    if (currentScreen === "chatRoom") {
      setCurrentScreen("community");
      setActiveTab("chat");
      return true;
    }

    if (currentScreen === "lessonDetail" || currentScreen === "lessonActive") {
      setCurrentScreen("lessons");
      return true;
    }

    if (["gameQuiz", "gameMemory", "gameSpeed"].includes(currentScreen)) {
      setCurrentScreen("games");
      return true;
    }

    if (currentScreen === "home") {
      return false;
    }

    setCurrentScreen("home");
    setActiveTab("home");
    return true;
  }, [currentScreen]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      handleBack,
    );

    return () => subscription.remove();
  }, [handleBack]);

  const handleGameComplete = async (gameId) => {
    setCurrentScreen("games");

    if (!currentProfile?.uid) return;

    try {
      const nextProgress = await completeGame(
        currentProfile.uid,
        progress,
        gameId,
      );
      handleProgressUpdate(nextProgress);
    } catch (error) {
      console.log("Game XP save failed:", error);
    }
  };

  const handleStartGame = (gameId) => {
    if (gameId === "memory") {
      setCurrentScreen("gameMemory");
      return;
    }

    if (gameId === "speed") {
      setCurrentScreen("gameSpeed");
      return;
    }

    if (gameId === "target") {
      setCurrentScreen("gameQuiz");
    }
  };

  const renderScreen = () => {
    switch (currentScreen) {
      case "translator":
        return <TranslatorScreen onBack={handleBack} />;
      case "lessons":
        return (
          <LessonsScreen
            onBack={handleBack}
            onLessonSelect={handleLessonSelect}
            progress={progress}
          />
        );
      case "lessonDetail":
        if (!selectedLesson) {
          return (
            <LessonsScreen
              onBack={handleBack}
              onLessonSelect={handleLessonSelect}
              progress={progress}
            />
          );
        }

        return (
          <LessonDetailScreen
            lesson={selectedLesson}
            onBack={handleBack}
            onComplete={handleLessonComplete}
            profile={currentProfile}
            progress={progress}
          />
        );
      case "lessonActive":
        if (!selectedLesson) {
          return (
            <LessonsScreen
              onBack={handleBack}
              onLessonSelect={handleLessonSelect}
              progress={progress}
            />
          );
        }

        return (
          <LessonActiveScreen
            lesson={selectedLesson}
            onBack={handleBack}
            onComplete={handleLessonComplete}
            profile={currentProfile}
            progress={progress}
            onProgressUpdate={handleProgressUpdate}
            onProfileUpdate={setCurrentProfile}
            isFirstSession={Boolean(currentProfile?.isFirstSession)}
          />
        );
      case "alphabet":
        return <AlphabetScreen onBack={handleBack} />;
      case "games":
        return (
          <GamesScreen onBack={handleBack} onStartGame={handleStartGame} progress={progress} />
        );
      case "gameQuiz":
        return (
          <GameQuizScreen onBack={handleBack} onComplete={handleGameComplete} />
        );
      case "gameMemory":
        return (
          <GameMemoryScreen
            onBack={handleBack}
            onComplete={handleGameComplete}
          />
        );
      case "gameSpeed":
        return (
          <GameSpeedScreen
            onBack={handleBack}
            onComplete={handleGameComplete}
          />
        );
      case "vocabulary":
        return (
          <VocabularyScreen
            onBack={handleBack}
            onProgressUpdate={handleProgressUpdate}
            profile={currentProfile}
            progress={progress}
          />
        );
      case "share":
        return <ShareScreen onBack={handleBack} />;
      case "community":
        return (
          <CommunityScreen
            onRoomSelect={handleRoomSelect}
            onTabSwipe={handleTabSwipe}
            profile={currentProfile}
          />
        );
      case "chatRoom":
        return (
          <ChatScreen
            onTabSwipe={handleTabSwipe}
            profile={currentProfile}
            roomId={selectedRoom}
            roomTitle={selectedRoomTitle}
            onBack={handleBack}
          />
        );
      case "leaders":
        return <LeadersScreen isOnline={isOnline} profile={currentProfile} />;
      case "profile":
        return (
          <ProfileScreen
            hasUnreadNotifications={newItemsByTab.profile}
            onNotificationsOpen={() =>
              setNewItemsByTab((items) => ({ ...items, profile: false }))
            }
            onLogout={onLogout}
            profile={currentProfile}
            progress={progress}
            onProfileUpdate={setCurrentProfile}
            onTabSwipe={handleTabSwipe}
          />
        );
      case "home":
      default:
        return (
          <FalaHomeScreen
            onNavigate={handleNavigate}
            profile={currentProfile}
            progress={progress}
            onProgressUpdate={handleProgressUpdate}
            onProfileUpdate={setCurrentProfile}
            autoShowMissions={autoShowMissions}
            onMissionsShown={() => setAutoShowMissions(false)}
          />
        );
    }
  };

  const hideBottomNav = [
    "chatRoom",
    "lessonActive",
    "gameQuiz",
    "gameMemory",
    "gameSpeed",
  ].includes(currentScreen);

  return (
    <LocalizationContext.Provider value={{ language, t }}>
      <ThemeContext.Provider value={{ colors, darkMode, setDarkMode }}>
        <ExpoStatusBar
          backgroundColor={colors.background}
          style={darkMode ? "light" : "dark"}
        />
        <SafeAreaView
          style={[styles.safeArea, { backgroundColor: colors.background }]}
        >
          <View style={[styles.shell, { backgroundColor: colors.background }]}>
            <NetworkStatusBar onStatusChange={setIsOnline} />
            <ToastNotice
              colors={colors}
              message={toast?.message}
              onHide={() => setToast(null)}
              title={toast?.title}
            />
            <View style={styles.gestureLayer} {...swipeResponder.panHandlers}>
              <Animated.View style={[styles.screenTransition, { transform: [{ translateX: tabTransition }], opacity: tabTransition.interpolate({ inputRange: [-28, 0, 28], outputRange: [0.86, 1, 0.86] }) }]}>
                {renderScreen()}
              </Animated.View>
            </View>
            {!hideBottomNav ? (
              <BottomNav
                activeTab={activeTab}
                onTabChange={handleTabChange}
                tabBadges={newItemsByTab}
              />
            ) : null}
            <AuthModal
              locked={authModalLocked}
              visible={showAuthModal}
              onClose={() => {
                setAuthModalLocked(false);
                setShowAuthModal(false);
              }}
              onAuthSuccess={async (result) => {
                setAuthModalLocked(false);
                const nextProfile = result?.profile || result;
                setCurrentProfile(nextProfile);

                if (result?.progress) {
                  setProgress(result.progress);
                  return;
                }

                if (nextProfile?.uid) {
                  try {
                    const nextProgress = await getUserProgress(nextProfile.uid);
                    setProgress(nextProgress);
                  } catch (error) {
                    console.log("Progress reload after auth failed:", error);
                  }
                }
              }}
              profile={currentProfile}
            />
          </View>
        </SafeAreaView>
      </ThemeContext.Provider>
    </LocalizationContext.Provider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: falaColors.background,
    flex: 1,
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight || 0 : 0,
  },
  shell: {
    backgroundColor: falaColors.background,
    flex: 1,
    position: "relative",
  },
  gestureLayer: {
    flex: 1,
  },
  screenTransition: {
    flex: 1,
  },
});
