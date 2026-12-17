"""Download the orbits of the app's satellites from CelesTrak.

CelesTrak (https://celestrak.org) redistributes, for free, the orbital
elements the US Space Force publishes for every satellite. The app needs
them to compute where the ISS, Tiangong and Hubble are (see
src/astro/satellites.js). They are saved in the OMM format, as JSON, in
public/data/satellites.json.

Orbits change (the air slowly brakes the satellites, and the ISS fires its
engines now and then), so the elements must be recent. The GitHub Actions
workflow runs this script before every build, and every 6 hours on its own
(.github/workflows/deploy.yml), so the published app is never more than a
few hours behind. CelesTrak updates its data every 2 hours and asks not to
download the same data more often: this script makes one request per
satellite each time it runs, and never retries.

If CelesTrak does not answer, the file is left as it is (with the elements
from the last time), and the script says so without failing the build:
the app still works, only a little less precisely.

Only the Python standard library is used. From the repository root:

    python3 scripts/data/fetch_satellites.py
"""

import gzip
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "public" / "data" / "satellites.json"
GP_URL = "https://celestrak.org/NORAD/elements/gp.php?CATNR={catnr}&FORMAT=JSON"

# App id -> NORAD catalog number (chosen by Santiago in step 27)
SATELLITES = {
    "iss": 25544,  # International Space Station
    "tiangong": 48274,  # Chinese space station (its core module, Tianhe)
    "hubble": 20580,  # Hubble Space Telescope
}


def fetch(catnr):
    request = urllib.request.Request(
        GP_URL.format(catnr=catnr),
        headers={"Accept-Encoding": "gzip", "User-Agent": "astereon-build (GitHub Actions)"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        body = response.read()
        if response.headers.get("Content-Encoding") == "gzip":
            body = gzip.decompress(body)
    records = json.loads(body)
    if len(records) != 1 or records[0].get("NORAD_CAT_ID") != catnr:
        raise ValueError(f"unexpected answer for {catnr}")
    return records[0]


def build(records, fetched_utc):
    """The file the app loads: one entry per satellite, in the order above."""
    return {
        "meta": {
            "description": "Orbital elements (OMM, mean elements for SGP4) of the app's satellites",
            "source": "CelesTrak, https://celestrak.org (data from the US Space Force, space-track.org)",
            "url": GP_URL.replace("{catnr}", "<number>"),
            "fetchedUtc": fetched_utc,
            "generatedBy": "scripts/data/fetch_satellites.py",
        },
        "satellites": [
            {"id": app_id, "catnr": SATELLITES[app_id], "omm": records[app_id]} for app_id in SATELLITES
        ],
    }


def main():
    try:
        records = {app_id: fetch(catnr) for app_id, catnr in SATELLITES.items()}
    except Exception as error:  # network down, HTTP 403/5xx, unexpected data
        print(f"CelesTrak did not answer ({error}); keeping {OUTPUT.relative_to(ROOT)} as it is")
        return 0
    fetched = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    OUTPUT.write_text(json.dumps(build(records, fetched), indent=2) + "\n", encoding="utf-8")
    epochs = ", ".join(f"{app_id} {record['EPOCH'][:16]}" for app_id, record in records.items())
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {epochs}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
