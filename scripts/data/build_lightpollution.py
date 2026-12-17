"""Build public/data/lightpollution.png, how much city lights brighten the night sky (step 48).

Source: the New World Atlas of Artificial Night Sky Brightness (Falchi et
al. 2016). Its GeoTIFF gives, on a 30″ grid (about 900 m) from 85° N to
60° S, the zenith sky brightness that artificial light adds, in mcd/m²
(natural light from stars and the Milky Way is NOT included). It is 3 GB:
far too big for the app, which only needs one number for the place the
sky is seen from. This script averages it into blocks of BLOCK × BLOCK
pixels (0.1°, about 11 km) and stores, per block, one byte:

    0        the artificial light is less than 1 % of the natural sky
    1..255   1 + 25 · (log10(artificial / natural) + 2), rounded

so each step is 0.04 in log10 (0.1 mag/arcsec², which moves the naked-eye
limit by about 0.03 magnitudes), from 1 % of the natural sky up (the
brightest block, in a big city, is about 1,400 times it). With 0.05° and
50 steps per decade the file was 2 MB; this way it is about 0.5 MB, and
the app interpolates between blocks. The natural sky is taken as
22.0 mag/arcsec² (NATURAL_MAG_ARCSEC2; see src/astro/lightPollution.js,
which decodes the byte and must use the same constants).

The block value is the mean of the radiance (not of its logarithm), so a
block half city and half countryside reads as half the city's light.

Source and license:
    Falchi, F.; Cinzano, P.; Duriscoe, D.; Kyba, C. C. M.; Elvidge, C. D.;
    Baugh, K.; Portnov, B.; Rybnikova, N. A.; Furgoni, R. (2016):
    Supplement to: The New World Atlas of Artificial Night Sky Brightness.
    V. 1.1. GFZ Data Services. https://doi.org/10.5880/gfz.1.4.2016.001
    and the paper: Science Advances 2(6), e1600377,
    https://doi.org/10.1126/sciadv.1600377 (the data asks to cite both).
    License: CC BY-NC 4.0 since 13/11/2019 (stated on the GFZ page, which
    the zip's 2016 README names as the place where its terms change).

Get the data once (653 MB; the GeoTIFF inside is 3 GB):
    curl -fL -o scripts/.cache/World_Atlas_2015.zip \
        https://datapub.gfz.de/download/10.5880.GFZ.1.4.2016.001/World_Atlas_2015.zip
    unzip scripts/.cache/World_Atlas_2015.zip World_Atlas_2015.tif README.txt \
        -d scripts/.cache/world-atlas-2015

Usage (from the repository root, with NumPy, which the venv has for Astropy):
    scripts/.venv/bin/python scripts/data/build_lightpollution.py
"""

import hashlib
import json
import math
import struct
import zlib
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
ZIP = ROOT / "scripts" / ".cache" / "World_Atlas_2015.zip"
ZIP_SHA256 = "9c6a624427463c40717efbca7696e3c6bb0f332c26d1b039e7a91e0dbc831fbf"
TIFF = ROOT / "scripts" / ".cache" / "world-atlas-2015" / "World_Atlas_2015.tif"
OUTPUT = ROOT / "public" / "data" / "lightpollution.png"
FIXTURE = ROOT / "tests" / "fixtures" / "light-atlas-points.json"

# Places whose full-resolution value goes to the test fixture, to check
# that the 0.1° map reads about the same (tests/astro/lightPollution.test.js)
POINTS = [
    ("fing", "FING, Parque Rodó", -34.91973, -56.16687),
    ("plaza-independencia", "Plaza Independencia, Montevideo", -34.9066, -56.1999),
    ("pocitos", "Rambla de Pocitos", -34.90951, -56.14250),
    ("carrasco", "Carrasco", -34.885, -56.05),
    ("atlantida", "Atlántida", -34.77, -55.76),
    ("punta-del-diablo", "Punta del Diablo", -34.05, -53.55),
    ("durazno-campo", "Countryside, Durazno", -33.2, -56.0),
    ("buenos-aires", "Buenos Aires, Obelisco", -34.6037, -58.3816),
    ("madrid", "Madrid, Puerta del Sol", 40.4169, -3.7035),
]

# What the GeoTIFF's header says (checked by read_layout)
WIDTH, HEIGHT, TILE = 43200, 17406, 128
WEST_DEG, NORTH_DEG = -180.0, 85.0541668645001
STEP_DEG = 0.00833333  # 30″

BLOCK = 12  # 12 × 30″ = 0.1°
NATURAL_MAG_ARCSEC2 = 22.0
# Crumey (2014), MNRAS 442, 2600, section 1.3: mu = -2.5 log10(B) + 12.58, B in cd/m²
ZERO_POINT = 12.58
LOG_MIN = -2.0  # 1 % of the natural sky
PER_DECADE = 25


def natural_mcd():
    return 1000 * 10 ** ((ZERO_POINT - NATURAL_MAG_ARCSEC2) / 2.5)


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 22), b""):
            digest.update(block)
    return digest.hexdigest()


def read_layout(f):
    """The tags of the first image of a little-endian classic TIFF, checked against what this script expects."""
    if f.read(4) != b"II*\0":
        raise SystemExit("Not a little-endian classic TIFF")
    f.seek(struct.unpack("<I", f.read(4))[0])
    tags = {}
    for _ in range(struct.unpack("<H", f.read(2))[0]):
        tag, kind, count, value = struct.unpack("<HHII", f.read(12))
        tags[tag] = (kind, count, value)
    expected = {256: WIDTH, 257: HEIGHT, 258: 32, 259: 1, 322: TILE, 323: TILE, 339: 3}
    for tag, want in expected.items():
        if tags[tag][2] != want:
            raise SystemExit(f"Unexpected TIFF tag {tag}: {tags[tag][2]} (expected {want})")
    kind, count, offset = tags[324]  # tile offsets
    f.seek(offset)
    return np.frombuffer(f.read(4 * count), dtype="<u4")


def blocks():
    """Mean artificial brightness (mcd/m²) of each BLOCK × BLOCK block, row by row of tiles."""
    tiles_x = math.ceil(WIDTH / TILE)
    tiles_y = math.ceil(HEIGHT / TILE)
    out_w = WIDTH // BLOCK
    out_h = math.ceil(HEIGHT / BLOCK)
    sums = np.zeros((out_h, out_w), dtype=np.float64)
    counts = np.zeros(out_h, dtype=np.float64)
    with TIFF.open("rb") as f:
        offsets = read_layout(f)
        for ty in range(tiles_y):
            strip = np.empty((TILE, tiles_x * TILE), dtype=np.float32)
            for tx in range(tiles_x):
                f.seek(int(offsets[ty * tiles_x + tx]))
                tile = np.frombuffer(f.read(4 * TILE * TILE), dtype="<f4").reshape(TILE, TILE)
                strip[:, tx * TILE : (tx + 1) * TILE] = tile
            rows = min(TILE, HEIGHT - ty * TILE)
            strip = strip[:rows, :WIDTH]
            strip = np.where(np.isfinite(strip) & (strip > 0), strip, 0)  # no data (−3.4e38) and sea: no light
            col_sums = strip.reshape(rows, out_w, BLOCK).sum(axis=2)
            out_rows = (ty * TILE + np.arange(rows)) // BLOCK
            np.add.at(sums, out_rows, col_sums)
            np.add.at(counts, out_rows, 1)
            if ty % 20 == 0:
                print(f"  tile row {ty + 1} of {tiles_y}")
    return sums / (counts[:, None] * BLOCK)


def point_values():
    """The atlas's own value (one 30″ pixel) at each of POINTS."""
    tiles_x = math.ceil(WIDTH / TILE)
    out = []
    with TIFF.open("rb") as f:
        offsets = read_layout(f)
        for key, name, lat, lon in POINTS:
            col = int((lon - WEST_DEG) / STEP_DEG)
            row = int((NORTH_DEG - lat) / STEP_DEG)
            f.seek(int(offsets[(row // TILE) * tiles_x + col // TILE]) + 4 * ((row % TILE) * TILE + col % TILE))
            value = float(np.frombuffer(f.read(4), dtype="<f4")[0])
            out.append({"id": key, "name": name, "latDeg": lat, "lonDeg": lon, "artificialMcd": round(value, 4)})
    return out


def encode(artificial):
    ratio = artificial / natural_mcd()
    with np.errstate(divide="ignore"):
        log = np.log10(ratio)
    value = np.round(1 + PER_DECADE * (log - LOG_MIN))
    value = np.where(ratio < 10**LOG_MIN, 0, np.clip(value, 1, 255))
    return value.astype(np.uint8)


def png(pixels, text):
    """An 8-bit grayscale PNG, each row with the filter (Sub or Up) that compresses it best."""

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    height, width = pixels.shape
    rows = pixels.astype(np.int16)
    sub = (rows - np.pad(rows, ((0, 0), (1, 0)))[:, :-1]) & 0xFF
    up = (rows - np.pad(rows, ((1, 0), (0, 0)))[:-1, :]) & 0xFF
    cost = lambda a: np.where(a < 128, a, 256 - a).sum(axis=1)
    use_up = cost(up) < cost(sub)
    filtered = np.where(use_up[:, None], up, sub).astype(np.uint8)
    kinds = np.where(use_up, 2, 1).astype(np.uint8)[:, None]
    raw = np.hstack([kinds, filtered]).tobytes()
    header = struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)
    texts = b"".join(
        chunk(b"tEXt", key.encode("latin-1") + b"\0" + value.encode("latin-1")) for key, value in text.items()
    )
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + texts
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def main():
    if not TIFF.exists():
        raise SystemExit(f"Missing {TIFF.relative_to(ROOT)}: see this script's docstring")
    if ZIP.exists() and sha256(ZIP) != ZIP_SHA256:
        raise SystemExit("World_Atlas_2015.zip does not match its checksum")
    print("Averaging the atlas into blocks...")
    artificial = blocks()
    pixels = encode(artificial)
    south = NORTH_DEG - pixels.shape[0] * BLOCK * STEP_DEG
    OUTPUT.write_bytes(
        png(
            pixels,
            {
                "Title": "Artificial zenith sky brightness for Astereon: "
                f"0 = under 1% of a {NATURAL_MAG_ARCSEC2} mag/arcsec2 natural sky, "
                f"else 1 + {PER_DECADE}*(log10(artificial/natural) - ({LOG_MIN})); "
                f"{BLOCK * STEP_DEG:.5f} deg per pixel, west edge {WEST_DEG}, north edge {NORTH_DEG:.6f}, "
                f"south edge {south:.6f}",
                "Source": "Falchi et al. (2016), Supplement to: The New World Atlas of Artificial Night Sky "
                "Brightness, GFZ Data Services, https://doi.org/10.5880/gfz.1.4.2016.001; "
                "paper: Science Advances 2(6), e1600377, https://doi.org/10.1126/sciadv.1600377",
                "License": "CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/)",
            },
        )
    )
    FIXTURE.write_text(
        json.dumps(
            {
                "meta": {
                    "source": "Falchi et al. (2016), New World Atlas of Artificial Night Sky Brightness, "
                    "https://doi.org/10.5880/gfz.1.4.2016.001 (CC BY-NC 4.0)",
                    "note": "artificial zenith brightness in mcd/m2 of the single 30-arcsecond pixel at each place",
                    "naturalMcd": round(natural_mcd(), 5),
                },
                "points": point_values(),
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Wrote {OUTPUT.relative_to(ROOT)}: {pixels.shape[1]} x {pixels.shape[0]}, "
          f"{OUTPUT.stat().st_size:,} bytes; brightest block {artificial.max():.1f} mcd/m²")


if __name__ == "__main__":
    main()
