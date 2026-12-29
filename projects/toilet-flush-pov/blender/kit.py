"""Shared building blocks: meshes, materials, water, droplets, lights. World units are metres, Z up, real size."""
import bpy, numpy as np, math
from mathutils import Matrix, Vector
D=bpy.data
def scene(): return bpy.context.scene
def srgb(h,a=1.):
    """'#rrggbb' -> linear RGBA"""
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(a,)
# ---------- node helper ----------
class Mat:
    """m=Mat('name'); n=m.n('ShaderNodeBsdfPrincipled',Roughness=.2,Base_Color=(..)); m.l(a,'Color',n,'Base Color'); m.out(n)"""
    def __init__(s,name): s.m=D.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.o=s.t.nodes.new('ShaderNodeOutputMaterial')
    def n(s,kind,_=None,**kw):
        n=s.t.nodes.new(kind if kind.startswith('Shader') else 'ShaderNode'+kind)
        for k,v in (_ or {}).items(): setattr(n,k,v)
        for k,v in kw.items():
            k=k.replace('_',' '); i=n.inputs[k] if k in n.inputs else n.inputs[int(k[1:])]
            s.set(i,v)
        return n
    def set(s,i,v):
        if isinstance(v,tuple) and len(v)==2 and hasattr(v[0],'outputs'): s.t.links.new(v[0].outputs[v[1]],i)
        elif hasattr(v,'outputs'): s.t.links.new(v.outputs[0],i)
        else:
            if hasattr(i.default_value,'__len__') and hasattr(v,'__len__') and len(v)==3 and len(i.default_value)==4: v=(*v,1)
            i.default_value=v
    def math(s,op,a,b=0.,c=0.,clamp=False): n=s.n('Math',dict(operation=op,use_clamp=clamp)); [s.set(n.inputs[i],v) for i,v in enumerate((a,b,c))]; return n
    def mix(s,f,a,b,mode='MIX'): n=s.n('Mix',dict(data_type='RGBA',blend_type=mode)); s.set(n.inputs[0],f); s.set(n.inputs[6],a); s.set(n.inputs[7],b); return (n,2)
    def ramp(s,f,stops,interp='LINEAR'):
        n=s.n('ValToRGB'); s.set(n.inputs[0],f); e=n.color_ramp.elements; n.color_ramp.interpolation=interp
        while len(e)<len(stops): e.new(.5)
        for q,(p,c) in zip(e,stops): q.position=p; q.color=(c if hasattr(c,'__len__') else (c,c,c)) if (hasattr(c,'__len__') and len(c)==4) else (*(c if hasattr(c,'__len__') else (c,c,c)),1)
        return n
    def noise(s,vec,scale,detail=5,rough=.55,dist=0.,kind='FBM'): return s.n('TexNoise',dict(noise_type=kind),Vector=vec,Scale=scale,Detail=detail,Roughness=rough,Distortion=dist)
    def attr(s,name): return s.n('Attribute',dict(attribute_name=name))
    def bump(s,h,dist,strength=1.,normal=None): n=s.n('Bump',Height=h,Distance=dist,Strength=strength); (s.set(n.inputs['Normal'],normal) if normal else None); return n
    def out(s,shader,vol=None,disp=None):
        s.set(s.o.inputs['Surface'],shader) if shader else None; s.set(s.o.inputs['Volume'],vol) if vol else None
        if disp: s.set(s.o.inputs['Displacement'],disp)
        return s.m
# ---------- geometry ----------
def fcurves(o): # every animation curve of an object (Blender 5 stores them in slots)
    a=o.animation_data.action if o.animation_data else None
    if not a: return []
    if hasattr(a,'fcurves'): return list(a.fcurves)
    return [f for l in a.layers for st in l.strips for b in st.channelbags for f in b.fcurves]
def link(o): scene().collection.objects.link(o); return o
def mesh_data(name,v,f,smooth=True,uv=None,attrs=None):
    v=np.asarray(v,np.float32); f=np.asarray(f,np.int32); k=f.shape[1]; me=D.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,k,dtype=np.int32)); me.update(calc_edges=True)
    if smooth: me.shade_smooth()
    if uv is not None: l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.asarray(uv,np.float32)[f.ravel()].ravel())   # per-vertex uv
    for n,a in (attrs or {}).items():
        a=np.asarray(a,np.float32); t={1:'FLOAT',3:'FLOAT_VECTOR',4:'FLOAT_COLOR'}[1 if a.ndim==1 else a.shape[1]]; at=me.attributes.new(n,t,'POINT'); at.data.foreach_set('value' if a.ndim==1 else ('color' if a.shape[1]==4 else 'vector'),a.ravel())
    return me
def mesh(name,v,f,mat=None,**kw):
    me=mesh_data(name,v,f,**kw); o=link(D.objects.new(name,me)); (me.materials.append(mat) if mat else None); return o
def grid_faces(n,m,wrap=False): # n rows of m vertices
    i=np.arange(n-1)[:,None]*m+np.arange(m if wrap else m-1); w=(np.arange(m if wrap else m-1)+1)%m; j=np.arange(n-1)[:,None]*m+w; return np.stack([i,j,j+m,i+m],-1).reshape(-1,4)
def tube(name,path,s0,s1,radius,mat=None,ds=.004,na=160,relief=None,flip=False):
    """Pipe along a ride path. radius: number or f(s). relief: f(S,A)->metres added to the radius. UV = (s, angle/2pi); attributes 's','ang'."""
    s=np.arange(s0,s1+ds*.5,ds); a=np.linspace(0,2*np.pi,na+1); S,A=np.meshgrid(s,a,indexing='ij'); r=(radius(S) if callable(radius) else np.full_like(S,radius))+(relief(S,A) if relief else 0)
    q=np.stack([S,r*np.cos(A),r*np.sin(A)],-1).reshape(-1,3); f=grid_faces(len(s),na+1); f=f[:,::-1] if flip else f
    return mesh(name,path.world(q),f,mat,uv=np.stack([S,A/(2*np.pi)],-1).reshape(-1,2),attrs=dict(s=S.ravel(),ang=A.ravel()))
def points(name,p,r,mat,vel=None):
    """Spheres as a Cycles point cloud (cheap: droplets, bubbles)."""
    pc=D.pointclouds.new(name) if hasattr(D.pointclouds,'new') else None; pc.resize(len(p)); pc.attributes['position'].data.foreach_set('vector',np.asarray(p,np.float32).ravel()); at=pc.attributes.get('radius') or pc.attributes.new('radius','FLOAT','POINT'); at.data.foreach_set('value',np.broadcast_to(np.asarray(r,np.float32),(len(p),)).copy())
    if vel is not None: at=pc.attributes.new('velocity','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',np.asarray(vel,np.float32).ravel())
    o=link(D.objects.new(name,pc)); pc.materials.append(mat); return o
def remove(o):
    if o is None: return
    d=o.data; ty=o.type; D.objects.remove(o); 
    if d and d.users==0: (D.meshes if ty=='MESH' else D.pointclouds if ty=='POINTCLOUD' else D.curves).remove(d)
# ---------- lights ----------
def light(kind,loc,target=None,power=1.,color=(1,1,1),size=.1,size_y=None,spot=60,blend=.3,name='L'):
    l=D.lights.new(name,kind); l.energy=power; l.color=color[:3]
    if kind=='AREA': l.size=size; (setattr(l,'shape','RECTANGLE'),setattr(l,'size_y',size_y)) if size_y else None
    elif kind=='SUN': l.angle=math.radians(size)
    else: l.shadow_soft_size=size
    if kind=='SPOT': l.spot_size=math.radians(spot); l.spot_blend=blend
    o=link(D.objects.new(name,l)); o.location=loc
    if target is not None: o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return o
def world(color=(0,0,0),strength=0.):
    w=D.worlds.new('w'); scene().world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*color[:3],1); b.inputs[1].default_value=strength; return w
# ---------- standard materials ----------
def water_mat(name='water',tint=(.86,.93,.94),density=3.,rough=0.,murk=None):
    """Clear or tinted water. Shadow rays and diffuse bounces pass straight through, so whatever is under water stays lit and noise-free.
    murk=(rgb,density): cloudy sewer water, done as an absorbing + scattering body colour."""
    m=Mat(name); g=m.n('BsdfPrincipled',Base_Color=(1,1,1,1),Roughness=rough,IOR=1.333,Transmission_Weight=1.); lp=m.n('LightPath'); tr=m.n('BsdfTransparent',Color=(.97,.985,.99,1)); mx=m.n('MixShader'); f=m.math('MAXIMUM',(lp,'Is Shadow Ray'),(lp,'Is Diffuse Ray')); m.set(mx.inputs[0],f); m.set(mx.inputs[1],g); m.set(mx.inputs[2],tr); v=None
    if murk:
        d=m.n('BsdfDiffuse',Color=murk[0]); gl=m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=.02); fr=m.n('Fresnel',IOR=1.333); body=m.n('MixShader'); m.set(body.inputs[0],fr); m.set(body.inputs[1],d); m.set(body.inputs[2],gl); return m.out(body)
    if density: v=m.n('VolumeAbsorption',Color=(*tint,1),Density=density)
    return m.out(mx,vol=v)
def drop_mat(): # droplets on walls and in the air
    m=Mat('drop'); g=m.n('BsdfPrincipled',Base_Color=(1,1,1,1),Roughness=0.,IOR=1.333,Transmission_Weight=1.); lp=m.n('LightPath'); tr=m.n('BsdfTransparent'); mx=m.n('MixShader'); m.set(mx.inputs[0],(lp,'Is Shadow Ray')); m.set(mx.inputs[1],g); m.set(mx.inputs[2],tr); return m.out(mx)
def bubble_mat(): # air bubble under water or foam cell on top: clear middle, bright and dark rim
    m=Mat('bubble'); fr=m.n('LayerWeight',Blend=.35); gl=m.n('BsdfGlossy',Color=(1,1,1,1),Roughness=.03); tr=m.n('BsdfTransparent',Color=(.97,.98,.98,1)); mx=m.n('MixShader'); p=m.math('POWER',(fr,'Facing'),1.6); m.set(mx.inputs[0],p); m.set(mx.inputs[1],tr); m.set(mx.inputs[2],gl); lp=m.n('LightPath'); t2=m.n('BsdfTransparent',Color=(.93,.95,.95,1)); m2=m.n('MixShader'); m.set(m2.inputs[0],(lp,'Is Shadow Ray')); m.set(m2.inputs[1],mx); m.set(m2.inputs[2],t2); return m.out(m2)
# ---------- wall droplets ----------
def bead_mesh(): # a sessile drop: flattened cap, radius 1, height .55
    a=np.linspace(0,np.pi/2,7); b=np.linspace(0,2*np.pi,13)[:-1]; v=[(np.sin(x)*np.cos(y),np.sin(x)*np.sin(y),.55*np.cos(x)) for x in a for y in b]; return np.array(v),grid_faces(7,12,True)
def beads(name,P,Nrm,r,mat,seed=0,stretch=None):
    """Merge sessile drops at points P with surface normals Nrm (pointing into the air), base radii r."""
    v,f=bead_mesh(); g=np.random.default_rng(seed); Nrm=Nrm/np.linalg.norm(Nrm,axis=1)[:,None]; t=np.cross(Nrm,g.normal(size=Nrm.shape)); t/=np.linalg.norm(t,axis=1)[:,None]; b=np.cross(Nrm,t); st=1+.35*g.random(len(P)); V=P[:,None]+r[:,None,None]*(v[None,:,0:1]*t[:,None]*st[:,None,None]+v[None,:,1:2]*b[:,None]+v[None,:,2:3]*Nrm[:,None]); F=(f[None]+np.arange(len(P))[:,None,None]*len(v)).reshape(-1,4); return mesh(name,V.reshape(-1,3),F,mat)
def pipe_beads(name,path,s0,s1,radius,density,mat,seed=0,rmin=.0004,rmax=.0026,crown=True,relief=None):
    """Condensation and splash beads on the dry part of a pipe wall. density = beads per square metre."""
    g=np.random.default_rng(seed); R=radius if callable(radius) else (lambda s:np.full_like(s,radius)); m=int(density*(s1-s0)*2*np.pi*float(np.mean(R(np.linspace(s0,s1,9))))); s=g.uniform(s0,s1,m); a=g.uniform(0,2*np.pi,m); r=R(s)+(relief(s,a) if relief else 0); q=np.stack([s,r*np.cos(a),r*np.sin(a)],1); c,T,N,B=path.frame(s); n=-(N*np.cos(a)[:,None]+B*np.sin(a)[:,None]); up=np.stack([N[:,2],B[:,2]],1); k=(up[:,0]*np.cos(a)+up[:,1]*np.sin(a)); keep=(k>-.15)|(np.linalg.norm(up,axis=1)<.4) if crown else np.ones(m,bool); rr=rmin*(rmax/rmin)**(g.random(m)**2.2); return beads(name,path.world(q)[keep],n[keep],rr[keep],mat,seed)
