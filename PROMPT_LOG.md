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
- **What I changed and why:** I wrote the project context and the rules myself; the AI saved them unchanged. On 2026-12-06 I changed the working rules for Step 4 from "teach, don't do" to "AI writes one section at a time, explains it, and waits for 'next'", and I kept the rule that I make every design decision.
- **How I verified:** The file exists, `git check-ignore` lists it, and the live site returns 404 for it (#11). The AI followed the rules in later sessions.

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
- **What I changed and why:** I wrote the audit code myself in the skeleton. I asked the AI to fix my syntax and to rename the duplicate counts into two clearly labelled numbers, because "duplicated rows" could mean either one.
- **How I verified:** I ran the audit together with Claude Code: 546 + 432 + 575 = 1,553 rows, 142 rows with a twin, 99 extra copies. Re-run 2026-12-08 with the same numbers.

## #3: Build the cleaning pipeline, build_data.py (2026-12-05 to 2026-12-06)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Read the 3 workbooks, clean and combine them, and write `equipment.json` plus `data_quality_report.md` without modifying the originals. Checks: sum of quantities = 1,553; every contact traces to a raw source name; no serials in the JSON; every merge and drop is logged.
- **Prompt (summary):** The AI writes one section at a time (load, map, clean, names, merge, write, check), explains each section and any unfamiliar functions, and waits for "next". I made the design decisions along the way (DECISIONS.md 5–20).
- **What AI produced:**
  - All 7 sections with comments that explain why, and a test after each section: every `source_row` checked against the real Excel cell; mapped columns compared cell by cell with the source; the checks broken on purpose to prove they fail.
  - Data findings: pandas' silent "NA" conversion; the "Requied" typo; the risk of wiping "Multi Freq Capacitance Bridge"; stray leading quotes; the Mario,Rotea / ROTEA,MARIO merge; Area Descr and Profile Id contents; serials as evidence that duplicates are separate units.
  - A draft ALIASES block (commented out, UNVERIFIED) generated from the review lists.
  - **AI mistakes, all corrected:** (1) Profile Id was first described as an "internal system ID"; it's a shared category code. (2) It claimed "27 merged rows have distinct serials"; the correct figure is 25 of 35. (3) It miscounted the ambiguous name suggestions (said 18 and later 16; actually 19 and later 17). (4) Converting quotes in the ALIASES block turned "don't"/"can't" in comments into `don"t`/`can"t`. (5) It chose `keep_default_na=False` before asking me (logged as decision 5).
- **What I changed and why:** I made the design decisions (DECISIONS 5–20). I questioned why Serial Identification and Profile Id were dropped, which led to keeping serials internally as evidence (decision 7, B). I chose to leave Offsite empty instead of "No" where it was never recorded (decision 11), turned down a third name review list (decision 17), asked for the stray quote marks to be stripped, and chose to commit the cleaned outputs (decision 19).
- **How I verified:** Every step was tested against the real Excel cells as it was written, and each check was broken on purpose to prove it fails. The build passes all 4 checks (re-run 2026-12-08).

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
- **What I changed and why:** I asked for a strict second prompt after the unsourced first round. I opened the You Li page myself and confirmed "You Li", and I chose Kyle Jones (decision 22) and Dong Qian (decision 24).
- **How I verified:** All 28 cited URLs were opened again on 2026-12-08: every one loaded and shows the name in the order used. Andrew L Bittner and Dong Qian were then also confirmed on official Mechanical Engineering pages. Still UNVERIFIED: 10 reordered names and Kyle Jones.

## #5: Independent rebuild found split contact names (2026-12-06)
- **Tool:** An independent rebuild of the pipeline in a separate Claude chat, used as an outside reviewer + Claude Code to add the check
- **Goal + acceptance checks:** Compare `build_data.py` against an independent rebuild. Checks: matching totals; no person shown under two names.
- **Prompt (summary):** Reported that about 27 people appeared under two name spellings although all checks passed, and asked for a check that would catch it.
- **What AI produced:**
  - Confirmed the totals match (1,553 rows; 784 listings with a contact).
  - Showed that the aliases applied since the rebuild had already fixed most splits (3 left), and that the stray quote was already fixed.
  - **Admitted its own mistake:** check #2 ("contacts trace to source") was self-referential. It tested the name rule against itself, so a wrong rule passed.
  - Added `check_no_person_split`, which reads only the output and doesn't use the rule. Proved it works: with ALIASES emptied it FAILS (26 people split) while the old check #2 PASSES on the same output.
- **What I changed and why:** I brought in the independent rebuild and asked for a check that could catch split names. I kept the new check failing the build until every split person was resolved.
- **How I verified:** With ALIASES emptied, the new check FAILS (26 people split) while the old check PASSES on the same output. The current build passes all 4 checks.

## #6: Draft the project documents (2026-12-06)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Fill the empty DECISIONS.md, PROMPT_LOG.md and README.md from the session. Checks: every decision and AI use from the session is recorded; the "what I changed / how I verified" parts are left for me; the numbers match the current build output.
- **Prompt (summary):** Asked Claude Code to draft the three documents from this session.
- **What AI produced:** Drafts of all three files. Figures were taken from the latest build run and `data_quality_report.md`. Every "What I changed" and "How I verified" was left as TODO.
- **What I changed and why:** Nothing changed at drafting time. The TODO parts were filled in on 2026-12-08 (#25).
- **How I verified:** The figures in the three documents were checked against the build output and `data_quality_report.md`.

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
- **What I changed and why:** I chose rule 3 and re-scoring the baseline (decision 35), and chose to leave the failing `electron microscope` test unchanged (decision 39).
- **How I verified:** I ran the tests on the local server: the search works and the improved search passes 14/15 (baseline 7/15).

## #8: Department filter, example searches and shareable links (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Section 7 of the website. Checks: department buttons are built from the data; counts follow the current search; any combination of departments can be selected, and selecting all three resets to "All"; example chips fill the box and search; the address bar holds `?q=…&dept=…`, and opening such a link restores the same view; an unknown department in a link is ignored; an empty filtered result says which departments were searched.
- **Prompt (summary):** Asked for Section 7. Chose a mix of single-select and toggle buttons (decision 40), counts for the current search (41), and both search and departments in the URL (42).
- **What AI produced:** Filter, chip and address-bar code in `js/app.js` (`applyFilter`, `createFilterButtons`, `updateFilterButtons`, `handleFilterClick`, `updateAddressBar`, `readAddressBar`); filter styles in `css/style.css`; the " in Bioengineering" wording in the empty state (`index.html`). Tested 5 links in headless Chrome: no filter (1,406 listings); microscope in Bioengineering (34 of 62); wind tunnel in Bioengineering (empty state, Mechanical Engineering shows 6); all 3 departments in the link (resets to All); `dept=Nonsense` (ignored).
- **What I changed and why:** I chose the filter design (a mix of single and multiple choice, decision 40), counts for the current search (41), and both search and departments in the link (42).
- **How I verified:** I tested it on the local server ("tested it, everything works"); Claude Code checked the 5 links in headless Chrome.

## #9: Design polish, phone layout and accessibility (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Section 8. A polished, simple look in UTD green/orange with no logo images. Checks: every text/background pair meets WCAG AA contrast (4.5:1 text, 3:1 outlines); visible keyboard focus everywhere; layout works at real phone widths (375px, 390px); long names don't overflow cards; no hover animation for visitors who ask for reduced motion.
- **Prompt (summary):** Asked for Section 8.
- **What AI produced:** A rewritten `css/style.css` (white pill search box with orange button, see-through example chips, cards with an orange top edge, a soft shadow, an orange "units" badge and a green contact name; phone spacing; focus outlines; reduced-motion rule) and a theme-colour tag in `index.html`. Measured contrast with the WCAG formula. White text on UTD orange (3.0:1) and an orange outline on the page (2.8:1) failed, which led to decisions 43–44; the existing skip link also failed and was fixed. Screenshots at 1280px, and at 375px/390px inside iframes, because headless Chrome won't make a window narrower than 500px. Fixed a misaligned card title found in the screenshot.
- **What I changed and why:** I accepted the three accessibility choices the AI proposed (decisions 43–45) after reading the measured contrast numbers.
- **How I verified:** Contrast measured with the WCAG formula; screenshots at 1280px, 375px and 390px checked.

## #10: Pinned search bar, keyboard shortcuts and deployment prep (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Build the "quick search bar" options I chose (decision 46: A pinned search bar + C keyboard shortcuts), then prepare Section 9 (GitHub Pages). Checks: the bar stays at the top while scrolling on desktop and phone; on desktop the filters stay pinned too, on phones they don't; `/` focuses the search box without moving the page and still types a "/" inside the box; `Esc` clears; typing far down the page brings the results back into view; README describes the website and how relevance works; nothing private is committed.
- **Prompt (summary):** Accepted decisions 43–45, chose A + C for the quick search bar (B parked for "above and beyond"), asked for Section 9.
- **What AI produced:**
  - `index.html` split the banner into 3 green blocks, so the search block can stay pinned. Added the `/` / `Esc` hint (hidden on touch screens), plus `css/style.css` and `js/app.js` changes.
  - Interaction tests that drive headless Chrome through its DevTools protocol (scroll, key presses, clicks, iPhone-size emulation) without new dependencies. They found a bug: pressing `/` while scrolled down jumped the page from 1400px to 600px. Fixed with `focus({ preventScroll: true })` and re-tested.
  - README website sections ("How results are made relevant" with the 7/15 → 14/15 numbers, features, limitations), `.nojekyll`, and a scan for local paths and personal details before publishing (none found).
  - **AI mistake:** the scroll-back fix (`scroll-padding-top`) caused the `/` scroll bug above; caught by the interaction test.
- **What I changed and why:** I chose A + C for the quick search bar and parked B (suggestions as you type) for later (decision 46).
- **How I verified:** Interaction tests in headless Chrome (they caught the `/` scroll bug), then the same tests on the live site (#11).

## #11: Deploy to GitHub Pages and verify the live site (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Publish the site at https://notlokii.github.io/ECS-equipment-finder/ and show that it behaves exactly like the local copy. Checks: every file served with the right content type (browsers refuse ES modules served as the wrong type); private files (raw workbooks, my AI notes file) not reachable; search tests give the same 7/15 → 14/15 on the live site; the 5 filter/link cases and the click/keyboard/phone tests pass on the live site.
- **Prompt (summary):** I pushed the three commits and turned on Pages, but the URL showed GitHub's 404 page. Asked Claude Code to find out why.
- **What AI produced:** Diagnosis with the `gh` CLI: the repo was public and Pages was configured correctly (`main`, root), but no build had ever run, because Pages was enabled *after* the last push, so nothing triggered one. Requested a build (`POST /pages/builds`); the deploy finished in 29 seconds and the site returned HTTP 200. Then ran every check against the live URL: all 9 files served correctly; `data/raw/` and `CLAUDE.local.md` return 404; live search tests 7/15 → 14/15; all 5 links and all 13 interaction steps match the local results.
- **What I changed and why:** I pushed the commits and turned on GitHub Pages myself, then reported the 404. No changes to the AI's fix.
- **How I verified:** The live site returns 200 for all 9 files, 404 for `data/raw/` and `CLAUDE.local.md`; live search tests 7/15 → 14/15.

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
  - Left open on purpose at the time: the 2 "TODO (me)" notes in build_data.py (checking the Gemini URLs; how Dong Qian's order was confirmed). Both were resolved on 2026-12-08 (#25).
- **What I changed and why:** I chose to leave the audit code as it is and document the "NA" behaviour in its comments (decision 47).
- **How I verified:** Python syntax trees identical before and after; JS, CSS and HTML identical with comments stripped; `node --check` passes; tests still 14/15.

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
- **Phone checklist results (me):** all 6 items passed on my phone (2026-12-07). The two deferred issues (cut-off placeholder, first card starting low) were not a problem in practice, so no change was made.
- **What I changed and why:** I ran the 6-item checklist on my own phone. The two issues left open (cut-off placeholder text, first card starting low) weren't a problem in practice, so I made no change.
- **How I verified:** All 6 items passed on my phone against the live site.

## #14: Prepare a stranger test (2026-12-07)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Write `tests/user_test.md` for a friend who has never seen the site, while I watch silently. Checks: a one-sentence setup; 3 tasks with no words that give away the search term; every task based on real listings in `equipment.json`, with a hidden answer key; a results table (task, succeeded?, time, first thing typed, where they hesitated, quote); 2 follow-up questions; no site changes until the results are discussed.
- **Prompt (summary):** Asked for the test document; gave "Find a machine that can 3D print living cells and who to contact about it" as an example task.
- **What AI produced:**
  - `tests/user_test.md`: observer rules (no hints, 3-minute limit, write down the first thing typed).
  - The setup sentence and 3 tasks, chosen to test different things:
    1. bioprinter: two departments; the friend has to tell it apart from ordinary 3D printers;
    2. wind tunnel: described as testing drone propellers, so neither "wind" nor "air" appears; 2 of 3 tunnels have no contact listed;
    3. centrifuge in Bioengineering: tests the department filter.
  - An answer key from the data, including a probable third bioprinter marked unverified. A table of what the real search returns for likely first searches.
  - **Search weaknesses found while preparing (not fixed, per my instructions):**
    - everyday words (`blood`, `spin`, `drone`, `flow`, `living cells`) find nothing;
    - `wind speed` ranks the wind tunnels only #7–8, because the last-word weight lifts "Speed" machines above them;
    - `propeller` falsely matches "Laser Oscillator/Amplifier Pro" through the cut-off-name rule (decision 37);
    - `spinning` matches only a non-centrifuge.
- **Follow-up:** I asked what the friend should do if they don't know what the equipment is called. The AI explained that this gap is what the test measures, and gave options for outside help; I chose B (decision 49). It added a step-by-step list, a read-aloud script and the outside-help rule to `tests/user_test.md`.
- **Test results (me):** see #15 and the Results table in `tests/user_test.md`.
- **What I changed and why:** I chose option B for outside help (decision 49) and ran the test with a friend.
- **How I verified:** Every task's answer key was checked against `equipment.json`, and the predicted searches were run with the real search.

## #15: Stranger test results, summarised by the friend's AI (2026-12-08)
- **Tool:** the friend's own AI assistant for the summary (which one wasn't recorded) + Claude Code (fact-check and review)
- **Goal + acceptance checks:** Review the stranger test results. Check: each finding matches what the live site and `equipment.json` actually do; separate the friend's own words from the AI's suggestions.
- **Prompt (summary):** A real friend did the three tasks on the live site and answered the 8 follow-up questions. They used their AI to write up the results, and I pasted that summary into Claude Code.
- **What AI produced:**
  - **Friend's AI:**
    - answers to the 8 questions, quoted;
    - 5 proposed changes:
      1. link contact names to a directory search and point "Not listed" at the department;
      2. show Off-site only when it's "Yes";
      3. add "…" to 30-character names;
      4. a "no close matches" message for weak results;
      5. a few synonyms, each added as a new test query.
  - **Claude Code's first mistake:** the summary included a line saying "I'm not a real stranger, I already know the data", so Claude Code first logged this as an AI practice run. I corrected it: a real person did the test, and that line came from the AI that wrote the summary.
  - **Fact-check (Claude Code):**
    - **Confirmed:**
      - `drone propeller` → only "Laser Oscillator/Amplifier Pro";
      - `living cells` → cell counter, incubator and "Cell EFFusion" furnaces;
      - `blood separation` → only "Blood Analyzer";
      - `wind speed` → speed mixers and saws first;
      - Off-site is "Yes" on only 2 of 1,406 listings (520 "No", 884 not recorded);
      - browsing starts at "1 Channel Linear Voltage Amp" because of A–Z order.
    - **Real finding:** every "Not listed" card already shows "Ask the [department] department", but the friend didn't notice it. The hint is too easy to miss.
    - **Needs care:** 191 names are exactly 30 characters, and not all of them were cut off, so adding "…" to every one would mislabel complete names.
    - **Missing from the summary:** per-task time, succeeded yes/no, and the exact first thing typed for each task.
- **Test results (me):** Task 1 succeeded, Task 2 didn't, Task 3 succeeded (using the department filter). Details in the Results table in `tests/user_test.md`.
- **What I changed and why:** I corrected Claude Code's reading: the test was done by a real person, and the "I'm not a real stranger" line came from the AI that wrote up the summary.
- **How I verified:** Each finding was checked against the live site and `equipment.json` (the "Checked" column in `tests/user_test.md`).

## #16: Changes after the stranger test: findings write-up, Off-site row, contact, cut-off names (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Write the test findings into `tests/user_test.md` so I can talk about them in the interview, then make changes 1, 2 and 4 from decision 50, one at a time. Checks: search ranking untouched (still 14/15); no data removed from `equipment.json`; each change linked to a finding.
- **Prompt (summary):** "add these to the md file so I can mention them in the interview; yes do 1 2 and 4"
- **What AI produced:**
  - `tests/user_test.md`: a "What the test found" section with 9 findings, each checked against the site and data; the friend's expected words; a table of changes with status; next steps.
  - Decision 50 (which changes to make) and decision 51 (Off-site row only when "Yes", revising decision 32 for that row).
  - **Change 2:** in `js/app.js` `createCard()`, the Off-site row is removed unless the value is "Yes". README data table updated to match.
  - **Checked by Claude Code:** loaded the live site in headless Chrome with the local `app.js` swapped in. "Galileo Med 25 TT TILT Table" and "Spectralis Tracking OCT Sys" (the only 2 "Yes" listings) show "Off-site: Yes - kept off campus"; all 24 centrifuge cards show 3 detail rows and no Off-site row. `search.js` is unchanged, so the test score can't have changed.
  - **Change 1 (decision 52, option B):** when no person is named, the card shows the department as the contact (e.g. "Mechanical Engineering department") with a grey "No named person in the records" underneath, instead of a grey "Not listed". The footer note in `index.html` and the README were updated to match. Checked the same way: searching `wind tunnel`, the two tunnels with no contact show "Mechanical Engineering department / No named person in the records"; the PIV wind tunnel still shows Giacomo Valerio Iungo; no card says "Not listed" in the contact area.
  - **Change 4 (decision 53, option A):** names of exactly 30 characters get a grey "…", hover text ("The source records cut names off at 30 characters, so this name may be incomplete") and a screen-reader-only note; `CUT_NAME_LENGTH` is now exported from `search.js` so the cards and the search use the same number (the only change to `search.js`: the word `export`). Checked: search tests still 14/15; browsing all 1,406 cards shows exactly 191 marks; screenshot shows the "…" in grey and the screen-reader note hidden. A complete name, "Nikon A1-R Confocal Microscope", also gets a "…", as expected with option A.
  - **Mistake in my earlier answer:** I said the search "already has a rule for spotting names cut mid-word" that change 4 could reuse. It doesn't: `nameCutMidWord` in `search.js` is just "name is 30 characters long", so it can't tell the 191 cut names from complete ones.
- **What I changed and why:** I chose changes 1, 2 and 4 only (decision 50), with option B for change 1 and option A for change 4.
- **How I verified:** Tests still 14/15; checked in Chrome as described above, then confirmed on the live site after pushing.

## #17: Long search text made the page scroll sideways on phones (2026-12-08)
- **Tool:** an independent test run outside this Claude Code session (the bug report) + Claude Code (the fix)
- **Goal + acceptance checks:** An independent test found that a long unbroken search (120 "x" characters) at 375px wide made the page 1,342px wide. Fix it in CSS and check every place that repeats the search text. Check: `scrollWidth` equals `clientWidth` at 375px with a 300-character query; search tests stay 14/15.
- **Prompt (summary):** Five-task list (this bug, link preview, noscript, optional highlighting, held-out queries); do each one, re-run the tests, check in the browser, commit and confirm the live site after every change.
- **What AI produced:**
  - Reproduced it first, at 375px with the live site: 120 characters → page 1,343px wide; 300 characters → 3,246px; a 311-character query that does find results ("microscope " + 300 x) → 2,343px, through the summary line.
  - **Fix (`css/style.css`):** `overflow-wrap: anywhere` on `.summary` ("Showing … results for “…”" / "No results for “…”") and on `.empty-state h2` ("No equipment matches “…”"). These are the only places on the page that show the search text, apart from the search box itself, which scrolls inside its own box.
  - **Checked (local CSS injected into the live site, 375px):** all three queries → `scrollWidth` 375 = `clientWidth` 375; screenshot shows the text wrapping; search tests still 14/15.
- **What I changed and why:** No changes; the fix was accepted as produced.
- **How I verified:** At 375px, `scrollWidth` = `clientWidth` = 375 for 120- and 300-character queries; tests still 14/15; confirmed on the live site.

## #18: Link preview tags and tab icon (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Add a simple tab icon (no UTD logo) and the link-preview tags `og:title`, `og:description`, `og:type` and `twitter:card`, reusing the existing meta description, with no image. Check: the tags are on the live page; the icon draws; search tests stay 14/15.
- **Prompt (summary):** Task 2 of the five-task list.
- **What AI produced:**
  - `index.html`: the four requested tags plus `og:url` (an addition: it gives apps the page's official address), with a comment explaining what each is for.
  - A tab icon written straight into the page as an SVG "data URI": a magnifying glass in UTD orange on UTD green.
  - A README feature line and decision 54.
  - **Checked by Claude Code:** rendered the icon in Chrome at 16px and 96px (screenshot: it draws and is readable at tab size); after pushing, fetched the live page and confirmed all five tags and the icon link are there; search tests still 14/15. **Not checked:** a real preview in Slack/Teams/email, or the icon in Safari.
- **What I changed and why:** No changes. I gave the rule that no UTD logo is used, because it's trademarked.
- **How I verified:** Tags and icon present on the live page after pushing; tests 14/15. No real preview checked in Slack, Teams or email.

## #19: Message when JavaScript is off (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Add a `<noscript>` message saying the search needs JavaScript, so the page isn't silently empty. Check: with JavaScript off the message shows; with it on, nothing changes; search tests stay 14/15.
- **Prompt (summary):** Task 3 of the five-task list.
- **What AI produced:**
  - `index.html`: a `<noscript>` box at the top of `<main>` ("This search needs JavaScript. Turn on JavaScript in your browser settings and reload the page…"), styled like the existing "no results" box.
  - A second small `<noscript>` in `<head>` that hides "Loading equipment…", which would otherwise sit there forever. Claude Code first put that `<style>` inside the body's `<noscript>`. It worked in browsers but isn't valid HTML there, so it moved to `<head>`, where `<noscript><style>` is allowed.
  - **Checked by Claude Code:** in Chrome with the local files and JavaScript turned off (DevTools `Emulation.setScriptExecutionDisabled`): the message shows, "Loading" is hidden, 0 cards (screenshot). With JavaScript on: no message, 24 cards. The same screenshot also shows the new footer wording from #16. Search tests still 14/15; confirmed on the live site after pushing.
- **What I changed and why:** No changes; the fix was accepted as produced.
- **How I verified:** Checked with JavaScript off and on, locally and on the live site; tests 14/15.

## #20: Highlight matched words in equipment names (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Optional task 4: highlight the query words in each card's equipment name. Rules: DOM nodes/textContent only (never innerHTML), name only, ranking untouched, revert and move it to next steps if it takes over 30 minutes or looks wrong. Checks: tests stay 14/15; no HTML from a query is ever rendered; nothing highlighted while browsing.
- **Prompt (summary):** Task 4 of the five-task list.
- **What AI produced:**
  - `js/search.js`: new `createNameHighlighter(query)`, which returns the character ranges of name words the search's own `compareWords()` accepts, including stems, typos, synonyms and "3-D"/"X-ray" written in different ways. It only reads the query and adds nothing to scoring.
  - `js/app.js`: `fillName()` builds the name from text pieces and `<mark>` elements with `append()`, which only ever creates text. The highlighter is built once per search, not once per card.
  - `css/style.css`: a soft orange `<mark>` (the "units" badge colours, contrast 14.3:1) instead of the default bright yellow.
  - A README feature line and decision 55.
  - **Checked by Claude Code:**
    - Search tests 14/15.
    - In Node: `3d printer` → "[3-D] [Printer]"; `osciloscope` → "[Oscilloscope]"; `electron microscope` → "[Mircoscope] [ION] [Beam] FEI" (through the synonym); `Paul Rice` → no highlights (matched through the contact).
    - In Chrome with the local files: highlights on all 24 cards for `3d printer`, none while browsing; a query containing `<b>` and `<img onerror>` rendered no elements and was shown as text.
    - Screenshot checked. Confirmed on the live site after pushing.
  - Took well under the 30-minute limit; nothing looked wrong, so it was kept.
- **What I changed and why:** No changes. I set the rules beforehand (DOM nodes only, name only, ranking untouched, a 30-minute limit).
- **How I verified:** Tests 14/15, highlight checks in Node and Chrome, an HTML-injection query shown as text; confirmed on the live site.

## #21: Write down the held-out query results (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Add 17 held-out queries (not in `test_queries.md`, run on the live site on 2026-12-08) to the "Caveat: overfitting" section as an honest check. No code changes and no synonyms.
- **Prompt (summary):** Task 5 of the five-task list, with the results: 10 worked well, 5 weak, 2 not supported (room codes).
- **What AI produced:**
  - A "Held-out check" subsection in `tests/test_queries.md`: three tables (worked well / weak / not supported) with result counts, top results, and the reason for each weak result.
  - Claude Code re-ran all 17 queries against `js/search.js`; every count matched the numbers given.
  - It added two explanations found while checking:
    - `tensile` misses the other Instron systems because only 1 of the 12 Instron listings has "Tensile" in its name;
    - room codes return nothing because the search never looks at the Location field.
  - Conclusion written in the file: equipment names work (10/10); purpose words (`blood`, `spin`, `aerodynamics`, `tensile`) don't, which is the same gap the stranger test found. Fixes are listed as next steps, not made.
- **What I changed and why:** No changes. I gave the queries and results, and the rule not to add synonyms to fix them at that point.
- **How I verified:** Claude Code re-ran all 17 queries against `js/search.js`; every count matched the numbers I gave.

## #22: Department filter: picking all three no longer jumps to "All" (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Clicking Bioengineering, then Materials Science, then Mechanical Engineering should leave all three lit up instead of jumping to "All departments". "All departments" still works when clicked. Checks: same results either way; tests stay 14/15.
- **Prompt (summary):** Feature tuning after using the site: the filter jumping to "All" "isn't fluid"; whatever a user clicks should stay highlighted. (Same message: a request to replace the "…" on cut-off names with a hover/click card expansion.)
- **What AI produced:**
  - `js/app.js`:
    - removed the "every department on → reset to All" line, in both `handleFilterClick()` and `readAddressBar()`, so a shared link with all three keeps all three;
    - updated the comments;
    - `scopeText()` now uses `Intl.ListFormat` ("in Bioengineering, Materials Science & Engineering, and Mechanical Engineering" instead of "… and … and …").
  - Decision 56 (revises decision 40).
  - **Checked by Claude Code** (Chrome, local files, clicking the real buttons, searching `microscope`):
    - Bio → 34 results;
    - + Materials → 48;
    - + Mechanical → all three lit, 62 results, the same as "All";
    - reload → all three still lit;
    - click "All departments" → only "All" lit;
    - Bio on then off → back to "All".
  - Search tests still 14/15; confirmed live after pushing.
- **What I changed and why:** The change itself came from me: I used the site and found the jump to "All" wasn't fluid.
- **How I verified:** Clicking through the departments in Chrome as described above; tests 14/15; confirmed on the live site.

## #23: Cut-off names: replace "…" with a note on tap, click or hover (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** I didn't like the "…" (decision 53) and asked for cards that expand on a long hover or a click to show the full name. Claude Code explained there is no full name in the data (the source stored 30 characters) and offered options; I chose A + B: remove the "…" and let a tap, click or hover explain the cut. Checks: no "…"; works by mouse, tap and keyboard; only one note open at a time; nothing shifts; no sideways scrolling on phones; tests stay 14/15.
- **Prompt (summary):** "A and B and push code please"
- **What AI produced:**
  - `index.html`: the card name is wrapped in `.card__title` so the note can be placed under it.
  - `js/app.js`:
    - names of 30+ characters become a `<button>` inside the heading (`addCutNameNote()`), with highlighting kept;
    - a note `<p>` linked by `aria-describedby` and `aria-controls`;
    - one page-wide click listener opens or closes notes (a click elsewhere closes them), and Esc closes them;
    - the "…" and the old hover-only tooltip are removed.
  - `css/style.css`:
    - the button looks like the plain title plus a dotted underline;
    - the note is a dark box floating over the card (absolute position);
    - it shows straight away when tapped or clicked, and after 0.5s of mouse hover (only on devices with a mouse).
  - Decision 57 (replaces decision 53); README and `user_test.md` updated.
  - **Checked by Claude Code** (Chrome, local files, `nikon microscope`):
    - 4 cut-off names become buttons; no "…" anywhere; the note text is linked for screen readers.
    - Click opens it; a second click closes it; opening another closes the first; a click elsewhere or Esc closes it.
    - Real mouse hover: hidden at 0.2s, shown at 0.9s, hidden when the mouse leaves.
    - Phone (375px, touch): a tap opens it, no sideways scroll.
    - Screenshots of the desktop and phone views checked. Tests 14/15; confirmed live after pushing.
  - **Mistake in my test, not the site:** the first hover check failed because the test mouse landed on the pinned toolbar covering the top cards; it passed once the card was moved to the middle of the screen.
- **What I changed and why:** I rejected the "…" and asked for a card that expands on hover or click. After Claude Code pointed out that the data has no full name to reveal, I chose A + B (decision 57).
- **How I verified:** Mouse, tap, keyboard and phone checks in Chrome as described above; tests 14/15; confirmed on the live site.

## #24: Saved list grouped by contact (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Let a visitor save equipment while searching for other things, and see it all in one place. I asked for pros and cons first; Claude Code suggested grouping by contact plus "Copy list", and options A/B/C; I chose B (lean). Checks: save from several searches; the list survives a reload; grouped by contact; Remove and Copy work; works by keyboard and on a phone; nothing else changes; tests stay 14/15.
- **Prompt (summary):** "a way to click on [a card] and it'll create a checklist somewhere to the side … reorder it … click on it and it'll take them to that card … something very smart" → pros/cons → "B please"
- **What AI produced:**
  - New `js/saved.js`:
    - saved ids (`source_rows`) kept in `localStorage`; ids that are missing or broken are skipped;
    - `toggleSaved()` and `drawSaveButton()` for the cards;
    - the panel: grouped by contact (the department when no person is named), biggest group first; "4 items · 3 contacts"; "Remove" per item; "Clear all" with a confirm box;
    - "Copy list" puts the grouped plain text on the clipboard.
  - `index.html`:
    - a Save button in each card's new footer row;
    - a floating "Saved list (n)" button, shown once something is saved;
    - the panel as a native `<dialog>`, which keeps focus inside, closes on Esc and returns focus to the button.
  - `js/app.js`: imports, a Save button drawn in `createCard()`, one click listener on the results list, and `initSavedList()` at start-up.
  - `css/style.css`: card footer, Save pill (filled green once saved), floating orange button, right-side panel (full screen on phones), 44px targets on touch screens, extra footer space so the button never covers the last line.
  - README and decision 58.
  - **Checked by Claude Code** (Chrome, local files):
    - Saved 2 bioprinters and 2 centrifuges across three searches; the count went to 4.
    - After a reload, still 4, and those cards still showed "✓ Saved".
    - Panel: "4 items · 3 contacts": Chen Cao (3D Bio Printer + 5425r Centrifuge), Bioengineering department (Legend XTR), Wei Li (BIO X).
    - "Copy list" put the grouped text on the clipboard.
    - "Remove" updated the count and the card behind the panel.
    - Esc closed the panel and returned focus to the button; clicking the dimmed page closed it.
    - Phone at 375px: no sideways scroll; Save, Remove and the floating button at 44–48px.
    - Desktop and phone screenshots checked. Tests 14/15; confirmed live after pushing.
  - **Fixed during checking:**
    - on phones the panel was 337px wide, not 375 (browsers give `<dialog>` a built-in max width): set `max-width: none`;
    - locations were labelled "Room", but some aren't rooms ("UTS"): now "Location".
  - **Mistakes in my test scripts, not the site:**
    - a card name that wasn't in the first 24 results;
    - storage cleared after the page had already loaded the old list;
    - copying blocked because headless Chrome had no focused window.
  - **Live check:** at first it looked like the live page "failed to start" after items were saved (0 cards). It was the test again. The page was still on "Loading equipment…" because the data took 5–15s to arrive in headless Chrome, which had 37 leftover test tabs open; a direct download takes 0.1–0.2s. After closing the tabs and making the test wait until cards appear, every check passed on the live site.
- **What I changed and why:** The idea was mine. After the pros and cons, I chose the lean version B over the full side panel A, because of the demo date.
- **How I verified:** Claude Code's checks above, then my own test on the live site: "tested it, everything works".

## #25: Final pass: fill every TODO and re-check AI-cited sources (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Check every file for anything still waiting on me, and fill in every TODO in the Markdown files. Checks: no TODO left; every filled-in answer comes from the session record or from a check run now, never invented; who did what is stated (me or Claude Code); build and search tests unchanged.
- **Prompt (summary):** "check through all the files and make sure there is nothing that is needed from me, if there are any TODOs in md files, smartly answer them yourself."
- **What AI produced:**
  - **Note on my own rule:** my project rules said to leave "What I changed" and "How I verified" for me. I asked Claude Code to fill them this time, so it took them only from things on record: my own messages (e.g. "tested it, everything works"), earlier entries, and checks it re-ran now. Where something was never recorded (the friend's AI tool, task times), it says "not recorded".
  - **Gemini's sources re-checked:** all 28 utdallas.edu URLs cited in ALIASES were opened again. All loaded, and every page shows the name in the order used.
  - **Dong Qian sourced:** the official faculty page is titled "Dong Qian", and the faculty list (family name first, like "Ruths, Justin") shows "Qian, Dong". This confirms my 2026-12-06 choice (decision 24).
  - **Andrew L Bittner** confirmed on the Mechanical Engineering staff page, so 10 reordered names remain UNVERIFIED (README updated).
  - **Two split people fixed (data change):** "Steven Levene" (1 listing) and "Viktor Varner" (1 listing) are in the same department as "Stephen Levene" (18) and "Victor Varner" (11), and the official pages use only those spellings. They were added to ALIASES under decision 17: 284 raw spellings → **220 people** (was 222); listings still 1,406.
  - `tests/user_test.md` results table filled in from the friend's write-up.
  - Re-ran everything: build 4/4 checks PASS; audit 1,553 rows, 142/99 duplicates; search tests 7/15 → 14/15; tested that the build stops if a workbook is missing.
- **What I changed and why:** I asked for the TODOs to be filled from the record instead of leaving them, so the repo is complete before the demo.
- **How I verified:** Claude Code's checks listed above; no TODO markers remain in any file.

## #26: Purpose search and "Browse by what you need" (2026-12-08)
- **Tool:** Claude Code
- **Goal + acceptance checks:** Visitors often don't know what a machine is called, so searching for what they want to do ("separate blood samples") should find the right equipment, even when none of their words are in its name. Built "extensively" as the final feature before the demo, plus tiles to browse by need. Checks:
  - tests written **before** the code, with expected sets from the real data;
  - a separate held-out list, also written first, run once on a frozen map and recorded as it came out;
  - the original 15 tests stay 14/15;
  - every suggestion can be explained on the page;
  - no new dependency;
  - textContent only (no innerHTML).
- **Prompt (summary):** "the browse by capability … if they were to search up anything remotely in the lines of what that equipment could be, the equipment should be able to show up. I want you to build that extensively. I want you to give me a couple of test cases that I can search up myself … these words should not be directly inside of the equipment name."
- **What AI produced:**
  - **Tests first** (commit 0bbcdf2):
    - 18 purpose tests P1–P18 in `tests/run_tests.js`, shown as a second table in `tests/run_tests.html`. Before: 0/18 for both the Fuse.js baseline and the word search.
    - 15 held-out searches H1–H15 in `tests/test_queries.md`.
  - **New `js/capabilities.js`:** 31 needs, each with a label, a one-line blurb, a plain query, "asks" phrases (what a visitor might type), "finds" phrases (how to recognise the equipment by its name, most typical first) and "excludes". 1,181 of the 1,406 listings belong to at least one need; the other 225 are things like TVs, laptops and UPS units.
  - **`js/search.js`:**
    - Each listing's needs are worked out once from its name.
    - A search whose words match a need's "asks" phrase adds that need's equipment at half the score of an exact name match, so a listing containing the visitor's own words still ranks first.
    - Name matching for needs is stricter than the normal search (no typo tolerance; a cut-off last word must be 5+ letters and 70% of the word).
    - More stop words ("of", "for", "how", …).
    - The main word is the one before "of"/"for" ("heat map of a circuit board" → "map").
    - New `describeNeeds()`, `search.needsOf()` and `search.listingsFor()`.
  - **Page:**
    - "Browse by what you need" tiles when the box is empty (8 at first, 4 on a phone, "Show all 31 needs").
    - A tile click shows exactly that need's equipment, with a banner, "← All needs" and a shareable `?need=…` link.
    - After a typed search, a line names the needs it was read as (each one a button).
    - A "Suggested for: …" tag on cards found by purpose rather than by name.
  - **Results:**
    - purpose tests 0/18 → **18/18**;
    - original tests still **14/15**;
    - held-out (run once, map frozen in commit 4132ba0): **5 pass, 3 partial, 7 fail** (before: 0 pass, 1 partial). The failures are recorded in `tests/test_queries.md` and were not fixed afterwards.
  - **Checked by Claude Code in Chrome** (local files, desktop and 375px phone):
    - tiles appear only with an empty box;
    - tile click: banner, cards and address bar;
    - the filter inside a need;
    - back and Esc;
    - the note's buttons;
    - `?need=freeze` and an unknown id;
    - all 31 tile counts equal their results;
    - no sideways scroll, 44px touch targets, no console errors;
    - both test tables in `tests/run_tests.html`.
  - **Demo searches checked:** for 12 searches, none of the top 10 results has a word of the search in its name: `grow bacteria`, `keep samples frozen`, `oxygen free environment`, `drone propeller`, `separate blood samples`, `record brain activity`, `nanoparticle size`, `identify an unknown powder`, `anneal`, `rehabilitation`, `see bacteria up close`, `copy DNA`.
  - **Mistakes Claude Code made and fixed:**
    1. **Held-out leakage:** while tuning, it added "asks" phrases that were in the held-out list (crash test, unknown powder, ultrapure water, sterilize, aluminum, sheet metal, make part, inside body, …). It noticed and removed them all **before** the frozen run. That's why H2, H5, H9, H11 fail honestly instead of passing.
    2. **Test bug:** P18's pattern for "XPS" also matched a "Dell XPS" laptop, so the expected count was corrected from 37 to 36 (noted in the test table). The test was wrong, not the search.
    3. **False matches from cut-off names:** short cut-off endings ("…Micro", "…Spec", "…Bio", "…Inc") first put single machines under many needs. Fixed with the 5-letter / 70% rule and by reading through every need's list.
    4. **Wrong comment:** the first `capabilities.js` header said a tile's query returns exactly that need's equipment. Counting showed it doesn't ("SAMPLE CELL" comes in by name), which is why tiles now show the need's list directly (decision 60).
- **What I changed and why:** The feature was my request ("browse by capability", "build that extensively", purpose words not in the names). Claude Code chose how to build it (decisions 59 and 60) because I'd asked it to keep going without waiting for "next".
- **How I verified:** Claude Code's checks above: the before/after test tables, the held-out list run once and recorded as it came out, and the browser checks. The demo searches above are for me to try on the live site.
