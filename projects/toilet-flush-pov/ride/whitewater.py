"""Water full of air, seen from inside: billows of fine bubbles near the lens. Laid over a finished linear picture, so any renderer can use it."""
import numpy as np, math
sstep=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
_NT=np.random.default_rng(3).random((64,64,64)).astype(np.float32)
def noise(p,s,seed): # smooth value noise 0..1 at points
    p=p*s+seed*5.37; i=np.floor(p).astype(int); w=p-i; w=w*w*(3-2*w); T=_NT; g=lambda a,b,c: T[(i[...,0]+a)&63,(i[...,1]+b)&63,(i[...,2]+c)&63]; x,y,z=w[...,0],w[...,1],w[...,2]
    return ((g(0,0,0)*(1-x)+g(1,0,0)*x)*(1-y)+(g(0,1,0)*(1-x)+g(1,1,0)*x)*y)*(1-z)+((g(0,0,1)*(1-x)+g(1,0,1)*x)*(1-y)+(g(0,1,1)*(1-x)+g(1,1,1)*x)*y)*z
def zoom(a,H,W): from scipy.ndimage import map_coordinates; h,w=a.shape; y,x=np.meshgrid((np.arange(H)+.5)*h/H-.5,(np.arange(W)+.5)*w/W-.5,indexing='ij'); return map_coordinates(a,[y,x],order=1,mode='nearest').astype(np.float32)
def white(im,f,cam,sh,A,col,near=None,rise=.01,size=1.,gain=.62,K=6): # cam(f) -> eye, direction, up, field of view; A = how thick; size = scale of the place (1: billows of half a metre); rise = metres a frame
    if A<=0: return im+(near if near is not None else 0)
    H,W=im.shape[:2]; h,w=max(108,H//4),max(192,W//4); T=np.zeros((h,w,1),np.float32); G=np.zeros((h,w,3),np.float32)
    for k in range(K):
        p,d,u,fov=cam(f+(k/(K-1)-.5)*sh*1.5); d,u=np.asarray(d,float),np.asarray(u,float); r=np.cross(d,u); r/=np.linalg.norm(r); u=np.cross(r,d); th=math.tan(math.radians(fov/2)); x=(np.arange(w)+.5-w/2)/(w/2)*th; y=-(np.arange(h)+.5-h/2)/(w/2)*th; D=d+x[None,:,None]*r+y[:,None,None]*u; D/=np.linalg.norm(D,axis=-1,keepdims=True); t_=np.ones((h,w)); g_=np.zeros((h,w))
        for R,wt,sc in ((.38,.16,5.2),(.65,.22,3.6),(1.1,.30,2.3),(1.9,.42,1.4),(3.2,.6,.85)):
            q=np.asarray(p,float)/size+D*R; q=q-np.array([0,0,rise*f/size]); wv=(noise(q,sc*.7,9)[...,None]-.5)*np.array([.5,-.4,.3])/sc; q=q+wv; n=.50*noise(q,sc,1)+.30*noise(q,sc*2.3,2)+.20*noise(q,sc*5.3,3); a=1-np.exp(-A*wt*(sstep(.36,.62,n)*2.1+.05)); up=.5*noise(q+np.array([0,0,.16/sc]),sc,1)+.3*noise(q+np.array([0,0,.16/sc]),sc*2.3,2)+.2*noise(q+np.array([0,0,.07/sc]),sc*5.3,3); lit=np.clip(.52+3.2*(n-up),.06,1.5)*(.55+.55*np.clip(D[...,2]+.55,0,1.3))*(.45+1.*n); g_+=t_*a*lit; t_*=1-a      # light from above: a billow is bright on its upper side
        T+=(t_[...,None]/K).astype(np.float32); G+=(g_[...,None]*np.asarray(col)/K).astype(np.float32)
    up=lambda a: np.stack([zoom(a[...,i],H,W) for i in range(a.shape[-1])],-1); T=np.maximum(up(T),0); return im*T+np.maximum(up(G),0)*gain+(near*(.55+.45*T) if near is not None else 0)      # the nearest bubbles stand in front of the cloud
def bubbles(shape,cam,f,sh,P,r,lum,col,K=32): # bubbles of fine white water drawn as short bright streaks: P world positions, r radii (m), lum brightness each. Additive layer
    from scipy.ndimage import gaussian_filter; H,W=shape; o=np.zeros((H,W),np.float32); B=[(1.0,None),(2.2,None),(4.5,None),(9.,None)]; L=[np.zeros((H,W),np.float32) for _ in B]
    for k in range(K):
        p,d,u,fov=cam(f+((k+.5)/K-.5)*sh); d,u=np.asarray(d,float),np.asarray(u,float); x=np.cross(d,u); x/=np.linalg.norm(x); u=np.cross(x,d); e=P-np.asarray(p,float); z=e@d; F=W*.5/math.tan(math.radians(fov/2)); ok=z>.02; zz=np.maximum(z,.02); X=W*.5+(e@x)/zz*F; Y=H*.5-(e@u)/zz*F; R=r/zz*F*(1920/W)+(.0016*F*(1920/W)/zz)*.35; ok&=(X>=1)&(X<W-2)&(Y>=1)&(Y<H-2)&(R<34); c=np.digitize(R,[1.6,3.4,7.]); a=lum*np.pi*np.maximum(R*W/1920,.35)**2/K
        for i in range(4): m=ok&(c==i); np.add.at(L[i],(Y[m].astype(int),X[m].astype(int)),a[m])
    for i,(s,_) in enumerate(B): o+=gaussian_filter(L[i],s*W/1920*.75)
    return o[...,None]*np.asarray(col,np.float32)
