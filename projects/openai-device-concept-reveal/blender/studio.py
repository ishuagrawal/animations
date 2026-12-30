"""Render settings, lights and camera."""
import bpy, math
from kit import *

def setup(w=1920, h=1080, spp=96, scale=1., blur=True, denoise=True, bounces=6):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'; s.cycles.samples = spp; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .012; s.cycles.adaptive_min_samples = 24
    s.cycles.use_denoising = denoise; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.denoising_use_gpu = True; s.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; s.cycles.denoising_prefilter = 'FAST'; s.cycles.denoising_quality = 'BALANCED'
    s.cycles.max_bounces = bounces; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 8; s.cycles.transparent_max_bounces = 12; s.cycles.caustics_reflective = False; s.cycles.caustics_refractive = False
    s.cycles.sample_clamp_indirect = 6; s.cycles.blur_glossy = .5; s.cycles.seed = 0; s.cycles.use_animated_seed = True; s.cycles.use_light_tree = True
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.resolution_percentage = int(100*scale); s.render.fps = 24; s.render.use_persistent_data = True
    s.render.use_motion_blur = blur; s.render.motion_blur_shutter = .5; s.render.film_transparent = False
    s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'DWAA'; s.render.image_settings.color_mode = 'RGB'
    s.unit_settings.scale_length = .01
    if not s.world: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; world((0,0,0), 0); return s

def world(col, strength):
    b = next(n for n in bpy.context.scene.world.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = strength


def area(name, loc, target, size, power, col=(1,1,1), spread=math.pi, shape='RECTANGLE', cam=False):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.color = col; l.shape = shape; l.size = size[0]
    if shape in ('RECTANGLE', 'ELLIPSE'): l.size_y = size[1]
    l.spread = spread; o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = look(loc, target); o.visible_camera = cam; return link(o)

def camera(lens=70, fstop=4., sensor=36):
    c = bpy.data.cameras.new('cam'); c.lens = lens; c.sensor_width = sensor; c.clip_start = .05; c.clip_end = 5000; c.dof.use_dof = True; c.dof.aperture_fstop = fstop/100; c.dof.aperture_blades = 0
    o = bpy.data.objects.new('cam', c); link(o); o.rotation_mode = 'QUATERNION'; bpy.context.scene.camera = o; return o

def aim(cam, loc, target, focus=None, lens=None, fstop=None, roll=0., frame=None):
    q = look(loc, target, roll)
    if cam.rotation_quaternion.dot(q) < 0: q.negate()
    cam.location = loc; cam.rotation_quaternion = q; d = cam.data; f = Vector(focus if focus is not None else target); d.dof.focus_distance = max(.1, (f-Vector(loc)).dot(q @ Vector((0,0,-1))))
    if lens: d.lens = lens
    if fstop: d.dof.aperture_fstop = fstop/100
    if frame is not None:
        key(cam, 'location', frame); key(cam, 'rotation_quaternion', frame); d.dof.keyframe_insert('focus_distance', frame=frame)
        if lens: d.keyframe_insert('lens', frame=frame)
        if fstop: d.dof.keyframe_insert('aperture_fstop', frame=frame)
