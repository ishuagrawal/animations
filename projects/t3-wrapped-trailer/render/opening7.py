"""v7's opening and its bookend: the T3 wordmark switching on in a city's lights, one centred pull-back
to the whole night globe, dawn breaking over its rim, the globe settling in as the 0 of 2026, and the
rocket riding the orbit drawn in the year's art.

Everything that moves while the camera zooms (the night side, coastlines, every light, the rim) is
drawn at full resolution with anti-aliasing at sub-pixel positions, so nothing steps or swims. The
day side and the year's digits are pixel art on the art's own grid, drawn once the camera has come to
rest. Coordinates are the cover stop's stage pixels; `view` = (m, fx, fy) as everywhere else.
"""

import math
from functools import lru_cache

import json
from pathlib import Path

import cv2
import numpy as np

import clock8 as K
import comp
import dith
import motion
import scenes
import t3mark
from comp import H, S0, W, clamp, prog, smooth, smoother
from dith import ink

ROOT = Path(__file__).resolve().parent.parent

# ------------------------------------------------------------------ the lockup: the year's art, 4 screen px per art px at rest

ART_SCREEN = 4.0
ART_PX = ART_SCREEN / S0  # stage px per art px
ART_CENTRE_SCREEN = (960.0, 452.0)  # where the art's centre sits at rest
ART_ORG = ((ART_CENTRE_SCREEN[0] - 180 * ART_SCREEN) / S0, (ART_CENTRE_SCREEN[1] - 100 * ART_SCREEN) / S0)
YEAR = json.loads((ROOT / "assets" / "v6" / "year.json").read_text())
PC_ART, PR_ART = (YEAR["planet"]["x"], YEAR["planet"]["y"]), YEAR["radius"]
PC = (ART_ORG[0] + PC_ART[0] * ART_PX, ART_ORG[1] + PC_ART[1] * ART_PX)
PR = PR_ART * ART_PX
LOCKUP_FOCUS = (ART_ORG[0] + 180 * ART_PX, ART_ORG[1] + 100 * ART_PX + (540 - ART_CENTRE_SCREEN[1]) / S0)

# The orbit the site dots round its planet (coverYear's ring): radius 1.62, flattened to 0.36, turned
# -0.32 rad, i.e. a circle seen about 13 degrees above its plane.
ORB_A = 1.62 * PR_ART * ART_PX
ORB_B = 0.36 * PR_ART * ART_PX
ORB_ANG = -0.32
ORB_M = np.array([math.cos(ORB_ANG), math.sin(ORB_ANG)])
ORB_N = np.array([-math.sin(ORB_ANG), math.cos(ORB_ANG)])
ORB_SIN_I = math.sqrt(1 - (ORB_B / ORB_A) ** 2)

# The T3 city: the wordmark's width on the globe, in planet radii.
MARK_W = 0.32
LIGHT_END = np.array([-0.55, -0.6, 0.58])  # the site's own light (not quite unit length, as there)
LIGHT_BACK = np.array([-0.62, -0.68, -0.39]) / np.linalg.norm([-0.62, -0.68, -0.39])
RAMP = ["#06041a", "#140b3a", "#3a1aa6", "#5a2bff", "#8f80ff", "#d9d2ff"]

# ------------------------------------------------------------------ the opening's clock

LIGHT_UP = (0.5, 1.85)  # the wordmark's lights switching on
SURGE = K.bar(1)  # the whole mark flares
PULL = (0.0, 8.9)  # the pull-back to the globe: already drifting on the first frame, never lurching
D0 = MARK_W * PR * S0 / 1000.0  # camera distance with the mark 1000 px wide
DAWN = (6.5, 8.8)
DIGITS = (7.9, 10.4)  # the year unfolding from its planet
GLIDE = (7.7, 10.6)  # the frame easing over to centre the year as it unfolds
REVEAL = (10.3, 14.5)  # easing further back until the launch pad is in view
REVEAL_LOG = math.log(4.0 / 3.0)
IDLE = 0.011  # the camera never parks: it keeps drifting back this much (log-distance) a second
IDLE_IN = (6.2, 9.4)
DRIFT_V = np.array([5.0, 1.3])  # and sideways, the way it's about to leave (stage px a second)


def beta_cdf(u, a, b):
    from scipy.special import betainc
    return float(betainc(a, b, min(1.0, max(0.0, u))))


def coast_time(t, a, b):
    """Seconds spent coasting: the integral of a speed that eases from 0 at `a` to full at `b`."""
    p = prog(t, a, b)
    return (p**3 - p**4 / 2) * (b - a) + max(0.0, t - b)


def reveal_w(t):
    return beta_cdf(prog(t, *REVEAL), 2.5, 2.7)


def zoom_d(t):
    """The camera's distance through the opening, in log space: one pull-back that never quite stops.
    It settles into a slow drift, as if coasting, and the ease back to the launch pad grows out of
    that drift."""
    u = prog(t, *PULL)
    F = 0.95 * beta_cdf(u, 3.0, 2.4) + 0.05 * (1 - (1 - u) ** 2)
    L = math.log(D0) * (1 - F)
    L += IDLE * coast_time(t, *IDLE_IN)
    L += REVEAL_LOG * reveal_w(t)
    return math.exp(L)


def drift(t):
    """How far the camera has coasted sideways (stage px); centred on the year's hold."""
    return DRIFT_V * (coast_time(t, 7.0, 10.2) - 3.4 * smoother(prog(t, 7.0, 10.2)))


REVEAL_D = math.exp(IDLE * coast_time(K.LIFT, *IDLE_IN) + REVEAL_LOG)


def light_dir(t):
    """Behind the globe (its rim lit all round) until dawn, then up and over its upper-left limb."""
    e = smoother(prog(t, *DAWN))
    a, b = LIGHT_BACK, LIGHT_END / np.linalg.norm(LIGHT_END)
    om = math.acos(float(np.clip(a @ b, -1, 1)))
    v = (math.sin((1 - e) * om) * a + math.sin(e * om) * b) / math.sin(om)
    return v / np.linalg.norm(v) * (1 + (np.linalg.norm(LIGHT_END) - 1) * e)


def sun_strength(t):
    """How strong the sunlight is: nothing before dawn, rising smoothly as the sun clears the limb."""
    return smoother(prog(t, DAWN[0] - 0.3, DAWN[0] + 1.7))


def night_art(t):
    """How far the art's own night side has dissolved in over the smooth one (after the dawn)."""
    return smooth(prog(t, DAWN[1] - 0.3, DAWN[1] + 1.1))


# ------------------------------------------------------------------ the globe's surface


def _hash2(x, y):
    """wrappedDither's fastHash2, bit for bit (32-bit integer maths)."""
    x = np.asarray(x).astype(np.int64) & 0xFFFFFFFF
    y = np.asarray(y).astype(np.int64) & 0xFFFFFFFF
    h = ((x * 0x8DA6B343) & 0xFFFFFFFF) ^ ((y * 0xD8163841) & 0xFFFFFFFF)
    h = ((h ^ (h >> 13)) * 0x5BD1E995) & 0xFFFFFFFF
    h = h ^ (h >> 15)
    return h.astype(np.float64) * 2.3283064365386963e-10


def noise2(x, y):
    """wrappedDither's noise2: smooth value noise in [0, 1]."""
    cx, cy = np.floor(x), np.floor(y)
    tx, ty = x - cx, y - cy
    ux, uy = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a, b = _hash2(cx, cy), _hash2(cx + 1, cy)
    c, d = _hash2(cx, cy + 1), _hash2(cx + 1, cy + 1)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy


LAND = 0.56  # the site's threshold for land


def land_field(dx, dy, detail=None):
    """The planet's land on the disc (dx, dy in radii): the site's own patches with ragged coasts and a
    continent under the T3 city. It's one fixed map: the same at every distance and time of day, so
    nothing on the ground can move, grow or change as the camera pulls back."""
    v = noise2(dx * 3.2 + 4, dy * 3.2) + 0.42 * np.exp(-((dx / 1.15) ** 2 + dy * dy) / 0.09)
    amp = 0.13
    for k in range(1, 8):
        f = 3.2 * 2.07**k
        v = v + amp * (noise2(dx * f + 4 + 17 * k, dy * f - 9 * k) - 0.5)
        amp *= 0.5
    return v


def surface_at(sx, sy):
    """The land value at disc points (for placing towns)."""
    return land_field(sx, sy)


MAPS = ROOT / "assets" / "v7"
# The night side as two pictures of the ground (centre, half-width in radii): close up and whole.
MAP_HALF = {"near": 0.44, "far": 1.02}
MAP_N = 4096


def _build_map(half):
    out = np.zeros((MAP_N, MAP_N, 3), np.uint8)
    c = (np.arange(MAP_N) + 0.5) / MAP_N * 2 * half - half
    sea_c, land_c, high_c, coast_c = ink("#030211"), ink("#0b0827"), ink("#110c36"), ink("#221858")
    band = 256
    for y0 in range(0, MAP_N, band):
        a, b = max(0, y0 - 2), min(MAP_N, y0 + band + 2)
        X, Y = np.meshgrid(c, c[a:b])
        L = land_field(X, Y).astype(np.float32)
        gy, gx = np.gradient(L)
        gw = np.sqrt(gx * gx + gy * gy) + 1e-6
        land = np.clip((L - LAND) / gw + 0.5, 0, 1)
        high = np.clip((L - LAND - 0.09) / gw + 0.5, 0, 1)
        coast = np.clip(2.0 - np.abs(L - LAND) / gw, 0, 1)
        col = sea_c + (land_c - sea_c) * land[..., None]
        col = col + (high_c - col) * high[..., None]
        col = col + (coast_c - col) * (coast * 0.8)[..., None]
        out[y0 : y0 + band] = (np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)[y0 - a : y0 - a + band]
    return out


@lru_cache(maxsize=2)
def ground(which):
    """The ground's picture and its half-sizes (mip levels), so it can be shrunk without shimmering."""
    path = MAPS / f"ground-{which}.png"
    if not path.exists():
        MAPS.mkdir(parents=True, exist_ok=True)
        import os
        tmp = MAPS / f"ground-{which}.{os.getpid()}.png"
        cv2.imwrite(str(tmp), _build_map(MAP_HALF[which]))
        os.replace(tmp, path)
    img = cv2.imread(str(path), cv2.IMREAD_COLOR)
    levels = [img]
    while levels[-1].shape[0] > 128:
        levels.append(cv2.resize(levels[-1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
    return levels


def _sample(levels, half_r, x0, y0, w, h, cx, cy, R):
    """A picture of the ground as seen: a w x h float picture of the frame from (x0, y0), the globe
    centred at (cx, cy) with radius R px. Blends the two nearest mip levels, so it shrinks seamlessly."""
    ppr = MAP_N / (2 * half_r)
    lod = max(0.0, math.log2(ppr / R))
    l0 = min(int(lod), len(levels) - 1)
    f = lod - l0
    out = None
    for lv, wt in ((l0, 1 - f), (min(l0 + 1, len(levels) - 1), f)):
        if wt < 0.004:
            continue
        s = R / (ppr / 2**lv)
        half = levels[lv].shape[0] / 2
        M = np.float32([[s, 0, cx - x0 - half * s + 0.5 * s - 0.5], [0, s, cy - y0 - half * s + 0.5 * s - 0.5]])
        im = cv2.warpAffine(levels[lv], M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) * (wt / 255)
        out = im if out is None else out + im
    return out


def _near(x0, y0, w, h, cx, cy, R):
    """How much of the close-up picture to use (1 while the frame fits inside it, easing to 0)."""
    need = max(abs(x0 - cx), abs(x0 + w - cx), abs(y0 - cy), abs(y0 + h - cy)) / R / MAP_HALF["near"]
    return 1 - smooth(prog(need, 0.72, 0.97))


def _view(maps, x0, y0, w, h, cx, cy, R):
    """The ground (or its lights) as seen, from its close-up and whole pictures, one easing into the other."""
    n = _near(x0, y0, w, h, cx, cy, R)
    out = None
    for which, wt in (("near", n), ("far", 1 - n)):
        if wt > 0.003:
            im = _sample(maps(which), MAP_HALF[which], x0, y0, w, h, cx, cy, R) * wt
            out = im if out is None else out + im
    return out


def ground_view(x0, y0, w, h, cx, cy, R):
    return _view(ground, x0, y0, w, h, cx, cy, R)


@lru_cache(maxsize=2)
def city(which):
    """Every light but the wordmark's, laid on the ground as a picture of its own. Like the land, it's
    one fixed map: however far the camera is, the same lights are simply nearer or smaller."""
    path = MAPS / f"city-{which}.png"
    if not path.exists():
        import os
        # Drawn at about the same scale for both pictures, so a light covers the same ground in each.
        n = MAP_N * (2 if which == "far" else 1)
        img = np.zeros((n, n, 3), np.uint8)
        ppr = n / (2 * MAP_HALF[which])
        for (x, y, kind, _, size, _) in LIGHTS[LIGHTS[:, 2] > 0]:
            px_, py_ = (x + MAP_HALF[which]) * ppr, (y + MAP_HALF[which]) * ppr
            if not (-8 < px_ < n + 8 and -8 < py_ < n + 8):
                continue
            h = size * ppr / 2
            col = COLS[int(kind)] * {1: 0.7, 2: 0.55, 3: 0.92}[int(kind)]
            cv2.rectangle(img, (int(round((px_ - h) * 16)), int(round((py_ - h) * 16))), (int(round((px_ + h) * 16)), int(round((py_ + h) * 16))),
                          tuple(int(round(255 * min(1.0, float(v)))) for v in col), -1, cv2.LINE_AA, shift=4)
        if n != MAP_N:
            img = cv2.resize(img, (MAP_N, MAP_N), interpolation=cv2.INTER_AREA)
        tmp = MAPS / f"city-{which}.{os.getpid()}.png"
        cv2.imwrite(str(tmp), img)
        os.replace(tmp, path)
    levels = [cv2.imread(str(path), cv2.IMREAD_COLOR)]
    while levels[-1].shape[0] > 128:
        levels.append(cv2.resize(levels[-1], None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
    return levels


# ------------------------------------------------------------------ the lights


def _mark_geometry():
    vx, vy, vw, vh = t3mark.VIEW
    us = MARK_W / vw  # planet radii per mark unit
    m0 = (-vw * us / 2, -vh * us / 2)
    return us, m0


def mark_polys():
    """The wordmark's outline, in planet radii about the disc's centre."""
    us, m0 = _mark_geometry()
    vx, vy, _, _ = t3mark.VIEW
    return [np.c_[m0[0] + (p[:, 0] - vx) * us, m0[1] + (p[:, 1] - vy) * us] for p in t3mark.polygons()]


def mark_patches():
    us, m0 = _mark_geometry()
    vx, vy, _, _ = t3mark.VIEW
    return [np.c_[m0[0] + (p[:, 0] - vx) * us, m0[1] + (p[:, 1] - vy) * us] for p in t3mark.PATCHES]


def _inside_mark(x, y, grow=0.0):
    us, m0 = _mark_geometry()
    mask = t3mark.mask(4.0)
    if grow > 0:
        k = int(round(grow / us * 4.0))
        mask = cv2.dilate(mask.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1)),
                          borderType=cv2.BORDER_CONSTANT, borderValue=0).astype(bool)
    mx = ((np.asarray(x) - m0[0]) / us * 4.0).astype(np.int64)
    my = ((np.asarray(y) - m0[1]) / us * 4.0).astype(np.int64)
    h, w = mask.shape
    ok = (mx >= 0) & (mx < w) & (my >= 0) & (my < h)
    out = np.zeros(np.shape(x), bool)
    out[ok] = mask[my[ok], mx[ok]]
    return out


def far_on(r):
    """Roads and towns come up behind the city's lights, all lit before the camera can see that far."""
    return SURGE + 0.1 + 0.5 * r


def make_lights():
    """Every light on the night side: (x, y) on the disc in planet radii, its kind, on-time, size, colour.
    Kinds: 0 the wordmark, 1 the city, 2 roads, 3 towns."""
    rng = np.random.default_rng(26)
    us, m0 = _mark_geometry()
    vx, vy, vw, vh = t3mark.VIEW
    rows = []
    # The wordmark: a jittered grid of bright lime lights, switching on left to right like a sign.
    sp = MARK_W / 30
    xs = np.arange(m0[0] + sp / 2, -m0[0], sp)
    ys = np.arange(m0[1] + sp / 2, -m0[1], sp)
    X, Y = np.meshgrid(xs, ys)
    X = X + rng.uniform(-0.14, 0.14, X.shape) * sp
    Y = Y + rng.uniform(-0.14, 0.14, Y.shape) * sp
    on = _inside_mark(X, Y)
    for x, y in zip(X[on], Y[on]):
        s = 0.84 * (x - m0[0]) / (MARK_W) + 0.16 * (y - m0[1]) / (vh * us)
        rows.append((x, y, 0, LIGHT_UP[0] + (LIGHT_UP[1] - LIGHT_UP[0]) * s + rng.uniform(-0.05, 0.05), 0.0043,
                     rng.uniform(0, 1)))
    # The city: a street grid round the mark, whole blocks lit at a time so the streets read as lines,
    # dense near the middle and thinning out; kept off the mark so it reads.
    ang = math.radians(16)
    ca, sa = math.cos(ang), math.sin(ang)
    blk = sp * 1.7
    pts = []
    for i in range(-22, 23):
        for j in range(-16, 17):
            for horiz in (True, False):
                a0, b0 = i * blk, j * blk
                cxm, cym = (a0 + blk / 2, b0) if horiz else (a0, b0 + blk / 2)
                x_m, y_m = cxm * ca - cym * sa, cxm * sa + cym * ca
                r = math.hypot(x_m / 1.2, y_m)
                dens = 0.92 * math.exp(-max(0.0, r - 0.17) / 0.085)
                if rng.uniform() > dens:
                    continue
                main = (i % 4 == 0) if not horiz else (j % 4 == 0)
                for q in np.arange(0.12, 1.0, 0.27):
                    a_, b_ = (a0 + q * blk, b0) if horiz else (a0, b0 + q * blk)
                    x = a_ * ca - b_ * sa + rng.normal(0, sp * 0.03)
                    y = a_ * sa + b_ * ca + rng.normal(0, sp * 0.03)
                    pts.append((x, y, main))
    near = np.array(pts)
    keep = ~_inside_mark(near[:, 0], near[:, 1], grow=sp * 1.1)
    near = near[keep]
    land = surface_at(near[:, 0], near[:, 1])
    near = near[land > LAND - 0.02]
    for x, y, main in near:
        r = math.hypot(x, y)
        t_on = SURGE - 0.1 + max(0.0, r - 0.13) / 0.3
        rows.append((x, y, 1, t_on, 0.0021 if main else 0.0016, rng.uniform(0, 1)))
    # Towns: on land near the coasts, across the whole night side.
    towns = []
    tries = 0
    while len(towns) < 110 and tries < 80000:
        tries += 1
        a = rng.uniform(0, 2 * math.pi)
        rr = math.sqrt(rng.uniform(0.04, 0.97))
        x, y = math.cos(a) * rr, math.sin(a) * rr
        if math.hypot(x, y) < 0.34:
            continue
        L = float(surface_at(np.array([x]), np.array([y]))[0])
        if not LAND < L < LAND + 0.08:
            continue
        if any(math.hypot(x - tx, y - ty) < 0.055 for tx, ty, _ in towns):
            continue
        towns.append((x, y, rng.uniform(0.4, 1.6)))
    for x, y, s in towns:
        r = math.hypot(x, y)
        t0 = far_on(r)
        nz = math.sqrt(max(0.0, 1 - x * x - y * y))
        for _ in range(int(8 + s * 16)):
            # Spread on the sphere's surface, so towns near the limb foreshorten.
            jx, jy = rng.normal(0, 0.012 * s, 2)
            px_, py_ = x + jx, y + jy * (0.35 + 0.65 * nz)
            if px_ * px_ + py_ * py_ >= 0.995:
                continue
            rows.append((px_, py_, 3, t0, 0.0017, rng.uniform(0, 1)))
    # Roads: from the city out to the towns, each a string of dim lights switching on outward.
    hubs = [(0.0, 0.0, 1.0)] + towns
    links = []
    for i, (x, y, s) in enumerate(towns):
        others = sorted(hubs, key=lambda o: math.hypot(o[0] - x, o[1] - y))
        for ox, oy, _ in others[1:3]:
            if math.hypot(ox - x, oy - y) < 0.42:
                links.append(((ox, oy), (x, y)) if math.hypot(ox, oy) < math.hypot(x, y) else ((x, y), (ox, oy)))
    for j in range(9):
        a0 = j / 9 * 2 * math.pi + rng.uniform(-0.25, 0.25)
        end = min(towns, key=lambda tw: abs(math.atan2(tw[1], tw[0]) - a0) + abs(math.hypot(tw[0], tw[1]) - 0.42) * 3)
        links.append(((math.cos(a0) * 0.18, math.sin(a0) * 0.15), (end[0], end[1])))
    for (ax, ay), (bx, by) in links:
        length = math.hypot(bx - ax, by - ay)
        n = int(length / 0.0045)
        bend = rng.normal(0, 0.09)
        if length > 0.55:
            continue
        for q in range(n):
            f = q / max(1, n - 1)
            if rng.uniform() > 0.8:
                continue
            x = ax + (bx - ax) * f - (by - ay) * bend * math.sin(math.pi * f) + rng.normal(0, 0.0015)
            y = ay + (by - ay) * f + (bx - ax) * bend * math.sin(math.pi * f) + rng.normal(0, 0.0015)
            if x * x + y * y >= 0.99 or _inside_mark(np.array([x]), np.array([y]), grow=sp)[0]:
                continue
            r = math.hypot(x, y)
            rows.append((x, y, 2, far_on(r), 0.0013, rng.uniform(0, 1)))
    arr = np.array(rows, np.float64)
    return arr


LIGHTS = make_lights()
KIND = LIGHTS[:, 2].astype(int)
COLS = np.stack([ink("#d2ff4d"), ink("#ffbe5c"), ink("#c0702e"), ink("#ffc66a")])
HOT_COLS = np.stack([ink("#f6ffd8"), ink("#ffe6b0"), ink("#ffcf90"), ink("#fff0c8")])
KIND_GAIN = np.array([1.22, 0.6, 0.6, 0.95])


MARK_UP = (0.35, 1.95)  # the wordmark comes up, all of it at once
CITY_UP = (1.1, 2.9)  # and then everything round it


def mark_level(t):
    return smooth(prog(t, *MARK_UP))


# ------------------------------------------------------------------ drawing helpers


def to_screen(view, x, y):
    k = S0 * view[0]
    return W / 2 + (np.asarray(x) - view[1]) * k, H / 2 + (np.asarray(y) - view[2]) * k


def splat(buf, sx, sy, cols, amount):
    """Adds sub-pixel points (bilinear weights) to a float BGR buffer."""
    x0 = np.floor(sx - 0.5)
    y0 = np.floor(sy - 0.5)
    fx = sx - 0.5 - x0
    fy = sy - 0.5 - y0
    x0 = x0.astype(int)
    y0 = y0.astype(int)
    h, w = buf.shape[:2]
    for dx, dy, wgt in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
        xi, yi = x0 + dx, y0 + dy
        ok = (xi >= 0) & (xi < w) & (yi >= 0) & (yi < h)
        np.add.at(buf, (yi[ok], xi[ok]), cols[ok] * (wgt[ok] * amount[ok])[:, None])


def soft_points(buf, sx, sy, sigma, cols, amount):
    """Points of light as small gaussians: their brightness doesn't change as they slide between
    pixels, so they hold steady while the camera moves."""
    h, w = buf.shape[:2]
    x0, y0 = np.floor(sx - 0.5).astype(int), np.floor(sy - 0.5).astype(int)
    fx, fy = sx - 0.5 - x0, sy - 0.5 - y0
    offs = range(-2, 4)
    gx = np.stack([np.exp(-((o - fx) ** 2) / (2 * sigma**2)) for o in offs])
    gy = np.stack([np.exp(-((o - fy) ** 2) / (2 * sigma**2)) for o in offs])
    gx /= gx.sum(0)
    gy /= gy.sum(0)
    for i, ox in enumerate(offs):
        for j, oy in enumerate(offs):
            wgt = gx[i] * gy[j] * amount
            xi, yi = x0 + ox, y0 + oy
            ok = (xi >= 0) & (xi < w) & (yi >= 0) & (yi < h) & (wgt > 0.002)
            if ok.any():
                flat = yi[ok] * w + xi[ok]
                for c in range(3):
                    buf[..., c] += np.bincount(flat, weights=cols[ok, c] * wgt[ok], minlength=w * h).reshape(h, w)


def square_points(buf, sx, sy, side, cols, amount):
    """Anti-aliased square lights at sub-pixel centres (pixel-art dots that still glide)."""
    for x, y, s, c, a in zip(sx, sy, side, cols, amount):
        col = tuple(float(v) * float(a) for v in c)
        h = s / 2
        cv2.rectangle(buf, (int(round((x - h) * 16)), int(round((y - h) * 16))), (int(round((x + h) * 16)) - 1, int(round((y + h) * 16)) - 1),
                      col, -1, cv2.LINE_AA, shift=4)


def bloom(buf, strengths=((1.5, 0.7), (4.5, 0.4), (14.0, 0.22))):
    out = buf.copy()
    small = cv2.resize(buf, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    for sigma, s in strengths:
        if sigma <= 6:
            out += cv2.GaussianBlur(buf, (0, 0), sigma) * s
        else:
            out += cv2.resize(cv2.GaussianBlur(small, (0, 0), sigma / 4), (W, H), interpolation=cv2.INTER_LINEAR) * s
    return out


# ------------------------------------------------------------------ the globe


class Globe:
    """The night globe, the T3 city, dawn, and (at rest) the planet of 2026."""

    def __init__(self):
        self.polys = mark_polys()
        self.patches = mark_patches()

    # -- the night side, smooth
    def night(self, canvas, view, t, fade):
        k = S0 * view[0]
        cx, cy = to_screen(view, PC[0], PC[1])
        R = PR * k
        x0, x1 = max(0, int(cx - R - 2)), min(W, int(cx + R + 3))
        y0, y1 = max(0, int(cy - R - 2)), min(H, int(cy + R + 3))
        if x1 - x0 < 3 or y1 - y0 < 3:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = (xx + 0.5 - cx) / R, (yy + 0.5 - cy) / R
        r = np.sqrt(dx * dx + dy * dy)
        cover = np.clip((1 - r) * R + 0.5, 0, 1)
        col = ground_view(x0, y0, x1 - x0, y1 - y0, cx, cy, R) * fade
        sub = canvas[y0:y1, x0:x1, :3]
        sub[:] = sub * (1 - cover[..., None]) + col * cover[..., None]
        canvas[y0:y1, x0:x1, 3] = np.maximum(canvas[y0:y1, x0:x1, 3], cover)
        self._last = (x0, y0, x1, y1, dx, dy, r, cover)

    def rim(self, canvas, view, t, fade):
        """The atmosphere: a thin line and a soft breath of light past the limb, lit from wherever
        the sun is (all round when it's behind)."""
        k = S0 * view[0]
        cx, cy = to_screen(view, PC[0], PC[1])
        R = PR * k
        reach = max(3.0, 0.05 * R)
        x0, x1 = max(0, int(cx - R - reach - 2)), min(W, int(cx + R + reach + 3))
        y0, y1 = max(0, int(cy - R - reach - 2)), min(H, int(cy + R + reach + 3))
        if x1 <= x0 or y1 <= y0:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = xx + 0.5 - cx, yy + 0.5 - cy
        d = np.sqrt(dx * dx + dy * dy)
        near = np.abs(d - R) < reach + 2
        if not near.any():
            return
        L = light_dir(t)
        ux, uy = dx / np.maximum(d, 1e-3), dy / np.maximum(d, 1e-3)
        facing = np.clip(ux * L[0] + uy * L[1], 0, 1)  # how much this side of the limb faces the sun
        back = clamp(-L[2])  # sun behind: the whole ring lit
        front = clamp(L[2])
        lit = 0.35 * back + facing * (0.65 * back + 1.1 * front + 0.9 * (1 - back - front))
        lit = np.clip(lit, 0, 1.3) * fade
        out = np.clip(1 - (d - R) / reach, 0, 1) ** 2.2 * (d >= R)
        line = np.clip(1.6 - np.abs(d - R - 0.6), 0, 1)
        glow_c, line_c, lime = ink("#3a1aa6"), ink("#8f80ff"), ink("#d2ff4d")
        add = glow_c[None, None] * (out * lit * 0.9)[..., None]
        lc = line_c + (lime - line_c) * np.clip(facing * front * 1.4, 0, 1)[..., None]
        add += lc * (line * lit)[..., None]
        canvas[y0:y1, x0:x1, :3] = 1 - (1 - canvas[y0:y1, x0:x1, :3]) * (1 - np.clip(add, 0, 1))

    def lights(self, canvas, view, t, fade, day=False):
        """The wordmark in lights and the city round it. Everything simply comes up once, in place,
        and stays: the wordmark first, then the rest, spreading a little from it."""
        k = S0 * view[0]
        R = PR * k
        cx, cy = to_screen(view, PC[0], PC[1])
        x0, y0 = max(0, int(cx - R - 2)), max(0, int(cy - R - 2))
        x1, y1 = min(W, int(cx + R + 3)), min(H, int(cy + R + 3))
        if x1 - x0 < 3 or y1 - y0 < 3:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dx, dy = (xx + 0.5 - cx) / R, (yy + 0.5 - cy) / R
        r2 = dx * dx + dy * dy
        out = np.ones(dx.shape, np.float32)
        if day:
            # Lights go out as daylight reaches them.
            L = light_dir(t)
            out = np.clip(1 - 6 * (dx * L[0] + dy * L[1] + np.sqrt(np.clip(1 - r2, 0, 1)) * L[2]) * sun_strength(t), 0, 1)
        buf = np.zeros((H, W, 3), np.float32)
        a, b = CITY_UP
        if t > a:
            lvl = np.clip((t - a - 0.45 * np.sqrt(r2)) / (b - a), 0, 1)
            lvl = lvl * lvl * (3 - 2 * lvl)
            img = _view(city, x0, y0, x1 - x0, y1 - y0, cx, cy, R)
            # Far lights blur together and would fade; they're brightened by one smooth amount, the
            # same for all of them, so the city holds its brightness the whole way out.
            gain = min(2.2, max(1.0, (3.2 / (0.0018 * R)) ** 0.4))
            buf[y0:y1, x0:x1] = np.minimum(img * gain, 1.0) * (lvl * out * fade)[..., None]
        # The wordmark: a grid of lights up close, handing over to one solid shape from far off.
        up = mark_level(t) * fade
        mark = KIND == 0
        keep = 1.0
        if day:
            mx, my = LIGHTS[mark, 0], LIGHTS[mark, 1]
            keep = float(np.clip(1 - 6 * (mx * L[0] + my * L[1] + np.sqrt(np.clip(1 - mx * mx - my * my, 0, 1)) * L[2]) * sun_strength(t), 0, 1).mean())
        merged = smooth(prog(MARK_W / 30 * R, 14.0, 4.0))
        if up * keep > 0.004:
            sx, sy = cx + LIGHTS[mark, 0] * R, cy + LIGHTS[mark, 1] * R
            side = np.full(len(sx), 0.0043 * R)
            lv = 1.1 * (1 - 0.9 * merged) * up * keep
            square_points(buf, sx, sy, side, np.tile(COLS[0], (len(sx), 1)), np.full(len(sx), lv))
            pts = [np.round(np.c_[cx + p[:, 0] * R, cy + p[:, 1] * R] * 16).astype(np.int32) for p in self.polys]
            m = np.zeros((H, W), np.float32)
            cv2.fillPoly(m, pts, 1.0, cv2.LINE_AA, shift=4)
            for p in self.patches:
                cv2.fillPoly(m, [np.round(np.c_[cx + p[:, 0] * R, cy + p[:, 1] * R] * 16).astype(np.int32)], 1.0, cv2.LINE_AA, shift=4)
            buf += ink("#d2ff4d")[None, None] * (m * max(0.24, 0.52 * merged) * up * keep)[..., None]
        glow = bloom(buf)
        canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(glow, 0, 1))

    # -- the day side: pixel art on the year's grid
    def day_art(self, t, night_too=False):
        """The planet as the site draws it (coverYear), lit from wherever the sun is: an art-resolution
        image (premultiplied BGRA) and where it goes. Daylight arrives gradually: the sun's strength
        ramps up from nothing, so the lit side grows out of the dark pixel by pixel (the art's own
        ordered dither deciding which pixels catch it first) and climbs the ramp one ink at a time;
        afterwards the art's night side dissolves in the same way over the smooth one. `night_too`
        draws the whole disc as the art does at rest."""
        r = PR_ART
        x0, y0 = int(math.floor(PC_ART[0] - r - 2)), int(math.floor(PC_ART[1] - r - 2))
        x1, y1 = int(PC_ART[0] + r + 2) + 1, int(PC_ART[1] + r + 2) + 1
        yy, xx = np.mgrid[y0:y1, x0:x1]
        dx = (xx + 0.5 - PC_ART[0]) / r
        dy = (yy + 0.5 - PC_ART[1]) / r
        reach = dx * dx + dy * dy
        L = light_dir(t)
        sun = 1.0 if night_too else sun_strength(t)
        facing = dx * L[0] + dy * L[1]
        light = np.maximum(0, facing + np.sqrt(np.clip(1 - reach, 0, 1)) * L[2]) * sun
        land = np.where(land_field(dx, dy, 1.0) > LAND, 0.16, 0.0)
        th = dith._bayer8()[(yy + 5) & 7, (xx + 3) & 7]
        ramp = np.stack([ink(c_) for c_ in RAMP])
        step = np.clip(np.floor(np.minimum(1, light * 0.95 + land * min(1.0, sun * 1.5)) * (len(RAMP) - 1) + th), 0, len(RAMP) - 1).astype(int)
        rgb = ramp[step]
        disc = reach <= 1
        key = (reach > 1) & (reach <= 1.1)
        # The lime rim catches the light as the sun climbs, pixel by pixel.
        rim_on = np.clip((facing - 0.2) * 2.5, 0, 1) * clamp((L[2] + 0.35) / 0.5) * sun
        lime = disc & (reach > 0.9) & (rim_on > th)
        rgb[key] = ink("#06041a")
        rgb[lime] = ink("#d2ff4d")
        if night_too:
            a = (disc | key).astype(np.float32)
        else:
            day = disc & (light * 0.95 * 5 > th * 0.999 + 0.02)
            night = disc & (night_art(t) > th)
            a = (day | lime | night).astype(np.float32)
            a[key] = smooth(prog(t, DAWN[0] + 0.3, DAWN[1]))
        img = np.zeros(rgb.shape[:2] + (4,), np.float32)
        img[..., :3] = rgb * a[..., None]
        img[..., 3] = a
        return img, (ART_ORG[0] + x0 * ART_PX, ART_ORG[1] + y0 * ART_PX)

    def draw(self, canvas, view, t, rest=False):
        """`rest`: the planet as the art draws it, whole (the end card)."""
        fade = smooth(prog(t, 0.0, 0.7))
        if not rest:
            self.night(canvas, view, t, 0.35 + 0.65 * fade)
        if t > DAWN[0] - 0.4 or rest:
            img, org = self.day_art(t, night_too=rest or t > DAWN[1] + 1.2)
            comp.draw(canvas, img, ART_PX, org, view[0], view[1], view[2], pixel_art=True)
        self.lights(canvas, view, t, fade, day=t > DAWN[0] - 0.4)
        self.rim(canvas, view, t, 0.2 + 0.8 * fade)


# ------------------------------------------------------------------ the year's digits, without the planet and its dots


@lru_cache(maxsize=1)
def digits():
    """The year's numerals and their glow, drawn by the site's own code without the planet and its
    ring (capture/year6.mjs), split into the 2 left of the planet and the 26 right of it."""
    img = comp.load(ROOT / "assets" / "v6" / "year-digits.png").copy()
    left = img.copy()
    left[:, int(PC_ART[0]) :] = 0
    right = img.copy()
    right[:, : int(PC_ART[0])] = 0
    return left, right


@lru_cache(maxsize=1)
def _digit_dist():
    img = digits()[0]
    yy, xx = np.mgrid[0 : img.shape[0], 0 : img.shape[1]]
    dist = np.hypot(xx + 0.5 - PC_ART[0], (yy + 0.5 - PC_ART[1]) * 0.8)
    th = np.tile(dith._bayer8(), (img.shape[0] // 8 + 1, img.shape[1] // 8 + 1))[: img.shape[0], : img.shape[1]]
    return dist.astype(np.float32), th


def draw_digits(canvas, view, t):
    """The year unfolds from its planet with the sunrise: a slow edge of light passes outward through
    the digits, filling them in dot by dot through the dither, while they ease the last few pixels
    away from the planet. Nothing shoots in: it starts from rest and glides to rest."""
    p = prog(t, *DIGITS)
    if p <= 0:
        return
    dist, th = _digit_dist()
    edge = 44.0
    far = float(dist.max()) + edge
    front = PR_ART * 0.8 + (far - PR_ART * 0.8) * (0.5 - 0.5 * math.cos(math.pi * min(1.0, p / 0.92)))
    e = 1 - (1 - smooth(p) * 0.35 - p * 0.65) ** 3
    for img, side in zip(digits(), (-1, 1)):
        if p < 1:
            img = img * (np.clip((front - dist) / edge, 0, 1) > th * 0.98 + 0.01)[..., None]
        dx = -side * 15.0 * (1 - e) * ART_PX
        comp.draw(canvas, img.astype(np.float32), ART_PX, (ART_ORG[0] + dx, ART_ORG[1]), view[0], view[1], view[2], pixel_art=True)


# ------------------------------------------------------------------ the orbit

# The site rounds each ring dot to a pixel and fills a 2x2 block from there, so the dots' centres sit
# one art pixel right of and below the ellipse it computes; the rocket rides through their centres.
ORB_C = (ART_ORG[0] + (PC_ART[0] + 1) * ART_PX, ART_ORG[1] + (PC_ART[1] + 1) * ART_PX)
RING_STEPS = 52


def orbit_point(phi):
    """Stage position and depth (+1 nearest us) at angle phi on the orbit (the site's ring angle:
    0 at its right end, pi/2 its nearest point below the planet)."""
    p = np.array(ORB_C) + ORB_A * math.cos(phi) * ORB_M + ORB_B * math.sin(phi) * ORB_N
    return p, math.sin(phi)


def orbit_velocity(phi, dphi):
    """Stage velocity for an angular speed dphi (rad/s), and the share of the rocket's length that
    shows (1 broadside, down to sin(i) when it's heading straight at us or away)."""
    v = dphi * (-ORB_A * math.sin(phi) * ORB_M + ORB_B * math.cos(phi) * ORB_N)
    show = math.sqrt(math.sin(phi) ** 2 + (ORB_B / ORB_A) ** 2 * math.cos(phi) ** 2)
    return v, show


def ring_dots():
    """The site's ring: (art x, art y of the 2x2 block's corner, angle, front)."""
    out = []
    r = PR_ART
    for step in range(RING_STEPS):
        ang = step / RING_STEPS * 2 * math.pi
        ex, ey = math.cos(ang) * r * 1.62, math.sin(ang) * r * 0.36
        x = round(PC_ART[0] + ex * math.cos(-0.32) - ey * math.sin(-0.32))
        y = round(PC_ART[1] + ex * math.sin(-0.32) + ey * math.cos(-0.32))
        out.append((x, y, ang, math.sin(ang) > 0))
    return out


RING = ring_dots()


def draw_ring(canvas, view, front, alpha=1.0, shown=None, glow=None):
    """The ring's dots on the art's grid, lime in front and dim olive behind (drawn before the
    planet so it hides them). `shown(angle)` -> 0..1 reveals dots; `glow(angle)` -> 0..1 brightens
    the ones the rocket has just passed."""
    lime, dark, pale = ink("#d2ff4d"), ink("#768e36"), ink("#ebffaf")
    layer = np.zeros((H, W, 4), np.float32)
    any_ = False
    for x, y, ang, is_front in RING:
        if is_front != front:
            continue
        a = alpha * (shown(ang) if shown is not None else 1.0)
        if a <= 0.004:
            continue
        col = lime if is_front else dark
        if glow is not None:
            g = glow(ang)
            col = col + ((pale if is_front else lime) - col) * g
        sx0, sy0 = to_screen(view, ART_ORG[0] + x * ART_PX, ART_ORG[1] + y * ART_PX)
        sx1, sy1 = to_screen(view, ART_ORG[0] + (x + 2) * ART_PX, ART_ORG[1] + (y + 2) * ART_PX)
        c = (float(col[0]) * a, float(col[1]) * a, float(col[2]) * a, a)
        cv2.rectangle(layer, (int(round(sx0 * 16)), int(round(sy0 * 16))), (int(round(sx1 * 16)) - 1, int(round(sy1 * 16)) - 1),
                      c, -1, cv2.LINE_AA, shift=4)
        any_ = True
    if any_:
        canvas *= 1 - layer[..., 3:4]
        canvas += layer


def planet_cover(view, shape=(H, W)):
    """The planet's disc (with its keyline) as screen coverage, for hiding what passes behind it."""
    k = S0 * view[0]
    cx, cy = to_screen(view, ART_ORG[0] + PC_ART[0] * ART_PX, ART_ORG[1] + PC_ART[1] * ART_PX)
    R = PR * k * math.sqrt(1.1)
    yy, xx = np.mgrid[0 : shape[0], 0 : shape[1]].astype(np.float32)
    d = np.hypot(xx + 0.5 - cx, yy + 0.5 - cy)
    return np.clip(R - d + 0.5, 0, 1)


# ------------------------------------------------------------------ the launch: the site's own pad, below the year

LAUNCH_LIFT = K.LIFT  # liftoff, in film seconds
LAUNCH_CLIMB = K.DROP_IN - K.LIFT


@lru_cache(maxsize=1)
def launch_geometry():
    """The cover's launch art laid on the year's own pixel grid (same art-pixel size, whole-pixel
    offset), its pad far enough below the year to stay out of frame until the camera eases back."""
    base, trail, order, path = motion.launch_assets()
    pad_art = path[0, :2]
    want = (657.0, 1041.0)
    kx = round((want[0] - pad_art[0] * ART_PX - ART_ORG[0]) / ART_PX)
    ky = round((want[1] - pad_art[1] * ART_PX - ART_ORG[1]) / ART_PX)
    org = (ART_ORG[0] + kx * ART_PX, ART_ORG[1] + ky * ART_PX)
    # The horizon's planet, fitted to the art (site stage px -> its art px).
    art = motion.meta("cover")["art"][0]
    sx = art["cw"] / art["w"]
    c_art = ((1270.96 - art["x"]) / sx, (2107.44 - art["y"]) / sx)
    r_art = 1455.32 / sx
    return org, c_art, r_art


def launch_to_stage(ax, ay):
    org, _, _ = launch_geometry()
    return org[0] + ax * ART_PX, org[1] + ay * ART_PX


PAD = launch_to_stage(*motion.launch_assets()[3][0, :2])
REVEAL_FOCUS = (ART_ORG[0] + 180 * ART_PX, PAD[1] - (968 - 540) / (S0 / REVEAL_D))


@lru_cache(maxsize=1)
def horizon_art():
    """The launch planet's cap as art pixels (the site's ramp and light, its patches, a lit limb),
    and the art pixel of its top-left corner."""
    org, c, r = launch_geometry()
    x0, x1 = int(c[0] - r - 6), int(c[0] + r + 6)
    y0, y1 = int(c[1] - r - 6), int(c[1] + r + 6)
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32) + 0.5
    dx, dy = (xx - c[0]) / r, (yy - c[1]) / r
    reach = dx * dx + dy * dy
    inside = reach <= 1
    nz = np.sqrt(np.clip(1 - reach, 0, 1))
    lx, ly, lz = -0.55, -0.6, 0.58
    lit = np.clip(0.06 + (dx * lx + dy * ly + nz * lz) * 0.98, 0, 1)
    L = dith.fbm3(xx / 37.0 + 3, yy / 37.0 + 7, np.full_like(xx, 1.7), 5)
    patch = np.clip((L - 0.47) / 0.12, 0, 1)
    v = lit * (0.55 + 0.45 * patch) + patch * 0.05
    th = dith._bayer8()[(yy.astype(int) + 5) & 7, (xx.astype(int) + 3) & 7]
    ramp = np.stack([ink(c_) for c_ in RAMP])
    level = np.clip(np.floor(v * 4.6 + th * 0.9), 0, len(RAMP) - 2).astype(int)
    rgb = ramp[level]
    limb = np.sqrt(reach)
    rgb[inside & (limb > 1 - 1.2 / r) & (lit > 0.3)] = ink("#d9d2ff")
    rgb[inside & (limb > 1 - 2.6 / r) & (limb <= 1 - 1.2 / r) & (lit > 0.45)] = ink("#8f80ff")
    # A dithered breath of air above the limb.
    out = (limb > 1) & (limb < 1 + 4.0 / r)
    facing = np.clip(-(dx * lx + dy * ly) / np.maximum(limb, 1e-6), 0, 1)
    air = np.clip(1 - (limb - 1) * r / 4.0, 0, 1) ** 1.6 * (0.3 + 0.7 * facing)
    airm = out & (air > th)
    rgb[airm] = ink("#3a1aa6")
    a = (inside | airm).astype(np.float32)
    img = np.zeros(rgb.shape[:2] + (4,), np.float32)
    img[..., :3] = rgb * a[..., None]
    img[..., 3] = a
    return img, (x0, y0)


@lru_cache(maxsize=1)
def scenery_art():
    """The art's pad, tower, buildings and clouds: everything standing on the horizon (the art's own
    planet is replaced by the whole one above)."""
    base, trail, order, path = motion.launch_assets()
    org, c, r = launch_geometry()
    h, w = base.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32) + 0.5
    depth = r - np.hypot(xx - c[0], yy - c[1])
    keep = np.clip((22 - depth) / 9, 0, 1)
    keep *= np.clip((w - 2 - xx) / 14, 0, 1) * np.clip((h - 2 - yy) / 10, 0, 1)
    return (base * keep[..., None]).astype(np.float32)


def launch_s(t):
    """How far along the art's arc the rocket is (0 on the pad, 1 at the arc's end)."""
    return prog(t, LAUNCH_LIFT, LAUNCH_LIFT + LAUNCH_CLIMB) ** 2.0


def launch_point(s):
    """Stage position and heading on the art's arc."""
    path = motion.launch_assets()[3]
    k = int(np.searchsorted(path[:, 2], s))
    k = min(max(k, 1), len(path) - 1)
    a = path[k - 1]
    b = path[k]
    f = (s - a[2]) / max(1e-6, b[2] - a[2])
    hx, hy = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
    j0, j1 = max(0, k - 6), min(len(path) - 1, k + 6)
    ang = math.atan2(path[j1, 1] - path[j0, 1], path[j1, 0] - path[j0, 0]) if s > 0.002 else -math.pi / 2
    return np.array(launch_to_stage(hx, hy)), ang


def draw_launch(canvas, view, t):
    """The launch planet, the pad and its scenery, the smoke and the trail drawing itself up the arc."""
    m, fx, fy = view
    org, c, r = launch_geometry()
    img, (x0, y0) = horizon_art()
    comp.draw(canvas, img, ART_PX, (org[0] + x0 * ART_PX, org[1] + y0 * ART_PX), m, fx, fy, pixel_art=True)
    comp.draw(canvas, scenery_art(), ART_PX, org, m, fx, fy, pixel_art=True)
    base, trail, order, path = motion.launch_assets()
    s = launch_s(t)
    trail_alpha = 1 - smooth(prog(t, LAUNCH_LIFT + LAUNCH_CLIMB + 0.6, LAUNCH_LIFT + LAUNCH_CLIMB + 3.2))
    if trail_alpha > 0.002 and s > 0:
        vis = (order >= 0) & (order <= max(0.0, s - 0.03)) & (order < 0.93)
        lit = (trail * vis[..., None]).astype(np.float32)
        comp.draw(canvas, lit, ART_PX, org, m, fx, fy, pixel_art=True, opacity=trail_alpha)
    if t > LAUNCH_LIFT - 0.7:
        px = dith.Px(view)
        p0 = PAD
        u = t - (LAUNCH_LIFT - 0.5)
        puffs = [(0.06 * k, p0[0] + (k - 6) * 8, p0[1] + 6, (k - 6) * 30, -5 - 5 * (k % 3), 44 + 8 * (k % 4), 2.8) for k in range(13)]
        puffs += [(0.55 + 0.07 * k, p0[0] + (k - 4) * 12, p0[1] + 2, (k - 4) * 42, -8 - 3 * (k % 2), 58 + 10 * (k % 3), 3.2) for k in range(9)]
        scenes.smoke(px, puffs, u, ("#4b36c4", "#9c8cff", "#e6e1ff"))
        px.composite(canvas)
