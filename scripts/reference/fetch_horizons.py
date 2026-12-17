"""Download reference positions of the Sun, Moon and planets from JPL Horizons.

JPL Horizons (https://ssd.jpl.nasa.gov/horizons/) is NASA's ephemeris
service, the standard reference for Solar System positions. This script asks
it for the altitude and azimuth of each body, as seen from the FING, at a few
moments, and saves them for the test tests/astro/solarSystem.test.js.

Only the Python standard library is used. Run it again only if the bodies or
dates below change (from the repository root):

    python3 scripts/reference/fetch_horizons.py
"""

import json
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-positions.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"

# Same point as src/astro/location.js. Horizons wants east longitude,
# latitude and altitude in km.
SITE_COORD = "-56.16687,-34.91973,0.037"

# Astronomy Engine body name -> Horizons id
BODIES = {
    "Sun": "10",
    "Moon": "301",
    "Mercury": "199",
    "Venus": "299",
    "Mars": "499",
    "Jupiter": "599",
    "Saturn": "699",
    "Uranus": "799",  # step 40
    "Neptune": "899",
}

DATES_UTC = [
    "2026-12-11T01:30:00",  # tonight at 22:30 in Montevideo
    "2027-06-21T02:00:00",  # winter night
    "2030-09-15T00:00:00",  # a few years ahead
]


def julian_date(iso_utc):
    moment = datetime.fromisoformat(iso_utc).replace(tzinfo=timezone.utc)
    return moment.timestamp() / 86400 + 2440587.5


def query(horizons_id, julian_dates):
    params = {
        "format": "json",
        "COMMAND": f"'{horizons_id}'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'coord@399'",
        "COORD_TYPE": "'GEODETIC'",
        "SITE_COORD": f"'{SITE_COORD}'",
        "TLIST": "'" + " ".join(f"{jd:.6f}" for jd in julian_dates) + "'",
        "TLIST_TYPE": "'JD'",
        "TIME_TYPE": "'UT'",
        "QUANTITIES": "'4'",  # apparent azimuth and elevation
        "APPARENT": "'AIRLESS'",  # no refraction: compared without it
        "ANG_FORMAT": "'DEG'",
        "CSV_FORMAT": "'YES'",
    }
    url = API_URL + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=60) as response:
        result = json.load(response)["result"]

    table = result[result.index("$$SOE") + 5 : result.index("$$EOE")]
    rows = []
    for line in table.strip().splitlines():
        cells = [cell.strip() for cell in line.split(",")]
        # Columns: date, (solar presence), (lunar presence), azimuth, elevation
        rows.append({"azDeg": float(cells[3]), "altDeg": float(cells[4])})
    return rows


def main():
    julian_dates = [julian_date(date) for date in DATES_UTC]
    positions = []
    for body, horizons_id in BODIES.items():
        print(f"Asking Horizons for {body}...")
        rows = query(horizons_id, julian_dates)
        if len(rows) != len(DATES_UTC):
            raise SystemExit(f"Expected {len(DATES_UTC)} rows for {body}, got {len(rows)}")
        for date, row in zip(DATES_UTC, rows):
            positions.append({"body": body, "utc": date + "Z", **row})

    data = {
        "meta": {
            "description": "Apparent altitude/azimuth without refraction, from JPL Horizons",
            "source": "NASA/JPL Horizons API, https://ssd.jpl.nasa.gov/horizons/",
            "generatedBy": "scripts/reference/fetch_horizons.py",
            "site": {"latDeg": -34.91973, "lonDeg": -56.16687, "heightKm": 0.037},
            "azimuth": "degrees from north towards east",
        },
        "positions": positions,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(positions)} positions -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
