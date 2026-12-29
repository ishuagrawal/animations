"""China trapway and the white PVC house drain through floor and basement, s = -0.05 .. 8.35 of layouts/pipes.py.
build(K,L) makes everything once; frame(K,L,f,cam_s) moves the soap bubbles, the shower trickle, the light off the water, the membranes, and switches far lamps off.
The plastic is one shell at the true bore that really lets light through: lamps, evening sun and sky OUTSIDE, joists, straps, copper and wiring in between, so every
patch and ring on the wall is a true shadow. s 2.62 .. 3.768 is clear PVC: there the real basement (basement()) is seen, a walk-out cellar at sunset.
Angles: cross-section angle a from N towards B; 'side angle' for the outside world is measured from straight up towards the right hand of the traveller."""
import numpy as np, math, sys
PI=math.pi; RP=.0511                                                    # 4 in schedule 40 inside radius
def fbm(P,scale,seed=0,octaves=4,gain=.5): # smooth noise from random plane waves, about -1..1; P (...,3) in metres, scale = features per metre
    g=np.random.default_rng(seed); o=np.zeros(P.shape[:-1],np.float32); amp=1.; tot=0.
    for k in range(octaves):
        for _ in range(5):
            d=g.normal(size=3); d*=scale*2**k*2*PI*g.uniform(.55,1.1)/np.linalg.norm(d); o+=amp*np.sin(P[...,0]*d[0]+P[...,1]*d[1]+P[...,2]*d[2]+g.uniform(0,6.28)).astype(np.float32)
        tot+=amp*1.6; amp*=gain
    return o/tot
sm=lambda x: (lambda t:t*t*(3-2*t))(np.clip(x,0,1))
cyl=lambda s,a,r=RP: np.stack([s,r*np.cos(a),r*np.sin(a)],-1)
# kind: i = pipe enters a fitting (hub over the pipe upstream), o = leaves it (hub over the pipe downstream), c = coupling
# ---------------------------------------------------------------- where the fittings are:  s, kind, gap (m), tilt (m), purple 0..1
# kind: i = pipe enters a fitting (hub over the pipe upstream), o = leaves it (hub over the pipe downstream), c = coupling
JT=[(.800,'i',.0030,.0010,.55),(1.015,'o',.0030,-.0016,1.),(1.47,'c',.0032,.0008,.9),(1.940,'i',.0032,.0018,.55),(2.200,'o',.0030,.0010,1.),(2.62,'c',.0034,-.0014,.8),(2.925,'i',.0030,.0010,.9),(3.047,'o',.0032,-.0010,.7),
    (3.623,'i',.0030,.0014,.8),(3.768,'o',.0034,.0010,1.),(4.194,'i',.0030,-.0014,.75),(4.453,'o',.0032,.0012,.9),(4.80,'c',.0032,.0012,.6),(5.165,'i',.0034,.0012,.9),(5.385,'o',.0030,-.0010,.6),(5.69,'c',.0030,.0010,.9),(5.979,'i',.0032,.0016,.85),(6.238,'o',.0030,.0010,.5),
    (6.52,'c',.0032,-.0016,1.),(6.764,'i',.0032,.0010,.35),(6.964,'o',.0030,.0014,.8),(7.21,'c',.0030,.0010,.9),(7.440,'i',.0032,-.0012,.9),(7.576,'o',.0030,.0010,.45),(7.86,'c',.0032,.0012,.8)]
CLEAR=(2.62,3.768)                                                      # the clear length
JS=np.array([j[0] for j in JT]); END=8.205
_g=np.random.default_rng(11); OFF=_g.normal(size=(len(JT)+1,2))*.00042; OVA=.0003+.0006*_g.random(len(JT)+1); OVP=_g.uniform(0,PI,len(JT)+1); JP=_g.uniform(0,6.28,len(JT)); JR=_g.random(len(JT))
FIT=np.zeros(len(JT)+1)                                                  # 1 where the wall is a moulded fitting
for i,j in enumerate(JT):
    if j[1]=='i': FIT[i+1]=1
FIT[0]=1                                                                 # closet flange
DRIPS=[[(_g.uniform(0,6.28),_g.uniform(.0014,.0024),_g.uniform(.006,.028),_g.choice([-1,1]),_g.uniform(.0006,.0013)) for _ in range(_g.integers(3,7))] for _ in JT]  # cement runs: angle, half width, length, direction, height
def jpos(s,a): # signed distance to the nearest (slightly crooked) joint
    i=np.clip(np.searchsorted((JS[1:]+JS[:-1])/2,s),0,len(JS)-1); t=np.array([j[3] for j in JT])[i]; return s-JS[i]-t*np.cos(a-JP[i]),i
def wall(s,a): # inner radius of the plastic, with everything that is real relief
    P=cyl(s,a); p=np.searchsorted(JS,s); ca,sa=np.cos(a),np.sin(a); w=lambda A: np.interp(s,np.concatenate([[0],np.stack([JS-.002,JS+.002],1).ravel(),[99]]),np.repeat(A,2))
    r=RP+w(OFF[:,0])*ca+w(OFF[:,1])*sa+w(OVA)*np.cos(2*(a-OVP[p]))+w(FIT)*.0005+.00022*fbm(P,9,1,2)
    u,i=jpos(s,a); gap=np.array([j[2] for j in JT])[i]; cp=np.array([j[1]=='c' for j in JT])[i]; near=np.abs(u)<.045
    ang=np.stack([ca*1.,sa*1.,JR[i]*30],-1); fill=np.clip(.22+.55*fbm(ang,.45,2,3),0,.93); edge=.00045+.0003*fbm(ang,3.,3,2)
    groove=lambda c,g: sm((g/2-np.abs(u-c))/edge+.5)
    d=np.where(cp,np.maximum(groove(-.0042,gap*.6),groove(.0042,gap*.6)),groove(0,gap)); r=r+.0056*(1-fill)*d
    lump=np.clip(.35+.9*fbm(ang,1.1,4,3),0,1.5); ed=np.abs(np.abs(u)-np.where(cp,.0042+gap*.3,gap/2)-.0009); r=r-.0008*lump*np.exp(-(ed/.0010)**2)           # squeezed-out cement bead
    c=np.zeros_like(r)
    for k in np.unique(i[near]) if near.any() else []:
        m=near&(i==k); du,da=u[m],a[m]; ac=np.zeros(m.sum())
        for a0,hw,ln,sg,h in DRIPS[k]:
            x=((da-a0+PI)%(2*PI)-PI)*RP; v=du*sg; x=x+.0016*np.sin(v*260+a0*9); along=np.clip(v/ln,0,1); wd=hw*(.62+.6*along**3); q=np.sqrt((x/wd)**2+np.where(v>ln,((v-ln)/(wd*1.1))**2,0)); ac=np.maximum(ac,np.where(v>-.001,h*(.55+.6*along**4)*np.sqrt(np.clip(1-q*q,0,1)),0))
        c[m]=ac
    return r-c,c
RUNS=[[(_g.uniform(0,6.28),_g.uniform(.0012,.0042),_g.uniform(.004,.034)*(1 if q%3 else .5),1 if q%3 else -1) for q in range(_g.integers(5,12))] for _ in JT]            # primer runs: angle, half width, length, direction
def primer(s,a): # signed distance (m) into the purple stain, positive inside
    u,i=jpos(s,a); d=np.full_like(s,-.02); near=np.abs(u)<.06; jp=np.array([j[4] for j in JT]); g=np.array([j[2] for j in JT])
    for k in np.unique(i[near]) if near.any() else []:
        m=near&(i==k); v,b=u[m],a[m]; ang=np.stack([np.cos(b),np.sin(b),np.full(len(b),JR[k]*30)],-1); w=g[k]/2+.0002+.0055*jp[k]*np.clip(.35+.9*fbm(ang,.5,60+k,3),0,2); o=w-np.abs(v)
        for a0,hw,ln,sg in RUNS[k]:
            x=((b-a0+PI)%(2*PI)-PI)*RP; ln=ln*(.4+.8*jp[k]); t=np.clip(v*sg/ln,0,1); x=x+.0025*np.sin(v*140+a0*7)*t; o=np.maximum(o,hw*(.75+.5*t**4)*(.5+.6*jp[k])-np.hypot(x,v*sg-t*ln))
        d[m]=o
    return np.clip(d,-.02,.02)
def trans(s): # how much light the wall lets in along the run: hubs double it, fittings are thicker
    t=np.ones_like(s); b=lambda a,c,w=.006: 1/(1+np.exp(-np.clip((s-a)/w*2,-40,40)))-1/(1+np.exp(-np.clip((s-c)/w*2,-40,40)))
    for i,j in enumerate(JT):
        if j[1] in 'ic': t=t*(1-.66*b(j[0]-.044,j[0]))
        if j[1] in 'oc': t=t*(1-.66*b(j[0],j[0]+.044))
    for i in range(len(JT)):
        if FIT[i+1]: t=t*(1-.30*b(JS[i],JS[i+1]))
    return t*(1-.10*b(.60,.745))                                          # iron floor ring and wax round the flange
def grav(L,s,a): c,T,N,B=L.path.frame(s); return -(N[...,2]*np.cos(a)+B[...,2]*np.sin(a))       # 1 at the invert of a level pipe, -1 at the crown
def side(L,s,ang): # outside world: unit vector at 'ang' degrees from up towards the traveller's right
    C,T,N,B=[np.asarray(x) for x in L.path.frame(s)]; up=np.array([0,0,1.]); up=up-T*(up@T); up=N if np.linalg.norm(up)<.15 else up/np.linalg.norm(up); R=np.cross(T,up); t=math.radians(ang); return C,T,math.cos(t)*up+math.sin(t)*R,-math.sin(t)*up+math.cos(t)*R
def rows(s0,s1,ds,fine=()): # s stations, closer together near each joint
    s=[np.arange(s0,s1,ds),[s1]]
    for c,w,d in fine: s.append(np.arange(c-w,c+w,d))
    s=np.unique(np.round(np.concatenate(s),6)); s=s[(s>=s0)&(s<=s1)]; k=np.concatenate([[True],np.diff(s)>.00016]); return s[k]
def shell(K,L,name,s,na,rf,mat,extra=None,drop=None):
    a=np.arange(na)*2*PI/na; S,A=np.meshgrid(s,a,indexing='ij'); S,A=S.ravel(),A.ravel(); r=rf(S,A); at={}
    if isinstance(r,tuple): r,at['cem']=r[0],r[1]*1000
    at.update(s=S,ca=np.cos(A),sa=np.sin(A),inv=grav(L,S,A)); at.update(extra(S,A) if extra else {}); f=K.grid_faces(len(s),na,True)
    if drop is not None: q=cyl(S,A,1.)*np.stack([np.ones_like(r),r,r],-1); f=f[~drop(q)[f].all(1)]
    return K.mesh(name,L.path.world(np.stack([S,r*np.cos(A),r*np.sin(A)],1)),f,mat,attrs=at)
def flowvec(m,ks,kr): # texture space that follows the pipe: ks features per metre along it, kr around it, no seam
    x=m.math('MULTIPLY',(m.attr('s'),'Fac'),ks); y=m.math('MULTIPLY',(m.attr('ca'),'Fac'),kr*RP); z=m.math('MULTIPLY',(m.attr('sa'),'Fac'),kr*RP); return m.n('CombineXYZ',X=x,Y=y,Z=z)
def sstep(m,x,a,b,to0=0.,to1=1.): n=m.n('MapRange',dict(interpolation_type='SMOOTHSTEP',clamp=True)); [m.set(n.inputs[i],v) for i,v in enumerate((x,a,b,to0,to1))]; return n
def value(m,name): v=m.n('Value'); v.name=name; return v
def grey(m,x): return m.n('CombineColor',Red=x,Green=x,Blue=x)
def net(m,v,t): # two drifting ridge patterns multiplied into a caustic net, 0..1
    o=None
    for k,(sc,dx,dy) in enumerate(((1.,.6,.25),(1.45,-.5,.4))):
        w=m.n('VectorMath',dict(operation='ADD')); m.set(w.inputs[0],v); m.set(w.inputs[1],m.n('CombineXYZ',X=m.math('MULTIPLY',t,dx),Y=m.math('MULTIPLY',t,dy),Z=m.math('MULTIPLY',t,.21+k*.1))); c=m.noise(w,sc,1.,.4,.7); r=m.math('SUBTRACT',1.,m.math('MULTIPLY',m.math('ABSOLUTE',m.math('SUBTRACT',c,.5)),6.),clamp=True); o=r if o is None else m.math('MAXIMUM',m.math('MULTIPLY',o,r),m.math('MULTIPLY',m.math('POWER',m.math('MAXIMUM',o,r),5.),.6))
    return o
def cosine(m,nrm=None): # |cos| between the ray and the surface, the same from both sides
    g=m.n('NewGeometry'); d=m.n('VectorMath',dict(operation='DOT_PRODUCT')); m.set(d.inputs[0],(g,'Incoming')); m.set(d.inputs[1],nrm if nrm else (g,'Normal')); return m.math('MINIMUM',m.math('ABSOLUTE',(d,'Value')),1.)
def slab(m,c,r0=.044): # reflectance of a clear sheet, both faces counted
    r=m.math('MULTIPLY_ADD',m.math('POWER',m.math('SUBTRACT',1.,c),5.),1-r0,r0); return m.math('DIVIDE',m.math('MULTIPLY',r,2.),m.math('ADD',r,1.))
def purple(m,mid): # dried primer: ragged tongues from the joint, darker at the rim like any dried spill
    M=m.math; A=lambda n:(m.attr(n),'Fac'); d=M('ADD',A('prim'),M('MULTIPLY_ADD',mid,.0044,-.0022)); body=sstep(m,d,-.0004,.0012); rim=M('MULTIPLY',body,sstep(m,d,.0048,.0005)); return M('MULTIPLY',M('ADD',M('MULTIPLY',body,sstep(m,mid,.35,.7,.45,.85)),M('MULTIPLY',rim,.35)),sstep(m,A('jp'),.02,.2),clamp=True)
def clear_mat(K):
    """Clear PVC as one sheet: reflection of both faces, a faint tint, extrusion lines, scratches along the flow, dust and dried spots that flare against the sun."""
    m=K.Mat('clear pvc'); M=m.math; A=lambda n:(m.attr(n),'Fac'); pos=(m.n('NewGeometry'),'Position'); inv=A('inv'); n_mid=m.noise(pos,60,4,.6); soft=m.noise(pos,13,3,.5)
    die=m.noise(flowvec(m,1.6,240),1,3,.6); scr=m.noise(flowvec(m,2.4,2500),1,2,.5); scr2=m.noise(flowvec(m,9.,1500),1,2,.5,.8); wavy=m.noise(flowvec(m,22,70),1,2,.4); scr=M('MAXIMUM',sstep(m,scr,.63,.74),M('MULTIPLY',sstep(m,scr2,.68,.78),.8)); scr=M('MULTIPLY',scr,sstep(m,soft,.36,.62,.15,1.))
    vor=m.n('TexVoronoi',dict(feature='SMOOTH_F1'),Vector=pos,Scale=150.,Smoothness=.2,Randomness=1.); ring=M('MULTIPLY',sstep(m,(vor,'Distance'),.40,.33),sstep(m,(vor,'Distance'),.24,.33,.12,1.)); spots=M('MULTIPLY',ring,sstep(m,m.noise(pos,34,2,.5),.55,.66))     # dried drops leave rings
    h=M('ADD',M('ADD',M('MULTIPLY',die,.00010),M('MULTIPLY',wavy,.00022)),M('ADD',M('MULTIPLY',scr,-.00005),M('MULTIPLY',spots,.00003))); bp=m.bump(h,1.); c=cosine(m,bp); R=slab(m,c)
    pur=purple(m,n_mid); tint=m.mix(pur,(.945,.972,.978),(.40,.13,.66)); crack=sstep(m,M('ABSOLUTE',A('jd')),.0044,.0012); tint=m.mix(M('MULTIPLY',crack,.45),tint,(.52,.60,.66))
    tr=m.n('BsdfTransparent',Color=tint); gl=m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=M('MULTIPLY_ADD',n_mid,.05,.008),Normal=bp); x=m.n('MixShader'); m.set(x.inputs[0],R); m.set(x.inputs[1],tr); m.set(x.inputs[2],gl)
    # dust and scratches: mostly thrown forward, so they light up in front of the sun and vanish away from it
    veil=m.n('BsdfRefraction',Color=(1,1,1,1),Roughness=.52,IOR=1.28,Normal=bp); wh=m.n('BsdfTranslucent',Color=(.80,.82,.84,1)); df=m.n('BsdfDiffuse',Color=m.mix(pur,(.62,.64,.66),(.25,.08,.42))); d1=m.n('MixShader'); m.set(d1.inputs[0],.45); m.set(d1.inputs[1],wh); m.set(d1.inputs[2],df); d2=m.n('MixShader'); m.set(d2.inputs[0],.42); m.set(d2.inputs[1],veil); m.set(d2.inputs[2],d1)
    dirt=M('ADD',M('ADD',M('MULTIPLY',scr,.24),M('MULTIPLY',spots,.20)),M('ADD',M('MULTIPLY',sstep(m,soft,.40,.75),.035),M('ADD',M('MULTIPLY',crack,.45),M('ADD',M('MULTIPLY',pur,.16),M('MULTIPLY',sstep(m,inv,.02,.55),M('MULTIPLY_ADD',sstep(m,die,.42,.62),.24,.045))))),clamp=True); lp=m.n('LightPath'); y=m.n('MixShader'); m.set(y.inputs[0],M('MULTIPLY',dirt,M('SUBTRACT',1.,M('MULTIPLY',(lp,'Is Shadow Ray'),.6)))); m.set(y.inputs[1],x); m.set(y.inputs[2],d2); return thrift(m,y,m.n('BsdfTransparent',Color=(.90,.92,.93,1)),True)
def plain(K,name,col,rough=.6,scale=60,var=.35,bump=.0004,metal=0.):
    m=K.Mat(name); pos=(m.n('NewGeometry'),'Position'); n=m.noise(pos,scale,5,.62); c=m.mix(n,tuple(x*(1-var) for x in col),tuple(min(1,x*(1+var)) for x in col)); return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=rough,Metallic=metal,Normal=m.bump(n,bump)))
def dew_mat(K): # like K.drop_mat but lets bounced light through too, otherwise a drop in the shade hides a black patch of wall
    m=K.Mat('dew'); g=m.n('BsdfPrincipled',Base_Color=(1,1,1,1),Roughness=0.,IOR=1.333,Transmission_Weight=1.); lp=m.n('LightPath'); tr=m.n('BsdfTransparent',Color=(.96,.97,.97,1)); mx=m.n('MixShader'); m.set(mx.inputs[0],m.math('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(mx.inputs[1],g); m.set(mx.inputs[2],tr); return m.out(mx)
def droplets(K,L,name,s,a,r,rf,seed=0,nb=13,nr=5): # sessile and hanging drops with uneven outlines, sagging down the wall
    g=np.random.default_rng(seed); n=len(s); R=rf(s,a); R=R[0] if isinstance(R,tuple) else R; c,T,N,B=L.path.frame(s); n_=-(N*np.cos(a)[:,None]+B*np.sin(a)[:,None]); P=c-n_*R[:,None]; G=np.array([0,0,-1.]); d=G-n_*(n_@G)[:,None]; st=np.linalg.norm(d,axis=1); d=np.where(st[:,None]>.05,d/np.maximum(st,.05)[:,None],T); e=np.cross(n_,d); e/=np.linalg.norm(e,axis=1)[:,None]; hang=np.clip(-(n_@G)*-1,0,1)
    b=np.arange(nb)*2*PI/nb; q=np.linspace(0,1,nr)**.75; ph=g.uniform(0,6.28,(n,3)); am=g.uniform(.04,.17,(n,3)); o=1+sum(am[:,k:k+1]*np.cos((k+2)*b+ph[:,k:k+1]) for k in range(3))      # outline
    big=np.clip(r/.0028,0,1.2); lg=1+.9*st*big*g.random(n); x=q[None,:,None]*(o*np.cos(b))[:,None,:]; y=q[None,:,None]*(o*np.sin(b))[:,None,:]; h=np.sqrt(np.clip(1-q**2.6,0,1))[None,:,None]*(.50+.32*hang)[:,None,None]*(1+.22*np.cos(b)[None,None,:]*st[:,None,None]*q[None,:,None])
    x=np.where(x<0,x*(lg*1.25)[:,None,None],x*lg[:,None,None]*.95); V=P[:,None,None]+r[:,None,None,None]*(x[...,None]*d[:,None,None]+y[...,None]*e[:,None,None]+(h[...,None]*np.ones((1,1,nb,1))-.03)*n_[:,None,None]); f=K.grid_faces(nr,nb,True); F=(f[None]+(np.arange(n)*nr*nb)[:,None,None]).reshape(-1,4); return K.mesh(name,V.reshape(-1,3),F[:,::-1],_live['dew'])
def specks(K,L,name,s,a,r,rf): # the many small ones: spheres sunk a third into the wall, as a point cloud
    R=rf(s,a); R=R[0] if isinstance(R,tuple) else R; return K.points(name,L.path.world(cyl(s,a,1.)*np.stack([np.ones_like(R),R+r*.30,R+r*.30],-1)),r,_live['dew'])
def scatter(L,s0,s1,n,seed,wet=.05,clump=6.,crown=1.): # positions above the water line, in drifts rather than evenly
    g=np.random.default_rng(seed); s=g.uniform(s0,s1,n*3); a=g.uniform(0,2*PI,n*3); i=grav(L,s,a); k=.5+.9*fbm(cyl(s,a),clump,seed,3); ok=(i<wet)&(g.random(n*3)<np.clip(k,.04,1)); return s[ok][:n],a[ok][:n],g
def membrane(K,L,s,t,cam_s=-9.,r=None,amp=1.,bulge=.0055,thick=.0032,name=None,mat=None):
    """A trembling disc of clear water across the bore at s: a lens with the next world in it. Call it every frame with film time t (seconds); it replaces its
    last self and is gone (returns None) once cam_s has passed. r: radius (default: the bore), bulge: metres downstream, amp: strength of the ripples."""
    key='membrane '+(name or f'{s:.3f}'); o=_live.pop(key,None); K.remove(o) if o else None
    if cam_s>s-.0012: return None
    R=float(L.bore(s))+.0006 if r is None else r; na,nr=120,46; q=np.linspace(0,1,nr); a=np.arange(na)*2*PI/na; Q,A=np.meshgrid(q,a,indexing='ij'); k=R/.027                       # slower when larger, like any drum of water
    def f(t,ph): # travelling and standing ripples, held at the rim
        w=lambda n,m,om,p: np.cos(n*(A-p*.7)+p)*np.sin(PI*m*Q+p*2)*Q**min(n,2)*np.sin(om*t/k**1.2+p*5)
        return (.55*w(0,2.,9.,ph)+.42*w(2,3.,13.,1.+ph)+.34*w(3,4.,17.,2.1)+.26*w(5,5.,23.,.6+ph)+.20*w(7,7.,31.,3.3)+.16*np.cos(38*Q-26*t/k+ph)*Q)*(1-Q**6)
    z1=(bulge*(1+.10*math.sin(7*t))*(1-Q**2)+.00105*amp*f(t,0.))*k; z0=(bulge*.35*(1-Q**2)-.00085*amp*f(t+.13,1.7)-thick*(.55+.45*Q**2))*k
    V=[np.stack([np.full(Q.shape,s)+z,R*Q*np.cos(A),R*Q*np.sin(A)],-1).reshape(-1,3) for z in (z0,z1)]; F=K.grid_faces(nr,na,True); n=len(V[0]); e=(nr-1)*na; i=np.arange(na); rim=np.stack([e+i,e+(i+1)%na,n+e+(i+1)%na,n+e+i],-1)
    o=K.mesh(key,L.path.world(np.concatenate(V)),np.concatenate([F,F[:,::-1]+n,rim[:,::-1]]),mat or K.WATER); _live[key]=o; return o
def ring(K,L,name,s0,s1,mat,ri=.0575,ro=.0640,na=128): # the hub of a fitting: a rounded collar round the pipe
    e=.0016; p=[(s0+e,ri),(s0,ri+e),(s0,ro-e),(s0+e,ro)]+[(x,ro) for x in np.linspace(s0+.006,s1-.006,5)]+[(s1-e,ro),(s1,ro-e),(s1,ri+e),(s1-e,ri)]+[(x,ri) for x in np.linspace(s1-.006,s0+.006,5)]; a=np.arange(na)*2*PI/na; q=np.array([[s,r*np.cos(x),r*np.sin(x)] for s,r in p for x in a]); f=K.grid_faces(len(p),na,True); i=np.arange(na); l=(len(p)-1)*na; f=np.concatenate([f,np.stack([l+i,l+(i+1)%na,(i+1)%na,i],-1)]); A=np.tile(a,len(p)); u,_=jpos(q[:,0],A)
    return K.mesh(name,L.path.world(q),f,mat,attrs=dict(s=q[:,0],ca=np.cos(A),sa=np.sin(A),inv=grav(L,q[:,0],A),jd=np.full(len(q),.1),jp=np.zeros(len(q)),prim=np.full(len(q),-.02),tr=np.ones(len(q))))
def branch(K,L,mat):
    D=L.BDIR; R=L.BR; e1=np.cross(D,[1,0,0]); e1/=np.linalg.norm(e1); e2=np.cross(D,e1); na=176; f=np.arange(na)*2*PI/na; ring=np.cos(f)[:,None]*e1+np.sin(f)[:,None]*e2
    def hit(rho): # where a cylinder of radius rho round the branch axis meets the main bore
        o=ring*rho; a=D[1]**2+D[2]**2; b=2*(o[:,1]*D[1]+o[:,2]*D[2]); c=o[:,1]**2+o[:,2]**2-(RP+.0006)**2; return (-b+np.sqrt(np.maximum(b*b-4*a*c,0)))/(2*a)
    fl=.0042; A=ring*(R+fl)+D*hit(R+fl)[:,None]; tc=hit(R); Cc=ring*R+D*tc[:,None]; Bb=ring*R+D*(tc+fl*1.3)[:,None]; u=np.linspace(0,1,9)[:,None,None]; bez=(1-u)**2*A+2*u*(1-u)*Cc+u*u*Bb
    t1=np.unique(np.concatenate([np.linspace(0,1,150)[1:]**1.3,.115+np.linspace(-.012,.012,40)])); T=(tc+fl*1.3)[None,:]*(1-t1[:,None])+.95*t1[:,None]; jt=T-.16; rad=R+.0003*fbm(ring[None]*.05+D*T[...,None],20,8,2)+.0045*sm((.0021-np.abs(jt))/.0005+.5); tube=ring[None]*rad[...,None]+D*T[...,None]; Q=np.concatenate([bez,tube]).reshape(-1,3); Tt=np.concatenate([np.repeat(tc[None],9,0),T]).ravel(); F=np.tile(f,len(bez)+len(tube)); Q[:,0]+=L.WYE
    c,Tx,N,Bn=L.path.frame(np.array([L.WYE])); rw=(N[0,2]*np.tile(ring[:,1],len(Q)//na)+Bn[0,2]*np.tile(ring[:,2],len(Q)//na)+Tx[0,2]*np.tile(ring[:,0],len(Q)//na)); at=dict(s=20+Tt,ca=np.cos(F)*.6,sa=np.sin(F)*.6,inv=-rw,jd=np.clip(Tt-.16,-.2,.2),jr=np.full(len(Q),.37),jp=np.full(len(Q),.9),prim=.0045+.004*np.sin(F*3+1)*np.sin(F*7)-np.abs(Tt-.16),tr=np.full(len(Q),.8),fit=(Tt<.16)*1.,seam=np.full(len(Q),1.),cem=np.zeros(len(Q)),wax=np.zeros(len(Q)))
    K.mesh('branch',L.path.world(Q),K.grid_faces(len(Q)//na,na,True)[:,::-1],mat,attrs=at)
    def cut(q): p=q-np.array([L.WYE,0,0]); t=p@D; return (t>0)&(np.sqrt(np.maximum((p*p).sum(1)-t*t,0))<R+fl-.0006)
    W=lambda q: L.path.world((np.asarray(q,float)+np.array([L.WYE,0,0]))[None])[0]
    return cut,D,R,W,e1,e2
def trickle(K,L,t): # the shower's own stream above the simulated part: a lively crescent in the bottom of the branch
    D=L.BDIR; R=L.BR; up=L._u; e=np.array([0,*up]); e=e-D*(e@D); e/=np.linalg.norm(e); x=np.cross(D,e); n,m=170,30; T,X=np.meshgrid(np.linspace(.070,.9,n),np.linspace(-1,1,m),indexing='ij'); lv=-.0125; hw=math.sqrt(R*R-lv*lv)+.0008; P=np.stack([T.ravel()*1.+t*1.05,X.ravel()*hw,np.full(n*m,t*.35)],1); h=lv+.0011*fbm(P*np.array([.55,1,1]),55,21,3)+.0007*fbm(P,170,22,2)+.0011*np.abs(X.ravel())**6
    q=np.outer(T.ravel(),D)+np.outer(X.ravel()*hw,x)+np.outer(h,e); q[:,0]+=L.WYE; return L.path.world(q),K.grid_faces(n,m)
def suds(K,L,D,R,wallr,mat): # heaps of lather clinging round the junction: fine white cells packed deep, a skin of larger clear ones on top
    g=np.random.default_rng(5); a0=math.atan2(D[2],D[1]); edge=lambda s,a: (lambda p: np.sqrt(np.maximum((p*p).sum(1)-(p@D)**2,0)))(cyl(s,a,RP)-np.array([L.WYE,0,0])); H=[]
    for _ in range(900): # heap centres: on the lip of the hole, along the water line below and downstream of it, some strays high on the wall
        k=g.random(); s=L.WYE-.051+(g.normal(0,.045) if k<.5 else g.uniform(-.06,.20)); a=a0+(g.normal(0,.75) if k<.5 else g.normal(0,1.5)); e=edge(np.array([s]),np.array([a]))[0]; h=-grav(L,np.array([s]),np.array([a]))[0]
        if e<R+.004 or (k<.5 and e>R+.013) or (.5<=k<.93 and abs(h+.28)>.14) or h<-.45: continue
        q=cyl(s,a,RP); 
        if any(np.linalg.norm(q-o[0])<.55*(o[3]+.004) for o in H): continue
        H.append((q,s,a,g.uniform(.004,.0125)*(1 if k<.93 else .5)))
        if len(H)>=46: break
    P=[];r=[];big=[];rb=[]
    for q,s,a,w in H:
        n=int(1500*(w/.010)**2); x=g.normal(0,.46,(n,2)); d=np.hypot(*x.T); ok=d<1.15; x,d=x[ok]*w*np.array([1.5,1.]),d[ok]; top=w*.50*np.sqrt(np.clip(1.2-d**2,0,1))*(.75+.35*np.sin(x[:,0]*900+a)*np.cos(x[:,1]*800)); z=top*g.random(len(d))**.45; rr=np.exp(g.normal(math.log(.00042),.30,len(d))); si,ai=s+x[:,0],a+x[:,1]/RP; keep=edge(si,ai)>R+.0030; P.append(np.stack([si,ai,z],1)[keep]); r.append(rr[keep])
        m=int(46*(w/.010)**2)+2; x=g.normal(0,.60,(m,2)); d=np.hypot(*x.T); x=x*w*np.array([1.5,1.]); rr=np.clip(np.exp(g.normal(math.log(.0011),.50,m)),.0006,.0040); z=w*.50*np.sqrt(np.clip(1.1-d**2,0,1))+rr*.2; si,ai=s+x[:,0],a+x[:,1]/RP; keep=edge(si,ai)>R+.0035; big.append(np.stack([si,ai,z],1)[keep]); rb.append(rr[keep])
    def put(name,P,r,mt): P=np.concatenate(P); r=np.concatenate(r); W=wallr(P[:,0],P[:,1])[0]-P[:,2]; K.points(name,L.path.world(cyl(P[:,0],P[:,1],1.)*np.stack([np.ones(len(W)),W,W],-1)),r,mt); print(name,len(P))
    m=K.Mat('lather'); lw=m.n('LayerWeight',Blend=.35); p=m.n('BsdfPrincipled',Base_Color=(.86,.88,.88,1),Roughness=.16,IOR=1.33); t=m.n('BsdfTransparent',Color=(1,1,1,1)); tl=m.n('BsdfTranslucent',Color=(.84,.87,.87,1)); a=m.n('MixShader'); m.set(a.inputs[0],.45); m.set(a.inputs[1],p); m.set(a.inputs[2],tl); em=m.n('Emission',Color=(.70,.88,1.,1),Strength=m.math('MULTIPLY_ADD',(lw,'Facing'),-.10,.16)); ad=m.n('AddShader'); m.set(ad.inputs[0],a); m.set(ad.inputs[1],em); a=ad; lp=m.n('LightPath'); pas=m.math('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray')); f=m.math('MULTIPLY',m.math('MULTIPLY_ADD',(lw,'Facing'),.45,.42),m.math('SUBTRACT',1.,pas)); x=m.n('MixShader'); m.set(x.inputs[0],f); m.set(x.inputs[1],t); m.set(x.inputs[2],a); m.out(x)
    put('lather',P,r,m.m); put('suds',big,rb,mat)
def box(K,L,s,ang,gap,along,across,deep,mat,skew=0.,shift=0.,name='joist'): # beam lying across the pipe on the side 'ang', gap metres off its outer wall
    C,T,D,X=side(L,s,ang); k=math.radians(skew); T2=T*math.cos(k)+X*math.sin(k); X2=X*math.cos(k)-T*math.sin(k); c=C+D*(.0575+gap+deep/2)+X*shift; g=np.array([[x,y,z] for x in(-.5,.5) for y in(-.5,.5) for z in(-.5,.5)]); V=c+g[:,0:1]*along*T2+g[:,1:2]*across*X2+g[:,2:3]*deep*D; return K.mesh(name,V,[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]],mat,smooth=False)
def china_r(s,a): P=cyl(s,a,.027); return .0271+.00055*fbm(P,34,41,3)+.00018*fbm(P,150,42,2)-.0007*np.exp(-(((a-PI/2+PI)%(2*PI)-PI)*.027/.0011)**2)*(.6+.4*np.sin(s*60))-.0006*np.exp(-(((a+PI/2+PI)%(2*PI)-PI)*.027/.0014)**2)+.0010*np.exp(-((s-.335)/.004)**2)-.0007*np.exp(-((s-.342)/.003)**2)
# ================================================================ materials of the final version
def thrift(m,full,plain,shadow=False): # full shader for camera, mirror and refracted rays, the plain one for light that has already been scattered
    lp=m.n('LightPath'); f=(lp,'Is Diffuse Ray'); f=m.math('MAXIMUM',f,(lp,'Is Shadow Ray')) if shadow else f; x=m.n('MixShader'); m.set(x.inputs[0],f); m.set(x.inputs[1],full); m.set(x.inputs[2],plain); return m.out(x)
_live={}
def pvc_mat(K):
    """White PVC, 6 mm, wet. Light arrives through the wall (translucent) and is thrown about inside; primer shows violet from both sides."""
    m=K.Mat('white pvc'); M=m.math; A=lambda n:(m.attr(n),'Fac'); pos=(m.n('NewGeometry'),'Position'); inv=A('inv'); soft=m.noise(pos,14,3,.5); mid=m.noise(pos,60,4,.6); fine=m.noise(pos,420,3,.6)
    streak=M('MULTIPLY_ADD',m.noise(flowvec(m,7,85),1,5,.62,.9),.62,M('MULTIPLY',mid,.38)); comb=m.noise(flowvec(m,2.6,520),1,3,.6)
    col=m.mix(soft,(.25,.255,.26),(.33,.33,.33)); pur=purple(m,mid); pc=m.mix(pur,(1,1,1),(.36,.075,.70)); col=m.mix(1.,col,pc,'MULTIPLY')
    crack=sstep(m,M('ABSOLUTE',A('jd')),.0040,.0013); col=m.mix(M('MULTIPLY',crack,.7),col,(.16,.13,.17))
    # the faintest mineral tide line and long pale runs: clean pipe, but a used one
    h=M('ADD',M('MULTIPLY_ADD',streak,.20,-.10),M('SUBTRACT',M('MULTIPLY_ADD',mid,.14,-.07),inv)); tide=M('POWER',2.718,M('MULTIPLY',M('POWER',M('DIVIDE',M('SUBTRACT',h,.03),.045),2.),-1.)); col=m.mix(M('MULTIPLY',tide,.26),col,(.30,.33,.33)); runs=M('MULTIPLY',sstep(m,comb,.56,.70),sstep(m,soft,.42,.62)); col=m.mix(M('MULTIPLY',runs,.22),col,(.36,.40,.42))
    # light through the wall: cloudy thickness, less at the hubs, violet through primer
    cloud=sstep(m,m.noise(pos,24,3,.5),.3,.7,.78,1.12); lines=M('MULTIPLY_ADD',comb,.36,.82); tm=M('MULTIPLY',M('MULTIPLY',A('tr'),cloud),lines); tc=m.mix(1.,(.60,.59,.57),pc,'MULTIPLY'); tc=m.mix(M('MULTIPLY',crack,.75),tc,(.05,.035,.06)); tc=m.mix(1.,tc,grey(m,tm),'MULTIPLY'); wm=sstep(m,M('ADD',A('wax'),M('MULTIPLY_ADD',mid,.8,-.4)),.45,.6); col=m.mix(wm,col,(.62,.48,.28)); tc=m.mix(wm,tc,(.50,.36,.18))
    # light thrown up by the running water
    ck=value(m,'clock'); nt=net(m,flowvec(m,30,56),ck); dn=M('MULTIPLY_ADD',M('MULTIPLY',nt,sstep(m,inv,.45,-.25,.0,1.)),.30,.92); low=sstep(m,inv,.15,.55); dn=M('MULTIPLY',dn,M('MULTIPLY_ADD',M('MULTIPLY',nt,low),.9,M('MULTIPLY_ADD',low,-.18,1.))); col=m.mix(1.,col,grey(m,dn),'MULTIPLY'); tc=m.mix(1.,tc,grey(m,dn),'MULTIPLY')
    # wet film with real edges, scratches down the ride line
    wn=M('ADD',M('MULTIPLY',m.noise(flowvec(m,16,60),1,4,.6,.6),.7),M('MULTIPLY',mid,.3)); film=M('MAXIMUM',sstep(m,wn,.475,.505),sstep(m,h,.12,-.08)); rough=m.mix(film,m.mix(fine,(.14,)*3,(.32,)*3),m.mix(mid,(.02,)*3,(.075,)*3)); rough=m.mix(crack,rough,(.35,)*3)
    scr=m.noise(flowvec(m,2.,2600),1,2,.5); scr=M('MULTIPLY',sstep(m,scr,.58,.72),sstep(m,inv,-.35,.5)); peel=m.noise(flowvec(m,34,95),1,3,.5,.6); riv=m.noise(flowvec(m,5.,230),1,3,.55,.7); riv=sstep(m,riv,.53,.63)
    hgt=M('ADD',M('ADD',M('MULTIPLY',film,.00022),M('MULTIPLY',scr,-.00012)),M('ADD',M('MULTIPLY',peel,.00065),M('ADD',M('MULTIPLY',riv,.00045),M('MULTIPLY',fine,.00001)))); bp=m.bump(hgt,1.); col=m.mix(M('MULTIPLY',scr,.35),col,(.80,.80,.80))
    p=m.n('BsdfPrincipled',Base_Color=col,Roughness=rough,IOR=1.50,Normal=bp); t=m.n('BsdfTranslucent',Color=tc); ad=m.n('AddShader'); m.set(ad.inputs[0],p); m.set(ad.inputs[1],t); a2=m.n('AddShader'); m.set(a2.inputs[0],m.n('BsdfDiffuse',Color=(.29,.293,.293,1))); tt=M('MULTIPLY',A('tr'),.56); m.set(a2.inputs[1],m.n('BsdfTranslucent',Color=grey(m,tt))); return thrift(m,ad,a2)
def china_mat(K):
    """Glazed vitreous china: white body, wet glass on top, and where one looks along it a breath of pearl (a real thin-film lustre, only at grazing angles)."""
    m=K.Mat('china'); M=m.math; A=lambda n:(m.attr(n),'Fac'); pos=(m.n('NewGeometry'),'Position'); inv=A('inv'); soft=m.noise(pos,38,4,.55); mid=m.noise(pos,170,4,.6); big=m.noise(flowvec(m,22,52),1.,4,.55,1.2)
    streak=m.noise(flowvec(m,17,75),1,5,.65,1.); col=m.mix(soft,(.70,.695,.68),(.80,.795,.78)); col=m.mix(M('MULTIPLY',sstep(m,streak,.52,.70),.20),col,(.52,.54,.55)); col=m.mix(M('MULTIPLY',sstep(m,A('s'),.7000,.7045),.55),col,(.50,.40,.28))
    ck=value(m,'clock'); nt=net(m,flowvec(m,26,44),ck); g=M('MULTIPLY_ADD',M('MULTIPLY',nt,sstep(m,A('s'),.34,.02)),.55,.86); col=m.mix(1.,col,grey(m,g),'MULTIPLY')
    peel=m.noise(pos,95,2,.4); pits=sstep(m,m.noise(pos,900,2,.5),.72,.80); bp=m.bump(M('ADD',M('MULTIPLY',peel,.00030),M('ADD',M('MULTIPLY',pits,-.00010),M('MULTIPLY',big,.00045))),1.); c=cosine(m,bp)
    ct=M('SQRT',M('SUBTRACT',1.,M('MULTIPLY',M('SUBTRACT',1.,M('MULTIPLY',c,c)),.42))); ph=M('MULTIPLY',M('MULTIPLY',M('ADD',250.,M('ADD',M('MULTIPLY',big,430.),M('MULTIPLY',mid,60.))),ct),4*PI*1.55); v=m.n('VectorMath',dict(operation='SCALE')); m.set(v.inputs[0],(1/650,1/545,1/450)); m.set(v.inputs['Scale'],ph); k=m.n('VectorMath',dict(operation='COSINE')); m.set(k.inputs[0],v); ir=m.n('VectorMath',dict(operation='MULTIPLY_ADD')); m.set(ir.inputs[0],k); m.set(ir.inputs[1],(-.34,-.34,-.34)); m.set(ir.inputs[2],(.66,.66,.66))
    p=m.n('BsdfPrincipled',Base_Color=col,Roughness=m.mix(mid,(.018,)*3,(.045,)*3),IOR=1.54,Normal=bp); lus=m.n('BsdfGlossy',Color=ir,Roughness=.15,Normal=bp); x=m.n('MixShader'); m.set(x.inputs[0],M('MULTIPLY',M('POWER',M('SUBTRACT',1.,c),2.),.27)); m.set(x.inputs[1],p); m.set(x.inputs[2],lus); return thrift(m,x,m.n('BsdfDiffuse',Color=(.72,.72,.71,1)))
def film_mat(K): # soap film: a clear skin whose reflection runs through the interference colours, thinner towards the top, bright at the rim
    m=K.Mat('soap film'); M=m.math; g=m.n('NewGeometry'); pos=(g,'Position'); c=cosine(m); z=m.n('SeparateXYZ',Vector=(g,'Normal')); ck=value(m,'clock'); w=m.n('VectorMath',dict(operation='ADD')); m.set(w.inputs[0],pos); m.set(w.inputs[1],m.n('CombineXYZ',X=M('MULTIPLY',ck,.004),Y=M('MULTIPLY',ck,-.003),Z=M('MULTIPLY',ck,.005))); sw=m.noise(w,150,3,.55,2.2)
    d=M('ADD',M('MULTIPLY_ADD',(z,'Z'),-170.,330.),M('MULTIPLY',sw,520.)); ct=M('SQRT',M('SUBTRACT',1.,M('MULTIPLY',M('SUBTRACT',1.,M('MULTIPLY',c,c)),.565))); ph=M('MULTIPLY',M('MULTIPLY',d,ct),4*PI*1.33); v=m.n('VectorMath',dict(operation='SCALE')); m.set(v.inputs[0],(1/650,1/545,1/450)); m.set(v.inputs['Scale'],ph); k=m.n('VectorMath',dict(operation='COSINE')); m.set(k.inputs[0],v); ir=m.n('VectorMath',dict(operation='MULTIPLY_ADD')); m.set(ir.inputs[0],k); m.set(ir.inputs[1],(-.5,-.5,-.5)); m.set(ir.inputs[2],(.52,.52,.52))
    R=M('MULTIPLY_ADD',M('POWER',M('SUBTRACT',1.,c),2.6),.78,.20); t=m.n('BsdfTransparent',Color=(.985,.99,.995,1)); gl=m.n('BsdfGlossy',Color=ir,Roughness=.02); tl=m.n('BsdfTranslucent',Color=ir); a=m.n('MixShader'); m.set(a.inputs[0],.30); m.set(a.inputs[1],gl); m.set(a.inputs[2],tl); x=m.n('MixShader'); m.set(x.inputs[0],R); m.set(x.inputs[1],t); m.set(x.inputs[2],a)
    lp=m.n('LightPath'); y=m.n('MixShader'); m.set(y.inputs[0],M('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(y.inputs[1],x); m.set(y.inputs[2],m.n('BsdfTransparent',Color=(.95,.96,.97,1))); return m.out(y)
# ================================================================ the plumbing seen from outside
def group(K,name): # light linking wants collections; objects also live in the scene
    import bpy; c=bpy.data.collections.new(name); return c
def only(o,rec,blk): o.light_linking.receiver_collection=rec; o.light_linking.blocker_collection=blk
def unseen(o): # there for the light only
    for k in ('camera','glossy','transmission')+(() if o.type=='LIGHT' else ('diffuse',)): setattr(o,'visible_'+k,False)
    return o
def ghost(o): o.visible_shadow=False; o.visible_diffuse=False; return o                       # there for the eye only
GOLD=(1.,.36,.040); SUNW=(1.,.43,.060); APRI=(1.,.42,.15); EMBER=(1.,.155,.012); ROSE=(1.,.10,.16); SKYB=(.05,.17,1.); VIOL=(.16,.07,1.); TEAL=(.004,.60,.62); BLUE=(.015,.12,1.); WARM=(1.,.40,.075)
KS,KF=1.15,.36                                                           # how strong the lamps and the sky fills outside the plastic are
def real(c): # keep every lamp believable: low sun and tungsten are warm, shade is dusk skylight, the laundry has a fluorescent tube
    m=max(c); r,g,b=(x/m for x in c)
    if b>=.999: return (.30*m,.54*m,m)
    if g>=.999: return (.80*m*.34,.80*m,.80*m*.80)
    return (m,m*max(.74,g),m*max(.46,min(b,.6)))
def lamps(K,L,rec,blk):
    """The colour journey. Every lamp lights the plastic from outside; gate() is the row of joists or boards between it and the pipe."""
    import bpy; dark=plain(K,'mask',(.02,.02,.02)); g_=lambda o:(blk.objects.link(o),unseen(o))[1]; reg=_live['lamps']=[]
    def spot(s,ang,dist,E,col,lead=0.,cone=40,soft=.03,aim=0.):
        C,T,D,X=side(L,s,ang); p=C+D*dist+T*lead; d=math.hypot(dist,lead); o=K.light('SPOT',p,C+T*aim,KS*E*4*PI*d*d,real(col),soft,spot=cone,blend=.35,name='pipe lamp'); only(o,rec,blk); unseen(o); reg.append((s,o)); return o
    def fill(s,ang,dist,E,col,w,l,lead=0.): C,T,D,X=side(L,s,ang); p=C+D*dist+T*lead; d=math.hypot(dist,lead); o=K.light('AREA',p,C,KF*E*PI*d*d,real(col),w,l,name='pipe fill'); only(o,rec,blk); unseen(o); reg.append((s,o)); return o
    def gate(ang,skew,*edges,r=.080,ends=.26,span=1.95,wav=.004): # a mask bent round the pipe that leaves the listed openings
        m=float(np.mean(edges)); C,T,D,X=side(L,m,ang); F0=[np.asarray(x) for x in L.path.frame(m)]; a0=math.atan2(D@F0[3],D@F0[2]); sg=np.sign(np.cross(F0[2]*math.cos(a0)+F0[3]*math.sin(a0),F0[2]*-math.sin(a0)+F0[3]*math.cos(a0))@T); k=math.tan(math.radians(skew)); e=[edges[0][0]-ends]+[x for q in edges for x in q]+[edges[-1][1]+ends]; d=np.linspace(-span,span,41)
        for s0,s1 in zip(e[0::2],e[1::2]): q,A=np.meshgrid(np.linspace(s0,s1,max(2,int((s1-s0)/.02))),d,indexing='ij'); g_(K.mesh('mask',L.path.world(cyl((np.minimum(q,8.235)+k*r*np.sin(A)*sg+wav*np.sin(A*7+s0*90)).ravel(),(A+a0).ravel(),r)),K.grid_faces(len(q),41),dark))
    def line(P,r=.004): # wire or thin copper lying near the pipe: P = (s, side angle, gap)
        P=np.asarray(P,float); u=np.linspace(0,1,60); s,an,gp=[np.interp(u,np.linspace(0,1,len(P)),P[:,i]) for i in range(3)]; C=np.array([(lambda q:q[0]+q[2]*(.058+gp[i]))(side(L,s[i],an[i])) for i in range(60)]); g_(bar(K,'shadow line',C,r,dark))
    def strap(s,w=.02): a=np.linspace(0,2*PI,65); S=np.array([s-w/2,s+w/2]); A,Q=np.meshgrid(a,S,indexing='ij'); g_(K.mesh('strap',L.path.world(cyl(Q.ravel(),A.ravel(),.0590)),K.grid_faces(65,2),dark))
    _live['gate']=gate
    # 1 under the toilet: a work lamp below the first bend. Its amber glow is what rises into the trapway
    spot(.90,178,.55,85,(1.,.52,.18),lead=.02,cone=40,soft=.03); gate(178,0,(.72,.80),(.825,.875),(.90,1.03)); fill(.84,45,.5,15.,(.16,.10,1.),.34,.14); fill(.86,-80,.5,15.,(.08,.16,1.),.34,.14)
    # 2 first straight, evening sun from the right between joists; sky in the shade
    spot(1.36,74,1.5,15,SUNW,lead=.80,cone=30,soft=.020); gate(74,16,(1.10,1.15),(1.185,1.235),(1.285,1.375),(1.415,1.455),(1.50,1.60),(1.645,1.70),(1.76,1.85),ends=.30); fill(1.40,-85,.55,4.6,(.08,.11,1.),.60,.18); line([(1.27,20,.03),(1.31,70,.012),(1.35,130,.03)],.0075); line([(1.12,95,.02),(1.45,72,.03),(1.62,88,.012),(1.88,60,.02)],.0028); strap(1.245); strap(1.72)
    spot(2.06,115,.9,15,GOLD,lead=.25,cone=17,soft=.03); gate(115,-8,(1.985,2.05),(2.08,2.14),ends=.13); fill(2.05,-60,.5,3.0,VIOL,.18,.14)
    # 3 the run up to the clear length: rings of gold, violet dusk above
    spot(2.42,62,1.3,12.5,GOLD,lead=.75,cone=22,soft=.018); gate(62,18,(2.235,2.275),(2.31,2.35),(2.385,2.43),(2.47,2.51),(2.55,2.575),ends=.10); fill(2.42,-70,.5,2.2,VIOL,.36,.14); strap(2.40)
    spot(2.645,75,.8,20,(1.,.42,.12),lead=.5,cone=11,soft=.03); fill(2.645,-90,.5,3.5,VIOL,.12,.12)
    fill(2.80,180,.5,15,(.05,.34,1.),.40,.12); fill(3.36,180,.5,28,(.04,.40,1.),.62,.12); spot(2.86,80,.9,20,GOLD,lead=.5,cone=26,soft=.02); spot(3.36,-88,.9,20,SUNW,lead=.4,cone=34,soft=.02); gate(-88,0,(3.10,3.17),(3.23,3.32),(3.37,3.41),(3.47,3.58),ends=.04)
    # 5 low run beside the water heater
    spot(3.98,-78,.9,17,EMBER,lead=.45,cone=24,soft=.022); gate(-78,20,(3.80,3.85),(3.885,3.96),(4.00,4.055),(4.10,4.15),ends=.10); fill(3.98,85,.5,1.6,(1.,.045,.05),.36,.14); strap(3.98)
    spot(4.32,150,.8,5.5,(1.,.27,.025),lead=.15,cone=17,soft=.03); gate(150,0,(4.25,4.31),(4.345,4.40),ends=.08); fill(4.32,-20,.5,1.6,(1.,.05,.12),.14,.14)
    # 6 clamp lamp close to the pipe: hard shadows, copper crossing
    spot(4.72,108,.34,11,(1.,.25,.018),lead=.10,cone=74,soft=.012); gate(108,12,(4.50,4.545),(4.575,4.665),(4.695,4.775),(4.82,4.90),(4.935,4.975),ends=.05); line([(4.56,60,.02),(4.62,105,.010),(4.70,170,.02)],.0080); line([(4.74,60,.03),(4.78,110,.02),(4.80,170,.03)],.0080); strap(4.93); fill(4.72,-75,.5,1.8,(.45,.05,.9),.34,.14)
    # 7 laundry corner and the shower branch
    spot(5.06,-60,.7,9,TEAL,lead=.30,cone=17,soft=.03); gate(-60,-14,(5.01,5.05),(5.09,5.14),ends=.06); fill(5.20,-150,.30,6.5,(1.,.13,.10),.26,.2); fill(5.18,100,.30,4.,(1.,.08,.20),.24,.2)
    spot(5.68,-66,1.0,10,(.005,.70,.50),lead=.45,cone=25,soft=.02); gate(-66,14,(5.45,5.50),(5.535,5.585),(5.62,5.67),(5.72,5.79),(5.83,5.87),(5.905,5.94),ends=.07); fill(5.70,100,.5,2.0,(.04,.40,1.),.42,.14); strap(5.55); strap(5.84); line([(5.6,-100,.02),(5.72,-60,.014),(5.9,-85,.03)],.0028)
    spot(6.11,120,.8,9,TEAL,lead=.2,cone=17,soft=.03); gate(120,0,(6.03,6.08),(6.12,6.17),ends=.10); fill(6.1,-40,.5,1.5,BLUE,.14,.14)
    # 8 lower straight: teal runs into blue
    spot(6.48,-80,1.2,13,(.005,.36,1.),lead=.70,cone=23,soft=.018); gate(-80,-16,(6.27,6.31),(6.345,6.39),(6.425,6.475),(6.51,6.55),(6.585,6.62),(6.65,6.68),(6.71,6.73),ends=.05); fill(6.48,95,.5,1.4,VIOL,.42,.14); strap(6.38); strap(6.65)
    # 9 second plunge and the dark last stretch: deep blue
    spot(6.87,30,.8,8,BLUE,lead=.2,cone=16,soft=.03); gate(30,0,(6.80,6.85),(6.89,6.93),ends=.05); spot(7.18,42,.9,11,BLUE,lead=.40,cone=23,soft=.022); gate(42,-12,(7.00,7.04),(7.09,7.14),(7.19,7.25),(7.30,7.34),(7.39,7.42),ends=.04); fill(7.18,-140,.5,.9,VIOL,.36,.14)
    spot(7.52,-150,.7,7,(.04,.24,1.),lead=.1,cone=14,soft=.03); gate(-150,0,(7.47,7.51),(7.545,7.57),ends=.02); spot(7.85,-68,1.0,8,BLUE,lead=.45,cone=22,soft=.022); gate(-68,15,(7.64,7.68),(7.76,7.79),(7.90,7.925),(8.03,8.045),ends=.05); fill(7.75,95,.5,.35,(.05,.12,1.),.36,.12)
def bar(K,name,C,r,mat,n=10,**kw): # round tube along a polyline
    C=np.asarray(C,float); T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-12; N=np.zeros_like(C); u=np.cross(T[0],[.31,.52,.79]); u/=np.linalg.norm(u)
    for i in range(len(C)): u=u-T[i]*(u@T[i]); u/=np.linalg.norm(u); N[i]=u
    B=np.cross(T,N); b=np.arange(n)*2*PI/n; V=C[:,None]+np.reshape(r,(-1,1,1))*(np.cos(b)[None,:,None]*N[:,None]+np.sin(b)[None,:,None]*B[:,None]); return K.mesh(name,V.reshape(-1,3),K.grid_faces(len(C),n,True),mat,**kw)
def bend(P,r=.03,n=8): # polyline with rounded corners
    P=np.asarray(P,float); o=[P[0]]
    for a,b,c in zip(P[:-2],P[1:-1],P[2:]):
        u=(a-b)/np.linalg.norm(a-b); v=(c-b)/np.linalg.norm(c-b); t=np.linspace(0,1,n)[:,None]; p,q=b+u*r,b+v*r; o+=list((1-t)**2*p+2*t*(1-t)*b+t*t*q)
    return np.array(o+[P[-1]])
# ================================================================ the basement at sunset
SUNDIR=np.array([-1.,-.085,-.285]); SUNDIR/=np.linalg.norm(SUNDIR); FLOOR=-2.62; JB=-.404; WX=3.05
class Set:
    """Collects boxes and lathed parts per material, one mesh each."""
    def __init__(w,K): w.K=K; w.f={}; w.s={}
    def box(w,mat,c,d,rz=0.,ry=0.): # centre, size, turn about z, tilt about y
        g=np.array([[x,y,z] for x in(-.5,.5) for y in(-.5,.5) for z in(-.5,.5)])*np.asarray(d,float); cy,sy=math.cos(ry),math.sin(ry); g=g@np.array([[cy,0,-sy],[0,1,0],[sy,0,cy]]); cz,sz=math.cos(rz),math.sin(rz); g=g@np.array([[cz,sz,0],[-sz,cz,0],[0,0,1]]); w.f.setdefault(mat,[]).append((g+np.asarray(c,float),np.array([[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])))
    def lathe(w,mat,c,prof,ax=(0,0,1.),n=28): # prof: (r, h) pairs along axis ax from point c
        ax=np.asarray(ax,float); ax/=np.linalg.norm(ax); u=np.cross(ax,[.31,.52,.79]); u/=np.linalg.norm(u); v=np.cross(ax,u); b=np.arange(n)*2*PI/n; V=np.concatenate([np.asarray(c,float)+ax*h+r*(np.cos(b)[:,None]*u+np.sin(b)[:,None]*v) for r,h in prof]); w.s.setdefault(mat,[]).append((V,w.K.grid_faces(len(prof),n,True)))
    def cyl(w,mat,c,r,h,ax=(0,0,1.),n=28,e=.004): e=min(e,r*.4,h*.4); w.lathe(mat,c,[(0,0),(r-e,0),(r-e,0),(r,e),(r,e),(r,h-e),(r,h-e),(r-e,h),(r-e,h),(0,h)],ax,n)
    def done(w):
        o=[]
        for S,sm_ in ((w.f,False),(w.s,True)):
            for mat,L in S.items():
                n=0;V=[];F=[]
                for v,f in L: V.append(v); F.append(f+n); n+=len(v)
                o.append(w.K.mesh('cellar '+mat.name,np.concatenate(V),np.concatenate(F),mat,smooth=sm_))
        return o
def wood_mat(K,name,a,b,ax=1): # pine, grain along axis ax
    m=K.Mat(name); pos=(m.n('NewGeometry'),'Position'); s=m.n('VectorMath',dict(operation='MULTIPLY')); m.set(s.inputs[0],pos); k=[42.]*3; k[ax]=1.6; m.set(s.inputs[1],tuple(k)); g=m.noise(s,1,5,.6,1.2); s2=m.n('VectorMath',dict(operation='MULTIPLY')); m.set(s2.inputs[0],pos); k=[240.]*3; k[ax]=5.; m.set(s2.inputs[1],tuple(k)); h=m.noise(s2,1,3,.6); c=m.mix(sstep(m,g,.32,.68),a,b); c=m.mix(sstep(m,h,.5,.75,0,.45),c,tuple(x*.45 for x in a)); return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=.62,Normal=m.bump(h,.0009)))
def block_mat(K,name,ax,col): # painted concrete block, courses real size; ax = wall normal axis
    m=K.Mat(name); pos=m.n('SeparateXYZ',Vector=(m.n('NewGeometry'),'Position')); uv=m.n('CombineXYZ',X=(pos,'Y' if ax==0 else 'X'),Y=(pos,'Z'),Z=0.); b=m.n('TexBrick',dict(offset=.5),Vector=uv,Color1=(.42,.42,.42,1),Color2=(.62,.62,.62,1),Mortar=(0,0,0,1),Scale=1.,Mortar_Size=.006,Mortar_Smooth=.4,Brick_Width=.40,Row_Height=.20); p=(m.n('NewGeometry'),'Position'); n=m.noise(p,55,5,.65); q=m.noise(p,4,4,.6); h=(b,'Fac')
    c=m.mix(q,tuple(x*.75 for x in col),col); c=m.mix(1.,c,m.mix(.75,(b,'Color'),(.62,.62,.62)),'MULTIPLY'); c=m.mix(sstep(m,(pos,'Z'),-2.3,-2.62,0,.45),c,(.16,.17,.17)); return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=.7,Normal=m.bump(m.math('ADD',m.math('MULTIPLY',h,-.006),m.math('MULTIPLY',n,.0022)),1.)))
def slab_mat(K): # painted concrete floor, worn, a little polished: it carries the reflection of the door
    m=K.Mat('slab'); p=(m.n('NewGeometry'),'Position'); n=m.noise(p,3.2,6,.62,.4); f=m.noise(p,46,5,.65); c=m.mix(sstep(m,n,.36,.66),(.36,.38,.42),(.54,.55,.57)); c=m.mix(sstep(m,f,.55,.75,0,.35),c,(.24,.25,.28)); r=m.mix(sstep(m,n,.4,.62),(.13,)*3,(.42,)*3); return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=r,Normal=m.bump(f,.0007)))
def paint(K,name,col,rough=.35,metal=0.,em=None): # flat colour with a little life
    m=K.Mat(name); n=m.noise((m.n('NewGeometry'),'Position'),22,4,.6); c=m.mix(n,tuple(x*.82 for x in col),tuple(min(1,x*1.12) for x in col)); kw=dict(Emission_Color=(*em[0],1),Emission_Strength=em[1]) if em else {}; return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=rough,Metallic=metal,**kw))
def glow(K,name,col,s): m=K.Mat(name); r=m.out(m.n('Emission',Color=(*col,1),Strength=s)); return r
def jar_mat(K,name,col): # coloured glass
    m=K.Mat(name); g=m.n('BsdfPrincipled',Base_Color=(*col,1),Roughness=.02,IOR=1.5,Transmission_Weight=1.); lp=m.n('LightPath'); t=m.n('BsdfTransparent',Color=(*[x*.8 for x in col],1)); x=m.n('MixShader'); m.set(x.inputs[0],m.math('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(x.inputs[1],g); m.set(x.inputs[2],t); return m.out(x)
SUNP=np.array([7.6,1.92,-.80])                                          # where the low sun stands behind the panes, as seen from the pipe
def dusk_mat(K): # what is outside: sun, burning sky, hills and garden in layers of haze
    m=K.Mat('dusk'); M=m.math; p=(m.n('NewGeometry'),'Position'); q=m.n('SeparateXYZ',Vector=p); d=m.n('VectorMath',dict(operation='DISTANCE')); m.set(d.inputs[0],p); m.set(d.inputs[1],tuple(SUNP)); r=(d,'Value'); n=m.noise(m.n('CombineXYZ',X=0.,Y=M('MULTIPLY',(q,'Y'),.8),Z=M('MULTIPLY',(q,'Z'),5.)),1.4,5,.6,.5)
    sky=m.ramp(M('DIVIDE',r,4.),[(0.,(6.0,3.0,.95)),(.10,(4.2,1.75,.42)),(.25,(2.6,.86,.20)),(.50,(1.35,.42,.26)),(.80,(.52,.30,.46)),(1.,(.24,.27,.52))]); band=sstep(m,n,.50,.68); sky=m.mix(M('MULTIPLY',band,.5),sky,m.mix(1.,sky,(1.25,.62,.55),'MULTIPLY'))
    hill=lambda z0,a,k: M('ADD',M('MULTIPLY_ADD',m.noise(m.n('CombineXYZ',X=k*7.,Y=(q,'Y'),Z=0.),k,6,.62),a,z0-a*.5),0.)
    for z0,a,k,c in ((-1.02,.50,.9,(1.5,.52,.17)),(-1.22,.55,1.7,(.62,.20,.10)),(-1.48,.60,4.,(.13,.070,.030))): sky=m.mix(sstep(m,(q,'Z'),hill(z0,a,k),hill(z0-.03,a,k)),sky,c)
    disc=sstep(m,r,.105,.085); c=m.mix(disc,sky,(60.,34.,12.)); m.out(m.n('Emission',Color=c,Strength=1.)); m.m.cycles.emission_sampling='NONE'; return m.m
def shaft(K,mat,V4): # sunbeam: a pane swept along the sun's direction, filled with thin even light (no scattering to sample)
    V4=np.asarray(V4,float); t=np.minimum((FLOOR-V4[:,2])/SUNDIR[2],(V4[:,0]+1.15)/-SUNDIR[0]); W=np.concatenate([V4,V4+SUNDIR*t[:,None]]); o=K.mesh('shaft',W,[[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]],mat,smooth=False); o.visible_shadow=False; o.visible_diffuse=False; o.visible_glossy=False; return o
def basement(K,L):
    S=Set(K); g=np.random.default_rng(3); B=S.box; joist=wood_mat(K,'joist',(.60,.53,.43),(.76,.71,.62)); board=wood_mat(K,'board',(.52,.45,.36),(.68,.62,.53),0); trim=paint(K,'trim',(.66,.64,.58),.4); bench=wood_mat(K,'bench',(.20,.34,.42),(.34,.50,.58)); wl=block_mat(K,'wall x',0,(.74,.70,.62)); wy=block_mat(K,'wall y',1,(.66,.68,.66)); fl=slab_mat(K)
    steel=plain(K,'galv',(.62,.64,.66),.32,30,.25,.0002,1.); cop=plain(K,'copper',(.93,.42,.20),.20,26,.22,.00015,1.); enam=paint(K,'enamel',(.80,.80,.77),.22); iron=plain(K,'black iron',(.045,.045,.05),.38,60,.4,.0006); brass=plain(K,'brass',(.86,.60,.22),.25,60,.2,.0002,1.); red=paint(K,'red',(.62,.030,.022),.28); blue=paint(K,'blue',(.020,.14,.55),.3); yel=paint(K,'yellow',(.85,.50,.03),.4); grn=paint(K,'green',(.03,.30,.10),.4); white=paint(K,'white',(.78,.78,.76),.4); blk=paint(K,'black',(.02,.02,.022),.4)
    # --- shell of the room
    B(fl,(1.8,.4,FLOOR-.05),(6.2,5.8,.10)); B(wy,(.95,3.30,-1.4),(4.5,.12,2.6)); B(wy,(1.8,-2.42,-1.4),(6.2,.12,2.6)); B(wl,(-1.25,.4,-1.4),(.12,5.8,2.6)); B(wl,(4.86,-.9,-1.4),(.12,3.2,2.6)); B(wy,(3.95,.80,-1.4),(1.8,.10,2.6))
    # window wall x=WX: window y .86..1.86, z -.42..-1.20; door y 2.12..2.92, z -.46..-2.60
    wy0,wy1,wz0,wz1=.86,1.86,-1.20,-.42; dy0,dy1,dz0,dz1=2.12,2.92,-2.60,-.46; w=lambda y0,y1,z0,z1: B(wl,(WX+.10,(y0+y1)/2,(z0+z1)/2),(.20,y1-y0,z1-z0)) if y1>y0 and z1>z0 else None
    w(.75,wy0,-2.7,-.2); w(wy0,wy1,-2.7,wz0); w(wy0,wy1,wz1,-.2); w(wy1,dy0,-2.7,-.2); w(dy0,dy1,dz1,-.2); w(dy1,3.3,-2.7,-.2)
    panes=[]
    def sash(y0,y1,z0,z1,ny,nz,x=WX+.12,fr=.045,mu=.022):
        for y in (y0+fr/2,y1-fr/2): B(trim,(x,y,(z0+z1)/2),(.055,fr,z1-z0))
        for z in (z0+fr/2,z1-fr/2): B(trim,(x,(y0+y1)/2,z),(.055,y1-y0,fr))
        Y=np.linspace(y0+fr,y1-fr,ny+1); Z=np.linspace(z0+fr,z1-fr,nz+1); [B(trim,(x,y,(z0+z1)/2),(.03,mu,z1-z0-fr)) for y in Y[1:-1]]; [B(trim,(x,(y0+y1)/2,z),(.03,y1-y0-fr,mu)) for z in Z[1:-1]]; panes.append((y0+fr,y1-fr,z0+fr,z1-fr))
    sash(wy0,wy1,wz0,wz1,3,2); B(trim,(WX-.03,(wy0+wy1)/2,wz0-.012),(.30,wy1-wy0+.10,.026)); sash(dy0,dy1,dz0+.24,dz1,2,4); B(trim,(WX+.12,(dy0+dy1)/2,dz0+.12),(.05,dy1-dy0,.24)); S.cyl(brass,(WX+.09,dy0+.055,-1.62),.026,.05,(-1,0,0))
    # --- ceiling: joists across our way, floorboards above, cross bridging
    JX=np.arange(-1.3,4.8,.40)
    for x in JX: B(joist,(x+g.normal(0,.004),.4,-.312),(.040,5.7,.184))
    hx,hy=[float(v) for v in np.asarray(L.path.frame(.725)[0])[:2]]                                      # where the closet pipe comes down: the boards are sawn round it, or the ride goes through solid wood
    for y in np.arange(-2.4,3.4,.142):
        if abs(y-hy)<.0695+.070: a_,b_=1.8-3.1,1.8+3.1; B(board,((a_+hx-.075)/2,y,-.207),(hx-.075-a_,.139,.020)); B(board,((b_+hx+.075)/2,y,-.207),(b_-hx-.075,.139,.020))
        else: B(board,(1.8,y,-.207),(6.2,.139,.020))
    for y in (.35,2.35):
        for x in JX[:-1]: [bar(K,'bridge',np.array([[x+.02,y+o,-.23 if o<0 else -.39],[x+.38,y+o,-.39 if o<0 else -.23]]),.012,joist,4,smooth=False) for o in (-.012,.012)]
    # --- the rest of the drain, seen from outside
    out=paint(K,'pvc outside',(.74,.745,.73),.28)
    for s0,s1 in ((1.0,2.60),(3.79,8.18)): s=np.arange(s0,s1,.012); a=np.arange(72)*2*PI/72; Q,A=np.meshgrid(s,a,indexing='ij'); ghost(K.mesh('drain outside',L.path.world(cyl(Q.ravel(),A.ravel(),.0572)),K.grid_faces(len(s),72,True),out))
    for s,kd,_,_,_ in JT:
        if CLEAR[0]+.01<s<CLEAR[1]-.01: continue
        s0,s1=(s-.042,s) if kd=='i' else (s,s+.042) if kd=='o' else (s-.042,s+.042); ghost(ring(K,L,'hub out',s0,s1,out,na=72)) if s>1.1 else None
    # --- iron stack, heater with its flue, copper, gas
    st=np.asarray(L.path.frame(8.6)[0]); S.cyl(iron,(st[0],st[1],FLOOR),.064,2.3); [S.cyl(iron,(st[0],st[1],z),.082,.09) for z in (-.9,-1.75,-2.5)]
    hx,hy,ht=2.72,.36,-1.16; S.lathe(enam,(hx,hy,FLOOR+.06),[(0,0),(.225,0),(.225,0),(.232,.01),(.232,.02),(.232,1.36),(.232,1.36),(.222,1.385),(.17,1.40),(0,1.405)],n=64); S.lathe(blk,(hx,hy,FLOOR),[(.19,0),(.19,.07)],n=40); [S.lathe(steel,(hx,hy,FLOOR+.06+z),[(.2325,0),(.2345,.004),(.2345,.026),(.2325,.030)],n=64) for z in (.22,.95)]
    hd=np.array([-.80,.60,0.]); S.lathe(blk,np.array([hx,hy,FLOOR+.36])+hd*.225,[(0,0),(.05,0),(.05,.05),(.046,.055),(0,.055)],hd,24); S.cyl(red,np.array([hx,hy,FLOOR+.36])+hd*.28,.022,.018,hd); B(blk,np.array([hx,hy,FLOOR+.20])+hd*.226,(.012,.20,.085),rz=math.atan2(hd[1],hd[0]))
    fire=glow(K,'burner',(1.,.17,.010),7.); [B(fire,np.array([hx,hy,FLOOR+.176+.022*i])+hd*.2335,(.003,.165,.010),rz=math.atan2(hd[1],hd[0])) for i in range(3)]; fl_=glow(K,'pilot',(.10,.35,1.),14.); B(fl_,np.array([hx,hy,FLOOR+.245])+hd*.2335,(.003,.03,.010),rz=math.atan2(hd[1],hd[0]))
    bar(K,'flue',bend([(hx,hy,ht),(hx,hy,-.62),(hx+.62,hy-.10,-.56),(4.8,hy-.10,-.50)],.12,12),.051,steel,28); S.lathe(steel,(hx,hy,ht-.01),[(.09,0),(.052,.07),(.052,.09)])
    for k,(y,x1,hy2) in enumerate(((1.60,2.62,.25),(1.68,2.80,.47))): bar(K,'copper',bend([(-1.1,y,-.428),(x1,y,-.428),(x1,hy2,-.44),(x1,hy2,ht-.02)],.028,8),.0111,cop,16); [S.lathe(cop,(x,y,-.428),[(.0112,-.016),(.0135,-.014),(.0135,.014),(.0112,.016)],(1,0,0),16) for x in (.35,1.55)]; S.cyl(brass,(x1,hy2,-.86),.019,.06); S.lathe(red if k==0 else blue,(x1,hy2,-.83),[(.004,.012),(.004,.030),(.030,.032),(.034,.036),(.030,.040),(.004,.042),(0,.042)],(-1,0,0),20); [B(steel,(x,y,-.415),(.018,.03,.004)) for x in JX if -.9<x<x1]
    bar(K,'gas',bend([(4.7,.52,-.46),(hx+.33,.52,-.46),(hx+.33,.52,FLOOR+.45),(hx+.12,hy+.10,FLOOR+.45)],.02,6),.013,yel,12)
    # --- wiring: runs through the joists, sagging a little, one junction box, a pull-chain bulb
    for y,z,c,ph in ((1.95,-.315,white,0.),(2.05,-.32,yel,1.),(.62,-.312,white,2.),(-.35,-.318,yel,.5)): x=np.linspace(-1.2,4.7,240); bar(K,'cable',np.stack([x,y+.010*np.sin(x*2.1+ph),z-.012*np.abs(np.sin((x+1.3)*PI/.4))],1),.0045,c,8)
    B(steel,(1.92,.62,-.385),(.10,.10,.045)); bar(K,'cord',np.array([[1.92,.62,-.40],[1.92,.62,-.66]]),.003,blk,8); S.lathe(brass,(1.92,.62,-.70),[(.012,.05),(.018,.045),(.018,.0),(.014,-.01)],n=20); bulb=glow(K,'bulb',(1.,.58,.20),34.); S.lathe(bulb,(1.92,.62,-.775),[(0,-.003),(.014,0),(.026,.012),(.030,.030),(.026,.048),(.016,.066),(.013,.078)],n=24)
    # --- workbench under the window, bottles on the sill, jars, tools; paint tins, bucket and hose on the floor
    B(bench,(2.80,1.36,-1.74),(.46,1.24,.055)); [B(bench,(x,y,-2.2),(.07,.07,.87)) for x in (2.62,2.98) for y in (.80,1.92)]; B(bench,(2.80,1.36,-2.36),(.40,1.16,.03))
    cols=dict(amber=(1.,.42,.05),rose=(1.,.16,.20),emerald=(.08,.85,.30),cobalt=(.06,.18,1.),aqua=(.35,.95,.95),clear=(.95,.98,.98)); JM={k:jar_mat(K,'glass '+k,v) for k,v in cols.items()}; lid=plain(K,'lid',(.78,.66,.40),.3,60,.2,.0002,1.)
    def jar(k,x,y,z,r,h): S.lathe(JM[k],(x,y,z),[(0,.003),(r*.9,.003),(r,.012),(r,h*.80),(r*.80,h*.92),(r*.78,h)],n=26); S.cyl(lid,(x,y,z+h-.002),r*.86,.016)
    def bottle(k,x,y,z,r,h): S.lathe(JM[k],(x,y,z),[(0,.004),(r*.92,.004),(r,.014),(r,h*.56),(r*.86,h*.66),(r*.36,h*.80),(r*.32,h*.97),(r*.42,h*.975),(r*.42,h),(r*.30,h)],n=26)
    for k,y,r,h in (('cobalt',.93,.030,.19),('amber',1.02,.026,.24),('emerald',1.105,.034,.16),('rose',1.60,.028,.20),('aqua',1.685,.034,.15),('amber',1.775,.030,.22),('cobalt',1.845,.022,.13)): bottle(k,WX-.02+g.uniform(-.03,.03),y,wz0+.001,r,h)
    for i,(k,y,r,h) in enumerate((('rose',.84,.042,.13),('amber',.94,.042,.15),('clear',1.035,.040,.12),('emerald',1.13,.042,.14),('amber',1.72,.044,.15),('rose',1.82,.040,.12),('clear',1.915,.044,.14))): jar(k,2.90+g.uniform(-.03,.03),y,-1.712,r,h)
    for i,y in enumerate((.86,1.00,1.13,1.27,1.75,1.88)): jar(list(cols)[(i*2+1)%6],2.80,y,-2.344,.046,.15)
    S.cyl(red,(2.74,1.42,-1.712),.055,.10); B(steel,(2.72,1.42,-1.60),(.16,.07,.05)); B(steel,(2.62,1.42,-1.59),(.05,.10,.07)); B(blue,(2.70,1.62,-1.66),(.12,.07,.09))   # vice and a plane
    B(red,(2.30,1.72,FLOOR+.13),(.22,.46,.22),rz=.35); bar(K,'handle',np.array([[2.30-.04,1.72+.12,FLOOR+.24],[2.30-.04,1.72+.12,FLOOR+.30],[2.30+.04,1.72-.12,FLOOR+.30],[2.30+.04,1.72-.12,FLOOR+.24]]),.008,steel,8)
    for x,y,c in ((2.32,.92,blue),(2.12,.80,white),(2.24,1.12,yel),(1.72,.34,grn)): S.cyl(steel,(x,y,FLOOR),.082,.19); S.cyl(c,(x,y,FLOOR+.05),.0835,.10)
    S.lathe(blue,(1.55,1.95,FLOOR),[(0,.004),(.10,.004),(.105,.01),(.14,.27),(.148,.275),(.148,.285),(.136,.285),(.103,.02),(0,.02)],n=40); a=np.linspace(0,2*PI*7,420); bar(K,'hose',np.stack([1.95+(.16+.018*np.sin(a*.37))*np.cos(a),2.55+(.16+.018*np.sin(a*.37))*np.sin(a),FLOOR+.016+a/(2*PI)*.017],1),.010,grn,10); S.cyl(steel,(2.0,1.45,FLOOR-.004),.075,.006)
    # --- laundry corner far right: two machines, a tube lamp, a line of washing
    for y in (-.05,-.75): B(enam,(4.44,y,FLOOR+.43),(.62,.64,.86)); S.lathe(steel,(4.13,y,FLOOR+.46),[(.19,-.004),(.19,.012),(.15,.016),(.145,.004)],(-1,0,0),40); S.lathe(JM['aqua'],(4.13,y,FLOOR+.46),[(.146,0),(.12,-.03),(0,-.045)],(-1,0,0),30); B(blk,(4.128,y+.16,FLOOR+.80),(.004,.22,.07))
    tube=glow(K,'tube lamp',(.10,1.,.98),20.); S.cyl(tube,(4.30,-1.05,-.56),.016,1.3,(0,1,0),12); B(white,(4.30,-.4,-.52),(.12,1.34,.05)); 
    for i,(y,c,h) in enumerate(((-1.95,red,.62),(-1.62,yel,.50),(-1.28,blue,.58))): u,v=np.meshgrid(np.linspace(-1,1,24),np.linspace(0,1,20),indexing='ij'); K.mesh('washing',np.stack([3.5+.03*np.sin(u*7+i)*v+.02*np.sin(v*5+u*3),y+u*.14,-.62-v*h],-1).reshape(-1,3),K.grid_faces(24,20),c)
    bar(K,'line',np.stack([np.full(40,3.5),np.linspace(-2.3,-.9,40),-.60-.03*np.sin(np.linspace(0,PI,40))],1),.0025,white,6)
    objs=S.done(); [setattr(o,'visible_glossy',False) for o in objs if 'tube lamp' in o.name or 'bulb' in o.name]
    # --- outside: the evening, grass at the pane, creeper
    du=K.mesh('dusk',[[SUNP[0],-9,-6],[SUNP[0],11,-6],[SUNP[0],11,5],[SUNP[0],-9,5]],[[0,1,2,3]],dusk_mat(K),smooth=False); du.visible_diffuse=False; du.visible_shadow=False
    n=900; y=np.r_[g.uniform(.6,2.0,n//2),g.uniform(1.9,3.1,n-n//2)]; z0=np.where(np.arange(n)<n//2,-1.24,-2.62); x=WX+.30+g.random(n)*.9; h=np.where(np.arange(n)<n//2,g.uniform(.05,.24,n),g.uniform(.1,.6,n)); lx,ly=g.normal(0,.35,n)*h,g.normal(0,.35,n)*h; w_=.0035+.003*g.random(n); V=np.stack([np.stack([x,y-w_,z0],1),np.stack([x,y+w_,z0],1),np.stack([x+lx*.4,y+ly*.35+w_*.7,z0+h*.6],1),np.stack([x+lx*.4,y+ly*.35-w_*.7,z0+h*.6],1),np.stack([x+lx,y+ly+.0004,z0+h],1),np.stack([x+lx,y+ly-.0004,z0+h],1)],1); i=np.arange(n)[:,None]*6
    m=K.Mat('grass'); df=m.n('BsdfDiffuse',Color=(.035,.06,.012,1)); tl=m.n('BsdfTranslucent',Color=(.10,.105,.012,1)); a=m.n('AddShader'); m.set(a.inputs[0],df); m.set(a.inputs[1],tl); m.out(a); K.mesh('grass',V.reshape(-1,3),np.concatenate([i+[0,1,2,3],i+[3,2,4,5]]),m.m,smooth=False)
    # --- light: the sun through the panes, sky in the openings, heater, bulb, laundry tube
    reg=_live['room']=[]; keep=lambda o:(reg.append(o),o)[1]
    c=np.array([WX,(wy0+dy1)/2,-1.3]); d=9.; o=keep(K.light('SPOT',c-SUNDIR*d,c,75*4*PI*d*d,(1.,.44,.10),.10,spot=22,blend=.1,name='evening sun')); unseen(o)
    for y0,y1,z0,z1,E in ((wy0,wy1,wz0,wz1,5.),(dy0,dy1,dz0+.24,dz1,5.)): o=keep(K.light('AREA',(WX+.02,(y0+y1)/2,(z0+z1)/2),(WX-1,(y0+y1)/2,(z0+z1)/2-.05),E*(y1-y0)*(z1-z0)*PI*1.,(.42,.62,1.),y1-y0,z1-z0,name='sky in the window')); unseen(o); o.visible_glossy=False
    o=keep(K.light('AREA',np.array([hx,hy,FLOOR+.17])+hd*.30,np.array([hx,hy,FLOOR-.3])+hd*1.0,5.,(1.,.22,.03),.17,.06,name='burner glow')); unseen(o); keep(K.light('POINT',(1.92,.62,-.76),None,5.,(1.,.55,.20),.03,name='bulb light')).visible_camera=False; o=keep(K.light('AREA',(4.24,-.4,-.60),(3.7,-.4,-2.0),16.,(.06,.90,.92),.10,1.2,name='laundry light')); unseen(o)
    o=keep(K.light('AREA',(.4,.2,-.44),(.9,.4,-2.6),11.,(.30,.54,1.),1.6,2.6,name='room fill')); unseen(o); o=keep(K.light('AREA',(1.3,.9,-2.3),(1.3,.9,0),11.,(.24,.42,1.),2.6,3.4,name='floor bounce')); unseen(o)
    # --- sunbeams and the dust in them
    vm=K.Mat('sunbeam'); vm.out(None,vol=vm.n('Emission',Color=(1.,.50,.20,1),Strength=.075)); 
    for y0,y1,z0,z1 in panes:
        ym=(y0+y1)/2; [shaft(K,vm.m,[(WX+.09,a,z0),(WX+.09,b,z0),(WX+.09,b,z1),(WX+.09,a,z1)]) for a,b in ((y0,ym-.012),(ym+.012,y1))]
    n=5200; y0,y1,z0,z1=np.array(panes)[g.integers(0,2,n)].T; P=np.stack([np.full(n,WX),y0+(y1-y0)*g.random(n),z0+(z1-z0)*g.random(n)],1)+SUNDIR*(g.random(n)*3.4)[:,None]; C=np.asarray(L.path.frame(np.arange(2.0,4.6,.02))[0]); k=(np.min(np.linalg.norm(P[:,None]-C[None],axis=2),axis=1)>.075)&(P[:,2]>FLOOR+.02); q=K.points('dust',P[k],.00020*(4.5)**(g.random(k.sum())**2.4),glow(K,'dust',(1.,.58,.22),8.)); q.visible_shadow=False; q.visible_diffuse=False; q.data.materials[0].cycles.emission_sampling='NONE'
def clamp(K,L,s,steel): # clevis hanger: band, ears, threaded rod up to the joist
    a=np.linspace(0,2*PI,97); w=.0065; q=np.array([[s+x,r*np.cos(b),r*np.sin(b)] for x,r in ((-w,.0585),(-w,.0603),(w,.0603),(w,.0585),(-w,.0585)) for b in a]); K.mesh('band',L.path.world(q),K.grid_faces(5,97),steel); c,T,N,B=[np.asarray(x) for x in L.path.frame(s)]; up=np.array([0,0,1.]); u=up-T*(up@T); u/=np.linalg.norm(u); p=c+u*.062; bar(K,'rod',np.array([p,[p[0],p[1],JB+.02 if p[2]<JB else p[2]+.05]]),.0045,steel,10)
# ================================================================ soap bubbles adrift
def drift(K,L,t,cam): # t = film seconds. Bubbles from the shower, carried slowly down the pipe in its upper half
    B=_live.get('bub'); 
    if B is None: g=np.random.default_rng(23); n=150; B=_live['bub']=dict(s=np.r_[g.normal(5.24,.16,n//2),g.uniform(4.75,6.35,n-n//2)],a=g.normal(0,.95,n),h=g.uniform(.25,.96,n),r=np.exp(g.normal(math.log(.0030),.55,n)).clip(.0011,.0105),p=g.uniform(0,6.28,(n,3)),v=g.uniform(.02,.09,n))
    s=B['s']+B['v']*(t-_live.get('tb',11.5)); c,T,N,Bn=L.path.frame(s); up=np.array([0,0,1.])-T*T[:,2:]; up/=np.linalg.norm(up,axis=1)[:,None]; X=np.cross(T,up); r=B['r']; a=B['a']+.10*np.sin(t*1.7+B['p'][:,0]); rho=(RP-.0012-r)*np.sqrt(B['h'])*(1+.03*np.sin(t*2.3+B['p'][:,1])); P=c+up*(rho*np.cos(a))[:,None]+X*(rho*np.sin(a))[:,None]; k=P[:,2]>c[:,2]-.004
    if cam is not None: e=np.asarray(cam,float); k&=np.linalg.norm(P-e,axis=1)>r+.011
    nu,nv=22,15; u=np.arange(nu)*2*PI/nu; w=np.linspace(0,PI,nv); S=np.stack([np.outer(np.sin(w),np.cos(u)),np.outer(np.sin(w),np.sin(u)),np.outer(np.cos(w),np.ones(nu))],-1).reshape(-1,3); P,r,ph=P[k],r[k],B['p'][k]; wob=1+.035*np.sin(t*11+ph[:,:1])*(S[None,:,2]**2-.4); V=P[:,None]+S[None]*(r[:,None]*wob)[...,None]; f=K.grid_faces(nv,nu,True); F=(f[None]+(np.arange(len(P))*len(S))[:,None,None]).reshape(-1,4); return K.mesh('adrift',V.reshape(-1,3),F,_live['film'])
# ================================================================ build
def build(K,L,room=True):
    import bpy; _live.clear(); K.world(); pv=pvc_mat(K); cl=clear_mat(K); ch=china_mat(K); wax=paint(K,'wax',(.84,.68,.44),.30); steel=plain(K,'steel',(.46,.46,.47),.30,300,.2,.00012,1.); film=film_mat(K); _live.update(pv=pv,ch=ch,dew=dew_mat(K),film=film)
    rec,blk=group(K,'lit by pipe lamps'),group(K,'shades pipe lamps'); lit=lambda o,b=True:(rec.objects.link(o),blk.objects.link(o) if b else None,o)[2]
    # --- trapway, wax ring
    shell(K,L,'china',rows(-.05,.7065,.0013,[(.338,.012,.0006),(.700,.0065,.0004)]),208,lambda s,a: china_r(s,a)+sm((s-.7035)/.003)*.0016,ch)
    a=np.arange(150)*2*PI/150; q=np.linspace(0,1,14); Q,A=np.meshgrid(q,a,indexing='ij'); ang=np.stack([np.cos(A),np.sin(A),Q*1.3],-1); S=.7063+.0165*Q**1.5+.0016*fbm(ang,1.1,45,3)*np.sin(PI*Q)**.5; r=.0288+(RP+.0012-.0288)*Q**.8; lit(K.mesh('wax ring',L.path.world(cyl(S.ravel(),A.ravel(),1.)*np.stack([np.ones(S.size),r.ravel(),r.ravel()],-1)),K.grid_faces(14,150,True),wax))
    # --- the plastic; the shower branch first, it decides where the main wall is cut
    n0=set(bpy.data.objects); cut,D,R,W,e1,e2=branch(K,L,pv); [lit(o) for o in set(bpy.data.objects)-n0]; hc=L.WYE-.051
    def extra(s,a): u,i=jpos(s,a); P=cyl(s,a); return dict(jd=np.clip(u,-.2,.2),jp=np.array([j[4] for j in JT])[i],prim=primer(s,a),tr=trans(s),wax=sm((.748-s-.014*fbm(P,16,46,3))/.022)*np.clip(.4+1.*fbm(P,26,47,3),0,1))
    fine=[(j,.022,.0010) for j in JS]+[(j,.0062,.00042) for j in JS]+[(hc,.062,.0010)]
    for nm,s0,s1,mt,dr in (('pvc a',.7185,CLEAR[0],pv,None),('clear',*CLEAR,cl,None),('pvc b',CLEAR[1],END,pv,cut)): lit(shell(K,L,nm,rows(s0,s1,.0042,fine),300,wall,mt,extra,drop=dr))
    for s,kd,*_ in JT:
        if CLEAR[0]-.01<s<CLEAR[1]+.01: s0,s1=(s-.042,s) if kd=='i' else (s,s+.042); lit(ring(K,L,'hub',s0,s1,cl if CLEAR[0]+.01<s<CLEAR[1]-.01 else pv),False)
    [clamp(K,L,s,steel) for s in (2.78,3.30)]
    shell(K,L,'gasket',rows(END-.002,END+.017,.0008),160,lambda s,a: RP+.0035-.0042*np.exp(-((s-END-.007-.001*np.cos(a-1))/.0036)**2)+.0004*fbm(cyl(s,a),60,48,2),plain(K,'rubber',(.03,.03,.032),.35,200,.3,.0002)); shell(K,L,'throat',rows(END+.012,8.35,.0015),200,lambda s,a: RP+.0024+.0009*fbm(cyl(s,a),70,49,4)+.002*np.exp(-((s-END-.022)/.004)**2),plain(K,'tee iron',(.20,.175,.155),.33,150,.5,.0012))
    lamps(K,L,rec,blk); basement(K,L) if room else None
    # --- warm bathroom light down the shower branch
    o=K.light('AREA',W(D*.80),W(D*.2),.75,WARM,.040,name='shower light'); o.data.spread=math.radians(30); _live['lamps'].append((L.WYE,o)); o=K.light('SPOT',W(D*.30+np.array([0,-.25,-.38])),W(D*.15),60,WARM,.04,spot=22,name='bathroom'); only(o,rec,blk); _live['lamps'].append((L.WYE,o))
    # --- trapway light: the bowl behind us, then what the glaze carries round the bends, then the amber from below
    c,T,N,B=[np.asarray(x) for x in L.path.frame(-.048)]; K.light('AREA',c+N*.012,c+T-N*.12,.75,(1.,.97,.93),.022,name='bowl light')
    for s0,p,cl_,d in ((.150,.0100,(.80,.90,1.),1),(.285,.0045,(.36,.55,1.),1),(.694,.045,(.78,.74,1.),-1),(.728,.05,(.86,.62,1.),1),(.790,.14,(1.,.58,.34),-1),(.400,.0070,(.46,.60,1.),1),(.500,.0200,(.72,.82,1.),1),(.612,.0300,(.80,.78,1.),-1)): c,T,N,B=[np.asarray(x) for x in L.path.frame(s0)]; o=K.light('AREA',c,c+T*d,p,cl_,.012,name='carried'); o.data.shape='DISK'; o.visible_camera=False; o.visible_transmission=False; o.visible_glossy=s0<.55
    for sg,p,cl_ in ((1,.15,(1.,.47,.12)),(-1,.20,(.22,.20,1.))): # just under the flange: gold on one side, dusk on the other
        c,T,N,B=[np.asarray(x) for x in L.path.frame(.752)]; q=c+sg*(B*.030+N*.012); o=K.light('AREA',q,q-sg*B*.05-T*.02,p,cl_,.014,name='carried'); o.data.shape='DISK'; o.visible_camera=False; o.visible_transmission=False; o.visible_glossy=False
    # --- drops on china and plastic, soap
    s,a,g=scatter(L,.0,.70,1500,1,-.0,22); droplets(K,L,'drops china',s,a,.0004*(6.)**(g.random(len(s))**2.),china_r,1); s,a,g=scatter(L,.0,.70,8000,2,.1,25); specks(K,L,'specks china',s,a,g.uniform(.00012,.0005,len(s)),china_r)
    hole=lambda s,a: ~cut(cyl(s,a,RP)); s,a,g=scatter(L,.76,8.19,14000,3,-.03,9); k=hole(s,a); s,a=s[k],a[k]; r=.00055*(6.2)**(g.random(len(s))**2.1); k=r>.0012; lit(droplets(K,L,'drops',s[~k],a[~k],r[~k],wall,3),False); lit(droplets(K,L,'drops big',s[k],a[k],r[k],wall,4,24,7),False); s,a,g=scatter(L,.74,8.2,90000,4,.05,11); k=hole(s,a); s,a=s[k],a[k]; specks(K,L,'specks',s,a,.00016+.0006*g.random(len(s))**2,wall)
    o=K.light('AREA',(0,0,0),(0,0,1),.01,(.93,.97,1.),.010,name='last bowl light'); o.data.shape='DISK'; o.visible_camera=False; o.visible_transmission=False; _live['slide']=o
    suds(K,L,D,R,wall,film)
def frame(K,L,f,cam_s):
    t=f/24; s=float(cam_s); [setattr(m.node_tree.nodes['clock'].outputs[0],'default_value',t*r) for m,r in ((_live['pv'],1.5),(_live['ch'],3.),(_live['film'],1.))]
    for s0,o in _live['lamps']: o.hide_render=not(-2.0<s0-s<2.8)                                  # only lamps whose light can be seen from here
    for o in _live.get('room',[]): o.hide_render=not(.5<s<6.0)      # its glow still chases us down the tube after we have left it
    o=_live['slide']; e=float(np.interp(s,[0,.08,.16,.24,.31],[.030,.055,.060,.026,0.])); o.hide_render=e<=0      # what is left of the bathroom slides along the glaze with us
    if e>0: c,T,N,B=[np.asarray(x) for x in L.path.frame(s-.052)]; p=c+N*.013; o.location=p; o.data.energy=e; from mathutils import Vector; o.rotation_euler=Vector(T-N*.10).to_track_quat('-Z','Y').to_euler()
    for k in ('trickle','adrift'): o=_live.pop(k,None); K.remove(o) if o else None
    if 3.6<s<5.6: v,q=trickle(K,L,t*.5); _live['trickle']=K.mesh('trickle',v,q,K.WATER)
    if 3.7<s<6.9:
        try:
            import takes.pipes as TP; e=sys.modules['__main__'].T.camera(f)['pos']; k=np.nonzero(TP.cam.FS>=5.2)[0]; _live['tb']=k[0]/24 if len(k) else 11.5
        except Exception: e=None
        _live['adrift']=drift(K,L,t,e)
