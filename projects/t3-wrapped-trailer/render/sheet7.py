"""Tiles out/stills/*.jpg into one labelled contact sheet: python3 render/sheet5.py OUT.jpg [cols] [width]"""
import sys
from pathlib import Path

import cv2
import numpy as np

stills = sorted((Path(__file__).resolve().parent.parent / "out" / "stills7").glob("*.jpg"))
out = sys.argv[1]
cols = int(sys.argv[2]) if len(sys.argv) > 2 else 3
w = int(sys.argv[3]) if len(sys.argv) > 3 else 640
tiles = []
for p in stills:
    im = cv2.imread(str(p))
    im = cv2.resize(im, (w, int(w * 9 / 16)), interpolation=cv2.INTER_AREA)
    cv2.putText(im, p.stem, (8, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 4, cv2.LINE_AA)
    cv2.putText(im, p.stem, (8, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 1, cv2.LINE_AA)
    tiles.append(im)
while len(tiles) % cols:
    tiles.append(np.zeros_like(tiles[0]))
rows = [np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)]
cv2.imwrite(out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
