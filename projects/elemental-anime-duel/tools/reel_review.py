"""Decode finished reels and review the actual encoded frames.

Build one contact sheet per type of check. The optional running copy has
the corresponding section of the final mix and starts on a sample boundary.
Times and frame numbers in the reports belong to the complete film.
"""
import argparse
import csv
from pathlib import Path
from subprocess import Popen, PIPE
import json
import numpy as np
from PIL import Image, ImageDraw

from master import BUILD, MIX, read_edits, verify_video, checked

FPS = 24
W, H = 400, 200


def read_table(name):
    with open(BUILD / name, newline='') as f:
        return list(csv.DictReader(f))


def selection(start, stop):
    cuts = read_table('edit.csv')
    events = read_table('events.csv')
    points = {'shots': {}, 'contacts': {}}
    for i, cut in enumerate(cuts):
        pos = int(cut['frame'])
        if start <= pos < stop:
            after = int(cuts[i+1]['frame']) if i+1 < len(cuts) else stop
            mid = (pos+after-1)//2
            points['shots'][mid] = f"Shot {i+1}   F{mid}"
    for event in events:
        if event['kind'] in ('hit', 'crack', 'break'):
            pos = round(float(event['time']) * FPS)
            if start <= pos < stop:
                points['contacts'][pos] = f"{float(event['beat']):g}   F{pos}"
    return points


def sheet(dst, labels, stills):
    if not labels:
        return
    ncol = min(5, len(labels))
    width, height = 266, 133
    output = Image.new('RGB', (width*ncol, height*((len(labels)+ncol-1)//ncol)), '#151426')
    pen = ImageDraw.Draw(output)
    for i, frame in enumerate(sorted(labels)):
        x, y = (i % ncol) * width, (i // ncol) * height
        tile = Image.fromarray(stills[frame]).resize((width,height), Image.Resampling.LANCZOS)
        output.paste(tile, (x, y))
        pen.text((x+4, y+3), labels[frame], fill='#ffffff', stroke_width=1, stroke_fill='#151426')
    output.save(dst, quality=94)


def decoder(src, proof, start, stop):
    args = ['ffmpeg', '-v', 'error', '-xerror', '-nostdin', '-y',
            '-threads', '3', '-i', str(src)]
    scale = f'scale={W}:{H}:in_color_matrix=bt709:flags=area'
    if proof:
        first, last = (i * 48000 // FPS for i in (start,stop))
        graph = ('[0:v]scale=832:416:flags=lanczos,split=2[copy][tiny];'
                 f'[tiny]{scale},format=rgb24[check];'
                 f'[1:a]atrim=start_sample={first}:end_sample={last},asetpts=N/SR/TB,volume=1dB[mix]')
        args += ['-i', str(MIX), '-filter_complex_threads', '3', '-filter_complex', graph,
                 '-map', '[copy]', '-map', '[mix]', '-c:v', 'libx264', '-threads:v', '3',
                 '-crf', '17', '-preset', 'veryfast', '-g', '24', '-colorspace', 'bt709',
                 '-color_trc', 'bt709', '-color_primaries', 'bt709', '-video_track_timescale', '24000',
                 '-movie_timescale', '24000', '-c:a', 'aac', '-b:a', '320k', str(proof),
                 '-map', '[check]']
    else:
        args += ['-map', '0:v', '-filter_threads', '2', '-vf', scale + ',format=rgb24']
    args += ['-threads:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']
    return Popen(args, stdout=PIPE)


def review(src, folder, start, stop, make_proof):
    points = selection(start, stop)
    wanted = set().union(*points.values())
    metrics = []
    stills = {}
    repeated, dark, bright = [], [], []
    prev = None
    label = src.stem
    proof = folder / (label + '.mp4') if make_proof else None
    with decoder(src, proof, start, stop) as process:
        # Consume every frame, including the ones between the cue points.
        while True:
            buf = process.stdout.read(W*H*3)
            if not buf:
                break
            frame = start+len(metrics)
            rgb = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
            red, green, blue = np.moveaxis(rgb.astype(np.float32)/255., 2, 0)
            y = red*.2126 + green*.7152 + blue*.0722
            change = None if prev is None else float(np.mean(np.abs(y-prev)))
            if change == 0:
                repeated.append(frame)
            prev = y
            if frame in wanted:
                stills[frame] = rgb
            if np.max(y) < .06:
                dark.append(frame)
            if np.mean(y > .992) > .60:
                bright.append(frame)
            metrics.append([frame,round(frame/FPS,6),round(float(y.mean()),5),round(float(y.std()),5),
                            '' if change is None else round(change,6)])
        checked(process.wait()==0, f'Decoder failed for {src}')
    checked(len(metrics)==stop-start, f'Decoded length for {src}')
    if proof:
        verify_video(proof, 832, FPS, stop-start)
    for group, labels in points.items():
        sheet(folder/(label+'-'+group+'.jpg'), labels, stills)
    with open(folder/(label+'.csv'), 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['frame','seconds','luma','contrast','change'])
        w.writerows(metrics)
    return dict(decoded=len(metrics), shots=len(points['shots']), contacts=len(points['contacts']),
                repeated=repeated, dark=dark, bright=bright)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--name', default='Solstice')
    p.add_argument('--only', type=int, nargs='+')
    p.add_argument('--proof', action='store_true')
    a = p.parse_args()
    folder = BUILD / 'reels' / a.name
    out = folder / 'inspection'
    out.mkdir(parents=True, exist_ok=True)
    for i, start, stop, title in read_edits(FPS):
        if a.only and i not in a.only:
            continue
        src = folder/f'reel{i:02}.mp4'
        report = review(src, out, start, stop, a.proof)
        (out/f'reel{i:02}.json').write_text(json.dumps(report,indent=2))
        print(i, title, report, flush=True)


if __name__=='__main__':
    main()
