"""Water of the Geode Fall, seen from the falling eye: a ragged slug that has just left the pipe, simulated in the free-falling frame (no gravity).
It keeps the velocities it was released with (axial stretch g/v, outward spread, turbulence) and surface tension tears it into sheets, threads and drops.
  .venv/bin/python takes/try_geode_ff.py OUT FRAMES [dx]      x = metres below the eye, (y,z) across"""
import os, sys, numpy as np
R0=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[R0,R0+'/sim']
from ride.path import Path
import run; run.G=np.zeros(3)
dx=float(sys.argv[3]) if len(sys.argv)>3 else .0025; R=.205; ahead=.60; behind=.08; EYE=.10; fixed=True; cfl=3.; dtmax=.004; rub=0.; couple=1.
path=Path([0,0,0],(1,0,0),[('go',1.2)]); solver=dict(sigma=.072,fric=.0,dens=.0,iters=50); mesh=dict(up=1,rad=2.,rr=.8,smooth=2,relax=4,into=1.2,minn=5); bubble=dict(k=0)
g=np.random.default_rng(11)
def modes(n,l0,l1): d=g.normal(size=(n,3)); d/=np.linalg.norm(d,axis=1)[:,None]; return d*(2*np.pi/np.exp(g.uniform(np.log(l0),np.log(l1),n)))[:,None],g.uniform(0,6.283,n),g.normal(size=(n,3))
KA,PA,VA=modes(40,.018,.07); KB,PB,_=modes(40,.02,.06)
def turb(q): return np.cos(q@KA.T+PA)@VA*np.sqrt(2/40)
def lump(q): return np.cos(q*[.45,1,1]@KB.T+PB).sum(1)*np.sqrt(2/40)
def solid(s,Y,Z): return R-np.hypot(Y,Z)
def wet(q):
    x=q[:,0]-EYE; r=np.hypot(q[:,1],q[:,2]); a=np.arctan2(q[:,2],q[:,1]); n=lump(q); gap=.55*np.cos(a-1.9)+.35*np.cos(2*a+.6+9*x)          # a curtain torn open on one side, so the way ahead stays in view
    e=np.maximum(np.abs(r-.045+.0025*n)-.0030-.0022*n,np.maximum(-.05-x,x-.15)+.02*n); return (e<0)&(n+gap*1.2>.10)&(r>.030)
def speed(q): x=q[:,0]-EYE; o=.20*turb(q); o[:,0]+=2.9*x; o[:,1:]+=q[:,1:]*1.7; return o
bodies=[dict(q=(EYE,0,0),r=.021,hl=.012,rho=5000.,kind=0)]
def event(t,dt,bodies,W,s0,Body): b=bodies[0]; b.q[:]=[EYE,0,0]; b.v[:]=0; b.w[:]=0; b.ax=np.array([1.,0,0])
def rate(t,s): return .34
def sources(*a): return []
if __name__=='__main__': run.main(sys.modules['__main__'],sys.argv[1],int(sys.argv[2]))
