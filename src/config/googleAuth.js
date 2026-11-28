const readEnv = (key) => {
  const value = process.env[key];
  return typeof value === "string" && value.trim() ? value.trim() : "";
};

export const googleAuthConfig = {
  webClientId: readEnv("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID"),
  // Expo Go uses a web OAuth client and the Expo AuthSession redirect.
  expoClientId:
    readEnv("EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID") ||
    readEnv("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID"),
  androidClientId: readEnv("EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID"),
  iosClientId: readEnv("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID"),
};

export const isGoogleAuthConfigured = () => Boolean(googleAuthConfig.webClientId);

export const getGoogleAuthMissingMessage = () =>
  "Configure EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID no ficheiro .env (Firebase Console → Authentication → Google → Web client ID).";
