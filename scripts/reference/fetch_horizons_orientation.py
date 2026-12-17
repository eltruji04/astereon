"""Download how the Moon and the planets are turned, from JPL Horizons (step 39).

For a few moments, seen from the Earth's center: lit fraction, angular
diameter, the point of the body at the disk's center (sub-observer longitude
and latitude) and the position angle of its north pole. The test
tests/astro/bodyOrientation.test.js compares them with the app's.

Horizons gives planetodetic latitudes (perpendicular to the flattened
ellipsoid) and, for some bodies, west longitudes: each row says which
(`lonPositive`), and the test converts them.

Only the Python standard library is used. From the repository root:

    python3 scripts/reference/fetch_horizons_orientation.py
"""

import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-orientation.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"

BODIES = {"Moon": "301", "Mercury": "199", "Venus": "299", "Mars": "499", "Jupiter": "599", "Saturn": "699",
          "Uranus": "799", "Neptune": "899"}
MOMENTS = ["2026-12-13 00:00", "2027-02-20 03:00", "2027-08-01 06:00"]


def orientation(body_id, when):
    params = {
        "format": "json",
        "COMMAND": f"'{body_id}'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'500@399'",  # the Earth's center
        "TLIST": f"'{when}'",
        "TIME_TYPE": "'UT'",
        # 10 lit fraction, 13 angular diameter, 14 sub-observer point, 17 north pole angle
        "QUANTITIES": "'10,13,14,17'",
        "ANG_FORMAT": "'DEG'",
        "EXTRA_PREC": "'YES'",
        "CSV_FORMAT": "'YES'",
    }
    with urllib.request.urlopen(API_URL + "?" + urllib.parse.urlencode(params), timeout=60) as response:
        result = json.load(response)["result"]
    row = result[result.index("$$SOE") + 5 : result.index("$$EOE")].strip().splitlines()[0]
    cells = [cell.strip() for cell in row.split(",")]
    direction = re.search(r"Positive\s+longitude\s+is\s+to\s+the\s+(EAST|WEST)", result)
    return {
        "litPercent": float(cells[3]),
        "angDiamArcsec": float(cells[4]),
        "subLonDeg": float(cells[5]),
        "subLatDeg": float(cells[6]),
        "poleAngleDeg": float(cells[7]),
        "lonPositive": direction.group(1).lower() if direction else "east",
    }


def main():
    rows = []
    for when in MOMENTS:
        for name, body_id in BODIES.items():
            print(f"Asking Horizons for {name} at {when} UT...")
            rows.append({"body": name, "utc": when.replace(" ", "T") + ":00Z", **orientation(body_id, when)})
    OUTPUT.write_text(
        json.dumps(
            {
                "meta": {
                    "source": "JPL Horizons API (https://ssd.jpl.nasa.gov/api/horizons.api)",
                    "center": "500@399 (geocenter)",
                    "quantities": "10, 13, 14, 17",
                },
                "rows": rows,
            },
            indent=2,
        )
        + "\n"
    )
    print(f"Wrote {len(rows)} rows to {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
