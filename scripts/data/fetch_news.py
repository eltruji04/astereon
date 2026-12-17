"""Download the latest astronomy news for the "Novedades" tab (step 33).

Three sources in Spanish, chosen by Santiago:

- NASA Ciencia (https://ciencia.nasa.gov), NASA's science news in Spanish.
  Text in the public domain (US government work).
- ESO, the European Southern Observatory, in Spanish
  (https://www.eso.org/public/spain/news/). Its telescopes are in Chile.
  Press release texts and images: CC BY 4.0.
- NSF NOIRLab, in Spanish (https://noirlab.edu/public/es/news/): Cerro
  Tololo, Gemini and the Rubin Observatory. Texts and images: CC BY 4.0.

Each source publishes an RSS feed (a list of its latest news, made for other
sites to show). From each item the app keeps the title, the date, the link,
a short summary and a small picture: the one the source chose to go with the
news (ESO and NOIRLab put it in the feed; for NASA it is the picture the
article's page offers for sharing, its "og:image"). The app shows them small,
with the source's name, and tapping one opens the full article on its site.

The GitHub Actions workflow runs this script before every build, and every
6 hours on its own (.github/workflows/deploy.yml). If a source does not
answer, its news from the last time are kept (from the file already in
public/data/news.json), and the build goes on.

Only the Python standard library is used. From the repository root:

    python3 scripts/data/fetch_news.py
"""

import html
import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "public" / "data" / "news.json"
USER_AGENT = "astereon-build (GitHub Actions; https://github.com/eltruji04/astereon)"

SOURCES = [
    {
        "id": "nasa",
        "name": "NASA Ciencia",
        "feed": "https://ciencia.nasa.gov/feed/",
        "site": "https://ciencia.nasa.gov",
        "license": "Dominio público",
    },
    {
        "id": "eso",
        "name": "ESO",
        "feed": "https://www.eso.org/public/spain/news/feed/",
        "site": "https://www.eso.org/public/spain/",
        "license": "CC BY 4.0",
    },
    {
        "id": "noirlab",
        "name": "NOIRLab",
        "feed": "https://noirlab.edu/public/es/news/feed/",
        "site": "https://noirlab.edu/public/es/",
        "license": "CC BY 4.0",
    },
]

PER_SOURCE = 8  # newest items kept from each source
SUMMARY_MAX = 280  # characters; the app shows about two lines
CONTENT_NS = "{http://purl.org/rss/1.0/modules/content/}encoded"


def get(url, timeout=30):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def clean_text(text):
    """Plain text from a feed's HTML: no tags, no entities, single spaces."""
    text = re.sub(r"<[^>]+>", " ", text or "")
    text = html.unescape(html.unescape(text))  # ESO escapes quotes twice
    text = re.sub(r"Read this story in English here\.?", "", text)
    text = re.sub(r"The post .* appeared first on .*$", "", text, flags=re.S)
    text = text.replace("[…]", "…")
    return re.sub(r"\s+", " ", text).strip()


def clean_title(text):
    # NOIRLab starts its titles with the kind of release, in English
    return re.sub(r"^(Photo|Science|Organi[sz]ation|Announcement|Image) Release:\s*", "", clean_text(text))


def shorten(text, limit=SUMMARY_MAX):
    """Cut at the last whole word before the limit, ending with "…"."""
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(" ", 1)[0].rstrip(" ,;:.…")
    return cut + "…"


SPANISH_WORDS = {"el", "la", "los", "las", "del", "de", "en", "una", "que", "por", "con", "se"}
ENGLISH_WORDS = {"the", "of", "and", "in", "to", "a", "with", "for", "by", "its", "is", "from"}


def looks_spanish(text):
    """Whether a text is more likely Spanish than English.

    NOIRLab's Spanish feed sometimes carries a news item it did not
    translate: those are left out, since the app is in Spanish.
    """
    words = re.findall(r"[a-záéíóúñü]+", text.lower())
    spanish = sum(word in SPANISH_WORDS for word in words)
    english = sum(word in ENGLISH_WORDS for word in words)
    return spanish >= english


def https(url):
    return "https://" + url[len("http://") :] if url.startswith("http://") else url


def exists(url):
    try:
        request = urllib.request.Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(request, timeout=15) as response:
            return response.status == 200
    except Exception:
        return False


def small_image(url):
    """A small version of a picture (about 300 px), so the phone downloads little.

    ESO and NOIRLab keep every picture in several sizes, in folders like
    "screen" (1280 px) and "thumb300y" (300 px high). NASA's picture server
    takes the size in the address (?w=...&h=...).
    """
    if not url:
        return None
    url = https(html.unescape(url))
    if "/images/screen/" in url:
        thumb = url.replace("/images/screen/", "/images/thumb300y/")
        return thumb if exists(thumb) else url
    if "assets.science.nasa.gov/dynamicimage/" in url:
        return url.split("?")[0] + "?w=320&h=320&fit=clip"
    return url


def page_image(url):
    """The picture an article's page offers for sharing it (og:image), or None."""
    try:
        page = get(url).decode("utf-8", errors="replace")
    except Exception:
        return None
    match = re.search(r'<meta[^>]+property="og:image"[^>]+content="([^"]+)"', page)
    return match.group(1) if match else None


def read_feed(source):
    root = ET.fromstring(get(source["feed"]))
    items = []
    for item in root.find("channel").findall("item"):
        if len(items) == PER_SOURCE:
            break
        title = clean_title(item.findtext("title"))
        summary = clean_text(item.findtext("description"))
        if not looks_spanish(f"{title} {summary}"):
            continue
        link = https(item.findtext("link", "").strip())
        enclosure = item.find("enclosure")
        image = enclosure.get("url") if enclosure is not None else None
        if image is None and source["id"] == "nasa":
            image = page_image(link)
        date = parsedate_to_datetime(item.findtext("pubDate"))
        items.append(
            {
                "source": source["id"],
                "title": title,
                "summary": shorten(summary),
                "url": link,
                "date": date.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "image": small_image(image),
            }
        )
    if not items:
        raise ValueError("the feed has no news")
    return items


def previous_items():
    """The news from the last time, by source (used when a source fails)."""
    try:
        old = json.loads(OUTPUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    by_source = {}
    for item in old.get("items", []):
        by_source.setdefault(item["source"], []).append(item)
    return by_source


def main():
    old = previous_items()
    items = []
    for source in SOURCES:
        try:
            found = read_feed(source)
            print(f"{source['name']}: {len(found)} news")
        except Exception as error:  # network down, HTTP error, broken feed
            found = old.get(source["id"], [])
            print(f"{source['name']} did not answer ({error}); keeping its {len(found)} news from last time")
        items += found
    if not items:
        print(f"No news at all; keeping {OUTPUT.relative_to(ROOT)} as it is")
        return 0
    items.sort(key=lambda item: item["date"], reverse=True)
    data = {
        "meta": {
            "description": "Latest astronomy news in Spanish for the app's news tab",
            "fetchedUtc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "generatedBy": "scripts/data/fetch_news.py",
            "sources": [{k: source[k] for k in ("id", "name", "feed", "site", "license")} for source in SOURCES],
        },
        "items": items,
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {len(items)} news")
    return 0


if __name__ == "__main__":
    sys.exit(main())
