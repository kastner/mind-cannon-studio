"""Create three single-ink woodcuts for the Mind Cannon motif library.

Coordinates are in millimetres with positive Y pointing up. A negative-space
detail on one side of an animal is reflected with the rest of its silhouette.
"""

import json
from pathlib import Path

from prepare import b, bear, contours
from shapely.geometry import Polygon, box

STUDIO = Path(__file__).resolve().parents[1]


def moth():
    antenna = bear.path(
        0.69, (0.28, 3.14), (0.62, 5.02), (1.23, 6.60), (3.07, 7.68)
    ) | b.disk(3.07, 7.68, 0.52)
    body = b.leaf(
        (0, 3.56),
        (1.70, 2.96),
        (1.17, -2.4),
        (0, -5.64),
        (-1.17, -2.4),
        (-1.70, 2.96),
        (0, 3.56),
    ) | b.disk(0, 3.20, 0.88)
    upper = b.leaf(
        (0.63, 2.09),
        (2.71, 4.26),
        (5.65, 6.04),
        (8.84, 6.14),
        (8.15, 4.62),
        (8.99, 2.46),
        (6.70, 1.03),
        (7.25, 1.12),
        (7.89, 1.26),
        (8.29, 1.43),
        (6.87, -0.55),
        (3.09, -1.26),
        (0.65, -0.74),
        (0.61, 0.51),
        (0.63, 1.62),
        (0.63, 2.09),
    )
    crescent = b.disk(4.69, 2.20, 1.82) - b.disk(5.34, 3.17, 1.71)
    lower = b.leaf(
        (0.45, -1.53),
        (2.50, -1.97),
        (5.02, -1.55),
        (6.63, -0.61),
        (7.16, -2.39),
        (6.24, -4.18),
        (4.99, -4.60),
        (4.25, -5.99),
        (5.26, -7.21),
        (6.54, -8.08),
        (4.10, -8.12),
        (3.00, -6.38),
        (3.01, -4.83),
        (1.94, -4.48),
        (1.16, -3.54),
        (0.45, -1.53),
    )
    drop = b.leaf(
        (2.55, -2.61),
        (3.56, -2.68),
        (4.56, -1.70),
        (4.73, -2.71),
        (4.88, -3.71),
        (3.32, -3.84),
        (2.55, -2.61),
    )
    wings = (upper - crescent - b.disk(6.92, 4.30, 0.53)) | (lower - drop)
    return bear.tidy(body | b.both(wings | antenna), 0.11)


def peaks():
    disc = b.disk(0, 0, 8.8)
    rim = disc - b.disk(0, 0, 7.79)
    ridge = Polygon(
        [
            (-9, -3.6),
            (-5.96, 0.13),
            (-5.29, -0.50),
            (-1.79, 4.58),
            (1.96, -0.74),
            (3.67, 1.13),
            (8.95, -4.01),
            (9, -10),
            (-9, -10),
        ]
    )
    sun = b.disk(2.90, 3.82, 1.92)
    snow = Polygon(
        [
            (-4.68, -1.00),
            (-1.79, 3.12),
            (1.19, -1.02),
            (-0.83, 0.14),
            (-1.30, -0.59),
            (-2.25, 0.59),
        ]
    )
    # The widening bend reads as a river even at the thumbnail scale.
    river = b.leaf(
        (-1.72, -1.55),
        (0.86, -1.33),
        (3.42, -1.61),
        (2.87, -2.97),
        (2.52, -3.96),
        (-2.57, -4.58),
        (-1.00, -5.70),
        (0.07, -6.55),
        (1.37, -6.84),
        (2.86, -7.60),
        (1.35, -7.92),
        (0.00, -8.16),
        (-1.57, -8.00),
        (-7.56, -4.43),
        (1.87, -3.65),
        (1.30, -2.67),
        (1.09, -2.19),
        (-0.86, -2.14),
        (-1.72, -1.55),
    )
    return bear.tidy(rim | sun | ((disc & ridge) - snow - river), 0.09)


def owl():
    brow = b.leaf(
        (0, 6.29),
        (1.46, 6.29),
        (2.89, 6.02),
        (4.06, 5.38),
        (5.55, 5.79),
        (7.07, 6.48),
        (8.50, 7.63),
        (8.32, 5.18),
        (7.60, 3.95),
        (7.16, 3.22),
        (8.42, 1.94),
        (8.54, -0.87),
        (7.04, -2.84),
        (7.41, -2.73),
        (7.85, -2.45),
        (8.31, -2.15),
        (7.79, -4.22),
        (6.44, -5.53),
        (4.36, -6.21),
        (4.70, -6.36),
        (4.95, -6.44),
        (5.40, -6.46),
        (4.33, -7.41),
        (2.33, -7.41),
        (0, -8.55),
        (0, -4.06),
        (0, 3.38),
        (0, 6.29),
    )
    eye = b.disk(3.86, -0.02, 3.10) & Polygon(
        [(0, -4), (7.4, -4), (7.4, 3.61), (0, 0.69)]
    )
    pupil = b.disk(3.76, -0.34, 1.70) - b.disk(3.39, 0.00, 0.53)
    temple = b.leaf(
        (1.22, 2.12),
        (2.38, 3.43),
        (5.79, 4.11),
        (7.12, 5.35),
        (6.05, 3.15),
        (3.23, 2.84),
        (1.22, 2.12),
    )
    feather = b.leaf(
        (1.22, -3.09),
        (2.29, -4.06),
        (4.16, -4.55),
        (5.72, -3.77),
        (4.18, -5.81),
        (2.11, -5.86),
        (1.22, -3.09),
    )
    beak = Polygon([(0, -1.11), (0.90, -2.38), (0, -4.97), (-0.90, -2.38)])
    brow_mark = Polygon([(0, 4.97), (1.01, 3.79), (0, 2.32), (-1.01, 3.79)])
    mask = b.both((brow - eye - temple - feather) | pupil)
    return bear.tidy(mask - beak - brow_mark, 0.12)


def main():
    drawings = {}
    for name, make in [("moth", moth), ("peaks", peaks), ("owl", owl)]:
        art = make()
        assert art.is_valid and box(-9, -9, 9, 9).covers(art)
        drawings[name] = contours(art)
        # At native size both the positive and negative islands should
        # survive an offset slightly wider than a 0.4 mm nozzle radius.
        for delta in (-0.25, 0.25):
            assert len(contours(art.buffer(delta))) == len(drawings[name])
        assert b.mesh(b.wrap(bear.face_view(art), 28.78, 30.28)).is_volume
        print(name, art.bounds, len(drawings[name]), "contours")
    output = STUDIO / "src" / "assets" / "emblems.json"
    output.write_text(
        json.dumps(drawings, separators=(",", ":")) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
