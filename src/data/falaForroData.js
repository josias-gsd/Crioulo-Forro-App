import {
  dictionaryTranslations,
} from "./dictionaryContent";
import { tarefaAlphabetItems, tarefaLessons } from "./tarefaContent";

export const featureItems = [
  { id: "lessons", icon: "book-outline", label: "Lições", color: "#0B6E4F" },
  { id: "alphabet", icon: "text-outline", label: "Alfabeto", color: "#2563EB" },
  {
    id: "translator",
    icon: "language-outline",
    label: "Tradutor",
    color: "#7C3AED",
  },
  {
    id: "games",
    icon: "game-controller-outline",
    label: "Jogos",
    color: "#EA580C",
  },
  {
    id: "vocabulary",
    icon: "library-outline",
    label: "Dicionário",
    color: "#DB2777",
  },
  {
    id: "share",
    icon: "share-social-outline",
    label: "Partilhar",
    color: "#0891B2",
  },
];

export const lessonItems = tarefaLessons;

export const alphabetItems = tarefaAlphabetItems;

// Vocabulário carregado sob demanda via vocabularyService.js

export const translations = {
  ...dictionaryTranslations.portugueseToForro,
};

export const gameItems = [
  {
    id: "quiz",
    title: "Quiz rápido",
    description: "Testa o teu conhecimento",
    icon: "flash-outline",
    color: "#D97706",
    highScore: 850,
    plays: 24,
  },
  {
    id: "memory",
    title: "Jogo de memória",
    description: "Combina palavras e traduções",
    icon: "extension-puzzle-outline",
    color: "#C026D3",
    highScore: 1200,
    plays: 18,
  },
  {
    id: "speed",
    title: "Contra o tempo",
    description: "Traduz antes do tempo acabar",
    icon: "time-outline",
    color: "#0891B2",
    highScore: 650,
    plays: 32,
  },
  {
    id: "target",
    title: "Acerta a palavra",
    description: "Escolhe a tradução correta",
    icon: "locate-outline",
    color: "#16A34A",
    highScore: 920,
    plays: 15,
  },
];

export const achievementItems = [
  { id: 1, title: "Primeira vitória", icon: "trophy-outline", unlocked: true },
  { id: 2, title: "10 jogos", icon: "star-outline", unlocked: true },
  { id: 3, title: "Mestre do quiz", icon: "flash-outline", unlocked: false },
];
