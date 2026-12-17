"""Download parallaxes and temperatures from the ESA Gaia archive for the app's stars.

Step 41 shows, on every star's card, how far away it is (from the HYG
catalog) and how hot its surface is. This saves, for each star of
public/data/stars.json, what the Gaia archive has, so
tests/data/starFacts.test.js can compare:

- the Hipparcos parallax and its error (new reduction, van Leeuwen 2007,
  table public.hipparcos_newreduction): HYG's distances come from it, and
  its error tells from how far they stop being reliable;
- the Gaia DR3 parallax and its error, for the same star (cross-match
  gaiadr3.hipparcos2_best_neighbour): an independent measurement. Gaia is
  less precise for the brightest stars (G < 5), so it is a check, not the
  truth;
- the Gaia DR3 effective temperatures (teff_gspspec, from its spectra;
  teff_gspphot, from its photometry; and teff_esphs, made for hot O, B
  and A stars), where there are: to check the temperature the app computes.

The archive is queried with ADQL through its TAP service, in groups of 300
stars. Only the Python standard library is used. Run it again only if the
star list changes (from the repository root):

    python3 scripts/reference/fetch_gaia_stars.py

Credit: ESA/Gaia/DPAC (Gaia DR3, Gaia Collaboration, Vallenari et al. 2023)
and van Leeuwen (2007), "Validation of the new Hipparcos reduction".
"""

import json
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STARS = ROOT / "public" / "data" / "stars.json"
OUTPUT = ROOT / "tests" / "fixtures" / "gaia-stars.json"
TAP_URL = "https://gea.esac.esa.int/tap-server/tap/sync"
GROUP = 300


def tap(query):
    data = urllib.parse.urlencode(
        {"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "json", "QUERY": query}
    ).encode()
    request = urllib.request.Request(TAP_URL, data=data, headers={"User-Agent": "astereon-tests"})
    with urllib.request.urlopen(request, timeout=180) as response:
        result = json.load(response)
    columns = [column["name"] for column in result["metadata"]]
    return [dict(zip(columns, row)) for row in result["data"]]


def rounded(value, digits):
    return None if value is None else round(value, digits)


def main():
    stars = json.loads(STARS.read_text(encoding="utf-8"))["stars"]
    hips = [star["hip"] for star in stars if star["hip"]]
    out = {}
    for start in range(0, len(hips), GROUP):
        ids = ", ".join(str(hip) for hip in hips[start : start + GROUP])
        for row in tap(f"SELECT hip, plx, e_plx FROM public.hipparcos_newreduction WHERE hip IN ({ids})"):
            out[str(row["hip"])] = {"hipPlxMas": row["plx"], "hipPlxErrMas": row["e_plx"]}
        rows = tap(
            "SELECT n.original_ext_source_id AS hip, g.parallax, g.parallax_error, g.phot_g_mean_mag, "
            "a.teff_gspspec, a.teff_gspphot, a.teff_esphs "
            "FROM gaiadr3.hipparcos2_best_neighbour AS n "
            "JOIN gaiadr3.gaia_source AS g ON g.source_id = n.source_id "
            "LEFT JOIN gaiadr3.astrophysical_parameters AS a ON a.source_id = n.source_id "
            f"WHERE n.original_ext_source_id IN ({ids})"
        )
        for row in rows:
            out.setdefault(str(row["hip"]), {}).update(
                {
                    "gaiaPlxMas": rounded(row["parallax"], 3),
                    "gaiaPlxErrMas": rounded(row["parallax_error"], 3),
                    "gaiaGMag": rounded(row["phot_g_mean_mag"], 2),
                    "teffGspspecK": rounded(row["teff_gspspec"], 0),
                    "teffGspphotK": rounded(row["teff_gspphot"], 0),
                    "teffEsphsK": rounded(row["teff_esphs"], 0),
                }
            )
        print(f"{min(start + GROUP, len(hips))} / {len(hips)}")

    fixture = {
        "source": "ESA Gaia archive (TAP): public.hipparcos_newreduction and Gaia DR3",
        "url": TAP_URL,
        "retrieved": date.today().isoformat(),
        "credit": "ESA/Gaia/DPAC; van Leeuwen (2007)",
        "stars": dict(sorted(out.items(), key=lambda item: int(item[0]))),
    }
    OUTPUT.write_text(json.dumps(fixture, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {len(out)} stars -> {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
