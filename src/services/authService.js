// authService.js — Firebase Authentication

import {
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCredential,
  linkWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut,
} from "firebase/auth";

import { auth } from "./firebase";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

// 🔥 LOGIN ANÓNIMO (usar no início)
export const loginAnonimo = async () => {
  if (!auth) {
    console.log("Firebase auth not available");
    return null;
  }

  if (auth.currentUser) {
    return auth.currentUser;
  }

  try {
    const userCredential = await signInAnonymously(auth);
    return userCredential.user;
  } catch (error) {
    console.log("loginAnonimo error:", error?.message);
    return null;
  }
};

export const watchAuthState = (callback) => {
  if (!auth) {
    console.log("Firebase auth not available for watchAuthState");
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
};

export const getCurrentAuthUser = () => {
  if (!auth) return null;
  return auth.currentUser;
};

// 🔐 REGISTO (quando quiser converter)
export const register = async (email, password) => {
  if (!auth) {
    console.log("Firebase auth not available for register");
    return null;
  }
  try {
    return await createUserWithEmailAndPassword(auth, normalizeEmail(email), password);
  } catch (error) {
    console.log("register error:", error?.message);
    throw error;
  }
};

// 🔐 LOGIN NORMAL
export const login = async (email, password) => {
  if (!auth) {
    console.log("Firebase auth not available for login");
    return null;
  }
  try {
    return await signInWithEmailAndPassword(auth, normalizeEmail(email), password);
  } catch (error) {
    console.log("login error:", error?.message);
    throw error;
  }
};

export const loginWithGoogleIdToken = async (idToken) => {
  if (!auth) {
    console.log("Firebase auth not available for loginWithGoogleIdToken");
    return null;
  }
  try {
    const credential = GoogleAuthProvider.credential(idToken);
    const currentUser = auth.currentUser;

    if (currentUser?.isAnonymous) {
      try {
        return await linkWithCredential(currentUser, credential);
      } catch (error) {
        if (error?.code !== "auth/credential-already-in-use") {
          throw error;
        }
        return await signInWithCredential(auth, credential);
      }
    }

    return await signInWithCredential(auth, credential);
  } catch (error) {
    console.log("loginWithGoogleIdToken error:", error?.message);
    throw error;
  }
};

export const sendVerificationEmail = async (user = auth?.currentUser) => {
  if (!user || user.emailVerified) return null;
  if (!auth) {
    console.log("Firebase auth not available for sendVerificationEmail");
    return null;
  }
  try {
    return await sendEmailVerification(user);
  } catch (error) {
    console.log("sendVerificationEmail error:", error?.message);
    return null;
  }
};

export const sendPasswordReset = async (email) => {
  if (!auth) {
    console.log("Firebase auth not available for sendPasswordReset");
    return null;
  }
  try {
    const normalized = String(email || "")
      .trim()
      .toLowerCase();
    if (!normalized.includes("@")) {
      throw new Error("Email inválido");
    }
    return await sendPasswordResetEmail(auth, normalized);
  } catch (error) {
    console.log("sendPasswordReset error:", error?.message);
    return null;
  }
};

// 🔥 CONVERTER ANÓNIMO → CONTA REAL (IMPORTANTE)
export const converterConta = async (email, password) => {
  if (!auth || !auth.currentUser) {
    console.log("Firebase auth or current user not available");
    return null;
  }
  try {
    const credential = EmailAuthProvider.credential(normalizeEmail(email), password);
    return await linkWithCredential(auth.currentUser, credential);
  } catch (error) {
    console.log("converterConta error:", error?.message);
    return null;
  }
};

export const logout = async () => {
  if (!auth) {
    console.log("Firebase auth not available for logout");
    return null;
  }
  try {
    return await signOut(auth);
  } catch (error) {
    console.log("logout error:", error?.message);
    return null;
  }
};
