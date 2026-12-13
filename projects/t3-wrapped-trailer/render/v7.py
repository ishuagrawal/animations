"""The T3 Wrapped trailer, v7. One world, travelled in one continuous camera move (see TREATMENT.md):
opening7.py (the T3 city, the globe, the year, the pad), type7.py (titles), rocket7.py (the rocket as a
3D model), flight7.py (its flight, one smooth curve through the whole film), and here the world, the
chapters, the gather at warp and the card.

    python3 render/v7.py                 # out/t3-wrapped-trailer-v8.1.mp4 (+ music if present)
    python3 render/v7.py --at 1.2 5.0    # stills in out/stills7
    python3 render/v7.py --range 3 9     # a section -> out/section7.mp4
"""

import math
import os
import subprocess
import sys
from functools import lru_cache
from multiprocessing import Pool
from pathlib import Path

import cv2
import numpy as np

cv2.setNumThreads(1)
sys.path.insert(0, str(Path(__file__).parent))
import clock8 as K  # noqa: E402
import comp  # noqa: E402
import dith  # noqa: E402
import motion  # noqa: E402
import flight7 as FL  # noqa: E402
import opening7 as O  # noqa: E402
import rocket7 as RK  # noqa: E402
import scenes  # noqa: E402
import scenes5  # noqa: E402
import type7 as T  # noqa: E402
import worldsky6 as WS  # noqa: E402
from comp import FPS, H, HOME, S0, SH, SW, W, clamp, draw_grain, prog, smooth, smoother  # noqa: E402
from dith import Px, ink, place  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
F2, F3, OUT = ROOT / "frames2", ROOT / "frames3", ROOT / "out"
comp.GRAIN = ROOT / "assets" / "grain.png"

# ------------------------------------------------------------------ the timeline (the music's bars: clock8.py)

RING = ["cover", "tokens", "threads", "places", "calendar", "clock", "models", "money", "shipped", "persona"]
STOPS = RING + ["summary", "end"]
SRC = {n: n for n in STOPS} | {"persona": "archetype", "end": "cover"}
CUT = {"cover": 0.0} | {n: K.bar(K.CHAPTER0 + K.CHAPTER_BARS * i) for i, n in enumerate(RING[1:])}
DROP = K.ANSWER
RISE = (DROP + 2.2, DROP + 4.6)  # persona -> overview
CUT |= {"persona": K.QUESTION, "summary": RISE[1], "end": K.HOME - 0.85}
END = K.LAST - 0.8
TOTAL = K.LAST

# ------------------------------------------------------------------ the ring

NRING = len(RING)
CHORD = 3600.0
RING_R = CHORD / (2 * math.sin(math.pi / NRING))
RING_C = np.array([0.0, RING_R])  # the cover sits at the ring's top, world (0, 0)


def ring_theta(k):
    return -math.pi / 2 + 2 * math.pi * (k % NRING) / NRING


POS = [RING_C + RING_R * np.array([math.cos(ring_theta(k)), math.sin(ring_theta(k))]) for k in range(NRING)]
POS[0] = np.array([0.0, 0.0])
# The summary's card sits at the ring's centre; the end is home again.
POS_STOP = POS + [RING_C.copy(), POS[0].copy()]


def pos_of(j):
    return POS_STOP[j]


def world_of(j, p):
    """A point on stop j's stage, in world coordinates."""
    return pos_of(j) + np.asarray(p, float) - np.array(HOME)


def chord_dir(j):
    v = pos_of(j + 1) - pos_of(j)
    return v / np.linalg.norm(v)


def tangent(j):
    if j >= NRING:
        return np.array([1.0, 0.0])
    th = ring_theta(j)
    return np.array([-math.sin(th), math.cos(th)])


# ------------------------------------------------------------------ the camera

ARR, DEP = 0.85, 1.7
DRIFT = 40.0
BUMP = math.log(1.32)
FOCUS = {"money": (751.0, 452.0), "summary": (1078.5, 452.0), "end": O.LOCKUP_FOCUS}
HOLD_D = {"persona": (1.0, 0.95), "end": (1.0, 1.0), "summary": (1.0, 1.0)}
DEP0 = K.DROP_IN - 0.3  # the camera sets off after the rocket: it's felt to move right on the drop
OVER_D = 19.0  # the overview: the whole year on screen
T_HIT = K.HIT  # the last light lands; the card grows out of the middle
DIVE = (K.bar(38.75), T_HIT + 1.7)  # overview -> the card, at warp
HUB = np.array([1002.5, 328.5])  # the ball in the card's own picture (stage px): the warp's core becomes it
HUB_R = 26.5


def arr_t(j):
    if STOPS[j] == "summary":
        return DIVE[1]
    return CUT[STOPS[j]] + ARR


def dep_t(j):
    if j == 0:
        return DEP0
    if STOPS[j] == "persona":
        return RISE[0]
    return CUT[STOPS[j + 1]] - DEP if j + 1 < len(STOPS) else 1e9


def intro_state(t):
    """The opening: the centred pull-back from the T3 city, easing over to centre the year as it
    unfolds, then back to the launch pad, coasting all the while (it never comes to a stop)."""
    d = O.zoom_d(t)
    g = smoother(prog(t, *O.GLIDE))
    fx = O.PC[0] + (O.LOCKUP_FOCUS[0] - O.PC[0]) * g
    fy = O.PC[1] + (O.LOCKUP_FOCUS[1] - O.PC[1]) * g
    w = (math.exp(O.REVEAL_LOG * O.reveal_w(t)) - 1) / (math.exp(O.REVEAL_LOG) - 1)
    fx += (O.REVEAL_FOCUS[0] - O.LOCKUP_FOCUS[0]) * w
    fy += (O.REVEAL_FOCUS[1] - O.LOCKUP_FOCUS[1]) * w
    cx, cy = O.drift(t)
    return np.array([fx + cx - HOME[0], fy + cy - HOME[1], math.log(d)])


def hold_state(j, t):
    if j == 0:
        return intro_state(t)
    name = STOPS[j]
    a, b = arr_t(j), dep_t(j)
    if j == len(STOPS) - 1:
        b = TOTAL + 1.0
    p = (t - a) / (b - a)
    f = np.array(FOCUS.get(name, HOME), float)
    drift = 0.0 if name in ("end", "summary") else DRIFT
    xy = pos_of(j) + f - np.array(HOME) + tangent(j) * drift * (p - 0.5)
    d0, d1 = HOLD_D.get(name, (1.0, 0.968))
    ld = math.log(d0) + (math.log(d1) - math.log(d0)) * p
    if name == "persona":
        # A gentle lean in toward the coin on the drop.
        ld += math.log(0.965) * smoother(prog(t, DROP - 0.1, DROP + 0.7))
    return np.array([xy[0], xy[1], ld])


def hold_vel(j, t, h=1e-3):
    return (hold_state(j, t + h) - hold_state(j, t - h)) / (2 * h)


def quintic(s, p0, v0, p1, v1):
    s2, s3 = s * s, s * s * s
    s4, s5 = s3 * s, s3 * s2
    h0 = 1 - 10 * s3 + 15 * s4 - 6 * s5
    h1 = s - 6 * s3 + 8 * s4 - 3 * s5
    h4 = -4 * s3 + 7 * s4 - 3 * s5
    h5 = 10 * s3 - 15 * s4 + 6 * s5
    return h0 * p0 + h1 * v0 + h4 * v1 + h5 * p1


def bump(s):
    return 64 * (s * (1 - s)) ** 3


SAG = RING_R * (1 - math.cos(math.pi / NRING))
OVER_STATE = np.array([RING_C[0] + HUB[0] - HOME[0], RING_C[1] + HUB[1] - HOME[1], math.log(OVER_D)])


def overview_state(t):
    """The year from above, the warp's destination (the middle of the ring) at the frame's exact middle."""
    return OVER_STATE + np.array([0.0, 0.0, math.log(1.0 - 0.02 * smooth(prog(t, RISE[1], DIVE[0])))])


@lru_cache(maxsize=1)
def dive_curve():
    """The warp's log-distance as one curve: away from rest, deep into the middle, past the card to
    close on its ball of light, and gently back until the whole card is in view. No joins to feel."""
    from scipy.interpolate import CubicSpline
    a = overview_state(DIVE[0])[2]
    ts = [DIVE[0], DIVE[0] + 1.35, T_HIT - 0.55, T_HIT + 0.15, DIVE[1]]
    ls = [a, math.log(5.6), math.log(1.55), math.log(0.8), 0.0]
    return CubicSpline(ts, ls, bc_type=((1, 0.0), (1, 0.0)))


def camera_state(t):
    t = max(0.0, t)
    jp = STOPS.index("persona")
    js = STOPS.index("summary")
    if t <= DEP0:
        return intro_state(t)
    # The rise to the overview and the dive onto the card: zoom eased in log space, the focus
    # following the zoom (so the move doesn't swing), as one quintic in (x, y, log d).
    if RISE[0] < t < RISE[1]:
        T_ = RISE[1] - RISE[0]
        s = (t - RISE[0]) / T_
        p0, v0 = hold_state(jp, RISE[0]), hold_vel(jp, RISE[0])
        p1 = overview_state(RISE[1])
        v1 = (overview_state(RISE[1] + 1e-3) - overview_state(RISE[1] - 1e-3)) / 2e-3
        lz = quintic(s, p0[2], v0[2] * T_, p1[2], v1[2] * T_)
        # The pan waits on the zoom (linear in distance), so the persona's place stays in view
        # until the camera is far enough back to see the whole ring.
        d0, d1 = math.exp(p0[2]), math.exp(p1[2])
        w = clamp((math.exp(lz) - d0) / (d1 - d0))
        w = w * w * (3 - 2 * w) * 0.35 + w * 0.65
        xy = p0[:2] + v0[:2] * T_ * s * (1 - s) ** 3 + (p1[:2] - p0[:2]) * w
        return np.array([xy[0], xy[1], lz])
    if RISE[1] <= t <= DIVE[0]:
        return overview_state(t)
    if DIVE[0] < t < DIVE[1]:
        p0 = overview_state(DIVE[0])
        p1 = hold_state(js, DIVE[1])
        w = smoother(prog(t, T_HIT, DIVE[1]))
        return np.array([p0[0] + (p1[0] - p0[0]) * w, p0[1] + (p1[1] - p0[1]) * w, float(dive_curve()(t))])
    for j in range(1, len(STOPS)):
        if j == jp + 1 and t < DIVE[1]:
            continue
        if arr_t(j) <= t <= dep_t(j):
            return hold_state(j, t)
    for j in range(len(STOPS) - 1):
        if j == jp:
            continue
        a, b = dep_t(j), arr_t(j + 1)
        if a < t < b:
            T_ = b - a
            s = (t - a) / T_
            p0, v0 = hold_state(j, a), hold_vel(j, a)
            p1, v1 = hold_state(j + 1, b), hold_vel(j + 1, b)
            q = quintic(s, p0, v0 * T_, p1, v1 * T_)
            mid = (pos_of(j) + pos_of(j + 1)) / 2
            out = mid - RING_C
            n = np.linalg.norm(out)
            out = out / n if n > 1 else np.array([0.0, -1.0])
            sag = SAG * 0.9 if j + 1 < NRING else 0.0
            xy = q[:2] + out * sag * bump(s)
            return np.array([xy[0], xy[1], q[2] + BUMP * bump(s)])
    raise ValueError(t)


def camera(t):
    x, y, ld = camera_state(t)
    return x, y, math.exp(ld)


def travel_of(t):
    """The journey under way at t (j: from stop j to j+1), or None."""
    for j in range(len(STOPS) - 1):
        if dep_t(j) - 0.02 < t < arr_t(j + 1) + 0.02:
            return j
    return None


def speed(t):
    x0, y0, d0 = camera(t - 1 / 120)
    x1, y1, d1 = camera(t + 1 / 120)
    d = (d0 + d1) / 2
    return (math.hypot(x1 - x0, y1 - y0) * S0 / d / W + abs(math.log(d1 / d0))) * 60


# ------------------------------------------------------------------ sky, nebulae, stars (as v5, over every place)

SKY_DELTA, SKY_SIGMA = 0.6, 780.0
FIELD = (240, 135)
SKY_POS = [POS[k] for k in range(NRING)] + [RING_C]
SKY_SRC = [SRC[RING[k]] for k in range(NRING)] + ["summary"]


@lru_cache(maxsize=16)
def sky_small(src):
    im = cv2.imread(str(motion.plate(src, "sky.png")), cv2.IMREAD_COLOR).astype(np.float32) / 255
    return cv2.resize(im, (188, 106), interpolation=cv2.INTER_AREA)


def draw_sky(canvas, cam):
    x, y, d = cam
    gw, gh = FIELD
    sx = (np.arange(gw, dtype=np.float32) + 0.5) * (W / gw) - W / 2
    sy = (np.arange(gh, dtype=np.float32) + 0.5) * (H / gh) - H / 2
    SX, SY = np.meshgrid(sx, sy)
    k_ = (d + SKY_DELTA) / S0
    QX, QY = x + SX * k_, y + SY * k_
    logs, cols = [], []
    for k in range(len(SKY_POS)):
        rx, ry = (QX - SKY_POS[k][0]) / (1 + SKY_DELTA), (QY - SKY_POS[k][1]) / (1 + SKY_DELTA)
        logs.append(-(rx * rx + ry * ry) / SKY_SIGMA**2)
        small = sky_small(SKY_SRC[k])
        mx = ((HOME[0] + rx) * (small.shape[1] / SW) - 0.5).astype(np.float32)
        my = ((HOME[1] + ry) * (small.shape[0] / SH) - 0.5).astype(np.float32)
        cols.append(cv2.remap(small, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE))
    L = np.stack(logs)
    # Far from every place, space darkens instead of smearing one place's colour everywhere.
    near = np.exp(L.max(0))
    w = np.exp(L - L.max(0))
    w /= w.sum(0)
    field = sum(w[i][..., None] * cols[i] for i in range(len(cols)))
    dark = np.array([0.06, 0.025, 0.035], np.float32)
    field = dark + (field - dark) * (0.35 + 0.65 * np.clip(near * 3, 0, 1))[..., None]
    field *= 0.3 + 0.7 * smooth(prog(d, 0.04, 0.45))
    canvas[..., :3] = cv2.resize(field, (W, H), interpolation=cv2.INTER_CUBIC)
    canvas[..., 3] = 1
    # Far enough back to see several places, the space between them is one continuous nebula.
    a = smooth(prog(d, 1.45, 4.5))
    if a > 0.003:
        m = (1 + SKY_DELTA) / (d + SKY_DELTA)
        fx = RING_C[0] + (x - RING_C[0]) / (1 + SKY_DELTA)
        fy = RING_C[1] + (y - RING_C[1]) / (1 + SKY_DELTA)
        comp.draw(canvas, WS.texture(), WS.TEXEL, (RING_C[0] - WS.HALF, RING_C[1] - WS.HALF), m, fx, fy, opacity=a * 0.92)
        draw_far_stars(canvas, (x, y, d), a)


def make_far_stars():
    rng = np.random.default_rng(17)
    n = 9000
    q = RING_C + rng.uniform(-11000, 11000, (n, 2))
    bright = rng.uniform(0.2, 1.0, n) ** 2.2
    size = np.where(rng.uniform(0, 1, n) < 0.06, 2.2, 1.0)
    phase = rng.uniform(0, 2 * math.pi, n)
    pick = rng.random(n)
    col = np.where(pick[:, None] < 0.72, [1.0, 1.0, 1.0], np.where(pick[:, None] < 0.88, [1.0, 0.86, 0.9], [0.82, 0.93, 1.0]))
    return q, bright, size, phase, col.astype(np.float32)


FAR_STARS = make_far_stars()


def draw_far_stars(canvas, cam, a):
    """A deep star field behind everything, seen once the camera's far back."""
    x, y, d = cam
    q, bright, size, phase, col = FAR_STARS
    dl = 1.25
    m = (1 + dl) / (d + dl)
    fx = RING_C[0] + (x - RING_C[0]) / (1 + dl)
    fy = RING_C[1] + (y - RING_C[1]) / (1 + dl)
    sx = W / 2 + (q[:, 0] - fx) * S0 * m
    sy = H / 2 + (q[:, 1] - fy) * S0 * m
    vis = (sx > -4) & (sx < W + 4) & (sy > -4) & (sy < H + 4)
    if not vis.any():
        return
    layer = np.zeros((H, W, 3), np.float32)
    amt = bright[vis] * a * size[vis]
    O.splat(layer, sx[vis], sy[vis], col[vis], amt)
    canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(layer, 0, 1))


DEPTH = {"bright": 0.62, "veil": 1.05}


def draw_nebula(canvas, cam, t):
    x, y, d = cam
    jobs = []
    zooming = abs(math.log(camera(t + 0.01)[2] / camera(t - 0.01)[2])) > 1e-4 or d < 0.97 or d > 1.08
    for k in range(len(SKY_POS)):
        src = SKY_SRC[k]
        for c in motion.meta(src)["canvases"]:
            if c["layer"] not in DEPTH:
                continue
            dl = DEPTH[c["layer"]]
            m = (1 + dl) / (d + dl)
            fx = HOME[0] + (x - SKY_POS[k][0]) / (1 + dl)
            fy = HOME[1] + (y - SKY_POS[k][1]) / (1 + dl)
            jobs.append((dl, k, src, c, m, fx, fy))
    for dl, k, src, c, m, fx, fy in sorted(jobs, key=lambda j: -j[0]):
        sc = c["cw"] / c["w"]
        drift = {"veil": 7.0, "bright": 13.0}[c["layer"]] * (t - (CUT[RING[k]] if k < NRING else CUT["summary"]))
        off = (c["x"] - motion.PAD_X * sc - drift, c["y"] - motion.PAD_Y * sc + drift * 0.25)
        img = motion.feathered(src, c["layer"])
        ih, iw = img.shape[:2]
        kk = S0 * m
        if off[0] + iw * sc < fx - W / 2 / kk or off[0] > fx + W / 2 / kk or off[1] + ih * sc < fy - H / 2 / kk or off[1] > fy + H / 2 / kk:
            continue
        # While the camera zooms, the cloud is resampled smoothly (whole-pixel enlargement would
        # step its dots from one size to the next); at rest it keeps its crisp dots.
        # The cloud is enlarged by a steady 3 whole pixels (as at rest) and only then resampled, so its
        # dots don't jump between sizes; far back it's drawn straight, crossfaded on the way.
        img_ = motion.twinkled(src, c["layer"], t)
        op = smooth(prog(d, 0.06, 0.4))
        v = sc * S0 * m
        if v >= 1.6:
            comp.draw(canvas, img_, sc, off, m, fx, fy, pixel_art=True, n_fixed=3, opacity=op)
        elif v <= 1.1:
            comp.draw(canvas, img_, sc, off, m, fx, fy, pixel_art=False, opacity=op)
        else:
            w3 = smooth((v - 1.1) / 0.5)
            a_, b_ = np.zeros_like(canvas), np.zeros_like(canvas)
            comp.draw(a_, img_, sc, off, m, fx, fy, pixel_art=False)
            comp.draw(b_, img_, sc, off, m, fx, fy, pixel_art=True, n_fixed=3)
            mix_ = (a_ * (1 - w3) + b_ * w3) * op
            canvas *= 1 - mix_[..., 3:4]
            canvas += mix_


def make_stars():
    rng = np.random.default_rng(7)
    n = 5200
    phi = rng.uniform(0, 2 * math.pi, n)
    rad = RING_R * np.sqrt(rng.uniform(0, 1.6, n))
    z = rng.uniform(0.15, 9.0, n)
    x = RING_C[0] + np.cos(phi) * rad
    y = RING_C[1] + np.sin(phi) * rad
    bright = rng.uniform(0.25, 1.0, n) ** 1.6
    freq = rng.uniform(0.3, 1.3, n)
    phase = rng.uniform(0, 2 * math.pi, n)
    pick = rng.random(n)
    col = np.where(pick[:, None] < 0.7, [1.0, 1.0, 1.0], np.where(pick[:, None] < 0.9, [1.0, 0.84, 0.86], [0.8, 0.93, 1.0]))
    return x, y, z, bright, freq, phase, col.astype(np.float32)


STARS = make_stars()


def draw_stars(canvas, t, cam, prev, boost=1.0):
    """Stars at sub-pixel positions (bilinear), streaked while the camera moves fast."""
    x, y, z, bright, freq, phase, col = STARS
    e = z + cam[2]
    X = W / 2 + (x - cam[0]) * S0 / e
    Y = H / 2 + (y - cam[1]) * S0 / e
    ep = z + prev[2]
    PX = W / 2 + (x - prev[0]) * S0 / ep
    PY = H / 2 + (y - prev[1]) * S0 / ep
    vis = (e < 18) & (X > -20) & (X < W + 20) & (Y > -20) & (Y < H + 20)
    if not vis.any():
        return
    tw = 0.55 + 0.45 * np.sin(2 * math.pi * freq * t + phase)
    far = np.clip(1 - (e - 6.0) / 12.0, 0, 1)
    alpha = np.clip(bright * tw * boost, 0, 1) * far * motion.smooth_arr((e - 0.12) / 0.4)
    layer = np.zeros((H, W, 3), np.float32)
    idx = np.where(vis & (alpha > 0.02))[0]
    moving = (X[idx] - PX[idx]) ** 2 + (Y[idx] - PY[idx]) ** 2 > 2.0
    still = idx[~moving]
    if len(still):
        size = np.clip(0.8 + 1.4 / e[still], 1.0, 2.6)
        O.splat(layer, X[still], Y[still], col[still], alpha[still] * size)
    for i in idx[moving]:
        c = tuple(float(v) * float(alpha[i]) for v in col[i])
        cv2.line(layer, (int(round(PX[i] * 16)), int(round(PY[i] * 16))), (int(round(X[i] * 16)), int(round(Y[i] * 16))), c, 1,
                 cv2.LINE_AA, shift=4)
    canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(layer, 0, 1))


# ------------------------------------------------------------------ chapter scenes, retimed for the rocket


class Threads7(scenes.Scene):
    """The projects dealt like cards (as before), each rocking a little as the rocket passes over it."""

    extent = (300, -100, 1700, 950)

    def __init__(self):
        self.inner = scenes.SCENES["threads"]
        self.P = self.inner.P

    def draw(self, canvas, t, u, view, alpha=1.0):
        I = self.inner
        for i, p in enumerate(self.P):
            t0 = 0.3 + 0.27 * i
            g = prog(u, t0, t0 + 0.65)
            if g <= 0:
                continue
            x, y, w, h = p["box"]
            c = (x + w / 2, y + h / 2)
            e = scenes.ease_out_back(g, 1.2)
            dx, dy = c[0] - I.cx, c[1] - I.cy
            n = math.hypot(dx, dy) or 1
            out = (1 - min(1.0, e)) if e < 1 else 0.0
            shift = (dx / n * 260 * out + (180 if i % 2 else -180) * out, dy / n * 200 * out - 120 * out)
            rock = tile_rock(i) if g >= 1 else None
            tilt, push = rock(u) if rock else (0.0, 0.0)
            sc = 1 + 1.3 * (1 - e) - 0.02 * push
            ang = (0.42 if i % 2 else -0.36) * (1 - e) + tilt
            img, org = scenes.pc("threads", p["file"])
            place(canvas, img, org, view, anchor=c, scale=sc, angle=ang, shift=shift, opacity=alpha * min(1.0, g * 3.5))


@lru_cache(maxsize=16)
def tile_rock(i):
    """When the rocket passes tile i (and on which side of its middle), and the tile's answer: a small
    damped sway, as if it had been brushed."""
    x, y, w, h = SC["threads"].P[i]["box"]
    us = np.arange(1.0, 4.6, 1 / 30)
    c = world_of(STOPS.index("threads"), (x + w / 2, y + h / 2))
    off = np.array([FL.pos(CUT["threads"] + u) - c for u in us])
    inside = (np.abs(off[:, 0]) < w / 2) & (np.abs(off[:, 1]) < h / 2)
    if not inside.any():
        return lambda u: (0.0, 0.0)
    k = int(np.flatnonzero(inside)[0])
    u0 = float(us[k])
    v = off[min(k + 1, len(us) - 1)] - off[max(k - 1, 0)]
    arm = off[k]
    side = 1.0 if arm[0] * v[1] - arm[1] * v[0] > 0 else -1.0

    def f(u):
        a = u - u0
        if a <= 0:
            return 0.0, 0.0
        env = min(1.0, a / 0.12) * math.exp(-a * 3.2)
        return side * 0.028 * env * math.sin(a * 9.0 + 0.4), env

    return f


class Places6(scenes.Places):
    """The globe; as the rocket crosses in front of it, each machine lights up beneath it and the
    threads hop from one to the next."""

    ORDER = [1, 3, 0, 2]  # devbox, basement-pi, MacBook Pro, Mac mini: right to left, as it passes
    LAND_U = (1.25, 1.6, 1.95, 2.45)  # when each comes up
    HOP = 0.75

    def hop(self, k, q, u):
        """A point along hop k (0..1) and its height, lifting off the ground between machines."""
        a, b = (scenes.sph(*scenes.CITIES[i][1:3]) for i in (self.ORDER[k], self.ORDER[k + 1]))
        v = a * (1 - q) + b * q
        v = v / np.linalg.norm(v)
        return self.project(v, u, 1 + 0.16 * math.sin(math.pi * q))

    def draw(self, canvas, t, u, view, alpha=1.0):
        rot, sk = 0.0, (0.0, 0.0)
        px = Px(view)
        cx, cy, r = self.c[0], self.c[1], self.r
        d = np.hypot(px.X - cx, px.Y - cy)
        px.put(dith.glow(px, d, r, r + 30, 2.4), ink("#12482a"))
        px.put(dith.glow(px, d, r, r + 5, 2.0), ink("#38c46a"))
        inside, lit, nx, ny, nz = dith.ball(px, cx, cy, r, (-0.75, -0.45))
        if inside.any():
            tilt = 0.32
            ct, st = math.cos(tilt), math.sin(tilt)
            y1 = ny * ct - nz * st
            z1 = ny * st + nz * ct
            c, s = math.cos(-self.turn(u)), math.sin(-self.turn(u))
            ox, oy, oz = nx * c + z1 * s, y1, -nx * s + z1 * c
            land = dith.fbm3(ox * 2.1 + 3, oy * 2.1, oz * 2.1 + 1, 4)
            coast = np.clip((land - 0.47) / 0.12, 0, 1)
            v = lit * (0.25 + 0.75 * coast) + coast * 0.12
            px.put(inside, ink("#020b07"))
            px.put(inside & (v > dith.TH * 0.9), ink("#0b3320"))
            px.put(inside & (v * coast > 0.2 + dith.TH * 0.55), ink("#1f6b3a"))
            grain = dith.noise3(ox * 9, oy * 9, oz * 9)
            px.put(inside & (v * coast * (0.7 + 0.5 * grain) > 0.55 + dith.TH * 0.4), ink("#5ed38a"))
            limb = np.sqrt(nx * nx + ny * ny)
            px.put(inside & (limb > 0.985) & (lit > 0.15 + dith.TH * 0.5), ink("#d2ff4d"))
            px.put(inside & (limb > 0.955) & (limb <= 0.985) & (lit > 0.4 + dith.TH * 0.4), ink("#38c46a"))
        for name, lon, lat, ph in self.lights:
            x, y, z = self.project(scenes.sph(lon, lat), u)
            if z < 0.08:
                continue
            on = smooth(prog(u, 0.5 + ph * 1.3, 0.7 + ph * 1.3))
            if on <= 0:
                continue
            m = (np.abs(px.X - x) < px.cell * 1.1) & (np.abs(px.Y - y) < px.cell * 1.1)
            px.put(m, ink("#ffd25c") if ph > 0.4 else ink("#ffb45c"))
        # The threads, hopping from each machine to the next as dotted arcs over the surface.
        for k in range(len(self.ORDER) - 1):
            g = smooth(prog(u, self.LAND_U[k] + 0.1, self.LAND_U[k + 1] + 0.1))
            if g <= 0:
                continue
            for q in np.arange(0, g + 1e-6, 1 / 26):
                x, y, z = self.hop(k, q, u)
                if z < -0.05:
                    continue
                px.put((np.abs(px.X - x) < px.cell * 0.9) & (np.abs(px.Y - y) < px.cell * 0.9), ink("#d2ff4d"))
        for j, t_c in zip(self.ORDER, self.LAND_U):
            if 0 <= u - t_c < 0.5:
                x, y, z = self.project(scenes.sph(*scenes.CITIES[j][1:3]), u)
                if z > -0.05:
                    dith.sparkle(px, x, y, 26 * (1 - (u - t_c) / 0.5), ink("#ffffff"))
        px.composite(canvas, alpha)
        names = {p["text"].split(next((ch for ch in p["text"] if ch.isdigit()), "~"))[0]: p for p in self.P}
        for j, (name, lon, lat, n) in enumerate(scenes.CITIES):
            p = names.get(name)
            if p is None:
                continue
            x, y, z = self.project(scenes.sph(lon, lat), u)
            if z < 0.15:
                continue
            bx, by, bw, bh = p["box"]
            # Each machine's name lands as the rocket reaches it.
            g = scenes.spring(u, self.LAND_U[self.ORDER.index(j)], 0.5, 1.5)
            if g <= 0:
                continue
            img, org = scenes.pc("places", p["file"])
            target = (x + 18, y - bh - 6)
            place(canvas, img, org, view, rot, sk, anchor=(bx, by + bh), scale=0.5 + 0.5 * g,
                  shift=(target[0] - bx, target[1] + bh - (by + bh)), opacity=alpha * min(1.0, g) * smooth(prog(z, 0.15, 0.35)))


class Calendar6(scenes5.Calendar5):
    """The days switch on as the rocket passes over them; the busy ones catch the light again as it
    comes back underneath."""

    @lru_cache(maxsize=1)
    def passes(self):
        """The rocket's way over the year, left to right: (stage x, u)."""
        us = np.arange(0.9, 4.2, 1 / 60)
        x = np.array([FL.pos(CUT["calendar"] + u)[0] for u in us]) - pos_of(STOPS.index("calendar"))[0] + HOME[0]
        k0 = int(np.argmin(x[us < 2.2]))
        k1 = k0 + int(np.argmax(x[k0:]))
        return np.maximum.accumulate(x[k0 : k1 + 1]), us[k0 : k1 + 1]

    @lru_cache(maxsize=1)
    def back(self):
        us = np.arange(3.4, 5.6, 1 / 60)
        return us, np.array([FL.pos(CUT["calendar"] + u)[0] for u in us]) - pos_of(STOPS.index("calendar"))[0] + HOME[0]

    def at(self, c):
        x, us = self.passes()
        return float(np.interp(c["x"] + c["w"] / 2, x, us))

    def draw(self, canvas, t, u, view, alpha=1.0):
        a_frame = smooth(prog(u, 1.2, 2.0))
        if a_frame > 0:
            img, org = scenes.pc("calendar", self.frame)
            place(canvas, img, org, view, opacity=alpha * a_frame)
        k = S0 * view[0]
        layer = np.zeros((H, W, 4), np.float32)
        us_, xs_ = self.back()
        wave_x = float(np.interp(u, us_, xs_))
        for c in self.cells:
            t0 = self.at(c)
            g = scenes.spring(u, t0, 0.32, 1.8)
            cx, cy = c["x"] + c["w"] / 2, c["y"] + c["h"] / 2
            sx, sy = scenes5.screen_of(view, cx, cy)
            if g <= 0:
                col, op, half = c["col"] * 0.5, 0.16, c["w"] / 2
            else:
                flash = math.exp(-max(0.0, u - t0) * 7)
                col = c["col"] * (1 - flash) + np.array([1, 1, 1], np.float32) * flash * 0.9
                op = min(1.0, c["opacity"] + flash * 0.5)
                if c["opacity"] > 0.7 and u > 3.9:
                    boost = math.exp(-(((c["x"] - wave_x) / 60) ** 2))
                    col = col + (1 - col) * 0.55 * boost
                if c["gold"]:
                    col = col * (0.85 + 0.15 * math.sin(u * 9))
                half = c["w"] / 2 * g
            hs = half * k
            cv2.rectangle(layer, (int((sx - hs) * 4), int((sy - hs) * 4)), (int((sx + hs) * 4), int((sy + hs) * 4)),
                          (float(col[0]) * op, float(col[1]) * op, float(col[2]) * op, op), -1, cv2.LINE_AA, shift=2)
        canvas *= 1 - layer[..., 3:4] * alpha
        canvas += layer * alpha


class Clock6(scenes.Clock):
    """The hours rise as the rocket, the clock's hand, goes by them."""

    def draw(self, canvas, t, u, view, alpha=1.0):
        m, fx, fy = view[0], view[1], view[2]
        k = S0 * m
        cx, cy = self.c
        P = scenes.pieces("clock")
        a_dial = smooth(prog(u, 0.3, 1.1)) * alpha
        if a_dial > 0:
            img, org = scenes.piece(F3 / "clock" / "pieces" / P["layers"]["dial"])
            place(canvas, img, org, view, opacity=a_dial)
        unit = self.bars["unit"]
        bx, by = self.bars["centre"]
        layer = np.zeros((H, W, 4), np.float32)

        def to_screen(x, y):
            return (W / 2 + (x - fx) * k, H / 2 + (y - fy) * k)

        for b in self.bars["bars"]:
            h = b["hour"]
            t_bar = FL.clock_pass(h)
            g = scenes.spring(u, t_bar, 0.42, 1.5)
            if g <= 0:
                continue
            ang = math.radians(h * 15 - 90)
            r0 = 84 * unit
            length = b["h"] * unit * g
            x0, y0 = bx + math.cos(ang) * (r0 + 7 * unit * 0.5), by + math.sin(ang) * (r0 + 7 * unit * 0.5)
            x1, y1 = bx + math.cos(ang) * (r0 + max(0.0, length - 7 * unit)), by + math.sin(ang) * (r0 + max(0.0, length - 7 * unit))
            p0, p1 = to_screen(x0, y0), to_screen(x1, y1)
            col = ink(b["fill"])
            op = b["opacity"]
            if h == 23:
                op = min(1.0, op + 0.6 * math.exp(-max(0.0, u - (t_bar + 0.3)) * 3))
            thick = max(1, int(round(14 * unit * k)))
            cv2.line(layer, (int(p0[0] * 4), int(p0[1] * 4)), (int(p1[0] * 4), int(p1[1] * 4)),
                     (float(col[0]) * op, float(col[1]) * op, float(col[2]) * op, op), thick, cv2.LINE_AA, shift=2)
        layer = np.clip(layer, 0, 1)
        canvas *= 1 - layer[..., 3:4] * alpha
        canvas += layer * alpha
        px = Px(view)
        scenes.draw_moon(px, cx, cy, self.r, turn=0.9 + u * 0.3)
        px.composite(canvas, alpha)


class Money6(scenes.Money):
    """The receipt runs out of the printer as the rocket dives past it, keeping level with it."""

    def front(self, u):
        us, fr = self.feed()
        return float(np.interp(u, us, fr))

    @lru_cache(maxsize=1)
    def feed(self):
        x, y, w, h = self.r["box"]
        us = np.arange(0.6, 4.4, 1 / 60)
        ry = np.array([FL.pos(CUT["money"] + u)[1] for u in us]) - pos_of(STOPS.index("money"))[1] + HOME[1]
        k0 = int(np.argmin(ry[us < 2.4]))
        k1 = k0 + int(np.argmax(ry[k0:]))
        f = np.maximum.accumulate(np.clip(ry - y, 70, h))
        f[:k0] = 70
        f[k1:] = h
        # A printer feeds at its own steady pace: the rocket's dive, smoothed.
        from scipy.ndimage import gaussian_filter1d
        return us, np.clip(gaussian_filter1d(f, 9), 70, h)

    def draw(self, canvas, t, u, view, alpha=1.0):
        super().draw(canvas, t, u, view, 0.0, (0.0, 0.0), alpha)


class Wrapped(scenes.Scene):
    """A v4 scene in v5's calling convention."""

    def __init__(self, inner, extent):
        self.inner, self.extent = inner, extent

    def draw(self, canvas, t, u, view, alpha=1.0):
        self.inner.draw(canvas, t, u, view, 0.0, (0.0, 0.0), alpha)


# ------------------------------------------------------------------ the summary: the card at the ring's centre

CARD = scenes.pieces("summary")["pieces"]["card"][0]
CARD_BOX = CARD["box"]
CARD_C = (CARD_BOX[0] + CARD_BOX[2] / 2, CARD_BOX[1] + CARD_BOX[3] / 2)
# The four figures' cells on the card (stage px) and the chapter each figure comes from.
CELLS = {"spend": ((866, 558, 1062, 624), "money"), "tokens": ((1080, 558, 1262, 624), "tokens"),
         "days": ((866, 628, 1062, 692), "calendar"), "model": ((1080, 628, 1262, 692), "models")}
CHIP_T = {"spend": 73.6, "tokens": 73.75, "days": 73.9, "model": 74.05}  # when each leaves its chapter
CHIP_FLY = 1.3


@lru_cache(maxsize=1)
def card_parts():
    """The card without its four figures, and each figure's cell on its own."""
    img, org = scenes.pc("summary", CARD["file"])
    base = img.copy()
    cells = {}
    for key, ((x0, y0, x1, y1), _) in CELLS.items():
        a0, b0 = int((x0 - org[0]) * 2), int((y0 - org[1]) * 2)
        a1, b1 = int((x1 - org[0]) * 2), int((y1 - org[1]) * 2)
        cell = np.zeros_like(img)
        patch = img[b0:b1, a0:a1].copy()
        ink_ = cv2.dilate((patch[..., :3].max(-1) > 0.42).astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
        # The card's own background shows where the figure was.
        bg = np.median(patch[~ink_][:, :3], axis=0) if (~ink_).any() else np.zeros(3)
        fig = np.zeros_like(patch)
        fig[ink_] = img[b0:b1, a0:a1][ink_]
        patch[ink_, :3] = bg
        base[b0:b1, a0:a1] = patch
        cell[b0:b1, a0:a1] = fig
        cells[key] = cell
    return base, cells, org


FORM_DUR = 1.5  # how long the card takes to grow out of the core


def form_front(tau):
    """How far from the ball of light the card has formed (stage px)."""
    p = clamp((tau + 0.06) / FORM_DUR)
    return 26 + 800 * (1 - (1 - p) ** 1.9) if p > 0 else 0.0


# What each light becomes: the persona's is the ball itself; four land as the card's figures, four
# as the ends of its branches. (stage px, when it leaves the core and how long it flies.)
SPARKS = [("threads", (1139.5, 228.0), 0.02, 0.42, None), ("places", (1171.0, 290.0), 0.06, 0.42, None),
          ("clock", (1162.5, 355.0), 0.10, 0.42, None), ("shipped", (1117.0, 409.0), 0.14, 0.42, None),
          ("money", (915.0, 582.0), 0.14, 0.62, "spend"), ("tokens", (1128.0, 582.0), 0.22, 0.62, "tokens"),
          ("calendar", (900.0, 652.0), 0.30, 0.62, "days"), ("models", (1140.0, 652.0), 0.38, 0.62, "model")]


def spark_point(i, tau):
    """A spark on the stage: it swings out of the core the way the lights swung in (clockwise)."""
    _, target, t0, dur, cell = SPARKS[i]
    p = clamp((tau - t0) / dur)
    v = np.array(target) - HUB
    e = 1 - (1 - p) ** 2.2
    turn = -(1.5 if cell else 0.7) * (1 - p) ** 1.6
    c, s_ = math.cos(turn), math.sin(turn)
    return HUB + np.array([c * v[0] - s_ * v[1], s_ * v[0] + c * v[1]]) * e, p


class Card6(scenes.Scene):
    """The share card, growing out of the warp's core: the core settles into the ball of light in the
    card's own picture, and everything else spreads out from it through the site's ordered dither."""

    extent = (700, 0, 1450, 850)

    def draw(self, canvas, t, u, view, alpha=1.0):
        tau = t - T_HIT
        front = form_front(tau)
        if front <= 0:
            return
        base, cells, org = card_parts()
        tmp = np.zeros_like(canvas)
        glow = scenes5.scenes_card_glow(scenes5.SCENES["summary"].glow["file"])
        gx, gy, gw, gh = scenes5.SCENES["summary"].glow["box"]
        place(tmp, glow, (gx, gy), view, src_scale=gw / scenes5.SCENES["summary"].glow["w"], pixel_art=True,
              opacity=smooth(prog(tau, 0.1, 0.9)))
        place(tmp, base, org, view)
        for i, (_, _, t0, dur, key) in enumerate(SPARKS):
            if key is None:
                continue
            a = tau - t0 - dur
            if a > -0.04:
                place(tmp, cells[key], org, view, opacity=smooth(prog(a, -0.04, 0.12)))
        if front < 820:
            cx, cy = scenes5.screen_of(view, *HUB)
            k = S0 * view[0]
            gy_, gx_ = np.mgrid[0 : dith.GH, 0 : dith.GW]
            rr = np.hypot(gx_ * dith.GRID + 1.5 - cx, gy_ * dith.GRID + 1.5 - cy) / k
            on = (front - rr) / 130.0 > dith.TH
            m = np.repeat(np.repeat(on, dith.GRID, 0), dith.GRID, 1)[:H, :W]
            tmp *= m[..., None]
        canvas *= 1 - tmp[..., 3:4] * alpha
        canvas += tmp * alpha


# ------------------------------------------------------------------ the cover and the end


class Cover6(scenes.Scene):
    extent = (-1100, -400, 2800, 4700)  # the launch planet's whole disc included

    def __init__(self):
        self.globe = O.Globe()

    def draw_back(self, canvas, t, view, end=False):
        """What's behind the planet: the launch site below the year, the ring's far half, the digits
        sliding out from behind it."""
        O.draw_launch(canvas, view, t)
        O.draw_ring(canvas, view, False, shown=ring_shown(t, end), glow=ring_glow(t, end))
        O.draw_digits(canvas, view, t if not end else 99.0)

    def draw_front(self, canvas, t, view, end=False):
        self.globe.draw(canvas, view, t if not end else 99.0, rest=end)
        O.draw_ring(canvas, view, True, shown=ring_shown(t, end), glow=ring_glow(t, end))


class Coin7(scenes5.Coin):
    """The coin, flipping on the music's beat, with each persona's name set in the video's own type."""

    DROP_U = K.ANSWER - K.QUESTION
    FLIPS = [K.ANSWER - K.QUESTION - (5.6 - i) * K.BAR / 4 for i in range(5)]
    SPIN = (K.ANSWER - K.QUESTION - 0.46, K.ANSWER - K.QUESTION)

    def draw_name(self, canvas, kind, view, top, alpha):
        key = f"name-{kind}"
        T.PLACE[key] = scenes5.screen_of(view, *top)
        T.draw_block(canvas, key, 99.0, 0.0, alpha=alpha)


SC = dict(scenes5.SCENES)
SC["persona"] = Coin7()
SC["cover"] = Cover6()
SC["places"] = Places6()
SC["places"].extent = (600, 0, 1500, 950)
SC["calendar"] = Calendar6()
SC["clock"] = Clock6()
SC["clock"].extent = (600, -50, 1550, 900)
SC["models"] = Wrapped(scenes.SCENES["models"], (600, 0, 1500, 900))
SC["money"] = Money6()
SC["money"].extent = (700, 0, 1400, 900)
SC["summary"] = Card6()
SC["threads"] = Threads7()

# ------------------------------------------------------------------ where the rocket has to be exactly


def to_rel(t, p):
    x, y, d = camera(t)
    return (np.asarray(p, float) - np.array([x, y])) / d


def from_rel(t, r):
    x, y, d = camera(t)
    return np.array([x, y]) + np.asarray(r, float) * d


SHP = SC["shipped"]
COIN = SC["persona"]

# The launch from the pad, and the year's own orbit at the end.
T_LIFT = O.LAUNCH_LIFT
T_CLIMB_END = O.LAUNCH_LIFT + O.LAUNCH_CLIMB
T_FIRST = T_LIFT - 4.6  # on the pad from here (out of frame until the camera eases back to it)
OMEGA_END = 2 * math.pi / 4.4
T_ORBIT_END = CUT["end"] + 1.7  # when the rocket's back on the year's orbit
PHI_JOIN = 2.35  # where it joins: the near side's left, heading right across the planet's face


def phi_end(t):
    return PHI_JOIN - OMEGA_END * (t - T_ORBIT_END)


def orbit_world(phi, j=0):
    p, z = O.orbit_point(phi)
    show = math.sqrt(math.sin(phi) ** 2 + (O.ORB_B / O.ORB_A) ** 2 * math.cos(phi) ** 2)
    return world_of(j, p), z, show


def launch_world(t):
    p, ang = O.launch_point(O.launch_s(t))
    return world_of(0, p), ang


# The lap of the whole year, in the overview.
LOOP = (DROP + 3.05, DIVE[0])  # nothing is drawn in until it closes
ROCKET_GONE = DIVE[0] + 1.25  # it has jumped to warp: a point of light in the middle


def loop_s(t):
    p = prog(t, *LOOP)
    return smooth(p) * 0.85 + p * 0.15


def loop_point(s):
    th = ring_theta(STOPS.index("persona")) + 2 * math.pi * s
    return RING_C + RING_R * np.array([math.cos(th), math.sin(th)])


# Round the card: its border is the rim its own art hints at (stage px), and the line is laid on it.
WRAP = (T_HIT + 1.6, K.bar(42.5))
RIM = (850.5, 134.0, 1306.5, 710.0)
RIM_R = 50.0


def rim_point(s, grow=0.0, r=RIM_R):
    """A point s (0..1) round the card's border, clockwise from the foot of its left side."""
    x0, y0, x1, y1 = RIM[0] - grow, RIM[1] - grow, RIM[2] + grow, RIM[3] + grow
    r = r + grow
    w, h = x1 - x0, y1 - y0
    per = 2 * (w + h - 4 * r) + 2 * math.pi * r
    d = (s % 1.0) * per if s != 1.0 else per
    q = math.pi * r / 2
    ys = y1 - r - 2.0
    for kind, *a in (("l", (x0, ys), (x0, y0 + r)), ("a", (x0 + r, y0 + r), math.pi), ("l", (x0 + r, y0), (x1 - r, y0)),
                     ("a", (x1 - r, y0 + r), 1.5 * math.pi), ("l", (x1, y0 + r), (x1, y1 - r)), ("a", (x1 - r, y1 - r), 0.0),
                     ("l", (x1 - r, y1), (x0 + r, y1)), ("a", (x0 + r, y1 - r), math.pi / 2), ("l", (x0, y1 - r), (x0, ys))):
        if kind == "l":
            L = math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1])
            if d <= L:
                f = d / L
                return np.array([a[0][0] + (a[1][0] - a[0][0]) * f, a[0][1] + (a[1][1] - a[0][1]) * f])
            d -= L
        else:
            if d <= q:
                ang = a[1] + d / r
                return np.array([a[0][0] + r * math.cos(ang), a[0][1] + r * math.sin(ang)])
            d -= q
    return np.array([x0, ys])


@lru_cache(maxsize=1)
def _lap():
    """The lap's timing: an even pace along the sides, easing a little into each corner and out of it."""
    from scipy.ndimage import gaussian_filter1d
    n = 3000
    ss = np.linspace(0, 1, n + 1)
    pts = np.array([rim_point(v) for v in ss])
    d = np.gradient(pts, axis=0)
    ang = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    bend = np.abs(np.gradient(ang)) > 1e-4
    v = gaussian_filter1d(np.where(bend, 0.42, 1.0), n * 0.014, mode="nearest")
    cum = np.concatenate([[0.0], np.cumsum(0.5 * (1 / v[1:] + 1 / v[:-1]))])
    return ss, cum / cum[-1], float(v.mean())


def wrap_s(t):
    ss, frac, _ = _lap()
    return float(np.interp(prog(t, *WRAP), frac, ss))


RIM_LEN = 2 * ((RIM[2] - RIM[0]) + (RIM[3] - RIM[1]) - 4 * RIM_R) + 2 * math.pi * RIM_R


def lap_speed():
    """The lap's pace along a side, in stage px a second."""
    ss, frac, _ = _lap()
    i = 150
    return (ss[i] - ss[0]) / (frac[i] - frac[0]) * RIM_LEN / (WRAP[1] - WRAP[0])


def wrap_flight(t):
    """Where the rocket is on the frame: up the card's left side from below the frame, once round its
    border, exactly on the line, and on up past the top."""
    x0, ys = rim_point(0.0)
    if t < WRAP[0]:
        p = np.array([x0, ys + lap_speed() * (WRAP[0] - t)])
    elif t > WRAP[1]:
        p = np.array([x0, ys - lap_speed() * (t - WRAP[1])])
    else:
        p = rim_point(wrap_s(t))
    return W / 2 + (p[0] - FOCUS["summary"][0]) * S0, H / 2 + (p[1] - FOCUS["summary"][1]) * S0


def draw_ribbon(canvas, cam, t):
    """The line the rocket leaves along the card's border."""
    if t < WRAP[0] or t > dep_t(STOPS.index("summary")) + 1.6:
        return
    x, y, d = cam
    k = S0 / d
    js = STOPS.index("summary")
    tail = 34.0 / RIM_LEN  # it starts at the engine, not the nose
    s_now = wrap_s(t) - tail if t < WRAP[1] else min(1.0, 1 - tail + (t - WRAP[1]) * lap_speed() / RIM_LEN)
    if s_now <= 0.002:
        return
    n = max(2, int(700 * s_now))
    pts = np.array([rim_point(v) for v in np.linspace(0, s_now, n)]) + pos_of(js) - np.array(HOME)
    scr = np.c_[W / 2 + (pts[:, 0] - x) * k, H / 2 + (pts[:, 1] - y) * k]
    lime, pale = ink("#d2ff4d"), ink("#f6ffd8")
    closed = s_now >= 1.0
    flash = math.exp(-max(0.0, t - WRAP[1] - 0.1) * 4.0) if closed else 0.0
    buf = np.zeros((H, W, 4), np.float32)
    ip = np.round(scr * 16).astype(np.int32)
    width = max(1, int(round(3.4 * k / S0)))
    col = lime + (pale - lime) * flash
    cv2.polylines(buf, [ip], closed, (float(col[0]), float(col[1]), float(col[2]), 1.0), width, cv2.LINE_AA, shift=4)
    if not closed:
        m = max(2, n // 14)
        cv2.polylines(buf, [ip[-m:]], False, (float(pale[0]), float(pale[1]), float(pale[2]), 1.0), width, cv2.LINE_AA, shift=4)
    glow = cv2.GaussianBlur(buf, (0, 0), 5.0)
    buf = np.clip(buf + glow * (0.6 + 0.9 * flash), 0, 1)
    canvas *= 1 - buf[..., 3:4]
    canvas += buf


# ------------------------------------------------------------------ drawing the rocket

ART0 = motion.meta("cover")["art"][0]
ROCKET_SX = ART0["cw"] / ART0["w"] * 1.6  # stage px per sprite px


def rocket_size(t):
    """Screen px per sprite px."""
    launch = 0.78 + 0.22 * smooth(prog(t, T_CLIMB_END - 0.3, T_CLIMB_END + 1.2))
    end = 1 - 0.28 * smooth(prog(t, T_ORBIT_END - 1.4, T_ORBIT_END + 0.4))
    gone = 1 - smooth(prog(t, ROCKET_GONE - 0.5, ROCKET_GONE)) if t < T_HIT else 1.0
    return ROCKET_SX * S0 * FL.size_at(t) * launch * end * gone


def draw_rocket(canvas, cam, t, layer, cover=None):
    """The rocket, if it's on `layer` now. `cover` hides what's behind a body (the year's planet)."""
    if FL.layer_at(t) != layer:
        return
    sx, sy = FL.on_frame(t, cam)
    z, th, pitch, roll, thr = FL.get(t, "z", "theta", "pitch", "roll", "thr")
    size = rocket_size(t) * FL.perspective(z)
    if not (-300 < sx < W + 300 and -300 < sy < H + 300) or size < 0.05:
        return
    flick = 1 + 0.1 * math.sin(t * 43) * math.sin(t * 17 + 1)
    flame = 17.0 * thr * flick
    if t < T_LIFT - 0.55:
        flame = 0.0
    bright = 1.0 if z >= 0 else 1.0 - 0.22 * clamp(-z / 400)
    RK.draw(canvas, sx, sy, th, pitch, roll, size, flame, t, stretch=1 + 0.07 * clamp(thr - 0.6), bright=bright, cover=cover)


def _trail_points(t, cam):
    """The wake: where the engine has been over the last moment, as seen now."""
    x, y, d = cam
    out = []
    length = 0.0
    last = None
    size = rocket_size(t)
    for i in range(70):
        tt = t - i / 60
        if tt < T_CLIMB_END - 0.35 or FL.layer_at(tt) == "none":
            break
        if (t >= T_ORBIT_END and tt < T_ORBIT_END) or (t > WRAP[1] and tt < WRAP[1] + 0.3):
            break
        z, th, pitch = FL.get(tt, "z", "theta", "pitch")
        px, py = FL.pos(tt)
        sx, sy = W / 2 + (px - x) * S0 / d, H / 2 + (py - y) * S0 / d
        back = 7.0 * size * FL.perspective(z) * math.cos(pitch)
        q = np.array([sx - math.cos(th) * back, sy - math.sin(th) * back])
        if last is not None:
            length += float(np.hypot(*(q - last)))
        last = q
        out.append((q[0], q[1], FL.layer_at(tt), length, FL.perspective(z)))
        if length > 430:
            break
    return out, size


def draw_trail(canvas, cam, t, layer, cover=None):
    """A soft ribbon of exhaust that thins and cools as it's left behind, hidden wherever the rocket
    was behind something. It's a tapering band, not a line, so it bends as smoothly as the flight."""
    if t < T_CLIMB_END - 0.3 or WRAP[0] - 0.05 < t < WRAP[1] + 0.3:
        return
    pts, size = _trail_points(t, cam)
    if len(pts) < 4:
        return
    total = max(60.0, min(430.0, pts[-1][3]))
    P = np.array([(p[0], p[1]) for p in pts])
    tan = np.gradient(P, axis=0)
    n = np.hypot(tan[:, 0], tan[:, 1])
    nrm = np.c_[-tan[:, 1], tan[:, 0]] / np.maximum(n, 1e-6)[:, None]
    x0, y0 = np.maximum(np.floor(P.min(0)) - 40, 0).astype(int)
    x1, y1 = np.minimum(np.ceil(P.max(0)) + 40, (W, H)).astype(int)
    if x1 - x0 < 3 or y1 - y0 < 3:
        return
    buf = np.zeros((y1 - y0, x1 - x0, 4), np.float32)
    hot, warm, cool = ink("#ffe9a8"), ink("#c9a8ff"), ink("#6f5bff")
    org = np.array([x0, y0])
    for wide, strength in ((2.3, 0.26), (1.0, 0.85)):
        for i in reversed(range(len(pts) - 1)):
            if pts[i][2] != layer and pts[i + 1][2] != layer:
                continue
            f = pts[i][3] / total
            if f >= 1 or n[i] < 1e-3:
                continue
            a = (1 - f) ** 1.5 * strength
            col = hot + (warm - hot) * clamp(f * 4) if f < 0.25 else warm + (cool - warm) * clamp((f - 0.25) / 0.6)
            w0 = (2.5 * (1 - f) + 0.35) * size * 0.42 * wide * pts[i][4]
            f1 = min(1.0, pts[i + 1][3] / total)
            w1 = (2.5 * (1 - f1) + 0.35) * size * 0.42 * wide * pts[i + 1][4]
            quad = np.array([P[i] + nrm[i] * w0, P[i + 1] + nrm[i + 1] * w1, P[i + 1] - nrm[i + 1] * w1, P[i] - nrm[i] * w0]) - org
            cv2.fillPoly(buf, [np.round(quad * 16).astype(np.int32)], (float(col[0]) * a, float(col[1]) * a, float(col[2]) * a, a),
                         cv2.LINE_AA, shift=4)
    buf = cv2.GaussianBlur(buf, (0, 0), 1.6)
    if cover is not None:
        buf *= (1 - cover[y0:y1, x0:x1])[..., None]
    sub = canvas[y0:y1, x0:x1]
    sub *= 1 - buf[..., 3:4]
    sub += buf


def draw_boost(canvas, cam, t):
    """On the drop the engine kicks in: a ring of exhaust thrown off behind the rocket, seen nearly
    edge-on, with a scatter of sparks."""
    tau = t - K.DROP_IN
    if tau < 0 or tau > 0.9:
        return
    x, y, d = cam
    k = S0 / d
    p0 = FL.pos(K.DROP_IN)
    th = FL.get(K.DROP_IN, "theta")[0]
    ax = np.array([math.cos(th), math.sin(th)])
    c = p0 - ax * 30
    sx, sy = W / 2 + (c[0] - x) * k, H / 2 + (c[1] - y) * k
    e = 1 - (1 - tau / 0.9) ** 3
    a = (1 - tau / 0.9) ** 1.8
    layer = np.zeros((H, W, 3), np.float32)
    for grow, col, wid in ((1.0, ink("#fff3c4"), 4.0), (0.62, ink("#c9a8ff"), 3.0)):
        rr = (14 + 175 * e * grow)
        cv2.ellipse(layer, (int(sx * 16), int(sy * 16)), (int(rr * 0.34 * 16), int(rr * 16)), math.degrees(th), 0, 360,
                    tuple(float(v) * a for v in col), max(1, int(round(wid * (1 - 0.7 * e)))), cv2.LINE_AA, shift=4)
    rng = np.random.default_rng(8)
    for _ in range(26):
        ang = th + math.pi + rng.normal(0, 0.55)
        dist = (40 + 240 * rng.random()) * e
        q = (sx + math.cos(ang) * dist, sy + math.sin(ang) * dist)
        r = 2.6 * (1 - tau / 0.9) * (0.5 + rng.random())
        cv2.circle(layer, (int(q[0] * 16), int(q[1] * 16)), max(1, int(r * 16)), tuple(float(v) * a for v in ink("#ffd25c")), -1, cv2.LINE_AA, shift=4)
    g = np.exp(-((tau / 0.22) ** 2))
    if g > 0.02:
        yy, xx = np.ogrid[0:H, 0:W]
        layer += (np.exp(-(((xx - sx) ** 2 + (yy - sy) ** 2) / 95.0**2)) * 0.5 * g).astype(np.float32)[..., None] * ink("#ffe9a8")
    layer += cv2.GaussianBlur(layer, (0, 0), 4) * 0.7
    canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(layer, 0, 1))


# ------------------------------------------------------------------ the year's ring of dots, drawn by the rocket


def ring_shown(t, end=False):
    """The year's ring of dots: there from the dawn (as in the art), always at the end."""
    if end:
        return lambda ang: 1.0
    a = smooth(prog(t, O.DIGITS[1] - 0.8, O.DIGITS[1] + 0.3))
    return lambda ang: a


def ring_glow(t, end=False):
    """The dots the rocket has just passed round the year at the end, lit behind it."""
    if not end or t < T_ORBIT_END - 1.0:
        return None
    phi = phi_end(t)

    def glow(ang):
        back = (ang - phi) % (2 * math.pi)
        return max(0.0, 1 - back / 1.6) ** 1.5

    return glow


# ------------------------------------------------------------------ titles

HUD_VIEW = (1.0, HOME[0], HOME[1])


@lru_cache(maxsize=12)
def scrim(src):
    im = cv2.imread(str(motion.plate(src, "scrim.png")), cv2.IMREAD_UNCHANGED)
    small = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    small[..., :3] *= small[..., 3:4]
    return small


@lru_cache(maxsize=1)
def left_shade():
    """A soft darkening behind the titles' column, so big type reads over any cloud."""
    xx = np.arange(W, dtype=np.float32) / W
    yy = np.arange(H, dtype=np.float32) / H
    a = np.clip(1 - (xx - 0.12) / 0.48, 0, 1)[None, :] ** 1.6 * (0.75 + 0.25 * np.sin(np.pi * yy)[:, None])
    out = np.zeros((H, W, 4), np.float32)
    out[..., 3] = a * 0.55
    return out


def draw_shade(canvas, a, src=None):
    if a <= 0.002:
        return
    if src is not None:
        s = scrim(src) * a
        canvas *= 1 - s[..., 3:4]
        canvas += s
    s = left_shade()[..., 3:4] * a
    canvas[..., :3] *= 1 - s


def presence(t, t_in, t_out):
    return smooth(prog(t, t_in - 0.3, t_in + 0.4)) * (1 - smooth(prog(t, t_out + 0.2, t_out + 0.8)))


TITLE_T = {  # (in, out) relative to the chapter's cut
    "tokens": (0.55, 4.3), "threads": (0.55, 4.3), "places": (0.6, 4.3), "calendar": (0.5, 4.3), "clock": (0.6, 4.3),
    "models": (0.6, 4.3), "money": (0.55, 4.3), "shipped": (0.6, 4.3),
}


def draw_shades(canvas, t):
    """The darkening behind the titles, under the rocket (so it stays bright as it flies past them)."""
    for name, (a, b) in TITLE_T.items():
        t_in, t_out = CUT[name] + a, CUT[name] + b
        if t_in - 0.5 < t < t_out + 1.3:
            draw_shade(canvas, presence(t, t_in, t_out), SRC[name])
    q_in, a_out = CUT["persona"] + 0.45, RISE[0] - 0.3
    if q_in - 0.5 < t < a_out + 1.3:
        draw_shade(canvas, presence(t, q_in, a_out), "archetype")


def hud(canvas, path, opacity=1.0, shift=(0.0, 0.0), scale=1.0, anchor=None):
    if opacity <= 0.002:
        return
    img, org = scenes.piece(Path(path))
    place(canvas, img, org, HUD_VIEW, anchor=anchor, scale=scale, shift=shift, opacity=opacity)


def draw_titles(canvas, t):
    # The opening's title, under the year: it belongs to the scene, so it rises and shrinks with
    # the year as the camera eases back to the launch pad, and clears before ignition.
    if 9.3 < t < 14.8:
        tmp = np.zeros_like(canvas)
        T.draw_block(tmp, "cover", t, 9.75, 13.2)
        x, y, d = camera(t)
        ax, ay = T.PLACE["cover"]
        # The title's anchor as a world point (where it sits when the camera rests on the year).
        wx = O.LOCKUP_FOCUS[0] - HOME[0] + (ax - W / 2) / S0
        wy = O.LOCKUP_FOCUS[1] - HOME[1] + (ay - H / 2) / S0
        sx, sy = W / 2 + (wx - x) * S0 / d, H / 2 + (wy - y) * S0 / d
        s = 1 / d
        if abs(s - 1) > 1e-4 or abs(sx - ax) > 0.01 or abs(sy - ay) > 0.01:
            M = np.float32([[s, 0, sx - s * ax], [0, s, sy - s * ay]])
            tmp = cv2.warpAffine(tmp, M, (W, H), flags=cv2.INTER_LINEAR)
        canvas *= 1 - tmp[..., 3:4]
        canvas += tmp
    for name, (a, b) in TITLE_T.items():
        t_in, t_out = CUT[name] + a, CUT[name] + b
        if t_in - 0.5 < t < t_out + 1.3:
            T.draw_block(canvas, name, t, t_in, t_out)
    # The question, then the answer.
    q_in, q_out = CUT["persona"] + 0.45, DROP - 0.5
    a_in, a_out = DROP + 0.1, RISE[0] - 0.3
    if q_in - 0.5 < t < a_out + 1.3:
        T.draw_block(canvas, "question", t, q_in, q_out)
        T.draw_block(canvas, "persona", t, a_in, a_out)
    # Under the card.
    # It belongs to the scene: as the camera lifts off for home, it stays with the card.
    js = STOPS.index("summary")
    if T_HIT + 1.5 < t < arr_t(js + 1):
        x, y, d = camera(t)
        rest = pos_of(js) + np.array(FOCUS["summary"]) - np.array(HOME)
        T.draw_block(canvas, "seeyou", t, T_HIT + 1.75, shift=((rest[0] - x) * S0 / d, (rest[1] - y) * S0 / d))
    draw_end_titles(canvas, t)


END_PARTS = ["end-brand", "end-pill", "end-small", "end-fine"]
END_AT = {"end-brand": 52.0, "end-pill": 846.0, "end-small": 934.0, "end-fine": 962.0}


def draw_end_titles(canvas, t):
    t0 = CUT["end"] + 1.05
    if t < t0 - 0.1:
        return
    T.draw_block(canvas, "end", t, t0)
    for k, name in enumerate(END_PARTS):
        rise, op = motion.line_in(t, t0 + (0.0 if k == 0 else 0.45 + 0.16 * k), 0.7, 22.0)
        if op <= 0:
            continue
        img, org = scenes.piece(F3 / "texts" / f"{name}.png")
        h_css = img.shape[0] / 2
        w_css = img.shape[1] / 2
        sc = 1.4 if name == "end-brand" else 1.0
        # Screen position wanted for the part's top centre -> stage shift (HUD view maps stage to screen 1:S0).
        want_x, want_y = W / 2, END_AT[name]
        cur_x = (org[0] + w_css / 2 - HOME[0]) * S0 + W / 2
        cur_y = (org[1] - HOME[1]) * S0 + H / 2
        shift = ((want_x - cur_x) / S0, (want_y - cur_y) / S0 + rise / S0)
        hud(canvas, F3 / "texts" / f"{name}.png", op, shift=shift, scale=sc, anchor=(org[0] + w_css / 2, org[1]))


# ------------------------------------------------------------------ the overview: the year as one ring


def draw_route(canvas, cam, t):
    """The rocket's lap of the ring, left glowing behind it."""
    if t < LOOP[0] or t > LOOP[1] + 1.2:
        return
    x, y, d = cam
    k = S0 / d
    s_now = loop_s(min(t, LOOP[1]))
    if s_now <= 0.002:
        return
    fade = 1 - smooth(prog(t, LOOP[1] + 0.1, LOOP[1] + 1.1))
    ping = smooth(prog(t, LOOP[1] - 0.1, LOOP[1])) if t < LOOP[1] else math.exp(-(((t - LOOP[1]) / 0.35) ** 2))
    n = max(2, int(360 * s_now))
    ss = np.linspace(0, s_now, n)
    pts = np.array([loop_point(s) for s in ss])
    scr = np.c_[W / 2 + (pts[:, 0] - x) * k, H / 2 + (pts[:, 1] - y) * k]
    buf = np.zeros((H, W, 4), np.float32)
    for i in range(len(scr) - 1):
        a = fade * (0.55 + 0.45 * (i / max(1, len(scr) - 1)) ** 3)
        col = ink("#d2ff4d") + (ink("#f6ffd8") - ink("#d2ff4d")) * ping
        c = (float(col[0]) * a, float(col[1]) * a, float(col[2]) * a, a)
        cv2.line(buf, (int(round(scr[i, 0] * 16)), int(round(scr[i, 1] * 16))), (int(round(scr[i + 1, 0] * 16)), int(round(scr[i + 1, 1] * 16))),
                 c, 2, cv2.LINE_AA, shift=4)
    glow = cv2.GaussianBlur(buf, (0, 0), 3.0)
    buf = np.clip(buf + glow * (0.8 + 1.2 * ping), 0, 1)
    canvas *= 1 - buf[..., 3:4] * 0.9
    canvas += buf * 0.9


# ------------------------------------------------------------------ the year, gathered into the card
#
# Each chapter's number, which popped up beside its place as the rocket passed, lets go of it as a
# light in the chapter's colour, still carrying its number. The nine lights fall into formation
# round the frame's exact middle and fly ahead of the camera through a long warp, slowly wheeling,
# readable all the way. Then they dive into the middle one after another, the core growing with
# each, and on the last the hit: flash, hold, shockwave, and the card springs out of it with the
# same numbers on it.

PIC = {"cover": (O.PC[0], O.PC[1]), "tokens": (1170.0, 430.0), "threads": (1078.0, 420.0), "places": (1085.0, 470.0),
       "calendar": (740.0, 517.0), "clock": (1078.0, 398.0), "models": (1078.0, 422.0), "money": (1078.0, 450.0),
       "shipped": (1150.0, 480.0), "persona": (1078.0, 435.0)}
ACCENT = {"cover": "#d2ff4d", "tokens": "#ffd25c", "threads": "#d2ff4d", "places": "#5ed38a", "calendar": "#7cf3ff",
          "clock": "#ffd25c", "models": "#ff9a6e", "money": "#ffb38a", "shipped": "#7cf3ff", "persona": "#ffd25c"}


LIGHTS = RING[1:]  # the nine chapters, in order round the ring
LIFT_DUR = 0.85
FALL_T = (T_HIT - 1.12, T_HIT - 0.6)  # the first and last starting its dive into the middle
FALL_DUR = 0.56
FORM_RX, FORM_RY = 610.0, 350.0  # the formation, on the frame
WHEEL = math.radians(34)  # how far it turns on the way
CENTRE = np.array([W / 2, H / 2])


def lift_t(i):
    """The lights let go of their places together, one just after another round the ring, and only
    once the rocket has closed its loop of the whole year."""
    return LOOP[1] + 0.04 * i


def fall_t(i):
    return FALL_T[0] + (FALL_T[1] - FALL_T[0]) * i / (len(LIGHTS) - 1)


def land_t(i):
    return fall_t(i) + FALL_DUR


def wheel(t):
    p = prog(t, LOOP[1], T_HIT)
    return WHEEL * (p * p * (3 - 2 * p) * 0.5 + p * 0.5)


def place_angle(i):
    """Where light i's place is round the ring, from the middle of it."""
    v = POS[i + 1] - RING_C
    return math.atan2(v[1], v[0])


@lru_cache(maxsize=4096)
def light_point(i, tq):
    """Light i on the frame at t = tq/480: on its place, then in formation, then into the middle."""
    t = tq / 480.0
    ang = place_angle(i)
    x, y, d = camera(min(t, lift_t(i)))
    src = world_of(i + 1, PIC[LIGHTS[i]])
    home = np.array([W / 2 + (src[0] - x) * S0 / d, H / 2 + (src[1] - y) * S0 / d])
    g = smoother(prog(t, lift_t(i), lift_t(i) + LIFT_DUR))
    a = ang + wheel(t)
    breathe = 1 + 0.025 * math.sin(t * 2.1 + i * 1.7)
    form = CENTRE + np.array([FORM_RX * math.cos(a), FORM_RY * math.sin(a)]) * breathe
    p = home + (form - home) * g
    e = prog(t, fall_t(i), land_t(i))
    if e > 0:
        v = p - CENTRE
        q = e * e * (0.35 + 0.65 * e)
        turn = 1.5 * e * e
        c, s = math.cos(turn), math.sin(turn)
        v = np.array([c * v[0] - s * v[1], s * v[0] + c * v[1]]) * (1 - q)
        p = CENTRE + v
    return p


def light_at(i, t):
    return light_point(i, int(round(t * 480)))


def warp_speed(t):
    """How fast we're going: up to a steady warp, a last push, then dropping out of it as the card
    forms (the streaks shorten back into stars)."""
    up = smoother(prog(t, DIVE[0] + 0.05, DIVE[0] + 1.15)) + 0.5 * smooth(prog(t, T_HIT - 1.4, T_HIT - 0.4))
    return up * (1 - smoother(prog(t, T_HIT - 0.3, T_HIT + 0.6)))


@lru_cache(maxsize=1)
def _warp_way():
    ts = np.arange(DIVE[0] - 0.1, T_HIT + 0.8, 1 / 240)
    return ts, np.cumsum([warp_speed(t) / 240 for t in ts])


def draw_warp(canvas, t):
    """Space rushing past: a tunnel of stars about the frame's exact middle, each a streak as long as
    it travels while the shutter's open."""
    v = warp_speed(t)
    on = smooth(prog(v, 0.02, 0.5)) * (1 - smooth(prog(t, T_HIT - 0.1, T_HIT + 0.55)))
    if t < DIVE[0] - 0.1 or on < 0.01:
        return
    ts, way = _warp_way()
    far = float(np.interp(t, ts, way))
    rng = np.random.default_rng(404)
    n = 620
    ang = rng.uniform(0, 2 * math.pi, n)
    rad = np.sqrt(rng.uniform(0.03, 1.0, n)) * 900
    z0 = rng.uniform(0, 1, n)
    tint = rng.random(n)
    bright = rng.uniform(0.35, 1.0, n)
    z = (z0 - far * 0.85) % 1.0
    tail = np.minimum(z + 0.012 + 0.115 * v, 1.2)
    zn, zf = 0.05 + z, 0.05 + tail
    layer = np.zeros((H, W, 3), np.float32)
    c, s = np.cos(ang), np.sin(ang)
    r0, r1 = rad * 0.34 / zn, rad * 0.34 / zf
    a = bright * np.clip((1 - z) / 0.35, 0, 1) * np.clip(z / 0.03, 0, 1) * 0.6 * on
    pal = [ink("#ffffff"), ink("#c9b8ff"), ink("#7cf3ff"), ink("#e6ff9a")]
    for i in range(n):
        if r1[i] > 1250 or a[i] < 0.02:
            continue
        col = pal[0] if tint[i] < 0.62 else pal[1] if tint[i] < 0.86 else pal[2] if tint[i] < 0.95 else pal[3]
        p0 = (W / 2 + c[i] * r0[i], H / 2 + s[i] * r0[i])
        p1 = (W / 2 + c[i] * r1[i], H / 2 + s[i] * r1[i])
        cv2.line(layer, (int(p0[0] * 16), int(p0[1] * 16)), (int(p1[0] * 16), int(p1[1] * 16)), tuple(float(q) * float(a[i]) for q in col),
                 1 if zn[i] > 0.3 else 2, cv2.LINE_AA, shift=4)
    canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(layer, 0, 1))


def core_size(t):
    """The light in the middle: the rocket's engine at first, then larger with every light that lands."""
    base = 4.5 * smooth(prog(t, ROCKET_GONE - 0.9, ROCKET_GONE + 0.1))
    grow = 0.0
    for i in range(len(LIGHTS)):
        a = t - land_t(i)
        if a > 0:
            grow += min(1.0, a / 0.09) * (1 + 0.5 * math.exp(-a * 9))
    return base + 2.4 * grow


def draw_streams(canvas, cam, t):
    """The nine lights and the core."""
    if t < RISE[1] - 0.6 or t > T_HIT + 1.5:
        return
    buf = np.zeros((H, W, 3), np.float32)
    white = np.array([1.0, 1.0, 1.0], np.float32)
    v = warp_speed(t)
    for i, name in enumerate(LIGHTS):
        col = ink(ACCENT[name])
        t0 = lift_t(i)
        # Its place catches the light as it lets go.
        fl = math.exp(-(((t - t0) / 0.16) ** 2))
        if fl > 0.03:
            dith_star(buf, light_at(i, t0), 16 + 20 * fl, col, fl)
        on = smooth(prog(t, t0 - 0.1, t0 + 0.2))
        if on <= 0 or t >= land_t(i):
            continue
        e = prog(t, fall_t(i), land_t(i))
        # The tail: where it's been, streaming outward past us as we fly.
        pts = []
        for j in range(22):
            lag = j * 0.018
            if t - lag < t0:
                break
            q = light_at(i, t - lag)
            q = CENTRE + (q - CENTRE) * (1 + 1.15 * v * lag * (1 - 0.75 * e))
            pts.append(q)
        for j in range(len(pts) - 1):
            f = j / max(1, len(pts) - 1)
            w = (1 - f) ** 1.3 * (7.5 - 2.5 * e) + 0.8
            a = (1 - f) ** 1.7 * on
            cc = col + (white - col) * max(0.0, 0.45 - f * 2)
            cv2.line(buf, (int(pts[j][0] * 16), int(pts[j][1] * 16)), (int(pts[j + 1][0] * 16), int(pts[j + 1][1] * 16)),
                     tuple(float(c_) * a * 0.85 for c_ in cc), max(1, int(round(w))), cv2.LINE_AA, shift=4)
        h = light_at(i, t)
        cv2.circle(buf, (int(h[0] * 16), int(h[1] * 16)), int(8.5 * 16), tuple(float(c_) * 0.5 * on for c_ in col), -1, cv2.LINE_AA, shift=4)
        cv2.circle(buf, (int(h[0] * 16), int(h[1] * 16)), int(4.0 * 16), (float(on), float(on), float(on)), -1, cv2.LINE_AA, shift=4)
    # A ring of each light's colour as it lands.
    for i, name in enumerate(LIGHTS):
        a = t - land_t(i)
        if 0 < a < 0.4:
            q = a / 0.4
            cv2.circle(buf, (int(CENTRE[0] * 16), int(CENTRE[1] * 16)), int((14 + 120 * (1 - (1 - q) ** 3)) * 16),
                       tuple(float(c_) * (1 - q) ** 2 * 0.8 for c_ in ink(ACCENT[name])), 2, cv2.LINE_AA, shift=4)
    # The core. Once the last light's in, it stays right where it is and cools into the ball of light
    # in the card's own picture, which is the same size in the same place.
    tau = t - T_HIT
    k = S0 / cam[2]
    ball = world_of(STOPS.index("summary"), HUB)
    q0 = CENTRE if tau < 0 else np.array([W / 2 + (ball[0] - cam[0]) * k, H / 2 + (ball[1] - cam[1]) * k])
    w = smooth(prog(tau, -0.15, 0.2))
    r = core_size(t) * (1 + 0.04 * math.sin(t * 31)) * (1 - w) + HUB_R * k * 0.96 * w
    live = 1 - smooth(prog(tau, 0.3, 0.95))
    if r > 0.5 and live > 0.003:
        g = clamp(r / 22)
        cv2.circle(buf, (int(q0[0] * 16), int(q0[1] * 16)), int(r * 16), tuple(float(c_) * live for c_ in ink("#f6ffd8")), -1, cv2.LINE_AA, shift=4)
        if g > 0.05:
            yy, xx = np.ogrid[0:H, 0:W]
            rad = np.hypot(xx + 0.5 - q0[0], yy + 0.5 - q0[1])
            swell = math.exp(-((tau / 0.2) ** 2))
            halo = np.exp(-((rad / (26 + 46 * g + 60 * swell)) ** 2)).astype(np.float32) * (0.22 + 0.3 * g + 0.12 * swell) * live
            buf += halo[..., None] * ink("#d9d2ff")
    # And the lights swing back out of it as the card's own parts.
    for i, (name, target, t0, dur, cell) in enumerate(SPARKS):
        p = (tau - t0) / dur
        if p <= 0 or p > 1.6:
            continue
        col = ink(ACCENT[name])
        js = STOPS.index("summary")

        def on_frame(q):
            ww = world_of(js, q)
            return np.array([W / 2 + (ww[0] - cam[0]) * k, H / 2 + (ww[1] - cam[1]) * k])

        if p < 1:
            pts = [on_frame(spark_point(i, tau - j * 0.014)[0]) for j in range(12)]
            fade = min(1.0, p * 5)
            for j in range(len(pts) - 1):
                f = j / (len(pts) - 1)
                cc = col + (white - col) * max(0.0, 0.5 - f * 2)
                cv2.line(buf, (int(pts[j][0] * 16), int(pts[j][1] * 16)), (int(pts[j + 1][0] * 16), int(pts[j + 1][1] * 16)),
                         tuple(float(c_) * (1 - f) ** 1.6 * 0.8 * fade for c_ in cc), max(1, int(round(6 * (1 - f) + 0.8))), cv2.LINE_AA, shift=4)
            cv2.circle(buf, (int(pts[0][0] * 16), int(pts[0][1] * 16)), int(3.6 * 16), (fade, fade, fade), -1, cv2.LINE_AA, shift=4)
        else:
            # Landed: its figure (or branch) catches the light.
            a = (p - 1) * dur
            q = on_frame(np.array(target))
            fl = math.exp(-a * 7.0)
            if fl > 0.04:
                yy, xx = np.ogrid[0:H, 0:W]
                rx, ry = ((105.0, 34.0) if cell else (26.0, 26.0))
                blob = np.exp(-(((xx - q[0]) / rx) ** 2 + ((yy - q[1]) / ry) ** 2)).astype(np.float32) * fl * 0.5
                buf += blob[..., None] * col
    glow = buf + cv2.GaussianBlur(buf, (0, 0), 4) * 0.8 + cv2.resize(cv2.GaussianBlur(cv2.resize(buf, (W // 4, H // 4)), (0, 0), 5), (W, H)) * 0.55
    canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(glow, 0, 1))


@lru_cache(maxsize=16)
def label_pass(i):
    """When the rocket's lap passes place i+1."""
    kk = i + 1
    s_place = ((kk - STOPS.index("persona")) % NRING) / NRING
    for tt in np.linspace(LOOP[0], LOOP[1], 400):
        if loop_s(tt) >= s_place:
            return float(tt)
    return LOOP[0]


def draw_labels(canvas, cam, t):
    """Each chapter's number: popping up beside its place as the rocket passes, then carried by its
    light through the warp."""
    if t < LOOP[0] or t > T_HIT:
        return
    x, y, d = cam
    k = S0 / d
    for i, name in enumerate(LIGHTS):
        t_pass = label_pass(i) if name != "persona" else RISE[1] - 0.7
        if t < t_pass:
            continue
        lines, width, height = T.layout(f"lab-{name}")
        # Beside its place: outward from the ring's middle.
        out = POS[i + 1] - RING_C
        out = out / np.linalg.norm(out)
        anchor = POS[i + 1] + out * 1150
        at = np.array([W / 2 + (anchor[0] - x) * k + out[0] * width * 0.35 - width / 2, H / 2 + (anchor[1] - y) * k - height / 2])
        # With its light: on the side toward the middle, clear of the tail streaming out behind it.
        h = light_at(i, t)
        o = (h - CENTRE) / max(1.0, float(np.hypot(*(h - CENTRE))))
        tag = h - o * (24 + abs(o[0]) * width / 2 + abs(o[1]) * 24) - np.array([width / 2, height / 2])
        g = smoother(prog(t, lift_t(i), lift_t(i) + LIFT_DUR * 0.8))
        q = at + (tag - at) * g
        a = smooth(prog(t, t_pass, t_pass + 0.35)) * (1 - smooth(prog(t, fall_t(i) - 0.25, fall_t(i) + 0.2)))
        if a <= 0.003:
            continue
        T.PLACE[f"lab-{name}"] = (float(q[0]), float(q[1]))
        T.draw_block(canvas, f"lab-{name}", t, t_pass - 0.1, alpha=a)


def dith_star(buf, p, size, col, a):
    """A thin four-point glint (the site's sparkle shape, drawn smooth here because it moves)."""
    x, y = p
    for dx, dy in ((1, 0), (0, 1)):
        cv2.line(buf, (int((x - dx * size) * 16), int((y - dy * size) * 16)), (int((x + dx * size) * 16), int((y + dy * size) * 16)),
                 tuple(float(v) * a for v in col), 2, cv2.LINE_AA, shift=4)
    cv2.circle(buf, (int(x * 16), int(y * 16)), int(3 * 16), tuple(float(v) * a for v in col), -1, cv2.LINE_AA, shift=4)


def gather_dim(t):
    """The world dims while the year gathers, so the lights and their numbers lead."""
    return 0.4 * smooth(prog(t, LOOP[1], DIVE[0] + 1.0)) * (1 - smooth(prog(t, T_HIT - 0.1, T_HIT + 0.8)))


def draw_hit(canvas, cam, t):
    """The last light landing: a soft swell of light and one ring riding out on the card's forming
    edge. Nothing cuts; it's the push the card grows on."""
    tau = t - T_HIT
    if tau < -0.2 or tau > 1.0:
        return
    k = S0 / cam[2]
    ball = world_of(STOPS.index("summary"), HUB)
    c = (W / 2 + (ball[0] - cam[0]) * k, H / 2 + (ball[1] - cam[1]) * k)
    fl = 0.4 * (smooth(prog(tau, -0.2, 0.0)) if tau < 0 else math.exp(-tau / 0.2))
    if fl > 0.01:
        yy, xx = np.ogrid[0:H, 0:W]
        rad = np.hypot(xx - c[0], yy - c[1]) / 300
        f = (fl * np.exp(-rad * rad)).astype(np.float32)[..., None]
        canvas[..., :3] = canvas[..., :3] * (1 - f) + np.array([0.98, 0.95, 0.96], np.float32) * f
    if tau > 0:
        rr = form_front(tau) * k
        a = math.exp(-tau / 0.22) * 0.8
        if a > 0.02:
            layer = np.zeros((H, W, 3), np.float32)
            cv2.circle(layer, (int(c[0] * 16), int(c[1] * 16)), int(rr * 16), tuple(float(v) * a for v in ink("#d2ff4d")), 3, cv2.LINE_AA, shift=4)
            layer += cv2.GaussianBlur(layer, (0, 0), 5) * 0.9
            canvas[..., :3] = 1 - (1 - canvas[..., :3]) * (1 - np.clip(layer, 0, 1))


# ------------------------------------------------------------------ the space between places

GAPS = [
    ("moon", 0.35, 70, ("#0c0a24", "#241f4a", "#4a4380", "#8a82c0", "#d4cff0"), 1, None),
    ("rocks", -0.25, 62, ("#061413", "#12302d", "#285650", "#4f8a80", "#a9d6cc"), -1, None),
    ("ringed", 0.8, 150, ("#140a2e", "#3a1d6b", "#6a3fb0", "#a77ce0", "#e8d8ff"), 1, "#c9b8ff"),
    ("comet", 0.2, 16, ("#06132e", "#2f6fb0", "#7fb8e8", "#e6f6ff", "#ffffff"), -1, None),
    ("ice", 0.5, 90, ("#06132e", "#123a6e", "#2f6fb0", "#7fb8e8", "#e6f6ff"), 1, None),
    ("rocks", -0.2, 58, ("#14061a", "#341440", "#5e2c6a", "#9a5aa6", "#e0b8e8"), -1, None),
    ("moon", 0.6, 110, ("#1a0806", "#4a1810", "#8a3a22", "#d0784c", "#ffd0a8"), 1, None),
    ("moon", 0.3, 60, ("#100a10", "#2a1e2a", "#584458", "#9a8098", "#e6d6e4"), -1, None),
    ("comet", 0.15, 18, ("#04103a", "#1f3fae", "#7cf3ff", "#e8fbff", "#ffffff"), 1, None),
]


def make_bodies():
    out = []
    for j, (kind, depth, r, inks, side, ring) in enumerate(GAPS):
        mid = (pos_of(j) + pos_of(j + 1)) / 2
        n = (mid - RING_C) / np.linalg.norm(mid - RING_C)
        along = chord_dir(j)
        p = mid + n * (SAG * 0.9 + side * 430) + along * (160 if j % 2 else -160)
        out.append(scenes5.Body(kind, p[0], p[1], depth, r, inks, seed=j * 7 + 3, ring=ring))
    return out


BODIES = make_bodies()
# The way home from the card to the year passes a ringed giant off to one side.
_mid = (RING_C + POS[0]) / 2
BODIES.append(scenes5.Body("ringed", _mid[0] + 1150, _mid[1] + 300, 0.75, 135,
                           ("#0c0a24", "#2a1f5e", "#4a3aa0", "#8f80ff", "#d9d2ff"), seed=91, ring="#d2ff4d"))

# ------------------------------------------------------------------ a frame

FL.bind(sys.modules[__name__])


def scene_view(k, cam):
    x, y, d = cam
    P = pos_of(k)
    return (1 / d, HOME[0] + x - P[0], HOME[1] + y - P[1])


def parked(t):
    """Whether the camera is dead still. Only then may pixel art snap to whole pixels: snapping while
    it drifts turns a slow glide into uneven one-pixel ticks."""
    a, b = np.array(camera(t - 1 / 120)), np.array(camera(t + 1 / 120))
    return float(np.hypot(*(a - b)[:2])) * S0 / a[2] < 0.01 and abs(a[2] - b[2]) < 1e-6


def render_frame(t_real):
    t = t_real
    cam = camera(t)
    comp.SNAP = parked(t)
    # Into the hit the stars stretch into long streaks (a longer shutter as the dive speeds up).
    warp = smooth(prog(t, DIVE[0] + 0.2, DIVE[0] + 1.4)) * (1 - smooth(prog(t, T_HIT - 0.3, T_HIT + 0.3)))
    prev = camera(t - (0.5 + 2.6 * warp) / FPS)
    canvas = np.zeros((H, W, 4), np.float32)
    draw_sky(canvas, cam)
    snap, comp.SNAP = comp.SNAP, False  # the clouds drift by themselves
    draw_nebula(canvas, cam, t)
    comp.SNAP = snap
    draw_stars(canvas, t, cam, prev, boost=1 + 0.9 * min(1.0, speed(t) / 1.2))
    for b in BODIES:
        if b.depth > 0:
            b.draw(canvas, t, cam)
    # The year: the cover at the start, the same place as the end.
    je = STOPS.index("end")
    end_mode = t > CUT["summary"]
    cv0 = scene_view(0, cam)
    cover_visible = scenes5.stage_box_visible(cv0, SC["cover"].extent)
    if cover_visible:
        tc = t if not end_mode else 99.0
        SC["cover"].draw_back(canvas, tc, cv0, end=end_mode)
        # The rocket behind the planet (hidden where the disc covers it).
        if end_mode:
            behind = O.planet_cover(cv0)
            draw_trail(canvas, cam, t, "planet", cover=behind)
            draw_rocket(canvas, cam, t, "planet", cover=behind)
        SC["cover"].draw_front(canvas, tc, cv0, end=end_mode)
    # Behind chapter objects.
    draw_trail(canvas, cam, t, "back")
    draw_rocket(canvas, cam, t, "back")
    for k in range(1, NRING + 1):
        name = STOPS[k]
        sc = SC[name]
        view = scene_view(k, cam)
        if not scenes5.stage_box_visible(view, sc.extent):
            continue
        sc.draw(canvas, t, t - CUT[name], view)
    draw_route(canvas, cam, t)
    for b in BODIES:
        if b.depth <= 0:
            b.draw(canvas, t, cam)
    dim = gather_dim(t)
    if dim > 0.002:
        canvas[..., :3] *= 1 - dim
    draw_warp(canvas, t)
    draw_shades(canvas, t)
    draw_ribbon(canvas, cam, t)
    draw_trail(canvas, cam, t, "front")
    draw_boost(canvas, cam, t)
    draw_rocket(canvas, cam, t, "front")
    draw_streams(canvas, cam, t)
    draw_grain(canvas)
    draw_labels(canvas, cam, t)
    draw_titles(canvas, t)
    draw_hit(canvas, cam, t_real)
    fade = 1 - smooth(prog(t, END, TOTAL))
    return canvas[..., :3] * fade


def frame(t):
    v = speed(t)
    n = (5 if v > 0.45 else 3 if v > 0.18 else 1) if travel_of(t) is not None else 1
    if t < O.PULL[1]:
        # The pull-back: the lights near the frame's edges race outward, so they get a shutter.
        n = 5 if v > 0.5 else 3 if v > 0.2 else 1
    if RISE[0] < t < DIVE[1]:
        n = 3 if v > 0.25 and t < DIVE[0] else 1
    if n == 1:
        img = render_frame(t)
    else:
        img = sum(render_frame(t + (k / (n - 1) - 0.5) * 0.55 / FPS) for k in range(n)) / n
    return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)


def main():
    OUT.mkdir(exist_ok=True)
    FL.sim()
    for which in O.MAP_HALF:
        O.ground(which)
        O.city(which)
    args = sys.argv[1:]
    if args and args[0] == "--at":
        stills = OUT / "stills7"
        stills.mkdir(exist_ok=True)
        for old in stills.glob("*.jpg"):
            old.unlink()
        with Pool(min(12, len(args) - 1)) as pool:
            imgs = pool.map(frame, [float(v) for v in args[1:]])
        for v, img in zip(args[1:], imgs):
            cv2.imwrite(str(stills / f"{float(v):06.2f}.jpg"), img, [cv2.IMWRITE_JPEG_QUALITY, 92])
        print(stills)
        return
    t0, t1, name = 0.0, TOTAL, "video7"
    if args and args[0] == "--range":
        t0, t1, name = float(args[1]), float(args[2]), "section7"
    fps = FPS
    if "--fps" in args:
        fps = int(args[args.index("--fps") + 1])
    times = [t0 + i / fps for i in range(int(round((t1 - t0) * fps)))]
    path = OUT / f"{name}.mp4"
    enc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
         "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-tune", "film", "-movflags", "+faststart", str(path)],
        stdin=subprocess.PIPE,
    )
    with Pool(12) as pool:
        for i, img in enumerate(pool.imap(frame, times, chunksize=4)):
            enc.stdin.write(img.tobytes())
            if i % 120 == 0:
                print(f"{times[i]:.1f}s", flush=True)
    enc.stdin.close()
    enc.wait()
    music = OUT / "music8.wav"
    if name == "video7" and music.exists():
        final = OUT / "t3-wrapped-trailer-v8.1.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-i", str(music), "-map", "0:v", "-map", "1:a",
                        "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", str(final)], check=True)
        path.unlink()
        path = final
    print(path)


if __name__ == "__main__":
    main()
