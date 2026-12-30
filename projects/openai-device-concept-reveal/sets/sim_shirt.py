"""python sets/sim_shirt.py SEED [seed ...]    a T-shirt straight out of the washer, dropped on the bench with its neck towards Dot -> cache/tee11_<seed>.npz"""
import sys, os, math, re; import numpy as np; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.environ.setdefault('NUMBA_NUM_THREADS', '6')
src = open(R+'/sets/set_laundry.py').read(); a = src.index('def sims():'); b = src.index("    if need('heap.npz'):"); body = src[a:b].split('\n', 2)[2]; body = '\n'.join(l[4:] if l.startswith('    ') else l for l in body.split('\n')); hd = src[src.index('import sys, os, math, subprocess'):src.index('# =====================================================================  PART 1')]
exec(hd+'\nF8 = np.float64\n'+body, globals())
NECK = np.array([-15.0, 1.6]); DIR = math.radians(-14.); L = 60.; FX = np.array([math.cos(DIR), math.sin(DIR)]); SX = np.array([FX[1], -FX[0]]); AT = NECK-FX*(L-34.)*.80   # the middle of the back of the neck, where the neck points, the middle of the shirt
def tee11(h, W=47, sl=15):
    """like tee(), with a neck that is higher at the back"""
    w = W/2; a = np.linspace(0, math.pi, 13); nk = [(8.6*math.cos(q), L-1-4.4*math.sin(q)) for q in a]; c0, c1 = (w+sl-2, L-27), (w+sl+2, L-15); poly = [(-w, 0), (w, 0), (w, L-21), c0, c1]+nk+[(-c1[0], c1[1]), (-c0[0], c0[1]), (-w, L-21)]
    def op(x, y):
        x = abs(x); d = np.array(c1)-c0; k = np.clip(((x-c0[0])*d[0]+(y-c0[1])*d[1])/(d@d), 0, 1); return y < .02 or math.hypot(x-c0[0]-k*d[0], y-c0[1]-k*d[1]) < .02 or (x < 8.5 and y > L-7)
    return panel_mesh(poly, h, op)
def one(seed, h=.55, sq=(.70, .66), secs=3.4):
    """thrown down: squeezed together by a hoop that closes and opens again, the back of the neck stays where it is, then whatever lies past the edge falls over it"""
    g = tee11(h, 47, 13); U = g['uv']; r = np.random.default_rng(seed); W = World(); u = U[:, 0]; v = U[:, 1]-34.; f, s = FX, SX; AT = NECK-FX*(L-34.)*sq[1]
    p = r.uniform(0, 6.28, 8); lam = (r.uniform(12, 16), r.uniform(13, 18), r.uniform(6, 8)); amp = np.array([3.4, 3.0, .9]); d_n = np.hypot(u, U[:, 1]-(L-3.)); calm = 1-.90*np.exp(-(d_n/12.5)**4)
    z = calm*(amp[0]*np.sin(6.283*(v*.9+u*.4+3.*np.sin(u*.11+p[0]))/lam[0]+p[1])+amp[1]*np.sin(6.283*(u+.45*v+3.*np.sin(v*.12+p[2]))/lam[1]+p[3])+amp[2]*np.sin(6.283*(u*.7-v)/lam[2]+p[4]))
    x_ = u*sq[0]+2.2*np.sin(v*.14+p[5]); y_ = v*sq[1]+2.0*np.sin(u*.13+p[6]); ar = np.clip(np.abs(u)-20, 0, None); y_ = y_-ar*np.where(u > 0, .95, .30); x_ = x_-np.sign(u)*ar*np.where(u > 0, .75, .25)
    side = np.where(g['side'] == .5, .5, np.where(g['side'] == 0, 1., 0.)); P = np.c_[AT+y_[:, None]*f+x_[:, None]*s, 9.+z+side*1.3]
    nk = np.exp(-(d_n/10.)**2)*(g['side'] == 0); P[:, :2] -= (nk*4.2)[:, None]*f; P[:, 2] += nk*1.6
    # the ribbed neck keeps its shape while the rest is thrown about: an open oval, the back edge flat on the bench, the front edge drooping towards the hem
    nb = np.nonzero((np.abs(u) < 10.4) & (U[:, 1] > L-9.) & (g['hem'] < 3.))[0]; ub, vb, fb = u[nb], U[nb, 1]-(L-5.4), g['side'][nb] < .4; w_ = np.clip(1-(ub/9.8)**2, 0, 1); q = np.zeros((len(nb), 3)); q[:, :2] = NECK+(vb*.93-np.where(fb, 4.6*w_, 0.))[:, None]*f+(ub*.93)[:, None]*s; q[:, 2] = np.where(fb, .55+1.35*w_**.5+.35*np.sin(ub*.5+p[1]), .42+.12*np.sin(ub*.7+p[3])); back = nb
    fps = 24; nf = int(secs*fps)+3; tt = np.arange(nf)/fps; pp = q[None]*1.+(P[back]-q)[None]*np.clip(1-tt/.5, 0, 1)[:, None, None]; pw = np.where(tt < 2.7, .16, 0.)[:, None]*np.ones((1, len(back)))
    W.add(g, P, .62*h, c_be=3.2e-6*(1/h)**2, name='tee', crinkle=.020, seed=seed)
    o = W.run(secs, 30, boxes=[(-90, 90, EDGE, 60, -4, 0, .5)], cyl=(AT[0]+2.*f[0], AT[1]+2.*f[1], .28), Rt=([0, .1, 1.3, 1.9, 9], [36, 36, 18.5, 20.5, 60]), front=([0, 2.0, 2.01, 9], [-45, -45, EDGE, EDGE]), fs=.30, ft=.5, vmax=140., zfloor=-88., damp=1.5, pins=(back, pp, pw))[-1]
    np.savez_compressed(f'{R}/cache/tee11_{seed}.npz', X=o.astype(np.float32), **{k: g[k] for k in ('uv', 'F', 'hem', 'alg', 'seam', 'side', 'bd')}); return o, g
def edges_of(D):
    """the outline of the shirt: sewn edges and open ones, as neighbour pairs"""
    F = D['F']; side = D['side']; bd = D['bd'].astype(bool); E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]), 1); U_, n = np.unique(E, axis=0, return_counts=True); open_ = U_[n == 1]; sew = U_[(side[U_[:, 0]] == .5) & (side[U_[:, 1]] == .5)]; return open_, sew
def hem_smooth(X, D, passes=26):
    """the pattern was cut along a square grid, which leaves teeth on slanting edges: draw the outline smooth, and what lies next to it a little"""
    open_, sew = edges_of(D); X = X.astype(float).copy(); n = len(X); F = D['F']
    for E, k in ((sew, passes), (open_, passes)):
        i = np.r_[E[:, 0], E[:, 1]]; j = np.r_[E[:, 1], E[:, 0]]; c = np.bincount(i, minlength=n).astype(float); on = c >= 2
        for q in range(k): M = np.stack([np.bincount(i, X[j, a], n) for a in range(3)], 1)/np.maximum(c, 1)[:, None]; w = .55 if q % 2 == 0 else -.50; X[on] += w*(M[on]-X[on])
    b = np.zeros(n, bool); b[np.unique(np.r_[open_.ravel(), sew.ravel()])] = True; E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]); i = np.r_[E[:, 0], E[:, 1]]; j = np.r_[E[:, 1], E[:, 0]]; c = np.bincount(i, minlength=n).astype(float); near = (np.bincount(i, b[j].astype(float), n) > 0) & ~b
    for q in range(6): M = np.stack([np.bincount(i, X[j, a], n) for a in range(3)], 1)/np.maximum(c, 1)[:, None]; w = .45 if q % 2 == 0 else -.38; X[near] += w*(M[near]-X[near])
    return X
def smooth_files(seed):
    D = {k: v for k, v in np.load(f'{R}/cache/tee11_{seed}.npz').items()}; import struct; b = open(f'{R}/cache/tee11_lift_{seed}.pc2', 'rb').read(); n, m = struct.unpack('<i', b[16:20])[0], struct.unpack('<i', b[28:32])[0]; A = np.frombuffer(b[32:], '<f4').reshape(m, n, 3); D['X'] = hem_smooth(D['X'], D).astype(np.float32); np.savez_compressed(f'{R}/cache/tee11s_{seed}.npz', **D); pc2(f'{R}/cache/tee11s_lift_{seed}.pc2', np.stack([hem_smooth(a, D) for a in A]), 48); print('smoothed', A.shape)
def lift(seed, h=.55, fps=48, secs=1.75):
    """somebody takes hold of the middle of the shirt: up it goes and towards us, everything else hangs from the hand and follows"""
    D = np.load(f'{R}/cache/tee11_{seed}.npz'); g = {k: D[k] for k in ('uv', 'F', 'hem', 'alg', 'seam', 'side', 'bd')}; g2 = tee11(h, 47, 13); X = D['X'].astype(float); U = g['uv']; W = World(); W.add(g2, X, .62*h, c_be=3.2e-6*(1/h)**2, name='tee', crinkle=.020, seed=seed)
    nb = np.nonzero(np.hypot(U[:, 0]-1., U[:, 1]-35.) < 5.)[0]; nf = int(secs*fps)+3; tt = np.arange(nf)/fps; c = X[nb].mean(0); pp = np.zeros((nf, len(nb), 3)); goal = np.array([-9.6, -.4])-c[:2]
    for i, t in enumerate(tt):
        u = np.clip(t/.72, 0, 1); q = u*u*(3-2*u); z = 31.*q+10.*max(0., t-.60)+62.*max(0., t-.80)**2; pp[i] = c+(X[nb]-c)*(1-.75*q)+np.array([goal[0]*q, goal[1]*q, z])
    o = W.run(secs, 44, fps=fps, store=int(secs*fps), boxes=[(-90, 90, EDGE, 60, -4, 0, .5)], ell=[(0, 0, 2.6, 5.7, 5.7, 3.2)], fs=.10, ft=.12, vmax=420., zfloor=-88., damp=1.0, pins=(nb, pp, np.full((nf, len(nb)), .6)))
    A = np.concatenate([X[None], o], 0); near = lambda u, v: np.argsort((U[:, 0]-u)**2+(U[:, 1]-v)**2+1e3*(np.abs(g['side']-1) > .1))[:5]; ref = np.stack([A[:, near(*q)].mean(1) for q in ((0, 52.7), (-1.8, 52.7), (1.8, 52.7), (0, 54.4))], 1)
    pc2(f'{R}/cache/tee11_lift_{seed}.pc2', A, fps); np.savez(f'{R}/cache/tee11_lift_{seed}.npz', ref=ref, n=len(A), fps=fps); print('lift', A.shape, [(round(i/fps, 2), A[i][:, 2].min().round(1), A[i][:, 2].max().round(1)) for i in range(0, len(A), 8)])
if __name__ == '__main__':
    if sys.argv[1] == 'lift': lift(int(sys.argv[2])); smooth_files(int(sys.argv[2])); sys.exit()
    if sys.argv[1] == 'smooth': smooth_files(int(sys.argv[2])); sys.exit()
    for q in sys.argv[1:]: o, g = one(int(q)); print(q, o.min(0).round(1), o.max(0).round(1), len(o))
