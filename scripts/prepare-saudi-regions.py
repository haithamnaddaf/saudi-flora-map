"""Project the Ministry of Economy and Planning's DataSaudi regions to the map.

Source: https://datasaudi.sa/topojson/SA_regions.json
Usage: python3 scripts/prepare-saudi-regions.py SA_regions.json public/data/saudi-regions.json
"""

import argparse
import hashlib
import json
from pathlib import Path


SOURCE_SHA256 = "b3d042720ef17b097b213a5185dcfc9062aed951cab15157d3c9481e464b3847"

# DataSaudi uses national statistical region codes; the application uses ISO 3166-2.
# Labels are interior mainland anchors in the existing overview coordinate system.
REGIONS = {
    1: ("SA-01", "الرياض", [420, 279]),
    2: ("SA-02", "مكة المكرمة", [306.3, 323]),
    3: ("SA-03", "المدينة المنورة", [271, 242]),
    4: ("SA-05", "القصيم", [359.3, 197.5]),
    5: ("SA-04", "الشرقية", [555, 322]),
    6: ("SA-14", "عسير", [352, 393]),
    7: ("SA-07", "تبوك", [201, 127]),
    8: ("SA-06", "حائل", [312, 161]),
    9: ("SA-08", "الحدود الشمالية", [356, 92]),
    10: ("SA-09", "جازان", [346, 459]),
    11: ("SA-10", "نجران", [442, 426]),
    12: ("SA-11", "الباحة", [314, 360]),
    13: ("SA-12", "الجوف", [248, 57]),
}


def project_arc(points, transform):
    """Decode a TopoJSON arc and project each source vertex once for both neighbours."""
    arc = []
    x = y = 0
    for lon, lat, *_ in points:
        if transform is not None:
            x += lon
            y += lat
            lon = x * transform["scale"][0] + transform["translate"][0]
            lat = y * transform["scale"][1] + transform["translate"][1]
        svg_x = 130 + (lon - 34.5) * 26
        svg_y = 10 + (32.5 - lat) * 29
        arc.append((svg_x, svg_y))
    return arc


def format_number(number):
    return f"{number:.3f}".rstrip("0").rstrip(".")


def ring_path(indices, arcs):
    coordinates = []
    for index in indices:
        arc = arcs[index] if index >= 0 else arcs[~index][::-1]
        if coordinates and coordinates[-1] != arc[0]:
            raise ValueError("Source arc endpoints do not meet")
        coordinates.extend(arc[1:] if coordinates else arc)
    if len(set(coordinates)) == 1:
        # The source contains 88 point-only outlines off Jazan; they have no area.
        return ""
    if len(set(coordinates)) < 3 or coordinates[0] != coordinates[-1]:
        raise ValueError("Invalid or unclosed source ring")
    points = (f"{format_number(x)},{format_number(y)}" for x, y in coordinates[:-1])
    return "M" + " ".join(points) + "Z"


def convert(data):
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA256:
        raise ValueError("Expected the pinned DataSaudi regions TopoJSON")
    topology = json.loads(data)
    collection = topology["objects"]["regions"]
    if topology["type"] != "Topology" or collection["type"] != "GeometryCollection":
        raise ValueError("Unexpected DataSaudi boundary structure")
    arcs = [project_arc(arc, topology.get("transform")) for arc in topology["arcs"]]
    regions = []
    for geometry in collection["geometries"]:
        code = geometry["properties"]["id"]
        iso, name, label = REGIONS[code]
        polygons = geometry["arcs"]
        if geometry["type"] == "Polygon":
            polygons = [polygons]
        elif geometry["type"] != "MultiPolygon":
            raise ValueError("Expected administrative polygons")
        path = "".join(ring_path(ring, arcs) for polygon in polygons for ring in polygon)
        regions.append({"id": iso, "name": name, "path": path, "label": label})
    if len(regions) != len(REGIONS) or {r["id"] for r in regions} != {r[0] for r in REGIONS.values()}:
        raise ValueError("Expected all thirteen administrative regions exactly once")
    return sorted(regions, key=lambda region: region["id"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = convert(args.source.read_bytes())
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
