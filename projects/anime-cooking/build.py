"""Rebuild the short from drawing code and synthesis. No input media."""

import argparse, concurrent.futures, os, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parent
os.chdir(root)
parser = argparse.ArgumentParser()
parser.add_argument("--preview", action="store_true")
parser.add_argument("--jobs", type=int, default=3)
parser.add_argument("--keep-audio", action="store_true")
parser.add_argument("--keep-video", action="store_true")
options = parser.parse_args()
for name in ("work", "film", "sound"):
    Path(name).mkdir(exist_ok=True)
stem = "Draft-II" if options.preview else "Evening-Local-II"
env = dict(
    os.environ,
    WIDTH="960" if options.preview else "1920",
    FPS="12" if options.preview else "24",
)


def run(*args, **kw):
    subprocess.run(args, check=True, env=env, **kw)


cuts = [0, 16, 34.25, 49.75, 68]


def segment(n):
    p = "work/" + stem + "-" + str(n)
    with open(p + ".log", "w") as log:
        run(
            "node", "render.cjs", "movie", str(cuts[n]), str(cuts[n + 1]), p, stdout=log
        )
    print("Reel", n + 1, "of 4 finished", flush=True)


if not options.keep_audio:
    run(sys.executable, "soundtrack.py")
if not options.keep_video:
    with concurrent.futures.ThreadPoolExecutor(options.jobs) as pool:
        list(pool.map(segment, range(4)))
Path("work/" + stem + ".ffconcat").write_text(
    "ffconcat version 1.0\n"
    + "".join("file '" + stem + "-" + str(n) + ".mp4'\n" for n in range(4))
)
run(
    "ffmpeg",
    "-y",
    "-v",
    "error",
    "-f",
    "concat",
    "-i",
    "work/" + stem + ".ffconcat",
    "-i",
    "sound/Mix.wav",
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "320k",
    "-movflags",
    "+faststart",
    "-metadata",
    "title=Evening Local",
    "-metadata",
    "comment=An original procedural animated short",
    "film/" + stem + ".mp4",
)
print("Written to film/" + stem + ".mp4")
