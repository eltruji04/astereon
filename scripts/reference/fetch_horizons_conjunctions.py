"""Download Moon and planet positions seen from the FING from JPL Horizons (step 31).

For a few conjunctions the app finds (the Moon close to Jupiter or Mercury,
December 2026 to March 2027), the apparent right ascension and declination
of both bodies, as seen from the FING, at the moment the app shows them.
The test tests/astro/skyEvents.test.js computes their separation and
compares it with the app's.

Only the Python standard library is used. From the repository root:

    python3 scripts/reference/fetch_horizons_conjunctions.py
"""

import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-conjunctions.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"
SITE_COORD = "-56.16687,-34.91973,0.037"

BODIES = {"Moon": "301", "Mercury": "199", "Jupiter": "599"}
# (body, body, moment UTC) of the conjunctions found by the app
MOMENTS = [
    ("Moon", "Jupiter", "2027-01-24 01:00"),
    ("Moon", "Jupiter", "2027-02-20 06:00"),
    ("Moon", "Mercury", "2027-03-06 08:45"),
]


def apparent_radec(body_id, when):
    params = {
        "format": "json",
        "COMMAND": f"'{body_id}'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'coord@399'",
        "COORD_TYPE": "'GEODETIC'",
        "SITE_COORD": f"'{SITE_COORD}'",
        "TLIST": f"'{when}'",
        "TIME_TYPE": "'UT'",
        "QUANTITIES": "'2'",  # apparent RA and Dec (of date), airless
        "ANG_FORMAT": "'DEG'",
        "EXTRA_PREC": "'YES'",
        "CSV_FORMAT": "'YES'",
    }
    with urllib.request.urlopen(API_URL + "?" + urllib.parse.urlencode(params), timeout=60) as response:
        result = json.load(response)["result"]
    row = result[result.index("$$SOE") + 5 : result.index("$$EOE")].strip().splitlines()[0]
    cells = [cell.strip() for cell in row.split(",")]
    return float(cells[3]), float(cells[4])


def main():
    rows = []
    for a, b, when in MOMENTS:
        print(f"Asking Horizons for {a} and {b} at {when} UT...")
        ra_a, dec_a = apparent_radec(BODIES[a], when)
        ra_b, dec_b = apparent_radec(BODIES[b], when)
        rows.append({
            "bodies": [a, b],
            "utc": when.replace(" ", "T") + ":00Z",
            "positions": [{"raDeg": ra_a, "decDeg": dec_a}, {"raDeg": ra_b, "decDeg": dec_b}],
        })
    data = {
        "meta": {
            "description": "Apparent RA/Dec (of date, airless) of pairs of bodies seen from the FING, from JPL Horizons",
            "source": "NASA/JPL Horizons API, https://ssd.jpl.nasa.gov/horizons/",
            "generatedBy": "scripts/reference/fetch_horizons_conjunctions.py",
            "site": {"latDeg": -34.91973, "lonDeg": -56.16687, "heightKm": 0.037},
        },
        "conjunctions": rows,
    }
    OUTPUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(rows)} conjunctions -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
