const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");

const srcRoot = `${path.resolve(__dirname, "..", "src")}${path.sep}`;
const defaultJsLoader = require.extensions[".js"];

require.extensions[".js"] = (module, filename) => {
  if (!path.resolve(filename).startsWith(srcRoot)) {
    return defaultJsLoader(module, filename);
  }

  const source = fs.readFileSync(filename, "utf8");
  const transformed = babel.transformSync(source, {
    babelrc: false,
    configFile: false,
    filename,
    plugins: [require.resolve("@babel/plugin-transform-modules-commonjs")],
  }).code;

  return module._compile(transformed, filename);
};

const { translatePortugueseWithRules } = require("../src/legacy/translationEngine.js");

const subjects = ["eu", "ele", "ela", "nós", "vocês"];
const verbs = [
  "falo",
  "como",
  "quero",
  "vejo",
  "vou",
  "estou",
  "sou",
  "tenho",
  "trabalho",
  "saio",
];
const objects = ["", " bem", " muito", " em casa", " contigo", " te ver", " ver você"];
const adjectivePhrases = [
  ["ele é bonito", "ê sa bonitu"],
  ["ela é bonita", "ê sa glavi"],
  ["ele é bom", "ê sa bon"],
  ["eu estou bem", "N sa bê"],
];

const pick = (items) => items[Math.floor(Math.random() * items.length)];

const buildRandomPhrase = () => {
  const subject = pick(subjects);
  const verb = pick(verbs);
  const object = pick(objects);

  if (Math.random() < 0.25) {
    return pick(adjectivePhrases)[0];
  }

  return `${subject} ${verb}${object}`.replace(/\s+/g, " ").trim();
};

const normalizeComparison = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[''`´\u2019]/g, "'")
    .replace(/[.?!…]+$/g, "");

const count = Number(process.argv[2] || 20);
const seed = Number(process.argv[3] || Date.now());

let random = seed;
const nextRandom = () => {
  random = (random * 1664525 + 1013904223) % 4294967296;
  return random / 4294967296;
};

Math.random = nextRandom;

const results = Array.from({ length: count }, () => {
  const input = buildRandomPhrase();
  const received = translatePortugueseWithRules(input);
  const expectedEntry = adjectivePhrases.find(([phrase]) => phrase === input);

  return {
    input,
    received,
    expected: expectedEntry?.[1] || null,
    passed: expectedEntry
      ? normalizeComparison(received) === normalizeComparison(expectedEntry[1])
      : Boolean(received && received !== input),
  };
});

const failures = results.filter((result) => !result.passed);
const reviewed = results.filter((result) => result.expected);

console.log(`Random phrase smoke test (${count} frases, seed ${seed})`);
console.log(`- Traduzidas: ${results.filter((result) => result.received).length}/${count}`);
console.log(`- Falhas: ${failures.length}`);
console.log(`- Casos com expectativa fixa: ${reviewed.length}`);

if (failures.length) {
  console.error("\nFrases com problema:");
  failures.slice(0, 12).forEach(({ input, expected, received }) => {
    console.error(`- ${input}`);
    if (expected) console.error(`  expected: ${expected}`);
    console.error(`  received: ${received || "(vazio)"}`);
  });
  process.exit(1);
}

console.log("\nAmostra:");
results.slice(0, 8).forEach(({ input, received }) => {
  console.log(`- ${input} -> ${received}`);
});
