"""The rocket as a real (small) 3D model, in the same inks as the cover's sprite.

It's modelled in the sprite's own pixels (17 long, nose along +x), turned in three dimensions (heading,
pitch toward or away from us, roll about its own axis), lit from the film's upper left, quantised to the
sprite's few inks with the site's ordered dither on half-pixel cells, and only then turned to its
heading. So it looks like the sprite side-on, but banks, rolls and points into the picture for real.
"""

import math
from pathlib import Path

import cv2
import numpy as np

from dith import _bayer8, ink

CELL = 0.5  # sprite px per cell
SS = 2  # samples per cell, each way
U0, U1 = -30.0, 19.0  # the picture's extent along the rocket (the flame reaches back)
V0, V1 = -9.0, 9.0
MID = 8.0  # the model's middle, where it's anchored
LENGTH = 17.0
LIGHT = np.array([-0.55, -0.62, 0.56])
LIGHT = LIGHT / np.linalg.norm(LIGHT)

WHITE, LAV, VIO, DEEP = (ink(c) for c in ("#ffffff", "#d9d2ff", "#8f80ff", "#3a1aa6"))
FIN_LIT, NIGHT, CREAM = (ink(c) for c in ("#5a2bff", "#0a0626", "#fff3d6"))
F_OUT, F_MID, F_CORE = (ink(c) for c in ("#ff8a3c", "#ffd25c", "#fffbe0"))

PROFILE = np.array([(1.0, 2.35), (1.6, 2.7), (2.2, 3.0), (11.2, 3.0), (12.6, 2.5), (14.0, 1.6), (15.6, 0.85), (17.0, 0.15)])


def _build():
    """Surface points: position (x, e1, e2 radial), normal, and material (0 hull, 1 fin, 2 window, 3 skirt, 4 engine)."""
    pos, nrm, mat = [], [], []
    xs = np.arange(1.0, 17.0, 0.14)
    r = np.interp(xs, PROFILE[:, 0], PROFILE[:, 1])
    dr = np.gradient(r, xs)
    psi = np.arange(0, 2 * math.pi, 0.13 / 3.0)
    X, P = np.meshgrid(xs, psi, indexing="ij")
    R, D = r[:, None] * np.ones_like(P), dr[:, None] * np.ones_like(P)
    k = 1 / np.sqrt(1 + D * D)
    pos.append(np.c_[X.ravel(), (R * np.sin(P)).ravel(), (R * np.cos(P)).ravel()])
    nrm.append(np.c_[(-D * k).ravel(), (np.sin(P) * k).ravel(), (np.cos(P) * k).ravel()])
    m = np.zeros(X.shape, int)
    m[X < 2.1] = 3
    for c in (0.0, math.pi):
        off = (P - c + math.pi) % (2 * math.pi) - math.pi
        m[(np.abs(X - 9.9) < 1.05) & (np.abs(off * 3.0) < 1.1)] = 2
    mat.append(m.ravel())
    # Four swept fins.
    for j in range(4):
        a = j * math.pi / 2
        for x in np.arange(1.2, 5.6, 0.14):
            top = 5.6 if x < 3.0 else 5.6 - (x - 3.0) * 1.05
            rad = np.arange(2.6, top, 0.14)
            for side in (-1, 1):
                th = 0.16 * side
                e1 = rad * math.sin(a) + th * math.cos(a)
                e2 = rad * math.cos(a) - th * math.sin(a)
                pos.append(np.c_[np.full_like(rad, x), e1, e2])
                nrm.append(np.tile([0.0, side * math.cos(a), -side * math.sin(a)], (len(rad), 1)))
                mat.append(np.full(len(rad), 1))
    # The engine, seen from behind.
    q = np.arange(0.05, 2.35, 0.14)
    Q, P2 = np.meshgrid(q, np.arange(0, 2 * math.pi, 0.09), indexing="ij")
    pos.append(np.c_[np.full(Q.size, 1.0), (Q * np.sin(P2)).ravel(), (Q * np.cos(P2)).ravel()])
    nrm.append(np.tile([-1.0, 0.0, 0.0], (Q.size, 1)))
    mat.append(np.where(Q.ravel() < 1.5, 4, 3))
    return np.vstack(pos), np.vstack(nrm), np.concatenate(mat)


POS, NRM, MAT = _build()
GW_, GH_ = int(round((U1 - U0) / CELL)), int(round((V1 - V0) / CELL))
_TH = np.tile(_bayer8(), (GH_ // 8 + 1, GW_ // 8 + 1))[:GH_, :GW_]


def _noise(a, b):
    return 0.5 + 0.5 * math.sin(a * 12.9898 + b * 78.233 + math.sin(a * 3.1) * 4.0)


def picture(theta, pitch, roll, flame, t):
    """The rocket in its own heading's frame (nose toward +u): premultiplied BGRA, GH_ x GW_ cells.
    `flame` is its length in sprite px."""
    cp, sp = math.cos(pitch), math.sin(pitch)
    cr, sr = math.cos(roll), math.sin(roll)
    e1 = POS[:, 1] * cr + POS[:, 2] * sr
    e2 = -POS[:, 1] * sr + POS[:, 2] * cr
    ax = POS[:, 0] - MID
    u = ax * cp - e2 * sp
    v = e1
    z = ax * sp + e2 * cp
    n1 = NRM[:, 1] * cr + NRM[:, 2] * sr
    n2 = -NRM[:, 1] * sr + NRM[:, 2] * cr
    nu = NRM[:, 0] * cp - n2 * sp
    nv = n1
    nz = NRM[:, 0] * sp + n2 * cp
    # The light, in the heading's frame.
    ct, st = math.cos(theta), math.sin(theta)
    lu, lv, lz = LIGHT[0] * ct + LIGHT[1] * st, -LIGHT[0] * st + LIGHT[1] * ct, LIGHT[2]
    lit = np.clip(nu * lu + nv * lv + nz * lz, -1, 1)
    keep = nz > -0.15
    f = SS / CELL
    W_, H_ = GW_ * SS, GH_ * SS
    iu = ((u + MID - U0) * f).astype(int)
    iv = ((v - V0) * f).astype(int)
    keep &= (iu >= 0) & (iu < W_) & (iv >= 0) & (iv < H_)
    idx = np.flatnonzero(keep)
    idx = idx[np.argsort(z[idx], kind="stable")]
    flat = iv[idx] * W_ + iu[idx]
    L = np.zeros(W_ * H_, np.float32)
    M = np.full(W_ * H_, -1)
    L[flat] = lit[idx]
    M[flat] = MAT[idx]
    L = L.reshape(H_, W_)
    M = M.reshape(H_, W_)
    # Samples -> cells.
    solid = M >= 0
    cov = solid.reshape(GH_, SS, GW_, SS).mean((1, 3))
    tot = np.maximum(solid.reshape(GH_, SS, GW_, SS).sum((1, 3)), 1)
    shade = (L * solid).reshape(GH_, SS, GW_, SS).sum((1, 3)) / tot
    counts = np.stack([(M == k).reshape(GH_, SS, GW_, SS).sum((1, 3)) for k in range(5)], -1)
    kind = counts.argmax(-1)
    body = cov >= 0.5
    rgb = np.zeros((GH_, GW_, 3), np.float32)
    a = np.zeros((GH_, GW_), np.float32)
    flame_cells(rgb, a, pitch, flame, t)
    tone = shade + (_TH - 0.5) * 0.22
    hull = np.where((tone > 0.30)[..., None], WHITE, np.where((tone > -0.22)[..., None], LAV, VIO))
    col = hull
    col = np.where((kind == 3)[..., None], np.where((tone > 0.0)[..., None], CREAM, LAV), col)
    col = np.where((kind == 1)[..., None], np.where((tone > 0.42)[..., None], FIN_LIT, DEEP), col)
    col = np.where((kind == 2)[..., None], DEEP, col)
    col = np.where((kind == 4)[..., None], F_MID if flame > 2 else NIGHT, col)
    # A one-cell night edge, so it reads over bright tiles and planets.
    kern = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)
    edge = cv2.dilate(body.astype(np.uint8), kern).astype(bool) & ~body & (a < 0.5)
    rgb[edge] = NIGHT
    a[edge] = np.maximum(a[edge], 0.8)
    rgb[body] = col[body]
    a[body] = 1
    if pitch < -0.35 and flame > 2:
        # Heading away from us: the engine's glow sits over its tail.
        yy, xx = np.mgrid[0:GH_, 0:GW_]
        cu = (1.0 - MID) * cp + MID - U0
        d = np.hypot((xx + 0.5) * CELL - cu, (yy + 0.5) * CELL + V0)
        rr = 2.2 * min(1.0, (-pitch - 0.35) / 0.5) * (0.9 + 0.1 * _noise(t * 20, 1))
        m = d < rr
        rgb[m] = F_MID
        rgb[d < rr * 0.55] = F_CORE
        a[m] = 1
    out = np.zeros((GH_, GW_, 4), np.float32)
    out[..., :3] = rgb * a[..., None]
    out[..., 3] = a
    return out


def flame_cells(rgb, a, pitch, length, t):
    """A tapering flame behind the engine, flickering, in dithered inks."""
    L = length * (0.25 + 0.75 * math.cos(pitch))
    if L < 0.8:
        return
    cu = (1.0 - MID) * math.cos(pitch) + MID
    xs = (np.arange(GW_) + 0.5) * CELL + U0
    ys = (np.arange(GH_) + 0.5) * CELL + V0
    s = (cu - xs) / L  # 0 at the nozzle, 1 at the tip
    ok = (s > -0.06) & (s < 1.0)
    wob = 0.35 * np.sin(xs * 0.9 + t * 31.0) * np.clip(s, 0, 1)
    half = 2.1 * np.clip(1 - s, 0, 1) ** 0.75 * (1 + 0.16 * np.sin(xs * 1.7 + t * 47.0))
    rel = np.abs(ys[:, None] - wob[None, :]) / np.maximum(half, 1e-3)[None, :]
    inside = (rel < 1) & ok[None, :]
    heat = (1 - np.clip(s, 0, 1))[None, :] * (1 - 0.55 * rel)
    fade = np.clip((1 - s) * 2.2, 0, 1)[None, :]
    on = inside & (fade > _TH * 0.9)
    tone = heat + (_TH - 0.5) * 0.2
    col = np.where((tone > 0.66)[..., None], F_CORE, np.where((tone > 0.34)[..., None], F_MID, F_OUT))
    rgb[on] = col[on]
    a[on] = 1


def draw(canvas, sx, sy, theta, pitch, roll, size, flame, t, stretch=1.0, bright=1.0, cover=None, opacity=1.0):
    """Draws it with its middle at screen (sx, sy), `size` screen px per sprite px."""
    H, W = canvas.shape[:2]
    img = picture(theta, pitch, roll, flame, t)
    if bright < 0.999:
        img = img * np.array([bright, bright, bright, 1], np.float32)
    up = 4
    big = cv2.resize(img, (GW_ * up, GH_ * up), interpolation=cv2.INTER_NEAREST)
    k = CELL * size / up  # screen px per image px
    if k < 0.75:
        f = max(k, 0.02) * 1.15
        nw, nh = max(2, int(round(big.shape[1] * f))), max(2, int(round(big.shape[0] * f)))
        big = cv2.resize(big, (nw, nh), interpolation=cv2.INTER_AREA)
    gx, gy = big.shape[1] / GW_, big.shape[0] / GH_  # image px per cell
    sux, suy = CELL * size / gx * stretch, CELL * size / gy / math.sqrt(stretch)
    cx, cy = (MID - U0) / CELL * gx, -V0 / CELL * gy
    c, s = math.cos(theta), math.sin(theta)
    A = np.array([[c * sux, -s * suy], [s * sux, c * suy]])
    tr = np.array([sx, sy]) - A @ np.array([cx - 0.5, cy - 0.5]) - 0.5
    ih, iw = big.shape[:2]
    cor = np.array([[0, 0], [iw, 0], [0, ih], [iw, ih]], float) @ A.T + tr
    x0, y0 = max(0, int(cor[:, 0].min()) - 2), max(0, int(cor[:, 1].min()) - 2)
    x1, y1 = min(W, int(cor[:, 0].max()) + 3), min(H, int(cor[:, 1].max()) + 3)
    if x1 <= x0 or y1 <= y0:
        return
    M = np.float32([[A[0, 0], A[0, 1], tr[0] - x0], [A[1, 0], A[1, 1], tr[1] - y0]])
    w = cv2.warpAffine(big, M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    if cover is not None:
        w *= (1 - cover[y0:y1, x0:x1])[..., None]
    if opacity < 0.999:
        w *= opacity
    sub = canvas[y0:y1, x0:x1]
    sub *= 1 - w[..., 3:4]
    sub += w


if __name__ == "__main__":
    # A sheet of attitudes, for checking the model.
    c = np.zeros((760, 1400, 4), np.float32)
    c[..., :3] = ink("#1a1240")
    c[..., 3] = 1
    for i, (th, p, r) in enumerate([(0, 0, 0), (0, 0, 0.5), (0, 0, 1.0), (0, 0.6, 0), (0, 1.1, 0.3), (0, -0.6, 0), (0, -1.1, 0.3),
                                    (0.8, 0, 0), (1.57, 0, 0.3), (2.4, 0, 0), (3.14, 0, 0), (-2.2, 0.4, 0.4), (-1.57, 0, 0), (-0.8, -0.4, 0)]):
        draw(c, 130 + (i % 5) * 270, 130 + (i // 5) * 240, th, p, r, 10.6, 14, i * 0.13)
    cv2.imwrite(str(Path(__file__).resolve().parent.parent / "out" / "rocket-sheet.png"), (np.clip(c[..., :3], 0, 1) * 255).astype(np.uint8))
