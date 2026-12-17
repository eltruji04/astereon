/**
 * Loads what happened in astronomy and spaceflight on each day (step 45)
 * from public/data/history.json, made by scripts/data/build_history.py.
 */

/** @returns {Promise<Array<{date: string, kind: string, title: string, text: string, url: string}>>} */
export async function loadHistory() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/history.json`);
  if (!response.ok) throw new Error(`Could not load history.json (HTTP ${response.status})`);
  const { items } = await response.json();
  return items;
}
