"""Version 11: what is new.  Everything not redefined here comes from scenes_rooms."""
from scenes_rooms import *
import scenes_rooms
def spl(K, t, v0=None):
    """natural-looking path through keys: a cubic spline with continuous acceleration, at rest at both ends"""
    T = np.array([k[0] for k in K], float); Y = np.array([np.atleast_1d(np.asarray(k[1], float)) for k in K]); n = len(T)
    if t <= T[0]: r = Y[0]
    elif t >= T[-1]: r = Y[-1]
    else:
        h = np.diff(T); A = np.zeros((n, n)); B = np.zeros_like(Y); A[0, 0] = A[-1, -1] = 1.
        for i in range(1, n-1): A[i, i-1] = 1/h[i-1]; A[i, i] = 2*(1/h[i-1]+1/h[i]); A[i, i+1] = 1/h[i]; B[i] = 3*((Y[i]-Y[i-1])/h[i-1]**2+(Y[i+1]-Y[i])/h[i]**2)
        M = np.linalg.solve(A, B); i = max(j for j in range(n-1) if T[j] <= t); u = (t-T[i])/h[i]
        r = (2*u**3-3*u*u+1)*Y[i]+(u**3-2*u*u+u)*h[i]*M[i]+(-2*u**3+3*u*u)*Y[i+1]+(u**3-u*u)*h[i]*M[i+1]
    return float(r[0]) if len(r) == 1 else r
# =================================================================== 1. the opening of version 10, with a sunrise instead of a curtain: the whole table gets light at once, slowly; no edge of a shadow goes over it
class Open(scenes_rooms.Open):
    def act(s, t, k):
        scenes_rooms.Open.act(s, t, k); S = cut.SUN; early = .15*ss(11.4, 13.4, t); up = ss(S-.6, S+4.4, t)**1.5; soft = early+(1-early)*up; s.S.curtain_at(.955, k, soft=soft); world_at(.03+.97*soft, k); energy(s.S.sun, 30.*ss(S-.5, S+4.1, t)**1.65, k)
# =================================================================== 3. the bench: a shirt straight out of the washer; Dot, the tag and the two of them looking at each other in one picture
class Laundry(Free):
    def __init__(s):
        s.load('set_laundry11', 'Laundry11', 'eleven'); s.ev = .78; W, ST_, GO, TG, SH = cut.WHITE, cut.STOP, cut.GO, cut.TAG, cut.SHIRT; tg = np.array(s.S.tagat); s.lab = tuple(tg); f0 = (0, -4.2, 3.9)
        s.A = cues((W, .5, .04, -90), (W+1.8, .85, .12, -80), (W+3.9, .95, .15, -75), (W+5.9, .8, .10, -80), (ST_+.35, .85, .10, 200), (GO+1.05, .95, .13, 185), (TG-.05, 1.15, .23, 176), (TG+3., .9, .15, 176), w=1.3, z=.62)
        s.P = dict(bench=[
            (W-.45, (-23., -16.5, 13.5), (-28., 7., 1.4), 45, 7., (-28., 6., 2.)), (W+.05, (-22.4, -18., 14.4), (-27.6, 6.6, 1.4), 45, 7., (-28., 6., 2.)), (W+1.05, (-9., -40., 27.), (-19., 4.2, 2.0), 43, 8., (-15, 0, 3.)), (W+2.0, (3., -61., 35.), (-13.4, 3.4, 2.6), 42, 9., f0), (ST_+.3, (10., -56., 32.5), (-13., 3.4, 2.6), 42, 9., f0), (ST_+2., (13., -54., 32.), (-13., 3.4, 2.6), 42, 9., f0)],
            over=[(ST_-.6, (22.5, -25.5, 21.6), (-13.6, 2.2, 1.6), 46, 7., s.lab), (ST_+.1, (22.2, -25.3, 21.4), (-13.6, 2.2, 1.6), 46, 7., s.lab), (GO+2.6, (18.6, -21.2, 19.4), (-13.4, 1.9, 1.7), 46, 7., s.lab), (GO+4., (17., -19.6, 18.6), (-13.4, 1.8, 1.7), 46, 7., s.lab)],
            label=[(GO+1.6, (7.2, -12.4, 17.6), (tg[0]+1.1, tg[1]-.3, 2.9), 62, 8., s.lab), (GO+2.5, (6.9, -12.2, 17.4), (tg[0]+1.1, tg[1]-.3, 2.9), 62, 8., s.lab), (SH-.9, (4.4, -10.2, 16.4), (tg[0]+.8, tg[1]-.2, 3.0), 62, 8., s.lab), (SH+1., (3.4, -9.4, 16.), (tg[0]+.8, tg[1]-.2, 3.0), 62, 8., s.lab)])
        s.glow = spot('tagglow', 24., (1., .86, .66), .8); s.lp = lamp_bulb((0, 0, 6), 0., (1., .74, .50), .10); only(s.lp, own(s.dot), 'dotonly'); s.lift = area('liftl', (22, -40, 40), (-14, -2, 16), (46, 40), 0., (.96, .97, 1.)); s.lift.visible_glossy = False
        s.bounce = area('teefill', (6., -52., 46.), (-22., 5., 2.), (50, 40), 11000., (1., .97, .92)); s.bounce.visible_glossy = False; only(s.bounce, [s.S.tee], 'teeonly')
    def act(s, t, k):
        T_ = cut.SAY['o3']+.10; run = tk([(T_, 0.), (T_+.2, .03), (T_+1.0, .93), (T_+1.12, 1.)], t); six = ss(T_-.2, T_, t)*(1-ss(cut.STOP, cut.STOP+.4, t)); a = 80.-180.*run; ping = 1.2*math.exp(-max(0, t-T_-1.12)*3.5)*(t >= T_+1.12)
        ring(s.dot, k, t, (2.2+.4*ss(cut.WHITE+2., cut.WHITE+2.3, t)*(1-ss(T_-.3, T_, t)))*(1-.72*six), 4.6*(1-.75*six), dot_a=(26.+10*ping)*six, dot_th=(RAD(a)+math.pi) % TAU-math.pi, dot_w=.11+.05*ping); s.lp.location = tuple(pol(a, RING[0]+.35, RING[1]+1.0)); key(s.lp, 'location', k); energy(s.lp, (34.+26*ping)*six, k)
        pose(s.dot, k, t, s.A); eye(s.dot, k, .12+.75*ss5(cut.TAG-.1, cut.TAG+.25, t)); D = cut.SHIRT-.06; g = ss(cut.TAG+.05, cut.TAG+.75, t)*(1-ss(D-1.0, D-.8, t)); L = np.array(s.lab); aim_spot(s.glow, (1., -5.5, 15.), L, k); energy(s.glow, 1500.*g, k)
        u = t-(D-1.0); s.S.lift_at(u, k); energy(s.lift, 30000.*ss(.10, .75, u), k)
    def per_frame(s, t, q):
        """from the frame that is all cloth on, only the shirt is drawn: what comes out under its hem is the living room"""
        f = round(t*24); on = f >= cut.fr(cut.SHIRT)-4; sc = bpy.context.scene; sc.render.film_transparent = on; sc.render.image_settings.color_mode = 'RGBA' if on else 'RGB'; keep = {s.S.tee, *s.S.tagp.children}
        for o in bpy.data.objects:
            if o not in keep and o.type in ('MESH', 'CURVE'): o.is_holdout = on
# =================================================================== 4. the bookcase: over Dot's shoulder and, following its light, up to the shelf; one move
def low_books():
    """the books on the lower board, cut to the room there is under the shelf (20.3)"""
    B = sorted((o for o in bpy.data.objects if o.name.startswith('tome') and abs(o.location.z-6.8) < .01), key=lambda o: o.location.x); print('LOWBOOKS', len(B), flush=True)
    for o, h, n in zip(B, (22., 20., 21., 19., 23., 21.), (19.7, 18.3, 19.1, 17.3, 20.0, 18.8)): o.scale.z = n/h
class Floor(scenes_rooms.Floor):
    def __init__(s, state='wrong2'):
        scenes_rooms.Floor.__init__(s, state); S = cut.SHIRT; f = (0, -4., 4.); [setattr(o, 'visible_shadow', False) or setattr(o, 'visible_diffuse', False) for o in s.jparts]; [setattr(v, 'co', Vector((v.co.x, -.58, v.co.z))) for o in bpy.data.objects if o.name == 'mark' and o.type == 'MESH' and len(o.data.vertices) == 4 for v in o.data.vertices]; [setattr(o, 'visible_shadow', False) or setattr(o, 'visible_diffuse', False) for o in bpy.data.objects if o.name == 'mark']
        s.P['wide'] = [(S-1., (21., -116., 39.), (10., 44., 10.8), 31.5, 9., f), (S, (18., -110., 36.8), (10., 44., 10.8), 31.5, 9., f), (S+2., (11.5, -89., 27.4), (9.6, 46., 11.6), 31.5, 9., f), (S+3.6, (11., -80., 24.6), (10.2, 48., 12.6), 31.5, 9., (1., 4., 6.)), (S+4.7, (13., -63.5, 23.3), (13.4, 55., 16.4), 32., 10., (6., 26., 12.)), (S+5.7, (17.4, -35., 22.6), (18.4, 61., 21.4), 32.8, 11., (17., 52., 20.)), (S+6.6, (21.4, -13.5, 23.3), (22.0, 65., 25.), 33.6, 11., (22., 66., 26.)), (S+7.5, (23.2, -4., 24.1), (23., 66., 25.9), 34., 11., (22., 66., 26.)), (S+8.6, (23.4, -3., 24.4), (23.1, 66., 26.), 34., 11., (22., 66., 26.))]
class Fixed(Floor):
    def __init__(s): Floor.__init__(s, 'fixed'); low_books()
# =================================================================== 6. dinner: the last seconds of the song from across the room, and the same picture hours later
def across(t):
    """one camera for the party and for the quiet after it"""
    q = tk([(cut.DROP+3.5, 0.), (cut.MED+1.5, 1.)], t); return q
def wide_keys(): D = cut.DROP; T = (6., 6., 25.); f = (0, -4.2, 3.9); return keys((D+3.0, vw(30, 131., -86., 7.6, T, 11., f)), (D+4.5, vw(30, 129.5, -86., 7.6, T, 11., f)), (cut.MED+.2, vw(30, 119., -84.4, 7.4, T, 11., f)), (cut.MED+2., vw(30, 116.5, -84., 7.4, T, 11., f)))
class Dinner(scenes_rooms.Dinner):
    def __init__(s): scenes_rooms.Dinner.__init__(s); s.K['last'] = wide_keys(); [setattr(o, 'visible_camera', True) for o in s.pend]
    def act(s, t, k):
        scenes_rooms.Dinner.act(s, t, k); S_, E_ = cut.DROP, cut.END_SONG
        if t > S_+4.4: bt = (t-S_) % .5; hit = math.exp(-5.5*bt)*(t < E_-.012)+math.exp(-3.2*max(0., t-E_))*(t >= E_-.012); s.S.pendant_at(1.+.75*hit, k)                 # seen from across the room the whole lamp beats with the song, and with the last hit it is only a lamp again
class NightTable(Scene):
    hand = .05
    def __init__(s):
        s.load('set_night11', 'Table11', 'eleven'); s.ev = .55; E, f = cut.END_SONG, (0, -4.2, 3.9); s.A = cues((E, .5, .05, -80), (cut.NIGHTS+.10, .92, .16, -72), (cut.NIGHTS+1.6, .70, .08, -85), (cut.OUT+.5, .25, .03, -85), (cut.LAST-1.9, .03, .0, -85), w=1.1, z=.66)
        rg = (0, 0, 4.12); R_, T_ = cut.RISE, cut.TOP; s.K = dict(wide=wide_keys(), med=keys((cut.MED-1., dv(.235, 50, -73., 13.4, .53, .60, 6., f)), (cut.MED, dv(.24, 50, -74., 13.2, .53, .60, 6., f)), (cut.ROOMS[0]+.2, dv(.285, 50, -82., 11.6, .52, .59, 6., f)), (cut.ROOMS[0]+1.5, dv(.29, 50, -83., 11.4, .52, .59, 6., f))), up=[])
        T = s.S.T; s.rest = [(o, o.data.energy) for o in bpy.data.objects if o.type == 'LIGHT' and not any(o is q for q in (s.S.moon,))]; s.m0 = s.S.moon.data.energy
    def free_up(s, t):
        """the first picture of the film once more, a line of light on a horizon; then up, until the line is a ring"""
        import ending; lo, tg, sx, sy = ending.cam(t); w = ending.go(t); w = w*w*(3-2*w); return lo, tg, ending.LENS, 11., np.array([0, -4.45, 4.13])*(1-w)+np.array([0, 0, 4.12])*w, 0., sx, sy
    def shoot(s, shot, t, k, cam):
        f = getattr(s, 'free_'+shot, None)
        if f: lo, tg, lens, fs, fo, roll, sx, sy = f(t); aim_at(cam, k, lo, tg, lens, fs, fo, roll, sx, sy, t, shot)
        else: Scene.shoot(s, shot, t, k, cam)
    def act(s, t, k):
        E, N, O_, T_ = cut.END_SONG, cut.NIGHTS, cut.OUT, cut.TOP; s.S.light(1-ss5(O_, O_+.95, t), k); q = clamp((t-(N+.95))/.80); run = 0 < q < 1; e = eio(q, 1.6); th = RAD(-62.)+TAU*e; end = t > cut.LAST-.02
        lv = tk([(E, 1.5), (N, 1.5), (N+.25, 1.9), (O_, 1.7), (O_+1.4, 1.0), (cut.LAST-.05, .95)], t) if not end else tk([(cut.LAST, .95), (cut.RISE+1.0, 1.35), (cut.RISE+2.8, 2.2), (T_, 3.4), (cut.ALONE+.45, 4.4)], t)
        ring(s.dot, k, t, lv, 0., dot_a=20.*math.sin(math.pi*min(1, q))**.6*run, dot_th=(th+math.pi) % TAU-math.pi, dot_w=.055); eye(s.dot, k, .45*(1-ss5(O_+.2, O_+.9, t))); pose(s.dot, k, t, s.A, breathe=.5*(1-ss(O_, O_+1.5, t)))
        g = (1-ss(cut.RISE-.2, T_-.4, t))**2 if end else 1.; energy(s.S.moon, s.m0*g*(1. if end else .36+.64*ss5(O_, O_+.95, t)), k); world_at(g, k)
        if end: [energy(o, 0. if o in (s.S.bounce,) else e_*g, k) for o, e_ in s.rest if not (o.parent and o.parent.name.startswith('pendant')) and o not in (s.S.bounce,)]; s.S.light(0., k)
class End(NightTable):
    """from above nothing hangs between the camera and the ring"""
    def __init__(s):
        NightTable.__init__(s); bpy.context.view_layer.update(); n = 0
        for o in bpy.data.objects:
            if o.type in ('MESH', 'CURVE'):
                P = [o.matrix_world @ Vector(c) for c in o.bound_box]
                if min(p.z for p in P) > 30 and min(math.hypot(p.x, p.y) for p in P) < 75: o.visible_camera = False; n += 1
        for o in bpy.data.objects:
            if o.name.startswith('tag') and o.type == 'MESH' and len(o.data.vertices) > 20: o.hide_render = True                        # against the light the cloth tag looks like a chip in the outline
class NightRoom(scenes_rooms.NightRoom): pass
class NightLiving(NightRoom):
    def __init__(s): NightRoom.__init__(s, 'Living9', 0, [((14., -112., 34.), (-43., 58., 15.), 32, 9.), ((10.5, -104., 32.8), (-43., 58., 15.), 32, 9.)]); low_books()
class NightHall(NightRoom):
    """first the lock, then the lamp"""
    def __init__(s): NightRoom.__init__(s, 'Hall9', 1, [((330., -31., 17.), (331., 80., 3.), 34, 9.), ((328., -23., 16.6), (329., 80., 3.4), 34, 9.)])
    def act(s, t, k): R_ = cut.ROOMS[1]; s.S.light(.72*(1-ss5(R_+1.05, R_+1.5, t)), k); s.S.bolt(eio(clamp((t-R_-.42)/.40), 1.8), k)
class NightBed(Free):
    """the lamp goes out, the shade comes down: the house closes its eyes"""
    hand = .05
    def __init__(s):
        s.load('set_night9', 'Bedroom', 'nine'); s.hidden = [o for o in bpy.data.objects if any(c.name.startswith('dot') for c in o.users_collection)]; [setattr(o, 'hide_render', True) for o in s.hidden]; [setattr(c, 'hide_render', True) for c in bpy.data.collections if c.name.startswith('dot')]; R_ = cut.ROOMS[2]; s.P = dict(r=[(R_-.2, (51., 12., 14.6), (-20., 1.5, 17.5), 32, 9., (-30., 0, 10.)), (cut.LAST+.6, (45.5, 9., 14.4), (-20., 1.5, 17.5), 32, 9., (-30., 0, 10.))])
    def act(s, t, k): R_ = cut.ROOMS[2]; s.S.lamp_all(1-ss5(R_+.45, R_+.95, t), k); s.S.shade_at(.18+.82*eio(clamp((t-R_-.75)/1.85), 1.35), k); s.S.sky_at(0., k)
