"""Download where Jupiter's four big moons appear, from JPL Horizons.

Seen from the Earth's center:
- at a few moments, each moon's offset from Jupiter on the sky (X along RA,
  Y along Dec, in arcseconds), its position angle and its magnitude;
- every 10 minutes for two days, Io's offset and both distances to the
  Earth, to know when it is hidden behind Jupiter or crosses in front of it;
- for the same two days, Io and the Sun seen from Jupiter's center
  (geometric vectors), to know when Io is in Jupiter's shadow.

The test tests/astro/jupiterMoons.test.js compares them with the app's.

Only the Python standard library is used. From the repository root:

    python3 scripts/reference/fetch_horizons_jupiter_moons.py
"""

import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-jupiter-moons.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"

MOONS = {"io": "501", "europa": "502", "ganymede": "503", "callisto": "504"}
MOMENTS = ["2026-12-20 03:00", "2027-02-10 03:00", "2027-05-01 00:00", "2027-08-15 09:00"]
SERIES = ("2026-12-20 00:00", "2026-12-22 00:00", "10 m")


def ask(params):
    base = {"format": "json", "OBJ_DATA": "'NO'", "MAKE_EPHEM": "'YES'", "CSV_FORMAT": "'YES'"}
    url = API_URL + "?" + urllib.parse.urlencode({**base, **params})
    with urllib.request.urlopen(url, timeout=60) as response:
        result = json.load(response)["result"]
    rows = result[result.index("$$SOE") + 5 : result.index("$$EOE")].strip().splitlines()
    return [[cell.strip() for cell in row.split(",")] for row in rows]


def observer(body_id, times):
    params = {
        "COMMAND": f"'{body_id}'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'500@399'",  # the Earth's center
        "TIME_TYPE": "'UT'",
        # 6 offset from the primary, 9 magnitude, 20 distance to the observer
        "QUANTITIES": "'6,9,20'",
        "ANG_FORMAT": "'DEG'",
        "EXTRA_PREC": "'YES'",
    }
    if isinstance(times, tuple):
        params.update(START_TIME=f"'{times[0]}'", STOP_TIME=f"'{times[1]}'", STEP_SIZE=f"'{times[2]}'")
    else:
        params["TLIST"] = f"'{times}'"
    return ask(params)


def vectors(body_id, times):
    return ask(
        {
            "COMMAND": f"'{body_id}'",
            "EPHEM_TYPE": "'VECTORS'",
            "CENTER": "'500@599'",  # Jupiter's center
            "REF_PLANE": "'FRAME'",  # ICRF axes, like Astronomy Engine's EQJ
            "VEC_TABLE": "'1'",
            "VEC_CORR": "'NONE'",  # geometric
            "OUT_UNITS": "'AU-D'",
            "TIME_TYPE": "'UT'",
            "START_TIME": f"'{times[0]}'",
            "STOP_TIME": f"'{times[1]}'",
            "STEP_SIZE": f"'{times[2]}'",
        }
    )


def utc(cell):
    # "2026-Dec-20 03:00:00.000" -> ISO
    months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
    day, clock = cell.split()
    year, month, dom = day.split("-")
    hms = (clock.split(".")[0] + ":00")[:8]
    return f"{year}-{months.index(month) + 1:02d}-{dom}T{hms}Z"


def offsets(row):
    # date, solar flag, lunar flag, X, Y, SatPANG, APmag, S-brt, delta, deldot
    return {
        "utc": utc(row[0]),
        "xArcsec": float(row[3]),
        "yArcsec": float(row[4]),
        "paDeg": float(row[5]),
        "mag": None if row[6] == "n.a." else float(row[6]),
        "deltaAu": float(row[8]),
    }


def main():
    moments = []
    for when in MOMENTS:
        for name, body_id in MOONS.items():
            print(f"Asking Horizons for {name} at {when} UT...")
            moments.append({"moon": name, **offsets(observer(body_id, when)[0])})

    print("Asking Horizons for Io and Jupiter every 10 minutes...")
    io_rows = [offsets(row) for row in observer("501", SERIES)]
    jupiter_rows = observer("599", SERIES)
    series = [
        {**io, "jupiterDeltaAu": float(jup[8])} for io, jup in zip(io_rows, jupiter_rows, strict=True)
    ]

    print("Asking Horizons for Io and the Sun seen from Jupiter...")
    io_vectors = vectors("501", SERIES)
    sun_vectors = vectors("10", SERIES)
    shadow = [
        {
            "tdb": io[1],  # calendar date (TDB) as Horizons writes it
            "jd": float(io[0]),
            "io": [float(v) for v in io[2:5]],
            "sun": [float(v) for v in sun[2:5]],
        }
        for io, sun in zip(io_vectors, sun_vectors, strict=True)
    ]

    OUTPUT.write_text(
        json.dumps(
            {
                "meta": {
                    "source": "JPL Horizons API (https://ssd.jpl.nasa.gov/api/horizons.api)",
                    "center": "500@399 (geocenter) for offsets; 500@599 (Jupiter) for vectors",
                    "quantities": "6 (X, Y in arcsec, SatPANG), 9 (APmag), 20 (delta)",
                    "vectors": "geometric, ICRF, au; time is TDB (Julian day)",
                },
                "moments": moments,
                "ioSeries": series,
                "ioShadow": shadow,
            },
            indent=1,
        )
        + "\n"
    )
    print(f"Wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
