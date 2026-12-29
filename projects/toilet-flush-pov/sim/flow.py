import ctypes as C, numpy as np, os
L=C.CDLL(os.path.join(os.path.dirname(__file__),'libflow.dylib')); f=C.c_float; fp=C.POINTER(C.c_float); ip=C.POINTER(C.c_int)
L.solid.restype=fp; L.arr.restype=fp; L.count.restype=C.c_size_t; L.step.restype=C.c_double; L.vmax.restype=f; L.bubn.restype=C.c_size_t
def P(a): return a.ctypes.data_as(fp)
def F32(a): return np.ascontiguousarray(a,np.float32)
import time, atexit, shutil
def _slot(n=1): # memory guard: at most n simulations of this project at once on this 24 GB Mac
    said=False
    while True:
        for i in range(n):
            d=f'/tmp/flush-ride.sim{i}.lock'
            try: os.mkdir(d); open(d+'/pid','w').write(str(os.getpid())); atexit.register(shutil.rmtree,d,True); return
            except FileExistsError:
                try: os.kill(int(open(d+'/pid').read()),0)
                except ProcessLookupError: shutil.rmtree(d,True)
                except Exception: pass
        if not said: print('waiting for a simulation slot',flush=True); said=True
        time.sleep(2)
_got=[]
class Flow:
    def __init__(s,nx,ny,nz,dx,yc=None,zc=None):
        if not _got and not os.environ.get('DIRECTOR'): _slot(); _got.append(1)   # DIRECTOR=1: the main ride may run as a third simulation
        s.n=(nx,ny,nz); s.dx=dx; s.yc=ny/2 if yc is None else yc; s.zc=nz/2 if zc is None else zc; L.init(nx,ny,nz,f(dx),f(s.yc),f(s.zc))
        s.sol=np.ctypeslib.as_array(L.solid(),((nx+1),(ny+1),(nz+1))); s.a=[np.ctypeslib.as_array(L.arr(i),(nx+2,)) for i in range(5)]
    def params(s,sigma=.072,fric=.02,dens=.15,iters=60,visc=0): L.params(f(sigma),f(fric),f(dens),iters,f(visc))
    def weights(s): L.weights()
    def shift(s,n): L.shift(n)
    def emit(s,p): p=F32(p); L.emit(P(p),C.c_size_t(len(p)))
    def step(s,dt): return L.step(f(dt))
    @property
    def count(s): return L.count()
    def vmax(s): return L.vmax()
    def timers(s): o=np.zeros(8); L.timers(o.ctypes.data_as(C.POINTER(C.c_double))); return o
    def sample(s,x): x=F32(x); o=np.zeros((len(x),4),np.float32); L.sample(P(x),len(x),P(o)); return o
    def probe(s,x): x=F32(x); o=np.zeros((len(x),4),np.float32); L.probe(P(x),len(x),P(o)); return o   # solid distance (cells) and its gradient
    def near(s,x): n=L.nearn(f(x)); o=np.zeros((n,6),np.float32); L.nearp(f(x),P(o)); return o   # particles upstream of cell x only
    def parts(s): o=np.zeros((s.count,6),np.float32); L.parts(P(o)); return o
    def bodies(s,b): b=F32(b).reshape(-1,15); L.body(len(b),P(b))
    def bub(s,k,shear=120,m=60000): L.bubpar(f(k),f(shear),m)
    def bubbles(s): n=L.bubn(); o=np.zeros((n,10),np.float32); L.bubget(P(o)) if n else None; return o
    def inflow(s,u): L.inflow(f(u))   # driven upstream face; negative = open (default)
    def add_bubbles(s,b): b=F32(b).reshape(-1,10); L.bubadd(P(b),len(b))
    def sink(s,box): return L.sink(P(F32(box)))
    def mesh(s,up=1,rad=2.,rr=.8,smooth=2,relax=4,into=1.2,minn=5):
        a,b,c=C.c_int(),C.c_int(),C.c_int(); L.mesh(up,f(rad),f(rr),smooth,relax,f(into),minn,C.byref(a),C.byref(b),C.byref(c)); v=np.zeros((a.value,3),np.float32); w=np.zeros_like(v); q=np.zeros((b.value,4),np.int32); d=np.zeros((c.value,7),np.float32); L.getmesh(P(v),P(w),q.ctypes.data_as(ip),P(d)); return v,w,q,d
