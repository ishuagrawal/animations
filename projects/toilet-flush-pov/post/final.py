"""Finishing: linear EXR frames -> film.

    final.py --table post/edit.json --audio X.wav --out film.mp4 [--range a b] [--scale .5] [--jobs N] [--share small.mp4] [--png DIR]
    final.py --table post/edit.json --still F [--out x.png]        one film frame            --sheet a,b,c --out x.png   several, tiled
    final.py --template                                            print a table for the whole route
    final.py --check                                               list takes, film ranges, missing frames

TABLE (json). Everything but takes is optional; every value under "look" can also be given per take.
  takes: [ {name, dir, first, last,          frames of this take used, inclusive (files dir/f00000.exr + .npz)
            overlap, join,                   how it meets the take BEFORE it: overlap film frames shared by both, join = dark | wash | cut; dip = how far a dark join sinks (0..1, .8)
            camera: "pipes",                 takes/NAME.py with camera(f): gives gravity, bank, rush and fov to the window water (needs no Blender)
            fov,                             degrees across, if there is no camera
            events: [[f,kind,strength,dur,x,y] ...]   in this take's own frame numbers (see lens.py: splash spray surface dive wash dry)
            line:   [[f,height,tilt,wave] ...]        water level crossing the lens, between the first and last key given; null height ends a stretch
            accel:  [[f,x,y,rush] ...]                overrides what the camera gives: apparent gravity on the glass in g, outward rush
            ev:     [[f,stops] ...]                   exposure on top of the frame's own
            haze, water, ...} ]              look overrides
  events / ev / accel:   the same, in film frames
  look: see LOOK below. Frames are numbered from 0 at 24 fps."""
import sys, os, json, argparse, subprocess, math, time, types, importlib, hashlib, numpy as np
for v in ('OPENBLAS_NUM_THREADS','OMP_NUM_THREADS','VECLIB_MAXIMUM_THREADS'): os.environ.setdefault(v,'1')
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[p for p in (ROOT,ROOT+'/post') if p not in sys.path]
import ctypes as C, lens, grade
from lens import L, p, F, f_
FPS=24
LOOK=dict(
    haze=None,              # {col:[r,g,b] linear, dens: per metre, start: m, max: 0..1 (.85: a lamp in the distance always shows), lit: 0..1 how much the haze follows the light of the picture, sky: m used for empty depth, floor:[z,falloff] densest below world height z}
    water=dict(col=[.030,.031,.025],ext=[1.25,1.13,1.4],far=1.,mag=1.24,soft=1.1,murk=.35,lit=.27),   # below the waterline: colour it fades to and extinction per metre, longest path in water (m), flat-port magnification, softness, murk = share of light scattered on the way (lowers contrast even close up), lit = how much the water glows with the light around
    barrel=.06, fringe=.0011, vignette=.10,
    glow=1., halo=1.,       # bloom and red halation from real highlights only
    knee=[3.,9.],           # exposed linear level where highlights start to glow, and where fully
    wet=1.,                 # how much of the water on the glass there is: 0 none, 1 as simulated
    grain=.011, chroma=.35, # noise in display values at black; share of colour noise
    lag=.35,                # s, how slowly exposure follows its curve (0 = exactly)
    auto=0., key=.16,       # 0..1 share of metered auto exposure, and the level it aims at
    power=1.22, sat=1.28, slope=1.,   # AgX look, the defaults of grade.agx
    pupil=9., rays=56, meniscus=44., ripple=1., sharp=.12)

# ---------------------------------------------------------------- the table
def keys(K,f,d=None): # [[f,a,b..]..] -> linear interpolation, ends held
    if not K: return d
    K=sorted(K,key=lambda k:k[0]); x=[k[0] for k in K]; return np.array([np.interp(f,x,[float(k[i]) for k in K]) for i in range(1,len(K[0]))])
def linekeys(K,f): # waterline: a null height ends a stretch
    if not K: return None
    K=sorted(K,key=lambda k:k[0])
    for a,b in zip(K,K[1:]):
        if a[0]<=f<=b[0] and a[1] is not None and b[1] is not None: w=(f-a[0])/max(1,b[0]-a[0]); g=lambda k,i,d: float(k[i]) if len(k)>i else d; return tuple(round(g(a,i,d)*(1-w)+g(b,i,d)*w,4) for i,d in ((1,0.),(2,0.),(3,.4)))
    return None
def camera_of(name): # a take's camera(f) without Blender: bpy and friends are stand-ins
    for m in ('bpy','mathutils','bmesh','OpenImageIO'):
        if m not in sys.modules:
            try: importlib.import_module(m)
            except Exception: sys.modules[m]=type('Stub',(types.ModuleType,),{'__getattr__':lambda q,k: (_ for _ in ()).throw(AttributeError(k)) if k.startswith('__') else type(k,(),{'__init__':lambda *a,**b:None})})(m)
    sys.path[:0]=[q for q in (ROOT+'/blender',) if q not in sys.path]
    try: return importlib.import_module('takes.'+name).camera
    except Exception as e: print(f'  no camera from takes/{name}.py ({type(e).__name__}: {e}); using plain gravity',flush=True); return None
class Film:
    def __init__(s,path):
        s.path=path; T=json.load(open(path)) if isinstance(path,str) else path; s.T=T; s.look={**LOOK,**T.get('look',{})}; s.takes=[]; at=0
        for i,t in enumerate(T['takes']):
            t=dict(t); t['dir']=t['dir'] if os.path.isabs(t['dir']) else os.path.join(ROOT,t['dir']); o=int(t.get('overlap',0)) if i else 0; t['overlap']=o; t['join']=t.get('join','dark'); at-=o; t['at']=at; t['n']=int(t['last'])-int(t['first'])+1; at+=t['n']; t['look']={**s.look,**{k:t[k] for k in LOOK if k in t}}; t['look']['water']={**LOOK['water'],**(t['look'].get('water') or {})}; s.takes.append(t)
        s.n=at
    def at(s,F): # film frame -> [(take, its frame, weight)]
        r=[(t,int(t['first'])+F-t['at']) for t in s.takes if t['at']<=F<t['at']+t['n']]
        if len(r)<2: return [(*q,1.) for q in r]
        (a,fa),(b,fb)=r[-2:]; w=(F-b['at']+1)/(b['overlap']+1); w=w*w*(3-2*w); return [(a,fa,1-w),(b,fb,w)]
    def events(s):
        E=[]; g=lambda e,o: dict(f=int(round(e[0]+o)),kind=e[1],k=float(e[2]) if len(e)>2 else 1.,dur=int(e[3]) if len(e)>3 and e[3] else None,at=[float(e[4]),float(e[5])] if len(e)>5 else None)
        for t in s.takes:
            E+=[g(e,t['at']-int(t['first'])) for e in t.get('events',[]) if int(t['first'])<=e[0]<=int(t['last'])]
            if t['join']=='wash' and t['overlap']: E.append(dict(f=max(0,t['at']-3),kind='wash',k=1.,dur=t['overlap']+4))   # covers before the first shared frame, drains after the last
        E+=[g(e,0) for e in s.T.get('events',[])]; return sorted(E,key=lambda e:e['f'])
    def veil(s,F_): # 0..1 thickness of the water slapping over at a wash join
        return max([0.]+[min(1.,1.6*max(0.,1-abs((F_-t['at']+1)/(t['overlap']+1)*2-1)*.8)) for t in s.takes if t['join']=='wash' and t['at']-1<=F_<=t['at']+t['overlap']])
    def motion(s): # per film frame: apparent gravity on the glass, rush, waterline, fov, camera height and tilt for height haze
        A=np.tile([0.,-1.,0.],(s.n,1)); LN=[None]*s.n; fov=np.full(s.n,100.); cam=[None]*s.n
        for t in s.takes:
            fs=np.arange(t['n'])+int(t['first']); c=camera_of(t['camera']) if t.get('camera') else None; o=t['at']; a=None
            if c:
                try:
                    q=[c(int(f)) for f in np.r_[fs[0]-1,fs,fs[-1]+1]]; P=np.array([k['pos'] for k in q],float); D=np.array([k['dir'] for k in q],float); D/=np.linalg.norm(D,axis=1)[:,None]; U=np.array([k['up'] for k in q],float); R=np.cross(D,U); R/=np.linalg.norm(R,axis=1)[:,None]; U=np.cross(R,D); V=np.gradient(P,axis=0); from scipy.ndimage import gaussian_filter1d as gs; ac=gs(np.gradient(V,axis=0),2.,axis=0); sc=max(np.median(np.linalg.norm(V,axis=1)),1e-6)
                    x=ac/sc/.10  # film-time acceleration relative to the going speed: changing speed by a tenth per frame reads as 1 g, whatever the scale of the place
                    G=np.array([0,0,-1.])-np.clip(x,-3,3); a=np.stack([(G*R).sum(1),(G*U).sum(1),np.clip((x*D).sum(1),0,3)+.25*np.clip((V*D).sum(1)/sc,0,3)],1)[1:-1]; fov[o:o+t['n']]=[k.get('fov',100) for k in q[1:-1]]
                    for i,k in enumerate(q[1:-1]): cam[o+i]=(P[i+1],R[i+1],U[i+1],D[i+1])
                except Exception as e: print(f'  camera of {t["camera"]} failed: {type(e).__name__} {e}',flush=True)
            if t.get('fov'): fov[o:o+t['n']]=t['fov']
            if a is not None: A[o:o+t['n']]=a
            if t.get('accel'): A[o:o+t['n']]=[keys(t['accel'],f) for f in fs]
            for i,f in enumerate(fs): LN[o+i]=linekeys(t.get('line'),f) or LN[o+i]
        if s.T.get('accel'): A=np.array([keys(s.T['accel'],f) for f in range(s.n)])
        s.fov=fov; s.cam=cam; s.line=LN; s.acc=A; return A,LN
    def exposure(s): # stops per film frame: the frame's own + curves, optionally metered, then the lag of a camera that needs a moment
        E=np.zeros(s.n); W=np.zeros(s.n); tau=np.full(s.n,s.look['lag'])
        for t in s.takes:
            L_=t['look']
            for i in range(t['n']):
                f=int(t['first'])+i; F_=t['at']+i; q=f'{t["dir"]}/f{f:05d}.npz'; e=0.
                if os.path.exists(q):
                    with np.load(q) as z: e=float(z['ev'])
                    if L_['auto']: e+=L_['auto']*float(np.clip(math.log2(L_['key']/meter(t['dir'],f))-e,-4,4))
                if t.get('ev'): e+=float(keys(t['ev'],f)[0])
                w=next((w for a,b,w in s.at(F_) if a is t),1.); E[F_]+=e*w; W[F_]+=w; tau[F_]=L_['lag']
        E/=np.maximum(W,1e-6)
        if s.T.get('ev'): E+=[float(keys(s.T['ev'],f)[0]) for f in range(s.n)]
        o=E.copy(); x=E[0] if s.n else 0; v=0.
        for i in range(s.n): # slightly underdamped second-order follower: a real meter overshoots a hair
            if tau[i]<=0: x=E[i]; v=0
            else:
                for _ in range(4): w=1.9/tau[i]; v+=(w*w*(E[i]-x)-1.6*w*v)/FPS/4; x+=v/FPS/4
            o[i]=x
        s.ev=o; return o
    def prepare(s,log=lambda *a: print(*a,flush=True),upto=None): s.motion(); s.exposure(); s.glass=lens.Glass.simulate(max(s.n,1),s.events(),s.acc,s.line,log=log,upto=upto,par=s.T.get('glass',{})); return s
def meter(d,f): # centre-weighted log average, cached beside the glass
    q=f'{lens.CACHE}/meter'; os.makedirs(q,exist_ok=True); src=f'{d}/f{f:05d}.exr'; k=f'{q}/{hashlib.md5((src+str(os.path.getmtime(src))).encode()).hexdigest()[:16]}'
    if os.path.exists(k): return float(open(k).read())
    x=grade.read(src)[4::16,4::16]@np.array([.2126,.7152,.0722],np.float32); h,w=x.shape; y,z=np.mgrid[0:h,0:w]; g=np.exp(-2*((y/h-.5)**2+(z/w-.5)**2)*2); v=float(np.exp((np.log(np.clip(x,1e-4,8))*g).sum()/g.sum())); open(k,'w').write(repr(v)); return v

# ---------------------------------------------------------------- one frame
_N=None
def noise(): # sensor grain tile: slightly soft, so it survives the encoder
    global _N
    if _N is None: from scipy.ndimage import gaussian_filter; r=np.random.default_rng(99).standard_normal((1171,2017,3)).astype(np.float32); r=np.stack([gaussian_filter(r[...,i],.55,mode='wrap') for i in range(3)],-1); _N=F(r/r.std())
    return _N
def rays(h,w,fov): x=(np.arange(w,dtype=np.float32)+.5-w/2)/(w/2)*math.tan(math.radians(fov)/2); y=-(np.arange(h,dtype=np.float32)+.5-h/2)/(w/2)*math.tan(math.radians(fov)/2); return x[None],y[:,None]
def fogged(S,z,H,fov,cam): # haze by distance, optionally pooled near the floor, lit partly by what glows around it
    h,w=S.shape[:2]; x,y=rays(h,w,fov); d=np.minimum(z,H.get('sky',60.))*np.sqrt(1+x*x+y*y); t=np.maximum(d-H.get('start',0.),0)*H['dens']
    if H.get('floor') and cam is not None: P_,R,U,D=cam; z0,fall=H['floor']; dz=(R[2]*x+U[2]*y+D[2])/np.sqrt(1+x*x+y*y); a=(P_[2]-z0)/fall; b=dz*d/fall; e=np.exp(-np.clip(a,-3,9)); b=np.where(np.abs(b)<1e-3,1e-3,b); t=t*np.clip(e*(1-np.exp(-np.clip(b,-6,30)))/b,0,20)
    from scipy.ndimage import gaussian_filter; T=np.exp(-t); T=np.maximum(gaussian_filter(T,1.3*h/1080),1-H.get('max',.85))[...,None]   # depth has one sample a pixel; softened so edges do not sparkle
    c=np.asarray(H['col'],np.float32); lit=H.get('lit',.6)
    if lit>0: q=F(np.minimum(small(S,h//135),8.)); m=float(q.mean())+1e-6; L.blur(p(q),q.shape[1],q.shape[0],f_(q.shape[0]*.12)); b=np.zeros((h,w,3),np.float32); L.addup(p(b),w,h,p(q),q.shape[1],q.shape[0],f_(1.)); c=c*((1-lit)+lit*(b.mean(-1,keepdims=True)/m))
    return (S*T+c*(1-T)).astype(np.float32)
def load(t,f,cam,fov): # some stretches of a take exist a second time, seen from the other side of the water: 'alt': [{dir, a, b, fade}] uses those for frames a..b, eased in and out over 'fade' frames
    S,Z,q=load_(t,f,cam,fov)
    for v in t.get('alt',[]):
        a,b,(i,o_)=v['a'],v['b'],(v['fade'] if hasattr(v['fade'],'__len__') else (v['fade'],v['fade'])); w=min(1.,(f-a+1)/(i+1) if i else float(f>=a),(b-f+1)/(o_+1) if o_ else float(f<=b))
        if w<=0: continue
        w=w*w*(3-2*w); B,Zb,qb=load_({**t,'dir':os.path.join(ROOT,v['dir'])},f,cam,fov); e=float(np.load(qb+'.npz')['ev'])-float(np.load(q+'.npz')['ev'])+float(v.get('ev',0)); B=B*np.float32(2.**e)
        if B.shape!=S.shape: C_=np.zeros_like(S); L.addup(p(C_),S.shape[1],S.shape[0],p(F(B)),B.shape[1],B.shape[0],f_(1.)); B=C_
        S=S*np.float32(1-w)+B*np.float32(w); Z=None
    return S,Z,q
def load_(t,f,cam,fov): # picture, and the same picture as seen through water when a line crosses the lens
    q=f'{t["dir"]}/f{f:05d}'; S=np.clip(np.nan_to_num(grade.read(q+'.exr'),posinf=3e3),0,3e3);   # half floats overflow on the sun
    Z=None; H=t['look']['haze']
    if H:
        with np.load(q+'.npz') as z: Z=z['z'].astype(np.float32)
        S=fogged(S,Z,H,fov,cam)
    return S,Z,q
def frame(film,F_,scale=1.,parts=None): # film frame -> uint8 RGB
    o=film.at(F_); assert o,f'no take at film frame {F_}'; W,Hh=int(round(1920*scale/2))*2,int(round(1080*scale/2))*2; S=U=None; cam,fov,ln=film.cam[F_],float(film.fov[F_]),film.line[F_]; L_=o[-1][0]['look'] if o[-1][2]>=.5 else o[0][0]['look']; ev=2.**float(film.ev[F_])
    for t,f,w in o:
        try: A,Z,q=load(t,f,cam,fov)
        except Exception as e:
            if film.T.get('missing')!='black': raise FileNotFoundError(f'{t["dir"]}/f{f:05d}.exr ({e})')
            A=np.zeros((Hh,W,3),np.float32); Z=None; q=None
        if len(o)>1: A=A*w*((1-o[-1][0].get('dip',.8)*(4*w*(1-w))**1.5) if o[-1][0]['join']=='dark' else 1.)   # a dark join also dips the light, on top of the take's own darkness
        if S is not None and S.shape!=A.shape: B=np.zeros_like(S); L.addup(p(B),S.shape[1],S.shape[0],p(F(A)),A.shape[1],A.shape[0],f_(1.)); A=B
        S=A if S is None else S+A
        if ln is not None and Z is None and q:
            with np.load(q+'.npz') as z: Z=z['z'].astype(np.float32)
    S=F(S)*np.float32(ev)
    for t,f,w in o:
        if t.get('wb'): S=S*(1+(keys(t['wb'],f)-1)*w).astype(np.float32)   # white balance of a take, keyed: [[frame,r,g,b]..]
    S=F(np.ascontiguousarray(S))
    if ln is not None:
        X=L_['water']; x,y=rays(*S.shape[:2],fov); d=(np.minimum(Z,X['far']) if Z is not None and Z.shape==S.shape[:2] else np.full(S.shape[:2],1.,np.float32))*np.sqrt(1+x*x+y*y); from scipy.ndimage import gaussian_filter; d=gaussian_filter(d,3*S.shape[0]/1080); T=np.exp(-d[...,None]*np.asarray(X['ext'],np.float32)); b=small(S,S.shape[0]//68); m=b.mean((0,1)); L.blur(p(b),b.shape[1],b.shape[0],f_(7.)); q=np.asarray(X['col'],np.float32); g=np.zeros_like(S); c=F((q*ev*.6+X['lit']*q/q.max()*(b.mean(-1,keepdims=True)*.6+float(m.mean())*.4))); L.addup(p(g),S.shape[1],S.shape[0],p(c),b.shape[1],b.shape[0],f_(1.)); U=F(S*T+g*(1-T))   # the water glows with whatever light is about
        for t,f,w in o:                                                  # a take can bring the real view from below the surface: 'under': {dir, off, ev}
            q=t.get('under'); q=q and os.path.join(ROOT,q['dir'])+f'/f{f+int(q.get("off",0)):05d}'
            if q and os.path.exists(q+'.exr'):
                with np.load(q+'.npz') as z: e=float(z['ev'])
                B=np.clip(np.nan_to_num(grade.read(q+'.exr'),posinf=3e3),0,3e3)*np.float32(2.**(e+float(t['under'].get('ev',0))+(float(keys(t['ev'],f)[0]) if t.get('ev') else 0))); wb=t['under'].get('wb') or (keys(t['wb'],f) if t.get('wb') else None); B=B*np.asarray(wb,np.float32) if wb is not None else B; U=np.zeros_like(S); L.addup(p(U),S.shape[1],S.shape[0],p(F(B)),B.shape[1],B.shape[0],f_(1.)); X=dict(X,murk=0.)
        if X['murk']: b=F(b*.75+m*.15); U*=np.float32(1-X['murk']); L.addup(p(U),S.shape[1],S.shape[0],p(b),b.shape[1],b.shape[0],f_(X['murk']))
    v=film.veil(F_); G=film.glass.window(F_,W,hfov=fov,men=L_['meniscus'],mag=lens.flatport(ln,L_['water']['mag']),ap=L_['pupil'],N=L_['rays'],ripple=L_['ripple']*(1+1.3*v))
    O=lens.shoot(S,G,U,ap=L_['pupil'],N=L_['rays'],barrel=L_['barrel'],ca=L_['fringe'],mag=lens.flatport(ln,L_['water']['mag']),ulod=L_['water']['soft'],size=(W,Hh))
    if v>0: b=small(O,Hh//68); L.blur(p(b),b.shape[1],b.shape[0],f_(2.5)); O*=np.float32(1-.55*v); L.addup(p(O),W,Hh,p(b),b.shape[1],b.shape[0],f_(.55*v))   # a join under water that tumbles: full of air, it scatters
    return finish(O,L_,F_)
def small(S,k): h,w=S.shape[:2]; k=max(1,k); return F(S[:h//k*k,:w//k*k].reshape(h//k,k,-1,k,3).mean((1,3)))
def finish(O,L_,F_):
    H,W=O.shape[:2]; k=max(1,H//360); lo,hi=L_['knee']
    if L_['sharp']: q=O.copy(); L.blur(p(q),W,H,f_(1.1*H/1080)); d=O-q; m=.25*np.minimum(O,q); O=F(O+np.clip(d,-m,m)*L_['sharp']*4)     # in-camera sharpening, limited so edges do not ring
    if L_['glow'] or L_['halo']: # highlights only: tight red halation, then three widths of glow
        q=np.empty((H//k,W//k,3),np.float32); L.hot(p(O),W,H,k,f_(lo),f_(hi),f_(40.),f_(130.),p(q)); h=q.shape[0]
        if q.max()>0:
            for r,a in ((.0045,np.array([.030,.008,.004])*L_['halo']),(.012,np.array([.022,.018,.016])*L_['glow']),(.045,np.array([.014,.0135,.013])*L_['glow']),(.17,np.array([.0075,.0078,.0082])*L_['glow'])):
                m=max(1,int(h*r/3)); b=q[:h//m*m,:q.shape[1]//m*m].reshape(h//m,m,-1,m,3).mean((1,3)) if m>1 else q.copy(); b=F(b); L.blur(p(b),b.shape[1],b.shape[0],f_(max(.6,h*r/m))); b=F(b*a.astype(np.float32)); L.addup(p(O),W,H,p(b),b.shape[1],b.shape[0],f_(1.))
    N=noise(); r=np.random.default_rng([4,F_]); o=np.empty((H,W,3),np.uint8); A=np.ascontiguousarray(grade.A,float); B=np.ascontiguousarray(grade.AI,float)
    L.finish(p(O),W,H,p(A,C.c_double),p(B,C.c_double),f_(L_['power']),f_(L_['sat']),f_(L_['slope']),f_(L_['vignette']),f_(L_['grain']),f_(L_['chroma']),p(N),N.shape[1],N.shape[0],int(r.integers(N.shape[1])),int(r.integers(N.shape[0])),p(o,C.c_uint8)); return o

# ---------------------------------------------------------------- film
_F=None
def _init(path,black,upto): # each worker reads the finished pre-pass from the cache
    global _F; import io, contextlib
    with contextlib.redirect_stdout(io.StringIO()): _F=Film(path).prepare(log=None,upto=upto)
    if black: _F.T['missing']='black'
def _job(a): F_,sc=a; return frame(_F,F_,sc).tobytes()
TAG='setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'
V709=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv']
def master(out,w,h,audio,t0,dur,crf,preset): # raw RGB in on stdin
    c=['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(FPS),'-i','-']+(['-ss',f'{t0:.6f}','-t',f'{dur:.6f}','-i',audio] if audio else [])
    return c+['-map','0:v']+(['-map','1:a','-c:a','aac','-b:a','320k'] if audio else [])+['-vf','scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,'+TAG,'-c:v','libx264','-profile:v','high','-preset',preset,'-crf',str(crf),'-x264-params','keyint=48:aq-mode=3:deblock=-1,-1:psy-rd=1.0,0.12',*V709,'-movflags','+faststart',out]
def share(src,out,crf=26): subprocess.check_call(['ffmpeg','-y','-loglevel','error','-i',src,'-vf','scale=1280:-2:flags=lanczos,hqdn3d=1.5:1.5:3:3,'+TAG,'-c:v','libx264','-profile:v','high','-preset','slow','-crf',str(crf),'-maxrate','5M','-bufsize','10M','-pix_fmt','yuv420p',*V709,'-c:a','aac','-b:a','160k','-movflags','+faststart',out])
def template():
    T=[('bowl',372,0,'cut'),('pipes',708,12,'dark'),('trunk',336,8,'dark'),('plant',336,14,'wash'),('dawn',336,12,'dark')]; return json.dumps(dict(look={},takes=[dict(name=n,dir=f'frames/{n}',first=0,last=c+o-1,overlap=o,join=j,camera=n,events=[],ev=[]) for n,c,o,j in T],events=[]),indent=1)
def main():
    a=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter); g=a.add_argument
    g('--table',default=ROOT+'/post/edit.json'); g('--audio'); g('--out'); g('--share'); g('--range',nargs=2,type=int); g('--scale',type=float,default=1.); g('--jobs',type=int,default=6); g('--still',type=int); g('--sheet'); g('--cols',type=int,default=2); g('--png'); g('--crf',type=float,default=18); g('--preset',default='slow'); g('--missing',action='store_true',help='show black where a frame is not rendered yet'); g('--template',action='store_true'); g('--check',action='store_true'); o=a.parse_args()
    if o.template: return print(template())
    film=Film(o.table); film.T.update(missing='black') if o.missing else None
    if o.check:
        for t in film.takes: miss=[f for f in range(int(t['first']),int(t['last'])+1) if not os.path.exists(f'{t["dir"]}/f{f:05d}.npz')]; print(f'{t["name"]:10s} film {t["at"]:5d}-{t["at"]+t["n"]-1:5d}  ({t["at"]/FPS:6.2f}-{(t["at"]+t["n"])/FPS:6.2f} s)  join {t["join"]} {t["overlap"]}  missing {len(miss)} {miss[:6]}')
        return print(f'{film.n} frames, {film.n/FPS:.2f} s; events {len(film.events())}')
    from PIL import Image; film.prepare(upto=o.still if o.still is not None else max(int(x) for x in o.sheet.split(',')) if o.sheet else o.range[1] if o.range else None)
    if o.still is not None: t=time.time(); im=frame(film,o.still,o.scale); out=o.out or f'{ROOT}/out/shots/still_{o.still:05d}.png'; Image.fromarray(im).save(out); return print(out,f'{time.time()-t:.2f} s')
    if o.sheet:
        L_=[int(x) for x in o.sheet.split(',')]; im=[]; t=time.time()
        for f in L_: im.append(frame(film,f,o.scale))
        t=(time.time()-t)/len(L_); r=-(-len(im)//o.cols); h,w=im[0].shape[:2]; S=np.zeros((r*h,o.cols*w,3),np.uint8)
        for i,q in enumerate(im): S[i//o.cols*h:][:h,i%o.cols*w:][:,:w]=q
        out=o.out or ROOT+'/out/shots/sheet.png'; Image.fromarray(S).save(out); return print(out,f'{t:.2f} s a frame')
    a,b=o.range or (0,film.n-1); b=min(b,film.n-1); out=o.out or ROOT+'/film.mp4'; w,h=int(round(1920*o.scale/2))*2,int(round(1080*o.scale/2))*2; import multiprocessing as mp; todo=[(f,o.scale) for f in range(a,b+1)]; t=time.time()
    if o.png: os.makedirs(o.png,exist_ok=True)
    part=out[:-4]+'.part.mp4'; ff=subprocess.Popen(master(part,w,h,o.audio,a/FPS,(b-a+1)/FPS,o.crf,o.preset),stdin=subprocess.PIPE)
    try:
        with mp.get_context('spawn').Pool(o.jobs,_init,(o.table,o.missing,b)) as P:   # short batches, so finished frames never pile up behind the encoder
            n=0
            for i in range(0,len(todo),o.jobs*4):
                for x in P.imap(_job,todo[i:i+o.jobs*4]):
                    ff.stdin.write(x); (Image.frombytes('RGB',(w,h),x).save(f'{o.png}/f{todo[n][0]:05d}.png') if o.png else None); n+=1
                print(f'{n}/{len(todo)}  {(time.time()-t)/n:.2f} s a frame',flush=True)
        ff.stdin.close(); assert ff.wait()==0,'ffmpeg failed'; os.replace(part,out)
    finally: ff.poll() is None and ff.kill()
    s=o.share or out[:-4]+'_share.mp4'; share(out,s); print(out,s,f'{os.path.getsize(out)/1e6:.1f} MB, {os.path.getsize(s)/1e6:.1f} MB, {time.time()-t:.0f} s')
if __name__=='__main__': main()
