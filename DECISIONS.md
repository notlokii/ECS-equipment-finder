# Design decisions

Each entry records one choice: the options I considered, what I chose and why, what it costs, and how I verified it.
Entries are in the order the decisions were made.

---

## Step 3 – Data audit (`scripts/audit_data.py`)

### 1. Reading the .xlsx files
- **Decision:** How pandas reads the Excel workbooks
- **Options considered:** (A) install openpyxl; (B) export each workbook to CSV by hand
- **Chose:** A
- **Why:** openpyxl is the standard engine pandas uses for .xlsx, there's no manual export step, and the original workbooks stay the only copy of the data
- **Trade-off:** One extra dependency (installed with `python3 -m pip install openpyxl`)
- **How I verified it:** Both scripts read all 3 workbooks through openpyxl: the audit prints 546 + 432 + 575 = 1,553 rows, and the build's "No rows lost" check passes on the same total (both re-run 2026-12-08).

### 2. Structure of the audit script
- **Decision:** How to organize the audit checks in the script
- **Options considered:** (A) one function per check, called from a main loop; (B) all checks inline in the loop
- **Chose:** A
- **Why:** Each check can be explained and tested on its own, and `main()` reads like a summary of the audit
- **Trade-off:** Slightly more structure to learn (functions, return values) than a single loop
- **How I verified it:** Ran the finished audit end to end and reviewed its output with Claude Code (PROMPT_LOG #2): each check prints its own labelled block for every sheet. Re-run 2026-12-08 with the same output.

### 3. Counting "Required" placeholders in the audit
- **Decision:** Which cells count as the "Required" placeholder
- **Options considered:** (A) exact match only (ignoring case and spaces); (B) also count variants such as "REQUIRED142"
- **Chose:** A for the audit; the cleaning script (decision 9) catches the variants
- **Why:** My Step 3 spec asked the audit to count cells equal to "Required" in any capitalization: a quick, read-only snapshot of the problem. The corrupted variants only matter when values are cleaned, so the cleaning script is where they are caught (decision 9).
- **Trade-off:** The audit under-reports corrupted variants such as "Requied" and "RequiredFrom User"
- **How I verified it:** The build prints every value its `^requi` pattern blanks, which shows exactly what the audit's exact match leaves out: "Requied" (6), "RequiredFrom User" (1), and the serials "REQUIRED142", "REQUIREDS397161" and "REQUIREDS410715B2".

### 4. Counting duplicate rows
- **Decision:** How to count fully duplicated rows
- **Options considered:** (A) every row in a duplicate group (3 identical rows → 3); (B) only the extra copies (3 identical rows → 2); (C) report both
- **Chose:** C: "Rows that have an identical twin" and "Extra copies (rows we'd collapse)"
- **Why:** "Duplicated rows" can mean either number, so a single figure is easy to misread
- **Trade-off:** Two numbers to explain instead of one
- **How I verified it:** Audit output (re-run 2026-12-08): 142 rows with an identical twin and 99 extra copies. 142 − 99 = 43 groups, one kept row per group, so the two numbers agree with each other.

---

## Step 4 – Cleaning pipeline (`scripts/build_data.py`)

### 5. How the loader treats text like "NA"
- **Decision:** Whether pandas may automatically turn text such as "NA" or "N/A" into missing values when loading
- **Options considered:** (A) pandas default, which converts silently; (B) `keep_default_na=False`, which keeps the text so the cleaning step decides
- **Chose:** B
- **Why:** The loader shouldn't make cleaning decisions silently. Model "NA" (5 cells) and Serial "N/A" exist in the data.
- **Trade-off:** The cleaning step must handle "NA"/"N/A" explicitly (decision 10)
- **How I verified it:** The build output lists Model "NA" (5 cells), Serial "NA" (4) and "N/A" (1) as text it reads and then blanks on purpose. The audit, which uses pandas defaults, counted the same 10 cells as missing without saying so (decision 47).

### 6. Dropping Area Descr
- **Decision:** What to do with the Area Descr column, which the original spec didn't list
- **Options considered:** (A) drop it; (B) keep it as an extra field
- **Chose:** A
- **Why:** Each file has exactly one value (e.g. "ECS Mechanical Engineering"), so it only repeats the department
- **Trade-off:** None in practice; the department is still shown, spelled consistently
- **How I verified it:** Checked with pandas: Area Descr has exactly one value per workbook ("ECS - Bio Eng - UTD", "ECS M S & E", "ECS Mechanical Engineering").

### 7. Serial Identification and Profile Id
- **Decision:** Whether to carry Serial Identification (Materials Science) and Profile Id (Mechanical Engineering) into the dataset
- **Options considered:** (A) drop both; (B) drop both from the website, but keep serials internally as evidence for the data quality report; (C) publish serials per listing
- **Chose:** B
- **Why:** Serials are internal inventory details and only one department has them, so they don't belong on a public site. They do prove that identical rows are separate physical units: in the merged Materials Science listings, 25 rows have readable serials and all are different. Profile Id is a shared category code (68 codes for 575 rows), not an item ID.
- **Trade-off:** An extra internal column has to be carried through the pipeline and kept out of the JSON (enforced by check 4, see decision 20)
- **How I verified it:** Build check 4 ("No serial numbers published") passes. `data_quality_report.md` shows 9 merged Materials Science listings with 25 readable serials, all different within each listing. Profile Id: 68 codes for 575 rows.

### 8. Department names
- **Decision:** How each workbook is labelled with its department
- **Options considered:** (A) a hand-written mapping from file name to department; (B) derive the name from the file name
- **Chose:** A. The script stops with a clear message if the files on disk don't match the mapping.
- **Why:** The file names are inconsistent ("BioEngineering UTD", ".xls.xlsx"); the site should spell each department one way and never silently miss a department
- **Trade-off:** The mapping must be updated if a workbook is renamed or added
- **How I verified it:** Ran `load_sheets()` against a folder with one workbook missing (2026-12-08): it stops with "Missing files: ['Equip_Material Science Engineering.xls.xlsx']" instead of building a dataset without that department. With all 3 files, the report shows 546 / 432 / 575 rows, matching the audit.

### 9. Matching "Required" placeholders when cleaning
- **Decision:** Which values count as the "Required" (unknown) placeholder
- **Options considered:** (A) exact "required" only; (B) value contains "req"; (C) value starts with "requi" (any case)
- **Chose:** C (pattern `^requi`)
- **Why:** It catches "Required", "REQUIRED", the typo "Requied" (6 cells) and "RequiredFrom User". Anchoring to the start avoids wiping real names like "Multi Freq Capacitance Bridge", which B would match.
- **Trade-off:** A real value starting with "Requi..." would be blanked; the script prints every value it blanks, so this would be visible
- **How I verified it:** The build prints every value it blanks (listed under decision 3); all start with "Requi". "Multi Freq Capacitance Bridge" is still in `equipment.json`.

### 10. "NA" and "N/A" values
- **Decision:** Whether "NA" (5 models, 4 serials) and "N/A" (1 serial) mean unknown
- **Options considered:** (A) treat them as unknown and blank them; (B) keep them as literal text
- **Chose:** A
- **Why:** They mean "not available", not a model name; showing "Model: NA" adds nothing
- **Trade-off:** Assumes no real model is named "NA" (checked: all are exactly "NA" or "N/A")
- **How I verified it:** The build output shows the only values blanked by this rule are exactly "NA" (5 models, 4 serials) and "N/A" (1 serial).

### 11. Offsite for departments that never recorded it
- **Decision:** What Offsite shows for Materials Science and Mechanical Engineering, whose sheets have no Offsite column
- **Options considered:** (A) "No" everywhere, as in the original spec; (B) leave it empty, meaning "not recorded"
- **Chose:** B
- **Why:** It's better to have an extra state on the website than to claim something the data doesn't say
- **Trade-off:** The website must handle three states (Yes / No / Not recorded)
- **How I verified it:** In `equipment.json`, Off-site is "Yes" on 2 listings, "No" on 520 and empty on 884. The 884 are exactly the Materials Science and Mechanical Engineering listings (409 + 475).

### 12. Whitespace cleaning
- **Decision:** How much whitespace to clean
- **Options considered:** (A) strip the ends only; (B) strip the ends and collapse repeated spaces inside values
- **Chose:** B
- **Why:** 33 values had double spaces inside them; leaving those would stop identical items merging and make search less reliable
- **Trade-off:** Cleaned text differs slightly from the raw cell (still traceable via source_rows)
- **How I verified it:** No value in `equipment.json` contains a double space (checked 2026-12-08).

### 13. Stray quote marks in names
- **Decision:** What to do with names starting with a stray `"` (4 names, 13 rows, e.g. `"Cylindrical (18650`)
- **Options considered:** (A) leave them, true to the source; (B) strip quotes at the start only; (C) strip quotes at both ends
- **Chose:** B
- **Why:** The leading quote is an export artifact; a quote at the end can be a real inch mark (e.g. `24"`)
- **Trade-off:** Cleaned name differs slightly from the raw cell; the script prints every change
- **How I verified it:** No name in `equipment.json` starts with a quote mark; e.g. "Cylindrical (18650" appears in the report without the stray quote (9 units).

### 14. Name rules for lowercase and mixed-case names
- **Decision:** How to handle lowercase names (25 spellings, not covered by the original spec) and capitalization
- **Options considered:** (A) treat lowercase like Title Case: keep the order and capitalize; (B) treat lowercase like ALL-CAPS: flip the order
- **Chose:** A, and re-capitalize only words that are entirely uppercase or entirely lowercase
- **Why:** Lowercase names appear in both orders, so no rule is right every time; keeping the order plus a review list is safest. Re-capitalizing everything would break names like "McCall".
- **Trade-off:** Some names come out in the wrong order and need ALIASES (decisions 15–16, 21–23)
- **How I verified it:** Names with inner capitals survive ("John D McConnell", "Kyle McCall"). Names that came out in the wrong order are caught by the split-name check (decision 21), which passes on the current build.

### 15. How ALIASES (hand-checked name fixes) are filled
- **Decision:** How to resolve the names flagged for review (ambiguous order, three or more words)
- **Options considered:** (A) check every name by hand from scratch; (B) AI drafts commented-out, UNVERIFIED suggestions and I verify each before enabling it; (C) the code applies "more common form wins" automatically
- **Chose:** B
- **Why:** Saves typing but keeps a person responsible for every change to who a visitor is told to contact. C would silently get close calls wrong (Paul Rice vs Rice Paul was 10 vs 8 rows).
- **Trade-off:** Names stay in their automatic form until verified
- **How I verified it:** Every ALIASES entry has a comment giving its source, or an UNVERIFIED label. The build passes all 4 checks with 47 aliases (re-run 2026-12-08).

### 16. Which AI-suggested name fixes are applied
- **Decision:** Which entries from AI name lookups (Gemini) become ALIASES
- **Options considered:** (A) apply everything the AI says; (B) apply only entries backed by an official utdallas.edu URL, or that only reorder words already in the data; (C) apply nothing until I've checked each page myself
- **Chose:** B. Entries without an official source are labelled UNVERIFIED in the code, and each sourced entry carries its URL as a comment.
- **Why:** Keeps every displayed name traceable to the source or to a citable page. Additions like "Jr." or a completed truncated surname need a primary source, not an AI's claim. One Gemini answer was rejected because its own URL contradicted it (You Li; resolved in decision 23).
- **Trade-off:** Names without an official page stay UNVERIFIED: 11 at first, 10 after Andrew L Bittner was confirmed on 2026-12-08
- **How I verified it:** All 28 cited URLs were opened again on 2026-12-08: every page loaded (HTTP 200) and shows the name in the order used, including the exact forms "Medel B. Lim Suan Jr.", "Danieli BC Rodrigues" and "Maria Josefina Arellano-Jimenez". "Andrew L Bittner" was then also confirmed on the Mechanical Engineering staff page, so 10 reordered names remain UNVERIFIED.

### 17. No "same surname, different first name" review list
- **Decision:** Whether to flag names that share a surname and have similar first names (e.g. Steven/Stephen Levene)
- **Options considered:** (A) add a third review list; (B) don't
- **Chose:** B
- **Why:** It would flag different people who share a last name and have similar first names, which invites merging two real people into one
- **Trade-off:** Real spelling variants of one person (Steven/Stephen Levene, Viktor/Victor Varner) aren't flagged automatically; I fix them via ALIASES if I spot them
- **How I verified it:** The two examples named here were checked on 2026-12-08: each pair is in Bioengineering only, and the official pages use only "Stephen Levene" (18 listings vs 1 "Steven") and "Victor Varner" (11 vs 1 "Viktor"). Both were fixed through ALIASES, so 284 raw spellings now become 220 people. This also confirms the trade-off: neither pair was flagged automatically.

### 18. What counts as a duplicate when merging
- **Decision:** Which fields must match for rows to merge into one listing
- **Options considered:** (A) all public fields (name, manufacturer, model, contact, location, department, offsite); (B) all source columns, including serial and acquisition date; (C) a subset, e.g. name + location
- **Chose:** A
- **Why:** Visitors only see public fields, so rows identical there look identical on the site. B would keep showing "duplicate" results that differ only in hidden fields. C would merge items with different contacts or models and hide real differences.
- **Trade-off:** Rows differing only by serial number merge (intended: they're separate units, shown as quantity). Name cleaning affects merging, e.g. Mario,Rotea + ROTEA,MARIO → one listing with quantity 4.
- **How I verified it:** Build check 1: 1,406 listings whose quantities add up to 1,553. Mario Rotea's "1 Channel Linear Voltage Amp" shows quantity 4 after the Mario,Rotea / ROTEA,MARIO merge.

### 19. What goes to GitHub from data/clean/
- **Decision:** Whether to commit the cleaned outputs
- **Options considered:** (A) commit both files; (B) ignore both; (C) commit the report only
- **Chose:** A (changed from C on 2026-12-06)
- **Why:** The website is hosted on GitHub Pages and must load equipment.json from the repo; the brief requires showing who manages each item. Serial numbers and raw name spellings are already excluded from the file (enforced by a build check).
- **Trade-off:** Contact names and room numbers are now in a public repo. Making the repo private later doesn't remove what was already public (forks, caches), and GitHub Pages on a private repo needs a paid or education plan.
- **How I verified it:** On the live site (PROMPT_LOG #11) `equipment.json` loads, while `data/raw/` and `CLAUDE.local.md` return 404. Build check 4 confirms the file has no serial numbers.
### 20. Built-in checks
- **Decision:** What build_data.py must prove before its output is trusted
- **Options considered:** (A) the two checks in the spec (no rows lost; contacts trace to the source); (B) add a third: no serial numbers in equipment.json
- **Chose:** B, run against the JSON file on disk, with raw names re-read independently from Excel
- **Why:** Checks the actual file the website loads, and enforces the serial decision instead of just intending it. Each check was tested by breaking the output on purpose.
- **Trade-off:** `EXPECTED_SOURCE_ROWS` (1,553) is fixed and must be updated if the workbooks change
- **How I verified it:** Each check was broken on purpose and failed (PROMPT_LOG #3). All 4 pass on the current build (re-run 2026-12-08).

### 21. Check: no person under two display names
- **Decision:** How to verify contact names, given that the "contacts trace to source" check only tests the name rule against itself
- **Options considered:** (A) keep that check only; (B) add a check on the output that groups display names by their words, ignoring order and case
- **Chose:** B, and the build fails until every split is resolved in ALIASES
- **Why:** An independent rebuild showed that a wrong rule passes the old check. The new check doesn't depend on the rule. Proof: with ALIASES emptied it FAILS (26 people split) while the old check PASSES on the same output.
- **Trade-off:** The build fails until every remaining pair is looked up by hand
- **How I verified it:** With ALIASES emptied, the new check FAILS (26 people split) while the old check PASSES on the same output (PROMPT_LOG #5). The current build passes.

### 22. Kyle Jones (no official source)
- **Decision:** Display order for "Jones,Kyle" (4 rows) vs "JONES,KYLE" (4 rows)
- **Options considered:** (A) map to "Kyle Jones", labelled UNVERIFIED; (B) an accepted-exceptions list in the split-name check; (C) leave the build failing until ECS confirms
- **Chose:** A
- **Why:** The only option that stops one person showing under two names. "Kyle" is a common given name and "Jones" a common family name, matching the ALL-CAPS rule.
- **Trade-off:** Not confirmed by an official source; labelled UNVERIFIED in the code
- **How I verified it:** Re-checked 2026-12-08: there's no Kyle Jones on the Mechanical Engineering staff or faculty pages, so it stays UNVERIFIED. The split-name check passes: all 8 rows show one name.

### 23. You Li
- **Decision:** Display order for "Li,You" vs "You,Li" (2 rows each)
- **Options considered:** (A) "You Li", which was Gemini's answer; (B) "Li You", which the URL slug `.../li-you/` suggested
- **Chose:** A
- **Why:** I opened be.utdallas.edu/people/faculty/li-you/ myself; the page shows "You Li"
- **Trade-off:** None
- **How I verified it:** I opened the page on 2026-12-06. Re-checked 2026-12-08: the page text reads "Dr. You Li is an Assistant professor".

### 24. Dong Qian
- **Decision:** Display order for "Dong,Qian" vs "DONG,QIAN" (1 row each)
- **Options considered:** (A) "Dong Qian"; (B) "Qian Dong"
- **Chose:** A
- **Why:** Both "Dong" and "Qian" are common Chinese given names and family names, so the name alone doesn't settle the order, and Gemini found no page. I chose "Dong Qian" on 2026-12-06. An official source was found on 2026-12-08 and confirms it: the faculty page me.utdallas.edu/people/faculty/dong-qian/ is titled "Dong Qian", and the department's faculty list, which puts family names first, shows "Qian, Dong".
- **Trade-off:** None now that it's sourced. The choice was made two days before the source was found, which the log states openly.
- **How I verified it:** Page text checked 2026-12-08 (title "Dong Qian", email dong.qian@utdallas.edu; faculty list "Qian, Dong" next to "Ruths, Justin" and "Li, Wei", which confirms that list is family-name-first). The split-name check passes.

---

## Step 5 – Website

The data source for the website is decision 19: equipment.json is committed and loaded straight from `data/clean/`.

### 25. Where the website files live
- **Decision:** Folder layout for the site, given GitHub Pages can only serve the repo root or `/docs`
- **Options considered:** (A) repo root: `index.html`, `css/`, `js/`, `lib/`, loading `data/clean/equipment.json` directly; (B) a `docs/` folder with its own copy of equipment.json
- **Chose:** A
- **Why:** One copy of the data, nothing to keep in sync, and the simplest structure to explain
- **Trade-off:** Site files sit next to `scripts/` and `data/` at the top level
- **How I verified it:** The live site serves `index.html`, `css/`, `js/`, `lib/` and `data/clean/equipment.json` straight from the repo root: all 9 files return 200 with the right content type (PROMPT_LOG #11).

### 26. How Fuse.js is loaded
- **Decision:** Load the search library from a CDN or keep a copy in the repo
- **Options considered:** (A) a pinned copy in `lib/`; (B) a `<script>` tag pointing at a CDN
- **Chose:** A
- **Why:** The demo works even with bad Wi-Fi in the interview room, and the library version can never change unexpectedly
- **Trade-off:** One third-party file in the repo; it has to be updated by hand
- **How I verified it:** The page loads `lib/fuse.min.mjs` from the same site, with no CDN request. The test page runs the baseline from it (7/15).

### 27. Features in the first version
- **Decision:** What the site does beyond search and result cards
- **Options considered:** department filter; example query chips; browse all listings when the search box is empty; shareable URL (`?q=...`)
- **Chose:** All four
- **Why:** The filter and example chips help first-time visitors; browse-all shows the whole catalogue; a shareable URL lets a partner send a search to a colleague
- **Trade-off:** More code to explain and test than search alone
- **How I verified it:** I tested all four on the local server ("tested it, everything works", Section 7). Claude Code checked 5 shareable links in headless Chrome, and again on the live site (PROMPT_LOG #8, #11).

### 28. Cards with no contact
- **Decision:** What a card shows when the contact is unknown (622 of 1,406 listings)
- **Options considered:** (A) "Contact: Not listed" plus "Ask the <department> department"; (B) "Contact: Not listed" only
- **Chose:** A. The field is labelled "Contact", not "Faculty owner", because custodians are sometimes staff.
- **Why:** Uses only data we have (the department) and gives the visitor a next step; with B, 44% of cards would be a dead end
- **Trade-off:** None; no invented data is shown
- **How I verified it:** Checked in the browser when the cards were built (Section 3). Later replaced by decision 52, after the stranger test showed the grey hint was missed.

### 29. How search quality is tested
- **Decision:** How to measure whether search returns the right equipment
- **Options considered:** (A) try a few queries by eye; (B) write the test queries before the search code, with expected sets taken from the real data, and score a baseline and an improved version
- **Chose:** B (`tests/test_queries.md`, 15 queries). A query passes only if every expected listing is found and none of the "must NOT" listings appears in the top 10.
- **Why:** Tests written first describe what a visitor needs, not what the code happens to do; the before/after numbers show what each improvement achieved
- **Trade-off:** The expected sets are tied to the current data and need updating if the data changes
- **How I verified it:** `tests/run_tests.html` runs both searches against the same 15 queries side by side. Re-run 2026-12-08: baseline 7/15, improved 14/15.

### 30. JavaScript as ES modules
- **Decision:** How the JavaScript files load and share code
- **Options considered:** (A) ES modules (`<script type="module">`, `import`/`export`) with Fuse.js 7.5.0's module build; (B) classic scripts with global variables, using an older Fuse.js (7.1) that still ships a classic build
- **Chose:** A
- **Why:** Fuse.js 7.5.0 only ships module builds. Modules let the site and the test page import the same `search.js`, so the tests run the exact code visitors use, with no global variables.
- **Trade-off:** Modules don't work from a file opened directly from disk, so a local server is needed for preview (`python3 -m http.server`); the site needs one anyway to load equipment.json
- **How I verified it:** The site and the test page import the same `js/search.js`. It works on the local server and on GitHub Pages, which serves the modules as JavaScript (PROMPT_LOG #11).

### 31. Card layout lives in an HTML template
- **Decision:** Where the card's HTML is written
- **Options considered:** (A) a `<template>` in index.html that JavaScript copies and fills with `textContent`; (B) HTML strings built inside JavaScript
- **Chose:** A
- **Why:** The card's structure can be read and edited in one place. `textContent` always shows data as plain text, so a stray `<` or `&` in a description can never break the page.
- **Trade-off:** Filling the template takes a few more lines of JavaScript than building a string
- **How I verified it:** A query containing `<b>` and `<img onerror>` was shown as plain text and created no elements (PROMPT_LOG #20).

### 32. What a card shows for unknown details
- **Decision:** How cards display fields with no value
- **Options considered:** (A) remove the row; show Off-site only when "Yes"; (B) always show every row, with a grey "Not listed" for unknown values and "Not recorded" for Off-site in departments that never tracked it
- **Chose:** B (contact: "Not listed" + "Ask the <department> department")
- **Why:** It's better to tell a visitor a detail isn't listed than to send them on a goose chase wondering whether it's missing or hidden
- **Trade-off:** Many cards carry 1–3 grey "Not listed" rows (612 listings have no model, 359 no manufacturer)
- **How I verified it:** Revised for two rows by decisions 51 (Off-site) and 52 (contact). The other rows still show "Not listed" (612 listings with no model, 359 with no manufacturer).

### 33. Browse-all order and paging
- **Decision:** How the full list is shown when the search box is empty
- **Options considered:** (A) all 1,406 cards at once; (B) 24 at a time with a "Show more" button; order: spreadsheet order vs A–Z
- **Chose:** B, sorted A–Z by name (revisit when the quick-search bar is built)
- **Why:** Drawing 1,406 cards at once is slow on phones; 24 fills rows of 1–4 columns evenly; A–Z looks organised
- **Trade-off:** Names starting with numbers ("1 Channel…") come first
- **How I verified it:** Checked in the browser: 24 cards, then "Show more", in A–Z order. The stranger test found the A–Z start unimpressive (finding 9), which is the trade-off showing up.

### 34. Baseline search configuration
- **Decision:** What the "before" measurement uses
- **Options considered:** (A) Fuse.js with default settings; (B) a hand-tuned first version
- **Chose:** A: default settings, searching name, manufacturer, model and contact
- **Why:** Measures an off-the-shelf fuzzy search honestly, so the "after" numbers show what my changes actually achieved
- **Trade-off:** None; it's only the starting point
- **How I verified it:** The baseline file passes the four fields to Fuse.js with no other options. It scores 7/15 under the same three rules as the improved search.

### 35. Adding a third scoring rule (precision at the top)
- **Decision:** How strict the search tests should be
- **Options considered:** (A) keep rules 1–2 only; (B) add rule 3: at least 80% of the top K results must be expected listings (K = min(10, number expected)); (C) require 100% of the top K
- **Chose:** B, and re-score the baseline with the same three rules
- **Why:** Rules 1–2 let the baseline "pass" `FEI` with 0 relevant results in its top 10, and `SEM` with 375 results. 80% (not 100%) leaves room for a reasonable item that the test didn't list.
- **Trade-off:** The rule was added *after* seeing the first baseline numbers, so I report that openly. Re-scoring the baseline with the same rules keeps the before/after comparison fair.
- **How I verified it:** Re-scored the baseline under the same rules: 7/15 (Claude Code had predicted about 8). Under rules 1–2 alone, `FEI` passed with 0 relevant results in the top 10; rule 3 now fails it.

### 36. How the improved search works
- **Decision:** What replaces the Fuse.js defaults on the website
- **Options considered:** (A) tune Fuse.js settings (threshold, weights); (B) my own word-level search in plain JavaScript; (C) Fuse.js plus a synonym/typo layer in front of it
- **Chose:** B, `js/search.js`
- **Why:** The baseline failures come from letter-level matching ("tem" inside "system", "wind" in "window", "asdfgh" matching anything). A threshold can't fix that without also losing real typos. Whole words with clear rules (exact, prefix, cut-off, substring and small typos only for words of 5+ letters; synonyms for XRD/SEM/TEM/FIB/electron microscope; ranking by number of words matched) can each be explained in one sentence.
- **Trade-off:** About 250 lines I own and must maintain, instead of a library. The synonym list is hand-made and will never be complete. Some rules were written with the test queries in view, so there's a risk of overfitting; queries I didn't write tests for need to be tried by hand.
- **How I verified it:** 14/15 on the 15 test queries. The overfitting risk was checked on 2026-12-08 with 17 held-out queries: 10 worked well, 5 weak, 2 unsupported (`tests/test_queries.md`).

### 37. Handling names cut off at 30 characters
- **Decision:** How search treats names the source system truncated
- **Options considered:** (A) ignore it; (B) let the last word of a 30-character name match as the start of a query word ("Dif" → "diffraction") but never as an exact word ("Tem" ≠ "TEM"); also, if a 29–30-character name ends with query word *i*, assume query word *i+1* was cut off; (C) fix truncated names by hand in the data
- **Chose:** B
- **Why:** 191 names are exactly 30 characters (none longer), so truncation is common. B finds "MiniFlex 6g Benchtop x-ray Dif" for XRD, stops "BTX-475 … Benchtop Tem" (a temperature chamber) matching TEM, and ranks "Micromanipulator for Electron" with the electron microscope results. C would mean guessing what the missing text was.
- **Trade-off:** The 29-character rule can also fire on names that were *not* cut, giving a slightly weaker match than deserved. It only applies to multi-word queries, and only when the name's last word matches.
- **How I verified it:** XRD finds "MiniFlex 6g Benchtop x-ray Dif" (test 9 passes), and TEM returns nothing, not "BTX-475 … Benchtop Tem" (test 6 passes). Known side effect, found while preparing the stranger test: `propeller` matches "Laser Oscillator/Amplifier Pro".

### 38. Keeping Fuse.js in the project
- **Decision:** What to do with Fuse.js now that the site doesn't use it
- **Options considered:** (A) delete it; (B) keep it, used only by `js/search_baseline.js` for the test page
- **Chose:** B
- **Why:** The before/after numbers must be reproducible: anyone can open `tests/run_tests.html` and see both runs side by side.
- **Trade-off:** One unused-by-the-site file in `lib/`; the header comments in `index.html` and `search_baseline.js` explain why it's there
- **How I verified it:** `tests/run_tests.html` still runs the Fuse.js baseline next to the improved search (7/15 vs 14/15).

### 39. The failing "electron microscope" test
- **Decision:** What to do when "Semtester 1000 SEM" (not in the expected set) ranks #2 and the query fails rule 3 (2 of top 3 relevant)
- **Options considered:** (A) leave the test unchanged and report the failure; (B) add the Semtester to "should return" (it is believed to be an SEM accessory)
- **Chose:** A
- **Why:** Changing a test after seeing the result moves the target. A reported 14/15 with a known, explained miss is more credible than 15/15.
- **Trade-off:** The headline number is one lower; the miss has to be explained in the presentation
- **How I verified it:** The test is unchanged and still fails in the same way (2 of top 3 relevant) in every run, including 2026-12-08.

### 40. How the department filter works
- **Decision:** How visitors narrow results by department
- **Options considered:** (A) buttons, one department at a time; (B) toggle buttons, any combination; (C) a dropdown
- **Chose:** A mix of A and B: an "All departments" button plus one toggle button per department. Nothing selected = all; selecting every department resets to "All".
- **Why:** Looks and works as simply as A for the common case (one department), but still lets a visitor compare two departments. Buttons are visible at once and easy to tap on a phone, unlike a dropdown.
- **Trade-off:** More states than A (any combination), so the "pressed" look of each button must be clear (`aria-pressed` for screen readers)
- **How I verified it:** I tested it ("tested it, everything works", Section 7), and Claude Code checked 5 links (PROMPT_LOG #8). The "reset to All" part was later revised by decision 56.

### 41. What the counts on the filter buttons show
- **Decision:** Which number appears on each department button
- **Options considered:** (A) matches for the current search; (B) fixed department totals
- **Chose:** A
- **Why:** Tells the visitor at a glance which department has what they're looking for (e.g. "wind tunnel": Mechanical Engineering 3, others 0), so they never filter themselves into an empty page without warning.
- **Trade-off:** The numbers change while typing, which some visitors may find busy
- **How I verified it:** `wind tunnel` with Bioengineering selected shows the empty state while the Mechanical Engineering button shows 6 (PROMPT_LOG #8). In the stranger test, the friend used the counts to solve Task 3 (finding 6).

### 42. What the address bar remembers
- **Decision:** What is saved in the URL so a search can be shared or bookmarked
- **Options considered:** (A) the search only (`?q=`); (B) the search and the selected departments (`?q=…&dept=…`)
- **Chose:** B, updated with `history.replaceState` (in place, not a new history entry per keystroke)
- **Why:** A link reopens exactly what the visitor was looking at, e.g. to send a colleague "microscopes in Bioengineering"
- **Trade-off:** Slightly more code; unknown department names in a hand-edited link are ignored rather than shown as an error
- **How I verified it:** `?q=microscope&dept=Bioengineering` reopens 34 of 62 results; `dept=Nonsense` is ignored (PROMPT_LOG #8).

### 43. Text colour on UTD orange (accessibility)
- **Decision:** What colour text goes on orange buttons (Search, skip link)
- **Options considered:** (A) white text on #E87500, the usual brand look; (B) near-black text (#1B1F1D) on #E87500; (C) a darker orange with white text
- **Chose:** B (proposed by the AI while building Section 8; confirmed by me)
- **Why:** White on this orange measures 3.0:1, below the 4.5:1 WCAG AA minimum for normal text. Near-black on the same orange is 5.5:1 and keeps the official brand colour unchanged; C would mean a non-brand orange.
- **Trade-off:** Looks slightly less like UTD's own buttons, which use white text
- **How I verified it:** Contrast measured with the WCAG formula: near-black on #E87500 = 5.5:1, white = 3.0:1.

### 44. Keyboard focus outline colours
- **Decision:** Colour of the outline that shows which element has keyboard focus
- **Options considered:** (A) orange everywhere (brand accent); (B) green on the light page, orange on the green banner, dark inside the white search box
- **Chose:** B (proposed by the AI; confirmed by me)
- **Why:** An outline needs 3:1 against what's around it. Orange on the light page is only 2.8:1; green on the page is 9.8:1, and orange on the banner is 3.5–4.6:1.
- **Trade-off:** Three outline colours instead of one, each explained in a CSS comment
- **How I verified it:** Contrast measured with the WCAG formula: green outline on the page 9.8:1, orange on the banner 3.5–4.6:1 (PROMPT_LOG #9).

### 45. Department buttons on phones
- **Decision:** How the 4 filter buttons fit on a narrow screen
- **Options considered:** (A) wrap onto extra lines; (B) one row that scrolls sideways
- **Chose:** A (proposed by the AI; confirmed by me)
- **Why:** Every department and its count stays visible; buttons hidden off the edge of a sideways-scrolling row are easy to miss
- **Trade-off:** Takes 3 lines on a 375px phone, pushing the first card down by about 90px
- **How I verified it:** Measured at 375px: all four buttons and their counts are visible on 3 lines, with no sideways scrolling. Passed my phone checklist (PROMPT_LOG #13).

### 46. The "quick search bar"
- **Decision:** What makes searching quicker once results are long
- **Options considered:** (A) a search bar that stays pinned to the top while scrolling; (B) suggestions as you type (dropdown of matching equipment/people); (C) keyboard shortcuts: `/` jumps to the search box, `Esc` clears it
- **Chose:** A + C now; B is parked for the "above and beyond" section
- **Why:** A helps most on phones and long result lists and needs almost no JavaScript; C is about 15 lines. B is the most work to make accessible (arrow keys, screen-reader announcements), so it waits until the core site is finished.
- **Trade-off:** A takes about 70px of screen height while scrolling. C's `/` is a single-key shortcut, which WCAG 2.1.4 discourages (a speech-input user could trigger it by accident); here it only moves the cursor to the search box, the same as on GitHub and YouTube, so the harm is small.
- **How I verified it:** The pinned bar and both shortcuts were tested in headless Chrome, including the `/` scroll bug that was found and fixed, and then on the live site (PROMPT_LOG #10–11). B was not built.

### 47. The audit counts "NA" text as missing
- **Decision:** What to do now that the comments pass found that `audit_data.py` (pandas default settings) counts 10 cells containing the text "NA"/"N/A" as missing (Model 2 + 3, Serial 5)
- **Options considered:** (A) leave the code and document the behaviour in its comments; (B) read cells as literal text, like `build_data.py`, and update the earlier logged counts
- **Chose:** A
- **Why:** The audit is a snapshot of what I saw before cleaning, and its numbers are already quoted in earlier entries. The website data is unaffected: `build_data.py` reads every cell as literal text and handles "NA" on purpose (decision 10).
- **Trade-off:** The audit's missing counts for Model and Serial are 10 higher than the truly empty cells; anyone comparing the two scripts' numbers needs the comment in `count_missing()`
- **How I verified it:** Compared the audit's counts with the build's literal reading: they differ by exactly the 10 "NA"/"N/A" cells (Model 2 + 3, Serial 5). The build output is unaffected (4 checks pass).

### 48. Finger-sized tap targets on touch screens
- **Decision:** How big buttons must be on touch screens
- **Options considered:** (A) keep the sizes from Section 8; (B) at least 44px tall on touch screens only (`@media (pointer: coarse)`), for example chips, filter buttons, the search box and button, "Show more"
- **Chose:** B (part of the mobile check I asked for)
- **Why:** Measured at 375px: chips were 34px, filters 35px, search box and button 43px, below Apple's 44px minimum (Google: 48dp), so they're easy to miss or mis-tap. `pointer: coarse` targets fingers rather than screen width, so tablets get it too and desktop mice are unaffected.
- **Trade-off:** Taller buttons push the first result card down: 608 → 655px at 375px wide, 733 → 798px at 320px (screen height 812px). Left for after the phone test (see PROMPT_LOG #13).
- **How I verified it:** Re-measured at 375px: every target is at least 44px except the keyboard-only skip link (40px). My phone checklist passed (PROMPT_LOG #13).

### 49. Outside help during the stranger test
- **Decision:** What the friend may do if they don't know what the equipment is called (the tasks leave out equipment names on purpose)
- **Options considered:** (A) website only, no outside help; (B) allow Google or an AI if they reach for it themselves, never suggest it, and record it; (C) tell them at the start that Google is allowed
- **Chose:** B
- **Why:** A real visitor who doesn't know a machine's name would look it up, so B is the most realistic. Recording it shows exactly where the site falls short: "had to Google the name first" means the search didn't understand their words. A risks Task 2 simply failing and teaching little; C invites Googling and hides whether the site works on its own.
- **Trade-off:** A success that needed Google is weaker evidence for the site than one without; the results table has to show which kind each success was
- **How I verified it:** The rule was written into `tests/user_test.md` before the test and used in the test on 2026-12-08. The friend's write-up mentions no outside lookups.

### 50. What to change after the stranger test
- **Decision:** Which of the changes suggested by the stranger test to make before the demo on Thursday
- **Options considered:** (1) make the "Not listed → ask the department" hint easy to see; (2) show Off-site only when "Yes"; (3) a "no close matches" message for weak results; (4) mark names cut off at 30 characters; (5) synonyms from the friend's words, each with a new test query; plus linking names to the UTD directory
- **Chose:** 1, 2 and 4 now; 5 then 3 only if there's time; the directory link goes on the "next steps" slide
- **Why:** 1, 2 and 4 are small, fix things a real visitor tripped over, and don't touch search ranking, so the 14/15 test score can't change. 3 needs a rule for what counts as a "weak" match plus tests, too risky two days before the demo. The directory link needs a URL format I'd have to check, and wrongly ordered names could point to the wrong person.
- **Trade-off:** The biggest finding (confident wrong results) isn't fixed before the demo; I'll present it as a finding and a next step instead
- **How I verified it:** After changes 1, 2 and 4, the search tests were still 14/15 and `equipment.json` was unchanged. Changes 3 and 5 were not made; purpose words were later handled by the capability search (decision 59).

### 51. Off-site row only when "Yes"
- **Decision:** Whether cards keep showing "Off-site: No" / "Off-site: Not recorded"
- **Options considered:** (A) keep all three states on every card (decision 32 B); (B) show the row only when "Yes"; (C) keep the row but rename it to something clearer, e.g. "Kept off campus?"
- **Chose:** B (revises decision 32 for this row only)
- **Why:** The stranger test showed visitors read the row as jargon. It's "Yes" on just 2 of 1,406 listings, so on 1,404 cards it took space without helping anyone. Renaming (C) would still put a near-useless row on every card.
- **Trade-off:** Cards no longer tell "No" apart from "never recorded". That difference is still in `equipment.json` (decision 11), just not displayed. I originally chose to always show every row (decision 32), and evidence from a real visitor changed my mind for this one row.
- **How I verified it:** Only the 2 "Yes" listings show the row ("Galileo Med 25 TT TILT Table", "Spectralis Tracking OCT Sys"); none of the 24 centrifuge cards has it (PROMPT_LOG #16).

### 52. What a card shows when no contact person is named
- **Decision:** How to make the next step obvious on the 622 listings with no contact (the stranger test showed the small grey "Ask the ... department" hint was missed)
- **Options considered:** (A) keep "Not listed" but make the hint stand out (dark, normal size, with an arrow); (B) show the department as the contact itself, e.g. "Mechanical Engineering department", with a grey "No named person in the records" underneath; (C) A or B plus a link to each department's web page
- **Chose:** B
- **Why:** The visitor's question was "who do I ask?", and they looked where the name normally goes. B answers there. The department is data we do have, so nothing is invented, and the grey line keeps it honest that no person is named. C would need 3 department URLs checked before the demo.
- **Trade-off:** At a glance a department can look like a named contact; the grey line and the word "department" have to carry that difference. Still no email or phone number: a department web link (C) is a next step.
- **How I verified it:** `wind tunnel`: the two tunnels with no contact show "Mechanical Engineering department / No named person in the records", and no card says "Not listed" in the contact area (PROMPT_LOG #16).

### 53. Marking names cut off at 30 characters
- **Decision:** How to stop names cut off by the source system ("Upgrade Kit SEM Workstation Wi") looking like a bug in this site, as they did in the stranger test
- **Options considered:** (A) a grey "…" after every name that is exactly 30 characters (191 names), with hover text explaining the 30-character limit; (B) "…" only when the last word never appears as a whole word in any other name; (C) no mark on the cards, one sentence in the "About this data" note
- **Chose:** A
- **Why:** No name is longer than 30 characters, so 30 is clearly the source system's limit and most 30-character names are cut. A is simple and uses the same `CUT_NAME_LENGTH` the search already uses (now exported from `search.js`, so the two can't disagree). B is a guess with more code two days before the demo; C wouldn't be seen at the moment of confusion.
- **Trade-off:** Complete names that happen to be exactly 30 characters also get a "…" (e.g. "Nikon A1-R Confocal Microscope"). The hover text says "may be incomplete" to stay honest, but hover text doesn't appear on phones. Screen readers skip the "…" and hear "(name may be cut off in the source records)" instead.
- **How I verified it:** At the time, browsing all 1,406 cards showed exactly 191 marks. Replaced by decision 57.

### 54. Link preview tags and tab icon
- **Decision:** What a pasted link and the browser tab show (the site had no tab icon and no Open Graph tags, so email/Teams/Slack showed a generic preview)
- **Options considered:** Icon: (A) inline SVG data URI in `index.html`; (B) a separate `favicon.ico`/`.png` file; (C) the UTD logo. Preview: (A) text-only tags (`og:title`, `og:description`, `og:type`, `og:url`, `twitter:card` = summary); (B) the same plus a preview image (`og:image`, 1200×630)
- **Chose:** icon A, a simple magnifying glass in UTD orange on UTD green; preview A, plus `og:url` (not in the task list, but it tells apps the one official address of the page)
- **Why:** The task allowed an inline SVG, and it needs no extra file. The UTD logo is trademarked, so C was ruled out. A preview image would have to be designed and stored, and the task said none was needed. The preview text reuses the existing title and meta description, so there's one wording to maintain.
- **Trade-off:** Older Safari versions may not show SVG tab icons (not checked on Safari). With no image, previews are small text cards. Apps cache previews, so a link pasted before this change may still show the old preview for a while.
- **How I verified it:** After pushing, the live page had all five tags and the icon link. The icon was rendered at 16px and 96px. Not checked: a real Slack/Teams/email preview, or Safari.

### 55. Highlighting matched words in equipment names
- **Decision:** How to decide which words of a name to highlight
- **Options considered:** (A) highlight wherever the visitor's typed text appears in the name (simple text search); (B) a new exported helper in `search.js` that uses the search's own `normalize()` and `compareWords()`; (C) skip it and put it on the next-steps list
- **Chose:** B (the task said: highlight only in the name, keep using DOM nodes, never innerHTML, don't touch ranking, revert if it takes over 30 minutes)
- **Why:** A would disagree with the search: "printers" wouldn't highlight "Printer", "osciloscope" wouldn't highlight "Oscilloscope", "3d" wouldn't highlight "3-D", and synonyms ("sem" → "Scanning Electron Microscope") would show nothing. Reusing the search's own comparison means a word is highlighted exactly when the search counts it. The helper only reads the query, so scores and ranking can't change (still 14/15).
- **Trade-off:** About 35 more lines in `search.js`. Listings found through another field (e.g. `Paul Rice`, a contact) or through the cut-off-name rule show no highlight in the name. A wrong match is now visible: `propeller` highlights the "Pro" in "Laser Oscillator/Amplifier Pro", which shows *why* it matched.
- **How I verified it:** Search tests still 14/15, so ranking is untouched. `3d printer` → "[3-D] [Printer]", `osciloscope` → "[Oscilloscope]", and a query with HTML in it was shown as text (PROMPT_LOG #20).

### 56. Selecting every department no longer jumps to "All departments"
- **Decision:** What happens when a visitor switches on every department one by one
- **Options considered:** (A) keep decision 40: once every department is on, reset to "All departments"; (B) keep exactly what was clicked, all three department buttons lit, with "All departments" switched on only by clicking it (or by switching every department off)
- **Chose:** B (revises the last part of decision 40), after using the site myself
- **Why:** With A, the button I had just clicked never lit up. The whole row changed instead, so it felt like the page was jumping and ignoring my click. A visitor should see their click take effect. The results are identical either way, because all three departments = everything.
- **Trade-off:** There are now two ways to show everything ("All departments", or all three ticked), so the state isn't unique any more; a link with all three `dept=` values is longer than the plain one. The summary line also had to handle three names, so it now uses the browser's list formatting ("A, B, and C") instead of "A and B and C".
- **How I verified it:** Clicking all three departments keeps all three lit, with the same 62 `microscope` results as "All". A reload keeps them, and "All departments" still resets (PROMPT_LOG #22).

### 57. Cut-off names: a note on tap, click or hover instead of "…"
- **Decision:** How cards handle names cut off at 30 characters, after I decided I didn't like the "…" from decision 53
- **Options considered:** I first wanted the card to expand on a long hover or a click and show the full name sliding. Claude Code pointed out that there's no full name to show: the departments' records stored only 30 characters, and every other detail is already on the card. Remaining options: (A) remove the "…" and show names exactly as stored; (B) tapping, clicking or hovering the name explains the 30-character limit; (C) build the expanding card anyway (more code, neighbouring cards shift, and it would only reveal the same name plus B's note)
- **Chose:** A and B together. No "…"; the 191 names that are exactly 30 characters get a dotted underline, and a tap, a click, or resting the mouse for half a second opens a short note.
- **Why:** The "…" made it look like the site was hiding part of the name. A shows the name exactly as recorded, and B still answers "why does this name look broken?" for anyone who wonders. Unlike the old hover-only tooltip, B works on phones (tap). The note floats over the card, so nothing else on the page moves.
- **Trade-off:** A dotted underline is a weaker hint than "…", so some visitors may never discover the note. The note covers the card's details while it's open (tap anywhere or press Esc to close). Complete names that happen to be exactly 30 characters still get the note, which says "may be cut off" to stay honest.
- **How I verified it:** Click, tap (375px phone), hover (hidden at 0.2s, shown at 0.9s) and Esc were all checked in Chrome. No "…" anywhere; tests 14/15 (PROMPT_LOG #23).

### 58. A saved list, grouped by who to contact
- **Decision:** Whether and how visitors can collect several pieces of equipment while they keep searching
- **Options considered:** (A) the full version: side panel, drag to reorder, click an item to jump to its card (about a day, most risk); (B) a lean version: "Save" on each card, a "Saved list (n)" button, a panel grouped by contact with department and location, "Remove", "Copy list", kept in the browser; no reordering or jumping; (C) don't build it, put it on the next-steps slide
- **Chose:** B (my idea, not from the stranger test)
- **Why:** A visitor planning a project usually needs several machines. Grouping by contact turns "5 machines" into "3 people to email", the visitor's real next step, which makes reordering mostly unnecessary. The list shows department and location itself, so there's no need to jump to a card that may not be in the current results. Drag-and-drop is hard to make work with a keyboard and on phones, and A was too risky two days before the demo.
- **Trade-off:** No evidence from a user test (my own idea). The list lives in one browser (`localStorage`), not across devices. Items are saved by `source_rows`, so rebuilding the data with different row numbers would drop saved items (they're skipped, not shown wrong). The floating button can cover part of a card on a phone while scrolling. Every card gains one more button to tab past.
- **How I verified it:** Claude Code checked saving across searches, a reload, the grouped panel ("4 items · 3 contacts"), Copy, Remove, Esc and the phone layout (PROMPT_LOG #24). Then I tested it myself on the live site: "tested it, everything works".

### 59. Purpose search: finding equipment from what the visitor wants to do
- **Decision:** How the search should find equipment when the visitor describes a task ("separate blood samples", "drone propeller") instead of naming the machine. The brief says the equipment "may not be widely known to potential users", and both the stranger test (`tests/user_test.md`) and the held-out check (`tests/test_queries.md`) failed on exactly these searches. I asked for it to be built "extensively" as the final feature before the demo.
- **Options considered:** (A) a hand-written capability map in its own file (`js/capabilities.js`): 31 needs, each with the phrases a visitor might type ("asks"), the name phrases that identify its equipment ("finds") and known false matches ("excludes"); (B) more entries in the existing synonym list (decision 50), word to word; (C) AI "embeddings" (meaning-based search from a language model), which would need a model file or an outside API: a new dependency, and no way to explain why a result appears
- **Chose:** A. Claude Code chose it, because I'd asked it to work without stopping for each choice; I'm recording the options here so the choice can be checked.
- **Why:** A is plain data that anyone can read and correct, needs no new dependency, and every suggestion can be explained ("this is a centrifuge, listed under Separate samples"). B can't express "only when these words appear together" ("spin" alone also means spin coating), so it would add many wrong matches. C would hide the reasoning, and an outside API would mean sending the internal equipment data to someone else's service. How it ranks: a listing that matches the visitor's own words still comes first; purpose matches are added with half the score of an exact name match, most typical equipment first. Two smaller search changes came with it: more common words ("of", "for", "how", …) are ignored, and in "heat map of a circuit board" the main word is the one before "of" ("map", not "board").
- **Trade-off:** The map only knows what was written into it. On 15 held-out searches written before the code: 5 pass, 3 partial, 7 fail (before: 0 pass, 1 partial). Needs that aren't in the map (sterilizing, water purification) find nothing useful, and a stray word in a name can push a suggestion down to #2 or #3. It's hand-written by Claude Code from general knowledge about equipment types, so some placements may be wrong; each need's list is in one place to review. Searches return more results than before (e.g. "separate blood samples" 3 → 27), with the purpose matches first.
- **How I verified it:** Tests written and committed before the code (commit 0bbcdf2): 18 purpose tests, 0/18 before → **18/18** after, and the original 15 stay at **14/15**. The map was frozen (commit 4132ba0) before the 15 held-out searches were run once; results recorded as they came out, nothing changed afterwards. While building it, every need's list of equipment was read through by Claude Code to remove false matches (PROMPT_LOG #26).

### 60. "Browse by what you need" tiles, and labelling suggested equipment
- **Decision:** How to show the purpose search on the page, so visitors who don't know what to type can still start, and so a suggested centrifuge for "separate blood samples" doesn't look like a mistake
- **Options considered:** For the tiles: (A) a click fills the search box with the need's description and searches it; (B) a click shows exactly that need's equipment, with a banner naming the need and a way back; (C) no tiles, only typed searches. For explaining results: (D) a line under the summary naming the needs the search was read as, plus a "Suggested for: …" tag on cards that match by purpose but share no word with the search; (E) nothing extra
- **Chose:** B and D (Claude Code, same reason as decision 59)
- **Why:** With A, the tile's count wouldn't match its results: typing "separate samples" also brings in "SAMPLE CELL NOVOCONTROL" by its name, so a tile saying 24 would show 26. With B the number on the tile is exactly the number of cards a click shows (checked for all 31), and the link can be shared (`?need=separate`). D answers "why is this here?" on the card itself; without it, cards with no highlighted word looked like errors. Only 8 tiles show at first (4 on a phone), so the equipment list still starts near the top.
- **Trade-off:** One more state to understand (a chosen need, as well as a search and a department filter); typing anything leaves it. 31 tiles is a lot to scan, and "Show all" hides most of them at first. The tag adds a line to some cards.
- **How I verified it:** Claude Code checked in Chrome (local files, desktop and 375px phone): tiles shown only when the box is empty; a click shows the banner, the right cards and `?need=…`; department filter inside a need ("15 of 15 … in Bioengineering"); "← All needs" and Esc go back; the note's buttons open the need; a shared `?need=freeze` link works and an unknown id is ignored; every tile count equals its results; no sideways scroll on the phone; tiles and buttons at least 44px on touch screens; no console errors. Tests still 14/15 and 18/18 in `tests/run_tests.html`.
