# Builds the two leads of THE LAST SPARK in Blender (headless) and exports rigged GLBs.
#   Blender -b --python blender/build_chars.py -- lauren assets/lauren.glb
#   Blender -b --python blender/build_chars.py -- tibo   assets/tibo.glb
# Blender space: Z up, the character faces -Y, their left is +X (glTF turns this into Y up, facing +Z).
#
# v2 (2026-10): both remodelled to the concept sheets concept/lauren_sheet_a.png and concept/tibo_sheet_a.png
# (pre-v2 sources in notes/chars_pre/). Same skeletons (names, hierarchy, rolls); heights within 1 %.
#   lauren (@poteto) ~2.5 heads incl. hair (≈3 skull heads): a round, full-cheeked "mochi" face (the lower
#       half squared off in elevation) with a small chin and little ears; LARGE round thin gold wire glasses;
#       long wavy dark-brown hair to the hips on the bone chains (soft curled ends, tucked behind the ears),
#       full straight-cut wispy bangs ending on the glasses' top rim, thin side locks, a round crown with
#       flyaways; an oversized black cable-knit sweater (raised cable columns + src/chars.js cable map, a
#       chunky rolled mock collar, fat ribbed cuffs over half her hands, a deep ribbed hem), black leggings,
#       short brown boots with fluffy cream cuffs. Face (closed ^^ eyes, hatched blush, open "D" smile) is
#       painted at runtime by src/face.js.
#   tibo (@thsottiaux) ~3 heads incl. hair (≈4 skull heads): a sculpted head built from stacked superellipse
#       sections (oval face, broad defined jaw and chin, jaw angle under the ear) with features as real
#       geometry — brow ridge, eye sockets, a long straight nose with a rounded tip and nostril wings,
#       cheekbones, muzzle — on a thick, forward-leaning neck; big ears; messy spiky hair swept up and back
#       (a ragged crest off the forehead, short sides, spiky nape); slim build, black crew-neck tee, straight
#       jeans, white sneakers, a dark wooden bead bracelet on his right wrist. Face (the toothy grin, squint
#       with laugh crinkles, strong brows, light stubble) painted; skin is cel-shaded with one shadow tone.
# v5 (2026-10-07, sources before this pass in notes/v5pre/): a real remodel to the sheets, checked with near-ortho
# side-by-sides (src/lookdev_leads.js views 30–33, blender/compare_ch5.py, blender/ch5_look.sh):
#   tibo — the head is ~25 % bigger (built at unit size, then scaled by HSC = 1.1 about HC: chin 0.764, skull top
#       1.113; ≈ 2.6 heads incl. hair), the shoulders/neck 2.2 cm lower; a re-proportioned face (wide cheekbones
#       tapering to a defined jaw and square chin, a straight nose with a ROUND tip — no beak — fuller lips/chin in
#       profile, ears at the eye-to-mouth line); ~120 separate pointed tufts of spiky hair (crest fanning up off the
#       forehead, crown spikes, side flares, a V of points at the nape) with dark roots and warm highlights;
#       fitted tee with sleeves to mid upper-arm and real arms (forearm taper); tapered jeans with seams, pockets
#       and a bunched hem; chunky lofted sneakers (sole + foxing stripe, toe cap, tongue, eyelets, crossed laces);
#       chunkier bead bracelet. Face repainted in src/face.js (brows, squint, nose, the grin, stubble).
#   lauren — features lower on a fuller face (eyes −0.08, mouth −0.12, chin −0.182); smaller glasses (r 6.5 cm)
#       sitting on the face; eleven separate pointed bang locks (forehead between them, two strands crossing the
#       frames) instead of a slab; face-framing side locks curving in at the cheeks; the long hair falls behind
#       the (bigger) ears; 42 S-wavy long clumps with their own wavelength/phase (no corrugation), a fuller A-line;
#       front locks; a more oversized A-line sweater with deeper cables; chubbier legs, chunkier boots.
# Debug: LSKIP=crown,bangs,side,long,front leaves Lauren's hair groups out (to see what covers what).
# Hands are separate meshes (palm + four tapered, jointed fingers + thumb) skinned to the finger bones, so
# they can carry a much thinner ink line than the body. Finger bones are rolled so a +X local rotation
# curls toward the palm (chars.js rotLocalCurl) and local Z is the palm normal (spread).
# The head carries a front-projection UV (FaceUV, cylindrical: u = azimuth, v = height, ±FACE_W m) + a
# front mask in vertex colour so the film can paint the face onto a canvas. Hair clumps are real
# geometry; Lauren's long hair hangs on bone chains the film swings procedurally. Weights are computed
# here (distance to bone segments within body regions).
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['lauren', '/tmp/lauren.glb']
CH, OUT = argv[0], argv[1]
import os
SKIP = set(os.environ.get('LSKIP', '').split(','))   # debug: hair groups to leave out (crown, bangs, side, long, front)
LAUREN = CH == 'lauren'
random.seed(11 if LAUREN else 23)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection
V = Vector
TAU = math.pi * 2

def lerp(a, b, t): return a + (b - a) * t
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t)
def hsh(n):
    x = math.sin(n * 127.1 + 311.7) * 43758.5453
    return x - math.floor(x)

MATS = {}
def mat(name, rgb=(0.5, 0.5, 0.5)):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf: bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    m.diffuse_color = (*rgb, 1)
    MATS[name] = m
    return m

def new_obj(name, verts, faces, material=None, uvs=None, colors=None, smooth_shade=True, uv2=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    if uvs is not None:
        uvl = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices:
                uvl.data[li].uv = uvs[me.loops[li].vertex_index]
    if uv2 is not None:
        uvl = me.uv_layers.new(name='FaceUV')
        for poly in me.polygons:
            for li in poly.loop_indices:
                uvl.data[li].uv = uv2[me.loops[li].vertex_index]
    if colors is not None:
        ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
        for i, c in enumerate(colors): ca.data[i].color = (*c, 1)
    if smooth_shade:
        for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    if material: me.materials.append(material)
    return ob

def fix_normals(ob):
    """recalculate outward face normals (procedural lofts are built with either winding)"""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def apply_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)

def subsurf(ob, levels=1):
    m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = levels; m.render_levels = levels
    apply_modifiers(ob)

def solidify(ob, thick, offset=-1, even=True):
    m = ob.modifiers.new('sol', 'SOLIDIFY'); m.thickness = thick; m.offset = offset; m.use_even_offset = even
    apply_modifiers(ob)

def tube_mesh(name, path, radius_fn, material, nu=24, closed_ends=True, flat=1.0, up_fn=None, uv_rep=(1, 1), colors_fn=None):
    """A tube along `path` (list of Vectors). radius_fn(t) -> r. flat squashes the cross-section."""
    N = len(path) - 1
    verts, faces, uvs, cols = [], [], [], []
    prev_n = None
    for k, p in enumerate(path):
        t = k / N
        tg = (path[min(N, k + 1)] - path[max(0, k - 1)]).normalized()
        ref = up_fn(p, tg) if up_fn else (V((0, 0, 1)) if abs(tg.z) < 0.9 else V((0, 1, 0)))
        n1 = tg.cross(ref).normalized()
        if prev_n is not None and n1.dot(prev_n) < 0: n1 = -n1
        prev_n = n1
        n2 = n1.cross(tg).normalized()
        r = radius_fn(t)
        for i in range(nu + 1):
            a = TAU * i / nu
            verts.append(p + n1 * math.cos(a) * r + n2 * math.sin(a) * r * flat)
            uvs.append((i / nu * uv_rep[0], t * uv_rep[1]))
            if colors_fn: cols.append(colors_fn(t, i / nu))
    for k in range(N):
        for i in range(nu):
            q = k * (nu + 1) + i
            faces.append((q, q + 1, q + nu + 2, q + nu + 1))
    if closed_ends:
        for end in (0, N):
            c = len(verts); verts.append(path[end]); uvs.append((0.5, end / N))
            if colors_fn: cols.append(colors_fn(end / N, 0.5))
            for i in range(nu):
                q = end * (nu + 1) + i
                faces.append((q, q + 1, c) if end == N else (q + 1, q, c))
    return new_obj(name, verts, faces, material, uvs, cols if colors_fn else None)

def catmull(pts, n_per=8):
    """Centripetal-ish Catmull-Rom through pts (uniform), n_per samples per span."""
    out = []
    P = [pts[0] + (pts[0] - pts[1])] + list(pts) + [pts[-1] + (pts[-1] - pts[-2])]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n_per):
            t = k / n_per
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(pts[-1].copy())
    return out

# ======================= proportions =======================
# Lauren ~2.3 heads, Tibo ~2.7 heads (chin → top of hair). Joint positions in metres.
HS = 1.0
if LAUREN:
    # v2 (concept sheet lauren_sheet_a): a smaller, higher head (≈2.5 heads incl. hair, chin 0.605); the head
    # bone and the hair top keep their heights (emotes, head turns)
    HC = V((0, 0.0, 0.78)); HR = V((0.182, 0.162, 0.175))
    J = {'hips': V((0, 0, 0.31)), 'spine': V((0, 0, 0.37)), 'chest': V((0, 0, 0.43)), 'neck': V((0, 0, 0.515)), 'head': V((0, 0, 0.556)), 'headTop': V((0, 0, 0.99))}
    SH = dict(clav=(0.02, 0.5), shoulder=(0.094, 0.0, 0.488), elbow=(0.13, 0.012, 0.372), wrist=(0.152, 0.004, 0.292),
              hip=(0.05, 0.296), knee=(0.052, -0.006, 0.166), ankle=(0.052, 0.008, 0.046), toe=(0.052, -0.05, 0.016))
    HAND, HANDR = 0.8, 0.86        # hand length scale, finger thickness scale (chubby little fingers)
else:
    # v2 (concept sheet tibo_sheet_a): a smaller head (skull 0.30 m, chin 0.795) on a real neck; the neck/head
    # joints and the hair top stay where they were so head turns, the box on his head and emotes keep their
    # marks; the shoulders come up 2 cm (arms keep their length), a touch narrower.
    # v5 (sheet: the head incl. hair ≈ 38 % of his height, ≈ 2.6 heads): the head, ears and hair are built at
    # "unit" size about HC (sections in metres: chin bottom −0.172, skull top +0.166) and then scaled by HSC = 1.1
    # about HC, so the skull top stays at 1.113 and the hair top at ≈ 1.2 while the chin drops to ≈ 0.741. The body
    # gets shorter to make room: shoulders / neck / chest 2.2 cm lower (arm and leg lengths unchanged, the head
    # bone where it was). src/face.js paints the UNIT head (FACE = {R 0.112, W 0.21}; landmarks in unit metres).
    HS = 1.0
    HSC = 1.1
    HC = V((0, 0.0, 1.113 - 0.166 * HSC)); HR = V((0.112, 0.122, 0.166))
    J = {'hips': V((0, 0, 0.47)), 'spine': V((0, 0, 0.54)), 'chest': V((0, 0, 0.605)), 'neck': V((0, 0, 0.68)), 'head': V((0, 0, 0.735)), 'headTop': V((0, 0, 1.10))}
    SH = dict(clav=(0.024, 0.674), shoulder=(0.11, 0.0, 0.668), elbow=(0.164, 0.014, 0.531), wrist=(0.2, 0.004, 0.409),
              hip=(0.064, 0.452), knee=(0.071, -0.006, 0.248), ankle=(0.078, 0.01, 0.055), toe=(0.082, -0.078, 0.02))   # v5: a slight A-stance (sheet)
    HAND, HANDR = 1.1, 1.12     # v5: bigger, meatier hands (the sheet's fists)
FACE_W = 0.25 if LAUREN else 0.21   # the face canvas covers ±FACE_W metres vertically about HC …
FACE_R = 0.17 if LAUREN else 0.112  # … and ±FACE_W/FACE_R radians of azimuth (src/face.js FACE = {R, W})
for s, side in ((1, 'L'), (-1, 'R')):
    J['clav' + side] = V((SH['clav'][0] * s, 0, SH['clav'][1]))
    for k in ('shoulder', 'elbow', 'wrist'):
        x, y, z = SH[k]; J[k + side] = V((x * s, y, z))
    J['hip' + side] = V((SH['hip'][0] * s, 0, SH['hip'][1]))
    for k in ('knee', 'ankle', 'toe'):
        x, y, z = SH[k]; J[k + side] = V((x * s, y, z))

# ---- hands: frame, knuckles, finger joints ----
def hand_frame(s):
    """d = along the hand (wrist → knuckles), pn = palm normal (out of the palm, toward the body in the
    bind pose), fw = across the hand toward the thumb/index side (forward in the bind pose)."""
    side = 'L' if s > 0 else 'R'
    w, e = J['wrist' + side], J['elbow' + side]
    d = (w - e).normalized()
    pn = V((-s, 0.0, 0.0)); pn = (pn - d * pn.dot(d)).normalized()
    fw = d.cross(pn).normalized()
    if fw.y > 0: fw = -fw
    return d, pn, fw

PALM_L = 0.05 * HAND
FINGERS = {  # knuckle offset toward the thumb side, knuckle set-back, segment lengths, radius
    'index': (0.0198, 0.003, (0.022, 0.0145, 0.0125), 0.0068),
    'middle': (0.0066, 0.0, (0.024, 0.016, 0.0135), 0.0071),
    'ring': (-0.0066, 0.002, (0.0228, 0.015, 0.0125), 0.0067),
    'pinky': (-0.0192, 0.008, (0.0178, 0.012, 0.0105), 0.0058),
}
THUMB_SEG, THUMB_R = (0.021, 0.017, 0.0145), 0.0082
FINGER_J = {}   # name+side -> (points[4], radius, curl-axis Z vector)
for s, side in ((1, 'L'), (-1, 'R')):
    d, pn, fw = hand_frame(s)
    w = J['wrist' + side]
    palmEnd = w + d * PALM_L
    J['palm' + side] = palmEnd
    for fname, (off, back, segs, r) in FINGERS.items():
        base = palmEnd + fw * off * HANDR - d * back * HAND - pn * 0.0015 * HAND
        dir_ = (d + fw * off * 4.0).normalized()        # a gentle fan
        pts = [base]
        for k, Lg in enumerate(segs):
            bend = math.radians(9 if k == 0 else 11)     # relaxed curl in the bind pose
            dir_ = (dir_ * math.cos(bend) + pn * math.sin(bend)).normalized()
            pts.append(pts[-1] + dir_ * Lg * HAND)
        FINGER_J[fname + side] = (pts, r * HANDR, pn)
    tb = w + d * 0.012 * HAND + fw * 0.0165 * HANDR + pn * 0.0075 * HAND
    tdir = (d * 0.6 + fw * 0.62 + pn * 0.5).normalized()
    pts = [tb]
    for Lg in THUMB_SEG:
        tdir = (tdir + pn * 0.1 + d * 0.1 - fw * 0.05).normalized()
        pts.append(pts[-1] + tdir * Lg * HAND)
    FINGER_J['thumb' + side] = (pts, THUMB_R * HANDR, (pn * 0.75 - fw * 0.65).normalized())

# ======================= armature =======================
arm_data = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('Rig', arm_data)
col.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones
BONES = {}
def bone(name, head, tail, parent=None, roll_to=None):
    b = eb.new(name); b.head = head; b.tail = tail; b.roll = 0
    if roll_to is not None: b.align_roll(roll_to)
    if parent: b.parent = eb[parent]; b.use_connect = False
    BONES[name] = (V(head), V(tail))
    return b
bone('hips', J['hips'], J['spine'])
bone('spine', J['spine'], J['chest'], 'hips')
bone('chest', J['chest'], J['neck'], 'spine')
bone('neck', J['neck'], J['head'], 'chest')
bone('head', J['head'], J['headTop'], 'neck')
for s, side in ((1, 'L'), (-1, 'R')):
    d, pn, fw = hand_frame(s)
    bone('shoulder.' + side, J['clav' + side], J['shoulder' + side], 'chest')
    bone('upper_arm.' + side, J['shoulder' + side], J['elbow' + side], 'shoulder.' + side)
    bone('forearm.' + side, J['elbow' + side], J['wrist' + side], 'upper_arm.' + side)
    bone('hand.' + side, J['wrist' + side], J['palm' + side], 'forearm.' + side, roll_to=pn)
    for fname in list(FINGERS) + ['thumb']:
        pts, r, zax = FINGER_J[fname + side]
        for k in range(3):
            bone(f'{fname}{k + 1}.{side}', pts[k], pts[k + 1], 'hand.' + side if k == 0 else f'{fname}{k}.{side}', roll_to=zax)
    bone('thigh.' + side, J['hip' + side], J['knee' + side], 'hips')
    bone('shin.' + side, J['knee' + side], J['ankle' + side], 'thigh.' + side)
    bone('foot.' + side, J['ankle' + side], J['toe' + side], 'shin.' + side)

# hair chains (Lauren): five down the back, one in front of each shoulder
HAIR_CHAINS = {}
NAPE_Z = HC.z - 0.11
if LAUREN:
    HULL_C = 0.02
    def hull(a, t):
        """horizontal position of the falling hair at angle a (0 = straight back, + toward her left) and
        fall fraction t (0 just under the head … 1 at the ends): an A-line spreading below the shoulders."""
        rx = 0.2 + 0.075 * t ** 1.3     # v5: a fuller A-line
        ry = 0.122 + 0.024 * t
        back = 0.075 * math.sin(a) ** 2 * (1 - smooth(0.15, 0.5, t))   # v5: at the sides it falls BEHIND the ears (they show in profile)
        return V((math.sin(a) * rx, HULL_C + math.cos(a) * ry + back, 0))
    ZB = 0.25
    for k, a in enumerate((-1.3, -0.65, 0.0, 0.65, 1.3)):
        pts = []
        for i in range(4):
            t = i / 3
            z = lerp(NAPE_Z, ZB, t)
            h = hull(a, t)
            pts.append(V((h.x, h.y, z)))
        names = []
        for i in range(3):
            n = f'hairB{k}_{i}'
            bone(n, pts[i], pts[i + 1], 'head' if i == 0 else f'hairB{k}_{i - 1}')
            names.append(n)
        HAIR_CHAINS[f'B{k}'] = names
    for s, side in ((1, 'L'), (-1, 'R')):
        pts = [V((s * 0.165, -0.05, HC.z - 0.07)), V((s * 0.19, -0.06, HC.z - 0.2)), V((s * 0.205, -0.065, HC.z - 0.33)), V((s * 0.21, -0.07, 0.3))]
        names = []
        for i in range(3):
            n = f'hairS{side}_{i}'
            bone(n, pts[i], pts[i + 1], 'head' if i == 0 else f'hairS{side}_{i - 1}')
            names.append(n)
        HAIR_CHAINS['S' + side] = names
bpy.ops.object.mode_set(mode='OBJECT')

# ======================= body (skin modifier; hands are separate) =======================
def seg_dist0(p, a, b):
    ab = b - a; t = clamp((p - a).dot(ab) / max(1e-9, ab.dot(ab)))
    return (p - (a + ab * t)).length, t
def skin_body():
    verts, edges, radii = [], [], []
    def add(p, r):
        verts.append(V(p)); radii.append(r if isinstance(r, tuple) else (r, r)); return len(verts) - 1
    k = 1.0 if LAUREN else 1.1
    z = lambda a: J[a].z
    pel = add((0, 0, z('hips') + 0.012), (0.066 * k, 0.052 * k))
    bel = add((0, 0, z('spine')), (0.06 * k, 0.048 * k)); edges.append((pel, bel))
    che = add((0, 0, z('chest') + 0.015), (0.066 * k, 0.05 * k)); edges.append((bel, che))
    upc = add((0, 0, z('neck') - 0.022), (0.07 * k, 0.046 * k)); edges.append((che, upc))
    if LAUREN:
        nk = 1.22
        nb = add((0, 0, z('neck') + 0.006), (0.029 * k * nk, 0.028 * k * nk)); edges.append((upc, nb))
        nt = add((0, 0.008, HC.z - 0.15), (0.028 * k * nk, 0.027 * k * nk)); edges.append((nb, nt))
    else:
        # a real neck: thick (≈ 0.55 of the face width), leaning a little forward, running up into the skull
        # v5: set back under the skull (the jaw underside shows, as on the sheet's profile), 0.11 m wide
        nb = add((0, 0.004, z('neck') + 0.012), (0.074, 0.068)); edges.append((upc, nb))
        nm = add((0, 0.0, HC.z - 0.16), (0.064, 0.06)); edges.append((nb, nm))
        nt = add((0, 0.012, HC.z - 0.09), (0.058, 0.056)); edges.append((nm, nt))
    # v5: Tibo's arms were sticks (the skin cage renders at ≈ half its radius); the sheet's arms are ≈ 5 cm thick
    # at the upper arm, a muscular forearm taper to a 3.6 cm wrist
    ka = (1.0, 1.0, 1.0, 1.0, 1.0) if LAUREN else (1.15, 1.3, 1.7, 1.85, 1.6)   # (thin inside the tee so raised arms don't poke through)
    for s, side in ((1, 'L'), (-1, 'R')):
        sh = add((J['shoulder' + side] * 0.55), (0.033 * k * ka[0], 0.031 * k * ka[0])); edges.append((upc, sh))
        sj = add(J['shoulder' + side], 0.029 * k * ka[1]); edges.append((sh, sj))
        if not LAUREN:
            um = add(J['shoulder' + side].lerp(J['elbow' + side], 0.52), 0.027 * k * 1.75); edges.append((sj, um)); sj = um
        el = add(J['elbow' + side], 0.0225 * k * ka[2]); edges.append((sj, el))
        fm = add(J['elbow' + side].lerp(J['wrist' + side], 0.3 if not LAUREN else 0.4), 0.0235 * k * ka[3]); edges.append((el, fm))
        wr = add(J['wrist' + side], (0.0175 * k * ka[4], 0.0135 * k * ka[4])); edges.append((fm, wr))
        kl = 1.27 if LAUREN else 1.0     # v5: Lauren's legs chubbier (concept sheet)
        hp = add(J['hip' + side] + V((0, 0, -0.016)), 0.05 * k * kl); edges.append((pel, hp))
        th_ = add(J['hip' + side] * 0.55 + J['knee' + side] * 0.45, 0.044 * k * kl); edges.append((hp, th_))
        kn = add(J['knee' + side], 0.034 * k * kl); edges.append((th_, kn))
        mid = add(J['knee' + side] * 0.6 + J['ankle' + side] * 0.4 + V((0, 0.008, 0)), 0.036 * k * kl); edges.append((kn, mid))
        an = add(J['ankle' + side], 0.025 * k * kl); edges.append((mid, an))
        to = add(J['toe' + side] + V((0, 0.02, 0.005)), (0.016 * k, 0.013 * k)); edges.append((an, to))
    me = bpy.data.meshes.new('body')
    me.from_pydata([tuple(v) for v in verts], edges, [])
    ob = bpy.data.objects.new('body', me)
    col.objects.link(ob)
    sk = ob.modifiers.new('skin', 'SKIN')
    sk.use_smooth_shade = True
    sk.branch_smoothing = 0.6
    for i, r in enumerate(radii):
        me.skin_vertices[0].data[i].radius = r
    me.skin_vertices[0].data[0].use_root = True
    apply_modifiers(ob)
    subsurf(ob, 2)
    for p in ob.data.polygons: p.use_smooth = True
    ob.data.materials.append(mat('skin', (0.97, 0.82, 0.72)))
    ob.data.materials.append(mat('legs', (0.16, 0.16, 0.19)))
    ob.data.materials.append(mat('under', (0.1, 0.1, 0.12)))
    def armt(c):
        # (distance to the arm chain, fraction along the upper arm) for the nearer side
        s_ = 'L' if c.x >= 0 else 'R'
        d1, t1 = seg_dist0(c, J['shoulder' + s_], J['elbow' + s_]); d2, _ = seg_dist0(c, J['elbow' + s_], J['wrist' + s_])
        return min(d1, d2), (t1 if d1 <= d2 else 1.0)
    def legd(c):
        s_ = 'L' if c.x >= 0 else 'R'
        return min(seg_dist0(c, J['hip' + s_], J['knee' + s_])[0], seg_dist0(c, J['knee' + s_], J['ankle' + s_])[0])
    for p in ob.data.polygons:
        c = p.center
        da, ta = armt(c)
        in_arm = da < legd(c) and da < 0.06 and abs(c.x) > SH['shoulder'][0] * 0.7
        if in_arm:
            # Tibo: the upper arm inside the tee sleeve is painted tee-dark (no skin pokes through on a raised arm)
            p.material_index = 2 if (not LAUREN and ta < 0.42) else 0
        elif c.z < J['hips'].z + 0.01 and abs(c.x) < 0.15: p.material_index = 1
        elif c.z > J['neck'].z - 0.012: p.material_index = 0
        else: p.material_index = 2
    return ob
body = skin_body()

# ======================= head =======================
def gauss(dirv, center, width):
    return math.exp(-((dirv - center.normalized()).length ** 2) / (width * width))
def gauss2(dirv, center, wx, wz):
    c = center.normalized(); dv = dirv - c
    return math.exp(-(dv.x * dv.x) / (wx * wx) - (dv.y * dv.y + dv.z * dv.z) / (wz * wz))
# ---- Tibo's head (v5): stacked superellipse cross-sections (z relative to HC, final metres) give the base
# skull/face/jaw silhouettes — front view = W(z), profile = F(z) in front and B(z) behind (the jaw sections slide
# forward as B goes negative, so the underside of the jaw rises from the chin back to the jaw angle) — then the
# features are sculpted as forward displacements over the face. v5 re-measured on concept/tibo_sheet_a.png (front +
# profile, scaled to 1.16 m): a tapered caricature face — wide at the cheekbones (0.21 m), narrowing to a defined
# jaw (0.155 m at the mouth) and a square, strong chin; eyes +0.002, brows +0.029, a straight nose with a ROUNDED,
# bulbous tip (−0.042) and nostril wings, the mouth −0.09 on a full muzzle, chin bottom −0.172; the chin front
# sits only ~1 cm behind the lips (v2 receded it, which made the nose read as a beak in profile).
if not LAUREN:
    import numpy as np
    TL = dict(eyeX=0.05, eyeZ=0.002, browZ=0.029, nasion=0.004, ntip=-0.042, nbase=-0.056, mouth=-0.09, chin=-0.15)
    _SEC = [  # z, W (half width), F (front), B (back), front exponent, back exponent
        (-0.186, 0.0, 0.11, -0.07, 2.4, 2.0), (-0.172, 0.038, 0.13, -0.042, 2.7, 2.2), (-0.16, 0.052, 0.139, -0.016, 2.6, 2.3),
        (-0.145, 0.062, 0.142, 0.012, 2.55, 2.4), (-0.13, 0.07, 0.142, 0.04, 2.5, 2.4), (-0.115, 0.076, 0.141, 0.066, 2.45, 2.3),
        (-0.096, 0.083, 0.139, 0.086, 2.4, 2.2), (-0.075, 0.088, 0.135, 0.1, 2.3, 2.1), (-0.055, 0.095, 0.129, 0.11, 2.25, 2.05),
        (-0.035, 0.1, 0.122, 0.117, 2.2, 2.0), (-0.015, 0.104, 0.119, 0.121, 2.2, 2.0), (0.005, 0.105, 0.117, 0.123, 2.2, 2.0),
        (0.03, 0.104, 0.118, 0.124, 2.2, 2.0), (0.06, 0.101, 0.117, 0.122, 2.15, 2.0), (0.09, 0.096, 0.113, 0.117, 2.1, 2.0),
        (0.115, 0.088, 0.105, 0.108, 2.05, 2.0), (0.135, 0.074, 0.09, 0.093, 2.0, 2.0), (0.15, 0.055, 0.068, 0.07, 2.0, 2.0),
        (0.16, 0.033, 0.041, 0.042, 2.0, 2.0), (0.166, 0.0, 0.0, 0.0, 2.0, 2.0)]
    def _dense(col):
        out = catmull([V((r[0], r[col], 0)) for r in _SEC], 40)
        zs = np.array([p.x for p in out]); vs = np.array([p.y for p in out])
        o = np.argsort(zs, kind='stable')
        return zs[o], vs[o]
    _ZS, _WS = _dense(1); _, _FS = _dense(2); _, _BS = _dense(3); _, _EF = _dense(4); _, _EB = _dense(5)
    _ZLO, _ZHI = _SEC[0][0], _SEC[-1][0]
    def _sec(z):
        return (np.maximum(np.interp(z, _ZS, _WS), 1e-5), np.interp(z, _ZS, _FS), np.interp(z, _ZS, _BS),
                np.interp(z, _ZS, _EF), np.interp(z, _ZS, _EB))
    def _f(x, y, z):
        W, F, B, EF, EB = _sec(z)
        c = (B - F) * 0.5; h = np.maximum((F + B) * 0.5, 1e-5)
        yy = y - c
        e = np.where(yy < 0, EF, EB)
        v = (np.abs(x) / W) ** e + (np.abs(yy) / h) ** e
        return np.where((z <= _ZLO) | (z >= _ZHI), 9.0, v ** (1.0 / e))
    # radial table r(θ, φ) from HC by bisection (θ from +Z, φ azimuth: 0 = front (−Y), + toward his left (+X))
    _NT, _NP = 361, 721
    _th = np.linspace(0, math.pi, _NT); _ph = np.linspace(-math.pi, math.pi, _NP)
    TT, PP = np.meshgrid(_th, _ph, indexing='ij')
    DX, DY, DZ = np.sin(TT) * np.sin(PP), -np.sin(TT) * np.cos(PP), np.cos(TT)
    lo = np.zeros_like(TT); hi = np.full_like(TT, 0.3)
    for _ in range(44):
        m = (lo + hi) * 0.5
        inside = _f(DX * m, DY * m, DZ * m) < 1.0
        lo = np.where(inside, m, lo); hi = np.where(inside, hi, m)
    _RT = (lo + hi) * 0.5
    def _gs(a, s): return np.exp(-(a / s) ** 2)
    def _smax(a, b, k=0.0035):
        m = np.maximum(a, b)
        return m + k * np.log(np.exp((a - m) / k) + np.exp((b - m) / k))
    def tibo_disp(x, y, z):
        """forward (−Y) and outward (±X) displacement of the base surface point (x, y, z) (HC-relative)"""
        W, F, B, EF, EB = _sec(z)
        c = (B - F) * 0.5; h = np.maximum((F + B) * 0.5, 1e-5)
        front = np.clip((-(y - c) / h - 0.15) / 0.45, 0, 1); front = front * front * (3 - 2 * front)
        ax = np.abs(x)
        d = np.zeros_like(x); dx = np.zeros_like(x)
        # brow ridge: a band over both brows, strongest over the eyes, a soft glabella between
        d += 0.006 * _gs(z - (TL['browZ'] + 0.002), 0.011) * (1 - np.clip((ax - 0.07) / 0.025, 0, 1)) * (0.7 + 0.3 * _gs(ax - 0.045, 0.025))
        # eye sockets
        d -= 0.0075 * _gs(ax - TL['eyeX'], 0.02) * _gs(z - (TL['eyeZ'] + 0.002), 0.013)
        # the nose: a straight dorsum from the nasion to a round, bulbous tip, a sloped underside back to the lip
        nz0, nz1, nzb = TL['nasion'], TL['ntip'], TL['nbase']
        s = np.clip((nz0 - z) / (nz0 - (nz1 + 0.006)), 0, 1)
        dors = (0.004 + 0.018 * s - 0.003 * s ** 4) * np.where(z > nz0, _gs(z - nz0, 0.007), 1.0) * np.where(z < nz1 + 0.006, _gs(z - (nz1 + 0.006), 0.006), 1.0)
        wn = 0.0085 + 0.0055 * s
        cross = np.sqrt(np.clip(1 - (ax / (wn * 1.35)) ** 2, 0, 1)) ** 1.3
        dn = dors * cross
        # the tip: a soft ball (radius ≈ 1.25 cm) whose front reaches ≈ 3.7 cm off the face plane
        rt = np.sqrt((x / 0.0165) ** 2 + ((z - (nz1 + 0.001)) / 0.018) ** 2)
        tip = 0.029 * np.exp(-1.0 * rt ** 3) * (1 - np.clip(rt - 1.6, 0, 1))   # v5b: a flatter-topped (round, not pointed) bulb
        # nostril wings (alae) either side of the tip, set back
        wings = 0.013 * np.exp(-1.8 * (((ax - 0.0145) / 0.0095) ** 2 + ((z - (nzb + 0.007)) / 0.0095) ** 2))
        # the underside: the columella falls back to the lip
        d += _smax(_smax(dn, tip), wings)
        # cheekbones (forward + outward), the soft hollow under them, the apples of the cheeks pushed up by the grin
        cb = _gs(ax - 0.078, 0.022) * _gs(z + 0.012, 0.016)
        d += 0.0045 * cb; dx += 0.004 * cb
        d -= 0.002 * _gs(ax - 0.074, 0.016) * _gs(z + 0.06, 0.014)
        d += 0.0042 * _gs(ax - 0.054, 0.017) * _gs(z + 0.05, 0.014)
        # the muzzle round the mouth (teeth arch), philtrum, the crease under the lower lip, a square chin
        d += 0.0075 * _gs(x, 0.042) * _gs(z - (TL['mouth'] + 0.004), 0.022)
        d += 0.0014 * _gs(x, 0.007) * _gs(z - (nzb - 0.012), 0.008)
        d -= 0.0028 * _gs(x, 0.024) * _gs(z + 0.118, 0.006)
        d += 0.007 * np.exp(-(x / 0.038) ** 4) * _gs(z - TL['chin'], 0.015)
        # the jaw line: a crisp edge along the lower jaw (outward at the jaw angle)
        ja = _gs(z + 0.128, 0.014) * _gs(y + 0.0, 0.03) * np.clip((ax - 0.05) / 0.03, 0, 1)
        dx += 0.004 * ja
        return d * front, dx * front * np.sign(x)
    def tibo_surface_np(DXa, DYa, DZa):
        th = np.arccos(np.clip(DZa, -1, 1)); ph = np.arctan2(DXa, -DYa)
        fi = th / math.pi * (_NT - 1); fj = (ph + math.pi) / TAU * (_NP - 1)
        i0 = np.clip(np.floor(fi).astype(int), 0, _NT - 2); j0 = np.clip(np.floor(fj).astype(int), 0, _NP - 2)
        a = fi - i0; b = fj - j0
        r = (_RT[i0, j0] * (1 - a) * (1 - b) + _RT[i0 + 1, j0] * a * (1 - b) + _RT[i0, j0 + 1] * (1 - a) * b + _RT[i0 + 1, j0 + 1] * a * b)
        x, y, z = DXa * r, DYa * r, DZa * r
        d, dx = tibo_disp(x, y, z)
        return (x + dx) * HS, (y - d) * HS, z * HS
def head_surface(dirv):
    x, y, z = dirv
    if not LAUREN:
        px, py, pz = tibo_surface_np(np.array([x]), np.array([y]), np.array([z]))
        return HC + V((float(px[0]), float(py[0]), float(pz[0])))
    # Lauren: a radial chibi head (Tibo returned above)
    # v5 (sheet): the features sit low on a broad face — eyes −0.08, nose −0.11, mouth −0.145, chin −0.182 — the
    # cheeks full and wide down to the mouth, the lower face a little proud of the forehead in profile
    rx, ry, rz = HR
    if z < 0: rz = 0.182
    low = clamp(-z * 1.25)
    rx *= 1 - 0.15 * low ** 1.8      # soft round chin
    ry *= (1 - 0.08 * low ** 1.4) * (1 + 0.1 * clamp(-y * 2) * smooth(0.1, 0.75, -z) * (1 - smooth(0.82, 1.0, -z)))
    # chibi face plane: a superellipse in plan for the front half (broad, flat-ish face, full cheeks)
    front = clamp(-y * 1.6)
    e = 2.0 + 0.6 * front
    hl = math.hypot(x, y)
    k = 1.0
    if hl > 1e-6:
        cx, cy = abs(x) / hl, abs(y) / hl
        k = (cx ** e + cy ** e) ** (-1 / e)
    p = V((x * rx * k, y * ry * k, z * rz))
    if True:
        # v2: a fuller, rounder lower face (mochi cheeks): the lower half is a superellipse in elevation, so the
        # cheeks stay wide down to the blush line before rounding into the small chin
        ev = 2.0 + 0.75 * smooth(0.0, 0.6, -z) * (1 - 0.6 * smooth(0.75, 1.0, -z))
        hl2 = math.hypot(x, y)
        kv = (hl2 ** ev + abs(z) ** ev) ** (-1 / ev)
        p = V((p.x * kv, p.y * lerp(1.0, kv, 0.5), p.z * lerp(1.0, kv, 0.35)))
    p.y += 0.012 * clamp(y) * clamp(z + 0.3)            # fuller cranium at the back
    for s in (1, -1):
        p += V((s * 0.5, -0.82, -0.28)).normalized() * 0.021 * gauss(dirv, V((s * 0.55, -0.66, -0.52)), 0.42)   # full mochi cheeks
    p += V((0, -1, 0.1)).normalized() * 0.005 * gauss(dirv, V((0, -0.84, -0.54)), 0.11)    # a button nose
    p += V((0, -0.6, -0.8)).normalized() * 0.003 * gauss(dirv, V((0, -0.6, -0.8)), 0.25)
    return HC + p
def on_head(dirv, out=0.0):
    p = head_surface(dirv.normalized())
    return p + (p - HC).normalized() * out
def head_dir_at(az, dz):
    """direction from HC whose head-surface point has azimuth az and height HC.z + dz"""
    lo, hi = -1.4, 1.4
    for _ in range(40):
        m = (lo + hi) / 2
        dv = V((math.sin(az) * math.cos(m), -math.cos(az) * math.cos(m), math.sin(m)))
        if head_surface(dv).z - HC.z < dz: lo = m
        else: hi = m
    m = (lo + hi) / 2
    return V((math.sin(az) * math.cos(m), -math.cos(az) * math.cos(m), math.sin(m)))
def make_head():
    NU, NV = (300, 220) if LAUREN else (380, 300)
    verts, faces, cols, fuv = [], [], [], []
    FACE_AZ = FACE_W / FACE_R
    if not LAUREN:
        # sample densely over the face (azimuth near the front, heights between brow and chin)
        us = np.arange(NU) / NU * 2 - 1                     # −1 … 1 → φ: front at 0
        PHs = math.pi * (0.45 * us + 0.55 * us ** 3)
        vs = np.arange(NV + 1) / NV
        THs = math.pi * (vs + 0.16 * np.sin(TAU * vs) / TAU * 2.4)
        TT2, PP2 = np.meshgrid(THs, PHs, indexing='ij')
        px, py, pz = tibo_surface_np(np.sin(TT2) * np.sin(PP2), -np.sin(TT2) * np.cos(PP2), np.cos(TT2))
        PTS = np.stack([px, py, pz], -1) + np.array(HC)
    for j in range(NV + 1):
        th = math.pi * j / NV
        for i in range(NU):
            ph = TAU * i / NU
            if LAUREN:
                d = V((math.sin(th) * math.sin(ph), -math.sin(th) * math.cos(ph), math.cos(th)))
                p = head_surface(d)
            else:
                p = V(PTS[j, i].tolist())
            verts.append(p)
            az = math.atan2(p.x - HC.x, -(p.y - HC.y))
            front = smooth(1.45, 1.15, abs(az))
            cols.append((front, front, front))
            fuv.append((0.5 + az / (2 * FACE_AZ), 0.5 + (p.z - HC.z) / (2 * FACE_W)))
    for j in range(NV):
        for i in range(NU):
            a = j * NU + i; b = j * NU + (i + 1) % NU
            faces.append((a, a + NU, b + NU, b))
    ob = new_obj('head', verts, faces, mat('face', (0.97, 0.82, 0.72)), uvs=fuv, colors=cols)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons: p.use_smooth = True
    return ob
head = make_head()

# ears (Tibo): a dished shell with a rolled rim, lying close to the head with the back edge flaring out
def make_ear(s):
    side = 'L' if s > 0 else 'R'
    if LAUREN: dv, EW, EH, FL = head_dir_at(s * 1.52, -0.095), 0.021, 0.032, 0.014   # v5: bigger, lower (sheet)
    else: dv, EW, EH, FL = head_dir_at(s * 1.8, -0.056), 0.023, 0.037, 0.028   # v5: top at the eye line, lobe at the mouth line (sheet)
    c = on_head(dv, -0.004 if LAUREN else 0.0)
    n = (on_head(dv, 0.01) - c).normalized()                # outward
    up = V((0, 0, 1)); up = (up - n * up.dot(n)).normalized()
    back = n.cross(up).normalized()
    if back.y < 0: back = -back                               # toward the back of the head
    up = (up * math.cos(0.25) + back * math.sin(0.25)).normalized()   # the top leans back
    verts, faces = [], []
    NU, NV = 32, 14
    for j in range(NV + 1):
        v = j / NV
        for i in range(NU):
            a = TAU * i / NU
            ca, sa = math.cos(a), math.sin(a)
            ex = EW * ca * (1 - 0.3 * clamp(-sa))                # narrower lobe
            ez = EH * sa * (1 + 0.12 * clamp(sa)) - 0.004
            r = v
            dish = -0.005 * math.sin(math.pi * r) * (1 - r)
            rim = 0.0035 * smooth(0.72, 0.92, r) * (1 - smooth(0.96, 1.0, r))
            flare = FL * r * clamp(ca * 0.8 + 0.4)                  # the back edge stands off the head
            verts.append(c + back * (ex * r) + up * (ez * r) + n * (0.003 + dish + rim + flare))
    for j in range(NV):
        for i in range(NU):
            a = j * NU + i; b = j * NU + (i + 1) % NU
            faces.append((a, b, b + NU, a + NU) if s > 0 else (a, a + NU, b + NU, b))
    ob = new_obj('ear' + side, verts, faces, mat('skin'))
    solidify(ob, 0.005, -1)
    return ob
EARS = [make_ear(s) for s in (1, -1)]

# ======================= hair =======================
HAIR = mat('hair', (0.17, 0.11, 0.09))
def clump(L_, path, w0, w1, thick, nu=12, tip=0.2, shade=(0.8, 1.15), root=0.0, hullc=None):
    """A hair clump: an almond cross-section ribbon along path, wide side tangent to the head (or to the
    falling-hair hull below it), tapering to a point at the tip. Appended into the shared lists."""
    verts, faces, cols = L_
    N = len(path) - 1
    b0 = len(verts)
    prev = None
    for k, p in enumerate(path):
        t = k / N
        tg = (path[min(N, k + 1)] - path[max(0, k - 1)]).normalized()
        n = (p - HC); n.z *= 0.6
        if p.z < HC.z - 0.08:   # below the head: the normal points away from the body axis
            nb = V((p.x, p.y - 0.02, 0))
            n = n.normalized().lerp(nb.normalized() if nb.length > 1e-4 else n.normalized(), smooth(HC.z - 0.08, HC.z - 0.2, p.z))
        n = n.normalized()
        bi = tg.cross(n)
        if bi.length < 1e-6: bi = prev if prev is not None else V((1, 0, 0))
        bi = bi.normalized()
        if prev is not None and bi.dot(prev) < 0: bi = -bi
        prev = bi
        nn = bi.cross(tg).normalized()
        taper = ((1 - smooth(1 - tip, 1.0, t)) if tip > 0 else (1 - 0.6 * smooth(0.85, 1.0, t))) * 0.92 + 0.08 * (1 - t)
        rt = (0.2 + 0.8 * smooth(0.0, root, t)) if root > 0 else 1.0
        w = lerp(w0, w1, t) * taper * rt + 0.0008
        th = thick * (0.5 + 0.5 * taper) * (0.4 + 0.6 * rt) + 0.0006
        g = lerp(shade[0], shade[1], smooth(0, 0.5, t)) * (1 - 0.15 * smooth(0.7, 1, t))
        for m in range(nu):
            a = TAU * m / nu
            ca, sa = math.cos(a), math.sin(a)
            prof = abs(sa) ** 0.85 * (1 if sa >= 0 else 0.7)
            verts.append(p + bi * ca * w + nn * (prof * (1 if sa >= 0 else -1)) * th)
            st_ = 1 - 0.14 * (0.5 + 0.5 * math.cos(ca * 7.0 + b0 * 0.37)) if LAUREN else 1.0   # strand streaks
            cols.append((g * (0.9 + 0.1 * ca) * st_, g * st_, g * st_))
    for k in range(N):
        for m in range(nu):
            a = b0 + k * nu + m; b = b0 + k * nu + (m + 1) % nu
            faces.append((a, b, b + nu, a + nu))
    faces.append(tuple(b0 + N * nu + m for m in range(nu)))
    faces.append(tuple(b0 + m for m in reversed(range(nu))))

def scalp(cover_fn, thick_fn, name='scalp', dark=1.0):
    NU, NV = 200, 110
    verts, faces, cols = [], [], []
    keep = {}
    for j in range(NV + 1):
        th = math.pi * 0.86 * j / NV
        for i in range(NU):
            ph = TAU * i / NU
            d = V((math.sin(th) * math.sin(ph), -math.sin(th) * math.cos(ph), math.cos(th)))
            cov = cover_fn(d)
            t = thick_fn(d) * cov ** 0.6 - 0.016 * (1 - cov) ** 0.35
            verts.append(on_head(d, 0.002 + t))
            g = (0.75 + 0.3 * clamp(d.z) + 0.08 * math.sin(ph * 14 + th * 3)) * dark
            cols.append((g, g, g))
            keep[(j, i)] = cov > 0.02
    for j in range(NV):
        for i in range(NU):
            i2 = (i + 1) % NU
            if keep[(j, i)] or keep[(j, i2)] or keep[(j + 1, i)] or keep[(j + 1, i2)]:
                a = j * NU + i; b = j * NU + i2
                faces.append((a, b, b + NU, a + NU))
    ob = new_obj(name, verts, faces, HAIR, colors=cols)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(ob.data); bm.free()
    solidify(ob, 0.003, -1)
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def guided(d0, d1, n, lift, extra=None):
    """Path hugging the head from d0 to d1 (normalised lerp), lift(t) above the surface."""
    pts = []
    for k in range(n + 1):
        t = k / n
        d = (d0.normalized() * (1 - t) + d1.normalized() * t).normalized()
        p = on_head(d, lift(t))
        if extra: p = p + extra(t, p)
        pts.append(p)
    return pts
def guided3(d0, d1, d2, n, lift):
    """Quadratic (d0 → d1 → d2) path over the head."""
    pts = []
    for k in range(n + 1):
        t = k / n
        d = (d0.normalized() * (1 - t) ** 2 + d1.normalized() * 2 * t * (1 - t) + d2.normalized() * t * t).normalized()
        pts.append(on_head(d, lift(t)))
    return pts

# glasses geometry is needed by the bangs (they must fall in front of the top rim)
EYE_AZ, EYE_DZ = (0.43, -0.074) if LAUREN else (0.47, -0.05)   # v5: Lauren's eyes low on the face (sheet)
if LAUREN:
    LENS_R = 0.065
    LENS_TILT, LENS_PANTO = 0.24, 0.0
    def lens_frame(s):
        dv = head_dir_at(EYE_AZ * s, EYE_DZ - 0.006)   # sits a touch low
        fp = head_surface(dv)
        n = V((s * math.sin(LENS_TILT), -math.cos(LENS_TILT), 0))
        ex = V((s * math.cos(LENS_TILT), math.sin(LENS_TILT), 0))     # outward (and back)
        ez = V((0, 0, 1)) * math.cos(LENS_PANTO) + n * math.sin(LENS_PANTO)  # top tips forward
        ez = (ez - ex * ez.dot(ex)).normalized()
        n = ex.cross(ez).normalized() * (1 if s > 0 else -1)
        if n.y > 0: n = -n
        # push forward (straight ahead) until the whole rim clears the face by 0.9 cm
        off = 0.0
        for _ in range(60):
            c = V((fp.x, fp.y, fp.z)) + V((0, -1, 0)) * off
            ok = True
            for i in range(48):
                a = TAU * i / 48
                for rr in (1.0, 0.6, 0.0):
                    q = c + ex * math.cos(a) * LENS_R * rr + ez * math.sin(a) * LENS_R * rr
                    hs = head_surface((q - HC).normalized())
                    if (q - HC).length - (hs - HC).length < (0.012 if not LAUREN else 0.009): ok = False; break
                if not ok: break
            if ok: break
            off += 0.002
        return c, ex, ez, n
    LENS = {s: lens_frame(s) for s in (1, -1)}
    RIM_TOP_Y = max(LENS[1][0].y, (LENS[1][0] + LENS[1][2] * LENS_R).y)

if LAUREN:
    # v5 (concept/lauren_sheet_a.png): a thin scalp shell under everything; the clumps make the volume.
    #   crown — wide clumps from a soft part over the dome, behind the ears, flyaway loops above it
    #   bangs — ~16 SEPARATE pointed locks (no fill slab): uneven lengths round the glasses' top rim (an "M" — the
    #           ones over the lenses and the centre a little longer, two thin strands crossing the frames), forehead
    #           showing between their tips
    #   side locks — thin face-framing locks from the temples falling in front of the little ears, curving in at the
    #           jaw; the ears peek out (the long hair is tucked behind them)
    #   long hair — big S-wavy clumps to the hips, each with its own wavelength and phase (no corrugated ridges),
    #           an A-line wider at the bottom, separated tapered tips (some split), a darker under-layer
    #   front locks — wavy masses falling in front of the shoulders to the hem
    EAR_D = [head_dir_at(s_ * 1.52, -0.095) for s_ in (1, -1)]
    def ear_k(d): return max(gauss(d, e, 0.19) for e in EAR_D)
    LHL = [(0, 0.085), (40, 0.065), (62, 0.025), (76, -0.035), (86, -0.05), (100, -0.05), (112, -0.12), (128, -0.21), (180, -0.21)]
    def lhairline(az):
        a = abs(math.degrees(az)); z = LHL[-1][1]
        for k in range(len(LHL) - 1):
            if a <= LHL[k + 1][0]:
                t = (a - LHL[k][0]) / (LHL[k + 1][0] - LHL[k][0]); t = t * t * (3 - 2 * t)
                z = lerp(LHL[k][1], LHL[k + 1][1], t); break
        return z
    def cover(d):
        p = head_surface(d) - HC
        zh = lhairline(math.atan2(p.x, -p.y))
        return smooth(zh - 0.012, zh + 0.012, p.z) * (1 - smooth(0.45, 0.8, ear_k(d)))   # the ears show
    sc = scalp(cover, lambda d: 0.013 + 0.012 * clamp(d.z + 0.1))
    HV, HF, HCOL = [], [], []
    L = (HV, HF, HCOL)
    rh = random.Random(77)
    PART = V((0.08, -0.22, 0.97)).normalized()   # a soft part a little to her left
    # --- crown: clumps from the part flowing over the dome to the sides (behind the ears) and the back
    for k in (range(30) if 'crown' not in SKIP else ()):
        a = lerp(-2.15, 2.15, k / 29)
        if abs(a) < 1.25: continue        # the back of the head is covered by the long clumps (no seam at the nape)
        d0 = (PART * 0.8 + V((math.sin(a) * 0.3, math.cos(a) * 0.25, 0))).normalized()
        tuck = 0.5 * math.exp(-((abs(a) - 1.75) / 0.35) ** 2)                  # sides: pass behind the ears
        d1 = V((math.sin(a), math.cos(a) * 0.95 + 0.05 + tuck, -0.36 + 0.46 * smooth(1.45, 2.15, abs(a)))).normalized()
        clump(L, guided(d0, d1, 16, lambda t: 0.03 + 0.007 * math.sin(math.pi * t) - 0.008 * t), 0.072, 0.064, 0.013, tip=0.0, shade=(0.95, 1.06))
    # --- flyaways: loose strands arcing out of the crown (the sheet's loops)
    for k, (a, ln) in enumerate(((-0.95, 0.055), (-0.35, 0.065), (0.2, 0.06), (0.75, 0.055), (1.5, 0.05), (-1.65, 0.05), (0.45, 0.045), (-0.6, 0.04))):
        d0 = (PART * 0.6 + V((math.sin(a) * 0.4, math.cos(a) * 0.35, 0.1))).normalized()
        b0 = on_head(d0, 0.028)
        outv = (b0 - HC).normalized(); tg = V((math.sin(a), math.cos(a) * 0.8, -0.3)).normalized()
        pts = [b0 + outv * ln * 0.6 * math.sin(math.pi * 0.62 * i / 12) + tg * ln * (i / 12) for i in range(13)]
        clump(L, pts, 0.007, 0.0025, 0.0022, tip=0.6, shade=(0.9, 1.1))
    # --- bangs: separate pointed locks from the front of the part over the forehead, tips round the top rim
    rim_top = EYE_DZ - 0.006 + LENS_R          # height of the rim's top (HC-relative)
    lens_front_y = min(LENS[1][0].y, LENS[-1][0].y)
    def bang(yaw, dz_tip, w0, thick, tip, lift0, wob, curl, shade=(0.8, 1.15), root_yaw=None):
        tipd = head_dir_at(yaw, dz_tip)
        ry_ = yaw if root_yaw is None else root_yaw
        root = (PART * 0.72 + V((math.sin(ry_) * 0.55, -0.32, 0.78)) * 0.28).normalized()
        mid = (root * 0.3 + tipd * 0.7 + V((0, -0.3, 0.2))).normalized()
        n = 22
        pts = guided3(root, mid, tipd, n, lambda t: lift0 + 0.016 * math.sin(math.pi * min(1, t * 1.05)) + 0.012 * t)
        sd = V((math.cos(yaw), math.sin(yaw), 0))
        for i, p in enumerate(pts):
            t = i / n
            q = p + sd * (wob * math.sin(t * 5.0 + yaw * 7) * smooth(0.25, 0.8, t) + curl * smooth(0.6, 1.0, t) ** 2)
            # a tip that drops past the rim top stays in front of the frames
            if q.z - HC.z < rim_top + 0.004 and abs(math.sin(yaw)) < 0.75:
                q.y = min(q.y, lens_front_y - 0.006)
            pts[i] = q
        clump(L, pts, w0, w0 * 0.72, thick, tip=tip, shade=shade)
    if 'bangs' not in SKIP:
        # (yaw of the tip, tip height below the rim top, root width, sweep toward the temple) — eleven locks of
        # uneven width with forehead between their tips: the "M" of the sheet (long over the lenses and at the
        # centre, short between), the outer ones sweeping out to the temples
        LOCKS = [(-0.93, -0.066, 0.066, 0.05), (-0.74, -0.03, 0.076, 0.03), (-0.56, -0.046, 0.082, 0.012), (-0.39, -0.026, 0.076, 0.0),
                 (-0.2, -0.016, 0.072, -0.004), (-0.04, -0.036, 0.078, 0.0), (0.14, -0.018, 0.074, 0.004), (0.32, -0.03, 0.08, 0.0),
                 (0.5, -0.048, 0.078, -0.01), (0.69, -0.028, 0.076, -0.028), (0.9, -0.064, 0.066, -0.05),
                 (-0.65, -0.012, 0.06, 0.02), (0.6, -0.016, 0.06, -0.02), (-0.12, -0.022, 0.056, 0.0), (0.23, -0.01, 0.056, 0.0)]   # v5b: fuller
        for k, (yaw, dz, w0, sweep) in enumerate(LOCKS):
            yaw += 0.02 * (rh.random() - 0.5)
            bang(yaw - sweep * 2.5, rim_top + 0.018 + 0.8 * dz + 0.008 * (rh.random() - 0.5), w0 * (0.95 + 0.1 * rh.random()), 0.0085,
                 0.26 + 0.08 * rh.random(), 0.024, 0.002 + 0.002 * rh.random(), 0.0, root_yaw=yaw * 0.8)
        # a soft under-layer of shorter, darker locks filling the roots (so the crown doesn't show between)
        for k in range(9):
            yaw = lerp(-0.85, 0.85, k / 8)
            bang(yaw, rim_top + 0.014, 0.085, 0.007, 0.35, 0.017, 0.0, 0.0, shade=(0.62, 0.8))
        # two thin strands crossing in front of the frames
        for yaw, dz, cu in ((-0.45, rim_top - 0.04, -0.012), (0.3, rim_top - 0.032, 0.01)):
            bang(yaw, dz, 0.013, 0.004, 0.75, 0.028, 0.002, cu, shade=(0.85, 1.1))
    # --- side locks: from the temples, in front of the ears, curving in round the cheeks to below the jaw
    for s in ((1, -1) if 'side' not in SKIP else ()):
        for j2 in range(2):
            root = (PART * 0.55 + V((s * 0.75, -0.3, 0.6)) * 0.45).normalized()
            via = head_dir_at(s * (1.12 + 0.06 * j2), -0.03)
            end = head_dir_at(s * (1.02 - 0.04 * j2), -0.19 - 0.025 * j2)    # curving in round the cheek
            n = 26
            pts = guided3(root, via, end, n, lambda t: 0.024 + 0.01 * math.sin(math.pi * t) + 0.02 * smooth(0.55, 1.0, t))
            for i, p in enumerate(pts):
                t = i / n
                pts[i] = p + V((s, 0, 0)) * (0.006 * math.sin(t * 8 + j2) * smooth(0.3, 0.7, t) - 0.012 * smooth(0.7, 1.0, t) ** 2) + V((0, -1, 0)) * 0.01 * smooth(0.75, 1.0, t)
            clump(L, pts, 0.024 - 0.006 * j2, 0.012, 0.006, tip=0.55)
    # --- long hair: wavy clumps from the crown, behind the ears, falling in an A-line to the hips
    def long_clump(a, zend, rk, w0, w1, thick, shade, ph, lam, amp, curl, tipk=0.3, LL=None):
        tuck = 0.45 * math.exp(-((abs(a) - 1.62) / 0.32) ** 2)                   # behind the ears
        d0 = (PART * 0.8 + V((math.sin(a) * 0.3, math.cos(a) * 0.25, 0))).normalized()     # from the part
        dn = V((math.sin(a), math.cos(a) * 0.9 + 0.1 + tuck, -0.42)).normalized()
        q0 = on_head(dn, 0.03)
        pts = guided(d0, dn, 14, lambda t: (0.024 + 0.008 * math.sin(math.pi * t) + 0.006 * t) * rk)
        n2 = 40
        side = V((math.cos(a), -math.sin(a), 0))
        outd = V((math.sin(a), math.cos(a), 0))
        for i in range(1, n2 + 1):
            t = i / n2
            z = lerp(q0.z, zend, t)
            h = hull(a, t)
            h = V((h.x * rk, HULL_C + (h.y - HULL_C) * rk, 0))
            k_ = smooth(0.0, 0.42, t)
            p = V((lerp(q0.x, h.x, k_), lerp(q0.y, h.y, k_), z))
            wz = q0.z - z
            am = smooth(0.03, 0.35, t)
            p += side * amp * am * math.sin(wz * TAU / lam + ph)                     # S-waves swing side to side
            p += outd * (0.01 * am * math.sin(wz * TAU / lam + ph + 1.3) + 0.022 * smooth(0.7, 1.0, t) ** 2)
            p += side * curl * smooth(0.78, 1.0, t) ** 2                               # the ends curl
            pts.append(p)
        clump(LL or L, pts, w0, w1, thick, nu=14, tip=tipk, shade=shade)
        return pts
    if 'long' not in SKIP:
        for k in range(18):   # under-layer (shadowed)
            a = lerp(-1.65, 1.65, k / 17) + 0.04 * (rh.random() - 0.5)
            long_clump(a, 0.26 + 0.04 * rh.random(), 0.86, 0.08, 0.06, 0.015, (0.48, 0.6), TAU * rh.random(), 0.13 + 0.06 * rh.random(), 0.022, 0.0)
        # v5b: two interleaved tiers of distinct wavy clumps — the back tier darker and a little inside, the front tier
        # lighter and proud of it — so neighbours overlap with a depth step (an ink line between every clump) and the
        # staggered, tapered tips leave gaps at the ends; thin light strand lines on the front tier; loose flyaways
        HLV, HLF, HLC = [], [], []
        NBK = 34
        for k in range(NBK):
            u = k / (NBK - 1)
            front = k % 2 == 1
            a = lerp(-1.75, 1.75, u) + 0.025 * (rh.random() - 0.5)
            zend = 0.19 + 0.07 * rh.random() + 0.03 * smooth(1.2, 1.75, abs(a)) + (0.0 if front else 0.02)
            ph, lam, amp = TAU * rh.random(), 0.15 + 0.08 * rh.random(), 0.032 + 0.022 * rh.random()
            curl = 0.018 * (1 if rh.random() > 0.5 else -1)
            w0 = (0.078 + 0.02 * rh.random()) * (1.0 if front else 1.1)
            rk = (1.045 if front else 0.975) + 0.02 * (rh.random() - 0.5)
            shade = (0.88, 1.22) if front else (0.66, 0.9)
            pts = long_clump(a, zend, rk, w0, w0 * 1.08, 0.017, shade, ph, lam, amp, curl, tipk=0.3)
            if front and rh.random() < 0.6:
                # a light strand line along the clump (outside it a few mm), from the crown down two thirds
                i0, i1 = int(len(pts) * (0.3 + 0.1 * rh.random())), int(len(pts) * (0.62 + 0.15 * rh.random()))
                off = (rh.random() - 0.5) * 0.4
                side = V((math.cos(a), -math.sin(a), 0))
                sub = []
                for i in range(i0, i1):
                    q = pts[i]
                    o_ = V((q.x, q.y - HULL_C, 0)); o_ = o_.normalized() if o_.length > 1e-4 else V((0, 1, 0))
                    if q.z > HC.z - 0.08: o_ = (q - HC).normalized()
                    sub.append(q + o_ * 0.0115 + side * off * w0 * 0.5)
                clump((HLV, HLF, HLC), sub, 0.0032, 0.0016, 0.001, nu=8, tip=0.45, shade=(1.0, 1.0))
            if rh.random() < 0.12:   # a split end: a narrower lock peeling off the lower third
                sd = V((math.cos(a), -math.sin(a), 0)) * (1 if rh.random() > 0.5 else -1)
                i0 = int(len(pts) * 0.62)
                sub = [pts[i] + sd * 0.026 * smooth(i0, len(pts) - 1, i) + V((0, 0, -0.02 * smooth(i0, len(pts) - 1, i))) for i in range(i0, len(pts))]
                clump(L, sub, w0 * 0.45, w0 * 0.3, 0.01, nu=12, tip=0.55, shade=(0.9, 1.1))
        # flyaways leaving the silhouette at the sides and the hem (the sheet's loose wisps)
        for k, a in enumerate((-1.62, -1.35, -1.0, 1.05, 1.4, 1.66)):
            ph = TAU * rh.random()
            pts = long_clump(a, 0.36 + 0.1 * rh.random(), 1.1 + 0.04 * rh.random(), 0.012, 0.007, 0.0035, (0.95, 1.15), ph, 0.17, 0.05, 0.03, tipk=0.6)
        hairHi = new_obj('hairHi', HLV, HLF, mat('hairHi', (0.42, 0.3, 0.24)), colors=HLC) if HLV else None
    # --- front locks: from in front of the ears, falling over the front of the shoulders to the hem
    for s in ((1, -1) if 'front' not in SKIP else ()):
        for j2 in range(3):
            d0 = head_dir_at(s * (1.95 + 0.12 * j2), -0.06 - 0.03 * j2)              # from behind the ear …
            start = on_head(d0, 0.026)
            pts = []
            n = 34
            zend = 0.29 - 0.035 * j2 + 0.01 * s
            ph = TAU * rh.random(); lam = 0.13 + 0.05 * rh.random()
            for i in range(n + 1):
                t = i / n
                z = lerp(start.z, zend, t)
                x = s * (0.205 + 0.03 * smooth(0.2, 0.8, t) + 0.014 * j2)
                y = lerp(start.y, -0.03 - 0.022 * j2, smooth(0.3, 0.65, t))            # … behind the jaw, then to the front
                p = V((x, y, z))
                if t < 0.3: p = start.lerp(p, smooth(0, 0.3, t))
                wz = start.z - z
                am = smooth(0.12, 0.4, t)
                p += V((s, 0, 0)) * 0.02 * am * math.sin(wz * TAU / lam + ph) + V((0, -1, 0)) * 0.006 * am * math.sin(wz * TAU / lam + ph + 1.4)
                p += V((s, 0, 0)) * 0.012 * smooth(0.8, 1.0, t) ** 2
                pts.append(p)
            clump(L, pts, 0.056 - 0.006 * j2, 0.036, 0.014, tip=0.32)
    # inner hair mass so nothing shows through between the clumps
    verts, faces = [], []
    NU2, NV2 = 48, 28
    for j in range(NV2 + 1):
        v = j / NV2
        z = lerp(NAPE_Z + 0.01, 0.27, v)
        for i in range(NU2 + 1):
            a = lerp(-1.75, 1.75, i / NU2)
            h = hull(a, v)
            verts.append(V((h.x * 0.78, HULL_C + (h.y - HULL_C) * 0.72 + 0.01, z)))
    for j in range(NV2):
        for i in range(NU2):
            q = j * (NU2 + 1) + i
            faces.append((q, q + 1, q + NU2 + 2, q + NU2 + 1))
    inner = new_obj('hairInner', verts, faces, mat('hairDark', (0.09, 0.06, 0.05)))
    solidify(inner, 0.004, 0)
    hairmesh = new_obj('hair', HV, HF, HAIR, colors=HCOL)
else:
    # Tibo v5 (concept sheet tibo_sheet_a): messy SPIKY dark-brown hair with warm reddish highlights — ~140 separate
    # tapered, pointed tufts radiating from a crown whorl: a forward-leaning crest off the forehead (its tips stand
    # ~5 cm proud of the brow in profile), spikes fanning up and out over the temples, the crown standing up in
    # points, the back laid down and back in overlapping points, short sides, a spiky nape and a few locks falling
    # onto the forehead. A dark under-shell carries the volume; every tuft stands its tip off the shell so it gets its
    # own ink edge and the silhouette spikes (front view: hair ≈ 1.4 × the face width, 5–6 cm above the skull).
    def surf_local(d):
        return head_surface(d) - HC
    HL = [(0, 0.104), (18, 0.1), (32, 0.09), (46, 0.083), (60, 0.072), (71, 0.052), (79, 0.022), (85, -0.03), (90, -0.034), (95, -0.004),
          (104, 0.004), (114, -0.006), (124, -0.05), (142, -0.096), (165, -0.112), (180, -0.118)]   # hairline (m above HC) by azimuth
    def hairline_z(az, jag=True):
        a = abs(math.degrees(az))
        z = HL[-1][1]
        for k in range(len(HL) - 1):
            if a <= HL[k + 1][0]:
                t = (a - HL[k][0]) / (HL[k + 1][0] - HL[k][0]); t = t * t * (3 - 2 * t)
                z = lerp(HL[k][1], HL[k + 1][1], t); break
        if jag:   # an irregular hairline rather than a cap edge
            z += 0.0015 * math.sin(az * 23 + 1.3) + 0.001 * math.sin(az * 41)
        return z
    def cover(d):
        p = surf_local(d)
        zh = hairline_z(math.atan2(p.x, -p.y))
        return smooth(zh - 0.004, zh + 0.01, p.z)
    def zone(d):
        front = smooth(0.2, 0.62, -d.y) * smooth(0.3, 0.7, d.z)
        top = smooth(0.55, 0.9, d.z)
        side = smooth(0.5, 0.85, abs(d.x)) * (1 - smooth(0.25, 0.6, d.z))
        back = smooth(0.0, 0.55, d.y) * (1 - smooth(0.4, 0.85, d.z))
        return front, top, side, back
    def tthick(d):
        f, t_, s_, b_ = zone(d)
        p = surf_local(d)
        return 0.005 + 0.024 * smooth(-0.03, 0.12, p.z) * (1 - 0.6 * s_) * (1 - 0.3 * b_) + 0.006 * b_ * smooth(-0.1, 0.0, p.z) + 0.006 * f
    sc = scalp(cover, tthick, dark=0.42)
    HV, HF, HCOL = [], [], []
    L = (HV, HF, HCOL)
    rnd = random.Random(5)
    WHORL = V((0.06, 0.42, 0.9)).normalized()
    def shell_r(d):
        return (head_surface(d) - HC).length + 0.002 + tthick(d) * cover(d) ** 0.6
    def flow_at(d):
        """the comb direction on the scalp: away from the crown whorl, falling at the sides and back"""
        front, top, side, back = zone(d)
        f = d - WHORL * d.dot(WHORL)
        f = f - d * f.dot(d)
        if f.length < 1e-4: f = V((0, -1, 0))
        f = f.normalized()
        f = f + V((0, 0, -1)) * (0.55 * side + 0.75 * back)          # gravity at the sides / back
        f = f + V((0, -0.6, 1.3)) * 0.9 * front                       # the front stands up and forward
        f = f - d * f.dot(d)
        return f.normalized() if f.length > 1e-6 else V((0, 1, 0))
    def tuft(path, w0, thick, hi=1.0, nu=10, red=1.0):
        """a pointed tuft: almond section, wide across the comb, tapering to a sharp tip; dark root and underside,
        a warm streak along the upper ridge"""
        verts, faces, cols = L
        N = len(path) - 1
        b0 = len(verts)
        prev = None
        for k, p in enumerate(path):
            t = k / N
            tg = (path[min(N, k + 1)] - path[max(0, k - 1)]).normalized()
            n = (p - HC).normalized()
            bi = tg.cross(n)
            if bi.length < 1e-6: bi = prev if prev is not None else V((1, 0, 0))
            bi = bi.normalized()
            if prev is not None and bi.dot(prev) < 0: bi = -bi
            prev = bi
            nn = bi.cross(tg).normalized()
            if nn.dot(n) < 0: nn = -nn
            taper = (1 - t) ** 1.05 * (0.78 + 0.22 * smooth(0.0, 0.15, t))
            w = w0 * 1.2 * taper + 0.0003
            th = thick * (1 - t) ** 0.6 * (0.75 + 0.25 * smooth(0.0, 0.2, t)) + 0.0003
            along = lerp(0.5, 1.0, smooth(0.0, 0.5, t))
            for m in range(nu):
                a = TAU * m / nu
                ca, sa = math.cos(a), math.sin(a)
                prof = abs(sa) ** 0.75 * (1 if sa >= 0 else 0.55)
                verts.append(p + bi * ca * w + nn * (prof * (1 if sa >= 0 else -1)) * th)
                if sa >= 0: across = 0.3 + 0.7 * hi * math.exp(-((ca - 0.25) / 0.3) ** 2)
                else: across = 0.2
                g = clamp(along * across)
                hl = g * g                                        # the highlights go warm/red
                cols.append((g, g * lerp(0.92, 0.84, hl * red), g * lerp(0.9, 0.76, hl * red)))
        for k in range(N):
            for m in range(nu):
                a = b0 + k * nu + m; b = b0 + k * nu + (m + 1) % nu
                faces.append((a, b, b + nu, a + nu))
        faces.append(tuple(b0 + N * nu + m for m in range(nu)))
        faces.append(tuple(b0 + m for m in reversed(range(nu))))
    def grow(d, Lg, stand, n=14, bend=None, sink=0.006):
        """walk from the scalp direction d along the comb, rising off the shell at angle stand(t) (radians)"""
        d = d.normalized()
        p = HC + d * (shell_r(d) - sink)
        path = [p]
        for i2 in range(1, n + 1):
            t = i2 / n
            dd = (p - HC).normalized()
            f = flow_at(dd)
            if bend: f = (f + bend(t)).normalized()
            f = (f - dd * f.dot(dd)).normalized()
            a = stand(t)
            step = (f * math.cos(a) + dd * math.sin(a)).normalized() * (Lg / n)
            p = p + step
            r_min = shell_r((p - HC).normalized()) + 0.001 * t
            if (p - HC).length < r_min: p = HC + (p - HC).normalized() * r_min
            path.append(p)
        return path
    specs = []   # (sort key, path, w0, thick, hi)
    # A. the body of the hair: a jittered Fibonacci cover thinned to a minimum spacing → distinct tufts
    cand = []
    NF = 2400
    for k in range(NF):
        i = k + 0.5
        phi = math.acos(1 - 1.4 * i / NF)
        th = math.pi * (1 + 5 ** 0.5) * i
        d = V((math.sin(phi) * math.cos(th), math.sin(phi) * math.sin(th), math.cos(phi)))
        if cover(d) > 0.55: cand.append(d)
    rnd.shuffle(cand)
    seeds = []
    for d in cand:
        front, top, side, back = zone(d)
        sp = lerp(0.3, 0.26, max(front, top)) * lerp(1.0, 0.85, side)
        if all((d - e).length > sp for e in seeds): seeds.append(d)
    for d in seeds:
        front, top, side, back = zone(d)
        r1, r2, r3 = rnd.random(), rnd.random(), rnd.random()
        Lg = (0.068 + 0.024 * r1) * (1 + 0.2 * top + 0.15 * front) * lerp(1.0, 0.55, side) * lerp(1.0, 0.9, back)
        near_front = smooth(0.06, 0.0, (head_surface(d) - HC).z - hairline_z(math.atan2(d.x, -d.y), False)) * smooth(0.2, 0.6, -d.y)
        Lg *= (1 - 0.55 * near_front) * (1 - 0.35 * front * (1 - top))     # nothing long hangs off the front hairline (the crest does that job)
        a0 = (0.22 + 0.5 * top + 0.3 * front) * (1 - 0.7 * side) * (1 - 0.7 * back) * (0.85 + 0.3 * r2) + 0.5 * near_front
        stand = lambda t, a0=a0, top=top: a0 * (1 - lerp(0.55, 0.1, top) * t) + 0.12 * (1 - t) + 0.25 * top * t
        tw = V(((r3 - 0.5) * 0.25, (r1 - 0.5) * 0.15, (r2 - 0.5) * 0.1))     # a little tousled
        path = grow(d, Lg, stand, 14, bend=lambda t, tw=tw: tw * (0.4 + t))
        w = (0.03 + 0.01 * r2) * (1 + 0.1 * front) * lerp(1, 0.8, side) * lerp(1, 0.85, top)
        specs.append((d.y + 0.3 * (1 - d.z), path, w, (0.011 + 0.003 * top) * lerp(1, 0.7, side), 0.85 + 0.3 * r3))
    def growdir(root_d, Lg, dirfn, n=14, sink=0.004, clear=0.002):
        """walk from the scalp along an explicit world direction dirfn(t, p) (kept clear of the shell)"""
        root_d = root_d.normalized()
        p = HC + root_d * (shell_r(root_d) - sink)
        path = [p]
        for i2 in range(1, n + 1):
            t = i2 / n
            p = p + dirfn(t, p).normalized() * (Lg / n)
            dd = (p - HC).normalized()
            r_min = shell_r(dd) + clear * t
            if (p - HC).length < r_min: p = HC + dd * r_min
            path.append(p)
        return path
    UP = V((0, 0, 1))
    # B. the crest: fat tufts off the front hairline, rising and pointing FORWARD past the brow (≈5 cm proud in
    # profile), fanning out to the sides — seen from the front they read as spikes standing up off the forehead
    for k in range(14):
        u = k / 13
        yaw = lerp(-0.8, 0.76, u) + 0.05 * (hsh(k + 11) - 0.5)
        zr = hairline_z(yaw, False) + 0.012
        root = head_dir_at(yaw, zr)
        hk = hsh(k * 3 + 5)
        fwd = V((math.sin(yaw) * 0.9, -math.cos(yaw), 0)).normalized()
        sd = V((math.cos(yaw), math.sin(yaw), 0)) * (0.35 * (hsh(k * 7 + 1) - 0.5)) + V((math.sin(yaw) * 1.1, 0, 0))   # fanning out
        rise = 1.0 + 0.35 * hk
        def dirfn(t, p, fwd=fwd, sd=sd, rise=rise):
            return fwd * (0.3 + 0.45 * t) + UP * (rise * (1 - 0.6 * t)) + sd * (0.4 + 0.6 * t)
        Lg = (0.06 + 0.024 * hk) * (1 - 0.3 * abs(yaw))
        path = growdir(root, Lg, dirfn, 14, sink=0.006)
        specs.append((-2.0 + 0.01 * k, path, 0.032 + 0.01 * hsh(k + 1), 0.013, 1.1))
    # B2. the front-top: long spikes from behind the crest, up and forward — the tallest points of the silhouette
    for k in range(9):
        u = k / 8
        yaw = lerp(-0.75, 0.7, u) + 0.06 * (hsh(k + 41) - 0.5)
        root = head_dir_at(yaw, hairline_z(yaw, False) + 0.04 + 0.012 * hsh(k + 3))
        hk = hsh(k * 11 + 7)
        fwd = V((math.sin(yaw) * 1.4, -math.cos(yaw), 0)).normalized()
        fan = V((math.sin(yaw) * 1.2, 0.15, 0))
        def dirfn(t, p, fwd=fwd, hk=hk, fan=fan):
            return fwd * (0.2 + 0.3 * t) + UP * (1.1 + 0.3 * hk - 0.5 * t) + fan * t
        path = growdir(root, 0.064 + 0.024 * hk, dirfn, 14, sink=0.008)
        specs.append((-1.6 + 0.01 * k, path, 0.034 + 0.01 * hk, 0.013, 1.15))
    # C. two locks falling onto the forehead at his right (the sheet's front view), one shorter at the centre
    for k, (yaw, ln, side_) in enumerate(((-0.42, 1.0, -0.55), (-0.25, 0.7, -0.35))):
        root = head_dir_at(yaw, hairline_z(yaw, False) + 0.025)
        fwd = V((math.sin(yaw), -math.cos(yaw), 0))
        def dirfn(t, p, fwd=fwd, side_=side_):
            return fwd * (1.0 - 0.9 * t) + UP * (0.7 - 2.2 * t) + V((side_ * (0.3 + t), 0, 0))
        path = growdir(root, 0.065 * ln, dirfn, 14, sink=0.004, clear=0.004)
        specs.append((-2.5, path, 0.016, 0.006, 1.0))
    # D. the sides: a flare of spikes over the temples (out, up and back, just past the face line), short pointed
    # hair laid down and back above the ears
    for s_ in (1, -1):
        for k in range(7):
            u = k / 6
            az = s_ * lerp(0.95, 1.95, u)
            hk = hsh(k * 5 + (3 if s_ > 0 else 9))
            root = head_dir_at(az, lerp(0.075, 0.105, hk))
            outv = V((math.sin(az), -math.cos(az), 0))
            def dirfn(t, p, outv=outv, hk=hk):
                return outv * (0.55 - 0.3 * t) + V((0, 0.6, 0)) + UP * (0.75 + 0.3 * hk - 0.9 * t)
            path = growdir(root, 0.03 + 0.016 * hk, dirfn, 12, sink=0.006)
            specs.append((0.3, path, 0.028 + 0.008 * hk, 0.011, 1.0))
        for k in range(7):
            u = k / 6
            az = s_ * lerp(1.15, 2.35, u)
            hk = hsh(k * 19 + (4 if s_ > 0 else 8))
            root = head_dir_at(az, hairline_z(az, False) + 0.03 + 0.012 * hk)
            outv = V((math.sin(az), -math.cos(az), 0))
            def dirfn(t, p, outv=outv, hk=hk):
                return outv * (0.35 + 0.2 * hk) + V((0, 0.8, 0)) + UP * (-0.7 - 0.3 * t)
            path = growdir(root, 0.032 + 0.016 * hk, dirfn, 10, sink=0.004, clear=0.003)
            specs.append((0.5, path, 0.024 + 0.006 * hk, 0.008, 0.9))
    # E. the nape: pointed tufts laid down, converging into a V at the centre (the sheet's back view)
    for k in range(9):
        u = k / 8
        off = lerp(-0.85, 0.85, u)
        az = math.pi + off
        hk = hsh(k * 13 + 2)
        root = head_dir_at(az, hairline_z(az, False) + 0.04)
        cen = 1 - abs(off) / 0.85
        def dirfn(t, p, off=off):
            return V((-math.sin(off) * 0.35, 0.35, -1.0))
        path = growdir(root, (0.04 + 0.02 * hk) * (0.8 + 0.45 * cen), dirfn, 10, sink=0.004, clear=0.003)
        specs.append((1.0, path, 0.026 + 0.006 * hk, 0.008, 0.85))
    # F. crown spikes standing up out of the top (the jagged silhouette)
    for k in range(10):
        a = TAU * k / 10 + 0.3
        d = (WHORL * 0.8 + V((math.cos(a) * 0.42, -math.sin(a) * 0.36 - 0.18, 0.0))).normalized()
        hk = hsh(k * 17 + 4)
        outv = V((d.x, d.y, 0)).normalized() if abs(d.x) + abs(d.y) > 1e-3 else V((0, -1, 0))
        def dirfn(t, p, outv=outv, hk=hk):
            return UP * (1.0 - 0.6 * t) + outv * (0.45 + 0.4 * hk + 0.4 * t)
        path = growdir(d, 0.045 + 0.028 * hk, dirfn, 12, sink=0.01)
        specs.append((-1.0, path, 0.028 + 0.008 * hk, 0.011, 1.15))
    specs.sort(key=lambda s_: -s_[0])   # back to front, then crest, locks
    for _, path, w0, thick, hi in specs:
        tuft(path, w0, thick, hi=hi)
    print('TIBO HAIR tufts', len(specs))
    hairmesh = new_obj('hair', HV, HF, HAIR, colors=HCOL)
    # v5: scale the unit head + ears + scalp + hair about HC (see the proportions block)
    for n_ in ('head', 'earL', 'earR', 'scalp', 'hair'):
        me_ = bpy.data.objects[n_].data
        for v_ in me_.vertices: v_.co = HC + (v_.co - HC) * HSC
        me_.update()

# ======================= glasses (Lauren) =======================
if LAUREN:
    GOLD = mat('gold', (0.82, 0.62, 0.3))
    WIRE = 0.0026
    def ring(name, s):
        c, ex, ez, n = LENS[s]
        verts, faces = [], []
        NU, NM = 96, 10
        for i in range(NU):
            a = TAU * i / NU
            rc = c + ex * math.cos(a) * LENS_R + ez * math.sin(a) * LENS_R
            nrm = (ex * math.cos(a) + ez * math.sin(a)).normalized()
            for m in range(NM):
                b = TAU * m / NM
                verts.append(rc + nrm * math.cos(b) * WIRE + n * math.sin(b) * WIRE * 1.2)
        for i in range(NU):
            for m in range(NM):
                a_ = i * NM + m; b_ = ((i + 1) % NU) * NM + m
                faces.append((a_, b_, b_ - m + (m + 1) % NM, a_ - m + (m + 1) % NM))
        new_obj(name, verts, faces, GOLD)
        # the lens: a thin, slightly domed disc — the film gives it a glass material with no outline
        lv, lf = [], []
        NR = 6
        for j in range(NR + 1):
            rr = LENS_R * j / NR
            for i in range(NU):
                a = TAU * i / NU
                lv.append(c + ex * math.cos(a) * rr + ez * math.sin(a) * rr + n * 0.003 * (1 - (j / NR) ** 2))
        for j in range(NR):
            for i in range(NU):
                a_ = j * NU + i; b_ = j * NU + (i + 1) % NU
                lf.append((a_, b_, b_ + NU, a_ + NU))
        new_obj(name + 'Lens', lv, lf, mat('lens', (0.9, 0.95, 1.0)))
    ring('rimL', 1); ring('rimR', -1)
    def rim_pt(s, a):
        c, ex, ez, n = LENS[s]
        return c + ex * math.cos(a) * LENS_R + ez * math.sin(a) * LENS_R
    # bridge: a gentle arch joining the rims high on their inner sides
    pa, pb = rim_pt(1, math.pi - 0.42), rim_pt(-1, math.pi - 0.42)
    br = []
    for i in range(17):
        t = i / 16
        p = pa.lerp(pb, t) + V((0, -0.004, 0.009)) * math.sin(math.pi * t)
        br.append(p)
    tube_mesh('bridge', br, lambda t: WIRE * 0.9, GOLD, nu=10)
    # temples: from the outer rim back over the ears (mostly under the hair), with hinge blobs
    for s in (1, -1):
        p0 = rim_pt(s, 0.12)
        a = [p0]
        for i in range(1, 16):
            t = i / 15
            dv = V((s * 0.99, lerp(-0.35, 0.3, t), lerp(-0.12, -0.18, t))).normalized()
            p = on_head(dv, 0.007)
            a.append(p0.lerp(p, smooth(0, 0.35, t)) if t < 0.35 else p)
        tube_mesh('temple' + ('L' if s > 0 else 'R'), a, lambda t: WIRE * 0.85, GOLD, nu=8)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=WIRE * 1.6, segments=12, ring_count=8, location=p0)
        hb = bpy.context.active_object; hb.name = 'hinge' + ('L' if s > 0 else 'R')
        hb.data.materials.append(GOLD)
        for poly in hb.data.polygons: poly.use_smooth = True

# ======================= clothes =======================
def ring_profile(P, z):
    for k in range(len(P) - 1):
        z0, z1 = P[k][0], P[k + 1][0]
        if z <= z0 and z >= z1:
            t = (z0 - z) / (z0 - z1)
            t = t * t * (3 - 2 * t)
            return lerp(P[k][1], P[k + 1][1], t), lerp(P[k][2], P[k + 1][2], t)
    return P[-1][1], P[-1][2]

if LAUREN:
    # an oversized crew-neck knit sweater, hip length, dropped shoulders
    # v5 (sheet): more oversized — dropped shoulders, an A-line flaring to the hips, a gathered ribbed hem
    PROF = [(0.562, 0.056, 0.052), (0.542, 0.088, 0.068), (0.51, 0.13, 0.08), (0.476, 0.14, 0.088), (0.435, 0.135, 0.092),
            (0.395, 0.136, 0.096), (0.345, 0.142, 0.1), (0.295, 0.152, 0.106), (0.252, 0.158, 0.11), (0.215, 0.152, 0.106)]
    ZTOP, ZHEM = 0.562, 0.215
    SWEATER = mat('sweater', (0.13, 0.13, 0.15))
    SWEATER_BODY = mat('sweaterBody', (0.13, 0.13, 0.15))   # the torso: one-wrap UVs for the cable-knit map
    RIB = mat('rib', (0.11, 0.11, 0.13))
else:
    # v5: a fitted crew-neck tee (sheet): square shoulders, the chest, a slight taper to the waist, hem at the hip
    PROF = [(0.72, 0.072, 0.064), (0.708, 0.102, 0.07), (0.692, 0.139, 0.075), (0.668, 0.147, 0.08), (0.636, 0.141, 0.083),
            (0.595, 0.131, 0.083), (0.555, 0.122, 0.08), (0.515, 0.12, 0.079), (0.484, 0.123, 0.081), (0.462, 0.125, 0.082)]
    ZTOP, ZHEM = 0.722, 0.462
    SWEATER = mat('tee', (0.12, 0.12, 0.14))
    RIB = mat('teeRib', (0.1, 0.1, 0.12))
PH = [random.uniform(0, TAU) for _ in range(6)]
# Lauren's cable-knit: cable columns (θ centre, half width in radians, strands) mirrored front (θ=0) and back (θ=π);
# src/chars.js paints the matching map (u = 0.5 + θ/2π)
LCAB = [(0.0, 0.2, 3), (0.5, 0.13, 2), (-0.5, 0.13, 2), (0.9, 0.1, 2), (-0.9, 0.1, 2)]
def cable_relief(th, z):
    r = 0.0
    for base in (0.0, math.pi):
        for c, hw, n in LCAB:
            dth = (th - (c + base) + math.pi) % TAU - math.pi
            u = dth / hw
            if abs(u) < 1.4:
                band = max(0.0, 1 - u * u) ** 0.6
                tw = 0.5 + 0.5 * math.cos(z * TAU / 0.044 * (1.5 if n == 3 else 1.0) + u * 1.4 * (1 if c >= 0 else -1))
                r += 0.0046 * band * (0.6 + 0.4 * tw) - 0.002 * math.exp(-((abs(u) - 1.18) / 0.12) ** 2)
    return r * smooth(ZTOP - 0.005, ZTOP - 0.04, z) * smooth(ZHEM + 0.03, ZHEM + 0.06, z)
def cloth_point(th, z, out=0.0, relief=False):
    rx, ry = ring_profile(PROF, z)
    if relief and LAUREN: out += cable_relief(th, z)
    c, s_ = math.cos(th), math.sin(th)
    e = 2.2
    k = (abs(c) ** e + abs(s_) ** e) ** (-1 / e)
    x, y = s_ * rx * k, -c * ry * k
    low = clamp((ZTOP - 0.08 - z) / (ZTOP - ZHEM))
    amp = 0.008 if LAUREN else 0.0055
    fold = (0.55 * math.sin(7 * th + PH[0]) + 0.3 * math.sin(12 * th + PH[1]) + 0.15 * math.sin(19 * th + PH[2])) * amp * low ** 1.2
    fold += (0.004 if LAUREN else 0.002) * math.sin(5 * th + PH[3] + z * 30) * smooth(0.0, 0.4, low)
    rad = 1 + fold / max(rx, ry) + out / max(rx, ry)
    return V((x * rad, y * rad, z + 0.004 * math.sin(6 * th + PH[4]) * low))
def make_torso():
    NU, NV = (360, 110) if LAUREN else (160, 80)
    verts, uvs, faces = [], [], []
    for j in range(NV + 1):
        v = j / NV
        z = lerp(ZTOP, ZHEM, v)
        for i in range(NU + 1):
            u = i / NU
            verts.append(cloth_point(TAU * u + math.pi, z, relief=True))
            uvs.append((u, 1 - v) if LAUREN else (u * 6, v * 4))
    for j in range(NV):
        for i in range(NU):
            a = j * (NU + 1) + i
            faces.append((a, a + 1, a + NU + 2, a + NU + 1))
    ob = new_obj('torso', verts, faces, SWEATER_BODY if LAUREN else SWEATER, uvs=uvs)
    solidify(ob, 0.006, -1)
    return ob
torso = make_torso()
def make_band(name, z0, z1, out, material, nu=180, repeat=60, puff=0.003, ribs=0):
    verts, uvs, faces = [], [], []
    NV = 6
    for j in range(NV + 1):
        z = lerp(z0, z1, j / NV)
        for i in range(nu + 1):
            u = i / nu
            rb = 0.0012 * math.cos(TAU * u * ribs) if ribs else 0.0
            verts.append(cloth_point(TAU * u + math.pi, z, out + rb + puff * math.sin(math.pi * j / NV)))
            uvs.append((u * repeat, j / NV))
    for j in range(NV):
        for i in range(nu):
            a = j * (nu + 1) + i
            faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    ob = new_obj(name, verts, faces, material, uvs=uvs)
    solidify(ob, 0.003, -1)
    return ob
hem = make_band('hem', ZHEM + 0.046 if LAUREN else ZHEM + 0.012, ZHEM - 0.002, 0.003, RIB, nu=240 if LAUREN else 180, repeat=1, ribs=80 if LAUREN else 0)
if LAUREN:
    # v2: a chunky ribbed mock collar standing up to the chin, rolled over at the top (concept sheet)
    verts, uvs, faces = [], [], []
    NUc, NVc = 96, 12
    z0c, z1c = ZTOP - 0.014, HC.z - 0.188   # v5: up to the chin (no bare neck showing under it, sheet)
    for j in range(NVc + 1):
        v = j / NVc
        z = lerp(z0c, z1c, v)
        r = lerp(0.07, 0.056, smooth(0.0, 0.7, v)) + 0.012 * smooth(0.75, 1.0, v) * math.sin(math.pi * clamp((v - 0.75) / 0.25) * 0.9)
        for i in range(NUc + 1):
            a = TAU * i / NUc
            rr = r + 0.0016 * math.cos(a * 30)
            verts.append(V((math.sin(a) * rr * 1.08, 0.004 - math.cos(a) * rr, z)))
            uvs.append((i / NUc, v))
    for j in range(NVc):
        for i in range(NUc):
            q = j * (NUc + 1) + i
            faces.append((q, q + 1, q + NUc + 2, q + NUc + 1))
    neck = new_obj('neckband', verts, faces, RIB, uvs=uvs)
    solidify(neck, 0.006, -1)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.064, minor_radius=0.013, major_segments=72, minor_segments=14)
    roll = bpy.context.active_object; roll.name = 'collarRoll'
    roll.location = (0, 0.0, z1c - 0.005); roll.scale = (1.1, 1.08, 1.05)
    roll.data.materials.append(RIB)
    for poly in roll.data.polygons: poly.use_smooth = True
else:
    # crew neck: a rolled rib ring
    bpy.ops.mesh.primitive_torus_add(major_radius=0.066, minor_radius=0.0072, major_segments=72, minor_segments=14)
    neck = bpy.context.active_object; neck.name = 'neckband'
    neck.location = (0, 0.002, ZTOP - 0.007)
    neck.scale = (1.07, 0.98, 0.85)
    neck.data.materials.append(RIB)
    for poly in neck.data.polygons: poly.use_smooth = True

def make_sleeve(s):
    side = 'L' if s > 0 else 'R'
    a = J['shoulder' + side] + V((-0.01 * s, 0, 0.014))
    b, c = J['elbow' + side], J['wrist' + side]
    d, pn, fw = hand_frame(s)
    if LAUREN:
        end_t, r0, r1 = 1.0, 0.057, 0.04     # v5: chunkier, puffier sleeves
        c2 = c + d * 0.03           # sweater paws: over half the palm
    else:
        end_t, r0, r1 = 0.27, 0.06, 0.054     # v5: to mid upper arm, standing off the arm a little
        c2 = c
    NA, NU = 56, 40
    path = []
    for k in range(NA + 1):
        t = k / NA * end_t
        if t < 0.5: p = a.lerp(b, t / 0.5)
        else: p = b.lerp(c2, (t - 0.5) / 0.5)
        path.append(p)
    verts, uvs, faces = [], [], []
    for k in range(NA + 1):
        t = k / NA
        p = path[k]
        tg = (path[min(NA, k + 1)] - path[max(0, k - 1)]).normalized()
        n1 = tg.cross(V((0, 1, 0))).normalized()
        n2 = tg.cross(n1).normalized()
        r = lerp(r0, r1, t)
        if LAUREN:
            r += 0.004 * math.sin(math.pi * clamp((t - 0.5) / 0.32)) - 0.012 * smooth(0.8, 0.86, t) - 0.004 * smooth(0.9, 1.0, t)   # baggy forearm, gathered at the cuff, snug round the paw
        for i in range(NU + 1):
            ang = TAU * i / NU
            if LAUREN:
                wr = 0.004 * math.exp(-((t - 0.5) / 0.07) ** 2) * math.sin(ang * 2 + t * 60) + 0.0035 * math.exp(-((t - 0.72) / 0.06) ** 2) * math.sin(ang * 3 + t * 80)
                wr += 0.0013 * math.cos(ang * 16) * smooth(0.84, 0.87, t)     # ribbed cuff
            else:   # folds: a couple of soft creases running round from the armpit, a flare at the opening
                wr = 0.0022 * math.sin(ang * 3 + t * 20) + 0.0025 * math.exp(-((t - 0.45) / 0.18) ** 2) * math.sin(ang * 2 + 1.1) + 0.004 * smooth(0.7, 1.0, t) * (0.5 + 0.5 * math.cos(ang - 0.6))
            rr = r + wr + 0.001 * math.sin(ang * 5 + t * 13)
            verts.append(p + n1 * math.cos(ang) * rr + n2 * math.sin(ang) * rr)
            uvs.append((i / NU * (16 if LAUREN else 2), t * (5 if LAUREN else 1)))
    for k in range(NA):
        for i in range(NU):
            q = k * (NU + 1) + i
            faces.append((q, q + 1, q + NU + 2, q + NU + 1))
    ob = new_obj('sleeve' + side, verts, faces, SWEATER, uvs=uvs)
    solidify(ob, 0.004, -1, even=False)   # (even offset spiked a vertex 4 m out on a degenerate quad)
    # cuff: a rolled rib band at the end
    endp = path[-1]; tg = (path[-1] - path[-4]).normalized()
    bpy.ops.mesh.primitive_torus_add(major_radius=(r1 - 0.011 if LAUREN else r1 + 0.001), minor_radius=(0.0075 if LAUREN else 0.004), major_segments=48, minor_segments=12)
    cf = bpy.context.active_object; cf.name = 'cuff' + side
    cf.location = endp - tg * (0.004 if LAUREN else 0.002)
    cf.rotation_euler = tg.to_track_quat('Z', 'Y').to_euler()
    cf.scale = (1, 1, 2.0 if LAUREN else 1.2)
    cf.data.materials.append(RIB)
    for poly in cf.data.polygons: poly.use_smooth = True
    return ob
for s in (1, -1): make_sleeve(s)

if not LAUREN:
    # jeans (v5, sheet): straight-leg denim, a little loose, bunching in soft folds over the sneakers; a seat over the
    # hips; stitched seams (outer leg seams, the fly, front pocket curves, back patch pockets) as thin dark welts
    DENIM = mat('denim', (0.2, 0.27, 0.45))
    SEAM = mat('denimSeam', (0.13, 0.17, 0.3))
    def leg_frame(s):
        side = 'L' if s > 0 else 'R'
        return J['hip' + side] + V((0, 0, 0.03)), J['knee' + side], J['ankle' + side] + V((0, 0.006, 0.036))
    def leg_point(s, t, ang, out=0.0):
        hp, kn, an = leg_frame(s)
        p = hp.lerp(kn, t / 0.5) if t < 0.5 else kn.lerp(an, (t - 0.5) / 0.5)
        r = lerp(0.064, 0.05, smooth(0, 0.5, t)) - 0.004 * smooth(0.55, 0.95, t)
        # bunching over the shoe: three soft rings near the hem, the hem itself flaring and sitting lower at the back
        bunch = smooth(0.74, 0.86, t)
        r += 0.004 * bunch * math.sin((t - 0.74) * 58 + ang * 0.7) ** 2 + 0.003 * smooth(0.9, 1.0, t)
        r += 0.003 * math.exp(-((t - 0.5) / 0.05) ** 2) * math.sin(ang * 3 + 1)            # knee creases
        r += 0.002 * math.exp(-((t - 0.12) / 0.08) ** 2) * math.sin(ang * 2 + 0.4 * s)      # whiskers at the hip
        r += out
        x = math.cos(ang) * r
        y = math.sin(ang) * r * 0.93
        if t < 0.35 and x * s < 0: x *= lerp(0.72, 1.0, t / 0.35)
        q = p + V((x, y, 0))
        if t > 0.9: q.z -= 0.01 * smooth(0.9, 1.0, t) * (0.5 + 0.5 * math.sin(ang))             # the hem drops at the heel
        return q
    def leg_tube(s):
        side = 'L' if s > 0 else 'R'
        NA, NU = 64, 40
        verts, uvs, faces = [], [], []
        for k in range(NA + 1):
            t = k / NA
            for i in range(NU + 1):
                ang = TAU * i / NU
                verts.append(leg_point(s, t, ang))
                uvs.append((i / NU * 3, t * 6))
        for k in range(NA):
            for i in range(NU):
                q = k * (NU + 1) + i
                faces.append((q, q + 1, q + NU + 2, q + NU + 1))
        ob = new_obj('jeans' + side, verts, faces, DENIM, uvs=uvs)
        solidify(ob, 0.004, -1)
        # the hem: a soft turned edge
        hp, kn, an = leg_frame(s)
        ring = [leg_point(s, 1.0, TAU * i / 48, 0.0005) for i in range(49)]
        tube_mesh('roll' + side, ring, lambda t: 0.0045, DENIM, nu=10, closed_ends=False)
        # the outer leg seam
        sm = [leg_point(s, t, (0.0 if s > 0 else math.pi) + 0.15 * s, 0.0012) for t in [i / 40 * 0.9 for i in range(41)]]
        tube_mesh('seamO' + side, sm, lambda t: 0.0016, SEAM, nu=6)
        # the back patch pocket (a stitched pentagon) high on the seat
        c_ang = math.pi / 2 - 0.42 * s
        pk = []
        for (dt, da) in ((0.0, -0.32), (0.0, 0.32), (0.16, 0.3), (0.2, 0.0), (0.16, -0.3), (0.0, -0.32)):
            pk.append((0.02 + dt, c_ang + da * s))
        pts = []
        for j in range(len(pk) - 1):
            for q in range(8):
                u = q / 8
                pts.append(leg_point(s, lerp(pk[j][0], pk[j + 1][0], u), lerp(pk[j][1], pk[j + 1][1], u), 0.0015))
        pts.append(pts[0])
        tube_mesh('pocketB' + side, pts, lambda t: 0.0017, SEAM, nu=6)
        return ob
    for s in (1, -1): leg_tube(s)
    verts, faces, uvs = [], [], []
    NU, NV = 72, 16
    for j in range(NV + 1):
        v = j / NV
        z = lerp(ZHEM + 0.03, J['hips'].z - 0.02, v)
        for i in range(NU + 1):
            a = TAU * i / NU
            rx = lerp(0.112, 0.112, v); ry = lerp(0.072, 0.074, v)
            back = max(0.0, math.cos(a + math.pi)) * 0.006 * smooth(0.3, 1.0, v)   # the seat rounds out at the back
            verts.append(V((math.sin(a) * rx, -math.cos(a) * (ry + back), z)))
            uvs.append((i / NU * 4, v))
    for j in range(NV):
        for i in range(NU):
            q = j * (NU + 1) + i
            faces.append((q, q + 1, q + NU + 2, q + NU + 1))
    seat = new_obj('seat', verts, faces, DENIM, uvs=uvs)
    solidify(seat, 0.004, -1)
    # the fly (a J of stitching) and the front pocket openings, just under the tee hem
    def seat_pt(a, z, out=0.0035):
        v = clamp((ZHEM + 0.03 - z) / (ZHEM + 0.03 - (J['hips'].z - 0.02)))
        rx = 0.112 + out; ry = lerp(0.072, 0.074, v) + out
        return V((math.sin(a) * rx, -math.cos(a) * ry, z))
    fly = [seat_pt(0.16 - 0.16 * smooth(0.6, 1.0, i / 20) + 0.0, lerp(ZHEM - 0.002, J['hips'].z - 0.02, i / 20)) for i in range(21)]
    tube_mesh('fly', fly, lambda t: 0.0015, SEAM, nu=6)
    for s_ in (1, -1):
        pc = [seat_pt(s_ * lerp(0.62, 1.05, i / 16), lerp(ZHEM - 0.002, J['hips'].z - 0.02, math.sin(math.pi / 2 * i / 16)) ) for i in range(17)]
        tube_mesh('pocketF' + ('L' if s_ > 0 else 'R'), pc, lambda t: 0.0015, SEAM, nu=6)

# ======================= shoes =======================
def make_shoe(s):
    side = 'L' if s > 0 else 'R'
    an, to = J['ankle' + side], J['toe' + side]
    k = 1.0 if LAUREN else 1.0     # v5: Lauren's boots chunkier (sheet)
    verts, faces, uvs = [], [], []
    N, M = 44, 28
    for kk in range(N + 1):
        t = kk / N
        y = lerp(0.045 * k, -0.098 * k, t) + an.y
        zc = (0.03 + 0.016 * math.sin(math.pi * clamp(t * 1.4)) - 0.01 * smooth(0.6, 1.0, t)) * k
        hw = (0.032 + 0.006 * math.sin(math.pi * t)) * k
        hh = (0.032 + 0.014 * math.sin(math.pi * clamp(t * 1.25)) - 0.01 * smooth(0.6, 1, t)) * k
        cap = math.sqrt(clamp(1 - ((t - 0.86) / 0.14) ** 2)) if t > 0.86 else math.sqrt(clamp(1 - ((0.1 - t) / 0.1) ** 2)) if t < 0.1 else 1
        hw *= max(cap, 0.02); hh *= max(cap, 0.02)
        for m in range(M + 1):
            a = TAU * m / M
            z = max(zc + math.sin(a) * hh, 0.008)
            verts.append(V((an.x + math.cos(a) * hw, y, z)))
            uvs.append((m / M, t * 2))
    for kk in range(N):
        for m in range(M):
            q = kk * (M + 1) + m
            faces.append((q, q + 1, q + M + 2, q + M + 1))
    upper = mat('boot', (0.42, 0.25, 0.15)) if LAUREN else mat('sneaker', (0.94, 0.93, 0.9))
    new_obj('shoe' + side, verts, faces, upper, uvs=uvs)
    bpy.ops.mesh.primitive_cube_add(size=1)
    so = bpy.context.active_object; so.name = 'sole' + side
    so.scale = (0.07 * k, 0.15 * k, 0.014 * k); so.location = (an.x, an.y - 0.026 * k, 0.007 * k)
    bev = so.modifiers.new('bev', 'BEVEL'); bev.width = 0.03 * k; bev.segments = 6; bev.limit_method = 'NONE'
    apply_modifiers(so)
    so.data.materials.append(mat('bootSole', (0.25, 0.15, 0.09)) if LAUREN else mat('sneakerSole', (0.62, 0.62, 0.64)))
    for poly in so.data.polygons: poly.use_smooth = True
    if LAUREN:
        verts, faces, uvs = [], [], []
        N2, M2 = 12, 28
        for kk in range(N2 + 1):
            t = kk / N2
            z = lerp(0.028, 0.11, t)
            r = lerp(0.04, 0.043, t)
            for m in range(M2 + 1):
                a = TAU * m / M2
                verts.append(V((an.x + math.cos(a) * r, an.y + 0.005 + math.sin(a) * r * 0.95, z)))
                uvs.append((m / M2, t))
        for kk in range(N2):
            for m in range(M2):
                q = kk * (M2 + 1) + m
                faces.append((q, q + 1, q + M2 + 2, q + M2 + 1))
        sh = new_obj('shaft' + side, verts, faces, mat('boot'), uvs=uvs)
        solidify(sh, 0.004, -1)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.044, minor_radius=0.0115, major_segments=48, minor_segments=12)
        cf = bpy.context.active_object; cf.name = 'bootcuff' + side
        cf.location = (an.x, an.y + 0.005, 0.111); cf.scale = (1, 0.95, 1.35)
        cf.data.materials.append(mat('bootCuff', (0.86, 0.8, 0.7)))
        for poly in cf.data.polygons: poly.use_smooth = True
    else:
        verts, faces = [], []
        for kk in range(4):
            y = an.y - 0.035 - kk * 0.014
            z = 0.06 - kk * 0.006
            for sgn in (1, -1):
                p0 = V((an.x - 0.013 * sgn, y, z)); p1 = V((an.x + 0.013 * sgn, y - 0.01, z - 0.002))
                b0 = len(verts)
                for q in (p0, p1):
                    for m in range(6):
                        a = TAU * m / 6
                        verts.append(q + V((0, math.cos(a) * 0.0017, math.sin(a) * 0.0017 + 0.002)))
                for m in range(6):
                    faces.append((b0 + m, b0 + (m + 1) % 6, b0 + 6 + (m + 1) % 6, b0 + 6 + m))
        new_obj('laces' + side, verts, faces, mat('lace', (0.98, 0.98, 0.97)))
        bpy.ops.mesh.primitive_torus_add(major_radius=0.034, minor_radius=0.005, major_segments=32, minor_segments=8)
        cf = bpy.context.active_object; cf.name = 'collarS' + side
        cf.location = (an.x, an.y + 0.012, 0.072); cf.scale = (1, 1.1, 1)
        cf.data.materials.append(mat('sneakerTrim', (0.3, 0.42, 0.62)))
def make_sneaker(s):
    """v5 (sheet): a chunky white canvas low-top — a thick rubber sole with a darker foxing stripe and a toe spring,
    a rounded toe cap, the vamp rising to a laced throat (five crossed laces), a padded collar and heel"""
    side = 'L' if s > 0 else 'R'
    an = J['ankle' + side]
    yh, yt = an.y + 0.054, an.y - 0.136                    # heel … toe (0.19 m: the sheet's big cartoon sneakers)
    def wf(u):                                              # footprint half width along the shoe (0 heel … 1 toe)
        return 0.034 + 0.007 * smooth(0.0, 0.45, u) + 0.005 * math.exp(-((u - 0.72) / 0.16) ** 2)
    def spring(u): return 0.01 * smooth(0.78, 1.0, u) ** 1.5
    def cap(u):
        if u > 0.86: return math.sqrt(clamp(1 - ((u - 0.86) / 0.14) ** 2))
        if u < 0.1: return math.sqrt(clamp(1 - ((0.1 - u) / 0.1) ** 2))
        return 1.0
    ZS = 0.027                                              # sole top
    # --- the sole: rounded footprint extruded, beveled; the outline sampled round the shoe
    NO = 96
    outline = []
    for i in range(NO):
        a = TAU * i / NO
        # superellipse in (across, along) mapped onto the footprint
        ca, sa = math.cos(a), math.sin(a)
        u = 0.5 + 0.5 * math.copysign(abs(sa) ** 0.55, sa)
        w = wf(u) * max(cap(u), 0.0) ** 0.5 * 1.04
        x = an.x + math.copysign(abs(ca) ** 0.45, ca) * w
        y = lerp(yh, yt, u)
        outline.append((x, y, u))
    verts, faces = [], []
    layers = [(0.0, 0.92), (0.003, 1.0), (ZS - 0.004, 1.0), (ZS, 0.94)]
    cxs = sum(o[0] for o in outline) / NO; cys = sum(o[1] for o in outline) / NO
    for z, sc in layers:
        for x, y, u in outline:
            verts.append(V((cxs + (x - cxs) * sc, cys + (y - cys) * (0.985 + 0.015 * sc), z + spring(u) * (1 if z < ZS else 0.6))))
    for l in range(len(layers) - 1):
        for i in range(NO):
            a = l * NO + i; b = l * NO + (i + 1) % NO
            faces.append((a, b, b + NO, a + NO))
    cb = len(verts); verts.append(V((cxs, cys, 0.0))); ct = len(verts); verts.append(V((cxs, cys, ZS)))
    for i in range(NO):
        faces.append(((i + 1) % NO, i, cb))
        faces.append(((len(layers) - 1) * NO + i, (len(layers) - 1) * NO + (i + 1) % NO, ct))
    so = fix_normals(new_obj('sole' + side, verts, faces, mat('sneakerSole', (0.62, 0.62, 0.64))))
    # the foxing stripe round the sole
    stripe = [V((cxs + (x - cxs) * 1.012, cys + (y - cys) * 1.004, 0.0165 + spring(u) * 0.8)) for x, y, u in outline] + []
    stripe.append(stripe[0])
    tube_mesh('stripe' + side, stripe, lambda t: 0.0021, mat('sneakerTrim', (0.3, 0.32, 0.36)), nu=8, closed_ends=False)
    # --- the upper: a loft of superellipse arches over the sole
    def ztop(u):
        # collar at the heel, the throat, the laced slope down the vamp, the low toe cap
        return lerp(0.08, 0.074, smooth(0.0, 0.3, u)) - 0.024 * smooth(0.36, 0.78, u) - 0.013 * smooth(0.8, 1.0, u)
    N, M = 56, 36
    verts, faces, uvs = [], [], []
    for kk in range(N + 1):
        u = kk / N
        y = lerp(yh + 0.003, yt + 0.004, u)
        cp = max(cap(u), 0.03)
        hw = (wf(u) - 0.001) * cp
        zb = ZS - 0.003 + spring(u) * 0.6
        hh = (ztop(u) - zb) * (cp ** 0.35)
        for m in range(M + 1):
            a = math.pi * m / M                                  # 0 outer side … π inner side, over the top
            ca, sa = math.cos(a), math.sin(a)
            e = 2.6
            x = math.copysign(abs(ca) ** (2 / e), ca) * hw
            z = zb + (abs(sa) ** (2 / e)) * hh
            # the toe-cap ridge and a soft crease across the vamp
            if 0.79 < u < 0.83: z += 0.0012 * sa
            verts.append(V((an.x + x, y, z)))
            uvs.append((m / M, u * 2))
    for kk in range(N):
        for m in range(M):
            q = kk * (M + 1) + m
            faces.append((q, q + 1, q + M + 2, q + M + 1))
    fix_normals(new_obj('shoe' + side, verts, faces, mat('sneaker', (0.94, 0.93, 0.9)), uvs=uvs))
    # the padded collar round the ankle opening and the tongue standing up at the throat
    col_pts = []
    for i in range(41):
        a = TAU * i / 40
        col_pts.append(V((an.x + math.cos(a) * 0.032, an.y + 0.012 + math.sin(a) * 0.038, 0.077 + 0.004 * math.sin(a))))
    tube_mesh('collarS' + side, col_pts, lambda t: 0.0055, mat('sneaker'), nu=12, closed_ends=False)
    tg = []
    for i in range(9):
        t = i / 8
        tg.append(V((an.x, an.y - 0.024 - 0.012 * t, 0.084 - 0.012 * t)))
    tube_mesh('tongue' + side, tg, lambda t: 0.012 * (1 - 0.3 * t), mat('sneaker'), nu=16, flat=0.3)
    # laces: five crossed pairs down the throat, two loose ends
    verts, faces = [], []
    def lace_seg(p0, p1, r=0.0019):
        b0 = len(verts)
        for q in (p0, p1):
            for m in range(6):
                a = TAU * m / 6
                verts.append(q + V((0, math.cos(a) * r, math.sin(a) * r)))
        for m in range(6):
            faces.append((b0 + m, b0 + (m + 1) % 6, b0 + 6 + (m + 1) % 6, b0 + 6 + m))
    for kk in range(5):
        u0 = 0.38 + kk * 0.075
        y0 = lerp(yh, yt, u0); y1 = lerp(yh, yt, u0 + 0.05)
        z0 = ztop(u0) + 0.0025; z1 = ztop(u0 + 0.05) + 0.0025
        for sgn in (1, -1):
            lace_seg(V((an.x - 0.016 * sgn, y0, z0 - 0.002)), V((an.x + 0.016 * sgn, y1, z1 - 0.002)))
    lace_seg(V((an.x - 0.004, lerp(yh, yt, 0.36), ztop(0.36) + 0.003)), V((an.x - 0.018, lerp(yh, yt, 0.42), ztop(0.42) - 0.012)))
    lace_seg(V((an.x + 0.004, lerp(yh, yt, 0.36), ztop(0.36) + 0.003)), V((an.x + 0.02, lerp(yh, yt, 0.4), ztop(0.4) - 0.014)))
    new_obj('laces' + side, verts, faces, mat('lace', (0.98, 0.98, 0.97)))
    # eyelets: little dark rings beside the laces
    verts, faces = [], []
    for kk in range(6):
        u0 = 0.37 + kk * 0.075
        for sgn in (1, -1):
            c = V((an.x + 0.018 * sgn, lerp(yh, yt, u0), ztop(u0) - 0.001))
            b0 = len(verts)
            for m in range(10):
                a = TAU * m / 10
                for rr in (0.0018, 0.003):
                    verts.append(c + V((math.cos(a) * rr * 0.6 * sgn, math.sin(a) * rr, 0.0012 * (rr > 0.002))))
            for m in range(10):
                a_ = b0 + m * 2; b_ = b0 + ((m + 1) % 10) * 2
                faces.append((a_, b_, b_ + 1, a_ + 1))
    new_obj('eyelets' + side, verts, faces, mat('sneakerTrim'))
for s in (1, -1): (make_shoe if LAUREN else make_sneaker)(s)

# ======================= hands =======================
HAND_MAT = mat('hand', (0.97, 0.82, 0.72))
HAND_PARTS = {}   # vertex index range -> (side, bone candidates)
def make_hands():
    verts, faces = [], []
    owner = []    # per vertex: (side, candidate bone list)
    for s, side in ((1, 'L'), (-1, 'R')):
        d, pn, fw = hand_frame(s)
        w = J['wrist' + side]
        # --- palm: a lofted rounded-rectangle from inside the forearm to just past the knuckles
        NU, NV = 36, 22
        b0 = len(verts)
        for j in range(NV + 1):
            v = j / NV
            along = lerp(-0.034 * HAND, PALM_L + 0.006 * HAND, v)
            tt = clamp(along / PALM_L)
            AK = 1.0 if LAUREN else 1.1
            dive = lerp(0.8, 1.04, smooth(-0.034 * HAND, -0.012 * HAND, along))     # tucks under the forearm skin
            hw = lerp(0.0175 * AK * dive, 0.0275 * HANDR, smooth(0.0, 0.75, tt))
            ht = lerp(0.0135 * AK * dive, 0.0098 * HANDR, smooth(0.0, 0.8, tt))
            capk = 1.0
            if v > 0.82: capk = math.sqrt(clamp(1 - ((v - 0.82) / 0.18) ** 2)) * 0.75 + 0.25
            for i in range(NU):
                a = TAU * i / NU
                ca, sa = math.cos(a), math.sin(a)
                ex = math.copysign(abs(ca) ** 0.7, ca)
                ez = math.copysign(abs(sa) ** 0.7, sa)
                x = ex * hw * (0.9 + 0.1 * capk)
                y = ez * ht * capk
                if sa > 0:   # palm side: the thenar pad near the thumb, the heel of the hand
                    y *= 1.0 + 0.35 * math.exp(-((tt - 0.3) / 0.25) ** 2) * clamp(ca * 0.8 + 0.4) + 0.15 * math.exp(-((tt - 0.05) / 0.12) ** 2)
                else:        # back of the hand: four knuckle bumps
                    kb = 0.0
                    for fname, (off, back, segs, r) in FINGERS.items():
                        kb += math.exp(-((x - off * HANDR) / (0.0045 * HANDR)) ** 2) * math.exp(-((tt - 0.93) / 0.07) ** 2)
                    y *= 1.0 + 0.22 * kb
                p = w + d * along + fw * x + pn * (y + 0.0006)
                verts.append(p)
                owner.append((side, ['forearm.' + side, 'hand.' + side]))
        for j in range(NV):
            for i in range(NU):
                a = b0 + j * NU + i; b = b0 + j * NU + (i + 1) % NU
                faces.append((a, b, b + NU, a + NU))
        # close the knuckle end and the wrist end with fans
        for end, rev in ((NV, False), (0, True)):
            cidx = len(verts)
            verts.append(w + d * lerp(-0.034 * HAND, PALM_L + 0.006 * HAND, end / NV))
            owner.append((side, ['forearm.' + side, 'hand.' + side]))
            for i in range(NU):
                a = b0 + end * NU + i; b = b0 + end * NU + (i + 1) % NU
                faces.append((b, a, cidx) if not rev else (a, b, cidx))
        # --- fingers + thumb: jointed tapering tubes with knuckle bulges and rounded tips
        for fname in list(FINGERS) + ['thumb']:
            pts, r, zax = FINGER_J[fname + side]
            start = pts[0] - (pts[1] - pts[0]).normalized() * (0.012 * HAND if fname != 'thumb' else 0.004 * HAND)
            ctrl = [start] + pts
            path = catmull(ctrl, 8)
            seglen = [0.0]
            for i in range(1, len(path)): seglen.append(seglen[-1] + (path[i] - path[i - 1]).length)
            Ltot = seglen[-1]
            jl = []  # arc length of each joint (pts[1], pts[2])
            acc = (pts[0] - start).length
            for k in range(3):
                acc += (pts[k + 1] - pts[k]).length
                jl.append(acc)
            NUF = 16
            fb = len(verts)
            prev = None
            rings = 0
            for i, p in enumerate(path):
                sl = seglen[i]
                tg = (path[min(len(path) - 1, i + 1)] - path[max(0, i - 1)]).normalized()
                up = (zax - tg * zax.dot(tg)).normalized()       # palm side
                sd = tg.cross(up).normalized()
                if prev is not None and sd.dot(prev) < 0: sd = -sd
                prev = sd
                t = sl / Ltot
                rr = r * lerp(1.04, 0.86, t)
                for jj in jl[:2]:
                    rr *= 1 + 0.07 * math.exp(-((sl - jj) / (0.004 * HAND)) ** 2)     # knuckles
                rr *= 1 - 0.05 * math.exp(-((sl - (jl[0] + jl[1]) / 2) / (0.006 * HAND)) ** 2)
                for m in range(NUF):
                    a = TAU * m / NUF
                    ca, sa = math.cos(a), math.sin(a)
                    yy = sa * rr * (0.86 if sa > 0 else 0.92)      # flatter on the palm side
                    verts.append(p + sd * ca * rr + up * yy)
                    owner.append((side, ['hand.' + side] + [f'{fname}{k}.{side}' for k in (1, 2, 3)]))
                rings += 1
            for i in range(rings - 1):
                for m in range(NUF):
                    a = fb + i * NUF + m; b = fb + i * NUF + (m + 1) % NUF
                    faces.append((a, b, b + NUF, a + NUF))
            # rounded fingertip: rings shrinking over a hemisphere
            tipc = path[-1]; tg = (path[-1] - path[-2]).normalized()
            up = (zax - tg * zax.dot(tg)).normalized(); sd = tg.cross(up).normalized()
            if prev is not None and sd.dot(prev) < 0: sd = -sd
            rr = r * 0.86
            last = fb + (rings - 1) * NUF
            for q in range(1, 5):
                ang = (q / 5) * math.pi / 2
                cb = len(verts)
                for m in range(NUF):
                    a = TAU * m / NUF
                    ca, sa = math.cos(a), math.sin(a)
                    yy = sa * rr * math.cos(ang) * (0.86 if sa > 0 else 0.92)
                    verts.append(tipc + tg * rr * math.sin(ang) * 0.95 + sd * ca * rr * math.cos(ang) + up * yy)
                    owner.append((side, [f'{fname}3.{side}']))
                for m in range(NUF):
                    a = last + m; b = last + (m + 1) % NUF
                    faces.append((a, b, cb + (m + 1) % NUF, cb + m))
                last = cb
            ci = len(verts); verts.append(tipc + tg * rr * 0.95); owner.append((side, [f'{fname}3.{side}']))
            for m in range(NUF): faces.append((last + m, last + (m + 1) % NUF, ci))
            # close the base inside the palm
            cb = len(verts); verts.append(path[0]); owner.append((side, ['hand.' + side]))
            for m in range(NUF): faces.append((fb + (m + 1) % NUF, fb + m, cb))
    ob = new_obj('hands', verts, faces, HAND_MAT)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons: p.use_smooth = True
    return ob, owner
hands, HAND_OWNER = make_hands()

# ======================= bracelet (Tibo) =======================
if not LAUREN:
    # a dark wooden bead bracelet on his right wrist (concept sheet), riding just above the wrist joint
    e, w = J['elbowR'], J['wristR']
    d = (w - e).normalized()
    c0 = w - d * 0.012
    a1 = d.cross(V((0, 1, 0))).normalized(); a2 = d.cross(a1).normalized()
    NB_, RB, rb = 15, 0.025, 0.0058   # v5: chunkier beads (sheet)
    bv, bf = [], []
    for k in range(NB_):
        a = TAU * k / NB_
        cc = c0 + (a1 * math.cos(a) + a2 * math.sin(a)) * RB
        b0 = len(bv)
        for j in range(7):
            th = math.pi * j / 6
            for i in range(10):
                ph = TAU * i / 10
                bv.append(cc + V((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))) * rb)
        for j in range(6):
            for i in range(10):
                q = b0 + j * 10 + i; q2 = b0 + j * 10 + (i + 1) % 10
                bf.append((q, q2, q2 + 10, q + 10))
    new_obj('bracelet', bv, bf, mat('beads', (0.2, 0.12, 0.08)))

# ======================= skinning =======================
bpy.context.view_layer.update()
BL = dict(BONES)
def seg_dist(p, a, b):
    ab = b - a; t = clamp((p - a).dot(ab) / max(1e-9, ab.dot(ab)))
    return (p - (a + ab * t)).length, t
def weights_for(p, cands, power=4.0, top=3):
    ws = []
    for n in cands:
        d, _ = seg_dist(p, *BL[n])
        ws.append((n, 1.0 / (d ** power + 1e-12)))
    ws.sort(key=lambda x: -x[1])
    ws = ws[:top]
    tot = sum(w for _, w in ws)
    return [(n, w / tot) for n, w in ws]
ARM = lambda s: [f'shoulder.{s}', f'upper_arm.{s}', f'forearm.{s}', f'hand.{s}']
LEG = lambda s: [f'thigh.{s}', f'shin.{s}', f'foot.{s}']
TORSO = ['hips', 'spine', 'chest']

def skin(ob, rule):
    for n in BONES: ob.vertex_groups.new(name=n)
    mw = ob.matrix_world
    for v in ob.data.vertices:
        p = mw @ v.co
        for n, w in rule(p, v.index):
            if w > 1e-4: ob.vertex_groups[n].add([v.index], w, 'REPLACE')
    mod = ob.modifiers.new('rig', 'ARMATURE'); mod.object = rig
    ob.parent = rig

def side_of(p): return 'L' if p.x >= 0 else 'R'
SHX = SH['shoulder'][0]
def body_rule(p, i=0):
    s = side_of(p)
    if not LAUREN and p.z > J['neck'].z - 0.02 and abs(p.x) < 0.075:
        # the long neck: chest → neck → head along its length
        k1 = smooth(J['neck'].z - 0.02, J['neck'].z + 0.02, p.z); k2 = smooth(J['head'].z - 0.005, J['head'].z + 0.05, p.z)
        return [('chest', 1 - k1), ('neck', k1 * (1 - k2)), ('head', k1 * k2)]
    if p.z > J['neck'].z + 0.012: return [('neck', 0.4), ('head', 0.6)] if p.z < J['head'].z + 0.01 else [('head', 1.0)]
    # arm vs leg vs torso by the nearest bone chain (the wrists hang below the hip joints)
    da = min(seg_dist(p, *BL[b])[0] for b in (f'upper_arm.{s}', f'forearm.{s}'))
    dl = min(seg_dist(p, *BL[b])[0] for b in (f'thigh.{s}', 'hips'))
    dt = min(seg_dist(p, *BL[b])[0] for b in ('spine', 'chest'))
    in_arm = abs(p.x) > SHX * 0.8 and da < dl and (da < dt * 0.8 or abs(p.x) > SHX * 0.85 + (J['shoulder' + s].z - p.z) * 0.12)
    if in_arm:
        if (p - J['wrist' + s]).length < 0.02 * HAND:
            return weights_for(p, [f'forearm.{s}', f'hand.{s}'], 5)
        return weights_for(p, ARM(s)[:3] + ['chest'], 2.6)
    if p.z < J['hips'].z + 0.02: return weights_for(p, LEG(s) + ['hips'])
    return weights_for(p, TORSO + ['neck'])
skin(body, body_rule)

def hand_rule(p, i):
    side, cands = HAND_OWNER[i]
    if len(cands) == 1: return [(cands[0], 1.0)]
    if cands[0].startswith('forearm'):
        # palm: the hand bone, blending into the forearm at the wrist
        d, pn, fw = hand_frame(1 if side == 'L' else -1)
        along = (p - J['wrist' + side]).dot(d)
        k = smooth(-0.02 * HAND, 0.008 * HAND, along)
        return [(cands[0], 1 - k), (cands[1], k)]
    return weights_for(p, cands, 6, 2)
skin(hands, hand_rule)

def rigid(ob, b): skin(ob, lambda p, i: [(b, 1.0)])
HEADS = ['head', 'scalp', 'earL', 'earR'] + ([] if not LAUREN else ['rimL', 'rimR', 'rimLLens', 'rimRLens', 'bridge', 'templeL', 'templeR', 'hingeL', 'hingeR'])
for n in HEADS: rigid(bpy.data.objects[n], 'head')

def hair_rule(p, i=0):
    if not LAUREN: return [('head', 1.0)]
    nape = NAPE_Z + 0.02
    if p.z > nape: return [('head', 1.0)]
    cands = []
    if p.y < 0.0 and abs(p.x) > 0.15 and abs(p.x) < 0.26:
        cands = HAIR_CHAINS['S' + side_of(p)]
    else:
        ks = sorted(range(5), key=lambda k: (BL[HAIR_CHAINS[f'B{k}'][1]][0] - V((p.x, p.y, BL[HAIR_CHAINS[f'B{k}'][1]][0].z))).length)[:2]
        cands = HAIR_CHAINS[f'B{ks[0]}'] + HAIR_CHAINS[f'B{ks[1]}']
    w = weights_for(p, cands, 3, 3)
    k = smooth(nape, nape - 0.06, p.z)
    return [('head', 1 - k)] + [(n, x * k) for n, x in w]
skin(hairmesh, hair_rule)
if LAUREN: skin(bpy.data.objects['hairInner'], hair_rule)
if LAUREN and 'hairHi' in bpy.data.objects: skin(bpy.data.objects['hairHi'], hair_rule)

def cloth_rule(p, i=0):
    s = side_of(p)
    if p.z > J['shoulder' + s].z - 0.03 and abs(p.x) > SHX * 0.75:
        k = smooth(SHX * 0.75, SHX * 1.15, abs(p.x))
        return [('chest', 1 - 0.6 * k), (f'upper_arm.{s}', 0.6 * k)]
    if p.z > J['neck'].z - 0.02: return [('chest', 0.65), ('neck', 0.35)]
    if p.z > J['hips'].z + 0.04: return weights_for(p, TORSO)
    low = smooth(J['hips'].z + 0.04, ZHEM, p.z)
    side_k = smooth(0.0, 0.07, abs(p.x))
    front = smooth(0.03, -0.1, p.y)
    k = low * (0.3 + 0.4 * front) * side_k
    return [('hips', 1 - k), (f'thigh.{s}', k)]
for n in ['torso', 'hem'] + ([] if LAUREN else ['neckband']): skin(bpy.data.objects[n], cloth_rule)
if LAUREN:
    # the collar follows the neck/head a little toward the top so the chin doesn't sink into it on a nod
    for n in ('neckband', 'collarRoll'):
        skin(bpy.data.objects[n], lambda p, i: [('chest', 1 - 0.55 * smooth(ZTOP - 0.01, HC.z - 0.18, p.z)), ('neck', 0.55 * smooth(ZTOP - 0.01, HC.z - 0.18, p.z))])
for s in ('L', 'R'):
    skin(bpy.data.objects['sleeve' + s], lambda p, i, s=s: weights_for(p, ARM(s) + ['chest'], 4))
    skin(bpy.data.objects['cuff' + s], lambda p, i, s=s: [(f'forearm.{s}', 0.35), (f'hand.{s}', 0.65)] if LAUREN else [(f'upper_arm.{s}', 1.0)])
    if LAUREN:
        for n in ('shoe', 'sole', 'shaft', 'bootcuff'):
            skin(bpy.data.objects[n + s], lambda p, i, s=s: [(f'foot.{s}', 1.0)] if p.z < 0.035 and p.y < J['ankle' + s].y - 0.02 else [(f'shin.{s}', 1.0)])
    else:
        # the sneaker follows the foot toward the toe, the shin at the heel/collar (it flexes at the ball)
        def shoe_rule(p, i, s=s):
            k = smooth(J['ankle' + s].y + 0.01, J['ankle' + s].y - 0.06, p.y)
            return [(f'shin.{s}', 1 - k), (f'foot.{s}', k)]
        for n in ('shoe', 'sole', 'laces', 'collarS', 'stripe', 'tongue', 'eyelets'):
            skin(bpy.data.objects[n + s], shoe_rule)
        for n in ('jeans', 'seamO', 'pocketB'):
            skin(bpy.data.objects[n + s], lambda p, i, s=s: weights_for(p, LEG(s)[:2] + ['hips'], 4))
        skin(bpy.data.objects['roll' + s], lambda p, i, s=s: [(f'shin.{s}', 1.0)])
if not LAUREN:
    for n in ('seat', 'fly', 'pocketFL', 'pocketFR'):
        skin(bpy.data.objects[n], lambda p, i: weights_for(p, ['hips', 'thigh.L', 'thigh.R'], 4))
    rigid(bpy.data.objects['bracelet'], 'forearm.R')

# ======================= export =======================
for ob in bpy.data.objects: ob.select_set(ob.type in ('MESH', 'ARMATURE'))
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_skins=True, export_morph=False,
                          export_apply=False, export_animations=False, export_yup=True, export_vertex_color='ACTIVE',
                          export_all_vertex_colors=True)
nv = sum(len(o.data.vertices) for o in bpy.data.objects if o.type == 'MESH')
zs = [(o.matrix_world @ V(c)).z for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box]
print('EXPORTED', OUT, len([o for o in bpy.data.objects if o.type == 'MESH']), 'meshes', nv, 'verts', len(BONES), 'bones', 'top %.3f' % max(zs))
print('DIMS hips %.3f shoulder %.3f wrist %.3f HC %.3f HR %s chin %.3f' % (J['hips'].z, J['shoulderL'].z, J['wristL'].z, HC.z, tuple(round(x, 3) for x in HR), HC.z + (head_surface(V((0, 0, -1))).z - HC.z) * (1.0 if LAUREN else HSC)))
if LAUREN:
    c = LENS[1][0]
    print('LENS centre x %.4f y %.4f dz %.4f  face.js EX %.4f' % (c.x, c.y, c.z - HC.z, FACE_R * math.sin(math.atan2(c.x, -c.y))))
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    for v in o.data.vertices:
        w = o.matrix_world @ v.co
        if abs(w.x) > 0.6 or abs(w.y) > 0.6 or w.z < -0.05 or w.z > 1.35:
            print('WARNING stray vertex', o.name, tuple(round(c, 3) for c in w)); break
