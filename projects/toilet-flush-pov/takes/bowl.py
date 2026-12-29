"""Film 0-15.5 s: straight down on a toilet, the drop, the PLOP, the White Lagoon between porcelain cliffs, the flush, the maelstrom, the pearl light in its throat.
Set: sets/bowl.py. Water: layouts/bowl.py (plop from the particle solver in cache/bowl/plop, everything after it from pool()/funnel()/sheets()).
Clock (24 fps): 0-22 hang, 31 plop, 60 surface, 160 lever, 167 water leaves the rim, 200 the turn begins, 300 the eye opens, 336 over the lip, 371 in the trap; the next frame is frame 0 of takes/pipes.py."""
import os, numpy as np, layouts.bowl as B, sets.bowl as S
SIDE=os.environ.get('SIDE',''); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; PL=os.environ.get('BOWL',R+'cache/bowl/plop'); FIN=R+'cache/bowl/fin'; NF=B.NF; DX=B.dx; WATER=dict(density=0); ss=B.ss; key=B.key
unit=lambda v: v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12); I=lambda K,x: np.interp(x,[k[0] for k in K],[k[1] for k in K]); k_=np.arange(NF); z_=np.array([0,0,1.])
def gs(A,sig): # gaussian smoothing whose width may change along the shot, ends held
    A=np.asarray(A,float); A=A if A.ndim>1 else A[:,None]; n=len(A); sig=np.broadcast_to(sig,(n,)); o=np.zeros_like(A); k=np.arange(-60,n+60); P=np.concatenate([np.repeat(A[:1],60,0),A,np.repeat(A[-1:],60,0)])
    for i in range(n): w=np.exp(-.5*((k-i)/max(sig[i],.12))**2); o[i]=(w[:,None]*P).sum(0)/w.sum()
    return o
def cr(K,x): # C1 cubic through uneven keys (first column = frame)
    K=np.array([np.r_[k[0],np.ravel(k[1:])] for k in K],float); X,Y=K[:,0],K[:,1:]; m=np.gradient(Y,X,axis=0); x=np.clip(x,X[0],X[-1]); i=np.clip(np.searchsorted(X,x,side='right')-1,0,len(X)-2); h=(X[i+1]-X[i])[:,None]; t=((x-X[i])/h[:,0])[:,None]; return (2*t**3-3*t*t+1)*Y[i]+(t**3-2*t*t+t)*h*m[i]+(3*t*t-2*t**3)*Y[i+1]+(t**3-t*t)*h*m[i+1]
# where the lens looks until the water takes over: frame, view, up
LOOK=[(0,(.135,.070,-1),(-.06,1,.10)),(16,(.125,.070,-1),(-.05,1,.10)),(26,(.04,.04,-1),(.0,1,.04)),(31,(-.01,.16,-1),(-.02,1,.16)),(37,(-.05,.52,-.86),(-.02,.86,.52)),(43,(-.10,.90,-.40),(-.02,.42,.90)),(49,(-.16,.98,.16),(.03,-.14,1)),(55,(-.24,.80,.56),(.14,-.52,.82)),(61,(-.40,.56,.72),(.34,-.52,.76)),(67,(-.62,.32,.66),(.46,-.24,.82)),(74,(-.82,.10,.46),(.38,-.02,.90)),(83,(-.94,-.14,.18),(.14,0,1)),(94,(-.94,-.32,-.02),(0,0,1)),(106,(-.93,-.18,.04),(0,0,1)),(120,(-.82,.30,.22),(0,0,1)),(133,(-.52,.76,.40),(0,.0,1)),(145,(-.66,.64,.26),(0,.0,1)),(155,(-.84,.46,.02),(0,0,1)),(162,(-.90,.36,-.06),(0,0,1)),(168,(-.84,.48,.06),(0,0,1)),(176,(-.76,.60,.20),(0,0,1)),(186,(-.88,.42,.12),(0,0,1)),(196,(-.98,.14,.05),(0,.02,1)),(208,(-1,.0,.02),(0,.04,1))]
# where we float until then: frame, x, y, height of the eye above the water. We drift out of the shade until the sun stands up over the ring of the seat, and back as the current sets in
HERE=[(31,-.120,.016,.0),(34,-.121,-.004,.0),(42,-.118,-.006,.0),(63,-.064,.012,.012),(78,-.046,.012,.020),(100,-.046,-.002,.021),(122,-.060,-.032,.021),(142,-.070,-.040,.021),(158,-.068,-.022,.021),(178,-.066,.020,.021),(200,-.078,.050,.021)]
RAD=[(200,.050),(225,.054),(262,.061),(292,.058),(312,.050),(326,.041),(337,.031),(346,.020),(354,.008),(361,.0),(371,.0)]   # orbit round the eye of the vortex, and in
_c=None
def _build():
    global _c; k=k_; t=np.array([B.T_(f) for f in k]); E=np.zeros((NF,3)); fall=k<=31; E[fall]=B.START-np.outer(.5*9.81*t[fall]**2,z_); lv=np.array([B._at(B.lev,f) for f in k])
    H=cr(HERE,k.astype(float)); j=(k>31)&(k<=200); E[j,:2]=H[j,:2]; E[j,2]=lv[j]+H[j,2]
    # under: a deceleration, a slow turn at the bottom, and up
    d=cr([(31,.087),(33,.079),(36,.077),(40,.075),(43,.064),(48,.038),(53,.036),(58,.064),(63,.096),(70,.109),(80,.105),(88,.105)],k.astype(float))[:,0]; j=(k>31)&(k<86); E[j,2]=d[j]
    # the orbit: carried round by the vortex, a little slower than the water close to its eye, so the walls stream past us
    r=gs(np.interp(k,[q[0] for q in RAD],[q[1] for q in RAD]),4)[:,0]; ex=np.array([B._at(B.eyex,f) for f in k]); om=np.array([np.interp(max(r[i],.012),B._rr,B._at(B.omega,i))*B.RT[i]/24 for i in k]); lim=np.interp(k,[200,290,326,344,360,368],[.09,.095,.105,.06,.022,.0]); om=gs(lim*np.tanh(om/lim.clip(1e-6)),4)[:,0]
    r0,a0=B.polar(np.array([H[200,0]]),np.array([H[200,1]]),200); inw=np.interp(k,[200,236,270,298,318,340],[.12,.34,.85,1.22,1.22,.80]); inw=gs(inw,6)[:,0]; sw=np.where(k>200,om,0); tot=a0[0]+sw.sum()+np.pi/2+inw[-1]; n=np.round(tot/(2*np.pi)-.2); fac=(n*2*np.pi-tot+sw.sum())/sw.sum(); th=a0[0]+np.cumsum(sw)*fac; r=np.where(k<200,r0[0],r)
    q=np.stack([ex+r*B.ell(r)*np.cos(th),r*np.sin(th)],1); E[:,:2]=np.where((k>200)[:,None],q,E[:,:2]); E[:,:2]=np.where((k>190)[:,None],gs(E[:,:2],np.interp(k,[190,204,214,371],[.1,4,1.5,1.])),E[:,:2])
    h=np.array([float(B.dish(*[np.array([v]) for v in (B.polar(np.array([E[i,0]]),np.array([E[i,1]]),i)[0][0],)],i)[0]) if i>=200 else lv[i] for i in k]); up=np.interp(k,[200,300,330,345],[.021,.020,.017,.014]); j=k>200; E[j,2]=h[j]+up[j]
    try: import takes.pipes as N; Q=[N.cam(f-NF) for f in range(NF-3,NF)]; g=lambda n: np.array([np.asarray(q[n],float) for q in Q])
    except Exception: g=lambda n: dict(pos=np.array([[.0309+(f-NF+1)*.0123,0,.0094] for f in range(NF-3,NF)]),dir=np.tile([.95,0,.2],(3,1)),up=np.tile([-.05,0,1.],(3,1)),fov=np.full(3,108.))[n]
    # down the middle of the throat, round with the water into the inlet, and onto the drain's own rail
    p=g('pos'); S_,P_=B._axis(371); xin=lambda x: float(np.interp(x,P_[190:,0],S_[190:])); s1=xin(p[0,0]); v1=float(np.linalg.norm(p[1]-p[0])); f0=330; s0=.130-E[f0,2]; v0=.0030; m=NF-3-f0; u=np.arange(m+1)/m; sa=(2*u**3-3*u*u+1)*s0+(u**3-2*u*u+u)*m*v0+(3*u*u-2*u**3)*s1+(u**3-u*u)*m*v1; A=np.stack([np.interp(sa,S_,P_[:,0]),0*sa,np.interp(sa,S_,P_[:,1])+(p[0,2]-np.interp(s1,S_,P_[:,1]))*ss(.55,1,u)],1); w=ss(f0+4,f0+27,np.arange(f0,NF-2))[:,None]; E[f0:NF-2]=E[f0:NF-2]*np.array([1,1,0])*(1-w)+A*np.array([1,1,0])*w+np.array([0,0,1])*A; E[NF-3:]=p
    _c=dict(E=E,th=th,ex=ex,lv=lv,h=h)
    # the lens: heading and pitch as angles, so nothing ever snaps. Level and turned a little inward while we are carried round; as the floor of the pool falls away we tip back and watch the ring of light go
    gd,gu=g('dir'),g('up'); pe=np.arcsin(gd[0,2]); yaw=th+np.pi/2+inw; pit=np.radians(I([(200,2),(225,0),(248,-7),(272,-20),(294,-30),(311,-37),(326,-47),(337,-46),(345,-29),(352,-7),(358,13),(363,.5*(17+np.degrees(pe))+2),(369,np.degrees(pe))],k)); pit=gs(pit,np.interp(k,[200,330,350,366,369],[5,4.5,4.,2.,.2]))[:,0]; yw=1-ss(326,356,k); yaw=n*2*np.pi+(yaw-n*2*np.pi)*yw; yaw=gs(yaw,np.interp(k,[200,320,350,369],[.2,4,4,.2]))[:,0]
    bank=np.radians(gs(I([(205,0),(240,8),(280,19),(306,26),(322,16),(336,0)],k),5)[:,0]); hd=np.stack([np.cos(yaw),np.sin(yaw),0*yaw],1); D=hd*np.cos(pit)[:,None]+z_*np.sin(pit)[:,None]; U=-hd*np.sin(pit)[:,None]+z_*np.cos(pit)[:,None]; X=np.cross(D,U); U=U*np.cos(bank)[:,None]-X*np.sin(bank)[:,None]
    l=cr(LOOK,k.astype(float)); w=ss(202,224,k)[:,None]; D=unit(unit(l[:,:3])*(1-w)+D*w); U=unit(l[:,3:])*(1-w)+U*w; D[NF-3:]=gd; U[NF-3:]=gu
    sg=np.interp(k,[0,30,34,60,150,172,200,240,330,360,368],[1,1,.9,2,3.4,2.,2.6,2.2,1.4,1.2,.1]); D=unit(gs(D,sg)); U=gs(U,sg); E=np.where((k>36)[:,None],gs(E,np.interp(k,[36,48,70,300,340,362,368],[.2,1.2,2.5,1.5,2.,1.2,.1])),E)
    # breathing of a floating thing, and a shudder at the clunk
    a=ss(72,92,k)*(1-ss(215,240,k)); X=np.cross(D,U); n=k-B.LEVER; j=np.where((n>=0)&(n<30),np.exp(-np.maximum(n,0)/6.),0); U=unit(U+X*(np.radians(1.5)*a*np.sin(k*.071+.6)+.010*j*np.sin(n*2.2))[:,None]); D=unit(D+U*(np.radians(.9)*a*np.sin(k*.093)+.008*j*np.sin(n*2.9+1))[:,None]); E[:,2]+=.0012*a*np.sin(k*.093+1.2)+.0007*j*np.sin(n*2.6)
    U=unit(U-D*(U*D).sum(1,keepdims=True)); fov=gs(I([(0,106),(22,106),(34,110),(60,108),(78,102),(112,102),(134,107),(155,102),(205,102),(260,106),(320,110),(360,108),(371,108)],k),4)
    _c=dict(pos=E,dir=D,up=U,fov=fov,h=h,th=th)
_deep=[0]      # the pool asks where the eye is: do not ask back
def camera(f):
    if _c is None or 'pos' not in _c: _build()
    if f>NF-1:
        import takes.pipes as N; q=N.cam(f-NF); return dict(pos=q['pos'],dir=q['dir'],up=q['up'],fov=q['fov'])      # past our last frame the lens is on the drain's rail
    x=k_; o={}
    for n in ('pos','dir','up','fov'): # beyond the ends: straight extrapolation, so motion blur is right on the first and last frame
        v=_c[n]; q=np.array([np.interp(f,x,v[:,i]) for i in range(v.shape[1])])
        if f<0: q=v[0]+(v[1]-v[0])*f
        if f>NF-1: q=v[-1]+(v[-1]-v[-2])*(f-NF+1)
        o[n]=q
    if SIDE and 50<f<80 and not _deep[0]: # above | below: which side of the surface the lens stays on, for the frames in which the water line crosses the window
        q=o['pos']; _deep[0]=1; z=float(B.pool(np.array([q[0]]),np.array([q[1]]),f)[0]); _deep[0]=0; o['pos']=np.array([q[0],q[1],z+.012+.004*np.logaddexp(0,(q[2]-z-.012)/.004) if SIDE=='above' else z-.012-.004*np.logaddexp(0,(z-.012-q[2])/.004)])
    return dict(pos=o['pos'],dir=unit(o['dir']),up=unit(o['up']),fov=float(o['fov'][0]))
B.EYE=lambda f: (*camera(f)['pos'][:2],float(ss(62,84,f)))
def plop(f): return f'{PL}/f{f:05d}.npz'
def water(f): # surface of this frame, made on demand
    f=min(f,NF-1)
    p=f'{FIN}/f{f:05d}.npz'; src=[R+'layouts/bowl.py']+([plop(f)] if B.PLOP<=f<66 else [])+([f'{B.WVD}f{f:05d}.npy'] if f>=B.W0 else [])
    if os.path.exists(p) and os.path.getmtime(p)>max(os.path.getmtime(q) for q in src): return p
    e=np.zeros((0,3),np.float32); base=dict(d=e,dv=e,dn=np.zeros(0,np.uint8),b=np.zeros((0,5),np.float32),bv=e); B.SKIN=B.SKIN or S.skin; os.makedirs(FIN,exist_ok=True)
    if B.PLOP<=f<66: z=B.finish(np.load(plop(f)),f)
    else:
        v,q=B.funnel(f)[:2] if f>=205 else B.lagoon(f)[:2]; vel=np.zeros_like(v)
        if f<205: vel[:,2]=(B.pool(v[:,0],v[:,1],f+.25)-B.pool(v[:,0],v[:,1],f-.25))*48
        else: r,a=B.polar(v[:,0],v[:,1],f); w=.65*np.interp(r,B._rr,B._at(B.omega,f))*B.RT[int(f)]*ss(-.012,.040,v[:,2]); vel=np.stack([-v[:,1]*w,(v[:,0]-B._at(B.eyex,f))*w,0*w],1)
        z=dict(base,v=v.astype(np.float32),q=q.astype(np.int32),vel=vel.astype(np.float32),rate=B.RT[f]); z.update(S.froth(f)); z.update(drip(f) if f<B.LEVER else {})
    t=f'{p}.{os.getpid()}.npz'; np.savez(t,**z); os.replace(t,p); return p
def drip(f): # splash water falling back off the seat: whole drops on their way down, each lands where run_waves() makes its rings
    L=[(x,y,B.T_(n)-B.T_(f),a) for n,x,y,a in B.DRIPS if 0<=B.T_(n)-B.T_(f)<.185]
    if not L: return {}
    t0=.185; o=[(x,y,B.WL+4.905*(t0*t0-(t0-t)**2),-9.81*(t0-t)*B.RT[f],a) for x,y,t,a in L]; return dict(d=np.array([q[:3] for q in o],np.float32),dv=np.array([(0,0,q[3]) for q in o],np.float32),dn=np.array([((.0019*q[4]**.33/DX-.28)/.10)**2 for q in o],np.float32))
def vblur(f): return 31<=f<=44 or f>=B.RIM
def shutter(f): return float(np.interp(f,[0,20,28,31,33,38,42,200,260,300,340,371],[.35,.35,.45,.35,.16,.16,.28,.38,.32,.26,.24,.30]))
def exposure(f): return float(I([(0,.75),(29,.75),(35,.20),(58,.05),(74,-.25),(250,-.25),(296,.10),(330,.15),(346,-.15),(362,-.35),(371,-.15),(377,.35),(384,.85),(400,.85)],f))
def build(K): S.build(K,B); S.lights(K); K.WATER=S.water_mat(K); S.OBJ['fall']=S.water_mat(K,'fall',4.); K.BUB=S.bubble_mat(K); K.DROP=S.drop_mat(K); S.mist(K)
TH=[]
def throat(K,f): # the light that waits in the trapway (the same lamps as in sets/pvc.py, which takes over there): it shows us the way down instead of a black hole
    import layouts.pipes as LP; k=float(ss(296,346,f))
    if not TH:
        def lamp(s0,p,c,sz,back=0.): c_,T,N,B_=[np.asarray(x) for x in LP.path.frame(s0)]; o=K.light('AREA',c_+N*back,c_+T-N*back*10*(back>0),p,c,sz,name='throat'); o.data.shape='DISK'; o.visible_camera=False; o.visible_transmission=False; o.visible_glossy=False; TH.append((o,p)); return o
        lamp(-.048,.75,(1.,.97,.93),.022,.012); lamp(.150,.0100,(.80,.90,1.),.012); lamp(.285,.0045,(.36,.55,1.),.012); lamp(.400,.0070,(.46,.60,1.),.012)
    for i,(o,p) in enumerate(TH): e=p*k*(.13+.87*float(ss(358,376,f)) if i==0 else 1.); o.data.energy=e; o.hide_render=e<=1e-6
def frame(K,f):
    import bpy; throat(K,f); f=min(f,NF-1); G=S.GL; dream=f>=34 and not os.environ.get('DAYLIGHT'); cy=bpy.context.scene.cycles; cy.max_bounces=9; cy.transmission_bounces=8; cy.glossy_bounces=4; cy.transparent_max_bounces=16; bpy.context.scene.cycles.diffuse_bounces=2 if dream else 4; S.OBJ['cliffs'].hide_render=not dream; set_=lambda n,v: (setattr(G[n],'default_value',v) if n=='tint' else setattr(G[n].outputs[0],'default_value',v))
    S.draw_sheet(K,f); S.draw_droplets(K,f); [setattr(q.outputs[0],'default_value',float(I([(34,.8),(215,.8),(285,.55),(340,.45),(364,.25),(371,.2)],f)) if dream else 0.) for q in G['fill']]
    [setattr(q.outputs[0],'default_value',float(I([(0,1),(300,1),(340,.0),(371,.0)],f))) for q in G['dk']]; set_('tint',float(I([(0,1),(346,1),(362,0),(371,0)],f))); (setattr(G['tint2'],'default_value',4.*float(I([(0,1),(340,1),(356,0),(371,0)],f))) if 'tint2' in G else None); set_('halo',float(I([(0,.25),(34,1.7),(371,1.7)],f))); [setattr(r.outputs[0],'default_value',float(I([(0,.15),(30,.15),(36,.45),(371,.45)],f))) for r in G['rooms']]; set_('v',float(I([(0,.0),(250,.0),(371,.0)],f)))
    sh=S.sheet(f); ma,mo=S.maps(f,sh[0] if sh else None); S.put('A',ma); S.nets(f,mo,.30 if dream else 0.); m=S.OBJ['mist']; on=60<f<350; m.hide_render=True
    if on: m.parent=bpy.context.scene.camera; set_('mt',B.T_(f)); set_('ma',float(I([(60,0),(74,1),(320,1),(345,0)],f))); set_('ms',float(I([(60,1),(300,1),(345,.2)],f)))
