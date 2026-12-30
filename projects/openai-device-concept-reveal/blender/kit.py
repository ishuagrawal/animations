"""Small geometry, material and animation helpers. 1 Blender unit = 1 cm."""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, Quaternion, Euler
TAU = math.tau

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def link(ob, coll=None):
    (coll or bpy.context.scene.collection).objects.link(ob); return ob

def coll(name, parent=None, hidden=False):
    c = bpy.data.collections.new(name)
    if not hidden: (parent or bpy.context.scene.collection).children.link(c)
    return c

def mesh(name, v, f, mat=None, smooth=True, c=None, uv=None, attrs=None):
    me = bpy.data.meshes.new(name)
    v = np.asarray(v, dtype=np.float32)
    if isinstance(f, np.ndarray):
        n, k = f.shape
        me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
        me.loops.add(n*k); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel())
        me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n*k, k, dtype=np.int32))
        me.update(calc_edges=True)
    else:
        me.from_pydata([tuple(map(float, p)) for p in v], [], f)
    if uv is not None:
        l = me.uv_layers.new(name='UVMap'); idx = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', idx)
        l.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].ravel())
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    for k, (typ, arr) in (attrs or {}).items():
        a = me.attributes.new(k, typ, 'POINT')
        a.data.foreach_set({'FLOAT':'value','FLOAT_VECTOR':'vector','QUATERNION':'value','FLOAT_COLOR':'color'}[typ], np.asarray(arr, np.float32).ravel())
    me.validate(); ob = bpy.data.objects.new(name, me)
    if mat: me.materials.append(mat)
    return link(ob, c)

def grid_faces(nu, nv, wrap_u=False, wrap_v=False):
    """verts indexed [u*nv+v]"""
    U = np.arange(nu if wrap_u else nu-1); V = np.arange(nv if wrap_v else nv-1)
    u, v = np.meshgrid(U, V, indexing='ij'); u2, v2 = (u+1) % nu, (v+1) % nv
    return np.stack([u*nv+v, u2*nv+v, u2*nv+v2, u*nv+v2], -1).reshape(-1, 4)

def lathe(name, prof, mat=None, seg=192, c=None, smooth=True, closed=False, sharp=None):
    """prof: [(r,z)] running so that the outward side is to the right of travel upward."""
    p = np.asarray(prof, float); n = len(p); a = np.arange(seg)/seg*TAU
    v = np.stack([np.outer(np.cos(a), p[:,0]), np.outer(np.sin(a), p[:,0]), np.tile(p[:,1], (seg,1))], -1).reshape(-1,3)
    f = grid_faces(seg, n, True, closed)
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    uv = np.stack([np.repeat(a/TAU, n), np.tile(L, seg)], -1)
    ob = mesh(name, v, f, mat, smooth, c, uv)
    if smooth:
        m = ob.modifiers.new('es', 'NODES') if False else None
        ob.data.set_sharp_from_angle(angle=math.radians(32)) if hasattr(ob.data, 'set_sharp_from_angle') else None
    return ob

def fillet(pts, r, n=6):
    """Round the corners of an open polyline [(r,z)]; r a number or a list."""
    P = [np.array(p, float) for p in pts]; out = [P[0]]
    for i in range(1, len(P)-1):
        R = r[i] if isinstance(r, (list, tuple)) else r
        a, b, c = P[i-1], P[i], P[i+1]; u, w = a-b, c-b; lu, lw = np.linalg.norm(u), np.linalg.norm(w)
        if R <= 0 or lu < 1e-6 or lw < 1e-6: out.append(b); continue
        u /= lu; w /= lw; ang = math.acos(max(-1, min(1, u@w)))
        if ang > math.pi-0.02: out.append(b); continue
        d = min(R/math.tan(ang/2), lu*.49, lw*.49); p0, p1 = b+u*d, b+w*d
        for k in range(n+1):
            t = k/n; out.append((1-t)**2*p0 + 2*t*(1-t)*b + t*t*p1)
    out.append(P[-1]); return out

def catmull(P, n=24, alpha=.5):
    P = np.asarray(P, float); P = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for i in range(1, len(P)-2):
        p0,p1,p2,p3 = P[i-1:i+3]; t0=0; t1=t0+np.linalg.norm(p1-p0)**alpha; t2=t1+np.linalg.norm(p2-p1)**alpha; t3=t2+np.linalg.norm(p3-p2)**alpha
        for t in np.linspace(t1, t2, n, endpoint=False):
            A1=(t1-t)/(t1-t0)*p0+(t-t0)/(t1-t0)*p1; A2=(t2-t)/(t2-t1)*p1+(t-t1)/(t2-t1)*p2; A3=(t3-t)/(t3-t2)*p2+(t-t2)/(t3-t2)*p3
            B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2; B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3
            out.append((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)
    out.append(P[-2]); return np.array(out)

def resample(P, step=None, n=None):
    P = np.asarray(P, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    n = n or max(2, int(round(L[-1]/step))+1); s = np.linspace(0, L[-1], n)
    return np.stack([np.interp(s, L, P[:,k]) for k in range(P.shape[1])], -1), L[-1]

def tube(path, rad, sides=10, closed=False, up=None):
    """-> verts, faces, uv(u=length, v=around). rad number or array."""
    P = np.asarray(path, float); n = len(P)
    T = (np.roll(P,-1,0)-np.roll(P,1,0)) if closed else np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)+1e-12
    N = np.zeros_like(P); u = np.array(up if up is not None else [0,0,1.]);
    if abs(T[0]@u) > .95: u = np.array([1.,0,0])
    x = np.cross(T[0], u); x /= np.linalg.norm(x); N[0] = x
    for i in range(1, n):
        x = N[i-1]-T[i]*(N[i-1]@T[i]); N[i] = x/(np.linalg.norm(x)+1e-12)
    B = np.cross(T, N); a = np.arange(sides)/sides*TAU; R = np.broadcast_to(np.asarray(rad, float), (n,))[:,None,None]
    V = P[:,None]+R*(np.cos(a)[None,:,None]*N[:,None]+np.sin(a)[None,:,None]*B[:,None])
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    uv = np.stack([np.repeat(L, sides), np.tile(np.arange(sides)/sides, n)], -1)
    return V.reshape(-1,3), grid_faces(n, sides, closed, True), uv

def join(parts):
    """[(v,f)|(v,f,uv)] -> merged"""
    V, F, U, o = [], [], [], 0
    for p in parts:
        V.append(p[0]); F.append(np.asarray(p[1])+o); U.append(p[2] if len(p) > 2 else np.zeros((len(p[0]),2))); o += len(p[0])
    return np.vstack(V), np.vstack(F), np.vstack(U)

def rbox(name, size, r=.05, mat=None, c=None, seg=3, loc=(0,0,0), rot=(0,0,0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if r > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(size)*.49), segments=seg, profile=.5, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.set_sharp_from_angle(angle=math.radians(40))
    ob = bpy.data.objects.new(name, me); ob.location = loc; ob.rotation_euler = rot
    if mat: me.materials.append(mat)
    return link(ob, c)

def cyl(name, r, h, mat=None, c=None, loc=(0,0,0), bev=.02, seg=48, rot=(0,0,0)):
    ob = lathe(name, fillet([(0,0),(r,0),(r,h),(0,h)], bev, 4), mat, seg, c); ob.location = loc; ob.rotation_euler = rot; return ob

def empty(name, c=None, loc=(0,0,0), parent=None):
    o = bpy.data.objects.new(name, None); o.location = loc; o.parent = parent; return link(o, c)

def parent(kids, p):
    for k in kids: k.parent = p

# ---------------------------------------------------------------- materials
class Mat:
    """Thin wrapper: m = Mat('x', base=(..), rough=.4); m.n('ShaderNodeX', k=v); m.l(a, 'Out', b, 'In')"""
    def __init__(s, name, **kw):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree
        s.b = next(n for n in s.t.nodes if n.type == 'BSDF_PRINCIPLED'); s.o = next(n for n in s.t.nodes if n.type == 'OUTPUT_MATERIAL')
        A = dict(base='Base Color', rough='Roughness', metal='Metallic', ior='IOR', alpha='Alpha', trans='Transmission Weight', coat='Coat Weight',
                 coat_rough='Coat Roughness', sheen='Sheen Weight', sheen_rough='Sheen Roughness', sheen_tint='Sheen Tint', sss='Subsurface Weight', sss_r='Subsurface Radius',
                 sss_scale='Subsurface Scale', spec='Specular IOR Level', aniso='Anisotropic', emit='Emission Color', emit_s='Emission Strength', film='Thin Film Thickness', film_ior='Thin Film IOR', tint='Specular Tint')
        s.A = A
        for k, v in kw.items(): s.set(k, v)
    def set(s, k, v):
        i = s.b.inputs[s.A.get(k, k)]
        if hasattr(i.default_value, '__len__') and len(i.default_value) == 4 and len(v) == 3: v = (*v, 1)
        i.default_value = v
    def n(s, typ, _in=None, **kw):
        n = s.t.nodes.new(typ)
        for k, v in kw.items(): setattr(n, k, v)
        for k, v in (_in or {}).items():
            i = n.inputs[k]
            if hasattr(v, 'is_output'): s.t.links.new(v, i)
            else:
                if hasattr(i.default_value, '__len__') and len(i.default_value) == 4 and len(v) == 3: v = (*v, 1)
                i.default_value = v
        return n
    def to(s, key, out):
        s.t.links.new(out, s.b.inputs[s.A.get(key, key)]); return s
    def math(s, op, a, b=None, c=None, clamp=False):
        n = s.t.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if hasattr(v, 'is_output'): s.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    def ramp(s, fac, stops, interp='LINEAR'):
        n = s.t.nodes.new('ShaderNodeValToRGB'); s.t.links.new(fac, n.inputs[0]); e = n.color_ramp.elements; n.color_ramp.interpolation = interp
        while len(e) < len(stops): e.new(.5)
        for x, (p, col) in zip(e, stops): x.position = p; x.color = (*col, 1) if hasattr(col, '__len__') else (col, col, col, 1)
        return n.outputs[0]
    def bump(s, h, strength=.3, dist=.01, normal=None):
        n = s.n('ShaderNodeBump', {'Height': h, 'Strength': strength, 'Distance': dist})
        if normal: s.t.links.new(normal, n.inputs['Normal'])
        return n.outputs[0]
    def noise(s, vec, scale=5, detail=3, rough=.5, dist=0, dim='3D'):
        n = s.n('ShaderNodeTexNoise', {'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}); n.noise_dimensions = dim
        if vec is not None: s.t.links.new(vec, n.inputs['Vector'])
        return n.outputs[0]
    def coord(s, k='Object'): return s.n('ShaderNodeTexCoord').outputs[k]
    def mapping(s, vec, scale=(1,1,1), rot=(0,0,0), loc=(0,0,0)): return s.n('ShaderNodeMapping', {'Vector': vec, 'Scale': scale, 'Rotation': rot, 'Location': loc}).outputs[0]
    def mix(s, f, a, b, typ='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = typ
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'is_output'): s.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = (*v, 1) if hasattr(v, '__len__') and len(v) == 3 else v
        return n.outputs[2]

def emission(name, col=(1,1,1), s=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = s
    t.links.new(e.outputs[0], o.inputs[0]); return m

# ---------------------------------------------------------------- animation
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def ss(a, b, x): t = clamp((x-a)/(b-a)) if b != a else float(x >= a); return t*t*(3-2*t)
def ss5(a, b, x): t = clamp((x-a)/(b-a)); return t*t*t*(t*(t*6-15)+10)
def lerp(a, b, t): return a+(b-a)*t
def eio(t, p=2.): t = clamp(t); return .5*(2*t)**p if t < .5 else 1-.5*(2-2*t)**p
def spring(t, f=1.4, z=.62):
    """0 -> 1 with a soft overshoot; t seconds since release."""
    if t <= 0: return 0.
    w = TAU*f; wd = w*math.sqrt(1-z*z); return 1-math.exp(-z*w*t)*(math.cos(wd*t)+z*w/wd*math.sin(wd*t))

def path(keys, t):
    """Smooth value through [(time, value or tuple)] with monotone-ish cubic (Catmull-Rom in time)."""
    T = [k[0] for k in keys]; V = [np.atleast_1d(np.asarray(k[1], float)) for k in keys]
    if t <= T[0]: r = V[0]
    elif t >= T[-1]: r = V[-1]
    else:
        i = max(j for j in range(len(T)) if T[j] <= t); h = T[i+1]-T[i]; u = (t-T[i])/h
        def m(j):
            if j == 0 or j == len(T)-1: return np.zeros_like(V[0])
            a, b = (V[j]-V[j-1])/(T[j]-T[j-1]), (V[j+1]-V[j])/(T[j+1]-T[j]); w = (T[j+1]-T[j])/(T[j+1]-T[j-1])
            return a*w+b*(1-w)
        r = (2*u**3-3*u*u+1)*V[i]+(u**3-2*u*u+u)*h*m(i)+(-2*u**3+3*u*u)*V[i+1]+(u**3-u*u)*h*m(i+1)
    return float(r[0]) if len(r) == 1 else r

def look(cam_loc, target, roll=0.):
    d = Vector(target)-Vector(cam_loc); q = d.to_track_quat('-Z', 'Y'); return q @ Quaternion((0,0,1), roll)

def key(ob, attr, frame):
    ob.keyframe_insert(attr, frame=frame)

def linear_all():
    for a in bpy.data.actions:
        for fc in fcurves(a):
            for k in fc.keyframe_points: k.interpolation = 'LINEAR'

def fcurves(a):
    if hasattr(a, 'fcurves') and len(getattr(a, 'fcurves')): return list(a.fcurves)
    out = []
    for l in a.layers:
        for s in l.strips:
            for cb in s.channelbags: out += list(cb.fcurves)
    return out
