"""The T3 Wrapped trailer, motion version: the v2 flight through space carries the camera between
chapters, and each chapter is a set piece drawn by `scenes.py` (its own camera and animated objects).

    python3 render/motion.py                  # out/t3-wrapped-trailer.mp4 (+ music if present)
    python3 render/motion.py --at 1.2 5.0     # stills in out/stills
    python3 render/motion.py --range 3 9      # a section -> out/section.mp4

World units: x and y in stage CSS pixels, z in "framing distances" (a chapter's words fill the frame
at distance 1). Each chapter is a stack of planes: words at its z, the set, bright cloud and veil
behind it. Times sit on the soundtrack's 100 BPM grid (beat 0.6 s).
"""

import json
import math
import subprocess
import sys
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import comp  # noqa: E402
import scenes  # noqa: E402
from comp import FPS, H, HOME, S0, SH, SW, W, clamp, draw_grain, draw_rot, load, prog, smooth  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
FR = ROOT / "frames2"
OLD = ROOT / "frames"
LA = ROOT / "assets" / "launch"
OUT = ROOT / "out"
comp.GRAIN = ROOT / "assets" / "grain.png"

BEAT = 0.6
G = 2.0  # distance between chapters
LEAD = 0.12  # a chapter starts building this long before its cut
FLY_IN, FLY_OUT = 0.6, 0.9  # a journey runs from cut - FLY_OUT to cut + FLY_IN
DEPTH = {"set": 0.32, "bright": 0.62, "veil": 1.05, "sky": 4.0}

# ------------------------------------------------------------------ the route

STOPS = [
    # name, source chapter, cut (arrival), world x, world y: one map, travelled left to right
    ("cover", "cover", 0.0, 0, 0),
    ("tokens", "tokens", 9.6, 1900, -650),
    ("threads", "threads", 14.4, 3700, -650),
    ("places", "places", 19.2, 5500, -350),
    ("calendar", "calendar", 24.0, 7300, -350),
    ("clock", "clock", 28.8, 9000, 350),
    ("models", "models", 33.6, 10800, 350),
    ("money", "money", 38.4, 12600, 350),
    ("shipped", "shipped", 43.2, 14300, 1050),
    ("question", "archetype", 48.0, 16100, 1050),
    ("summary", "summary", 55.2, 17900, 1050),
    ("end", "cover", 60.0, 19700, 1050),
]
NAMES = [s[0] for s in STOPS]
DROP = 50.4
END = 64.2
TOTAL = 64.8

KEEP = {
    "cover": (64, 1440, 120, 800),
    "tokens": (64, 1440, 100, 760),
    "threads": (64, 1440, 170, 670),
    "places": (64, 1460, 90, 810),
    "calendar": (60, 1430, 160, 760),
    "clock": (64, 1390, 90, 790),
    "models": (64, 1330, 150, 760),
    "money": (64, 1270, 130, 710),
    "shipped": (64, 1400, 90, 810),
    "question": (64, 1270, 200, 680),
    "summary": (64, 1300, 130, 700),
    "end": (380, 1120, 60, 840),
}
MARGIN = 40.0


def framed(box, z, margin=MARGIN):
    """The focus that keeps `box` in frame at zoom z, centred on it when it fits, never past the stage."""
    out = []
    for lo, hi, home, size in ((box[0], box[1], HOME[0], SW), (box[2], box[3], HOME[1], SH)):
        half = size / 2 / z
        edge_lo, edge_hi = half, size - half
        want_lo, want_hi = hi + margin - half, lo - margin + half
        centre = (lo + hi) / 2
        f = clamp(centre, want_lo, want_hi) if want_lo <= want_hi else want_hi
        out.append(clamp(f, edge_lo, edge_hi) if edge_lo <= edge_hi else home)
    return out


def stop_cut(i):
    return STOPS[i][2]


def arrive(i):
    return 0.0 if i == 0 else stop_cut(i) + FLY_IN


def depart(i):
    return END + 5 if i == len(STOPS) - 1 else stop_cut(i + 1) - FLY_OUT


def zw(i):
    return 0.0  # every chapter sits on the same plane of the map; we travel across, not into


def hold_d(i, t):
    """Distance to the chapter's words while we're at it: the scene's own camera, or a slow push."""
    sc = scenes.SCENES.get(NAMES[i])
    if sc is not None and sc.cam is not None:
        return 1.0 / sc.cam(t - stop_cut(i))[0]
    a, b = arrive(i), depart(i)
    d0, d1 = (1.0, 0.82) if NAMES[i] == "question" else (1.0, 0.92)
    if i == len(STOPS) - 1:
        b = END
    if i == 0:
        # The opening: close on the pad, pulling back as the rocket climbs, then leaning in.
        reveal = comp.in_out_sine(prog(t, 0.45, 3.05))
        return (0.48 + (1.0 - 0.48) * reveal) - 0.03 * prog(t, 3.05, b)
    if NAMES[i] == "question":
        # Leaning in under the question, a jolt forward on the answer, then settling in.
        d = 1.0 - 0.12 * prog(t, a, DROP) ** 1.4
        d -= 0.04 * comp.out_expo(prog(t, DROP - 0.04, DROP + 0.5))
        d -= 0.02 * prog(t, DROP + 0.5, b)
        return d
    return d0 + (d1 - d0) * prog(t, a, b)


def hold_xy(i, t):
    name, _, _, x, y = STOPS[i]
    sc = scenes.SCENES.get(name)
    if sc is not None and sc.cam is not None:
        z, fx, fy = sc.cam(t - stop_cut(i))
        return x + fx - HOME[0], y + fy - HOME[1]
    d = hold_d(i, t)
    fx, fy = framed(KEEP[name], 1 / d)
    if name == "question":
        # Centred on the question; the answer's framing takes over as it lands.
        qx, qy = framed((300, 1200, 260, 590), 1 / d)
        k = smooth(prog(t, DROP - 0.34, DROP + 0.08))
        fx, fy = qx + (fx - qx) * k, qy + (fy - qy) * k
    if name not in ("cover", "question", "end"):
        # A gentle drift while we're here, alternating sides stop to stop.
        side = 1 if i % 2 else -1
        p = prog(t, arrive(i), depart(i))
        fx += side * 36 * (p - 0.5)
        fy += -side * 12 * (p - 0.5)
    if name == "cover":
        # The opening starts on the pad and tilts up with the climb.
        reveal = comp.in_out_sine(prog(t, 0.45, 3.05))
        z = 1 / d
        px, py = clamp(1085, SW / 2 / z, SW - SW / 2 / z), clamp(640, SH / 2 / z, SH - SH / 2 / z)
        fx, fy = px + (fx - px) * reveal, py + (fy - py) * reveal
    return x + fx - HOME[0], y + fy - HOME[1]


def hermite(p, a, b, va, vb, span):
    p2, p3 = p * p, p * p * p
    return (2 * p3 - 3 * p2 + 1) * a + (p3 - 2 * p2 + p) * va * span + (-2 * p3 + 3 * p2) * b + (p3 - p2) * vb * span


def camera(t):
    """Camera world position (x, y, z) at time t: holding at a chapter, or flying between two."""
    n = len(STOPS)
    for i in range(n):
        a = -1e9 if i == 0 else arrive(i)
        b = 1e9 if i == n - 1 else depart(i)
        if a <= t <= b:
            tt = max(t, 0.0)
            x, y = hold_xy(i, tt)
            return x, y, zw(i) - hold_d(i, tt)
    for i in range(n - 1):
        a, b = depart(i), arrive(i + 1)
        if a < t < b:
            j = i + 1
            p = (t - a) / (b - a)
            span = b - a
            e = 1e-3
            za, zb = zw(i) - hold_d(i, a), zw(j) - hold_d(j, b)
            va = (hold_d(i, a - e) - hold_d(i, a)) / e
            vb = (hold_d(j, b) - hold_d(j, b + e)) / e
            xa, ya = hold_xy(i, a)
            xb, yb = hold_xy(j, b)
            return (hermite(p, xa, xb, 0, 0, span), hermite(p, ya, yb, 0, 0, span), hermite(p, za, zb, va, vb, span))
    raise ValueError(t)


def roll(t):
    """Bank into the turns: a little roll from sideways acceleration, only while flying."""
    h = 1 / 60
    x0, _, _ = camera(t - h)
    x1, _, _ = camera(t)
    x2, _, _ = camera(t + h)
    acc = (x2 - 2 * x1 + x0) / (h * h)
    return clamp(-acc * 0.0000045, -0.06, 0.06)


def shake(t):
    """The launch rumble."""
    amp = 3.2 * smooth(prog(t, 0.3, 0.6)) * (1 - smooth(prog(t, 0.9, 2.4)))
    if amp <= 0:
        return 0.0, 0.0
    return amp * math.sin(t * 61.0) * math.cos(t * 23.0), amp * math.sin(t * 47.0 + 1.3)


def speed(t):
    """How fast the picture moves, in frame widths per second."""
    x0, y0, z0 = camera(t - 1 / 120)
    x1, y1, z1 = camera(t + 1 / 120)
    d = max(0.05, -(z0 + z1) / 2)
    return (math.hypot(x1 - x0, y1 - y0) * S0 / d / W + abs(z1 - z0) / d) * 60


# ------------------------------------------------------------------ sources


@lru_cache(maxsize=None)
def meta(src):
    p = FR / src / "meta.json"
    return json.loads(p.read_text())


def plate(src, file):
    p = FR / src / "plates" / file
    return p if p.exists() else OLD / src / "plates" / file


PAD_X, PAD_Y = 220, 170  # nebula pixels added around each layer by reflection


@lru_cache(maxsize=48)
def feathered(src, layer):
    """A nebula layer that fades out at its own edges (inside the margin that's off-screen when a
    chapter is framed), padded with clear sky so it can travel without showing a border."""
    img = load(plate(src, f"{layer}.png")).copy()
    h, w = img.shape[:2]
    ex, ey = (120.0, 80.0) if layer != "set" else (1.0, 1.0)
    fx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / ex, 0, 1)
    fy = np.clip(np.minimum(np.arange(h), h - 1 - np.arange(h)) / ey, 0, 1)
    mask = np.outer(fy, fx).astype(np.float32)
    mask = mask * mask * (3 - 2 * mask)
    img *= mask[..., None]
    return cv2.copyMakeBorder(img, PAD_Y, PAD_Y, PAD_X, PAD_X, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))


@lru_cache(maxsize=48)
def star_pixels(src, layer):
    """The single bright pixels in a nebula layer: its stars."""
    img = feathered(src, layer)
    a = img[..., 3]
    lum = img[..., :3].mean(-1) / np.maximum(a, 1e-3)
    local = cv2.blur(lum, (5, 5))
    ys, xs = np.where((a > 0.9) & (lum > 0.55) & (lum - local > 0.2))
    rng = np.random.default_rng(len(src) * 31 + len(layer))
    phase = rng.uniform(0, 2 * math.pi, len(xs))
    freq = rng.uniform(0.35, 1.25, len(xs))
    glint = rng.random(len(xs)) < 0.06
    return ys, xs, phase, freq, glint


def twinkled(src, layer, t):
    img = feathered(src, layer)
    ys, xs, phase, freq, glint = star_pixels(src, layer)
    if len(xs) == 0:
        return img
    out = img.copy()
    wave = 0.5 + 0.5 * np.sin(2 * math.pi * freq * t + phase)
    f = (0.42 + 0.58 * wave**2).astype(np.float32)
    out[ys, xs, :3] *= f[:, None]
    # A few stars catch the light: a brief four-point glint at their brightest.
    g = glint & (wave > 0.93)
    if g.any():
        gy, gx = ys[g], xs[g]
        strength = ((wave[g] - 0.93) / 0.07).astype(np.float32)[:, None] * 0.75
        hgt, wid = out.shape[:2]
        for oy, ox in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            yy = np.clip(gy + oy, 0, hgt - 1)
            xx = np.clip(gx + ox, 0, wid - 1)
            src_px = img[gy, gx]
            out[yy, xx] = out[yy, xx] * (1 - strength * src_px[:, 3:4]) + src_px * strength
    return out


def content_frame(src, index):
    frames = meta(src).get("frames", 0)
    if frames and 0 <= index < frames:
        return FR / src / "content" / f"{index:04d}.png"
    if index < 0 and frames:
        return FR / src / "content" / "0000.png"
    return plate(src, "content.png")


# ------------------------------------------------------------------ stars


def _make_stars():
    rng = np.random.default_rng(7)
    n = 3400
    zmax = zw(len(STOPS) - 1) + 8
    z = rng.uniform(-2, zmax, n)
    # Around the route at that depth.
    xs = np.array([s[3] for s in STOPS], float)
    ys = np.array([s[4] for s in STOPS], float)
    zs = np.array([zw(i) for i in range(len(STOPS))], float)
    cx = np.interp(z, zs, xs)
    cy = np.interp(z, zs, ys)
    x = cx + rng.uniform(-1, 1, n) * SW / 2 * 6.5
    y = cy + rng.uniform(-1, 1, n) * SH / 2 * 6.5
    bright = rng.uniform(0.25, 1.0, n) ** 1.6
    freq = rng.uniform(0.3, 1.3, n)
    phase = rng.uniform(0, 2 * math.pi, n)
    pick = rng.random(n)
    col = np.where(pick[:, None] < 0.7, [1.0, 1.0, 1.0], np.where(pick[:, None] < 0.9, [1.0, 0.84, 0.86], [0.8, 0.93, 1.0]))
    return x, y, z, bright, freq, phase, col.astype(np.float32)  # col is BGR


STARS = _make_stars()


def project(px, py, pz, cam, rot):
    cx, cy, cz = cam
    e = pz - cz
    ok = e > 0.06
    e = np.where(ok, e, 1)
    sx = (px - cx) * S0 / e
    sy = (py - cy) * S0 / e
    c, s = math.cos(rot), math.sin(rot)
    return W / 2 + c * sx - s * sy, H / 2 + s * sx + c * sy, e, ok


def draw_stars(canvas, t, cam, rot, prev_cam, sk, boost=1.0):
    x, y, z, bright, freq, phase, col = STARS
    X, Y, E, ok = project(x, y, z, cam, rot)
    PX, PY, _, _ = project(x, y, z, prev_cam, rot)
    vis = ok & (E < 7.5) & (X > -40) & (X < W + 40) & (Y > -40) & (Y < H + 40)
    if not vis.any():
        return
    layer = np.zeros((H, W, 3), np.float32)
    tw = 0.55 + 0.45 * np.sin(2 * math.pi * freq * t + phase)
    alpha = np.clip(bright * tw * boost, 0, 1) * (1 - smooth_arr((E - 4.5) / 3.0)) * smooth_arr((E - 0.06) / 0.35)
    size = np.clip(0.7 + 1.5 / E, 1.0, 4.0)
    for i in np.where(vis & (alpha > 0.02))[0]:
        x1, y1 = X[i] + sk[0], Y[i] + sk[1]
        x0, y0 = PX[i] + sk[0], PY[i] + sk[1]
        c = tuple(float(v) * float(alpha[i]) for v in col[i])
        s = int(round(size[i]))
        if (x1 - x0) ** 2 + (y1 - y0) ** 2 < 2.0:
            xi, yi = int(round(x1)), int(round(y1))
            cv2.rectangle(layer, (xi, yi), (xi + s - 1, yi + s - 1), c, -1)
        else:
            cv2.line(layer, (int(round(x0)), int(round(y0))), (int(round(x1)), int(round(y1))), c, max(1, s - 1), cv2.LINE_AA)
    # Light adds: stars brighten what's behind them without darkening it.
    canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(layer, 0, 1))


def smooth_arr(p):
    p = np.clip(p, 0, 1)
    return p * p * (3 - 2 * p)


# ------------------------------------------------------------------ planes


def plane_view(i, delta, cam):
    """Zoom and focus for a plane `delta` behind stop i's words, seen from `cam`."""
    _, _, _, xw, yw = STOPS[i]
    e = zw(i) + delta - cam[2]
    if e <= 0.002:
        return None
    m = (1 + delta) / e
    fx = HOME[0] + (cam[0] - xw) / (1 + delta)
    fy = HOME[1] + (cam[1] - yw) / (1 + delta)
    return m, fx, fy, e


def plane_alpha(delta, e, words=False, leaving=True):
    return 1.0


def _unused_plane_alpha(delta, e, words=False, leaving=True):
    """Fades a plane in as we approach and out as it rushes past us."""
    scale = (1 + delta) / e
    near = 1 + delta
    a_in = smooth(prog(e, 1.5, 1.03)) if words else smooth(prog(scale, 0.42, 0.82))
    a_out = 1 - smooth(prog(scale, 1.22, 1.9) if words else prog(scale, 1.9, 4.6))
    return a_in * (a_out if leaving else 1.0)


def draw_plane(canvas, img, scale, off, view, rot, sk, opacity, pixel_art=False, replicate=False):
    m, fx, fy, _ = view
    draw_rot(canvas, img, scale, off, m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=opacity, pixel_art=pixel_art, replicate=replicate)


# ------------------------------------------------------------------ the opening and the cards

YEAR_SLICES = [(0, 95), (95, 187), (187, 254), (254, 360)]


@lru_cache(maxsize=8)
def year_slice(k):
    img = load(plate("cover", "art-1.png"))
    out = np.zeros_like(img)
    a, b = YEAR_SLICES[k]
    out[:, a:b] = img[:, a:b]
    return out


def pop(t, t0, dur=0.55, over=1.6):
    """Scale and opacity of a spring pop that starts at t0."""
    p = prog(t, t0, t0 + dur)
    if p <= 0:
        return 0.0, 0.0
    s = 1 + (over - 1) * 0  # keep a name for clarity
    c1, c3 = 1.70158 * over / 1.6, 1.70158 * over / 1.6 + 1
    e = 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2
    return 0.55 + 0.45 * e, min(1.0, p * 3)


def draw_year(canvas, view, rot, sk, t0, t, box=None, opacity=1.0):
    """The year, digit by digit; the planet zero lands a beat after the 2."""
    art = meta("cover")["art"][1]
    x, y, cw, ch = art["x"], art["y"], art["cw"], art["ch"]
    if box is not None:
        x, y, cw, ch = box
    sx = cw / art["w"]
    m, fx, fy, _ = view
    for k, start in enumerate([0.0, 0.11, 0.22, 0.33]):
        s, a = pop(t, t0 + start, 0.6, 1.8 if k == 1 else 1.5)
        if a <= 0:
            continue
        lo, hi = YEAR_SLICES[k]
        # Grow about the slice's own bottom middle.
        ax_, ay_ = x + (lo + hi) / 2 * sx, y + ch * 0.78
        sc = sx * s
        off = (ax_ - (lo + hi) / 2 * sc, ay_ - art["h"] * 0.78 * sc)
        draw_rot(canvas, year_slice(k), sc, off, m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=a * opacity, pixel_art=True)


@lru_cache(maxsize=4)
def launch_assets():
    base = load(LA / "scenery-base.png")
    trail = load(LA / "trail.png")
    order = np.load(LA / "order.npy")
    path = np.load(LA / "path.npy")
    return base, trail, order, path


LIFT, CLIMB = 0.62, 2.05  # liftoff time and how long the climb takes


def climb(t):
    p = prog(t, LIFT, LIFT + CLIMB)
    return p**1.75


@lru_cache(maxsize=1)
def rocket_sprite():
    """The art's rocket (pointing along the end of its arc), cut out and centred on its nose-to-tail line."""
    base, trail, order, path = launch_assets()
    mask = order > 0.955
    ys, xs = np.where(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    spr = np.zeros((y1 - y0, x1 - x0, 4), np.float32)
    spr[mask[y0:y1, x0:x1]] = trail[y0:y1, x0:x1][mask[y0:y1, x0:x1]]
    end = path[-1]
    # The sprite's anchor: the head of the arc, in sprite pixels.
    return spr, (end[0] - x0, end[1] - y0)


def draw_launch(canvas, view, rot, sk, t, show_rocket=True):
    base, trail, order, path = launch_assets()
    art = meta("cover")["art"][0]
    sx = art["cw"] / art["w"]
    m, fx, fy, _ = view
    draw_rot(canvas, base, sx, (art["x"], art["y"]), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, pixel_art=True)
    s = climb(t)
    # The trail up to the rocket; before liftoff, only the flame flickering on the pad.
    vis = (order >= 0) & (order <= max(0.0, s - 0.02)) & (order < 0.955)
    lit = trail * vis[..., None]
    ignite = 0.0
    if ignite > 0:
        flame = (order >= 0) & (order < 0.06) & ~vis
        flicker = 0.7 + 0.3 * math.sin(t * 53) * math.sin(t * 31)
        lit = lit + trail * flame[..., None] * ignite * flicker
    draw_rot(canvas, lit.astype(np.float32), sx, (art["x"], art["y"]), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, pixel_art=True)
    # The rocket at the head of its trail, turned along it.
    spr, (ax, ay) = rocket_sprite()
    k = int(np.searchsorted(path[:, 2], s))
    k = min(max(k, 1), len(path) - 1)
    hx, hy = path[k, 0], path[k, 1]
    if s >= 0.999:
        hx, hy = path[-1, 0], path[-1, 1]
    j0, j1 = max(0, k - 6), min(len(path) - 1, k + 6)
    ang = math.atan2(path[j1, 1] - path[j0, 1], path[j1, 0] - path[j0, 0])
    end_ang = math.atan2(path[-1, 1] - path[-8, 1], path[-1, 0] - path[-8, 0])
    if s <= 0.0:
        ang = -math.pi / 2
    turn = ang - end_ang
    up = 6
    big = cv2.resize(spr, (spr.shape[1] * up, spr.shape[0] * up), interpolation=cv2.INTER_NEAREST)
    pad = int(max(big.shape) * 0.8)
    big = cv2.copyMakeBorder(big, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    cxs, cys = ax * up + pad, ay * up + pad
    R = cv2.getRotationMatrix2D((cxs, cys), -math.degrees(turn), 1.0)
    big = cv2.warpAffine(big, R, (big.shape[1], big.shape[0]), flags=cv2.INTER_NEAREST)
    off = (art["x"] + hx * sx - cxs * sx / up, art["y"] + hy * sx - cys * sx / up)
    # Smoke billows out across the pad at liftoff; the engine burns behind the rocket.
    px = scenes.Px(view, rot, sk)
    pad = (art["x"] + path[0, 0] * sx, art["y"] + path[0, 1] * sx)
    puffs = [(LIFT - 0.15 + 0.06 * k, pad[0] + (k - 6) * 10, pad[1] + 4, (k - 6) * 34, -6 - 5 * (k % 3), 46 + 9 * (k % 4), 2.6) for k in range(13)]
    scenes.smoke(px, puffs, t, ("#4b36c4", "#9c8cff", "#e6e1ff"))
    if t > LIFT - 0.25 and s < 0.999:
        back = ang + math.pi
        length = 40 + 70 * smooth(prog(t, LIFT - 0.25, LIFT + 0.5))
        rx, ry = art["x"] + hx * sx, art["y"] + hy * sx
        scenes.flame(px, rx + math.cos(back) * 6, ry + math.sin(back) * 6, length, 9, t, dirx=math.cos(back), diry=math.sin(back))
    px.composite(canvas)
    if show_rocket:
        draw_rot(canvas, big, sx / up, off, m, fx, fy, dx=sk[0], dy=sk[1], rot=rot)


def draw_flyby(canvas, view, rot, sk, u, alpha):
    """The cover's rocket crossing the end card's sky, drawing its trail behind it."""
    p = prog(u, 1.0, 3.6)
    if p <= 0 or p >= 1:
        return
    spr, (ax, ay) = rocket_sprite()
    path = lambda q: (-120 + (SW + 240) * q, 46 + 60 * (2 * q - 1) ** 2)
    e = p
    hx, hy = path(e)
    px = scenes.Px(view, rot, sk)
    pts = [path(max(0.0, e - k * 0.012)) for k in range(26)]
    d, along = scenes.seg_dist(px, pts)
    v = np.clip(1 - d / (5 * (1 - along) + 1.5), 0, 1) * (1 - along) ** 1.2
    px.put(v > scenes.dith.TH * 0.9, scenes.ink("#e6e1ff"))
    px.put(v > 0.6, scenes.ink("#ffffff"))
    px.composite(canvas, alpha)
    nx, ny = path(min(1.0, e + 0.01))
    angle = math.atan2(ny - hy, nx - hx)
    end_ang = math.atan2(launch_assets()[3][-1, 1] - launch_assets()[3][-8, 1], launch_assets()[3][-1, 0] - launch_assets()[3][-8, 0])
    up = 6
    big = cv2.resize(spr, (spr.shape[1] * up, spr.shape[0] * up), interpolation=cv2.INTER_NEAREST)
    pad = int(max(big.shape) * 0.8)
    big = cv2.copyMakeBorder(big, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    cxs, cys = ax * up + pad, ay * up + pad
    R = cv2.getRotationMatrix2D((cxs, cys), -math.degrees(angle - end_ang), 1.0)
    big = cv2.warpAffine(big, R, (big.shape[1], big.shape[0]), flags=cv2.INTER_NEAREST)
    sc = 2.588 * 1.4
    m, fx, fy = view[0], view[1], view[2]
    draw_rot(canvas, big, sc / up, (hx - cxs * sc / up, hy - cys * sc / up), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=alpha)


def line_in(t, t0, dur=0.6, rise=30.0):
    p = prog(t, t0, t0 + dur)
    e = 1 - (1 - p) ** 3
    return (1 - e) * rise, min(1.0, p * 2.4)


def draw_card_part(canvas, src, name, view, rot, sk, t0, t, opacity=1.0, extra=1.0):
    parts = {p["name"]: p for p in meta(src)["parts"]}
    rise, a = line_in(t, t0)
    if a <= 0:
        return
    m, fx, fy, _ = view
    # `extra` grows the part about the frame's centre (the question rushing past on the drop).
    if extra != 1.0:
        x, y, w, h = parts[name]["box"]
        cxp, cyp = fx, fy
        mm = m * extra
        draw_rot(canvas, load(plate(src, f"{name}.png")), 0.5, (0, rise), mm, cxp, cyp, dx=sk[0], dy=sk[1], rot=rot, opacity=a * opacity)
        return
    draw_rot(canvas, load(plate(src, f"{name}.png")), 0.5, (0, rise), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=a * opacity)


# ------------------------------------------------------------------ a frame


def stop_words(canvas, i, t, view, rot, sk, alpha):
    name, src = STOPS[i][0], STOPS[i][1]
    m, fx, fy, e = view
    if name in scenes.SCENES:
        scenes.SCENES[name].draw(canvas, t, t - stop_cut(i), view, rot, sk, alpha)
        return
    if name == "cover":
        draw_launch(canvas, view, rot, sk, t)
        draw_year(canvas, view, rot, sk, 1.02, t)
        idx = int(round((t - 2.0) * FPS))
        if idx >= 0:
            title = FR / "cover" / "title" / f"{min(idx, 71):04d}.png"
            draw_rot(canvas, load(title), 0.5, (0, 0), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=alpha)
        return
    if name == "end":
        t0 = stop_cut(i)
        box = meta("cover")["art"][1]
        cw, ch = box["cw"] * 1.12, box["ch"] * 1.12
        draw_year(canvas, view, rot, sk, t0 - 0.05, t, box=(SW / 2 - cw / 2, 70, cw, ch), opacity=alpha)
        for k, part in enumerate(["head", "pill", "small", "fine"]):
            draw_card_part(canvas, "end", part, view, rot, sk, t0 + 0.8 + k * 0.25, t, alpha)
        draw_flyby(canvas, view, rot, sk, t - t0, alpha)
        return
    if name in scenes.SCENES:
        scenes.SCENES[name].draw(canvas, t, t - stop_cut(i), view, rot, sk, alpha)
        return
    if name == "question":
        t0 = stop_cut(i)
        out = prog(t, DROP - 0.42, DROP - 0.08)
        for k, part in enumerate(["q1", "q2"]):
            draw_card_part(canvas, "question", part, view, rot, sk, t0 - 0.05 + k * 0.16, t,
                           alpha * (1 - smooth(out)), extra=1 + 0.9 * out**1.5)
        if t >= DROP - 0.06:
            idx = int(round((t - (DROP - 0.06)) * FPS))
            draw_rot(canvas, load(content_frame("archetype", idx)), 0.5, (0, 0), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=alpha)
        return
    sc = scenes.SCENES.get(name)
    if sc is not None:
        sc.draw(canvas, t, t - stop_cut(i), view, rot, sk, alpha)
        return
    idx = int(round((t - (stop_cut(i) - LEAD)) * FPS))
    draw_rot(canvas, load(content_frame(src, idx)), 0.5, (0, 0), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=alpha)


GUIDE_LEAD = (0.25, 0.35)  # the rocket sets off a little before the camera and finishes after it


def guide_at(i, t):
    """The rocket's world position on the journey from stop i to i+1."""
    a, b = depart(i) - GUIDE_LEAD[0], arrive(i + 1) + GUIDE_LEAD[1]
    p = (t - a) / (b - a)
    xa, ya = STOPS[i][3], STOPS[i][4]
    if i == 0:
        # From where the launched rocket is, at the end of its trail.
        end = launch_assets()[3][-1]
        art = meta("cover")["art"][0]
        sx = art["cw"] / art["w"]
        xa, ya = art["x"] + end[0] * sx - HOME[0], art["y"] + end[1] * sx - HOME[1]
        p = (t - a) / (b - a)
        xb, yb = STOPS[1][3], STOPS[1][4]
        q = 1.4 * p ** 1.15
        return xa + (xb - xa) * q, ya + (yb - ya) * q - 90 * math.sin(math.pi * min(1.0, p))
    xb, yb = STOPS[i + 1][3], STOPS[i + 1][4]
    dx, dy = xb - xa, yb - ya
    n = math.hypot(dx, dy) or 1
    q = 0.05 + 1.35 * (p ** 1.1)
    bow = -150 * math.sin(math.pi * min(1.0, p))
    return xa + dx * q + (-dy / n) * bow * (1 if dx >= 0 else -1), ya + dy * q + (dx / n) * bow * (1 if dx >= 0 else -1) - 60


def draw_guide(canvas, t, cam, rot, sk):
    """The cover's rocket leads every journey between chapters, its trail drawn behind it."""
    for i in range(len(STOPS) - 1):
        a, b = depart(i) - GUIDE_LEAD[0], arrive(i + 1) + GUIDE_LEAD[1]
        if not (a <= t <= b):
            continue
        fade = (1.0 if i == 0 else smooth(prog(t, a, a + 0.25))) * (1 - smooth(prog(t, b - 0.3, b)))
        d = max(0.05, -cam[2])
        k = S0 / d
        c, s = math.cos(rot), math.sin(rot)

        def scr(x, y):
            dx, dy = (x - cam[0]) * k, (y - cam[1]) * k
            return W / 2 + sk[0] + c * dx - s * dy, H / 2 + sk[1] + s * dx + c * dy

        pts = [scr(*guide_at(i, max(a, t - j * 0.022))) for j in range(30)]
        layer = np.zeros((H, W, 4), np.float32)
        for j in range(len(pts) - 1):
            w = (1 - j / len(pts)) ** 1.5
            col = (0.95 * w, 0.88 * w, 0.9 * w, w)
            cv2.line(layer, (int(pts[j][0] * 4), int(pts[j][1] * 4)), (int(pts[j + 1][0] * 4), int(pts[j + 1][1] * 4)),
                     col, max(1, int(round(7 * w * k / S0))), cv2.LINE_AA, shift=2)
        layer *= fade
        canvas *= 1 - layer[..., 3:4]
        canvas += layer
        hx, hy = guide_at(i, t)
        nx, ny = guide_at(i, t + 0.01)
        ang = math.atan2(ny - hy, nx - hx)
        spr, (ax, ay) = rocket_sprite()
        path = launch_assets()[3]
        end_ang = math.atan2(path[-1, 1] - path[-8, 1], path[-1, 0] - path[-8, 0])
        up = 6
        big = cv2.resize(spr, (spr.shape[1] * up, spr.shape[0] * up), interpolation=cv2.INTER_NEAREST)
        pad = int(max(big.shape) * 0.8)
        big = cv2.copyMakeBorder(big, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
        cxs, cys = ax * up + pad, ay * up + pad
        R = cv2.getRotationMatrix2D((cxs, cys), -math.degrees(ang - end_ang), 1.0)
        big = cv2.warpAffine(big, R, (big.shape[1], big.shape[0]), flags=cv2.INTER_NEAREST)
        sc = 2.588 * 1.7
        draw_rot(canvas, big, sc / up, (hx - cxs * sc / up, hy - cys * sc / up), 1 / d, cam[0], cam[1], dx=sk[0], dy=sk[1], rot=rot, opacity=fade)


def world(i, p):
    """A point on stop i's stage, in world coordinates."""
    return STOPS[i][3] + p[0] - HOME[0], STOPS[i][4] + p[1] - HOME[1]


BADGE_FLIGHT = (54.25, 55.95)  # the persona's badge travels with us and settles onto the card


def draw_handoffs(canvas, t, cam, rot, sk):
    """Objects that carry the story from one chapter to the next."""
    d = max(0.05, -cam[2])
    # Your persona becomes your card: the badge flies over and settles into the card's emblem.
    a, b = BADGE_FLIGHT
    if a <= t <= b + 0.55:
        q = NAMES.index("question")
        sm = NAMES.index("summary")
        per = scenes.SCENES["question"]
        x0, y0, w0, h0 = per.c1["box"]
        card = scenes.pieces("summary")["canvases"]
        emb = next(c for c in card if c["w"] == 160)
        x1, y1, w1, h1 = emb["box"]
        p = comp.in_out_cubic(prog(t, a, b))
        c0 = world(q, (x0 + w0 / 2, y0 + h0 / 2))
        c1 = world(sm, (x1 + w1 / 2, y1 + h1 / 2))
        lift = -110 * math.sin(math.pi * p)
        cx, cy = c0[0] + (c1[0] - c0[0]) * p, c0[1] + (c1[1] - c0[1]) * p + lift
        size = w0 + (w1 - w0) * p
        img = per.badge((True, [1.02] * 4, [True] * 4))
        # It melts into the card's own emblem (drawn in the card's colours) as the card turns face up.
        fade = 1 - smooth(prog(t, b - 0.15, b + 0.55))
        draw_rot(canvas, img, size / 160, (cx - size / 2, cy - size / 2), 1 / d, cam[0], cam[1], dx=sk[0], dy=sk[1], rot=rot,
                 opacity=fade, pixel_art=True)
    # Your machines' lights fill your calendar: sparks rise off the globe and land on the first days.
    pl, ca = NAMES.index("places"), NAMES.index("calendar")
    a, b = depart(pl) - 0.15, arrive(ca) + 0.55
    if a <= t <= b:
        P = scenes.SCENES["places"]
        C = scenes.SCENES["calendar"]
        u_pl = a - stop_cut(pl)
        sources = []
        for name, lon, lat, ph in P.lights[::3]:
            x, y, z = P.project(scenes.sph(lon, lat), u_pl)
            if z > 0.15:
                sources.append(world(pl, (x, y)))
        cells = sorted((c for c in C.cells if c["opacity"] > 0.45), key=lambda c: c["x"])[:len(sources)]
        px = scenes.Px((1 / d, cam[0], cam[1]), rot, sk)
        amber, lime = scenes.ink("#ffd25c"), scenes.ink("#d2ff4d")
        for j, (src, cell) in enumerate(zip(sources, cells)):
            tgt = world(ca, (cell["x"] + cell["w"] / 2, cell["y"] + cell["h"] / 2))
            t0 = a + 0.02 * j
            g = prog(t, t0, t0 + 1.0)
            if g <= 0 or g >= 1:
                continue
            e = comp.in_out_cubic(g)
            mx, my = (src[0] + tgt[0]) / 2, min(src[1], tgt[1]) - 380
            for back in range(4):
                gg = max(0.0, e - back * 0.035)
                x = (1 - gg) ** 2 * src[0] + 2 * (1 - gg) * gg * mx + gg * gg * tgt[0]
                y = (1 - gg) ** 2 * src[1] + 2 * (1 - gg) * gg * my + gg * gg * tgt[1]
                m = (np.abs(px.X - x) < px.cell * (1.1 - back * 0.2)) & (np.abs(px.Y - y) < px.cell * (1.1 - back * 0.2))
                px.put(m, amber if back == 0 else lime)
        px.composite(canvas)


def live_stops(cam):
    d = max(0.05, -cam[2])
    return [i for i, s in enumerate(STOPS) if abs(s[3] - cam[0]) < 2600 * max(1.0, d) and abs(s[4] - cam[1]) < 1700 * max(1.0, d)]


def sky_weights(t):
    """Which chapter's sky we're under: one at a time, handing over mid-flight."""
    n = len(STOPS)
    for i in range(n - 1):
        a, b = depart(i), arrive(i + 1)
        if t < a:
            return {i: 1.0}
        if t < b:
            w = smooth(prog(t, a + 0.25, b - 0.2))
            return {i: 1 - w, i + 1: w}
    return {n - 1: 1.0}


def render_frame(t):
    cam = camera(t)
    prev = camera(t - 0.5 / FPS)
    rot = roll(t)
    sk = shake(t)
    canvas = comp.new_canvas()
    # Sky: the chapter we're leaving underneath, the next one fading over it.
    for i, w in sorted(sky_weights(t).items()):
        src = STOPS[i][1]
        v = plane_view(i, DEPTH["sky"], cam)
        if v:
            draw_plane(canvas, load(plate(src, "sky.png")), 0.5, (0, 0), v, rot, sk, w if i != min(sky_weights(t)) else 1.0, replicate=True)
    live = live_stops(cam)
    # Nebula planes, far to near: each chapter's clouds hand over to the next during the journey.
    weights = sky_weights(t)
    jobs = []
    for i in live:
        if weights.get(i, 0.0) <= 0.003:
            continue
        src = STOPS[i][1]
        for c in meta(src)["canvases"]:
            delta = DEPTH[c["layer"]]
            if i == 0 and t < 7.0:
                # Close to the world at the start, the nebula is far behind it: barely magnified.
                delta *= 1 + 7 * (1 - smooth(prog(t, 4.6, 7.0)))
            v = plane_view(i, delta, cam)
            if v is None:
                continue
            a = weights.get(i, 0.0)
            if a > 0.003:
                jobs.append((v[3], i, c, v, a))
    for e, i, c, v, a in sorted(jobs, key=lambda j: -j[0]):
        src = STOPS[i][1]
        if c["layer"] == "set" and v[0] < 1.0:
            # Sets are solid bodies cut off at the stage's edge: they never show smaller than the frame.
            v = (1.0, v[1], v[2], v[3])
        img = twinkled(src, c["layer"], t)
        sc = c["cw"] / c["w"]
        # The clouds keep moving on their own, the nearer ones a little faster.
        drift = {"veil": 7.0, "bright": 13.0, "set": 0.0}[c["layer"]] * (t - stop_cut(i))
        off = (c["x"] - PAD_X * sc - drift, c["y"] - PAD_Y * sc + drift * 0.25)
        draw_plane(canvas, img, sc, off, v, rot, sk, a, pixel_art=True)
    draw_stars(canvas, t, cam, rot, prev, sk, boost=1 + 0.9 * min(1.0, speed(t) / 1.2))
    # The dimmer and the words, far to near.
    words = []
    for i in live:
        v = plane_view(i, 0.0, cam)
        if v is None:
            continue
        # Words never shrink below the frame: art that bleeds off the stage would show its edges.
        # Arriving, they hold full size and build in place while the nebula rushes in around them.
        if v[0] < 1.0:
            v = (1.0, v[1], v[2], v[3])
        a = plane_alpha(0.0, v[3], words=True, leaving=t > depart(i) - 0.05)
        if i == 0 and t < depart(0):
            a = 1.0  # the opening starts close on the pad: nothing is rushing past yet
        if a > 0.003:
            words.append((v[3], i, v, a))
    words.sort(key=lambda j: -j[0])
    for e, i, v, a in words:
        src = STOPS[i][1]
        if STOPS[i][0] != "end":
            draw_plane(canvas, load(plate(src, "scrim.png")), 0.5, (0, 0), v, rot, sk, a)
    draw_grain(canvas)
    for e, i, v, a in words:
        stop_words(canvas, i, t, v, rot, sk, a)
    draw_guide(canvas, t, cam, rot, sk)
    draw_handoffs(canvas, t, cam, rot, sk)
    fade = 1 - smooth(prog(t, END, TOTAL))
    return canvas[..., :3] * fade


def in_flight(t):
    return any(depart(i) - 0.02 < t < arrive(i + 1) + 0.02 for i in range(len(STOPS) - 1))


def frame(t):
    # Motion blur only while flying between chapters: inside a scene it would melt the dither.
    v = speed(t)
    n = (5 if v > 0.45 else 3 if v > 0.18 else 1) if in_flight(t) else 1
    if n == 1:
        img = render_frame(t)
    else:
        img = sum(render_frame(t + (k / (n - 1) - 0.5) * 0.55 / FPS) for k in range(n)) / n
    return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)


def main():
    OUT.mkdir(exist_ok=True)
    args = sys.argv[1:]
    if args and args[0] == "--at":
        stills = OUT / "stills"
        stills.mkdir(exist_ok=True)
        for old in stills.glob("*.jpg"):
            old.unlink()
        with Pool(min(10, len(args) - 1)) as pool:
            imgs = pool.map(frame, [float(v) for v in args[1:]])
        for v, img in zip(args[1:], imgs):
            cv2.imwrite(str(stills / f"{float(v):06.2f}.jpg"), img, [cv2.IMWRITE_JPEG_QUALITY, 92])
        print(stills)
        return
    t0, t1, name = 0.0, TOTAL, "video"
    if args and args[0] == "--range":
        t0, t1, name = float(args[1]), float(args[2]), "section"
    times = [t0 + i / FPS for i in range(int(round((t1 - t0) * FPS)))]
    path = OUT / f"{name}.mp4"
    enc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
         "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-tune", "film", "-movflags", "+faststart", str(path)],
        stdin=subprocess.PIPE,
    )
    with Pool(10) as pool:
        for i, img in enumerate(pool.imap(frame, times, chunksize=3)):
            enc.stdin.write(img.tobytes())
            if i % 120 == 0:
                print(f"{times[i]:.1f}s", flush=True)
    enc.stdin.close()
    enc.wait()
    music = OUT / "music4.wav"
    if name == "video" and music.exists():
        final = OUT / "t3-wrapped-trailer.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-i", str(music), "-map", "0:v", "-map", "1:a",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", str(final)], check=True)
        path.unlink()
        path = final
    print(path)


if __name__ == "__main__":
    main()
