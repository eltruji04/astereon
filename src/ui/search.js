/**
 * The search (step 25): finding an object by name.
 *
 * Pure functions, tested without a screen. The panel (searchPanel.js)
 * shows what searchObjects() returns.
 *
 * What can be found: the Sun, the Moon, the planets, every star with a
 * proper name, by any of its names (Spanish or English, like "Sirio" or
 * "Sirius"), and the 88 constellations (step 24), by their Spanish or
 * Latin name ("Cruz del Sur" or "Crux").
 */

/** Most results shown at once: they fit on a phone screen above the keyboard. */
export const MAX_RESULTS = 8;

/**
 * Lowercase and without accents, so "jupiter" finds "Júpiter" and "ACRUX"
 * finds "Ácrux". NFD splits "ú" into "u" plus an accent mark, which is then
 * removed.
 */
export function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Everything that can be searched, built once when the stars arrive.
 *
 * @param {Array<{id: string, name: object | null, mag: number, constellation: string}>} stars
 * @param {Array<{id: string}>} bodies Sun, Moon and planets (only their ids are used)
 * @param {object} texts from i18n
 * @param {Array<{id: string, latin: string, rank: number}>} [constellations] from constellations.json
 * @returns {Array<{kind: "star" | "body" | "constellation", id: string, name: string, keys: string[], mag: number,
 *   star?: object, constellation?: object}>}
 */
export function buildSearchIndex(stars, bodies, texts, constellations = []) {
  const entries = bodies.map(({ id }, order) => ({
    kind: "body",
    id,
    name: texts.bodies[id],
    keys: [normalize(texts.bodies[id]), normalize(id)],
    // Bodies first when the search is empty or ties: the Sun, Moon and planets are what people look for most
    mag: -100 + order,
  }));
  for (const star of stars) {
    const name = texts.pick(star.name);
    if (!name) continue;
    const keys = [...new Set(Object.values(star.name).filter(Boolean).map(normalize))];
    entries.push({ kind: "star", id: star.id, name, keys, mag: star.mag, star });
  }
  for (const constellation of constellations) {
    const name = texts.constellationName(constellation.id);
    const keys = [...new Set([normalize(name), normalize(constellation.latin)])];
    // On a tie, a constellation goes after the stars brighter than magnitude
    // 1 and before the rest; the best known ones (rank 1) first
    entries.push({ kind: "constellation", id: constellation.id, name, keys, mag: constellation.rank, constellation });
  }
  return entries;
}

/**
 * How well a name matches what was typed: 0 is best, null is no match.
 * 0: the whole name; 1: the start of the name ("jup" -> "jupiter");
 * 2: the start of a word inside it ("kent" -> "rigil kentaurus");
 * 3: anywhere else.
 */
export function matchRank(key, query) {
  if (key === query) return 0;
  if (key.startsWith(query)) return 1;
  const at = key.indexOf(query);
  if (at < 0) return null;
  return /[\s-]/.test(key[at - 1]) ? 2 : 3;
}

/**
 * The objects whose name matches `query`, best first: by how well they
 * match, then the brightest. An empty search lists the Sun, Moon, planets
 * and brightest stars.
 *
 * @param {ReturnType<typeof buildSearchIndex>} index
 * @param {string} query what the user typed
 * @param {number} [limit]
 */
export function searchObjects(index, query, limit = MAX_RESULTS) {
  const q = normalize(query);
  const scored = [];
  for (const entry of index) {
    let rank = q === "" ? 0 : null;
    for (const key of entry.keys) {
      const r = matchRank(key, q);
      if (r !== null && (rank === null || r < rank)) rank = r;
    }
    if (rank !== null) scored.push({ entry, rank });
  }
  scored.sort((a, b) => a.rank - b.rank || a.entry.mag - b.entry.mag);
  return scored.slice(0, limit).map(({ entry }) => entry);
}
