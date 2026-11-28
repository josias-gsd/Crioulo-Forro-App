import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { db } from "./firebase";
import { COLLECTIONS } from "./firestoreSchema";

const CHAT_CACHE_PREFIX = "falaFolo.chat.";

const cacheKey = (roomId, suffix) => `${CHAT_CACHE_PREFIX}${roomId}.${suffix}`;

const readCache = async (roomId, suffix, fallback) => {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(roomId, suffix));
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.log("Chat cache read failed:", error?.message || error);
    return fallback;
  }
};

const writeCache = async (roomId, suffix, value) => {
  try {
    await AsyncStorage.setItem(cacheKey(roomId, suffix), JSON.stringify(value));
  } catch (error) {
    console.log("Chat cache write failed:", error?.message || error);
  }
};

const mergeMessages = (remoteMessages, cachedMessages) => {
  const remotePendingIds = new Set(
    remoteMessages.map((message) => message.localPendingId).filter(Boolean),
  );
  const remoteIds = new Set(remoteMessages.map((message) => message.id));
  const pendingLocalMessages = cachedMessages.filter(
    (message) =>
      !remotePendingIds.has(message.localPendingId) &&
      !remoteIds.has(message.id),
  );

  return [...remoteMessages, ...pendingLocalMessages].sort(
    (a, b) =>
      new Date(a.createdAtLocal || 0).getTime() -
      new Date(b.createdAtLocal || 0).getTime(),
  );
};

export const watchRoomMessages = (roomId, onMessages, onError) => {
  if (!roomId) {
    console.log("Firebase not available for watchRoomMessages");
    onError?.(new Error("Firebase not initialized"));
    return () => {};
  }

  let cachedMessages = [];
  let latestRemoteMessages = [];
  let hasRemoteSnapshot = false;
  readCache(roomId, "messages", []).then((messages) => {
    cachedMessages = messages;
    onMessages?.(
      hasRemoteSnapshot ? mergeMessages(latestRemoteMessages, cachedMessages) : messages,
    );
  });

  if (!db) return () => {};

  try {
    const messagesRef = collection(
      db,
      COLLECTIONS.chatRooms,
      roomId,
      "messages",
    );
    const q = query(messagesRef, orderBy("createdAt", "asc"), limit(80));

    return onSnapshot(
      q,
      (snapshot) => {
        const remoteMessages = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        latestRemoteMessages = remoteMessages;
        hasRemoteSnapshot = true;
        const messages = mergeMessages(latestRemoteMessages, cachedMessages);
        cachedMessages = messages;
        writeCache(roomId, "messages", messages);
        onMessages(messages);
      },
      (error) => {
        console.log("watchRoomMessages error:", error?.message);
        onError?.(error);
      },
    );
  } catch (error) {
    console.log("watchRoomMessages exception:", error?.message);
    onError?.(error);
    return () => {};
  }
};

export const watchRoomMeta = (roomId, onMeta, onError) => {
  if (!roomId) {
    console.log("Firebase not available for watchRoomMeta");
    onError?.(new Error("Firebase not initialized"));
    return () => {};
  }

  readCache(roomId, "meta", null).then((meta) => {
    if (meta) onMeta?.(meta);
  });

  if (!db) return () => {};

  try {
    return onSnapshot(
      doc(db, COLLECTIONS.chatRooms, roomId),
      (snapshot) => {
        const meta = snapshot.exists() ? snapshot.data() : null;
        if (meta) writeCache(roomId, "meta", meta);
        onMeta(meta);
      },
      (error) => {
        console.log("watchRoomMeta error:", error?.message);
        onError?.(error);
      },
    );
  } catch (error) {
    console.log("watchRoomMeta exception:", error?.message);
    onError?.(error);
    return () => {};
  }
};

export const watchUserGroupRooms = (userId, onRooms, onError) => {
  if (!db) {
    console.log("Firebase not available for watchUserGroupRooms");
    onRooms([]);
    return () => {};
  }

  if (!userId) {
    onRooms([]);
    return () => {};
  }

  try {
    const q = query(
      collection(db, COLLECTIONS.chatRooms),
      where("participantIds", "array-contains", userId),
    );

    return onSnapshot(
      q,
      (snapshot) => {
        onRooms(
          snapshot.docs
            .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
            .filter((room) => room.type === "group"),
        );
      },
      (error) => {
        console.log("watchUserGroupRooms error:", error?.message);
        onError?.(error);
      },
    );
  } catch (error) {
    console.log("watchUserGroupRooms exception:", error?.message);
    onRooms([]);
    return () => {};
  }
};

export const sendRoomMessage = async (roomId, profile, message) => {
  if (!roomId) return null;

  const localPendingId = message?.localPendingId || `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const sentAt = new Date().toISOString();
  const localMessage = {
    ...message,
    id: localPendingId,
    localPendingId,
    authorId: profile?.uid || null,
    authorName: profile?.nome || "Utilizador",
    authorPhoto: profile?.foto || null,
    createdAtLocal: sentAt,
  };
  const cachedMessages = await readCache(roomId, "messages", []);
  await writeCache(
    roomId,
    "messages",
    mergeMessages([], [...cachedMessages, localMessage]),
  );

  if (!db) {
    console.log("Firebase not available for sendRoomMessage; message kept locally");
    return { localPendingId, synced: false };
  }

  try {
    const messagesRef = collection(
      db,
      COLLECTIONS.chatRooms,
      roomId,
      "messages",
    );
    await addDoc(messagesRef, {
      ...message,
      localPendingId,
      authorId: profile?.uid || null,
      authorName: profile?.nome || "Utilizador",
      authorPhoto: profile?.foto || null,
      createdAt: serverTimestamp(),
      createdAtLocal: sentAt,
    });

    await setDoc(
      doc(db, COLLECTIONS.chatRooms, roomId),
      {
        lastMessage: message.message || "",
        lastMessageAt: sentAt,
        lastMessageAuthorId: profile?.uid || null,
        lastMessageAuthorName: profile?.nome || "Utilizador",
        messageCount: increment(1),
        updatedAt: sentAt,
      },
      { merge: true },
    );
    return { localPendingId, synced: true };
  } catch (error) {
    console.log("sendRoomMessage error:", error?.message);
    return { localPendingId, synced: false };
  }
};

export const createChatRoom = async (roomId, data) => {
  if (!db) {
    console.log("Firebase not available for createChatRoom");
    return null;
  }

  try {
    const createdAt = new Date().toISOString();
    const roomRef = doc(db, COLLECTIONS.chatRooms, roomId);
    const existingRoom = await getDoc(roomRef);

    const baseData = existingRoom.exists()
      ? {
          ...data,
          updatedAt: createdAt,
        }
      : {
          ...data,
          createdAt,
          updatedAt: createdAt,
          lastMessage: data?.lastMessage || "",
          lastMessageAt: data?.lastMessageAt || createdAt,
          messageCount: data?.messageCount || 0,
        };

    await setDoc(roomRef, baseData, { merge: true });
    return roomRef;
  } catch (error) {
    console.log("createChatRoom error:", error?.message);
    return null;
  }
};

export const addRoomParticipants = async (
  roomId,
  users = [],
  addedByProfile = null,
) => {
  if (!roomId || users.length === 0) return;
  const addedAt = new Date().toISOString();

  const participantPhotos = users.reduce((photos, user) => {
    photos[`participantPhotos.${user.uid}`] = user.photo || user.foto || null;
    return photos;
  }, {});

  await updateDoc(doc(db, COLLECTIONS.chatRooms, roomId), {
    participantIds: arrayUnion(
      ...users.map((user) => user.uid).filter(Boolean),
    ),
    participantNames: arrayUnion(
      ...users.map((user) => user.name || user.nome || "Utilizador"),
    ),
    ...participantPhotos,
    lastMessage: `${users.map((user) => user.name || user.nome || "Utilizador").join(", ")} foi adicionado ao grupo`,
    lastMessageAt: addedAt,
    lastMessageAuthorId: addedByProfile?.uid || null,
    lastMessageAuthorName: addedByProfile?.nome || "Sistema",
    updatedAt: addedAt,
  });

  await addDoc(collection(db, COLLECTIONS.chatRooms, roomId, "messages"), {
    type: "system",
    message: `${users.map((user) => user.name || user.nome || "Utilizador").join(", ")} foi adicionado por ${addedByProfile?.nome || "administrador"}.`,
    authorId: addedByProfile?.uid || null,
    authorName: addedByProfile?.nome || "Sistema",
    createdAt: serverTimestamp(),
    createdAtLocal: addedAt,
  });
};

export const removeRoomParticipant = async (roomId, profile) => {
  if (!roomId || !profile?.uid) return;

  await updateDoc(doc(db, COLLECTIONS.chatRooms, roomId), {
    participantIds: arrayRemove(profile.uid),
    participantNames: arrayRemove(
      profile.nome || profile.displayName || "Utilizador",
    ),
    updatedAt: new Date().toISOString(),
  });
};

export const updateChatRoom = async (roomId, data) => {
  if (!roomId) return;

  await setDoc(
    doc(db, COLLECTIONS.chatRooms, roomId),
    {
      ...data,
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
};

export const deleteChatRoom = async (roomId) => {
  const messagesSnap = await getDocs(
    collection(db, COLLECTIONS.chatRooms, roomId, "messages"),
  );
  await Promise.all(
    messagesSnap.docs.map((messageDoc) => deleteDoc(messageDoc.ref)),
  );
  await deleteDoc(doc(db, COLLECTIONS.chatRooms, roomId));
};

export const deleteRoomMessage = async (roomId, messageId) => {
  await deleteDoc(
    doc(db, COLLECTIONS.chatRooms, roomId, "messages", messageId),
  );
};

export const updateRoomMessage = async (roomId, messageId, data) => {
  await updateDoc(
    doc(db, COLLECTIONS.chatRooms, roomId, "messages", messageId),
    data,
  );
};

export const updateRoomPresence = async (roomId, profile) => {
  if (!roomId || !profile?.uid) return;

  await setDoc(
    doc(db, COLLECTIONS.chatRooms, roomId),
    {
      [`presence.${profile.uid}`]: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
};
