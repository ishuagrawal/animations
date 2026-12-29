"""Lays white water over the frames under the sewer's river, after they are rendered: froth.py river|weir SRC DST. weir: the spray that stands over the foot of the fall and closes round us as we land. The air our own plunge took down, clearing within a second."""
import sys,os,glob,numpy as np; R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[R,R+'/post']; os.chdir(R)
import grade,shutil,OpenEXR, ride.trunkcam as TC; from ride.whitewater import white, bubbles
HIT=float(TC.Q['hit']); COL=np.array([.72/.86,.76,.56/1.2])
def air(f): return float(np.interp(f,[HIT-4,HIT+2,HIT+5,HIT+10,HIT+17],[4.5,3.4,1.5,.5,0.]))
def cam(f): q=TC.camera(f); return q['pos'],q['dir'],q['up'],q['fov']
def cloud(f): # bubbles hung round our track, rising
    g=np.random.default_rng(12); n=70000; a=HIT-6+34*g.random(n)**1.4; E=np.array([TC.camera(q)['pos'] for q in np.arange(HIT-8,HIT+40)]); c=np.stack([np.interp(a,np.arange(HIT-8,HIT+40),E[:,i]) for i in range(3)],1); cl=g.integers(0,500,n); o=g.normal(size=(500,3))[cl]*.22+g.normal(size=(n,3))*.07; P=c+o; P[:,2]+=(.0035+.004*g.random(n))*(f-HIT); r=.00045*np.exp(g.normal(0,.6,n)); return P,r,(.5+.8*np.clip(o[:,2]*2.5+.3,0,1))*np.exp(g.normal(0,.6,n))*float(np.interp(f,[HIT-4,HIT+9,HIT+20],[1.,.8,.0]))
def one(f,src,dst): # colour at the exposure the frame is shown at, so the cloud is given in final light
    x=grade.read(f'{src}/f{f:05d}.exr'); z=dict(np.load(f'{src}/f{f:05d}.npz')); g=2.**-float(z['ev']); P,r_,l=cloud(f); near=bubbles(x.shape[:2],cam,f,.24,P,r_,l*.9,(.86,.90,.62)); x=white(x/g,f,cam,.3,air(f),COL*float(np.interp(f,[HIT-2,HIT+14],[1.5,.8])),size=.42,rise=.004,gain=.75,near=near)*g; OpenEXR.File(dict(compression=OpenEXR.DWAA_COMPRESSION,type=OpenEXR.scanlineimage),dict(RGB=np.ascontiguousarray(x.astype(np.float16)))).write(f'{dst}/f{f:05d}.exr'); np.savez_compressed(f'{dst}/f{f:05d}.npz',**z)
PL=float(TC.Q['plunge'])
def weir(f,src,dst):
    x=grade.read(f'{src}/f{f:05d}.exr'); z=dict(np.load(f'{src}/f{f:05d}.npz')); g=2.**-float(z['ev']); g_=np.random.default_rng(8); n=60000; E=np.array([TC.camera(q)['pos'] for q in np.arange(PL-24,PL+14)]); a=PL-14+26*g_.random(n)**.8; c=np.stack([np.interp(a,np.arange(PL-24,PL+14),E[:,i]) for i in range(3)],1); P=c+g_.normal(size=(n,3))*[.9,.9,.6]; P[:,2]+=.05*(f-PL)*g_.random(n)
    A=float(np.interp(f,[PL-21,PL-13,PL-8,PL-4,PL-2,PL],[0.,.13,.45,1.3,2.8,5.])); near=bubbles(x.shape[:2],cam,f,.30,P,.0011*np.exp(g_.normal(0,.6,n)),.75*np.exp(g_.normal(0,.5,n))*float(np.interp(f,[PL-22,PL-12,PL-6,PL],[0.,.14,.5,1.])),(.60,.80,.95)); x=white(x/g,f,cam,.30,A,np.array([.60,.80,.95]),near=near,rise=.012)*g
    OpenEXR.File(dict(compression=OpenEXR.DWAA_COMPRESSION,type=OpenEXR.scanlineimage),dict(RGB=np.ascontiguousarray(x.astype(np.float16)))).write(f'{dst}/f{f:05d}.exr'); np.savez_compressed(f'{dst}/f{f:05d}.npz',**z)
if __name__=='__main__':
    m,s,d=sys.argv[1:4]; os.makedirs(d,exist_ok=True)
    for q in sorted(glob.glob(s+'/f*.npz')): (one if m=='river' else weir)(int(os.path.basename(q)[1:6]),s,d)
