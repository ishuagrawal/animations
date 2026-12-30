"""Camera, body language and light of the voice. Time is always film seconds."""
from base import *
import json; sys.path.insert(0, ROOT); import lines as lines_, cut
FPS = 24; CAMS = {}
def pol(az, r, z): a = math.radians(az); return np.array([r*math.cos(a), r*math.sin(a), z])
C0 = np.array([0, 0, 2.75])
def energy(o, v, k): o.data.energy = v; o.data.keyframe_insert('energy', frame=k)
def aim_at(cam, k, loc, fwd_to, lens, fstop, focus, roll=0., sx=.5, sy=.5, t=None, tag=None):
    """camera at loc; the point fwd_to sits at (sx, sy) of the picture, measured from the top left"""
    loc = np.array(loc, float); f = np.array(fwd_to, float)-loc; f /= np.linalg.norm(f); up = np.array([0, 0, 1.]); r = np.cross(f, up); r = r/np.linalg.norm(r) if np.linalg.norm(r) > 1e-4 else np.array([1., 0, 0]); r = -r if tag == 'up' and r[0] < 0 else r; u = np.cross(r, f)      # straight down: do not turn over when it passes the middle
    a, b = math.atan((sx-.5)*36/lens), math.atan((.5-sy)*20.25/lens)                                     # turn away from the point so that it lands off centre
    f2 = f*math.cos(a)-r*math.sin(a); r2 = r*math.cos(a)+f*math.sin(a); f3 = f2*math.cos(b)-u*math.sin(b); u3 = u*math.cos(b)+f2*math.sin(b); r3 = r2*math.cos(roll)+u3*math.sin(roll); u4 = u3*math.cos(roll)-r2*math.sin(roll)
    M = Matrix((( r3[0], u4[0], -f3[0]), (r3[1], u4[1], -f3[1]), (r3[2], u4[2], -f3[2]))); q = M.to_quaternion(); cam.rotation_mode = 'QUATERNION'
    if cam.rotation_quaternion.dot(q) < 0: q.negate()
    cam.location = loc; cam.rotation_quaternion = q; cam.data.lens = lens; cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = fstop; cam.data.dof.focus_distance = max(.5, float(np.dot(np.array(focus, float)-loc, f3)))
    for p in ('location', 'rotation_quaternion'): key(cam, p, k)
    for p in ('lens',): cam.data.keyframe_insert(p, frame=k)
    cam.data.dof.keyframe_insert('aperture_fstop', frame=k); cam.data.dof.keyframe_insert('focus_distance', frame=k)
    if tag is not None: CAMS.setdefault(tag, {})[round(t*FPS)] = dict(loc=[float(x) for x in loc], q=[q.w, q.x, q.y, q.z], lens=float(lens), focus=float(cam.data.dof.focus_distance), fstop=float(fstop))
def tk(keys, t):
    """value(s) at t through [(t, v)]; for a take that starts or ends at speed, give a key outside its range"""
    T = [k[0] for k in keys]; V = [np.atleast_1d(np.asarray(k[1], float)) for k in keys]                       # monotone cubic: a held value stays held, nothing overshoots its key
    if t <= T[0]: r = V[0]
    elif t >= T[-1]: r = V[-1]
    else:
        i = max(j for j in range(len(T)) if T[j] <= t); h = T[i+1]-T[i]; u = (t-T[i])/h
        def m(j):
            if j == 0 or j == len(T)-1: return np.zeros_like(V[0])
            h0, h1 = T[j]-T[j-1], T[j+1]-T[j]; a, b = (V[j]-V[j-1])/h0, (V[j+1]-V[j])/h1; w0, w1 = 2*h1+h0, h1+2*h0; ok = a*b > 0
            return np.where(ok, (w0+w1)/(w0/np.where(ok, a, 1.)+w1/np.where(ok, b, 1.)), 0.)
        r = (2*u**3-3*u*u+1)*V[i]+(u**3-2*u*u+u)*h*m(i)+(-2*u**3+3*u*u)*V[i+1]+(u**3-u*u)*h*m(i+1)
    return float(r[0]) if len(r) == 1 else r
def brake(t, t0, d, v0, v1=0.):
    """distance still to go at t for something arriving at speed v0 at t0 and slowed to v1 over d seconds (0 afterwards, plus v1 drift)"""
    u = min(1., max(0., (t-t0)/d)); s_ = v0*d*(u-u**2+u**3/3) if False else (v0-v1)*d*(u-u*u+u**3/3); full = (v0-v1)*d/3; return full-s_
def surge(t, t0, d, v1, v0=0.):
    """distance covered at t by something that starts moving at t0 and reaches speed v1 after d seconds"""
    u = max(0., (t-t0)/d); return (v1-v0)*d*(u**3/3) if u <= 1 else (v1-v0)*d*(1/3+(u-1))
class Acting:
    """what the body wants, as cues (t, lift, lean, towards degrees), turned into motion by a damped spring"""
    def __init__(s, cues, w=TAU*1.35, z=.62):
        s.t0 = cues[0][0]-.5; s.P = []; x = None; v = np.zeros(3); j_ = 0; n = int((cues[-1][0]+8-s.t0)*240)
        for i in range(n):
            t = s.t0+i/240
            while j_+1 < len(cues) and cues[j_+1][0] <= t: j_ += 1
            _, li, le, az = cues[j_]; a = math.radians(az); g = np.array([li, le*math.cos(a), le*math.sin(a)]); x = g.copy() if x is None else x; v = v+(w*w*(g-x)-2*z*w*v)/240; x = x+v/240
            if i % 10 == 0: s.P.append(x.copy())
        s.P = np.array(s.P)
    def at(s, t): u = max(0, min(len(s.P)-1.001, (t-s.t0)*24)); i = int(u); f = u-i; return s.P[i]*(1-f)+s.P[i+1]*f
def wavread(p):
    b = open(p, 'rb').read(); i = b.index(b'data')+8; return np.frombuffer(b[i:i+(len(b)-i)//4*4], np.float32)
_P = json.load(open(ROOT+'/audio/voice.json')) if os.path.exists(ROOT+'/audio/voice.json') else {}
def _voice():
    n = int(200*FPS); e = np.zeros(n)
    for id, t, who, *r in lines_.L:
        if who != 'dot' or id not in _P: continue
        x = wavread(ROOT+'/'+_P[id]['file']); h = 48000//FPS; q = np.array([np.sqrt(np.mean(x[i:i+h]**2)) for i in range(0, max(1, len(x)-h), h)]); q /= q.max()+1e-9; a = round(_P[id].get('at', t)*FPS); e[a:a+len(q)] = np.maximum(e[a:a+len(q)], q)
    return np.convolve(e, [.25, .5, .25], 'same')
VOICE = _voice()
def talk(t): u = max(0, min(len(VOICE)-2, t*FPS)); i = int(u); return float(VOICE[i]*(1-u+i)+VOICE[i+1]*(u-i))
def pose(d, k, t, A, up=0., crook=(0., 0.), breathe=1.):
    """body from its cues, plus a small nod to its own voice; crook = (tilt, towards) while it is knocked askew"""
    l, gx, gy = A.at(t); e = talk(t); gx += breathe*.008*math.sin(t*.9)+crook[0]*math.cos(crook[1]); gy += breathe*.008*math.sin(t*1.1)-e*.020*math.sin(t*6.3)+crook[0]*math.sin(crook[1]); l = max(0, l+breathe*.015*math.sin(t*1.9)+up+e*.03); m = min(math.hypot(gx, gy), .02+l*.235); d.pose(l, m, math.atan2(gy, gx) if m > 1e-5 else -math.pi/2, 0, k)
def ring(d, k, t, base=2.2, voice=2.2, **kw): d.light(k, level=base+voice*talk(t), **{**dict(draw_len=7., head_a=0., dot_a=0., wave_a=0., split=0.), **kw})
def eye(d, k, x): device.set_iris(d.blades, max(0., min(1., x)), k)
KICKS = getattr(lines_, 'KICKS', [])
def kick(t, dec=7.): 
    q = [t-a for a in KICKS if a <= t < a+.5]; return math.exp(-q[-1]*dec) if q else 0.
