/**
 * Palavras funcionais (closed-class) PT → forro.
 * Fonte principal: directLexicon em src/legacy/translationEngine.js.
 * Não vem do dicionário JSON nem do Chroma — prioridade no glossário do RAG.
 */

/** @type {Record<string, string>} */
export const FUNCTION_WORDS_PT_TO_FORRO = {
  // --- Artigos ---
  o: "", // TODO: artigo definido frequentemente omitido em forro
  a: "", // TODO
  os: "", // TODO
  as: "", // TODO
  um: "ũa",
  uma: "ũa",
  uns: "ũa", // TODO: plural incerto
  umas: "ũa", // TODO

  // --- Preposições ---
  de: "di",
  do: "di",
  da: "di",
  dos: "di",
  das: "di",
  em: "ni",
  no: "ni",
  na: "ni",
  nos: "ni",
  nas: "ni",
  para: "pa",
  pra: "pa",
  pelo: "pa", // TODO: confirmar (por + o)
  pela: "pa", // TODO
  pelos: "pa", // TODO
  pelas: "pa", // TODO
  por: "pa", // TODO: por vs pa
  com: "ku",
  sem: "se", // TODO: confirmar
  sobre: "riba", // TODO
  entre: "ntlê", // TODO
  ate: "antê",
  desde: "jina",
  sob: "", // TODO
  apos: "", // TODO

  // --- Pronomes pessoais ---
  eu: "N",
  tu: "bo",
  voce: "bo",
  ele: "ê",
  ela: "ê",
  nos: "non",
  voces: "bôbô",
  eles: "a",
  elas: "a",
  me: "mu",
  te: "bô",
  lhe: "e", // TODO
  lhes: "inen", // TODO

  // --- Possessivos ---
  meu: "mu",
  minha: "mu",
  meus: "mu",
  minhas: "mu",
  teu: "bo",
  tua: "bo",
  teus: "bo",
  tuas: "bo",
  seu: "sê",
  sua: "sê",
  seus: "sê",
  suas: "sê",
  nosso: "non", // TODO
  nossa: "non", // TODO
  nossos: "non", // TODO
  nossas: "non", // TODO
  vosso: "nancê", // TODO
  vossa: "nancê", // TODO
  vossos: "nancê", // TODO
  vossas: "nancê", // TODO

  // --- Demonstrativos ---
  este: "se",
  esta: "se",
  estes: "se",
  estas: "se",
  esse: "se",
  essa: "se",
  esses: "se",
  essas: "se",
  aquele: "ixi",
  aquela: "ixi", // TODO: vs "la"
  aqueles: "ixi",
  aquelas: "ixi",
  isto: "kwa se", // TODO
  isso: "kwa se", // TODO
  aquilo: "kwa la", // TODO
  desse: "di se",
  dessa: "di se",
  disto: "di se", // TODO
  disso: "di se", // TODO
  daquele: "di ixi", // TODO
  daquela: "di ixi", // TODO
  neste: "ni se", // TODO
  nesta: "ni se", // TODO
  nesse: "ni se", // TODO
  nessa: "ni se", // TODO

  // --- Conjunções / relativos ---
  e: "i",
  ou: "ô", // TODO
  mas: "maji",
  que: "ku",
  porque: "punda",
  pois: "punda", // TODO
  quando: "ola",
  // "se" condicional: xi (dadostfl). Reflexivo omite-se — prioridade condicional no glossário.
  se: "xi",
  como: "kuma",
  nem: "nê",
  embora: "xê", // TODO

  // --- Negação / polaridade (na … fa em forro) ---
  nao: "na",
  nunca: "nantan",
  nada: "nadaxi",
  ninguem: "ngê fa", // TODO
  nenhum: "", // TODO
  nenhuma: "", // TODO
  sim: "yôxi",
  tambem: "ten",

  // --- Interrogativos ---
  quem: "ngê", // TODO
  onde: "an",
  aonde: "an",
  qual: "kali", // TODO
  quais: "kali", // TODO
  quanto: "kantu",
  quanta: "kantu",
  quantos: "kantu",
  quantas: "kantu",

  // --- Advérbios funcionais ---
  ja: "za", // TODO
  ainda: "inda", // TODO
  sempre: "semple",
  mais: "maxi",
  menos: "menu",
  muito: "montxi",
  bem: "bê",
  mal: "mali",
  aqui: "ayen",
  ali: "ala", // TODO
  la: "nala",
  agora: "agola",
  entao: "so",
  so: "so",
};

/**
 * @param {string} normalizedKey chave já normalizada (sem acentos)
 * @returns {{ forro: string, fonte: string, omit: boolean } | null}
 */
export const lookupFunctionWord = (normalizedKey) => {
  const key = String(normalizedKey || "").trim();
  if (!key) return null;
  if (!Object.prototype.hasOwnProperty.call(FUNCTION_WORDS_PT_TO_FORRO, key)) {
    return null;
  }
  const forro = FUNCTION_WORDS_PT_TO_FORRO[key];
  if (forro === "") {
    return { forro: "", fonte: "functionWords", omit: true };
  }
  return { forro, fonte: "functionWords", omit: false };
};

export const isFunctionWordKey = (normalizedKey) =>
  Object.prototype.hasOwnProperty.call(
    FUNCTION_WORDS_PT_TO_FORRO,
    String(normalizedKey || "").trim(),
  );
