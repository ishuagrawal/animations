"""The Jewelled Stack: s = 8.0 .. 15.9 of layouts/pipes.py. A cast-iron soil stack, true bore, hub-and-spigot joints, a sanitary tee on every floor,
its wet black scale grown over with the crystals that really grow in drains: honey struvite, cream calcite, blue vivianite, over ember rust.
build(K,L) makes everything once; frame(K,L,f,cam_s) opens the simulated water into tongues round a clear core, adds the threads and drops that fall
beside us, and moves the daylight that follows us down. Pipe coordinates are (s,y,z); Blender is touched only from 'blender side' on."""
import numpy as np, os, sys, math, hashlib, pickle, inspect
from sets import iron_clay as I
from sets.iron_clay import Wall, sm, nrm, wrap, quads, rng, TAU
RI=.051; S0,S1=8.222,15.815; NA=256
def upa(L): c,T,N,B=L.path.frame(10.); h=np.array([.259,.966,0]); return np.arctan2(B@h,N@h)      # wall angle that is screen-up while falling
def cyl(s,a,r): return np.stack([s,r*np.cos(a),r*np.sin(a)],-1)                                    # (s,y,z)
def hsh(*x): return hashlib.md5(repr(x).encode()).hexdigest()[:10]
# ---------------- where things are ----------------
DAY,WARM,EMB,GREEN=(.66,.84,1.),(1.,.80,.50),(1.,.50,.19),(.90,1.,.50)
def places(L): # degrees: 0 = top of the picture while falling, + to the right
    U=upa(L); J=[float(x) for x in L.JOINT_IRON]; a=lambda d:U+math.radians(d)
    tees=[dict(s=9.36,a=a(84),R=.036,el=.62,F=.011,neck=.17,col=DAY,p=1.),dict(s=10.93,a=a(-112),R=.038,el=.62,F=.012,neck=.17,col=(.82,.92,1.),p=1.),dict(s=12.45,a=a(112),R=.038,el=.62,F=.012,neck=.17,col=DAY,p=1.05)]
    rings=sorted(J+[t['s']-.135 for t in tees]+[t['s']+.155 for t in tees]+[14.50,15.055])        # each pipe length and each tee fitting ends in a hub
    slits=[dict(j=J[1],a=a(-150),w=.80,col=WARM,p=.55),dict(j=J[1],a=a(38),w=.30,col=WARM,p=.4),dict(j=J[2],a=a(148),w=.62,col=WARM,p=.9),dict(j=tees[2]['s']+.155,a=a(-70),w=.50,col=DAY,p=.8),dict(j=J[3],a=a(-128),w=.75,col=EMB,p=1.1),dict(j=tees[0]['s']-.135,a=a(-120),w=.42,col=WARM,p=.55),dict(j=tees[1]['s']+.155,a=a(70),w=.40,col=WARM,p=.6),dict(j=14.50,a=a(150),w=.55,col=WARM,p=.3)]
    pins=[dict(s=8.86,a=a(-62),col=DAY,p=.8),dict(s=9.70,a=a(66),col=WARM,p=.8),dict(s=10.36,a=a(-48),col=WARM,p=1.1),dict(s=10.50,a=a(116),col=WARM,p=.8),dict(s=11.27,a=a(158),col=DAY,p=.8),dict(s=11.92,a=a(-88),col=DAY,p=1.1),dict(s=12.02,a=a(48),col=DAY,p=.7),dict(s=12.86,a=a(24),col=DAY,p=1.),dict(s=13.42,a=a(95),col=WARM,p=.8),dict(s=13.62,a=a(-100),col=DAY,p=1.),dict(s=14.08,a=a(20),col=WARM,p=.8)]+[dict(s=x,a=float(I.upang(L,x))+d,col=c,p=p) for x,d,c,p in ((15.27,.35,WARM,1.8),(15.50,-.55,WARM,1.6),(15.66,.25,WARM,1.2))]   # rust has eaten right through: a pinhole of light, plugged by crystals
    return dict(U=U,J=J,tees=tees,rings=np.array(rings),slits=slits,pins=pins)
def openings(L): # where light comes in: (s, angle, colour, strength, reach)
    P=places(L); o=[]
    for t in P['tees']: o.append((t['s']+.012,t['a'],t['col'],1.1*t['p'],.085))
    for q in P['slits']:
        for x in np.linspace(-.8,.8,5): o.append((q['j']+.004,q['a']+x*q['w'],q['col'],.75*q['p'],.050))
    for q in P['pins']: o.append((q['s'],q['a'],q['col'],1.25*q['p'],.060))
    return o
def track(L): # where the lens goes in this ride, as (s, y, z); None when the take has no ride
    try:
        T=sys.modules['takes.'+sys.argv[sys.argv.index('--')+1]]; cam=T.cam; f=np.arange(len(cam.FS)); f=f[(cam.FS>8.)&(cam.FS<15.95)]; q=[]
        for x in np.arange(f[0],f[-1],.5): p=np.asarray(T.camera(float(x))['pos'],float); s=float(np.interp(x,np.arange(len(cam.FS)),cam.FS)); c,Tn,N,B=[np.asarray(v) for v in L.path.frame(s)]; d=p-c; q.append((s+d@Tn,d@N,d@B))
        q=np.array(q); return q[np.argsort(q[:,0])]
    except Exception as e: print('no ride track:',e); return None
# ---------------- iron ----------------
GAP,DEEP=.0150,.0135                                                                                   # hub groove: width along the pipe, depth
def iron_geo(L):
    P=places(L); J=P['J']; Rg=P['rings']; tees=P['tees']; w=Wall(I.rows(S0,S1,.0021,list(Rg+.004)+[S1-.006],.012,.0008),NA,RI); S,A=w.S,w.A; g=rng(4)
    ua=I.upang(L,w.s)[:,None]; hv=np.cos(A-ua); lie=sm(14.85,15.0,S)                                     # hv: +1 crown, -1 invert, once the pipe lies down
    q=Wall(np.arange(S0,S1+.1,.02),64,RI); D=q.fbm(.11,11,3)+.5*q.n(.5,.2,12); near=lambda s:np.min(np.abs(np.asarray(s)[...,None]-Rg),-1)
    def f(s,a):
        d=.55+.30*q.at(D,s,a)+.30*np.exp(-near(s)/.05); inv=np.cos(a-np.interp(s,w.s,np.unwrap(ua[:,0]))); d=d*(1-.75*sm(14.8,15.,s)*sm(-.35,-.8,inv))
        for o in tees: d=d*(1-.8*np.exp(-((s-o['s'])/.06)**4)*(np.cos(a-o['a'])>-.2))
        return np.clip(d,0,1)
    H=I.scales(S0-.01,S1+.01,RI,.001,dict(f=f,classes=[((1.6,3.2),16000,.60),((3,6.5),7000,.56),((6,12),900,.44)]),5); H=I.resample(H,S0-.01,.001,RI,w)
    H=H*np.clip(.8+.35*w.fbm(.13,23,2),.25,1.5)+np.maximum(0,.0009+.0010*w.fbm(.06,21,3,.5,1.4))+.00022*w.fbm(.009,22,3,.6); H=np.minimum(H,.0075); d2=S*0; groove=S*0
    for k,j in enumerate(Rg): # hub joints: rust collar, clean dark ring, and the next length sitting 1-3 mm off centre
        x=S-j+.0009*w.n(.05,.012,40+k); H=H*(1-.7*np.exp(-((x+.003)/.0035)**2)); H+=.0024*np.exp(-((x+.013)/.006)**2)*np.clip(.6+.8*w.n(.02,.014,50+k),0,2); gap=sm(-.0007,.0005,x)*sm(GAP+.0007,GAP-.0007,x); H=H*(1-gap)-DEEP*gap*(1-.22*sm(.6,1.4,w.n(.05,.02,60+k))); groove=np.maximum(groove,gap)
        b=g.uniform(0,TAU); H+=np.maximum((.0012+.0014*g.random())*np.cos(A-b)*sm(GAP,GAP+.002,x)*np.clip(1-(S-j)/.5,0,1),-.0010); H=H*(1-.6*np.exp(-((x-GAP-.003)/.003)**2)); d2+=np.exp(-np.abs(x-.004)/.05)
    w2,Q=colonies(L); ce=w2.at(Q['e'],S.ravel(),A.ravel()).reshape(S.shape); cb=w2.at(Q['blue'],S.ravel(),A.ravel()).reshape(S.shape); ch=w2.at(Q['honey'],S.ravel(),A.ravel()).reshape(S.shape); crust=sm(-.12,.30,ce+.10*w.fbm(.008,81,3)); H=H*(1-.35*crust)+crust*(.0010+.0011*np.clip(ce,0,1.2)+.0007*w.fbm(.006,82,3))      # the colonies stand on a crust of their own
    r=RI+.0008-H; Y,Z=r*np.cos(A),r*np.sin(A); E=np.ones_like(S); dep=np.zeros(S.shape+(3,))
    for o in tees: # mouths of the branches: the wall rolls outwards into them, along the branch, over a cast radius F
        e,u=I.tee_e(o,S,Y,Z); F=o['F']; k=np.clip(1-e/F,0,1); dep+=(F*(1-np.sqrt(np.maximum(1-k*k,0))))[...,None]*u; r=r-.0016*np.exp(-((e-F*1.25)/.003)**2); E=np.minimum(E,e-.0002)
    for q_ in P['slits']: E=np.where((np.abs(wrap(A-q_['a'])+.16*w.n(.05,.012,74))<q_['w'])&(S-q_['j']>.0016)&(S-q_['j']<GAP-.0010)&(w.n(.05,.006,75)>-1.1),-1.,E)
    for i,q_ in enumerate(P['pins']): x,y=S-q_['s'],wrap(A-q_['a'])*RI; th=np.arctan2(y,x); E=np.minimum(E,np.hypot(x,y*1.25)-.0042*(1+.30*np.sin(2*th+i)+.22*np.sin(3*th+2*i)+.15*w.n(.004,.004,96)))
    Y,Z=r*np.cos(A),r*np.sin(A); W=L.path.world((np.stack([S+(S-S1+.05).clip(0)/.05*.004*w.n(.5,.011,77),Y,Z],-1)+dep).reshape(-1,3)); keep=I.fmean(E)>0
    cv,Tv,_,_=L.path.frame(J[0]+.01); Wn=L.path.world(cyl(S,A,RI).reshape(-1,3)); rho=np.hypot(Wn[:,0]-cv[0],Wn[:,1]-cv[1]).reshape(S.shape); keep&=~((I.fmean(rho)<RI-.0012)&(S[:-1]<J[0]-.02))   # the old vent goes straight up from the tee
    cav=np.clip((H-I.box(H,5))/.0016,-1,1)*.5+.5; big=np.clip(H/.006,0,1); foot=sm(14.2,14.7,S)
    rust=sm(1.05,1.7,w.fbm(.050,31,4)-.45*np.exp(-((S-10.5)/.75)**2)+.55*d2+.45*np.exp(-((S-J[3])/.40)**2)+foot*(.45+.4*w.n(.25,.03,33)))*(.35+.65*sm(-.4,.8,w.fbm(.010,34,3)))*(.12+.88*sm(8.6,9.0,S))
    run=sum(np.where(S>j,np.exp(-(S-j)/(.16+.12*(k%2))),0) for k,j in enumerate(Rg)); streak=.5*w.n(.22,.007,35)+.6*w.n(.35,.018,36); lime=np.clip(.8*run*sm(1.1,1.9,streak)+sum(np.exp(-((S-j-(GAP+.004)*(k_>0)+.004*(k_==0))/.0045)**2) for j in Rg for k_ in (0,1))*sm(-.7,.7,w.fbm(.02,95,3)),0,1)*(1-groove)*sm(8.6,9.1,S)
    lev=np.interp(w.s,[14.8,15.,15.7,15.9],[-.012,-.007,-.007,-.012])[:,None]; hh=hv*RI-lev-.002*w.n(.12,.05,91); verd=lie*(np.exp(-((hh-.004)/.0042)**2)*sm(-.6,.6,w.fbm(.03,92,3))+.8*sm(.7,1.4,w.fbm(.03,93,3)+.5*w.n(.05,.008,94))*sm(-.002,.012,hh)*sm(.040,.018,hh))                     # turquoise line where the water stands, with runs above it
    slime=sm(.1,1.2,w.n(.30,.012,38)+.5*w.n(.08,.03,39))*(1-lie*sm(0,.004,hh)); at=dict(A=np.stack([cav,rust*(1-.7*verd.clip(0,1)),lime,big],-1).reshape(-1,4),B=np.stack([slime,sm(-1.2,1.2,streak),np.clip(verd,0,1),groove],-1).reshape(-1,4),C=np.stack([crust,sm(-.2,.2,cb),ch,np.clip(ce,0,1)],-1).reshape(-1,4)); n=len(w.s); fc=quads(n,NA,keep); out=[(W,fc,at)]
    b=I.skirt(fc,n,NA); rad=nrm(np.stack([0*Y,Y,Z],-1).reshape(-1,3)); c,T,N,B=L.path.frame(S.ravel()); R3=N*rad[:,1:2]+B*rad[:,2:3]; m=len(b); sk=np.concatenate([W[b[:,0]],W[b[:,1]],W[b[:,1]]+R3[b[:,1]]*.006,W[b[:,0]]+R3[b[:,0]]*.006]); fs=np.arange(m)[:,None]+np.array([3,2,1,0])*m; sel=(b[:,0]//NA>np.searchsorted(w.s,J[0])); out.append((sk,fs[sel],{k:np.concatenate([v[b[:,0]],v[b[:,1]],v[b[:,1]],v[b[:,0]]]) for k,v in at.items()}))
    # the vent: same bore, straight up from the top tee
    v=Wall(np.arange(J[0]-.85,J[0]-.004,.0025),200,RI); Hv=np.maximum(0,.0012+.0011*v.fbm(.03,81,4))+.0012*np.maximum(0,v.fbm(.009,82,2)); rv=RI+.0006-Hv; cc,TT,NN,BB=L.path.frame(J[0]); vp=lambda R:cc+TT*(v.S.ravel()-J[0])[:,None]+NN*(R*np.cos(v.A)).ravel()[:,None]+BB*(R*np.sin(v.A)).ravel()[:,None]; Pv,Pn=vp(rv),vp(RI); C=L.path.frame(np.arange(8.05,J[0]-.03,.003))[0]; lo=Pn[:,2]<C[0,2]+.09; di=np.full(len(Pv),9.); di[lo]=np.sqrt(((Pn[lo][:,None]-C[None])**2).sum(-1)).min(1); kv=I.fmean(di.reshape(v.S.shape))>RI-.0012
    out.append((Pv,quads(len(v.s),200,kv),dict(A=np.stack([np.clip(.5+v.fbm(.01,83)*.2,0,1),sm(.7,1.5,v.fbm(.08,84)),sm(.9,1.6,v.n(.3,.01,85))*.7,0*v.S],-1).reshape(-1,4),B=np.stack([sm(.1,1.2,v.n(.3,.012,86)),sm(-1,1,v.n(.3,.01,87)),0*v.S,0*v.S],-1).reshape(-1,4))))
    for i,o in enumerate(tees): # necks of the branches
        nb=112; ph=np.arange(nb)*TAU/nb; X,_,e1=neck(o,np.linspace(-.05,.06,441)[:,None],ph,o['R']); t=np.linspace(-.05,.06,441); ca,sa=np.cos(o['a']),np.sin(o['a']); rr=np.hypot(X[...,1],X[...,2])-100*(X[...,1]*ca+X[...,2]*sa<0); t0=t[np.argmax(rr>RI-.0008,0)]+o['F']-.0022
        nt=int(o['neck']/.0018); z=np.linspace(0,1,nt)[:,None]*(o['neck']-t0)+t0; wb=Wall(np.linspace(0,o['neck'],nt),nb,o['R']); th=np.maximum(0,.0012+.0011*wb.fbm(.016,90+i,4)); X,_,e1=neck(o,z,ph,o['R']-th)
        low=sm(.2,1.,np.cos(ph)*np.sign(e1[0] or 1))*np.ones((nt,1)); out.append((L.path.world(X.reshape(-1,3)),quads(nt,nb),dict(A=np.stack([.5+.2*wb.fbm(.01,95+i),sm(-.2,.9,wb.fbm(.03,97+i))*.8,low*.08,0*th],-1).reshape(-1,4),B=np.stack([low,.5+0*th,0*th,0*th],-1).reshape(-1,4))))
    return dict(parts=out,s=w.s,r=r,groove=groove,lime=lime,rust=rust)
def neck(o,z,ph,rb,bend=1.6): # points of a branch pipe at depth z from the bore, angle ph round it, radius rb; also its axis and 'down' direction
    ca,sa=np.cos(o['a']),np.sin(o['a']); el=o['el']; e2=np.array([0,-sa,ca]); u0=np.array([-np.sin(el),np.cos(el)*ca,np.cos(el)*sa]); e1=np.cross(e2,u0); p0=np.array([0,RI*ca,RI*sa]); zz=np.maximum(z,0); X=p0+np.stack([-(np.sin(el)*z+bend*zz*zz)+0*ph,z*np.cos(el)*ca+0*ph,z*np.cos(el)*sa+0*ph],-1)+(np.cos(ph)*rb)[...,None]*e1+(np.sin(ph)*rb)[...,None]*e2; X[...,0]+=o['s']; return X,u0,e1
# ---------------- where crystals grow ----------------
def colonies(L): # fields on a coarse grid of the wall
    P=places(L); w=Wall(np.arange(8.26,15.79,.004),200,RI); S,A=w.S,w.A; Rg=P['rings']; f=1.05*w.fbm(.042,301,3,.55,1.35)+.35*w.fbm(.012,302,2)
    seep=sum(np.where(S>j,np.exp(-(S-j-GAP)/.10),np.exp((S-j)/.022)) for j in Rg)*(.45+.55*w.n(.25,.016,303))+sum((1.0*np.exp(-((S-j-GAP-.007)/.007)**2)+.9*np.exp(-((S-j+.006)/.006)**2))*(j>9) for j in Rg); lit=S*0
    for s,a,c,p,rch in openings(L): lit=np.maximum(lit,np.exp(-((S-s)**2+(wrap(A-a)*RI)**2)/(1.3*rch)**2)*min(p,1.2))
    thr=np.interp(w.s,[8.3,8.7,9.3,9.7,10.3,11.2,11.6,12.4,13.0,13.4,13.9,14.5,15.0,15.6],[1.8,1.35,1.0,.68,.52,.66,.62,.42,.52,.85,1.25,1.6,1.8,2.2])[:,None]; e=f+.62*np.clip(seep,-.3,1.9)+.75*lit-thr
    clear=np.ones_like(S)                                                                                # bare: the grooves, the mouths, and the wetted invert of the drain
    for j in Rg: clear*=1-sm(-.0035,-.0010,S-j)*sm(GAP+.0035,GAP+.0010,S-j)
    for o in P['tees']: q,_=I.tee_e(o,S,RI*np.cos(A),RI*np.sin(A)); clear*=sm(.002,.007,q)
    hv=np.cos(A-I.upang(L,w.s)[:,None]); clear*=1-sm(14.75,14.95,S)*sm(.25,-.05,hv); e=np.where(clear>.5,e,-1.)
    blue=np.interp(w.s,[8.3,10.7,11.35,11.8,13.2,13.6,14.4,15.8],[-2.6,-2.2,-.5,1.15,1.05,.1,.5,.7])[:,None]+.75*w.fbm(.07,305,2)         # > 0: vivianite, < 0: struvite
    honey=np.clip(np.interp(w.s,[8.3,9.2,9.8,11.2,12.,13.5],[.0,.15,.42,.45,.15,.20])[:,None]+.34*w.fbm(.07,306,2),0,1)
    return w,dict(e=e,blue=blue,honey=honey,ds=np.gradient(I.box(e,3),w.s,axis=0),da=(np.roll(I.box(e,3),-1,1)-np.roll(I.box(e,3),1,1))/(2*TAU/200*RI))
# ---------------- crystal shapes ----------------
def clip(F,n,d,ty): # cut a convex polyhedron (list of (polygon, type)) with n.x<=d and close it
    out=[]; cut=[]; n=np.asarray(n,float)
    for P,t in F:
        h=P@n-d; k=h<=0
        if k.all(): out.append((P,t)); continue
        if not k.any(): continue
        Q=[]
        for i in range(len(P)):
            j=(i+1)%len(P)
            if k[i]: Q.append(P[i])
            if k[i]!=k[j]: q=P[i]+(P[j]-P[i])*(h[i]/(h[i]-h[j])); Q.append(q); cut.append(q)
        if len(Q)>2: out.append((np.array(Q),t))
    if len(cut)>2: C=np.array(cut); m=C.mean(0); e=nrm(np.cross(n,[.3,.5,.81])); b=np.cross(n,e); o=np.argsort(np.arctan2((C-m)@b,(C-m)@e)); C=C[o]; C=C[np.r_[True,np.linalg.norm(np.diff(C,axis=0),axis=1)>1e-5]]; out.append((C,ty)) if len(C)>2 else None
    return out
def block(root): b=60.; return [(np.array(p,float),9) for p in ([(-b,-b,-root),(-b,b,-root),(b,b,-root),(b,-b,-root)],[(-b,-b,b),(b,-b,b),(b,b,b),(-b,b,b)],[(-b,-b,-root),(b,-b,-root),(b,-b,b),(-b,-b,b)],[(-b,b,-root),(-b,b,b),(b,b,b),(b,b,-root)],[(-b,-b,-root),(-b,-b,b),(-b,b,b),(-b,b,-root)],[(b,-b,-root),(b,b,-root),(b,b,b),(b,-b,b)])]
def solid(F): # split vertices, triangles fanned round the face centres, face type, distance to the nearest edge
    V=[];T=[];Y=[];E=[];n=0
    for P,t in F:
        if t==9: continue
        k=len(P); m=P.mean(0); d=np.roll(P,-1,0)-P; l=np.linalg.norm(d,axis=1); ok=l>1e-6; ed=(np.linalg.norm(np.cross(m-P,d),axis=1)[ok]/l[ok]).min(); V.append(np.vstack([P,m])); T+=[(n+k,n+i,n+(i+1)%k) for i in range(k)]; Y+=[t]*(k+1); E+=[0.]*k+[ed]; n+=k+1
    return np.concatenate(V).astype(np.float32),np.array(T,np.int32),np.array(Y,np.float32),np.array(E,np.float32)
def lite(q): # the same crystal without face centres
    V,T,Y,E=q; v=[];t=[];y=[];n=0; c=np.unique(T[:,0])
    for k in c: f=T[T[:,0]==k][:,1]; m=len(f); v.append(V[f]); y.append(Y[f]); t+=[(n,n+i,n+i+1) for i in range(1,m-1)]; n+=m
    v=np.concatenate(v); return v,np.array(t,np.int32),np.concatenate(y),np.ones(len(v),np.float32)
def coffin(g,asp,root=.6): # struvite: a flattened six-sided prism that narrows a little, closed by a hipped coffin lid
    F=block(root); c=lambda p,t:np.array([np.cos(p)*np.cos(t),np.sin(p)*np.cos(t),np.sin(t)]); tp=np.radians(g.uniform(1.,4.5)); fl=g.uniform(.50,.85)
    for p,d in ((0,1.),(np.pi,g.uniform(.85,1.1)),(np.pi/2,fl),(-np.pi/2,fl*g.uniform(.85,1.1))): F=clip(F,c(p,tp),d*np.cos(tp),0)
    for p in (.90,-.90,np.pi-.90,np.pi+.90): F=clip(F,c(p,tp),(np.cos(p)**2+fl*np.sin(p)**2)**.5*g.uniform(.86,1.04)*np.cos(tp),0)
    for sg in (1,-1): t=np.radians(g.uniform(40,48)); F=clip(F,[0,sg*np.sin(t),np.cos(t)],asp*np.cos(t)+g.uniform(-.05,.25)*np.sin(t),1)
    for sg in (1,-1): t=np.radians(g.uniform(56,64)); F=clip(F,[sg*np.sin(t),0,np.cos(t)],(asp-.35)*np.cos(t)+g.uniform(.35,.85)*np.sin(t),2)
    F=clip(F,[0,0,1.],asp+g.uniform(-.02,.22),1); return solid(F)
def blade(g,asp,root=.4): # vivianite: a thin lath with a slanting chisel end
    F=block(root); th=g.uniform(.13,.24)
    for n,d in (([1,0,.02],1.),([-1,0,.02],1.),([0,1,0],th),([0,-1,0],th)): F=clip(F,nrm(np.array(n,float)),d,0)
    t=np.radians(g.uniform(48,60)); F=clip(F,[np.sin(t),0,np.cos(t)],asp*np.cos(t),1); t=np.radians(g.uniform(25,52)); F=clip(F,[-np.sin(t),0,np.cos(t)],asp*np.cos(t)+.35*np.sin(t),1)
    if g.random()<.6: F=clip(F,nrm(np.array([.25,1.,.55])),th*.72+.55*asp*.45,2)
    return solid(F)
def rhomb(g): # calcite: blunt rhombohedron
    F=block(.6); t=np.radians(g.uniform(48,58))
    for k in range(3): p=k*TAU/3; F=clip(F,[np.sin(t)*np.cos(p),np.sin(t)*np.sin(p),np.cos(t)],1.*g.uniform(.85,1.15),1); F=clip(F,[np.cos(t-.35)*np.cos(p+np.pi/3),np.cos(t-.35)*np.sin(p+np.pi/3),.35],1.*g.uniform(.85,1.1),0)
    return solid(F)
def scatter(lib,P,Dr,rb,kind,t0,t1,milk,glow,g,zone=1.3,mh=.5,flat=None):
    """Merge crystals: roots P, axis directions Dr, half width rb, library index kind. Attributes: cr=(height 0..1, metres along the axis, face type, random), tn=(tint rgb, milk), gl=(glow rgb, metres to the nearest edge)."""
    e=nrm(np.cross(Dr,nrm(g.normal(size=Dr.shape)))) if flat is None else nrm(np.cross(Dr,flat)); b=np.cross(Dr,e); V=[];F=[];C=[];N=[];G=[];n=0; rn=g.random(len(P))
    for j in np.unique(kind):
        i=np.where(kind==j)[0]; v,t,y,ed=lib[j]; m=len(v); top=v[:,2].max(); h=np.clip(v[:,2]/top,0,1); W=P[i][:,None]+rb[i][:,None,None]*(v[None,:,0:1]*e[i][:,None]+v[None,:,1:2]*b[i][:,None]+v[None,:,2:3]*Dr[i][:,None]); V.append(W.reshape(-1,3).astype(np.float32)); F.append((t[None]+np.arange(len(i))[:,None,None]*m).reshape(-1,3)+n); n+=len(i)*m; o=np.ones((len(i),1),np.float32)
        C.append(np.stack([o*h,rb[i][:,None]*v[None,:,2]+rn[i][:,None]*7,o*y,rn[i][:,None]*np.ones(m)],-1).reshape(-1,4).astype(np.float32)); z=(h**zone)[None,:,None]; tt=t0[i][:,None]*(1-z)+t1[i][:,None]*z; N.append(np.concatenate([tt,(milk[i][:,None]*np.clip(1-h/mh,0,1)[None]**1.3)[...,None]],-1).reshape(-1,4).astype(np.float32)); G.append(np.concatenate([glow[i][:,None]*(1-.6*h)[None,:,None],np.minimum(rb[i][:,None]*ed[None],1)[...,None]],-1).reshape(-1,4).astype(np.float32))
    return np.concatenate(V),np.concatenate(F).astype(np.int32),dict(cr=np.concatenate(C),tn=np.concatenate(N),gl=np.concatenate(G))
CLR=np.array([.985,.975,.95]); HON=np.array([1.,.80,.33]); AMB=np.array([1.,.64,.16]); CRM=np.array([.90,.88,.82]); VB=np.array([.03,.13,.70]); VT=np.array([.02,.36,.66]); VP=np.array([.30,.72,.90])
CUT=np.r_[np.arange(8.2,15.6,.55),15.9]                                                                 # crystals are kept in lengths of pipe, so that those out of sight can be left out
def grow(L,ig):
    w,Q=colonies(L); g=rng(17); at=lambda F,s,a:w.at(F,s,a); wr=Wall(ig['s'],NA,RI); rad=lambda s,a:wr.at(ig['r'],s,a); OP=openings(L); trk=track(L); out=[]
    def light(s,a): # light that reaches a crystal through its neighbours from the nearest openings
        G=np.zeros((len(s),3))
        for so,ao,c,p,rc in OP: d=np.sqrt((s-so)**2+(wrap(a-ao)*RI)**2); G+=np.array(c)*(p*(np.exp(-d/(rc*.42))+.10*np.exp(-d/(rc*2.2))))[:,None]
        return G
    def clearance(P,D,ln): # metres left between the crystal's far half and the lens track
        rmin=np.min([np.hypot(*(P[:,1:]+D[:,1:]*(ln*t)[:,None]).T) for t in (.5,1.)],0)
        if trk is None: return rmin-.020
        d=np.full(len(P),9.)
        for t in (.4,.7,1.): X=P+D*(ln*t)[:,None]; y=np.interp(X[:,0],trk[:,0],trk[:,1]); z=np.interp(X[:,0],trk[:,0],trk[:,2]); d=np.minimum(d,np.hypot(X[:,1]-y,X[:,2]-z))
        return np.minimum(d-.0085,rmin-.012)
    def emit(name,lib,P,D,sz,t0,t1,milk,glow,seed,mh=.5,flat=None):
        top=np.array([v[0][:,2].max() for v in lib]); kd=g.integers(0,len(lib),len(P)); ln=top[kd]*sz; c=clearance(P,D,ln); f=np.clip(1+np.minimum(c,0)/np.maximum(ln,1e-6),0,1); ok=f>.45; i=np.digitize(P[:,0],CUT)-1
        for k in np.unique(i[ok]): m=ok&(i==k); out.append((name,k,scatter(lib,P[m],D[m],(sz*f)[m],kd[m],t0[m],t1[m],milk[m],glow[m],rng(seed+k),mh=mh,flat=None if flat is None else flat[m])))
    def spots(n,p,s0=8.27,s1=15.78): s=g.uniform(s0,s1,n); a=g.uniform(0,TAU,n); e=at(Q['e'],s,a); k=g.random(n)<p(e,s,a); return s[k],a[k],e[k]
    def frame(s,a): nn=-np.stack([0*a,np.cos(a),np.sin(a)],-1); th=np.stack([0*a,-np.sin(a),np.cos(a)],-1); return nn,th,np.stack([-at(Q['ds'],s,a),0*a,0*a],-1)-th*at(Q['da'],s,a)[:,None]       # inward normal, round the pipe, and out of the colony
    def tint(s,a,n): # struvite: clear to honey; roots paler
        h=np.clip(at(Q['honey'],s,a)+.22*g.normal(size=n),0,1)[:,None]; t1=np.where(h<.5,CLR+(HON-CLR)*h*2,HON+(AMB-HON)*(h*2-1)); return CLR+(t1-CLR)*.45,t1
    down=np.array([1.,0,0])
    # struvite prisms, small to large; the big ones stand in the middle of the colonies
    big=[coffin(g,g.uniform(1.8,4.8)) for _ in range(36)]; small=[lite(coffin(g,g.uniform(1.2,3.2),.35)) for _ in range(30)]
    for n,lo,hi,seed in ((260000,.00045,.0010,1),(90000,.0009,.0017,2),(26000,.0015,.0030,3)):
        lib=small if seed==1 else big; s,a,e=spots(n,lambda e,s,a: sm((-.10,.05,.32)[seed-1],(.15,.40,.80)[seed-1],e)*sm(.35,-.25,at(Q['blue'],s,a))); m=len(s); nn,th,o=frame(s,a); D=nrm(nn+.030*np.clip(o,-14,14)+.42*g.normal(size=(m,3))*np.array([1,1,1])+down*.12); sz=lo*(hi/lo)**g.random(m)*np.clip(.7+.45*e,.7,1.4); P=cyl(s,a,rad(s,a)+sz*.15); t0,t1=tint(s,a,m); emit(f'struvite{seed}',lib,P,D,sz,t0,t1,g.uniform(0,.8,m)**2,light(s,a)*np.exp(g.normal(-.4,1.05,m))[:,None],1000*seed)
    # clear glitter on the bare iron everywhere, so that it sparkles before the colonies begin
    s=g.uniform(8.27,15.75,26000); a=g.uniform(0,TAU,26000); hv=np.cos(a-np.interp(s,w.s,np.unwrap(I.upang(L,w.s)))); k=((s<14.8)|(hv>.1))&(at(Q['e'],s,a)>-1.); k&=g.random(len(s))<np.interp(s,[8.3,9.6,13.4,14.6,15.7],[.9,.35,.35,.9,.6]); s,a=s[k],a[k]; m=len(s); nn,th,o=frame(s,a); sz=.00026*(2.6)**g.random(m); lb=[lite(coffin(g,g.uniform(1.,2.2))) for _ in range(12)]; emit('glitter',lb,cyl(s,a,rad(s,a)),nrm(nn+.5*g.normal(size=(m,3))),sz,np.tile(CLR,(m,1)),np.tile(CLR,(m,1)),g.uniform(0,.5,m),light(s,a),5000)
    # cream calcite: small blunt rhombs, in crusts at the hub lips and below them
    lb=[lite(rhomb(g)) for _ in range(12)]; Rg=places(L)['rings']; n=150000; s=np.where(g.random(n)<.6,Rg[g.integers(0,len(Rg),n)]+np.where(g.random(n)<.4,-.0040-g.exponential(.005,n),GAP+.0035+g.exponential(.035,n)),g.uniform(8.3,15.7,n)); s=np.clip(s,8.27,15.75); s=np.where(s<8.9,g.uniform(9.,15.7,n),s); a=g.uniform(0,TAU,n); lm=wr.at(ig['lime'],s,a); wc=w.fbm(.030,331,3); k=(at(Q['e'],s,a)>-1.)&(g.random(n)<np.clip(sm(.2,.8,lm)+.75*sm(.55,1.2,at(wc,s,a)),0,1)); s,a=s[k],a[k]; m=len(s); nn,th,o=frame(s,a); sz=.00030*(3.2)**g.random(m)**1.8; t=np.tile(CRM,(m,1))*g.uniform(.8,1.05,(m,1)); emit('calcite',lb,cyl(s,a,rad(s,a)),nrm(nn+.5*g.normal(size=(m,3))),sz,t,t,np.full(m,1.),light(s,a),6000,mh=9.)
    # vivianite: rosettes of laths, and single blades between them
    lib=[lite(blade(g,g.uniform(8.,17.),.3)) for _ in range(30)]; s,a,e=spots(30000,lambda e,s,a: sm(-.08,.35,e)*sm(-.25,.35,at(Q['blue'],s,a))*.5); m=len(s); nb=g.integers(12,34,m); i=np.repeat(np.arange(m),nb); n=len(i); nn,th,o=frame(s,a); ax=nrm(nn+.022*np.clip(o,-14,14)+.25*g.normal(size=(m,3))); big=np.clip(.55+.60*e,.5,1.5)*np.exp(g.normal(0,.35,m)); u=g.normal(size=(n,3)); u=nrm(u-ax[i]*(u*ax[i]).sum(1)[:,None]); th_=np.arccos(1-g.random(n)*.86); D=nrm(ax[i]*np.cos(th_)[:,None]+u*np.sin(th_)[:,None]); D=nrm(D+nn[i]*np.clip(.10-(D*nn[i]).sum(1),0,1)[:,None]); sz=.00033*big[i]*np.exp(g.normal(0,.25,n)); P=cyl(s,a,rad(s,a)+.0004)[i]+D*.0005
    mix=np.clip(.5+.35*g.normal(size=m)+.3*(at(w.fbm(.06,341,2),s,a)),0,1)[i][:,None]; t1=VB*(1-mix)+VT*mix; t0=t1*.75+VP*.25; Lg=light(s,a)[i]; emit('vivianite',lib,P,D,sz,t0,t1,g.uniform(.0,.5,n),(Lg+Lg.mean(1)[:,None]*.6)*np.exp(g.normal(-.1,.5,m))[i][:,None],7000)
    return out
def trickle(L,o,g): # water that runs out of a branch over its lip and falls down the wall: strands of (s,y,z) points with radii, and loose drops
    st=[];dr=[]; ca,sa=np.cos(o['a']),np.sin(o['a'])
    for k in range(4):
        z=np.linspace(.15,-.004,46); x0=g.normal(0,.20); X,u0,e1=neck(o,z[:,None],np.array([x0]),np.full((1,1),o['R']-.0026)); X=X[:,0]; r=X[:,1]*ca+X[:,2]*sa; lat=X[:,2]*ca-X[:,1]*sa; i=np.argmax(r<.0485) or len(r); s_,r_,l_=X[:i,0],r[:i],lat[:i]; t=np.linspace(0,.25,110)[1:]; s2=s_[-1]+.42*t+4.9*t*t; r2=.0478-.0055*sm(0,.09,t)-.001*k; l2=l_[-1]+.004*np.sin(t*30+k*2)*t/.2+g.normal(0,.012)*t/.25; s=np.r_[s_,s2]; r=np.r_[r_,np.full(len(t),1.)*r2]; l=np.r_[l_,l2]; v=np.r_[np.full(i,.42),.42+9.8*t]; q=np.r_[0,np.cumsum(np.hypot(np.diff(s),np.diff(r)))]; tt=np.r_[np.zeros(i),t]; R=(.0030-.0004*k)*np.sqrt(.42/v)*(1+sm(.03,.16,tt)*.62*np.sin(q*TAU/.021+k)+.12*np.sin(q*400+k)); R=R*sm(.25,.17,tt)*sm(.0,.02,q); m=R>.00022
        c=int(np.argmin(m[i:])+i) if not m[i:].all() else len(R); st.append((np.stack([s,r*ca-l*sa,r*sa+l*ca],1)[1:c],R[1:c]))
        for _ in range(26): tq=g.uniform(.12,.42); rr=.0455-.004*g.random(); la=l_[-1]+g.normal(0,.006); dr.append((s_[-1]+.42*tq+4.9*tq*tq,rr*ca-la*sa,rr*sa+la*ca,g.uniform(.0006,.0019)))
    return st,np.array(dr)
# ================ blender side ================
_live={}
def quiet(m): m.cycles.emission_sampling='NONE'; return m                      # glow that is seen but not sampled as a lamp: the area lights do that job
def iron_mat(K): # wet scaled cast iron: near-black grey-green, ember rust in patches, cream lime runs, turquoise line in the drain, all under a skin of water
    c=K.srgb; m=K.Mat('stack iron'); A=m.attr('A'); B=m.attr('B'); a=m.n('SeparateColor',Color=(A,'Color')); b=m.n('SeparateColor',Color=(B,'Color')); P=(m.n('TexCoord'),'Object'); M=m.math; n1=m.noise(P,60,3,.62); n2=m.noise(P,420,2,.6); vo=m.n('TexVoronoi',dict(feature='SMOOTH_F1'),Vector=P,Scale=300,Smoothness=.35,Randomness=1.)
    v=M('ADD',M('MULTIPLY',(n1,0),.75),M('MULTIPLY',(a,'Red'),.45)); v=M('ADD',v,M('MULTIPLY',(n2,0),.25)); base=m.ramp(v,[(.38,c('#050708')),(.58,c('#10161a')),(.76,c('#232b30')),(.94,c('#48524f'))]); base=m.mix(M('MULTIPLY',(b,'Red'),.45),(base,0),c('#1a2320'))
    rc=m.ramp(M('ADD',M('MULTIPLY',(n2,0),.7),M('MULTIPLY',(n1,0),.45)),[(.36,c('#1c0a05')),(.50,c('#5c2410')),(.63,c('#a34a1c')),(.80,c('#e09347'))]); base=m.mix(M('MULTIPLY',(a,'Green'),M('ADD',.35,M('MULTIPLY',(n1,0),1.1)),clamp=True),base,(rc,0))
    lf=M('MULTIPLY',(a,'Blue'),m.ramp((n2,0),[(.36,0.),(.58,1.)]),clamp=True); base=m.mix(M('MULTIPLY',lf,.85),base,m.mix((n1,0),c('#a9a594'),c('#e9e4d6')))
    vg=m.ramp((n2,0),[(.34,c('#0c5f6a')),(.52,c('#1fa6b0')),(.70,c('#8fe0e2'))]); vf=M('MULTIPLY',(b,'Blue'),m.ramp((n1,0),[(.34,.25),(.56,1.)]),clamp=True); base=m.mix(vf,base,(vg,0)); base=m.mix(M('MULTIPLY',(B,'Alpha'),.93),base,c('#030404'))
    C=m.attr('C'); k=m.n('SeparateColor',Color=(C,'Color')); sp=m.n('TexVoronoi',Vector=P,Scale=900.,Randomness=1.); sh=m.ramp((sp,'Color'),[(0.,.30),(1.,1.5)]); cc=m.mix((k,'Green'),m.mix((k,'Blue'),c('#c9c9c4'),c('#e8cf86')),m.mix((n1,0),c('#0a2f8c'),c('#0b6f8f'))); cc=m.mix(1.,cc,(sh,0),'MULTIPLY'); cf=M('MULTIPLY',(k,'Red'),.9); base=m.mix(cf,base,cc)
    v2=m.n('TexVoronoi',Vector=P,Scale=150.,Randomness=1.); dry=M('MAXIMUM',lf,vf); h=M('ADD',M('MULTIPLY',(vo,'Distance'),-.8),M('MULTIPLY',(m.noise(P,1500,0,.6),0),.35)); h=M('ADD',h,M('MULTIPLY',(n2,0),.7)); h=M('ADD',h,M('MULTIPLY',(v2,'Distance'),-1.6)); bp=m.bump(h,.0011,.9); vm=lambda op,x,y:(lambda n:(m.set(n.inputs[0],x),m.set(n.inputs[1],y),n)[-1])(m.n('VectorMath',dict(operation=op))); jit=vm('SUBTRACT',(sp,'Color'),(.5,.5,.5)); js=m.n('VectorMath',dict(operation='SCALE')); m.set(js.inputs[0],(jit,0)); m.set(js.inputs['Scale'],M('MULTIPLY',cf,1.5)); fn=m.n('VectorMath',dict(operation='NORMALIZE')); m.set(fn.inputs[0],vm('ADD',bp,(js,0))); bp=fn; ch=M('ADD',(m.noise(P,260,1,.5),0),M('MULTIPLY',(m.noise(P,900,0,.5),0),.25)); cb=m.bump(ch,.0030,.85); cr=m.ramp(M('ADD',M('MULTIPLY',(n1,0),.8),M('MULTIPLY',(b,'Green'),.3)),[(.40,.03),(.60,.07),(.78,.24)])
    return m.out(m.n('BsdfPrincipled',Base_Color=base,Roughness=.58,Specular_IOR_Level=.4,Normal=bp,Coat_Weight=M('SUBTRACT',1.,M('MULTIPLY',dry,.6)),Coat_IOR=1.38,Coat_Roughness=(cr,0),Coat_Normal=(lambda q:(m.set(q.inputs[0],vm('ADD',cb,(js,0))),q)[-1])(m.n('VectorMath',dict(operation='NORMALIZE')))))
HELD=1.
def crystal_mat(K,name,fine=1.,lines=0.,depth=3.5,ior=1.50,body=0.,held=.9,rough=0.,edge=.30): # refracting crystal, milky at the root, holding a little light; after a few passes the ray returns the light held in the cluster
    m=K.Mat(name); M=m.math; tn,gl,cr=m.attr('tn'),m.attr('gl'),m.attr('cr'); lp=m.n('LightPath'); P=(m.n('TexCoord'),'Object'); kw={}; x=m.n('SeparateColor',Color=(cr,'Color'))
    if lines: sv=m.n('CombineXYZ',X=(x,'Green'),Y=(cr,'Alpha'),Z=0.); ln=m.noise(sv,2200*fine,2,.75); kw['Normal']=m.bump(M('ADD',M('MULTIPLY',(ln,0),.6),M('MULTIPLY',(m.noise(P,420*fine,1,.5),0),.8)),.00012/fine,lines)
    g=m.n('BsdfGlass',Color=(tn,'Color'),Roughness=rough,IOR=ior,**kw); td=m.n('BsdfTranslucent',Color=(tn,'Color')); df=m.n('BsdfDiffuse',Color=(tn,'Color') if body else m.mix(.5,(.90,.85,.76,1),(tn,'Color'))); ms=m.n('MixShader'); m.set(ms.inputs[0],.35); m.set(ms.inputs[1],df); m.set(ms.inputs[2],td)
    mf=M('MULTIPLY',(tn,'Alpha'),m.ramp((m.noise(P,300*fine,2,.7),0),[(.36,.15),(.60,1.)]),clamp=True); ed=m.n('MapRange',Value=(gl,'Alpha'),From_Min=.00002,From_Max=.00009,To_Min=edge,To_Max=0.); mf=M('MAXIMUM',M('MAXIMUM',mf,(ed,0)),body); a=m.n('MixShader'); m.set(a.inputs[0],mf); m.set(a.inputs[1],g); m.set(a.inputs[2],ms)
    col=m.mix(1.,(tn,'Color'),(gl,'Color'),'MULTIPLY'); em=m.n('Emission',Color=col,Strength=M('MULTIPLY',held*HELD,M('ADD',.45,M('MULTIPLY',mf,.55)))); b=m.n('AddShader'); m.set(b.inputs[0],a); m.set(b.inputs[1],em)
    dp=m.n('Emission',Color=m.mix(1.,(tn,'Color'),m.mix(1.,(gl,'Color'),(.012,.012,.012,1),'ADD'),'MULTIPLY'),Strength=.8*held*HELD); c=m.n('MixShader'); m.set(c.inputs[0],M('GREATER_THAN',(lp,'Transmission Depth'),depth)); m.set(c.inputs[1],b); m.set(c.inputs[2],dp); return quiet(m.out(c))
def chalk_mat(K): # calcite: cream, satin, light seeps through it
    m=K.Mat('calcite'); tn,gl=m.attr('tn'),m.attr('gl'); s=m.n('BsdfPrincipled',Base_Color=(tn,'Color'),Roughness=.28,Coat_Weight=.6,Coat_Roughness=.08); t=m.n('BsdfTranslucent',Color=(tn,'Color')); x=m.n('MixShader'); m.set(x.inputs[0],.4); m.set(x.inputs[1],s); m.set(x.inputs[2],t); e=m.n('Emission',Color=m.mix(1.,(tn,'Color'),(gl,'Color'),'MULTIPLY'),Strength=.16*HELD); a=m.n('AddShader'); m.set(a.inputs[0],x); m.set(a.inputs[1],e); return quiet(m.out(a))
def froth_mat(K): # the take's bubbles, turned to white foam by the attribute 'aer' where the water lands
    w=K.BUB.copy(); w.name='froth'; m=K.Mat.__new__(K.Mat); m.m=w; m.t=w.node_tree; m.o=next(n for n in m.t.nodes if n.type=='OUTPUT_MATERIAL'); src=m.o.inputs['Surface'].links[0].from_socket; d=m.n('BsdfDiffuse',Color=(.88,.92,.93,1)); t=m.n('BsdfTranslucent',Color=(.88,.93,.95,1)); x=m.n('MixShader'); m.set(x.inputs[0],.45); m.set(x.inputs[1],d); m.set(x.inputs[2],t); y=m.n('MixShader'); m.set(y.inputs[0],(m.attr('aer'),'Fac')); m.t.links.new(src,y.inputs[1]); m.set(y.inputs[2],x); m.set(m.o.inputs['Surface'],y); return w
def pool_mat(K): # seen from far up the shaft: churned white water at the foot, lit from the drain beyond
    m=K.Mat('pool'); M=m.math; P=(m.n('TexCoord'),'Object'); mp=m.n('Mapping',dict(name='churn'),Vector=P,Scale=(1.,1.,1.)); n=m.ramp((m.noise((mp,0),70.,4,.65,1.2),0),[(.34,(.16,.19,.10)),(.50,(.75,.80,.52)),(.66,(1.,1.,.86))]); e=m.n('Emission',Color=(n,0),Strength=3.2); x=m.n('MixShader'); v=m.n('Value'); v.name='show'; m.set(x.inputs[0],v); m.set(x.inputs[1],m.n('BsdfTransparent')); m.set(x.inputs[2],e); return quiet(m.out(x))
def white_water(K): # the take's water with torn silver streaks of air in it, as falling water has; attributes: wc (lattice that travels with the water), aer (how much air)
    w=K.WATER.copy(); w.name='falling water'; m=K.Mat.__new__(K.Mat); m.m=w; m.t=w.node_tree; m.o=next(n for n in m.t.nodes if n.type=='OUTPUT_MATERIAL'); src=m.o.inputs['Surface'].links[0].from_socket; wc=m.attr('wc'); a=m.attr('aer'); n=m.noise((wc,'Vector'),1.,4,.62,.6); f=m.math('MULTIPLY',m.ramp((n,0),[(.47,0.),(.60,.55),(.72,.95)]),(a,'Fac'),clamp=True)
    d=m.n('BsdfDiffuse',Color=(.86,.90,.92,1)); t=m.n('BsdfTranslucent',Color=(.86,.92,.95,1)); x=m.n('MixShader'); m.set(x.inputs[0],.5); m.set(x.inputs[1],d); m.set(x.inputs[2],t); y=m.n('MixShader'); m.set(y.inputs[0],f); m.t.links.new(src,y.inputs[1]); m.set(y.inputs[2],x); m.set(m.o.inputs['Surface'],y); return w
def glow_mat(K,name,col,e): m=K.Mat(name); return m.out(m.n('Emission',Color=(*col[:3],1),Strength=e))
def room_mat(K,name,col,e): # the bright far end of a branch: a room or a window, not an even card
    m=K.Mat(name); P=(m.n('TexCoord'),'Object'); return quiet(m.out(m.n('Emission',Color=(*col[:3],1),Strength=m.math('MULTIPLY',e,m.ramp((m.noise(P,38,2,.6),0),[(.32,.25),(.60,1.)])))))
def beam_mat(K): # lit mist in front of an opening
    m=K.Mat('mist beam'); M=m.math; t=m.attr('fade'); lw=m.n('LayerWeight',Blend=.5); ch=M('POWER',M('SUBTRACT',1.,(lw,'Facing')),2.2); P=(m.n('TexCoord'),'Object'); mp=m.n('Mapping',dict(name='drift'),Vector=P,Scale=(30,30,14)); n=m.ramp((m.noise((mp,0),1.,3,.6),0),[(.32,.12),(.68,1.)]); nr=m.n('MapRange',Value=(m.n('CameraData'),'View Distance'),From_Min=.03,From_Max=.14); em=m.n('Emission',Color=(m.attr('col'),'Color'),Strength=M('MULTIPLY',M('MULTIPLY',ch,(t,'Fac')),M('MULTIPLY',(n,0),(nr,0)))); ad=m.n('AddShader'); m.set(ad.inputs[0],em); m.set(ad.inputs[1],m.n('BsdfTransparent')); return quiet(m.out(ad))
def iron_cached(L): # own cache file, keyed by the code that makes it
    src=''.join(inspect.getsource(x) for x in (places,openings,colonies,neck,iron_geo,I.scales,I.resample,I.rows)); d=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/cache/sets'; p=f'{d}/geode_iron_{hsh(src,GAP,DEEP)}.pkl'
    if os.path.exists(p): return pickle.load(open(p,'rb'))
    o=iron_geo(L); os.makedirs(d,exist_ok=True); [os.remove(f'{d}/{q}') for q in os.listdir(d) if q.startswith('geode_iron_')]; q=p+f'.{os.getpid()}'; pickle.dump(o,open(q,'wb'),4); os.replace(q,p); return o
def build(K,L):
    import bpy; _live.clear(); before=set(o.name for o in bpy.data.objects); _live['L']=L; W=L.path.world; ig=iron_cached(L); im=iron_mat(K); chunk=_live['chunk']=[]
    for i,p in enumerate(ig['parts']): v,f,at=I.compact(*p); K.mesh(f'stack iron{i}',v,f,im,attrs=at)
    sv=crystal_mat(K,'struvite',1.,.35,held=1.8); gm=crystal_mat(K,'glitter',2.,0.); vm=crystal_mat(K,'vivianite',1.,.4,3.5,1.60,.10,1.6,.02,0.); cm=chalk_mat(K); mt=dict(struvite1=sv,struvite2=sv,struvite3=sv,glitter=gm,vivianite=vm,calcite=cm); nt=0
    for name,k,(v,f,at) in grow(L,ig): o=K.mesh(f'{name}.{k}',W(v.astype(float)),f,mt[name],smooth=False,attrs=at); o.visible_diffuse=False; o.visible_shadow=name=='calcite'; nt+=len(f); chunk.append((o,float(v[:,0].min()),float(v[:,0].max())))
    print('crystal triangles',nt); _live['white']=white_water(K); _live['froth']=froth_mat(K); lights(K,L); trickles(K,L); water_parts(K,L)
    _live['own']=set(o.name for o in bpy.data.objects)-before
    for o in bpy.data.objects: o.hide_render=o.hide_render or o.name.startswith('tee throat')             # the PVC set's stub of the top tee would cover the vent
    if not bpy.context.scene.world or bpy.context.scene.world.name=='World': K.world()
def mats(K): return ('struvite1','struvite2','struvite3','glitter','vivianite','calcite')
def lights(K,L):
    import bpy
    P=places(L); f=L.path.frame; J=P['J']; pt=lambda s,a,r:(lambda F:np.asarray(F[0])+(np.asarray(F[2])*np.cos(a)+np.asarray(F[3])*np.sin(a))*r)(f(s)); wd=lambda q:L.path.world(np.asarray(q,float).reshape(1,3))[0]
    def lamp(*a,**k): o=K.light(*a,**k); o.visible_camera=False; return o
    for i,q in enumerate(P['slits']): # a corroded hub: hot strip deep in the groove, lamps in the gap
        b=np.linspace(-q['w']*1.1,q['w']*1.1,17); s=q['j']+GAP*.5; v=np.array([pt(s+h*.011,q['a']+x,RI+DEEP+.004) for x in b for h in (-1,1)]); k=np.arange(16)*2; o=K.mesh(f'slit{i}',v,np.stack([k,k+1,k+3,k+2],1),quiet(glow_mat(K,f'slit{i}',q['col'],22.*q['p']))); o.visible_shadow=o.visible_diffuse=False
        m=max(1,int(round(q['w']/.27)))
        for x in (np.arange(m)+.5)/m*2-1: lamp('AREA',pt(s,q['a']+x*q['w'],RI+.002),pt(s+.004,q['a']+x*q['w'],0),SLIT*q['p'],q['col'],GAP*.8,size_y=.022,name='slitlamp').rotation_mode='XYZ'
    for i,q in enumerate(P['pins']): c=pt(q['s'],q['a'],RI+.009); n=(np.asarray(f(q['s'])[0])-c); n/=np.linalg.norm(n); e=np.asarray(f(q['s'])[1]); b=np.cross(n,e); k=np.arange(20)*TAU/20; o=K.mesh(f'pin{i}',c+(np.cos(k)[:,None]*e+np.sin(k)[:,None]*b)*.011,[[0,j,j+1] for j in range(1,19)],quiet(glow_mat(K,f'pin{i}',q['col'],26.*q['p']))); o.visible_shadow=o.visible_diffuse=False; lamp('AREA',pt(q['s'],q['a'],RI-.001),pt(q['s'],q['a'],0),SLIT*.55*q['p'],q['col'],.008,name='pinlamp')
    bm=beam_mat(K); BV=[];BF=[];BA=[];BC=[];n=0; ph=np.arange(28)*TAU/28
    for i,o in enumerate(P['tees']):
        X,u0,e1=neck(o,np.array([[o['neck']*.97]]),ph,np.full((1,1),o['R']*1.05)); d=K.mesh(f'room{i}',L.path.world(X[0]),[[0,k,k+1] for k in range(1,27)],room_mat(K,f'room{i}',o['col'],30.*o['p'])); d.visible_shadow=d.visible_diffuse=False
        C=lambda z:neck(o,np.array([[z]]),np.zeros(1),np.zeros((1,1)))[0][0,0]; lamp('AREA',wd(C(o['neck']*.93)),wd(C(0)),TEE*o['p'],o['col'],.036,name='teelamp')
        z=np.linspace(.03,-.085,14)[:,None]; X,_,_=neck(o,np.maximum(z,-9),ph,o['R']*(.80+.0*z)); X[...,0]+=(np.maximum(-z,0)*.55); BV.append(L.path.world(X.reshape(-1,3))); BF.append(K.grid_faces(14,28,True)+n); n+=14*28; BA.append((np.linspace(0,1,14)[:,None]**.6*(1-np.linspace(0,1,14)[:,None])**1.2*2*np.ones(28)).ravel()*o['p']); BC.append(np.tile(np.array(o['col'])*BEAM,(14*28,1)))
    b=K.mesh('mist',np.concatenate(BV),np.concatenate(BF),bm,attrs=dict(fade=np.concatenate(BA),col=np.concatenate(BC).astype(np.float32))); b.visible_shadow=b.visible_diffuse=b.visible_transmission=False; _live['beam']=bm
    c,T,N,B=[np.asarray(x) for x in f(14.70)]; an=np.arange(40)*TAU/40; pm=pool_mat(K); o=K.mesh('pool',np.stack([np.cos(an),np.sin(an),0*an],1)*.052,[[0,k,k+1] for k in range(1,39)],pm); o.location=c; o.rotation_euler=__import__('mathutils').Matrix((N,B,T)).transposed().to_euler(); o.visible_shadow=o.visible_diffuse=False; _live['pool']=(o,pm)
    ct,T,N,B=[np.asarray(x) for x in f(J[0])]; lamp('AREA',ct-T*.62,ct,14.,DAY,.085,name='vent'); K.mesh('vent sky',ct-T*.66+(N*np.array([-1,1,1,-1])[:,None]+B*np.array([-1,-1,1,1])[:,None])*.06,[[0,1,2,3]],quiet(glow_mat(K,'vent sky',DAY,9.)))
    wl=lamp('AREA',np.asarray(f(14.62)[0])+np.array([0,0,-.06]),f(13.)[0],FOOT*.55,(1.,.95,.62),.060,name='well'); _live['well']=wl; wl.data.spread=math.radians(75); _live['foot']=lamp('AREA',f(15.04)[0],f(14.70)[0],0.,(1.,.95,.66),.080,name='foot'); _live['slam']=lamp('AREA',f(14.32)[0],f(14.8)[0],0.,(.90,.96,1.),.07,name='slam'); _dr=lamp('AREA',np.asarray(f(15.80)[0])+np.array([0,0,.02]),f(15.2)[0],FOOT*.035,(1.,.94,.60),.06,name='drain')
    fl=lamp('AREA',f(8.6)[0],f(9.)[0],0.,DAY,.022,name='follow'); fl.visible_transmission=False; _live['follow']=fl; dry=bpy.data.collections.new('stack dry'); [dry.objects.link(o) for o in bpy.data.objects if o.name.split('.')[0] in mats(K) or o.name.startswith('stack iron')]; _dr.light_linking.receiver_collection=dry; fl.light_linking.receiver_collection=dry      # it glints on iron and crystal; the water does not mirror it
SLIT,TEE,BEAM,FOOT=.115,1.25,.42,2.4
def trickles(K,L):
    g=rng(77); D=[]; 
    for i,o in enumerate(places(L)['tees']):
        st,dr=trickle(L,o,g); D.append(dr); V=[];F=[];n=0; na=12; a=np.arange(na)*TAU/na
        for P,R in st: t=nrm(np.gradient(P,axis=0)); e=nrm(np.cross(t,[.31,.2,.93])); b=np.cross(t,e); V.append((P[:,None]+(np.cos(a)*R[:,None])[...,None]*e[:,None]+(np.sin(a)*R[:,None])[...,None]*b[:,None]).reshape(-1,3)); F.append(quads(len(P),na)[:,::-1]+n); n+=len(P)*na
        K.mesh(f'trickle{i}',L.path.world(np.concatenate(V)),np.concatenate(F),K.WATER).visible_shadow=False
    D=np.concatenate(D); K.points('trickle drops',L.path.world(D[:,:3]),D[:,3],K.DROP).visible_shadow=False
def water_parts(K,L): dr=K.points('hang',np.zeros((420,3)),np.full(420,.0005),K.DROP); dr.visible_shadow=False; _live['hang']=dr
def exposure(s): return 0.
BOUNCE=dict(max_bounces=7,transmission_bounces=6,transparent_max_bounces=8,diffuse_bounces=1,glossy_bounces=2,adaptive_threshold=.08)
SEE=2.2                                                                                                # crystals further ahead than this are a few pixels wide: left out
def blockers(L): # meshes of the neighbouring sets that run through our bore (the basement floor, for one): out of the way while we are inside
    import bpy; from mathutils import Vector; from mathutils.bvhtree import BVHTree; F=L.path.frame; A,B_=[np.asarray(F(s)[0],float) for s in (8.56,14.3)]; _,T,N,B=[np.asarray(x) for x in F(10.)]; ln=float(np.linalg.norm(B_-A)); own=_live['own']; out=[]
    for o in bpy.data.objects:
        if o.type!='MESH' or o.name in own or o.name.split('.')[0] in ('water','spray','bubbles','threads','hang') or not len(o.data.polygons) or len(o.data.vertices)>400000: continue
        M=np.array(o.matrix_world); v=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
        if (v.min(0)>np.maximum(A,B_)+.05).any() or (v.max(0)<np.minimum(A,B_)-.05).any(): continue
        t=BVHTree.FromPolygons([tuple(x) for x in v],[tuple(p.vertices) for p in o.data.polygons])
        if any(t.ray_cast(Vector(A+(N*math.cos(a)+B*math.sin(a))*r),Vector(T),ln)[0] is not None for r,a in ((0,0),(.035,0),(.035,1.57),(.035,3.14),(.035,4.71))): out.append((o,o.hide_render))
    print('blocking the stack:',[o.name for o,_ in out]); return out
def frame(K,L,f,cam_s):
    import bpy; s=float(cam_s)
    if s>8.15 and 'block' not in _live: bpy.context.view_layer.update(); _live['block']=blockers(L)
    for o,h in _live.get('block',[]): o.hide_render=h or s>8.15
    s=float(cam_s); cy=bpy.context.scene.cycles; b0=_live.setdefault('b0',{k:getattr(cy,k) for k in BOUNCE}); [setattr(cy,k,v) for k,v in (BOUNCE if 8.4<s<15.3 else {}).items()]      # elsewhere the take's own settings stand
    for o,a,b in _live.get('chunk',[]): o.hide_render=bool(b<s-.12 or a>s+SEE)
    a=_live.get('follow')
    if a: q=float(np.clip(s-.20,8.45,15.3)); a.location=L.path.frame(q)[0]; a.rotation_euler=(__import__('mathutils').Vector(L.path.frame(max(q+.3,8.8))[0])-a.location).to_track_quat('-Z','Y').to_euler(); a.data.energy=float(np.interp(s,[8.0,8.2,8.6,9.4,11.,13.5,14.6,15.3],[0,.8,1.1,.75,.35,.35,.35,0.]))      # daylight that still falls down the shaft behind us
    q=_live.get('well')
    if q: q.data.energy=FOOT*float(np.interp(s,[12.4,13.3,14.0,14.4],[.55,.20,.05,0.]))
    q=_live.get('slam')
    if q: x=float(np.clip(s-.24,14.25,15.40)); q.location=L.path.frame(x)[0]; q.rotation_euler=(__import__('mathutils').Vector(L.path.frame(x+.20)[0])-q.location).to_track_quat('-Z','Y').to_euler(); q.data.energy=float(np.interp(s,[13.6,14.2,14.6,15.0,15.5,15.9],[0,.5,2.2,1.4,.7,0.]))      # the last gap of day behind us, on the white water at the foot
    q=_live.get('foot')
    if q: q.data.energy=float(np.interp(s,[13.2,13.9,14.4,14.65,14.85],[.3,1.1,.9,.25,0.]))
    q=_live.get('pool')
    if q: v=float(sm(14.25,13.75,s)); q[0].hide_render=v<=0; q[1].node_tree.nodes['show'].outputs[0].default_value=v; q[1].node_tree.nodes['churn'].inputs['Location'].default_value=(0,0,f*.03)
    b=_live.get('beam')
    if b: b.node_tree.nodes['drift'].inputs['Location'].default_value=(f*.02,f*.01,-f*.05)
    fall(K,L,f,s); film(K,L,f,s)
# ---------------- the water ----------------
FF=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/cache/sets/geode_ff2'; SR=8.50                                     # free-falling threads (takes/try_geode_ff.py); SR: where they come loose
_KS=np.array([8.52,8.71,8.95,9.24,9.57,9.95,10.38,10.85,11.37,11.93,12.54,13.19,13.86,14.58,15.4]); _KF=np.arange(15)*5.+.3
def clock(f,s): # frames since the release, and metres fallen per film frame, from the ride itself when it is there
    if 'ride' not in _live:
        T=sys.modules.get('takes.'+sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else None; cam=getattr(T,'cam',None); _live['ride']=np.asarray(cam.FS) if cam is not None else None
    S=_live['ride']
    if S is not None and 0<=f<len(S) and abs(S[f]-s)<.02: i=np.where(S>SR)[0]; k=f-i[0]+1 if len(i) else -1; return (k if s>SR-.3 else -1),float(S[min(f+1,len(S)-1)]-S[max(f-1,0)])/(min(f+1,len(S)-1)-max(f-1,0))
    return int(round(float(np.interp(s,_KS,_KF,left=-1)))),float(np.interp(s,(_KS[1:]+_KS[:-1])/2,np.diff(_KS)/5))
def eye(L,f,s): # where the lens is this frame (the take knows), else on the axis
    try: return np.asarray(sys.modules['takes.'+sys.argv[sys.argv.index('--')+1]].camera(f)['pos'],float)
    except Exception: return np.asarray(L.path.frame(s)[0],float)
def part_water(P,E,T,r0): # nothing touches the lens and nothing hangs in the line of sight: water keeps to the outside of a corridor that opens ahead of us
    d=P-E; a=d@T; q=d-a[:,None]*T; r=np.linalg.norm(q,axis=1)+1e-9; k0=np.where(a>0,np.minimum(r0+.075*a,.030),r0*np.sqrt(np.clip(1-(a/.05)**2,0,1))); k=(r**4+k0**4)**.25; return P+q/r[:,None]*(k-r)[:,None],(a>-.02)&(r<.0145)&(k0>0)                                 # second result: what would hang across the corridor as a skin
THREAD0=-65.                                                                                            # degrees: side of the pipe the threads leave open
def fall(K,L,f,s): # threads and loose drops in free fall beside us, inside the open core
    import bpy; F=L.path.frame; k,ds=clock(f,s); c,T,N,B=[np.asarray(x) for x in F(np.clip(s,8.6,14.4))]; c=c+T*(s-np.clip(s,8.6,14.4)); vb=T*ds*24; E=eye(L,f,s); K.remove(_live.pop('threads',None)); p=f'{FF}/f{max(0,min(k,65)):05d}.npz'; U=upa(L)+math.radians(THREAD0); N1,B1=N*np.cos(U)+B*np.sin(U),B*np.cos(U)-N*np.sin(U); full=float(sm(8.5,8.75,s)*sm(14.55,14.2,s))
    if 0<=k and full>0 and os.path.exists(p):
        z=np.load(p); x=z['v'].astype(float)-[.10,0,0]; q=z['q']; g_=1+.0205*k; x[:,0]=x[:,0]/g_**.45; x[:,1:]*=.86/g_; r=np.hypot(x[:,1],x[:,2]); ex=max(k-65,0); x[:,0]*=1+.0035*ex; ca,sa=math.cos(.0035*ex),math.sin(.0035*ex); x[:,1:]=np.stack([x[:,1]*ca-x[:,2]*sa,x[:,1]*sa+x[:,2]*ca],1); lim=np.minimum(1,.0445/np.maximum(r,1e-6)); r1=r*lim**.8; r1=r1+.030*sm(.07,.20,x[:,0])+.02*sm(-.02,-.07,x[:,0]); x[:,1:]*=(r1/np.maximum(r,1e-6))[:,None]; r=r1; bad=(s+x[:,0]<8.62)|(s+x[:,0]>14.55)|(r>.058); q=q[~bad[q].any(1)]
        P,cut=part_water(c+T*x[:,:1]+N1*x[:,1:2]+B1*x[:,2:3],E,T,.017); q=q[~cut[q].any(1)]
        if len(q): u,i=np.unique(q,return_inverse=True); P=P[u]; V=z['vel'].astype(float)[u]*.6; V=vb+T*V[:,:1]+N1*V[:,1:2]+B1*V[:,2:3]; _live['threads']=K.mesh('threads',P,i.reshape(-1,4),_live['white'],attrs=dict(velocity=V.astype(np.float32),wc=np.stack([x[u,1]/.004,x[u,2]/.004,x[u,0]/.020],1).astype(np.float32),aer=np.full(len(u),.35,np.float32))); _live['threads'].visible_shadow=False
    h=_live.get('hang')
    if h:
        n=len(h.data.points); g=rng(12); x=((g.random(n)*1.2+g.normal(0,.0010,n)*f)%1.2)-.08; R=.045*(.30+.70*g.random(n)**.6); an=g.uniform(0,TAU,n)+g.normal(0,.003,n)*f; q=s+x; ok=(q>8.60)&(q<14.6); P=part_water(c+T*x[:,None]+N*(R*np.cos(an))[:,None]+B*(R*np.sin(an))[:,None],E,T,.016)[0]; rad=np.where(ok,.00025+.0014*g.random(n)**3.2,1e-7)*max(full,1e-3); A=h.data.attributes; A['position'].data.foreach_set('vector',P.astype(np.float32).ravel()); A['radius'].data.foreach_set('value',rad.astype(np.float32)); vl=A.get('velocity') or A.new('velocity','FLOAT_VECTOR','POINT'); vl.data.foreach_set('vector',np.tile(vb,(n,1)).astype(np.float32).ravel()); h.data.update_tag()
WETA=165.                                                                                               # degrees: the side of the bore that carries the main tongue of water
def wetness(a,x): # 0..1 over the wall, travelling with the water: one broad tongue and two narrower ones, with torn wandering edges
    a=a-math.radians(WETA); e=np.cos(a+.42*np.sin(7.3*x+.6)+.18*np.sin(23*x+2)); t=sm(-.02,.62,e+.10*np.sin(41*x+3*a)); t2=sm(.80,.97,np.cos(a-2.15+.30*np.sin(9*x+2)))*sm(-.2,.6,np.sin(6.1*x+1)); t3=sm(.86,.98,np.cos(a+2.0+.25*np.sin(11*x+4)))*sm(-.1,.7,np.sin(7.7*x+3.4)); return np.clip(np.maximum(t,np.maximum(.8*t2,.7*t3)),0,1)
def keep_afloat(L,P,E,s): # the slam fills the iron drain to its crown and would drown the lens: flatten the wave so that its top stays a finger's width below us
    c,T,N,B=[np.asarray(x) for x in L.path.frame(15.4)]; U=np.array([0,0,1.])-T*T[2]; U/=np.linalg.norm(U); d=P-c; x=15.4+d@T; h=d@U; X=np.linalg.norm(d-(d@T)[:,None]*T,axis=1); w=sm(14.92,15.12,x)*(X<.12)*float(sm(14.80,15.02,s)*sm(15.98,15.72,s)); D=max(.020,float((E-c)@U)-.013+RI); t=np.maximum(h+RI,0); return P+U*((D*(1-np.exp(-t/D))-t)*w)[:,None]
def film(K,L,f,s): # the ride's own simulated water, opened into tongues on the wall round a clear core (a real stack runs as a film round a core of air)
    import bpy; F=L.path.frame
    if s<7.6 or s>16.0: return
    c0,T,N,B=[np.asarray(x) for x in F(10.)]; E=eye(L,f,s); U=upa(L); Rw=.0542
    for o in [o for o in bpy.data.objects if o.name.split('.')[0] in ('water','spray','bubbles')]:
        o.visible_shadow=False                                                                         # shadow rays would only step through it, film by film
        d=o.data; mesh=o.type=='MESH'; n=len(d.vertices if mesh else d.points)
        if not n: continue
        P=np.empty(n*3,np.float32); (d.vertices.foreach_get('co',P) if mesh else d.attributes['position'].data.foreach_get('vector',P)); P=P.reshape(-1,3).astype(float); D=P-c0; q=10+D@T; y,x=D@N,D@B; r=np.hypot(y,x); on=(r<.075)&(q>8.42)&(q<14.78); a=np.arctan2(x,y)
        w=sm(8.42,8.72,q)*(1-sm(14.50,14.78,q))*on; h=wetness(a-U,q-s); t=np.maximum(Rw-r,0); lim=.0130*(1-.72*sm(.04,.22,q-s)); core=lim*(1-np.exp(-t*.9/lim)); r2=Rw-core*h**.7+(1-sm(0,.16,h))*.016; k=np.where(on&(r<Rw),(r*(1-w)+r2*w)/np.maximum(r,1e-5),1.); P=P+(N*y[:,None]+B*x[:,None])*(k-1)[:,None]; dry=on&(w>.98)&(h<.004)
        cut=dry*False
        if s<14.7: P2,cut=part_water(P,E,np.asarray(F(s)[1]),.016); wl=(w if s<14.2 else w*(14.7-s)/.5)[:,None]; P=P+(P2-P)*wl; cut=cut&(w>.5)
        if s>14.8: P=keep_afloat(L,P,E,s)
        if not mesh: R=np.empty(n,np.float32); d.attributes['radius'].data.foreach_get('value',R); R[dry|cut|(on&(w>.5)&(r2>RI-.001))]=1e-7; d.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel()); d.attributes['radius'].data.foreach_set('value',R)
        if not mesh:
            if o.name.startswith('bubbles'): fo=(q>8)*sm(14.35,14.65,q)*sm(.62,.20,np.hypot(x,y)); at_=d.attributes.get('aer') or d.attributes.new('aer','FLOAT','POINT'); at_.data.foreach_set('value',(fo*.75).astype(np.float32)); d.attributes['radius'].data.foreach_set('value',(R*(1+.7*fo)).astype(np.float32)); d.materials[0]=_live['froth']
            d.update_tag(); continue
        fc=np.empty(len(d.loops),np.int32); d.loops.foreach_get('vertex_index',fc); fc=fc.reshape(-1,4); bad=dry|cut|(on&(r<.0030)&(q>8.55)&(q<14.6)); fc=fc[~bad[fc].any(1)]; at={}
        if 'velocity' in d.attributes: V=np.empty(n*3,np.float32); d.attributes['velocity'].data.foreach_get('vector',V); at['velocity']=V.reshape(-1,3)
        an=a-U; at['wc']=np.stack([y/.0045,x/.0045,(q-min(s,14.6))/.034+f*.05],1).astype(np.float32); at['aer']=np.maximum(w*h*(.55+.45*sm(13.6,14.6,q)),(q>8)*.62*sm(14.42,14.62,q)*sm(.42,.06,np.hypot(x,y))).astype(np.float32)      # white where it falls, whitest where it lands
        if not len(fc): o.hide_render=True; continue
        u,i=np.unique(fc,return_inverse=True); m=K.mesh_data('water',P[u],i.reshape(-1,4),attrs={k:v[u] for k,v in at.items()}); m.materials.append(_live['white']); o.data=m; bpy.data.meshes.remove(d)
