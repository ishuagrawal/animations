"""Bind the director's listening notes, rendered frames and audio to a local cue sheet."""
import argparse
import base64
import csv
from pathlib import Path
import sys
import json
import os
from subprocess import check_output
from urllib.parse import quote

import numpy as np
from scipy.ndimage import gaussian_filter1d

from master import BUILD, OUTPUT, GRID, DURATION, read_edits, verify_video, checked

sys.path.insert(0,'sound')
from soundtrack import SCORE

FPS = 24
LENGTH = int(DURATION*FPS)


def read(path):
    with open(path,newline='') as f:
        return list(csv.DictReader(f))


def reference(path,frame,width):
    # Seek just before the frame boundary and decode the first matching frame.
    seconds = max(0,(frame-.05)/FPS)
    data = check_output(['ffmpeg','-nostdin','-v','error','-threads','3','-ss',f'{seconds:.8f}',
                         '-i',str(path),'-map','0:v:0','-frames:v','1','-filter_threads','2',
                         '-vf',f'scale={width}:-2:in_color_matrix=bt709:flags=lanczos',
                         '-q:v','2','-f','image2pipe','-vcodec','mjpeg','-'])
    checked(data[:2]==b'\xff\xd8', f'No picture at frame {frame}')
    return 'data:image/jpeg;base64,'+base64.b64encode(data).decode()


def envelope(path):
    # Stereo energy in 25 ms windows. Both tracks share one level scale.
    samples = check_output(['ffmpeg','-v','error','-i',str(path),'-map','0:a:0',
                            '-ar','48000','-ac','2','-f','f32le','-'])
    x = np.frombuffer(samples,'<f4').reshape(-1,1200,2)
    checked(x.shape[0]==int(40*DURATION),'Audio length')
    rms = np.sqrt((x*x).mean((1,2)))
    return np.rint(255*np.clip((20*np.log10(1e-7+rms)+54)/48,0,1)).astype(int).tolist()


def limb_speeds():
    """Use the same 3D points that drive the rustle and air effects.

    Remove the chest's translation before taking differences. The maximum
    over both hands and both feet is an indicator of effort, independent
    of whether the camera is tracking, orbiting or across a cut.
    """
    positions = np.genfromtxt(BUILD/'foley.csv',delimiter=',',names=True)
    result = []
    for side in (1,-1):
        a = positions[positions['color']==side]
        checked(len(a)==LENGTH and max(abs(a['sec']-np.arange(LENGTH)/FPS))<.0001,'Stale position data')
        def points(name):
            return np.column_stack([a[name+axis] for axis in 'xyz'])
        chest = points('body')
        speeds=[]
        for limb in ('palm','other','boot','heel'):
            v = FPS*np.diff(points(limb)-chest,axis=0)
            v[np.diff(a['realm'])!=0] = 0.
            centred = .5*(np.vstack([v[0],v])+np.vstack([v,v[-1]]))
            speeds.append(gaussian_filter1d(np.linalg.norm(centred,axis=1),.017*FPS))
        result.append(np.round(np.max(speeds,axis=0),2).tolist())
    return result


def pitches():
    path = BUILD/'orchestra'/'notes.csv'
    checked(path.exists(),'Run tools/conduct.py before building the cue sheet')
    # MIDI pitch numbers are estimates from the audio, not a MIDI performance.
    return [[float(r['seconds']),float(r['end']),int(r['midi']),round(float(r['salience']),2)]
            for r in read(path)]


def tc(f):
    sec,frame = divmod(f,FPS)
    minute,s = divmod(sec,60)
    return f'00:{minute:02}:{s:02}:{frame:02}'


def write_book(a):
    movie = a.video
    chapters = read_edits(FPS)
    verify_video(movie,a.width,FPS,LENGTH,len(chapters))
    picture = a.stills or movie
    grid = np.genfromtxt(GRID,names=True,delimiter=',')
    def at(count):
        return float(np.interp(count,grid['count'],grid['seconds']))
    def frame(count):
        return max(0,min(LENGTH-1,round(at(count)*FPS)))
    notes = json.loads(Path('music/phrases.json').read_text())
    checked(len(notes)==len(chapters),'Add listening notes for each chapter')
    out = a.out
    out.parent.mkdir(exist_ok=True,parents=True)
    contact_table = out.parent/'Contacts.csv'
    for chapter, (index,start,stop,title) in zip(notes,chapters):
        hero = frame(chapter['cover'])
        checked(start <= hero < stop, f'Chapter {index} cover outside chapter')
        chapter.update(name=title, first=start, after=stop, image=reference(picture,hero,416), hits=[])
        chapter['cues'] = [[frame(k),k,label] for k,label in chapter['cues']]
        checked(all(start<=i<stop for i,_,_ in chapter['cues']), f'Cue outside chapter {index}')
    table = []
    for event in read(BUILD/'events.csv'):
        if event['kind'] not in ('hit','break','crack'):
            continue
        b = float(event['beat'])
        t = float(event['time'])
        checked(abs(at(b)-t)<.0001,'Rebuild the audit for this performance')
        f = round(t*FPS)
        idx = next(i for i,c in enumerate(notes) if c['first']<=f<c['after'])
        shot = int(event['shot'])+1
        timbre = SCORE[round(b,3)]
        chapter = notes[idx]
        chapter['hits'].append([f,b,timbre])
        table.append([idx+1,chapter['name'],shot,b,f'{t:.5f}',f,tc(f),round(1000*(f/FPS-t),3),
                      event['kind'],timbre,event['power'],event['sx'],event['sy']])
    checked(len(table)==len(SCORE)==141,'Unscored or repeated contact')
    with open(contact_table,'w',newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['chapter','title','shot','count','arrival_s','nearest_frame','timecode_24fps',
                    'frame_minus_arrival_ms','event','sound','power','screen_x','screen_y'])
        w.writerows(table)

    def href(p):
        return quote(os.path.relpath(p,out.parent))
    data = dict(fps=FPS,length=LENGTH,chapters=notes,src=href(movie),
                film=href(a.master or movie),csv=href(contact_table),
                poster=reference(a.opening or movie,84,1920),
                music=envelope(BUILD/'concert-fader.wav'),effects=envelope(BUILD/'effects.wav'),
                times=grid['seconds'].tolist(), motion=limb_speeds(), tones=pitches())
    if a.study.exists():
        data['study'] = href(a.study)
    template = Path('tools/cuebook.html').read_text()
    packed = json.dumps(data,separators=(',',':'),ensure_ascii=False).replace('<',r'\u003c')
    checked(template.count('/*FILM*/')==1,'Template changed')
    out.write_text(template.replace('/*FILM*/',packed))
    print(f'{out}   {out.stat().st_size/1024:.0f} KiB   {len(notes)} chapters   {len(table)} contacts')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--video',type=Path,default=OUTPUT/'Solstice-HD.mp4')
    parser.add_argument('--master',type=Path,default=OUTPUT/'Solstice.mp4')
    parser.add_argument('--width',type=int,default=1920)
    parser.add_argument('--study',type=Path,default=OUTPUT/'Solstice-48fps.mp4')
    parser.add_argument('--stills',type=Path)
    parser.add_argument('--opening',type=Path)
    parser.add_argument('--out',type=Path,default=OUTPUT/'Cuebook.html')
    write_book(parser.parse_args())
