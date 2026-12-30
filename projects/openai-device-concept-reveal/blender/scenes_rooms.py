"""Version 9: in every room one calm master that holds Dot and the thing it talks about.  Everything not redefined here comes from scenes_base."""
from scenes_base import *
import scenes_base, copy
from scenes_base import STOREY
L_ = math.log
def own(*dots): q = set(); [q.update(d.c.all_objects) for d in dots]; return q
def only(light, objs, name): q = bpy.data.collections.new(name); [q.objects.link(o) for o in objs if o.type == 'MESH' or o.instance_type != 'NONE']; light.light_linking.receiver_collection = q; return q
def spot(name, size, col=(1., .84, .62), soft=.8): l = bpy.data.lights.new(name, 'SPOT'); l.spot_size = RAD(size); l.spot_blend = .9; l.shadow_soft_size = soft; l.color = col; l.energy = 0; o = link(bpy.data.objects.new(name, l)); o.visible_glossy = False; o.rotation_mode = 'QUATERNION'; return o
def aim_spot(o, src_, dst, k): o.location = tuple(src_); o.rotation_quaternion = look(tuple(src_), tuple(dst)); key(o, 'location', k); key(o, 'rotation_quaternion', k)
class Free(Scene):
    """cameras given as keys of place, target, lens, f-stop, focus, position in the picture:  s.P[shot] = [(t, loc, tgt, lens, fstop, focus, sx, sy, roll)]"""
    hand = .06
    def fk(s, K): return [(q[0], (*q[1], *q[2], q[3], q[4], *(q[5] if len(q) > 5 and q[5] is not None else q[2]), *(q[6:8] if len(q) > 7 else (.5, .5)), q[8] if len(q) > 8 else 0.)) for q in K]
    def cam(s, shot, t):
        if shot not in getattr(s, 'P', {}): return Scene.cam(s, shot, t)
        v = tk(s.fk(s.P[shot]), t); v = np.array(v, float); m = getattr(s, 'mvp_'+shot, None); v = m(t, v) if m else v; d = np.linalg.norm(v[3:6]-v[:3]); h = s.hand*d*.0011*(45/v[6]); lo = v[:3]+h*np.array([math.sin(t*.9)+.5*math.sin(t*2.3+1), .4*math.sin(t*.7+2), .8*math.sin(t*1.1+.5)+.35*math.sin(t*2.9)]); return lo, v[3:6], v
    def shoot(s, shot, t, k, cam):
        if shot in getattr(s, 'P', {}) and not hasattr(s, 'free_'+shot): lo, tg, v = s.cam(shot, t); aim_at(cam, k, lo, tg, v[6], v[7], v[8:11], v[13], v[11], v[12], t, shot)
        else: Scene.shoot(s, shot, t, k, cam)
class Panel:
    """the edge of a wall that goes past close to the lens while the camera walks from one room into the next"""
    V = 95.
    def panel(s, w=24.):
        m = Mat('jambnear', base=(.62, .59, .53), rough=.45); m.set('emit', (.62, .57, .49)); m.set('emit_s', .30); m.m.cycles.emission_sampling = 'NONE'; m2 = Mat('jambwall', base=(.30, .29, .26), rough=.9); m2.set('emit', (.30, .285, .25)); m2.set('emit_s', .22); m2.m.cycles.emission_sampling = 'NONE'; s.jamb = empty('jambnear'); s.jamb.rotation_mode = 'QUATERNION'; q = [rbox('jw', (w-12., 3., 160.), .1, m2.m, None, 2, (0, .8, 0))]+[rbox('jc', (6.6, 4., 160.), .5, m.m, None, 4, (sg*(w/2-3.3), 0, 0)) for sg in (-1, 1)]+[rbox('jr', (1.3, 4.6, 160.), .4, m.m, None, 4, (sg*(w/2-.9), 0, 0)) for sg in (-1, 1)]; [setattr(o, 'parent', s.jamb) for o in q]; s.jparts = q
    def pass_(s, lo, tg, x, k, on): f = np.array(tg)-lo; f[2] = 0; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); s.jamb.location = tuple(np.array(lo)+f*11.+r*x); s.jamb.rotation_quaternion = Matrix((r, f, (0, 0, 1.))).transposed().to_quaternion(); key(s.jamb, 'location', k); key(s.jamb, 'rotation_quaternion', k); [hide(o, not on, k) for o in s.jparts]
    def go(s, t): return surge(t, cut.TRUCK-1.25, 1.25, s.V)
    def come(s, t): return brake(t, cut.TRUCK, .95, s.V)+s.V*max(0., cut.TRUCK-t)
def slide(v, x):
    """the whole camera moved x to its own right"""
    f = v[3:6]-v[:3]; f = f/np.linalg.norm(f); r = np.cross(f, [0, 0, 1.]); r /= np.linalg.norm(r); v[:3] += r*x; v[3:6] += r*x; v[8:11] += r*x; return v
# =================================================================== 1. one breath: a thread of light, a circle, an eye, a morning
OMS = 172.                                                         # degrees a second in the middle of the turn from room to room
def turn_shutter(t): return .5+.48*max(0., 1-abs(t-cut.SPIN)/.42)
class Open(scenes_base.Open):
    TH0 = -131.
    def __init__(s):
        scenes_base.Open.__init__(s); s.K = {}; only(s.sp, own(s.dot), 'dot_only'); s.A = cues((-1, 0, 0, -84), (13.8, .12, .01, -84), (19.62, 1.05, .21, -84), (21.3, .92, .15, -84), (22.1, 1.12, .06, -84), w=1.0, z=.72)
    def th(s, t): return min(360., tk([(1.2, 9.), (1.8, 12.), (5.0, 58.), (7.1, 134.), (8.45, 246.), (cut.CLOSED, 360.), (cut.CLOSED+.7, 430.)], t))
    def pose_cam(s, t):
        el = tk([(0, 11.), (5.0, 13.5), (7.1, 42.), (9.85, 88.), (12.5, 88.), (15.0, 82.), (16.4, 50.), (17.5, 26.5), (18.6, 21.6), (22.6, 19.0), (24.6, 18.)], t); d = math.exp(tk([(0, L_(6.7)), (5.0, L_(7.5)), (7.1, L_(17.)), (9.85, L_(42.)), (12.5, L_(38.2)), (15.0, L_(35.6)), (18.0, L_(39.5)), (22.6, L_(35.4)), (24.6, L_(34.))], t)); ty = tk([(0, -4.35), (5.0, -4.35), (7.3, -1.7), (9.4, 0.)], t); tz = tk([(0, 4.12), (14.0, 4.12), (18.0, 2.9)], t); az = tk([(0, -90.), (12.0, -90.), (15.0, -86.), (17.4, -74.), (22.6, -86.), (24.6, -90.)], t)
        return az-surge(t, cut.SPIN-cut.TURN, cut.TURN, OMS), el, d, np.array([0, ty, tz]), tk([(14.0, .5), (18., .47)], t), tk([(0, .56), (5.0, .55), (8.5, .5), (14.0, .5), (18., .535)], t)
    def free_one(s, t):
        az, el, d, T, sx, sy = s.pose_cam(t); w = ss(18., 19., t)*.02; lo = np.array(orbit(T, az, el, d))+w*np.array([math.sin(t*.9), 0, math.sin(t*1.1)]); q = ss(6., 9.4, t); r = ss(14.6, 17.6, t); fo = np.array([0, -4.5, 4.13])*(1-q)+np.array([0, 0, 4.1])*q; fo = fo*(1-r)+np.array(pol(az, 4.3, 3.9))*r; return lo, T, 50., tk([(0, 11.), (9., 9.), (15., 8.), (18., 6.)], t), fo, 0., sx, sy
    def shutter(s, t, shot): return turn_shutter(t)
    def act(s, t, k):
        a = s.TH0+s.th(t); o = tk([(12.30, 0.), (cut.SUN, .433), (14.9, .535), (16.0, .635), (17.2, .90), (18.0, .955)], t); early = .17*ss(11.7, 13.6, t); sf = min(1., early+.80*ss(.33, .93, o)); s.S.curtain_at(o, k, soft=sf); world_at(.03+.97*sf, k); run = t < cut.CLOSED; C_ = cut.CLOSED
        lamp = ss(1.35, 2.7, t); line = ss(2.4, 3.7, t); up = .30+.70*ss(4.4, 7.4, t); end = 1-ss(C_-.06, C_+.22, t); br = 1+.05*math.sin(t*2.1); breath = 1.1*math.exp(-((t-C_-.32)/.34)**2); gl = 2.6*ss(C_+.5, C_+1.5, t)*(1-ss(13.7, 14.8, t)); ga = s.TH0+72.*(t-C_)
        lv = tk([(0, .55), (4.5, .62), (7.5, 1.25), (C_, 1.75), (C_+.5, 2.0), (11.5, 1.7), (13.6, 1.5), (16.6, 2.1), (19.5, 2.1), (19.9, 2.6), (22., 2.4)], t)+breath
        ring(s.dot, k, t, lv*line, 5.0, draw_th=RAD(s.TH0), draw_len=RAD(s.th(t))*1.004 if run else 7., head_a=5.*end*line*up, dot_a=(3.+11.*up)*end*line*br+gl, dot_th=(RAD(a if t < C_+.25 else ga)+math.pi) % TAU-math.pi, dot_w=.040 if t < C_+.25 else .30)
        p = pol(a, RING[0]+.50, RING[1]+.60); s.sp.location = p; key(s.sp, 'location', k); energy(s.sp, 7.2*lamp*up*end*br, k); eye(s.dot, k, .02+.62*ss5(C_+.75, C_+2.3, t))
        w = tk([(C_+1.1, .05), (C_+2.6, .19), (12.6, .22)], t); on = ss(C_+.9, C_+2.0, t)*(1-ss(16.0, 17.2, t)); off = np.array([.4, .9])
        for ob, sd, j in s.pane: wd = max(.10, 5.4*w); ob.data.size = wd; ob.data.size_y = 5.0; ob.data.keyframe_insert('size', frame=k); ob.location = (off[0]+sd*(.10+wd/2), off[1]+(j-1)*5.4, 30.); ob.rotation_mode = 'XYZ'; ob.rotation_euler = (0, 0, 0); key(ob, 'location', k); energy(ob, 2100.*on*wd/5.4, k)
        energy(s.fillc, 130.*on, k); pose(s.dot, k, t, s.A, breathe=ss(18.4, 19.4, t))
# =================================================================== 2. the counter: the empty carton, the glass, the lemon and Dot in one picture
def lemon_aside(dx, dy):
    """the half lemon stands beside the cup, not in front of Dot"""
    [sys.path.append(q) for q in (ROOT+'/sets', ROOT+'/sets', ROOT+'/sets') if q not in sys.path]; C = importlib.import_module('set_counter'); C._lh = getattr(C, '_lh', C.lemon_half); C.lemon_half = lambda c, at, *a, **k: C._lh(c, (at[0]+dx, at[1]+dy), *a, **k)
class Counter1(scenes_base.Counter1, Free):
    def __init__(s):
        lemon_aside(-5.6, -1.4); scenes_base.Counter1.__init__(s); T0 = cut.SPIN; s.S.hits = (T0+.18,); s.A = cues((T0-1, 1.12, .06, -84), (T0+.16, .10, .02, 240), (T0+.6, .70, .06, -100), (T0+1.85, .85, .12, -95), (T0+3.85, 1.05, .19, 190), (T0+4.3, .90, .13, -100), (T0+5.7, .75, .12, 190), w=1.5, z=.54)
        T = (0, 0, 2.9); s.K = dict(master=keys((T0-.5, vw(50, 35.4, -88.5, 19.0, T, 6., None, .47, .535)), (T0, vw(50, 35.4, -89.5, 19.0, T, 6., None, .47, .535)), (T0+1.5, vw(45, 63.5, -93.5, 22.4, T, 9., (-3., -4.5, 3.), .575, .60)), (cut.MILK, vw(45, 57., -104., 19.6, T, 9., (-3., -4.5, 3.), .585, .60)), (cut.MILK+1.5, vw(45, 55., -107., 19., T, 9., (-3., -4.5, 3.), .585, .60))), answer=keys((T0+3.2, dv(.385, 70, -76., 17.6, .57, .54, 6.3)), (T0+3.9, dv(.39, 70, -77.5, 17.2, .57, .54, 6.3)), (cut.MILK, dv(.44, 70, -86., 14.4, .575, .54, 6.3)), (cut.MILK+1., dv(.46, 70, -89., 13.6, .575, .54, 6.3))))
        s.S.carton_at(9.); o = s.S.carton; bpy.context.view_layer.update(); s.off = np.array([-13.2, -7.4, 0.]); o.location = tuple(np.array(o.location)+s.off); s.S.last.hide_render = True; s.S.splat.location = tuple(np.array(s.S.splat.location)+s.off); s.S.splat.scale = (1., 1., 1.)
        for q in bpy.data.objects:
            if q.name.startswith(('spoon', 'msp', 'spn')): q.hide_render = True
    mv_land = mv_answer = None
    def mv_master(s, t, v): v[0] += brake(t, cut.SPIN, cut.TURN, OMS); v[0] += OMS*max(0., cut.SPIN-t); return v
    def shutter(s, t, shot): return turn_shutter(t)
    def act(s, t, k): s.S.at(t, k); s.life(t, k, 2.2+.4*ss(cut.SPIN+2, cut.SPIN+2.3, t), 4.8); eye(s.dot, k, .85*ss5(cut.SPIN+3.8, cut.SPIN+4.1, t))
class Counter2(scenes_base.Counter2):
    def __init__(s):
        lemon_aside(-11.6, -.4); scenes_base.Counter2.__init__(s); M, F, W = cut.MILK, cut.FULL, cut.WHITE; f = (-10.8, -4.2, 4.); m = (-10.8, -1.2, 4.55); s.A = cues((M-1, .75, .12, 190), (M+.5, .85, .14, 196), w=1.2)
        s.K = dict(pour=keys((M-.8, vw(85, 34.5, -78, 9., (-10.3, 0, 5.0), 5.6, f)), (F, vw(85, 31.5, -86.5, 13., (-10.5, 0, 5.1), 5.6, f)), (F+.72, vw(85, 30., -88.5, 18., (-10.6, -.2, 5.0), 5.6, f)), (F+1.25, vw(66, 23., -89., 54., (-10.0, -1.0, 4.5), 7., m)), (W+.02, vw(58, 7.5, -90., 80., m, 9., m)), (W+.6, vw(58, 6.3, -90., 82., m, 9., m))))
        v_ = s.str.data.vertices; [setattr(p_, 'co', Vector((p_.co.x*(1-.62*ss(12., 30., p_.co.z)), p_.co.y*(1-.62*ss(12., 30., p_.co.z)), p_.co.z))) for p_ in v_]
        nt = s.milk.data.materials[0].node_tree; am = s.rp[1]; to_ = am.links[0].to_socket; N_ = lambda ty, op=None, **k: next((setattr(n_, 'operation', op) if op else None, [setattr(n_, a_, b_) for a_, b_ in k.items()], n_)[-1] for n_ in [nt.nodes.new(ty)]); c_, fl, le, va, d1, d2, d3 = N_('ShaderNodeTexCoord'), N_('ShaderNodeVectorMath', 'MULTIPLY'), N_('ShaderNodeVectorMath', 'LENGTH'), N_('ShaderNodeValue'), N_('ShaderNodeMath', 'SUBTRACT'), N_('ShaderNodeMath', 'MULTIPLY', use_clamp=True), N_('ShaderNodeMath', 'MULTIPLY')
        fl.inputs[1].default_value = (1, 1, 0); d2.inputs[1].default_value = 1.3; [nt.links.new(a_, b_) for a_, b_ in ((c_.outputs['Object'], fl.inputs[0]), (fl.outputs[0], le.inputs[0]), (va.outputs[0], d1.inputs[0]), (le.outputs['Value'], d1.inputs[1]), (d1.outputs[0], d2.inputs[0]), (d2.outputs[0], d3.inputs[1]), (am, d3.inputs[0]), (d3.outputs[0], to_))]; s.front = va.outputs[0]
        jm = s.dr[0].data.materials[0]; s.dr = [d_ for d_, _ in s.S.drops[:6]]; [(setattr(d_, 'hide_render', False), d_.data.materials.clear(), d_.data.materials.append(jm)) for d_ in s.dr]; r = np.random.default_rng(3); s.dj = [(r.uniform(-.22, .22), r.uniform(-.2, .2), r.uniform(.75, 1.15)) for _ in s.dr]
    def act(s, t, k):
        s.S.at(t, k)
        for d_, T_, (dx, dy, z_) in zip(s.dr, cut.LEMON, s.dj): q = T_-t; d_.location = (-10.75+dx, -1.35+dy, 4.55+21*max(0, q)+70*max(0, q)**2 if -.02 < q < .5 else -30.); d_.scale = (z_, z_, 1.25*z_); key(d_, 'location', k)
        am = sum(.55*math.exp(-(t-T_)*3.6)*(t >= T_) for T_ in cut.LEMON); s.rp[0].default_value = 40.*(t-cut.MILK); s.rp[1].default_value = min(1.3, am)*(1-ss(cut.WHITE-.45, cut.WHITE-.1, t)); [q.keyframe_insert('default_value', frame=k) for q in s.rp]
        L = clamp((t-cut.POUR-.12)/(cut.FULL-cut.POUR-.12)); f = .06+.94*(L**.92); s.milk.scale = (1, 1, f); s.milk.location = (0, 0, .55*(1-f)); key(s.milk, 'scale', k); key(s.milk, 'location', k); [hide(o, t < cut.POUR+.10, k) for o in [s.milk]+list(s.bub)]
        for o, b in zip(s.bub, s.b0): o.location = (b[0], b[1], .55*(1-f)+b[2]*f); key(o, 'location', k)
        fall = clamp((cut.POUR+.11-t)/.14); q = t-cut.FULL+.04; tail = 30.-21.*clamp(1+q/.12)**2 if q < 0 else max(.02, 9.-60*q-330*q*q); s.str.location = (.55, .25, .5+5.6*f+30.*fall**2*(t < cut.POUR+.11)); s.str.rotation_euler = (0, 0, t*9.); s.str.scale = (1, 1, tail/30.); [key(s.str, c_, k) for c_ in ('location', 'rotation_euler', 'scale')]; hide(s.str, not cut.POUR-.03 < t < cut.FULL+.09 or tail < .05, k); s.front.default_value = max(0., 24.*(t-cut.LEMON[0])); s.front.keyframe_insert('default_value', frame=k)
        s.life(t, k, 2.2); eye(s.dot, k, .85)
# =================================================================== 3. the bench and the good shirt: one shot from the first word to the last
class Laundry(Free):
    def __init__(s):
        s.load('set_laundry9', 'Laundry9', 'nine'); s.ev = .80; W, ST_, GO, TG, SH = cut.WHITE, cut.STOP, cut.GO, cut.TAG, cut.SHIRT; o_ = s.S.shirtg; g = np.array(o_.location); s.g0, s.r0 = g, o_.rotation_euler[2]; ca, sa = math.cos(s.r0), math.sin(s.r0); w = lambda x, y, z=0.: tuple(g+np.array([x*ca-y*sa, x*sa+y*ca, z])); s.lab = w(0., 2.6, 2.4)
        s.A = cues((W, .5, .04, -90), (W+1.8, .85, .12, -95), (W+3.9, .95, .15, -90), (W+5.9, .8, .10, -90), (ST_+.1, .8, .08, 170), (TG-.05, 1.10, .22, 154), (TG+3., .8, .10, 154), w=1.3, z=.62); f0 = (0, -4.2, 3.9)
        s.P = dict(bench=[
            (W-.45, w(11.5, -25., 10.5), w(10.5, -15.5, 3.2), 45, 7., w(10.5, -15.5, 3.2)), (W+.05, w(11.5, -25.5, 11.), w(10.5, -15.2, 3.2), 45, 7., w(10.5, -15.5, 3.2)), (W+1.0, (-3., -45., 28.5), (-12.6, 5., 3.2), 43, 8., (-10, 0, 3.)), (W+1.95, (4., -66.5, 37.), (-10.6, 4., 3.4), 42, 9., f0), (ST_+.3, (-14., -59., 34.), (-12.6, 5., 3.4), 42, 9., f0), (ST_+2., (-18., -57., 33.), (-13., 5., 3.4), 42, 9., f0)],
            shirt=[(ST_-.6, (-14., -41., 31.), (-26., 6., 2.6), 44, 8., s.lab), (ST_+.1, (-15.2, -40.4, 30.8), (-26., 6.2, 2.6), 44, 8., s.lab), (GO+2.6, (-29., -34.5, 28.6), (-26.2, 8.2, 2.6), 44, 8., s.lab), (GO+4., (-33., -32.5, 28.), (-26.3, 9., 2.6), 44, 8., s.lab)],
            label=[(GO+1.6, (-28.5, -18., 25.6), (-23.2, 19.4, 2.8), 74, 10., s.lab), (GO+2.5, (-27., -17.6, 25.8), (-23.1, 19.6, 2.8), 74, 10., s.lab), (SH-.9, (-18.6, -15.2, 26.), (-22.9, 20., 2.7), 74, 10., s.lab), (SH+1., (-14., -14., 26.), (-22.8, 20.2, 2.7), 74, 10., s.lab)])
        s.S.shirt.hide_render = True; s.S.shirtsun.data.energy = 0.; s.glow = spot('tagglow', 11., (1., .86, .66), 1.2); s.lp = lamp_bulb((0, 0, 6), 0., (1., .74, .50), .10); only(s.lp, own(s.dot), 'dotonly'); s.lift = area('liftl', (-34, -44, 52), (-21, -4, 18), (46, 40), 0., (.96, .97, 1.)); s.lift.visible_glossy = False; o_.rotation_mode = 'QUATERNION'; s.q0 = Quaternion((0, 0, 1), s.r0); C, F_ = s.cam('label', SH-.06)[:2]; C = np.array(C); F = np.array(F_)-C; F /= np.linalg.norm(F); s.near = C+F*15.; s.q1 = Quaternion((1, 0, 0), RAD(60)) @ s.q0; s.anchor = np.array([5.5, -15., 3.])
    def act(s, t, k):
        T_ = cut.SAY['o3']+.10; run = tk([(T_, 0.), (T_+.2, .03), (T_+1.0, .93), (T_+1.12, 1.)], t); six = ss(T_-.2, T_, t)*(1-ss(cut.STOP, cut.STOP+.4, t)); a = 80.-180.*run; ping = 1.2*math.exp(-max(0, t-T_-1.12)*3.5)*(t >= T_+1.12)
        ring(s.dot, k, t, (2.2+.4*ss(cut.WHITE+2., cut.WHITE+2.3, t)*(1-ss(T_-.3, T_, t)))*(1-.72*six), 4.6*(1-.75*six), dot_a=(26.+10*ping)*six, dot_th=(RAD(a)+math.pi) % TAU-math.pi, dot_w=.11+.05*ping); s.lp.location = tuple(pol(a, RING[0]+.35, RING[1]+1.0)); key(s.lp, 'location', k); energy(s.lp, (34.+26*ping)*six, k)
        pose(s.dot, k, t, s.A); eye(s.dot, k, .12+.75*ss5(cut.TAG-.1, cut.TAG+.25, t)); D = cut.SHIRT-.06; g = ss(cut.TAG+.25, cut.TAG+.8, t)*(1-ss(D-.9, D-.6, t)); aim_spot(s.glow, (s.lab[0]+9., s.lab[1]-20., 38.), s.lab, k); energy(s.glow, 105000.*g, k)
        # the shirt is picked up: collar first, towards us, until its white front is all there is
        u = clamp((t-D+.92)/.92); energy(s.lift, 9000.*ss(.25, .9, u), k); e = u**2.2*(1-.18*(u > 1)); q = s.q0.slerp(s.q1, ss(0, .8, u)); a0 = s.g0+np.array(s.q0 @ Vector(tuple(s.anchor))); p = a0*(1-e)+(s.near+np.array([0, 0, 2.2*u*u]))*e+np.array([0, 0, 5.*math.sin(math.pi*u)*(1-u)]); o = s.S.shirtg; o.rotation_quaternion = q; o.location = tuple(p-np.array(q @ Vector(tuple(s.anchor)))); key(o, 'location', k); key(o, 'rotation_quaternion', k)
# =================================================================== 4. the bookcase: one camera, Dot in front and all of the bookcase behind it
def lamps(s, x, k):
    """the light of the day, x of what it was"""
    if not hasattr(s, 'lv0'): s.lv0 = [(o, o.data.energy) for o in bpy.data.objects if o.type == 'LIGHT' and o.name.startswith(('sun', 'wglow', 'kick', 'win')) or (o.type == 'LIGHT' and o in (getattr(s.S, 'sun', None), getattr(s.S, 'win', None), getattr(s.S, 'win2', None), getattr(s.S, 'kick', None)))]
    for o, e in s.lv0: energy(o, e*(x if o is s.S.sun else .35+.65*x), k)
class Floor(Free, Panel):
    def __init__(s, state='wrong2'):
        s.load('set_living', 'Living', state); S, C_ = cut.SHIRT, cut.CLOUD; f = (0, -4., 4.); back = [(S+6.6, (-13., -60., 13.6), (10., 62., 15.2), 28.5, 8., (2, 20., 12.)), (S+7.4, (-10., -58.5, 13.), (10., 62., 15.2), 28.5, 8., (2, 20., 12.)), (C_+2.7, (12.5, -49.5, 9.8), (13.5, 62., 15.1), 28.5, 8., (2, 20., 12.)), (C_+6., (21., -46., 9.), (15., 62., 15.1), 28.5, 8., (2, 20., 12.))]
        s.P = dict(wide=[(S-1., (21., -116., 39.), (10., 44., 10.8), 31.5, 9., f), (S, (18., -110., 36.8), (10., 44., 10.8), 31.5, 9., f), (S+1.9, (9., -88., 27.), (9., 46., 11.4), 31.5, 9., f), (S+3.7, (-1., -80., 24.), (9., 47., 11.8), 31.5, 9., f), (S+5., (-7., -77., 23.), (9., 47., 12.), 31.5, 9., f)],
            over=[(S+2.6, (19., -34.5, 9.4), (10.4, 60., 13.6), 30, 16., (3, 14., 8.)), (S+3.6, (17.6, -34.2, 9.2), (10.4, 60., 13.6), 30, 16., (3, 14., 8.)), (S+6.1, (11., -33., 8.6), (10.4, 60., 13.9), 30, 16., (3, 14., 8.)), (S+7.2, (8.4, -32.6, 8.4), (10.4, 60., 14.), 30, 16., (3, 14., 8.))],
            edge=[(S+5., (45., 27., 33.2), (25.5, 66., 27.4), 46, 7., (27., 66., 28.)), (S+6., (42., 26., 33.), (25.2, 66., 27.4), 46, 7., (27., 66., 28.)), (S+7.55, (33., 24.4, 32.4), (24.4, 66., 27.4), 46, 7., (27., 66., 28.)), (S+8.6, (28., 24., 32.), (24., 66., 27.4), 46, 7., (27., 66., 28.))], back=back)
        s.A = cues((S-1, .5, .04, -90), (S+1.6, .80, .12, -88), (S+3.30, .80, .10, 40), (S+3.72, 1.10, .20, 72), (S+5.4, .95, .15, 60), (S+7.0, .8, .10, -60), (S+9.35, 1.0, .15, -70), (S+10.6, .8, .12, 0), (C_+.75, 1.05, .16, 40), (C_+1.8, .85, .11, -40), (C_+3.6, .8, .06, 0), w=1.45, z=.60); s.panel()
        s.glow = spot('edge', 15., (1., .84, .62), 1.5)
        if state == 'wrong2':
            kids = []; q = [s.S.mid]; [q.extend(o.children) or kids.append(o) for o in q]; only(s.glow, [o for o in kids if o.type == 'MESH'] or [s.S.mid], 'edgeonly')
            m = M_paper('backm', picture('backs', 700, 260, "D.rounded_rectangle((6, 6, W-6, H-6), 26, fill=(246, 244, 238), outline=(60, 55, 50), width=6); D.text((W/2, H/2+4), 'BACK', font=font('sans', 170), fill=(30, 28, 26), anchor='mm')"), through=.05); st = mesh('sticker', [(-4.1, 0, -2.35), (4.1, 0, -2.35), (4.1, 0, .70), (-4.1, 0, .70)], [(0, 1, 2, 3)], m, False, None, [(0, 0), (1, 0), (1, 1), (0, 1)]); st.parent = s.S.mid; st.location = (15., -27.4/2-.10, 0.); st.rotation_euler = (RAD(-4), RAD(1.5), 0)
        else: point_sun(s.S.sun, -27., 23.); s.S.sun.data.color = (1., .80, .56); [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.name.startswith(('hex',))]
    def mvp_back(s, t, v): return slide(v, s.go(t))
    def act(s, t, k):
        S, C_ = cut.SHIRT, cut.CLOUD; s.life(t, k, 3.4+.6*ss(S+2.2, S+2.5, t)*(1-ss(S+3.3, S+3.6, t))+3.*math.exp(-((t-C_-1.3)/.35)**2), 8.); eye(s.dot, k, .15+.70*ss5(S+3.6, S+3.9, t)); o5 = cut.SAY['o5']
        g = ss(o5+.70, o5+1.0, t)*(1-ss(o5+2.6, o5+3.3, t)); x = -30.+86.*eio(clamp((t-o5-.80)/1.25), 1.6); aim_spot(s.glow, (8., 8., 30.), (x, 66., 28.6), k); energy(s.glow, 900000.*g*(s.S.state == 'wrong2'), k)
        lo, tg, v = s.cam('back', t); s.pass_(lo, tg, s.V*1.25/3-s.go(t), k, t > cut.TRUCK-1.0)
class Fixed(Floor):
    def __init__(s): Floor.__init__(s, 'fixed')
# =================================================================== 5. the piano, from where she sits: Dot on the music ledge, next to the page, above the keys
class Piano(scenes_base.Piano, Free, Panel):
    DZ = np.array([21., -32.6, -21.2])
    def cam(s, shot, t): return Free.cam(s, shot, t)
    def shoot(s, shot, t, k, cam): Free.shoot(s, shot, t, k, cam)
    def shutter(s, t, shot): return .5
    def __init__(s):
        scenes_base.Piano.__init__(s); s.panel(); D = s.D; T, R, K_, A_, L_f = cut.TRUCK, cut.RIGHT, cut.KEYS, cut.AGAIN, cut.LIFT; s.dot.root.location = tuple(s.DZ); s.ledge = rbox('ledge', (108., 13.6, 1.5), .35, s.CA.lacquer('xy'), None, 5, (0, -32.4, -21.95)); f = tuple(s.DZ+np.array([0, -4.2, 3.9])); nt = s.SP[3]; c5, cs = np.array([D.KX(72), -41., D.KEY_Z+.2]), np.array([D.KX(73), -37.4, D.KEY_Z+1.2]); s.c5, s.cs, s.nt = c5, cs, nt; mid = tuple((c5+cs)/2)
        s.A = cues((T-1, .5, .05, -90), (T+.45, .7, .07, 240), (cut.WRONG, .25, .13, -60), (cut.WRONG+.6, .55, .08, -90), (T+2.4, .95, .17, -90), (T+3.55, .9, .20, 180), (T+6.2, .85, .14, -110), (T+7.1, .95, .21, 200), (cut.RIGHTC-.1, .85, .19, 200), (cut.RIGHTC+.05, 1.12, .19, 205), (T+12.2, .95, .15, -90), (R, .7, .08, 240), (R+1, .75, .09, -60), (R+2, .75, .09, 240), (R+3, 1.12, .15, -90), (R+4, .8, .09, -60), (R+5, .8, .09, 240), (R+6.35, 1.0, .17, -90), (R+7.6, .85, .08, -90), (R+8, 1.05, .12, -60), (R+9, .95, .12, 240), (R+10, 1., .12, -60), (R+11, .95, .10, 240), w=1.35, z=.56)
        me = [(T+1., (-10., -97., 15.), (4.6, -34., -20.6), 31.5, 14., f), (T+1.95, (-7.5, -95.5, 14.4), (4.8, -34., -20.4), 31.5, 14., f), (K_, (10., -86., 9.4), (5.2, -34.2, -18.4), 31.5, 14., f), (A_, (13., -87.5, 14.), (6.8, -34.2, -22.4), 33, 11., f), (R+1.75, (27., -84., 10.4), (8.2, -34.3, -23.2), 33, 11., f), (R+3., (32., -83., 9.), (8.6, -34.3, -23.3), 33, 11., f)]; km = (2.4, -38.4, -45.4)
        ky = [(K_-1., (-3.5, -69., -11.), km, 41, 10., tuple(cs)), (K_, (-1.5, -68., -11.6), km, 41, 10., tuple(cs)), (A_, (9.5, -63., -14.6), km, 41, 10., tuple(cs)), (R+1.7, (10.5, -63., -14.8), (0., -38.4, -45.4), 41, 10., (0., -38., -45.)), (R+3.35, (17., -60., -16.6), (0., -38.4, -45.4), 41, 10., (0., -38., -45.)), (R+4.4, (21., -58., -17.6), (0., -38.4, -45.4), 41, 10., (0., -38., -45.))]
        s.P = dict(room=[(T-.6, (20., -155., 29.5), (3., -22., -13.), 28.5, 11., f), (T+1., (22., -151., 28.6), (3., -22., -13.), 28.5, 11., f), (T+2.4, (27., -145., 27.), (3., -22., -13.2), 28.5, 11., f)], medium=me, medium2=me, keys=ky, keys2=ky,
            side=[(R+2.2, (39., -78., 3.4), (9., -34., -23.6), 35., 10., f), (R+3.25, (42., -76.4, 2.), (9.2, -34., -23.6), 35., 10., f), (L_f+.05, (56.5, -66., -4.), (10.6, -33.8, -23.2), 35.5, 10., f), (L_f+1.2, (59., -63.5, -5.), (10.8, -33.8, -23.2), 35.5, 10., f)],
            room2=[(L_f-1., (38., -132., 22.), (3.6, -23., -13.8), 28.5, 11., f), (L_f, (36., -135., 23.), (3.4, -23., -13.6), 28.5, 11., f), (cut.DUSK+.5, (19., -155., 28.4), (2., -22., -12.8), 28.5, 11., f), (cut.DUSK+2., (15., -159., 29.4), (2., -22., -12.8), 28.5, 11., f)])
        s.sc0 = tuple(s.case.sun.data.color)
    def mvp_room(s, t, v): return slide(v, -s.come(t))
    def act(s, t, k):
        T, L_f = cut.TRUCK, cut.LIFT; close = float(cut.fr(cut.KEYS) <= round(t*24) < cut.fr(cut.AGAIN)); g = 1-ss(L_f+.4, L_f+2.5, t); dusk = ss(L_f+1.7, L_f+3.5, t); kd = 1-.60*close
        # the stripes of sun turn orange and leave before the sky goes blue
        s.case.sun_to(1-.93*dusk, k); s.case.sun.data.energy = s.case.SUN*g*kd; s.case.sun.data.keyframe_insert('energy', frame=k); w = ss(L_f, L_f+1.8, t); s.case.sun.data.color = [lerp(a, b, w) for a, b in zip(s.sc0, (1., .46, .16))]; s.case.sun.data.keyframe_insert('color', frame=k); s.case.inner_to(.55*(1-.55*dusk), k); s.pa.light(72.5, 0., .5*(1-.6*dusk), .4, k)
        # Dot's light: the fourth note on the page, then the key she played, then the black one beside it
        a = ss(T+3.8, T+4.2, t)*(1-ss(T+5.9, T+6.3, t)); q = tk([(T+7.95, 0.), (T+9.1, 1.)], t); b = ss(cut.KEYS+.05, cut.KEYS+.40, t)*(1-ss(cut.AGAIN-.05, cut.AGAIN, t)); page = t < cut.KEYS-.1; p = s.nt if page else s.c5*(1-q)+s.cs*q; src = np.array([s.nt[0]+9., -70., 6.]) if page else np.array([p[0]+15., -64., -14.]); aim_spot(s.pool, src, p, k); s.pool.data.spot_size = RAD(4.4 if page else 4.8); s.pool.data.keyframe_insert('spot_size', frame=k); energy(s.pool, 150000.*a+190000.*b, k)
        bt = sum(math.exp(-(t-q_)*4.5)*(t >= q_) for q_, n in s.PNn if 0 <= t-q_ < 1.2)
        s.life(t, k, 2.7+1.9*bt*(.5 if t < cut.RIGHT-.2 else 1.)-1.3*ss(cut.WRONG, cut.WRONG+.12, t)*(1-ss(cut.WRONG+.8, cut.WRONG+1.4, t))+1.3*ss(L_f, L_f+.4, t), 4.6); eye(s.dot, k, .15+.73*ss5(T+2.3, T+2.65, t))
        lo, tg, v = s.cam('room', t); s.pass_(lo, tg, -(s.V*.95/3-s.come(t)), k, t < T+.8)
    PNn = [(q, n) for q, n in scenes_base.PN['notes'] if n >= 69]
# =================================================================== 6. dinner: one move, from the doorway to the table, and on the beat down to Dot
class Dinner(scenes_base.Dinner):
    def __init__(s):
        [sys.path.append(q) for q in (ROOT+'/sets', ROOT+'/sets', ROOT+'/sets') if q not in sys.path]; importlib.import_module('set_night9').dark_table(); scenes_base.Dinner.__init__(s); D, N, S_, E_ = cut.DUSK, cut.SONG, cut.DROP, cut.END_SONG
        s.A = cues((D-1, .5, .05, -60), (D+2.3, .95, .14, 200), (D+4.4, .8, .10, -60), (D+4.95, 1.0, .15, -80), (D+6.9, .75, .06, -60), (N+2.05, 1.0, .15, 20), (N+3.1, .7, .03, -60), (S_, .95, .02, -60), (E_, .7, .06, -80), w=1.5, z=.55); s.duskl = area('duskl', (70, 120, 90), (0, 0, 0), (120, 90), 0., (.34, .50, 1.)); s.duskl.visible_glossy = False
        mg_ = (*s.mug, 5.6); T = (0, 0, 3.); fo = (0, -4.2, 3.9); s.K = dict(
            table=keys((D-1., vw(30, 128, -62, 16.4, T, 8., fo, .59, .60)), (D+.5, vw(30, 121, -65, 16., T, 8., fo, .585, .60)), (D+4.8, vw(34, 88, -77, 17., T, 8., fo, .54, .585)), (D+6., vw(34, 84, -80, 17., T, 8., fo, .54, .585))),
            answer=keys((D+4., dv(.255, 60, -66, 15.5, .47, .56, 5.)), (D+4.7, dv(.26, 60, -67.5, 15., .47, .56, 5.)), (cut.LOUD, dv(.325, 60, -80, 11.4, .48, .56, 5.)), (cut.LOUD+1., dv(.34, 60, -83, 11., .48, .56, 5.))),
            loud=keys((cut.LOUD-1., vw(38, 74, -78, 24., T, 8., fo, .52, .57)), (cut.LOUD, vw(38, 71, -80, 23.6, T, 8., fo, .52, .57)), (S_, vw(38, 62, -86, 22.4, T, 8., fo, .51, .565)), (S_+1.6, vw(38, 47, -93, 18.4, T, 7., fo, .50, .56)), (S_+2.6, vw(38, 42, -96, 17., T, 7., fo, .50, .56))),
            cup=keys((S_+.8, vw(85, 36, -84, 56, mg_, 5.6, mg_, .47, .50)), (S_+1.5, vw(85, 34.6, -81, 57.5, mg_, 5.6, mg_, .47, .50)), (S_+2.6, vw(85, 31.5, -74, 61, mg_, 5.6, mg_, .47, .50)), (S_+3.4, vw(85, 30, -70, 63, mg_, 5.6, mg_, .47, .50))),
            crumbs=keys((S_+1.8, vw(90, 36, -42, 8., (3.2, -5.8, 2.), 5., (3.6, -7., .6), .5, .5)), (S_+2.5, vw(90, 34.6, -44, 7.8, (3.1, -5.8, 2.), 5., (3.6, -7., .6), .5, .5)), (S_+3.6, vw(90, 32, -50, 7., (2.8, -5.8, 2.), 5., (3.4, -7.2, .6), .5, .5)), (S_+4.4, vw(90, 31, -53, 7., (2.7, -5.8, 2.), 5., (3.4, -7.2, .6), .5, .5))),
            front=keys((S_+2.7, vw(35, 28.4, -96, 5.4, (0, 0, 3.6), 5.6, (0, -4.4, 3.4), .5, .60)), (S_+3.5, vw(35, 27.4, -98.5, 5., (0, 0, 3.6), 5.6, (0, -4.4, 3.4), .5, .60)), (cut.BED+.1, vw(35, 21.8, -112, 3.4, (0, 0, 3.6), 5., (-1.2, -4.2, 3.4), .5, .60)), (cut.BED+1.2, vw(35, 20.6, -115.5, 3., (0, 0, 3.6), 5., (-1.6, -4.1, 3.4), .5, .60))))
        for o in s.pend: o.visible_glossy = False
        s.mugc = []; c9 = s.coffee.data.materials[0].node_tree; next(n for n in c9.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (.010, .0042, .0018, 1); e9, a9 = RAD(52), RAD(104); at9 = np.array(mg_)+70*np.array([math.cos(e9)*math.cos(a9), math.cos(e9)*math.sin(a9), math.sin(e9)]); s.cupl = area('cupl', tuple(at9), mg_, (34, 20), 0., (1., .80, .56)); only(s.cupl, [s.coffee], 'coffeeonly')
    def shutter(s, t, shot): return .5
    def act(s, t, k):
        D, N, S_, E_ = cut.DUSK, cut.SONG, cut.DROP, cut.END_SONG; low = .35+.65*float(t >= S_+1.5-1e-3); [hide(o, cut.fr(S_+2.5) <= round(t*24) < cut.fr(S_+3.5), k) for o in s.mugc]
        on = ss(D+.62, D+1.0, t); energy(s.duskl, 60000.*(1-.75*on), k); small = ss(N-.02, N+.15, t)*(1-ss(S_-.12, S_-.05, t)); big = float(S_-.01 <= t < E_-.012); bt = (t-S_) % .5; tail = math.exp(-max(0., t-E_)*3.)*(t >= E_-.012); last = math.exp(-5.*max(0., t-E_))*(t >= E_-.012); s.S.pendant_at(on*(1+.10*(big*math.exp(-5*bt)+last)), k)
        hit = math.exp(-5.*bt); energy(s.party, big*(2600.+11500.*hit)+tail*2600.+last*11500., k); energy(s.cupl, big*(1500.+2600.*hit), k); energy(s.fill, (big*(9000.+9000.*hit)+tail*9000.+last*9000.)*low, k)
        (l0, r0) = s.sp0; w_ = big*math.exp(-6.*bt); s.spoon.location = (l0[0], l0[1], l0[2]+.32*w_*abs(math.sin(bt*30))); s.spoon.rotation_euler = (r0[0]+.10*w_*math.sin(bt*52), r0[1]+.035*w_*math.sin(bt*61), r0[2]+.03*w_*math.sin(bt*37)); key(s.spoon, 'location', k); key(s.spoon, 'rotation_euler', k)
        # the ring is the volume: a third of the circle while it plays quietly, all of it when he asks
        dial = tk([(N-.15, 1.), (N+.35, .34), (N+3.15, .34), (S_-.08, 1.)], t); full = dial > .995; st = RAD(-90.-122.); rev = (t-S_)*1.7; hd = big; a = -math.pi/2-TAU*rev
        lv = 2.2+small*(.9+.5*math.exp(-6.*bt))+big*(2.6+7.0*math.exp(-5.5*bt))+tail*2.6+last*7.; p_ = pol(math.degrees(a), RING[0]+.45, RING[1]+1.5); s.sp.location = p_; key(s.sp, 'location', k); energy(s.sp, 165.*hd, k)
        ring(s.dot, k, t, lv*(1-hd*.62), 4.4*(1-.8*hd), dot_a=48.*hd, dot_th=(a+math.pi) % TAU-math.pi, dot_w=.18, **(dict(draw_len=7.) if full else dict(draw_th=st, draw_len=TAU*dial, head_a=5.)))
        w = math.sin(TAU*(t-S_)/1.0); up = (small*.12+big*.55)*math.sin(math.pi*min(1, bt/.36)) if bt < .36 else 0.
        pose(s.dot, k, t, s.A, up=up, crook=(.10*big*w, RAD(-28-90))); eye(s.dot, k, .15+.6*ss(D+5.0, D+5.3, t)*(1-ss(S_, S_+.3, t))); am = small*.45+big*1.; s.wph.default_value = 52.*(t-75.); s.wam.default_value = am*(.7+1.5*math.exp(-5*bt)); s.wph.keyframe_insert('default_value', frame=k); s.wam.keyframe_insert('default_value', frame=k)
        for o, x, y, z, e, dl, rv in s.hop: u = (bt-dl) % .5; T_ = .16+.13*e; h = (small*.35+big*1.9)*e*4*max(0., (u/T_)*(1-u/T_)) if u < T_ else 0.; n = math.floor((t-S_-dl)/.5); q = (n+min(1., u/T_))*(small+big); o.location = (x, y, z*.38+h); o.rotation_euler = tuple(rv*q*1.3); key(o, 'location', k); key(o, 'rotation_euler', k)
# =================================================================== 7. good night
class NightRoom(Free):
    """a room with one lamp; it goes out while nobody is in it"""
    hand = .05
    def __init__(s, cls, i, P): s.load('set_night9', cls, 'nine'); s.i = i; s.P = dict(r=[(cut.ROOMS[i]-.1, *P[0]), (cut.ROOMS[i]+1.35, *P[1])])
    def act(s, t, k): s.S.light(1-ss5(cut.ROOMS[s.i]+.44, cut.ROOMS[s.i]+.90, t), k)
class NightLiving(NightRoom):
    def __init__(s): NightRoom.__init__(s, 'Living9', 1, [((14., -112., 34.), (-43., 58., 15.), 32, 9.), ((11., -105., 33.), (-43., 58., 15.), 32, 9.)])
class NightHall(NightRoom):
    def __init__(s): NightRoom.__init__(s, 'Hall9', 2, [((344., -46., 15.), (343., 80., -3.), 33, 9.), ((343., -40., 14.6), (342., 80., -3.), 33, 9.)])
    def act(s, t, k): NightRoom.act(s, t, k); s.S.bolt(eio(clamp((t-cut.ROOMS[2]-.72)/.26), 1.8), k)
