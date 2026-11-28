import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const env = typeof process !== "undefined" ? process.env || {} : {};
const firebaseConfig = {
  apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: env.EXPO_PUBLIC_FIREBASE_APP_ID || "",
};

const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
const app = isConfigured
  ? (getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export default app;
