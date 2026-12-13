"""Splits the cover's launch art into what the opening animates: the trail (ordered along its arc so it
can draw itself from the pad) and the rocket at its end. Writes assets/launch/."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parent.parent
(ROOT / "assets/launch").mkdir(parents=True, exist_ok=True)
(ROOT / "out").mkdir(exist_ok=True)
a = np.array(Image.open(ROOT / "frames2/cover/plates/art-0.png").convert("RGBA")).astype(int)
h, w = a.shape[:2]
rgb, al = a[..., :3], a[..., 3]
lum = rgb @ np.array([0.3, 0.59, 0.11])
lav = (np.abs(rgb - np.array([217, 210, 255])).sum(-1) < 30)
hot = (al > 0) & (lum > 170) & ~lav  # white core, cream, flame yellow/orange

# The arc's centre line: per row on the climb, per column across the top.
pts = []
for y in range(228, 28, -1):
    xs = np.where(hot[y, 225:345])[0] + 225
    if len(xs):
        pts.append((xs.mean(), y))
for x in range(int(pts[-1][0]) + 1, 400):
    ys = np.where(hot[0:40, x])[0]
    if len(ys):
        pts.append((x, ys.mean()))
pts = np.array(pts, float)
# Smooth the line and measure it.
k = 7
sm = np.array([pts[max(0, i - k):i + k + 1].mean(0) for i in range(len(pts))])
seg = np.r_[0, np.cumsum(np.hypot(*np.diff(sm, axis=0).T))]
L = seg[-1]
# Every pixel near the line belongs to the trail; it lights up when the head passes its nearest point.
yy, xx = np.mgrid[0:h, 0:w]
near = np.full((h, w), 1e9)
order = np.full((h, w), -1.0)
for (px, py), s in zip(sm, seg):
    d = np.hypot(xx - px, yy - py)
    better = d < near
    near[better] = d[better]
    order[better] = s / L
dark = lum < 70
# The tower stands right beside the column; its box is never part of the trail.
tower = (xx >= 234) & (xx <= 247) & (yy >= 140) & (yy <= 232)
tip = np.zeros_like(near, bool)
tip[:45, 355:] = True  # the rocket itself, dark outline included
trail = (al > 0) & ~tower & (((near <= 6.5) & hot) | ((near <= 9.0) & (yy < 184) & ~dark) | (tip & (near <= 8)))
order[~trail] = -1
# The rocket: the trail's last stretch, drawn whole once the head gets there.
rocket = trail & (order > 0.93)
np.save(ROOT / "assets/launch/order.npy", order.astype(np.float32))
np.save(ROOT / "assets/launch/path.npy", np.c_[sm, seg / L].astype(np.float32))
base = a.copy()
base[trail, 3] = 0
# Where the trail ran through the clouds, borrow the clouds beside it so no slot is left behind.
for y, x in zip(*np.where(trail & (yy >= 186))):
    for dx in (12, 16, 20, 24):
        xx = x + dx
        if 0 <= xx < w and al[y, xx] > 0 and not trail[y, xx]:
            # The cloud bank simply closes up to the tower where the column was.
            base[y, x] = a[y, xx]
            break
Image.fromarray(base.astype(np.uint8)).save(ROOT / "assets/launch/scenery-base.png")
only = np.zeros_like(a)
only[trail] = a[trail]
Image.fromarray(only.astype(np.uint8)).save(ROOT / "assets/launch/trail.png")
print("path points", len(sm), "length", round(L, 1), "trail px", trail.sum(), "rocket px", rocket.sum())
# Preview: base in grey, trail coloured by order.
prev = np.zeros((h, w, 3), np.uint8) + 20
prev[al > 0] = 70
o = order.copy()
c = np.stack([255 * o, 255 * (1 - o), 120 + 0 * o], -1)
prev[trail] = c[trail].astype(np.uint8)
Image.fromarray(prev).resize((w * 3, h * 3), Image.NEAREST).save(ROOT / "out" / "launch-trail-preview.png")
