"""v7's titles: the video's own type, set big in the site's display face and animated here.

Every title is a block of lines. Lines rise word by word out of an invisible slot (the site's own
masked-line idea, much larger and faster), and the hero numbers roll in on per-digit reels. Blocks
leave by rising out of their slots again. The words are set by the browser (capture/type7.mjs, the
site's font at twice the pixels) from the spec below; `python3 render/type7.py` writes the spec.

Positions are screen pixels of the 1920x1080 frame.
"""

import json
import math
import sys
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from comp import H, W, clamp, prog, smooth  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
TYPE = ROOT / "assets" / "v7" / "type"

GOLD, LIME, CYAN, PEACH = "#ffd25c", "#d2ff4d", "#7cf3ff", "#ffb38a"
FG = "#f4f4ff"

# One block per title. A line is a list of (text, colour) runs; "reel" lines roll their digits in.
SPECS = {
    "cover": {"align": "center", "lines": [
        {"size": 96, "runs": [("Your year in ", "#f6f2ff"), ("T3 Code.", LIME)]},
    ]},
    "tokens": {"lines": [
        {"size": 236, "reel": True, "runs": [("442.5B", GOLD)]},
        {"size": 128, "runs": [("tokens.", "#eefcfa")]},
        {"size": 36, "weight": 600, "muted": True, "gap": 34, "runs": [("That's about ", "#eefcfa"), ("14,333", GOLD), (" novels of writing.", "#eefcfa")]},
    ]},
    "threads": {"lines": [
        {"size": 236, "reel": True, "runs": [("2,594", LIME)]},
        {"size": 128, "runs": [("threads.", "#f4f4ff")]},
        {"size": 36, "weight": 600, "muted": True, "gap": 34, "runs": [("5,683", LIME), (" subagents along for the ride.", "#f4f4ff")]},
    ]},
    "places": {"lines": [
        {"size": 150, "runs": [("Work from", "#eefff2")]},
        {"size": 150, "runs": [("anywhere.", LIME)]},
        {"size": 36, "weight": 600, "muted": True, "gap": 38, "runs": [("4", LIME), (" machines. ", "#eefff2"), ("412", LIME), (" threads from your phone.", "#eefff2")]},
    ]},
    "calendar": {"lines": [
        {"size": 200, "reel": True, "runs": [("304", CYAN)], "then": {"size": 112, "runs": [("days in the zone.", "#ffffff")]}},
        {"size": 36, "weight": 600, "muted": True, "gap": 26, "runs": [("An ", "#ffffff"), ("88-day", CYAN), (" streak, peaking ", "#ffffff"), ("Oct 31", CYAN), (".", "#ffffff")]},
    ]},
    "clock": {"lines": [
        {"size": 190, "runs": [("Night", GOLD)]},
        {"size": 190, "runs": [("owl", "#fff0fa")]},
        {"size": 36, "weight": 600, "muted": True, "gap": 38, "runs": [("Peak hour ", "#fff0fa"), ("11 PM", GOLD), (". ", "#fff0fa"), ("35%", GOLD), (" after dark.", "#fff0fa")]},
    ]},
    "models": {"lines": [
        {"size": 112, "runs": [("Top model", "#eefcfc")]},
        {"size": 190, "runs": [("Opus 5.5", GOLD)]},
        {"size": 36, "weight": 600, "muted": True, "gap": 38, "runs": [("41%", GOLD), (" of your tokens. ", "#eefcfc"), ("9", GOLD), (" models tried.", "#eefcfc")]},
    ]},
    "money": {"lines": [
        {"size": 196, "reel": True, "runs": [("$203,482", PEACH)]},
        {"size": 128, "runs": [("in tokens.", "#fff4f2")]},
        {"size": 36, "weight": 600, "muted": True, "gap": 34, "runs": [("Caching saved another ", "#fff4f2"), ("$1,247,380", PEACH), (".", "#fff4f2")]},
    ]},
    "shipped": {"lines": [
        {"size": 236, "reel": True, "runs": [("1,034", CYAN)]},
        {"size": 128, "runs": [("PRs merged.", "#ffffff")]},
        {"size": 36, "weight": 600, "muted": True, "gap": 34, "runs": [("+492.2K", CYAN), (" lines in, ", "#ffffff"), ("−373.7K", "#b4a4ff"), (" out.", "#ffffff")]},
    ]},
    "question": {"lines": [
        {"size": 150, "runs": [("What kind of", "#fff0fa")]},
        {"size": 150, "runs": [("dev were you?", GOLD)]},
    ]},
    "persona": {"lines": [
        {"size": 128, "runs": [("You're the", "#fff0fa")]},
        {"size": 176, "runs": [("Orchestrator", GOLD)]},
        {"size": 36, "weight": 600, "muted": True, "gap": 38, "runs": [("72%", GOLD), (" of your threads handed work to subagents.", "#fff0fa")]},
    ]},
    "wrap": {"align": "center", "lines": [
        {"size": 168, "runs": [("That's a ", "#f4f4ff"), ("wrap.", LIME)]},
    ]},
    "seeyou": {"align": "center", "lines": [
        {"size": 76, "weight": 800, "runs": [("See you in ", "#f4f4ff"), ("2027", LIME), (".", LIME)]},
    ]},
    "end": {"align": "center", "lines": [
        {"size": 120, "runs": [("What's ", "#f6f2ff"), ("your year?", LIME)]},
    ]},
}

# The year at a glance, round the ring in the summary's overview, and the card's four figures.
LABELS = {
    "tokens": [("442.5B", GOLD), (" tokens", FG)],
    "threads": [("2,594", LIME), (" threads", FG)],
    "places": [("4", LIME), (" machines", FG)],
    "calendar": [("304", CYAN), (" days", FG)],
    "clock": [("11 PM", GOLD), (" peak", FG)],
    "models": [("Opus 5.5", GOLD)],
    "money": [("$203,482", PEACH)],
    "shipped": [("1,034", CYAN), (" PRs", FG)],
    "persona": [("Orchestrator", GOLD)],
}
for _k, _runs in LABELS.items():
    SPECS[f"lab-{_k}"] = {"lines": [{"size": 44, "weight": 800, "runs": _runs}]}
CHIPS = {"spend": "$203,482", "tokens": "442.5B", "days": "304", "model": "Opus 5.5"}
for _k, _text in CHIPS.items():
    SPECS[f"chip-{_k}"] = {"lines": [{"size": 42, "weight": 800, "runs": [(_text, LIME)]}]}

# The personas' names, under the coin.
NAMES = {"nightowl": "Night Owl", "polyglot": "Polyglot", "remote": "Remote Operator", "shipper": "Shipper", "minmaxer": "Min-Maxer",
         "orchestrator": "Orchestrator"}
for _k, _text in NAMES.items():
    SPECS[f"name-{_k}"] = {"align": "center", "lines": [{"size": 56, "weight": 800, "runs": [(_text, GOLD)]}]}

# Where each block's top-left sits (centred blocks: its top centre), in frame pixels.
PLACE = {
    "cover": (960, 802),
    "tokens": (118, 236),
    "threads": (118, 236),
    "places": (118, 270),
    "calendar": (118, 92),
    "clock": (118, 250),
    "models": (118, 268),
    "money": (118, 250),
    "shipped": (118, 214),
    "question": (118, 300),
    "persona": (118, 270),
    "wrap": (960, 448),
    "seeyou": (960, 918),
    "end": (960, 688),
}


def write_spec():
    out = {}
    for key, spec in SPECS.items():
        lines = []
        for line in spec["lines"]:
            lines.append({k: v for k, v in line.items() if k != "then"})
            if "then" in line:
                lines[-1]["then"] = line["then"]
        out[key] = {"lines": lines}
    (ROOT / "assets" / "v7").mkdir(parents=True, exist_ok=True)
    (ROOT / "assets" / "v7" / "type-spec.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))


# ------------------------------------------------------------------ loading the set type


@lru_cache(maxsize=1)
def metrics():
    return json.loads((TYPE / "metrics.json").read_text())


@lru_cache(maxsize=512)
def glyph(path):
    """A set word or character: premultiplied BGRA at 2x and its padding (CSS px)."""
    im = cv2.imread(str(TYPE / path), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    im[..., :3] *= im[..., 3:4]
    return im


@lru_cache(maxsize=64)
def layout(key):
    """The block's pieces relative to its anchor: lines with their slot boxes and pieces."""
    m = metrics()[key]
    spec = SPECS[key]
    y = 0.0
    lines = []
    width = 0.0
    for li, line in enumerate(m["lines"]):
        gap = spec["lines"][li].get("gap", 0) if li < len(spec["lines"]) else 0
        y += gap
        lines.append({"y": y, "h": line["h"], "w": line["w"], "pieces": line["pieces"], "reel": line.get("reel", False),
                      "size": line["size"], "muted": spec["lines"][li].get("muted", False), "digits": line.get("digits")})
        width = max(width, line["w"])
        y += line["h"] * 0.98 + line["size"] * 0.05
    return lines, width, y


# ------------------------------------------------------------------ drawing


def blit(canvas, img, x, y, opacity=1.0, clip=None):
    """Draws a 2x premultiplied image with its top-left at screen (x, y), at half size, clipped to
    clip = (x0, y0, x1, y1) in screen pixels."""
    if opacity <= 0.003:
        return
    h, w = img.shape[:2]
    M = np.float32([[0.5, 0, x + 0.25 - 0.5 + 0.0], [0, 0.5, y + 0.25 - 0.5]])
    # Destination window.
    X0, Y0 = int(math.floor(x)) - 1, int(math.floor(y)) - 1
    X1, Y1 = int(math.ceil(x + w / 2)) + 2, int(math.ceil(y + h / 2)) + 2
    if clip is not None:
        X0, Y0 = max(X0, int(math.floor(clip[0]))), max(Y0, int(math.floor(clip[1])))
        X1, Y1 = min(X1, int(math.ceil(clip[2]))), min(Y1, int(math.ceil(clip[3])))
    X0, Y0, X1, Y1 = max(0, X0), max(0, Y0), min(W, X1), min(H, Y1)
    if X1 <= X0 or Y1 <= Y0:
        return
    M[0, 2] -= X0
    M[1, 2] -= Y0
    small = img
    # Area-average down to 1x first for clean edges, then place at the sub-pixel offset.
    small = cv2.resize(img, (max(1, w // 2), max(1, h // 2)), interpolation=cv2.INTER_AREA)
    M = np.float32([[1, 0, x - X0], [0, 1, y - Y0]])
    warped = cv2.warpAffine(small, M, (X1 - X0, Y1 - Y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    if clip is not None:
        cx0, cy0, cx1, cy1 = clip
        yy = np.arange(Y0, Y1, dtype=np.float32)[:, None] + 0.5
        xx = np.arange(X0, X1, dtype=np.float32)[None, :] + 0.5
        cov = np.clip(yy - cy0 + 0.5, 0, 1) * np.clip(cy1 - yy + 0.5, 0, 1) * np.clip(xx - cx0 + 0.5, 0, 1) * np.clip(cx1 - xx + 0.5, 0, 1)
        warped *= cov[..., None]
    if opacity < 0.999:
        warped *= opacity
    sub = canvas[Y0:Y1, X0:X1]
    sub *= 1 - warped[..., 3:4]
    sub += warped


def out_expo(p):
    return 1.0 if p >= 1 else (1 - 2 ** (-10 * p)) / (1 - 2**-10)


def in_cubic(p):
    return p * p * p


def draw_block(canvas, key, t, t_in, t_out=None, shift=(0.0, 0.0), alpha=1.0):
    """Draws title `key`: words rising into their slots from t_in (lines a beat apart), leaving the
    same way from t_out."""
    if t < t_in - 0.05:
        return
    if t_out is not None and t > t_out + 1.2:
        return
    lines, width, height = layout(key)
    ax, ay = PLACE[key]
    if SPECS[key].get("align") == "center":
        ax -= width / 2
    ax += shift[0]
    ay += shift[1]
    centred = SPECS[key].get("align") == "center"
    for li, line in enumerate(lines):
        y0 = ay + line["y"]
        lx = ax + ((width - line["w"]) / 2 if centred else 0.0)
        slot = (lx - 40, y0 - line["size"] * 0.06, lx + line["w"] + 80, y0 + line["h"] + line["size"] * 0.14)
        rise = line["h"] * 1.08
        op_line = alpha * (0.72 if line["muted"] else 1.0)
        for pi, pc in enumerate(line["pieces"]):
            t_word = t_in + 0.13 * li + 0.055 * pc.get("word", pi)
            p = prog(t, t_word, t_word + 0.75)
            if p <= 0:
                continue
            dy = rise * (1 - out_expo(p))
            if t_out is not None:
                q = prog(t, t_out + 0.08 * li + 0.03 * pc.get("word", pi), t_out + 0.08 * li + 0.03 * pc.get("word", pi) + 0.42)
                dy -= rise * in_cubic(q) * 1.05
                if q >= 1:
                    continue
            op = op_line * min(1.0, p * 4)
            px, py = lx + pc["x"], y0 + pc["y"]
            if pc.get("digit") is not None and line["reel"]:
                # A reel shows exactly one digit's height: from the digits' tops to their baseline.
                em = line["size"]
                band = (slot[0], y0 + 0.07 * em, slot[2], y0 + 0.86 * em)
                draw_reel(canvas, key, line, pc, t, t_word, px, py + dy, band, op)
            else:
                blit(canvas, glyph(pc["file"]), px, py + dy, op, clip=slot)


def draw_reel(canvas, key, line, pc, t, t0, x, y, slot, op):
    """One digit column of a hero number, spinning down to its digit with a little motion blur."""
    digits = line["digits"]
    target = int(pc["digit"])
    n = sum(1 for q in line["pieces"] if q.get("digit") is not None)
    k = pc["index"]
    start = t0 + 0.06 * k
    dur = 0.95 + 0.07 * (n - k)
    p = prog(t, start, start + dur)
    turns = 1 + (k % 2)
    total = target + 10 * turns
    e = 1 - (1 - p) ** 3.4
    v = total * e
    speed = total * 3.4 * (1 - p) ** 2.4 / dur
    cell = line["size"] * 1.02
    if p >= 1:
        blit(canvas, glyph(digits[str(target)]), x, y, op, clip=slot)
        return
    samples = 1 if speed < 4 else 3 if speed < 14 else 5
    for s in range(samples):
        vv = v - (s / max(1, samples - 1) - 0.5) * min(0.5, speed / 60) if samples > 1 else v
        base = math.floor(vv)
        frac = vv - base
        for off in (0, 1):
            d = int((base + off) % 10)
            img = glyph(digits[str(d)])
            yy = y + (off - frac) * cell
            if yy > slot[3] or yy + cell < slot[1]:
                continue
            blit(canvas, img, x, yy, op / samples, clip=slot)


if __name__ == "__main__":
    write_spec()
    print(ROOT / "assets" / "v7" / "type-spec.json")
