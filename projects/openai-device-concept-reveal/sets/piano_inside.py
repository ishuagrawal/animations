"""PIANO, THE INSIDE: hammers, dampers, strings, pins, plate, soundboard of the upright.  Centimetres; every measurement that the case shares comes from piano_dims.

    from piano_inside import *
    A = Action(); A.build()                      everything (notes=range(60, 91) builds only those hammers, dampers, strings and pins; plate, rail and soundboard are always whole)
    A.strike(events, fps, frame_of)              events = [(seconds, midi, seconds held, loudness 0..1)], frame_of(seconds) -> Blender frame. Call it once, with all the events of the shot.
                                                 All keys are dense and LINEAR, so film6's linear_all() changes nothing. Motion blur is right by itself (fractional keys, 5 motion samples in the shutter)
    A.hammer(m)                                  the object of note m (origin on its axle; rotation_euler.x = 0 at the strings, A.rest at rest)
    A.nose(m)                                    (point at rest, point at the strings), world, for the focus of the camera
    A.pose(m, d, lift)                           puts one hammer d cm away from the strings (0 = touching, REST = resting), its damper lifted 0..1, no keys. For stills
    A.sunlight(sun)                              once, after build, with the sun object of the set (Case: c.sun). Without it a hammer flashes for the single frame in which it touches the strings
    A.light(m, key, wire, pit, k)                three small lamps, invisible to the camera. Macro: A.light(m, 1, 1, 1). Wide pictures with Dot in them: A.light(m, 0, 1, .5). See LIGHT
    A.brackets                                   four objects bracket_left, _49, _88, _right. The two inner ones are hidden (hide_render): their bolts would lie across the hammers, because the row has no gap there
    macro_view(A, m, az=, el=, lens=, dist=)     a tested camera 2;  macro_fill(A, m) is the old name for A.light(m)
    still(kind, out, scale, spp)                 kind = 'macro' | 'top' | 'strike' | 'pins' | 'side'.   ./r.sh sets/piano_inside.py -- macro OUT(no extension) .5 64

WHAT STANDS WHERE (y, z): strings -9, from the pins (-3 .. -8) over the pressure bar and down; hammer noses -13.6 at rest; tails -20; aluminium hammer rail -17 .. -20.5 at z -20 .. -24; brackets -20.8 .. -22.6.
Nothing of mine comes nearer to the player than y = -23.4, nothing rises above z = -2.6, nothing reaches behind y = -3.1; the casting fills X0 .. X1 to within 2 mm.
LIGHT: the sun (azimuth -140, 32 degrees) passes over the front board and ends on the strings just where the hammers strike (z about -16). A.sunlight gives the hammers their own, softer edge 2 cm lower: they come into the sun on the way and stay in it while they are held.
Camera 2 stands where the front board is: hide the board from the camera only (Case.front_on(False)), it must go on shading. Turn the case's own shaft down (Case.inner_to(.2)) and A.light(m) up: a raking key from the left models the felt. When the sun of the set goes down, dim these lamps with it (A.light(m, g, g, g, k)).
CAMERA 1: with the front board in place one sees whole hammer heads only from about 48 degrees up; at 42 only the felt shows over the edge of the board."""
import sys, os; sys.path[:0] = [p for p in (os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/sets', os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/blender', os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/sets') if p not in sys.path]
from base import *
import subprocess
from piano_dims import *
__all__ = ['Action', 'macro_fill', 'macro_view']                    # the rest (box, rod, stage, still ...) stays in here, so that it can not collide with the names of the case or the set

# ================================================================== measurements of my own
LH = 5.3                                                          # middle of the shank to the nose
R0 = math.hypot(1.4, RADIUS); PH = math.atan2(RADIUS, 1.4)
def theta(d): return math.acos((1.4-d)/R0)-PH                     # angle of a hammer whose nose is d cm away from the strings
BASS = 49                                                         # last note of the bass section; the strut stands between it and the next
BREAKS = (49.5, 66.5, 88.5); LAST_DAMPER = 88
SP = .225                                                         # spacing of the three strings of a note
SLANT = .15                                                       # bass strings: cm to the right for every cm down
_d = np.polyfit([21, 35, 50, 60, 72, 84, 96, 108], [5.9, 5.65, 5.2, 4.65, 3.7, 2.5, 1.5, .85], 4)
def ZV(m): return ZH+np.polyval(_d, m)                            # the V-bar: upper end of the speaking length
def M_of(x): return x/PITCH+72.5
PB = 1.35                                                         # the pressure bar lies this much above the V-bar
YP = -7.4                                                         # front face of the plate where the pins stand
def row(m, r): t = np.clip((np.asarray(m, float)-21)/87, 0, 1.1); return -3.15-1.45*t**1.3-(2-r)*1.68     # height of the pins, r = 2 the top row
def LEN(m): return np.minimum(5.4*1.86**((108-np.asarray(m, float))/12), 60.)            # speaking length, V-bar to bridge
def nstr(m): return 3 if m > BASS else (2 if m > 30 else 1)
def wire_r(m): return float(np.interp(m, [50, 60, 72, 84, 96, 108], [.056, .053, .050, .046, .043, .040]))
def wound_r(m): return float(np.interp(m, [21, 30, 31, 49], [.27, .20, .165, .105]))
PIN_TILT = math.radians(6.5); COIL0 = .40; PIN_R = .35

# ================================================================== geometry
def fil(pts, r, n=6):
    """kit.fillet, but the number of points never depends on the angles, so that sections can be swept"""
    P = [np.array(p, float) for p in pts]; out = [P[0]]
    for i in range(1, len(P)-1):
        R = r[i] if isinstance(r, (list, tuple)) else r; a, b, c = P[i-1:i+2]
        if R <= 0: out.append(b); continue
        u, w = a-b, c-b; lu, lw = np.linalg.norm(u)+1e-9, np.linalg.norm(w)+1e-9; u, w = u/lu, w/lw; ang = math.acos(clamp(float(u@w), -1, 1)); d = min(R/max(1e-3, math.tan(ang/2)), lu*.49, lw*.49) if ang < math.pi-.01 else .05*min(lu, lw); p0, p1 = b+u*d, b+w*d; out += [(1-t)**2*p0+2*t*(1-t)*b+t*t*p1 for t in np.linspace(0, 1, n+1)]
    out.append(P[-1]); return out
def solid(name, parts, mats, c=None, sharp=34, attrs=('dirt',)):
    """parts: [(verts, faces, material index, smooth, uv or None, dirt or None)], faces an (n, k) array or a list of lists -> one object"""
    V, UV, D, L, S, M, SM, o = [], [], [], [], [], [], [], 0
    for p in parts:
        v, f, mi, sm = p[:4]; v = np.asarray(v, np.float32); n = len(v); V.append(v); UV.append(np.asarray(p[4], np.float32) if len(p) > 4 and p[4] is not None else np.zeros((n, 2), np.float32)); D.append(np.asarray(p[5], np.float32) if len(p) > 5 and p[5] is not None else np.zeros(n, np.float32))
        if isinstance(f, np.ndarray): L.append(f.ravel()+o); s = np.full(len(f), f.shape[1])
        else: L.append(np.array([i for q in f for i in q])+o); s = np.array([len(q) for q in f])
        S.append(s); M.append(np.full(len(s), mi)); SM.append(np.full(len(s), bool(sm))); o += n
    V, UV, D, L, S, M, SM = map(np.concatenate, (V, UV, D, L, S, M, SM)); me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(L)); me.loops.foreach_set('vertex_index', L.astype(np.int32)); me.polygons.add(len(S)); me.polygons.foreach_set('loop_start', np.r_[0, np.cumsum(S)[:-1]].astype(np.int32)); me.update(calc_edges=True)
    me.polygons.foreach_set('material_index', M.astype(np.int32)); me.polygons.foreach_set('use_smooth', SM); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', UV[L].ravel()); a = me.attributes.new('dirt', 'FLOAT', 'POINT'); a.data.foreach_set('value', D); [me.materials.append(m) for m in mats]
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me); return link(ob, c)
def bm_parts(bm, mi, sm=True, loc=(0, 0, 0), rot=None):
    bm.verts.ensure_lookup_table(); v = np.array([q.co[:] for q in bm.verts]); f = [[q.index for q in p.verts] for p in bm.faces]; bm.free()
    if rot is not None: v = v@np.array(Euler(rot).to_matrix()).T
    return (v+np.array(loc), f, mi, sm)
def box(size, loc=(0, 0, 0), r=.03, mi=0, seg=2, rot=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts); r > 0 and bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(size)*.49), segments=seg, profile=.5, affect='EDGES'); return bm_parts(bm, mi, True, loc, rot)
def turn(prof, axis='z', seg=24, mi=0, loc=(0, 0, 0), rot=None):
    """a lathed part; prof [(r, h)], h along the axis ('z', 'y' or 'x')"""
    p = np.asarray(prof, float); n = len(p); a = np.arange(seg)/seg*TAU; v = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (seg, 1))], -1).reshape(-1, 3)
    if axis == 'y': v = np.stack([v[:, 1], v[:, 2], v[:, 0]], -1)
    if axis == 'x': v = np.stack([v[:, 2], v[:, 0], v[:, 1]], -1)
    if rot is not None: v = v@np.array(Euler(rot).to_matrix()).T
    return (v+np.array(loc), grid_faces(seg, n, True), mi, True, np.stack([np.repeat(a/TAU, n), np.tile(p[:, 1], seg)], -1))
def prism(out, x0, x1, b=.03, mi=0, seg=1, uneven=0., seed=0):
    """a sawn board: outline [(y, z)] (counter-clockwise seen from +x) between x0 and x1; its two end edges chamfered (seg 1) or rounded by hand (seg 3, uneven = how much the radius wanders)"""
    P = np.asarray(out, float); n = len(P); e0 = P-np.roll(P, 1, 0); e1 = np.roll(P, -1, 0)-P; nr = lambda e: np.stack([e[:, 1], -e[:, 0]], -1)/(np.linalg.norm(e, axis=1)[:, None]+1e-9); N = nr(e0)+nr(e1); N /= np.maximum(np.linalg.norm(N, axis=1)[:, None], .5)
    B = np.zeros(n)+b; b = float(B.max()); B = B*(1+(uneven*2.2*rnoise(np.column_stack([P, np.zeros(n)+seed]), 1.3, seed+3, 2) if uneven else 0)); R = [(b*(1-math.cos(a)), P-N*(B*(1-math.sin(a)))[:, None]) if seg > 1 else (b*a/(math.pi/2), P-N*(B*(1-a/(math.pi/2)))[:, None]) for a in np.linspace(0, math.pi/2, seg+1)]; R = [(x0+d, q) for d, q in R]+[(x1-d, q) for d, q in R[::-1]]; nr_ = len(R)
    v = np.vstack([np.column_stack([np.full(n, x), q]) for x, q in R]); f = [[k*n+i, k*n+(i+1) % n, (k+1)*n+(i+1) % n, (k+1)*n+i][::-1] for k in range(nr_-1) for i in range(n)]+[list(range(n))[::-1], [(nr_-1)*n+i for i in range(n)]]; return (v, f, mi, True)
def feltbox(size, loc, r=.07, mi=0, cut=9, seed=0, soft=.012, marks=()):
    """a block cut from a sheet of felt: rounded, a little out of square, frayed; marks = x of the strings that have pressed into its +y face"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cut, use_grid_fill=True); S = np.array(size); v = np.array([q.co[:] for q in bm.verts]); f = np.array([[q.index for q in p.verts] for p in bm.faces]); bm.free()
    v = np.sign(v)*.5*(1-(1-np.abs(v)*2)**1.35)*S; h = S/2-min(r, S.min()*.45); c = np.clip(v, -h, h); d = v-c; L = np.linalg.norm(d, axis=1)[:, None]; v = np.where(L > 1e-6, c+d/np.maximum(L, 1e-6)*min(r, S.min()*.45), v)
    v += np.stack([rnoise(v, 2.6, seed+k, 3) for k in range(3)], -1)*soft*1.6
    for x in marks: v[:, 1] -= .045*np.exp(-((v[:, 0]-x)/.055)**2)*np.clip((v[:, 1]-(S[1]/2-.12))/.10, 0, 1)
    return (v+np.array(loc), f, mi, True, np.stack([v[:, 2], 5+v[:, 1]*1.4], -1))
def rod(path, r, mi=0, sides=10, cap=True, up=None):
    v, f, uv = tube(path, r, sides, up=up); n = len(np.asarray(path)); f = f.tolist()+([list(range(sides))[::-1], [(n-1)*sides+i for i in range(sides)]] if cap else []); return (v, f, mi, True, uv)
def spin_y(p, a, z0): v = np.asarray(p[0], float).copy(); x, z = v[:, 0].copy(), v[:, 2]-z0; v[:, 0] = x*math.cos(a)+z*math.sin(a); v[:, 2] = -x*math.sin(a)+z*math.cos(a)+z0; return (v, *p[1:])
def slot_screw(r, h, mi, mdark, loc, axis_rot, slot=0., seg=36, w=None, deep=.62):
    """an oval-headed screw with a crisp rim, local z out of the surface; the slot is really cut into the head"""
    w = w or r*.105; t = np.linspace(0, math.pi/2, 9)[1:-1]; pr = [(r, -.02), (r, h*.30), (r*.975, h*.38)]+[(r*.975*math.cos(a), h*.38+h*.62*math.sin(a)) for a in t]; bm = bmesh.new(); rings = [[bm.verts.new((q*math.cos(k/seg*TAU+.01), q*math.sin(k/seg*TAU+.01), z)) for k in range(seg)] for q, z in pr]; tip = bm.verts.new((0, 0, h))
    for A, B in zip(rings, rings[1:]): [bm.faces.new((A[k], A[(k+1) % seg], B[(k+1) % seg], B[k])) for k in range(seg)]
    [bm.faces.new((rings[-1][k], rings[-1][(k+1) % seg], tip)) for k in range(seg)]; zf = h*(1-deep); geo = lambda: bm.verts[:]+bm.edges[:]+bm.faces[:]
    for co, no in (((w, 0, 0), (1, 0, 0)), ((-w, 0, 0), (1, 0, 0))): bmesh.ops.bisect_plane(bm, geom=geo(), dist=1e-5, plane_co=co, plane_no=no)
    strip = [f for f in bm.faces if abs(f.calc_center_median().x) < w]; bmesh.ops.bisect_plane(bm, geom=strip+list({e for f in strip for e in f.edges})+list({v for f in strip for v in f.verts}), dist=1e-5, plane_co=(0, 0, zf), plane_no=(0, 0, 1)); bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.calc_center_median().x) < w and f.calc_center_median().z > zf], context='FACES_ONLY')
    ed = [e for e in bm.edges if len(e.link_faces) == 1 and all(abs(abs(v.co.x)-w) < 1e-4 and v.co.z > zf-1e-4 for v in e.verts)]; ex = bmesh.ops.extrude_edge_only(bm, edges=ed)['geom']; nv = [v for v in ex if isinstance(v, bmesh.types.BMVert)]
    for v in nv: v.co.z = zf
    y = max([abs(v.co.y) for v in nv] or [r]); bm.verts.ensure_lookup_table(); bm.verts.index_update(); v = np.array([q.co[:] for q in bm.verts]); f = [[q.index for q in p.verts] for p in bm.faces]; bm.free(); fl = np.array([(-w, -y, zf+.001), (w, -y, zf+.001), (w, y, zf+.001), (-w, y, zf+.001)]); c_, s_ = math.cos(slot), math.sin(slot); Z = np.array([[c_, -s_, 0], [s_, c_, 0], [0, 0, 1.]]); R = np.array(Euler(axis_rot).to_matrix())@Z; return [(v@R.T+np.array(loc), f, mi, True), (fl@R.T+np.array(loc), [[0, 1, 2, 3]], mdark, False)]
FRONT_ROT = (math.pi/2, 0, 0)                                      # local z -> -y, towards the player
def sm(x): x = np.clip(x, 0, 1); return x*x*(3-2*x)

# ================================================================== surfaces
def rnd(m): return m.n('ShaderNodeObjectInfo').outputs['Random']
def shifted(m, v, k=37.): r = rnd(m); return m.n('ShaderNodeVectorMath', {0: v, 1: comb(m, m.math('MULTIPLY', r, k), m.math('MULTIPLY', r, k*1.7), m.math('MULTIPLY', r, -k*.6))}, operation='ADD').outputs[0]
def dusty(m, col, rough, amt=.5, tone=(.40, .37, .32), scale=5.):
    """what fifteen years under a closed lid leave on every face that looks up -> (colour, roughness)"""
    g = m.n('ShaderNodeNewGeometry').outputs; up = m.math('MULTIPLY', m.ramp(sep(m, g['Normal'])[2], [(.25, 0), (.95, 1)]), amt); w = g['Position']; a = m.ramp(m.noise(w, scale, 5, .72), [(.36, .25), (.66, 1.)]); sp = m.ramp(m.noise(w, 34., 2, .6), [(.60, 0), (.69, 1)]); k = m.math('MULTIPLY', up, m.math('ADD', m.math('MULTIPLY', a, .55), m.math('MULTIPLY', sp, .6)), None, True)
    c = m.mix(k, col, tone); r = m.math('ADD', rough, m.math('MULTIPLY', k, .5), None, True); return c, r, k
def curls(m, v, scale, w, dist=.9, det=1.):
    """thin winding lines: single fibres of wool, pressed flat in every direction -> 1 on a fibre, 0 between"""
    return m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(v, scale, det, .5, dist), .5)), [(0, 1), (w, 0)])
def M_felt(name='felt', col=(.880, .815, .700), deep=(.640, .530, .385), dust=.10):
    """hard-pressed wool: matted fibres in every direction, layered like a book on the cut sides (UV v > 2.5), sanded lengthwise over the shoulders, grey and shiny where the strings have been"""
    m = Mat(name, rough=.90, spec=.14, sheen=.10, sheen_rough=.5); m.set('sheen_tint', (1, .96, .90)); mu = lambda a, b: m.math('MULTIPLY', a, b); ad = lambda a, b: m.math('ADD', a, b); r = rnd(m); o = shifted(m, m.coord('Object')); o2 = m.mapping(o, (1, 1, 1), (.7, .4, 1.1)); uv = sep(m, m.coord('UV')); side = m.math('GREATER_THAN', uv[1], 2.5); top = m.math('SUBTRACT', 1., side); dirt = m.n('ShaderNodeAttribute', attribute_name='dirt').outputs['Fac']
    c1, c2, c3 = curls(m, o, 11., .026), curls(m, o2, 18., .036), curls(m, o, 31., .055, .6); fib = m.math('MAXIMUM', c1, m.math('MAXIMUM', mu(c2, .85), mu(c3, .62))); fine = m.noise(o2, 52., 2, .7); cloud = m.noise(o, 1.0, 4, .62); mott = m.noise(o2, 5.5, 3, .65)
    ly = m.noise(comb(m, mu(uv[0], .30), mu(uv[1], 17.), mu(r, 9.)), 1., 3, .62, .30); lay = mu(side, m.ramp(ly, [(.38, 1), (.52, 0)])); sd = m.noise(comb(m, mu(uv[0], .9), mu(uv[1], 34.), mu(r, 9.)), 1., 3, .65); sand = mu(top, m.ramp(sd, [(.52, 0), (.66, 1)]))
    c = m.mix(m.ramp(cloud, [(.34, 0), (.70, .45)]), col, tuple(a*.70+b*.30 for a, b in zip(col, deep))); c = m.mix(mu(m.ramp(mott, [(.42, 1), (.60, 0)]), .13), c, deep); c = m.mix(mu(m.ramp(fine, [(.38, 1), (.50, 0)]), mu(m.math('SUBTRACT', 1., fib), .55)), c, deep); c = m.mix(mu(fib, .38), c, tuple(min(1, q*1.09) for q in col)); c = m.mix(mu(lay, .46), c, deep); c = m.mix(mu(sand, .10), c, deep)
    c = m.mix(mu(r, .34), c, tuple(a*b for a, b in zip(col, (.90, .85, .76)))); c = m.mix(m.math('MULTIPLY', dirt, m.math('MULTIPLY_ADD', mott, .9, .45), None, True), c, (.250, .222, .185)); c, ro, k = dusty(m, c, .92, dust, (.50, .46, .39))
    h = ad(mu(fib, .75), mu(fine, .85)); n0 = m.bump(ad(ad(mu(cloud, .5), mu(mott, .25)), ad(mu(lay, -.55), mu(sand, -.08))), .60, .030); m.to('base', c).to('rough', m.math('SUBTRACT', ro, mu(dirt, .25))).to('Normal', m.bump(h, .55, .0085, n0)); return m.m
def M_dyed(name, col, dust=.3):
    """thin dyed felt"""
    m = Mat(name, rough=.95, spec=.07, sheen=.12, sheen_rough=.45); m.set('sheen_tint', tuple(min(1, .30+q) for q in col)); mu = lambda a, b: m.math('MULTIPLY', a, b); o = shifted(m, m.coord('Object')); o2 = m.mapping(o, (1, 1, 1), (.7, .4, 1.1)); fib = m.math('MAXIMUM', curls(m, o, 8., .030), mu(curls(m, o2, 17., .042), .8)); fine = m.noise(o2, 48., 2, .7); cl = m.noise(o, 1.6, 4, .65)
    c = m.mix(m.ramp(cl, [(.34, 0), (.68, 1)]), tuple(q*.72 for q in col), tuple(q*1.12 for q in col)); c = m.mix(mu(m.ramp(fine, [(.38, 1), (.52, 0)]), .5), c, tuple(q*.45 for q in col)); c = m.mix(mu(fib, .30), c, tuple(min(1, q*1.45+.035) for q in col)); c, r, k = dusty(m, c, .95, dust); m.to('base', c).to('Normal', m.bump(m.math('ADD', mu(fib, .8), mu(fine, .6)), .6, .010)); return m.m
def M_moulding():
    """the wooden core of a hammer: hornbeam sawn from the solid. The year rings are cylinders round a pith a few centimetres outside the piece, so a line on the top face runs on as an arc over the end; pores are short dark strokes along the grain and only pinpricks across it; the end grain drinks light and still shows the saw"""
    m = Mat('moulding', rough=.46, spec=.40); mu = lambda a, b: m.math('MULTIPLY', a, b); ad = lambda a, b: m.math('ADD', a, b); r = rnd(m); s = sep(m, m.coord('Object')); nn = sep(m, m.coord('Normal')); end = m.ramp(m.math('ABSOLUTE', nn[1]), [(.55, 0), (.90, 1)]); lon = m.math('SUBTRACT', 1., end); x, y, z = s[0], s[1], m.math('SUBTRACT', s[2], RADIUS)
    a = mu(r, TAU); D = ad(3.4, mu(m.math('FRACT', mu(r, 7.3)), 3.)); dx = m.math('SUBTRACT', x, mu(m.math('COSINE', a), D)); dz = m.math('SUBTRACT', z, mu(m.math('SINE', a), D)); R = m.math('SQRT', ad(mu(dx, dx), mu(dz, dz))); w = m.noise(comb(m, mu(x, .7), ad(mu(y, .10), mu(r, 31.)), mu(z, .7)), 1., 2, .5); R = ad(R, mu(w, .42)); sp = m.noise(comb(m, mu(R, 1.7), mu(r, 53.), 0.), 1., 2, .5); f = m.math('FRACT', ad(mu(R, 7.4), mu(sp, 2.4)))
    late = m.ramp(f, [(0, .10), (.50, .22), (.86, 1.), (.93, .75), (1., .10)]); band = m.noise(comb(m, mu(R, 2.1), mu(y, .05), mu(r, 17.)), 1., 3, .6); pore = m.ramp(m.noise(comb(m, mu(x, 30.), ad(mu(y, 1.15), mu(r, 11.)), mu(z, 30.)), 1., 2, .6), [(.60, 0), (.72, 1)]); fibre = m.noise(comb(m, mu(x, 17.), ad(mu(y, .42), mu(r, 23.)), mu(z, 17.)), 1., 3, .65); th = mu(m.math('ARCTAN2', dz, dx), mu(D, 13.)); ray = m.ramp(m.noise(comb(m, th, mu(R, .9), mu(r, 5.)), 1., 2, .55), [(.50, 0), (.68, 1)])
    c = m.mix(m.ramp(band, [(.34, 0), (.68, .75)]), (.735, .545, .345), (.600, .410, .230)); c = m.mix(mu(late, .40), c, (.455, .275, .130)); c = m.mix(mu(mu(pore, lon), .40), c, (.330, .185, .085)); c = m.mix(mu(mu(m.ramp(fibre, [(.44, 0), (.64, 1)]), lon), .20), c, (.440, .270, .135)); c = m.mix(mu(end, .34), c, (.430, .265, .130)); c = m.mix(mu(mu(ray, end), .16), c, (.700, .505, .305)); c = m.mix(mu(m.math('FRACT', mu(r, 3.7)), .34), c, (.545, .365, .200))
    saw = m.noise(comb(m, ad(mu(x, .8), mu(z, 3.)), 0., ad(mu(z, 26.), mu(x, 7.))), 1., 2, .55); c, ro, k = dusty(m, c, .46, .16); m.to('base', c).to('rough', ad(ro, mu(end, .22))).to('Normal', m.bump(ad(ad(mu(late, -.35), mu(mu(pore, lon), -.7)), ad(mu(mu(saw, end), 1.1), mu(mu(fibre, lon), .35))), .30, .0065)); return m.m
def M_endgrain(name='bushing'):
    """the maple plug round a tuning pin, seen end-on: rings from a pith far away, open pores, forty years of grime"""
    m = Mat(name, rough=.62, spec=.3); mu = lambda a, b: m.math('MULTIPLY', a, b); r = rnd(m); s = sep(m, m.coord('Object')); a = mu(r, 1.1); dx = m.math('SUBTRACT', s[0], mu(m.math('COSINE', a), 3.)); dy = m.math('SUBTRACT', s[1], mu(m.math('SINE', a), 3.)); R = m.math('ADD', m.math('SQRT', m.math('ADD', mu(dx, dx), mu(dy, dy))), mu(m.noise(m.coord('Object'), 1.3, 2), .12)); f = m.math('FRACT', m.math('ADD', mu(R, 6.4), mu(r, 9.))); late = m.ramp(f, [(0, 0), (.6, .25), (.88, 1.), (1., 0)]); po = m.n('ShaderNodeTexVoronoi', {'Vector': m.coord('Object'), 'Scale': 17.}).outputs['Distance']; p = m.ramp(po, [(.13, 1), (.24, 0)]); g = m.noise(shifted(m, m.coord('Object')), 1.4, 4, .65)
    c = m.mix(mu(late, .62), (.400, .262, .140), (.205, .118, .054)); c = m.mix(mu(p, .55), c, (.095, .050, .022)); c = m.mix(m.ramp(g, [(.38, 0), (.72, .55)]), c, (.150, .095, .050)); m.to('base', c).to('Normal', m.bump(m.math('ADD', mu(late, .4), mu(p, -.8)), .35, .008)); return m.m
def M_pin():
    """tuning pins: blued steel gone grey, fine rings of the lathe on the shank, the faces ground flat"""
    m = Mat('pinsteel', metal=1, rough=.36); mu = lambda a, b: m.math('MULTIPLY', a, b); o = m.coord('Object'); s = sep(m, o); w = shifted(m, o); a = m.noise(w, 1.7, 5, .68); b = m.noise(w, 11., 3, .7); ring = m.noise(comb(m, 0., 0., mu(s[2], 44.)), 1., 2, .6); hd = m.math('LESS_THAN', s[2], 1.06); gr = m.noise(m.mapping(w, (3, 3, 26)), 1., 2, .6)
    c = m.mix(m.ramp(a, [(.36, 0), (.66, 1)]), (.500, .505, .520), (.310, .322, .352)); c = m.mix(mu(m.ramp(b, [(.60, 0), (.74, 1)]), m.ramp(a, [(.50, 0), (.68, .55)])), c, (.170, .105, .060)); c = m.mix(mu(rnd(m), .30), c, (.330, .325, .318)); m.to('base', c).to('rough', m.math('ADD', .285, m.math('ADD', mu(a, .14), mu(b, .05)))).to('Normal', m.bump(m.math('ADD', mu(mu(ring, hd), 1.), mu(gr, .22)), .16, .006)); return m.m
def M_birch(name, axis=1, light=(.70, .485, .275), dark=(.45, .275, .135), gloss=.44, dust=.24):
    """close-grained hornbeam or birch, sawn small: fine lines along the grain, little rays across it, every piece from another plank"""
    m = Mat(name, rough=gloss, spec=.42); o = shifted(m, m.coord('Object'), 53.); s = sep(m, o); u, v, w = {0: (s[0], s[1], s[2]), 1: (s[1], s[0], s[2]), 2: (s[2], s[0], s[1])}[axis]; mu = lambda a, b: m.math('MULTIPLY', a, b)
    warp = m.noise(comb(m, mu(u, .16), mu(v, .5), mu(w, .5)), 1., 2, .5); v2 = m.math('ADD', v, mu(warp, .9)); ring = m.noise(comb(m, mu(u, .05), mu(v2, 5.2), mu(w, 2.6)), 1., 3, .6); line = m.noise(comb(m, mu(u, .55), mu(v2, 30.), mu(w, 30.)), 1., 3, .65); ray = m.noise(comb(m, mu(u, 5.5), mu(v, 26.), mu(w, 26.)), 1., 1, .4); fleck = m.ramp(ray, [(.66, 0), (.72, 1)])
    c = m.mix(m.ramp(ring, [(.33, 0), (.68, 1)]), light, tuple(a*.55+b*.45 for a, b in zip(light, dark))); c = m.mix(mu(m.ramp(line, [(.44, 0), (.66, 1)]), .42), c, dark); c = m.mix(mu(fleck, .45), c, dark); c = m.mix(mu(rnd(m), .42), c, tuple(q*.80 for q in light)); c, r, k = dusty(m, c, gloss, dust)
    m.to('base', c).to('rough', m.math('ADD', r, mu(m.math('SUBTRACT', line, .5), .22), None, True)).to('Normal', m.bump(m.math('ADD', line, mu(fleck, -.5)), .30, .006)); return m.m
def M_wire(name='wire', base=(.70, .695, .68), rough=.125, age=1.):
    """drawn steel: bright along its length, with a few dull patches and, away from the middle of the keyboard, brown freckles. While it rings (object property 'ring', keyed by strike) it catches the light from every side, as a swinging string does, so that its blur shows as a pale ribbon instead of fading out"""
    m = Mat(name, base=base, metal=1, rough=rough); w = m.n('ShaderNodeNewGeometry').outputs['Position']; o = m.mapping(w, (1, 1, .22)); a = m.noise(o, 1.5, 5, .7); b = m.noise(w, 13., 3, .7); ru = m.math('MULTIPLY', m.math('MULTIPLY', m.ramp(b, [(.60, 0), (.74, 1)]), m.ramp(a, [(.50, 0), (.68, 1)])), age); c = m.mix(m.math('MULTIPLY', ru, .60), m.mix(m.ramp(a, [(.4, 0), (.7, .4*(.3+.7*age))]), base, (.47, .455, .43)), (.20, .105, .05)); g = m.n('ShaderNodeAttribute', attribute_name='ring', attribute_type='OBJECT').outputs['Fac']; m.to('base', m.mix(g, c, (.62, .53, .42))).to('metal', m.math('SUBTRACT', 1., g)).to('rough', m.math('ADD', rough-.03, m.math('ADD', m.math('MULTIPLY', a, .05+.06*age), m.math('MULTIPLY', ru, .35)))); return m.m
def M_copper():
    """a bass string: copper wire wound close on steel. UV: u = length in cm"""
    m = Mat('wound', metal=1, rough=.30); u = sep(m, m.coord('UV')); s = m.math('SINE', m.math('MULTIPLY', m.math('ADD', u[0], m.math('MULTIPLY', u[1], .075)), TAU/.075)); w = m.n('ShaderNodeNewGeometry').outputs['Position']; a = m.noise(w, .9, 5, .7); c = m.mix(m.ramp(a, [(.36, 0), (.68, 1)]), (.80, .36, .19), (.42, .17, .085)); c = m.mix(m.ramp(m.math('MULTIPLY_ADD', s, .5, .5), [(0, .75), (.35, 0)]), c, (.10, .035, .018)); m.to('base', c).to('rough', m.math('MULTIPLY_ADD', a, .30, .16)).to('Normal', m.bump(s, .9, .012)); return m.m
def M_plate():
    """cast iron under bronze powder and satin varnish: fine even flakes that catch the light one by one, the skin of the sand under them, dust only in the corners"""
    m = Mat('plate', metal=.86, rough=.40, coat=.28, coat_rough=.24); mu = lambda a, b: m.math('MULTIPLY', a, b); o = m.coord('Object'); skin = m.noise(o, 5.5, 5, .62); pit = m.noise(o, 17., 3, .6); f1 = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 46.}); f2 = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 88.}); a, b = [m.n('ShaderNodeSeparateColor', {0: q.outputs['Color']}).outputs for q in (f1, f2)]
    c = m.mix(mu(m.math('POWER', a[0], 3.), .75), (.590, .385, .150), (.960, .730, .355)); c = m.mix(mu(m.math('POWER', b[0], 3.), .60), c, (.340, .200, .070)); ao = m.n('ShaderNodeAmbientOcclusion', {'Distance': .55}, samples=3).outputs['AO']; cn = m.ramp(ao, [(.25, .60), (.62, 0)]); c = m.mix(cn, c, (.150, .095, .045)); c, r, k = dusty(m, c, .38, .22, (.36, .31, .23), 3.)
    m.to('base', c).to('metal', mu(m.math('SUBTRACT', 1., m.math('MAXIMUM', k, mu(cn, .6))), .88)).to('rough', m.math('ADD', r, mu(b[1], .12), None, True)); n0 = m.bump(m.math('ADD', skin, mu(pit, .30)), .34, .034); fb = m.n('ShaderNodeBump', {'Height': m.math('ADD', a[1], mu(b[2], .5)), 'Strength': .30, 'Distance': .0055, 'Normal': n0}).outputs[0]; m.to('Normal', fb); m.t.links.new(n0, m.b.inputs['Coat Normal']); return m.m
def M_spruce():
    """the soundboard: quarter-sawn spruce, straight fine rings running up to the right, two or three planks glued edge to edge, under old amber varnish. Kept dark: it is the ground on which the hammers are seen"""
    m = Mat('spruce', rough=.42, coat=.55, coat_rough=.11); o = m.mapping(m.coord('Object'), (1, 1, 1), (0, math.radians(43), 0)); s = sep(m, o); mu = lambda a, b: m.math('MULTIPLY', a, b); u, v = s[0], s[2]; q = m.math('DIVIDE', v, 8.3); fr = m.math('FRACT', q); k = white(m, m.math('FLOOR', q)); bend = m.noise(comb(m, mu(u, .010), k, 0.), 1., 1, .5); dens = m.noise(comb(m, mu(v, .55), mu(k, 11.), 0.), 1., 4, .62); vv = m.math('ADD', v, m.math('ADD', mu(bend, .55), mu(dens, 2.6))); f = m.math('FRACT', m.math('MULTIPLY_ADD', vv, 7.0, mu(k, 7.)))
    late = m.ramp(f, [(0, .0), (.62, .04), (.84, .75), (.90, 1.), (.955, .10), (1., 0.)]); fib = m.noise(comb(m, mu(u, .35), mu(v, 48.), 0.), 1., 3, .7); silk = m.noise(comb(m, mu(u, 4.5), mu(v, .8), k), 1., 3, .6); c = m.mix(mu(k, .45), (.128, .064, .0225), (.096, .046, .0155)); c = m.mix(mu(late, .70), c, (.044, .018, .0060)); c = m.mix(mu(m.ramp(fib, [(.46, 0), (.70, 1)]), .22), c, (.10, .044, .014)); c = m.mix(mu(m.ramp(silk, [(.55, 0), (.72, 1)]), .10), c, (.36, .21, .085))
    ed = m.math('MINIMUM', fr, m.math('SUBTRACT', 1., fr)); c = m.mix(m.ramp(ed, [(0, .85), (.0035, 0)]), c, (.030, .012, .004)); m.to('base', c).to('Normal', m.bump(m.math('ADD', mu(late, .3), mu(fib, .5)), .10, .004)); m.t.links.new(m.bump(m.noise(m.coord('Object'), .55, 3), .10, .05), m.b.inputs['Coat Normal']); return m.m
# ================================================================== the hammer
STAPLE = .46                                                      # the staple sits this far from the end of the felt
def size_of(m):
    """felt and wood of note m, thinner and lighter towards the treble"""
    t = (m-21)/87; return dict(t=t, W=1.10 if m <= BASS else lerp(1.17, 1.07, t), cap=lerp(1.60, .70, t**.9), H=lerp(1.58, 1.00, t), hm=lerp(1.03, .84, t), end=lerp(4.35, 3.75, t), n=nstr(m))
def outlines(q, fine=1):
    """a = distance behind the nose, w = height above the axis of the head. -> felt, moulding with the red felt on it, moulding (all from the upper tail over the nose to the lower tail)"""
    cap, H, hm, end = q['cap'], q['H'], q['hm'], q['end']; am = cap+.62; aw = end-.25; ph = np.linspace(0, math.pi/2, 60); a1 = am*(1-np.cos(ph)); h1 = H*np.sin(ph)**1.15; a2 = np.linspace(am, end, 60)[1:]; k = (a2-am)/(end-am); he = hm+.150; h2 = H+(he-H)*(k**1.75*(1.6-.6*k)); half = np.stack([np.r_[a1, a2], np.r_[h1, h2]], -1); full = np.vstack([half[::-1], (half*[1, -1])[1:]])
    def wood(off, tip): a = np.linspace(0, 1, 70); A = cap-tip+(end-cap+tip)*a**1.6; x = A-cap+tip; e = .34; h = np.where(x < e, e*.92*np.sqrt(np.clip(1-(1-x/e)**2, 0, 1)), e*.92+(hm+off-e*.92)*np.sin(np.clip((x-e)/(aw-cap+tip-e), 0, 1)*math.pi/2)**.9); h[0] = 0; hh = np.stack([A, h], -1); return np.vstack([hh[::-1], (hh*[1, -1])[1:]])
    def res(P): L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; return np.stack([np.interp(TT*L[-1], L, P[:, k]) for k in (0, 1)], -1)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(full, axis=0), axis=1))]; ts = np.interp(-(end-STAPLE), -full[:len(full)//2+1, 0], L[:len(full)//2+1])/L[-1]; TT = np.r_[np.linspace(0, 1, 129 if fine else 81), ts+np.array([-.019, -.013, -.0095, -.0065, -.0035, 0, .0035, .0065, .0095, .013, .019])]; TT = np.unique(np.round(np.r_[TT[TT < .4999], 1-TT[TT < .4999], .5], 6)); N = len(TT); F = res(full); Wd = res(wood(0., 0.)); Rd = Wd.copy(); T = np.gradient(Wd, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; nn = np.stack([T[:, 1], -T[:, 0]], -1); nn *= np.where((nn@[-1, 0])[:, None]*0+np.sign(nn[N//2]@np.array([-1., 0]))+0. >= 0, 1, -1); s = np.abs(2*TT-1); Rd += nn*(.125*(1-sm((s-.52)/.14)))[:, None]; return F, Rd, Wd
def hammer_mesh(name, m, mats, c, seed=0, dens=1.):
    """felt 0, red under-felt 1, birch along the head 2, birch along the shank 3, steel 4, leather 5, green felt 6, brass 7, glue 8. The axle is the origin, the nose touches the strings"""
    q = size_of(m); W = q['W']; F, Rd, Wd = outlines(q, dens); N = len(F); yz = lambda P: np.stack([1.4-P[:, 0], RADIUS+P[:, 1]], -1); r = np.random.default_rng(seed+5); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(F, axis=0), axis=1))]; S = L-L[N//2]
    T = np.gradient(F, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; n2 = np.stack([-T[:, 1], T[:, 0]], -1); n2 *= 1 if n2[N//2, 0] < 0 else -1; ng = np.stack([-n2[:, 0], n2[:, 1]], -1)                                    # normals in (y, z)
    grooves = {3: (-SP, 0, SP), 2: (-.17, .17), 1: (0.,)}[q['n']]; gw = {3: .052, 2: .085, 1: .15}[q['n']]; xs = np.unique(np.round(np.r_[np.linspace(-.5, .5, 13 if dens else 7)*W, [(g+d*gw) for g in grooves for d in ((-2, -1.2, -.6, 0, .6, 1.2, 2) if dens else (-1.4, 0, 1.4))], [g+d for g in (-.15, .15) for d in (-.055, -.025, 0, .025, .055)], [s_*(W/2-e) for s_ in (-1, 1) for e in (.004, .012, .025, .045, .07)]], 4)); xs = xs[np.abs(xs) <= W/2]; J = len(xs); X_, S_ = np.meshgrid(xs, S, indexing='xy'); rr = .075; e = np.maximum(0, np.abs(X_)-(W/2-rr)); edge = rr-np.sqrt(np.maximum(0, rr*rr-e*e))
    ln = .74+.10*q['t']; kk = int(np.argmin(np.abs(F[:N//2, 0]-(end-STAPLE)))) if (end := q['end']) else 0; ds = S_-S[kk]; pull = .017*np.exp(-(ds/.060)**2)*np.clip((.24-np.abs(X_))/.08, 0, 1)+.036*sum(np.exp(-((X_-g)/.050)**2-(ds/.055)**2) for g in (-.15, .15))-.007*np.exp(-((np.abs(ds)-.13)/.05)**2)*np.clip((.26-np.abs(X_))/.1, 0, 1); along = np.exp(-(np.abs(S_)/ln)**3.); gr = sum(np.exp(-((X_-g)/gw)**2) for g in grooves); lump = rnoise(np.stack([X_*1.0, S_, S_*0+seed], -1).reshape(-1, 3), 1.1, seed+1, 3).reshape(X_.shape)*.024+rnoise(np.stack([X_, S_, S_*0+seed+9], -1).reshape(-1, 3), 4.5, seed+2, 2).reshape(X_.shape)*.006; out = .042*along*(1-np.clip(gr, 0, 1))-edge+lump*(1-along)-pull
    P = yz(F)[:, None, :]+ng[:, None, :]*out[..., None]; V = np.stack([X_, P[..., 0], P[..., 1]], -1).reshape(-1, 3); dirt = (along*np.clip(gr*1.05+.16, 0, 1)*.80).ravel(); fc = grid_faces(N, J); parts = [(V, fc[:, ::-1], 0, True, np.stack([S_, X_], -1).reshape(-1, 2), dirt)]
    # the cut sides: rings from the outer edge in to the red felt, then the red felt, then wood
    K = 6 if dens else 4
    for sg, j in ((-1, 0), (1, J-1)):
        A = np.stack([np.full(N, sg*W/2), P[:, j, 0], P[:, j, 1]], -1); B = np.column_stack([np.full(N, sg*W/2), yz(Rd)]); t = np.linspace(0, 1, K)[None, :, None]; G = A[:, None]*(1-t)+B[:, None]*t; dep = np.linalg.norm(A-B, axis=1)[:, None]*t[..., 0]; bul = .016*np.sin(np.clip(t[..., 0], 0, 1)*math.pi)*np.minimum(1, dep.max(1)[:, None]/.5)+rnoise(np.stack([S[:, None]+0*dep, dep*3, dep*0+sg*7+seed], -1).reshape(-1, 3), 2.2, seed+4, 2).reshape(dep.shape)*.010*np.sin(t[..., 0]*math.pi); G[..., 0] += sg*bul; f = grid_faces(N, K); parts.append((G.reshape(-1, 3), f if sg < 0 else f[:, ::-1], 0, True, np.stack([S[:, None]+0*dep, 5+dep], -1).reshape(-1, 2), None))
        C = np.column_stack([np.full(N, sg*(W/2-.012)), yz(Wd)]); B2 = B.copy(); B2[:, 0] = sg*(W/2-.004); G = np.stack([B, B2, C], 1); f = grid_faces(N, 3); parts.append((G.reshape(-1, 3), f if sg < 0 else f[:, ::-1], 1, True))
    # the tail ends of the felt, cut square on the wood
    for i in (0, N-1):
        b = yz(Wd)[i]; v = np.vstack([np.stack([xs, P[i, :, 0], P[i, :, 1]], -1), [(W/2, *b), (-W/2, *b)]]); f = list(range(J+2)); parts.append((v, [f if i else f[::-1]], 0, False))
    hm, cap, end = q['hm'], q['cap'], q['end']; half = Wd[N//2:][::3]; half[0, 1] = 0; low = half[1:]; tail = [tuple(p) for p in fil([(end+.1, -hm), (6.43, -hm), (6.72, -hm+.31), (6.72, hm-.31), (6.43, hm), (end+.1, hm)], [0, .16, .13, .13, .16, 0], 4)]; up = (low*[1, -1])[::-1]; o = np.vstack([half[:1], low, tail, up]); rb = (.004+.050*sm((o[:, 0]-end+.02)/.14))[::-1]; o = np.stack([1.4-o[:, 0], RADIUS+o[:, 1]], -1); parts.append(prism(o[::-1], -W/2+.014, W/2-.014, rb, 9, 3, .30, seed))
    hs = lambda a: np.interp(a, F[N//2:, 0], -F[N//2:, 1])
    a = end-STAPLE; w = float(hs(a)); sl = float((hs(a+.05)-hs(a-.05))/.1); stp = (1.4-a, RADIUS+w, math.atan(-sl))      # where the staple goes: (y, z, slope of the felt there)
    ysh = 1.4-LH; top = RADIUS-hm; zz = np.linspace(1.0, top+.3, 12); parts.append(rod([(0, ysh, z) for z in zz], .272, 3, 18)); parts.append(turn(fil([(.40, top+.02), (.345, top-.035), (.272, top-.13)], .05, 4), 'z', 18, 8, (0, ysh, 0)))
    # butt, catcher, their leather and felt
    parts.append(prism([(.42, -.45), (.42, .45), (-1.6, 1.15), (-3.0, 2.15), (-4.75, 2.05), (-5.0, .75), (-3.6, .1), (-2.2, -.95), (-.5, -1.0)][::-1], -.43, .43, .04, 2)); parts.append(turn([(.0, -.45), (.12, -.45), (.12, .45), (0, .45)], 'x', 12, 7)); parts.append(prism([(-2.25, -1.0), (-3.62, .05), (-3.75, -.12), (-2.42, -1.18)][::-1], -.36, .36, .02, 5)); parts.append(box((.72, .5, .12), (0, .05, .62), .03, 6, 2, (.42, 0, 0)))
    parts.append(rod([(0, -4.7, 1.2), (0, -7.0, .75)], .17, 3, 12)); parts.append(prism([(-6.7, 1.65), (-7.45, 1.55), (-7.75, -.1), (-6.95, -.3)], -.42, .42, .05, 2)); parts.append(prism([(-7.46, 1.58), (-7.60, 1.55), (-7.92, -.15), (-7.76, -.12)], -.40, .40, .02, 5)); parts = [spin_y(p, -math.atan(SLANT), RADIUS) if m <= BASS and i < 0 else p for i, p in enumerate(parts)]
    if m <= BASS:                                                      # bass hammers are bored to the slant of their strings: only the head turns, on its own long axis
        for i, p in enumerate(parts):
            if np.asarray(p[0])[:, 2].min() > RADIUS-hm*2.2 and np.asarray(p[0])[:, 1].max() > -3.9: parts[i] = spin_y(p, -math.atan(SLANT), RADIUS)
    ob = solid(name, parts, mats, c, 36); ob['faces'] = len(ob.data.polygons); ob['staple'] = stp; return ob
def fuzz(name, src, n, mat, c, seed=0, mats=(0,), length=(.016, .062), rad=.0014, lift=.33, above=None):
    """real fibres on the felt faces of src: matted, a few standing out. One shared data block"""
    me = src.data; me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3); mi = np.empty(len(T), np.int32); me.loop_triangles.foreach_get('material_index', mi); T = T[np.isin(mi, mats)]; co = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); T = T if above is None else T[co[T].mean(1)[:, 2] > above]; A, B, C = co[T[:, 0]], co[T[:, 1]], co[T[:, 2]]; nn = np.cross(B-A, C-A); ar = np.linalg.norm(nn, axis=1); nn /= ar[:, None]+1e-12; r = np.random.default_rng(seed); k = r.choice(len(T), n, p=ar/ar.sum()); u, v = r.random(n), r.random(n); f = u+v > 1; u[f], v[f] = 1-u[f], 1-v[f]; P = A[k]+(B[k]-A[k])*u[:, None]+(C[k]-A[k])*v[:, None]; N = nn[k]
    d = r.normal(0, 1, (n, 3)); d -= N*(d*N).sum(1)[:, None]; d /= np.linalg.norm(d, axis=1)[:, None]; l = length[0]+(length[1]-length[0])*r.random(n)**2.8; wild = (r.random(n) < .003)[:, None]; l = np.where(wild[:, 0], l*1.6, l); up = np.where(wild, r.uniform(.4, 1.0, (n, 1)), r.uniform(.05, lift, (n, 1))); side = np.cross(N, d); t = np.linspace(0, 1, 4)[None, :, None]; cu = r.normal(0, .20, (n, 1)); cu2 = r.normal(0, .10, (n, 1)); Q = P[:, None]+l[:, None, None]*(d[:, None]*t+(side*cu)[:, None]*t*t+(side*cu2)[:, None]*np.sin(t*5)+(N*up)[:, None]*np.sin(t*math.pi*.62))-N[:, None]*.006
    h = bpy.data.hair_curves.new(name); h.add_curves([4]*n); h.attributes['position'].data.foreach_set('vector', Q.astype(np.float32).ravel()); a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', (rad*r.uniform(.6, 1.25, (n, 1))*np.array([[1, 1, .85, .35]])).astype(np.float32).ravel()); h.materials.append(mat); return h

# ================================================================== everything
class Action:
    def __init__(s): s.H, s.D, s.S, s.T0 = {}, {}, {}, {}; s.rest = theta(REST); s.base = {}
    def build(s, notes=range(LO, HI+1), fibres=1.):
        s.notes = list(notes); s.c = c = coll('piano_action'); s.hid = coll('piano_lib', hidden=True); r = np.random.default_rng(3)
        s.felt = M_felt(); s.red = M_dyed('redfelt', (.300, .040, .034), .22); s.green = M_dyed('greenfelt', (.050, .105, .072), .3); s.birch = M_birch('birchy', 1, (.66, .47, .28), (.43, .27, .14)); s.core = M_moulding(); s.stap = M_metal('staple', (.80, .79, .77), .33, .3); s.birchz = M_birch('birchz', 2, (.60, .42, .245), (.38, .235, .12), .40); s.steel = M_metal('actsteel', (.60, .59, .57), .22, .3); s.leather = Mat('leather', base=(.42, .27, .14), rough=.85, sheen=.2).m; s.brass = M_metal('actbrass', (.80, .56, .24), .17, .2, 'Z', .45, (.42, .24, .08)); s.glue = Mat('glue', base=(.42, .20, .06), rough=.25, coat=.4).m
        s.wire = M_wire(); s.wire1 = M_wire('wire_hero', age=.22); s.coilw = M_wire('coilwire', (.74, .73, .71), .17, .3); s.copper = M_copper(); s.iron = M_plate(); s.nickel = M_metal('actnickel', (.66, .64, .60), .24, .5, 'X', .30, (.40, .35, .27)); s.screw = M_metal('screwsteel', (.50, .50, .50), .30, .6, 'X', .4, (.20, .15, .10)); s.slotd = M_metal('slotfloor', (.10, .09, .08), .55, .2); s.dark = Mat('slot', base=(.012, .010, .008), rough=.8).m; s.alu = M_metal('rail', (.66, .65, .63), .34, 1.6, 'X'); s.pin = M_pin(); s.pinw = M_metal('pinworn', (.70, .695, .68), .27, .2)
        s.hammers(r, fibres); s.dampers(r, fibres); s.strings(); s.pins(r); s.plate(); s.rails(); s.board(); s.lamps = None; return s
    # ---------------------------------------------------------------- the moving parts
    def hammers(s, r, fibres):
        """eleven sizes; from E4 to C6 each size exists three times over, so that neighbours never share a face"""
        mats = [s.felt, s.red, s.birch, s.birchz, s.stap, s.leather, s.green, s.brass, s.glue, s.core]; fm = Mat('wool', rough=.80, spec=.20); fr = fm.n('ShaderNodeHairInfo').outputs['Random']; fm.to('base', fm.mix(fr, (.800, .725, .600), (.950, .900, .810))); s.wool = fm.m; hero = [(64, 70), (71, 77), (78, 84)]; groups = [(a, b, None) for a, b in ((21, 30), (31, 40), (41, 49), (50, 56), (57, 63), (85, 88), (89, 97), (98, 108))]+[(a, b, k) for a, b in hero for k in range(3)]
        P = catmull([(-.15, 0, -.10), (-.152, 0, -.02), (-.135, 0, .010), (-.05, 0, .015), (.05, 0, .015), (.135, 0, .010), (.152, 0, -.02), (.15, 0, -.10)], 4); stp = solid('staple', [rod(P, .0235, 0, 10, up=(0, 1, 0))], [s.stap], s.hid, 60)
        for g, (a, b, k) in enumerate(groups):
            mine = [m for m in s.notes if a <= m <= b and (k is None or m % 3 == k)]
            if not mine: continue
            src = hammer_mesh(f'hammer{g}', round((a+b)/2) if b > 30 else 26, mats, s.hid, seed=g*3, dens=int(k is not None or 57 <= a <= 88)); n = int((38000 if k is not None else 12000 if 57 <= a <= 88 else 4000)*fibres); hair = fuzz(f'wool{g}', src, n, s.wool, s.hid, g, above=RADIUS-.35) if n else None; y, z, sl = src['staple']
            for m in mine:
                o = bpy.data.objects.new(f'hammer_{m}', src.data); link(o, s.c); o.location = (X(m)+r.uniform(-.018, .018), PIVOT[0], PIVOT[1]); e = r.normal(0, .0032); s.T0[m] = s.rest+e; o.rotation_euler = (s.T0[m], r.normal(0, .0016), r.normal(0, .0075)); s.H[m] = o; o.cycles.use_motion_blur = True; o.cycles.motion_steps = 3
                q = bpy.data.objects.new(f'staple_{m}', stp.data); link(q, s.c); q.parent = o; q.location = (r.uniform(-.035, .035), y+r.uniform(-.02, .02), z-.004+r.uniform(-.004, .006)); q.rotation_euler = (sl, r.normal(0, .03), r.uniform(-.105, .105)); q.cycles.motion_steps = 3
                if hair: h = bpy.data.objects.new(f'wool_{m}', hair); link(h, s.c); h.parent = o; h.cycles.use_motion_blur = True; h.cycles.motion_steps = 3
    def dampers(s, r, fibres):
        """barrel of birch on a steel wire, red felt, cream felt on the strings. The lever's axle (y -10, z -35) is the origin"""
        mats = [s.birch, s.steel, s.red, s.felt, s.green, s.dark, s.birchz]; s.DP = (-10., -35.); y0, z0 = s.DP; s.lift = .75/15.5
        for g, (a, b, h, w) in enumerate([(21, 30, 3.9, 1.08), (31, 49, 3.7, 1.08), (50, 60, 3.6, 1.06), (61, 72, 3.2, 1.04), (73, 81, 2.8, 1.02), (82, LAST_DAMPER, 2.3, 1.0)]):
            mine = [m for m in s.notes if a <= m <= b]
            if not mine: continue
            top = -18.05-z0; zc = top-min(h*.42, 1.35); yy = lambda y: y-y0; f = lambda y0_, y1_, col, zt=0., wd=w, rr=.07, mk=(): feltbox((wd, y1_-y0_, h-zt), (0, yy((y0_+y1_)/2), top-h/2), rr, col, 8, g*5+col, .013, mk); p = [f(-9.50, YS, 3, 0., w, .085, {3: (-SP, 0, SP), 2: (-.17, .17), 1: (0.,)}[nstr(a)] if b > BASS else ()), f(-9.83, -9.46, 2, .05, w-.035, .05)]
            bar = fil([(0, -12.05), (.50, -12.05), (.53, -11.95), (.53, -9.88), (.48, -9.81), (0, -9.81)], [0, .05, .08, .05, .03, 0], 4); p.append(turn([(q, yy(t)) for q, t in bar], 'y', 30, 0, (0, 0, zc))); p += slot_screw(.13, .05, 1, 5, (0, yy(-12.04), zc), FRONT_ROT, .6, seg=20); p.append(turn([(.0, 0), (.115, 0), (.135, .012), (.0, .013)], 'z', 14, 5, (0, yy(-11.35), zc+.522)))
            wz = np.array([zc+.72, zc, 17.-z0-35, 10.5, 9.3, 8., .3]); wz[2] = zc-2.; jog = .69-(SLANT*(ZH-z0-zc) if b <= BASS else 0.); wx = np.array([0, 0, 0, 0, jog*.95, jog, jog]); wy = np.array([-11.35, -11.35, -11.3, -11.1, -10.9, -10.6, -10.2]); p.append(rod(catmull(np.stack([wx, wy-y0, wz], -1), 8), .105, 1, 10)); p.append(box((.44, 1., 2.4), (jog, .1, -.6), .06, 6))
            if b <= BASS: p = [spin_y(q, -math.atan(SLANT), zc) if np.asarray(q[0])[:, 2].min() > 10 else q for q in p]
            src = solid(f'damper{g}', p, mats, s.hid, 36); hair = fuzz(f'dwool{g}', src, int(4000*fibres), s.wool, s.hid, 40+g, (3,), length=(.015, .045)) if fibres else None
            for m in mine:
                o = bpy.data.objects.new(f'damper_{m}', src.data); link(o, s.c); o.location = (X(m)+r.uniform(-.028, .028)+(SLANT*(-ZH+z0+zc)*-1 if m <= BASS else 0), y0, z0+float(np.clip(r.normal(0, .028), -.05, .05))); o.rotation_euler = (0, r.normal(0, .0015), r.normal(0, .016)); s.D[m] = o; o.cycles.motion_steps = 3
                if m in (BASS, BASS+1): o.scale.x = .56                                                                                  # where the slanting strings meet the upright ones the dampers are cut narrow
                if hair: q = bpy.data.objects.new(f'dwool_{m}', hair); link(q, s.c); q.parent = o; q.cycles.motion_steps = 3
    # ---------------------------------------------------------------- strings and pins
    def pin_at(s, m, r):
        """foot of the pin of string r (0 the lowest row) on the plate, and the x of its string"""
        n = nstr(m); z = float(row(m, r+(3-n)*.5)); off = {3: (SP, 0, -SP), 2: (.17, -.17), 1: (0,)}[n][r]; xs = X(m)+off+(SLANT*(ZH-z) if m <= BASS else 0.)*1.; return np.array([xs+PIN_R+.05, YP, z]), X(m)+off
    def strings(s):
        ca, sa = math.cos(PIN_TILT), math.sin(PIN_TILT)
        for m in s.notes:
            parts, n, zv = [], nstr(m), float(ZV(m)); w = wire_r(max(m, 50)); y = YS+(w if m > BASS else wound_r(m)); L = float(LEN(m)); bot = max(zv-L-3.4, -84.) if m > BASS else -78.; lean = .030 if m <= 60 else .012
            for r in range(n):
                p, x = s.pin_at(m, r); sx = (lambda z: x+SLANT*(ZH-z)) if m <= BASS else (lambda z: x); a = (p[0]-PIN_R-.05, YP-COIL0*ca, p[2]+COIL0*sa); zb = zv+PB; pts = [a, (sx(zb), -8.36, zb), (sx(zv), y, zv)]; head = fil(pts+[(sx(zv-.55), y, zv-.55)], .5, 5); zz = np.r_[np.arange(zv-.55, max(zv-7.5, bot), -.35), np.arange(max(zv-7.5, bot), max(-26., bot), -.8), np.linspace(max(-26., bot), bot, 12)]; tail = [(sx(z), y+(lean*max(0, ZH-z-3) if m > BASS else -.006*max(0, ZH-z)), z) for z in zz[1:]]; path = np.vstack([head, tail])
                if m > BASS: parts.append(rod(path, w, 2 if 62 <= m <= 86 else 0, 12 if 62 <= m <= 86 else 6, True))
                else:                                                  # steel to just below the V-bar, then the copper
                    cut = zv-1.9; st = path[path[:, 2] > cut-.6]; cu = np.vstack([[(sx(cut), y, cut)], path[path[:, 2] < cut-.05]]); cu = resample(cu, 1.1)[0]; R = np.full(len(cu), wound_r(m)); R[0] = .06; R = np.r_[R[:1], wound_r(m)*.86, R[1:]]; cu = np.vstack([cu[:1], cu[0]+(cu[1]-cu[0])*.10, cu[1:]]); parts += [rod(st, .052, 0, 8), rod(cu, R, 1, 14)]
            o = solid(f'strings_{m}', parts, [s.wire, s.copper, s.wire1], s.c, 60); s.S[m] = o; o['ring'] = 0.
    def pins(s, r):
        """tuning pin and coil in one: a round shank from which four tapering faces are ground, three close turns of wire, the end tucked into the eye"""
        lib = []; R = PIN_R+.049; pit = .104
        for k, tw in enumerate((.10, .55, .98, 1.32, .10, .98)):
            bm = bmesh.new(); seg = 36; pr = [(PIN_R, -.05), (PIN_R, 1.03), (PIN_R-.004, 1.045), (PIN_R-.013, 1.055), (PIN_R-.013, 2.20)]; rings = [[bm.verts.new((q*math.cos((j+.5)/seg*TAU), q*math.sin((j+.5)/seg*TAU), z)) for j in range(seg)] for q, z in pr]; [bm.faces.new((A[j], A[(j+1) % seg], B[(j+1) % seg], B[j])) for A, B in zip(rings, rings[1:]) for j in range(seg)]; bm.faces.new(rings[-1]); tau = math.atan((PIN_R-.013-.236)/1.02); flats = []
            for j in range(4):
                a = tw+j*math.pi/2; q = bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], dist=1e-5, plane_co=(.236*math.cos(a), .236*math.sin(a), 2.20), plane_no=(math.cos(a)*math.cos(tau), math.sin(a)*math.cos(tau), math.sin(tau)), clear_outer=True); ed = [e for e in q['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]; bmesh.ops.contextual_create(bm, geom=ed)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); E = [e for e in bm.edges if len(e.link_faces) == 2 and min(v.co.z for v in e.verts) > 1.06 and e.calc_face_angle(0) > math.radians(16)]; q = bmesh.ops.bevel(bm, geom=E, offset=.020, segments=2, profile=.5, affect='EDGES', clamp_overlap=True); nw = set(q['faces']); bm.verts.index_update(); v = np.array([p.co[:] for p in bm.verts]); A = [p for p in bm.faces if p not in nw]; big = [p for p in A if p.calc_area() > .05 and max(w.co.z for w in p.verts) > 1.4 or abs(p.normal.z) > .9]; ix = lambda L: [[w.index for w in p.verts] for p in L]
            parts = [(v, ix(big), 0, False), (v, ix([p for p in A if p not in big]), 0, True), (v, ix(nw), 2, True)]; bm.free()
            turns = 3.+[.12, .30, .22, .40, .34, .05][k]; t = np.linspace(0, turns*TAU, int(turns*22)); P = np.stack([R*np.cos(math.pi-t), R*np.sin(math.pi-t), COIL0+pit*t/TAU+.0025*np.sin(t*2.3+k)], -1); th = math.pi-t[-1]; e = P[-1]; tg = np.array([math.sin(th), -math.cos(th), 0]); inn = np.array([-math.cos(th), -math.sin(th), 0]); up = np.array([0, 0, 1.]); P = np.vstack([P, [e+tg*.06+inn*.004+up*.020, e+tg*.115+inn*.045+up*.034, e+tg*.135+inn*.115+up*.040, e+tg*.135+inn*.24+up*.040]]); parts.append(rod(P, .0485, 1, 9))
            c0 = (e+tg*.135+up*.040); al = math.atan2(c0[1], c0[0]); u = np.array([math.cos(al), math.sin(al), 0]); w = np.array([-math.sin(al), math.cos(al), 0]); hole = np.array([u*(PIN_R*math.cos(math.asin(min(.9, abs(.082*math.cos(q))/PIN_R)))+.0025)+w*.082*math.cos(q)+up*(c0[2]+.082*math.sin(q)) for q in np.arange(18)/18*TAU]); parts.append((hole, [list(range(18))], 3, False))
            lib.append(solid(f'pin{k}', parts, [s.pin, s.coilw, s.pinw, s.dark], s.hid, 30))
        bush = solid('bushing', [turn(fil([(.30, .010), (.505, .010), (.520, .002), (.520, -.05)], [0, .01, .005, 0], 2), 'z', 32, 0), turn([(.519, .004), (.545, .0025)], 'z', 32, 1)], [M_endgrain(), s.dark], s.hid, 30)
        for m in s.notes:
            for k in range(nstr(m)):
                p, _ = s.pin_at(m, k); o = bpy.data.objects.new(f'pin_{m}_{k}', lib[r.integers(6)].data); link(o, s.c); o.location = p; o.rotation_euler = (math.pi/2-PIN_TILT+r.normal(0, .008), 0, r.normal(0, .010)); b = bpy.data.objects.new('bush', bush.data); link(b, s.c); b.location = (p[0], YP, p[2]); b.rotation_euler = (math.pi/2, 0, 0)
    # ---------------------------------------------------------------- iron, rails, wood
    def plate(s):
        xs = np.arange(X0+.15, X1-.1, .30); ms = np.clip(M_of(xs), 19, 110); zv = ZV(ms); parts = []; pr = []
        for x, z in zip(xs, zv):
            bd = .13*clamp((-2.62-(float(row(M_of(x), 2))+.56))/.25); f = fil([(-3.2, -2.75), (-5.9, -2.62), (YP-bd, -2.62), (YP-bd, -2.86), (YP, -2.94), (YP, z+2.35), (-7.62, z+1.0), (-8.86, z), (-8.55, z-.42), (-6.9, z-.75), (-5.6, z-1.1), (-3.2, z-1.1)], [0, .1, .13, .06, .06, .7, .5, .13, .25, .5, .3, 0], 6); pr.append(f)
        G = np.array([[(x, *p) for p in f] for x, f in zip(xs, pr)]); r = rnoise(G.reshape(-1, 3), .55, 4, 3).reshape(G.shape[:2])*.022; G[..., 1] += r*(np.abs(G[..., 1]+8.86) > .12); parts.append((G.reshape(-1, 3), grid_faces(len(xs), G.shape[1])[:, ::-1], 0, True))
        # struts between the sections: they stand just behind the strings and run down to the bottom of the plate
        for b in BREAKS:
            x, z = X(b), float(ZV(b)); sl = SLANT if b < 50 else 0.; o = [(-8.70, z+.3), (-8.62, -60.), (-8.62, -88.), (-3.4, -88.), (-3.4, z+.3)]; w = .27; v = prism(o, x-w, x+w, .10, 0); V = np.asarray(v[0]).copy(); V[:, 0] += sl*np.maximum(0, z-V[:, 2])*.35; k = np.clip((V[:, 1]+8.7)/3.5, 0, 1); V[:, 0] += (V[:, 0]-x-sl*np.maximum(0, z-V[:, 2])*.35)*k*1.6; parts.append((V, v[1], 0, True))
        # end posts of the casting, with their bosses
        for x, w in ((X0+1.35, 2.3), (X1-1.45, 2.5)): parts.append(box((w, 4.6, 86), (x, -6.0, -46.5), .35, 0, 4))
        # the lower web under the treble bridge, with the holes every founder leaves in it
        mm = np.linspace(66, 110, 90); zb = ZV(mm)-LEN(mm); G = np.array([[(X(m), *p) for p in fil([(-4.9, z-2.9), (-7.9, z-3.1), (-8.0, z-4.2), (-7.7, z-15.), (-5., z-15.)], [0, .3, .3, .3, 0], 5)] for m, z in zip(mm, zb)]); parts.append((G.reshape(-1, 3), grid_faces(len(mm), G.shape[1])[:, ::-1], 0, True))
        for m, k in ((104, 8.6), (96, 9.), (88, 9.5)): z = float(ZV(m)-LEN(m))-k; parts.append(turn([(1.35, -.05), (1.42, .22), (1.75, .28), (1.95, .16), (2.05, -.05)], 'z', 40, 0, (X(m), -7.80, z), FRONT_ROT)); parts.append(turn([(0, .02), (1.42, .02)], 'z', 40, 1, (X(m), -7.80, z), FRONT_ROT))
        s.casting = solid('plate', parts, [s.iron, s.dark], s.c, 40)
        # red felt under the strings, between the pressure bar and the first pins
        q = []
        for a, b in ((X(20.5), X(49.2)), (X(49.8), X(66.2)), (X(66.8), X(88.2)), (X(88.8), X(108.6))):
            x = np.arange(a, b, .22); m = M_of(x); zt = row(m, 0)-.86; zb = np.minimum(zt-.55, np.maximum(ZV(m)+PB+.62, zt-1.75)); G = np.array([[(u, *p) for p in fil([(YP+.02, t), (YP-.27, t-.02), (YP-.27, w+.02), (YP+.02, w)], [0, .08, .08, 0], 3)] for u, t, w in zip(x, zt, zb)]); g = sum(np.exp(-((x-(X(n)+o))/.07)**2) for n in range(LO, HI+1) for o in (-SP, 0, SP)); G[:, 1:-1, 1] += .05*np.clip(g, 0, 1)[:, None]+.02*rnoise(np.stack([x, x*0, x*0], -1), 1.5, 8, 2)[:, None]; q.append((G.reshape(-1, 3), grid_faces(len(x), G.shape[1])[:, ::-1], 0, True))
        s.strip = solid('stringfelt', q, [s.red], s.c, 50)
        # pressure bars, nickel on steel, screwed down between the notes
        q = []
        for a, b in ((LO-.45, 49.25), (49.75, 66.25), (66.75, 88.25), (88.75, HI+.45)):
            m = np.linspace(a, b, int((b-a)*4)); z = ZV(m)+PB; sec = np.array(fil([(-8.41, 0), (-8.41, .22), (-8.62, .43), (-9.08, .43), (-9.08, -.43), (-8.62, -.43), (-8.41, -.22), (-8.41, 0)], [0, .18, .16, .10, .10, .16, .18, 0], 4))[:-1]; n = len(sec); G = np.array([[(X(u), y, h+w) for y, w in sec] for u, h in zip(m, z)]); F = [list(f) for f in grid_faces(len(m), n, False, True)]+[list(range(n)), [(len(m)-1)*n+i for i in range(n)][::-1]]; q.append((G.reshape(-1, 3), F, 0, True)); r = np.random.default_rng(int(a))
            for u in np.arange(math.ceil(a)+1.5, b-.6, 4 if a > 60 else 5): q += slot_screw(.345, .15, 1, 2, (X(u), -9.075, float(ZV(u))+PB), FRONT_ROT, r.uniform(0, 3.1))
        s.bars = solid('pressurebar', q, [s.nickel, s.screw, s.slotd], s.c, 38)
        q = []; r = np.random.default_rng(12)
        for x, z in ((X0+1.4, -5.2), (X0+1.4, -14.), (X1-1.5, -5.6), (X1-1.5, -13.8), (X1-1.5, -30.), (X0+1.4, -32.)): q += slot_screw(.78, .30, 0, 1, (x, -8.30, z), FRONT_ROT, r.uniform(0, 3.1), seg=40); q.append(turn(fil([(1.0, 0), (.98, .05), (.70, .07)], .02, 3), 'z', 40, 0, (x, -8.30, z), FRONT_ROT))
        s.bolts = solid('platebolts', q, [s.screw, s.slotd], s.c, 38)
    def rails(s):
        """hammer rail (hung on the angle of the resting shanks), its felts pressed by eighty-eight shanks, brackets and their brass nuts, backchecks"""
        ys = 1.4-LH-.272; x = np.unique(np.r_[np.arange(X0+3.0, X1-3.0, .4), [X(m)+d for m in range(LO, HI+1) for d in (-.45, -.32, -.22, -.12, 0, .12, .22, .32, .45)]]); g = np.zeros_like(x)
        for m in range(LO, HI+1): d = np.abs(x-X(m)); g = np.maximum(g, np.where(d < .30, np.sqrt(np.maximum(0, .0784-d*d))-.17, 0)); g = np.maximum(g, .05*np.exp(-(d/.36)**2))
        z0, z1 = 5.2, 8.6; q = []
        def layer(y1, y0_, zt, zb, mi, press, rr=.12):
            pr = fil([(y0_, zt), (y1, zt), (y1, zb), (y0_, zb)], [0, rr, rr, 0], 4); G = np.array([[(u, y-(p*press if y > y1-.10 else 0), z) for y, z in pr] for u, p in zip(x, g)]); n = G.shape[1]; q.append((G.reshape(-1, 3), grid_faces(len(x), n)[:, ::-1], mi, True)); q.append((G[[0, -1]].reshape(-1, 3), [list(range(n)), [n+i for i in range(n)][::-1]], mi, False))
        layer(ys+.05, ys-.36, z1+.12, z0+.10, 1, 1.); layer(ys-.34, ys-.60, z1+.20, z0-.02, 0, 0., .05)
        sec = np.array(fil([(ys-.60, z0+.3), (ys-.60, z1+.22), (ys-1.15, z1+.30), (ys-2.05, z1-.45), (ys-2.30, z0+1.2), (ys-1.9, z0+.1), (ys-1.0, z0-.1), (ys-.60, z0+.3)], [0, .10, .5, .7, .7, .5, .3, 0], 7))[:-1]; n = len(sec); xx = np.array([X0+2.9, X0+2.95, X1-2.95, X1-2.9]); G = np.array([[(u, *p) for p in sec] for u in xx]); q.append((G.reshape(-1, 3), [list(f)[::-1] for f in grid_faces(4, n, False, True)]+[list(range(n)), [3*n+i for i in range(n)][::-1]], 2, True)); s.rail = solid('hammerrail', q, [s.red, s.green, s.alu], s.c, 40); s.rail.location = (0, *PIVOT); s.rail.rotation_euler = (s.rest, 0, 0)
        # action brackets, black japanned iron, with the brass nut that holds the action to the plate
        blk = Mat('japan', base=(.022, .020, .019), rough=.34, coat=.5, coat_rough=.12); c_, r_, k_ = dusty(blk, (.022, .020, .019), .34, .8); blk.to('base', c_).to('rough', r_); q = []
        s.brackets = []
        for nm, xb in (('left', X0+2.1), ('49', X(49.5)), ('88', X(88.5)), ('right', X1-2.2)):
            q = [prism([(-20.8, -46.), (-20.6, -30.), (-20.95, -20.), (-20.95, -13.6), (-21.35, -12.2), (-22.05, -12.2), (-22.45, -13.6), (-22.5, -24.), (-23.0, -46.)][::-1], xb-.33, xb+.33, .09, 0)]; zb = -13.05; q.append(rod([(xb, -8.6, zb), (xb, -23.0, zb)], .20, 1, 14)); q.append(turn(fil([(.2, 0), (.56, 0), (.56, .10), (.2, .10)], .02, 3), 'y', 28, 3, (xb, -20.95, zb))); q.append(turn(fil([(.2, -23.35), (.34, -23.35), (.46, -23.25), (.60, -22.95), (.60, -22.70), (.44, -22.60), (.44, -22.46), (.2, -22.46)], [0, .05, .06, .08, .08, .04, .03, 0], 4), 'y', 36, 2, (xb, 0, zb)))
            s.brackets.append(solid('bracket_'+nm, q, [blk.m, s.steel, s.brass, s.red], s.c, 36)); s.brackets[-1].hide_render = nm in ('49', '88')     # the hammers stand at one even pitch (piano_dims), so there is no gap in the row for these two
        # below, in the dark: flange rail, backchecks with green felt, bridle wires
        w = M_birch('railwood', 0, (.50, .33, .18), (.30, .18, .085), .5); q = [box((X1-X0-6, 1.6, 4.2), ((X0+X1)/2, -10.5, -32.6), .15, 0, 3), box((X1-X0-6, 3.2, 1.4), ((X0+X1)/2, -17.4, -39.0), .15, 0, 3)]; solid('flangerail', q, [w], s.c)
        a = math.radians(14); p = [prism([(-19.35, -28.6), (-20.2, -28.4), (-20.95, -31.9), (-20.05, -32.1)], -.42, .42, .05, 0), prism([(-19.16, -28.75), (-19.36, -28.68), (-20.06, -32.0), (-19.86, -32.05)], -.40, .40, .03, 1), rod(catmull([(0, -20.3, -30.6), (0, -20.7, -33.), (0, -19.6, -38.)], 6), .10, 2, 8), rod(catmull([(.45, -18.7, -33.5), (.45, -19.2, -35.), (.45, -18.6, -38.)], 6), .06, 2, 6), box((.55, .06, 2.2), (.42, -18.65, -32.6), .02, 3), box((.55, .9, .18), (0, 0, 0), .02, 0)][:5]; src = solid('backcheck', p, [s.birchz, s.green, s.steel, s.red], s.hid)
        for m in s.notes: o = bpy.data.objects.new(f'check_{m}', src.data); link(o, s.c); o.location = (X(m), 0, 0)
    def board(s):
        o = rbox('soundboard', (X1-X0-1, .9, 96), 0, M_spruce(), s.c, 1, ((X0+X1)/2, -3.55, -51.)); mp = M_birch('bridge', 0, (.55, .37, .20), (.34, .20, .095), .42)
        mm = np.linspace(52, 109.4, 150); zb = ZV(mm)-LEN(mm); ok = zb > -82; mm, zb = mm[ok], zb[ok]; G = np.array([[(X(m), y, z+dz) for y, dz in fil([(-4., 1.45), (-7.6, 1.45), (-8.72, .75), (-8.80, 0), (-8.72, -.75), (-7.6, -1.45), (-4., -1.45)], [0, .12, .1, .1, .1, .12, 0], 3)] for m, z in zip(mm, zb)]); q = [(G.reshape(-1, 3), grid_faces(len(mm), G.shape[1]), 0, True)]
        for m in s.notes:
            if m < 74: continue
            z = float(ZV(m)-LEN(m))
            for k in (-1, 0, 1):
                for dz, dx in ((.62, .062), (-.62, -.062)): q.append(turn(fil([(.055, -.3), (.055, .20), (0, .235)], .03, 2), 'z', 8, 1, (X(m)+k*SP+dx, -8.72, z+dz), FRONT_ROT))
        solid('treblebridge', q, [mp, s.steel], s.c, 40)
    # ---------------------------------------------------------------- playing
    def hammer(s, m): return s.H[m]
    def nose(s, m): a, x = s.T0.get(m, s.rest), X(m); return Vector((x, PIVOT[0]+1.4*math.cos(a)-RADIUS*math.sin(a), PIVOT[1]+1.4*math.sin(a)+RADIUS*math.cos(a))), Vector((x, YS, ZH))
    def angle(s, m, d): d = min(d, REST); return theta(d)+(s.T0[m]-s.rest)*max(0., d)/REST       # every hammer rests a hair differently, all of them meet the strings exactly
    def pose(s, m, d=0., lift=1.):
        s.H[m].rotation_euler[0] = s.angle(m, d)
        if m in s.D: s.D[m].rotation_euler[0] = s.lift*lift
    def strike(s, events, fps=24, frame_of=lambda t: t*24+1):
        by = {}
        for e in events: by.setdefault(int(e[1]), []).append(e)
        for m, ev in by.items():
            if m not in s.H: continue
            ev = sorted(ev); go = .05*fps; let = []; third = REST/3; F = [int(round(frame_of(e[0]))) for e in ev]; H, D = [], []                  # H, D: segments (start, end of the detailed part, function of the frame)
            def val(seg, f, d0):
                for a, b, g in reversed(seg):
                    if f >= a-1e-6: return g(f)
                return d0
            for i, (t, _, held, loud) in enumerate(ev):
                f = F[i]; nxt = F[i+1]-go if i+1 < len(ev) else 1e9; dw = .10; a = f-go; h0 = val(H, a, REST); q0 = val(D, a, 0.)
                def blow(x, f=f, h0=h0, loud=loud):
                    """nose to strings: thrown (it gathers speed all the way), 8 ms of contact, thrown back, caught by the backcheck a third of the way with a small give"""
                    u = x-f
                    if u <= -dw: k = clamp((u+go)/(go-dw)); return h0*(1-k**1.75)
                    if u <= dw: return 0.
                    v = max(0., u-dw); k = clamp(v/.95); up = third*1.16*(1-(1-k)**1.8); return up if v < .95 else third*(1+.16*math.exp(-(v-.95)*1.5)*math.cos((v-.95)*2.4))
                H.append((a, f+4.5, blow)); D.append((a-.2, f+.6, lambda x, a=a-.2, q0=q0: q0+(1-q0)*eio((x-a)/1.3)))
                off = max(f+2.2, min(frame_of(t+held)+(f-frame_of(t)), nxt-2.6)); let.append(off)
                if off >= nxt-.3: continue
                h1 = val(H, off, REST); q1 = val(D, off, 0.)
                def fall(x, off=off, h1=h1):
                    """key let go: the spring throws it back on to the rail, where the felt takes it with one tiny bounce"""
                    v = max(0., x-off); T = .085*fps
                    if v < T: return h1+(REST-h1)*(v/T)**1.8
                    w = (v-T)/fps; return REST-.17*math.exp(-w*16)*abs(math.sin(w*TAU*5.5))
                H.append((off, off+T_SETTLE*fps, fall)); D.append((off, off+.16*fps, lambda x, off=off, q1=q1: q1*(1-clamp((x-off)/(.055*fps))**1.5)+(.05*math.sin(clamp((x-off-.055*fps)/(.09*fps))*math.pi) if x > off+.055*fps else 0.)))
            def keys(seg, step):
                K = set()
                for i, (a, b, g) in enumerate(seg): e = min(b, seg[i+1][0] if i+1 < len(seg) else 1e9); K |= {round(x, 4) for x in np.arange(a, e+1e-6, step)} | {round(a, 4), round(e, 4)} | ({round(e-.02, 4)} if e < b else set())
                return sorted(K)
            KH = sorted(set(keys(H, .125)) | {round(f+d, 4) for f in F for d in (-.10, 0, .10)}); s.H[m].rotation_euler[0] = s.T0[m]; put(s.H[m], 'rotation_euler', 0, [(KH[0]-.5, s.T0[m])]+[(x, s.angle(m, val(H, x, REST))) for x in KH])
            if m in s.D: KD = keys(D, .25); put(s.D[m], 'rotation_euler', 0, [(KD[0]-.5, 0.)]+[(x, s.lift*val(D, x, 0.)) for x in KD])
            s.shiver(m, F, [e[3] for e in ev], let, fps)
    def shiver(s, m, F, loud, let, fps):
        """the strings of a struck note swing between V-bar and damper, a soft spindle about .13 cm wide whose edges are brighter than its middle (they dwell there), the three of them out of step, every frame the other way round; it dies away in .8 s, or at once when the key is let go and the damper falls"""
        o = s.S[m]; me = o.data
        if not me.shape_keys:
            o.shape_key_add(name='Basis'); v0 = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v0); v0 = v0.reshape(-1, 3); zv = float(ZV(m)); end = min(float(LEN(m)), 11.); u = zv-v0[:, 2]; a = np.where(u > 0, 1-np.exp(-np.maximum(0, u)/.62), 0)*(1-sm((u-end*.55)/(end*.45))); k = np.round((v0[:, 0]-X(m))/SP) if m > BASS else np.sign(v0[:, 0]-X(m)-SLANT*(ZH-v0[:, 2])*0); ph = np.radians(np.array([-1, 0, 1.])[np.clip(k+1, 0, 2).astype(int)]*52); w = 1-.10*np.abs(k)
            for nm, g in (('shiver', np.cos(ph)), ('shiver2', np.sin(ph))): kb = o.shape_key_add(name=nm); kb.slider_min, kb.slider_max = -2, 2; v = v0.copy(); v[:, 0] += .93*a*w*g; v[:, 1] += .36*a*w*g; kb.data.foreach_set('co', v.ravel())
            o.cycles.use_deform_motion = True; o.cycles.motion_steps = 3
        n = int(.85*fps); K1, K2, G = {}, {}, {}; Q = [(d*.0625, math.sin(d*math.pi/8), math.cos(d*math.pi/8)) for d in range(-4, 5)]            # one half swing inside the shutter, sine-timed
        for f, l, e in zip(F, loud, let):
            A = .060*(.70+.30*l)
            for K in (K1, K2, G): [K.pop(x) for x in [x for x in K if x > f-.3]]; K[f-.30] = 0.; K[f+.06] = 0.
            for j in range(n+1):
                am = A*math.exp(-j/fps/.30)*(math.exp(-max(0., f+j-e-1.)/fps/.035)); sg = 1 if j % 2 else -1; G[f+j+(.2 if j == 0 else 0.)] = .40*am/A*(.75+.25*l)
                for d, a, b in Q:
                    if j or d > .10: K1[f+j+d] = sg*am*a; K2[f+j+d] = sg*am*b
            K1[f+n+1.] = K2[f+n+1.] = G[f+n+1.] = 0.
        put(o, '["ring"]', -1, sorted(G.items())); put(me.shape_keys, 'key_blocks["shiver"].value', -1, sorted(K1.items())); put(me.shape_keys, 'key_blocks["shiver2"].value', -1, sorted(K2.items()))
    # ---------------------------------------------------------------- light
    def light(s, m=75., key=1., wire=1., pit=1., k=None):
        """three small lamps, unseen by the camera.  key: a warm raking light from the left, 25 degrees above the felt, that turns the shoulders and catches the nap; wire: a tall strip far away that only the strings mirror, one hairline on each; pit: a low glow between the front board and the tails, for shanks, rail felt and barrels.
        key and pit belong to the macro camera and stand at note m; wire serves every camera. Call it again to move or dim them; k = Blender frame to key"""
        if not s.lamps:
            K = area('hammerkey', (0, 0, 0), (1, 0, -1), (15, 7), 1., (1., .83, .60), math.radians(75)); W = area('wirestrip', (-173., -109., -168.), (0., -9., -14.), (9., 300.), 1., (1., .93, .82)); D = area('pitglow', (0, 0, 0), (0, 1, 0), (46, 2.0), 1., (1., .74, .46), math.radians(130)); D.visible_glossy = False; W.rotation_mode = 'QUATERNION'; W.rotation_quaternion = Vector((-(-173.), -9.+109., 0.)).to_track_quat('-Z', 'Y')
            wires = bpy.data.collections.new('onlywires'); [wires.objects.link(o) for o in s.S.values()]; W.light_linking.receiver_collection = wires; none = bpy.data.collections.new('noblock'); e = mesh('noblock', [(0, 0, -900), (1, 0, -900), (0, 1, -900)], [(0, 1, 2)], None, False, s.c); none.objects.link(e); W.light_linking.blocker_collection = none; s.lamps = K, W, D
        K, W, D = s.lamps; x = X(m); K.location = (x-37., -12., 3.6); K.rotation_quaternion = look(K.location, (x+3., -16.4, -15.4)); D.location = (x, -23.5, -19.4); D.rotation_quaternion = look(D.location, (x, -12., -20.2)); K.data.energy = 7600.*key; W.data.energy = 110000.*wire; D.data.energy = 600.*pit
        if k is not None: [(o.keyframe_insert('location', frame=k), o.keyframe_insert('rotation_quaternion', frame=k), o.data.keyframe_insert('energy', frame=k)) for o in s.lamps]
        return s.lamps
    def sunlight(s, S, drop=2., level=.55, soft=.035):
        """S: the sun of the set. The edge of the front board's shadow lies exactly where the hammers strike, so a hammer would flash for one frame. This gives the hammers a sun of their own, `level` as strong, a little softer, over a hidden edge `drop` cm lower: a hammer comes into the light on its way and is still in it while the backcheck holds it. Its strength is driven by S, so keys on S (sun_to) count for both"""
        H = [o for o in s.c.objects if o.name.split('_')[0] in ('hammer', 'wool', 'staple')]; on, blk = bpy.data.collections.new('sunhammers'), bpy.data.collections.new('sunblock'); [on.objects.link(o) for o in H]; [blk.objects.link(o) for o in H]; f = rbox('sunflag', (X1-X0, .3, 40), 0, None, s.c, 1, ((X0+X1)/2, FRONT-1, -1.5-drop-20)); f.visible_camera = f.visible_diffuse = f.visible_glossy = f.visible_transmission = False; blk.objects.link(f)
        o = S.copy(); o.data = S.data.copy(); o.name = o.data.name = 'hammersun'; o.data.animation_data_clear(); o.data.angle = soft; link(o); d = o.data.driver_add('energy').driver; d.type = 'SCRIPTED'; q = d.variables.new(); q.name = 'e'; q.targets[0].id_type = 'LIGHT'; q.targets[0].id = S.data; q.targets[0].data_path = 'energy'; d.expression = f'e*{level}'; o.light_linking.receiver_collection = on; o.light_linking.blocker_collection = blk; off = S.light_linking.receiver_collection or bpy.data.collections.new('nosunhammers'); [off.objects.link(q) for q in H if q.name not in off.objects]; S.light_linking.receiver_collection = off
        for e, q in zip(off.collection_objects, off.objects):
            if q.name.split('_')[0] in ('hammer', 'wool', 'staple'): e.light_linking.link_state = 'EXCLUDE'
        return o
T_SETTLE = .32
def put(ob, path, idx, keys):
    """a dense linear curve, written at once. A second call on the same object replaces the first"""
    ob.animation_data_create(); ad = ob.animation_data; base = dict(sorted({round(float(f), 4): float(v) for f, v in keys}.items())); f0 = next(iter(base))
    if idx >= 0: ob.keyframe_insert(path, index=idx, frame=f0)
    elif path[0] == '[': ob.keyframe_insert(path, frame=f0)
    else: ob.key_blocks[path.split('"')[1]].keyframe_insert('value', frame=f0)
    fc = next(c for c in fcurves(ad.action) if c.data_path == path and (idx < 0 or c.array_index == idx)); kp = fc.keyframe_points
    if len(kp) < len(base): kp.add(len(base)-len(kp))
    while len(kp) > len(base): kp.remove(kp[-1])
    kp.foreach_set('co', np.array([[f, v] for f, v in base.items()], np.float32).ravel()); kp.foreach_set('interpolation', np.full(len(base), 1, np.int32)); fc.update()
# ================================================================== looking at it
def stage(front=True, slab=True):
    """a plain dark box for the case, the black lid, and the same afternoon as in piano_case (its sun, its two windows, its warm shaft into the opening, the answer of the front board's bare wood)"""
    dark_room((.0036, .0034, .0032)); w = M_wall('w', (.52, .47, .395)); w2 = M_wall('w2', (.060, .052, .044)); bk = Mat('lacquer', base=(.008, .008, .009), rough=.07, coat=.6, coat_rough=.02); o = bk.coord('Object'); bk.to('rough', smudge(bk, o, .08, .07, .08)); B = {}
    for q, l in (((620, 8, 270), (0, 60, 0)), ((8, 560, 270), (260, -160, 0)), ((620, 8, 270), (0, -330, 0)), ((620, 560, 6), (0, -160, 135)), ((620, 560, 6), (0, -160, -128))): o = rbox('wall', q, 0, w2 if l[1] == 60 or l[2] == 135 else w, None, 1, l); o.visible_shadow = l[1] != -330 and l[2] != 135       # the sun comes in at a window that is not built here
    if slab: B['lid'] = rbox('lid', (X1-X0+7, 34., 2.1), .22, bk.m, None, 4, ((X0+X1)/2, LID_FRONT+17, -1.05))
    for n, q, l in (('left', (2.8, 34, 124), (X0-1.4, -8, -64.2)), ('right', (2.8, 34, 124), (X1+1.4, -8, -64.2)), ('back', (X1-X0, 2, 124), ((X0+X1)/2, 9, -64.2)), ('bed', (X1-X0, 34, 5), ((X0+X1)/2, -30, -52))): B[n] = rbox(n, q, .2, bk.m, None, 3, l)
    if front: B['front'] = rbox('front', (X1-X0, 2., 42), .25, bk.m, None, 4, ((X0+X1)/2, FRONT-1, -22.5)); B['front'].visible_camera = front != 'ghost'
    S = sun(-140., 32., 9., (1., .765, .505), .0075); g = [window_glow((204, -136, 76), (140, 230), (0, -10, -10), 62000., (.80, .88, 1.)), window_glow((25, -294, 54), (124, 164), (0, 0, -10), 54000., (.86, .91, 1.))]; [setattr(q, 'visible_glossy', False) for q in g]
    sh = area('shaft', (-40, -37, 50), (1.5, -15., -16.), (46., 9.), 13000., (1., .76, .48), math.radians(70)); bo = area('bounce', ((X0+X1)/2, -23.3, -5.2), ((X0+X1)/2, -2., -20.), (118., 1.6), 3800., (1., .80, .56)); sh.visible_glossy = False; no = bpy.data.collections.new('nolid'); [no.objects.link(q) for q in B.values()]; [setattr(e.light_linking, 'link_state', 'EXCLUDE') for e in no.collection_objects]; sh.light_linking.receiver_collection = bo.light_linking.receiver_collection = no; B['no'] = no; return B, S, g+[sh, bo]
def macro_fill(A, m=75., level=1., k=None, **_): return A.light(m, level, level, level, k)
def macro_view(A, m=75., lens=55, dist=20.5, az=-78., el=38., fstop=36., dz=-.75, dy=1.05, shaft=0, **k):
    """camera 2: aims a little behind the row of noses at note m and focuses half way between a resting nose and the strings, so that both are sharp"""
    p = A.nose(int(m))[0]; t = (X(m), p[1]+dy, p[2]+dz); return view(lens, dist, az, el, t, fstop, (X(m), p[1]+2.0, p[2]+.6), **k)
EV = dict(macro=.30, top=.30, strike=.30, pins=.30, side=.3)
def render(out, ev):
    s = bpy.context.scene; s.render.filepath = out+'.exr'; bpy.ops.render.render(write_still=True); subprocess.run([ROOT+'/.venv/bin/python', ROOT+'/post/look.py', out+'.png', str(ev), out+'.exr'], cwd=ROOT)
def still(kind='macro', out=None, scale=.5, spp=48, w=1920, h=1080, ev=None, notes=None, front=None, fibres=1., hit=(74,), **kv):
    import time; t0 = time.time(); reset(); s = setup(scale, spp, .03, kind == 'strike', w=w, h=h); quality(spp, .03); front = dict(top=True, macro='ghost', strike='ghost').get(kind, False) if front is None else front; B, S, g = stage(front, True); A = Action(); A.build(notes or (range(max(LO, int(kv.get('m', 75))-16), min(HI, int(kv.get('m', 75))+18)+1) if kind in ('macro', 'strike', 'side') else range(LO, HI+1)), fibres); cam = camera(); ev = EV[kind] if ev is None else ev; A.sunlight(S); A.light(kv.pop('lm', kv.get('m', 75.)), *(kv.pop('lit', None) or ((1., 1., 1.) if kind in ('macro', 'strike') else (0., 1., .5))))
    tr = sum(len(m.polygons) for m in bpy.data.meshes); print('BUILT %.1fs, %d objects, %d faces of my own' % (time.time()-t0, len(bpy.data.objects), tr), flush=True)
    if kind == 'top': d = dot('stone', (0, 0, 0), lift=.35, lean=.06, level=2.4); [(B['no'].objects.link(o), setattr(B['no'].collection_objects[-1].light_linking, 'link_state', 'EXCLUDE')) for c in bpy.data.collections if c.name.split('.')[0] == 'dot' for o in c.objects if o.name not in B['no'].objects]; V = view(**{**dict(lens=40, dist=61., az=-94., el=50., tgt=(0, -6.6, -5.6), fstop=14., focus=(0, -9.5, -8.)), **kv})
    elif kind == 'pins': V = view(**{**dict(lens=60, dist=24., az=-100., el=22., tgt=(X(75), -8.4, -7.6), fstop=11., focus=(X(75), -9., -7.6)), **kv})
    elif kind == 'side': V = view(**{**dict(lens=50, dist=46., az=-8., el=8., tgt=(X(80), -14., -17.5), fstop=30., focus=(X(95), -14., -17.)), **kv})
    else: V = macro_view(A, **kv)
    if kind in ('macro', 'strike'): g[2].data.energy *= kv.get('shaft', .2)
    set_view(cam, V)
    if kind != 'strike':
        for m in hit: A.pose(m, 0., 1.)
        if out: render(out, ev)
    else:                                                              # one blow, twelve frames
        A.strike([(5/24, hit[0], 3/24, .8)], 24, lambda t: t*24+1); d = os.path.dirname(out); fs = []
        for f in range(1, 13): s.frame_set(f); render(f'{out}_{f:02d}', ev); fs.append(f'{out}_{f:02d}.png')
        subprocess.run([ROOT+'/.venv/bin/python', '-c', "import sys, cv2, numpy as np\nI = [cv2.imread(p) for p in sys.argv[2:]]\nfor i, a in enumerate(I): cv2.putText(a, str(i+1), (12, 30), cv2.FONT_HERSHEY_SIMPLEX, .8, (235, 235, 235), 2, cv2.LINE_AA)\ncv2.imwrite(sys.argv[1], np.vstack([np.hstack(I[r:r+4]) for r in range(0, 12, 4)]), [cv2.IMWRITE_JPEG_QUALITY, 92])", out+'.jpg', *fs])
    print('RENDERED %s %.1fs' % (out, time.time()-t0), flush=True); return A
