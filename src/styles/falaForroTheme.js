export const falaLightColors = {
  background: "#ffffff",
  card: "#FFFFFF",
  cardSoft: "#F3F5F2",
  primary: "#0B6E4F",
  primarySoft: "#D8F0E6",
  secondary: "#C96C2B",
  accent: "#E3B23C",
  text: "#1F2A1F",
  muted: "#5F6B5F",
  border: "#E6E8E3",
  white: "#FFFFFF",
  disabled: "#B7AD98",
  success: "#16A34A",
  danger: "#EF4444",
  shadow: "rgba(39, 51, 39, 0.14)",
};

export const falaDarkColors = {
  background: "#101713",
  card: "#17211B",
  cardSoft: "#223027",
  primary: "#5DD39E",
  primarySoft: "rgba(93, 211, 158, 0.16)",
  secondary: "#F59E5B",
  accent: "#F4C95D",
  text: "#F4F7F2",
  muted: "#A9B8AC",
  border: "#2D3B31",
  white: "#FFFFFF",
  disabled: "#647065",
  success: "#4ADE80",
  danger: "#F87171",
  shadow: "rgba(0, 0, 0, 0.35)",
};

export const falaColors = falaLightColors;

export const getThemeColors = (darkMode = false) =>
  darkMode ? falaDarkColors : falaColors;

export const configureThemeMode = (darkMode = false) => {
  return darkMode;
};

export const sharedShadow = {
  shadowColor: "#273327",
  shadowOffset: { width: 0, height: 10 },
  shadowOpacity: 0.14,
  shadowRadius: 18,
  elevation: 4,
};
