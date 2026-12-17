/**
 * The latest astronomy news for the "Novedades" (News) tab, from
 * public/data/news.json (in Spanish: NASA Ciencia, ESO and NOIRLab) or
 * public/data/news-en.json (in English: NASA Science, ESO and NOIRLab).
 * scripts/data/fetch_news.py writes both from the sources' feeds; in the
 * published app GitHub Actions refreshes them every 6 hours. Loaded after
 * the stars.
 */

/** The news file of each language. */
const NEWS_FILES = { es: "news.json", en: "news-en.json" };

/** At most this many news are shown, newest first. */
export const MAX_NEWS = 20;

const isWebAddress = (url) => typeof url === "string" && url.startsWith("https://");

/**
 * The news ready to show: only complete ones with a safe (https) link, newest
 * first, at most MAX_NEWS. The source's name comes from the file's list of
 * sources. A picture that is not https is dropped (the news stays).
 *
 * @param {{meta: {sources: Array<{id: string, name: string}>}, items: Array}} data
 * @returns {Array<{source: string, title: string, summary: string, url: string, date: Date, image: string | null}>}
 */
export function newsItems(data) {
  const names = new Map((data?.meta?.sources ?? []).map(({ id, name }) => [id, name]));
  return (data?.items ?? [])
    .map((item) => ({
      source: names.get(item.source) ?? null,
      title: item.title,
      summary: item.summary ?? "",
      url: item.url,
      date: new Date(item.date),
      image: isWebAddress(item.image) ? item.image : null,
    }))
    .filter((item) => item.source && item.title && isWebAddress(item.url) && !Number.isNaN(item.date.getTime()))
    .sort((a, b) => b.date - a.date)
    .slice(0, MAX_NEWS);
}

/**
 * @param {string} lang the app's language ("es" or "en")
 * @returns {Promise<ReturnType<typeof newsItems>>}
 */
export async function loadNews(lang) {
  const file = NEWS_FILES[lang] ?? "news.json";
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`Could not load ${file} (HTTP ${response.status})`);
  return newsItems(await response.json());
}
