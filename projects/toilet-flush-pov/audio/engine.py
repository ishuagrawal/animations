"""Sound engine: everything is synthesised with numpy/scipy, 48 kHz stereo.
Water is built from bubbles (each one a damped rising sine at the Minnaert pitch 3.26/r), over shaped turbulence noise.
Time inside a layer is film seconds; controls are breakpoint lists, callables of film time, or numbers."""
import os, numpy as np, scipy.fft as sf, scipy.signal as ss
from scipy.ndimage import minimum_filter1d, gaussian_filter1d
SR=48000; W=int(os.environ.get('AUDIO_THREADS',4)); TAU=2*np.pi
db=lambda x: 10**(np.asarray(x,float)/20); todb=lambda x: 20*np.log10(np.maximum(np.abs(x),1e-12))
_fl=lambda s: [x for y in s for x in _fl(y)] if isinstance(s,(tuple,list)) else [int(s)]
rng=lambda s: np.random.default_rng([abs(x) for x in _fl(s)])
sm=lambda x: np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def ctl(c,t): # number | [(t,v),...] smooth breakpoints | f(t)
    if callable(c): return np.asarray(c(t),float)*np.ones_like(t)
    if np.ndim(c)==0: return np.full_like(t,float(c),dtype=float)
    a=np.asarray(c,float); i=np.clip(np.searchsorted(a[:,0],t,'right')-1,0,len(a)-2); u=np.clip((t-a[i,0])/np.maximum(a[i+1,0]-a[i,0],1e-6),0,1); return a[i,1]+(a[i+1,1]-a[i,1])*sm(u)
def grid(t0,t1,sr=SR): return t0+np.arange(int(round((t1-t0)*sr)))/sr
def slow(n,hz,seed,sr=SR,ch=None): # smooth unit-variance random curve with the given bandwidth
    h=max(1,int(sr/(hz*12))); m=n//h+20; r=rng(seed).normal(size=(m+40,) if ch is None else (m+40,ch)); s=12/TAU; r=gaussian_filter1d(r,s,axis=0)[20:]; r/=1/np.sqrt(2*s*np.sqrt(np.pi)); x=np.arange(n)/h
    return np.interp(x,np.arange(len(r)),r) if ch is None else np.stack([np.interp(x,np.arange(len(r)),r[:,i]) for i in range(ch)],1)
def soft(x,sec): h=48; return np.interp(np.arange(len(x)),np.arange(0,len(x),h),gaussian_filter1d(x[::h],sec*SR/h,mode='nearest')) # smooth an audio-rate control curve
# ---------------------------------------------------------------- spectral noise and time-varying filters
def _w(n): return np.sqrt(ss.get_window('hann',n))
def frames(n,N,H): return (n+N)//H+1
def _ola(S,n,N,H): # spectra (frames, bins) -> signal of n samples; frame k is centred on sample k*H
    y=sf.irfft(S,N,axis=1,workers=W)*_w(N); o=np.zeros(n+3*N); k=N//H
    for j in range(k): # frames j, j+k, ... do not overlap: add each family as one flat write
        f=y[j::k]; o[j*H:j*H+f.size]+=f.reshape(-1)
    return o[N//2:N//2+n]*2*H/N
def specnoise(t0,t1,bands,seed,mod=.35,rate=1.,corr=.3,N=2048,H=512):
    """noise with a drawn spectrum. bands: [(Hz, dB control)...]; mod: how strongly every octave flutters by itself, faster for higher ones"""
    n=int(round((t1-t0)*SR)); F=frames(n,N,H); t=t0+np.arange(F)*H/SR; f=np.arange(N//2+1)*SR/N; lf=np.log2(np.maximum(f,8)); b=np.log2([x[0] for x in bands]); L=np.stack([ctl(x[1],t) for x in bands],1)
    i=np.clip(np.searchsorted(b,lf,'right')-1,0,len(b)-2); u=np.clip((lf-b[i])/(b[i+1]-b[i]),0,1); G=L[:,i]*(1-u)+L[:,i+1]*u-14*np.maximum(lf-b[-1],0)-9*np.maximum(b[0]-lf,0); G[:,f<18]=-200     # outside the drawn range it keeps falling
    if mod: # one slow random fader per octave, interpolated between octaves
        oc=np.arange(5,15); M=np.stack([slow(F,min(rate*.7*2**((o-5)*.45),20),(seed,int(o)),SR/H) for o in oc],1)*mod*6; j=np.clip(np.searchsorted(oc,lf,'right')-1,0,len(oc)-2); u=np.clip(lf-oc[j],0,1); G=G+M[:,j]*(1-u)+M[:,j+1]*u
    A=db(G); r=rng((seed,77)); z=[(r.normal(size=A.shape)+1j*r.normal(size=A.shape)) for _ in range(3)]; a,c=np.sqrt(corr),np.sqrt(1-corr); return np.stack([_ola(A*(a*z[0]+c*z[k]),n,N,H) for k in (1,2)],1)*.1
def tvf(x,H_,t0=0.,N=1024,H=256):
    """time-varying zero-phase filter: H_(t[frames,1], f[1,bins]) -> linear gain"""
    m=x.ndim==1; x=x[:,None] if m else x; n=len(x); F=frames(n,N,H); f=np.arange(N//2+1)*SR/N; G=H_(t0+np.arange(F)[:,None]*H/SR,f[None]); o=[]; w=_w(N)
    for c in range(x.shape[1]):
        p=np.pad(x[:,c],(N//2,2*N)); V=np.lib.stride_tricks.sliding_window_view(p,N)[::H][:F]; o.append(_ola(sf.rfft(V*w,axis=1,workers=W)*G,n,N,H))
    return o[0] if m else np.stack(o,1)
lpH=lambda f,fc,o=4: 1/np.sqrt(1+(f/np.maximum(fc,1))**(2*o)); hpH=lambda f,fc,o=2: 1/np.sqrt(1+(np.maximum(fc,1e-3)/np.maximum(f,1))**(2*o))
bell=lambda f,f0,q,g: 1+(db(g)-1)/(1+(q*(f/f0-f0/np.maximum(f,1)))**2)
def sos(x,kind,fc,o=2): return ss.sosfilt(ss.butter(o,fc,kind,fs=SR,output='sos'),x,axis=0)
lp=lambda x,f,o=2: sos(x,'low',f,o); hp=lambda x,f,o=2: sos(x,'high',f,o); bp=lambda x,a,b,o=2: sos(x,'band',(a,b),o)
def reson(x,f,q): b,a=ss.iirpeak(f,q,fs=SR); return ss.lfilter(b,a,x,axis=0)
# ---------------------------------------------------------------- placing sounds round the head
ITD=.00065
def ears(az): # azimuth (0 ahead, + to the right, radians) -> left gain, right gain, right-minus-left delay, how far behind 0..1
    s=np.sin(az); p=(s*.82+1)*np.pi/4; return np.cos(p),np.sin(p),-s*ITD,np.clip(-np.cos(az),0,1)
def frac(x,d): # read x at sample positions n-d (cubic), d may vary per sample
    n=np.arange(len(x))-d; i=np.floor(n).astype(np.int64); u=n-i; p=np.pad(x,(4,4)); i=np.clip(i+4,1,len(p)-3); a,b,c,e=p[i-1],p[i],p[i+1],p[i+2]; return b+.5*u*(c-a+u*(2*a-5*b+4*c-e+u*(3*(b-c)+e-a)))
def place(x,az,rear=5000.): # mono -> stereo; az number or per-sample curve
    az=np.broadcast_to(np.asarray(az,float),x.shape); gl,gr,d,b=ears(az); y=x*(1-b*.75)+lp(x,rear,1)*b*.75 if np.any(b>.01) else x; dl=np.maximum(d,0)*SR; dr=np.maximum(-d,0)*SR
    far=lp(y,2600,1); hl=np.clip(np.sin(az),0,1)*.6; hr=np.clip(-np.sin(az),0,1)*.6    # the head shades the far ear above 2-3 kHz
    return np.stack([frac(y*(1-hl)+far*hl,dl)*gl,frac(y*(1-hr)+far*hr,dr)*gr],1)*1.2
def width(x,w): m=x.mean(1,keepdims=True); return m+(x-m)*(w if np.ndim(w)==0 else w[:,None])
# ---------------------------------------------------------------- bubbles
def bubble(r,xi=.1,dmp=1.,att=0.,dur=None): # one bubble, r in metres
    d=(.13/r+.0072*r**-1.5)*dmp; n=int(SR*(dur or min(6.5/d,1.6))); t=np.arange(n)/SR; y=np.sin(TAU*3.26/r*(1+xi*d*np.minimum(t,2.2/d))*t)*np.exp(-d*t); return y*np.minimum(1,t/att) if att else y
_R=np.geomspace(.00012,.0035,46)   # small ones share kernels; anything above 3 mm is drawn one by one at its own pitch
def bubbles(t0,t1,rate,rmin,rmax,gamma,seed,alpha=1.5,beta=3.,xi=.1,rise=.25,az=0.,spread=1.2,dmp=1.,big=1.,flutter=.4,rear=5000.,mono=False):
    """a field of bubbles. rate per second, radii in mm, N(r)~r^-gamma. xi: pitch rise of the ones that rise (share `rise`), az/spread: where they sit round the head (rad). All of rate, rmin, rmax, gamma, az, spread may be controls."""
    r_=rng(seed); g=np.arange(t0,t1,.002); R=np.maximum(ctl(rate,g),0)*np.exp(flutter*slow(len(g),3.,(seed,1),500)+flutter*.6*slow(len(g),11.,(seed,2),500)-flutter**2*.68); cum=np.concatenate([[0],np.cumsum(R)*.002]); n=r_.poisson(cum[-1]); T=np.sort(np.interp(r_.random(n)*cum[-1],cum,np.append(g,t1)))
    G=ctl(gamma,T); G=np.where(np.abs(G-1)<.01,1.01,G); a,b=ctl(rmin,T)**(1-G),ctl(rmax,T)**(1-G); r=(a+r_.random(n)*(b-a))**(1/(1-G)); D=r_.random(n)**beta; A=D*r**alpha; r*=1e-3
    th=ctl(az,T)+ctl(spread,T)*(r_.random(n)*2-1); gl,gr,dl,bk=ears(th); N=int((t1-t0)*SR); pad=int(.25*SR); M=sf.next_fast_len(N+pad,True); i=(T-t0)*SR; up=r_.random(n)<rise; OUT=[]
    small=r<.003; j=np.searchsorted(_R,r); j=np.clip(j,0,45); spec=np.zeros((2,2,M//2+1),complex)
    for k in range(46):
        for u in (0,1):
            q=small&(j==k)&(up==bool(u))
            if q.sum()<150: small[q]=False; continue          # few of them: cheaper and truer one by one
            K=sf.rfft(bubble(_R[k],xi if u else .02,dmp),M)
            for c,gn,sg in ((0,gl,.5),(1,gr,-.5)):
                p=np.clip((i[q]+np.maximum(sg*2*dl[q],0)*SR).astype(int),0,M-1); w=A[q]*gn[q]; f=bk[q]*.75; B=[np.bincount(p,w*(1-f),M)]+([np.bincount(p,w*f,M)] if f.max()>.02 else [])
                for z,x in enumerate(B): spec[c,z]+=sf.rfft(x,workers=W)*K
    o=np.zeros((M+int(1.7*SR),2))
    for c in (0,1):
        y=sf.irfft(spec[c,0],M,workers=W); z=sf.irfft(spec[c,1],M,workers=W); o[:M,c]=y+(lp(z,rear,1) if np.abs(z).max()>0 else 0)
    for m in np.nonzero(~small)[0]:
        x=bubble(r[m],(xi*(.5+r_.random()) if up[m] else .03),dmp,.0004)*A[m]*big; q=int(i[m]); o[q:q+len(x),0]+=x*gl[m]; h=max(0,q+int(-dl[m]*SR)); o[h:h+len(x),1]+=x[:len(o)-h]*gr[m]
    return o[:N+int(.6*SR)]
def drive(x,g): p=np.abs(x).max()+1e-12; return np.tanh(x/p*g)/np.tanh(g)*p     # tape-like density for the big hits: same peak, more body
# ---------------------------------------------------------------- struck things, whooshes, tubes
def modal(f,t60,amp,dur=None,seed=0,att=.0003,jit=0.): # ring of damped modes
    r=rng(seed); dur=dur or max(t60)*1.15; t=np.arange(int(dur*SR))/SR; y=sum(a*np.sin(TAU*fi*(1+jit*r.normal())*t+r.random()*.6)*np.exp(-6.91*t/T) for fi,T,a in zip(f,t60,amp)); return y*np.minimum(1,t/att)*np.minimum(1,(dur-t)/.005)
def tick(lo,hi,ms,seed,shape=1.): n=int(ms*8e-3*SR)+64; t=np.arange(n)/SR; return bp(rng(seed).normal(size=n),lo,min(hi,22000))*np.exp(-t/(ms*1e-3)*shape)*np.minimum(1,t/.0002)
def whoosh(tp,rise,fall,lo,hi,seed,body=.7,sub=0.,az=(-.2,2.6),q=.9,peakpow=3.): # returns (start time, stereo): air + body + sub share one peak at tp
    t0,t1=tp-rise,tp+fall*3.2; t=grid(t0,t1); e=np.where(t<tp,np.clip((t-t0)/rise,0,1)**peakpow,np.exp(-(t-tp)/(fall*.6))); fade=np.minimum(1,(t1-t)/.05); n=len(t); F=lambda tt: lo*(hi/lo)**(ctl([(t0,.0),(tp,1.),(t1,.05)],tt))
    air=tvf(rng((seed,1)).normal(size=n),lambda T,f: np.exp(-.5*(np.log2(np.maximum(f,5)/F(T))/q)**2),t0)*.5; e2=np.where(t<tp+.03,np.clip((t-t0-.03)/rise,0,1)**peakpow,np.exp(-(t-tp-.03)/(fall*.9))); b=bp(rng((seed,2)).normal(size=n),140,520)*e2*body*1.2
    a=ctl([(t0,az[0]),(tp,(az[0]+az[1])/2),(t1,az[1])],t); y=place(air*e+b,a)
    if sub: f=ctl([(t0,sub),(t1,sub*.8)],t); y+=(np.sin(TAU*np.cumsum(f)/SR)*e2*.9)[:,None]
    return t0,y*fade[:,None]
def comb(x,d,g,taps=1): # copies delayed by d seconds (may vary per sample), each g times the last
    o=x.copy()
    for k in range(1,taps+1):
        for c in range(x.shape[1]): o[:,c]+=g**k*frac(x[:,c],np.broadcast_to(k*d*SR,len(x)))
    return o
# ---------------------------------------------------------------- rooms
def room(t60,dur,seed,pre=0.,early=(),dens=1.,hpf=80,bright=0.,build=0.):
    """impulse response (stereo) from octave decay times {Hz:s}; early=[(s,dB,pan -1..1)]"""
    n=int(dur*SR); t=np.arange(n)/SR; fs=sorted(t60); o=np.zeros((n,2)); r=rng(seed); z=r.normal(size=(n,2));
    if dens<1: z*=(r.random((n,1))<ctl([(0,dens),(dur*.4,1)],t)[:,None])
    Z=sf.rfft(z,axis=0,workers=W); f=np.arange(n//2+1)*SR/n; lf=np.log2(np.maximum(f,10)); c=np.log2(fs)
    for i,fi in enumerate(fs): # raised-cosine octave windows that sum to one
        u=lf-c[i]; w=np.where(np.abs(u)<1,np.cos(np.pi/2*np.clip(u,-1,1))**2,0); w=np.where((i==0)&(u<0)|(i==len(fs)-1)&(u>0),1,w); o+=sf.irfft(Z*w[:,None],n,axis=0,workers=W)*np.exp(-6.91*t/t60[fi])[:,None]*db(bright*(c[i]-10))
    if build: o*=(1-np.exp(-t/build))[:,None]
    o/=np.sqrt((o**2).sum(0).mean()); o=np.concatenate([np.zeros((int(pre*SR),2)),o])     # unit energy, so a send of 0 dB is as loud as the dry sound
    for s,g,p in early: o[int(s*SR)]+=db(g)*np.array([np.cos((p+1)*np.pi/4),np.sin((p+1)*np.pi/4)])*1.4
    o=hp(o,hpf); return o/np.sqrt((o**2).sum(0).mean())
def conv(x,ir): return np.stack([ss.oaconvolve(x[:,c],ir[:,c]) for c in (0,1)],1)
# ---------------------------------------------------------------- the desk
class Bus:
    def __init__(b,dur): b.n=int(dur*SR); b.x=np.zeros((b.n+4*SR,2))
    def add(b,t0,x,g=0.):
        x=x[:,None].repeat(2,1) if x.ndim==1 else x; i=int(round(t0*SR)); j=max(0,-i); x=x[j:]; i=max(i,0); m=min(len(x),len(b.x)-i)
        if m>0: b.x[i:i+m]+=x[:m]*db(g)
    def cut(b,t0,t1): return b.x[int(t0*SR):int(t1*SR)].copy()
def shape(x,t0,e): t=t0+np.arange(len(x))/SR; g=db(ctl(e,t)); return x*(g[:,None] if x.ndim==2 else g)     # e in dB
def edges(x,a=.02,b=.02): n=len(x); t=np.arange(n)/SR; g=sm(t/a)*sm((n/SR-t)/b); return x*(g[:,None] if x.ndim==2 else g)
# ---------------------------------------------------------------- loudness (ITU-R BS.1770) and master
_K1=([1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]); _K2=([1.,-2.,1.],[1,-1.99004745483398,.99007225036621])
def kw(x): return ss.lfilter(*_K2,ss.lfilter(*_K1,x,axis=0),axis=0)
def momentary(x,win=.4,hop=.1): # LUFS curve
    x=x[:,None].repeat(2,1) if x.ndim==1 else x; p=(kw(x)**2).sum(1); c=np.concatenate([[0],np.cumsum(p)]); w,h=int(win*SR),int(hop*SR); i=np.arange(0,max(1,len(p)-w+1),h); return -.691+10*np.log10(np.maximum((c[np.minimum(i+w,len(p))]-c[i])/w,1e-14))
def integrated(x):
    L=momentary(x); P=10**((L+.691)/10); a=L>-70; g=-.691+10*np.log10(P[a].mean())-10; a&=L>g; return -.691+10*np.log10(P[a].mean())
def lra(x): L=momentary(x,3.,.1); L=L[L>-70]; g=10*np.log10((10**(L/10)).mean())-20; L=L[L>g]; return np.percentile(L,95)-np.percentile(L,10)
def lv(x,lufs,how=90): # set a layer so the loud part of its 0.4 s loudness curve sits at `lufs`: faders in mix.py then read in LUFS
    m=momentary(x if len(x)>.45*SR else np.concatenate([x,np.zeros((int(.45*SR),)+x.shape[1:])])); return x*db(lufs-(m.max() if how=='max' else np.percentile(m,how)))
def truepeak(x): return max(float(np.abs(ss.resample_poly(x[i:i+SR*10+200],4,1,axis=0)).max()) for i in range(0,len(x),SR*10))
def limiter(x,ceil=-1.7,look=.003,rel=.12): # look-ahead gain computer on the 4x oversampled peak
    n=len(x); pk=np.zeros(n); B=SR*10
    for i in range(0,n,B): a,b=max(0,i-64),min(n,i+B+64); u=np.abs(ss.resample_poly(x[a:b],4,1,axis=0)).max(1).reshape(-1,4).max(1); m=min(B,n-i); pk[i:i+m]=u[i-a:i-a+m]
    g=np.minimum(1,db(ceil)/np.maximum(pk,1e-9)); w=int(look*SR); g=minimum_filter1d(g,2*w+1); G=-todb(g); a=np.exp(-1/(rel*SR)); H=100; q=G[:n//H*H].reshape(-1,H).max(1); r=np.empty(len(q)); c=0.; k=a**H
    for i,v in enumerate(q): c=max(v,c*k); r[i]=c
    r=np.interp(np.arange(n),(np.arange(len(q))+.5)*H,r); G=np.maximum(G,r); h=np.hanning(2*w+1)[1:-1]; h/=h.sum(); G=ss.oaconvolve(np.pad(minimum_filter1d(-G,2*w+1),w-1,'edge'),h,'valid')[:n]; return x*db(G)[:,None],G
