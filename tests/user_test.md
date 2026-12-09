# Stranger test: can a first-time visitor find equipment and a contact?

**Purpose:** watch someone who has never seen the site try to use it, without help. The automated tests (`run_tests.html`) check whether the search returns the right listings for words *I* chose. This test checks whether a real visitor thinks of those words, reads the cards correctly and knows what to do next.

**Rules for me (the observer):**
- Don't explain, hint or point. If they ask a question, say "What would you do if I weren't here?"
- Give one task at a time. Start timing when they finish reading it; stop when they say the answer, or after **3 minutes** (count that as not succeeded).
- Write down the **first thing they type** exactly as typed, including typos.
- **Outside help (decision 49):** if they open Google or ask an AI *on their own*, let them, and write "used Google/AI" plus what they looked up in "Where they hesitated". Never suggest it.
- **Browsing counts.** Clicking a department filter and scrolling until they find the right card is a success.
- If they give up, let them. Don't rescue them; giving up is a result.
- Don't change the site until the test is done and the results have been discussed.

Live site: https://notlokii.github.io/ECS-equipment-finder/ (open it on the home page, with the search box empty)

---

## Step by step

1. Open the live site on the home page, with the search box empty, and hand over the laptop or phone. Have this file open on **your** screen, not theirs, because the answer key is below.
2. Read the **script** below, then the **setup**.
3. Read **Task 1**, start a timer, and stay quiet.
4. Stop when they say an answer or after 3 minutes. Fill in that task's row in the Results table.
5. If they didn't succeed, ask: *"What word did you expect to work?"* Write it in the Quote column.
6. Repeat steps 3–5 for Tasks 2 and 3.
7. Ask the 2 questions under "Ask afterwards" and write down the answers.

## Read aloud: script (before the setup)

> Thanks for helping. I'm testing the website, not you. If you get stuck, that's the site's fault, and that's exactly what I need to find out.
>
> As you go, please say out loud what you're looking for and what you're thinking, even "hmm, that's not it".
>
> I can't answer questions during the tasks. Just do whatever you'd normally do.

## Read aloud: setup

> You're an engineer at a Dallas company looking for university lab equipment you could use or collaborate on, and this website lists what UT Dallas engineering labs have.

## Read aloud: tasks (one at a time)

**Task 1.** Find a machine that can 3D print using living cells, and the name of the person to contact about it.

**Task 2.** Your company designs drone propellers and wants to measure how they perform at different flying speeds, without actually flying them. Find equipment that could help, and who you'd contact.

**Task 3.** You need to separate a blood sample into its parts by spinning it very fast. Find a machine for this in the Bioengineering department, and who you'd contact.

---

## Answer key (for me only - don't show the friend)

All answers come from `data/clean/equipment.json`.

### Task 1: bioprinter
**Success:** finds at least one of these AND says the contact's name.

| Listing | Department | Contact | Location |
|---|---|---|---|
| 3D Bio Printer (Cellink BIO X6) | Bioengineering | Chen Cao | BSB13.650 |
| BIO X 3D Bioprinter | Mechanical Engineering | Wei Li | ECW3.140 |
| Advance Solution Life 3d Print (model ASLS-…) | Mechanical Engineering | Wei Li | ECW4.110 |

The third is probably a bioprinter: "ASLS" looks like Advanced Solutions Life Sciences, which makes bio-printing robots. This is **unverified**, but accept it. An ordinary 3D printer (plastic or resin) does **not** count: watch whether they notice the difference.

What the search will do with likely first tries (checked 2026-12-07):

| They type | Result |
|---|---|
| `bioprinter`, `bio printer` | A right answer is #1 |
| `3d printer`, `printer`, `cell printer`, `tissue printer` | A right answer is #2, below an ordinary 3-D printer |
| `3d print cells` | #1 is the Advance Solution printer, then the Cellink bioprinter at #3 |
| `living cells` | **Not found** (14 unrelated results) |

### Task 2: wind tunnel
**Success:** finds a wind tunnel (or the airflow bench) AND either names the contact or says they'd ask the Mechanical Engineering department (two tunnels show "Contact: Not listed").

| Listing | Department | Contact | Location |
|---|---|---|---|
| AF100 Subsonic Wind Tunnel | Mechanical Engineering | Not listed → ask the department | ECW2.315 |
| Wind Tunnel Omega | Mechanical Engineering | Not listed → ask the department | ECW4.410 |
| LAVISIOn-Update PIV Windtunnel | Mechanical Engineering | Giacomo Valerio Iungo | WTC2.208 |
| AF10 Airflow Bench (partial credit: tests airflow, not a full tunnel) | Mechanical Engineering | Not listed | ECW2.315 |

| They type | Result |
|---|---|
| `wind tunnel`, `wind`, `airflow`, `air flow` | A right answer is #1 |
| `wind speed` | Wind tunnels only at **#7 and #8**, below 6 "Speed" machines (mixers, saws). No listing has both words, and the last word of a query counts 1.5× (HEAD_WORD_WEIGHT in `js/search.js`). |
| `aerodynamics` | **Not found** (only "Aerodynamic Particle Sizer") |
| `propeller` | **Wrong match:** "Laser Oscillator/Amplifier Pro". The cut-off-name rule (decision 37) treats the "Pro" at the end of a 30-character name as the start of "propeller". |
| `drone`, `fluid dynamics`, `flow` | **Not found** |

This is the hardest task: the description never says "wind" or "air". Watch whether they get from "drone propeller" to "wind tunnel", and what they do when a card says "Not listed".

### Task 3: centrifuge, Bioengineering
**Success:** a centrifuge from **Bioengineering** (not another department) AND its contact.

12 Bioengineering centrifuges, for example: Centrifuge 5810R (Brian Kim, BSB13.803), Centrifuge Refrigerated (Yongsheng Gao, BSB12.803), 5425r Centrifuge (Chen Cao, BSB13.547). Two have no contact: Legend XTR Centrifuge and Sorvall XTR Centrifuge (2 units).

| They type | Result |
|---|---|
| `centrifuge`, `blood centrifuge` | Right answers from #1 (24 centrifuges, all departments) |
| `spinning` | **Wrong match:** only "Spinner Programmable" (not a centrifuge) |
| `blood`, `spin`, `separator`, `separate blood` | **Not found** |

Watch whether they use the **Bioengineering** filter button or just read the department on each card.

---

## Results (fill in during the test)

If they used Google or an AI, note it under "Where they hesitated". If they failed, their answer to "What word did you expect to work?" goes under "Quote".

| Task | Succeeded? | Time | What they typed first | Where they hesitated | Quote |
|---|---|---|---|---|---|
| 1. Bioprinter | Yes | not recorded | `3d print cells` (also tried `living cells`) | An ordinary 3-D printer ranked #2 and they almost picked it; `living cells` gave a cell counter and "Cell EFFusion" furnaces | "Bioprinting, living cells" |
| 2. Wind tunnel | No (gave up) | not recorded | `drone propeller` | One wrong result ("Laser Oscillator/Amplifier Pro"), so they assumed UTD had nothing; then `wind speed` showed a speed mixer and two saws first | "Propeller, drone, aerodynamics, airflow" |
| 3. Centrifuge (Bioengineering) | Yes, using the Bioengineering filter (12 centrifuges) | not recorded | `blood separation` (only "Blood Analyzer"), then `centrifuge` | The first search found only a Blood Analyzer | "Spin, blood, separate" |

Filled in from the friend's write-up (2026-12-08). It didn't record times or every word typed in order, so those are marked "not recorded" or are the searches it mentions. The quotes are the words they said they expected to work, split by task.

## Ask afterwards

1. What was the most confusing moment, and what did you expect to happen instead?
2. When a result said "Contact: Not listed", what would you actually have done next?

## After the test

Bring the filled-in table back before changing anything. Changes should come from what the friend actually did. The "Not found" rows above are predictions, not problems yet.

---

## What the test found (run 2026-12-08)

A friend who had never seen the site did the three tasks and answered the follow-up questions. They used an AI tool to write up their answers, so the quotes may be reworded; I checked each finding against the live site and `data/clean/equipment.json`.

### Findings

| # | Finding | Evidence | Checked against the site/data |
|---|---|---|---|
| 1 | **Confident wrong results are worse than no results.** When a search showed one unrelated result, they assumed UTD had nothing and wanted to give up. | `drone propeller` → only "Laser Oscillator/Amplifier Pro"; `blood separation` → only "Blood Analyzer"; `living cells` → cell counter, incubator, "Cell EFFusion" furnaces | Confirmed |
| 2 | **"How do I reach this person?" was the biggest gap.** A name alone wasn't enough, and on "Contact: Not listed" they didn't know who to ask. | Every "Not listed" card already says "Ask the [department] department" in small grey text, and they **didn't notice it** | Hint exists but is too easy to miss |
| 3 | **"Off-site: No / Not recorded" read as jargon** on every card. | Off-site is "Yes" on only 2 of 1,406 listings; 520 "No", 884 never recorded | Confirmed |
| 4 | **Names cut off at 30 characters looked like a bug** and lowered trust (e.g. "Upgrade Kit SEM Workstation Wi"). | 191 names are exactly 30 characters, the source system's limit; no name is longer | Confirmed |
| 5 | **Ranking works when the words match, struggles when no listing has all of them.** | `centrifuge` perfect; `3d print cells` almost led them to an ordinary 3-D printer at #2; `wind speed` showed mixers and saws first | Confirmed |
| 6 | **The department filter worked.** They saw it straight away and used the counts to solve Task 3 (12 centrifuges in Bioengineering). | — | Keeps decision 41 as it is |
| 7 | **The banner is clear.** Their one-sentence description ("a searchable list of UTD engineering lab equipment and who's in charge of each piece") matched the site's purpose. | — | — |
| 8 | **"4 units" was understood** as four of the same machine. | — | Supports merging duplicates as units |
| 9 | **The opening view isn't impressive:** browsing starts at "1 Channel Linear Voltage Amp" because it's A–Z. | — | Confirmed |

**Words they expected to work:** bioprinting, living cells, propeller, drone, aerodynamics, airflow, spin, blood, separate. These are synonym candidates, but they came from my own three tasks, so adding them all would overfit the test (see the caveat in `test_queries.md`).

### What I changed because of it (decision 50)

| # | Change | Finding | Status |
|---|---|---|---|
| 1 | When no person is named, show the department as the contact ("Mechanical Engineering department", with "No named person in the records" underneath) | 2 | Done (decision 52) |
| 2 | Show the Off-site row only when it's "Yes" | 3 | Done (decision 51) |
| 4 | Explain names cut off at 30 characters so they don't look like a bug | 4 | Done: first a grey "…" (decision 53), then replaced by a note that opens on tap, click or hover (decision 57) |
| 3 | "No close matches" message when every result is a weak match | 1 | Only if time before the demo |
| 5 | A few synonyms from their words, each added as a new test query | 1, 5 | Only if time before the demo |

### Next steps (not doing before the demo)
- **Contact details:** link names to the UTD directory. This needs the right URL format, and names stored in the wrong order (e.g. "PAUL,RICE") could send people to the wrong person.
- **Whether outside companies can use a machine, and what each machine does:** not in the source data; would need input from the departments.
- **A better starting view** than A–Z (e.g. grouped by department or by type of equipment).
- **Run the test with more people**, ideally real industry visitors, and with tasks I didn't write myself.
