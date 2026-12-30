"""Set C, station one: 90 cm of floury kitchen counter, 9 a.m. (scene 06, film 29.0 - 35.5).
Dot at the origin on dark honed stone. A wide steel bowl of flour on the right, a painted counter cabinet 15 cm behind with the card
clipped to one of its drawers, the kitchen going on to the left of that cabinet, the window in the left wall.

SAFE AZIMUTHS -122 .. -18 at 65 mm and 34 to 42 cm, elevation 8 to 30.  Camera travels with the azimuth RISING (-119 to -21): the bowl comes nearer,
opens, and its rim crosses the lens right to left.  Nothing is built to be looked at from further left than -125 or from behind (azimuth 0 .. 180).

t in every method is scene time in seconds, 0 = film 29.0.  s.hits, s.gust, s.tip hold the moments and may be changed before the first call."""
from base import *
import kitchen as K
HITS = (0., .5, 1.5, 6.2); GUST = 2.30; TIP = 2.52            # film 29.0, 29.5, 30.5, 35.2 ; 31.3 ; 31.52
BOWL = (20.6, -3.5)                                           # centre of the bowl on the counter
FX, FY, PX = (-28., 24.), (-24., 15.2), .0125                 # the floured area, cm, and the size of one texel

# ------------------------------------------------------------------ flour
def gf(shape, sig, r):
    """smooth random field, mean 0, spread 1; sig in pixels"""
    F = np.fft.rfft2(r.standard_normal(shape, dtype=np.float32)); a, b = np.fft.fftfreq(shape[0])[:, None], np.fft.rfftfreq(shape[1])[None]; F *= np.exp(-2*(math.pi*sig)**2*(a*a+b*b)); f = np.fft.irfft2(F, shape).astype(np.float32); return f/f.std()
def up(a, shape):
    """bilinear enlargement"""
    y = np.linspace(0, a.shape[0]-1, shape[0]); x = np.linspace(0, a.shape[1]-1, shape[1]); i = np.minimum(y.astype(int), a.shape[0]-2); j = np.minimum(x.astype(int), a.shape[1]-2); u = (y-i)[:, None].astype(np.float32); v = (x-j)[None].astype(np.float32); A = a[i]*(1-u)+a[i+1]*u; return A[:, j]*(1-v)+A[:, j+1]*v
def smooth(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def seg_dist(P, X, Y):
    """distance to a polyline and the place along it (0..1)"""
    P = np.asarray(P, float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; D = np.full(X.shape, 1e9); T = np.zeros(X.shape)
    for k in range(len(P)-1):
        a, d = P[k], P[k+1]-P[k]; n = d@d; t = np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1])/n, 0, 1); q = np.hypot(X-a[0]-t*d[0], Y-a[1]-t*d[1]); m = q < D; D[m] = q[m]; T[m] = ((L[k]+t*(L[k+1]-L[k]))/L[-1])[m]
    return D, T
def flour_field(key='counter_flour_6'):
    """(grain mask as bytes [y, x], thickness in cm on a .05 grid [y, x]) -- computed once"""
    fp = f'{CACHE}/{key}.npz'
    if not os.path.exists(fp):
        r = np.random.default_rng(11); c = .05; ny, nx = int((FY[1]-FY[0])/c), int((FX[1]-FX[0])/c); y = FY[0]+(np.arange(ny)+.5)*c; x = FX[0]+(np.arange(nx)+.5)*c; X, Y = np.meshgrid(x, y); g = lambda cm: gf((ny, nx), cm/c, r); g6, g2, g1, g3 = g(3.), g(1.2), g(.45), g(.16)
        sw = np.hypot(X+14, Y+22); wipe = np.sin(sw*1.9+1.2*g6)*.5+np.sin(sw*4.7+2*g2)*.3                                       # the sweep of a damp cloth, hours ago
        D = .085+.045*g6+.030*g2+.030*wipe
        for cx, cy, rx, ry, a in ((-11.5, 1.2, 9.4, 7.6, .97), (-15.5, -4.5, 6., 5., .92), (-4., -9., 7., 3.6, .42), (9.3, -5.5, 4.6, 5.0, .90), (10.5, 5.5, 4.2, 3.6, .72), (0., 8.6, 7.5, 2.8, .40), (-19, 9, 6, 5, .5), (17, 13, 9, 3, .55)): q = np.hypot((X-cx)/rx, (Y-cy)/ry); D = np.maximum(D, a*smooth(1.08, .42, q+.20*g2+.16*g6+.05*g1))
        rb = np.hypot(X-BOWL[0], Y-BOWL[1]); D = np.maximum(D, .85*np.exp(-((rb-6.9)/1.2)**2)*(.6+.3*g2)); H = .32*np.exp(-((rb-7.3)/.9)**2)*np.clip(.35+.6*g2, 0, 2)*smooth(9.5, 7., rb)
        rr = np.hypot(X, Y); th = np.arctan2(Y, X); wob = .10*np.sin(th*3+.4)+.07*np.sin(th*7+2)+.05*np.sin(th*13); keep = np.clip(.74+.30*np.sin(th*2+2.3)+.26*g1+.2*np.sin(th*5), 0, 1.25)
        D *= 1-.60*np.exp(-((rr-5.35-wob)/.62)**2); D = np.maximum(D, .96*np.exp(-(np.maximum(0, np.abs(rr-4.33-wob*.5)-.10)/.24)**2)*np.clip(keep, 0, 1)); H += .115*np.exp(-((rr-4.28-wob*.5)/.17)**2)*keep*(1+.35*g3)
        im = np.hypot(X+14.6, Y+3.4); D *= 1-.86*np.exp(-((im-3.72)/.085)**2); H -= .05*np.exp(-((im-3.72)/.10)**2); H += .03*np.exp(-((im-3.98)/.12)**2)         # where the cup stood
        H += .075*smooth(.55, .98, D)*np.clip(1+.42*g2+.34*g1+.22*g3, .1, 3)
        for k, (off, t0, t1) in enumerate(((0, .10, .90), (1.95, .0, 1.), (3.85, .03, .95), (5.55, .20, .80))):                  # four fingers, dragged toward the camera
            v = np.linspace(t0, t1, 30); px = -14.2+off+2.9*v**2-.7*np.sin(v*2.6); py = 7.6+.40*off-.10*off**2-13.6*v; P = np.stack([px, py], -1); q, t = seg_dist(P, X, Y); w = (.60, .66, .64, .50)[k]*(1+.13*g2+.13*g1+.05*g3); e = P[-1]-P[-4]; e /= np.hypot(*e); ah = (X-px[-1])*e[0]+(Y-py[-1])*e[1]; core = smooth(w+.09, w-.16, q)*smooth(0, .10, t+.12*(q < w)); push = np.exp(-((q-w-.16)/.17)**2)*np.clip(.30+.55*t+.30*g1, 0, 1.3)*smooth(-.35, .1, D-.35); front = np.exp(-((q-w-.10)/.30)**2)*smooth(-.35, .35, ah)
            left = .10+.10*np.sin((X*e[1]-Y*e[0])*21+g1)*.5+.05*g1; D = D*(1-core)+np.clip(left, .02, .3)*core; H = H*(1-core)+.055*push*np.clip(1+.5*g3+.4*g1, 0, 2)+.15*front*np.clip(.9+.45*g1+.35*g3, 0, 2); D = np.maximum(D, np.clip(1.05*push, 0, .97)*(push > .35)); D = np.maximum(D, .99*smooth(.15, .6, front))
        D *= smooth(FX[0], FX[0]+9, X+.6*g2)*smooth(FX[1], FX[1]-4, X)*smooth(FY[0], FY[0]+7, Y+.6*g2); D = np.clip(D, 0, 1); H = np.where(D > .5, H, H*D)
        NY, NX = int((FY[1]-FY[0])/PX), int((FX[1]-FX[0])/PX); d = up(D.astype(np.float32), (NY, NX)); n = gf((NY, NX), .55, r)*.62+gf((NY, NX), 1.5, r)*.55+gf((NY, NX), 4.2, r)*.42; n /= n.std(); th = np.interp(d, [0, .02, .05, .10, .2, .35, .5, .65, .8, .9, 1.], [-3.6, -2.35, -1.80, -1.32, -.88, -.42, -.02, .42, .95, 1.5, 2.6]); M = np.clip((th-n)/.42+.5, 0, 1)*(.72+.28*np.clip(d*1.6, 0, 1))
        np.savez_compressed(fp, m=(M*255).astype(np.uint8), h=H.astype(np.float32), d=(D*255).astype(np.uint8))
    z = np.load(fp); return z['m'], z['h'], z['d']
def M_flour(name='flour', tone=1., bump=.55):
    m = Mat(name, rough=1., spec=.08); o = m.coord('Object'); a = m.noise(o, 1.3, 5, .7); b = m.noise(o, 11., 4, .75); c = m.noise(o, 46., 2, .6)
    w, d = tuple(q*tone for q in (.800, .772, .706)), tuple(q*tone for q in (.655, .620, .545)); k = m.math('ADD', m.math('MULTIPLY', a, .42), m.math('MULTIPLY', b, .62)); m.to('base', m.mix(m.ramp(k, [(.40, 0), (.66, 1)]), d, w)); bump and m.to('Normal', m.bump(m.math('ADD', b, m.math('MULTIPLY', c, .30)), bump, .026)); return m.m
def M_counter(img):
    """honed soapstone: soft clouds, pale veins, knife scratches, the ghost of a wet ring, and flour that lies on it grain by grain"""
    m = Mat('counter', rough=.42, spec=.5); o = m.coord('Object'); a = m.noise(o, .07, 6, .62, 1.4); b = m.noise(o, .62, 6, .72); f = m.noise(o, 9., 3, .7); v = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(o, .032, 6, .62, 2.4), .5)), [(0, 1), (.010, .30), (.030, 0)]); v2 = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(o, .09, 5, .65, 1.6), .47)), [(0, .5), (.006, .12), (.02, 0)]); v = m.math('MAXIMUM', v, v2)
    c = m.mix(m.ramp(a, [(.34, 0), (.68, 1)]), (.034, .035, .034), (.082, .083, .078)); c = m.mix(m.math('MULTIPLY', b, .40), c, (.060, .064, .060)); c = m.mix(m.math('MULTIPLY', v, m.math('MULTIPLY', b, .95)), c, (.26, .255, .235)); c = m.mix(m.math('MULTIPLY', m.ramp(f, [(.60, 0), (.72, 1)]), .35), c, (.13, .13, .12))
    s1 = m.noise(m.mapping(o, (.10, 7, 1), (0, 0, .75)), 1., 2, .5); s2 = m.noise(m.mapping(o, (.08, 9, 1), (0, 0, -.28)), 1., 2, .5); sc = m.math('MAXIMUM', m.ramp(s1, [(.70, 0), (.725, 1)]), m.ramp(s2, [(.71, 0), (.735, 1)])); sc = m.math('MULTIPLY', sc, m.ramp(m.noise(o, .15, 2), [(.42, 0), (.58, 1)])); c = m.mix(m.math('MULTIPLY', sc, .30), c, (.19, .19, .18))
    r = m.math('ADD', smudge(m, o, .40, .26, .09), m.math('MULTIPLY', sc, .15)); p = sep(m, o); uv = comb(m, m.math('MULTIPLY', m.math('SUBTRACT', p[0], FX[0]), 1/(FX[1]-FX[0])), m.math('MULTIPLY', m.math('SUBTRACT', p[1], FY[0]), 1/(FY[1]-FY[0])), 0.)
    t = m.n('ShaderNodeTexImage', {'Vector': uv}, image=img, extension='CLIP', interpolation='Cubic').outputs[0]; w = m.mix(m.noise(o, 2., 3, .6), (.80, .772, .706), (.70, .665, .595)); m.to('base', m.mix(t, c, w)).to('rough', m.math('ADD', r, m.math('MULTIPLY', t, .7), None, True)); m.to('Normal', m.bump(t, .55, .014, m.bump(m.math('ADD', m.math('MULTIPLY', b, .5), m.math('MULTIPLY', sc, -.5)), .16, .012))); return m.m
def lie(h, D, n, seed, size, near=None, p=1.5):
    """points on the floured counter, thicker where the flour is. -> instancer points"""
    r = np.random.default_rng(seed); w = (D.astype(float)/255)**p
    if near is not None: ny, nx = D.shape; X, Y = np.meshgrid(FX[0]+(np.arange(nx)+.5)*.05, FY[0]+(np.arange(ny)+.5)*.05); w = w*near(X, Y)
    i = r.choice(w.size, n, p=(w/w.sum()).ravel()); iy, ix = np.unravel_index(i, D.shape); x, y = FX[0]+(ix+r.random(n))*.05, FY[0]+(iy+r.random(n))*.05; s = size[0]+(size[1]-size[0])*r.random(n)**5; z = np.maximum(0, h[iy, ix]-.012)+s*.28; return frames(np.stack([x, y, z], -1), s, r)
def frames(P, s, r):
    n = len(P); e = r.normal(0, 1, (n, 3)); X = e/np.linalg.norm(e, axis=1)[:, None]; Y = np.cross(X, r.normal(0, 1, (n, 3))); Y /= np.linalg.norm(Y, axis=1)[:, None]; return P, X, Y, np.cross(X, Y), np.stack([s, s*r.uniform(.6, 1, n), s*r.uniform(.5, 1, n)], -1), r.random(n)

def clods(mat, n=5):
    H = coll('clods', hidden=True); out = []
    for i in range(n): A, T = sphere_pts(18, 12); N = np.stack([np.cos(A)*np.sin(T), np.sin(A)*np.sin(T), np.cos(T)], -1).reshape(-1, 3); R = 1+.42*rnoise(N, 1.3, i+3, 4)+.10*rnoise(N, 4.5, i+9, 2); out.append(mesh(f'clod{i}', N*R[:, None]*.5, grid_faces(18, 12, True)[:, ::-1], mat, True, H))
    return out

# ------------------------------------------------------------------ grains that fly (geometry nodes with keyed values, so they blur and cost nothing)
class Fly:
    """instances on points; formula(G) returns (offset, scale factor or None) as sockets. Values made with G.val are keyed by set()"""
    def __init__(s, name, pts, objs, extra, formula, c=None):
        P, X, Y, Z, S, tone = pts; at = dict(rot=('QUATERNION', device.quats(X, Y, Z)), scl=('FLOAT_VECTOR', S), tone=('FLOAT', tone)); at.update({k: ('FLOAT_VECTOR' if np.ndim(v) == 2 else 'FLOAT', v) for k, v in extra.items()}); s.ob = mesh(name, P, np.zeros((0, 3), int), None, False, c, attrs=at)
        s.t = g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, L = g.nodes, g.links; s.v = {}; gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput'); off, k = formula(s); sp = N.new('GeometryNodeSetPosition'); L.new(gi.outputs[0], sp.inputs[0]); L.new(off, sp.inputs['Offset']); j = N.new('GeometryNodeJoinGeometry'); sc = s.attr('scl', True)
        if k is not None: sc = s.vec('SCALE', sc, k=k)
        ro = N.new('GeometryNodeInputNamedAttribute'); ro.data_type = 'QUATERNION'; ro.inputs[0].default_value = 'rot'; idx = N.new('GeometryNodeInputIndex')
        for i, o in enumerate(objs):
            oi = N.new('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value = o; oi.inputs['As Instance'].default_value = True; ip = N.new('GeometryNodeInstanceOnPoints'); L.new(sp.outputs[0], ip.inputs['Points']); L.new(oi.outputs['Geometry'], ip.inputs['Instance']); L.new(ro.outputs[0], ip.inputs['Rotation']); L.new(sc, ip.inputs['Scale']); L.new(ip.outputs[0], j.inputs[0])
            if len(objs) > 1: L.new(s.m('COMPARE', s.m('MODULO', idx.outputs[0], float(len(objs))), float(i), .1), ip.inputs['Selection'])
        L.new(j.outputs[0], go.inputs[0]); s.ob.modifiers.new('fly', 'NODES').node_group = g
    def attr(s, name, vec=False): n = s.t.nodes.new('GeometryNodeInputNamedAttribute'); n.data_type = 'FLOAT_VECTOR' if vec else 'FLOAT'; n.inputs[0].default_value = name; return n.outputs[0]
    def val(s, name, d=0.):
        if name not in s.v: n = s.t.nodes.new('ShaderNodeValue'); n.name = n.label = name; n.outputs[0].default_value = d; s.v[name] = n.outputs[0]
        return s.v[name]
    def _in(s, i, x): s.t.links.new(x, i) if hasattr(x, 'is_output') else setattr(i, 'default_value', x)
    def m(s, op, a, b=None, c=None): n = s.t.nodes.new('ShaderNodeMath'); n.operation = op; [s._in(n.inputs[i], x) for i, x in enumerate((a, b, c)) if x is not None]; return n.outputs[0]
    def vec(s, op, a, b=None, k=None):
        n = s.t.nodes.new('ShaderNodeVectorMath'); n.operation = op; s._in(n.inputs[0], a)
        if b is not None: s._in(n.inputs[1], b)
        if k is not None: s._in(n.inputs['Scale'], k)
        return n.outputs[0]
    def xyz(s, x=0., y=0., z=0.): n = s.t.nodes.new('ShaderNodeCombineXYZ'); [s._in(n.inputs[i], q) for i, q in enumerate((x, y, z))]; return n.outputs[0]
    def clamp(s, x): return s.m('MINIMUM', s.m('MAXIMUM', x, 0.), 1.)
    def set(s, k=None, **kw):
        for n, x in kw.items():
            s.v[n].default_value = float(x)
            if k is not None: s.v[n].keyframe_insert('default_value', frame=k)
def hop(G):
    """jump and fall back: vz up, g down, every landing a hair further out (side)"""
    tau, n, amp = G.val('tau'), G.val('n'), G.val('amp', 1.); vz, g = G.m('MULTIPLY', G.attr('vz'), amp), G.attr('g'); air = G.m('DIVIDE', G.m('MULTIPLY', vz, 2.), g); z = G.m('SUBTRACT', G.m('MULTIPLY', vz, tau), G.m('MULTIPLY', G.m('MULTIPLY', g, .5), G.m('MULTIPLY', tau, tau))); z = G.m('MAXIMUM', z, 0.); u = G.m('ADD', n, G.clamp(G.m('DIVIDE', tau, G.m('MAXIMUM', air, .001)))); return G.vec('ADD', G.vec('SCALE', G.attr('side', True), k=u), G.xyz(0., 0., z)), None
def puff(G):
    """thrown up, stopped by the air, sinking slowly: grains, never smoke"""
    tau, T = G.val('tau', 9.), .10; e = G.m('SUBTRACT', 1., G.m('EXPONENT', G.m('DIVIDE', G.m('MULTIPLY', tau, -1.), T))); fall = G.m('MULTIPLY', G.attr('vt'), G.m('SUBTRACT', tau, G.m('MULTIPLY', e, T))); off = G.vec('ADD', G.vec('SCALE', G.attr('vel', True), k=G.m('MULTIPLY', e, T)), G.xyz(0., 0., G.m('MULTIPLY', fall, -1.))); on = G.m('MULTIPLY', G.clamp(G.m('MULTIPLY', tau, 60.)), G.clamp(G.m('MULTIPLY', G.m('SUBTRACT', G.attr('life'), tau), 9.))); return off, G.m('MAXIMUM', on, .0001)
def drag(G):
    """pulled along the counter by moving air: a low arc, then rest"""
    tau = G.val('tau', -1.); q = G.m('MAXIMUM', G.m('SUBTRACT', tau, G.attr('wait')), 0.); e = G.m('SUBTRACT', 1., G.m('EXPONENT', G.m('DIVIDE', G.m('MULTIPLY', q, -1.), .16))); b = G.m('MULTIPLY', G.m('MULTIPLY', e, G.m('SUBTRACT', 1., e)), 4.); return G.vec('ADD', G.vec('SCALE', G.attr('way', True), k=e), G.xyz(0., 0., G.m('MULTIPLY', G.attr('lift'), b))), None

# ------------------------------------------------------------------ the bowl, the heap, the cup
def bowl_profile():
    out = fillet([(0, .16), (5.0, .16), (5.5, .0), (6.3, .0), (8.6, .75), (11.1, 2.9), (12.55, 5.5), (13.02, 7.55)], [0, .1, .1, .5, 2.4, 2.8, 2.4, 0], 8); bead = [(13.30+.29*math.cos(a), 7.72+.29*math.sin(a)) for a in np.linspace(-2.2, 2.55, 18)]; inn = [(12.90, 7.60)]+[(r-.09, z+.05) for r, z in out[::-1] if r > 6.4]+[(5.6, .22), (0, .22)]; return out[:-1]+bead+inn
def bowl_r(z): p = np.array([(r, q) for r, q in bowl_profile()[:-0 or None]]); k = int(np.argmax(p[:, 0])); q = p[k+4:]; q = q[np.argsort(q[:, 1])]; return np.interp(z, q[:, 1], q[:, 0])
def M_steel(name='bowlsteel', rough=.13, film=True, zf=5.6):
    """spun stainless: rings from the lathe, finger grease, and inside a film of flour above the heap"""
    m = Mat(name, base=(.60, .59, .57), metal=1, rough=rough); o = m.coord('Object'); s = sep(m, o); r = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', s[0], s[0]), m.math('MULTIPLY', s[1], s[1]))); th = m.math('ARCTAN2', s[1], s[0]); lines = m.noise(comb(m, m.math('MULTIPLY', r, 16.), m.math('MULTIPLY', s[2], 16.), m.math('MULTIPLY', th, .35)), 1., 3, .75); sw = m.noise(o, 1.6, 6, .8, 2.6); sc = m.ramp(m.noise(m.mapping(o, (.25, 5, 5), (.4, .3, .9)), 1.6, 2, .5), [(.68, 0), (.71, 1)])
    ro = m.math('ADD', smudge(m, o, rough, .20, .16), m.math('MULTIPLY', m.math('SUBTRACT', lines, .5), .12)); ro = m.math('ADD', ro, m.math('MULTIPLY', sc, .08)); nb = m.bump(m.math('ADD', m.math('MULTIPLY', lines, .5), m.math('ADD', m.math('MULTIPLY', sw, .2), m.math('MULTIPLY', m.noise(o, .16, 2), 9.))), .10, .012)
    if film: ri = m.ramp(s[2], [(.55, 0), (.70, 1)]) if 0 else m.math('GREATER_THAN', s[2], 7.42); ro = m.math('ADD', ro, m.math('MULTIPLY', m.math('SUBTRACT', 1., ri), .11))
    if not film: m.to('rough', ro).to('Normal', nb); return m.m
    N = sep(m, m.n('ShaderNodeNewGeometry').outputs['Normal']); inside = m.math('LESS_THAN', m.math('ADD', m.math('MULTIPLY', N[0], s[0]), m.math('MULTIPLY', N[1], s[1])), 0.); g = m.noise(o, 1.1, 5, .7); fine = m.noise(o, 26., 3, .7); hgt = m.math('MULTIPLY_ADD', s[2], -.36, zf*.36+.62); k = m.math('ADD', m.math('MULTIPLY', m.math('SUBTRACT', g, .5), 1.7), hgt); fi = m.ramp(m.math('ADD', k, m.math('MULTIPLY', m.math('SUBTRACT', fine, .5), 1.5)), [(.46, 0), (.80, 1)]); fo = m.ramp(m.math('ADD', m.math('MULTIPLY', g, .62), m.math('MULTIPLY', fine, .62)), [(.735, 0), (.80, .75)]); f = m.math('ADD', m.math('MULTIPLY', fi, inside), m.math('MULTIPLY', fo, m.math('SUBTRACT', 1., inside)), None, True)
    m.to('base', m.mix(f, (.60, .59, .57), (.76, .735, .67))).to('metal', m.math('SUBTRACT', 1., f)).to('rough', m.math('ADD', ro, m.math('MULTIPLY', f, .8), None, True)); m.to('Normal', m.bump(m.math('MULTIPLY', f, fine), .5, .02, nb)); return m.m
def heap(mat, c, n=420, m=230):
    """six cups tipped in one on another: slumped cones, one scoop missing, cracks and crumbs"""
    from mathutils import noise as N
    a = np.arange(n)/n*TAU; A, R = np.meshgrid(a, np.linspace(0, 1, m)**.9, indexing='ij'); wall = 5.2+1.95*np.clip(.15-np.cos(a-.35), 0, 1)+.25*np.sin(a*2+.6)+.28*np.sin(a*5+1)+.16*np.sin(a*11+2)+.08*np.sin(a*23); rw = bowl_r(wall)+.03; X, Y = R*rw[:, None]*np.cos(A), R*rw[:, None]*np.sin(A); Z = np.repeat(wall[:, None], m, 1)*smooth(0, 1.0, R)**1.0+6.2*(1-smooth(0, 1.0, R))
    for x, y, r, h in ((-6.0, -2.2, 6.6, 3.6), (-2.6, 5.2, 6.2, 3.3), (3.6, -1.0, 6.6, 2.4), (-2.4, -6.0, 5.6, 2.9), (5.2, 5.0, 4.6, 1.5)): q = np.hypot(X-x, Y-y)/r; Z += (np.maximum(Z, 5.6+h*np.clip(1-q, 0, 1)**.85+.5*np.clip(1-q, 0, 1))-Z)*smooth(1., .90, R)
    q = np.hypot(X-2.2, (Y+1.0)*1.1); Z -= 2.2*smooth(3.5, 2.2, q)*(1-.25*smooth(0, 2.5, q)); Z += .22*np.exp(-((q-3.5)/.35)**2)                        # the last scoop
    P = np.stack([X, Y, Z], -1).reshape(-1, 3); d = np.empty(len(P)); v3 = Vector
    for i, p in enumerate(P):
        b = v3(p); r1 = N.fractal(b*.42, 1., 2.1, 4); rg = N.ridged_multi_fractal(b*.75+v3((7, 1, 3)), .9, 2.2, 5, 1., 2.); vo = N.voronoi(b*1.6)[0]; d[i] = .26*r1+.050*(rg-1.1)+.095*(min(vo[1]-vo[0], .42)-.2)+.026*N.fractal(b*5.5, .6, 2.2, 4)
    e = smooth(1., .93, R).ravel(); P[:, 2] += d*(.25+.75*e); f = grid_faces(n, m, True); return mesh('heap', P, f, mat, True, c), P.reshape(n, m, 3)
def cup_measure(mat, flour, c, r=3.72, h=4.9):
    """one cup: spun steel, flat handle riveted on, the size stamped in it. Local origin at the middle of the base, handle along +x"""
    g = empty('cup', c); o = lathe('cupb', fillet([(0, .0), (r*.86, 0), (r, h-.12), (r+.16, h), (r+.02, h+.06), (r-.10, h-.06), (r*.86-.07, .09), (0, .09)], [0, .55, .10, .05, .04, .05, .5, 0], 7), mat, 160, c); o.parent = g; n = 60; u = np.linspace(0, 1, n); w = np.interp(u, [0, .05, .16, .30, .85, .95, 1], [1.35, 1.30, .80, .72, 1.02, .90, .30]); X = r*.985+u*10.4; Z = h-.62-.0*u+.10*np.sin(u*3.0)-.45*np.exp(-((u)/.06)**2); V = []
    for i in range(n):
        for k in range(9): q = k/4-1; V.append((X[i], q*w[i], Z[i]+.13*(abs(q) > .82)+.05*(1-q*q)*np.interp(u[i], [0, .25, .35, .8, .9, 1], [0, 0, -1, -1, 0, 0])))
    p = mesh('cuph', V, grid_faces(n, 9), mat, True, c); s = p.modifiers.new('s', 'SOLIDIFY'); s.thickness = .13; s.offset = 0; b = p.modifiers.new('u', 'SUBSURF'); b.levels = b.render_levels = 1; p.parent = g
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = '1 CUP'; cu.size = 1.05; cu.extrude = .012; cu.align_x = cu.align_y = 'CENTER'; t = bpy.data.objects.new('stamp', cu); link(t, c); t.data.materials.append(Mat('stampm', base=(.05, .05, .05), metal=1, rough=.5).m); t.location = (r+6.2, 0, h-.555+.085); t.rotation_euler = (0, 0, 0); t.parent = g
    for y in (-.6, .6): q = lathe('riv', [(.24*math.sin(k), .10*math.cos(k)) for k in np.linspace(.02, 1.57, 6)][::-1], mat, 20, c); q.location = (r*.985+.05, y, h-1.0); q.rotation_euler = (0, math.pi/2, 0); q.parent = g
    R_ = np.linspace(0, 1, 40); a = np.arange(90)/90*TAU; A, Q = np.meshgrid(a, R_, indexing='ij'); rr = Q*(r*.905); x, y = rr*np.cos(A), rr*np.sin(A); z = 3.15+.55*(x/r)+.25*rnoise(np.stack([x, y, 0*x], -1).reshape(-1, 3), .8, 4, 5).reshape(x.shape)+.20*np.cos(Q*2.); f = mesh('cupf', np.stack([x, y, z], -1).reshape(-1, 3), grid_faces(90, 40, True), flour, True, c); f.parent = g; return g

# ------------------------------------------------------------------ paper: the card and the bag
GLYPH = dict(C=[[(.90,.82),(.62,1.),(.25,.90),(.04,.50),(.24,.10),(.60,.0),(.93,.17)]], I=[[(.50,1.),(.47,.0)]], N=[[(.10,.0),(.13,1.)],[(.13,1.),(.84,.03)],[(.84,.03),(.88,1.02)]], A=[[(.02,.0),(.47,1.)],[(.47,1.),(.96,-.02)],[(.20,.36),(.80,.40)]], M=[[(.04,.0),(.15,1.)],[(.15,1.),(.50,.30)],[(.50,.30),(.86,1.)],[(.86,1.),(.98,.0)]], O=[[(.55,1.),(.18,.88),(.04,.45),(.30,.02),(.72,.08),(.95,.50),(.78,.92),(.48,1.02)]], R=[[(.12,-.02),(.13,1.)],[(.08,.97),(.62,1.02),(.86,.78),(.58,.52),(.13,.47)],[(.42,.50),(.95,-.02)]], L=[[(.13,1.),(.10,.02)],[(.10,.02),(.86,.05)]], S=[[(.84,.86),(.52,1.),(.15,.80),(.45,.53),(.85,.28),(.50,.0),(.08,.14)]], F=[[(.12,-.02),(.13,1.)],[(.09,.98),(.88,1.02)],[(.12,.53),(.70,.56)]], U=[[(.08,1.),(.12,.28),(.45,.0),(.82,.24),(.89,1.)]])
GLYPH.update({'1': [[(.22,.80),(.52,1.),(.50,.0)]], 'B': [[(.12,-.02),(.13,1.)],[(.10,.98),(.60,1.02),(.76,.78),(.56,.56),(.14,.53)],[(.56,.55),(.92,.34),(.70,.02),(.10,.0)]], 'T': [[(.50,1.),(.48,-.02)],[(.02,.97),(.98,1.03)]], 'E': [[(.12,.0),(.13,1.)],[(.10,.98),(.86,1.02)],[(.12,.52),(.70,.54)],[(.11,.02),(.90,.0)]], 'K': [[(.12,-.02),(.13,1.)],[(.86,1.),(.15,.46)],[(.36,.60),(.92,-.02)]]})
GLYPH.update({'6': [[(.78,1.),(.36,.72),(.10,.30),(.45,.0),(.84,.22),(.62,.52),(.16,.34)]], 'c': [[(.86,.44),(.50,.56),(.10,.30),(.42,.0),(.90,.10)]], '.': [[(.30,.02),(.36,.05)]]})
CARD = "G = "+repr(GLYPH)+"""
im.paste((238, 230, 208), (0, 0, W, H)); D = ImageDraw.Draw(im); a = np.asarray(im, np.float32)/255; Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
def soft(sig, seed): F = np.fft.rfft2(np.random.default_rng(seed).normal(0, 1, (H, W))); u, v = np.fft.fftfreq(H)[:, None], np.fft.rfftfreq(W)[None]; q = np.fft.irfft2(F*np.exp(-2*(np.pi*sig)**2*(u*u+v*v)), (H, W)).astype(np.float32); return q/q.std()
n1, n2 = soft(90, 1), soft(22, 2); a *= (1-.035*np.clip(n1, -1, 2)-.015*n2)[..., None]
def ring(cx, cy, r0, w, col, k):
    global a; d = np.hypot(X-cx, Y-cy)+6*n2; m = np.exp(-((d-r0)/w)**2)*(.55+.45*np.sin(np.arctan2(Y-cy, X-cx)*1.0+1))+.20*(d < r0); a = a*(1-k*m[..., None]*(1-np.array(col)))
ring(W*.86, H*.30, 210, 9, (.52, .33, .16), .85); ring(W*.10, H*.93, 120, 40, (.80, .62, .36), .8)
for i in range(26): cx, cy, s = r.uniform(0, W), r.uniform(0, H), r.uniform(3, 26)*r.random()+3; m = np.exp(-(((X-cx)**2+(Y-cy)**2)/(s*s))**2); a = a*(1-m[..., None]*(1-np.array((.70, .50, .30)))*r.uniform(.3, .9))
im = Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8)); D = ImageDraw.Draw(im, 'RGBA')
D.line((0, 232, W, 236), fill=(196, 84, 82, 150), width=5)
for k in range(1, 9): D.line((0, 232+k*112, W, 235+k*112), fill=(104, 142, 178, 96), width=4)
ink = Image.new('L', (W, H), 0); I = ImageDraw.Draw(ink)
def cat(P, m=26):
    P = np.array(P, float)
    if len(P) == 2: P = np.array([P[0], (P[0]+P[1])/2+r.normal(0, .015, 2), P[1]])
    P = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); o = []
    for i in range(1, len(P)-2):
        for t in np.linspace(0, 1, m*2, endpoint=False): o.append(.5*((2*P[i])+(P[i+1]-P[i-1])*t+(2*P[i-1]-5*P[i]+4*P[i+1]-P[i+2])*t*t+(3*P[i]-P[i-1]-3*P[i+1]+P[i+2])*t**3))
    o.append(P[-2]); return np.array(o)
def write(s, x, y, h, w, pen, gap=.24, slope=0.):
    x0 = x
    for ch in s:
        if ch == ' ': x += w*.72; continue
        hh = h*r.uniform(.93, 1.07); ww = w*r.uniform(.92, 1.08)*(.42 if ch == 'I' else .45 if ch == '.' else 1.2 if ch == 'M' else .86 if ch == 'c' else 1); by = y+r.normal(0, h*.028)+slope*(x-x0); sk = r.normal(.06, .035)
        for st in G[ch]:
            P = cat([(p+r.normal(0, .018), q+r.normal(0, .015)) for p, q in st]); n = len(P); L = np.linspace(0, 1, n)
            for i in range(n):
                px, py = x+(P[i][0]+sk*P[i][1])*ww, by-P[i][1]*hh; z = pen*(.90+.16*np.sin(L[i]*3+hh)+.10*(L[i] < .06)+.14*(L[i] > .93)); I.ellipse((px-z, py-z*.92, px+z, py+z*.92), fill=255)
        x += ww+w*gap
write('CINNAMON', 84, 716, 186, 103, 13.5, .25); write('ROLLS', 1178, 706, 184, 100, 13.5, .24); write('6 c. FLOUR', 150, 1050, 258, 150, 16.5, .25, -.012)
P = cat([(150, 1104), (330, 1097), (560, 1101), (640, 1093)], 60); [I.ellipse((x-7.5, y-7.5, x+7.5, y+7.5), fill=245) for x, y in P]
k = np.asarray(ink.filter(ImageFilter.GaussianBlur(1.7)), np.float32)/255; k = np.clip(k*(1.0-.07*soft(9, 5)-.05*soft(30, 6)), 0, .97)[..., None]; a = np.asarray(im, np.float32)/255; a = a*(1-k)+np.array((.075, .085, .19))*k; im = Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8))
"""
BAG = """
im.paste((226, 218, 200), (0, 0, W, H)); D = ImageDraw.Draw(im); red, blue = (158, 38, 30), (34, 56, 92)
D.rectangle((0, H-150, W, H-96), fill=red); D.rectangle((0, H-80, W, H-66), fill=red); D.rectangle((0, 120, W, 160), fill=red)
D.text((W/2, H*.36), 'FLOUR', font=font('serif', 250), fill=blue, anchor='mm'); D.text((W/2, H*.225), 'ALL PURPOSE', font=font('sans', 74), fill=red, anchor='mm'); D.text((W/2, H*.47), 'unbleached  .  stone milled', font=font('serif', 50), fill=blue, anchor='mm')
cx, cy = W/2, H*.665
for s in (-1, 1):
    for k in range(9): y = cy+110-k*27; x = cx+s*(16+3*k**.5); D.ellipse((min(x, x+s*52), y-44, max(x, x+s*52), y-12), fill=(186, 128, 44))
D.line((cx, cy+180, cx, cy-150), fill=(186, 128, 44), width=8); D.text((W/2, H-190), 'NET WT 5 LB (2.26 kg)', font=font('sans', 38), fill=blue, anchor='mm'); a = np.asarray(im, np.float32); a = a*(1-.05*r.random((H, W, 1))); im = Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))
"""
class Card:
    """12.7 x 7.6 index card hanging from its top edge; bend(angle, twist) lifts the free edge toward the camera"""
    W, H = 12.7, 7.62; STEPS = (0., .45, .95, 1.5)
    def __init__(s, c, at, rot=0.):
        im = picture('card', 1905, 1143, CARD); mt = M_paper('cardm', im, (.86, .83, .76), .16, .8); s.nu, s.nv = 60, 44; s.uv = np.stack(np.meshgrid(np.linspace(0, 1, s.nu), np.linspace(0, 1, s.nv), indexing='ij'), -1).reshape(-1, 2); s.o = mesh('card', s.shape(0, 0), grid_faces(s.nu, s.nv), mt, True, c, s.uv); s.o.location = at; s.o.rotation_euler = (0, 0, rot); q = s.o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .028; s.o.shape_key_add(name='Basis')
        for i, a in enumerate(s.STEPS[1:]): k = s.o.shape_key_add(name=f'l{i+1}'); k.data.foreach_set('co', s.shape(a, 0).astype(np.float32).ravel())
        for n, tw in (('tw', .55),): k = s.o.shape_key_add(name=n); k.slider_min = -2; k.slider_max = 2; k.data.foreach_set('co', s.shape(0, tw).astype(np.float32).ravel())
    def shape(s, lift, tw):
        U, V = s.uv[:, 0]-.5, 1-s.uv[:, 1]; out = np.empty((len(U), 3)); n = 60; q = np.linspace(0, 1, n)
        ph = np.stack([(.03+.11*(u+.5)**2+(lift*(1+.10*u)+tw*u))*(1-np.exp(-q*3.2))/(1-math.exp(-3.2))+.10*lift*np.sin(q*4.) for u in np.linspace(-.5, .5, s.nu)]); dy, dz = -np.cumsum(np.sin(ph), 1)*s.H/n, -np.cumsum(np.cos(ph), 1)*s.H/n
        for i in range(s.nu): j = slice(i*s.nv, (i+1)*s.nv); out[j, 0] = U[j]*s.W; out[j, 1] = np.interp(V[j], q, np.r_[0, dy[i, 1:]])-.34*np.abs(U[j]*2)**2.6*V[j]**1.3-.16*(U[j] > 0)*(U[j]*2)**4*V[j]**3; out[j, 2] = np.interp(V[j], q, np.r_[0, dz[i, 1:]])
        return out
    def bend(s, a, tw=0., k=None):
        kb = s.o.data.shape_keys.key_blocks; a = max(0, a); S = s.STEPS
        for i in range(1, len(S)): w = clamp((a-S[i-1])/(S[i]-S[i-1])) if a <= S[i] else (clamp((S[i+1]-a)/(S[i+1]-S[i])) if i+1 < len(S) else 1.); kb[f'l{i}'].value = w; k is not None and kb[f'l{i}'].keyframe_insert('value', frame=k)
        kb['tw'].value = tw/.55; k is not None and kb['tw'].keyframe_insert('value', frame=k)
def binder(c, at, w=2.5):
    """a black binder clip over the edge of the drawer"""
    g = empty('clip', c, at); bk = Mat('clipb', base=(.012, .012, .013), rough=.32, coat=.3); bk.to('rough', smudge(bk, bk.coord('Object'), .34, .2, .8)); st = lib('clipw', lambda: M_metal('clipw', (.62, .61, .60), .22)); P = fillet([(-.10, -.95), (-.72, .22), (-.62, .42), (.62+1.0, .42), (.72+1.0, .22), (1.12, -.95)], .10, 5); V = np.array([(x, y, z) for y, z in P for x in (-w/2, w/2)]); o = mesh('clipb', V, grid_faces(len(P), 2), bk.m, True, c); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .07; o.parent = g
    for sg, y in ((-1, -.14),): p = catmull([(-.62, y, -.90), (-.60, y-.38, -.15), (-.42, y-.72, .95), (0, y-.86, 1.32), (.42, y-.72, .95), (.60, y-.38, -.15), (.62, y, -.90)], 10); v, f, _ = tube(p, .055, 10); h = mesh('clipw', v, f, st, True, c); h.parent = g
    return g
def flour_bag(c, at, rot, W=9.6, D=6.2, H=15.):
    """a five pound sack, a third gone, its top rolled down"""
    from mathutils import noise as N
    g = empty('bag', c, at); g.rotation_euler = (0, 0, rot); im = picture('bagp', 1100, 1500, BAG); mt = M_paper('bagm', im, (.80, .775, .70), .10, .72); nu, nv = 260, 170; a = np.arange(nu)/nu*TAU; t = np.linspace(0, 1, nv); A, T = np.meshgrid(a, t, indexing='ij'); ex = .42; cx, sx = np.sign(np.cos(A))*np.abs(np.cos(A))**ex, np.sign(np.sin(A))*np.abs(np.sin(A))**ex
    hw = W/2*(1+.035*np.sin(T*math.pi)+.05*smooth(.6, 1, T)); hd = D/2*(1+.10*np.sin(np.clip(T*1.5, 0, 1)*math.pi))*(1-.93*smooth(.52, .98, T)); hd *= 1-.35*smooth(.55, 1, T)*np.abs(cx)**6; X, Y, Z = hw*cx, hd*sx-1.2*smooth(.55, 1, T), H*T; P = np.stack([X, Y, Z], -1).reshape(-1, 3); nn = np.stack([cx*.4, sx, 0*T], -1).reshape(-1, 3); d = np.empty(len(P))
    for i, p in enumerate(P): b = Vector(p); v = N.voronoi(b*.42+Vector((3, 1, 0)))[0]; w = N.voronoi(b*1.0)[0]; d[i] = .34*(min(v[1]-v[0], .7)-.35)+.12*(min(w[1]-w[0], .5)-.2)+.10*N.fractal(b*.5, 1, 2, 3)
    P += nn*d[:, None]*(.35+.65*smooth(0, .12, T)).reshape(-1, 1); uv = np.stack([np.where(sx.ravel() < 0, P[:, 0]/W+.5, .02), T.ravel()*.98], -1); o = mesh('bag', P, grid_faces(nu, nv, True), mt, True, c, uv); o.parent = g
    s = np.linspace(0, 1, 90); q = s*TAU*1.7; R = .95-.30*s; pr = np.stack([-R*np.sin(q)-1.2-.25, H-.2+R*np.cos(q)-.55], -1); xs = np.linspace(-W/2*1.045, W/2*1.045, 60); V = np.array([(x+.12*math.sin(i*.4), y+.10*N.fractal(Vector((x*.6, i*.05, 1)), 1, 2, 3), z+.14*N.fractal(Vector((x*.5, i*.05, 7)), 1, 2, 3)) for x in xs for i, (y, z) in enumerate(pr)]); r = mesh('roll', V, grid_faces(60, 90), M_paper('bagr', None, (.80, .775, .70), .10, .72), True, c); k = r.modifiers.new('s', 'SOLIDIFY'); k.thickness = .03; r.parent = g; return g

# ------------------------------------------------------------------ cloth, solved outside Blender (4 seconds) because scipy and speed are there
def tumble(W=24., H=30., d=.32, seed=3, secs=1.6, sub=9, squeeze=(.80, .74), wave=(1.3, 1.1), top=2.6, thick=.20, crease=.9, rot=.25):
    """a linen cloth let go over a table (z = 0): position-based cloth with bending, friction and self collision, numpy only -> points [nu, nv, 3] at rest"""
    from scipy.spatial import cKDTree as KD
    r = np.random.default_rng(seed); nu, nv = int(W/d)+1, int(H/d)+1; I = np.arange(nu*nv).reshape(nu, nv); U, V = np.meshgrid((np.arange(nu)-(nu-1)/2)*d, (np.arange(nv)-(nv-1)/2)*d, indexing='ij'); p = r.uniform(0, math.tau, 8)
    ax, ay = U*squeeze[0], V*squeeze[1]; Z = top+wave[0]*np.sin(U*.55+V*.12+p[0])+wave[1]*np.sin(V*.46-U*.16+p[1])+.5*np.sin(U*1.05+V*.7+p[2])+.10*r.normal(0, 1, U.shape); X = np.stack([ax+.8*np.sin(V*.3+p[3]), ay+.8*np.sin(U*.33+p[4]), Z-Z.min()+.3], -1).reshape(-1, 3); q = X.copy(); c, s = math.cos(rot), math.sin(rot)
    C = []
    def add(a, b, L, k): C.append((a.ravel(), b.ravel(), L, k))
    for o in (0, 1): add(I[o:-1:2], I[o+1::2], d, 1.); add(I[:, o:-1:2], I[:, o+1::2], d, 1.)
    for o in (0, 1): add(I[o:-1:2, :-1], I[o+1::2, 1:], d*2**.5, .25); add(I[o:-1:2, 1:], I[o+1::2, :-1], d*2**.5, .25)
    for g, k in ((2, .10), (4, .035)):
        for o in range(2*g):
            sl = [i for i in range(nu-g) if (i//g) % 2 == o//g and i % g == o % g]; add(I[sl], I[[i+g for i in sl]], d*g, k); sl = [i for i in range(nv-g) if (i//g) % 2 == o//g and i % g == o % g]; add(I[:, sl], I[:, [i+g for i in sl]], d*g, k)
    dt = 1/60/sub; n = int(secs*60*sub); vel = np.zeros_like(X); ij = np.stack(np.unravel_index(np.arange(nu*nv), (nu, nv)), -1)
    for it in range(n):
        vel[:, 2] -= 981*dt*.6; vel *= .9965 if it < n*.6 else .985; q = X+vel*dt
        for a, b, L, k in C:
            e = q[b]-q[a]; l = np.sqrt((e*e).sum(1))+1e-9; g = np.where((l > L) | (L <= d*1.01), 1., 1.)*k; m = (.5*g*(l-L)/l)[:, None]*e; q[a] += m; q[b] -= m
        if it % 3 == 0:
            P = KD(q).query_pairs(thick, output_type='ndarray')
            if len(P):
                k = np.abs(ij[P[:, 0]]-ij[P[:, 1]]).max(1) > 1; P = P[k]; e = q[P[:, 1]]-q[P[:, 0]]; l = np.sqrt((e*e).sum(1))+1e-9; m = (.5*.6*(thick-l)/l)[:, None]*e; np.add.at(q, P[:, 0], -m); np.add.at(q, P[:, 1], m)
        low = q[:, 2] < .06; q[low, 2] = .06; fr = q[low, :2]-X[low, :2]; q[low, :2] = X[low, :2]+fr*.25; vel = (q-X)/dt; vel = np.clip(vel, -90, 90); X = q
    X = X.reshape(nu, nv, 3); x, y = X[..., 0].copy(), X[..., 1].copy(); X[..., 0], X[..., 1] = c*x-s*y, s*x+c*y; return X
def cloth_rest(key, **kw):
    """resting shape of a dropped cloth, solved once with the project's other Python and kept in cache"""
    fp = f'{CACHE}/{key}.npy'
    if not os.path.exists(fp):
        import inspect, subprocess; q = subprocess.run([os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/.venv/bin/python', '-c', 'import numpy as np, math\n'+inspect.getsource(tumble)+f'\nnp.save({fp!r}, tumble(**{kw!r}))'], capture_output=True, text=True)
        if q.returncode: raise RuntimeError(q.stderr[-900:])
    return np.load(fp)

# ------------------------------------------------------------------ small things
def egg(c, at, seed, r=2.18, rot=(0, 0, 0)):
    def shell():
        m = Mat('eggshell', rough=.48, sss=.10, sss_scale=.20, spec=.4); m.set('sss_r', (1, .62, .42)); o = m.coord('Object'); a = m.noise(o, .55, 4, .6); sp = m.ramp(m.noise(o, 5.5, 3, .6), [(.66, 0), (.74, 1)]); v = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 13.}).outputs['Distance']; c0 = m.mix(a, (.50, .300, .185), (.62, .405, .275)); m.to('base', m.mix(m.math('MULTIPLY', sp, .5), c0, (.30, .13, .065))).to('Normal', m.bump(m.math('ADD', m.math('MULTIPLY', v, .6), m.noise(o, 3., 3)), .22, .012)); m.to('rough', smudge(m, o, .50, .16, .5)); return m.m
    A, T = sphere_pts(96, 64); z = -np.cos(T)*1.30; w = np.sin(T)*(1-.155*z); w *= np.where(z > 0, 1-.03*z, 1); P = np.stack([w*np.cos(A), w*np.sin(A), z], -1).reshape(-1, 3)*r; o = mesh('egg', P, grid_faces(96, 64, True), lib('eggm', shell), True, c); o.location = (at[0], at[1], at[2]+r*.985); o.rotation_euler = rot; return o
def cinnamon(c, at, rot, L=8.6, seed=0):
    """a quill: thin bark rolled from both edges"""
    def bark():
        m = Mat('bark', rough=.80, spec=.2); o = m.coord('UV'); a = m.noise(m.mapping(o, (.5, 7, 1)), 1.2, 5, .7, .3); b = m.noise(m.mapping(o, (.12, 26, 1)), 1.5, 3, .6); d = m.noise(m.coord('Object'), 7, 3, .7); c0 = m.mix(m.ramp(a, [(.32, 0), (.70, 1)]), (.045, .021, .012), (.200, .108, .058)); c0 = m.mix(m.ramp(b, [(.60, 0), (.72, .6)]), c0, (.34, .215, .13)); m.to('base', c0).to('Normal', m.bump(m.math('ADD', a, m.math('ADD', m.math('MULTIPLY', b, .5), m.math('MULTIPLY', d, .3))), .6, .03)); return m.m
    r = np.random.default_rng(seed); q = np.linspace(-1, 1, 150); sg = np.sign(q); u = np.abs(q); ph = -math.pi/2+sg*u*TAU*1.22; R = .40-.27*u; X = sg*.36*(1-.10*u)+R*np.cos(ph)*sg*0+R*np.cos(np.where(sg > 0, ph, math.pi-(-math.pi/2+u*TAU*1.22)+0)); X = np.where(sg > 0, .36-R*np.sin(u*TAU*1.22)*-1, -.36-R*np.sin(u*TAU*1.22)); Z = .42-R*np.cos(u*TAU*1.22); n = 70; s = np.linspace(0, 1, n); V, UV = [], []
    for i in range(n):
        k = .86+.09*math.sin(s[i]*5+seed)+.035*math.sin(s[i]*17)+.03*math.sin(s[i]*41+seed); e = (.22*np.sin(q*7+seed)+.10*np.sin(q*19+seed*2))*(1 if i in (0, n-1) else .4 if i in (1, n-2) else 0); bx = .18*math.sin(s[i]*3+seed); V += [((s[i]-.5)*L+e[j], X[j]*k+bx, Z[j]*k) for j in range(150)]; UV += [(s[i]*L, q[j]*3) for j in range(150)]
    o = mesh('quill', V, grid_faces(n, 150), lib('barkm', bark), True, c, UV); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .075; o.location = at; o.rotation_euler = rot; return o
def butter(c, at, rot):
    """a cut stick on its opened wrapper"""
    g = empty('butter', c, at); g.rotation_euler = (0, 0, rot); m = Mat('buttr', rough=.36, sss=.55, sss_scale=.35, spec=.45); m.set('sss_r', (1, .72, .30)); o = m.coord('Object'); a = m.noise(o, .9, 4, .6); m.to('base', m.mix(a, (.80, .625, .300), (.86, .715, .400))).to('Normal', m.bump(m.math('ADD', a, m.math('MULTIPLY', m.noise(m.mapping(o, (.4, 6, 6)), 2., 3), .25)), .35, .05)); b = rbox('stick', (8.2, 3.2, 3.1), .24, m.m, c, 5, (.8, 0, 1.62)); u = b.modifiers.new('u', 'SUBSURF'); u.subdivision_type = 'SIMPLE'; u.levels = u.render_levels = 4; tx = bpy.data.textures.new('dent', 'CLOUDS'); tx.noise_scale = 1.9; tx.noise_depth = 4; q = b.modifiers.new('d', 'DISPLACE'); q.texture = tx; q.strength = .34; q.mid_level = .5; b.parent = g; p = rbox('pat', (.75, 3.1, 3.0), .16, m.m, c, 4, (-4.9, .4, .48), (0, 1.42, .10)); p.parent = g
    im = picture('wrap', 1200, 900, "im.paste((236, 233, 224), (0, 0, W, H)); D = ImageDraw.Draw(im)\nfor k in range(9): x = 100+k*125; D.line((x, 250, x, 420), fill=(40, 74, 128), width=6); D.text((x+62, 320), str(k+1), font=font('sans', 44), fill=(40, 74, 128), anchor='mm'); D.text((x+62, 375), 'TBSP', font=font('sans', 24), fill=(40, 74, 128), anchor='mm')\nD.text((W/2, 620), 'salted butter', font=font('serif', 64), fill=(170, 44, 34), anchor='mm')"); mt = M_paper('wrapm', im, (.84, .83, .79), .30, .42); nu, nv = 130, 110; U, V = np.meshgrid(np.linspace(-.5, .5, nu), np.linspace(-.5, .5, nv), indexing='ij'); x, y = U*13.6, V*10.8; r = rnoise(np.stack([x, y, 0*x], -1).reshape(-1, 3), .55, 3, 4).reshape(x.shape); q = np.maximum(np.maximum(np.abs(x-.2)-4.9, np.abs(y)-1.75), 0); z = .03+.75*smooth(0, 2.6, q)*(.55+.9*r)+.25*np.abs(np.sin(x*1.9+r*4))*smooth(0, 1.6, q)*.5+.9*smooth(2.4, 5.5, np.abs(y))*smooth(-2, 3, x*np.sign(y)); w = mesh('wrap', np.stack([x, y, np.maximum(z, .015)], -1).reshape(-1, 3), grid_faces(nu, nv), mt, True, c, np.stack([U+.5, V+.5], -1).reshape(-1, 2)); s = w.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; w.parent = g; return g
def spoons(c, at, rot, mat):
    """three measuring spoons on a ring"""
    g = empty('spoons', c, at); g.rotation_euler = (0, 0, rot)
    for k, (r, a, L) in enumerate(((2.15, .0, 8.6), (1.62, .40, 8.2), (1.25, -.42, 7.8))):
        q = empty('sp', c, (0, 0, .05+.16*k), g); q.rotation_euler = (0, -.012*k, a); n, m = 48, 14; A, T = np.meshgrid(np.arange(n)/n*TAU, np.linspace(0, math.pi/2, m), indexing='ij'); P = np.stack([L+r*np.sin(T)*np.cos(A), r*.86*np.sin(T)*np.sin(A), .72*r*(1-np.cos(T))], -1).reshape(-1, 3); b = mesh('spb', P, grid_faces(n, m, True), mat, True, c); s = b.modifiers.new('s', 'SOLIDIFY'); s.thickness = .09; b.parent = q
        u = np.linspace(0, 1, 40); wi = np.interp(u, [0, .08, .2, .8, 1], [.35, .62, .55, .42, .62]); zz = .06+(.72*r-.02)*smooth(.55, 1, u)+.12*np.sin(u*3); V = [(u[i]*(L-r*.94), e*wi[i], zz[i]+.05*abs(e)) for i in range(40) for e in (-1, -.5, 0, .5, 1)]; h = mesh('sph', V, grid_faces(40, 5), mat, True, c); s = h.modifiers.new('s', 'SOLIDIFY'); s.thickness = .10; h.parent = q
    a = np.linspace(0, TAU, 60, endpoint=False); v, f, _ = tube(np.stack([.95*np.cos(a)-.35, .95*np.sin(a), .22+.18*np.sin(a)], -1), .06, 8, True); o = mesh('ring', v, f, mat, True, c); o.parent = g; return g

# ------------------------------------------------------------------ cabinet and room
def M_cab(name='cab', smear=None, wear=False):
    """brushed sage paint over wood, rubbed at the edges; optional picture of floury fingers"""
    m = Mat(name, rough=.40, spec=.5); o = m.coord('Object'); a = m.noise(o, .05, 3); br = m.noise(m.mapping(o, (.10, 5, 5)), 1.6, 3, .6); c = m.mix(m.math('MULTIPLY', a, .7), (.215, .238, .178), (.165, .186, .138)); c = m.mix(m.math('MULTIPLY', m.ramp(m.noise(o, .8, 5, .7), [(.58, 0), (.75, 1)]), .22), c, (.12, .125, .085)); edge_wear(m, c, (.50, .44, .33), .14, .75) if wear else m.to('base', c); m.to('rough', smudge(m, o, .42, .24, .12)).to('Normal', m.bump(br, .22, .02))
    if smear is not None: p = sep(m, o); w, h = smear[1:]; uv = comb(m, m.math('MULTIPLY_ADD', p[0], 1/w, .5), m.math('MULTIPLY_ADD', p[2], 1/h, .5), 0.); t = m.n('ShaderNodeTexImage', {'Vector': uv}, image=smear[0], extension='CLIP').outputs[0]; g = m.math('MULTIPLY', t, m.ramp(m.noise(o, 14., 4, .7), [(.40, .15), (.60, 1)])); base = m.b.inputs['Base Color'].links[0].from_socket; m.to('base', m.mix(g, base, (.74, .715, .65)))
    return m.m
def cabinet(c, y, brass):
    """stands on the counter: a row of drawers, doors above. Its front is the plane y"""
    pt = M_cab(); x0, x1 = -17.4, 92.; W = 36.; DZ = (1.05, 8.65); im = picture('smear', 1440, 304, "im.paste((0, 0, 0), (0, 0, W, H)); D = ImageDraw.Draw(im)\nfor x, y, a, l in ((170, 96, .3, 60), (212, 74, .2, 74), (256, 70, .05, 66), (298, 88, -.1, 50), (1010, 60, 0, 50), (1050, 52, 0, 40)):\n    for k in range(int(l)): v = int(210*(1-k/l)**.7); D.ellipse((x+a*k*2-15, y+k*1.6-19, x+a*k*2+15, y+k*1.6+19), fill=(v, v, v)) if k % 3 == 0 else None\nim = im.filter(ImageFilter.GaussianBlur(5))", 'Non-Color'); fr = M_cab('cabf', (im, W, DZ[1]-DZ[0]), True)
    b = lambda n, sx, sy, sz, x, yy, z, mt=pt, r=.12, rot=(0, 0, 0): rbox(n, (sx, sy, sz), r, mt, c, 3, (x, yy, z), rot); dk = Mat('gapdark', base=(.012, .010, .008), rough=.9).m
    b('back', x1-x0-.4, 1, 74, (x0+x1)/2, y+20, 38, dk, 0); b('inner', x1-x0-1, 1, 9, (x0+x1)/2, y+5, 5, dk, 0); b('side', 2., 21, 75, x0+1., y+10.6, 37.6); b('plinth', x1-x0, 2., .95, (x0+x1)/2, y+1.0, .48); b('rail1', x1-x0, 2., 2.2, (x0+x1)/2, y+1., 9.95); b('rail2', x1-x0, 2., 5., (x0+x1)/2, y+1., 72.5); b('crown', x1-x0+5, 24, 3., (x0+x1)/2, y+9.5, 76.4, pt, .8)
    x = x0+2.2; s_ = []
    for i in range(3):
        out = (.55, .0, .12)[i]; yaw = (.006, 0, -.004)[i]; w = W if i == 0 else 33.; d = b('drawer', w, 1.9, DZ[1]-DZ[0], x+w/2, y+.95-out, (DZ[0]+DZ[1])/2, fr if i == 0 else pt, .16, (0, 0, yaw)); s_.append(d)
        for q in (-.442, .442): k = lathe('knob', fillet([(0, 0), (.62, 0), (.62, .16), (.34, .40), (.36, 1.0), (.98, 1.45), (1.02, 1.85), (0, 2.12)], [0, .06, .06, .25, .25, .25, .4, 0], 6), brass, 64, c); k.location = (x+w/2+q*w, y-out-.02, (DZ[0]+DZ[1])/2+.1); k.rotation_euler = (math.pi/2, 0, 0); k.scale = (.84,)*3
        x += w; b('stile', 2.2, 2., 9., x+1.3, y+1.02, 5.); x += 2.6
    b('stileL', 2.2, 2., 75, x0+1.1, y+1., 37.5); xx = x0+2.4
    for i in range(4):
        w = 26.; op = (0, .05, 0, 0)[i]; z0, z1 = 11.3, 69.6
        for sx in (0, 1): b('st', 4.6, 2., z1-z0, xx+2.3+sx*(w-4.6), y+1.-op*sx*w, (z0+z1)/2)
        for z in (z0+2.3, z1-2.3, (z0+z1)/2): b('rl', w-9.2, 1.9, 4.6 if z != (z0+z1)/2 else 1.6, xx+w/2, y+1.-op*w/2, z)
        gm = lib('cabglass', lambda: Mat('cabgl', base=(.03, .032, .03), rough=.06, spec=.6).m); b('gl', w-9, .3, z1-z0-9, xx+w/2, y+1.3-op*w/2, (z0+z1)/2, gm, 0); k = lathe('kn', fillet([(0, 0), (.6, 0), (.35, .5), (1., 1.4), (0, 2.)], .2, 5), brass, 32, c); k.location = (xx+w-2.3 if i % 2 == 0 else xx+2.3, y-.1, 24); k.rotation_euler = (math.pi/2, 0, 0); xx += w+.3
    return s_
def toaster(c, at, rot, st):
    g = empty('toaster', c, at); g.rotation_euler = (0, 0, rot); bk = M_black('tblk', .42, (.02, .02, .02)); P = [rbox('tb', (27, 15.5, 16.2), 3.2, st, c, 8, (0, 0, 9.6)), rbox('tf', (25.5, 14, 2.2), .8, bk, c, 4, (0, 0, 1.2)), rbox('lev', (.9, 2.6, 1.1), .3, bk, c, 3, (-14.2, 0, 13.)), rbox('slot', (.25, 1.1, 8.), .1, bk, c, 2, (-13.55, 0, 10.5))]+[rbox('s', (21, 2.6, .5), .2, bk, c, 2, (0, y, 17.5)) for y in (-3.2, 3.2)]+[cyl('dial', 1.5, 1.1, bk, c, (-13.3, 4.6, 5.4), .15, 40, (0, -math.pi/2, 0))]; parent(P, g); return g
def room_and_light(s, c):
    wall = M_wall('kwall', (.52, .485, .41)); white = M_paint('kwhite', (.60, .57, .49), .42); brass = lib('brassk', lambda: M_metal('brassk', (.62, .42, .18), .28, .3, 'Z', .55, (.20, .11, .05))); s.brass = brass; steel = lib('steelk', lambda: M_metal('steelk', (.58, .575, .56), .20, .6, 'Z')); WX, WY = -118., 38.
    K_z = 172.; window(c, 'x', WX, (-88, -4), (7, 128), wall, white, (2, 3), depth=13., bar=2.0, casing=7., ext=(-330, WY, -91, K_z)); rbox('wallB', (360, 8, K_z+91), 0, wall, c, 1, (60, WY+4, (K_z-91)/2)); rbox('wallR', (8, 380, K_z+91), 0, wall, c, 1, (236, -146, (K_z-91)/2)); rbox('wallF', (360, 8, K_z+91), 0, wall, c, 1, (60, -334, (K_z-91)/2)); rbox('ceil', (370, 390, 6), 0, M_wall('kceil', (.60, .575, .52)), c, 1, (60, -146, K_z+3)); rbox('floor', (370, 390, 4), 0, M_timber('kfloor', (.34, .20, .105), (.13, .065, .03), 9., 0, .3, .32, 0., 1., 5.), c, 1, (60, -146, -93))
    ti = M_glaze('ztile', (.63, .60, .51), .35, .12); K.tiles(c, WX, x1 := -16.5, 0, 53, WY-.9, ti, seed=4)
    # the unlit side of the room: only polished steel ever looks at it
    pt = lib('kpaint', lambda: M_paint('kpaint', (.215, .238, .178))); wd = lib('kwood', lambda: M_timber('kwood', (.30, .165, .085), (.10, .05, .025), 15.)); rbox('fridge', (78, 70, 178), 3., white, c, 4, (190, -8, -2)); rbox('tall', (60, 170, 215), .5, pt, c, 2, (205, -225, 16)); rbox('table', (150, 84, 4), .5, wd, c, 3, (40, -215, -17)); rbox('door', (86, 6, 205), .5, wd, c, 2, (-20, -328, 12)); rbox('pict', (50, 3, 64), .5, wd, c, 2, (95, -328, 72)); rbox('base', (350, 60, 84), .3, pt, c, 2, (58, 6, -46))
    for x, y in ((-28, -180), (-28, -250), (108, -180), (108, -250)): rbox('leg', (5, 5, 74), .4, wd, c, 2, (x, y, -56))
    # what is outside: only ever a blur in steel
    m = Mat('outside', base=(0, 0, 0), rough=1); o = sep(m, m.coord('Object')); n = m.noise(m.coord('Object'), .018, 5, .65); h = m.math('ADD', m.math('MULTIPLY', o[2], .0055), m.math('MULTIPLY', n, .9)); e = m.n('ShaderNodeEmission', {'Color': m.ramp(h, [(.30, (.045, .055, .035)), (.56, (.17, .20, .12)), (.66, (.62, .74, .86)), (1., (.95, 1., 1.05))]), 'Strength': 4.}); m.t.links.new(e.outputs[0], m.o.inputs[0]); q = rbox('outside', (2, 700, 520), 0, m.m, c, 1, (-420, -20, 60)); q.visible_diffuse = False; q.visible_shadow = False
    dm = Mat('doorlight', base=(0, 0, 0), rough=1); z_ = sep(dm, dm.coord('Object')); de = dm.n('ShaderNodeEmission', {'Color': (1., .86, .68), 'Strength': dm.math('MULTIPLY', dm.ramp(dm.math('MULTIPLY_ADD', z_[2], .005, .5), [(0, .35), (.55, 1.), (1., .55)]), 1.1)}); dm.t.links.new(de.outputs[0], dm.o.inputs[0])
    for q in (rbox('doorA', (4, 74, 196), 0, dm.m, c, 1, (231, -92, 8)), rbox('doorB', (62, 4, 150), 0, dm.m, c, 1, (150, -329, 40))): q.visible_diffuse = False; q.visible_shadow = False
    lin = M_cloth('blind', (.74, .69, .59), .12, None, .55); U, V = np.meshgrid(np.linspace(-87, -5, 60), np.linspace(98, 130, 30), indexing='ij'); b = mesh('blind', np.stack([-121.5+.5*np.sin(V*.35)*np.sin(U*.05), U, V], -1).reshape(-1, 3), grid_faces(60, 30), lin, True, c, np.stack([U, V], -1).reshape(-1, 2)); rbox('blindbar', (1.4, 80, 2.4), .4, white, c, 3, (-121.5, -46, 98))
    s.sun = sun(-164, 30, 8.3, (1., .82, .60), .022); s.sky = window_glow((WX+3, -46, 62), (110, 80), (10, 0, 0), 205000, (.66, .82, 1.)); s.sky.visible_glossy = False
    # things on the counter beyond the cabinet
    toaster(c, (-46, 28, 0), .10, steel); cord = tube(catmull([(-24.5, 30, 2.2), (-21, 32, .4), (-19.5, 28, .35), (-22, 25.5, .35), (-24, 33, .4), (-23, 36.6, 8), (-22.6, 36.3, 15)], 14), .30, 10); mesh('cord', cord[0], cord[1], M_black('cordm', .5, (.03, .03, .028)), True, c); pl = M_paint('platem', (.66, .63, .55), .35); rbox('plate', (7.2, .5, 11.6), .15, pl, c, 3, (-22.6, 36.4, 17)); [rbox('sock', (3.4, .3, 2.8), .5, M_paint('sockm', (.55, .52, .45), .3), c, 3, (-22.6, 36.1, 17+k)) for k in (-2.1, 2.1)]; rbox('plug', (2.4, 2.6, 2.6), .5, M_black('plugm', .5, (.03, .03, .028)), c, 3, (-22.6, 35., 15))
    ce = room.M_ceramic('crock', (.62, .575, .48), (.25, .18, .12), .24, .42); K.bowl(c, (-27.5, 28.2, 0), 6.6, 14., ce); r = np.random.default_rng(6)
    for i in range(7): a = r.uniform(0, TAU); p = tube(np.array([(-27.5+2*math.cos(a), 28.2+2*math.sin(a), 2), (-27.5+6.4*math.cos(a), 28.2+6.4*math.sin(a), r.uniform(25, 32))]), .6, 10); mesh('ut', p[0], p[1], wd if i % 3 else steel, True, c); q = lathe('sp', [(0, -4), (1.6, -3), (2.6, 0), (2.1, 3), (0, 4)], wd if i % 3 else steel, 24, c); q.scale = (1, .35, 1); q.location = (-27.5+7*math.cos(a), 28.2+7*math.sin(a), 31)
    pr = lathe('ptowel', fillet([(2., .9), (6.2, .9), (6.2, 28.6), (2., 28.6)], .12, 4), M_cloth('ptm', (.74, .725, .68), .25), 96, c); pr.location = (-84, 24, 0); q = lathe('ptst', fillet([(0, 0), (7.4, 0), (7.4, .8), (.8, 1.0), (.8, 32), (1.6, 33), (0, 34.4)], .25, 5), wd, 64, c); q.location = (-84, 24, 0); room.mug((-34, 19, 0), c, room.M_ceramic('kmug', (.13, .19, .24), (.06, .08, .10), .22, .5), 4.1, 9., 2.4)
    for i in range(2): K.jar(c, (-50+i*2.6, 33-i*1.5, 0) if 0 else (-98+i*11, 30, 0), 4.6, 15, (.6, .5)[i], ((.46, .30, .14), (.70, .64, .50))[i], brass)
    K.board((-52, 34.6, 14.5), c, (24, 33, 2), 0).rotation_euler = (1.42, 0, .05)

# ------------------------------------------------------------------ the third script: an empty carton, half a lemon, a cup of milk
def unit(v): v = np.asarray(v, float); return v/np.linalg.norm(v, axis=-1, keepdims=True)
def quad_patch(P, Q, n=22, m=None):
    """bilinear patch over the corners P0..P3 with the flat print position Q0..Q3 of each corner -> verts, faces, uv"""
    m = m or n; u, v = np.meshgrid(np.linspace(0, 1, n+1), np.linspace(0, 1, m+1), indexing='ij'); w = [((1-u)*(1-v))[..., None], (u*(1-v))[..., None], (u*v)[..., None], ((1-u)*v)[..., None]]
    return sum(a*np.asarray(p, float) for a, p in zip(w, P)).reshape(-1, 3), grid_faces(n+1, m+1), sum(a*np.asarray(q, float) for a, q in zip(w, Q)).reshape(-1, 2)
def tri_patch(P, Q, n=22):
    """the same over a triangle"""
    I = {}; W = []
    for i in range(n+1):
        for j in range(n+1-i): I[i, j] = len(W); W.append((1-(i+j)/n, i/n, j/n))
    F = [(I[i, j], I[i+1, j], I[i, j+1]) for i in range(n) for j in range(n-i)]+[(I[i+1, j], I[i+1, j+1], I[i, j+1]) for i in range(n) for j in range(n-i-1)]
    return np.array(W)@np.asarray(P, float), F, np.array(W)@np.asarray(Q, float)
class Carton:
    """a half-pint gable-top of paperboard (one cup, what the recipe asks for), W wide and h to the shoulder, the right half of its top pulled open into a spout the way the real one opens: every panel keeps its own flat shape and only turns about its creases. Origin = middle of the base; the word is on the -y side, the spout on +x"""
    W, H, S, FIN = 4.2, 5.72, 2.68, .82
    def __init__(s, c):
        W, h, sl, f = s.W, s.H, s.S, s.FIN; a = W/2; top = h+math.sqrt(sl*sl-a*a); full = h+sl+f; V = Vector
        LF, RF, RB, LB = (np.array(q, float) for q in ((-a, -a, h), (a, -a, h), (a, a, h), (-a, a, h))); L0, M = np.array([-a, 0, top]), np.array([-.10*a, 0, top]); k = 1.10*a
        def spout(ph):
            q0 = np.array([a, 0, top]); ax = unit(M-RF); d = q0-RF; Q = RF+d*math.cos(ph)-np.cross(ax, d)*math.sin(ph)+ax*(ax@d)*(1-math.cos(ph))      # the front roof turned outward about the crease shoulder - middle of the ridge
            th = np.linspace(-1.2, 1.9, 6000); A = np.stack([a+sl*np.sin(th), 0*th, h+sl*np.cos(th)], -1); e = np.linalg.norm(A-Q, axis=1)-a; j = np.nonzero(np.diff(np.sign(e)))[0]; return Q, (A[j[-1]] if len(j) else None)
        best = max((p for p in np.linspace(.1, 1.6, 300) if spout(p)[1] is not None), default=.5); Q, A = spout(best*.76); QB = Q*[1, -1, 1]; s.tip, s.mouth = A, (M+Q+A+QB)/4; s.M = M; s.Q = Q
        P = []; X = lambda i, x, z: (i*W+x+a, z)                                                                                                            # flat print position: panel i, x across it from its middle, z up it
        for i, (p, q) in enumerate(((LF, RF), (RF, RB), (RB, LB), (LB, LF))): P.append(quad_patch([p*[1, 1, 0], q*[1, 1, 0], q, p], [X(i, -a, 0), X(i, a, 0), X(i, a, h), X(i, -a, h)], 22, 34))
        r = h+sl; mx = M[0]
        e_ = np.array([0, .052, 0]); MF, MB = M-e_, M+e_; P += [quad_patch([LF, RF, MF, L0-e_], [X(0, -a, h), X(0, a, h), X(0, mx, r), X(0, -a, r)]), tri_patch([RF, Q, MF], [X(0, a, h), X(0, a, r), X(0, mx, r)]), quad_patch([RB, LB, L0+e_, MB], [X(2, -a, h), X(2, a, h), X(2, a, r), X(2, -mx, r)]), tri_patch([RB, MB, QB], [X(2, -a, h), X(2, -mx, r), X(2, -a, r)]),
              tri_patch([RF, RB, A], [X(1, -a, h), X(1, a, h), X(1, 0, r)]), tri_patch([RF, A, Q], [X(1, -a, h), X(1, 0, r), X(1, -a, r)]), tri_patch([RB, QB, A], [X(1, a, h), X(1, a, r), X(1, 0, r)])]
        P.append(tri_patch([LB, LF, np.array([-.04, 0, top-.02])], [X(3, -a, h), X(3, a, h), X(3, 0, r)]))        # the left side is still folded in; the two flaps behind it cannot be seen
        # the strip that was glued: still shut on the left, torn apart and splayed on the right
        up = np.array([0, 0, f]); fo = unit(np.array([.10, -.62, .78]))*f; fa = unit(np.array([.80, 0, .60]))*f; fq = unit(np.array([.46, -.52, .72]))*f; mb = np.array([1, -1, 1])
        P += [quad_patch([L0-e_, MF, MF+up*.96, L0+up-e_], [X(0, -a, r), X(0, mx, r), X(0, mx, full), X(0, -a, full)], 22, 8), quad_patch([MB, L0+e_, L0+up+e_, MB+up*.96], [X(2, -mx, r), X(2, a, r), X(2, a, full), X(2, -mx, full)], 22, 8),
              quad_patch([MF, Q, Q+fq, MF+up*.96], [X(0, mx, r), X(0, a, r), X(0, a, full), X(0, mx, full)], 22, 8), quad_patch([QB, MB, MB+up*.96, QB+fq*mb], [X(2, -a, r), X(2, -mx, r), X(2, -mx, full), X(2, -a, full)], 22, 8), quad_patch([Q, A, A+fa, Q+fq], [X(1, -a, r), X(1, 0, r), X(1, 0, full), X(1, -a, full)], 22, 8), quad_patch([A, QB, QB+fq*mb, A+fa], [X(1, 0, r), X(1, a, r), X(1, a, full), X(1, 0, full)], 22, 8)]
        P.append(quad_patch([(-a, a, 0), (a, a, 0), (a, -a, 0), (-a, -a, 0)], [X(3, -a, .2), X(3, -a+.1, .2), X(3, -a+.1, .3), X(3, -a, .3)], 22)); n0 = np.r_[0, np.cumsum([len(p[0]) for p in P])]; v, uv = np.vstack([p[0] for p in P]), np.vstack([p[2] for p in P]); F = [tuple(int(j)+int(n0[i]) for j in q) for i, p in enumerate(P) for q in p[1]]
        # torn upper edge, thumb dents, tired board
        r_ = np.random.default_rng(4); z_ = uv[:, 1]; tear = (z_ > r+.30)*smooth(r+.30, full, z_)*(v[:, 0] > mx+.1); n1 = rnoise(np.stack([uv[:, 0]*1., 0*z_, 0*z_], -1), 5., 7, 4); n2 = rnoise(np.stack([uv[:, 0]*1., 0*z_+9, 0*z_], -1), 1.3, 3, 2); v = v-(tear*(.10+.20*np.abs(n1)+.16*np.clip(n2+.1, 0, 1)))[:, None]*unit(v-(v+[0, 0, -1.]))
        N = np.stack([rnoise(v*[1, 1, .8]+[0, 0, 11*i], .30, 21+i, 3) for i in range(3)], -1); k_ = smooth(.0, 1.6, v[:, 2])[:, None]; v = v+N*.17*k_
        for p, d, w, amp in (((-.55, -a, 4.1), (0, 1, 0), (1.15, .5, 1.6), .27), ((1.15, -a, 2.6), (0, 1, 0), (.7, .5, 1.1), .12), ((a, .4, 4.6), (-1, 0, 0), (.5, .9, 1.4), .22), ((-a, -.3, 4.4), (1, 0, 0), (.5, 1.0, 1.3), .14), ((-a, -a, 5.9), (.7, .7, 0), (.6, .6, .5), .18)):
            q = (v-np.array(p, float))/w; v = v+(amp*np.exp(-(q*q).sum(1)))[:, None]*np.array(d, float)
        o = mesh('cartonb', v, F, None, False, c, uv/[4*W, full]); s.ob = o; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.012); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=.0005); [setattr(q, 'smooth', True) for q in bm.faces]; bm.to_mesh(o.data); bm.free(); o.data.set_sharp_from_angle(angle=math.radians(24))
        o.data.materials.append(s.ink(W, full, h, sl, f)); o.data.materials.append(s.lining()); o.data.materials.append(s.board()); b = o.modifiers.new('b', 'BEVEL'); b.width = .045; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(38); b.use_clamp_overlap = True; b.miter_outer = 'MITER_ARC'; q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .046; q.offset = -1.; q.material_offset = 1; q.material_offset_rim = 2; q.use_even_offset = False
        s.rest = np.array([tuple(q) for q in v]); o.rotation_mode = 'QUATERNION'
    def ink(s, W, full, h, sl, f):
        px = 164; w, hh = int(4*W*px), int(full*px); img = picture('carton10', w, hh, f"""Pw, Y = W/4, lambda z: H-{px}*(z*{h/7.1} if z <= 7.1 else {h}+(z-7.1)*{(sl+f)/3.92})
blue, red, ink, cream = (38, 74, 120), (186, 54, 44), (70, 72, 78), (240, 235, 221)
D.rectangle((0, 0, W, H), fill=cream); D.rectangle((0, 0, W, Y(7.05)), fill=blue); D.rectangle((0, Y(7.05), W, Y(7.05)+16), fill=red); D.rectangle((0, Y(1.0), W, H), fill=blue); D.rectangle((0, Y(1.0)-26, W, Y(1.0)-14), fill=blue)
for i in (0, 2):
    x = (i+.5)*Pw; D.text((x, Y(6.12)), 'BUTTER', font=font('serif', 172), fill=blue, anchor='mm'); D.text((x, Y(4.84)), 'MILK', font=font('serif', 212), fill=blue, anchor='mm'); D.line((x-250, Y(3.86), x+250, Y(3.86)), fill=red, width=10); D.text((x, Y(3.34)), 'cultured  .  low fat', font=font('sans', 50), fill=ink, anchor='mm'); D.text((x, Y(2.46)), 'HALF PINT', font=font('sans', 74), fill=red, anchor='mm'); D.text((x, Y(1.90)), '236 mL', font=font('sans', 40), fill=ink, anchor='mm'); D.text((x, Y(7.1+1.25)), 'Buttermilk', font=font('serif', 120), fill=cream, anchor='mm'); D.text((x, Y(.5)), 'KEEP COLD  .  SHAKE WELL', font=font('sans', 34), fill=cream, anchor='mm')
x = 1.5*Pw; x0 = x-240; D.rectangle((x0, Y(6.3), x0+480, Y(2.3)), outline=ink, width=5); D.text((x0+20, Y(6.0)), 'Nutrition Facts', font=font('sans', 58), fill=ink, anchor='lm')
for j, (p, q) in enumerate((('Serving', '1 cup'), ('Calories', '98'), ('Total Fat', '2 g'), ('Sodium', '257 mg'), ('Total Carb', '12 g'), ('Protein', '8 g'), ('Calcium', '284 mg'))): y = Y(5.62-j*.45); D.line((x0+16, y-32, x0+464, y-32), fill=ink, width=3); D.text((x0+20, y), p, font=font('sans', 36), fill=ink, anchor='lm'); D.text((x0+460, y), q, font=font('sans', 36), fill=ink, anchor='rm')
D.text((x, Y(1.6)), 'Grade A  .  pasteurized', font=font('sans', 36), fill=ink, anchor='mm')
x = 3.5*Pw; D.text((x, Y(5.9)), 'For tender biscuits,', font=font('serif', 62), fill=blue, anchor='mm'); D.text((x, Y(5.4)), 'pancakes and rolls.', font=font('serif', 62), fill=blue, anchor='mm'); D.rectangle((x-190, Y(3.6), x+190, Y(2.0)), fill=(250, 250, 246)); q = np.random.default_rng(3); b = x-165
while b < x+160: g = int(q.integers(3, 11)); D.rectangle((b, Y(3.5), b+g, Y(2.2)), fill=(20, 20, 24)); b += g+int(q.integers(3, 10))
D.text((x, Y(4.4)), 'BEST BY  JAN 12', font=font('mono', 44), fill=(30, 30, 40), anchor='mm')
"""); ms = picture('cartonwet11', w//2, hh//2, f"""from PIL import ImageFilter
D.rectangle((0, 0, W, H), fill=(0, 0, 0)); P_, Y = W/4, lambda z: H-{px/2}*(z*{h/7.1} if z <= 7.1 else {h}+(z-7.1)*{(sl+f)/3.92}); q = np.random.default_rng(8); x = 1.5*P_
def blob(cx, cy, rx, ry, v=255, n=16): D.polygon([(cx+rx*(1+.28*q.normal())*math.cos(a), cy+ry*(1+.28*q.normal())*math.sin(a)) for a in np.linspace(0, 6.283, n, endpoint=False)], fill=(v,)*3)
import math
blob(x+12, Y(7.1+2.85), 60, 26, 150); blob(x-30, Y(7.1+2.5), 20, 16, 120); blob(x+50, Y(7.1+2.45), 16, 30, 130)
y = Y(7.1+2.4); wv = 0.
while y < Y(4.75): t = (y-Y(7.1+2.4))/(Y(4.75)-Y(7.1+2.4)); wv += q.normal()*.35; r_ = 8.5*(1-.55*t)+2.5*math.sin(t*9)*(1-t); D.ellipse((x+14+wv-r_, y-r_, x+14+wv+r_, y+r_), fill=(255, 255, 255)); y += 2
D.ellipse((x+14+wv-10, Y(4.75)-20, x+14+wv+10, Y(4.75)+9), fill=(255, 255, 255)); blob(.5*P_+150, Y(7.1+2.8), 46, 14, 135); blob(.5*P_+205, Y(7.1+2.3), 9, 34, 150); [blob(q.uniform(0, W), Y(q.uniform(.8, 9.1)), (z_ := q.uniform(1.5, 5)), z_, 200, 9) for _ in range(26)]
im = im.filter(ImageFilter.GaussianBlur(2.2))""", 'Non-Color')
        m = Mat('cartonm', rough=.40, spec=.5, coat=.22, coat_rough=.22); o = m.coord('Object'); wet = tex(m, ms); fib = m.noise(o, 9., 4, .7); wear = m.ramp(m.noise(o, 1.7, 5, .72), [(.60, 0), (.72, 1)]); wv = m.math('ADD', wet, m.math('MULTIPLY_ADD', m.noise(o, 3.2, 5, .72), .9, -.52)); k = m.math('MULTIPLY', m.ramp(wv, [(.18, 0), (.30, .80), (.46, .46), (.90, .34)]), m.ramp(wet, [(.02, 0), (.12, 1)]))
        bv = m.n('ShaderNodeBevel', {'Radius': .07}, samples=4); ge = m.n('ShaderNodeNewGeometry'); e = m.math('SUBTRACT', 1., m.n('ShaderNodeVectorMath', {0: bv.outputs[0], 1: ge.outputs['Normal']}, operation='DOT_PRODUCT').outputs['Value']); rub = m.ramp(m.math('MULTIPLY', e, m.math('MULTIPLY_ADD', m.noise(o, 6., 4, .75), 7., -.6)), [(.10, 0), (.34, 1)])
        c = m.mix(m.math('MULTIPLY', rub, .75), tex(m, img), (.80, .775, .70)); c = m.mix(m.math('MULTIPLY', wear, .10), c, (.62, .59, .52)); m.to('base', m.mix(m.math('MULTIPLY', k, .80), c, (.82, .80, .73))); m.to('rough', m.math('ADD', m.math('MULTIPLY', fib, .10), m.math('MULTIPLY_ADD', k, .16, .36))); m.to('Normal', m.bump(m.math('ADD', m.math('MULTIPLY', fib, .06), k), .55, .018)); return m.m
    def lining(s):
        """inside: coated white board with the film the last of the buttermilk left"""
        m = Mat('cartonin', rough=.34, spec=.5); o = m.coord('Object'); p = sep(m, o); a = m.noise(m.mapping(o, (1, 1, .28)), 1.5, 5, .62, .5); low = m.math('MULTIPLY_ADD', p[2], -.045, .30); f = m.ramp(m.math('ADD', a, low), [(.56, 0), (.60, 1)]); ed = m.ramp(m.math('ADD', a, low), [(.545, 0), (.575, 1), (.61, .0)]); c = m.mix(f, (.80, .775, .70), (.90, .885, .82)); m.to('base', m.mix(m.math('MULTIPLY', ed, .35), c, (.72, .67, .54))); m.to('rough', m.math('MULTIPLY_ADD', f, -.20, .46)); m.to('Normal', m.bump(m.math('ADD', f, m.math('MULTIPLY', m.noise(o, 9., 3), .10)), .5, .012)); return m.m
    def board(s):
        """the cut and torn edge: white pulp, fluffy"""
        m = Mat('cartonedge', rough=.95, spec=.1); o = m.coord('Object'); f = m.noise(o, 18., 4, .8); m.to('base', m.mix(f, (.78, .74, .66), (.93, .91, .86))); m.to('Normal', m.bump(f, .8, .02)); return m.m

def soft_noise(x, y, f, seed, half=3.2, n=640):
    """smooth noise on a plane, spread .3, about f lumps a centimetre, two octaves, from a filtered field"""
    r = np.random.default_rng(seed); px = 2*half/n; F = gf((n, n), .26/f/px, r)+.45*gf((n, n), max(.6, .11/f/px), r); F *= .3/F.std(); a, b = np.clip((x+half)/px, 0, n-1.01), np.clip((y+half)/px, 0, n-1.01); i, j = a.astype(int), b.astype(int); u, v = a-i, b-j; return (F[i, j]*(1-u)+F[i+1, j]*u)*(1-v)+(F[i, j+1]*(1-u)+F[i+1, j+1]*u)*v
def lemon_half(c, at, az, el, R=2.45, roll=.4, seed=5):
    """half a lemon cut across, lying on its side: one closed skin of 1300 x 420 points. The cut face is a relief worked out from the anatomy (rind, pith, uneven segments, juice sacs that grow from the wall toward the middle, membranes, core), the colours are painted from the same numbers. at = x, y of the middle of the face; az, el = where the face looks"""
    r = np.random.default_rng(seed); nt = 1300; T = np.arange(nt)/nt*TAU; per = lambda f, s, k=3: rnoise(np.stack([np.cos(T)*f, np.sin(T)*f, 0*T], -1), 1., seed*7+s, k)
    Rt = R*(1+.016*np.cos(2*T+.7)+.009*np.cos(3*T+2.1)+.006*per(1.6, 1)); rho = np.r_[np.linspace(.004, .30, 40, endpoint=False), np.linspace(.30, .985, 200, endpoint=False), np.linspace(.985, 1., 6)]; TH, RH = np.meshgrid(T, rho, indexing='ij'); X, Y = np.cos(TH)*RH*Rt[:, None], np.sin(TH)*RH*Rt[:, None]; rr = np.hypot(X, Y); P3 = np.stack([X, Y, 0*X], -1).reshape(-1, 3); nz = lambda f, s, k=3: soft_noise(P3[:, 0], P3[:, 1], f, seed*100+s).reshape(X.shape)
    n = 10; wd = r.uniform(.74, 1.26, n); wd[3] *= .72; B0 = np.cumsum(wd)/wd.sum()*TAU+.3; bow = r.uniform(-.10, .10, n); cx, cy = .07, -.05; dx, dy = X-cx, Y-cy; rc = np.hypot(dx, dy); tc = np.arctan2(dy, dx); warp = .020*nz(1.6, 3); Dm = np.full(X.shape, 9.); seg = np.zeros(X.shape, int); lo = np.full(X.shape, 9.)
    for i in range(n):                                                                          # distance to each wall between two segments, and which segment we are in
        d = (tc-B0[i]-bow[i]*np.sin(rc*1.5)+math.pi) % TAU-math.pi; q = np.where(np.abs(d) < 1.3, np.abs(np.sin(d))*rc, 9.); Dm = np.minimum(Dm, q); a = d % TAU; m_ = a < lo; seg[m_] = i; lo = np.where(m_, a, lo)
    pith = R*(.105+.030*np.clip(per(1.3, 5)*1.6+.2, -1, 1.2)+.012*per(4., 6)); Rp = (Rt-.075-pith)[:, None]; core = .20+.09*np.clip(nz(2.2, 8)*1.4, -1, 1); mem = .015+.014*smooth(.9, .2, rc)+.030*smooth(.35, 0., Rp-rr)
    sm = lambda a, b, k: np.minimum(a, b)-np.maximum(k-np.abs(a-b), 0)**2/(4*k); d = sm(sm(Dm-mem, Rp-rr, .17), rc-core, .10)+warp; pulp = smooth(-.004, .022, d)
    F1, F2, idx, al = (np.full(X.shape, 9.), np.full(X.shape, 9.), np.zeros(X.shape, int), np.zeros(X.shape)); ns = 0; att = []
    for i in range(n):                                                                          # the juice sacs: long cells, each lying along the line from the wall to the tip of its segment
        w = wd[i]/wd.sum()*TAU; m_ = (seg == i) & (d > -.05); mid = B0[i]+w/2; k = int(56*w); u = np.sqrt((np.arange(k)+.5)/k)*(Rp.mean()+.04-.10)+.10; g = (np.arange(k)*.61803+r.random()) % 1; sa = B0[i]+w*(.02+.96*g); px, py = u*np.cos(sa)+cx+r.normal(0, .03, k), u*np.sin(sa)+cy+r.normal(0, .03, k); tx, ty = cx+.12*math.cos(mid), cy+.12*math.sin(mid); ea = np.arctan2(ty-py, tx-px)+r.normal(0, .13, k)+.35*(g-.5); ex, ey = np.cos(ea), np.sin(ea); a_, b_ = r.uniform(.36, .66, k)*(.55+.45*u/2.), r.uniform(.080, .118, k)*(.55+.45*u/2.); x, y = X[m_], Y[m_]; f1 = np.full(x.shape, 9.); f2 = f1.copy(); j1 = np.zeros(x.shape, int); s1 = np.zeros(x.shape)
        x = x+.028*nz(5., 11)[m_]; y = y+.028*nz(5., 12)[m_]
        for j in range(k): qx, qy = x-px[j], y-py[j]; s_ = (qx*ex[j]+qy*ey[j])/a_[j]; t_ = (qx*ey[j]-qy*ex[j])/(b_[j]*(1-.35*np.clip(s_, -1, 1))); e = np.sqrt(s_*s_+t_*t_); near = e < f1; f2 = np.where(near, f1, np.minimum(f2, e)); f1 = np.where(near, e, f1); j1 = np.where(near, ns+j, j1); s1 = np.where(near, s_, s1)
        F1[m_], F2[m_], idx[m_], al[m_] = f1, f2, j1, s1; ns += k
    rv = r.random((ns+1, 4)); gap = np.clip(F2-F1, 0, 2); wall = smooth(.17, .02, gap)*pulp; dome = np.sin(np.clip(gap*.95, 0, 1)*math.pi/2)**.8; hollow = (rv[idx, 0] < .10); inner = smooth(0, .13, d)
    hz = pulp*(.030*inner+.030*smooth(0, .55, d)+np.where(hollow, .040-.045*dome, .072*dome)*(.65+.7*rv[idx, 1])*inner+.020*(rv[idx, 2]-.5)*inner)+(1-pulp)*(.012*nz(6., 21, 4)+.010*nz(1.2, 22))-.055*smooth(.02, -.05, np.abs(rc-core*.55)-.05)*(1-pulp)*(rc < .4)-.10*smooth(.16, .0, rc+.05*nz(5., 23))
    hz += .010*smooth(.10, 0., np.abs(Dm-mem*.6))*(1-pulp)*(rc > core)*(rr < Rp)
    pips = []; pk = [(4, .88, .23, 1), (7, .80, .20, 1)]                                     # two pips lie in their beds
    for i, u, w_, full_ in pk:
        an = B0[i]+wd[i]/wd.sum()*TAU*.5+.5*(bow[i]+bow[(i+1) % n])*math.sin(u*1.5); px, py = cx+u*math.cos(an), cy+u*math.sin(an); qx, qy = dx+cx-px, dy+cy-py; s_ = (qx*math.cos(an)+qy*math.sin(an))/.46; t_ = (qx*math.sin(an)-qy*math.cos(an))/(w_*(1+.30*np.clip(s_, -1, 1))); e = np.sqrt(s_*s_+t_*t_); bed = smooth(1.25, .55, e); hz = hz*(1-bed)+bed*(-.17+.05*e*e); wall = wall*(1-bed); pips.append((px, py, an, full_))
        pulp = np.where(e < 1.2, np.maximum(pulp*(1-bed), .55*bed), pulp)
    edge = smooth(.045, 0., Rt[:, None]-rr); hz = hz*(1-edge)-.018*edge**2; F = np.stack([X, Y, hz], -1)
    # colours, linear
    L = lambda *q: np.array(q, float); mixc = lambda a, b, k: a*(1-k[..., None])+b*k[..., None]; v1 = rv[idx, 3]; big = nz(.8, 31); C = mixc(L(.775, .560, .042)[None, None], L(.878, .735, .180), np.clip(v1*.75+.25*big+.10, 0, 1)); C = mixc(C, L(.690, .480, .030), smooth(.55, 1., np.clip(1-gap*1.6, 0, 1))*(hollow*.55)); C = mixc(C, L(.940, .890, .520), wall*.62*(.5+.5*np.clip(nz(3., 32)+.6, 0, 1))); C = mixc(C, L(.915, .840, .400), .45*smooth(1.05, .35, rc)*(1-.4*v1))
    mc = mixc(L(.910, .820, .480)[None, None], L(.930, .870, .640), np.clip(.5+nz(3., 33), 0, 1)); W_ = mixc(L(.880, .790, .530)[None, None], L(.930, .875, .700), np.clip(.55+nz(5., 34, 4), 0, 1)); inn = smooth(-.03, .10, rr-Rp); N_ = mixc(mc, W_, np.maximum(inn, smooth(core*1.1, core*.6, rc))); C = mixc(N_, C, pulp); fl = Rt[:, None]-rr+.018*nz(9., 35, 2); C = mixc(C, L(.900, .770, .300), smooth(.24, .11, fl)*.75); C = mixc(C, L(.850, .545, .018), smooth(.115, .078, fl)); wet = np.clip(pulp+.45*(1-inn)*(rr < Rp)+.10, 0, 1); wet = np.where(fl < .09, .35, wet)
    # the outside: a lemon is longer than round and ends in a nipple
    q = catmull([(1., 0), (1.004, .10), (.985, .30), (.900, .62), (.735, .90), (.520, 1.085), (.335, 1.175), (.235, 1.265), (.195, 1.355), (.150, 1.420), (.075, 1.450), (.002, 1.455)], 16); nr = len(q); lump = np.stack([rnoise(np.stack([np.cos(T)*q[i, 0], np.sin(T)*q[i, 0], 0*T+q[i, 1]], -1), 1.5, seed+40, 3) for i in range(1, nr)], 1); ridge = np.cos(T*5+1.)[:, None]*.035*np.exp(-((q[1:, 1]-1.24)/.13)**2)[None]; sc = 1+(.016*lump+ridge)*smooth(0, .25, q[1:, 1])[None]; sh = lambda z: .10*R*smooth(.7, 1.45, z)
    G = np.stack([np.cos(T)[:, None]*q[1:, 0]*sc*Rt[:, None]+sh(q[1:, 1]), np.sin(T)[:, None]*q[1:, 0]*sc*Rt[:, None], np.tile(-q[1:, 1]*R, (nt, 1))-.018], -1); pc = mixc(L(.830, .545, .022)[None, None], L(.880, .640, .050), np.clip(.5+lump, 0, 1)); pc = mixc(pc, L(.62, .50, .050), smooth(1.18, 1.44, q[1:, 1])[None]*np.ones((nt, 1))*.55)
    V = np.concatenate([F, G], 1); Cc = np.concatenate([C, pc], 1); We = np.concatenate([wet, 0*lump], 1); Pu = np.concatenate([pulp, 0*lump], 1); Rn = np.concatenate([smooth(.115, .078, fl), 0*lump+1.], 1); m = V.shape[1]; fc = grid_faces(nt, m, True)
    lm = Mat('lemon', spec=.5, sss=1., sss_scale=.42, rough=.3, coat_rough=.035); lm.set('sss_r', (1., .80, .22)); at_ = lambda k, o='Fac': lm.n('ShaderNodeAttribute', attribute_name=k).outputs[o]; o = lm.coord('Object'); we, rn, pu = at_('wet'), at_('rind'), at_('pulp'); lm.to('base', at_('col', 'Color'))
    vo = lm.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 8.5, 'Randomness': .85}).outputs['Distance']; pit = lm.ramp(vo, [(.0, 0.), (.16, .25), (.38, 1.)]); vo2 = lm.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 17.}).outputs['Distance']; sk = lm.math('ADD', pit, lm.math('ADD', lm.math('MULTIPLY', lm.ramp(vo2, [(0, 0), (.3, 1)]), .22), lm.math('MULTIPLY', lm.noise(o, 1.6, 4), .8))); b1 = lm.bump(lm.math('MULTIPLY', sk, rn), .75, .042); fine = lm.math('ADD', lm.noise(o, 26., 3, .6), lm.math('MULTIPLY', lm.noise(o, 9., 2), .6)); b2 = lm.bump(lm.math('MULTIPLY', fine, lm.math('SUBTRACT', 1., rn)), .30, .012, b1); lm.to('Normal', b2)
    lm.to('rough', lm.math('ADD', lm.math('MULTIPLY', we, -.34), lm.math('MULTIPLY_ADD', rn, -.18, .60), None, True)); lm.to('coat', lm.math('MULTIPLY', pu, .9)); lm.to('sss', lm.math('SUBTRACT', 1., lm.math('MULTIPLY', rn, .55)))
    g = empty('lemon', c); body = mesh('lbody', V.reshape(-1, 3), fc[:, ::-1], lm.m, True, c, None, dict(col=('FLOAT_COLOR', np.concatenate([Cc, np.ones((*Cc.shape[:2], 1))], -1)), wet=('FLOAT', We), rind=('FLOAT', Rn), pulp=('FLOAT', Pu))); bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table(); bmesh.ops.pointmerge(bm, verts=[bm.verts[i*m] for i in range(nt)], merge_co=V[:, 0].mean(0)); bm.verts.ensure_lookup_table(); bm.to_mesh(body.data); bm.free(); kids = [body]
    sd = Mat('pip', rough=.30, spec=.5, sss=.6, sss_scale=.12, coat=.7, coat_rough=.06); so = sd.coord('Object'); sd.to('base', sd.mix(sd.noise(sd.mapping(so, (1, 5, 5)), 2.4, 3), (.70, .56, .30), (.88, .79, .56))).to('Normal', sd.bump(sd.noise(sd.mapping(so, (.6, 6, 6)), 3., 3), .25, .01)); A, Tt = sphere_pts(40, 28)
    for px, py, an, full_ in pips:
        if full_: xx = -np.cos(Tt); w_ = np.sin(Tt)**1.05*(1+.42*xx-.10*xx**2)*.80; p = mesh('pip', np.stack([xx*.40, w_*np.cos(A)*.185, w_*np.sin(A)*.150], -1).reshape(-1, 3), grid_faces(40, 28, True), sd.m, True, c); p.location = (px, py, -.075); p.rotation_euler = (.2, r.uniform(-.12, .12), an); kids.append(p)
    e, a = math.radians(el), math.radians(az); N = np.array([math.cos(e)*math.cos(a), math.cos(e)*math.sin(a), math.sin(e)]); M_ = Matrix((unit(np.cross([0, 0, 1.], N)), np.cross(N, unit(np.cross([0, 0, 1.], N))), N)).transposed() @ Matrix.Rotation(roll, 3, 'Z'); Z = V.reshape(-1, 3)@np.array(M_).T; g.rotation_euler = M_.to_euler(); g.location = (at[0], at[1], -Z[:, 2].min()+.012); parent(kids, g); s_face = np.array(M_), np.array(g.location), F, Rt
    return g, kids, s_face
def dome_blob(name, mat, c, at, rx, ry, h, seed, rot=0., rough=.22, n=96, m=16):
    """a drop or small puddle resting on a flat thing: rounded wetting edge, uneven outline"""
    a = np.arange(n)/n*TAU; w = 1+rough*rnoise(np.stack([np.cos(a)*1.1, np.sin(a)*1.1, 0*a], -1), .8, seed, 2); u = np.linspace(0, 1, m)**.7; z = h*(1-u**3.2)**.6; x = np.outer(np.cos(a)*w, u)*rx; y = np.outer(np.sin(a)*w, u)*ry; q = np.stack([x*math.cos(rot)-y*math.sin(rot), x*math.sin(rot)+y*math.cos(rot), np.tile(z, (n, 1))], -1).reshape(-1, 3); o = mesh(name, q, grid_faces(n, m, True)[:, ::-1], mat, True, c); o.location = at; return o
def M_ware(name, tint=(1, 1, 1), ior=1.46, shadow=(.94, .955, .95)):
    """glass that hands daylight on to what is inside it: rays that carry light away from a matt thing go straight through (the film renders without caustics, so otherwise milk behind glass gets the sun but nothing from the room, and its far side goes black)"""
    m = Mat(name, base=tint, trans=1, rough=0., ior=ior); lp = m.n('ShaderNodeLightPath'); t = m.n('ShaderNodeBsdfTransparent', {'Color': shadow}); x = m.n('ShaderNodeMixShader', {0: m.math('MAXIMUM', lp.outputs['Is Shadow Ray'], lp.outputs['Is Diffuse Ray']), 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_juice(name='lemonjuice', cloud=.13):
    """lemon juice: not clear like water, a little pulp keeps it pale"""
    m = Mat(name, base=(.95, .88, .52), trans=1-cloud, rough=.05, ior=1.35, spec=.5); lp = m.n('ShaderNodeLightPath'); t = m.n('ShaderNodeBsdfTransparent', {'Color': (.95, .90, .66)}); x = m.n('ShaderNodeMixShader', {0: lp.outputs['Is Shadow Ray'], 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def milk_cup(c, at, s=.74):
    """a glass measure with milk in it. The milk is a hair wider than the hollow of the glass, so light meets milk straight behind the wall and there is no film of air to turn into a mirror"""
    g = empty('milkg', c, at); g.scale = (s,)*3; R, H, lv = 4.15, 9.6, 6.0; ri = lambda z: R-.30+.02*(z-.9)/(H-.9); gl = M_ware('pyrex', (.93, .97, .96)); cup = lathe('pyrex', fillet([(0, .55), (R-.55, .55), (R-.30, .9), (R-.28, H), (R, H), (R, .35), (R-.35, 0), (0, 0)][::-1], [0, .3, .3, .10, .10, .4, .3, 0], 6), gl, 160, c)
    mk = Mat('milk', base=(.930, .905, .835), rough=.16, sss=1., sss_scale=.24, spec=.5, ior=1.35); mk.set('sss_r', (1., .80, .55)); o = mk.coord('Object'); mk.to('Normal', mk.bump(mk.noise(o, .55, 2), .06, .05)); d = .028; inn = fillet([(0, .55), (R-.55, .55), (R-.30, .9), (R-.28, H)][::1], [0, .3, .4, 0], 6); z1 = lv+.20
    side = [(r_+(d if r_ > .01 else 0), z-(d if r_ < R-.4 else d*.5)) for r_, z in inn if z < z1]+[(ri(z)+d, z) for z in np.linspace(1.2, z1, 40)]; u = np.linspace(0, 1, 60)**1.6*(ri(lv)+d); topz = lambda q: lv+.20*np.exp(-q/.10); top = [(ri(lv)+d-q, topz(q)) for q in u]; top[-1] = (0, lv); milk = lathe('milkb', side+top, mk.m, 160, c); milk.data.set_sharp_from_angle(angle=math.radians(80)); q = tube(catmull([(R-.1, 0, 8.4), (R+2.3, 0, 8.2), (R+2.7, 0, 5.), (R+2.2, 0, 2.), (R-.1, 0, 1.6)], 12), .42, 16, up=(0, 1, 0)); hd = mesh('pyrexh', q[0], q[1], gl, True, c); red = Mat('redline', base=(.55, .05, .035), rough=.4).m; marks = [rbox('mk', (.06, .9 if i % 2 else 1.6, .09), .02, red, c, 1, (0, 0, 0)) for i in range(4)]; an = math.radians(-118)
    for i, k in enumerate(marks): z = 2.4+i*1.25; k.location = ((R+.02)*math.cos(an), (R+.02)*math.sin(an), z); k.rotation_euler = (0, 0, an)
    r = np.random.default_rng(12); bb = []; A, T = sphere_pts(20, 12); bm_ = M_ware('bubble', (.99, .985, .96), 1.12, (.98, .98, .97))                              # the bubbles pouring leaves, gathered where the milk climbs the glass
    for i in range(34):
        z_ = r.uniform(.045, .13) if i < 26 else r.uniform(.05, .09); w = r.choice([-2.2, -1.5, .3, 1.9])+r.normal(0, .22) if i < 26 else r.uniform(0, TAU); q_ = ri(lv)-z_*r.uniform(1.0, 2.3) if i < 26 else r.uniform(1., 3.2); b = mesh('bub', np.stack([z_*np.cos(A)*np.sin(T), z_*np.sin(A)*np.sin(T), z_*np.cos(T)], -1).reshape(-1, 3), grid_faces(20, 12, True)[:, ::-1], bm_, True, c); b.location = (q_*math.cos(w), q_*math.sin(w), float(topz(ri(lv)-q_))+z_*.15); bb.append(b)
    parent([cup, milk, hd]+marks+bb, g); g.rotation_euler = (0, 0, .5); return g, [cup, milk, hd]+marks+bb

class Counter:
    def __init__(s, state='morning'):
        state, _, t = state.partition('@'); s.v6 = state.startswith('butter'); dark_room((.0030, .0030, .0032)); s.ev = .10; c = coll('counter'); s.c = c; s.hits, s.gust, s.tip = HITS, GUST, TIP; r = np.random.default_rng(5)
        s.dot = dot('stone', level=2.3, lift=.30, lean=.03); room_and_light(s, c)
        # stone, and the flour on it
        M, h, D = flour_field(); im = bpy.data.images.new('flourmask', M.shape[1], M.shape[0], alpha=False); im.colorspace_settings.name = 'Non-Color'; b = np.ones((M.size, 4), np.float32); b[:, :3] = (M.astype(np.float32)/255).ravel()[:, None]; im.pixels.foreach_set(b.ravel()); im.pack(); del b
        s.top = rbox('top', (236, 65, 3.4), .45, M_counter(im), c, 5, (0, 5.6, -1.7)); s.top.data.transform(Matrix.Translation((0, 5.6, -1.7))); s.top.location = (0, 0, 0); fl = M_flour(); ny, nx = h.shape; X, Y = np.meshgrid(FX[0]+(np.arange(nx)+.5)*.05, FY[0]+(np.arange(ny)+.5)*.05); Z = h-.012; F = grid_faces(ny, nx)[:, ::-1]; k = (Z.ravel()[F] > 0).any(1); F = F[k]; u, F = np.unique(F, return_inverse=True); mesh('drift', np.stack([X, Y, Z], -1).reshape(-1, 3)[u], F.reshape(-1, 4), fl, True, c); g = clods(M_flour('flourbits', 1.06, 0)); instancer('lumps', lie(h, D, 5200, 3, (.014, .085)), g[:1], c); instancer('lumps2', lie(h, D, 420, 4, (.03, .24), p=3.), g[1:2], c)
        # the bowl and everything that jumps with it
        s.bowl = empty('bowlg', c, (*BOWL, .005)); st = M_steel(); bw = lathe('bowl', bowl_profile(), st, 320, c); hp, HP = heap(fl, c); cs = M_steel('cupsteel', .20, False); s.cup = cup_measure(cs, fl, c); n = 700; i, j = r.integers(HP.shape[0], size=n), (HP.shape[1]*np.sqrt(r.random(n))*.985).astype(int); sz = .025+.26*r.random(n)**7; lu = instancer('heaplumps', frames(HP[i, j]+[0, 0, .0]+sz[:, None]*[0, 0, .15], sz, r), g[2:3], c); parent([bw, hp, lu, s.cup], s.bowl)
        # flour that moves
        n = 9000; a = r.uniform(0, TAU, n); q = 4.34+.10*np.sin(a*3+.4)+r.normal(0, .24, n); q = np.maximum(q, 4.04); sz = .015+.060*r.random(n)**3; z = np.maximum(0, h[((q*np.sin(a)-FY[0])/.05).astype(int), ((q*np.cos(a)-FX[0])/.05).astype(int)]-.012)+sz*.3; hi = (.10+.55*r.random(n)**1.4)*np.exp(-np.maximum(0, q-4.5)/.5); gr = np.where(sz < .024, 150., 480.); s.ring = Fly('ringf', frames(np.stack([q*np.cos(a), q*np.sin(a), z], -1), sz, r), g[3:4], dict(vz=np.sqrt(2*gr*hi), g=gr, side=np.stack([np.cos(a), np.sin(a), 0*a], -1)*r.uniform(0, .12, (n, 1))), hop, c)
        n = 11000; cl = r.normal(0, 1, (26, 3))*[2.4, 3.4, .5]+[-8.8, -.4, 7.4]; j = r.integers(26, size=n); p = cl[j]+r.normal(0, .55, (n, 3)); p[:, 2] = np.maximum(p[:, 2], 6.8); v = (cl[j]-[-7.8, -.4, 5.0])*r.uniform(2, 8, 26)[j][:, None]+r.normal(0, 6.5, (n, 3)); v[:, 2] = np.abs(v[:, 2])*.8+(r.uniform(6, 34, 26)[j])*r.random(n)**.6; s.puff = Fly('puff', frames(p, .013+.030*r.random(n)**4, r), g[3:4], dict(vel=v, vt=r.uniform(2., 9., n), life=r.uniform(.18, .62, n)), puff, c); s.puff.ob.parent = s.bowl
        n = 2600; p = np.stack([r.normal(-3., 1.6, n), r.normal(1., 1.8, n), r.uniform(6., 7.4, n)], -1); v = (p-[-3., 1., 5.])*r.uniform(3, 12, (n, 1))+r.normal(0, 6, (n, 3)); v[:, 2] = np.abs(v[:, 2])+r.exponential(10, n); s.puff2 = Fly('puff2', frames(p, .012+.03*r.random(n)**4, r), g[3:4], dict(vel=v, vt=r.uniform(4., 14., n), life=r.uniform(.15, .5, n)), puff, c); s.puff2.ob.parent = s.bowl
        n = 26000; P = lie(h, D, n, 8, (.012, .080), lambda X, Y: (np.exp(-(((X+7.5)/6.)**2+((Y-3.)/6.)**2))+.55*np.exp(-(((X-7.5)/4.)**2+((Y-5.)/4.5)**2)))*(np.hypot(X, Y) > 5.3)); x, y = P[0][:, 0], P[0][:, 1]; a = np.arctan2(y+16, x)+r.normal(0, .10, n)
        w = 12.*(.35+.65*np.sin(a*19+1.7*np.sin(a*7))**2)*r.random(n)**.75; air = r.random(n) < .16; w = np.where(air, r.uniform(9, 24, n), w); lift = np.where(air, r.uniform(.8, 4.2, n), r.exponential(.55, n)); s.fan = Fly('fan', P, g[4:5], dict(way=np.stack([-np.cos(a)*w*.30+w*.16, -np.abs(np.sin(a))*w, 0*w], -1), wait=np.clip((x+16)*.008, 0, .22)+r.uniform(0, .05, n), lift=lift), drag, c)
        s._cards(c); s._things(c, fl, g, D, h, r)
        if s.v6: s._butter(c, state)
        s.at(float(t) if t else -1.); s.views = s.cameras()
        if state == 'probe':                                  # the same stills with everything that moves at its place at that second, and a few moments more
            W = dict(s.WHEN, hop=.05, puff1=.56, puff2=.68, gust1=2.42, gust2=2.62, cup1=2.70, cup2=2.80, five=6.24); V = s.dbg | {n: s.cam_at(t) for n, t in W.items()}
            class Moments(dict):
                def __getitem__(q, n): s.at(W.get(n, -1.)); return dict.__getitem__(q, n)
            s.views = Moments(V)
    def _cards(s, c):
        global CARD
        if s.v6: CARD = CARD.replace("write('6 c. FLOUR', 150, 1050, 258, 150, 16.5, .25, -.012)", "write('1 c. BUTTERMILK', 96, 1050, 236, 104, 15., .25, -.012)").replace('(560, 1101), (640, 1093)', '(900, 1101), (1360, 1088)')
        s.dr = cabinet(c, 14.9, s.brass); s.card = Card(c, (-1.8, 14.20, 8.85), .012); binder(c, (-1.4, 14.20, 8.85))
        flour_bag(c, (15.4, 10.2, 0), -.16)
    def _butter(s, c, state):
        """the third script: she has run out of buttermilk. 'butter' = the empty carton is set down, topples and lies there (carton_at); 'butter2' = a cup of milk and half a lemon stand there, drops_at lets the juice fall"""
        s.hits, s.gust, s.tip = (0., .30), 99., 99.; two = state.startswith('butter2'); s.box = Carton(c); s.carton = s.box.ob; mk = Mat('milkdrop', base=(.90, .875, .80), rough=.12, spec=.5).m
        # where it ends: B = middle of the base, BE = where its top points, YAW = turn about the upright; S0 = where it stood. Worked out from the film's own lens: beside Dot, under the recipe line, all of it in the picture to the end of the shot
        s.B, s.BE = np.array([-5.72, 6.42]), math.radians(-117); be = np.array([math.cos(s.BE), math.sin(s.BE)]); s.S0 = s.B+be*.3+np.array([-.45, .1]); M, h, D = flour_field(); fz = lambda x, y: max(0., float(h[int((y-FY[0])/.05), int((x-FX[0])/.05)]-.012))
        A, T = sphere_pts(20, 14); ball = lambda n, m, q: mesh(n, np.stack([np.cos(A)*np.sin(T)*q[0], np.sin(A)*np.sin(T)*q[0], np.cos(T)*q[1]*(1+.25*np.cos(T))], -1).reshape(-1, 3), grid_faces(20, 14, True)[:, ::-1], m, True, c)
        # flour under the fallen carton is pressed flat, and a little of it jumps when the board comes down
        dr = bpy.data.objects['drift']; v = np.empty(len(dr.data.vertices)*3, np.float32); dr.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); q = v[:, :2]-s.B; u_, w_ = q@be, q@np.array([-be[1], be[0]]); m = (u_ > -.1) & (u_ < s.box.H+2.4) & (np.abs(w_) < s.box.W/2+.1); s.press = None
        if m.any() and not two: dr.shape_key_add(name='b'); sk = dr.shape_key_add(name='press'); v2 = v.copy(); v2[m, 2] = np.minimum(v2[m, 2], .055); sk.data.foreach_set('co', v2.ravel()); s.press = sk
        r = np.random.default_rng(31); n = 1500; e = r.random(n); side = r.integers(0, 3, n); hw = s.box.W/2; lu = np.where(side == 2, s.box.H+.4+r.normal(0, .5, n), e*(s.box.H+.6)); lw = np.where(side == 0, hw, np.where(side == 1, -hw, r.uniform(-hw, hw, n)))+r.normal(0, .10, n); P = s.B+lu[:, None]*be+lw[:, None]*np.array([-be[1], be[0]]); sz = .012+.045*r.random(n)**3; out = np.where((side == 0)[:, None], np.array([-be[1], be[0]]), np.where((side == 1)[:, None], -np.array([-be[1], be[0]]), be)); hi = .06+.75*r.random(n)**2.2
        s.kick = Fly('kick', frames(np.concatenate([P, np.array([fz(*p) for p in P])[:, None]+sz[:, None]*.3], 1), sz, r), clods(M_flour('kickbits', 1.04, 0), 1), dict(vz=np.sqrt(2*420.*hi), g=np.full(n, 420.), side=np.concatenate([out, np.zeros((n, 1))], 1)*r.uniform(.1, 1.5, (n, 1))), hop, c)
        hang = s.box.M+[.05, 0, s.box.FIN*.93]; s.hang = np.array([*(s.B+be*(hang[2]+.02)), s.box.W/2+hang[0]-.05]); s.last = ball('lastdrop', mk, (.150, .185)); x, y = s.hang[:2]+be*.42+np.array([-.12, 0]); s.fall = np.array([x, y])-s.hang[:2]; s.splat = empty('splat', c, (x, y, fz(x, y)+.004)); sp = [dome_blob('spl', mk, c, (0, 0, 0), .46, .36, .075, 3, .5, .35)]+[dome_blob('spl', mk, c, (d*math.cos(a), d*math.sin(a), 0), w, w*.8, w*.42, 5+i, a, .15, 32, 8) for i, (a, d, w) in enumerate(((.4, .74, .085), (1.9, .60, .055), (2.7, .88, .070), (4.3, .66, .10), (5.2, .95, .045), (5.6, .70, .06)))]; parent(sp, s.splat)
        # the second state
        s.milk, mp = milk_cup(c, (-10.8, -1.2, 0)); s.lemon, lp, (Ml, Ol, Fl, Rl) = lemon_half(c, (-5.25, -7.7), -104, 47, 2.42); jm = M_clear('juice', (.97, .93, .72)); s.drops = [(ball('drop', jm, (.20, .24)), i) for i in range(7)]; wet = M_clear('juicewet', (.985, .955, .80), 1.35); pool = M_juice()
        beads = []; r = np.random.default_rng(7)
        for i in range(9): a, q = r.integers(Fl.shape[0]), r.integers(60, 215); p = Ol+Ml@Fl[a, q]; w = r.uniform(.035, .085); b = dome_blob('bead', wet, c, tuple(p), w, w*r.uniform(.8, 1.), w*.75, 50+i, 0., .10, 24, 8); b.rotation_euler = Matrix([list(x_) for x_ in Ml]).to_euler(); beads.append(b)
        pud = [dome_blob('pud', pool, c, (x, y, fz(x, y)*.4+.004), a, b, d, 70+i, ro, ru, 96 if a > .3 else 32, 14) for i, (x, y, a, b, d, ro, ru) in enumerate(((-9.30, -4.98, .52, .30, .13, .30, .5), (-10.25, -5.15, .20, .15, .075, .2, .25), (-8.45, -4.45, .26, .19, .085, .9, .2), (-9.75, -5.55, .11, .09, .05, 0, .15), (-8.05, -4.95, .13, .10, .055, 1., .2), (-10.75, -5.45, .07, .06, .035, .4, .2)))]
        for o in [s.carton, s.last, s.kick.ob]+sp: o.hide_render = two
        for o in mp+lp+beads+pud+[d for d, _ in s.drops]: o.hide_render = not two
        s.carton_at(9.)
        if two: s.drops_at(9.)
    # how far it leans toward where it falls, radians: put down a little askew, rocks back, over the edge, bounces, still by .93
    LEAN = [(-.42, .20), (-.02, .045), (.045, 0.), (.12, -.055), (.215, .035), (.29, .14), (.36, .31), (.43, .58), (.49, .92), (.54, 1.27), (.575, 1.5708), (.625, 1.505), (.68, 1.5708), (.72, 1.553), (.765, 1.5708)]
    def carton_at(s, t, k=None):
        """seconds since it touches the counter: a hand sets it down from the upper left (.4 s), it rocks once, tips at .25 because there is nothing in it, slips on the flour, slaps down at .575, lies still by .93; at 1.32 one last drop falls from the spout"""
        a = s.box.W/2; th = path(s.LEAN, t); f = ss(.10, 1.45, th) if t > .2 else 0.; ps = s.BE+math.pi-lerp(.44, 0., f)+.05*math.exp(-max(0, t-.575)*7)*math.sin(max(0, t-.575)*17)*(t < 1.2); q = Quaternion((0, 0, 1), ps) @ Quaternion((0, 1, 0), -th); be = np.array([math.cos(s.BE), math.sin(s.BE)]); R = np.array(q.to_matrix())
        c0 = lerp(0, 1, f); foot = s.S0*(1-c0)+(s.B-be*a)*c0; pv = R@np.array([-a if th >= 0 else a, 0, 0]); piv = np.array([math.cos(ps), math.sin(ps)])*(-a if th >= 0 else a); o = foot+piv-pv[:2]          # the edge it turns on stays on the counter and slips back by foot's way
        en = 1-ss(-.40, -.05, t); up = 8.6*(1-ss(-.36, .0, t))**1.25; o = o+np.array([-12.5, 1.0])*(1-ss(-.42, -.10, t)); z = -(s.box.rest@R.T)[:, 2].min()+.02+.05*f+up; s.carton.location = (*o, z)
        if s.carton.rotation_quaternion.dot(q) < 0: q.negate()
        s.carton.rotation_quaternion = q; hit = t-.575; s.kick.set(k, tau=clamp(hit, 0., 1.) if hit > 0 else 0., n=0., amp=1.); pr = ss(.52, .575, t)
        if s.press: s.press.value = pr
        g = ss(.98, 1.26, t); d = t-1.32; x, y, z = s.hang; zz = z-.15*g-490*max(0, d)**2; on = t > .98 and zz > s.splat.location[2]+.08; fx, fy = s.fall*clamp(d/.066); s.last.location = (x+fx, y+fy, zz) if on else (x, y, -30.); s.last.scale = (.35+.65*g, .35+.65*g, (.35+.65*g)*(1+.35*ss(1.18, 1.32, t)*(d < 0))); w = ss(1.375, 1.44, t); s.splat.scale = (max(1e-3, w),)*2+(max(1e-3, w*(1+.5*math.exp(-max(0, t-1.40)*16))),)
        if k is not None:
            for ob, n in ((s.carton, 'location'), (s.carton, 'rotation_quaternion'), (s.last, 'location'), (s.last, 'scale'), (s.splat, 'scale')): key(ob, n, k)
            if s.press: s.press.keyframe_insert('value', frame=k)
    def drops_at(s, t, k=None):
        """seconds since the first drop leaves; one every .11 s, falling 9 cm into the milk"""
        for d, i in s.drops:
            q = t-i*.115-.02*math.sin(i*9.); z = 15.2-490*max(0, q)**2; on = 0 <= q and z > 4.5; d.location = (-10.8+.35*math.sin(i*5.3), -1.2+.3*math.cos(i*7.1), z if on else -30.)
            if k is not None: key(d, 'location', k)
    def _towel(s, c):
        """a linen cloth let go on the counter; the eggs lie in it"""
        butter(c, (-35., 10.4, 0), .16); X = cloth_rest('counter_towel_6', W=19., H=19., squeeze=(.62, .58), wave=(2.0, 2.2), seed=17, top=3.6, rot=.5); nu, nv = X.shape[:2]; U, V = np.meshgrid(np.arange(nu)*.32+90., np.arange(nv)*.32+90.9, indexing='ij'); s.towel = mesh('ctowel', X.reshape(-1, 3), grid_faces(nu, nv), M_cloth('ctowel', (.155, .215, .290), .068, ((.62, .60, .53), .42, 4.4)), True, c, np.stack([U, V], -1).reshape(-1, 2)); s.towel.location = (-19.9, 6.9, 0); thicken(s.towel, .085, 2); N = np.cross(np.gradient(X, axis=0), np.gradient(X, axis=1)); N /= np.linalg.norm(N, axis=-1, keepdims=True); N *= -1 if N[..., 2].mean() < 0 else 1; mt = s.towel.data.materials[0]
        for a, b in ((slice(0, 3), slice(None)), (slice(-3, None), slice(None)), (slice(None), slice(0, 3)), (slice(None), slice(-3, None))): P = (X+N*.075)[a, b]; q = mesh('hem', P.reshape(-1, 3), grid_faces(*P.shape[:2]), mt, True, c, np.stack([U[a, b], V[a, b]+.13], -1).reshape(-1, 2)); q.location = s.towel.location; thicken(q, .085, 2)
    def _things(s, c, fl, g, D, h, r):
        s._towel(c); tr = bvh([s.towel]); z1, z2 = (land(tr, *q)[0][2] for q in ((-13.4, 9.9), (-17.6, 7.4))); egg(c, (-13.4, 9.9, z1-.42), 1, 2.16, (1.42, .2, .6)); egg(c, (-17.6, 7.4, z2-.42), 2, 2.22, (1.50, -.3, 2.4)); lib('olive', lambda: M_timber('olivew', (.330, .180, .075), (.085, .040, .016), 7., 0, .15, .46, 0., 1.4, 11., 0.)); salt((7.9, 10.6, 0), c, 3.0); cinnamon(c, (-8.7, 9.6, .06), (0, 0, .52), 8.2, 1); cinnamon(c, (-7.2, 11.2, .06), (.5, 0, .16), 7.4, 4); spoons(c, (-22.6, -5.2, 0), -.20, lib('spm', lambda: M_steel('spoonsteel', .16, False)))
        pin = lib('pinw', lambda: M_timber('pinw', (.62, .40, .215), (.36, .19, .085), 40., 0, .30, .42, 0., 1.3, 3., 0.)); p = lathe('pin', fillet([(0, -15.5), (2.7, -15.5), (2.85, -14), (2.85, 14), (2.7, 15.5), (0, 15.5)], .3, 5), pin, 96, c); p.data.transform(Matrix.Rotation(math.pi/2, 4, 'Y')); p.location = (-43, 3, 2.86); p.rotation_euler = (.6, 0, -math.pi/2+.5)
        # a lined baking sheet on the far side of the bowl: the camera never sees it, the polished steel does (it gives back a little light, to mirrors only)
        al = lib('steelk', None); rbox('sheetpan', (25, 36, .25), .08, al, c, 2, (48.5, -8, .3)); [rbox('panrim', q, .30, al, c, 3, l) for q, l in (((.6, 36.6, 1.1), (35.4, -8, .6)), ((.6, 36.6, 1.1), (61.6, -8, .6)), ((26.4, .6, 1.1), (48.5, -26.1, .6)), ((26.4, .6, 1.1), (48.5, 10.1, .6)))]; pm = Mat('parchm', base=(.80, .74, .62), rough=.6); lp = pm.n('ShaderNodeLightPath').outputs['Is Glossy Ray']; pm.set('emit', (1., .94, .86)); pm.to('emit_s', pm.math('MULTIPLY', lp, pm.math('MULTIPLY_ADD', pm.noise(pm.coord('Object'), .09, 2), .7, -.05))); q = sheet('parch', 27., 38., pm.m, 1.6, 5); q.location = (48., -8, .8); q.rotation_euler = (0, 0, .03)
        n = 150; o = s.dot; P = [];  # a little flour has landed on the cloth
        a = r.uniform(0, TAU, n); u = r.random(n); ps = np.array(device.TOP[8:60:1]); k = r.integers(len(ps), size=n); q = ps[k]; sz = .010+.028*r.random(n)**3; f = instancer('dusted', frames(np.stack([q[:, 0]*np.cos(a), q[:, 0]*np.sin(a), q[:, 1]+.025], -1), sz, r), g[3:4], c); f.parent = o.off
    # -------------------------------------------------------------- time
    def _since(s, t): p = [q for q in s.hits if q <= t+1e-6]; return (t-p[-1], len(p)) if p else (0., 0)
    def thump_at(s, t, k=None):
        """each hit in s.hits: the ring of flour hops 4 mm round Dot's foot (3 frames), the bowl jumps 1 mm and rings out (0.15 s), grains puff over its rim (0.6 s)"""
        tau, n = s._since(t); s.ring.set(k, tau=min(tau, 1.), n=max(0, n-1), amp=1.25 if n == 1 else 1.); on = n > 0; s.puff.set(k, tau=tau if (on and n > 1) else 9.); e = math.exp(-tau/.055) if on else 0.; j = abs(math.sin(math.pi*tau/.062))*e; s.bowl.location = (BOWL[0]+.02*e*math.sin(tau*95), BOWL[1], .005+.10*j*(1 if n > 1 else .5)); s.bowl.rotation_euler = (.0035*e*math.sin(tau*70), .0045*e*math.sin(tau*83+1), 0)
        if k is not None: key(s.bowl, 'location', k); key(s.bowl, 'rotation_euler', k)
    def gust_at(s, t, k=None):
        """from s.gust (2.30 = film 31.3): the card swings up and flutters (1.3 s), flour slides toward the camera in a fan (0.6 s) and stays there"""
        q = t-s.gust; a = path([(0, 0), (.10, .75), (.20, 1.22), (.32, .95), (.42, 1.12), (.56, .62), (.70, .74), (.86, .22), (1.0, .30), (1.15, .06), (1.35, 0)], q); tw = .30*math.exp(-max(0, q)/.45)*math.sin(max(0, q)*21)*(q > 0); s.card.bend(a, tw, k); s.fan.set(k, tau=max(q, -1.))
    def cup_at(s, t, k=None):
        """from s.tip (2.52 = film 31.52): the cup measure on the rim rolls over, drops into the bowl, hits the steel at +0.27 s (the clang), settles by +0.75 s"""
        q = t-s.tip; L = path([(0, (-9.6, 2.7, 7.35)), (.10, (-9.0, 2.6, 7.9)), (.19, (-7.2, 2.2, 8.7)), (.27, (-5.6, 1.6, 8.35)), (.36, (-5.3, 1.5, 8.75)), (.46, (-5.0, 1.4, 8.30)), (.60, (-4.95, 1.4, 8.34)), (.75, (-4.9, 1.4, 8.28))], q); R = path([(0, (.10, .16, 2.62)), (.10, (.16, .62, 2.60)), (.19, (.30, 1.45, 2.52)), (.27, (.42, 2.02, 2.42)), (.36, (.36, 1.86, 2.36)), (.46, (.44, 2.03, 2.30)), (.60, (.42, 1.98, 2.29)), (.75, (.43, 2.0, 2.29))], q)
        s.cup.location = L; s.cup.rotation_mode = 'XYZ'; s.cup.rotation_euler = R; s.puff2.set(k, tau=q-.27 if q > .27 else 9.)
        if k is not None: key(s.cup, 'location', k); key(s.cup, 'rotation_euler', k)
    def at(s, t, k=None): s.thump_at(t, k); s.gust_at(t, k); s.cup_at(t, k)
    # -------------------------------------------------------------- lens
    def cam_at(s, t):
        """the shot as the script describes it: lands arcing at 100 degrees a second, brakes to 6 in 8 frames, steps in 2 cm on two thumps, and from 6.0 s whips round while it sinks behind the steel (6.41 to 6.5 the bowl covers the frame). -> a view"""
        n = 400; q = np.linspace(0, max(t, 1e-6), n); w = 6+94*(1-smooth(0, .3333, q))+124*smooth(5.95, 6.23, q); az = -119.5+float(np.sum((w[1:]+w[:-1])/2)*(q[1]-q[0])); e = ss(5.95, 6.40, t); d = 40-2*sum(ss(h, h+.16, t) for h in s.hits[1:3])+4*e
        return view(65, d, az, lerp(26, 5.5, e), (0, 0, lerp(4.1-.07*(40-d if e == 0 else 4), 1.7, e)), 6.3, None)
    def cameras(s):
        v = lambda d, az, el, tgt=(0, 0, 4.1), fs=6.3, fo=None: view(65, d, az, el, tgt, fs, fo); s.dbg = dict(left=view(65, 60, -78, 30, (-16, 6, 2), 11, (-16, 4, 3)), top=v(150, -91, 80, (6, 0, 0), 16), room=view(24, 190, -70, 22, (-20, 0, 10), 16), inbowl=view(65, 46, -75, 42, (16, -2, 6), 11, (16, -2, 8)))
        return s.dbg | {n: s.cam_at(t) for n, t in s.WHEN.items()}
    WHEN = dict(land=0., start=.42, mid=2.2, late=5.9, whip=6.20, wipe_in=6.32, wipe=6.46)        # the stills lie on the path of the shot
