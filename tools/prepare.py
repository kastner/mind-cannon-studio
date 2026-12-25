"""Extract the tested Mind Cannon surfaces and artwork for the offline studio.

Run once from a checkout with the original Moonvine build environment and v2
source. The browser uses just the compact resulting assets, in millimetres.
"""

import argparse
import json
import struct
import sys
from pathlib import Path

import numpy as np
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient

STUDIO = Path(__file__).resolve().parents[1]
MIND = STUDIO.parent / "mind-cannon"
sys.dont_write_bytecode = True
sys.path.insert(0, str(MIND))
import spirit_bear as bear

b = bear.b


def details():
    # Same recessed lettering, uncoloured toes and coloured paw pads as
    # spirit_bear.create(). Keep the engraving cutter separate from the inlay.
    def scaled(art, factor):
        return bear.shift(bear.af.scale(art, xfact=factor, origin=(0, 0)), 1.67, 0)

    words = b.repeat(bear.flute(scaled(bear.inscription(), 0.83), 6.82, 7.39))
    paws = []
    for i in range(5):
        paw, cuts = bear.track(i + 1)
        rotation = (0, 0, 72 * i)
        paws.append(bear.flute(scaled(paw, 0.82), 6.84, 8.22).rotate(rotation))
        if not cuts.is_empty:
            words += bear.flute(scaled(cuts, 0.82), 6.82, 7.39).rotate(rotation)
    return words, b.union(paws), bear.counter(MIND / "pips.3mf")


def contours(shape):
    """Outer contours run CCW, holes CW. Leave rings implicitly closed."""
    shape = shape.simplify(0.02, preserve_topology=True)
    loops = []
    for p in [shape] if isinstance(shape, Polygon) else shape.geoms:
        oriented = orient(p, sign=1)
        for ring in [oriented.exterior, *oriented.interiors]:
            points = np.round(np.asarray(ring.coords)[:-1], 4)
            loops.append(points.tolist())
    profile = b.md.CrossSection(loops)
    assert abs(profile.area() - shape.area) < 0.02
    assert profile.num_contour() == len(loops)
    return loops


def artwork():
    # Preserve the original offset of bear and vines relative to each other.
    moon = b.disk(0, 0, 8.7) - b.disk(3.85, 2.85, 7.65)
    # Split Moonvine's original bezel and paired tendrils from its moon.
    frame = b.spin(bear.shift(b.relief(), 0, -30), 90)
    return {
        name: contours(shape)
        for name, shape in {
            "bear": bear.crest(),
            "vines": bear.garland(),
            "flower": bear.blossom(),
            "moon": moon,
            "star": b.star(0, 0, 8.5, 8.5),
            "paw": bear.track(5)[0],
            "moonvine": frame,
        }.items()
    }


def export_mesh(path, solid):
    """Little-endian u32 counts, interleaved f32 xyz, then u32 triangles."""
    mesh = b.mesh(solid)
    assert mesh.is_volume
    vertices = np.asarray(mesh.vertices, dtype="<f4")
    faces = np.asarray(mesh.faces, dtype="<u4")
    check = b.M(b.md.Mesh(vertices.copy(), faces.copy()))
    assert check.status() == b.md.Error.NoError
    assert abs(check.volume() - solid.volume()) < 0.1
    payload = (
        struct.pack("<II", len(vertices), len(faces))
        + vertices.tobytes()
        + faces.tobytes()
    )
    path.write_bytes(payload)
    print(path.name, len(vertices), "vertices,", len(faces), "triangles")
    return check


def check_core(core, pips):
    assert len(core.decompose()) == 1 and len(pips.decompose()) == 15
    assert abs((pips - core).volume()) < 1e-5
    assert np.isclose(core.bounding_box()[5], 62.10)
    # Check the browser's diameter adjustment on both ends of its range.
    source = core.to_mesh()
    xyz = np.asarray(source.vert_properties)
    angles = np.arange(5) * np.deg2rad(72)
    centers = 18 * np.column_stack((np.cos(angles), np.sin(angles)))
    for diameter in (-0.10, 0.10):
        verts = xyz.copy()
        for center in centers:
            delta = xyz[:, :2] - center
            radius = np.linalg.norm(delta, axis=1)
            mask = (radius > 6.2) & (radius < 7.3)
            assert 720 <= mask.sum() <= 730 and min(radius[~mask]) > 7.6
            assert np.allclose(
                np.unique(np.round(verts[mask, 2], 3)), [0, 0.7, 18, 18.6, 62.1]
            )
            verts[mask, :2] += delta[mask] * (diameter / 2) / radius[mask, None]
        modified = b.M(b.md.Mesh(verts, source.tri_verts.copy()))
        assert b.mesh(modified).is_volume and len(modified.decompose()) == 1
        assert abs((pips - modified).volume()) < 1e-5
        for height, count in [(0.2, 17), (1.319, 17), (1.321, 7), (62, 7)]:
            assert modified.slice(height).num_contour() == count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=b.V2)
    parser.add_argument("--out", type=Path, default=STUDIO / "src" / "assets")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    b.V2 = args.source
    assets = artwork()
    (args.out / "art.json").write_text(
        json.dumps(assets, separators=(",", ":")) + "\n", encoding="utf-8"
    )
    core = bear.seat_variant(b.seals(1.32, True), -0.10, -0.10)
    words, paws, pips = details()
    core = export_mesh(args.out / "core.bin", core)
    pips = export_mesh(args.out / "pips.bin", pips)
    words = export_mesh(args.out / "words.bin", words)
    paws = export_mesh(args.out / "paws.bin", paws)
    check_core(core, pips)
    assert len(paws.decompose()) == 20
    assembled = (core + paws + pips) - words
    assert len(assembled.decompose()) == 1 and b.mesh(assembled).is_volume
    assert len((assembled - (pips + paws)).decompose()) == 1
    print("Validated sealed core, bore limits, rear dots and side details.")


if __name__ == "__main__":
    main()
