import { Ionicons } from "@expo/vector-icons";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  converterConta,
  getCurrentAuthUser,
  login,
  loginWithGoogleIdToken,
  register,
  sendVerificationEmail,
} from "../services/authService";
import { googleAuthConfig, isGoogleAuthConfigured } from "../config/googleAuth";
import { migrateAccountData } from "../services/accountMigrationService";
import { getUser } from "../services/userService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useAppTheme } from "../styles/themeContext";
import { useLocalization } from "../styles/localizationContext";

const GOOGLE_AUTH_ENABLED = isGoogleAuthConfigured();

WebBrowser.maybeCompleteAuthSession();

function GoogleAuthButton({ finishAuthentication, profile, setMessage, setIsSaving }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [googleRequest, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
    webClientId: googleAuthConfig.webClientId,
    expoClientId: googleAuthConfig.expoClientId || undefined,
    androidClientId: googleAuthConfig.androidClientId || undefined,
    iosClientId: googleAuthConfig.iosClientId || undefined,
  });

  const completeGoogleSignIn = useCallback(async (idToken) => {
    if (!idToken) {
      setMessage("Nao foi possivel obter o token do Google.");
      return;
    }

    setIsSaving(true);
    setMessage("");
    try {
      const credential = await loginWithGoogleIdToken(idToken);
      const user = credential.user;
      const remoteProfile = await getUser(user.uid);
      const needsOnboarding = !remoteProfile && !profile?.nome && !user.displayName;
      await finishAuthentication(user, "google", { needsOnboarding });
    } catch (error) {
      console.log("Google auth failed:", error?.message || error);
      setMessage("Nao foi possivel entrar com Google. Verifica a configuracao no Firebase.");
    } finally {
      setIsSaving(false);
    }
  }, [finishAuthentication, profile, setIsSaving, setMessage]);

  useEffect(() => {
    if (!googleResponse) return;
    if (googleResponse.type === "error") {
      setMessage("Login com Google cancelado ou falhou.");
    } else if (googleResponse.type === "success") {
      const idToken = googleResponse.authentication?.idToken || googleResponse.params?.id_token;
      completeGoogleSignIn(idToken);
    }
  }, [completeGoogleSignIn, googleResponse, setMessage]);

  const handleGooglePress = async () => {
    setMessage("");
    try {
      await promptGoogleAsync();
    } catch (error) {
      console.log("Google prompt failed:", error?.message || error);
      setMessage("Nao foi possivel iniciar o login com Google.");
    }
  };

  return (
    <Pressable
      accessibilityLabel={t("auth.google")}
      accessibilityRole="button"
      disabled={!googleRequest}
      onPress={handleGooglePress}
      testID="auth-google-button"
      style={[styles.googleButton, { backgroundColor: colors.primary }, !googleRequest && styles.disabledButton]}
    >
      <Ionicons color={falaColors.white} name="logo-google" size={20} />
      <Text style={styles.googleButtonText}>{t("auth.google")}</Text>
    </Pressable>
  );
}

export default function AuthModal({ locked = false, visible, onClose, onAuthSuccess, profile }) {
  const { colors } = useAppTheme();
  const [method, setMethod] = useState("email");
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [accountExists, setAccountExists] = useState(false);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const modalAnimation = useRef(new Animated.Value(0)).current;
  const isEmail = method === "email";

  const finishAuthentication = useCallback(async (user, loginTipo, options = {}) => {
    const { needsOnboarding = false } = options;
    const migration = await migrateAccountData(profile, user, loginTipo);
    const nextProfile = migration.profile;

    if (needsOnboarding) {
      onAuthSuccess?.({ ...nextProfile, authNeedsOnboarding: true });
      onClose?.();
      return;
    }

    onAuthSuccess?.({ profile: nextProfile, progress: migration.progress });
    onClose?.();
  }, [onAuthSuccess, onClose, profile]);

  useEffect(() => {
    if (visible) {
      Animated.spring(modalAnimation, { toValue: 1, damping: 18, stiffness: 220, mass: 0.7, useNativeDriver: true }).start();
    } else {
      modalAnimation.setValue(0);
    }
  }, [modalAnimation, visible]);

  useEffect(() => {
    if (!visible) {
      setStep("email");
      setMethod("email");
      setPassword("");
      setConfirmPassword("");
      setMessage("");
      setAccountExists(false);
    }
  }, [visible]);

  const close = () => {
    if (!isSaving) onClose?.();
  };

  const handleEmailContinue = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.includes("@")) {
      setMessage("Digite um email valido.");
      return;
    }

    setIsSaving(true);
    setMessage("");

    try {
      // O Firestore não deve ser consultado antes do utilizador estar autenticado.
      // A sessão anónima permite verificar o perfil sem abrir a base de dados ao público.
      setAccountExists(false);
      setStep("password");
    } catch (error) {
      console.log("Email check failed:", error?.message || error);
      setMessage("Nao consegui verificar este email agora. Tenta novamente.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordContinue = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (password.length < 6) {
      setMessage("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }

    if (!accountExists && password !== confirmPassword) {
      setMessage("As senhas nao condizem.");
      return;
    }

    setIsSaving(true);
    setMessage("");

    try {
      const currentUser = getCurrentAuthUser();
      let credential;

      if (accountExists) {
        credential = await login(normalizedEmail, password);
      } else if (currentUser?.isAnonymous) {
        try {
          credential = await converterConta(normalizedEmail, password);
        } catch (linkError) {
          if (linkError?.code !== "auth/email-already-in-use") {
            throw linkError;
          }
          credential = await login(normalizedEmail, password);
        }
      } else {
        try {
          credential = await register(normalizedEmail, password);
        } catch (registerError) {
          if (registerError?.code !== "auth/email-already-in-use") {
            throw registerError;
          }
          credential = await login(normalizedEmail, password);
        }
      }
      const user = credential.user;
      const remoteProfile = await getUser(user.uid);
      const needsOnboarding = !remoteProfile && !profile?.nome;

      await finishAuthentication(user, "email", { needsOnboarding });

      if (!accountExists && user.email && !user.emailVerified) {
        try {
          await sendVerificationEmail(user);
        } catch (verifyError) {
          console.log("Verification email failed:", verifyError?.message || verifyError);
        }
      }
    } catch (error) {
      console.log("Email auth failed:", error?.message || error);
      setMessage(
        error?.code === "auth/email-already-in-use"
          ? "Este email ja existe. Digite a senha da conta."
          : "Nao foi possivel continuar com este email."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const switchMethod = (nextMethod) => {
    setMethod(nextMethod);
    setStep(nextMethod);
    setMessage("");
  };

  if (!visible) return null;

  const content = (
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        pointerEvents="auto"
        style={[styles.overlay, locked && styles.lockedOverlay]}
      >
        <Pressable style={styles.backdrop} onPress={close} />
        <Animated.View style={[styles.modal, sharedShadow, { backgroundColor: colors.card, opacity: modalAnimation, transform: [{ translateY: modalAnimation.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }, { scale: modalAnimation.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}>
          {!locked ? (
            <Pressable onPress={close} style={styles.closeButton}>
              <Ionicons color={colors.muted} name="close" size={22} />
            </Pressable>
          ) : null}

          <Text style={[styles.title, { color: colors.text }]}>Iniciar sessao ou registar-se</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            {locked
              ? "Para ver o ranking tens de entrar com uma das contas de teste."
              : "Cria uma conta para guardar progresso, ranking e conversas."}
          </Text>

          {GOOGLE_AUTH_ENABLED ? (
            <GoogleAuthButton
              finishAuthentication={finishAuthentication}
              profile={profile}
              setIsSaving={setIsSaving}
              setMessage={setMessage}
            />
          ) : null}

          {isEmail ? (
            <>
              {step === "email" ? (
                <>
                  <Pressable onPress={() => switchMethod("phone")} style={[styles.secondaryButton, { borderColor: colors.border }]}>
                    <Ionicons color={colors.primary} name="call-outline" size={19} />
                    <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Continuar com telefone</Text>
                  </Pressable>
                  <Divider colors={colors} />
                  <InputRow
                    icon="mail-outline"
                    keyboardType="email-address"
                    onChangeText={setEmail}
                    placeholder="Digite o seu email"
                    value={email}
                  />
                  <PrimaryAction colors={colors} disabled={isSaving} loading={isSaving} onPress={handleEmailContinue}>
                    Continuar
                  </PrimaryAction>
                </>
              ) : (
                <>
                  <Pressable onPress={() => setStep("email")} style={styles.backStep}>
                    <Ionicons color={colors.primary} name="arrow-back" size={17} />
                    <Text style={[styles.backStepText, { color: colors.primary }]}>{email}</Text>
                  </Pressable>
                  <InputRow
                    icon="lock-closed-outline"
                    onChangeText={setPassword}
                    placeholder={accountExists ? "Senha" : "Nova senha"}
                    rightIcon={showPassword ? "eye-off-outline" : "eye-outline"}
                    onRightPress={() => setShowPassword((value) => !value)}
                    secureTextEntry={!showPassword}
                    value={password}
                  />
                  {!accountExists ? (
                    <InputRow
                      icon="shield-checkmark-outline"
                      onChangeText={setConfirmPassword}
                      placeholder="Repetir senha"
                      rightIcon={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                      onRightPress={() => setShowConfirmPassword((value) => !value)}
                      secureTextEntry={!showConfirmPassword}
                      value={confirmPassword}
                    />
                  ) : null}
                  <PrimaryAction colors={colors} disabled={isSaving} loading={isSaving} onPress={handlePasswordContinue}>
                    {accountExists ? "Entrar" : "Criar conta"}
                  </PrimaryAction>
                </>
              )}
            </>
          ) : (
            <>
              <InputRow
                icon="call-outline"
                keyboardType="phone-pad"
                onChangeText={setPhone}
                placeholder="Digite o seu telefone"
                value={phone}
              />
              <PrimaryAction
                colors={colors}
                disabled={isSaving}
                onPress={() => setMessage("Telefone precisa do provider Phone ativo no Firebase e do verificador nativo configurado.")}
              >
                Continuar com telefone
              </PrimaryAction>
              <Divider colors={colors} />
              <Pressable onPress={() => switchMethod("email")} style={[styles.secondaryButton, { borderColor: colors.border }]}>
                <Ionicons color={colors.primary} name="mail-outline" size={19} />
                <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Continuar com email</Text>
              </Pressable>
            </>
          )}

          {message ? (
            <View style={[styles.messageBox, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.messageText, { color: colors.text }]}>{message}</Text>
            </View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
  );

  if (locked) {
    return (
      <View pointerEvents="box-none" style={styles.lockedHost}>
        {content}
      </View>
    );
  }

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={close}>
      {content}
    </Modal>
  );
}

function PrimaryAction({ children, colors, disabled, loading, onPress }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.primaryButton, { backgroundColor: colors.primary }, disabled && styles.disabledButton]}>
      {loading ? <ActivityIndicator color={falaColors.white} /> : <Text style={styles.primaryButtonText}>{children}</Text>}
    </Pressable>
  );
}

function InputRow({ icon, onRightPress, rightIcon, ...props }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.inputWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
      <Ionicons color={colors.muted} name={icon} size={20} />
      <TextInput
        {...props}
        autoCapitalize="none"
        placeholderTextColor={colors.muted}
        style={[styles.input, { color: colors.text }]}
      />
      {rightIcon ? (
        <Pressable onPress={onRightPress} style={styles.inputIconButton}>
          <Ionicons color={colors.muted} name={rightIcon} size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

function Divider({ colors }) {
  return (
    <View style={styles.dividerRow}>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
      <Text style={[styles.dividerText, { color: colors.muted }]}>ou</Text>
      <View style={[styles.divider, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 18,
  },
  lockedHost: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
  },
  lockedOverlay: {
    justifyContent: "center",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.42)",
  },
  lockedBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.24)",
  },
  modal: {
    borderRadius: 26,
    maxWidth: 390,
    padding: 20,
    width: "100%",
  },
  closeButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    position: "absolute",
    right: 10,
    top: 10,
    width: 36,
    zIndex: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    paddingHorizontal: 26,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
    textAlign: "center",
  },
  googleButton: {
    alignItems: "center",
    backgroundColor: "#0B6E4F",
    borderRadius: 15,
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    marginTop: 18,
    minHeight: 50,
  },
  googleButtonText: {
    color: falaColors.white,
    fontSize: 15,
    fontWeight: "900",
  },
  inputWrap: {
    alignItems: "center",
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    gap: 9,
    marginTop: 11,
    paddingHorizontal: 13,
  },
  input: {
    flex: 1,
    fontSize: 15,
    minHeight: 48,
  },
  inputIconButton: {
    alignItems: "center",
    height: 40,
    justifyContent: "center",
    width: 34,
  },
  primaryButton: {
    alignItems: "center",
    borderRadius: 15,
    justifyContent: "center",
    marginTop: 12,
    minHeight: 50,
  },
  disabledButton: {
    opacity: 0.55,
  },
  primaryButtonText: {
    color: falaColors.white,
    fontSize: 15,
    fontWeight: "900",
  },
  dividerRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    marginVertical: 12,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: "700",
  },
  secondaryButton: {
    alignItems: "center",
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    gap: 9,
    justifyContent: "center",
    marginTop: 12,
    minHeight: 50,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: "900",
  },
  backStep: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 6,
    marginTop: 14,
    paddingVertical: 6,
  },
  backStepText: {
    fontSize: 13,
    fontWeight: "900",
  },
  messageBox: {
    borderRadius: 14,
    marginTop: 12,
    padding: 12,
  },
  messageText: {
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center",
  },
});
