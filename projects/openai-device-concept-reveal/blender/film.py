"""blender -b --factory-startup -P blender/film.py -- OUT SCALE SPP scene [scene ...]        every frame of a scene with its overlaps -> OUT/<scene>/<film frame>.exr; frames on disk are kept
   blender -b --factory-startup -P blender/film.py -- OUT SCALE SPP scene @ t t t ...          graded stills at film seconds
   env: STEP=2 only every second frame; ONLY=shot,shot"""
import sys, os, time, json, subprocess; sys.path[:0] = [os.path.dirname(os.path.abspath(__file__))]
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/blender'); import rig; sys.modules['rig5'] = sys.modules['rig6'] = rig; from rig import *
a = sys.argv[sys.argv.index('--')+1:]; out, sc, spp = a[0], float(a[1]), int(a[2]); rest = a[3:]; stills = None
if '@' in rest: i = rest.index('@'); stills = [float(x) for x in rest[i+1:]]; rest = rest[:i]
import scenes as scenes_rooms, cut; STEP = int(os.environ.get('STEP', 1)); ONLY = os.environ.get('ONLY'); LIM = float(os.environ.get('TURN', 1e9)); T00 = time.time(); O = 200
for name in rest:
    n, cls, t0, t1, pre, post = cut.scene(name); fa, fb = cut.fr(t0), cut.fr(t1); SH = cut.shots(name); d = f'{out}/{name}'; os.makedirs(d, exist_ok=True)
    def which(f): return next((q for q, x, y in SH if x <= f < y), SH[0][0] if f < SH[0][1] else SH[-1][0])
    F = sorted({round(t*24) for t in stills}) if stills else [f for f in range(fa-pre, fb+post) if f % STEP == 0 and (not ONLY or which(f) in ONLY.split(','))]
    todo = [f for f in F if stills or not os.path.exists(f'{d}/{f:05d}.exr')]
    if not todo: print('DONE', name, flush=True); continue
    if time.time()-T00 > LIM: print('TURN', name, flush=True); break
    reset(); s = setup(sc, spp, .03 if sc > .6 else .08, True); quality(spp, .03 if sc > .6 else .09); tb = time.time(); S = getattr(scenes_rooms, cls)(); s.cycles.use_guiding = False
    if sc < .6: s.cycles.denoising_quality = 'BALANCED'; s.cycles.denoising_prefilter = 'FAST'
    cams = {}
    for q in {which(f) for f in todo}: c = camera(); c.name = 'cam_'+q; cams[q] = c
    for f in sorted({g for f in todo for g in (f-1, f, f+1)}): S.act(f/24, f+O)
    for f in sorted(todo):
        q = which(f)
        for g in (f-1, f, f+1): S.shoot(q, g/24, g+O, cams[q])
    for f in getattr(S, 'also', []): S.shoot(which(f), f/24, f+O, cams[which(f)])                 # cameras that the joins need although nothing is rendered there
    pr = getattr(S, 'prep', None); pr and pr(s, cams, sc); linear_all(); hook = getattr(S, 'after', None); hook and hook(); json.dump({k: v for k, v in CAMS.items()}, open(f'{d}/cams.json', 'w')); json.dump(dict(ev=S.ev), open(f'{d}/look.json', 'w')); print('BUILT', name, round(time.time()-tb, 1), len(todo), 'frames', flush=True)
    for f in todo:
        if time.time()-T00 > LIM: print('TURN', name, f, flush=True); break
        tb = time.time(); q = which(f); s.camera = cams[q]; s.render.motion_blur_shutter = S.shutter(f/24, q); fx = getattr(S, 'per_frame', None); fx and fx(f/24, q); s.frame_set(f+O); p = f'{out}/still_{name}_{f/24:06.2f}' if stills else f'{d}/{f:05d}'; s.render.filepath = p+('.exr' if stills else '.part.exr')
        if name == 'end' and f/24 > cut.TOP-.35:                                                        # everything but the ring is black by now: only its neighbourhood is worked out
            import ending; bx, by, brx, bry, _, _ = ending.ring(f/24); r_ = s.render; r_.use_border, r_.use_crop_to_border = True, False; r_.border_min_x, r_.border_max_x, r_.border_min_y, r_.border_max_y = (bx-brx-40)/1920, (bx+brx+40)/1920, 1-(by+bry+40)/1080, 1-(by-bry-40)/1080
        bpy.ops.render.render(write_still=True)
        if stills: subprocess.run([ROOT+'/.venv/bin/python', ROOT+'/post/look.py', p+'.png', str(S.ev+scenes_rooms.EVT.get(name, 0.)), p+'.exr'], cwd=ROOT); (os.environ.get('KEEP') or os.remove(p+'.exr'))
        else: os.replace(p+'.part.exr', p+'.exr')
        print('FRAME', name, f, round(time.time()-tb, 1), flush=True)
    else: print('DONE', name, flush=True)
