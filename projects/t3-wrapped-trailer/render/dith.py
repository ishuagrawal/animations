"""Draws new objects in Wrapped's own medium: an 8x8 Bayer ordered dither on a coarse pixel grid
(3 output pixels per dither pixel), a few flat inks per object, a night keyline around solid bodies.

Objects are described in stage CSS pixels and rasterised in screen space every frame, like a
pixel-art game camera: zooming in shows more detail at the same dither size, never bigger blocks.
"""

import math
from functools import lru_cache

import cv2
import numpy as np

from comp import H, S0, W

GRID = 3
GW, GH = W // GRID, H // GRID


def _bayer8():
    m = np.array([[0]])
    while m.shape[0] < 8:
        n = m.shape[0]
        m = np.block([[4 * m, 4 * m + 2], [4 * m + 3, 4 * m + 1]])
    return ((m + 0.5) / 64).astype(np.float32)


TH = np.tile(_bayer8(), (GH // 8 + 1, GW // 8 + 1))[:GH, :GW]


def ink(hexcode):
    """'#rrggbb' -> float BGR (OpenCV order), 0..1."""
    h = hexcode.lstrip("#")
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    return np.array([b, g, r], np.float32) / 255


def mix(a, b, t):
    return a + (b - a) * t


# ------------------------------------------------------------------ noise


def _hash3(x, y, z):
    h = (x.astype(np.int64) * 73856093) ^ (y.astype(np.int64) * 19349663) ^ (z.astype(np.int64) * 83492791)
    h = (h ^ (h >> 13)) * 0x5BD1E995
    h = h ^ (h >> 15)
    return (h & 0xFFFF).astype(np.float32) / 65535.0


def noise3(x, y, z):
    """Smooth value noise in [0, 1] (trilinear, smoothstep weights)."""
    xi, yi, zi = np.floor(x), np.floor(y), np.floor(z)
    tx, ty, tz = x - xi, y - yi, z - zi
    ux, uy, uz = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty), tz * tz * (3 - 2 * tz)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (ux if dx else 1 - ux) * (uy if dy else 1 - uy) * (uz if dz else 1 - uz)
                out = out + w * _hash3(xi + dx, yi + dy, zi + dz)
    return out


def fbm3(x, y, z, octaves=3):
    v, a, f, norm = 0, 1.0, 1.0, 0
    for _ in range(octaves):
        v = v + a * noise3(x * f, y * f, z * f)
        norm += a
        a *= 0.5
        f *= 2.03
    return v / norm


# ------------------------------------------------------------------ the painter


class Px:
    """A screen-space pixel grid looking at the stage through the camera (`view` = m, fx, fy)."""

    def __init__(self, view, rot=0.0, sk=(0.0, 0.0)):
        m, fx, fy = view[0], view[1], view[2]
        self.k = S0 * m  # screen pixels per stage pixel
        sx = (np.arange(GW, dtype=np.float32) + 0.5) * GRID - W / 2 - sk[0]
        sy = (np.arange(GH, dtype=np.float32) + 0.5) * GRID - H / 2 - sk[1]
        SX, SY = np.meshgrid(sx, sy)
        if rot:
            c, s = math.cos(-rot), math.sin(-rot)
            SX, SY = c * SX - s * SY, s * SX + c * SY
        self.X = fx + SX / self.k
        self.Y = fy + SY / self.k
        self.cell = GRID / self.k  # stage pixels per dither pixel
        self.rgb = np.zeros((GH, GW, 3), np.float32)
        self.a = np.zeros((GH, GW), np.float32)

    def put(self, mask, color, alpha=1.0):
        if mask is None or not np.any(mask):
            return
        if np.ndim(color) == 1:
            self.rgb[mask] = color
        else:
            self.rgb[mask] = color[mask]
        self.a[mask] = alpha if np.ndim(alpha) == 0 else alpha[mask]

    def keyline(self, solid, color, width=1):
        k = np.ones((3, 3), np.uint8)
        k[0, 0] = k[0, 2] = k[2, 0] = k[2, 2] = 0
        grown = cv2.dilate(solid.astype(np.uint8), k, iterations=width).astype(bool)
        self.put(grown & ~solid, color)

    def composite(self, canvas, opacity=1.0):
        if opacity <= 0.002:
            return
        rows = np.flatnonzero(self.a.any(1))
        if len(rows) == 0:
            return
        cols = np.flatnonzero(self.a.any(0))
        y0, y1, x0, x1 = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
        a = np.repeat(np.repeat(self.a[y0:y1, x0:x1], GRID, 0), GRID, 1)[..., None] * opacity
        rgb = np.repeat(np.repeat(self.rgb[y0:y1, x0:x1], GRID, 0), GRID, 1)
        sub = canvas[y0 * GRID : y1 * GRID, x0 * GRID : x1 * GRID]
        sub[..., :3] = sub[..., :3] * (1 - a) + rgb * a
        sub[..., 3:4] = sub[..., 3:4] * (1 - a) + a


def steps(value, low, mid, high):
    """Three flat tones with a narrow dithered seam (the site's `steps`)."""
    t = value + (TH - 0.5) * 0.08
    out = np.where((t > 0.66)[..., None], high, np.where((t > 0.33)[..., None], mid, low))
    return out


def ball(px, cx, cy, r, light=(-0.55, -0.6)):
    """A lit sphere: inside mask, lit value, and the view-space normal."""
    dx = (px.X - cx) / r
    dy = (px.Y - cy) / r
    reach = dx * dx + dy * dy
    inside = reach <= 1
    nz = np.sqrt(np.clip(1 - reach, 0, 1))
    lx, ly = light
    lz = math.sqrt(max(0.0, 1 - lx * lx - ly * ly))
    lit = np.clip(0.06 + (dx * lx + dy * ly + nz * lz) * 0.98, 0, 1)
    return inside, lit, dx, dy, nz


def spin(nx, ny, nz, turn, tilt=0.0):
    """Object-space coordinates of a sphere turned `turn` radians about its (tilted) axis."""
    ct, st = math.cos(tilt), math.sin(tilt)
    y1 = ny * ct - nz * st
    z1 = ny * st + nz * ct
    c, s = math.cos(turn), math.sin(turn)
    return nx * c + z1 * s, y1, -nx * s + z1 * c


def glow(px, d, r0, r1, power=1.6):
    """A dithered falloff from r0 (full) to r1 (none): True where it lights."""
    v = np.clip(1 - (d - r0) / max(1e-6, r1 - r0), 0, 1) ** power
    return (v > TH) & (d >= r0)


def seg_dist(px, pts):
    """Distance (stage px) from every pixel to a polyline, and the curve parameter (0..1) nearest."""
    pts = np.asarray(pts, np.float32)
    best = np.full(px.X.shape, 1e9, np.float32)
    along = np.zeros(px.X.shape, np.float32)
    seglen = np.hypot(*np.diff(pts, axis=0).T)
    cum = np.r_[0, np.cumsum(seglen)]
    total = max(cum[-1], 1e-6)
    for i in range(len(pts) - 1):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        vx, vy = bx - ax, by - ay
        l2 = vx * vx + vy * vy or 1.0
        t = np.clip(((px.X - ax) * vx + (px.Y - ay) * vy) / l2, 0, 1)
        d = np.hypot(px.X - (ax + vx * t), px.Y - (ay + vy * t))
        closer = d < best
        best = np.where(closer, d, best)
        along = np.where(closer, (cum[i] + t * seglen[i]) / total, along)
    return best, along


def bezier(p0, p1, p2, n=24):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2 = (np.array(p, np.float32) for p in (p0, p1, p2))
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t * t * p2


def sparkle(px, cx, cy, size, color):
    """A four-point star glint, `size` stage px tall, drawn in whole dither pixels."""
    dx = np.abs(px.X - cx) / px.cell
    dy = np.abs(px.Y - cy) / px.cell
    arm = size / px.cell / 2
    m = ((dx < 0.75) & (dy <= arm)) | ((dy < 0.75) & (dx <= arm)) | ((dx < 1.5) & (dy < 1.5))
    px.put(m, color)


# ------------------------------------------------------------------ the site's pieces as objects


@lru_cache(maxsize=256)
def piece(path):
    """A captured piece (stage-sized, DPR 2) cropped to its ink: premultiplied BGRA and its origin."""
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    a = im[..., 3]
    ys, xs = np.where(a > 0)
    if len(xs) == 0:
        return np.zeros((2, 2, 4), np.float32), (0.0, 0.0)
    y0, y1, x0, x1 = max(0, ys.min() - 2), min(im.shape[0], ys.max() + 3), max(0, xs.min() - 2), min(im.shape[1], xs.max() + 3)
    crop = im[y0:y1, x0:x1].astype(np.float32) / 255
    crop[..., :3] *= crop[..., 3:4]
    return crop, (x0 / 2.0, y0 / 2.0)


def place(canvas, img, origin, view, rot=0.0, sk=(0, 0), anchor=None, scale=1.0, angle=0.0, shift=(0.0, 0.0),
          opacity=1.0, src_scale=0.5, squash=1.0, pixel_art=False):
    """Draws an image whose pixel (0,0) sits at stage `origin` (src_scale stage px per image px),
    grown by `scale` and turned by `angle` about `anchor`, moved by `shift`, seen through `view`.
    `squash` narrows it horizontally about the anchor (a card turning edge-on). Pixel art is
    enlarged by whole pixels first, so its dots stay square and sharp."""
    if opacity <= 0.002:
        return
    m, fx, fy = view[0], view[1], view[2]
    k = S0 * m
    h, w = img.shape[:2]
    if anchor is None:
        anchor = (origin[0] + w * src_scale / 2, origin[1] + h * src_scale / 2)
    ax, ay = anchor
    # image px -> stage: p = origin + u * src_scale
    # piece transform about anchor: p' = A + R S (p - A) + shift
    ca, sa = math.cos(angle), math.sin(angle)
    R = np.array([[ca, -sa], [sa, ca]], np.float64) @ np.diag([scale * squash, scale])
    L = R * src_scale  # image px -> stage, linear part
    t = np.array([ax, ay]) + R @ (np.array(origin) - np.array([ax, ay])) + np.array(shift)
    # stage -> screen (with roll about the centre and shake)
    cr, sr = math.cos(rot), math.sin(rot)
    Rr = np.array([[cr, -sr], [sr, cr]])
    lin = Rr @ (L * k)
    trans = Rr @ ((t - np.array([fx, fy])) * k) + np.array([W / 2 + sk[0], H / 2 + sk[1]])
    sx = math.hypot(lin[0, 0], lin[1, 0])
    sy = math.hypot(lin[0, 1], lin[1, 1])
    pre = 1.0
    if pixel_art and max(sx, sy) > 1.25:
        n = int(round(max(sx, sy)))
        img = cv2.resize(img, (w * n, h * n), interpolation=cv2.INTER_NEAREST)
        lin = lin / n
    elif max(sx, sy) < 0.75:
        pre = max(sx, sy) / 0.9
        nw, nh = max(1, int(round(w * pre))), max(1, int(round(h * pre)))
        img = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_AREA)
        lin = lin @ np.diag([w / nw, h / nh])
    # warpAffine: integer pixel centres; continuous mapping X = lin @ u + trans
    M = np.zeros((2, 3), np.float64)
    M[:, :2] = lin
    M[:, 2] = trans + lin @ np.array([0.5, 0.5]) - 0.5
    ih, iw = img.shape[:2]
    corners = np.array([[0, 0], [iw, 0], [0, ih], [iw, ih]], np.float64) - 0.5
    dst = corners @ M[:, :2].T + M[:, 2]
    x0, y0 = max(0, int(math.floor(dst[:, 0].min())) - 2), max(0, int(math.floor(dst[:, 1].min())) - 2)
    x1, y1 = min(W, int(math.ceil(dst[:, 0].max())) + 3), min(H, int(math.ceil(dst[:, 1].max())) + 3)
    if x1 <= x0 or y1 <= y0:
        return
    M[:, 2] -= (x0, y0)
    warped = cv2.warpAffine(img, M.astype(np.float32), (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    if opacity < 0.999:
        warped *= opacity
    sub = canvas[y0:y1, x0:x1]
    sub *= 1 - warped[..., 3:4]
    sub += warped
