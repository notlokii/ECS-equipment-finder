/*
  search_baseline.js - the BASELINE search: Fuse.js with its default settings.

  Kept only so tests/run_tests.html can show the "before" numbers next to the
  improved search (js/search.js) - decision 38. The website itself never
  loads this file.

  Public interface (same as js/search.js):
    const search = createSearch(listings);
    search("microscope")  ->  array of listings, best match first
*/

// Fuse.js 7.5.0, an unmodified copy kept in lib/ (decision 26).
import Fuse from "../lib/fuse.min.mjs";

// Which fields of a listing are searched. These are the things a visitor
// would type: what the item is, who made it, its model, and who to contact.
const SEARCH_FIELDS = ["name", "manufacturer", "model", "contact"];

/**
 * Build a search function for a list of listings.
 *
 * Fuse builds an index of the listings once, here, so each search afterwards
 * is fast. Everything else uses Fuse's defaults, including:
 *   threshold 0.6 - how fuzzy a match may be (0 = exact only, 1 = anything)
 *   location 0 / distance 100 - matches near the start of the text score better
 */
export function createSearch(listings) {
  const fuse = new Fuse(listings, { keys: SEARCH_FIELDS });

  return function search(query) {
    // fuse.search returns [{ item, refIndex, score }, ...] best first;
    // the page only needs the listings themselves.
    return fuse.search(query).map((result) => result.item);
  };
}
