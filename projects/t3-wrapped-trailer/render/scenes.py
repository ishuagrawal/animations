"""Each chapter as a set piece: a hero object that moves, a camera that starts close and opens out,
and the chapter's own pieces assembling around it. `u` is seconds since the chapter's cut.

A scene gives `cam(u) -> (zoom, focus_x, focus_y)` in stage pixels, and `draw(...)` paints its
objects through the content plane's `view` (m, fx, fy, e)."""

import json
import math
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

import comp
import dith
from comp import FPS, H, HOME, S0, SH, SW, W, clamp, draw_rot, glide, in_out_sine, load, prog, smooth
from dith import Px, ball, glow, ink, place, piece, seg_dist, spin, steps

ROOT = Path(__file__).resolve().parent.parent
F3 = ROOT / "frames3"
F2 = ROOT / "frames2"


@lru_cache(maxsize=None)
def pieces(name):
    return json.loads((F3 / name / "pieces.json").read_text())


def header(canvas, name, u, start, view, rot, sk, alpha=1.0):
    """The chapter's headline column, rising in from `start` (the site's own type and entrance)."""
    i = int(round((u - start) * FPS))
    if i < 0:
        return
    i = min(i, 149)
    m, fx, fy = view[0], view[1], view[2]
    draw_rot(canvas, load(F3 / name / "header" / f"{i:04d}.png"), 0.5, (0, 0), m, fx, fy, dx=sk[0], dy=sk[1], rot=rot, opacity=alpha)


def ease_out_back(p, s=1.70158):
    p = clamp(p) - 1
    return 1 + (s + 1) * p**3 + s * p**2


def spring(u, u0, dur=0.5, over=1.6):
    """0 -> 1 with an overshoot, starting at u0."""
    p = prog(u, u0, u0 + dur)
    return ease_out_back(p, 1.70158 * over / 1.6) if p > 0 else 0.0


# ------------------------------------------------------------------ framing (as in motion.py)

MARGIN = 40.0


def framed(box, z, margin=MARGIN):
    out = []
    for lo, hi, home, size in ((box[0], box[1], HOME[0], SW), (box[2], box[3], HOME[1], SH)):
        half = size / 2 / z
        edge_lo, edge_hi = half, size - half
        want_lo, want_hi = hi + margin - half, lo - margin + half
        centre = (lo + hi) / 2
        f = clamp(centre, want_lo, want_hi) if want_lo <= want_hi else want_hi
        out.append(clamp(f, edge_lo, edge_hi) if edge_lo <= edge_hi else home)
    return out


def macro_to_wide(u, start, end, z0, f0, box, z_end=1.0, push=1.05, leave=3.0):
    """A close-up on `f0` at zoom z0 opening out to frame `box`, then a slow push until we leave."""
    if u <= end:
        p = in_out_sine(prog(u, start, end))
        z = z0 * (z_end / z0) ** p
        fb = framed(box, z)
        # The focus follows the zoom so the subject glides rather than swings.
        w = (1 / z0 - 1 / z) / (1 / z0 - 1 / z_end) if abs(z0 - z_end) > 1e-6 else p
        fx = f0[0] + (fb[0] - f0[0]) * w
        fy = f0[1] + (fb[1] - f0[1]) * w
        return z, fx, fy
    z = z_end * (push / z_end) ** prog(u, end, leave)
    fx, fy = framed(box, z)
    return z, fx, fy


class Scene:
    cam = None

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        pass


# ------------------------------------------------------------------ night owl: the moon


def rgba(hexcode, alpha=1.0):
    c = ink(hexcode)
    return (float(c[0]), float(c[1]), float(c[2]), alpha)


CRATERS = [
    # direction (lon, lat) in radians, angular radius
    (0.3, 0.4, 0.22), (-0.9, -0.2, 0.3), (1.4, -0.5, 0.18), (2.3, 0.3, 0.26), (-2.2, 0.6, 0.2),
    (0.9, -0.9, 0.14), (-1.5, 0.9, 0.12), (2.9, -0.2, 0.15), (-0.2, -0.7, 0.11), (1.9, 0.9, 0.1),
    (-2.8, -0.6, 0.22), (0.0, 1.2, 0.1), (-0.6, 0.15, 0.08), (1.1, 0.15, 0.09), (-1.2, -1.0, 0.13),
]
_CR = np.array([[math.cos(la) * math.sin(lo), -math.sin(la), math.cos(la) * math.cos(lo), r] for lo, la, r in CRATERS], np.float32)


def draw_moon(px, cx, cy, r, turn, lit_hex="#f3efff", dark_hex="#241b5c", light=(0.78, -0.35)):
    inside, lit, nx, ny, nz = ball(px, cx, cy, r, light)
    if not inside.any():
        return
    ox, oy, oz = spin(nx, ny, nz, turn, tilt=0.22)
    # Maria: broad darker seas, from smooth noise over the sphere.
    seas = dith.fbm3(ox * 1.7 + 4, oy * 1.7 + 1, oz * 1.7 + 7, 3)
    v = lit * (0.92 - 0.3 * np.clip((seas - 0.45) / 0.2, 0, 1))
    # Craters: a darker floor and a rim catching the light.
    for cxv, cyv, czv, cr in _CR:
        cosd = np.clip(ox * cxv + oy * cyv + oz * czv, -1, 1)
        d = np.arccos(cosd)
        floor = np.clip(1 - d / (cr * 0.85), 0, 1)
        rim = np.exp(-(((d - cr) / (cr * 0.22)) ** 2))
        v = v - 0.2 * floor * lit + 0.16 * rim * lit
    v = np.clip(v, 0, 1)
    on = inside & (v > dith.TH)
    px.put(inside & ~on, ink(dark_hex))
    px.put(on, ink(lit_hex))


class Clock(Scene):
    def __init__(self):
        P = pieces("clock")
        self.bars = P["bars"]
        mx, my, mw, mh = P["moon"]
        self.c = (mx + mw / 2, my + mh / 2)
        self.r = mw / 2 * (58 / 60)
        self.box = (64, 1390, 90, 790)

    def cam(self, u):
        return macro_to_wide(u, 0.75, 3.2, 1.3, (self.c[0] + 10, self.c[1] - 6), self.box, push=1.03, leave=4.35)

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        m, fx, fy = view[0], view[1], view[2]
        k = S0 * m
        cx, cy = self.c
        # The dial's ring and hour labels arrive as we pull back.
        P = pieces("clock")
        a_dial = smooth(prog(u, 1.7, 2.4)) * alpha
        if a_dial > 0:
            img, org = piece(F3 / "clock" / "pieces" / P["layers"]["dial"])
            place(canvas, img, org, view, rot, sk, opacity=a_dial)
        # The bars grow out hour by hour behind a sweeping hand, starting at midnight.
        unit = self.bars["unit"]
        bx, by = self.bars["centre"]
        layer = np.zeros((H, W, 4), np.float32)
        t0, gap = 0.9, 0.075
        front = (u - t0) / gap  # hours swept so far
        cr, sr = math.cos(rot), math.sin(rot)

        def to_screen(x, y):
            dx, dy = (x - fx) * k, (y - fy) * k
            return (W / 2 + sk[0] + cr * dx - sr * dy, H / 2 + sk[1] + sr * dx + cr * dy)

        for b in self.bars["bars"]:
            h = b["hour"]
            g = spring(u, t0 + h * gap, 0.42, 1.5)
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
                # The peak hour flashes when the sweep comes round to it.
                op = min(1.0, op + 0.6 * math.exp(-max(0.0, u - (t0 + 23 * gap + 0.3)) * 3))
            thick = max(1, int(round(14 * unit * k)))
            cv2.line(layer, (int(p0[0] * 4), int(p0[1] * 4)), (int(p1[0] * 4), int(p1[1] * 4)),
                     (float(col[0]) * op, float(col[1]) * op, float(col[2]) * op, op), thick, cv2.LINE_AA, shift=2)
        # The hand: a thin bright spoke at the sweep's front, gone once it's round.
        if 0 < front < 25:
            hand_a = smooth(prog(front, 0, 1.5)) * (1 - smooth(prog(front, 22, 25)))
            ang = math.radians(front * 15 - 90)
            p0 = to_screen(bx + math.cos(ang) * 84 * unit, by + math.sin(ang) * 84 * unit)
            p1 = to_screen(bx + math.cos(ang) * 205 * unit, by + math.sin(ang) * 205 * unit)
            cv2.line(layer, (int(p0[0] * 4), int(p0[1] * 4)), (int(p1[0] * 4), int(p1[1] * 4)),
                     (hand_a, hand_a, hand_a, hand_a), max(1, int(round(2.2 * k))), cv2.LINE_AA, shift=2)
        layer = np.clip(layer, 0, 1)
        canvas *= 1 - layer[..., 3:4] * alpha
        canvas += layer * alpha
        # The moon itself, turning slowly, over everything.
        px = Px(view, rot, sk)
        draw_moon(px, cx, cy, self.r, turn=0.9 + u * 0.3)
        px.composite(canvas, alpha)
        pass  # headline: drawn as an overlay by world.py



# ------------------------------------------------------------------ shared effects


def pc(name, file):
    return piece(F3 / name / "pieces" / file)


def to_screen_fn(view, rot, sk):
    m, fx, fy = view[0], view[1], view[2]
    k = S0 * m
    cr, sr = math.cos(rot), math.sin(rot)

    def f(x, y):
        dx, dy = (x - fx) * k, (y - fy) * k
        return W / 2 + sk[0] + cr * dx - sr * dy, H / 2 + sk[1] + sr * dx + cr * dy

    return f, k


def smoke(px, puffs, u, inks):
    """Billowing dithered smoke: each puff (t0, x, y, vx, vy, rmax, life) swells, drifts and thins."""
    lo, mid, hi = (ink(c) for c in inks)
    order = sorted(puffs, key=lambda p: -p[2])
    for t0, x, y, vx, vy, rmax, life in order:
        a = u - t0
        if a <= 0 or a > life:
            continue
        r = rmax * (1 - math.exp(-a * 3.2))
        cx, cy = x + vx * a, y + vy * a - 18 * a * a
        dens = (1 - a / life) ** 1.3
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, (-0.5, -0.7))
        if not inside.any():
            continue
        # A lumpy edge, so puffs read as cloud, not balls.
        lump = dith.noise3(nx * 3 + t0 * 7, ny * 3, nz * 3 + a * 0.6)
        edge = np.sqrt(nx * nx + ny * ny)
        keep = inside & (edge < 0.72 + 0.28 * lump) & (dens * (1.1 - edge * 0.5) > dith.TH * 0.9)
        if keep.any():
            px.put(keep, steps(lit * (0.7 + 0.3 * lump), lo, mid, hi))


def flame(px, x, y, length, width, u, inks=("#ff8a3c", "#ffd25c", "#fff4b0"), dirx=0.0, diry=1.0):
    """A flickering dithered exhaust flame from (x, y) along (dirx, diry)."""
    outer, mid, core = (ink(c) for c in inks)
    rx, ry = px.X - x, px.Y - y
    along = rx * dirx + ry * diry
    across = np.abs(-rx * diry + ry * dirx)
    flick = 0.75 + 0.25 * dith.noise3(px.X / 9, px.Y / 9 - u * 30, u * 4)
    L = length * flick
    taper = width * (1 - np.clip(along / np.maximum(L, 1), 0, 1)) ** 0.8
    inside = (along > 0) & (along < L) & (across < taper)
    v = np.clip(1 - across / np.maximum(taper, 1e-3), 0, 1) * (1 - np.clip(along / np.maximum(L, 1), 0, 1)) ** 0.5
    px.put(inside & (v > dith.TH * 0.6), outer)
    px.put(inside & (v > 0.35 + dith.TH * 0.3), mid)
    px.put(inside & (v > 0.7 + dith.TH * 0.2), core)


def sparkle_burst(px, cx, cy, u, t0, n=14, reach=260, color="#d2ff4d", seed=3):
    """Four-point stars flung outward from a point, shrinking as they fly."""
    rng = np.random.default_rng(seed)
    a = u - t0
    if a <= 0 or a > 1.2:
        return
    for i in range(n):
        ang = rng.uniform(0, 2 * math.pi)
        dist = reach * rng.uniform(0.45, 1.0) * (1 - math.exp(-a * 4))
        size = 26 * rng.uniform(0.6, 1.2) * (1 - a / 1.2)
        if size < px.cell * 1.5:
            continue
        dith.sparkle(px, cx + math.cos(ang) * dist, cy + math.sin(ang) * dist * 0.8, size,
                     ink(color) if i % 3 else ink("#ffffff"))


def pop_place(canvas, name, p, view, rot, sk, u, t0, dur=0.45, over=1.6, alpha=1.0, anchor=None, from_scale=0.4, angle=0.0, shift=(0, 0)):
    """A captured piece springing into place at t0."""
    g = spring(u, t0, dur, over)
    if g <= 0:
        return
    img, org = pc(name, p["file"])
    x, y, w, h = p["box"]
    if anchor is None:
        anchor = (x + w / 2, y + h / 2)
    sc = from_scale + (1 - from_scale) * g
    place(canvas, img, org, view, rot, sk, anchor=anchor, scale=sc, angle=angle * (1 - min(1, g)), shift=shift,
          opacity=alpha * min(1.0, prog(u, t0, t0 + dur * 0.35)))


# ------------------------------------------------------------------ tokens: the rocket fills, then flies


class Tokens(Scene):
    def __init__(self):
        P = pieces("tokens")
        self.P = P
        ax, ay, aw, ah = P["pieces"]["art"][0]["box"]
        self.k = aw / 300  # stage px per canvas px
        self.ox, self.oy = ax, ay
        # The rocket's own columns in the art; the tower and the ground stay behind when it goes.
        self.rx0, self.rx1 = ax + 164 * self.k, ax + 200 * self.k
        self.ry0, self.ry1 = ay + 38 * self.k, ay + 268 * self.k
        self.box = (64, 1440, 100, 760)
        img, org = pc("tokens", P["pieces"]["art"][0]["file"])
        h, w = img.shape[:2]
        xs = (np.arange(w) / 2.0 + org[0])[None, :]
        ys = (np.arange(h) / 2.0 + org[1])[:, None]
        rocket = (xs >= self.rx0) & (xs <= self.rx1) & (ys >= self.ry0) & (ys <= self.ry1)
        self.rocket = img * rocket[..., None]
        self.rest = img * (~rocket)[..., None]
        self.org = org

    def front(self, u):
        """The fill line, from the base up to the nose."""
        return self.ry1 + (self.ry0 - 30 - self.ry1) * smooth(prog(u, 0.5, 2.4))

    def lift(self, u):
        return -max(0.0, u - 3.35) ** 2.1 * 1100

    def cam(self, u):
        base = ((self.rx0 + self.rx1) / 2, self.ry1 - 90)
        nose = ((self.rx0 + self.rx1) / 2, self.ry0 + 120)
        p = smooth(prog(u, 0.5, 2.4))
        track = (base[0], base[1] + (nose[1] - base[1]) * p)
        zp = smooth(prog(u, 2.0, 3.1))
        z = 1.25 * (1.0 / 1.25) ** zp
        if u > 3.1:
            z = 1.0 * 1.03 ** prog(u, 3.1, 3.9)
        fb = framed(self.box, z)
        w = smooth(prog(u, 2.0, 3.1))
        fx, fy = track[0] + (fb[0] - track[0]) * w, track[1] + (fb[1] - track[1]) * w
        # On liftoff the camera tips up after the rocket.
        fy += self.lift(u) * 0.12
        return z, fx, fy

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        P = self.P["pieces"]
        place(canvas, self.rest, self.org, view, rot, sk, opacity=alpha)
        # The rocket, filled up to the front line, then lifting off on its flame.
        front = self.front(u)
        lift = self.lift(u)
        px = Px(view, rot, sk)
        if lift < -2 or u > 3.2:
            puffs = [(3.25 + 0.06 * i, (self.rx0 + self.rx1) / 2 + (i - 5) * 18, self.ry1 + 6, (i - 5) * 26, -8 - 4 * (i % 3), 70 + 12 * (i % 4), 1.6) for i in range(11)]
            smoke(px, puffs, u, ("#0f3b37", "#2f7f73", "#cfeee6"))
            flame(px, (self.rx0 + self.rx1) / 2, self.ry1 + lift + 4, 90 + 60 * smooth(prog(u, 3.3, 3.8)), 26, u)
        px.composite(canvas, alpha)
        tmp = np.zeros_like(canvas)
        place(tmp, self.rocket, self.org, view, rot, sk, shift=(0, lift))
        f, k = to_screen_fn(view, rot, sk)
        ys = f(0, front + lift)[1]
        tmp[: max(0, int(ys))] = 0
        canvas *= 1 - tmp[..., 3:4] * alpha
        canvas += tmp * alpha
        # Readouts click on as the fill passes them, top stages last.
        for p in P["axis"] + P["label"] + P["leader"]:
            y = p["box"][1] + p["box"][3] / 2
            t0 = 0.5 + 1.9 * clamp((self.ry1 - y) / (self.ry1 - self.ry0 + 30))
            pop_place(canvas, "tokens", p, view, rot, sk, u, t0, 0.5, 1.5, alpha, anchor=(p["box"][0], y), from_scale=0.5)
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ threads: projects dealt like cards


class Threads(Scene):
    def __init__(self):
        self.P = pieces("threads")["pieces"]["tile"]
        self.box = (64, 1440, 170, 670)
        xs = [p["box"][0] + p["box"][2] / 2 for p in self.P]
        ys = [p["box"][1] + p["box"][3] / 2 for p in self.P]
        self.cx, self.cy = sum(xs) / len(xs), sum(ys) / len(ys)

    def cam(self, u):
        t = self.P[0]["box"]
        return macro_to_wide(u, 0.75, 3.0, 1.15, (t[0] + t[2] / 2, t[1] + t[3] / 2), self.box, push=1.03, leave=4.35)

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        for i, p in enumerate(self.P):
            t0 = 0.3 + 0.27 * i
            g = prog(u, t0, t0 + 0.65)
            if g <= 0:
                continue
            x, y, w, h = p["box"]
            c = (x + w / 2, y + h / 2)
            # From just in front of the lens, spinning a little, onto its spot on the table.
            e = ease_out_back(g, 1.2)
            dx, dy = c[0] - self.cx, c[1] - self.cy
            n = math.hypot(dx, dy) or 1
            out = (1 - min(1.0, e)) if e < 1 else 0.0
            shift = (dx / n * 260 * out + (180 if i % 2 else -180) * out, dy / n * 200 * out - 120 * out)
            sc = 1 + 1.3 * (1 - e)
            ang = (0.42 if i % 2 else -0.36) * (1 - e)
            img, org = pc("threads", p["file"])
            place(canvas, img, org, view, rot, sk, anchor=c, scale=sc, angle=ang, shift=shift,
                  opacity=alpha * min(1.0, g * 3.5))
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ places: a turning globe


AURORA = {"bg": "#06170f", "bg2": "#38c46a", "accent": "#d2ff4d", "fg": "#eefff2"}
CITIES = [
    # name, longitude, latitude (radians), threads
    ("MacBook Pro", -0.35, 0.42, 3707),
    ("devbox", 0.95, -0.18, 3133),
    ("Mac mini", -1.25, -0.35, 1046),
    ("basement-pi", 0.55, 0.85, 391),
]


def sph(lon, lat):
    return np.array([math.cos(lat) * math.sin(lon), -math.sin(lat), math.cos(lat) * math.cos(lon)])


class Places(Scene):
    def __init__(self):
        self.P = pieces("places")["pieces"]["label"]
        self.c = (1085.0, 470.0)
        self.r = 300.0
        self.box = (64, 1460, 90, 810)
        rng = np.random.default_rng(4)
        self.lights = []
        for name, lon, lat, n in CITIES:
            k = int(8 + 4 * math.sqrt(n) / 6)
            for _ in range(k):
                self.lights.append((name, lon + rng.normal(0, 0.09), lat + rng.normal(0, 0.07), rng.uniform(0, 1)))

    def turn(self, u):
        return -0.45 + 0.18 * u

    def project(self, v, u, lift=1.0):
        """World point on/above the sphere -> stage x, y and its depth (>0 faces us)."""
        ox, oy, oz = v
        tilt = 0.32
        c, s = math.cos(self.turn(u)), math.sin(self.turn(u))
        x1, z1 = ox * c + oz * s, -ox * s + oz * c
        ct, st = math.cos(tilt), math.sin(tilt)
        y2, z2 = oy * ct + z1 * st, -oy * st + z1 * ct
        return self.c[0] + x1 * self.r * lift, self.c[1] + y2 * self.r * lift, z2

    def cam(self, u):
        mx, my, _ = self.project(sph(CITIES[0][1], CITIES[0][2]), 0.6)
        return macro_to_wide(u, 0.75, 3.0, 1.15, (mx, my), self.box, push=1.03, leave=4.35)

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        px = Px(view, rot, sk)
        cx, cy, r = self.c[0], self.c[1], self.r
        d = np.hypot(px.X - cx, px.Y - cy)
        # Atmosphere: a dithered halo in the chapter's greens.
        px.put(glow(px, d, r, r + 30, 2.4), ink("#12482a"))
        px.put(glow(px, d, r, r + 5, 2.0), ink("#38c46a"))
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, (-0.75, -0.45))
        if inside.any():
            # Undo the globe's tilt and turn to find the surface point under each pixel.
            tilt = 0.32
            ct, st = math.cos(tilt), math.sin(tilt)
            y1 = ny * ct - nz * st
            z1 = ny * st + nz * ct
            c, s = math.cos(-self.turn(u)), math.sin(-self.turn(u))
            ox, oy, oz = nx * c + z1 * s, y1, -nx * s + z1 * c
            land = dith.fbm3(ox * 2.1 + 3, oy * 2.1, oz * 2.1 + 1, 4)
            coast = np.clip((land - 0.47) / 0.12, 0, 1)
            # A night world: land is a dither of greens that thins into the dark, oceans nearly black.
            v = lit * (0.25 + 0.75 * coast) + coast * 0.12
            px.put(inside, ink("#020b07"))
            px.put(inside & (v > dith.TH * 0.9), ink("#0b3320"))
            px.put(inside & (v * coast > 0.2 + dith.TH * 0.55), ink("#1f6b3a"))
            grain = dith.noise3(ox * 9, oy * 9, oz * 9)
            px.put(inside & (v * coast * (0.7 + 0.5 * grain) > 0.55 + dith.TH * 0.4), ink("#5ed38a"))
            # The atmosphere catches the light along the limb.
            limb = np.sqrt(nx * nx + ny * ny)
            px.put(inside & (limb > 0.985) & (lit > 0.15 + dith.TH * 0.5), ink("#d2ff4d"))
            px.put(inside & (limb > 0.955) & (limb <= 0.985) & (lit > 0.4 + dith.TH * 0.4), ink("#38c46a"))
            solid = inside
        # City lights switch on as their side turns toward us, on the night side mostly.
        for name, lon, lat, ph in self.lights:
            x, y, z = self.project(sph(lon, lat), u)
            if z < 0.08:
                continue
            on = smooth(prog(u, 0.5 + ph * 1.3, 0.7 + ph * 1.3))
            if on <= 0:
                continue
            m = (np.abs(px.X - x) < px.cell * 1.1) & (np.abs(px.Y - y) < px.cell * 1.1)
            px.put(m, ink("#ffd25c") if ph > 0.4 else ink("#ffb45c"))
        # Threads hopping between machines: arcs lifting off the surface.
        hops = [(0, 1, 1.4), (0, 2, 1.95), (1, 3, 2.5)]
        layer_pts = []
        for a_i, b_i, t0 in hops:
            pa, pb = sph(*CITIES[a_i][1:3]), sph(*CITIES[b_i][1:3])
            g = smooth(prog(u, t0, t0 + 0.95))
            if g <= 0:
                continue
            pts = []
            for k in np.linspace(0, g, 28):
                v3 = pa * (1 - k) + pb * k
                v3 = v3 / np.linalg.norm(v3)
                lift = 1 + 0.22 * math.sin(math.pi * k)
                x, y, z = self.project(v3, u, lift)
                pts.append((x, y, z))
            layer_pts.append(pts)
        for pts in layer_pts:
            for j, (x, y, z) in enumerate(pts):
                if z < -0.05 or j % 2:
                    continue
                m = (np.abs(px.X - x) < px.cell * 0.9) & (np.abs(px.Y - y) < px.cell * 0.9)
                px.put(m, ink("#d2ff4d"))
            hx, hy, hz = pts[-1]
            if hz > -0.05:
                dith.sparkle(px, hx, hy, 16, ink("#ffffff"))
        px.composite(canvas, alpha)
        # The machines' names, next to their lights.
        names = {p["text"].split(next((ch for ch in p["text"] if ch.isdigit()), "~"))[0]: p for p in self.P}
        for j, (name, lon, lat, n) in enumerate(CITIES):
            p = names.get(name)
            if p is None:
                continue
            x, y, z = self.project(sph(lon, lat), u)
            if z < 0.15:
                continue
            bx, by, bw, bh = p["box"]
            g = spring(u, 1.3 + 0.28 * j, 0.5, 1.5)
            if g <= 0:
                continue
            img, org = pc("places", p["file"])
            target = (x + 18, y - bh - 6)
            place(canvas, img, org, view, rot, sk, anchor=(bx, by + bh), scale=0.5 + 0.5 * g,
                  shift=(target[0] - bx, target[1] + bh - (by + bh)), opacity=alpha * min(1.0, g) * smooth(prog(z, 0.15, 0.35)))
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ calendar: the year switches on


def rgbstr(s):
    s = s.strip()
    if s.startswith("#"):
        return ink(s)
    vals = [float(v) for v in s[s.index("(") + 1 : s.index(")")].replace("/", ",").split(",")[:3]]
    return np.array([vals[2], vals[1], vals[0]], np.float32) / 255


class Calendar(Scene):
    def __init__(self):
        P = pieces("calendar")
        self.cells = P["cells"]
        self.frame = P["layers"]["frame"]
        xs = [c["x"] for c in self.cells]
        self.x0, self.x1 = min(xs), max(xs)
        ys = [c["y"] for c in self.cells]
        self.y0, self.y1 = min(ys), max(ys)
        self.box = (60, 1430, 160, 760)
        for c in self.cells:
            c["col"] = rgbstr(c["fill"])
            c["gold"] = c["col"][2] > 0.9 and c["col"][1] > 0.7 and c["col"][0] < 0.5

    def at(self, c):
        return 0.2 + (c["x"] - self.x0) / (self.x1 - self.x0) * 2.3

    def cam(self, u):
        gy = (self.y0 + self.y1) / 2
        sweep = self.x0 + 420 + (self.x1 - self.x0 - 640) * smooth(prog(u, 0.3, 2.5))
        zp = smooth(prog(u, 2.2, 3.2))
        z = 1.25 * (1.0 / 1.25) ** zp if u <= 3.2 else 1.0 * 1.03 ** prog(u, 3.2, 3.9)
        fb = framed(self.box, z)
        w = smooth(prog(u, 2.2, 3.2))
        return z, sweep + (fb[0] - sweep) * w, gy + (fb[1] - gy) * w

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        a_frame = smooth(prog(u, 2.3, 2.9))
        if a_frame > 0:
            img, org = pc("calendar", self.frame)
            place(canvas, img, org, view, rot, sk, opacity=alpha * a_frame)
        f, k = to_screen_fn(view, rot, sk)
        layer = np.zeros((H, W, 4), np.float32)
        wave_x = self.x0 + (self.x1 - self.x0) * prog(u, 2.75, 3.45)
        for c in self.cells:
            t0 = self.at(c)
            g = spring(u, t0, 0.32, 1.8)
            if g <= 0:
                continue
            flash = math.exp(-max(0.0, u - t0) * 7)
            col = c["col"] * (1 - flash) + np.array([1, 1, 1], np.float32) * flash * 0.9
            op = min(1.0, c["opacity"] + flash * 0.5)
            # A second wave lights the busy days up as it passes.
            if c["opacity"] > 0.7:
                boost = math.exp(-(((c["x"] - wave_x) / 60) ** 2)) if 2.75 < u < 3.6 else 0
                col = col + (1 - col) * 0.55 * boost
            if c["gold"]:
                col = col * (0.85 + 0.15 * math.sin(u * 9))
            cx, cy = c["x"] + c["w"] / 2, c["y"] + c["h"] / 2
            half = c["w"] / 2 * g
            (sx, sy) = f(cx, cy)
            hs = half * k
            cv2.rectangle(layer, (int((sx - hs) * 4), int((sy - hs) * 4)), (int((sx + hs) * 4), int((sy + hs) * 4)),
                          (float(col[0]) * op, float(col[1]) * op, float(col[2]) * op, op), -1, cv2.LINE_AA, shift=2)
        canvas *= 1 - layer[..., 3:4] * alpha
        canvas += layer * alpha
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ models: bodies swing into orbit


class Models(Scene):
    def __init__(self):
        P = pieces("models")["pieces"]
        self.orbit = P["orbit"][0]
        self.bodies = P["body"]
        ox, oy, ow, oh = self.orbit["box"]
        self.c = (ox + ow / 2, oy + oh / 2)
        self.radii = (0.34 * ow, 0.47 * ow)
        self.box = (64, 1330, 150, 760)

    def cam(self, u):
        return macro_to_wide(u, 0.75, 3.0, 1.2, self.c, self.box, push=1.03, leave=4.35)

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        f, k = to_screen_fn(view, rot, sk)
        cx, cy = self.c
        # The corona: slow-turning rays behind the top model, drawn in its own coral.
        px = Px(view, rot, sk)
        d = np.hypot(px.X - cx, px.Y - cy)
        ang = np.arctan2(px.Y - cy, px.X - cx) + u * 0.25
        rays = 0.5 + 0.5 * np.cos(ang * 14) * (0.6 + 0.4 * np.cos(ang * 5 + u))
        r0 = 66
        reach = r0 + 70 * rays * smooth(prog(u, 0.0, 0.6))
        v = np.clip(1 - (d - r0) / np.maximum(reach - r0, 1), 0, 1) ** 1.4
        m = (d > r0 - 4) & (v > dith.TH)
        px.put(m & (v < 0.5), ink("#8a3a2a"))
        px.put(m & (v >= 0.5), ink("#e0785c"))
        px.composite(canvas, alpha * smooth(prog(u, 0.0, 0.4)))
        # Orbits draw themselves round.
        layer = np.zeros((H, W, 4), np.float32)
        for j, (rad, op) in enumerate(((self.radii[0], 0.55), (self.radii[1], 0.4))):
            g = smooth(prog(u, 0.6 + 0.25 * j, 1.9 + 0.25 * j))
            if g <= 0:
                continue
            n = int(2 * math.pi * rad / 15.2)
            for q in range(int(n * g)):
                a0 = -math.pi / 2 + 2 * math.pi * q / n
                a1 = a0 + 2 * math.pi / n * 0.43
                p0 = f(cx + rad * math.cos(a0), cy + rad * math.sin(a0))
                p1 = f(cx + rad * math.cos(a1), cy + rad * math.sin(a1))
                cv2.line(layer, (int(p0[0] * 4), int(p0[1] * 4)), (int(p1[0] * 4), int(p1[1] * 4)),
                         (0.95 * op, 0.98 * op, 1.0 * op, op), max(1, int(round(2.6 * k))), cv2.LINE_AA, shift=2)
        canvas *= 1 - layer[..., 3:4] * alpha
        canvas += layer * alpha
        # The top model lands first, the others swing in along their orbits.
        for i, p in enumerate(self.bodies):
            x, y, w, h = p["box"]
            if i == 0:
                pop_place(canvas, "models", p, view, rot, sk, u, 0.3, 0.7, 1.4, alpha, from_scale=0.3)
                continue
            pc_x, pc_y = x + w / 2, y + w / 2
            rad = math.hypot(pc_x - cx, pc_y - cy)
            final = math.atan2(pc_y - cy, pc_x - cx)
            t0 = 0.95 + 0.26 * i
            g = prog(u, t0, t0 + 1.15)
            if g <= 0:
                continue
            e = 1 - (1 - g) ** 3
            a = final - 0.95 * (1 - e)
            shift = (cx + rad * math.cos(a) - pc_x, cy + rad * math.sin(a) - pc_y)
            img, org = pc("models", p["file"])
            place(canvas, img, org, view, rot, sk, anchor=(pc_x, pc_y), scale=0.55 + 0.45 * e, shift=shift,
                  opacity=alpha * min(1.0, g * 4))
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ money: the receipt prints


class Money(Scene):
    def __init__(self):
        P = pieces("money")
        self.r = P["pieces"]["receipt"][0]
        self.lines = P["lines"]
        self.box = (64, 1270, 130, 710)

    def front(self, u):
        """How far down the receipt has printed (stage px from its top): the printer's jerky feed."""
        p = prog(u, 0.4, 2.9)
        n = 24
        q = math.floor(p * n) / n + smooth(prog((p * n) % 1, 0.0, 0.5)) / n
        return 70 + min(1.0, q) * (self.r["box"][3] - 70)

    def cam(self, u):
        x, y, w, h = self.r["box"]
        track = (x + w / 2, y + self.front(u) - 90)
        zp = smooth(prog(u, 2.5, 3.4))
        z = 1.25 * (1.0 / 1.25) ** zp if u <= 3.4 else 1.0 * 1.03 ** prog(u, 3.4, 4.35)
        fb = framed(self.box, z)
        w_ = smooth(prog(u, 2.5, 3.4))
        tx, ty = track[0] - 60, clamp(track[1], y + 150, y + h - 150)
        return z, tx + (fb[0] - tx) * w_, ty + (fb[1] - ty) * w_

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        x, y, w, h = self.r["box"]
        front = self.front(u)
        img, org = pc("money", self.r["file"])
        ih = img.shape[0]
        # The paper so far, ending in the receipt's own torn edge.
        cut = int(round((y + front - org[1]) * 2))
        edge = 34
        if cut < ih - 4:
            body = img[: max(0, cut - edge)]
            tear = img[ih - edge :]
            paper = np.concatenate([body, tear], 0) if len(body) else tear
        else:
            paper = img
        place(canvas, paper, org, view, rot, sk, opacity=alpha)
        # Each new line flashes as it prints, the total brightest.
        px = Px(view, rot, sk)
        for l in self.lines:
            ly = l["y"] - y + 8
            if ly > front - 2:
                continue
            tline = self.t_line(ly)
            a = math.exp(-max(0.0, u - tline) * 6) * (1.4 if l["text"].lower().startswith("total") else 0.7)
            if a > 0.06:
                m = (px.X > x + 18) & (px.X < x + w - 18) & (np.abs(px.Y - (l["y"] + 8)) < 9) & (a * 0.6 > dith.TH)
                px.put(m, ink("#ffb38a"))
        px.composite(canvas, alpha * 0.5)
        pass  # headline: drawn as an overlay by world.py

    def t_line(self, ly):
        for uu in np.linspace(0, 3.2, 320):
            if self.front(uu) >= ly:
                return uu
        return 2.2


# ------------------------------------------------------------------ shipped: one meteor, then the shower


class Shipped(Scene):
    def __init__(self):
        P = pieces("shipped")
        self.P = P
        self.labels = P["pieces"]["label"]
        self.art = self.labels[0]
        self.months = self.labels[1:13]
        self.fire = self.labels[13:]
        cx, cy, cw, ch = P["canvas"]["box"]
        self.cbox = (cx, cy, cw, ch)
        self.dir = np.array([0.58, 0.815])
        self.box = (64, 1400, 90, 810)
        rng = np.random.default_rng(9)
        self.falls = [(rng.uniform(1.3, 3.9), rng.uniform(560, 1350), rng.uniform(-80, 260), rng.uniform(70, 170), rng.uniform(0.25, 0.42)) for _ in range(46)]

    def hero(self, u):
        """The big meteor's head, in stage px."""
        start = np.array([560.0, -40.0])
        return start + self.dir * 400 * (u + 0.7)

    def cam(self, u):
        h = self.hero(min(u, 1.5))
        zp = smooth(prog(u, 1.3, 3.0))
        z = 1.3 * (1.0 / 1.3) ** zp if u <= 3.0 else 1.0 * 1.03 ** prog(u, 3.0, 4.35)
        fb = framed(self.box, z)
        w = smooth(prog(u, 1.3, 3.0))
        tx, ty = h[0] - 60, h[1] - 40
        return z, tx + (fb[0] - tx) * w, ty + (fb[1] - ty) * w

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        # The shower and the planet, sweeping in behind the hero.
        a_art = smooth(prog(u, 1.1, 2.0))
        if a_art > 0:
            img, org = pc("shipped", self.art["file"])
            place(canvas, img, org, view, rot, sk, opacity=alpha * a_art)
        px = Px(view, rot, sk)
        # Meteors keep falling: bright heads with short tails, in the shower's own direction.
        for t0, x0, y0, length, spd in self.falls:
            a = u - t0
            if a < 0 or a > 1.1:
                continue
            hx, hy = x0 + self.dir[0] * 900 * a * spd * 2, y0 + self.dir[1] * 900 * a * spd * 2
            if hy > 840:
                continue
            tail = [(hx - self.dir[0] * length, hy - self.dir[1] * length), (hx, hy)]
            d, along = seg_dist(px, tail)
            fade = min(1.0, a * 5) * (1 - smooth(prog(a, 0.8, 1.1)))
            m = (d < px.cell * 0.9) & (along ** 2 * fade > dith.TH)
            px.put(m, ink("#7cf3ff"))
            px.put((np.abs(px.X - hx) < px.cell) & (np.abs(px.Y - hy) < px.cell), ink("#ffffff"))
        # The hero: a tumbling, lit rock in a cyan coma, trailing fire.
        if u < 2.4:
            hx, hy = self.hero(u)
            back = -self.dir
            tail_len = 420
            d, along = seg_dist(px, [(hx, hy), (hx + back[0] * tail_len, hy + back[1] * tail_len)])
            wid = 30 * (1 - along) + 4
            flick = dith.noise3(px.X / 14 + u * 9, px.Y / 14, u * 3)
            v = np.clip(1 - d / wid, 0, 1) * (1 - along) ** 1.3 * (0.65 + 0.5 * flick)
            px.put((v > dith.TH * 0.9) & (v < 0.45), ink("#2a5cff"))
            px.put(v >= 0.45, ink("#7cf3ff"))
            px.put(v >= 0.75, ink("#e8fbff"))
            dd = np.hypot(px.X - hx, px.Y - hy)
            px.put(glow(px, dd, 26, 62, 1.5), ink("#7cf3ff"))
            inside, lit, nx, ny, nz = ball(px, hx, hy, 26, (0.55, 0.6))
            if inside.any():
                ox, oy, oz = spin(nx, ny, nz, u * 3.0, 0.5)
                rough = dith.fbm3(ox * 3 + 2, oy * 3, oz * 3, 3)
                vv = lit * (0.75 + 0.45 * rough)
                col = steps(vv, ink("#0b1f5c"), ink("#3a6bd6"), ink("#cfe9ff"))
                px.put(inside, col)
                px.keyline(inside, ink("#06184f"))
        px.composite(canvas, alpha)
        for j, p in enumerate(self.fire):
            pop_place(canvas, "shipped", p, view, rot, sk, u, 2.0 + 0.28 * j, 0.5, 1.5, alpha, anchor=(p["box"][0], p["box"][1] + p["box"][3] / 2), from_scale=0.5)
        for j, p in enumerate(self.months):
            a = smooth(prog(u, 2.1 + 0.07 * j, 2.4 + 0.07 * j))
            if a > 0:
                img, org = pc("shipped", p["file"])
                place(canvas, img, org, view, rot, sk, opacity=alpha * a)
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ the badge (persona): built piece by piece


def _imul(a, b):
    return (a.astype(np.uint64) * np.uint64(b) & np.uint64(0xFFFFFFFF)).astype(np.uint32)


def fast_hash2(x, y):
    xi = np.asarray(x, np.int64).astype(np.uint32)
    yi = np.asarray(y, np.int64).astype(np.uint32)
    h = _imul(xi, 0x8DA6B343) ^ _imul(yi, 0xD8163841)
    h = _imul(h ^ (h >> np.uint32(13)), 0x5BD1E995)
    h = h ^ (h >> np.uint32(15))
    return h.astype(np.float64) * 2.3283064365386963e-10


def noise2(x, y):
    cx, cy = np.floor(x), np.floor(y)
    tx, ty = x - cx, y - cy
    ux, uy = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    a, b = fast_hash2(cx, cy), fast_hash2(cx + 1, cy)
    c, d = fast_hash2(cx, cy + 1), fast_hash2(cx + 1, cy + 1)
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy


def hexmix(a, b, t):
    return dith.mix(ink(a), ink(b), t)


def badge_background(tones, res=160):
    """The persona badge's window onto space without its emblem (a port of WrappedArt's `badge`)."""
    night, nebula, accent, fg = tones["--w-bg"], tones["--w-bg-2"], tones["--w-accent"], tones["--w-fg"]
    INK = {
        "K": hexmix(night, "#000000", 0.45), "N": hexmix(night, nebula, 0.2), "D": hexmix(night, nebula, 0.45),
        "M": ink(nebula), "F2": hexmix(fg, nebula, 0.45),
    }
    ys, xs = np.mgrid[0:res, 0:res].astype(np.float64)
    th = np.tile(dith._bayer8(), (res // 8, res // 8))
    x, y = xs + 0.5, ys + 0.5
    out = np.zeros((res, res, 4), np.float32)
    DISC = (80, 84, 54)
    WORLD = (70, 254, 160)
    edge = np.hypot(x - DISC[0], y - DISC[1]) - DISC[2]

    def put(mask, key):
        out[mask, :3] = INK[key]
        out[mask, 3] = 1

    # Outside: a soft dithered fringe.
    g = np.clip(1 - edge / 4, 0, 1) ** 1.0
    put((edge >= 0) & (g > th * 1.8), "D")
    rim = (edge < 0) & (edge > -2.6)
    facing = (-(x - DISC[0]) * 0.6 - (y - DISC[1]) * 0.8) / DISC[2]
    put(rim & (facing > 0.35), "F2")
    put(rim & (facing <= 0.35) & (facing > -0.3), "M")
    put(rim & (facing <= -0.3), "D")
    inner = edge <= -2.6
    depth = WORLD[2] - np.hypot(x - WORLD[0], y - WORLD[1])
    world = inner & (depth >= 0)
    put(world & (depth < 1.5), "F2")
    m2 = world & (depth >= 1.5) & (depth < 3.5)
    put(m2 & (th < 0.5), "F2")
    put(m2 & (th >= 0.5), "M")
    deep = world & (depth >= 3.5)
    band = np.sqrt(np.maximum(depth, 0)) * 2.2
    clouds = noise2(x / 46 + band * 0.15, band) * 0.75 + noise2(x / 9, band * 2.5) * 0.25
    s = np.clip((clouds - 0.5) / 0.28, 0, 1)
    s = s * s * (3 - 2 * s)
    value = 0.05 + 0.48 * s + 0.4 * np.exp(-depth / 10)
    tt = value + (th - 0.5) * 0.08
    put(deep & (tt > 0.66), "M")
    put(deep & (tt <= 0.66) & (tt > 0.33), "D")
    put(deep & (tt <= 0.33), "K")
    sky = inner & (depth < 0)
    near = sky & (depth > -7) & ((1 + depth / 7) ** 2 * 0.8 > th)
    put(near, "M")
    rest = sky & ~near
    fx, fy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    hv = ((fx * 73856093) ^ (fy * 19349663)) & 0xFFFFFFFF
    star = (_imul(hv.astype(np.uint32), 0x9E3779B1).astype(np.int64) % 173) == 0
    put(rest & star, "F2")
    w2 = np.clip((noise2(x / 26 + 3, y / 15) - 0.6) / 0.25, 0, 1)
    wisp = w2 * w2 * (3 - 2 * w2)
    put(rest & ~star & (wisp * 0.4 > th), "D")
    put(rest & ~star & ~(wisp * 0.4 > th), "N")
    return out


class Persona(Scene):
    """The question, then the answer's badge assembling: window, hub, wires, agents, pulses."""

    def __init__(self):
        P = pieces("archetype")
        self.P = P
        self.box = (64, 1270, 200, 680)
        c1 = next(c for c in P["canvases"] if c["w"] == 160)
        c0 = next(c for c in P["canvases"] if c["w"] == 320)
        self.c1, self.c0 = c1, c0
        full = cv2.imread(str(F3 / "archetype" / "pieces" / c1["file"]), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
        full[..., :3] *= full[..., 3:4]
        bg = badge_background(P["tones"])
        bg[..., :3] *= bg[..., 3:4]
        self.full, self.bg = full, bg
        diff = np.abs(full - bg).sum(-1) > 0.02
        # Emblem geometry, placed as the site places it (x1.12 about the badge's centre).
        T = lambda p: (80 + (p[0] - 80) * 1.12, 84 + (p[1] - 84) * 1.12)
        hub = (40, 88, 13)
        agents = [(112, 36, 8), (128, 68, 8), (124, 102, 8), (100, 130, 7)]
        self.hub = (*T(hub[:2]), hub[2] * 1.12)
        self.agents = [(*T(a[:2]), a[2] * 1.12) for a in agents]
        self.wires = [np.array([T(p) for p in dith.bezier(hub[:2], (84, hub[1] + (a[1] - hub[1]) * 0.15), a[:2], 21)]) for a in agents]
        ys, xs = np.mgrid[0:160, 0:160].astype(np.float32) + 0.5

        class G:
            X, Y, cell = xs, ys, 1.0

        owner = np.full((160, 160), -1, np.int32)  # 0 hub, 1..4 wires, 5..8 agents
        along = np.zeros((160, 160), np.float32)
        best = np.full((160, 160), 1e9, np.float32)
        dh = np.hypot(xs - self.hub[0], ys - self.hub[1]) - self.hub[2]
        best, owner = np.where(dh < best, dh, best), np.where(dh < best, 0, owner)
        for i, w in enumerate(self.wires):
            d, al = seg_dist(G, w)
            d = d - 2.7
            closer = d < best
            best, owner, along = np.where(closer, d, best), np.where(closer, 1 + i, owner), np.where(closer, al, along)
        for i, (ax, ay, ar) in enumerate(self.agents):
            d = np.hypot(xs - ax, ys - ay) - ar
            closer = d < best
            best, owner = np.where(closer, d, best), np.where(closer, 5 + i, owner)
        self.owner = np.where(diff, owner, -1)
        self.along = along
        self.glow_img, self.glow_org = None, None

    def cam(self, u):
        if u < 2.4:
            z = 1.0 * 1.12 ** smooth(prog(u, 0.3, 2.4))
            return z, *framed((300, 1200, 260, 590), z)
        z = 1.08 * (1.12 ** smooth(prog(u, 2.4, 2.9))) * 1.0
        z = 1.0 + 0.06 * (1 - math.exp(-(u - 2.4) * 4)) + 0.03 * prog(u, 2.9, 6.3)
        return z, *framed(self.box, z)

    @lru_cache(maxsize=1)
    def words(self):
        """The question's two lines cut into words at the gaps between them."""
        out = []
        for name in ("q1", "q2"):
            img, org = piece(F2 / "question" / "plates" / f"{name}.png")
            ink_cols = img[..., 3].max(0) > 0.02
            runs, start, gap = [], None, 0
            for x, on in enumerate(ink_cols):
                if on:
                    if start is None:
                        start = x
                    gap = 0
                    end = x
                elif start is not None:
                    gap += 1
                    if gap >= 22:
                        runs.append((start, end + 1))
                        start = None
            if start is not None:
                runs.append((start, end + 1))
            for a, b in runs:
                crop = img[:, max(0, a - 4) : b + 4]
                o = (org[0] + max(0, a - 4) / 2, org[1])
                anchor = (o[0] + crop.shape[1] / 4, o[1] + crop.shape[0] / 2)
                out.append((crop, o, anchor))
        return out

    def badge(self, w):
        """The badge with each part shown by its own progress `w(owner, along)`."""
        img = self.bg.copy()
        show = np.zeros((160, 160), bool)
        o = self.owner
        hub_on, wires, agents = w
        show |= (o == 0) & hub_on
        for i in range(4):
            show |= (o == 1 + i) & (self.along <= wires[i])
            show |= (o == 5 + i) & agents[i]
        img[show] = self.full[show]
        return img

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        import motion  # the question's lines live with the cards there

        if u < 2.4:
            # The question, word by word: each drops in, tips and settles; then they all rush past.
            out = prog(u, 2.0, 2.36)
            for j, (img, org, anchor) in enumerate(self.words()):
                g = prog(u, 0.15 + 0.2 * j, 0.75 + 0.2 * j)
                if g <= 0:
                    continue
                e = ease_out_back(g, 1.5)
                tip = (0.22 if j % 2 else -0.18) * (1 - min(1.0, e))
                rush = 1 + 0.9 * out**1.5
                place(canvas, img, org, view, rot, sk, anchor=(view[1], view[2]) if out > 0 else anchor,
                      scale=(1 + 0.5 * (1 - e)) * rush, angle=tip, shift=(0, -70 * (1 - e)),
                      opacity=alpha * min(1.0, g * 3) * (1 - smooth(out)))
            return
        v = u - 2.4
        # The glow blooms, the window opens, the hub lights, the wires run out to each agent.
        c0, c1 = self.c0, self.c1
        g0 = spring(v, 0.0, 0.7, 1.2)
        if g0 > 0:
            img = cv2.imread(str(F3 / "archetype" / "pieces" / c0["file"]), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
            img[..., :3] *= img[..., 3:4]
            x, y, w, h = c0["box"]
            place(canvas, img, (x, y), view, rot, sk, src_scale=w / c0["w"], anchor=(x + w / 2, y + h / 2), scale=0.6 + 0.4 * g0, opacity=alpha * min(1.0, v * 3))
        gb = spring(v, 0.05, 0.55, 1.6)
        if 48.0 + u >= 54.25:
            gb = 0  # it's on its way to the card
        if gb > 0:
            hub_on = v > 0.45
            wires = [smooth(prog(v, 0.65 + 0.22 * i, 1.1 + 0.22 * i)) * 1.02 for i in range(4)]
            agents = [v > 1.08 + 0.22 * i for i in range(4)]
            img = self.badge((hub_on, wires, agents))
            x, y, w, h = c1["box"]
            s1 = w / 160
            place(canvas, img, (x, y), view, rot, sk, src_scale=s1, anchor=(x + w / 2, y + h / 2), scale=0.3 + 0.7 * gb,
                  opacity=alpha * min(1.0, v * 4))
            # Work running out along each wire, again and again.
            if v > 1.9 and gb > 0.98:
                px = Px(view, rot, sk)
                AH = dith.mix(ink(self.P["tones"]["--w-accent"]), ink(self.P["tones"]["--w-fg"]), 0.55)
                for i, wpts in enumerate(self.wires):
                    ph = ((v - 1.9) * 0.9 + i * 0.27) % 1.0
                    idx = ph * (len(wpts) - 1)
                    j = int(idx)
                    q = wpts[j] + (wpts[min(j + 1, len(wpts) - 1)] - wpts[j]) * (idx - j)
                    sx, sy = x + q[0] * s1, y + q[1] * s1
                    m = (np.hypot(px.X - sx, px.Y - sy) < 2.6 * s1)
                    px.put(m, AH)
                px.composite(canvas, alpha)
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ the card flips in


class Card(Scene):
    def __init__(self):
        P = pieces("summary")
        self.card = P["pieces"]["card"][0]
        self.glow = next(c for c in P["canvases"] if c["w"] == 300)
        self.box = (64, 1300, 130, 700)

    def cam(self, u):
        x, y, w, h = self.card["box"]
        return macro_to_wide(u, 0.75, 2.8, 1.1, (x + w / 2, y + h / 2), self.box, push=1.03, leave=4.35)

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        x, y, w, h = self.card["box"]
        c = (x + w / 2, y + h / 2)
        a = smooth(prog(u, 0.0, 0.6))
        if a > 0:
            img = cv2.imread(str(F3 / "summary" / "pieces" / self.glow["file"]), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
            img[..., :3] *= img[..., 3:4]
            gx, gy, gw, gh = self.glow["box"]
            place(canvas, img, (gx, gy), view, rot, sk, src_scale=gw / self.glow["w"], opacity=alpha * a)
        # A turn and a half: edge-on, round, landing face up.
        p = prog(u, 0.45, 1.7)
        if p > 0:
            ang = (1 - ease_out_back(p, 0.9)) * math.pi * 1.5
            sq = abs(math.cos(ang))
            img, org = pc("summary", self.card["file"])
            shade = 0.55 + 0.45 * sq
            place(canvas, img * np.array([shade, shade, shade, 1], np.float32), org, view, rot, sk, anchor=c, squash=max(0.02, sq),
                  scale=0.85 + 0.15 * smooth(p), opacity=alpha * min(1.0, p * 5))
        px = Px(view, rot, sk)
        sparkle_burst(px, c[0], c[1], u, 1.55, n=16, reach=330, color="#d2ff4d")
        px.composite(canvas, alpha)
        pass  # headline: drawn as an overlay by world.py


# ------------------------------------------------------------------ the opening: T3 on the night side of 2026's zero

ZERO_C = (1069.3, 422.0)  # the planet inside the year's 0, in stage px
ZERO_R = 79.0
T3_FONT = {
    "T": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
    "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
}


class Intro(Scene):
    """Close on a town's lights spelling T3, on the dark side of a world; pull back through the land,
    the whole planet, until it's the 0 of 2026; then the launch."""

    Z0 = 52.0
    PULL = (0.95, 6.7)

    def __init__(self):
        self.p0 = (ZERO_C[0] + ZERO_R * 0.40, ZERO_C[1] + ZERO_R * 0.47)
        rng = np.random.default_rng(12)
        # The mark: dots on a grid, in the order a hand would draw them.
        dots = []
        step = 0.95
        for li, ch in enumerate("T3"):
            for gy, row in enumerate(T3_FONT[ch]):
                for gx, c in enumerate(row):
                    if c == "#":
                        dots.append((self.p0[0] + (li * 6.4 + gx - 5.6) * step, self.p0[1] + (gy - 3) * step, li * 10 + gy + gx * 0.3))
        dots.sort(key=lambda d: d[2])
        self.mark = [(x, y) for x, y, _ in dots]
        # A town around it, and cities scattered over the night side, clustered like real lights.
        pts = []
        for _ in range(70):
            ang = rng.uniform(0, 2 * math.pi)
            rad = math.sqrt(rng.uniform(0.0, 1.0)) * 4.2
            pts.append((self.p0[0] + math.cos(ang) * rad * 2.2, self.p0[1] + 6 + math.sin(ang) * rad))
        centres = []
        while len(centres) < 46:
            nx, ny = rng.uniform(-1, 1, 2)
            if nx * nx + ny * ny > 0.93:
                continue
            nz = math.sqrt(1 - nx * nx - ny * ny)
            lit = -0.55 * nx - 0.6 * ny + 0.58 * nz
            if lit < 0.05:
                centres.append((nx, ny))
        for nx, ny in centres:
            size = rng.uniform(0.02, 0.07)
            for _ in range(int(rng.uniform(15, 60))):
                jx, jy = rng.normal(0, size, 2)
                x, y = nx + jx, ny + jy * 0.8
                if x * x + y * y < 0.97:
                    pts.append((ZERO_C[0] + x * ZERO_R, ZERO_C[1] + y * ZERO_R))
        self.lights = np.array(pts, np.float32)
        self.phase = rng.uniform(0, 1, len(pts)).astype(np.float32)
        self.box = (64, 1440, 120, 800)

    def cam(self, u):
        if u <= self.PULL[0]:
            return self.Z0, self.p0[0] + u * 0.3, self.p0[1]
        if u <= self.PULL[1]:
            p = prog(u, *self.PULL)
            e = 0.5 * (p * p * p * (p * (p * 6 - 15) + 10)) + 0.5 * in_out_sine(p)
            z = self.Z0 * (1.0 / self.Z0) ** e
            # Keep the world centred while it grows into a planet, then settle on the cover.
            lz = math.log(z)
            w1 = smooth(prog(-lz, -math.log(self.Z0), -math.log(5.0)))
            fx = self.p0[0] + (ZERO_C[0] - self.p0[0]) * w1
            fy = self.p0[1] + (ZERO_C[1] - self.p0[1]) * w1
            fb = framed(self.box, max(z, 1.0))
            w2 = smooth(prog(-lz, -math.log(2.6), 0.0))
            fx, fy = fx + (fb[0] - fx) * w2, fy + (fb[1] - fy) * w2
            if z < 5:
                # The stage's edges: no looking past them once the whole cover is close to frame.
                half_w, half_h = SW / 2 / z, SH / 2 / z
                if z >= 1:
                    fx, fy = clamp(fx, half_w, SW - half_w), clamp(fy, half_h, SH - half_h)
            return z, fx, fy
        z = 1.0 * (0.98 / 1.0) ** prog(u, self.PULL[1], 8.7)
        return z, *framed(self.box, max(1.0, z))

    def planet(self, px, u, fade):
        cx, cy, r = ZERO_C[0], ZERO_C[1], ZERO_R
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, (-0.55, -0.6))
        if not inside.any():
            return
        # Land and sea in the zero's own violets, with detail down to the smallest scale we'll see:
        # one ordered dither across its five inks, as the site's planets are drawn.
        land = dith.fbm3(px.X / 26.0 + 11, px.Y / 26.0 + 3, 0.5, 7)
        coast = np.clip((land - 0.48) / 0.14, 0, 1)
        day = np.clip((lit - 0.05) / 0.75, 0, 1)
        v = day * (0.45 + 0.55 * coast) + coast * 0.07
        ramp = [ink("#06041a"), ink("#140b3a"), ink("#3a1aa6"), ink("#5a2bff"), ink("#8f80ff"), ink("#d9d2ff")]
        level = np.clip(np.floor(v * (len(ramp) - 1) + dith.TH), 0, len(ramp) - 1).astype(int)
        col = np.stack(ramp)[level]
        px.put(inside, col)
        # A thin lit rim of air.
        limb = np.sqrt(nx * nx + ny * ny)
        px.put(inside & (limb > 0.975) & (lit > 0.25), ink("#8f80ff"))

    def lights_draw(self, px, u, view):
        m = view[0]
        k = S0 * m
        cell = px.cell
        # Small lights: one dither pixel each.
        rw = 0.11
        big = rw * k / dith.GRID > 0.9
        warm = ink("#ffd25c")
        amber = ink("#ffb45c")
        on = np.clip((u + 1.2 - self.phase * 0.9) / 0.3, 0, 1) > 0.5
        L = self.lights[on]
        if not big:
            f, _ = to_screen_fn(view, 0.0, (0, 0))
            sx = W / 2 + (L[:, 0] - view[1]) * k
            sy = H / 2 + (L[:, 1] - view[2]) * k
            gx = (sx / dith.GRID).astype(int)
            gy = (sy / dith.GRID).astype(int)
            ok = (gx >= 0) & (gx < dith.GW) & (gy >= 0) & (gy < dith.GH)
            px.rgb[gy[ok], gx[ok]] = amber
            px.a[gy[ok], gx[ok]] = 1
        else:
            for x, y in L:
                if abs(x - view[1]) * k > W / 2 + 40 or abs(y - view[2]) * k > H / 2 + 40:
                    continue
                d = np.hypot(px.X - x, px.Y - y)
                px.put(glow(px, d, rw, rw * 3.2, 1.8), ink("#7a3a10"))
                px.put(d < rw, amber)
        # The mark: brighter, lime, switching on one dot after another.
        rm = 0.2
        for j, (x, y) in enumerate(self.mark):
            g = smooth(prog(u, 0.08 + j * 0.026, 0.2 + j * 0.026))
            if g <= 0:
                continue
            d = np.hypot(px.X - x, px.Y - y)
            if rm * k / dith.GRID > 0.9:
                px.put(glow(px, d, rm, rm * 3.6 * g, 1.5), ink("#5a7a10"))
                px.put(d < rm * g, ink("#d2ff4d"))
                px.put(d < rm * 0.45 * g, ink("#f4ffd0"))
            else:
                sx, sy = W / 2 + (x - view[1]) * k, H / 2 + (y - view[2]) * k
                gx, gy = int(sx / dith.GRID), int(sy / dith.GRID)
                if 0 <= gx < dith.GW and 0 <= gy < dith.GH:
                    px.rgb[gy, gx] = ink("#d2ff4d")
                    px.a[gy, gx] = 1

    def draw(self, canvas, t, u, view, rot, sk, alpha):
        import motion

        m = view[0]
        # The world we start on, while we're close enough for it to be more than the year's 0.
        art_in = smooth(prog(-m, -3.4, -2.3))
        if art_in < 1:
            px = Px(view, rot, sk)
            self.planet(px, u, 1 - art_in)
            self.lights_draw(px, u, view)
            px.composite(canvas, alpha * (1 - art_in))
        # The launch site below, and the year assembling around the world as we pull out of it.
        motion.draw_launch(canvas, view, rot, sk, u - 6.4, show_rocket=u < motion.depart(0) - motion.GUIDE_LEAD[0])
        art = motion.meta("cover")["art"][1]
        x, y, cw, ch = art["x"], art["y"], art["cw"], art["ch"]
        sx = cw / art["w"]
        for k_, (lo, hi) in enumerate(motion.YEAR_SLICES):
            if k_ == 1:
                a = art_in
                shift = (0.0, 0.0)
            else:
                g = smooth(prog(-m, -2.5, -1.25))
                side = -1 if k_ == 0 else 1
                a = g
                shift = (side * 300 * (1 - g) * (1.4 if k_ == 3 else 1.0), 40 * (1 - g))
            if a <= 0:
                continue
            draw_rot(canvas, motion.year_slice(k_), sx, (x + shift[0], y + shift[1]), m, view[1], view[2], dx=sk[0], dy=sk[1], rot=rot,
                     opacity=a * alpha, pixel_art=True)
        idx = int(round((u - 6.0) * FPS))
        if idx >= 0:
            draw_rot(canvas, load(F2 / "cover" / "title" / f"{min(idx, 71):04d}.png"), 0.5, (0, 0), m, view[1], view[2], dx=sk[0], dy=sk[1], rot=rot, opacity=alpha)


TEXT_AT = {'clock': 2.6, 'tokens': 2.7, 'threads': 2.55, 'places': 2.6, 'calendar': 2.9, 'models': 2.5, 'money': 2.8, 'shipped': 2.6, 'archetype': 2.9, 'summary': 2.3}

SCENES = {
    "cover": Intro(),
    "tokens": Tokens(),
    "threads": Threads(),
    "places": Places(),
    "calendar": Calendar(),
    "clock": Clock(),
    "models": Models(),
    "money": Money(),
    "shipped": Shipped(),
    "question": Persona(),
    "summary": Card(),
}
