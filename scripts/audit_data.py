"""
audit_data.py - Read-only audit of the raw ECS equipment workbooks.

WHAT IT DOES
    For every sheet in every .xlsx file in data/raw/, prints:
      1. the file name and sheet name
      2. the row count and the column names
      3. missing values per column (truly empty cells AND whitespace-only cells)
      4. "Required" placeholder cells per column (any capitalization)
      5. the number of fully duplicated rows

READ-ONLY
    This script never modifies, saves, renames, or moves anything in data/raw/.
    It only reads the workbooks and prints a report to the terminal.

HOW IT CONNECTS
    Its output informed the cleaning rules in build_data.py, and its total row
    count (546 + 432 + 575 = 1,553) is build_data.py's EXPECTED_SOURCE_ROWS:
    an independent count the cleaned data is checked against.

HOW TO RUN (works from any folder)
    python3 scripts/audit_data.py

REQUIRES
    pandas
    openpyxl (pandas uses it behind the scenes to read .xlsx files)
"""

# =============================================================================
# SECTION 1 - Setup: imports and file paths
# =============================================================================

import pandas as pd
import pathlib

# Path to data/raw/, built from this script's own location
# (scripts/ -> project root -> data/raw/) so it works from any folder.
RAW_DIR = pathlib.Path(__file__).parent.parent / "data" / "raw"

# =============================================================================
# SECTIONS 3-5 - Helper functions (one per check)
# Each takes ONE sheet's DataFrame, does not modify it, and returns a result.
# Keeping each check in its own function makes it easy to test and explain.
# =============================================================================

def count_missing(df):
    """
    SECTION 3 - Count missing values in each column of one sheet.

    A cell counts as missing if EITHER:
      - pandas read it as NaN: truly empty cells, but ALSO cells containing
        text such as "NA" or "N/A", because main() reads the sheets with
        pandas' default settings (10 such cells: 5 Model, 5 Serial), OR
      - it contains only whitespace, e.g. " " (our sheets use this as a
        fake blank, so a plain NaN count would under-report).

    Input:   df - the DataFrame for one sheet (not modified)
    Returns: a pandas Series mapping column name -> number of missing cells
    """
    df_missing = df.isna() | df.map(lambda x: isinstance(x, str) and x.strip() == "")
    return df_missing.sum()


def count_required(df):
    """
    SECTION 4 - Count "Required" placeholder cells in each column of one sheet.

    "Required" means the value is unknown. Matches it in any capitalization
    ("Required", "REQUIRED", "required"), ignoring surrounding spaces.
    Only exact matches are counted: corrupted variants such as "REQUIRED142"
    or "RequiredFrom User" are NOT counted here. (build_data.py catches them
    with its PLACEHOLDER_PATTERN.)

    Input:   df - the DataFrame for one sheet (not modified)
    Returns: a pandas Series mapping column name -> number of "Required" cells
    """
    df_required = df.map(lambda x: isinstance(x, str) and x.strip().lower() == "required")
    return df_required.sum()


def count_duplicates(df):
    """
    SECTION 5 - Count fully duplicated rows in one sheet.

    "Fully duplicated" = every column matches another row exactly.
    These likely represent multiple physical units, not errors, so we only
    COUNT them here - nothing is removed.

    Two counts are returned, because "duplicated rows" can mean either:
      - rows with an identical twin: every row in a duplicate group,
        including the first one (e.g. 3 identical rows -> 3)
      - extra copies: every row in a group except the first, i.e. the rows
        that would disappear if duplicates were collapsed (3 identical -> 2)

    Input:   df - the DataFrame for one sheet (not modified)
    Returns: (with_twin, extra_copies) - two integers
    """
    with_twin = df.duplicated(keep=False).sum()       # every row in a duplicate group
    extra_copies = df.duplicated(keep="first").sum()  # all but the first row of each group
    return with_twin, extra_copies


# =============================================================================
# MAIN - find the files, then audit every sheet in every file
# =============================================================================

def main():
    # -------------------------------------------------------------------------
    # SECTION 1 (continued) - Find the workbooks
    # -------------------------------------------------------------------------

    # Skip Excel lock files ("~$..."), which appear while a workbook is open in Excel.
    files = sorted(RAW_DIR.glob("*.xlsx"))
    files = [f for f in files if not f.name.startswith("~$")]

    if not files:
        print("No .xlsx files found in data/raw/. Please check the folder.")
        return
    print(f"Found {len(files)} .xlsx files in data/raw/.")

    # -------------------------------------------------------------------------
    # SECTION 2 - Load and describe each sheet
    # -------------------------------------------------------------------------

    for file in files:
        # Read every sheet rather than assuming a sheet name, so the script
        # still works if a workbook ever has more than one sheet.
        xls = pd.ExcelFile(file)

        for sheet_name in xls.sheet_names:
            # Default settings: empty cells AND text like "NA" become NaN
            # (see count_missing). build_data.py reads every cell as literal
            # text instead, so it can decide what "NA" means itself.
            df = xls.parse(sheet_name)

            print(f"\n{file.name} - {sheet_name}")
            print(f"Row count: {len(df)}")
            print(f"Column names: {list(df.columns)}")
            print("=" * 70)

            # -----------------------------------------------------------------
            # SECTIONS 3-5 - Run the checks on this sheet and print results
            # -----------------------------------------------------------------

            missing_counts = count_missing(df)
            print(f"Missing values by column:\n{missing_counts}")

            required_counts = count_required(df)
            print(f"Required values by column:\n{required_counts}")

            with_twin, extra_copies = count_duplicates(df)
            print(f"Rows that have an identical twin: {with_twin}")
            print(f"Extra copies (rows we'd collapse): {extra_copies}")


# Run main() only when this file is executed directly
# (not when it is imported by another script).
if __name__ == "__main__":
    main()
