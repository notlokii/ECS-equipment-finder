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
