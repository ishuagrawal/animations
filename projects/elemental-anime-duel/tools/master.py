"""Render the film in resumable reels and join them with one continuous mix.

From the project root, run make, build the sound mix, then run this script.
Use --plan for timings. Use --only N to render just one of the numbered reels.
A rerun reuses only matching, verified reels. Changing audio does not require
new pictures. Publication is an atomic rename after the last timing check.
"""
import argparse
import csv
import hashlib
import json
import os
from fractions import Fraction
from pathlib import Path
import shutil
from subprocess import Popen, PIPE, run, check_output
import sys
from tempfile import TemporaryDirectory
import time

from movie_labels import label_options, localize

BUILD = Path('build')
OUTPUT = Path('film')
ENGINE = BUILD / 'solstice'
MIX = BUILD / 'mix.wav'
GRID = Path('music/pulse.csv')
CHECK = Path('skills/choreograph-to-music/scripts/check_sync.py')
REFERENCE = Path('music/Orchestra.flac')
DURATION = Fraction(381, 2)
# Chapter boundaries are actual picture cuts, not rounded musical counts.
CHAPTERS = {
    0: 'The first spark',
    18: 'Across the water',
    34: 'Call and response',
    59: 'The crossing',
    81: 'Undertow',
    104: 'The sunken clock',
    126: 'Above the lake',
    156: 'The great drum',
    181: 'Counterpoint',
    203: 'Firebird',
    238: 'The storm ray',
    269: 'The sky ring',
    289: 'The last exchange',
    313: 'Daybreak'
}
FF = ['ffmpeg', '-v', 'error', '-nostdin', '-y']
MATRIX = 'scale=out_color_matrix=bt709:out_range=tv:flags=spline+accurate_rnd+full_chroma_int,format=yuv420p'
TAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
TIMING = ['-video_track_timescale','24000','-movie_timescale','24000']

def digest(parts):
    """Standard file SHA-256, or a named fingerprint for a set of render inputs."""
    files=sorted(parts)
    key=hashlib.sha256()
    for src in files:
        if len(files)>1:
            key.update(str(src).encode()+b'\0')
        with open(src,'rb') as f:
            for block in iter(lambda:f.read(1048576),b''):
                key.update(block)
    return key.hexdigest()

def picture_sources():
    files=[p for p in Path('src').iterdir() if p.suffix in ('.mm','.metal','.hpp','.h','.inc')]
    return digest([*files, GRID, Path('Makefile')])

def checked(cond, message):
    if not cond: raise RuntimeError(message)

def check_alignment(reference,path,sync,stream=0,minimum=63):
    # The general-purpose skill refuses to overwrite observations. Give
    # each version a fresh file and publish only the successful check.
    with TemporaryDirectory(dir=sync.parent) as folder:
        current=Path(folder)/'sync.csv'
        run([sys.executable,'-B',str(CHECK),'audio',str(reference),str(path),
             '--stream',str(stream),'-o',str(current)],check=True)
        with open(current) as f: matched=[c for c in csv.DictReader(f) if c['status']=='match']
        checked(len(matched)>=minimum and max(abs(float(c['lag_ms'])) for c in matched)<2,
                f'Unexpected audio offset in stream {stream}')
        current.replace(sync)
    return len(matched)

def metadata(path):
    data=check_output(['ffprobe','-v','error','-show_streams','-show_chapters','-of','json',str(path)])
    return json.loads(data)

def verify_video(path,width,fps,frames,chapters=0):
    result=metadata(path)
    streams={x['codec_type']:x for x in result['streams']}
    v=streams['video']
    checked(int(v['nb_frames'])==frames and v['width']==width and v['height']==width//2, f'{path} geometry or length')
    checked(v.get('color_space')=='bt709' and v['pix_fmt']=='yuv420p', f'{path} color tags')
    checked(Fraction(v['avg_frame_rate'])==fps, f'{path} frame rate')
    checked(not float(v['start_time']) and abs(float(v['duration'])-frames/fps)<.00002, f'{path} video duration')
    # Decode order can differ from presentation order for B frames.
    data=check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries',
                       'packet=pts','-of','csv=p=0',str(path)])
    pts=sorted(int(x.split(b',')[0]) for x in data.splitlines() if x)
    dt=Fraction(1,fps)/Fraction(v['time_base'])
    checked(dt.denominator==1 and pts==[i*int(dt) for i in range(frames)],f'{path} missing or duplicated picture time')
    if chapters:
        a=streams['audio']
        checked(a['channels']==2 and a['sample_rate']=='48000',f'{path} stereo soundtrack')
        checked(not float(a['start_time']) and abs(float(a['duration'])-frames/fps)<.00003, f'{path} audio duration')
        checked(len(result['chapters'])==chapters, f'{path} chapter count')
    return result

def read_edits(fps):
    with open(BUILD/'edit.csv', newline='') as f: cuts={int(c['shot']):c for c in csv.DictReader(f)}
    with open(GRID, newline='') as f: end=list(csv.DictReader(f))[-1]
    checked(abs(float(end['seconds'])-float(DURATION))<1e-5, 'Check the cue sheet duration')
    times=[]
    for cut,title in CHAPTERS.items():
        pos=round(float(cuts[cut]['start'])*fps)
        if fps==24:
            pos=int(cuts[cut]['frame'])
        elif pos/fps<float(cuts[cut]['start'])-1e-5:
            pos+=1
        times.append((pos,title))
    reels=[]
    for i,(start,title) in enumerate(times):
        stop=times[i+1][0] if i+1<len(times) else int(fps*DURATION)
        reels.append((i+1,start,stop,title))
    checked(times[0][0]==0 and all(end>start for _,start,end,_ in reels),'Invalid reel boundary')
    return reels

def part_args(cfg,start,stop):
    render=[str(ENGINE),'--check','--fps',str(cfg.fps),'-w',str(cfg.width),'--scale',str(cfg.scale),
            '--spp',str(cfg.samples),'--shutter',str(cfg.shutter),'--first',str(start),'-n',str(stop-start),'-o','-']
    encode=FF+['-f','rawvideo','-pixel_format','rgba','-video_size',f'{cfg.width}x{cfg.width//2}',
            '-framerate',str(cfg.fps),'-i','pipe:0','-an','-vf',MATRIX,'-c:v','libx264',
            '-profile:v','high','-preset',cfg.preset,'-crf',str(cfg.crf),'-threads','6',
            '-g',str(cfg.fps*2),'-x264-params','aq-mode=3:ref=4:deblock=-1,-1:open-gop=0',*TAGS,*TIMING]
    return render,encode

def part(cfg,idx,start,stop,title,folder,fingerprint):
    name=f'reel{idx:02d}'
    target=folder/(name+'.mp4')
    log=folder/(name+'.json')
    render,encode=part_args(cfg,start,stop)
    version={'source':fingerprint,'render':render,'encode':encode,'frames':stop-start}
    if target.is_file() and log.is_file() and not cfg.force:
        old=json.loads(log.read_text())
        if version==old.get('version') and old.get('sha256')==digest([target]):
            verify_video(target,cfg.width,cfg.fps,stop-start)
            print(f'{name} checked and reused',flush=True)
            return target
    checkpoint=folder/(name+'.partial.mp4')
    checked(shutil.disk_usage(BUILD).free>1.6*1024**3, 'Low disk space. Verified reels are preserved.')
    print(f'{name}  {title}  [{start}, {stop})',flush=True)
    t=time.monotonic()
    with Popen(render,stdout=PIPE) as producer:
        try:
            job=run([*encode,str(checkpoint)],stdin=producer.stdout)
        finally:
            producer.stdout.close()
        job.check_returncode()
        checked(producer.wait()==0,f'Render failed for {name}')
    verify_video(checkpoint,cfg.width,cfg.fps,stop-start)
    checked(fingerprint==picture_sources(), 'The picture sources changed during this reel')
    checkpoint.replace(target)
    dt=time.monotonic()-t
    log.write_text(json.dumps({'version':version,'sha256':digest([target]),'seconds':round(dt,2)},indent=2))
    print(f'{name} verified  {dt:.1f}s  {(stop-start)/dt:.2f} fps  {target.stat().st_size/1e6:.1f} MB',flush=True)
    return target

def assemble(cfg,folder,reels,files):
    listing=['ffconcat version 1.0']
    meta=[';FFMETADATA1','title=SOLSTICE','genre=Animation','comment=An original procedural film • William Tell Overture, Finale • Gioachino Rossini']
    for (_,start,stop,label),p in zip(reels,files):
        listing += [f"file '{p.name}'",f'duration {(stop-start)/cfg.fps:.12f}']
        meta += ['[CHAPTER]',f'TIMEBASE=1/{cfg.fps}',f'START={start}',f'END={stop}',f'title={label}']
    (folder/'join.txt').write_text('\n'.join(listing)+'\n')
    (folder/'chapters.txt').write_text('\n'.join(meta)+'\n')
    out=OUTPUT/(cfg.name+'.mp4')
    dest=folder/'master.partial.mp4'
    checked(shutil.disk_usage(BUILD).free>sum(f.stat().st_size for f in files)+1024**3,'Low space for assembly')
    titles=['Film mix']
    run([*FF,'-f','concat','-safe','1','-i',str(folder/'join.txt'),'-i',str(MIX),
         '-f','ffmetadata','-i',str(folder/'chapters.txt'),'-map','0:v:0','-map','1:a:0',
         '-map_metadata','2','-map_chapters','2','-c:v','copy',*TIMING,
         '-af','volume=1dB','-c:a','aac','-b:a','320k',*label_options(titles),
         '-movflags','+faststart',str(dest)],check=True)
    localize(dest,titles)
    data=verify_video(dest,cfg.width,cfg.fps,int(cfg.fps*DURATION),len(reels))
    for ch,(_,first,after,label) in zip(data['chapters'],reels):
        checked(ch['tags']['title']==label and abs(float(ch['start_time'])-first/cfg.fps)<.0011,'Chapter mismatch')
    check_alignment(REFERENCE,dest,folder/'sync.csv')
    dest.replace(out)
    (folder/'report.json').write_text(json.dumps({'master':str(out),'master_digest':digest([out]),
        'audio_digest':digest([MIX]),'source':picture_sources(),'settings':vars(cfg),
        'reels':reels,'metadata':data},indent=2))
    print(f'Verified {out}  {int(cfg.fps*DURATION)} frames  {float(DURATION):.3f}s',flush=True)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--width',type=int,default=3840)
    p.add_argument('--fps',type=int,choices=[24,48],default=24)
    p.add_argument('--samples',type=int,default=15)
    p.add_argument('--scale',type=int,default=2)
    p.add_argument('--shutter',type=float,default=.222)
    p.add_argument('--crf',type=int,default=13)
    p.add_argument('--preset',default='slow')
    p.add_argument('--name',default='Solstice')
    p.add_argument('--only',type=int,nargs='+')
    p.add_argument('--plan',action='store_true')
    p.add_argument('--force',action='store_true',help='re-render even if picture sources match')
    cfg=p.parse_args()
    checked(cfg.name and all(c.isalnum() or c in '-_' for c in cfg.name),'Use a short name without path components')
    checked(cfg.width>=128 and cfg.width%4==0 and cfg.samples>=1 and cfg.scale>=1,'Picture size or sample count')
    reels=read_edits(cfg.fps)
    if cfg.plan:
        for i,first,after,label in reels: print(f'{i:2} {first:5} {after-first:4}  {first/cfg.fps:7.3f}s  {label}')
        return
    checked(ENGINE.exists() and run(['make','-q','build/solstice']).returncode==0,'Rebuild the renderer with make')
    checked(not cfg.only or set(cfg.only).issubset(set(range(1,len(reels)+1))),'Unknown reel')
    if not cfg.only: checked(MIX.is_file(),'Build the mix first')
    folder=BUILD/'reels'/cfg.name
    folder.mkdir(parents=True,exist_ok=True)
    OUTPUT.mkdir(exist_ok=True)
    snapshot=picture_sources()
    files=[part(cfg,*r,folder,snapshot) for r in reels if not cfg.only or r[0] in cfg.only]
    if not cfg.only:
        checked(snapshot==picture_sources(),'Picture sources changed')
        assemble(cfg,folder,reels,files)
if __name__=='__main__':main()
