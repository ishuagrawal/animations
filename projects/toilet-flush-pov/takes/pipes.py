"""The house drain in one take: trapway, PVC, stack, clay (layouts/pipes.py, simulation in cache/pipes)."""
import os, importlib, numpy as np, layouts.pipes as L
from ride.camera import SmoothCam
C=os.environ.get('PIPES',os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/cache/pipes2'); Z=L.zone; DX=L.dx
import ride.trunkcam as TC
I=lambda xs,ys: (lambda s: np.interp(s,xs,ys))
_S=np.load(C+'/ride.npz')['S']; NF=len(_S); N0=int(round(NF-1-TC.frame_at(float(_S[-1])))); _FE=NF-1-N0        # our frame N0+f and frame f of the sewer take are the same moment
def _next(k): return TC.camera(_FE+k)                                                             # k frames after our last one, on the sewer's own path
cam=SmoothCam(L.path,C+'/ride.npz',L.bore,gaze=I([0,.75,1.1,21],[6.5,6.,5.5,5.5]),steady=3.,roll=I([0,.8,8.,8.6,14.6,15.2,21],[10.,9.,9.,14.,14.,9.,9.]),sway=1.1,end=(_next,44),
    eye=I([0,.6,.8,8.1,8.5,14.5,15.0,16],[.004,.006,.034,.036,.006,.006,.030,.036]),pull=I([0,.6,.8,8.1,8.7,14.3,15.0],[.25,.25,1,1,.25,.25,1]),
    look=I([0,.7,1.,8.0,8.3,8.7,14.2,14.7,15.2,20],[.07,.07,.15,.15,.12,.30,.30,.14,.16,.24]),
    fov=I([0,.7,1.,8.2,8.8,14.4,15.4,20],[108,108,102,102,110,110,102,98]),
    pitch=I([0,.7,1.,2.3,2.65,3.6,4.0,8.1,8.5,14.5,15.2,20],[0,0,5,5,-3,-1,5,5,0,0,7,5]),margin=I([0,.7,.8,15.8,16],[.010,.010,.012,.012,.02]))
def camera(f): return cam(f)
def water(f): c=f'{C}_c/f{f:05d}.npz'; return c if os.path.exists(c) else f'{C}/f{f:05d}.npz'   # _c: same water, crests held below the eye (tools/calm.py)
def vblur(f): s=cam.FS[min(f,NF-1)]; return Z['stack'][0]-.1<s<Z['base'][1]+.2        # falling water shears past us, so blur it per vertex there
SH=I([0,.7,1.,8.0,8.5,14.6,15.2,16],[.30,.28,.20,.20,.12,.12,.17,.15])   # short, like an action camera: the walls are only centimetres away
def shutter(f): return float(SH(cam.FS[max(0,min(int(f),NF-1))]))
def exposure(f): return 0.
WATER=dict(tint=(.62,.90,.95),density=6.)     # the faint aqua of deep clean water, so the stream stands clear of the white pipe
def _npz(f): p=water(f); return np.load(p) if 0<=f<NF and os.path.exists(p) else None
def build(K):
    global sets; sets=[]; F=getattr(K,'todo',[0,NF-1]); s=[cam.FS[min(f,NF-1)] for f in (min(F),max(F))]
    for n,a,b in (('pvc',-.1,8.35),('geode',8.0,15.9),('roots',15.7,99)):   # only the worlds this batch of frames can see
        if s[1]>a-1.5 and s[0]<b+.3: m=importlib.import_module('sets.'+n); m.build(K,L); sets.append(m)
def frame(K,f):
    c=K.scene().cycles; c.max_bounces,c.transmission_bounces,c.diffuse_bounces,c.glossy_bounces,c.adaptive_threshold=(9,7,3,3,.08) if cam.FS[min(f,NF-1)]<8.1 else (12,8,4,4,.05)   # light in a white tube of water bounces for ever; this is where the eye stops noticing
    for m in sets:
        if hasattr(m,'frame'): m.frame(K,L,f,cam.FS[min(f,NF-1)])
    global tee; tee=globals().get('tee'); q=cam(f); s=q['s']; e=float(np.interp(s,[8.12,8.255,8.62,9.0],[0.,1.,.6,0.]))      # the tee into the stack: daylight falls down the vent above it, or we would cross it blind
    if tee is None or tee.name not in K.D.objects: tee=K.light('POINT',(0,0,0),None,0.,(.72,.86,1.),.012,name='tee day'); tee.visible_camera=tee.visible_glossy=tee.visible_transmission=False
    tee.location=np.asarray(q['pos'])+np.asarray(q['up'])*.010-np.asarray(q['dir'])*.016; tee.data.energy=.22*e; tee.hide_render=e<=0
