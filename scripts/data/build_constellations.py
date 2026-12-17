"""Build public/data/constellations.json from d3-celestial (step 24).

Downloads two pinned source files and writes, for each of the 88
constellations, its stick-figure lines, where to write its name and the
point the view flies to when it is searched.

Sources (both by Olaf Frohn, d3-celestial, BSD-3-Clause):
- constellations.lines.json: the lines, as J2000 sky coordinates.
- constellations.json: where to write each name (chosen by hand by the
  author), the center of each constellation and its Latin name (for the
  search). Its names in other languages are not used: the Spanish names
  come from src/i18n.

Usage (from the repository root):
    python3 scripts/data/build_constellations.py

Only the Python standard library is used.
"""

import hashlib
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE_DIR = ROOT / "scripts" / ".cache"
OUTPUT = ROOT / "public" / "data" / "constellations.json"

# Same d3-celestial commit as the star names in build_stars.py.
COMMIT = "e4e84411d74bddf2e49af0655851d617f817593c"
BASE_URL = f"https://raw.githubusercontent.com/ofrohn/d3-celestial/{COMMIT}/data/"
CREDIT = "Olaf Frohn, d3-celestial"
SOURCE_URL = "https://github.com/ofrohn/d3-celestial"

# Each source is pinned to one commit and checked with its SHA-256,
# so running the script again always produces the same file.
LINES = {
    "name": "d3-celestial constellations.lines.json",
    "url": BASE_URL + "constellations.lines.json",
    "sha256": "294f66bef5d5cf50b1e17f16d2efa1d97a15131612c68dd935adef6e7373e13c",
    "file": "d3-celestial-constellations.lines.json",
    "license": "BSD-3-Clause",
    "credit": CREDIT,
    "sourceUrl": SOURCE_URL,
}
LABELS = {
    "name": "d3-celestial constellations.json",
    "url": BASE_URL + "constellations.json",
    "sha256": "11e14f1ee19b71bff5ca8af3f6e6a20596c4609dd86d43c9a796054fce88030c",
    "file": "d3-celestial-constellations.json",
    "license": "BSD-3-Clause",
    "credit": CREDIT,
    "sourceUrl": SOURCE_URL,
}


# d3-celestial ranks constellations by how prominent they are (1 to 3),
# and the app only names ranks 2 and 3 when zoomed in. The Southern Cross is
# rank 2 there, but from Montevideo it is one of the best known: rank 1.
RANK_OVERRIDES = {"Cru": 1}


def download(source):
    """Download a source once into the cache and verify its checksum."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    path = CACHE_DIR / source["file"]
    if not path.exists():
        print(f"Downloading {source['name']}...")
        urllib.request.urlretrieve(source["url"], path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != source["sha256"]:
        path.unlink()
        raise SystemExit(f"Checksum mismatch for {source['name']}: got {digest}")
    return json.loads(path.read_text(encoding="utf-8"))


def sky_point(ra_deg, dec_deg):
    """d3-celestial gives right ascension in degrees from -180 to 180; the app uses hours, 0 to 24."""
    return [round((ra_deg % 360) / 15, 5), round(dec_deg, 4)]


def build(lines_data, labels_data):
    constellations = {}
    # Serpens comes in two parts (head and tail), each with its own entry:
    # they are joined into one constellation with two labels.
    for feature in labels_data["features"]:
        props = feature["properties"]
        ra_deg, dec_deg = feature["geometry"]["coordinates"]
        entry = constellations.setdefault(
            feature["id"],
            {
                "id": feature["id"],
                # IAU Latin name, like "Crux"; for the two parts of Serpens
                # ("Serpens Caput", "Serpens Cauda"), the whole one: "Serpens"
                "latin": props["la"] if feature["id"] == "Ser" else props["name"],
                "rank": RANK_OVERRIDES.get(feature["id"], int(props["rank"])),
                # The center d3-celestial uses to show the whole constellation
                "center": sky_point(*props["display"][:2]),
                "labels": [],
                "lines": [],
            },
        )
        entry["labels"].append(sky_point(ra_deg, dec_deg))

    for feature in lines_data["features"]:
        entry = constellations[feature["id"]]
        for line in feature["geometry"]["coordinates"]:
            entry["lines"].append([sky_point(*point) for point in line])

    # In the order of their abbreviation, like the IAU list
    return sorted(constellations.values(), key=lambda c: c["id"].lower())


def write_json(constellations):
    meta = {
        "description": (
            "Constellation lines, label positions and centers. "
            "Points are [raHours, decDeg]; rank 1 are the most prominent constellations, 3 the faintest"
        ),
        "epoch": "J2000.0",
        "generatedBy": "scripts/data/build_constellations.py",
        "count": len(constellations),
        "sources": [
            {key: source[key] for key in ("name", "credit", "license", "sourceUrl", "url")}
            for source in (LINES, LABELS)
        ],
        "license": "BSD-3-Clause (derived from d3-celestial, Copyright (c) 2015, Olaf Frohn)",
    }
    # One constellation per line: small file, and git diffs stay readable.
    rows = ",\n".join("    " + json.dumps(c, separators=(",", ":")) for c in constellations)
    text = (
        "{\n"
        f'  "meta": {json.dumps(meta, ensure_ascii=False)},\n'
        f'  "constellations": [\n{rows}\n  ]\n'
        "}\n"
    )
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(text, encoding="utf-8")


def main():
    constellations = build(download(LINES), download(LABELS))

    # Basic sanity checks before writing anything.
    assert len(constellations) == 88, f"expected 88 constellations, got {len(constellations)}"
    assert all(c["lines"] and c["labels"] for c in constellations), "every constellation needs lines and a label"

    write_json(constellations)
    segments = sum(len(line) - 1 for c in constellations for line in c["lines"])
    size_kb = OUTPUT.stat().st_size / 1024
    print(f"Wrote {len(constellations)} constellations ({segments} line segments)")
    print(f"  -> {OUTPUT.relative_to(ROOT)} ({size_kb:.0f} KB)")


if __name__ == "__main__":
    main()
