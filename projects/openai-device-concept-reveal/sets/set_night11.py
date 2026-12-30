"""the dinner table hours later: cleared, wiped, one mug left; Dot is still there"""
from set_night9 import *
import set_night9 as N9, set_table as ST_
if not hasattr(ST_, 'stains0'): ST_.stains0 = ST_.stains; ST_.stains = lambda st: ST_.stains0('late' if getattr(ST_, 'wiped', False) else st)
class Table11(Kitchen9):
    def __init__(s, state='eleven'):
        ST_.wiped = True; super().__init__('nine'); ST_.wiped = False; s.dot.c.hide_render = False; own_ = set(s.dot.c.all_objects); lib = {o for o in own_ if o.name.split('.')[0] in ('yarn', 'fuzz')}
        for o in own_: o.hide_render = False
        night_sky('nightsky', (.015, .026, .066), .55); bpy.context.view_layer.update(); s.gone = []; s.kept = None; far = 1e9
        for o in list(bpy.data.objects):
            if o in own_ or o.hide_render or o.type not in ('MESH', 'CURVE') or not o.users_collection or o.name.split('.')[0] in ('yarn', 'fuzz', 'table'): continue
            q = np.array([(o.matrix_world @ Vector(c))[:] for c in o.bound_box]); lo, hi = q.min(0), q.max(0)
            if lo[2] > -.8 and hi[2] < 24. and lo[0] > -95 and hi[0] < 120 and lo[1] > -60 and hi[1] < 62 and not (o.parent and o.parent.name.startswith('pendant')): o.hide_render = True; s.gone.append(o)
        print('CLEARED', len(s.gone), sorted({o.name.split('.')[0] for o in s.gone}), flush=True)
