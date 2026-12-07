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
- **How I verified it:** TODO

### 2. Structure of the audit script
- **Decision:** How to organize the audit checks in the script
- **Options considered:** (A) one function per check, called from a main loop; (B) all checks inline in the loop
- **Chose:** A
- **Why:** Each check can be explained and tested on its own, and `main()` reads like a summary of the audit
- **Trade-off:** Slightly more structure to learn (functions, return values) than a single loop
- **How I verified it:** TODO

### 3. Counting "Required" placeholders in the audit
- **Decision:** Which cells count as the "Required" placeholder
- **Options considered:** (A) exact match only (ignoring case and spaces); (B) also count variants such as "REQUIRED142"
- **Chose:** A for the audit; the cleaning script (decision 9) catches the variants
- **Why:** TODO
- **Trade-off:** The audit under-reports corrupted variants such as "Requied" and "RequiredFrom User"
- **How I verified it:** TODO

### 4. Counting duplicate rows
- **Decision:** How to count fully duplicated rows
- **Options considered:** (A) every row in a duplicate group (3 identical rows → 3); (B) only the extra copies (3 identical rows → 2); (C) report both
- **Chose:** C: "Rows that have an identical twin" and "Extra copies (rows we'd collapse)"
- **Why:** "Duplicated rows" can mean either number, so a single figure is easy to misread
- **Trade-off:** Two numbers to explain instead of one
- **How I verified it:** TODO

---

## Step 4 – Cleaning pipeline (`scripts/build_data.py`)

### 5. How the loader treats text like "NA"
- **Decision:** Whether pandas may automatically turn text such as "NA" or "N/A" into missing values when loading
- **Options considered:** (A) pandas default, which converts silently; (B) `keep_default_na=False`, which keeps the text so the cleaning step decides
- **Chose:** B
- **Why:** The loader shouldn't make cleaning decisions silently. Model "NA" (5 cells) and Serial "N/A" exist in the data.
- **Trade-off:** The cleaning step must handle "NA"/"N/A" explicitly (decision 10)
- **How I verified it:** TODO

### 6. Dropping Area Descr
- **Decision:** What to do with the Area Descr column, which the original spec didn't list
- **Options considered:** (A) drop it; (B) keep it as an extra field
- **Chose:** A
- **Why:** Each file has exactly one value (e.g. "ECS Mechanical Engineering"), so it only repeats the department
- **Trade-off:** None in practice; the department is still shown, spelled consistently
- **How I verified it:** TODO

### 7. Serial Identification and Profile Id
- **Decision:** Whether to carry Serial Identification (Materials Science) and Profile Id (Mechanical Engineering) into the dataset
- **Options considered:** (A) drop both; (B) drop both from the website, but keep serials internally as evidence for the data quality report; (C) publish serials per listing
- **Chose:** B
- **Why:** Serials are internal inventory details and only one department has them, so they don't belong on a public site. They do prove that identical rows are separate physical units: in the merged Materials Science listings, 25 rows have readable serials and all are different. Profile Id is a shared category code (68 codes for 575 rows), not an item ID.
- **Trade-off:** An extra internal column has to be carried through the pipeline and kept out of the JSON (enforced by check 4, see decision 20)
- **How I verified it:** TODO

### 8. Department names
- **Decision:** How each workbook is labelled with its department
- **Options considered:** (A) a hand-written mapping from file name to department; (B) derive the name from the file name
- **Chose:** A. The script stops with a clear message if the files on disk don't match the mapping.
- **Why:** The file names are inconsistent ("BioEngineering UTD", ".xls.xlsx"); the site should spell each department one way and never silently miss a department
- **Trade-off:** The mapping must be updated if a workbook is renamed or added
- **How I verified it:** TODO

### 9. Matching "Required" placeholders when cleaning
- **Decision:** Which values count as the "Required" (unknown) placeholder
- **Options considered:** (A) exact "required" only; (B) value contains "req"; (C) value starts with "requi" (any case)
- **Chose:** C (pattern `^requi`)
- **Why:** It catches "Required", "REQUIRED", the typo "Requied" (6 cells) and "RequiredFrom User". Anchoring to the start avoids wiping real names like "Multi Freq Capacitance Bridge", which B would match.
- **Trade-off:** A real value starting with "Requi..." would be blanked; the script prints every value it blanks, so this would be visible
- **How I verified it:** TODO

### 10. "NA" and "N/A" values
- **Decision:** Whether "NA" (5 models, 4 serials) and "N/A" (1 serial) mean unknown
- **Options considered:** (A) treat them as unknown and blank them; (B) keep them as literal text
- **Chose:** A
- **Why:** They mean "not available", not a model name; showing "Model: NA" adds nothing
- **Trade-off:** Assumes no real model is named "NA" (checked: all are exactly "NA" or "N/A")
- **How I verified it:** TODO

### 11. Offsite for departments that never recorded it
- **Decision:** What Offsite shows for Materials Science and Mechanical Engineering, whose sheets have no Offsite column
- **Options considered:** (A) "No" everywhere, as in the original spec; (B) leave it empty, meaning "not recorded"
- **Chose:** B
- **Why:** It's better to have an extra state on the website than to claim something the data doesn't say
- **Trade-off:** The website must handle three states (Yes / No / Not recorded)
- **How I verified it:** TODO

### 12. Whitespace cleaning
- **Decision:** How much whitespace to clean
- **Options considered:** (A) strip the ends only; (B) strip the ends and collapse repeated spaces inside values
- **Chose:** B
- **Why:** 33 values had double spaces inside them; leaving those would stop identical items merging and make search less reliable
- **Trade-off:** Cleaned text differs slightly from the raw cell (still traceable via source_rows)
- **How I verified it:** TODO

### 13. Stray quote marks in names
- **Decision:** What to do with names starting with a stray `"` (4 names, 13 rows, e.g. `"Cylindrical (18650`)
- **Options considered:** (A) leave them, true to the source; (B) strip quotes at the start only; (C) strip quotes at both ends
- **Chose:** B
- **Why:** The leading quote is an export artifact; a quote at the end can be a real inch mark (e.g. `24"`)
- **Trade-off:** Cleaned name differs slightly from the raw cell; the script prints every change
- **How I verified it:** TODO

### 14. Name rules for lowercase and mixed-case names
- **Decision:** How to handle lowercase names (25 spellings, not covered by the original spec) and capitalization
- **Options considered:** (A) treat lowercase like Title Case: keep the order and capitalize; (B) treat lowercase like ALL-CAPS: flip the order
- **Chose:** A, and re-capitalize only words that are entirely uppercase or entirely lowercase
- **Why:** Lowercase names appear in both orders, so no rule is right every time; keeping the order plus a review list is safest. Re-capitalizing everything would break names like "McCall".
- **Trade-off:** Some names come out in the wrong order and need ALIASES (decisions 15–16, 21–23)
- **How I verified it:** TODO

### 15. How ALIASES (hand-checked name fixes) are filled
- **Decision:** How to resolve the names flagged for review (ambiguous order, three or more words)
- **Options considered:** (A) check every name by hand from scratch; (B) AI drafts commented-out, UNVERIFIED suggestions and I verify each before enabling it; (C) the code applies "more common form wins" automatically
- **Chose:** B
- **Why:** Saves typing but keeps a person responsible for every change to who a visitor is told to contact. C would silently get close calls wrong (Paul Rice vs Rice Paul was 10 vs 8 rows).
- **Trade-off:** Names stay in their automatic form until verified
- **How I verified it:** TODO

### 16. Which AI-suggested name fixes are applied
- **Decision:** Which entries from AI name lookups (Gemini) become ALIASES
- **Options considered:** (A) apply everything the AI says; (B) apply only entries backed by an official utdallas.edu URL, or that only reorder words already in the data; (C) apply nothing until I've checked each page myself
- **Chose:** B. Entries without an official source are labelled UNVERIFIED in the code, and each sourced entry carries its URL as a comment.
- **Why:** Keeps every displayed name traceable to the source or to a citable page. Additions like "Jr." or a completed truncated surname need a primary source, not an AI's claim. One Gemini answer was rejected because its own URL contradicted it (You Li; resolved in decision 23).
- **Trade-off:** 11 reordered names remain UNVERIFIED; the cited URLs still need to be opened and checked by me
- **How I verified it:** TODO

### 17. No "same surname, different first name" review list
- **Decision:** Whether to flag names that share a surname and have similar first names (e.g. Steven/Stephen Levene)
- **Options considered:** (A) add a third review list; (B) don't
- **Chose:** B
- **Why:** It would flag different people who share a last name and have similar first names, which invites merging two real people into one
- **Trade-off:** Real spelling variants of one person (Steven/Stephen Levene, Viktor/Victor Varner) aren't flagged automatically; I fix them via ALIASES if I spot them
- **How I verified it:** TODO

### 18. What counts as a duplicate when merging
- **Decision:** Which fields must match for rows to merge into one listing
- **Options considered:** (A) all public fields (name, manufacturer, model, contact, location, department, offsite); (B) all source columns, including serial and acquisition date; (C) a subset, e.g. name + location
- **Chose:** A
- **Why:** Visitors only see public fields, so rows identical there look identical on the site. B would keep showing "duplicate" results that differ only in hidden fields. C would merge items with different contacts or models and hide real differences.
- **Trade-off:** Rows differing only by serial number merge (intended: they're separate units, shown as quantity). Name cleaning affects merging, e.g. Mario,Rotea + ROTEA,MARIO → one listing with quantity 4.
- **How I verified it:** TODO

### 19. What goes to GitHub from data/clean/
- **Decision:** Whether to commit the cleaned outputs
- **Options considered:** (A) commit both files; (B) ignore both; (C) commit the report only
- **Chose:** C (current setting). TODO: revisit before deploying the website (see note).
- **Why:** The report is evidence for reviewers and has no contact names; equipment.json contains faculty names and room numbers from internal data
- **Trade-off:** A site hosted from the repo (e.g. GitHub Pages) has no data to show, so the brief's "who manages each item" can't be demonstrated online
- **Note:** A reviewer recommended committing equipment.json because the live site needs it and serials are already excluded. Decide and update this entry.
- **How I verified it:** TODO

### 20. Built-in checks
- **Decision:** What build_data.py must prove before its output is trusted
- **Options considered:** (A) the two checks in the spec (no rows lost; contacts trace to the source); (B) add a third: no serial numbers in equipment.json
- **Chose:** B, run against the JSON file on disk, with raw names re-read independently from Excel
- **Why:** Checks the actual file the website loads, and enforces the serial decision instead of just intending it. Each check was tested by breaking the output on purpose.
- **Trade-off:** `EXPECTED_SOURCE_ROWS` (1,553) is fixed and must be updated if the workbooks change
- **How I verified it:** TODO

### 21. Check: no person under two display names
- **Decision:** How to verify contact names, given that the "contacts trace to source" check only tests the name rule against itself
- **Options considered:** (A) keep that check only; (B) add a check on the output that groups display names by their words, ignoring order and case
- **Chose:** B, and the build fails until every split is resolved in ALIASES
- **Why:** An independent rebuild showed that a wrong rule passes the old check. The new check doesn't depend on the rule. Proof: with ALIASES emptied it FAILS (26 people split) while the old check PASSES on the same output.
- **Trade-off:** The build fails until every remaining pair is looked up by hand
- **How I verified it:** TODO

### 22. Kyle Jones (no official source)
- **Decision:** Display order for "Jones,Kyle" (4 rows) vs "JONES,KYLE" (4 rows)
- **Options considered:** (A) map to "Kyle Jones", labelled UNVERIFIED; (B) an accepted-exceptions list in the split-name check; (C) leave the build failing until ECS confirms
- **Chose:** A
- **Why:** The only option that stops one person showing under two names. "Kyle" is a common given name and "Jones" a common family name, matching the ALL-CAPS rule.
- **Trade-off:** Not confirmed by an official source; labelled UNVERIFIED in the code
- **How I verified it:** TODO

### 23. You Li
- **Decision:** Display order for "Li,You" vs "You,Li" (2 rows each)
- **Options considered:** (A) "You Li", which was Gemini's answer; (B) "Li You", which the URL slug `.../li-you/` suggested
- **Chose:** A
- **Why:** I opened be.utdallas.edu/people/faculty/li-you/ myself; the page shows "You Li"
- **Trade-off:** None
- **How I verified it:** TODO

### 24. Dong Qian
- **Decision:** Display order for "Dong,Qian" vs "DONG,QIAN" (1 row each)
- **Options considered:** (A) "Dong Qian"; (B) "Qian Dong"
- **Chose:** A
- **Why:** TODO (how I confirmed it). Gemini found no official page. Both "Dong" and "Qian" are common Chinese given names and family names, so the name alone doesn't settle the order.
- **Trade-off:** TODO
- **How I verified it:** TODO
