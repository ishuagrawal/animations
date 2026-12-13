"""The film's music: "Neon Reverie" by Top-Flow (the user's file), edited on its own bars to the film's
clock (render/clock8.py). 115 BPM, four-bar loops, so whole bars can be repeated or skipped unheard:
four bars are added to the first chorus and four dropped from the second, so the second drop lands on
the persona's answer and the last on the card. It ends on the track's own stop.

    python3 music/track8.py [track.mp3]   -> out/music8.wav (48 kHz, -14 LUFS, true peak under -1 dB)
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "render"))
from clock8 import FIRST, BAR, LAST  # noqa: E402

TRACK = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "music" / "top-flow-neon-reverie-237942.mp3"
(ROOT / "out").mkdir(exist_ok=True)
SR = 48000
PARTS = [(0, 20), (40, 44), (20, 35), (39, 48)]  # the track's bars, in the order the film plays them
XF = 0.014  # crossfade, ending just before each downbeat
LEAD = 0.006

raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(TRACK), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def at(t):
    return int(round(t * SR))


out = np.zeros((at(LAST) + SR, 2))
pos = 0.0
for i, (a, b) in enumerate(PARTS):
    s0 = 0.0 if i == 0 else FIRST + a * BAR - LEAD - XF
    s1 = FIRST + b * BAR - LEAD
    seg = x[at(s0) : at(s1)].copy()
    n = at(XF)
    if i > 0:
        seg[:n] *= np.sin(np.linspace(0, np.pi / 2, n))[:, None]
    if i < len(PARTS) - 1:
        seg[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None]
    d0 = 0.0 if i == 0 else FIRST + pos * BAR - LEAD - XF
    k = at(d0)
    m = min(len(seg), len(out) - k)
    out[k : k + m] += seg[:m]
    print(f"track bars {a}-{b} -> film bars {pos:g}-{pos + b - a:g} ({d0:.2f}s)")
    pos += b - a
out = out[: at(LAST)]
n = at(1.0)
out[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 1.5)[:, None]

tmp = ROOT / "out" / "music-raw.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f64le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "pcm_f32le", str(tmp)],
               input=out.tobytes(), check=True)
probe = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(tmp), "-af", "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
m = json.loads(probe[probe.rindex("{") : probe.rindex("}") + 1])
gain = min(-14 - float(m["input_i"]), -1.0 - float(m["input_tp"]))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-af", f"volume={gain}dB", "-ar", str(SR), "-c:a", "pcm_s24le", str(ROOT / "out" / "music8.wav")], check=True)
tmp.unlink()
print("loudness", m["input_i"], "LUFS, peak", m["input_tp"], "-> gain", round(gain, 2), "dB")
