"""The band: plucked-string bass, clavinet and wah guitar (Karplus-Strong), sampled horns, strings and drums (CC0), synthetic hats and claps. 120 BPM, A minor pentatonic over Am7 / C / D9 / Fmaj7."""
import sys, os; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [R+'/audio', R]
from kit import *; import math, functools
BT = .5; E16 = BT/4; rs = np.random.default_rng(21)
def sat(x, d=1.5): return np.tanh(x*d)/np.tanh(d)
def brush(v=.5): n = int(.16*SR); t = np.arange(n)/SR; k = np.zeros(n); q = note('sn_tap', 0, .10, .5, .05)[:n]; k[:len(q)] = q; return (hp(rs.standard_normal(n), 1700)*np.exp(-t*26)*np.minimum(1, t/.006)*.16+k*.8)*v
CH = dict(Am=(45, (57, 60, 64, 67)), D=(38, (54, 60, 64, 69)), C=(48, (55, 60, 64, 67)), F=(41, (57, 60, 64, 69)), G=(43, (55, 59, 62, 67)), Em=(40, (55, 59, 62, 64)), A6=(45, (57, 61, 64, 66, 71)))
HOOK = (64, 67, 69, 72)
