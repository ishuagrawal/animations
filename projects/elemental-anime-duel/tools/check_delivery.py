"""Cross-check the rendered editions, including picture timing after decoding.

Work from decoded luminance at the same instant in each edition. This is
a continuity check, not a perceptual quality or performance score.
"""
from subprocess import Popen, PIPE
import csv
import json
import re
import numpy as np

from master import BUILD, OUTPUT, DURATION, checked, verify_video, read_edits, digest
from screening import encoded_hash, levels

W, H = 128, 64
LENGTH = int(24*DURATION)


def samples(path, rate):
    count = int(rate*DURATION)
    out = np.empty((count,H,W),dtype=np.uint8)
    args = ['ffmpeg','-nostdin','-v','error','-xerror','-threads','5','-i',str(path),
            '-map','0:v:0','-filter_threads','3','-vf',f'scale={W}:{H}:flags=area,format=gray',
            '-fps_mode','passthrough','-threads:v','1','-f','rawvideo','-pix_fmt','gray','pipe:1',
            '-map','0:a','-f','null','-']
    with Popen(args,stdout=PIPE) as p:
        length = p.stdout.readinto(out)
        checked(not p.stdout.read(1) and length==out.nbytes and p.wait()==0,
                f'Error decoding {path}')
    return out


def compare(a,b):
    checked(a.shape==b.shape,'Picture clocks differ')
    change = []
    for start in range(0,len(a),48):
        u,v = a[start:start+48], b[start:start+48]
        change.extend(np.abs(u.astype(np.int16)-v).mean(axis=(1,2)))
    return dict(mean=round(float(np.mean(change)),4),max=round(float(max(change)),4),
                frame=int(np.argmax(change)),review=np.where(np.array(change)>9)[0].tolist())


def inspection(name,width,rate,tracks):
    movie=OUTPUT/(name+'.mp4')
    data=verify_video(movie,width,rate,int(DURATION*rate),14)
    for c,(_,first,after,title) in zip(data['chapters'],read_edits(rate)):
        checked(c['tags']['title']==title and abs(float(c['start_time'])-first/rate)<.0011
                and abs(float(c['end_time'])-after/rate)<.0011, f'{movie} chapter {title}')
    sound = [s for s in data['streams'] if s['codec_type']=='audio']
    checked(len(sound)==tracks,'Number of tracks')
    for i,s in enumerate(sound):
        checked(s['channels']==2 and s['sample_rate']=='48000' and s['duration_ts']==9144000
                and s['start_pts']==0 and s['disposition']['default']==int(i==0),f'{movie} audio {i}')
    pic = samples(movie,rate)
    held = np.flatnonzero(np.all(pic[:-1]==pic[1:],axis=(1,2))).tolist()
    black = np.flatnonzero(np.max(pic,axis=(1,2))<=15).tolist()
    white = np.flatnonzero(np.min(pic,axis=(1,2))>=242).tolist()
    info = dict(rate=rate,frames=len(pic),bytes=movie.stat().st_size,
                audio=encoded_hash(movie,'0:a:0'),tracks=tracks,
                volume=levels(movie),sha256=digest([movie]),repeated=held,black=black,white=white)
    print(name,info,flush=True)
    return info,pic[::rate//24]


def check_table():
    with open(OUTPUT/'Contacts.csv', newline='') as f:
        rows=list(csv.DictReader(f))
    html=(OUTPUT/'Cuebook.html').read_text()
    data=json.loads(re.search(r'<script id="timing" type="application/json">(.*?)</script>',html).group(1))
    hits=[h for c in data['chapters'] for h in c['hits']]
    checked(len(hits)==len(rows)==141 and len(data['chapters'])==14,'Cue sheet length')
    checked(data['length']==LENGTH and data['fps']==24,'Cue sheet rate')
    for link in ('src','film','csv'):
        checked((OUTPUT/data[link]).is_file(),f'Missing cue sheet file {link}')
    for r,(frame,b,timbre) in zip(rows,hits):
        checked(frame==int(r['nearest_frame'])==round(float(r['arrival_s'])*24)
                and float(r['count'])==b and r['sound']==timbre, f'Cue sheet timing at {frame}')
        checked(0<=float(r['screen_x'])<=1 and 0<=float(r['screen_y'])<=1, f'Contact off screen at {frame}')
    return dict(contacts=len(rows),chapters=len(data['chapters']),notes=len(data['tones']),
                max_clock_error_ms=max(abs(float(r['frame_minus_arrival_ms'])) for r in rows))


if __name__=='__main__':
    report={'guide':check_table()}
    ref,picture=inspection('Solstice',3840,24,1)
    report['master']=ref
    for key,name,rate,tracks in [('hd','Solstice-HD',24,2),('motion','Solstice-48fps',48,1)]:
        info,check=inspection(name,1920,rate,tracks)
        checked(ref['audio']==info['audio'],'Unexpected soundtrack difference')
        info['compared_to_master']=compare(picture,check)
        report[key]=info
        print(name,'comparisons',info['compared_to_master'],flush=True)
    (BUILD/'reels'/'delivery.json').write_text(json.dumps(report,indent=2))
