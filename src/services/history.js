/**
 * Loads what happened in astronomy and spaceflight on each day
 * from public/data/history.json, made by scripts/data/build_history.py.
 * The file keeps each title, text and link in Spanish and English; the app
 * gets them in its language.
 */

/**
 * @param {object} texts from i18n (its language is used)
 * @returns {Promise<Array<{date: string, kind: string, title: string, text: string, url: string}>>}
 */
export async function loadHistory(texts) {
  const response = await fetch(`${import.meta.env.BASE_URL}data/history.json`);
  if (!response.ok) throw new Error(`Could not load history.json (HTTP ${response.status})`);
  const { items } = await response.json();
  return items.map((item) => ({
    ...item,
    title: texts.textOf(item.title),
    text: texts.textOf(item.text),
    url: texts.textOf(item.url),
  }));
}
