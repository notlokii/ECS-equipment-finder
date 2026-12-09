/*
  Saved list ("shortlist") - decision 58.

  A visitor often needs several machines for one project. Each card has a
  "Save" button; saved items collect in a panel opened from the "Saved (n)"
  button, so nothing is lost when the visitor searches for something else.

  The useful part: the panel groups items by WHO TO CONTACT, because the
  visitor's next step is emailing people, not machines. "5 machines" becomes
  "3 people to contact". "Copy list" puts that grouped list on the clipboard
  as plain text, ready to paste into an email (the data has no email
  addresses, so this is as far as the site can take them).

  How it connects:
    app.js calls initSavedList(listings) once the data has loaded, adds a
    Save button to every card (createCard), and calls toggleSaved(listing)
    when one is clicked. Everything else about the list lives in this file.

  Storage: the browser's localStorage, so the list survives a reload - but
  only on this device and browser. Each listing is saved by its
  `source_rows` ("Bioengineering: row 2"), which is unique for every listing.
*/

// localStorage keeps text under a name; this is ours.
const STORAGE_KEY = "ecs-equipment-finder:saved";

// The page elements of the panel (index.html, "SAVED LIST").
const openButton = document.getElementById("saved-open");
const openCount = document.getElementById("saved-count");
const dialog = document.getElementById("saved-dialog");
const closeButton = document.getElementById("saved-close");
const panelSummary = document.getElementById("saved-summary");
const groupsContainer = document.getElementById("saved-groups");
const emptyMessage = document.getElementById("saved-empty");
const copyButton = document.getElementById("saved-copy");
const clearButton = document.getElementById("saved-clear");
const statusMessage = document.getElementById("saved-status");

// id -> listing, for every listing in the data (filled by initSavedList).
const listingsById = new Map();
// The saved ids, in the order they were saved. A Set keeps each id once.
const savedIds = new Set();

/** The id a listing is saved under. */
const idOf = (listing) => listing.source_rows;

/** Who to contact about a listing: the person, or the department if none is named (decision 52). */
const contactOf = (listing) => listing.contact || `${listing.department} department`;

// ===================== STORAGE =====================

/** Read the saved ids from localStorage. Ids no longer in the data are skipped. */
function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    for (const id of stored) {
      if (listingsById.has(id)) savedIds.add(id);
    }
  } catch {
    // Storage can be blocked (some private-browsing modes) or hold broken
    // text. Then the list simply starts empty; the page still works.
  }
}

function store() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...savedIds]));
  } catch {
    // Same as above: the list still works for this visit, it just won't be remembered.
  }
}

// ===================== PUBLIC =====================

/** Set up the saved list. Called once by app.js after the data has loaded. */
export function initSavedList(listings) {
  for (const listing of listings) listingsById.set(idOf(listing), listing);
  load();

  openButton.addEventListener("click", () => {
    render();
    // showModal(): the browser's built-in dialog. It keeps keyboard focus
    // inside the panel, dims the page behind it, and closes on Esc.
    dialog.showModal();
  });
  closeButton.addEventListener("click", () => dialog.close());
  // A click on the dimmed area outside the panel lands on the <dialog>
  // itself (the panel's content is all inside .saved__inner), so close.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  copyButton.addEventListener("click", copyList);
  clearButton.addEventListener("click", () => {
    // confirm(): the browser's own yes/no box - a whole list is easy to lose by mistake.
    if (savedIds.size > 0 && confirm("Remove every item from your saved list?")) {
      savedIds.clear();
      changed();
    }
  });
  // "Remove" buttons are created by render(), so one listener on the
  // container handles all of them (event delegation, as for the filters).
  groupsContainer.addEventListener("click", (event) => {
    const button = event.target.closest(".saved__remove");
    if (!button) return;
    savedIds.delete(button.dataset.id);
    changed();
  });

  updateOpenButton();
}

/** Is this listing on the saved list? (app.js uses it to draw each card's button.) */
export const isSaved = (listing) => savedIds.has(idOf(listing));

/** Add the listing to the list, or take it off if it's already there. */
export function toggleSaved(listing) {
  const id = idOf(listing);
  if (savedIds.has(id)) savedIds.delete(id);
  else savedIds.add(id);
  changed();
}

/**
 * Draw a card's Save button in its current state. aria-pressed tells
 * screen readers whether it's on; the hidden text after the label says
 * WHICH item, since every card has a button that just says "Save".
 */
export function drawSaveButton(button, listing) {
  const saved = isSaved(listing);
  button.dataset.id = idOf(listing);
  button.setAttribute("aria-pressed", String(saved));
  button.querySelector(".card__save-label").textContent = saved ? "✓ Saved" : "Save";
  button.querySelector(".visually-hidden").textContent = ` ${listing.name}`;
}

// ===================== AFTER ANY CHANGE =====================

/** Remember the list, and update every place that shows it. */
function changed() {
  store();
  updateOpenButton();
  // Cards on the page (a save may come from the panel's "Remove").
  for (const button of document.querySelectorAll(".card__save")) {
    drawSaveButton(button, listingsById.get(button.dataset.id));
  }
  if (dialog.open) render();
}

/** The "Saved (n)" button: shown only once something is saved. (If the
    last item is removed inside the panel, the panel stays open and says the
    list is empty, rather than vanishing under the visitor's finger.) */
function updateOpenButton() {
  openCount.textContent = savedIds.size;
  openButton.hidden = savedIds.size === 0;
}

// ===================== THE PANEL =====================

/**
 * Saved items grouped by contact: [{ contact, items }], biggest group first
 * (the person to talk to about the most equipment), then A-Z. Items inside a
 * group are A-Z by name.
 */
function groupByContact() {
  const groups = new Map();
  for (const id of savedIds) {
    const listing = listingsById.get(id);
    const contact = contactOf(listing);
    if (!groups.has(contact)) groups.set(contact, []);
    groups.get(contact).push(listing);
  }
  const byName = (a, b) => a.localeCompare(b, "en", { sensitivity: "base" });
  return [...groups]
    .map(([contact, items]) => ({ contact, items: items.sort((a, b) => byName(a.name, b.name)) }))
    .sort((a, b) => b.items.length - a.items.length || byName(a.contact, b.contact));
}

/** "2 items" / "1 item" */
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Redraw the panel's contents from savedIds. Built with DOM nodes, never innerHTML. */
function render() {
  const groups = groupByContact();
  groupsContainer.replaceChildren();
  statusMessage.textContent = "";

  emptyMessage.hidden = groups.length > 0;
  copyButton.disabled = groups.length === 0;
  clearButton.disabled = groups.length === 0;
  panelSummary.textContent = groups.length
    ? `${plural(savedIds.size, "item")} · ${plural(groups.length, "contact")}`
    : "";

  for (const { contact, items } of groups) {
    const section = document.createElement("section");
    section.className = "saved__group";

    const heading = document.createElement("h3");
    heading.className = "saved__contact";
    heading.textContent = contact;
    const count = document.createElement("span");
    count.className = "saved__group-count";
    count.textContent = plural(items.length, "item");
    heading.append(" ", count);
    section.append(heading);
    // A department instead of a person: say so, like the cards do.
    if (!items[0].contact) {
      const hint = document.createElement("p");
      hint.className = "saved__hint";
      hint.textContent = "No named person in the records";
      section.append(hint);
    }

    const list = document.createElement("ul");
    list.className = "saved__items";
    for (const listing of items) {
      const item = document.createElement("li");
      item.className = "saved__item";

      const text = document.createElement("div");
      const name = document.createElement("p");
      name.className = "saved__name";
      name.textContent = listing.name;
      const details = document.createElement("p");
      details.className = "saved__details";
      details.textContent = detailsOf(listing);
      text.append(name, details);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "saved__remove";
      remove.dataset.id = idOf(listing);
      remove.textContent = "Remove";
      // Screen readers: "Remove 3D Bio Printer", not just "Remove".
      remove.setAttribute("aria-label", `Remove ${listing.name}`);

      item.append(text, remove);
      list.append(item);
    }
    section.append(list);
    groupsContainer.append(section);
  }
}

/** "Bioengineering · Location BSB13.650 · 2 units" - what a visitor needs to
    find it. "Location", not "Room": some are buildings or sites ("UTS"). */
function detailsOf(listing) {
  const parts = [listing.department, listing.location ? `Location ${listing.location}` : "Location not listed"];
  if (listing.quantity > 1) parts.push(`${listing.quantity} units`);
  return parts.join(" · ");
}

// ===================== COPY LIST =====================

/**
 * Copy the grouped list as plain text, e.g.
 *   Chen Cao
 *   - 3D Bio Printer (Bioengineering · Location BSB13.650)
 */
async function copyList() {
  const lines = ["Equipment list from the ECS Research Equipment Finder", location.origin + location.pathname, ""];
  for (const { contact, items } of groupByContact()) {
    lines.push(items[0].contact ? contact : `${contact} (no named person in the records)`);
    for (const listing of items) lines.push(`- ${listing.name} (${detailsOf(listing)})`);
    lines.push("");
  }
  try {
    // The clipboard needs a secure page (https or localhost), which the live site is.
    await navigator.clipboard.writeText(lines.join("\n").trim());
    statusMessage.textContent = "Copied. Paste it into an email or a document.";
  } catch {
    statusMessage.textContent = "Your browser blocked copying. Select the items above and copy them instead.";
  }
}
