"""v5's set pieces: every object complete in one world (no stage-cropped art), drawn in Wrapped's
dither. Scenes reuse v4's builders where they already were whole objects (threads, places, clock,
models, money, card) and replace the ones that were cut at the stage's edge.

`draw(canvas, t, u, view)` paints through `view` = (m, fx, fy): zoom and the stage point at the
frame's centre. `u` is seconds since the chapter's cut, `t` the film's clock."""

import math
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

import dith
import motion
import scenes
import t3mark
from comp import FPS, H, HOME, S0, SH, SW, W, clamp, draw_rot, in_out_sine, load, prog, smooth, smoother
from dith import GRID, Px, TH, ball, glow, ink, place, seg_dist, spin, steps
from scenes import F2, F3, ease_out_back, pc, pieces, pop_place, sparkle_burst, spring

ROOT = Path(__file__).resolve().parent.parent
NOROT, NOSK = 0.0, (0.0, 0.0)


def screen_of(view, x, y):
    k = S0 * view[0]
    return W / 2 + (x - view[1]) * k, H / 2 + (y - view[2]) * k


def splat(px, view, xs, ys, core, glow_col=None, r_core=0.1, r_glow=0.3, on=None):
    """Points of light: whole dither cells when small, a dithered halo when the camera's close."""
    if len(xs) == 0:
        return
    k = S0 * view[0]
    sx = W / 2 + (np.asarray(xs) - view[1]) * k
    sy = H / 2 + (np.asarray(ys) - view[2]) * k
    vis = (sx > -60) & (sx < W + 60) & (sy > -60) & (sy < H + 60)
    if on is not None:
        vis &= on
    if not vis.any():
        return
    rc = r_core * k / GRID
    if rc < 0.75:
        gx = (sx[vis] / GRID).astype(int)
        gy = (sy[vis] / GRID).astype(int)
        ok = (gx >= 0) & (gx < dith.GW) & (gy >= 0) & (gy < dith.GH)
        cols = core if np.ndim(core) == 1 else np.asarray(core)[vis][ok]
        px.rgb[gy[ok], gx[ok]] = cols
        px.a[gy[ok], gx[ok]] = 1
        return
    rg = max(rc + 1.0, r_glow * k / GRID)
    idx = np.where(vis)[0]
    for i in idx:
        cx, cy = sx[i] / GRID - 0.5, sy[i] / GRID - 0.5
        x0, x1 = max(0, int(cx - rg - 1)), min(dith.GW, int(cx + rg + 2))
        y0, y1 = max(0, int(cy - rg - 1)), min(dith.GH, int(cy + rg + 2))
        if x1 <= x0 or y1 <= y0:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1]
        d = np.hypot(xx - cx, yy - cy)
        col = core if np.ndim(core) == 1 else core[i]
        if glow_col is not None:
            v = np.clip(1 - (d - rc) / max(1e-3, rg - rc), 0, 1) ** 1.7
            g = (v > TH[y0:y1, x0:x1]) & (d >= rc)
            sub_rgb, sub_a = px.rgb[y0:y1, x0:x1], px.a[y0:y1, x0:x1]
            gc = glow_col if np.ndim(glow_col) == 1 else glow_col[i]
            sub_rgb[g] = gc
            sub_a[g] = 1
        m = d < rc
        px.rgb[y0:y1, x0:x1][m] = col
        px.a[y0:y1, x0:x1][m] = 1


def window(px, view, box, pad=2):
    """Grid slice covering a stage box (x0, y0, x1, y1), or None when it's off screen."""
    k = S0 * view[0]
    sx0, sy0 = screen_of(view, box[0], box[1])
    sx1, sy1 = screen_of(view, box[2], box[3])
    gx0, gx1 = max(0, int(sx0 / GRID) - pad), min(dith.GW, int(sx1 / GRID) + pad + 1)
    gy0, gy1 = max(0, int(sy0 / GRID) - pad), min(dith.GH, int(sy1 / GRID) + pad + 1)
    if gx1 <= gx0 or gy1 <= gy0:
        return None
    return slice(gy0, gy1), slice(gx0, gx1)


def stage_box_visible(view, box):
    k = S0 * view[0]
    hw, hh = W / 2 / k, H / 2 / k
    return not (box[2] < view[1] - hw or box[0] > view[1] + hw or box[3] < view[2] - hh or box[1] > view[2] + hh)


# ------------------------------------------------------------------ the opening: T3 in lights on 2026's zero

ZERO_C = scenes.ZERO_C
ZERO_R = scenes.ZERO_R
LIGHT0 = (-0.55, -0.6)
RAMP = ["#06041a", "#140b3a", "#3a1aa6", "#5a2bff", "#8f80ff", "#d9d2ff"]
NIGHT = {"sea": "#04031a", "sea2": "#0a0729", "land1": "#0f0a33", "land2": "#171046", "land3": "#22175c"}
# The planet under the launch pad, fitted to the art's horizon (stage px).
HORIZON_C = (1270.96, 2107.44)
HORIZON_R = 1455.32


class Opening(scenes.Scene):
    """Close above a world at night where a city's lights spell the T3 wordmark; pull back through
    the land and the whole planet until it's the 0 of 2026; the launch."""

    Z0 = 38.0
    NOISE = (1.0, 4.0)
    extent = (-500, -400, 2900, 3700)

    def __init__(self):
        ang = math.radians(38)
        self.mc = (ZERO_C[0] + 0.84 * ZERO_R * math.cos(ang), ZERO_C[1] + 0.84 * ZERO_R * math.sin(ang))
        vx, vy, vw, vh = t3mark.VIEW
        self.mw = 13.0
        self.us = self.mw / vw  # stage px per wordmark unit
        self.m0 = (self.mc[0] - vw * self.us / 2, self.mc[1] - vh * self.us / 2)
        self.mbox = (self.m0[0], self.m0[1], self.m0[0] + vw * self.us, self.m0[1] + vh * self.us)
        self.mask = t3mark.mask(4.0)
        self.sp = 0.29
        nx = int(vw * self.us / self.sp) + 1
        ny = int(vh * self.us / self.sp) + 1
        lx = self.m0[0] + (np.arange(nx) + 0.5) * self.sp
        ly = self.m0[1] + (np.arange(ny) + 0.5) * self.sp
        LX, LY = np.meshgrid(lx, ly)
        self.lat_on = self.inside(LX, LY)
        self.lat_n = (nx, ny)
        rng = np.random.default_rng(21)
        self.lat_ph = rng.uniform(0, 1, (ny, nx)).astype(np.float32)
        self.lights, self.road = self.make_lights(rng)
        self.horizon_art = self.masked_scenery()

    # -- the mark
    def inside(self, X, Y):
        h, w = self.mask.shape
        mx = ((X - self.m0[0]) / self.us * 4.0).astype(np.int64)
        my = ((Y - self.m0[1]) / self.us * 4.0).astype(np.int64)
        ok = (mx >= 0) & (mx < w) & (my >= 0) & (my < h)
        out = np.zeros(np.shape(X), bool)
        out[ok] = self.mask[my[ok], mx[ok]]
        return out

    def land(self, X, Y, octaves=7):
        return dith.fbm3(X / 26.0 + self.NOISE[0], Y / 26.0 + self.NOISE[1], np.full_like(X, 0.5), octaves)

    def lit_at(self, x, y):
        dx, dy = (x - ZERO_C[0]) / ZERO_R, (y - ZERO_C[1]) / ZERO_R
        nz = np.sqrt(np.clip(1 - dx * dx - dy * dy, 0, 1))
        lx, ly = LIGHT0
        lz = math.sqrt(1 - lx * lx - ly * ly)
        return 0.06 + (dx * lx + dy * ly + nz * lz) * 0.98

    def make_lights(self, rng):
        """The city around the mark (a street grid thinning out from the centre, arterial roads
        running out of it) and towns on the night side's coasts, strung together by roads."""
        pts = []
        cx, cy = self.mc
        ang = math.radians(18)
        ca, sa = math.cos(ang), math.sin(ang)
        ring = [(math.cos(a) * 1.15, math.sin(a) * 1.15) for a in np.linspace(0, 2 * math.pi, 10, endpoint=False)] + [(0, 0)]
        blocked = lambda x, y: self.inside(np.array([x + dx for dx, _ in ring]), np.array([y + dy for _, dy in ring])).any()
        # Streets: two crossing sets of lines, lit where the city is dense.
        for u_ in np.arange(-26, 26.01, 1.05):
            for v_ in np.arange(-18, 18.01, 0.34):
                for (a_, b_) in ((u_, v_), (v_ * 1.45, u_ * 0.69)):
                    x = cx + a_ * ca - b_ * sa + rng.normal(0, 0.05)
                    y = cy + a_ * sa + b_ * ca + rng.normal(0, 0.05)
                    r = math.hypot((x - cx) / 1.3, y - cy)
                    dens = math.exp(-max(0.0, r - 6.5) / 4.2) * (0.55 + 0.45 * dith.noise3(np.array([x / 3.0]), np.array([y / 3.0]), np.array([1.0]))[0])
                    if rng.uniform() > dens * 0.8 or blocked(x, y):
                        continue
                    pts.append((x, y, rng.uniform(0, 1), 0 if r < 9 else 1))
        # Arterial roads out of the city.
        road = []
        for j in range(9):
            a0 = j / 9 * 2 * math.pi + rng.uniform(-0.2, 0.2)
            x, y = cx + math.cos(a0) * 9, cy + math.sin(a0) * 7
            head = a0
            for q in range(int(rng.uniform(70, 140))):
                head += rng.normal(0, 0.06)
                x += math.cos(head) * 0.36
                y += math.sin(head) * 0.36
                if rng.uniform() < 0.85:
                    road.append((x + rng.normal(0, 0.04), y + rng.normal(0, 0.04), rng.uniform(0, 1), 2))
        # Towns: on land near the sea, on the night side; each strung to its neighbour by a road.
        towns = []
        tries = 0
        while len(towns) < 90 and tries < 40000:
            tries += 1
            a = rng.uniform(0, 2 * math.pi)
            rr = math.sqrt(rng.uniform(0, 1)) * ZERO_R * 0.97
            x, y = ZERO_C[0] + math.cos(a) * rr, ZERO_C[1] + math.sin(a) * rr
            if float(self.lit_at(x, y)) > 0.08 or math.hypot(x - cx, y - cy) < 20:
                continue
            L = float(self.land(np.array([x]), np.array([y]), 6)[0])
            if not 0.49 < L < 0.56:
                continue
            towns.append((x, y, rng.uniform(0.4, 2.2)))
        for x, y, s in towns:
            for _ in range(int(6 + s * 12)):
                jx, jy = rng.normal(0, s * 0.45, 2)
                pts.append((x + jx, y + jy, rng.uniform(0, 1), 1))
        for i, (x, y, s) in enumerate(towns):
            others = sorted(towns[:i] + towns[i + 1:], key=lambda o: math.hypot(o[0] - x, o[1] - y))[:1]
            for ox, oy, _ in others:
                length = math.hypot(ox - x, oy - y)
                if length > 14:
                    continue
                for f in np.arange(0, 1, 0.5 / max(length, 1)):
                    if rng.uniform() < 0.6:
                        road.append((x + (ox - x) * f + rng.normal(0, 0.08), y + (oy - y) * f + rng.normal(0, 0.08), rng.uniform(0, 1), 2))
        arr = np.array(pts + road, np.float32)
        lit = self.lit_at(arr[:, 0], arr[:, 1])
        dist = np.hypot(arr[:, 0] - ZERO_C[0], arr[:, 1] - ZERO_C[1])
        arr = arr[(lit < 0.1) & (dist < ZERO_R * 0.985)]
        return arr, len(road)

    # -- painting
    def planet(self, px, t):
        cx, cy, r = ZERO_C[0], ZERO_C[1], ZERO_R
        dist = np.hypot(px.X - cx, px.Y - cy)
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, LIGHT0)
        # Air: one thin line along the limb and a faint dithered breath of it into space.
        wo = max(0.3, 3.0 * px.cell)
        out = (dist >= r) & (dist < r + wo)
        if out.any():
            v = np.clip(1 - (dist - r) / wo, 0, 1) ** 2.6
            px.put(out & (v * 0.7 > TH), ink("#24127a"))
            px.put(out & (dist < r + max(0.05, px.cell * 1.05)), ink("#5a2bff"))
        if not inside.any():
            return None
        L = self.land(px.X, px.Y)
        patch = np.clip((L - 0.48) / 0.1, 0, 1)
        day = np.clip((lit - 0.04) / 0.8, 0, 1)
        # By day: the art's smooth light across the ball, the land a gentle step brighter.
        v = day * (0.82 + 0.22 * patch)
        ramp = np.stack([ink(c) for c in RAMP])
        level = np.clip(np.floor(v * (len(RAMP) - 0.6) + TH * 0.95), 0, len(RAMP) - 1).astype(int)
        day_col = ramp[level]
        # By night: moonlit land over a black sea, the coasts picked out.
        land = L > 0.48 + (TH - 0.5) * 0.012
        elev = np.clip((L - 0.48) / 0.2, 0, 1) + (TH - 0.5) * 0.2
        shore = land & (L < 0.495)
        night_col = np.where(land[..., None],
                             np.where((elev > 0.6)[..., None], ink(NIGHT["land3"]),
                                      np.where((elev > 0.25)[..., None], ink(NIGHT["land2"]), ink(NIGHT["land1"]))),
                             np.where((TH < 0.06)[..., None], ink(NIGHT["sea2"]), ink(NIGHT["sea"])))
        night_col = np.where(shore[..., None], ink("#2a1c6e"), night_col)
        use_day = day * 4 > TH
        px.put(inside, np.where(use_day[..., None], day_col, night_col))
        limb = np.sqrt(nx * nx + ny * ny)
        thin = max(0.004, 1.15 * px.cell / r)
        px.put(inside & (limb > 1 - thin * 2) & (lit > 0.28), ink("#d2ff4d"))
        px.put(inside & (limb > 1 - thin) & (lit <= 0.28), ink("#5a2bff"))
        return inside, day

    def clouds(self, px, t, inside, day):
        c = dith.fbm3(px.X / 6.5 + 0.035 * t + 50, px.Y / 4.5 + 20, np.full_like(px.X, 3.1), 4)
        dens = np.clip((c - 0.6) / 0.14, 0, 1)
        cl = inside & (dens * 0.6 > TH)
        if not cl.any():
            return
        night = ink("#1d1652")
        # Lit cloud: one step up the planet's own ramp, so it shades with the ball.
        ramp = np.stack([ink(c) for c in RAMP])
        level = np.clip(np.floor(day * (len(RAMP) - 0.6) + TH * 0.95) + 1, 0, len(RAMP) - 1).astype(int)
        px.put(cl, np.where((day * 4 > TH)[..., None], ramp[level], night))

    def city(self, px, view, t):
        L = self.lights
        amber, gold, dim, white = ink("#ffb45c"), ink("#ffd25c"), ink("#b8682a"), ink("#fff0c8")
        kind = L[:, 3]
        ph = L[:, 2]
        tw = np.sin(t * (2 + ph * 5) + ph * 40) > 0.93
        cols = np.where((kind == 2)[:, None], dim[None],
                        np.where((kind == 0)[:, None], np.where((ph > 0.5)[:, None], white[None], gold[None]),
                                 np.where((ph > 0.6)[:, None], gold[None], amber[None])))
        cols = np.where(tw[:, None], dim[None], cols)
        glow_c = np.tile(ink("#4a240c"), (len(L), 1))
        r_core = np.where(kind == 2, 0.055, 0.075)
        # Two sizes: road lights smaller than town lights.
        for kk, rc in ((2, 0.055), (0, 0.075), (1, 0.075)):
            sel = kind == kk
            splat(px, view, L[sel, 0], L[sel, 1], cols[sel], glow_c[sel], rc, rc * 2.6)

    def mark(self, px, view, t):
        sl = window(px, view, self.mbox, 3)
        if sl is None:
            return
        X, Y = px.X[sl], px.Y[sl]
        th = TH[sl]
        k = S0 * view[0]
        spk = self.sp * k
        gi = (X - self.m0[0]) / self.sp
        gj = (Y - self.m0[1]) / self.sp
        i, j = np.floor(gi).astype(int), np.floor(gj).astype(int)
        nx, ny = self.lat_n
        ok = (i >= 0) & (i < nx) & (j >= 0) & (j < ny)
        on = np.zeros(X.shape, bool)
        on[ok] = self.lat_on[j[ok], i[ok]]
        ph = np.zeros(X.shape, np.float32)
        ph[ok] = self.lat_ph[j[ok], i[ok]]
        d = np.hypot((gi - i - 0.5) * self.sp, (gj - j - 0.5) * self.sp)
        # A power-up wave sweeps across the mark: the lights brighten and swell as it passes.
        xn = (X - self.mbox[0]) / (self.mbox[2] - self.mbox[0])
        wave = np.exp(-(((xn - (t - 0.25) / 1.1) / 0.13) ** 2))
        rc = 0.088 * (1 + 0.25 * wave)
        rg = 0.17 * (1 + 0.5 * wave)
        v = np.clip(1 - (d - rc) / (rg - rc), 0, 1) ** 1.5
        rgb, a = px.rgb[sl], px.a[sl]
        dots = on & (d < rg)
        fill = self.inside(X, Y)
        b = smooth(prog(spk, 12.0, 7.0))  # 0: dots, 1: a filled shape once the dots crowd together
        use_fill = b > th
        g = dots & (v > th) & (d >= rc) & ~use_fill
        rgb[g] = ink("#6f9414")
        a[g] = 1
        core = on & (d < rc) & ~use_fill
        hot = core & ((wave > 0.35) | (d < rc * 0.45))
        rgb[core] = ink("#d2ff4d")
        rgb[hot] = ink("#f6ffd8")
        a[core] = 1
        f = fill & use_fill & (0.85 > th)
        rgb[f] = ink("#d2ff4d")
        a[f] = 1

    # -- the launch planet and pad
    def masked_scenery(self):
        base, trail, order, path = motion.launch_assets()
        art = motion.meta("cover")["art"][0]
        sx = art["cw"] / art["w"]
        cx, cy = (HORIZON_C[0] - art["x"]) / sx, (HORIZON_C[1] - art["y"]) / sx
        r = HORIZON_R / sx
        h, w = base.shape[:2]
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32) + 0.5
        depth = r - np.hypot(xx - cx, yy - cy)
        keep = np.clip((22 - depth) / 9, 0, 1)
        keep *= np.clip((w - 2 - xx) / 14, 0, 1) * np.clip((h - 2 - yy) / 10, 0, 1)
        return (base * keep[..., None]).astype(np.float32)

    def horizon(self, px):
        cx, cy, r = HORIZON_C[0], HORIZON_C[1], HORIZON_R
        dist = np.hypot(px.X - cx, px.Y - cy)
        wo = max(10.0, 2 * px.cell)
        out = (dist >= r) & (dist < r + wo)
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, LIGHT0)
        if out.any():
            dx, dy = (px.X - cx) / dist, (px.Y - cy) / dist
            facing = np.clip(-(dx * LIGHT0[0] + dy * LIGHT0[1]) * -1, 0, 1)
            v = np.clip(1 - (dist - r) / wo, 0, 1) ** 1.6 * (0.3 + 0.7 * facing)
            px.put(out & (v > TH), ink("#3a1aa6"))
        if not inside.any():
            return
        L = dith.fbm3(px.X / 95.0 + 3, px.Y / 95.0 + 7, np.full_like(px.X, 1.7), 5)
        patch = np.clip((L - 0.47) / 0.12, 0, 1)
        v = np.clip(lit, 0, 1) * (0.55 + 0.45 * patch) + patch * 0.05
        ramp = np.stack([ink(c) for c in RAMP])
        level = np.clip(np.floor(v * 4.6 + TH * 0.9), 0, len(RAMP) - 2).astype(int)
        px.put(inside, ramp[level])
        limb = np.sqrt(nx * nx + ny * ny)
        thin = max(0.0035, 1.4 * px.cell / r)
        px.put(inside & (limb > 1 - thin) & (lit > 0.3), ink("#d9d2ff"))
        px.put(inside & (limb > 1 - thin * 2.2) & (limb <= 1 - thin) & (lit > 0.45), ink("#8f80ff"))

    def launch(self, canvas, view, t, trail_alpha):
        base, trail, order, path = motion.launch_assets()
        art = motion.meta("cover")["art"][0]
        sx = art["cw"] / art["w"]
        m, fx, fy = view[0], view[1], view[2]
        draw_rot(canvas, self.horizon_art, sx, (art["x"], art["y"]), m, fx, fy, pixel_art=True)
        s = motion.climb(t - (LIFT - motion.LIFT))
        if trail_alpha > 0.002 and s > 0:
            vis = (order >= 0) & (order <= max(0.0, s - 0.02)) & (order < 0.955)
            lit = trail * vis[..., None]
            draw_rot(canvas, lit.astype(np.float32), sx, (art["x"], art["y"]), m, fx, fy, pixel_art=True, opacity=trail_alpha)
        px = Px(view)
        pad = (art["x"] + path[0, 0] * sx, art["y"] + path[0, 1] * sx)
        puffs = [(LIFT - 0.15 + 0.06 * k, pad[0] + (k - 6) * 10, pad[1] + 4, (k - 6) * 34, -6 - 5 * (k % 3), 46 + 9 * (k % 4), 2.6)
                 for k in range(13)]
        scenes.smoke(px, puffs, t, ("#4b36c4", "#9c8cff", "#e6e1ff"))
        px.composite(canvas)

    def draw(self, canvas, t, u, view, alpha=1.0):
        m = view[0]
        # The launch planet and pad, whenever they're in frame.
        if stage_box_visible(view, (HORIZON_C[0] - HORIZON_R - 20, HORIZON_C[1] - HORIZON_R - 20,
                                    HORIZON_C[0] + HORIZON_R + 20, HORIZON_C[1] + HORIZON_R + 20)):
            px = Px(view)
            self.horizon(px)
            px.composite(canvas)
            trail_alpha = 1 - smooth(prog(t, LIFT + motion.CLIMB + 0.4, LIFT + motion.CLIMB + 3.0))
            self.launch(canvas, view, t, trail_alpha)
        # The world we start on, while we're close enough for it to be more than the year's 0.
        art_in = smooth(prog(-m, -3.4, -2.3))
        if art_in < 1 and stage_box_visible(view, (ZERO_C[0] - ZERO_R - 4, ZERO_C[1] - ZERO_R - 4, ZERO_C[0] + ZERO_R + 4, ZERO_C[1] + ZERO_R + 4)):
            px = Px(view)
            res = self.planet(px, t)
            if res is not None:
                inside, day = res
                self.city(px, view, t)
                self.mark(px, view, t)
                self.clouds(px, t, inside, day)
            px.composite(canvas, 1 - art_in)
        art = motion.meta("cover")["art"][1]
        x, y, cw, ch = art["x"], art["y"], art["cw"], art["ch"]
        sx = cw / art["w"]
        for k_, (lo, hi) in enumerate(motion.YEAR_SLICES):
            if k_ == 1:
                a, shift = art_in, (0.0, 0.0)
            else:
                g = smooth(prog(-m, -2.5, -1.25))
                side = -1 if k_ == 0 else 1
                a, shift = g, (side * 300 * (1 - g) * (1.4 if k_ == 3 else 1.0), 40 * (1 - g))
            if a <= 0:
                continue
            draw_rot(canvas, motion.year_slice(k_), sx, (x + shift[0], y + shift[1]), m, view[1], view[2], opacity=a, pixel_art=True)


LIFT = 6.0  # liftoff, in film seconds


# ------------------------------------------------------------------ tokens: the stages fill on a moonlet's pad


class Tokens5(scenes.Tokens):
    extent = (500, -100, 1700, 1700)
    ROCK_C, ROCK_R = (1112.0, 1152.0), 398.0
    DECK = (978.0, 748.0, 1262.0, 760.0)

    def __init__(self):
        super().__init__()
        img, org = self.rest, self.org
        h, w = img.shape[:2]
        ys = (np.arange(h) / 2.0 + org[1])[:, None]
        self.rest = img * (ys < self.DECK[1] + 1)[..., None]
        self.rocket_dim = self.rocket * np.array([0.22, 0.24, 0.26, 1.0], np.float32)

    def rock(self, px):
        cx, cy = self.ROCK_C
        r = self.ROCK_R
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, (-0.6, -0.55))
        if not inside.any():
            return
        ox, oy, oz = nx, ny, nz
        rough = dith.fbm3(px.X / 46 + 2, px.Y / 46 + 9, np.full_like(px.X, 0.4), 4)
        v = np.clip(lit, 0, 1) * (0.7 + 0.5 * rough)
        for ccx, ccy, cr in ((0.3, -0.62, 0.12), (-0.35, -0.5, 0.09), (0.55, -0.2, 0.15), (-0.6, 0.1, 0.11), (0.1, 0.35, 0.18)):
            dd = np.hypot(nx - ccx, ny - ccy) / cr
            v = v - 0.25 * np.clip(1 - dd, 0, 1) * lit + 0.18 * np.exp(-((dd - 1) / 0.25) ** 2) * lit
        ramp = np.stack([ink(c) for c in ("#03110f", "#0a2421", "#143c37", "#24615a", "#4f9c90")])
        level = np.clip(np.floor(np.clip(v, 0, 1) * 4.4 + TH * 0.9), 0, 4).astype(int)
        px.put(inside, ramp[level])
        px.keyline(inside, ink("#020a09"))
        # The deck the tower and rocket stand on, with legs down to the rock.
        x0, y0, x1, y1 = self.DECK
        deck = (px.X >= x0) & (px.X <= x1) & (px.Y >= y0) & (px.Y <= y1)
        px.put(deck, ink("#2f4744"))
        px.put(deck & (px.Y < y0 + max(2.5, px.cell * 1.2)), ink("#9fb5ae"))
        for lx in np.linspace(x0 + 14, x1 - 14, 6):
            leg = (np.abs(px.X - lx) < max(2.2, px.cell * 0.6)) & (px.Y > y1) & (px.Y < y1 + 26) & ~inside
            px.put(leg, ink("#2f4744"))

    def draw(self, canvas, t, u, view, alpha=1.0):
        P = self.P["pieces"]
        px = Px(view)
        self.rock(px)
        px.composite(canvas)
        place(canvas, self.rest, self.org, view, opacity=alpha)
        front = self.front(u)
        # The empty rocket waits as a dark shape; the fill lights it from the base up.
        place(canvas, self.rocket_dim, self.org, view, opacity=alpha)
        cut = int(round((front - self.org[1]) * 2))
        if cut < self.rocket.shape[0]:
            filled = self.rocket.copy()
            filled[: max(0, cut)] = 0
            place(canvas, filled, self.org, view, opacity=alpha)
        # Full: the engines test-fire, steam rolling out across the deck.
        px = Px(view)
        base_x = (self.rx0 + self.rx1) / 2
        puffs = [(2.75 + 0.05 * i, base_x + (i - 5) * 12, self.ry1 + 2, (i - 5) * 30, -4 - 3 * (i % 3), 40 + 9 * (i % 4), 1.8)
                 for i in range(11)]
        scenes.smoke(px, puffs, u, ("#0f3b37", "#2f7f73", "#cfeee6"))
        burn = smooth(prog(u, 2.7, 2.85)) * (1 - smooth(prog(u, 3.3, 3.6)))
        if burn > 0:
            scenes.flame(px, base_x, self.ry1 + 2, 34 * burn + 6, 22, u)
        px.composite(canvas, alpha)
        for p in P["axis"] + P["label"] + P["leader"]:
            y = p["box"][1] + p["box"][3] / 2
            t0 = 0.5 + 1.9 * clamp((self.ry1 - y) / (self.ry1 - self.ry0 + 30))
            pop_place(canvas, "tokens", p, view, NOROT, NOSK, u, t0, 0.5, 1.5, alpha, anchor=(p["box"][0], y), from_scale=0.5)

    def front(self, u):
        return self.ry1 + (self.ry0 - 30 - self.ry1) * smooth(prog(u, 0.5, 2.5))


# ------------------------------------------------------------------ calendar: the year's ghost grid switches on


class Calendar5(scenes.Calendar):
    extent = (0, 100, 1500, 820)

    def draw(self, canvas, t, u, view, alpha=1.0):
        a_frame = smooth(prog(u, 1.0, 1.7))
        if a_frame > 0:
            img, org = pc("calendar", self.frame)
            place(canvas, img, org, view, opacity=alpha * a_frame)
        k = S0 * view[0]
        layer = np.zeros((H, W, 4), np.float32)
        wave_x = self.x0 + (self.x1 - self.x0) * prog(u, 2.75, 3.45)
        for c in self.cells:
            t0 = self.at(c)
            g = spring(u, t0, 0.32, 1.8)
            cx, cy = c["x"] + c["w"] / 2, c["y"] + c["h"] / 2
            sx, sy = screen_of(view, cx, cy)
            if g <= 0:
                # Before its day comes up: a faint ghost of the cell.
                col, op, half = c["col"] * 0.5, 0.16, c["w"] / 2
            else:
                flash = math.exp(-max(0.0, u - t0) * 7)
                col = c["col"] * (1 - flash) + np.array([1, 1, 1], np.float32) * flash * 0.9
                op = min(1.0, c["opacity"] + flash * 0.5)
                if c["opacity"] > 0.7:
                    boost = math.exp(-(((c["x"] - wave_x) / 60) ** 2)) if 2.75 < u < 3.6 else 0
                    col = col + (1 - col) * 0.55 * boost
                if c["gold"]:
                    col = col * (0.85 + 0.15 * math.sin(u * 9))
                half = c["w"] / 2 * g
            hs = half * k
            cv2.rectangle(layer, (int((sx - hs) * 4), int((sy - hs) * 4)), (int((sx + hs) * 4), int((sy + hs) * 4)),
                          (float(col[0]) * op, float(col[1]) * op, float(col[2]) * op, op), -1, cv2.LINE_AA, shift=2)
        canvas *= 1 - layer[..., 3:4] * alpha
        canvas += layer * alpha


# ------------------------------------------------------------------ shipped: a whole planet under the shower


def circle3(p1, p2, p3):
    ax, ay = p1
    bx, by = p2
    cx, cy = p3
    d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d
    uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d
    return ux, uy, math.hypot(ax - ux, ay - uy)


class Shipped5(scenes.Shipped):
    def __init__(self):
        super().__init__()
        cen = [(p["box"][0] + p["box"][2] / 2, p["box"][1] + p["box"][3] / 2) for p in self.months]
        ux, uy, rr = circle3(cen[0], cen[5], cen[11])
        self.pc = (ux, uy)
        self.pr = rr - 24
        self.extent = (300, -200, ux + rr + 60, uy + rr + 60)
        rng = np.random.default_rng(31)
        n = 150
        # Streaks: start upstream of the planet, fall along the shower's direction, burn up in the air.
        self.streaks = np.c_[rng.uniform(-900, 700, n), rng.uniform(-700, 500, n), rng.uniform(0, 1, n),
                             rng.uniform(55, 150, n), rng.uniform(0.85, 1.25, n)].astype(np.float32)
        fire = []
        for p in self.fire:
            x, y, w, h = p["box"]
            fire.append((x - 6, y + h / 2 + 4))
        self.fireballs = fire

    def planet(self, px, u):
        cx, cy = self.pc
        r = self.pr
        dist = np.hypot(px.X - cx, px.Y - cy)
        light = (-0.62, -0.62)
        wo = max(46.0, 3 * px.cell)
        out = (dist >= r) & (dist < r + wo)
        if out.any():
            dx, dy = (px.X - cx) / dist, (px.Y - cy) / dist
            facing = np.clip(dx * light[0] + dy * light[1], 0, 1)
            v = np.clip(1 - (dist - r) / wo, 0, 1) ** 1.8 * (0.25 + 0.75 * facing)
            px.put(out & (v > TH), ink("#1f3fae"))
            px.put(out & (v > 0.5 + TH * 0.4), ink("#3a6bd6"))
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, light)
        if not inside.any():
            return
        L = dith.fbm3(px.X / 120.0 + 5, px.Y / 120.0 + 2, np.full_like(px.X, 2.2), 5)
        land = np.clip((L - 0.5) / 0.1, 0, 1)
        v = np.clip(lit, 0, 1) * (0.35 + 0.65 * land)
        ramp = np.stack([ink(c) for c in ("#010718", "#04123a", "#0b2a6b", "#1a4bb0", "#3a7ae0")])
        level = np.clip(np.floor(v * 4.2 + TH * 0.9), 0, 4).astype(int)
        px.put(inside, ramp[level])
        limb = np.sqrt(nx * nx + ny * ny)
        thin = max(0.004, 1.3 * px.cell / r)
        px.put(inside & (limb > 1 - thin) & (lit > 0.2), ink("#e8fbff"))
        px.put(inside & (limb > 1 - thin * 3) & (limb <= 1 - thin) & (lit > 0.35 + TH * 0.3), ink("#7cf3ff"))

    def shower(self, px, view, u):
        """Streaks on the dither grid: a bright head, a tail thinning behind it."""
        k = S0 * view[0]
        d = self.dir
        buf = np.zeros((dith.GH, dith.GW), np.float32)
        cx, cy = self.pc
        hits = []
        for x0, y0, ph, length, spd in self.streaks:
            life = 1.6 / spd
            a = ((u + ph * life) % life) / life
            hx = cx - self.pr * 0.75 + x0 + d[0] * 1500 * a
            hy = cy - self.pr * 1.05 + y0 + d[1] * 1500 * a
            if math.hypot(hx - cx, hy - cy) < self.pr + 10:
                hits.append((hx, hy, a))
                continue
            for seg, w in ((0.0, 1.0), (0.33, 0.7), (0.66, 0.4)):
                xa, ya = hx - d[0] * length * seg, hy - d[1] * length * seg
                xb, yb = hx - d[0] * length * (seg + 0.34), hy - d[1] * length * (seg + 0.34)
                sa, sb = screen_of(view, xa, ya), screen_of(view, xb, yb)
                cv2.line(buf, (int(sa[0] / GRID * 4), int(sa[1] / GRID * 4)), (int(sb[0] / GRID * 4), int(sb[1] / GRID * 4)),
                         float(w), 1, cv2.LINE_AA, shift=2)
        m = buf > TH * 0.8
        px.put(m, ink("#7cf3ff"))
        px.put(buf > 0.85, ink("#e8fbff"))

    def draw(self, canvas, t, u, view, alpha=1.0):
        px = Px(view)
        self.planet(px, u)
        self.shower(px, view, u)
        # Three fireballs carrying the year's biggest merges.
        for j, (fx_, fy_) in enumerate(self.fireballs):
            fl = 0.8 + 0.2 * math.sin(u * 13 + j * 2)
            back = -self.dir
            dd, along = seg_dist(px, [(fx_, fy_), (fx_ + back[0] * 190, fy_ + back[1] * 190)])
            v = np.clip(1 - dd / (9 * (1 - along) + 2), 0, 1) * (1 - along) ** 1.3 * fl
            px.put(v > TH * 0.9, ink("#7cf3ff"))
            px.put(v > 0.6, ink("#e8fbff"))
            dith.sparkle(px, fx_, fy_, 24 * fl, ink("#ffffff"))
        # The hero meteor on arrival: a tumbling rock in a cyan coma, burning up as it hits the air.
        if u < 2.4:
            hx, hy = self.hero(u)
            back = -self.dir
            d, along = seg_dist(px, [(hx, hy), (hx + back[0] * 420, hy + back[1] * 420)])
            wid = 30 * (1 - along) + 4
            flick = dith.noise3(px.X / 14 + u * 9, px.Y / 14, np.full_like(px.X, u * 3))
            v = np.clip(1 - d / wid, 0, 1) * (1 - along) ** 1.3 * (0.65 + 0.5 * flick)
            px.put((v > TH * 0.9) & (v < 0.45), ink("#2a5cff"))
            px.put(v >= 0.45, ink("#7cf3ff"))
            px.put(v >= 0.75, ink("#e8fbff"))
            dd = np.hypot(px.X - hx, px.Y - hy)
            px.put(glow(px, dd, 26, 62, 1.5), ink("#7cf3ff"))
            inside, lit, nx, ny, nz = ball(px, hx, hy, 26, (0.55, 0.6))
            if inside.any():
                ox, oy, oz = spin(nx, ny, nz, u * 3.0, 0.5)
                rough = dith.fbm3(ox * 3 + 2, oy * 3, oz * 3, 3)
                col = steps(lit * (0.75 + 0.45 * rough), ink("#0b1f5c"), ink("#3a6bd6"), ink("#cfe9ff"))
                px.put(inside, col)
                px.keyline(inside, ink("#06184f"))
        px.composite(canvas, alpha)
        for j, p in enumerate(self.fire):
            pop_place(canvas, "shipped", p, view, NOROT, NOSK, u, 2.0 + 0.28 * j, 0.5, 1.5, alpha,
                      anchor=(p["box"][0], p["box"][1] + p["box"][3] / 2), from_scale=0.5)
        for j, p in enumerate(self.months):
            a = smooth(prog(u, 1.6 + 0.07 * j, 1.9 + 0.07 * j))
            if a > 0:
                img, org = pc("shipped", p["file"])
                place(canvas, img, org, view, opacity=alpha * a)

    def hero(self, u):
        start = np.array([520.0, -60.0])
        return start + self.dir * 380 * (u + 0.7)


# ------------------------------------------------------------------ persona: a coin that flips through every kind of dev

KINDS = ["nightowl", "polyglot", "remote", "shipper", "minmaxer"]


@lru_cache(maxsize=16)
def persona_img(kind):
    im = cv2.imread(str(F3 / "personas" / f"{kind}.png"), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    im[..., :3] *= im[..., 3:4]
    return im


class Coin(scenes.Scene):
    """The question, then the badge as a coin flipping on the beat through every persona, landing on
    yours with the drop."""

    extent = (500, -150, 1600, 950)
    FLIPS = [1.4, 2.0, 2.6, 3.2, 3.8]  # u of each beat flip (edge-on mid-flip)
    SPIN = (4.25, 4.8)  # the last fast spin, landing on the drop
    DROP_U = 4.8

    def __init__(self):
        P = pieces("archetype")
        self.P = P
        self.c1 = next(c for c in P["canvases"] if c["w"] == 160)
        self.c0 = next(c for c in P["canvases"] if c["w"] == 320)
        bg = scenes.badge_background(P["tones"])
        bg[..., :3] *= bg[..., 3:4]
        self.blank = bg.astype(np.float32)
        self.persona = scenes.SCENES["question"]  # wires geometry for the pulses
        x, y, w, h = self.c1["box"]
        self.s1 = w / 160
        self.cxy = (x + 80 * self.s1, y + 84 * self.s1)  # the disc's centre
        self.rad = 54 * self.s1

    def theta(self, u):
        """The coin's turn (radians about its vertical axis)."""
        th = 0.0
        for f in self.FLIPS:
            p = prog(u, f - 0.17, f + 0.17)
            th += math.pi * (smoother(p) if p < 1 else 1.0)
        a, b = self.SPIN
        p = prog(u, a, b)
        th += 3 * math.pi * (p**2.2)
        if u < self.FLIPS[0] - 0.17:
            th += 0.16 * math.sin(u * 2.2) * smooth(prog(u, -0.5, 0.5))
        if u > b:
            v = u - b
            th += 0.32 * math.exp(-v * 5) * math.sin(v * 22)
        return th

    def face(self, idx):
        if idx <= 0:
            return self.blank, None
        if idx <= 5:
            return persona_img(KINDS[idx - 1]), KINDS[idx - 1]
        if idx < 8:
            k = KINDS[(idx - 1) % 5]
            return persona_img(k), k
        return persona_img("orchestrator"), "orchestrator"

    def draw_name(self, canvas, kind, view, top, alpha):
        """The persona's name, its top centre at stage `top`."""
        name_img, org = scenes.piece(F3 / "texts" / f"name-{kind}.png")
        sc = 0.62
        nw = name_img.shape[1] / 2 * sc
        place(canvas, name_img, org, view, anchor=(org[0], org[1]), scale=sc, shift=(top[0] - nw / 2 - org[0], top[1] - org[1]), opacity=alpha)

    def draw(self, canvas, t, u, view, alpha=1.0):
        x, y, w, h = self.c1["box"]
        s1 = self.s1
        th = self.theta(u)
        idx = int(math.floor((th + math.pi / 2) / math.pi))
        c = math.cos(th)
        sq = max(0.03, abs(c))
        img, kind = self.face(idx)
        # The glow blooms behind it on the drop.
        g0 = spring(u, self.DROP_U, 0.7, 1.2)
        if g0 > 0:
            gi = cv2.imread(str(F3 / "archetype" / "pieces" / self.c0["file"]), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
            gi[..., :3] *= gi[..., 3:4]
            gx, gy, gw, gh = self.c0["box"]
            place(canvas, gi, (gx, gy), view, src_scale=gw / self.c0["w"], anchor=(gx + gw / 2, gy + gh / 2),
                  scale=0.6 + 0.4 * g0, opacity=alpha * min(1.0, (u - self.DROP_U) * 3), pixel_art=True)
        # The coin's milled edge, showing as it turns.
        edge = abs(math.sin(th))
        cx, cy = self.cxy
        thick = 16.0
        if edge > 0.02:
            px = Px(view)
            side = 1 if math.sin(th) * c >= 0 else -1
            off = side * thick * edge / 2
            rx = self.rad * sq
            ex = (px.X - cx)
            inn = np.zeros(px.X.shape, bool)
            for q in np.linspace(-1, 1, 7):
                inn |= (((ex - q * off) / max(rx, 0.5)) ** 2 + ((px.Y - cy) / self.rad) ** 2) <= 1
            stripes = (np.floor(px.Y / max(3.0, px.cell)) % 2) == 0
            px.put(inn, np.where(stripes[..., None], ink("#8a2c7a"), ink("#5a1650")))
            px.keyline(inn, ink("#1a0518"))
            px.composite(canvas, alpha)
            shift_x = -off
        else:
            shift_x = 0.0
        shade = 0.5 + 0.5 * sq
        anchor = (cx, cy)
        bump = 1 + 0.06 * math.exp(-max(0.0, u - self.DROP_U) * 6) * (u >= self.DROP_U)
        place(canvas, img * np.array([shade, shade, shade, 1], np.float32), (x, y), view, src_scale=s1, anchor=anchor,
              squash=sq, scale=bump, shift=(shift_x, 0), opacity=alpha, pixel_art=True)
        # Each persona's name under the coin while it shows.
        if kind is not None and u < self.DROP_U + 0.4:
            a = sq ** 0.5 * (1 - smooth(prog(u, self.DROP_U, self.DROP_U + 0.35)))
            self.draw_name(canvas, kind, view, (cx, y + 520 * s1 / 3.2 + 20), alpha * a)
        # After the drop: sparkles, then work running out along each wire.
        px = Px(view)
        sparkle_burst(px, cx, cy, u, self.DROP_U + 0.02, n=18, reach=380, color="#ffd25c", seed=5)
        if u > self.DROP_U + 0.6 and idx >= 8:
            AH = dith.mix(ink(self.P["tones"]["--w-accent"]), ink(self.P["tones"]["--w-fg"]), 0.55)
            for i, wpts in enumerate(self.persona.wires):
                ph = ((u - self.DROP_U - 0.6) * 0.9 + i * 0.27) % 1.0
                q_ = ph * (len(wpts) - 1)
                j = int(q_)
                q = wpts[j] + (wpts[min(j + 1, len(wpts) - 1)] - wpts[j]) * (q_ - j)
                sx, sy = x + q[0] * s1, y + q[1] * s1
                px.put(np.hypot(px.X - sx, px.Y - sy) < 2.6 * s1, AH)
        px.composite(canvas, alpha)


class Card5(scenes.Card):
    extent = (400, -100, 1600, 950)

    def draw(self, canvas, t, u, view, alpha=1.0):
        x, y, w, h = self.card["box"]
        c = (x + w / 2, y + h / 2)
        a = smooth(prog(u, 0.0, 0.6))
        if a > 0:
            img = scenes_card_glow(self.glow["file"])
            gx, gy, gw, gh = self.glow["box"]
            place(canvas, img, (gx, gy), view, src_scale=gw / self.glow["w"], opacity=alpha * a, pixel_art=True)
        p = prog(u, 0.45, 1.7)
        if p > 0:
            ang = (1 - ease_out_back(p, 0.9)) * math.pi * 1.5
            sq = abs(math.cos(ang))
            img, org = pc("summary", self.card["file"])
            shade = 0.55 + 0.45 * sq
            place(canvas, img * np.array([shade, shade, shade, 1], np.float32), org, view, anchor=c, squash=max(0.02, sq),
                  scale=0.85 + 0.15 * smooth(p), opacity=alpha * min(1.0, p * 5))
        px = Px(view)
        sparkle_burst(px, c[0], c[1], u, 1.55, n=16, reach=330, color="#d2ff4d")
        px.composite(canvas, alpha)


@lru_cache(maxsize=2)
def scenes_card_glow(file):
    img = cv2.imread(str(F3 / "summary" / "pieces" / file), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    img[..., :3] *= img[..., 3:4]
    return img


def wrap(scene, extent):
    """A v4 scene in v5's calling convention."""

    class Wrapped(scenes.Scene):
        def __init__(self):
            self.inner = scene
            self.extent = extent

        def draw(self, canvas, t, u, view, alpha=1.0):
            self.inner.draw(canvas, t, u, view, NOROT, NOSK, alpha)

    return Wrapped()


SCENES = {
    "cover": Opening(),
    "tokens": Tokens5(),
    "threads": wrap(scenes.SCENES["threads"], (300, -100, 1700, 950)),
    "places": wrap(scenes.SCENES["places"], (600, 0, 1500, 950)),
    "calendar": Calendar5(),
    "clock": wrap(scenes.SCENES["clock"], (600, -50, 1550, 900)),
    "models": wrap(scenes.SCENES["models"], (600, 0, 1500, 900)),
    "money": wrap(scenes.SCENES["money"], (700, 0, 1400, 900)),
    "shipped": Shipped5(),
    "persona": Coin(),
    "summary": Card5(),
}


# ------------------------------------------------------------------ the space between places: whole bodies passing by


class Body:
    """A moon, ringed planet, asteroid cluster or comet at world (x, y), `depth` behind (+) or in
    front of (-) the chapters' plane, drawn whole in the dither from any distance."""

    def __init__(self, kind, x, y, depth, r, inks, seed=0, tilt=0.35, light=(-0.6, -0.5), ring=None):
        self.kind, self.x, self.y, self.depth, self.r = kind, x, y, depth, r
        self.ramp = np.stack([ink(c) for c in inks])
        self.seed, self.tilt, self.light, self.ring = seed, tilt, light, ring
        rng = np.random.default_rng(seed)
        self.rocks = [(rng.uniform(-1.3, 1.3) * r, rng.uniform(-0.8, 0.8) * r, rng.uniform(0.18, 0.42) * r, rng.uniform(0, 9),
                       rng.uniform(-1.2, 1.2)) for _ in range(7)]
        self.reach = r * (3.2 if kind in ("ringed", "comet") else 2.0)

    def view(self, cam):
        x, y, d = cam
        dl = self.depth
        return ((1 + dl) / (d + dl), (x - self.x) / (1 + dl), (y - self.y) / (1 + dl))

    def shade(self, px, inside, v):
        level = np.clip(np.floor(np.clip(v, 0, 1) * (len(self.ramp) - 0.6) + TH * 0.95), 0, len(self.ramp) - 1).astype(int)
        px.put(inside, self.ramp[level])

    def sphere(self, px, cx, cy, r, t, spin_=0.08, bands=False, craters=True):
        inside, lit, nx, ny, nz = ball(px, cx, cy, r, self.light)
        if not inside.any():
            return inside
        ox, oy, oz = spin(nx, ny, nz, t * spin_ + self.seed, self.tilt)
        if bands:
            b = np.sin(oy * 9 + dith.fbm3(ox * 2 + 3, oy * 6, oz * 2, 3) * 4)
            v = np.clip(lit, 0, 1) * (0.78 + 0.22 * b)
        else:
            rough = dith.fbm3(ox * 2.2 + self.seed, oy * 2.2, oz * 2.2, 4)
            v = np.clip(lit, 0, 1) * (0.7 + 0.45 * rough)
            if craters:
                pits = dith.fbm3(ox * 6 + 11, oy * 6, oz * 6, 2)
                v = v - 0.22 * np.clip((pits - 0.62) / 0.1, 0, 1) * lit
        self.shade(px, inside, v)
        px.keyline(inside, self.ramp[0] * 0.6)
        return inside

    def draw(self, canvas, t, cam):
        view = self.view(cam)
        if not stage_box_visible(view, (-self.reach, -self.reach, self.reach, self.reach)):
            return
        px = Px(view)
        r = self.r
        if self.kind in ("moon", "ice"):
            self.sphere(px, 0, 0, r, t, craters=self.kind == "moon")
        elif self.kind == "ringed":
            ring_in, ring_out = 1.35 * r, 2.1 * r
            ca, sa = math.cos(-0.32), math.sin(-0.32)
            rx_, ry_ = px.X * ca + px.Y * sa, -px.X * sa + px.Y * ca
            e = np.hypot(rx_, ry_ / 0.28)
            band = (e > ring_in) & (e < ring_out) & (np.sin(e / r * 26) > -0.55 + TH * 0.4)
            ring_col = ink(self.ring or "#d9d2ff")
            back = band & (ry_ < 0)
            px.put(back, ring_col * 0.7)
            inside = self.sphere(px, 0, 0, r, t, spin_=0.05, bands=True)
            front = band & (ry_ >= 0)
            px.put(front, ring_col)
        elif self.kind == "rocks":
            for ox_, oy_, rr, ph, sp in self.rocks:
                cx, cy = ox_ + math.cos(t * 0.3 + ph) * 6, oy_ + math.sin(t * 0.4 + ph) * 5
                dx, dy = px.X - cx, px.Y - cy
                ang = np.arctan2(dy, dx) + t * sp
                edge = rr * (0.82 + 0.22 * np.sin(ang * 3 + ph) + 0.1 * np.sin(ang * 5 + ph * 2))
                inside = np.hypot(dx, dy) < edge
                if not inside.any():
                    continue
                _, lit, nx, ny, nz = ball(px, cx, cy, rr * 1.05, self.light)
                rough = dith.noise3(px.X / (rr * 0.5), px.Y / (rr * 0.5), np.full_like(px.X, ph))
                self.shade(px, inside, np.clip(lit, 0.05, 1) * (0.75 + 0.4 * rough))
                px.keyline(inside, self.ramp[0] * 0.6)
        elif self.kind == "comet":
            tail = np.array([0.82, -0.57])
            d, along = seg_dist(px, [(0, 0), (tail[0] * r * 9, tail[1] * r * 9)])
            wid = r * (0.6 + 2.6 * along)
            v = np.clip(1 - d / wid, 0, 1) * (1 - along) ** 1.4 * (0.75 + 0.35 * dith.noise3(px.X / (r * 1.2) - t * 2, px.Y / (r * 1.2), np.full_like(px.X, 0.5)))
            px.put(v > TH * 0.85, self.ramp[2])
            px.put(v > 0.45 + TH * 0.25, self.ramp[3])
            dd = np.hypot(px.X, px.Y)
            px.put(glow(px, dd, r * 0.7, r * 2.2, 1.6), self.ramp[3])
            inside, lit, nx, ny, nz = ball(px, 0, 0, r * 0.7, self.light)
            self.shade(px, inside, 0.45 + 0.55 * np.clip(lit, 0, 1))
        px.composite(canvas)
