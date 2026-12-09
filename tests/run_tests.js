/*
  run_tests.js - runs the search test queries from tests/test_queries.md
  against TWO searches and shows them side by side:
    Baseline - js/search_baseline.js (Fuse.js, default settings)
    Improved - js/search.js (the search the website uses)

  Loaded by tests/run_tests.html. Open that page through a web server:
    live:   https://notlokii.github.io/ECS-equipment-finder/tests/run_tests.html
    local:  python3 -m http.server   then   http://localhost:8000/tests/run_tests.html

  Scoring (from test_queries.md):
    A query PASSES only if
      1. every "should return" listing appears somewhere in the results, and
      2. no "must NOT return" listing appears in the TOP 10 results, and
      3. at least 80% of the top K results are "should return" listings,
         where K = the smaller of 10 and the number of expected listings.
         (Rule 3 was added after the first baseline run: without it, "FEI"
         passed even though none of its top 10 results were relevant.)
    Special cases: "asdfgh" must return 0 results; "TEM" has nothing it
    should return, so only rule 2 applies.

  A SECOND suite, PURPOSE_TESTS (decision 59), checks searches that describe
  what the visitor wants to DO ("separate blood samples", "drone propeller")
  instead of naming the equipment. It uses the same three rules and is shown
  in its own table, so the original 15-query score stays comparable.

  Each test also states how many listings its "should return" rule matches
  (`expectedCount`, the number written in test_queries.md). If the data or a
  rule changes so the count no longer matches, the test is marked BROKEN
  rather than silently testing something different from the document.
*/

import { createSearch as createBaselineSearch } from "../js/search_baseline.js";
import { createSearch as createImprovedSearch } from "../js/search.js";

const DATA_URL = "../data/clean/equipment.json";
const TOP_N = 10;   // rules 2 and 3 look at the first 10 results - what a visitor reads
const MIN_TOP_PRECISION = 0.8;   // rule 3: share of the top K that must be relevant

// Small helpers so each test below reads like the table in test_queries.md.
const nameIn = (...names) => (l) => names.includes(l.name);
const nameMatches = (regex) => (l) => regex.test(l.name);
const contactIs = (person) => (l) => l.contact === person;
const nothing = () => false;

const OSCILLOSCOPES = /oscil+oscope|osil+oscope/i;

// ===================== THE TEST QUERIES =====================
// One entry per row of tests/test_queries.md, in the same order.
const TESTS = [
  {
    query: "electron microscope",
    expectedCount: 3,
    shouldReturn: nameIn("Mircoscope ION Beam FEI", "Upgrade Kit SEM Workstation Wi", "Micromanipulator for Electron"),
    mustNotReturn: (l) => l.manufacturer === "Thermo Electron" ||
      ["Electron Beam Evaporator", "Mini E-beam Evaporator"].includes(l.name),
  },
  {
    query: "3D printing",
    expectedCount: 32,
    shouldReturn: (l) => /print/i.test(l.name) && l.name !== "Centrifuges Biomate Printer",
    mustNotReturn: (l) => (/\b3-?d\b/i.test(l.name) && !/print/i.test(l.name)) ||
      l.name === "Centrifuges Biomate Printer",
  },
  {
    query: "microscope",
    expectedCount: 56,
    shouldReturn: nameMatches(/microscop|mircoscop/i),
    mustNotReturn: (l) => /\bmicro(?!scop)/i.test(l.name) && !/microscop|mircoscop/i.test(l.name),
  },
  { query: "oscilloscope", expectedCount: 18, shouldReturn: nameMatches(OSCILLOSCOPES), mustNotReturn: nothing },
  {
    query: "SEM",
    expectedCount: 2,
    shouldReturn: nameIn("Upgrade Kit SEM Workstation Wi", "Semtester 1000 SEM 1000lb Te"),
    mustNotReturn: nameIn("Micromanipulator Assembly", "Analyzer Semiconductor"),
  },
  {
    query: "TEM",
    expectedCount: 0,
    shouldReturn: nothing,
    mustNotReturn: nameMatches(/system|temp/i),
  },
  {
    query: "FEI",
    expectedCount: 51,
    shouldReturn: (l) => l.name === "Mircoscope ION Beam FEI" || l.contact === "Baowei Fei",
    mustNotReturn: contactIs("Xu Feng"),
  },
  {
    query: "Baowei Fei",
    expectedCount: 50,
    shouldReturn: contactIs("Baowei Fei"),
    mustNotReturn: (l) => l.contact !== "Baowei Fei",
  },
  {
    query: "XRD",
    expectedCount: 3,
    shouldReturn: nameIn("Miniflex 6G X-ray Diffraction", "MiniFlex 6g Benchtop x-ray Dif", "X-Ray DiffractoMete"),
    mustNotReturn: nameMatches(/\bXTR\b/),
  },
  {
    query: "wind tunnel",
    expectedCount: 3,
    shouldReturn: nameMatches(/wind\s*tunnel/i),
    mustNotReturn: nameIn("Rotatable window assembly"),
  },
  { query: "centrifuge", expectedCount: 24, shouldReturn: nameMatches(/centrifug/i), mustNotReturn: nothing },
  { query: "asdfgh", expectedCount: 0, shouldReturn: nothing, mustNotReturn: () => true, expectNoResults: true },
  { query: "osciloscope", expectedCount: 18, shouldReturn: nameMatches(OSCILLOSCOPES), mustNotReturn: nothing },
  {
    query: "Paul Rice",
    expectedCount: 19,
    shouldReturn: contactIs("Paul Rice"),
    mustNotReturn: (l) => l.contact !== "Paul Rice",
  },
  {
    query: "Zeiss",
    expectedCount: 18,
    shouldReturn: (l) => /zeiss/i.test(l.manufacturer),
    mustNotReturn: nothing,
  },
];

// ===================== PURPOSE TESTS (decision 59) =====================
// One entry per row of the "Purpose searches" table in tests/test_queries.md.
// Written BEFORE the purpose search was built. The visitor describes a need,
// so most of these words appear in no equipment name at all.
const notIn = (regex) => (l) => !regex.test(l.name);
const both = (...rules) => (l) => rules.every((rule) => rule(l));

const PURPOSE_TESTS = [
  {
    query: "separate blood samples",
    expectedCount: 23,
    shouldReturn: both(nameMatches(/centrifuge|sorvall st8|allegra x-30r/i), notIn(/centrifugal|biomate/i)),
    mustNotReturn: nothing,
  },
  { query: "see bacteria up close", expectedCount: 56, shouldReturn: nameMatches(/microscop|mircoscop/i), mustNotReturn: nothing },
  {
    query: "drone propeller",
    expectedCount: 3,
    shouldReturn: nameMatches(/wind\s*tunnel/i),
    // The wrong match the stranger test found (cut-off-name rule, decision 37).
    mustNotReturn: nameIn("Laser Oscillator/Amplifier Pro"),
  },
  {
    query: "3d print living cells",
    expectedCount: 3,
    shouldReturn: nameIn("3D Bio Printer", "BIO X 3D Bioprinter", "Advance Solution Life 3d Print"),
    mustNotReturn: nothing,
  },
  {
    query: "test how strong a material is",
    expectedCount: 20,
    shouldReturn: nameMatches(/instron(?! temp)|fatigue testing|tensile|hardness|test machine|materials test system|biotester|impact tester|semtester|electrolforce/i),
    mustNotReturn: nothing,
  },
  {
    query: "keep samples frozen",
    expectedCount: 22,
    shouldReturn: both(nameMatches(/freezer|cryocube|\bult fz\b/i), notIn(/dryer/i)),
    mustNotReturn: nothing,
  },
  {
    query: "record brain activity",
    expectedCount: 8,
    shouldReturn: nameMatches(/neuropixel|plexon|omniplex|cereplex|neuralglider|electroencephalography|neuronexus/i),
    mustNotReturn: nothing,
  },
  {
    query: "grow bacteria",
    expectedCount: 18,
    shouldReturn: nameMatches(/incubat|incub\b|heracell|hera ?150|hera 160|steri 160|steri-cycle/i),
    mustNotReturn: nothing,
  },
  { query: "copy DNA", expectedCount: 8, shouldReturn: nameMatches(/pcr|thermal cycler|thermo cycler|mastercycler/i), mustNotReturn: nothing },
  { query: "anneal metal", expectedCount: 10, shouldReturn: nameMatches(/furnace/i), mustNotReturn: nothing },
  { query: "slow motion video", expectedCount: 5, shouldReturn: nameMatches(/phantom|photron/i), mustNotReturn: nothing },
  {
    query: "heat map of a circuit board",
    expectedCount: 9,
    shouldReturn: nameMatches(/flir|thermal camera|infrared camera|camera infrared|thermal imager|camera thermal/i),
    mustNotReturn: nothing,
  },
  { query: "walking gait analysis", expectedCount: 7, shouldReturn: nameMatches(/gait|force plate|motion capture|treadmill/i), mustNotReturn: nothing },
  {
    query: "thin film deposition",
    expectedCount: 15,
    shouldReturn: both(nameMatches(/sputter|evaporator|\bald\b|\bpld\b|laser deposition|epitaxy|cambridge nanotech/i), notIn(/rotary|rotovapor/i)),
    mustNotReturn: nothing,
  },
  {
    query: "machine learning",
    expectedCount: 44,
    shouldReturn: nameMatches(/\bserver\b|deep learning|xeon|threadripper|lambda workstation|poweredge/i),
    mustNotReturn: nothing,
  },
  { query: "oxygen free environment", expectedCount: 16, shouldReturn: nameMatches(/glove ?box|anaerobic|govebox/i), mustNotReturn: nothing },
  { query: "lithium battery", expectedCount: 14, shouldReturn: nameMatches(/battery|pouch|18650/i), mustNotReturn: nothing },
  {
    query: "chemical composition",
    expectedCount: 36,
    // Corrected after the first run: "\bxps\b" also matched a "Dell XPS" laptop
    // (see tests/test_queries.md, P18).
    shouldReturn: both(
      nameMatches(/spectromet|spectometer|ftir|ft-ir|raman|\bxps\b|esca|chromatograph|\brga\b|x-ray dif|diffractomet|vario el/i),
      notIn(/refrigerat|particle|laptop/i),
    ),
    mustNotReturn: nothing,
  },
];

// ===================== RUNNING ONE TEST =====================

/** Run one test against the search and work out whether it passes. */
function runTest(test, listings, search) {
  const expected = listings.filter(test.shouldReturn);
  const results = search(test.query);
  const resultSet = new Set(results);   // fast "is this listing in the results?" lookups

  const found = expected.filter((listing) => resultSet.has(listing));
  const missing = expected.filter((listing) => !resultSet.has(listing));
  const badInTop = results.slice(0, TOP_N).filter(test.mustNotReturn);

  // Rule 3 (precision at the top): of the first K results, how many are ones
  // we expected? K is capped at the number expected, so a query with only 3
  // right answers is judged on its top 3, not penalised for results 4-10.
  const k = Math.min(TOP_N, expected.length);
  const expectedSet = new Set(expected);
  const relevantInTopK = results.slice(0, k).filter((l) => expectedSet.has(l)).length;
  const topPrecision = k > 0 ? relevantInTopK / k : null;   // null: nothing to judge (TEM, asdfgh)

  const definitionOk = expected.length === test.expectedCount;
  let passed;
  if (test.expectNoResults) {
    passed = results.length === 0;
  } else {
    passed = missing.length === 0 && badInTop.length === 0 &&
      (topPrecision === null || topPrecision >= MIN_TOP_PRECISION);
  }

  return {
    query: test.query,
    resultCount: results.length,
    expected: expected.length,
    found: found.length,
    // Recall: share of the expected listings that were found. A test with
    // nothing to find (TEM, asdfgh) has no recall, so it's left out of the mean.
    recall: expected.length ? found.length / expected.length : null,
    missing,
    badInTop,
    expectNoResults: Boolean(test.expectNoResults),
    k,
    relevantInTopK,
    topPrecision,
    definitionOk,
    status: !definitionOk ? "BROKEN" : passed ? "PASS" : "FAIL",
  };
}

// ===================== SHOWING THE RESULTS =====================

const percent = (x) => (x === null ? "-" : `${Math.round(x * 100)}%`);

/** Describe what went wrong (or right) in one short sentence for the table. */
function explain(r) {
  if (!r.definitionOk) return `Test definition matches ${r.expected} listings, test_queries.md says otherwise - fix the test.`;
  const parts = [];
  if (r.missing.length) {
    const names = r.missing.slice(0, 3).map((l) => l.name).join("; ");
    parts.push(`missing ${r.missing.length}: ${names}${r.missing.length > 3 ? "; …" : ""}`);
  }
  if (r.badInTop.length) {
    const names = r.badInTop.slice(0, 3).map((l) => l.name).join("; ");
    parts.push(`${r.badInTop.length} unwanted in top ${TOP_N}: ${names}${r.badInTop.length > 3 ? "; …" : ""}`);
  }
  if (r.topPrecision !== null && r.topPrecision < MIN_TOP_PRECISION) {
    parts.push(`only ${r.relevantInTopK} of top ${r.k} relevant`);
  }
  if (r.expectNoResults && r.resultCount > 0) {
    parts.push(`${r.resultCount} results, expected none`);
  }
  return parts.join(" | ") || "OK";
}

/** The rule 3 numbers, e.g. "2 / 3" (2 of the top 3 relevant), or "-" when there is nothing to judge. */
const topText = (r) => (r.topPrecision === null ? "-" : `${r.relevantInTopK} / ${r.k}`);

/** One summary line, e.g. "7 / 15 passed · mean recall 87%". */
function summarize(rows) {
  const passed = rows.filter((r) => r.status === "PASS").length;
  const recalls = rows.map((r) => r.recall).filter((x) => x !== null);
  const meanRecall = recalls.reduce((a, b) => a + b, 0) / recalls.length;
  return `${passed} / ${rows.length} passed · mean recall ${percent(meanRecall)}`;
}

/** Add one table cell; `className` colours PASS / FAIL / BROKEN. */
function addCell(tr, value, className = "") {
  const td = document.createElement("td");
  td.textContent = value;
  if (className) td.className = className;
  tr.append(td);
}

/**
 * Draw one suite: the side-by-side table, the summary line and the Markdown
 * copy. `ids` names the page elements for this suite (the 15 original tests
 * and the purpose tests each have their own).
 */
function render(baselineRows, improvedRows, ids) {
  const tbody = document.querySelector(`#${ids.table} tbody`);
  baselineRows.forEach((b, i) => {
    const a = improvedRows[i];   // "a" = after
    const tr = document.createElement("tr");
    addCell(tr, b.query);
    addCell(tr, b.status, b.status.toLowerCase());
    addCell(tr, a.status, a.status.toLowerCase());
    addCell(tr, `${b.resultCount} → ${a.resultCount}`);
    addCell(tr, `${percent(b.recall)} → ${percent(a.recall)}`);
    addCell(tr, `${topText(b)} → ${topText(a)}`);
    addCell(tr, `Before: ${explain(b)}  ·  After: ${explain(a)}`);
    tbody.append(tr);
  });

  const baselineSummary = summarize(baselineRows);
  const improvedSummary = summarize(improvedRows);
  document.getElementById(ids.summary).textContent =
    `Baseline: ${baselineSummary}   →   Improved: ${improvedSummary}`;

  // A Markdown version of the results, ready to paste into test_queries.md.
  const markdown = [
    "| # | Query | Baseline | After | Results (before → after) | Recall | Top K relevant | Notes (after) |",
    "|---|---|---|---|---|---|---|---|",
    ...baselineRows.map((b, i) => {
      const a = improvedRows[i];
      return `| ${i + 1} | \`${b.query}\` | ${b.status} | ${a.status} | ${b.resultCount} → ${a.resultCount} | ` +
        `${percent(b.recall)} → ${percent(a.recall)} | ${topText(b)} → ${topText(a)} | ${explain(a)} |`;
    }),
    "",
    `**Baseline:** ${baselineSummary}  `,
    `**Improved:** ${improvedSummary}`,
  ].join("\n");
  document.getElementById(ids.markdown).textContent = markdown;
}

// ===================== START =====================

/** Load the data once, run both suites against both searches, draw the results. */
async function start() {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`Could not load ${DATA_URL} (HTTP ${response.status})`);
  const listings = await response.json();

  // Both searches get the same listings and the same tests.
  const baseline = createBaselineSearch(listings);
  const improved = createImprovedSearch(listings);
  render(
    TESTS.map((test) => runTest(test, listings, baseline)),
    TESTS.map((test) => runTest(test, listings, improved)),
    { table: "results", summary: "summary", markdown: "markdown" },
  );
  render(
    PURPOSE_TESTS.map((test) => runTest(test, listings, baseline)),
    PURPOSE_TESTS.map((test) => runTest(test, listings, improved)),
    { table: "purpose-results", summary: "purpose-summary", markdown: "purpose-markdown" },
  );
}

start().catch((error) => {
  document.getElementById("summary").textContent = `Could not run the tests: ${error.message}`;
  console.error(error);
});
