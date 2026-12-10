"""Build the 3D landscape of the Rambla del Parque Rodó, with the Facultad
de Ingeniería behind, from OpenStreetMap data (step 20).

The viewpoint is on the Rambla Wilson, at the point closest to the
Facultad. Around it, OpenStreetMap gives:
- each building's outline and number of floors (the app raises them as
  blocks: floors × FLOOR_HEIGHT_M);
- the Parque Rodó and other green areas, the main streets, and the coast.

The app draws all this once as a 360° panorama (src/render/landscape3d.js).
This script prepares it in the viewpoint's own coordinates: meters east (x)
and north (y) of the viewpoint, so the app does not need any map math.

The ground (water, sand, green, streets) is stored on a "polar grid":
rings around the viewpoint, each 8% farther than the previous one, cut in
half-degree sectors (finer near the viewpoint). Each piece gets one kind of ground. This way nothing
surrounds the viewpoint (we stand on the rambla itself), and pieces close
to us are small while far ones are big, like on screen.

Trees: OpenStreetMap does not list each tree in the park, so they are
placed on a grid with a little random-looking shift and height (always the
same result: a fixed formula, not real randomness). A stylized choice.

Output: public/data/landscape-fing.json. Data © OpenStreetMap contributors,
ODbL 1.0. Only the Python standard library is used. Run it again only to
update the data (from the repository root):

    python3 scripts/build_landscape.py
    python3 scripts/build_landscape.py --osm saved.json   # reuse a saved answer
"""

import json
import math
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "data" / "landscape-fing.json"
HEADERS = {"User-Agent": "astereon/0.1 (https://github.com/eltruji04/astereon)"}
# Public Overpass API servers (OpenStreetMap queries); the first that answers is used
OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]

# The sky is computed at the FING geodetic point (src/astro/location.js).
# The landscape is seen from the Rambla Wilson, about 300 m away: for the
# sky that difference is far below anything visible.
SKY_POINT = (-34.91973, -56.16687)
# The Facultad's 8-floor tower: the viewpoint is the rambla point closest to it
FING_TOWER_WAY = 466983858
# The Facultad's overall outline: its parts (tower, wings) are used instead
FING_OUTLINE_WAY = 37355537

BUILDING_RADIUS_M = 900  # farther buildings are too small to matter
MIN_APPARENT_DEG = 0.4  # ...and so are nearer ones lower than this angle
FLOOR_HEIGHT_M = 3.2
# Floors assumed when OpenStreetMap does not say
DEFAULT_LEVELS = {"apartments": 4, "university": 3, "house": 2}
FALLBACK_LEVELS = 2

TREE_GRID_M = 20  # one tree (at most) every 20 m in parks
# Trees are left out of the line of sight to the Facultad (between us and
# it, within this margin of its sides), so it can be seen: a design choice
TREE_CLEAR_MARGIN_DEG = 1.5

# The machine room on the roof of the Facultad's tall block (seen in photos;
# not in OpenStreetMap): its size and height, centered on the block
FING_ROOF_ROOM_M = (14, 9, 6.4)
TREE_HEIGHT_M = (9, 14)
TREE_DISTANCE_M = (40, 500)  # none on the rambla itself, none too far to see

ROAD_WIDTH_M = {"trunk": 16, "primary": 16, "primary_link": 8, "secondary": 11, "tertiary": 8}
SAND_WIDTH_M = 45  # beach strip before the water, where the water is near
NEAR_SAND_M = 250

RING_FIRST_M = 12  # the ground nearer than this is out of view
RING_GROWTH = 1.08
# Near the viewpoint each piece of ground looks big on screen: there the
# grid is finer, so street and beach edges do not look like stairs
NEAR_M = 300
NEAR_RING_GROWTH = 1.04
NEAR_SECTOR_DEG = 0.25
RING_LAST_M = 8000
SECTOR_DEG = 0.5
GROUND = {"water": 1, "sand": 2, "green": 3, "road": 4}  # land (0) is not stored

QUERY = f"""
[out:json][timeout:180];
(
  way(around:300,{SKY_POINT[0]},{SKY_POINT[1]})[highway][name="Rambla Wilson"];
  way(id:{FING_TOWER_WAY});
  way(around:1500,{SKY_POINT[0]},{SKY_POINT[1]})[building];
  way(around:1500,{SKY_POINT[0]},{SKY_POINT[1]})["building:part"];
  way(around:1200,{SKY_POINT[0]},{SKY_POINT[1]})[leisure~"^(park|pitch|garden)$"];
  way(around:1200,{SKY_POINT[0]},{SKY_POINT[1]})[natural=wood];
  way(around:2500,{SKY_POINT[0]},{SKY_POINT[1]})[natural=coastline];
  way(around:1000,{SKY_POINT[0]},{SKY_POINT[1]})[highway~"^(trunk|primary|primary_link|secondary|tertiary)$"];
);
out tags geom;
"""


def fetch_osm():
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    for url in OVERPASS_URLS:
        try:
            request = urllib.request.Request(url, data=body, headers=HEADERS)
            with urllib.request.urlopen(request, timeout=240) as response:
                return json.load(response)
        except Exception as error:  # busy server: try the next one
            print(f"  {url} failed: {error}")
    raise SystemExit("No Overpass server answered; try again later")


class LocalFrame:
    """Meters east (x) and north (y) of a point; flat Earth is fine for a few km."""

    def __init__(self, lat, lon):
        self.lat, self.lon = lat, lon
        self.m_per_deg_lon = 111_320 * math.cos(math.radians(lat))

    def xy(self, lat, lon):
        return ((lon - self.lon) * self.m_per_deg_lon, (lat - self.lat) * 111_320)

    def latlon(self, x, y):
        return (self.lat + y / 111_320, self.lon + x / self.m_per_deg_lon)


def closest_point(polylines, target):
    """Closest point to target on a set of polylines (all in meters)."""
    best, best_d = None, math.inf
    for line in polylines:
        for a, b in zip(line, line[1:]):
            point = nearest_on_segment(target, a, b)
            d = math.dist(point, target)
            if d < best_d:
                best, best_d = point, d
    return best


def nearest_on_segment(p, a, b):
    (px, py), (ax, ay), (bx, by) = p, a, b
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1)))
    return (ax + t * dx, ay + t * dy)


def inside(polygon, x, y):
    """Ray casting: is the point inside the polygon?"""
    result = False
    for (ax, ay), (bx, by) in zip(polygon, polygon[1:] + polygon[:1]):
        if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
            result = not result
    return result


def box(points):
    """Bounding box (x0, y0, x1, y1): a quick first check before the exact ones."""
    xs, ys = [x for x, _ in points], [y for _, y in points]
    return min(xs), min(ys), max(xs), max(ys)


def levels_of(tags):
    try:
        return float(tags["building:levels"]) + float(tags.get("roof:levels", 0))
    except (KeyError, ValueError):
        return DEFAULT_LEVELS.get(tags.get("building"), FALLBACK_LEVELS)


def pseudo_random(x, y, seed):
    """A number from 0 to 1 that looks random but is always the same for the same spot."""
    value = math.sin(x * seed[0] + y * seed[1]) * seed[2]
    return value - math.floor(value)


def water_stretches(coast, az_deg, far_m):
    """
    Stretches of water along a ray from the viewpoint, as (from, to) in meters.

    We stand on land, so the first coastline crossing goes into the water,
    the second back onto land (the other side of a bay, like Punta
    Carretas), the third into the water again, and so on.
    """
    crossings = coast_crossings(coast, az_deg)
    stretches = []
    for i in range(0, len(crossings), 2):
        end = crossings[i + 1] if i + 1 < len(crossings) else far_m
        stretches.append((crossings[i], end))
    return stretches


def coast_crossings(coast, az_deg):
    """Distances along a ray from the viewpoint where it crosses the coastline, nearest first."""
    dx, dy = math.sin(math.radians(az_deg)), math.cos(math.radians(az_deg))
    hits = []
    for line in coast:
        for (ax, ay), (bx, by) in zip(line, line[1:]):
            ex, ey = bx - ax, by - ay
            den = dx * ey - dy * ex
            if abs(den) < 1e-9:
                continue
            t = (ax * ey - ay * ex) / den
            u = (ax * dy - ay * dx) / den
            # The same crossing can show up twice where two coastline pieces meet
            if t > 0 and 0 <= u <= 1 and not any(abs(t - h) < 0.5 for h in hits):
                hits.append(t)
    return sorted(hits)


def main():
    if len(sys.argv) >= 3 and sys.argv[1] == "--osm":
        # One or more saved Overpass answers, merged
        elements = []
        for path in sys.argv[2:]:
            elements += json.loads(Path(path).read_text(encoding="utf-8"))["elements"]
        osm_time = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8")).get("osm3s", {}).get(
            "timestamp_osm_base", ""
        )
    else:
        print("Asking OpenStreetMap (Overpass API)...")
        data = fetch_osm()
        elements, osm_time = data["elements"], data.get("osm3s", {}).get("timestamp_osm_base", "")

    # Each element once (merged answers repeat some)
    unique = {}
    for e in elements:
        unique[(e["type"], e["id"])] = e
    elements = list(unique.values())

    frame = LocalFrame(*SKY_POINT)

    def raw(element):
        return [frame.xy(p["lat"], p["lon"]) for p in element.get("geometry") or []]

    rambla = [raw(e) for e in elements if e.get("tags", {}).get("name") == "Rambla Wilson"]
    tower = raw(next(e for e in elements if e["id"] == FING_TOWER_WAY))
    tower_center = (sum(x for x, _ in tower) / len(tower), sum(y for _, y in tower) / len(tower))
    vx, vy = closest_point(rambla, tower_center)
    view_lat, view_lon = frame.latlon(vx, vy)
    print(f"Viewpoint on the Rambla Wilson: {view_lat:.5f}, {view_lon:.5f}")

    def local(element):
        """Geometry in meters from the viewpoint, rounded to 10 cm."""
        return [(round(x - vx, 1), round(y - vy, 1)) for x, y in raw(element)]

    # The Facultad: its parts (tower, wings) and its other buildings are
    # marked, so the app can draw them in more detail
    fing_outline = local(next(e for e in elements if e["id"] == FING_OUTLINE_WAY))

    fing_cx = sum(x for x, _ in fing_outline) / len(fing_outline)
    fing_cy = sum(y for _, y in fing_outline) / len(fing_outline)

    def is_fing(tags, points):
        cx = sum(x for x, _ in points) / len(points)
        cy = sum(y for _, y in points) / len(points)
        # Its outline, its named buildings, and the unnamed university buildings next to it
        near = math.hypot(cx - fing_cx, cy - fing_cy) < 200
        return (
            inside(fing_outline, cx, cy)
            or "Facultad de Ingenier" in tags.get("name", "")
            or (tags.get("building") == "university" and near)
        )

    buildings, roads, greens, coast = [], [], [], []
    for e in elements:
        tags = e.get("tags", {})
        points = local(e)
        if len(points) < 2:
            continue
        nearest = min(math.hypot(x, y) for x, y in points)
        if "building" in tags or "building:part" in tags:
            if tags.get("building:part") == "roof" or e["id"] == FING_OUTLINE_WAY:
                continue
            height = levels_of(tags) * FLOOR_HEIGHT_M
            base = float(tags.get("min_level", 0)) * FLOOR_HEIGHT_M
            if nearest > BUILDING_RADIUS_M or math.degrees(math.atan2(height, nearest)) < MIN_APPARENT_DEG:
                continue
            if points[0] == points[-1]:
                points = points[:-1]
            building = {"h": round(height, 1), "b": base, "p": points}
            if is_fing(tags, points):
                building["fing"] = True
            buildings.append(building)
        elif tags.get("highway") in ROAD_WIDTH_M:
            roads.append((ROAD_WIDTH_M[tags["highway"]] / 2, points))
        elif tags.get("leisure") in ("park", "pitch", "garden") or tags.get("natural") == "wood":
            greens.append((tags.get("leisure") or "wood", points))
        elif tags.get("natural") == "coastline":
            coast.append(points)
    # Machine room on the roof of the tall block
    tower_local = local(next(e for e in elements if e["id"] == FING_TOWER_WAY))
    tower_top = next(b["h"] for b in buildings if b["p"] == tower_local[:-1] or b["p"] == tower_local)
    cx = sum(x for x, _ in tower_local) / len(tower_local)
    cy = sum(y for _, y in tower_local) / len(tower_local)
    w, d, h = FING_ROOF_ROOM_M
    buildings.append({
        "h": round(tower_top + h, 1),
        "b": tower_top,
        "p": [(round(cx - w / 2, 1), round(cy - d / 2, 1)), (round(cx + w / 2, 1), round(cy - d / 2, 1)),
              (round(cx + w / 2, 1), round(cy + d / 2, 1)), (round(cx - w / 2, 1), round(cy + d / 2, 1))],
        "fing": True,
    })
    fing_count = sum(1 for b in buildings if b.get("fing"))
    print(f"{len(buildings)} buildings ({fing_count} parts of the Facultad), {len(roads)} streets, {len(greens)} green areas")

    # Line of sight to the Facultad: its range of azimuths and its nearest distance
    fing_points = [p for b in buildings if b.get("fing") for p in b["p"]]
    fing_az = [math.degrees(math.atan2(x, y)) % 360 for x, y in fing_points]
    fing_from, fing_to = min(fing_az) - TREE_CLEAR_MARGIN_DEG, max(fing_az) + TREE_CLEAR_MARGIN_DEG
    fing_near = min(math.hypot(x, y) for x, y in fing_points)

    # Buildings near each tree spot, to keep trees off walls and roofs
    building_boxes = [(box(b["p"]), b["p"]) for b in buildings]

    def clear_of_buildings(x, y, height):
        """True if a tree here would not stand inside a building or touch one with its canopy."""
        reach = 0.42 * height + 2  # canopy half-width (as drawn) plus a little space
        for (x0, y0, x1, y1), points in building_boxes:
            if not (x0 - reach <= x <= x1 + reach and y0 - reach <= y <= y1 + reach):
                continue
            if inside(points, x, y):
                return False
            for a, b in zip(points, points[1:] + points[:1]):
                if math.dist(nearest_on_segment((x, y), a, b), (x, y)) < reach:
                    return False
        # The Facultad's courtyards count as the Facultad
        return not inside(fing_outline, x, y)

    def hides_fing(x, y):
        return fing_from <= math.degrees(math.atan2(x, y)) % 360 <= fing_to and math.hypot(x, y) < fing_near

    # Where there is water, seen along each half-degree
    sectors = int(360 / SECTOR_DEG)
    water = [water_stretches(coast, (i + 0.5) * SECTOR_DEG, math.inf) for i in range(sectors)]

    # Ground on the polar grid
    rings = [RING_FIRST_M]
    while rings[-1] < RING_LAST_M:
        growth = NEAR_RING_GROWTH if rings[-1] < NEAR_M else RING_GROWTH
        rings.append(round(rings[-1] * growth, 2))

    green_boxes = [(box(points), points) for _, points in greens]
    road_segments = [(a, b, half) for half, points in roads for a, b in zip(points, points[1:])]

    def ground_at(x, y, r, az_deg):
        stretches = water[int(az_deg / SECTOR_DEG) % sectors]
        if any(start <= r < end for start, end in stretches):
            return GROUND["water"]
        # A beach just before the nearest water, when it is close (Playa Ramírez)
        if stretches and stretches[0][0] < NEAR_SAND_M and stretches[0][0] - SAND_WIDTH_M <= r < stretches[0][0]:
            return GROUND["sand"]
        for a, b, half in road_segments:
            if min(a[0], b[0]) - half <= x <= max(a[0], b[0]) + half and min(a[1], b[1]) - half <= y <= max(a[1], b[1]) + half:
                if math.dist(nearest_on_segment((x, y), a, b), (x, y)) <= half:
                    return GROUND["road"]
        for (x0, y0, x1, y1), points in green_boxes:
            if x0 <= x <= x1 and y0 <= y <= y1 and inside(points, x, y):
                return GROUND["green"]
        return 0

    ground = []
    for k in range(len(rings) - 1):
        r = (rings[k] + rings[k + 1]) / 2
        step = NEAR_SECTOR_DEG if r < NEAR_M else SECTOR_DEG
        runs = []
        for i in range(int(360 / step)):
            az_deg = (i + 0.5) * step
            az = math.radians(az_deg)
            kind = ground_at(math.sin(az) * r, math.cos(az) * r, r, az_deg)
            if runs and runs[-1][2] == kind and runs[-1][1] == i:
                runs[-1][1] = i + 1
            else:
                runs.append([i, i + 1, kind])
        # Sector numbers become degrees
        ground.append([[a * step, b * step, kind] for a, b, kind in runs if kind])

    # Trees in parks and woods
    trees = []
    for kind, points in greens:
        if kind not in ("park", "wood"):
            continue
        x0, y0, x1, y1 = box(points)
        y = y0
        while y < y1:
            x = x0
            while x < x1:
                n1 = pseudo_random(x, y, (12.9898, 78.233, 43758.5453))
                n2 = pseudo_random(x, y, (39.346, 11.135, 24634.6345))
                tx, ty = x + (n1 - 0.5) * 14, y + (n2 - 0.5) * 14
                d = math.hypot(tx, ty)
                visible = TREE_DISTANCE_M[0] < d < TREE_DISTANCE_M[1] and n2 > 0.25
                low, high = TREE_HEIGHT_M
                height = low + (high - low) * n1
                if (
                    visible
                    and not hides_fing(tx, ty)
                    and inside(points, tx, ty)
                    and clear_of_buildings(tx, ty, height)
                ):
                    trees.append([round(tx, 1), round(ty, 1), round(height, 1)])
                x += TREE_GRID_M
            y += TREE_GRID_M
    print(f"{len(trees)} stylized trees (none in front of the Facultad, {fing_from:.0f}°–{fing_to:.0f}°)")

    result = {
        "meta": {
            "description": "3D landscape seen from the Rambla Wilson, in front of the Facultad de Ingeniería "
            "(Parque Rodó, Montevideo). Coordinates in meters east (x) and north (y) of the viewpoint.",
            "generatedBy": "scripts/build_landscape.py",
            "source": "OpenStreetMap, via the Overpass API",
            "osmTimestamp": osm_time,
            "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
            "license": "ODbL 1.0 (Open Database License): https://opendatacommons.org/licenses/odbl/1-0/",
            "attribution": "© OpenStreetMap contributors, https://www.openstreetmap.org/copyright",
            "viewpoint": {"latDeg": round(view_lat, 6), "lonDeg": round(view_lon, 6)},
            "assumptions": f"{FLOOR_HEIGHT_M} m per floor; floors from OpenStreetMap or {DEFAULT_LEVELS} "
            f"(others {FALLBACK_LEVELS}); stylized park trees {TREE_HEIGHT_M[0]}-{TREE_HEIGHT_M[1]} m; "
            "ground taken as flat",
            "fing": "buildings with fing: true are parts of the Facultad de Ingeniería; the machine room on "
            "its tall block is added from photos (not in OpenStreetMap)",
            "ground": "rings: distances in m; ground[k]: runs [fromAzDeg, toAzDeg, kind] between rings k and k+1; "
            "kinds: 1 water, 2 sand, 3 green, 4 street (land is not listed)",
        },
        "rings": rings,
        "ground": ground,
        "buildings": buildings,
        "trees": trees,
    }
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)} ({OUTPUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
