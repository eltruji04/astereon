"""Build the landscape seen from the Mirador Panorámico of the Intendencia de
Montevideo: the city seen from 80 m up, on the 22nd floor of the Palacio
Municipal (18 de Julio 1360).

From that height almost the whole city is below the horizon, so this scene
is not like the ramblas' (scripts/data/build_landscape.py), seen from the
street. It has:
- the buildings nearer than NEAR_3D_M, raised as blocks with their roofs,
  and the tall ones (at least TALL_M) up to BUILDINGS_MAX_M;
- the rest of the city as lights: a few warm dots on each other building's
  roof, and street lights along the main streets;
- the ground on a polar grid, with its height above sea level, out to
  RING_LAST_M: from up here the hills (the Cerro) and the river's horizon
  are part of the landscape.

Sources (in scripts/.cache/, outside git):
- OpenStreetMap through Overpass (© OpenStreetMap contributors, ODbL 1.0):
  osm-mirador-near.json (buildings to 2 km, parks, coast, main streets)
  and osm-mirador-far.json (buildings to 5 km). Asked again if missing.
- Copernicus DEM GLO-30 (licence "COP-DEM-GLO-30-F Global 30m Full, Free &
  Open"), the 1° tile S35 W057 from the public copy on AWS, fixed by its
  SHA-256 and downloaded if missing. It is a surface model: it includes
  buildings and trees. The ground is taken from it as the lowest value
  around each point (±1 cell, about 90 m), smoothed over 3 × 3 cells; a
  wider window cut the top of the Cerro. Its heights are above the EGM2008
  geoid, about sea level.

Output: public/data/landscape-mirador.json, in meters east (x) and north (y)
of the viewpoint, heights in meters above sea level. Drawn by
src/render/elevatedLandscape.js.

Usage (from the repository root, with NumPy, which the venv has for Astropy):
    scripts/.venv/bin/python scripts/data/build_mirador.py
"""

import hashlib
import json
import math
import struct
import urllib.parse
import urllib.request
import zlib
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "scripts" / ".cache"
OUTPUT = ROOT / "public" / "data" / "landscape-mirador.json"
HEADERS = {"User-Agent": "astereon/0.1 (https://github.com/eltruji04/astereon)"}
OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
OSM_NEAR = CACHE / "osm-mirador-near.json"
OSM_FAR = CACHE / "osm-mirador-far.json"
QUERY_CENTER = (-34.9057, -56.1850)

DEM_NAME = "Copernicus_DSM_COG_10_S35_00_W057_00_DEM"
DEM_URL = f"https://copernicus-dem-30m.s3.amazonaws.com/{DEM_NAME}/{DEM_NAME}.tif"
DEM_PATH = CACHE / "copernicus-dem" / f"{DEM_NAME}.tif"
DEM_SHA256 = "3167bd3c27948cb0b934c0683a2632e6b637faec7bb5712663b6c129d56081fd"

# The Intendencia's tower in OpenStreetMap: the viewpoint is its center
MIRADOR_WAY = 1119725354
# "A 80 m de altura", on the 22nd floor (Ministerio de Turismo, "Mirador
# Panorámico de Montevideo se renueva"); plus a person's eyes
MIRADOR_ABOVE_GROUND_M = 80
EYE_M = 1.6

FLOOR_M = 3.2
DEFAULT_LEVELS = {"apartments": 4, "house": 2, "university": 3}  # as in build_landscape.py
FALLBACK_LEVELS = 2
NEAR_3D_M = 1500  # nearer buildings are drawn in 3D
TALL_M = 70  # ...and taller ones too, wherever they are
BUILDINGS_MAX_M = 5000

# City lights: up to this many dots per building (one more every 400 m² of
# roof), each kept with this chance (a fixed formula, not real randomness)
LIGHTS_MAX = 4
LIGHT_AREA_M2 = 400
LIGHT_CHANCE = 0.45
STREET_LIGHT_STEP_M = 25

RING_FIRST_M = 8
RING_GROWTH = 1.035
RING_LAST_M = 30000
SECTOR_DEG = 0.5
PARKS_MAX_M = 3500
# Neighboring pieces of ground of the same kind are joined while their
# heights differ by less than this angle seen from the viewpoint
GROUND_TOLERANCE_DEG = 0.02
GROUND = {"water": 1, "green": 3}  # land (0) is stored too: it has a height

COPERNICUS_NOTICE = (
    "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH "
    "2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved"
)
COPERNICUS_DISCLAIMER = (
    "The organisations in charge of the Copernicus programme by law or by delegation do not incur any "
    "liability for any use of the Copernicus WorldDEM-30"
)


def overpass(query):
    body = urllib.parse.urlencode({"data": query}).encode()
    for url in OVERPASS_URLS:
        try:
            request = urllib.request.Request(url, data=body, headers=HEADERS)
            with urllib.request.urlopen(request, timeout=320) as response:
                return json.load(response)
        except Exception as error:  # busy server: try the next one
            print(f"  {url} failed: {error}")
    raise SystemExit("No Overpass server answered; try again later")


def osm_data():
    lat, lon = QUERY_CENTER
    c = f"{lat},{lon}"
    queries = {
        OSM_NEAR: f"""[out:json][timeout:300];(
  way(around:2000,{c})[building]; way(around:2000,{c})["building:part"]; relation(around:2000,{c})[building];
  way(around:3500,{c})[leisure~"^(park|pitch|garden)$"]; way(around:3500,{c})[natural=wood];
  way(around:12000,{c})[natural=coastline];
  way(around:3000,{c})[highway~"^(trunk|primary|primary_link|secondary|tertiary)$"];
);out tags geom;""",
        OSM_FAR: f"""[out:json][timeout:300];(
  way(around:5000,{c})[building]; way(around:5000,{c})["building:part"]; relation(around:5000,{c})[building];
);out tags geom;""",
    }
    answers = []
    for path, query in queries.items():
        if not path.exists():
            print(f"Asking Overpass for {path.name}…")
            path.write_text(json.dumps(overpass(query)))
        answers.append(json.loads(path.read_text()))
    elements = {}
    for answer in answers:
        for e in answer["elements"]:
            elements[(e["type"], e["id"])] = e
    return elements, answers[0]["osm3s"]["timestamp_osm_base"]


def read_dem():
    """The tile as a NumPy array: a tiled GeoTIFF, float32, Deflate with the floating-point predictor."""
    if not DEM_PATH.exists():
        print(f"Downloading {DEM_URL}…")
        DEM_PATH.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(DEM_URL, headers=HEADERS), timeout=600) as response:
            DEM_PATH.write_bytes(response.read())
    data = DEM_PATH.read_bytes()
    if hashlib.sha256(data).hexdigest() != DEM_SHA256:
        raise SystemExit(f"{DEM_PATH.name} is not the expected file (SHA-256 differs)")
    order = "<" if data[:2] == b"II" else ">"
    start = struct.unpack(order + "I", data[4:8])[0]
    count = struct.unpack(order + "H", data[start : start + 2])[0]
    sizes = {3: (2, "H"), 4: (4, "I"), 12: (8, "d")}
    tags = {}
    for i in range(count):
        entry = start + 2 + 12 * i
        tag, kind, n = struct.unpack(order + "HHI", data[entry : entry + 8])
        if kind not in sizes:
            continue
        size, code = sizes[kind]
        if size * n <= 4:
            raw = data[entry + 8 : entry + 8 + size * n]
        else:
            pointer = struct.unpack(order + "I", data[entry + 8 : entry + 12])[0]
            raw = data[pointer : pointer + size * n]
        tags[tag] = struct.unpack(order + code * n, raw)
    width, height = tags[256][0], tags[257][0]
    tile_w, tile_h = tags[322][0], tags[323][0]
    # 32-bit samples, Deflate (8), floating-point predictor (3)
    assert (tags[258][0], tags[259][0], tags[317][0]) == (32, 8, 3)
    across = (width + tile_w - 1) // tile_w
    grid = np.zeros((height, width), dtype=np.float32)
    for k, (offset, size) in enumerate(zip(tags[324], tags[325])):
        raw = np.frombuffer(zlib.decompress(data[offset : offset + size]), dtype=np.uint8)
        # The predictor: bytes differenced along each row (undone by a running
        # sum, mod 256), and each row stored as 4 planes, most significant byte first
        raw = np.cumsum(raw.reshape(tile_h, tile_w * 4), axis=1, dtype=np.uint8)
        tile = raw.reshape(tile_h, 4, tile_w).transpose(0, 2, 1).copy().view(">f4").reshape(tile_h, tile_w)
        row, col = divmod(k, across)
        y0, x0 = row * tile_h, col * tile_w
        grid[y0 : y0 + tile_h, x0 : x0 + tile_w] = tile[: height - y0, : width - x0]
    scale, tie = tags[33550], tags[33922]
    return grid, {"lon0": tie[3], "lat0": tie[4], "dlon": scale[0], "dlat": scale[1]}


def ground_model(surface):
    """Ground from the surface model: the lowest value within ±1 cell, then a 3 × 3 mean."""
    low = sliding_window_view(np.pad(surface, 1, mode="edge"), (3, 3)).min(axis=(2, 3))
    return sliding_window_view(np.pad(low, 1, mode="edge"), (3, 3)).mean(axis=(2, 3)).astype(np.float32)


def number(text):
    try:
        return float(str(text).replace("m", "").strip())
    except (TypeError, ValueError):
        return None


def pseudo_random(x, y, seed):
    """Always the same number in [0, 1) for the same inputs."""
    s = math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453
    return s - math.floor(s)


def area_of(points):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))) / 2


def inside(polygon, x, y):
    result = False
    j = len(polygon) - 1
    for i in range(len(polygon)):
        xi, yi = polygon[i]
        xj, yj = polygon[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            result = not result
        j = i
    return result


def main():
    elements, osm_time = osm_data()
    surface, geo = read_dem()
    ground = ground_model(surface)

    tower = elements[("way", MIRADOR_WAY)]["geometry"][:-1]
    lat0 = sum(p["lat"] for p in tower) / len(tower)
    lon0 = sum(p["lon"] for p in tower) / len(tower)
    m_lat = 111_320.0
    m_lon = 111_320.0 * math.cos(math.radians(lat0))  # flat Earth is fine for a few km

    def xy(p):
        return ((p["lon"] - lon0) * m_lon, (p["lat"] - lat0) * m_lat)

    def height_at(grid, x, y):
        """Bilinear value of the grid at a point; 0 off the tile (only the river, south of 35° S)."""
        gx = (lon0 + x / m_lon - geo["lon0"]) / geo["dlon"] - 0.5
        gy = (geo["lat0"] - (lat0 + y / m_lat)) / geo["dlat"] - 0.5
        ix, iy = int(math.floor(gx)), int(math.floor(gy))
        if not (0 <= ix < grid.shape[1] - 1 and 0 <= iy < grid.shape[0] - 1):
            return 0.0
        fx, fy = gx - ix, gy - iy
        a = grid[iy : iy + 2, ix : ix + 2]
        return float(a[0, 0] * (1 - fx) * (1 - fy) + a[0, 1] * fx * (1 - fy) + a[1, 0] * (1 - fx) * fy + a[1, 1] * fx * fy)

    ground_m = height_at(ground, 0, 0)
    eye_m = ground_m + MIRADOR_ABOVE_GROUND_M + EYE_M

    # Buildings: in 3D (near or tall), or as lights on their roof
    buildings, lights = [], []
    for (kind, ident), e in sorted(elements.items()):
        tags = e.get("tags", {})
        if ("building" not in tags and "building:part" not in tags) or (kind, ident) == ("way", MIRADOR_WAY):
            continue
        if kind == "way":
            outlines = [e.get("geometry") or []]
        else:
            outlines = [m.get("geometry") or [] for m in e.get("members", []) if m.get("role") == "outer"]
        height = number(tags.get("height"))
        if height is None:
            levels = number(tags.get("building:levels"))
            if levels is None:
                levels = DEFAULT_LEVELS.get(tags.get("building"), FALLBACK_LEVELS)
            height = levels * FLOOR_M
        min_height = number(tags.get("min_height"))
        if min_height is None:
            min_level = number(tags.get("building:min_level"))
            min_height = min_level * FLOOR_M if min_level else 0
        for outline in outlines:
            if len(outline) < 4:
                continue
            points = [xy(p) for p in outline[:-1]]
            cx = sum(p[0] for p in points) / len(points)
            cy = sum(p[1] for p in points) / len(points)
            distance = math.hypot(cx, cy)
            if distance > BUILDINGS_MAX_M:
                continue
            base = height_at(ground, cx, cy)
            top = base + height
            if distance < NEAR_3D_M or height >= TALL_M:
                buildings.append(
                    {"b": round(base + min_height, 1), "h": round(top, 1), "p": [[round(x, 1), round(y, 1)] for x, y in points]}
                )
                continue
            count = min(LIGHTS_MAX, 1 + int(area_of(points) // LIGHT_AREA_M2))
            for n in range(count):
                if pseudo_random(cx, cy, n) > LIGHT_CHANCE:
                    continue
                px, py = points[int(pseudo_random(cy, cx, n) * len(points))]
                t = pseudo_random(cx + n, cy, 9) * 0.8
                lights += [round(cx + (px - cx) * t), round(cy + (py - cy) * t), round(top)]

    # Street lights along the main streets, a little above the ground
    street_lights = []
    for e in elements.values():
        if "highway" not in e.get("tags", {}):
            continue
        points = [xy(p) for p in e.get("geometry") or []]
        for a, b in zip(points, points[1:]):
            steps = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) // STREET_LIGHT_STEP_M))
            for i in range(steps):
                x = a[0] + (b[0] - a[0]) * i / steps
                y = a[1] + (b[1] - a[1]) * i / steps
                street_lights += [round(x), round(y), round(height_at(ground, x, y) + 6)]

    # Parks, for the ground's colors
    parks = []
    for e in elements.values():
        tags = e.get("tags", {})
        if tags.get("leisure") in ("park", "garden", "pitch") or tags.get("natural") == "wood":
            points = [xy(p) for p in e.get("geometry") or []]
            if len(points) >= 4:
                xs, ys = [p[0] for p in points], [p[1] for p in points]
                parks.append((min(xs), max(xs), min(ys), max(ys), points))

    def in_park(x, y):
        return any(x0 <= x <= x1 and y0 <= y <= y1 and inside(pts, x, y) for x0, x1, y0, y1, pts in parks)

    # The ground: rings × half-degree sectors, each with its kind and height.
    # The water is where the surface model is at sea level. Pieces of
    # the same kind in a ring are joined while their heights stay close.
    rings = [RING_FIRST_M]
    while rings[-1] < RING_LAST_M:
        rings.append(round(rings[-1] * RING_GROWTH, 1))
    sectors = int(360 / SECTOR_DEG)
    ground_runs = []
    for k in range(len(rings) - 1):
        r = (rings[k] + rings[k + 1]) / 2
        tolerance = max(0.2, r * math.tan(math.radians(GROUND_TOLERANCE_DEG)))
        cells = []
        for s in range(sectors):
            az = math.radians((s + 0.5) * SECTOR_DEG)
            x, y = r * math.sin(az), r * math.cos(az)
            if height_at(surface, x, y) <= 0.5:
                cells.append((GROUND["water"], 0.0))
            else:
                kind = GROUND["green"] if r < PARKS_MAX_M and in_park(x, y) else 0
                cells.append((kind, max(0.0, height_at(ground, x, y))))
        # Each piece as three whole numbers: its first sector, its kind and its
        # height in decimeters; it ends where the next one starts (the last at north)
        runs = []
        start = 0
        for s in range(1, sectors + 1):
            if s < sectors and cells[s][0] == cells[start][0] and abs(cells[s][1] - cells[start][1]) <= tolerance:
                continue
            heights = [h for _, h in cells[start:s]]
            runs += [start, cells[start][0], round(sum(heights) / len(heights) * 10)]
            start = s
        ground_runs.append(runs)

    out = {
        "meta": {
            "description": "The city seen from the Mirador Panorámico of the Intendencia de Montevideo, 80 m up. "
            "Coordinates in meters east (x) and north (y) of the viewpoint; heights in meters above sea level.",
            "sources": [
                {
                    "name": "OpenStreetMap",
                    "credit": "© OpenStreetMap contributors",
                    "license": "ODbL 1.0",
                    "url": "https://www.openstreetmap.org/copyright",
                    "timestamp": osm_time,
                },
                {
                    "name": "Copernicus DEM GLO-30",
                    "file": f"{DEM_NAME}.tif",
                    "sha256": DEM_SHA256,
                    "credit": COPERNICUS_NOTICE,
                    "disclaimer": COPERNICUS_DISCLAIMER,
                    "license": "Licence for Copernicus DEM instance COP-DEM-GLO-30-F Global 30m Full, Free & Open",
                    "url": "https://registry.opendata.aws/copernicus-dem/",
                },
            ],
            "built": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"),
        },
        "kind": "elevated",
        "viewpoint": {
            "latDeg": round(lat0, 6),
            "lonDeg": round(lon0, 6),
            "groundM": round(ground_m, 1),
            "eyeM": round(eye_m, 1),
        },
        "buildings": buildings,
        "lights": lights,
        "streetLights": street_lights,
        "rings": rings,
        "sectorDeg": SECTOR_DEG,
        "ground": ground_runs,
    }
    OUTPUT.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
    runs = sum(len(r) for r in ground_runs) // 3
    print(f"Viewpoint {lat0:.6f}, {lon0:.6f}: ground {ground_m:.1f} m, eyes {eye_m:.1f} m above sea level")
    print(f"{len(buildings)} buildings in 3D, {len(lights) // 3} city lights, {len(street_lights) // 3} street lights")
    print(f"{len(rings)} rings, {runs} pieces of ground; {OUTPUT.stat().st_size / 1e3:.0f} KB")


if __name__ == "__main__":
    main()
