"""Create an absolute concert clock and runtime map for the selected performance."""
import csv
import math
import subprocess
import sys
from pathlib import Path

root=Path('build/orchestra')
music=Path('music')
skill=Path('skills/choreograph-to-music/scripts/score.py')
def prepare():
    if not (root/'analysis.json').is_file():
        subprocess.run([sys.executable,'-B',skill,'scan',music/'Orchestra.flac','-o',root],check=True)
    subprocess.run([sys.executable,'-B',skill,'grid',root,music/'orchestra-marks.csv',
                    '--window','31','--pull','.58','--divisions','4'],check=True)
    rows=list(csv.DictReader(open(root/'grid.csv')))
    assert len(rows)==2031
    prev=-1
    observations=0
    with open(music/'pulse.csv','w') as f:
        w=csv.writer(f)
        w.writerow(['count','seconds','onset','accent','level'])
        for i,row in enumerate(rows):
            beat=(i-2)/4
            assert float(row['count'])==beat
            t=float(row['seconds'])
            assert t-prev>.026
            prev=t
            accent=float(row['accent'])
            observed=bool(row['nearby_attack']) and accent>=.26 and beat<=499 and (row['mode']=='pulse' or int(row['anchor']))
            observations+=int(observed)
            w.writerow([beat,row['seconds'],int(observed),round(accent,4) if observed else 0,row['level']])
    print(f'{observations} timing points with local attack evidence')
if __name__=='__main__':prepare()
