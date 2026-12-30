"""Shared toolkit of the third film. Units are centimetres; Dot stands at the origin on the surface z = 0; the camera looks from about -y (azimuth -90)."""
import sys, os; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [ROOT+'/sets', ROOT+'/blender', ROOT+'/blender', ROOT+'/blender', ROOT+'/blender']
import device                              # must come first: stage -> mats would otherwise load the first film's device
from stage import *                       # camera, window, sun, orbit, foliage, everything from kit (mesh, lathe, tube, rbox, cyl, Mat, area, path, ss, eio, spring ...)
import device, studio, props, room
from props import *                       # inst, crumbs, instancer, M_timber, M_paint, M_wall, M_metal, M_cloth, M_glaze, M_stone, M_clear ...
from mathutils.bvhtree import BVHTree
CACHE = ROOT+'/cache'; os.makedirs(CACHE, exist_ok=True)
COLORS = dict(stone=((.655,.612,.560), (.375,.345,.315)), coral=((.90,.27,.15), (.52,.10,.05)), yellow=((.95,.60,.085), (.60,.30,.025)), green=((.085,.26,.165), (.025,.095,.06)), blue=((.34,.56,.78), (.12,.25,.42)), midnight=((.050,.062,.105), (.014,.018,.034)))
def dot(color='stone', at=(0, 0, 0), fuzz=True, iris=0., lift=.35, lean=.06, toward=-90., level=2.4):
    """a Dot, posed; returns the device.Dot (d.pose(lift, lean, toward_rad, yaw, key), d.light(key, level=..., draw_len=...), device.set_iris(d.blades, 0..1, key), d.root to place it)"""
    d = device.Dot(fuzz=fuzz, color=COLORS[color]); device.set_iris(d.blades, iris); d.pose(lift, lean, math.radians(toward), 0); d.light(level=level, draw_len=7.); d.root.location = at; return d

# ------------------------------------------------------------------ light and air
def dark_room(col=(.004, .0036, .003)):
    """no invented fill: whatever is lit is lit by a window or a lamp. Build walls and a ceiling, or it leaks to this."""
    studio.world(col, 1.)
def window_glow(centre, size, facing, power, col=(.78, .88, 1.)):
    """soft daylight entering at a window: an area light just inside the glass, unseen by the camera. facing = point it looks at"""
    return area('wglow', centre, facing, size, power, col)
def lamp_bulb(at, power, col=(1., .62, .32), r=2.2):
    """a practical: put it inside a modelled shade. Real falloff, no camera-visible ball"""
    l = bpy.data.lights.new('bulb', 'POINT'); l.energy = power; l.color = col; l.shadow_soft_size = r; o = link(bpy.data.objects.new('bulb', l)); o.location = at; o.visible_camera = False; return o

# ------------------------------------------------------------------ things that lie, fall, wear
def bvh(objs=None):
    """what is there now, as one ray-cast tree in world space (visible meshes, or the ones named)"""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); V, F, n = [], [], 0
    for o in (objs or [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.hide_render and o.visible_get()]):
        e = o.evaluated_get(dg); m = e.to_mesh(); v = np.empty(len(m.vertices)*3, np.float32); m.vertices.foreach_get('co', v); M = np.array(e.matrix_world); v = v.reshape(-1, 3)@M[:3, :3].T+M[:3, 3]; V.append(v); F += [tuple(q+n for q in p.vertices) for p in m.polygons]; n += len(v); e.to_mesh_clear()
    return BVHTree.FromPolygons([tuple(p) for p in np.vstack(V)], F)
def land(tree, x, y, top=60.):
    """(point, normal) of what a crumb dropped at x, y comes to rest on"""
    h, nr, _, _ = tree.ray_cast(Vector((x, y, top)), Vector((0, 0, -1))); return (np.array(h), np.array(nr)) if h else (np.array([x, y, 0.]), np.array([0, 0, 1.]))
def scatter(objs, spots, tree, sink=.15, size=(.03, .12), seed=1, name='scat', c=None):
    """instances of objs resting where they land. spots: [(x, y)]"""
    r = np.random.default_rng(seed); P, X, Y, Z, S = [], [], [], [], []
    for x, y in spots:
        p, n = land(tree, x, y); s = size[0]+(size[1]-size[0])*r.random()**2.5; e = r.normal(0, 1, 3); u = np.cross(n, e); u /= np.linalg.norm(u)+1e-9; P.append(p+n*s*(.5-sink)); X.append(u); Y.append(np.cross(n, u)); Z.append(n); S.append((s, s*r.uniform(.6, 1.), s*r.uniform(.5, 1.)))
    P, X, Y, Z, S = map(np.array, (P, X, Y, Z, S)); return instancer(name, (P, X, Y, Z, S, r.random(len(P))), objs, c)
def crumb_shapes(mat, n=4, seed=0):
    H = coll('crumbs', hidden=True); r = np.random.default_rng(seed); out = []
    for i in range(n):
        A, T = sphere_pts(10, 7); R = 1+rnoise(np.stack([np.cos(A)*np.sin(T), np.sin(A)*np.sin(T), np.cos(T)], -1).reshape(-1, 3), 1.6, seed+i, 3).reshape(A.shape)*.9; V = np.stack([R*np.cos(A)*np.sin(T), R*np.sin(A)*np.sin(T), R*np.cos(T)], -1).reshape(-1, 3)*.5; out.append(mesh(f'crumb{i}', V, grid_faces(10, 7, True)[:, ::-1], mat, True, H))
    return out
def edge_wear(m, base, worn, r=.12, amount=.8):
    """lighter, rougher where hands and years have rubbed the edge. base, worn: colours or sockets. Foreground hard props only (it slows shading)"""
    b = m.n('ShaderNodeBevel', {'Radius': r}, samples=4); g = m.n('ShaderNodeNewGeometry'); d = m.n('ShaderNodeVectorMath', {0: b.outputs[0], 1: g.outputs['Normal']}, operation='DOT_PRODUCT').outputs['Value']; e = m.math('SUBTRACT', 1., d); n = m.noise(m.coord('Object'), 1.6, 5, .7); k = m.ramp(m.math('MULTIPLY', e, m.math('MULTIPLY_ADD', n, 9., 1.)), [(.12, 0), (.42, 1)]); k = m.math('MULTIPLY', k, amount); m.to('base', m.mix(k, base, worn)); return k
def cloth(key, build, colliders=(), frames=90, bend=.35, stiff=16., mass=.22, quality=10, wind=None, pins=None, gravity=-98.):
    """Runs a real cloth simulation ONCE and keeps the resting shape in cache/KEY.npy. build() -> object (a dense, slightly crumpled sheet above the colliders). Change KEY to simulate again."""
    fp = f'{CACHE}/{key}.npy'; ob = build(); bpy.context.view_layer.update()
    if not os.path.exists(fp):
        s = bpy.context.scene; s.frame_set(1); m = ob.modifiers.new('cl', 'CLOTH'); st = m.settings; st.quality = quality; st.mass = mass; st.tension_stiffness = st.compression_stiffness = stiff; st.shear_stiffness = stiff*.4; st.bending_stiffness = bend; st.tension_damping = st.compression_damping = 5; st.air_damping = 1.; cs_ = m.collision_settings; cs_.use_self_collision = True; cs_.self_distance_min = .12; cs_.distance_min = .12; cs_.collision_quality = 4; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames+1; g0 = s.gravity[:]; s.gravity = (0, 0, gravity); added = []
        if pins is not None: vg = ob.vertex_groups.new(name='pin'); vg.add([int(i) for i in pins], 1., 'REPLACE'); st.vertex_group_mass = 'pin'
        for o in colliders: q = o.modifiers.new('co', 'COLLISION'); o.collision.thickness_outer = .08; o.collision.cloth_friction = 14; added.append((o, q))
        for f in range(1, frames+1): s.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get(); me = ob.evaluated_get(dg).data; v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v); np.save(fp, v); ob.modifiers.remove(m); [o.modifiers.remove(q) for o, q in added]; s.gravity = g0; s.frame_set(1)
    ob.data.vertices.foreach_set('co', np.load(fp)); ob.data.update(); return ob
def thicken(o, t=.10, sub=1): s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = t; s.offset = 0; b = o.modifiers.new('u', 'SUBSURF'); b.levels = b.render_levels = sub; return o

# ------------------------------------------------------------------ pictures drawn in code: paper, labels, handwriting, spines
def picture(name, w, h, code, col='sRGB'):
    """code: Python source (a string) that paints with D (PIL ImageDraw), im, W, H, font('hand'|'marker'|'chalk'|'sans'|'serif'|'mono', size), np, r. The page starts white. Returns a packed Blender image"""
    import hashlib, subprocess; k = hashlib.sha1(f'{w}x{h}{code}'.encode()).hexdigest()[:16]; fp = f'{CACHE}/pic_{k}.npy'
    if not os.path.exists(fp):
        sp = f'{CACHE}/pic_{k}.py'; open(sp, 'w').write(code); q = subprocess.run([os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/.venv/bin/python', ROOT+'/post/draw.py', sp, str(w), str(h), fp], capture_output=True, text=True)
        if q.returncode: raise RuntimeError('picture '+name+': '+q.stderr[-900:])
    a = np.load(fp)[::-1].astype(np.float32)/255; b = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False); b.colorspace_settings.name = col; b.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1), np.float32)], -1).ravel()); b.pack(); return b
def tex(m, img, vec=None): return m.n('ShaderNodeTexImage', {'Vector': vec} if vec is not None else {'Vector': m.coord('UV')}, image=img).outputs[0]
def M_paper(name, img=None, col=(.80, .775, .72), through=.35, rough=.86):
    """paper with fibres, that light can come through (for a page held to the sun use through=.6)"""
    m = Mat(name, rough=rough, spec=.25); o = m.coord('Object'); f1 = m.noise(m.mapping(o, (1, 6, 1), (0, 0, .6)), 9., 4, .75); f2 = m.noise(m.mapping(o, (6, 1, 1), (0, 0, -.3)), 9., 4, .75); fib = m.math('MULTIPLY', m.math('ADD', f1, f2), .5); cloud = m.noise(o, .7, 4, .6); c = m.mix(m.math('MULTIPLY', cloud, .5), col, tuple(q*.90 for q in col)); c = m.mix(m.math('MULTIPLY', m.ramp(fib, [(.44, 0), (.60, 1)]), .16), c, tuple(q*.80 for q in col))
    if img is not None: c = m.mix(1., c, tex(m, img), 'MULTIPLY')
    m.to('base', c).to('Normal', m.bump(fib, .35, .006)); t = m.n('ShaderNodeBsdfTranslucent', {'Color': m.mix(.55, c, m.mix(m.ramp(cloud, [(.35, 0), (.7, 1)]), (.95, .80, .58), (1., .88, .70)), 'MULTIPLY')}); x = m.n('ShaderNodeMixShader', {0: through, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def sheet(name, w, h, mat, curl=.6, seed=0, nu=40, nv=52):
    """a sheet of paper lying in its own xy plane (centre at the origin, UV 0..1), never quite flat. Place and turn the object"""
    r = np.random.default_rng(seed); U, V = np.meshgrid(np.linspace(-.5, .5, nu), np.linspace(-.5, .5, nv), indexing='ij'); q = r.uniform(-1, 1, 6); Z = curl*(q[0]*U*U*4+q[1]*V*V*3+.5*q[2]*U*V*4+.12*np.sin(U*9+q[3]*3)*np.cos(V*7+q[4]*3)); Z -= Z.min(); o = mesh(name, np.stack([U*w, V*h, Z], -1).reshape(-1, 3), grid_faces(nu, nv), mat, True, None, np.stack([U+.5, V+.5], -1).reshape(-1, 2)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; return o
def book(loc, w, d, h, title, col, ink=(.85, .80, .66), rot=0., seed=0, standing=True, tilt=0.):
    """a real book: cloth or paper boards that overhang, page block with leaf lines, a printed spine. Standing: spine faces -y; w thickness, d depth, h height"""
    r = np.random.default_rng(seed+77); g = empty('book', None, loc); g.rotation_euler = (0, tilt, rot); bm = Mat('board', rough=.62); o = bm.coord('Object'); n = bm.noise(o, 4., 5, .7); edge_wear(bm, bm.mix(bm.math('MULTIPLY', n, .35), col, tuple(q*.72 for q in col)), tuple(min(1, q*1.5+.12) for q in col), .10, .7); bm.to('Normal', bm.bump(bm.noise(o, 22, 2), .3, .01)); t = .16
    k_, b_ = tuple(int(255*q**(1/2.2)) for q in ink), tuple(int(255*q**(1/2.2)) for q in col); hp = max(60, int(900*w/h)); code = f"D.rectangle((0, 0, W, H), fill={b_}); D.line((30, 14, 30, H-14), fill={k_}, width=5); D.line((W-34, 14, W-34, H-14), fill={k_}, width=5); D.text((70, H/2), {title!r}, font=font({['serif', 'sans'][r.integers(2)]!r}, {min(58, int(hp*.62))}), fill={k_}, anchor='lm')"
    img = picture('spine', 900, hp, code); sm = Mat('spine', rough=.55); sm.to('base', tex(sm, img)).to('Normal', sm.bump(sm.noise(sm.coord('Object'), 20, 2), .25, .01)); parts = [rbox('b1', (t, d, h), .04, bm.m, None, 2, (-w/2+t/2, d/2, h/2)), rbox('b2', (t, d, h), .04, bm.m, None, 2, (w/2-t/2, d/2, h/2))]; pg = Mat('pages', base=(.74, .69, .58), rough=.95); po = sep(pg, pg.coord('Object')); pg.to('Normal', pg.bump(pg.noise(comb(pg, pg.math('MULTIPLY', po[0], 60.), pg.math('MULTIPLY', po[1], .4), pg.math('MULTIPLY', po[2], .4)), 1., 3, .7), .8, .02)); parts.append(rbox('pg', (w-2*t, d-.35, h-.5), .02, pg.m, None, 1, (0, d/2+.05, h/2)))
    a = np.linspace(-1, 1, 14); V = np.array([(x*w/2, -.22*(1-x*x), z) for x in a for z in (0, h)]); parts.append(mesh('sp', V, grid_faces(14, 2), sm.m, True, None, np.array([(z/h, (x+1)/2) for x in a for z in (0, h)]))); [setattr(q, 'parent', g) for q in parts]
    if not standing: g.rotation_euler = (0, math.pi/2, rot)
    return g

# ------------------------------------------------------------------ looking
def view(lens, dist, az, el, tgt=(0, 0, 2.6), fstop=4., focus=None, roll=0.): return dict(lens=lens, dist=dist, az=az, el=el, tgt=tgt, fstop=fstop, focus=focus, roll=roll)
def set_view(cam, v, frame=None): lo = orbit(v['tgt'], v['az'], v['el'], v['dist']); aim(cam, lo, v['tgt'], v['focus'] or (0, -4.2*math.cos(math.radians(v['az']+90)), 3.9), lens=v['lens'], fstop=v['fstop'], roll=v['roll'], frame=frame); return lo
def quality(spp=32, thr=.03):
    c = bpy.context.scene.cycles; c.samples = spp; c.adaptive_threshold = thr; c.denoising_quality = 'HIGH'; c.denoising_prefilter = 'ACCURATE'
