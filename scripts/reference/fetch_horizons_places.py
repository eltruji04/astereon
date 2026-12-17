"""Download positions and rise/set times from JPL Horizons for places far from Montevideo.

Step 35 lets the app compute the sky from the phone's GPS, anywhere up to
65° of latitude. The calculations are the same ones checked for the FING,
but this checks them somewhere else too: in the northern hemisphere
(Madrid), on the other side of the world (Sydney) and close to the 65°
limit (Reykjavik, where the Sun barely rises in December and barely sets
in June).

Two things are saved for tests/astro/places.test.js:
- where the Sun, the Moon, Jupiter and Saturn are seen (azimuth and
  altitude, with refraction), every 6 hours for one day;
- when the Sun and the Moon rise, cross the meridian and set (whole
  minutes, like scripts/reference/fetch_horizons_events.py).

The sites are at sea level (0 m), like a GPS place in the app: so there
is no dip of the horizon in Horizons' rise and set times.

Only the Python standard library is used. Run it again only if the places,
bodies or dates below change (from the repository root):

    python3 scripts/reference/fetch_horizons_places.py
"""

import json
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-places.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"

# Rounded to 0.01°, like the app keeps a GPS place
PLACES = {
    "madrid": {"latDeg": 40.42, "lonDeg": -3.70},
    "sydney": {"latDeg": -33.87, "lonDeg": 151.21},
    "reykjavik": {"latDeg": 64.15, "lonDeg": -21.94},
}

# Astronomy Engine body name -> Horizons id
POSITION_BODIES = {"Sun": "10", "Moon": "301", "Jupiter": "599", "Saturn": "699"}
EVENT_BODIES = {"Sun": "10", "Moon": "301"}

# One day in each solstice, in UTC
WINDOWS_UTC = [
    ("2026-12-11 00:00", "2026-12-12 00:00"),
    ("2027-06-21 00:00", "2027-06-22 00:00"),
]

EVENT_TYPES = {"r": "rise", "t": "transit", "s": "set"}


def query(horizons_id, place, start, stop, step, events_only):
    params = {
        "format": "json",
        "COMMAND": f"'{horizons_id}'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'OBSERVER'",
        "CENTER": "'coord@399'",
        "COORD_TYPE": "'GEODETIC'",
        # East longitude, latitude, height in km
        "SITE_COORD": f"'{place['lonDeg']},{place['latDeg']},0'",
        "START_TIME": f"'{start}'",
        "STOP_TIME": f"'{stop}'",
        "STEP_SIZE": f"'{step}'",
        "TIME_TYPE": "'UT'",
        "QUANTITIES": "'4'",  # apparent azimuth and elevation
        "APPARENT": "'REFRACTED'",
        "ANG_FORMAT": "'DEG'",
        "CSV_FORMAT": "'YES'",
    }
    if events_only:
        # The top edge of the Sun and the Moon, like the app
        params["R_T_S_ONLY"] = "'TVH'"
    url = API_URL + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=60) as response:
        result = json.load(response)["result"]
    table = result[result.index("$$SOE") + 5 : result.index("$$EOE")]
    return [[cell.strip() for cell in line.split(",")] for line in table.strip().splitlines()]


def utc(cell):
    return datetime.strptime(cell, "%Y-%b-%d %H:%M").strftime("%Y-%m-%dT%H:%M:00Z")


def main():
    positions = []
    events = []
    for name, place in PLACES.items():
        for start, stop in WINDOWS_UTC:
            for body, horizons_id in POSITION_BODIES.items():
                print(f"{name}: {body} positions from {start}...")
                # Columns: date, (solar presence), (lunar presence), azimuth, elevation
                for cells in query(horizons_id, place, start, stop, "6h", events_only=False):
                    positions.append(
                        {
                            "place": name,
                            "body": body,
                            "utc": utc(cells[0]),
                            "azDeg": float(cells[3]),
                            "altDeg": float(cells[4]),
                        }
                    )
            for body, horizons_id in EVENT_BODIES.items():
                print(f"{name}: {body} rise, transit and set from {start}...")
                for cells in query(horizons_id, place, start, stop, "1m", events_only=True):
                    mark = cells[2]
                    if mark in EVENT_TYPES:
                        events.append({"place": name, "body": body, "type": EVENT_TYPES[mark], "utc": utc(cells[0])})

    data = {
        "meta": {
            "description": "Positions (refracted azimuth and altitude) and rise/transit/set times (UTC, whole minutes) "
            "for places far from Montevideo, from JPL Horizons",
            "source": "NASA/JPL Horizons API, https://ssd.jpl.nasa.gov/horizons/",
            "generatedBy": "scripts/reference/fetch_horizons_places.py",
            "places": PLACES,
            "heightKm": 0,
            "horizon": "true visual horizon with refraction (R_T_S_ONLY = TVH)",
        },
        "positions": positions,
        "events": events,
    }
    OUTPUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(positions)} positions and {len(events)} events -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
