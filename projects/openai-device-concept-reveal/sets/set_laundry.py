"""The laundry room: painted bench (scenes 04, 13, 16, 17, 18) and the wooden step with the dog bowl (scene 11).

    Laundry(state)   'morning' | 'morning_sock' | 'fight' | 'evening'
        shirt_at(t, k)          t = seconds after 17.0: the hem on the lens is drawn up and away; 0 .. 1.5, out of frame from .45
        sock_at(t, k)           t = seconds after the sock leaves the hand: enters frame .10, slaps the bench at SOCK_HIT = .17, still by .7
        sock_flop(t, k)         t = seconds after the set-down (69.5): one hop, slides over the edge, gone by .55
        globe_at(level, k)      1 = on, .05 = ember, 2 = flare; the lamp, its light and so its reflection move together
        coffee_at(t, kicks, k)  rings on the coffee; t and kicks in the same seconds; mirror-smooth before the first kick
        shirt_off(k)            takes the shirt away (it only lives in the first half second of 04)
    Step(state)      '1' | '2' | '3'
        kibble_at(t, k)         t = seconds after the scoop tips: first piece lands .13, crash .2 - .5, at rest by 1.3
        bowl_at(t, k)           the bowl rocking and turning to rest, about 1.7 s in state 3
    k = Blender frame to key (None = only pose). A state may carry a time for a still: 'morning_t0.12', 'evening_t0.1' (seconds after the first kick), '2_t0.25'.

SAFE CAMERA AZIMUTHS   morning: -130 .. -60 (the heap is only finished on its right and front flank, toe view -140 .. -105);  morning_sock: -95 .. -30;
fight: -80 .. -10 and lower than 40 degrees;  evening: -125 .. -50;  Step: -100 .. -80. The wall behind the camera is plain. Bench edge y = EDGE = -7.2.

PART 1 is a small cloth solver (position based, numba) that runs OUTSIDE Blender, once, and leaves its results in cache/lau_*.  By hand:  python sets/set_laundry.py bake"""
import sys, os, math, subprocess
import numpy as np
ROOT_ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CD = ROOT_+'/cache/lau_'; VPY = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/.venv/bin/python'; EDGE = -7.2; SOCK_HIT = .17
TIN = (-10.6, 5.4, 4.5, 0., 8.2, .25)          # the enamel tin of clothes pegs: x, y, r, z0, z1, rounding

# =====================================================================  PART 1: cloth, outside Blender
def sims():
    """defines the solver and bakes whatever is missing"""
    import time; os.environ.setdefault('NUMBA_NUM_THREADS', '5')
    from numba import njit, prange; from scipy.ndimage import map_coordinates, gaussian_filter; from scipy.spatial import cKDTree
    F8 = np.float64
    @njit(fastmath=True, parallel=True)
    def solve(x, v, w, ci, cj, rest, comp, thick, sub, dt, nfr, store, g, bx, rnd, cyl, Rt, fy, cylo, tin, ell, fr_self, fr_stat, mu, pinid, pinpos, pinw, grp, vmax, damp, every, zfloor):
        """x,v (n,3); constraints ci,cj,rest,comp; thick per particle; bx boxes [(x0,x1,y0,y1,z0,z1,r)], cyl container (cx,cy,R0,topen,rate,zlow) , ell static ellipsoids [(cx,cy,cz,rx,ry,rz)] keep out"""
        n = len(x); out = np.zeros((store, n, 3), np.float32); so = 0; h = dt/sub; m = len(ci); xp = x.copy(); rp = x.copy(); mt = thick.max(); inv = 1./mt
        T = 2*n+1; start = np.zeros(T+1, np.int64); ent = np.zeros(n, np.int64); key = np.zeros(n, np.int64)
        P0 = 73856093; P1 = 19349663; P2 = 83492791; nn = np.zeros((n, 48), np.int32); nc = np.zeros(n, np.int32)
        x0 = rnd
        for f in range(nfr):
            for s in range(sub):
                t = (f+s/sub)*dt
                if s % every == 0:
                    # neighbours within 1.6 thickness, reused for a few substeps
                    R = 1.5*mt; iv = 1./R; start[:] = 0
                    for i in range(n):
                        a = int(math.floor(x[i,0]*iv)); b = int(math.floor(x[i,1]*iv)); c = int(math.floor(x[i,2]*iv)); k = ((a*P0) ^ (b*P1) ^ (c*P2)) % T; key[i] = k; start[k] += 1
                    q = 0
                    for k in range(T): q += start[k]; start[k] = q
                    start[T] = q
                    for i in range(n): start[key[i]] -= 1; ent[start[key[i]]] = i
                    for i in prange(n):
                        nc[i] = 0; a = int(math.floor(x[i,0]*iv)); b = int(math.floor(x[i,1]*iv)); c = int(math.floor(x[i,2]*iv))
                        for da in range(-1, 2):
                            for db in range(-1, 2):
                                for dc in range(-1, 2):
                                    k = (((a+da)*P0) ^ ((b+db)*P1) ^ ((c+dc)*P2)) % T
                                    for e in range(start[k], start[k+1]):
                                        j = ent[e]
                                        if j <= i: continue
                                        dx = x[i,0]-x[j,0]; dy = x[i,1]-x[j,1]; dz = x[i,2]-x[j,2]; d2 = dx*dx+dy*dy+dz*dz
                                        if d2 < R*R and nc[i] < 48:
                                            ok = True
                                            for z in range(nc[i]):
                                                if nn[i,z] == j: ok = False
                                            if ok: nn[i,nc[i]] = j; nc[i] += 1
                for i in range(n):
                    if w[i] == 0.: xp[i] = x[i]; continue
                    v[i,2] -= g*h; sp = math.sqrt(v[i,0]**2+v[i,1]**2+v[i,2]**2)
                    if sp > vmax: v[i] *= vmax/sp
                    for d in range(3): xp[i,d] = x[i,d]; x[i,d] += v[i,d]*h
                for p in range(len(pinid)):
                    i = pinid[p]; ft = min((f+(s+1)/sub), pinpos.shape[0]-1.0001); a = int(ft); u = ft-a
                    if pinw[a, p] > 0:
                        for d in range(3): tg = pinpos[a,p,d]*(1-u)+pinpos[a+1,p,d]*u; x[i,d] += (tg-x[i,d])*pinw[a,p]
                ih = 1./(h*h)
                for cc in range(m):
                    c = cc if s & 1 else m-1-cc
                    i = ci[c]; j = cj[c]; ws = w[i]+w[j]
                    if ws == 0: continue
                    dx = x[i,0]-x[j,0]; dy = x[i,1]-x[j,1]; dz = x[i,2]-x[j,2]; L = math.sqrt(dx*dx+dy*dy+dz*dz)
                    if L < 1e-9: continue
                    k = -(L-rest[c])/(ws+comp[c]*ih)/L
                    a = k*w[i]; b = k*w[j]; x[i,0] += dx*a; x[i,1] += dy*a; x[i,2] += dz*a; x[j,0] -= dx*b; x[j,1] -= dy*b; x[j,2] -= dz*b
                for i in range(n):
                    for e in range(nc[i]):
                        j = nn[i,e]; ws = w[i]+w[j]
                        if ws == 0: continue
                        md = .5*(thick[i]+thick[j]); dx = x[i,0]-x[j,0]; dy = x[i,1]-x[j,1]; dz = x[i,2]-x[j,2]; d2 = dx*dx+dy*dy+dz*dz
                        if d2 >= md*md or d2 < 1e-12: continue
                        if grp[i] == grp[j]:
                            rx = x0[i,0]-x0[j,0]; ry = x0[i,1]-x0[j,1]; rz = x0[i,2]-x0[j,2]; r2 = rx*rx+ry*ry+rz*rz
                            if r2 < md*md:
                                if d2 >= r2: continue
                                md = math.sqrt(r2)
                        L = math.sqrt(d2); k = (md-L)/L/ws; a = k*w[i]; b = k*w[j]
                        x[i,0] += dx*a; x[i,1] += dy*a; x[i,2] += dz*a; x[j,0] -= dx*b; x[j,1] -= dy*b; x[j,2] -= dz*b
                        for d in range(3):
                            vi = x[i,d]-xp[i,d]; vj = x[j,d]-xp[j,d]; av = .5*(vi+vj)
                            if w[i] > 0: x[i,d] += (av-vi)*fr_self
                            if w[j] > 0: x[j,d] += (av-vj)*fr_self
                Rc = Rt[f]+(Rt[f+1]-Rt[f])*(s/sub)
                if len(bx): bx[0,2] = fy[f]
                for i in range(n):
                    if w[i] == 0: continue
                    hit = False; hh = thick[i]*.5
                    if Rc < 90.:
                        dx = x[i,0]-cyl[0]; dy = x[i,1]-cyl[1]; r = math.sqrt(dx*dx+dy*dy)
                        Rz = Rc*max(.5, 1-cyl[2]*max(0., x[i,2])/30.)
                        if r > Rz: x[i,0] = cyl[0]+dx/r*Rz; x[i,1] = cyl[1]+dy/r*Rz
                    if cylo[2] > 0:
                        dx = x[i,0]-cylo[0]; dy = x[i,1]-cylo[1]; r = math.sqrt(dx*dx+dy*dy)
                        if r < cylo[2] and r > 1e-6: x[i,0] = cylo[0]+dx/r*cylo[2]; x[i,1] = cylo[1]+dy/r*cylo[2]
                    for q in range(len(bx)):
                        # rounded box signed distance
                        r = bx[q,6]; cx = .5*(bx[q,0]+bx[q,1]); cy = .5*(bx[q,2]+bx[q,3]); cz = .5*(bx[q,4]+bx[q,5]); ax = .5*(bx[q,1]-bx[q,0])-r; ay = .5*(bx[q,3]-bx[q,2])-r; az = .5*(bx[q,5]-bx[q,4])-r
                        px = x[i,0]-cx; py = x[i,1]-cy; pz = x[i,2]-cz; qx = abs(px)-ax; qy = abs(py)-ay; qz = abs(pz)-az; ox = max(qx, 0.); oy = max(qy, 0.); oz = max(qz, 0.); lo = math.sqrt(ox*ox+oy*oy+oz*oz); sd = lo+min(max(qx, max(qy, qz)), 0.)-r-hh
                        if sd < 0:
                            if lo > 1e-9: nx = ox/lo*(1 if px > 0 else -1); ny = oy/lo*(1 if py > 0 else -1); nz = oz/lo*(1 if pz > 0 else -1)
                            else:
                                nx = ny = nz = 0.
                                if qz >= qx and qz >= qy: nz = 1. if pz > 0 else -1.
                                elif qy >= qx: ny = 1. if py > 0 else -1.
                                else: nx = 1. if px > 0 else -1.
                            x[i,0] -= nx*sd; x[i,1] -= ny*sd; x[i,2] -= nz*sd; hit = True
                            if mu > 0:
                                tx = x[i,0]-xp[i,0]; ty = x[i,1]-xp[i,1]; tz = x[i,2]-xp[i,2]; dn = tx*nx+ty*ny+tz*nz; tx -= dn*nx; ty -= dn*ny; tz -= dn*nz; tl = math.sqrt(tx*tx+ty*ty+tz*tz)
                                if tl > 1e-12: k = min(1., -mu*sd/tl); x[i,0] -= tx*k; x[i,1] -= ty*k; x[i,2] -= tz*k
                    for q in range(len(tin)):
                        rr = tin[q,5]; dx = x[i,0]-tin[q,0]; dy = x[i,1]-tin[q,1]; r = math.sqrt(dx*dx+dy*dy)+1e-9; cz = .5*(tin[q,3]+tin[q,4]); hz = .5*(tin[q,4]-tin[q,3])-rr; pz = x[i,2]-cz; a = r-(tin[q,2]-rr); b = abs(pz)-hz; oa = max(a, 0.); ob = max(b, 0.); lo = math.sqrt(oa*oa+ob*ob); sd = lo+min(max(a, b), 0.)-rr-hh
                        if sd < 0:
                            if lo > 1e-9: na = oa/lo; nz = ob/lo*(1 if pz > 0 else -1)
                            elif a > b: na = 1.; nz = 0.
                            else: na = 0.; nz = 1. if pz > 0 else -1.
                            x[i,0] -= na*dx/r*sd; x[i,1] -= na*dy/r*sd; x[i,2] -= nz*sd; hit = True
                    for q in range(len(ell)):
                        px = (x[i,0]-ell[q,0])/(ell[q,3]+hh); py = (x[i,1]-ell[q,1])/(ell[q,4]+hh); pz = (x[i,2]-ell[q,2])/(ell[q,5]+hh); r = math.sqrt(px*px+py*py+pz*pz)
                        if r < 1 and r > 1e-6: k = 1/r; x[i,0] = ell[q,0]+px*k*(ell[q,3]+hh); x[i,1] = ell[q,1]+py*k*(ell[q,4]+hh); x[i,2] = ell[q,2]+pz*k*(ell[q,5]+hh); hit = True
                    if x[i,2] < zfloor+hh: x[i,2] = zfloor+hh; hit = True
                    if hit:
                        for d in range(3): x[i,d] -= (x[i,d]-xp[i,d])*fr_stat
                dm = math.exp(-damp*h)
                for i in range(n):
                    if w[i] == 0: v[i] = 0.; continue
                    for d in range(3): v[i,d] = (x[i,d]-xp[i,d])/h*dm
            if f >= nfr-store: out[so] = x.astype(np.float32); so += 1
        return out



    def panel_mesh(poly, h, open_fn, layers=2, scale=1., jitter=0., seed=0):
        """poly: closed outline [(x,y)]; open_fn(x,y)->True where front and back stay apart (hem, cuffs, neck). -> dict"""
        P = np.asarray(poly, float); n = len(P); lo, hi = P.min(0), P.max(0)
        nx, ny = int(round((hi[0]-lo[0])/h))+1, int(round((hi[1]-lo[1])/h))+1; gx = np.linspace(lo[0], hi[0], nx); gy = np.linspace(lo[1], hi[1], ny); X, Y = np.meshgrid(gx, gy, indexing='ij')
        A, B = P, np.roll(P, -1, 0)
        def dist(p):
            d = B-A; L2 = (d*d).sum(1); t = np.clip(((p[:, None]-A[None])*d[None]).sum(-1)/L2[None], 0, 1); q = A[None]+t[..., None]*d[None]; D = np.linalg.norm(p[:, None]-q, axis=-1); k = D.argmin(1); i = np.arange(len(p)); return D[i, k], q[i, k], k
        def inside(p):
            c = np.zeros(len(p), bool)
            for a, b in zip(A, B):
                k = ((a[1] > p[:, 1]) != (b[1] > p[:, 1])); 
                if a[1] != b[1]: c ^= k & (p[:, 0] < (b[0]-a[0])*(p[:, 1]-a[1])/(b[1]-a[1])+a[0])
            return c
        G = np.stack([X, Y], -1).reshape(-1, 2); D, Q, K = dist(G); IN = inside(G) | (D < h*.45); IN = IN.reshape(nx, ny); cell = IN[:-1, :-1] & IN[1:, :-1] & IN[1:, 1:] & IN[:-1, 1:]
        # a vertex must belong to a cell
        use = np.zeros((nx, ny), bool); use[:-1, :-1] |= cell; use[1:, :-1] |= cell; use[1:, 1:] |= cell; use[:-1, 1:] |= cell
        nb4 = np.zeros((nx, ny), int); nb4[:-1, :-1] += cell; nb4[1:, :-1] += cell; nb4[1:, 1:] += cell; nb4[:-1, 1:] += cell; bd = use & (nb4 < 4)
        G2 = G.copy(); f = bd.ravel(); near = f & (D < h*1.1); G2[near] = Q[near]; idx = -np.ones(nx*ny, int); idx[use.ravel()] = np.arange(use.sum()); U = G2[use.ravel()]; m = len(U); b = bd.ravel()[use.ravel()]; opn = np.array([open_fn(*p) for p in U]) & b
        ci, cj = np.nonzero(cell); I = lambda i, j: idx[i*ny+j]; F = np.stack([I(ci, cj), I(ci+1, cj), I(ci+1, cj+1), I(ci, cj+1)], -1)
        E = set(); quad = []
        for a, bb, c, d in F: E.update(tuple(sorted(e)) for e in ((a, bb), (bb, c), (c, d), (d, a))); 
        st = np.array(sorted(E)); sh = np.vstack([F[:, [0, 2]], F[:, [1, 3]]]); be = []
        ii, jj = np.nonzero(use)
        for di, dj in ((1, 0), (0, 1)):
            k = (ii+2*di < nx) & (jj+2*dj < ny); a, c = ii[k], jj[k]; q = use[a+di, c+dj] & use[a+2*di, c+2*dj]; be.append(np.stack([I(a[q], c[q]), I(a[q]+2*di, c[q]+2*dj)], -1))
        be = np.vstack(be); hd = np.full(m, 99.); al = np.zeros(m); sd = np.full(m, 99.)
        # distance to open edges and to seams, along the pattern
        s_ = np.linspace(0, 1, 2000, endpoint=False); L = np.r_[0, np.cumsum(np.linalg.norm(B-A, axis=1))]; O = np.stack([np.interp(s_*L[-1], L, np.r_[P[:, 0], P[0, 0]]), np.interp(s_*L[-1], L, np.r_[P[:, 1], P[0, 1]])], -1); op = np.array([open_fn(*p) for p in O])
        if op.any(): hd, k = cKDTree(O[op]).query(U); al = (s_[op]*L[-1])[k]
        if (~op).any(): sd, _ = cKDTree(O[~op]).query(U)
        if layers == 1: return dict(uv=U, F=F, st=st, sh=sh, be=be, hem=hd, alg=al, seam=np.full(m, 99.), side=np.zeros(m), bd=b)
        # the back: same pattern, sharing the sewn edge
        mp = np.arange(m); sew = b & ~opn; fr = np.nonzero(~sew)[0]; mp = np.where(sew, mp, 0); mp[fr] = m+np.arange(len(fr)); U2 = np.vstack([U, U[fr]]); q = lambda a: np.vstack([a, mp[a]])
        F2 = np.vstack([F, mp[F][:, ::-1]]); st2 = np.unique(np.sort(q(st), 1), axis=0); return dict(uv=U2, F=F2, st=st2, sh=q(sh), be=q(be), hem=np.r_[hd, hd[fr]], alg=np.r_[al, al[fr]], seam=np.r_[sd, sd[fr]], side=np.r_[np.where(sew, .5, 0), np.ones(len(fr))], bd=np.r_[b, b[fr]])

    class World:
        def __init__(s): s.X, s.C, s.th, s.grp, s.parts, s.n, s.w, s.V = [], [], [], [], [], 0, [], []
        def add(s, g, pos, thick, c_st=0., c_sh=2e-6, c_be=2e-5, name='', mass=1., vel=(0, 0, 0), rest=None, crinkle=0., seed=0):
            """rest: 3d rest positions for measuring lengths (pattern by default)"""
            R = rest if rest is not None else np.c_[g['uv'], np.zeros(len(g['uv']))]; r = np.random.default_rng(seed); o = s.n
            for k, c in (('st', c_st), ('sh', c_sh), ('be', c_be)):
                e = g[k]; L = np.linalg.norm(R[e[:, 0]]-R[e[:, 1]], axis=1); 
                if crinkle and k != 'be': L = L*(1+r.normal(0, crinkle, len(L)))
                s.C.append((e+o, L, np.full(len(e), c)))
            n = len(pos); s.X.append(pos); s.V.append(np.tile(np.asarray(vel, float), (n, 1))); s.th.append(np.full(n, thick)); s.grp.append(np.full(n, len(s.parts))); s.w.append(np.full(n, 1./mass)); s.parts.append((name, o, o+n, g)); s.n += n; return o
        def run(s, seconds, sub=30, fps=24, store=1, g=981., boxes=(), cyl=(0, 0, 0), Rt=None, front=None, keep=(0, 0, 0), tin=(), ell=(), fs=.12, ft=.35, mu=0., pins=None, vmax=90., damp=.6, every=4, zfloor=-1e6, seed=0):
            r = np.random.default_rng(seed); E = np.vstack([c[0] for c in s.C]); L = np.concatenate([c[1] for c in s.C]); K = np.concatenate([c[2] for c in s.C]); 
            X = np.vstack(s.X).astype(F8).copy(); V = np.vstack(s.V).astype(F8).copy(); rest0 = np.vstack([np.c_[q[3]['uv'], q[3]['side']*.0+np.where(q[3]['side'] == 1, 1e3, 0)] if q[3] is not None else np.zeros((q[2]-q[1], 3)) for q in s.parts]).astype(F8)
            nf = int(round(seconds*fps)); pid, ppos, pw = pins if pins else (np.zeros(0, np.int64), np.zeros((2, 0, 3)), np.zeros((2, 0))); t0 = time.time()
            o = solve(X, V, np.concatenate(s.w).astype(F8), E[:, 0].astype(np.int64), E[:, 1].astype(np.int64), L.astype(F8), K.astype(F8), np.concatenate(s.th).astype(F8), sub, 1./fps, nf, store, float(g), np.array(boxes, F8).reshape(-1, 7), rest0, np.array(cyl, F8), np.full(nf+2, 999.) if Rt is None else np.interp(np.arange(nf+2)/fps, *Rt).astype(F8), (np.full(nf+2, boxes[0][2] if len(boxes) else 0.) if front is None else np.interp(np.arange(nf+2)/fps, *front)).astype(F8), np.array(keep, F8), np.array(tin, F8).reshape(-1, 6), np.array(ell, F8).reshape(-1, 6), fs, ft, float(mu), np.asarray(pid, np.int64), np.asarray(ppos, F8), np.asarray(pw, F8), np.concatenate(s.grp).astype(np.int64), float(vmax), float(damp), every, float(zfloor))
            print(f'sim {s.n} points, {len(E)} links, {nf} frames, {time.time()-t0:.1f}s', flush=True); s.last = X, V; return o

    def tee(h, W=46, L=62, sl=16):
        w = W/2; a = np.linspace(0, math.pi, 13); nk = [(9*math.cos(q), L-1-7.5*math.sin(q)) for q in a]; c0, c1 = (w+sl-2, L-27), (w+sl+2, L-15); poly = [(-w, 0), (w, 0), (w, L-21), c0, c1]+nk+[(-c1[0], c1[1]), (-c0[0], c0[1]), (-w, L-21)]
        def op(x, y): 
            x = abs(x); d = np.array(c1)-c0; k = np.clip(((x-c0[0])*d[0]+(y-c0[1])*d[1])/(d@d), 0, 1); return y < .02 or math.hypot(x-c0[0]-k*d[0], y-c0[1]-k*d[1]) < .02 or (x < 8.9 and y > L-10)
        return panel_mesh(poly, h, op)
    def case(h, W=47, L=70): return panel_mesh([(0, 0), (W, 0), (W, L), (0, L)], h, lambda x, y: y < .02 and 0.02 < x < W-.02)
    def towel(h, W=42, L=70): return panel_mesh([(0, 0), (W, 0), (W, L), (0, L)], h, lambda x, y: True, 1)
    def crumple(g, c, z, seed, sq=.62, turn=None, lam=(9, 15)):
        """thrown down in a bunch: shrunk sideways, the length taken up by waves"""
        r = np.random.default_rng(seed); U = g['uv']-g['uv'].mean(0); a = r.uniform(0, math.tau) if turn is None else turn; q = U@np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]).T; l = r.uniform(*lam, 2); p = r.uniform(0, 7, 4); s = math.sqrt(max(0, 1/sq**2-1)*2)
        Z = sum(s*l[i]/math.tau*np.sin(math.tau*(q[:, i]+2.2*np.sin(q[:, 1-i]*.17+p[i]))/l[i]+p[2+i])*.62 for i in (0, 1)); t = r.uniform(-.2, .2, 2); return np.c_[q*sq+c, z+Z+q@t*sq+(g['side']-.5)*.9]

    LEG, FOOT, HB, TURN = 9.5, 11.5, 2.95, math.radians(68)      # a child's sock, flat width 6
    def sock_grid(nu=48, h=.27, a0=.75):
        """inflated sock standing in its own plane: x across the flat, y down the leg then the foot turns to +x. -> P[nu,nv,3], s along"""
        R = 3.6; L = LEG+R*TURN+FOOT; nv = int(round(L/h))+1; s = np.linspace(0, L, nv); P = np.zeros((nu, nv, 3)); t = np.linspace(0, math.tau, 2001)
        for j, q in enumerate(s):
            if q < LEG: c = np.array([0, -q]); th = -math.pi/2
            elif q < LEG+R*TURN: f = (q-LEG)/R; c = np.array([R-R*math.cos(f), -LEG-R*math.sin(f)]); th = -math.pi/2+f
            else: f = TURN; e = np.array([R-R*math.cos(f), -LEG-R*math.sin(f)]); th = -math.pi/2+f; c = e+(q-LEG-R*TURN)*np.array([math.cos(th), math.sin(th)])
            n = np.array([-math.sin(th), math.cos(th)]); k = max(0., (q-(L-3.4))/3.4); b = HB*(1-.72*(1-math.sqrt(max(0, 1-k**2.2)))); a = a0*(1-.85*k**3)
            hl = math.exp(-((q-LEG-R*TURN*.5)/3.)**2)*.7
            E = np.stack([b*np.cos(t), a*np.sin(t)], -1); d = np.r_[0, np.cumsum(np.hypot(*np.diff(E, axis=0).T))]; u = np.interp(np.arange(nu)/nu*d[-1], d, t); lat = b*np.cos(u); lat = lat-hl*np.clip(-np.cos(u), 0, 1)
            P[:, j, :2] = c+n*lat[:, None]; P[:, j, 2] = a*np.sin(u)
        return P, s
    def grid_garment(P, close=True):
        nu, nv = P.shape[:2]; I = lambda i, j: (i % nu)*nv+j; i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij'); f = lambda di, dj: np.stack([I(i, j)[:, :nv-dj].ravel(), I(i+di, j+dj)[:, :nv-dj].ravel()], -1) if dj else np.stack([I(i, j).ravel(), I(i+di, j).ravel()], -1)
        st = np.vstack([f(1, 0), f(0, 1)]); sh = np.vstack([f(1, 1), np.stack([I(i+1, j)[:, :-1].ravel(), I(i, j+1)[:, :-1].ravel()], -1)]); be = np.vstack([f(2, 0), np.stack([I(i, j)[:, :-2].ravel(), I(i, j+2)[:, :-2].ravel()], -1)])
        if close: q = np.arange(1, nu//2); st = np.vstack([st, np.stack([I(q, nv-1), I(nu-q, nv-1)], -1)])
        F = np.stack([I(i, j)[:, :-1], I(i+1, j)[:, :-1], I(i+1, j)[:, :-1]+1, I(i, j)[:, :-1]+1], -1).reshape(-1, 4); return dict(uv=P.reshape(-1, 3)[:, :2], side=np.zeros(nu*nv), st=st, sh=sh, be=be, F=F, dim=(nu, nv))
    def stitches(P, nw=112, nc=270, rib=.045, s=None):
        """[nu,nv,3] coarse sock -> wales x courses, ribbed"""
        P = np.stack([gaussian_filter(P[..., k], (.85, .85), mode=('wrap', 'nearest')) for k in range(3)], -1); nu, nv = P.shape[:2]; U, V = np.meshgrid(np.arange(nw)/nw*nu, np.linspace(0, nv-1, nc), indexing='ij'); Q = np.pad(P, ((4, 4), (0, 0), (0, 0)), 'wrap'); G = np.stack([map_coordinates(Q[..., k], [U+4, V], order=3, mode='nearest') for k in range(3)], -1); X = np.roll(G, -1, 0)-np.roll(G, 1, 0); Y = np.gradient(G, axis=1); N = np.cross(X, Y); N /= np.linalg.norm(N, axis=-1)[..., None]+1e-9
        w = np.arange(nw); v = np.linspace(0, 1, nc); r = np.where((w//2) % 2 == 0, 1., -1.)[:, None]*np.interp(v, [0, .10, .88, .92, 1], [1.2, 1., 1., 0, 0])[None]; seam = .05*np.exp(-((v-.905)/.006)**2); return G+N*(rib*r+seam[None])[..., None], N

    def make_heap(h=.6, seed=3, sub=30, secs=5.):
        """six things dropped one after another over a soft core, held in a wide hoop while they settle, then the bench edge takes effect"""
        W = World(); C0 = np.array([-29.5, 8.]); L = [('towel', towel(h, 50, 84), (0, 0), .8), ('tee', tee(h), (3, 1), .6), ('towel2', towel(h, 40, 62), (-2, -3), .65), ('tee2', tee(h, 38, 50, 13), (2, -1), .6), ('tee3', tee(h, 44, 60), (-6, 5), .55)]
        for i, (n, g, o, sq) in enumerate(L): W.add(g, crumple(g, C0+o, 26+i*10.5, seed*31+i+(i > 0), sq), .78*h, c_be=(1.5e-6 if 'towel' in n else 5e-6)*(1/h)**2, name=n, crinkle=.012, seed=i+(i > 0))
        o = W.run(secs, sub, boxes=[(-90, 90, EDGE, 60, -4, 0, .5)], cyl=(*C0, .28), Rt=([0, .05, 1.0, 2.2, 2.8, 9], [48, 48, 25, 25, 22, 22]), front=([0, 3.4, 3.41, 9], [-45, -45, EDGE, EDGE]), ell=[(C0[0], C0[1], 0, 13.5, 13.5, 17), (C0[0]-3, C0[1]+3, 12, 8, 8, 13)], keep=(0, 0, 6.8), fs=.30, ft=.5, vmax=140., zfloor=-88., damp=1.5)[-1]
        o[:, 2] = np.where(o[:, 2] > 0, o[:, 2]*1.28, o[:, 2]); return W, o
    def lay_sock(P, toe, dirn, up):
        """put the sock so its toe is at `toe`, the foot points along dirn, its flat faces up"""
        d = np.array(dirn, float); d /= np.linalg.norm(d); u = np.array(up, float); u -= d*(u@d); u /= np.linalg.norm(u); w = np.cross(u, d); th = -math.pi/2+TURN; f = np.array([math.cos(th), math.sin(th)]); q = P.reshape(-1, 3); e = P[:, -1].mean(0); r = q-e; al = r[:, :2]@f; ac = r[:, :2]@np.array([-f[1], f[0]]); return np.array(toe)+al[:, None]*d+ac[:, None]*w+r[:, 2:3]*u
    def toe_sim(XH, E=(-16.2, 4.3, 9.9), d=(.80, -.52, -.12), up=(.2, .0, .95), out=7.3, h=.6, secs=1.6, hs=.25, nu=50):
        W = World(); near = np.linalg.norm(XH-np.array(E), axis=1) < 16; XN = XH[near].astype(float); W.X = [XN]; W.V = [np.zeros_like(XN)]; W.th = [np.full(len(XN), .78*h)]; W.grp = [np.zeros(len(XN), int)]; W.w = [np.zeros(len(XN))]; W.parts = [('heap', 0, len(XN), None)]; W.n = len(XN)
        P, s = sock_grid(nu, hs, .62); g = grid_garment(P); D = np.array(d, float); D /= np.linalg.norm(D); q = lay_sock(P, np.array(E)+D*out, D, up); o = W.add(g, q, .24, c_be=8e-6, name='sock', rest=P.reshape(-1, 3)); j = np.arange(len(q)) % P.shape[1]; w = W.w[-1]; w[j < P.shape[1]*(1-(out+.6)/s[-1])] = 0
        R = W.run(secs, 40, boxes=[], fs=.25, vmax=60., damp=4., every=2); return P.shape, R[-1][o:].astype(float)
    def euler(P, yaw, pitch, roll):
        c, s = math.cos(yaw), math.sin(yaw); Z = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); c, s = math.cos(pitch), math.sin(pitch); Y = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); c, s = math.cos(roll), math.sin(roll); X = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); return P@(Z@Y@X).T
    def throw(hs=.27, nu=48, aim=(-7.7, -3.6, 1.), T=.17, v=(30, 85, -45), spin=(0, 0, 0), yaw=1.75, pitch=.25, roll=.2, secs=1.5, fps=96, sub=22, seed=1, spin_w=(2., 6., 3.)):
        start = np.array(aim)-np.array(v)*T+[0, 0, .5*981*T*T]; P, s = sock_grid(nu, hs, .55); g = grid_garment(P); q = P.reshape(-1, 3); q = q-q.mean(0); x = euler(q, yaw, pitch, roll); r = np.random.default_rng(seed); x = x+.5*np.sin(q[:, [1, 0, 1]]*.35+[0, 1, 2]); vel = np.cross(np.array(spin_w), x)+np.array(v); W = World(); W.add(g, x+np.array(start), .24, c_be=1.2e-5, name='sock', rest=q); W.V[0] = vel
        a = np.array([(-90, 90, -7.2, 60, -3.4, 0, .45)]); o = W.run(secs, sub, fps=fps, store=int(secs*fps), boxes=a, ell=[(0, 0, 2.4, 5.2, 5.2, 2.4)], fs=.35, ft=.01, mu=1.6, vmax=500., zfloor=-88., damp=2.5, every=2); return P.shape, o
    def flop(X0, secs=1.0, fps=96, sub=22, v=(1, -11, 32)):
        P, s = sock_grid(48, .27, .55); g = grid_garment(P); W = World(); x = X0.astype(float); W.add(g, x, .24, c_be=1.2e-5, name='sock', rest=P.reshape(-1, 3)); r = x-x.mean(0); W.V[0] = np.cross(np.array([-1.5, 0, 1.0]), r)+np.array(v)*np.clip((x[:, 2:3]+6)/6, 0, 1)
        return W.run(secs, sub, fps=fps, store=int(secs*fps), boxes=[(-90, 90, -7.2, 60, -3.4, 0, .45)], ell=[(0, 0, 2.4, 5.2, 5.2, 2.4)], fs=.06, ft=.0, mu=.5, vmax=500., zfloor=-88., damp=.6, every=2)
    def hang(secs=1.8):
        """the sock over the rim of a tin, held by a peg: foot outside, leg inside among the pegs"""
        P, s = sock_grid(48, .27, .55); g = grid_garment(P); q = P.reshape(-1, 3); nu, nv, _ = P.shape; j = np.arange(len(q)) % nv; S = s[j]; c = P.mean(0)[j]; T = np.gradient(P.mean(0), axis=0)[j]; T /= np.linalg.norm(T, axis=1)[:, None]; lat = ((q-c)[:, :2]*np.stack([-T[:, 1], T[:, 0]], -1)).sum(1); th = q[:, 2]
        f = math.radians(-68); D = np.array([math.cos(f), math.sin(f)]); Sx = np.array([-D[1], D[0]]); r0 = 17.6; a = S-r0      # a > 0 hangs outside
        out = np.where(a > 0, TIN[2]+.9+th, TIN[2]+.9+a); z = np.where(a > 0, TIN[4]+.9-a, TIN[4]+.9+th); W = World(); x = np.c_[TIN[0]+D[0]*out+Sx[0]*lat, TIN[1]+D[1]*out+Sx[1]*lat, z]; W.add(g, x, .24, c_be=1.0e-5, name='sock', rest=q); pid = np.nonzero((np.abs(a) < .9) & (np.abs(lat) < .7))[0]; nf = int(secs*96)+3; tgt = np.array([TIN[0], TIN[1], 0])+np.r_[D*(TIN[2]+.05), TIN[4]+.18]; pp = np.repeat((x[pid]*.35+(tgt+np.c_[Sx[0]*lat[pid], Sx[1]*lat[pid], 0*lat[pid]])*.65)[None], nf, 0); pw = np.full((nf, len(pid)), .3)
        o = W.run(secs, 22, fps=96, boxes=[(-90, 90, -7.2, 60, -3.4, 0, .45)], tin=[TIN], ell=[(0, 0, 2.4, 5.2, 5.2, 2.4)], fs=.2, ft=.01, mu=.8, vmax=300., zfloor=-88., damp=3., every=2, pins=(pid, pp, pw)); return P.shape, o[-1]
    def shirt_panel(h, W=54, L=78):
        """body of a shirt laid flat: shirt-tail hem, side seams, shoulders, neck; the sleeves are separate and stay out of frame"""
        w = W/2; b = [(x, 7.5*(1-math.cos(math.pi*x/w))/2*1. if abs(x) < w else 7.5) for x in np.linspace(-w, w, 25)]; a = np.linspace(0, math.pi, 9); poly = b+[(w, L-24), (w-3, L-14), (w-4, L-4)]+[(8*math.cos(q), L-1-5*math.sin(q)) for q in a]+[(-w+4, L-4), (-w+3, L-14), (-w, L-24)]
        return panel_mesh(poly, h, lambda x, y: y < 7.51 and abs(x) < w-.1 or (abs(x) < 7.9 and y > L-8))
    def shirt(h=.8, secs=1.6, y0=-45., z0=20., x0=-1., sub=30, fps=48):
        g = shirt_panel(h); U = g['uv']; n = len(U); L = 78; dep = 5.5*np.clip((L-6-U[:, 1])/14, 0, 1)*np.sqrt(np.clip(1-(U[:, 0]/27.5)**2, 0, 1)); s = np.where(g['side'] == 1, 1, np.where(g['side'] == .5, 0, -1)); r = np.random.default_rng(2)
        P = np.c_[U[:, 0]*.86+x0, y0+s*dep+1.6*np.sin(U[:, 0]*.42+.6)*np.clip((L-U[:, 1])/60, 0, 1), U[:, 1]+z0]; W = World(); W.add(g, P, .6, c_be=3e-6/h**2, name='shirt', crinkle=.008); top = np.nonzero((U[:, 1] > L-9) & (np.abs(U[:, 0]) < 22))[0]
        # hang for a second, then two hands-breadths of the front hem are drawn up and back over the camera
        hem = np.nonzero((g['hem'] < 3.2) & (U[:, 1] < 9) & (U[:, 0] > -26) & (U[:, 0] < 26))[0]; pid = np.r_[top, hem]; pre = 1.2; nf = int((secs+pre)*fps)+3; tt = np.arange(nf)/fps-pre; k = np.clip((tt+.02)/.33, 0, 1.6); lift = np.where(k < 1, k*k*(3-2*k), 1+.06*(k-1)); pos = np.repeat(P[pid][None], nf, 0); q = P[hem]
        a = lift[:, None]*math.radians(122); Rr = 27.; pos[:, len(top):, 1] = q[None, :, 1]+Rr*np.sin(a)*.8; pos[:, len(top):, 2] = q[None, :, 2]+Rr*(1-np.cos(a))*1.25; pos[:, len(top):, 0] = q[None, :, 0]*(1-.25*lift[:, None])-6*lift[:, None]
        pw = np.zeros((nf, len(pid))); pw[:, :len(top)] = 1; pw[:, len(top):] = np.where(tt > -.06, .35, 0)[:, None]
        o = W.run(secs+pre, sub, fps=fps, store=int(secs*fps)+1, boxes=[], fs=.05, vmax=700., damp=1.6, pins=(pid, pos, pw)); return W, g, o

    def pc2(fp, A, fps):
        import struct
        with open(fp, 'wb') as f: f.write(struct.pack('<12siiffi', b'POINTCACHE2\0', 1, A.shape[1], 0., 1., len(A))); f.write(np.asarray(A, '<f4').tobytes())
    def need(n): return not os.path.exists(CD+n)
    def shirt_file(h=.8):
        W, g, o = shirt(h); np.savez_compressed(CD+'shirt2.npz', X=o[0].astype(np.float32), **{k: g[k] for k in ('uv', 'F', 'hem', 'alg', 'seam', 'side')}); pc2(CD+'shirt2.pc2', o, 48)
    if need('heap.npz'):
        W, X = make_heap(); D = dict(n=np.array([p[0] for p in W.parts]), X=X.astype(np.float32), s=np.array([p[1] for p in W.parts]+[W.n]))
        for n, a, b, g in W.parts:
            for k in ('uv', 'F', 'hem', 'alg', 'seam', 'side'): D[f'{n}_{k}'] = g[k]
        np.savez_compressed(CD+'heap.npz', **D)
    if need('toe_b.npy'): sh, S = toe_sim(np.load(CD+'heap.npz')['X']); np.save(CD+'toe_b.npy', stitches(S.reshape(sh))[0].astype(np.float32))
    if need('throw_b.npy'):
        sh, o = throw(); np.save(CD+'throw_raw_b.npy', o[-1]); A = np.stack([stitches(q.reshape(sh).astype(float))[0] for q in o[:92:2]]); np.save(CD+'throw_b.npy', A[-1].astype(np.float32)); pc2(CD+'throw_b.pc2', A.reshape(len(A), -1, 3), 48)
    if need('flop_b.pc2'): o = flop(np.load(CD+'throw_raw_b.npy')); A = np.stack([stitches(q.reshape(48, 95, 3).astype(float))[0] for q in o[:70:2]]); pc2(CD+'flop_b.pc2', A.reshape(len(A), -1, 3), 48)
    if need('hang_b.npy'): sh, o = hang(); np.save(CD+'hang_b.npy', stitches(o.reshape(sh).astype(float))[0].astype(np.float32))
    if need('shirt2.npz'): shirt_file()

if __name__ == '__main__': sims(); sys.exit()

# =====================================================================  PART 2: the sets
from base import *
import re, importlib.util, base as B5
def v5_device():
    """base's import chain can pick up the first build of the device; make sure this set (and dot()) uses blender/device.py"""
    d = sys.modules.get('device')
    if 'blender' not in (getattr(d, '__file__', '') or ''): sp = importlib.util.spec_from_file_location('device', ROOT_+'/blender/device.py'); d = importlib.util.module_from_spec(sp); sys.modules['device'] = d; sp.loader.exec_module(d); B5.device = d
    return d
device = v5_device()
from kitchen import tiles
COL = bpy.context.scene.collection
def split(state):
    q = re.match(r'^(.*?)_t(-?[\d.]+)$', state); return (q.group(1), float(q.group(2))) if q else (state, None)
def baked(n):
    if not os.path.exists(CD+n):
        q = subprocess.run([VPY, os.path.abspath(__file__), 'bake'], capture_output=True, text=True); print(q.stdout, q.stderr[-1500:], flush=True)
    return CD+n
def wrap(mat):
    """a Mat again from a finished material, to add wear on top"""
    d = Mat('tmp'); m = Mat.__new__(Mat); m.A = d.A; m.m = mat; m.t = mat.node_tree; m.b = next(n for n in m.t.nodes if n.type == 'BSDF_PRINCIPLED'); m.o = next(n for n in m.t.nodes if n.type == 'OUTPUT_MATERIAL'); bpy.data.materials.remove(d.m); return m
def worn(mat, col, r=.14, amount=.7, freq=1.6):
    m = wrap(mat); i = m.b.inputs['Base Color']; base = i.links[0].from_socket if i.links else tuple(i.default_value)[:3]; b = m.n('ShaderNodeBevel', {'Radius': r}, samples=4); g = m.n('ShaderNodeNewGeometry'); d = m.n('ShaderNodeVectorMath', {0: b.outputs[0], 1: g.outputs['Normal']}, operation='DOT_PRODUCT').outputs['Value']; e = m.math('SUBTRACT', 1., d); n = m.noise(m.coord('Object'), freq, 5, .7); k = m.ramp(m.math('MULTIPLY', e, m.math('MULTIPLY_ADD', n, 9., 1.)), [(.12, 0), (.42, 1)]); m.to('base', m.mix(m.math('MULTIPLY', k, amount), base, col)); return mat
def attr(m, n): return m.n('ShaderNodeAttribute', attribute_name=n).outputs['Fac']
def wpos(m): return m.n('ShaderNodeNewGeometry').outputs['Position']

# ------------------------------------------------------------------ surfaces of this room
def M_oldpaint(name='bench', col=(.205,.245,.205), rough=.40, r=.24, chips=1., nose=None):
    """a bench painted by hand more than once: brush marks along x, corners rubbed through to primer and wood, knocks, soap"""
    m = Mat(name, rough=rough, spec=.5); o = wpos(m); br = m.noise(m.mapping(o, (.10, 5.5, 5.5)), 1.3, 4, .62); br2 = m.noise(m.mapping(o, (.03, 1.6, 1.6)), 1., 3, .5); cl = m.noise(o, .045, 4, .6)
    c = m.mix(m.math('MULTIPLY', cl, .7), tuple(q*1.10 for q in col), tuple(q*.80 for q in col)); c = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', br, .35), .55, None, True), c, tuple(q*.72 for q in col))
    b = m.n('ShaderNodeBevel', {'Radius': r}, samples=6); d = m.n('ShaderNodeVectorMath', {0: b.outputs[0], 1: m.n('ShaderNodeNewGeometry').outputs['Normal']}, operation='DOT_PRODUCT').outputs['Value']; e = m.math('SUBTRACT', 1., d); n1 = m.noise(o, .55, 6, .72); n2 = m.noise(o, 2.6, 5, .75)
    if nose:        # the front arris, where every basket has been slid over it: wear by distance from the line y, z
        q = sep(m, o); dy, dz = m.math('SUBTRACT', q[1], nose[0]), m.math('SUBTRACT', q[2], nose[1]); dd = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', dy, dy), m.math('MULTIPLY', dz, dz))); e = m.math('MAXIMUM', e, m.math('MULTIPLY', m.ramp(dd, [(0, 1), (.75, 0)]), m.math('MULTIPLY', m.ramp(n1, [(.40, 0), (.62, 1)]), .085)))
    k = m.math('ADD', m.math('MULTIPLY', e, m.math('MULTIPLY_ADD', n1, 9., .4)), m.math('MULTIPLY', m.math('SUBTRACT', n2, .5), .30)); kn = m.math('MULTIPLY', m.ramp(m.math('ADD', m.math('MULTIPLY', n1, .5), m.math('MULTIPLY', m.noise(o, 5.5, 3, .6), .5)), [(.640, 0), (.648, 1)]), chips); k1 = m.math('MAXIMUM', m.ramp(k, [(.30, 0), (.345, 1)]), kn); k2 = m.math('MAXIMUM', m.ramp(k, [(.44, 0), (.49, 1)]), m.math('MULTIPLY', kn, .4))
    wd = m.mix(m.noise(m.mapping(o, (.25, 9, 9)), 1., 4, .7), (.40,.27,.155), (.17,.10,.050)); c = m.mix(k1, c, (.50,.47,.40)); c = m.mix(k2, c, wd)
    sc = m.noise(m.mapping(o, (.10, 8, 1), (0, 0, .5)), 1., 2, .5); sc2 = m.noise(m.mapping(o, (.09, 9, 1), (0, 0, -.9)), 1., 2, .5); s = m.math('MAXIMUM', m.ramp(sc, [(.735, 0), (.75, 1)]), m.ramp(sc2, [(.74, 0), (.755, 1)])); s = m.math('MULTIPLY', s, m.ramp(m.noise(o, .10, 2), [(.45, 0), (.6, 1)])); c = m.mix(m.math('MULTIPLY', s, .35), c, tuple(min(1, q*1.7+.05) for q in col))
    soap = m.ramp(m.noise(o, .16, 5, .62, .7), [(.60, 0), (.66, 1), (.70, .25)]); c = m.mix(m.math('MULTIPLY', soap, .10), c, (.62,.62,.58)); m.to('base', c)
    ro = m.math('ADD', smudge(m, o, rough, .26, .10), m.math('MULTIPLY', soap, .16)); ro = m.math('ADD', ro, m.math('MULTIPLY', k1, .30)); m.to('rough', m.math('ADD', ro, m.math('MULTIPLY', m.math('SUBTRACT', br, .5), .22), None, True))
    h = m.math('ADD', m.math('MULTIPLY', br, .55), m.math('MULTIPLY', br2, .7)); h = m.math('ADD', h, m.math('MULTIPLY', k1, -.8)); h = m.math('ADD', h, m.math('MULTIPLY', s, -.3)); m.to('Normal', m.bump(h, .6, .022)); return m.m

def M_cotton(name, col=(.80,.79,.765), weave='jersey', trans=.42, crease=1., hemw=2.1, pitch=.040):
    """white cotton: yarn, small creases, doubled hems with two rows of stitches, daylight coming through"""
    m = Mat(name, rough=.95, spec=.10, sheen=.12, sheen_rough=.45); u = sep(m, m.coord('UV')); U, V = u[0], u[1]; P3 = comb(m, U, V, 0.); hem, alg, seam = attr(m, 'hem'), attr(m, 'alg'), attr(m, 'seam')
    wob = m.noise(P3, 1.1, 3, .6); U2 = m.math('MULTIPLY_ADD', wob, .10, U); V2 = m.math('MULTIPLY_ADD', wob, -.10, V); slub = m.noise(comb(m, m.math('MULTIPLY', U, 14.), m.math('MULTIPLY', V, .8), 0.), 1., 3, .6); slub2 = m.noise(comb(m, m.math('MULTIPLY', U, .8), m.math('MULTIPLY', V, 14.), 3.), 1., 3, .6)
    if weave == 'jersey':          # columns of little v's
        p, q = .078, .060; a = m.math('PINGPONG', m.math('DIVIDE', U2, p), .5); f = m.math('SINE', m.math('MULTIPLY', m.math('ADD', m.math('DIVIDE', V2, q), m.math('MULTIPLY', a, 1.3)), TAU)); h = m.math('ADD', m.math('MULTIPLY', m.math('SINE', m.math('MULTIPLY', a, math.pi)), .75), m.math('MULTIPLY', f, .22)); fine = h
    elif weave == 'terry':         # loops
        v = m.n('ShaderNodeTexVoronoi', {'Vector': P3, 'Scale': 8.6}); w = m.n('ShaderNodeTexVoronoi', {'Vector': m.mapping(P3, (1, 1, 1), (0, 0, .7)), 'Scale': 15.}); h = m.math('ADD', m.math('SUBTRACT', 1., m.math('MULTIPLY', v.outputs['Distance'], 1.3)), m.math('MULTIPLY', w.outputs['Distance'], -.6)); band = m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', hem, 6.2)), 1.5); rib = m.math('MULTIPLY_ADD', m.math('SINE', m.math('MULTIPLY', hem, 21.)), .12, .25); h = m.n('ShaderNodeMix', {0: band, 2: h, 3: rib}).outputs[0]; fine = h
    else:                          # plain weave
        k = math.pi/pitch; su, sv = m.math('SINE', m.math('MULTIPLY', U2, k)), m.math('SINE', m.math('MULTIPLY', V2, k)); h = m.math('ADD', m.math('MULTIPLY', m.math('ADD', m.math('ABSOLUTE', su), m.math('ABSOLUTE', sv)), .4), m.math('MULTIPLY', m.math('MULTIPLY', su, sv), .35)); fine = h; pore = m.math('MULTIPLY', m.math('SUBTRACT', 1., m.math('ABSOLUTE', su)), m.math('SUBTRACT', 1., m.math('ABSOLUTE', sv)))
    # creases: soft ones from the machine, sharp little ones where it was sat on
    c1 = m.noise(m.mapping(P3, (1, .55, 1), (0, 0, .4)), .55, 4, .58, 1.2); c2 = m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(m.mapping(P3, (.7, 1.2, 1), (0, 0, 1.1)), .85, 3, .5, 1.6), .5)); c2 = m.ramp(c2, [(0, 1), (.10, .45), (.30, 0)]); c3 = m.noise(P3, 2.4, 3, .55, .8)
    ed = m.ramp(m.math('DIVIDE', hem, hemw*2), [(.485, 1), (.515, 0)]) if hemw else 0.
    st = 0.
    if hemw:
        dash = m.math('GREATER_THAN', m.math('FRACT', m.math('DIVIDE', alg, .27)), .28)
        def row(at): return m.math('MULTIPLY', m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', hem, at)), .028), dash)
        st = row(hemw-.12) if weave == 'plain' else m.math('MAXIMUM', row(hemw-.12), row(hemw-.62))
    sl = m.ramp(seam, [(0, 1), (.03, .0), (.16, .55), (.20, 0)])
    dirt = m.noise(P3, .06, 3); c = m.mix(m.math('MULTIPLY', dirt, .5), col, (col[0]*.93, col[1]*.93, col[2]*.90)); c = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', m.math('MULTIPLY', m.math('ADD', slub, slub2), .5), .42), 1.4, None, True), c, tuple(q*.86 for q in col)); c = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', 1., fine), .16 if weave != 'terry' else .30, None, True), c, tuple(q*.55 for q in col))
    if hemw: c = m.mix(m.math('MULTIPLY', st, .5), c, tuple(min(1, q*1.12) for q in col))
    m.to('base', c); lo = m.math('ADD', m.math('MULTIPLY', c1, 1.6), m.math('ADD', m.math('MULTIPLY', c2, -.10), m.math('MULTIPLY', c3, .20))); n0 = m.bump(lo, .55*crease, .16)
    hh = m.math('ADD', m.math('MULTIPLY', ed, 1.), m.math('ADD', m.math('MULTIPLY', st, -.9), m.math('MULTIPLY', sl, .8))) if hemw else m.math('MULTIPLY', sl, .8); n1 = m.bump(hh, .8, .045, n0); nn = m.bump(fine, .5 if weave != 'terry' else .9, {'jersey': .012, 'terry': .048, 'plain': .008}[weave], n1); m.to('Normal', nn)
    t = m.n('ShaderNodeBsdfTranslucent', {'Color': m.mix(m.math('MULTIPLY', pore, 1.5, None, True), m.mix(.6, c, (.80, .74, .64), 'MULTIPLY'), (2.6, 2.4, 2.1)) if weave == 'plain' else m.mix(.6, c, (1., .93, .82), 'MULTIPLY'), 'Normal': n1}); k = m.math('MULTIPLY', trans, m.math('SUBTRACT', 1., m.math('MULTIPLY', ed, .5))) if hemw else trans; k = m.math('MULTIPLY', k, m.math('MULTIPLY_ADD', m.math('SUBTRACT', 1., fine), .5, .8)) if weave != 'terry' else k; x = m.n('ShaderNodeMixShader', {0: k, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m

# ------------------------------------------------------------------ knitted red sock: real yarn on a moving cloth
RED = ((.62,.030,.026), (.30,.008,.010))
def sock_obj(name, X, cache=None):
    """X [wales, courses, 3]: every point is one stitch. cache: a .pc2 with the same points through time"""
    nw, nc = X.shape[:2]; r = np.random.default_rng(4); H = lib_yarn(); under = Mat('sockin', base=(.50,.020,.018), rough=.95).m
    tone = .25*r.normal(0, 1, (nw, nc))+.18*r.normal(0, 1, (1, nc)); o = mesh(name, X.reshape(-1, 3), grid_faces(nw, nc, True), under, True, None, None, dict(tone=('FLOAT', tone.ravel())))
    if cache: c = o.modifiers.new('play', 'MESH_CACHE'); c.cache_format = 'PC2'; c.filepath = cache; c.interpolation = 'LINEAR'; c.time_mode = 'FRAME'; c.play_mode = 'CUSTOM'; c.forward_axis = 'POS_Y'; c.up_axis = 'POS_Z'; c.deform_mode = 'OVERWRITE'; c.eval_frame = 0.
    ng = bpy.data.node_groups.new(name, 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, L = ng.nodes, ng.links; gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    def ma(op, a, b): n = N.new('ShaderNodeMath'); n.operation = op; [L.new(v, n.inputs[i]) if hasattr(v, 'is_output') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b))]; return n.outputs[0]
    def vm(op, a, b=None): n = N.new('ShaderNodeVectorMath'); n.operation = op; L.new(a, n.inputs[0]); b is not None and L.new(b, n.inputs[1]); return n.outputs['Value'] if op == 'LENGTH' else n.outputs[0]
    ix = N.new('GeometryNodeInputIndex').outputs[0]; ps = N.new('GeometryNodeInputPosition').outputs[0]
    def at(i): n = N.new('GeometryNodeFieldAtIndex'); n.data_type = 'FLOAT_VECTOR'; n.domain = 'POINT'; L.new(i, n.inputs['Index']); L.new(ps, n.inputs['Value']); return n.outputs[0]
    X_ = vm('SUBTRACT', at(ma('MODULO', ma('ADD', ix, nc), nw*nc)), ps); Y_ = vm('SUBTRACT', at(ma('ADD', ix, 1)), ps); ro = N.new('FunctionNodeAxesToRotation'); ro.primary_axis = 'Y'; ro.secondary_axis = 'X'; L.new(Y_, ro.inputs[0]); L.new(X_, ro.inputs[1])
    sc = N.new('ShaderNodeCombineXYZ'); L.new(ma('MAXIMUM', ma('DIVIDE', vm('LENGTH', X_), device.W), .62), sc.inputs[0]); L.new(ma('MAXIMUM', ma('DIVIDE', vm('LENGTH', Y_), device.H), .62), sc.inputs[1]); sc.inputs[2].default_value = 1.; keep = ma('LESS_THAN', ma('MODULO', ix, nc), nc-1.5); jn = N.new('GeometryNodeJoinGeometry')
    for q in H:
        oi = N.new('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value = q; oi.inputs['As Instance'].default_value = True; ip = N.new('GeometryNodeInstanceOnPoints'); L.new(gi.outputs[0], ip.inputs['Points']); L.new(oi.outputs['Geometry'], ip.inputs['Instance']); L.new(ro.outputs[0], ip.inputs['Rotation']); L.new(sc.outputs[0], ip.inputs['Scale']); L.new(keep, ip.inputs['Selection']); L.new(ip.outputs[0], jn.inputs[0])
    sp = N.new('GeometryNodeSetPosition'); nr = N.new('GeometryNodeInputNormal'); sv = N.new('ShaderNodeVectorMath'); sv.operation = 'SCALE'; sv.inputs['Scale'].default_value = -.003; L.new(nr.outputs[0], sv.inputs[0]); L.new(gi.outputs[0], sp.inputs['Geometry']); L.new(sv.outputs[0], sp.inputs['Offset']); L.new(sp.outputs[0], jn.inputs[0]); L.new(jn.outputs[0], go.inputs[0]); md = o.modifiers.new('knit', 'NODES'); md.node_group = ng; return o
_Y = {}
def lib_yarn():
    c = _Y.get('c')
    try: ok = c is not None and c[0].name in bpy.data.objects
    except ReferenceError: ok = False
    if not ok: H = coll('redyarn', hidden=True); y, fz = device.stitch(fuzz=70, sides=6, n=30); _Y['c'] = [mesh('ry', y[0], y[1], device.M_yarn(*RED), True, H, y[2], attrs=dict(relief=('FLOAT', np.asarray(y[0])[:, 2]))), mesh('rf', fz[0], fz[1], Mat('rfz', base=(.66,.07,.05), rough=.9, spec=.1).m, True, H, fz[2])]
    return _Y['c']

# ------------------------------------------------------------------ whites
def soft(name, X, F, uv, mat, at, t=.09, sub=1):
    o = mesh(name, X, F, mat, True, None, uv, {k: ('FLOAT', v) for k, v in at.items()}); b = o.modifiers.new('u', 'SUBSURF'); b.levels = b.render_levels = sub; s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = t; s.offset = 0; return o
def fuzz_on(X, F, n, at, rad, off=.03, L=(.05, .22), seed=5, col=(.80,.79,.76)):
    """the loose fibres every washed cotton has: they catch the light along the edges"""
    r = np.random.default_rng(seed); F = np.asarray(F); c = X[F].mean(1); k = np.nonzero(np.linalg.norm(c-np.array(at), axis=1) < rad)[0]; k = k[r.integers(len(k), size=n)]; q = X[F[k]]; N = np.cross(q[:, 2]-q[:, 0], q[:, 3]-q[:, 1]); N /= np.linalg.norm(N, axis=1)[:, None]+1e-9; N *= r.choice([-1, 1], n)[:, None]; w = r.dirichlet((1, 1, 1, 1), n); P = (q*w[..., None]).sum(1)+N*off; T = np.cross(N, r.normal(0, 1, (n, 3))); T /= np.linalg.norm(T, axis=1)[:, None]; parts = []
    for i in range(n): l = r.uniform(*L); t = np.linspace(0, 1, 5)[:, None]; parts.append(tube(P[i]+t*l*(T[i]*.8+N[i]*r.uniform(.1, .9))+t*t*l*.5*r.normal(0, 1, 3), np.linspace(.0016, .0006, 5), 3))
    v, f, uv = join(parts); return mesh('fluff', v, f, Mat('fluffm', base=col, rough=.9, spec=.1, sheen=.2).m, True, None)
def serp(s, L, k, r):
    out = np.zeros((len(s), 2)); nrm = np.zeros((len(s), 2)); bend = math.pi*r
    for i, q in enumerate(s):
        p = 0
        while p < k-1 and q > L+bend: q -= L+bend; p += 1
        d = 1 if p % 2 == 0 else -1; x0 = 0 if d > 0 else L
        if q <= L or p == k-1: out[i] = (x0+d*q, 2*r*p); nrm[i] = (0, d)
        else: a = (q-L)/r; out[i] = (x0+d*L+d*r*math.sin(a), 2*r*p+r-r*math.cos(a)); nrm[i] = (-d*math.sin(a), d*math.cos(a))
    return out, nrm
def folded(name, W, L, ku, kv, d, mat, loc, turn=0., seed=0, h=.5, t=.12, puff=1., flip=False):
    """a flat cloth folded ku times across and kv times along, with round nested bends; then the whole pile of layers is let sag and slip together. -> object, height"""
    nu, nv = int(W/h)+1, int(L/h)+1; U, V = np.meshgrid(np.linspace(0, W, nu), np.linspace(0, L, nv), indexing='ij'); u, v = U.ravel(), V.ravel(); ru = d*.5; su = (W-(ku-1)*math.pi*ru)/ku; A, _ = serp(np.linspace(0, W, nu), su, ku, ru); A = np.repeat(A, nv, 0); x, hh = A[:, 0]-su/2, A[:, 1]; T = (ku-1)*2*ru+d; rv = T*.5; sv = (L-(kv-1)*math.pi*rv)/kv; B, N = serp(np.linspace(0, L, nv), sv, kv, rv); B, N = np.tile(B, (nu, 1)), np.tile(N, (nu, 1)); o_ = hh-(ku-1)*ru
    P = np.c_[x, B[:, 0]-sv/2+N[:, 0]*o_, B[:, 1]+N[:, 1]*o_+(ku-1)*ru+d/2]; H = T*kv; r = np.random.default_rng(seed); p = r.uniform(0, 7, 12); q = P.copy(); rx, ry = np.clip(np.abs(P[:, 0])/(su/2), 0, 1.1), np.clip(np.abs(P[:, 1])/(sv/2), 0, 1.1); f = P[:, 2]/H; lay = u*.9+v*1.3
    q[:, 2] = P[:, 2]*(1-.16*rx**4-.16*ry**4)+puff*f*(.20*np.sin(P[:, 0]*.33+p[0])*np.cos(P[:, 1]*.41+p[1])+.09*np.sin(P[:, 0]*.9+P[:, 1]*.6+p[2])+.05*np.sin(P[:, 0]*1.9-P[:, 1]*1.4+p[3])); wob = .32*np.sin(f*6+p[4])+.16*np.sin(f*15+p[5]); q[:, 0] += puff*(wob+.20*np.sin(P[:, 1]*.35+p[6]+f*3)); q[:, 1] += puff*(.30*np.sin(f*5+p[7])+.22*np.sin(P[:, 0]*.30+p[8]+f*2.5)+.07*np.sin(P[:, 0]*1.1+p[9]+f*9))
    if flip: q[:, 1] *= -1; q[:, 0] *= -1
    c, s = math.cos(turn), math.sin(turn); q = np.c_[q[:, 0]*c-q[:, 1]*s, q[:, 0]*s+q[:, 1]*c, q[:, 2]]+np.array(loc); hem = np.minimum(np.minimum(u, W-u), np.minimum(v, L-v)); alg = np.where(np.minimum(u, W-u) < np.minimum(v, L-v), v, u); return soft(name, q, grid_faces(nu, nv), np.c_[u, v], mat, dict(hem=hem if 'towel' not in name else np.minimum(v, L-v), alg=alg, seam=np.full(len(u), 99.)), t, 1), H*.97

# ------------------------------------------------------------------ small things of a laundry room
def clothespin(c, loc, rot=(0, 0, 0), wood=None, steel=None, open_=0., s=1.):
    """two halves and a spring. Lies along x, jaws at +x; halves meet in the plane z = 0"""
    g = empty('peg', c, loc); g.rotation_euler = rot; g.scale = (s,)*3; pr = np.array([(3.6,.02),(3.6,.30),(3.2,.43),(1.0,.47),(.62,.36),(.38,.36),(.0,.47),(-3.4,.40),(-3.6,.26),(-3.6,.20),(-.2,.02),(.9,.0),(1.6,.0),(1.85,.13),(2.15,.13),(2.4,.0)]); d = lib('pegh', lambda: _peghalf(pr))
    for sg in (1, -1): inst('ph', d.data, c, (0, 0, 0), (0 if sg > 0 else math.pi, -sg*open_, 0), 1., g);
    a = np.linspace(0, TAU*3.25, 80); R = .30; P = np.c_[.5+R*np.cos(a), -.16+a/(TAU*3.25)*.32, R*np.sin(a)]; P = np.vstack([[(1.55, -.50, .50), (1.0, -.52, .50), (.75, -.46, .38)], P, [(.75, .46, -.38), (1.0, .52, -.50), (1.55, .50, -.50)]]); v, f, uv = tube(P, .055, 6); o = mesh('spr', v, f, steel, True, c); o.parent = g; return g
def _peghalf(pr):
    H = coll('pegs', hidden=True); w = .46; n = len(pr); V = np.vstack([np.c_[pr[:, 0], np.full(n, -w), pr[:, 1]], np.c_[pr[:, 0], np.full(n, w), pr[:, 1]]]); F = [tuple(range(n))[::-1], tuple(range(n, 2*n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]; m = Mat('pegw', rough=.62); o = m.coord('Object'); rn = m.n('ShaderNodeObjectInfo').outputs['Random']; gr = m.noise(m.mapping(o, (.35, 6, 6)), 2.2, 4, .7); c = m.mix(gr, (.62,.44,.26), (.40,.255,.13)); m.to('base', m.mix(m.math('MULTIPLY', rn, .45), c, (.46,.34,.22))).to('Normal', m.bump(gr, .3, .02)); bm = bmesh.new(); vs = [bm.verts.new(p) for p in V]; [bm.faces.new([vs[i] for i in f]) for f in F]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > .5], offset=.035, segments=2, profile=.5, affect='EDGES'); me = bpy.data.meshes.new('pegh'); bm.to_mesh(me); bm.free(); me.materials.append(m.m); return link(bpy.data.objects.new('pegh', me), H)
def tin_of_pegs(c, T=TIN, n=13, seed=2, sock=False):
    en = Mat('enamel', rough=.16, coat=.5, coat_rough=.06); o = en.coord('Object'); s = sep(en, o); w = en.noise(o, .5, 4, .6); base = en.mix(w, (.70,.67,.60), (.62,.585,.51)); base = en.mix(en.math('GREATER_THAN', s[2], T[4]-.22), base, (.018,.030,.065)); ch = en.ramp(en.math('ADD', en.noise(o, 1.4, 5, .72), en.math('MULTIPLY', en.ramp(en.math('MINIMUM', s[2], en.math('SUBTRACT', T[4], s[2])), [(0, 1), (.6, 0)]), .13)), [(.735, 0), (.75, 1)]); en.to('base', en.mix(ch, base, (.030,.022,.018))).to('rough', en.math('MAXIMUM', smudge(en, o, .17, .14, .25), en.math('MULTIPLY', ch, .7))).to('Normal', en.bump(en.math('SUBTRACT', en.math('MULTIPLY', w, .25), ch), .4, .03))
    r, h = T[2], T[4]; t = lathe('tin', fillet([(0,.10),(r-.5,.10),(r-.38,0),(r-.22,.05),(r-.10,h-.32),(r+.10,h-.18),(r+.06,h),(r-.14,h-.05),(r-.24,h-.35),(r-.42,.25),(0,.25)], [0,.05,.05,.12,.1,.09,.09,.06,.1,.15,0], 6), en.m, 128, c); t.location = (T[0], T[1], 0); wd, st = None, M_metal('peg_steel', (.52,.52,.53), .30, .3); g = np.random.default_rng(seed)
    for i in range(n):
        a = i*2.4+g.uniform(-.3, .3); q = (r-1.6)*math.sqrt((i+.6)/n); tl = g.uniform(.10, .55)
        if sock and math.cos(a-math.radians(-68)) > .5 and q > 1.6: q *= .45
        P = clothespin(c, (T[0]+q*math.cos(a), T[1]+q*math.sin(a), 4.2+g.uniform(-.3, 1.0)), (0, 0, 0), wd, st); P.rotation_euler = (g.uniform(-.45, .45), -math.pi/2+g.uniform(-.38, .38)+(math.pi if i % 3 == 0 else 0), g.uniform(0, TAU))
    return st
def jug(c, loc, rot=0., hue=(.60,.62,.60), cap=(.020,.045,.12), H=22.):
    """a detergent jug nobody can name: blow-moulded, with a grip, a label that has been wet, a dried run from the cap"""
    g = empty('jug', c, loc); g.rotation_euler = (0, 0, rot); n = 96; a = np.arange(n)/n*TAU; pr = [(0,.93,.93),(.25,.985,.985),(1.0,1,1),(H*.62,1,1),(H*.70,.97,.97),(H*.80,.80,.80),(H*.865,.50,.55),(H*.90,.36,.46),(H*.93,.335,.44)]; z = np.linspace(0, H*.93, 60); f1 = np.interp(z, [p[0] for p in pr], [p[1] for p in pr]); f2 = np.interp(z, [p[0] for p in pr], [p[2] for p in pr]); f1, f2 = [np.convolve(np.pad(q, 2, 'edge'), [.1,.2,.4,.2,.1], 'valid') for q in (f1, f2)]; A, B, e = 7.0, 4.4, 2/3.4; ca, sa = np.cos(a), np.sin(a); X = np.sign(ca)*np.abs(ca)**e*A; Y = np.sign(sa)*np.abs(sa)**e*B; k = np.interp(z, [H*.72, H*.93], [0, 1]); V = np.stack([(X[:, None]*f1*(1-k)+ca[:, None]*2.45*k)-1.6*k, (Y[:, None]*f2*(1-k)+sa[:, None]*2.45*k), np.tile(z, (n, 1))], -1)
    pl = Mat('hdpe', base=hue, rough=.33, sss=.35, sss_scale=.8, spec=.45); pl.set('sss_r', (1., .9, .75)); o = pl.coord('Object'); pl.to('rough', smudge(pl, o, .34, .20, .16)).to('Normal', pl.bump(pl.math('ADD', pl.noise(o, .22, 3), pl.math('MULTIPLY', pl.noise(o, 6, 3), .06)), .25, .12)); q = mesh('jugb', V.reshape(-1, 3), grid_faces(n, len(z), True), pl.m, True, c); q.parent = g; bt = lathe('jbt', [(0,.3),(5.5,.02)], pl.m, 32, c); bt.parent = g
    v, f, uv = tube(catmull([(2.1, 0, H*.86), (4.4, 0, H*.875), (6.5, 0, H*.78), (7.1, 0, H*.62), (6.9, 0, H*.50)], 14), np.interp(np.linspace(0, 1, 57), [0,.2,.8,1], [1.05,.85,.9,1.2]), 20, up=(0, 1, 0)); v[:, 1] *= 1.35; q = mesh('jugh', v, f, pl.m, True, c); q.parent = g
    cm = Mat('jcap', base=cap, rough=.30, spec=.5); cm.to('rough', smudge(cm, cm.coord('Object'), .32, .2, .3)); q = lathe('jcap', fillet([(0,0),(2.95,0),(3.0,.5),(2.75,3.6),(0,3.7)], [0,.15,.1,.3,0], 5), cm.m, 144, c); w = np.empty(len(q.data.vertices)*3, np.float32); q.data.vertices.foreach_get('co', w); w = w.reshape(-1, 3); th = np.arctan2(w[:, 1], w[:, 0]); k2 = 1+.018*np.sign(np.sin(th*36))*((w[:, 2] > .5) & (w[:, 2] < 3.3)); w[:, :2] *= k2[:, None]; q.data.vertices.foreach_set('co', w.ravel()); q.parent = g; q.location = (-1.6, 0, H*.93-1.2)
    img = picture('juglabel', 700, 760, """D.rectangle((0, 0, W, H), fill=(232, 229, 218)); D.rectangle((0, 0, W, 250), fill=(38, 74, 104)); D.text((W/2, 130), 'WHITES', font=font('sans', 150), fill=(240, 238, 230), anchor='mm'); D.text((W/2, 330), 'laundry liquid', font=font('serif', 78), fill=(40, 60, 80), anchor='mm'); D.ellipse((W/2-95, 400, W/2+95, 590), outline=(200, 120, 70), width=9); D.text((W/2, 495), '48', font=font('sans', 104), fill=(200, 120, 70), anchor='mm'); D.text((W/2, 640), 'loads  .  2.2 L', font=font('sans', 46), fill=(60, 70, 80), anchor='mm'); [D.line((80, 690+i*16, W-80-(i*70), 690+i*16), fill=(120, 125, 130), width=3) for i in range(3)]; im = im.filter(ImageFilter.GaussianBlur(.6))""")
    lm = Mat('jl', rough=.42, spec=.4); lo = lm.coord('Object'); st = lm.ramp(lm.noise(lm.mapping(lo, (1.2, 1, .22)), .8, 4, .65, .6), [(.58, 0), (.70, 1)]); lm.to('base', lm.mix(lm.math('MULTIPLY', st, .35), tex(lm, img), (.42,.50,.56))).to('Normal', lm.bump(lm.noise(lo, 1.2, 4, .6), .3, .03)); nu, nz = 40, 24; t = np.linspace(-.80, .80, nu); xs = t*A*.98; ys = -B*(1-np.abs(xs/A)**3.4)**(1/3.4)-.02; V = np.array([(x, y, H*(.08+.50*j/(nz-1))) for x, y in zip(xs, ys) for j in range(nz)]); q = mesh('jlab', V, grid_faces(nu, nz), lm.m, True, c, np.array([((i)/(nu-1), j/(nz-1)) for i in range(nu) for j in range(nz)])); q.parent = g
    dm = Mat('drip', base=(.10,.22,.42), rough=.18, coat=.6, sss=.2); P = catmull([(-1.9, -2.5, H*.90), (-1.8, -2.9, H*.84), (-2.1, -4.0, H*.74), (-2.25, -4.42, H*.60), (-2.2, -4.45, H*.47)], 10); v, f, uv = tube(P, np.interp(np.linspace(0, 1, len(P)), [0,.4,.85,.95,1], [.16,.09,.11,.20,.03]), 8); q = mesh('drip', v, f, dm.m, True, c); q.parent = g; return g
def wicker(c, cx, cy, wx, wy, h, mat, rows=None, seed=1, flare=.10, turn=0.):
    """a low basket really woven: uprights, and rods passing in front of and behind them, with a wrapped rim"""
    g = empty('wick', c, (cx, cy, 0)); g.rotation_euler = (0, 0, turn); r = np.random.default_rng(seed); rad = min(wx, wy)*.30; pts = []; 
    for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)): pts += [(sx*(wx/2-rad)+rad*math.cos(math.radians(a0+q)), sy*(wy/2-rad)+rad*math.sin(math.radians(a0+q))) for q in np.linspace(0, 90, 12)]
    P, L = resample(np.array(pts+pts[:1]), .22); P = P[:-1]; n = len(P); T = np.roll(P, -1, 0)-np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([T[:, 1], -T[:, 0]], -1); ns = 2*int(L/1.7/2)+1; s = np.arange(n)/n; parts = []; rr = .17; rows = rows or int(h/(rr*1.75))
    for j in range(rows): z = .25+j*(h-.5)/rows; fl = 1+flare*z/h; w = .16*np.cos(ns*math.pi*s+math.pi*j); zz = z+.03*np.sin(s*TAU*3+j)+.02*np.sin(s*TAU*11+j*2.1); q = tube(np.c_[P*fl+N*w[:, None], zz], rr*(1+.10*np.sin(s*TAU*7+j)+r.uniform(-.1, .1)), 7, True, up=(0, 0, 1)); parts.append(q)
    for i in range(ns): k = int((i+.0)/ns*n) % n; a = P[k]; parts.append(tube(np.array([(*a, 0), (*(a*(1+flare*.5)), h*.5), (*(a*(1+flare)), h)]), .15, 7, up=(N[k][0], N[k][1], 0)))
    a = np.arange(n); fl = 1+flare
    for k in range(3): t = TAU*L/5.5*s+TAU*k/3; q = np.c_[P*fl+N*(.24*np.cos(t))[:, None], h+.05+.20*np.sin(t)]; parts.append(tube(q, .19, 7, True, up=(0, 0, 1)))
    v, f, uv = join(parts); o = mesh('wicker', v, f, mat, True, c, uv); o.parent = g; b = rbox('wb', (wx*.96, wy*.96, .25), .1, mat, c, 2, (0, 0, .15)); b.parent = g; return g
def M_wicker():
    m = Mat('wickerm', rough=.55, spec=.4); u = sep(m, m.coord('UV')); o = m.coord('Object'); a = m.noise(comb(m, m.math('MULTIPLY', u[0], .5), m.math('MULTIPLY', u[1], 9.), 0.), 1., 4, .7); b = m.noise(o, .35, 4, .6); c = m.mix(a, (.50,.335,.175), (.25,.145,.065)); m.to('base', m.mix(m.math('MULTIPLY', b, .5), c, (.17,.09,.04))).to('Normal', m.bump(a, .4, .02)).to('rough', m.math('MULTIPLY_ADD', a, .3, .40)); return m.m
def lint(c, area, n, seed, tree, col=(.62,.61,.60), L=(.25, 1.1)):
    """short curled fibres lying on whatever is there"""
    r = np.random.default_rng(seed); parts = []
    for _ in range(n):
        x, y = r.uniform(area[0], area[1]), r.uniform(area[2], area[3]); l = r.uniform(*L); a = r.uniform(0, TAU); k = r.uniform(-2.5, 2.5); t = np.linspace(0, 1, 9); th = a+k*t+.8*np.sin(t*7+a); P = np.c_[x+np.cumsum(np.cos(th))*l/9, y+np.cumsum(np.sin(th))*l/9, 0*t]; z = [land(tree, p[0], p[1])[0][2] for p in P]
        if max(z)-min(z) > .5: continue
        P[:, 2] = np.array(z)+.012+.05*r.random()*np.sin(t*math.pi); parts.append(tube(P, .0045, 4))
    v, f, uv = join(parts); return mesh('lint', v, f, Mat('lintm', base=col, rough=.95, spec=.1).m, True, c)
def button(c, loc, r, col, rot=(0, 0, 0)):
    m = Mat('btn', base=col, rough=.22, sss=.2, coat=.3); g = empty('btn', c, loc); g.rotation_euler = rot; o = lathe('bt', fillet([(0,0),(r*.8,0),(r,.08),(r*.97,.20),(r*.72,.20),(r*.62,.13),(0,.13)], .03, 4), m.m, 64, c); o.parent = g; dk = M_black('hole', .8)
    for i in range(4): a = i*math.pi/2+.7; q = lathe('bh', [(0,.136),(.075,.136)], dk, 16, c); q.data.flip_normals(); q.location = (r*.26*math.cos(a), r*.26*math.sin(a), 0); q.parent = g
    return g
def coin(c, loc, r=.95, col=(.50,.23,.12), rot=(0, 0, 0)):
    m = Mat('coin', base=col, metal=1, rough=.34); o = m.coord('Object'); n = m.noise(o, 3.2, 4, .6); m.to('base', m.mix(m.noise(o, 1.3, 4, .7), col, tuple(q*.35 for q in col))).to('Normal', m.bump(m.ramp(n, [(.45, 0), (.55, 1)]), .4, .02)); q = lathe('coin', fillet([(0,0),(r,0),(r,.15),(r-.07,.15),(r-.10,.125),(0,.125)], .015, 3), m.m, 96, c); q.location = loc; q.rotation_euler = rot; return q

def receipt(c, loc, rot, w=5.6, l=12.5, seed=3):
    """a till receipt that has been through the wash: soft, grey, creased every way"""
    img = picture('receipt', 560, 1250, """D.rectangle((0, 0, W, H), fill=(236, 233, 224)); k = (110, 112, 120)
D.text((W/2, 90), 'CORNER HARDWARE', font=font('mono', 44), fill=k, anchor='mm')
for i, (a, b) in enumerate((('SHELF PINS x4', '2.40'), ('WOOD SCREWS 40', '3.15'), ('MASKING TAPE', '4.99'), ('BULB G45 WARM', '6.50'), ('CLOTHES PEGS 24', '3.75'))): D.text((40, 230+i*78), a, font=font('mono', 34), fill=k); D.text((W-40, 230+i*78), b, font=font('mono', 34), fill=k, anchor='ra')
D.line((40, 640, W-40, 640), fill=k, width=3); D.text((40, 670), 'TOTAL', font=font('mono', 46), fill=k); D.text((W-40, 670), '20.79', font=font('mono', 46), fill=k, anchor='ra')
x = 70
while x < W-70: q = int(r.integers(2, 9)); D.rectangle((x, 880, x+q, 1010), fill=k); x += q+int(r.integers(3, 9))
D.text((W/2, 1110), 'THANK YOU', font=font('mono', 40), fill=k, anchor='mm'); im = im.filter(ImageFilter.GaussianBlur(1.6))"""); nu, nv = 56, 124; U, V = np.meshgrid(np.linspace(-.5, .5, nu), np.linspace(-.5, .5, nv), indexing='ij'); P = np.stack([U*w, V*l, 0*U], -1).reshape(-1, 3); r = np.random.default_rng(seed); Z = np.zeros(len(P)); D2 = np.zeros((len(P), 2))
    for i in range(16): a = r.uniform(0, math.pi); d = np.array([math.cos(a), math.sin(a)]); q = P[:, :2]@d-r.uniform(-4, 4); k = r.uniform(.10, .34)*(1 if i % 2 else -1); Z += k*np.abs(q)*np.exp(-np.abs(q)/2.4)*2.2; D2 -= .05*d*np.abs(q)[:, None]
    Z += .10*rnoise(P, .9, seed, 3); Z -= Z.min(); Z *= 1.25/Z.max(); o = mesh('receipt', np.c_[P[:, :2]+D2, Z+.02], grid_faces(nu, nv), M_paper('till', img, (.74,.73,.69), .3), True, c, np.stack([U+.5, V+.5], -1).reshape(-1, 2)); o.location = loc; o.rotation_euler = (0, 0, rot); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .012; return o
# ------------------------------------------------------------------ the room
class Lamp:
    """round opal globe hung from a brass arm, so from below it is a clean disc. `at` = its centre, the wall is at y = wall"""
    def __init__(s, at, wall, r=5.65, power=240000., look=19., col=(1., .77, .53)):
        x, y, z = at; br = M_metal('brassl', (.60,.41,.18), .28, .3, 'Z', .5, (.20,.11,.05)); c = COL
        pl = lathe('plate', fillet([(0,0),(4.2,0),(4.2,.4),(3.2,1.1),(0,1.1)], [0,.1,.3,.3,0], 5), br, 96, c); pl.location = (x, wall, z+13.); pl.rotation_euler = (math.pi/2, 0, 0); v, f, uv = tube(catmull([(x, wall-1, z+13.), (x, wall-(wall-y)*.55, z+14.6), (x, y, z+12.8), (x, y, z+r+.6)], 12), .55, 14, up=(1, 0, 0)); mesh('arm', v, f, br, True, c); g = lathe('gal', fillet([(0,-.9),(2.6,-.9),(3.0,.5),(2.7,.5),(2.4,-.6),(0,-.6)], .15, 4), br, 96, c); g.location = (x, y, z+r); g.rotation_euler = (math.pi, 0, 0)
        m = Mat('opal', base=(.86,.82,.74), rough=.16); lw = m.n('ShaderNodeLayerWeight', {'Blend': .5}).outputs['Facing']; s.v = m.t.nodes.new('ShaderNodeValue'); s.v.outputs[0].default_value = 1.; m.to('emit', m.mix(m.ramp(lw, [(.25, 0), (.95, 1)]), (1., .56, .19), (1., .40, .10))); m.to('emit_s', m.math('MULTIPLY', m.math('MULTIPLY', s.v.outputs[0], look), m.math('MULTIPLY_ADD', m.math('POWER', lw, 1.7), -.55, 1.))); s.look = look
        s.globe = lathe('globe', [(0, -r)]+[(r*math.cos(q), r*math.sin(q)) for q in np.linspace(-math.pi/2+.03, math.pi/2-.03, 64)]+[(0, r)], m.m, 128, c); s.globe.location = at; s.globe.visible_shadow = False; s.globe.visible_diffuse = False
        s.bulb = lamp_bulb(at, power, col, r); s.bulb.visible_glossy = False; s.power = power
    def at(s, level, k=None):
        s.v.outputs[0].default_value = level; s.bulb.data.energy = s.power*level; s.bulb.data.color = (1., .77-.32*(1-min(1, level))**2, .53-.38*(1-min(1, level))**2)
        if k is not None: s.v.outputs[0].keyframe_insert('default_value', frame=k); s.bulb.data.keyframe_insert('energy', frame=k); s.bulb.data.keyframe_insert('color', frame=k)

WALL, GLOBE = 42., (9.4, 34.6, 57.)
class Laundry:
    def __init__(s, state):
        s.state, t = split(state); st = s.state; day = st.startswith('morning'); dark_room(); c = COL; s.ev = .42 if day else .45; s.c = c
        s.dot = dot('coral' if st == 'evening' else 'stone', iris=1. if st == 'morning_sock' else .25, lift=.35, lean=.05, level=2.6 if day else 2.8 if st == 'evening' else 2.2)
        s.room(day); s.bench_dress(st); s.views = {}; getattr(s, 'morning' if st == 'morning_care' else st)()
        if st == 'morning_care': s.toe.hide_render = True
        if t is not None: dict(morning=lambda: s.shirt_at(t), morning_sock=lambda: s.sock_at(t), fight=lambda: s.sock_flop(t), evening=lambda: s.coffee_at(t, (0., .5)))[st]()
    def room(s, day):
        c = s.c; P = M_oldpaint(); s.paint = P; P0 = M_oldpaint('bench0', nose=(EDGE+.12, -.12))
        for i, (y0, y1, dz) in enumerate(((EDGE, 9.6, 0.), (9.66, 26.4, -.025), (26.46, WALL, -.05))): rbox('board', (190, y1-y0, 3.4), .45 if i == 0 else .10, P0 if i == 0 else P, c, 6 if i == 0 else 3, (0, (y0+y1)/2, -1.7+dz))
        rbox('apron', (186, 2.2, 11), .3, P, c, 3, (0, EDGE+3.2, -9)); [rbox('leg', (6.5, 6.5, 74), .4, P, c, 3, (x, EDGE+5.2, -51)) for x in (-88, 60)]; rbox('shelf', (180, 44, 2.4), .3, P, c, 3, (0, 19, -62)); rbox('lbox', (34, 26, 24), .4, Mat('card', base=(.33,.22,.125), rough=.9).m, c, 2, (-18, 14, -48))
        fm = Mat('floor', rough=.45); o = wpos(fm); fm.to('base', fm.mix(fm.noise(o, .05, 5, .6), (.17,.15,.13), (.08,.07,.062))).to('rough', smudge(fm, o, .42, .2, .05)); rbox('floor', (420, 262, 4), 0, fm.m, c, 1, (0, -85, -90)); wl = M_wall('upper', (.155,.170,.145)); ce = M_wall('ceil', (.42,.40,.36)); side = M_wall('side', (.40,.37,.32)); fr = M_paint('sash', (.52,.50,.45), .38)
        # the wall behind: white tile to z = 40, dark paint above, one window at the right. The rest of the room is there for the light
        s.win = (13.75, 82.25, 30.6, 109.4) if day else (30., 82., 28.5, 107.); tx = 6.9 if day else 19.6; window(c, 'y', WALL, s.win[:2], s.win[2:], wl, fr, (2, 3), 12., 2.0, 6., (-160, 170, -90, 150), True, False); tiles(c, tx-8.05*16, tx, .15, 40.3, WALL-.85, M_glaze('wt', (.66,.65,.61), .22, .12), 8.05, 8.05, .26, 3); rbox('cap', (128.8, 1.9, 1.5), .3, M_glaze('wtc', (.62,.61,.57), .1, .14), c, 3, (tx-64.4, WALL-1., 41))
        rbox('ceil', (420, 262, 4), 0, ce, c, 1, (0, -85, 152)); rbox('wl', (4, 262, 260), 0, side, c, 1, (-162, -85, 30)); rbox('wr', (4, 262, 260), 0, side, c, 1, (172, -85, 30)); rbox('wb', (420, 4, 260), 0, side, c, 1, (0, -215, 30)); s.lamp = None if day else Lamp(GLOBE, WALL)
        # outlet and a cord
        om = Mat('plate', base=(.62,.60,.54), rough=.30); rbox('ol', (7.2, .6, 11.6), .25, om.m, c, 4, (-13.5, WALL-1.9, 21)); dk = M_black('slot', .6)
        for z in (18.4, 23.6): rbox('os', (3.4, .3, 2.9), .5, om.m, c, 3, (-13.5, WALL-2.25, z)); [rbox('sl', (w, .2, h), .02, dk, c, 1, (-13.5+x, WALL-2.42, z+zz)) for x, w, h, zz in ((-.65,.16,.85,.2), (.65,.16,.70,.2), (0,.42,.42,-.75))]
        if day:
            s.sun = sun(52., 34., 9., (1., .83, .60), .0105); a, b, z0, z1 = s.win; s.sky = window_glow(((a+b)/2, WALL+14, (z0+z1)/2), (b-a+40, z1-z0+30), ((a+b)/2-30, -40, 10), 165000, (.68,.81,1.))
        else:
            sk = emission('night', (.05,.09,.20), .05); rbox('dark', (120, 1, 130), 0, sk, c, 1, (50, WALL+16, 62)); s.lamp.at(1.); s.fill = area('door', (-85, -105, 48), (0, 0, 0), (55, 120), 11000 if s.state == 'fight' else 25000, (1., .81, .63)); s.fill.visible_glossy = True
    def bench_dress(s, st):
        """what lies about on every day of the week"""
        c = s.c; r = np.random.default_rng(12); day = st.startswith('morning')
        if day: jug(c, (15.5, 33.5, 0), -.35); tin_of_pegs(c, (1.8, 27.5, *TIN[2:]))
        if day: receipt(c, (16.2, 15.5, 0), -1.0)
        if st != 'evening': button(c, (11.2, 2.6, 0), .62, (.72,.68,.58), (0, 0, .4)); button(c, (12.9, 4.4, 0), .48, (.05,.06,.09)); coin(c, (9.4, 5.6, 0)); coin(c, (14.6, 1.6, 0), 1.06, (.42,.42,.41))
        st_ = M_metal('loose', (.55,.55,.56), .28, .3); clothespin(c, (12.8, 11.4, .49), (0, 0, .75) if st != 'evening' else (0, 0, 2.2), None, st_) if st != 'evening' else None
    def small(s, seed, area_=(-14, 22, -6.8, 24), n=130, nl=46):
        """crumbs of soap powder, lint and grit, dropped last on whatever is there"""
        tr = bvh([o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith(('board', 'coin', 'bt'))]); r = np.random.default_rng(seed); q = [(r.uniform(*area_[:2]), r.uniform(*area_[2:])) for _ in range(n)]; q = [p for p in q if math.hypot(*p) > 4.3 and p[1] > EDGE+.6]; scatter(crumb_shapes(Mat('powder', base=(.70,.71,.72), rough=.9, sss=.1).m, 4, seed), q[:n//2], tr, size=(.015, .075), seed=seed, name='pow'); scatter(crumb_shapes(Mat('grit', base=(.16,.12,.08), rough=.95).m, 3, seed+1), q[n//2:], tr, size=(.012, .06), seed=seed+1, name='grit'); lint(s.c, area_, nl, seed, tr)
    def heap(s):
        D = np.load(baked('heap.npz')); M = dict(towel=('terry', (.70,.695,.675), .22, .28, 2.), tee=('jersey', (.755,.755,.755), .42, .075, 2.1), towel2=('terry', (.74,.73,.695), .22, .26, 2.), tee2=('jersey', (.78,.775,.755), .44, .075, 2.1), tee3=('jersey', (.80,.785,.745), .44, .075, 2.1)); s.cl = []
        for i, n in enumerate(D['n']): w, col, tr, th, hw = M[str(n)]; a, b = D['s'][i], D['s'][i+1]; o = soft('white_'+n, D['X'][a:b], D[f'{n}_F'], D[f'{n}_uv'], M_cotton('c_'+n, col, w, tr, 1., hw), {k: D[f'{n}_{k}'] for k in ('hem', 'alg', 'seam')}, th, 2 if n in ('tee2', 'tee3') else 1); s.cl.append(o)
        [fuzz_on(D['X'][D['s'][i]:D['s'][i+1]].astype(float), D[f'{n}_F'], 3800, (-13, 1.5, 9), 9., seed=i) for i, n in enumerate(D['n']) if n in ('tee2', 'tee3')]
        s.toe = sock_obj('toe', np.load(baked('toe_b.npy')))
        if s.state == 'morning_care': s.label_at = ((-13.2, -2.6, 9.6), (.50, -.30, -.80), 4.3, 6.6)
        s.label(); return s.toe
    def label(s):
        """the care label, sewn in the hem just left of the toe, lying on the shirt below"""
        img = picture('care3', 780, 1200, """D.rectangle((0, 0, W, H), fill=(243, 241, 235)); k = (40, 42, 50)
D.text((W/2, 92), '100% COTTON', font=font('sans', 84), fill=k, anchor='mm'); D.line((70, 170, W-70, 170), fill=k, width=6)
x, y, z = 70, 250, 280; D.rectangle((x, y, x+z, y+z), outline=k, width=15); D.ellipse((x+22, y+22, x+z-22, y+z-22), outline=k, width=13); D.line((x-26, y-26, x+z+26, y+z+26), fill=k, width=17); D.line((x+z+26, y-26, x-26, y+z+26), fill=k, width=17)
x = 430; D.rectangle((x, y, x+z, y+z), outline=k, width=15); D.arc((x+8, y-128, x+z-8, y+118), 14, 166, fill=k, width=14)
D.text((W/2, 690), 'HANG', font=font('sans', 232), fill=k, anchor='mm'); D.text((W/2, 905), 'DRY', font=font('sans', 232), fill=k, anchor='mm'); D.line((70, 1050, W-70, 1050), fill=k, width=6); D.text((W/2, 1122), 'M', font=font('sans', 96), fill=k, anchor='mm')""") if s.state == 'morning_care' else picture('care', 420, 760, """D.rectangle((0, 0, W, H), fill=(243, 241, 235)); k = (52, 54, 60)
D.text((W/2, 70), '100% COTTON', font=font('sans', 54), fill=k, anchor='mm'); D.line((50, 118, W-50, 118), fill=k, width=4)
x = 40; y = 160
D.line([(x, y+16), (x+14, y+80), (x+86, y+80), (x+100, y+16)], fill=k, width=6); D.arc((x, y+4, x+50, y+30), 0, 180, fill=k, width=5); D.arc((x+50, y+4, x+100, y+30), 0, 180, fill=k, width=5); D.text((x+50, y+54), '40', font=font('sans', 34), fill=k, anchor='mm')
x = 165; D.polygon([(x, y+84), (x+48, y+4), (x+96, y+84)], outline=k, width=6)
x = 285; D.rectangle((x, y+2, x+88, y+86), outline=k, width=6); D.ellipse((x+8, y+10, x+80, y+78), outline=k, width=5); D.ellipse((x+38, y+38, x+50, y+50), fill=k)
[D.text((W/2, 320+i*54), t, font=font('sans', 36), fill=k, anchor='mm') for i, t in enumerate(('MACHINE WASH WARM', 'WITH LIKE COLORS', 'TUMBLE DRY LOW', 'WARM IRON'))]
D.line((50, 560, W-50, 560), fill=k, width=3); D.text((W/2, 625), 'M', font=font('sans', 84), fill=k, anchor='mm')"""); m = Mat('care', rough=.55, spec=.4, sheen=.3); lo = m.coord('UV'); m.to('base', tex(m, img)).to('Normal', m.bump(m.n('ShaderNodeTexWave', {'Vector': m.mapping(lo, (1, 1.8, 1)), 'Scale': 42.}, wave_type='BANDS', bands_direction='Y').outputs['Fac'], .25, .006))
        t = m.n('ShaderNodeBsdfTranslucent', {'Color': tex(m, img)}); x = m.n('ShaderNodeMixShader', {0: .25, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); tr = bvh([o for o in s.cl if o.name.startswith(('white_tee2', 'white_tee'))]); s.lab_tree = tr
        A, D_, w, h = s.label_at; A, D_ = np.array(A, float), np.array(D_, float); D_ /= np.linalg.norm(D_); O = np.array([.66, -.46, .60]); O -= D_*(O@D_); O /= np.linalg.norm(O); S_ = np.cross(D_, O); nu, nv = 12, 26; V = []
        for i in range(nu):
            for j in range(nv):
                u, v = (i/(nu-1)-.5)*w, j/(nv-1)*h; p = A+S_*u+D_*v; hit, nr, _, _ = tr.ray_cast(Vector(p+O*5), Vector(-O), 9.); q = np.array(hit) if hit else p; V.append(q)
        V = np.array(V).reshape(nu, nv, 3); k = np.linspace(0, 1, nv); lift = np.convolve(np.pad((V-A)@O.reshape(3), ((0, 0), (4, 4)), 'edge').max(0), np.ones(9)/9, 'valid'); G = np.array([[A+S_*(i/(nu-1)-.5)*w+D_*k[j]*h+O*(lift[j]+.10+.35*k[j]**2+.10*math.sin(k[j]*5+i*.12)) for j in range(nv)] for i in range(nu)]); o = mesh('care', G.reshape(-1, 3), grid_faces(nu, nv)[:, ::-1], m.m, True, s.c, np.array([(1-i/(nu-1), 1-j/(nv-1)) for i in range(nu) for j in range(nv)])); q = o.modifiers.new('u', 'SUBSURF'); q.levels = q.render_levels = 1; q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .02; return o
    label_at = ((-16.9, -1.9, 9.2), (.42, -.16, -.90), 2.1, 3.6)

    # ---------------------------------------------------------------- the four states
    def morning(s):
        s.heap(); s.small(3); D = np.load(baked('shirt2.npz')); s.shirt = soft('shirt', D['X'], D['F'], D['uv'], M_cotton('poplin', (.80,.79,.76), 'plain', .66, .7, 1.0, .055), {k: D[k] for k in ('hem', 'alg', 'seam')}, .05, 2); m = s.shirt.modifiers.new('play', 'MESH_CACHE'); m.cache_format = 'PC2'; m.filepath = CD+'shirt2.pc2'; m.time_mode = 'FRAME'; m.play_mode = 'CUSTOM'; m.forward_axis = 'POS_Y'; m.up_axis = 'POS_Z'; m.eval_frame = 0; s.shirt.modifiers.move(2, 0); s.shirt_at(1.5)
        s.shirtsun = lamp_bulb((52, 34, 112), 1.3e7, (1., .94, .84), 1.6); s.shirtsun.visible_glossy = False; q = coll('shirt_only', hidden=True); q.objects.link(s.shirt); s.shirtsun.light_linking.receiver_collection = q
        tg = (-2.6, 0, 5.); T = (-11.1, .3, 6.7); s.views = dict(a_land=view(50, 36, -90, 30, tg, 4.), a_drift=view(50, 36, -85, 30, (-2.2, .2, 4.8), 4.), a_far=view(50, 50, -90, 30, (-1.8, 0, 4.6), 3.2), a_cloth=view(50, 60., -90, 30, (-1.5, 0, 4.6), 8., (-1.5, -38.7, 26.95)), a_hem=view(50, 52., -90, 30, (-1.7, 0, 4.7), 4.), b_toe=view(85, 30, -117, 32, T, 6.3, (-12.4, .6, 8.2)), b_close=view(85, 28.4, -115, 32, T, 6.3, (-12.4, .6, 8.2)))
    def morning_sock(s):
        s.heap(); s.toe.hide_render = True; s.small(3); s.sock = sock_obj('thrown', np.load(baked('throw_b.npy')), CD+'throw_b.pc2'); s.sock_at(.9); s.views = dict(c_in=view(85, 43, -50, 55, (-1.2, -.7, 2.2), 5.), c_end=view(85, 39.8, -50, 55, (-.9, -.5, 2.3), 5.), c_exit=view(85, 38, -66, 42, (-.4, -.4, 2.4), 4.5))
    def whites(s, x, y, turn=0., items=None, seed=20):
        z = .02; M = {'t': M_cotton('w_terry', (.76,.75,.72), 'terry', .15, .5, 2.), 'p': M_cotton('w_pillow', (.79,.785,.77), 'plain', .3, .7, 2.6), 'j': M_cotton('w_tee', (.80,.79,.76), 'jersey', .3, .6, 2.)}
        for i, (k, W, L, ku, kv, d, th, dx, dy, tn, fl) in enumerate(items or (('t', 66, 44, 3, 2, .56, .32, 0, 0, .03, 0), ('p', 70, 46, 3, 2, .34, .10, -.6, .5, -.03, 0), ('t', 62, 43, 3, 2, .54, .30, .5, -.3, .05, 0), ('j', 60, 42, 3, 2, .31, .09, -.4, .2, -.05, 0), ('j', 62, 40, 3, 2, .31, .09, .3, .4, .04, 1), ('t', 40, 40, 2, 2, .52, .30, .2, .3, -.06, 0))): o, h = folded({'t': 'towel', 'p': 'pillow', 'j': 'teef'}[k]+str(i), W, L, ku, kv, d, M[k], (x+dx, y+dy, z), turn+tn, seed+i, .5, th, 1.5, bool(fl)); z += h; s.cl = getattr(s, 'cl', [])+[o]
        return z
    def white_light(s, p):
        """the doorway again, for the cotton only: whites have to look washed"""
        o = area('door2', (-60, -80, 60), (0, 20, 4), (60, 110), p, (1., .84, .66)); o.visible_glossy = False; q = coll('cotton_only', hidden=True); [q.objects.link(w) for w in s.cl]; o.light_linking.receiver_collection = q
    def fight(s):
        s.whites(-21, 21, .10); s.white_light(40000); tin_of_pegs(s.c, (-3.5, 25, *TIN[2:])); jug(s.c, (12, 34, 0), .3); s.small(5); s.sock = sock_obj('flop', np.load(baked('throw_b.npy')), CD+'flop_b.pc2'); s.sock_flop(0.); s.dot.pose(.30, .10, math.radians(-20), 0)
        s.views = dict(hit=view(50, 24, -30, 24, (0, 0, 3.0), 4.), hold=view(50, 24, -48, 24, (0, 0, 3.0), 4.), out=view(50, 24, -68, 24, (0, 0, 3.0), 4.))
    def evening(s):
        s.whites(1.0, 19.6, -.05, (('t', 60, 33, 3, 2, .50, .30, 0, 0, 0, 0), ('j', 57, 31, 3, 2, .30, .09, .3, .4, .06, 1)), 30); s.whites(3.0, 33.8, .04, tuple((q[0], q[1], q[2]-14, *q[3:]) for q in (('t', 66, 44, 3, 2, .56, .32, 0, 0, .03, 0), ('p', 70, 45, 3, 2, .34, .10, -.6, .3, -.03, 0), ('t', 62, 43, 3, 2, .54, .30, .5, -.3, .05, 0), ('j', 60, 42, 3, 2, .31, .09, -.4, .2, -.05, 0), ('t', 58, 43, 3, 2, .50, .30, .2, .1, .02, 0))), 40); s.white_light(90000); st = tin_of_pegs(s.c, TIN, 13, 2, True); sock_obj('hung', np.load(baked('hang_b.npy'))); f = math.radians(-68); R = TIN[2]+.02; clothespin(s.c, (TIN[0]+R*math.cos(f), TIN[1]+R*math.sin(f), TIN[4]+1.55), (0, math.pi/2+.10, f), None, st, .055)
        wicker(s.c, 33, 22, 26, 22, 7.5, M_wicker()); s.cup((10.05, .15, 0)); s.glasses((9.6, 8.6, 0), .16); s.spoon((17.6, 1.5, 0), 1.9); s.small(7, (-14, 22, -6.8, 12), 90, 34)
        s.views = dict(m_start=view(85, 45, -80, 30, (.3, .2, 3.6), 5., (0, -3.2, 4.0)), m_mid=view(85, 45, -80, 44, (3.6, .8, 3.4), 6.3, (3, -3, 4.1)), m_end=view(85, 45, -80, 55, (6.1, 1.1, 3.2), 11., (4.6, -1, 4.2)), m_ember=view(85, 43.4, -80, 55, (6.1, 1.1, 3.2), 11., (4.6, -1, 4.2)), k_fall=view(85, 22, -89, 57.1, (10.0, .1, 3.62), 5.6, (10., .1, 3.62)),
            r_a=view(50, 31, -58, 28, (0, 0, 3.2), 4.), r_b=view(50, 31, -80, 28, (0, 0, 3.2), 4.), r_c=view(50, 31, -103, 28, (0, 0, 3.2), 4.))

    # ---------------------------------------------------------------- the cup, whose coffee is a true mirror
    def cup(s, loc, R=4.7, H=4.75, lev=3.62):
        g = empty('cup', s.c, loc); m = room.M_ceramic('stoneware', (.60,.55,.47), (.16,.10,.06), .26, .55); w = wrap(m); o = w.coord('Object'); z = sep(w, o)[2]; i = w.b.inputs['Base Color']; rim = w.ramp(w.math('ADD', w.math('SUBTRACT', H, z), w.math('MULTIPLY', w.noise(o, 1.3, 4, .6), .22)), [(.13, 1), (.26, 0)]); foot = w.ramp(w.math('ADD', z, w.math('MULTIPLY', w.noise(o, .5, 3), .3)), [(.62, 1), (.66, 0)]); c = w.mix(w.math('MULTIPLY', rim, .85), i.links[0].from_socket, (.15,.075,.035)); w.to('base', w.mix(foot, c, (.33,.23,.15))); w.to('rough', w.math('MAXIMUM', smudge(w, o, .24, .16, .3), w.math('MULTIPLY', foot, .8)))
        b = lathe('cupb', fillet([(0,.22),(2.35,.22),(2.45,0),(2.80,0),(2.9,.35),(3.95,1.3),(R-.12,3.0),(R,H),(R-.26,H),(R-.40,3.0),(3.6,1.55),(2.4,.62),(0,.6)], [0,.04,.05,.06,.2,.9,1.2,.12,.12,1.2,.9,.6,0], 9), m, 192, s.c); b.parent = g; P = catmull([(R-.35, 0, 3.75), (R+1.1, 0, 4.0), (R+1.95, 0, 3.1), (R+1.35, 0, 2.05), (R-.75, 0, 1.75)], 14); v, f, uv = tube(P, np.interp(np.linspace(0, 1, len(P)), [0,.15,.85,1], [.52,.36,.36,.50]), 18, up=(0, 1, 0)); v[:, 1] *= 1.5; h = mesh('cuph', v, f, m, True, s.c); h.parent = g; g.rotation_euler = (0, 0, -.42)
        # coffee: slope of the surface = sum over the round basin's own modes, amplitudes keyed by coffee_at
        a = R-.355; s.kn = np.array([3.8317, 7.0156, 10.1735, 13.3237, 16.4706, 19.6159, 22.7601, 25.9037, 29.0468])/a; r = np.linspace(0, 1, 1024)*a; J = np.array([[np.mean(np.cos(q-k*x*np.sin(q))) for x in r] for k in s.kn for q in [np.linspace(0, math.pi, 400)]]); s.modes = len(s.kn); m = Mat('coffee', base=(.0085,.0030,.0011), rough=.0, ior=1.36, spec=.5); o = m.coord('Object'); q = sep(m, o); rr = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', q[0], q[0]), m.math('ADD', m.math('MULTIPLY', q[1], q[1]), 1e-9))); vec = comb(m, m.math('DIVIDE', rr, a), .5, 0.); s.amp = []; slope = None
        for i in range(0, s.modes, 3):
            im = bpy.data.images.new(f'J{i}', 1024, 1, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([J[i:i+3].T, np.ones((1024, 1))], 1).astype(np.float32).ravel()); im.pack(); t = m.n('ShaderNodeTexImage', {'Vector': vec}, image=im, extension='EXTEND'); ch = m.n('ShaderNodeSeparateColor', {0: t.outputs[0]}).outputs
            for k in range(3): v = m.t.nodes.new('ShaderNodeValue'); v.name = f'amp{i+k}'; v.outputs[0].default_value = 0.; s.amp.append(v.outputs[0]); x = m.math('MULTIPLY', ch[k], v.outputs[0]); slope = x if slope is None else m.math('ADD', slope, x)
        # a meniscus where the coffee climbs the glaze
        slope = m.math('ADD', slope, m.math('MULTIPLY', m.math('EXPONENT', m.math('DIVIDE', m.math('SUBTRACT', rr, a), .10)), .9)); nn = comb(m, m.math('MULTIPLY', m.math('DIVIDE', q[0], rr), m.math('MULTIPLY', slope, -1.)), m.math('MULTIPLY', m.math('DIVIDE', q[1], rr), m.math('MULTIPLY', slope, -1.)), 1.); vt = m.n('ShaderNodeVectorTransform', {0: nn}, vector_type='NORMAL', convert_from='OBJECT', convert_to='WORLD').outputs[0]; m.to('Normal', m.n('ShaderNodeVectorMath', {0: vt}, operation='NORMALIZE').outputs[0]); ring = m.ramp(m.math('DIVIDE', rr, a), [(.955, 0), (.99, 1)]); m.to('base', m.mix(m.math('MULTIPLY', ring, .8), (.0085,.0030,.0011), (.075,.028,.009)))
        d = lathe('coffee', [(q, 0) for q in np.linspace(a+.03, .0, 24)], m.m, 160, s.c); d.location = (0, 0, lev); d.parent = g; bub = Mat('bub', base=(.20,.10,.045), rough=.08, coat=1.); H_ = coll('bubs', hidden=True); bo = mesh('bb', *((lambda A, T: (np.stack([np.cos(A)*np.sin(T), np.sin(A)*np.sin(T), np.cos(T)], -1).reshape(-1, 3)*.5, grid_faces(16, 9, True)[:, ::-1]))(*sphere_pts(16, 9))), bub.m, True, H_); g_ = np.random.default_rng(3); n = 26; th = np.r_[g_.normal(2.2, .25, 17), g_.normal(4.6, .2, 9)]; rd = a-.07-np.abs(g_.normal(0, .07, n)); sz = g_.uniform(.03, .12, n); e = np.tile(np.eye(3)[None], (n, 1, 1)); bb = instancer('bubbles', (np.c_[rd*np.cos(th), rd*np.sin(th), np.full(n, lev+.0)], e[:, 0], e[:, 1], e[:, 2], np.c_[sz, sz, sz*.6], sz), [bo], s.c); bb.parent = g
        # a stain inside the wall, and one dried drop outside
        s.cupg = g; return g
    def coffee_at(s, t, kicks=(0., .5), k=None, gain=1.):
        """surface waves of a round cup: every kick excites the basin's modes together; gravity and surface tension pull them apart into rings"""
        w = np.sqrt((981.*s.kn+55.*s.kn**3)*np.tanh(s.kn*2.4)); damp = .9+.030*s.kn**2*1.4; A = np.array([.16, .45, .85, 1.15, 1.30, 1.25, 1.05, .80, .55])*.50*gain; amp = np.zeros(s.modes)
        for q in kicks:
            if t > q: amp += A*np.sin(w*(t-q))*np.exp(-damp*(t-q))
        for v, a in zip(s.amp, amp):
            v.default_value = float(a)
            if k is not None: v.keyframe_insert('default_value', frame=k)
    def glasses(s, loc, turn):
        """folded, lying on their arms with the lenses up"""
        g = empty('specs', s.c, loc); g.rotation_euler = (0, 0, turn); m = Mat('acetate', rough=.16, spec=.55, coat=.4, coat_rough=.05); o = m.coord('Object'); n = m.noise(o, 1.5, 4, .6, 1.2); m.to('base', m.mix(m.ramp(n, [(.42, 0), (.60, 1)]), (.040,.016,.007), (.23,.095,.030))).to('rough', smudge(m, o, .17, .14, .4)); gl = M_clear('lensm', (1, 1, 1), 1.5, 0., (.90,.92,.92), .12)
        for sx in (-1, 1):
            a = np.arange(72)/72*TAU; ex = 2/2.7; X = np.sign(np.cos(a))*np.abs(np.cos(a))**ex*2.45+sx*3.35; Y = np.sign(np.sin(a))*np.abs(np.sin(a))**ex*1.85; P = np.c_[X, Y, 1.05+.035*(X**2)*.35]; v, f, uv = tube(P, .17, 10, True, up=(0, 0, 1)); q = mesh('rim', v, f, m.m, True, s.c); q.parent = g; r = np.linspace(0, 1, 9); V = np.array([(sx*3.35+(x-sx*3.35)*t, y*t, zz-.22*(1-t*t)*-1.) for x, y, zz in P for t in r]); q = mesh('len', V, grid_faces(72, 9, True), gl, True, s.c); so = q.modifiers.new('s', 'SOLIDIFY'); so.thickness = .16; q.parent = g
            h = rbox('lug', (.75, .55, .42), .12, m.m, s.c, 3, (sx*5.95, .75, .92)); h.parent = g; y0 = .75; P = catmull([(sx*6.1, y0, .80), (sx*5.6, y0+.12, .42), (sx*2.0, y0-.10-.28*sx, .24+.18*(sx > 0)), (-sx*3.6, y0-.5-.35*sx, .22+.22*(sx > 0)), (-sx*5.7, y0-1.6-.3*sx, .20+.2*(sx > 0))], 12); v, f, uv = tube(P, np.interp(np.linspace(0, 1, len(P)), [0,.1,.6,1], [.16,.15,.17,.24]), 10, up=(0, 1, 0)); w = v-np.repeat(P, 10, 0); w[:, 1] *= 1.7; v = np.repeat(P, 10, 0)+w; q = mesh('temple', v, f, m.m, True, s.c); q.parent = g; hg = rbox('hinge', (.35, .22, .22), .04, M_metal('hng', (.62,.48,.25), .25), s.c, 2, (sx*5.75, .95, .62)); hg.parent = g
        v, f, uv = tube(catmull([(-1.0, .55, 1.06), (-.5, .95, 1.0), (.5, .95, 1.0), (1.0, .55, 1.06)], 10), .17, 10, up=(0, 0, 1)); q = mesh('bridge', v, f, m.m, True, s.c); q.parent = g; g.rotation_euler = (-.05, 0, turn); return g
    def spoon(s, loc, turn):
        m = M_metal('spoonm', (.66,.65,.63), .16, .3, 'X'); g = empty('spoon', s.c, loc); g.rotation_euler = (0, 0, turn); n = 60; t = np.linspace(0, 1, n); x = t*13.; w = np.interp(t, [0,.05,.25,.60,.68,.80,.92,1.], [.42,.55,.40,.24,.36,1.25,1.05,.02]); w = np.convolve(np.pad(w, 3, 'edge'), np.ones(7)/7, 'valid'); zc = .12+.55*np.exp(-((t-.60)/.14)**2)+.10*(1-t); cup = np.interp(t, [0,.62,.70,.85,1.], [-.05,-.05,.10,.42,.25]); V = np.array([(x[i], w[i]*q, zc[i]+cup[i]*q*q) for i in range(n) for q in np.linspace(-1, 1, 11)]); o = mesh('spo', V, grid_faces(n, 11), m, True, s.c); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .13; q = o.modifiers.new('u', 'SUBSURF'); q.levels = q.render_levels = 1; o.parent = g; return g

    # ---------------------------------------------------------------- things that move
    def globe_at(s, level, k=None):
        if s.lamp: s.lamp.at(level, k)
    def _play(s, o, f, k):
        m = o.modifiers['play']; m.eval_frame = f
        if k is not None: m.keyframe_insert('eval_frame', frame=k)
    def shirt_at(s, t, k=None): s._play(s.shirt, clamp(t, 0, 1.55)*48, k)
    def shirt_off(s, k=None):
        s.shirt.hide_render = True
        if k is not None: key(s.shirt, 'hide_render', k)
    def sock_at(s, t, k=None): s._play(s.sock, clamp(t, 0, .93)*48, k)
    def sock_flop(s, t, k=None): s._play(s.sock, clamp(t*1.1, 0, .70)*48, k)

# ------------------------------------------------------------------ the step, the bowl, the dog that has been fed
FZ = -17.; PSI = math.radians(-18.); BOWL = (18.3, 10.4)
def rw(lx, ly, z=0.): return (lx*math.cos(PSI)-ly*math.sin(PSI), lx*math.sin(PSI)+ly*math.cos(PSI), z)
def ribbon(name, P, N, w, t, mat, c=None):
    """a flat strap along P whose flat side faces N"""
    P, N = np.asarray(P, float), np.asarray(N, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = N-T*(N*T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]; B = np.cross(T, N); pr = [(-w/2, -t*.3), (-w/2+.04, -t/2), (w/2-.04, -t/2), (w/2, -t*.3), (w/2, t*.3), (w/2-.04, t/2), (-w/2+.04, t/2), (-w/2, t*.3)]; V = np.stack([P+B*a+N*b for a, b in pr], 1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; uv = np.stack([np.repeat(L, 8), np.tile([0, .04, w-.04, w, w, w-.04, .04, 0], len(P))], -1); return mesh(name, V.reshape(-1, 3), grid_faces(len(P), 8, False, True), mat, True, c, uv)
