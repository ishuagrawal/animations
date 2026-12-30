"""the last move of the film, one curve for everything: from the line of light on its horizon, up and away, until the ring is the o of the name.
Nothing in the picture ever goes back: the ring only gets smaller, the camera only climbs.  Used by the renderer (camera) and by the join (drawn ring), so both agree to a part of a pixel"""
import math, numpy as np
import cut
FRONT = np.array([0., -4.402, 4.13]); LENS = 50.; W, H = 1920., 1080.
X_ = 212.; LEFT = 960-(1.01+.22+1.+.15+.58)*X_/2; BASE = 540+X_/2+6; OX, OY = LEFT+(1.01+.22+.5)*X_, BASE-X_/2      # size and place of the o in the word
LONG = cut.END-cut.LAST-.1; D0, D1 = 7.6, 4.402*(W*LENS/36)/(X_/2)                                                                     # how long it takes; first and last distance
_x = np.linspace(0, 1, 4001); _v = _x**1.25*(1-_x)**5.; _u = np.r_[0, np.cumsum((_v[1:]+_v[:-1])/2)]; _u /= _u[-1]
def go(t): return float(np.interp((t-cut.LAST)/LONG, _x, _u))                                                         # 0 .. 1: starts from rest, long landing
def cam(t):
    """-> place of the camera, the point it holds on to, where that point sits in the picture"""
    u = go(t); el = math.radians(11.9+78.1*u**1.35); d = D0*(D1/D0)**u; c = np.array([0., -4.32*(1-u), 4.13]); loc = c+d*np.array([0., -math.cos(el), math.sin(el)])
    y0 = 556.; y1 = OY+X_/2; return loc, FRONT, .5+(OX/W-.5)*u**2, (y0+(y1-y0)*u)/H
def basis(t):
    """the same picture the renderer's aim_at makes"""
    loc, to, sx, sy = cam(t); f = to-loc; f = f/np.linalg.norm(f); r = np.array([1., 0, 0]); u = np.cross(r, f); a, b = math.atan((sx-.5)*36/LENS), math.atan((.5-sy)*20.25/LENS)
    f2 = f*math.cos(a)-r*math.sin(a); r2 = r*math.cos(a)+f*math.sin(a); f3 = f2*math.cos(b)-u*math.sin(b); u3 = u*math.cos(b)+f2*math.sin(b); return loc, r2, u3, f3
def ring(t, R=4.402, z=4.13):
    """the ring in the picture: centre x, y, half width, half height"""
    loc, r, u, f = basis(t); a = np.linspace(0, 2*np.pi, 361); P = np.stack([R*np.cos(a), R*np.sin(a), 0*a+z], 1)-loc; k = W*LENS/36; q = P@f; ok = q > .3; x, y = W/2+k*(P@r)[ok]/q[ok], H/2-k*(P@u)[ok]/q[ok]; return (x.max()+x.min())/2, (y.max()+y.min())/2, (x.max()-x.min())/2, (y.max()-y.min())/2, y.max(), y.min()
if __name__ == '__main__':
    p = None
    for i in range(0, 60):
        t = cut.LAST+i*.2; q = ring(t); l, *_ = cam(t); print(f'{t:7.2f} u {go(t):.3f} loc {l[1]:6.1f} {l[2]:6.1f} centre {q[0]:7.1f} {q[1]:7.1f} half {q[2]:7.1f} {q[3]:6.1f} front {q[4]:6.1f} back {q[5]:7.1f}')
