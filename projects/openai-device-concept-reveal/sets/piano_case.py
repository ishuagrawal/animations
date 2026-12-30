"""THE PIANO, everything round the action: black lacquered case, folded lid, keyboard, printed music, metronome, books, the room and its late sun.  Centimetres; Dot stands at the origin (measures: piano_dims.py).

    from piano_case import *
    c = Case(); c.build()                         the whole set except hammers, strings and Dot
    c.press(events, fps, frame_of)                events = [(second, midi note, seconds held, loudness)], the same list the hammers get; frame_of(second) -> frame
    c.sun_to(level, k)                            1 = late afternoon, 0 = the sun is gone and only a dusk blue is left.  k = frame to key, None = only set
    c.inner_to(level, k, ring=None)               the light inside the piano; ring = the glow Dot's light sends down into the opening (1 = her normal light), default = level
    c.front_on(on, k)                             False = the front board, the shelf and the sheet are not seen by the camera (they still shade and mirror): for the macro INSIDE the piano, whose camera stands where the board is
    c.shy()                                       keeps the inner light off Dot; sun_to, inner_to, press, front_on and the start of a render call it by themselves, so make the Dot whenever you like
    c.SHEET_NOTE, c.SHEET_POINT(k)                world points of the fourth melody note and of melody note k (0 = the first).  Also module level: SHEET_NOTE, SHEET_POINT(k), SHEET_N (the way the page faces)
    c.KEY_POINT(m)                                world point on top of key m where a finger would play it
    still(kind, out, scale, spp)                  kind = 'wide' | 'one' | 'sheet' | 'keys' | 'macro' | 'full' ... (views()), several with commas; inside=False leaves the hammers out and saves memory.  From the shell:  ./r.sh sets/piano_case.py -- wide OUT(no extension) .5 48

GRADE.  Sunlit paper lies above the bloom threshold, and the usual bloom of .055 turns the print brown.  Case() therefore puts DOT_BLOOM=.008 into the environment, which post/look.py obeys; post/final6.py has its own bl for piano_a and piano_b.
SHADOWS.  CURTAIN lays the darker tone behind Dot, WINDOW's bars miss Dot, bars 1 and 2 of the music and the keys C5 and C sharp 5, DOOR lays the sun on the floor that the front board mirrors.  In the sun Dot's ring wants a level of about 5 and a lift of about .15 to look switched on and standing.
HOW IT IS BUILT.  The lid is in two leaves on a brass piano hinge.  The front leaf is folded right over and lies on the rear leaf, so Dot stands on polished lacquer at z = 0 and the hinge runs along the front edge at y = -7, over the hammers.
The front board stands at FRONT.  A page that leans back 12 degrees and whose top comes to rest against that board must have its foot 4 cm in front of it: the shelf is that deep and the sheet's foot is at SHEET_FOOT (y = -30.8), not at DESK's y = -27.2, where the board would cut through the paper."""
import sys, os; sys.path[:0] = [p for p in (os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/blender', os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/sets', os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/sets') if p not in sys.path]
from base import *
from piano_dims import *
import piano_dims as PD, piano_score as SC, subprocess
_L = {}; exec(SC.LAYOUT, _L)
FLOOR, CEIL = -118., 216.; WALL = 27.; XL, XR, YF = -150., 200., -300.          # the room
TW = 2.6; YB = 19.5; LX0, LX1 = X0-TW-1.3, X1+TW+1.3                            # side walls, back of the case, ends of the lid

# ================================================================== small tools
def prism(name, P, axis, a0, a1, mat, bev=0., seg=3, c=None, only=None, w=100):
    """an outline pushed along an axis. P: [(u, v)] = the two other axes in order x, y, z; bev rounds every edge (or only those for which only(edge) is true)"""
    bm = bmesh.new(); i = 'XYZ'.index(axis); o = [q for q in range(3) if q != i]
    def pt(u, v, a): p = [0., 0., 0.]; p[o[0]], p[o[1]], p[i] = u, v, a; return p
    A = [bm.verts.new(pt(u, v, a0)) for u, v in P]; B = [bm.verts.new(pt(u, v, a1)) for u, v in P]; n = len(P); bm.faces.new(A); bm.faces.new(B[::-1]); [bm.faces.new((A[k], B[k], B[(k+1) % n], A[(k+1) % n])) for k in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bev: bm.edges.ensure_lookup_table(); E = [e for e in bm.edges if (only is None or only(e)) and e.calc_face_angle(0) > .3]; bmesh.ops.bevel(bm, geom=E, offset=bev, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(38)); ob = bpy.data.objects.new(name, me)
    if mat: me.materials.append(mat)
    return true(link(ob, c), w)
def slab(name, x, y, z, mat, r=.15, seg=4, c=None): return true(rbox(name, (x[1]-x[0], y[1]-y[0], z[1]-z[0]), r, mat, c, seg, ((x[0]+x[1])/2, (y[0]+y[1])/2, (z[0]+z[1])/2)))
def true(o, w=100): o.data['true'] = w; return o                # marks a hard-edged mesh for true_faces(); w = 50 for shapes that also have a curved face
def true_faces():
    """polished faces are dead flat: the shading normal bends only inside the bevels (face-area weighted normals, baked into the shared meshes, so every instance has them)"""
    M = [me for me in bpy.data.meshes if me.get('true') and me.users]; T = []
    for me in M:
        o = link(bpy.data.objects.new('tmp', me)); T.append(o)
        if me.shape_keys: continue
        k = o.modifiers.new('n', 'WEIGHTED_NORMAL'); k.mode = 'FACE_AREA'; k.weight = int(me['true']); k.keep_sharp = True
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); N = []
    for o in T: e = o.evaluated_get(dg).data; n = np.empty(len(e.loops)*3, np.float32); e.corner_normals.foreach_get('vector', n); N.append(n.reshape(-1, 3).copy())
    [bpy.data.objects.remove(o) for o in T]
    for me, n in zip(M, N): me.normals_split_custom_set(n.tolist()); me['true'] = 0
def upright(o):
    """turns a mesh so that a timber material whose grain runs along x grows upwards instead; the object looks the same"""
    v = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); o.data.vertices.foreach_set('co', np.stack([v[:, 2], v[:, 1], -v[:, 0]], -1).ravel()); o.data.update(); o.rotation_euler = (0, -math.pi/2, 0); return o
def link_only(light, objs, name, exclude=False):
    """light linking: the lamp lights only these objects, or everything but them"""
    q = bpy.data.collections.new(name); [q.objects.link(o) for o in objs if o.name not in q.objects]; light.light_linking.receiver_collection = q
    if exclude:
        for e in q.collection_objects: e.light_linking.link_state = 'EXCLUDE'
    return q
def rgb(m, img, vec): return m.n('ShaderNodeSeparateColor', {0: m.n('ShaderNodeTexImage', {'Vector': vec}, image=img).outputs[0]}).outputs

# ================================================================== surfaces
PRE = '''
import cv2
def fbm(w, h, s, seed, o=4, p=.5):
    g = np.random.default_rng(seed); a = np.zeros((h, w), np.float32); t = 0
    for i in range(o): k = max(1.01, s/2**i); n = g.random((int(h/k)+4, int(w/k)+4)).astype(np.float32); a += p**i*cv2.resize(n, (int(n.shape[1]*k), int(n.shape[0]*k)), interpolation=cv2.INTER_CUBIC)[:h, :w]; t += p**i
    return a/t
def sst(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def pack(*L): return Image.fromarray((np.clip(np.stack(L, -1), 0, 1)*255).astype(np.uint8))
'''
POLISH_CODE = PRE+'''
# 24 x 24 cm of polished lacquer that repeats. R: hairlines left by polishing in circles, G: dust and lint, B: clouds of wiping
g = np.random.default_rng(3); L = np.zeros((H, W), np.float32); px = W/24.
def arc(img, x, y, R, a0, da, v, th=1):
    t = np.linspace(a0, a0+da, 14); P = np.stack([x+R*np.cos(t), y+R*np.sin(t)], -1)
    for ox in (0, -W, W):
        for oy in (0, -H, H):
            Q = P+[ox, oy]
            if Q[:, 0].max() < 0 or Q[:, 0].min() > W or Q[:, 1].max() < 0 or Q[:, 1].min() > H: continue
            for q in range(13): cv2.line(img, tuple(int(c*16) for c in Q[q]), tuple(int(c*16) for c in Q[q+1]), float(v*np.sin(np.pi*(q+.5)/13)**.5), th, cv2.LINE_AA, 4)
for _ in range(5200): R = g.uniform(2.5, 9.)*px; l = g.uniform(.5, 4.)*px; arc(L, g.uniform(0, W), g.uniform(0, H), R, g.uniform(0, 6.3), l/R, .12+.6*g.random()**3)
for _ in range(60): R = g.uniform(12., 60.)*px; l = g.uniform(.6, 5.)*px; arc(L, g.uniform(0, W), g.uniform(0, H), R, g.uniform(0, 6.3), l/R, .5+.5*g.random())
D_ = np.zeros((H, W), np.float32)
for _ in range(2600): r_ = .0045+.011*g.random()**4; cv2.ellipse(D_, (int(g.uniform(0, W)*16), int(g.uniform(0, H)*16)), (max(8, int(r_*px*16)), max(8, int(r_*px*g.uniform(.5, 1.)*16))), g.uniform(0, 180), 0, 360, float(g.uniform(.35, 1.)), -1, cv2.LINE_AA, 4)
for _ in range(34): R = g.uniform(.10, .5)*px; arc(D_, g.uniform(0, W), g.uniform(0, H), R, g.uniform(0, 6.3), g.uniform(.6, 2.6), g.uniform(.4, .8))
im = pack(L, D_, fbm(W, H, 420, 6, 5, .6))
'''
PRINTS_CODE = PRE+'''
# finger marks where a hand takes hold of the edge of the lid: 36 cm wide, 10 cm deep, lower edge = the edge. R: grease
g = np.random.default_rng(12); px = W/36.; A = np.zeros((H, W), np.float32); Y, X = np.mgrid[0:H, 0:W].astype(np.float32); warp = fbm(W, H, .5*px, 4, 3); wear = fbm(W, H, .22*px, 5, 4, .6); fine = fbm(W, H, .03*px, 8, 2)
def tip(cx, cy, rot, s=1., k=1., drag=0.):
    x0, x1, y0, y1 = [int(v) for v in ((cx-1.4)*px, (cx+1.4)*px, H-(cy+1.7)*px, H-(cy-1.7)*px)]; x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(W, x1), min(H, y1)
    if x1 <= x0 or y1 <= y0: return
    dx, dy = X[y0:y1, x0:x1]/px-cx, (H-Y[y0:y1, x0:x1])/px-cy; u, v = dx*np.cos(rot)+dy*np.sin(rot), -dx*np.sin(rot)+dy*np.cos(rot); d = np.hypot(u/(.72*s), v/(1.02*s)); w = warp[y0:y1, x0:x1]-.5; q = np.hypot(u*1.05+w*.25, (v+.18)*(.72+.12*(v < 0))+w*.35); ridge = .5+.5*np.sin(q/.0235*np.pi+w*5)
    m = sst(1.02, .72, d+.35*(wear[y0:y1, x0:x1]-.5)); a = k*m*(.22+.78*sst(.25, .75, ridge))*(.45+.9*wear[y0:y1, x0:x1])
    if drag: a = a*(1-drag)+drag*k*m*sst(.3, .7, fbm(x1-x0, y1-y0, .1*px, 9))*.7
    A[y0:y1, x0:x1] = np.maximum(A[y0:y1, x0:x1], a)
for cx, cy, rot, s, k, d in ((25.6, 1.15, .25, 1., .75, 0), (27.4, 1.5, .1, 1.02, .8, 0), (29.2, 1.4, -.05, .98, .6, .3), (30.8, .9, -.2, .85, .5, 0), (7.4, .9, .15, 1., .55, .2), (9.3, 1.25, .0, 1.05, .6, 0), (11.1, 1.05, -.1, .95, .4, .5), (31.6, 4.6, .9, 1., .28, .6), (4.2, 5.4, -.7, 1.1, .22, .6)): tip(cx, cy, rot, s, k, d)
im = pack(A, A*0, A*0)
'''
def M_lacquer(name='lacquer', plane='xy', prints=None, dust=1., swirl=1., depth=1.):
    """black polyester, polished: a dark body under a clear coat.  plane = the two object axes the polishing marks lie in; prints = (x0, y0) corner of the finger marks in that plane, 36 x 10 cm"""
    m = Mat(name, base=(.0042, .0040, .0044), rough=.22, spec=.35, coat=1., coat_rough=.018); m.set('Coat IOR', 1.56); o = m.coord('Object'); s = sep(m, o); a, b = s['xyz'.index(plane[0])], s['xyz'.index(plane[1])]
    t = lib('polish', lambda: picture('polish', 3072, 3072, POLISH_CODE, 'Non-Color')); q = rgb(m, t, comb(m, m.math('DIVIDE', a, 24.), m.math('DIVIDE', b, 24.), 0.)); big = m.noise(o, .045, 4, .6); wipe = m.math('ADD', m.math('MULTIPLY', q[2], .5), m.math('MULTIPLY', big, .5))
    up = m.math('GREATER_THAN', sep(m, m.n('ShaderNodeNewGeometry').outputs['Normal'])[2], .8); du = m.math('MULTIPLY', m.math('MULTIPLY', q[1], up), .55*dust)
    r = m.math('ADD', .012, m.math('MULTIPLY', m.ramp(wipe, [(.40, 0), (.72, 1)]), .040)); r = m.math('ADD', r, m.math('MULTIPLY', q[0], .035*swirl)); c = m.mix(du, (.0042, .0040, .0044), (.34, .31, .27))
    if prints:
        g = rgb(m, lib('prints', lambda: picture('prints', 4320, 1200, PRINTS_CODE, 'Non-Color')), comb(m, m.math('DIVIDE', m.math('SUBTRACT', a, prints[0]), 36.), m.math('DIVIDE', m.math('SUBTRACT', b, prints[1]), 10.), 0.)); m.t.nodes[-1]
        for n in m.t.nodes:
            if n.type == 'TEX_IMAGE' and n.image.name == 'prints': n.extension = 'CLIP'
        k = m.math('MULTIPLY', g[0], up); r = m.math('ADD', r, m.math('MULTIPLY', k, .17)); c = m.mix(m.math('MULTIPLY', k, .034), c, (.55, .52, .48))
    m.to('base', c); m.t.links.new(m.math('ADD', r, m.math('MULTIPLY', du, .5)), m.b.inputs['Coat Roughness']); m.t.links.new(m.math('SUBTRACT', 1., m.math('MULTIPLY', du, .9)), m.b.inputs['Coat Weight'])
    peel = m.noise(o, .16, 2, .5); h1 = m.bump(peel, .10, .012); m.t.links.new(m.bump(q[0], .10*swirl, .0012, h1), m.b.inputs['Coat Normal']); m.to('Normal', h1); return m.m
def lacquer(plane='xy'): return lib('lac'+plane, lambda: M_lacquer('lacquer_'+plane, plane))
def M_ivory(name='keywhite'):
    """cast acrylic, a little warm, a little see-through at the edges: polished like a dark mirror towards the fallboard, rubbed duller where the fingers land, in the front third"""
    m = Mat(name, rough=.09, spec=.5, sss=.10, sss_scale=.10, coat=.55, coat_rough=.045); m.set('sss_r', (1., .82, .55)); m.set('Coat IOR', 1.5); o = m.coord('Object'); rn = m.n('ShaderNodeObjectInfo').outputs['Random']; s = sep(m, o); so = m.n('ShaderNodeVectorMath', {0: o, 1: comb(m, m.math('MULTIPLY', rn, 97.), m.math('MULTIPLY', rn, 31.), 0.)}, operation='ADD').outputs[0]; cl = m.noise(so, .5, 4, .6)
    c = m.mix(m.math('ADD', m.math('MULTIPLY', rn, .45), m.math('MULTIPLY', cl, .45)), (.850, .822, .748), (.812, .770, .672)); fine = m.noise(m.mapping(so, (9., .8, 9.)), 2.2, 3, .6)
    # the worn place: an uneven oval a hand's breadth from the player's edge; its size and strength differ from key to key
    u, v = m.math('DIVIDE', s[0], .95), m.math('DIVIDE', m.math('ADD', s[1], m.math('MULTIPLY_ADD', rn, 1.4, 20.2)), 2.5); d = m.math('ADD', m.math('SQRT', m.math('ADD', m.math('MULTIPLY', u, u), m.math('MULTIPLY', v, v))), m.math('MULTIPLY', m.math('SUBTRACT', m.noise(so, 1.1, 4, .65), .5), .9)); w = m.math('MULTIPLY', m.ramp(d, [(.35, 1), (1.15, 0)]), m.math('MULTIPLY_ADD', rn, .6, .4))
    g = m.noise(so, 3.4, 5, .72, .6); r = m.math('ADD', .060, m.math('MULTIPLY', g, .055)); r = m.math('ADD', r, m.math('MULTIPLY', w, .13)); m.to('base', c).to('rough', m.math('ADD', r, m.math('MULTIPLY', m.math('SUBTRACT', fine, .5), .04))); m.t.links.new(m.math('ADD', m.math('MULTIPLY', w, .15), m.math('MULTIPLY_ADD', g, .05, .012)), m.b.inputs['Coat Roughness']); m.to('Normal', m.bump(m.math('ADD', m.math('MULTIPLY', fine, .3), m.noise(o, .8, 2)), .05, .008)); return m.m
def M_ebony(name='keyblack'):
    """blackened wood under a thin satin finish; the grain is there only where light runs along it"""
    m = Mat(name, base=(.010, .0092, .0088), rough=.22, spec=.42); o = m.coord('Object'); rn = m.n('ShaderNodeObjectInfo').outputs['Random']; so = m.n('ShaderNodeVectorMath', {0: m.mapping(o, (16., .55, 16.)), 1: comb(m, m.math('MULTIPLY', rn, 57.), 0., 0.)}, operation='ADD').outputs[0]; f = m.noise(so, 1.6, 4, .62); s = sep(m, o); top = m.math('GREATER_THAN', sep(m, m.n('ShaderNodeNewGeometry').outputs['Normal'])[2], .75)
    m.to('base', m.mix(m.ramp(f, [(.35, 0), (.7, 1)]), (.0050, .0046, .0046), (.0100, .0084, .0078))); r = m.math('ADD', .205, m.math('MULTIPLY', m.noise(o, .9, 3, .6), .035)); r = m.math('ADD', r, m.math('MULTIPLY', m.math('MULTIPLY', m.math('SUBTRACT', f, .5), top), .10)); m.to('rough', r); m.to('Normal', m.bump(m.math('MULTIPLY', f, m.math('MULTIPLY_ADD', top, .8, .2)), .10, .006)); return m.m
def M_felt(name, col):
    m = Mat(name, rough=.95, sheen=.7, sheen_rough=.4, spec=.1); o = m.coord('Object'); a = m.noise(o, 7., 5, .75, .8); b = m.noise(o, 38., 3, .7, 1.2); m.to('base', m.mix(m.math('ADD', m.math('MULTIPLY', a, .5), m.math('MULTIPLY', b, .4)), tuple(q*1.3 for q in col), tuple(q*.45 for q in col))); m.to('Normal', m.bump(m.math('ADD', a, b), .9, .03)); return m.m
def spruce(axis=0): return lib(f'spruce{axis}', lambda: M_timber(f'spruce{axis}', (.60, .43, .245), (.40, .245, .115), 11., axis, .22, .52, 0., .5, 3.))
def brass(): return lib('brass', lambda: M_metal('brass', (.80, .555, .235), .20, .5, 'X', .30, (.40, .22, .085)))

# ================================================================== the case
def hinge(c):
    """a continuous brass piano hinge at the fold: 3.6 mm knuckles on a steel pin, a thin leaf going in between the two halves of the lid"""
    n, L, r = 40, 1.30, .185; m = brass(); K = lathe('knuckle', fillet([(.05, 0), (r, 0), (r, L-.045), (.05, L-.045)], [0, .022, .022, 0], 3), m, 20, c); K.rotation_euler = (0, math.pi/2, 0); d = K.data; x0 = LX0+.6; k = int((LX1-LX0-1.2)/L); K.location = (x0, LID_FRONT-.05, -1.)
    for i in range(1, k): o = inst('knuckle', d, c, (x0+i*L, LID_FRONT-.05, -1.), (0, math.pi/2, 0))
    q = tube([(x0-.1, LID_FRONT-.05, -1.), (x0+k*L+.05, LID_FRONT-.05, -1.)], .06, 10); mesh('hpin', q[0], q[1], M_metal('hpin', (.5, .5, .5), .3), True, c)
    for z in (-.965, -1.035): slab('hleaf', (x0, x0+k*L), (LID_FRONT-.02, LID_FRONT+1.2), (z-.02, z+.02), m, 0, 1, c)
def case(s):
    c = coll('case'); L, V, E = lib('lactop', lambda: M_lacquer('lacquer_lid', 'xy', (-16.-(LX0+LX1)/2, LID_FRONT+.05-(LID_FRONT+12.7)/2))), lacquer('xz'), lacquer('yz'); H = lacquer('xy'); W = spruce(0); fr = s.front
    # the lid, folded: the front leaf (z -1 .. 0) lies on the rear leaf (z -2 .. -1)
    f = slab('lid_a', (LX0, LX1), (LID_FRONT, 12.7), (-.985, 0.), L, .30, 6, c); g = slab('lid_b', (LX0, LX1), (LID_FRONT, YB+1.), (-2., -1.015), H, .30, 6, c); hinge(c); s.top = f
    # sides: a tall cheek, and below it the arm that carries the keyboard
    for x, sg in ((X0, -1), (X1, 1)):
        a, b = sorted((x, x+sg*TW)); cv = [(-26.6-7.5*math.sin(t)**1.2, -36.5-5.7*(1-math.cos(t))) for t in np.linspace(0, math.pi/2, 14)]
        P = [(YB, -2.03), (-26.6, -2.03)]+cv+[(-47.2, -42.4), (-49., -43.6), (-49.2, -46.), (-49., -57.), (-47.6, -58.6), (-30.5, -58.6), (-30.5, FLOOR+3), (YB, FLOOR+3)]; prism('side', P, 'X', a, b, E, .22, 4, c, None, 50)
        # bare wood inside, from a hand below the edge: beech veneer, the lacquer ends in a soft line
        q = x+(.012 if sg < 0 else -.012); w = prism('sidein', [(YB-.5, -4.2), (FRONT+.1, -4.2), (FRONT+.1, -57.), (YB-.5, -57.)], 'X', *sorted((x, q)), lib('beech', lambda: M_timber('beech', (.62, .43, .26), (.42, .255, .135), 14., 1, .26, .50, 0., .5, 5.)), 0, 1, c); x_ = x-sg*1.1; slab('rail', sorted((x, x_-sg*.9)), (FRONT+.3, FRONT+2.4), (-46., -7.), W, .1, 2, c)
    slab('back', (X0, X1), (YB-1.2, YB), (FLOOR+4, -2.05), spruce(0), .1, 2, c)
    # the front board: lacquer outside and round the edge, bare spruce within
    fr += [slab('frontb', (X0+.10, X1-.10), (FRONT-2., FRONT-.12), (-24.2, -1.5), V, .24, 6, c), slab('frontin', (X0+.9, X1-.9), (FRONT-.3, FRONT), (-23.4, -2.6), W, .08, 2, c)]
    for x in (X0+14, X1-14): b = slab('batten', (x-2.6, x+2.6), (FRONT-.05, FRONT+1.1), (-23., -4.), spruce(0), .15, 2, c); fr.append(b)
    # the shelf the music stands on, with a lip, and the fallboard folded up under it
    yb = FRONT-2.; P = [(yb+.6, -22.), (-32.05, -22.), (-32.20, -21.86), (-32.35, -21.62), (-32.75, -21.60), (-33.05, -21.95), (-33.15, -22.6), (-32.95, -23.4), (-32.3, -23.85), (yb+.6, -23.9)]; fr.append(prism('shelf', P, 'X', X0+.12, X1-.12, H, .07, 3, c))
    P = [(-30.05, -44.9), (-29.55, -40.), (-29.15, -34.), (-29.05, -28.6), (-29.5, -27.6), (-30.5, -27.3), (-31.0, -26.75), (-31.0, -25.9), (-30.4, -25.45), (-28.4, -25.4), (-27.4, -26.4), (-27.45, -34.), (-27.9, -40.), (-28.4, -44.9)]; P = [tuple(p) for p in catmull(np.array(P[:4]), 5)]+P[4:]; s.fall = prism('fallboard', P, 'X', X0+.3, X1-.3, V, .12, 3, c, None, 50)
    q = lathe('lock', fillet([(0, 0), (.62, 0), (.62, .05), (.55, .08), (0, .08)], .02, 3), brass(), 48, c); q.location = ((X0+X1)/2, -29.16, -30.2); q.rotation_euler = (math.radians(90), 0, 0); slab('lockslot', ((X0+X1)/2-.05, (X0+X1)/2+.05), (-29.262, -29.2), (-30.45, -29.95), M_black('slot', .6), 0, 1, c)
    slab('fhinge', (X0+1, X1-1), (-30.14, -29.9), (-45.02, -44.86), brass(), .06, 3, c)
    # round the keys
    kl, kr = KX(LO)-16.5/14-.12, KX(HI)+16.5/14+.12
    for a, b in ((X0, kl), (kr, X1)): prism('keyblock', [(-28.4, -44.3), (-43.6, -44.3), (-44.9, -44.9), (-45.4, -46.2), (-45.4, -53.), (-28.4, -53.)], 'X', a+.02, b, H, .16, 4, c)
    prism('keyslip', [(-45.10, -47.25), (-46.9, -47.25), (-47.5, -47.6), (-47.7, -48.4), (-47.7, -53.2), (-45.10, -53.2)], 'X', X0+.02, X1-.02, V, .16, 4, c)
    slab('keybed', (X0, X1), (-47.4, -20.), (-58., -53.), H, .3, 3, c); slab('frontrail', (kl, kr), (-45.0, -42.2), (-53., -50.2), W, .1, 2, c); slab('balrail', (kl, kr), (-24., -20.), (-53., -48.6), W, .1, 2, c); slab('nap', (kl, kr), (-44.9, -42.4), (-50.2, -49.9), M_felt('nap', (.045, .10, .055)), .06, 2, c)
    # the red felt under the fallboard, where the keys go in: cut by hand, not quite straight
    n = 400; x = np.linspace(kl, kr, n); r = np.random.default_rng(2); e = np.interp(x, np.linspace(kl, kr, 60), r.normal(0, .018, 60)); Pf = [(-28.6, .02), (-29.75, .02), (-29.88, .06), (-29.92, .14), (-29.86, .22), (-29.74, .25), (-28.6, .25)]; V_ = np.array([(x[i], y+e[i]*(y < -29), KEY_Z+z+.03) for i in range(n) for y, z in Pf]); mesh('redfelt', V_, grid_faces(n, len(Pf))[:, ::-1], M_felt('redfelt', (.40, .018, .014)), True, c)
    # below: knee board, plinth
    slab('knee', (X0+.1, X1-.1), (-32.5, -30.7), (-107., -58.6), V, .24, 4, c); slab('plinth', (X0+.1, X1-.1), (-33.5, -30.), (FLOOR+3, -107.4), V, .3, 4, c)
    for x in (X0-TW/2, X1+TW/2): slab('leg', (x-TW/2-.2, x+TW/2+.2), (-47.5, -42.), (FLOOR+6, -58.7), E, .4, 4, c); slab('toe', (x-TW/2-.5, x+TW/2+.5), (-51., -20.), (FLOOR+3, FLOOR+8), E, .5, 4, c)
    return c

# ================================================================== the keyboard
PY, PZ = KEY_FRONT+24., KEY_Z-2.1; DIP = math.asin(1./24.); OCT = 16.5; KW = OCT/7; GAP = .052; BH, BC = .52, .60
BLACK = {1: .96, 3: 2.04, 6: 3.93, 8: 5., 10: 6.07}; WHITE = {0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6}
def key_white(name, k, left=True, right=True, mats=None, c=None):
    """one white key, origin on its balance point, the player at -y. k = 0 .. 11; left / right: is there a black key beside it"""
    p = WHITE[k]; cx = (p+.5)*KW; a, b = p*KW-cx+GAP, (p+1)*KW-cx-GAP; nl = [q for q in BLACK.values() if abs(q-p) < .3 and left]; nr = [q for q in BLACK.values() if abs(q-p-1) < .3 and right]; tl = nl[0]*KW+BC-cx if nl else a; tr = nr[0]*KW-BC-cx if nr else b; y0, y1, yn = KEY_FRONT-PY, -26.6-PY, -39.15-PY; top = KEY_Z-PZ
    def outline(d=0., yf=y0):
        rf = .10; P = [(a+d+rf*(1-math.cos(t)), yf+rf*(1-math.sin(t))) for t in np.linspace(0, math.pi/2, 5)]+[(b-d-rf*(1-math.sin(t)), yf+rf*(1-math.cos(t))) for t in np.linspace(0, math.pi/2, 5)]
        P += [(b-d, yn+d), (tr-d, yn+d)] if nr else []; P += [(tr-d, y1), (tl+d, y1)]; P += [(tl+d, yn+d), (a+d, yn+d)] if nl else []; return P
    q = prism(name, outline(), 'Z', top-.24, top, mats[0], .042, 3, None, lambda e: all(v.co.z > top-1e-4 for v in e.verts) or all(v.co.z < top-.2399 and v.co.y < y0+.3 for v in e.verts))
    f = rbox('kf', (b-a-.05, .16, 1.75), .035, mats[0], None, 2, ((a+b)/2, y0+.085+.08, top-.24-.86)); w = prism('kw', outline(.035, y0+.22), 'Z', top-2.1, top-.241, mats[1], .02, 1)
    return true(fuse([q, f, w], name))
def key_black(name, mats, c=None):
    """ebony: sides that lean in, a sloping front, every edge taken off by hand"""
    y0, y1 = -39.-PY, -26.6-PY; z0, z1 = KEY_Z-PZ-1.6, KEY_Z-PZ+1.18; hb, ht = BH, .43; bm = bmesh.new(); zs = KEY_Z-PZ
    V = [bm.verts.new(p) for p in ((-hb, y0, z0), (hb, y0, z0), (hb, y1, z0), (-hb, y1, z0), (-hb, y0, zs+.05), (hb, y0, zs+.05), (hb, y1, zs+.05), (-hb, y1, zs+.05), (-ht, y0+.62, z1-.05), (ht, y0+.62, z1-.05), (ht, y1, z1+.03), (-ht, y1, z1+.03))]
    for f in ((3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 9, 8), (5, 6, 10, 9), (6, 7, 11, 10), (7, 4, 8, 11), (8, 9, 10, 11)): bm.faces.new([V[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); E = [e for e in bm.edges if min(v.co.z for v in e.verts) > zs-.3 and max(v.co.z for v in e.verts) > zs+.6 and e.calc_face_angle(0) > .12]; bmesh.ops.bevel(bm, geom=E, offset=.15, segments=6, profile=.5, affect='EDGES'); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(50)); me.materials.append(mats[2]); return true(link(bpy.data.objects.new(name, me)))
def fuse(obs, name):
    """several objects -> one mesh that keeps their materials"""
    M = []; V, F, I, S = [], [], [], []; n = 0
    for o in obs:
        me = o.data; T = np.array(o.matrix_basis if o.parent is None else o.matrix_world); v = np.array([x.co for x in me.vertices])@T[:3, :3].T+T[:3, 3]; m = me.materials[0]
        if m not in M: M.append(m)
        sh = {e.key for e in me.edges if e.use_edge_sharp}; V.append(v); F += [tuple(i+n for i in p.vertices) for p in me.polygons]; I += [M.index(m)]*len(me.polygons); S += [(a+n, b+n) for a, b in sh]; n += len(v); bpy.data.objects.remove(o)
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in np.vstack(V)], [], F); [me.materials.append(m) for m in M]; me.polygons.foreach_set('material_index', np.array(I, np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); S = {tuple(sorted(q)) for q in S}; me.update(calc_edges=True)
    for e in me.edges: e.use_edge_sharp = tuple(sorted(e.vertices)) in S
    return link(bpy.data.objects.new(name, me))
def keyboard():
    c = coll('keys'); mats = (M_ivory(), spruce(1), M_ebony()); r = np.random.default_rng(8); D, K = {}, {}
    for m in range(LO, HI+1):
        k = m % 12; tag = 'b' if k in BLACK else ('A0' if m == LO else 'C8' if m == HI else k)
        if tag not in D: o = key_black('keyb', mats) if tag == 'b' else key_white(f'key{k}', k, m != LO, m != HI, mats); D[tag] = o.data; bpy.data.objects.remove(o)
        o = inst(f'k{m}', D[tag], c, (KX(m)+float(np.clip(r.normal(0, .011), -.024, .024)), PY, PZ+float(np.clip(r.normal(0, .017), -.034, .034))), (0, r.normal(0, .0030), r.normal(0, .0008))); K[m] = o
    # grey lint in a few of the gaps; it clings to the flank of the key on its left and goes down with it
    dm = Mat('keydust', base=(.50, .47, .42), rough=1., spec=.05, sheen=.4).m; q = np.random.default_rng(4); L, F = [], []; n = 0
    for _ in range(64): y = float(q.choice([-3.6, .4, 4.1]))+q.normal(0, .75); l = .02+.42*q.random()**4; e = np.linspace(-1, 1, 5); w = q.uniform(.003, .007) if l > .12 else q.uniform(.004, .011); v, f, _u = tube(np.stack([q.normal(0, .016)+.010*e*q.normal(), y+e*l/2, q.normal(-.05, .022)+.010*e**2*q.normal()], -1), w*np.sqrt(np.clip(1-e**2, .04, 1)), 5); L.append(v); F.append(f+n); n += len(v)
    d = mesh('lint', np.vstack(L), np.vstack(F), dm, True, c); me = d.data; bpy.data.objects.remove(d)
    for i, (m, y, k) in enumerate(((71, -13.4, .62), (76, -12.8, .85), (64, -13.6, .8), (83, -13.0, .7), (55, -13.2, .9), (88, -13., .8))): o = inst(f'lint{i}', me, c, (KW/2, y, KEY_Z-PZ-.085), (0, 0, math.pi*(i % 2)), (1., k, 1.)); o.parent = K[m]
    return c, K

# ================================================================== the printed music
LEAN = math.radians(12.); SHEET_X = -4.2; SHEET_FOOT = (-30.8, -21.98); PW, PH = SC.PW, SC.PH; _U = np.array([0, math.sin(LEAN), math.cos(LEAN)]); SHEET_N = np.array([0, -math.cos(LEAN), math.sin(LEAN)])
def page_at(q, t):
    """world point of the open sheet: q = cm to the right of the fold, t = cm up from the foot.  The two pages come out of the fold, lie nearly flat, and their free edges have been turned often"""
    q, t = np.broadcast_arrays(np.asarray(q, float), np.asarray(t, float)); a = np.abs(q); e = a/PW; v = t/PH; r = q > 0
    n = .42*(1-np.exp(-a/1.15))-.36*e**2*(.6+.4*v)+.10*np.sin(e*3.6+v*2.2)*e+np.where(r, .50, .16)*np.clip((e-.62)/.38, 0, 1)**2*np.clip((v-.55)/.45, 0, 1)**1.5+np.where(r, .05, .10)*np.clip((e-.7)/.3, 0, 1)**2*(1-v)**2; s = q*(1-.006*np.exp(-a/1.5))
    return np.array([SHEET_X, *SHEET_FOOT])+s[..., None]*np.array([1., 0, 0])+t[..., None]*_U+n[..., None]*SHEET_N
def SHEET_POINT(k): pg, x, y = _L['melody'](k); return page_at(x-PW if pg == 0 else x, PH-y)
SHEET_NOTE = SHEET_POINT(3)
def M_music(name, img, seed=0.):
    """uncoated music paper: cream, fine grain, pressed flat for years and handled at the corners"""
    m = Mat(name, rough=.82, spec=.14); uv = m.coord('UV'); u = sep(m, uv); p = comb(m, m.math('MULTIPLY', u[0], PW), m.math('MULTIPLY', u[1], PH), seed); f1 = m.noise(m.mapping(p, (2.6, 15., 1), (0, 0, .5)), 1.7, 3, .7); f2 = m.noise(m.mapping(p, (15., 2.6, 1), (0, 0, -.4)), 1.7, 3, .7); fib = m.math('MULTIPLY', m.math('ADD', f1, f2), .5); big = m.noise(p, .16, 4, .6); t = m.n('ShaderNodeTexImage', {'Vector': uv}, image=img, interpolation='Cubic').outputs[0]
    ed = m.math('MINIMUM', m.math('MINIMUM', u[0], m.math('SUBTRACT', 1., u[0])), m.math('MINIMUM', u[1], m.math('SUBTRACT', 1., u[1]))); tan = m.math('MULTIPLY', m.ramp(ed, [(0, 1), (.045, .25), (.13, 0)]), m.math('ADD', .35, m.math('MULTIPLY', big, .8)))
    c = m.mix(m.math('MULTIPLY', big, .5), (.725, .700, .632), (.700, .664, .582)); c = m.mix(m.math('MULTIPLY', tan, .45), c, (.66, .555, .40)); c = m.mix(m.math('MULTIPLY', m.ramp(fib, [(.45, 0), (.62, 1)]), .10), c, (.60, .54, .43)); c = m.mix(1., c, t, 'MULTIPLY'); m.to('base', c).to('spec', m.math('MULTIPLY', m.n('ShaderNodeRGBToBW', {0: t}).outputs[0], .14))
    crease = m.noise(m.mapping(p, (.32, .9, 1), (0, 0, .7)), .8, 3, .55); h0 = m.bump(m.math('ADD', m.noise(p, .30, 2), m.math('MULTIPLY', crease, .45)), .85, .17); m.to('Normal', m.bump(fib, .85, .0065, h0)); tr = m.n('ShaderNodeBsdfTranslucent', {'Color': c}); x = m.n('ShaderNodeMixShader', {0: .05, 1: m.b.outputs[0], 2: tr.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def music(s):
    c = coll('music'); out = []
    for pg, (w, h) in enumerate(((3600, 4800), (2700, 3600))):
        a = np.unique(np.r_[np.linspace(0, 2.2, 16), np.linspace(2.2, PW, 34)]); a = a if pg else -a[::-1]; t = np.linspace(0, PH, 56); Q, T = np.meshgrid(a, t, indexing='ij'); U = Q/PW if pg else 1+Q/PW; o = mesh(f'page{pg}', page_at(Q, T).reshape(-1, 3), grid_faces(len(a), 56), M_music(f'music{pg}', picture(f'canon{pg}', w, h, SC.code(pg)), pg*7.), True, c, np.stack([U, T/PH], -1).reshape(-1, 2)); out.append(o)
        k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness = .011; k.offset = 1.
    s.front += out; return out

# ================================================================== on the lid
SCALE_CODE = '''
# the little engraved plate of a metronome
D.rectangle((0, 0, W, H), fill=(214, 196, 150)); n = [40,42,44,46,48,50,52,54,56,58,60,63,66,69,72,76,80,84,88,92,96,100,104,108,112,116,120,126,132,138,144,152,160,168,176,184,192,200,208]; ink = (32, 26, 20)
for i, v in enumerate(n):
    y = 60+(H-120)*(i/(len(n)-1))**.92; L = i % 2 == 0; D.line((W*.06 if L else W*.54, y, W*.46 if L else W*.94, y), fill=ink, width=5); D.text((W*.26 if L else W*.74, y-7), str(v), font=font('serif', 60), fill=ink, anchor='ms')
D.line((W*.5, 30, W*.5, H-30), fill=ink, width=4); D.rectangle((8, 8, W-9, H-9), outline=ink, width=5)
'''
def metronome(loc, rot):
    """a mahogany pyramid with its door taken off; the pendulum is held in its clip, so it is stopped"""
    c = coll('metronome'); g = empty('metronome', c, loc); g.rotation_euler = (0, 0, rot); WD = [M_timber(f'mahog{i}', li, dk, pl, 0, rg, gl, .30, wr, sd) for i, (li, dk, pl, rg, gl, wr, sd) in enumerate((((.158, .066, .031), (.047, .018, .009), 23., .44, .36, 1., 11.), ((.132, .051, .024), (.038, .015, .008), 9., .26, .33, 1.1, 14.), ((.182, .078, .037), (.054, .021, .010), 15., .52, .39, 1., 17.)))]; wd, wt, wh = WD; br = brass(); P = []; Z0, Z1 = 2.1, 20.6; h = lambda z: 4.95+(2.05-4.95)*(z-Z0)/(Z1-Z0)
    def frus(name, z0, z1, x0, x1, y0, y1, bev=.07, mt=None):
        """a block whose faces follow the pyramid: x0(z) .. x1(z), y0(z) .. y1(z)"""
        V = [(f(z), g_(z), z) for z in (z0, z1) for f, g_ in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; bm = bmesh.new(); B = [bm.verts.new(p) for p in V]; [bm.faces.new([B[i] for i in f]) for f in ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=3, profile=.5, affect='EDGES'); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.set_sharp_from_angle(angle=math.radians(35)); me.materials.append(mt or wd); o = true(upright(link(bpy.data.objects.new(name, me), c))); P.append(o); return o
    frus('mbody', Z0, Z1, lambda z: -h(z), lambda z: h(z), lambda z: -h(z)+1.25, lambda z: h(z)); frus('mstl', Z0, Z1, lambda z: -h(z), lambda z: -h(z)+.62, lambda z: -h(z), lambda z: -h(z)+1.3, .07, wt); frus('mstr', Z0, Z1, lambda z: h(z)-.62, lambda z: h(z), lambda z: -h(z), lambda z: -h(z)+1.3, .07, wt); frus('mlow', Z0, 5.0, lambda z: -h(z)+.60, lambda z: h(z)-.60, lambda z: -h(z)+.02, lambda z: -h(z)+1.3)
    for nm, a, z0, z1, b in (('mb1', 11.6, .55, 1.45, .22), ('mb2', 10.7, 1.40, 2.15, .30), ('mcap', 4.75, Z1-.02, Z1+.42, .14), ('mcap2', 3.6, Z1+.38, Z1+.95, .22)): P.append(slab(nm, (-a/2, a/2), (-a/2, a/2), (z0, z1), wh, b, 5, c))
    for x in (-1, 1):
        for y in (-1, 1): P.append(cyl('mfoot', .62, .6, br, c, (x*4.6, y*4.6, 0), .16, 32))
    tilt = math.atan((4.95-2.05)/(Z1-Z0)); yf = lambda z: -h(z)+1.25; img = picture('mscale', 420, 2300, SCALE_CODE); sm = Mat('mscale', rough=.34, metal=.55, spec=.5); sm.to('base', tex(sm, img)); z0, z1 = 6.2, 19.4; V = np.array([(x, yf(z)-.05, z) for x in (-1.15, 1.15) for z in (z0, z1)]); P.append(mesh('mplate', V, np.array([(0, 2, 3, 1)]), sm.m, False, c, np.array([(0, 0), (0, 1), (1, 0), (1, 1)]))); P[-1].modifiers.new('s', 'SOLIDIFY').thickness = .05
    st = M_metal('mrod', (.62, .61, .59), .24, .5, 'Z', .2, (.30, .24, .18)); y = lambda z: yf(z)-.34; V = lambda z0, z1, w0, w1, t: [((sx*(w0 if z == z0 else w1), y(z)+sy*t, z)) for z in (z0, z1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; F = np.array([(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    P.append(mesh('mrod', V(4.2, 20.45, .13, .13, .035), F, st, False, c)); w = mesh('mbob', V(13.1, 14.9, .62, .88, .17), F, br, False, c); b = w.modifiers.new('b', 'BEVEL'); b.width = .06; b.segments = 3; P.append(w); q = lathe('mpin', fillet([(0, 0), (.20, 0), (.20, .12), (0, .16)], .04, 3), st, 24, c); q.location = (0, y(5.9)-.02, 5.9); q.rotation_euler = (math.pi/2, 0, 0); P.append(q); P.append(slab('mclip', (-.42, .42), (y(20.2)-.12, y(20.2)+.5), (20.15, 20.32), br, .04, 2, c))
    # the winding key in its right side
    kx = h(5.2); q = lathe('mkeys', fillet([(0, 0), (.42, 0), (.42, .10), (.20, .16), (.20, 1.0), (0, 1.0)], .03, 3), br, 32, c); q.location = (kx-.03, .4, 5.2); q.rotation_euler = (0, math.pi/2-tilt, 0); P.append(q); q = rbox('mwing', (.18, 1.9, .95), .30, br, c, 4, (kx+1.15, .4, 5.3), (0, -tilt, 0)); P.append(q); [setattr(o, 'parent', g) for o in P]; return g
COVER_CODE = PRE+'''
from PIL import ImageFont
# paper cover of an old volume of studies: a double rule, corner pieces, three lines of type; rubbed and foxed
bg = (181, 160, 124); ink = (44, 34, 28); red = (118, 40, 30); D.rectangle((0, 0, W, H), fill=bg)
for m_, w_ in ((90, 9), (112, 3), (150, 3)): D.rectangle((m_, m_, W-m_, H-m_), outline=ink, width=w_)
for cx in (150, W-150):
    for cy in (150, H-150):
        for k in range(5): D.ellipse((cx-52+k*9, cy-52+k*9, cx+52-k*9, cy+52-k*9), outline=ink, width=3)
cl = lambda n, s: ImageFont.truetype('/System/Library/Fonts/Supplemental/'+n, s); D.text((W/2, H*.24), 'CARL CZERNY', font=cl('SuperClarendon.ttc', 96), fill=ink, anchor='mm'); D.text((W/2, H*.44), 'STUDIES', font=cl('Bodoni 72.ttc', 330), fill=red, anchor='mm'); D.text((W/2, H*.60), 'for the Pianoforte', font=cl('SnellRoundhand.ttc', 130), fill=ink, anchor='mm'); D.line((W*.36, H*.685, W*.64, H*.685), fill=ink, width=5); D.text((W/2, H*.765), 'Op. 299    Book I', font=cl('SuperClarendon.ttc', 72), fill=ink, anchor='mm')
a = np.asarray(im, np.float32)/255; f = fbm(W, H, 420, 3, 6, .62); g_ = fbm(W, H, 14, 6, 3, .6); y, x = np.mgrid[0:H, 0:W]; e = np.minimum(np.minimum(x, W-x), np.minimum(y, H-y))/90.; rub = np.clip((g_-.52)*5, 0, 1)*np.clip((f-.42)*4, 0, 1); a = a*(1-.55*rub[..., None])+np.array([.72, .64, .50])*.55*rub[..., None]; a *= (.80+.38*f)[..., None]; a = a*(1-.35*np.exp(-e*1.4)[..., None]); im = pack(a[..., 0], a[..., 1]*.99, a[..., 2]*.96)
'''
def old_book(c, g, z, w, d, t, col, ink, title, seed, dx=0., rot=0., paper=False, worn=.8, face='Supplemental/Didot.ttc', turned=False, label=False, gape=.012):
    """a music volume lying down: boards that overhang, corners rounded and softened by use, a rounded spine, a block of real leaves; its top cover no longer lies quite flat.  turned = its page edges face us instead of its spine; face = the type on its spine; label = a plain cloth back with a worn paper label"""
    r = np.random.default_rng(seed); e = empty('bk', c, (dx, r.normal(0, .2), z), g); e.rotation_euler = (0, 0, rot+(math.pi if turned else 0.)); th = .17; bm = Mat(f'bboard{seed}', rough=.72, sheen=.15); o = bm.coord('Object'); wv = bm.math('MULTIPLY', bm.math('ADD', bm.math('SINE', bm.math('MULTIPLY', sep(bm, o)[0], 95.)), bm.math('SINE', bm.math('MULTIPLY', sep(bm, o)[1], 95.))), .25); n = bm.noise(o, .5, 5, .65)
    s_ = sep(bm, o); cn = bm.math('SQRT', bm.math('ADD', bm.math('POWER', bm.math('SUBTRACT', bm.math('ABSOLUTE', s_[0]), w/2), 2.), bm.math('POWER', bm.math('SUBTRACT', bm.math('ABSOLUTE', s_[1]), d/2), 2.))); rub = bm.math('MULTIPLY', bm.ramp(bm.math('ADD', bm.math('DIVIDE', cn, 3.2), bm.math('MULTIPLY', bm.math('SUBTRACT', bm.noise(o, 1.8, 5, .7), .5), .8)), [(.10, 1), (.55, 0)]), .75)
    edge_wear(bm, bm.mix(rub, bm.mix(bm.math('MULTIPLY', n, .55), col, tuple(q*.62 for q in col)), tuple(min(1, q*1.5+.13) for q in col)), tuple(min(1, q*1.35+.10) for q in col), .09, worn); bm.to('Normal', bm.bump(bm.noise(o, 9., 3) if paper else bm.math('ADD', wv, bm.noise(o, 5., 3)), .30, .010))
    def leaf_(seed_, gp, ins=0.):
        """a cover as a grid: corners rounded and bumped, the free edge standing up by gp, the two free corners curling a little"""
        q = np.random.default_rng(seed_); R4 = {(sx, sy): (q.uniform(.30, .62) if sy > 0 else .10) for sy in (1, -1) for sx in (1, -1)}; k = q.normal(0, .5); g_ = lambda n: np.sort(np.r_[np.linspace(-1, 1, n), -1+np.array([.008, .018, .030, .045]), 1-np.array([.008, .018, .030, .045])]); U, W_ = np.meshgrid(g_(23), g_(17), indexing='ij'); x, y = U*(w/2-ins), W_*(d/2-ins)
        for (sx, sy), R in R4.items(): cx, cy = sx*(w/2-ins-R), sy*(d/2-ins-R); on = (sx*(x-cx) > 0) & (sy*(y-cy) > 0); h = np.hypot(x-cx, y-cy); f = np.where(on & (h > R), R/np.maximum(h, 1e-6), 1.); x, y = cx+(x-cx)*f, cy+(y-cy)*f
        f = np.clip((y+d/2)/d, 0, 1); cr = np.maximum(0, np.abs(x)/(w/2)*.6+f*.6-.95); return U.shape, x, y, gp*d*f**1.3+(cr**2*.75*(1+np.sign(x)*k) if gp else 0*x), np.stack([(U+1)/2, (W_+1)/2], -1).reshape(-1, 2)
    def board_(nm, z0, seed_, gp=0.):
        (n0, n1), x, y, h, _ = leaf_(seed_, gp); N = n0*n1; V = np.concatenate([np.stack([x, y, z0+h], -1).reshape(-1, 3), np.stack([x, y, z0+th+h], -1).reshape(-1, 3)]); G = grid_faces(n0, n1); I = np.arange(N).reshape(n0, n1); e = np.r_[I[:, 0], I[-1, 1:], I[-2::-1, -1], I[0, -2:0:-1]]; e2 = np.roll(e, -1); o_ = mesh(nm, V, np.concatenate([G[:, ::-1], G+N, np.stack([e, e2, e2+N, e+N], -1)]), bm.m, True, c); o_.data.set_sharp_from_angle(angle=math.radians(50)); k = o_.modifiers.new('b', 'BEVEL'); k.width = .045; k.segments = 3; k.limit_method = 'ANGLE'; k.angle_limit = math.radians(50); k.harden_normals = True; return o_
    parts = [board_('b1', 0., seed+50), board_('b2', t-th, seed+60, gape)]
    k_, b_ = (tuple(int(255*q**(1/2.2)) for q in v) for v in (ink, col)); hp = max(48, int(2400*t/w)); F_ = '/System/Library/Fonts/'
    if label: code = PRE+'from PIL import ImageFont\n'+f"D.rectangle((0, 0, W, H), fill={b_})\nx0, x1, y0, y1 = int(W*.30), int(W*.70), int(H*.17), int(H*.85); q = np.random.default_rng({seed}); top = [(x, y0+q.normal(0, 2.4)) for x in range(x0, x1, 14)]; bot = [(x, y1+q.normal(0, 2.4)) for x in range(x1, x0, -14)]; D.polygon(top+[(x1+3, y0+30), (x1-9, y1-34)]+bot+[(x0-3, y1-22), (x0+7, y0+26)], fill=(206, 188, 150)); D.rectangle((x0+20, y0+13, x1-22, y1-14), outline=(120, 60, 44), width=3)\nD.text((W/2, (y0+y1)/2+2), {title!r}, font=ImageFont.truetype({F_+face!r}, {int(hp*.33)}), fill=(52, 42, 38), anchor='mm')\na = np.asarray(im, np.float32); f = fbm(W, H, 60, {seed}, 5, .7); s_ = fbm(W, H, 260, {seed+1}, 4, .6); lab = np.zeros((H, W), np.float32); lab[y0:y1, x0:x1] = 1; t_ = np.clip((f-.56)*9, 0, 1)[..., None]*lab[..., None]*.7; a = a*(1-t_)+np.array((150, 118, 78), np.float32)*t_; a *= (.80+.36*s_)[..., None]; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))"
    else: code = PRE+'from PIL import ImageFont\n'+f"D.rectangle((0, 0, W, H), fill={b_})\nD.text((W/2, H*.52), {title!r}, font=ImageFont.truetype({F_+face!r}, {int(hp*.50)}), fill={k_}, anchor='mm')\nfor x in (.045, .06, .94, .955): D.line((W*x, 0, W*x, H), fill={k_}, width=5)\na = np.asarray(im, np.float32); f = fbm(W, H, 90, {seed}, 5, .7); q = np.clip((f-.50)*4, 0, 1)[..., None]*.55; g_ = np.array({b_}, np.float32); a = a*(1-q)+(g_*1.12+8)*q; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))"
    sm = Mat(f'bspine{seed}', rough=.66); sm.to('base', tex(sm, picture(f'spine{seed}', 2400, hp, code))).to('Normal', sm.bump(sm.noise(sm.coord('Object'), 9, 3), .3, .012)); a = np.linspace(-1, 1, 15); V = np.array([(x, -d/2-.30*(1-q*q)**.8+.02, t/2+q*t/2*.995) for q in a for x in (-w/2, w/2)]); o_ = mesh('bsp', V, grid_faces(15, 2)[:, ::-1], sm.m, True, c, np.array([(u, (q+1)/2) for q in a for u in (0, 1)])); o_.modifiers.new('s', 'SOLIDIFY').thickness = .10; parts.append(o_)
    # the leaves: every sheet a step of its own at the three open sides, in gatherings that have shifted against each other
    pg = Mat(f'bpages{seed}', rough=.95); po = sep(pg, pg.coord('Object')); ln = pg.noise(comb(pg, pg.math('MULTIPLY', po[0], .25), pg.math('MULTIPLY', po[1], .25), pg.math('MULTIPLY', po[2], 42.)), 1., 3, .7); fx = pg.noise(pg.coord('Object'), .5, 4, .6); pg.to('base', pg.mix(pg.math('MULTIPLY', fx, .5), pg.mix(ln, (.70, .60, .43), (.46, .36, .22)), (.40, .29, .17))).to('Normal', pg.bump(ln, .8, .025)); m_ = max(30, int((t-2*th)/.026)); zz = np.repeat(np.linspace(th+.004, t-th-.004, m_+1), 2)[1:-1]; q = np.repeat(np.stack([np.cumsum(r.normal(0, .010, m_))*.4+r.normal(0, .016, m_)+np.repeat(r.normal(0, .030, m_//8+1), 8)[:m_] for _ in range(4)], -1), 2, 0); q = np.clip(q, -.11, .11)
    nx = 26; X = np.linspace(-1, 1, nx); sag = lambda x: 0*x; V, F, k0 = [], [], 0
    for i, z_ in enumerate(zz):
        x0, x1 = -w/2+.30+q[i, 0], w/2-.30+q[i, 1]; lift = gape*.55*d*(z_-th)/(t-2*th); V += [(x, d/2-.32+q[i, 2]+.014*math.sin(x*1.7+i//2*.9), z_+lift) for x in np.linspace(x0, x1, nx)]+[(x1, -d/2+.05, z_), (x0, -d/2+.05, z_)]
    k_n = nx+2; F = [(i*k_n+j, i*k_n+(j+1) % k_n, (i+1)*k_n+(j+1) % k_n, (i+1)*k_n+j) for i in range(len(zz)-1) for j in range(k_n)]; parts.append(mesh('bpg', np.array(V), np.array(F), pg.m, False, c))
    if paper:                                                   # its printed front cover
        cm = Mat(f'bcover{seed}', rough=.74, spec=.25); cv = tex(cm, picture(f'cover{seed}', 2260, 1640, COVER_CODE)); cm.to('base', cv).to('Normal', cm.bump(cm.noise(cm.coord('Object'), 6., 4, .7), .30, .012)); nn, x, y, h, uv = leaf_(seed+60, gape, .07); parts.append(mesh('bcov', np.stack([x, y, t+.005+h], -1).reshape(-1, 3), grid_faces(*nn), cm.m, True, c, uv))
    [setattr(q, 'parent', e) for q in parts]; return t+gape*d*.35
def books(loc, rot):
    """bottom: a plain cloth volume with a worn paper label; on it one lying the other way round, page edges to us; on top a volume of studies in its printed paper cover"""
    c = coll('books'); g = empty('books', c, loc); g.rotation_euler = (0, 0, rot); z = 0.
    z += old_book(c, g, z+.01, 24.6, 17.6, 2.05, (.105, .022, .020), (.55, .40, .18), 'Sonatas  II', 20, 0., 0., False, .8, 'Supplemental/AmericanTypewriter.ttc', False, True, .006)
    z += old_book(c, g, z+.01, 24.0, 17.0, 1.65, (.045, .070, .052), (.52, .42, .22), 'CLEMENTI', 21, .4, .045, False, .8, 'Supplemental/Didot.ttc', True, False, .010)
    z += old_book(c, g, z+.01, 22.6, 16.4, 1.05, (.46, .36, .22), (.10, .07, .05), 'Czerny   Studies   Op. 299', 22, -.7, -.075, True, .8, 'Supplemental/SuperClarendon.ttc', False, False, .014)
    return g, z

# ================================================================== the room
PAINT_CODE = PRE+'''
# a quiet painting: evening over flat water, laid on with a wide brush
y = np.linspace(0, 1, H, dtype=np.float32)[:, None]*np.ones((1, W), np.float32); x = np.linspace(0, 1, W, dtype=np.float32)[None]*np.ones((H, 1), np.float32); n = fbm(W, H, 260, 1, 5, .55); st = cv2.resize(fbm(W//14, H, 9, 2, 4, .6), (W, H), interpolation=cv2.INTER_CUBIC); st2 = cv2.resize(fbm(W//30, H, 24, 3, 3, .6), (W, H), interpolation=cv2.INTER_CUBIC); hz = .56+.012*(fbm(W, 1, 300, 5)[0]-.5)
def mix(a, b, t): return a*(1-t[..., None])+b*t[..., None]
c = lambda *v: np.array(v, np.float32); sky = mix(mix(c(.46, .52, .54), c(.72, .68, .58), sst(.0, .42, y+.25*(n-.5))), c(.83, .66, .46), sst(.36, .56, y+.10*(st2-.5))); sea = mix(mix(c(.62, .55, .44), c(.36, .41, .41), sst(.56, .74, y+.14*(st-.5))), c(.20, .25, .26), sst(.72, 1.02, y+.12*(st2-.5))); a = np.where((y < hz)[..., None], sky, sea); land = sst(.012, .0, np.abs(y-hz+.014*np.clip(np.sin(x*5+1)+.4*np.sin(x*13), 0, 2))-.008)*sst(.95, .5, x); a = mix(a, c(.22, .25, .25), land*.85); a *= (1+.16*(st-.5)+.10*(fbm(W, H, 7, 9, 3)-.5))[..., None]; im = pack(a[..., 0], a[..., 1], a[..., 2])
'''
def room_(s):
    c = coll('room'); wall = M_wall('pwall', (.455, .455, .385), .88); trim = M_paint('ptrim', (.66, .63, .55), .40)
    # painted plaster: roller stipple and an old filled crack under the paint
    m = Mat('pwall2', rough=.72, spec=.3); o = m.coord('Object'); a = m.noise(o, .018, 4, .6); b = m.noise(o, .22, 5, .6); st = m.noise(o, 2.6, 4, .62); m.to('base', m.mix(m.ramp(a, [(.3, 0), (.7, 1)]), (.400, .405, .335), (.460, .460, .388))).to('Normal', m.bump(st, .22, .05, m.bump(b, .30, .5))).to('rough', m.math('MULTIPLY_ADD', b, .2, .60)); rbox('wallb', (XR-XL+40, 8, CEIL-FLOOR+20), 0, m.m, c, 1, ((XL+XR)/2, WALL+4, (CEIL+FLOOR)/2)); slab('skirt', (XL, XR), (WALL-1.6, WALL), (FLOOR, FLOOR+14), trim, .4, 3, c)
    fl = M_timber('pfloor', (.235, .135, .072), (.090, .045, .022), 11., 0, .4, .30, .15, 1., 5.); rbox('floor', (XR-XL+40, WALL-YF+40, 4), 0, fl, c, 1, ((XL+XR)/2, (WALL+YF)/2, FLOOR-2)); rbox('ceil', (XR-XL+60, WALL-YF+60, 6), 0, M_wall('pceil', (.66, .64, .58)), c, 1, ((XL+XR)/2, (WALL+YF)/2, CEIL+3)); rbox('right', (8, WALL-YF+40, CEIL-FLOOR), 0, wall, c, 1, (XR+4, (WALL+YF)/2, (CEIL+FLOOR)/2))
    window(c, 'x', XL, WINDOW[0], WINDOW[1], wall, trim, (3, 5), 13., 2.6, 8., (-220, WALL+8, FLOOR, CEIL)); window(c, 'x', XL, (-291, -229), (-39, 105), wall, trim, (2, 3), 13., 2.6, 6., (YF-8, -220, FLOOR, CEIL)); window(c, 'y', YF, DOOR[0], DOOR[1], wall, trim, (4, 5), 13., 2.6, 8., (XL-8, XR+8, FLOOR, CEIL), False)
    # a linen curtain gathered at the window: its shadow falls on the lid and the wall right behind Dot, so the light knit stands before a darker tone
    y0, y1 = CURTAIN; u = np.linspace(0, 1, 260); z = np.linspace(-108., 206., 40); U, Z = np.meshgrid(u, z, indexing='ij'); g = np.random.default_rng(6); ph = g.uniform(0, 6.3, 4); wv = np.sin(U*TAU*8.5+.6*np.sin(U*9+ph[0])+Z*.006)*3.1+np.sin(U*TAU*17+ph[1]+Z*.011)*.7; cv = mesh('curtain', np.stack([XL+9+wv, y0+(y1-y0)*U+np.sin(Z*.013+ph[2])*.5, Z], -1).reshape(-1, 3), grid_faces(260, 40), M_cloth('curtain', (.62, .56, .46), .12, None, .10), True, c, np.stack([U*90, Z], -1).reshape(-1, 2)); q = tube([(XL+9, -216, 207), (XL+9, -52, 207)], 1.1, 16); mesh('crod', q[0], q[1], brass(), True, c)
    # a rug: never in the picture, but the polished front board shows them
    rg = M_cloth('rug', (.66, .60, .50), .42, ((.24, .13, .09), 1.6, 30.)); mesh('rug', np.array([(-112, -252, FLOOR+.6), (108, -252, FLOOR+.6), (108, -104, FLOOR+.6), (-112, -104, FLOOR+.6)]), np.array([(0, 1, 2, 3)]), rg, False, c, np.array([(0, 0), (220, 0), (220, 148), (0, 148)]))
    # the piano bench, pushed back a little: tan leather on black legs
    lt = Mat('leather', rough=.42, spec=.4); lo = lt.coord('Object'); ln = lt.noise(lo, 2.6, 5, .7); lt.to('base', lt.mix(ln, (.36, .175, .080), (.22, .098, .043))).to('Normal', lt.bump(ln, .35, .05)); slab('benchtop', (-36, 36), (-99, -66), (-75, -68.5), lt.m, 2.2, 6, c); slab('benchrail', (-35, 35), (-98, -67), (-81, -75.2), lacquer('xz'), .4, 3, c); [slab('benchleg', (x-2, x+2), (y-2, y+2), (FLOOR, -80.8), lacquer('xz'), .4, 3, c) for x in (-32.5, 32.5) for y in (-95.5, -69.5)]
    # a picture on the wall, half in view
    x, z, w, h = -37., 31.5, 44., 36.; fm = M_timber('pframe', (.20, .115, .06), (.07, .033, .015), 9., 0, .3, .34, .1, .8, 21.); P = [(0, 0), (.35, 1.5), (1.0, 1.8), (1.7, 1.5), (1.9, .7), (2.3, .5), (2.3, 0)]
    for a0, L, ax in ((0, w, 'h'), (1, w, 'h'), (0, h, 'v'), (1, h, 'v')):
        sg = -1 if a0 == 0 else 1; H2 = (h if ax == 'h' else w)/2; V = []
        for e in (-1, 1): V += [((e*(L/2+2.3-2.3+q)), -d, sg*(H2+q)) for q, d in P]                # mitred: the corner follows the profile
        V = np.array(V); V = V if ax == 'h' else V[:, [2, 1, 0]]; k = len(P); o = mesh('frame', V, [(i, i+1, k+i+1, k+i) for i in range(k-1)], fm, True, c); o.location = (x, WALL, z); o.data.set_sharp_from_angle(angle=math.radians(35))
    pm = Mat('painting', rough=.62, spec=.35); t = tex(pm, picture('painting', 1520, 1240, PAINT_CODE)); pm.to('base', t).to('Normal', pm.bump(t, .5, .05)); mt = Mat('mount', base=(.74, .70, .61), rough=.9).m; o = mesh('paint', np.array([(-w/2+3, -.35, -h/2+3), (w/2-3, -.35, -h/2+3), (-w/2+3, -.35, h/2-3), (w/2-3, -.35, h/2-3)]), np.array([(0, 1, 3, 2)]), pm.m, False, c, np.array([(0, 0), (1, 0), (0, 1), (1, 1)])); o.location = (x, WALL, z); slab('mount', (x-w/2, x+w/2), (WALL-.25, WALL), (z-h/2, z+h/2), mt, 0, 1, c)
    # far to the right a standing lamp, not lit yet; far to the left the back of a chair
    lx, ly = 92., -2.; lm = M_cloth('lshade', (.70, .62, .48), .12, None, .45); a = np.linspace(0, TAU, 97)[:-1]; V = [((r_+.10*math.cos(b_*48))*math.cos(b_), (r_+.10*math.cos(b_*48))*math.sin(b_), z_) for b_ in a for r_, z_ in ((17., 8.), (11., 34.))]; o = mesh('shade', V, grid_faces(96, 2, True), lm, True, c, np.array([(b_*14, z_) for b_ in a for z_ in (0, 27)])); o.location = (lx, ly, 0); o.modifiers.new('s', 'SOLIDIFY').thickness = .12; q = tube([(lx, ly, FLOOR), (lx, ly, 30)], .7, 20); mesh('lpole', q[0], q[1], brass(), True, c); cyl('lfoot', 14, 2, brass(), c, (lx, ly, FLOOR), .6)
    ch = M_timber('chairw', (.40, .235, .125), (.17, .085, .040), 8., 0, .35, .36, .1, .8, 31.)
    for x in (-128., -96.): q = tube(catmull([(x, 2, FLOOR), (x, 4, -75), (x+.3, 7, -40), (x+.8, 13, -14)], 10), np.linspace(1.9, 1.2, 31), 14); mesh('chl', q[0], q[1], ch, True, c)
    for z_, h_ in ((-22, 8), (-38, 5), (-52, 5)): rbox('chs', (31, 1.6, h_), .5, ch, c, 3, (-111.8, 9.5+(z_+40)*.12, z_), (-.2, 0, 0))
    rbox('seat', (38, 38, 3), 1., ch, c, 3, (-112, -14, -73))
    return c
SUN_AZ, SUN_EL = -140., 32.
WINDOW = ((-207.5, -63.5), (-40., 200.))                # its bars stand so that Dot, the fourth note and the keys C5 and C sharp 5 are in full sun; one bar crosses the lower left corner of the music, under the first bar
CURTAIN = (-112.5, -90.)                               # see room_: the first number decides how much of Dot's back lies in its shadow (smaller = more)
DOOR = ((-146., -36.), (-112., 122.))                 # a glazed garden door in the wall behind the player: it lays the sun on the floor that the front board mirrors

class Case:
    ev = .30
    def __init__(s): os.environ.setdefault('DOT_BLOOM', '.008'); s.front = []; s.SHEET_NOTE = SHEET_NOTE; s.SHEET_POINT = SHEET_POINT; s.built = False; s._dots = set()
    def KEY_POINT(s, m): return np.array([KX(m), (KEY_FRONT+3.2 if m % 12 in WHITE else -36.6), KEY_Z+(0. if m % 12 in WHITE else 1.16)])
    def build(s, room=True):
        dark_room((.0036, .0034, .0032)); s.case = case(s); s.kc, s.keys = keyboard(); s.pages = music(s); s.metro = metronome((32.5, 7.2, 0.), math.radians(-13)); s.books, z = books((-32.5, 6.6, 0.), math.radians(6)); s.room = room_(s) if room else None; true_faces(); s.lights(); s.built = True; return s
    # ------------------------------------------------------------ light
    def lights(s):
        s.sun = sun(SUN_AZ, SUN_EL, 1., (1., .765, .505), .0075); s.SUN = 9.
        G = lambda *a: window_glow(*a); s.fill = [(G((XL+4, -136, 76), (140, 230), (0, -10, -10), 1., (.80, .88, 1.)), 108000., 56000., (.80, .88, 1.)), (G((25, YF+6, 54), (124, 164), (0, 0, -10), 1., (.86, .91, 1.)), 95000., 40000., (.86, .91, 1.))]; s.fill.append((G((115, -170, 30), (170, 150), (0, -36, -46), 1., (1., .93, .84)), 185000., 12000., (1., .93, .84))); [setattr(o, 'visible_glossy', False) for o, *_ in s.fill]
        s._keyfill = link_only(s.fill[2][0], [o for o in s.kc.all_objects if o.type == 'MESH']+[o for o in s.case.all_objects if o.name.split('.')[0] == 'redfelt'], 'keyfill')          # what the sunlit rug gives back to the keyboard: it keeps the shadows of the black keys open
        s.sky = emission('psky', (.80, .88, 1.), 1.); s.sky.cycles.emission_sampling = 'NONE'
        for nm, q, l in (('sk1', (2, 700, 500), (XL-160, -126, 90)), ('sk2', (700, 2, 500), (25, YF-160, 90))): o = rbox(nm, q, 0, s.sky, None, 1, l); o.visible_shadow = o.visible_diffuse = False
        # what only the polish of the keys sees above the fallboard: a pale room for the black ones, so that their tops and slopes have a shape, and a window of two panes for the white ones, a soft shine where the fingers land; the black keys stand in its way
        K_ = [o for o in s.kc.all_objects if o.type == 'MESH']; blk = [o for o in K_ if o.name[0] == 'k' and int(o.name[1:]) % 12 in BLACK]; q = [bpy.data.collections.new(n) for n in ('sheen_all', 'sheen_black', 'sheen_white')]; [q[0].objects.link(o) for o in K_]; [q[1].objects.link(o) for o in blk]; [q[2].objects.link(o) for o in K_ if o not in blk]; s.sheen = []
        for x, z, w_, h_, on, e in ((8, 58, 190., 70., q[1], 290000.), (-20, 63, 42., 26., q[2], 95000.), (27, 63, 42., 26., q[2], 95000.)):
            l = bpy.data.lights.new('sheen', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = w_, h_; l.color = (.92, .96, 1.); o = link(bpy.data.objects.new('sheen', l)); o.location = (x, 62, z); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = look(o.location, (x if w_ < 99 else 0, -39, -46)); o.visible_camera = o.visible_diffuse = False; o.light_linking.receiver_collection = on; o.light_linking.blocker_collection = q[0]; s.sheen.append((o, e))
        # inside the piano: a warm shaft through the opening, and what Dot's ring sends down
        l = bpy.data.lights.new('shaft', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 46., 9.; l.color = (1., .76, .48); l.spread = math.radians(70); s.shaft = link(bpy.data.objects.new('shaft', l)); s.shaft.location = (-40, -37, 50); s.shaft.rotation_mode = 'QUATERNION'; s.shaft.rotation_quaternion = look(s.shaft.location, (1.5, -15., -16.)); s.SHAFT = 13000.
        l = bpy.data.lights.new('ringglow', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 30., 1.; l.color = (1., .72, .44); s.glow = link(bpy.data.objects.new('ringglow', l)); s.glow.location = (0, -13.5, -2.4); s.glow.rotation_mode = 'QUATERNION'; s.glow.rotation_quaternion = look(s.glow.location, (0, -6.5, -13.)); s.GLOW = 1100.
        # and the light the bare wood of the front board gives back: low, from the front, between the strings on to the soundboard
        l = bpy.data.lights.new('bounce', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 118., 1.6; l.color = (1., .80, .56); s.bounce = link(bpy.data.objects.new('bounce', l)); s.bounce.location = ((X0+X1)/2, -23.3, -5.2); s.bounce.rotation_mode = 'QUATERNION'; s.bounce.rotation_quaternion = look(s.bounce.location, ((X0+X1)/2, -2., -20.)); s.BOUNCE = 3800.; s.bounce.visible_camera = False
        s.shaft.visible_camera = s.shaft.visible_glossy = s.glow.visible_camera = False
        mine = [o for c in (s.case, s.kc) for o in c.all_objects if o.type == 'MESH' and o.name.split('.')[0] not in ('sidein', 'rail', 'back', 'frontin', 'batten')]+s.pages+[o for o in s.metro.children_recursive+s.books.children_recursive if o.type == 'MESH']+[o for o in (s.room.all_objects if s.room else []) if o.type == 'MESH']; s._keep = [link_only(s.shaft, mine, 'noshaft', True), link_only(s.glow, mine, 'noglow', True), link_only(s.bounce, mine, 'nobounce', True)]; s.shy(); bpy.app.handlers.render_init.append(lambda *_: s.shy())
        s.sun_to(1.); s.inner_to(1.)
    def shy(s):
        """keeps the light of the piano's inside off every Dot that is there by now (sun_to, inner_to, press and front_on call it by themselves)"""
        new = [o for c in bpy.data.collections if c.name.split('.')[0] == 'dot' for o in c.objects if o.name not in s._dots]
        for q in s._keep: [q.objects.link(o) for o in new if o.name not in q.objects]; [setattr(e.light_linking, 'link_state', 'EXCLUDE') for e in q.collection_objects]
        s._dots |= {o.name for o in new}
    def sun_to(s, level, k=None):
        """1 = the low sun stands in the room, 0 = gone: only a dusk blue rest"""
        s.shy(); g = max(0., level); s.sun.data.energy = s.SUN*g; w = ss(0., 1., min(1., g)); [setattr(o.data, 'energy', e*(.10+.90*w)) for o, e in s.sheen]; em = next(n for n in s.sky.node_tree.nodes if n.type == 'EMISSION'); em.inputs[1].default_value = .42+1.14*w; em.inputs[0].default_value = (*(lerp(a, b, w) for a, b in zip((.36, .55, 1.), (.92, .93, 1.))), 1)
        for o, day, dusk, col in s.fill: o.data.energy = dusk+(day-dusk)*w; o.data.color = [lerp(a, b, w) for a, b in zip((.34, .52, 1.), col)]
        if k is not None: s.sun.data.keyframe_insert('energy', frame=k); [o.data.keyframe_insert('energy', frame=k) for o, _ in s.sheen]; em.inputs[1].keyframe_insert('default_value', frame=k); em.inputs[0].keyframe_insert('default_value', frame=k); [(o.data.keyframe_insert('energy', frame=k), o.data.keyframe_insert('color', frame=k)) for o, *_ in s.fill]
    def inner_to(s, level, k=None, ring=None):
        s.shy(); s.shaft.data.energy = s.SHAFT*max(0., level); s.bounce.data.energy = s.BOUNCE*max(0., level); s.glow.data.energy = s.GLOW*max(0., level if ring is None else ring)
        if k is not None: [o.data.keyframe_insert('energy', frame=k) for o in (s.shaft, s.glow, s.bounce)]
    def front_on(s, on=True, k=None):
        s.shy()
        for o in s.front:
            o.visible_camera = bool(on)
            if k is not None: o.keyframe_insert('visible_camera', frame=k)
    # ------------------------------------------------------------ the keys go down
    def press(s, events, fps=24, frame_of=None):
        """events: (second, note[, seconds held[, loudness]]).  The key starts 0.05 s before the note sounds, is down when it sounds, and comes back in 0.09 s when it is let go"""
        s.shy(); fo = frame_of or (lambda u: u*fps); q = np.arange(0, 10, 1/97.); off = float(np.mean([fo(float(u))-u*fps for u in q])); by = {}
        for e in events: by.setdefault(int(e[1]), []).append((float(e[0]), float(e[2]) if len(e) > 2 else .5, float(e[3]) if len(e) > 3 else .8))
        for m, E in by.items():
            o = s.keys[m]; E.sort(); r0 = tuple(o.rotation_euler); a = DIP*(1. if m % 12 in WHITE else 1.12); K = [(E[0][0]-1., 0.)]
            for i, (t, h, v) in enumerate(E):
                t1 = min(t+max(.06, h), (E[i+1][0]-.15) if i+1 < len(E) else 1e9); t1 = max(t1, t+.03); K += [(t-.05, 0.), (t-.022, .50+.1*v), (t, 1.), (t+.03, .985), (t1, .985), (t1+.045, .30), (t1+.09, 0.)]
            K = sorted(K); last = -1e9
            for t, x in K:
                if t <= last+1e-4: continue
                last = t; o.rotation_euler = (r0[0]+a*x, r0[1], r0[2]); o.keyframe_insert('rotation_euler', index=0, frame=off+t*fps)
            o.rotation_euler = r0
            for fc in fcurves(o.animation_data.action):
                for p in fc.keyframe_points: p.interpolation = 'LINEAR'

# ================================================================== a small stage for looking at it
def standin():
    """until the real action is there: a row of plain hammers, a gold plate, some strings"""
    c = coll('standin'); f = Mat('sfelt', base=(.72, .66, .54), rough=.95).m; w = spruce(0); st = M_metal('sstr', (.7, .7, .7), .25); H = lathe('sh', fillet([(0, -.45), (.9, -.45), (1.2, 0), (.9, .45), (0, .45)], .1, 3), f, 24, c); d = H.data; bpy.data.objects.remove(H); q = tube([(0, 0, -13), (0, 0, 0)], .3, 8); S = mesh('ss', q[0], q[1], w, True, c).data; q = tube([(0, 0, -45), (0, 0, 9)], .05, 6); T = mesh('st', q[0], q[1], st, True, c).data
    for m in range(LO, HI+1): x = X(m); inst('ham', d, c, (x, YS-REST-1.2, ZH+.4), (0, math.pi/2, 0)); inst('shk', S, c, (x, YS-REST-.6, ZH), (.12, 0, 0)); [inst('str', T, c, (x+e, YS+.1, ZH)) for e in (-.25, 0, .25)]
    slab('plate', (X0, X1), (YS+1.5, YS+3), (-60, -7), M_metal('splate', (.55, .36, .13), .42), .2, 2, c); slab('rail2', (X0, X1), (-20, -17), (-36, -29), w, .2, 2, c)
def views():
    n = np.array(SHEET_NOTE); ang = lambda p, az, el, d: dict(tgt=tuple(p), az=az, el=el, dist=d)
    return dict(one=view(40, 60, -94, 49, (0, -8.4, -5.4), 9., (0, -6., 1.)), wide=view(55, 98, -99, 30, (-1., -9., -3.4), 3.5, (0, -4.6, 3.6)), wide35=view(35, 98, -99, 27, (-2.5, -12., -4.), 8., (0, -5., 2.6)), sheet=view(70, 20.4, -97, 20, tuple(page_at(6.32-PW, PH-5.5)), 5., tuple(n)), keys=view(60, 24., -96, 37, (.35, -36.4, KEY_Z+.4), 18., (.4, -39.2, KEY_Z+.6)), macro=view(60, 19., -100, 30, (X(75), YS-3.2, ZH-.6), 11., (X(75), YS-3.5, ZH)), full=view(35, 165, -112, 24, (-4, -20, -24), 11., (0, -5, 2)), keysw=view(45, 48, -100, 27, (0, -36, -43), 9., (0, -39, -45)), a60=view(40, 52, -62, 31, (0, -7, -3.), 8., (0, -5, 2.)), a120=view(40, 52, -118, 33, (0, -7, -3.), 8., (0, -5, 2.)), m60=view(60, 20, -62, 24, (X(75), YS-4., ZH-.3), 12., (X(75), YS-4.3, ZH)), w75=view(35, 90, -72, 26, (4, -10, -2.), 8., (0, -5, 2.)), prints=view(60, 26, -72, 20, (12.5, -5.4, 0), 9., (12.5, -5.8, 0)), lid=view(70, 30, -100, 26, (4, -6.5, 0), 9., (4, -6.5, 0)))
def still(kind='wide', out=None, scale=.5, spp=48, w=1920, h=1080, ev=None, level=5., lift=.15, sunlit=1., inner=1., press=(), v=None, inside=True):
    reset(); s = setup(scale, spp, .02, False, w=w, h=h); quality(spp, .02); c = Case().build(); act = None
    if inside:
        try: import piano_inside as PI; act = PI.Action(); act.build()
        except Exception as e: print('NO INSIDE YET', repr(e)[:300]); standin()
    d = dot('stone', lift=lift, lean=math.radians(6), toward=-90., level=level); c.sun_to(sunlit); c.inner_to(inner)
    if press: c.press([(.5, m, 1., .8) for m in press], 24, None); s.frame_set(18)
    cam = camera(); print('FACES', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH' and o.name.split('.')[0] not in ('yarn', 'fuzz')))
    for q in kind.split(','):
        c.front_on(q not in ('macro', 'm60')); set_view(cam, {**(PI.macro_view(act) if q == 'macro' and act else views()[q]), **(v or {})})
        if out: render(out+('_'+q if ',' in kind else ''), c.ev if ev is None else ev)
    return c
def render(out, ev=.30):
    s = bpy.context.scene; s.render.filepath = out+'.exr'; bpy.ops.render.render(write_still=True); subprocess.run([ROOT+'/.venv/bin/python', ROOT+'/post/look.py', out+'.png', str(ev), out+'.exr'], cwd=ROOT)
