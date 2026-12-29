"""Cast-iron stack, its foot, the iron drain and the clay lateral with its roots: s = 8.2 .. L.LEN on layouts/pipes.py.
build(K,L) makes everything once; frame(K,L,f,cam_s) sways the roots, drips, and carries the daylight that follows us down.
Geometry is plain numpy (runs in the venv too); Blender is touched only from 'blender side' on. A pipe wall is a height field
on (s, angle): radius = bore - relief, so nodules stand up through the simulated film of water, which hugs the bore."""
import numpy as np, os, math, hashlib, inspect
RI,RC=.051,.076; TAU=2*np.pi; S0,SFOOT,SIRON,SMOUTH=8.222,14.6,15.815,20.883
SUN=np.array([-np.cos(np.radians(56))*np.cos(np.radians(24)),-np.cos(np.radians(56))*np.sin(np.radians(24)),-np.sin(np.radians(56))])   # travel direction of the afternoon sun: towards us, so roots and drops are backlit
rng=np.random.default_rng
def sm(a,b,x): t=np.clip((np.asarray(x)-a)/(b-a),0,1); return t*t*(3-2*t)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def wrap(a): return (a+np.pi)%TAU-np.pi
def _sp(x): i=np.floor(x).astype(int); t=(x-i).astype(np.float32); return i,((1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6)
class Wall:
    """Grid of rows s (metres, any spacing) by na columns round the pipe, with smooth periodic random fields on it."""
    def __init__(w,s,na,R): w.s=np.asarray(s,float); w.na=na; w.R=R; w.a=np.arange(na)*TAU/na; w.S,w.A=np.meshgrid(w.s,w.a,indexing='ij')
    def n(w,cs,ca,seed): # B-spline noise, unit variance, cells cs along and ca round the pipe
        ma=max(4,int(round(TAU*w.R/ca))); i,U=_sp((w.s-w.s[0])/cs); G=rng(seed).normal(size=(i[-1]+5,ma)).astype(np.float32); H=sum(U[k][:,None]*G[i+k] for k in range(4)); j,V=_sp(w.a/TAU*ma); return sum(H[:,(j+k)%ma]*V[k] for k in range(4))/.479
    def fbm(w,c,seed,oct=4,g=.55,st=1.): return sum(g**o*w.n(c*st/2**o,c/2**o,seed+31*o) for o in range(oct))/np.sqrt(sum(g**(2*o) for o in range(oct)))
    def at(w,F,s,a): # bilinear sample of a field on this grid
        i=np.clip(np.searchsorted(w.s,s)-1,0,len(w.s)-2); u=np.clip((s-w.s[i])/(w.s[i+1]-w.s[i]),0,1); x=(a%TAU)/TAU*w.na; j=np.floor(x).astype(int)%w.na; v=x-np.floor(x); k=(j+1)%w.na; return (F[i,j]*(1-v)+F[i,k]*v)*(1-u)+(F[i+1,j]*(1-v)+F[i+1,k]*v)*u
def box(F,k): # box blur, periodic across, edge-held along
    P=np.pad(F,((k+1,k),(0,0)),'edge').cumsum(0,dtype=np.float64); F=(P[2*k+1:]-P[:-2*k-1])/(2*k+1); P=np.concatenate([F[:,-k-1:],F,F[:,:k]],1).cumsum(1); return ((P[:,2*k+1:]-P[:,:-2*k-1])/(2*k+1)).astype(np.float32)
def rows(s0,s1,ds,fine=(),w=.012,df=.0006):
    s=[np.arange(s0,s1+ds*.5,ds)]+[np.arange(j-w,j+w,df) for j in fine]; s=np.unique(np.concatenate(s)); s=s[(s>=s0)&(s<=s1)]; return s[np.r_[True,np.diff(s)>df*.6]]
def scales(s0,s1,R,p,dens,seed):
    """Raster (pitch p) of overlapping rust tubercles: (radius range mm, count per m2, height/radius). dens(s,a)->0..1 keeps or drops each."""
    na=int(TAU*R/p); H=np.zeros((int((s1-s0)/p)+1,na),np.float32); g=rng(seed)
    for (r0,r1),cnt,hr in dens['classes']:
        m=int(cnt*(s1-s0)*TAU*R); s=g.uniform(s0,s1,m); a=g.uniform(0,TAU,m); keep=g.random(m)<dens['f'](s,a); s,a=s[keep],a[keep]; m=len(s)
        if not m: continue
        r=(r0+(r1-r0)*g.random(m)**1.7)*.001/p; asp=g.uniform(.7,1.6,m); ru,rv=r*np.sqrt(asp),r/np.sqrt(asp); h=r*p*hr*g.uniform(.6,1.3,m); th0=g.uniform(-.9,.9,m); ph=g.uniform(0,TAU,(3,m)); til=g.uniform(0,.8,m); k=int(np.ceil(r1*.001/p*1.75))+1; o=np.arange(-k,k+1); OI,OJ=np.meshgrid(o,o,indexing='ij'); I=(s-s0)/p; J=a/TAU*na
        for c in np.array_split(np.arange(m),max(1,m*len(o)**2//3000000)):
            e=lambda v:v[c][:,None,None]; i0=np.floor(I[c]).astype(int)[:,None,None]+OI; j0=np.floor(J[c]).astype(int)[:,None,None]+OJ; u=i0-e(I); v=j0-e(J); cu=u*np.cos(e(th0))+v*np.sin(e(th0)); cv=v*np.cos(e(th0))-u*np.sin(e(th0)); cu=cu/e(ru); cv=cv/e(rv); t=np.arctan2(cv,cu); d=np.hypot(cu,cv)*(1+.20*np.sin(2*t+e(ph[0]))+.13*np.sin(5*t+e(ph[1]))+.07*np.sin(9*t+e(ph[2])))
            z=e(h)*(.22+.78*np.maximum(1-np.minimum(d,1)**2.4,0)**.7)*(1+.45*e(til)*np.clip(cu,-1,1)); z+=e(h)*.09*np.sin(d*15+e(ph[1]))*(r1>5); z=np.where(d<1,z,0).astype(np.float32); ok=(i0>=0)&(i0<len(H)); np.maximum.at(H,(i0[ok],j0[ok]%na),z[ok])
    return H
def resample(H,s0,p,R,w): # raster -> wall grid
    q=Wall(s0+np.arange(len(H))*p,H.shape[1],R); return q.at(H,w.S.ravel(),w.A.ravel()).reshape(w.S.shape).astype(np.float32)
def quads(n,m,keep=None): # inward-facing faces of an n x m wall, closed round the pipe
    i=np.arange(n-1)[:,None]*m+np.arange(m); j=np.arange(n-1)[:,None]*m+(np.arange(m)+1)%m; f=np.stack([i,i+m,j+m,j],-1); return f[keep] if keep is not None else f.reshape(-1,4)
def fmean(e): r=np.roll(e,-1,1); return (e[:-1]+e[1:]+r[:-1]+r[1:])*.25
def skirt(f,n,m,wall_ends=True): # directed edges that belong to one kept face only, away from the two ends of the pipe
    e=np.concatenate([f[:,[a,(a+1)%4]] for a in range(4)]).astype(np.int64); k=e[:,0]*(n*m)+e[:,1]; o=e[:,1]*(n*m)+e[:,0]; b=e[~np.isin(k,o)]; r=b//m; return b[~(((r[:,0]==0)&(r[:,1]==0))|((r[:,0]==n-1)&(r[:,1]==n-1)))]
def compact(v,f,at): u,i=np.unique(f,return_inverse=True); return v[u],i.reshape(f.shape),{k:a[u] for k,a in at.items()}
def upang(L,s): _,T,N,B=L.path.frame(s); return np.arctan2(B[...,2],N[...,2])   # angle (from N towards B) that points up; meaningless in the stack
# ---------------- where things are ----------------
def places(L):
    J=L.JOINT_IRON; c,T,N,B=L.path.frame(9.); h=np.array([.259,.966,0]); up=np.arctan2(B@h,N@h)   # screen-up while falling: the way the last PVC run was heading
    side=lambda deg: up+np.radians(deg)                                                         # + = to the right on screen
    return dict(up=up,tees=[dict(s=9.36,a=side(78),R=.036,el=.62,F=.011,neck=.17,wet=1),dict(s=10.93,a=side(-104),R=.038,el=.62,F=.012,neck=.17,wet=0)],
        plug=dict(s=12.33,a=side(62),R=.0235,el=0.,F=.004,neck=.034,wet=0),crack=dict(s=J[1],a=side(-38),l=.085),slits=[(J[1],side(-38),.55),(J[2],side(150),.42),(J[3],side(20),.62)])   # slits: open stretches of a hub ring (s, angle, half width in radians)
def tee_e(o,S,Y,Z): # signed distance to the bore of a branch: outside > 0
    ca,sa=np.cos(o['a']),np.sin(o['a']); u=np.array([-np.sin(o['el']),np.cos(o['el'])*ca,np.cos(o['el'])*sa]); x,y,z=S-o['s'],Y-RI*ca,Z-RI*sa; t=x*u[0]+y*u[1]+z*u[2]; e=np.sqrt(np.maximum(x*x+y*y+z*z-t*t,0))-o['R']; return np.where(Y*ca+Z*sa>.2*RI,e,1.),u
# ---------------- iron ----------------
def iron_geo(L):
    J=L.JOINT_IRON; P=places(L); up=P['up']; w=Wall(rows(S0,SIRON,.0016,list(J)+[SIRON-.006],.011,.0007),256,RI); S,A=w.S,w.A; g=rng(4)
    foot=sm(14.35,14.8,S); ua=upang(L,w.s)[:,None]; hv=np.cos(A-ua); ho=sm(14.85,15.0,S)                       # hv: +1 crown, -1 invert (only once the pipe lies down)
    q=Wall(np.arange(S0,SIRON+.1,.02),64,RI); D=q.fbm(.11,11,3)+.5*q.n(.5,.2,12); near=lambda s:np.min(np.abs(np.asarray(s)[...,None]-J),-1)
    def f(s,a):
        d=.50+.30*q.at(D,s,a)+.35*np.exp(-near(s)/.05); d=d+.25*sm(14.3,14.8,s); inv=np.cos(a-np.interp(s,w.s,np.unwrap(ua[:,0]))); d=d*(1-.75*sm(14.8,15.,s)*sm(-.35,-.8,inv)*1.)
        for o in P['tees']+[P['plug']]: d=d*(1-.8*np.exp(-((s-o['s'])/.06)**4)*(np.cos(a-o['a'])>-.2))
        return np.clip(d,0,1)
    H=scales(S0-.01,SIRON+.01,RI,.001,dict(f=f,classes=[((1.6,3.2),16000,.60),((3,6.5),7000,.56),((6,12),900,.44)]),5); H=resample(H,S0-.01,.001,RI,w)
    lump=np.maximum(0,.0009+.0010*w.fbm(.06,21,3,.5,1.4)); H=H*np.clip(.8+.35*w.fbm(.13,23,2),.25,1.5)+lump+.00022*w.fbm(.009,22,3,.6)
    d2=w.S*0
    for k,j in enumerate(J): # hub joints: rust collar, open ring, and the next length sitting 1-3 mm off centre
        x=S-j+.0012*w.n(.05,.012,40+k); H+=.0030*np.exp(-((x+.010)/.008)**2)*np.clip(.6+.8*w.n(.02,.014,50+k),0,2); gap=sm(-.0006,.0004,x)*sm(.0066,.0054,x)*(1-.75*sm(.5,1.3,w.n(.05,.03,60+k))); H=H*(1-gap)-.010*gap; b=g.uniform(0,TAU); off=(.0012+.0016*g.random())*np.cos(A-b)*sm(.005,.007,x)*np.clip(1-(S-j)/1.3,0,1); H=H+np.maximum(off,-.0010); d2+=np.exp(-np.abs(x-.003)/.05)
    r=RI+.0008-H; Y,Z=r*np.cos(A),r*np.sin(A); E=np.ones_like(S)
    for o in P['tees']+[P['plug']]: # mouths of branches: the wall rolls outwards into them over a cast radius F
        e,_=tee_e(o,S,Y,Z); F=o['F']; k=np.clip(1-e/F,0,1); r=r+F*(1-np.sqrt(np.maximum(1-k*k,0))); r=r-(.0016*np.exp(-((e-F*1.25)/.003)**2)); E=np.minimum(E,e-.0002)
    o=P['crack']; x=S-o['s']; c0=wrap(A-o['a'])*RI+.004*w.n(.02,9,71)*sm(0,.02,x)+.0015*w.n(.006,9,72); hw=np.where((x>-.001)&(x<o['l']),.0030*np.clip(1-x/o['l'],0,1)**.6+.0007*w.n(.005,9,73),-.01); c1=wrap(A-o['a']+.55)*RI-.35*(x-.02); hw1=np.where((x>.018)&(x<.055),.0014*np.clip(1-(x-.018)/.037,0,1),-.01); E=np.minimum(E,np.minimum(np.abs(c0)-hw,np.abs(c1)-hw1)); 
    for js,ja,jw in P['slits']: E=np.where((np.abs(wrap(A-ja)+.1*w.n(.05,.01,74))<jw)&(S-js>.0004)&(S-js<.0052),-1.,E)
    Y,Z=r*np.cos(A),r*np.sin(A); W=L.path.world(np.stack([S+(S-SIRON+.05).clip(0)/.05*.004*w.n(.5,.011,77),Y,Z],-1).reshape(-1,3)); keep=fmean(E)>0
    cv,Tv,_,_=L.path.frame(J[0]+.01); Wn=L.path.world(np.stack([S,RI*np.cos(A),RI*np.sin(A)],-1).reshape(-1,3)); rho=np.hypot(Wn[:,0]-cv[0],Wn[:,1]-cv[1]).reshape(S.shape); keep&=~((fmean(rho)<RI-.0012)&(S[:-1]<J[0]-.02))                       # the old vent goes straight up from the tee
    cav=np.clip((H-box(H,5))/.0016,-1,1)*.5+.5; big=np.clip(H/.006,0,1)
    rust=sm(.62,1.25,w.fbm(.085,31,3)+.75*d2+.25*w.n(.4,.02,32)+foot*(.72+.4*w.n(.25,.03,33)))*(.55+.45*sm(-.8,.6,w.fbm(.012,34,3)))
    run=sum(np.where(S>j,np.exp(-(S-j)/(.22+.2*(k%2))),0) for k,j in enumerate(J)); streak=.5*w.n(.22,.007,35)+.6*w.n(.35,.018,36); lime=np.clip(run*sm(.35,1.1,streak)+.8*np.exp(-np.abs(S-15.02)/.2)*sm(.6,1.3,w.fbm(.03,37)),0,1)
    slime=sm(.1,1.2,w.n(.30,.012,38)+.5*w.n(.08,.03,39)); at=dict(A=np.stack([cav,rust,lime,big],-1).reshape(-1,4),B=np.stack([slime,sm(-1.2,1.2,streak),foot,np.clip(d2,0,1)],-1).reshape(-1,4)); n=len(w.s); fc=quads(n,256,keep); out=[(W,fc,at)]
    b=skirt(fc,n,256); rad=nrm(np.stack([0*Y,Y,Z],-1).reshape(-1,3)); c,T,N,B=L.path.frame(S.ravel()); R3=N*rad[:,1:2]+B*rad[:,2:3]; m=len(b); sk=np.concatenate([W[b[:,0]],W[b[:,1]],W[b[:,1]]+R3[b[:,1]]*.006,W[b[:,0]]+R3[b[:,0]]*.006]); fs=np.arange(m)[:,None]+np.array([3,2,1,0])*m; sel=(b[:,0]//256>np.searchsorted(w.s,J[0])); out.append((sk,fs[sel],{k:np.concatenate([v[b[:,0]],v[b[:,1]],v[b[:,1]],v[b[:,0]]]) for k,v in at.items()}))
    # the vent: same bore, straight up from the tee
    v=Wall(np.arange(J[0]-.85,J[0]-.004,.002),200,RI); Hv=np.maximum(0,.0012+.0011*v.fbm(.03,81,4))+.0012*np.maximum(0,v.fbm(.009,82,2)); rv=RI+.0006-Hv; cc,TT,NN,BB=L.path.frame(J[0]); Pv=(cc+TT*(v.S.ravel()-J[0])[:,None]+NN*(rv*np.cos(v.A)).ravel()[:,None]+BB*(rv*np.sin(v.A)).ravel()[:,None]); Pn=cc+TT*(v.S.ravel()-J[0])[:,None]+NN*(RI*np.cos(v.A)).ravel()[:,None]+BB*(RI*np.sin(v.A)).ravel()[:,None]; C=L.path.frame(np.arange(8.05,J[0]-.03,.003))[0]; lo=Pn[:,2]<C[0,2]+.09; di=np.full(len(Pv),9.); di[lo]=np.sqrt(((Pn[lo][:,None]-C[None])**2).sum(-1)).min(1); kv=fmean(di.reshape(v.S.shape))>RI-.0012
    out.append((Pv,quads(len(v.s),200,kv),dict(A=np.stack([np.clip(.5+v.fbm(.01,83)*.2,0,1),sm(.7,1.5,v.fbm(.08,84)),sm(.9,1.6,v.n(.3,.01,85))*.7,0*v.S],-1).reshape(-1,4),B=np.stack([sm(.1,1.2,v.n(.3,.012,86)),sm(-1,1,v.n(.3,.01,87)),0*v.S,0*v.S],-1).reshape(-1,4))))
    # branch necks
    for i,o in enumerate(P['tees']+[P['plug']]):
        nb=112; ph=np.arange(nb)*TAU/nb; ca,sa=np.cos(o['a']),np.sin(o['a']); el=o['el']; e2=np.array([0,-sa,ca]); u0=np.array([-np.sin(el),np.cos(el)*ca,np.cos(el)*sa]); t=np.linspace(-.05,.06,441); e1=np.cross(e2,u0); p0=np.array([0,RI*ca,RI*sa]); X=p0+u0*t[:,None,None]+(np.cos(ph)[:,None]*e1+np.sin(ph)[:,None]*e2)*o['R']; rr=np.hypot(X[...,1],X[...,2])-100*(X[...,1]*ca+X[...,2]*sa<0); t0=t[np.argmax(rr>RI+o['F']-.0016,0)]
        nt=int(o['neck']/.0018); z=np.linspace(0,1,nt)[:,None]*(o['neck']-t0)+t0; wb=Wall(np.linspace(0,o['neck'],nt),nb,o['R']); th=(.0011*np.abs(((z/.0023+ph/TAU)%1)*2-1) if o is P['plug'] else np.maximum(0,.0012+.0011*wb.fbm(.016,90+i,4))); rb=o['R']-th; bend=0 if o is P['plug'] else 1.6; zz=np.maximum(z,0); X=p0+np.stack([-(np.sin(el)*z+bend*zz*zz),z*np.cos(el)*ca,z*np.cos(el)*sa],-1)+(np.cos(ph)*rb)[...,None]*e1+(np.sin(ph)*rb)[...,None]*e2; X[...,0]+=o['s']
        F=quads(nt,nb); low=sm(.2,1.,np.cos(ph)*np.sign(e1[0] or 1))*np.ones((nt,1)); out.append((L.path.world(X.reshape(-1,3)),F,dict(A=np.stack([.5+.2*wb.fbm(.01,95+i),sm(.3,1.,wb.fbm(.03,97+i))*(.4 if o is P['plug'] else 1),low*o['wet']*.8,0*rb],-1).reshape(-1,4),B=np.stack([low,.5+0*rb,0*rb,0*rb],-1).reshape(-1,4))))
    return dict(parts=out,wall=dict(s=w.s,r=r,cav=cav))
# ---------------- clay ----------------
def gaps(L): # where daylight gets into the clay, all at the crown side facing the sun: (centre s, half length along s, half width round the pipe, angle from the crown)
    J=L.JOINT_CLAY; return [dict(s=J[0]+.001,ls=.0042,la=.062,da=-.15,kind='ring',p=1.,seed=1),dict(s=17.005,ls=.030,la=.016,da=.20,kind='shard',p=1.,seed=2),dict(s=18.17,ls=.052,la=.0052,da=-.28,kind='slit',p=.9,seed=3),dict(s=18.235,ls=.013,la=.010,da=-.05,kind='shard',p=.9,seed=5),dict(s=19.36,ls=.036,la=.0045,da=.24,kind='slit',p=.55,seed=4)]
def gap_e(o,x,y,n1): # signed distance-ish in the unrolled wall
    t=np.arctan2(y/o['la'],x/o['ls']); d=np.hypot(x/o['ls'],y/o['la']); k=o['seed']
    if o['kind']=='shard': q=1+.24*np.sin(2*t+k)+.17*np.sin(3*t+2.1*k)+.08*np.sin(7*t+k)
    elif o['kind']=='slit': y=y+.003*np.sin(x*70+k)+.0016*np.sin(x*210+2*k); d=np.hypot(x/o['ls'],y/o['la']); q=1+.35*n1
    else: q=1+.28*n1
    return (d-q)*min(o['ls'],o['la'])
def clay_geo(L):
    J=L.JOINT_CLAY; w=Wall(rows(SIRON-.02,SMOUTH,.0021,list(J),.013,.0008),288,RC); S,A=w.S,w.A; ua=upang(L,w.s)[:,None]; U=wrap(A-ua); hv=np.cos(U); k=np.searchsorted(J,w.s); g=rng(9); nl=len(J)+1; Hh=hv*RC   # U: angle from the crown, Hh: height above the pipe axis
    off=g.normal(size=(nl,2))*.0016; off[[2,4,7]]*=1.7; tone=g.uniform(0,1,nl); tone[[1,4]]=.15,.95; ov=g.uniform(.0004,.0014,nl); ts=np.r_[SIRON,J,SMOUTH]; x0=(w.s-ts[k])/.61; tilt=g.normal(size=(nl,2))*.0014
    ox=(off[k,0]+tilt[k,0]*(x0-.5)*2)[:,None]; oy=(off[k,1]+tilt[k,1]*(x0-.5)*2)[:,None]; inw=ox*np.sin(U)+oy*np.cos(U)-ov[k][:,None]*np.cos(2*U)+.0007*w.fbm(.07,101,3); wetzone=sm(-.005,-.02,Hh); H=np.where(inw<0,inw*(1-wetzone*.8),inw); H=H+.00016*w.fbm(.012,102,2)
    lip=np.zeros_like(S); crust=np.zeros_like(S)
    for i,j in enumerate(J): # joints: worn lip, open or mortar-filled ring, crust of lime below
        x=S-j+.0016*w.n(.05,.018,110+i)+.0010*w.n(.05,.005,120+i); m=sm(-.5,.7,w.n(.06,.03,130+i)+[.2,-.3,.3,-.5,-.7,-.2,.5,.0][i%8]); gp=sm(-.0036,-.0022,x)*sm(.0042,.0026,x); mort=gp*m; H=H*(1-gp)-gp*(1-m)*.013+mort*(.0016+.0016*w.fbm(.006,140+i,3)); low=.35+.65*sm(.5,-.6,hv); c=np.exp(-(x/.011)**2)*np.clip(low*1.1+.55*w.fbm(.012,150+i,3),0,2); H+=.0030*c*c*(1-gp*(1-m)); ch=sm(.55,1.2,w.n(.03,.012,160+i))*np.exp(-((x+.004)/.005)**2); H-=.004*ch; crust=np.maximum(crust,np.clip(c*1.1+mort*.6,0,1)); lip=np.maximum(lip,np.exp(-np.abs(x)/.004))
    sag=np.exp(-((S-18.95)/.42)**2); bed=sm(-.62,-.9,hv); silt=bed*(sag*(.8+.2*w.n(.05,.04,171))+.30*sm(.2,1.2,w.fbm(.12,172,2))); H+=.0062*np.clip(silt,0,1.2)*(1+.35*np.sin(S*TAU/.031+1.6*w.n(.05,.05,173)))*sm(-.6,-.86,hv)          # silt with current ripples
    r=RC-H; E=np.ones_like(S); n1=w.n(.012,.012,181); GP=gaps(L)
    for o in GP: E=np.minimum(E,gap_e(o,S-o['s'],wrap(U-o['da'])*RC,n1))
    q=np.stack([S,r*np.cos(A),r*np.sin(A)],-1); tail=sm(SMOUTH-.09,SMOUTH,S); brk=.020*w.n(.6,.03,190)[-1]+.007*w.n(.5,.009,191)[-1]+.022*np.exp(-(wrap(U[-1]-.75)/.4)**2)*-1.6; q[...,0]+=tail*(brk-.012)
    W=L.path.world(q.reshape(-1,3)); keep=fmean(E)>0; n=len(w.s); fc=quads(n,288,keep); drip=sm(.45,1.3,w.n(.007,.09,201)+.35*w.n(.02,.05,202)); under=sm(.2,.9,hv); tide=np.exp(-((Hh+.020+.003*w.n(.09,.05,203))/.006)**2); below=sm(-.018,-.030,Hh); near=np.min(np.abs(w.s[:,None]-J),1)[:,None]
    stain=np.clip(drip*np.exp(-near/.05)*1.2+.8*sm(.7,1.5,w.fbm(.05,204,3)),0,1); t=np.clip(tone[k][:,None]+.22*w.fbm(.09,205,3),0,1); at=dict(A=np.stack([t,crust,np.clip(silt*1.3,0,1),np.clip(tide,0,1)],-1).reshape(-1,4),B=np.stack([stain,below,np.clip(E/.02,0,1),drip],-1).reshape(-1,4)); out=[(W,fc,at)]
    b=skirt(fc,n,288); m=len(b); T1=-SUN*.019; sk=np.concatenate([W[b[:,0]],W[b[:,1]],W[b[:,1]]+T1,W[b[:,0]]+T1]); out.append((sk,np.arange(m)[:,None]+np.array([3,2,1,0])*m,{})) # broken edges, cut along the sun
    # mouth: fracture face, then the outside of the pipe running back, for the next take to meet
    last=q[-1]; ang=np.arctan2(last[:,2],last[:,1]); T=np.linspace(0,1,9)[:,None]; r0=np.hypot(last[:,1],last[:,2]); wm=Wall(np.linspace(0,.02,9),288,RC); s_=last[:,0]+.0035*wm.n(.006,.007,195)*np.sin(np.pi*T)-.004*T; rr=r0+T*(.093-r0); ro=np.linspace(0,1,70)[1:,None]; s2=s_[-1]-ro*.16; r2=np.full_like(s2,.093)+.0006*Wall(np.linspace(0,.16,69),288,RC).fbm(.02,196,3); SS=np.concatenate([s_,s2]); RR=np.concatenate([rr,r2]); Q=np.stack([SS,RR*np.cos(ang),RR*np.sin(ang)],-1); o1=np.zeros(SS.shape); o1[:9]=1; out.append((L.path.world(Q.reshape(-1,3)),quads(len(SS),288),dict(A=np.stack([.5+0*SS,.25*(1-o1),0*SS,0*SS],-1).reshape(-1,4),B=np.stack([.4+0*SS,0*SS,1-o1,0*SS],-1).reshape(-1,4))))
    # collar of old mortar that closes the ring between the iron spigot and the clay hub
    wc=Wall(np.linspace(0,.03,12),160,RC); T=np.linspace(0,1,12)[:,None]; rr=RI-.0005+T*(RC+.012-RI); ss=SIRON-.004-.010*np.sin(np.pi*T*.5)-.0035*np.abs(wc.fbm(.012,197,3))*(T>.05); out.append((L.path.world(np.stack([ss*np.ones(160),rr*np.cos(wc.a),rr*np.sin(wc.a)],-1).reshape(-1,3)),quads(12,160),dict(A=np.stack([0*ss+0*rr*wc.a+.3,.9+0*rr*wc.a,0*rr*wc.a,0*rr*wc.a],-1).reshape(-1,4),B=np.zeros((12*160,4)))))
    return dict(parts=out,wall=dict(s=w.s,r=r,U=U),fine=cracks(L,w,r))
def cracks(L,w,r): # hairline fractures as thin dark ribbons lying on the glaze: long ones at crown and springline, short ones from joints and holes
    g=rng(77); J=L.JOINT_CLAY; ua=lambda s: np.interp(s,w.s,np.unwrap(upang(L,w.s))); lines=[]
    def walk(s,u,ds,du,n,wd,st=.0035,jit=.5,br=.05):
        p=[]; h=np.arctan2(du,ds)
        h0=h
        for i in range(n): p.append((s,u)); h+=g.normal()*jit*.35+(h0-h)*.12; s+=st*np.cos(h); u+=st*np.sin(h)/RC; (walk(s,u,np.cos(h+g.choice([-1,1])*.7),np.sin(h+g.choice([-1,1])*.7),int(n*.3*g.random())+4,wd*.6,st,jit,0) if g.random()<br else None)
        lines.append((np.array(p),wd))
    for s0,s1,u,wd in ((J[1]+.004,J[2]-.004,.20,.0011),(J[1]+.004,J[2]-.004,1.62,.0007),(J[1]+.03,J[2]-.004,-1.5,.0006),(J[3]+.01,J[4]-.01,-.28,.0009),(J[5]+.01,J[5]+.45,.24,.0008),(J[2]+.1,J[3]-.004,.9,.0005)): walk(s0,u,1,0,int((s1-s0)/.0036),wd,jit=.45,br=.035)
    for o in gaps(L)[1:]:
        for a in g.uniform(0,TAU,6): walk(o['s']+o['ls']*np.cos(a),o['da']+o['la']*np.sin(a)/RC,np.cos(a),np.sin(a),int(g.integers(8,26)),.0005)
    for j in J:
        for _ in range(7): walk(j+g.choice([-1,1])*.004,g.uniform(-2.2,2.2),g.choice([-1,1]),g.normal()*.8,int(g.integers(6,34)),g.uniform(.00025,.0006))
    for s,u0 in ((17.62,-1.9),(20.12,-2.3),(18.80,-1.2)): walk(s,u0,.05,1,int(g.integers(60,95)),.0005,br=.05)
    V=[];F=[];n=0
    for p,wd in lines:
        if len(p)<4: continue
        s,u=p.T; ok=(s>SIRON+.02)&(s<SMOUTH-.05)&(np.min(np.abs(s[:,None]-J),1)>.003); s,u=s[ok],u[ok]
        if len(s)<4: continue
        a=u+ua(s); rr=w.at(r,s,a)-.00022; ds,da=np.gradient(s),np.gradient(u)*RC; l=np.hypot(ds,da)+1e-9; tp=wd*.5*np.minimum(1,np.minimum(np.arange(len(s))+2,len(s)-np.arange(len(s)))/6)*(1+.4*np.sin(np.arange(len(s))*1.7+wd*9e4)); q=[np.stack([s-sg*da/l*tp,rr*np.cos(a+sg*ds/l*tp/RC),rr*np.sin(a+sg*ds/l*tp/RC)],1) for sg in (-1,1)]; V.append(np.stack(q,1).reshape(-1,3)); i=np.arange(len(s)-1)*2+n; F.append(np.stack([i,i+1,i+3,i+2],1)); n+=2*len(s)
    return L.path.world(np.concatenate(V)),np.concatenate(F)
# ---------------- roots ----------------
MASS=[(1,1.0,620,.17),(3,1.35,900,.20),(5,.9,520,.16)]   # (joint, density, guide strands, longest strand m)
STRAY=[0,2,4,6]                                          # joints with only a few hairs
def to_world(L,p): # (s, lateral, up) -> world
    c,T,N,B=L.path.frame(p[...,0].ravel()); u=nrm(np.stack([N[:,2],B[:,2]],1)); U=N*u[:,:1]+B*u[:,1:]; X=np.cross(T,U); q=p.reshape(-1,3); return (c+X*q[:,1:2]+U*q[:,2:3]).reshape(p.shape)
def grow(p0,d0,ln,n,seed,rc,grav,flow,curl,lift=.015): # integrate strands (vectorised): they hang, lean downstream, wander, and part round the corridor
    g=rng(seed); m=len(p0); st=(ln/(n-1))[:,None]; P=np.zeros((m,n,3)); P[:,0]=p=p0.copy(); d=nrm(d0); w1=g.normal(size=(m,3)); w2=g.uniform(0,TAU,(m,3)); fr=g.uniform(20,60,(m,3)); c=np.array([0,0,lift])
    for i in range(1,n):
        wet=sm(-.018,-.026,p[:,2:3]); a=np.array([0,0,-1.])*grav[:,None]*(1-.9*wet)+np.array([1.,0,0])*(flow[:,None]+.8*wet)+curl[:,None]*np.sin(w2+fr*i*st+w1); v=p-c; v[:,0]=0; q=np.linalg.norm(v,axis=1,keepdims=True); v=v/(q+1e-9); a+=v*np.clip((rc[:,None]+.010-q)/.010,0,1.6)*1.3; v=p.copy(); v[:,0]=0; q=np.linalg.norm(v,axis=1,keepdims=True); a-=v/(q+1e-9)*np.clip((q-RC+.007)/.006,0,1.5)*1.2*(i>2); d=nrm(d+a*np.minimum(.5,st/.006*.42)); p=p+d*st; v=p-c; v[:,0]=0; q=np.linalg.norm(v,axis=1,keepdims=True); p=np.where((q<rc[:,None])&(i>1),p+v/(q+1e-9)*(rc[:,None]-q),p); P[:,i]=p
    return P
def roots_geo(L):
    J=L.JOINT_CLAY; cur=[]; tubes=[]; tips=[]
    for mi,(ji,dn,ng,lmax) in enumerate(MASS+[(j,.2,70,.09) for j in STRAY]):
        g=rng(300+mi); sj=J[ji]; big=mi<len(MASS); nc=16; cc=np.r_[g.normal(0,.8,nc//2),g.uniform(-2.2,2.2,nc//2)]; wc=g.random(nc)+.3; wc/=wc.sum()
        wood=[]
        if big: # woody roots: in at the joint, along the wall downstream, forking
            m=9; th=np.r_[-.25,.5,-1.0,1.25,.1,-1.7,1.8,-.6,.85]+g.normal(0,.12,m); p0=np.stack([sj+g.normal(0,.002,m),np.sin(th)*.080,np.cos(th)*.080],1); d0=np.stack([g.uniform(-.1,.5,m),-np.sin(th),-np.cos(th)],1); ln=g.uniform(.16,.44,m); n=60; P=grow(p0,d0,ln,n,310+mi,np.full(m,.0545),np.full(m,.10),np.full(m,.30),np.full(m,.42)); rad=np.r_[.0034,.0028,.0024,.0021,.0017,.0016,.0014,.0012,.0011]*g.uniform(.85,1.2,m); wood=[(P[i],rad[i]*(1-.75*np.linspace(0,1,n)**1.3)) for i in range(m)]
            for i in range(m): # side branches
                for k in g.integers(8,50,4): t=P[i][k]; dd=nrm((P[i][k+1]-P[i][k])[None]+g.normal(size=(1,3))*.004)[0]; Q=grow(t[None],dd[None],np.array([g.uniform(.05,.16)]),36,int(g.integers(1e6)),np.array([.050]),np.array([.35]),np.array([.35]),np.array([.7]))[0]; wood.append((Q,rad[i]*.42*(1-.8*np.linspace(0,1,36))))
            tubes+=wood
        # guide strands: from the ring of the joint, and from the woody roots
        a=cc[g.choice(nc,ng,p=wc)]+g.normal(0,.17,ng); a=np.where(np.abs(a)>2.35,g.uniform(-1.6,1.6,ng),a); p0=np.stack([sj+g.normal(0,.0022,ng),np.sin(a)*.079,np.cos(a)*.079],1); d0=np.stack([g.normal(.25,.35,ng),-np.sin(a)+g.normal(0,.35,ng),-np.cos(a)+g.normal(0,.35,ng)],1)
        if wood:
            k=g.random(ng)<.42; W=np.concatenate([w[0][3:-2] for w in wood]); pick=W[g.integers(0,len(W),ng)]; p0=np.where(k[:,None],pick,p0); d0=np.where(k[:,None],g.normal(size=(ng,3))*.7+[.4,0,-.7],d0)
        th=np.arctan2(p0[:,1],p0[:,2]); side=sm(.35,1.2,np.abs(th)); ln=np.exp(g.normal(np.log(.055),.55,ng))*(.75+1.0*side); ln=np.clip(ln,.012,lmax*(1.25 if big else 1)); rc=.047+.010*g.random(ng)**1.5; stray=g.random(ng)<.05; rc=np.where(stray,.034,rc); n=26; P=grow(p0,d0,ln,n,330+mi,rc,g.uniform(.35,.9,ng),g.uniform(.05,.45,ng),g.uniform(.15,.55,ng))
        kid=np.clip((g.gamma(2.2,8.,ng)*dn).astype(int),3,60) if big else np.clip(g.gamma(2.,3.,ng).astype(int),2,14); idx=np.repeat(np.arange(ng),kid); m=len(idx); u=np.linspace(0,1,n)[None,:,None]; o=g.normal(size=(m,1,3))*np.array([.0022,.0028,.0028]); sh=g.uniform(.55,1.12,m)[:,None]   # children gather into wet points towards the tip
        x=np.clip(np.linspace(0,1,n)[None]*sh,0,1)*(n-1); i=np.minimum(x.astype(int),n-2); fq=(x-i)[...,None]; G=P[idx]; Q=np.take_along_axis(G,i[...,None],1)*(1-fq)+np.take_along_axis(G,i[...,None]+1,1)*fq; fz=g.uniform(0,TAU,(m,1,3)); fw=g.uniform(1.,4.5,(m,1,3)); Q=Q+o*(1-.72*u**.7)+np.sin(fz+fw*TAU*u)*u*(1-.45*u)*ln[idx][:,None,None]*.030; rr=np.hypot(Q[...,1],Q[...,2]); k=np.minimum(1,.0755/np.maximum(rr,1e-6)); Q[:,3:,1:]*=k[:,3:,None]
        R=np.exp(g.normal(np.log(.000105),.38,m)); R=np.where(g.random(m)<.035,R*3.2,R); R=np.clip(R,.00006,.0006)[:,None]*(1-.6*np.linspace(0,1,n)[None]**2); cur.append((Q.astype(np.float32),R.astype(np.float32),idx+1000*mi,sj)); tp=P[:,-1]; k=(tp[:,2]>-.016)&(g.random(ng)<(.42 if big else .3)); tips.append((tp[k]-[0,0,.0004],g.uniform(.0006,.0016,k.sum()),sj))
    return cur,tubes,tips
def tubes_mesh(L,T,na=10): # merge tapered tubes with bark-like wrinkles
    V=[];F=[];n=0; g=rng(5)
    for P,R in T:
        W=to_world(L,P); t=nrm(np.gradient(W,axis=0)); e=nrm(np.cross(t,[.31,.2,.93])); b=np.cross(t,e); a=np.arange(na)*TAU/na; k=g.uniform(0,9,3); i=np.arange(len(P))[:,None]; rr=R[:,None]*(1+.16*np.sin(3*a+k[0]+i*.35)+.12*np.sin(i*1.9+k[1])+.10*g.normal(size=(len(P),na))); V.append((W[:,None]+(np.cos(a)*rr)[...,None]*e[:,None]+(np.sin(a)*rr)[...,None]*b[:,None]).reshape(-1,3)); F.append(quads(len(P),na)[:,::-1]+n); n+=len(P)*na
    return np.concatenate(V),np.concatenate(F)
# ================ blender side ================
_live={}
def cached(name,fn,L):
    src=''.join(inspect.getsource(x) for x in (Wall,box,rows,scales,resample,quads,fmean,skirt,places,tee_e,gaps,gap_e,cracks,grow,fn))+str((MASS,STRAY,SUN.tolist())); h=hashlib.md5(src.encode()).hexdigest()[:10]; d=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/cache/sets'; p=f'{d}/{name}_{h}.pkl'; import pickle
    if os.path.exists(p): return pickle.load(open(p,'rb'))
    o=fn(L); os.makedirs(d,exist_ok=True); [os.remove(f'{d}/{q}') for q in os.listdir(d) if q.startswith(name+'_')]; q=p+f'.{os.getpid()}'; pickle.dump(o,open(q,'wb'),4); os.replace(q,p); return o
def iron_mat(K):
    c=K.srgb; m=K.Mat('iron'); A=m.attr('A'); B=m.attr('B'); a=m.n('SeparateColor',Color=(A,'Color')); b=m.n('SeparateColor',Color=(B,'Color')); X=m.n('TexCoord'); P=(X,'Object'); n1=m.noise(P,60,6,.62); n2=m.noise(P,420,4,.6); vo=m.n('TexVoronoi',dict(feature='SMOOTH_F1'),Vector=P,Scale=300,Smoothness=.35,Randomness=1.)
    v=m.math('ADD',m.math('MULTIPLY',(n1,0),.75),m.math('MULTIPLY',(a,'Red'),.45)); v=m.math('ADD',v,m.math('MULTIPLY',(n2,0),.25)); base=m.ramp(v,[(.38,c('#090a0a')),(.58,c('#1b1e1f')),(.76,c('#343937')),(.94,c('#5d635c'))])
    base=m.mix(m.math('MULTIPLY',(b,'Red'),.65),(base,0),c('#23231b'))                                                       # olive-brown slime where water always runs
    rc=m.ramp(m.math('ADD',m.math('MULTIPLY',(n2,0),.7),m.math('MULTIPLY',(n1,0),.45)),[(.36,c('#160c08')),(.52,c('#40251a')),(.66,c('#724628')),(.8,c('#9c7448'))]); rf=m.math('MULTIPLY',(a,'Green'),m.math('ADD',.35,m.math('MULTIPLY',(n1,0),1.1)),clamp=True); base=m.mix(rf,base,(rc,0))
    lf=m.math('MULTIPLY',(a,'Blue'),m.ramp((n2,0),[(.36,0.),(.6,1.)]),clamp=True); base=m.mix(m.math('MULTIPLY',lf,.8),base,c('#a9aa9b')); h=m.math('ADD',m.math('MULTIPLY',(vo,'Distance'),-.8),m.math('MULTIPLY',(m.noise(P,1500,3,.6),0),.35)); h=m.math('ADD',h,m.math('MULTIPLY',(n2,0),.7)); bp=m.bump(h,.0011,.9)
    w=m.noise(P,260,2,.5); w2=m.noise(P,900,1,.5); ch=m.math('ADD',(w,0),m.math('MULTIPLY',(w2,0),.25)); cb=m.bump(ch,.0030,.85); cr=m.ramp(m.math('ADD',m.math('MULTIPLY',(n1,0),.8),m.math('MULTIPLY',(b,'Green'),.3)),[(.40,.03),(.60,.07),(.78,.26)])   # the film: its own smoother skin, mirror to matt within millimetres
    s=m.n('BsdfPrincipled',Base_Color=base,Roughness=.62,Specular_IOR_Level=.35,Normal=bp,Coat_Weight=1.,Coat_IOR=1.36,Coat_Roughness=(cr,0),Coat_Normal=cb); return m.out(s)
def clay_mat(K):
    c=K.srgb; m=K.Mat('clay'); A=m.attr('A'); B=m.attr('B'); a=m.n('SeparateColor',Color=(A,'Color')); b=m.n('SeparateColor',Color=(B,'Color')); P=(m.n('TexCoord'),'Object'); n1=m.noise(P,26,6,.6); n2=m.noise(P,330,4,.62); n3=m.noise(P,110,4,.6); sp=m.n('TexVoronoi',Vector=P,Scale=210.,Randomness=1.)
    v=m.math('ADD',m.math('MULTIPLY',(a,'Red'),.45),m.math('MULTIPLY',(n1,0),.75)); v=m.math('ADD',v,m.math('MULTIPLY',(n2,0),.14)); base=m.ramp(v,[(.34,c('#4a3a32')),(.50,c('#7d5f4e')),(.66,c('#a68068')),(.84,c('#c69f82'))]); sf=m.ramp((sp,'Distance'),[(.07,1.),(.17,0.)]); base=m.mix(m.math('MULTIPLY',(sf,0),m.ramp((n3,0),[(.45,0.),(.62,.75)])),(base,0),c('#2a1510'))   # iron specks of the salt glaze
    base=m.mix(m.math('MULTIPLY',(b,'Red'),.62),base,c('#33211b')); td=m.math('MULTIPLY',(a,'Alpha') if False else (A,'Alpha'),m.ramp((n3,0),[(.35,.3),(.6,1.)]),clamp=True); base=m.mix(m.math('MULTIPLY',td,.8),base,c('#5c5a4b')); base=m.mix(m.math('MULTIPLY',(b,'Green'),.55),base,c('#3d3326'))
    cc=m.ramp((n2,0),[(.36,c('#55666f')),(.55,c('#8e9494')),(.7,c('#d2cdbf'))]); cf=m.math('MULTIPLY',(a,'Green'),m.ramp(m.math('ADD',(n3,0),m.math('MULTIPLY',(a,'Green'),.35)),[(.50,0.),(.72,1.)]),clamp=True); base=m.mix(cf,base,(cc,0)); si=m.mix((n2,0),c('#8a7355'),c('#c4a67e')); base=m.mix((a,'Blue'),base,si)
    h=m.math('ADD',m.math('MULTIPLY',(m.noise(P,430,2,.5),0),.5),m.math('MULTIPLY',(n3,0),.5)); rough=m.math('ADD',cf,(a,'Blue'),clamp=True); h=m.math('ADD',h,m.math('MULTIPLY',m.math('MULTIPLY',(m.noise(P,900,4,.7),0),rough),1.6)); bp=m.bump(h,.0011,.55); r=m.math('ADD',m.math('MULTIPLY',rough,.5),(m.ramp((n3,0),[(.35,.09),(.65,.30)]),0),clamp=True); cb=m.bump(m.math('ADD',(m.noise(P,190,2,.5),0),m.math('MULTIPLY',(b,'Alpha') if False else (B,'Alpha'),.6)),.0010,.5)
    s=m.n('BsdfPrincipled',Base_Color=base,Roughness=r,Normal=bp,Coat_Weight=m.ramp((n1,0),[(.36,.15),(.52,1.)]),Coat_IOR=1.36,Coat_Roughness=m.ramp((n3,0),[(.38,.025),(.62,.14)]),Coat_Normal=cb); return m.out(s)
def edge_mat(K): # raw fracture of the clay, damp
    c=K.srgb; m=K.Mat('fracture'); P=(m.n('TexCoord'),'Object'); n=m.noise(P,260,6,.7); r=m.ramp((n,0),[(.3,c('#4a2517')),(.55,c('#8d4d30')),(.75,c('#b87a54'))]); return m.out(m.n('BsdfPrincipled',Base_Color=(r,0),Roughness=.7,Normal=m.bump((n,0),.002,.9)))
def soil_mat(K):
    c=K.srgb; m=K.Mat('soil'); P=(m.n('TexCoord'),'Object'); n=m.noise(P,150,8,.72); r=m.ramp((n,0),[(.32,c('#1a100a')),(.55,c('#43301f')),(.75,c('#75583a'))]); return m.out(m.n('BsdfPrincipled',Base_Color=(r,0),Roughness=.95,Specular_IOR_Level=.2,Normal=m.bump((n,0),.006,1.)))
def dark_mat(K): m=K.Mat('crackline'); return m.out(m.n('BsdfPrincipled',Base_Color=K.srgb('#120a07'),Roughness=.9,Specular_IOR_Level=.1))
def hair_mat(K): # straw threads: part scatter, part light straight through, thin wet gloss
    c=K.srgb; m=K.Mat('rootlet'); t=m.attr('tint'); r=m.ramp((t,'Fac'),[(0.,c('#6e5d49')),(.35,c('#ab9a80')),(.7,c('#dacdb0')),(1.,c('#f6eedb'))]); d=m.n('BsdfDiffuse',Color=(r,0)); tl=m.n('BsdfTranslucent',Color=m.mix(.45,(r,0),c('#f4dcae'))); g=m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=.18); x=m.n('MixShader'); m.set(x.inputs[0],.52); m.set(x.inputs[1],d); m.set(x.inputs[2],tl); f=m.n('Fresnel',IOR=1.38); y=m.n('MixShader'); m.set(y.inputs[0],m.math('MULTIPLY',f,.8)); m.set(y.inputs[1],x); m.set(y.inputs[2],g); return m.out(y)
def bark_mat(K): c=K.srgb; m=K.Mat('bark'); P=(m.n('TexCoord'),'Object'); n=m.noise(P,420,5,.65); r=m.ramp((n,0),[(.3,c('#24130d')),(.52,c('#5a3422')),(.72,c('#91694a'))]); return m.out(m.n('BsdfPrincipled',Base_Color=(r,0),Roughness=.5,Normal=m.bump((n,0),.0012,.9),Coat_Weight=.8,Coat_IOR=1.34,Coat_Roughness=.12))
def glow_mat(K,name,col,e): m=K.Mat(name); return m.out(m.n('Emission',Color=(*col[:3],1),Strength=e))
def beam_mat(K): # lit dust in a shaft: brightness follows the chord through the shaft, broken up by drifting mist, fading along its length and near the lens
    m=K.Mat('beam'); t=m.attr('fade'); lw=m.n('LayerWeight',Blend=.5); ch=m.math('POWER',m.math('SUBTRACT',1.,(lw,'Facing')),2.); P=(m.n('TexCoord'),'Object'); mp=m.n('Mapping',dict(name='drift'),Vector=P,Scale=(14,14,14)); n=m.ramp((m.noise((mp,0),1.,3,.6),0),[(.3,.25),(.7,1.)]); cd=m.n('CameraData'); nr=m.n('MapRange',Value=(cd,'View Distance'),From_Min=.02,From_Max=.12); e=m.math('MULTIPLY',m.math('MULTIPLY',ch,(t,'Fac')),m.math('MULTIPLY',(n,0),(nr,0))); em=m.n('Emission',Color=(1.,.76,.44,1),Strength=m.math('MULTIPLY',e,.20)); em.name='em'; ad=m.n('AddShader'); m.set(ad.inputs[0],em); m.set(ad.inputs[1],m.n('BsdfTransparent')); return m.out(ad)
def hair_obj(K,name,Q,R,tint,mat):
    import bpy; m,n,_=Q.shape; cu=bpy.data.hair_curves.new(name); cu.add_curves([n]*m); cu.attributes['position'].data.foreach_set('vector',Q.ravel()); at=cu.attributes.get('radius') or cu.attributes.new('radius','FLOAT','POINT'); at.data.foreach_set('value',R.ravel()); t=cu.attributes.new('tint','FLOAT','POINT'); t.data.foreach_set('value',tint.astype(np.float32).ravel()); cu.materials.append(mat); return K.link(bpy.data.objects.new(name,cu))
def part(K,name,p,mat): v,f,at=compact(*p); return K.mesh(name,v,f,mat,attrs=at)
def pipe_dir(L,s,u): # world direction pointing from the axis to the wall at angle u from the crown
    _,T,N,B=L.path.frame(s); a=upang(L,s)+u; return N*np.cos(a)+B*np.sin(a)
def build(K,L,sewer=True):
    import bpy; _live.clear(); sc=bpy.context.scene; sc.cycles_curves.shape='RIBBONS'; sc.cycles_curves.subdivisions=2; _live['L']=L
    im=iron_mat(K); cm=clay_mat(K); em=edge_mat(K); ig=cached('iron',iron_geo,L); cg=cached('clay',clay_geo,L)
    for i,p in enumerate(ig['parts']): part(K,f'iron{i}',p,im)
    for i,p in enumerate(cg['parts']): part(K,f'clay{i}',p,em if i==1 else cm)
    K.mesh('cracks',*cg['fine'],dark_mat(K)); iron_lights(K,L); clay_lights(K,L); roots(K,L)
    if sewer: mouth(K,L)
    for o in bpy.data.objects: o.hide_render=o.hide_render or o.name.startswith('tee throat')   # the PVC set's stub of this tee would cover the vent
    if not sc.world or sc.world.name=='World': K.world()                                     # the factory grey world leaks through every crack
def iron_lights(K,L):
    J=L.JOINT_IRON; P=places(L); c,T,N,B=L.path.frame(J[0]); day=(.72,.86,1.); warm=(1.,.56,.24); gold=(1.,.82,.50); f=L.path.frame
    wall=lambda s,a,r:(lambda F:F[0]+(F[2]*np.cos(a)+F[3]*np.sin(a))*r)(f(s))
    def lamp(*a,**k): o=K.light(*a,**k); o.visible_camera=False; return o
    def card(name,s,a,r,hs,ha,col,e): # a bright surface just outside an opening, bent round the pipe: what the eye meets in the gap
        b=np.linspace(-ha,ha,9); v=np.array([wall(s+q*hs,a+x,r) for x in b for q in (-1,1)]); k=np.arange(8)*2; o=K.mesh(name,v,np.stack([k,k+1,k+3,k+2],1),glow_mat(K,name,col,e)); o.visible_shadow=False; o.visible_diffuse=False
    lamp('AREA',c-T*.62,c,16.,day,.085,name='vent'); K.mesh('sky',c-T*.66+(N*np.array([-1,1,1,-1])[:,None]+B*np.array([-1,-1,1,1])[:,None])*.06,[[0,1,2,3]],glow_mat(K,'sky',day,14.))
    # one light event per storey, dark between them: we fall from glow to glow
    for i,((s,a,hw),col,e,pw) in enumerate(zip(P['slits'],(warm,day,warm),(26.,16.,20.),(4.,2.2,3.))): card(f'slit{i}',s+.003,a,RI+.012,.006,hw*1.1,col,e); lamp('AREA',wall(s+.003,a,RI+.003),wall(s+.012,a,0),pw,col,.006,size_y=.045,name=f'slitlamp{i}')
    o=P['crack']; card('crackglow',o['s']+.045,o['a'],RI+.014,.045,.35,warm,16.); lamp('SPOT',wall(o['s']-.10,o['a']+.12,.60),wall(o['s']+.03,o['a'],RI),2600.,warm,.02,spot=24,blend=.3,name='crack')
    o=P['plug']; lamp('SPOT',wall(o['s']-.24,o['a'],.62),wall(o['s'],o['a'],RI),3500.,warm,.022,spot=12,blend=.3,name='plug'); lamp('AREA',wall(o['s'],o['a'],RI+.012),wall(o['s'],o['a'],0),4.,warm,.036,name='pluglamp'); card('cellar',o['s'],o['a'],.34,.2,.7,warm,2.2)
    for o,col,pw in zip(P['tees'],(day,warm),(5.,1.5)): x=o['neck']*.8; q=wall(o['s']-math.sin(o['el'])*x-1.6*x*x,o['a'],RI+x*math.cos(o['el'])); lamp('AREA',q,wall(o['s'],o['a'],RI),pw,col,.03,name='teelamp')   # light from the room at the far end of each branch
    lamp('AREA',f(15.74)[0]+np.array([0,0,.012]),f(15.1)[0],60.,gold,.06,name='footglow'); fl=lamp('SPOT',f(8.6)[0],f(9.)[0],0.,day,.012,spot=95,blend=.6,name='follow'); _live['follow']=fl; dr=K.points('dribble',np.zeros((90,3)),np.full(90,.001),K.DROP); _live['drops']=dr
def shaft(K,L,o,mat): # the visible beam under a gap: outline of the gap swept along the sun until it meets the far wall
    na=56; t=np.arange(na)*TAU/na; k=1+(.12*np.sin(2*t+o['seed'])+.09*np.sin(3*t+2.1*o['seed']))*(o['kind']=='shard'); x,y=np.cos(t)*o['ls']*k*.9,np.sin(t)*o['la']*k*.9; s=o['s']+x; a=upang(L,s)+o['da']+y/RC; c,T,N,B=L.path.frame(s); p=c+(N*np.cos(a)[:,None]+B*np.sin(a)[:,None])*RC; c0=c.mean(0); T0=nrm(T.mean(0)); d=SUN-T0*(SUN@T0); q=p-c0; q=q-T0*(q@T0)[:,None]; l=-2*(q@d)/(d@d); l=np.clip(l,.02,.3); n=24; u=np.linspace(0,1,n)[:,None,None]; V=(p+SUN*l[:,None]*u).reshape(-1,3); fade=(sm(0,.04,u)*(1-.55*u)*np.ones((1,na,1))).ravel()*o['p']*(.35 if o['kind']=='ring' else 1); ob=K.mesh('beam',V,K.grid_faces(n,na,True),mat,attrs=dict(fade=fade)); ob.visible_diffuse=False; ob.visible_shadow=False; ob.visible_transmission=False; return p,l
def outside(L,V,s,r=RC+.021): # push points out of the pipe
    c,T,_,_=L.path.frame(s); c=np.asarray(c); d=V-c; ax=d@T; q=d-ax[:,None]*T; l=np.linalg.norm(q,axis=1); return V+q/np.maximum(l,1e-6)[:,None]*np.maximum(r-l,0)[:,None]
def clay_lights(K,L):
    import bpy; sun=(1.,.74,.42); soil=soil_mat(K); bm=beam_mat(K); _live['beam']=bm; g=rng(21); D=[]
    for o in gaps(L):
        p,l=shaft(K,L,o,bm); m=p.mean(0); sz=np.linalg.norm(p-m,axis=1).max(); K.light('SPOT',m-SUN*1.2,m,900.*o['p'],sun,.012,spot=2*math.degrees(math.atan((sz+.012)/1.2)),blend=.15,name='sun')
        # chimney of soil above the gap, ragged, with a patch of sky at its end
        n,na=26,40; e=nrm(np.cross(SUN,[0,1,.2])); b=np.cross(SUN,e); a=np.arange(na)*TAU/na; u=np.linspace(0,1,n)[:,None]; wl=Wall(np.linspace(0,.12,n),na,.03); q=p-m; ex,bx=np.abs(q@e).max()+.006,np.abs(q@b).max()+.006; R=1+.22*wl.fbm(.02,int(o['seed'])*7,4)+.5*u; V=(m-SUN*.020-SUN*u[...,None]*.17+(np.cos(a)*R*ex)[...,None]*e+(np.sin(a)*R*bx)[...,None]*b).reshape(-1,3); K.mesh('soil',outside(L,V,o['s']),K.grid_faces(n,na,True),soil); hs=min(max(ex,bx)*1.6,.06); K.mesh('skyw',m-SUN*.21+(e*np.array([-1,1,1,-1])[:,None]+b*np.array([-1,-1,1,1])[:,None])*hs,[[0,1,2,3]],glow_mat(K,'skyw',(1.,.86,.62),9.)).visible_shadow=False
        k=int(45*o['p']); i=g.integers(0,len(p),k); w=g.random((k,1))**.5; D.append(m+(p[i]-m)*w+SUN*(l[i]*g.random(k))[:,None])
    K.points('motes',np.concatenate(D),rng(3).uniform(.00003,.00008,sum(map(len,D))),glow_mat(K,'mote',(1.,.82,.55),1.2)).visible_shadow=False
    green=(1.,.99,.72) # leaf-filtered daylight that seeps through roots and joints: weak, large, hidden from the lens
    for o,pw in zip(gaps(L),(.10,.45,.35,.35,.18)): c,T,_,_=L.path.frame(o['s']); d=pipe_dir(L,o['s'],o['da']); K.light('AREA',c+d*(RC+.009),c-T*.05-d*.03,pw*.7,green,max(.010,2*min(o['ls'],o['la'])),size_y=min(.10,2*max(o['ls'],o['la'])),name='leaf')
    f=L.path.frame; e=f(L.LEN)[0]; T=f(L.LEN)[1]; K.light('AREA',e+T*.30+np.array([0,0,.06]),e,1.7,(.40,.62,.95),.34,name='sewerlight'); K.light('POINT',f(8.6)[0],power=0.,color=(.95,.97,1.),size=.02,name='fill'); _live['fill']=K.D.objects['fill']
def mouth(K,L): # stand-in for the great sewer seen through the broken end; build(...,sewer=False) leaves it out when the real one is in the scene
    e,T,_,_=L.path.frame(L.LEN); m=K.Mat('beyond'); P=(m.n('TexCoord'),'Object'); sx=m.n('SeparateXYZ',Vector=P); z=m.n('MapRange',Value=(sx,'Z'),From_Min=float(e[2]-2.2),From_Max=float(e[2]+2.2)); r=m.ramp((z,0),[(0.,(.010,.016,.022)),(.42,(.035,.055,.075)),(.60,(.10,.16,.23)),(1.,(.05,.08,.11))]); y=m.math('ABSOLUTE',m.math('SUBTRACT',(sx,'Y'),float(e[1]+.35))); sh=m.ramp(y,[(0.,(.55,.78,1.)),(.10,(.30,.46,.64)),(.34,(0,0,0))]); n=m.noise(P,2.3,5,.6); col=m.mix(1.,(r,0),m.mix((n,0),(0,0,0,1),(sh,0)),'ADD'); m.out(m.n('Emission',Color=col,Strength=1.)); x=np.cross(T,[0,0,1.]); c=e+T*3.6; o=K.mesh('beyond',c+(x*np.array([-1,1,1,-1])[:,None]+np.array([0,0,1.])*np.array([-1,-1,1,1])[:,None])*4,[[0,1,2,3]],m.m); o.visible_diffuse=False
def roots(K,L):
    cur,tb,tips=roots_geo(L); hm=hair_mat(K); H=[]; g=rng(8)
    for i,(Q,R,idx,sj) in enumerate(cur):
        W=to_world(L,Q.astype(float)); m,n,_=Q.shape; c,T,N,B=L.path.frame(sj); X=nrm(np.cross(T,[0,0,1.])); ph=(idx*.7)%TAU; tint=np.clip(.45+.22*rng(9).normal(size=(m,1))+.25*np.linspace(0,1,n)[None]-.25*sm(-.015,-.03,Q[...,2]),0,1); ob=hair_obj(K,f'roots{i}',W.astype(np.float32),R,tint*np.ones((m,n)),hm); amp=np.linspace(0,1,n)**1.6*.0030; H.append(dict(o=ob,W=W.astype(np.float32),ph=ph.astype(np.float32),amp=amp.astype(np.float32),X=X.astype(np.float32),T=T.astype(np.float32),s=sj))
    _live['hair']=H; V,F=tubes_mesh(L,tb); K.mesh('woody',V,F,bark_mat(K)); P=np.concatenate([to_world(L,t[0]) for t in tips]); K.points('tipdrops',P,np.concatenate([t[1] for t in tips]),K.DROP)
def follow_power(s): return np.interp(s,[8.2,8.5,9.,10.5,14.,14.9,15.6],[0,3.,9.,7.,5.,3.,0.])   # daylight from the vent dies as we fall
def exposure(s): return float(np.interp(s,[8.2,8.8,14.4,15.4,16.1,20.4,20.9],[0,.0,.0,.0,0,0,0]))      # stops, for the take to use
def frame(K,L,f,cam_s):
    s=float(cam_s); F=L.path.frame; a=_live.get('follow')
    if a: # stands for the daylight falling from the vent behind us: always a hand's breadth above the camera
        c,T,N,B=[np.asarray(x) for x in F(max(8.45,s-.24))]; h=nrm(N*.4+B*.3); a.location=c+h*.010; K_=__import__('mathutils').Vector; a.rotation_euler=(K_(F(max(8.75,s+.1))[0])-a.location).to_track_quat('-Z','Y').to_euler(); a.data.energy=float(follow_power(s))
    a=_live.get('fill')
    if a: c=F(max(8.5,s-.12))[0]; a.location=c+np.array([0,0,.03]); a.data.energy=float(np.interp(s,[15.4,16.,20.,20.8],[0,.09,.09,.03]))
    t=f/24.
    for h in _live.get('hair',[]):
        if -.6<h['s']-s<1.6: # only the masses in view move
            w=(np.sin(1.9*t+h['ph'])+.5*np.sin(3.1*t+2.3*h['ph']))[:,None]*h['amp']; v=(.7*np.sin(1.3*t+1.7*h['ph'])+.35)[:,None]*h['amp']; W=h['W']+w[...,None]*h['X']+v[...,None]*h['T']; h['o'].data.attributes['position'].data.foreach_set('vector',W.astype(np.float32).ravel()); h['o'].data.update_tag()
    d=_live.get('drops')
    if d: # water dribbling off the lip of the first branch, falling nearly as fast as we do
        o=places(L)['tees'][0]; n=len(d.data.points); g=rng(12); tt=(g.random(n)*.55+t*.34)%.55; c,T,N,B=F(np.full(n,o['s']+.030)); r=RI-.004-g.random(n)*.012-tt*.02; an=o['a']+g.normal(0,.22,n); P=c+T*(.4*tt+4.9*tt*tt)[:,None]+(N*np.cos(an)[:,None]+B*np.sin(an)[:,None])*r[:,None]; d.data.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel()); d.data.attributes['radius'].data.foreach_set('value',(.0005+.0014*g.random(n)**2).astype(np.float32)); d.data.update_tag()
    b=_live.get('beam')
    if b: b.node_tree.nodes['drift'].inputs['Location'].default_value=(t*.25,t*.1,-t*.35)
# ---------------- water helper: annular flow in the stack ----------------
def open_core(L,z,core=.033):
    """The solver lets the flush fall as a ragged plug that fills the bore and buries the lens. A real stack runs as a film on the wall round an open
    core of air (NBS monograph 31), so squeeze the water radially into the ring core..bore between s=8.6 and the foot. Takes and returns npz fields."""
    o={k:z[k] for k in z.files}; c0,T,N,B=L.path.frame(9.); top,bot=L.path.frame(8.52)[0][2],L.path.frame(14.72)[0][2]; full,rel=top-.45,bot+.10
    def sq(P): d=P-c0; y,x=d@N,d@B; r=np.hypot(y,x); on=(P[:,2]<top)&(P[:,2]>bot)&(r<.062); w=np.where(on,np.minimum(sm(top,full,P[:,2]),sm(bot,rel,P[:,2])),0)*core; k=(w+r*(1-w/.0545))/np.maximum(r,1e-5); return P+(N*y[:,None]+B*x[:,None])*np.where(on&(r<.0545),k-1,0)[:,None],np.where(on,r,1.)
    v,r=sq(o['v'].astype(np.float64)); keep=(r[o['q']]>.0035).all(1); u,i=np.unique(o['q'][keep],return_inverse=True); o['v']=v[u].astype(np.float32); o['vel']=o['vel'][u]; o['q']=i.reshape(-1,4).astype(np.int32)
    for k in ('d','b'):
        if len(o[k]): p,_=sq(o[k][:,:3].astype(np.float64)); a=.55 if k=='d' else 1.; o[k]=np.concatenate([o[k][:,:3]*(1-a)+p*a,o[k][:,3:]],1).astype(np.float32)
    return o
def open_cache(L,src,dst,frames=None):
    import glob,shutil; os.makedirs(dst,exist_ok=True); shutil.copy(src+'/ride.npz',dst+'/ride.npz')
    for p in sorted(glob.glob(src+'/f*.npz')):
        f=int(os.path.basename(p)[1:6]); q=f'{dst}/f{f:05d}.npz'
        if (frames is None or f in frames) and not os.path.exists(q): np.savez(q+'.part.npz',**open_core(L,np.load(p))); os.replace(q+'.part.npz',q)
if __name__=='__main__': # python sets/iron_clay.py SRC_CACHE DST_CACHE [frames]     writes the opened-core water beside the original
    import sys; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import layouts.pipes as L_; open_cache(L_,sys.argv[1],sys.argv[2],[int(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else None)
