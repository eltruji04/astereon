"""Download from JPL Horizons when the Sun reaches 18° below the horizon
(the start and end of full darkness, "astronomical twilight") at the FING.

Horizons gives the Sun's altitude every minute (without refraction, as the
twilight is defined); this script finds where it crosses −18° between two
minutes, by a straight line between them. The times are saved for the test
tests/astro/events.test.js.

Only the Python standard library is used. Run it again only if the dates
below change (from the repository root):

    python3 scripts/reference/fetch_horizons_twilight.py
"""

import json
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-twilight.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"
SITE_COORD = "-56.16687,-34.91973,0.037"  # same point as src/astro/location.js
DARK_ALT_DEG = -18

# Windows (UTC) around each expected crossing: summer and winter nights
WINDOWS = [
    ("2026-12-11 00:00", "2026-12-11 01:30"),  # summer evening: it gets dark
    ("2026-12-11 06:00", "2026-12-11 07:30"),  # summer morning: it gets light
    ("2027-06-20 21:30", "2027-06-20 23:00"),  # winter evening
    ("2027-06-21 09:00", "2027-06-21 10:30"),  # winter morning
]


def altitudes(start, stop):
    params = {
        "format": "json",
        "COMMAND": "'10'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'coord@399'",
        "COORD_TYPE": "'GEODETIC'",
        "SITE_COORD": f"'{SITE_COORD}'",
        "START_TIME": f"'{start}'",
        "STOP_TIME": f"'{stop}'",
        "STEP_SIZE": "'1m'",
        "TIME_TYPE": "'UT'",
        "QUANTITIES": "'4'",
        "APPARENT": "'AIRLESS'",
        "ANG_FORMAT": "'DEG'",
        "CSV_FORMAT": "'YES'",
    }
    url = API_URL + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=120) as response:
        result = json.load(response)["result"]
    rows = []
    for line in result[result.index("$$SOE") + 5 : result.index("$$EOE")].strip().splitlines():
        cells = [cell.strip() for cell in line.split(",")]
        moment = datetime.strptime(cells[0], "%Y-%b-%d %H:%M").replace(tzinfo=timezone.utc)
        rows.append((moment, float(cells[4])))
    return rows


def main():
    crossings = []
    for start, stop in WINDOWS:
        print(f"Asking Horizons for the Sun from {start}...")
        rows = altitudes(start, stop)
        for (t0, a0), (t1, a1) in zip(rows, rows[1:]):
            if (a0 - DARK_ALT_DEG) * (a1 - DARK_ALT_DEG) <= 0 and a0 != a1:
                fraction = (DARK_ALT_DEG - a0) / (a1 - a0)
                moment = t0 + timedelta(seconds=60 * fraction)
                crossings.append({
                    "utc": moment.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "direction": "darkening" if a1 < a0 else "brightening",
                })
                break
        else:
            raise SystemExit(f"No −18° crossing between {start} and {stop}")

    OUTPUT.write_text(json.dumps({
        "meta": {
            "description": "When the Sun's center is 18° below the horizon (no refraction), from JPL Horizons; "
            "crossing between two minutes found by linear interpolation",
            "source": "NASA/JPL Horizons API, https://ssd.jpl.nasa.gov/horizons/",
            "generatedBy": "scripts/reference/fetch_horizons_twilight.py",
        },
        "crossings": crossings,
    }, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(crossings)} crossings -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
