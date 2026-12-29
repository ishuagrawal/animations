"""The White Lagoon: a real bathroom and toilet, and inside the bowl porcelain cliffs with drapery folds and rimstone ledges at the water. build(K,L) makes everything;
L = layouts.bowl (the china is meshed from the same distance function the water runs against).
World metres: trap inlet at the origin, tank toward +X, floor at ZF."""
import os, numpy as np
ZF=-.155; ZC=ZF+2.40; XW=.350; XF=-1.60; YR=-.47; YL=1.18            # floor, ceiling, wall behind the tank, wall with the door, near wall, window wall
CACHE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/cache/bowl/'
# ---------------- meshing a distance function ----------------
def surface(fn,lo,hi,h,coarse=6,band=1.6,proj=3):
    """Surface nets on fn(x,y,z)>0 = air, then Newton steps onto the true surface. Quads face the air."""
    lo=np.array(lo,float); n=(np.ceil((np.array(hi)-lo)/(h*coarse)).astype(int)*coarse)+1; g=[lo[i]+np.arange(n[i])*h for i in range(3)]
    C=fn(*np.meshgrid(*[q[::coarse] for q in g],indexing='ij')).astype(np.float32); D=C
    for a in range(3): # linear upsample of the coarse field
        k=np.arange(n[a])/coarse; i=np.minimum(k.astype(int),D.shape[a]-2); w=(k-i).astype(np.float32); s=[1,1,1]; s[a]=-1; w=w.reshape(s); D=np.take(D,i,a)*(1-w)+np.take(D,i+1,a)*w
    m=np.abs(D)<h*coarse*band; I=np.nonzero(m); v=np.empty(len(I[0]),np.float32)
    for a in range(0,len(v),400000): j=slice(a,a+400000); v[j]=fn(g[0][I[0][j]],g[1][I[1][j]],g[2][I[2][j]])
    D[m]=v; s=D>0; c=[s[i:n[0]-1+i,j:n[1]-1+j,k:n[2]-1+k] for i in (0,1) for j in (0,1) for k in (0,1)]; t=sum(q.astype(np.int8) for q in c); act=(t>0)&(t<8); A=np.argwhere(act); id_=np.full(act.shape,-1,np.int32); id_[act]=np.arange(len(A)); V=np.stack([D[A[:,0]+i,A[:,1]+j,A[:,2]+k] for i in (0,1) for j in (0,1) for k in (0,1)],1); O=np.array([(i,j,k) for i in (0,1) for j in (0,1) for k in (0,1)],float); P=np.zeros((len(A),3)); cnt=np.zeros(len(A))
    for a in range(8):
        for b in range(a+1,8):
            if np.abs(O[a]-O[b]).sum()!=1: continue
            x=(V[:,a]>0)!=(V[:,b]>0); w=np.where(x,V[:,a]/(V[:,a]-V[:,b]+1e-20),0); P+=x[:,None]*(O[a]+(O[b]-O[a])*w[:,None]); cnt+=x
    P=lo+(A+P/cnt[:,None])*h; F=[]
    for a in range(3):
        b,d=[(1,2),(2,0),(0,1)][a]; sl=lambda o:tuple(slice(o if q==a else 0,(n[q]-1+o) if q==a else None) for q in range(3)); x=s[sl(0)]!=s[sl(1)]; E=np.argwhere(x); E=E[(E[:,b]>0)&(E[:,d]>0)&(E[:,b]<n[b]-1)&(E[:,d]<n[d]-1)]; up=s[tuple((E+np.eye(3,dtype=int)[a]).T)]; e=np.eye(3,dtype=int); q=np.stack([id_[tuple((E-e[b]*i-e[d]*j).T)] for i,j in ((1,1),(0,1),(0,0),(1,0))],1); q[~up]=q[~up][:,::-1]; F.append(q)
    F=np.concatenate(F)
    for _ in range(proj):
        for a in range(0,len(P),400000):
            p=P[a:a+400000].T; e=.35*h; f=fn(*p); G=np.stack([fn(p[0]+(i==0)*e,p[1]+(i==1)*e,p[2]+(i==2)*e)-fn(p[0]-(i==0)*e,p[1]-(i==1)*e,p[2]-(i==2)*e) for i in range(3)],1)/(2*e); st=np.clip(f/np.maximum((G**2).sum(1),.05),-.6*h,.6*h); P[a:a+400000]-=st[:,None]*G
    return P,F
def cached(name,make,src): # rebuild only when the code that shapes it changes
    import hashlib; k=hashlib.md5(src.encode()).hexdigest()[:10]; p=f'{CACHE}mesh_{name}_{k}.npz'
    if os.path.exists(p): z=np.load(p); return z['v'],z['f']
    v,f=make(); os.makedirs(CACHE,exist_ok=True); [os.remove(CACHE+q) for q in os.listdir(CACHE) if q.startswith(f'mesh_{name}_')]; np.savez(p,v=v.astype(np.float32),f=f.astype(np.int32)); return v,f
# ---------------- the china ----------------
def _tab(z,k): k=np.array(k); return np.interp(z,k[:,0],k[:,1])
import layouts.bowl as B
def _sm(z,k): # smooth interpolation through knots
    k=np.array(k,float); return B._pchip(k[:,0],k[:,1],np.clip(z,k[0,0],k[-1,0]))
OXF=[(-.160,.283),(-.145,.279),(-.10,.262),(-.02,.262),(.06,.280),(.12,.303),(.17,.332),(.215,.362),(.235,.369),(.250,.370)]    # outside of the pedestal: reach to the front, half width
OB=[(-.160,.128),(-.145,.124),(-.10,.113),(-.02,.113),(.06,.127),(.12,.147),(.17,.166),(.215,.181),(.235,.184),(.250,.1845)]
def outside_d(x,y,z): # >0 outside the pedestal body
    f=_sm(z,OXF); b=_sm(z,OB)
    def egg(x,y): u=x-B.CX; w=.5-.5*np.tanh(u/.05); X=u*(w/(f+B.CX)+(1-w)/.215); return (np.abs(X)**2.15+np.abs(y/b)**2.15+1e-12)**(1/2.15)
    e=1.5e-3; F=egg(x,y)-1; g=np.hypot((egg(x+e,y)-egg(x-e,y))/(2*e),(egg(x,y+e)-egg(x,y-e))/(2*e)); a=F/np.maximum(g,2.)
    hw=np.interp(z,[-.16,.10,.20,.25],[.108,.104,.112,.120]); q=np.stack([np.abs(x-.10)-.225,np.abs(y)-hw],0); r=.035; bx=np.hypot(np.maximum(q[0]+r,0),np.maximum(q[1]+r,0))+np.minimum(np.maximum(q[0],q[1])+r,0)-r   # the block behind the bowl that carries the tank
    return B.smin(a,bx,.045)
def china_d(x,y,z): return B.smax(B.smax(B.inside(x,y,z,False,False),outside_d(x,y,z),.010),z-B.ZR,.012)
def egg_xy(a,front,back,half,cx=-.105,p=2.2): # closed contour; a = angle from the tank side, counterclockwise from above
    c,s=np.cos(a),np.sin(a); f=np.where(c<0,front+cx if front>0 else -front+cx,back-cx); r=(np.abs(c)**p/np.abs(f)**p+np.abs(s)**p/half**p)**(-1/p); return cx+r*c,r*s
# ---------------- small modelling kit ----------------
class Geo:
    """collects quads into one mesh"""
    def __init__(s): s.v=[]; s.f=[]; s.r=[]; s.n=0; s.g=np.random.default_rng(5)
    def add(s,v,f,rnd=None):
        v=np.asarray(v,float).reshape(-1,3); f=np.asarray(f,int); f=np.concatenate([f,f[:,-1:]],1) if f.shape[1]==3 else f; s.v.append(v); s.f.append(f+s.n); s.n+=len(v); s.r.append(np.full(len(v),s.g.random() if rnd is None else rnd) if np.ndim(rnd)==0 else rnd); return s
    def obj(s,K,name,mat,**kw): return K.mesh(name,np.concatenate(s.v),np.concatenate(s.f),mat,attrs=dict(rnd=np.concatenate(s.r)),**kw)
def rbox(c,h,r,n=5,R=None): # rounded box: centre, half sizes, edge radius
    h=np.array(h,float); r=min(r,h.min()*.999); V=[];F=[];m=0
    ax=[np.unique(np.concatenate([np.linspace(-q,-(q-r),n),np.linspace(q-r,q,n)]).round(9)) for q in h]
    for a in range(3):
        b,d=(a+1)%3,(a+2)%3; U,W=np.meshgrid(ax[b],ax[d],indexing='ij')
        for sg in (-1,1):
            P=np.zeros(U.shape+(3,)); P[...,a]=sg*h[a]; P[...,b]=U; P[...,d]=W; q=np.clip(P,-(h-r),h-r); e=P-q; P=q+r*e/np.linalg.norm(e,axis=-1,keepdims=True); f=_gf(*U.shape); f=f if sg>0 else f[:,::-1]; V.append(P.reshape(-1,3)); F.append(f+m); m+=U.size
    V=np.concatenate(V); F=np.concatenate(F); k,i,j=np.unique(V.round(7),axis=0,return_index=True,return_inverse=True); V=V[i]; F=j.reshape(-1)[F]; V=V@np.array(R).T if R is not None else V; return V+np.array(c),F
def _gf(n,m,wrap=False): i=np.arange(n-1)[:,None]*m+np.arange(m if wrap else m-1); w=(np.arange(m if wrap else m-1)+1)%m; j=np.arange(n-1)[:,None]*m+w; return np.stack([i,i+m,j+m,j],-1).reshape(-1,4)
def lathe(prof,c=(0,0,0),axis=(0,0,1),n=64): # profile [(r,h)..] turned about an axis
    p=np.array(prof,float); a=np.linspace(0,2*np.pi,n+1)[:-1]; ax=np.array(axis,float); ax/=np.linalg.norm(ax); u=np.cross(ax,[1,0,0] if abs(ax[0])<.8 else [0,1,0]); u/=np.linalg.norm(u); w=np.cross(ax,u); V=np.array(c)+p[:,0][:,None,None]*(np.cos(a)[None,:,None]*u+np.sin(a)[None,:,None]*w)+p[:,1][:,None,None]*ax; return V.reshape(-1,3),_gf(len(p),n,True)[:,::-1]
def rod(P,r,n=24,cap=True): # round bar along points; r number or list
    P=np.array(P,float); m=len(P); r=np.broadcast_to(np.asarray(r,float),(m,)); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; N=np.cross(T[0],[0,0,1] if abs(T[0][2])<.9 else [1,0,0]); N/=np.linalg.norm(N); a=np.linspace(0,2*np.pi,n+1)[:-1]; V=[]
    for i in range(m): N=N-T[i]*(N@T[i]); N/=np.linalg.norm(N); b=np.cross(T[i],N); V.append(P[i]+r[i]*(np.cos(a)[:,None]*N+np.sin(a)[:,None]*b))
    if cap: V=[P[0]+0*V[0]]+[P[0]+(V[0]-P[0])*.7-T[0]*r[0]*.0]+V+[P[-1]+(V[-1]-P[-1])*.7]+[P[-1]+0*V[-1]]
    return np.concatenate(V),_gf(len(V),n,True)[:,::-1]
def bend(P,k=12): # smooth curve through control points (Catmull-Rom)
    P=np.array(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        t=np.linspace(0,1,k,endpoint=False)[:,None]; a,b,c,d=Q[i-1:i+3]; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-3*c+d-a)*t**3))
    return np.vstack(o+[P[-1:]])
RP=[(-.0040,.0),(-.0015,-.0002),(-.0005,-.0008),(0,-.0020),(0,-.0060)]        # tile edge: inset, height
def tiles(geo,centres,poly,U,W,N,tilt=.0025,lip=.0004,seed=1,prof=RP): # glazed tiles as real bevelled slabs, each set by hand: slightly tilted, slightly proud
    g=np.random.default_rng(seed); poly=np.array(poly,float); m=len(poly); c0=poly.mean(0); e=poly-c0; L=np.linalg.norm(e,axis=1); mi=np.min(L); U,W,N=[np.array(q,float) for q in (U,W,N)]; M=len(centres); rg=[]
    for i,(a,h) in enumerate([(None,0)]+prof): rg.append(np.column_stack([np.zeros((m,2))+c0 if a is None else c0+e*(1+a/mi*1.0)[...,None] if np.ndim(a) else c0+e*(1+a/mi),np.full(m,h)]))
    T=np.array(rg).reshape(-1,3); F=_gf(len(rg),m,True); tl=g.normal(size=(M,2))*tilt; of=g.normal(size=M)*lip; C=np.asarray(centres,float)
    x,y,z=T.T; H=z+tl[:,:1]*x+tl[:,1:]*y+of[:,None]; V=C[:,None]+x[None,:,None]*U+y[None,:,None]*W+H[...,None]*N; f=(F[None]+np.arange(M)[:,None,None]*len(T)).reshape(-1,4); hand=np.dot(np.cross(U,W),N); geo.add(V.reshape(-1,3),f[:,::-1] if hand>0 else f,np.repeat(g.random(M),len(T)))
def rrect(w,h,r=.0012,k=3): a=np.concatenate([np.linspace(q,q+np.pi/2,k) for q in (0,np.pi/2,np.pi,1.5*np.pi)]); s=np.repeat([(1,1),(-1,1),(-1,-1),(1,-1)],k,0); return np.column_stack([s[:,0]*(w/2-r)+r*np.cos(a),s[:,1]*(h/2-r)+r*np.sin(a)])
# ---------------- materials ----------------
def pos(m): return m.n('NewGeometry')
def sep(m,v): return m.n('SeparateXYZ',Vector=v)
def china_mat(K,caus=False,cliffs=False):
    """vitreous glaze: a smooth clear coat over a faintly mottled white body, orange-peel ripple. caus: the nets of light from LIGHTMAP (see caustics())"""
    m=K.Mat('china'); P=(pos(m),'Position'); s=sep(m,P); Z=(s,'Z'); X=(s,'X'); n1=m.noise(P,95,2,.5); n2=m.noise(P,260,2,.5); n3=m.noise(P,14,4,.6)
    c=m.mix((n3,'Fac'),(.68,.735,.755,1),(.62,.685,.71,1)); thr=m.math('MULTIPLY',m.math('MULTIPLY_ADD',X,1/.036,.024/.036,clamp=True),m.math('LESS_THAN',Z,.0345)); GL.setdefault('dk',[]).append(gd:=m.n('Value')); gd.outputs[0].default_value=1.; dk=m.math('MULTIPLY',thr,(gd,'Value')); em=None
    if caus:
        a=m.n('TexImage',dict(image=LM['A'],interpolation='Linear',extension='EXTEND'),Vector=m.n('CombineXYZ',X=m.math('MULTIPLY_ADD',X,1/AW,-AX/AW),Y=m.math('MULTIPLY_ADD',(s,'Y'),1/AH,-AY/AH))); k=m.math('MULTIPLY_ADD',m.math('SUBTRACT',m.n('SeparateColor',Color=(a,'Color')),1.),(m.attr('sunw'),'Fac'),1.); c=m.mix(1.,c,m.n('CombineColor',Red=k,Green=k,Blue=k),'MULTIPLY')
    if cliffs:
        b=m.n('TexImage',dict(image=LM['B'],interpolation='Linear',extension='EXTEND'),Vector=(m.n('UVMap'),'UV')); q=m.n('SeparateColor',Color=(b,'Color')); c=m.mix(1.,c,m.n('CombineColor',Red=(q,'Green'),Green=(q,'Green'),Blue=(q,'Green')),'MULTIPLY'); em=(q,'Red')
    c=m.mix(dk,c,(.05,.10,.14,1)); lp=m.n('LightPath'); fb=m.n('Value'); GL.setdefault('fill',[]).append(fb); fb.outputs[0].default_value=0.; c=m.mix(m.math('MULTIPLY',(lp,'Is Diffuse Ray'),(fb,'Value')),c,(.07,.115,.14,1))      # light bounced from cliff to cliff is held down, or a white bowl has no shade
    h=m.math('MULTIPLY_ADD',(n1,'Fac'),1.,m.math('MULTIPLY',(n2,'Fac'),.18)); b=m.bump(h,2.2e-5); ro=m.math('MULTIPLY_ADD',(n3,'Fac'),.05,.035); kw=dict(Emission_Color=(.86,.97,1.,1),Emission_Strength=em) if em else {}
    if caus: # the next world spilling out of the inlet: mother-of-pearl light on the walls of the bore, strongest where the bore turns up out of sight
        lw=m.n('LayerWeight',Blend=.5); hue=m.math('FRACT',m.math('ADD',m.math('MULTIPLY',(lw,'Facing'),1.15),m.math('ADD',m.math('MULTIPLY',X,9.),m.math('MULTIPLY',(m.noise(P,38,3,.55,.8),'Fac'),1.3)))); prl=m.ramp(hue,[(0,(.95,.62,.86)),(.22,(.62,.70,1.)),(.45,(.52,.95,.93)),(.62,(.86,1.,.74)),(.80,(1.,.80,.56)),(1,(.95,.62,.86))]); g=m.math('MULTIPLY',m.math('MULTIPLY_ADD',X,1/.085,.012/.085,clamp=True),m.math('LESS_THAN',Z,.075)); g=m.math('MULTIPLY',m.math('POWER',g,1.4),m.math('MULTIPLY_ADD',(m.noise(P,60,4,.6),'Fac'),1.4,.2)); GL['v']=gv=m.n('Value'); gv.outputs[0].default_value=0.; g=m.math('MULTIPLY',g,(gv,'Value')); e2=m.n('Emission',Color=prl,Strength=g); ad=m.n('AddShader'); m.set(ad.inputs[0],m.n('BsdfPrincipled',Base_Color=c,Roughness=ro,IOR=1.53,Normal=b,**kw)); m.set(ad.inputs[1],e2); return m.out(ad)
    return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=ro,IOR=1.53,Normal=b,**kw))
def plastic_mat(K,name,col,rough=.16,peel=1.2e-5):
    m=K.Mat(name); P=(pos(m),'Position'); n=m.noise(P,120,2,.5); w=m.noise(P,22,5,.65); sc=m.n('TexNoise',Vector=(m.n('Mapping',Vector=P,Scale=(30,420,80)),'Vector'),Scale=1.,Detail=4.); r=m.math('MULTIPLY_ADD',(w,'Fac'),.14,rough-.07); r=m.math('ADD',r,m.math('MULTIPLY',m.ramp((sc,'Fac'),[(.62,0),(.72,1)]),.10)); return m.out(m.n('BsdfPrincipled',Base_Color=(*col,1),Roughness=r,IOR=1.50,Normal=m.bump((n,'Fac'),peel),Subsurface_Weight=0.))
def chrome_mat(K):
    m=K.Mat('chrome'); P=(pos(m),'Position'); w=m.noise(P,45,5,.7); sp=m.noise(P,900,2,.5); r=m.math('MULTIPLY_ADD',m.ramp((w,'Fac'),[(.45,0),(.75,1)]),.13,.035); b=m.bump((m.noise(P,130,2),'Fac'),1.5e-5); c=m.mix(m.math('MULTIPLY',m.ramp((sp,'Fac'),[(.66,0),(.74,1)]),.35),(.86,.86,.85,1),(.45,.43,.40,1)); return m.out(m.n('BsdfPrincipled',Base_Color=c,Metallic=1.,Roughness=r,Normal=b))
def tile_mat(K,name,a,b,rough=.09,peel=7e-5,scale=28,vary=1.,speck=None):
    m=K.Mat(name); P=(pos(m),'Position'); rn=m.attr('rnd'); off=m.n('VectorMath',dict(operation='MULTIPLY_ADD')); m.set(off.inputs[0],P); off.inputs[1].default_value=(1,1,1); cmb=m.n('CombineXYZ',X=m.math('MULTIPLY',(rn,'Fac'),37.),Y=m.math('MULTIPLY',(rn,'Fac'),91.)); m.set(off.inputs[2],cmb); Q=(off,'Vector')
    n=m.noise(Q,scale,4,.6); cl=m.noise(Q,9,5,.65); f=m.math('ADD',m.math('MULTIPLY',(rn,'Fac'),.75*vary),m.math('MULTIPLY',(cl,'Fac'),.45)); c=m.mix(m.math('SUBTRACT',f,.1,clamp=True),(*a,1),(*b,1))
    if speck: c=m.mix(m.math('MULTIPLY',m.ramp((m.noise(Q,700,2,.5),'Fac'),[(.60,0),(.66,1)]),.5),c,(*speck,1))
    film=m.noise(P,6,6,.7); r=m.math('MULTIPLY_ADD',m.ramp((film,'Fac'),[(.40,0),(.72,1)]),.16,rough); r=m.math('ADD',r,m.math('MULTIPLY',(rn,'Fac'),.05)); return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=r,IOR=1.5,Normal=m.bump((n,'Fac'),peel)))
def grout_mat(K,col):
    m=K.Mat('grout'); P=(pos(m),'Position'); n=m.noise(P,900,4,.7); d=m.noise(P,7,5,.65); c=m.mix(m.ramp((d,'Fac'),[(.35,0),(.75,1)]),(*col,1),tuple(.52*q for q in col)+(1,)); return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=.85,Normal=m.bump((n,'Fac'),4e-4)))
def lens_only(m,s): # light that the lens (and mirrors) see but the bowl does not receive: keeps the room two stops over the porcelain, as a real exposure from inside would
    r=m.n('Value'); r.outputs[0].default_value=0.; GL.setdefault('rooms',[]).append(r); lp=m.n('LightPath'); d=m.n('VectorMath',dict(operation='DISTANCE')); m.set(d.inputs[0],(pos(m),'Position')); d.inputs[1].default_value=((WIN['x'][0]+WIN['x'][1])/2-.25,YL-.35,ZF+1.5); s=m.math('MULTIPLY',s,m.math('MULTIPLY_ADD',m.math('EXPONENT',m.math('MULTIPLY',(d,'Value'),-1/.55)),4.2,.18)); return m.math('MULTIPLY',m.math('MULTIPLY',(r,'Value'),s),m.math('SUBTRACT',1.,(lp,'Is Diffuse Ray')))
def matte(K,name,col,rough=.6,bump=1e-4,sc=300,var=.06,glow=0.):
    m=K.Mat(name); P=(pos(m),'Position'); n=m.noise(P,sc,4,.6); d=m.noise(P,5,4,.6); c=m.mix((d,'Fac'),tuple(q*(1+var) for q in col)+(1,),tuple(q*(1-var) for q in col)+(1,)); kw=dict(Emission_Color=c,Emission_Strength=lens_only(m,glow)) if glow else {}; return m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=rough,Normal=m.bump((n,'Fac'),bump),**kw))
def tissue_mat(K): # dry toilet paper: soft, thin, lets a little light through, quilted
    m=K.Mat('tissue'); P=(m.n('TexCoord'),'Object'); v=m.n('TexVoronoi',dict(feature='SMOOTH_F1'),Vector=P,Scale=170.); n=m.noise(P,1500,3,.7); h=m.math('ADD',m.math('MULTIPLY',(v,'Distance'),1.),m.math('MULTIPLY',(n,'Fac'),.25)); b=m.bump(h,5e-4); a=m.n('BsdfDiffuse',Color=(.83,.82,.80,1),Roughness=.8,Normal=b); t=m.n('BsdfTranslucent',Color=(.80,.77,.72,1),Normal=b); x=m.n('MixShader',Fac=.28); m.set(x.inputs[1],a); m.set(x.inputs[2],t); return m.out(x)
def emit_mat(K,name,col,s,cam=None): # cam: what the lens sees, if it should differ from the light given
    m=K.Mat(name); e=m.n('Emission',Color=(*col,1),Strength=s)
    if cam is None: return m.out(e)
    e2=m.n('Emission',Color=(*col,1),Strength=cam); lp=m.n('LightPath'); x=m.n('MixShader',Fac=(lp,'Is Camera Ray')); m.set(x.inputs[1],e); m.set(x.inputs[2],e2); return m.out(x)
def lamp_mat(K): # the lamp is on, but by day it only matters as a small sun in the mirror of the water
    m=K.Mat('opal'); lp=m.n('LightPath'); return m.out(m.n('Emission',Color=(1.,.93,.82,1),Strength=m.math('MULTIPLY_ADD',(lp,'Is Diffuse Ray'),-6.7,7.)))
# ---------------- build ----------------
HEX=.0530; OBJ={}
def seat_ring(z0,th,inner,outer,na=220,edge=.0075): # closed ring with softly rounded section, a touch crowned
    a=np.linspace(0,2*np.pi,na+1)[:-1]; xi,yi=egg_xy(a,*inner); xo,yo=egg_xy(a,*outer); w=np.hypot(xo-xi,yo-yi); sec=[]
    h=th/2; e=edge; t=np.linspace(0,np.pi/2,6); fl=np.linspace(0,1,9)
    up=[('i',e*(1-np.sin(q)),h-e*(1-np.cos(q))) for q in t[::-1]]; up=[('i',e-e*np.sin(q),h-e+e*np.cos(q)) for q in t[::-1]]+[('f',q,h) for q in fl[1:-1]]+[('o',e-e*np.sin(q),h-e+e*np.cos(q)) for q in t]; lo=[(k,q,-zz) for k,q,zz in up[::-1]]; V=[]
    for k,q,zz in up+lo:
        d=q if k=='i' else (w-q if k=='o' else e+(w-2*e)*q); f=d/w; V.append(np.stack([xi+(xo-xi)*f,yi+(yo-yi)*f,z0+h+zz*(1+0*f)+(.0022*np.sin(np.pi*f) if zz>0 else -.0)],1))
    return np.concatenate(V),_gf(len(V),na,True)
def lid_shell(na=160,nr=26,th=.0042,dome=.013): # flat on the seat, dome up, rolled edge; turned about the hinge afterwards
    a=np.linspace(0,2*np.pi,na+1)[:-1]; xo,yo=egg_xy(a,-.378,.088,.187); cx=-.145; r=np.concatenate([[1e-3],np.linspace(.06,.93,nr),1-.07*(1-np.sin(np.linspace(0,np.pi/2,8)[1:]))]); V=[]
    z=lambda q: dome*(1-np.clip(q,0,1)**2.6)-.012*np.clip((q-.93)/.07,0,1)**2.2
    for q in r: V.append(np.stack([cx+(xo-cx)*q,yo*q,0*a+z(q)],1))
    for q in r[::-1]: V.append(np.stack([cx+(xo-cx)*q*(1-th/.18),yo*q*(1-th/.18),0*a+z(q)-th*(1 if q<.93 else 1-.6*(q-.93)/.07)],1))
    return np.concatenate(V),_gf(len(V),na,True)
def roty(v,c,ang): c=np.array(c,float); a=np.radians(ang); R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); return (v-c)@R.T+c
def paper_roll(geo,core,c,ax=(0,0,1),R=.056,W=.100,tail=0.,seed=0): # a wound roll: the end faces show the layers, the outside is a bit loose
    g=np.random.default_rng(seed); ax=np.array(ax,float); u=np.cross(ax,[1,0,0] if abs(ax[0])<.8 else [0,1,0]); u/=np.linalg.norm(u); w=np.cross(ax,u); c=np.array(c,float); turns=46; n=turns*48; t=np.linspace(0,turns*2*np.pi,n+1); r=.0215+(R-.0215)*(t/t[-1])+.00022*np.sin(t*2+g.random()*6)*(t/t[-1])+.00016*np.sin(t*3.03); wob=.0007*np.sin(t*.37+1)*np.sin(t*.11)+.0004*g.normal(size=n+1).cumsum()/np.sqrt(n)
    P=c+r[:,None]*(np.cos(t)[:,None]*u+np.sin(t)[:,None]*w); lo=P+ax*(-W/2)+wob[:,None]*ax; hi=P+ax*(W/2)+wob[::-1][:,None]*ax; V=np.stack([lo,hi],1).reshape(-1,3); geo.add(V,_gf(n+1,2))
    for s in (-1,1): # soft end faces just inside, so the layers read as fine rings and nothing is see-through
        rr=np.linspace(.0213,R-.0004,60); geo.add(*lathe([(q,s*(W/2-.0011)+.0004*np.sin(i*2.1)) for i,q in enumerate(rr)],c,ax,72))
    core.add(*lathe([(.0212,-W/2-.0006),(.0212,W/2+.0006),(.0201,W/2+.0006),(.0201,-W/2-.0006),(.0212,-W/2-.0006)],c,ax,64))
def build(K,L=B,room=True):
    global OBJ; lightmaps(); v,f=cached('china',lambda: surface(china_d,(-.40,-.21,ZF-.004),(.345,.21,.262),.0020),open(B.__file__).read().split('# ---------------- clock')[0]+repr((OXF,OB))+'2'); OBJ['china']=K.mesh('china',v,f,china_mat(K,True),attrs=dict(sunw=sunw(v))); cm=china_mat(K); cliffs(K); droplets(K)
    G=Geo(); lz=B.ZR+.012; tz=lz+.214        # tank body and lid, same clay as the bowl
    def tank_d(x,y,z): t=np.clip((z-lz)/(tz-lz),0,1); hx=.092+.006*t; hy=.196+.014*t; r=.030; q=[np.abs(x-.238)-hx,np.abs(y)-hy,np.abs(z-(lz+tz)/2)-(tz-lz)/2]; return np.sqrt(sum(np.maximum(k+r*(.5 if i==2 else 1),0)**2 for i,k in enumerate(q)))+np.minimum(np.maximum(np.maximum(q[0]+r,q[1]+r),q[2]+r*.5),0)-r
    v,f=cached('tank',lambda: surface(tank_d,(.115,-.235,lz-.02),(.36,.235,tz+.012),.0035),repr((lz,tz))+'5'); K.mesh('tank',v,f,cm); G.add(*rbox((.234,0,tz+.0185),(.110,.222,.0145),.0095,6)); G.add(*rbox((.234,0,tz+.0035),(.099,.210,.0032),.002,3)); G.obj(K,'tanklid',cm)
    pl=plastic_mat(K,'seat',(.80,.80,.785),.17); G=Geo(); sz=B.ZR+.0085; G.add(*seat_ring(sz,.0175,(-.302,.010,.112),(-.377,.090,.1865))); G.obj(K,'seatring',halo_mat(K)); G=Geo()
    v,f=lid_shell(); v[:,2]+=B.ZR+.045; v=roty(v,(.098,0,B.ZR+.030),98.5); G.add(v,f)
    for s in (-1,1):
        G.add(*rbox((.104,s*.074,B.ZR+.016),(.019,.0165,.0165),.0075,5)); G.add(*lathe([(0,-.022),(.0088,-.022),(.0098,-.021),(.0098,.021),(.0088,.022),(0,.022)],(.098,s*.045,B.ZR+.030),(0,1,0),32))
    G.obj(K,'seat',pl); G=Geo(); rub=plastic_mat(K,'rubber',(.78,.78,.77),.4)
    for a in (np.radians(135),np.radians(225),np.radians(62),np.radians(298)): x,y=egg_xy(np.array(a),-.348,.062,.152); G.add(*rbox((float(x),float(y),B.ZR+.0045),(.013,.0065,.0046),.0028,4,R=np.array([[np.cos(a+1.57),-np.sin(a+1.57),0],[np.sin(a+1.57),np.cos(a+1.57),0],[0,0,1]])))
    G.obj(K,'bumpers',rub); ch=chrome_mat(K); C=Geo()          # chrome: lever, valve, hose, paper stand, hooks
    ly,lx,lh=.2065,.182,tz-.062; C.add(*lathe([(0,-.004),(.021,-.004),(.0215,.000),(.0195,.0042),(.0125,.0068),(.0085,.010),(.0085,.021),(0,.0225)],(lx,ly,lh),(0,1,0),48)); C.add(*rod(bend([(lx+.004,ly+.016,lh),(lx-.018,ly+.0175,lh+.0005),(lx-.055,ly+.021,lh-.003),(lx-.088,ly+.0235,lh-.0095),(lx-.099,ly+.024,lh-.0115)],14),np.concatenate([np.linspace(.0062,.0052,28),np.linspace(.0052,.0092,22),np.linspace(.0092,.0060,7)]),28))
    C.add(*lathe([(0,0),(.030,0),(.0295,.003),(.018,.007),(.0085,.008),(.0085,.045)],(XW-.012,.165,ZF+.135),(-1,0,0),40)); C.add(*rbox((XW-.066,.165,ZF+.135),(.014,.012,.012),.004,4)); C.add(*lathe([(0,.0),(.011,.0),(.0165,.003),(.0165,.010),(.011,.013),(0,.013)],(XW-.090,.165,ZF+.135),(-1,0,0),8)); hose=bend([(XW-.066,.165,ZF+.147),(XW-.068,.168,ZF+.20),(XW-.045,.195,ZF+.29),(XW-.085,.185,lz-.10),(XW-.105,.160,lz-.03),(XW-.107,.155,lz+.012)],22); br=Geo(); br.add(*rod(hose,.0052*(1+.05*np.sin(np.arange(len(hose))*1.6)),16)); C.add(*lathe([(.0052,0),(.012,0),(.013,.004),(.013,.018),(.0052,.018)],(XW-.107,.155,lz-.018),(0,0,1),8))
    bolt=Geo(); [bolt.add(*lathe([(.0165,0),(.0165,.006),(.0125,.014),(.006,.019),(0,.0205)],(.02,s*.121,ZF+.010),(0,0,1),32)) for s in (-1,1)]; bolt.obj(K,'boltcaps',pl)
    if room: room_(K,cm,pl,ch,C,br)
    C.obj(K,'chrome',ch); br.obj(K,'hose',chrome_mat(K))
STAND=np.array([.030,.425]); LAMP=np.array([-.62,.36]); WIN=dict(x=(-.40,.24),z=(ZF+1.10,ZF+2.20))      # the window is to the right of the seat: its sun crosses the bowl and lands on the far left cliff
def room_(K,cm,pl,ch,C,br):
    # floor: small hexagons laid by hand on grey grout
    ft=tile_mat(K,'hex',(.105,.142,.158),(.205,.250,.262),.16,1.1e-4,60,1.,(.33,.37,.37)); G=Geo(); a=np.arange(6)*np.pi/3; hx=np.column_stack([np.cos(a),np.sin(a)])*(HEX-.0030)/np.sqrt(3); sx=HEX*np.sqrt(3)/2; I,J=np.meshgrid(np.arange(-2,int((XW-XF)/sx)+3),np.arange(-2,int((YL-YR)/HEX)+3),indexing='ij'); c=np.stack([XF+I*sx,YR+(J+.5*(I%2))*HEX,0*I+ZF+.0+0.],-1).reshape(-1,3); c=c[(c[:,0]>XF-.04)&(c[:,0]<XW+.04)&(c[:,1]>YR-.04)&(c[:,1]<YL+.04)]; q=np.hypot(np.maximum(np.abs(c[:,0]-.0)-.20,0),c[:,1]); c=c[q>.055]; tiles(G,c,hx,(1,0,0),(0,1,0),(0,0,1),tilt=.0035,lip=.00035,seed=3); G.obj(K,'hexfloor',ft)
    g1=grout_mat(K,(.47,.46,.43)); K.mesh('floorgrout',[(XF,YR,ZF-.0021),(XW,YR,ZF-.0021),(XW,YL,ZF-.0021),(XF,YL,ZF-.0021)],[(0,1,2,3)],g1)
    K.mesh('shell_cut',np.zeros((3,3)),[(0,1,2)]) if False else None
    # walls: white bevelled brick tile to 1.35 m with a cap row, plaster above
    wt=tile_mat(K,'walltile',(.72,.725,.70),(.64,.655,.635),.07,1.0e-4,22,.8); g2=grout_mat(K,(.56,.55,.52)); G=Geo(); tw,thh=.150,.075; gp=.0025; sk=ZF+.105; rows=16; top=sk+rows*thh; pr=rrect(tw-gp,thh-gp)
    pw=matte(K,'plaster',(.095,.190,.215),.75,2.5e-4,170,glow=1.); ww=matte(K,'whitewood',(.76,.76,.75),.32,5e-5,240,.02,glow=1.)
    def wall(o,U,ln,N,holes=()): # tiled wall: origin at floor corner, direction U, inward normal N
        o,U,N=[np.array(k,float) for k in (o,U,N)]; cs=[]
        for r in range(rows):
            for k in range(-1,int(ln/tw)+2):
                x=(k+.5*(r%2)+.5)*tw; z=sk+(r+.5)*thh
                if x<-.07 or x>ln+.07 or any(h[0]-.06<x<h[1]+.06 and h[2]<z<h[3] for h in holes): continue
                cs.append(o+U*x+np.array([0,0,z])+N*.0035)
        tiles(G,cs,pr,U,(0,0,1),N,tilt=.0028,lip=.0005,seed=int(abs(o[0]*77+o[1]*31))+4)
        def quad(x0,x1,z0,z1,mat,off): return K.mesh('w',[o+U*x+np.array([0,0,z])+N*off for x,z in ((x0,z0),(x1,z0),(x1,z1),(x0,z1))],[(0,1,2,3)],mat)
        hs=sorted(holes); xs=[0]+[k for h in hs for k in h[:2]]+[ln]
        for i in range(0,len(xs)-1,2): quad(xs[i],xs[i+1],ZF,top,g2,.0015); quad(xs[i],xs[i+1],top,ZC,pw,.0)
        for h in hs: quad(h[0],h[1],ZF,h[2],g2,.0015) if h[2]>ZF+.01 else None; quad(h[0],h[1],h[3],ZC,pw,.0)
        cap=Geo(); mid=o+U*ln/2+N*.007; ax=np.abs(U)*ln/2+np.abs(N)*.008
        for i in range(0,len(xs)-1,2): m_=(xs[i]+xs[i+1])/2; l_=(xs[i+1]-xs[i])/2; cc=o+U*m_+N*.006; cap.add(*rbox((cc[0],cc[1],top+.008),np.abs(U)*l_+np.abs(N)*.010+np.array([0,0,.009]),.005,4)); cc=o+U*m_+N*.006; cap.add(*rbox((cc[0],cc[1],ZF+.050),np.abs(U)*l_+np.abs(N)*.008+np.array([0,0,.052]),.004,4))
        cap.obj(K,'capskirt',wt)
        cr=Geo(); cc=o+U*ln/2+N*.018; [cr.add(*rbox((cc[0],cc[1],ZC-.016-k*.022),np.abs(U)*ln/2+np.abs(N)*(.034-.011*k)+np.array([0,0,.0115]),.005,3)) for k in range(3)]; cr.obj(K,'cornice',ww)
    wx=WIN['x']; wz=WIN['z']; wall((XW,YR,0),(0,1,0),YL-YR,(-1,0,0)); wall((XF,YR,0),(1,0,0),XW-XF,(0,1,0)); wall((XF,YL,0),(1,0,0),XW-XF,(0,-1,0),[(wx[0]-XF,wx[1]-XF,wz[0],wz[1])]); dy=(.10,.86); wall((XF,YR,0),(0,1,0),YL-YR,(1,0,0),[(dy[0]-YR,dy[1]-YR,ZF,ZF+2.03)]); G.obj(K,'walltiles',wt)
    K.mesh('ceiling',[(XF,YR,ZC),(XF,YL,ZC),(XW,YL,ZC),(XW,YR,ZC)],[(0,1,2,3)],matte(K,'ceil',(.76,.77,.77),.85,2e-4,120,.02,glow=1.5))
    # window: deep reveal, sash with one crossbar, frosted lower light, sill with a small plant pot
    W=Geo(); yb=YL+.13
    for x in wx: W.add([(x,YL-.002,wz[0]),(x,yb,wz[0]),(x,yb,wz[1]),(x,YL-.002,wz[1])],[(0,1,2,3)])
    for z in wz: W.add([(wx[0],YL-.002,z),(wx[1],YL-.002,z),(wx[1],yb,z),(wx[0],yb,z)],[(0,1,2,3)])
    xm=(wx[0]+wx[1])/2; hw=(wx[1]-wx[0])/2; zm=wz[0]+.40; [W.add(*rbox(c,h,.004,4)) for c,h in [((wx[0]+.022,YL+.075,(wz[0]+wz[1])/2),(.022,.020,(wz[1]-wz[0])/2)),((wx[1]-.022,YL+.075,(wz[0]+wz[1])/2),(.022,.020,(wz[1]-wz[0])/2)),((xm,YL+.075,wz[0]+.026),(hw,.020,.026)),((xm,YL+.075,wz[1]-.022),(hw,.020,.022)),((xm,YL+.075,zm),(hw,.022,.018)),((xm,YL+.078,(zm+wz[1])/2),(.010,.012,(wz[1]-zm)/2))]]
    for c,h in [((wx[0]-.032,YL-.010,(wz[0]+wz[1])/2),(.034,.011,(wz[1]-wz[0])/2+.07)),((wx[1]+.032,YL-.010,(wz[0]+wz[1])/2),(.034,.011,(wz[1]-wz[0])/2+.07)),((xm,YL-.010,wz[1]+.036),(hw+.066,.012,.036)),((xm,YL-.022,wz[0]-.012),(hw+.085,.042,.013))]: W.add(*rbox(c,h,.004,4))
    [W.add(*rbox(c,h,.004,4)) for c,h in [((XF+.010,dy[0]-.038,ZF+1.03),(.012,.040,1.03)),((XF+.010,dy[1]+.038,ZF+1.03),(.012,.040,1.03)),((XF+.010,sum(dy)/2,ZF+2.068),(.013,.455,.040))]]; W.obj(K,'joinery',ww)
    D=Geo(); ym=sum(dy)/2; D.add(*rbox((XF-.022,ym,ZF+1.015),(.020,.378,1.013),.002,3)); [D.add(*rbox((XF-.004,ym+s*.175,ZF+zc),(.007,.115,hh),.006,4)) for s in (-1,1) for zc,hh in ((1.52,.36),(.62,.40))]; D.obj(K,'door',matte(K,'doorpaint',(.66,.70,.71),.38,6e-5,200,.02,glow=1.))
    C.add(*lathe([(0,0),(.026,0),(.026,.004),(.009,.008),(.009,.040),(.012,.046),(.024,.052),(.027,.062),(.021,.074),(0,.077)],(XF,dy[0]+.075,ZF+1.02),(1,0,0),40))
    # outside: bright haze and leaves, softly out of focus through the glass
    m=K.Mat('outside'); P=(pos(m),'Position'); s=sep(m,P); n=m.noise(P,4.2,3,.55); v=m.n('TexVoronoi',dict(feature='SMOOTH_F1'),Vector=P,Scale=7.); sky=m.ramp(m.math('DIVIDE',m.math('SUBTRACT',(s,'Z'),wz[0]),wz[1]-wz[0]),[(0,(.62,.66,.64)),(.45,(.88,.92,.96)),(1,(.80,.91,1.))]); leaf=m.ramp((n,'Fac'),[(.42,1),(.62,0)]); c=m.mix(m.math('MULTIPLY',leaf,.62),sky,m.mix((v,'Distance'),(.10,.17,.05,1),(.42,.50,.20,1))); lp=m.n('LightPath'); c=m.mix((lp,"Is Diffuse Ray"),c,(.21,.54,1.08,1)); dt=m.n('VectorMath',dict(operation='DOT_PRODUCT')); m.set(dt.inputs[0],(pos(m),'Incoming')); dt.inputs[1].default_value=tuple(SUNDIR); dt=(dt,'Value'); fl=m.math('ADD',m.math('ADD',m.math('MULTIPLY',m.math('GREATER_THAN',dt,.99986),420.),m.math('MULTIPLY',m.math('POWER',m.math('MAXIMUM',dt,0.),2600.),14.)),m.math('MULTIPLY',m.math('POWER',m.math('MAXIMUM',dt,0.),90.),2.2)); st=m.math('ADD',m.math('MULTIPLY_ADD',(lp,'Is Camera Ray'),2.6-SKYL,SKYL),m.math('MULTIPLY',fl,(lp,'Is Camera Ray')))        # the sun stands in the window, for the lens only
    e=m.n('Emission',Color=c,Strength=st); tr=m.n('BsdfTransparent'); x=m.n('MixShader',Fac=(lp,'Is Shadow Ray')); m.set(x.inputs[1],e); m.set(x.inputs[2],tr); m.out(x); OBJ['sky']=K.mesh('outside',[(wx[0]-.05,yb-.004,wz[0]-.05),(wx[1]+.05,yb-.004,wz[0]-.05),(wx[1]+.05,yb-.004,wz[1]+.05),(wx[0]-.05,yb-.004,wz[1]+.05)],[(0,1,2,3)],m.m)
    # ceiling lamp: opal drum on a brass ring
    L_=Geo(); L_.add(*lathe([(0,-.088),(.07,-.0875),(.120,-.083),(.142,-.070),(.150,-.050),(.150,-.012),(.146,-.006)],(*LAMP,ZC),(0,0,1),72)); L_.obj(K,'opal',lamp_mat(K)); R_=Geo(); R_.add(*lathe([(.147,-.012),(.158,-.012),(.161,-.008),(.161,0)],(*LAMP,ZC),(0,0,1),72)); R_.obj(K,'lampring',ch)
    # loo rolls on a floor stand by the tank
    G=Geo(); CO=Geo(); z0=ZF; C.add(*lathe([(0,.012),(.050,.0115),(.072,.009),(.078,.004),(.078,0)],(*STAND,z0),(0,0,1),64)); C.add(*rod([(*STAND,z0+.01),(*STAND,z0+.42)],.0065,20)); C.add(*lathe([(0,.022),(.006,.021),(.0105,.015),(.012,.0085),(.0105,.002),(.0065,0)],(*STAND,z0+.418),(0,0,1),32))
    for i in range(3): paper_roll(G,CO,(STAND[0]+.004*(i-1),STAND[1]+.003*(i%2),z0+.013+.051+i*.1025),(0,0,1),.056-.001*i,.100,seed=i)
    G.obj(K,'rolls',tissue_mat(K)); CO.obj(K,'cores',matte(K,'card',(.60,.61,.61),.8,2e-4,600))
    mat_(K)
def mat_(K): # cotton bath mat: thousands of twisted loops standing in rows
    g=np.random.default_rng(2); x0,x1,y0,y1=-1.02,-.475,-.30,.30; sp=.0074; I,J=np.meshgrid(np.arange(x0+.012,x1-.012,sp),np.arange(y0+.012,y1-.012,sp),indexing='ij'); c=np.stack([I,J],-1).reshape(-1,2)+g.normal(size=(I.size,2))*.0011; M=len(c); d=.0045*(1-((np.abs(c[:,0]-(x0+x1)/2)/((x1-x0)/2))**10+(np.abs(c[:,1])/.30)**10)*.5).clip(.2,1); swirl=np.sin(c[:,0]*17+2*np.sin(c[:,1]*9))*.6+np.sin(c[:,1]*23+1.7*np.sin(c[:,0]*11))*.5; lean=np.stack([np.cos(swirl*1.5),np.sin(swirl*1.5)],1)*(.0032+.0022*g.random((M,1)))+g.normal(size=(M,2))*.0010; hgt=(.0125+.0035*g.random(M))*(.75+.25*np.clip(d/.0045,0,1)); k=5; n=5; a=np.arange(k)*2*np.pi/k; rows=[]
    for i in range(n): t=i/(n-1); r=[.0021,.0031,.0034,.0026,.0007][i]; ce=np.stack([c[:,0]+lean[:,0]*t**1.5,c[:,1]+lean[:,1]*t**1.5,ZF+.003+hgt*np.sin(t*1.57)],1); tw=a[None]+g.random((M,1))*6.28+t*1.4; rows.append(ce[:,None]+np.stack([r*np.cos(tw),r*np.sin(tw),0*tw],-1))
    V=np.stack(rows,1).reshape(-1,3); F=(_gf(n,k,True)[None][:,:,::-1]+np.arange(M)[:,None,None]*n*k).reshape(-1,4); G=Geo(); G.add(V,F,np.repeat(g.random(M)*.5+.5*(.5+.5*np.sin(c[:,0]*40)),n*k)); G.add(*rbox(((x0+x1)/2,0,ZF+.0035),((x1-x0)/2,.300,.0045),.004,4),rnd=.4)
    m=K.Mat('cotton'); rn=m.attr('rnd'); P=(pos(m),'Position'); c=m.mix((rn,'Fac'),(.70,.70,.69,1),(.57,.58,.58,1)); n=m.noise(P,1800,2); m.out(m.n('BsdfPrincipled',Base_Color=c,Roughness=.95,Sheen_Weight=.35,Normal=m.bump((n,'Fac'),4e-4))); G.obj(K,'bathmat',m.m)
def bubble_mat(K): # air in water: total reflection near the rim, clear middle
    m=K.Mat('airbubble'); g=m.n('BsdfPrincipled',Base_Color=(1,1,1,1),Roughness=.0,IOR=.75,Transmission_Weight=1.); lp=m.n('LightPath'); tr=m.n('BsdfTransparent',Color=(.96,.97,.97,1)); x=m.n('MixShader',Fac=m.math('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(x.inputs[1],g); m.set(x.inputs[2],tr); return m.out(x)
def drop_mat(K): # drops on china: diffuse rays must pass too, or (caustics being off) the wall under each drop goes black
    m=K.Mat('chinadrop'); lw=m.n('LayerWeight',Blend=.5); sh=m.ramp((lw,'Facing'),[(0,(1,1,1)),(.45,(.97,.98,.98)),(.8,(.42,.45,.48)),(1,(.30,.33,.36))]); g=m.n('BsdfPrincipled',Base_Color=(1,1,1,1),Roughness=.0,IOR=1.333,Transmission_Weight=1.); lp=m.n('LightPath'); tr=m.n('BsdfTransparent',Color=sh); x=m.n('MixShader',Fac=m.math('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(x.inputs[1],g); m.set(x.inputs[2],tr); return m.out(x)
# ================= the White Lagoon =================
SUNDIR=np.array([-.16,-1.,-1.20]); SUNDIR/=np.linalg.norm(SUNDIR); SUNP=8.; SKYL=6.5; ZSEAT=B.ZR+.0085+.006
def opening(x,y,soft=.05): # 1 inside the hole of the seat, 0 under its ring
    u=np.asarray(x)+.105; e=(np.abs(u)/np.where(u<0,.197,.115))**2.2+(np.abs(y)/.112)**2.2; return np.clip((1-e)/soft*.5+.5,0,1)
def sees_sun(P): # does the sun reach this point of the air inside the bowl: through the seat, through the window
    k=(ZSEAT-P[:,2])/SUNDIR[2]; Q=P+k[:,None]*SUNDIR; w=P+((YL-P[:,1])/SUNDIR[1])[:,None]*SUNDIR; a=opening(Q[:,0],Q[:,1]); x,z=WIN['x'],WIN['z']; e=.012; return a*np.clip((w[:,0]-x[0])/e,0,1)*np.clip((x[1]-w[:,0])/e,0,1)*np.clip((w[:,2]-z[0])/e,0,1)*np.clip((z[1]-w[:,2])/e,0,1)
def sunw(v): # same for a point of the china under still water, along the refracted ray
    v=np.asarray(v,float); t=refr(SUNDIR,np.array([[0,0,1.]]))[0]; o=np.zeros(len(v)); k=np.nonzero((v[:,2]<B.WL+.001)&(v[:,2]>-.05)&(np.abs(v[:,1])<.13)&(v[:,0]<.03))[0]; p=v[k]+t*((B.WL-v[k,2])/t[2])[:,None]; o[k]=sees_sun(p); return o
def refr(d,n,r=1/1.333): c=-(n@d); k=np.sqrt(np.maximum(1-r*r*(1-c*c),0)); return r*d+(r*c-k)[:,None]*n
def droplets(K,n=5200): # what the splash leaves on the glaze: clinging drops, crowded low down, a few long ones about to run
    g=np.random.default_rng(31); u=g.random(n); z=B.WL+.0035+(.108*g.random(n)**1.5); c=np.clip(.55+1.5*B.perlin(np.stack([np.cos(u*6.283)*5,np.sin(u*6.283)*5,z*40],1),61),.05,1); k=g.random(n)<c; u,z=u[k],z[k]; n=len(u); r=.00028*(1-g.random(n)*.997)**-.42; r=np.minimum(r,.0027); P=wallpoint(u,z,bil(wallmaps()[0],u,z)+.0005); e=.0015; N=np.cross(wallpoint(u+e/PERIM,z,.0*z)-wallpoint(u-e/PERIM,z,.0*z),wallpoint(u,z+e,.0*z)-wallpoint(u,z-e,.0*z)); N/=np.linalg.norm(N,axis=1)[:,None]; N*=np.sign(((np.array([B.CX,0,.16])-P)*N).sum(1))[:,None]
    v,f=K.bead_mesh(); dn=np.array([0,0,-1.]); T=dn-(N@dn)[:,None]*N; T/=np.linalg.norm(T,axis=1)[:,None]; S=np.cross(N,T); st=1+np.clip((r-.0008)/.0016,0,1)*(.25+.6*g.random(n)); w=1+.12*g.normal(size=n); x,y,h=v.T; q=np.where(x>0,1,1.0+.5*(st[:,None]-1))*x*st[:,None]; h=h*(1+.30*x*np.clip((r[:,None]-.0008)/.0015,0,1)); V=P[:,None]+r[:,None,None]*(q[...,None]*T[:,None]+(y*w[:,None]*(1-.18*np.clip(-x,0,1)*(st[:,None]-1)))[...,None]*S[:,None]+h[...,None]*N[:,None])
    F=(f[None]+np.arange(n)[:,None,None]*len(v)); OBJ['beads']=dict(V=V.astype(np.float32),F=F,u=u,z=z,r=r,mat=drop_mat(K),o=None,key=None)
def draw_droplets(K,f): # shown from the splash on; the sheets sweep them away and the rising water swallows them
    b=OBJ['beads']; on=np.ones(len(b['u']),bool)
    if f<34: on[:]=False
    elif f>=B.RIM: s=sheet(f); w=s[2] if s else np.zeros((NU,NV)); on=(bil(w,b['u'],b['z'])<.06)&(b['z']>float(B._at(B.lev,f))+.004)
    key=on.tobytes()
    if key==b['key']: return
    K.remove(b['o']); b['o']=None; b['key']=key; i=np.nonzero(on)[0]; m=b['V'].shape[1]
    if len(i): b['o']=K.mesh('beads',b['V'][i].reshape(-1,3),(b['F'][0][None]+np.arange(len(i))[:,None,None]*m).reshape(-1,4),b['mat'])
# ---- the inner wall as a map: u = 0..1 round the bowl (even steps along the wall), z = height
NU,NV,Z0_,Z1_=2048,288,.040,.1985; LM={}; GL={}; AX,AY,AW,AH=-.275,-.125,.310,.250; NA=(544,440)
def _rho(ph,z): # distance of the plain bowl wall from its axis
    r=np.full(np.broadcast(ph,z).shape,.1); c,s=np.cos(ph),np.sin(ph)
    for _ in range(40): r=r/B._egg(B.CX+r*c,r*s,z)
    return r
_p=np.linspace(0,2*np.pi,4097); _q=_rho(_p,.14); _x,_y=_q*np.cos(_p),_q*np.sin(_p); _l=np.r_[0,np.cumsum(np.hypot(np.diff(_x),np.diff(_y)))]; PERIM=_l[-1]
ph_of=lambda u: np.interp(np.mod(u,1)*PERIM,_l,_p); u_of=lambda ph: np.interp(np.mod(ph,2*np.pi),_p,_l)/PERIM
def relief(u,z):
    """real vitreous china: smooth, but hand-finished clay under the glaze is never quite true: waves of a tenth of a millimetre that make long reflections swim"""
    ph=ph_of(u); r=np.interp(ph,_p,_q); q=np.stack([r*np.cos(ph),r*np.sin(ph),np.broadcast_to(z,ph.shape)],-1); return (.00030*B.perlin(q*np.array([22,22,13.]),41)+.00007*B.perlin(q*np.array([70,70,45.]),42))*(1-B.ss(.180,.194,z))
RL=None; RW=None
def wallmaps(): # relief and wall radius on the grid of the map, cached
    global RL,RW
    if RL is None: import hashlib,inspect; p=f"{CACHE}relief_{hashlib.md5((inspect.getsource(relief)+str((NU,NV,Z0_,Z1_))).encode()).hexdigest()[:8]}.npz"; U,Z=np.meshgrid(np.arange(NU)/NU,np.linspace(Z0_,Z1_,NV),indexing='ij'); \
        (np.savez(p,r=relief(U,Z).astype(np.float32),w=_rho(ph_of(U),Z).astype(np.float32)) if not os.path.exists(p) else None); z=np.load(p); RL,RW=z['r'],z['w']
    return RL,RW
def bil(M,u,z): # bilinear look-up, u wraps
    x=np.mod(u,1)*NU; i=np.floor(x).astype(int); f=x-i; y=np.clip((z-Z0_)/(Z1_-Z0_),0,1)*(NV-1); j=np.minimum(y.astype(int),NV-2); g=y-j; i%=NU; k=(i+1)%NU; return (M[i,j]*(1-g)+M[i,j+1]*g)*(1-f)+(M[k,j]*(1-g)+M[k,j+1]*g)*f
def skin(x,y,z): r,w=wallmaps(); u=u_of(np.arctan2(y,x-B.CX)); return (bil(w,u,z)-bil(r,u,z)-np.hypot(x-B.CX,y))*.85
def wallpoint(U,Z,off): # position on the wall, off metres into the air (measured level, toward the axis)
    ph=ph_of(U); r=bil(wallmaps()[1],U,Z)-off; return np.stack([B.CX+r*np.cos(ph),r*np.sin(ph),Z],-1)
def lightmaps():
    for n,(w,h) in dict(A=NA,B=(NU,NV)).items(): put(n,np.ones((w,h)) if n=='A' else np.stack([np.zeros((w,h)),np.ones((w,h)),np.zeros((w,h))],-1))
def put(n,A): # numpy [x,y] or [x,y,3] into a fresh image: a renderer that keeps its data between frames would not notice new pixels in the old one
    import bpy; A=A[...,None].repeat(3,-1) if A.ndim==2 else A; w,h=A.shape[:2]; P=np.ones((h,w,4),np.float32); P[...,:3]=A.transpose(1,0,2); put.k=getattr(put,'k',0)+1; im=bpy.data.images.new(f'map{n}{put.k}',w,h,float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(P.ravel()); im.update(); old=LM.get(n); LM[n]=im
    for m in bpy.data.materials:
        for q in (m.node_tree.nodes if m.node_tree and old else ()):
            if q.type=='TEX_IMAGE' and q.image==old: q.image=im
    if old: put.bin=getattr(put,'bin',[])+[old]      # freed only later: a new image at the address of one just freed would be taken for it by the renderer
    while len(getattr(put,'bin',[]))>8: bpy.data.images.remove(put.bin.pop(0))
def cliffs(K):
    r,w=wallmaps(); U,Z=np.meshgrid(np.arange(NU+1)/NU,np.linspace(Z0_,Z1_,NV),indexing='ij'); off=np.vstack([r,r[:1]])-.0004+.0009*B.ss(.046,.06,Z)*(1-B.ss(.1955,.198,Z)); V=wallpoint(U,Z,off).reshape(-1,3); f=_gf(NU+1,NV)[:,::-1]
    OBJ['cliffs']=K.mesh('cliffs',V,f,china_mat(K,True,True),uv=np.stack([U,Z*0+(Z-Z0_)/(Z1_-Z0_)],-1).reshape(-1,2),attrs=dict(sunw=sunw(V))); B.SKIN=skin
def halo_mat(K): # the seat: thin white plastic with the day on top of it, so its underside and inner edge glow
    m=K.Mat('halo'); P=(pos(m),'Position'); n=m.noise(P,120,2,.5); w=m.noise(P,9,3,.5); nz=(sep(m,(pos(m),'Normal')),'Z'); k=m.math('MULTIPLY_ADD',nz,-1/.75,.55/.75,clamp=True); GL['halo']=h=m.n('Value'); h.outputs[0].default_value=.55; lp=m.n('LightPath'); s=m.math('MULTIPLY',m.math('MULTIPLY',m.math('MULTIPLY',k,(h,'Value')),m.math('MULTIPLY_ADD',(w,'Fac'),.7,.65)),m.math('MULTIPLY_ADD',(lp,'Is Diffuse Ray'),-.86,1.)); return m.out(m.n('BsdfPrincipled',Base_Color=(.80,.80,.785,1),Roughness=.17,IOR=1.5,Normal=m.bump((n,'Fac'),1.2e-5),Emission_Color=(1.,.955,.88,1),Emission_Strength=s))
def water_mat(K,name='lagoon',dens=1.): # clear water; what little colour it has is red lost along the way, as in every white bath. Clear to shadows and bounced light so the bottom stays lit
    m=K.Mat(name); g=m.n('BsdfPrincipled',Base_Color=(1,1,1,1),Roughness=0.,IOR=1.333,Transmission_Weight=1.); lp=m.n('LightPath'); tr=m.n('BsdfTransparent',Color=(.965,.985,.99,1)); x=m.n('MixShader',Fac=m.math('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(x.inputs[1],g); m.set(x.inputs[2],tr); v=m.n('VolumeAbsorption',Color=(.0,.74,.93,1),Density=dens); GL['tint' if name=='lagoon' else 'tint2']=v.inputs['Density']; return m.out(x,vol=v)
def lights(K): K.light('SUN',(0,0,3),np.array([0,0,3.])+SUNDIR,power=SUNP,color=(1.,.82,.58),size=.55,name='sun'); K.world((.6,.8,1.),0.)
# ---------------- light thrown about by the water ----------------
VDIR=[(np.array([-.80,.30,-.62]),1.),(np.array([-.35,-1.,-.95]),.6),(np.array([.15,.9,-.75]),.5)]      # where the light comes from that the surface throws up at the cliffs: sunlit left cliff, the sun itself, and back
def caustics(f,sheet=None):
    """follow a fine grid of rays through this frame's surface. Map A: sun focused on the china under water (1 = calm). Map B: R nets thrown up on the cliffs, G lens streaks under the wall sheets"""
    h=.0006; xs=np.arange(-.262,.022,h); ys=np.arange(-.112,.1121,h); X,Y=np.meshgrid(xs,ys,indexing='ij'); lv=float(B._at(B.lev,f)); Z=B.pool(X,Y,f,np.full(X.shape,.02)); R,W=wallmaps(); inn=np.clip((bil(W,u_of(np.arctan2(Y,X-B.CX)),np.full(X.shape,lv))-np.hypot(X-B.CX,Y))/.004,0,1); Z=B._gblur(Z-lv,1.0)+lv; gx,gy=np.gradient(Z,h); k=3; I=(np.arange(len(xs)*k-k)/k); J=(np.arange(len(ys)*k-k)/k)
    def up(A): i=I.astype(int); a=(I-i)[:,None]; T=A[i]*(1-a)+A[i+1]*a; j=J.astype(int); b=J-j; return T[:,j]*(1-b)+T[:,j+1]*b
    m=up(inn)>.02; x,y,z,nx,ny,wt=[up(q)[m] for q in (X,Y,Z,gx,gy,inn)]; n=np.stack([-nx,-ny,np.ones_like(nx)],1); n/=np.linalg.norm(n,axis=1)[:,None]; p=np.stack([x,y,z],1)
    d=refr(SUNDIR,n); s=np.full(len(p),.04)
    if f<346: # under water: to the plain bowl
        for _ in range(4): q=p+d*s[:,None]; s=np.clip(s+(_floor(q[:,0],q[:,1])-q[:,2])/d[:,2]*.8,0,.2)
        q=p+d*s[:,None]; A=_splat(q[:,0],q[:,1],wt,AX,AY,AW/NA[0],NA); a0=(h/k)**2/(AW/NA[0]*AH/NA[1]); A=np.maximum(B._gblur(A,1.1),0)/a0; F=B._gblur(A,14.); A=A/np.maximum(F,.25); MA=np.clip(.45+.62*A**1.15,.45,4.)
    else: MA=np.ones(NA)
    M=np.zeros((NU,NV))
    for dv,g in VDIR:
        dv=dv/np.linalg.norm(dv); r=dv-2*(n@dv)[:,None]*n; s=np.full(len(p),.05)
        for _ in range(6): q=p+r*s[:,None]; u=u_of(np.arctan2(q[:,1],q[:,0]-B.CX)); s=np.maximum(s+(bil(W,u,q[:,2])-np.hypot(q[:,0]-B.CX,q[:,1]))*1.0,.002)
        q=p+r*s[:,None]; u=u_of(np.arctan2(q[:,1],q[:,0]-B.CX)); k_=(q[:,2]>Z0_)&(q[:,2]<Z1_); i=(u[k_]*NU).astype(int)%NU; j=((q[k_,2]-Z0_)/(Z1_-Z0_)*(NV-1)).astype(int); M+=g*np.bincount(i*NV+j,wt[k_],NU*NV).reshape(NU,NV)
    M=np.maximum(B._gblur(np.vstack([M[-40:],M,M[:40]]),1.15)[40:-40],0); F=np.maximum(B._gblur(np.vstack([M[-80:],M,M[:80]]),16.)[80:-80],0); zz=np.linspace(Z0_,Z1_,NV); M=M/(F+.12*F.max())*np.exp(-np.maximum(zz-lv,0)/.085)*B.ss(lv-.003,lv+.004,zz); G=np.ones((NU,NV)); out=np.stack([M,G,0*G],-1)
    if sheet is not None: c=sheet; L=sum(np.roll(c,q,0) for q in (-2,2))+np.roll(c,2,1)+np.roll(c,-2,1)-4*c; out[...,1]=np.clip(1-np.clip(L/2.6e-4,-1.5,1.)*.40*np.clip(c/2e-4,0,1),.42,1.95)
    return MA,out
def maps(f,sheet=None): # caustics(), kept on disk
    p=f'{CACHE}maps/f{f:05d}.npz'; src=[B.__file__,__file__,f'{B.WVD}f{max(f,B.W0):05d}.npy']
    if os.path.exists(p) and os.path.getmtime(p)>max(os.path.getmtime(q) for q in src): z=np.load(p); return z['a'].astype(np.float32),z['o'].astype(np.float32)
    os.makedirs(CACHE+'maps',exist_ok=True); a,o=caustics(f,sheet); t=f'{p}.{os.getpid()}.npz'; np.savez(t,a=a.astype(np.float16),o=o.astype(np.float16)); os.replace(t,p); return a,o
def nets(f,out,gain): o=out.copy(); o[...,0]=np.clip(o[...,0],0,9)**1.25*gain; put('B',o)
_zf=None
def _floor(x,y): # height of the plain bowl under a point
    global _zf
    if _zf is None:
        X,Y=np.meshgrid(np.linspace(-.29,.06,176),np.linspace(-.13,.13,131),indexing='ij'); z=np.linspace(-.042,.2,200); D=np.stack([B._egg(X,Y,np.full(X.shape,q)) for q in z],-1); _zf=z[np.argmax(D<1,axis=-1)]; _zf[(D>=1).all(-1)]=.2; _zf=B._gblur(_zf-.05,1.)+.05
    i=np.clip((x+.29)/.35*175,0,174.99); j=np.clip((y+.13)/.26*130,0,129.99); a=i.astype(int); b=j.astype(int); u=i-a; v=j-b; return (_zf[a,b]*(1-v)+_zf[a,b+1]*v)*(1-u)+(_zf[a+1,b]*(1-v)+_zf[a+1,b+1]*v)*u
def _splat(x,y,w,x0,y0,h,sh): i=((x-x0)/h).astype(int); j=((y-y0)/h).astype(int); k=(i>=0)&(j>=0)&(i<sh[0])&(j<sh[1]); return np.bincount(i[k]*sh[1]+j[k],w[k],sh[0]*sh[1]).reshape(sh)
# ---------------- mist: a dozen thin veils hung in front of the lens, each a slice of one drifting cloud, lit where the sun crosses the bowl ----------------
DIST=(.030,.042,.056,.072,.090,.110,.132,.156,.182,.210,.240,.275)
def mist(K):
    m=K.Mat('mist'); P=(pos(m),'Position'); s=sep(m,P); X,Y,Z=(s,'X'),(s,'Y'),(s,'Z'); th=m.attr('th'); GL['mt']=t=m.n('Value'); GL['ma']=a=m.n('Value'); GL['ms']=su=m.n('Value')
    dr=m.n('CombineXYZ',X=m.math('MULTIPLY',(t,'Value'),-.055),Y=m.math('MULTIPLY',(t,'Value'),.035),Z=m.math('MULTIPLY',(t,'Value'),-.10)); q=m.n('VectorMath',dict(operation='ADD')); m.set(q.inputs[0],P); m.set(q.inputs[1],dr); n=m.noise((q,'Vector'),17.,4,.55,.6); w=m.ramp((n,'Fac'),[(.40,0),(.72,1)])
    low=m.math('EXPONENT',m.math('MULTIPLY',m.math('MAXIMUM',m.math('SUBTRACT',Z,B.WL),0.),-1/.020)); dn=m.math('ADD',m.math('MULTIPLY',m.math('MULTIPLY',w,low),16.),m.math('MULTIPLY_ADD',w,1.1,.10)); al=m.math('MULTIPLY',m.math('MULTIPLY',dn,(th,'Fac')),(a,'Value'))
    k=m.math('DIVIDE',m.math('SUBTRACT',ZSEAT,Z),float(SUNDIR[2])); qx=m.math('ADD',m.math('MULTIPLY_ADD',k,float(SUNDIR[0]),X),.105); qy=m.math('ABSOLUTE',m.math('MULTIPLY_ADD',k,float(SUNDIR[1]),Y)); ax=m.math('MULTIPLY',m.math('ABSOLUTE',qx),m.math('MULTIPLY_ADD',m.math('LESS_THAN',qx,0.),1/.197-1/.115,1/.115)); e=m.math('ADD',m.math('POWER',ax,2.2),m.math('POWER',m.math('DIVIDE',qy,.112),2.2)); sun=m.math('MULTIPLY_ADD',e,-1/.10,1/.10,clamp=True)
    dt=m.n('VectorMath',dict(operation='DOT_PRODUCT')); m.set(dt.inputs[0],(pos(m),'Incoming')); dt.inputs[1].default_value=tuple(SUNDIR); fw=m.math('MULTIPLY_ADD',m.math('POWER',m.math('MAXIMUM',(dt,'Value'),0.),9.),3.4,.6); sun=m.math('MULTIPLY',m.math('MULTIPLY',sun,(su,'Value')),fw); c0=m.n('VectorMath',dict(operation='SCALE')); c0.inputs[0].default_value=(2.6,2.05,1.5); m.set(c0.inputs['Scale'],sun); c=m.n('VectorMath',dict(operation='ADD')); m.set(c.inputs[0],(c0,'Vector')); c.inputs[1].default_value=(.020,.042,.060); em=m.n('Emission',Color=(c,'Vector'),Strength=al); ia=m.math('SUBTRACT',1.,m.math('MULTIPLY',al,.8),clamp=True); tr=m.n('BsdfTransparent',Color=m.n('CombineColor',Red=ia,Green=ia,Blue=ia)); ad=m.n('AddShader'); m.set(ad.inputs[0],em); m.set(ad.inputs[1],tr); m.out(ad); V=[];T=[]
    for i,d in enumerate(DIST): x,y=d*1.55,d*.90; V+=[(-x,-y,-d),(x,-y,-d),(x,y,-d),(-x,y,-d)]; T+=[(DIST[min(i+1,len(DIST)-1)]-DIST[max(i-1,0)])/2]*4
    o=OBJ['mist']=K.mesh('mist',V,np.arange(4*len(DIST)).reshape(-1,4),m.m,attrs=dict(th=np.array(T)),smooth=False)
    for k_ in ('visible_diffuse','visible_glossy','visible_transmission','visible_shadow','visible_volume_scatter'): setattr(o,k_,False)
# ---------------- glassy sheets down the cliffs: water as parcels sliding on the map of the wall (gravity, drag on the china, folds that gather it), thickness splatted on the map ----------------
SHD=CACHE+'sheet/'; OUTL=((-.060,-.140),(-.110,.140))      # the two rim outlets; both send the water counterclockwise along the hidden channel, from where it spills over
def flowrate(f): return .55e-3*float(B.key([(B.RIM,0),(B.RIM+4,1),(250,1.),(290,.75),(330,.30),(371,.12)],f))*(f>=B.RIM)     # m3/s from each outlet
def run_sheets(f1=371,n=5.2e-10):
    os.makedirs(SHD,exist_ok=True); g=np.random.default_rng(4); r,_=wallmaps(); du,dz=PERIM/NU,(Z1_-Z0_)/(NV-1); s=np.clip(r-.0,0,.009); s=B._gblur(np.pad(np.vstack([s[-60:],s,s[:60]]),((0,0),(40,40)),'edge'),2.2)[60:-60,40:-40]; ga,gz=np.gradient(np.vstack([s[-1:],s,s[:1]]),du,dz); ga,gz=[np.clip(q[1:-1],-1.2,1.2) for q in (ga,gz)]
    X=np.zeros((0,2)); V=np.zeros((0,2)); wetm=np.zeros((NU,NV)); s0=[float(u_of(np.arctan2(y,x-B.CX)))*PERIM for x,y in OUTL]; raw_=lambda A,q: B._gblur(np.pad(np.vstack([A[-40:],A,A[:40]]),((0,0),(24,24)),'edge'),q)[40:-40,24:-24]; blur=lambda A,q: np.maximum(raw_(A,q),0); ph=g.random(8)*6.28
    for f in range(B.RIM,f1+1):
        dt=B.RT[f]/24; m=max(4,int(np.ceil(dt/.0035))); h_=dt/m; lv=float(B._at(B.lev,f))
        for k in range(m):
            t=B.T_(f)-B.T_(B.RIM)+k*h_; reach=min(1.9*t,.40); q=flowrate(f+k/m)
            for i,a in enumerate(s0):
                c=g.poisson(q*h_/n); x=reach*g.random(c)**1.35; pul=1+.55*np.sin(x*95+t*31+ph[i])*np.sin(x*41-t*17+ph[i+2])+.35*np.sin(x*230-t*60+ph[i+4]); keep=g.random(c)*1.9<pul; x=x[keep]; c=len(x); X=np.vstack([X,np.stack([a+x,Z1_-.001-.004*g.random(c)],1)]); V=np.vstack([V,np.stack([1.75-1.6*x+.12*g.normal(size=c),-.35-.25*g.random(c)],1)])
            i=(X[:,0]/du).astype(int)%NU; j=np.clip(((X[:,1]-Z0_)/dz).astype(int),0,NV-1); id_=i*NV+j; C=blur(np.bincount(id_,minlength=NU*NV).reshape(NU,NV).astype(float),2.2); hh=C*n/(du*dz); vg=[raw_(np.bincount(id_,V[:,b],NU*NV).reshape(NU,NV),2.2)/np.maximum(C,1e-3) for b in (0,1)]; hv=np.maximum(hh[i,j],1.5e-4); sp=np.linalg.norm(V,axis=1)
            V+= .16*np.stack([vg[0][i,j]-V[:,0],vg[1][i,j]-V[:,1]],1); A=np.stack([-6.5*ga[i,j],-8.9-5.*gz[i,j]*0],1); gh=np.gradient(blur(hh,1.5),du,axis=0); A[:,0]-=9.*np.clip(gh[i,j],-1,1); V=(V+h_*A)/(1+h_*.0052*sp/hv)[:,None]; X=X+h_*V; X[:,0]%=PERIM; ok=X[:,1]>max(lv-.006,Z0_+.001); X,V=X[ok],V[ok]
        i=(X[:,0]/du).astype(int)%NU; j=np.clip(((X[:,1]-Z0_)/dz).astype(int),0,NV-1); id_=i*NV+j; C=np.bincount(id_,minlength=NU*NV).reshape(NU,NV).astype(float); hh=blur(C,2.0)*n/(du*dz); vg=[raw_(np.bincount(id_,V[:,b],NU*NV).reshape(NU,NV),2.0)/np.maximum(blur(C,2.0),1e-3) for b in (0,1)]; wetm=np.maximum(wetm*.985,np.clip(hh/2e-4,0,1)); np.savez(f'{SHD}f{f:05d}.npz',h=hh.astype(np.float16),v=np.stack(vg,-1).astype(np.float16),w=(wetm*255).astype(np.uint8))
        if f%8==0: print(f,'parcels',len(X),'film max %.2f mm mean %.2f mm'%(hh.max()*1e3,hh[hh>1e-4].mean()*1e3),flush=True)
_sh={}
def _raw(f):
    if f not in _sh:
        while len(_sh)>9: _sh.pop(next(iter(_sh)))
        z=np.load(f'{SHD}f{f:05d}.npz'); _sh[f]=(z['h'].astype(float),z['v'].astype(float),z['w']/255.)
    return _sh[f]
def _wrapblur(A,sg): return B._gblur(np.pad(np.vstack([A[-40:],A,A[:40]]),((0,0),(24,24)),'edge'),sg)[40:-40,24:-24]
_ns={}; _sc={}
def braids(f,v): # fine streaks of the film: noise smeared along the flow and carried down with it, two copies fading in and out by turns
    ms=(np.abs(v).sum(-1)>1e-3).astype(float); mb=_wrapblur(ms,6.)+.02*_wrapblur(ms,22.)+1e-4; vs=[(_wrapblur(v[...,i]*ms,6.)+.02*_wrapblur(v[...,i]*ms,22.))/mb for i in (0,1)]; sp=np.hypot(*vs)+.05; ca=vs[0]/sp/(PERIM/NU); cz=vs[1]/sp/((Z1_-Z0_)/(NV-1)); U,Z=np.meshgrid(np.arange(NU,dtype=float),np.arange(NV,dtype=float),indexing='ij'); o=0; h=.0011
    for k in (0,1):
        q=f/5.+.5*k; i=int(np.floor(q)); w=np.sin(np.pi*(q-i))**2; key=(2*i+k)%16
        if key not in _ns: n=_wrapblur(np.random.default_rng(900+key).normal(size=(NU,NV)),3.3); _ns[key]=n/n.std()
        N=_ns[key]; u,z=U.copy(),Z.copy(); s=0; m0=int(18*(q-i))
        for m in range(m0+20):
            i0=u.astype(int)%NU; j0=np.clip(z.astype(int),0,NV-1); u-=h*ca[i0,j0]; z-=h*cz[i0,j0]; u%=NU
            if m>=m0: s=s+N[u.astype(int)%NU,np.clip(z.astype(int),0,NV-1)]
        o=o+w*s
    o=_wrapblur(o,1.2); return o/(o.std()+1e-9)
def sheet(f): # film thickness, metres, on the map: the parcels give the tongues, the flow draws them into braids. None when the wall is dry
    if f<B.RIM: return None
    f=min(f,371)
    if f in _sc: return _sc[f]
    n=int(np.interp(f,[B.RIM,176,190],[0,1,3])); L=[_raw(q) for q in range(max(f-n,B.RIM),min(f+n,371)+1)]; h=np.maximum(_wrapblur(sum(q[0] for q in L)/len(L),7.),0); v=_raw(f)[1]; h=h*np.clip(1+.42*braids(f,v),.15,2.2); _sc.clear(); _sc[f]=(h,v,_raw(f)[2]); return _sc[f]
def sheetmesh(f): # -> v,q,velocity of the liquid film on the cliffs
    s=sheet(f)
    if s is None: return None
    h,vg,w=s; h=1.7*h+.00010*w; on=h>.00013; on=np.maximum.reduce([np.roll(on,k,0) for k in (-1,0,1)]); on[:,1:]|=on[:,:-1]; on[:,:-1]|=on[:,1:]; lv=float(B._at(B.lev,f)); zz=np.linspace(Z0_,Z1_,NV); on&=(zz>lv-.0045)[None]; r=wallmaps()[0]; U,Z=np.meshgrid(np.arange(NU)/NU,zz,indexing='ij'); P=wallpoint(U,Z,r+.0004+h-.00012); i=np.arange(NU)[:,None]*NV+np.arange(NV-1); j=((np.arange(NU)+1)%NU)[:,None]*NV+np.arange(NV-1); q=np.stack([i,j,j+1,i+1],-1).reshape(-1,4); q=q[on.ravel()[q].all(1)]; m=np.zeros(NU*NV,bool); m[q.ravel()]=1; id_=np.cumsum(m)-1; ph=ph_of(U); e=np.stack([-np.sin(ph),np.cos(ph),0*ph],-1); sl=.55; vel=e*vg[...,:1]+np.stack([-sl*np.cos(ph),-sl*np.sin(ph),1+0*ph],-1)*vg[...,1:]*.87; k=np.nonzero(m)[0]
    return P.reshape(-1,3)[k],id_[q][:,::-1],vel.reshape(-1,3)[k]*B.RT[f]
def draw_sheet(K,f):
    K.remove(OBJ.get('sheet')); OBJ['sheet']=None; s=sheetmesh(f)
    if s: OBJ['sheet']=K.mesh('sheet',s[0],s[1],OBJ['fall'],attrs=dict(velocity=s[2]))
def froth(f):
    """spray thrown up where the sheets strike the lagoon and the bubbles they drag under; closed-form paths, so any frame can be made on its own"""
    if f<B.RIM+5: return {}
    g=np.random.default_rng(77); n=9000; fb=g.uniform(B.RIM+3,335,n); u=g.random(n); u=np.where(g.random(n)<.6,np.mod((u_of(np.arctan2(.14,-.005))+.02+.34*g.random(n)**1.2)+.5*(g.random(n)<.5),1),u); a=(f-fb)*.5/24*1.; life=.05+.09*g.random(n); k=(a>0)&(a<life)&(g.random(n)<np.array([flowrate(q)/.55e-3 for q in np.arange(0,372)])[np.clip(fb,0,371).astype(int)]); lv=float(B._at(B.lev,f)); up=.25+.75*g.random(n)**2; inn=.05+.35*g.random(n); al=.25*g.normal(size=n)+.35; z=lv+.003+up*a-4.9*a*a; off=.004+inn*a; ph=ph_of(u); r=bil(wallmaps()[1],u,np.full(n,lv))-off; r=r-.0; ph=ph+al*a/np.maximum(r,.03); d=np.stack([B.CX+r*np.cos(ph),r*np.sin(ph),z],1); vr=-inn; dv=np.stack([vr*np.cos(ph)-al*np.sin(ph),vr*np.sin(ph)+al*np.cos(ph),up-9.81*a],1)*.5; dn=np.clip((g.pareto(2.2,n)*1.6),0,9); k&=z>lv
    # bubbles dragged under where the tongues of the sheets strike; the turning water draws each source out into a long spiral that ends in the eye
    m=90000; g=np.random.default_rng(78); fb=g.uniform(B.RIM+3,366,m); life=g.uniform(16,70,m); a=f-fb; s1=g.random(m); s2=g.random(m); s3=g.random(m); sp=g.integers(0,9,m); du=g.normal(size=m); kb=(a>0)&(a<life)&(g.random(m)<np.interp(fb,[170,200,300,366],[.35,.7,1.,.8])); q=np.nonzero(kb)[0]; a,fb,life,s1,s2,s3,sp,du=[v[q] for v in (a,fb,life,s1,s2,s3,sp,du)]
    u=np.where(s3<.80,(sp+.35*np.sin(sp*2.4))/9.+.0055*du+.010*np.sin(fb*.11+sp),s1*7.3%1); ph=ph_of(u); r=bil(wallmaps()[1],u,np.full(len(q),lv))-(.002+.016*s1**1.5); x,y=B.CX+r*np.cos(ph),r*np.sin(ph); fr=np.arange(373); pull=np.r_[0,np.cumsum(.0010+.30*B.dep[:372]*1.)]; r0,a0=B.polar(x,y,f); dr=np.interp(f,fr,pull)-np.interp(fb,fr,pull); rr=r0*np.exp(-dr*(.75+.5*s2)); rm=.5*(r0+rr); T1=np.interp(rm,B._rr,B._at(B.TURN,f)); j=np.clip(fb,0,371).astype(int); w=np.clip((rm-B._rr[0])/.0005,0,120-1e-6); i0=np.where(rm<.06,w.astype(int),np.clip(np.searchsorted(B._rr,rm)-1,120,len(B._rr)-2)); w=(rm-B._rr[i0])/(B._rr[i0+1]-B._rr[i0]); wf=fb-j; T0=(B.TURN[j,i0]*(1-w)+B.TURN[j,i0+1]*w)*(1-wf)+(B.TURN[j+1,i0]*(1-w)+B.TURN[j+1,i0+1]*w)*wf; aa=a0+T1-T0
    ex=B._at(B.eyex,f); x=ex+rr*B.ell(rr)*np.cos(aa); y=rr*np.sin(aa); R=np.minimum(.00011*(1-s3*.9993)**-.40,.0020)*np.clip(a/2,0,1)*np.clip((life-a)/2,0,1); D_,c_=B._at(B.dep,f),B._at(B.core,f); sl=2*D_*c_*c_*rr/(c_*c_+rr*rr)**2; dz=(R*1.15+.0004+.0105*s2**1.6*(1-.5*a/life)); z=B.pool(x,y,f)-dz*np.minimum(np.sqrt(1+sl*sl),3.); om=np.interp(rr,B._rr,B._at(B.omega,f))*B.RT[int(f)]; ok=(skin(x,y,z)>R)&(rr>.009)&(z>-.02)&(R>4e-5); P=np.stack([x,y,z],1)[ok]; R=R[ok]; bv=np.stack([-y*om,(x-ex)*om,0*om],1)[ok]
    return dict(d=d[k].astype(np.float32),dv=dv[k].astype(np.float32),dn=dn[k].astype(np.float32),b=np.column_stack([P,R,0*R]).astype(np.float32),bv=bv.astype(np.float32))
if __name__=='__main__': run_sheets()
