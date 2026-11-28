import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import AuthModal from "../components/AuthModal";
import { onboardingGoals, onboardingProficiencyLevels } from "./onboardingData";
import { loginAnonimo } from "../services/authService";
import { uploadProfilePhotoAsync } from "../services/cloudinaryService";
import { createInitialProgress } from "../services/progressService";
import { createOfflineUserId, saveLocalProfile } from "../services/sessionService";
import { saveUser } from "../services/userService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";

const osssoboImage = require("../../assets/osssobo.jpeg");
const onboardingLanguages = [
  { code: "pt", name: "Português" },
  { code: "for", name: "Forro" },
  { code: "en", name: "English" },
  { code: "fr", name: "Français" },
];

const onboardingCopy = {
  pt: {
    welcomeTitle: "Bem-vindo ao Fla Fôlô",
    welcomeSubtitle: "Aprenda Forro de forma simples e divertida",
    start: "Começar",
    account: "Já tem uma conta?",
    login: "Iniciar sessão",
    nameTitle: "Como você quer ser chamado?",
    nameSubtitle: "Queremos deixar sua experiência mais pessoal",
    namePlaceholder: "Digite seu nome...",
    continue: "Continuar",
    step: "Passo",
    photoTitle: "Adicione uma foto de perfil",
    photoSubtitle: "Deixe sua conta com a sua cara",
    add: "Adicionar",
    addPhoto: "Adicionar foto",
    skip: "Pular",
    proficiencyTitle: "Quanto você já sabe do idioma?",
    proficiencySubtitle: "Isso ajuda a escolher um ponto de partida melhor para ti",
    goalTitle: "Por que quer aprender Forro?",
    goalSubtitle: "Isso nos ajuda a personalizar seu aprendizado",
    readyTitle: "Tudo pronto, {name}!",
    readySubtitle: "Sua jornada de aprendizado está pronta para começar",
    startLearning: "Começar a aprender",
    chooseLanguage: "Escolher idioma",
    noticeTitle: "Atenção",
    understood: "Entendi",
    photoPermission: "Permite acesso às fotos para escolher a tua imagem de perfil.",
    startError: "Não foi possível iniciar. Tenta novamente.",
    goals: { friends: "Conversar com amigos", culture: "Aprender cultura", travel: "Viagem", work: "Trabalho", curiosity: "Curiosidade" },
    proficiency: { none: "Não sei nada", few_words: "Sei apenas algumas palavras", simple_conversation: "Consigo manter uma conversa simples", fluent: "Sou fluente" },
  },
  en: {
    welcomeTitle: "Welcome to Fla Fôlô",
    welcomeSubtitle: "Learn Forro in a simple and fun way",
    start: "Start",
    account: "Already have an account?",
    login: "Sign in",
    nameTitle: "What should we call you?",
    nameSubtitle: "Let’s make your experience more personal",
    namePlaceholder: "Enter your name...",
    continue: "Continue",
    step: "Step",
    photoTitle: "Add a profile photo",
    photoSubtitle: "Give your account your own style",
    add: "Add",
    addPhoto: "Add photo",
    skip: "Skip",
    proficiencyTitle: "How much of the language do you know?",
    proficiencySubtitle: "This helps us choose a better starting point",
    goalTitle: "Why do you want to learn Forro?",
    goalSubtitle: "This helps us personalize your learning",
    readyTitle: "All set, {name}!",
    readySubtitle: "Your learning journey is ready to begin",
    startLearning: "Start learning",
    chooseLanguage: "Choose language",
    noticeTitle: "Attention",
    understood: "Got it",
    photoPermission: "Allow photo access to choose your profile picture.",
    startError: "Could not start. Please try again.",
    goals: { friends: "Talk with friends", culture: "Learn about culture", travel: "Travel", work: "Work", curiosity: "Curiosity" },
    proficiency: { none: "I know nothing", few_words: "I know a few words", simple_conversation: "I can hold a simple conversation", fluent: "I am fluent" },
  },
  fr: {
    welcomeTitle: "Bienvenue sur Fla Fôlô",
    welcomeSubtitle: "Apprenez le forro simplement et avec plaisir",
    start: "Commencer",
    account: "Vous avez déjà un compte ?",
    login: "Se connecter",
    nameTitle: "Comment voulez-vous être appelé ?",
    nameSubtitle: "Rendons votre expérience plus personnelle",
    namePlaceholder: "Entrez votre nom...",
    continue: "Continuer",
    step: "Étape",
    photoTitle: "Ajoutez une photo de profil",
    photoSubtitle: "Personnalisez votre compte",
    add: "Ajouter",
    addPhoto: "Ajouter une photo",
    skip: "Passer",
    proficiencyTitle: "Quel est votre niveau dans la langue ?",
    proficiencySubtitle: "Cela nous aide à choisir un meilleur départ",
    goalTitle: "Pourquoi voulez-vous apprendre le forro ?",
    goalSubtitle: "Cela nous aide à personnaliser votre apprentissage",
    readyTitle: "Tout est prêt, {name} !",
    readySubtitle: "Votre parcours d’apprentissage est prêt à commencer",
    startLearning: "Commencer à apprendre",
    chooseLanguage: "Choisir la langue",
    noticeTitle: "Attention",
    understood: "Compris",
    photoPermission: "Autorisez l’accès aux photos pour choisir votre image de profil.",
    startError: "Impossible de démarrer. Réessayez.",
    goals: { friends: "Parler avec des amis", culture: "Découvrir la culture", travel: "Voyage", work: "Travail", curiosity: "Curiosité" },
    proficiency: { none: "Je ne sais rien", few_words: "Je connais quelques mots", simple_conversation: "Je peux tenir une conversation simple", fluent: "Je parle couramment" },
  },
};

export default function OnboardingFlow({ initialAuthProfile, onComplete }) {
  const [step, setStep] = useState(initialAuthProfile?.authNeedsOnboarding ? 2 : 1);
  const [authProfile, setAuthProfile] = useState(initialAuthProfile || null);
  const [name, setName] = useState("");
  const [profileImage, setProfileImage] = useState(null);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [selectedProficiency, setSelectedProficiency] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState(initialAuthProfile?.idioma || "pt");
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const copy = onboardingCopy[selectedLanguage === "en" || selectedLanguage === "fr" ? selectedLanguage : "pt"];

  const totalSteps = 5;
  const displayName = name.trim() || (selectedLanguage === "en" ? "Friend" : selectedLanguage === "fr" ? "Ami" : "Amigo");
  const progressStep = step === 1 ? 0 : step >= 6 ? 5 : step - 1;
  const progress = `${(progressStep / totalSteps) * 100}%`;
  const selectedGoalLabel = copy.goals[selectedGoal] || "";
  const selectedProficiencyLabel = copy.proficiency[selectedProficiency] || "";

  useEffect(() => {
    if (initialAuthProfile?.authNeedsOnboarding) {
      setAuthProfile(initialAuthProfile);
      setStep(2);
    }
  }, [initialAuthProfile]);

  const nextStep = () => {
    setStep((current) => Math.min(current + 1, 6));
  };

  const previousStep = () => {
    setStep((current) => Math.max(current - 1, 1));
  };

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setNotice(copy.photoPermission);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setProfileImage(result.assets[0].uri);
    }
  };

  const finishOnboarding = async () => {
    setIsSaving(true);

    try {
      let user = authProfile?.uid ? { uid: authProfile.uid } : null;
      let loginTipo = authProfile?.loginTipo || "anonimo";
      let isOffline = false;

      if (!user) {
        try {
          const authUser = await loginAnonimo();
          if (authUser?.uid) {
            user = authUser;
          } else {
            throw new Error("Anonymous login unavailable");
          }
        } catch (authError) {
          console.log("Anonymous auth offline fallback:", authError?.message || authError);
          user = { uid: await createOfflineUserId() };
          loginTipo = "offline";
          isOffline = true;
        }
      }

      let uploadedPhoto = null;

      if (profileImage && !isOffline) {
        try {
          uploadedPhoto = await uploadProfilePhotoAsync(profileImage, user.uid);
        } catch (uploadError) {
          console.log("Cloudinary profile upload skipped:", uploadError?.message || uploadError);
        }
      }

      const profile = {
        ...(authProfile || {}),
        uid: user.uid,
        nome: displayName,
        foto: uploadedPhoto?.url || profileImage,
        fotoCloudinary: uploadedPhoto || null,
        objetivo: selectedGoal,
        objetivoLabel: selectedGoalLabel,
        nivelIdioma: selectedProficiency,
        nivelIdiomaLabel: selectedProficiencyLabel,
        nivel: "iniciante",
        loginTipo,
        isOffline,
        idioma: selectedLanguage,
        authNeedsOnboarding: false,
        criadoEm: new Date().toISOString(),
      };

      try {
        await saveUser(user.uid, profile);
      } catch (saveError) {
        console.log("Remote profile save skipped:", saveError?.message || saveError);
      }

      await createInitialProgress(user.uid);
      await saveLocalProfile(profile);
      onComplete({ ...profile, isFirstSession: true });
    } catch (error) {
      console.log(error);
      setNotice(copy.startError);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAuthSuccess = (nextProfile) => {
    if (nextProfile?.authNeedsOnboarding) {
      setAuthProfile(nextProfile);
      setShowAuthModal(false);
      setStep(2);
      return;
    }

    onComplete(nextProfile);
  };

  return (
    <SafeAreaView style={styles.safeArea} testID="onboarding-root">
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step > 1 ? (
          <Pressable onPress={previousStep} style={styles.backButton} testID="onboarding-back">
            <Ionicons color={falaColors.text} name="arrow-back" size={22} />
          </Pressable>
        ) : null}

        {step > 1 && step < 6 ? (
          <View style={styles.progressBlock}>
            <Text style={styles.progressLabel}>
              {copy.step} {progressStep} de {totalSteps}
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: progress }]} />
            </View>
          </View>
        ) : null}

        {step === 1 ? (
          <Pressable onPress={() => setShowLanguagePicker(true)} style={styles.topLanguageButton} testID="onboarding-language">
            <Ionicons color={falaColors.primary} name="globe-outline" size={17} />
            <Text style={styles.welcomeLanguageText}>{selectedLanguage.toUpperCase()}</Text>
          </Pressable>
        ) : null}

        <View style={styles.content}>
          {step === 1 ? (
            <WelcomeStep
              copy={copy}
              onLoginPress={() => setShowAuthModal(true)}
              onNext={nextStep}
            />
          ) : null}
          {step === 2 ? (
            <NameStep copy={copy} name={name} onChangeName={setName} onNext={nextStep} />
          ) : null}
          {step === 3 ? (
            <PhotoStep
              copy={copy}
              imageUri={profileImage}
              onPickImage={pickImage}
              onNext={nextStep}
              onSkip={nextStep}
            />
          ) : null}
          {step === 4 ? (
            <GoalStep
              copy={copy}
              selectedGoal={selectedGoal}
              onSelectGoal={setSelectedGoal}
              onNext={nextStep}
            />
          ) : null}
          {step === 5 ? (
            <ProficiencyStep
              copy={copy}
              selectedProficiency={selectedProficiency}
              onSelectProficiency={setSelectedProficiency}
              onNext={nextStep}
            />
          ) : null}
          {step === 6 ? (
            <FinishStep
              copy={copy}
              displayName={displayName}
              imageUri={profileImage}
              isSaving={isSaving}
              selectedGoal={selectedGoal}
              selectedGoalLabel={selectedGoalLabel}
              selectedProficiencyLabel={selectedProficiencyLabel}
              onFinish={finishOnboarding}
            />
          ) : null}
        </View>
      </ScrollView>
      <AuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onAuthSuccess={handleAuthSuccess}
      />
      <NoticeModal
        buttonText={copy.understood}
        message={notice}
        onClose={() => setNotice("")}
        title={copy.noticeTitle}
      />
      <Modal
        animationType="fade"
        transparent
        visible={showLanguagePicker}
        onRequestClose={() => setShowLanguagePicker(false)}
      >
        <Pressable style={styles.languageOverlay} onPress={() => setShowLanguagePicker(false)} testID="onboarding-language-overlay">
          <Pressable style={styles.languageModal} testID="onboarding-language-modal">
            <Text style={styles.languageModalTitle}>{copy.chooseLanguage}</Text>
            {onboardingLanguages.map((language) => (
              <Pressable
                key={language.code}
                onPress={() => {
                  setSelectedLanguage(language.code);
                  setShowLanguagePicker(false);
                }}
                style={styles.languageOption}
                testID={`onboarding-language-${language.code}`}
              >
                <Text style={styles.languageOptionText}>{language.name}</Text>
                {selectedLanguage === language.code ? (
                  <Ionicons color={falaColors.primary} name="checkmark" size={21} />
                ) : null}
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function NoticeModal({ buttonText, message, onClose, title }) {
  return (
    <Modal animationType="fade" transparent visible={Boolean(message)} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.noticeOverlay} testID="onboarding-notice-overlay">
        <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.noticeCard, sharedShadow]} testID="onboarding-notice">
          <Text style={styles.noticeTitle}>{title}</Text>
          <Text style={styles.noticeText}>{message}</Text>
          <Pressable onPress={onClose} style={styles.noticeButton} testID="onboarding-notice-close">
            <Text style={styles.noticeButtonText}>{buttonText}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PrimaryButton({ children, disabled, icon, loading, onPress }) {
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.primaryButton, (disabled || loading) && styles.disabledButton]}
      testID="onboarding-continue"
    >
      {loading ? <ActivityIndicator color={falaColors.white} /> : null}
      {!loading ? <Text style={styles.primaryButtonText}>{children}</Text> : null}
      {!loading && icon ? (
        <Ionicons color={falaColors.white} name={icon} size={21} />
      ) : null}
    </Pressable>
  );
}

function WelcomeStep({ copy, onLoginPress, onNext }) {
  return (
    <View style={styles.centerStep}>
      <Image source={osssoboImage} style={[styles.logoImage, sharedShadow]} />
      <Text style={styles.heroTitle}>{copy.welcomeTitle}</Text>
      <Text style={styles.heroSubtitle}>{copy.welcomeSubtitle}</Text>
      <PrimaryButton icon="chevron-forward-outline" onPress={onNext}>
        {copy.start}
      </PrimaryButton>
      <Pressable onPress={onLoginPress} style={styles.loginLink} testID="onboarding-login">
        <Text style={styles.loginLinkText}>
          {copy.account} <Text style={styles.loginLinkStrong}>{copy.login}</Text>
        </Text>
      </Pressable>
    </View>
  );
}

function NameStep({ copy, name, onChangeName, onNext }) {
  return (
    <View style={styles.step}>
      <Text style={styles.title}>{copy.nameTitle}</Text>
      <Text style={styles.subtitle}>{copy.nameSubtitle}</Text>
      <View style={styles.inputWrap}>
        <Ionicons color={falaColors.muted} name="person-outline" size={20} />
        <TextInput
          autoCapitalize="words"
          onChangeText={onChangeName}
          placeholder={copy.namePlaceholder}
          placeholderTextColor="rgba(95,107,95,0.55)"
          style={styles.input}
          testID="onboarding-name-input"
          value={name}
        />
      </View>
      <PrimaryButton
        disabled={!name.trim()}
        icon="chevron-forward-outline"
        onPress={onNext}
      >
        {copy.continue}
      </PrimaryButton>
    </View>
  );
}

function PhotoStep({ copy, imageUri, onPickImage, onNext, onSkip }) {
  return (
    <View style={styles.centerStep}>
      <Text style={styles.title}>{copy.photoTitle}</Text>
      <Text style={styles.subtitle}>{copy.photoSubtitle}</Text>
      <Pressable onPress={onPickImage} style={styles.photoButton} testID="onboarding-photo-picker">
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.photoPreview} />
        ) : (
          <View style={styles.photoEmpty}>
            <Ionicons color={falaColors.muted} name="camera-outline" size={36} />
            <Text style={styles.photoText}>{copy.add}</Text>
          </View>
        )}
      </Pressable>
      <PrimaryButton
        icon={imageUri ? "chevron-forward-outline" : "camera-outline"}
        onPress={imageUri ? onNext : onPickImage}
      >
        {imageUri ? copy.continue : copy.addPhoto}
      </PrimaryButton>
      {!imageUri ? (
        <Pressable onPress={onSkip} style={styles.ghostButton} testID="onboarding-photo-skip">
          <Text style={styles.ghostButtonText}>{copy.skip}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ProficiencyStep({ copy, selectedProficiency, onSelectProficiency, onNext }) {
  return (
    <View style={styles.step}>
      <Text style={styles.title}>{copy.proficiencyTitle}</Text>
      <Text style={styles.subtitle}>{copy.proficiencySubtitle}</Text>
      <View style={styles.goalList}>
        {onboardingProficiencyLevels.map((level) => {
          const selected = selectedProficiency === level.id;

          return (
            <Pressable
              key={level.id}
              onPress={() => onSelectProficiency(level.id)}
              style={[styles.goalCard, selected && styles.selectedGoalCard]}
              testID={`onboarding-proficiency-${level.id}`}
            >
              <View style={[styles.goalIcon, selected && styles.selectedGoalIcon]}>
                <Ionicons
                  color={selected ? falaColors.white : falaColors.muted}
                  name={level.icon}
                  size={23}
                />
              </View>
              <Text style={styles.goalLabel}>{copy.proficiency[level.id]}</Text>
              {selected ? (
                <View style={styles.checkCircle}>
                  <Ionicons color={falaColors.white} name="checkmark-outline" size={15} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton
        disabled={!selectedProficiency}
        icon="chevron-forward-outline"
        onPress={onNext}
      >
        {copy.continue}
      </PrimaryButton>
    </View>
  );
}

function GoalStep({ copy, selectedGoal, onSelectGoal, onNext }) {
  return (
    <View style={styles.step}>
      <Text style={styles.title}>{copy.goalTitle}</Text>
      <Text style={styles.subtitle}>{copy.goalSubtitle}</Text>
      <View style={styles.goalList}>
        {onboardingGoals.map((goal) => {
          const selected = selectedGoal === goal.id;

          return (
            <Pressable
              key={goal.id}
              onPress={() => onSelectGoal(goal.id)}
              style={[styles.goalCard, selected && styles.selectedGoalCard]}
              testID={`onboarding-goal-${goal.id}`}
            >
              <View style={[styles.goalIcon, selected && styles.selectedGoalIcon]}>
                <Ionicons
                  color={selected ? falaColors.white : falaColors.muted}
                  name={goal.icon}
                  size={23}
                />
              </View>
              <Text style={styles.goalLabel}>{copy.goals[goal.id]}</Text>
              {selected ? (
                <View style={styles.checkCircle}>
                  <Ionicons color={falaColors.white} name="checkmark-outline" size={15} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton
        disabled={!selectedGoal}
        icon="chevron-forward-outline"
        onPress={onNext}
      >
        {copy.continue}
      </PrimaryButton>
    </View>
  );
}

function FinishStep({
  copy,
  displayName,
  imageUri,
  isSaving,
  onFinish,
  selectedGoal,
  selectedGoalLabel,
  selectedProficiencyLabel,
}) {
  const selectedGoalIcon =
    onboardingGoals.find((goal) => goal.id === selectedGoal)?.icon || "sparkles-outline";

  return (
    <View style={styles.centerStep}>
      <View style={[styles.finalAvatar, sharedShadow]}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.finalAvatarImage} />
        ) : (
          <Image source={osssoboImage} style={styles.finalAvatarImage} />
        )}
      </View>
      <Text style={styles.heroTitle}>{copy.readyTitle.replace("{name}", displayName)}</Text>
      <Text style={styles.heroSubtitle}>{copy.readySubtitle}</Text>
      {selectedGoalLabel ? (
        <View style={styles.selectedGoalPill}>
          <Ionicons color={falaColors.primary} name={selectedGoalIcon} size={16} />
          <Text style={styles.selectedGoalText}>{selectedGoalLabel}</Text>
        </View>
      ) : null}
      {selectedProficiencyLabel ? (
        <View style={styles.selectedGoalPill}>
          <Ionicons color={falaColors.primary} name="school-outline" size={16} />
          <Text style={styles.selectedGoalText}>{selectedProficiencyLabel}</Text>
        </View>
      ) : null}
      <PrimaryButton
        icon="chevron-forward-outline"
        loading={isSaving}
        onPress={onFinish}
      >
        {copy.startLearning}
      </PrimaryButton>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  progressBlock: {
    backgroundColor: falaColors.white,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  progressLabel: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 8,
  },
  progressTrack: {
    backgroundColor: falaColors.cardSoft,
    borderRadius: 999,
    height: 5,
    overflow: "hidden",
  },
  progressFill: {
    backgroundColor: falaColors.primary,
    borderRadius: 999,
    height: "100%",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    padding: 22,
  },
  backButton: {
    alignItems: "center",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    left: 14,
    position: "absolute",
    top: 12,
    width: 40,
    zIndex: 4,
  },
  centerStep: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    width: "100%",
  },
  topLanguageButton: {
    alignItems: "center",
    borderColor: falaColors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    position: "absolute",
    right: 20,
    top: 14,
    zIndex: 4,
  },
  welcomeLanguageText: {
    color: falaColors.text,
    fontSize: 11,
    fontWeight: "900",
  },
  step: {
    width: "100%",
  },
  logoImage: {
    borderRadius: 28,
    height: 104,
    marginBottom: 24,
    width: 104,
  },
  heroTitle: {
    color: falaColors.text,
    fontSize: 27,
    fontWeight: "900",
    lineHeight: 34,
    marginBottom: 8,
    textAlign: "center",
  },
  heroSubtitle: {
    color: falaColors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 30,
    textAlign: "center",
  },
  title: {
    color: falaColors.text,
    fontSize: 23,
    fontWeight: "900",
    lineHeight: 30,
    marginBottom: 6,
  },
  subtitle: {
    color: falaColors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },
  inputWrap: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 18,
    borderWidth: 2,
    flexDirection: "row",
    gap: 10,
    marginBottom: 18,
    paddingHorizontal: 14,
  },
  input: {
    color: falaColors.text,
    flex: 1,
    fontSize: 16,
    paddingVertical: 14,
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 18,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 56,
    paddingHorizontal: 18,
    width: "100%",
  },
  disabledButton: {
    opacity: 0.48,
  },
  primaryButtonText: {
    color: falaColors.white,
    fontSize: 16,
    fontWeight: "900",
  },
  photoButton: {
    alignItems: "center",
    backgroundColor: falaColors.cardSoft,
    borderColor: falaColors.border,
    borderRadius: 64,
    borderStyle: "dashed",
    borderWidth: 4,
    height: 128,
    justifyContent: "center",
    marginBottom: 24,
    overflow: "hidden",
    width: 128,
  },
  photoPreview: {
    height: "100%",
    width: "100%",
  },
  photoEmpty: {
    alignItems: "center",
    gap: 5,
  },
  photoText: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "800",
  },
  ghostButton: {
    alignItems: "center",
    borderRadius: 18,
    marginTop: 8,
    minHeight: 52,
    justifyContent: "center",
    width: "100%",
  },
  ghostButtonText: {
    color: falaColors.muted,
    fontSize: 16,
    fontWeight: "800",
  },
  loginLink: {
    marginTop: 16,
    padding: 10,
  },
  loginLinkText: {
    color: falaColors.muted,
    fontSize: 14,
    fontWeight: "700",
  },
  loginLinkStrong: {
    color: falaColors.primary,
    fontWeight: "900",
  },
  goalList: {
    gap: 10,
    marginBottom: 18,
  },
  goalCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 16,
    borderWidth: 2,
    flexDirection: "row",
    gap: 12,
    minHeight: 62,
    padding: 10,
  },
  selectedGoalCard: {
    backgroundColor: falaColors.primarySoft,
    borderColor: falaColors.primary,
  },
  goalIcon: {
    alignItems: "center",
    backgroundColor: falaColors.cardSoft,
    borderRadius: 12,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  selectedGoalIcon: {
    backgroundColor: falaColors.primary,
  },
  goalLabel: {
    color: falaColors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
  },
  checkCircle: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 12,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  finalAvatar: {
    backgroundColor: falaColors.primary,
    borderRadius: 52,
    height: 104,
    marginBottom: 22,
    overflow: "hidden",
    width: 104,
  },
  finalAvatarImage: {
    height: "100%",
    width: "100%",
  },
  selectedGoalPill: {
    alignItems: "center",
    backgroundColor: falaColors.primarySoft,
    borderRadius: 999,
    flexDirection: "row",
    gap: 6,
    marginBottom: 28,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  selectedGoalText: {
    color: falaColors.primary,
    fontSize: 13,
    fontWeight: "900",
  },
  noticeOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.38)",
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  noticeCard: {
    backgroundColor: falaColors.card,
    borderRadius: 24,
    padding: 20,
    width: "100%",
  },
  noticeTitle: {
    color: falaColors.text,
    fontSize: 19,
    fontWeight: "900",
    textAlign: "center",
  },
  noticeText: {
    color: falaColors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
    textAlign: "center",
  },
  noticeButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 16,
    justifyContent: "center",
    marginTop: 18,
    minHeight: 50,
  },
  noticeButtonText: {
    color: falaColors.white,
    fontSize: 15,
    fontWeight: "900",
  },
  languageOverlay: {
    alignItems: "flex-end",
    backgroundColor: "rgba(15, 23, 42, 0.42)",
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 70,
  },
  languageModal: {
    backgroundColor: falaColors.card,
    borderRadius: 20,
    padding: 16,
    width: 220,
  },
  languageModalTitle: {
    color: falaColors.text,
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 8,
  },
  languageOption: {
    alignItems: "center",
    borderTopColor: falaColors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  languageOptionText: {
    color: falaColors.text,
    fontSize: 15,
    fontWeight: "700",
  },
});
