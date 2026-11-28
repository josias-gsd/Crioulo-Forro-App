/** Embaralha array (Fisher-Yates) com seed opcional por sessão */
export const createSeededRandom = (seed) => {
  let value = Math.abs(Number(seed) || 1) % 2147483647;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
};

export const shuffleArray = (items, random = Math.random) => {
  const list = [...items];
  for (let index = list.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [list[index], list[swapIndex]] = [list[swapIndex], list[index]];
  }
  return list;
};

export const pickRandomItems = (items, count, filterFn = () => true) => {
  const pool = items.filter(filterFn);
  return shuffleArray(pool).slice(0, count);
};

export const cleanGameText = (value) =>
  String(value || "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\([^)]*$/g, "")
    .trim();

export const getPlayableVocabularyWords = (words) => {
  const unique = new Map();

  words.forEach((word) => {
    const forro = cleanGameText(word.forro);
    const portuguese = cleanGameText(word.portuguese);
    if (!forro || !portuguese) return;

    const key = `${forro.toLowerCase()}::${portuguese.toLowerCase()}`;
    if (!unique.has(key)) {
      unique.set(key, { ...word, forro, portuguese });
    }
  });

  return Array.from(unique.values());
};

export const buildQuizOptions = (correctValue, pool, mapper, random = Math.random) => {
  const distractors = shuffleArray(
    pool.filter((item) => mapper(item) !== correctValue),
    random,
  )
    .map(mapper)
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index);

  const options = shuffleArray(
    [correctValue, ...distractors.slice(0, 3)].filter(Boolean),
    random,
  ).slice(0, 4);

  return {
    options,
    correctIndex: Math.max(0, options.indexOf(correctValue)),
  };
};
