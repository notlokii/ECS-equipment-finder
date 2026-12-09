"""
build_data.py - Clean and combine the raw ECS equipment workbooks into one
searchable dataset for the website.

INPUT
    data/raw/*.xlsx   3 workbooks, one per department. Only read, never modified.

OUTPUT
    data/clean/equipment.json           one object per equipment listing; loaded
                                        by the website (js/app.js) and the
                                        search tests (tests/run_tests.js)
    data/clean/data_quality_report.md   what was cleaned and merged, with counts

PIPELINE (each section below is one step, run in this order)
    1. Load    read every sheet as text and tag each row with where it came from
    2. Map     rename each sheet's columns into one shared format
    3. Clean   turn blanks and "Required" placeholders into empty values
    4. Names   put contact names into one "First Last" format
    5. Merge   combine identical rows into one listing with a quantity
    6. Write   save equipment.json and the data-quality report
    7. Check   4 checks on the written file: no rows lost, every contact traces
               to the source, no person under two names, no serials published

HOW TO RUN (works from any folder)
    python3 scripts/build_data.py

REQUIRES
    pandas
    openpyxl (pandas uses it behind the scenes to read .xlsx files)
"""

import datetime
import json
import pathlib

import pandas as pd

# Paths are built from this script's own location rather than the folder the
# user happens to be in, so the script finds the data wherever it is run from.
PROJECT_ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW_DIR = PROJECT_ROOT / "data" / "raw"
CLEAN_DIR = PROJECT_ROOT / "data" / "clean"

# Which department each workbook belongs to.
# Written out by hand instead of guessed from the file name, because the file
# names are inconsistent ("BioEngineering UTD", ".xls.xlsx") and the website
# should spell each department exactly one way.
DEPARTMENTS = {
    "Equip_BioEngineering UTD.xls.xlsx": "Bioengineering",
    "Equip_Material Science Engineering.xls.xlsx": "Materials Science & Engineering",
    "Equip_Mechanical Engineering.xls.xlsx": "Mechanical Engineering",
}

# pandas numbers the first data row 0, but in Excel that same row is row 2
# (row 1 is the header). Adding 2 gives the row number a person sees in Excel,
# so every listing on the website can be traced back to its exact source row.
EXCEL_ROW_OFFSET = 2

# The shared format every sheet is converted into (Section 2), in output order.
SHARED_COLUMNS = ["name", "manufacturer", "model", "contact", "location", "department", "offsite"]

# Internal columns are kept for checks and the data-quality report but are
# NEVER written to equipment.json (the website). "serial" holds Materials
# Science's serial numbers: they're internal inventory details, so they're not
# published, but they are used as evidence that merged duplicate rows really
# are separate physical units - see decision 7 in DECISIONS.md.
INTERNAL_COLUMNS = ["serial"]

# Provenance columns travel alongside the shared ones so every row stays
# traceable to its source until the duplicates are merged in Section 5.
PROVENANCE_COLUMNS = ["source_file", "source_row"]

# Exactly which fields go into equipment.json, in this order. Listing them
# explicitly (instead of writing "every column") is what guarantees internal
# columns such as serials and contact_raw can never leak onto the website.
OUTPUT_FIELDS = SHARED_COLUMNS + ["quantity", "source_rows"]

# Total rows across all three sheets, counted independently by
# scripts/audit_data.py (546 + 432 + 575). Section 7 checks the output against
# this number, so a row lost anywhere - even while loading - is caught.
# If the source workbooks are ever updated, re-run the audit and update this.
EXPECTED_SOURCE_ROWS = 1553

# How each source column name maps onto the shared format.
# One dict works for all three sheets because no two sheets use the same
# column name to mean different things. "Owner" (Materials Science) and
# "Custodian" (the other two) both mean the person to contact, so both map to
# "contact" - this is the key step that lets the three sheets be combined.
COLUMN_MAP = {
    "Asset Description": "name",
    "Manufacturer": "manufacturer",
    "Model": "model",
    "Custodian": "contact",
    "Owner": "contact",
    "Location": "location",
    "Offsite": "offsite",
    "Serial Identification": "serial",  # internal only - see INTERNAL_COLUMNS
}

# Columns that a sheet is allowed NOT to have. Those sheets get empty values
# instead. Materials Science has no Model column; only Bioengineering has
# Offsite; only Materials Science has serial numbers. Any OTHER column missing
# from a sheet is treated as an error, because it would mean the sheet's
# layout changed unexpectedly.
OPTIONAL_COLUMNS = {"model", "offsite", "serial"}

# Source columns deliberately left out of the public dataset, each with the
# reason. Listing them explicitly (instead of just keeping what we need) means
# a NEW, unexpected column causes an error rather than vanishing silently.
DROPPED_COLUMNS = {
    "Acquisition Date": "internal asset detail; only one sheet has it",
    "Profile Id": "internal asset category code; shared by many items (68 codes for 575 rows), not meaningful to visitors",
    "Dept Unit": "same value ('Engineering and Computer Sci') in every row",
    "Area Id": "internal code; one value per file, repeats the department",
    "Area Descr": "one value per file; repeats the department",
}

# Columns that hold free text typed by people, and therefore need cleaning.
# (department and the provenance columns are set by this script, so they're
# already clean.)
TEXT_COLUMNS = ["name", "manufacturer", "model", "contact", "location", "offsite"]

# "Required" is a placeholder meaning "unknown". This pattern catches it in any
# capitalization AND its corrupted variants seen in the data:
#   "Required", "REQUIRED", "Requied" (typo, 6 cells), "RequiredFrom User"
# Why "^requi":
#   ^      = must be at the START of the value. Without it, a real item like
#            "Multi Freq Capacitance Bridge" would match and be wiped.
#   requi  = short enough to also catch the "Requied" misspelling.
# Section 3 prints every distinct value this pattern matched, so a wrong match
# would be visible in the output.
PLACEHOLDER_PATTERN = r"^requi"

# Other exact values to treat as unknown (written in UPPERCASE, because values
# are uppercased before comparing, so "NA", "na" and "Na" all match).
# "NA" (5 models, 4 serials) and "N/A" (1 serial) mean "not available", not a
# real model or serial - see decision 10 in DECISIONS.md.
OTHER_UNKNOWN_VALUES = {"NA", "N/A"}

# How the Offsite flag is shown on the website. In the source data, blank
# means the item is on campus and "Y" means it is kept off-site.
# Only applied to sheets that actually HAVE an Offsite column. Departments
# that never recorded it stay empty ("not recorded"), because writing "No"
# would claim something the data doesn't say - see decision 11 in DECISIONS.md.
OFFSITE_LABELS = {"": "No", "Y": "Yes"}

# Hand-checked name fixes, applied AFTER the automatic rules in Section 4.
#   key   = the name as the automatic rules display it
#   value = the correct display name
# e.g. "Rice Paul": "Paul Rice"
# Every entry should be checked by a person (against the department website or
# the other spellings printed by Section 4) - never guessed - and logged in
# DECISIONS.md, because each one changes who a visitor is told to contact.
ALIASES = {
    # How to read this block: each comment says where the correct name came
    # from. "Gemini + URL" entries were looked up with an AI tool that had to
    # cite an official UTD page (2026-12-06, see PROMPT_LOG.md).
    # Checked 2026-12-08: all 28 cited URLs were opened again; every page
    # loaded and shows the name in the order used here (PROMPT_LOG #25).

    # --- Order confirmed: Gemini + official URL ------------------------------
    "Fei Baowei": "Baowei Fei",                     # be.utdallas.edu/people/faculty/baowei-fei/
    "Jones Caroline": "Caroline Jones",             # be.utdallas.edu/people/faculty/caroline-jones/
    "Cao Chen": "Chen Cao",                         # profiles.utdallas.edu/chen.cao
    "Obaid Girgis": "Girgis Obaid",                 # be.utdallas.edu/people/faculty/girgis-obaid/
    "Ferruzzi Jacopo": "Jacopo Ferruzzi",           # be.utdallas.edu/people/faculty/jacopo-ferruzzi/
    "Dormer James": "James Dormer",                 # news.utdallas.edu/health-medicine/cancer-smart-surgical-microscope-fei-2019/
    "Veyan Jean-Francois": "Jean-Francois Veyan",   # mse.utdallas.edu/ourteam/faculty/technical-staff/
    "Ruths Justin": "Justin Ruths",                 # me.utdallas.edu/faculty/justin-ruths/
    "Powell Mark": "Mark Powell",                   # news.utdallas.edu/faculty-staff/jonsson-school-honors-its-own-in-year-end-award-ce/
    "Rice Paul": "Paul Rice",                       # labs.utdallas.edu/bmnl/paul-rice/
    "Prasad Shalini": "Shalini Prasad",             # be.utdallas.edu/people/faculty/shalini-prasad/
    "Varner Victor": "Victor Varner",               # be.utdallas.edu/people/faculty/victor-varner/
    "Li Wei": "Wei Li",                             # me.utdallas.edu/faculty/wei-li/
    "Jin Yaqing": "Yaqing Jin",                     # me.utdallas.edu/faculty/yaqing-jin/
    "Ding Yichen": "Yichen Ding",                   # be.utdallas.edu/people/faculty/yichen-ding/
    "Zhou Yue": "Yue Zhou",                         # labs.utdallas.edu/zhou/people/
    "Addou Rafik": "Rafik Addou",                   # mse.utdallas.edu/ourteam/faculty/addou-rafik/
    "Ware Taylor": "Taylor Ware",                   # news.utdallas.edu/science-technology/bioengineer-has-designs-on-creating-smart-adhesive/
    "Black Bryan": "Bryan Black",                   # engineering-research.utdallas.edu/shared-resources-drive-discoveries-in-neural-interface-tech/
    "Quevedo-Lopez Manuel": "Manuel Quevedo-Lopez", # mse.utdallas.edu/ourteam/faculty/quevedo-lopez-m/

    # --- Full name confirmed: Gemini + official URL ---------------------------
    # These ADD text the source cut off or left out, so check the URL first.
    "Maria Josefina Arellano-Jime": "Maria Josefina Arellano-Jimenez",   # mse.utdallas.edu/ourteam/faculty/technical-staff/ (raw truncated)
    "Maria Josefina Arellano-Jimen": "Maria Josefina Arellano-Jimenez",  # same page (raw truncated)
    "Medel Lim Suan": "Medel B. Lim Suan Jr.",                           # news.utdallas.edu/health-medicine/protein-engineering-collaboration-2026/

    # --- Reordered "Last,First Middle" names: order CONFIRMED (Gemini + URL) --
    "Danieli Bc Rodrigues": "Danieli BC Rodrigues",         # be.utdallas.edu/people/faculty/danieli-rodrigues/
    "Dhamu Vikram Narayanan": "Vikram Narayanan Dhamu",     # labs.utdallas.edu/bmnl/vikram-narayanan-dhamu/
    "Hoyt Kenneth Leon": "Kenneth Leon Hoyt",               # research.utdallas.edu/about/awards-recognition/faculty-early-career-awards
    "Iungo Giacomo Valerio": "Giacomo Valerio Iungo",       # me.utdallas.edu/faculty/giacomo-valerio-iungo/
    "Polimyr Dave Dingal": "Polimyr Caesar Dave Dingal",    # profiles.utdallas.edu/davedingal
    "Ware Taylor Hutchins": "Taylor Hutchins Ware",         # websites.utdallas.edu/jonssonADR/jonsson-school-recognition-research-awards/

    # --- Reordered "Last,First Middle" names: order confirmed by hand --------
    "Bittner Andrew L": "Andrew L Bittner",                 # me.utdallas.edu/staff/ lists "Andrew Bittner" (2026-12-08)

    # --- Reordered/repaired: UNVERIFIED (Gemini found no official page) ------
    # Kept because they only reorder words already in the raw data and match
    # the "Last,First Middle" pattern of their raw cells.
    "Cheatham James Michael": "James Michael Cheatham",
    "Edwards Kyong C": "Kyong C Edwards",
    "Goodnight John Francis": "John Francis Goodnight",
    "Joo Hyun MoonJooHyun Moon": "Joo Hyun Moon",           # raw cell repeats the name twice
    "Kuhlo Steven Joseph": "Steven Joseph Kuhlo",
    "Mcconnell John D": "John D McConnell",
    "Meyers Eric Christopher": "Eric Christopher Meyers",
    "Montoya Rodrigo Bernal": "Rodrigo Bernal Montoya",     # double surname "Bernal Montoya"
    "Rennaker Robert L": "Robert L Rennaker",
    "Robbins Roger Alan": "Roger Alan Robbins",

    # --- Fixed from the data itself (no lookup needed) ------------------------
    "Pau L Rice": "Paul Rice",                              # misplaced comma in raw "Pau,l Rice"
    "Stuart CogaN": "Stuart Cogan",                         # capitalisation typo; "Stuart,Cogan" also in data

    # --- Chosen without an official source: UNVERIFIED ------------------------
    # Raw data is split 4 rows "Jones,Kyle" vs 4 rows "JONES,KYLE", and no UTD
    # page was found (Gemini + manual search, 2026-12-06). "Kyle" is a common
    # given name and "Jones" a common family name, and this matches what the
    # ALL-CAPS rule produces. Chosen so the person isn't split in two on the site.
    "Jones Kyle": "Kyle Jones",

    # --- Checked by hand on the official page --------------------------------
    # Gemini answered "You Li" but cited a ".../li-you/" URL, so I opened the
    # page myself (2026-12-06): it shows "You Li".
    "Li You": "You Li",                             # be.utdallas.edu/people/faculty/li-you/

    # --- Decided by me (2026-12-06), source found 2026-12-08 -------------------
    # Raw "Dong,Qian" (1 row) vs "DONG,QIAN" (1 row); Gemini found no page.
    # The official faculty page is titled "Dong Qian", and the faculty list
    # writes "Qian, Dong" (family name first), so the family name is Qian.
    "Qian Dong": "Dong Qian",                       # me.utdallas.edu/people/faculty/dong-qian/

    # --- Same person, one-row spelling variant (decision 17) ------------------
    # Same department (Bioengineering); the official page uses only one spelling.
    "Steven Levene": "Stephen Levene",              # be.utdallas.edu/people/faculty/stephen-levene/ (18 listings vs 1)
    "Viktor Varner": "Victor Varner",               # be.utdallas.edu/people/faculty/victor-varner/ (11 listings vs 1)
}


# =============================================================================
# SECTION 1 - Load
# =============================================================================

def load_sheets():
    """
    Read every sheet of every workbook in data/raw/ and tag each row with
    where it came from (source_file, department, source_row).

    Returns: a list of DataFrames, one per sheet. The sheets are NOT combined
    yet, because each department names its columns differently; Section 2
    maps them into one shared format first, then combines them.
    """
    # Skip Excel lock files ("~$..."), which appear while a workbook is open
    # in Excel and are not real data.
    files = sorted(f for f in RAW_DIR.glob("*.xlsx") if not f.name.startswith("~$"))

    # Stop with a clear message if the files on disk don't match DEPARTMENTS.
    # Carrying on would quietly build a dataset with a department missing, or
    # with rows that have no department - both are silent data loss.
    found = {f.name for f in files}
    expected = set(DEPARTMENTS)
    if found != expected:
        raise SystemExit(
            "data/raw/ does not match the DEPARTMENTS list in build_data.py.\n"
            f"  Missing files:    {sorted(expected - found) or 'none'}\n"
            f"  Unexpected files: {sorted(found - expected) or 'none'}"
        )

    sheets = []
    for file in files:
        # sheet_name=None -> read EVERY sheet, so nothing is skipped if a
        #   workbook ever gains a second sheet.
        # dtype=str -> read every cell as text, so pandas doesn't guess types
        #   (e.g. turning a model number "0123" into the number 123).
        # keep_default_na=False -> stop pandas from silently turning text like
        #   "NA" or "N/A" into missing values. Our data really contains
        #   Model = "NA"; deciding what that means is Section 3's job, not
        #   the loader's. Truly empty cells are read as "" (empty text).
        workbook = pd.read_excel(file, sheet_name=None, dtype=str, keep_default_na=False)

        for sheet_name, df in workbook.items():
            # Provenance tags: these let us trace any cleaned listing back to
            # the exact file and Excel row it came from, and they are how
            # Section 7 proves that no rows were lost.
            df["source_file"] = file.name
            df["department"] = DEPARTMENTS[file.name]
            df["source_row"] = df.index + EXCEL_ROW_OFFSET

            sheets.append(df)
            print(f"  Loaded {len(df):>4} rows  {file.name} [{sheet_name}]")

    return sheets


# =============================================================================
# SECTION 2 - Map columns into one shared format
# =============================================================================

def map_columns(sheets):
    """
    Convert each sheet's columns into the shared format, then combine all
    sheets into one table.

    Input:   the list of per-sheet DataFrames from load_sheets()
    Returns: two things -
      1. ONE DataFrame with SHARED_COLUMNS + INTERNAL_COLUMNS + PROVENANCE_COLUMNS
      2. not_recorded: {column: set of source files that had no such
         column}. Later sections need this to tell "this sheet never recorded
         it" apart from "this cell was left blank" - both look like "" here.
    """
    # Every source column must be accounted for: mapped, deliberately dropped,
    # or one of the provenance tags added in Section 1.
    known_columns = set(COLUMN_MAP) | set(DROPPED_COLUMNS) | {"source_file", "department", "source_row"}

    mapped_sheets = []
    not_recorded = {col: set() for col in OPTIONAL_COLUMNS}
    for df in sheets:
        file_name = df["source_file"].iloc[0]

        # Safety check 1: an unrecognised column means the source data changed.
        # Stop, so someone decides whether to map it or drop it on purpose.
        unknown = [col for col in df.columns if col not in known_columns]
        if unknown:
            raise SystemExit(
                f"{file_name} has columns build_data.py doesn't know about: {unknown}\n"
                "  Add each one to COLUMN_MAP (to keep it) or DROPPED_COLUMNS (to leave it out)."
            )

        # rename() returns a NEW DataFrame, so the loaded data is untouched.
        out = df.rename(columns=COLUMN_MAP)

        # Fill in shared/internal columns this sheet doesn't have.
        added = []
        for col in SHARED_COLUMNS + INTERNAL_COLUMNS:
            if col not in out.columns:
                # Safety check 2: only OPTIONAL_COLUMNS may be missing. A missing
                # "name" or "contact" column would mean a broken sheet.
                if col not in OPTIONAL_COLUMNS:
                    raise SystemExit(f"{file_name} has no column that maps to '{col}'.")
                # "" (not NaN) to match Section 1, where every value is text.
                out[col] = ""
                added.append(col)
                not_recorded[col].add(file_name)

        # Log what happened to this sheet's columns, so nothing is dropped silently.
        dropped = [col for col in df.columns if col in DROPPED_COLUMNS]
        print(f"  {file_name}")
        print(f"      dropped: {', '.join(dropped) or 'none'}")
        print(f"      added as empty: {', '.join(added) or 'none'}")

        # Selecting the columns by list also puts them in the same order for
        # every sheet, which is what lets them stack cleanly below.
        mapped_sheets.append(out[SHARED_COLUMNS + INTERNAL_COLUMNS + PROVENANCE_COLUMNS])

    # Stack the sheets on top of each other into one table.
    # ignore_index=True renumbers rows 0..N-1; without it, each sheet's
    # numbering would restart at 0 and row labels would repeat.
    # (The original Excel row is safe in source_row, so nothing is lost.)
    return pd.concat(mapped_sheets, ignore_index=True), not_recorded


# =============================================================================
# SECTION 3 - Clean unknown values
# =============================================================================

def clean_values(equipment, not_recorded):
    """
    Tidy whitespace and turn every way of saying "unknown" into one value: "".

    The raw data says "unknown" in several ways: truly empty cells, cells that
    contain only a space " ", and the "Required" placeholder (plus its typos).
    If they stayed different, the website would show "Required" as if it were
    a manufacturer, and two copies of the same item - one with " " and one
    with "Required" - would never be recognised as duplicates in Section 5.

    Input:   equipment    - the combined DataFrame from map_columns() (not modified)
             not_recorded - from map_columns(): which files lacked which column
    Returns: a cleaned copy
    """
    # Work on a copy so the caller's DataFrame stays exactly as loaded.
    cleaned = equipment.copy()

    # Serial numbers are cleaned by the same rules, so a "Required" serial
    # counts as unknown and is never used as evidence in the report.
    for col in TEXT_COLUMNS + INTERNAL_COLUMNS:
        # 1. Strip spaces from both ends, so " " becomes "" (blank) and
        #    "Oscilloscope " matches "Oscilloscope".
        # 2. Collapse runs of spaces inside the text to one space, so
        #    "Biological  Cabinet" matches "Biological Cabinet" when
        #    duplicates are merged and when visitors search.
        values = cleaned[col].str.strip().str.replace(r"\s+", " ", regex=True)

        # 3. Remove stray quote marks at the START of a value, a leftover from
        #    the export (e.g. '"Cylindrical (18650' in 9 rows). Only the start:
        #    a quote at the END can be a real inch mark, e.g. 'Monitor 24"'.
        has_stray_quote = values.str.startswith('"')
        if has_stray_quote.any():
            print(f"  {col:<13} stray leading quote removed: {values[has_stray_quote].value_counts().to_dict()}")
        values = values.str.lstrip('"').str.strip()

        # Find placeholders. Both checks give a True/False value per row.
        is_placeholder = values.str.match(PLACEHOLDER_PATTERN, case=False)
        is_other_unknown = values.str.upper().isin(OTHER_UNKNOWN_VALUES)
        is_unknown = is_placeholder | is_other_unknown

        # Log exactly which values are being blanked, so nothing changes silently
        # and a wrong match (e.g. a real name) would be easy to spot.
        blank_before = (values == "").sum()
        replaced = values[is_unknown].value_counts().to_dict()
        print(f"  {col:<13} already blank: {blank_before:>4} | placeholders -> blank: {replaced or 'none'}")

        # mask() swaps in "" wherever is_unknown is True and keeps every other value.
        cleaned[col] = values.mask(is_unknown, "")

    # Offsite: turn the raw codes into words a visitor understands - but ONLY
    # for rows from sheets that recorded Offsite. In the other sheets "" means
    # "never recorded", not "No", so those rows are left as "".
    recorded = ~cleaned["source_file"].isin(not_recorded["offsite"])

    # Any code we don't recognise stops the script, rather than being guessed.
    unexpected = set(cleaned.loc[recorded, "offsite"]) - set(OFFSITE_LABELS)
    if unexpected:
        raise SystemExit(f"Unexpected Offsite values: {sorted(unexpected)}. Add them to OFFSITE_LABELS.")
    cleaned.loc[recorded, "offsite"] = cleaned.loc[recorded, "offsite"].map(OFFSITE_LABELS)

    return cleaned


# =============================================================================
# SECTION 4 - Standardize contact names
# =============================================================================

def fix_word_case(word):
    """
    Title-case a word ONLY if it is all-caps or all-lowercase.

    Why not just call .title() on everything? Because it damages names that
    are already correctly capitalised: "McCall".title() gives "Mccall".
    A word with mixed capitals was typed deliberately, so it is left alone.
      "PAUL" -> "Paul"   "dingal" -> "Dingal"   "McCall" -> "McCall"
    """
    if word.isupper() or word.islower():
        return word.title()
    return word


def standardize_name(raw):
    """
    Turn one raw contact string into a display name: "First Last".

    Rules (from the manual data review):
      - Most names are "First,Last" -> keep the order.
      - ALL-CAPS names are usually "LAST,FIRST" -> swap the two parts.
      - Then fix capitalisation word by word, and apply any hand-checked ALIASES.
    Names the rules can't settle on their own are printed for review by
    print_names_to_review(), and fixed by adding them to ALIASES.
    """
    if raw == "":
        return ""

    # Every contact in the data has exactly one comma, but a name without one
    # is still handled (kept in its original order) rather than crashing.
    if "," in raw:
        first, last = raw.split(",", 1)
        # str.isupper() is True when every letter is uppercase, e.g. "RICE,PAUL".
        if raw.isupper():
            first, last = last, first
        words = f"{first} {last}".split()
    else:
        words = raw.split()

    display = " ".join(fix_word_case(word) for word in words)
    return ALIASES.get(display, display)


def standardize_contacts(equipment):
    """
    Add contact_raw (the original text, kept so every displayed name can be
    traced back to the source - checked in Section 7) and replace contact
    with the standardized display name.

    Input:   the cleaned DataFrame from clean_values() (not modified)
    Returns: a copy with contact standardized and a new contact_raw column
    """
    named = equipment.copy()
    # Section 3 trims spaces, collapses double spaces and removes leading quote
    # marks - but no contact cell had double spaces or a leading quote, so this
    # is the exact (trimmed) text from the Excel cell. Section 7's
    # check_contacts_trace_to_source() would fail if that ever stopped being true.
    named["contact_raw"] = named["contact"]
    named["contact"] = named["contact_raw"].map(standardize_name)
    return named


def print_names_to_review(named):
    """
    Print names the automatic rules can't safely settle, for a person to check.
    Nothing is changed here - fixes go into ALIASES by hand.

    1. AMBIGUOUS ORDER: the same words displayed in different orders,
       e.g. "Paul Rice" and "Rice Paul". These come from raw names written in
       both orders (PAUL,RICE / RICE,PAUL), so the rules can't know which part
       is the first name. Row counts are shown because the more common form
       is often - but not always - the right one.
    2. THREE OR MORE WORDS: middle names, two-part surnames or misplaced commas
       (e.g. "Pau,l Rice") make the order impossible to infer automatically.
    """
    has_name = named[named["contact"] != ""]

    # Group display names by their set of words, ignoring order and case:
    # "Paul Rice" and "Rice Paul" both become frozenset({"paul", "rice"}).
    # A frozenset is used because a normal set can't be used as a group key.
    word_sets = has_name["contact"].map(lambda name: frozenset(name.lower().split()))

    print("  Names to review - AMBIGUOUS ORDER (same words, different order):")
    found = False
    for _, group in has_name.groupby(word_sets):
        displays = group["contact"].unique()
        if len(displays) > 1:
            found = True
            for display in sorted(displays):
                rows = group[group["contact"] == display]
                raw_forms = ", ".join(sorted(rows["contact_raw"].unique()))
                print(f"      {display!r:<28} {len(rows):>3} rows   from: {raw_forms}")
            print()
    if not found:
        print("      none")

    print("  Names to review - THREE OR MORE WORDS (order can't be inferred):")
    long_names = has_name[has_name["contact"].str.split().str.len() >= 3]
    for display, rows in long_names.groupby("contact"):
        raw_forms = ", ".join(sorted(rows["contact_raw"].unique()))
        print(f"      {display!r:<28} {len(rows):>3} rows   from: {raw_forms}")


# =============================================================================
# SECTION 5 - Merge duplicate rows into listings
# =============================================================================

def describe_rows(department, rows):
    """
    Turn a department and its Excel row numbers into readable text, e.g.
    "Mechanical Engineering: rows 402, 403, 404" or "Bioengineering: row 17".
    This text goes into every listing so anyone can find the original rows.
    """
    label = "row" if len(rows) == 1 else "rows"
    return f"{department}: {label} {', '.join(str(r) for r in rows)}"


def merge_duplicates(named):
    """
    Combine rows that are identical in EVERY public field into one listing.

    Why merge: the audit showed fully duplicated rows are multiple physical
    units of the same item (Materials Science serial numbers confirm it), not
    errors. Showing 24 identical search results would bury everything else, so
    they become ONE listing with quantity = 24.

    Why ALL public fields: if any visible detail differs (location, contact,
    model...) the rows are kept as separate listings, because a visitor would
    need to know that difference. Nothing is ever merged on a guess.

    Nothing is lost: every listing records which Excel rows it came from
    (source_rows), and quantity always equals the number of rows merged, so
    the total of all quantities must equal the input row count (Section 7).

    Input:   the DataFrame from standardize_contacts() (not modified)
    Returns: one row per listing, with these extra columns:
      quantity     - how many source rows were merged (1 = no duplicates)
      source_rows  - readable text, e.g. "Mechanical Engineering: rows 402, 403"
      serials      - INTERNAL: the known serial numbers in this listing
      contact_raw  - INTERNAL: every raw spelling of the contact in this listing
    """
    # groupby() puts rows with the same values in all SHARED_COLUMNS into one
    # group. Two settings matter:
    #   sort=False   -> keep listings in their original file/row order
    #                   (pandas would otherwise sort them alphabetically).
    #   dropna=False -> by default pandas silently DROPS rows whose group key
    #                   is missing (NaN). Our values are all text so there
    #                   should be none, but this makes sure no row can vanish.
    groups = named.groupby(SHARED_COLUMNS, sort=False, dropna=False)

    # agg() builds one output row per group. Each new column is written as
    #   new_name=(column to read, how to combine that group's values)
    merged = groups.agg(
        quantity=("source_row", "size"),
        row_numbers=("source_row", lambda rows: sorted(rows)),
        serials=("serial", lambda values: sorted(v for v in values if v != "")),
        contact_raw=("contact_raw", lambda values: sorted(set(values))),
    ).reset_index()

    # Every row in a group has the same department (it's one of the grouping
    # columns), so one department name describes all of the group's rows.
    merged["source_rows"] = [
        describe_rows(dept, rows) for dept, rows in zip(merged["department"], merged["row_numbers"])
    ]

    # row_numbers was only needed to build source_rows; source_rows now holds it.
    return merged.drop(columns="row_numbers")


# =============================================================================
# SECTION 6 - Write outputs: equipment.json and data_quality_report.md
# =============================================================================

def write_equipment_json(listings, path):
    """
    Write one JSON object per listing - the file the website loads.

    Only OUTPUT_FIELDS are written. Unknown values are written as "" (empty
    text), so the website only has to check for one thing when it decides to
    show "Not listed" / "Not recorded".
    """
    # to_dict(orient="records") turns the table into a list of dicts, one per
    # row: [{"name": "...", "quantity": 3, ...}, ...] - the shape JSON needs.
    records = listings[OUTPUT_FIELDS].to_dict(orient="records")

    # indent=2 makes the file readable by a person (and its git diffs useful).
    # ensure_ascii=False keeps characters like "é" as they are instead of
    # turning them into escape codes like "\u00e9".
    with open(path, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2, ensure_ascii=False)


def markdown_table(headers, rows):
    """Build a Markdown table (as a list of lines) from headers and rows."""
    lines = ["| " + " | ".join(headers) + " |", "|" + "---|" * len(headers)]
    lines += ["| " + " | ".join(str(cell) for cell in row) + " |" for row in rows]
    return lines


def write_quality_report(named, listings, not_recorded, path):
    """
    Write data_quality_report.md: what went in, what came out, and what was
    unknown, cleaned, dropped or merged - so every number in the website can
    be explained. It is generated from the data on every run, so it can never
    drift out of date; it should not be edited by hand.

    Inputs: named        - row-level data after Section 4 (one row per Excel row)
            listings     - output of Section 5 (one row per listing)
            not_recorded - from Section 2: which files lacked which column
    """
    file_to_dept = {file: dept for file, dept in DEPARTMENTS.items()}
    out = []

    out += [
        "# Data quality report",
        "",
        f"Generated by `scripts/build_data.py` on {datetime.date.today().isoformat()}. "
        "Do not edit by hand - re-run the script instead.",
        "",
    ]

    # --- Rows in / listings out -------------------------------------------
    rows_per_dept = named.groupby("department").size()
    listings_per_dept = listings.groupby("department").size()
    table = []
    for file, dept in file_to_dept.items():
        rows_in = int(rows_per_dept.get(dept, 0))
        rows_out = int(listings_per_dept.get(dept, 0))
        table.append([dept, f"`{file}`", rows_in, rows_out, rows_in - rows_out])
    table.append(["**Total**", "", len(named), len(listings), len(named) - len(listings)])
    out += ["## Rows in, listings out", ""]
    out += markdown_table(["Department", "Source file", "Rows in", "Listings out", "Rows merged"], table)
    out += ["", "Every source row is in exactly one listing; the sum of all quantities "
            f"is {int(listings['quantity'].sum())}.", ""]

    # --- How the sheets were combined ---------------------------------------
    out += ["## How the sheets were combined", ""]
    for source, shared in COLUMN_MAP.items():
        note = " (internal only - not published)" if shared in INTERNAL_COLUMNS else ""
        out.append(f"- `{source}` -> `{shared}`{note}")
    out += ["", "Columns left out of the dataset:", ""]
    out += [f"- `{col}`: {reason}" for col, reason in DROPPED_COLUMNS.items()]
    out += ["", "Fields a department never recorded (left empty, not guessed):", ""]
    for col, files in not_recorded.items():
        if files and col not in INTERNAL_COLUMNS:
            depts = ", ".join(sorted(file_to_dept[f] for f in files))
            out.append(f"- `{col}`: {depts}")
    out.append("")

    # --- Unknown values per field -------------------------------------------
    # Two kinds of empty are counted separately, because they mean different
    # things: "the sheet has no such column" vs "the cell was blank/Required".
    out += [
        "## Unknown values per field",
        "",
        "Unknown = blank, whitespace-only, \"Required\" (any variant), \"NA\" or \"N/A\" in the source.",
        "",
    ]
    table = []
    for col in TEXT_COLUMNS:
        empty_rows = named[col] == ""
        never_recorded = empty_rows & named["source_file"].isin(not_recorded.get(col, set()))
        table.append([
            f"`{col}`",
            int(empty_rows.sum()),
            int(never_recorded.sum()),
            int((empty_rows & ~never_recorded).sum()),
            int((listings[col] == "").sum()),
        ])
    out += markdown_table(
        ["Field", "Empty (rows)", "...never recorded by that sheet", "...blank/placeholder in the sheet", "Empty (listings)"],
        table,
    )
    out.append("")

    # --- Merged duplicates ----------------------------------------------------
    merged = listings[listings["quantity"] > 1]
    out += [
        "## Merged duplicates",
        "",
        "Rows identical in every public field are shown as one listing with a quantity. "
        f"{len(merged)} listings have a quantity above 1, covering {int(merged['quantity'].sum())} rows.",
        "",
    ]

    # Evidence that merged rows are separate physical units (decision 7: serials
    # are kept internally only for this). Only readable serials are counted.
    with_serials = merged[merged["serials"].map(len) > 0]
    serial_rows = int(with_serials["serials"].map(len).sum())
    all_distinct = all(len(s) == len(set(s)) for s in with_serials["serials"])
    if serial_rows:
        out += [
            f"Evidence: {len(with_serials)} merged Materials Science listings contain "
            f"{serial_rows} rows with a readable serial number, and "
            + ("**all of them are different** within each listing, confirming they are separate physical units."
               if all_distinct else "**some serial numbers repeat** within a listing - review needed."),
            "",
        ]

    out += markdown_table(
        ["Quantity", "Name", "Source rows"],
        [[q, n, s] for q, n, s in merged.sort_values("quantity", ascending=False)[["quantity", "name", "source_rows"]].itertuples(index=False)],
    )
    out.append("")

    # --- Contact names --------------------------------------------------------
    has_contact = named["contact"] != ""
    out += [
        "## Contact names",
        "",
        f"- Raw spellings: {named.loc[has_contact, 'contact_raw'].nunique()} -> "
        f"display names: {named.loc[has_contact, 'contact'].nunique()}",
        f"- Hand-checked fixes applied (ALIASES): {len(ALIASES)}",
        "- ALL-CAPS \"LAST,FIRST\" names are flipped; other names keep their order. "
        "Names whose order can't be inferred are printed by the script for manual review.",
        "",
    ]

    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(out))


# =============================================================================
# SECTION 7 - Built-in checks
# =============================================================================
# Each check returns (passed, detail). They check the equipment.json file that
# was actually written to disk - not the data in memory - because that file
# is what the website uses. Every check runs even if an earlier one fails, so
# one run shows every problem at once.

def check_no_rows_lost(records, rows_loaded):
    """Sum of quantities == rows loaded == the row count from the audit."""
    total_quantity = sum(record["quantity"] for record in records)
    passed = total_quantity == rows_loaded == EXPECTED_SOURCE_ROWS
    detail = (f"sum of quantity = {total_quantity}, rows loaded = {rows_loaded}, "
              f"audit count = {EXPECTED_SOURCE_ROWS}")
    return passed, detail


def check_contacts_trace_to_source(records, listings):
    """
    Every displayed contact must come from a real raw name in the Excel files.

    The raw names are read AGAIN, straight from the workbooks, independently
    of Sections 1-5 - so a bug anywhere in the pipeline can't hide itself.
    For each listing with a contact, every raw spelling behind it must:
      (a) exist in the source files, and
      (b) turn into exactly the displayed name when standardized.
    A listing with no contact must have had no raw name at all.
    """
    # Fresh read of the contact columns ("Custodian" or "Owner") only.
    source_names = set()
    for file in DEPARTMENTS:
        workbook = pd.read_excel(RAW_DIR / file, sheet_name=None, dtype=str, keep_default_na=False)
        for df in workbook.values():
            for col in ("Custodian", "Owner"):
                if col in df.columns:
                    source_names.update(df[col].str.strip())

    problems = []
    # records (from the JSON file) and listings (from Section 5) are in the
    # same order, because the JSON was written from listings row by row.
    for record, raw_names in zip(records, listings["contact_raw"]):
        shown = record["contact"]
        for raw in raw_names:
            if raw not in source_names:
                problems.append(f"{shown!r}: raw name {raw!r} is not in the source files")
            elif standardize_name(raw) != shown:
                problems.append(f"{shown!r}: raw name {raw!r} does not standardize to it")

    checked = sum(1 for r in records if r["contact"] != "")
    detail = f"{checked} listings with a contact checked against {len(source_names)} raw names"
    if problems:
        detail += "; problems: " + "; ".join(problems[:5])
    return not problems, detail


def check_no_person_split(records):
    """
    No person may appear under two display names, e.g. "Baowei Fei" AND
    "Fei Baowei", or "Stuart Cogan" AND "Stuart CogaN".

    Why this check exists: check_contacts_trace_to_source() only confirms the
    code agrees with its OWN name rule - so if the rule is wrong (e.g. it
    assumes Title-Case names are always First,Last), that check still passes.
    This check doesn't use the rule at all: it looks only at the names in
    equipment.json and groups them by their words, ignoring order and case.
    A search for one spelling would miss the person's other listings, so every
    group must be resolved in ALIASES (by checking the correct order by hand).
    """
    variants = {}
    for record in records:
        name = record["contact"]
        if name:
            # sorted + lowercased words: "Fei Baowei" and "baowei fei" -> ("baowei", "fei")
            key = tuple(sorted(name.lower().split()))
            variants.setdefault(key, set()).add(name)

    split = [sorted(names) for names in variants.values() if len(names) > 1]
    detail = f"{len(variants)} people checked; split across 2+ names: {len(split)}"
    if split:
        detail += " -> " + "; ".join(" / ".join(names) for names in sorted(split))
        detail += "  (fix: add the wrong form to ALIASES after checking the UTD directory)"
    return not split, detail


def check_no_serials_published(records, listings):
    """
    No serial number may appear anywhere in equipment.json (decision 7:
    serials are internal evidence only). Checks both that no field is called
    serial(s) and that no text value equals a known serial number.
    """
    unexpected_fields = {key for record in records for key in record} - set(OUTPUT_FIELDS)
    known_serials = {serial for serials in listings["serials"] for serial in serials}

    # Exact match, not "contains": some serials are very short (e.g. "3"),
    # and "contains" would wrongly flag text like "rows 3, 4".
    leaked = {
        value
        for record in records
        for value in record.values()
        if isinstance(value, str) and value in known_serials
    }

    passed = not unexpected_fields and not leaked
    detail = f"{len(known_serials)} known serials; unexpected fields: {sorted(unexpected_fields) or 'none'}; leaked values: {sorted(leaked) or 'none'}"
    return passed, detail


def run_checks(json_path, listings, rows_loaded):
    """
    Run every check, print PASS/FAIL for each, and return True only if all passed.
    """
    # Read the written file back, so we test exactly what the website will load.
    with open(json_path, encoding="utf-8") as f:
        records = json.load(f)

    checks = [
        ("No rows lost (quantities add up to every source row)", check_no_rows_lost(records, rows_loaded)),
        ("Every contact traces back to a raw name in the source", check_contacts_trace_to_source(records, listings)),
        ("No person appears under two display names", check_no_person_split(records)),
        ("No serial numbers published in equipment.json", check_no_serials_published(records, listings)),
    ]

    for title, (passed, detail) in checks:
        print(f"  [{'PASS' if passed else 'FAIL'}] {title}")
        print(f"         {detail}")

    return all(passed for _, (passed, _) in checks)


# =============================================================================
# MAIN - run each section in order
# =============================================================================

def main():
    print("SECTION 1 - Load")
    sheets = load_sheets()
    total_rows = sum(len(df) for df in sheets)
    print(f"  Total rows loaded: {total_rows}")

    print("\nSECTION 2 - Map columns")
    equipment, not_recorded = map_columns(sheets)
    print(f"  Combined table: {len(equipment)} rows x {len(equipment.columns)} columns")
    print(f"  Columns: {list(equipment.columns)}")

    print("\nSECTION 3 - Clean unknown values")
    equipment = clean_values(equipment, not_recorded)
    unknown_per_field = {col: int((equipment[col] == "").sum()) for col in TEXT_COLUMNS}
    print(f"  Unknown (empty) values per field after cleaning: {unknown_per_field}")
    print(f"  Offsite by department: {equipment.groupby('department')['offsite'].value_counts().to_dict()}")

    print("\nSECTION 4 - Standardize contact names")
    equipment = standardize_contacts(equipment)
    print(f"  Distinct raw contact spellings: {equipment.loc[equipment['contact_raw'] != '', 'contact_raw'].nunique()}")
    print(f"  Distinct display names:         {equipment.loc[equipment['contact'] != '', 'contact'].nunique()}")
    print(f"  ALIASES applied: {len(ALIASES)}")
    print_names_to_review(equipment)

    print("\nSECTION 5 - Merge duplicate rows into listings")
    listings = merge_duplicates(equipment)
    print(f"  Rows in: {len(equipment)}  ->  listings out: {len(listings)}  "
          f"({len(equipment) - len(listings)} rows merged into another listing)")
    print(f"  Sum of quantities: {listings['quantity'].sum()} (must equal rows in)")
    multi = listings[listings["quantity"] > 1]
    print(f"  Listings with quantity > 1: {len(multi)}")
    for dept, group in multi.groupby("department"):
        print(f"      {dept:<32} {len(group):>3} listings, {group['quantity'].sum():>3} rows")
    print("  Largest merges:")
    for _, row in multi.nlargest(5, "quantity").iterrows():
        print(f"      x{row['quantity']:<3} {row['name']!r:<34} {row['source_rows'][:60]}...")

    print("\nSECTION 6 - Write outputs")
    # mkdir(exist_ok=True) creates data/clean/ if it's missing, and does
    # nothing if it already exists.
    CLEAN_DIR.mkdir(parents=True, exist_ok=True)
    json_path = CLEAN_DIR / "equipment.json"
    report_path = CLEAN_DIR / "data_quality_report.md"
    write_equipment_json(listings, json_path)
    write_quality_report(equipment, listings, not_recorded, report_path)
    print(f"  Wrote {json_path.relative_to(PROJECT_ROOT)}  ({len(listings)} listings)")
    print(f"  Wrote {report_path.relative_to(PROJECT_ROOT)}")

    print("\nSECTION 7 - Built-in checks")
    if run_checks(json_path, listings, total_rows):
        print("\nAll checks passed.")
    else:
        # Exit with an error code, so a failed build can't be mistaken for a
        # good one (the terminal, or any tool running this script, sees it).
        raise SystemExit("\nSome checks FAILED - do not use this equipment.json until they pass.")


# Run main() only when this file is executed directly
# (not when it is imported by another script).
if __name__ == "__main__":
    main()
