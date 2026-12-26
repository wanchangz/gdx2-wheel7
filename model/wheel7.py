"""Build the teaching turret in local coordinates, with the axle on Z."""

import argparse
from pathlib import Path
import math
from geometry import box, cylinder, tube, merge, rot_y, rot_z, T
from glb import encode

ROOT = Path(__file__).resolve().parents[1]
PACK = (0.088, 0.023, 0.055)  # axial, tangential, radial, in metres
STATIONS = 36
LAST_LOADED = 27
RADIUS = 0.400


def angle(station):
    return 220 - (station - 1) * 360 / STATIONS


def radial(vertices, degrees, radius=0, z=0):
    a = math.radians(degrees)
    return T(rot_z(vertices, degrees), radius * math.cos(a), radius * math.sin(a), z)


def arc_band(inner, outer, start, stop, z, thickness, pieces):
    radius = (inner + outer) / 2
    step = (stop - start) / pieces
    length = radius * math.radians(step) * 1.04
    return merge(
        *(
            radial(
                box(outer - inner, length, thickness),
                start + (i + 0.5) * step,
                radius,
                z,
            )
            for i in range(pieces)
        )
    )


def heating_strips(side):
    spans = ((322, 438), (448, 562))
    bands = [
        arc_band(0.422, 0.472, start, end, side * 0.006, 0.004, 20)
        for start, end in spans
    ]
    screws = []
    for start, end in spans:
        for i in (1, 2, 3):
            a = math.radians(start + (end - start) * i / 4)
            screws.append(
                cylinder(
                    0.0045,
                    0.008,
                    8,
                    0.447 * math.cos(a),
                    0.447 * math.sin(a),
                    side * 0.011,
                )
            )
    return merge(*bands, *screws)


def brace(p0, p1):
    dx, dy, dz = [b - a for a, b in zip(p0, p1)]
    beam = box(math.sqrt(dx * dx + dy * dy + dz * dz), 0.026, 0.026)
    beam = rot_y(beam, -math.degrees(math.atan2(dz, math.hypot(dx, dy))))
    beam = rot_z(beam, math.degrees(math.atan2(dy, dx)))
    return T(beam, *[(a + b) / 2 for a, b in zip(p0, p1)])


def yoke():
    items = [
        box(0.05, 0.78, 0.05, 0, 0.16, -0.26),
        box(0.044, 0.04, 0.40, 0, 0.56, -0.06),
        box(0.036, 0.11, 0.022, 0, 0.49, 0.108),
        box(0.036, 0.11, 0.022, 0, 0.49, -0.072),
    ]
    for tip in (228, 312):
        x = 0.505 * math.cos(math.radians(tip))
        y = 0.505 * math.sin(math.radians(tip))
        items.extend(
            [
                T(rot_z(box(0.036, 0.026, 0.40), tip), x, y, -0.06),
                brace((0, 0.30, -0.26), (x, y, -0.26)),
            ]
        )
    return merge(*items)


def make_parts(reference=False):
    """One mesh per selectable item. E16–E27 identify the original groups.

    The reference variant preserves the parent model's shapes. The default
    revises three schematic fits. Neither variant uses measured dimensions.
    """
    parts = []

    def add(group, vertices, finish, *, station=None, side=None, index=None):
        tag = group
        extras = dict(partId=group)
        if station is not None:
            tag += f"-S{station:02d}"
            extras.update(station=station, angle=angle(station))
        if side is not None:
            tag += "-F" if side > 0 else "-B"
            extras["side"] = side
        if index is not None:
            tag += f"-{index:02d}"
        parts.append((tag, vertices, finish, extras))

    # A common polygonal circle puts the hub shoulder against the two bores.
    hub_r, segments = (0.090, 32) if reference else (0.100, 64)
    root_width = 0.052 if reference else 0.0514
    head_offset = 0.090 if reference else 0.088
    add(
        "E16",
        merge(cylinder(hub_r, 0.15, segments), cylinder(0.038, 0.36, 16)),
        "housing_green",
    )
    for side in (1, -1):
        add(
            "E17",
            tube(0.34, 0.10, 0.012, 64, cz=side * 0.078),
            "housing_green",
            side=side,
        )

    axial, tan, rad = PACK
    center = 0.040
    seat = center - rad / 2
    face = center + rad / 2
    pocket = merge(
        *[box(0.11, 0.008, 0.078, 0.035, s * (tan / 2 + 0.0045), 0) for s in (-1, 1)],
        box(0.10, root_width, 0.144, -0.055, 0, 0),
        box(seat + 0.005, tan, 0.078, (seat - 0.005) / 2, 0, 0),
    )
    body = box(rad, tan, axial, center, 0, 0)
    mark = box(0.0003, tan * 0.56, axial * 0.28, face + 0.00015, -tan * 0.15, 0)
    strip = box(0.0003, tan * 0.10, axial, face + 0.00015, tan * 0.32, 0)
    for s in range(1, STATIONS + 1):
        add("E18", radial(pocket, angle(s), RADIUS), "alu", station=s)
        if s <= LAST_LOADED:
            for key, shape, mat in [
                ("E19", body, "pack_red"),
                ("E20", mark, "paper"),
                ("E21", strip, "brass"),
            ]:
                add(key, radial(shape, angle(s), RADIUS), mat, station=s)

    for side in (1, -1):
        for i in range(18):
            a = math.radians(angle(1) + 20 * i)
            head = cylinder(
                0.006,
                0.008,
                8,
                0.30 * math.cos(a),
                0.30 * math.sin(a),
                side * head_offset,
            )
            add("E22", head, "dark_steel", side=side, index=i + 1)

    # The iron subtends 270°. The centres of stations 1 and 27 are 260° apart.
    shoe = arc_band(0.402, 0.488, 315, 585, 0, 0.008, 64)
    sensor = radial(box(0.026, 0.016, 0.012), 48, 0.445, 0.008)
    add("E23", T(merge(shoe, sensor), 0, 0, 0.108), "dark_steel")
    add("E24", T(heating_strips(1), 0, 0, 0.108), "hot_iron")
    add("E25", T(shoe, 0, 0, -0.072), "dark_steel")
    add("E26", T(heating_strips(-1), 0, 0, -0.072), "hot_iron")
    add("E27", yoke(), "paint_dark")
    return parts


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "--reference", action="store_true", help="Build a separate comparison model"
    )
    args = cli.parse_args()
    parts = make_parts(args.reference)
    path = ROOT / "reference.glb" if args.reference else ROOT / "assets/wheel7.glb"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(encode(parts))
    print(
        f"{path.name} · {len(parts)} meshes · {sum(len(p[1]) // 3 for p in parts)} triangles"
    )
