"""The clay lateral: s = 15.8 .. L.LEN of layouts/pipes.py. An old salt-glazed terracotta drain, 152 mm across, in 0.61 m lengths with offset hub joints, in which
a garden has grown: root curtains with a drop on every tip, moss, small ferns and mushrooms at the joints, evening sun through cracks in the crown, a dim patch of
foxfire in the darkest part, and cold light and mist from the big sewer over the last 1.5 m.
build(K,L) once, frame(K,L,f,cam_s) per frame, mouth_piece(K,L,s0) builds only the last stretch (for the take that starts inside it).
Everything is laid out in pipe coordinates (s, x to the right, h up from the axis), or (s, u) on the wall with u = angle from the crown, + to the right; to_world maps it.
The geometry half is plain numpy (runs in the venv too), cached in cache/sets; Blender is touched only below 'blender side'."""
import numpy as np, os, math, hashlib, pickle
RC=.076; TAU=2*np.pi; PI=np.pi; S0,S1=15.815,20.883; LEVEL=-.041; AXIS=.002; CLEAR=.050     # nominal water level; the lens keeps to a tube of radius CLEAR round h=AXIS (it rides 20-30 mm above the water)
SUN=np.array([-.56,.02,-.83]); SUN/=np.linalg.norm(SUN)          # travel of the low sunlight: down, towards us and to the left, so roots, moss and drops are lit from behind
rng=np.random.default_rng
def sm(a,b,x): t=np.clip((np.asarray(x)-a)/(b-a),0,1); return t*t*(3-2*t)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def wrap(a): return (a+PI)%TAU-PI
def _sp(x): i=np.floor(x).astype(int); t=(x-i).astype(np.float32); return i,((1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6)
class Wall:
    """Rows s by na columns of u round the pipe, with smooth periodic random fields on it."""
    def __init__(w,s,na,R): w.s=np.asarray(s,float); w.na=na; w.R=R; w.a=np.arange(na)*TAU/na; w.S,w.A=np.meshgrid(w.s,w.a,indexing='ij')
    def n(w,cs,ca,seed): # B-spline noise, unit variance, cells cs along and ca round the pipe
        ma=max(4,int(round(TAU*w.R/ca))); i,U=_sp((w.s-w.s[0])/cs); G=rng(seed).normal(size=(i[-1]+5,ma)).astype(np.float32); H=sum(U[k][:,None]*G[i+k] for k in range(4)); j,V=_sp(w.a/TAU*ma); return sum(H[:,(j+k)%ma]*V[k] for k in range(4))/.479
    def fbm(w,c,seed,oct=4,g=.55,st=1.): return sum(g**o*w.n(c*st/2**o,c/2**o,seed+31*o) for o in range(oct))/np.sqrt(sum(g**(2*o) for o in range(oct)))
    def at(w,F,s,a): # bilinear
        i=np.clip(np.searchsorted(w.s,s)-1,0,len(w.s)-2); u=np.clip((s-w.s[i])/(w.s[i+1]-w.s[i]),0,1); x=(a%TAU)/TAU*w.na; j=np.floor(x).astype(int)%w.na; v=x-np.floor(x); k=(j+1)%w.na; return (F[i,j]*(1-v)+F[i,k]*v)*(1-u)+(F[i+1,j]*(1-v)+F[i+1,k]*v)*u
def rows(s0,s1,ds,fine=(),w=.012,df=.0006): s=[np.arange(s0,s1+ds*.5,ds)]+[np.arange(j-w,j+w,df) for j in fine]; s=np.unique(np.concatenate(s)); s=s[(s>=s0)&(s<=s1)]; return s[np.r_[True,np.diff(s)>df*.6]]
def quads(n,m,keep=None): # faces of an n x m wall closed round the pipe, seen from inside
    i=np.arange(n-1)[:,None]*m+np.arange(m); j=np.arange(n-1)[:,None]*m+(np.arange(m)+1)%m; f=np.stack([i,j,j+m,i+m],-1); return f[keep] if keep is not None else f.reshape(-1,4)
def sheet(n,m): i=(np.arange(n-1)[:,None]*m+np.arange(m-1)).ravel(); return np.stack([i,i+1,i+m+1,i+m],1)
def fmean(e): r=np.roll(e,-1,1); return (e[:-1]+e[1:]+r[:-1]+r[1:])*.25
def skirt(f,n,m): # directed edges that belong to one kept face only, away from the two ends
    e=np.concatenate([f[:,[a,(a+1)%4]] for a in range(4)]).astype(np.int64); k=e[:,0]*(n*m)+e[:,1]; o=e[:,1]*(n*m)+e[:,0]; b=e[~np.isin(k,o)]; r=b//m; return b[~(((r[:,0]==0)&(r[:,1]==0))|((r[:,0]==n-1)&(r[:,1]==n-1)))]
def to_world(L,p): # (s, right, up) -> world
    p=np.asarray(p,float); q=p.reshape(-1,3); c,T,N,B=L.path.frame(q[:,0]); u=nrm(np.stack([N[:,2],B[:,2]],1)); U=N*u[:,:1]+B*u[:,1:]; return (c+np.cross(T,U)*q[:,1:2]+U*q[:,2:3]).reshape(p.shape)
def axes(L,s): c,T,N,B=L.path.frame(np.asarray(s,float)); u=nrm(np.stack([N[...,2],B[...,2]],-1)); U=N*u[...,:1]+B*u[...,1:]; return T,np.cross(T,U),U
def vec_world(L,s,v): T,X,U=axes(L,s); return T*v[...,:1]+X*v[...,1:2]+U*v[...,2:3]
def polar(s,u,r): return np.stack(np.broadcast_arrays(s,r*np.sin(u),r*np.cos(u)),-1)
# ---------------- plan: J0 16.12, J1 16.73, J2 17.34, J3 17.95, J4 18.56, J5 19.17, J6 19.78, J7 20.39, mouth 20.88 ----------------
GAPS=[dict(s=16.120,u=-.35,ls=.0046,la=.050,kind='ring',p=.8,seed=1),                                                                                         # daylight at the first joint
      dict(s=16.440,u=.30,ls=.048,la=.0044,kind='slit',p=.6,seed=8),dict(s=16.985,u=.25,ls=.030,la=.0135,kind='shard',p=1.,seed=2),dict(s=17.085,u=.10,ls=.030,la=.0034,kind='slit',p=.6,seed=6),                           # the first shaft
      dict(s=18.335,u=.42,ls=.046,la=.0050,kind='slit',p=.9,seed=3),dict(s=18.455,u=.18,ls=.034,la=.0150,kind='shard',p=1.,seed=5),dict(s=18.72,u=.36,ls=.050,la=.0062,kind='slit',p=.9,seed=7),dict(s=18.86,u=.05,ls=.020,la=.0095,kind='shard',p=.8,seed=9),   # the bright stretch
      dict(s=19.50,u=.30,ls=.034,la=.0044,kind='slit',p=.5,seed=4)]
def gap_e(o,x,y,n1): # signed distance (metres, roughly) in the unrolled wall
    t=np.arctan2(y/o['la'],x/o['ls']); d=np.hypot(x/o['ls'],y/o['la']); k=o['seed']
    if o['kind']=='shard': q=1+.26*np.sin(2*t+k)+.17*np.sin(3*t+2.1*k)+.09*np.sin(7*t+k)
    elif o['kind']=='slit': y=y+.0032*np.sin(x*70+k)+.0016*np.sin(x*210+2*k); d=np.hypot(x/o['ls'],y/o['la']); q=1+.35*n1
    else: q=1+.28*n1
    return (d-q)*min(o['ls'],o['la'])
def zone_moss(s): return np.interp(s,[15.95,16.1,16.5,16.75,17.0,17.3,17.6,17.9,18.2,18.45,18.9,19.2,19.6,19.9,20.3],[.0,.55,.35,.8,1.,.8,.35,.35,.6,1.,1.,.75,.5,.25,.0])
# ---------------- the pipe ----------------
def clay_geo(L,s0=None): # s0: keep only what lies beyond it
    J=L.JOINT_CLAY; w=Wall(rows(S0-.02,S1,.0022,J,.014,.0008),288,RC); S=w.S; U=wrap(w.A); hv=np.cos(U); k=np.searchsorted(J,w.s); g=rng(9); nl=len(J)+1; Hh=hv*RC; w0=Wall(np.arange(S0-.02,S1+.03,.01),64,RC)
    lo=lambda c,sd,o=3,st=1.: (lambda F:w.__class__.at(w0,F,S.ravel(),w.A.ravel()).reshape(S.shape))(w0.fbm(c,sd,o,.5,st))                                # low-frequency fields are the same whatever part of the pipe is built
    off=g.normal(size=(nl,2))*.0014; off[[1,3,5,7]]+=np.array([[.0026,-.0004],[-.0030,.0006],[.0028,.0008],[-.0024,-.0010]]); tone=np.array([.45,.70,.30,.62,.22,.85,.50,.66,.40])[:nl]; ov=g.uniform(.0004,.0012,nl); ts=np.r_[S0,J,S1]; x0=(w.s-ts[k])/.61; tilt=g.normal(size=(nl,2))*.0012
    ox=(off[k,0]+tilt[k,0]*(x0-.5)*2)[:,None]; oy=(off[k,1]+tilt[k,1]*(x0-.5)*2)[:,None]; inw=ox*np.sin(U)+oy*np.cos(U)-ov[k][:,None]*np.cos(2*U)+.0008*lo(.07,101); dry=1-sm(-.020,-.034,Hh); H=np.where(inw<0,inw*(.2+.8*dry),inw)+.00016*w.fbm(.012,102,2)
    thumb=.00009*np.sin(S*TAU/.0117+1.3*w.n(.06,.09,103))*sm(-.2,.8,w.n(.2,.12,104)); H=H+thumb*dry                                                          # faint rings left by the extruder
    lip=np.zeros_like(S); crust=np.zeros_like(S); open_=np.zeros_like(S)
    for i,j in enumerate(J): # hub joints: worn lip, the ring (open to the soil, or stopped with old lime mortar), mineral crust thickest low down
        x=S-j+.0016*w.n(.05,.018,110+i)+.0010*w.n(.05,.005,120+i); m=sm(-.5,.7,w.n(.06,.03,130+i)+[.2,-.4,.1,-.6,-.6,-.2,.4,.0][i%8]); gp=sm(-.0040,-.0024,x)*sm(.0046,.0030,x); mort=gp*m; H=H*(1-gp)-gp*(1-m)*.013+mort*(.0012+.0016*w.fbm(.006,140+i,3)); low=.35+.65*sm(.5,-.6,hv)
        c=np.exp(-(x/.011)**2)*np.clip(low*1.05+.60*w.fbm(.012,150+i,3),0,2); H+=.0026*c*c*(1-gp*(1-m)); ch=sm(.55,1.2,w.n(.03,.012,160+i))*np.exp(-((x+.005)/.005)**2); H-=.0042*ch; crust=np.maximum(crust,np.clip(c*1.05+mort*.6,0,1)); lip=np.maximum(lip,np.exp(-np.abs(np.abs(x)-.0042)/.0016)); open_=np.maximum(open_,gp*(1-m))
    r=RC-H; E=np.ones_like(S); n1=w.n(.012,.012,181)
    for o in GAPS: E=np.minimum(E,gap_e(o,S-o['s'],wrap(U-o['u'])*RC,n1))
    q=polar(S,U,r); tail=sm(S1-.09,S1,S); a=np.arange(288)*TAU/288; g2=rng(191); jag=lambda n,h:(lambda k:np.interp(a,np.r_[k-TAU,k,k+TAU],np.tile(g2.normal(size=n)*h,3)))(np.sort(g2.uniform(0,TAU,n))); brk=jag(13,.0095)+jag(34,.0030)+jag(90,.0009)-.034*np.exp(-(wrap(a-.75)/.40)**2)-.016*np.exp(-(wrap(a+1.5)/.28)**2); q[...,0]+=tail*(brk-brk.max())
    W=to_world(L,q).reshape(-1,3); keep=(fmean(E)>0)&(w.s[:-1]>=(s0 or 0))[:,None]; n=len(w.s); fc=quads(n,288,keep); near=np.min(np.abs(w.s[:,None]-J),1)[:,None]
    drip=sm(.45,1.3,w.n(.10,.007,201)*.55+.75*w.n(.006,.05,202)*0+.7*w.n(.012,.010,203)*sm(-.4,.6,w.n(.05,.05,204))); lime=np.clip(np.exp(-near/.030)*sm(.35,1.1,w.n(.012,.009,206)+.5*w.n(.03,.03,207)),0,1)*sm(-.9,-.1,hv+.2)      # white runs from the joints
    for o in GAPS[1:]: x=S-o['s']; lime=np.maximum(lime,np.exp(-(np.maximum(np.abs(x)-o['ls'],0)/.012)**2)*sm(.5,1.2,w.n(.007,.06,208)+.4)*sm(.0,.10,np.abs(wrap(U-o['u']))-o['la']/RC)*np.exp(-np.maximum(np.abs(wrap(U-o['u']))-.4,0)/.5)*.8)
    tide=np.exp(-((Hh-LEVEL-.006-.003*w.n(.09,.05,203))/.0042)**2)*sm(-.6,.5,w.n(.05,.02,209)); below=sm(LEVEL+.006,LEVEL-.004,Hh); mo=np.clip(zone_moss(S)*(1.15*np.exp(-near/.020)+.50*np.exp(-near/.07))*sm(LEVEL+.004,LEVEL+.018,Hh)*sm(-.6,.9,w.fbm(.035,210,3)+.35),0,1)
    for o in GAPS[1:]: d=np.hypot((S-o['s'])/1.4,wrap(U-o['u'])*RC); mo=np.maximum(mo,zone_moss(S)*np.exp(-np.maximum(d-o['ls']*.7,0)/.022)*sm(-.5,.7,w.fbm(.025,212,3)+.25))
    t=np.clip(tone[k][:,None]+.20*lo(.09,205)+.05*w.n(.03,.03,211),0,1); at=dict(A=np.stack([t,crust,mo,tide],-1).reshape(-1,4),B=np.stack([lime,below,np.clip(E/.02,0,1),np.maximum(lip,0)],-1).reshape(-1,4)); out=[(W,fc,at)]
    b=skirt(fc,n,288); b=b[w.s[b[:,0]//288]>(s0 or 0)+.01]; m=len(b); T1=-SUN*.019; sk=np.concatenate([W[b[:,0]],W[b[:,1]],W[b[:,1]]+T1,W[b[:,0]]+T1]); out.append((sk,np.arange(m)[:,None]+np.arange(4)*m,{}))                                    # broken edges, cut along the sun
    # the mouth: fracture face, then the outside of the pipe running back
    last=q[-1]; r0=np.hypot(last[:,1],last[:,2]); T=np.linspace(0,1,9)[:,None]; wm=Wall(np.linspace(0,.02,9),288,RC); s_=last[:,0]+.0035*wm.n(.006,.007,195)*np.sin(PI*T)-.004*T; rr=r0+T*(.093-r0); ro=np.linspace(0,1,70)[1:,None]; s2=s_[-1]-ro*.16; r2=np.full_like(s2,.093)+.0006*Wall(np.linspace(0,.16,69),288,RC).fbm(.02,196,3); SS=np.concatenate([s_,s2]); RR=np.concatenate([rr,r2]); Q=polar(SS,wrap(a)*np.ones_like(SS),RR); o1=np.zeros(SS.shape); o1[:9]=1
    out.append((to_world(L,Q[:9]).reshape(-1,3),quads(9,288),{})); out.append((to_world(L,Q[8:]).reshape(-1,3),quads(len(SS)-8,288),dict(A=np.stack([.5+0*SS[8:],.25+0*SS[8:],0*SS[8:],0*SS[8:]],-1).reshape(-1,4),B=np.stack([.3+0*SS[8:],0*SS[8:],1+0*SS[8:],0*SS[8:]],-1).reshape(-1,4))))
    if s0 is None: # collar of old mortar that closes the ring between the iron spigot and the clay hub
        wc=Wall(np.linspace(0,.03,12),160,RC); T=np.linspace(0,1,12)[:,None]; rr=.0505+T*(RC+.012-.0505); ss=S0-.004-.010*np.sin(PI*T*.5)-.0035*np.abs(wc.fbm(.012,197,3))*(T>.05); z=0*(ss+wc.a); out.append((to_world(L,polar(ss+z,wc.a,rr+z)).reshape(-1,3),quads(12,160),dict(A=np.stack([z+.3,z+.9,z,z],-1).reshape(-1,4),B=np.stack([z,z,z+1,z],-1).reshape(-1,4))))
    return dict(parts=out,s=w.s,r=r,mo=mo,fine=cracks(L,w,r,s0 or 0),wall=w)
def cracks(L,w,r,lo=0): # hairline fractures as thin dark ribbons lying on the glaze: long ones at crown and springline, short ones from joints and holes
    g=rng(77); J=L.JOINT_CLAY; lines=[]
    def walk(s,u,ds,du,n,wd,st=.0035,jit=.5,br=.05):
        p=[]; h=h0=np.arctan2(du,ds)
        for i in range(n): p.append((s,u)); h+=g.normal()*jit*.35+(h0-h)*.12; s+=st*np.cos(h); u+=st*np.sin(h)/RC; (walk(s,u,np.cos(h+g.choice([-1,1])*.7),np.sin(h+g.choice([-1,1])*.7),int(n*.3*g.random())+4,wd*.6,st,jit,0) if g.random()<br else None)
        lines.append((np.array(p),wd))
    for s0,s1,u,wd in ((J[0]+.004,J[1]-.004,.25,.0012),(J[0]+.004,J[1]-.004,-1.45,.0008),(J[1]+.004,J[2]-.004,1.40,.0010),(J[1]+.03,J[2]-.004,-1.2,.0007),(J[2]+.01,J[3]-.01,-.35,.0010),(J[2]+.1,J[3]-.004,1.1,.0008),(J[3]+.01,J[4]-.01,-1.1,.0010),(J[4]+.01,J[5]-.01,-.5,.0010),(J[4]+.01,J[5]-.01,1.35,.0008),(J[5]+.01,J[6]-.01,.30,.0011),(J[6]+.01,J[7]-.01,-.9,.0010),(J[7]+.01,S1-.07,.75,.0012)): walk(s0,u,1,0,int((s1-s0)/.0036),wd,jit=.45,br=.045)
    for o in GAPS[1:]:
        for a in g.uniform(0,TAU,6): walk(o['s']+o['ls']*np.cos(a),o['u']+o['la']*np.sin(a)/RC,np.cos(a),np.sin(a),int(g.integers(8,26)),.0006)
    for j in J:
        for _ in range(8): walk(j+g.choice([-1,1])*.005,g.uniform(-2.0,2.0),g.choice([-1,1]),g.normal()*.8,int(g.integers(6,34)),g.uniform(.0003,.0007))
    V=[];F=[];n=0
    for p,wd in lines:
        if len(p)<4: continue
        s,u=p.T; ok=(s>max(w.s[0],lo)+.02)&(s<S1-.06)&(np.min(np.abs(s[:,None]-J),1)>.003); s,u=s[ok],u[ok]
        if len(s)<4: continue
        rr=w.at(r,s,u)-.00022; ds,da=np.gradient(s),np.gradient(u)*RC; l=np.hypot(ds,da)+1e-9; tp=wd*.30*np.minimum(1,np.minimum(np.arange(len(s))+2,len(s)-np.arange(len(s)))/6)*(1+.4*np.sin(np.arange(len(s))*1.7+wd*9e4)); V.append(np.stack([polar(s-sg*da/l*tp,u+sg*ds/l*tp/RC,rr) for sg in (-1,1)],1).reshape(-1,3)); i=np.arange(len(s)-1)*2+n; F.append(np.stack([i,i+1,i+3,i+2],1)); n+=2*len(s)
    return to_world(L,np.concatenate(V)),np.concatenate(F)
# ---------------- roots ----------------
def wall_r(C,s,u): return C['wall'].at(C['r'],np.asarray(s,float),np.asarray(u,float))
def grow(p0,d0,ln,n,seed,rc,grav,flow,curl): # hanging strands, all at once: they fall, lean downstream, wander, part round the corridor and trail in the water
    g=rng(seed); m=len(p0); st=(ln/(n-1))[:,None]; P=np.zeros((m,n,3)); P[:,0]=p=p0.copy(); d=nrm(d0); w1=g.normal(size=(m,3)); w2=g.uniform(0,TAU,(m,3)); fr=g.uniform(20,60,(m,3)); c=np.array([0,0,AXIS])
    for i in range(1,n):
        wet=sm(LEVEL+.004,LEVEL-.004,p[:,2:3]); a=np.array([0,0,-1.])*grav[:,None]*(1-.9*wet)+np.array([1.,0,0])*(flow[:,None]+.9*wet)+curl[:,None]*np.sin(w2+fr*i*st+w1); v=p-c; v[:,0]=0; q=np.linalg.norm(v,axis=1,keepdims=True); v=v/(q+1e-9); a+=v*np.clip((rc[:,None]+.010-q)/.010,0,1.6)*1.3; v=p.copy(); v[:,0]=0; q=np.linalg.norm(v,axis=1,keepdims=True); a-=v/(q+1e-9)*np.clip((q-RC+.007)/.006,0,1.5)*1.2*(i>2)
        d=nrm(d+a*np.minimum(.5,st/.006*.42)); p=p+d*st; v=p-c; v[:,0]=0; q=np.linalg.norm(v,axis=1,keepdims=True); p=np.where((q<rc[:,None])&(i>1),p+v/(q+1e-9)*(rc[:,None]-q),p); v=p.copy(); v[:,0]=0; q=np.linalg.norm(v,axis=1,keepdims=True); p=np.where((q>RC-.002)&(i>2),p-v/(q+1e-9)*(q-RC+.002),p); P[:,i]=p
    return P
# curtains: joint, strands, longest, how far round they come in (u from, to), of which this share hangs right into our way and is drawn aside
MASS=[dict(j=1,n=560,ln=.046,u=(-1.75,1.6),mid=.62,mln=.062),dict(j=4,n=860,ln=.054,u=(-1.8,1.8),mid=.70,mln=.074),dict(j=2,n=250,ln=.042,u=(.25,1.75),mid=.35,mln=.040),dict(j=5,n=330,ln=.046,u=(-1.75,.45),mid=.55,mln=.056),dict(j=0,n=190,ln=.030,u=(-1.1,1.2),mid=.55,mln=.036),dict(j=6,n=200,ln=.042,u=(-.5,1.7),mid=.45,mln=.046),dict(j=3,n=110,ln=.028,u=(-1.5,1.3),mid=.30,mln=.030),dict(j=7,n=70,ln=.026,u=(-1.1,1.1),mid=.3,mln=.030)]
def curtains_geo(L,C):
    J=L.JOINT_CLAY; out=[]; tips=[]
    for mi,M in enumerate(MASS):
        g=rng(300+mi); sj=J[M['j']]; ng=M['n']; nc=max(6,ng//21); ua,ub=M['u']; cc=np.sort(ua+(ub-ua)*(np.arange(nc)+g.uniform(.1,.9,nc))/nc); wc=np.exp(g.normal(0,.75,nc)); wc/=wc.sum(); lk=g.choice(nc,ng,p=wc); lkl=np.exp(g.normal(0,.50,nc)); a=cc[lk]+g.normal(0,1.,ng)*(.012+.030*g.random(nc))[lk]      # strands come through the joint in locks
        p0=polar(sj+g.normal(0,.0016,ng),a,np.full(ng,.0785)); d0=np.stack([g.normal(.12,.22,ng),-np.sin(a)+g.normal(0,.26,ng),-np.cos(a)+g.normal(0,.20,ng)],1); mid=(np.abs(cc[lk])<1.05)&(g.random(nc)[lk]<M['mid']); side=sm(.3,1.2,np.abs(a)); ln=np.clip(M['ln']*lkl[lk]*g.uniform(.45,1.1,ng)*(.55+.75*side),.007,.130); rc=np.where(mid,.008+.010*g.random(ng),CLEAR+.012*g.random(ng)**1.2); ln=np.where(mid,np.clip(M['mln']*np.exp(g.normal(0,.36,nc))[lk],.012,.105)*(1-.62*g.random(ng)**2.2),ln)
        n=24; P=grow(p0,d0,ln,n,330+mi,rc,np.where(mid,1.6,g.uniform(.6,1.2,ng)),np.where(mid,.02,g.uniform(.0,.25,ng)),np.where(mid,g.uniform(.10,.65,ng),g.uniform(.15,.60,ng))); u=np.linspace(0,1,n); lm=np.stack([np.array([P[lk==i].mean(0) if (lk==i).any() else P[0] for i in range(nc)])],0)[0]; P+= (lm[lk]-P)*(.62*u**1.3)[None,:,None]                                # wet strands of a lock cling together towards the tip
        out.append(dict(Q=P,R=np.where(g.random(ng)<.07,g.uniform(.0004,.0007,ng),np.clip(np.exp(g.normal(np.log(.00019),.32,ng)),.00011,.00045))[:,None]*(1.15-.55*u[None]),mid=mid,idx=lk+100*mi,s=np.full(ng,sj),t0=g.uniform(0,.35,ng)[:,None]+.65*u[None]))
        tp=P[:,-1]; k=(tp[:,2]>LEVEL+.006)&(g.random(ng)<.55); tips.append((tp[k]-[0,0,.0004],np.clip(np.exp(g.normal(np.log(.00088),.32,k.sum())),.0005,.0016),mid[k],np.full(k.sum(),sj),(lk+100*mi)[k]))
        # rootlets: short side branches, herringbone, the thing that makes a root a root
        nk=np.clip((ln/.0050*g.uniform(.2,1.2,ng)).astype(int),1,20); i=np.repeat(np.arange(ng),nk); m=len(i); x=g.uniform(.06,.97,m)*(n-1); k0=x.astype(int); f=(x-k0)[:,None]; b=P[i,k0]*(1-f)+P[i,np.minimum(k0+1,n-1)]*f; t=nrm(P[i,np.minimum(k0+1,n-1)]-P[i,k0]); v=g.normal(size=(m,3)); v=nrm(v-t*(v*t).sum(1,keepdims=True)); d=nrm(v+t*g.uniform(.3,1.1,m)[:,None]); l=(.0013+.0075*g.random(m)**1.8)*(1.15-.75*x/(n-1)); w=np.linspace(0,1,5); Q=b[:,None]+d[:,None]*(l[:,None]*w)[...,None]+(g.normal(size=(m,3))*.25+[0,0,-.5])[:,None]*(l[:,None]*w**2)[...,None]*.6
        rr=np.hypot(Q[...,1],Q[...,2]); z=np.minimum(1,(RC-.0012)/np.maximum(rr,1e-6)); Q[...,1:]*=z[...,None]; out.append(dict(Q=Q,R=np.full(m,.000075)[:,None]*(1.1-.5*w[None]),mid=mid[i],idx=(lk+100*mi)[i],s=np.full(m,sj),t0=.45+.5*np.tile(w,(m,1))))
    return out,tips
def fans(L,C): # roots that spread over the glaze from a joint like a river delta. returns polylines (path, radius, brightness) lying on the wall
    J=L.JOINT_CLAY; res={'root':[],'fox':[]}
    def spread(kind,s,u,h,R,ln,g,depth=0,st=.0032,br=.16,sp=.42,lo=.00011,wig=.10):
        P=[]; h0=h; n=int(ln/st); s_=s
        for i in range(n):
            P.append((s,u)); h+=g.normal()*wig+(h0-h)*.05; s+=st*math.cos(h); u+=st*math.sin(h)/RC
            if abs(u)>2.0 or s<15.9 or s>20.6 or (np.abs(J-s).min()<.0035 and abs(s-s_)>.02 and R<.0012): break
            if g.random()<br and depth<5 and len(res[kind])<(1500 if kind=='fox' else 3000): q=g.choice([-1,1]); spread(kind,s,u,h+q*g.uniform(.6,1.4)*sp,max(R*g.uniform(.45,.75),lo),ln*(1-i/n)*g.uniform(.5,.95),g,depth+1,st,br,sp,lo,wig); h-=q*.10
        if len(P)>4: P=np.array(P); l=np.linspace(0,1,len(P)); r=np.maximum(R*(1-.65*l),lo*.7); res[kind].append((polar(P[:,0],P[:,1],wall_r(C,P[:,0],P[:,1])-r*.75),r,depth))
    # joint, u of the entry, heading (0 downstream, + to the right), count, length, thickness
    for i,(j,u,h,n,ln,R) in enumerate(((0,-1.25,-.1,5,.15,.0009),(0,1.35,.2,4,.12,.0008),(1,1.15,.15,6,.20,.0013),(1,-1.4,-.2,4,.14,.0009),(2,-1.1,-.1,7,.24,.0014),(2,.55,.3,3,.12,.0008),(3,1.0,PI-.2,4,.14,.0008),(4,-1.2,-.15,6,.22,.0013),(4,1.35,.1,5,.18,.0011),(5,1.15,.1,7,.26,.0014),(5,-.6,-.4,3,.12,.0008),(6,-1.15,0.,6,.24,.0012),(7,1.0,.2,4,.16,.0009),(1,.9,PI-.3,3,.10,.0007),(4,-.9,PI+.3,4,.13,.0008),(6,1.2,PI-.2,3,.12,.0008))):
        g=rng(700+i)
        for q in range(n): spread('root',J[j]+(.005 if abs(wrap(h))<1.6 else -.005),u+g.normal()*.13,h+(q-(n-1)/2)*.26+g.normal()*.08,R*g.uniform(.6,1.1),ln*g.uniform(.6,1.1),g)
    for i,(j,u,h,ln,R) in enumerate(((1,-1.05,.10,.52,.0034),(1,.62,.28,.40,.0026),(2,1.0,-.10,.50,.0030),(4,-1.0,.06,.58,.0038),(4,-.45,-.22,.44,.0024),(4,.95,.12,.50,.0032),(5,.80,.10,.46,.0028),(6,-.95,-.05,.50,.0028),(0,.95,.05,.42,.0024),(3,-1.15,.05,.40,.0024),(2,-.75,PI+.1,.36,.0024),(5,-1.05,PI-.05,.40,.0026),(7,.95,.05,.30,.0022))): # smooth thicker roots that run on along the wall
        g=rng(740+i); spread('root',J[j]+(.001 if abs(wrap(h))<1.6 else -.001),u,h,R,ln,g,0,.0045,.13,.42,.00016,.055)
    for i,(s,u,h,n,ln) in enumerate(((17.62,-.95,.1,9,.17),(17.70,1.15,-.1,10,.19),(17.945,-1.0,.1,12,.20),(17.945,1.05,-.05,11,.18),(17.945,.1,.0,9,.14),(17.93,-.55,PI+.1,9,.17),(17.93,.75,PI-.1,9,.16),(18.12,-.9,PI+.2,7,.12),(17.80,-1.45,.3,6,.12))): # foxfire: cords of honey-fungus mycelium
        g=rng(760+i)
        for q in range(n): spread('fox',s,u+g.normal()*.05,h+(q-(n-1)/2)*.30+g.normal()*.1,.00023*g.uniform(.5,1.3),ln*g.uniform(.4,1.1),g,0,.0026,.34,.60,.00007,.20)
    return res
def resamp(lines,n): # polylines -> equal point counts for hair curves
    Q=np.zeros((len(lines),n,3)); R=np.zeros((len(lines),n))
    for i,(P,r,_) in enumerate(lines): x=np.linspace(0,1,len(P)); y=np.linspace(0,1,n); Q[i]=np.stack([np.interp(y,x,P[:,k]) for k in range(3)],1); R[i]=np.interp(y,x,r)
    return Q,R
def tubes(L,T,na=12): # smooth wet roots; 'tint' runs from the old end to the young pale tip
    V=[];F=[];K=[];n=0; g=rng(5)
    for P,R in T:
        t=nrm(np.gradient(P,axis=0)); e=nrm(np.cross(t,[.31,.2,.93])); b=np.cross(t,e); a=np.arange(na)*TAU/na; k=g.uniform(0,9,3); i=np.arange(len(P))[:,None]; l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))][:,None]; rr=R[:,None]*(1+.07*np.sin(2*a+k[0]+l*60)+.05*np.sin(l*900+k[1])+.05*np.sin(l*260+k[2])); V.append((P[:,None]+(np.cos(a)*rr)[...,None]*e[:,None]+(np.sin(a)*rr)[...,None]*b[:,None]).reshape(-1,3)); F.append(quads(len(P),na)+n); K.append((np.linspace(0,1,len(P))[:,None]*.6+np.clip(.0014-R[:,None],0,.0014)/.0014*.4+0*a).ravel()); n+=len(P)*na
    return to_world(L,np.concatenate(V)),np.concatenate(F),dict(tint=np.concatenate(K))
# ---------------- small plants, as meshes about the origin with z up ----------------
def tuft(seed): # cushion of star moss: shoots with spirals of little pointed leaves; tip = 0 old .. 1 young
    g=rng(seed); V=[];F=[];C=[];n=0; m=46; r=.0066*np.sqrt(g.random(m)); a=g.uniform(0,TAU,m); H=(.0052+.0040*g.random(m))*(1.15-.5*(r/.0066)**2)
    for i in range(m):
        b=np.array([r[i]*np.cos(a[i]),r[i]*np.sin(a[i]),-.001]); lean=np.array([np.cos(a[i]),np.sin(a[i]),0])*r[i]*55+g.normal(size=3)*.16; ax=nrm(np.array([0,0,1.])+lean); e=nrm(np.cross(ax,[.3,.9,.1])); f=np.cross(ax,e); k=9; u=np.linspace(.35,1,k); w=np.arange(k)*2.4+g.uniform(0,6); ll=(.0021-.0008*u)*g.uniform(.8,1.3); el=.25+.95*u**2
        d=(e*np.cos(w)[:,None]+f*np.sin(w)[:,None])*np.cos(el)[:,None]+ax*np.sin(el)[:,None]; sd=-e*np.sin(w)[:,None]+f*np.cos(w)[:,None]; p=b+ax*(u*H[i])[:,None]; hw=.00034; q=np.stack([p,p+d*ll[:,None]*.45+sd*hw+ax*.0001,p+d*ll[:,None],p+d*ll[:,None]*.45-sd*hw+ax*.0001],1); V.append(q.reshape(-1,3)); F.append(np.arange(k*4).reshape(k,4)+n); C.append(np.repeat(u**2*g.uniform(.7,1.1),4)+np.tile([0,.05,.25,.05],k)); n+=4*k
    if seed%3==0: # spore capsules on wiry stalks
        for _ in range(4):
            q=g.normal(size=2)*.003; h=g.uniform(.011,.018); u=np.linspace(0,1,7); P=np.stack([q[0]+u*u*g.normal()*.003,q[1]+u*u*g.normal()*.003,u*h],1); R=np.r_[[.00010]*5,.00045,.0002]; ang=np.arange(5)*TAU/5; X=P[:,None]+np.stack([np.cos(ang)*R[:,None],np.sin(ang)*R[:,None],0*ang+0*R[:,None]],-1); V.append(X.reshape(-1,3)); F.append(quads(7,5)+n); C.append(np.full(35,-1.)); n+=35
    return np.concatenate(V),np.concatenate(F),np.concatenate(C)
def frond(seed,kind=0): # one fern frond, length 1: kind 0 = lobed lace, 1 = spleenwort with round leaflets on a black wire
    g=rng(seed); N=60; u=np.linspace(0,1,N); el=np.radians(g.uniform(62,80)-u*g.uniform(75,125)); y=np.cumsum(np.cos(el))/N; z=np.cumsum(np.sin(el))/N; x=.05*np.sin(u*3+g.uniform(0,6))*u; P=np.stack([x,y,z],1); T=nrm(np.gradient(P,axis=0)); X=nrm(np.cross(T,[0,-.2,1.])*[1,1,1]); X=np.where(X[:,:1]<0,-X,X); U=np.cross(X,T); V=[];F=[];C=[];n=0; m=24 if kind==0 else 19
    a=np.arange(4)*TAU/4; R=.0050*(1-.8*u)[:,None]; q=P[:,None]+X[:,None]*(np.cos(a)*R)[...,None]+U[:,None]*(np.sin(a)*R)[...,None]; V.append(q.reshape(-1,3)); F.append(quads(N,4)); C.append(np.full(N*4,-1.)); n=N*4
    for i in range(m):
        w=.10+.90*(i+.5)/m; k=int(w*(N-1)); prof=(np.sin(PI*min(1,(w*1.0)**.62*.97+.03))**.8); 
        for sd in (-1,1):
            l=(.25*prof+.008 if kind==0 else .062*prof+.014)*g.uniform(.88,1.1); nl,nw=(12,5) if kind==0 else (6,5); v=np.linspace(0,1,nl)[:,None]; c=np.linspace(-1,1,nw)[None]
            wd=(.17*l*(1-v)**.55*(1+.42*np.cos(v*l*230))*sm(0,.06,v+.02) if kind==0 else .46*l*np.sin(PI*np.clip(v*.94+.05,0,1))**.55); fw=.30 if kind==0 else .1; dr=g.uniform(.05,.28); tw=g.normal()*.18
            ax=X[k]*sd+T[k]*fw; q=P[k]+(nrm(ax)*(v*l)[...,None])+T[k]*(c*wd)[...,None]+U[k]*(-dr*v*v*l+.30*np.abs(c)*wd+tw*c*wd)[...,None]; V.append(q.reshape(-1,3)); f=sheet(nl,nw); F.append((f if sd>0 else f[:,::-1])+n); C.append((np.clip(.25+.6*w+.2*v+0*c,0,1)).ravel()); n+=nl*nw
    return np.concatenate(V),np.concatenate(F),np.concatenate(C)
def shroom(seed): # height 1; tip = -1 stem, 0..1 cap from rim to centre; ang for the gills
    g=rng(seed); N=14; u=np.linspace(0,1,N); b=g.uniform(-.25,.25,2); P=np.stack([b[0]*u*u,b[1]*u*u,u],1); a=np.arange(28)*TAU/28; R=.034*(1.25-.45*u)[:,None]; V=[(P[:,None]+np.stack([np.cos(a)*R,np.sin(a)*R,0*R+0*a],-1)).reshape(-1,3)]; F=[quads(N,28)]; C=[np.full(N*28,-1.)]; A=[np.tile(a,N)]; w=g.uniform(.26,.40); hh=g.uniform(.26,.40); v=np.linspace(0,1,12); r=np.r_[w*np.sin(v*PI/2)**.9,w*.96,w*.6,.03]; z=np.r_[hh*(np.cos(v*PI/2)**.75)-hh,-hh*.98,-hh*.60,-hh*.45]+.02; rr=r[:,None]*(1+.025*np.cos(a*g.integers(9,14))*(r/w)[:,None]**3); X=P[-1]+np.stack([rr*np.cos(a),rr*np.sin(a),z[:,None]+0*a],-1); V.append(X.reshape(-1,3)); F.append(quads(15,28)[:,::-1]+N*28); C.append(np.repeat(np.r_[1-v,.0,.35,.5],28)); A.append(np.tile(a,15)); return np.concatenate(V),np.concatenate(F),np.concatenate(C),np.concatenate(A)
def rot_of(L,s,n,g,lean=1.,up=None): # euler angles that stand a plant on normal n (pipe coordinates), turned at random; lean 1 = along the normal, 0 = upright
    z=nrm(n*lean+np.array([0,0,1.])*(1-lean)); z=vec_world(L,s,z); r=g.normal(size=z.shape); x=nrm(r-z*(r*z).sum(1,keepdims=True)) if up is None else nrm(up-z*(up*z).sum(1,keepdims=True)); y=np.cross(z,x); return np.stack([np.arctan2(y[:,2],z[:,2]),-np.arcsin(np.clip(x[:,2],-1,1)),np.arctan2(x[:,1],x[:,0])],1)
def plants_geo(L,C):
    g=rng(81); O={}; w=C['wall']; J=L.JOINT_CLAY; ar=np.gradient(w.s)[:,None]; R_in=lambda u:-np.stack([0*u,np.sin(u),np.cos(u)],-1); low=sm(LEVEL+.006,LEVEL+.016,RC*np.cos(w.A))
    def pick(n,F): p=(F*ar).ravel(); k=g.choice(len(p),n,p=p/p.sum()); i,j=np.unravel_index(k,F.shape); return w.s[i],wrap(w.a[j])
    # moss grows in cushions: domes of tufts, tall in the middle, thickest where the joint is damp and the light falls
    s,u=pick(300,C['mo']**1.5*low); P=[];N=[];Z=[]
    for a,b in zip(s,u): m=int(g.integers(5,30)); rad=.0022*math.sqrt(m)*g.uniform(.8,1.2); o=g.normal(size=(m,2))*rad*.55; q=np.exp(-(o**2).sum(1)/(rad*rad*.6)); uu=b+o[:,1]/RC; ss=a+o[:,0]; top=np.clip(1.2-np.abs(b),0,1)*.0; P.append(polar(ss,uu,wall_r(C,ss,uu)-.0032*q*min(1,m/14))); N.append(nrm(R_in(uu)+np.stack([o[:,0],o[:,1]*np.cos(uu),-o[:,1]*np.sin(uu)],1)*45)); Z.append((.34+.42*q)*g.uniform(.75,1.25,m))
    s,u=pick(1500,C['mo']*low); P.append(polar(s,u,wall_r(C,s,u)+.0004)); N.append(R_in(u)+g.normal(size=(len(s),3))*.2); Z.append(g.uniform(.22,.55,len(s))); p,n,z=map(np.concatenate,(P,N,Z)); ok=p[:,2]>LEVEL+.004; p,n,z=p[ok],n[ok],z[ok]; O['moss']=(p,rot_of(L,p[:,0],n,g,.8),z,g.integers(0,8,len(p)))
    # ferns: little rosettes in the joints and cracks, never longer than the room they have
    sp=[(1,.95,1.),(1,-1.25,.9),(1,-.75,.7),(2,1.30,1.),(2,-1.0,.9),(0,1.0,.7),(4,-1.15,1.1),(4,.85,1.),(4,1.45,.8),(4,-.6,.6),(5,1.2,1.),(5,-1.05,.8),(6,-1.3,.7)]; sp=[(J[a]+g.normal()*.004,b,c) for a,b,c in sp]+[(16.925,-1.15,1.),(17.02,-1.35,.9),(17.03,.55,.6),(16.86,-1.0,.7),(18.36,-1.2,1.),(18.42,-1.4,.8),(18.40,.75,.6),(18.63,-1.25,.9),(18.80,-1.1,.7),(18.84,1.3,.8),(18.52,1.25,.8)]; P=[];N=[];Z=[];I=[]
    for a,b,c in sp: m=int(g.integers(4,9)); kd=int(g.random()<.55); q=polar(np.array([a]),np.array([b]),wall_r(C,[a],[b])+.001); P.append(np.repeat(q,m,0)+g.normal(size=(m,3))*[.0014,.001,.001]); N.append(np.repeat(R_in(np.array([b])),m,0)); Z.append(.031*c*g.uniform(.6,1.1,m)*(.45+.55*min(1,abs(b)/1.1))); I.append(g.integers(0,3,m)+3*kd)
    p,n,z,i=map(np.concatenate,(P,N,Z,I)); O['fern']=(p,rot_of(L,p[:,0],n,g,.55),z,i)
    # mushrooms: small families above the water line, stems turning up. fox=1: the glowing ones of the dark stretch
    fam=[(J[1]+.012,-1.42,5,.013,0),(16.80,1.50,4,.011,0),(J[2]-.012,1.45,6,.013,0),(17.20,-1.50,4,.011,0),(J[4]+.014,1.50,6,.014,0),(18.60,-1.52,5,.012,0),(18.98,1.45,4,.012,0),(J[5]-.014,-1.45,5,.012,0),(17.60,1.42,4,.012,1),(17.76,-1.46,6,.014,1),(17.86,1.50,5,.012,1),(J[3]+.016,-1.35,7,.015,1),(J[3]+.010,1.30,6,.013,1),(18.10,1.48,4,.011,1)]
    for name,q in (('shroom',0),('foxcap',1)):
        P=[];N=[];Z=[]
        for a,b,m,sz,fx in fam:
            if fx!=q: continue
            o=g.normal(size=(m,2))*[.0075,.0050]; uu=b+o[:,1]/RC; ss=a+o[:,0]; P.append(polar(ss,uu,wall_r(C,ss,uu)+.0008)); N.append(R_in(uu)*.8+np.array([0,0,.55])+g.normal(size=(m,3))*.18); Z.append(sz*g.uniform(.5,1.12,m))
        p,n,z=map(np.concatenate,(P,N,Z)); O[name]=(p,rot_of(L,p[:,0],n,g,1.),z,g.integers(0,5,len(p)))
    # soda straws: hollow quills of calcite, one drop each, under the joints and beside the cracks
    T=[];D=[]
    for j,m in [(x,int(y)) for x,y in zip(J,(9,12,16,10,12,18,16,10))]+[(17.12,8),(18.80,9),(19.55,9)]:
        for _ in range(m): a=j+g.normal()*.0045; b=np.clip(g.normal(0,.34),-.8,.8); l=np.clip(np.exp(g.normal(np.log(.0055),.5)),.002,.013); q=polar(np.array([a]),np.array([b]),wall_r(C,[a],[b])+.001)[0]; h=np.linspace(0,1,7)[:,None]; T.append((q+h*[0,0,-l]+[0,0,0],np.array([1.7,1.15,1.,.97,1.,.95,1.])*g.uniform(.00042,.00075))); D.append(q-[0,0,l+.0005])
    O['straw']=tubes(L,T,8); O['strawdrop']=np.array(D)
    # condensation on the glaze
    m=9000; s=g.uniform(15.85,20.80,m); u=np.clip(g.normal(0,.95,m),-1.9,1.9); r=np.clip(np.exp(g.normal(np.log(.00042),.42,m)),.0002,.0014); k=(RC*np.cos(u)>LEVEL+.012)&(w.at(C['mo'],s,u)<.09); s,u,r=s[k],u[k],r[k]; O['dew']=(polar(s,u,wall_r(C,s,u)-r*.30),r)
    return O
def geo(L): C=clay_geo(L); cu,tips=curtains_geo(L,C); fn=fans(L,C); big=[(P,r) for P,r,_ in fn['root'] if r[0]>.00062]; fine=[q for q in fn['root'] if q[1][0]<=.00062]; return dict(clay=C,curt=cu,tips=tips,wood=tubes(L,big),fine=resamp(fine,16),fox=resamp(fn['fox'],14),foxd=np.array([d for _,_,d in fn['fox']]),plants=plants_geo(L,C))
def cached(name,fn,L): # keyed by the numpy half of this file
    src=open(__file__.replace('.pyc','.py')).read().split('# ================ blender side')[0]; h=hashlib.md5(src.encode()).hexdigest()[:10]; d=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/cache/sets'; p=f'{d}/{name}_{h}.pkl'
    if os.path.exists(p): return pickle.load(open(p,'rb'))
    o=fn(L); os.makedirs(d,exist_ok=True); [os.remove(f'{d}/{q}') for q in os.listdir(d) if q.startswith(name+'_') and q.endswith('.pkl')]; q=p+f'.{os.getpid()}'; pickle.dump(o,open(q,'wb'),4); os.replace(q,p); return o
# ================ blender side ================
_live={}
GOLD=(1.,.66,.29); COLD=(.72,.88,1.); FOX=(.34,1.,.32)
AIR=((15.8,(.016,.008,.004)),(16.5,(.034,.019,.008)),(17.0,(.050,.031,.013)),(17.5,(.012,.010,.006)),(17.95,(.004,.009,.006)),(18.25,(.040,.026,.011)),(18.7,(.046,.031,.014)),(19.2,(.034,.030,.024)),(19.7,(.034,.046,.056)),(20.3,(.060,.085,.108)),(20.88,(.095,.130,.162)))   # colour of the lit damp air along the ride
FOG=((15.8,.25),(17.,.40),(17.9,.25),(18.6,.36),(19.4,.45),(20.3,.55),(20.88,.65))  # its extinction per metre
def air(m,shader): # damp air between the lens and a surface; seen by the lens and in reflections, never lights anything. World x grows steadily along this pipe, so it stands in for s
    K,L=_live['K'],_live['L']; x=lambda s:float(L.path.frame(s)[0][0]); a,b=x(15.8),x(20.88); P=m.n('SeparateXYZ',Vector=(m.n('NewGeometry'),'Position')); t=m.math('DIVIDE',m.math('SUBTRACT',(P,'X'),a),b-a,clamp=True); at=lambda s:(x(s)-a)/(b-a)
    col=m.ramp(t,[(at(s),tuple(2.*v for v in c)) for s,c in AIR]); ex=m.ramp(t,[(at(s),e/2) for s,e in FOG]); lp=m.n('LightPath'); seen=m.math('MAXIMUM',(lp,'Is Camera Ray'),(lp,'Is Glossy Ray')); d=(m.n('CameraData'),'View Distance'); f=m.math('SUBTRACT',1.,m.math('EXPONENT',m.math('MULTIPLY',m.math('MULTIPLY',m.math('MAXIMUM',m.math('SUBTRACT',d,.08),0.),(ex,0)),-2.)))
    y=m.n('MixShader'); m.set(y.inputs[0],m.math('MULTIPLY',f,seen)); m.set(y.inputs[1],shader); m.set(y.inputs[2],m.n('Emission',Color=(col,0),Strength=_live.get('gain',1.))); m.m.cycles.emission_sampling='NONE'; return m.out(y)
def glow(K,name,col,e,mis=False): m=K.Mat(name); m.n('Emission',Color=(*col[:3],1),Strength=e); m.m.cycles.emission_sampling='AUTO' if mis else 'NONE'; return m.out(m.t.nodes[-1])
def lamp(K,*a,glossy=True,**k): o=K.light(*a,**k); o.visible_camera=False; o.visible_transmission=False; o.visible_glossy=glossy; return o
def vadd(m,a,b): n=m.n('VectorMath',dict(operation='ADD')); m.set(n.inputs[0],(a,0)); m.set(n.inputs[1],(b,0)); return n
FILM=['#0e1a1d','#3a5256']   # slick on the pipe floor; the sewer take asks for a darker one
def clay_mat(K): # salt-glazed terracotta: orange-red body under a thin glassy coat, orange-peel skin, iron specks, crazing, lime, wet
    c=K.srgb; m=K.Mat('terracotta'); M=m.math; A=m.attr('A'); B=m.attr('B'); a=m.n('SeparateColor',Color=(A,'Color')); b=m.n('SeparateColor',Color=(B,'Color')); P=(m.n('TexCoord'),'Object'); n1=m.noise(P,24,5,.6); n2=m.noise(P,330,3,.62); n3=m.noise(P,95,3,.6); sp=m.n('TexVoronoi',Vector=P,Scale=230.,Randomness=1.)
    v=M('ADD',M('MULTIPLY',(a,'Red'),.50),M('MULTIPLY',(n1,0),.72)); v=M('ADD',v,M('MULTIPLY',M('SUBTRACT',(n2,0),.5),.22)); base=m.ramp(v,[(.34,c('#5f3624')),(.52,c('#9d6140')),(.68,c('#c7895e')),(.86,c('#e2b68b'))]); fl=m.ramp((m.noise(P,42,3,.62,.8),0),[(.52,0.),(.70,1.)]); base=m.mix(M('MULTIPLY',(fl,0),.45),(base,0),c('#4c2b1e'))      # flashing from the kiln
    sf=m.ramp((sp,'Distance'),[(.07,1.),(.17,0.)]); base=m.mix(M('MULTIPLY',(sf,0),m.ramp((n3,0),[(.45,0.),(.62,.8)])),base,c('#2a100a'))
    wp=m.n('VectorMath',dict(operation='MULTIPLY_ADD')); m.set(wp.inputs[0],(n3,1)); m.set(wp.inputs[1],(.0045,.0045,.0045)); m.set(wp.inputs[2],P)
    cz=[m.ramp((m.n('TexVoronoi',dict(feature='DISTANCE_TO_EDGE'),Vector=(wp,0),Scale=q,Randomness=1.),0),[(0.,1.),(w,0.)]) for q,w in ((235.,.026),(560.,.034))]; pz=m.ramp((n1,0),[(.42,0.),(.58,1.)]); cr=M('MAXIMUM',(cz[0],0),M('MULTIPLY',(cz[1],0),M('MULTIPLY',(pz,0),.7))); cr=M('MULTIPLY',cr,m.ramp((m.noise(P,14,3,.5),0),[(.42,.05),(.62,1.)])); base=m.mix(M('MULTIPLY',cr,.62),base,c('#33130b'))                                                                                                # crazing
    bd=m.noise((m.n('Mapping',Vector=P,Scale=(.35,1.,1.)),0),70,3,.6,.5); base=m.mix(M('MULTIPLY',(b,'Green'),m.ramp((bd,0),[(.34,.80),(.60,1.)])),base,m.mix((n2,0),c(FILM[0]),c(FILM[1]))); li=M('ADD',M('MULTIPLY',(b,'Red'),.95),M('MULTIPLY',(A,'Alpha'),.75),clamp=True); li=M('MULTIPLY',li,m.ramp((n3,0),[(.34,.1),(.58,1.)]),clamp=True)
    cf=M('MULTIPLY',(a,'Green'),m.ramp(M('ADD',(n3,0),M('MULTIPLY',(a,'Green'),.38)),[(.50,0.),(.72,1.)]),clamp=True); cf=M('MAXIMUM',cf,M('MULTIPLY',li,.85)); cc=m.ramp(M('ADD',M('MULTIPLY',(n2,0),.8),M('MULTIPLY',(n1,0),.25)),[(.36,c('#9a8d80')),(.52,c('#d3c8b6')),(.70,c('#f4eee0'))]); base=m.mix(cf,base,(cc,0))
    h=M('ADD',M('MULTIPLY',(m.noise(P,480,3,.62),0),M('ADD',.5,M('MULTIPLY',(a,'Green'),1.6))),M('MULTIPLY',(n3,0),.5)); bp=m.bump(h,.0011,.6)
    g=m.ramp(M('ADD',(n2,0),M('MULTIPLY',(n1,0),.25)),[(.45,c('#1c300c')),(.60,c('#4a7419')),(.74,c('#8fb233')),(.86,c('#c4d862'))]); mf=m.ramp(M('ADD',M('ADD',(a,'Blue'),M('MULTIPLY',M('SUBTRACT',(n3,0),.5),1.0)),M('MULTIPLY',M('SUBTRACT',(n2,0),.5),.6)),[(.40,0.),(.72,1.)]); base=m.mix((mf,0),base,(g,0))
    r=M('ADD',M('MULTIPLY',cf,.5),(m.ramp((n3,0),[(.35,.10),(.65,.32)]),0),clamp=True); r=M('MAXIMUM',r,M('MULTIPLY',(mf,0),.9)); cb=m.bump(M('ADD',(m.noise(P,170,2,.5),0),M('MULTIPLY',(m.noise(P,520,2,.5),0),.30)),.0010,.55); cw=M('MULTIPLY',(m.ramp((n1,0),[(.34,.35),(.50,1.)]),0),M('MULTIPLY',M('SUBTRACT',1.,(mf,0)),M('SUBTRACT',1.,M('MULTIPLY',cf,.55))))
    s=m.n('BsdfPrincipled',Base_Color=base,Roughness=r,Normal=bp,Coat_Weight=cw,Coat_IOR=1.42,Coat_Roughness=m.ramp((n3,0),[(.36,.03),(.62,.17)]),Coat_Normal=cb); return air(m,s)
def edge_mat(K): c=K.srgb; m=K.Mat('fracture'); P=(m.n('TexCoord'),'Object'); n=m.noise(P,260,6,.7); r=m.ramp((n,0),[(.3,c('#7a3a20')),(.55,c('#b8673c')),(.75,c('#dd9a68'))]); return air(m,m.n('BsdfPrincipled',Base_Color=(r,0),Roughness=.7,Normal=m.bump((n,0),.002,.9),Coat_Weight=.4,Coat_Roughness=.2))
def soil_mat(K): c=K.srgb; m=K.Mat('soil'); P=(m.n('TexCoord'),'Object'); n=m.noise(P,150,8,.72); r=m.ramp((n,0),[(.32,c('#2a1c10')),(.50,c('#5d4a24')),(.62,c('#5f7a2a')),(.78,c('#a3b04e'))]); return m.out(m.n('BsdfPrincipled',Base_Color=(r,0),Roughness=.95,Specular_IOR_Level=.2,Normal=m.bump((n,0),.006,1.)))
def dark_mat(K): m=K.Mat('crackline'); return air(m,m.n('BsdfPrincipled',Base_Color=K.srgb('#1c0905'),Roughness=.9,Specular_IOR_Level=.1))
def strand_mat(K): # young root: cream to gold, half the light goes straight through, thin wet gloss
    c=K.srgb; m=K.Mat('rootlet'); t=(m.attr('tint'),'Fac'); r=m.ramp(t,[(0.,c('#cfa062')),(.30,c('#ecd3a4')),(.65,c('#f8ecd2')),(1.,c('#fffaf0'))]); x=m.n('MixShader'); m.set(x.inputs[0],.55); m.set(x.inputs[1],m.n('BsdfDiffuse',Color=(r,0))); m.set(x.inputs[2],m.n('BsdfTranslucent',Color=m.mix(.30,(r,0),(1.,.82,.52,1)))); y=m.n('MixShader'); m.set(y.inputs[0],m.math('MULTIPLY',m.n('Fresnel',IOR=1.40),1.,clamp=True)); m.set(y.inputs[1],x); m.set(y.inputs[2],m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=.16)); return air(m,y)
def wood_mat(K): # smooth thicker roots: honey skin, faint rings, wet; paler towards the young end
    c=K.srgb; m=K.Mat('root'); t=(m.attr('tint'),'Fac'); P=(m.n('TexCoord'),'Object'); n=m.noise(P,300,4,.6); n1=m.noise(P,60,4,.6); v=m.math('ADD',m.math('MULTIPLY',t,.72),m.math('MULTIPLY',(n1,0),.42)); r=m.ramp(v,[(.16,c('#8a5630')),(.40,c('#b98250')),(.66,c('#dcb988')),(.92,c('#f4e3c4'))]); return air(m,m.n('BsdfPrincipled',Base_Color=(r,0),Roughness=.42,Subsurface_Weight=.0,Normal=m.bump(m.math('ADD',(n,0),m.math('MULTIPLY',(n1,0),.5)),.0009,.6),Coat_Weight=.85,Coat_IOR=1.36,Coat_Roughness=.08))
def lime_mat(K): c=K.srgb; m=K.Mat('calcite'); x=m.n('MixShader'); m.set(x.inputs[0],.45); m.set(x.inputs[1],m.n('BsdfPrincipled',Base_Color=c('#f1e9da'),Roughness=.35,Coat_Weight=.8,Coat_Roughness=.05)); m.set(x.inputs[2],m.n('BsdfTranslucent',Color=c('#f6e6c8'))); return air(m,x)
def leaf_mat(K,name,stops,wire='#1a0d08',gloss=.10): # thin leaf: half the light goes through, which is what makes it glow against a shaft
    c=K.srgb; m=K.Mat(name); t=(m.attr('tip'),'Fac'); rn=(m.n('ObjectInfo'),'Random'); v=m.math('ADD',m.math('MULTIPLY',t,.75),m.math('MULTIPLY',rn,.25)); r=m.ramp(v,[(p,c(h)) for p,h in stops]); col=m.mix(m.math('LESS_THAN',t,-.5),(r,0),c(wire)); d=m.n('BsdfDiffuse',Color=col); tl=m.n('BsdfTranslucent',Color=m.mix(.5,col,(.55,.72,.10,1))); x=m.n('MixShader'); m.set(x.inputs[0],.46); m.set(x.inputs[1],d); m.set(x.inputs[2],tl); y=m.n('MixShader'); m.set(y.inputs[0],m.math('MULTIPLY',m.n('Fresnel',IOR=1.4),gloss*2.5,clamp=True)); m.set(y.inputs[1],x); m.set(y.inputs[2],m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=.32)); return air(m,y)
def cap_mat(K,name,fox): # bonnet mushrooms: watery flesh, ribs of the gills showing through; the fox ones carry a dim light of their own in the gills
    m=K.Mat(name); M=m.math; t=(m.attr('tip'),'Fac'); a=(m.attr('ang'),'Fac'); stem=M('LESS_THAN',t,-.5); rib=M('ADD',.62,M('MULTIPLY',M('SINE',M('MULTIPLY',a,26.)),.38)); c=K.srgb; r=m.ramp(t,[(0.,c('#fbf2dd')),(.35,c('#f0dcb4')),(1.,c('#c98f55'))]); col=m.mix(stem,(r,0),c('#f3e8d2')); col=m.mix(M('MULTIPLY',M('SUBTRACT',1.,rib),.35),col,c('#b98a55')); x=m.n('MixShader'); m.set(x.inputs[0],.55); m.set(x.inputs[1],m.n('BsdfPrincipled',Base_Color=col,Roughness=.32,Coat_Weight=.6,Coat_Roughness=.08)); m.set(x.inputs[2],m.n('BsdfTranslucent',Color=col))
    if fox: e=M('MULTIPLY',M('ADD',M('MULTIPLY',M('ADD',M('MULTIPLY',rib,M('SUBTRACT',1.,t)),M('MULTIPLY',t,.40)),M('SUBTRACT',1.,stem)),M('MULTIPLY',stem,.10)),M('ADD',.40,M('MULTIPLY',(m.n('ObjectInfo'),'Random'),.8))); y=m.n('AddShader'); m.set(y.inputs[0],x); m.set(y.inputs[1],m.n('Emission',Color=(*FOX,1),Strength=M('MULTIPLY',e,.12))); x=y
    return air(m,x)
def fox_mat(K): m=K.Mat('foxfire'); t=(m.attr('tint'),'Fac'); P=(m.n('TexCoord'),'Object'); n=m.ramp((m.noise(P,38,3,.6),0),[(.40,.04),(.64,1.)]); mp=(m.n('Mapping',dict(name='pulse'),Vector=P,Scale=(9,9,9)),0); q=m.ramp((m.noise(mp,1.,2,.5),0),[(.35,.55),(.65,1.)]); y=m.n('AddShader'); m.set(y.inputs[0],m.n('BsdfDiffuse',Color=(.55,.62,.50,1))); m.set(y.inputs[1],m.n('Emission',Color=(*FOX,1),Strength=m.math('MULTIPLY',m.math('MULTIPLY',t,(n,0)),m.math('MULTIPLY',(q,0),.42)))); m.m.cycles.emission_sampling='NONE'; return m.out(y)
def drop_mat(K): # hanging drop: a real lens, helped a little so that every tip carries the spark of the light it hangs in
    m=K.Mat('tipdrop'); M=m.math; e=(m.attr('e'),'Vector'); g=m.n('BsdfPrincipled',Base_Color=(1,1,1,1),Roughness=0.,IOR=1.333,Transmission_Weight=1.); lw=m.n('LayerWeight',Blend=.5); N=(m.n('NewGeometry'),'Normal'); dt=m.n('VectorMath',dict(operation='DOT_PRODUCT')); m.set(dt.inputs[0],N); m.set(dt.inputs[1],tuple(nrm(-SUN*np.array([1,1,-.5])))); k=m.ramp((dt,'Value'),[(.35,0.),(.80,.10),(.93,1.)]); em=m.n('Emission',Color=e,Strength=M('ADD',.008,M('MULTIPLY',(k,0),1.))); y=m.n('AddShader'); m.set(y.inputs[0],g); m.set(y.inputs[1],em); lp=m.n('LightPath'); z=m.n('MixShader'); m.set(z.inputs[0],M('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(z.inputs[1],y); m.set(z.inputs[2],m.n('BsdfTransparent')); m.m.cycles.emission_sampling='NONE'; return m.out(z)
def spark(s): # colour and strength of the light a drop hangs in, by place
    k=[15.8,16.1,16.6,17.0,17.4,17.7,18.0,18.25,18.6,19.0,19.4,19.8,20.4,20.9]; return np.stack([np.interp(s,k,v) for v in ([2.,5.,4.5,6.,2.5,.10,.15,3.,8.,6.,2.,1.0,1.4,2.],[1.,2.8,2.7,3.8,1.6,.45,.55,2.,5.2,4.,2.,1.7,2.4,3.4],[.4,1.,1.,1.4,.8,.22,.28,.9,2.,1.7,2.2,2.6,3.8,5.2])],-1)
def beam(K,c,ex,ey,a,b,ln,p,seed): # (the floor under dd keeps a shaft seen end-on, as the stream mirrors it, from burning out) c = middle of the hole, ex,ey = its axes across the light, a,b = half sizes, ln = length to the ground
    m=K.Mat('beam'); ge=m.n('NewGeometry'); P=(ge,'Position'); I=(ge,'Incoming'); dot=lambda u,v:(lambda n:(m.set(n.inputs[0],u),m.set(n.inputs[1],v),(n,'Value'))[2])(m.n('VectorMath',dict(operation='DOT_PRODUCT'))); M=m.math; ax,ay=tuple(ex/a),tuple(ey/b); c0=c+SUN*ln*.5
    u0=M('SUBTRACT',dot(P,ax),float(c0@ex/a)); v0=M('SUBTRACT',dot(P,ay),float(c0@ey/b)); du,dv=dot(I,ax),dot(I,ay); dd=M('ADD',M('MULTIPLY',du,du),M('MULTIPLY',dv,dv)); q=M('SQRT',M('MAXIMUM',dd,260.)); pe=M('DIVIDE',M('SUBTRACT',M('MULTIPLY',u0,dv),M('MULTIPLY',v0,du)),q); ts=M('MULTIPLY',M('DIVIDE',M('ADD',M('MULTIPLY',u0,du),M('MULTIPLY',v0,dv)),M('MAXIMUM',dd,1.)),-1.)   # nearest point of the ray to the axis of the shaft
    n=m.n('VectorMath',dict(operation='SCALE')); m.set(n.inputs[0],I); m.set(n.inputs['Scale'],ts); Q=vadd(m,(ge),(n)); m.set(Q.inputs[0],P); w=M('ADD',dot((Q,0),tuple(SUN)),float(ln*.5-c0@SUN)); fl=m.n('MapRange',dict(interpolation_type='SMOOTHERSTEP'),Value=w,From_Min=-.10,From_Max=ln*.12); fe=m.n('MapRange',Value=w,From_Min=0.,From_Max=ln*1.02,To_Min=1.,To_Max=.50)
    x=m.n('CombineXYZ',X=M('MULTIPLY',pe,2.6),Y=M('MULTIPLY',w,.8),Z=float(seed*3.7)); st=m.ramp((m.noise((x,0),1.,4,.62),0),[(.34,.22),(.66,1.)]); mp=m.n('Mapping',dict(name='drift'),Vector=(Q,0),Scale=(12,12,12)); mo=m.ramp((m.noise((mp,0),1.,4,.6),0),[(.30,.30),(.72,1.)]); core=M('EXPONENT',M('MULTIPLY',M('MULTIPLY',pe,pe),-1.15)); I_=M('MULTIPLY',M('DIVIDE',core,q),M('MULTIPLY',M('MULTIPLY',(fl,0),(fe,0)),M('MULTIPLY',(st,0),(mo,0))))
    d=(m.n('CameraData'),'View Distance'); nr=m.n('MapRange',Value=d,From_Min=.04,From_Max=.22); half=M('ADD',M('MULTIPLY',(ge,'Backfacing'),.55),M('MULTIPLY',M('SUBTRACT',1.,(ge,'Backfacing')),M('MULTIPLY',(nr,0),.45))); em=m.n('Emission',Color=(1.,.80,.47,1),Strength=M('MULTIPLY',M('MULTIPLY',I_,half),15.*p)); ad=m.n('AddShader'); m.set(ad.inputs[0],em); m.set(ad.inputs[1],m.n('BsdfTransparent')); m.m.cycles.emission_sampling='NONE'; m.out(ad)
    k=np.arange(20)*TAU/20; ring=ex*(np.cos(k)*a*2.3)[:,None]+ey*(np.sin(k)*b*2.3)[:,None]; V=np.concatenate([c-SUN*.06+ring,c+SUN*(ln+.02)+ring]); f=[[i,(i+1)%20,20+(i+1)%20,20+i] for i in range(20)]; o=K.mesh('beam',V,f,m.m,smooth=False); o.visible_diffuse=False; o.visible_shadow=False; o.visible_transmission=False; _live.setdefault('beams',[]).append(m.m)
def hair_obj(K,name,Q,R,tint,mat):
    import bpy; m,n,_=Q.shape; cu=bpy.data.hair_curves.new(name); cu.add_curves([n]*m); cu.attributes['position'].data.foreach_set('vector',Q.astype(np.float32).ravel()); at=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT'); at.data.foreach_set('value',R.astype(np.float32).ravel()); t=cu.attributes.new('tint','FLOAT','POINT'); t.data.foreach_set('value',np.asarray(tint,np.float32).ravel()); cu.materials.append(mat); return K.link(bpy.data.objects.new(name,cu))
def scatter(K,name,protos,mat,P,R,Z,I): # real instances: a cloud of anchors, each picks a plant, a turn and a size
    import bpy; D=bpy.data; col=D.collections.new(name)
    for k,(v,f,at) in enumerate(protos): me=K.mesh_data(f'{name}{k:02d}',v,f,attrs=at); me.materials.append(mat); q=D.objects.new(f'{name}{k:02d}',me); col.objects.link(q)
    me=D.meshes.new(name+'_at'); n=len(P); me.vertices.add(n); me.vertices.foreach_set('co',P.astype(np.float32).ravel())
    for nm,ty,a,key in (('rot','FLOAT_VECTOR',R.astype(np.float32),'vector'),('scl','FLOAT',Z.astype(np.float32),'value'),('pick','INT',I.astype(np.int32),'value')): me.attributes.new(nm,ty,'POINT').data.foreach_set(key,a.ravel())
    g=D.node_groups.new(name,'GeometryNodeTree'); g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry'); N=g.nodes.new; i,o,ci,ip,er=N('NodeGroupInput'),N('NodeGroupOutput'),N('GeometryNodeCollectionInfo'),N('GeometryNodeInstanceOnPoints'),N('FunctionNodeEulerToRotation'); ci.inputs['Collection'].default_value=col; ci.inputs['Separate Children'].default_value=True; ci.inputs['Reset Children'].default_value=True; ip.inputs['Pick Instance'].default_value=True
    def na(nm,ty): q=N('GeometryNodeInputNamedAttribute'); q.data_type=ty; q.inputs['Name'].default_value=nm; return next(x for x in q.outputs if x.enabled and x.name=='Attribute')
    l=g.links.new; l(i.outputs[0],ip.inputs['Points']); l(ci.outputs[0],ip.inputs['Instance']); l(na('pick','INT'),ip.inputs['Instance Index']); l(na('rot','FLOAT_VECTOR'),er.inputs[0]); l(er.outputs[0],ip.inputs['Rotation']); l(na('scl','FLOAT'),ip.inputs['Scale']); l(ip.outputs[0],o.inputs[0]); ob=K.link(D.objects.new(name,me)); ob.modifiers.new('grow','NODES').node_group=g; return ob
def points_e(K,name,p,r,mat,e): # point cloud with a colour per point
    o=K.points(name,p,r,mat); at=o.data.attributes.new('e','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',np.asarray(e,np.float32).ravel()); return o
def soil_hole(K,L,o,mats): # sun, its shaft, the ragged earth above the hole and a scrap of bright leaves behind it
    s,u=o['s'],o['u']; T,X,U=[a[0] for a in axes(L,np.array([s]))]; m=to_world(L,polar(np.array([s]),np.array([u]),RC))[0]; n=X*math.sin(u)+U*math.cos(u); sz=max(o['ls'],o['la']); g=rng(400+o['seed']); ripple(K.light('SPOT',m-SUN*1.4,m,58.*o['p'],GOLD,.008,spot=2*math.degrees(math.atan((sz+.014)/1.4)),blend=.12,name='sun').data,260.,.05)
    ex=nrm(T-SUN*(T@SUN)); ey=np.cross(SUN,ex); hh=to_world(L,polar(np.array([s]),np.array([u]),RC))[0][2]-to_world(L,np.array([[s,0,LEVEL]]))[0][2]
    if o['kind']!='ring': beam(K,m,ex,ey,o['ls']*(.80 if o['kind']=='shard' else .95),max(o['la'],.0052)*.95,hh/-SUN[2],o['p'],o['seed'])
    na,nn=40,18; a=np.arange(na)*TAU/na; v=np.linspace(0,1,nn)[:,None]; wl=Wall(np.linspace(0,.10,nn),na,.03); R=1+.20*wl.fbm(.02,o['seed']*7,4)+.8*v; V=m-SUN*.020-SUN*v[...,None]*.13+(np.cos(a)*R*(o['ls']+.008))[...,None]*ex+(np.sin(a)*R*(o['la']+.009))[...,None]*ey; V=V.reshape(-1,3); c=to_world(L,np.array([[s,0,0]]))[0]; d=V-c; q=d-(d@T)[:,None]*T; l=np.linalg.norm(q,axis=1); V=V+q/np.maximum(l,1e-6)[:,None]*np.maximum(RC+.021-l,0)[:,None]; K.mesh('soil',V,K.grid_faces(nn,na,True),mats['soil'])
    hs=sz*2.4+.02; sk=K.mesh('skyw',m-SUN*.17+(ex*np.array([-1,1,1,-1])[:,None]+ey*np.array([-1,-1,1,1])[:,None])*hs,[[0,1,2,3]],leafsky(K)); sk.visible_shadow=False; sk.visible_diffuse=False; sk.visible_glossy=False;
    lamp(K,'AREA',m+n*.010,m-n*.05-T*.03,.12*o['p'],(1.,.78,.42),max(.016,2.2*o['la']),size_y=2.2*o['ls'],name='skyfill',glossy=False)          # soft daylight from the leaves 
    if o['kind']!='ring': # where the shaft meets the stream, ripples throw a net of light back up on the vault (narrow and above the stream, or it burns a patch into the bed)
        w=m+SUN*(hh/-SUN[2]); r=SUN-2*(SUN@U)*U; k=K.light('SPOT',w+U*.014,w+U*.014+r,.16*o['p'],(1.,.74,.38),.0012,spot=92,blend=.7,name='caustic'); k.visible_camera=False; k.visible_glossy=False; k.visible_transmission=False; ripple(k.data)
def ripple(l,k=3.2,base=.05): # light net for a lamp: thin bright cells that slide and change. k = fineness, base = how much light there is between the lines
    l.use_nodes=True; t=l.node_tree; N=t.nodes.new; em=next(n for n in t.nodes if n.type=='EMISSION'); L=t.links.new; tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.name='slide'; mp.inputs['Scale'].default_value=(k,k,k); no=N('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2.2; no.inputs['Detail'].default_value=2; mx=N('ShaderNodeVectorMath'); mx.operation='MULTIPLY_ADD'; mx.inputs[1].default_value=(.55,.55,.55); L(tc.outputs['Normal'],mp.inputs[0]); L(mp.outputs[0],no.inputs['Vector']); L(no.outputs[1],mx.inputs[0]); L(mp.outputs[0],mx.inputs[2]); s=None
    for sc in (1.,1.7): v=N('ShaderNodeTexVoronoi'); v.voronoi_dimensions='4D'; v.feature='DISTANCE_TO_EDGE'; v.name=f'cells{sc}'; v.inputs['Scale'].default_value=sc; L(mx.outputs[0],v.inputs['Vector']); r=N('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=0; e[0].color=(1,1,1,1); e[1].position=.42; e[1].color=(0,0,0,1); q=e.new(.10); q.color=(.22,.22,.22,1); L(v.outputs['Distance'],r.inputs[0]); a=N('ShaderNodeMath'); a.operation='ADD'; L(r.outputs[0],a.inputs[0]); (L(s.outputs[0],a.inputs[1]) if s else setattr(a.inputs[1],'default_value',base)); s=a
    p=N('ShaderNodeMath'); p.operation='POWER'; p.inputs[1].default_value=1.7; L(s.outputs[0],p.inputs[0]); L(p.outputs[0],em.inputs['Strength']); _live.setdefault('nets',[]).append((t,k/3.2))
def leafsky(K):
    m=K.D.materials.get('leafsky')
    if m: return m
    m=K.Mat('leafsky'); P=(m.n('TexCoord'),'Object'); v=m.n('TexVoronoi',Vector=P,Scale=120.,Randomness=1.); n=m.noise(P,60,4,.65); r=m.ramp(m.math('ADD',m.math('MULTIPLY',(v,'Distance'),.55),m.math('MULTIPLY',(n,0),.6)),[(.40,(.02,.04,.005)),(.50,(.22,.36,.03)),(.58,(1.1,1.0,.24)),(.70,(4.2,3.3,1.4))]); m.m.cycles.emission_sampling='NONE'; return m.out(m.n('Emission',Color=(r,0),Strength=1.))
def arc(K,L,s,u0,u1,col,e,p,name='leak'): # daylight leaking through an open joint: a bright line behind the ring, and the soft light it throws on the roots
    b=np.linspace(u0,u1,24); q=np.concatenate([polar(np.full(24,s+d),b,RC+.0095) for d in (-.0022,.0030)]); k=np.arange(23); m=K.Mat(name); P=(m.n('TexCoord'),'Object'); n=m.ramp((m.noise(P,150,4,.7),0),[(.44,.0),(.62,1.)]); m.m.cycles.emission_sampling='NONE'; m.out(m.n('Emission',Color=(*col,1),Strength=m.math('MULTIPLY',(n,0),e))); o=K.mesh(name,to_world(L,q),np.stack([k,k+1,k+25,k+24],1),m.m); o.visible_shadow=False; o.visible_diffuse=False
    e_=np.linspace(u0,u1,4)
    for a,b_ in zip(e_[:-1],e_[1:]): c=(a+b_)/2; x=to_world(L,polar(np.array([s+.011,s-.05]),np.full(2,c),np.array([RC-.006,.012]))); lamp(K,'AREA',x[0],x[1],p/3,col,.0026,size_y=(b_-a)*RC*.50,name=name+'lamp')
def lights(K,L):
    J=L.JOINT_CLAY; mats=dict(soil=soil_mat(K)); [soil_hole(K,L,o,mats) for o in GAPS]; day=(1.,.76,.44); leaf=(.86,1.,.42); Wp=lambda s,x,h:to_world(L,np.array([[s,x,h]]))[0]
    e=Wp(S1,0,0); T=axes(L,np.array([S1]))[0][0]
    for i,u0,u1,col,e,p in ((0,-.9,.6,day,9.,.13),(1,-1.25,.95,day,9.,.24),(2,-.35,1.25,leaf,4.5,.07),(4,-1.3,1.25,day,11.,.26),(3,.2,1.1,(1.,.66,.30),2.5,.022),(5,-1.05,.75,(1.,.84,.60),6.,.12),(6,-.7,1.0,(.80,.90,1.),3.,.05),(7,-1.0,1.0,(.70,.86,1.),3.,.05)): arc(K,L,J[i],u0,u1,col,e,p,f'leak{i}')
    for s,u,p in ((17.66,-1.0,.0020),(17.80,1.15,.0026),(17.93,-1.0,.0036),(17.96,1.0,.0036),(17.98,.1,.0026),(18.09,-.9,.0016)): lamp(K,'POINT',to_world(L,polar(np.array([s]),np.array([u]),.052))[0],power=p*1.6,color=FOX,size=.010,name='foxglow',glossy=False)
    big_light(K,L); q_=T; import layouts.trunk as TR; g_=_live['mouthglow']=lamp(K,'AREA',TR.W(TR.MOUTH+TR.PT*1.0+np.array([0,0,.25])),TR.W(TR.MOUTH-TR.PT*.6),power=0.,color=(1.,.80,.58),size=.5,name='mouthglow',glossy=False); f=lamp(K,'POINT',Wp(16,0,0),power=0.,color=(1.,.80,.60),size=.02,name='fill',glossy=False); _live['fill']=f
def vista(K,L): # what the broken mouth frames: a picture of the next take's own set, baked with takes/try_roots_vista.py to cache/sets/roots_vista.exr (that take is exposed 1.1 stops up at its start)
    import bpy; e=to_world(L,np.array([[S1,0,0]]))[0]; T,X,U=[a[0] for a in axes(L,np.array([S1]))]; p=K.ROOT+'/cache/sets/roots_vista.exr'; m=K.Mat('beyond')
    if os.path.exists(p): im=bpy.data.images.load(p); im.colorspace_settings.name='Linear Rec.709'; col=(m.n('TexImage',dict(image=im,extension='EXTEND'),Vector=(m.n('UVMap'),0)),0)
    else: sx=m.n('SeparateXYZ',Vector=(m.n('UVMap'),0)); r=m.ramp((sx,'Y'),[(0.,(.01,.02,.03)),(.45,(.10,.17,.25)),(.62,(.30,.45,.62)),(1.,(.05,.09,.14))]); col=(r,0)
    em=m.n('Emission',Color=col,Strength=2.**1.1 if os.path.exists(p) else 1.); m.m.cycles.emission_sampling='NONE'; m.out(em); a=np.linspace(-1,1,33); b=np.linspace(-1,1,17); A,B=np.meshgrid(a,b,indexing='ij'); R=6.; V=e+R*(T*np.cos(A*.87)[...,None]+X*np.sin(A*.87)[...,None]+U*(np.tan(.62)*B)[...,None]); o=K.mesh('beyond',V.reshape(-1,3),sheet(33,17),m.m,uv=np.stack([np.tan(A*.87)/1.4281*.5+.5,math.tan(.62)*B/np.cos(A*.87)/(1.4281*9/16)*.5+.5],-1).reshape(-1,2)); o.visible_diffuse=False; o.visible_shadow=False
def mist(K,L): # low mist that rolls in from the big sewer: soft cards across the stream, each dissolving as the lens comes near
    m=K.Mat('mist'); uv=m.n('SeparateXYZ',Vector=(m.n('UVMap'),0)); P=(m.n('TexCoord'),'Object'); mp=m.n('Mapping',dict(name='drift'),Vector=P,Scale=(11,11,26)); n=m.ramp((m.noise((mp,0),1.,5,.6,.6),0),[(.40,0.),(.75,1.)]); v=m.math('POWER',m.math('SUBTRACT',1.,(uv,'Y')),1.6); cd=m.n('CameraData'); nr=m.n('MapRange',Value=(cd,'View Distance'),From_Min=.06,From_Max=.32); a=m.math('MULTIPLY',m.math('MULTIPLY',v,(n,0)),m.math('MULTIPLY',(nr,0),(m.attr('k'),'Fac'))); s=m.n('MixShader'); m.set(s.inputs[0],m.math('MULTIPLY',a,.24)); m.set(s.inputs[1],m.n('BsdfTransparent')); m.set(s.inputs[2],m.n('Emission',Color=(*COLD,1),Strength=.40)); m.m.cycles.emission_sampling='NONE'; m.out(s); _live['mist']=m.m; V=[];F=[];U=[];k_=[];n=0
    for s in np.arange(19.75,20.87,.058): x,h=np.meshgrid(np.linspace(-.075,.075,17),np.linspace(-.055,.060,12),indexing='ij'); V.append(to_world(L,np.stack([s+.25*(h+.05),x,h],-1)).reshape(-1,3)); F.append(sheet(17,12)+n); U.append(np.stack([x*0+.5,(h+.055)/.115],-1).reshape(-1,2)); k_.append((sm(19.6,20.5,s)*sm(0.,.022,RC-np.hypot(x,h))*sm(-.055,-.036,h)).ravel()); n+=17*12
    o=K.mesh('mist',np.concatenate(V),np.concatenate(F),m.m,uv=np.concatenate(U),attrs=dict(k=np.concatenate(k_))); o.visible_shadow=False; o.visible_diffuse=False
def spore_mat(K): # drifting dust and spores: bright only where a shaft crosses, dissolving before they reach the lens
    m=K.Mat('spore'); nr=m.n('MapRange',Value=((m.n('CameraData'),'View Distance')),From_Min=.10,From_Max=.22); x=m.n('MixShader'); m.set(x.inputs[0],(nr,0)); m.set(x.inputs[1],m.n('BsdfTransparent')); m.set(x.inputs[2],m.n('Emission',Color=(m.attr('e'),'Vector'),Strength=1.)); m.m.cycles.emission_sampling='NONE'; return m.out(x)
def shell(K,L,C): # the pipe itself
    cm=_live['cm']=clay_mat(K); em=edge_mat(K)
    for i,(v,f,at) in enumerate(q if len(q[1]) else (None,)*3 for q in C['parts']):
        if f is None: continue
        u,ix=np.unique(f,return_inverse=True); K.mesh(f'clay{i}',v[u],ix.reshape(f.shape),em if i in (1,2) else cm,attrs={k:a[u] for k,a in at.items()})
    K.mesh('cracks',*C['fine'],dark_mat(K))
def big_light(K,L,g=1.): # the big space: most of its light only shades the clay, a smaller share is also mirrored in glaze and water. The mirrored lamp must stand in front: a lamp hidden from reflections still blocks the one behind it
    e=to_world(L,np.array([[S1,0,0]]))[0]; T=axes(L,np.array([S1]))[0][0]; return [lamp(K,'AREA',e+T*d+np.array([0,0,.30]),e-T*.6,p*g,COLD,.8,name="bigspace",glossy=gl) for p,gl,d in ((26.,False,1.45),(MIRROR,True,1.20))]
MIRROR=2.
def mouth_piece(K,L,s0=20.2,ev=1.1): # for the take that starts inside the pipe: the same last stretch with its broken end and the same cold light on it (on it alone). ev = that take's exposure at the join
    import bpy; _live.update(L=L,K=K,gain=2.**-ev); n=set(bpy.data.objects); shell(K,L,cached('clayend',lambda L:clay_geo(L,s0),L)); c=bpy.data.collections.new('claypipe'); [c.objects.link(o) for o in set(bpy.data.objects)-n]; e=to_world(L,np.array([[20.45,0,.035]]))[0]
    for l in (*big_light(K,L,2.**-ev),lamp(K,'POINT',e,power=.0035*2.**-ev,color=(.66,.82,1.),size=.02,name='pipefill',glossy=False)): l.light_linking.receiver_collection=c
    return c
def build(K,L,vista_=True):
    import bpy; _live.clear(); sc=bpy.context.scene; sc.cycles_curves.shape='RIBBONS'; sc.cycles_curves.subdivisions=2; _live.update(L=L,K=K); G=cached('roots',geo,L); _live['G']=G; W=lambda q:to_world(L,q); shell(K,L,G['clay'])
    sm_=strand_mat(K); v,f,at=G['wood']; K.mesh('roots',v,f,wood_mat(K),attrs=at); Q,R=G['fine']; hair_obj(K,'fans',W(Q),R,np.clip(np.linspace(.25,1.,16)[None]+rng(3).normal(0,.12,(len(Q),1)),0,1)*np.ones(R.shape),sm_); Q,R=G['fox']; b=np.interp(Q[...,0],[17.45,17.62,17.80,17.95,18.10,18.24],[0,.35,.8,1.,.7,0.])*np.linspace(1.,.55,14)[None]; hair_obj(K,'foxfire',W(Q),R,b,fox_mat(K))
    k=(G['foxd']>=2)&(rng(4).random(len(G['foxd']))<.09); tp=Q[k,-1]; K.points('foxtips',W(tp*[1,.985,.985]),np.full(len(tp),.00020),glow(K,'foxtip',(.42,1.,.36),.8)).visible_shadow=False
    # curtains, one object of strands and one of drops for each joint, so that only what is near has to move
    H=[]; dm=drop_mat(K); J=L.JOINT_CLAY
    for mi,M in enumerate(MASS):
        A,B=G['curt'][2*mi:2*mi+2]; tp=G['tips'][mi]
        for nm,q in (('strands',A),('rootlets',B)): m,n,_=q['Q'].shape; o=hair_obj(K,f'{nm}{mi}',W(q['Q']),q['R'],q['t0'],sm_); H.append(dict(o=o,Q=q['Q'],mid=q['mid'],idx=q['idx'],s=J[M['j']]))
        P,r,mid,_,ix=tp; o=points_e(K,f'tips{mi}',W(P),r*1.25,dm,spark(P[:,0])*2.6); H.append(dict(o=o,Q=P[:,None],mid=mid,idx=ix,s=J[M['j']]))
    lx={}                                                                                                                                      # each lock is drawn aside as one, to the side it already leans to
    for h in H: 
        for i in np.unique(h['idx']): lx.setdefault(i,[]).append(h['Q'][h['idx']==i][...,1].mean())
    for h in H: h['sg']=np.array([np.sign(lx[i][0]+1e-6) for i in h['idx']]); h['ph']=(h['idx']*2.399)%TAU; q=h['Q']; h['d']=np.sqrt((q[...,0]-h['s'])**2+np.maximum(RC-np.hypot(q[...,1],q[...,2]),0)**2)
    _live['hair']=H; pl=G['plants']; A=lambda k:(W(pl[k][0]),*pl[k][1:]); at=lambda t:dict(tip=t)
    scatter(K,'moss',[(v,f,at(t)) for v,f,t in map(tuft,range(8))],leaf_mat(K,'mossleaf',[(.05,'#2a5210'),(.35,'#5f9a22'),(.65,'#a6d03c'),(.95,'#e4f08a')],'#a85a2c',.05),*A('moss')); scatter(K,'fern',[(v,f,at(t)) for v,f,t in [frond(i,0) for i in range(3)]+[frond(i+7,1) for i in range(3)]],leaf_mat(K,'fernleaf',[(.05,'#1f4a14'),(.45,'#47862a'),(.75,'#7ab53a'),(1.,'#c0dc66')],'#3a1c10',.12),*A('fern'))
    for nm,fx in (('shroom',0),('foxcap',1)): scatter(K,nm,[(v,f,dict(tip=t,ang=a)) for v,f,t,a in map(shroom,range(5))],cap_mat(K,nm,fx),*A(nm))
    lm=lime_mat(K); v,f,at_=pl['straw']; K.mesh('straws',v,f,lm); p=pl['strawdrop']; points_e(K,'strawdrops',W(p),rng(6).uniform(.0007,.0012,len(p)),dm,spark(p[:,0])); p,r=pl['dew']; points_e(K,'dew',W(p),r,dm,spark(p[:,0])*.35)
    g=rng(17); sp=spore_mat(K)
    for k in range(3): m=300; s=g.uniform(15.95,20.8,m); q=g.random(m)**.5*.066; a=g.uniform(0,TAU,m); h=np.maximum(q*np.cos(a),LEVEL+.008); o=points_e(K,f'spores{k}',W(np.stack([s,q*np.sin(a),h],1)),np.exp(g.normal(np.log(.00011),.35,m)),sp,spark(s)*.22); o.visible_shadow=False; _live[f'sp{k}']=o
    dr=K.points('drips',np.zeros((36,3)),np.full(36,.001),K.DROP); _live['drips']=dr; lights(K,L); mist(K,L)
    if vista_: vista(K,L)
    if not sc.world or sc.world.name=='World': K.world()
def exposure(s): return 0.
def spill(K,L,v0=1.28): # the simulation runs on in a straight pipe past the mouth; there is none, so out there the stream falls
    e=to_world(L,np.array([[S1-.012,0,0]]))[0]; T=axes(L,np.array([S1]))[0][0]
    for o in K.D.objects:
        if o.name.split('.')[0] not in ('water','spray','bubbles'): continue
        A=o.data.vertices if o.type=='MESH' else o.data.attributes['position'].data; k='co' if o.type=='MESH' else 'vector'; v=np.empty(len(A)*3,np.float32); A.foreach_get(k,v); v=v.reshape(-1,3); d=np.maximum((v-e)@T,0)
        if d.max()>0: v[:,2]-=(4.905*(d/v0)**2).astype(np.float32); A.foreach_set(k,v.ravel()); o.data.update() if o.type=='MESH' else o.data.update_tag()
def frame(K,L,f,cam_s):
    s=float(cam_s); spill(K,L) if s>19.75 else None;  t=f/24.; put=lambda o,W:(o.data.attributes['position'].data.foreach_set('vector',W.astype(np.float32).ravel()),o.data.update_tag())
    for h in _live.get('hair',[]):
        d=h['s']-s
        if not -.5<d<1.7: continue
        ph=h['ph'][:,None]; D=h['d']; Q=h['Q'].copy(); Q[...,1]+=(np.sin(1.9*t+ph)+.5*np.sin(3.1*t+2.3*ph))*D*.050; Q[...,0]+=(.7*np.sin(1.4*t+1.7*ph)+.5)*D*.050        # sway in the draught
        k=float(sm(.25,.06,d))
        if k>0: # locks that hang in our way are drawn aside, as a bead curtain is
            m=h['mid']; q=Q[m]; b=CLEAR+.006; e=b*np.sqrt(np.clip(1-((q[...,2]-AXIS)/(RC+.001-AXIS))**2,0,1)); sg=h['sg'][m][:,None]; x=q[...,1]*sg; q[...,1]=np.where(x<e,x+(e-x)*k,x)*sg; Q[m]=q
        put(h['o'],to_world(L,Q))
    a=_live.get('fill')
    if a: # the faintest following light, so that the near wall never falls to nothing
        a.location=to_world(L,np.array([[max(15.9,s-.10),0,.035]]))[0]; a.data.energy=float(np.interp(s,[15.6,16.,17.3,17.8,18.2,18.6,19.4,20.2,20.8],[0,.050,.028,.034,.032,.020,.016,.012,.010])); a.data.color=[float(np.interp(s,[19.2,20.3],[p,q])) for p,q in zip((1.,.82,.64),(.66,.82,1.))]
    if 'mouthglow' in _live: _live['mouthglow'].data.energy=9.*2.**1.5*float(sm(18.2,20.35,s))       # the sewer's own warm light finds its way up the pipe to meet us
    for k in range(3):
        o=_live.get(f'sp{k}')
        if o: o.location=(.010*math.sin(.23*t+k*2)+.003*t,.010*math.sin(.19*t+k),.006*math.sin(.31*t+2*k))
    d=_live.get('drips')
    if d: # drops that let go of root tips, always a few ahead of the lens
        n=len(d.data.points); g=rng(12); per=g.uniform(.9,2.6,n); tt=(g.random(n)*per+t*.6)%per; j=np.array([m['j'] for m in MASS[:6]])[g.integers(0,6,n)]; s_=L.JOINT_CLAY[j]+g.normal(.01,.02,n); x=g.uniform(-.058,.058,n); h0=np.sqrt(np.maximum(.060**2-x**2,0))*g.uniform(.2,1.,n); put(d,to_world(L,np.stack([s_,x,np.maximum(h0-4.9*np.maximum(tt-.35,0)**2,-.055)],1))); d.data.attributes['radius'].data.foreach_set('value',(.0006+.0007*g.random(n)).astype(np.float32))
    for b in _live.get('beams',[]): b.node_tree.nodes['drift'].inputs['Location'].default_value=(t*.20,t*.08,-t*.22)
    for n,k in _live.get('nets',[]): n.nodes['slide'].inputs['Location'].default_value=(t*.35,t*.22,0); [setattr(q.inputs['W'],'default_value',t*1.1*(1+.3*i)) for i,q in enumerate(x for x in n.nodes if x.type=='TEX_VORONOI')]
    if 'mist' in _live: _live['mist'].node_tree.nodes['drift'].inputs['Location'].default_value=(t*.35,.05*t,.12*t)
