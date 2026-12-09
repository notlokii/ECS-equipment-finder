/*
  app.js - what the page DOES: loads the equipment data, shows the cards and
  reacts to the visitor (search box, example chips, "browse by what you need"
  tiles, department filter, paging, shareable links, keyboard shortcuts).

  How it connects to the other files:
    index.html                 has the elements this file looks up by id, and the card <template>
    js/search.js               does the actual searching (imported below)
    js/capabilities.js         the needs shown as tiles (decision 59)
    data/clean/equipment.json  the listings, built by scripts/build_data.py
  It is an ES module (loaded with <script type="module"> in index.html), which
  is what allows the `import` line below.

  Sections of this file, top to bottom:
    settings -> page elements -> state -> loading the data -> drawing a card ->
    showing results (with paging) -> searching -> browse by need ->
    department filter -> address bar -> start-up -> event listeners

  How one update flows (every search, filter click, chip or tile click):
    runSearch()    search box (or the chosen need) -> searchResults (every department)
    applyFilter()  searchResults -> currentResults (selected departments only),
                   then refreshes the filter counts, the address bar and the cards
*/

// The search logic lives in its own file so the test page can use it too.
// CUT_NAME_LENGTH (30) is where the source records cut names off.
// createNameHighlighter finds the words to highlight in each card's name.
// describeNeeds says which needs a typed search describes (decision 59).
import { createSearch, createNameHighlighter, describeNeeds, CUT_NAME_LENGTH } from "./search.js";
// The needs shown as "Browse by what you need" tiles (decision 59).
import { CAPABILITIES } from "./capabilities.js";
// The saved list (decision 58) lives in its own file; cards only need these.
import { initSavedList, toggleSaved, drawSaveButton } from "./saved.js";

// ===================== SETTINGS =====================

// Where the data lives, relative to index.html. Built by scripts/build_data.py.
const DATA_URL = "data/clean/equipment.json";

// How many cards to draw at a time. 24 divides evenly into rows of 1, 2, 3 or
// 4 cards, so the last row on screen is always full. Drawing 1,406 cards at
// once would make the page slow to appear, especially on phones.
const PAGE_SIZE = 24;

// How many need tiles show before "Show all": two rows on a wide screen, so
// the equipment itself still starts near the top of the page. A phone shows
// one tile per row, so 8 would push the equipment about two screens down.
const NEEDS_SHOWN_AT_FIRST = 8;
const NEEDS_SHOWN_AT_FIRST_PHONE = 4;
// Same width as the phone layout in style.css.
const phoneScreen = matchMedia("(max-width: 600px)");

// ===================== PAGE ELEMENTS =====================
// Looked up once and reused. Each id matches an element in index.html.
const resultsList = document.getElementById("results");
const summary = document.getElementById("result-summary");
const loadMoreButton = document.getElementById("load-more");
const loadError = document.getElementById("load-error");
const cardTemplate = document.getElementById("card-template");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const emptyState = document.getElementById("empty-state");
const emptyQuery = document.getElementById("empty-query");
const emptyScope = document.getElementById("empty-scope");
const filtersContainer = document.getElementById("department-filters");
const mainArea = document.getElementById("main");
const exampleChips = document.querySelectorAll(".chip");
const needsSection = document.getElementById("needs");
const needsGrid = document.getElementById("needs-grid");
const needsMoreButton = document.getElementById("needs-more");
const needBanner = document.getElementById("need-banner");
const needTitle = document.getElementById("need-title");
const needBlurb = document.getElementById("need-blurb");
const needBackButton = document.getElementById("need-back");
const purposeNote = document.getElementById("purpose-note");

// ===================== STATE =====================
// What the page is currently showing. Search and filter change
// `currentResults`; paging only ever changes `shownCount`.
let allListings = [];     // every listing from equipment.json
let searchResults = [];   // what the search box matched, in EVERY department
let currentResults = [];  // searchResults narrowed to the selected departments: what's shown
let shownCount = 0;       // how many of currentResults have been drawn as cards
let browseOrder = [];     // every listing, A-Z: what's shown when the search box is empty
let currentQuery = "";    // what the visitor searched for ("" = browsing everything)
let search = null;        // the search function from search.js, created once the data loads
let highlightName = null; // name -> parts to highlight, for the current search (null = browsing)
// Browse by need (decision 59). currentNeed is the need whose tile was
// clicked (null = none); it only applies while the search box is empty.
let currentNeed = null;
let queryNeeds = [];      // needs the typed search describes, e.g. [Separate samples]
let needsExpanded = false; // "Show all" pressed on the tiles
let departments = [];     // department names found in the data, A-Z
// The departments the visitor switched on. EMPTY means "All departments".
// Every department ticked is allowed too and shows the same results; it is
// kept as clicked rather than reset to "All" (decision 56).
const selectedDepartments = new Set();

// ===================== LOADING THE DATA =====================

/**
 * Download equipment.json and return it as an array of listing objects.
 * fetch() only rejects on network failure, NOT on errors like "404 Not Found",
 * so response.ok is checked explicitly - otherwise a missing file would fail
 * later with a confusing error instead of a clear message.
 */
async function loadListings() {
  const response = await fetch(DATA_URL);
  if (!response.ok) {
    throw new Error(`Could not load ${DATA_URL} (HTTP ${response.status})`);
  }
  return response.json();
}

// ===================== DRAWING ONE CARD =====================

/**
 * Build one card from the <template> in index.html and fill it with a listing.
 *
 * Rule for the cards (decisions 28 and 32): never invent data we don't have -
 * but DO say when something is unknown, so a visitor isn't left wondering
 * whether a detail is missing or just hidden.
 *   - Manufacturer / Model / Location: the value, or "Not listed" in grey.
 *   - Off-site is the one exception: its row appears only when the answer is
 *     "Yes" (decision 51, after the stranger test). "No" and "never recorded"
 *     on almost every card read as jargon, not as useful information.
 *   - An empty contact shows the department as the contact, with a grey
 *     "No named person in the records" (decision 52). The department is data
 *     we DO have, so the visitor always has someone to ask.
 * textContent (never innerHTML) is used for every value, so the data is
 * always displayed as plain text and can never be read as HTML.
 */
function createCard(listing) {
  // cloneNode(true) copies the template's content including everything inside it.
  const card = cardTemplate.content.firstElementChild.cloneNode(true);

  card.querySelector(".card__department").textContent = listing.department;
  // Name, shown exactly as stored. Names of exactly 30 characters were
  // probably cut off by the department's system ("Upgrade Kit SEM
  // Workstation Wi"); the rest of the name was never recorded, so there is
  // nothing more to show. Instead, those names explain themselves when
  // tapped, clicked or hovered (decision 57, replacing the "…" of decision 53).
  const name = card.querySelector(".card__name");
  if (listing.name.length >= CUT_NAME_LENGTH) {
    addCutNameNote(name, listing.name);
  } else {
    fillName(name, listing.name);
  }

  // "Suggested for: Separate samples" (decision 59). Only when the card was
  // found by what the visitor DESCRIBED: it serves a need their search
  // describes, and no word of its name matched (no highlight). Without it, a
  // centrifuge appearing for "separate blood samples" would look like a
  // mistake. Not shown after a tile click: the whole page is that need.
  const suggested = card.querySelector(".card__suggested");
  const suggestedFor = suggestedNeedLabels(listing);
  if (suggestedFor.length > 0) {
    suggested.textContent = `Suggested for: ${suggestedFor.join(", ")}`;
  } else {
    suggested.remove();
  }

  // Quantity badge only when there is more than one unit (merged duplicates).
  const quantity = card.querySelector(".card__quantity");
  if (listing.quantity > 1) {
    quantity.textContent = `${listing.quantity} units`;
  } else {
    quantity.remove();
  }

  // Detail rows: the value, or a grey "Not listed" when it's unknown.
  for (const field of ["manufacturer", "model", "location"]) {
    const value = card.querySelector(`[data-field="${field}"]`);
    if (listing[field]) {
      value.textContent = listing[field];
    } else {
      showMissing(value, "Not listed");
    }
  }

  // Off-site row: shown only for equipment kept off campus (decision 51).
  // Only 2 of 1,406 listings are "Yes"; on every other card the row said
  // "No" or "Not recorded", and the stranger test showed visitors read that
  // as jargon. equipment.json still keeps all three states (decision 11) -
  // this only changes what the card displays.
  const offsite = card.querySelector('[data-field="offsite"]');
  if (listing.offsite === "Yes") {
    offsite.textContent = "Yes - kept off campus";
  } else {
    // closest() climbs to the whole <div class="card__row">, so the label
    // "Off-site" disappears along with its value.
    offsite.closest(".card__row").remove();
  }

  // Contact: the person's name, or - when the records name nobody - the
  // department itself (decision 52). In the stranger test, "Not listed" in
  // grey with a small "Ask the ... department" underneath was missed: the
  // visitor saw "Not listed" and had no idea who to ask. Putting the
  // department where the name normally goes answers "who do I contact?" in
  // the place people look, and the grey line underneath stays honest that
  // no person is named.
  const contactName = card.querySelector(".card__contact-name");
  const contactHint = card.querySelector(".card__contact-hint");
  if (listing.contact) {
    contactName.textContent = listing.contact;
    contactHint.remove();
  } else {
    contactName.textContent = `${listing.department} department`;
    contactHint.textContent = "No named person in the records";
  }

  // "Save" / "✓ Saved" button for the saved list (decision 58).
  drawSaveButton(card.querySelector(".card__save"), listing);

  return card;
}

/**
 * Write a listing's name into the card title, wrapping the words that match
 * the current search in <mark> (decision 55), e.g. for "3d printer":
 *   <mark>3-D</mark> <mark>Printer</mark>
 * Built from text nodes and elements, never innerHTML, so a name can only
 * ever be shown as text (see the note above createCard). Only the NAME is
 * highlighted; ranking is untouched.
 */
function fillName(element, name) {
  const ranges = highlightName ? highlightName(name) : [];
  let position = 0;
  for (const [start, end] of ranges) {
    // The plain text before this match, then the match itself in a <mark>.
    element.append(name.slice(position, start));
    const mark = document.createElement("mark");
    mark.textContent = name.slice(start, end);
    element.append(mark);
    position = end;
  }
  element.append(name.slice(position));  // whatever is left after the last match
}

/**
 * For a name cut off at 30 characters: put the name inside a button, plus a
 * short note under it that the button opens and closes (decision 57).
 *   - Tap or click the name: the note opens; tap again or anywhere else
 *     (or press Esc) to close it. Works on phones, which have no hover.
 *   - Mouse: resting on the name for a moment also shows it (CSS, :hover).
 *   - Screen readers: aria-describedby reads the note right after the
 *     name, and aria-expanded says whether it's open.
 */
let nameNoteCount = 0;  // gives each note a unique id for aria-describedby
function addCutNameNote(heading, nameText) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "card__name-button";
  button.setAttribute("aria-expanded", "false");
  fillName(button, nameText);
  heading.append(button);

  const note = document.createElement("p");
  note.className = "card__name-note";
  note.id = `name-note-${++nameNoteCount}`;
  note.textContent =
    "The department's records keep only the first 30 characters of a name, " +
    "so this one may be cut off. This is everything that was recorded.";
  button.setAttribute("aria-describedby", note.id);
  button.setAttribute("aria-controls", note.id);
  heading.after(note);  // inside .card__title, so the CSS can place it under the name
}

/** Close every open cut-off-name note (only one is ever open). */
function closeNameNotes() {
  for (const title of resultsList.querySelectorAll(".card__title.is-open")) {
    title.classList.remove("is-open");
    title.querySelector(".card__name-button").setAttribute("aria-expanded", "false");
  }
}

/**
 * Labels of the needs this listing was SUGGESTED for in the current typed
 * search: the needs the search describes that the listing serves, but only
 * if no word of its name matched (decision 59). [] otherwise.
 */
function suggestedNeedLabels(listing) {
  if (queryNeeds.length === 0 || !highlightName) return [];
  if (highlightName(listing.name).length > 0) return [];   // found by its name
  const ids = search.needsOf(listing);
  return queryNeeds.filter((need) => ids.includes(need.id)).map((need) => need.label);
}

/** Write an "unknown" message into an element and style it grey, so it can't
    be mistaken for a real value. */
function showMissing(element, message) {
  element.textContent = message;
  element.classList.add("is-missing");
}

// ===================== SHOWING RESULTS (WITH PAGING) =====================

/** Replace whatever is on screen with a new set of results, starting at page 1. */
function showResults(listings) {
  currentResults = listings;
  shownCount = 0;
  resultsList.replaceChildren();   // removes every existing card

  // Nothing matched: show the empty state instead of an empty grid.
  if (listings.length === 0) {
    emptyQuery.textContent = shownFor();
    emptyScope.textContent = scopeText();
    emptyState.hidden = false;
    loadMoreButton.hidden = true;
    summary.textContent = `No results for “${shownFor()}”${scopeText()}`;
    return;
  }

  emptyState.hidden = true;
  showNextPage();
}

/** Draw the next PAGE_SIZE cards and update the summary and "Show more" button. */
function showNextPage() {
  const nextBatch = currentResults.slice(shownCount, shownCount + PAGE_SIZE);

  // A DocumentFragment collects the new cards off-screen, so the browser
  // redraws the page once per batch instead of once per card.
  const fragment = document.createDocumentFragment();
  for (const listing of nextBatch) {
    fragment.append(createCard(listing));
  }
  resultsList.append(fragment);
  shownCount += nextBatch.length;

  updateSummary();
  // Hide the button once every result is on screen.
  loadMoreButton.hidden = shownCount >= currentResults.length;
}

/** The line above the cards, e.g. "Showing 24 of 62 results for “microscope”". */
function updateSummary() {
  // toLocaleString adds thousands separators: 1406 -> "1,406".
  const total = currentResults.length.toLocaleString("en-US");
  const shown = shownCount.toLocaleString("en-US");
  summary.textContent = currentQuery
    ? `Showing ${shown} of ${total} results for “${currentQuery}”${scopeText()}`
    : currentNeed
      ? `Showing ${shown} of ${total} listings for “${currentNeed.label}”${scopeText()}`
      : `Showing ${shown} of ${total} listings${scopeText()}`;
}

/** What the results are for, in messages: the typed search, or the chosen need's label. */
function shownFor() {
  return currentQuery || currentNeed?.label || "";
}

/** " in Bioengineering" (or "" when every department is shown), for messages. */
function scopeText() {
  if (selectedDepartments.size === 0) return "";
  // Listed in the same A-Z order as the buttons, whatever order they were clicked in.
  const chosen = departments.filter((d) => selectedDepartments.has(d));
  // Intl.ListFormat is the browser's built-in English list writer:
  // ["A","B"] -> "A and B"; ["A","B","C"] -> "A, B, and C" (not "A and B and C").
  return ` in ${new Intl.ListFormat("en", { type: "conjunction" }).format(chosen)}`;
}

// ===================== SEARCHING =====================

/** Run a search for whatever is in the search box, then apply the department filter. */
function runSearch() {
  // The visitor may type before equipment.json has finished loading; the
  // search runs as soon as start() finishes, so there's nothing to do yet.
  if (!search) return;

  // trim() removes spaces at either end, so "  microscope " searches "microscope".
  currentQuery = searchInput.value.trim();
  // Typing a search leaves the chosen need: the box always wins.
  if (currentQuery !== "") currentNeed = null;

  // Typed search: best match first. Chosen need: that need's equipment.
  // Empty box: browse every listing A-Z.
  if (currentQuery !== "") searchResults = search(currentQuery);
  else if (currentNeed) searchResults = search.listingsFor(currentNeed.id);
  else searchResults = browseOrder;

  // Built once per search, not once per card. Browsing highlights nothing.
  highlightName = currentQuery === "" ? null : createNameHighlighter(currentQuery);
  // The needs the typed search describes, for the note and the card tags.
  queryNeeds = currentQuery === "" ? [] : describeNeeds(currentQuery);
  updatePurposeNote();
  applyFilter();
}

// ===================== BROWSE BY WHAT YOU NEED (decision 59) =====================
// For visitors who don't know what the equipment is called. The needs, their
// labels and what counts as each one are in js/capabilities.js; search.js
// works out which listings serve which need.

/**
 * Create one tile per need (called once, after the data loads). A tile is a
 * button: label, the number of listings, and one line on what that equipment
 * is for. Counts are filled in by updateNeedTiles().
 */
function createNeedTiles() {
  for (const capability of CAPABILITIES) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "needs__tile";
    button.dataset.need = capability.id;

    const top = document.createElement("span");
    top.className = "needs__top";
    const label = document.createElement("span");
    label.className = "needs__label";
    label.textContent = capability.label;
    const count = document.createElement("span");
    count.className = "needs__count";
    top.append(label, count);

    const blurb = document.createElement("span");
    blurb.className = "needs__blurb";
    blurb.textContent = capability.blurb;

    button.append(top, blurb);
    item.append(button);
    needsGrid.append(item);
  }
}

/**
 * Show the tiles (empty box, no need chosen), the chosen need's banner, or
 * neither (a typed search). Refresh each tile's count for the selected
 * departments, so the number on a tile is the number of cards its click shows.
 */
function updateNeedTiles() {
  const browsing = currentQuery === "" && !currentNeed;
  needsSection.hidden = !browsing;
  needBanner.hidden = !(currentQuery === "" && currentNeed);
  if (currentNeed) {
    needTitle.textContent = currentNeed.label;
    needBlurb.textContent = currentNeed.blurb;
  }
  if (!browsing) return;

  const tiles = needsGrid.querySelectorAll(".needs__tile");
  const shownAtFirst = phoneScreen.matches ? NEEDS_SHOWN_AT_FIRST_PHONE : NEEDS_SHOWN_AT_FIRST;
  tiles.forEach((tile, i) => {
    const listings = search.listingsFor(tile.dataset.need).filter((listing) =>
      selectedDepartments.size === 0 || selectedDepartments.has(listing.department)
    );
    const count = listings.length;
    tile.querySelector(".needs__count").textContent =
      `${count.toLocaleString("en-US")} ${count === 1 ? "listing" : "listings"}`;
    // Same look as an empty department button: still clickable, just grey.
    tile.classList.toggle("is-empty", count === 0);
    // Only the first few tiles until "Show all" is pressed.
    tile.parentElement.hidden = !needsExpanded && i >= shownAtFirst;
  });
  needsMoreButton.textContent = needsExpanded ? "Show fewer" : `Show all ${tiles.length} needs`;
  needsMoreButton.setAttribute("aria-expanded", String(needsExpanded));
}

/** Show only one need's equipment (a tile or a purpose-note button was clicked). */
function chooseNeed(needId) {
  currentNeed = CAPABILITIES.find((capability) => capability.id === needId) ?? null;
  searchInput.value = "";   // the need replaces any typed search
  runSearch();
  // The clicked tile has just disappeared; move keyboard and screen-reader
  // focus to the heading that replaced it, so they aren't lost at the top.
  needTitle.focus();
}

/** "← All needs": back to the tiles, with focus on the tile that was chosen. */
function leaveNeed() {
  const previous = currentNeed;
  currentNeed = null;
  runSearch();
  needsGrid.querySelector(`[data-need="${previous?.id}"]`)?.focus();
}

/**
 * Under the summary after a typed search: which needs the search was read as,
 * e.g. "Includes equipment for: [Separate samples]". Each need is a button
 * that shows only that need's equipment. Built with DOM methods, never
 * innerHTML, like the cards.
 */
function updatePurposeNote() {
  purposeNote.replaceChildren();
  purposeNote.hidden = queryNeeds.length === 0;
  if (queryNeeds.length === 0) return;

  purposeNote.append("Includes equipment for what you described: ");
  queryNeeds.forEach((need, i) => {
    if (i > 0) purposeNote.append(" ");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "purpose-note__need";
    button.dataset.need = need.id;
    button.textContent = need.label;
    // Says what the click does; the visible label alone sounds like a heading.
    button.setAttribute("aria-label", `Show only equipment for ${need.label}`);
    purposeNote.append(button);
  });
}

// ===================== DEPARTMENT FILTER =====================

/**
 * Narrow searchResults to the selected departments and update everything that
 * depends on them. Kept separate from runSearch() so a filter click doesn't
 * re-run the search: the matches are the same, only which ones are shown changes.
 */
function applyFilter() {
  const filtered = selectedDepartments.size === 0
    ? searchResults
    : searchResults.filter((listing) => selectedDepartments.has(listing.department));

  updateFilterButtons();
  updateNeedTiles();
  updateAddressBar();
  showResults(filtered);
  scrollBackToResults();
}

/**
 * The search bar stays pinned to the top (decision 46), so a visitor can type
 * a new search while far down the page. The new results start at the top of
 * the list - out of sight - so jump back to them. Only when the results area
 * has scrolled above the screen: otherwise the page would jump on every keystroke.
 * (html's scroll-padding-top in style.css stops the pinned bar covering them.)
 */
function scrollBackToResults() {
  if (mainArea.getBoundingClientRect().top < 0) {
    mainArea.scrollIntoView({ block: "start" });
  }
}

/**
 * Create one button per department (plus "All departments"), from the data
 * itself, so a 4th department in a future spreadsheet appears automatically.
 * Called once, after the data loads. Counts are filled in by updateFilterButtons().
 */
function createFilterButtons() {
  // "" stands for "All departments" in data-department.
  for (const department of ["", ...departments]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter";
    button.dataset.department = department;

    const label = document.createElement("span");
    label.textContent = department || "All departments";
    const count = document.createElement("span");
    count.className = "filter__count";

    button.append(label, count);
    filtersContainer.append(button);
  }
}

/**
 * Refresh each button's count and pressed state.
 * Counts are matches for the CURRENT search (decision 41), so a visitor sees
 * where the results are before clicking. aria-pressed tells screen readers
 * which buttons are switched on, and the CSS uses it for the "on" look.
 */
function updateFilterButtons() {
  // Count the current search's matches per department in one pass.
  const counts = new Map(departments.map((department) => [department, 0]));
  for (const listing of searchResults) {
    counts.set(listing.department, counts.get(listing.department) + 1);
  }

  for (const button of filtersContainer.querySelectorAll(".filter")) {
    const department = button.dataset.department;
    const isAll = department === "";
    const count = isAll ? searchResults.length : counts.get(department);
    const pressed = isAll ? selectedDepartments.size === 0 : selectedDepartments.has(department);

    button.querySelector(".filter__count").textContent = count.toLocaleString("en-US");
    button.setAttribute("aria-pressed", String(pressed));
    // No matches: greyed out with a dashed border (style.css), but still
    // clickable, so a department that is switched on can be switched off.
    button.classList.toggle("is-empty", count === 0);
  }
}

/** A filter button was clicked: switch that department on/off (or reset to All). */
function handleFilterClick(event) {
  // The click may land on the label or count inside the button; closest()
  // walks up to the button itself.
  const button = event.target.closest(".filter");
  if (!button) return;

  const department = button.dataset.department;
  if (department === "") {
    selectedDepartments.clear();
  } else if (selectedDepartments.has(department)) {
    selectedDepartments.delete(department);
  } else {
    selectedDepartments.add(department);
  }
  // Selecting every department is allowed and stays as clicked (decision 56).
  // It shows the same results as "All departments", but it used to reset to
  // "All" automatically, so the button the visitor had just clicked never
  // lit up and the row seemed to jump. "All departments" is only switched on
  // by clicking it (or by switching every department off again).
  applyFilter();
}

// ===================== ADDRESS BAR (?q=…&dept=…) =====================

/**
 * Write the current search and departments into the address bar, e.g.
 * ?q=microscope&dept=Bioengineering, so the page can be bookmarked or shared
 * (decision 42). URLSearchParams handles the encoding ("&" in a department
 * name becomes %26). replaceState changes the address WITHOUT adding a
 * history entry - otherwise each keystroke would be one more "Back" click.
 */
function updateAddressBar() {
  const params = new URLSearchParams();
  if (currentQuery) params.set("q", currentQuery);
  else if (currentNeed) params.set("need", currentNeed.id);
  for (const department of selectedDepartments) params.append("dept", department);

  const queryString = params.toString();
  history.replaceState(null, "", queryString ? `?${queryString}` : location.pathname);
}

/** On page load: restore the search and departments from a shared link. */
function readAddressBar() {
  const params = new URLSearchParams(location.search);
  // Only overwrite the box if the link has a search - the visitor may already
  // have started typing while the data loaded.
  if (params.has("q")) searchInput.value = params.get("q");
  // ?need=separate: a shared link to one need's equipment. An unknown id is
  // ignored, like an unknown department.
  currentNeed = CAPABILITIES.find((capability) => capability.id === params.get("need")) ?? null;

  // getAll: "dept" can appear more than once. Names that aren't a real
  // department (a typo in a hand-edited link) are ignored, not an error.
  for (const department of params.getAll("dept")) {
    if (departments.includes(department)) selectedDepartments.add(department);
  }
}

// ===================== START-UP =====================

/**
 * Runs once when the page opens: load the data, build the filter buttons and
 * the search index, restore any search from a shared link, then show results
 * (every listing A-Z, or the shared link's search).
 */
async function start() {
  try {
    allListings = await loadListings();
  } catch (error) {
    // Never fail silently: show the explanation from index.html and log the detail.
    console.error(error);
    summary.textContent = "";
    loadError.hidden = false;
    return;
  }

  // Browse-all order: alphabetical by name, so the list looks organised
  // rather than in the order rows happened to sit in the spreadsheets.
  // localeCompare with sensitivity "base" ignores upper/lower case.
  browseOrder = [...allListings].sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" })
  );

  // The departments actually present in the data, A-Z. A Set keeps each name once.
  departments = [...new Set(allListings.map((listing) => listing.department))].sort();
  createFilterButtons();
  createNeedTiles();

  // Build the search index once; every search after this is fast.
  search = createSearch(allListings);

  // Restore the visitor's saved list (kept in this browser) before the cards are drawn.
  initSavedList(allListings);

  // A shared link (?q=…&dept=…) fills in the box and the filter first.
  readAddressBar();

  // runSearch() shows everything when the box is empty, or - if the visitor
  // already typed something while the data was loading - their results.
  runSearch();
}

loadMoreButton.addEventListener("click", showNextPage);

// One listener on the container handles every filter button ("event
// delegation"), including buttons created after this line runs.
filtersContainer.addEventListener("click", handleFilterClick);

// "Save" buttons on the cards (decision 58). One listener on the results list
// handles every card, including ones added later by "Show more". The button's
// data-id says which listing it belongs to.
resultsList.addEventListener("click", (event) => {
  const button = event.target.closest(".card__save");
  if (!button) return;
  toggleSaved(allListings.find((listing) => listing.source_rows === button.dataset.id));
});

// Need tiles and the buttons in the purpose note (decision 59). One listener
// each, like the filters: data-need says which need was clicked.
needsGrid.addEventListener("click", (event) => {
  const tile = event.target.closest(".needs__tile");
  if (tile) chooseNeed(tile.dataset.need);
});
purposeNote.addEventListener("click", (event) => {
  const button = event.target.closest(".purpose-note__need");
  if (button) chooseNeed(button.dataset.need);
});
needsMoreButton.addEventListener("click", () => {
  needsExpanded = !needsExpanded;
  updateNeedTiles();
});
needBackButton.addEventListener("click", leaveNeed);

// Example chips: fill the box with the chip's search and run it.
for (const chip of exampleChips) {
  chip.addEventListener("click", () => {
    searchInput.value = chip.dataset.query;
    runSearch();
  });
}

// Search as the visitor types: with 1,406 listings each search takes a few
// milliseconds, so results can update on every keystroke.
searchInput.addEventListener("input", runSearch);

// Cut-off-name notes (decision 57). One listener for the whole page: a click
// on a cut-off name opens its note (or closes it if it was open); a click
// anywhere else closes any open note, so notes never pile up.
document.addEventListener("click", (event) => {
  const button = event.target.closest(".card__name-button");
  const wasOpen = button?.getAttribute("aria-expanded") === "true";
  closeNameNotes();
  if (button && !wasOpen) {
    button.setAttribute("aria-expanded", "true");
    button.closest(".card__title").classList.add("is-open");
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeNameNotes();
});

// ----- Keyboard shortcuts (decision 46) -----

// "/" from anywhere on the page puts the cursor in the search box - but not
// while the visitor is typing somewhere else, where "/" is just a character.
document.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
  const typingTarget = event.target.closest("input, textarea, select, [contenteditable]");
  if (typingTarget) return;

  event.preventDefault();   // otherwise the "/" would be typed into the box
  // preventScroll: the box is already on screen (pinned). Without it the
  // browser "scrolls it into view" anyway and the visitor loses their place.
  searchInput.focus({ preventScroll: true });
  searchInput.select();     // select the old search, so typing replaces it
});

// Esc inside the search box clears it (and any chosen need) and shows every
// listing again. Browsers differ here (some clear a search box on Esc, some
// don't), so this makes it the same everywhere.
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && (searchInput.value !== "" || currentNeed)) {
    event.preventDefault();
    searchInput.value = "";
    currentNeed = null;
    runSearch();
  }
});

// Pressing Enter (or the Search button) submits the form. preventDefault()
// stops the browser's normal behaviour of reloading the page.
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  runSearch();
});

start();
