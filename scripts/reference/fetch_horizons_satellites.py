"""Download satellite positions seen from the FING from JPL Horizons.

JPL Horizons (https://ssd.jpl.nasa.gov/horizons/) also follows a few
satellites: the ISS, the Chinese space station Tiangong and the Hubble
Space Telescope. Like the app, it computes them from the published orbital
elements (TLE), but with its own software. Their altitude and azimuth,
minute by minute during one pass of each, are saved for the test
tests/astro/satellites.test.js.

Horizons and the app may use different sets of elements: that is why the
test allows a few tenths of a degree, and why the dates are close to the
elements saved in tests/fixtures/celestrak-gp-2026-12-10.json.

Only the Python standard library is used. From the repository root:

    python3 scripts/reference/fetch_horizons_satellites.py
"""

import json
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-satellites.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"

# Same point as src/astro/location.js (east longitude, latitude, km).
SITE_COORD = "-56.16687,-34.91973,0.037"

# App id -> (Horizons id, catalog number, one visible pass from the FING, UTC)
SATELLITES = {
    "iss": ("-125544", 25544, "2026-12-11 04:21", "2026-12-11 04:27"),
    "tiangong": ("-148274", 48274, "2026-12-15 07:51", "2026-12-15 07:57"),
    "hubble": ("-48", 20580, "2026-12-18 07:34", "2026-12-18 07:42"),
}


def query(horizons_id, start, stop):
    params = {
        "format": "json",
        "COMMAND": f"'{horizons_id}'",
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
        "QUANTITIES": "'4,20'",  # azimuth and elevation (no refraction), distance
        "ANG_FORMAT": "'DEG'",
        "EXTRA_PREC": "'YES'",
        "CSV_FORMAT": "'YES'",
    }
    url = API_URL + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=60) as response:
        result = json.load(response)["result"]

    table = result[result.index("$$SOE") + 5 : result.index("$$EOE")]
    rows = []
    for line in table.strip().splitlines():
        cells = [cell.strip() for cell in line.split(",")]
        # Columns: date, (solar presence), (marks), azimuth, elevation, distance (au), range rate
        moment = datetime.strptime(cells[0], "%Y-%b-%d %H:%M")
        rows.append(
            {
                "utc": moment.strftime("%Y-%m-%dT%H:%M:00Z"),
                "azDeg": float(cells[3]),
                "altDeg": float(cells[4]),
                "rangeKm": round(float(cells[5]) * 149_597_870.7, 1),
            }
        )
    return rows


def main():
    positions = []
    for app_id, (horizons_id, catnr, start, stop) in SATELLITES.items():
        print(f"Asking Horizons for {app_id} from {start}...")
        rows = query(horizons_id, start, stop)
        if not rows:
            raise SystemExit(f"No positions for {app_id}")
        positions.extend({"id": app_id, "catnr": catnr, **row} for row in rows)

    data = {
        "meta": {
            "description": "Satellite azimuth and altitude (no refraction) seen from the FING, from JPL Horizons",
            "source": "NASA/JPL Horizons API, https://ssd.jpl.nasa.gov/horizons/ (TLE-based trajectories, revised 2026-12-10)",
            "generatedBy": "scripts/reference/fetch_horizons_satellites.py",
            "site": {"latDeg": -34.91973, "lonDeg": -56.16687, "heightKm": 0.037},
        },
        "positions": positions,
    }
    OUTPUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(positions)} positions -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
