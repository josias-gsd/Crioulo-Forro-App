import { Share } from "react-native";

import { APP_DOWNLOAD_URL, APP_SHARE_MESSAGE } from "../config/appLinks";

const shareMessage = `${APP_SHARE_MESSAGE} ${APP_DOWNLOAD_URL}`;

/** Abre o menu nativo de partilha sem navegar para outro ecrã */
export const shareAppLink = async () => {
  try {
    await Share.share({
      message: shareMessage,
      url: APP_DOWNLOAD_URL,
      title: "Fla Fôlô",
    });
  } catch (error) {
    console.log("Share failed:", error?.message || error);
  }
};
