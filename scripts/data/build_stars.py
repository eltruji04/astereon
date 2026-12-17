"""Build public/data/stars.json from the HYG star catalog.

Downloads two pinned source files, keeps the stars brighter than a
magnitude limit and writes them in the format the app reads.

Sources:
- HYG v4.4 (positions, magnitudes, colors, constellations, IAU names and,
  since step 41, catalog designations, distances and spectral types).
  License: CC BY-SA 4.0. https://codeberg.org/astronexus/hyg
- d3-celestial starnames.json (Spanish names for a few stars, e.g. "Sirio").
  License: BSD-3-Clause. https://github.com/ofrohn/d3-celestial

Usage (from the repository root):
    python3 scripts/data/build_stars.py              # magnitude limit 5
    python3 scripts/data/build_stars.py --max-mag 6  # another limit

Only the Python standard library is used.
"""

import argparse
import csv
import gzip
import hashlib
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE_DIR = ROOT / "scripts" / ".cache"
OUTPUT = ROOT / "public" / "data" / "stars.json"

DEFAULT_MAX_MAG = 5.0

# Each source is pinned to one commit and checked with its SHA-256,
# so running the script again always produces the same stars.json.
HYG = {
    "name": "HYG Database v4.4",
    "url": (
        "https://codeberg.org/astronexus/hyg/media/commit/"
        "53e3df311869e813ace5f1ad2ec4ce909f13256c/data/hyg/CURRENT/hyg_v44.csv.gz"
    ),
    "sha256": "00b349893b9a53106dd488d8371e8d2fa586043e500bb3cdb8bff3931682197d",
    "file": "hyg_v44.csv.gz",
    "license": "CC BY-SA 4.0",
    "credit": "David Nash / astronexus, HYG Database",
    "sourceUrl": "https://codeberg.org/astronexus/hyg",
}
D3_NAMES = {
    "name": "d3-celestial starnames.json",
    "url": (
        "https://raw.githubusercontent.com/ofrohn/d3-celestial/"
        "e4e84411d74bddf2e49af0655851d617f817593c/data/starnames.json"
    ),
    "sha256": "19c84bc885f8a97c3b8e1f6a380084c575a9758dedfe35256e911a823ec3a695",
    "file": "d3-celestial-starnames.json",
    "license": "BSD-3-Clause",
    "credit": "Olaf Frohn, d3-celestial",
    "sourceUrl": "https://github.com/ofrohn/d3-celestial",
}


# Spanish names from d3-celestial that are not how these stars are usually
# called in Spanish (old variants or literal translations). For these stars
# the official IAU name is kept. Key: Hipparcos number.
REJECTED_SPANISH_NAMES = {
    "30324": "Murzim (IAU: Mirzam)",
    "6686": "Ksora (IAU: Ruchbah)",
    "73714": "Brazo (IAU: Brachium)",
    "8796": "Metallah (IAU: Mothallah)",
    "9487": "Alrisha (IAU: Alrescha)",
    "56211": "Gianfar (IAU: Giausar)",
    "89341": "Potro (IAU: Polis)",
    "107259": "La Estrella de Garnet (IAU: Garnet Star)",
}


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
    return path


def slugify(text):
    """'Rigil Kentaurus' -> 'rigil-kentaurus' (ASCII, lowercase, hyphens)."""
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")


def parse_float(value):
    return float(value) if value.strip() else None


# HYG keeps a distance of 100 000 pc when the star has no parallax
NO_DISTANCE_PC = 100_000


def parse_int(value):
    return int(float(value)) if value.strip() else None


def designation_fields(row):
    """Step 41: what a star without a proper name is called by.

    - bayer: Greek letter, as in HYG ("Bet", "Gam-2" for gamma-2);
    - flamsteed: Flamsteed number ("29" in 29 Orionis);
    - hr: Yale Bright Star Catalogue number (HR 3803);
    - distPc: distance in parsecs (Hipparcos, van Leeuwen 2007), none
      without a parallax;
    - spect: spectral type, like "G2IV" or "B0.5III".
    Only the fields the star has are written, to keep the file small.
    """
    fields = {}
    if row["bayer"].strip():
        fields["bayer"] = row["bayer"].strip()
    if parse_int(row["flam"]) is not None:
        fields["flamsteed"] = parse_int(row["flam"])
    if parse_int(row["hr"]) is not None:
        fields["hr"] = parse_int(row["hr"])
    dist = parse_float(row["dist"])
    if dist is not None and 0 < dist < NO_DISTANCE_PC:
        fields["distPc"] = round(dist, 2)
    if row["spect"].strip():
        fields["spect"] = row["spect"].strip()
    return fields


def load_spanish_names(path):
    """Map Hipparcos number -> Spanish name, only where d3-celestial has one."""
    names = json.loads(path.read_text(encoding="utf-8"))
    return {
        hip: entry["es"]
        for hip, entry in names.items()
        if entry.get("es") and hip not in REJECTED_SPANISH_NAMES
    }


def build_stars(hyg_path, spanish_names, max_mag):
    stars = []
    used_ids = set()

    with gzip.open(hyg_path, "rt", encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            mag = parse_float(row["mag"])
            # Skip the Sun (it is computed separately) and stars that are too faint.
            if row["proper"] == "Sol" or mag is None or mag > max_mag:
                continue

            hip = row["hip"].strip() or None
            proper = row["proper"].strip()

            star_id = slugify(proper) if proper else None
            if not star_id or star_id in used_ids:
                star_id = f"hip-{hip}" if hip else f"hyg-{row['id']}"
            used_ids.add(star_id)

            name = None
            if proper:
                name = {"es": spanish_names.get(hip, proper), "en": proper}

            color_index = parse_float(row["ci"])
            stars.append(
                {
                    "id": star_id,
                    "hip": int(hip) if hip else None,
                    "name": name,
                    "raHours": round(float(row["ra"]), 5),
                    "decDeg": round(float(row["dec"]), 5),
                    "mag": round(mag, 2),
                    "colorIndex": round(color_index, 3) if color_index is not None else None,
                    "constellation": row["con"].strip() or None,
                    **designation_fields(row),
                }
            )

    # Brightest first: the app can draw (or keep) only the first N if needed.
    stars.sort(key=lambda star: star["mag"])
    return stars


def write_json(stars, max_mag):
    meta = {
        "description": f"Stars with apparent magnitude <= {max_mag}",
        "epoch": "J2000.0",
        "generatedBy": "scripts/data/build_stars.py",
        "count": len(stars),
        "sources": [
            {key: source[key] for key in ("name", "credit", "license", "sourceUrl", "url")}
            for source in (HYG, D3_NAMES)
        ],
        "license": "CC BY-SA 4.0 (derived from the HYG Database)",
    }
    # One star per line: small file, and git diffs stay readable.
    lines = ",\n".join("    " + json.dumps(star, ensure_ascii=False) for star in stars)
    text = (
        "{\n"
        f'  "meta": {json.dumps(meta, ensure_ascii=False)},\n'
        f'  "stars": [\n{lines}\n  ]\n'
        "}\n"
    )
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(text, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--max-mag",
        type=float,
        default=DEFAULT_MAX_MAG,
        help=f"faintest magnitude to include (default {DEFAULT_MAX_MAG})",
    )
    args = parser.parse_args()

    hyg_path = download(HYG)
    spanish_names = load_spanish_names(download(D3_NAMES))
    stars = build_stars(hyg_path, spanish_names, args.max_mag)

    # Basic sanity checks before writing anything.
    ids = [star["id"] for star in stars]
    assert len(ids) == len(set(ids)), "star ids must be unique"
    assert stars[0]["id"] == "sirius", "Sirius should be the brightest star"

    write_json(stars, args.max_mag)
    named = sum(1 for star in stars if star["name"])
    renamed = sum(1 for star in stars if star["name"] and star["name"]["es"] != star["name"]["en"])
    size_kb = OUTPUT.stat().st_size / 1024
    print(f"Wrote {len(stars)} stars ({named} named, {renamed} with a Spanish name)")
    print(f"  -> {OUTPUT.relative_to(ROOT)} ({size_kb:.0f} KB)")


if __name__ == "__main__":
    main()
