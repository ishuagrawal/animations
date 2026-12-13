"""Compositing primitives: a camera over layered plates, drawn at their own depth.

Coordinates are the stage's CSS pixels (1502 x 844, origin top-left). The camera says which stage
point sits at the centre of the frame and how far it is zoomed in. A layer's depth k (0 = infinitely
far, 1 = the words) scales how much of the zoom and pan it feels, so a push-in opens up space
between the sky, the nebula, the set and the words.
"""

import math
from functools import lru_cache

import cv2
import numpy as np

W, H, FPS = 1920, 1080, 60
SW, SH = 1502.0, 844.0
S0 = max(W / SW, H / SH)
HOME = (SW / 2, SH / 2)
SNAP = True
VIEW_W, VIEW_H = 1600.0, 1038.0  # the page around the stage, in CSS pixels
STAGE_IN_PAGE = (49.0, 109.0)


def clamp(x, a=0.0, b=1.0):
    return min(b, max(a, x))


def prog(t, a, b):
    return clamp((t - a) / (b - a)) if b != a else float(t >= b)


def lerp(a, b, p):
    return a + (b - a) * p


def smooth(p):
    return p * p * (3 - 2 * p)


def smoother(p):
    return p * p * p * (p * (p * 6 - 15) + 10)


def dsmoother(p):
    return 30 * p * p * (p - 1) * (p - 1)


def out_cubic(p):
    return 1 - (1 - p) ** 3


def in_out_sine(p):
    return 0.5 - 0.5 * math.cos(math.pi * p)


def out_expo(p):
    return 1.0 if p >= 1 else (1 - 2 ** (-10 * p)) / (1 - 2**-10)


def in_out_cubic(p):
    return 4 * p**3 if p < 0.5 else 1 - (-2 * p + 2) ** 3 / 2


class Cam:
    """The stage point at the frame's centre (fx, fy), the zoom z, and how much depth shows (0 = flat)."""

    __slots__ = ("fx", "fy", "z", "depth")

    def __init__(self, fx=HOME[0], fy=HOME[1], z=1.0, depth=1.0):
        self.fx, self.fy, self.z, self.depth = fx, fy, z, depth

    def but(self, **kw):
        c = Cam(self.fx, self.fy, self.z, self.depth)
        for k, v in kw.items():
            setattr(c, k, v)
        return c

    def __repr__(self):
        return f"Cam({self.fx:.1f},{self.fy:.1f},z={self.z:.3f},d={self.depth:.2f})"


def glide(a, b, p):
    """One fluid move: zoom in log space, the focus following the zoom so the move doesn't drift."""
    z = a.z * (b.z / a.z) ** p
    if abs(a.z - b.z) > 1e-4:
        w = (1 / a.z - 1 / z) / (1 / a.z - 1 / b.z)
    else:
        w = p
    return Cam(lerp(a.fx, b.fx, w), lerp(a.fy, b.fy, w), z, lerp(a.depth, b.depth, p))


def layer_view(cam, k):
    """The zoom and focus a layer at depth k sees through this camera."""
    kk = 1 - cam.depth * (1 - k)
    m = 1 + (cam.z - 1) * kk if cam.z >= 1 else cam.z ** kk if kk > 0 else 1.0
    if cam.z < 1:
        # Pulled back past the stage, everything is the flat page.
        m = cam.z
        kk = 1.0
    fx = HOME[0] + (cam.fx - HOME[0]) * kk
    fy = HOME[1] + (cam.fy - HOME[1]) * kk
    return m, fx, fy


# ------------------------------------------------------------------ images


@lru_cache(maxsize=64)
def load(path):
    """A plate as premultiplied float32 RGBA (OpenCV's BGRA order)."""
    im = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if im is None:
        raise FileNotFoundError(path)
    if im.ndim == 2:
        im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGRA)
    elif im.shape[2] == 3:
        im = cv2.cvtColor(im, cv2.COLOR_BGR2BGRA)
    f = im.astype(np.float32) / 255.0
    f[..., :3] *= f[..., 3:4]
    return f


def load_nocache(path):
    return load.__wrapped__(path)


def draw(canvas, src, scale, off, m, fx, fy, dx=0.0, dy=0.0, opacity=1.0, pixel_art=False, blur_x=0.0, replicate=False, n_fixed=None):
    """See _draw. Pixel art enlarged by whole pixels would jump from one enlargement to the next as a
    zoom passes the half-way size between them; there both are drawn and crossfaded."""
    if pixel_art and n_fixed is None and not replicate:
        v = scale * S0 * m
        if v > 1.25:
            lo = int(math.floor(v))
            f = v - lo
            w_hi = min(1.0, max(0.0, (f - 0.3) / 0.4))
            w_hi = w_hi * w_hi * (3 - 2 * w_hi)
            if 0.0 < w_hi < 1.0 and lo >= 1:
                a = np.zeros_like(canvas)
                b = np.zeros_like(canvas)
                _draw(a, src, scale, off, m, fx, fy, dx, dy, 1.0, True, blur_x, replicate, max(1, lo))
                _draw(b, src, scale, off, m, fx, fy, dx, dy, 1.0, True, blur_x, replicate, lo + 1)
                mix_ = (a * (1 - w_hi) + b * w_hi) * opacity
                canvas *= 1 - mix_[..., 3:4]
                canvas += mix_
                return
            n_fixed = lo + 1 if w_hi >= 1.0 else max(1, lo)
    _draw(canvas, src, scale, off, m, fx, fy, dx, dy, opacity, pixel_art, blur_x, replicate, n_fixed)


def _draw(canvas, src, scale, off, m, fx, fy, dx=0.0, dy=0.0, opacity=1.0, pixel_art=False, blur_x=0.0, replicate=False, n_fixed=None):
    """Composites `src` (premultiplied) onto `canvas`.

    A source pixel u covers stage CSS [u * scale + off, (u + 1) * scale + off); the layer sees zoom m
    around (fx, fy) and is nudged by (dx, dy) screen pixels. Pixel art is enlarged by whole pixels
    first, so its dots stay crisp and don't crawl as the zoom changes. `replicate` extends a smooth
    plate (the sky) past its edges.
    """
    if opacity <= 0.002:
        return
    k = S0 * m
    sh, sw = src.shape[:2]
    # The part of the source the frame can see.
    cx0 = fx + (-W / 2 - dx) / k
    cx1 = fx + (W / 2 - dx) / k
    cy0 = fy + (-H / 2 - dy) / k
    cy1 = fy + (H / 2 - dy) / k
    pad = 3 + blur_x / k / scale
    ux0 = int(math.floor((cx0 - off[0]) / scale - pad))
    ux1 = int(math.ceil((cx1 - off[0]) / scale + pad))
    uy0 = int(math.floor((cy0 - off[1]) / scale - 3))
    uy1 = int(math.ceil((cy1 - off[1]) / scale + 3))
    if replicate:
        inner = src[max(0, min(sh - 1, uy0)) : max(1, min(sh, uy1)), max(0, min(sw - 1, ux0)) : max(1, min(sw, ux1))]
        crop = cv2.copyMakeBorder(
            inner, max(0, -uy0), max(0, uy1 - sh), max(0, -ux0), max(0, ux1 - sw), cv2.BORDER_REPLICATE
        )
    else:
        ux0, uy0 = max(0, ux0), max(0, uy0)
        ux1, uy1 = min(sw, ux1), min(sh, uy1)
        if ux1 <= ux0 or uy1 <= uy0:
            return
        crop = src[uy0:uy1, ux0:ux1]
    n = 1
    if pixel_art and scale * k > 1.25:
        n = n_fixed if n_fixed is not None else int(round(scale * k))
        crop = cv2.resize(crop, (crop.shape[1] * n, crop.shape[0] * n), interpolation=cv2.INTER_NEAREST)
    a = scale * k / n
    rx = ry = 1.0
    if a < 0.98:
        nw = max(1, int(round(crop.shape[1] * a)))
        nh = max(1, int(round(crop.shape[0] * a)))
        rx, ry = nw / crop.shape[1], nh / crop.shape[0]
        crop = cv2.resize(crop, (nw, nh), interpolation=cv2.INTER_AREA)
    # Continuous resized x maps to screen X = x * A + B; warpAffine puts pixel centres on integers.
    ax = scale * k / (n * rx)
    ay = scale * k / (n * ry)
    bx = (ux0 * scale + off[0] - fx) * k + W / 2 + dx
    by = (uy0 * scale + off[1] - fy) * k + H / 2 + dy
    tx, ty = 0.5 * ax + bx - 0.5, 0.5 * ay + by - 0.5
    if pixel_art and SNAP and abs(ax - 1) < 0.002 and abs(ay - 1) < 0.002:
        # Whole-pixel art at its own size lands on whole pixels, so it stays equally crisp while it
        # moves instead of pulsing between sharp and soft at fractional offsets.
        ax = ay = 1.0
        tx, ty = round(tx), round(ty)
    x0, y0, x1, y1 = 0, 0, W, H
    if not replicate:
        # Only the part of the frame the picture lands on.
        x0, y0 = max(0, int(math.floor(tx - 0.5 * ax)) - 2), max(0, int(math.floor(ty - 0.5 * ay)) - 2)
        x1 = min(W, int(math.ceil(tx + (crop.shape[1] - 0.5) * ax)) + 3)
        y1 = min(H, int(math.ceil(ty + (crop.shape[0] - 0.5) * ay)) + 3)
        if blur_x >= 1.5:
            x0, x1 = 0, W
        if x1 <= x0 or y1 <= y0:
            return
    M = np.float32([[ax, 0, tx - x0], [0, ay, ty - y0]])
    warped = cv2.warpAffine(crop, M, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR,
                            borderMode=cv2.BORDER_REPLICATE if replicate else cv2.BORDER_CONSTANT)
    if blur_x >= 1.5:
        warped = cv2.blur(warped, (int(round(blur_x)), 1))
    if opacity < 0.999:
        warped *= opacity
    sub = canvas[y0:y1, x0:x1]
    sub *= 1 - warped[..., 3:4]
    sub += warped


def new_canvas(color=(0, 0, 0)):
    c = np.zeros((H, W, 4), np.float32)
    c[..., 0], c[..., 1], c[..., 2] = color[2], color[1], color[0]
    c[..., 3] = 1
    return c


@lru_cache(maxsize=1)
def grain_tile():
    g = cv2.imread(str(GRAIN), cv2.IMREAD_UNCHANGED)  # gray + alpha arrives as BGRA
    g = g.astype(np.float32) / 255
    g[..., :3] *= g[..., 3:4]
    return g


GRAIN = None  # set by the renderer


@lru_cache(maxsize=2)
def grain_frame(strength, size):
    g = grain_tile()
    tile = cv2.resize(g, (size, size), interpolation=cv2.INTER_LINEAR)
    reps = (H // size + 2, W // size + 2, 1)
    return np.ascontiguousarray(np.tile(tile, reps)[:H, :W] * strength)


def draw_grain(canvas, strength=0.14, cam_scale=1.0):
    """The site's film grain: a 48 px tile at 14%, fixed to the frame like grain on film."""
    full = grain_frame(strength, max(8, int(round(48 * S0 * cam_scale))))
    canvas *= 1 - full[..., 3:4]
    canvas += full


def rounded_mask(x, y, w, h, r):
    """Coverage of a rounded rectangle given in screen pixels."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    xx += 0.5
    yy += 0.5
    r = max(0.0, min(r, w / 2, h / 2))
    qx = np.abs(xx - (x + w / 2)) - (w / 2 - r)
    qy = np.abs(yy - (y + h / 2)) - (h / 2 - r)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    return np.clip(0.5 - d, 0, 1)


def draw_rot(canvas, src, scale, off, m, fx, fy, dx=0.0, dy=0.0, rot=0.0, opacity=1.0, pixel_art=False, replicate=False):
    """`draw`, plus a roll of `rot` radians about the frame's centre."""
    if opacity <= 0.002:
        return
    if rot == 0.0:
        return draw(canvas, src, scale, off, m, fx, fy, dx=dx, dy=dy, opacity=opacity, pixel_art=pixel_art, replicate=replicate)
    k = S0 * m
    sh, sw = src.shape[:2]
    c, s_ = math.cos(rot), math.sin(rot)
    C = np.array([W / 2, H / 2])
    # Map the frame's corners back to source pixels to find what's visible.
    corners = np.array([[0, 0], [W, 0], [0, H], [W, H]], float)
    unrot = (corners - C) @ np.array([[c, -s_], [s_, c]]) + C  # R^T applied to rows
    u = ((unrot[:, 0] - W / 2 - dx) / k + fx - off[0]) / scale
    v = ((unrot[:, 1] - H / 2 - dy) / k + fy - off[1]) / scale
    ux0, ux1 = int(math.floor(u.min())) - 3, int(math.ceil(u.max())) + 3
    uy0, uy1 = int(math.floor(v.min())) - 3, int(math.ceil(v.max())) + 3
    if replicate:
        inner = src[max(0, min(sh - 1, uy0)) : max(1, min(sh, uy1)), max(0, min(sw - 1, ux0)) : max(1, min(sw, ux1))]
        crop = cv2.copyMakeBorder(inner, max(0, -uy0), max(0, uy1 - sh), max(0, -ux0), max(0, ux1 - sw), cv2.BORDER_REPLICATE)
    else:
        ux0, uy0 = max(0, ux0), max(0, uy0)
        ux1, uy1 = min(sw, ux1), min(sh, uy1)
        if ux1 <= ux0 or uy1 <= uy0:
            return
        crop = src[uy0:uy1, ux0:ux1]
    if crop.shape[0] * crop.shape[1] == 0:
        return
    n = 1
    if pixel_art and scale * k > 1.25:
        n = int(round(scale * k))
        if crop.shape[0] * crop.shape[1] * n * n > 40_000_000:
            n = max(1, int(math.sqrt(40_000_000 / (crop.shape[0] * crop.shape[1]))))
        crop = cv2.resize(crop, (crop.shape[1] * n, crop.shape[0] * n), interpolation=cv2.INTER_NEAREST)
    a = scale * k / n
    rx = ry = 1.0
    if a < 0.98:
        nw = max(1, int(round(crop.shape[1] * a)))
        nh = max(1, int(round(crop.shape[0] * a)))
        rx, ry = nw / crop.shape[1], nh / crop.shape[0]
        crop = cv2.resize(crop, (nw, nh), interpolation=cv2.INTER_AREA)
    ax = scale * k / (n * rx)
    ay = scale * k / (n * ry)
    B = np.array([(ux0 * scale + off[0] - fx) * k + W / 2 + dx, (uy0 * scale + off[1] - fy) * k + H / 2 + dy])
    R = np.array([[c, -s_], [s_, c]])
    lin = R @ np.diag([ax, ay])
    t = R @ (B - C + 0.5 * np.array([ax, ay])) + C - 0.5
    M = np.float32([[lin[0, 0], lin[0, 1], t[0]], [lin[1, 0], lin[1, 1], t[1]]])
    warped = cv2.warpAffine(crop, M, (W, H), flags=cv2.INTER_LINEAR,
                            borderMode=cv2.BORDER_REPLICATE if replicate else cv2.BORDER_CONSTANT)
    if opacity < 0.999:
        warped *= opacity
    canvas *= 1 - warped[..., 3:4]
    canvas += warped
