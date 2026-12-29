"""Render a take.  tools/b.sh blender/film.py -- TAKE OUTDIR SCALE SPP FRAMES     FRAMES: 120 | 0:300:4 | 10,50,90
A take is takes/TAKE.py with  NF, build(K), camera(f)->dict(pos,dir,up,fov[,focus,fstop]), and optionally frame(K,f), water(f)->npz path,
shutter(f), exposure(f), WATER (kwargs for K.water_mat), clip. Frames go to OUTDIR/f00000.exr (linear) + .npz (depth); existing frames are kept."""
import bpy, sys, os, time, math, importlib, traceback, numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[ROOT,ROOT+'/blender']
import kit as K, OpenImageIO as oiio
from mathutils import Matrix, Vector
a=sys.argv[sys.argv.index('--')+1:]; take,out,sc,spp,fr=a[0],a[1],float(a[2]),int(a[3]),a[4]; force='force' in a[5:]
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
T=importlib.import_module('takes.'+take); os.makedirs(out,exist_ok=True); S=bpy.context.scene
F=[int(x) for x in fr.split(',')] if ':' not in fr else list(range(*[int(x) if x else d for x,d in zip((fr.split(':')+['',''])[:3],(0,T.NF,1))]))
todo=[f for f in F if force or not os.path.exists(f'{out}/f{f:05d}.npz')]; print(take,len(todo),'frames to do',flush=True)
if not todo: sys.exit(0)
S.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]
c=S.cycles; c.device='GPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_use_gpu=True; c.denoising_input_passes='RGB_ALBEDO_NORMAL'; c.denoising_prefilter='FAST'; c.denoising_quality='BALANCED' if sc<.9 else 'HIGH'
c.max_bounces=14; c.transmission_bounces=10; c.transparent_max_bounces=24; c.diffuse_bounces=5; c.glossy_bounces=5; c.volume_bounces=0; c.sample_clamp_indirect=8; c.caustics_reflective=False; c.caustics_refractive=False; c.use_light_tree=True
S.render.resolution_x=1920; S.render.resolution_y=1080; S.render.resolution_percentage=round(sc*100); S.render.fps=24; S.render.use_motion_blur=True; S.render.use_persistent_data=True; S.view_settings.view_transform='Raw'; S.unit_settings.scale_length=1
i=S.render.image_settings; i.media_type='MULTI_LAYER_IMAGE'; i.file_format='OPEN_EXR_MULTILAYER'; i.color_depth='32'; i.exr_codec='NONE'; vl=bpy.context.view_layer; vl.use_pass_z=True
K.WATER=K.water_mat(**getattr(T,'WATER',{})); K.DROP=K.drop_mat(); K.BUB=K.bubble_mat(); K.ROOT=ROOT; K.todo=todo; T.build(K)
cd=bpy.data.cameras.new('cam'); cam=K.link(bpy.data.objects.new('cam',cd)); S.camera=cam; cd.lens_unit='FOV'; cd.sensor_width=36; cam.rotation_mode='QUATERNION'; live=[]
def pose(f):
    q=T.camera(f); d=Vector(q['dir']).normalized(); x=d.cross(Vector(q['up'])).normalized(); y=x.cross(d); return Vector(q['pos']),Matrix((x,y,-d)).transposed().to_quaternion(),q
def water(f): # simulated liquid of this frame
    for o in live: K.remove(o)
    live.clear(); p=T.water(f) if hasattr(T,'water') else None
    if not p or not os.path.exists(p): return
    z=np.load(p); k=T.keep(z,f) if hasattr(T,'keep') else None
    vel=z['vel'].astype(np.float32); per=T.vblur(f) if hasattr(T,'vblur') else False; w=K.mesh('water',z['v'],z['q'],K.WATER,attrs=dict(velocity=vel) if per else None); live.append(w)   # bulk flow as rigid motion (cheap); vblur(f)=True for true per-vertex blur
    if not per and len(vel):
        e=np.asarray(T.camera(f)['pos'],np.float32); di=((z['v']-e)**2).sum(1); near=vel[di<np.partition(di,min(4000,len(di)-1))[min(4000,len(di)-1)]].mean(0)/24
        for j,k_ in ((0,-1),(1,0),(2,1)): w.location=near*k_; w.keyframe_insert('location',frame=j)
        [setattr(kp,'interpolation','LINEAR') for fc in K.fcurves(w) for kp in fc.keyframe_points]
    d,dv,n=z['d'],z['dv'],z['dn']; dx=float(getattr(T,'DX',.0017)); g=np.random.default_rng(1)
    if len(d): live.append(K.points('spray',d,dx*(.28+.10*np.sqrt(n)),K.DROP,dv))
    if len(z['b']) and getattr(T,'BUBBLES',True): live.append(K.points('bubbles',z['b'][:,:3],z['b'][:,3],K.BUB,z['bv']))
def convert(src,dst):
    b=oiio.ImageInput.open(src); P={}; i=0
    while b.seek_subimage(i,0):
        sp=b.spec(); px=b.read_image(i,0,0,sp.nchannels,'float'); px=np.asarray(px).reshape(sp.height,sp.width,sp.nchannels); P.update({n:px[...,j] for j,n in enumerate(sp.channelnames)}); i+=1
    b.close(); pick=lambda s:next(v for k,v in P.items() if k.endswith(s)); im=np.stack([pick('Combined.'+q) for q in 'RGB'],-1); im=np.nan_to_num(im,posinf=1e4); z=next((v for k,v in P.items() if k.endswith('.Z') and ('Depth' in k or 'Z' in k)),np.zeros(im.shape[:2])); h,w,_=im.shape; o=oiio.ImageSpec(w,h,3,'half'); o.attribute('compression','dwaa:25'); wr=oiio.ImageOutput.create('t.exr'); wr.open(dst+'.part.exr',o); wr.write_image(np.ascontiguousarray(im.astype(np.float32))); wr.close(); os.replace(dst+'.part.exr',dst+'.exr'); return np.minimum(z,6e4).astype(np.float16)
for f in todo:
    t0=time.time(); water(f); T.frame(K,f) if hasattr(T,'frame') else None; sh=T.shutter(f) if hasattr(T,'shutter') else .35; S.render.motion_blur_shutter=sh; cam.animation_data_clear()
    for j,df in ((0,-1),(1,0),(2,1)): p,q,o=pose(f+df); cam.location=p; (q.negate() if j and q.dot(last)<0 else None); last=q.copy(); cam.rotation_quaternion=q; cam.keyframe_insert('location',frame=j); cam.keyframe_insert('rotation_quaternion',frame=j)
    [setattr(kp,'interpolation','LINEAR') for fc in K.fcurves(cam) for kp in fc.keyframe_points]
    q=T.camera(f); cd.angle=math.radians(q['fov']); cd.clip_start=q.get('clip',.0008); cd.clip_end=q.get('far',500); cd.dof.use_dof='fstop' in q; 
    if 'fstop' in q: cd.dof.focus_distance=q['focus']; cd.dof.aperture_fstop=q['fstop']
    c.seed=f; S.frame_set(1); t1=time.time(); tmp=f'{out}/_tmp{f:05d}.exr'; S.render.filepath=tmp; bpy.ops.render.render(write_still=True); z=convert(tmp,f'{out}/f{f:05d}'); os.remove(tmp)
    np.savez_compressed(f'{out}/f{f:05d}.npz',z=z,ev=T.exposure(f) if hasattr(T,'exposure') else 0.,take=take,f=f); print(f'FRAME {f} prep {t1-t0:.1f}s render {time.time()-t1:.1f}s',flush=True)
