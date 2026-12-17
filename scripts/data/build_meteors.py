"""Write public/data/meteors.json: the main meteor showers (step 31).

The values are copied by hand from the International Meteor Organization
(IMO) "2027 Meteor Shower Calendar", edited by Jürgen Rendtel, IMO INFO(3-26),
Table 5 "Working List of Visual Meteor Showers" (page 25):
https://www.imo.net/files/meteor-shower/cal2027.pdf

Only the showers with a zenithal hourly rate (ZHR) of 5 or more, or with
variable activity, are kept (17 of the 44 in the list). The maximum is
given as a solar longitude (λ⊙, equinox J2000.0): a position of the Earth
on its orbit, which falls on about the same date every year. The app finds
the exact moment from it (src/astro/skyEvents.js), so the table works for
any year; the ZHR is that of recent returns.

Spanish names: the usual ones in Spanish Wikipedia's "Lluvia de meteoros".
Only the Python standard library is used. From the repository root:

    python3 scripts/data/build_meteors.py
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "public" / "data" / "meteors.json"
SOURCE = "https://www.imo.net/files/meteor-shower/cal2027.pdf"

# id (IAU code), IAU number, Spanish and English names, activity (month, day) from and to,
# λ⊙ of the maximum (degrees, J2000.0), radiant RA and Dec (degrees), V∞ (km/s),
# population index r, ZHR (None = variable)
SHOWERS = [
    ("QUA", 10, "Cuadrántidas", "Quadrantids", (12, 28), (1, 12), 283.15, 230, 49, 41, 2.1, 80),
    ("ACE", 102, "α-Centáuridas", "α-Centaurids", (1, 31), (2, 20), 319.4, 211, -58, 58, 2.0, 6),
    ("LYR", 6, "Líridas", "April Lyrids", (4, 14), (4, 30), 32.32, 271, 34, 49, 2.1, 18),
    ("PPU", 137, "π-Púppidas", "π-Puppids", (4, 15), (4, 28), 33.5, 110, -45, 18, 2.0, None),
    ("ETA", 31, "η-Acuáridas", "η-Aquariids", (4, 19), (5, 28), 45.5, 338, -1, 66, 2.4, 50),
    ("CAP", 1, "α-Capricórnidas", "α-Capricornids", (7, 3), (8, 15), 128, 307, -10, 23, 2.5, 5),
    ("SDA", 5, "δ-Acuáridas del Sur", "Southern δ-Aquariids", (7, 12), (8, 23), 128, 340, -16, 41, 2.5, 25),
    ("PER", 7, "Perseidas", "Perseids", (7, 17), (8, 24), 140.0, 48, 58, 59, 2.2, 110),
    ("ORI", 8, "Oriónidas", "Orionids", (10, 2), (11, 7), 208, 95, 16, 66, 2.5, 20),
    ("STA", 2, "Táuridas del Sur", "Southern Taurids", (9, 20), (11, 20), 223, 52, 15, 27, 2.3, 7),
    ("NTA", 17, "Táuridas del Norte", "Northern Taurids", (10, 20), (12, 10), 230, 58, 22, 29, 2.3, 5),
    ("LEO", 13, "Leónidas", "Leonids", (11, 6), (11, 30), 235.27, 152, 22, 71, 2.5, 15),
    ("PHO", 254, "Fenícidas", "Phoenicids", (11, 20), (12, 5), 249.5, 8, -27, 15, 2.8, None),
    ("PUP", 301, "Púppidas-Vélidas", "Puppid-Velids", (12, 1), (12, 15), 255, 123, -45, 44, 2.9, 10),
    ("HYD", 16, "σ-Hídridas", "σ-Hydrids", (12, 3), (12, 20), 257, 125, 2, 58, 3.0, 7),
    ("GEM", 4, "Gemínidas", "Geminids", (12, 4), (12, 20), 262.2, 112, 33, 35, 2.6, 150),
    ("URS", 15, "Úrsidas", "Ursids", (12, 17), (12, 26), 270.7, 217, 76, 33, 2.8, 10),
]


def main():
    showers = [
        {
            "id": code.lower(),
            "iau": f"{number:03d} {code}",
            "name": {"es": es, "en": en},
            "active": {"from": list(start), "to": list(end)},
            "peakSolarLonDeg": lon,
            "radiant": {"raDeg": ra, "decDeg": dec},
            "speedKmS": speed,
            "populationIndex": r,
            "zhr": zhr,
        }
        for code, number, es, en, start, end, lon, ra, dec, speed, r, zhr in SHOWERS
    ]
    data = {
        "meta": {
            "description": "Main meteor showers: activity, maximum (solar longitude, J2000.0), radiant, speed, ZHR",
            "source": "International Meteor Organization, 2027 Meteor Shower Calendar (J. Rendtel, ed.), "
            "IMO INFO(3-26), Table 5: " + SOURCE,
            "notes": "ZHR null = variable activity. Puppid-Velids: the maximum is only a reference date for "
            "the radiant. ZHR = meteors per hour for an ideal observer, limiting magnitude +6.5, radiant overhead.",
            "generatedBy": "scripts/data/build_meteors.py",
        },
        "showers": showers,
    }
    OUTPUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(showers)} showers -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
