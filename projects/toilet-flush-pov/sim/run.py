"""Ride a pipe: moving-window liquid simulation with a floating rider.  run.py LAYOUT OUT [frames]
Writes OUT/f%05d.npz (water surface, droplets) and OUT/ride.npz (rider and body poses per substep)."""
import sys, os, time, json, importlib, numpy as np
sys.path[:0]=[os.path.dirname(__file__),os.path.join(os.path.dirname(__file__),'..')]
from flow import Flow
G=np.array([0,0,-9.81])
class Body: # a floating capsule in pipe coordinates (s,y,z)
    def __init__(b,q,r,hl,rho,ax=(1,0,0),kind=0,id=0,v=(0,0,0)): b.kind=kind; b.id=id; b.q=np.array(q,float); b.v=np.array(v,float); b.r=r; b.hl=hl; b.rho=rho; b.ax=np.array(ax,float); b.w=np.zeros(3); b.roll=0.; g=np.random.default_rng(3).normal(size=(60,3)); g/=np.linalg.norm(g,axis=1)[:,None]; g*=np.random.default_rng(4).random((60,1))**(1/3)*r*.95; t=np.linspace(-1,1,60)*hl; b.l=g; b.t=t
    def pts(b): return b.q+b.l+b.t[:,None]*b.ax
class Paper: # wet tissue: a sheet of nodes carried by the water, held together by length constraints (pipe coordinates, metres)
    def __init__(p,q,w=.05,l=.11,nw=9,nl=20,u=(1,0,0),v=(0,1,0),t=0.,id=0):
        p.id=id; p.shape=(nl,nw); a,b=np.meshgrid(np.linspace(-.5,.5,nl)*l,np.linspace(-.5,.5,nw)*w,indexing='ij'); p.x=np.array(q)+a[...,None]*np.array(u)+b[...,None]*np.array(v); p.x+=np.random.default_rng(id).normal(size=p.x.shape)*.0006; p.v=np.zeros_like(p.x); h,k=l/(nl-1),w/(nw-1)
        p.con=[((slice(0,-1),slice(None)),(slice(1,None),slice(None)),h,1.),((slice(None),slice(0,-1)),(slice(None),slice(1,None)),k,1.),((slice(0,-1),slice(0,-1)),(slice(1,None),slice(1,None)),np.hypot(h,k),.6),((slice(0,-1),slice(1,None)),(slice(1,None),slice(0,-1)),np.hypot(h,k),.6),((slice(0,-2),slice(None)),(slice(2,None),slice(None)),2*h,.04),((slice(None),slice(0,-2)),(slice(None),slice(2,None)),2*k,.04)]
    def step(p,dt,W,path,s0,dx):
        X=p.x.reshape(-1,3); C=np.stack([(X[:,0]-s0)/dx,X[:,1]/dx+W.yc,X[:,2]/dx+W.zc],1); o=W.sample(C); k=path.curv(X[:,0]); c,T,N,B=path.frame(X[:,0]); V=p.v.reshape(-1,3); h=np.maximum(.3,1-(k*X[:,1:]).sum(1)); sd=V[:,0]/h; g=np.stack([T@G+sd*(k*V[:,1:]).sum(1),N@G-V[:,0]*sd*k[:,0],B@G-V[:,0]*sd*k[:,1]],1); wet=(o[:,3]<.3)[:,None]; V=np.where(wet,V+(o[:,:3]-V)*min(1,dt*70)+dt*g*.02,(V+dt*g)*(1-dt*2)); Y=X+dt*np.stack([V[:,0]/h,V[:,1],V[:,2]],1); Y=Y.reshape(p.x.shape)
        for it in range(8):
            for a,b,L0,st in p.con: d=Y[b]-Y[a]; l=np.linalg.norm(d,axis=-1,keepdims=True)+1e-9; e=d*(1-L0/l)*.5*st; e=np.where(l<L0,e*.12,e); np.add.at(Y,a,e) if False else Y.__setitem__(a,Y[a]+e); Y[b]=Y[b]-e
        Z=Y.reshape(-1,3); C=np.stack([(Z[:,0]-s0)/dx,Z[:,1]/dx+W.yc,Z[:,2]/dx+W.zc],1); q=W.probe(C); n=q[:,1:]/(np.linalg.norm(q[:,1:],axis=1,keepdims=True)+1e-6); pen=np.clip(.9-q[:,0],0,4)[:,None]*dx; Z=Z+n*pen; p.v=((Z-X)/dt*np.stack([h,1+0*h,1+0*h],1)).reshape(p.x.shape); p.v=np.clip(p.v,-6,6); p.x=Z.reshape(p.x.shape)
def main(L,out,frames):
    os.makedirs(out,exist_ok=True); path=L.path; dx=L.dx; R=L.R; n=int(np.ceil(2*(R+3*dx)/dx)); n+=n%2; nx=int(L.ahead/dx)+int(L.behind/dx); W=Flow(nx,n,n,dx); W.params(**L.solver); W.bub(**getattr(L,'bubble',dict(k=0)))
    rng=np.random.default_rng(1); bodies=[Body(**b) for b in L.bodies]; papers=[Paper(**b) for b in getattr(L,'papers',[])]; W.papers=papers; W.Paper=Paper; s0=np.round((bodies[0].q[0]-L.behind)/dx)*dx; yn=(np.arange(n+1)-W.yc)*dx; Y,Z=np.meshgrid(yn,yn,indexing='ij')
    def slices(i0,i1):
        x=s0+np.arange(i0,i1)*dx
        for i,xx in zip(range(i0,i1),x): W.sol[i]=L.solid(xx,Y,Z)/dx
    def arrays():
        x=s0+np.arange(nx+2)*dx; c,T,N,B=path.frame(x); k=path.curv(x); W.a[0][:]=T@G; W.a[1][:]=N@G; W.a[2][:]=B@G; W.a[3][:]=k[:,0]; W.a[4][:]=k[:,1]
    def fill(i0,i1): # eight particles a cell inside the layout's wet region, a few slices at a time to keep memory small
        for i in range(i0,i1,12): fill_(i,min(i1,i+12))
    def fill_(i0,i1):
        c=np.stack(np.meshgrid(np.arange(i0,i1),np.arange(n),np.arange(n),indexing='ij'),-1).reshape(-1,3); c=np.repeat(c,8,0)+rng.random((len(c)*8,3)); q=np.stack([s0+c[:,0]*dx,(c[:,1]-W.yc)*dx,(c[:,2]-W.zc)*dx],1); ok=L.wet(q); c,q=c[ok],q[ok]
        if len(c): W.emit(np.concatenate([c,L.speed(q)],1))
    slices(0,nx+1); W.weights(); arrays(); fill(2,nx-1); print('grid',nx,n,n,'particles',W.count,flush=True)
    for b in bodies: b.v=np.array(L.speed(b.q[None])[0],float)*[float(os.environ.get('V0',1)),1,1]
    bw=lambda b: np.stack([s0+b[:,0]*dx,(b[:,1]-W.yc)*dx,(b[:,2]-W.zc)*dx],1)
    bods=lambda B: np.array([[*path.world(b.q[None])[0],*path.vec(b.q[None],b.ax[None])[0],b.r,b.hl,b.kind,b.id,*b.q,b.roll] for b in B],np.float32)
    FT=[];FS=[];FR=[]; log=[]; t=0.; ramp=getattr(L,'rate',lambda t,s:1.)
    for fr in range(frames):
        if hasattr(L,'finished') and L.finished(bodies): break
        t0=time.time(); rt=float(ramp(t,bodies[0].q[0])); left=rt/24; ns=0; res=0; FT.append(t); FS.append(bodies[0].q[0]); FR.append(rt)
        while left>1e-7:
            vm=max(W.vmax(),.4); dt=min(left,(L.cfl(bodies[0].q[0]) if callable(L.cfl) else L.cfl)*dx/vm,L.dtmax); dt=left if left-dt<dt*.3 else dt
            if left-dt>0 and left-dt<dt: dt=left/2
            # feed the upstream end and any branch inflows
            if hasattr(L,'inflow'): W.inflow(L.inflow(s0+2*dx))
            for x in L.sources(t,dt,s0,dx,W,rng): W.emit(x)
            if hasattr(L,'event'): L.event(t,dt,bodies,W,s0,Body)
            br=[]
            for b in bodies:
                k=L.path.curv(b.q[0]); c,T,N,B=path.frame(b.q[0]); h=max(.25,1-k@b.q[1:]); sd=b.v[0]/h; g=np.array([T@G+sd*(k@b.v[1:]),N@G-b.v[0]*sd*k[0],B@G-b.v[0]*sd*k[1]]); P=b.pts(); X=np.stack([(P[:,0]-s0)/dx,P[:,1]/dx+W.yc,P[:,2]/dx+W.zc],1); o=W.sample(X); wet=o[:,3]<0; fw=wet.mean(); b.fw=fw; m_=fw*1000/b.rho
                a=np.array([g[0],*(g[1:]*(1-m_)/(1+.5*m_))])   # pressure in open pipe flow acts across the stream only, so no buoyancy along s (free fall stays free)
                if fw>0: u=o[wet,:3].mean(0); rate=fw*min(getattr(L,'dragmax',60),9+ .6*np.linalg.norm(u-b.v)/b.r); b.v=(b.v+dt*a+dt*rate*u)/(1+dt*rate); lv=o[wet,:3]-u; arm=(b.l+b.t[:,None]*b.ax)[wet]; om=np.cross(arm,lv).sum(0)/((arm**2).sum()+1e-9); b.w+=(om-b.w)*min(1,dt*8*fw)
                else: b.v=b.v+dt*a
                b.q=b.q+dt*np.array([b.v[0]/h,b.v[1],b.v[2]]); b.roll+=dt*float(b.w@b.ax); b.ax=b.ax+dt*np.cross(b.w,b.ax); b.ax/=np.linalg.norm(b.ax)
                for e in (-1,1): # keep both ends off the wall
                    p=b.q+e*b.hl*b.ax; d=float(L.solid(p[0],p[1:2],p[2:3])[0]); pen=b.r-d
                    if pen>0: rad=p[1:]/(np.linalg.norm(p[1:])+1e-9); b.q[1:]-=rad*pen*.5; vn=b.v[1:]@rad; b.v[1:]-=max(0,vn)*1.2*rad; b.w+=np.cross(e*b.hl*b.ax,np.array([0,*(-rad*pen)]))*40; b.v[0]*=1-min(.5,dt*L.rub)
                br.append([(b.q[0]-s0)/dx,b.q[1]/dx+W.yc,b.q[2]/dx+W.zc,*b.ax,b.r,b.hl,*b.v,*b.w,L.couple])
            log.append([t,*bodies[0].q,*bodies[0].v,*bodies[0].ax,bodies[0].fw]); W.bodies(br); [p.step(dt,W,path,s0,dx) for p in papers]; res=max(res,W.step(dt)); t+=dt; left-=dt; ns+=1
            m=0 if getattr(L,'fixed',False) else int((bodies[0].q[0]-L.behind-s0)/dx)
            if m>=4: W.shift(m); s0+=m*dx; slices(nx-m,nx+1); W.weights(); arrays(); fill(nx-m-1,nx-1)
        bb=W.bubbles(); a=time.time(); v,vv,q,d=W.mesh(**L.mesh); qv=np.stack([s0+v[:,0]*dx,(v[:,1]-W.yc)*dx,(v[:,2]-W.zc)*dx],1); wv=path.world(qv).astype(np.float32); wvel=path.vec(qv,vv).astype(np.float32); qd=np.stack([s0+d[:,0]*dx,(d[:,1]-W.yc)*dx,(d[:,2]-W.zc)*dx],1)
        np.savez(f'{out}/f{fr:05d}.npz',v=wv,vel=(wvel*rt).astype(np.float16),q=q,d=path.world(qd).astype(np.float32),dv=(path.vec(qd,d[:,3:6])*rt).astype(np.float16),dn=d[:,6].astype(np.uint8),b=np.concatenate([path.world(bw(bb)),bb[:,6:7],bb[:,9:10]],1).astype(np.float32),bv=(path.vec(bw(bb),bb[:,3:6])*rt).astype(np.float16),bod=bods(bodies),**{f'pap{p.id}':path.world(p.x.reshape(-1,3)).reshape(p.x.shape).astype(np.float32) for p in papers},s0=s0,t=t,rate=rt)
        b=bodies[0]
        if fr%6==0 or fr<3: print(f'{fr:4d} s={b.q[0]:.2f} v={b.v[0]:.2f} yz=({b.q[1]*1e3:.0f},{b.q[2]*1e3:.0f}) np={W.count/1e6:.2f}M vmax={W.vmax():.1f} ns={ns} res={res:.3f} quads={len(q)//1000}k bub={len(bb)} drops={len(d)} {time.time()-t0:.1f}s mesh {time.time()-a:.1f}s',W.timers()[:6].round(2),flush=True)
        np.savez(f'{out}/ride.npz',log=np.array(log),T=np.array(FT),S=np.array(FS),RT=np.array(FR))
if __name__=='__main__': main(importlib.import_module('layouts.'+sys.argv[1]),sys.argv[2],int(sys.argv[3]))
