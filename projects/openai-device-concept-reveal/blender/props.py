"""Food, tools and vessels, each built the way the real one is made or grows."""
from mats import *
import room
_lib = {}
def lib(k, fn):
    if k not in _lib: _lib[k] = fn()
    return _lib[k]
def inst(name, data, c, loc, rot=(0,0,0), s=1., p=None):
    o = bpy.data.objects.new(name, data); o.location = loc; o.rotation_euler = rot; o.scale = (s,)*3 if np.isscalar(s) else s; o.parent = p; return link(o, c)
def rnoise(P, freq, seed, oct=3):
    """Smooth value noise at points, for lumps"""
    from mathutils import noise as N
    o = Vector((seed*13.1, seed*7.7, seed*3.3)); return np.array([N.fractal(Vector(p)*freq+o, 1., 2., oct) for p in P])
def sphere_pts(n, m): a = np.arange(n)/n*TAU; t = np.linspace(0, math.pi, m); A, T = np.meshgrid(a, t, indexing='ij'); return A, T

# ------------------------------------------------------------------ tomatoes
def tomato_mesh(seed, r=1.):
    rng = np.random.default_rng(seed); n, m = 128, 72; A, T = sphere_pts(n, m); ph = rng.uniform(0, 6, 4); lob = .028*np.cos(A*5+ph[0])+.018*np.cos(A*3+ph[1])+.010*np.cos(A*8+ph[2])
    R = np.sin(T)**.95*(1+lob*(np.sin(T)**2*.55+1.7*np.exp(-(T/.55)**2))); sq = rng.uniform(.80, .90); Z = np.cos(T)*sq-.21*np.exp(-(T/.34)**2)+.05*np.exp(-((math.pi-T)/.25)**2); tl = rng.normal(0, .05, 2); X, Y = R*np.cos(A), R*np.sin(A); Z = Z+X*tl[0]+Y*tl[1]
    return np.stack([X, Y, Z], -1).reshape(-1, 3)*r, grid_faces(n, m, True)[:, ::-1]
def calyx(seed, r, mat, c, p):
    rng = np.random.default_rng(seed+40); P = []
    for k in range(5+(seed % 2)):
        b = k/(5+(seed % 2))*TAU+rng.uniform(-.2, .2); L = r*rng.uniform(.70, 1.12); n = 18; s = np.linspace(0, 1, n); w = r*.062*np.sin(math.pi*np.clip(s*.86+.14, 0, 1))**.8*(1-.45*s); lift = rng.uniform(-.15, .55); curl = rng.uniform(-.8, 2.6); x = s*L*(1-.22*lift*s); z = r*(.66+.20*np.sin(s*2.2)*(1-.3*s)+lift*.42*s**2+.12*curl*s**4); tw = rng.normal(0, .5)*s**2; sw = (rng.normal(0, .20)*s**2+.03*np.sin(s*9+k))*L; V = []
        for i in range(n):
            for e in (-1, -.5, 0, .5, 1): y = e*w[i]+sw[i]; V.append((x[i]*math.cos(b)-y*math.sin(b), x[i]*math.sin(b)+y*math.cos(b), z[i]+abs(e)*w[i]*.45+e*w[i]*tw[i]))
        P.append((np.array(V), grid_faces(n, 5)))
    v, f, _ = join(P); o = mesh('calyx', v, f, mat, True, c); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .016*r; o.parent = p; return o
def tomato(loc, r, c, seed, rot=(0,0,0), stem=True, drops=0):
    m = lib('tomm', M_tomato); g = lib('tomg', lambda: green()); v, f = tomato_mesh(seed, r); o = mesh('tomato', v, f, m, True, c); o.location = (loc[0], loc[1], loc[2]+r*.83); o.rotation_euler = rot; calyx(seed, r, g, c, o)
    if stem: rng = np.random.default_rng(seed); q = rng.uniform(-.25, .25, 4); s = tube(catmull([(0,0,.60*r),(.02*r,0,.80*r),(q[0]*r*.5,q[1]*r*.5,1.02*r),(q[0]*r*1.2,q[1]*r*1.2,1.22*r)], 6), np.interp(np.linspace(0,1,19), [0,.4,.62,.7,1], np.array([.08,.052,.085,.055,.062])*r), 12); so = mesh('st', s[0], s[1], g, True, c); so.parent = o
    if drops: droplets(o, drops, seed, c, (.02, .16))
    return o
def green():
    m = Mat('greenstem', base=(.085,.165,.030), rough=.55, sss=.15, sss_scale=.05); o = m.coord('Object'); n = m.noise(o, 6, 4, .7); m.to('base', m.mix(n, (.055,.125,.018), (.15,.23,.055))).to('Normal', m.bump(m.noise(o, 22, 2), .4, .02)); return m.m
def droplets(ob, n, seed, c, size=(.02,.16), up=.15):
    """Water beads sitting on a mesh, flattened against the skin."""
    rng = np.random.default_rng(seed+9); me = ob.data; v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); nn = np.empty_like(v).ravel(); me.vertices.foreach_get('normal', nn); nn = nn.reshape(-1, 3); ok = np.where(nn[:, 2] > up)[0]; pick = rng.choice(ok, n); q = v[pick]; N = nn[pick]; e = rng.normal(0, 1, (n, 3)); X = np.cross(N, e); X /= np.linalg.norm(X, axis=1)[:, None]; Y = np.cross(N, X); s = size[0]+(size[1]-size[0])*rng.random(n)**3.2; S = np.stack([s*rng.uniform(.85, 1.2, n), s, s*rng.uniform(.45, .62, n)], -1)
    h = lib('dropm', lambda: coll('droplib', hidden=True)); w = lib('water', lambda: M_clear('waterdrop', (1,1,1), 1.33)); d = lib('drop', lambda: lathe('drop', [(0,-.25)]+[(math.sin(t)*(1 if t < 1.6 else 1), -math.cos(t)*1.+.0) for t in np.linspace(.25, math.pi-.02, 14)]+[(0,1.)], w, 20, h)); o = instancer('beads', (q, X, Y, N, S, np.zeros(n)), [d], c); o.parent = ob; return o
def vine(loc, c, seed=3, n=5, r=2.7, rot=0., drops=60):
    """A truss: one bent stalk, fruit on alternating sides."""
    g = empty('vine', c, loc); g.rotation_euler = (0, 0, rot); rng = np.random.default_rng(seed); gm = lib('tomg', green); P = catmull([(-r*2.35, .5, r*1.92), (-r*1.4, -.1, r*1.86), (-r*.4, .25, r*1.74), (r*.7, -.1, r*1.80), (r*1.7, .2, r*1.62), (r*2.5, .1, r*1.70), (r*3.0, .5, r*1.98)], 12); lk = np.linspace(0, 1, len(P)); s = tube(P, .17-.07*lk+.035*np.exp(-((lk*5) % 1-.5)**2/.01), 14); o = mesh('truss', s[0], s[1], gm, True, c); o.parent = g
    for k in range(n):
        sd = 1 if k % 2 else -1; x = (k-(n-1)/2)*r*1.12; R = r*rng.uniform(.88, 1.06); t = tomato((x, sd*R*.92, 0), R, c, seed*10+k, (rng.uniform(.25, .5)*sd, rng.normal(0, .12), rng.uniform(0, TAU)), False, drops); t.parent = g; top = np.array(t.location)+np.array(Euler(t.rotation_euler).to_matrix() @ Vector((0, 0, R*.62))); j = int(np.argmin(np.linalg.norm(P-top, axis=1))); a = P[j]; mid = (top+a)/2+np.array([rng.normal(0, .15), 0, .28]); q = tube(catmull([top, mid, a], 8), np.interp(np.linspace(0, 1, 17), [0, .40, .5, .60, 1], [.085, .070, .125, .070, .085]), 10); o = mesh('ped', q[0], q[1], gm, True, c); o.parent = g
    return g

# ------------------------------------------------------------------ garlic, lemon, pasta
def garlic(loc, c, seed=1, r=2.5, rot=(0,0,0)):
    def skin():
        m = Mat('garlicskin', rough=.50, sss=.30, sss_scale=.35, spec=.35, sheen=.12); m.set('sss_r', (1,.72,.5)); o = m.coord('Object'); s = sep(m, o); th = m.math('ARCTAN2', s[1], s[0]); fib = m.noise(comb(m, m.math('MULTIPLY', th, 16.), m.math('MULTIPLY', s[2], .30), 0.), 1., 4, .65, .15); v = m.ramp(m.noise(comb(m, m.math('MULTIPLY', th, 5.), m.math('MULTIPLY', s[2], .22), 3.), 1., 3, .6), [(.52, 0), (.72, 1)]); b = m.noise(o, .8, 4, .6)
        c0 = m.mix(b, (.60,.52,.41), (.76,.71,.61)); c0 = m.mix(m.math('MULTIPLY', v, .75), c0, (.36,.17,.21)); c0 = m.mix(m.math('MULTIPLY', m.ramp(fib, [(.55,0),(.7,1)]), .35), c0, (.52,.40,.27)); m.to('base', c0).to('Normal', m.bump(m.math('ADD', fib, m.math('MULTIPLY', b, .5)), .55, .035)); return m.m
    mt = lib('garlm', skin); rng = np.random.default_rng(seed); n, m = 220, 90; A, T = sphere_pts(n, m); k = 9; ph = np.sort(rng.uniform(0, TAU, k)+0)*0+np.arange(k)/k*TAU+rng.normal(0, .10, k); d = np.min(np.abs(((A[..., None]-ph+math.pi) % TAU)-math.pi), -1); lob = -.105*np.exp(-(d/.10)**2)+.075*(1-(d/(math.pi/k))**2)
    CT = np.linspace(0, 1, 97); CC = catmull([(0,1.70),(.13,1.72),(.12,1.30),(.19,.94),(.52,.60),(.90,.20),(1.0,-.18),(.88,-.50),(.52,-.70),(.0,-.64)], 14); CL = np.r_[0, np.cumsum(np.hypot(*np.diff(CC, axis=0).T))]; CL /= CL[-1]; t = T/math.pi; prof = np.maximum(0, np.interp(t, CL, CC[:, 0])); z = np.interp(t, CL, CC[:, 1]); env = np.exp(-((t-.58)/.26)**2); R = prof*(1+lob*env*1.3); tw = .55*np.clip(.34-t, 0, 1)*3; X, Y = R*np.cos(A+tw), R*np.sin(A+tw); P = np.stack([X, Y, z+.02*np.sin(A*3)*env], -1).reshape(-1, 3); P[:, 0] += .10*np.clip(P[:, 2]-.7, 0, 9)**1.5; P *= 1+.022*rnoise(P, 2.6, seed)[:, None]
    o = mesh('garlic', P*r, grid_faces(n, m, True)[:, ::-1], mt, True, c); o.location = (loc[0], loc[1], loc[2]+r*.70); o.rotation_euler = rot
    for q in range(5):                                                           # loose paper
        a0 = rng.uniform(0, TAU); u, v = np.meshgrid(np.linspace(-.42, .42, 14)*rng.uniform(.7, 1.1), np.linspace(.42, .78, 14), indexing='ij'); ed = .06*np.sin(u*17+q)+.03*np.sin(u*41); v = v+ed; rr = np.interp(v, CL, CC[:, 0])*(1.05+.30*np.clip((v-.60), 0, 1)*rng.uniform(.5, 2)); zz = np.interp(v, CL, CC[:, 1]); s = mesh('paper', np.stack([rr*np.cos(u+a0), rr*np.sin(u+a0), zz], -1).reshape(-1, 3)*r, grid_faces(14, 14), mt, True, c); s.parent = o
    return o
def clove(loc, c, seed, L=2.5, rot=(0,0,0)):
    def pm():
        m = Mat('clove', rough=.30, sss=.5, sss_scale=.4, coat=.2, coat_rough=.2); m.set('sss_r', (1,.8,.5)); o = m.coord('Object'); s = sep(m, o); m.to('base', m.mix(m.ramp(s[0], [(.05,1),(.4,0)]), (.83,.76,.58), (.60,.45,.26))).to('Normal', m.bump(m.noise(m.mapping(o, (.5,5,5)), 1.5, 3), .2, .03)); return m.m
    n, m = 40, 48; A, T = sphere_pts(n, m); t = T/math.pi; w = np.interp(t, [0,.06,.2,.45,.72,.92,1], [0,.10,.26,.44,.46,.27,0]); x = (1-t)*1.; Y, Z = w*np.cos(A), w*np.sin(A)*(.78+.3*np.sin(A)); P = np.stack([x*1.0-.5, Y*.85, Z*.8+.55*(x-.45)**2], -1).reshape(-1, 3)*L; o = mesh('clove', P, grid_faces(n, m, True)[:, ::-1], lib('clovm', pm), True, c); o.location = (loc[0], loc[1], loc[2]+L*.20); o.rotation_euler = rot; return o
def lemon(loc, c, seed=1, r=2.7, rot=(0,0,0)):
    def lm():
        m = Mat('lemon', rough=.34, sss=.25, sss_scale=.3, coat=.25, coat_rough=.18); m.set('sss_r', (1,.62,.12)); o = m.coord('Object'); v = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 5.2}); pit = m.ramp(v.outputs['Distance'], [(0, 0), (.16, 1)]); b = m.noise(o, .5, 4, .6); w = m.noise(o, 1.5, 3)
        c0 = m.mix(b, (.72,.44,.018), (.86,.62,.045)); c0 = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', 1., pit), .30), c0, (.52,.30,.01)); m.to('base', c0).to('Normal', m.bump(m.math('ADD', pit, m.math('MULTIPLY', w, 1.4)), .42, .045)); return m.m
    n, m = 96, 80; A, T = sphere_pts(n, m); t = T/math.pi; R = np.sin(T)**.9; X = np.cos(T)*1.22+.16*np.exp(-(T/.17)**2)-.10*np.exp(-((math.pi-T)/.15)**2); R = R*(1+.02*np.cos(A*5+seed)); P = np.stack([X, R*np.cos(A), R*np.sin(A)], -1).reshape(-1, 3); P *= 1+.03*rnoise(P, 1.6, seed)[:, None]; o = mesh('lemon', P*r, grid_faces(n, m, True)[:, ::-1], lib('lemm', lm), True, c); o.location = (loc[0], loc[1], loc[2]+r*.97); o.rotation_euler = rot; return o
def M_pasta():
    m = Mat('pasta', rough=.46, sss=.35, sss_scale=.10, spec=.45); m.set('sss_r', (1,.7,.3)); o = m.coord('Object'); m.to('base', m.mix(m.noise(o, 3., 3), (.70,.43,.115), (.82,.57,.20))).to('Normal', m.bump(m.noise(m.mapping(o, (.3, 6, 6)), 5, 2), .25, .008)); return m.m
def spaghetti(loc, c, rot=0., n=170, L=25., R=1.65, seed=2):
    """A tied fistful of dry pasta, a few sticks escaping."""
    g = empty('spag', c, loc); g.rotation_euler = (0, 0, rot); rng = np.random.default_rng(seed); P = []; rr = .095
    for i in range(n+9):
        if i < n: q = math.sqrt((i+.5)/n)*R*.94; a = i*2.39996; y, z = q*math.cos(a), q*math.sin(a); sp = rng.normal(0, .010, 2); dx = rng.normal(0, .35); f = 1+.55*np.array([-1, -.5, 0, .5, 1])**2*rng.uniform(.4, 1); xs = np.array([-.5, -.25, 0, .25, .5])*L+dx; Q = np.stack([xs, y*f+xs*sp[0]*.5, np.maximum(z*np.where(z < 0, 1, f)+R+xs*sp[1]*.3, rr)], -1)
        else: a = rng.normal(0, .22); o = np.array([rng.uniform(-5, 5), rng.choice([-1, 1])*rng.uniform(2.0, 4.8), rr]); xs = np.linspace(-.5, .5, 5)*L; Q = np.stack([o[0]+xs*math.cos(a), o[1]+xs*math.sin(a), np.full(5, rr)], -1)
        P.append(tube(Q, rr, 8))
    v, f, uv = join(P); o = mesh('spag', v, f, lib('pasm', M_pasta), True, c); o.parent = g; tw = Mat('twine', base=(.42,.30,.17), rough=.95); tw.to('Normal', tw.bump(tw.noise(tw.mapping(tw.coord('UV'), (6, 1, 1)), 5, 3), .8, .03)); a = np.linspace(0, TAU*3, 160); s = tube(np.stack([.26*(a/TAU-1.5)+.05*np.sin(a*3), (R*1.03+.05)*np.cos(a), (R*1.03+.05)*np.sin(a)+R], -1), .075, 8); t = mesh('tie', s[0], s[1], tw.m, True, c); t.parent = g
    for sg in (-1, 1): s = tube(catmull([(0, 0, R*2.1), (sg*.7, .3, R*2.1+.7), (sg*1.6, .5, R*2.1+.3), (sg*.8, .2, R*2.1+.02), (0, 0, R*2.1)], 10), .07, 8); t = mesh('bow', s[0], s[1], tw.m, True, c); t.parent = g; s = tube(catmull([(0, 0, R*2.1), (sg*.5, -1., R*1.8), (sg*1.1, -1.9, R*.9), (sg*1.6, -2.3, .1)], 10), .06, 8); t = mesh('end', s[0], s[1], tw.m, True, c); t.parent = g
    return g
def basil(loc, c, seed=2, stems=9, h=11., pot=True, s=1.):
    g = empty('basilpot', c, loc); g.scale = (s,)*3; H = coll('basl', hidden=True); mt = lib('basm', M_leaf); L = [room.leaf_mesh(f'bl{i}', 4.4, .70, .40, .45+.16*i, mt, H, .14, n=26, m=15) for i in range(4)]; rng = np.random.default_rng(seed); st = lib('tomg', green); parts = []; z0 = 0
    if pot:
        r = 5.0; H0 = 9.2; o = lathe('pot', fillet([(0,.0),(r*.66,0),(r*.92,H0*.78),(r*1.06,H0*.78),(r*1.09,H0),(r*.95,H0),(r*.93,H0*.86),(0,H0*.86)], [0,.25,.10,.18,.22,.15,.2,0], 6), lib('terr', M_terra), 160, c); o.parent = g; z0 = H0*.86; so = Mat('soil', base=(.030,.018,.011), rough=.98); q = Vector; n = 90; xx = np.random.default_rng(3).uniform(-1, 1, (5200, 2)); xx = xx[np.hypot(*xx.T) < 1][:3600]*r*.92; hh = np.random.default_rng(4).uniform(.05, .22, len(xx)); cb = mesh('crumb', *(lambda b: (b[0], b[1]))((np.array([(-1,-1,-1),(1,-1,-.8),(1,1,-1),(-1,.9,-1),(-.8,-1,1),(.9,-.8,.8),(1,1,.9),(-1,.8,1)])*.5, np.array([(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]))), so.m, True, H); e = np.random.default_rng(5).normal(0, 1, (len(xx), 3)); X = e/np.linalg.norm(e, axis=1)[:, None]; Y = np.cross(X, [0, 0, 1.]); Y /= np.linalg.norm(Y, axis=1)[:, None]; Z = np.cross(X, Y); o = instancer('soil', (np.stack([xx[:, 0], xx[:, 1], z0+hh*.3], -1), X, Y, Z, np.stack([hh*1.6]*3, -1), hh), [cb], c); o.parent = g
    for k in range(stems):
        a = k/stems*TAU+rng.normal(0, .3); r0 = rng.uniform(.4, 2.6); lean = rng.uniform(.10, .50); HH = h*rng.uniform(.62, 1.1); P = np.array([[r0*math.cos(a)+lean*HH*t**1.5*math.cos(a), r0*math.sin(a)+lean*HH*t**1.5*math.sin(a), z0+HH*t] for t in np.linspace(0, 1, 14)]); parts.append(tube(P, np.linspace(.17, .07, 14), 8)); tw = rng.uniform(0, TAU); nn = 6
        for j in range(nn):
            t = .28+.72*j/(nn-1); q = np.array([np.interp(t*13, range(14), P[:, d]) for d in range(3)]); top = j == nn-1; sz = (1.30-.62*t)*rng.uniform(.78, 1.12)*(.62 if top else 1)
            for sd in range(4 if top else 2): b = tw+j*math.pi/2+sd*(math.pi/2 if top else math.pi)+rng.normal(0, .22); up = -.52+1.0*t**1.7+rng.normal(0, .16); o = inst('l', L[rng.integers(4)].data, c, q+.20*np.array([math.cos(b), math.sin(b), .3]), (rng.normal(0, .22), -up, b), sz, g)
    v, f, uv = join(parts); o = mesh('stems', v, f, st, True, c); o.parent = g; return g
def leaf_on(loc, c, rot, s=1.): H = lib('basl2', lambda: coll('bas2', hidden=True)); mt = lib('basm', M_leaf); d = lib('bleaf', lambda: room.leaf_mesh('blx', 4.4, .70, .35, .30, mt, H, .14, n=26, m=15)); return inst('lf', d.data, c, loc, rot, s)

# ------------------------------------------------------------------ vessels and tools
def oil(loc, c, h=22., r=3.1):
    g = empty('oil', c, loc); gl = M_clear('oilglass', (.90,.95,.82), 1.5, smear=.12); o = lathe('oilb', fillet([(0,.35),(r*.80,.35),(r,.0),(r,h*.62),(r*.36,h*.80),(r*.33,h*.96),(r*.42,h*.965),(r*.42,h),(r*.26,h),(r*.26,h*.80),(r-.22,h*.60),(r-.22,.7),(0,.7)], [0,.2,.35,2.2,2.2,.05,.08,.08,.05,2.2,2.0,.3,0], 10), gl, 192, c); o.parent = g
    f = h*.50; q = lathe('oill', fillet([(0,.69),(r-.21,.69),(r-.21,f),(0,f)], [0,.3,.03,0], 8), M_clear('oliveoil', (.88,.70,.065), 1.47, shadow=(.85,.66,.10)), 160, c); q.parent = g; ck = Mat('cork', base=(.46,.29,.15), rough=.9); n = ck.noise(ck.coord('Object'), 3, 4, .75); ck.to('base', ck.mix(ck.ramp(n, [(.5,0),(.62,1)]), (.52,.34,.18), (.22,.12,.06))).to('Normal', ck.bump(n, .5, .05)); k = lathe('cork', fillet([(0,h*.90),(r*.25,h*.90),(r*.30,h*1.055),(0,h*1.055)], [0,.03,.08,0], 5), ck.m, 64, c); k.parent = g
    lb = Mat('label', base=(.76,.70,.58), rough=.8); lb.to('Normal', lb.bump(lb.noise(lb.coord('Object'), 5, 4, .7), .2, .01)); a = np.linspace(-1.05, 1.05, 60)-math.pi/2; V = np.array([((r+.012)*math.cos(q), (r+.012)*math.sin(q), z) for q in a for z in (h*.20, h*.47)]); o = mesh('label', V, grid_faces(60, 2)[:, ::-1], lb.m, True, c); o.parent = g
    ink = Mat('ink', base=(.06,.085,.04), rough=.7).m
    for t, sz, z in (('olio', 1.9, .365), ('nuovo raccolto', .52, .275)):
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = sz; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.font = bpy.data.fonts.load('/System/Library/Fonts/Supplemental/Baskerville.ttc', check_existing=True); to = bpy.data.objects.new('t', cu); link(to, c); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(to.evaluated_get(dg)); bpy.data.objects.remove(to); v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); an = v[:, 0]/r-math.pi/2; w = np.stack([(r+.02)*np.cos(an), (r+.02)*np.sin(an), h*z+v[:, 1]], -1); me.vertices.foreach_set('co', w.astype(np.float32).ravel()); me.materials.clear(); me.materials.append(ink); x = link(bpy.data.objects.new('t', me), c); x.parent = g
    return g
def board(loc, c, size=(34,21,2.3), rot=0., mat=None):
    o = rbox('board', size, .5, mat or lib('bdm', lambda: M_timber('maple', (.60,.395,.215), (.34,.185,.085), 5.2, 0, .30, .46, 0., 1.4, 7., .35)), c, 5, (loc[0], loc[1], loc[2]+size[2]/2), (0, 0, rot)); return o
def knife(loc, c, rot=0., L=20.):
    """Laid flat: ground blade with a bright edge, riveted handle."""
    g = empty('knife', c, loc); g.rotation_euler = (0, 0, rot); n = 60; t = np.linspace(0, 1, n); top = 2.15-.55*t**3.2-1.0*np.clip(t-.72, 0, 1)**1.5*3.0; bot = -2.2+.02*t+3.95*np.clip(t-.45, 0, 1)**2.3*(1/.55**2.3)*.60; top = np.maximum(top, bot+.02); V = []
    for i in range(n):
        for k, (q, z) in enumerate(((0, .10), (.35, .115), (.82, .055), (1, .006))): V.append((t[i]*L, top[i]*(1-q)+bot[i]*q, .13+z))
    A = np.array(V); B = A.copy(); B[:, 2] = .26-B[:, 2]; f = grid_faces(n, 4); st = lib('blade', lambda: M_metal('bladest', (.66,.665,.67), .17, 1.2, 'Y')); o = mesh('blade', np.vstack([A, B]), np.vstack([f[:, ::-1], f+len(A)]), st, True, c); o.data.set_sharp_from_angle(angle=.05); o.parent = g
    w = lib('hndl', lambda: M_timber('ebony', (.105,.055,.032), (.022,.012,.008), 4., 0, .2, .38, 0., .6, 3., 0.))
    for z in (.0, .46): h = rbox('scale', (11.6, 2.5, .62), .26, w, c, 5, (-6.2, .75, z-.05+.05)); h.parent = g
    b = rbox('tang', (12.2, 2.35, .24), .05, st, c, 2, (-5.9, .75, .21)); b.parent = g; bo = rbox('bolst', (1.2, 2.6, .95), .16, st, c, 4, (-.3, .72, .23)); bo.parent = g
    for x in (-2.6, -6.2, -9.8): r = cyl('riv', .30, .08, M_metal('rivet', (.70,.62,.45), .2), c, (x, .75, .735), .02, 32); r.parent = g
    return g
def salt(loc, c, r=3.6):
    g = empty('salt', c, loc); w = lib('olive', lambda: M_timber('olivew', (.52,.32,.13), (.17,.085,.030), 9., 0, .22, .36, 0., .5, 11., 0.)); o = lathe('sb', fillet([(0,0),(r*.55,0),(r,r*.72),(r*.99,r*.95),(r*.88,r*.95),(r*.52,r*.25),(0,r*.20)], [0,.3,1.6,.12,.12,1.6,0], 9), w, 160, c); o.parent = g; H = coll('sal', hidden=True); m = Mat('salt', base=(.88,.88,.87), rough=.25, trans=.35, ior=1.54, sss=.2, sss_scale=.05).m; cb = rbox('fl', (1, .8, .28), .04, m, H, 1); rng = np.random.default_rng(2); n = 2600; q = rng.uniform(-1, 1, (n*2, 2)); q = q[np.hypot(*q.T) < 1][:n]*r*.83; rr = np.hypot(*q.T)/r; z = r*(.62+.22*np.exp(-(rr/.45)**2)-.10*rr)+rng.normal(0, .05, len(q)); e = rng.normal(0, 1, (len(q), 3)); X = e/np.linalg.norm(e, axis=1)[:, None]; Y = np.cross(X, [0, .1, 1.]); Y /= np.linalg.norm(Y, axis=1)[:, None]; s = rng.uniform(.06, .24, len(q)); p = instancer('flakes', (np.stack([q[:, 0], q[:, 1], z], -1), X, Y, np.cross(X, Y), np.stack([s]*3, -1), s), [cb], c); p.parent = g; bd = lathe('sbed', [(0, r*.80), (r*.45, r*.70), (r*.86, r*.52)], m, 64, c); bd.data.flip_normals(); bd.parent = g; return g
def crumbs(c, n=260, area=(-26,26,-20,16), seed=1, size=(.015,.10), col=(.80,.70,.52), avoid=((0,0,5.2),), z=0., name='crumbs'):
    rng = np.random.default_rng(seed); H = coll('cr'+name, hidden=True); m = Mat(name, base=col, rough=.9, sss=.1).m; v, f = np.array([(-1,-1,-1),(1,-1,-.7),(.9,1,-1),(-1,.8,-1),(-.7,-1,.8),(.9,-.6,1),(1,.9,.6),(-1,.8,.9)])*.5, np.array([(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); cb = mesh('cb', v, f, m, True, H); cl = rng.uniform([area[0], area[2]], [area[1], area[3]], (7, 2)); q = cl[rng.integers(7, size=n)]+rng.normal(0, 4.2, (n, 2))*rng.random((n, 1)); q[::3] = rng.uniform([area[0], area[2]], [area[1], area[3]], (len(q[::3]), 2)); k = np.ones(n, bool)
    for x, y, r in avoid: k &= np.hypot(q[:, 0]-x, q[:, 1]-y) > r
    q = q[k]; n = len(q); s = size[0]+(size[1]-size[0])*rng.random(n)**3; e = rng.normal(0, 1, (n, 3)); X = e/np.linalg.norm(e, axis=1)[:, None]; Y = np.cross(X, [0, .1, 1.]); Y /= np.linalg.norm(Y, axis=1)[:, None]; return instancer(name, (np.stack([q[:, 0], q[:, 1], z+s*.4], -1), X, Y, np.cross(X, Y), np.stack([s, s*rng.uniform(.5, 1, n), s*rng.uniform(.4, 1, n)], -1), s), [cb], c)
def cloth_sim(key, build, frames=70, colliders=(), quality=8, mass=.25, bend=.4, stiff=18.):
    """Drops a real cloth once and keeps the result on disk."""
    fp = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+f'/cache/{key}.npy'; ob = build()
    if not os.path.exists(fp):
        os.makedirs(os.path.dirname(fp), exist_ok=True); s = bpy.context.scene; s.frame_set(1); m = ob.modifiers.new('cl', 'CLOTH'); st = m.settings; st.quality = quality; st.mass = mass; st.tension_stiffness = st.compression_stiffness = stiff; st.shear_stiffness = stiff*.4; st.bending_stiffness = bend; st.tension_damping = st.compression_damping = 5; st.air_damping = 1.; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .10; m.collision_settings.distance_min = .10; m.collision_settings.collision_quality = 4; m.point_cache.frame_end = frames+1; g0 = s.gravity[:]; s.gravity = (0, 0, -98.); cs = []
        for o in colliders: q = o.modifiers.new('co', 'COLLISION'); o.collision.thickness_outer = .06; o.collision.cloth_friction = 12; cs.append((o, q))
        for f in range(1, frames+1): s.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get(); me = ob.evaluated_get(dg).data; v = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', v); np.save(fp, v); ob.modifiers.remove(m); [o.modifiers.remove(q) for o, q in cs]; s.gravity = g0; s.frame_set(1)
    ob.data.vertices.foreach_set('co', np.load(fp)); ob.data.update(); return ob
def towel(c, loc, mat, key='towel', size=(44, 62), seed=4, table=None, height=9., crumple=1., nu=120, nv=168):
    """A tea towel let go over the table."""
    rng = np.random.default_rng(seed)
    def build():
        U, V = np.meshgrid(np.linspace(-.5, .5, nu), np.linspace(-.5, .5, nv), indexing='ij'); x, y = U*size[0], V*size[1]; ph = rng.uniform(0, TAU, 6); k = crumple; X = x*.62+k*2.0*np.sin(y*.16+ph[0]); Y = y*.50+k*2.2*np.sin(x*.20+ph[1]); Z = height+k*(3.2*np.sin(x*.34+ph[2])*np.cos(y*.10+ph[3])+3.0*np.sin(y*.30+ph[4])+1.4*np.sin(x*.8+y*.5)); o = mesh('towel', np.stack([X, Y, Z], -1).reshape(-1, 3), grid_faces(nu, nv), mat, True, c, np.stack([x+99, y+99], -1).reshape(-1, 2)); o.location = loc; bpy.context.view_layer.update(); return o
    pl = rbox('pl', (160, 120, 2), .3, None, c, 2, (0, 0, -1)); pl.hide_render = True; bpy.context.view_layer.update(); o = cloth_sim(key, build, 60, (pl,)); bpy.data.objects.remove(pl); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .07; s.offset = 0; b = o.modifiers.new('u', 'SUBSURF'); b.levels = b.render_levels = 1; return o
