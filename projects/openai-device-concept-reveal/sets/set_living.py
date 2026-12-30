"""D. Living-room corner: scenes 07 (state 'wrong'), 10 ('open'), 18 ('finished').
Living(state) builds the room round Dot. Add a scene time to see that moment as a still: Living('wrong+2.4') is 'wrong' posed at 2.4 s of its shot.
Room coordinates: floor z = 0, back wall y = 95.5, left wall x = -92, window in the right wall x = 160, bookcase x -28..52, y 66..94, 56 cm tall. In 'finished' the whole room is
hung on s.root and moved, so that Dot (still at the origin) stands on the middle shelf, which is now the right way round.
SAFE AZIMUTHS (the room is closed on all sides, but only the back half is dressed): 'wrong' -145 .. -45, 'open' -100 .. -30 (lamp and phone are placed for -80 -> -40), 'finished' -122 .. -58 at 31 cm
(beyond that the camera meets the books or the case). Never lower than 6 degrees in 'open': the cardboard box and the phone hide the lamp."""
from base import *
from mathutils.kdtree import KDTree
BX0, BX1, BY, BD, BT = -28., 52., 66., 28., 1.8            # bookcase: left, right, front, depth, board thickness
MID = 28.                                                  # height of the middle of the middle shelf
def SC(): return bpy.context.scene.collection
def rad(*a): return tuple(math.radians(q) for q in a)
def wander(n, period, amp, rng): return amp*(device.smooth_noise(n, max(2, period), rng)*.55+device.smooth_noise(n, max(2, period*.31), rng)*.30+device.smooth_noise(n, max(2, period*.09), rng)*.15)
def shape(ob, V): ob.data.vertices.foreach_set('co', np.asarray(V, np.float32).ravel()); ob.data.update(); return ob
def sharp(o, a=.7): o.data.set_sharp_from_angle(angle=a); return o

# ------------------------------------------------------------------ wood that is cut, not mapped
def on_uv(mt):
    """grain follows the UV map (centimetres along and across each board), not the object's axes"""
    t = mt.node_tree; T = t.nodes.new('ShaderNodeTexCoord'); T.name = 'boards'; up = t.nodes.new('ShaderNodeCombineXYZ'); up.inputs[2].default_value = 1.
    for l in list(t.links):
        if l.from_node.type == 'TEX_COORD' and l.from_node.name != 'boards' and l.from_socket.name in ('Object', 'Normal'): to, src = l.to_socket, (T.outputs['UV'] if l.from_socket.name == 'Object' else up.outputs[0]); t.links.remove(l); t.links.new(src, to)
    return mt
def plank_geo(L, w, t, r=.08, seed=0, P=80., cup=0., nl=2, seg=3):
    """grain along x, width along y, thickness along z, centred. Every board is cut from its own part of the log. P = the plank size of its material"""
    a, b = w/2, t/2; r = min(r, b*.95); q = np.linspace(-math.pi/2, 0, seg+1); H = [(0, -b), (a*.45, -b)]+[(a-r+r*math.cos(k), -b+r+r*math.sin(k)) for k in q]+[(a-r+r*math.cos(k), b-r+r*math.sin(k)) for k in q+math.pi/2]+[(a*k, b) for k in (.72, .45, .16)]
    H = np.array(H); loop = np.vstack([H, H[::-1]*[-1, 1]]); n = len(loop); loop[:, 1] += np.where(loop[:, 1] > 0, cup*(loop[:, 0]/a)**2, 0); per = np.r_[0, np.cumsum(np.hypot(*np.diff(loop, axis=0).T))]; per -= per[-1]/2; c = r*.7
    xs = [0, c]+list(np.linspace(0, L, nl+2)[1:-1])+[L-c, L]; V, U = [], []
    for i, x in enumerate(xs): e = i in (0, len(xs)-1); k = np.array([(a-c)/a, (b-c)/b]) if e else np.ones(2); V.append(np.c_[np.full(n, x-L/2), loop*k]); U.append(np.c_[np.full(n, x+seed*137.3), per+P*(seed % 977)+P*.13])
    F = grid_faces(len(xs), n); i = np.arange(n//2-1); cap = np.stack([i, i+1, n-2-i, n-1-i], -1); return np.vstack(V), np.vstack([F[:, ::-1], cap[:, ::-1], cap+(len(xs)-1)*n]), np.vstack(U)
def plank(name, L, w, t, mat, loc=(0, 0, 0), rot=(0, 0, 0), r=.08, seed=0, P=80., p=None, **k): v, f, uv = plank_geo(L, w, t, r, seed, P, **k); o = mesh(name, v, f, mat, True, None, uv); sharp(o); o.location = loc; o.rotation_euler = rot; o.parent = p; return o
def M_floor(): return on_uv(M_timber('oakfloor', (.40,.245,.128), (.185,.098,.046), 40., 0, .34, .43, 0., 1.25, 5.))
def M_dark(): return on_uv(M_timber('darkoak', (.150,.088,.050), (.044,.025,.015), 80., 0, .30, .50, 0., .5, 9.))
def floor(mat, x0=-99., x1=163., y0=-192., y1=97., bw=13., gap=.17, seed=4):
    """solid boards laid away from the camera: gaps, eased edges, a hair of height between neighbours"""
    r = np.random.default_rng(seed); parts = []; n = 1; x = x0
    while x < x1:
        y = y0-r.uniform(0, 100)
        while y < y1:
            L = r.uniform(95, 205); v, f, uv = plank_geo(L-gap*.6, bw-gap, 2., .075, n, 40., -.012, 12); w = np.stack([-v[:, 1]+x+bw/2, v[:, 0]+y+L/2, v[:, 2]-1.], -1); k = np.clip((np.hypot(w[:, 0], w[:, 1])-13)/20, 0, 1); w[:, 2] += k*(r.normal(0, .014)+.010*np.sin(w[:, 1]*.07+n)); w[:, 2] = np.where(k == 0, np.minimum(w[:, 2], 0), w[:, 2]); parts.append((w, f, uv)); y += L; n += 1
        x += bw
    v, f, uv = join(parts); o = sharp(mesh('floor', v, f, mat, True, None, uv)); u = Mat('under', base=(.018,.012,.008), rough=1.); rbox('sub', (x1-x0+6, y1-y0+110, 1), 0, u.m, None, 1, ((x0+x1)/2, (y0+y1)/2-40, -1.35)); return o

# ------------------------------------------------------------------ the raw edge
def M_chip():
    m = Mat('chip', rough=.95, spec=.15); a = m.n('ShaderNodeAttribute', attribute_name='tone').outputs['Fac']; d = m.n('ShaderNodeAttribute', attribute_name='dark').outputs['Fac']; o = m.coord('Object'); fib = m.noise(m.mapping(o, (2.2, 9, 30)), 1., 4, .7); fin = m.noise(m.mapping(o, (9, 40, 60)), 1., 2, .6)
    c = m.ramp(a, [(0, (.24,.13,.065)), (.10, (.52,.35,.195)), (.45, (.68,.51,.32)), (.80, (.78,.63,.43)), (1., (.86,.74,.55))]); c = m.mix(m.math('MULTIPLY', m.ramp(fib, [(.46, 0), (.70, 1)]), .30), c, (.46,.30,.165)); c = m.mix(d, c, (.115,.058,.026)); m.to('base', c).to('Normal', m.bump(m.math('ADD', fib, m.math('MULTIPLY', fin, .5)), .7, .02)); return m.m
def chips_lib(mat, n=5, seed=2):
    H = coll('chiplib', hidden=True); r = np.random.default_rng(seed); out = []
    for i in range(n):
        k = 9; a = np.sort(r.uniform(0, TAU, k)); R = r.uniform(.6, 1., k); x, y = .5*R*np.cos(a)*(1+.3*(np.cos(a) > 0)), .5*R*np.sin(a); bend = r.uniform(-.25, .25); z = bend*x*x*2+r.normal(0, .03, k); top = np.stack([x, y, z+.03], -1); V = np.vstack([top, top-[0, 0, .06], [[0, 0, .035]], [[0, 0, -.035]]]); F = [(j, (j+1) % k, 2*k) for j in range(k)]+[((j+1) % k+k, j+k, 2*k+1) for j in range(k)]+[(j+k, (j+1) % k+k, (j+1) % k, j) for j in range(k)]; t = r.uniform(.14, .72)
        out.append(mesh(f'fl{i}', V, F, mat, False, H, attrs=dict(tone=('FLOAT', np.full(len(V), t)), dark=('FLOAT', np.zeros(len(V))))))
    return out
def raw_edge(L, T, mat, lib, p, y=0., seed=5):
    """the unbanded edge of a chipboard shelf: pressed flakes, coarse in the core, fine at the faces, some torn out. Lies in xz, faces -y"""
    r = np.random.default_rng(seed); nx, nz = int(L/.05), 40; x, z = np.meshgrid(np.linspace(-L/2, L/2, nx), np.linspace(-T/2, T/2, nz), indexing='ij'); x, z = x.ravel(), z.ravel(); Y = np.zeros(len(x)); tone = np.zeros(len(x)); dark = np.zeros(len(x))
    zone = np.abs(z)/(T/2)+.10*np.interp(x, np.linspace(-L/2, L/2, 160), r.normal(0, 1, 160))
    for sx, sz, dep, sel in ((.85, .125, .030, zone <= .72), (.20, .040, .012, zone > .72)):
        n = int((L+2)*(T+.2)/(sx*sz)*1.15); fx, fz = r.uniform(-L/2-1, L/2+1, n), r.uniform(-T/2-.1, T/2+.1, n); tr = KDTree(n); [tr.insert((a/sx, b/sz, 0), i) for i, (a, b) in enumerate(zip(fx, fz))]; tr.balance(); fd = r.normal(0, dep, n); torn = r.random(n) < .055; fd = np.where(torn, fd-r.uniform(1.6, 4.2, n)*dep, fd); ft = np.clip(r.normal(.55, .22, n), .08, .97); ft = np.where(r.random(n) < .022, .0, ft); tx, tz = r.normal(0, dep*.9, n), r.normal(0, dep*2.6, n)
        for i in np.where(sel)[0]:
            (c0, a, d0), (c1, b, d1) = tr.find_n((x[i]/sx, z[i]/sz, 0), 2); g = min(1., (d1-d0)*3.2); Y[i] = fd[a]+tx[a]*(x[i]-fx[a])+tz[a]*(z[i]-fz[a])-(1-g)**2*dep*.8; tone[i] = ft[a]; dark[i] = min(1., .42*(1-g)**2+(.40 if torn[a] else 0.))
    for x0, sg, wd_, dp in ((-23.5, 1, 1.1, .34), (-8.6, -1, .7, .24), (9.8, 1, .8, .28), (25.0, -1, 1.4, .36)): k = np.exp(-((x-x0)/wd_)**4)*np.clip((sg*z/(T/2)-.15)/.7, 0, 1)**.7; Y -= dp*k*(1+.5*np.sin(x*7)); dark = np.clip(dark+.18*k, 0, 1)                                                                     # corners that crumbled away
    Y += .035*np.sin(x*.9+1)*np.cos(x*.23)+r.normal(0, .004, len(x)); o = mesh('raw', np.stack([x, -Y, z], -1), grid_faces(nx, nz), mat, False, None, attrs=dict(tone=('FLOAT', tone), dark=('FLOAT', dark))); o.parent = p
    n = int(L*4); X = np.stack([np.ones(n), r.normal(0, .30, n), r.normal(0, .22, n)], -1); X /= np.linalg.norm(X, axis=1)[:, None]; N = np.stack([r.normal(0, .4, n), -np.abs(r.normal(.7, .5, n)), r.normal(0, .9, n)], -1); Yv = np.cross(N, X); Yv /= np.linalg.norm(Yv, axis=1)[:, None]; s = r.uniform(.12, .75, n)*r.uniform(.5, 1., n); q = instancer('flakes', (np.stack([r.uniform(-L/2, L/2, n), -r.uniform(-.05, .035, n), r.uniform(-T*.42, T*.42, n)], -1), X, Yv, np.cross(X, Yv), np.stack([s, s*r.uniform(.15, .4, n), np.full(n, .5)], -1), r.random(n)), lib, None); q.parent = p; o.location = q.location = (0, y, 0); return o
def lip(L, mat, p, z, up, seed):
    """veneer that broke when the board was sawn"""
    r = np.random.default_rng(seed); n = int(L/.07); x = np.linspace(-L/2, L/2, n); f = -.035+.030*device.smooth_noise(n, 9, r)+.018*r.normal(0, 1, n); b = np.clip(device.smooth_noise(n, 60, r)-1.0, 0, 1)*.42; f = f+b*(1+.4*r.normal(0, 1, n)); ys = [f, f+.02, np.full(n, .35), np.full(n, .7)]; zs = [z-.02*up, z+.022*up, z+.022*up, z+.004*up]; V = np.stack([np.stack([x, y, np.full(n, q)], -1) for y, q in zip(ys, zs)], 1).reshape(-1, 3); uv = np.stack([V[:, 0]+400+seed*31, V[:, 1]+80*(40+seed)+30], -1); F = grid_faces(n, 4); o = mesh('lip', V, F if up > 0 else F[:, ::-1], mat, True, None, uv); o.parent = p; return o
def cam_lock(mat, dk, loc, rot, p, ang=.4):
    """the zinc disc that pulls two boards together"""
    g = empty('cam', None, loc, p); g.rotation_euler = rot; o = lathe('camd', fillet([(0,.02),(.42,.02),(.46,.05),(.70,.05),(.74,.0)], [0,.03,.03,.02,0], 4), mat, 48); o.parent = g; h = lathe('camh', [(.735,.004),(.79,.004)], dk, 48); h.parent = g
    for k in (0, math.pi/2): q = rbox('cx', (.62, .13, .02), .0, dk, None, 1, (0, 0, .018), (0, 0, ang+k)); q.parent = g
    return g
def raw_shelf(W, lib, L=76.4, D=27.4):
    g = empty('midshelf'); plank('ms', L, D-.5, BT, W['dark'], (0, .25, 0), r=.03, seed=61, p=g); raw_edge(L, BT-.03, W['chip'], lib, g, -D/2); [setattr(lip(L, W['dark'], g, sg*(BT/2-.01), sg, 3+sg), 'location', (0, -D/2, 0)) for sg in (-1, 1)]; [setattr(mesh('pale', [(-L/2, -D/2+.01, sg*(BT/2+.004)), (L/2, -D/2+.01, sg*(BT/2+.004)), (L/2, -D/2+.62, sg*(BT/2+.004)), (-L/2, -D/2+.62, sg*(BT/2+.004))], [(0, 1, 2, 3)], W['chip'], False, None, attrs=dict(tone=('FLOAT', [.6]*4), dark=('FLOAT', [.1]*4))), 'parent', g) for sg in (-1, 1)]
    for x in (-L/2+3.4, L/2-3.4):
        for y in (-D/2+3.6, D/2-3.6): cam_lock(W['zinc'], W['blk'], (x, y, -BT/2-.004), (math.pi, 0, 0), g, x+y)
    return g

# ------------------------------------------------------------------ paper goods
def M_kraft(name='kraft', col=(.415,.275,.155), img=None):
    m = Mat(name, rough=.88, spec=.2); o = m.coord('UV'); fib = m.noise(m.mapping(o, (3, 16, 1), (0, 0, .25)), 1.6, 4, .75); sp = m.noise(o, 13., 2, .7); cl = m.noise(o, .16, 5, .62); c = m.mix(cl, tuple(q*.80 for q in col), tuple(q*1.16 for q in col)); c = m.mix(m.math('MULTIPLY', m.ramp(sp, [(.60, 0), (.72, 1)]), .40), c, tuple(q*.42 for q in col)); c = m.mix(m.math('MULTIPLY', m.ramp(fib, [(.52, 0), (.70, 1)]), .22), c, tuple(q*1.45 for q in col)); sc = m.ramp(m.noise(m.mapping(o, (.12, 7, 1), (0, 0, .7)), 1., 2, .5), [(.70, 0), (.73, 1)]); c = m.mix(m.math('MULTIPLY', sc, .30), c, tuple(q*1.6 for q in col))
    if img is not None: c = m.mix(1., c, m.n('ShaderNodeTexImage', {'Vector': m.coord('UV')}, image=img, extension='CLIP').outputs[0], 'MULTIPLY')
    m.to('base', c).to('Normal', m.bump(m.math('ADD', fib, m.math('MULTIPLY', cl, 2.)), .30, .012)); return m.m
def card_geo(w, h, T=.36, pitch=.74, rag=(0, 0, 0, 0), bend=None, seed=0, dent=.05, du=.09, dv=.45, torn=.35, roll=None):
    """corrugated board: two liners and a real wave between them. x runs across the flutes, y along them. rag = how ragged the left, right, front and back edges are (cm); bend(y) or roll(x) -> angle in radians, counted from the front / left edge"""
    r = np.random.default_rng(seed); nu, nv = int(w/du)+1, int(h/dv)+1; s, q = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); com = [wander(n, n*3./L, a, r) for n, L, a in ((nv, h, rag[0]), (nv, h, rag[1]), (nu, w, rag[2]), (nu, w, rag[3]))]; P = []; ph = r.uniform(0, TAU, 6)
    yy = np.linspace(-3, (w if roll else h)+3, 600); fn = roll or bend; an = np.asarray(fn(yy), float)*np.ones(600) if fn else np.zeros(600); st = yy[1]-yy[0]; cy, cz = np.cumsum(np.cos(an))*st, np.cumsum(np.sin(an))*st; i0 = np.argmin(np.abs(yy)); cy -= cy[i0]; cz -= cz[i0]
    for k in (0, 1, 2):
        e = [c+np.abs(wander(len(c), len(c)*.09, a*torn, r))*(1.6 if k == 0 else .6) for c, a in zip(com, rag)]; U = -w/2+e[0][None]+(w-e[0]-e[1])[None]*s; V = e[2][:, None]+(h-e[2]-e[3])[:, None]*q; wv = np.sin(TAU*U/pitch); Z = [T/2+.010*wv, (T/2-.02)*wv, -T/2+.010*wv][k]; Z = Z+dent*(np.sin(U*.31+ph[0])*np.cos(V*.27+ph[1])+.6*np.sin(U*.83+V*.41+ph[2])+.35*np.sin(V*1.3-U*.6+ph[3])); K = U+w/2 if roll else V; a = np.interp(K, yy, an); y, z = np.interp(K, yy, cy), np.interp(K, yy, cz); P.append((np.stack([y-Z*np.sin(a), V, z+Z*np.cos(a)] if roll else [U, y-Z*np.sin(a), z+Z*np.cos(a)], -1).reshape(-1, 3), grid_faces(nu, nv), np.stack([U+40*k, V], -1).reshape(-1, 2)))
    return join(P)
def card(name, w, h, mat, loc=(0, 0, 0), rot=(0, 0, 0), **k): v, f, uv = card_geo(w, h, **k); o = mesh(name, v, f, mat, True, None, uv); o.location = loc; o.rotation_euler = rot; return o
def M_tape():
    m = Mat('tape', base=(.36,.205,.085), rough=.16, spec=.55, coat=.5, coat_rough=.06); o = m.coord('UV'); w = m.noise(m.mapping(o, (.5, 4, 1)), 1.4, 4, .6, .5); m.to('base', m.mix(m.noise(o, .5, 4, .6), (.30,.165,.066), (.44,.27,.125))).to('Normal', m.bump(w, .35, .05)).to('rough', m.math('MULTIPLY_ADD', w, .30, .05)); return m.m
def ribbon(name, P, w, mat, seed=0, wr=.02, side=(1, 0, 0), zig=True):
    """tape or a strip of paper along a path; ends cut by the teeth of a dispenser"""
    r = np.random.default_rng(seed); P, L = resample(catmull(P, 12), .18); n, m = len(P), 23; T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; S = np.tile(np.array(side, float), (n, 1)); S -= T*np.sum(S*T, 1)[:, None]; S /= np.linalg.norm(S, axis=1)[:, None]; N = np.cross(S, T); q = np.linspace(-.5, .5, m); V = P[:, None]+S[:, None]*(q*w)[None, :, None]+N[:, None]*(wr*(np.sin(np.arange(n)[:, None]*.35+q[None]*9)*.5+r.normal(0, .25, (n, m))))[..., None]
    if zig: t = .16*np.abs(((np.arange(m)) % 2)-.5); V[0] += T[0]*t[:, None]; V[-1] -= T[-1]*t[:, None]
    l = np.linspace(0, L, n); uv = np.stack(np.meshgrid(l, q*w, indexing='ij'), -1).reshape(-1, 2); return mesh(name, V.reshape(-1, 3), grid_faces(n, m), mat, True, None, uv)
LEAF = r"""
import math
ink = (52, 52, 58); S = 1.
def iso(p, o, s): x, y, z = p; return (o[0]+s*(x-y)*.866, o[1]-s*z+s*(x+y)*.5)
def slab(x, y, z, a, b, c, o, s, w=4, f=(255, 255, 255)):
    q = lambda *p: iso(p, o, s)
    for poly in ([q(x, y, z+c), q(x+a, y, z+c), q(x+a, y+b, z+c), q(x, y+b, z+c)], [q(x, y+b, z), q(x+a, y+b, z), q(x+a, y+b, z+c), q(x, y+b, z+c)], [q(x+a, y, z), q(x+a, y+b, z), q(x+a, y+b, z+c), q(x+a, y, z+c)]): D.polygon(poly, fill=f); D.line(poly+[poly[0]], fill=ink, width=w, joint='curve')
def case(o, s, mid=1, top=1, dz=0):
    slab(0, 0, 0, 1, 14, 28, o, s); slab(0, 0, 3, 40, 14, 1, o, s)
    if mid: slab(0, 0, 14+dz, 40, 14, 1, o, s, 5, (226, 226, 230))
    slab(39, 0, 0, 1, 14, 28, o, s)
    if top: slab(0, 0, 28, 40, 14, 1, o, s)
def arrow(x, y, u, v, k=26): D.line((x, y, u, v), fill=ink, width=13); a = math.atan2(v-y, u-x); D.polygon([(u+k*math.cos(a), v+k*math.sin(a))]+[(u+k*math.cos(a+t), v+k*math.sin(a+t)) for t in (2.2, -2.2)], fill=ink)
def screw(x, y, s, a=0):
    D.polygon([(x-14*s, y), (x+14*s, y), (x+7*s, y+12*s), (x-7*s, y+12*s)], outline=ink, fill=(255,255,255)); D.rectangle((x-6*s, y+12*s, x+6*s, y+74*s), outline=ink, width=3)
    for i in range(9): D.line((x-9*s, y+(24+i*5.4)*s, x+9*s, y+(20+i*5.4)*s), fill=ink, width=3)
def key(x, y, s): D.line((x, y, x, y-95*s, x+34*s, y-95*s), fill=ink, width=int(11*s), joint='curve'); D.line((x, y-2, x, y-92*s, x+31*s, y-92*s), fill=(255,255,255), width=int(5*s), joint='curve')
D.text((70, 56), 'OSLET 80', font=font('sans', 74), fill=ink); D.text((W-70, 70), '2 / 8', font=font('sans', 40), fill=ink, anchor='ra'); D.line((70, 160, W-70, 160), fill=ink, width=5)
C = [(70, 200), (W/2+20, 200), (70, 780), (W/2+20, 780)]
for i, (x, y) in enumerate(C):
    w, h = W/2-90, 540; D.rounded_rectangle((x, y, x+w, y+h), 22, outline=ink, width=4); D.text((x+26, y+12), str(i+3), font=font('sans', 92), fill=ink)
    if i == 0: case((x+130, y+300), 5.4, 0, 0); arrow(x+w-60, y+120, x+w-150, y+180); screw(x+60, y+400, 1.25); D.text((x+90, y+460), '4x', font=font('sans', 44), fill=ink)
    if i == 1: case((x+130, y+310), 5.4, 1, 0, 9); arrow(x+w/2-10, y+70, x+w/2-10, y+190); key(x+w-80, y+180, 1.3); D.arc((x+w-120, y+40, x+w-20, y+100), 200, 340, fill=ink, width=7)
    if i == 2: case((x+130, y+310), 5.4, 1, 1); D.ellipse((x+w-190, y+30, x+w-20, y+200), outline=ink, width=5, fill=(255,255,255)); slab(0, 0, 0, 9, 5, 3, (x+w-110, y+110), 7.5); D.line((x+w-160, y+185, x+w-215, y+245), fill=ink, width=4)
    if i == 3: case((x+130, y+300), 5.4, 1, 1); [slab(4+q*3.4, 3, 15, 2.6, 9, 8+q % 3, (x+130, y+300), 5.4, 3) for q in range(6)]; D.text((x+w-120, y+60), 'OK', font=font('sans', 44), fill=ink)
D.text((70, H-90), 'Keep these instructions.', font=font('sans', 30), fill=(110, 110, 116)); im = im.filter(ImageFilter.GaussianBlur(.8))
"""
def crushed(mt, w, h):
    """paper that was once a ball: flat facets with sharp ridges, and ink that broke along the folds"""
    t = mt.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); m = Mat.__new__(Mat); m.m, m.t, m.b = mt, t, b; uv = sep(m, m.coord('UV')); q = comb(m, m.math('MULTIPLY', uv[0], w), m.math('MULTIPLY', uv[1], h), 0.); warp = m.n('ShaderNodeVectorMath', {0: q, 1: m.n('ShaderNodeVectorMath', {0: m.n('ShaderNodeTexNoise', {'Vector': q, 'Scale': .35, 'Detail': 2.}).outputs['Color'], 1: (2.6, 2.6, 0)}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]; H = []; E = []
    for sc, k in ((.20, 1.), (.52, .42)): v = m.n('ShaderNodeTexVoronoi', {'Vector': warp, 'Scale': sc}); H.append(m.math('MULTIPLY', v.outputs['Distance'], k)); d = m.n('ShaderNodeTexVoronoi', {'Vector': warp, 'Scale': sc}, feature='DISTANCE_TO_EDGE').outputs['Distance']; E.append(m.ramp(d, [(0, 1), (.012 if sc < .3 else .010, 0)]))
    old = b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else None; t.links.new(m.bump(m.math('ADD', *H), .20, .8, old), b.inputs['Normal']); c = b.inputs['Base Color'].links[0].from_socket; fold = m.math('MAXIMUM', *[m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', uv[i], .5)), [(0, 1), (.0045, 0)]) for i in (0, 1)]); wear = m.math('MULTIPLY', m.math('MAXIMUM', m.math('MULTIPLY', E[0], .55), fold), m.ramp(m.noise(q, 2.2, 4, .7), [(.40, 0), (.62, 1)])); t.links.new(m.mix(m.math('MULTIPLY', wear, .55), c, (.86,.84,.80)), b.inputs['Base Color']); return mt
def leaflet(mat, loc, rot, w=21., h=29.7, seed=3, amp=.80, folds=22, n=(150, 210), quarter=.75):
    """folded in four in the box, then sat on, then flattened again: every crease is a straight line with a facet on each side"""
    r = np.random.default_rng(seed); X, Y = np.meshgrid(np.linspace(-w/2, w/2, n[0]), np.linspace(-h/2, h/2, n[1]), indexing='ij'); Z = np.zeros_like(X)
    for i in range(folds): a = r.uniform(0, math.pi); c = r.uniform(-.4, .4)*h; d = X*math.cos(a)+Y*math.sin(a)-c; k = r.uniform(1.5, 7); Z += amp*r.choice([-1, 1])*r.uniform(.2, 1)*np.minimum(np.abs(d), k)/k*.55
    Z += quarter*(np.abs(X)/w*2*1.1-np.abs(Y)/h*2*.9)+.10*np.sin(X*.7+1)*np.sin(Y*.5); g = np.gradient(Z, X[1, 0]-X[0, 0], Y[0, 1]-Y[0, 0]); cr = np.clip(np.hypot(*np.gradient(g[0]))+np.hypot(*np.gradient(g[1])), 0, .5); Z = Z-Z.min(); Z = Z*np.clip(.35+Z/2.2, 0, 1); Z *= min(1., 1.7/Z.max()); o = mesh('leaflet', np.stack([X, Y, Z+.02], -1).reshape(-1, 3), grid_faces(*n), mat, False, None, np.stack([X/w+.5, Y/h+.5], -1).reshape(-1, 2)); o.location = loc; o.rotation_euler = rot; s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; return o

# ------------------------------------------------------------------ small hardware
def confirmat():
    """the leftover: countersunk flat head, hex socket, shank, one real helical thread. Axis along +x from the head"""
    L, n = 4.6, 72; th = np.arange(n)/n*TAU; hx = lambda q: q*math.cos(math.pi/6)/np.cos((th % (math.pi/3))-math.pi/6); R = []; X = []
    for q, x in ((0, .27), (.10, .262), (.185, .235), (.198, .20), (.200, .02), (.215, .004)): R.append(hx(q) if q else np.zeros(n)); X.append(np.full(n, x))
    for q, x in ((.27, .0), (.43, .0), (.462, .006), (.478, .025), (.480, .05), (.480, .075), (.470, .092), (.255, .40), (.250, .43)): R.append(np.full(n, q)); X.append(np.full(n, x))
    for x in np.arange(.50, 4.36, .0165): p = (x/.30-th/TAU) % 1; k = np.clip(1-np.abs(p-.5)/.30, 0, .86)/.86; am = ss(.62, 1.0, x)*(1-ss(4.12, 4.36, x)); core = lerp(.250, .228, ss(.6, .9, x)); R.append(core+(.335-core)*k*am); X.append(np.full(n, x))
    for q, x in ((.228, 4.40), (.215, 4.50), (.17, 4.575), (.08, 4.60), (0, 4.60)): R.append(np.full(n, q)); X.append(np.full(n, x))
    R, X = np.array(R), np.array(X); V = np.stack([X, R*np.cos(th), R*np.sin(th)], -1).reshape(-1, 3); m = M_metal('zincs', (.70,.695,.675), .20, .35, 'X'); o = mesh('screw', V, grid_faces(len(R), n, False, True)[:, ::-1], m, True); return sharp(o, .55), V
FOOT = np.array([(0, 3.2), (.05, 3.22), (.075, 3.42), (.215, 3.66), (.475, 3.88), (.60, 3.955), (.69, 3.9757), (.708, 3.955), (.715, 3.47), (1.2, 3.47)])
class Screw:
    """rolls as what it is: a cone resting on the rim of its head and the crest of its thread, so it runs in a circle round the point where its axis meets the floor"""
    R1, R2, X1, X2 = .480, .335, .06, 4.0; TR = .36; TE = .95
    def __init__(s, bearing=-50., run=7.6, sign=-1, spin=.6):
        s.ob, s.V = confirmat(); s.ob.rotation_mode = 'QUATERNION'; s.al = math.atan((s.R1-s.R2)/(s.X2-s.X1)); s.far = s.R1/math.tan(s.al); s.sl = s.R1/math.sin(s.al); s.spin = spin; b = math.radians(bearing); out = np.array([math.cos(b), math.sin(b)]); s.d0 = np.array([math.sin(b)*-sign, math.cos(b)*sign])                 # d0: from the apex to the head, at the end
        s.phe = math.atan2(s.d0[1], s.d0[0]); t = np.array([-math.sin(s.phe), math.cos(s.phe)]); s.sg = 1. if t@out > 0 else -1.; lo, hi = 3.6, 5.2         # out = start side
        for _ in range(26):
            mid = (lo+hi)/2; s.A = out*mid-s.d0*s.far*math.cos(s.al); W = s.world(s.phe); g = np.min(np.hypot(W[:, 0], W[:, 1])-np.interp(W[:, 2], *FOOT.T))
            if g > .004: hi = mid
            else: lo = mid
        s.ph0 = s.phe+s.sg*run/s.sl; V0 = 1.38*run/(s.TE-s.TR); s.v0, s.ac = V0, 2*(V0*(s.TE-s.TR)-run)/(s.TE-s.TR)**2; s.run = run; s.com = s.V.mean(0); s.prep()
    def mat(s, ph):
        d = np.array([math.cos(ph)*math.cos(s.al), math.sin(ph)*math.cos(s.al), math.sin(s.al)]); up = np.array([-math.cos(ph)*math.sin(s.al), -math.sin(ph)*math.sin(s.al), math.cos(s.al)]); X = -d; Y = np.cross(up, X); ps = s.spin+(ph-s.phe)*s.sl/s.R1; return np.stack([X, math.cos(ps)*Y+math.sin(ps)*up, -math.sin(ps)*Y+math.cos(ps)*up], -1), np.array([*s.A, 0.])+d*(s.far+s.X1)
    def world(s, ph): M, o = s.mat(ph); return s.V@M.T+o
    def phi(s, t): u = clamp(t-s.TR, 0, s.TE-s.TR); q = s.v0*u-s.ac*u*u/2; back = .045*math.exp(-(t-s.TE)*16)*math.sin(min(math.pi, (t-s.TE)*30)) if t > s.TE else 0.; return s.phe+s.sg*(s.run-q+back)/s.sl
    def prep(s):
        g = 981.; h1, h2 = 2.7, .42; T1, T2 = 2*math.sqrt(2*h1/g), 2*math.sqrt(2*h2/g); s.t2 = s.TR-T2; s.t1 = s.t2-T1; s.vi = math.sqrt(2*g*h1)/.42; M, o = s.mat(s.ph0); s.Mr = M; s.cr = (s.com@M.T+o)[:2]; t = np.array([-math.sin(s.ph0), math.cos(s.ph0)])*-s.sg; s.vh = t*s.v0*.80; s.w2, s.w1, s.w0 = np.array([1.5, 3., 4.]), np.array([5., -8., -9.]), np.array([-3., 6., 5.])
    def free(s, t):
        g = 981.; rot = lambda w, dt: np.array(Quaternion(Vector(w/np.linalg.norm(w)), float(np.linalg.norm(w)*dt)).to_matrix()); M2 = rot(s.w2, s.t2-s.TR)@s.Mr; M1 = rot(s.w1, s.t1-s.t2)@M2
        if t >= s.t2: M = rot(s.w2, t-s.TR)@s.Mr; c = s.cr+s.vh*(t-s.TR); u = t-s.t2; h = g*(s.TR-s.t2)/2*u-g*u*u/2
        elif t >= s.t1: M = rot(s.w1, t-s.t2)@M2; c = s.cr+s.vh*(s.t2-s.TR+.9*(t-s.t2)); u = t-s.t1; h = g*(s.t2-s.t1)/2*u-g*u*u/2
        else: M = rot(s.w0, t-s.t1)@M1; c = s.cr+s.vh*(s.t2-s.TR+.9*(s.t1-s.t2)+.6*(t-s.t1)); u = s.t1-t; h = s.vi*u-g*u*u/2 if u < s.vi/g else s.vi**2/2/g
        c = np.array([*c, 0.]); o = c-M@s.com; o[2] = 0.; o[2] = h-np.min((s.V@M.T)[:, 2]); return M, o
    def put(s, M, o, k=None):
        q = Matrix([[float(v) for v in r] for r in M]).to_quaternion(); ob = s.ob
        if ob.rotation_quaternion.dot(q) < 0: q.negate()
        ob.rotation_quaternion = q; ob.location = [float(v) for v in o]
        if k is not None: key(ob, 'rotation_quaternion', k); key(ob, 'location', k)
    def at(s, t, k=None): s.put(*(s.free(t) if t < s.TR else s.mat(s.phi(t))), k)
def M_beech(name='beech', a=(.66,.47,.285), b=(.47,.30,.16)): m = Mat(name, rough=.62, spec=.3); o = m.coord('Object'); n = m.noise(m.mapping(o, (.5, 7, 7)), 1.5, 4, .7); fl = m.ramp(m.noise(m.mapping(o, (3, 16, 16)), 1.2, 1), [(.62, 0), (.70, 1)]); c = m.mix(n, a, b); m.to('base', m.mix(m.math('MULTIPLY', fl, .5), c, tuple(q*.55 for q in b))).to('Normal', m.bump(n, .3, .01)); return m.m
def dowel(mat, loc, rz, L=3.5, r=.40, name='dowel'):
    n = 96; th = np.arange(n)/n*TAU; fl = 1-.055*(np.abs(np.sin(th*12)) < .42); P = [(0, 0), (0, r*.78), (.10, r*.99), (.14, r), (L-.14, r), (L-.10, r*.99), (L, r*.78), (L, 0)]; V = np.array([(x-L/2, q*math.cos(a)*(f if q == r else 1), q*math.sin(a)*(f if q == r else 1)) for x, q in P for a, f in zip(th, fl)]); o = sharp(mesh(name, V, grid_faces(len(P), n, False, True)[:, ::-1], mat, True), .5); o.location = (loc[0], loc[1], loc[2]+r); o.rotation_euler = (loc[0]*3, 0, rz); return o
def hexkey(mat, loc, rz, a=6.6, b=2.3, r=.215):
    P = fillet([(0, 0), (a, 0), (a, b)], .65, 9); v, f, uv = tube(np.array([(p[0], p[1], 0.) for p in P]), r, 6, up=(0, 0, 1)); n = len(P); f = np.vstack([f, [[0, 1, 2, 3], [0, 3, 4, 5]], np.array([[3, 2, 1, 0], [5, 4, 3, 0]])+(n-1)*6]); o = mesh('hexkey', v, f, mat, True); sharp(o, .5); b_ = o.modifiers.new('b', 'BEVEL'); b_.width = .03; b_.segments = 2; b_.limit_method = 'ANGLE'; o.location = (loc[0], loc[1], loc[2]+r*.87); o.rotation_euler = (0, 0, rz); return o
def screwdriver(loc, rz, steel, p=None):
    g = empty('driver', None, loc, p); g.rotation_euler = (0, 0, rz); m = Mat('handle', base=(.42,.028,.014), rough=.30, coat=.4, coat_rough=.12); o = m.coord('Object'); m.to('rough', smudge(m, o, .32, .22, .5)); n = 120; th = np.arange(n)/n*TAU; P = [(0, 0), (0, .70), (.12, 1.0), (.8, 1.28), (1.6, 1.36), (5.2, 1.30), (6.6, 1.10), (7.4, .82), (8.2, .80), (8.9, .98), (9.3, .96), (9.5, .7), (9.5, 0)]; P = np.array(fillet(P, .25, 4)); k = np.array([ss(1., 2.2, x)*(1-ss(5.2, 6.6, x)) for x in P[:, 0]]); V = np.array([(x, q*(1-.10*kk*(.5+.5*math.cos(8*a))**3)*math.cos(a), q*(1-.10*kk*(.5+.5*math.cos(8*a))**3)*math.sin(a)) for (x, q), kk in zip(P, k) for a in th]); h = mesh('hd', V, grid_faces(len(P), n, False, True)[:, ::-1], m.m, True); h.location = (0, 0, 1.33); h.parent = g; b = lathe('blade', fillet([(0, 9.4), (.42, 9.4), (.42, 9.9), (.30, 9.95), (.30, 18.6), (.24, 19.4), (.08, 20.), (0, 20.)], .04, 3), steel, 40); b.location = (0, 0, 1.33); b.rotation_euler = (0, math.pi/2, 0); b.parent = g; g.rotation_euler = (0, .042, rz); return g
def slab_geo(w, h, prof, R, n=10):
    """a rounded rectangle carried up a profile [(inset, z)]"""
    V = []
    for ins, z in prof:
        a, b, q = w/2-ins, h/2-ins, max(.01, R-ins); L = [(a-q+q*math.cos(t), -b+q+q*math.sin(t)) for t in np.linspace(-math.pi/2, 0, n)]+[(a-q+q*math.cos(t), b-q+q*math.sin(t)) for t in np.linspace(0, math.pi/2, n)]; L = [(0, -b)]+L+[(a*.3, b)]; L += [(-x, y) for x, y in L[::-1]]; V.append(np.c_[np.array(L), np.full(len(L), z)])
    m = len(V[0]); F = grid_faces(len(prof), m); i = np.arange(m//2-1); cap = np.stack([i, i+1, m-2-i, m-1-i], -1); return np.vstack(V), np.vstack([F[:, ::-1], cap[:, ::-1], cap+(len(prof)-1)*m])
def edge_round(t, e, n=5): q = np.linspace(0, math.pi/2, n); return [(e-e*math.sin(a), e-e*math.cos(a)) for a in q]+[(e-e*math.cos(a), t-e+e*math.sin(a)) for a in q]
def phone(loc, rz):
    """face down in a soft case; light leaks out round the edge when somebody calls"""
    g = empty('phone', None, loc); g.rotation_euler = (0, 0, rz); m = Mat('case', base=(.028,.060,.085), rough=.55, sheen=.15, coat=.1, coat_rough=.4); o = m.coord('Object'); m.to('rough', smudge(m, o, .55, .30, .25)); edge_wear(m, (.028,.060,.085), (.09,.14,.17), .12, .6); v, f = slab_geo(7.35, 14.9, edge_round(.95, .34, 7), 1.15); b = sharp(mesh('ph', v, f, m.m, True), .9); b.location = (0, 0, .03); b.parent = g; gl = Mat('camglass', base=(.012,.012,.014), rough=.08, coat=1.).m; v, f = slab_geo(5.6, 2.3, edge_round(.18, .07, 4), 1.1); q = sharp(mesh('bump', v, f, gl, True), .9); q.location = (0, 5.5, .96); q.parent = g; al = M_metal('camring', (.42,.43,.45), .25)
    for x in (-1.45, .55): r = lathe('lr', fillet([(.62,.12),(.92,.12),(.92,.27),(.80,.27),(.76,.19),(0,.19)], .03, 4), al, 64); r.location = (x, 5.5, .99); r.parent = g; q = lathe('lg', [(.76, .20), (.4, .235), (0, .245)], Mat('lens', base=(.010,.012,.030), rough=.03, coat=1.).m, 48); q.data.flip_normals(); q.location = (x, 5.5, .99); q.parent = g
    fl = cyl('fl', .22, .03, Mat('flash', base=(.8,.76,.62), rough=.4).m, None, (1.95, 5.5, 1.13), .01); fl.parent = g; [setattr(rbox('btn', (.10, h, .26), .04, m.m, None, 2, (3.70, y, .50)), 'parent', g) for y, h in ((3.2, 1.7), (.7, 1.1))]
    e = emission('screen', (.55,.72,1.), 0.); v, f = slab_geo(7.0, 14.5, [(0, 0), (0, .02)], 1.0); sc = mesh('scr', v, f, e, False); sc.location = (0, 0, .035); sc.parent = g; g['e'] = 0.; return g, next(n for n in e.node_tree.nodes if n.type == 'EMISSION').inputs[1]
def carton(W, loc, rz, w=25., d=17.5, h=8.2, lab=False):
    """a small shipping box, opened once and folded shut again"""
    g = empty('carton', None, loc); g.rotation_euler = (0, 0, rz); k = W['kraft']; t = .34
    def pl(n, sz, l, r=(0, 0, 0), s=0):
        v, f, uv = plank_geo(sz[0], sz[1], t, .14, 0, 60., 0., 10); q = np.random.default_rng(s); v[:, 2] += .05*np.sin(v[:, 0]*.35+q.uniform(0, 6))*np.cos(v[:, 1]*.3+q.uniform(0, 6)); o = mesh(n, v, f, k, True, None, uv+s*17); sharp(o); o.location = l; o.rotation_euler = r; o.parent = g; return o
    for i, (x, y, L, a) in enumerate(((0, -d/2, w, 0), (0, d/2, w, 0), (-w/2, 0, d, math.pi/2), (w/2, 0, d, math.pi/2))): pl('side', (L+t*.6, h), (x, y, h/2), (math.pi/2, 0, a), i+1)
    pl('fl1', (w-.1, d/2-.1), (0, -d/4, h+.02), (.012, 0, 0), 7); pl('fl2', (w-.3, d/2-.15), (0, d/4+.05, h+.10), (-.030, .004, 0), 8); rbox('in', (w-1, d-1, .2), 0, k, None, 1, (0, 0, .3)).parent = g; tp = ribbon('tp', [(-w/2-.30, 0, h-3.0), (-w/2-.30, 0, h-.4), (-w/2+.4, .0, h+.30), (-w/4, .1, h+.29), (0, .05, h+.31)], 4.6, W['tape'], 3, .012, (0, 1, 0)); tp.parent = g
    if lab:
        L = M_paper('lab', picture('ship', 900, 560, "D.rectangle((14, 14, W-14, H-14), outline=(30, 30, 30), width=5); D.text((44, 36), 'PARTS 2 OF 2', font=font('sans', 58), fill=(25, 25, 25)); D.line((14, 130, W-14, 130), fill=(30, 30, 30), width=4); [D.text((44, 156+i*44), t, font=font('mono', 32), fill=(40, 40, 40)) for i, t in enumerate(('OSLET 80  dark oak', 'hinges  -', 'dowels  8', 'screws  12 + 1'))]; x = 44\nwhile x < W-60: w_ = int(r.integers(3, 14)); D.rectangle((x, 370, x+w_, H-60), fill=(20, 20, 20)); x += w_+int(r.integers(4, 13))"), (.80,.79,.76), 0.); q = sheet('lab', min(8.4, h*1.35), min(5.2, h*.84), L, .02, 2); q.rotation_euler = (math.pi/2, .03, 0); q.location = (1.6, -d/2-t/2-.05, h*.50); q.parent = g; s2 = Mat('stick', base=(.55,.08,.03), rough=.5).m; 
    return g

# ------------------------------------------------------------------ soft things and the lamp
def rug(x0, x1, y0, y1, seed=6):
    """hand-looped wool: about fifteen thousand loops, a knotted fringe"""
    H = coll('rugl', hidden=True); r = np.random.default_rng(seed); m = Mat('wool', rough=.95, sheen=.45, sheen_rough=.5, spec=.1); at = m.n('ShaderNodeAttribute', attribute_name='tone', attribute_type='INSTANCER').outputs['Fac']; o = m.coord('Object'); f = m.noise(m.mapping(o, (9, 9, 9)), 2.2, 4, .75); c = m.ramp(at, [(0, (.052,.058,.066)), (.30, (.105,.108,.112)), (.42, (.43,.375,.30)), (1., (.66,.60,.50))]); m.to('base', m.mix(m.math('MULTIPLY', f, .5), c, m.mix(.65, c, (.05,.04,.03)))).to('Normal', m.bump(f, .9, .05)); L = []
    for i in range(3): a = r.uniform(-.06, .06, 3); v, fc, uv = tube(catmull([(-.17, 0, -.10), (-.23+a[0], .02, .26), (a[1], a[2], .50+a[0]), (.23, -.02, .25), (.17, 0, -.10)], 4), .155, 7); L.append(mesh(f'lo{i}', v, fc, m.m, True, H))
    px, py = .44, .50; X, Y = np.meshgrid(np.arange(x0, x1, px), np.arange(y0, y1, py), indexing='ij'); n = X.size; X, Y = X.ravel(), Y.ravel(); band = (np.abs(X-x1+5.) < 1.3) | (np.abs(X-x1+8.4) < .55); tone = np.where(band, r.uniform(.02, .28, n), r.uniform(.55, 1., n)); a = r.normal(0, .30, n)+math.pi/2; ex = np.stack([np.cos(a), np.sin(a), 0*a], -1); up = np.stack([r.normal(0, .22, n), r.normal(0, .22, n), np.ones(n)], -1); up /= np.linalg.norm(up, axis=1)[:, None]; ey = np.cross(up, ex); ey /= np.linalg.norm(ey, axis=1)[:, None]; s = r.uniform(.85, 1.2, n); hz = .22+.05*np.sin(X*.13)*np.sin(Y*.17); instancer('loops', (np.stack([X+r.normal(0, .05, n), Y+r.normal(0, .05, n), hz], -1), np.cross(ey, up), ey, up, np.stack([s, s, s], -1), tone), L, None)
    bk = Mat('back', base=(.20,.17,.135), rough=1.).m; rbox('rugb', (x1-x0+.3, y1-y0+.2, .30), .12, bk, None, 2, ((x0+x1)/2-.1, (y0+y1)/2, .16)); P = []; fm = Mat('fringe', base=(.58,.52,.42), rough=.95, sheen=.4); fo = fm.coord('Object'); fm.to('Normal', fm.bump(fm.noise(fm.mapping(fo, (12, 12, 12)), 1.6, 3, .7), .8, .04))
    for y in np.arange(y0+.5, y1, 1.15):
        P.append(tube(catmull([(x1-.1, y, .30), (x1+.25, y, .42), (x1+.6, y, .24)], 5), np.array([.10]*3+[.21]*5+[.13]*3), 9)); L_ = r.uniform(3.2, 4.6); a0 = r.normal(0, .35)
        for j in range(7): sp = (j-3)/3*.40+r.normal(0, .06); q = [(x1+.55, y+sp*.12, .20), (x1+.55+L_*.4, y+sp*.8+a0*L_*.25, .09+.03*(j % 3)), (x1+.55+L_*r.uniform(.85, 1.05), y+sp*1.7+a0*L_*.6+r.normal(0, .15), .065)]; P.append(tube(catmull(q, 6), .062, 5))
    v, f, uv = join(P); mesh('fringe', v, f, fm.m, True); return m.m
class Lamp:
    """a linen drum on three short legs, standing on the floor. s.e = brightness of the cloth, s.bulb = the light it gives"""
    def __init__(s, loc, power=150000., glow=3.2, R=14.5, z0=5.5, H=46.):
        s.power, s.glow = power, glow; s.root = empty('lamp', None, loc); s.shade = empty('shade', None, (0, 0, z0), s.root); mt = M_cloth('lshade', (.66,.59,.47), .115, None, .0, 1.); t = mt.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); base = b.inputs['Base Color'].links[0].from_socket; m = Mat.__new__(Mat); m.m, m.t, m.b = mt, t, b; uv = sep(m, m.coord('UV')); v = m.math('DIVIDE', uv[1], H); s.e = t.nodes.new('ShaderNodeValue').outputs[0]; s.e.default_value = 0.
        g = m.math('SUBTRACT', v, .50); g = m.math('EXPONENT', m.math('MULTIPLY', m.math('MULTIPLY', g, g), -7.5)); g = m.math('MULTIPLY_ADD', g, .62, .42); sl = m.noise(m.mapping(m.coord('UV'), (.35, .05, 1)), 1., 3, .6); g = m.math('MULTIPLY', g, m.math('MULTIPLY_ADD', sl, .5, .75)); seam = m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', uv[0], 72.)), .55); g = m.math('MULTIPLY', g, m.math('MULTIPLY_ADD', seam, -.45, 1.)); col = m.mix(1., base, m.mix(g, (1., .40, .13), (1., .66, .36)), 'MULTIPLY'); t.links.new(col, b.inputs['Emission Color']); t.links.new(m.math('MULTIPLY', g, s.e), b.inputs['Emission Strength'])
        n, k = 200, 40; a = np.arange(n+1)/n*TAU; z = np.linspace(0, H, k); A, Z = np.meshgrid(a, z, indexing='ij'); r = np.random.default_rng(4); RR = R*(1+.006*np.sin(A*3+1)+.004*np.sin(A*5+Z*.05))+.10*np.sin(A*17+.6)*np.exp(-Z/5)+.10*np.sin(A*17+2)*np.exp(-(H-Z)/5); V = np.stack([RR*np.cos(A), RR*np.sin(A), Z], -1).reshape(-1, 3); o = mesh('drum', V, grid_faces(n+1, k), mt, True, None, np.stack([A*R, Z], -1).reshape(-1, 2)); o.parent = s.shade; o.visible_shadow = False; so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .12
        mt.cycles.emission_sampling = 'NONE'; o.visible_diffuse = False                                             # the bulb lights the room; the cloth only has to be seen
        for zz in (.35, H-.35): q = tube(np.array([((R+.03)*math.cos(x), (R+.03)*math.sin(x), zz) for x in a[:-1]]), .34, 10, True); q = mesh('hem', q[0], q[1], mt, True, None, np.stack([q[2][:, 0], q[2][:, 1]*2+1], -1)); q.parent = s.shade; q.visible_shadow = False
        wd = M_beech('legs', (.30,.165,.085), (.16,.080,.040))
        for i in range(3): x = i/3*TAU+.5; q = lathe('leg', fillet([(0, 0), (.65, 0), (.95, 6.5), (0, 6.5)], .15, 4), wd, 32); q.location = ((R-3.2)*math.cos(x), (R-3.2)*math.sin(x), 0); q.parent = s.root
        q = lathe('plate', fillet([(R-4.6, 6.4), (R-1.2, 6.4), (R-1.2, 7.2), (R-4.6, 7.2)], .2, 3), wd, 96, None, True, True); q.parent = s.root; s.bulb = lamp_bulb((0, 0, z0+H*.5), 0., (1., .60, .30), 8.); s.bulb.parent = s.root; s.bulb.visible_glossy = False; s.pool = bpy.data.lights.new('pool', 'SPOT'); s.pool.color = (1., .60, .30); s.pool.spot_size = 1.9; s.pool.spot_blend = .35; s.pool.shadow_soft_size = 3.; s.pool.energy = 0.; po = link(bpy.data.objects.new('pool', s.pool)); po.location = (0, 0, z0+H*.35); po.parent = s.root; po.visible_camera = po.visible_glossy = False
    def at(s, level, k=None):
        s.e.default_value = s.glow*level; s.bulb.data.energy = s.power*level; s.pool.energy = s.power*.10*level
        if k is not None: s.e.keyframe_insert('default_value', frame=k); s.bulb.data.keyframe_insert('energy', frame=k); s.pool.keyframe_insert('energy', frame=k)
def mug(loc, rz):
    g = room.mug(loc, None, room.M_ceramic('mg', (.46,.43,.37), (.13,.09,.06), .34, .75), 4.1, 9.0, rz, True); return g
def tape_roll(W, loc, rot): g = empty('roll', None, loc); g.rotation_euler = rot; o = lathe('tr', fillet([(3.9, 0), (5.6, 0), (5.6, 4.8), (3.9, 4.8)], .06, 3), W['tape'], 128, None, True, True); o.parent = g; i = lathe('tc', fillet([(3.7, .05), (3.92, .05), (3.92, 4.75), (3.7, 4.75)], .03, 3), W['kraft'], 96, None, True, True); i.parent = g; return g
def glue(loc, rz):
    g = empty('glue', None, loc); g.rotation_euler = (0, 0, rz); m = Mat('hdpe', base=(.72,.70,.64), rough=.42, sss=.25, sss_scale=.5); o = m.coord('Object'); m.to('rough', smudge(m, o, .42, .2, .3)); b = lathe('gb', fillet([(0, 0), (2.5, 0), (2.6, 9.5), (1.15, 12.2), (1.1, 13.0), (0, 13.0)], [0, .5, 1.6, .5, .1, 0], 6), m.m, 96); b.parent = g; c = Mat('cap', base=(.62,.14,.02), rough=.38).m; q = lathe('gc', fillet([(0, 12.6), (1.45, 12.6), (1.35, 14.4), (.55, 15.0), (.36, 17.4), (0, 17.4)], [0, .1, .3, .2, .1, 0], 5), c, 64); q.parent = g
    lb = Mat('glab', rough=.5); lb.to('base', tex(lb, picture('gl', 900, 520, "D.rectangle((0,0,W,H), fill=(196,58,20)); D.rectangle((0,H*.68,W,H), fill=(238,232,214)); D.text((W/2,H*.34), 'WOOD GLUE', font=font('sans',150), fill=(246,240,226), anchor='mm'); D.text((W/2,H*.84), 'for joints and dowels   250 ml', font=font('sans',46), fill=(60,50,44), anchor='mm')"))); a = np.linspace(-1.5, 1.5, 50)-math.pi/2; V = np.array([(2.63*math.cos(q), 2.63*math.sin(q), z) for q in a for z in (2.2, 8.0)]); l = mesh('gl', V, grid_faces(50, 2)[:, ::-1], lb.m, True, None, np.array([(i/49, j) for i in range(50) for j in (0, 1)])); l.parent = g; return g

# ------------------------------------------------------------------ books
SUP = '/System/Library/Fonts/Supplemental/'
FONTS = dict(baskerville=SUP+'Baskerville.ttc', didot=SUP+'Didot.ttc', futura=SUP+'Futura.ttc', gill=SUP+'GillSans.ttc', georgia=SUP+'Georgia.ttf', georgiai=SUP+'Georgia Italic.ttf', rockwell=SUP+'Rockwell.ttc', bodoni=SUP+'Bodoni 72.ttc', caslon=SUP+'BigCaslon.ttf', din=SUP+'DIN Condensed Bold.ttf', cochin=SUP+'Cochin.ttc', courier=SUP+'Courier New Bold.ttf', charter=SUP+'Charter.ttc', copper=SUP+'Copperplate.ttc', clarendon=SUP+'SuperClarendon.ttc', hoefler=SUP+'Hoefler Text.ttc')
def s8(c): return tuple(int(255*(12.92*q if q < .0031308 else 1.055*q**(1/2.4)-.055)) for q in c)
def spine_code(title, author, bg, ink, font, author_font, size, style, seed, worn, ink2):
    return f"""
from PIL import ImageFont
q = np.random.default_rng({seed}); L, S = H, W; c = Image.new('RGB', (L, S), {bg}); E = ImageDraw.Draw(c); tf, af = ImageFont.truetype({FONTS[font]!r}, int(S*{size})), ImageFont.truetype({FONTS[author_font]!r}, int(S*{size}*.56)); ink, ink2 = {ink}, {ink2}; m = S/2; st = {style!r}; T_, A_ = {title!r}, {author!r}; room_ = dict(classic=.50, label=.58, modern=.60, band=.52).get(st, .62)*L
while E.textlength(T_, font=tf) > room_: tf = ImageFont.truetype({FONTS[font]!r}, tf.size-2)
af = ImageFont.truetype({FONTS[author_font]!r}, max(26, int(tf.size*.60)))
def sp(x, y, s, f, col, tr=0, anchor='lm'):
    if not tr: E.text((x, y), s, font=f, fill=col, anchor=anchor); return x+E.textlength(s, font=f)
    for ch in s: E.text((x, y), ch, font=f, fill=col, anchor='lm'); x += E.textlength(ch, font=f)+tr
    return x
if st == 'classic':
    for x in (.045, .062, .90, .918): E.line((L*x, 0, L*x, S), fill=ink2, width=max(3, S//60))
    e = sp(L*.095, m, {title!r}, tf, ink, S*.012); E.text((L*.885, m), {author!r}, font=af, fill=ink, anchor='rm')
elif st == 'label':
    E.rectangle((L*.26, S*.24, L*.93, S*.76), fill=ink2); E.rectangle((L*.26+9, S*.24+9, L*.93-9, S*.76-9), outline=ink, width=3); E.text((L*.595, m), {title!r}, font=tf, fill=ink, anchor='mm'); E.text((L*.05, m), {author!r}, font=af, fill=ink, anchor='lm')
elif st == 'modern':
    E.text((L*.94, m), {title!r}, font=tf, fill=ink, anchor='rm'); w = E.textlength({title!r}, font=tf); E.text((L*.94-w-S*.5, m), {author!r}, font=af, fill=ink2, anchor='rm'); E.ellipse((L*.965-S*.10, m-S*.10, L*.965+S*.10, m+S*.10), fill=ink2)
elif st == 'band':
    E.rectangle((L*.60, 0, L, S), fill=ink2); E.text((L*.57, m), {title!r}, font=tf, fill=ink, anchor='rm'); E.text((L*.80, m), {author!r}, font=af, fill={bg}, anchor='mm')
else:
    E.text((L*.05, m), {author!r}, font=af, fill=ink2, anchor='lm'); E.text((L*.93, m), {title!r}, font=tf, fill=ink, anchor='rm')
a = np.asarray(c, np.float32); yy, xx = np.mgrid[0:S, 0:L]; n = q.normal(0, 1, (S//6+2, L//6+2)).astype(np.float32); n = np.asarray(Image.fromarray(n).resize((L, S), Image.BICUBIC)); big = np.asarray(Image.fromarray(q.normal(0, 1, (4, 9)).astype(np.float32)).resize((L, S), Image.BICUBIC)); ed = np.minimum(np.minimum(xx, L-1-xx)/80., np.abs(np.minimum(yy, S-1-yy)-S*.14)/26.+.25); n2 = np.asarray(Image.fromarray(q.normal(0, 1, (S//2+2, L//2+2)).astype(np.float32)).resize((L, S), Image.BICUBIC)); k = np.clip((n*.30+n2*.28+.52-ed*1.6), 0, 1)*{worn}*.8; a = a*(1+.035*big[..., None])*(1+.012*n[..., None]+.012*n2[..., None]); a = a*(1-k[..., None])+k[..., None]*(a*.45+118.)
if {worn} > .75:
    for i in range(3): y0 = S*q.uniform(.25, .75); w = np.exp(-((yy-y0-5*np.sin(xx/90.+i))/1.5)**2)*np.clip(n+.4, 0, 1)*.60; a = a*(1-w[..., None])+w[..., None]*np.array([214, 206, 190.])
a[0:2] = a[2]; a[-2:] = a[-3]; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).rotate(-90, expand=True)
"""
def M_pages(col=(.70,.63,.49)): m = Mat('pages', rough=.95, spec=.1); o = sep(m, m.coord('Object')); l = m.noise(comb(m, m.math('MULTIPLY', o[0], 75.), m.math('MULTIPLY', o[1], .25), m.math('MULTIPLY', o[2], .25)), 1., 3, .7); b = m.noise(m.coord('Object'), .35, 3, .6); c = m.mix(b, col, tuple(q*.80 for q in col)); m.to('base', m.mix(m.math('MULTIPLY', m.ramp(l, [(.38, 1), (.58, 0)]), .55), c, tuple(q*.42 for q in col))).to('Normal', m.bump(l, .8, .02)); return m.m
def tome(title, author, w, d, h, bg, ink, font='baskerville', af='gill', size=.30, style='plain', hard=True, seed=0, worn=.5, ink2=None, cloth_=True, pages=None):
    """a bound book. Standing: spine to -y with its middle at the origin, head up. Case bindings have boards that overhang, a hinge groove and a rounded back; paperbacks a flat, creased one"""
    g = empty('tome'); r = np.random.default_rng(seed+500); a = w/2; k = 86
    if hard: bu = .10*w; half = [(a, d), (a, d*.6), (a, 1.35), (a-.02, 1.10), (a-.13, .84), (a-.10, .60), (a+.015, .36), (a-.01, .17)]; P = catmull(half, 7); arc = np.array([(a*math.cos(t)*.995, .16-(bu+.16)*math.sin(t)**.85) for t in np.linspace(.10, math.pi/2, 12)]); P = np.vstack([P, arc[:-1]]); P = np.vstack([P, arc[-1:], P[::-1]*[-1, 1]]); th = .24; ov = .32
    else: P = np.array(fillet([(a, d), (a, .0), (-a, .0), (-a, d)], .07, 5)); P = np.vstack([P, ]); th = .035; ov = .0
    P = P[::-1]; s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s_ -= np.interp(0, P[:, 0], s_) if np.all(np.diff(P[:, 0]) >= 0) else s_[-1]/2; S = w+1.7; zs = np.array([0, .03, .10]+list(np.linspace(.4, h-.4, 8))+[h-.10, h-.03, h]); ins = np.array([.05, .015, 0]+[0]*8+[0, .015, .05]); n, m = len(P), len(zs); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], -1); V = np.stack([np.c_[P+N*i, np.full(n, z)] for z, i in zip(zs, ins)], 1).reshape(-1, 3); uv = np.stack([np.stack([s_/S+.5, np.full(n, z/h)], -1) for z in zs], 1).reshape(-1, 2)
    img = picture('sp', int(S*k), int(h*k), spine_code(title, author, s8(bg), s8(ink), font, af, size, style, seed, worn, s8(ink2 or ink))); mt = Mat('cover', rough=.80 if cloth_ else .38, spec=.3, coat=0. if cloth_ else .25, coat_rough=.25); u = mt.coord('UV'); c = mt.n('ShaderNodeTexImage', {'Vector': u}, image=img, extension='EXTEND').outputs[0]; o = mt.coord('Object'); mt.to('base', c)
    if cloth_: q = sep(mt, o); we = mt.math('MULTIPLY', mt.math('SINE', mt.math('MULTIPLY', q[2], 95.)), mt.math('SINE', mt.math('MULTIPLY', mt.math('ADD', q[0], q[1]), 95.))); mt.to('Normal', mt.bump(mt.math('ADD', we, mt.math('MULTIPLY', mt.noise(o, 9, 3), 1.5)), .30, .010)); mt.to('rough', smudge(mt, o, .78, .15, .4))
    else: mt.to('Normal', mt.bump(mt.noise(o, 1.2, 4, .6), .18, .05)); mt.to('rough', smudge(mt, o, .40, .26, .5))
    cv = mesh('cover', V, grid_faces(n, m), mt.m, True, None, uv); so = cv.modifiers.new('s', 'SOLIDIFY'); so.thickness = th; so.offset = -1. if hard else 0.; cv.parent = g; pm = pages or M_pages(); pb = rbox('leaves', (w-2*th-.02, d-ov-.25, h-2*ov-(0 if hard else .02)), .03, pm, None, 1, (0, (d-ov+.25)/2, h/2)); pb.parent = g
    if hard:
        hb = Mat('hb', base=(.62,.50,.32), rough=.8).m
        for z in (ov-.02, h-ov+.02): t = tube(np.array([(x, .33-.12*(1-(x/(a-.3))**2)*1.6, z) for x in np.linspace(-a+.3, a-.3, 12)]), .085, 8); q = mesh('band', t[0], t[1], hb, True); q.parent = g
    return g
def stand(b, x, y, z=0., tilt=0., yaw=0.): b.rotation_euler = (0, tilt, yaw); b.location = (x, y, z); return b
def lie(b, x, y, z, w, yaw=0.): b.rotation_euler = (0, -math.pi/2, yaw); b.location = (x, y, z+w/2+.02); return b                                       # head to the left, x = its left end is at x - h

# ------------------------------------------------------------------ the set
def side(az, dx, z): a = math.radians(az); return (-dx*math.sin(a), dx*math.cos(a), z)                                        # aim dx to the right of Dot, so Dot sits left of the middle
def tilted(base, up, reach=110., fstop=None, focus=None):
    """the camera stays where it is in `base` and looks `up` degrees above the horizon instead"""
    P = np.array(orbit(base['tgt'], base['az'], base['el'], base['dist'])); a, e = math.radians(base['az']), math.radians(up); d = np.array([-math.cos(e)*math.cos(a), -math.cos(e)*math.sin(a), math.sin(e)]); return view(base['lens'], reach, base['az'], -up, tuple(P+d*reach), fstop or base['fstop'], focus)
class Living:
    def __init__(s, state):
        s.t = None
        if '+' in state: state, t = state.split('+'); s.t = float(t)
        s.v6 = state in ('wrong2', 'fixed'); s.state = state; dark_room(); s.ev = .35; W = s.W = dict(dark=M_dark(), chip=M_chip(), kraft=M_kraft(), tape=M_tape(), zinc=M_metal('zinc', (.62,.62,.60), .30, .2), blk=M_black('blk', .6), steel=M_metal('steel', (.52,.52,.52), .24, .8, 'Z'), black=M_metal('oxide', (.055,.055,.060), .38, .3), beech=M_beech()); s.chips = chips_lib(W['chip']); s.shell(); s.bookcase(); getattr(s, 'do_'+state)()
        if s.t is not None: s.still(s.t)
    # ---- walls, window, floor, case
    def shell(s):
        W = s.W; wall = M_wall('plaster', (.40,.365,.30)); tr = Mat('trim', rough=.42, spec=.45); o = tr.coord('Object'); z = sep(tr, o); n = tr.noise(o, .5, 5, .65); sc = tr.ramp(tr.noise(tr.mapping(o, (.10, 1, 2.2)), 1.6, 5, .75), [(.56, 0), (.70, 1)]); lo = tr.ramp(tr.math('ADD', tr.math('MULTIPLY', z[2], .12), tr.math('MULTIPLY', n, .5)), [(-.0, 1), (.10, 0)]); c = tr.mix(n, (.60,.565,.49), (.67,.64,.565)); c = tr.mix(tr.math('MULTIPLY', sc, .30), c, (.27,.23,.18)); tr.to('base', c).to('rough', smudge(tr, o, .42, .2, .1)).to('Normal', tr.bump(tr.noise(tr.mapping(o, (.3, 1, 5)), 1.4, 3), .12, .02)); W['trim'] = tr.m; W['wall'] = wall
        s.floor = floor(M_floor()); rbox('wback', (270, 6, 256), 0, wall, None, 1, (34, 98.5, 125)); rbox('wleft', (6, 300, 256), 0, wall, None, 1, (-95, -47, 125)); rbox('wfront', (270, 6, 256), 0, wall, None, 1, (34, -193, 125)); rbox('ceil', (274, 306, 6), 0, wall, None, 1, (34, -47, 253)); window(SC(), 'x', 160., (-130., 45.), (42., 176.), wall, tr.m, (3, 2), ext=(-196, 100, -2, 254))
        rbox('sk1', (254, 1.6, 11), .35, tr.m, None, 3, (34, 94.8, 5.5)); rbox('sk1b', (254, 2.1, 1.3), .5, tr.m, None, 4, (34, 94.5, 1.0)); rbox('sk2', (1.6, 288, 11), .35, tr.m, None, 3, (-91.3, -48, 5.5)); rbox('sk2b', (2.1, 288, 1.3), .5, tr.m, None, 4, (-91, -48, 1.0))
        pl = Mat('plate', base=(.70,.68,.62), rough=.35).m; g = empty('outlet', None, (-38, 95.3, 25)); rbox('op', (7.2, .5, 11.6), .18, pl, None, 4).parent = g                                                  # wall outlet, the lamp's lead goes there
        for z in (-1.95, 1.95):
            rbox('oq', (3.4, .3, 2.9), .12, pl, None, 4, (0, -.22, z)).parent = g
            for x, h in ((-.65, .9), (.65, .75)): rbox('os', (.16, .1, h), 0, W['blk'], None, 1, (x, -.34, z+.25)).parent = g
            q = cyl('og', .24, .1, W['blk'], None, (0, -.33, z-.75), 0, 20, (math.pi/2, 0, 0)); q.parent = g
    def bookcase(s):
        W = s.W; d = W['dark']; cx, cy = (BX0+BX1)/2, BY+BD/2; back = s.state != 'open'; plank('sideL', 54.2, BD, BT, d, (BX0+BT/2, cy, 27.1), (0, -math.pi/2, 0), .09, 11); plank('sideR', 54.2, BD, BT, d, (BX1-BT/2, cy, 27.1), (0, -math.pi/2, 0), .09, 12); plank('top', 80.5, BD+.5, BT, d, (cx, cy-.15, 55.1), (0, 0, 0), .10, 13); plank('low', 76.4, BD-.5, BT, d, (cx, cy+.1, 5.9), (0, 0, 0), .09, 14); plank('plinth', 76.4, 5., 1.6, d, (cx, BY+2.6, 2.5), (math.pi/2, 0, 0), .06, 15)
        if back: hb = Mat('hardb', rough=.6); o = hb.coord('Object'); hb.to('base', hb.mix(hb.noise(hb.mapping(o, (6, 1, 6)), 1.4, 4, .7), (.19,.125,.078), (.27,.185,.118))); rbox('back', (79, .32, 52), 0, hb.m, None, 1, (cx, BY+BD-.2, 29.5))
        V, F = [], []; n = 14; a = np.arange(n)/n*TAU
        for x in (BX0+BT+.006, BX1-BT-.006):
            for y in (BY+3.7, BY+BD-4.3):
                for z in np.arange(11, 50, 3.2):
                    if abs(z-MID) > 2.2: o = len(V)*n; V.append(np.stack([np.full(n, x), y+.25*np.cos(a), z+.25*np.sin(a)], -1)); F.append(tuple(range(o, o+n)))
        mesh('pins', np.vstack(V), F, W['blk'], False); [cam_lock(W['zinc'], W['blk'], (x, y, 6.804), (0, 0, 0), None, x) for x in (BX0+BT+3.4, BX1-BT-3.4) for y in (BY+3.8, BY+BD-5) if not s.v6]
        s.mid = raw_shelf(W, s.chips) if s.state not in ('finished', 'fixed') else None
        if s.state in ('finished', 'fixed'): plank('mid', 76.4, BD-.5, BT, d, (cx, cy+.1, MID), (0, 0, 0), .09, 66)
        if s.state in ('wrong', 'wrong2'): s.mid.location = (cx, BY+27.4/2+.12, MID)
    # ---- 07
    def daylight(s, el=19., az=-15., power=9.6):
        s.sun = sun(az, el, power, (1., .855, .67), .010); s.win = window_glow((150, -42, 108), (160, 124), (-40, 20, 20), 42000, (.72, .84, 1.)); s.win2 = window_glow((-52, -184, 118), (90, 130), (10, 60, 20), 33000, (.62, .78, 1.)); s.kick = area('kick', (14, 57, 1.2), (12, 92, 34), (70, 9), 5600, (1., .80, .60)); s.kick.visible_glossy = False                        # what the sunlit boards throw back into the case
    def mess(s):
        """what both working states share"""
        W = s.W; rug(-90., -31., 6., 34.); s.lamp = Lamp((-60, 52, 0), 46000., 5.0); P = catmull([(-61, 66, .3), (-60, 80, .3), (-47, 91.5, .35), (-39.5, 93.2, .5), (-38.4, 94.2, 8), (-38, 94.3, 20.8), (-38, 94.6, 23.2)], 12); q = tube(P, .28, 10); mesh('lead', q[0], q[1], Mat('lead', base=(.52,.47,.38), rough=.6).m, True); rbox('plug', (2.4, 2.6, 2.6), .5, Mat('plug', base=(.60,.56,.47), rough=.45).m, None, 4, (-38, 93.9, 23.2))
        pr = picture('mk', 1024, 1024, "f = font('sans', 150); D.text((512, 250), 'OSLET 80', font=f, fill=(70, 60, 55), anchor='mm'); [D.polygon([(x, 480), (x+70, 600), (x-70, 600)], fill=(70, 60, 55)) or D.rectangle((x-24, 600, x+24, 760), fill=(70, 60, 55)) for x in (400, 624)]; D.rectangle((300, 790, 724, 806), fill=(70, 60, 55)); D.text((512, 880), '14.6 kg  1/1', font=font('sans', 64), fill=(70, 60, 55), anchor='mm')"); k2 = M_kraft('kraft2', (.40,.262,.145)); m = k2.node_tree; g = empty('flat', None, (83, 84, 0)); g.rotation_euler = (-.10, 0, .06); b = card('cart', 46, 88, k2, (0, 0, 0), (math.pi/2, 0, 0), dent=.16, du=.12, dv=1.2); b.parent = g; b2 = card('cart2', 46, 86, k2, (1.0, 1.6, 0), (math.pi/2, 0, 0), dent=.2, du=.12, dv=1.2, seed=3); b2.parent = g
        dm = Mat('mark', rough=.9); x = dm.n('ShaderNodeMixShader', {0: dm.n('ShaderNodeSeparateColor', {0: tex(dm, pr)}).outputs[0], 1: dm.b.outputs[0], 2: dm.n('ShaderNodeBsdfTransparent').outputs[0]}); dm.set('base', (.055,.040,.030)); dm.t.links.new(x.outputs[0], dm.o.inputs[0]); q = mesh('mark', [(-13, -.42, 40), (13, -.42, 40), (13, -.42, 66), (-13, -.42, 66)], [(0, 1, 2, 3)], dm.m, False, None, [(0, 0), (1, 0), (1, 1), (0, 1)]); q.parent = g; t = ribbon('ct', [(-23, -.45, 22), (-10, -.45, 22.2), (6, -.46, 22), (22, -.45, 22.1)], 4.8, W['tape'], 5, .015, (0, 0, 1)); t.parent = g
    def dust(s, boxes, seed=9):
        """chips, saw dust and lint where they would land"""
        r = np.random.default_rng(seed); T = bvh([o for o in SC().objects if o.type == 'MESH' and not o.name.startswith(('loops', 'flakes', 'scr', 'pane', 'raw', 'wall', 'w', 'curl', 'cart', 'drum', 'lead', 'hem'))]+[s.dot.pad, s.dot.foot_lo]); cm = Mat('dust', base=(.66,.50,.32), rough=.95).m; A, B, C = [], [], []
        for (x0, x1, y0, y1), a, b in boxes: A += list(zip(r.uniform(x0, x1, a), r.uniform(y0, y1, a))); B += list(zip(r.uniform(x0, x1, b), r.uniform(y0, y1, b)))
        ok = lambda L: [(x, y) for x, y in L if math.hypot(x, y) > 5.6]; scatter(s.chips, ok(A), T, .05, (.10, .62), seed, 'chipsf'); scatter(crumb_shapes(cm, 4, 3), ok(B), T, .15, (.018, .085), seed+1, 'dustf'); lint = Mat('lint', base=(.42,.40,.37), rough=1.).m; P = []
        for i in range(46): x, y = r.uniform(-24, 24), r.uniform(-14, 40); a, b = r.uniform(0, TAU, 2); L = r.uniform(.2, .9); z = land(T, x, y)[0][2]; P.append(tube(catmull([(x, y, z+.01), (x+L*.5*math.cos(a), y+L*.5*math.sin(a), z+.05), (x+L*math.cos(b), y+L*math.sin(b), z+.012)], 5), .006, 4))
        v, f, _ = join(P); mesh('lint', v, f, lint, True); return T
    def do_wrong2(s):
        """the third script: no stray screw, no cam locks to contradict 'four screws', more light, and room to see the whole bookcase behind Dot"""
        s.do_wrong(); s.ev = .55; s.views = dict(wide=view(35, 62, -86, 11, (0, 0, 13.), 5.6), near=view(35, 50, -90, 11, (0, 0, 13.5), 5.6))
        for o in bpy.data.objects:
            if (o.name.startswith(('scr', 'cam', 'screw')) and not o.name.startswith('screwd')) or (o.parent is None and 19 < o.location.x < 24.5 and 11 < o.location.y < 17 and o.type == 'MESH' and not o.name.startswith(('dowel', 'curl'))): o.hide_render = True
    def do_fixed(s):
        """the same frame a little later: the shelf turned round, the floor swept, books in it"""
        W = s.W; s.ev = .55; s.dot = dot(lift=.55, lean=.04, level=1.7); s.daylight(); rug(-90., -31., 6., 34.); s.lamp = Lamp((-60, 52, 0), 46000., 5.0); mug((-30.5, 58.5, 0), 2.2); s.shelf_books(); L = crushed(M_paper('leafp', picture('leaf', 1050, 1485, LEAF), (.74,.725,.685), .12), 21., 29.7); s.leaf = leaflet(L, (-17.5, -1.5, .0), (0, 0, .42)); hexkey(W['black'], (17.0, 3.2, 0), math.pi-.10); s.dust((((-26, 30, 50, 65), 6, 60), ((-14, 24, -13, 50), 8, 90)))
        s.views = dict(wide=view(35, 62, -86, 11, (0, 0, 13.), 5.6), near=view(35, 50, -90, 11, (0, 0, 13.5), 5.6))
    def do_wrong(s):
        W = s.W; s.ev = .15; s.dot = dot(lift=.55, lean=.04, level=1.7); s.daylight(); s.mess(); s.screw = Screw(-50., 6.3); s.screw.at(9.)
        s.sheetA = card('torn', 22, 34, W['kraft'], (-16.0, 13.2, 1.15), (0, 0, .16), rag=(1.0, .5, 2.6, .3), bend=lambda y: -.17*np.exp(-(y/5.5)**2)+.010*np.sin(y*.45), seed=5, dent=.08); at = lambda u, v, z: (-16.0+u*math.cos(.16)-v*math.sin(.16), 13.2+u*math.sin(.16)+v*math.cos(.16), z); t = ribbon('tapeA', [at(-4, 7, .66), at(-3.9, 14, .60), at(-3.7, 24, .60), at(-3.6, 32, .64), at(-3.6, 34.5, 1.1), at(-3.5, 36.0, 2.6), at(-3.4, 35.4, 4.2)], 4.7, W['tape'], 2, .02, (math.cos(.16), math.sin(.16), 0))
        s.curl = s.make_curl((23.0, 36.0, .24), math.pi+.22); s.card_curl(0.); carton(W, (44, 47, 0), -.22); L = crushed(M_paper('leafp', picture('leaf', 1050, 1485, LEAF), (.74,.725,.685), .12), 21., 29.7); s.leaf = leaflet(L, (-17.5, -1.5, .0), (0, 0, .42)); hexkey(W['black'], (17.0, 3.2, 0), math.pi-.10); [dowel(W['beech'], (x, y, 0), a) for x, y, a in ((9.4, 8.2, .5), (12.6, 10.4, 2.0), (10.9, 13.8, 1.1), (-7.4, 11.6, 2.5), (22.0, 5.6, .2), (15.9, 17.0, 2.8), (3.2, 19.4, .1))]
        for x, y, a in ((21.0, 12.4, 0), (23.1, 14.6, 1), (20.2, 16.0, 2)): q = cyl('camb', .74, 1.15, W['zinc'], None, (x, y, 0), .04, 48); cam_lock(W['zinc'], W['blk'], (x, y, 1.15), (0, 0, 0), None, a)
        screwdriver((25.0, 20.5, 0), .55, W['steel']); tape_roll(W, (45, 47.5, 8.75), (0, 0, .4)); mug((-30.5, 58.5, 0), 2.2); glue((61, 45, 0), .3); fm = Mat('eps', base=(.80,.80,.78), rough=.8, sss=.2, sss_scale=.3); fm.to('Normal', fm.bump(fm.n('ShaderNodeTexVoronoi', {'Vector': fm.coord('Object'), 'Scale': 2.6}).outputs['Distance'], .7, .06)); rbox('foam', (12, 5, 5), .4, fm.m, None, 4, (57, 55, 2.5), (0, 0, .5)); rbox('foam', (5, 12, 5), .4, fm.m, None, 4, (62, 60, 2.5), (0, 0, .5)); r = np.random.default_rng(8); [setattr(lathe('bead', [(b*math.sin(q), b*(1-math.cos(q))) for q in np.linspace(0, math.pi, 9)], fm.m, 14), 'location', (x, y, 0)) for x, y, b in zip(r.uniform(14, 40, 16), r.uniform(12, 52, 16), r.uniform(.10, .19, 16))]
        pg = M_pages(); lie(tome('The Moth Atlas', 'Sorrel Webb', 3.0, 15.4, 24., (.050,.048,.052), (.74,.60,.33), 'bodoni', 'gill', .36, 'classic', True, 12, .4, None, True, pg), 2.6, BY+6.0, 6.82, 3.0, .075); lie(tome('The Quiet Carpenter', 'Nils Aube', 3.4, 15., 23.2, (.17,.060,.042), (.74,.62,.42), 'hoefler', 'gill', .28, 'classic', True, 8, .8, None, True, pg), .6, BY+5.0, 9.86, 3.4, -.045)                                                  # she has already begun to fill it
        s.dust((((-26, 30, 50, 65), 170, 900), ((-26, 50, 66.5, 80), 170, 900), ((-14, 24, -13, 50), 90, 700), ((6, 22, 24, 44), 40, 260)))
        a = view(50, 42, -78, 12, (0, 0, 3.8), 5.6); b = view(50, 40.5, -92, 12, (0, 0, 3.8), 5.6); c = view(50, 41.5, -95, 12, (0, 0, 3.8), 5.6); e = view(50, 40.5, -97, 12, (0, 0, 3.8), 5.6); s.views = dict(a_in=a, b_screw=b, c_up=tilted(c, -.5, 110., 7.1), d_rack=tilted(e, -.4, 110., 5.6, (4, BY-.05, MID)), e_grab=view(50, 36, -122, 12, (0, 0, 3.2), 4.))
    def make_curl(s, loc, rz, w=14.5, h=6.0):
        """a torn strip that has been bent for weeks: five baked shapes, played by card_curl"""
        s.curl_c = [1.15, 1.0, .85, .70, .55]; f = lambda c: (lambda y: 2.2*c*np.clip((y-4.5)/(w-4.5), 0, 1.1)**1.25); G = [card_geo(w, h, rag=(.9, 1.1, .35, .4), roll=f(c), seed=21, dent=.04, torn=.8, dv=.2) for c in s.curl_c]; o = mesh('curl', G[0][0], G[0][1], s.W['kraft'], True, None, G[0][2]); o.shape_key_add(name='Basis')
        for i, g in enumerate(G[1:]): q = o.shape_key_add(name=f'c{i+1}'); q.data.foreach_set('co', g[0].astype(np.float32).ravel())
        o.location = loc; o.rotation_euler = (0, 0, rz); return o
    # ---- 10
    def do_open(s):
        W = s.W; s.ev = .50; s.dot = dot(lift=.45, lean=.05, level=1.35); s.mess(); s.lamp.at(1.); s.lampk = 1.; s.dusk(); s.mid.location = (-31.9, BY+13, 37.9); s.mid.rotation_euler = (0, math.radians(-90+9.), 0); s.screw = Screw(-24., 7.6); s.screw.at(9.)
        s.boxp = carton(W, (6.2, 15.2, 0), -.16, 18.5, 11., 4.6, True); s.ph0 = (6.6, 14.9, 4.99, 1.28); s.phone, s.phe = phone(s.ph0[:3], s.ph0[3]); L = crushed(M_paper('leafp', picture('leaf', 1050, 1485, LEAF), (.74,.725,.685), .12), 21., 29.7); s.leaf = leaflet(L, (-15, 26, .0), (0, 0, -.5), seed=8, amp=.4); [dowel(W['beech'], (x, y, 0), a) for x, y, a in ((-9.4, 8.2, .5), (-13.6, 10.4, 2.0), (17.9, 9.8, 1.1))]; screwdriver((-2.0, 38.5, 0), 2.6, W['steel']); mug((22.0, 41.5, 0), 2.2); glue((9.5, 47.0, 0), .3); tape_roll(W, (-20, 47, 0), (0, 0, .4)); card('torn', 22, 26, W['kraft'], (31, 26, .3), (0, 0, -.35), rag=(1.0, .5, 1.6, .3), bend=lambda y: .08*np.exp(-(y/5.)**2)-.015, seed=5, dent=.08); s.dust((((-26, 50, 50, 65), 150, 500), ((-20, 24, -13, 50), 70, 600)))
        s.views = dict(a_start=view(65, 46, -80, 10, side(-80, 3.05, 4.1), 6.3), b_mid=view(65, 45.8, -62, 10, side(-62, 3.05, 4.1), 6.3), c_buzz=view(65, 45.6, -47, 10, side(-47, 3.05, 4.1), 6.3), d_push=view(65, 34, -40, 12, side(-40, 2.2, 2.4), 4.))
    def dusk(s, night=0.): s.win = window_glow((150, -42, 108), (160, 124), (-40, 20, 20), 32000*(1-night)+900*night, (.56, .74, 1.)); s.bounce = area('bounce', (-20, -74, 50), (0, 0, 3), (50, 60), 32000*(1-night)+1500*night, (1., .77, .55))
    # ---- 18
    def do_finished(s):
        s.dot = dot(lift=.45, lean=.05, level=1.7); s.lamp = Lamp((-51, 53, 0), 125000.); s.lamp.at(1.); s.dusk(1.); W = s.W; s.D0 = np.array([9., BY+5.9, MID+BT/2]); s.shelf_books(); s.led = area('led', (9, BY+3., 53.2), (9, BY+8.5, 29), (34, 1.4), 3000, (1., .74, .48)); s.led0 = 3000.; al = M_metal('bar', (.5,.5,.5), .3); rbox('bar', (36, 1.8, .8), .2, al, None, 3, (9, BY+3., 53.8)); rug(-90., -31., 8., 50.)
        s.root = empty('room'); s.root.location = tuple(-s.D0)
        for o in list(SC().objects):
            if o.parent is None and o.name != 'room' and o.type != 'CAMERA': o.parent = s.root
        s.screw = Screw(-20., 6.); s.rest = (np.array([9.3, -1.7]), .38); s.screw_buzz(0., (), None); s.views = {n: view(50, 31, az, 28, (0, 0, 3.2), 8.) for n, az in (('a_start', -68), ('b_mid', -90), ('c_end', -113))}
    def shelf_books(s):
        B, z0 = tome, MID+BT/2; y0 = BY+14.5; pg = M_pages(); r = np.random.default_rng(3)
        lie(B('A Short History of Long Weekends', 'M. Vell', 2.9, 13.0, 19.4, (.055,.115,.105), (.80,.68,.42), 'baskerville', 'gill', .26, 'plain', True, 1, .45, pages=pg), 9+8.9, y0-.6, z0, 2.9, .012); lie(B('Nine Kinds of Rain', 'Ada Lindqvist', 2.4, 12.5, 18.6, (.62,.55,.42), (.13,.10,.08), 'didot', 'gill', .36, 'plain', True, 2, .4, pages=pg), 9+8.6, y0-.1, z0+2.94, 2.4, -.022); lie(B('SOUP FOR STRANGERS', 'P. Okonjo', 2.0, 11.5, 17.8, (.50,.085,.035), (.90,.83,.68), 'futura', 'futura', .34, 'plain', False, 3, .8, cloth_=False, pages=pg), 9+8.0, y0+.5, z0+5.38, 2.0, .035)
        x = 9+9.3
        for T in (('The Lighthouse Accountant', 'J. Arden', 3.2, 15., 22.5, (.045,.070,.125), (.86,.80,.66), 'caslon', 'gill', .30, 'plain', True, 4, .4, (.74,.55,.24)), ('Knots', 'H. Okafor-Lind', 2.0, 13., 19.8, (.72,.66,.52), (.45,.07,.035), 'rockwell', 'gill', .48, 'plain', False, 5, .85, None), ('HOW TO LOSE A MAP', 'Teo Marsh', 2.7, 14.5, 21.8, (.62,.33,.045), (.055,.045,.040), 'din', 'din', .46, 'modern', True, 6, .4, None), ('Winter Tomatoes', 'R. Bell', 2.3, 13.5, 20.5, (.17,.215,.11), (.90,.86,.74), 'cochin', 'cochin', .40, 'plain', True, 7, .5, None), ('The Quiet Carpenter', 'Nils Aube', 3.4, 15., 23.2, (.23,.065,.042), (.84,.72,.48), 'hoefler', 'gill', .28, 'classic', True, 8, .5, None), ('Every Other Sunday', 'C. Dray', 2.6, 13.4, 20., (.40,.48,.50), (.06,.07,.08), 'georgiai', 'gill', .32, 'plain', False, 9, .8, None)):
            t, a, w, d, h, bg, ink, f, af, sz, st, hd, sd, wn, i2 = T; stand(B(t, a, w, d, h, bg, ink, f, af, sz, st, hd, sd, wn, i2, hd, pg), x+w/2, y0-5.4+r.uniform(-.5, .7), z0, 0., r.normal(0, .008)); x += w+.10
        x = 9-11.0
        for i, T in enumerate((('Birds I Have Misnamed', 'E. Farrow', 2.6, 14., 21., (.085,.17,.20), (.88,.82,.66), 'baskerville', 'gill', .32, 'plain', True, 10, .5, None), ('PRACTICAL WEATHER', 'Institute Press', 3.3, 15., 23.4, (.60,.56,.47), (.10,.12,.17), 'gill', 'gill', .30, 'label', True, 11, .5, (.75,.71,.62)), ('The Moth Atlas', 'Sorrel Webb', 3.0, 15.4, 24., (.050,.048,.052), (.74,.60,.33), 'bodoni', 'gill', .36, 'classic', True, 12, .4, None), ('Bread & Other Arguments', 'L. Santoro', 2.4, 13.4, 20.4, (.66,.23,.07), (.95,.88,.72), 'clarendon', 'gill', .27, 'plain', False, 13, .85, None), ('Two Rivers East', 'K. Halloran', 2.8, 14., 21.6, (.30,.35,.25), (.90,.87,.76), 'charter', 'gill', .34, 'plain', True, 14, .5, None))):
            t, a, w, d, h, bg, ink, f, af, sz, st, hd, sd, wn, i2 = T; b = B(t, a, w, d, h, bg, ink, f, af, sz, st, hd, sd, wn, i2, hd, pg)
            if i == 0: tl = .20; stand(b, x-w/2*math.cos(tl)-1.2, y0-5.6, z0+w/2*math.sin(tl), tl, 0.); x -= w+4.6
            else: stand(b, x-w/2, y0-5.4+r.uniform(-.5, .7), z0, 0., r.normal(0, .008)); x -= w+.10
        bm = Mat('mark', base=(.62,.10,.05), rough=.7).m; ribbon('bookmark', [(9+4.6, y0+2.4, z0+6.4), (9+8.4, y0+2.4, z0+6.4), (9+9.0, y0+2.4, z0+6.0), (9+9.15, y0+2.4, z0+4.6)], 1.6, bm, 1, .004, (0, 1, 0), False)
        for i, (t, a, w, h, bg, f) in enumerate((('The Cold Cartographer', 'V. Ames', 3., 22, (.13,.08,.05), 'caslon'), ('Small Engines', 'D. Pike', 2.4, 20, (.45,.40,.30), 'din'), ('Good Grief, Margaret', 'O. Quill', 2.6, 21, (.38,.06,.05), 'didot'), ('Field Notes on Nothing', 'B. Ito', 2.2, 19, (.10,.15,.20), 'courier'), ('The Long Division', 'S. Marr', 3.4, 23, (.30,.24,.12), 'rockwell'), ("The Understudy's Daughter", 'F. Lowe', 2.8, 21, (.07,.11,.09), 'cochin'))): stand(B(t, a, w, 14, h, bg, (.85,.80,.66), f, 'gill', .30, 'plain', True, 30+i, .5, pages=pg), BX0+6+i*3.4, BY+4, 6.8)
    # ---------------------------------------------------------------- things that move (t in seconds, k = Blender frame or None)
    def screw_at(s, t, k=None): """drops in at t = 0, lands at .13 and .28, rolls from .36, stops against the foot at .95"""; s.screw.at(t, k)
    def card_curl(s, t, k=None):
        """0 .. .30 s: the torn strip gives way in two small steps and creaks to rest"""
        u = .55*ss(0, .13, t)+.45*ss(.15, .30, t)+(.035*math.exp(-(t-.30)*9)*math.sin((t-.30)*38) if t > .30 else 0.); x = clamp(u*4*.92, 0, 4); K = s.curl.data.shape_keys.key_blocks
        for i in range(1, 5): K[i].value = max(0., 1-abs(x-i)); k is None or K[i].keyframe_insert('value', frame=k)
    def phone_buzz(s, t, k=None, buzzes=((0., .55), (3.3, .60))):
        """t from the first frame of scene 10. Each buzz shakes the phone, walks it a few millimetres and turns it; the screen under it lights the cardboard"""
        x, y, z, a = s.ph0; e = 0.; r = np.random.default_rng(int(t*24+.5)+77)
        for i, (t0, L) in enumerate(buzzes):
            u = clamp((t-t0)/L); x += .30*u; y -= .22*u; a += math.radians(3.2 if i == 0 else 5.5)*ss(0, 1, u); on = float(t0 <= t < t0+L); a += on*r.normal(0, .0040); x += on*r.normal(0, .018); y += on*r.normal(0, .018); z += on*abs(r.normal(0, .010)); e = max(e, ss(t0-.02, t0+.05, t)*(1-ss(t0+L+.5, t0+L+1.1, t)))
        s.phone.location = (x, y, z); s.phone.rotation_euler = (0, 0, a); s.phe.default_value = .75*e
        if k is not None: key(s.phone, 'location', k); key(s.phone, 'rotation_euler', k); s.phe.keyframe_insert('default_value', frame=k)
    def lamp_at(s, level, k=None):
        """1 = as lit; the shelf light follows in 'finished'"""
        s.lamp.at(level, k)
        if hasattr(s, 'led'): s.led.data.energy = s.led0*level; k is None or s.led.data.keyframe_insert('energy', frame=k)
    def lamp_tremble(s, t, clicks, k=None):
        """the shade answers every click of the hex key. clicks: seconds"""
        a = b = 0.
        for i, c in enumerate(clicks):
            if t >= c: u = t-c; q = .0085*math.exp(-u*7); a += q*math.sin(u*TAU*5.6); b += q*.6*math.sin(u*TAU*6.7+i)
        s.lamp.shade.rotation_euler = (a, b, 0); k is None or key(s.lamp.shade, 'rotation_euler', k)
    def screw_buzz(s, t, kicks=(), k=None):
        """'finished': lying beside Dot, shaken by every kick (seconds); it chatters, rolls a hair and creeps"""
        c = s.screw; r = np.random.default_rng(int(t*24+.5)+5); p, ph = s.rest; am = sum(math.exp(-(t-q)*9.) for q in kicks if t >= q); ex = sum(1-math.exp(-(t-q)*9.) for q in kicks if t >= q); ph = ph+.018*ex+am*r.normal(0, .012); A0 = c.A; c.A = p+np.array([.03, -.02])*ex-np.array([math.cos(ph), math.sin(ph)])*c.far; e0 = c.phe; c.phe = s.rest[1]; M, o = c.mat(ph+am*r.normal(0, .010)); c.A, c.phe = A0, e0; o[2] += am*abs(r.normal(0, .012)); c.put(M, o, k)
    def still(s, t, k=1):
        """the whole set at second t of its shot, for judging (keys everything at frame k, so the methods are exercised the way the film uses them)"""
        if s.state == 'wrong': s.screw_at(t-1.4, k); s.card_curl(t-3.25, k); u = eio((t-2.4)/.5); s.dot.pose(lerp(.55, .82, u), lerp(-.04, .21, u), math.pi/2, 0, k)
        if s.state == 'open': s.phone_buzz(t, k); s.lamp_tremble(t, [.35+.28*i for i in range(6)], k); s.lamp_at(1., k)
        if s.state == 'finished': s.screw_buzz(t, (0., .5, 1.), k); s.lamp_at(1.-.12*ss(0, .3, t % .5), k)
