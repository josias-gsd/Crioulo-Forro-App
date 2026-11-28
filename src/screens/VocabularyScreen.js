import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import ScreenHeader from "../components/ScreenHeader";
import ToastNotice from "../components/ToastNotice";
import { playRemoteAudioAsync } from "../services/audioService";
import { getWordAudioUrl } from "../services/cloudinaryService";
import {
  loadRemainingVocabulary,
  loadVocabularyContent,
} from "../services/vocabularyService";
import { defaultProgress, saveUserProgress } from "../services/progressService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

const normalizeSearchText = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const relevantCategoryIds = new Set(["all", "favorites"]);

const getWordInitial = (word) => {
  const normalized = normalizeSearchText(word.forro || word.portuguese);
  return normalized[0]?.toUpperCase() || "#";
};

const PAGE_SIZE = 15;

export default function VocabularyScreen({ onBack, onProgressUpdate, profile, progress }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [categories, setCategories] = useState([]);
  const [words, setWords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedLetter, setSelectedLetter] = useState("all");
  const [showLetters, setShowLetters] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [selectedWord, setSelectedWord] = useState(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [favorites, setFavorites] = useState(progress?.favoriteWords || []);
  const [toast, setToast] = useState("");
  const searchTimer = useRef(null);

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadWords = async () => {
      try {
        const content = await loadVocabularyContent();
        if (!mounted) return;
        setCategories(content.categories);
        setWords(content.words);
        setIsLoading(false);

        loadRemainingVocabulary((batch) => {
          if (!mounted) return;
          setWords((current) => [...current, ...batch]);
        }).catch((error) => {
          console.log(
            "Vocabulary background load failed:",
            error?.message || error,
          );
        });
      } catch (error) {
        console.log("Vocabulary load failed:", error?.message || error);
        if (mounted) setIsLoading(false);
      }
    };

    loadWords();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setFavorites(progress?.favoriteWords || []);
  }, [progress?.favoriteWords]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, selectedCategory, selectedLetter]);

  const handleSearchSubmit = () => {
    setIsSearching(true);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      searchTimer.current = null;
      setSearchQuery(searchInput.trim());
      setIsSearching(false);
    }, 300);
  };

  const visibleCategories = useMemo(
    () => categories.filter((category) => relevantCategoryIds.has(category.id)),
    [categories],
  );

  const letters = useMemo(() => {
    const initials = new Set(
      words.map(getWordInitial).filter((letter) => /^[A-Z]$/.test(letter)),
    );
    return Array.from(initials).sort((first, second) =>
      first.localeCompare(second),
    );
  }, [words]);

  const filteredWords = useMemo(() => {
    const query = normalizeSearchText(searchQuery);

    return words
      .filter((word) => {
        const matchesCategory =
          selectedCategory === "all" ||
          (selectedCategory === "favorites" && favorites.includes(word.id)) ||
          word.category === selectedCategory ||
          word.categories?.includes(selectedCategory);
        const matchesLetter =
          selectedLetter === "all" || getWordInitial(word) === selectedLetter;
        const searchableText =
          word.searchText ||
          normalizeSearchText(
            [word.portuguese, word.forro, word.definition].join(" "),
          );
        const matchesSearch = !query || searchableText.includes(query);

        return matchesCategory && matchesLetter && matchesSearch;
      })
      .sort((first, second) => first.forro.localeCompare(second.forro));
  }, [favorites, searchQuery, selectedCategory, selectedLetter, words]);

  const paginatedWords = useMemo(
    () => filteredWords.slice(0, visibleCount),
    [filteredWords, visibleCount],
  );

  const wordSections = useMemo(() => {
    const grouped = paginatedWords.reduce((sections, word) => {
      const letter = getWordInitial(word);
      if (!sections[letter]) sections[letter] = [];
      sections[letter].push(word);
      return sections;
    }, {});

    return Object.keys(grouped)
      .sort((first, second) => first.localeCompare(second))
      .map((letter) => ({ title: letter, data: grouped[letter] }));
  }, [paginatedWords]);

  const loadMoreWords = () => {
    if (visibleCount >= filteredWords.length) return;
    setVisibleCount((count) =>
      Math.min(count + PAGE_SIZE, filteredWords.length),
    );
  };

  const toggleFavorite = async (id) => {
    const nextFavorites = favorites.includes(id)
      ? favorites.filter((favoriteId) => favoriteId !== id)
      : [...favorites, id];
    setFavorites(nextFavorites);

    const nextProgress = {
      ...defaultProgress,
      ...(progress || {}),
      favoriteWords: nextFavorites,
    };
    onProgressUpdate?.(nextProgress);

    if (profile?.uid) {
      try {
        const savedProgress = await saveUserProgress(profile.uid, nextProgress);
        onProgressUpdate?.(savedProgress);
      } catch (error) {
        console.log("Favorite save failed:", error?.message || error);
      }
    }
  };

  const handlePlayAudio = async (word) => {
    const audioSource = word.audio;
    const audioUrl = getWordAudioUrl(audioSource, word.forro);

    if (!audioUrl) {
      console.log("Word audio source missing:", word.forro);
      setToast(t("audio.unavailable"));
      return;
    }

    try {
      if (__DEV__) {
        console.log("Playing word audio:", audioUrl);
      }
      const played = await playRemoteAudioAsync(audioUrl);
      if (!played) setToast(t("audio.unavailable"));
    } catch (error) {
      console.log("Word audio playback failed:", error?.message || error);
      setToast(t("audio.unavailable"));
    }
  };

  const renderWord = ({ item: word }) => {
    const favorite = favorites.includes(word.id);

    return (
      <View
        style={[
          styles.wordCard,
          sharedShadow,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Pressable
          onPress={() => setSelectedWord(word)}
          style={styles.wordText}
        >
          <Text style={[styles.forro, { color: colors.text }]}>
            {word.forro}
          </Text>
          <Text style={[styles.portuguese, { color: colors.muted }]}>
            {word.portuguese}
          </Text>
          {word.definition ? (
            <Text
              style={[styles.definition, { color: colors.text }]}
              numberOfLines={2}
            >
              {word.definition}
            </Text>
          ) : null}
        </Pressable>
        <Pressable
          onPress={() => handlePlayAudio(word)}
          style={styles.iconButton}
        >
          <Ionicons
            color={colors.primary}
            name="volume-high-outline"
            size={22}
          />
        </Pressable>
        <Pressable
          onPress={() => toggleFavorite(word.id)}
          style={styles.iconButton}
        >
          <Ionicons
            color={favorite ? "#E11D48" : colors.muted}
            name={favorite ? "heart" : "heart-outline"}
            size={22}
          />
        </Pressable>
      </View>
    );
  };

  const renderModalSection = (title, children) => {
    if (!children) return null;

    return (
      <View style={[styles.modalSection, { borderColor: colors.border }]}>
        <Text style={[styles.modalSectionTitle, { color: colors.muted }]}>
          {title}
        </Text>
        {children}
      </View>
    );
  };

  const selectedTranslations =
    selectedWord?.senses
      ?.flatMap((sense) => sense.translations || [])
      .filter(
        (translation, index, translations) =>
          translations.indexOf(translation) === index,
      ) || [];
  const selectedExamples =
    selectedWord?.senses?.flatMap((sense) => sense.examples || []) || [];
  const otherSenses =
    selectedWord?.senses?.filter(
      (sense, index) =>
        index > 0 || sense.definition !== selectedWord.definition,
    ) || [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ToastNotice colors={colors} message={toast} onHide={() => setToast("")} />
      <ScreenHeader
        title={t("vocabulary.title")}
        onBack={onBack}
      />

      {isLoading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.loadingText, { color: colors.muted }]}>
            A carregar Dicionário...
          </Text>
        </View>
      ) : (
        <View style={styles.content}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {isSearching ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Ionicons color={colors.muted} name="search-outline" size={21} />
            )}
            <TextInput
              onChangeText={setSearchInput}
              onSubmitEditing={handleSearchSubmit}
              placeholder={t("vocabulary.searchPlaceholder")}
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.text }]}
              value={searchInput}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
            style={styles.categoryScroller}
          >
            {visibleCategories.map((category) => {
              const active = selectedCategory === category.id;

              return (
                <Pressable
                  key={category.id}
                  onPress={() => {
                    setSelectedCategory(category.id);
                    if (category.id === "all") {
                      setShowLetters((value) => !value);
                    } else {
                      setShowLetters(false);
                    }
                  }}
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    color={active ? falaColors.white : colors.text}
                    name={category.icon}
                    size={16}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.categoryLabel,
                      { color: active ? falaColors.white : colors.text },
                    ]}
                  >
                    {category.id === "favorites"
                      ? `${category.label} (${favorites.length})`
                      : category.label}
                  </Text>
                  {category.id === "all" ? (
                    <Ionicons
                      color={active ? falaColors.white : colors.muted}
                      name={showLetters ? "chevron-up" : "chevron-down"}
                      size={16}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {showLetters ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.letterRow}
              style={styles.letterScroller}
            >
              <Pressable
                onPress={() => {
                  setSelectedLetter("all");
                  setShowLetters(false);
                }}
                style={[
                  styles.letterChip,
                  {
                    backgroundColor:
                      selectedLetter === "all" ? colors.primary : colors.card,
                    borderColor:
                      selectedLetter === "all" ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.letterChipText,
                    {
                      color:
                        selectedLetter === "all"
                          ? falaColors.white
                          : colors.text,
                    },
                  ]}
                >
                  ABC
                </Text>
              </Pressable>
              {letters.map((letter) => {
                const active = selectedLetter === letter;

                return (
                  <Pressable
                    key={letter}
                    onPress={() => {
                      setSelectedLetter(letter);
                      setShowLetters(false);
                    }}
                    style={[
                      styles.letterChip,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.letterChipText,
                        { color: active ? falaColors.white : colors.text },
                      ]}
                    >
                      {letter}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <SectionList
            contentContainerStyle={styles.wordList}
            sections={wordSections}
            extraData={favorites}
            initialNumToRender={12}
            keyExtractor={(word) => word.id}
            keyboardShouldPersistTaps="handled"
            maxToRenderPerBatch={12}
            onEndReached={loadMoreWords}
            onEndReachedThreshold={0.35}
            ListFooterComponent={
              visibleCount < filteredWords.length ? (
                <Pressable
                  onPress={loadMoreWords}
                  style={styles.loadMoreButton}
                >
                  <Text
                    style={[styles.loadMoreText, { color: colors.primary }]}
                  >
                    Carregar mais ({visibleCount}/{filteredWords.length})
                  </Text>
                </Pressable>
              ) : null
            }
            renderItem={renderWord}
            renderSectionHeader={({ section }) => (
              <View
                style={[
                  styles.letterHeader,
                  { backgroundColor: colors.background },
                ]}
              >
                <Text
                  style={[styles.letterHeaderText, { color: colors.primary }]}
                >
                  {section.title}
                </Text>
              </View>
            )}
            showsVerticalScrollIndicator={false}
            style={styles.wordListFrame}
            windowSize={8}
          />
        </View>
      )}

      <Modal
        animationType="fade"
        transparent
        visible={Boolean(selectedWord)}
        onRequestClose={() => setSelectedWord(null)}
      >
        <Pressable onPress={() => setSelectedWord(null)} style={styles.modalOverlay}>
          <Pressable
            onPress={(event) => event.stopPropagation?.()}
            style={[
              styles.modalCard,
              sharedShadow,
              { backgroundColor: colors.card },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleBlock}>
                <Text style={[styles.modalWord, { color: colors.text }]}>
                  {selectedWord?.forro}
                </Text>
                <Text
                  style={[styles.modalPortuguese, { color: colors.primary }]}
                >
                  {selectedTranslations.join(", ") || selectedWord?.portuguese}
                </Text>
              </View>
              <Pressable
                onPress={() => setSelectedWord(null)}
                style={styles.modalCloseButton}
              >
                <Ionicons color={colors.muted} name="close" size={22} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalBody}
            >
              {renderModalSection(
                "Definição",
                selectedWord?.definition ? (
                  <Text style={[styles.modalText, { color: colors.text }]}>
                    {selectedWord.definition}
                  </Text>
                ) : null,
              )}

              {renderModalSection(
                "Outros sentidos",
                otherSenses.length ? (
                  <View style={styles.senseList}>
                    {otherSenses.map((sense, index) => (
                      <View
                        key={`${sense.category}-${index}`}
                        style={styles.senseItem}
                      >
                        <Text
                          style={[
                            styles.senseTranslation,
                            { color: colors.text },
                          ]}
                        >
                          {(sense.translations || []).join(", ")}
                        </Text>
                        {sense.definition ? (
                          <Text
                            style={[styles.modalText, { color: colors.muted }]}
                          >
                            {sense.definition}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : null,
              )}

              {renderModalSection(
                "Exemplos",
                selectedExamples.length ? (
                  <View style={styles.exampleList}>
                    {selectedExamples.map((example, index) => (
                      <View
                        key={`${example.forro}-${index}`}
                        style={[
                          styles.exampleBox,
                          { backgroundColor: colors.primarySoft },
                        ]}
                      >
                        <Text
                          style={[styles.exampleForro, { color: colors.text }]}
                        >
                          {example.forro}
                        </Text>
                        <Text
                          style={[
                            styles.examplePortuguese,
                            { color: colors.muted },
                          ]}
                        >
                          {example.portuguese}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null,
              )}

              {renderModalSection(
                "Palavras relacionadas",
                selectedWord?.relatedWords?.length ? (
                  <View style={styles.relatedRow}>
                    {selectedWord.relatedWords.map((word) => (
                      <View
                        key={word}
                        style={[
                          styles.relatedChip,
                          { backgroundColor: colors.primarySoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.relatedText,
                            { color: colors.primary },
                          ]}
                        >
                          {word}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null,
              )}

              {renderModalSection(
                "Detalhes",
                selectedWord?.scientificName ? (
                  <Text style={[styles.modalText, { color: colors.text }]}>
                    Nome científico: {selectedWord.scientificName}
                  </Text>
                ) : null,
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  loadingState: {
    alignItems: "center",
    flex: 1,
    gap: 14,
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: "700",
  },
  content: {
    flex: 1,
    padding: 16,
  },
  searchBox: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: {
    color: falaColors.text,
    flex: 1,
    fontSize: 15,
    paddingVertical: 4,
  },
  categoryRow: {
    gap: 9,
    paddingVertical: 16,
  },
  categoryScroller: {
    flexGrow: 0,
    maxHeight: 70,
  },
  filterBar: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  letterToggle: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
  },
  letterToggleText: {
    fontSize: 13,
    fontWeight: "900",
  },
  clearLetterButton: {
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  clearLetterText: {
    fontSize: 13,
    fontWeight: "800",
  },
  letterScroller: {
    flexGrow: 0,
    marginBottom: 10,
    maxHeight: 44,
  },
  letterRow: {
    gap: 7,
  },
  letterChip: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 34,
    justifyContent: "center",
    width: 38,
  },
  letterChipText: {
    fontSize: 13,
    fontWeight: "900",
  },
  categoryChip: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 7,
    height: 38,
    maxWidth: 172,
    paddingHorizontal: 14,
    flexShrink: 0,
  },
  activeCategory: {
    backgroundColor: falaColors.primary,
    borderColor: falaColors.primary,
  },
  categoryLabel: {
    color: falaColors.text,
    fontSize: 13,
    fontWeight: "800",
    flexShrink: 1,
  },
  activeCategoryLabel: {
    color: falaColors.white,
  },
  wordListFrame: {
    flex: 1,
  },
  wordList: {
    paddingBottom: 112,
  },
  loadMoreButton: {
    alignItems: "center",
    paddingVertical: 16,
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: "800",
  },
  letterHeader: {
    paddingBottom: 7,
    paddingTop: 8,
  },
  letterHeaderText: {
    fontSize: 16,
    fontWeight: "900",
  },
  wordCard: {
    alignItems: "center",
    backgroundColor: falaColors.card,
    borderColor: falaColors.border,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
    padding: 15,
  },
  wordText: {
    flex: 1,
  },
  forro: {
    color: falaColors.text,
    fontSize: 17,
    fontWeight: "900",
  },
  portuguese: {
    color: falaColors.muted,
    fontSize: 14,
    marginTop: 2,
  },
  definition: {
    color: falaColors.text,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  pronunciation: {
    color: falaColors.primary,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 5,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  modalOverlay: {
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    flex: 1,
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    borderRadius: 24,
    maxHeight: "82%",
    overflow: "hidden",
    width: "100%",
  },
  modalHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    justifyContent: "space-between",
    padding: 20,
    paddingBottom: 14,
  },
  modalTitleBlock: {
    flex: 1,
    alignItems: "center",
  },
  modalWord: {
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 31,
  },
  modalPortuguese: {
    fontSize: 15,
    fontWeight: "900",
    lineHeight: 21,
    marginTop: 6,
  },
  modalCloseButton: {
    alignItems: "center",
    borderRadius: 18,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  modalBody: {
    alignItems: "center",
    gap: 12,
    padding: 20,
    paddingTop: 0,
  },
  modalSection: {
    borderTopWidth: 1,
    paddingTop: 13,
    width: "100%",
  },
  modalSectionTitle: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0,
    marginBottom: 7,
    textTransform: "uppercase",
  },
  modalText: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  senseList: {
    gap: 10,
  },
  senseItem: {
    alignItems: "center",
    gap: 3,
  },
  senseTranslation: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 20,
  },
  exampleList: {
    gap: 9,
  },
  exampleBox: {
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
  },
  exampleForro: {
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 20,
  },
  examplePortuguese: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 3,
  },
  relatedRow: {
    justifyContent: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  relatedChip: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  relatedText: {
    fontSize: 12,
    fontWeight: "900",
  },
});
