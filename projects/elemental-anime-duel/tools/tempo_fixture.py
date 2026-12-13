"""Offline variable-tempo waltz to exercise signal, MIDI and time conversion."""
import csv
import numpy as np
from scipy.io import wavfile
from pathlib import Path
from struct import pack

def vlq(a):
    data=[a&127]
    while a>=128:
        a>>=7
        data.insert(0,128+(a&127))
    return bytes(data)

def track(events):
    current = 0
    out = bytearray()
    for tick,data in sorted(events,key=lambda x:x[0]):
        out+=vlq(tick-current)+bytes(data)
        current=tick
    out+=bytes([0,255,47,0])
    return b'MTrk'+pack('>I',len(out))+out

def fixture(dir):
    dir=Path(dir)
    dir.mkdir(parents=True,exist_ok=True)
    fs=48000
    notes = [(50,54,57),(62,),(66,),(52,55,59),(64,),(67,),(69,),(67,),(64,), (62,),(),(),(61,),(62,),(64,),(66,),(69,),(76,), (74,),(69,),(66,), (62,66,69),(),()]
    tempos=[800000,714286,625000,625000,555556,500000,454545,555556]
    spans=np.repeat(tempos,3)*1.e-6
    times = np.r_[0,np.cumsum(spans)]
    music = np.zeros((round(times[-1]*fs),2))
    conductor = [(0,[255,88,4,3,2,24,8])]
    piano=[]
    for i,tempo in enumerate(tempos):
        conductor.append((3*i*480,[255,81,3,*tempo.to_bytes(3,'big')]))
    truth=[]
    for i,chord in enumerate(notes):
        span=spans[i]
        if i in (0,3):
            piano.append((i*480,[176,64,127]))
            piano.append((i*480+390,[176,64,0]))
        for j,n in enumerate(chord):
            vel=(95 if i%3==0 else 61)
            piano.append((480*i,[144,n,vel]))
            piano.append((480*i+322,[144,n,0]))
            start=round(times[i]*fs)
            length=int(fs*span*(1.9 if i==21 else .79 if len(chord)>1 else .68))
            q=np.arange(length)/fs
            env=(1-np.exp(-q/.002))*np.exp(-q/.29)*np.minimum(1,(q[-1]-q)/.069)
            freq=440*2**((n-69)/12)
            cycle=2*np.pi*freq*q
            s=np.sin(cycle)+.46*np.sin(cycle*2.001)+.14*np.sin(cycle*3.001)
            music[start:start+length]+=((vel/611)*env*s)[:,None]*np.array((1.08,.91))[None,:]
            truth.append([i,times[i],n])
    with (dir/'truth.csv').open('w') as f:
        w=csv.writer(f)
        w.writerow(['count','seconds','pitch'])
        w.writerows(truth)
    with (dir/'map.csv').open('w') as f:
        w=csv.writer(f)
        w.writerow(['count','seconds','mode'])
        for i in range(0,len(times),3):
            w.writerow([i,round(times[i],6),'hold' if i in (9,21) else 'pulse'])
    wavfile.write(dir/'waltz.wav',fs,(music*32767).astype('int16'))
    (dir/'waltz.mid').write_bytes(b'MThd'+pack('>IHHH',6,1,2,480)+track(conductor)+track(piano))
    wavfile.write(dir/'delayed.wav',fs,np.pad((music*21253).astype('int16'),((4320,0),(0,0))))
    wavfile.write(dir/'silence.wav',fs,np.zeros(fs*4,np.int16))
    wavfile.write(dir/'opposite.wav',fs,(music*np.array([19841,-19841])[None,:]).astype('int16'))

if __name__=='__main__':
    fixture('build/test-waltz')
