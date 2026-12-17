"""Generate reference sky positions with Astropy, to test the app's own math.

Astropy (https://www.astropy.org) is the standard astronomy library for
Python. It uses the IAU's official SOFA/ERFA algorithms, which include
effects the app leaves out (nutation, aberration, ...). The app must agree
with it within 0.1°.

Writes tests/fixtures/reference-positions.json, which the Vitest test
tests/astro/reference.test.js compares against on every `npm test`.
Run it again only if the stars or the dates below change.

Setup (once):
    python3 -m venv scripts/.venv
    scripts/.venv/bin/pip install -r scripts/requirements.txt

Usage (from the repository root):
    scripts/.venv/bin/python scripts/reference/make_reference_positions.py
"""

import json
from pathlib import Path

import astropy
import astropy.units as u
import erfa
from astropy.coordinates import AltAz, EarthLocation, SkyCoord
from astropy.time import Time
from astropy.utils import iers

ROOT = Path(__file__).resolve().parents[2]
STARS_FILE = ROOT / "public" / "data" / "stars.json"
OUTPUT = ROOT / "tests" / "fixtures" / "reference-positions.json"

# Same observing point as src/astro/location.js (FING, Montevideo)
FING = EarthLocation(lat=-34.91973 * u.deg, lon=-56.16687 * u.deg, height=37 * u.m)

# Bright stars spread over the whole sky, including ones that never rise
# (Polaris) and ones that never set (Acrux, Atria) from Montevideo.
STAR_IDS = [
    "sirius", "canopus", "arcturus", "rigil-kentaurus", "vega", "capella",
    "rigel", "procyon", "achernar", "betelgeuse", "hadar", "altair", "acrux",
    "aldebaran", "antares", "spica", "fomalhaut", "deneb", "mimosa",
    "regulus", "atria", "polaris",
]

# Moments in UTC. Montevideo is UTC−3.
DATES_UTC = [
    "2026-12-10T03:00:00",  # midnight in Montevideo, the step 7 example
    "2026-12-11T01:30:00",  # 22:30 in Montevideo
    "2027-06-21T02:00:00",  # winter night, 23:00 in Montevideo
    "2027-03-20T09:00:00",  # just before dawn, 06:00 in Montevideo
    "2030-09-15T00:00:00",  # a few years ahead: precession keeps growing
]

# Refraction conditions matching the Sæmundsson formula used by the app
PRESSURE_HPA = 1010
TEMPERATURE_C = 10


def main():
    # Future dates fall outside the Earth-rotation tables Astropy ships with.
    # The predicted values it falls back to differ by well under a second,
    # which is negligible here, so don't try to download newer tables.
    iers.conf.auto_download = False
    iers.conf.iers_degraded_accuracy = "warn"

    stars = {star["id"]: star for star in json.loads(STARS_FILE.read_text("utf-8"))["stars"]}
    missing = [star_id for star_id in STAR_IDS if star_id not in stars]
    if missing:
        raise SystemExit(f"Not in stars.json: {missing}")

    selected = [stars[star_id] for star_id in STAR_IDS]
    # Catalog positions are J2000.0; ICRS matches that frame to ~0.02",
    # far below what matters here.
    coords = SkyCoord(
        ra=[star["raHours"] for star in selected] * u.hourangle,
        dec=[star["decDeg"] for star in selected] * u.deg,
        frame="icrs",
    )

    sidereal = []
    positions = []
    for date_utc in DATES_UTC:
        time = Time(date_utc, scale="utc")
        sidereal.append(
            {
                "utc": date_utc + "Z",
                "lmstDeg": time.sidereal_time("mean", longitude=FING.lon).deg,
            }
        )

        geometric = coords.transform_to(AltAz(obstime=time, location=FING))
        apparent = coords.transform_to(
            AltAz(
                obstime=time,
                location=FING,
                pressure=PRESSURE_HPA * u.hPa,
                temperature=TEMPERATURE_C * u.deg_C,
                relative_humidity=0,
                obswl=0.55 * u.micron,
            )
        )
        for index, star in enumerate(selected):
            positions.append(
                {
                    "starId": star["id"],
                    "utc": date_utc + "Z",
                    "geometric": {
                        "altDeg": round(geometric[index].alt.deg, 6),
                        "azDeg": round(geometric[index].az.deg, 6),
                    },
                    "apparent": {
                        "altDeg": round(apparent[index].alt.deg, 6),
                        "azDeg": round(apparent[index].az.deg, 6),
                    },
                }
            )

    data = {
        "meta": {
            "description": "Reference positions from Astropy for the FING, Montevideo",
            "generatedBy": "scripts/reference/make_reference_positions.py",
            "astropy": astropy.__version__,
            "erfa": erfa.__version__,
            "location": {"latDeg": -34.91973, "lonDeg": -56.16687, "heightM": 37},
            "refraction": {
                "pressureHpa": PRESSURE_HPA,
                "temperatureC": TEMPERATURE_C,
                "wavelengthMicron": 0.55,
            },
            "azimuth": "degrees from north towards east",
        },
        "sidereal": sidereal,
        "positions": positions,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(positions)} positions and {len(sidereal)} sidereal times")
    print(f"  -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
