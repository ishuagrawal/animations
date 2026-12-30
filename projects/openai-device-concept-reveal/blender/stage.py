"""Light, lens and render: a real sky, a real sun, a camera with a real aperture."""
from mats import *
import studio
from studio import area, camera, aim
import room, json

def camera(lens=50, fstop=2.8, blades=9):
    o = studio.camera(lens, fstop); o.data.clip_end = 400000; o.data.clip_start = .4; o.data.dof.aperture_blades = blades; o.data.dof.aperture_rotation = .3; return o

def setup(scale=1., spp=48, thr=.03, blur=True, z=False, bounces=8, w=1920, h=1080):
    s = studio.setup(w, h, spp=spp, scale=scale, blur=blur, bounces=bounces); c = s.cycles; c.adaptive_threshold = thr; c.adaptive_min_samples = min(16, spp); c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 12; c.transparent_max_bounces = 16; c.sample_clamp_indirect = 8; c.sample_clamp_direct = 0; c.blur_glossy = .6; c.volume_bounces = 0
    if z: s.view_layers[0].use_pass_z = True; s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.image_settings.color_depth = '32'; s.render.image_settings.exr_codec = 'ZIPS'
    return s


def foliage(c, centre, size, n=5200, leaf=9., seed=1, clumps=26, col=((.055,.135,.022),(.16,.27,.045)), trunks=3, thick=1., name='tree'):
    """A garden out of focus: thousands of lit leaves hung in clumps, with sky showing through."""
    H = coll('lf'+name, hidden=True); mt = M_leaf('leaf'+name, *col, gloss=.35, trans=.42, tcol=(.42,.58,.08)); lf = room.leaf_mesh('lf', leaf, .55, .14, .35, mt, H, .03, n=8, m=5); rng = np.random.default_rng(seed); S = np.array(size); cc = rng.uniform(-.5, .5, (clumps, 3))*S; rad = rng.uniform(.10, .26, clumps)*S.min()*1.6; k = rng.integers(clumps, size=n); d = rng.normal(0, 1, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; P = cc[k]+d*(rad[k]*rng.random(n)**.4)[:, None]*[1, thick, .8]+np.array(centre)
    X = rng.normal(0, 1, (n, 3))+[0, 0, -.7]; X /= np.linalg.norm(X, axis=1)[:, None]; Y = np.cross(rng.normal(0, .45, (n, 3))+[0, 0, 1.], X); Y /= np.linalg.norm(Y, axis=1)[:, None]; s = rng.uniform(.6, 1.25, n); o = instancer(name, (P, X, Y, np.cross(X, Y), np.stack([s]*3, -1), rng.random(n)), [lf], c)
    bk = Mat('bark'+name, base=(.07,.05,.035), rough=.95).m
    for i in range(trunks): a = np.array(centre)+[(i/(max(1, trunks-1))-.5)*S[0]*.7+rng.normal(0, 10), rng.normal(0, 20)*thick, -S[2]*.8]; b = a+[rng.normal(0, 40), rng.normal(0, 10), S[2]*1.3]; m = (a+b)/2+rng.normal(0, 14, 3); q = tube(catmull([a, m, b], 14), np.linspace(leaf*.7, leaf*.2, 29), 10); mesh('trunk', q[0], q[1], bk, True, c)
    return o
def window(c, plane, at, span, zs, wall, frame, panes=(3,2), depth=13., bar=2.2, casing=8., ext=(-420,420,-90,260), sill=True, glass=True):
    """A window set in a thick wall. plane 'x' or 'y' = the axis the wall faces along."""
    a0, a1 = span; z0, z1 = zs; lo, hi, zl, zh = ext; sg = 1 if at >= 0 else -1
    def bx(n, u, w, z, h, d0, d1, mt, r=.25): cu = (d0+d1)/2; q = (abs(d1-d0), w, h) if plane == 'x' else (w, abs(d1-d0), h); l = (cu, u, z) if plane == 'x' else (u, cu, z); return rbox(n, q, r, mt, c, 3, l)
    o0, o1 = at, at+sg*depth
    for n, u, w, z, h in (('wa', (lo+a0)/2, a0-lo, (zl+zh)/2, zh-zl), ('wb', (hi+a1)/2, hi-a1, (zl+zh)/2, zh-zl), ('wc', (a0+a1)/2, a1-a0, (zl+z0)/2, z0-zl), ('wd', (a0+a1)/2, a1-a0, (z1+zh)/2, zh-z1)): bx(n, u, w, z, h, o0, o1, wall, 0)
    q0, q1 = at-sg*1.8, at+sg*1.; 
    for u in (a0-casing/2, a1+casing/2): bx('ca', u, casing, (z0+z1)/2, z1-z0+casing*2, q0, q1, frame, .5)
    for z in (z1+casing/2,): bx('cb', (a0+a1)/2, a1-a0+casing*2.6, z, casing*1.1, q0-sg*.5, q1, frame, .6)
    f0, f1 = at+sg*(depth*.55), at+sg*(depth*.55+4.2)
    for i in range(panes[0]+1): e = i in (0, panes[0]); bx('mv', a0+(a1-a0)*i/panes[0], 6.5 if e else bar, (z0+z1)/2, z1-z0, f0, f1, frame, .35)
    for i in range(panes[1]+1): e = i in (0, panes[1]); bx('mh', (a0+a1)/2, a1-a0, z0+(z1-z0)*i/panes[1], 6.5 if e else (4.2 if i == panes[1]/2 else bar), f0, f1, frame, .35)
    if sill: bx('sill', (a0+a1)/2, a1-a0+casing*2.8, z0-1.4, 2.8, at-sg*4.5, f1, frame, .5)
    if glass:
        m = Mat('pane', rough=0.); t = m.t; tr = m.n('ShaderNodeBsdfTransparent', {'Color': (.93,.95,.94)}); g = m.n('ShaderNodeBsdfGlossy', {'Roughness': .02}); fr = m.n('ShaderNodeFresnel', {'IOR': 1.45}); lp = m.n('ShaderNodeLightPath'); k = m.math('MULTIPLY', fr.outputs[0], lp.outputs['Is Camera Ray']); x = m.n('ShaderNodeMixShader', {0: k, 1: tr.outputs[0], 2: g.outputs[0]}); t.links.new(x.outputs[0], m.o.inputs[0]); bx('pane', (a0+a1)/2, a1-a0, (z0+z1)/2, z1-z0, (f0+f1)/2, (f0+f1)/2+.3, m.m, 0)
def sun(az, el, strength, col=(1,.84,.64), angle=.0095):
    """az, el: where the sun IS, degrees, seen from the table"""
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.color = col; l.angle = angle; o = link(bpy.data.objects.new('sun', l)); o.rotation_mode = 'QUATERNION'; point_sun(o, az, el); return o
def point_sun(o, az, el, frame=None):
    a, e = math.radians(az), math.radians(el); q = Vector((-math.cos(e)*math.cos(a), -math.cos(e)*math.sin(a), -math.sin(e))).to_track_quat('-Z', 'Y')
    if o.rotation_quaternion.dot(q) < 0: q.negate()
    o.rotation_quaternion = q
    if frame is not None: key(o, 'rotation_quaternion', frame)
def orbit(t, az, el, d): a, e = math.radians(az), math.radians(el); return (t[0]+d*math.cos(e)*math.cos(a), t[1]+d*math.cos(e)*math.sin(a), t[2]+d*math.sin(e))


