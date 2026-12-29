"""The brick trunk sewer and the storm-water hall. Geometry in the local frame of layouts/trunk.py (T), placed by MW. Every brick near us is a real one: laid in courses on a curved surface, worn, set a little in or out, with sunk lime joints.
Air: every material passes through the node group AIR, which adds what lies between the ray's start and the surface in closed form: extinction, ambient scatter, low mist on the water,
and the shafts under the street gratings: pyramids of light with the comb of the bars integrated exactly along the ray. No volume rendering, no noise, right in reflections too."""
import numpy as np, math, bpy
from mathutils import Matrix, Vector
import layouts.trunk as T
ss=T.ss; S=lambda h:np.array(__import__('kit').srgb(h)[:3])
rs=np.random.default_rng(77); _tab=rs.random((64,64,64)).astype(np.float32)
def noise(p,s=1.,o=1,seed=0): # smooth value noise 0..1 on points (n,3), o octaves
    p=np.asarray(p,np.float32)*s+seed*7.31; r=0; a=1.; w=0
    for _ in range(o):
        i=np.floor(p).astype(np.int32); f=p-i; f=f*f*(3-2*f); i&=63; j=(i+1)&63; g=lambda a_,b_,c_:_tab[a_,b_,c_]
        x0,y0,z0=i.T; x1,y1,z1=j.T; fx,fy,fz=f.T; v=((g(x0,y0,z0)*(1-fz)+g(x0,y0,z1)*fz)*(1-fy)+(g(x0,y1,z0)*(1-fz)+g(x0,y1,z1)*fz)*fy)*(1-fx)+((g(x1,y0,z0)*(1-fz)+g(x1,y0,z1)*fz)*(1-fy)+(g(x1,y1,z0)*(1-fz)+g(x1,y1,z1)*fz)*fy)*fx
        r=r+a*v; w+=a; a*=.5; p=p*2.03+11.7
    return r/w
def uv3(u,v,k=0.): return np.stack([u,v,np.full_like(u,k)],-1)
def grid(n,m): i=np.arange(n-1)[:,None]*m+np.arange(m-1); return np.stack([i,i+1,i+m+1,i+m],-1).reshape(-1,4)
MW=Matrix([[*T.RM[i],T.OR[i]] for i in range(3)]+[[0,0,0,1]])
def place(o,x=0.,y=0.,z=0.,flip=False,rot=0.): o.matrix_world=MW@Matrix.Translation((x,y,z))@(Matrix.Rotation(rot,4,'Z') if rot else Matrix.Identity(4))@(Matrix.Diagonal((1,-1,1,1)) if flip else Matrix.Identity(4)); return o
class Bag: # merge many small meshes (vertices, quads, uv in metres, colour)
    def __init__(b): b.v=[];b.f=[];b.u=[];b.c=[];b.n=0
    def add(b,v,f,uv=None,c=(1,1,1,0)): v=np.asarray(v,float); f=np.asarray(f); b.v.append(v); b.f.append(f+b.n); b.u.append(np.zeros((len(v),2)) if uv is None else np.asarray(uv,float)); b.c.append(np.broadcast_to(np.asarray(c,float),(len(v),4))); b.n+=len(v); return b
    def data(b,K,name,mat): me=K.mesh_data(name,np.concatenate(b.v),np.concatenate(b.f),uv=np.concatenate(b.u),attrs=dict(col=np.concatenate(b.c))); me.materials.append(mat); return me
def inst(K,me,x=0.,y=0.,z=0.,flip=False,rot=0.): return place(K.link(bpy.data.objects.new(me.name,me)),x,y,z,flip,rot)
# ------------------------------------------------------------------ air
PITCH=.104; EXT=.020
def basis(g): # grating frame: across the slots, along the slots, travel of light
    d=np.asarray(g['d'],float); e=np.array([1.,0,0]) if g['ax']=='x' else np.array([0,1.,0]); e=e-d*(e@d); e/=np.linalg.norm(e); return e,np.cross(d,e),d
def crown(g): return (T.HZ+T.HCROWN) if g.get('hall') else float(T.tz(g['x']))+T.CROWNT
def gz(g): return crown(g)+(.34 if g.get('hall') else .32)                       # the iron lies a little above the brick
def beamframe(g,d=None): # world -> beam coordinates (across, along, depth from the lamp)
    h=dict(g,d=g['d'] if d is None else d); e1,e2,dd=basis(h); c=np.array([g['x'],g['y'],gz(g)])-dd*g['D']; R=np.stack([T.V(e1),T.V(e2),T.V(dd)]); l=-R@T.W(c); return R,l
class Grp: # node group with the kit's Mat helper methods
    def __new__(c,K,name):
        s=object.__new__(K.Mat); s.t=bpy.data.node_groups.new(name,'ShaderNodeTree'); s.t.interface.new_socket('Shader',in_out='INPUT',socket_type='NodeSocketShader'); s.t.interface.new_socket('Shader',in_out='OUTPUT',socket_type='NodeSocketShader'); s.i=s.t.nodes.new('NodeGroupInput'); s.o=s.t.nodes.new('NodeGroupOutput'); return s
XR=dict(lo=-1.,hi=46.)
def lxof(m,P): # local x of a world point, 0..1 over the whole place
    n=m.n('VectorMath',dict(operation='DOT_PRODUCT')); m.set(n.inputs[0],P); n.inputs[1].default_value=tuple(float(v) for v in T.RM[:,0]); a=float(T.OR@T.RM[:,0]); return m.n('MapRange',Value=(n,'Value'),From_Min=a+XR['lo'],From_Max=a+XR['hi'])
def stops(L): return [((x-XR['lo'])/(XR['hi']-XR['lo']),tuple(c)) for x,c in L]
AMBX=[(1.,(.016,.013,.010)),(8.,(.017,.0125,.009)),(12.,(.016,.012,.010)),(15.,(.010,.015,.020)),(18.5,(.013,.015,.022)),(23.,(.0125,.0185,.027)),(40.,(.013,.0195,.028))]
FILLX=[(1.,(.052,.050,.047)),(8.,(.050,.047,.044)),(12.,(.046,.045,.045)),(15.,(.040,.049,.055)),(18.5,(.048,.043,.053)),(23.,(.042,.048,.058)),(39.,(.036,.047,.060)),(44.,(.014,.019,.026))]
def air_group(K,G):
    m=Grp(K,'AIR'); M=m.math; vm=lambda op,a,b=(0,0,0),c=None:(lambda n:(m.set(n.inputs[0],a),m.set(n.inputs[1],b),(m.set(n.inputs[2],c) if c is not None else None),n)[-1])(m.n('VectorMath',dict(operation=op))); sca=lambda a,k:(lambda n:(m.set(n.inputs[0],a),m.set(n.inputs['Scale'],k),n)[-1])(m.n('VectorMath',dict(operation='SCALE'))); xyz=lambda a:m.n('SeparateXYZ',Vector=a); cxyz=lambda a,b,c:m.n('CombineXYZ',X=a,Y=b,Z=c)
    geo=m.n('NewGeometry'); lp=m.n('LightPath'); Lr=M('MINIMUM',(lp,'Ray Length'),200.); P=(geo,'Position'); I=(geo,'Incoming'); O=vm('ADD',P,sca(I,Lr)); d=sca(I,-1.); tup=lambda a:tuple(float(x) for x in a); tot=None; mom=None; col=None; _live['beams']=[]
    from mathutils import Matrix as MX
    for k,g in enumerate(G):
        R,l=beamframe(g); eu=MX(R.tolist()).to_euler('XYZ'); O_=O if tot is None else vm('MULTIPLY_ADD',cxyz(tot,tot,tot),(1e-20,)*3,O); d_=d if tot is None else vm('MULTIPLY_ADD',cxyz(tot,tot,tot),(1e-20,)*3,d)      # a false dependency makes Cycles work through the beams one after the other: all at once they overflow its shader stack
        mp=m.n('Mapping',dict(vector_type='POINT'),Vector=O_,Location=tup(l),Rotation=tuple(eu)); mv=m.n('Mapping',dict(vector_type='POINT'),Vector=d_,Rotation=tuple(eu)); q0,q1=xyz(mp),xyz(mv); u0,v0,w0,u1,v1,w1=[(q,c) for q in (q0,q1) for c in 'XYZ']; D=g['D']; a,b=g['a'],g['b']; ap,bp=a/D,b/D
        aw0,aw1,bw0,bw1=M('MULTIPLY',w0,ap),M('MULTIPLY',w1,ap),M('MULTIPLY',w0,bp),M('MULTIPLY',w1,bp); S_,A_=lambda x,y:M('SUBTRACT',x,y),lambda x,y:M('ADD',x,y)
        A1,B1=cxyz(S_(aw0,u0),A_(aw0,u0),S_(bw0,v0)),cxyz(S_(aw1,u1),A_(aw1,u1),S_(bw1,v1)); A2,B2=cxyz(A_(bw0,v0),S_(w0,D),S_(w0,D)),cxyz(A_(bw1,v1),w1,w1); lo=[];hi=[]
        for A,B in ((A1,B1),(A2,B2)): t=vm('DIVIDE',vm('MULTIPLY',A,(-1,-1,-1)),B); sg=vm('SIGN',B); pos=vm('MULTIPLY_ADD',sg,(.5,.5,.5),(.5,.5,.5)); neg=vm('SUBTRACT',(1,1,1),pos); lo.append(vm('MULTIPLY_ADD',neg,(-900,)*3,vm('MULTIPLY',t,pos))); hi.append(vm('MULTIPLY_ADD',pos,(900,)*3,vm('MULTIPLY',t,neg)))
        lo=xyz(vm('MAXIMUM',*lo)); hi=xyz(vm('MINIMUM',*hi)); s0=M('MAXIMUM',M('MAXIMUM',(lo,'X'),(lo,'Y')),M('MAXIMUM',(lo,'Z'),0.)); s1=M('MINIMUM',M('MINIMUM',(hi,'X'),(hi,'Y')),M('MINIMUM',(hi,'Z'),Lr)); ln=M('MAXIMUM',S_(s1,s0),0.); s1=M('MAXIMUM',s1,s0)
        ws,we=M('MULTIPLY_ADD',w1,s0,w0),M('MULTIPLY_ADD',w1,s1,w0); at=lambda c0,c1,s_,w_:M('DIVIDE',M('MULTIPLY',M('MULTIPLY_ADD',c1,s_,c0),D),w_); qa,qb,va,vb=at(u0,u1,s0,ws),at(u0,u1,s1,we),at(v0,v1,s0,ws),at(v0,v1,s1,we); qm,vm_=M('MULTIPLY',A_(qa,qb),.5),M('MULTIPLY',A_(va,vb),.5); wm=M('MULTIPLY',A_(ws,we),.5); dep=M('SUBTRACT',wm,D)
        x=M('MAXIMUM',M('ABSOLUTE',M('MULTIPLY',S_(qb,qa),math.pi/PITCH)),.01); sinc=M('DIVIDE',M('SINE',x),x); sh=M('EXPONENT',M('MULTIPLY',M('MULTIPLY',dep,dep),-1/55.)); comb=M('MULTIPLY_ADD',M('MULTIPLY',M('COSINE',M('MULTIPLY',qm,2*math.pi/PITCH)),sinc),M('MULTIPLY',sh,.95),1.)
        sf=M('DIVIDE',1.,M('MULTIPLY_ADD',dep,.022,.05)); W=M('MULTIPLY',M('MULTIPLY',S_(a,M('ABSOLUTE',qm)),sf,clamp=True),M('MULTIPLY',S_(b,M('ABSOLUTE',vm_)),sf,clamp=True)); fo=M('POWER',M('DIVIDE',D,M('MAXIMUM',wm,.1)),2.); ph=M('POWER',M('MULTIPLY_ADD',w1,1.3,1.4225),-1.5); ph=M('MULTIPLY_ADD',ph,.30,.42)
        st=m.n('Value'); st.name=f'beam{k}'; st.outputs[0].default_value=g['s']; val=M('MULTIPLY',M('MULTIPLY',M('MULTIPLY',ln,comb),M('MULTIPLY',W,fo)),M('MULTIPLY',ph,(st,0))); _live['beams'].append((g,mp,mv,st)); tot=val if tot is None else A_(tot,val); mo=M('MULTIPLY',val,A_(s0,s1)); mom=mo if mom is None else A_(mom,mo); c=sca(tup(g['c']),val); col=c if col is None else vm('ADD',col,c)
    tm=M('MULTIPLY',M('DIVIDE',mom,M('MAXIMUM',tot,1e-5)),.5); tm=M('MINIMUM',M('MAXIMUM',tm,0.),Lr); Q=vm('ADD',O,sca(d,tm)); mp=m.n('Mapping',Vector=Q,Scale=(1,1,.6)); mp.name='drift'; n=m.noise(mp,.75,3,.6,.6); smoke=m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=n,From_Min=.30,From_Max=.72,To_Min=.45,To_Max=1.6)
    k=M('MULTIPLY',smoke,M('MULTIPLY',M('EXPONENT',M('MULTIPLY',tm,-EXT*1.4)),SHAFT)); col=sca(col,k); mx_=xyz(col); top=M('MAXIMUM',(mx_,'X'),M('MAXIMUM',(mx_,'Y'),(mx_,'Z'))); col=sca(col,M('DIVIDE',1.,M('MULTIPLY_ADD',top,.55,1.)))       # soft shoulder
    zo=(xyz(O),'Z'); zp=(xyz(P),'Z'); zw=float(T.OR[2]+T.HZ*.6); H=1.1; E=lambda z:M('EXPONENT',M('MULTIPLY',M('MAXIMUM',M('SUBTRACT',z,zw-1.),0.),-1/H)); dz=M('DIVIDE',M('SUBTRACT',zp,zo),H); dz=M('MULTIPLY',M('SIGN',M('ADD',dz,1e-5)),M('MAXIMUM',M('ABSOLUTE',dz),.002)); low=M('MULTIPLY',M('DIVIDE',M('SUBTRACT',E(zo),E(zp)),dz),Lr)
    half=vm('ADD',O,sca(d,M('MINIMUM',M('MULTIPLY',Lr,.6),14.))); lx=lxof(m,half); lx.clamp=True; dens=m.n('MapRange',Value=lx,From_Min=(12-XR['lo'])/47,From_Max=(26-XR['lo'])/47,To_Min=EXT,To_Max=EXT*2.1); nz=m.noise(m.n('Mapping',Vector=half,Scale=(1,1,2.2)),.35,2,.5); tau=M('ADD',M('MULTIPLY',Lr,(dens,0)),M('MULTIPLY',M('MULTIPLY',M('MAXIMUM',low,0.),.035),M('MULTIPLY_ADD',nz,1.6,.2))); fac=M('SUBTRACT',1.,M('EXPONENT',M('MULTIPLY',tau,-1.)))
    em=m.n('Emission',Color=(m.ramp(lx,stops(AMBX)),0),Strength=(lambda v:(setattr(v,'name','mist'),setattr(v.outputs[0],'default_value',AMBK),v)[-1])(m.n('Value'))); mx=m.n('MixShader'); m.set(mx.inputs[0],fac); m.t.links.new(m.i.outputs[0],mx.inputs[1]); m.set(mx.inputs[2],em); dz_=M('ABSOLUTE',(xyz(d),'Z')); m.set(em.inputs['Strength'],M('MULTIPLY',(bpy_first(m,'mist'),0),M('MULTIPLY',M('MULTIPLY_ADD',M('EXPONENT',M('MULTIPLY',dz_,-4.5)),1.05,.30),M('MULTIPLY_ADD',nz,.9,.55)))); es=m.n('Emission',Color=col,Strength=1.); ad=m.n('AddShader'); m.set(ad.inputs[0],mx); far=m.n('MixShader'); m.set(far.inputs[0],M('GREATER_THAN',(lp,'Ray Depth'),2.5)); m.set(far.inputs[1],es); m.set(ad.inputs[1],far); m.t.links.new(ad.outputs[0],m.o.inputs[0]); return m.t
bpy_first=lambda m,n:m.t.nodes[n]
SHAFT=.12; AMBK=.95; MOUTHL=9.; _live={}
def swing(k,d,s): # turn a beam and set its strength (the headlights)
    from mathutils import Matrix as MX
    for g,mp,mv,st in _live['beams']:
        if g.get('key')==k: R,l=beamframe(g,d); eu=MX(R.tolist()).to_euler('XYZ'); mp.inputs['Location'].default_value=tuple(float(v) for v in l); mp.inputs['Rotation'].default_value=tuple(eu); mv.inputs['Rotation'].default_value=tuple(eu); st.outputs[0].default_value=s
def aired(m,sh): # finish a material: surface shader behind its air
    g=m.t.nodes.new('ShaderNodeGroup'); g.node_tree=_live['air']; m.t.links.new(sh.outputs[0],g.inputs[0]); m.m.cycles.emission_sampling='NONE'; return g
def fill(m,rgb): # what bounced light sees: a plain surface plus the place's average glow; stands in for many bounces and spares the heavy texture
    P=(m.n('NewGeometry'),'Position'); lp=m.n('LightPath'); z=(m.n('SeparateXYZ',Vector=P),'Z'); lx=lxof(m,P); k=m.n('MapRange',Value=z,From_Min=float(T.OR[2])-1.,From_Max=float(T.OR[2])+7.,To_Min=1.25,To_Max=.45); e=m.n('Emission',Color=(m.ramp(lx,stops(FILLX)),0),Strength=m.math('MULTIPLY',k,FILLK)); b=m.n('BsdfDiffuse',Color=(*rgb,1)); s=m.n('AddShader'); m.set(s.inputs[0],b); m.set(s.inputs[1],e); return s,(lp,'Is Diffuse Ray')
FILLK=.40
def done(m,sh,avg=(.10,.085,.07)):
    s,d=fill(m,avg); x=m.n('MixShader'); m.set(x.inputs[0],d); m.set(x.inputs[1],aired(m,sh)); m.set(x.inputs[2],s); return m.out(x)
# ------------------------------------------------------------------ materials
def masonry(K,name,lime=1.,tone=1.):
    """Old brickwork. Attribute col = (tint of this brick, joint, , ). Soot high up, damp and dark low down, lime runs out of the joints, the tide marks of the river."""
    m=K.Mat(name); M=m.math; P=(m.n('NewGeometry'),'Position'); sep=m.n('SeparateXYZ',Vector=P); c=m.n('SeparateXYZ',Vector=(m.attr('col'),'Vector')); tint,mo=(c,'X'),(c,'Y'); mr=lambda a,b_,v,lo=0.,hi=1.:m.n('MapRange',dict(interpolation_type='SMOOTHSTEP'),Value=v,From_Min=a,From_Max=b_,To_Min=lo,To_Max=hi)
    n1=m.noise(P,.42,4,.6,.5); n2=m.noise(P,2.6,5,.62); n3=m.noise(P,26.,4,.62); n4=m.noise(P,150.,2,.6)
    base=(m.ramp(tint,[(0.,S('#453b35')),(.12,S('#4e433b')),(.40,S('#5f5147')),(.68,S('#6d5e51')),(.90,S('#7b6a59')),(.95,S('#7e6353')),(1.,S('#73564a'))]),0); base=m.mix(M('MULTIPLY',mo,.85),base,(*(S('#8a8072')*.80),1)); var=M('MULTIPLY',M('MULTIPLY_ADD',n2,.8,.60),M('MULTIPLY_ADD',n1,.9,.52)); var=M('MULTIPLY',var,M('MULTIPLY_ADD',n3,.55,.72)); base=m.mix(1.,base,m.n('CombineXYZ',X=var,Y=var,Z=var),'MULTIPLY')
    st=m.n('Mapping',Vector=P,Scale=(1.,1.,.07)); r1=m.noise(st,2.3,4,.62,.25); r2=m.noise(st,11.,3,.6); run=M('MULTIPLY_ADD',r2,.45,M('MULTIPLY',r1,.75)); lm=mr(.70,.86,M('ADD',run,M('MULTIPLY',M('SUBTRACT',n1,.5),.75))); lm=M('MULTIPLY',lm,lime); lm=M('MULTIPLY',lm,M('MULTIPLY_ADD',mo,.5,.75),clamp=True); base=m.mix(M('MULTIPLY',lm,.80),base,m.mix(n2,(*S('#8f8b80'),1),(*S('#d2cbbb'),1)))
    dk=mr(.50,.70,M('ADD',m.noise(st,3.3,4,.6,.2),M('MULTIPLY',M('SUBTRACT',n1,.5),-.6))); base=m.mix(M('MULTIPLY',dk,.55),base,m.mix(1.,base,(.32,.30,.29,1),'MULTIPLY'))
    lx=lxof(m,P); lx.clamp=True; xs=np.linspace(0,46,24); lev=m.n('FloatCurve',Value=lx); cu=lev.mapping.curves[0]; pts=[((x+1)/47,(float(T.level(min(x,39.9)))+2.)/2.) for x in (-1,1.5,4,8,13,19,23,30,36,39.5,46)]
    cu.points[0].location=pts[0]; cu.points[1].location=pts[-1]; [cu.points.new(*p) for p in pts[1:-1]]; lev.mapping.update(); lv=M('MULTIPLY_ADD',lev,2.,float(T.OR[2])-2.)
    h=M('ADD',M('SUBTRACT',(sep,'Z'),lv),M('MULTIPLY',M('SUBTRACT',n2,.5),.35)); wet=M('SUBTRACT',1.,mr(.35,3.4,M('ADD',h,M('MULTIPLY',M('SUBTRACT',r1,.5),4.)))); slime=M('SUBTRACT',1.,mr(.10,.30,h)); tide=M('MULTIPLY',mr(.26,.38,h),M('SUBTRACT',1.,mr(.42,.70,h)))
    base=m.mix(M('MULTIPLY',tide,M('MULTIPLY',n2,.62)),base,(*S('#a39b86'),1)); wa=M('MAXIMUM',wet,M('MULTIPLY',dk,.9)); base=m.mix(M('MULTIPLY',wa,.42),base,(0,0,0,1)); base=m.mix(M('MULTIPLY',slime,.82),base,(.010,.012,.008,1)); base=m.mix(1.,base,(tone,tone,tone,1),'MULTIPLY')
    hh=M('ADD',M('MULTIPLY',n3,.0045),M('ADD',M('MULTIPLY',n4,.0012),M('MULTIPLY',lm,.005))); bp=m.bump(hh,1.,.9); film=mr(.36,.62,m.noise(st,5.5,3,.6)); rg=M('SUBTRACT',M('MULTIPLY_ADD',n3,.30,.62),M('MULTIPLY',M('MAXIMUM',wa,slime),M('MULTIPLY_ADD',film,.30,.16)),clamp=True)
    p=m.n('BsdfPrincipled',Base_Color=base,Roughness=rg,Normal=bp,IOR=1.45); m.set(p.inputs['Coat Weight'],M('MULTIPLY',M('MAXIMUM',wa,slime),M('MULTIPLY_ADD',film,.65,.25))); m.set(p.inputs['Coat Roughness'],M('MULTIPLY_ADD',n3,.16,.05)); m.set(p.inputs['Coat IOR'],1.333); m.set(p.inputs['Coat Normal'],m.bump(M('ADD',M('MULTIPLY',n3,.0010),M('MULTIPLY',n2,.006)),1.,.6)); return done(m,p)
def calcite_mat(K):
    m=K.Mat('calcite'); M=m.math; P=(m.n('NewGeometry'),'Position'); n1=m.noise(P,1.3,4,.6); n2=m.noise(m.n('Mapping',Vector=P,Scale=(1,1,.12)),9.,3,.6); n3=m.noise(P,40.,3,.6); c=m.ramp(M('MULTIPLY_ADD',n2,.6,M('MULTIPLY',n1,.45)),[(.25,S('#4e463c')),(.45,S('#8c8272')),(.62,S('#c2b9a7')),(.85,S('#ddd7c9'))]); w=m.n('TexWave',dict(wave_type='BANDS',bands_direction='Z',wave_profile='SAW'),Vector=P,Scale=9.,Distortion=2.5,Detail=2.); b=m.bump(M('ADD',M('MULTIPLY',(w,'Fac'),.0035),M('MULTIPLY',n3,.003)),1.,.8)
    p=m.n('BsdfPrincipled',Base_Color=(c,0),Roughness=M('MULTIPLY_ADD',n3,.3,.22),Normal=b,Coat_Weight=.8,Coat_Roughness=.07,Coat_IOR=1.333); return done(m,p)
def plain_mat(K,name,rgb,rough=.6,scale=20.,bump=.004,coat=0.,metal=0.):
    m=K.Mat(name); P=(m.n('NewGeometry'),'Position'); n=m.noise(P,scale,4,.62); v=m.math('MULTIPLY_ADD',n,1.3,.35); c=m.attr('col'); b=m.mix(1.,m.mix(1.,(*rgb,1),(c,'Color'),'MULTIPLY'),m.n('CombineXYZ',X=v,Y=v,Z=v),'MULTIPLY'); p=m.n('BsdfPrincipled',Base_Color=b,Roughness=rough,Normal=m.bump(n,bump,.8),Metallic=metal,Coat_Weight=coat,Coat_IOR=1.333,Coat_Roughness=.1); return done(m,p)
# ------------------------------------------------------------------ building parts
def rod(P,r,n=8,lump=0.,seed=0): # tube through points P with radii r
    P=np.asarray(P,float); r=np.broadcast_to(np.asarray(r,float),(len(P),)); t=np.gradient(P,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-12; u=np.array([.31,.2,.93]) if abs(t[0]@[.31,.2,.93])<.9 else np.array([1.,0,0]); e=np.cross(t,u); e/=np.linalg.norm(e,axis=1,keepdims=True); b=np.cross(t,e); a=np.arange(n+1)*2*np.pi/n; rr=r[:,None]*np.ones(n+1); v=P[:,None]+(np.cos(a)*rr)[...,None]*e[:,None]+(np.sin(a)*rr)[...,None]*b[:,None]
    if lump: q=noise(v.reshape(-1,3)+seed,3/np.median(r)/3,3,3).reshape(len(P),n+1)-.5; q[:,-1]=q[:,0]; v+=(q*2*lump*rr)[...,None]*((v-P[:,None])/np.maximum(rr,1e-6)[...,None])
    return v.reshape(-1,3),grid(len(P),n+1)
def pipe_shell(p0,d,l,r0,r1,n=128,m=60,seed=0): # short clay pipe with wall thickness: inner skin, chipped rim, outer skin
    d=np.asarray(d,float); d/=np.linalg.norm(d); e=np.cross(d,[0,0,1.]); e/=np.linalg.norm(e); b=np.cross(e,d); a=np.linspace(0,2*np.pi,n+1); prof=[(-l+l*i/m,r0) for i in range(m)]+[(0,r0+.1*(r1-r0)),(.004,r0+.35*(r1-r0)),(.004,r0+.7*(r1-r0)),(0,r1)]+[(-.02-l*.5*i/8,r1) for i in range(9)]; x=np.array([q[0] for q in prof]); r=np.array([q[1] for q in prof]); v=np.asarray(p0)+x[:,None,None]*d+(r[:,None]*np.cos(a))[...,None]*e+(r[:,None]*np.sin(a))[...,None]*b; v=v.reshape(-1,3); q=noise(v+seed,55,3,2)-.5; ax=np.asarray(p0)+((v-p0)@d)[:,None]*d; v=v+(v-ax)/r0*(q*.004)[:,None]; return v,grid(len(prof),n+1)
# ------------------------------------------------------------------ brickwork
def bricks(b,fn,u0,u1,v0,v1,L=.225,H=.075,keep=None,seed=0,lod=1,closed=False,gap=.010,rough=1.):
    """Lay bricks on the surface fn(u,v,h) (h = height towards the room), courses along u, into Bag b. keep(P)->bool on brick centres. lod 2 near, 1, 0 far"""
    g=np.random.default_rng(1000+seed); nr=max(1,round((v1-v0)/H)); H=(v1-v0)/nr; nc=int(round((u1-u0)/L)) if closed else int(math.ceil((u1-u0)/L))+1; R,C=[a.ravel() for a in np.meshgrid(np.arange(nr),np.arange(nc),indexing='ij')]; uc=u0+(C+(.5 if closed else 0.)+(R%2)*.5)*L+g.normal(0,.0015,len(R)); vc=v0+(R+.5)*H; ul,uh=uc-L/2+gap/2,uc+L/2-gap/2
    if not closed: ul,uh=np.maximum(ul,u0),np.minimum(uh,u1)
    k=(uh-ul)>.03; pc=fn((ul+uh)/2,vc,0*uc); k&=keep(pc) if keep else True; R,ul,uh,vc=R[k],ul[k],uh[k],vc[k]; n=len(R)
    if not n: return b
    e=.0045; c=.010; fu={2:[(-1,-e),(-1,0),(-1,c),(-.34,0),(.34,0),(1,-c),(1,0),(1,e)],1:[(-1,-e),(-1,0),(-1,c),(1,-c),(1,0),(1,e)],0:[(-1,-e),(-1,.003),(1,-.003),(1,e)]}[lod]; fv={2:[(-1,-e),(-1,0),(-1,.008),(0,0),(1,-.008),(1,0),(1,e)],1:[(-1,-e),(-1,0),(-1,.009),(1,-.009),(1,0),(1,e)],0:[(-1,-e),(-1,.003),(1,-.003),(1,e)]}[lod]; hp={2:lambda i,m:-.017 if i in(0,m-1) else -.0040 if i in(1,m-2) else 0.,1:lambda i,m:-.017 if i in(0,m-1) else -.0040 if i in(1,m-2) else 0.,0:lambda i,m:-.017 if i in(0,m-1) else 0.}[lod]
    nu,nv=len(fu),len(fv); hu=np.array([hp(i,nu) for i in range(nu)]); hv=np.array([hp(i,nv) for i in range(nv)]); um,ua=(ul+uh)/2,(uh-ul)/2; va=(H-gap)/2; su=np.array([a for a,_ in fu]); ou=np.array([o for _,o in fu]); sv=np.array([a for a,_ in fv]); ov=np.array([o for _,o in fv])
    U=um[:,None,None]+(su[None]*ua[:,None]+ou[None])[:,:,None]+np.zeros((1,1,nv)); Vv=vc[:,None,None]+(sv*va+ov)[None,None,:]+np.zeros((1,nu,1)); h=np.minimum(hu[:,None],hv[None,:])[None]*np.ones((n,1,1)); face=h>-.01; h=h+g.normal(0,.0024*rough,(n,1,1))+g.normal(0,.0022*rough,(n,1,1))*su[None,:,None]+g.normal(0,.0016*rough,(n,1,1))*sv[None,None,:]; wear=-.012*np.maximum(noise(np.stack([um*3.1,vc*3.1,0*um],1),1.,3,seed)-.60,0)/.4; h=h+wear[:,None,None]
    if lod: q=noise(np.stack([U.ravel(),Vv.ravel(),np.repeat(np.arange(n)*1.7,nu*nv)],1),28.,2,seed+3).reshape(n,nu,nv); h=h+face*(q-.5)*.007*rough; edge=(h<0)&face; h=h-edge*np.maximum(noise(np.stack([U.ravel(),Vv.ravel(),0*U.ravel()],1),17.,2,seed+9).reshape(n,nu,nv)-.62,0)*.05
    P=fn(U.ravel(),Vv.ravel(),h.ravel()); f=(grid(nu,nv)[None]+np.arange(n)[:,None,None]*nu*nv).reshape(-1,4); t=np.clip(g.beta(2.4,2.4,n)*.92+.30*(noise(np.stack([um*.9,vc*.9,0*um],1),1.,2,seed+5)-.5),0,.93); t=np.where(g.random(n)<.035,g.uniform(.94,1.,n),t); col=np.zeros((n*nu*nv,4)); col[:,0]=np.repeat(t,nu*nv); col[:,1]=(np.minimum(hu[:,None],hv[None,:])<-.01)[None].repeat(n,0).ravel(); col[:,3]=1
    i0=nu*nv*(n//2)+nv*(nu//2-1)+nv//2-1; e0=[P[i0+nv]-P[i0],P[i0+1]-P[i0],fn(U.ravel()[i0:i0+1],Vv.ravel()[i0:i0+1],h.ravel()[i0:i0+1]+.02)[0]-P[i0]]; s_=1 if np.cross(e0[1],e0[0])@e0[2]>0 else -1       # every face looks into the room
    b.v.append(P); b.f.append(f[:,::s_]+b.n); b.u.append(np.zeros((len(P),2))); b.c.append(col); b.n+=len(P)
    mu,mv=int((u1-u0)/.16)+2,int((v1-v0)/.075)+2; A,B_=np.meshgrid(np.linspace(u0,u1,mu),np.linspace(v0,v1,mv),indexing='ij'); ja=noise(np.stack([A.ravel(),B_.ravel(),0*A.ravel()],1),9.,2,seed+7)-.5; Q=fn(A.ravel(),B_.ravel(),-.0125+.006*ja); fq=grid(mu,mv)
    if keep: fq=fq[keep(fn(A.ravel()[fq].mean(1),B_.ravel()[fq].mean(1),np.zeros(len(fq))))]
    if len(fq): cc=np.zeros((len(Q),4)); cc[:,0]=.5; cc[:,1]=1; b.v.append(Q); b.f.append(fq[:,::s_]+b.n); b.u.append(np.zeros((len(Q),2))); b.c.append(cc); b.n+=len(Q)
    return b
ZB=-1.7; SA=T.TSPR-ZB; SEC=2*SA+math.pi*T.RT                               # the sewer's section as one line: right wall up, round the crown, down the left wall
def section(v): # -> y, z over the river, inward normal
    a=np.clip((v-SA)/T.RT,0,math.pi); r=v-SA; y=-T.RT*np.cos(a); z=np.where(v<SA,ZB+v,np.where(v>SA+math.pi*T.RT,T.TSPR-(v-SA-math.pi*T.RT),T.TSPR+T.RT*np.sin(a))); return y,z,np.cos(a),-np.where((v<SA)|(v>SA+math.pi*T.RT),0.,np.sin(a))
def tunnel(u,v,h,proud=0.): y,z,ny,nz=section(v); q=h+proud+.030*(noise(np.stack([u*.55,v*.7,0*u],1),1.,2,11)-.5); return np.stack([u,y+ny*q,z+nz*q+T.tz(u)],1)
def opening(P,pad=.0,G=None): # true where a grating or a side inlet pierces the brick
    k=np.zeros(len(P),bool); zz=P[:,2]-T.tz(P[:,0])
    for g in T.GRATES:
        if not g.get('hall'): ex,ey=half(g); k|=(np.abs(P[:,0]-g['x'])<ex+pad)&(np.abs(P[:,1]-g['y'])<ey+pad)&(zz>T.TSPR+1.5)
    for ix,sg,r,z0 in T.INLETS: k|=(np.hypot(P[:,0]-ix,zz-z0-r)<r+pad+.02)&(P[:,1]*sg>1.2)
    return k
def half(g): return (g['a']+.07,g['b']+.07) if g['ax']=='x' else (g['b']+.07,g['a']+.07)   # half size of a grating's opening along x and y
def rib(b,x,w,p,seed,lod=1,v0=0.,v1=SEC): # ring of headers standing proud of the wall
    def fn(u,v,h): a=np.clip(u,0,p); c=np.clip(u-p,0,w); d=np.clip(u-p-w,0,p); sd=(u>p)&(u<p+w); q=a-d; sx=np.where(u<=p,-h,np.where(u>=p+w,h,0.)); y,z,ny,nz=section(v); q=q+np.where(sd,h,0); xx=x-w/2+c+sx; return np.stack([xx,y+ny*q,z+nz*q+T.tz(xx)],1)
    return bricks(b,fn,0,2*p+w,v0,v1,.225,.075,None,seed,lod)
def pierwall(o=0.): # round-cornered square: point and normal at running length u
    r=.13; s=T.PW-r; L=2*s; q=math.pi/2*r; per=4*(L+q)
    def f(u):
        u=np.mod(u,per); k=np.floor(u/(L+q)); w=u-k*(L+q); a=np.clip((w-L)/r,0,math.pi/2); x=np.where(w<L,s+r,s+r*np.cos(a)); y=np.where(w<L,-s+w,s+r*np.sin(a)); nx,ny=np.cos(a),np.sin(a); c,sn=np.cos(k*math.pi/2),np.sin(k*math.pi/2); return x*c-y*sn,x*sn+y*c,nx*c-ny*sn,nx*sn+ny*c
    return f,per
def pier(K,mat,zlo,seed,lod): # square brick pier with bull-nosed corners, a low plinth and three corbelled courses under the arches
    f,per=pierwall(); b=Bag()
    def fn(u,v,h): x,y,nx,ny=f(u); st=np.clip(np.floor((v-(T.HSPR-.30))/.075)+1,0,3)*.030*(v>T.HSPR-.31)+.055*(v<.62)+.018*(noise(np.stack([u*.8,v*.6,0*u+seed],1),1.,2,3)-.5); return np.stack([x+nx*(h+st),y+ny*(h+st),v],1)
    n=int(round((T.HSPR-zlo)/.075)); bricks(b,fn,0,per,T.HSPR-n*.075,T.HSPR,per/round(per/.225),.075,None,seed,lod,True); return b.data(K,f'pier{seed}',mat)
def hallarch(K,mat,seed,lod): # round arch from pier to pier along x, its soffit as wide as the pier, standing .14 below the vault
    b=Bag(); r=T.HR; p=.14; w=2*T.PW+.02
    def fn(u,v,h): a=v/r; c=np.clip(u-p,0,w)-w/2; q=np.clip(p-u,0,p)+np.clip(u-p-w,0,p); sd=(u>p)&(u<p+w); R=r+q-np.where(sd,h,0)+.02*(noise(np.stack([u,v,0*u],1),1.1,2,seed)-.5); yy=c+np.where(u<=p,-h,np.where(u>=p+w,h,0)); return np.stack([-R*np.cos(a),yy,T.HSPR+R*np.sin(a)],1)
    bricks(b,fn,0,2*p+w,0,math.pi*r,.225,.075,None,seed,lod); g=np.random.default_rng(seed)
    return b.data(K,f'arch{seed}',mat)
def groin(K,mat,seed,lod,hole=None): # two round vaults crossing over a bay
    b=Bag(); r=T.HR+.14; lim=T.HR+.07
    for tr in (0,1):
        def fn(u,v,h): a=v/r; R=r-h+.03*(noise(np.stack([u,v,0*u+tr],1),.9,2,seed)-.5); x,z=-R*np.cos(a),T.HSPR+R*np.sin(a); return np.stack([x,u,z],1) if tr==0 else np.stack([-u,x,z],1)
        def keep(P): X,Y=np.abs(P[:,0]),np.abs(P[:,1]); k=(X<=Y+.02) if tr==0 else (Y<=X+.02); return k&(~((X<hole[0])&(Y<hole[1]))) if hole else k
        bricks(b,fn,-lim,lim,0,math.pi*r,.225,.075,keep,seed+tr,lod)
    return b.data(K,f'groin{seed}',mat)
# ------------------------------------------------------------------ build
def tube_in(b,ix,sg,r,z0,seed): # a round side drain: ring of headers in the wall and the first metre and a half of its bore
    zc=z0+r+float(T.tz(ix)); yb=lambda z:np.sqrt(np.maximum(T.RT**2-np.maximum(z-T.tz(ix)-T.TSPR,0)**2,.5))
    def bore(u,v,h): a=v/r; z=zc+(r-h)*np.sin(a); return np.stack([ix+(r-h)*np.cos(a),sg*(yb(z)-.05+u),z],1)
    def ring(u,v,h): a=v/r; R=r+u; yw=sg*(yb(zc+R*np.sin(a))-.03); return np.stack([ix+R*np.cos(a),yw-sg*h,zc+R*np.sin(a)],1)
    c=2*math.pi*r; bricks(b,bore,0,1.8,0,c,.225,.075,None,seed,1); bricks(b,ring,0,.225,0,c,.225,.072,None,seed+1,2,rough=1.3)
def grating(K,g,brick,iron,k): # a street grating: brick throat, iron frame and bars, the evening above
    x,y=g['x'],g['y']; zc,zg=crown(g),gz(g); ex,ey=half(g); b=Bag(); th=zg-zc+.42 if not g.get('hall') else zg-zc+.24; 
    for s in (-1,1):
        bricks(b,lambda u,v,h:np.stack([u,s*(ey-h*1.),v],1),-ex-.05,ex+.05,0,th,.225,.075,None,300+k*4+s,1); bricks(b,lambda u,v,h:np.stack([s*(ex-h),u,v],1),-ey-.05,ey+.05,0,th,.225,.075,None,302+k*4+s,1)
    place(K.link(bpy.data.objects.new('throat',b.data(K,'throat',brick))),x,y,zc-.40 if not g.get('hall') else zc-.20); I=Bag(); a,bb=g['a'],g['b']; nb=int(a/PITCH)+1
    box=lambda c,h:(lambda c,h:I.add(np.array([[c[0]+i*h[0],c[1]+j*h[1],c[2]+l*h[2]] for i in(-1,1) for j in(-1,1) for l in(-1,1)]),[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]))(np.asarray(c,float),np.asarray(h,float)); sw=lambda p,q:(p,q) if g['ax']=='x' else (q,p)
    for i in range(-nb,nb): u=(i+.5)*PITCH; (box((*sw(u,0),0),(*sw(.020,bb+.05),.028)) if abs(u)<a+.03 else None)
    for s in (-1,1): box((*sw(s*(a+.045),0),0),(*sw(.03,bb+.08),.035)); box((*sw(0,s*(bb+.045)),0),(*sw(a+.07,.03),.035))
    box((*sw(0,0),-.01),(*sw(a+.04,.016),.03)); o=place(K.link(bpy.data.objects.new('grate',I.data(K,'grate',iron))),x,y,zg); m=K.Mat('sky'); lp=m.n('LightPath'); c=np.array(g['c'])*.8+.2*np.mean(g['c']); m.m.cycles.emission_sampling='NONE'; m.out(m.n('Emission',Color=(*c,1),Strength=SKY*g['e'])); q=place(K.mesh('sky',np.array([[-ex-.1,-ey-.1,0],[ex+.1,-ey-.1,0],[ex+.1,ey+.1,0],[-ex-.1,ey+.1,0]]),[[0,1,2,3]],m.m,smooth=False),x,y,zg+.12); q.visible_shadow=False; q.visible_diffuse=False
SKY=9.; EK=150.
def lamp(K,g,k,d=None,e=None): # the light that really falls through the iron
    dd=np.asarray(g['d'] if d is None else d,float); D=g['D']; c=np.array([g['x'],g['y'],gz(g)]); drop=gz(g)-T.HZ; E=(g['e'] if e is None else e)*EK*4*math.pi*(D+drop*.8)**2; R=math.hypot(g['a'],g['b'])+.05; o=K.light('SPOT',T.W(c-dd*D),T.W(c),E,g['c'],.0046*60 if D>20 else .055,spot=math.degrees(2*math.atan(R/D)),blend=.02,name=f'lamp{k}'); o.data.cycles.max_bounces=4; o.visible_camera=False; return o
def dance(K,p,col,e,k): # light thrown back up by the moving water: a net of bright lines wandering over the brick
    o=K.light('SPOT',T.W(p),T.W(np.asarray(p)+[0,0,4.]),e,col,.02,spot=164,blend=.9,name=f'dance{k}'); o.visible_glossy=o.visible_camera=o.visible_transmission=False; l=o.data; l.use_nodes=True; t=l.node_tree; em=next(n for n in t.nodes if n.type=='EMISSION'); m=object.__new__(K.Mat); m.t=t; M=m.math; I=(m.n('NewGeometry'),'Incoming'); s=m.n('SeparateXYZ',Vector=I); iz=M('DIVIDE',1.,M('MAXIMUM',M('ABSOLUTE',(s,'Z')),.18)); v=m.n('CombineXYZ',X=M('MULTIPLY',(s,'X'),iz),Y=M('MULTIPLY',(s,'Y'),iz),Z=k*3.7); out=None
    for sc,sp in ((3.1,1.),(5.3,1.35)): n=m.n('TexNoise',dict(noise_dimensions='4D'),Vector=v,Scale=sc,Detail=1.5,Roughness=.5,Distortion=.5); _live.setdefault('dance',[]).append((n,sp)); q=M('POWER',M('MAXIMUM',M('SUBTRACT',1.,M('MULTIPLY',M('ABSOLUTE',M('SUBTRACT',(n,'Fac'),.5)),11.)),0.),2.); out=q if out is None else M('ADD',out,q)
    m.set(em.inputs['Strength'],M('MULTIPLY_ADD',out,3.6,.10)); l.cycles.max_bounces=1; return o
def build(K,x0=0.,x1=60.):
    """x0..x1: range of the camera (local x) in this batch, to leave out what no frame can see"""
    K.world(); G=[dict(g) for g in T.GRATES]; car=dict(T.GRATES[T.CAR['g']],c=T.HEAD,s=0.,key='car',D=7.); vis=[g for g in G if x0-1.5<g['x']<x0+99]; _live.clear(); _live['air']=air_group(K,vis+([car] if x0<15.5 else [])); brick=masonry(K,'brick',.72); calc=calcite_mat(K); iron=plain_mat(K,'iron',S('#3a2a22'),.50,30,.004,.25); clay=plain_mat(K,'clay',S('#8a6450'),.36,60.,.0022,.7); wall=plain_mat(K,'far',S('#2b2724'),.8,4.,.02)
    _live.update(brick=brick,calc=calc,iron=iron,clay=clay); obj=lambda n,b,m:place(K.link(bpy.data.objects.new(n,b.data(K,n,m)))); keep=lambda P:~opening(P)
    if x0<T.TX+.5: # ---- the trunk sewer
        xa=max(0.,math.floor((x0-2.2)/.225)*.225); mid=min(T.TX,xa+7.); b=Bag(); bricks(b,tunnel,xa,mid,0,SEC,keep=keep,seed=1,lod=2); (bricks(b,tunnel,mid,T.TX,0,SEC,keep=keep,seed=2,lod=1) if mid<T.TX else None)
        for i,x in enumerate((5.15,9.95,13.2,16.2)): (rib(b,x,.36,.10,20+i) if x>xa else None)
        rib(b,T.TX-.05,.50,.20,30,2)
        for i,q in enumerate(T.INLETS): (tube_in(b,*q,60+3*i) if q[0]>xa-1 else None)
        L=T.LEDGE; bricks(b,lambda u,v,h:np.stack([u,L['y']-h,v+T.tz(u)],1),xa,T.TX,-1.2,L['z']-.035,seed=5,lod=1); bricks(b,lambda u,v,h:np.stack([v,u,L['z']+h+T.tz(v)-np.maximum(L['y']+.03-u,0)*.9],1),L['y']-.02,T.RT+.03,xa,T.TX,.225,.075,seed=6,lod=1)
        if x0<1.6: # headwall round our pipe
            mc=T.MOUTH-T.PT*(T.MOUTH[0]/T.PT[0]); bricks(b,lambda u,v,h:np.stack([h,u,v],1),-T.RT,T.RT,ZB,T.CROWNT+.1,keep=lambda P:(np.hypot(P[:,1]-mc[1],P[:,2]-mc[2])>.15)&((P[:,2]<T.TSPR)|(np.hypot(P[:,1],P[:,2]-T.TSPR)<T.RT+.1)),seed=7,lod=1)
        obj('sewer',b,brick)
        if x0<1.6: v,f_=pipe_shell(T.MOUTH,T.PT,1.6,.076,.098); place(K.mesh('mouth',v,f_,clay,attrs=dict(col=np.ones((len(v),4))))); o=K.light('AREA',T.W(T.MOUTH+T.PT*1.0+np.array([0,0,.25])),T.W(T.MOUTH-T.PT*.6),MOUTHL,(1.,.80,.58),.5,name='mouthglow'); o.visible_camera=False; o.visible_glossy=False; o.visible_transmission=False       # the bright space outside, seen by the wet clay
    fittings(K,iron,calc,max(0.,x0-2.2))
    # ---- the hall
    near=x1>T.TX-8; PR=[pier(K,brick,-1.6,100+i,1 if near else 0) for i in range(3)]; PL=pier(K,brick,-7.,110,0); AR=[hallarch(K,brick,120+i,1 if near else 0) for i in range(2)]; g=np.random.default_rng(9); hz=T.HZ; HL={(round((q['x']-T.TX)/T.BAY),round(q['y']/T.BAY)):q for q in G if q.get('hall')}; ho=(.70,.70); V0=[groin(K,brick,130,1 if near else 0),groin(K,brick,134,0)]; VH=groin(K,brick,138,1 if near else 0,ho)
    for i,x in enumerate(T.PX):
        if x<x0-4.4: continue
        for j,y in enumerate(T.PY):
            (inst(K,AR[int(g.integers(2))],T.TX,y,hz) if i==0 else None)
            inst(K,PL if x>T.LIP else PR[int(g.integers(3))],x,y,hz,rot=math.pi/2*int(g.integers(4)))
            if j<len(T.PY)-1: inst(K,AR[int(g.integers(2))],x,y+T.BAY/2,hz,rot=math.pi/2)
            if i<len(T.PX)-1: inst(K,AR[int(g.integers(2))],x+T.BAY/2,y,hz)
    for i in range(0,6):
        if T.TX+T.BAY*(i+.5)<x0-2: continue
        for j in range(-T.NY+1,T.NY): (inst(K,VH if (i,j) in HL else V0[0 if abs(j)<3 else 1],T.TX+T.BAY*i,T.BAY*j,hz) if i>0 or abs(j)>0 else None)
    # half arches where the hall meets its entrance wall, the wall itself and the dark ends
    w=T.BAY*T.NY-.2; q=lambda p:place(K.mesh('dark',np.array(p,float),[[0,1,2,3]],wall,smooth=False,attrs=dict(col=np.ones((4,4))))); b=Bag(); zt=hz+T.HCROWN+.3; (bricks(b,lambda u,v,h:np.stack([T.TX+.18+h,u,v+hz],1),-17.,17.,-1.6,T.HCROWN+.3,keep=lambda P:~((np.abs(P[:,1])<T.RT)&(P[:,2]<hz+T.TSPR))&(np.hypot(P[:,1],P[:,2]-hz-T.TSPR)>T.RT-.02),seed=8,lod=0),obj('doorwall',b,brick)) if x1>T.TX-3 else None
    q([[T.TX-.2,-w,-9],[T.X1+8,-w,-9],[T.X1+8,-w,30],[T.TX-.2,-w,30]]); q([[T.TX-.2,w,-9],[T.X1+8,w,-9],[T.X1+8,w,30],[T.TX-.2,w,30]]); q([[T.X1+8,-w,-9],[T.X1+8,w,-9],[T.X1+8,w,30],[T.X1+8,-w,30]]); q([[T.TX,-w,zt],[T.X1+8,-w,zt+.01],[T.X1+8,w,zt],[T.TX,w,zt]]) if False else None; weir(K,brick)
    for k,gr in enumerate(G):
        if gr['x']<x0-2: continue
        grating(K,gr,brick,iron,k); lamp(K,gr,k); c=np.array([gr['x'],gr['y'],gz(gr)]); D=np.asarray(gr['d']); lv=float(T.level(min(gr['x'],T.LIP+3))); hit=c+D*((c[2]-lv)/-D[2]); o=K.light('AREA',T.W(hit+[0,0,.12]),T.W(hit+[0,0,5.]),BOUNCE*gr['e'],gr['c'],1.6,name=f'pool{k}'); o.data.shape='DISK'; o.visible_glossy=o.visible_camera=o.visible_transmission=False; (dance(K,hit+[0,0,.05],gr['c'],DANCE*gr['e'],k) if gr['x']<x1+16 else None)
    if x0<15.5: _live['car']=(car,lamp(K,car,99,e=0.))
    return _live
BOUNCE=60.; DANCE=190.
def weir(K,brick): # the long lip: a round-nosed brick crest across the whole hall, water sliding over it
    b=Bag(); z=T.ZLIP-.30; bricks(b,lambda u,v,h:np.stack([T.LIP+.10+(.30+h)*np.sin(np.clip(v/.30,0,1.57)),u,z-np.maximum(v-.471,0)+(.30+h)*np.cos(np.clip(v/.30,0,1.57))-.30],1),-34.,34.,0,4.4,.225,.075,None,9,0); place(K.link(bpy.data.objects.new('weir',b.data(K,'weir',brick))))
def fittings(K,iron,calc,xa): # climbing irons, the old water main on its brackets, lime straws
    g=np.random.default_rng(23); I=Bag(); add=lambda P,r,n=8,lump=.12:(lambda v,f:I.add(v,f))(*rod(P,r,n,lump,3))
    def on(x,v,h): return tunnel(np.atleast_1d(np.asarray(x,float)),np.atleast_1d(np.asarray(v,float)),np.atleast_1d(np.asarray(h,float)))[0]
    for x,v0,v1 in ((9.35,1.95,SA+T.RT*1.25),(12.75,SEC-2.35-2.6-T.RT*.9,SEC-2.35)):
        for v in np.arange(v0,v1,.30): t=.012+.002*g.random(); P=[on(x-.15,v,-.03),on(x-.15,v,.11),on(x-.13,v,.135),on(x,v,.14),on(x+.13,v,.135),on(x+.15,v,.11),on(x+.15,v,-.03)]; add(P,t)
    vm=SEC-SA-.62; xs=np.arange(max(xa,.1),T.TX-.15,.25); P=np.array([on(x,vm,.21) for x in xs]); (add(P,.085,18,.04) if len(P)>3 else None)
    for x in np.arange(1.3,T.TX,2.74):
        if x<xa+.2: continue
        p=on(x,vm,.21); add([p+[-.05,0,0],p+[-.045,0,0],p+[.045,0,0],p+[.05,0,0]],[.06,.125,.125,.06],18,.03); [add([p+[-.06,.105*math.cos(a),.105*math.sin(a)],p+[.06,.105*math.cos(a),.105*math.sin(a)]],.010,6) for a in np.arange(6)*math.pi/3]
        q=x+1.37; P=[on(q,vm+.16,-.02),on(q,vm+.13,.14),on(q,vm+.11,.24),on(q,vm+.02,.32),on(q,vm-.06,.32)]; add(P,.016,8)
    if True: # the keeper's footbridge over the weir, with its handrail
        for dx in (.55,1.25):
            for h in (0.,.55,1.05): add([[T.LIP+dx,y,T.ZLIP+2.55+h+.012*math.sin(y*1.3)] for y in np.arange(-32.5,32.6,1.3)],.020 if h else .055,8,.02)
            for y in np.arange(-32.5,32.6,1.3): add([[T.LIP+dx,y,T.ZLIP+2.5],[T.LIP+dx,y,T.ZLIP+3.6]],.016,6,.02)
        for y in np.arange(-32,32,.13): I.add(np.array([[T.LIP+a,y+c,T.ZLIP+2.60+e] for a in(.5,1.3) for c in(0,.022) for e in(-.02,.02)]),[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])
    place(K.link(bpy.data.objects.new('ironwork',I.data(K,'ironwork',iron)))); Cc=Bag()
    for i in range(420): # straws and stubs of lime under the joints of the crown, thickest round the rings and the openings
        c=g.choice([3.0,5.15,7.4,9.95,11.9,13.2,14.9,16.2,17.4,18.9,*g.uniform(1,18,6)]); x=c+g.normal(0,.55); v=SEC/2+g.normal(0,1.25); 
        if not xa<x<T.TX-.02: continue
        p=on(x,v,.0)
        if opening(p[None],.03)[0] or p[2]-T.tz(x)<T.TSPR+1.2: continue
        l=float(np.clip(g.lognormal(-2.4,.8),.02,.5)); r=.0045+.02*l**.8*(g.random()<.4); t=np.linspace(0,1,6); v_,f=rod(np.stack([p[0]+0*t,p[1]+0*t,p[2]+.02-l*t],1),np.maximum(r*(1-t)**.5,.003),6); Cc.add(v_,f)
    (place(K.link(bpy.data.objects.new('straws',Cc.data(K,'straws',calc)))) if Cc.n else None)
