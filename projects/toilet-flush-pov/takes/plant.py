"""Take 'plant': the sewage works seen from inside its water: bar screen, aeration tank, penstock gate, ultraviolet channel, outfall pipe towards day. 336 frames.
Frames 324-335 are shared with frames 0-11 of take 'dawn' (same lens, same place in the same pipe): dissolve over them.
The picture comes from the set's own Metal renderer (see sets/plant.py); here Blender only passes it on, pixel for pixel, so the take runs like every other one.
Faster, and without holding a Blender slot:  .venv/bin/python -m sets.plant OUTDIR SCALE SPP FRAMES    (same files, plus real depth)"""
import sys, numpy as np, sets.plant as S
NF=S.NF; IM={}
def build(K):
    import bpy; a=sys.argv; IM['spp']=int(a[a.index('--')+4]) if '--' in a else 32; c=bpy.context.scene.cycles; c.samples=1; c.use_adaptive_sampling=False; c.use_denoising=False; c.pixel_filter_type='BOX'; c.filter_width=1.
    K.world(); w=bpy.context.scene.world.node_tree; t=w.nodes.new('ShaderNodeTexCoord'); IM['node']=i=w.nodes.new('ShaderNodeTexImage'); i.interpolation='Closest'; i.extension='EXTEND'; b=w.nodes['Background']; b.inputs[1].default_value=1.; w.links.new(t.outputs['Window'],i.inputs['Vector']); w.links.new(i.outputs['Color'],b.inputs['Color'])
def frame(K,f):
    import bpy; r=bpy.context.scene.render; W,H=int(r.resolution_x*r.resolution_percentage/100),int(r.resolution_y*r.resolution_percentage/100); im,z=S.picture(f,W,H,IM['spp']); IM['z']=np.minimum(z,6e4).astype(np.float16)
    g=bpy.data.images.new(f'plant{f}',W,H,float_buffer=True,is_data=True); g.pixels.foreach_set(np.concatenate([im[::-1],np.ones((H,W,1),np.float32)],-1).ravel()); g.update(); o=IM.get('img'); IM['node'].image=g; IM['img']=g      # a new image every frame: Cycles keeps showing the old pixels of one that is only refilled
    if o is not None: bpy.data.images.remove(o)
    m=sys.modules['__main__']; c=getattr(m,'convert',None)                                       # film.py would store the depth of Blender's empty scene: hand it the real one
    if c is not None and not getattr(c,'plant',0): w=lambda a,b:(c(a,b),IM['z'])[1]; w.plant=1; m.convert=w
def camera(f):
    p,d,u,fov,v=S.cam(f/24); return dict(pos=p,dir=d,up=u,fov=fov,clip=.01,far=500)
def shutter(f): return S.shutter(f)
def exposure(f): return S.exposure(f)
