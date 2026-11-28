import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";

import { db } from "./firebase";
import { COLLECTIONS } from "./firestoreSchema";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

const removeUndefinedFields = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) =>
      item === undefined ? null : removeUndefinedFields(item),
    );
  }

  if (
    value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.entries(value).reduce((cleanData, [key, item]) => {
      if (item !== undefined) cleanData[key] = removeUndefinedFields(item);
      return cleanData;
    }, {});
  }

  return value;
};

const getPublicProfile = (data = {}) => {
  const publicProfile = {
    updatedAt: new Date().toISOString(),
  };
  if (data.nome !== undefined || data.displayName !== undefined) {
    publicProfile.nome = String(data.nome || data.displayName || "").slice(0, 60);
  }
  if (data.foto !== undefined) publicProfile.foto = data.foto || null;
  if (data.loginTipo !== undefined) publicProfile.loginTipo = data.loginTipo;
  if (data.createdAt !== undefined || data.criadoEm !== undefined) {
    publicProfile.createdAt = data.createdAt || data.criadoEm;
  }
  return removeUndefinedFields(publicProfile);
};

export const isAllowedAppUser = (user) => {
  if (!user?.uid || user.deleted || user.blocked) return false;
  if (user.isOffline || user.loginTipo === "offline") return false;
  return ["email", "google", "anonimo"].includes(user.loginTipo);
};

export const saveUserPrivate = async (userId, data = {}) => {
  if (!db || !userId || !data.email) return null;

  await setDoc(
    doc(db, COLLECTIONS.usersPrivate, userId),
    { email: normalizeEmail(data.email), updatedAt: new Date().toISOString() },
    { merge: true },
  );
};

export const saveUser = async (userId, data) => {
  if (!db) {
    console.log("Firebase not available for saveUser");
    return null;
  }

  try {
    await setDoc(
      doc(db, COLLECTIONS.users, userId),
      getPublicProfile(data),
      { merge: true },
    );
    await saveUserPrivate(userId, data);
  } catch (error) {
    console.log("saveUser error:", error?.message);
    throw error;
  }
};

export const getUser = async (userId) => {
  if (!db) return null;

  try {
    const snap = await getDoc(doc(db, COLLECTIONS.users, userId));
    return snap.exists() ? { uid: userId, ...snap.data() } : null;
  } catch (error) {
    console.log("getUser error:", error?.message);
    return null;
  }
};

// A pesquisa por email foi removida do cliente para impedir enumeraÃ§Ã£o de contas.
export const listUsers = async () => {
  if (!db) return [];

  try {
    const usersQuery = query(
      collection(db, COLLECTIONS.users),
      orderBy("updatedAt", "desc"),
      limit(50),
    );
    const snap = await getDocs(usersQuery);
    return snap.docs
      .map((docSnap) => ({ uid: docSnap.id, ...docSnap.data() }))
      .filter(isAllowedAppUser);
  } catch (error) {
    console.log("listUsers error:", error?.message);
    return [];
  }
};
