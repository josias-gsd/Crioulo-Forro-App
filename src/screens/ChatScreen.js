import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import AvatarInitials from "../components/AvatarInitials";
import { playRemoteAudioAsync } from "../services/audioService";
import {
  addRoomParticipants,
  createChatRoom,
  deleteRoomMessage,
  sendRoomMessage,
  updateChatRoom,
  updateRoomMessage,
  updateRoomPresence,
  watchRoomMessages,
  watchRoomMeta,
} from "../services/chatService";
import {
  uploadChatAudioAsync,
  uploadChatImageAsync,
} from "../services/cloudinaryService";
import { listUsers } from "../services/userService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const roomNames = {
  global: "Chat Global",
  beginners: "Iniciantes",
  portuguese: "Falantes de Português",
};

const initialMessages = [];

const buildDirectRoomId = (currentUserId, otherUserId) => {
  return `dm-${[currentUserId, otherUserId].sort().join("-")}`;
};

const getRelativeOnlineText = (value, t) => {
  if (!value) return t("chat.onlineRecently");

  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  if (minutes < 2) return t("chat.online");
  if (minutes < 60) return t("chat.onlineMinutes", { count: minutes });

  const hours = Math.floor(minutes / 60);
  return t("chat.onlineHours", { count: hours });
};

export default function ChatScreen({ roomId, roomTitle, onBack, onTabSwipe, profile }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const localizedRoomNames = {
    ...roomNames,
    global: t("chat.global"),
    beginners: t("chat.beginners"),
    portuguese: t("chat.portugueseSpeakers"),
  };
  const [newMessage, setNewMessage] = useState("");
  const [messages, setMessages] = useState(initialMessages);
  const [usingRemoteMessages, setUsingRemoteMessages] = useState(false);
  const [recording, setRecording] = useState(null);
  const [messageMenu, setMessageMenu] = useState(null);
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const [pinnedMessages, setPinnedMessages] = useState({});
  const [blocked, setBlocked] = useState(false);
  const [profilePreviewOpen, setProfilePreviewOpen] = useState(false);
  const [editTitleOpen, setEditTitleOpen] = useState(false);
  const [customRoomTitle, setCustomRoomTitle] = useState(roomTitle || "");
  const [customRoomDescription, setCustomRoomDescription] = useState("");
  const [customRoomPhoto, setCustomRoomPhoto] = useState(null);
  const [roomMeta, setRoomMeta] = useState(null);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [roomNotice, setRoomNotice] = useState("");
  const timeoutRefs = useRef(new Set());
  const scheduleTimeout = (callback, delay) => {
    const timer = setTimeout(() => {
      timeoutRefs.current.delete(timer);
      callback();
    }, delay);
    timeoutRefs.current.add(timer);
    return timer;
  };
  const [forwardMessage, setForwardMessage] = useState(null);
  const [forwardUsers, setForwardUsers] = useState([]);
  const [forwardQuery, setForwardQuery] = useState("");
  const [forwardingTo, setForwardingTo] = useState(null);
  const [forwardedTo, setForwardedTo] = useState(null);
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [memberQuery, setMemberQuery] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const isDirectMessage = roomId?.startsWith("dm-");
  const isGroupConversation =
    roomMeta?.type === "group" || roomId?.startsWith("group-");
  const displayRoomTitle =
    customRoomTitle || roomTitle || localizedRoomNames[roomId] || t("chat.defaultTitle");
  const otherParticipantId = roomId?.startsWith("dm-")
    ? roomId
        .replace("dm-", "")
        .split("-")
        .find((item) => item !== profile?.uid)
    : null;
  const otherPresence = otherParticipantId
    ? roomMeta?.presence?.[otherParticipantId]
    : roomMeta?.lastMessageAt;
  const onlineText = isDirectMessage
    ? getRelativeOnlineText(otherPresence, t)
    : `${roomMeta?.participantIds?.length || 0} ${t("chat.members")}`;

  const tabSwipeResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dx) > 52 &&
      Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
    onPanResponderRelease: (_, gesture) => {
      onTabSwipe?.(gesture.dx < 0 ? "left" : "right");
    },
  });

  const sortedMessages = [...messages].sort((a, b) => {
    const aPinned = Boolean(pinnedMessages[a.id] || a.pinned);
    const bPinned = Boolean(pinnedMessages[b.id] || b.pinned);
    if (aPinned !== bPinned) return Number(bPinned) - Number(aPinned);

    return 0;
  });

  useEffect(() => {
    return () => {
      timeoutRefs.current.forEach((timer) => clearTimeout(timer));
      timeoutRefs.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!roomId) return undefined;

    const unsubscribe = watchRoomMessages(
      roomId,
      (remoteMessages) => {
        setUsingRemoteMessages(true);
        setMessages(
          remoteMessages.map((item) => ({
            ...item,
            id: item.localPendingId || item.id,
            user: item.authorName || t("chat.user"),
            photo: item.authorPhoto || null,
            isOwn: item.authorId === profile?.uid,
            message: item.message || "",
            time: item.createdAtLocal
              ? new Date(item.createdAtLocal).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "",
          })),
        );
      },
      (error) => {
        console.log("Chat messages load failed:", error?.message || error);
        setUsingRemoteMessages(false);
      },
    );

    return () => unsubscribe?.();
  }, [profile?.uid, roomId]);

  useEffect(() => {
    if (!roomId) return undefined;

    const unsubscribe = watchRoomMeta(roomId, setRoomMeta, (error) =>
      console.log("Chat room meta failed:", error?.message || error),
    );

    updateRoomPresence(roomId, profile).catch((error) =>
      console.log("Presence update failed:", error?.message || error),
    );

    const timer = setInterval(() => {
      updateRoomPresence(roomId, profile).catch(() => {});
    }, 60000);

    return () => {
      clearInterval(timer);
      unsubscribe?.();
    };
  }, [profile, roomId]);

  useEffect(() => {
    let mounted = true;

    listUsers()
      .then((users) => {
        if (!mounted) return;
        setForwardUsers(
          users
            .filter((user) => user.uid && user.uid !== profile?.uid)
            .map((user) => ({
              uid: user.uid,
              name: user.nome || t("chat.user"),
              photo: user.foto || null,
            })),
        );
      })
      .catch((error) =>
        console.log("Forward users load failed:", error?.message || error),
      );

    return () => {
      mounted = false;
    };
  }, [profile?.uid]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 60);

    return () => clearTimeout(timer);
  }, [messages]);

  useEffect(() => {
    setCustomRoomTitle(roomTitle || "");
    setCustomRoomDescription(roomMeta?.description || "");
    setCustomRoomPhoto(roomMeta?.photo || null);
  }, [roomTitle]);

  useEffect(() => {
    setCustomRoomDescription(roomMeta?.description || "");
    setCustomRoomPhoto(roomMeta?.photo || null);
  }, [roomMeta?.description, roomMeta?.photo]);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
      scheduleTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {});

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleSend = async () => {
    if (blocked) return;
    const trimmed = newMessage.trim();
    if (!trimmed) return;

    if (editingMessage) {
      try {
        await updateRoomMessage(roomId, editingMessage.id, {
          message: trimmed,
          editedAt: new Date().toISOString(),
        });
      } catch (error) {
        console.log("Edit message failed:", error?.message || error);
      }
      setMessages((current) =>
        current.map((item) =>
          item.id === editingMessage.id
            ? { ...item, message: trimmed, editedAt: new Date().toISOString() }
            : item,
        ),
      );
      setEditingMessage(null);
      setNewMessage("");
      return;
    }

    const localPendingId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setMessages((current) => [
      ...current,
      {
        id: localPendingId,
        localPendingId,
        user: profile?.nome || t("chat.you"),
        message: trimmed,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isOwn: true,
        photo: profile?.foto || null,
        replyTo: replyTo
          ? {
              id: replyTo.id,
              authorName: replyTo.user,
              message: replyTo.message,
            }
          : null,
      },
    ]);
    setNewMessage("");

    try {
      await sendRoomMessage(roomId, profile, {
        type: "text",
        message: trimmed,
        replyTo: replyTo
          ? {
              id: replyTo.id,
              authorName: replyTo.user,
              message: replyTo.message,
            }
          : null,
        localPendingId,
      });
    } catch (error) {
      console.log("Chat send failed:", error?.message || error);
      // A mensagem optimista e o cache local já mantêm o texto visível offline.
    }

    setReplyTo(null);
  };

  const appendOwnMessage = (message) => {
    setMessages((current) => [
      ...current,
      {
        id: current.length + 1,
        user: profile?.nome || t("chat.you"),
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        isOwn: true,
        photo: profile?.foto || null,
        ...message,
      },
    ]);
  };

  const handleMessageAction = async (action) => {
    if (!messageMenu) return;

    if (action === "copy" && messageMenu.message) {
      await Clipboard.setStringAsync(messageMenu.message);
      setCopiedNotice(true);
      scheduleTimeout(() => setCopiedNotice(false), 1700);
    }

    if (action === "forward") {
      setForwardMessage(messageMenu);
      setForwardedTo(null);
    }

    if (action === "reply") {
      beginReply(messageMenu);
    }

    if (action === "edit" && messageMenu.isOwn) {
      setEditingMessage(messageMenu);
      setNewMessage(messageMenu.message || "");
    }

    if (action === "pin") {
      setPinnedMessages((current) => ({
        ...current,
        [messageMenu.id]: !current[messageMenu.id],
      }));
      if (usingRemoteMessages && typeof messageMenu.id === "string") {
        updateRoomMessage(roomId, messageMenu.id, {
          pinned: !messageMenu.pinned,
        }).catch((error) =>
          console.log("Pin message failed:", error?.message || error),
        );
      }
    }

    if (action === "delete") {
      setMessages((current) =>
        current.filter((item) => item.id !== messageMenu.id),
      );
      if (usingRemoteMessages && typeof messageMenu.id === "string") {
        deleteRoomMessage(roomId, messageMenu.id).catch((error) =>
          console.log("Delete message failed:", error?.message || error),
        );
      }
    }

    setMessageMenu(null);
  };

  const handleForwardToUser = async (user) => {
    if (!forwardMessage) return;

    const nextRoomId = buildDirectRoomId(profile?.uid || "anon", user.uid);
    const text =
      forwardMessage.message ||
      (forwardMessage.type === "image"
        ? t("chat.forwardedImage")
        : "Mensagem reencaminhada");

    setForwardingTo(user.uid);

    try {
      await createChatRoom(nextRoomId, {
        type: "direct",
        participantIds: [profile?.uid, user.uid].filter(Boolean),
        participantNames: [profile?.nome, user.name].filter(Boolean),
        participantPhotos: {
          [profile?.uid]: profile?.foto || null,
          [user.uid]: user.photo || null,
        },
      });
      await sendRoomMessage(nextRoomId, profile, {
        type: "text",
        message: t("chat.forwarded", { text }),
      });
      setForwardedTo(user.uid);
    } catch (error) {
      console.log("Forward failed:", error?.message || error);
    } finally {
      setForwardingTo(null);
    }
  };

  const handleRoomAction = (action) => {
    setRoomMenuOpen(false);

    if (action === "addMembers") {
      if (isGroupConversation) {
        setAddMembersOpen(true);
      } else {
        setRoomNotice(t("chat.createGroupHint"));
        scheduleTimeout(() => setRoomNotice(""), 1800);
      }
    }

    if (action === "profile") {
      setProfilePreviewOpen(true);
    }

    if (action === "block") {
      setBlocked(true);
    }

    if (action === "edit") {
      setEditTitleOpen(true);
    }
  };

  const visibleForwardUsers = forwardUsers.filter((user) =>
    user.name.toLowerCase().includes(forwardQuery.trim().toLowerCase()),
  );
  const availableGroupUsers = forwardUsers.filter(
    (user) => !roomMeta?.participantIds?.includes(user.uid),
  );

  const toggleSelectedMember = (uid) => {
    setSelectedMembers((current) =>
      current.includes(uid)
        ? current.filter((item) => item !== uid)
        : [...current, uid],
    );
  };

  const handleAddMembers = async () => {
    const nextMembers = availableGroupUsers.filter((user) =>
      selectedMembers.includes(user.uid),
    );
    if (!nextMembers.length) return;

    try {
      await addRoomParticipants(roomId, nextMembers, profile);
      setRoomNotice(t("chat.membersAdded"));
      scheduleTimeout(() => setRoomNotice(""), 1800);
    } catch (error) {
      console.log("Add group members failed:", error?.message || error);
      setRoomNotice(t("chat.addMembersError"));
      scheduleTimeout(() => setRoomNotice(""), 1800);
    }

    setSelectedMembers([]);
    setMemberQuery("");
    setAddMembersOpen(false);
  };

  const visibleGroupUsers = availableGroupUsers.filter((user) =>
    user.name.toLowerCase().includes(memberQuery.trim().toLowerCase()),
  );

  const beginReply = (message) => {
    setReplyTo(message);
    scheduleTimeout(() => inputRef.current?.focus(), 90);
  };

  const handlePickChatImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.78,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    const localUri = result.assets[0].uri;
    appendOwnMessage({
      type: "image",
      imageUrl: localUri,
      message: t("chat.photo"),
      uploadStatus: "uploading",
    });

    try {
      const upload = await uploadChatImageAsync(localUri, roomId);
      setMessages((current) =>
        current.map((item) =>
          item.imageUrl === localUri
            ? {
                ...item,
                imageUrl: upload.url,
                cloudinary: upload,
                uploadStatus: "uploaded",
              }
            : item,
        ),
      );
    } catch (error) {
      console.log("Chat image upload failed:", error?.message || error);
      setMessages((current) =>
        current.map((item) =>
          item.imageUrl === localUri
            ? { ...item, uploadStatus: "local" }
            : item,
        ),
      );
    }
  };

  const handlePickRoomPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setCustomRoomPhoto(result.assets[0].uri);
    }
  };

  const handleSaveRoomEdit = async () => {
    try {
      await updateChatRoom(roomId, {
        name: customRoomTitle,
        description: customRoomDescription,
        photo: customRoomPhoto,
      });
    } catch (error) {
      console.log("Room edit failed:", error?.message || error);
    }

    setEditTitleOpen(false);
  };

  const handleAudioMessage = async () => {
    if (blocked) return;
    if (newMessage.trim()) {
      handleSend();
      return;
    }

    setRoomNotice(t("chat.audioDisabled"));
    return;
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
      style={[styles.screen, { backgroundColor: colors.background }]}
      {...tabSwipeResponder.panHandlers}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.headerLeft}>
          <Pressable onPress={onBack} style={styles.iconButton}>
            <Ionicons color={colors.text} name="arrow-back" size={20} />
          </Pressable>
          {isDirectMessage ? (
            <Pressable onPress={() => setProfilePreviewOpen(true)}>
              <AvatarInitials name={displayRoomTitle} size={40} />
            </Pressable>
          ) : null}
          <Pressable onPress={() => setProfilePreviewOpen(true)}>
            <Text style={[styles.roomName, { color: colors.text }]}>
              {displayRoomTitle}
            </Text>
            <View style={styles.onlineRow}>
              <View
                style={[
                  styles.onlineDot,
                  onlineText === "Online" ? null : styles.awayDot,
                ]}
              />
              <Text style={[styles.onlineText, { color: colors.muted }]}>
                {onlineText}
              </Text>
            </View>
          </Pressable>
        </View>
        <View style={styles.callActions}>
          <Pressable
            onPress={() => setRoomNotice(t("chat.voiceSoon"))}
            style={styles.iconButton}
          >
            <Ionicons color={colors.text} name="call-outline" size={20} />
          </Pressable>
          <Pressable
            onPress={() => setRoomNotice(t("chat.videoSoon"))}
            style={styles.iconButton}
          >
            <Ionicons color={colors.text} name="videocam-outline" size={21} />
          </Pressable>
        </View>
        <Pressable
          onPress={() => setRoomMenuOpen(true)}
          style={styles.iconButton}
        >
          <Ionicons color={colors.text} name="ellipsis-vertical" size={20} />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: true })
        }
        showsVerticalScrollIndicator={false}
      >
        {sortedMessages.map((message) => (
          <SwipeableMessage
            key={message.id}
            message={message}
            onReply={beginReply}
            style={[styles.messageRow, message.isOwn && styles.ownMessageRow]}
          >
            {!message.isOwn ? (
              <AvatarInitials
                name={message.user}
                photo={message.photo}
                size={32}
              />
            ) : null}

            <View
              style={[styles.bubbleWrap, message.isOwn && styles.ownBubbleWrap]}
            >
              {pinnedMessages[message.id] || message.pinned ? (
                <Text style={[styles.pinnedLabel, { color: colors.primary }]}>
                  {t("chat.pinned")}
                </Text>
              ) : null}
              {!message.isOwn ? (
                <Text style={[styles.sender, { color: colors.muted }]}>
                  {message.user}
                </Text>
              ) : null}
              <Pressable
                onLongPress={() => setMessageMenu(message)}
                style={[
                  styles.bubble,
                  message.isOwn
                    ? styles.ownBubble
                    : [
                        styles.otherBubble,
                        sharedShadow,
                        { backgroundColor: colors.card },
                      ],
                  message.type === "image" && styles.imageBubble,
                ]}
              >
                {message.replyTo ? (
                  <View
                    style={[
                      styles.replyQuote,
                      message.isOwn && styles.ownReplyQuote,
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.replyAuthor,
                        message.isOwn && styles.ownMessageText,
                      ]}
                    >
                      {message.replyTo.authorName}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.replyText,
                        message.isOwn && styles.ownMessageText,
                      ]}
                    >
                      {message.replyTo.message}
                    </Text>
                  </View>
                ) : null}
                {message.type === "image" ? (
                  <>
                    <Image
                      source={{ uri: message.imageUrl }}
                      style={styles.chatImage}
                    />
                    {message.uploadStatus &&
                    message.uploadStatus !== "uploaded" ? (
                      <Text
                        style={[
                          styles.mediaStatus,
                          message.isOwn && styles.ownMessageText,
                        ]}
                      >
                        {message.uploadStatus === "uploading"
                          ? t("chat.sending")
                          : t("chat.savedLocal")}
                      </Text>
                    ) : null}
                  </>
                ) : message.type === "system" ? (
                  <Text
                    style={[styles.systemMessageText, { color: colors.muted }]}
                  >
                    {message.message}
                  </Text>
                ) : message.type === "audio" ? (
                  <Pressable
                    onPress={() => playRemoteAudioAsync(message.audioUrl)}
                    style={styles.audioMessage}
                  >
                    <Ionicons
                      color={message.isOwn ? falaColors.white : colors.primary}
                      name="play"
                      size={18}
                    />
                    <Text
                      style={[
                        styles.audioMessageText,
                        { color: colors.text },
                        message.isOwn && styles.ownMessageText,
                      ]}
                    >
                      {t("chat.audio")}
                    </Text>
                    {message.uploadStatus &&
                    message.uploadStatus !== "uploaded" ? (
                      <Text
                        style={[
                          styles.audioStatus,
                          message.isOwn && styles.ownMessageText,
                        ]}
                      >
                        {message.uploadStatus === "uploading"
                          ? t("chat.sending")
                          : t("chat.local")}
                      </Text>
                    ) : null}
                  </Pressable>
                ) : (
                  <Text
                    style={[
                      styles.messageText,
                      { color: colors.text },
                      message.isOwn && styles.ownMessageText,
                    ]}
                  >
                    {message.message}
                    {message.editedAt ? (
                      <Text style={styles.editedLabel}>
                        {" "}
                        {t("chat.edited")}
                      </Text>
                    ) : null}
                  </Text>
                )}
              </Pressable>
              <Text
                style={[
                  styles.time,
                  { color: colors.muted },
                  message.isOwn && styles.ownTime,
                ]}
              >
                {message.time}
              </Text>
            </View>
          </SwipeableMessage>
        ))}
      </ScrollView>

      <View
        style={[
          styles.inputShell,
          { backgroundColor: colors.card, borderTopColor: colors.border },
        ]}
      >
        {replyTo ? (
          <View
            style={[styles.replyComposer, { backgroundColor: colors.cardSoft }]}
          >
            <View style={styles.replyComposerText}>
              <Text style={[styles.replyAuthor, { color: colors.primary }]}>
                {t("chat.replyTo", { name: replyTo.user })}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.replyText, { color: colors.muted }]}
              >
                {replyTo.message}
              </Text>
            </View>
            <Pressable
              onPress={() => setReplyTo(null)}
              style={styles.forwardClose}
            >
              <Ionicons color={colors.muted} name="close" size={20} />
            </Pressable>
          </View>
        ) : null}
        {editingMessage ? (
          <View
            style={[styles.replyComposer, { backgroundColor: colors.cardSoft }]}
          >
            <Text style={[styles.replyAuthor, { color: colors.primary }]}>
              {t("chat.editMessage")}
            </Text>
            <Pressable
              onPress={() => {
                setEditingMessage(null);
                setNewMessage("");
              }}
              style={styles.forwardClose}
            >
              <Ionicons color={colors.muted} name="close" size={20} />
            </Pressable>
          </View>
        ) : null}
        {!usingRemoteMessages ? (
          <Text style={[styles.localHint, { color: colors.muted }]}>
            {t("chat.syncPending")}
          </Text>
        ) : null}
        {blocked ? (
          <Text style={[styles.localHint, { color: "#EF4444" }]}>
            {t("chat.blockedDevice")}
          </Text>
        ) : null}
        <View style={styles.inputBar}>
          <View style={styles.inputTools}>
            <Pressable style={styles.toolButton}>
              <Ionicons color={colors.muted} name="happy-outline" size={21} />
            </Pressable>
            <Pressable onPress={handlePickChatImage} style={styles.toolButton}>
              <Ionicons color={colors.muted} name="image-outline" size={21} />
            </Pressable>
          </View>

          <TextInput
            ref={inputRef}
            editable={!blocked}
            onChangeText={setNewMessage}
            onFocus={() => {
              scheduleTimeout(
                () => scrollRef.current?.scrollToEnd({ animated: true }),
                360,
              );
            }}
            onSubmitEditing={handleSend}
            placeholder={t("chat.placeholder")}
            placeholderTextColor={colors.muted}
            returnKeyType="send"
            style={[
              styles.input,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={newMessage}
          />

          <Pressable
            onPress={handleAudioMessage}
            disabled={blocked}
            style={[styles.sendButton, recording && styles.recordingButton]}
          >
            <Ionicons
              color={falaColors.white}
              name={newMessage.trim() ? "send" : recording ? "stop" : "mic"}
              size={18}
            />
          </Pressable>
        </View>
      </View>
      {copiedNotice ? (
        <View style={[styles.copiedToast, { backgroundColor: colors.card }]}>
          <Ionicons color={colors.success} name="checkmark-circle" size={18} />
          <Text style={[styles.copiedText, { color: colors.text }]}>
            {t("chat.copied")}
          </Text>
        </View>
      ) : null}
      {roomNotice ? (
        <View style={[styles.copiedToast, { backgroundColor: colors.card }]}>
          <Ionicons
            color={colors.primary}
            name="information-circle-outline"
            size={18}
          />
          <Text style={[styles.copiedText, { color: colors.text }]}>
            {roomNotice}
          </Text>
        </View>
      ) : null}
      <MessageActionSheet
        colors={colors}
        isOwn={Boolean(messageMenu?.isOwn)}
        onAction={handleMessageAction}
        onClose={() => setMessageMenu(null)}
        pinned={Boolean(
          messageMenu && (pinnedMessages[messageMenu.id] || messageMenu.pinned),
        )}
        visible={Boolean(messageMenu)}
      />
      <RoomActionSheet
        colors={colors}
        isGroup={isGroupConversation}
        onAction={handleRoomAction}
        onClose={() => setRoomMenuOpen(false)}
        title={displayRoomTitle}
        visible={roomMenuOpen}
      />
      <ForwardModal
        colors={colors}
        onClose={() => setForwardMessage(null)}
        onQueryChange={setForwardQuery}
        onSelect={handleForwardToUser}
        processingUserId={forwardingTo}
        forwardedUserId={forwardedTo}
        query={forwardQuery}
        users={visibleForwardUsers}
        visible={Boolean(forwardMessage)}
      />
      <AddMembersModal
        colors={colors}
        onClose={() => setAddMembersOpen(false)}
        onConfirm={handleAddMembers}
        onToggle={toggleSelectedMember}
        onQueryChange={setMemberQuery}
        query={memberQuery}
        selectedMembers={selectedMembers}
        users={visibleGroupUsers}
        visible={addMembersOpen}
      />
      <Modal
        animationType="fade"
        transparent
        visible={profilePreviewOpen}
        onRequestClose={() => setProfilePreviewOpen(false)}
      >
        <Pressable
          onPress={() => setProfilePreviewOpen(false)}
          style={styles.modalOverlay}
        >
          <Pressable
            style={[styles.profilePreview, { backgroundColor: colors.card }]}
          >
            {roomMeta?.photo ? (
              <Image
                source={{ uri: roomMeta.photo }}
                style={styles.previewAvatarImage}
              />
            ) : (
              <AvatarInitials name={displayRoomTitle} size={86} highlighted />
            )}
            <Text style={[styles.profilePreviewName, { color: colors.text }]}>
              {displayRoomTitle}
            </Text>
            <Text
              style={[
                styles.profilePreviewDescription,
                { color: colors.muted },
              ]}
            >
              {roomMeta?.description || t("chat.noDescription")}
            </Text>
            <View style={styles.detailStats}>
              <DetailChip
                colors={colors}
                icon="folder-outline"
                label={t("chat.files")}
                value="0"
              />
              <DetailChip
                colors={colors}
                icon="link-outline"
                label={t("chat.links")}
                value="0"
              />
              <DetailChip
                colors={colors}
                icon="document-text-outline"
                label={t("chat.documents")}
                value="0"
              />
            </View>
            {isGroupConversation ? (
              <View style={styles.memberList}>
                <Text style={[styles.memberTitle, { color: colors.text }]}>
                  {roomMeta?.participantIds?.length || 0} {t("chat.members")}
                </Text>
                {(roomMeta?.participantNames || []).map((member) => (
                  <Text
                    key={member}
                    style={[styles.memberLine, { color: colors.muted }]}
                  >
                    {member}
                    {member === roomMeta?.participantNames?.[0]
                      ? ` - ${t("chat.admin")}`
                      : ""}
                  </Text>
                ))}
              </View>
            ) : (
              <Text
                style={[
                  styles.profilePreviewDescription,
                  { color: colors.muted },
                ]}
              >
                {t("chat.commonGroups")}
              </Text>
            )}
          </Pressable>
        </Pressable>
      </Modal>
      <Modal
        animationType="fade"
        transparent
        visible={editTitleOpen}
        onRequestClose={() => setEditTitleOpen(false)}
      >
        <Pressable
          onPress={() => setEditTitleOpen(false)}
          style={styles.modalOverlay}
        >
          <Pressable
            style={[styles.editCard, { backgroundColor: colors.card }]}
          >
            <Text style={[styles.editTitle, { color: colors.text }]}>
              {t("chat.editName")}
            </Text>
            <Pressable
              onPress={handlePickRoomPhoto}
              style={[
                styles.roomPhotoPicker,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.cardSoft,
                },
              ]}
            >
              {customRoomPhoto ? (
                <Image
                  source={{ uri: customRoomPhoto }}
                  style={styles.roomPhotoPreview}
                />
              ) : (
                <Ionicons
                  color={colors.primary}
                  name="camera-outline"
                  size={22}
                />
              )}
              <Text style={[styles.roomPhotoText, { color: colors.text }]}>
                {t("chat.photo")}
              </Text>
            </Pressable>
            <TextInput
              onChangeText={setCustomRoomTitle}
              placeholder={t("chat.conversationName")}
              placeholderTextColor={colors.muted}
              style={[
                styles.editInput,
                { borderColor: colors.border, color: colors.text },
              ]}
              value={customRoomTitle}
            />
            <TextInput
              multiline
              onChangeText={setCustomRoomDescription}
              placeholder={t("chat.description")}
              placeholderTextColor={colors.muted}
              style={[
                styles.editInput,
                styles.editDescriptionInput,
                { borderColor: colors.border, color: colors.text },
              ]}
              value={customRoomDescription}
            />
            <Pressable
              onPress={handleSaveRoomEdit}
              style={[styles.editButton, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.editButtonText}>{t("chat.save")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function SwipeableMessage({ children, message, onReply, style }) {
  const dragX = useRef(new Animated.Value(0)).current;
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dx > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      onPanResponderMove: (_, gesture) => {
        if (gesture.dx <= 0) return;
        dragX.setValue(Math.min(72, gesture.dx));
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > 55) onReply(message);
        Animated.spring(dragX, {
          toValue: 0,
          speed: 24,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragX, {
          toValue: 0,
          speed: 24,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  return (
    <Animated.View
      {...responder.panHandlers}
      style={[style, { transform: [{ translateX: dragX }] }]}
    >
      {children}
    </Animated.View>
  );
}

function MessageActionSheet({
  colors,
  isOwn,
  onAction,
  onClose,
  pinned,
  visible,
}) {
  const { t } = useLocalization();

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <Pressable onPress={onClose} style={styles.actionOverlay}>
        <Pressable onPress={(event) => event.stopPropagation?.()} style={[styles.actionSheet, { backgroundColor: colors.card }]}>
          <SheetRow
            colors={colors}
            icon="return-down-forward-outline"
            label={t("chat.reply")}
            onPress={() => onAction("reply")}
          />
          <SheetRow
            colors={colors}
            icon="return-up-forward-outline"
            label={t("chat.forward")}
            onPress={() => onAction("forward")}
          />
          <SheetRow
            colors={colors}
            icon="copy-outline"
            label={t("chat.copy")}
            onPress={() => onAction("copy")}
          />
          {isOwn ? (
            <SheetRow
              colors={colors}
              icon="create-outline"
              label={t("chat.edit")}
              onPress={() => onAction("edit")}
            />
          ) : null}
          <SheetRow
            colors={colors}
            icon="pin-outline"
            label={pinned ? t("chat.unpin") : t("chat.pin")}
            onPress={() => onAction("pin")}
          />
          <SheetRow
            colors={colors}
            icon="trash-outline"
            label={t("chat.delete")}
            onPress={() => onAction("delete")}
            danger
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function RoomActionSheet({
  colors,
  isGroup,
  onAction,
  onClose,
  title,
  visible,
}) {
  const { t } = useLocalization();

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <Pressable onPress={onClose} style={styles.actionOverlay}>
        <Pressable
          style={[styles.actionSheet, { backgroundColor: colors.card }]}
        >
          <Text
            numberOfLines={1}
            style={[styles.actionTitle, { color: colors.text }]}
          >
            {title}
          </Text>
          <SheetRow
            colors={colors}
            icon="person-add-outline"
            label={isGroup ? t("chat.addMembers") : t("chat.newGroup")}
            onPress={() => onAction("addMembers")}
          />
          <SheetRow
            colors={colors}
            icon="person-circle-outline"
            label={t("chat.viewProfile")}
            onPress={() => onAction("profile")}
          />
          <SheetRow
            colors={colors}
            icon="create-outline"
            label={t("chat.edit")}
            onPress={() => onAction("edit")}
          />
          <SheetRow
            colors={colors}
            icon="ban-outline"
            label={t("chat.block")}
            onPress={() => onAction("block")}
            danger
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ForwardModal({
  colors,
  forwardedUserId,
  onClose,
  onQueryChange,
  onSelect,
  processingUserId,
  query,
  users,
  visible,
}) {
  const { t } = useLocalization();

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <Pressable onPress={onClose} style={styles.modalOverlay}>
        <Pressable
          style={[styles.forwardCard, { backgroundColor: colors.card }]}
        >
          <View style={styles.forwardHeader}>
            <Text style={[styles.editTitle, { color: colors.text }]}>
              {t("chat.forwardTo")}
            </Text>
            <Pressable onPress={onClose} style={styles.forwardClose}>
              <Ionicons color={colors.muted} name="close" size={22} />
            </Pressable>
          </View>
          <TextInput
            onChangeText={onQueryChange}
            placeholder={t("chat.searchUser")}
            placeholderTextColor={colors.muted}
            style={[
              styles.editInput,
              { borderColor: colors.border, color: colors.text },
            ]}
            value={query}
          />
          <ScrollView contentContainerStyle={styles.forwardList}>
            {users.map((user) => (
              <Pressable
                disabled={Boolean(processingUserId)}
                key={user.uid}
                onPress={() => onSelect(user)}
                style={[
                  styles.forwardRow,
                  { borderBottomColor: colors.border },
                ]}
              >
                <AvatarInitials name={user.name} photo={user.photo} size={42} />
                <Text style={[styles.forwardName, { color: colors.text }]}>
                  {user.name}
                </Text>
                {processingUserId === user.uid ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : forwardedUserId === user.uid ? (
                  <Ionicons
                    color={colors.success}
                    name="checkmark-circle"
                    size={22}
                  />
                ) : (
                  <Ionicons color={colors.primary} name="send" size={18} />
                )}
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AddMembersModal({
  colors,
  onClose,
  onConfirm,
  onQueryChange,
  onToggle,
  query,
  selectedMembers,
  users,
  visible,
}) {
  const { t } = useLocalization();

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <Pressable onPress={onClose} style={styles.modalOverlay}>
        <Pressable
          style={[styles.forwardCard, { backgroundColor: colors.card }]}
        >
          <View style={styles.forwardHeader}>
            <Text style={[styles.editTitle, { color: colors.text }]}>
              {t("chat.addMembers")}
            </Text>
            <Pressable onPress={onClose} style={styles.forwardClose}>
              <Ionicons color={colors.muted} name="close" size={22} />
            </Pressable>
          </View>
          <TextInput
            onChangeText={onQueryChange}
            placeholder={t("chat.searchUsers")}
            placeholderTextColor={colors.muted}
            style={[
              styles.editInput,
              { borderColor: colors.border, color: colors.text },
            ]}
            value={query}
          />
          <ScrollView contentContainerStyle={styles.forwardList}>
            {users.length === 0 ? (
              <Text style={[styles.emptyForwardText, { color: colors.muted }]}>
                {t("chat.noNewUsers")}
              </Text>
            ) : (
              users.map((user) => {
                const selected = selectedMembers.includes(user.uid);
                return (
                  <Pressable
                    key={user.uid}
                    onPress={() => onToggle(user.uid)}
                    style={[
                      styles.forwardRow,
                      { borderBottomColor: colors.border },
                    ]}
                  >
                    <AvatarInitials
                      name={user.name}
                      photo={user.photo}
                      size={42}
                    />
                    <Text style={[styles.forwardName, { color: colors.text }]}>
                      {user.name}
                    </Text>
                    <Ionicons
                      color={selected ? colors.primary : colors.muted}
                      name={
                        selected ? "checkmark-circle" : "add-circle-outline"
                      }
                      size={22}
                    />
                  </Pressable>
                );
              })
            )}
          </ScrollView>
          <Pressable
            disabled={selectedMembers.length === 0}
            onPress={onConfirm}
            style={[
              styles.editButton,
              { backgroundColor: colors.primary },
              selectedMembers.length === 0 && styles.disabledButton,
            ]}
          >
            <Text style={styles.editButtonText}>{t("chat.addMembers")}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DetailChip({ colors, icon, label, value }) {
  return (
    <View style={[styles.detailChip, { backgroundColor: colors.cardSoft }]}>
      <Ionicons color={colors.primary} name={icon} size={17} />
      <Text style={[styles.detailChipText, { color: colors.text }]}>
        {value} {label}
      </Text>
    </View>
  );
}

function SheetRow({ colors, danger, icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.actionRow}>
      <Ionicons
        color={danger ? "#EF4444" : colors.text}
        name={icon}
        size={20}
      />
      <Text
        style={[
          styles.actionLabel,
          { color: danger ? "#EF4444" : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  header: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.88)",
    borderBottomColor: "rgba(214, 223, 214, 0.6)",
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  headerLeft: {
    alignItems: "center",
    flexDirection: "row",
    flex: 1,
    gap: 10,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  callActions: {
    alignItems: "center",
    flexDirection: "row",
  },
  roomName: {
    color: falaColors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  onlineRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
    marginTop: 2,
  },
  onlineDot: {
    backgroundColor: falaColors.primary,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  awayDot: {
    backgroundColor: falaColors.accent,
  },
  onlineText: {
    color: falaColors.muted,
    fontSize: 12,
  },
  messages: {
    gap: 16,
    padding: 16,
    paddingBottom: 24,
  },
  messageRow: {
    flexDirection: "row",
    gap: 10,
  },
  ownMessageRow: {
    justifyContent: "flex-end",
  },
  bubbleWrap: {
    maxWidth: "76%",
  },
  ownBubbleWrap: {
    alignItems: "flex-end",
  },
  sender: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
  },
  pinnedLabel: {
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 3,
  },
  bubble: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  ownBubble: {
    backgroundColor: falaColors.primary,
    borderBottomRightRadius: 6,
  },
  otherBubble: {
    backgroundColor: falaColors.white,
    borderBottomLeftRadius: 6,
  },
  imageBubble: {
    padding: 4,
  },
  chatImage: {
    borderRadius: 16,
    height: 190,
    width: 210,
  },
  mediaStatus: {
    color: falaColors.muted,
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  audioMessage: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    minWidth: 132,
  },
  audioMessageText: {
    color: falaColors.text,
    fontSize: 14,
    fontWeight: "900",
  },
  audioStatus: {
    color: falaColors.muted,
    fontSize: 11,
    fontWeight: "800",
    marginLeft: 4,
  },
  messageText: {
    color: falaColors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  systemMessageText: {
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  replyQuote: {
    borderLeftColor: falaColors.primary,
    borderLeftWidth: 3,
    marginBottom: 8,
    paddingLeft: 8,
  },
  ownReplyQuote: {
    borderLeftColor: falaColors.white,
    opacity: 0.9,
  },
  replyAuthor: {
    color: falaColors.primary,
    fontSize: 12,
    fontWeight: "900",
  },
  replyText: {
    color: falaColors.muted,
    fontSize: 12,
    fontWeight: "400",
    marginTop: 2,
  },
  editedLabel: {
    color: "#86EFAC",
    fontWeight: "900",
  },
  ownMessageText: {
    color: falaColors.white,
  },
  time: {
    color: falaColors.muted,
    fontSize: 11,
    marginTop: 4,
  },
  ownTime: {
    textAlign: "right",
  },
  inputShell: {
    backgroundColor: "rgba(255,255,255,0.88)",
    borderTopColor: "rgba(214, 223, 214, 0.6)",
    borderTopWidth: 1,
    paddingBottom: Platform.OS === "android" ? 28 : 24,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  localHint: {
    color: falaColors.muted,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 8,
    textAlign: "center",
  },
  inputBar: {
    alignItems: "flex-end",
    flexDirection: "row",
    gap: 8,
  },
  replyComposer: {
    alignItems: "center",
    borderRadius: 14,
    flexDirection: "row",
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  replyComposerText: {
    flex: 1,
  },
  inputTools: {
    flexDirection: "row",
    gap: 2,
  },
  toolButton: {
    alignItems: "center",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  input: {
    backgroundColor: falaColors.background,
    borderColor: falaColors.border,
    borderRadius: 999,
    borderWidth: 1,
    color: falaColors.text,
    flex: 1,
    fontSize: 14,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  recordingButton: {
    backgroundColor: "#DC2626",
  },
  actionOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.34)",
    flex: 1,
    justifyContent: "center",
    padding: 16,
  },
  actionSheet: {
    borderRadius: 22,
    padding: 12,
    width: "88%",
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: "900",
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  actionRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 8,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: "800",
  },
  modalOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.38)",
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  profilePreview: {
    alignItems: "center",
    borderRadius: 24,
    padding: 22,
    width: "100%",
  },
  profilePreviewName: {
    fontSize: 18,
    fontWeight: "900",
    marginTop: 12,
  },
  previewAvatarImage: {
    borderRadius: 43,
    height: 86,
    width: 86,
  },
  profilePreviewDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    textAlign: "center",
  },
  detailStats: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
    marginTop: 14,
  },
  detailChip: {
    alignItems: "center",
    borderRadius: 12,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  detailChipText: {
    fontSize: 12,
    fontWeight: "800",
  },
  memberList: {
    alignSelf: "stretch",
    marginTop: 14,
  },
  memberTitle: {
    fontSize: 14,
    fontWeight: "900",
  },
  memberLine: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 6,
  },
  editCard: {
    borderRadius: 24,
    padding: 18,
    width: "100%",
  },
  editTitle: {
    fontSize: 18,
    fontWeight: "900",
    textAlign: "center",
  },
  editInput: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 15,
    marginTop: 14,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  editDescriptionInput: {
    minHeight: 76,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  roomPhotoPicker: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    minHeight: 50,
    paddingHorizontal: 12,
  },
  roomPhotoPreview: {
    borderRadius: 18,
    height: 36,
    width: 36,
  },
  roomPhotoText: {
    fontSize: 14,
    fontWeight: "800",
  },
  editButton: {
    alignItems: "center",
    borderRadius: 14,
    justifyContent: "center",
    marginTop: 12,
    minHeight: 48,
  },
  editButtonText: {
    color: falaColors.white,
    fontSize: 15,
    fontWeight: "900",
  },
  copiedToast: {
    alignItems: "center",
    alignSelf: "center",
    borderRadius: 999,
    bottom: 104,
    elevation: 6,
    flexDirection: "row",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    position: "absolute",
  },
  copiedText: {
    fontSize: 13,
    fontWeight: "900",
  },
  forwardCard: {
    borderRadius: 22,
    maxHeight: "78%",
    padding: 16,
    width: "100%",
  },
  forwardHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  forwardClose: {
    alignItems: "center",
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  forwardList: {
    paddingTop: 10,
  },
  forwardRow: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 58,
  },
  forwardName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
  },
  emptyForwardText: {
    fontSize: 14,
    fontWeight: "700",
    paddingVertical: 24,
    textAlign: "center",
  },
  disabledButton: {
    opacity: 0.55,
  },
});
