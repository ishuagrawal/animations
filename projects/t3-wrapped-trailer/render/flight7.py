"""The rocket's flight, worked out once for the whole film.

How it's made smooth:
- The flight is authored as a few dozen waypoints in three dimensions, in the frame the viewer sees
  (relative to the camera), plus a handful of exact stretches (the launch arc, the orbits, the lap of
  the ring and of the card).
- One curve is fitted through all of them that minimises jerk (the rate its acceleration changes) over
  the whole film: the model of natural, unhurried movement, and the reason it slows into bends and
  quickens out of them without being told to. There are no joins between chapters to feel.
- Every chapter is entered along the heading the camera arrives on and left along the heading it
  leaves on, so the rocket never has to reverse or snap round.
- The nose follows the 3D velocity with a slight lead; it banks by how hard it's turning; a couple of
  barrel rolls are added on top. Depth makes it larger, smaller, and hides it behind things.
"""

import math
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import sparse
from scipy.ndimage import gaussian_filter1d
from scipy.sparse.linalg import spsolve

from comp import H, S0, W, clamp, prog, smooth, smoother

ROOT = Path(__file__).resolve().parent.parent
SIM = ROOT / "assets" / "v7" / "flight.npz"
HZ = 120
V = None  # the film (v7), set by bind()


def bind(film):
    global V
    V = film


# ------------------------------------------------------------------ authoring

X0, Y0 = W / 2, H / 2


def scr(sx, sy, z=0.0):
    """A point on the frame (px) at depth z (px toward us), as camera-relative units."""
    return np.array([(sx - X0) / S0, (sy - Y0) / S0, z / S0])


class Plan:
    def __init__(self):
        self.pts = []  # (t, (x, y, z), weight)
        self.dense = []  # (t, (x, y, z), weight)

    def at(self, t, sx, sy, z=0.0, w=1.0):
        self.pts.append((t, scr(sx, sy, z), w))

    def run(self, t0, t1, fn, w=8.0, step=1 / 60):
        """An exact stretch: fn(t) -> (frame x, frame y, z) in px."""
        n = max(2, int(round((t1 - t0) / step)))
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            self.dense.append((t, scr(*fn(t)), w * step))

    def rel_run(self, t0, t1, fn, w=8.0, step=1 / 120):
        n = max(2, int(round((t1 - t0) / step)))
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            self.dense.append((t, np.asarray(fn(t), float), w * step))


def frame_xy(t, world):
    r = V.to_rel(t, world)
    return X0 + r[0] * S0, Y0 + r[1] * S0


def stage_xy(name, t, p):
    return frame_xy(t, V.world_of(V.STOPS.index(name), p))


def orbit(centre, a, b, rot):
    """A circle in space of radius `a` seen nearly edge-on (its short axis on the frame is `b`)."""
    M = np.array([math.cos(rot), math.sin(rot)])
    N = np.array([-math.sin(rot), math.cos(rot)])
    dz = math.sqrt(max(0.0, a * a - b * b))

    def f(phi):
        p = np.asarray(centre, float) + a * math.cos(phi) * M + b * math.sin(phi) * N
        return p[0], p[1], dz * math.sin(phi)

    return f


def glide(p, ease=0.25):
    """0 -> 1 at an even pace with soft ends (ease = share of the time spent easing at each end)."""
    p = clamp(p)
    v = 1 / (1 - ease)
    if p < ease:
        return v * p * p / (2 * ease)
    if p > 1 - ease:
        return 1 - v * (1 - p) ** 2 / (2 * ease)
    return v * (p - ease / 2)


# The laps other things on screen follow.
CLOCK_LAP = (0.55, 3.95)  # u: once round the dial, from the bottom
CAL_SWEEP = (1.35, 3.4)
PERSONA_LAPS = (0.45, 7.25)
MONEY_PRINT = (1.5, 3.3)


def make_plan():
    P = Plan()
    C = V.CUT

    # ---- liftoff: the art's own arc, then out over the top of it
    P.rel_run(V.T_LIFT - 0.3, V.T_CLIMB_END - 0.3, lambda t: np.r_[V.to_rel(t, V.launch_world(t)[0]), 0.0], w=400)

    # ---- tokens: a climbing helix round the big rocket as it fills, over its nose and away
    g = V.K.DROP_IN
    P.at(g + 0.55, 1400, 385, 40, 0.6)
    P.at(g + 1.3, 1500, 400, 60, 0.5)
    P.at(g + 2.1, 1420, 450, 60, 0.4)
    c = C["tokens"]
    P.at(c - 0.35, 1265, 530, 40)
    P.at(c + 0.15, 1215, 690, 60)
    ax, r = 1500.0, 128.0
    u0, per = 0.85, 2.35

    def helix(t):
        u = t - c
        th = math.pi / 2 - 2 * math.pi * (u - u0) / per
        y = 815 - 262 * (u - u0) + 12 * (u - u0) ** 2
        return ax + r * math.cos(th), y, r * math.sin(th)

    P.run(c + u0, c + u0 + per * 0.96, helix, w=5)
    P.at(c + 3.45, 1575, 165, 110, 0.7)
    P.at(c + 3.9, 1745, 125, 90, 0.7)
    P.at(c + 4.59, 1860, 290, 50, 0.7)
    P.at(c + 5.14, 1830, 590, 10, 0.6)

    # ---- threads: a lazy wave through the tiles' columns: down, up, down and out of the bottom
    c = C["threads"]
    P.at(c - 0.4, 1230, 620, 0, 0.5)
    P.at(c + 0.1, 1010, 470, 40, 0.5)
    P.at(c + 0.65, 1030, 660, 80, 0.8)
    P.at(c + 1.2, 1215, 800, 60, 0.8)
    P.at(c + 1.8, 1400, 640, 20, 0.8)
    P.at(c + 2.4, 1560, 370, 40, 0.8)
    P.at(c + 3.0, 1760, 350, 90, 0.8)
    P.at(c + 3.6, 1818, 560, 60, 0.8)
    P.at(c + 4.49, 1800, 780, 20, 0.6)
    P.at(c + 4.94, 1780, 850, 0, 0.4)

    # ---- places: round the globe like a moon, passing in front of it, then behind
    c = C["places"]
    P.at(c - 0.85, 1715, 640, 0, 0.4)
    P.at(c - 0.25, 1690, 350, -60, 0.5)
    P.at(c + 0.25, 1770, 340, -80, 0.5)
    g = orbit((1390.0, 600.0), 500.0, 175.0, -0.30)
    P.run(c + 0.75, c + 4.85, lambda t: g(0.10 + (2 * math.pi + 0.9) * glide((t - c - 0.75) / 4.1, 0.06)), w=5)
    P.at(c + 5.34, 1440, 840, 160, 0.4)

    # ---- calendar: one wide clockwise circuit; the days light as it passes over them
    c = C["calendar"]
    P.at(c - 0.6, 1250, 815, 60, 0.4)
    P.at(c - 0.15, 850, 840, 60, 0.6)
    P.at(c + 0.3, 490, 870, 60, 0.8)
    P.at(c + 0.75, 215, 775, 40, 0.8)
    P.at(c + 1.15, 135, 600, 40, 0.8)
    P.at(c + 1.6, 330, 470, 50, 0.8)
    P.at(c + 2.2, 780, 458, 60, 1)
    P.at(c + 2.8, 1290, 462, 60, 1)
    P.at(c + 3.35, 1700, 520, 60, 0.8)
    P.at(c + 3.8, 1800, 705, 40, 0.8)
    P.at(c + 4.49, 1625, 880, 20, 0.8)
    P.at(c + 5.09, 1500, 895, 0, 0.5)

    # ---- clock: it's the hour hand, once round from the bottom
    c = C["clock"]
    P.at(c - 0.5, 1530, 890, 0, 0.4)
    P.at(c - 0.05, 1540, 885, 0, 0.5)
    cx, cy, R = 1379.0, 509.0, 388.0
    P.run(c + CLOCK_LAP[0], c + CLOCK_LAP[1], lambda t: (cx + R * math.cos(clock_phi(t - c)), cy + R * math.sin(clock_phi(t - c)), 0.0), w=5)
    P.at(c + 4.74, 1040, 800, 20, 0.6)
    P.at(c + 5.34, 1080, 660, 20, 0.5)

    # ---- models: a wide orbit the other way, behind the sun first, then across in front
    c = C["models"]
    P.at(c - 0.35, 1500, 480, -60, 0.5)
    m = orbit((1379.0, 540.0), 440.0, 200.0, 0.22)
    P.run(c + 0.6, c + 4.6, lambda t: m(-0.95 - 2 * math.pi * 1.16 * glide((t - c - 0.6) / 4.0, 0.1)), w=5)
    P.at(c + 5.14, 1010, 470, -100, 0.5)

    # ---- money: up and over the printer, down its far side as the paper runs out, under and away up
    c = C["money"]
    P.at(c - 0.8, 1120, 640, -20, 0.5)
    P.at(c - 0.1, 1070, 600, 0, 0.5)
    P.at(c + 0.5, 1045, 360, 30, 0.8)
    P.at(c + 0.95, 1180, 135, 50, 0.8)
    P.at(c + 1.45, 1450, 85, 70, 0.8)
    P.at(c + 1.95, 1700, 215, 90, 0.8)
    P.at(c + 2.5, 1765, 520, 100, 0.8)
    P.at(c + 3.05, 1690, 830, 90, 0.8)
    P.at(c + 3.5, 1450, 985, 70, 0.8)
    P.at(c + 4.0, 1150, 900, 50, 0.8)
    P.at(c + 4.74, 1040, 640, 30, 0.6)
    P.at(c + 5.24, 1060, 520, 10, 0.5)

    # ---- shipped: in along the planet's limb, one loop-the-loop among the meteors, and off
    c = C["shipped"]
    pc, pr = V.SHP.pc, V.SHP.pr

    def limb(deg, up):
        a = math.radians(deg)
        rr = pr + up / S0
        return stage_xy("shipped", c + 2.0, (pc[0] + rr * math.cos(a), pc[1] + rr * math.sin(a)))

    P.at(c - 0.4, 1050, 800, 0, 0.4)
    P.at(c + 0.2, 1025, 860, 0, 0.5)
    P.at(c + 0.8, 1065, 740, 30, 0.8)
    P.at(c + 1.4, 1215, 560, 50, 0.8)
    lx, ly, lr = 1395.0, 350.0, 182.0
    lp = lambda t: 0.95 - 2 * math.pi * (t - c - 1.85) / 1.95
    P.run(c + 1.8, c + 3.5, lambda t: (lx + lr * math.cos(lp(t)) + 40 * (t - c - 2.6), ly + lr * 0.92 * math.sin(lp(t)), 50 + 50 * (t - c - 1.9)), w=3)
    P.at(c + 4.0, 1660, 390, 90, 0.7)
    P.at(c + 4.74, 1765, 230, 50, 0.6)
    P.at(c + 5.19, 1740, 240, 20, 0.4)

    # ---- persona: over the top of the coin and down behind it, twice round, then off up the ring
    c = C["persona"]
    P.at(c - 0.55, 1530, 500, 20, 0.4)
    P.at(c - 0.05, 1400, 700, 80, 0.5)
    k = orbit((1379.0, 556.0), 372.0, 128.0, math.radians(-54))
    P.run(c + PERSONA_LAPS[0], c + PERSONA_LAPS[1], lambda t: k(persona_phi(t - c)), w=5)

    P.at(V.RISE[0] + 0.55, 1690, 250, 30, 0.6)
    P.at(V.RISE[0] + 1.1, 1640, 130, 0, 0.6)
    P.at(V.RISE[0] + 1.5, 1480, 130, 0, 0.5)
    # ---- the ring: one lap of the whole year, then away into the middle of it
    P.rel_run(V.LOOP[0] + 1.0, V.LOOP[1] - 0.1, lambda t: np.r_[V.to_rel(t, V.loop_point(V.loop_s(t))), 0.0], w=40)
    t0, t1 = V.LOOP[1], V.ROCKET_GONE
    r0 = V.RING_R / V.OVER_D * S0
    a0 = V.ring_theta(V.STOPS.index("persona"))

    def spiral(t):
        p = (t - t0) / (t1 - t0)
        e = p * p * (3 - 2 * p) * 0.55 + p * 0.45
        a = a0 + 1.7 * math.pi * p
        return X0 + r0 * (1 - e) ** 1.15 * math.cos(a), Y0 + r0 * (1 - e) ** 1.15 * math.sin(a), -900 * e

    P.run(t0 + 0.25, t1, spiral, w=20)

    # ---- at warp it's the light in the middle (not drawn). Then up from below the frame, once round
    # the card exactly on its border, and straight on up
    P.at(t1 + 0.5, X0, Y0, -900, 1)
    s0, s1 = V.WRAP
    P.run(s0 - 0.8, s1 + 0.45, lambda t: (*V.wrap_flight(t), 0.0), w=500)
    P.at(s1 + 0.85, 667, 250, 0, 0.6)
    P.at(s1 + 1.25, 662, 260, 0, 0.5)
    P.at(s1 + 1.8, 600, 480, 0, 0.3)
    # ---- home: up to the year, and onto its own orbit
    je = V.STOPS.index("end")
    P.at(V.CUT["end"] - 0.15, 500, 690, 0, 0.4)
    P.at(V.CUT["end"] + 0.4, 455, 730, 0, 0.5)
    P.at(V.CUT["end"] + 0.95, 452, 640, 0, 0.5)

    def home(t):
        p, z, _ = V.orbit_world(V.phi_end(t), je)
        return np.r_[V.to_rel(t, p), z * V.O.ORB_A * V.O.ORB_SIN_I]

    P.rel_run(V.T_ORBIT_END + 0.35, V.TOTAL + 1.0, home, w=60)
    return P


def clock_phi(u):
    """The hand's angle on the frame (radians; pi/2 is the bottom), once round clockwise."""
    return math.pi / 2 + 2 * math.pi * glide((u - CLOCK_LAP[0]) / (CLOCK_LAP[1] - CLOCK_LAP[0]), 0.08)


def clock_pass(hour):
    """When (u) the hand passes an hour's bar."""
    a = (math.radians(hour * 15 - 90) - math.pi / 2) % (2 * math.pi)
    us = np.linspace(*CLOCK_LAP, 400)
    ph = np.array([clock_phi(u) - math.pi / 2 for u in us])
    return float(np.interp(a, ph, us))


def persona_phi(u):
    """Round the coin: twice, with a push through the drop."""
    a, b = PERSONA_LAPS
    p = clamp((u - a) / (b - a))
    surge = 0.05 * math.sin(2 * math.pi * (p - 0.18))  # a little slower before the drop, quicker through it
    return math.pi / 2 + 0.25 - (2 * math.pi * 2.06) * (p + surge * smooth(clamp(p * 4)) * smooth(clamp((1 - p) * 4)))


# ------------------------------------------------------------------ solving it


LAMBDA = 6e-7


def solve(plan, t0, t1):
    n = int(round((t1 - t0) * HZ)) + 1
    dt = 1.0 / HZ
    D = sparse.diags([-1, 3, -3, 1], [0, 1, 2, 3], shape=(n - 3, n)) / dt**3
    A = (D.T @ D) * (LAMBDA * dt)
    diag = np.zeros(n)
    off = np.zeros(n - 1)
    rhs = np.zeros((n, 3))
    for t, p, w in plan.pts + plan.dense:
        f = (t - t0) * HZ
        i = int(math.floor(f))
        if i < 0 or i >= n - 1:
            continue
        b = f - i
        a = 1 - b
        diag[i] += w * a * a
        diag[i + 1] += w * b * b
        off[i] += w * a * b
        rhs[i] += w * a * p
        rhs[i + 1] += w * b * p
    A = (A + sparse.diags([off, diag, off], [-1, 0, 1]) + sparse.eye(n) * 1e-9).tocsc()
    out = np.stack([spsolve(A, rhs[:, k]) for k in range(3)], 1)
    return t0 + np.arange(n) * dt, out


# Barrel rolls: (film time, seconds, turns).
def rolls():
    C = V.CUT
    return [(V.T_CLIMB_END - 0.1, 1.3, 1), (C["threads"] - 1.15, 1.2, -1), (C["calendar"] + 2.1, 1.1, 1),
            (C["shipped"] + 3.2, 1.2, 1), (V.DROP - 0.1, 1.0, 1)]


def size_at(t):
    """Screen px per stage px of the rocket, times its depth: its drawn scale before perspective."""
    d = V.camera(t)[2]
    keys = [(0, 0.0), (V.RISE[0] + 0.2, 0.0), (V.RISE[0] + 1.5, 1.0), (V.T_HIT - 0.2, 1.0), (V.T_HIT - 0.1, 0.0)]
    w = float(np.interp(t, [k[0] for k in keys], [k[1] for k in keys]))
    near = 1 / d
    far = max(near, 0.42)
    return near * (1 - smooth(w)) + far * smooth(w)


def compute():
    t0, t1 = V.T_FIRST - 0.5, V.TOTAL + 0.5
    plan = make_plan()
    ts, rel = solve(plan, V.T_LIFT - 0.25, t1)
    # Before liftoff it stands on the pad.
    pre = np.arange(t0, ts[0] - 1e-9, 1 / HZ)
    prel = np.array([np.r_[V.to_rel(t, V.launch_world(t)[0]), 0.0] for t in pre])
    ts = np.r_[pre, ts]
    rel = np.vstack([prel, rel])
    cam = np.array([V.camera(t) for t in ts])
    world = np.c_[cam[:, :2] + rel[:, :2] * cam[:, 2:3], rel[:, 2] * cam[:, 2]]
    dt = 1 / HZ
    vel = np.gradient(world, dt, axis=0)
    # The nose: the direction of travel in space, smoothed, leading by a hair (it steers into turns).
    sp = np.linalg.norm(vel, axis=1)
    dirn = vel / np.maximum(sp, 1e-6)[:, None]
    on_pad = ts < V.T_LIFT + 0.12
    dirn[on_pad] = (0, -1, 0)
    for k in range(3):
        dirn[:, k] = gaussian_filter1d(dirn[:, k], 0.055 * HZ)
    lead = int(0.03 * HZ)
    dirn = np.vstack([dirn[lead:], np.repeat(dirn[-1:], lead, 0)])
    dirn[on_pad] = (0, -1, 0)
    dirn /= np.linalg.norm(dirn, axis=1)[:, None]
    theta = np.arctan2(dirn[:, 1], dirn[:, 0])
    pitch = np.arcsin(np.clip(dirn[:, 2], -1, 1))
    # Bank: how hard it's turning on the frame, leaned into smoothly.
    flat = np.hypot(dirn[:, 0], dirn[:, 1])
    om = np.gradient(np.unwrap(theta), dt) * flat
    bank = np.clip(om / 3.2, -1, 1) * 0.95
    bank = gaussian_filter1d(bank, 0.16 * HZ)
    roll = bank.copy()
    for a, dur, turns in rolls():
        roll += np.array([2 * math.pi * turns * smoother(prog(t, a, a + dur)) for t in ts])
    # The throttle: from its speed on the frame and how hard it's speeding up.
    rv = np.linalg.norm(np.gradient(rel, dt, axis=0), axis=1) * S0
    wv = sp * S0 / cam[:, 2]
    ac = np.gradient(gaussian_filter1d(np.maximum(rv, 0.35 * wv), 0.1 * HZ), dt)
    thr = 0.35 + 0.35 * np.clip(rv / 900, 0, 1) + 0.25 * np.clip(wv / 2600, 0, 1) + 0.35 * np.clip(ac / 1400, 0, 1)
    thr[ts < V.T_LIFT - 0.55] = 0
    burn = np.array([1.0 * smooth(prog(t, V.T_LIFT - 0.55, V.T_LIFT + 0.2)) for t in ts])
    early = ts < V.T_CLIMB_END
    thr[early] = np.maximum(thr[early], 1.15) * burn[early]
    thr = gaussian_filter1d(thr, 0.1 * HZ)
    kick = ts - V.K.DROP_IN
    thr += np.where(kick > 0, 0.95 * np.clip(kick / 0.08, 0, 1) * np.exp(-np.maximum(kick, 0) / 0.75), 0)
    tmp = SIM.with_name(f"flight.{os.getpid()}.npz")
    np.savez(tmp, t=ts, x=world[:, 0], y=world[:, 1], z=rel[:, 2] * S0, theta=np.unwrap(theta), pitch=pitch, roll=roll, thr=thr,
             key=np.array(_key()))
    os.replace(tmp, SIM)


def _key():
    import hashlib
    h = hashlib.sha1()
    for f in ("v7.py", "opening7.py", "flight7.py", "clock8.py"):
        h.update((Path(__file__).parent / f).read_bytes())
    return h.hexdigest()


@lru_cache(maxsize=1)
def sim():
    if not SIM.exists() or str(np.load(SIM)["key"]) != _key():
        compute()
    d = np.load(SIM)
    return {k: d[k] for k in ("t", "x", "y", "z", "theta", "pitch", "roll", "thr")}


def get(t, *names):
    s = sim()
    return [float(np.interp(t, s["t"], s[n])) for n in names]


def pos(t):
    return np.array(get(t, "x", "y"))


def on_frame(t, cam=None):
    x, y, d = cam if cam is not None else V.camera(t)
    px, py = get(t, "x", "y")
    return W / 2 + (px - x) * S0 / d, H / 2 + (py - y) * S0 / d


def perspective(z):
    """How much larger something z px nearer than the picture looks."""
    return 1 / (1 - clamp(z, -2000, 500) / 1500.0)


def layer_at(t):
    """Which side of the chapter's picture it's on: 'front', 'back', 'planet' (round the year's planet)
    or 'none' (not in the picture)."""
    if t < V.T_FIRST or V.ROCKET_GONE <= t < V.WRAP[0] - 0.75:
        return "none"
    if t >= V.T_ORBIT_END - 1.0:
        return "planet" if get(t, "z")[0] < 0 else "front"
    z = get(t, "z")[0]
    C = V.CUT
    for name, a, b in (("tokens", 0.8, 4.0), ("places", 0.6, 5.0), ("models", -0.2, 5.0), ("persona", 0.2, 6.9)):
        if C[name] + a < t < C[name] + b and z < -4:
            return "back"
    return "front"
