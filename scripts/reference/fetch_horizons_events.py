"""Download rise, transit and set times of the Sun, Moon and planets from JPL Horizons.

JPL Horizons (https://ssd.jpl.nasa.gov/horizons/) is NASA's ephemeris
service. In "rise/transit/set only" mode it lists, minute by minute, when
each body rises, crosses the meridian and sets, as seen from the FING. The
times are saved for the test tests/astro/events.test.js.

Horizons works in steps of whole minutes, so its times are only good to
about a minute: the test allows for that.

Only the Python standard library is used. Run it again only if the bodies
or dates below change (from the repository root):

    python3 scripts/reference/fetch_horizons_events.py
"""

import json
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "horizons-events.json"
API_URL = "https://ssd.jpl.nasa.gov/api/horizons.api"

# Same point as src/astro/location.js (east longitude, latitude, km).
SITE_COORD = "-56.16687,-34.91973,0.037"

# Astronomy Engine body name -> Horizons id
BODIES = {
    "Sun": "10",
    "Moon": "301",
    "Mars": "499",
    "Jupiter": "599",
    "Saturn": "699",
    "Uranus": "799",  # step 40
    "Neptune": "899",
}

# Each window covers one day, starting in the evening in Montevideo (UTC−3)
WINDOWS_UTC = [
    ("2026-12-10 21:00", "2026-12-11 21:00"),  # summer
    ("2027-06-20 21:00", "2027-06-21 21:00"),  # winter
]

# Horizons marks each row: r = rise, t = transit, s = set
EVENT_TYPES = {"r": "rise", "t": "transit", "s": "set"}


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
        "QUANTITIES": "'4'",  # apparent azimuth and elevation
        "APPARENT": "'REFRACTED'",  # rise and set include refraction
        # Only rise, transit and set rows, using the "true visual horizon":
        # the top edge of the Sun and the Moon, the center of the planets
        "R_T_S_ONLY": "'TVH'",
        "ANG_FORMAT": "'DEG'",
        "CSV_FORMAT": "'YES'",
    }
    url = API_URL + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=60) as response:
        result = json.load(response)["result"]

    table = result[result.index("$$SOE") + 5 : result.index("$$EOE")]
    events = []
    for line in table.strip().splitlines():
        cells = [cell.strip() for cell in line.split(",")]
        # Columns: date, (solar presence), event mark, azimuth, elevation
        mark = cells[2]
        if mark not in EVENT_TYPES:
            continue  # other marks (like "e" for the highest point) are not used
        moment = datetime.strptime(cells[0], "%Y-%b-%d %H:%M")
        events.append({"type": EVENT_TYPES[mark], "utc": moment.strftime("%Y-%m-%dT%H:%M:00Z")})
    return events


def main():
    events = []
    for body, horizons_id in BODIES.items():
        for start, stop in WINDOWS_UTC:
            print(f"Asking Horizons for {body} from {start}...")
            found = query(horizons_id, start, stop)
            if not found:
                raise SystemExit(f"No events for {body} from {start}")
            events.extend({"body": body, **event} for event in found)

    data = {
        "meta": {
            "description": "Rise, transit and set times (UTC, whole minutes), from JPL Horizons",
            "source": "NASA/JPL Horizons API, https://ssd.jpl.nasa.gov/horizons/",
            "generatedBy": "scripts/reference/fetch_horizons_events.py",
            "site": {"latDeg": -34.91973, "lonDeg": -56.16687, "heightKm": 0.037},
            "horizon": "true visual horizon with refraction (R_T_S_ONLY = TVH)",
        },
        "events": events,
    }
    OUTPUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(events)} events -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
