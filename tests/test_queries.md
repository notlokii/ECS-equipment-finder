# Search test queries

These tests were written **before** the search code, so they describe what a visitor needs rather than what the code happens to do.
Each query is run twice: once against the **baseline** search (Fuse.js with default settings) and once **after** the improvements (synonyms, typo handling, ranking fixes). The before/after results are recorded below.

All expected sets come from the real data (`data/clean/equipment.json`, 1,406 listings). "Name" means the listing's equipment description.

## How a test is scored

A query **PASSES** only if all three are true:

1. **Should return:** every listing in this set appears somewhere in the results. Recall = found / expected.
2. **Must NOT return:** none of these listings appears in the **top 10** results, which is what a visitor actually reads.
3. **Top results are relevant:** at least **80%** of the top K results are "should return" listings, where K = the smaller of 10 and the number of expected listings (so `XRD`, with 3 expected, is judged on its top 3).

Rule 3 was **added after the first baseline run**, because rules 1–2 alone were too lenient. The baseline "passed" `FEI` while returning 343 results whose top 10 were all unrelated (e.g. Pfeiffer vacuum pumps), and "passed" `SEM` with 375 results. Rules 1–2 only punish *listed* wrong answers; rule 3 also punishes unlisted noise at the top. The baseline was re-scored with all three rules, so before/after use the same rules.

Two special cases:
- `asdfgh` passes only if there are **0 results**, so the page shows its helpful empty state.
- `TEM` has nothing to return (there is no TEM instrument in the data), so it is scored on rule 2 only.

## Test queries

| # | Query | Should return | Must NOT return (top 10) | Why it's a useful test | Baseline | After |
|---|---|---|---|---|---|---|
| 1 | `electron microscope` | 3 listings: "Mircoscope ION Beam FEI", "Upgrade Kit SEM Workstation Wi", "Micromanipulator for Electron" | Listings made by "Thermo Electron" (4 spectrometers/chambers); "Electron Beam Evaporator"; "Mini E-beam Evaporator" | From the brief. No item is literally called an electron microscope; the relevant ones say "SEM", "Ion Beam" or are truncated ("…for Electron"). "Electron" alone also matches evaporators and a manufacturer name. | FAIL: found 1/3; 0 of top 3 relevant (138 results) | FAIL: found 3/3, but only 2 of top 3 relevant (Semtester ranks #2) (77 results) |
| 2 | `3D printing` | 32 listings whose name contains "print", except "Centrifuges Biomate Printer" | Names with "3D"/"3-D" but not "print" (e.g. "3D Scanning Platform", "3D Scanning Vibrometer System"); "Centrifuges Biomate Printer" | From the brief. The data says "3D printer", "3-D Printer", "Printer 3D", "3D Bio Printer", "3d Print", never "printing". | FAIL: missed BIO X 3D Bioprinter; 3D Scanning Platform in top 10 (65 results) | PASS (45 results) |
| 3 | `microscope` | 56 listings whose name contains "microscop" or the typo "mircoscop" (includes 7 "Mircoscope", "StereoMircoscope", truncated "Microscop") | Names starting with "Micro" that aren't microscopes (e.g. "Micromanipulator…", "Microcentrifuge…") | Typos and truncation in the source must not hide equipment. | PASS (196 results) | PASS (62 results) |
| 4 | `oscilloscope` | 18 listings (16 "Oscilloscope" + 2 "Osilloscope"), 32 units | — | Typo in the source. The 2 "Osilloscope Mixed Signal" listings have quantities **×8 and ×5**, so this also checks that quantities show on the cards. | PASS (116 results) | PASS (18 results) |
| 5 | `SEM` | "Upgrade Kit SEM Workstation Wi", "Semtester 1000 SEM 1000lb Te" | "Micromanipulator Assembly", "Analyzer Semiconductor" | Trap: "sem" is inside "Assembly" and "Semiconductor". | FAIL: 1 of top 2 relevant (375 results) | PASS (2 results) |
| 6 | `TEM` | Nothing (there's no TEM in the data) | Any name containing "System" (62 listings) or "Temp"/"Temperature" (16 listings) | Trap: "tem" is inside "System" and "Temperature". An honest "no results" is better than 78 wrong ones. | FAIL: System/Temperature names in top 10 (609 results) | PASS (0 results) |
| 7 | `FEI` | "Mircoscope ION Beam FEI" + all 50 listings with contact Baowei Fei | Listings whose contact is Xu Feng (3) | Matches an instrument name **and** a person. Fuzzy search may also match "Feng". | FAIL: 0 of top 10 relevant (343 results) | PASS (51 results) |
| 8 | `Baowei Fei` | All 50 listings with contact Baowei Fei | Any listing with a different contact | Search by person must find all of their equipment. | PASS (168 results) | PASS (51 results) |
| 9 | `XRD` | 3 listings: "Miniflex 6G X-ray Diffraction", "MiniFlex 6g Benchtop x-ray Dif", "X-Ray DiffractoMete" | "Legend XTR Centrifuge", "Sorvall XTR Centrifuge" | "XRD" appears nowhere in the data; it needs a synonym for "x-ray diffraction". Fuzzy search may match "XTR" instead. | FAIL: found 0/3 (52 results) | PASS (3 results) |
| 10 | `wind tunnel` | 3 listings: "AF100 Subsonic Wind Tunnel", "Wind Tunnel Omega", "LAVISIOn-Update PIV Windtunnel" | "Rotatable window assembly" | "Windtunnel" is written as one word; "wind" must not match "window". | FAIL: 1 of top 3 relevant (69 results) | PASS (6 results) |
| 11 | `centrifuge` | 24 listings whose name contains "centrifug" (25 units; "Sorvall XTR Centrifuge" is ×2) | — | Many models and brands for one kind of instrument. | PASS (152 results) | PASS (24 results) |
| 12 | `asdfgh` | 0 results | Anything | Nonsense must show the empty state, not random fuzzy matches. | FAIL: 33 results | PASS (0 results) |
| 13 | `osciloscope` | Same 18 listings as #4 | — | **Added.** A typo typed by the *visitor* (one "l"), not one in the data. | PASS (114 results) | PASS (18 results) |
| 14 | `Paul Rice` | All 19 listings with contact Paul Rice | Any listing with a different contact | **Added.** His listings came from 4 raw spellings (`Paul,Rice`, `RICE,PAUL`, `paul,rice`, `Pau,l Rice`). This tests that the name cleaning pays off in search. | PASS (175 results) | PASS (24 results) |
| 15 | `Zeiss` | All 18 listings with "Zeiss" in the manufacturer | — | **Added.** Search by manufacturer, which also appears as "CaRL Zeiss MicroImaging". | PASS (286 results) | PASS (18 results) |

## Results summary

| Run | Queries passed | Mean recall | Notes |
|---|---|---|---|
| Baseline (Fuse.js defaults, re-scored with all 3 rules) | **7 / 15** | 87% | Fails on short words (TEM, SEM, FEI), nonsense (asdfgh), missing synonyms (XRD) |
| After improvements (`js/search.js`) | **14 / 15** | 100% | Only `electron microscope` fails, on rule 3 (see below) |

Measured on 2026-12-07 with `tests/run_tests.html` (same data, same tests, same three rules for both runs).

### The one remaining failure: `electron microscope`
All 3 expected listings are found (recall 100%), ranked #1, #3 and #4. The listing at #2 is **"Semtester 1000 SEM 1000lb Te"** (MTI Instr), which matches the "SEM" synonym. It is believed to be a tensile tester used inside an SEM (to verify). It is not in the "should return" set, so the top 3 is only 2/3 relevant (67%, below 80%).
The test was **left unchanged on purpose** (decision 39). Adding the Semtester after seeing the result would make the test pass by moving the target.

### Caveat: overfitting
Some search rules were written while looking at these 15 queries, so 14/15 overstates how well the search does on queries nobody has tested yet. Queries outside this list should be tried by hand before trusting the number.

#### Held-out check (2026-12-08)
17 queries that were **not** in the list above and were never used to tune the search. They were run on the live site on 2026-12-08, and Claude Code re-ran them against `js/search.js` with the same counts. Result counts are listings, not units.

**Worked well (10):** the top results are the expected kind of equipment.

| Query | Results | Top results |
|---|---|---|
| `laser` | 34 | 589nm Laser system, CO2 Laser Engraver Cutter, Compact Diode Laser |
| `freezer` | 23 | CryoCube -80 freezer, Cryocube freezer, Freezer -80C |
| `incubator` | 13 | Cell Culture Incubator, CellXpert C170i CO2 incubator, CO2 Incubator |
| `spectrometer` | 21 | Dielectric Spectrometer, GC Mass Spectrometer, NiColet 6700 Spectrometer |
| `robot` | 12 | ABB IRB140 Robot, Adept Cobra 600 Robot, Cyton Gamma 300 Robot |
| `ultrasound` | 8 | Bench-Top Ultrasound Sys, Research Ultrasound Platform, Ultrasound Probe |
| `furnace` | 10 | 1500C Split tube furnace, Compact RTP Tube Furnace, Furnace |
| `Instron` | 12 | Instron 5944 Test System, Instron 5960 Test Instrument, Instron 5969 Tensile Tester |
| `PCR` | 3 | PCR Mastercycler Nexus X2, PCR System, PROFLEX 3X32-WELL PCR SYSTEM |
| `MICROSCOPE` (all capitals) | 62 | Same as `microscope`: capitals make no difference |

**Weak (5):** the search returns something, but not what a visitor most likely wants.

| Query | Results | What happens | Why |
|---|---|---|---|
| `tensile` | 1 | Only "Instron 5969 Tensile Tester"; misses the other Instron test systems (e.g. "Instron 5944 Test System") | Only one listing has the word "tensile" in it; the search matches words, not what a machine does |
| `blood` | 1 | Only "Blood Analyzer"; no centrifuges | No centrifuge listing mentions blood |
| `spin` | 6 | Spin coaters and a "Spin Processor", no centrifuges | Same: matches the word, not the purpose |
| `aerodynamics` | 1 | Only "Aerodynamic Particle Sizer"; no wind tunnels | Same |
| `drone propeller` | 1 | One wrong match: "Laser Oscillator/Amplifier Pro" | The cut-off-name rule (decision 37) treats the "Pro" at the end of a 30-character name as the start of "propeller" |

**Not supported (2):** `ECW3` and `BSB13` (building and room codes) give 0 results. The search looks only at name, manufacturer, model and contact, never at location.

**What this shows:** on held-out queries that name a kind of equipment, the search works (10 of 10). It fails when the visitor describes a *purpose* (`blood`, `spin`, `aerodynamics`, `tensile`) instead of a name, the same gap the stranger test found (`tests/user_test.md`). **No synonyms were added to fix these.** Adding them now would only make these particular queries pass, which is the overfitting this caveat warns about. They're listed as limitations and next steps: purpose words and synonyms tested on new queries, the "no close matches" message (decision 50), and searching by location.

## Corrections to the seed list

The seed list had a few facts that don't match the data. The tests above use the corrected versions:
- **electron microscope:** "Mircoscope ION Beam FEI" is **not** one of the 4 names containing "electron". Those 4 are a laser/electronics system, a Thermo Electron spectrometer, an electron beam evaporator and "Micromanipulator for Electron".
- **FEI:** it's not a manufacturer anywhere in the data. It appears only in the name "Mircoscope ION Beam FEI", whose manufacturer is Zyvex.
- **microscope:** 56 listings (57 units), not 49 + 7. The 7 "Mircoscope" typos are included in the 56.
- **centrifuge:** only one centrifuge listing is merged ("Sorvall XTR Centrifuge", ×2), not many. Quantities are tested with #4 instead ("Osilloscope Mixed Signal", ×8 and ×5).
- **TEM:** there's no transmission electron microscope in the data. The one name starting with "Tem" ("…Benchtop Tem") is a temperature chamber cut off at 30 characters.

## Purpose searches (decision 59)

The stranger test and the held-out check above found the same gap: the search finds equipment by its **name**, but a visitor who doesn't know the name describes what they want to **do** ("separate blood", "drone propeller"). The brief says the equipment "may not be widely known to potential users", so this is the case that matters most for them.

These 18 tests were written **before** the purpose search was built (committed on their own first), with expected sets taken from the real data. Most of the query words appear in **no** equipment name. They use the same three rules as the 15 tests above, and run in their own table in `tests/run_tests.html`, so the 14/15 score above stays comparable with earlier runs.

**Honest note on overfitting:** `drone propeller`, `separate blood samples` and `3d print living cells` come from the stranger test's own tasks. They're in this tuning set *because* the search was built to fix them. The held-out list further down is the fairer check.

| # | Query | Should return | Must NOT return (top 10) | Baseline (Fuse.js) | Word search (before purpose search) |
|---|---|---|---|---|---|
| P1 | `separate blood samples` | 23 centrifuges (names with "centrifuge", plus the Sorvall ST8 cell-culture centrifuges and the Allegra rotor set; not the "Centrifugal" fan/mixers or "Centrifuges Biomate Printer") | — | FAIL (9 results, 0% recall) | FAIL (3 results, 0%) |
| P2 | `see bacteria up close` | The 56 microscopes (same set as test 3) | — | FAIL (3, 0%) | FAIL (2, 0%) |
| P3 | `drone propeller` | The 3 wind tunnels | "Laser Oscillator/Amplifier Pro" (the stranger test's wrong match) | FAIL (85, 0%) | FAIL (1, 0%: only the wrong match) |
| P4 | `3d print living cells` | The 3 bioprinters | — (rule 3: they must be the top 3) | FAIL (10, 0%) | FAIL (59, 100%, but an ordinary 3-D printer in the top 3) |
| P5 | `test how strong a material is` | 20 strength testers (Instron, fatigue, tensile, hardness, impact, MTS, BioTester, Semtester, ElectroForce) | — | FAIL (1, 0%) | FAIL (22, 60%) |
| P6 | `keep samples frozen` | 22 freezers (not freeze dryers) | — | FAIL (6, 0%) | FAIL (2, 0%) |
| P7 | `record brain activity` | 8 neural recording systems (Neuropixel, Plexon, OmniPlex, CerePlex, NeuralGlider, NeuroNexus, EEG) | — | FAIL (3, 0%) | FAIL (3, 13%) |
| P8 | `grow bacteria` | 18 incubators | — | FAIL (52, 0%) | FAIL (0) |
| P9 | `copy DNA` | 8 PCR machines and thermal cyclers | — | FAIL (115, 0%) | FAIL (1, 0%) |
| P10 | `anneal metal` | The 10 furnaces | — | FAIL (129, 20%) | FAIL (4, 0%) |
| P11 | `slow motion video` | The 5 high-speed cameras (Phantom, Photron) | — | FAIL (21, 0%) | FAIL (6, 0%) |
| P12 | `heat map of a circuit board` | 9 thermal / infrared cameras | — | FAIL (0) | FAIL (15, 0%) |
| P13 | `walking gait analysis` | 7 gait, force-plate and motion-capture systems | — | FAIL (9, 0%) | FAIL (10, 29%) |
| P14 | `thin film deposition` | 15 deposition tools (sputtering, evaporators, ALD, PLD, laser deposition, MBE; not rotary evaporators) | — | FAIL (19, 7%) | FAIL (8, 7%) |
| P15 | `machine learning` | 44 servers and compute workstations | — | FAIL (36, 2%) | FAIL (18, 2%) |
| P16 | `oxygen free environment` | 16 glove boxes and anaerobic chambers | — | FAIL (2, 0%) | FAIL (0) |
| P17 | `lithium battery` | 14 battery tools (battery testers, the pouch-cell line, 18650 cells) | — | FAIL (17, 21%) | FAIL (6, 21%) |
| P18 | `chemical composition` | 36 analysis instruments (spectrometers, FTIR, Raman, XPS, chromatographs, RGA, XRD, elemental analyser). **Corrected from 37:** the first version's pattern for "XPS" also matched a "Dell XPS" laptop, a mistake in the test, not a change made to help the search pass | — | FAIL (81, 3%) | FAIL (10, 0%) |

**Before the purpose search: 0 / 18** for both searches (measured 2026-12-08).

**After the purpose search: 18 / 18, mean recall 100%** (2026-12-08, `tests/run_tests.html`, second table). The 15 tests above stay at **14 / 15**. This is the tuning set, so passing it is expected: the capability map was adjusted until it passed. Two of those adjustments are worth knowing about:
- P18's count was corrected from 37 to 36 because the test was wrong (see the table), not the search.
- Two microscope accessories that I'd first excluded from "See tiny details" were put back, because the expected set for P2 had been written first and included them. The test decided, not the code.

### Held-out purpose queries (written before the code, never used to tune it)

A query passes if the **top 3 results** are the intended kind of equipment (judged by hand, because there's no fixed expected set). These are run once after the purpose search is finished; the capability map is **not** changed after seeing these results, whatever they are.

| # | Query | Intended equipment |
|---|---|---|
| H1 | `measure muscle signals` | EMG systems |
| H2 | `crash test` | Impact testers (or high-speed cameras) |
| H3 | `make a prototype part` | 3D printers or machining tools |
| H4 | `identify an unknown powder` | XRD, spectrometers, elemental analyser |
| H5 | `sterilize lab tools` | Autoclave, sterilizers |
| H6 | `airflow around a car` | Wind tunnels |
| H7 | `nanoparticle size` | Zetasizer, particle sizers |
| H8 | `solar panel testing` | Solar simulators |
| H9 | `ultrapure water` | Water purification systems |
| H10 | `cut aluminum sheet` | Shears, saws, waterjet, laser cutters |
| H11 | `see inside the body` | Ultrasound, medical imaging |
| H12 | `check if a part vibrates` | Vibrometers, shakers |
| H13 | `grow cells for tissue engineering` | Incubators, bioreactor, biosafety cabinets |
| H14 | `run big simulations` | Servers, compute workstations |
| H15 | `weigh a tiny sample` | Analytical balances |

#### Held-out results (run once, 2026-12-08, capability map frozen in commit 4132ba0)

"Before" is the word search as it was before the purpose search (commit 10e2205), run on the same queries afterwards for comparison. **Pass** = all of the top 3 are the intended kind; **Partial** = 2 of 3; **Fail** = fewer.

| # | Query | Need recognised | Top 3 after | Before | After |
|---|---|---|---|---|---|
| H1 | `measure muscle signals` | Measure muscle activity | Ultrasonic velocity measurement, EMG recording system, Trigno (EMG) | Fail (oscilloscopes) | **Partial**: #1 matched the word "measure" |
| H2 | `crash test` | none | Fatigue testing machines | Fail | **Fail**: strength testers, but no impact tester |
| H3 | `make a prototype part` | 3D print & prototype | 3D printers | Fail (polisher, laser) | **Pass** |
| H4 | `identify an unknown powder` | Find out what it's made of | Spectrometers (Dielectric, GC Mass, high-temperature cell) | Fail (0 results) | **Pass** |
| H5 | `sterilize lab tools` | none | Lathe, "Tooling Tool", lab load system | Fail | **Fail**: no sterilizing need in the map |
| H6 | `airflow around a car` | Airflow & fluid flow | Airflow Bench, Round Split-Tubular **Furnace**, Subsonic Wind Tunnel | Fail | **Partial**: the furnace matched "around" → "Round" |
| H7 | `nanoparticle size` | Measure particles & aerosols | Zetasizers | Fail (0 results) | **Pass** |
| H8 | `solar panel testing` | Batteries, electrochemistry & solar | Lab **Battery** Testing System, two solar simulators | Fail (fatigue testers) | **Partial**: battery tester ranked first |
| H9 | `ultrapure water` | none | Water conditioner, water chillers | Fail | **Fail**: no water-purification need in the map |
| H10 | `cut aluminum sheet` | Cut, machine & weld | Pouch-forming sheet cutter, two lathes | Fail | **Fail**: lathes don't cut sheet |
| H11 | `see inside the body` | none | "Microscope Body Stemi 508" (only result) | Fail | **Fail**: no medical-imaging phrase for this wording |
| H12 | `check if a part vibrates` | Vibration & sound | Polisher "and parts", Scanning Vibrometer, vibration isolation table | Fail | **Fail**: only the vibrometer fits |
| H13 | `grow cells for tissue engineering` | Grow & handle cells | Cell culture incubator, cell counter, cell-culture centrifuge | Partial | **Pass** (all cell-culture equipment) |
| H14 | `run big simulations` | Track how people move, Computing | Driving simulator, Plexon simulator, solar simulator | Fail | **Fail**: "simulator" in names outranks the computing need |
| H15 | `weigh a tiny sample` | See tiny details, Weigh, mix & prepare | Analytical balances | Fail | **Pass** |

**Before: 0 pass, 1 partial, 14 fail. After: 5 pass, 3 partial, 7 fail.**

**What this shows:** when a query uses words the map has (muscle, prototype, unknown, particle, solar, cells, weigh), the right equipment now comes up, even for wording it was never tuned on. It fails in two ways:
1. **The need isn't in the map at all** (sterilizing, water purification, crash/impact, "inside the body"). A hand-written map only knows what someone wrote into it.
2. **A literal name match outranks the purpose match** (H1 "measure", H6 "around" → "Round", H8, H12 "parts", H14 "simulator"). This is by design: a listing that contains the visitor's own words ranks above one suggested by purpose, because that's what makes the name searches in the first 15 tests keep working. The trade-off is that a stray word match can push a suggestion down to #2 or #3. The right equipment is still on the first screen in every Partial case.

**Not changed after seeing these.** Fixing them now would make these 15 pass and tell us nothing; they're listed as next steps (a sterilizing / water / imaging need, and a check of the name-vs-purpose order on new queries).

