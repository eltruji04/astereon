"""Download Moon phases from the US Naval Observatory, to check the app (step 31).

The USNO's public API gives the date and time (UT, to the minute) of every
new, first quarter, full and last quarter Moon. The answer is saved for the
test tests/astro/skyEvents.test.js. Only the Python standard library is used.
From the repository root:

    python3 scripts/reference/fetch_usno_moon_phases.py
"""

import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "tests" / "fixtures" / "usno-moon-phases.json"
URL = "https://aa.usno.navy.mil/api/moon/phases/date?date=2026-12-01&nump=60"


def main():
    with urllib.request.urlopen(URL, timeout=60) as response:
        data = json.load(response)
    phases = [
        {
            "phase": p["phase"],
            "utc": f"{p['year']:04d}-{p['month']:02d}-{p['day']:02d}T{p['time']}:00Z",
        }
        for p in data["phasedata"]
    ]
    result = {
        "meta": {
            "description": "Moon phases (UT, to the minute) from December 2026, from the US Naval Observatory",
            "source": "USNO Astronomical Applications API, " + URL,
            "generatedBy": "scripts/reference/fetch_usno_moon_phases.py",
        },
        "phases": phases,
    }
    OUTPUT.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(phases)} phases -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
