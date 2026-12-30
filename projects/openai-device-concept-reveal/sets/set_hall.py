"""Scene 05, the ride: Dot on folded towels in a willow laundry basket, the hallway of the house going past behind it.

  S = Hall('ride')              builds everything round S.dot
  x, v = S.walk(t)              t = seconds since 23.0 -> how far the carrier has walked (cm) and how fast (cm/s): 160 until 3.5, stopped 3.96 to 5.5, 160 again from 5.92
  S.ride_at(x, k)               moves the hallway, its windows, lamps and bars of sun. Good for x from 0 to 740 without a repeat; the lit doorway stands behind Dot at x = 600
  dx, dz, roll = S.bounce_at(t, v, k)   the step bounce of basket + towels + Dot, and Dot's body swaying late on its neck. Give the camera about .8 of what it returns
  S.sun_at(x)                   0..1, how much of Dot's front is in the sun there (for timing)

HOME CAMERA: azimuth -100, elevation 19, 50 mm, 27 cm, f/4.5 (S.views['stop'] and the others). From there the ring closes, the hole is a hole, and Dot sits in cloth instead of on the rim.
SAFE: azimuth -106 to -92, elevation 17 to 21. The hallway is dressed for that line of sight: at the wall it sees from 23 cm left to 57 cm right of Dot, and between 72 and 105 cm above the hall floor. The wall behind the
camera exists only as a row of window openings that the sun comes through."""
from base import *
import time
FLOOR, WALL, NEAR, CEIL, STOP, V0 = -100., 82., -58., 146., 600., 160.
HZ = -10.                                                                      # the hall hangs this much lower than it is written: he carries the basket at 108 cm
AZ, EL = -100., 19.                                                            # where the film looks from
SUN_AZ, SUN_EL, SUN_E = -140., 28., 6.8
BRAKE, GO, T_STOP, T_GO = 11/24, 10/24, 3.5, 5.5

# ------------------------------------------------------------------ how he walks
def walk(t):
    x = STOP-V0*T_STOP-V0*BRAKE*.5
    if t <= T_STOP: return x+V0*t, V0
    u = min(1., (t-T_STOP)/BRAKE); x += V0*T_STOP+V0*BRAKE*(u-u**3+u**4/2); v = V0*(1-u*u*(3-2*u))
    if t > T_GO: u = min(1., (t-T_GO)/GO); x += V0*GO*(u**3-u**4/2)+V0*max(0., t-T_GO-GO); v = V0*u*u*(3-2*u)
    return x, v
def sway_table(fn, t0=-1.5, t1=8., dt=1/480, f=1.75, z=.24, arm=35., go=.50):
    """the body on its soft neck: a damped pendulum pushed by the real accelerations of the walk. radians toward +x. go: how much of the restart it feels (he has learned from the stop)"""
    n = int((t1-t0)/dt); T = t0+np.arange(n)*dt; v = np.array([fn(t)[1] for t in T]); a = np.gradient(v, dt)*np.where(T > T_GO, go, 1.)+(v/V0)*46*np.sin(TAU*2.2*T+.6); w = TAU*f; q = p = 0.; out = np.empty(n)
    for i in range(n): p += (-a[i]/arm-2*z*w*p-w*w*q)*dt; q += p*dt; out[i] = q
    return T, out

# ------------------------------------------------------------------ surfaces
def upsample(P, k):
    """smooth, finer grid (Catmull-Rom both ways)"""
    def one(A):
        n = len(A); B = np.concatenate([2*A[:1]-A[1:2], A, 2*A[-1:]-A[-2:-1]]); x = np.linspace(0, n-1, (n-1)*k+1); i = np.minimum(x.astype(int), n-2); f = (x-i).reshape(-1, *[1]*(A.ndim-1)); a, b, c, d = B[i], B[i+1], B[i+2], B[i+3]
        return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3)
    return one(one(P).swapaxes(0, 1)).swapaxes(0, 1)
def lumps(P, freq, seed, octv=3):
    """smooth noise, about -.5 to .5, for a hundred thousand points at once"""
    s = np.zeros(len(P))
    for o in range(octv):
        r = np.random.default_rng(abs(seed)*7+o)
        for _ in range(5): k = r.normal(0, 1, P.shape[1])*freq*2**o*2.6; s += .20/1.7**o*np.sin(P@k+r.uniform(0, TAU))
    return s
class Surf:
    """a sheet known by its cm coordinates (u across, v along): where is (u, v), h above the cloth?"""
    def __init__(s, P, LU, LV, k=3):
        s.P = upsample(P, k); s.nu, s.nv = s.P.shape[:2]; s.LU, s.LV = LU, LV; du, dv = np.gradient(s.P, axis=0), np.gradient(s.P, axis=1); n = np.cross(du, dv); s.N = n/(np.linalg.norm(n, axis=-1, keepdims=True)+1e-9); s.T = du/(np.linalg.norm(du, axis=-1, keepdims=True)+1e-9); s.up = float(np.sign(s.N[:, -s.nv//6:, 2].mean()))
    def _g(s, A, u, v):
        x = np.clip(np.asarray(u, float)/s.LU*(s.nu-1), 0, s.nu-1.001); y = np.clip(np.asarray(v, float)/s.LV*(s.nv-1), 0, s.nv-1.001); i, j = x.astype(int), y.astype(int); f, g = (x-i)[..., None], (y-j)[..., None]; return (A[i, j]*(1-f)+A[i+1, j]*f)*(1-g)+(A[i, j+1]*(1-f)+A[i+1, j+1]*f)*g
    def at(s, u, v, h=0.): n = s.nrm(u, v); return s._g(s.P, u, v)+n*np.asarray(h)[..., None] if np.ndim(h) else s._g(s.P, u, v)+n*h
    def nrm(s, u, v): n = s._g(s.N, u, v); return n/(np.linalg.norm(n, axis=-1, keepdims=True)+1e-9)
    def tan(s, u, v): n = s._g(s.T, u, v); return n/(np.linalg.norm(n, axis=-1, keepdims=True)+1e-9)
def sm(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def fold(ends, gap, z0, r=None, step=.12):
    """cross-section of a folded towel: layers between alternating ends, joined by round folds. ends: [a0, a1, a2 ...]"""
    p = []; z = z0
    for i in range(len(ends)-1):
        a, b = ends[i], ends[i+1]; sg = 1 if b > a else -1; r = gap/2; n = max(4, int(abs(b-a)/step)); p += [(a+(b-a)*q, z) for q in np.linspace(0, 1, n, endpoint=False)]
        if i < len(ends)-2: p += [(b+sg*r*math.sin(q), z+r*(1-math.cos(q))) for q in np.linspace(0, math.pi, 12, endpoint=False)]; z += gap
    p.append((ends[-1], z)); return np.array(p)

# ------------------------------------------------------------------ terry
def M_terry(name, col, deep=.42, through=.16):
    """one cotton loop: bright at the tip, dark where it dives into the ground weave"""
    m = Mat(name, rough=.95, sheen=.22, sheen_rough=.55, spec=.10); at = m.n('ShaderNodeAttribute', attribute_name='tone', attribute_type='INSTANCER').outputs['Fac']; h = m.n('ShaderNodeAttribute', attribute_name='relief').outputs['Fac']; uv = m.coord('UV')
    fib = m.noise(m.mapping(uv, (5, 14, 1), (0, 0, .6)), 5., 2, .6, dim='2D'); c = m.mix(m.math('MULTIPLY', at, .5, None, True), tuple(q*.80 for q in col), tuple(min(1, q*1.10) for q in col)); c = m.mix(m.math('MULTIPLY', fib, .45), c, tuple(q*.62 for q in col)); g = m.ramp(h, [(0, deep), (.75, 1.), (1, 1.06)]); c = m.mix(1., c, g, 'MULTIPLY')
    m.to('base', c); t = m.n('ShaderNodeBsdfTranslucent', {'Color': c}); x = m.n('ShaderNodeMixShader', {0: through, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_flat(name, col, pitch=.07, sheen=.2, spec=.2, rough=.8):
    """the parts of a towel without loops: ground weave, hem, the woven border. UV in cm"""
    m = Mat(name, rough=rough, sheen=sheen, sheen_rough=.4, spec=spec); uv = sep(m, m.coord('UV')); k = math.pi/pitch; ju = m.noise(comb(m, m.math('MULTIPLY', uv[0], .4), m.math('MULTIPLY', uv[1], 11.), 0.), 1., 3, .6); jv = m.noise(comb(m, m.math('MULTIPLY', uv[0], 11.), m.math('MULTIPLY', uv[1], .4), 3.), 1., 3, .6); a = m.math('SINE', m.math('MULTIPLY', m.math('MULTIPLY_ADD', jv, .05, uv[0]), k)); b = m.math('SINE', m.math('MULTIPLY', m.math('MULTIPLY_ADD', ju, .05, uv[1]), k)); h = m.math('ABSOLUTE', m.math('MULTIPLY', a, b))
    c = m.mix(m.math('MULTIPLY', m.math('ADD', ju, jv), .42), col, tuple(q*.66 for q in col)); c = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', 1., h), .40), c, tuple(q*.45 for q in col)); m.to('base', c).to('Normal', m.bump(h, .5, .012)); return m.m
def loop_shapes(name, mat, n=7, h=.20, seed=0, c=None):
    """twisted two-ply cotton, standing in a loop, each a little differently bent"""
    out = []; r = np.random.default_rng(seed)
    for i in range(n):
        s = np.linspace(0, 1, 17); a = TAU*s; H = h*r.uniform(.82, 1.18); w = .043*r.uniform(.7, 1.35); up = (.5-.5*np.cos(a)); tw = r.uniform(-1.3, 1.3); x = w*np.sin(a)*(.55+.45*up); y = .035*(s-.5)+.012*np.sin(a*2+r.uniform(0, 6)); ca, sa = np.cos(tw*up), np.sin(tw*up); bx, by = r.normal(0, .042, 2); C = np.stack([x*ca-y*sa+bx*up**2, x*sa+y*ca+by*up**2, H*up-.025], -1); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.cross(T, [.3, .9, .1]); N /= np.linalg.norm(N, axis=1)[:, None]; B = np.cross(T, N); parts = []
        for k in range(2): ph = s*TAU*3.5+math.pi*k; parts.append(tube(C+.0112*(np.cos(ph)[:, None]*N+np.sin(ph)[:, None]*B), .0142*(1+.12*np.sin(s*23+k)), 5))
        for _ in range(5): j = r.integers(4, 13); d = r.normal(0, 1, 3)+[0, 0, .7]; d /= np.linalg.norm(d); q = np.linspace(0, 1, 5)[:, None]; e = r.normal(0, 1, 3); parts.append(tube(C[j]+d*(.014+.055*q)+q*q*.03*e, np.linspace(.0016, .0008, 5), 3))
        V, F, U = join(parts); out.append(mesh(f'{name}{i}', V, F, mat, True, c, U, dict(relief=('FLOAT', np.clip(V[:, 2]/h, 0, 1)))))
    return out
def pile(name, sf, loops, skip, keep, seed=1, step=(.126, .118), ground=.05, lay=(0, 0), sides=(1, -1)):
    """a loop at every crossing of the ground weave, on both faces. skip(u, v, side) -> True where the weave is flat; keep(P) -> what the film can see"""
    r = np.random.default_rng(seed); P, X, Y, Z, S, Q = [], [], [], [], [], []
    for sd in sides:
        u, v = np.meshgrid(np.arange(.22, sf.LU-.2, step[0]), np.arange(.05, sf.LV-.05, step[1]), indexing='ij'); u, v = (u+r.normal(0, .011, u.shape)).ravel(), (v+r.normal(0, .010, v.shape)+.018*np.sin(u*1.3+v*.4)).ravel(); k = ~skip(u, v, sd); u, v = u[k], v[k]; p = sf.at(u, v, sd*ground); k = keep(p); u, v, p = u[k], v[k], p[k]; n = sf.nrm(u, v)*sd; t = sf.tan(u, v); b = np.cross(n, t)
        g = np.stack([u, v, 0*u+sd*7+seed], -1); l1, l2 = lumps(g, .23, seed, 3)*2.2+lay[0], lumps(g, .23, seed+40, 3)*2.2+lay[1]; z = n+t*(l1*.20+r.normal(0, .10, len(u)))[:, None]+b*(l2*.20+r.normal(0, .12, len(u)))[:, None]; z /= np.linalg.norm(z, axis=1)[:, None]; w = r.normal(0, .30, len(u)); x = t*np.cos(w)[:, None]+b*np.sin(w)[:, None]; x -= z*(x*z).sum(1)[:, None]; x /= np.linalg.norm(x, axis=1)[:, None]
        s = r.uniform(.86, 1.16, len(u)); P.append(p); X.append(x); Y.append(np.cross(z, x)); Z.append(z); S.append(np.stack([s, s, s*(1+.12*r.normal(0, 1, len(u)))], -1)); Q.append(np.clip(.5+lumps(g, .5, seed+9, 3)*.9+r.normal(0, .22, len(u)), 0, 1))
    P, X, Y, Z, S, Q = map(np.concatenate, (P, X, Y, Z, S, Q)); n = len(P); m = len(loops); j = r.integers(m, size=n); print('pile', name, n, flush=True); return [instancer(f'{name}{i}', tuple(A[j == i] for A in (P, X, Y, Z, S, Q)), [loops[i]], None) for i in range(m)]
def ribbon(name, sf, v0, v1, height, mat, side=1, res=(.05, .03), u0=.0, u1=None, base=.055, skirt=True):
    """a strip of the sheet between v0 and v1, raised by height(u, v)"""
    u1 = u1 or sf.LU; nu, nv = int((u1-u0)/res[0])+1, int((v1-v0)/res[1])+1; U, V = np.meshgrid(np.linspace(u0, u1, nu), np.linspace(v0, v1, nv), indexing='ij'); h = base+height(U, V)
    if skirt: h[:, 0] = h[:, -1] = h[0] = h[-1] = 0.
    p = sf.at(U, V, side*h); f = grid_faces(nu, nv); return mesh(name, p.reshape(-1, 3), f if side > 0 else f[:, ::-1], mat, True, None, np.stack([U, V], -1).reshape(-1, 2))
def stitches(name, sf, v, side, mat, h, u0, u1, step=.30, seed=0, L=.21):
    r = np.random.default_rng(seed); H = coll('stlib'+name, hidden=True); q = np.linspace(-1, 1, 9); t = tube(np.stack([q*L/2, 0*q, -.035*q**4], -1), .021*np.sqrt(np.maximum(1-q**6, .02)), 8); o = mesh('stitch', t[0], t[1], mat, True, H, t[2]); u = np.arange(u0, u1, step); u = u+r.normal(0, .012, len(u)); vv = v+r.normal(0, .010, len(u)); p = sf.at(u, vv, side*h); n = sf.nrm(u, vv)*side; x = sf.tan(u, vv)+np.cross(n, sf.tan(u, vv))*r.normal(0, .05, len(u))[:, None]; x /= np.linalg.norm(x, axis=1)[:, None]; return instancer(name, (p, x, np.cross(n, x), n, np.ones((len(u), 3)), r.random(len(u))), [o], None)
def settle(P, rest_u, rest_v, ground, inside=None, solids=(), other=None, steps=260, D=.50, G=0.010, bend=.10, soft=.45, damp=.965, seed=0, wind=.0, verbose=True, flat=None):
    """Thick towels, by my own position-based solver (Blender's keeps layers no further apart than an edge length). P (nu, nv, 3) is a loosely folded sheet; D is how thick one layer of terry is.
    ground(x, y) -> z, inside(p) -> pushes back into the basket, solids: functions(p, step 0..1) that push p out of something, other: points of a towel already lying there, flat: (nu, nv, 2) the cloth as it was cut, if that is not a rectangle"""
    t0 = time.time(); nu, nv = P.shape[:2]; X = P.astype(np.float64).copy(); V = np.zeros_like(X); idx = np.arange(nu*nv).reshape(nu, nv)
    def lines(du, dv, col):
        a = idx[:nu-du if du else None, :nv-dv if dv >= 0 else None] if dv >= 0 else idx[:nu-du, -dv:]; b = idx[du:, dv:] if dv >= 0 else idx[du:, :dv]; i, j = np.meshgrid(np.arange(a.shape[0]), np.arange(a.shape[1]), indexing='ij'); w = (i//max(1, du) if du else j//dv) % 2; return [(a[w == q], b[w == q]) for q in (0, 1)]
    C = []; diag = math.hypot(rest_u, rest_v)
    for du, dv, L, k in ((1, 0, rest_u, .9), (0, 1, rest_v, .9), (1, 1, diag, .35), (1, -1, diag, .35), (2, 0, 2*rest_u, bend), (0, 2, 2*rest_v, bend), (4, 0, 4*rest_u, bend*.35), (0, 4, 4*rest_v, bend*.35)): C += [(a, b, L, k, du+abs(dv) > 1 and du*dv == 0) for a, b in lines(du, dv, 0)]
    if flat is not None: Q0 = flat.reshape(-1, 2); C = [(a, b, np.linalg.norm(Q0[a]-Q0[b], axis=1), k, only) for a, b, L, k, only in C]
    gi, gj = np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij'); gi, gj = gi.ravel(), gj.ravel(); N = nu*nv; X = X.reshape(-1, 3); V = V.reshape(-1, 3); guard = int(math.ceil(D*1.9/min(rest_u, rest_v)))
    def near(A, B, R, same):
        """pairs closer than R, through a cell grid"""
        lo = np.minimum(A.min(0), B.min(0))-R; ca = ((A-lo)/R).astype(np.int64); cb = ((B-lo)/R).astype(np.int64); m = np.maximum(ca.max(0), cb.max(0))+3; hb = (cb[:, 0]*m[1]+cb[:, 1])*m[2]+cb[:, 2]; o = np.argsort(hb, kind='stable'); hs = hb[o]; I, J = [], []
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    h = ((ca[:, 0]+dx)*m[1]+ca[:, 1]+dy)*m[2]+ca[:, 2]+dz; s, e = np.searchsorted(hs, h), np.searchsorted(hs, h, 'right'); n = e-s; k = n > 0
                    if not k.any(): continue
                    a = np.repeat(np.nonzero(k)[0], n[k]); off = np.arange(len(a))-np.repeat(np.cumsum(n[k])-n[k], n[k]); b = o[np.repeat(s[k], n[k])+off]
                    if same: q = a < b; a, b = a[q], b[q]; q = (np.abs(gi[a]-gi[b])+np.abs(gj[a]-gj[b])) > guard; a, b = a[q], b[q]
                    q = ((A[a]-B[b])**2).sum(1) < R*R; I.append(a[q]); J.append(b[q])
        return (np.concatenate(I), np.concatenate(J)) if I else (np.zeros(0, int), np.zeros(0, int))
    for st in range(steps):
        if st % 6 == 0:
            ia, ib = near(X, X, D*1.5, True)
            if other is not None: oa, ob = near(X, other, D*1.5, False)
        V[:, 2] -= G; V *= damp; Q = X.copy(); X = X+V; ph = st/steps
        for it in range(10):
            for a, b, L, k, only in C:
                d = X[b]-X[a]; l = np.sqrt((d*d).sum(1))+1e-9; e = (l-L)/l*k*.5
                if only: e = np.where(l < L, e, 0)               # bending only resists being folded up
                d *= e[:, None]; X[a] += d; X[b] -= d
            if it % 3 == 2 or it == 9:
                if len(ia):
                    d = X[ib]-X[ia]; l = np.sqrt((d*d).sum(1))+1e-9; e = np.where(l < D, (D-l)/l*soft*.5, 0)[:, None]*d; acc = np.zeros_like(X); cnt = np.ones(N); np.add.at(acc, ia, -e); np.add.at(acc, ib, e); h = l < D; np.add.at(cnt, ia[h], .5); np.add.at(cnt, ib[h], .5); X += acc/np.sqrt(cnt)[:, None]
                if other is not None and len(oa): d = X[oa]-other[ob]; l = np.sqrt((d*d).sum(1))+1e-9; e = np.where(l < D, (D-l)/l*soft, 0)[:, None]*d; acc = np.zeros_like(X); cnt = np.ones(N); np.add.at(acc, oa, e); np.add.at(cnt, oa[l < D], .6); X += acc/np.sqrt(cnt)[:, None]; lean_ = cnt > 1
                g = ground(X[:, 0], X[:, 1])+D*.55; lowr = X[:, 2] < g; X[lowr, 2] += (g-X[:, 2])[lowr]*.8
                for f in solids: X = f(X, ph)
                if inside is not None: X = inside(X)
        V = X-Q; V[lowr] *= [.35, .35, .5]
        if other is not None and len(oa): V[lean_] *= [.30, .30, .6]
        s = np.sqrt((V*V).sum(1)); m = s > .14; V[m] *= (.14/s[m])[:, None]
    if verbose: print('settled %dx%d in %.0fs, still moving %.4f' % (nu, nv, time.time()-t0, np.sqrt((V*V).sum(1)).mean()), X.min(0).round(2), X.max(0).round(2), flush=True)
    return X.reshape(nu, nv, 3)
def baked(key, make):
    """simulate once, keep the shape in cache. Change the key to run it again"""
    fp = f'{CACHE}/{key}.npy'
    if not os.path.exists(fp): np.save(fp, make().astype(np.float32))
    return np.load(fp)

# ------------------------------------------------------------------ willow
BASK = dict(ax=14.5, by=17.5, n=2.0, cy=10.2, z=1.42, tilt=.17)
def oval(n=40000, inset=0.):
    """the rim, seen from above, walked round at even speed: points, tangents, outward normals, length"""
    B = BASK; a = np.linspace(-math.pi/2, 1.5*math.pi, n+1); f = lambda c: np.sign(c)*np.abs(c)**(2/B['n']); P = np.stack([(B['ax']-inset)*f(np.cos(a)), B['cy']+(B['by']-inset)*f(np.sin(a))], -1); P, L = resample(P, n=n+1); P = P[:-1]; T = np.roll(P, -1, 0)-np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]; return P, T, np.stack([T[:, 1], -T[:, 0]], -1), L
def rimz(y): return BASK['z']-BASK['tilt']*(y-(BASK['cy']-BASK['by']))
def M_willow():
    m = Mat('willow', rough=.42, spec=.45, coat=.10, coat_rough=.30); uv = sep(m, m.coord('UV')); t = m.n('ShaderNodeAttribute', attribute_name='tone').outputs['Fac']; u, v = uv[0], uv[1]; a = m.math('MULTIPLY', v, TAU); cx, cy = m.math('MULTIPLY', m.math('COSINE', a), .55), m.math('MULTIPLY', m.math('SINE', a), .55); id_ = m.math('MULTIPLY', t, 97.)
    def along(fu, fv, off, det=4, rg=.65): return m.noise(comb(m, m.math('MULTIPLY_ADD', u, fu, m.math('MULTIPLY_ADD', id_, 1., off)), m.math('MULTIPLY', cx, fv), m.math('MULTIPLY_ADD', cy, fv, id_)), 1., det, rg)
    fib = along(.35, 9., 0.); fine = along(1.4, 26., 9., 3); blot = along(.22, .9, 31., 4, .6); c = m.mix(m.ramp(blot, [(.30, 0), (.72, 1)]), (.62, .405, .205), (.40, .205, .082)); c = m.mix(m.math('MULTIPLY', m.ramp(m.math('FRACT', m.math('MULTIPLY', t, 13.7)), [(.45, 0), (.95, 1)]), .85), c, (.255, .118, .046)); c = m.mix(m.math('MULTIPLY', m.ramp(m.math('FRACT', m.math('MULTIPLY', t, 5.3)), [(.5, 0), (1, 1)]), .60), c, (.71, .53, .31))
    c = m.mix(m.math('MULTIPLY', m.ramp(fib, [(.42, 0), (.66, 1)]), .55), c, (.215, .098, .038)); c = m.mix(m.math('MULTIPLY', m.ramp(fine, [(.53, 0), (.68, 1)]), .50), c, (.15, .066, .026))
    cell = m.math('MULTIPLY_ADD', u, .19, id_); nd = m.math('ABSOLUTE', m.math('SUBTRACT', m.math('FRACT', cell), m.math('MULTIPLY_ADD', white(m, m.math('FLOOR', cell)), .7, .15))); node = m.ramp(nd, [(0, 1), (.010, .8), (.030, 0)]); c = m.mix(m.math('MULTIPLY', node, .6), c, (.13, .058, .024)); crack = m.ramp(along(.16, 15., 57., 2, .5), [(.665, 0), (.70, 1)]); c = m.mix(m.math('MULTIPLY', crack, .75), c, (.07, .032, .014))
    cut = m.n('ShaderNodeAttribute', attribute_name='cut').outputs['Fac']; ob = m.coord('Object'); pith = m.mix(m.noise(ob, 9., 4, .7), (.50, .345, .195), (.24, .135, .062)); c = m.mix(cut, c, pith)
    m.to('base', c).to('rough', m.math('MULTIPLY_ADD', cut, .45, m.math('MULTIPLY_ADD', fib, .34, .30), True)); h = m.math('ADD', m.math('MULTIPLY', fib, .8), m.math('ADD', m.math('MULTIPLY', fine, .35), m.math('ADD', m.math('MULTIPLY', node, .9), m.math('MULTIPLY', crack, -1.4)))); m.to('Normal', m.bump(h, .75, .022)); return m.m
def rod(P, rad, tone, sides=12, cap=True, up=None):
    """one cane. cap: its ends were cut with a knife, a little aslant"""
    P = np.asarray(P, float); R = np.broadcast_to(np.asarray(rad, float), (len(P),)).copy()
    if cap: d0, d1 = P[0]-P[1], P[-1]-P[-2]; P = np.vstack([P[0]+d0*.01, P[0], P, P[-1], P[-1]+d1*.01]); R = np.r_[0., R[0]*.93, R, R[-1]*.93, 0.]; P[1] += d0*.008; P[-2] += d1*.008; P[2] -= d0*.08; P[-3] -= d1*.08
    v, f, uv = tube(P, R, sides, up=up); cut = np.zeros(len(v))
    if cap:
        for a, c, d in ((0, P[1], d0), (len(v)-2*sides, P[-2], d1)): d = d/np.linalg.norm(d); e = np.cross(d, [.3, .2, .93]); e /= np.linalg.norm(e); q = slice(a, a+2*sides); v[q] += d*((v[q]-c)@e)[:, None]*.55; cut[q] = 1.
    return v, f, uv, np.full(len(v), tone), cut
def basket():
    P, T, N, L = oval(); n = len(P); r = np.random.default_rng(12); parts = []; at = lambda A, s: A[(np.asarray(s)/L*n).astype(int) % n]
    def place(s, out, dep): p, m = at(P, s), at(N, s); q = p+m*(np.asarray(out)-.13*np.maximum(dep, 0))[:, None]; return np.stack([q[:, 0], q[:, 1], rimz(p[:, 1])-dep], -1)
    # wall: stakes, two rounds of three-rod wale, then plain randing
    NS = 45; D = L/NS; st0 = np.arange(-.2, L+.2, .11)
    for i in range(NS): s = i*D+D/2; d = np.linspace(-.1, 7.2, 40); parts.append(rod(place(np.full(40, s)+.05*np.sin(d*.9+i), .05*np.sin(d*1.3+i*2.), d), .205+.02*np.sin(i*7.), r.random(), 10, False, (1, .2, 0)))
    for j in range(2):
        for k in range(3): st = st0+L*.42+j*7.+k*2.4; ph = (st/D-.5-k-j)/3; o = .10+.36*np.cos(TAU*ph)+.06*np.cos(2*TAU*ph); z = .98+j*.56+.18*np.sin(TAU*ph); parts.append(rod(place(st, o, z+.02*np.sin(st*1.7+k)),   .158+.016*np.sin(st*.21+k*2+j), r.random(), 10, False))
    for j in range(13): st = st0+L*(.38+.24*r.random()); a = math.pi*(st/D-.5)+math.pi*j; c = np.cos(a); o = .375*np.sign(c)*np.abs(c)**.75; w = np.interp(st % L, np.linspace(0, L, 24), r.normal(0, .035, 24)); parts.append(rod(place(st, o, 2.12+j*.345+w), .158+.030*np.sin(st*TAU/L*2+r.uniform(0, 6))+.004*np.sin(st*3.1), r.random(), 10, False))
    # the rolled border: every stake is laid down along the rim in a pair, over the top and away inside
    NP = 76; E = L/NP; LP = E*4.; R1 = .40
    for i in range(NP):
        for k in (0, 1):
            l = LP*r.uniform(1.10, 1.22); q = np.linspace(0, 1, 60); s = i*E+q*l; a = -2.05-TAU*q*l/LP+k*.72+.05*np.sin(q*9+i); ra = R1*np.minimum(1, .45+q*5)*np.minimum(1, .45+(1-q)*5)+.03*np.sin(q*11+i*1.7+k*2); pr = at(P, s); nr = at(N, s); o = ra*np.cos(a); z = ra*np.sin(a); C = np.stack([pr[:, 0]+nr[:, 0]*o, pr[:, 1]+nr[:, 1]*o, rimz(pr[:, 1])-.62+.5+z], -1); parts.append(rod(C, (.158+.016*r.normal())*(1-.24*q), r.random(), 14))
    st = np.arange(0, L+.2, .2); p, nr = at(P, st), at(N, st); parts.append(rod(np.stack([p[:, 0], p[:, 1], rimz(p[:, 1])-.12], -1), .27, .93, 10, False))      # what the border is laid round: no light comes through
    for i in range(70):                                                         # splinters
        s0 = r.normal(0, 13); a0 = r.uniform(.1, 2.6); l = r.uniform(.25, .9); q = np.linspace(0, 1, 8); s = s0+q*l; pr, nr = at(P, s), at(N, s); lift = (.565+.13*q**2*r.random()); a = a0-q*l*.9; parts.append(rod(np.stack([pr[:, 0]+nr[:, 0]*lift*np.cos(a), pr[:, 1]+nr[:, 1]*lift*np.cos(a), rimz(pr[:, 1])-.12+lift*np.sin(a)], -1), np.linspace(.010, .003, 8), .2, 4, False))
    V = np.vstack([p[0] for p in parts]); o = np.r_[0, np.cumsum([len(p[0]) for p in parts])]; F = np.vstack([p[1]+k for p, k in zip(parts, o)]); return mesh('basket', V, F, M_willow(), True, None, np.vstack([p[2] for p in parts]), dict(tone=('FLOAT', np.concatenate([p[3] for p in parts])), cut=('FLOAT', np.concatenate([p[4] for p in parts]))))

# ------------------------------------------------------------------ the towels
def ground(x, y):
    """what the good towels lie on: more washing. Dot has pressed itself a nest; round it the cloth stands up against its belly, and at the willow it tucks down"""
    r = np.hypot(x, y); rho = np.hypot(x/(BASK['ax']-.55), (y-BASK['cy'])/(BASK['by']-.55)); return -2.6*sm(.90, .985, rho)*sm(9., 4., y)-1.07+.10*np.sin(x*.31+1.)*np.cos(y*.27)+.10*np.sin(np.arctan2(y, x)*5+1.)*sm(4.5, 7, r)+.98*sm(4.3, 6.7, r)*(1-.30*sm(8, 13, r))-.34*np.maximum(0, y-16.5)-.02*np.maximum(0, np.abs(x)-10)**2
def seen(P, room=1.3):
    """is it in the picture, from anywhere the camera may stand?"""
    k = np.zeros(len(P), bool)
    for az in (-107., -99., -90.):
        a, e = math.radians(az), math.radians(EL); f = -np.array([math.cos(e)*math.cos(a), math.cos(e)*math.sin(a), math.sin(e)]); x = np.array([-math.sin(a), math.cos(a), 0]); y = np.cross(x, f); q = P-(np.array([0, 0, 3.35])-27*f); d = q@f; k |= (d > 4) & (np.abs(q@x) < .36*d+room) & (np.abs(q@y) < .2025*d+room)
    return k & (P[:, 1] < 27)
TH = .45                                                                       # one layer of terry, loops pressed a little
def in_basket(p, wall=1.0):
    """the willow wall pushes the washing back in"""
    B = BASK; ax, by, n = B['ax']-wall, B['by']-wall, B['n']; x, y = p[:, 0]/ax, (p[:, 1]-B['cy'])/by; r = (np.abs(x)**n+np.abs(y)**n)**(1/n); k = r > 1; p[k, 0] = x[k]/r[k]*ax; p[k, 1] = B['cy']+y[k]/r[k]*by; return p
def iron(p, ph):
    """somebody folded it and ran a hand over it"""
    if ph < .55: p[:, 2] = np.minimum(p[:, 2], ground(p[:, 0], p[:, 1])+1.62*TH+.10+2*(1-ss(.0, .30, ph)))
    return p
def dot_foot(p, ph):
    """Dot being set down: its foot comes from above and presses a hollow"""
    z = 1.6*(1-ss(.35, .70, ph)); r = np.hypot(p[:, 0], p[:, 1]); d = .5*TH-.06; k = (r < 4.0+d) & (p[:, 2] > z-d) & (p[:, 2] < z+2); e = np.minimum(1, (4.0+d-r[k])/.7); p[k, 2] -= (p[k, 2]-(z-d))*np.minimum(1, e); return p
def belly(p, ph):
    """the body overhangs its foot, leans to the camera and rocks when he brakes: the cloth lies against it, never in it"""
    if ph < .5: return p
    r = np.hypot(p[:, 0], p[:, 1])+1e-9; c, s_ = p[:, 0]/r, p[:, 1]/r; tilt = .205*np.maximum(0, c*math.cos(math.radians(AZ))+s_*math.sin(math.radians(AZ)))+.10*np.abs(c); top = np.interp(r, [4.10, 4.32, 4.60, 4.98, 5.20], [.74, .80, 1.0, 1.5, 2.3])+.36-r*tilt-.27
    k = (r < 5.2) & (p[:, 2] > top); p[k, 2] = top[k]; k = (r >= 5.2) & (r < 5.42) & (p[:, 2] > np.interp(5.2, [0, 9], [0, 0])+2.0-5.2*tilt); p[k, 0] *= 5.42/r[k]; p[k, 1] *= 5.42/r[k]; return p
def sheet_A():
    """slate blue, folded once. Its hem and woven border cross the corner nearest to us, on the left; the fold is on the right. The near edge follows the willow"""
    LU, st = 20.4, .42; pa = fold([-11.0, 10.4, -7.3], .95, .75); nv = int(np.hypot(*np.diff(pa, axis=0).T).sum()/st); pa, LV = resample(pa, n=nv); nu = int(LU/st)+1; u = np.linspace(0, 1, nu)[:, None]; th = math.radians(12); L = np.linspace(0, LV, nv)[None]; c, s_ = math.cos(th), math.sin(th)
    t = np.linspace(-8, 6, 400)[:, None]; x, y = pa[:, 0][None]*c-t*s_, pa[:, 0][None]*s_+t*c; ok = np.hypot(x/(BASK['ax']-.55), (y-BASK['cy'])/(BASK['by']-.55)) < .972; t0 = np.maximum(-5.9, t[np.argmax(ok, 0), 0]); y = t0[None]+(14.8-t0[None])*u; q = pa[:, 0][None]+.30*np.sin(u*LU*.30+1)*np.linspace(0, 1, nv)[None]
    z = pa[:, 1][None]+.20*np.sin(q*.48+y*.23)+.14*np.sin(y*.62-q*.2+2)+.10*np.sin(L*.9+y*.35); return dict(P=np.stack([q*c-y*s_, q*s_+y*c, z], -1), LU=LU*1.012, LV=LV*1.02, flat=np.stack([y*1.012, np.broadcast_to(L*1.02, y.shape)], -1))
def layered(p0, al, W, ends, gap, base, z0, seed, st=.20, wob=.30, warp=.10):
    """Washing that somebody folded: fold()'s cross-section swept along `al`, every fold a little out of line with the one below.
    p0: left end of the front edge; ends: distances back from that edge; base(x, y): the height it lies on"""
    pa = fold(ends, gap, 0., step=.10); nv = int(np.hypot(*np.diff(pa, axis=0).T).sum()/st); pa, LV = resample(pa, n=nv); nu = int(W/st)+1; al = np.array(al, float); al /= np.linalg.norm(al); bk = np.array([-al[1], al[0]]); f = np.random.default_rng(seed).uniform(0, TAU, 8); u = np.linspace(0, W, nu)[:, None]; a, z = pa[:, 0][None], pa[:, 1][None]; k = z/gap; top = max(1., pa[:, 1].max()/gap)
    A = a+wob*np.exp(-np.maximum(a, 0)/3.)*(.62*np.sin(u*.31+f[0]+k*1.7)+.28*np.sin(u*.83+f[1]+k*2.9)+.10*np.sin(u*1.9+f[2]+k)); U = u+.22*np.sin(a*.42+f[3]+k*.8); x, y = [p0[i]+al[i]*U+bk[i]*A for i in (0, 1)]
    Z = z*(1+.05*np.sin(u*.27+f[4]))+warp*(np.sin(u*.41+a*.23+f[5])+.5*np.sin(u*.95-a*.4+f[6]))+.35*warp*np.sin(u*1.25+k*2.1+a*.6+f[7])*np.minimum(k, 1)-.05*k*np.exp(-np.maximum(a, 0)/1.5)*(k/top)
    return dict(P=np.stack([x, y, base(x, y)+z0+Z], -1), LU=W*1.004, LV=LV*1.004)
def on_A(x, y): return -.40+.10*np.sin(x*.31+1.)*np.cos(y*.27)-.34*np.maximum(0, y-16.5)+1.02
def sheet_B(): return layered((-13.0, .55), (.90, .455), 18.5, [10.5, 0, 10.6, .35, 10.4, 1.55], .68, on_A, .02, 3, wob=.34)                   # cream, folded in three: two round folds and a hem look at us; the right end is behind Dot
def sheet_D(): return layered((4.9, 6.3), (.985, -.17), 9.4, [9.0, .1, 9.1, -.05, 8.9, .2, 9.0], .24, on_A, 1.02, 8, st=.15, wob=.22, warp=.07)      # a striped tea towel
def sheet_E(): return layered((4.6, 5.7), (.975, -.22), 10., [10., .1, 10.2], .38, on_A, .28, 5, st=.16, wob=.30, warp=.08)         # under it, a pillowcase
def rests(s): P = s['P']; return s['LU']/(P.shape[0]-1), s['LV']/(P.shape[1]-1)
def sim_A(): a = sheet_A(); return settle(a['P'], *rests(a), ground, lambda p: in_basket(p, .55), (iron, dot_foot, belly), None, 300, TH, bend=.035, flat=a['flat'])
def towels():
    out = []; H = coll('looplib', hidden=True); PA = baked('hall_A8', sim_A); a, b = sheet_A(), sheet_B(); SA, SB = Surf(PA, a['LU'], a['LV']), Surf(b['P'], b['LU'], b['LV'], 2)
    # ground weave, loops, hem, border
    for nm, sf, col, brd in (('A', SA, (.125, .185, .245), (.165, .235, .300)), ('B', SB, (.72, .665, .565), (.76, .70, .60))):
        flat = M_flat('ground'+nm, tuple(q*.62 for q in col)); hemm = M_flat('hem'+nm, tuple(q*.92 for q in col), .062); bm_ = M_flat('border'+nm, brd, .050, .10, .40, .55); lp = loop_shapes('loop'+nm, M_terry('terry'+nm, col), 7, .20, 3, H); b = mesh('sheet'+nm, sf.P.reshape(-1, 3), grid_faces(sf.nu, sf.nv), flat, True, None, np.stack(np.meshgrid(np.linspace(0, sf.LU, sf.nu), np.linspace(0, sf.LV, sf.nv), indexing='ij'), -1).reshape(-1, 2)); q = b.modifiers.new('s', 'SOLIDIFY'); q.thickness = .10; q.offset = 0; out.append(b); L_ = sf.LV
        hem, b0, b1 = .95, 1.62, 4.35; skip = lambda u, v, sd, L_=L_, sf=sf: (v > L_-hem) | (v < hem) | ((v > L_-b1) & (v < L_-b0)) | (u < .42) | (u > sf.LU-.42); out += pile('pile'+nm, sf, lp, skip, seen, dict(A=5, B=8)[nm], lay=dict(A=(.1, -.35), B=(0, .3))[nm])
        def woven(u, v, L_=L_):
            w = L_-b0-v; W_ = b1-b0; e = np.minimum(w, W_-w); rib = np.abs(np.sin(math.pi*w/.115))*.030; mid = np.clip((e-.72)/.06, 0, 1); a, b_ = np.sin(math.pi*(u/.42+w/.42)), np.sin(math.pi*(u/.42-w/.42)); dia = (np.clip(np.abs(a*b_)*1.7, 0, 1))*.052+.010*np.abs(np.sin(math.pi*u/.075)); cord = .055*np.exp(-((e-.60)/.075)**2)+.06*np.exp(-((e-.05)/.06)**2); return rib*(1-mid)+dia*mid+cord
        def hemh(u, v, L_=L_): w = L_-v; return .085+.030*np.sin(u*2.1+np.sin(u*.7)*2)*np.clip((w-.3)/.5, 0, 1)-.055*np.exp(-((w-.80)/.035)**2)-.12*np.clip(1-w/.09, 0, 1)**2+.006*np.abs(np.sin(math.pi*u/.075))
        for sd in (1, -1): out.append(ribbon(f'border{nm}{sd}', sf, L_-b1, L_-b0, woven, bm_, sd)); out.append(ribbon(f'hem{nm}{sd}', sf, L_-hem, L_, hemh, hemm, sd, skirt=False)); out.append(stitches(f'st{nm}{sd}', sf, L_-.80, sd, M_flat('thread'+nm, tuple(min(1, q*1.25+.02) for q in brd), .02), .125, .3, sf.LU-.3, seed=sd+3))
        for u in (.0, sf.LU):                                                     # selvedges
            v = np.linspace(0, L_, int(L_/.12)); t = tube(sf.at(np.full(len(v), u), v), .105+.012*np.sin(v*9), 8); out.append(mesh('selv', t[0], t[1], hemm, True, None, t[2])); i = .20 if u == 0 else sf.LU-.20
            for sd in (1, -1): V_, U_ = np.meshgrid(v, np.linspace(i-.24, i+.24, 7), indexing='ij'); h = .07+.03*np.cos((U_-i)/.24*1.4)+.010*np.abs(np.sin(V_*math.pi/.09)); f = grid_faces(len(v), 7); out.append(mesh('selvf', sf.at(U_, V_, sd*h).reshape(-1, 3), f if sd < 0 else f[:, ::-1], hemm, True, None, np.stack([U_, V_], -1).reshape(-1, 2)))
    # C: whatever else is in there: a grey terry sheet underneath, a striped tea towel thrown in at the far right
    X, Y = np.meshgrid(np.linspace(-14, 14, 80), np.linspace(-7, 27.4, 96), indexing='ij'); XY = in_basket(np.stack([X.ravel(), Y.ravel()], -1), .4); X, Y = XY[:, 0].reshape(X.shape), XY[:, 1].reshape(X.shape); Z = ground(X, Y)-.32+.35*np.sin(X*.5+Y*.23)*np.clip((Y-10)/8, 0, 1); sc = Surf(np.stack([X, Y, Z], -1), 28., 34.4, 2); g = M_flat('groundC', (.30, .27, .235)); out.append(mesh('sheetC', sc.P.reshape(-1, 3), grid_faces(sc.nu, sc.nv), g, True, None, sc.P[..., :2].reshape(-1, 2))); out += pile('pileC', sc, loop_shapes('loopC', M_terry('terryC', (.50, .455, .39)), 5, .20, 9, H), lambda u, v, sd: u < 0, seen, 11, (.15, .135), sides=(1,))
    for nm, d, m in (('tea', sheet_D(), M_cloth('tea', (.47, .43, .35), .075, ((.085, .125, .165), .36, 2.9))), ('slip', sheet_E(), M_cloth('slip', (.40, .425, .43), .05, None))):
        sd_ = Surf(d['P'], d['LU'], d['LV'], 2); u, v = np.meshgrid(np.linspace(0, sd_.LU, sd_.nu)+60, np.linspace(0, sd_.LV, sd_.nv)+60, indexing='ij'); ob = mesh(nm, sd_.P.reshape(-1, 3), grid_faces(sd_.nu, sd_.nv), m, True, None, np.stack([v, u], -1).reshape(-1, 2)); q = ob.modifiers.new('s', 'SOLIDIFY'); q.thickness = .07 if nm == 'tea' else .10; q.offset = 0; out.append(ob)
        for e in (.06, sd_.LU-.06): v = np.linspace(0, sd_.LV, int(sd_.LV/.10)); t = tube(sd_.at(np.full(len(v), e), v), .075+.012*np.sin(v*7), 8); out.append(mesh(nm+'edge', t[0], t[1], m, True, None, t[2]+60))      # rolled edges: the ends of the stack
    return out, SA, SB

# ------------------------------------------------------------------ the hallway: X runs along it, S.hall slides it
DOORS = dict(dim=(8., 74.), stop=(584., 650.)); SHUT = (250., 308.); WINDOWS = ((128., 192.), (448., 512.), (760., 824.))
LAMP = 372.
SUNNY = [(-146., 56.), (-70., 58.), (4., 56.), (80., 58.), (155., 56.), (231., 58.), (307., 56.), (383., 58.), (452., 50.), (500.5, 50.), (544.4, 36.), (600., 66.), (688., 58.), (764., 56.)]
WT = 6.                                                                        # how thick the wall is that the sun comes through
def box(n, a, b, mat, r=0.): a, b = np.minimum(a, b), np.maximum(a, b); return rbox(n, tuple(b-a), r, mat, None, 3 if r else 1, tuple((a+b)/2))
def pierced(n, holes, y0, y1, lo, hi, mat):
    x = lo
    for a, b, z0, z1 in sorted(holes):
        box(n, (x, y0, FLOOR), (a, y1, CEIL), mat); box(n, (a, y0, z1), (b, y1, CEIL), mat); x = b
        if z0 > FLOOR: box(n, (a, y0, FLOOR), (b, y1, z0), mat)
    box(n, (x, y0, FLOOR), (hi, y1, CEIL), mat)
def sheer(x0, x1, y, z0, z1, mat, seed):
    r = np.random.default_rng(seed); n = 260; x = np.linspace(0, 1, n); z = np.linspace(0, 1, 24); X, Z = np.meshgrid(x, z, indexing='ij'); ph = np.cumsum(1+.5*np.interp(x, np.linspace(0, 1, 9), r.normal(0, 1, 9)))/n*TAU*8; D = 1.7*np.sin(ph)[:, None]*(1.15-.35*Z)+.6*np.sin(ph*2.3+1)[:, None]*(1-Z); return mesh('sheer', np.stack([x0+(x1-x0)*X+.5*D, y+D, z0+(z1-z0)*Z], -1).reshape(-1, 3), grid_faces(n, 24), mat, True, None, np.stack([X*(x1-x0)*1.8, Z*(z1-z0)], -1).reshape(-1, 2))
def coat(x, y, top, col, w=19., h=88., seed=0, scarf=None):
    """wool, hanging from a hook: a body with deep folds, the front edge lying open over the lining, two sleeves with cuffs, a pocket, buttons"""
    r = np.random.default_rng(seed); m = Mat('wool', rough=.95, sheen=.5, spec=.1); o = m.coord('Object'); m.to('base', m.mix(m.noise(o, .5, 5, .7), col, tuple(q*.55 for q in col))).to('Normal', m.bump(m.noise(o, 3., 4, .7), .5, .1)); n, k = 160, 60; a = np.linspace(0, TAU, n, endpoint=False); t = np.linspace(0, 1, k); A, T = np.meshgrid(a, t, indexing='ij'); f = np.sin(A*7+r.uniform(0, 6)+T*1.5)*.13+np.sin(A*11+1.+T*2)*.07; R = np.clip(T*7, .12, 1)**.5*(.72+.36*T)*(1+f*np.clip(T*2, 0, 1)); mesh('coat', np.stack([x+w*R*np.cos(A), y-6+7*R*np.sin(A), top-h*T], -1).reshape(-1, 3), grid_faces(n, k, True), m.m)
    for q0, sg in ((-1.12, 1), (-1.95, -1)):                                      # the two front edges, turned back a little: a lighter lapel line all the way down
        t_ = np.linspace(.04, .97, 40); ang = q0+.06*np.sin(t_*9); R_ = (.72+.36*t_)*1.07; c = np.stack([x+w*R_*np.cos(ang), y-6+7.6*R_*np.sin(ang), top-h*t_], -1); w_ = np.stack([c, c+np.stack([sg*(6.5-4.5*t_), -1.6+0*t_, 0*t_], -1)], 1); mesh('lapel', w_.reshape(-1, 3), grid_faces(40, 2), m.m)
    for z in (-24, -38, -52): cyl('button', 1.3, .6, M_black('btn', .3, (.05, .04, .035)), None, (x+w*.24, y-14.6, top+z), .2, 20, (math.pi/2, 0, 0))
    box('flap', (x-w*.80, y-13.6, top-58), (x-w*.25, y-12.2, top-53), m.m, .6)
    for s in (-1, 1): q = tube(catmull([(x+s*w*.62, y-6, top-7), (x+s*w*.98, y-8, top-26), (x+s*w*1.02, y-10, top-44), (x+s*w*.94, y-12, top-62)], 14), 4.9+.6*np.sin(np.arange(43)*.8+s)+.4*np.sin(np.arange(43)*1.9), 24); mesh('sleeve', q[0], q[1], m.m); q = tube([(x+s*w*.95, y-11.8, top-59), (x+s*w*.94, y-12, top-63.5)], 5.6, 24); mesh('cuff', q[0], q[1], m.m)
    if scarf: q = catmull([(x-7, y-15, top-58), (x-6, y-16, top-20), (x-3, y-11, top-2), (x+3, y-11, top-1), (x+6, y-16, top-24), (x+8, y-15, top-46)], 14); V, F, U = tube(q, 1., 14, up=(0, 0, 1)); V = V.reshape(-1, 14, 3); V = q[:, None]+(V-q[:, None])*np.array([3.4, 1.5, 1.6]); mesh('scarf', V.reshape(-1, 3), F, Mat('scarf', base=scarf, rough=.95, sheen=.4).m)
def sunlit(x, n=9, full=False):
    """how much of the front of Dot the sun reaches when he stands at x: rays from the belly back through the openings and past their bars"""
    a = np.radians(np.linspace(AZ-42, AZ+42, n)); z = np.linspace(1.6, 4.0, 5); A_, Z = np.meshgrid(a, z); p = np.stack([5.1*np.cos(A_), 5.1*np.sin(A_), Z], -1).reshape(-1, 3); q = math.radians(SUN_AZ); d = np.array([math.cos(q), math.sin(q), math.tan(math.radians(SUN_EL))]); ok = np.zeros(len(p), bool)
    at = lambda y: (p[:, 0]+x+d[0]*(y-p[:, 1])/d[1], p[:, 2]-HZ+d[2]*(y-p[:, 1])/d[1])
    (xa, za), (xb, zb), (xm, zm) = at(NEAR), at(NEAR-WT), at(NEAR-3.6); face = np.cos(A_).ravel()*d[0]+np.sin(A_).ravel()*d[1] > 0
    for c, w in SUNNY: ok |= (np.abs(xa-c) < w/2-1) & (np.abs(xb-c) < w/2-1) & (np.abs(xm-c) > 2.0) & (np.abs((zm+30) % 38-19) < 17.)
    ok &= face; return ok.reshape(A_.shape) if full else float(ok[face].mean())
class Views(dict):
    """asking for a view first walks the set there"""
    def put(s, name, t, v): s[name] = v; s.when[name] = t
    def __getitem__(s, n): v = dict(dict.__getitem__(s, n)); dx, dz, ro = s.owner.show(s.when[n]); v['tgt'] = tuple(np.array(v['tgt'])+[.8*dx, 0, .8*dz]); v['roll'] = v['roll']+.8*ro; return v

PATCH, ROOM, WASH, SIDE = 60000., 100000., 150000., 4600.
GARDEN = """
y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None]; sky = np.stack([.80-.10*y+0*x, .88-.06*y+0*x, .97-.02*y+0*x], -1); a = np.clip(sky, 0, 1)
def blob(cx, cy, rx, ry, col, soft): global a; q = ((x-cx)/rx)**2+((y-cy)/ry)**2; k = np.clip((1-q)/soft, 0, 1)[..., None]; a = a*(1-k)+np.array(col)*k
q = np.random.default_rng(5)
for i in range(60): blob(q.random()*1.1-.05, .62+.30*q.random()*q.random(), .05+.10*q.random(), .04+.07*q.random(), (.20+.16*q.random(), .30+.18*q.random(), .14+.08*q.random()), .5)
blob(.72, .50, .30, .24, (.34, .45, .24), .8); blob(.12, .60, .22, .30, (.27, .37, .21), .8)
for i in range(26): blob(q.random(), .80+.2*q.random(), .10, .05, (.38+.1*q.random(), .46+.1*q.random(), .24), .7)
im.paste(Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)))
"""
SPP, THR, RAW = 144, .012, .33
class Hall:
    def __init__(s, state='ride'):
        dark_room((.0035, .0034, .0036)); s.ev = .35; s.state = state; s.walk = walk; s.hall = empty('hall'); s.carry = empty('carry'); s._hall(); s._basket(); s.sway = sway_table(walk); s.views = Views(); s.views.owner = s; s.views.when = {}; T = (0, 0, 3.10); H = dict(lens=50, dist=27., az=AZ, el=EL, tgt=T, fstop=4.5, focus=(4.75*math.cos(math.radians(AZ)), 4.75*math.sin(math.radians(AZ)), 3.4))
        for n, t in (('start', 0.), ('ride1', .92), ('coat', 1.33), ('ride2', 2.24), ('lamp', 2.36), ('ride3', 3.03), ('brake', 3.74), ('stop', 4.6), ('go', 5.95)): s.views.put(n, t, view(**H))
        s.views.put('azl', 1.33, view(**{**H, 'az': -106., 'el': 21.})); s.views.put('azr', 4.6, view(**{**H, 'az': -92., 'el': 17.}))          # how far the camera may stray
        s.views.put('stop_f2', 4.6, view(**{**H, 'fstop': 2.}))
        s.views.put('check', 4.6, view(**{**H, 'fstop': 32.}))          # everything sharp: only to inspect the near things
        s.show(4.6); s._finish()
    def _finish(s):
        """Final frames only (full size, 30 samples or more): the shaded knit is small, soft contrast, which a denoiser smears when it is starved. So: enough samples, and a third of the undenoised picture mixed back over everything near"""
        sc = bpy.context.scene; c = sc.cycles
        if sc.render.resolution_percentage < 90 or c.samples < 30: return
        c.samples, c.adaptive_threshold, c.adaptive_min_samples = SPP, THR, 48
        try:
            v = sc.view_layers[0]; v.cycles.denoising_store_passes = True; v.use_pass_z = True; t = bpy.data.node_groups.new('grain', 'CompositorNodeTree'); t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); N, L = t.nodes, t.links; r = N.new('CompositorNodeRLayers'); o = N.new('NodeGroupOutput'); q = N.new('ShaderNodeMath'); q.operation = 'LESS_THAN'; q.inputs[1].default_value = 44.; f = N.new('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = RAW; m = N.new('ShaderNodeMix'); m.data_type = 'RGBA'
            L.new(r.outputs['Depth'], q.inputs[0]); L.new(q.outputs[0], f.inputs[0]); L.new(f.outputs[0], m.inputs[0]); L.new(r.outputs['Image'], m.inputs[6]); L.new(r.outputs['Noisy Image'], m.inputs[7]); L.new(m.outputs[2], o.inputs[0]); sc.compositing_node_group = t; sc.render.use_compositing = True
        except Exception as e: print('NO GRAIN MIX:', repr(e), flush=True)
    # -------------------------------------------------------------- near
    def _basket(s):
        before = set(bpy.context.scene.objects); s.dot = dot('stone', lift=.42, lean=.21, level=2.4); s._ring(); s.basket = basket(); s.cloths, s.SA, s.SB = towels(); s._bits(); s.side = area('side', (45*math.cos(math.radians(-157)), 45*math.sin(math.radians(-157)), 11.5), (0, 0, 2.6), (30, 60), SIDE, (.86, .93, 1.)); s.side.visible_glossy = False; [setattr(o, 'parent', s.carry) for o in set(bpy.context.scene.objects)-before if o.parent is None]
    def _ring(s):
        """the diffuser of this Dot: brighter along its middle, softer to the edges, and a thin smooth seat round it so that the stitches do not bite into the light"""
        t = s.dot.ringm.node_tree
        for n in t.nodes:
            if n.type == 'BSDF_PRINCIPLED': n.inputs['Base Color'].default_value = (.50, .46, .41, 1)
            if n.type != 'MATH': continue
            v = [i.default_value for i in n.inputs]
            if n.operation == 'MULTIPLY_ADD' and abs(v[1]-.80) < 1e-4 and abs(v[2]-.20) < 1e-4: n.inputs[1].default_value, n.inputs[2].default_value = .76, .09
            if n.operation == 'POWER' and abs(v[1]-.85) < 1e-4: n.inputs[1].default_value = 1.35
        m = Mat('seat', base=(.44, .405, .36), rough=.55, spec=.3); a = np.linspace(0, TAU, 14); o = lathe('seat', [(4.468+.020*math.cos(q), 4.128+.024*math.sin(q)) for q in a], m.m, 512, s.dot.c); o.parent = s.dot.off
    def _bits(s):
        """lint, a loose thread at the hem"""
        r = np.random.default_rng(21); parts = []
        for i in range(34): u, v = r.uniform(2, 20), r.uniform(s.SA.LV-19, s.SA.LV-1); p = s.SA.at(u, v, s.SA.up*.31); a = r.uniform(0, TAU); l = r.uniform(.3, 1.1); q = np.linspace(0, 1, 9); d = np.array([math.cos(a), math.sin(a), 0]); e = np.array([-d[1], d[0], 0]); parts.append(tube(p+np.outer(q-.5, d)*l+np.outer(np.sin(q*r.uniform(3, 8)), e)*.12+np.outer(np.sin(q*5+a)*.03, [0, 0, 1]), .0035, 4))
        V, F, U = join(parts); mesh('lint', V, F, Mat('lint', base=(.75, .72, .66), rough=.9).m)
        L = s.SA.LV; p0 = s.SA.at(3.4, L-.05, 0.); q = catmull([p0, p0+[-.35, -.1, .10], p0+[-.75, .25, -.05], p0+[-1.0, .0, -.18], p0+[-1.5, -.35, -.20], p0+[-1.75, .1, -.22]], 10); t = tube(q, .022, 6); mesh('thread', t[0], t[1], M_flat('thr', (.17, .24, .31), .02))
    # -------------------------------------------------------------- far
    def _hall(s):
        before = set(bpy.context.scene.objects); wall = M_wall('hallwall', (.215, .235, .215)); trim = M_paint('trim', (.74, .715, .665), .38); flr = M_timber('hallfloor', (.36, .21, .115), (.12, .058, .028), 12., 0, .45, .30); ceil = M_wall('ceil', (.72, .70, .66)); dark = M_timber('darkoak', (.115, .060, .032), (.035, .017, .010), 14., 0, .45, .34); brass = M_metal('brass', (.62, .42, .18), .28, .1); lo, hi = -420., 1180.
        box('floor', (lo, NEAR-10, FLOOR-3), (hi, WALL+14, FLOOR), flr); box('ceil', (lo, NEAR-10, CEIL), (hi, WALL+14, CEIL+4), ceil); [box('end', (x, NEAR-10, FLOOR), (x+4, WALL+14, CEIL), wall) for x in (lo-4, hi)]
        pierced('wall', [(a, b, FLOOR, 104.) for a, b in DOORS.values()]+[(*SHUT, FLOOR, 104.)]+[(a, b, -22., 112.) for a, b in WINDOWS], WALL, WALL+12, lo, hi, wall)
        pierced('sunwall', [(c-w/2, c+w/2, -30., 72. if 400 < c < 502 else 122.) for c, w in SUNNY], NEAR-WT, NEAR, lo, hi, wall)
        # white woodwork: casings, a panelled dado with a rail, muntins
        holes = sorted([*DOORS.values(), SHUT]+[(a, b) for a, b in WINDOWS])
        for a, b in holes:
            z0 = -26. if (a, b) in WINDOWS else FLOOR; [box('casing', (x0, WALL-2.2, z0), (x0+7.5, WALL+1, 112. if z0 == FLOOR else 120.), trim, .5) for x0 in (a-7.5, b)]; box('head', (a-9, WALL-2.8, 104. if z0 == FLOOR else 112.), (b+9, WALL+1, 114. if z0 == FLOOR else 122.), trim, .6)
            if z0 != FLOOR: box('sill', (a-10, WALL-7, -26.), (b+10, WALL+4, -22.5), trim, .7)
        x = lo
        for a, b in holes+[(hi+8, hi+9)]:
            if a-8-x > 3: box('dado', (x, WALL-1.6, FLOOR), (a-7.6, WALL+1, -40.), trim, .2); box('rail', (x, WALL-4.2, -41.), (a-7.6, WALL+1, -36.6), trim, .8); n = max(1, int((a-8-x)/34)); [box('panel', (x+3+(a-11-x)*i/n, WALL-2.6, -86), (x+3+(a-11-x)*(i+1)/n-5, WALL-1, -48), trim, .8) for i in range(n)]
            x = b+7.6
        for c, w in SUNNY:
            for q in np.linspace(c-w/2, c+w/2, 3): box('mun', (q-1.4, NEAR-5, -30), (q+1.4, NEAR-2.2, 122), trim, .3)
            for q in np.linspace(-30, 122, 5): box('mun', (c-w/2, NEAR-5, q-1.3), (c+w/2, NEAR-2.2, q+1.3), trim, .3)
            window_glow((c, NEAR-1, 46), (w-4, 146), (c, 0, 30), 11500, (.80, .89, 1.))
        s.sun = sun(SUN_AZ, SUN_EL, SUN_E, (1., .845, .64), .0093)
        # windows with sheers: the sky is behind them, their light falls into the hall
        cl = Mat('sheer', rough=.9, spec=.1, base=(.84, .82, .78)); t = cl.n('ShaderNodeBsdfTranslucent', {'Color': (.90, .885, .85, 1)}); g = cl.n('ShaderNodeBsdfTransparent', {'Color': (1, 1, 1, 1)}); m1 = cl.n('ShaderNodeMixShader', {0: .68, 1: cl.b.outputs[0], 2: t.outputs[0]}); m2 = cl.n('ShaderNodeMixShader', {0: .28, 1: m1.outputs[0], 2: g.outputs[0]}); cl.t.links.new(m2.outputs[0], cl.o.inputs[0])
        sky = emission('outside', (.80, .90, 1.), 2.6); gar = emission('garden', (.33, .42, .20), .9)
        for i, (a, b) in enumerate(WINDOWS):
            sheer(a-2, a+(b-a)*.47, WALL+1, -23, 110, cl.m, i); sheer(a+(b-a)*.53, b+2, WALL+1, -23, 110, cl.m, i+20); box('sky', (a-14, WALL+42, 2), (b+14, WALL+43, 170), sky); box('garden', (a-14, WALL+40, -70), (b+14, WALL+41, 6), gar); [box('mv', (q-1.6, WALL+7, -22), (q+1.6, WALL+10, 112), trim, .3) for q in np.linspace(a, b, 3)]; [box('mh', (a, WALL+7, q-1.5), (b, WALL+10, q+1.5), trim, .3) for q in np.linspace(-22, 112, 4)]
            window_glow(((a+b)/2, WALL+14, 45), (b-a, 130), ((a+b)/2, 0, 20), 21000, (.86, .93, 1.)); window_glow(((a+b)/2, WALL-3, 42), (b-a-6, 120), ((a+b)/2, 0, 0), 17000, (.90, .95, 1.))
        s._doors(trim, wall, flr, ceil, dark, brass); s._things(trim, dark, brass)
        [setattr(o, 'parent', s.hall) for o in set(bpy.context.scene.objects)-before if o.parent is None and o is not s.sun and o is not s.hall]
    def _doors(s, trim, wall, flr, ceil, dark, brass):
        def room_(a, b, depth, wm, lo, hi): box('rf', (lo, WALL+12, FLOOR-3), (hi, WALL+depth, FLOOR), flr); box('rc', (lo, WALL+12, CEIL), (hi, WALL+depth, CEIL+3), ceil); box('rb', (lo, WALL+depth, FLOOR), (hi, WALL+depth+3, CEIL), wm); box('rl', (lo-3, WALL+12, FLOOR), (lo, WALL+depth, CEIL), wm); box('rr', (hi, WALL+12, FLOOR), (hi+3, WALL+depth, CEIL), wm)
        # the dim bedroom: a bed end, a night table, one window far back with the garden in it and its curtain half drawn
        a, b = DOORS['dim']; blue = M_wall('blueroom', (.235, .27, .295)); room_(a, b, 140, blue, a-45, b+38); box('bed', (a-40, WALL+60, -100), (b-26, WALL+136, -40), M_flat('quilt', (.42, .36, .30), .3), 6.); box('pil', (a-6, WALL+112, -42), (b-30, WALL+134, -28), M_flat('pillow', (.62, .60, .56), .3), 5.5); box('chest', (b-24, WALL+108, -100), (b+2, WALL+138, -46), dark, .6)
        g = Mat('garden', base=(0, 0, 0), rough=1., spec=0.); g.to('emit', tex(g, picture('garden', 480, 640, GARDEN))).set('emit_s', 1.05); x0, x1, z0, z1 = b-9, b+33, -66., 40.; v = np.array([(x0, WALL+139, z0), (x1, WALL+139, z0), (x1, WALL+139, z1), (x0, WALL+139, z1)]); mesh('dimwin', v, np.array([[0, 1, 2, 3]]), g.m, False, None, np.array([(0, 0), (1, 0), (1, 1), (0, 1)]))
        for q in np.linspace(x0, x1, 3): box('wm', (q-1.5, WALL+135, z0), (q+1.5, WALL+139.5, z1), trim, .3)
        for q in np.linspace(z0, z1, 4): box('wm', (x0, WALL+135, q-1.5), (x1, WALL+139.5, q+1.5), trim, .3)
        box('wsill', (x0-4, WALL+130, z0-3), (x1+4, WALL+140, z0), trim, .5); sheer(x0-9, x0+15, WALL+131, z0-22, z1, M_cloth('drape', (.40, .37, .315), .2, None, .35), 41); window_glow(((x0+x1)/2, WALL+134, -5), (36, 90), (a+24, 0, -30), 9000)
        # the shut door
        a, b = SHUT; box('leaf', (a, WALL+3, FLOOR), (b, WALL+7, 104), trim, .2); [box('lp', (a+9, WALL+1.6, z0), (b-9, WALL+4, z1), trim, 1.) for z0, z1 in ((-88, -28), (-14, 92))]; k = lathe('knob', fillet([(0, 0), (2.6, 0), (2.6, .5), (1., .8), (1., 3.), (2.6, 4.), (2.9, 5.6), (1.6, 7.), (0, 7.2)], .3, 5), brass, 48); k.rotation_euler = (math.pi/2, 0, 0); k.location = (b-6.5, WALL+3, -2.)
        # the one at the stop: open, a warm empty room with low sun in it, and nothing else
        a, b = DOORS['stop']; D = 262.; x0, x1 = a-44, 745.; warm = M_wall('warmroom', (.70, .60, .46)); room_(a, b, D, warm, x0, x1); y1 = WALL+D
        box('skb', (x0, y1-1.8, FLOOR), (x1, y1, FLOOR+13), trim, .5); box('skr', (x1-1.8, WALL+13, FLOOR), (x1, y1, FLOOR+13), trim, .5); box('skb2', (x0, y1-2.6, FLOOR), (x1, y1, FLOOR+2), trim, .5); box('sock', (a+58, y1-.8, FLOOR+24), (a+66, y1, FLOOR+32), trim, .3)
        [box('jamb', (q-.8, WALL+.5, FLOOR), (q+.8, WALL+12.5, 104), trim, .2) for q in (a+.6, b-.6)]; d = box('leaf2', (0, 0, FLOOR), (62, 4, 104), trim, .3); q = math.radians(83); d.location = (a+1.5+31*math.cos(q), WALL+13+31*math.sin(q), (FLOOR+104)/2); d.rotation_euler = (0, 0, q)
        k = lathe('knob2', fillet([(0, 0), (2.4, 0), (2.4, .5), (.9, .8), (.9, 3.), (2.4, 4.), (2.7, 5.4), (1.5, 6.6), (0, 6.8)], .3, 5), brass, 40); k.rotation_euler = (0, math.pi/2, 0); k.location = (a+1.5+56*math.cos(q)+2.0, WALL+13+56*math.sin(q), -4.)
        gx, gy, gz = x0+30, WALL+130, 58.; c, q = math.cos(math.radians(40)), math.sin(math.radians(40)); e = math.tan(math.radians(28)); gob = lambda ya, yb, za, zb: box('gob', (gx-.5, ya, za), (gx+.5, yb, zb), trim)      # the sun through a window we never see: its panes lie aslant on the far wall and bend round the corner
        for ya, yb, za, zb in ((gy-90, gy-24, -40, CEIL), (gy+24, gy+90, -40, CEIL), (gy-24, gy+24, gz+34, CEIL), (gy-24, gy+24, -40, gz-34), (gy-1.6, gy+1.6, gz-34, gz+34), (gy-24, gy+24, gz-1.4, gz+1.4)): gob(ya, yb, za, zb)
        area('patch', (gx-14*c, gy-14*q, gz+14*e), (gx+100*c, gy+100*q, gz-100*e), (62, 90), PATCH, (1., .80, .52), math.radians(5))
        area('warmA', (x0+50, WALL+225, 60), (x1-10, y1-60, -50), (60, 60), ROOM, (1., .79, .54)); area('warmB', ((a+b)/2, WALL+20, 60), ((a+b)/2, 0, 0), (b-a-4, 150), 9000, (1., .78, .50))
        s.wash = area('wash', ((a+b)/2+8, WALL-60, 118), ((a+b)/2, WALL, -30), (130, 30), WASH, (1., .93, .84)); s.wash.visible_glossy = False      # what the pale ceiling throws back at the door frame
    def _things(s, trim, dark, brass):
        y = WALL
        def frame_(x, z, w, h, col, tilt=0.): box('fr', (x-w/2, y-2.4, z), (x+w/2, y-.2, z+h), dark if col else trim, .3); box('mat', (x-w/2+1.6, y-2.7, z+1.6), (x+w/2-1.6, y-2.3, z+h-1.6), Mat('matt', base=(.80, .78, .73), rough=.9).m); box('pic', (x-w/2+5, y-2.8, z+5), (x+w/2-5, y-2.6, z+h-5), Mat('pict', base=col or (.25, .30, .32), rough=.6).m)
        frame_(102, -15, 24, 32, (.20, .13, .09)); frame_(-20, -14, 26, 34, (.13, .20, .24)); frame_(692, -16, 34, 27, (.30, .16, .10)); frame_(728, -12, 22, 30, (.14, .19, .17)); box('switch', (84.5, y-1., -14), (92., y, -2), Mat('sw', base=(.80, .78, .74), rough=.35).m, .4)
        hk = lambda x, z: cyl('hook', 1.1, 6, brass, None, (x, y, z), .3, 20, (math.pi/2, 0, 0)); [hk(x, 58) for x in (214, 236, 432, 530, 546, 556)]
        coat(216, y, 52, (.085, .098, .135), seed=1, scarf=(.17, .048, .036)); coat(530, y, 50, (.105, .078, .060), 17., 92, seed=4); coat(862, y, 58, (.06, .07, .05), seed=6)
        um = Mat('umb', base=(.05, .10, .085), rough=.7).m; q = lathe('umbrella', [(.3, 0), (2.0, 6), (3.4, 26), (3.9, 48), (2.8, 56), (.6, 58)], um, 24); q.location = (239, y-6, -52); t = tube(catmull([(239, y-6, 4), (239, y-6, 14), (241, y-6, 18), (244, y-6, 16), (244, y-6, 12)], 8), .8, 10); mesh('uh', t[0], t[1], dark)
        bp = Mat('pack', base=(.72, .40, .045), rough=.75, sheen=.2); bo = bp.coord('Object'); bp.to('Normal', bp.bump(bp.noise(bo, 2., 4), .4, .1)); box('pack', (421, y-17, -40), (445, y-2, 0), bp.m, 5.5); box('pocket', (424, y-20, -38), (442, y-14, -17), bp.m, 3.); t = tube(catmull([(428, y-5, -2), (430, y-4, 9), (436, y-4, 9), (438, y-5, -2)], 8), 1., 8); mesh('strap', t[0], t[1], bp.m)
        g_ = (1+5**.5)/2; ico = np.array([(0, a, b*g_) for a in (-1, 1) for b in (-1, 1)]+[(a, b*g_, 0) for a in (-1, 1) for b in (-1, 1)]+[(b*g_, 0, a) for a in (-1, 1) for b in (-1, 1)]); ico = ico/np.linalg.norm(ico, axis=1)[:, None]@np.array(Euler((.35, .5, .2)).to_matrix())                      # a football: twelve dark patches where they belong
        ba = Mat('ball', rough=.42); at = ba.n('ShaderNodeAttribute', attribute_name='dark').outputs['Fac']; ba.to('base', ba.mix(ba.ramp(at, [(.45, 0), (.55, 1)]), ba.mix(ba.noise(ba.coord('Object'), .25, 4), (.66, .64, .59), (.44, .42, .37)), (.030, .032, .038))); A, T_ = sphere_pts(120, 60); n_ = np.stack([np.cos(A)*np.sin(T_), np.sin(A)*np.sin(T_), np.cos(T_)], -1).reshape(-1, 3); d = (n_@ico.T).max(1); mesh('ball', np.array([554, y-13, -4])+10.8*n_*(1-.012*np.exp(-((d-.925)/.006)**2))[:, None], grid_faces(120, 60, True), ba.m, attrs=dict(dark=('FLOAT', np.clip((d-.915)/.02, 0, 1))))
        # console: walnut, a lamp that is on, a bowl, post, books, dry stems, two small frames
        x0, x1 = 326, 414; box('ctop', (x0, y-34, -17), (x1, y-4, -14.4), dark, .4); box('cdr', (x0+4, y-32, -31), (x1-4, y-5, -17), dark, .3); [box('leg', (x, yy, FLOOR), (x+4, yy+4, -17), dark, .3) for x in (x0+3, x1-7) for yy in (y-32, y-9)]; [cyl('dk', 1.1, 2.6, brass, None, (x, y-32, -24), .3, 20, (math.pi/2, 0, 0)) for x in (348, 392)]
        gl = Mat('lampbase', base=(.10, .17, .17), rough=.16, coat=.4); go = gl.coord('Object'); gl.to('base', gl.mix(gl.noise(go, .3, 5), (.06, .12, .125), (.17, .25, .235))); q = lathe('lampbase', fillet([(0, 0), (4.0, 0), (4.4, .8), (5.6, 4.2), (4.4, 7.6), (1.6, 9.2), (1.1, 10.4), (0, 10.4)], .6, 5), gl.m, 64); q.location = (LAMP, y-20, -14.4); sh = M_cloth('shade', (.80, .70, .54), .12, None, .55); q = lathe('shade', [(11.5, 0), (8.0, 15.5)], sh, 96); q.location = (LAMP, y-20, -4.6); [lathe('band', [(r_+.12, z), (r_+.02, z+.9)], M_cloth('band', (.55, .44, .30), .1), 96).__setattr__('location', (LAMP, y-20, -4.6)) for r_, z in ((11.4, 0), (8.15, 14.6))]; s.lamp = lamp_bulb((LAMP, y-20, 2.4), 6500, (1., .62, .31), 2.2)
        q = lathe('bowl', fillet([(0, 0), (3.5, 0), (4, .6), (8.5, 4.6), (8.2, 4.7), (3.6, 1.2), (0, 1.)], .25, 4), M_metal('pewter', (.50, .48, .45), .3), 64); q.location = (355, y-26, -14.4); box('mail', (330, y-30, -14.4), (346, y-20, -13.4), Mat('mail', base=(.78, .75, .68), rough=.9).m); box('bk1', (388, y-24, -14.4), (409, y-9, -11.6), Mat('bk1', base=(.30, .07, .045), rough=.7).m, .2); box('bk2', (390, y-23, -11.6), (408, y-10, -9.4), Mat('bk2', base=(.10, .16, .19), rough=.7).m, .2)
        fr = box('sf', (0, 0, 0), (15, 1.4, 20), brass, .3); fr.location = (344, y-11, -4.6); fr.rotation_euler = (-.16, 0, .1); fp = box('sfp', (-6.2, -.85, -8.7), (6.2, -.65, 8.7), Mat('ph', base=(.45, .42, .38), rough=.2).m); fp.parent = fr
        vz = lathe('vase', fillet([(0, 0), (3.2, 0), (4.4, 5), (3.6, 11), (2, 14), (2.3, 16)], .8, 5), M_terra('vz', (.52, .40, .30)), 48); vz.location = (399, y-16, -9.4); r = np.random.default_rng(3); st = Mat('stem', base=(.42, .29, .14), rough=.9).m
        for i in range(16): a = r.uniform(0, TAU); l = r.uniform(18, 36); e = np.array([math.cos(a)*r.uniform(3, 13), math.sin(a)*6, l]); q = tube(catmull([(399, y-16, 5), np.array([399, y-16, 5])+e*[.3, .3, .55], np.array([399, y-16, 5])+e], 8), np.r_[np.full(9, .22), np.linspace(.9, .5, 8)], 6); mesh('stem', q[0], q[1], st)
        # plants on the two window sills
        H = coll('plant', hidden=True); lf = room.leaf_mesh('pl', 9., .5, .2, .4, M_leaf('pleaf'), H, .1, n=10, m=5)
        for px, n in ((146, 26),):
            q = lathe('pot', fillet([(0, 0), (4.4, 0), (6, 9.6), (6.5, 9.6), (6.5, 11.2), (5.6, 11.2), (5.2, 9)], .3, 4), M_terra(), 48); q.location = (px, y-6, -22.5); d = r.normal(0, 1, (n, 3))*[1, .55, .5]+[0, -.1, .8]; d /= np.linalg.norm(d, axis=1)[:, None]; Y = np.cross(d, r.normal(0, 1, (n, 3))); Y /= np.linalg.norm(Y, axis=1)[:, None]; P = np.array([px, y-6, -11])+d*r.uniform(3, 15, n)[:, None]; instancer('leaves', (P, d, Y, np.cross(d, Y), np.ones((n, 3))*r.uniform(.7, 1.3, (n, 1)), r.random(n)), [lf], None)
        # the second window has flowers instead: a white jug, yellow tulips a few days old
        j = lathe('jug', fillet([(0, 0), (4.2, 0), (5.4, 4), (5.0, 10), (3.2, 14), (3.9, 17), (3.5, 17), (2.8, 14)], .7, 5), M_glaze('jug', (.74, .71, .65), .1, .16), 64); j.location = (496, y-6, -22.5); gr = Mat('tstem', base=(.13, .22, .05), rough=.5).m; pt = Mat('petal', base=(.80, .50, .07), rough=.55, sss=.2); A, T_ = sphere_pts(24, 14); th = np.pi*np.linspace(0, 1, 14)[None]
        for i in range(8): a = i*2.4+r.uniform(-.3, .3); e = np.array([math.cos(a)*r.uniform(5, 15), math.sin(a)*4-1, r.uniform(9, 19)]); b = np.array([496, y-6, -7.]); q = tube(catmull([b, b+e*[.25, .3, .6], b+e], 10), .32, 8); mesh('tst', q[0], q[1], gr); R = np.sin(T_)**.75*(2.0+.18*np.sin(A*3)); V = np.stack([R*np.cos(A), R*np.sin(A), 2.7*(1-np.cos(T_))-.4], -1).reshape(-1, 3); d = e*[.5, .5, .55]; d = d/np.linalg.norm(d); x = np.cross([0, 1., .2], d); x /= np.linalg.norm(x); M = np.stack([x, np.cross(d, x), d], 0); mesh('tulip', V@M+b+e, grid_faces(24, 14, True), pt.m)
        d = np.stack([np.cos(np.arange(9)*2.1)*.75, -.25+.2*np.sin(np.arange(9)*1.7), np.linspace(.35, .95, 9)], -1); d /= np.linalg.norm(d, axis=1)[:, None]; Y = np.cross(d, r.normal(0, 1, (9, 3))); Y /= np.linalg.norm(Y, axis=1)[:, None]; instancer('tleaf', (np.array([496, y-6, -6])+d*2, d, Y, np.cross(d, Y), np.ones((9, 3))*[1.5, .8, 1], r.random(9)), [lf], None)
    # -------------------------------------------------------------- moving
    def ride_at(s, x, k=None):
        s.hall.location = (-x, 0, HZ)
        if k is not None: key(s.hall, 'location', k)
    def sun_at(s, x): return sunlit(x)
    def bounce_at(s, t, speed=V0, k=None):
        """t: seconds since 23.0. Returns what the basket moved: dx, dz (cm) and roll (radians)"""
        g = clamp(speed/V0); w = TAU*2.2; dz = g*(.50*math.cos(w*t+math.pi)+.10*math.cos(2*w*t+.5)); ro = math.radians(1.)*g*math.sin(w*t/2+.4)*.5; e = t-T_STOP-BRAKE*.55; dx = 0.
        if 0 < e and t < T_GO: q = ss(0, .14, e); dx = 1.1*q*math.exp(-4.2*e)*math.sin(TAU*1.25*e); ro += math.radians(.9)*q*math.exp(-3.8*e)*math.sin(TAU*1.25*e+.3); dz -= .35*q*math.exp(-5*e)*math.sin(TAU*1.6*e)
        u = max(t, 0.); hit = math.exp(-5.5*u)*math.sin(TAU*2.4*u); fall = .34*(1-ss(-.02, .055, t))      # 23.0: the foot is a finger's breadth above the cloth, then in it; the basket gives, the body follows the foot down and comes back up
        dz -= .42*math.exp(-6*u)*math.sin(TAU*2.0*u); s.carry.location = (dx, 0, dz); s.carry.rotation_euler = (0, ro, 0); T, q = s.sway; sw = float(np.interp(t, T, q)); lag = g*math.cos(w*(t-.085)+math.pi)
        lift = .40-.07*lag-.36*hit+.10*fall; s.dot.root.location = (0, 0, -.12*hit+fall); le = .21+.012*lag+.05*hit; lx, ly = sw+le*math.cos(math.radians(AZ)), le*math.sin(math.radians(AZ)); s.dot.pose(lift, math.hypot(lx, ly), math.atan2(ly, lx), 0., k)
        if k is not None: key(s.carry, 'location', k); key(s.carry, 'rotation_euler', k); key(s.dot.root, 'location', k)
        return dx, dz, ro
    def show(s, t, k=None): x, v = walk(t); s.ride_at(x, k); return s.bounce_at(t, v, k)
