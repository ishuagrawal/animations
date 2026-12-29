"""The brick trunk sewer and the storm-water hall: out of the clay mouth, a fall through the last sunlight, under, and the ride down the river to the overflow weir.
Plan, waves, foam, ride: layouts/trunk.py (bake first). Building, air and materials: sets/trunk.py. Here: the water skin of every frame and all that moves."""
import os, math, numpy as np, bpy
import layouts.trunk as T, sets.trunk as S
from sets.trunk import noise, ss, grid, rod, Bag
import ride.trunkcam as TC
from ride.trunkcam import BK,Q,tm,at
JT=T.C+'/jet'; SP=T.C+'/splash'; NF=T.NF; WATER=dict(tint=(.80,.93,.90),density=1.5)
HITF,UPF,GATEF,LIPF,PLF=[float(Q[k]) for k in ('hit','up','gate','lip','plunge')]
SIDE=os.environ.get('SIDE','')                                        # above | below: which side of the surface the lens stays on, for the frames in which the water line crosses the window
_TP=None
def _pipes():
    global _TP
    if _TP is None: import takes.pipes as P_; _TP=P_
    return _TP
def pose(f):
    if f<13: # still in the drain: the drain's own lens, which has eased onto our path by its last frame
        P_=_pipes(); n=P_.N0+f
        if n<=P_.NF-1: q=P_.cam(n); return (np.asarray(q['pos'])-T.OR)@T.RM,np.asarray(q['dir'])@T.RM,np.asarray(q['up'])@T.RM
    e,d,u=TC.pose(f)
    if SIDE: z=float(T.level(e[0])); e=np.array([e[0],e[1],z+.05+.03*np.logaddexp(0,(e[2]-z-.05)/.03) if SIDE=='above' else e[2]])
    return e,d,u
def camera(f):
    e,d,u=pose(f); P_=_pipes() if f<13 else None; fov=P_.cam(P_.N0+f)['fov'] if P_ and P_.N0+f<=P_.NF-1 else at('fov',f); return dict(pos=T.W(e),dir=T.V(d),up=T.V(u),fov=fov,clip=.006 if f>16 else .002)
def shutter(f): return float(np.interp(f,[0,14,24,HITF,UPF,UPF+10],[.22,.22,.34,.36,.24,.24]))
def exposure(f): return float(np.interp(f,[0,20,HITF,UPF,UPF+20,GATEF-10,GATEF+25,LIPF,PLF],[1.5,1.45,1.6,.6,1.3,1.4,1.5,1.35,1.3]))
def under(f): return SIDE=='below' or (SIDE!='above' and (HITF+.2<f<UPF-.6 or f>PLF-.2))
CARF=(158,196)                                                          # a car crosses the grating over the river
def car(f): # its headlights swing over the grating: direction of the light, strength
    u=(f-CARF[0])/(CARF[1]-CARF[0]); a=(u-.5)*1.7; d=np.array([-.10,math.sin(a),-math.cos(a)]); return d/np.linalg.norm(d),float(ss(0,.22,u)*(1-ss(.72,1.,u)))*2.2
# ------------------------------------------------------------------ materials
def sea_mat(K):
    """Dark clear river water: a mirror by Fresnel over a green-black depth that takes a little of the light; foam rides on it as rafts of bubbles. foam = dose, adv = coordinate that travels with the water"""
    m=K.Mat('sea'); M=m.math; g=(m.attr('foam'),'Fac'); a=(m.attr('adv'),'Vector'); n=(m.attr('near'),'Fac'); r=(m.attr('rgh'),'Fac'); mr=lambda x,a_,b_,lo=0.,hi=1.:m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=x,From_Min=a_,From_Max=b_,To_Min=lo,To_Max=hi)
    w=m.noise(a,2.2,3,.6,.8); wv=m.n('VectorMath',dict(operation='MULTIPLY_ADD')); m.set(wv.inputs[0],(w,'Color')); wv.inputs[1].default_value=(.35,.35,0); m.set(wv.inputs[2],a)
    f1=m.noise(wv,7.,5,.66,.6); f2=m.noise(wv,1.6,3,.6); cov=mr(M('ADD',M('MULTIPLY',f1,.62),M('MULTIPLY',f2,.38)),M('SUBTRACT',.70,M('MULTIPLY',g,.085)),M('SUBTRACT',.78,M('MULTIPLY',g,.070))); v1=m.n('TexVoronoi',dict(feature='DISTANCE_TO_EDGE'),Vector=a,Scale=52.); v2=m.n('TexVoronoi',dict(feature='DISTANCE_TO_EDGE'),Vector=a,Scale=140.); cell=M('MAXIMUM',M('SUBTRACT',1.,mr((v1,'Distance'),.02,.16)),M('MULTIPLY',M('SUBTRACT',1.,mr((v2,'Distance'),.03,.2)),.7)); dens=mr(cov,.25,1.); lace=M('ADD',M('MULTIPLY',cell,M('SUBTRACT',1.,dens)),dens); lace=M('ADD',M('MULTIPLY',lace,n),M('MULTIPLY',M('SUBTRACT',1.,n),.62)); foam=M('MULTIPLY',M('MULTIPLY',cov,lace),mr(g,.05,.5),clamp=True)
    w1=m.n('TexNoise',dict(noise_dimensions='4D'),Vector=a,Scale=3.4,Detail=1.,Roughness=.5); w1.name='chopA'; w2=m.n('TexNoise',dict(noise_dimensions='4D'),Vector=a,Scale=.95,Detail=1.,Roughness=.5); w2.name='chopB'; la=(m.attr('lostA'),'Fac'); lb=(m.attr('lostB'),'Fac'); hb=M('ADD',M('MULTIPLY',w1,M('MULTIPLY',la,.22)),M('MULTIPLY',w2,M('MULTIPLY',lb,.75))); nb=m.bump(hb,1.,1.); fr=m.n('Fresnel',IOR=1.55); m.set(fr.inputs['Normal'],nb)   # waves too short for the mesh at this distance live on as a moving bump
    d=m.n('BsdfDiffuse',Color=(.0008,.0010,.0010,1)); gl=m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=r,Normal=nb); x=m.n('MixShader'); m.set(x.inputs[0],fr); m.set(x.inputs[1],d); m.set(x.inputs[2],gl); fb=m.bump(M('ADD',M('MULTIPLY',cov,.012),M('MULTIPLY',cell,.003)),1.,.8,nb); fd=m.n('BsdfPrincipled',Base_Color=(.60,.62,.58,1),Roughness=.38,Normal=fb); y=m.n('MixShader'); m.set(y.inputs[0],M('MULTIPLY',foam,.85)); m.set(y.inputs[1],x); m.set(y.inputs[2],fd); return S.done(m,y,(.010,.016,.014))
def spray_mat(K): # drops: small lenses that also catch the light that falls on them
    m=K.Mat('spray'); gl=m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=.03); fr=m.n('Fresnel',IOR=1.333); rf=m.n('BsdfRefraction',Color=(1,1,1,1),IOR=1.333,Roughness=0.); x=m.n('MixShader'); m.set(x.inputs[0],fr); m.set(x.inputs[1],rf); m.set(x.inputs[2],gl); df=m.n('BsdfTranslucent',Color=(.85,.9,.9,1)); d2=m.n('BsdfDiffuse',Color=(.8,.85,.85,1)); w=m.n('MixShader',Fac=.5); m.set(w.inputs[1],df); m.set(w.inputs[2],d2); z=m.n('MixShader',Fac=.30); m.set(z.inputs[1],x); m.set(z.inputs[2],w); lp=m.n('LightPath'); tr=m.n('BsdfTransparent'); y=m.n('MixShader'); m.set(y.inputs[0],(lp,'Is Shadow Ray')); m.set(y.inputs[1],S.aired(m,z)); m.set(y.inputs[2],tr); return m.out(y)
def splash_mat(K): # the thrown water: clear glass, faintly green, a trace of air in it
    m=K.Mat('splashwater'); M=m.math; g=(m.attr('foam'),'Fac'); a=(m.attr('adv'),'Vector'); f1=m.noise(a,26.,4,.65,.8); wh=M('MULTIPLY',m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=f1,From_Min=.44,From_Max=.72),M('MULTIPLY',g,.70),clamp=True); p=m.n('BsdfPrincipled',Base_Color=(.94,.98,1.,1),Roughness=0.,IOR=1.333,Transmission_Weight=1.); d=m.n('BsdfDiffuse',Color=(.75,.78,.76,1)); t=m.n('BsdfTranslucent',Color=(.75,.78,.76,1)); w=m.n('MixShader',Fac=.5); m.set(w.inputs[1],d); m.set(w.inputs[2],t); s=m.n('MixShader'); m.set(s.inputs[0],wh); m.set(s.inputs[1],p); m.set(s.inputs[2],w); lp=m.n('LightPath'); tr=m.n('BsdfTransparent',Color=(.92,.96,.95,1)); y=m.n('MixShader'); m.set(y.inputs[0],M('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray'))); m.set(y.inputs[1],s); m.set(y.inputs[2],tr); return m.out(y)
def veil_mat(K): # falling water: threads that stretch as they drop. uv = (metres across, seconds since it left the stone)
    m=K.Mat('veil'); M=m.math; uv=(m.n('UVMap'),'UV'); s=m.n('SeparateXYZ',Vector=uv); tt=m.n('Value'); tt.name='time'; ph=M('SUBTRACT',(tt,0),(s,'Y')); ly=(m.attr('layer'),'Fac'); vec=lambda a,b:m.n('CombineXYZ',X=M('MULTIPLY',(s,'X'),a),Y=M('MULTIPLY',ph,b),Z=M('MULTIPLY',ly,7.3)); n1=m.noise(vec(3.2,1.1),1.,3,.6,.2); n2=m.noise(vec(24.,5.),1.,3,.65); n3=m.noise(vec(70.,26.),1.,2,.6); th=M('MULTIPLY_ADD',(s,'Y'),.035,.39); d=M('ADD',M('MULTIPLY',n1,.55),M('ADD',M('MULTIPLY',n2,.40),M('MULTIPLY',n3,.20))); al=m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=d,From_Min=M('ADD',th,.12),From_Max=M('ADD',th,.34)); al=M('MULTIPLY',al,(m.attr('fade'),'Fac'))
    df=m.n('BsdfDiffuse',Color=(.62,.68,.72,1)); tl=m.n('BsdfTranslucent',Color=(.70,.77,.82,1)); gl=m.n('BsdfGlossy',Color=(.8,.85,.9,1),Roughness=.18); a=m.n('MixShader',Fac=.6); m.set(a.inputs[1],df); m.set(a.inputs[2],tl); b=m.n('MixShader',Fac=.14); m.set(b.inputs[1],a); m.set(b.inputs[2],gl); tr=m.n('BsdfTransparent'); x=m.n('MixShader'); lp=m.n('LightPath'); m.set(x.inputs[0],M('MULTIPLY',M('MULTIPLY',al,.62),M('SUBTRACT',1.,M('MULTIPLY',(lp,'Is Diffuse Ray'),1.)))); m.set(x.inputs[1],tr); m.set(x.inputs[2],S.aired(m,b)); return m.out(x)
def deep_mat(K): # what the eye sees under the surface: green dusk, the last sunlight breaking through the moving skin above, black below
    m=K.Mat('deep'); M=m.math; P=(m.n('TexCoord'),'Object'); d=m.n('VectorMath',dict(operation='NORMALIZE')); m.set(d.inputs[0],P); s=m.n('SeparateXYZ',Vector=d); w=m.n('Value'); w.name='swirl'; k=M('DIVIDE',1.,M('ADD',M('MAXIMUM',(s,'Z'),0.),.22)); sky=m.n('CombineXYZ',X=M('MULTIPLY',(s,'X'),k),Y=M('MULTIPLY',(s,'Y'),k),Z=(w,0)); c1=m.n('TexNoise',dict(noise_type='RIDGED_MULTIFRACTAL') if False else {},Vector=sky,Scale=2.6,Detail=3.,Roughness=.55,Distortion=1.4); rip=m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=(c1,'Fac'),From_Min=.46,From_Max=.66); up=m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=(s,'Z'),From_Min=-.55,From_Max=.95); pz=m.n('VectorMath',dict(operation='DOT_PRODUCT')); m.set(pz.inputs[0],d); pz.inputs[1].default_value=(.50,-.28,.82); sun=M('POWER',M('MAXIMUM',(pz,'Value'),0.),7.); n2=m.noise(m.n('Mapping',Vector=d,Scale=(1,1,.5)),2.2,4,.6,.7); g=m.n('Value'); g.name='gain'
    fz=m.n('Value'); fz.name='froth'; fz.outputs[0].default_value=0.; cl=m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=m.noise(m.n('Mapping',Vector=d,Location=(3,1,2)),2.6,3,.50,.35),From_Min=.25,From_Max=.80)      # froth: the air we took down with us, milky in the sunlight
    e=M('MULTIPLY',M('ADD',M('MULTIPLY',M('MULTIPLY',cl,(fz,0)),M('MULTIPLY_ADD',up,.8,.35)),M('ADD',M('MULTIPLY',up,M('MULTIPLY_ADD',n2,.10,.02)),M('MULTIPLY',sun,M('MULTIPLY_ADD',rip,1.7,.25)))),(g,0)); em=m.n('Emission',Color=(m.ramp(e,[(0.,(.010,.030,.022)),(.10,(.07,.13,.075)),(.45,(.62,.46,.16)),(1.,(1.,.72,.34))]),0),Strength=M('MULTIPLY',e,2.6)); m.m.cycles.emission_sampling='NONE'; return m.out(em)
def mote_mat(K): m=K.Mat('motes'); g=(m.attr('foam'),'Fac'); m.m.cycles.emission_sampling='NONE'; return m.out(m.n('Emission',Color=(.80,.74,.50,1),Strength=m.math('MULTIPLY',g,1.6)))
# ------------------------------------------------------------------ build
_L=[]; H={}; POOLK=420.
def build(K):
    build_(K)
    if max(getattr(K,'todo',[0]))>285: # the pool under the weir: soft dusk over all of it, and less of the one hard beam that used to cut a square out of the foam
        for o in K.D.objects:
            if o.type=='LIGHT' and (T.RM.T@(np.array(o.location)-T.OR))[0]>T.TX+27 and o.data.type=='SPOT': o.data.energy*=.16
        for x_,y_,e_ in ((T.XPOOL+.6,0.,POOLK),(T.XPOOL+5.,0.,POOLK*.5)): o=K.light('AREA',T.W((x_,y_,T.POOL+3.6)),T.W((x_+.8,y_,T.POOL)),e_,(.52,.74,1.),5.,name='pool dusk'); o.visible_camera=o.visible_glossy=o.visible_transmission=False
    if min(getattr(K,'todo',[0]))<40: # the clay pipe we come out of is the same object the pipes take ends in
        import sets.roots as RR, layouts.pipes as PP
        for o in list(K.D.objects):
            if o.name=='mouth': K.remove(o)
        H['claypipe']=RR.mouth_piece(K,PP,s0=19.9,ev=exposure(0))
def build_(K):
    c=bpy.context.scene.cycles; c.diffuse_bounces=1; c.glossy_bounces=3; c.adaptive_threshold=.05; c.transmission_bounces=8; c.max_bounces=10; c.transparent_max_bounces=16; c.blur_glossy=.3
    fr=getattr(K,'todo',None) or [0,NF-1]; ex=[at('e',max(f,0))[0] for f in fr]; S.build(K,min(ex),max(ex)); H.clear(); H.update(sea=sea_mat(K),spray=spray_mat(K),splash=splash_mat(K),veil=veil_mat(K),deep=deep_mat(K),mote=mote_mat(K),Sea=T.Sea())
    u,v=np.meshgrid(np.linspace(0,np.pi,25),np.linspace(0,2*np.pi,49),indexing='ij'); s=np.stack([np.sin(u)*np.cos(v),np.sin(u)*np.sin(v),np.cos(u)],-1).reshape(-1,3); o=K.mesh('deepball',s*.9,grid(25,49),H['deep']); o.visible_shadow=False; H['ball']=o; veils(K)
def add(o): _L.append(o); return o
def cloud(K,name,p,r,mat,glow,vel=None):
    o=K.points(name,p,r,mat,vel); a=o.data.attributes.new('foam','FLOAT','POINT'); a.data.foreach_set('value',np.broadcast_to(np.asarray(glow,np.float32),(len(p),)).copy()); return add(S.place(o))
def veils(K): # sheets and streams that fall free from the brick: x across, seconds down
    B=Bag(); L=[]; Fd=[]
    def put(v,n,m,sl,t,k,l): B.add(v.reshape(-1,3),grid(n,m),np.stack([sl+0*t,t+0*sl],-1).reshape(-1,2)); L.append(np.full(n*m,float(k[1]))); Fd.append((k[0]*(1+0*sl*t)*l).ravel())
    def sheet(p,q,z,zb,k,layer,v0=.4,push=(.25,0)): # from p to q (x,y) at height z down to zb
        l=np.hypot(q[0]-p[0],q[1]-p[1]); n=int(l*12)+2; m=46; tf=(-v0+math.sqrt(v0*v0+2*9.81*(z-zb)))/9.81; s=np.linspace(0,1,n)[:,None]; t=np.linspace(0,1,m)[None]**.8*tf; zz=z-v0*t-4.905*t*t; x=p[0]+(q[0]-p[0])*s+push[0]*t+.05*np.sin(s*17+t*4+layer); y=p[1]+(q[1]-p[1])*s+push[1]*t+.07*np.sin(s*11+t*3+layer*2); put(np.stack([x,y,zz+0*s],-1),n,m,s*l,t,(k,layer),ss(0,.22,np.minimum(s,1-s)*l+0*t))
    v=T.VEIL
    for j in range(2): # seepage round the whole arch at the end of the sewer: falls from every joint of the ring
        n=70; m=44; a=np.linspace(.10,math.pi-.10,n)[:,None]; y=-(T.RT-.12)*np.cos(a); z=T.HZ+T.TSPR+(T.RT-.12)*np.sin(a); tf=np.sqrt(2*(z-T.HZ+.1)/9.81); t=np.linspace(0,1,m)[None]**.8*tf; put(np.stack([v['x']+.10*j+.25*t+.03*np.sin(y*9+t*4),y+.03*np.sin(y*7+t*3+j),z-4.905*t*t],-1),n,m,y+3.,t,(.95,j),1.+0*a)
    for i,(x,y,wx,wy) in enumerate(T.FALLS):
        z=T.HZ+T.HSPR+T.HR*.93; zb=float(T.level(min(x,T.LIP)))-.1
        for j in range(3): o=(j-1)*.13; ax=wx>wy; w=max(wx,wy); sheet((x-(w if ax else -o),y-(0 if ax else w)+(o if ax else 0)),(x+(w if ax else o),y+(0 if ax else w)+(o if ax else 0)),z,zb,1.15,10+i*3+j)
    for i,(ix,sg,r,z0) in enumerate(T.INLETS): # the side drains pour: a rounded tongue of white water
        zf=z0+float(T.tz(ix)); zb=float(T.level(ix))-.1; 
        for j in range(3):
            n=26; m=34; w=r*(.80-.10*j); s=np.linspace(-1,1,n)[:,None]; t0=.10; tf=t0+math.sqrt(2*(zf-zb)/9.81); t=np.linspace(0,1,m)[None]*tf; b=.10*r*(1-s*s)*1.0; tt=np.maximum(t-t0,0); zz=zf+.05+r-np.sqrt(np.maximum(r*r-(w*s)**2,0))+.09*(1-s*s)*(1-j*.4)-4.905*tt*tt; yy=sg*(T.RT+.16-1.55*t-.10*(1-j)*(1-s*s)*tt); xx=ix+w*s*(1-.30*np.minimum(tt*2,1))+.55*tt*.6; put(np.stack([xx,yy+0*s,zz],-1),n,m,(s+1)*w,t+.18,(1.7,40+i*3+j),ss(0,.12,(1-np.abs(s))*w+0*t))
    me=K.mesh_data('veil',np.concatenate(B.v),np.concatenate(B.f),uv=np.concatenate(B.u),attrs=dict(layer=np.concatenate(L),fade=np.concatenate(Fd))); me.materials.append(H['veil']); o=S.inst(K,me); o.visible_shadow=False; H['veilobj']=o
# ------------------------------------------------------------------ the water skin
def sheet(e,d,f): # plan positions, dense where the eye is: rays of a fan around us, distances in steady ratio
    p=math.degrees(math.asin(d[2])); h=max(e[2]-float(T.level(e[0])),.05); wide=78 if p>-14 else 180; na=int(np.interp(wide,[78,180],[980,1500])); a=math.atan2(d[1],d[0])+np.radians(np.linspace(-wide,wide,na)); r=[max(.35*h,.03) if wide<100 else .004]
    while r[-1]<150: q=r[-1]; r.append(q+min(max(.0075*q,.0032),max(.05*q,.02)) if q<60 else q*1.02)
    r=np.array(r); R,A=np.meshgrid(r,a,indexing='ij'); X=e[0]+R*np.cos(A); Y=e[1]+R*np.sin(A); return X,Y,R,h
def skin(K,f,t,e,d,hole=None):
    sea=H['Sea'].at(t,at('D',f)); B=np.load(f'{BK}/f{f:05d}.npz'); D=float(B['D']); X,Y,R,h=sheet(e,d,f); n,m=X.shape; keep=(np.abs(Y)<np.where(X<T.TX,2.95,T.BAY*T.NY-.3))&(X>-.3)&(X<T.X1+7); x,y,r=X.ravel(),Y.ravel(),R.ravel(); da=2*math.radians(78 if n and False else 1); sp=np.maximum(.0075*r,.0032)
    lam=lambda a,b_:ss(a,b_,sp)[:,None]; k1,k2,k3=lam(.024,.036),lam(.062,.088),lam(.22,.32); near=r<8.; nq=lambda i,mk:sea.swell(x[mk],y[mk],i); q=np.zeros((len(x),3),np.float32); la=np.zeros(len(x)); lb=np.zeros(len(x)); bands=[1-k1,k1*(1-k2),k2*(1-k3),k3]
    for i,bw in enumerate(bands): mk=bw[:,0]>0; q[mk]+=bw[mk]*nq(i,mk); la+=bw[:,0]*(sea.A.lost[min(i,1)]+(sea.A.lost[2]-sea.A.lost[1])*.15*(i>1)); lb+=bw[:,0]*(sea.A.lost[i]-sea.A.lost[1] if i>1 else 0)                    # each distance only carries waves the mesh can hold; the slopes left out become roughness
    j1,j2,j3=lam(.0042,.0062),lam(.010,.014),lam(.030,.045); amp=np.interp(x,[0,3,9,T.TX,T.TX+4,34,T.LIP],T.AMPV[:7])**2; la*=amp; lb*=amp; rip=np.interp(x,[0,8,24],[.70,.95,.90])**2*.35
    for i,bw in enumerate([1-j1,j1*(1-j2),j2*(1-j3),j3]):
        mk=(bw[:,0]>0); la+=bw[:,0]*rip*(sea.B.lost[i] if i<3 else .105**2)*.8
        if i<3 and mk.any(): q[mk]+=bw[mk]*sea.ripple(x[mk],y[mk],i)
    z=T.level(x)+sea.still(x,y)+q[:,0]; fine=ss(2.,30.,r); rgh=np.clip(.025+.55*np.sqrt(np.sqrt(la+lb+1e-7))*(.35+.65*fine),.03,.26); la,lb=np.sqrt(la),np.sqrt(lb); near_=1-ss(4.,11.,r); X_=x-D
    for tk,cx,cy in T.pulses(Q,Q,t): a_=t-tk; rr=np.hypot(X_-cx,y-cy); z+=.014*math.exp(-a_/1.2)*np.exp(-((rr-.12-1.25*a_)/(.07+.06*a_))**2)*np.cos((rr-.12-1.25*a_)*24)*ss(.0,.1,a_)
    foam=T.bil(B['g'].astype(np.float32),(x-T.GX0)/T.GDX,(y+13)/T.GDX)*(np.abs(y)<12.9)
    v=np.stack([x+q[:,1],y+q[:,2],z],1); fc=grid(n,m); kp=keep.ravel(); fc=fc[kp[fc].all(1)]
    if hole is not None: c=v[fc].mean(1); fc=fc[~hole(c[:,0],c[:,1])]
    ui,fc=np.unique(fc,return_inverse=True); fc=fc.reshape(-1,4)[:,::-1]; v,foam,rgh,near_,la,lb=v[ui],foam[ui],rgh[ui],near_[ui],la[ui],lb[ui]; me=K.mesh_data('sea',v,fc,attrs=dict(foam=foam,rgh=rgh,near=near_,lostA=la,lostB=lb,adv=np.stack([X_[ui],y[ui],0*y[ui]],1))); me.materials.append(H['sea']); o=S.inst(K,me); add(o); return o,B,sea
def move(K,o,vel): # travel of the water during the shutter, rigid
    from mathutils import Matrix,Vector; o.rotation_mode='QUATERNION'; d=Vector(T.V(np.asarray(vel,float))); b=o.matrix_world.translation.copy()
    for j,k in ((0,-1),(1,0),(2,1)): o.location=b+d*k; o.keyframe_insert('location',frame=j)
    [setattr(p,'interpolation','LINEAR') for c in K.fcurves(o) for p in c.keyframe_points]
_now=[0]
def frame(K,f):
    _now[0]=f
    for o in _L: K.remove(o)
    _L.clear(); t=tm(f); e,d,u=pose(f); f_=min(max(f,0),NF-1); U=under(f)
    bpy.data.node_groups['AIR'].nodes['drift'].inputs['Location'].default_value=(.10*t,.06*t,.05*t)
    bpy.data.node_groups['AIR'].nodes['mist'].outputs[0].default_value=S.AMBK*float(np.interp(f,[LIPF,LIPF+16],[1.,.12]))        # over the lip and into the dark
    for k in 'AB': H['sea'].node_tree.nodes['chop'+k].inputs['W'].default_value=t*(1.5 if k=='A' else .8)
    H['veil'].node_tree.nodes['time'].outputs[0].default_value=t+20.; H['ball'].hide_render=not U; H['veilobj'].hide_render=U
    for n,sp in S._live.get('dance',[]): n.inputs['W'].default_value=t*.55*sp
    if 'car' in S._live: # headlights
        from mathutils import Vector; q,L=S._live['car']; dd,st=car(f); S.swing('car',dd,st*.22); c=np.array([q['x'],q['y'],S.gz(q)]); L.location=T.W(c-dd*q['D']); L.rotation_euler=Vector(T.V(dd)).to_track_quat('-Z','Y').to_euler(); L.data.energy=max(st,1e-4)*S.EK*4*math.pi*(q['D']+4.5)**2*.55
    if U: return submerged(K,f,t,e,d)
    sf=f'{SP}/f{f_:05d}.npz'; sp=np.load(sf) if f<HITF+3 and os.path.exists(sf) else None; o_,s_=T.SW['o'],T.SW['s']; ins=(lambda x,y:(x>o_[0]+.10)&(x<o_[0]+s_[0]-.10)&(y>o_[1]+.08)&(y<o_[1]+s_[1]-.08)) if sp is not None else None
    o,B,sea=skin(K,f_,t,e,d,ins); rt=float(Q['RT'][f_]); mv=np.array([float(T.U(e[0])) if t>T.T_HIT else 0,0,0])*rt/24; move(K,o,mv)
    if sp is not None: splash(K,sp,sea,B,t,e,rt)
    if f<HITF+3 and os.path.exists(f'{JT}/f{f_:05d}.npz'): jet(K,np.load(f'{JT}/f{f_:05d}.npz'),t,e,rt,B)
    spray(K,f,t,e,rt,B); pipewater(K,f) if f<=20 else None
_PW={}
def pipewater(K,f): # the drain's own simulated water runs on through the last of the pipe: the same frames, the same liquid, carried along with us
    import layouts.pipes as PP; TP=_pipes()
    L=PP.path; C,Tn=[np.asarray(x) for x in L.frame(PP.LEN)[:2]]; s=lambda g: PP.LEN+float((np.asarray(camera(g)['pos'])-C)@Tn); n=int(np.clip(round(TP.N0+f),0,TP.NF-1)); z=np.load(TP.water(n)); sh=s(f)-float(TP.cam(n)['s']) if TP.N0+f>TP.NF-1 else 0.; v=z['v']+(Tn*sh).astype(np.float32); q=z['q']; c=((v[q].mean(1)-C)@Tn); q=q[(c<.004)&(c>-.9)]
    if not len(q): return
    H['pw']=H.get('pw') or K.water_mat('pipewater',**TP.WATER); u,qq=np.unique(q,return_inverse=True); o=add(K.mesh('pipewater',v[u],qq.reshape(-1,4),H['pw'])); ds=Tn*(s(f+1)-s(f-1))/2
    if 'claypipe' in H: H['claypipe'].objects.link(o)
    for j,k in ((0,-1),(1,0),(2,1)): o.location=ds*k; o.keyframe_insert('location',frame=j)
    d=z['d']+(Tn*sh).astype(np.float32); d=d[((d-C)@Tn)<0]; (add(K.points('pipedrops',d,.0006,K.DROP)) if len(d) else None)
def splash(K,z,sea,B,t,e,rt):
    v,q,ve=z['v'].astype(float),z['q'].astype(np.int64),z['vel'].astype(float); o,s=T.SW['o'],T.SW['s']; rim=(np.abs(v[:,0]-o[0]-s[0]/2)>s[0]/2-.35)&(np.abs(v[:,0]-o[0]-s[0]/2)<s[0]/2-.15)&(v[:,2]>-.05)&(v[:,2]<.35); up0=float(np.median(v[rim,2])) if rim.any() else 0.; v[:,2]-=up0*(1-ss(.10,.55,v[:,2]-up0))      # the tank of the simulation swells a little; put its still water back at the river's level
    c=v[q].mean(1); q=q[((np.linalg.norm(c-e,axis=1)>.75)|(c[:,2]<.05)|(_now[0]>=HITF-1))&(c[:,2]>-.30)&(c[:,0]>o[0]+.06)&(c[:,0]<o[0]+s[0]-.06)&(c[:,1]>o[1]+.05)&(c[:,1]<o[1]+s[1]-.05)]; ui,q=np.unique(q,return_inverse=True); q=q.reshape(-1,4); v,ve=v[ui],ve[ui]
    ed=np.minimum.reduce([v[:,0]-o[0],o[0]+s[0]-v[:,0],v[:,1]-o[1],o[1]+s[1]-v[:,1]]); w=(1-ss(.12,.42,ed))*(np.abs(v[:,2])<.12); v[:,2]=v[:,2]*(1-w)+w*sea.z(v[:,0],v[:,1]); v[:,2]+=(1-w)*np.exp(-(v[:,2]/.05)**2)*(1.6*sea.swell(v[:,0],v[:,1],0)[:,0]+1.8*sea.ripple(v[:,0],v[:,1],0)[:,0]); sp=np.linalg.norm(ve,axis=1); g=T.bil(B['g'].astype(np.float32),(v[:,0]-T.GX0)/T.GDX,(v[:,1]+13)/T.GDX); glow=g*(1-.5*ss(.05,.4,v[:,2]))+1.0*ss(.8,3.,sp)*(1-w); n=np.cross(v[q[:,2]]-v[q[:,0]],v[q[:,3]]-v[q[:,1]]); up=n[:,2]>0; flat=(v[q].mean(1)[:,2]<.07)&(n[:,2]>.80*np.linalg.norm(n,axis=1))
    at_=dict(foam=glow,rgh=np.full(len(v),.03),near=np.ones(len(v)),lostA=np.zeros(len(v)),lostB=np.zeros(len(v)),adv=v*[1,1,1]-np.array([float(B['D']),0,0]))
    for k,mat in ((flat,'sea'),(~flat,'splash')):
        if k.any(): i,qq=np.unique(q[k],return_inverse=True); me=K.mesh_data('spl_'+mat,v[i],qq.reshape(-1,4),attrs={a:b[i] for a,b in at_.items()}); me.materials.append(H[mat]); add(S.inst(K,me))
    dd=z['d'].astype(float); dd[:,2]-=up0*(1-ss(.10,.55,dd[:,2]-up0)) if len(dd) else 0; dv=z['dv'].astype(float); k=((dd-e)**2).sum(1)>.03**2; dd,dv=dd[k],dv[k]; r=np.random.default_rng(3)
    if len(dd): m=2; P=np.repeat(dd,m,0)+r.normal(0,.006,(len(dd)*m,3)); cloud(K,'spdrops',P,.0021*np.exp(r.normal(-.3,.5,len(P))).clip(.3,2.),H['spray'],0.,T.V(np.repeat(dv,m,0)*rt))
def jet(K,j,t,e,rt,B): # our own stream; near its foot the pool lights it from below and the plankton in the churned edge joins in
    v,ve,q=j['v'].astype(float),j['vel'].astype(float),j['q']; c_=v[q].mean(1); q=q[(c_[:,2]>-.02)&((np.linalg.norm(c_-e,axis=1)>.55)|(_now[0]<24)|(_now[0]>=HITF-1))]; nr=((v-e)**2).sum(1)<.15**2; mv=(ve[nr].mean(0) if nr.any() else np.array([1.2,-.3,-1.]))*rt/24; g=.8*np.exp(-np.maximum(v[:,2],0)/.12); me=K.mesh_data('jet',v,q,attrs=dict(foam=g,adv=v)); me.materials.append(H['splash']); o=S.inst(K,me); move(K,o,mv); add(o); dd=j['d'].astype(float); dd=dd[((dd-e)**2).sum(1)>.025**2]; r=np.random.default_rng(5)
    if len(dd): cloud(K,'jetdrops',dd,.0042*(.18+.22*r.random(len(dd))),H['spray'],0.,np.tile(T.V(mv),(len(dd),1)))
def emitters(): # places that throw drops for ever: the foot of the veil, the streams and the side drains, rollers over the steps, noses of the piers
    E=[]; v=T.VEIL; E.append(dict(p=lambda r,n:np.stack([v['x']+.22+r.normal(0,.10,n),r.uniform(v['y0'],v['y1'],n)],1),n=2600,v=(1.1,.7),T=.36,s=.0026))
    for x,y,wx,wy in T.FALLS: E.append(dict(p=lambda r,n,x=x,y=y,wx=wx,wy=wy:np.stack([x+.2+r.uniform(-1,1,n)*wx+r.normal(0,.12,n),y+r.uniform(-1,1,n)*wy+r.normal(0,.12,n)],1),n=1500,v=(1.6,.9),T=.46,s=.0034))
    for ix,sg,r0,z0 in T.INLETS: E.append(dict(p=lambda r,n,ix=ix,sg=sg,r0=r0:np.stack([ix+.22+r.normal(0,r0*.5,n),sg*(T.RT-.80)+r.normal(0,.16,n)],1),n=2400,v=(1.7,1.2),T=.50,s=.0030))
    for px in T.PX:
        for py in T.PY:
            if px<T.LIP and abs(py)<9: E.append(dict(p=lambda r,n,px=px,py=py:(lambda a:np.stack([px+.70*np.cos(a),py+.70*np.sin(a)],1))(np.pi+r.normal(0,.7,n)),n=160,v=(.7,.5),T=.30,s=.0028))
    return E
EM=emitters()
def spray(K,f,t,e,rt,B):
    P=[];R=[];Gl=[];Ve=[]; r=np.random.default_rng(77)
    for i,E in enumerate(EM):
        n=E['n']; p0=E['p'](r,n); ph=r.random(n); tau=E['T']*r.uniform(.6,1.25,n); a=(t/tau+ph); cyc=np.floor(a); a=(a-cyc)*tau; j=(np.sin(cyc*12.99+np.arange(n)*78.2)*43758.5)%1; x=p0[:,0]+(j-.5)*.3; y=p0[:,1]+((j*7)%1-.5)*.6
        if np.abs(x.mean()-e[0]-14)>16 : r.normal(size=(n,3)); r.normal(size=n); r.exponential(size=n); continue
        q=r.normal(size=(n,3)); vz=np.abs(E['v'][0]*(.45+.55*((j*3.7)%1))*(1+.25*q[:,2])); vx=float(T.U(x.mean()))*.55+E['v'][1]*q[:,0]*.5; vy=E['v'][1]*q[:,1]*.5; z=T.level(x)+.03+vz*a-4.905*a*a; s=E['s']*np.exp(.55*r.normal(size=n)-.2); gl=r.exponential(size=n)*0; k=(z>T.level(x+vx*a)-.02); pp=np.stack([x+vx*a,y+vy*a,z],1); k&=((pp-e)**2).sum(1)>.10**2; P.append(pp[k]); R.append(s[k]); Gl.append(gl[k]); Ve.append(np.stack([vx,vy,vz-9.81*a],1)[k])
    for i,G in enumerate(T.GRATES): # it is raining up there: drops fall through the gratings and flash in the light
        if not e[0]-1<G['x']<e[0]+18: continue
        q=np.random.default_rng(500+i); n=150 if G.get('hall') else 110; h=S.gz(G)-float(T.level(min(G['x'],T.LIP))); tf=math.sqrt(2*h/9.81); a=t/tf*q.uniform(.92,1.,n)+q.random(n); cy=np.floor(a); a=(a-cy)*tf; j=np.modf(np.sin(cy*12.9+np.arange(n)*78.2)*43758.5)[0]; ex,ey=S.half(G); x=G['x']+(q.uniform(-1,1,n)+.3*j)*ex*.8; y=G['y']+(q.uniform(-1,1,n)-.3*j)*ey*.8; pp=np.stack([x,y,S.gz(G)-4.905*a*a],1); k=((pp-e)**2).sum(1)>.35**2; P.append(pp[k]); R.append((.0024*np.exp(q.normal(0,.35,n)))[k]); Gl.append(np.zeros(k.sum())); Ve.append(np.stack([0*a,0*a,-9.81*a],1)[k])
    if P and sum(map(len,P)): cloud(K,'spray',np.concatenate(P),np.concatenate(R),H['spray'],np.concatenate(Gl).clip(0,5),T.V(np.concatenate(Ve)*rt/1.))
def submerged(K,f,t,e,d):
    import mathutils; ball=H['ball']; ball.rotation_euler=(0,0,T._a)
    for j,df in ((0,-1),(1,0),(2,1)): ball.location=mathutils.Vector(T.W(pose(f+df)[0])); ball.keyframe_insert('location',frame=j)
    [setattr(k_,'interpolation','LINEAR') for c in K.fcurves(ball) for k_ in c.keyframe_points]; last=f>PLF-1; n=H['deep'].node_tree.nodes; a=t-(T.T_HIT if not last else float(Q['tpl'])); n['swirl'].outputs[0].default_value=1.1*a+(3 if last else 0); n['gain'].outputs[0].default_value=.75+.35*math.sin(a*7)*math.exp(-a*2) if not last else .5*math.exp(-a/.10)*(f<NF-3); n['froth'].outputs[0].default_value=.20*math.exp(-a/.22) if not last else .06*math.exp(-a/.08); g=np.random.default_rng(9 if not last else 10); rt=float(Q['RT'][min(f,NF-1)])
    # the plume we dragged down with us: a torn cone of bubbles, wound up by whirls, rising and thinning
    N=16000 if not last else 5000; p=g.normal(size=(N,3)); p/=np.linalg.norm(p,axis=1,keepdims=True); p*=(.85*g.random(N)**.45)[:,None]; C_=np.array([[.42,.10,.10],[.28,-.34,-.12],[.35,.30,-.26],[-.05,0,.3]]); A_=np.array([[.4,.1,.9],[.8,-.3,.5],[.6,.5,.6],[0,0,1.]]); A_/=np.linalg.norm(A_,axis=1,keepdims=True); W_=np.array([5.2,-6.5,5.8,3.]); tw=.45*(1-math.exp(-a/.45)); vel=np.zeros_like(p)
    for c,ax,w in zip(C_,A_,W_):
        r=p-c; h=(r@ax)[:,None]*ax; pr=r-h; rr=np.linalg.norm(pr,axis=1); k=np.exp(-(np.linalg.norm(h,axis=1)/.22)**2); th=w*tw/(1+(rr/.11)**2)*1.6*k; q=np.cross(ax,pr); p=c+h*(1-.55*k[:,None]*tw)+pr*np.cos(th)[:,None]+q*np.sin(th)[:,None]; vel+=q*(w/(1+(rr/.11)**2)*k*math.exp(-a/.45))[:,None]
    dens=noise(p*3.1+[0,0,-a*.5],1.,3,5); rb=(.0016*np.exp(g.normal(0,.65,N))).clip(.0005,.010); vz=.10+rb*45; p[:,2]+=vz*a; p[:,2]=(p[:,2]+.85)%1.7-.85; vel[:,2]+=vz; dd=np.linalg.norm(p,axis=1); k=(dd>.045+2.5*rb)&(dd<.84)&(dens>.40+.16*min(a/.6,1.))&(g.random(N)<(math.exp(-a*1.0)*.75+.25)); add(S.place(K.points('bubs',(p+e)[k],rb[k],K.BUB,T.V(vel[k]*rt))))
    m=5000; q=g.normal(size=(m,3)); q/=np.linalg.norm(q,axis=1,keepdims=True); q*=(.8*g.random(m)**.45)[:,None]; q=q+[0,0,.03*a]; s=np.linalg.norm(q,axis=1); k=s>.06; cloud(K,'motes',(q+e)[k],(.00035*np.exp(g.normal(0,.5,m)))[k],H['mote'],(g.exponential(.5,m)*(.25+.75*np.clip(q[:,2]/.5+.3,0,1)))[k]*(1 if not last else .4*math.exp(-a/.12)),T.V(np.tile([.1*rt,0,.05*rt],(k.sum(),1))))
