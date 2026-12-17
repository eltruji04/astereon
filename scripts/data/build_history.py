"""Write public/data/history.json: what happened in astronomy and spaceflight
on each day of the year (step 45, "the sky of a special date").

Santiago chose a mix (option c): the facts come from Wikidata (CC0), chosen
and written in Spanish by Claude, who checked every date against what he
knows (some Wikidata dates are wrong: Pioneer 10's launch says 1973 instead
of 1972, so it was left out). The list is scripts/data/history_es.json:

- Entries with "qid" and "prop": the date is read from Wikidata, from the
  item's launch date (P619), landing date (P620) or discovery date (P575),
  and must be one of its best-ranked values, to the day, in the Gregorian
  calendar, and equal to the entry's "date". If not, nothing is written.
- Entries with "source": the date was checked by hand in that page (NASA,
  ESO, LIGO or Wikipedia); the page is the "Leer más" link.

The "Leer más" link of Wikidata entries is the item's Spanish Wikipedia
article (or the English one, or Wikidata itself). The values read from
Wikidata are kept in tests/fixtures/wikidata-history.json, so the tests can
check the published file against them without going online.

Only the Python standard library is used. From the repository root:

    python3 scripts/data/build_history.py
"""

import json
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "scripts" / "data" / "history_es.json"
OUTPUT = ROOT / "public" / "data" / "history.json"
FIXTURE = ROOT / "tests" / "fixtures" / "wikidata-history.json"
API = "https://www.wikidata.org/w/api.php"
USER_AGENT = "astereon-build-history/1.0 (https://github.com/eltruji04/astereon)"
GREGORIAN = "http://www.wikidata.org/entity/Q1985727"
DAY_PRECISION = 11
KINDS = {"launch", "landing", "discovery", "event"}


def fetch_entities(ids):
    """Claims and Wikipedia links of some items, 50 at a time (the API's limit)."""
    entities = {}
    for start in range(0, len(ids), 50):
        query = urllib.parse.urlencode(
            {
                "action": "wbgetentities",
                "ids": "|".join(ids[start : start + 50]),
                "props": "claims|sitelinks",
                "sitefilter": "eswiki|enwiki",
                "format": "json",
            }
        )
        request = urllib.request.Request(f"{API}?{query}", headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(request, timeout=60) as response:
            entities.update(json.load(response)["entities"])
    return entities


def best_dates(entity, prop):
    """The item's best-ranked values of a date property: preferred ones if any, else the normal ones."""
    claims = [c for c in entity.get("claims", {}).get(prop, []) if c["mainsnak"]["snaktype"] == "value"]
    preferred = [c for c in claims if c["rank"] == "preferred"]
    chosen = preferred or [c for c in claims if c["rank"] == "normal"]
    dates = []
    for claim in chosen:
        value = claim["mainsnak"]["datavalue"]["value"]
        dates.append(
            {
                "date": value["time"].lstrip("+")[:10],
                "precision": value["precision"],
                "gregorian": value["calendarmodel"] == GREGORIAN,
            }
        )
    return dates


def article_url(entity, qid):
    links = entity.get("sitelinks", {})
    for site, host in (("eswiki", "es"), ("enwiki", "en")):
        if site in links:
            title = links[site]["title"].replace(" ", "_")
            return f"https://{host}.wikipedia.org/wiki/{urllib.parse.quote(title)}"
    return f"https://www.wikidata.org/wiki/{qid}"


def main():
    items = json.loads(SOURCE.read_text(encoding="utf-8"))["items"]
    ids = sorted({item["qid"] for item in items if "qid" in item})
    entities = fetch_entities(ids)

    errors = []
    fixture = {}
    output = []
    for item in items:
        if item["kind"] not in KINDS:
            errors.append(f"{item['title']}: unknown kind {item['kind']}")
        entry = {"date": item["date"], "kind": item["kind"], "title": item["title"], "text": item["text"]}
        if "qid" in item:
            qid, prop = item["qid"], item["prop"]
            entity = entities.get(qid, {})
            dates = best_dates(entity, prop)
            fixture.setdefault(qid, {})[prop] = dates
            match = [d for d in dates if d["date"] == item["date"]]
            if not match:
                errors.append(f"{item['title']} ({qid} {prop}): Wikidata says {[d['date'] for d in dates]}, not {item['date']}")
            elif match[0]["precision"] < DAY_PRECISION or not match[0]["gregorian"]:
                errors.append(f"{item['title']} ({qid} {prop}): not a Gregorian date to the day")
            entry["qid"] = qid
            entry["url"] = article_url(entity, qid)
        else:
            entry["url"] = item["source"]
        output.append(entry)

    if errors:
        print("Nothing written:", *errors, sep="\n  ")
        sys.exit(1)

    # By day of the year, then by year
    output.sort(key=lambda e: (e["date"][5:], e["date"]))
    data = {
        "meta": {
            "about": "What happened in astronomy and spaceflight on each day (step 45). Dates checked against Wikidata or the linked page; texts written for Astereon.",
            "sources": {
                "Wikidata": "https://www.wikidata.org (CC0 1.0): dates of launch (P619), landing (P620) and discovery (P575)",
                "links": "Spanish Wikipedia articles (CC BY-SA 4.0) and the pages of NASA, ESO and LIGO",
            },
            "count": len(output),
        },
        "items": output,
    }
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    FIXTURE.write_text(json.dumps(fixture, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    days = len({e["date"][5:] for e in output})
    print(f"{OUTPUT.relative_to(ROOT)}: {len(output)} facts on {days} days of the year")


if __name__ == "__main__":
    main()
