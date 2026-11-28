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

const normalizeComparison = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[''`´\u2019]/g, "'")
    .replace(/[.?!…]+$/g, "");

const cases = [
  ["eu falo", "N ga fla"],
  ["eu falei", "N fla"],
  ["eu nao sei", "N na sêbê fa"],
  ["eu estou a comer", "N ska kume"],
  ["eu estava a comer", "N tava ka kume"],
  ["eu ja comi", "N kume za"],
  ["eu vou comer", "N ga kume"],
  ["eu vou para casa", "N ba pa ke"],
  ["o meu cao", "kasô mu"],
  ["os homens comem", "nen home ka kume"],
  ["ele e bom", "ê sa bon"],
  ["ele é bom", "ê sa bon"],
  ["eu te amo", "N ga gôgô ku bô"],
  ["onde fica casa", "an sa ke"],
  ["quem fala", "kê ngê ka fla"],
  ["como voce esta", "kuma bo sa"],
  ["o que voce come", "kê bo ka kume"],
  ["eu falo e como", "N ga fla i kume"],
  ["onde esta a casa", "an sa ke"],
  ["ele tem dinheiro", "ê tê djêlu"],
  ["eu estou bem", "N sa bê"],
  ["nos somos amigos", "non sa dêya"],
  ["quando voce vem", "kantu bo ka bi"],
  ["eu trabalho muito", "N ga tlaba montxi"],
  ["obrigada", "ôbligadu"],
  ["os meninos correm", "nen mina ka kôlê"],
  ["ele vai embora", "ê ka xê"],
  ["eu nao tenho filhos", "N na tê mina fa"],
  ["nao tenho culpa", "N na tê klupa fô"],
  ["diz-se", "A ka fla"],
  ["sairam", "A xê"],
  ["era uma vez um rei", "Avia ũa alê"],
  ["se eu tivesse falado...", "Xi n ga tava fla..."],
  ["onde e que esta o anel", "Andji ku neni sa n'ê"],
  ["onde e que voces estao", "Nandji ku nansê sa nê"],
  ["ouvi-os la a falar", "N tênd'inen nala ka fla"],
  ["hoje vou matar-vos todos", "Oze n ga mat'inansê tudaxi"],
  ["os rapazes", "Inen mosu"],
  ["eu ia escorregando", "N kia kloga"],
  ["eu nao disse nada", "N na fla nadaxi fa"],
  ["ele ficou em casa", "ê tava ni ke"],
  ["eu como", "N ga kume"],
  ["eu poderia ir", "N pôdja ga be"],
  ["eu conseguia fazer", "N podji ga fe"],
  ["poderia", "pôdja"],
  ["conseguia", "podji"],
  ["eu podia ver", "N pôdja ga bê"],
  ["ele podia ver", "ê pôdja ka bê"],
  ["eu posso ir", "N ga po be"],
  ["havia gente", "Avia ngê"],
  ["nunca falo", "N nanta ga fla"],
  ["sempre como", "N semple ga kume"],
  ["eu queria ir", "N tava ka mese be"],
  ["ninguem fala", "Ne ua nge ka fla"],
  ["cachorro", "kasô"],
  ["jamais fumo", "nanta idligu"],
  ["bom dia", "bon-dja"],
  ["boa tarde", "bwax-tadji"],
  ["boa noite", "bwa-nôtxi"],
  ["eu quero te ver", "N ga mese bê bô"],
  ["eu quero ver você", "N ga mese bê bo"],
  ["ela é bonita", "ê sa glavi"],
  ["ele é bonito", "ê sa bonitu"],
];

const failures = cases
  .map(([input, expected]) => {
    const received = translatePortugueseWithRules(input);
    return {
      input,
      expected,
      received,
      passed: normalizeComparison(received) === normalizeComparison(expected),
    };
  })
  .filter((result) => !result.passed);

if (failures.length) {
  console.error("Translation rule regressions:");
  failures.forEach(({ input, expected, received }) => {
    console.error(`- ${input}`);
    console.error(`  expected: ${expected}`);
    console.error(`  received: ${received}`);
  });
  process.exit(1);
}

console.log(`Translation rule checks passed (${cases.length} cases).`);
