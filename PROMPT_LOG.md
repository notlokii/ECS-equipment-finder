# AI prompt log

Every meaningful use of an AI tool in this project: what I asked for, what the AI produced, what I changed, and how I verified it.
Where an AI tool made a mistake, the entry says so.

**Tools used:** Claude Code (VS Code extension), Gemini (name lookups).

---

## #1: Set up AI context file (2026-12-04)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Give the AI assistant a standing description of the project, my working rules and my logging rules, so I don't have to paste them every session. Checks: the file exists, git ignores it, and the AI follows the rules in later sessions.
- **Prompt (summary):** Pasted the project context (brief, data issues, how I want to work, logging rules) and asked for it to be saved to a file that is added to `.gitignore`.
- **What AI produced:** `CLAUDE.local.md` with my text unchanged (Claude Code loads it automatically) and a `.gitignore` entry for it. Later updated when I changed the working rules for Step 4 ("AI writes one section at a time, explains it, waits for 'next'").
- **What I changed and why:** TODO
- **How I verified:** TODO

## #2: Build the read-only data audit, audit_data.py (2026-12-04)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Write `scripts/audit_data.py` myself, section by section, with the AI as a tutor. Checks: reads every sheet of every .xlsx in `data/raw/`; prints file/sheet, row count and columns; counts missing values including whitespace-only cells; counts "Required" per column; counts duplicated rows; modifies nothing; row counts add up to 1,553.
- **Prompt (summary):** Asked the AI to explain each section (goal, pandas function, 1–2 example lines), set up a commented skeleton for me to fill in, review my code, fix my Python setup, then remove the tutoring comments.
- **What AI produced:**
  - A skeleton with TODO comments and stub functions, and reviews of my code.
  - A diagnosis of why openpyxl "wasn't installed": `pip` was Miniconda's and `python3` was python.org's. Fixed with `python3 -m pip install openpyxl`.
  - At my request, replaced `applymap` with `map` (`applymap` was removed in pandas 3.0).
  - After feedback that "duplicated rows" was ambiguous, changed `count_duplicates` to report both "rows that have an identical twin" and "extra copies".
  - **AI mistakes:** (1) It chose the "one function per check" structure without asking me first (logged as decision 2). (2) It didn't notice that `pd.read_excel` silently turns text like "NA" into missing values, so the audit counted Model "NA" and Serial "NA"/"N/A" as missing without saying so. Found later in Step 4.
- **What I changed and why:** TODO
- **How I verified:** TODO

## #3: Build the cleaning pipeline, build_data.py (2026-12-05 to 2026-12-06)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Read the 3 workbooks, clean and combine them, and write `equipment.json` plus `data_quality_report.md` without modifying the originals. Checks: sum of quantities = 1,553; every contact traces to a raw source name; no serials in the JSON; every merge and drop is logged.
- **Prompt (summary):** The AI writes one section at a time (load, map, clean, names, merge, write, check), explains each section and any unfamiliar functions, and waits for "next". I made the design decisions along the way (DECISIONS.md 5–20).
- **What AI produced:**
  - All 7 sections with comments that explain why, and a test after each section: every `source_row` checked against the real Excel cell; mapped columns compared cell by cell with the source; the checks broken on purpose to prove they fail.
  - Data findings: pandas' silent "NA" conversion; the "Requied" typo; the risk of wiping "Multi Freq Capacitance Bridge"; stray leading quotes; the Mario,Rotea / ROTEA,MARIO merge; Area Descr and Profile Id contents; serials as evidence that duplicates are separate units.
  - A draft ALIASES block (commented out, UNVERIFIED) generated from the review lists.
  - **AI mistakes, all corrected:** (1) Profile Id was first described as an "internal system ID"; it's a shared category code. (2) It claimed "27 merged rows have distinct serials"; the correct figure is 25 of 35. (3) It miscounted the ambiguous name suggestions (said 18 and later 16; actually 19 and later 17). (4) Converting quotes in the ALIASES block turned "don't"/"can't" in comments into `don"t`/`can"t`. (5) It chose `keep_default_na=False` before asking me (logged as decision 5).
- **What I changed and why:** TODO
- **How I verified:** TODO

## #4: Resolve ambiguous contact names (2026-12-06)
- **Tool:** Gemini (lookup) + Claude Code (writing the prompt, applying the results)
- **Goal + acceptance checks:** Put flagged contact names into the correct "Given Family" order using official sources. Checks: each applied fix has an official URL or only reorders words already in the data; build checks still PASS.
- **Prompt (summary):**
  - Round 1: asked Gemini to resolve 30 multi-word names, without requiring sources.
  - Round 2: Claude Code wrote a strict prompt requiring an official utdallas.edu URL and the exact page text for each answer, with NOT FOUND / AMBIGUOUS instead of guessing.
- **What AI produced:**
  - Round 1: an unsourced table with affiliations. Claude Code applied only the entries that reorder or repair words already in the data, and skipped ones that add text not in the data ("Jr.", "Antonio", "P.", "Arellano-Jimenez").
  - Round 2: 25 sourced answers and 13 NOT FOUND. Claude Code applied the sourced rows and kept the NOT FOUND reorderings labelled UNVERIFIED. It flagged that Gemini's "NO" in Part C meant "not found", not "wrong order". It refused one answer ("You Li") because the cited URL slug `.../li-you/` seemed to contradict it. I then opened the page: "You Li" was correct.
  - Final result: 45 aliases; 284 raw spellings → 222 people.
- **What I changed and why:** TODO (incl. Kyle Jones and Dong Qian, decided by me)
- **How I verified:** TODO (e.g. "opened N of the URLs; M confirmed, K wrong/dead → removed")

## #5: Independent rebuild found split contact names (2026-12-06)
- **Tool:** An independent rebuild of the pipeline (outside Claude Code) + Claude Code to add the check
- **Goal + acceptance checks:** Compare `build_data.py` against an independent rebuild. Checks: matching totals; no person shown under two names.
- **Prompt (summary):** Reported that about 27 people appeared under two name spellings although all checks passed, and asked for a check that would catch it.
- **What AI produced:**
  - Confirmed the totals match (1,553 rows; 784 listings with a contact).
  - Showed that the aliases applied since the rebuild had already fixed most splits (3 left), and that the stray quote was already fixed.
  - **Admitted its own mistake:** check #2 ("contacts trace to source") was self-referential. It tested the name rule against itself, so a wrong rule passed.
  - Added `check_no_person_split`, which reads only the output and doesn't use the rule. Proved it works: with ALIASES emptied it FAILS (26 people split) while the old check #2 PASSES on the same output.
- **What I changed and why:** TODO
- **How I verified:** TODO

## #6: Draft the project documents (2026-12-06)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Fill the empty DECISIONS.md, PROMPT_LOG.md and README.md from the session. Checks: every decision and AI use from the session is recorded; the "what I changed / how I verified" parts are left for me; the numbers match the current build output.
- **Prompt (summary):** Asked Claude Code to draft the three documents from this session.
- **What AI produced:** Drafts of all three files. Figures were taken from the latest build run and `data_quality_report.md`. Every "What I changed" and "How I verified" was left as TODO.
- **What I changed and why:** TODO
- **How I verified:** TODO

## #7: Build the website and improve search relevance (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Build the site (Sections 1–5: structure, banner, cards, paging, search box) and then replace the Fuse.js default search with one that passes more of the 15 test queries written *before* the search code (Section 6). Checks: same tests and same rules for both runs; the baseline stays runnable side by side; the site calls search the same way; every rule is explained in comments.
- **Prompt (summary):** Gave the Step 5 brief (simple, polished, plain HTML/CSS/JS + Fuse.js, tests first, measure before/after). Chose to add a stricter scoring rule (rule 3: at least 80% of the top K results relevant) and re-score the baseline, then asked for the improved search.
- **What AI produced:**
  - `index.html`, `css/style.css`, `js/app.js` (cards from a `<template>`, "Not listed" for unknown details, paging 24 at a time).
  - `tests/test_queries.md` and `tests/run_tests.html` / `run_tests.js` (side-by-side runner).
  - `js/search.js`: word-level search (stemming, spelling fixes, synonyms, handling of names cut off at 30 characters, typo tolerance for long words, ranking by number of words matched). `js/search_baseline.js` keeps the Fuse.js version for comparison.
  - Results: baseline **7/15**, mean recall 87% → improved **14/15**, mean recall 100%. The remaining failure (`electron microscope`) was left unchanged on purpose (decision 39).
  - **AI mistakes:** predicted the re-scored baseline at about 8/15 (it was 7/15); briefly hard-coded "asdfgh" in the test runner (fixed before running); changed three planned details without asking first (spelling fixes also applied to the query, typo tolerance from 6 letters instead of 5, a filler-word list).
- **What I changed and why:** TODO
- **How I verified:** TODO

## #8: Department filter, example searches and shareable links (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Section 7 of the website. Checks: department buttons are built from the data; counts follow the current search; any combination of departments can be selected, and selecting all three resets to "All"; example chips fill the box and search; the address bar holds `?q=…&dept=…`, and opening such a link restores the same view; an unknown department in a link is ignored; an empty filtered result says which departments were searched.
- **Prompt (summary):** Asked for Section 7. Chose a mix of single-select and toggle buttons (decision 40), counts for the current search (41), and both search and departments in the URL (42).
- **What AI produced:** Filter, chip and address-bar code in `js/app.js` (`applyFilter`, `createFilterButtons`, `updateFilterButtons`, `handleFilterClick`, `updateAddressBar`, `readAddressBar`); filter styles in `css/style.css`; the " in Bioengineering" wording in the empty state (`index.html`). Tested 5 links in headless Chrome: no filter (1,406 listings); microscope in Bioengineering (34 of 62); wind tunnel in Bioengineering (empty state, Mechanical Engineering shows 6); all 3 departments in the link (resets to All); `dept=Nonsense` (ignored).
- **What I changed and why:** TODO
- **How I verified:** TODO

## #9: Design polish, phone layout and accessibility (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Section 8. A polished, simple look in UTD green/orange with no logo images. Checks: every text/background pair meets WCAG AA contrast (4.5:1 text, 3:1 outlines); visible keyboard focus everywhere; layout works at real phone widths (375px, 390px); long names don't overflow cards; no hover animation for visitors who ask for reduced motion.
- **Prompt (summary):** Asked for Section 8.
- **What AI produced:** A rewritten `css/style.css` (white pill search box with orange button, see-through example chips, cards with an orange top edge, a soft shadow, an orange "units" badge and a green contact name; phone spacing; focus outlines; reduced-motion rule) and a theme-colour tag in `index.html`. Measured contrast with the WCAG formula. White text on UTD orange (3.0:1) and an orange outline on the page (2.8:1) failed, which led to decisions 43–44; the existing skip link also failed and was fixed. Screenshots at 1280px, and at 375px/390px inside iframes, because headless Chrome won't make a window narrower than 500px. Fixed a misaligned card title found in the screenshot.
- **What I changed and why:** TODO
- **How I verified:** TODO

## #10: Pinned search bar, keyboard shortcuts and deployment prep (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Build the "quick search bar" options I chose (decision 46: A pinned search bar + C keyboard shortcuts), then prepare Section 9 (GitHub Pages). Checks: the bar stays at the top while scrolling on desktop and phone; on desktop the filters stay pinned too, on phones they don't; `/` focuses the search box without moving the page and still types a "/" inside the box; `Esc` clears; typing far down the page brings the results back into view; README describes the website and how relevance works; nothing private is committed.
- **Prompt (summary):** Accepted decisions 43–45, chose A + C for the quick search bar (B parked for "above and beyond"), asked for Section 9.
- **What AI produced:**
  - `index.html` split the banner into 3 green blocks, so the search block can stay pinned. Added the `/` / `Esc` hint (hidden on touch screens), plus `css/style.css` and `js/app.js` changes.
  - Interaction tests that drive headless Chrome through its DevTools protocol (scroll, key presses, clicks, iPhone-size emulation) without new dependencies. They found a bug: pressing `/` while scrolled down jumped the page from 1400px to 600px. Fixed with `focus({ preventScroll: true })` and re-tested.
  - README website sections ("How results are made relevant" with the 7/15 → 14/15 numbers, features, limitations), `.nojekyll`, and a scan for local paths and personal details before publishing (none found).
  - **AI mistake:** the scroll-back fix (`scroll-padding-top`) caused the `/` scroll bug above; caught by the interaction test.
- **What I changed and why:** TODO
- **How I verified:** TODO

## #11: Deploy to GitHub Pages and verify the live site (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Publish the site at https://notlokii.github.io/ECS-equipment-finder/ and show that it behaves exactly like the local copy. Checks: every file served with the right content type (browsers refuse ES modules served as the wrong type); private files (raw workbooks, my AI notes file) not reachable; search tests give the same 7/15 → 14/15 on the live site; the 5 filter/link cases and the click/keyboard/phone tests pass on the live site.
- **Prompt (summary):** I pushed the three commits and turned on Pages, but the URL showed GitHub's 404 page. Asked Claude Code to find out why.
- **What AI produced:** Diagnosis with the `gh` CLI: the repo was public and Pages was configured correctly (`main`, root), but no build had ever run, because Pages was enabled *after* the last push, so nothing triggered one. Requested a build (`POST /pages/builds`); the deploy finished in 29 seconds and the site returned HTTP 200. Then ran every check against the live URL: all 9 files served correctly; `data/raw/` and `CLAUDE.local.md` return 404; live search tests 7/15 → 14/15; all 5 links and all 13 interaction steps match the local results.
- **What I changed and why:** TODO
- **How I verified:** TODO

## #12: Comments pass across all code files (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Make every file I may be asked about readable by a new student: a header saying what the file is for and how it connects to the others; comments that explain WHY; no stale comments or finished TODOs. Checks: **no code logic changed** (proved, not assumed); search tests still 14/15; any real bug reported to me, not fixed.
- **Prompt (summary):** Asked for a comments-only pass over index.html, css/style.css, js/app.js, js/search.js, js/search_baseline.js, tests/run_tests.js, scripts/audit_data.py and scripts/build_data.py, with a list of changes per file.
- **What AI produced:**
  - 34 comment edits in 8 files. Main fixes:
    - stale descriptions (the banner gradient direction; "Dimmed" filter buttons; the start-up description; build_data's "Check" step listing 2 of its 4 checks);
    - wrong numbers (the baseline TEM run said "78 wrong results", but the run returned 609; an example of 56 microscope results, which is now 62);
    - an inaccurate rule-3 example in run_tests.js; a garbled `"é"` example in build_data.py;
    - "Decision B" / "see DECISIONS.md" replaced with decision numbers;
    - a header "how it connects" note in every file.
  - Checked the facts behind new comments before writing them: search takes 1.4–5 ms; no raw contact cell has double spaces or a leading quote.
  - Proof that no code changed: Python syntax trees identical before/after (docstrings ignored); JS/CSS/HTML identical with comments stripped; `node --check` passes.
  - Search tests re-run in headless Chrome: still 7/15 baseline, **14/15** improved, same per-query results.
  - **Found, not fixed (my decision):** `audit_data.py` reads sheets with pandas defaults, so its "missing values" counts include 10 cells that contain the text "NA"/"N/A" (Model 2 + 3, Serial 5). The comment now describes this accurately; the code is unchanged.
  - Left open on purpose: the 2 "TODO (me)" notes in build_data.py (checking the Gemini URLs; how Dong Qian's order was confirmed). DECISIONS 24 still has TODOs.
- **What I changed and why:** TODO
- **How I verified:** TODO

## #13: Mobile check at phone widths (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Review the site at 375px (iPhone) for common mobile problems: text overflow, cards wider than the screen, tap targets under ~44px, the banner wrapping badly, the search box and chips at small widths, sideways scrolling. Fix only small layout issues; give me a checklist to run on my real phone against the live site.
- **Prompt (summary):** Asked Claude Code to split the mobile check: it measures in an emulated phone, I test on a real one.
- **What AI produced:**
  - An audit script that drives headless Chrome through its DevTools protocol, emulating a touch phone at 375px and 320px. It draws all 1,406 cards and measures every one.
  - Results: no sideways scrolling, nothing outside the screen, no text overflow in any card; search text 16px (no iPhone zoom).
  - Problems found:
    1. tap targets 34–43px tall (fixed, decision 48);
    2. the search placeholder needs 300px but gets 178px (375) / 123px (320), so it is cut off;
    3. the first result card starts low (655px of 812 at 375 after the fix).
    2 and 3 are left for me to decide after the phone test.
  - The local web server was blocked by a permission check this time, so the audit ran on the live site with the local `style.css` injected into the page (the live site was identical apart from comments). Re-run after the fix: all targets ≥ 44px, except the keyboard-only skip link (40px).
- **Phone checklist results (me):** TODO
- **What I changed and why:** TODO
- **How I verified:** TODO
