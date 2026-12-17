"""Download where the Sun is, seen from the FING, from JPL Horizons (step 43).

On the 1st of each month of 2027 at 12:00 UT (09:00 in Montevideo, with the
Sun up all year): its apparent right ascension and declination, its
azimuth and altitude (without refraction) and its ecliptic longitude and
latitude of date. The test tests/astro/referenceLines.test.js checks that
the app's ecliptic passes through the Sun and that its month marks (where
the Sun is on the 1st of each month) are in the right place.

Only the Python standard library is used. From the repository root:

    python3 scripts/reference/fetch_horizons_ecliptic.py
"""

import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-ecliptic.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"
SITE_COORD = "-56.16687,-34.91973,0.037"
MOMENTS = [f"2027-{month:02d}-01 12:00" for month in range(1, 13)]


def sun_at(when):
    params = {
        "format": "json",
        "COMMAND": "'10'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'coord@399'",
        "COORD_TYPE": "'GEODETIC'",
        "SITE_COORD": f"'{SITE_COORD}'",
        "TLIST": f"'{when}'",
        "TIME_TYPE": "'UT'",
        # 2: apparent RA and Dec of date; 4: apparent azimuth and elevation
        # (airless: no refraction); 31: ecliptic longitude and latitude of date
        "QUANTITIES": "'2,4,31'",
        "ANG_FORMAT": "'DEG'",
        "APPARENT": "'AIRLESS'",
        "EXTRA_PREC": "'YES'",
        "CSV_FORMAT": "'YES'",
    }
    with urllib.request.urlopen(API_URL + "?" + urllib.parse.urlencode(params), timeout=60) as response:
        result = json.load(response)["result"]
    header = result[: result.index("$$SOE")].strip().splitlines()[-2]
    names = [name.strip() for name in header.split(",")]
    row = result[result.index("$$SOE") + 5 : result.index("$$EOE")].strip().splitlines()[0]
    cells = dict(zip(names, [cell.strip() for cell in row.split(",")]))
    return {
        "raDeg": float(cells["R.A.__(a-app)"]),
        "decDeg": float(cells["DEC___(a-app)"]),
        "azDeg": float(cells["Azimuth_(a-app)"]),
        "altDeg": float(cells["Elevation_(a-app)"]),
        "eclLonDeg": float(cells["ObsEcLon"]),
        "eclLatDeg": float(cells["ObsEcLat"]),
    }


def main():
    rows = []
    for when in MOMENTS:
        print(f"Asking Horizons for the Sun at {when} UT...")
        rows.append({"utc": when.replace(" ", "T") + ":00Z", **sun_at(when)})
    data = {
        "meta": {
            "description": "The Sun seen from the FING on the 1st of each month of 2027: apparent RA/Dec of date, "
            "airless azimuth/elevation and ecliptic longitude/latitude of date, from JPL Horizons",
            "source": "NASA/JPL Horizons API, https://ssd.jpl.nasa.gov/horizons/",
            "generatedBy": "scripts/reference/fetch_horizons_ecliptic.py",
            "site": {"latDeg": -34.91973, "lonDeg": -56.16687, "heightKm": 0.037},
        },
        "sun": rows,
    }
    OUTPUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(rows)} moments -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
