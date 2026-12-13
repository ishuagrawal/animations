"""The T3 wordmark (the site's own SVG path) as polygons and masks, for drawing it in lights."""

import re
from functools import lru_cache

import cv2
import numpy as np

# From snapshot/site/src/components/T3Wordmark.tsx.
PATH = (
    "M33.4509 93V47.56H15.5309V37H64.3309V47.56H46.4109V93H33.4509ZM86.7253 93.96C82.832 93.96 78.9653 93.4533 75.1253 92.44C71.2853 91.3733 68.032 89.88 65.3653 87.96L70.4053 78.04C72.5386 79.5867 75.0186 80.8133 77.8453 81.72C80.672 82.6267 83.5253 83.08 86.4053 83.08C89.6586 83.08 92.2186 82.44 94.0853 81.16C95.952 79.88 96.8853 78.12 96.8853 75.88C96.8853 73.7467 96.0586 72.0667 94.4053 70.84C92.752 69.6133 90.0853 69 86.4053 69H80.4853V60.44L96.0853 42.76L97.5253 47.4H68.1653V37H107.365V45.4L91.8453 63.08L85.2853 59.32H89.0453C95.9253 59.32 101.125 60.8667 104.645 63.96C108.165 67.0533 109.925 71.0267 109.925 75.88C109.925 79.0267 109.099 81.9867 107.445 84.76C105.792 87.48 103.259 89.6933 99.8453 91.4C96.432 93.1067 92.0586 93.96 86.7253 93.96Z"
)
VIEW = (15.5309, 37.0, 94.3941, 56.96)  # x, y, w, h


# The 3's outline crosses itself twice; these corners are inside it (SVG's nonzero fill fills them).
PATCHES = [np.array([(91.4, 47.5), (96.0853, 42.7), (97.6, 47.5)]), np.array([(95.2, 59.2), (91.8453, 63.2), (85.1, 59.2)])]


def polygons(steps=14):
    toks = re.findall(r"[MVHLCZ]|-?\d*\.?\d+", PATH)
    polys, cur, x, y = [], [], 0.0, 0.0
    i = 0

    def num():
        nonlocal i
        v = float(toks[i])
        i += 1
        return v

    while i < len(toks):
        c = toks[i]
        i += 1
        if c == "M":
            if cur:
                polys.append(cur)
            x, y = num(), num()
            cur = [(x, y)]
        elif c == "V":
            y = num()
            cur.append((x, y))
        elif c == "H":
            x = num()
            cur.append((x, y))
        elif c == "L":
            x, y = num(), num()
            cur.append((x, y))
        elif c == "C":
            x1, y1, x2, y2, x3, y3 = (num() for _ in range(6))
            for s in np.linspace(0, 1, steps)[1:]:
                a, b, cc, d = (1 - s) ** 3, 3 * (1 - s) ** 2 * s, 3 * (1 - s) * s * s, s**3
                cur.append((a * x + b * x1 + cc * x2 + d * x3, a * y + b * y1 + cc * y2 + d * y3))
            x, y = x3, y3
        elif c == "Z":
            if cur:
                polys.append(cur)
            cur = []
    if cur:
        polys.append(cur)
    return [np.array(p, np.float64) for p in polys]


@lru_cache(maxsize=8)
def mask(px_per_unit=4.0):
    """The wordmark rasterised: a boolean image covering VIEW at `px_per_unit`."""
    vx, vy, vw, vh = VIEW
    w, h = int(np.ceil(vw * px_per_unit)) + 2, int(np.ceil(vh * px_per_unit)) + 2
    img = np.zeros((h, w), np.uint8)
    pts = [np.round((p - (vx, vy)) * px_per_unit * 16).astype(np.int32) for p in polygons()]
    cv2.fillPoly(img, pts, 255, cv2.LINE_AA, shift=4)
    for p in PATCHES:
        cv2.fillPoly(img, [np.round((p - (vx, vy)) * px_per_unit * 16).astype(np.int32)], 255, cv2.LINE_AA, shift=4)
    return img > 127
