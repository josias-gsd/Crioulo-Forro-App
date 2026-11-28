import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import ScreenHeader from "../components/ScreenHeader";
import { translateFromDictionaryDetailed } from "../data/dictionaryContent";
import { translateHybrid } from "../services/translationService";
import { falaColors, sharedShadow } from "../styles/falaForroTheme";
import { useLocalization } from "../styles/localizationContext";
import { useAppTheme } from "../styles/themeContext";

export default function TranslatorScreen({ onBack }) {
  const { colors } = useAppTheme();
  const { t } = useLocalization();
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [translationAlternatives, setTranslationAlternatives] = useState([]);
  const [isPortuguese, setIsPortuguese] = useState(true);
  const [copied, setCopied] = useState(false);
  const [sourceCopied, setSourceCopied] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [engineLabel, setEngineLabel] = useState("openrouter");
  const [ragExplained, setRagExplained] = useState({
    explicacao: "",
    fontes: [],
  });
  const mountedRef = useRef(true);
  const translationRequestRef = useRef(0);
  const copyTimerRef = useRef(null);
  const sourceCopyTimerRef = useRef(null);

  useEffect(() => () => {
    mountedRef.current = false;
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    if (sourceCopyTimerRef.current) clearTimeout(sourceCopyTimerRef.current);
  }, []);

  const runTranslation = async (text, requestId) => {
    if (isPortuguese) {
      const hybrid = await translateHybrid(text);
      if (!mountedRef.current || requestId !== translationRequestRef.current) return;

      setTranslatedText(
        hybrid.traducao_principal || t("translator.comingSoon"),
      );
      setTranslationAlternatives(hybrid.alternativas || []);
      setEngineLabel(hybrid.motor || "openrouter");
      setRagExplained({
        explicacao: hybrid.explicacao || "",
        fontes: hybrid.fontes || [],
      });
      return;
    }

    const dictionaryMatch = translateFromDictionaryDetailed(text, false);
    if (!mountedRef.current || requestId !== translationRequestRef.current) return;
    if (
      dictionaryMatch.palavra_corrigida &&
      dictionaryMatch.palavra_corrigida.toLowerCase() !==
        sourceText.trim().toLowerCase()
    ) {
      setSourceText(dictionaryMatch.palavra_corrigida);
    }
    setTranslatedText(
      dictionaryMatch.traducao_principal || t("translator.comingSoon"),
    );
    setTranslationAlternatives(dictionaryMatch.alternativas || []);
    setEngineLabel("dicionario");
    setRagExplained({ explicacao: "", fontes: [] });
  };

  const handleTranslate = () => {
    Keyboard.dismiss();

    const text = sourceText.trim();

    if (!text) {
      setTranslatedText("");
      setTranslationAlternatives([]);
      setEngineLabel("openrouter");
      setRagExplained({ explicacao: "", fontes: [] });
      return;
    }

    setIsTranslating(true);
    const requestId = translationRequestRef.current + 1;
    translationRequestRef.current = requestId;

    Promise.resolve(runTranslation(text, requestId))
      .catch((error) => {
        if (!mountedRef.current || requestId !== translationRequestRef.current) return;
        console.log("Translation error:", error?.message || error);
        setTranslatedText(
          error?.message
            ? `Erro: ${error.message}`
            : t("translator.comingSoon"),
        );
        setTranslationAlternatives([]);
        setRagExplained({ explicacao: "", fontes: [] });
      })
      .finally(() => {
        if (mountedRef.current && requestId === translationRequestRef.current) {
          setIsTranslating(false);
        }
      });
  };

  const handleSwap = () => {
    setIsPortuguese((current) => !current);
    setSourceText(translatedText);
    setTranslatedText(sourceText);
    setTranslationAlternatives([]);
    setEngineLabel("openrouter");
    setRagExplained({ explicacao: "", fontes: [] });
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    await Clipboard.setStringAsync(translatedText);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1600);
  };

  const handleCopySource = async () => {
    if (!sourceText) return;
    await Clipboard.setStringAsync(sourceText);
    setSourceCopied(true);
    if (sourceCopyTimerRef.current) clearTimeout(sourceCopyTimerRef.current);
    sourceCopyTimerRef.current = setTimeout(() => setSourceCopied(false), 1600);
  };

  const handleClearSource = () => {
    setSourceText("");
    setTranslatedText("");
    setTranslationAlternatives([]);
    setCopied(false);
    setSourceCopied(false);
    setEngineLabel("openrouter");
    setRagExplained({ explicacao: "", fontes: [] });
  };

  const engineInfoText =
    engineLabel === "openrouter"
      ? "OpenRouter · Gemma 4 31B (gratuito)"
      : engineLabel === "dicionario"
        ? "Consulta directa ao dicionário Forro"
        : "Tradutor Forro";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t("translator.title")} onBack={onBack} />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.languageRow}>
          <View
            style={[
              styles.languagePill,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.languageText, { color: colors.text }]}>
              {isPortuguese
                ? t("translator.portuguese")
                : t("translator.forro")}
            </Text>
          </View>
          <Pressable onPress={handleSwap} style={styles.swapButton} testID="translator-swap">
            <Ionicons
              color={falaColors.white}
              name="swap-horizontal"
              size={24}
            />
          </Pressable>
          <View
            style={[
              styles.languagePill,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.languageText, { color: colors.text }]}>
              {isPortuguese
                ? t("translator.forro")
                : t("translator.portuguese")}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.textBox,
            sharedShadow,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.boxHeader}>
            <Text style={[styles.boxLabel, { color: colors.muted }]}>
              {isPortuguese
                ? t("translator.portuguese")
                : t("translator.forro")}
            </Text>
            <View style={styles.actions}>
              {sourceText ? (
                <Pressable
                  onPress={handleClearSource}
                  style={styles.iconAction}
                  testID="translator-clear-source"
                >
                  <Ionicons
                    color={colors.muted}
                    name="close-circle-outline"
                    size={19}
                  />
                </Pressable>
              ) : null}
              <Pressable style={styles.iconAction} testID="translator-play-source">
                <Ionicons
                  color={colors.primary}
                  name="volume-high-outline"
                  size={18}
                />
              </Pressable>
              <Pressable onPress={handleCopySource} style={styles.iconAction} testID="translator-copy-source">
                <Ionicons
                  color={colors.primary}
                  name={sourceCopied ? "checkmark-outline" : "copy-outline"}
                  size={18}
                />
              </Pressable>
            </View>
          </View>
          <TextInput
            multiline
            onChangeText={setSourceText}
            placeholder={t("translator.inputPlaceholder")}
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.text }]}
            textAlignVertical="top"
            testID="translator-source-input"
            value={sourceText}
          />
        </View>

        <Pressable
          disabled={isTranslating}
          onPress={handleTranslate}
          style={[
            styles.translateButton,
            isTranslating && styles.translateButtonDisabled,
          ]}
          testID="translator-submit"
        >
          {isTranslating ? (
            <View style={styles.translateLoadingRow}>
              <ActivityIndicator color={falaColors.white} size="small" />
              <Text style={styles.translateText}>
                {t("translator.processing")}
              </Text>
            </View>
          ) : (
            <Text style={styles.translateText}>
              {t("translator.translate")}
            </Text>
          )}
        </Pressable>

        <View
          style={[
            styles.textBox,
            sharedShadow,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={styles.boxHeader}>
            <Text style={[styles.boxLabel, { color: colors.muted }]}>
              {isPortuguese
                ? t("translator.forro")
                : t("translator.portuguese")}
            </Text>
            <View style={styles.actions}>
              {isTranslating ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : null}
              <Pressable style={styles.iconAction} testID="translator-play-result">
                <Ionicons
                  color={colors.primary}
                  name="volume-high-outline"
                  size={18}
                />
              </Pressable>
              <Pressable onPress={handleCopy} style={styles.iconAction} testID="translator-copy-result">
                <Ionicons
                  color={colors.primary}
                  name={copied ? "checkmark-outline" : "copy-outline"}
                  size={18}
                />
              </Pressable>
            </View>
          </View>
          <Text
            style={[
              styles.output,
              { color: colors.text },
              !translatedText && { color: colors.muted },
            ]}
          >
            {isTranslating
              ? t("translator.processing")
              : translatedText || t("translator.outputPlaceholder")}
          </Text>
        </View>

        {engineLabel === "openrouter" &&
        (ragExplained.explicacao || ragExplained.fontes.length) ? (
          <View
            style={[
              styles.ragMeta,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {ragExplained.explicacao ? (
              <Text style={[styles.ragExplained, { color: colors.muted }]}>
                {ragExplained.explicacao}
              </Text>
            ) : null}
            {ragExplained.fontes.length ? (
              <Text style={[styles.ragSources, { color: colors.muted }]}>
                Fontes: {ragExplained.fontes.join(" · ")}
              </Text>
            ) : null}
          </View>
        ) : null}

        {translationAlternatives.length ? (
          <View style={styles.alternativesBlock}>
            <Text style={[styles.alternativesTitle, { color: colors.text }]}>
              {t("translator.alternatives")}
            </Text>
            {translationAlternatives.map((alternative) => (
              <Pressable
                key={`${alternative.texto}-${alternative.fonte || alternative.tipo}`}
                onPress={() => setTranslatedText(alternative.texto)}
                testID="translator-alternative"
                style={[
                  styles.alternativeCard,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.alternativeTop}>
                  <Text
                    style={[styles.alternativeType, { color: colors.primary }]}
                  >
                    {alternative.tipo}
                  </Text>
                  {alternative.fonte ? (
                    <Text
                      style={[
                        styles.alternativeSource,
                        { color: colors.muted },
                      ]}
                    >
                      {alternative.fonte}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.alternativeText, { color: colors.text }]}>
                  {alternative.texto}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: falaColors.background,
    flex: 1,
  },
  content: {
    gap: 16,
    padding: 20,
    paddingBottom: 112,
  },
  modelInfo: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  modelInfoText: {
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  ragMeta: {
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  ragExplained: {
    fontSize: 13,
    lineHeight: 19,
  },
  ragSources: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 16,
  },
  languageRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  languagePill: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  languageText: {
    fontSize: 15,
    fontWeight: "800",
  },
  swapButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 18,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  textBox: {
    borderRadius: 18,
    borderWidth: 1,
    minHeight: 180,
    padding: 16,
  },
  boxHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  boxLabel: {
    fontSize: 13,
    fontWeight: "800",
  },
  actions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  iconAction: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 22,
    minWidth: 22,
  },
  input: {
    fontSize: 18,
    lineHeight: 25,
    minHeight: 116,
  },
  translateButton: {
    alignItems: "center",
    backgroundColor: falaColors.primary,
    borderRadius: 16,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 18,
  },
  translateButtonDisabled: {
    opacity: 0.8,
  },
  translateLoadingRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  translateText: {
    color: falaColors.white,
    fontSize: 16,
    fontWeight: "900",
  },
  output: {
    color: falaColors.text,
    fontSize: 18,
    lineHeight: 25,
    minHeight: 116,
  },
  alternativesBlock: {
    gap: 10,
  },
  alternativesTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  alternativeCard: {
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
    padding: 14,
  },
  alternativeTop: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  alternativeType: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  alternativeSource: {
    flex: 1,
    fontSize: 11,
    marginLeft: 8,
    textAlign: "right",
  },
  alternativeText: {
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 22,
  },
});
