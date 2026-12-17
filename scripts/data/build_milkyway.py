"""Build public/data/milkyway.png, a map of the Milky Way, from d3-celestial (step 47).

d3-celestial's mw.json outlines the Milky Way in 5 brightness steps
("ol1", the faint outer edge, to "ol5", the brightest clouds), as
polygons on the sky in J2000 coordinates. Drawing thousands of polygon
points on every frame would be slow on a phone, so this script turns them
into a picture of the whole sky instead: an equirectangular map, where
each pixel is a direction (right ascension across, declination down) and
its value says how bright the Milky Way is there. The app reads the
value under each point of the screen (see src/render/milkyWay.js).

The map has two channels:
- red: how many of the 5 outlines contain the pixel (0 to 5), times 51.
  Edges are smooth: a pixel half inside an outline counts half.
- green: the same, blurred by about 0.9° on the sky (a Gaussian), for the
  soft glow. Across, the blur is wider near the poles, where one degree of
  right ascension is shorter on the sky.

Source (by Olaf Frohn, d3-celestial, BSD-3-Clause): mw.json, which
d3-celestial credits to the "Milky Way Outline Catalog" by Jose R. Vieira
(skymap.com). Its page no longer exists (checked on 16/12/2026), so its own
terms could not be read.

Usage (from the repository root):
    python3 scripts/data/build_milkyway.py

Only the Python standard library is used.
"""

import hashlib
import json
import math
import struct
import urllib.request
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE_DIR = ROOT / "scripts" / ".cache"
OUTPUT = ROOT / "public" / "data" / "milkyway.png"

# Same d3-celestial commit as the star names and the constellations.
COMMIT = "e4e84411d74bddf2e49af0655851d617f817593c"
SOURCE = {
    "name": "d3-celestial mw.json",
    "url": f"https://raw.githubusercontent.com/ofrohn/d3-celestial/{COMMIT}/data/mw.json",
    "sha256": "aee221a7a0e879418e685de00c3e68fbdfac5667c0a8aab74929ef9cf4aab4fb",
    "file": "d3-celestial-mw.json",
}

WIDTH = 1024  # 0.35° per pixel
HEIGHT = 512
SUBROWS = 4  # each pixel row is filled as 4 thinner rows, for smooth edges
LEVELS = 5
BLUR_SIGMA_DEG = 0.9
MAX_BLUR_SIGMA_PX = 40  # near the poles (there is no Milky Way there anyway)


def download(source):
    """Download the source once into the cache and verify its checksum."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    path = CACHE_DIR / source["file"]
    if not path.exists():
        print(f"Downloading {source['name']}...")
        urllib.request.urlretrieve(source["url"], path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != source["sha256"]:
        path.unlink()
        raise SystemExit(f"Checksum mismatch for {source['name']}: got {digest}")
    return json.loads(path.read_text(encoding="utf-8"))


def ring_edges(ring):
    """
    Edges of one outline in map pixels, repeated one turn of the sky to each
    side (so outlines that cross 0h of right ascension are complete).

    d3-celestial gives right ascension in degrees from -180 to 180; it is
    "unwrapped" first so that consecutive points never jump by a whole turn.
    The two outer edges of the band go all around the sky: they are closed
    through the north pole. Both get closed the same way, so with even-odd
    filling the region between them (the band) is what stays filled.
    """
    points = []
    offset = 0.0
    previous = None
    for lon, lat in ring:
        x = lon + offset
        if previous is not None:
            while x - previous > 180:
                offset -= 360
                x -= 360
            while x - previous < -180:
                offset += 360
                x += 360
        points.append((x, lat))
        previous = x
    closing = points[0][0] - points[-1][0]
    closing -= 360 * round(closing / 360)
    total = points[-1][0] - points[0][0] + closing
    if abs(total) > 180:  # goes all around the sky
        points.append((points[0][0] + total, points[0][1]))
        points.append((points[-1][0], 90.0))
        points.append((points[0][0], 90.0))
    edges = []
    for turn in range(-2, 3):
        shifted = [((x + 360 * turn) / 360 * WIDTH, (90 - lat) / 180 * HEIGHT) for x, lat in points]
        edges.extend(zip(shifted, shifted[1:] + shifted[:1]))
    return edges


def fill_even_odd(edges):
    """How much of each pixel the outlines cover (0 to 1), with even-odd filling."""
    rows = HEIGHT * SUBROWS
    crossings = [[] for _ in range(rows)]
    for (x1, y1), (x2, y2) in edges:
        if y1 == y2:
            continue
        top, bottom = (y1, y2) if y1 < y2 else (y2, y1)
        # Sub-rows whose middle (r + 0.5) / SUBROWS is in [top, bottom)
        first = max(0, math.ceil(top * SUBROWS - 0.5))
        last = min(rows - 1, math.ceil(bottom * SUBROWS - 0.5) - 1)
        slope = (x2 - x1) / (y2 - y1)
        for r in range(first, last + 1):
            y = (r + 0.5) / SUBROWS
            crossings[r].append(x1 + (y - y1) * slope)

    cover = [0.0] * (WIDTH * HEIGHT)
    share = 1 / SUBROWS
    for r, xs in enumerate(crossings):
        if not xs:
            continue
        xs.sort()
        base = (r // SUBROWS) * WIDTH
        for a, b in zip(xs[0::2], xs[1::2]):
            a = max(a, 0.0)
            b = min(b, float(WIDTH))
            if b <= a:
                continue
            left = int(a)
            right = int(b) if b < WIDTH else WIDTH - 1
            if left == right:
                cover[base + left] += (b - a) * share
                continue
            cover[base + left] += (left + 1 - a) * share
            for column in range(left + 1, right):
                cover[base + column] += share
            cover[base + right] += (b - right) * share
    return cover


def gaussian(sigma):
    radius = max(1, math.ceil(3 * sigma))
    weights = [math.exp(-(i * i) / (2 * sigma * sigma)) for i in range(-radius, radius + 1)]
    total = sum(weights)
    return radius, [w / total for w in weights]


def blur(values):
    """Gaussian blur of BLUR_SIGMA_DEG on the sky: across with wrap-around, down with clamping."""
    deg_per_px = 360 / WIDTH
    across = [0.0] * len(values)
    for row in range(HEIGHT):
        line = values[row * WIDTH : (row + 1) * WIDTH]
        if not any(line):
            continue
        dec = 90 - (row + 0.5) * 180 / HEIGHT
        sigma = min(MAX_BLUR_SIGMA_PX, BLUR_SIGMA_DEG / deg_per_px / max(math.cos(math.radians(dec)), 1e-3))
        radius, weights = gaussian(sigma)
        for column in range(WIDTH):
            total = 0.0
            for i, w in enumerate(weights):
                total += line[(column + i - radius) % WIDTH] * w
            across[row * WIDTH + column] = total
    radius, weights = gaussian(BLUR_SIGMA_DEG / deg_per_px)
    out = [0.0] * len(values)
    for row in range(HEIGHT):
        for i, w in enumerate(weights):
            source = min(HEIGHT - 1, max(0, row + i - radius)) * WIDTH
            if not w:
                continue
            target = row * WIDTH
            for column in range(WIDTH):
                value = across[source + column]
                if value:
                    out[target + column] += value * w
    return out


def to_byte(value):
    return max(0, min(255, round(value / LEVELS * 255)))


def png(width, height, pixels, text):
    """An 8-bit RGB PNG, each row with the filter that compresses it best (Sub, Up or Paeth)."""

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    def paeth(a, b, c):
        p = a + b - c
        pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
        return a if pa <= pb and pa <= pc else b if pb <= pc else c

    stride = width * 3
    raw = bytearray()
    previous = bytes(stride)
    for row in range(height):
        line = pixels[row * stride : (row + 1) * stride]
        options = []
        for kind in (1, 2, 4):
            out = bytearray(stride)
            for i in range(stride):
                a = line[i - 3] if i >= 3 else 0
                b = previous[i]
                c = previous[i - 3] if i >= 3 else 0
                predictor = a if kind == 1 else b if kind == 2 else paeth(a, b, c)
                out[i] = (line[i] - predictor) & 0xFF
            options.append((sum(v if v < 128 else 256 - v for v in out), kind, out))
        _, kind, out = min(options)
        raw.append(kind)
        raw.extend(out)
        previous = line
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    texts = b"".join(chunk(b"tEXt", key.encode("latin-1") + b"\0" + value.encode("latin-1")) for key, value in text.items())
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + texts
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )


def main():
    data = download(SOURCE)
    features = {feature["id"]: feature for feature in data["features"]}
    total = [0.0] * (WIDTH * HEIGHT)
    for level in range(1, LEVELS + 1):
        feature = features[f"ol{level}"]
        edges = []
        for polygon in feature["geometry"]["coordinates"]:
            for ring in polygon:
                edges.extend(ring_edges(ring))
        cover = fill_even_odd(edges)
        for i, value in enumerate(cover):
            total[i] += min(1.0, value)
        print(f"Level {level}: {len(edges) // 5} edges")
    soft = blur(total)

    pixels = bytearray(WIDTH * HEIGHT * 3)
    for i in range(WIDTH * HEIGHT):
        pixels[3 * i] = to_byte(total[i])
        pixels[3 * i + 1] = to_byte(soft[i])
    OUTPUT.write_bytes(
        png(
            WIDTH,
            HEIGHT,
            pixels,
            {
                "Title": "Milky Way map for Astereon (J2000, equirectangular; red: outline levels x51, green: blurred)",
                "Source": "d3-celestial mw.json by Olaf Frohn (https://github.com/ofrohn/d3-celestial), "
                "from the Milky Way Outline Catalog by Jose R. Vieira",
                "License": "BSD-3-Clause, Copyright (c) 2015, Olaf Frohn",
            },
        )
    )
    print(f"Wrote {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
