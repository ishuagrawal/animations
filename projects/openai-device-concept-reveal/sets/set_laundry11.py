"""the laundry bench with a T-shirt straight out of the washer: rumpled, its neck towards Dot, the care tag standing up out of the neck and facing Dot"""
from set_laundry9 import *
import set_laundry as L
SEED = int(os.environ.get('SEED', 2)); FX = np.array([math.cos(math.radians(-14.)), math.sin(math.radians(-14.))]); TW, TL = 3.1, 5.3
CARE = """D.rectangle((0, 0, W, H), fill=(247, 246, 242)); k = (16, 17, 24)
from PIL import ImageFont
def row(y, s, z=82, f='sans'): D.text((W/2, y), s, font=ImageFont.truetype('/System/Library/Fonts/HelveticaNeue.ttc', z, index=1 if f == 'bold' else 10), fill=k, anchor='mm')
row(130, '100% COTTON', 104); row(246, 'MADE IN PORTUGAL', 78); w_ = 9
D.line((120, 318, W-120, 318), fill=k, width=5)
x, y, z = 96, 372, 142                                                              # tub, bleach, tumble, line, iron
D.line((x, y+20, x+18, y+z-6, x+z-18, y+z-6, x+z, y+20), fill=k, width=w_, joint='curve'); D.line([(x+4+i*(z-8)/24, y+34+7*np.sin(i*.8)) for i in range(25)], fill=k, width=w_-2); D.text((x+z/2, y+88), '30', font=font('sans', 56), fill=k, anchor='mm')
x += 164; D.polygon((x, y+z-6, x+z, y+z-6, x+z/2, y+10), outline=k, width=w_); D.line((x+6, y+6, x+z-6, y+z), fill=k, width=w_); D.line((x+z-6, y+6, x+6, y+z), fill=k, width=w_)
x += 164; D.rectangle((x+4, y+10, x+z-8, y+z-4), outline=k, width=w_); D.ellipse((x+18, y+24, x+z-22, y+z-18), outline=k, width=w_-1); D.line((x-8, y-2, x+z+4, y+z+8), fill=k, width=w_+1); D.line((x+z+4, y-2, x-8, y+z+8), fill=k, width=w_+1)
x += 164; D.rectangle((x+4, y+10, x+z-8, y+z-4), outline=k, width=w_); D.arc((x+4, y-48, x+z-8, y+66), 0, 180, fill=k, width=w_)
x += 164; D.line((x, y+z-8, x+z, y+z-8, x+z-16, y+40, x+38, y+40), fill=k, width=w_, joint='curve'); D.line((x, y+z-8, x+16, y+84, x+z-24, y+84), fill=k, width=w_, joint='curve'); D.ellipse((x+66, y+102, x+80, y+116), fill=k)
D.line((120, 572, W-120, 572), fill=k, width=5)
row(664, 'MACHINE WASH COLD'); row(770, 'DO NOT BLEACH'); row(876, 'DO NOT TUMBLE DRY'); row(1010, 'HANG DRY', 150, 'bold'); row(1144, 'COOL IRON')
D.line((120, 1226, W-120, 1226), fill=k, width=5); row(1330, 'M', 130, 'bold'); row(1470, 'SEE OTHER SIDE', 62)
"""
def M_satin(img):
    """printed satin tape: a tight weave that shines across the tape"""
    m = Mat('satin', rough=.55, spec=0., sheen=0.); tx = tex(m, img); pap = m.ramp(tx, [(.15, 0), (.75, 1)]); m.to('base', m.mix(pap, (.0010, .0010, .0013), (.80, .79, .77))); u = sep(m, m.coord('UV')); wv = m.math('MULTIPLY', m.math('SINE', m.math('MULTIPLY', u[0], 640.)), m.math('SINE', m.math('MULTIPLY', u[1], 1500.))); lo = m.noise(m.mapping(m.coord('UV'), (3., 5., 1.)), 1., 3, .6)
    m.to('Normal', m.bump(wv, .30, .003, m.bump(lo, .35, .05)))
    for k, v in (('Anisotropic', .55), ('Anisotropic Rotation', .25)):
        if k in m.b.inputs: m.b.inputs[k].default_value = v
    t = m.n('ShaderNodeBsdfTranslucent', {'Color': (.95, .93, .88, 1)}); x = m.n('ShaderNodeMixShader', {0: m.math('MULTIPLY', pap, .12), 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_tee():
    """washed jersey; round the neck a ribbed band"""
    m = wrap(M_cotton('tee11', (.80, .79, .765), 'jersey', .30, 1.15, 2.0)); nk, al = attr(m, 'nk'), attr(m, 'alg'); i = m.b.inputs['Normal']; old = i.links[0].from_socket; r = m.math('MULTIPLY', m.math('SINE', m.math('MULTIPLY', al, 36.)), m.ramp(nk, [(.05, 1), (.10, 0)])); m.to('Normal', m.bump(r, .55, .035, old)); return m.m
def tag(c, A, up, out, side, mat):
    """a folded piece of tape.  A: middle of the sewn edge; it leaves the cloth along `up`, bends back along `out`"""
    n, w = 34, 15; S = np.linspace(0, 1, n); W_ = np.linspace(-.5, .5, w); th = np.interp(S, (0, .12, .45, 1.), (72., 60., 46., 34.)); th = np.radians(np.convolve(np.pad(th, 4, 'edge'), np.ones(9)/9, 'valid')); d = np.cos(th)[:, None]*out+np.sin(th)[:, None]*up; P = A+np.r_[np.zeros((1, 3)), np.cumsum((d[1:]+d[:-1])/2*(TL/(n-1)), 0)]; N = np.cross(side, d); G = []; obs = []
    for q, (dz, b) in enumerate(((0., 1.), (-.075, -1.))):                             # the front of the loop and its back
        X = P[:, None]+W_[None, :, None]*TW*side+N[:, None]*((dz*np.minimum(1, (1-S)*7)**.5)[:, None]+.16*(W_[None]*2)**2*S[:, None]+.05*np.sin(S*5.+1)[:, None]*W_[None]*2)[..., None]; uv = np.stack([np.tile(W_+.5, n), np.repeat(S, w)], -1); f = grid_faces(n, w); obs.append(mesh('tag11', X.reshape(-1, 3), f, mat, True, c, uv))
    for o in obs: s_ = o.modifiers.new('s', 'SOLIDIFY'); s_.thickness = .012; u_ = o.modifiers.new('u', 'SUBSURF'); u_.levels = u_.render_levels = 1
    return obs, P, N
class Laundry11(Laundry):
    def __init__(s, state='eleven'): super().__init__('morning_eleven')
    def morning_eleven(s):
        s.small(3); s.toe = type('o', (), dict(hide_render=False))(); D = np.load(f'{ROOT}/cache/tee11s_{SEED}.npz'); X = D['X'].astype(float); U, sd, hem, bd = D['uv'], D['side'], D['hem'], D['bd']; L_ = 60.
        nk = np.where((np.abs(U[:, 0]) < 11.) & (U[:, 1] > L_-9.), np.clip(hem/2.0*.08, 0, 1), 1.); s.tee = soft('tee11', X, D['F'], U, M_tee(), {**{k: D[k] for k in ('hem', 'alg', 'seam')}, 'nk': nk.astype(np.float32)}, .075, 2); s.X = X; s.D = D
        vg = s.tee.vertex_groups.new(name='thick'); sm_ = np.nonzero(sd == .5)[0]; vg.add([int(q) for q in range(len(sd))], 1., 'REPLACE'); vg.add([int(q) for q in sm_], 0., 'REPLACE'); so_ = next(q for q in s.tee.modifiers if q.type == 'SOLIDIFY'); so_.vertex_group = 'thick'; so_.thickness_vertex_group = .02
        me = s.tee.data; ev_ = np.empty(len(me.edges)*2, np.int32); me.edges.foreach_get('vertices', ev_); ev_ = ev_.reshape(-1, 2); cr = me.attributes.new('crease_edge', 'FLOAT', 'EDGE'); cr.data.foreach_set('value', ((sd[ev_[:, 0]] == .5) & (sd[ev_[:, 1]] == .5)).astype(np.float32))      # the seam is a curve of its own, not pulled in by the cloth on either side
        def at(u, v, side): q = np.where(np.abs(sd-side) < .1)[0]; return X[q[np.argsort((U[q, 0]-u)**2+(U[q, 1]-v)**2)[:4]]].mean(0)
        e, i_ = at(0, 54.6, 1), at(0, 52.7, 1); sl, sr = at(-1.8, 52.7, 1), at(1.8, 52.7, 1); s.neck = e; side = sr-sl; side[2] *= .5; side /= np.linalg.norm(side); up = np.array([0, 0, 1.]); out = -np.array([*FX, 0.]); out -= side*(out@side); out /= np.linalg.norm(out); side = np.cross(up, out)*np.sign(np.cross(up, out)@side)
        side = np.cross(out, up)                                                      # to the right as Dot sees it
        img = picture('care11', 990, 1610, CARE); s.satin = M_satin(img); s.tagp = empty('tagpiv', c := s.c, tuple(i_)); s.tagl, P, N = tag(c, i_+np.array([0, 0, .34])+out*.30, up, out, side, s.satin); s.tagat = P[len(P)//2]; s.tagn = N[len(N)//2]; bpy.context.view_layer.update(); [(setattr(o, 'parent', s.tagp), setattr(o, 'matrix_parent_inverse', s.tagp.matrix_world.inverted())) for o in s.tagl]
        m = s.tee.modifiers.new('play', 'MESH_CACHE'); m.cache_format = 'PC2'; m.filepath = f'{ROOT}/cache/tee11s_lift_{SEED}.pc2'; m.time_mode = 'FRAME'; m.play_mode = 'CUSTOM'; m.forward_axis = 'POS_Y'; m.up_axis = 'POS_Z'; m.eval_frame = 0; s.tee.modifiers.move(len(s.tee.modifiers)-1, 0); s.play = m; Q = np.load(f'{ROOT}/cache/tee11_lift_{SEED}.npz'); s.ref, s.lfps = Q['ref'], float(Q['fps']); s.tagp.rotation_mode = 'QUATERNION'; s.tp0 = np.array(s.tagp.location)
        print('TAG', s.tagat.round(2), 'normal', s.tagn.round(2), 'neck', e.round(2), flush=True)
        s.fz = fuzz_on(X, D['F'], 5000, tuple(e), 9., seed=4); s.soft9 = area('shirtwin', (-88, -8, 78), (-18, 12, 2), (70, 60), 52000., (.90, .95, 1.)); s.soft9.visible_glossy = False
    def lift_at(s, t, k=None):
        """t seconds after somebody took hold of the shirt by its neck"""
        def frame(P): x = P[2]-P[1]; x /= np.linalg.norm(x)+1e-9; y = P[3]-P[0]; y -= x*(y@x); y /= np.linalg.norm(y)+1e-9; return Matrix(np.stack([x, y, np.cross(x, y)], 1).tolist())
        e = min(len(s.ref)-1.001, max(0., t)*s.lfps); i = int(e); P = s.ref[i]*(1-e+i)+s.ref[i+1]*(e-i); R_ = frame(P) @ frame(s.ref[0]).transposed(); s.tagp.location = tuple(s.tp0+P[0]-s.ref[0][0]); q = R_.to_quaternion(); q0 = s.tagp.rotation_quaternion; (q.negate() if q0.dot(q) < 0 else None); s.tagp.rotation_quaternion = q; s.play.eval_frame = max(0., t)*s.lfps; s.fz.hide_render = t > 0
        if k is not None: key(s.tagp, 'location', k); key(s.tagp, 'rotation_quaternion', k); s.play.keyframe_insert('eval_frame', frame=k); s.fz.keyframe_insert('hide_render', frame=k)
