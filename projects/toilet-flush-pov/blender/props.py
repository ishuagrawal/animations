"""The floating cast: the friend (log), torn chunks, the corn kernel, toilet paper, crumbs.   World units metres, true size.
  build(K, seq=None, paper={0:(length,width)}, film=1.)   once per Blender process. seq = folder / list of npz paths / list of dicts of the
        whole take: gives every body a steady roll about its axis (the solver only knows the axis), the same in every render chunk.
  draw(K, cur, prev=None, nxt=None, wet=1., deform=False)   every frame. Rows of 'bod' and 'papN' as written by sim/run.py.
  submerged(on)   True while the LENS is under water: kills the wet-film highlights (water on water has none).
  helpers  log_mesh(seed,r,hl,...) chunk_mesh(id,r,hl) kernel() -> bpy mesh;  crumbs(points,sizes,...) paper_from_nodes(nodes,...) -> object
Everything is numpy noise and shader nodes; no files are read."""
import bpy, numpy as np, math, glob, os
from mathutils import Matrix, Quaternion
D=bpy.data; MM=.001; S=None      # S: state made by build()
# ------------------------------------------------------------------ noise (vectorised, deterministic)
_g=np.random.default_rng(7).normal(size=(1024,3)); _g/=np.linalg.norm(_g,axis=1)[:,None]; _g=_g.astype(np.float32); _u=np.random.default_rng(8).random((4096,3)).astype(np.float32)
def _hash(i,s): h=(i[...,0]*374761393+i[...,1]*668265263+i[...,2]*1440662683+s*974634541)&0xffffffff; h=((h^(h>>13))*1274126177)&0xffffffff; return h^(h>>16)
def perlin(p,s=0): # about -.7..+.7
    p=np.asarray(p,np.float32); i=np.floor(p).astype(np.int64); f=p-i; w=f*f*f*(f*(f*6-15)+10); o=np.zeros(p.shape[:-1],np.float32)
    for c in range(8):
        d=np.array([c&1,c>>1&1,c>>2&1]); g=_g[_hash(i+d,s)&1023]; k=np.where(d,w,1-w); o+=(g*(f-d)).sum(-1)*k[...,0]*k[...,1]*k[...,2]
    return o
def fbm(p,s=0,oct=4,gain=.5):
    p=np.asarray(p,np.float32); return sum(gain**k*perlin(p*2.03**k+k*17.3,s+k) for k in range(oct))
def worley(p,s=0): # distances to the two nearest cell points, id of the nearest
    p=np.asarray(p,np.float32); i=np.floor(p).astype(np.int64); f1=np.full(p.shape[:-1],9.,np.float32); f2=f1.copy(); id=np.zeros(f1.shape,np.int64)
    for c in range(27):
        d=np.array([c%3-1,c//3%3-1,c//9-1]); h=_hash(i+d,s); q=((i+d+_u[h&4095]-p)**2).sum(-1); n=q<f1; f2=np.where(n,f1,np.minimum(f2,q)); id=np.where(n,h,id); f1=np.where(n,q,f1)
    return np.sqrt(f1),np.sqrt(f2),id
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def lin(h): c=np.array([int(h[i:i+2],16)/255 for i in (1,3,5)]); return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def nrm(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
class Geo: # numpy geometry soup with per-vertex attributes and per-face material slots
    def __init__(s): s.v=[]; s.f=[]; s.a={}; s.m=[]; s.n=0
    def add(s,v,f,slot=0,**at):
        v=np.asarray(v,np.float32).reshape(-1,3); s.v.append(v); s.f.append(np.asarray(f)+s.n); s.m.append(np.full(len(f),slot,np.int32)); s.n+=len(v)
        for k,(w,dflt) in ATT.items(): x=np.asarray(at.get(k,dflt),np.float32); s.a.setdefault(k,[]).append(np.broadcast_to(x if x.size<=w else x.reshape((-1,w) if w>1 else -1),(len(v),) if w==1 else (len(v),w)))
    def mesh(s,name,mats):
        me=S['K'].mesh_data(name,np.concatenate(s.v),np.concatenate(s.f),attrs={k:np.concatenate(x) for k,x in s.a.items()}); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index',np.concatenate(s.m)); me.update(); return me
# co: material coordinate; tone 0 dark..1 ochre; cav crack depth; inn torn inside; col+cw: override colour (fibres, husks); k1: tip cap / germ paleness, k2: crown, dirt: brown smear on the kernel
ATT=dict(co=(3,0.),sm=(1,0.),tone=(1,.5),cav=(1,0.),inn=(1,0.),col=(3,0.),cw=(1,0.),k1=(1,0.),k2=(1,0.),dirt=(1,0.))
# ------------------------------------------------------------------ the log
def _profile(H,r,a,b,ds): # half outline from the -x pole to the +x pole, evenly spaced; a,b = (cap length, p, q) of superellipse ends
    t=np.linspace(0,np.pi/2,400); c=lambda e:(e[0]*np.cos(t)**(2/e[1]),r*np.sin(t)**(2/e[2])); xa,ra=c(a); xb,rb=c(b); x=np.concatenate([-(H-a[0])-xa,(H-b[0])+xb[::-1]]); y=np.concatenate([ra,rb[::-1]])
    s=np.concatenate([[0],np.cumsum(np.hypot(np.diff(x),np.diff(y)))]); n=int(s[-1]/ds); g=np.linspace(0,s[-1],n); x=np.interp(g,s,x); y=np.interp(g,s,y); y[0]=y[-1]=0
    k=np.hanning(9); k/=k.sum(); f=lambda q:np.convolve(np.pad(q,4,'reflect',reflect_type='odd'),k,'valid'); tx,ty=np.gradient(f(x)),np.gradient(f(y)); l=np.hypot(tx,ty)+1e-12; return x,y,-ty/l,tx/l
def _log(seed,r,hl,torn=(0,0),kern=None,ds=.00025):
    """Grid of displaced points of one log, axis +X. torn=(tail,head). kern=(x,angle) digs a seat for the kernel."""
    g=np.random.default_rng(seed); H=hl+r; mm=MM; q=min(1.,r/.0135); TORN=(r*.42,2.,6.); cap=lambda i,e:TORN if torn[i] else e
    if any(torn): H=H-.12*r
    x,rad,nx,nr=_profile(H,r*.97,cap(0,(r*1.05,2.,2.1)),cap(1,(min(r*2.5,H*.95),1.75,1.8)),ds); m=max(48,int(2*np.pi*r/ds)); A=np.arange(m)*2*np.pi/m; X,a=np.meshgrid(x,A,indexing='ij'); Rr=rad[:,None]; ca,sa=np.cos(a),np.sin(a); P=np.stack([X,Rr*ca,Rr*sa],-1).astype(np.float32); N=np.stack([np.repeat(nx[:,None],m,1),nr[:,None]*ca,nr[:,None]*sa],-1).astype(np.float32)
    o=g.uniform(-50,50,3).astype(np.float32); p=P/mm; warp=np.stack([perlin(p/9+o+j*31,seed) for j in range(3)],-1); side=ss(.25,.8,nr)[:,None]; d=np.zeros_like(X); cav=np.zeros_like(X)
    sm=ss(-.08,.22,fbm(p/11+o+40,seed+50,2))                                              # smeared, shiny patches where the fine relief is wiped flat
    # the log is pressed together from lumps: a net of soft valleys (big cells, drawn out round it), then a few uneven waists
    lump=lambda sx,sy,k:worley(np.stack([p[...,0]/sx,p[...,1]/sy,p[...,2]/sy],-1)/max(q,.62)+warp*.75+o,seed+k); f1,f2,_=lump(12.5,15.,60); e=(f2-f1)+.10*perlin(p/2.2+o,seed+61); fill=.35+.65*ss(-.32,.22,perlin(p/10+o,seed+62)); d-=side*fill*q*(1.25*np.exp(-np.clip(e,0,9)/.045)+1.5*np.exp(-(e/.26)**2)); cav+=side*fill*np.exp(-np.clip(e,0,9)/.05)
    f1,f2,_=lump(5.6,7.,63); e=(f2-f1)+.12*perlin(p/1.3+o,seed+64); fl2=ss(-.10,.30,perlin(p/8+o,seed+65))*(1-.8*sm); d-=fl2*q*(.38*np.exp(-np.clip(e,0,9)/.06)+.40*np.exp(-(e/.3)**2)); cav+=.6*fl2*np.exp(-np.clip(e,0,9)/.07)
    xs=[]; c=-H+g.uniform(13,18)*mm*max(q,.6)
    while c<H-9*mm: xs.append(c); c+=g.uniform(15,27)*mm*max(q,.55)
    for i,c in enumerate(xs):
        tl=g.normal(size=2)*.38; e=(X-c+tl[0]*P[...,1]+tl[1]*P[...,2])/mm+7.5*perlin(np.stack([ca*1.0+i*7,sa*1.0,0*a+c*300],-1)+o,seed+5)+1.6*perlin(p/3.4+o,seed+6); dep=ss(-.22,.38,perlin(np.stack([ca*1.1+i*3.7,sa*1.1,0*a],-1)+o,seed+7)+g.uniform(-.10,.12))
        d-=side*dep*q*(.9*np.exp(-np.abs(e)/.5)+1.5*np.exp(-(e/3.8)**2)); cav+=side*dep*np.exp(-np.abs(e)/.55)
    # stretch cracks on the outside of the bend, ragged and short
    bend=ss(-.5,.9,ca); f1,f2,_=worley(np.stack([p[...,0]/4.6,p[...,1]/7,p[...,2]/7],-1)+warp*.8+o,seed); msk=ss(.08,.34,fbm(p/9+o,seed+9,3)+.18*bend-.05)*side; ck=np.exp(-np.clip(f2-f1+.07*perlin(p/.9+o,seed+10),0,9)/.05)*msk; d-=ck*.8*q; cav+=.9*ck
    f1,f2,_=worley(p/1.9+warp*.8+o,seed+2); m2=ss(-.02,.26,fbm(p/7+o+9,seed+3,2))*(1-sm); peb=np.clip(.62-f1,0,1)*m2
    d+=1.6*q*perlin(p/15/q+o,seed+11)+1.0*q*perlin(p/7/q+o,seed+12)+(1-.65*sm)*(.44*perlin(p/3.1+warp*.4+o,seed+13)+.30*peb+.22*perlin(p/1.35+o,seed+14)+.15*perlin(p/.7+o,seed+15))-.35*ss(.30,.42,perlin(p/1.9+o+70,seed+17))*(1-sm)      # last term: pits
    st=np.stack([p[...,0]/7,p[...,1]/.9,p[...,2]/.9],-1); stria=perlin(st+warp*.35+o,seed+16); d+=side*.12*stria*(.35+.65*sm)
    # torn faces: crumbly, coarse, a few bigger lumps standing out
    inn=np.zeros_like(X)
    for i,sg in ((0,-1),(1,1)):
        if not torn[i]: continue
        k=ss(.35,.8,sg*nx[:,None]+.55*perlin(p/4+o,seed+20)+.25*perlin(p/1.4+o,seed+19)); inn=np.maximum(inn,k); rg=lambda sc,j:.30-np.abs(perlin(p/sc+warp*.6+o,seed+j)); w1,w2,_=worley(p/4.2/max(q,.6)+warp*.9+o,seed+21+i); ck=np.exp(-(w2-w1)/.07)*ss(-.1,.2,perlin(p/5+o,seed+22)); rim=1-.8*ss(.55,.95,np.hypot(P[...,1],P[...,2])/r); d+=k*(6.0*q*perlin(p/9/q+o,seed+24)+4.2*q*rg(5.0*max(q,.6),26)+rim*(1.9*rg(1.9,27)+.9*rg(.95,28)+.45*perlin(p/.55+o,seed+25))-1.4*ck*q*rim); cav=cav*(1-k)+k*(.6*ck+.55*ss(.12,-.12,rg(1.9,27)+.4*rg(4.2*max(q,.6),26)))
        N=N*(1-k[...,None])+k[...,None]*np.array([sg,0,0]); d+=k*q*(g.normal()*.10*p[...,1]+g.normal()*.10*p[...,2]-3.6*ss(.55,1.02,np.hypot(P[...,1],P[...,2])/r)*(.35+1.7*np.clip(perlin(p/5+o,seed+29)+.4,0,1)))     # breaks along the axis, on a slant, edges crumbled away
    d*=mm
    if any(torn): d+=.30*r*perlin(P/r*.9+o,seed+30)
    seat=None
    if kern: # soft matter pushed up in a collar round the kernel
        i=int(np.argmin(np.abs(x-kern[0]))); j=int(round(kern[1]/(2*np.pi)*m))%m; c=P[i,j]; e=np.linalg.norm(P-c,axis=-1)/mm; d=d*(1-.75*np.exp(-(e/5.5)**2))+mm*(1.5*np.exp(-((e-5.0+1.0*perlin(p/2.2+o,seed+31))/1.5)**2)-1.9*np.exp(-(e/3.3)**4)); cav=np.clip(cav*(1-.8*np.exp(-(e/6)**2))+.8*np.exp(-((e-3.9)/.7)**2),0,2); seat=(i,j)
    Q=P+N*d[...,None]; h=X/H; Q[...,1]+=-(h*h-.33)*.0032*q*(H/.0395)+.0007*np.sin(X/.009+seed)*q; Q[...,2]+=.0014*np.sin(np.pi*h*.9+seed)*q   # bend: convex on +Y
    tu=np.gradient(Q,axis=0); tv=np.roll(Q,-1,1)-np.roll(Q,1,1); M=nrm(np.cross(tv,tu)); M*=np.sign((M*N).sum(-1).mean()) or 1; M[0]=(-1,0,0); M[-1]=(1,0,0)
    tone=np.clip(.46+.62*fbm(p/17+o,seed+40,3)+.30*perlin(p/3.4+o,seed+41)+.16*stria+.10*(d/mm),0,1)
    return dict(Q=Q,M=M,x=x,m=m,co=P+o*mm,tone=tone,sm=sm*(1-inn),cav=np.clip(cav,0,1.3),inn=inn,seat=seat,rng=g,H=H,r=r,seed=seed)
def _tube(path,rad,k=5): # path (n,3) -> little closed-looking tube
    t=nrm(np.gradient(path,axis=0)); u=nrm(np.cross(t,[.3,.5,.81])); w=np.cross(t,u); a=np.arange(k)*2*np.pi/k; v=path[:,None]+rad[:,None,None]*(u[:,None]*np.cos(a)[None,:,None]+w[:,None]*np.sin(a)[None,:,None]); return v.reshape(-1,3),S['K'].grid_faces(len(path),k,True)
def _dress(G,L,nf,nh): # fibres and seed skins lying on a log, some ends standing free
    g=L['rng']; Q,M=L['Q'],L['M']; n,m=Q.shape[:2]; K=S['K']; straw=[lin(c) for c in ('#9a7c42','#806331','#b0955a','#5e431f')]
    for _ in range(nf):
        k=int(g.integers(9,16)); i=g.uniform(.10,.90)*n; j=g.uniform(0,m); th=g.normal()*1.2; ln=g.uniform(2.5,7.5)*MM/k/2.5e-4; I=[];J=[]; free=g.random()<.18
        for q in range(k): I.append(i); J.append(j); i+=np.cos(th)*ln; j+=np.sin(th)*ln*(2*np.pi*L['r']/m)**-1*2.5e-4; th+=g.normal()*.22
        I=np.clip(np.array(I),1,n-2); J=np.array(J); q=Q[I.astype(int),J.astype(int)%m]; nn=nrm(M[I.astype(int),J.astype(int)%m]); ker=np.array([1,2,3,2,1])/9; q=np.stack([np.convolve(np.pad(q[:,c],2,'edge'),ker,'valid') for c in range(3)],1); t=np.linspace(0,1,k); r0=g.uniform(.07,.20)*MM; sink=g.uniform(-.9,.5)*r0+np.sin(t*g.uniform(3,9)+g.uniform(0,6))*r0*.9; lift=(sink+(np.clip(t-.6,0,1)*g.uniform(.002,.007) if free else 0))[:,None]
        v,f=_tube(q+nn*lift,r0*(1-.45*t)*(1-.5*(t<.05))); G.add(v,f,col=straw[g.integers(4)]*g.uniform(.55,1.),cw=.72,co=v)
    for _ in range(nh): # husk flakes: small thin curled scales half stuck on
        i=int(g.uniform(.1,.9)*n); j=int(g.integers(m)); u,w=np.meshgrid(np.linspace(-1,1,13),np.linspace(-1,1,13),indexing='ij'); uu,ww=u*np.sqrt(1-w*w/2),w*np.sqrt(1-u*u/2); a,b=g.uniform(.7,1.7)*MM,g.uniform(.4,.9)*MM; k=1+.45*perlin(np.stack([np.cos(np.arctan2(ww,uu))*1.7,np.sin(np.arctan2(ww,uu))*1.7,0*uu+i],-1),4); uu,ww=uu*k,ww*k; c=Q[i,j]; nn=M[i,j]; t=nrm(np.cross(nn,g.normal(size=3))); s=np.cross(nn,t); v=c+t*(uu*a)[...,None]+s*(ww*b)[...,None]+nn*((.03+.30*uu*g.uniform(-.2,.8)-.30*ww**2+.12*perlin(np.stack([uu*2,ww*2,0*uu+i],-1),3))*MM)[...,None]
        G.add(v,K.grid_faces(13,13),col=lin(('#93763c','#b39a62','#6a4d22','#83652f')[g.integers(4)]),cw=.8,co=v)
def _solid(G,L): n,m=L['Q'].shape[:2]; f=S['K'].grid_faces(n,m,True); G.add(L['Q'],f,co=L['co'].reshape(-1,3),tone=L['tone'].ravel(),cav=L['cav'].ravel(),inn=L['inn'].ravel(),sm=L['sm'].ravel())
KERN_X=-.40; KERN_A=np.pi/2       # where the kernel sits on the friend: fraction of half length (the trailing end faces the rider), angle (pi/2 = local +Z, kept upward by the roll tracker)
def log_mesh(seed=3,r=.0135,hl=.026,kernel=True,torn=(0,0),fibres=20,husks=8,ds=.00025):
    """Whole log along +X, total length 2*(hl+r). The kernel is part of the mesh (material slot 1)."""
    H=hl+r; L=_log(seed,r,hl,torn,(KERN_X*H,KERN_A) if kernel else None,ds); G=Geo(); _solid(G,L); _dress(G,L,fibres,husks)
    if kernel:
        i,j=L['seat']; c=L['Q'][i,j]; n=nrm(L['Q'][i,j]-np.array([L['Q'][i,j][0],*L['Q'][i].mean(0)[1:]])); v,f,at=_kernel(seed=1); e=nrm(np.array([-.80,.42,0.])); e=nrm(e-n*(e@n)); up=nrm(n+e*.0); x=nrm(e*np.cos(.40)+n*np.sin(.40)); z=-nrm(n-x*(n@x)); y=np.cross(z,x); R=np.stack([x,y,z],1); w=v@R.T+c+n*.0007+x*.0002
        hgt=(w-c)@n; at['dirt']=np.clip(ss(.0026,-.0004,hgt+.0011*perlin(w/.0014,5)),0,1); G.add(w,f,1,**at)
    return G.mesh('friend',[S['stool'],S['kern']])
def chunk_mesh(id=0,r=.0125,hl=.007,ds=None):
    """Torn piece of the friend. 0 keeps one natural end, the others are broken on both."""
    L=_log(60+id,r,hl,(1,0) if id==0 else (1,1),None,ds or (.00024 if r>.008 else .0002)); G=Geo(); _solid(G,L); _dress(G,L,max(3,int(900*r)),2); return G.mesh(f'chunk{id}',[S['stool'],S['kern']])
# ------------------------------------------------------------------ the kernel
def _kernel(seed=1,na=150,nt=130):
    """Dent corn kernel, tip cap at -X, crown at +X, germ side +Z; 10.8 x 8.4 x 4.8 mm."""
    L=5.4; t=.5-.5*np.cos(np.linspace(0,np.pi,nt)); t[0]=0; a=np.arange(na)*2*np.pi/na; T,A=np.meshgrid(t,a,indexing='ij'); top=np.clip((T-.70)/.30,0,1); close=(1-top**2.7)**(1/2.1); tip=np.clip(T/.075,0,1); tip=.6*np.sqrt(1-(1-tip)**2)+.4*tip
    w=(1.10+3.10*ss(.06,.68,T)+.12*np.sin(T*9))*close*tip; h=(.80+1.55*ss(.06,.42,T)+.10*ss(.5,.8,T))*close*tip; sx=lambda c,e:np.sign(c)*np.abs(c)**(2/e); e=2.35; y=w*sx(np.cos(A),e); z=h*sx(np.sin(A),e); x=(T*2-1)*L; p=np.stack([x,y,z],-1); o=np.array([seed*3.1,seed*1.7,0])
    k_=lambda t:ss(.72,.9,t)*6*np.abs(perlin(np.stack([np.cos(A)*5,np.sin(A)*5,T*2],-1)+o,seed+8)); neck=np.exp(-((T-.112)/.022)**2); y*=1-.05*neck; z*=1-.06*neck                                                       # waist above the tip cap
    dent=np.exp(-((y/2.15)**2+((z+.15)/1.0)**2)**1.3)*ss(.72,.97,T); ang=np.arctan2(z*1.9,y); cr=perlin(np.stack([np.cos(ang)*2.4,np.sin(ang)*2.4,x*.25],-1)+o,seed); x=x-dent*(1.25+.5*cr)-.18*np.abs(cr)*ss(.8,1,T)
    gy=(y+.12)/1.55; gx=(T-.40)/.27; ge=gx*gx+gy*gy; face=ss(.15,.7,np.sin(A)); germ=face*ss(1.6,.45,ge); z=z-germ*.45+face*.26*np.exp(-(gy/.38)**2)*ss(1.,.4,np.abs(gx))
    q=np.stack([x,y,z],-1); n=nrm(np.stack([0*x,y/(w+.3)**2,z/(h+.3)**2],-1)); long=perlin(np.stack([x*.16,y*1.5,z*1.5],-1)+o,seed+2); q=q+n*(.24*perlin(q*.33+o,seed+1)+.06*long*ss(.1,.3,T)+.05*perlin(q*.95+o,seed+4)+.035*perlin(q*2.6+o,seed+5)+.10*perlin(q*2.2+o,seed+6)*ss(.13,.09,T)-.05*np.abs(cr)*k_(T))[...,None]; q[...,1]+=.10*(T-.5)**2*3; q[0]=q[0].mean(0); q[-1]=q[-1].mean(0)
    f=S['K'].grid_faces(nt,na,True); k1=np.clip(ss(.135,.095,T)+.60*germ,0,1); k2=np.clip(ss(.70,.99,T+.05*long)+.55*dent,0,1); dirt=np.clip(.75*np.exp(-((T-.125)/.02)**2)+.35*face*np.exp(-((ge-1.1)/.16)**2)+.5*dent*ss(-.1,.4,cr),0,1)*ss(-.35,.3,perlin(q*.9+o,seed+7)); v=q.reshape(-1,3)*MM
    return v,f,dict(co=v+seed*.01,k1=k1.ravel(),k2=k2.ravel(),dirt=dirt.ravel()*.55)
def kernel(seed=1): v,f,at=_kernel(seed); G=Geo(); G.add(v,f,1,**at); return G.mesh('kernel',[S['stool'],S['kern']])
# ------------------------------------------------------------------ crumbs
def _ico(n): import bmesh; b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=n,radius=1); v=np.array([x.co for x in b.verts]); f=np.array([[l.index for l in q.verts] for q in b.faces]); b.free(); return v,f
def crumbs(points,sizes,seed=0,rot=None,tone=None,name='crumbs',lod=None):
    """Loose bits of friend at points (n,3), sizes = radius in metres (scalar or n). rot: optional (n,3,3). Same seed = same shapes and tumbling base, so pass points in a stable order."""
    P=np.atleast_2d(np.asarray(points,np.float32)); n=len(P); g=np.random.default_rng(seed); r=np.broadcast_to(np.asarray(sizes,np.float32),(n,)); lod=lod or (5 if n<60 else 4 if n<500 else 3 if n<5000 else 2); key=('ico',lod)
    if key not in S:
        v,f=_ico(lod); B=[]
        for i in range(10): w1,w2,_=worley(v*1.1+.3*perlin(v*1.3,i)[:,None]+i*9,i); ck=np.exp(-(w2-w1)/.10)*ss(-.2,.2,perlin(v*1.4+i,i+40)); k=1+.85*perlin(v*.85+i*5,i)+.32*perlin(v*1.9+i,i)-.20*ck+.13*perlin(v*4+i,i)+(.05*perlin(v*8+i,i) if lod>3 else 0); B.append((v*k[:,None],ck))
        S[key]=(np.array([b[0] for b in B],np.float32),np.array([b[1] for b in B],np.float32),f)
    V,C,f=S[key]; j=g.integers(10,size=n); q=nrm(g.normal(size=(n,4))); a,b,c,d=q.T; R=np.stack([1-2*(c*c+d*d),2*(b*c-a*d),2*(b*d+a*c),2*(b*c+a*d),1-2*(b*b+d*d),2*(c*d-a*b),2*(b*d-a*c),2*(c*d+a*b),1-2*(b*b+c*c)],1).reshape(n,3,3); sc=np.exp(g.normal(size=(n,3))*.38); L=V[j]*sc[:,None]*r[:,None,None]; W=np.einsum('nij,nkj->nki',R,L); W=W if rot is None else np.einsum('nij,nkj->nki',rot,W)
    t=np.clip(g.normal(.5,.22,n),0,1) if tone is None else np.broadcast_to(tone,(n,)); m=V.shape[1]; F=(f[None]+np.arange(n)[:,None,None]*m).reshape(-1,3); G=Geo(); G.add(W+P[:,None],F,co=(L+g.uniform(-1,1,(n,1,3))).reshape(-1,3),tone=np.repeat(t,m),cav=C[j].ravel()*.7,inn=np.repeat(g.random(n)**2*.8,m)); me=G.mesh(name,[S['stool'],S['kern']]); return S['K'].link(D.objects.new(name,me))
# ------------------------------------------------------------------ paper
def _basis(n,t): # uniform cubic B-spline on n nodes, end rows by linear extrapolation; t in 0..1 -> (len(t),n) values and derivatives (per unit t)
    x=np.clip(np.asarray(t,float),0,1)*(n-1); i=np.minimum(x.astype(int),n-2); f=x-i; b=np.stack([(1-f)**3,3*f**3-6*f*f+4,-3*f**3+3*f*f+3*f+1,f**3],1)/6; d=np.stack([-(1-f)**2/2,(3*f*f-4*f)/2,(-3*f*f+2*f+1)/2,f*f/2],1)*(n-1); W=np.zeros((2,len(x),n+2)); r=np.arange(len(x))
    for k in range(4): W[0][r,i+k]+=b[:,k]; W[1][r,i+k]+=d[:,k]
    for M in W: M[:,1]+=2*M[:,0]; M[:,2]-=M[:,0]; M[:,n]+=2*M[:,n+1]; M[:,n-1]-=M[:,n+1]
    return W[0][:,1:-1],W[1][:,1:-1]
def _sheet(rows,cols,size,seed,res,fib): # everything about a sheet that does not change from frame to frame
    key=('sheet',rows,cols,size,seed,res,fib)
    if key in S: return S[key]
    g=np.random.default_rng(seed+90); l,w=size; nu,nv=int(l/res)+1,int(w/res)+1; tu,tv=np.linspace(0,1,nu),np.linspace(0,1,nv); U,V=np.meshgrid(tu*l,tv*w,indexing='ij'); p=np.stack([U,V,0*U],-1)/MM; o=np.array([seed*13.7,seed*5.1,0]); s=seed
    n1=lambda a,b,k,z=0:perlin(np.stack([U/MM/a,V/MM/b,0*U+z],-1)+o,s+k)
    # torn outline: pull the border in and out, more on the torn long sides; short ends keep perforation tabs
    e=lambda x,k:(3.4*perlin(np.stack([x/MM/15,0*x+k*9,0*x],-1)+o,s+22)+1.7*perlin(np.stack([x/MM/6,0*x+k*9,0*x],-1)+o,s+20)+.55*perlin(np.stack([x/MM/1.7,0*x+k*9,0*x],-1)+o,s+21))*MM; bu=lambda d:np.exp(-(d/(6*MM))**2); perf=lambda x:.45*MM*(ss(.25,.4,np.abs(x/MM/4.2%1-.5))-.5)
    du=(e(tv*w,1)+perf(tv*w))[None]*bu(U)+(e(tv*w,2)+perf(tv*w))[None]*bu(l-U); dv=e(tu*l,3)[:,None]*bu(V)+e(tu*l,4)[:,None]*bu(w-V)
    ed=np.minimum(np.minimum(U,l-U),np.minimum(V,w-V))
    # height fields, metres: quilting (pillows between dotted diamond lines), soft wet wrinkles, buckles across each direction
    q1,q2=(U+V)/(9*MM),(U-V)/(9*MM); a1,a2=np.abs(q1%1-.5)*2,np.abs(q2%1-.5)*2; line=np.maximum(ss(.80,.97,a1)*ss(-.2,.5,np.cos(q2*2*np.pi*5)),ss(.80,.97,a2)*ss(-.2,.5,np.cos(q1*2*np.pi*5))); emb=(.30*np.minimum(1-a1,1-a2)**.6-.34*line)*MM
    w1,w2,_=worley(p/6.5+.5*np.stack([n1(5,5,30),n1(5,5,31),0*U],-1)+o,s+32); crease=np.exp(-(w2-w1)/.10)*ss(-.25,.25,n1(16,16,33)); w1,w2,_=worley(p/2.7+.6*np.stack([n1(3,3,30),n1(3,3,31),0*U],-1)+o,s+40); fine=np.exp(-(w2-w1)/.13)*ss(-.12,.22,n1(8,8,41)); soft=(.60*n1(9,9,34)+.34*n1(3.6,3.6,35)-.42*crease-.20*fine+.10*n1(1.3,1.3,36))*MM; rid=lambda a,b,k,th:(lambda c_,s_:np.clip(1-3.2*np.abs(perlin(np.stack([(U*c_-V*s_)/MM/a,(U*s_+V*c_)/MM/b,0*U],-1)+.25*np.stack([n1(4,4,60),n1(4,4,61),0*U],-1)+o,s+k)),0,1)**2.5*ss(-.12,.22,n1(11,11,k+10)))(np.cos(th),np.sin(th)); soft=soft+(.42*rid(3.2,15,70,.35)+.34*rid(2.6,13,71,-.6)+.30*rid(2.2,9,72,1.4))*MM; ru=1-2*np.abs(n1(3.4,11,37)*1.6); rv=1-2*np.abs(n1(11,3.4,38)*1.6); gap=ss(.0,.35,n1(12,12,39)+.10)*(.12+.4*np.exp(-(ed/(3*MM))**2))*MM
    fv_,fn_=0*U,0*U
    for j in range(3):
        c0=w*(.24+.26*j)+w*.30*perlin(np.stack([U/l*2.2,0*U+j*5,0*U],-1)+o,s+80)+(U-l/2)*g.normal()*.10; dd=(V-c0)/(1.35*MM); am=ss(-.10,.22,perlin(np.stack([U/l*3.1,0*U+j*7,0*U],-1)+o,s+81)+g.uniform(-.06,.10)); fv_-=am*2.7*MM*1.65*dd*np.exp(-dd*dd/2); fn_+=am*.50*MM*np.tanh(1.4*dd)*np.exp(-dd*dd/10)
    # frayed fibres round the border
    m=int(fib*2*(l+w)/MM); x=g.uniform(0,2*(l+w),m*4); tuft=perlin(np.stack([x/MM/1.6,0*x,0*x],-1)+o,s+50)+.6*perlin(np.stack([x/MM/9,0*x+3,0*x],-1)+o,s+51)+g.normal(size=4*m)*.10; x=np.sort(x[np.argsort(-tuft)[:m]]); k=9; end=lambda c:c<l; ru0=np.where(x<l,x,np.where(x<l+w,l,np.where(x<2*l+w,x-l-w,0))); rv0=np.where(x<l,0,np.where(x<l+w,x-l,np.where(x<2*l+w,w,x-2*l-w))); ou=np.where(x<l,0,np.where(x<l+w,1,np.where(x<2*l+w,0,-1))); ov=np.where(x<l,-1,np.where(x<l+w,0,np.where(x<2*l+w,1,0))); th=np.arctan2(ov,ou)+g.normal(size=m)*.75; ln=np.exp(g.normal(size=m)*.5)*1.15*MM*np.where(g.random(m)<.05,2.6,1); inset=g.uniform(.3,1.6,m)*MM; T=np.linspace(0,1,k); curl=g.normal(size=m)*1.5; ang=th[:,None]+curl[:,None]*T; stp=(ln/(k-1))[:,None]; ox=np.concatenate([np.zeros((m,1)),np.cumsum(np.cos(ang[:,1:])*stp,1)],1); oy=np.concatenate([np.zeros((m,1)),np.cumsum(np.sin(ang[:,1:])*stp,1)],1); oz=(g.normal(size=m)*.45)[:,None]*(T**1.6)*ln[:,None]+(g.normal(size=m)*.12)[:,None]*np.sin(T*5)*ln[:,None]
    fu=ru0-ou*inset; fv=rv0-ov*inset; B0,B1=_basis(rows,fu/l); C0,C1=_basis(cols,fv/w); rad=np.outer(g.uniform(.009,.026,m)*MM,1-.6*T)
    Z=dict(size=size,nu=nu,nv=nv,Bu=_basis(rows,tu),Bv=_basis(cols,tv),du=du,dv=dv,emb=emb,soft=soft,ru=ru,rv=rv,gap=gap,ed=ed,U=U,V=V,line=line,fv=fv_,fn=fn_,F=(B0,B1,C0,C1,ox,oy,oz,rad,m,k)); S[key]=Z; return Z
def paper_geo(nodes,size=None,wet=1.,seed=0,res=.0004,fib=1.3):
    X=np.asarray(nodes,float); r,c=X.shape[:2]; size=size or ((r-1)*.0063,(c-1)*.0056); Z=_sheet(r,c,tuple(size),seed,res,fib); l,w=size; (B,Bd),(C,Cd)=Z['Bu'],Z['Bv']; t2=lambda M,N:np.einsum('ij,jkc,lk->ilc',M,X,N,optimize=True); P=t2(B,C); Pu=t2(Bd,C)/l; Pv=t2(B,Cd)/w; n=nrm(np.cross(Pu,Pv)); lu,lv=np.linalg.norm(Pu,axis=-1),np.linalg.norm(Pv,axis=-1)
    W=np.asarray(wet,float); W=np.einsum('ij,jk,lk->il',B,W,C) if W.ndim==2 else np.full(P.shape[:2],float(W)); W=np.clip(W,0,1)
    au=np.minimum(1.,1.5*np.sqrt(np.clip(1-lu,0,1)))*MM; av=np.minimum(1.,1.5*np.sqrt(np.clip(1-lv,0,1)))*MM                     # a sheet pushed shorter than itself buckles: amplitude ~ sqrt(missing length)
    h=Z['emb']*(1-.72*W)+Z['soft']*(.25+.75*W)+(Z['ru']*au+Z['rv']*av)*.55; base=P+Pu*Z['du'][...,None]+Pv*(Z['dv']+Z['fv']*W)[...,None]+n*(Z['fn']*W)[...,None]; g=Z['gap']*(1.4-.6*W); return Z,[base+n*(h+g)[...,None],base+n*(h*.86-g)[...,None]],W,(X,)
def _paper_arrays(nodes,**kw):
    Z,sh,W,(X,)=paper_geo(nodes,**kw); K=S['K']; nu,nv=Z['nu'],Z['nv']; f=K.grid_faces(nu,nv); N=nu*nv; B0,B1,C0,C1,ox,oy,oz,rad,m,k=Z['F']; l,w=Z['size']
    e=lambda M,Nn:np.einsum('ij,jkc,ik->ic',M,X,Nn,optimize=True); p=e(B0,C0); a=nrm(e(B1,C0)); b=e(B0,C1); n=nrm(np.cross(a,b)); b=np.cross(n,a); q=p[:,None]+a[:,None]*ox[...,None]+b[:,None]*oy[...,None]+n[:,None]*oz[...,None]; t=nrm(np.gradient(q,axis=1)); u=nrm(np.cross(t,n[:,None]+.01)); v=np.cross(t,u); an=np.arange(3)*2*np.pi/3; T=q[:,:,None]+rad[:,:,None,None]*(u[:,:,None]*np.cos(an)[:,None]+v[:,:,None]*np.sin(an)[:,None]); i=np.arange(k-1)[:,None]*3+np.arange(3); j=np.arange(k-1)[:,None]*3+(np.arange(3)+1)%3; ff=np.stack([i,j,j+3,i+3],-1).reshape(-1,4); ff=(ff[None]+np.arange(m)[:,None,None]*k*3).reshape(-1,4); fw=np.full(m*k*3,float(W.mean()))
    V=np.concatenate([sh[0].reshape(-1,3),sh[1].reshape(-1,3),T.reshape(-1,3)]); uvw=np.concatenate([np.stack([Z['U'],Z['V'],0*Z['U']],-1).reshape(-1,3),np.stack([Z['U'],Z['V'],0*Z['U']+.05],-1).reshape(-1,3),np.zeros((m*k*3,3))]); return V,(lambda:np.concatenate([f,f+N,ff+2*N])),dict(co=uvw,ed=np.concatenate([Z['ed'].ravel()]*2+[np.full(m*k*3,1.)]),wet=np.concatenate([W.ravel()]*2+[fw]),line=np.concatenate([Z['line'].ravel()]*2+[np.zeros(m*k*3)]))
def paper_from_nodes(nodes,size=None,wet=1.,seed=0,res=.0004,fib=1.3,name='paper',ob=None):
    """Two-ply tissue through a node sheet (rows,cols,3). size=(length along rows, width along cols) at rest, metres; wet 0..1 or per node. ob: update this object in place."""
    V,F,at=_paper_arrays(nodes,size=size,wet=wet,seed=seed,res=res,fib=fib)
    if ob is None or len(ob.data.vertices)!=len(V): o=S['K'].mesh(name,V,F(),S['paper'],attrs=at); S['K'].remove(ob) if ob else None; return o
    me=ob.data; me.vertices.foreach_set('co',V.astype(np.float32).ravel()); me.attributes['wet'].data.foreach_set('value',at['wet'].astype(np.float32)); me.update(); return ob
# ------------------------------------------------------------------ materials
def _mats(K):
    c=K.srgb
    # --- the friend
    m=K.Mat('stool'); co=(m.attr('co'),'Vector'); tone=(m.attr('tone'),'Fac'); cav=(m.attr('cav'),'Fac'); inn=(m.attr('inn'),'Fac'); cw=(m.attr('cw'),'Fac'); col=(m.attr('col'),'Vector')
    n1=m.noise(co,420,5,.62); n2=m.noise(co,1900,4,.65); st=m.n('Mapping',Vector=co,Scale=(170,1500,1500)); fib=m.noise(st,1.,3,.6,.6); t=m.math('ADD',tone,m.math('MULTIPLY',m.math('SUBTRACT',(n1,0),.5),.85)); t=m.math('ADD',t,m.math('MULTIPLY',m.math('SUBTRACT',(n2,0),.5),.45))
    skin=(m.ramp(t,[(0.,c('#1f1209')),(.27,c('#3f2811')),(.50,c('#63441e')),(.74,c('#86662d')),(1.,c('#a28545'))]),0); raw=(m.ramp(m.math('ADD',(n1,0),m.math('MULTIPLY',m.math('SUBTRACT',(n2,0),.5),.9)),[(.15,c('#3a2510')),(.42,c('#6c4d24')),(.62,c('#8c6a34')),(.88,c('#ad8e52'))]),0)
    fl=m.ramp((fib,0),[(.60,0.),(.72,1.)]); skin=m.mix(m.math('MULTIPLY',(fl,0),.42),skin,c('#a5854a')); sp=m.noise(co,1150,2,.5); skin=m.mix(m.math('MULTIPLY',(m.ramp((sp,0),[(.66,0.),(.70,1.)]),0),.8),skin,c('#150b06')); edge=m.math('MULTIPLY',m.math('SUBTRACT',m.math('ADD',inn,m.math('MULTIPLY',m.math('SUBTRACT',(n1,0),.5),.9)),.30),2.2,clamp=True); b=m.mix(edge,skin,raw); b=m.mix(m.math('MULTIPLY',cav,.62,clamp=True),b,c('#170b05')); b=m.mix(cw,b,col)
    n3=m.noise(co,3600,3,.7); grit=m.math('ADD',m.math('MULTIPLY',(n2,0),.75),m.math('MULTIPLY',(n3,0),.40)); h=m.math('ADD',grit,m.math('ADD',(n1,0),m.math('MULTIPLY',(fib,0),.45))); base=m.bump(h,.00030,1.); sm=(m.attr('sm'),'Fac'); wave=m.bump(m.math('ADD',(m.noise(co,800,3,.6),0),m.math('MULTIPLY',(n2,0),.45)),.00022,m.math('SUBTRACT',.9,m.math('MULTIPLY',sm,.6)))        # the film lies smoother than the matter under it
    pat=m.ramp(m.math('ADD',(m.noise(co,300,4,.65),0),m.math('MULTIPLY',sm,.12)),[(.40,0.),(.60,1.)]); film=m.t.nodes.new('ShaderNodeValue'); film.outputs[0].default_value=1.; film.name='film'; lp=m.n('LightPath'); dry=m.math('LESS_THAN',(lp,'Transmission Depth'),.5); on=m.math('MULTIPLY',film,dry)   # seen through a water surface: no film, no gloss
    p=m.n('BsdfPrincipled',Base_Color=b,Roughness=m.math('ADD',.42,m.math('MULTIPLY',(n1,0),.25)),Subsurface_Weight=.22,Subsurface_Radius=(1.,.52,.20),Subsurface_Scale=.0013,Specular_IOR_Level=m.math('MULTIPLY',on,.45),Coat_IOR=1.36,Coat_Normal=wave,Normal=base); m.set(p.inputs['Coat Weight'],m.math('MULTIPLY',on,m.math('ADD',.34,m.math('MULTIPLY',(pat,0),.66)))); m.set(p.inputs['Coat Roughness'],m.math('ADD',.06,m.math('MULTIPLY',m.math('SUBTRACT',1.,(pat,0)),.26))); S['stool']=m.out(p); S['films']=[film]
    # --- kernel: waxy hull over starch, lit through
    m=K.Mat('kernel'); co=(m.attr('co'),'Vector'); k1=(m.attr('k1'),'Fac'); k2=(m.attr('k2'),'Fac'); dirt=(m.attr('dirt'),'Fac'); n1=m.noise(co,330,4,.55); n2=m.noise(co,1500,3,.6)
    b=m.mix(m.ramp((n1,0),[(.25,0.),(.75,1.)]),c('#edb626'),c('#f8d244')); b=m.mix(m.math('MULTIPLY',k2,.55),b,c('#f8dc83')); b=m.mix(k1,b,c('#e8d3a4')); b=m.mix(m.math('MULTIPLY',dirt,m.math('ADD',.4,(n2,0)),clamp=True),b,c('#4a2c10'))
    ms=m.n('Mapping',Vector=co,Scale=(90,7000,900),Rotation=(.3,.5,.55)); s1=m.ramp((m.noise(ms,1.,0,.5),0),[(.70,0.),(.74,1.)]); hh=m.math('ADD',m.math('MULTIPLY',(s1,0),-.45),m.math('ADD',m.math('MULTIPLY',(n1,0),1.3),m.math('MULTIPLY',(n2,0),.25))); nb=m.bump(hh,.00009,.8); film=m.t.nodes.new('ShaderNodeValue'); film.outputs[0].default_value=1.; film.name='film'; lp=m.n('LightPath'); on=m.math('MULTIPLY',film,m.math('LESS_THAN',(lp,'Transmission Depth'),.5))
    p=m.n('BsdfPrincipled',Base_Color=b,Roughness=m.math('ADD',.22,m.math('MULTIPLY',m.math('MAXIMUM',dirt,k1),.35)),Subsurface_Weight=.9,Subsurface_Radius=(1.,.80,.20),Subsurface_Scale=.0026,Coat_IOR=1.4,Coat_Roughness=m.math('ADD',.05,m.math('MULTIPLY',(m.ramp((n1,0),[(.45,0.),(.62,1.)]),0),.16)),Normal=nb,Specular_IOR_Level=m.math('MULTIPLY',on,.5)); m.set(p.inputs['Coat Weight'],m.math('MULTIPLY',on,m.math('SUBTRACT',.9,m.math('MULTIPLY',k1,.5)))); tl=m.n('BsdfTranslucent',Color=m.mix(m.math('MULTIPLY',dirt,.8),m.mix(m.math('MAXIMUM',k1,m.math('MULTIPLY',k2,.5)),(.97,.80,.26,1),(.96,.88,.62,1)),(.35,.2,.08,1)),Normal=nb); mx=m.n('MixShader',Fac=.26); m.set(mx.inputs[1],p); m.set(mx.inputs[2],tl); S['kern']=m.out(mx); S['films'].append(film)
    # --- tissue: scatters both ways, half clear once soaked; plies overlap and brighten
    m=K.Mat('paper'); co=(m.attr('co'),'Vector'); ed=(m.attr('ed'),'Fac'); wet=(m.attr('wet'),'Fac'); line=(m.attr('line'),'Fac'); mp=m.n('Mapping',Vector=co,Scale=(2600,420,1000)); crepe=m.noise(mp,1.,3,.6,.4); cl=m.noise(co,240,4,.6); fz=m.noise(m.n('Mapping',Vector=co,Scale=(1500,1500,1500)),1.,4,.7,1.5); web=m.noise(co,5200,2,.6,.8)
    film=m.t.nodes.new('ShaderNodeValue'); film.outputs[0].default_value=1.; film.name='film'; lp=m.n('LightPath'); on=m.math('MULTIPLY',m.math('MULTIPLY',film,m.math('LESS_THAN',(lp,'Transmission Depth'),.5)),wet)
    hh=m.math('ADD',m.math('MULTIPLY',(crepe,0),1.),m.math('MULTIPLY',(web,0),.35)); nb=m.bump(hh,.00030,.85); cn=m.bump(m.math('ADD',hh,(m.noise(co,900,2,.5),0)),.00022,.9); white=m.mix(wet,(.86,.86,.85,1),(.80,.81,.80,1)); d=m.n('BsdfDiffuse',Color=white,Normal=nb); floc=m.ramp(m.math('ADD',m.math('MULTIPLY',(m.noise(co,1100,4,.6),0),.6),m.math('MULTIPLY',(cl,0),.4)),[(.30,.74),(.64,1.)]); tl=m.n('BsdfTranslucent',Color=m.mix(1.,m.mix(wet,(.80,.79,.77,1),(.88,.88,.86,1)),(floc,0),'MULTIPLY'),Normal=nb); body=m.n('MixShader'); m.set(body.inputs[0],m.math('ADD',.36,m.math('MULTIPLY',wet,.06))); m.set(body.inputs[1],d); m.set(body.inputs[2],tl)
    gl=m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=m.math('ADD',.16,m.math('MULTIPLY',(cl,0),.40)),Normal=cn); fr=m.n('Fresnel',IOR=1.33); wt=m.n('MixShader'); m.set(wt.inputs[0],m.math('MULTIPLY',m.math('MULTIPLY',on,fr),.55)); m.set(wt.inputs[1],body); m.set(wt.inputs[2],gl)
    thin=m.math('ADD',m.math('MULTIPLY',(m.ramp((cl,0),[(.38,0.),(.60,1.)]),0),.34),m.math('ADD',.08,m.math('MULTIPLY',(web,0),.22))); clear=m.math('MULTIPLY',wet,thin); clear=m.math('ADD',clear,m.math('MULTIPLY',line,.05)); lim=m.math('ADD',m.math('MULTIPLY',m.math('SUBTRACT',(m.noise(co,430,3,.55,.5),0),.40),.0075),m.math('MULTIPLY',m.math('SUBTRACT',(fz,0),.5),.0016)); hole=m.math('MULTIPLY',m.math('SUBTRACT',(m.noise(co,95,2,.5),0),m.math('MULTIPLY',wet,.27)),.030); ed=m.math('MINIMUM',ed,m.math('ADD',hole,.0004)); rim=m.math('SUBTRACT',1.,m.math('MULTIPLY',m.math('SUBTRACT',ed,lim),1/.00035,clamp=True)); a=m.math('MAXIMUM',clear,rim,clamp=True)
    tr=m.n('BsdfTransparent',Color=(.97,.98,.98,1)); mx=m.n('MixShader'); m.set(mx.inputs[0],a); m.set(mx.inputs[1],wt); m.set(mx.inputs[2],tr); S['paper']=m.out(mx); S['films'].append(film)
def submerged(on=True):
    for n in S['films']: n.outputs[0].default_value=0. if on else 1.
# ------------------------------------------------------------------ orientation
def _basis0(ax,roll=0.): # no history: local +Z as upright as the axis allows
    x=nrm(np.asarray(ax,float)); z=np.array([0,0,1.])+np.array([.25,.18,0]); z=nrm(z-x*(x@z)); y=np.cross(z,x); c,s=math.cos(roll),math.sin(roll); return np.stack([x,y*c+z*s,z*c-y*s],1)
def track(seq):
    """Carry each body's frame along with its axis (no spin of its own), with the solver's roll added, a slow righting to 'kernel up' and a little rocking."""
    if isinstance(seq,str): seq=sorted(glob.glob(seq+'/f*.npz'))
    R={}; last={}
    for f,z in enumerate(seq):
        b=np.load(z)['bod'] if isinstance(z,str) else np.asarray(z['bod'],np.float32)
        for q in np.asarray(b,np.float32):
            k=(int(q[8]),int(q[9]));
            if k[0]==0: continue
            x=nrm(q[3:6].astype(float)); ro=float(q[13]) if len(q)>13 else 0.
            if k not in last: M=_basis0(x,ro)
            else:
                M,r0=last[k]; a=M[:,0]; v=np.cross(a,x); c=float(a@x); Q=np.eye(3) if c>1-1e-10 else (Matrix.Rotation(math.pi,3,M[:,2]) if c<-.9999 else Quaternion(nrm(v),math.acos(max(-1,min(1,c)))).to_matrix()); M=np.array(Q)@M; sg=(k[1]*1.7+k[0])%6.28
                up=np.array([0,0,1.])-x*x[2]; m=np.linalg.norm(up); e=math.atan2(np.cross(M[:,2],up)@x,M[:,2]@up) if m>1e-6 else 0.; e+=.22*math.sin(f*.083+sg)+.10*math.sin(f*.21+2*sg); da=(ro-r0)+(.045*m*m*e if k[0] in (1,) else .02*math.sin(f*.05+sg)+.03); M=np.array(Matrix.Rotation(da,3,x))@M; M=np.stack([x,nrm(np.cross(M[:,2],x)),0*x],1); M[:,2]=np.cross(M[:,0],M[:,1])
            last[k]=(M,ro); R[q[:6].tobytes()]=M
    S['track'].update(R)
def pose(q): # bod row -> location, rotation matrix
    q=np.asarray(q,np.float32); M=S['track'].get(q[:6].tobytes()); return q[:3].astype(float),_basis0(q[3:6],q[13] if len(q)>13 else 0.) if M is None else M
# ------------------------------------------------------------------ build and draw
def build(K,seq=None,paper=None,film=1.):
    global S; S=dict(K=K,track={},ob={},me={},paper_size=dict(paper or {0:(.12,.045)})); _mats(K); track(seq) if seq is not None else None; [n.outputs[0].__setattr__('default_value',film) for n in S['films']]
def body_mesh(kind,id,r,hl):
    k=(kind,id)
    if k not in S['me']: S['me'][k]=(log_mesh(3+id,r,hl,kernel=id==0) if kind==1 else kernel(1+id*0) if kind==3 else chunk_mesh(id,r,hl),r)
    return S['me'][k]
def _key(o,poses): # three keys, straight lines: rigid motion blur at almost no cost
    o.animation_data_clear(); last=None
    for f,(p,M) in enumerate(poses):
        q=Matrix(np.asarray(M).tolist()).to_quaternion(); (q.negate() if last is not None and q.dot(last)<0 else None); last=q.copy(); o.location=p; o.rotation_quaternion=q; o.keyframe_insert('location',frame=f); o.keyframe_insert('rotation_quaternion',frame=f)
    for fc in S['K'].fcurves(o):
        for kp in fc.keyframe_points: kp.interpolation='LINEAR'
def _fit(A,B): # rigid motion A->B (Kabsch)
    a,b=A.mean(0),B.mean(0); U,_,V=np.linalg.svd((A-a).T@(B-b)); d=np.sign(np.linalg.det(V.T@U.T)); return a,b,V.T@np.diag([1,1,d])@U.T
def _get(z,k):
    try: return np.asarray(z[k]) if z is not None and k in (z.files if hasattr(z,'files') else z) else None
    except KeyError: return None
def draw(K,cur,prev=None,nxt=None,wet=1.,deform=False):
    """Place everything for one frame. wet: number, or {paper id: number or node array}. deform=True gives the paper true per-vertex blur (dearer)."""
    rows=lambda z:{(int(q[8]),int(q[9])):q for q in _get(z,'bod')} if _get(z,'bod') is not None else {}
    C,A,B=rows(cur),rows(prev),rows(nxt); seen=set()
    for k,q in C.items():
        if k[0]==0: continue
        me,r=body_mesh(k[0],k[1],float(q[6]),float(q[7])); o=S['ob'].get(k)
        if o is None: o=S['ob'][k]=K.link(D.objects.new(me.name,me)); o.rotation_mode='QUATERNION'
        s=float(q[6])/r; o.scale=(s,s,s); p=pose(q); a=pose(A[k]) if k in A else None; b=pose(B[k]) if k in B else None; mir=lambda u:(2*p[0]-u[0],p[1]); _key(o,[a or (mir(b) if b else p),p,b or (mir(a) if a else p)]); o.hide_render=False; seen.add(k)
    for n in (cur.files if hasattr(cur,'files') else cur):
        if not n.startswith('pap'): continue
        i=int(n[3:] or 0); k=('pap',i); X=_get(cur,n).astype(float); W=wet.get(i,1.) if isinstance(wet,dict) else wet; o=S['ob'].get(k); c=X.reshape(-1,3).mean(0)
        o=S['ob'][k]=paper_from_nodes(X-c,S['paper_size'].get(i),W,seed=i,ob=o,name=n); o.rotation_mode='QUATERNION'; a,b=_get(prev,n),_get(nxt,n); ok=lambda Y:Y is not None and Y.shape==X.shape; I=np.eye(3); P=[]
        if deform:
            v=((b if ok(b) else X)-(a if ok(a) else X))*24/max(1,ok(a)+ok(b)); Z=_sheet(*X.shape[:2],tuple(S['paper_size'].get(i) or ((X.shape[0]-1)*.0063,(X.shape[1]-1)*.0056)),i,.0004,1.3); vv=np.einsum('ij,jkc,lk->ilc',Z['Bu'][0],v,Z['Bv'][0],optimize=True).reshape(-1,3); F=Z['F']; vf=np.einsum('ij,jkc,ik->ic',F[0],v,F[2],optimize=True).repeat(F[9]*3,0); me=o.data; at=me.attributes.get('velocity') or me.attributes.new('velocity','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',np.concatenate([vv,vv,vf]).astype(np.float32).ravel()); o.animation_data_clear(); o.location=c; o.rotation_quaternion=(1,0,0,0)
        else:
            for Y in (a,b):
                if ok(Y): _,y,R=_fit(X.reshape(-1,3),Y.reshape(-1,3).astype(float)); P.append((y,R))
                else: P.append(None)
            m=lambda u:(2*c-u[0],u[1].T); _key(o,[P[0] or (m(P[1]) if P[1] else (c,I)),(c,I),P[1] or (m(P[0]) if P[0] else (c,I))])
        o.hide_render=False; seen.add(k)
    for k,o in S['ob'].items():
        if k not in seen: o.hide_render=True
