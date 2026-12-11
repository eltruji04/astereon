/**
 * Loads the object card content (photos, texts, links) from
 * public/data/cards.json. It is only text and image paths, so one small file
 * for every object is simpler than one file each. The photos themselves are
 * separate files in public/images/, downloaded only when a card shows them.
 */

let request = null;

/**
 * @returns {Promise<Record<string, object>>} card content by key (see cardKey)
 */
export function loadCards() {
  request ??= fetch(`${import.meta.env.BASE_URL}data/cards.json`).then((response) => {
    if (!response.ok) throw new Error(`Could not load cards.json (HTTP ${response.status})`);
    return response.json().then((data) => data.cards);
  });
  return request;
}

/**
 * The key of an object in cards.json: the star, deep-sky object or
 * satellite id ("canopus", "iss") or the Astronomy Engine body id in
 * lowercase ("saturn").
 *
 * @param {{kind: "star" | "body" | "deepsky" | "satellite", id: string}} selected
 */
export function cardKey(selected) {
  return selected.kind === "body" ? selected.id.toLowerCase() : selected.id;
}
