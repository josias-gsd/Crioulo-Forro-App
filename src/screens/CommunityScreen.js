import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import AvatarInitials from "../components/AvatarInitials";
import FalaIcon from "../components/FalaIcon";
import { createChatRoom, deleteChatRoom, removeRoomParticipant, watchRoomMeta, watchUserGroupRooms } from "../services/chatService";
import { listUsers } from "../services/userService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";


const buildDirectRoomId = (currentUserId, otherUserId) => {
  return `dm-${[currentUserId, otherUserId].sort().join("-")}`;
};

const storageKey = (profile, name) => `fala_folo_${name}_${profile?.uid || "anon"}`;
const usersStorageKey = (profile) => storageKey(profile, "chat_users");

export default function CommunityScreen({ onRoomSelect, onTabSwipe, profile }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [activeTab, setActiveTab] = useState("individual");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [appUsers, setAppUsers] = useState([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [roomMetaById, setRoomMetaById] = useState({});
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeMode, setComposeMode] = useState("individual");
  const [composeQuery, setComposeQuery] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [groupPhoto, setGroupPhoto] = useState(null);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [conversationMenu, setConversationMenu] = useState(null);
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [conversationDetails, setConversationDetails] = useState(null);
  const [mainMenuOpen, setMainMenuOpen] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [pinnedRooms, setPinnedRooms] = useState({});
  const [hiddenRooms, setHiddenRooms] = useState({});
  const [blockedRooms, setBlockedRooms] = useState({});
  const [readCounts, setReadCounts] = useState({});
  const [createdGroups, setCreatedGroups] = useState([]);
  const [remoteGroups, setRemoteGroups] = useState([]);
  const [deleteCandidate, setDeleteCandidate] = useState(null);
  const tabSwipeResponder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => Math.abs(gesture.dx) > 52 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 48 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
    onPanResponderRelease: (_, gesture) => {
      onTabSwipe?.(gesture.dx < 0 ? "left" : "right");
    },
  });

  useEffect(() => {
    let mounted = true;

    const loadLocalState = async () => {
      const [pinned, hidden, blocked, read, groups] = await Promise.all([
        AsyncStorage.getItem(storageKey(profile, "pinned_rooms")),
        AsyncStorage.getItem(storageKey(profile, "hidden_rooms")),
        AsyncStorage.getItem(storageKey(profile, "blocked_rooms")),
        AsyncStorage.getItem(storageKey(profile, "read_counts")),
        AsyncStorage.getItem(storageKey(profile, "created_groups")),
      ]);

      if (!mounted) return;
      setPinnedRooms(pinned ? JSON.parse(pinned) : {});
      setHiddenRooms(hidden ? JSON.parse(hidden) : {});
      setBlockedRooms(blocked ? JSON.parse(blocked) : {});
      setReadCounts(read ? JSON.parse(read) : {});
      setCreatedGroups(groups ? JSON.parse(groups) : []);
    };

    loadLocalState().catch((error) => console.log("Community local state load failed:", error?.message || error));

    return () => {
      mounted = false;
    };
  }, [profile?.uid]);

  useEffect(() => {
    AsyncStorage.setItem(storageKey(profile, "pinned_rooms"), JSON.stringify(pinnedRooms)).catch(() => {});
  }, [pinnedRooms, profile?.uid]);

  useEffect(() => {
    AsyncStorage.setItem(storageKey(profile, "hidden_rooms"), JSON.stringify(hiddenRooms)).catch(() => {});
  }, [hiddenRooms, profile?.uid]);

  useEffect(() => {
    AsyncStorage.setItem(storageKey(profile, "blocked_rooms"), JSON.stringify(blockedRooms)).catch(() => {});
  }, [blockedRooms, profile?.uid]);

  useEffect(() => {
    AsyncStorage.setItem(storageKey(profile, "read_counts"), JSON.stringify(readCounts)).catch(() => {});
  }, [readCounts, profile?.uid]);

  useEffect(() => {
    AsyncStorage.setItem(storageKey(profile, "created_groups"), JSON.stringify(createdGroups)).catch(() => {});
  }, [createdGroups, profile?.uid]);

  useEffect(() => {
    let mounted = true;

    const loadUsers = async () => {
      try {
        const cachedRaw = await AsyncStorage.getItem(usersStorageKey(profile));
        if (cachedRaw && mounted) {
          setAppUsers(JSON.parse(cachedRaw));
        }

        const users = await listUsers();
        const mappedUsers = users
          .filter((user) => user.uid && user.uid !== profile?.uid)
          .map((user) => ({
            id: buildDirectRoomId(profile?.uid || "anon", user.uid),
            name: user.nome || "Utilizador",
            lastMessage: "Toque para iniciar conversa",
            time: "Agora",
            photo: user.foto || null,
            unread: 0,
            uid: user.uid,
          }));

        if (mappedUsers.length > 0) {
          await AsyncStorage.setItem(usersStorageKey(profile), JSON.stringify(mappedUsers));
          if (mounted) {
            setAppUsers(mappedUsers);
          }
        }
      } catch (error) {
        console.log("Community users load failed:", error?.message || error);
      } finally {
        if (mounted) {
          setIsLoadingUsers(false);
        }
      }
    };

    loadUsers();

    return () => {
      mounted = false;
    };
  }, [profile?.uid]);

  useEffect(() => {
    const unsubscribe = watchUserGroupRooms(
      profile?.uid,
      setRemoteGroups,
      (error) => console.log("User groups load failed:", error?.message || error)
    );

    return () => unsubscribe?.();
  }, [profile?.uid]);

  useEffect(() => {
    const rooms = [...appUsers, ...createdGroups, ...remoteGroups];
    const unsubscribes = rooms.map((user) =>
      watchRoomMeta(
        user.id,
        (meta) => {
          setRoomMetaById((current) => ({ ...current, [user.id]: meta }));
        },
        (error) => console.log("Room meta load failed:", error?.message || error)
      )
    );

    return () => {
      unsubscribes.forEach((unsubscribe) => unsubscribe?.());
    };
  }, [appUsers, createdGroups, remoteGroups]);

  const visibleDirectMessages = appUsers.map((user) => {
    const meta = roomMetaById[user.id];
    if (!meta && !readCounts[user.id]) return null;
    const lastMessageAt = meta?.lastMessageAt || "";
    const messageCount = meta?.messageCount || 0;
    const unread = meta?.lastMessageAuthorId && meta.lastMessageAuthorId !== profile?.uid
      ? Math.max(0, messageCount - (readCounts[user.id] || 0)) || 1
      : 0;
    const time = meta?.lastMessageAt
      ? new Date(meta.lastMessageAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    return {
      ...user,
      lastMessage: meta?.lastMessage || "Toque para iniciar conversa",
      lastMessageAt,
      unread,
      messageCount,
      time,
    };
  }).filter((user) => user && !blockedRooms[user.id]);

  const sortedDirectMessages = [...visibleDirectMessages].sort((a, b) => {
    const pinnedDelta = Number(Boolean(pinnedRooms[b.id])) - Number(Boolean(pinnedRooms[a.id]));
    if (pinnedDelta) return pinnedDelta;

    return new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime();
  });

  const filteredDirectMessages = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) return sortedDirectMessages;

    return sortedDirectMessages.filter(
      (dm) =>
        dm.name.toLowerCase().includes(normalized) ||
        dm.lastMessage.toLowerCase().includes(normalized)
    );
  }, [searchQuery, sortedDirectMessages]);

  const filteredGroupChats = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    const groupsById = [...remoteGroups, ...createdGroups].reduce((items, group) => {
      if (!items[group.id]) items[group.id] = group;
      return items;
    }, {});
    const localGroups = Object.values(groupsById)
      .filter((group) => !group.participantIds?.length || group.participantIds.includes(profile?.uid))
      .map((group) => {
      const meta = roomMetaById[group.id] || group;
      const people = group.people || meta.participantNames || [];
      const messageCount = meta?.messageCount || group.messageCount || 0;
      const rawLastMessage = meta?.lastMessage || group.lastMessage || "Grupo criado";
      const lastMessageAuthorName = meta?.lastMessageAuthorId === profile?.uid
        ? "Voce"
        : meta?.lastMessageAuthorName || "";
      const shouldShowAuthor = Boolean(lastMessageAuthorName && rawLastMessage && rawLastMessage !== "Grupo criado");
      const unread = meta?.lastMessageAuthorId && meta.lastMessageAuthorId !== profile?.uid
        ? Math.max(0, messageCount - (readCounts[group.id] || 0)) || 1
        : 0;
      return {
        ...group,
        color: group.color || colors.primary,
        icon: group.icon || "people-outline",
        photo: group.photo || meta.photo || null,
        name: group.name || meta.name || "Grupo",
        people,
        description: `${people.length || meta.participantIds?.length || 0} participantes`,
        lastMessage: shouldShowAuthor ? `${lastMessageAuthorName}: ${rawLastMessage}` : rawLastMessage,
        lastMessageAt: meta?.lastMessageAt || group.lastMessageAt || "",
        messageCount,
        unread,
        time: meta?.lastMessageAt
          ? new Date(meta.lastMessageAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : group.time || "Agora",
      };
      });
    const visibleGroups = localGroups
      .filter((group) => !hiddenRooms[group.id] && !blockedRooms[group.id])
      .sort((a, b) => {
        const pinnedDelta = Number(Boolean(pinnedRooms[b.id])) - Number(Boolean(pinnedRooms[a.id]));
        if (pinnedDelta) return pinnedDelta;
        return new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime();
      });
    if (!normalized) return visibleGroups;

    return visibleGroups.filter(
      (group) =>
        group.name.toLowerCase().includes(normalized) ||
        group.description.toLowerCase().includes(normalized) ||
        group.lastMessage.toLowerCase().includes(normalized)
    );
  }, [blockedRooms, colors.primary, createdGroups, hiddenRooms, pinnedRooms, profile?.uid, readCounts, remoteGroups, roomMetaById, searchQuery]);

  const composeUsers = useMemo(() => {
    const normalized = composeQuery.trim().toLowerCase();
    return appUsers.filter((user) => {
      if (!normalized) return true;
      return user.name.toLowerCase().includes(normalized);
    });
  }, [appUsers, composeQuery]);

  const toggleSelectedUser = (uid) => {
    setSelectedUsers((current) =>
      current.includes(uid) ? current.filter((item) => item !== uid) : [...current, uid]
    );
  };

  const toggleSelectedRoom = (roomId) => {
    setSelectedRoomIds((current) =>
      current.includes(roomId) ? current.filter((item) => item !== roomId) : [...current, roomId]
    );
  };

  const openDirectRoom = (user) => {
    setHiddenRooms((current) => {
      if (!current[user.id]) return current;
      const next = { ...current };
      delete next[user.id];
      return next;
    });
    createChatRoom(user.id, {
      type: "direct",
      participantIds: [profile?.uid, user.uid].filter(Boolean),
      participantNames: [profile?.nome, user.name].filter(Boolean),
      participantPhotos: {
        [profile?.uid]: profile?.foto || null,
        [user.uid]: user.photo || null,
      },
    }).catch((error) => console.log("Direct room prepare failed:", error?.message || error));
    setReadCounts((current) => ({ ...current, [user.id]: roomMetaById[user.id]?.messageCount || user.messageCount || 0 }));
    setComposeOpen(false);
    setComposeQuery("");
    onRoomSelect(user.id, user.name);
  };

  const openGroupRoom = (group) => {
    setReadCounts((current) => ({ ...current, [group.id]: roomMetaById[group.id]?.messageCount || group.messageCount || 0 }));
    onRoomSelect(group.id, group.name);
  };

  const deleteSelectedDirectRooms = async () => {
    const directIds = selectedRoomIds.filter((roomId) => roomId.startsWith("dm-"));
    if (!directIds.length) return;

    setSelectedRoomIds([]);
    setReadCounts((current) => {
      const next = { ...current };
      directIds.forEach((roomId) => delete next[roomId]);
      return next;
    });
    setHiddenRooms((current) => {
      const next = { ...current };
      directIds.forEach((roomId) => delete next[roomId]);
      return next;
    });

    await Promise.all(directIds.map((roomId) =>
      deleteChatRoom(roomId).catch((error) => console.log("Bulk conversation delete failed:", error?.message || error))
    ));
  };

  const createGroup = async () => {
    const selectedPeople = appUsers.filter((user) => selectedUsers.includes(user.uid));
    if (!selectedPeople.length) return;

    const title = groupName.trim() || selectedPeople.map((user) => user.name.split(" ")[0]).join(", ");
    const roomId = `group-${Date.now()}`;
    const nextGroup = {
      id: roomId,
      name: title,
      description: `${selectedPeople.length + 1} participantes`,
      icon: "people-outline",
      color: colors.primary,
      photo: groupPhoto,
      groupDescription: groupDescription.trim(),
      lastMessage: "Grupo criado",
      time: "Agora",
      people: [profile?.nome || "Voce", ...selectedPeople.map((user) => user.name)].filter(Boolean),
      participantIds: [profile?.uid, ...selectedPeople.map((user) => user.uid)].filter(Boolean),
    };

    setCreatedGroups((current) => [nextGroup, ...current]);
    setActiveTab("grupos");

    try {
      await createChatRoom(roomId, {
        type: "group",
        name: title,
        description: groupDescription.trim(),
        photo: groupPhoto,
        participantIds: [profile?.uid, ...selectedPeople.map((user) => user.uid)].filter(Boolean),
        participantNames: [profile?.nome || "Voce", ...selectedPeople.map((user) => user.name)].filter(Boolean),
        participantPhotos: selectedPeople.reduce((photos, user) => {
          if (profile?.uid) photos[profile.uid] = profile?.foto || null;
          photos[user.uid] = user.photo || null;
          return photos;
        }, {}),
        createdBy: profile?.uid || null,
      });
    } catch (error) {
      console.log("Group create failed:", error?.message || error);
    }

    setComposeOpen(false);
    setSelectedUsers([]);
    setGroupName("");
    setGroupDescription("");
    setGroupPhoto(null);
    setComposeQuery("");
    onRoomSelect(roomId, title);
  };

  const handleConversationAction = (action) => {
    if (!conversationMenu) return;

    if (action === "pin") {
      setPinnedRooms((current) => ({ ...current, [conversationMenu.id]: !current[conversationMenu.id] }));
    }

    if (action === "view" || action === "details") {
      setConversationDetails(conversationMenu);
    }

    if (action === "selectAll") {
      const ids = activeTab === "individual"
        ? filteredDirectMessages.map((item) => item.id)
        : filteredGroupChats.map((item) => item.id);
      setSelectedRoomIds(ids);
    }

    if (action === "leaveGroup") {
      setHiddenRooms((current) => ({ ...current, [conversationMenu.id]: true }));
      removeRoomParticipant(conversationMenu.id, profile).catch((error) =>
        console.log("Leave group failed:", error?.message || error)
      );
    }

    if (action === "delete") {
      setDeleteCandidate(conversationMenu);
      setConversationMenu(null);
      return;
    }

    if (action === "block") {
      setBlockedRooms((current) => ({ ...current, [conversationMenu.id]: true }));
    }

    setConversationMenu(null);
  };

  const confirmDeleteConversation = async () => {
    if (!deleteCandidate) return;

    const roomId = deleteCandidate.id;
    if (roomId.startsWith("dm-")) {
      setHiddenRooms((current) => {
        const next = { ...current };
        delete next[roomId];
        return next;
      });
      setReadCounts((current) => {
        const next = { ...current };
        delete next[roomId];
        return next;
      });
    } else {
      setHiddenRooms((current) => ({ ...current, [roomId]: true }));
      setCreatedGroups((current) => current.filter((group) => group.id !== roomId));
    }
    setDeleteCandidate(null);

    try {
      await deleteChatRoom(roomId);
    } catch (error) {
      console.log("Conversation delete failed:", error?.message || error);
    }
  };

  const handleMainMenuAction = (action) => {
    setMainMenuOpen(false);

    if (action === "newChat") {
      setComposeMode("individual");
      setComposeOpen(true);
    }

    if (action === "newGroup") {
      setComposeMode("grupo");
      setActiveTab("grupos");
      setComposeOpen(true);
    }

    if (action === "groups") {
      setActiveTab("grupos");
    }

    if (action === "clearSearch") {
      setSearchQuery("");
    }

    if (action === "blocked") {
      setBlockedOpen(true);
    }
  };

  const blockedItems = [...appUsers, ...createdGroups, ...remoteGroups]
    .map((item) => ({ ...item, name: item.name || "Grupo", photo: item.photo || null }))
    .filter((item) => blockedRooms[item.id]);

  const pickGroupPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setGroupPhoto(result.assets[0].uri);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]} {...tabSwipeResponder.panHandlers}>
      <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerTop}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t("community.title")}</Text>
          <Pressable onPress={() => setMainMenuOpen(true)} style={styles.headerButton}>
            <Ionicons color={colors.text} name="ellipsis-vertical" size={21} />
          </Pressable>
        </View>

        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.cardSoft },
            isSearchFocused && { backgroundColor: colors.card, borderColor: colors.primary },
          ]}
        >
          <Ionicons color={colors.muted} name="search-outline" size={18} />
          <TextInput
            onBlur={() => setIsSearchFocused(false)}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            placeholder={t("community.searchPlaceholder")}
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.text }]}
            value={searchQuery}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery("")} style={styles.clearButton}>
              <Ionicons color={colors.muted} name="close" size={16} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={[styles.tabs, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {["individual", "grupos"].map((tab) => {
          const active = activeTab === tab;
          return (
            <Pressable key={tab} onPress={() => setActiveTab(tab)} style={styles.tab}>
              <Text style={[styles.tabLabel, { color: colors.muted }, active && { color: colors.primary }]}>
                {tab === "individual" ? t("community.individual") : t("community.groups")}
              </Text>
              {active ? <View style={styles.tabLine} /> : null}
            </Pressable>
          );
        })}
      </View>

      {selectedRoomIds.length > 0 && activeTab === "individual" ? (
        <View style={[styles.selectionBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
          <Text style={[styles.selectionText, { color: colors.text }]}>{t("community.selected", { count: selectedRoomIds.length })}</Text>
          <Pressable onPress={deleteSelectedDirectRooms} style={[styles.selectionAction, { backgroundColor: colors.primarySoft }]}>
            <Ionicons color="#EF4444" name="trash-outline" size={21} />
          </Pressable>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === "individual" ? (
          isLoadingUsers ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.emptyText, { color: colors.muted }]}>{t("community.loading")}</Text>
            </View>
          ) : filteredDirectMessages.length > 0 ? (
            filteredDirectMessages.map((dm) => (
              <Pressable
                key={dm.id}
                onPress={() => selectedRoomIds.length ? toggleSelectedRoom(dm.id) : openDirectRoom(dm)}
                onLongPress={() => setConversationMenu(dm)}
                style={({ pressed }) => [
                  styles.dmCard,
                  sharedShadow,
                  { backgroundColor: selectedRoomIds.includes(dm.id) ? colors.primarySoft : colors.card, borderColor: selectedRoomIds.includes(dm.id) ? colors.primary : colors.border },
                  pressed && styles.pressedCard,
                ]}
              >
                <AvatarInitials name={dm.name} photo={dm.photo} />
                <View style={styles.messageText}>
                  <View style={styles.messageTop}>
                    <Text style={[styles.messageName, { color: colors.text }, dm.unread > 0 && styles.unreadName]}>
                      {pinnedRooms[dm.id] ? "Fixado - " : ""}{dm.name}
                    </Text>
                    <Text style={[styles.messageTime, { color: colors.muted }]}>{dm.time}</Text>
                  </View>
                  <Text numberOfLines={1} style={[styles.lastMessage, { color: colors.muted }, dm.unread > 0 && styles.unreadLastMessage]}>
                    {dm.lastMessage}
                  </Text>
                </View>
                {dm.unread > 0 ? (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>{dm.unread}</Text>
                  </View>
                ) : null}
                {selectedRoomIds.includes(dm.id) ? <Ionicons color={colors.primary} name="checkmark-circle" size={22} /> : null}
              </Pressable>
            ))
          ) : (
            <EmptyConversationState
              actionLabel={appUsers.length === 0 ? t("community.noUsers") : "Iniciar nova conversa"}
              label={appUsers.length === 0 ? t("community.noUsers") : t("community.noChats")}
              onPress={() => {
                setComposeMode("individual");
                setComposeOpen(true);
              }}
            />
          )
        ) : filteredGroupChats.length > 0 ? (
          filteredGroupChats.map((group) => (
            <Pressable
              key={group.id}
              onPress={() => selectedRoomIds.length ? toggleSelectedRoom(group.id) : openGroupRoom(group)}
              onLongPress={() => setConversationMenu(group)}
              style={({ pressed }) => [
                styles.groupCard,
                sharedShadow,
                { backgroundColor: selectedRoomIds.includes(group.id) ? colors.primarySoft : colors.card, borderColor: selectedRoomIds.includes(group.id) ? colors.primary : colors.border },
                pressed && styles.pressedCard,
              ]}
            >
              {group.photo ? <Image source={{ uri: group.photo }} style={styles.groupPhoto} /> : <FalaIcon label={group.icon} color={group.color} />}
              <View style={styles.groupText}>
                <View style={styles.messageTop}>
                  <Text style={[styles.messageName, { color: colors.text }]}>{group.name}</Text>
                  <Text style={[styles.messageTime, { color: colors.muted }]}>{group.time}</Text>
                </View>
                <Text style={[styles.groupDescription, { color: colors.muted }]}>{group.description}</Text>
                <Text numberOfLines={1} style={[styles.groupLastMessage, { color: colors.text }, group.unread > 0 && styles.unreadLastMessage]}>
                  {group.lastMessage}
                </Text>
                {group.people.length > 0 ? (
                  <View style={styles.avatarStack}>
                    {group.people.slice(0, 5).map((person) => (
                      <View key={person} style={styles.stackedAvatar}>
                        <AvatarInitials name={person} size={26} />
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
              {group.unread > 0 ? (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{group.unread}</Text>
                </View>
              ) : null}
              {selectedRoomIds.includes(group.id) ? <Ionicons color={colors.primary} name="checkmark-circle" size={22} /> : null}
            </Pressable>
          ))
        ) : (
          <EmptyConversationState
            actionLabel="Criar novo grupo"
            label={t("community.noGroups")}
            onPress={() => {
              setComposeMode("grupo");
              setComposeOpen(true);
            }}
          />
        )}
      </ScrollView>

      <Pressable onPress={() => {
        setComposeMode(activeTab === "individual" ? "individual" : "grupo");
        setComposeOpen(true);
      }} style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}>
        <Ionicons
          color={falaColors.white}
          name={activeTab === "individual" ? "person-add-outline" : "people-outline"}
          size={24}
        />
      </Pressable>
      <ComposeModal
        colors={colors}
        groupName={groupName}
        groupDescription={groupDescription}
        groupPhoto={groupPhoto}
        mode={composeMode}
        onClose={() => setComposeOpen(false)}
        onCreateGroup={createGroup}
        onDirectSelect={openDirectRoom}
        onGroupDescriptionChange={setGroupDescription}
        onGroupNameChange={setGroupName}
        onModeChange={setComposeMode}
        onPickGroupPhoto={pickGroupPhoto}
        onQueryChange={setComposeQuery}
        onToggleUser={toggleSelectedUser}
        query={composeQuery}
        selectedUsers={selectedUsers}
        users={composeUsers}
        visible={composeOpen}
      />
      <ActionSheet
        colors={colors}
        isGroup={conversationMenu?.id?.startsWith("group-")}
        onAction={handleConversationAction}
        onClose={() => setConversationMenu(null)}
        pinned={Boolean(conversationMenu && pinnedRooms[conversationMenu.id])}
        title={conversationMenu?.name}
        visible={Boolean(conversationMenu)}
      />
      <DetailsModal
        colors={colors}
        item={conversationDetails}
        onClose={() => setConversationDetails(null)}
        profile={profile}
        visible={Boolean(conversationDetails)}
      />
      <MainMenu
        colors={colors}
        onAction={handleMainMenuAction}
        onClose={() => setMainMenuOpen(false)}
        visible={mainMenuOpen}
      />
      <BlockedModal
        colors={colors}
        items={blockedItems}
        onClose={() => setBlockedOpen(false)}
        onUnblock={(roomId) => {
          setBlockedRooms((current) => {
            const next = { ...current };
            delete next[roomId];
            return next;
          });
        }}
        visible={blockedOpen}
      />
      <ConfirmDeleteModal
        colors={colors}
        onCancel={() => setDeleteCandidate(null)}
        onConfirm={confirmDeleteConversation}
        title={deleteCandidate?.name}
        visible={Boolean(deleteCandidate)}
      />
    </View>
  );
}

function ComposeModal({
  colors,
  groupDescription,
  groupName,
  groupPhoto,
  mode,
  onClose,
  onCreateGroup,
  onDirectSelect,
  onGroupDescriptionChange,
  onGroupNameChange,
  onModeChange,
  onPickGroupPhoto,
  onQueryChange,
  onToggleUser,
  query,
  selectedUsers,
  users,
  visible,
}) {
  const { t } = useLocalization();

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.sheetOverlay}>
        <Pressable style={[styles.composeSheet, { backgroundColor: colors.card }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{t("community.newConversation")}</Text>
            <Pressable onPress={onClose} style={styles.sheetClose}>
              <Ionicons color={colors.muted} name="close" size={22} />
            </Pressable>
          </View>
          <View style={[styles.composeTabs, { backgroundColor: colors.cardSoft }]}>
            {["individual", "grupo"].map((item) => (
              <Pressable
                key={item}
                onPress={() => onModeChange(item)}
                style={[styles.composeTab, mode === item && { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.composeTabText, { color: mode === item ? falaColors.white : colors.text }]}>
                  {item === "individual" ? t("community.individual") : t("community.groups")}
                </Text>
              </Pressable>
            ))}
          </View>
          {mode === "grupo" ? (
            <>
              <Pressable onPress={onPickGroupPhoto} style={[styles.groupPhotoPicker, { borderColor: colors.border, backgroundColor: colors.cardSoft }]}>
                {groupPhoto ? (
                  <Image source={{ uri: groupPhoto }} style={styles.groupPhotoPreview} />
                ) : (
                  <Ionicons color={colors.primary} name="camera-outline" size={22} />
                )}
                <Text style={[styles.groupPhotoText, { color: colors.text }]}>{t("community.groupPhoto")}</Text>
              </Pressable>
              <TextInput
                onChangeText={onGroupNameChange}
                placeholder={t("community.groupName")}
                placeholderTextColor={colors.muted}
                style={[styles.composeInput, { borderColor: colors.border, color: colors.text }]}
                value={groupName}
              />
              <TextInput
                multiline
                onChangeText={onGroupDescriptionChange}
                placeholder={t("community.groupDescription")}
                placeholderTextColor={colors.muted}
                style={[styles.composeInput, styles.composeDescription, { borderColor: colors.border, color: colors.text }]}
                value={groupDescription}
              />
            </>
          ) : null}
          <TextInput
            onChangeText={onQueryChange}
            placeholder={t("community.searchUsers")}
            placeholderTextColor={colors.muted}
            style={[styles.composeInput, { borderColor: colors.border, color: colors.text }]}
            value={query}
          />
          <ScrollView contentContainerStyle={styles.suggestionGrid}>
            {users.map((user) => {
              const selected = selectedUsers.includes(user.uid);
              return (
                <Pressable
                  key={user.uid}
                  onPress={() => (mode === "individual" ? onDirectSelect(user) : onToggleUser(user.uid))}
                  style={[
                    styles.suggestionCard,
                    { backgroundColor: selected ? colors.primarySoft : colors.cardSoft, borderColor: selected ? colors.primary : colors.border },
                  ]}
                >
                  <AvatarInitials name={user.name} photo={user.photo} size={48} />
                  <Text numberOfLines={1} style={[styles.suggestionName, { color: colors.text }]}>{user.name}</Text>
                  {mode === "grupo" && selected ? <Ionicons color={colors.primary} name="checkmark-circle" size={18} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
          {mode === "grupo" ? (
            <Pressable onPress={onCreateGroup} style={[styles.createGroupButton, { backgroundColor: colors.primary }]}>
              <Text style={styles.createGroupText}>{t("community.createGroup")}</Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ActionSheet({ colors, isGroup, onAction, onClose, pinned, title, visible }) {
  const { t } = useLocalization();

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.actionOverlay}>
        <Pressable style={[styles.actionSheet, { backgroundColor: colors.card }]}>
          <Text numberOfLines={1} style={[styles.actionTitle, { color: colors.text }]}>{title}</Text>
          {isGroup ? (
            <>
              <ActionRow colors={colors} icon="information-circle-outline" label={t("community.details")} onPress={() => onAction("details")} />
              <ActionRow colors={colors} icon="checkbox-outline" label={t("community.selectAll")} onPress={() => onAction("selectAll")} />
              <ActionRow colors={colors} icon="exit-outline" label={t("community.leaveGroup")} onPress={() => onAction("leaveGroup")} danger />
            </>
          ) : (
            <>
              <ActionRow colors={colors} icon="eye-outline" label={t("community.view")} onPress={() => onAction("view")} />
              <ActionRow colors={colors} icon="pin-outline" label={pinned ? t("community.unpin") : t("community.pin")} onPress={() => onAction("pin")} />
              <ActionRow colors={colors} icon="checkbox-outline" label={t("community.selectAll")} onPress={() => onAction("selectAll")} />
              <ActionRow colors={colors} icon="trash-outline" label={t("community.delete")} onPress={() => onAction("delete")} />
              <ActionRow colors={colors} icon="ban-outline" label={t("community.block")} onPress={() => onAction("block")} danger />
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DetailsModal({ colors, item, onClose, profile, visible }) {
  const { t } = useLocalization();
  if (!item) return null;
  const isGroup = item.id?.startsWith("group-");
  const members = item.people || item.participantNames || [];

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.confirmOverlay}>
        <Pressable style={[styles.confirmCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.confirmTitle, { color: colors.text }]}>{item.name}</Text>
          <Text style={[styles.confirmText, { color: colors.muted }]}>
            {isGroup ? item.groupDescription || item.description || t("chat.noDescription") : item.description || t("chat.noDescription")}
          </Text>
          <View style={styles.detailStats}>
            <DetailChip colors={colors} icon="folder-outline" label={t("chat.files")} value="0" />
            <DetailChip colors={colors} icon="link-outline" label={t("chat.links")} value="0" />
            <DetailChip colors={colors} icon="document-text-outline" label={t("chat.documents")} value="0" />
          </View>
          {isGroup ? (
            <>
              <Text style={[styles.detailSectionTitle, { color: colors.text }]}>{members.length} {t("chat.members")}</Text>
              {members.map((member) => (
                <Text key={member} style={[styles.memberLine, { color: colors.muted }]}>
                  {member}{member === profile?.nome ? ` - ${t("chat.admin")}` : ""}
                </Text>
              ))}
            </>
          ) : (
            <Text style={[styles.confirmText, { color: colors.muted }]}>{t("chat.commonGroups")}</Text>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DetailChip({ colors, icon, label, value }) {
  return (
    <View style={[styles.detailChip, { backgroundColor: colors.cardSoft }]}>
      <Ionicons color={colors.primary} name={icon} size={18} />
      <Text style={[styles.detailChipText, { color: colors.text }]}>{value} {label}</Text>
    </View>
  );
}

function MainMenu({ colors, onAction, onClose, visible }) {
  const { t } = useLocalization();

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.actionOverlay}>
        <Pressable style={[styles.actionSheet, { backgroundColor: colors.card }]}>
          <Text style={[styles.actionTitle, { color: colors.text }]}>{t("community.conversations")}</Text>
          <ActionRow colors={colors} icon="person-add-outline" label={t("community.newConversation")} onPress={() => onAction("newChat")} />
          <ActionRow colors={colors} icon="people-outline" label={t("chat.newGroup")} onPress={() => onAction("newGroup")} />
          <ActionRow colors={colors} icon="chatbubbles-outline" label={t("community.viewGroups")} onPress={() => onAction("groups")} />
          <ActionRow colors={colors} icon="ban-outline" label={t("community.viewBlocked")} onPress={() => onAction("blocked")} />
          <ActionRow colors={colors} icon="search-outline" label={t("community.clearSearch")} onPress={() => onAction("clearSearch")} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function BlockedModal({ colors, items, onClose, onUnblock, visible }) {
  const { t } = useLocalization();

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <Pressable onPress={onClose} style={styles.confirmOverlay}>
        <Pressable style={[styles.confirmCard, { backgroundColor: colors.card }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.confirmTitle, { color: colors.text }]}>{t("community.blocked")}</Text>
            <Pressable onPress={onClose} style={styles.sheetClose}>
              <Ionicons color={colors.muted} name="close" size={22} />
            </Pressable>
          </View>
          {items.length === 0 ? (
            <Text style={[styles.confirmText, { color: colors.muted }]}>{t("community.noBlocked")}</Text>
          ) : (
            items.map((item) => (
              <View key={item.id} style={[styles.blockedRow, { borderBottomColor: colors.border }]}>
                <AvatarInitials name={item.name} photo={item.photo} size={38} />
                <Text numberOfLines={1} style={[styles.blockedName, { color: colors.text }]}>{item.name}</Text>
                <Pressable onPress={() => onUnblock(item.id)} style={[styles.unblockButton, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.unblockText, { color: colors.primary }]}>{t("community.unblock")}</Text>
                </Pressable>
              </View>
            ))
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ConfirmDeleteModal({ colors, onCancel, onConfirm, title, visible }) {
  const { t } = useLocalization();

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onCancel}>
      <Pressable onPress={onCancel} style={styles.confirmOverlay}>
        <Pressable style={[styles.confirmCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.confirmTitle, { color: colors.text }]}>{t("community.deleteTitle")}</Text>
          <Text style={[styles.confirmText, { color: colors.muted }]}>
            {t("community.deleteText", { title: title || "esta conversa" })}
          </Text>
          <View style={styles.confirmActions}>
            <Pressable onPress={onCancel} style={[styles.confirmButton, { borderColor: colors.border }]}>
              <Text style={[styles.confirmCancel, { color: colors.text }]}>{t("community.cancel")}</Text>
            </Pressable>
            <Pressable onPress={onConfirm} style={[styles.confirmButton, styles.confirmDelete]}>
              <Text style={styles.confirmDeleteText}>{t("community.delete")}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ActionRow({ colors, danger, icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.actionRow}>
      <Ionicons color={danger ? "#EF4444" : colors.text} name={icon} size={20} />
      <Text style={[styles.actionLabel, { color: danger ? "#EF4444" : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function EmptySearchState({ label }) {
  return (
    <View style={styles.emptyState}>
      <Ionicons color="rgba(95,107,95,0.3)" name="search-outline" size={44} />
      <Text style={styles.emptyText}>{label}</Text>
    </View>
  );
}

function EmptyConversationState({ actionLabel, label, onPress }) {
  return (
    <View style={styles.emptyState}>
      <Ionicons color="rgba(95,107,95,0.3)" name="chatbubbles-outline" size={44} />
      <Text style={styles.emptyText}>{label}</Text>
      <Pressable onPress={onPress} style={styles.emptyAction}>
        <Ionicons color={falaColors.white} name="add" size={18} />
        <Text style={styles.emptyActionText}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  header: {
    backgroundColor: falaColors.white,
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
    paddingBottom: 14,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  headerTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  headerTitle: {
    color: falaColors.text,
    fontSize: 25,
    fontWeight: "900",
  },
  headerButton: {
    alignItems: "center",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  searchBar: {
    alignItems: "center",
    backgroundColor: falaColors.cardSoft,
    borderColor: "transparent",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  searchBarFocused: {
    backgroundColor: falaColors.white,
    borderColor: falaColors.primary,
  },
  searchInput: {
    color: falaColors.text,
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  clearButton: {
    alignItems: "center",
    borderRadius: 12,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  tabs: {
    backgroundColor: falaColors.white,
    borderBottomColor: falaColors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
  },
  tab: {
    alignItems: "center",
    flex: 1,
    paddingTop: 13,
  },
  tabLabel: {
    color: falaColors.muted,
    fontSize: 14,
    fontWeight: "900",
    paddingBottom: 12,
  },
  activeTabLabel: {
    color: falaColors.primary,
  },
  tabLine: {
    backgroundColor: falaColors.primary,
    borderRadius: 999,
    height: 3,
    width: 64,
  },
  selectionBar: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  selectionText: {
    fontSize: 13,
    fontWeight: "900",
  },
  selectionAction: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  content: {
    gap: 10,
    padding: 16,
    paddingBottom: 180,
  },
  dmCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: "rgba(255,255,255,0.5)",
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 14,
  },
  groupCard: {
    alignItems: "flex-start",
    backgroundColor: falaColors.card,
    borderColor: "rgba(255,255,255,0.5)",
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 14,
  },
  groupPhoto: {
    borderRadius: 22,
    height: 44,
    width: 44,
  },
  pressedCard: {
    opacity: 0.94,
    transform: [{ scale: 0.99 }],
  },
  messageText: {
    flex: 1,
  },
  messageTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  messageName: {
    color: falaColors.text,
    flex: 1,
    fontSize: 15,
    fontWeight: "900",
  },
  unreadName: {
    fontSize: 16,
  },
  messageTime: {
    color: falaColors.muted,
    fontSize: 11,
  },
  lastMessage: {
    color: falaColors.muted,
    fontSize: 13,
    marginTop: 3,
  },
  unreadLastMessage: {
    color: falaColors.text,
    fontWeight: "900",
  },
  unreadBadge: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 12,
    minWidth: 24,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  unreadText: {
    color: falaColors.white,
    fontSize: 11,
    fontWeight: "900",
  },
  groupText: {
    flex: 1,
  },
  groupDescription: {
    color: falaColors.muted,
    fontSize: 13,
    marginTop: 3,
  },
  groupLastMessage: {
    color: falaColors.text,
    fontSize: 13,
    marginTop: 4,
    opacity: 0.72,
  },
  avatarStack: {
    flexDirection: "row",
    marginTop: 8,
  },
  stackedAvatar: {
    borderColor: falaColors.white,
    borderRadius: 14,
    borderWidth: 2,
    marginRight: -7,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
  },
  emptyText: {
    color: falaColors.muted,
    fontSize: 14,
    marginTop: 10,
  },
  emptyAction: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 999,
    flexDirection: "row",
    gap: 6,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyActionText: {
    color: falaColors.white,
    fontSize: 13,
    fontWeight: "900",
  },
  fab: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 28,
    bottom: 132,
    elevation: 8,
    height: 56,
    justifyContent: "center",
    position: "absolute",
    right: 16,
    width: 56,
    zIndex: 20,
  },
  fabPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
  sheetOverlay: {
    backgroundColor: "rgba(0,0,0,0.34)",
    flex: 1,
    justifyContent: "center",
  },
  composeSheet: {
    borderRadius: 0,
    flex: 1,
    padding: 16,
  },
  sheetHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: "900",
  },
  sheetClose: {
    alignItems: "center",
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  composeTabs: {
    borderRadius: 14,
    flexDirection: "row",
    gap: 4,
    marginTop: 14,
    padding: 4,
  },
  composeTab: {
    alignItems: "center",
    borderRadius: 11,
    flex: 1,
    minHeight: 38,
    justifyContent: "center",
  },
  composeTabText: {
    fontSize: 13,
    fontWeight: "900",
  },
  composeInput: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 14,
    marginTop: 12,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  composeDescription: {
    minHeight: 74,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  groupPhotoPicker: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  groupPhotoPreview: {
    borderRadius: 18,
    height: 36,
    width: 36,
  },
  groupPhotoText: {
    fontSize: 14,
    fontWeight: "800",
  },
  suggestionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingTop: 14,
    paddingBottom: 12,
  },
  suggestionCard: {
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 112,
    padding: 10,
    width: "31%",
  },
  suggestionName: {
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
    textAlign: "center",
  },
  createGroupButton: {
    alignItems: "center",
    borderRadius: 15,
    minHeight: 50,
    justifyContent: "center",
  },
  createGroupText: {
    color: falaColors.white,
    fontSize: 15,
    fontWeight: "900",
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
  confirmOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.38)",
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  confirmCard: {
    borderRadius: 22,
    padding: 18,
    width: "100%",
  },
  confirmTitle: {
    fontSize: 19,
    fontWeight: "900",
    textAlign: "center",
  },
  confirmText: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
    textAlign: "center",
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  confirmButton: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 48,
  },
  confirmCancel: {
    fontSize: 15,
    fontWeight: "900",
  },
  confirmDelete: {
    backgroundColor: "#EF4444",
    borderColor: "#EF4444",
  },
  confirmDeleteText: {
    color: falaColors.white,
    fontSize: 15,
    fontWeight: "900",
  },
  blockedRow: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 58,
  },
  blockedName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "800",
  },
  unblockButton: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  unblockText: {
    fontSize: 12,
    fontWeight: "900",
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
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  detailChipText: {
    fontSize: 12,
    fontWeight: "800",
  },
  detailSectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    marginTop: 16,
  },
  memberLine: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 6,
  },
});
