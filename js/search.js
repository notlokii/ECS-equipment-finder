/*
  search.js - the search the website uses.

  Used by js/app.js (the website) and tests/run_tests.js (the search tests).
  It has no dependencies: plain JavaScript, no library. It reads the
  "what is this equipment for" map in js/capabilities.js (decision 59).

  Public interface (the same as js/search_baseline.js, so the test page can run both):
    const search = createSearch(listings);   // build the index once
    search("electron microscope")            // -> listings, best match first

  WHY NOT JUST FUSE.JS?
  The baseline (Fuse.js with default settings) compares letters, not words.
  The tests in tests/test_queries.md showed what that costs:
    - "TEM" matched "sysTEM" and "TEMperature" (609 results, none of them a TEM),
    - "SEM" matched "asSEMbly", "wind" matched "WINDow",
    - "asdfgh" returned 33 random results instead of "no results",
    - "XRD" found nothing, because the data only says "X-ray Diffraction".
  So this file works with WHOLE WORDS, and adds the knowledge the data needs:
  spelling fixes, a few synonyms, and the fact that names were cut off at
  30 characters. Every rule below exists because of a specific test or a
  specific problem in the data, which is named next to it.

  HOW A SEARCH WORKS
    1. Both the listings and the query are turned into lists of simple words
       (normalize): lower case, "3-D" -> "3d", "printing"/"printer" -> "print".
    2. Each query word is compared with each listing word (compareWords):
       exact, prefix, cut-off, substring or small typo - each worth a
       different amount (MATCH_QUALITY), times how important the field is
       (FIELD_WEIGHTS).
    3. PURPOSE (decision 59): if the query describes a need ("separate blood
       samples"), the equipment for that need (centrifuges) also counts as
       matching those words, at a lower score than a match in the name.
    4. Results are ranked: listings matching MORE of the query's words first,
       then by score, then A-Z so equal results always come out the same way.
*/

import { CAPABILITIES } from "./capabilities.js";

// ===================== SETTINGS =====================

// Which fields are searched, and how much a match in each one counts.
// The same 4 fields as the baseline, so the before/after comparison is fair.
// The name is what the visitor is usually describing; a person's name is
// almost as specific; the manufacturer less so; model numbers rarely matter.
const FIELD_WEIGHTS = { name: 3, contact: 2.5, manufacturer: 2, model: 1 };

// How good each kind of word match is (1 = perfect).
const MATCH_QUALITY = {
  exact: 1,        // "microscope" = "microscope"
  prefix: 0.8,     // "centrif" -> "centrifuge" (visitor still typing)
  truncated: 0.8,  // "diffraction" -> "Dif" at the end of a cut-off name
  substring: 0.6,  // "microscope" inside "stereomicroscope"
  fuzzy: 0.6,      // "osciloscope" -> "oscilloscope" (a typo)
  // Matched by PURPOSE, not by any word in the listing ("blood" -> a
  // centrifuge). Half an exact name match: a listing that actually says the
  // visitor's word still comes first ("blood" -> "Blood Analyzer", then the
  // centrifuges).
  purpose: 0.5,
};

// Within one need, equipment found by an earlier "finds" phrase in
// capabilities.js ranks slightly higher (wind tunnels before PIV cameras for
// "drone propeller"). Each later phrase costs this much quality, never more
// than PURPOSE_ORDER_LIMIT phrases' worth, so the order only breaks ties.
const PURPOSE_ORDER_STEP = 0.005;
const PURPOSE_ORDER_LIMIT = 40;
// A cut-off last word ("…Microsc") must be at least this share of a "finds"
// word to count as it (see nameWordFits).
const MIN_FRAGMENT_SHARE = 0.7;

// Query words shorter than this only match WHOLE words exactly.
// Short words are where letter-level matching goes wrong: "sem" is inside
// "assembly", "tem" inside "system", "wind" at the start of "window".
// Short searches are usually abbreviations (SEM, TEM, XRD, FEI) or names,
// which the visitor means exactly.
const MIN_FLEXIBLE_LENGTH = 5;

// Typo tolerance (fuzzy matching), counted in "edits": one letter added,
// removed or changed. Words under 6 letters get none, because one edit turns
// a short word into a different real word ("print" -> "point").
const MIN_FUZZY_LENGTH = 6;
const maxEditsFor = (word) => (word.length >= 9 ? 2 : 1);

// The source spreadsheets cut equipment names off at 30 characters
// ("MiniFlex 6g Benchtop x-ray Dif"). Names this long may be incomplete.
// Exported so app.js marks the same names with "…" on the cards (decision 53):
// one number in one place, so the search and the cards can't disagree.
export const CUT_NAME_LENGTH = 30;

// The LAST word of a query is usually the kind of thing wanted ("3D PRINTER",
// "wind TUNNEL"), and the earlier words describe it. So it counts a bit more.
const HEAD_WORD_WEIGHT = 1.5;
// ...except in "X of Y" and "X for Y", where X is the thing wanted: "heat MAP
// of a circuit board", "MICROSCOPE for cells" (decision 59).
const HEAD_BREAKS = new Set(["of", "for"]);

// Words that carry no meaning in a search ("microscope FOR cells").
// Without this, "for" would count as a matched word on unrelated listings.
// The second line was added with the purpose search (decision 59): visitors
// who describe a need type whole sentences ("test how strong a material is"),
// and the LAST meaningful word should get HEAD_WORD_WEIGHT, not "is".
const STOP_WORDS = new Set([
  "a", "an", "and", "for", "in", "of", "on", "the", "with",
  "to", "is", "are", "be", "how", "what", "which", "who", "my", "our", "your", "i", "we",
  "you", "it", "its", "this", "that", "can", "could", "would", "should", "do", "does",
  "from", "at", "by", "or", "as", "into", "about", "up", "out", "some", "any", "need",
  "want", "looking", "find", "use", "using", "there", "if", "so", "very", "me", "something",
]);

// Typos that occur in the SOURCE data (from the data audit). Fixed in both
// the listings and the query, so "microscope" finds "Mircoscope", and a
// visitor who types the typo still finds everything.
const SPELLING_FIXES = [
  ["mircoscop", "microscop"],    // 7 listings, e.g. "Mircoscope ION Beam FEI"
  ["osilloscop", "oscilloscop"], // 2 listings, "Osilloscope Mixed Signal" (x8 and x5)
];

// Words visitors type that the data writes differently, or not at all
// (e.g. "XRD"). Each alternative is a phrase: ALL its words must match.
//   key   = what the visitor might type
//   value = other ways the same thing is written in the data
const SYNONYMS = {
  xrd: ["x-ray diffraction", "diffractometer"],     // "XRD" appears nowhere in the data
  sem: ["scanning electron microscope"],
  tem: ["transmission electron microscope"],
  fib: ["focused ion beam"],
  // No listing is called "electron microscope"; the data says "SEM" or "Ion Beam".
  "electron microscope": ["sem", "fib", "ion beam"],
};

// ===================== TURNING TEXT INTO WORDS =====================

/**
 * Turn any text (a listing field or the query) into a list of simple words.
 * The SAME function is used for both sides, so they can be compared fairly.
 *   "3-D Printers"   -> ["3d", "print"]
 *   "X-Ray DiffractoMete" -> ["xray", "diffractomete"]
 */
function normalize(text) {
  let clean = text.toLowerCase();

  // "3-D", "3 D" and "3D" all mean the same thing; the data uses all three.
  clean = clean.replace(/\b(\d)\s*-?\s*d\b/g, "$1d");
  // "X-ray" / "x ray" -> "xray", so it stays one word instead of "x" + "ray".
  clean = clean.replace(/\bx\s*-?\s*ray/g, "xray");

  for (const [wrong, right] of SPELLING_FIXES) {
    clean = clean.replaceAll(wrong, right);
  }

  // Split on anything that isn't a letter or digit, drop empty pieces, and
  // reduce each word to its stem.
  return clean.split(/[^a-z0-9]+/).filter(Boolean).map(stem);
}

/**
 * A very small "stemmer": removes common English endings so different forms
 * of a word become the same word. "3D printing" must find "3D Printer"
 * (test #2); the data never says "printing".
 *   printers -> printer -> print      centrifuges -> centrifuge
 * An ending is only removed if at least 4 letters are left, so short words
 * survive intact ("laser" stays "laser", not "las").
 */
function stem(word) {
  const MIN_STEM = 4;
  // Step 1: plural "s" - but not "glass", "apparatus" or "analysis".
  if (word.endsWith("s") && !/(ss|us|is)$/.test(word) && word.length - 1 >= MIN_STEM) {
    word = word.slice(0, -1);
  }
  // Step 2: "-ing" and "-er".
  for (const ending of ["ing", "er"]) {
    if (word.endsWith(ending) && word.length - ending.length >= MIN_STEM) {
      return word.slice(0, -ending.length);
    }
  }
  return word;
}

// ===================== COMPARING TWO WORDS =====================

/**
 * How well does one query word match one word from a listing? Returns a
 * MATCH_QUALITY value, or 0 for no match.
 *
 * `isFragment` is true for the last word of a name that was cut off at 30
 * characters: it may be only the START of a word (e.g. "Tem" from
 * "Temperature"), so it must never count as an exact whole word.
 */
function compareWords(queryWord, word, isFragment) {
  if (word === queryWord && !isFragment) return MATCH_QUALITY.exact;

  // Short query words: exact whole words only (see MIN_FLEXIBLE_LENGTH).
  if (queryWord.length < MIN_FLEXIBLE_LENGTH) return 0;

  if (word.startsWith(queryWord)) return MATCH_QUALITY.prefix;
  // A cut-off word that is the start of what the visitor typed: "dif" -> "diffraction".
  if (isFragment && word.length >= 3 && queryWord.startsWith(word)) return MATCH_QUALITY.truncated;
  if (word.includes(queryWord)) return MATCH_QUALITY.substring;
  if (queryWord.length >= MIN_FUZZY_LENGTH && isWithinEdits(queryWord, word, maxEditsFor(queryWord))) {
    return MATCH_QUALITY.fuzzy;
  }
  return 0;
}

/**
 * True if `a` can be turned into `b` with at most `maxEdits` single-letter
 * changes (Levenshtein distance). Standard dynamic-programming method: it
 * works through `a` one letter at a time, keeping one row of numbers where
 * position j = the fewest edits that turn the letters of `a` seen so far into
 * the first j letters of `b`. Only two rows are kept, so memory stays small.
 */
function isWithinEdits(a, b, maxEdits) {
  // Quick exit: if the lengths differ by more than maxEdits, it can't match.
  if (Math.abs(a.length - b.length) > maxEdits) return false;

  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + change);
    }
    previous = current;
  }
  return previous[b.length] <= maxEdits;
}

// ===================== SCORING ONE LISTING =====================

/**
 * The best score for one query word anywhere in a listing:
 * the best (field weight x match quality) over every field and word.
 */
function scoreWord(entry, queryWord) {
  let best = 0;
  for (const [field, weight] of Object.entries(FIELD_WEIGHTS)) {
    const words = entry.words[field];
    words.forEach((word, i) => {
      const isFragment = field === "name" && entry.nameCutMidWord && i === words.length - 1;
      best = Math.max(best, weight * compareWords(queryWord, word, isFragment));
    });
  }
  return best;
}

/**
 * Score for a phrase (an array of words, e.g. a synonym "x-ray diffraction").
 * EVERY word must match, otherwise it's 0. The score is the average of the
 * word scores, so a 3-word synonym doesn't outscore a 1-word one just by
 * being longer.
 */
function scorePhrase(entry, phrase) {
  let total = 0;
  for (const word of phrase) {
    const score = scoreWord(entry, word);
    if (score === 0) return 0;
    total += score;
  }
  return total / phrase.length;
}

/** The best score among several alternatives (the word itself and its synonyms). */
const scoreAlternatives = (entry, alternatives) =>
  Math.max(0, ...alternatives.map((phrase) => scorePhrase(entry, phrase)));

/**
 * Score one listing against a parsed query.
 * Returns { matched: how many query words matched, score: how well }.
 */
function scoreListing(entry, query) {
  const termScores = query.terms.map((term) => scoreAlternatives(entry, term.alternatives));

  // Cut-off names: "Micromanipulator for Electron" was probably
  // "...for Electron Microscope" before the 30-character limit. If the
  // name's LAST word matches query word i, query word i+1 may simply have
  // been cut off, so it counts as a (slightly weaker) match.
  if (entry.nameMayBeCut) {
    const lastWord = entry.words.name.at(-1) ?? "";
    for (let i = 0; i < query.terms.length - 1; i++) {
      const matchesLastWord = query.terms[i].alternatives.some(
        (phrase) => phrase.length === 1 && compareWords(phrase[0], lastWord, false) > 0
      );
      if (matchesLastWord) {
        const cutOffScore = FIELD_WEIGHTS.name * MATCH_QUALITY.truncated;
        termScores[i + 1] = Math.max(termScores[i + 1], cutOffScore);
      }
    }
  }

  // Purpose (decision 59): if the query describes a need this listing
  // serves, the words that describe it count as matched, at a lower score.
  for (const { need, terms } of query.needs) {
    const position = entry.needs.get(need);
    if (position === undefined) continue;
    for (const i of terms) termScores[i] = Math.max(termScores[i], purposeScore(position));
  }

  // Whole-query alternatives ("windtunnel", or "ion beam" for "electron
  // microscope") stand for the WHOLE query, so a match satisfies every word.
  const wholeScore = scoreAlternatives(entry, query.wholeAlternatives);

  let matched = 0;
  let score = 0;
  query.terms.forEach((term, i) => {
    const termScore = Math.max(termScores[i], wholeScore);
    if (termScore > 0) matched += 1;
    score += termScore * term.weight;
  });
  return { matched, score };
}

// ===================== PURPOSE SEARCH (decision 59) =====================

/** normalize(), minus stop words: how "asks" phrases are compared with the query. */
const meaningfulWords = (text) => normalize(text).filter((word) => !STOP_WORDS.has(word));

// capabilities.js, with every phrase put through normalize() once, so it is
// compared in exactly the same form as the listings and the query.
const NEEDS = CAPABILITIES.map((capability) => ({
  ...capability,
  // The tile's own query always counts as asking for this need.
  askPhrases: [capability.query, ...capability.asks].map(meaningfulWords).filter((p) => p.length),
  findPhrases: capability.finds.map(normalize),
  excludePhrases: (capability.excludes ?? []).map(normalize),
}));

/**
 * Does a word from a NAME count as a "finds" (or "excludes") word?
 * Stricter than compareWords(): no typo tolerance, because a fuzzy match here
 * would put whole groups of the wrong equipment under a need ("refrigerated"
 * water chillers under "Keep samples frozen"). Typos in the data are listed
 * as their own phrases in capabilities.js instead.
 */
function nameWordFits(findWord, nameWord, isFragment) {
  if (nameWord === findWord) return true;
  if (findWord.length < MIN_FLEXIBLE_LENGTH) return false;   // short words: whole words only
  if (nameWord.startsWith(findWord) || nameWord.includes(findWord)) return true;
  // A name cut off at 30 characters: "…Microscop" still counts as "microscope".
  // Only if the fragment is long enough to be clear (5+ letters and 70% of
  // the word): short ends like "…Micro", "…Spec", "…Bio" or "…Inc" would
  // otherwise put one machine under half the needs.
  return isFragment && nameWord.length >= MIN_FLEXIBLE_LENGTH &&
    nameWord.length >= MIN_FRAGMENT_SHARE * findWord.length && findWord.startsWith(nameWord);
}

/** True if EVERY word of the phrase is somewhere in the listing's name. */
function nameHasPhrase(entry, phrase) {
  const words = entry.words.name;
  return phrase.every((findWord) =>
    // nameMayBeCut (29+ characters), not nameCutMidWord: "SteREO Discovery V8
    // Microscop" is 29 characters but still ends in a cut-off word.
    words.some((word, i) => nameWordFits(findWord, word, entry.nameMayBeCut && i === words.length - 1))
  );
}

/**
 * Which needs a listing belongs to, from its NAME only (manufacturer and
 * model don't say what a machine is for). Returns Map: need index -> the
 * position of the first "finds" phrase that matched (0 = most typical).
 */
function needsOfEntry(entry) {
  const needs = new Map();
  NEEDS.forEach((need, n) => {
    if (need.excludePhrases.some((phrase) => nameHasPhrase(entry, phrase))) return;
    const position = need.findPhrases.findIndex((phrase) => nameHasPhrase(entry, phrase));
    if (position !== -1) needs.set(n, position);
  });
  return needs;
}

/**
 * Does a query word count as an "asks" word? The same leniency as the rest
 * of the search for the VISITOR's typing: exact, still typing ("separat" ->
 * "separate"), or a small typo in a long word ("bacteira" -> "bacteria").
 * Not "somewhere inside", which would make "cell" ask for "cellular" needs.
 */
function askWordFits(queryWord, askWord) {
  if (queryWord === askWord) return true;
  if (queryWord.length < MIN_FLEXIBLE_LENGTH) return false;
  if (askWord.startsWith(queryWord)) return true;
  return queryWord.length >= MIN_FUZZY_LENGTH && isWithinEdits(queryWord, askWord, maxEditsFor(queryWord));
}

/**
 * Which needs does the query describe, and which of its words does each one
 * explain? A phrase counts only if ALL its words are in the query (any order).
 * Returns [{ need: index, terms: Set of query word positions }].
 */
function needsOfQuery(words) {
  const found = [];
  NEEDS.forEach((need, n) => {
    const terms = new Set();
    for (const phrase of need.askPhrases) {
      const positions = phrase.map((askWord) => words.findIndex((word) => askWordFits(word, askWord)));
      if (positions.every((i) => i !== -1)) positions.forEach((i) => terms.add(i));
    }
    if (terms.size > 0) found.push({ need: n, terms });
  });
  return found;
}

/** Purpose score for one need: half an exact name match, minus a little for less typical equipment. */
const purposeScore = (position) =>
  FIELD_WEIGHTS.name * (MATCH_QUALITY.purpose - Math.min(position, PURPOSE_ORDER_LIMIT) * PURPOSE_ORDER_STEP);

/**
 * PUBLIC: the needs a search describes, for the note above the results
 * ("Also showing equipment for: Separate samples"). Same rules as the search.
 */
export function describeNeeds(queryText) {
  return needsOfQuery(parseQuery(queryText).words).map(({ need }) => NEEDS[need]);
}

// ===================== PARSING THE QUERY =====================

// SYNONYMS, with keys and phrases put through normalize() once, so they are
// compared in exactly the same form as everything else.
const SYNONYM_INDEX = new Map(
  Object.entries(SYNONYMS).map(([key, phrases]) => [
    normalize(key).join(" "),
    phrases.map(normalize),
  ])
);

/** Turn the visitor's text into terms (one per word) plus whole-query alternatives. */
function parseQuery(text) {
  const allWords = normalize(text);
  let words = allWords;
  // Drop "for", "the", ... - unless the query is ONLY such words.
  const meaningful = allWords.filter((word) => !STOP_WORDS.has(word));
  if (meaningful.length > 0) words = meaningful;

  // The head word (see HEAD_WORD_WEIGHT): the last meaningful word, or the
  // last one before the first "of"/"for" that follows a meaningful word.
  let headIndex = words.length - 1;
  if (meaningful.length > 0) {
    const breakAt = allWords.findIndex((word, i) =>
      HEAD_BREAKS.has(word) && allWords.slice(0, i).some((w) => !STOP_WORDS.has(w))
    );
    if (breakAt !== -1) {
      headIndex = allWords.slice(0, breakAt).filter((w) => !STOP_WORDS.has(w)).length - 1;
    }
  }

  const terms = words.map((word, i) => ({
    alternatives: [[word], ...(SYNONYM_INDEX.get(word) ?? [])],
    weight: i === headIndex ? HEAD_WORD_WEIGHT : 1,
  }));

  const wholeAlternatives = [];
  if (words.length > 1) {
    // "wind tunnel" -> "windtunnel": the data writes some compounds as one word.
    wholeAlternatives.push([words.join("")]);
    wholeAlternatives.push(...(SYNONYM_INDEX.get(words.join(" ")) ?? []));
  }
  return { words, terms, wholeAlternatives };
}

// ===================== PUBLIC: createNameHighlighter =====================

/**
 * For highlighting on the cards (decision 55): which parts of an equipment
 * NAME match the query? Uses the same normalize() and compareWords() as the
 * search, so a word is highlighted exactly when the search would count it
 * as a match ("printers" highlights "Printer", "osciloscope" highlights
 * "Oscilloscope", "sem" highlights "Scanning Electron Microscope").
 * It only reads the query; it never changes scores or ranking.
 *
 * Returns a function: name -> list of [start, end] character positions in
 * the ORIGINAL name, e.g. "3-D Printer" with "3d printer" -> [[0,3],[4,11]].
 */
export function createNameHighlighter(queryText) {
  const query = parseQuery(queryText);
  // Every word the query could match with: the visitor's own words, every
  // word of their synonyms, and whole-query forms like "windtunnel".
  const queryWords = new Set();
  for (const term of query.terms) {
    for (const phrase of term.alternatives) phrase.forEach((word) => queryWords.add(word));
  }
  for (const phrase of query.wholeAlternatives) phrase.forEach((word) => queryWords.add(word));

  // Pieces of the original name to test one at a time. "3-D" and "X-ray"
  // are kept as one piece because normalize() joins them into one word
  // ("3d", "xray"); everything else is a plain run of letters and digits.
  const PIECE = /\d\s*-?\s*d\b|x\s*-?\s*ray|[a-z0-9]+/gi;

  return function highlight(name) {
    if (queryWords.size === 0) return [];
    const pieces = [...name.matchAll(PIECE)];
    const ranges = [];
    pieces.forEach((piece, i) => {
      // Same rule as the search: the last word of a 30-character name may be
      // only the start of a word, so it can't count as an exact match.
      const isFragment = name.length >= CUT_NAME_LENGTH && i === pieces.length - 1;
      const pieceWords = normalize(piece[0]);
      const matches = pieceWords.some((word) =>
        [...queryWords].some((queryWord) => compareWords(queryWord, word, isFragment) > 0)
      );
      if (matches) ranges.push([piece.index, piece.index + piece[0].length]);
    });
    return ranges;
  };
}

// ===================== PUBLIC: createSearch =====================

/**
 * Build the search once (each listing's fields split into words up front),
 * and return a function that searches it.
 */
export function createSearch(listings) {
  const index = listings.map((listing) => ({
    listing,
    // e.g. { name: ["3d", "print"], contact: [...], manufacturer: [...], model: [...] }
    words: Object.fromEntries(
      Object.keys(FIELD_WEIGHTS).map((field) => [field, normalize(listing[field] ?? "")])
    ),
    // 30 characters: cut off, possibly in the middle of the last word.
    nameCutMidWord: listing.name.length >= CUT_NAME_LENGTH,
    // 29 characters can also be a cut that fell on a space (the space was
    // trimmed during cleaning), so the next word may be missing entirely.
    nameMayBeCut: listing.name.length >= CUT_NAME_LENGTH - 1,
  }));
  // Which needs each listing serves (decision 59), worked out once up front.
  for (const entry of index) entry.needs = needsOfEntry(entry);
  const entryOf = new Map(index.map((entry) => [entry.listing, entry]));

  function search(queryText) {
    const query = parseQuery(queryText);
    if (query.terms.length === 0) return [];   // e.g. "!!!" has no words
    query.needs = needsOfQuery(query.words);

    const results = [];
    for (const entry of index) {
      const { matched, score } = scoreListing(entry, query);
      if (matched > 0) results.push({ listing: entry.listing, matched, score });
    }

    // Ranking: more query words matched first, then higher score, then A-Z.
    results.sort((a, b) =>
      b.matched - a.matched ||
      b.score - a.score ||
      a.listing.name.localeCompare(b.listing.name, "en", { sensitivity: "base" })
    );
    return results.map((result) => result.listing);
  }

  /**
   * The ids of the needs a listing serves (decision 59), e.g. ["separate"].
   * app.js uses it for the "Browse by what you need" counts and to label
   * cards that were found by purpose. Attached to the search function so the
   * public interface stays "createSearch(listings) -> search(query)".
   */
  search.needsOf = (listing) => [...(entryOf.get(listing)?.needs.keys() ?? [])].map((n) => NEEDS[n].id);

  /**
   * Every listing that serves one need, for a click on its tile: most typical
   * first (the order of its "finds" phrases, so centrifuges before rotor
   * sets), then A-Z. Exactly the listings counted on the tile. A typed
   * search would also bring in listings that merely share a word with the
   * tile's text ("SAMPLE CELL" for "separate samples").
   */
  search.listingsFor = (needId) => {
    const n = NEEDS.findIndex((need) => need.id === needId);
    if (n === -1) return [];
    return index
      .filter((entry) => entry.needs.has(n))
      .sort((a, b) =>
        a.needs.get(n) - b.needs.get(n) ||
        a.listing.name.localeCompare(b.listing.name, "en", { sensitivity: "base" })
      )
      .map((entry) => entry.listing);
  };
  return search;
}
