"""Draws the demo projects' own icons as stencils. The tile prints an icon as a patch of denser
dots about 46 pixels wide, taking its shape from the image's transparency, so alpha here is ink.

    python3 make-icons.py <photo.png> <subject-mask.png>
"""

import base64
import io
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
(HERE.parent / "out").mkdir(exist_ok=True)
INK = 228  # under 230, so the tile reads alpha as the artwork instead of looking for a backing


def stencil_portrait(photo, mask):
    image = Image.open(photo).convert("L").resize((400, 400))
    subject = Image.open(mask).convert("L").resize((400, 400))
    soft = np.asarray(image.filter(ImageFilter.GaussianBlur(1.6)), dtype=float)
    inside = np.asarray(subject) > 127

    ink = np.zeros((400, 400), dtype=float)
    ink[(soft < 78) & inside] = 1.0  # hair and shirt
    ink[(soft >= 78) & (soft < 112) & inside] = 0.55  # their lit parts and deep shadow

    # A rim around the whole figure, so the face keeps its shape where the skin is left blank.
    grown = np.asarray(subject.filter(ImageFilter.MaxFilter(3))) > 127
    shrunk = np.asarray(subject.filter(ImageFilter.MinFilter(13))) > 127
    ink[grown & ~shrunk] = 1.0

    drawn = Image.fromarray((ink * 255).astype(np.uint8))
    pen = ImageDraw.Draw(drawn)
    # The features that make the face, thickened to survive at this size.
    pen.line([(147, 166), (170, 158), (197, 168)], fill=255, width=11)  # left brow
    pen.line([(229, 164), (252, 154), (279, 158)], fill=255, width=11)  # right brow
    pen.ellipse((154, 168, 193, 189), fill=255)
    pen.ellipse((235, 163, 274, 184), fill=255)
    pen.line([(208, 185), (200, 218), (212, 226), (228, 222)], fill=170, width=8)  # nose
    pen.line([(193, 258), (222, 250), (238, 254)], fill=255, width=13)  # mouth
    pen.line([(202, 272), (226, 274)], fill=140, width=7)
    # The cigarette: cleared around, then drawn solid, with its smoke.
    pen.line([(238, 254), (350, 276)], fill=0, width=46)
    pen.line([(232, 252), (350, 276)], fill=255, width=22)
    pen.line([(358, 258), (346, 234), (370, 208), (350, 180), (368, 152)], fill=255, width=14, joint="curve")

    alpha = np.asarray(drawn, dtype=float) / 255 * INK
    figure = Image.fromarray(alpha.astype(np.uint8)).crop((54, 4, 380, 332))
    # The tile fades its top under the title and crops the lower right, so keep clear of both.
    canvas = Image.new("L", (380, 380), 0)
    canvas.paste(figure.resize((319, 321), Image.LANCZOS), (6, 0))
    out = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    out.putalpha(canvas)
    return out


def traced_face(photo):
    """Traced over the close-up, in the photo's own pixels, so the features keep their places: his
    hairline, frames, squint, smile lines and grin. Shading comes from the photo itself.
    Solid ink prints dark and the half tone prints as the tile's lighter shade."""
    scale = 10
    source = Image.open(photo).convert("L")
    width, height = source.size
    big = source.resize((width * scale, height * scale), Image.BICUBIC).filter(ImageFilter.GaussianBlur(11))
    image = Image.new("L", big.size, 0)
    pen = ImageDraw.Draw(image)
    solid, half, clear = 255, 130, 0

    def curve(points, closed=False):
        pts = list(points)
        pts = [pts[-1], *pts, pts[0], pts[1]] if closed else [pts[0], *pts, pts[-1]]
        out = []
        for i in range(1, len(pts) - 2):
            p0, p1, p2, p3 = (np.array(pts[i + k], dtype=float) for k in (-1, 0, 1, 2))
            for t in np.linspace(0, 1, 16):
                v = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t**2 + (3 * p1 - p0 - 3 * p2 + p3) * t**3)
                out.append((v[0] * scale, v[1] * scale))
        return out

    def stroke(points, width, tone=solid):
        line = curve(points)
        # Solid lines are heavied so each fills at least a whole dot on the tile.
        r = width * scale / 2 * (1.5 if tone == solid else 1.0)
        for (x0, y0), (x1, y1) in zip(line, line[1:]):
            for t in np.linspace(0, 1, max(2, int(np.hypot(x1 - x0, y1 - y0) / 3))):
                x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                pen.ellipse((x - r, y - r, x + r, y + r), fill=tone)

    def shape(points, tone=solid):
        pen.polygon(curve(points, closed=True), fill=tone)

    face = [(17, 56), (17, 72), (19, 86), (23, 99), (28, 109), (35, 119), (43, 128), (52, 133), (63, 130), (74, 121), (83, 108), (88, 94), (90, 78), (87, 64), (82, 48), (72, 32), (60, 23), (46, 30), (30, 28), (20, 40)]

    # Suit, then the shirt collar left white against it.
    shape([(0, 124), (16, 118), (30, 119), (37, 130), (40, 137), (0, 137)])
    shape([(101, 114), (90, 108), (87, 122), (79, 137), (101, 137)])

    # Skin is a half tone, so the head reads as a head; the light on his forehead, nose and
    # cheeks is left blank.
    shape(face, half)
    shape([(28, 38), (44, 35), (60, 26), (72, 40), (75, 54), (62, 56), (44, 58), (26, 60), (24, 48)], clear)
    shape([(42, 76), (47, 76), (47, 88), (49, 92), (44, 94), (41, 90)], clear)
    shape([(60, 85), (74, 86), (80, 92), (70, 93), (63, 90)], clear)
    shape([(23, 90), (31, 89), (34, 94), (28, 98), (23, 96)], clear)
    # Clear lenses, so the squint behind them stands out.
    shape([(21, 73), (27, 70), (33, 70), (37, 73), (37, 80), (33, 84), (27, 86), (22, 82), (20, 78)], clear)
    shape([(49, 70), (55, 66), (63, 65), (68, 68), (69, 73), (65, 78), (58, 81), (52, 78), (49, 74)], clear)

    # Jaw and chin, and the ear on his far side.
    stroke([(16, 62), (17, 76), (20, 90), (25, 103), (31, 114), (39, 124), (48, 132), (57, 133), (68, 127), (78, 117), (85, 104), (89, 90), (90, 76), (89, 66)], 2.4)
    stroke([(90, 74), (96, 71), (100, 78), (99, 86), (94, 92), (90, 92)], 2.2)
    stroke([(94, 78), (96, 82), (93, 87)], 1.6, half)

    # Hair: high forehead, the tuft on the left, thick on the far side.
    shape([(15, 69), (11, 57), (11, 46), (7, 40), (12, 36), (11, 29), (16, 23), (21, 20), (22, 14), (30, 8), (40, 3), (53, 1), (66, 4), (77, 11), (87, 20), (93, 30), (97, 42), (101, 48), (96, 55), (92, 63), (87, 68), (83, 62), (81, 50), (76, 40), (70, 31), (65, 25), (59, 23), (53, 26), (47, 31), (39, 33), (31, 29), (25, 32), (20, 40), (17, 50), (17, 62)])

    # Brows low over the frames, dipping toward the nose.
    stroke([(20, 63), (28, 62), (38, 66)], 2.9)
    stroke([(47, 63), (55, 58), (68, 57)], 2.9)
    # The round frames, bridge and arms.
    stroke([(19, 72), (26, 68), (34, 68), (39, 72), (39, 80), (34, 86), (27, 88), (21, 84), (18, 78), (19, 72)], 2.3)
    stroke([(47, 69), (54, 64), (63, 63), (70, 66), (71, 73), (66, 80), (58, 83), (51, 80), (47, 74), (47, 69)], 2.3)
    stroke([(39, 72), (43, 69), (47, 69)], 2.0)
    stroke([(70, 66), (78, 62), (86, 60)], 2.2)
    stroke([(19, 72), (14, 70)], 2.0)
    # Eyes narrowed to sidelong slits, with the creases under them.
    stroke([(22, 74.5), (28, 75), (35, 77.5)], 2.6)
    stroke([(51, 73), (58, 70.5), (66, 69.5)], 2.6)
    for x, y in ((29.5, 77), (57, 72.5)):
        pen.ellipse([v * scale for v in (x - 2.1, y - 1.9, x + 2.1, y + 1.9)], fill=solid)
    stroke([(23, 81), (29, 82), (35, 80)], 1.1, half)
    stroke([(53, 77), (60, 76), (66, 75)], 1.1, half)
    # Nose.
    stroke([(45, 78), (43, 87), (40, 93), (43, 96), (47, 97), (52, 95), (55, 92), (53, 89)], 1.9)
    # Smile lines from the nose to the corners of the grin; any lower and they read as a mustache.
    stroke([(39, 92.5), (35.5, 96), (34, 100.5)], 1.5)
    stroke([(58, 90), (65, 91), (70, 93.5), (72.5, 98)], 1.5)

    # The grin: upper lip rising to the right corner, teeth showing, dark under them.
    shape([(36, 102), (42, 100), (49, 101), (57, 100), (64, 97), (70, 94), (68, 101), (64, 108), (57, 114), (49, 115), (42, 111)])
    shape([(40, 103), (48, 103.5), (57, 102.5), (65, 99), (63, 105), (57, 109), (49, 110), (43, 108)], clear)
    stroke([(43, 106.5), (50, 107), (58, 105.5), (62, 103)], 0.9, half)
    stroke([(43, 118), (51, 120), (60, 116)], 1.4, half)

    # Square canvas for the tile, cropped close so the face is as large as it can be.
    side = 122
    canvas = Image.new("L", (side * scale, side * scale), 0)
    canvas.paste(image, ((side - width) * scale // 2, -1 * scale))
    small = canvas.resize((680, 680), Image.LANCZOS)
    alpha = np.asarray(small, dtype=float) / 255 * INK
    out = Image.new("RGBA", (680, 680), (0, 0, 0, 0))
    out.putalpha(Image.fromarray(alpha.astype(np.uint8)))

    # The trace laid over the photo, to check that every feature lands on his.
    over = source.resize((width * scale, height * scale), Image.LANCZOS).convert("RGB")
    red = Image.new("RGB", over.size, (30, 255, 60))
    over.paste(red, mask=image.point(lambda v: v // 2))
    over.save(HERE.parent / "out" / "trace-over.png")
    ink = Image.new("RGB", image.size, (210, 255, 77))
    ink.paste((55, 75, 15), mask=image)
    ink.save(HERE.parent / "out" / "trace-ink.png")
    return out


def vice_city():
    """GTA VI: the numeral with a solid palm leaning over it from the right. The count sits in the
    tile's lower left, so that corner stays empty."""
    scale = 8
    image = Image.new("L", (96 * scale, 96 * scale), 0)
    pen = ImageDraw.Draw(image)

    def s(points):
        # Pulled in a little so no frond reaches the edge.
        return [((x * 0.92 + 4.5) * scale, (y * 0.92 + 7.6) * scale) for x, y in points]

    def bezier(a, b, c, t):
        return [(1 - t) ** 2 * a[k] + 2 * (1 - t) * t * b[k] + t * t * c[k] for k in (0, 1)]

    def blade(start, bend, tip, width):
        """One frond: widest a third of the way out, then a long point; cut free of its neighbours."""
        upper, lower = [], []
        for step in range(25):
            t = step / 24
            point = bezier(start, bend, tip, t)
            ahead = bezier(start, bend, tip, min(1, t + 0.02))
            back = bezier(start, bend, tip, max(0, t - 0.02))
            dx, dy = ahead[0] - back[0], ahead[1] - back[1]
            length = max(1e-6, (dx * dx + dy * dy) ** 0.5)
            half = width / 2 * np.sin(np.pi * min(1, 0.18 + 0.82 * t**0.75))
            upper.append((point[0] - dy / length * half, point[1] + dx / length * half))
            lower.append((point[0] + dy / length * half, point[1] - dx / length * half))
        outline = upper + lower[::-1]
        pen.line(s(outline + outline[:2]), fill=0, width=int(2.6 * scale), joint="curve")
        pen.polygon(s(outline), fill=255)

    # The palm leans in from the right edge and ends above the numeral: an upright trunk beside
    # the "I" reads as a second one.
    under = [bezier((103, 60), (86, 37), (55, 24), t / 20) for t in range(21)]
    over = [bezier((103, 45), (89, 25), (62, 17), t / 20) for t in range(21)]
    pen.polygon(s(under + over[::-1]), fill=255)

    crown = (56, 21)
    blade(crown, (72, 24), (74, 47), 12)
    blade(crown, (38, 23), (31, 46), 12)
    blade(crown, (77, -2), (92, 14), 13)
    blade(crown, (34, 6), (13, 29), 13)
    blade(crown, (58, -8), (78, -1), 11)
    blade(crown, (40, -8), (18, 5), 13)
    for x, y in ((52, 26), (61, 27)):
        pen.ellipse(s([(x - 4.2, y - 4.2), (x + 4.2, y + 4.2)]), fill=255, outline=0, width=scale)

    # The numeral.
    pen.polygon(s([(31, 57), (46, 57), (54, 80), (62, 57), (76, 57), (61, 96), (47, 96)]), fill=255)
    pen.polygon(s([(81, 57), (93, 57), (93, 96), (81, 96)]), fill=255)

    small = image.resize((384, 384), Image.LANCZOS)
    alpha = np.asarray(small, dtype=float) / 255 * INK
    out = Image.new("RGBA", (384, 384), (0, 0, 0, 0))
    out.putalpha(Image.fromarray(alpha.astype(np.uint8)))
    return out


def china_flag():
    """Just what's on the flag: the large star and the four small ones turned toward it."""
    scale = 4
    image = Image.new("RGBA", (96 * scale, 96 * scale), (0, 0, 0, 0))
    pen = ImageDraw.Draw(image)

    def star(cx, cy, r, turn):
        points = []
        for i in range(10):
            angle = np.radians(turn + i * 36 - 90)
            radius = r if i % 2 == 0 else r * 0.42
            points.append(((cx + radius * np.cos(angle)) * scale, (cy + radius * np.sin(angle)) * scale))
        pen.polygon(points, fill=(0, 0, 0, INK))

    # Kept toward the upper left, since the tile crops its lower right.
    star(25, 38, 25, 0)
    for cx, cy in [(53, 12), (66, 26), (66, 47), (53, 61)]:
        star(cx, cy, 9.5, np.degrees(np.arctan2(38 - cy, 25 - cx)) + 90)
    return image


def claude_mark(icons_tsx):
    """Claude's mark, taken from the site's own icon set."""
    source = Path(icons_tsx).read_text()
    start = source.index("export const ClaudeAI")
    block = source[start : source.index("\n);", start)]
    view = re.search(r'viewBox="([^"]+)"', block).group(1)
    paths = re.findall(r'\sd="([^"]+)"', block)
    body = "".join(f'<path d="{d}" fill="#000"/>' for d in paths)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" width="256" height="256">{body}</svg>'


def png_url(image):
    buffer = io.BytesIO()
    image.save(buffer, "PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


portrait = stencil_portrait(sys.argv[1], sys.argv[2])
flag = china_flag()
numeral = vice_city()
numeral.save(HERE / "icon-vi.png")
glasses = traced_face(HERE / "face.png")
glasses.save(HERE / "icon-glasses.png")
portrait.save(HERE / "icon-portrait.png")
flag.save(HERE / "icon-flag.png")
svg = claude_mark(HERE.parent / "snapshot" / "site" / "src" / "components" / "Icons.tsx")
urls = {
    "portrait": png_url(portrait),
    "flag": png_url(flag),
    "vi": png_url(numeral),
    "dario": png_url(glasses),
    "claude": "data:image/svg+xml;charset=utf-8;base64," + base64.b64encode(svg.encode()).decode(),
}
(HERE / "icons.ts").write_text(
    "// Written by make-icons.py.\nexport const ICONS: Record<string, string> = " + json.dumps(urls) + ";\n"
)

# What the tile will print: the art at 46 px, ordered-dithered.
bayer = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16
sheet = Image.new("RGB", (1000, 340), (210, 255, 77))
for column, art in enumerate([portrait, glasses]):
    small = np.asarray(art.getchannel("A").resize((46, 46), Image.BILINEAR), dtype=float) / 255
    level = np.clip((small - 0.3) / 0.4, 0, 1)
    dots = level > np.tile(bayer, (12, 12))[:46, :46]
    rgb = np.where(dots[:, :, None], np.array([70, 90, 20]), np.array([210, 255, 77])).astype(np.uint8)
    sheet.paste(Image.fromarray(rgb).resize((322, 322), Image.NEAREST), (10 + column * 340, 9))
sheet.save(HERE.parent / "out" / "icons-preview.png")
print("icons written")
