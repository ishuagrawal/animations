"""Make a smaller film with the original mix and a selectable effects track.

The concert mix is copied from the master byte for byte. Verify both sound
tracks, the cut positions and the decode before exposing the review file.
"""
import argparse
import json
from pathlib import Path
import re
from subprocess import check_output, run, PIPE
from tempfile import TemporaryDirectory

from master import (BUILD, OUTPUT, DURATION, TAGS, TIMING, REFERENCE, check_alignment,
                    digest, checked, metadata, verify_video, read_edits)
from movie_labels import label_options, localize

EFFECTS = OUTPUT/'Effects.wav'
FPS = 24


def encoded_hash(path, track):
    return check_output(['ffmpeg','-v','error','-i',str(path),'-map',track,'-c','copy',
                         '-f','hash','-hash','sha256','-']).decode().strip()


def levels(path, index=0):
    args = ['ffmpeg','-nostdin','-hide_banner','-loglevel','info','-i',str(path),
            '-map',f'0:a:{index}','-af','ebur128=peak=true','-f','null','-']
    summary = run(args,check=True,stderr=PIPE,text=True).stderr.rsplit('Summary:',1)[-1]
    def value(key):
        return float(re.search(r'\b'+key+r':\s+(-?[\d.]+)',summary).group(1))
    results = {'lufs':value('I'),'range_lu':value('LRA'),'peak_dbtp':value('Peak')}
    checked(results['peak_dbtp']<-.5, f'{path} audio peak')
    return results


def decode(path):
    run(['ffmpeg','-nostdin','-v','error','-xerror','-threads','5','-i',str(path),
         '-map','0:v:0','-map','0:a','-f','null','-'],check=True)


def screen(src, dest, width, preset, effects=True):
    frames = int(DURATION*FPS)
    chapters = read_edits(FPS)
    report_dir = BUILD/'reels'/src.stem
    checked(dest.resolve()!=src.resolve(),'Choose a new film name')
    checked(width%4==0 and width>=256,'Use a multiple of four')
    checked(src.is_file() and (EFFECTS.is_file() or not effects), 'Check video and effects sources')
    original = metadata(src)
    sw = next(s['width'] for s in original['streams'] if s['codec_type']=='video')
    checked(sw>=width,'Avoid enlarging a review copy')
    verify_video(src,sw,FPS,frames,len(chapters))
    report_dir.mkdir(exist_ok=True,parents=True)
    dest.parent.mkdir(exist_ok=True,parents=True)
    with TemporaryDirectory(dir=dest.parent) as work:
        path = Path(work)/'screening.mp4'
        args = ['ffmpeg','-v','error','-nostdin','-xerror','-threads','4','-i',str(src)]
        if effects:
            args.extend(['-i',str(EFFECTS)])
        args.extend(['-map','0:v:0','-map','0:a:0'])
        if effects:
            args.extend(['-map','1:a:0'])
        args += ['-map_metadata','0','-map_chapters','0','-filter_threads','3',
                 '-vf',f'scale={width}:{width//2}:flags=lanczos+accurate_rnd,format=yuv420p',
                 '-c:v','libx264','-preset',preset,'-crf','16','-profile:v','high','-g','48',
                 '-x264-params','aq-mode=3:deblock=-1,-1:ref=4','-threads:v','6',*TAGS,*TIMING,
                 '-c:a:0','copy','-disposition:a:0','default']
        titles = ['Film mix']
        if effects:
            args += ['-filter:a:1','volume=1dB','-c:a:1','aac','-b:a:1','320k','-disposition:a:1','0']
            titles.append('Effects only')
        args += [*label_options(titles),'-movflags','+faststart',str(path)]
        run(args,check=True)
        localize(path,titles)
        data = verify_video(path,width,FPS,frames,len(chapters))
        checked(data['chapters']==original['chapters'],'Chapter time or label changed')
        streams = [s for s in data['streams'] if s['codec_type']=='audio']
        checked(len(streams)==1+int(effects),'Track count')
        for i,s in enumerate(streams):
            checked(s['disposition']['default']==int(i==0), 'Audio selection')
            checked(s['duration_ts']==int(DURATION*48000) and s['start_pts']==0,'Sound length or start')
            checked(s['sample_rate']=='48000' and s['channels']==2,'Sound format')
        h = encoded_hash(src,'0:a:0')
        checked(encoded_hash(path,'0:a:0')==h,'The film soundtrack was changed')
        decode(path)
        report = dict(source=str(src), file=str(dest), audio_sha256=h, film_level=levels(path),
                      audio_matches=check_alignment(REFERENCE,path,report_dir/'screening-sync.csv'))
        if effects:
            report.update(effects_level=levels(path,1),
                          effects_matches=check_alignment(EFFECTS,path,report_dir/'effects-sync.csv',1))
        report.update(hash=digest([path]), bytes=path.stat().st_size, frames=frames)
        path.replace(dest)
    (report_dir/'screening.json').write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,default=OUTPUT/'Solstice.mp4')
    parser.add_argument('--out',type=Path,default=OUTPUT/'Solstice-HD.mp4')
    parser.add_argument('--width',type=int,default=1920)
    parser.add_argument('--preset',default='slow')
    parser.add_argument('--single',action='store_true')
    args = parser.parse_args()
    screen(args.source,args.out,args.width,args.preset,not args.single)
