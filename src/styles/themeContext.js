import { createContext, useContext } from "react";

import { falaColors } from "./falaForroTheme";

export const ThemeContext = createContext({
  colors: falaColors,
  darkMode: false,
  setDarkMode: () => {},
});

export const useAppTheme = () => useContext(ThemeContext);
