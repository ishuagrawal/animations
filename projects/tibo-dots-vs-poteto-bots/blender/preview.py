# Workbench turnaround of a GLB: front / 3-4 / side / back / face close-up / face 3-4 → one PNG per view
# (<out>_<view>.png) plus a strip <out>_turn.png. Framing follows the model's height (works for both leads).
#   Blender -b --python blender/preview.py -- assets/lauren.glb out/prev/lauren
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sh = sc.display.shading
sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_object_outline = True; sh.show_cavity = True
sh.cavity_type = 'BOTH'
sc.render.resolution_x = 520; sc.render.resolution_y = 700
sc.render.film_transparent = False
world = bpy.data.worlds.new('w'); sc.world = world
cam_data = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
cam_data.lens = 85
zs = [(o.matrix_world @ Vector(c)).z for o in sc.objects if o.type == 'MESH' for c in o.bound_box]
top = max(zs); mid = top * 0.5
# the face sits ~ 0.77 of the height on these chibis
views = [('front', 0, mid, 4.2), ('q', 35, mid, 4.2), ('side', 90, mid, 4.2), ('back', 180, mid, 4.2), ('face', 0, top * 0.78, 1.6), ('faceq', 30, top * 0.78, 1.6)]
files = []
for name, az, z, dist in views:
    ang = math.radians(az)
    cam.location = (math.sin(ang) * dist, -math.cos(ang) * dist, z + 0.05)
    d = Vector((0, 0, z)) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f'{out}_{name}.png'
    bpy.ops.render.render(write_still=True)
    files.append(sc.render.filepath)
# strip
imgs = [bpy.data.images.load(f) for f in files]
W, H = imgs[0].size
strip = bpy.data.images.new('strip', W * len(imgs), H, alpha=True)
px = [0.0] * (W * len(imgs) * H * 4)
for k, im in enumerate(imgs):
    p = list(im.pixels)
    for y in range(H):
        row = p[y * W * 4:(y + 1) * W * 4]
        o = (y * W * len(imgs) + k * W) * 4
        px[o:o + W * 4] = row
strip.pixels = px
strip.filepath_raw = f'{out}_turn.png'; strip.file_format = 'PNG'; strip.save()
print('turnaround', out, 'top %.3f' % top)
