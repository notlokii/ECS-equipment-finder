# ECS Equipment Finder

A prototype website that helps external visitors, such as industry partners and prospective collaborators, search research equipment in UT Dallas's Erik Jonsson School of Engineering and Computer Science (ECS), and see who manages each item.

Visitors type keywords (e.g. "electron microscope", "3D printing") and get matching equipment, with the faculty member or custodian to contact for each item. Visitors who don't know what a machine is called can describe what they want to do ("separate blood samples", "drone propeller") or browse by need, and the site suggests the equipment used for it.

**Live site:** https://notlokii.github.io/ECS-equipment-finder/ (GitHub Pages)

> **Status:** the data pipeline and the website are complete. Search quality is measured with 15 test queries: **14/15 pass** (up from 7/15 for an off-the-shelf fuzzy search). Searching by purpose is measured with 18 more: **18/18 pass** (up from 0/18), plus 15 held-out searches written before the code (5 pass, 3 partial, 7 fail; see below).

---

## Repository layout

```
data/raw/                      original Excel workbooks (not committed: internal data)
data/clean/equipment.json      cleaned dataset the website loads (generated)
data/clean/data_quality_report.md   what was cleaned, merged and dropped, with counts (generated)
scripts/audit_data.py          read-only audit of the raw workbooks
scripts/build_data.py          cleaning pipeline: raw workbooks -> equipment.json + report
index.html                     the website's only page (structure)
css/style.css                  how it looks (UTD colours, cards, phone layout, accessibility)
js/app.js                      what it does (loads the data, cards, filter, paging, address bar, shortcuts)
js/search.js                   the search the site uses (word-level matching, purpose matching, ranking)
js/capabilities.js             what each kind of equipment is for: 31 needs, the words visitors use for them, and how to recognise that equipment
js/saved.js                    the saved list: Save buttons, the panel grouped by contact, Copy list
js/search_baseline.js          the first search (Fuse.js defaults), kept only for before/after tests
lib/fuse.min.mjs               Fuse.js 7.5.0, unmodified, used only by search_baseline.js
tests/test_queries.md          the 15 search tests and 18 purpose tests (written before the code), the held-out checks, with results
tests/run_tests.html           runs every test against both searches, side by side
DECISIONS.md                   every design decision: options, choice, why, trade-off, verification
PROMPT_LOG.md                  every use of AI tools: goal, output, my changes, verification
```

## How to run

Requires Python 3 with pandas and openpyxl:

```bash
python3 -m pip install pandas openpyxl

python3 scripts/audit_data.py    # read-only report on the raw workbooks
python3 scripts/build_data.py    # builds data/clean/equipment.json and the quality report
```

Put the three workbooks in `data/raw/` first. `build_data.py` never modifies them. It ends with built-in checks and exits with an error if any check fails.

### The website
Plain HTML, CSS and JavaScript: no framework, no build step, nothing to install. Browsers won't load the data from a file opened straight from disk, so serve the folder:

```bash
python3 -m http.server
# site:   http://localhost:8000
# tests:  http://localhost:8000/tests/run_tests.html
```

Features:
- **Search** by equipment, manufacturer, model or person, with results updating as you type.
- **Search by purpose:** describe what you want to do and the site suggests the equipment for it, even when none of your words are in its name: "grow bacteria" finds incubators, "keep samples frozen" finds freezers, "drone propeller" finds wind tunnels. A line under the summary names the need the search was read as, and suggested cards say "Suggested for: …".
- **Browse by what you need:** with the search box empty, tiles such as "Separate samples" or "See heat (thermal cameras)" show what each kind of equipment is for and how many listings there are; a click shows exactly those listings (`?need=separate`).
- **Highlighted matches:** words in an equipment name that match the search are highlighted, using the same matching rules as the search (so "printers" highlights "Printer" and a typo like "osciloscope" highlights "Oscilloscope").
- **Saved list:** a "Save" button on every card collects equipment across searches. The "Saved list" panel groups it by who to contact ("4 items · 3 contacts"), and "Copy list" copies it as text, ready to paste into an email. Kept in the browser, so it survives a reload.
- **Department filter:** buttons with live counts for the current search; any combination can be selected.
- **Example searches** under the box, one click each.
- **Shareable links:** the address bar keeps the search and filter (`?q=microscope&dept=Bioengineering`).
- **Pinned search bar** while scrolling. Keyboard: `/` jumps to the search box, `Esc` clears it.
- **Cards** show every detail field and say "Not listed" for unknown values. A listing with no contact shows the department as the contact, marked "No named person in the records". The Off-site row appears only when an item is kept off campus. Names the source system cut off at 30 characters are shown exactly as stored, with a dotted underline; tapping, clicking or resting the mouse on them explains that the records keep only 30 characters. Merged duplicates show a quantity badge ("8 units").
- **Link previews and tab icon:** pasting the link into email, Teams or Slack shows the site's title and description; the browser tab shows a magnifying-glass icon (not the UTD logo).
- **Accessibility:** all text meets WCAG AA contrast (measured), keyboard focus is always visible, results are announced to screen readers, and hover animations are off for visitors who ask for reduced motion.

---

## The data

Three workbooks, one per department, with 1,553 rows in total:

| Department | Rows in | Listings out |
|---|---|---|
| Bioengineering | 546 | 522 |
| Materials Science & Engineering | 432 | 409 |
| Mechanical Engineering | 575 | 475 |
| **Total** | **1,553** | **1,406** |

### How the sheets were combined
Each department names its columns differently. The pipeline maps them into one shared format: **name, manufacturer, model, contact, location, department, offsite**.
- "Owner" (Materials Science) and "Custodian" (the other two) both become **contact**. This is the step that makes the sheets combinable.
- Columns a sheet doesn't have stay **empty, not guessed**. Materials Science has no Model column; only Bioengineering records Offsite.
- Internal columns (Acquisition Date, Profile Id, Dept Unit, Area Id, Area Descr) are left out, each with a written reason. Serial numbers are kept internally only, as evidence for the report, and are never published.
- Every row is tagged with its source file and Excel row number, so any listing can be traced back to the original cell.

### How inconsistent and missing data was handled
- **Unknown values:** blank cells, single-space cells, the "Required" placeholder (including typos like "Requied" and "RequiredFrom User"), "NA" and "N/A" all become one empty value. The website shows them as "Not listed".
- **Whitespace and stray quotes** are cleaned, so identical items are recognised as identical.
- **Contact names** are written in at least five formats ("First,Last", "LAST,FIRST", lowercase, "Last,First Middle", typos). The pipeline standardizes them to "First Last" and prints every name it can't settle for manual review. 47 hand-checked fixes are applied, most backed by an official UTD page, so **284 raw spellings become 220 people, each shown under exactly one name**.
- **Duplicate rows** are multiple physical units of the same item, not errors. Serial numbers confirm this: in the merged Materials Science listings, 25 rows have readable serials and all are different. Rows identical in every public field become one listing with a **quantity**. 70 listings were merged from 217 rows, and every merged row is listed by its Excel row number.
- **Nothing is silently dropped.** Every dropped column, blanked value and merged row is printed by the script and summarized in `data/clean/data_quality_report.md`.

How much is unknown after cleaning:

| Field | Unknown rows | Why |
|---|---|---|
| contact | 669 | blank in the source |
| model | 664 | 432 never recorded (Materials Science has no Model column), 232 blank or placeholder |
| manufacturer | 431 | blank or placeholder |
| offsite | 1,007 | never recorded by two departments (kept empty, not "No"; cards show the Off-site row only when it's "Yes", decision 51) |

### How the output is verified
`build_data.py` ends with four checks against the `equipment.json` file it wrote:
1. **No rows lost:** the quantities add up to 1,553, the row count from the independent audit.
2. **Every contact traces to the source:** raw names are re-read directly from Excel.
3. **No person appears under two display names:** this check uses only the output, not the name rule. It was added after an independent rebuild showed the previous checks couldn't catch split names.
4. **No serial numbers are published.**

Each check was tested by deliberately breaking the output and confirming that it fails.

### How results are made relevant
**Tests first.** Before writing any search code, I wrote 15 test queries from the real data (`tests/test_queries.md`). Each has a set of listings it must find and a set it must not show near the top. A query passes only if (1) every expected listing is found, (2) no unwanted listing is in the top 10, and (3) at least 80% of the top results are expected ones. Rule 3 was added after the first run, because without it a search could "pass" with 343 mostly irrelevant results. The baseline was re-scored with the same rules.

**Baseline: Fuse.js, an off-the-shelf fuzzy search, passed 7/15.** It compares letters, not words, so:
- "TEM" matched "sys**tem**" and "**tem**perature" (609 results);
- "SEM" matched "as**sem**bly";
- "wind" matched "**wind**ow";
- "asdfgh" returned 33 random results;
- "XRD" found nothing, because the data only says "X-ray Diffraction".

**Improved search (`js/search.js`): 14/15, mean recall 100%.** It compares whole words, and each rule answers a specific problem:

| Problem in the data or the query | What the search does |
|---|---|
| Short words cause false matches ("tem" in "system") | Query words under 5 letters only match whole words exactly |
| Typos in the data ("Mircoscope", "Osilloscope") | Fixed on both sides before comparing |
| Typos by the visitor ("osciloscope") | Words of 6+ letters tolerate 1 wrong letter (2 for 9+ letters) |
| Different forms ("3D printing" vs "3-D Printer") | "3-D" becomes "3d"; endings like -s, -ing, -er are removed |
| Abbreviations not in the data (XRD, SEM, TEM, FIB) | A small synonym list ("XRD" also searches "x-ray diffraction") |
| Names cut off at 30 characters ("…x-ray Dif") | A cut-off last word can match the start of a query word, but never counts as a whole word ("…Benchtop Tem" ≠ TEM) |
| Compounds written as one word ("Windtunnel") | The query is also tried with its words joined |

**Ranking:** listings that match more of the query's words come first. Then comes a score: a match in the name counts more than in the contact, manufacturer or model, and an exact match more than a typo match. Ties are sorted A–Z, so results are always in the same order.

**Searching by purpose (decision 59).** A visitor who doesn't know a machine's name describes the job instead, and those words usually aren't in any name: 0 of 18 such tests passed with either search. `js/capabilities.js` is a hand-written map of 31 needs. For each it lists the phrases a visitor might type ("blood", "spin sample"), the name phrases that identify the equipment ("centrifuge", "sorvall st8") and known false matches ("centrifugal fan"). A search that matches a need adds that need's equipment, ranked after listings that contain the visitor's own words, most typical first. Results:
- the 18 purpose tests (written and committed before the code): **0/18 → 18/18**; the original 15 stay at 14/15;
- 15 **held-out** searches, also written first and run once after the map was frozen: **5 pass, 3 partial, 7 fail** (before: 0 pass, 1 partial). They fail when the need isn't in the map (sterilizing, water purification) or when a stray word in a name outranks the suggestion. They were recorded as they came out and not fixed afterwards (`tests/test_queries.md`).

**The one failure, left honest:** for `electron microscope`, all 3 expected listings are found, but "Semtester 1000 SEM" (probably an SEM accessory, not in the expected set) ranks #2. I didn't change the test after seeing the result. Some rules were also written with these 15 queries in view, so queries outside the list should be tried by hand.

---

## Use of AI tools

Claude Code and Gemini were used throughout. Every use is logged in [PROMPT_LOG.md](PROMPT_LOG.md), including mistakes the AI made and how they were caught. Every design decision is in [DECISIONS.md](DECISIONS.md). AI output was verified by running the code, by tests that break the output on purpose, by an independent rebuild of the pipeline, and by re-opening every source page an AI cited (all 28 checked on 2026-12-08).

## Known limitations
- 10 reordered contact names and one chosen order (Kyle Jones) have no official source yet; they're labelled UNVERIFIED in `scripts/build_data.py`.
- Spelling variants of the same person that aren't simple reorderings are only fixed if spotted by hand (Steven/Stephen Levene and Viktor/Victor Varner were found and fixed this way, decision 17).
- Equipment descriptions are truncated at 30 characters in the source data; search works around this, but the cards can only show what was recorded.
- The synonym list (5 entries) and the purpose map (31 needs) are hand-made and will never be complete. A need that isn't in the map finds nothing useful (7 of 15 held-out purpose searches failed), and the map's placements were written from general knowledge about equipment types, not checked with each lab.
- Search covers name, manufacturer, model and contact, not location.
- The whole dataset (about 1,400 listings) is downloaded at once. That's fine at this size; tens of thousands of listings would need a server-side search.
- Contact shows a name only; the source data has no email addresses.
- Suggestions-as-you-type were planned (decision 46) but not built; the need tiles and the purpose search were built instead.
