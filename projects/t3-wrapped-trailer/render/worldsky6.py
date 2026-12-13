"""v6's space between the places: one continuous nebula band along the year's ring and a deep star
field, for when the camera is far enough back to see several places at once (the overview, the rise
and the dive). Each place's own sky and clouds still rule up close; this fills everything between
them in the same medium (clouds quantised to a few inks with the site's ordered dither).

The texture is built once (assets/v6/world-sky.png) in "sky plane" coordinates: the plane sits
behind the places (as v6.draw_sky's colour field does), Q = C + (P - C) / (1 + SKY_DELTA).
"""

import math
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

import dith
import motion

ROOT = Path(__file__).resolve().parent.parent
TEX = ROOT / "assets" / "v6" / "world-sky.png"
TEXEL = 13.0  # sky-plane units per texel
HALF = 10000.0


def palette(src):
    """A place's inks: its sky, and its nebula's veil, glow and core."""
    sky = cv2.imread(str(motion.plate(src, "sky.png")), cv2.IMREAD_COLOR).reshape(-1, 3).astype(np.float32) / 255
    sky_c = np.percentile(sky, 50, axis=0)
    out = [sky_c]
    for layer in ("veil", "bright"):
        im = motion.feathered(src, layer)
        a = im[..., 3]
        cols = im[a > 0.6][:, :3] / np.maximum(im[a > 0.6][:, 3:4], 1e-3)
        if len(cols) == 0:
            out.append(sky_c * 2)
            continue
        lum = cols @ np.array([0.11, 0.59, 0.3], np.float32)
        out.append(cols[lum <= np.percentile(lum, 60)].mean(0))
        if layer == "bright":
            out.append(cols[lum >= np.percentile(lum, 90)].mean(0))
    return np.stack(out)  # sky, veil, bright, core


def build(centre, places, srcs, ring_r, sky_delta):
    n = int(2 * HALF / TEXEL)
    ys, xs = np.mgrid[0:n, 0:n].astype(np.float32)
    Qx = centre[0] - HALF + (xs + 0.5) * TEXEL
    Qy = centre[1] - HALF + (ys + 0.5) * TEXEL
    # Back to world units for the layout (distance to places and to the ring).
    Px = centre[0] + (Qx - centre[0]) * (1 + sky_delta)
    Py = centre[1] + (Qy - centre[1]) * (1 + sky_delta)
    pals = [palette(s) for s in srcs]
    W = []
    for p in places:
        W.append(np.exp(-((Px - p[0]) ** 2 + (Py - p[1]) ** 2) / (2 * 3000.0**2)))
    W = np.stack(W)
    Wn = W / np.maximum(W.sum(0), 1e-9)
    pal = np.tensordot(Wn, np.stack(pals), axes=(0, 0))  # (n, n, 4, 3)
    # Clouds: domain-warped noise, densest along the ring (the year's path), thinning to its centre.
    s = 1 / 2600.0
    qx = dith.fbm3(Px * s, Py * s, np.full_like(Px, 0.3), 4)
    qy = dith.fbm3(Px * s + 5.2, Py * s + 1.3, np.full_like(Px, 0.7), 4)
    dens = dith.fbm3(Px * s * 1.7 + 3.0 * qx, Py * s * 1.7 + 3.0 * qy, np.full_like(Px, 1.9), 6)
    rr = np.hypot(Px - centre[0], Py - centre[1])
    band = np.exp(-(((rr - ring_r) / 2600.0) ** 2)) * 0.9 + 0.22 * np.exp(-((rr / 2600.0) ** 2))
    cloud = np.clip((dens - 0.42) / 0.3, 0, 1) * band
    fine = dith.fbm3(Px / 700.0 + 9, Py / 700.0 + 2, np.full_like(Px, 2.5), 4)
    cloud = np.clip(cloud * (0.75 + 0.5 * fine), 0, 1)
    # Dust: dark filaments across the bright parts.
    dust = dith.fbm3(Px / 1500.0 + 1.1, Py / 1500.0 + 7.7, np.full_like(Px, 3.3), 5)
    lane = np.exp(-(((dust - 0.5) / 0.035) ** 2)) * np.clip(cloud * 1.6, 0, 1)
    v = np.clip(cloud - 0.55 * lane, 0, 1)
    th = np.tile(dith._bayer8(), (n // 8 + 1, n // 8 + 1))[:n, :n]
    # The site's medium: a few inks, chosen with an ordered dither.
    level = np.clip(np.floor(v * 3.2 + th * 0.95), 0, 3).astype(int)
    sky, veil, bright, core = pal[..., 0, :], pal[..., 1, :], pal[..., 2, :], pal[..., 3, :]
    col = np.where((level == 0)[..., None], sky * 0.85,
                   np.where((level == 1)[..., None], veil * 0.75, np.where((level == 2)[..., None], bright * 0.8, core * 0.85)))
    # Far from the ring and its centre, space is darker.
    fade = np.clip(band * 1.4 + 0.25, 0, 1)
    col = col * fade[..., None] + np.array([0.035, 0.015, 0.02], np.float32) * (1 - fade[..., None])
    img = (np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)
    TEX.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(TEX), img)
    return img


@lru_cache(maxsize=1)
def texture():
    im = cv2.imread(str(TEX), cv2.IMREAD_COLOR).astype(np.float32) / 255
    out = np.ones(im.shape[:2] + (4,), np.float32)
    out[..., :3] = im
    return out
