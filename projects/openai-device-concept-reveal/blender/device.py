"""The device, second build. Everything that lifts and leans hangs on `body`; the metal foot stays on `base`.
After the realism audit: a coarser knit that survives at product size, an eye that can be seen, a diffused ring, a quieter foot, a soft neck."""
import bpy, math, random
import numpy as np
from kit import *

SIDE = catmull([(4.10,.74),(4.32,.80),(4.60,1.00),(4.98,1.50),(5.20,2.30),(5.12,3.10),(4.84,3.68),(4.47,4.075)], 24)
EZ = .92                              # the eye sits this much higher than in the first build
TOP = catmull([(4.33,4.185),(3.92,4.385),(3.30,4.47),(2.66,4.37),(2.12,4.15),(1.66,3.86),(1.32,3.60),(1.12,3.42)], 24)
RING = (4.402, 4.130); PIVOT = 1.15
K_ = 1.5; W, H = .072*K_, .062*K_       # one stitch: wale and course spacing in cm

# ------------------------------------------------------------------ yarn
def stitch(w=W, h=H, plies=3, sides=8, n=40, fuzz=110, seed=3, rad=.0215*K_, amp=.20):
    """One knit loop that tiles in x (w) and y (h); z points out of the cloth. -> yarn part, fuzz part"""
    t = np.linspace(-math.pi, math.pi, n+1); a = amp*w
    def centre(t): return np.stack([w*t/TAU + a*np.sin(2*t), h*(.98*np.cos(t)), K_*(-.0125*np.cos(2*t)-.001*np.cos(t))], -1)
    P = centre(t); e = 1e-3; T = centre(t+e)-centre(t-e); T /= np.linalg.norm(T, axis=1)[:,None]
    N = np.cross(T, [0,0,1.]); N /= np.linalg.norm(N, axis=1)[:,None]; B = np.cross(T, N); parts = []
    for k in range(plies):
        ph = 3*t + TAU*k/plies                       # whole twists per stitch, so the ply is continuous into the next one
        C = P + rad*.52*(np.cos(ph)[:,None]*N + np.sin(ph)[:,None]*B)
        v, f, uv = tube(C, rad*.60, sides, up=(0,0,1)); uv = uv*[1/w, 1] + [0, k*.37]; parts.append((v, f, uv))
    yarn = join(parts); rng = np.random.default_rng(seed); fz = []
    for _ in range(fuzz):
        t0 = rng.uniform(-math.pi, math.pi); q = centre(np.array([t0]))[0]; i = int((t0+math.pi)/TAU*n); th = rng.uniform(0, TAU)
        d = math.cos(th)*N[i]+math.sin(th)*B[i]
        if d[2] < -.2: d[2] *= -1
        l = rng.uniform(.010, .034); s = np.linspace(0, 1, 5)[:,None]; c = rng.normal(0, 1, 3); tang = T[i]*rng.choice([-1,1])
        C = q + d*rad*.95 + s*l*(d*.55+tang*.75) + s*s*l*.55*c + np.sin(s*5+th)*l*.10*tang
        fz.append(tube(C, np.linspace(.00042, .00016, 5), 3))
    return yarn, join(fz)

def quats(X, Y, Z):
    M = np.stack([X, Y, Z], -1); q = np.empty((len(M), 4))
    w = np.sqrt(np.maximum(0, 1+M[:,0,0]+M[:,1,1]+M[:,2,2]))/2; x = np.sqrt(np.maximum(0, 1+M[:,0,0]-M[:,1,1]-M[:,2,2]))/2
    y = np.sqrt(np.maximum(0, 1-M[:,0,0]+M[:,1,1]-M[:,2,2]))/2; z = np.sqrt(np.maximum(0, 1-M[:,0,0]-M[:,1,1]+M[:,2,2]))/2
    q[:,0]=w; q[:,1]=np.copysign(x, M[:,2,1]-M[:,1,2]); q[:,2]=np.copysign(y, M[:,0,2]-M[:,2,0]); q[:,3]=np.copysign(z, M[:,1,0]-M[:,0,1])
    return q

def smooth_noise(n, period, rng, wrap=True):
    k = max(4, int(n/period)); g = rng.normal(0, 1, k); x = np.arange(n)/n*k; i = x.astype(int); f = x-i; f = f*f*(3-2*f)
    return g[i % k]*(1-f)+g[(i+1) % k]*f

def side_points():
    P, L = resample(SIDE, H); n = len(P); N = int(round(TAU*5.0/W)); rng = np.random.default_rng(5)
    tan = np.gradient(P, axis=0); tan /= np.linalg.norm(tan, axis=1)[:,None]
    pos, X, Y, Z, S, tone = [], [], [], [], [], []
    a = np.arange(N)/N*TAU; ca, sa = np.cos(a), np.sin(a)
    for i in range(n):
        r, z = P[i]; tr, tz = tan[i]; nr, nz = tz, -tr
        pos.append(np.stack([r*ca, r*sa, np.full(N, z)], -1)); X.append(np.stack([-sa, ca, 0*a], -1)); Y.append(np.stack([tr*ca, tr*sa, np.full(N, tz)], -1))
        Z.append(np.stack([nr*ca, nr*sa, np.full(N, nz)], -1)); S.append(np.tile([TAU*r/N/W, 1, 1], (N,1)))
        tone.append(.22*smooth_noise(N, 5, rng)+.12*rng.normal()+.42*rng.normal(0,1,N))
    pos, Z_ = np.vstack(pos), np.vstack(Z); th = np.arctan2(pos[:, 1], pos[:, 0]); lo = .010*np.sin(th*3+pos[:, 2]*1.7+.6)+.007*np.sin(th*7-pos[:, 2]*2.9)+.005*np.sin(th*13+pos[:, 2]*5.1); pos = pos+Z_*lo[:, None]; tone = np.concatenate(tone)+.16*np.sin(th*2+1.1)*np.cos(pos[:, 2]*1.3)
    return [pos, np.vstack(X), np.vstack(Y), Z_, np.vstack(S), tone]

def top_points():
    """A flat sheet of knit pulled down into the dimple: straight columns seen from above, like real stretched cloth."""
    r, z = TOP[::-1].T; R0, R1 = TOP[-1][0], TOP[0][0]; rng = np.random.default_rng(8)
    nx, ny = int(2*R1/W)+2, int(2*R1/H)+2
    x = (np.arange(nx)-nx/2+.5)*W; y = (np.arange(ny)-ny/2+.5)*H; gx, gy = np.meshgrid(x, y, indexing='ij')
    tone = np.stack([smooth_noise(nx, 9, rng) for _ in range(ny)], 1)*.22+rng.normal(0,1,ny)[None]*.12+rng.normal(0,1,gx.shape)*.42
    gx, gy, tone = gx.ravel(), gy.ravel(), tone.ravel(); rr = np.hypot(gx, gy); k = (rr < R1-.115) & (rr > R0); gx, gy, rr, tone = gx[k], gy[k], rr[k], tone[k]
    zz = np.interp(rr, r, z); dz = np.interp(rr, r, np.gradient(z, r)); ux, uy = gx/rr, gy/rr
    X = np.stack([np.ones_like(gx), 0*gx, dz*ux], -1); Y = np.stack([0*gx, np.ones_like(gx), dz*uy], -1); sx, sy = np.linalg.norm(X, axis=1), np.linalg.norm(Y, axis=1)
    X /= sx[:,None]; Z = np.cross(X, Y); Z /= np.linalg.norm(Z, axis=1)[:,None]; Y2 = np.cross(Z, X)
    A = [np.stack([gx, gy, zz], -1), X, Y2, Z, np.stack([sx, sy, np.ones_like(sx)], -1), tone]
    # the edge is bound: three courses of the same knit run round beside the light, so no stitch is ever cut open
    for i in range(3):
        q = R1-.012-i*H*.86; N = int(round(TAU*q/W)); a = (np.arange(N)+.5*(i % 2))/N*TAU; ca, sa = np.cos(a), np.sin(a); zq = float(np.interp(q, r, z)); m = float(np.interp(q, r, np.gradient(z, r))); n = math.hypot(1, m); lift = (.012, .008, .002)[i]
        Zb = np.stack([-m*ca/n, -m*sa/n, 0*a+1/n], -1); Yb = np.stack([ca/n, sa/n, 0*a+m/n], -1); Xb = np.stack([sa, -ca, 0*a], -1)
        A = [np.concatenate([u, w]) for u, w in zip(A, [np.stack([q*ca, q*sa, 0*a+zq], -1)+Zb*lift, Xb, Yb, Zb, np.tile([TAU*q/N/W, 1., 1.], (N, 1)), rng.normal(0, .42, N)+.1*np.sin(a*5)])]
    return tuple(A)

def instancer(name, pts, objs, c, seed=0):
    pos, X, Y, Z, S, tone = pts
    ob = mesh(name, pos, np.zeros((0,3), int), None, False, c, attrs=dict(rot=('QUATERNION', quats(X, Y, Z)), scl=('FLOAT_VECTOR', S), tone=('FLOAT', tone)))
    ng = bpy.data.node_groups.new(name, 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, Lk = ng.nodes, ng.links; gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput'); jn = N.new('GeometryNodeJoinGeometry')
    r = N.new('GeometryNodeInputNamedAttribute'); r.data_type = 'QUATERNION'; r.inputs[0].default_value = 'rot'
    s = N.new('GeometryNodeInputNamedAttribute'); s.data_type = 'FLOAT_VECTOR'; s.inputs[0].default_value = 'scl'
    for o in objs:
        oi = N.new('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value = o; oi.inputs['As Instance'].default_value = True
        ip = N.new('GeometryNodeInstanceOnPoints'); Lk.new(gi.outputs[0], ip.inputs['Points']); Lk.new(oi.outputs['Geometry'], ip.inputs['Instance'])
        Lk.new(r.outputs[0], ip.inputs['Rotation']); Lk.new(s.outputs[0], ip.inputs['Scale']); Lk.new(ip.outputs[0], jn.inputs[0])
    Lk.new(jn.outputs[0], go.inputs[0]); m = ob.modifiers.new('knit', 'NODES'); m.node_group = ng; return ob

# ------------------------------------------------------------------ materials
def M_yarn(light=(.655,.612,.560), dark=(.375,.345,.315)):
    m = Mat('yarn', rough=.86, sheen=.35, sheen_rough=.45, spec=.25); m.set('sheen_tint', (1,.96,.9))
    at = m.n('ShaderNodeAttribute', attribute_name='tone', attribute_type='INSTANCER').outputs['Fac']; uv = m.n('ShaderNodeTexCoord').outputs['UV']
    f = m.math('MULTIPLY_ADD', at, .30, .66, True); col = m.mix(f, dark, light)
    fib = m.noise(m.mapping(uv, (3, 26, 1), (0,0,.5)), 6, 2, .6, dim='2D'); col = m.mix(m.math('MULTIPLY', fib, .5), col, (.16,.14,.125), 'MULTIPLY')
    # light dies between the loops: darker where the yarn dives into the cloth, so the knit still reads in flat light
    d = m.n('ShaderNodeAttribute', attribute_name='relief').outputs['Fac']; g = m.n('ShaderNodeMapRange', {0: d, 1: -.020*K_, 2: .024*K_, 3: .30, 4: 1.12}); g.interpolation_type = 'SMOOTHSTEP'
    col = m.mix(1., col, m.n('ShaderNodeCombineColor', {0: g.outputs[0], 1: m.math('POWER', g.outputs[0], 1.05), 2: m.math('POWER', g.outputs[0], 1.12)}).outputs[0], 'MULTIPLY')
    m.to('base', col).to('Normal', m.bump(fib, .55, .0018)); return m.m
def M_fuzz(): return Mat('fuzz', base=(.70,.66,.60), rough=.9, spec=.1).m
def M_alu(name='alu', base=(.56,.548,.53), rough=.40, grain=1.8):
    m = Mat(name, base=base, metal=1, rough=rough); o = m.coord('Object')
    n = m.noise(o, 340, 2, .6); m.to('Normal', m.bump(n, .10*grain, .003)).to('rough', m.math('MULTIPLY_ADD', m.noise(o, 60, 3), .12, rough-.06)); return m.m
def M_polish(name='polish', base=(.74,.72,.69), rough=.13): return Mat(name, base=base, metal=1, rough=rough).m
def M_black(name='black', rough=.45, base=(.012,.012,.013), **k): return Mat(name, base=base, rough=rough, **k).m
def M_glass(name='glass', film=0., tint=(1,1,1), ior=1.5, rough=0.):
    m = Mat(name, base=tint, trans=1, rough=rough, ior=ior)
    if film: m.set('film', film); m.set('film_ior', 1.38)
    return m.m

def M_ring():
    """Light as a function of angle. Every term is a named Value node so shots can key it."""
    m = Mat('ring', base=(.75,.73,.70), rough=.35, sss=.0); o = m.n('ShaderNodeSeparateXYZ', {'Vector': m.coord('Object')}); th = m.math('ARCTAN2', o.outputs[1], o.outputs[0])
    V = {}
    def val(k, d): n = m.t.nodes.new('ShaderNodeValue'); n.name = n.label = k; n.outputs[0].default_value = d; V[k] = n.outputs[0]; return n.outputs[0]
    level, da, dt, dw = val('level', 1.), val('dot_a', 0.), val('dot_th', 0.), val('dot_w', .1)
    d0, dl, wv, wp, ha = val('draw_th', 0.), val('draw_len', 7.), val('wave_a', 0.), val('wave_ph', 0.), val('head_a', 0.); sp = val('split', 0.)      # split 1: the line runs both ways at once and meets
    def wrap(x): return m.math('WRAP', x, math.pi, -math.pi)
    d = wrap(m.math('SUBTRACT', th, dt)); q = m.math('DIVIDE', d, dw); g = m.math('EXPONENT', m.math('MULTIPLY', m.math('MULTIPLY', q, q), -1)); dot = m.math('MULTIPLY', g, da)
    beh = m.math('ADD', m.math('MULTIPLY', m.math('WRAP', m.math('SUBTRACT', th, d0), TAU, 0.), m.math('SUBTRACT', 1., sp)), m.math('MULTIPLY', m.math('MULTIPLY', m.math('ABSOLUTE', wrap(m.math('SUBTRACT', th, d0))), 2.), sp))                               # 0 at the start of the drawn line
    on = m.math('SMOOTH_MIN', m.math('DIVIDE', m.math('SUBTRACT', dl, beh), .02), 1., .01); on = m.math('MAXIMUM', on, 0.); on = m.math('MINIMUM', on, 1.)
    wave = m.math('ADD', 1., m.math('MULTIPLY', wv, m.math('SINE', m.math('ADD', m.math('MULTIPLY', th, 3.), wp))))
    head = m.math('MULTIPLY', ha, m.math('EXPONENT', m.math('MULTIPLY', m.math('SUBTRACT', dl, beh), -9.)))      # hot front of the line, tail behind it
    e = m.math('ADD', m.math('MULTIPLY', on, m.math('ADD', m.math('MULTIPLY', level, wave), head)), dot)
    lw = m.n('ShaderNodeLayerWeight', {'Blend': .5}).outputs['Facing']; core = m.math('POWER', m.math('SUBTRACT', 1., lw), .85); led = m.math('ADD', 1., m.math('MULTIPLY', .06, m.math('SINE', m.math('MULTIPLY', th, 120.))))
    e = m.math('MULTIPLY', m.math('MULTIPLY', e, led), m.math('MULTIPLY_ADD', core, .80, .20)); m.to('emit_s', e); m.to('emit', m.mix(core, (1., .56, .28), (1., .82, .61))); return m.m

# ------------------------------------------------------------------ parts
def perforated(name, p0, p1, rows, N, rh, mat, c):
    """A conical band of real holes with rounded edges."""
    p0, p1 = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(p1-p0); t = (p1-p0)/L; nrm = np.array([t[1], -t[0]]); hh = L/rows; K = 24
    ang = np.arange(K)/K*TAU; V, F, o = [], [], 0; da = TAU/N
    for j in range(rows):
        for i in range(N):
            ac, sc = (i+.5*(j % 2))*da, (j+.5)*hh; rm = p0[0]+t[0]*sc; hw = da*rm/2
            k = 1/np.maximum(np.abs(np.cos(ang))/hw, np.abs(np.sin(ang))/(hh/2)); rings = [(k, 0.), (np.full(K, rh*1.27), 0.), (np.full(K, rh*1.23), 0.), (np.full(K, rh*1.10), .003), (np.full(K, rh*1.015), .012), (np.full(K, rh), .020), (np.full(K, rh*.99), .10)]
            for q, dep in rings:
                a = ac+np.cos(ang)*q/rm; s = sc+np.sin(ang)*q; r = p0[0]+t[0]*s-nrm[0]*dep; z = p0[1]+t[1]*s-nrm[1]*dep
                V.append(np.stack([r*np.cos(a), r*np.sin(a), z], -1))
            for q in range(6):
                for u in range(K): F.append((o+q*K+u, o+q*K+(u+1) % K, o+(q+1)*K+(u+1) % K, o+(q+1)*K+u))
            o += 7*K
    ob = mesh(name, np.vstack(V), np.array(F), mat, True, c); ob.data.materials.append(M_black('holewall', .7, (.006,.006,.006)))
    ob.data.polygons.foreach_set('material_index', np.tile(np.repeat([0,0,0,0,1,1], K), rows*N).astype(np.int32)); return ob

def iris(c, mats, z=2.20, R=.66, n=9):
    """Nine blades on nine pins. set_iris(blades, open 0..1)"""
    out = []; inner, outer = .60, .84
    for i in range(n):
        th = np.linspace(-.15, 2.35, 40); vi = []
        # an arc blade whose pin sits at the local origin; its spine is a circle through the pin with radius .5R*1.24
        for a in th:
            t = clamp((a+.15)/2.5); w = .24*R*1.6*(math.sin(min(1, t*4+.35)*math.pi/2)*math.cos(max(0, t-.86)/.14*math.pi/2*.8)); cc = (.62*R*math.cos(a)-.62*R, .62*R*math.sin(a)); d = (math.cos(a), math.sin(a))
            vi += [(cc[0]+d[0]*w*q, cc[1]+d[1]*w*q, 0) for q in (-.55, 1.75)]        # a wide leaf: only its inner edge ever shows
        v = np.array(vi); top = v+[0,0,.0018]; V = np.vstack([v, top]); m = len(v); F = []
        for k in range(len(th)-1):
            a, b, d, e = 2*k, 2*k+1, 2*k+3, 2*k+2; F += [(a+m, e+m, d+m, b+m), (a, b, d, e), (a, e, e+m, a+m), (b, b+m, d+m, d)]
        ob = mesh(f'blade{i}', V, np.array(F), mats, False, c); piv = empty(f'pin{i}', c, (R*math.cos(i/n*TAU), R*math.sin(i/n*TAU), z+.0022*i)); ob.parent = piv
        ob.rotation_euler = (.005, .009, 0); out.append((piv, i/n*TAU))
    return out

def set_iris(blades, f, frame=None):
    for piv, a in blades:
        piv.rotation_euler = (0, 0, a + lerp(.38, -.52, f)); 
        if frame is not None: key(piv, 'rotation_euler', frame)

class Dot:
    def __init__(s, detail='hero', fabric=True, fuzz=False, color=None):
        s.c = coll('dot'); c = s.c; s.root = empty('root', c); s.base = empty('base', c, parent=s.root); s.body = empty('body', c, (0,0,PIVOT), s.root)
        s.off = empty('bodyoff', c, (0,0,-PIVOT), s.body); s.hid = coll('lib', hidden=True)
        s.alu = M_alu(); s.pol = M_polish(); s.blk = M_black(); s.ringm = M_ring()
        under = Mat('under', base=(.055,.050,.045), rough=.95).m; s.parts = {}
        inset = .020*K_
        def backing(P):
            P = np.asarray(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:,None]; return P-np.stack([T[:,1], -T[:,0]], -1)*inset
        s.side_b = lathe('side_b', backing(SIDE), under, 256, c); s.top_b = lathe('top_b', backing(TOP), under, 256, c)
        s.fab_side = s.fab_top = None
        if fabric:
            y, fz = stitch(); ym = M_yarn(*(color or ())); yo = mesh('yarn', y[0], y[1], ym, True, s.hid, y[2], attrs=dict(relief=('FLOAT', np.asarray(y[0])[:, 2]))); lib = [yo]
            if fuzz: lib.append(mesh('fuzz', fz[0], fz[1], M_fuzz(), True, s.hid, fz[2]))
            s.fab_side = instancer('knit_side', side_points(), lib, c); s.fab_top = instancer('knit_top', top_points(), lib, c)
        # light ring: a rounded light guide lying in a dark groove between the two cloths
        a = np.linspace(-.9, math.pi+.9, 14)-math.pi*.28; rr = .052
        s.ring = lathe('ring', [(RING[0]+rr*math.cos(q)*1.0, RING[1]+rr*math.sin(q)+.010) for q in a], s.ringm, 512, c)
        s.groove = lathe('groove', fillet([(4.47,4.03),(4.44,4.00),(4.33,4.09),(4.31,4.16)], .02), s.blk, 256, c)
        # throat: bezel, stepped baffle, iris, lens
        s.bezel = lathe('bezel', fillet([(1.09,2.40+EZ),(1.104,2.655+EZ),(1.080,2.676+EZ),(.985,2.650+EZ),(.93,2.47+EZ),(.90,2.40+EZ)], [0,.010,.010,.03,.02,0], 6), s.pol, 192, c)
        st = [(.905,2.46+EZ)]; r, z = .905, 2.46+EZ
        for _ in range(7): st += [(r-.004, z-.030), (r-.036, z-.034)]; r, z = r-.036, z-.034
        st += [(.655,2.20+EZ),(.655,1.60+EZ)]; s.baffle = lathe('baffle', st, M_black('baffle', .62), 192, c)
        bm = Mat('blade', base=(.050,.050,.054), metal=1, rough=.52); bm.to('rough', bm.math('MULTIPLY_ADD', bm.noise(bm.coord('Object'), 26, 4, .7), .20, .52)); s.blademat = bm.m; s.blades = iris(c, s.blademat, 2.20+EZ)
        s.lens = lathe('lens', [(0,2.235+EZ)]+[(.50*math.sin(q)/math.sin(1.15), 2.235+EZ-.20*(1-math.cos(q))/(1-math.cos(1.15))) for q in np.linspace(.04, 1.15, 28)]+[(.43,1.98+EZ),(0,1.96+EZ)], M_glass('lens', 345., (1,1,1), 1.5), 128, c)
        s.lens.data.flip_normals()
        s.barrel = lathe('barrel', fillet([(r_, z_+EZ) for r_, z_ in ((.64,2.10),(.52,2.09),(.44,2.02),(.43,1.94),(.36,1.92),(.35,1.80),(.28,1.78),(.27,1.60),(0,1.60))], .008, 2), M_black('barrel', .38), 128, c)
        s.lens2 = lathe('lens2', [(0,1.80+EZ)]+[(.30*math.sin(q), 1.80+EZ-.10*(1-math.cos(q))/(1-math.cos(1.1))) for q in np.linspace(.05, 1.1, 14)]+[(0,1.69+EZ)], M_glass('lens2', 0., (.80,.86,1), 1.6), 96, c)
        s.lens2.data.flip_normals()
        s.lensring = lathe('lensring', fillet([(.55,2.085+EZ),(.55,2.115+EZ),(.515,2.115+EZ),(.505,2.085+EZ)], .008, 3), M_polish('lr', (.5,.5,.52), .22), 128, c)
        bodyparts = [s.side_b, s.top_b, s.ring, s.groove, s.bezel, s.baffle, s.lens, s.lens2, s.barrel, s.lensring]+[p for p, _ in s.blades]+[o for o in (s.fab_side, s.fab_top) if o]
        s.floor = lathe('floor', [(4.12,.76),(3.4,.80),(0,.80)], s.blk, 128, c); s.floor.data.flip_normals(); bodyparts.append(s.floor); parent(bodyparts, s.off)
        tm = Mat('tag', base=(.16,.15,.145), rough=.9, sheen=.4); to_ = tm.coord('Object'); tm.to('Normal', tm.bump(tm.n('ShaderNodeTexWave', {'Vector': to_, 'Scale': 26.}, wave_type='BANDS', bands_direction='Z').outputs['Fac'], .5, .004)); ta = math.radians(-32)
        s.tag = rbox('tag', (.085, .62, .40), .03, tm.m, c, 3, (5.045*math.cos(ta), 5.045*math.sin(ta), 1.55), (0, -.30, ta)); s.tag.parent = s.off
        # neck: a soft sleeve that shows when the body lifts
        # its foot stays with the metal, its top follows the body, everything between stretches
        rib = [(3.36-.05*math.sin(q*math.pi)**.6, .52+q*.30) for q in np.linspace(0, 1, 41)]
        nm = Mat('neck', base=(.034,.032,.031), rough=.82, sheen=.25); no = nm.coord('Object'); ns = nm.n('ShaderNodeSeparateXYZ', {'Vector': no}).outputs; na = nm.math('ARCTAN2', ns[1], ns[0]); nm.to('Normal', nm.bump(nm.math('ADD', nm.math('SINE', nm.math('MULTIPLY', na, 210.)), nm.math('SINE', nm.math('MULTIPLY', ns[2], 120.))), .5, .006)); s.neck = lathe('neck', rib, nm.m, 192, c); s.neck.parent = s.base
        vg = s.neck.vertex_groups.new(name='up'); mm = len(rib)
        for i in range(mm): vg.add([j*mm+i for j in range(192)], i/(mm-1), 'REPLACE')
        hk = s.neck.modifiers.new('hk', 'HOOK'); hk.object = s.body; hk.vertex_group = 'up'; hk.falloff_type = 'NONE'; hk.matrix_inverse = Matrix.Translation((0, 0, -PIVOT)); hk.center = (0, 0, .8)
        s.post = lathe('post', fillet([(3.47,.45),(3.47,.655),(3.43,.675),(3.34,.675)], .015), s.pol, 192, c); s.post.parent = s.base
        # foot
        b0, b1 = (3.66,.215), (3.88,.475)
        s.foot_lo = lathe('foot_lo', fillet([(0,.05),(3.22,.05),(3.42,.075),b0], [0,.02,.1,0], 6), s.alu, 256, c)
        s.foot_hi = lathe('foot_hi', fillet([b1,(3.955,.60),(3.975,.690),(3.955,.708),(3.86,.708),(3.84,.66),(3.82,.48),(0,.48)], [0,.08,.012,.008,.02,.03,.02,0], 6), s.alu, 256, c)
        s.lip = lathe('lip', [(3.9756,.688),(3.9545,.7088)], s.pol, 256, c)
        s.perf = perforated('perf', b0, b1, 3, 204, .034, s.alu, c)
        s.behind = lathe('behind', [(3.56,.27),(3.79,.53)], s.blk, 128, c)
        s.pad = lathe('pad', fillet([(2.85,.05),(2.85,0),(3.20,0),(3.20,.05)], .015, 4), M_black('pad', .8), 128, c)
        parent([s.foot_lo, s.foot_hi, s.lip, s.perf, s.behind, s.pad], s.base); set_iris(s.blades, 1.)
        s.rv = {n.name: n.outputs[0] for n in s.ringm.node_tree.nodes if n.type == 'VALUE'}
    def light(s, frame=None, **kw):
        for k, v in kw.items():
            s.rv[k].default_value = v
            if frame is not None: s.rv[k].keyframe_insert('default_value', frame=frame)
    def pose(s, lift=0., lean=0., toward=0., yaw=0., frame=None):
        """lean radians toward azimuth `toward`"""
        q = Quaternion((-math.sin(toward), math.cos(toward), 0), lean) @ Quaternion((0,0,1), yaw)
        s.body.rotation_mode = 'QUATERNION'
        if s.body.rotation_quaternion.dot(q) < 0: q.negate()
        s.body.rotation_quaternion = q; s.body.location = (0, 0, PIVOT+lift)
        if frame is not None: key(s.body, 'rotation_quaternion', frame); key(s.body, 'location', frame)
