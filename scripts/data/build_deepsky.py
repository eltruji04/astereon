"""Build public/data/deepsky.json from OpenNGC (step 26).

Downloads two pinned OpenNGC files and keeps the deep-sky objects chosen by
Santiago in step 26: the 12 easiest to see from Montevideo without a
telescope (from a dark place; some look better with binoculars).

Source:
- OpenNGC v20260501 by Mattia Verga (NGC.csv and addendum.csv): position
  (J2000), type, size, magnitude and constellation of each object.
  License: CC BY-SA 4.0. https://github.com/mattiaverga/OpenNGC

Spanish names: the titles of their Spanish Wikipedia articles (checked on
2026-12-10), except "Pléyades del Sur", the name used inside the article
"IC 2602". The English names are the usual ones (OpenNGC common names or
English Wikipedia titles) and are only used by the search.

Usage (from the repository root):
    python3 scripts/data/build_deepsky.py

Only the Python standard library is used.
"""

import csv
import hashlib
import io
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE_DIR = ROOT / "scripts" / ".cache"
OUTPUT = ROOT / "public" / "data" / "deepsky.json"

# Tag v20260501 points to this commit; the files are pinned to it and
# checked with their SHA-256, so running the script again gives the same file.
COMMIT = "36cb178a0f69dba8bfc03a99c10512831edf1c6b"
BASE_URL = f"https://raw.githubusercontent.com/mattiaverga/OpenNGC/{COMMIT}/database_files/"
SOURCES = [
    {
        "name": "OpenNGC v20260501, NGC.csv",
        "url": BASE_URL + "NGC.csv",
        "sha256": "840fe0c9ee1332e551b2e722a0e92726cd7b157914a3d2177602832aadd3aa9e",
        "file": "openngc-NGC.csv",
    },
    {
        "name": "OpenNGC v20260501, addendum.csv",
        "url": BASE_URL + "addendum.csv",
        "sha256": "1d8f0914e643ada325a5a94d88d8fefad6a4937a2f77cc34f21483af22b11983",
        "file": "openngc-addendum.csv",
    },
]
CREDIT = "Mattia Verga, OpenNGC"
LICENSE = "CC BY-SA 4.0"
SOURCE_URL = "https://github.com/mattiaverga/OpenNGC"

# OpenNGC types grouped the way the app draws them
TYPES = {"G": "galaxy", "GCl": "globular", "OCl": "open", "Cl+N": "nebula", "HII": "nebula", "Neb": "nebula"}

# The objects chosen in step 26, in the order they are listed.
# Key: app id. "openngc": row name in OpenNGC; "designations": catalog
# numbers people search for (Messier, NGC, IC).
OBJECTS = {
    "lmc": {
        "openngc": "ESO056-115",
        "name": {"es": "Gran Nube de Magallanes", "en": "Large Magellanic Cloud"},
        "designations": ["LMC"],
    },
    "smc": {
        "openngc": "NGC0292",
        "name": {"es": "Pequeña Nube de Magallanes", "en": "Small Magellanic Cloud"},
        "designations": ["SMC", "NGC 292"],
    },
    "omega-centauri": {
        "openngc": "NGC5139",
        "name": {"es": "Omega Centauri", "en": "Omega Centauri"},
        "designations": ["NGC 5139"],
    },
    "47-tucanae": {
        "openngc": "NGC0104",
        "name": {"es": "47 Tucanae", "en": "47 Tucanae"},
        "designations": ["NGC 104"],
    },
    "orion-nebula": {
        "openngc": "NGC1976",
        "name": {"es": "Nebulosa de Orión", "en": "Orion Nebula"},
        "designations": ["M42", "NGC 1976"],
    },
    "carina-nebula": {
        "openngc": "NGC3372",
        "name": {"es": "Nebulosa de la Quilla", "en": "Carina Nebula"},
        "designations": ["NGC 3372"],
    },
    "pleiades": {
        "openngc": "Mel022",
        "name": {"es": "Pléyades", "en": "Pleiades"},
        "designations": ["M45"],
    },
    "southern-pleiades": {
        "openngc": "IC2602",
        "name": {"es": "Pléyades del Sur", "en": "Southern Pleiades"},
        "designations": ["IC 2602"],
    },
    "jewel-box": {
        "openngc": "NGC4755",
        "name": {"es": "El Joyero", "en": "Jewel Box"},
        "designations": ["NGC 4755"],
    },
    "andromeda-galaxy": {
        "openngc": "NGC0224",
        "name": {"es": "Galaxia de Andrómeda", "en": "Andromeda Galaxy"},
        "designations": ["M31", "NGC 224"],
    },
    "ptolemy-cluster": {
        "openngc": "NGC6475",
        "name": {"es": "Cúmulo de Ptolomeo", "en": "Ptolemy Cluster"},
        "designations": ["M7", "NGC 6475"],
    },
    "lagoon-nebula": {
        "openngc": "NGC6523",
        "name": {"es": "Nebulosa de la Laguna", "en": "Lagoon Nebula"},
        "designations": ["M8", "NGC 6523"],
    },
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


def sexagesimal(text):
    """'05:23:34.5' -> 5.39292 ; '-69:45:22' -> -69.75611."""
    sign = -1 if text.strip().startswith("-") else 1
    parts = [abs(float(p)) for p in text.strip().lstrip("+-").split(":")]
    return sign * (parts[0] + parts[1] / 60 + parts[2] / 3600)


def number(text):
    return float(text) if text.strip() else None


def read_rows(paths):
    rows = {}
    for path in paths:
        text = path.read_text(encoding="utf-8")
        for row in csv.DictReader(io.StringIO(text), delimiter=";"):
            rows[row["Name"]] = row
    return rows


def build(rows):
    objects = []
    for object_id, chosen in OBJECTS.items():
        row = rows[chosen["openngc"]]
        major = number(row["MajAx"])
        minor = number(row["MinAx"]) or major
        position_angle = number(row["PosAng"])
        objects.append(
            {
                "id": object_id,
                "openngc": chosen["openngc"],
                "name": chosen["name"],
                "designations": chosen["designations"],
                "type": TYPES[row["Type"]],
                "raHours": round(sexagesimal(row["RA"]), 5),
                "decDeg": round(sexagesimal(row["Dec"]), 5),
                # Visual magnitude; null when OpenNGC has none (the card then leaves it out)
                "mag": number(row["V-Mag"]),
                # Apparent size in arcminutes, and the angle of the long side
                # (degrees from north towards east; null for round objects)
                "sizeArcmin": [major, minor],
                "positionAngleDeg": position_angle,
                "constellation": row["Const"],
            }
        )
    return objects


def write_json(objects):
    meta = {
        "description": "Deep-sky objects chosen in step 26: the 12 easiest to see from Montevideo without a telescope",
        "epoch": "J2000.0",
        "generatedBy": "scripts/data/build_deepsky.py",
        "count": len(objects),
        "sources": [
            {"name": s["name"], "credit": CREDIT, "license": LICENSE, "sourceUrl": SOURCE_URL, "url": s["url"]}
            for s in SOURCES
        ],
        "license": "CC BY-SA 4.0 (derived from OpenNGC)",
    }
    lines = ",\n".join("    " + json.dumps(o, ensure_ascii=False) for o in objects)
    text = (
        "{\n"
        f'  "meta": {json.dumps(meta, ensure_ascii=False)},\n'
        f'  "objects": [\n{lines}\n  ]\n'
        "}\n"
    )
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(text, encoding="utf-8")


def main():
    rows = read_rows([download(source) for source in SOURCES])
    objects = build(rows)

    # Basic sanity checks before writing anything.
    assert len(objects) == len(OBJECTS)
    assert all(o["sizeArcmin"][0] for o in objects), "every object needs a size"

    write_json(objects)
    size_kb = OUTPUT.stat().st_size / 1024
    print(f"Wrote {len(objects)} deep-sky objects -> {OUTPUT.relative_to(ROOT)} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
