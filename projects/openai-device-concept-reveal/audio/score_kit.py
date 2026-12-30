"""Tools of the score: tracks, rooms, swells, and the studio recording of a grand piano (steinway.py). 120 beats a minute, D major. The composed piece is media/score.wav (pad 0-16 s, groove 16-46, last chord 48)."""
import numpy as np, soundfile as sf, scipy.signal as S_, scipy.io.wavfile as W, os, warnings; warnings.filterwarnings('ignore')
import steinway as P
R=os.path.dirname(os.path.abspath(__file__))+'/'; MEDIA=R+'../media/'; SR=48000; db=lambda x:10**(np.asarray(x)/20); BEAT=.5; BAR=2.
def filt(x,kind,f,o=2): return S_.sosfiltfilt(S_.butter(o,f,kind,fs=SR,output='sos'),x,axis=0)
def shelf(x,f,g):      # high shelf, dB
    h=x-filt(x,'low',f,1); return x+h*(db(g)-1)
def peak(x,a,b,g): return x+filt(x,'band',(a,b),1)*(db(g)-1)
def env(n,*q): t=np.arange(n)/SR; return np.interp(t,[a for a,_ in q],[b for _,b in q])[:,None]
def ir(rt,pre,bright,seed):
    r=np.random.default_rng(seed); n=int(rt*1.3*SR); t=np.arange(n)/SR; x=r.standard_normal((n,2))*np.exp(-6.9*t/rt)[:,None]; x=filt(x,'low',bright,1); x=filt(x,'high',220,1); d=int(pre*SR); x=np.r_[np.zeros((d,2)),x]; k=int(.012*SR); x[d:d+k]*=np.linspace(0,1,k)[:,None]; return x/np.sqrt((x**2).sum(0))
def conv(x,h): return np.stack([S_.fftconvolve(x[:,c],h[:,c])[:len(x)] for c in (0,1)],1)
HALL=ir(3.4,.028,5200,1); ROOM=ir(1.1,.012,7000,2)
class Track:
    def __init__(s,end): s.n=int((end+4)*SR); s.x=np.zeros((s.n,2)); s.wet=np.zeros((s.n,2))
    def add(s,y,t,g=0.,w=0.,pan=0.):
        i=int(round(t*SR)); a=max(0,-i); m=min(len(y)-a,s.n-max(i,0))
        if m<=0: return
        v=y[a:a+m]*db(g)*np.array([1-max(0,pan)*.6,1+min(0,pan)*.6]); s.x[max(i,0):max(i,0)+m]+=v; s.wet[max(i,0):max(i,0)+m]+=v*w
    def out(s,h=HALL,g=1.): return s.x+conv(s.wet,h)*g
def cut(x,a,b,fi=.01,fo=.02):
    y=x[int(round(a*SR)):int(round(b*SR))].copy(); n=len(y); i,o=max(1,int(fi*SR)),max(1,int(fo*SR)); y[:i]*=np.sin(np.linspace(0,np.pi/2,i))[:,None]; y[-o:]*=np.cos(np.linspace(0,np.pi/2,o))[:,None]; return y
def felt(m,l,sec,lo=4200): return filt(P.note(m,l,sec),'low',lo,1)
_c={}
def bloom(tr,t,ch,g=0.,l=2):
    for i,m in enumerate(ch): tr.add(filt(P.note(m,l,6.,fade=1.5),'low',7500,1),t+.012*i,-13+g-(2 if m<45 else 0),.45,(i/len(ch)-.5)*.7)
def swell(x,t1,d,tr,g,w=.4):
    y=x[::-1][-int(d*SR):].copy(); y*=(np.linspace(0,1,len(y))**2.2)[:,None]; y[-240:]*=np.linspace(1,0,240)[:,None]; tr.add(y,t1-len(y)/SR,g,w)
PIANO_G=4.5; NOTES=[]
MP='Moving Pictures '
