import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

const PROFILE_KEY = "falaFolo.profile";

export const saveLocalProfile = async (profile) => {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
};

export const getLocalProfile = async () => {
  const rawProfile = await AsyncStorage.getItem(PROFILE_KEY);
  return rawProfile ? JSON.parse(rawProfile) : null;
};

export const clearLocalProfile = async () => {
  await AsyncStorage.removeItem(PROFILE_KEY);
};

export const createOfflineUserId = async () => {
  const bytes = await Crypto.getRandomBytesAsync(8);
  const token = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `local_${token}`;
};
