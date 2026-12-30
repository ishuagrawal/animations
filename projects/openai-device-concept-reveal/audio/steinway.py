"""Real Steinway notes, read from the sampled piano that ships with this Mac's GarageBand/Logic. note(midi, layer 0 soft .. 1 loud, seconds) -> 48 kHz stereo"""
import struct, numpy as np, scipy.signal as S
D='/Library/Application Support/Logic/'; CAF=D+'EXS Factory Samples/01 Acoustic Pianos/Steinway Piano_consolidated.caf'
_b=open(D+'Sampler Instruments/01 Acoustic Pianos/Steinway Grand Piano 2.exs','rb').read(); Z=[]; G=[]; i=0
while i+84<=len(_b):
    sig,size=struct.unpack('<II',_b[i:i+8]); typ=(sig>>24)&15; d=_b[i+84:i+84+size]; nm=_b[i+20:i+84].split(b'\0')[0].decode('latin1')
    if typ==1:
        g=struct.unpack('<i',d[88:92])[0]; Z.append(dict(root=d[1],lo=d[6],hi=d[7],vlo=d[9],vhi=d[10],a=struct.unpack('<I',d[12:16])[0],b=max(struct.unpack('<I',d[16:20])[0],struct.unpack('<I',d[24:28])[0]),g=g))
    if typ==2: G.append((nm,d[2] if len(d)>2 else 0,d[3] if len(d)>3 else 0,d[:12].hex(' ')))
    i+=84+size
_A=sorted({z['a'] for z in Z})
for z in Z: z['b']=min([z['b']]+[a-64 for a in _A if a>z['a']][:1])
M=np.memmap(CAF,dtype='>i2',mode='r',offset=4096+0).reshape(-1,2) if True else None
VL=[(0,1,2,3),(4,5,6,7),(8,9,10,11),(12,13,14,15)]; SR=48000
def note(m,layer=0,sec=6.,tilt=1.,fade=.6):
    z=min((z for z in Z if z['g'] in VL[layer]),key=lambda z:abs(z['root']-m)); r=2**((m-z['root']-.08)/12)*44100/SR; n=int(min(sec*SR,(z['b']-z['a']-40)/r))
    x=M[z['a']:z['a']+int(n*r)+8].astype(np.float64)/32768; p=np.arange(n)*r; k=p.astype(int); f=(p-k)[:,None]
    y=x[k]*(1-f)+x[k+1]*f; e=np.ones(n); q=min(n-1,int(fade*SR)); e[-q:]=np.cos(np.linspace(0,np.pi/2,q))**2; return y*e[:,None]
if __name__=='__main__':
    P=0
    for l in range(4):
        for m in (38,50,57,62,69,74,81,86):
            y=note(m,l,4.); mm=y.mean(1); F=np.fft.rfft(mm[4800:4800+65536]*np.hanning(65536)); f0=np.fft.rfftfreq(65536,1/SR); w=440*2**((m-69)/12); i=(f0>w*.94)&(f0<w*1.06); g=f0[i][np.argmax(abs(F[i]))]
            print(l,m,f'len {len(y)/SR:.1f} peak {20*np.log10(abs(y).max()+1e-9):6.1f} rms {20*np.log10(np.sqrt((y[:SR]**2).mean())):6.1f} onset {np.argmax(abs(mm)>abs(mm).max()*.2)/SR*1000:.0f}ms cents {1200*np.log2(g/w):+.0f}')
