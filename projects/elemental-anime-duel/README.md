![Sun's fire fist meets Tide's ice blade in front of the eclipse, frame 3101 of the film](banner.jpg)

# Elemental Anime Duel

Sun and Tide, a fire fighter and a water fighter, duel and finally save each other across a 3-minute 10-second anime
fight cut to Rossini's *William Tell* finale, with every frame drawn by an original C++20 / Metal renderer. The full
write-up (cue sheet, music timing, how the film is built) is in its original repo,
[ishuagrawal/procedural-anime-duel](https://github.com/ishuagrawal/procedural-anime-duel).

**Watch:** [YouTube](https://youtu.be/1LC7wBgiz4o)

## Model

| | |
| --- | --- |
| **Model** | GPT-6.3 Astra (OpenAI), in Persistent mode |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | ≈ $219 at current API list prices |
| **Tokens** | 372M input (99% read from cache) · 1.1M output |
| **Work** | 1 session; request count not recorded |
| **Finished** | Dec 12, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 368M |
| Input written to cache (1h) | — |
| Input written to cache (5m) | — |
| Input not cached | 3.8M |
| Output | 1.1M |

</details>

## Generate the video

Requires macOS with a Metal-capable GPU, the Apple command line developer tools, FFmpeg with libx264, FFprobe and
Python 3 with NumPy, SciPy and Pillow.

The music recording isn't in the repo: supply the finale of Rossini's *Guillaume Tell* Overture (IV. Allegro vivace)
as `music/Orchestra.flac`, trimmed so film time zero is sample zero (48 kHz, stereo, 24-bit, exactly 9,144,000
sample frames). The choreography is timed to one specific performance, so another recording needs re-timing. From a
full-length 48 kHz source:

```sh
ffmpeg -i source.webm -af "aresample=48000,atrim=start_sample=727936,volume=-1dB,apad=whole_len=9144000,atrim=end_sample=9144000" \
  -ac 2 -c:a flac -sample_fmt s32 -bits_per_raw_sample 24 music/Orchestra.flac
```

Then, from this folder, build the renderer, the sound and the effects stem:

```sh
make
mkdir -p film
./build/solstice --audit build
python3 -B sound/mix.py
cp build/effects.wav film/Effects.wav
python3 -B tools/master.py --plan
```

A still or a short preview (`--beat` takes a performance count; `tools/dailies.sh` takes inclusive frame numbers):

```sh
./build/solstice --check -w 1920 --scale 2 --spp 7 --beat 29.43 -o build/spray.png
bash tools/dailies.sh 216 293 build/lake.mp4 1536 1 3
```

The full film and the interactive cue sheet:

```sh
python3 -B tools/master.py
python3 -B tools/screening.py
python3 -B tools/cuebook.py
```

Writes `film/Solstice.mp4` (3840×1920, 24 fps, 3:10.5), `film/Solstice-HD.mp4` (1920×960, with an effects-only
track), `film/Cuebook.html` and `film/Contacts.csv`. `tools/master.py`, `tools/cuebook.py` and `tools/conduct.py`
also need music analysis tools that aren't in this repo; the renderer, stills, previews and sound work without them.
