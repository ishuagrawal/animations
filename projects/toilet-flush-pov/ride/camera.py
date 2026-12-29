"""Rider's-eye camera from a simulated ride: floats with the body, banks with the g-force, looks down the pipe."""
import numpy as np
G=np.array([0,0,-9.81])
def gsm(a,sig): # gaussian smoothing on a uniform grid, edges held
    if sig<=0: return a
    n=int(4*sig)+1; k=np.exp(-.5*(np.arange(-n,n+1)/sig)**2); k/=k.sum(); a=a if a.ndim>1 else a[:,None]; o=np.stack([np.convolve(np.pad(a[:,i],n,'edge'),k,'valid') for i in range(a.shape[1])],1); return o
class RideCam:
    """opts may be numbers or f(s): eye (m above the body), look (m ahead), fov (deg), lat (s, side smoothing), bank (s), pitch (deg down), wob (0..1 of body wobble), margin (m from wall)"""
    def __init__(c,path,ride,bore,**o):
        z=np.load(ride); L=z['log']; c.path=path; c.bore=bore; c.FT=z['T']; c.FS=z['S']; c.RT=z['RT']; c.o=dict(eye=.026,look=.15,fov=100,lat=.05,bank=.07,pitch=6,wob=.25,margin=.015,pull=1.); c.o.update(o); dt=c.dt=.001; t=c.t=np.arange(0,L[-1,0],dt); q=np.stack([np.interp(t,L[:,0],L[:,i]) for i in range(1,10)],1)
        c.s=gsm(q[:,0],18)[:,0]; T_,N,B=[path.frame(c.s)[i] for i in (1,2,3)]; k=path.curv(c.s); v=gsm(q[:,3],25)[:,0]; gy=(N@G)-v*v*k[:,0]; gz=(B@G)-v*v*k[:,1]; u=-np.stack([gy,gz],1); u=gsm(u,c.o['bank']/dt); m=np.linalg.norm(u,axis=1); w=np.clip((m-1.5)/4,0,1); d=u/np.maximum(m,1e-6)[:,None]; h=np.zeros_like(d); cur=d[0]
        for i in range(len(t)): cur=cur+(d[i]-cur)*w[i]*min(1,dt/.05); cur/=np.linalg.norm(cur)+1e-9; h[i]=cur           # keeps the last 'up' when weightless
        c.up=gsm(h,20); c.lat=gsm(q[:,1:3],c.o['lat']/dt); c.ax=gsm(q[:,6:9],30)
    def val(c,k,s): v=c.o[k]; return float(v(s)) if callable(v) else v
    def __call__(c,f):
        n=np.arange(len(c.FT)); T=np.interp(f,n,c.FT) if f<=n[-1] else c.FT[-1]+(f-n[-1])*c.RT[-1]/24; T=max(T,0) if f>=0 else c.FT[0]+f*c.RT[0]/24; g=lambda a: np.array([np.interp(T,c.t,a[:,i]) for i in range(a.shape[1])]); s=float(np.interp(T,c.t,c.s))+(min(T,0)*1.3); up=g(c.up); up/=np.linalg.norm(up); lat=g(c.lat)*c.val('pull',s)+up*c.val('eye',s); r=np.linalg.norm(lat); m=float(c.bore(s))-c.val('margin',s); lat*=min(1,m/max(r,1e-6)); p=lambda s_,l: (lambda F:F[0]+F[2]*l[0]+F[3]*l[1])(c.path.frame(s_))
        e=p(s,lat); L=c.val('look',s); a=p(s+L,lat*.45); F=c.path.frame(s); U=F[2]*up[0]+F[3]*up[1]; d=a-e; d/=np.linalg.norm(d); ax=g(c.ax); w=c.val('wob',s); d=d+w*(F[2]*ax[1]+F[3]*ax[2])*np.sign(ax[0] or 1)-U*np.tan(np.radians(c.val('pitch',s))); d/=np.linalg.norm(d); return dict(pos=e,dir=d,up=U,fov=c.val('fov',s),s=s,t=T)
def pathcam(path,s,up=(0,0,1),eye=.012,look=.15,fov=100,pitch=6): # still camera on a path, for testing sets before the simulation exists
    C,T,N,B=[np.asarray(x) for x in path.frame(s)]; u=np.asarray(up,float); u=u-T*(u@T); u=N if np.linalg.norm(u)<.2 else u/np.linalg.norm(u); e=C+u*eye; a=path.frame(s+look)[0]+u*eye*.45; d=a-e; d/=np.linalg.norm(d); d=d-u*np.tan(np.radians(pitch)); return dict(pos=e,dir=d/np.linalg.norm(d),up=u,fov=fov,s=s)
class SmoothCam(RideCam):
    """RideCam laid on rails: everything the lens does is worked out per film frame and smoothed in film time, so no single frame can jump.
    gaze, steady, roll: how many frames (sigma) direction, place and horizon are eased over; sway: degrees of slow drift that keeps it alive.
    end=(camera function, frames to ease over): the pose of the next place, met exactly at the last frame."""
    def __init__(c,path,ride,bore,gaze=6.,steady=3.,roll=9.,sway=1.2,end=None,**o):
        RideCam.__init__(c,path,ride,bore,**o); n=len(c.FT); c.n=n; p=60; g=lambda a: np.stack([np.interp(c.FT,c.t,a[:,i]) for i in range(a.shape[1])],1); ext=lambda a,s: gsm(np.concatenate([2*a[:1]-a[p:0:-1],a,2*a[-1:]-a[-2:-p-2:-1]]),s)[p:-p]      # ends carried on along their own slope
        s=np.interp(c.FT,c.t,c.s); s=ext(s[:,None],2.)[:,0]; up=g(c.up); up/=np.linalg.norm(up,axis=1)[:,None]; th=np.unwrap(np.arctan2(up[:,1],up[:,0])); sg=roll(s) if callable(roll) else np.full(n,roll); th=np.array([(lambda k:(k*th).sum()/k.sum())(np.exp(-.5*((np.arange(n)-i)/sg[i])**2)) for i in range(n)]); up=np.stack([np.cos(th),np.sin(th)],1)
        v=lambda k: np.array([c.val(k,x) for x in s]); lat=ext(g(c.lat)*v('pull')[:,None],steady)+up*ext(v('eye')[:,None],steady); m=np.array([float(c.bore(x)) for x in s])-v('margin'); r=np.linalg.norm(lat,axis=1); lat=lat*np.minimum(1,m/np.maximum(r,1e-6))[:,None]; lat=ext(lat,1.5); r=np.linalg.norm(lat,axis=1); lat=lat*np.minimum(1,(m+.004)/np.maximum(r,1e-6))[:,None]
        F=path.frame(s); W=lambda F,l: F[0]+F[2]*l[:,:1]+F[3]*l[:,1:]; E=W(F,lat); A=W(path.frame(s+v('look')),lat*.45); U=F[2]*up[:,:1]+F[3]*up[:,1:]; D=A-E; D/=np.linalg.norm(D,axis=1)[:,None]; D=D-U*np.tan(np.radians(v('pitch')))[:,None]; D/=np.linalg.norm(D,axis=1)[:,None]
        gz=gaze(s) if callable(gaze) else np.full(n,float(gaze)); D=np.stack([np.concatenate([2*D[:1]-D[p:0:-1],D,2*D[-1:]-D[-2:-p-2:-1]])[:,i] for i in range(3)],1); j=np.arange(-p,n+p); D=np.array([(lambda k:(k[:,None]*D).sum(0)/k.sum())(np.exp(-.5*((j-i)/gz[i])**2)) for i in range(n)]); D/=np.linalg.norm(D,axis=1)[:,None]
        U=np.array([(lambda k:(k[:,None]*U).sum(0)/k.sum())(np.exp(-.5*((np.arange(n)-i)/(gz[i]*.8))**2)) for i in range(n)]); U-=D*(U*D).sum(1)[:,None]; U/=np.linalg.norm(U,axis=1)[:,None]; X=np.cross(D,U); f=np.arange(n)/24.; q=np.radians(sway)*np.interp(s,[0,.8,1.6],[.25,.5,1.]); a=q*(np.sin(1.7*f+.4)+.5*np.sin(2.9*f+2)); b=q*.7*(np.sin(1.3*f+1.9)+.5*np.sin(2.3*f)); D=D+X*a[:,None]+U*b[:,None]; D/=np.linalg.norm(D,axis=1)[:,None]
        fov=ext(v('fov')[:,None],5.)[:,0]
        if end is not None: # hand the lens to the next place: both paths exist here, we slide from one to the other
            q,m=end; G=[q(i-n+1) for i in range(n)]; w=np.clip((np.arange(n)-(n-1-m))/m,0,1); w=w*w*w*(w*(6*w-15)+10); w=w[:,None]; nd=lambda a: a/np.linalg.norm(a,axis=1)[:,None]; P=lambda k: np.array([np.asarray(x[k],float) for x in G]); k=w[:,0]>0
            E=np.where(k[:,None],E*(1-w)+P('pos')*w,E); D=np.where(k[:,None],nd(nd(D)*(1-w)+nd(P('dir'))*w),D); U=np.where(k[:,None],U*(1-w)+nd(P('up'))*w,U); fov=np.where(k,fov*(1-w[:,0])+np.array([x['fov'] for x in G])*w[:,0],fov)
        U=U-D*(U*D).sum(1)[:,None]; U/=np.linalg.norm(U,axis=1)[:,None]; c.R=dict(pos=E,dir=D,up=U,fov=fov,s=s)
    def __call__(c,f):
        n=c.n; o={}
        for k,a in c.R.items():
            i=int(np.clip(np.floor(f),0,n-2)); w=f-i; o[k]=a[i]*(1-w)+a[i+1]*w         # straight on beyond the ends, so motion blur is right there too
        for k in ('dir','up'): o[k]=o[k]/np.linalg.norm(o[k])
        o['fov']=float(o['fov']); o['s']=float(o['s']); o['t']=float(np.interp(f,np.arange(n),c.FT)); return o
