"""The kitchen. Table top is z = 0 and Dot sits at the origin; the sink wall is behind it, morning comes from the left."""
from stage import *
from props import *
import props

def drawer(c, x, w, z0, z1, y, paint, brass, kind='door', knob=1):
    g = .25; W, H = w-2*g, z1-z0-2*g; cx, cz = x+w/2, (z0+z1)/2; f = 5.6 if kind == 'door' else 4.2
    rbox('panel', (W-2*f+1, 1.0, H-2*f+1), .1, paint, c, 2, (cx, y-.4, cz))
    for sx in (-1, 1): rbox('stile', (f, 2.0, H), .18, paint, c, 3, (cx+sx*(W/2-f/2), y-.9, cz))
    for sz in (-1, 1): rbox('rail', (W-2*f, 2.0, f), .18, paint, c, 3, (cx, y-.9, cz+sz*(H/2-f/2)))
    kx = cx+knob*(W/2-f/2) if kind == 'door' else cx; kz = z1-f*1.3 if kind == 'door' else cz; o = lathe('knob', fillet([(0,0),(.9,0),(.9,.25),(.45,.6),(.5,1.5),(1.45,2.1),(1.5,2.7),(0,3.05)], [0,.1,.1,.4,.4,.35,.5,0], 6), brass, 48, c); o.location = (kx, y-1.9, kz); o.rotation_euler = (math.pi/2, 0, 0)
def tiles(c, x0, x1, z0, z1, y, mat, tw=10.6, th=10.6, gap=.35, seed=1, skip=None):
    H = coll('til', hidden=True); t = rbox('tile', (tw-gap, 1.0, th-gap), .22, mat, H, 3); rng = np.random.default_rng(seed); P = [(x0+(i+.5)*tw, y+rng.normal(0, .05), z0+(j+.5)*th) for i in range(int((x1-x0)/tw)) for j in range(int((z1-z0)/th))]; P = np.array([p for p in P if not (skip and skip(p[0], p[2]))]); n = len(P); r = rng.normal(0, .016, (n, 3)); X = np.stack([np.ones(n), r[:, 0], r[:, 1]], -1); X /= np.linalg.norm(X, axis=1)[:, None]; Z = np.stack([-r[:, 1], r[:, 2], np.ones(n)], -1); Y = np.cross(Z, X); Y /= np.linalg.norm(Y, axis=1)[:, None]; Z = np.cross(X, Y); rbox('grout', (x1-x0, .8, z1-z0), 0, Mat('grout', base=(.44,.40,.33), rough=.95).m, c, 1, ((x0+x1)/2, y+.25, (z0+z1)/2)); return instancer('tiles', (P, X, Y, Z, np.ones((n, 3)), rng.random(n)), [t], c)
def pan(c, loc, r, mat, inner, L=19., rot=(0,0,0), h=None, lid=False):
    g = empty('pan', c, loc); g.rotation_euler = rot; h = h or r*.42; o = lathe('panb', fillet([(0,0),(r*.86,0),(r,h),(r+.55,h+.12),(r+.5,h+.30),(r-.12,h+.15),(r*.86-.05,.22),(0,.22)], [0,r*.18,.3,.1,.1,.3,r*.17,0], 8), mat, 160, c); o.parent = g
    if inner: o.data.materials.append(inner); n = len(o.data.polygons); z = np.empty(n*3, np.float32); o.data.polygons.foreach_get('normal', z); ce = np.empty(n*3, np.float32); o.data.polygons.foreach_get('center', ce); z, ce = z.reshape(-1, 3), ce.reshape(-1, 3); ins = (z[:, 2] > .3) | ((z[:, 0]*ce[:, 0]+z[:, 1]*ce[:, 1]) < 0); o.data.polygons.foreach_set('material_index', ins.astype(np.int32))
    v, f, uv = tube(catmull([(r-.3, 0, h*.72), (r+2.2, 0, h*.92), (r+L*.55, 0, h*1.30), (r+L, 0, h*1.45)], 12), np.interp(np.linspace(0, 1, 37), [0,.1,.3,.8,1], [.95,.75,.70,1.05,.85]), 14, up=(0,1,0)); v[:, 1] *= 1.35; q = mesh('hnd', v, f, lib('steelb', lambda: M_metal('steelb', (.60,.60,.60), .24, 1., 'X')), True, c); q.parent = g
    for s in (-1, 1): b = lathe('rv', [(0,.42)]+[(.42*math.sin(t), .42*math.cos(t)) for t in np.linspace(.1, 1.57, 8)], lib('steelb', None), 20, c); b.parent = g; b.location = (r-.35, s*.75, h*.72); b.rotation_euler = (0, -math.pi/2, 0)
    return g
def jar(c, loc, r, h, fill, col, lidm):
    g = empty('jar', c, loc); o = lathe('jg', fillet([(0,0),(r,0),(r,h*.80),(r*.80,h*.88),(r*.80,h),(r*.74,h),(r*.74,h*.88),(r-.18,h*.79),(r-.18,.3),(0,.3)], [0,.3,.8,.5,.05,.05,.5,.7,.3,0], 6), M_clear('jarg', (.95,.98,.96), 1.5), 96, c); o.parent = g; m = Mat('fill', base=col, rough=.8); n = m.n('ShaderNodeTexVoronoi', {'Vector': m.coord('Object'), 'Scale': 3.4}); m.to('Normal', m.bump(n.outputs['Distance'], .8, .12)).to('base', m.mix(m.n('ShaderNodeSeparateColor', {0: n.outputs['Color']}).outputs[0], tuple(q*.6 for q in col), col)); q = lathe('jf', fillet([(0,.3),(r-.19,.3),(r-.19,h*fill),(0,h*fill+.2)], .1, 4), m.m, 64, c); q.parent = g; l = lathe('jl', fillet([(0,h),(r*.90,h),(r*.90,h+1.3),(0,h+1.3)], .15, 4), lidm, 64, c); l.parent = g; return g
def bowl(c, loc, r, h, mat):
    o = lathe('bowl', fillet([(0,.3),(r*.42,.3),(r*.44,0),(r*.52,0),(r*.86,h*.52),(r,h),(r*.965,h),(r*.82,h*.55),(r*.4,.9),(0,.8)], [0,.05,.08,.15,r*.35,.06,.06,r*.35,r*.3,0], 9), mat, 160, c); o.location = loc; return o
def faucet(c, loc, m):
    g = empty('fau', c, loc); a = np.linspace(0, math.pi, 22); P = [(0,0,0),(0,0,10),(0,0,20)]+[(0, -9+9*math.cos(q), 26+9*math.sin(q)) for q in a]+[(0,-18,22)]; v, f, uv = tube(resample(np.array(P), .8)[0], 1.15, 20, up=(1,0,0)); o = mesh('fa', v, f, m, True, c); o.parent = g
    for x in (-10, 10): b = lathe('tap', fillet([(0,0),(2.4,0),(2.4,.6),(1.3,1.2),(1.2,5.2),(1.7,5.8),(1.7,6.8),(0,7.2)], .3, 5), m, 48, c); b.parent = g; b.location = (x, 0, 0); q = rbox('lev', (1.0, 6.5, .9), .35, m, c, 4, (x, -2.4, 7.2)); q.parent = g
    b = lathe('fb', fillet([(0,0),(2.8,0),(2.7,.7),(1.4,1.6),(0,1.6)], .3, 5), m, 48, c); b.parent = g; return g

def build(dot=None, food=True, hero=True, trees=True):
    """-> handles for the shots"""
    c = coll('kitchen'); R = {'c': c}; paint = M_paint(); wall = M_wall(); wood = M_timber('walnut'); brass = M_metal('brass', (.68,.45,.19), .26, .3, 'Z', .5, (.22,.12,.05)); steel = M_metal('st', (.62,.62,.61), .20, .6, 'Z'); cop = M_metal('cop', (.80,.36,.18), .20, .2, 'Z', .45, (.30,.11,.055)); iron = Mat('iron', base=(.020,.019,.018), rough=.50, coat=.2, coat_rough=.4); iron.to('Normal', iron.bump(iron.noise(iron.coord('Object'), 5, 4, .7), .35, .05)); iron = iron.m; tin = M_metal('tin', (.66,.63,.58), .34, .2); white = M_paint('white', (.60,.565,.48), .40); cream = room.M_ceramic('cream', (.70,.65,.56), (.30,.22,.15), .20, .42); blue = room.M_ceramic('blue', (.15,.21,.27), (.06,.08,.10), .20, .5); R['wood'] = wood
    # the table: planks run left to right, a square edge with a worn arris
    rbox('top', (210, 92, 4.6), .35, wood, c, 4, (12, 12, -2.3))
    # sink wall
    Y = 232.; Z = 15.; window(c, 'y', Y, (-150, 18), (Z+17, 150), wall, white, (4, 2), ext=(-420, 420, -90, 260)); ct = M_stone(); rbox('counter', (520, 64, 3.4), .35, ct, c, 3, (20, Y-31, Z-1.7)); rbox('kick', (520, 50, 74), 0, paint, c, 1, (20, Y-26, Z-42))
    x = -238
    for w in (58, 52, 74, 62, 58, 56, 60, 58): drawer(c, x, w, Z-58, Z-22, Y-60, paint, brass, 'door', 1 if int(x) % 2 else -1); drawer(c, x, w, Z-21.5, Z-4.4, Y-60, paint, brass, 'drawer'); x += w
    tl = M_glaze(); tiles(c, 28, 300, Z, Z+96, Y-.9, tl, skip=lambda a, b: False); tiles(c, -300, -160, Z, Z+96, Y-.9, tl, seed=2)
    faucet(c, (-66, Y-16, Z), brass)
    # shelf and what lives on it
    rbox('shelf', (190, 24, 3.6), .3, wood, c, 3, (128, Y-13, Z+66)); sx = 42
    for k in range(3): b = tube(catmull([(0,0,0),(0,-4,-1),(0,-16,-1.5),(0,-19,.4)], 8), .8, 10); q = mesh('brk', b[0], b[1], brass, True, c); q.location = (50+k*75, Y-1, Z+63.5)
    rng = np.random.default_rng(3); z = Z+67.8
    for i in range(5): bowl(c, (54, Y-14, z+i*2.3), 7.6-.1*i, 6., cream)
    for i in range(3): room.mug((74+i*12.5, Y-13, z), c, (cream, blue, cream)[i], 4.2, 9., rng.uniform(-2, 0), False)
    for i, (r, h, fl, cl) in enumerate(((5.2,19,.62,(.62,.44,.22)), (5.2,19,.70,(.72,.66,.52)), (4.6,15,.55,(.28,.10,.05)), (4.6,15,.66,(.20,.27,.10)))): jar(c, (118+i*13.5, Y-13, z), r, h, fl, cl, brass if i % 2 else wood)
    for i in range(7): o = lathe('plate', fillet([(0,0),(7,0),(12.5,1.6),(12.6,1.9),(7,.5),(0,.5)], .3, 4), cream, 96, c); o.location = (186, Y-14, z+i*1.05)
    # rail with pans
    rl = tube(np.array([(36, Y-7, Z+52), (120, Y-7, Z+52), (208, Y-7, Z+52)]), .8, 14); mesh('rail', rl[0], rl[1], brass, True, c)
    for i, (r, m, inn) in enumerate(((11.5, cop, tin), (9., iron, iron), (13., cop, tin), (8., steel, steel), (10.5, iron, iron))): px = 52+i*33; pan(c, (px, Y-7.5, Z+48-19-r-2), r, m, inn, 19, (math.pi/2, -math.pi/2, 0)); hk = tube(catmull([(px, Y-7, Z+53.2), (px, Y-8.6, Z+51.6), (px, Y-8.0, Z+47), (px, Y-6.6, Z+46)], 8), .28, 8); mesh('hook', hk[0], hk[1], brass, True, c)
    # range: kettle and flame-side things on the counter
    cr = bowl(c, (64, Y-24, Z), 8.5, 15., cream)
    for i in range(7): a = rng.uniform(0, TAU); t = tube(np.array([(64+2*math.cos(a), Y-24+2*math.sin(a), Z+2), (64+7*math.cos(a), Y-24+7*math.sin(a), Z+rng.uniform(26, 34))]), .7, 10); mesh('utn', t[0], t[1], wood if i % 3 else steel, True, c); q = lathe('sp', [(0,-4),(1.6,-3),(2.6,0),(2.1,3),(0,4)], wood if i % 3 else steel, 24, c); q.scale = (1, .35, 1); q.location = (64+7.6*math.cos(a), Y-24+7.6*math.sin(a), Z+33)
    R['kettle'] = kettle(c, (128, Y-32, Z+1.2), blue, brass); rbox('hob', (72, 50, 1.4), .3, iron, c, 3, (140, Y-31, Z+.6)); board((100, Y-6.5, Z+17), c, (22, 34, 2), 0).rotation_euler = (1.45, 0, .06)
    bw = bowl(c, (2, Y-34, Z), 13, 8, blue)
    for i in range(6): lemon((2+6*math.cos(i*1.05), Y-34+5*math.sin(i*1.05), Z+3+(i % 2)*2.5), c, i, 3., (0, .3*i, i*1.3))
    # left wall with the window the sun comes through, ceiling, floor
    window(c, 'x', -250., (30, 190), (6, 158), wall, white, (3, 2), ext=(-300, 234, -90, 260)); rbox('ceil', (900, 700, 6), 0, white, c, 1, (0, 0, 263)); fl = M_timber('floor', (.36,.21,.11), (.13,.065,.03), 9., 0, .3, .30, 0., 1., 5.); rbox('floor', (900, 700, 4), 0, fl, c, 1, (0, 0, -92))
    for i in range(3): room.vase((-190+i*9, Y-14, Z+19), c, M_clear('gv', (.55,.72,.60) if i % 2 else (.75,.60,.35), 1.5), [(0,0),(3,0),(3.2,9),(1.1,13),(1.1,17-i)], 64)
    g2 = basil((-96, Y+3, Z+17), c, 7, 8, 13.); basil((-26, Y+3, Z+17), c, 9, 7, 9., True, .8)
    if trees: R['tree1'] = foliage(c, (-90, 760, 120), (900, 170, 420), 9000, 17., 3, 60, trunks=5); R['tree2'] = foliage(c, (-700, 170, 240), (150, 560, 300), 2400, 17., 5, 22, trunks=2, name='tree2'); rbox('lawn', (3000, 1500, 2), 0, Mat('lawn', base=(.07,.12,.03), rough=1.).m, c, 1, (-300, 1050, -120))
    if food: groceries(R, c)
    return R
def kettle(c, loc, enamel, brass):
    g = empty('kettle', c, loc); o = lathe('kt', fillet([(0,0),(9.6,0),(11,3),(10.4,9),(6.2,14.6),(4.2,15.2),(4.0,15.8),(0,16.6)], [0,.6,3,4,2,.4,.3,0], 9), enamel, 160, c); o.parent = g; k = lathe('kk', fillet([(0,16.4),(.7,16.5),(.6,17.4),(1.5,18.3),(1.4,19.2),(0,19.5)], .3, 5), brass, 32, c); k.parent = g; v, f, uv = tube(catmull([(-9.6,0,5.2),(-13.2,0,8),(-15.4,0,13.2),(-17.0,0,14.4)], 10), np.interp(np.linspace(0, 1, 31), [0,.3,1], [2.3,1.6,.95]), 20, up=(0,1,0)); s = mesh('spout', v, f, enamel, True, c); s.parent = g; v, f, uv = tube(catmull([(-7.4,0,12.5),(-8.2,0,20),(-3,0,25),(3,0,25),(8.2,0,20),(7.4,0,12.5)], 12), .62, 14, up=(0,1,0)); s = mesh('hoop', v, f, brass, True, c); s.parent = g; return g
def groceries(R, c):
    """What is on the table, near enough to touch."""
    R['board'] = board((25.5, 6.5, 0), c, (35, 22, 2.3), .13); R['vine'] = vine((24.5, 6.0, 2.3), c, 3, 5, 2.9, .10, 0); knife((14.5, -5.2, 2.32), c, .22).location = (20.5, -1.6, 2.3)
    tomato((13.0, 11.6, 2.3), 3.1, c, 71, (.18, .1, 1.), True, 0); tomato((50.5, -7.5, 0), 2.9, c, 72, (-.12, .3, 2.), True, 0)
    R['garlic'] = garlic((-11.6, 5.6, 0), c, 2, 2.75, (.10, .05, .6)); garlic((-17.8, 8.6, 0), c, 5, 2.5, (.42, .30, 2.2)); clove((-13.8, -.6, 0), c, 1, 2.7, (.2, 0, .5)); clove((-10.6, -2.2, 0), c, 2, 2.4, (-.3, .1, 2.4))
    R['basil'] = basil((-25.5, 17, 0), c, 2, 10, 13.); R['pasta'] = spaghetti((-24, -3.5, 0), c, -.42); R['oil'] = oil((3.5, 25, 0), c); salt((36.5, 22, 0), c); lemon((45.5, 9.5, 0), c, 3, 2.9, (.2, .1, .7)); leaf_on((4.2, 11.5, .35), c, (0, .10, 2.2), .9); leaf_on((-16.3, -8.8, .4), c, (.1, .12, .3), .8); room.mug((-42, 8, 0), c, room.M_ceramic('mugh', (.66,.61,.52), (.22,.15,.10), .22, .5), 4.2, 9., 2.6)
    tw = M_cloth('towel', (.70,.655,.565), .10, ((.13,.17,.24), .55, 6.)); R['towel'] = towel(c, (54, 3, 0), tw); crumbs(c, 420, (-46, 52, -20, 26), 1, (.012, .085), (.80,.72,.56)); crumbs(c, 46, (-28, -8, -8, 10), 5, (.10, .55), (.80,.76,.68), name='skinbits')
