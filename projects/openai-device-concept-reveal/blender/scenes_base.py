"""The film's eleven sets and every camera in them. Time t is always film seconds (cut.py), k = Blender frame.
A Scene acts once, without a break; its cameras are set up round it like on a real stage: shoot(name, t, k, cam)."""
from rig import *
from device import RING
import importlib
EVT = {}                                                            # exposure trims, stops
RAD = math.radians
def vw(lens, dist, az, el, tgt=(0, 0, 2.75), fstop=6., focus=None, sx=.5, sy=.5, roll=0.): return dict(lens=lens, dist=dist, az=az, el=el, tgt=tgt, fstop=fstop, focus=focus, sx=sx, sy=sy, roll=roll)
def dv(w, lens, az, el, sx=.5, sy=.5, fstop=6., focus=None, tgt=(0, 0, 2.75), roll=0.):
    """Dot is w of the picture wide and stands at (sx, sy) of it"""
    return vw(lens, 11*lens/36/w, az, el, tgt, fstop, focus, sx, sy, roll)
def V_(v): f = v['focus'] if v.get('focus') is not None else tuple(pol(v['az'], 4.25, 3.9)); return (v['az'], v['el'], v['dist'], *v['tgt'], v['lens'], v['fstop'], *f, v.get('sx', .5), v.get('sy', .5), v.get('roll', 0.))
def cues(*C, w=1.25, z=.62): return Acting([(t, *q) for t, *q in C], TAU*w, z)
def world_at(x, k):
    for n in bpy.context.scene.world.node_tree.nodes:
        if n.type == 'BACKGROUND':
            if 'w0' not in n: n['w0'] = n.inputs['Strength'].default_value
            n.inputs['Strength'].default_value = n['w0']*x; n.inputs['Strength'].keyframe_insert('default_value', frame=k)
def hide(o, h, k): o.hide_render = h; o.keyframe_insert('hide_render', frame=k)
class Scene:
    hand = .10; ev = .35
    def load(s, mod, cls, state):
        [sys.path.append(q) for q in (ROOT+'/sets', ROOT+'/sets', ROOT+'/sets') if q not in sys.path]; S = getattr(importlib.import_module(mod), cls)(state); s.S = S; s.ev = getattr(S, 'ev', .35); s.dot = S.dot; return S
    def cam(s, shot, t):
        """where a camera is: position, target, view vector"""
        v = tk(s.K[shot], t); d = getattr(s, 'mv_'+shot, None)
        if d: v = np.array(d(t, np.array(v, float)))
        az, el, D = v[:3]; tg = np.array(v[3:6]); lo = np.array(orbit(tg, az, el, D)); h = s.hand*D*.0016*(50/v[6]); return lo+h*np.array([math.sin(t*.9)+.5*math.sin(t*2.3+1), .4*math.sin(t*.7+2), .8*math.sin(t*1.1+.5)+.35*math.sin(t*2.9)]), tg, v
    def shoot(s, shot, t, k, cam):
        f = getattr(s, 'free_'+shot, None)
        if f: lo, tg, lens, fs, fo, roll, sx, sy = f(t)
        else: lo, tg, v = s.cam(shot, t); lens, fs, fo, sx, sy, roll = v[6], v[7], v[8:11], v[11], v[12], v[13]
        aim_at(cam, k, lo, tg, lens, fs, fo, roll, sx, sy, t, shot)
    def frame_of(s, shot, t):
        """origin, right, forward, up of a camera, for things that pass close to its lens"""
        lo, tg, v = s.cam(shot, t); f = tg-lo; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); return lo, r, f, np.cross(r, f)
    def shutter(s, t, shot): return .5
    def life(s, t, k, base=2.2, voice=2.4, body=None, up=0., **kw): ring(s.dot, k, t, base, voice, **kw); pose(s.dot, k, t, body or s.A, up=up)
def keys(*K): return [(t, V_(v)) for t, v in K]
OM = 235.                                                          # degrees a second at the middle of a hinge: nearly ten a frame
def hinge_shutter(t, T): return .5+.48*max(0., 1-abs(t-T)/.17)
# =================================================================== 1. the kitchen table, before and after the curtain
class Open(Scene):
    TH0 = -132.
    def __init__(s):
        s.load('set_table', 'Table', 'dawn'); s.ev = .30; s.sp = lamp_bulb((0, 0, 5), 0., (1., .74, .50), .10); lc = bpy.data.collections.new('eyeonly'); [lc.objects.link(o) for o in (s.dot.lens, s.dot.lens2, s.dot.bezel, s.dot.baffle, s.dot.lensring, s.dot.barrel)]
        # what the eye sees: a window whose curtains part. Two sashes, three panes high
        s.pane = []
        for sd in (-1, 1):
            for j in range(3): o = area('pane', (0, 0, 0), (0, 0, 3.2), (4., 4.), 0, (.86, .93, 1.)); o.data.shape = 'RECTANGLE'; o.light_linking.receiver_collection = lc; s.pane.append((o, sd, j))
        s.fillc = area('eyefill', (5.5, 7.5, 26), (0, 0, 3.2), (15, 15), 0, (.80, .88, 1.), shape='DISK'); s.fillc.light_linking.receiver_collection = lc
        s.A = cues((-1, 0, 0, -90), (10.35, .30, .03, -90), (11.62, 1.12, .17, 176), (12.9, .95, .10, 200), (13.3, 1.15, .05, 200), w=1.2, z=.60)
        ae = -97.; e = (0, 0, 2.62); r0 = (0, 0, 4.0); s.K = dict(
            hold=[],
            fall=keys((3.3, vw(65, 25, -80, 2.2, r0, 9., pol(-80, 4.4, 4.13), .5, .52)), (3.75, vw(65, 26.5, -82, 4.0, r0, 9., pol(-82, 4.4, 4.13), .5, .52)), (4.75, vw(58, 43, -91, 44., r0, 9., (0, 0, 4.13))), (5.5, vw(50, 47, ae, 88.6, r0, 9., (0, 0, 4.13))), (6.0, vw(50, 32, ae, 88.6, r0, 9., pol(ae, 4.4, 4.13))), (6.42, vw(50, 11, ae, 88.6, (0, 0, 3.), 9., e)), (6.95, vw(50, 4.3, ae, 88.4, e, 11., e)), (7.62, vw(50, 3.35, ae, 88.4, e, 11., e)), (8.05, vw(50, 3.28, ae, 88.4, e, 11., e)),
                (8.18, vw(50, 3.7, ae, 88., e, 11., e)), (8.64, vw(50, 21., ae, 60., (0, 0, 2.9), 9., (0, 0, 3.8))), (9.12, dv(.43, 50, -98, 31, .45, .50, 7.)), (9.9, dv(.41, 50, -97, 27, .43, .52, 7.)), (11.2, dv(.42, 50, -95.5, 26, .43, .52, 7.)), (12.2, dv(.44, 50, -94.5, 26, .43, .52, 7.))),
            lift=keys((11.3, dv(.44, 65, -80., 7., .60, .53, 5.)), (13.2, dv(.47, 65, -87., 7.5, .58, .53, 5.)), (14.2, dv(.47, 65, -88.5, 8., .58, .53, 5.))))
    def mv_lift(s, t, v): v[0] -= surge(t, 13.24, .51, OM); return v
    def shutter(s, t, shot): return hinge_shutter(t, 13.75) if t > 13 else .5
    def th(s, t): return min(360., tk([(.12, 0.), (1.95, 74.), (3.5, 172.), (4.9, 262.), (6.0, 360.), (6.4, 400.)], t))
    def free_cross(s, t):
        """parked a finger's width in front of the shoulder; the light does the travelling"""
        x = tk([(0, .25), (2.2, -.25)], t); return np.array([x*.8, -10.9, 5.55]), np.array([x, -4.35, 4.12]), 50., 11., np.array([x, -4.55, 4.13]), 0., .5, .56
    def free_bend(s, t):
        """round the shoulder, looking back at what is coming"""
        q = tk([(1.9, 0.), (3.7, 1.)], t); c = RAD(0+30*q); lo = np.array([6.35*math.cos(c), 6.35*math.sin(c), 5.35]); return lo, pol(-34+26*q, 4.3, 4.1), 30., 9., pol(-34+40*q, 4.4, 4.13), 0., .5, .52
    def free_eclipse(s, t):
        q = tk([(3.3, 0.), (5.2, 1.)], t); az = RAD(-84-8*q); d = 26-1.5*q; return np.array([d*math.cos(az), d*math.sin(az), 5.0]), np.array([0, 0, 3.6]), 65., 8., np.array([4.3*math.cos(az), 4.3*math.sin(az), 4.]), 0., .5, .47
    def act(s, t, k):
        a = s.TH0+s.th(t); o = .455*ss5(8.95, 9.42, t)+.50*ss5(9.45, 10.75, t); sf = ss(.02, .55, o)*.92; s.S.curtain_at(o, k, soft=sf); world_at(.03+.97*sf, k); s.o = o
        end = 1-ss(5.96, 6.10, t); fl = 3.4*math.exp(-max(0, t-6.0)*2.8)*(t >= 6.0); ln = RAD(s.th(t))*1.004; lv = tk([(0, 1.7), (6.0, 2.1), (6.18, 4.6), (6.6, 4.6), (7.2, 1.4), (8.1, 2.6), (8.7, 2.3), (9.3, 1.6), (10.2, 2.4), (11.6, 2.2), (11.75, 2.6), (13.7, 2.3)], t)
        ring(s.dot, k, t, lv+fl, 2.6, draw_th=RAD(s.TH0), draw_len=ln if t < 6.0 else 7., head_a=8.*end, dot_a=17.*end, dot_th=(RAD(a)+math.pi) % TAU-math.pi, dot_w=.032)
        p = pol(a, RING[0]+.50, RING[1]+.55); s.sp.location = p; key(s.sp, 'location', k); energy(s.sp, (8.2+14.*ss(3.50, 3.56, t)*(1-ss(4.4, 5.2, t)))*end, k); eye(s.dot, k, .02+.70*eio(clamp((t-6.26)/.80), 1.5))
        # in the glass: shut, a slit, then the first tug
        w = tk([(6.2, .05), (7.1, .07), (7.6, .19), (8.1, .22), (8.6, .30)], t); on = ss(6.18, 6.55, t)*(1-ss(8.35, 8.75, t)); off = np.array([.5, 1.1])
        for ob, sd, j in s.pane: wd = max(.10, 5.4*w); ob.data.size = wd; ob.data.size_y = 5.0; ob.data.keyframe_insert('size', frame=k); ob.location = (off[0]+sd*(.10+wd/2), off[1]+(j-1)*5.4, 30.); ob.rotation_mode = 'XYZ'; ob.rotation_euler = (0, 0, 0); key(ob, 'location', k); energy(ob, 1500.*on*wd/5.4, k)
        energy(s.fillc, 120.*on, k); pose(s.dot, k, t, s.A, breathe=ss(10.5, 11.5, t))
# =================================================================== 2. the counter
class Counter1(Scene):
    def __init__(s):
        s.load('set_counter', 'Counter', 'butter'); C = importlib.import_module('set_counter'); s.S.hits = (14.0,); s.A = cues((13., 1.15, .05, 205), (13.93, .10, .02, 240), (14.35, .75, .10, 185), (15.0, .9, .13, 170), (15.95, 1.0, .10, -80), (16.25, .72, .06, -80), (16.6, .95, .08, -75), w=1.9, z=.46)
        g, mp = C.milk_cup(s.S.c, (-10.8, -1.2, 0)); [setattr(o, 'hide_render', True) for o in mp if o.name.startswith(('milkb', 'bub'))]; s.S.splat.scale = (1e-3,)*3; s.S.kick.ob.hide_render = True
        lm, lp, _ = C.lemon_half(s.S.c, (-5.25, -7.7), -104, 47, 2.42)
        s.mouth = np.array(s.S.box.mouth); T = (-7.6, 0, 6.4); s.K = dict(
            land=keys((13.4, dv(.47, 65, -96., 8., .58, .53, 5.)), (13.75, dv(.47, 65, -96., 8., .58, .53, 5.)), (14.35, dv(.41, 65, -98., 14.5, .61, .59, 6.3)), (15.2, dv(.39, 65, -101., 15.5, .62, .60, 6.3))),
            carton=keys((14.8, vw(85, 62, -86, 5.5, T, 4., (-10.8, -4., 6.))), (16.2, vw(85, 59, -90, 5.5, T, 4., (-10.8, -4., 6.)))),
            answer=keys((15.9, dv(.60, 85, -78, 33, .41, .47, 7.)), (17.4, dv(.66, 85, -82, 33, .41, .47, 7.))))
    def shutter(s, t, shot): return hinge_shutter(t, 13.75)
    def mv_land(s, t, v): v[0] += brake(t, 13.75, .46, OM); v[0] += OM*max(0., 13.75-t); return v
    def act(s, t, k):
        s.S.at(t, k); q = Quaternion((0, 0, 1), RAD(200)) @ Quaternion((0, 1, 0), RAD(143)+.05*math.sin(t*3)); jerk = -1.5*(math.exp(-((t-15.07)/.045)**2)+math.exp(-((t-15.30)/.045)**2))+.10*math.sin(t*23)*.4; at = np.array([-10.6, -1.2, 9.6+jerk+3.*(1-ss(14.7, 14.98, t))+4.*ss(15.86, 16.05, t)]); m = np.array(q @ Vector(s.mouth)); o = s.S.carton; o.rotation_mode = 'QUATERNION'; o.location = at-m; o.rotation_quaternion = q; key(o, 'location', k); key(o, 'rotation_quaternion', k); hide(o, not 14.8 < t < 16.1, k)
        g = ss(15.32, 15.56, t); d = max(0., t-15.57); z = 9.35-.22*g-490*d*d; l = s.S.last; l.location = (-10.62, -1.2, z if t > 15.32 and z > .75 else -30.); l.scale = (.5+.7*g, .5+.7*g, (.5+.7*g)*(1.25 if d == 0 else 1.05)); key(l, 'location', k); key(l, 'scale', k)
        s.life(t, k, 2.3+.5*ss(14.2, 14.5, t)*(1-ss(15.8, 16., t))); eye(s.dot, k, .85*ss5(15.75, 15.95, t))
class Counter2(Scene):
    def __init__(s):
        s.load('set_counter', 'Counter', 'butter2'); s.S.hits = (-3.,); s.A = cues((16, .7, .09, 195), (18.2, .85, .10, 250), w=1.3); b = bpy.data.objects; s.milk = next(o for o in b if o.name.startswith('milkb')); s.bub = [o for o in b if o.name.startswith('bub')]; s.b0 = [tuple(o.location) for o in s.bub]; C = importlib.import_module('set_counter')
        r = np.random.default_rng(4); z = np.linspace(0, 30, 120); P = np.stack([.05*np.sin(z*.9)+.03*np.sin(z*2.3+1), .05*np.sin(z*.8+2), z], -1); w = np.interp(z, [0, 1.2, 6, 30], [.42, .30, .27, .33])*(1+.05*np.sin(z*3.1)); q = tube(P, w, 24); s.str = mesh('stream', q[0], q[1], s.milk.data.materials[0], True); s.str.parent = s.milk.parent
        T = (-9.0, 0, 3.4); f = (-10.8, -4.2, 4.); v0 = s.S.views; W = lambda n, **k: {**v0[n], 'sx': .5, 'sy': .5, **k}; top = lambda d, az, el, sx=.5: vw(60, d, az, el, (-5.4, -.2, 3.2), 9., (-9., -3., 4.6), sx, .5); s.K = dict(
            pour=keys((17.0, vw(85, 40, -84, 7., (-8.6, 0, 2.9), 4., f)), (17.85, vw(85, 36.5, -87, 8., (-8.8, 0, 4.0), 4., f)), (18.36, vw(85, 35.5, -88.5, 8.5, (-8.8, 0, 4.1), 4., f)), (18.62, W('whip', az=-60, el=18)), (18.78, W('wipe', el=9)), (18.93, W('wipe', az=-14, el=5.)), (19.3, W('wipe', az=-4, el=5.))))
        # lemon juice: three slow, heavy drops, and the rings they leave on the milk
        t_ = s.milk.data.materials[0].node_tree; b_ = next(n for n in t_.nodes if n.type == 'BSDF_PRINCIPLED'); m = Mat.__new__(Mat); m.m, m.t, m.b = s.milk.data.materials[0], t_, b_; old = b_.inputs['Normal'].links[0].from_socket if b_.inputs['Normal'].links else None; o = sep(m, m.coord('Object')); rr = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', o[0], o[0]), m.math('MULTIPLY', o[1], o[1]))); s.rp = []
        def val(d): q = t_.nodes.new('ShaderNodeValue'); q.outputs[0].default_value = d; return q.outputs[0]
        ph, am = val(0.), val(0.); s.rp = (ph, am); h = m.math('MULTIPLY', m.math('SINE', m.math('SUBTRACT', m.math('MULTIPLY', rr, 6.5), ph)), m.math('MULTIPLY', am, m.math('EXPONENT', m.math('MULTIPLY', rr, -.55)))); n = m.n('ShaderNodeBump', {'Strength': 1., 'Distance': .09, 'Height': h}); (t_.links.new(old, n.inputs['Normal']) if old else None); t_.links.new(n.outputs[0], b_.inputs['Normal'])
        for d_, _ in s.S.drops: d_.hide_render = True
        s.dr = [d_ for d_, _ in s.S.drops[:3]]; jm = Mat('juice8', base=(.96, .84, .30), trans=.55, rough=.04, ior=1.34, sss=.3).m; [(setattr(d_, 'hide_render', False), d_.data.materials.clear(), d_.data.materials.append(jm)) for d_ in s.dr]
    def act(s, t, k):
        s.S.at(t, k)
        for d_, T_ in zip(s.dr, cut.LEMON): q = T_-t; d_.location = (-10.75, -1.35, 4.55+21*max(0, q)+70*max(0, q)**2 if -.02 < q < .5 else -30.); d_.scale = (1.9, 1.9, 2.3); key(d_, 'location', k)
        am = sum(math.exp(-(t-T_)*5.)*(t >= T_) for T_ in cut.LEMON); s.rp[0].default_value = 46.*(t-17.); s.rp[1].default_value = min(1.4, am); [q.keyframe_insert('default_value', frame=k) for q in s.rp]
        L = clamp((t-17.27)/.45); f = .06+.94*L**1.05; s.milk.scale = (1, 1, f); s.milk.location = (0, 0, .55*(1-f)); key(s.milk, 'scale', k); key(s.milk, 'location', k)
        for o, b in zip(s.bub, s.b0): o.location = (b[0], b[1], .55*(1-f)+b[2]*f); key(o, 'location', k)
        up = clamp((t-17.70)/.09); s.str.location = (.55, .25, .5+5.6*f+34*up); s.str.rotation_euler = (0, 0, t*9.); s.str.scale = (1, 1, 1); key(s.str, 'location', k); key(s.str, 'rotation_euler', k); hide(s.str, not 17.0 < t < 17.79, k)
        s.life(t, k, 2.2); eye(s.dot, k, .85)
# =================================================================== 3. the hall
class Hall(Scene):
    T = 18.90
    def __init__(s):
        H = importlib.import_module('set_hall') if 'set_hall' in sys.modules else None
        [sys.path.append(q) for q in (ROOT+'/sets',) if q not in sys.path]; H = importlib.import_module('set_hall'); H.T_STOP, H.T_GO, H.V0, H.BRAKE, H.GO = cut.STOP-s.T, 23.86-s.T, 150., .20, .34
        H.SUNNY = [(-60., 66.), (62., 70.), (186., 70.), (310., 66.), (432., 60.), (600., 66.), (704., 58.), (810., 56.)]; s.six = (20.34, 21.99); s.H = H; s.load('set_hall', 'Hall', 'ride'); s.S.sun.data.angle = .070; s.S.sun.data.energy *= .95; [setattr(o.data, 'energy', o.data.energy*1.5) for o in bpy.data.objects if o.type == 'LIGHT' and o is not s.S.sun and o.name.startswith('wglow')]; [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith('mun') and o.dimensions.z > 100 and min(abs((o.bound_box[0][0]+o.bound_box[6][0])/2+o.location.x-c) for c in (-60., 62., 186., 310., 432.)) < 3]; s.e0 = s.S.sun.data.energy*.86; s.side0 = s.S.side.data.energy; s.lp = lamp_bulb((0, 0, 6), 0., (1., .74, .50), .10); s.lp.parent = s.S.carry
        s.hand = 0.; f = (-.8, -4.6, 3.6); s.K = dict(
            ride=keys((18.7, vw(50, 31, -100, 19, (0, 0, 3.), 4.5, f, .5, .30)), (18.9, vw(50, 31, -100, 19, (0, 0, 3.), 4.5, f, .5, .34)), (19.25, vw(50, 34, -100, 19, (0, 0, 3.), 4.5, f, .58, .50)), (20.5, vw(50, 36, -99, 19, (0, 0, 3.), 4.5, f, .62, .53))),
            six=keys((20.2, dv(.55, 85, -103, 47, .50, .41, 9., pol(-101, 4.4, 4.1), (0, 0, 3.4))), (22.1, dv(.60, 85, -99, 43, .50, .405, 9., pol(-99, 4.4, 4.1), (0, 0, 3.4)))),
            stop=keys((21.9, vw(50, 43, -99, 17, (0, 0, 3.), 5., f, .32, .57)), (23.8, vw(50, 41, -98, 17, (0, 0, 3.), 5., f, .33, .57)), (24.9, vw(50, 40, -97, 17, (0, 0, 3.), 5., f, .40, .57)), (25.3, vw(50, 40, -97, 17, (0, 0, 3.), 5., f, .40, .57))))
        m = Mat('jambnear', base=(.10, .058, .034), rough=.5); o = m.coord('Object'); m.to('base', m.mix(m.noise(m.mapping(o, (3, 3, .2)), .8, 5, .6), (.13, .075, .042), (.055, .03, .018))); s.jm = m.m; s.jamb = rbox('jambnear', (15., 4., 160.), .8, s.jm, None, 3, (0, 0, 0))
    def mv_all(s, t, v): dx, dz, ro = s.mo(t); v[3] += .62*dx; v[5] += .55*dz; v[13] += .5*ro; return v
    mv_ride = mv_stop = mv_all
    def mv_six(s, t, v): dx, dz, ro = s.mo(t); v[3] += .85*dx; v[5] += .80*dz; return v
    def mo(s, t): return s.S.bounce_at(t-s.T, s.H.walk(t-s.T)[1])
    def act(s, t, k):
        s.S.show(t-s.T, k); lo, r, f, u = s.frame_of('stop', min(t, 25.3)); x = lambda q: s.H.walk(q-s.T)[0]; s.jamb.location = np.array(lo)+f*11.+r*(.6-(x(t)-x(24.90))); s.jamb.rotation_euler = (0, 0, RAD(-7)); key(s.jamb, 'location', k); hide(s.jamb, t < 24.0, k)
        run = tk([(20.42, 0.), (20.62, .03), (21.36, .93), (21.46, 1.)], t); az = 80.; a = az-180.*run; six = 20.3 < t < 22.0; hot = ss(20.38, 20.5, t)*(1-ss(21.95, 22.3, t)); ping = 1.3*math.exp(-max(0, t-21.46)*4.)*(t >= 21.46)
        ring(s.dot, k, t, 2.2+.4*ss(19.0, 19.3, t)*(1-ss(20., 20.2, t))-1.75*hot, 2.6*(1-.85*hot), dot_a=(38.+16*ping)*hot, dot_th=(RAD(a)+math.pi) % TAU-math.pi, dot_w=.11+.05*ping, head_a=0.); eye(s.dot, k, 0); sh = s.six[0] < t < s.six[1]; energy(s.S.sun, s.e0*(.0 if sh else 1.), k); energy(s.S.side, s.side0*(.16 if sh else 1.), k); s.lp.location = tuple(pol(a, RING[0]+.35, RING[1]+1.0)); key(s.lp, 'location', k); energy(s.lp, (75.+60*ping)*hot*sh, k)
# =================================================================== 4. the label
class Laundry(Scene):
    def __init__(s):
        s.load('set_laundry', 'Laundry', 'morning_care'); s.A = cues((24.2, .8, .04, -90), (24.96, .05, .02, -90), (25.35, .55, .05, -90), (25.7, .75, .08, 200), (26.38, 1.10, .20, 192), (28.2, .7, .08, 200), w=1.75, z=.48); s.sh = s.S.shirt.copy(); s.sh.name = 'shirtwipe'; [c_.objects.link(s.sh) for c_ in s.S.shirt.users_collection]; s.sh.modifiers['play'].eval_frame = 0; s.S.shirt_at(1.5)
        L = np.array([-12.6, -3.4, 7.6]); s.L = L; A, D_, w_, h_ = s.S.label_at; D_ = np.array(D_)/np.linalg.norm(D_); O = np.array([.66, -.46, .60]); O -= D_*(O@D_); O /= np.linalg.norm(O); s.ax = Vector(tuple(np.cross(D_, O))); s.lab = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(('label', 'lab', 'tag2', 'care', 'thr'))]; print('LABEL', [o.name for o in s.lab], flush=True); s.piv = empty('labpiv', None, tuple(A)); s.piv.rotation_mode = 'QUATERNION'; bpy.context.view_layer.update(); [(setattr(o, 'parent', s.piv), setattr(o, 'matrix_parent_inverse', s.piv.matrix_world.inverted())) for o in s.lab]; s.piv.location = tuple(A+O*.42); s.K = dict(
            bench=keys((24.7, dv(.205, 50, -121, 15, .72, .56, 3.2)), (26.7, dv(.225, 50, -118, 14.5, .72, .56, 3.2))),
            eye=keys((26.3, vw(100, 19.5, -84, 50, (0, 0, 3.5), 9., (0, 0, 3.2), .53, .50)), (27.3, vw(100, 17.5, -86, 50, (0, 0, 3.5), 9., (0, 0, 3.2), .53, .50))),
            label=keys((27.0, vw(70, 33, -72, 31, tuple(L), 1.1, (3., -4.5, 4.), .42, .47)), (27.30, vw(70, 32.4, -72.5, 31, tuple(L), 1.1, (3., -4.5, 4.), .42, .47)), (27.70, vw(70, 31.0, -73, 31, tuple(L), 1.4, tuple(L), .42, .47)), (29.6, vw(70, 27., -75, 31, tuple(L), 1.8, tuple(L), .42, .47))))
        m = Mat('jambnear', base=(.10, .058, .034), rough=.5); o = m.coord('Object'); m.to('base', m.mix(m.noise(m.mapping(o, (3, 3, .2)), .8, 5, .6), (.13, .075, .042), (.055, .03, .018))); s.jamb = rbox('jambnear', (15., 4., 160.), .8, m.m, None, 3, (0, 0, 0)); s.o1 = np.array(orbit((-1.5, 0, 4.6), -90, 30, 60.)); f = np.array((-1.5, 0, 4.6))-s.o1; f /= np.linalg.norm(f); r = np.array([1., 0, 0]); u = np.cross(r, f); s.M1 = Matrix((r, u, -f)).transposed()
    def mv_bench(s, t, v): x = brake(t, 24.9, .55, 95.)+95.*max(0, 24.9-t); v[3] += -x; v[8] += -x; return v
    def act(s, t, k):
        lo, r, f, u = s.frame_of('bench', max(24.4, min(t, 26.))); s.jamb.location = np.array(lo)+f*11.-r*((t-24.90)*150.-.6); s.jamb.rotation_euler = (0, 0, RAD(-7)); key(s.jamb, 'location', k); hide(s.jamb, t > 25.6, k)
        u = t-27.16; fo = 1-ss5(0., .36, u); s.piv.rotation_quaternion = Quaternion(s.ax, RAD(112)*max(0., fo)); key(s.piv, 'rotation_quaternion', k); [hide(o, t < 27.1, k) for o in s.lab]
        s.life(t, k, 2.3); eye(s.dot, k, .12+.80*ss5(26.55, 26.80, t))
        lo, r, f, u = s.frame_of('label', t); M2 = Matrix((r, u, -f)).transposed(); R = M2 @ s.M1.transposed(); h = tk([(28.02, -105.), (28.48, -70.), (28.80, -55.), (29.11, -30.)], t); off = np.array(R @ Vector(tuple(np.array([0, 1.5, h])-s.o1)))+lo; s.sh.rotation_mode = 'QUATERNION'; s.sh.rotation_quaternion = R.to_quaternion(); s.sh.location = off; key(s.sh, 'location', k); key(s.sh, 'rotation_quaternion', k); hide(s.sh, t < 27.9, k); m = s.sh.modifiers['play']; m.eval_frame = 3.*ss(28.16, 28.96, t); m.keyframe_insert('eval_frame', frame=k)
# =================================================================== 5. the living room floor
def screw_drop(ob, t, T, at, yaw, k, h0=16.):
    """a screw let go above the picture: falls, hits the boards at T, hops twice, lies still"""
    g = 981.; u = t-T; H = (1.5, .42, .10); zr = .47; x, y = at; roll = 0.
    if u < 0: z = min(zr+.5*g*u*u+abs(u)*6, h0+8); a = 1.1+u*9; ti = -1.05+u*7
    else:
        z = zr; q = u; a = .25*math.exp(-u*9); ti = 0.; lift = 0.
        for i, h in enumerate(H):
            d = 2*math.sqrt(2*h/g)
            if q < d: z = zr+q*(d-q)*g/2; ti = (-.30, .20, -.08)[i]*math.sin(math.pi*q/d); break
            q -= d
        a = 1.1*math.exp(-u*11)
    ob.location = (x+(.0 if u < 0 else -.9*math.exp(-u*10)), y, z); ob.rotation_quaternion = Quaternion((0, 0, 1), yaw+a) @ Quaternion((0, 1, 0), ti); hide(ob, t < T-.17, k); key(ob, 'location', k); key(ob, 'rotation_quaternion', k)
class Floor(Scene):
    def __init__(s):
        s.load('set_living', 'Living', 'wrong2'); L = importlib.import_module('set_living'); s.A = cues((28, .5, .05, -60), (30.35, 1.05, .235, 88), (31.35, .9, .17, 80), (32.9, .8, .08, -40), (34.52, .95, .19, 170), (34.74, .95, .19, -10), (34.96, .95, .16, 170), (35.18, .85, .08, -80), (36.9, .8, .06, -90), (37.24, 1.12, .03, -90), w=2.1, z=.55)
        s.scr = [];
        for i in range(4): o = L.confirmat()[0] if i == 0 else s.scr[0].copy(); (link(o) if i else None); o.rotation_mode = 'QUATERNION'; s.scr.append(o)
        s.at_ = [((-5.6, -9.6), .5), ((-1.2, -11.0), 2.5), ((3.6, -10.0), 3.6), ((1.2, -7.4), 5.6)]; E = L.MID; f = (0, -4.2, 3.9); s.K = dict(
            room=keys((28.6, vw(32, 74, -80, 5., (0, 0, 3.), 9., f, .27, .60)), (29.0, vw(32, 74, -80.5, 6., (0, 0, 3.), 9., f, .27, .67)), (29.4, vw(32, 73, -81.5, 8., (0, 0, 3.), 9., f, .27, .76)), (30.6, vw(32, 70, -85, 8., (0, 0, 3.), 9., f, .27, .77))),
            almost=keys((30.1, dv(.47, 85, -49, 6., .36, .52, 5.)), (31.6, dv(.51, 85, -53, 6., .36, .52, 5.))),
            edge=keys((31.1, vw(85, 62, -84, 3., (-19., 66., 9.), 5., (-20., 66., 9.))), (31.40, vw(85, 61, -85, 3., (-19., 66., 12.), 5., (-20., 66., 14.))), (32.0, vw(85, 57, -87, 2., (-19.5, 66., E-.4), 5., (-22., 66., E))), (33.0, vw(85, 53, -89, 1.5, (-20.5, 66., E-.4), 5., (-22., 66., E)))),
            mess=keys((32.5, vw(35, 92, -96, 80, (5., 10., 0.), 11., (0, 0, 4.), .5, .5, .06)), (34.6, vw(35, 100, -88, 80, (5., 10., 0.), 11., (0, 0, 4.), .5, .5, -.03))),
            nod=keys((34.2, dv(.55, 85, -108, 22, .60, .47, 6.)), (35.8, dv(.62, 85, -103, 21, .60, .47, 6.))),
            screws=keys((35.3, dv(.45, 65, -82, 5.5, .50, .46, 6., (0, -9.5, .6))), (36.9, dv(.49, 65, -87, 6.3, .50, .46, 6., (0, -8., 1.2))), (37.3, dv(.50, 65, -88, 6.5, .50, .46, 6., (0, -4.4, 3.))), (38.2, dv(.50, 65, -88, 6.5, .50, .46, 6., (0, -4.4, 3.)))))
    def mv_screws(s, t, v): v[0] -= surge(t, 37.28, .47, OM*.85); return v
    def shutter(s, t, shot): return hinge_shutter(t, 37.75) if t > 37 else .5
    def act(s, t, k):
        s.S.card_curl(t-32.95, k); s.life(t, k, 1.9+.4*ss(29.2, 29.5, t)*(1-ss(30.3, 30.6, t))); eye(s.dot, k, .85*ss5(30.35, 30.6, t))
        for o, T, (p, y) in zip(s.scr, cut.SCREWS, s.at_): screw_drop(o, t, T, p, y, k)
# =================================================================== 6. the shelf, the right way round
# =================================================================== 7. the piano
PN = json.load(open(ROOT+'/out/piano_notes.json')) if os.path.exists(ROOT+'/out/piano_notes.json') else dict(notes=[], wrong=43.)
def played():
    E = []; N = sorted(PN['notes'])
    for t, m in N:
        d = (1.55 if abs(t-PN['wrong']) < .1 else .85) if m >= 69 and t < cut.LIFT-.1 else 1.0 if m < 50 else .42 if t < cut.LIFT-.1 else .55; nx = min([q for q, n in N if n == m and q > t+.05], default=1e9); E.append((t, m, min(d, nx-t-.07), .85 if m >= 69 else .55))
    return E
class Piano(Scene):
    def __init__(s):
        [sys.path.append(q) for q in (ROOT+'/sets', ROOT+'/sets') if q not in sys.path]; s.D = D = importlib.import_module('piano_dims'); IN, CA = importlib.import_module('piano_inside'), importlib.import_module('piano_case'); s.ev = .30
        s.pa = IN.Action(); s.pa.build(fibres=float(os.environ.get('WOOL', 0))); s.case = CA.Case(); s.case.build(); s.pa.sunlight(s.case.sun); s.CA = CA; s.dot = dot('stone', lift=.40, lean=RAD(6), toward=-90., level=2.); s.S = s; fr = lambda t: round(t*24)+200; ev = played(); s.pa.strike(ev, 24, fr); s.case.press(sorted(ev), 24, fr)
        l = bpy.data.lights.new('pool', 'SPOT'); l.spot_size = RAD(5.2); l.spot_blend = .9; l.shadow_soft_size = .8; l.color = (1., .80, .52); s.pool = link(bpy.data.objects.new('pool', l)); s.pool.visible_glossy = False; s.pool.rotation_mode = 'QUATERNION'
        s.A = cues((39, .30, .03, -90), (44.2, .60, .09, -90), (45.95, 1.0, .20, -91), (49.9, .85, .13, -88), (52.7, .7, .10, -90), (54.0, .95, .05, -90), (54.62, 1.1, .17, -90), (55.3, .7, .08, -90), (59.98, .95, .10, -70), (60.5, .7, .10, 200), (61.0, .8, .12, -20), (61.5, .7, .10, 200), (63.0, .95, .13, -110), (64.0, .30, .03, -90), (64.6, .6, .04, -90), w=1.35, z=.58)
        n = s.note; H = lambda m, d, az, z=-.5, f=22., el=47., roll=0., fo=None: vw(50, d, az, el, n(m, z), f, n(round(m) if fo is None else fo), .5, .5, roll); near = (0., -4.2, 3.9); SP = [np.array(CA.SHEET_POINT(i)) for i in range(4)]; sn = SP[3]; k0 = (D.KX(72), -40.5, D.KEY_Z); k1 = (D.KX(73), -36.5, D.KEY_Z+1.1); pg = lambda p, d, sx=.48, f=3.2: vw(70, d, -96, 18, tuple(p), f, tuple(p), sx, .43)
        s.SP = SP; pair = lambda d, roll=0.: vw(50, d, -88, 47, (0., D.YS-2.2, D.ZH-.6), 20., (0., D.YS-2.2, D.ZH-.4), .515, .52, roll)
        s.K = dict(
            first=keys((39.4, H(78, 16.6, -96)), (40.05, H(78, 16.6, -96)), (41.2, H(77.4, 16.0, -95, fo=78))),
            where=keys((40.7, vw(42, 78, -70, 46, (0., -7.0, -3.2), 9., (0., -8., -4.))), (42.7, vw(42, 71, -80, 47, (0., -7.0, -3.2), 9., (0., -8., -4.)))),
            wrong=keys((42.3, pair(15.5, .05)), (42.95, pair(13.4, .05)), (44.4, pair(12.9, .05))),
            ask=keys((43.9, dv(.47, 75, -70, 10.5, .60, .51, 5.6)), (46.2, dv(.51, 75, -75, 10.5, .60, .51, 5.6))),
            peek=[],
            page=keys((47.1, pg(SP[1], 20.5, .5)), (47.34, pg(SP[1], 20., .5)), (47.66, pg((SP[1]+sn)/2, 18.4, .5)), (49.2, pg((SP[1]+sn)/2+np.array([.3, 0, 0]), 17.4, .5)), (50.1, pg(sn, 14.5))),
            white=keys((49.6, vw(58, 25, -92, 44, (D.KX(72)-.3, -43.2, D.KEY_Z), 9., k0, .48, .48)), (51.6, vw(58, 23, -89, 44, (D.KX(72)+.6, -42.6, D.KEY_Z), 9., k0, .48, .48))),
            black=keys((51.1, vw(75, 21, -80, 30, (D.KX(73), -38.4, D.KEY_Z+.9), 5., k1, .53, .46)), (53.2, vw(75, 18.4, -84, 30, (D.KX(73), -38.4, D.KEY_Z+.9), 5., k1, .53, .46))),
            this=keys((52.8, vw(85, 21.5, -58, 17, (D.KX(73)-.2, -38.0, D.KEY_Z+.5), 4., k1, .50, .47)), (54.8, vw(85, 19., -63, 17, (D.KX(73)-.2, -38.0, D.KEY_Z+.5), 4., k1, .50, .47))),
            above=keys((58.0, vw(42, 66, -98, 43, (0., -6.0, -2.4), 9., (0., -5., 0.))), (59.5, vw(42, 56, -94, 42, (0., -5.6, -1.8), 9., (0., -5., 0.)))),
            key=keys((59.0, vw(75, 21, -108, 27, (D.KX(73)+.2, -38.2, D.KEY_Z+.5), 4.5, k1, .50, .47)), (60.2, vw(75, 19.5, -104, 27, (D.KX(73)+.2, -38.2, D.KEY_Z+.5), 4.5, k1, .50, .47))),
            yes=keys((54.3, dv(.58, 65, -98, 36, .43, .45, 7.)), (56.0, dv(.66, 65, -93, 34, .43, .45, 7.)), (56.8, dv(.66, 65, -92, 34, .43, .45, 7.))),
            tune=keys((56.3, H(77.6, 17.4, -96, fo=78)), (56.6, H(77.6, 16.2, -96, fo=78)), (57.5, H(76, 15.6, -94)), (58.5, H(74.2, 15.2, -91, fo=74)), (59.5, H(73, 14.2, -88)), (60.3, H(72.8, 13.8, -87, fo=73))),
            sway=keys((59.7, dv(.42, 65, -62, 17, .62, .49, 5.)), (61.8, dv(.45, 65, -67, 17, .62, .49, 5.))),
            row=[], lift=[])
    def note(s, m, z=0.): return (s.D.X(m), s.D.YS-2.2, s.D.ZH+z)
    def mv_first(s, t, v): d = brake(t, 39.75, .30, 58.)+58.*max(0., 39.75-t); v[3] -= d; v[8] -= d; return v
    def mv_yes(s, t, v): d = surge(t, 56.02, .46, 60.); v[4] -= .35*d; v[5] -= .9*d; v[2] -= .3*d; v[9] -= .3*d; return v
    def free_peek(s, t):
        """the player's side, a little below: Dot looks over the edge at her"""
        q = tk([(45.7, 0.), (47.6, 1.)], t); return np.array([-19.+2.*q, -57.+4*q, -6.5+1.2*q]), np.array([.0, 0, 3.4]), 66., 4., np.array([0, -4.3, 3.9]), 0., .56, .44
    def free_row(s, t):
        q = tk([(61.2, 0.), (63.2, 1.)], t); return np.array([27.-6*q, -21.5, 4.6]), np.array([4.-6*q, -9.5, -7.8]), 34., 8., np.array([10.-6*q, -11.2, -14.6]), 0., .5, .5
    LP = [(62.7, (-8., -45., 22.), (0., -5., -.6), 50, (0, -4.2, 3.9), 0.), (64.15, (-11., -42.5, 20.), (0., -5., -.4), 50, (0, -4.2, 3.9), 0.), (64.5, (-13., -39., 16.), (-1., -6., -2.), 47, (0, -4.2, 3.9), 0.), (65.0, (-16., -29., 3.), (-4., -10.5, -12.), 34, (-6., -11., -14.), .05), (65.6, (-8., -24., -1.6), (6., -10.5, -13.5), 28, (0., -11., -14.5), .10), (66.5, (14., -23., -.8), (26., -10., -13.5), 28, (20., -11., -14.5), .06), (67.1, (24., -28., 8.), (12., -5., -4.), 32, (4., -4., 3.), .0), (67.9, (17., -31., 38.), (1.5, -1., 2.), 40, (0, 0, 4.), 0.), (68.9, (1.4, -6.5, 76.), (0., 0., 3.4), 45, (0, 0, 4.1), 0.), (69.8, (.9, -4.9, 81.5), (0., 0., 3.4), 45, (0, 0, 4.1), 0.), (70.6, (.9, -4.9, 82.), (0., 0., 3.4), 45, (0, 0, 4.1), 0.)]
    def free_lift(s, t): v = tk([(q[0], (*q[1], *q[2], q[3], *q[4], q[5])) for q in s.LP], t); return v[:3], v[3:6], float(v[6]), 9., v[7:10], float(v[10]), .5, .5
    def shutter(s, t, shot): return .5+.45*(1-ss(39.85, 40.0, t))
    def act(s, t, k):
        sh = next((q for q, a, b in cut.shots('piano') if a <= round(t*24) < b), 'first' if t < 41 else 'lift'); mac = 1. if sh in ('first', 'wrong', 'tune', 'row') else (ss(64.7, 65.1, t)*(1-ss(66.6, 67.1, t))*.6 if sh == 'lift' else 0.); g = 1-ss(66.9, 68.7, t)
        m = tk([(40., 78.), (41.5, 77.), (42.4, 72.5), (54.6, 72.5), (56.4, 77.6), (57.5, 76.), (58.5, 74.2), (59.5, 73.), (61.5, 74.), (64.6, 70.), (66.5, 86.)], t)
        kd = 1.-.55*(sh in ('white', 'black', 'this', 'key')); z = 1-ss(68.3, 69.25, t)
        s.case.sun_to(g*kd, k); s.case.inner_to((.25+.75*g)*(1-.8*mac)*z, k); s.pa.light(m, .85*mac*g, (.15+.85*g)*z, (.5+.5*mac)*(.2+.8*g)*z, k)
        if z < 1 or t > 68.:
            for o, *_ in s.case.fill: o.data.energy *= max(z, 1e-4); o.data.keyframe_insert('energy', frame=k)
            for o, _ in s.case.sheen: o.data.energy *= max(z, 1e-4); o.data.keyframe_insert('energy', frame=k)
            em = next(n for n in s.case.sky.node_tree.nodes if n.type == 'EMISSION'); em.inputs[1].default_value *= z; em.inputs[1].keyframe_insert('default_value', frame=k)
        q = tk([(50.3, 0.), (51.3, .75), (51.75, 1.)], t); D = s.D; pk = np.array([D.KX(72), -40.6, D.KEY_Z])*(1-q)+np.array([D.KX(73), -36.9, D.KEY_Z+1.])*q; sp = pk+np.array([-9., -26., 40.]); s.pool.location = tuple(sp); s.pool.rotation_quaternion = look(tuple(sp), tuple(pk)); key(s.pool, 'location', k); key(s.pool, 'rotation_quaternion', k); energy(s.pool, 230000.*(sh in ('white', 'black', 'this', 'key')), k)
        b = sum(math.exp(-(t-q)*4.5)*(t >= q) for q, n in PN['notes'] if n >= 69 and 0 <= t-q < 1.2) if (t < 44 or t > 53.8) else 0.
        s.life(t, k, 3.4+2.0*b*(1-.4*(t < 44))+1.6*ss(64.4, 64.8, t)*(1-.45*ss(67.8, 68.8, t))); eye(s.dot, k, .88*ss5(47.0, 47.35, t))
# =================================================================== 8. dinner
class Dinner(Scene):
    def __init__(s):
        s.load('set_table', 'Table', 'dinner_one'); ST = importlib.import_module('set_table'); s.ST = ST; s.ev = .55; s.sp = lamp_bulb((0, 0, 5), 0., (1., .74, .50), .10); s.A = cues((69, .30, .03, -60), (71.4, .95, .15, 205), (73.0, .8, .09, -50), (74.9, .6, .04, -50), (76.85, .95, .14, 20), (78.0, .6, .02, -50), (79.0, .9, .02, -50), w=1.5, z=.55); s.E = ST.E
        mc = np.array(ST.E(3., -19.)); g = min((o for o in bpy.data.objects if o.name.startswith('cup') and o.type == 'EMPTY'), key=lambda o: np.hypot(o.location.x-mc[0], o.location.y-mc[1])); s.mugc = [o for o in bpy.data.objects if o.parent is g]; s.pend = [o for o in bpy.data.objects if o.parent and o.parent.name.startswith('pendant')]; b = bpy.data.objects
        s.party = lamp_bulb((0, 0, 9.6), 0., (1., .70, .42), 1.4); q_ = bpy.data.collections.new('table_only'); own = set(s.dot.c.all_objects); [q_.objects.link(o) for o in bpy.data.objects if o.type == 'MESH' and o not in own and o.users_collection]; s.party.light_linking.receiver_collection = q_; s.fill = area('partyfill', (6, -62, 30), (0, 0, 3), (60, 40), 0., (1., .80, .58)); s.fill.visible_glossy = False
        for m_ in bpy.data.materials:
            if m_.name.startswith('nightsky'):
                for n_ in m_.node_tree.nodes:
                    if n_.type == 'EMISSION': n_.inputs[0].default_value = (.055, .095, .22, 1); n_.inputs[1].default_value *= .55
                    if n_.type == 'BSDF_PRINCIPLED': n_.inputs['Emission Color'].default_value = (.055, .095, .22, 1); n_.inputs['Emission Strength'].default_value *= .55
        s.spoon = s.S.flat[-1]; bpy.context.view_layer.update(); s.sp0 = (tuple(s.spoon.location), tuple(s.spoon.rotation_euler)); bowl = tuple(s.spoon.matrix_world @ Vector((2.7, 0, .5))); saz = math.degrees(math.atan2(bowl[1], bowl[0])); print('SPOON', bowl, saz, flush=True)
        # coffee that feels the bass: a live surface in the near mug
        cx, cy = ST.E(10.6, 12.8); s.mug = (cx, cy); m = Mat('coffee', base=(.028, .011, .004), rough=.03, spec=.6); o = sep(m, m.coord('Object')); rr = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', o[0], o[0]), m.math('MULTIPLY', o[1], o[1])))
        def val(n, d): q = m.t.nodes.new('ShaderNodeValue'); q.name = n; q.outputs[0].default_value = d; return q.outputs[0]
        s.wph, s.wam = val('ph', 0.), val('am', 0.); h = m.math('MULTIPLY', m.math('SINE', m.math('SUBTRACT', m.math('MULTIPLY', rr, 7.5), s.wph)), m.math('MULTIPLY', s.wam, m.math('EXPONENT', m.math('MULTIPLY', rr, -.18)))); m.to('Normal', m.bump(h, 1., .05)); c = lathe('coffee', [(0, 0), (3.72, 0)], m.m, 96); c.location = (cx, cy, 5.6); s.coffee = c
        # crumbs that hop
        r = np.random.default_rng(8); lib = ST.bits(ST.M_crumb('hopc', (.76, .58, .36), (.36, .175, .07)), 6, 3, (14, 9)); s.hop = []
        for i in range(90):
            a = r.uniform(0, TAU); q = r.uniform(5.9, 13.); x, y = q*math.cos(a), q*math.sin(a); z = r.uniform(.10, .42); ob = bpy.data.objects.new('hop', lib[i % 6].data); link(ob); ob.scale = (z,)*3; ob.rotation_mode = 'XYZ'; s.hop.append((ob, x, y, z, r.uniform(.5, 1.), r.uniform(0, .05), r.normal(0, 1, 3)))
        az = -60.; f = (0, 0, 4.1); top = lambda d, roll=0., a_=az, el=86.: vw(45, d, a_, el, (0, 0, 3.4), 9., f, .5, .5, roll); mg = (cx, cy, 5.6)
        s.K = dict(
            lamp=keys((69.4, top(81.)), (70.2, top(81.)), (71.8, top(75.))),
            guest=keys((71.2, dv(.31, 65, -38, 11, .66, .50, 2.4)), (73.3, dv(.34, 65, -32, 11, .67, .50, 2.4))),
            disco=keys((72.8, dv(.66, 85, -62, 43, .46, .45, 7.)), (75.2, dv(.76, 85, -55, 43, .46, .45, 7.))),
            coffee=keys((74.8, vw(85, 34, -78, 60, mg, 5., mg, .46, .50)), (76.2, vw(85, 31, -74, 64, mg, 5., mg, .46, .50))),
            crumbs=keys((75.8, vw(100, 34, -46, 7., (3.5, -5.8, 1.7), 4., (4., -8., .3), .5, .5)), (77.1, vw(100, 32, -52, 7., (3.0, -5.8, 1.7), 4., (4., -8., .3), .5, .5))),
            up=keys((76.7, dv(.36, 50, -74, 21, .40, .52, 5.)), (78.2, dv(.41, 50, -66, 21, .40, .52, 5.))),
            dive=keys((77.8, vw(50, 40, az, 86, (0, 0, 3.4), 9., f)), (78.15, vw(50, 37, az, 86, (0, 0, 3.4), 9., f)), (78.55, vw(50, 20, az, 87, (0, 0, 3.), 9., (0, 0, 3.6))), (78.80, vw(50, 5.0, az, 88.4, (0, 0, 2.62), 9., (0, 0, 2.62))), (78.92, vw(50, 3.3, az, 88.4, (0, 0, 2.62), 9., (0, 0, 2.62)))),
            record=keys((78.7, vw(45, 3.3, az, 88.4, (0, 0, 2.62), 9., f)), (79.0, vw(45, 3.4, az, 88.4, (0, 0, 2.62), 9., f)), (79.15, vw(45, 30., az, 88., (0, 0, 3.), 9., f)), (79.36, top(76., 0., az, 87.)), (81.2, top(90., 0., az, 87.))),
            hero=keys((80.8, vw(35, 25, -96, 2.5, (0, 0, 3.6), 5., (0, -4.4, 3.4), .5, .60)), (82.1, vw(35, 22.5, -88, 2.5, (0, 0, 3.6), 5., (0, -4.4, 3.4), .5, .60))),
            ring=[], cup=keys((82.3, vw(85, 25, -60, 80, mg, 5., mg)), (83.2, vw(85, 22.5, -60, 80, mg, 5., mg))),
            dance=keys((82.8, dv(.42, 75, -28, 6., .47, .53, 3.2)), (83.6, dv(.44, 75, -31, 6., .47, .53, 3.2))),
            spoon=keys((83.3, vw(58, 27, 131, 20, bowl, 3.6, bowl, .40, .60)), (84.2, vw(58, 24.5, 135, 20, bowl, 3.6, bowl, .40, .60))),
            last=keys((83.8, top(60., 0., az, 87.)), (85.0, top(47., 0., az, 87.)), (85.6, top(43.5, 0., az, 87.)), (86.2, top(43., 0., az, 87.))))
    def spin(s, t): return RAD(100.*(tk([(78.98, 0.), (79.3, .30), (81.0, 2.0), (81.3, 2.3)], t) if t < 82 else 0.)+(tk([(83.9, -62.), (84.95, 0.), (85.05, 0.)], t) if t > 83 else 0.))
    def mv_record(s, t, v): v[13] = s.spin(t); return v
    mv_last = mv_record
    def free_ring(s, t): q = tk([(81.9, 0.), (82.6, 1.)], t); a = RAD(-72-9*q); lo = np.array([11.2*math.cos(a), 11.2*math.sin(a), 5.9]); return lo, pol(-72-9*q, 4.3, 4.0), 50., 9., pol(-72-9*q, 4.45, 4.1), 0., .5, .55
    def shutter(s, t, shot): return .9 if shot in ('record', 'last', 'dive') else .5
    def act(s, t, k):
        sh = next((q for q, a, b in cut.shots('dinner') if a <= round(t*24) < b), 'lamp' if t < 71 else 'last'); topv = sh in ('lamp', 'dive', 'record', 'last')
        on = ss(cut.LAMP-.03, cut.LAMP+.03, t)*(1-ss(cut.OFF-.02, cut.OFF+.03, t)); small = ss(74.9, 75.1, t)*(1-ss(78.86, 78.9, t)); big = (t >= cut.DROP-.01)*(t < cut.OFF); bt = (t-cut.DROP) % .5; s.S.pendant_at(on*(1+.10*big*math.exp(-5*bt)), k)
        for o in s.pend: o.visible_camera = not topv; o.keyframe_insert('visible_camera', frame=k); o.visible_glossy = sh != 'hero'; o.keyframe_insert('visible_glossy', frame=k)
        hit = math.exp(-5.*bt); energy(s.party, big*(2600.+11500.*hit), k); energy(s.fill, (big*(9000.+9000.*hit) if sh in ('hero', 'dance', 'spoon', 'ring') else 0.), k)
        (l0, r0) = s.sp0; w_ = big*math.exp(-6.*bt); s.spoon.location = (l0[0], l0[1], l0[2]+.32*w_*abs(math.sin(bt*30))); s.spoon.rotation_euler = (r0[0]+.10*w_*math.sin(bt*52), r0[1]+.035*w_*math.sin(bt*61), r0[2]+.03*w_*math.sin(bt*37)); key(s.spoon, 'location', k); key(s.spoon, 'rotation_euler', k)
        [hide(o, sh in ('crumbs', 'up', 'spoon', 'dance', 'ring', 'disco'), k) for o in s.mugc]
        rev = tk([(73.9, 0.), (74.95, .3), (78.95, 3.0)], t) if t < 78.95 else 3.+(t-78.95)*1.7; hd = ss(73.95, 74.4, t)*(1-ss(84.96, 85.02, t)); a = -math.pi/2-TAU*rev
        lv = 2.2+small*.5*math.exp(-6.*bt)+big*(2.6+7.0*math.exp(-5.5*bt)); lv = lv*(1-ss(84.98, 85.05, t))+2.3*ss(84.98, 85.05, t); p_ = pol(math.degrees(a), RING[0]+.45, RING[1]+1.1+.4*big); s.sp.location = p_; key(s.sp, 'location', k); energy(s.sp, (95.+70*big)*hd, k); ring(s.dot, k, t, lv*(1-hd*(.90 if not big else .62)), 2.2*(1-.8*hd), dot_a=(36.+12*big)*hd, dot_th=(a+math.pi) % TAU-math.pi, dot_w=.13+.05*big)
        hop = (small*.45+big*1.)*abs(math.sin(math.pi*bt/.5))**.8 if (small+big) else 0.; w = math.sin(TAU*(t-cut.DROP)/1.0); up = (small*.12+big*.55)*math.sin(math.pi*min(1, bt/.36)) if bt < .36 else 0.
        pose(s.dot, k, t, s.A, up=up, crook=(.10*big*w, RAD(-28-90)))
        eye(s.dot, k, .15+.80*ss(78.1, 78.7, t)*(1-ss(79.1, 79.4, t))); am = small*.55+big*1.; s.wph.default_value = 52.*(t-75.); s.wam.default_value = am*(.35+.65*math.exp(-6*bt)); s.wph.keyframe_insert('default_value', frame=k); s.wam.keyframe_insert('default_value', frame=k)
        for o, x, y, z, e, dl, rv in s.hop:
            u = (bt-dl) % .5; T_ = .16+.13*e; h = (small*.55+big*1.9)*e*4*max(0., (u/T_)*(1-u/T_)) if u < T_ else 0.; n = math.floor((t-cut.DROP-dl)/.5); q = (n+min(1., u/T_))*(small+big); o.location = (x, y, z*.38+h); o.rotation_euler = tuple(rv*q*1.3); key(o, 'location', k); key(o, 'rotation_euler', k)
# =================================================================== 9. the night
# =================================================================== 10. morning again
ORDER = ('stone', 'coral', 'yellow', 'green', 'blue', 'midnight')
# =================================================================== 10 b. the colours
STOREY = 4.62
