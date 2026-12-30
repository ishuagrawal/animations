"""the bedroom of the ninth cut: painted dresser, a lamp to the left of Dot, the window behind it with a roller shade that works, night and morning outside"""
from base import *
import set_dresser as SD
Z0, Z1, Y0, Y1, SX = 1.2, 97., -53., 17., -62.                                      # the opening of the window and the plane the shade hangs in
class Bedroom(SD.Dresser):
    def __init__(s, state='nine'):
        SD.LAMP = (-21., 17.); SD.MARKS = 'pass'; super().__init__('sleep'); s.ev = .95; b = bpy.data.objects
        for o in b:
            if o.name.split('.')[0] in ('tumbler', 'waterb', 'cord', 'switch', 'wheel', 'drip'): o.hide_render = True
        [setattr(o, 'hide_render', True) for o in b if o.name.startswith('leaf')]
        # what the lamp gives back from the room behind us: without it Dot is a black shape in front of its own lamp
        s.warm = area('warmfill', (26, -70, 44), (0, 0, 3), (60, 44), 0., (1., .74, .48)); s.warm.visible_glossy = False; s.warm0 = 9500.
        s.amb = area('nightfill', (10, -70, 95), (-6, 0, 2), (120, 90), 1500., (.30, .44, 1.)); s.amb.visible_glossy = False
        # outside
        m = Mat('sky9', base=(0, 0, 0), rough=1., spec=0.); o = sep(m, m.coord('Object')); z = m.math('MULTIPLY_ADD', o[2], 1/180., .30); s.c_lo, s.c_hi = (m.t.nodes.new('ShaderNodeRGB') for _ in (0, 1)); s.sk = m.t.nodes.new('ShaderNodeValue'); m.to('emit', m.mix(m.ramp(z, [(0., 0), (1., 1)]), s.c_lo.outputs[0], s.c_hi.outputs[0])).set('emit_s', 1.); m.t.links.new(s.sk.outputs[0], m.b.inputs['Emission Strength']); m.m.cycles.emission_sampling = 'NONE'; sky = rbox('sky9', (2, 700, 420), 0, m.m, None, 1, (-300., -20., 60.)); sky.visible_diffuse = sky.visible_shadow = False
        mm = Mat('moon9', base=(0, 0, 0), rough=1., spec=0.); mo = mm.coord('Object'); s.mk = mm.t.nodes.new('ShaderNodeValue'); mm.to('emit', mm.mix(mm.ramp(mm.noise(mo, .33, 4, .6), [(.40, 0), (.66, 1)]), (.93, .95, 1.), (.58, .64, .78))); mm.t.links.new(s.mk.outputs[0], mm.b.inputs['Emission Strength']); mm.m.cycles.emission_sampling = 'NONE'; s.disc = sphere('moon9', 5.2, mm.m) if 'sphere' in globals() else lathe('moon9', [(5.2*math.sin(q), -5.2*math.cos(q)) for q in np.linspace(0, math.pi, 40)], mm.m, 64); s.disc.location = (-290., -34., 66.); s.disc.visible_diffuse = s.disc.visible_shadow = False
        # the shade: a tube at the top, linen that lets light through, a bar in the hem
        f = Mat('shade9', base=(.60, .55, .47), rough=.9, spec=.15); o = f.coord('Object'); wv = f.math('ADD', f.noise(f.mapping(o, (1, 26, 1.2)), 1., 3, .6), f.noise(f.mapping(o, (1, 1.2, 26)), 1., 3, .6)); c = f.mix(f.math('MULTIPLY', wv, .5), (.50, .455, .38), (.68, .63, .54)); f.to('base', c); t = f.n('ShaderNodeBsdfTranslucent', {'Color': f.mix(f.math('MULTIPLY', wv, .5), (.62, .52, .38), (.92, .82, .66))}); s.trv = f.t.nodes.new('ShaderNodeValue'); s.trv.outputs[0].default_value = .16; x = f.n('ShaderNodeMixShader', {0: s.trv.outputs[0], 1: f.b.outputs[0], 2: t.outputs[0]}); f.t.links.new(x.outputs[0], f.o.inputs[0])
        n = 60; Y, Z = np.meshgrid(np.linspace(Y0, Y1, n), np.linspace(-1, 0, 80), indexing='ij'); X = .22*np.sin(Y*.09+.4)*np.exp(Z*1.5)+.10*np.sin(Y*.21+1.); s.cloth = mesh('shade9', np.stack([X, Y, Z], -1).reshape(-1, 3), grid_faces(n, 80), f.m, True); s.cloth.location = (SX, 0, Z1-.6); s.cloth.scale = (1, 1, 1.)
        s.bar = rbox('shadebar', (1.0, Y1-Y0+.2, 2.0), .42, M_paint('barp', (.60, .56, .48), .35), None, 4, (SX+.1, (Y0+Y1)/2, 0)); tb = cyl('shadetube', 2.1, Y1-Y0+2, f.m, None, (SX-.6, (Y0+Y1)/2, Z1+.4), .1, 40, (math.pi/2, 0, 0)); cv = rbox('shadebox', (6.5, Y1-Y0+5, 7.), .8, M_paint('barb', (.58, .56, .50), .4), None, 4, (SX-1.2, (Y0+Y1)/2, Z1+2.6))
        s.sun = sun(193., 19., 0., (1., .76, .50), .012); s.win0 = 5200.; point_sun(s.moon, 199., 11.5); s.moon0 = s.moon.data.energy*.80; s.dawnfill = area('dawnfill', (30, -80, 90), (0, 0, 0), (140, 110), 0., (1., .90, .78)); s.dawnfill.visible_glossy = False
        s.shade_at(0.); s.sky_at(0.); s.lamp_all(1.)
    def shade_at(s, d, k=None):
        """0 = rolled up, 1 = down on the sill"""
        L = 3.+(Z1-Z0-5.)*d; s.cloth.scale = (1, 1, L); s.bar.location = (SX+.1, (Y0+Y1)/2, Z1-.6-L)
        if k is not None: key(s.cloth, 'scale', k); key(s.bar, 'location', k)
    def sky_at(s, d, k=None):
        """0 = night with a moon, 1 = the sun is up"""
        e = ss(0, 1, d); lo = [lerp(a, b, e) for a, b in zip((.034, .058, .135), (1., .70, .42))]; hi = [lerp(a, b, e) for a, b in zip((.012, .022, .062), (.62, .74, .96))]
        s.trv.outputs[0].default_value = .16+.39*ss(0, .30, d); s.c_lo.outputs[0].default_value = (*lo, 1); s.c_hi.outputs[0].default_value = (*hi, 1); s.sk.outputs[0].default_value = .60+1.7*e; s.mk.outputs[0].default_value = 3.0*(1-ss(0, .4, d)); s.disc.hide_render = d > .02; (None if k is None else s.disc.keyframe_insert('hide_render', frame=k))
        s.moon.data.energy = s.moon0*1.5*(1-ss(0, .35, d)); s.win.data.energy = s.win0*1.35+(74000.-s.win0*1.35)*e; s.win.data.color = [lerp(a, b, ss(0, .5, d)) for a, b in zip((.30, .46, 1.), (1., .80, .58))]; s.sun.data.energy = 15.*ss(.30, 1., d); s.dawnfill.data.energy = 16000.*0+0.
        if k is not None:
            for q in (s.c_lo, s.c_hi, s.sk, s.mk, s.trv): q.outputs[0].keyframe_insert('default_value', frame=k)
            for o in (s.moon, s.win, s.sun): o.data.keyframe_insert('energy', frame=k)
            s.win.data.keyframe_insert('color', frame=k)
    def lamp_all(s, v, k=None):
        s.lamp_at(v, k); s.warm.data.energy = s.warm0*v
        if k is not None: s.warm.data.keyframe_insert('energy', frame=k)
    def fill_at(s, v, k=None):
        """the lit room gives light back"""
        s.dawnfill.data.energy = 15000.*v; s.amb.data.energy = 1500.*(1-v)
        if k is not None: s.dawnfill.data.keyframe_insert('energy', frame=k); s.amb.data.keyframe_insert('energy', frame=k)
# ---------------------------------------------------------------- the other rooms, at night
def night_sky(name, col, st):
    """whatever stands behind the panes"""
    for m in bpy.data.materials:
        if m.name.startswith(name):
            for n in m.node_tree.nodes:
                if n.type == 'EMISSION': [n.inputs[0].links and m.node_tree.links.remove(n.inputs[0].links[0])]; n.inputs[0].default_value = (*col, 1); n.inputs[1].default_value = st
                if n.type == 'BSDF_PRINCIPLED': n.inputs['Emission Color'].default_value = (*col, 1); n.inputs['Emission Strength'].default_value = st
def dark_table():
    """the dinner table once more: dark stoneware, so that Dot is the one light thing on it; the near plate stands to the left, almost clean, nothing shiny lies in front of Dot"""
    import set_table as ST, inspect
    if getattr(ST, 'nine', False): return ST
    old, mug = ST.M_stoneware, ST.M_mug; ST.M_stoneware = lambda name, col=None, rim=None, *a, food=None, **k: old(name, col, rim, *a, **k) if name.startswith('mug') else old(name, (.050, .060, .072), (.17, .10, .06), *a, food=None, **k); ST.M_mug = lambda name, col, *a, **k: mug(name, dict(mugA=(.045, .072, .110), mugB=(.090, .125, .130), mugC=(.050, .060, .072)).get(name, col), *a, **k)
    src = inspect.getsource(ST.Table.dinner_one); src = '\n'.join(l[4:] for l in src.split('\n'))
    for a, b in (("plate(E(-17.5, -9.)", "plate(E(-27., -1.5)"), ("on(F[0], -15.5, -2.2, -58)", "on(F[0], -28., 1.5, -58)"), ("on(K_[1], -36., -22., 12, 11.)", "on(K_[1], -47., -16., 12, 11.)"), ("cup(E(3., -19.)", "cup(E(61.7, -11.8)"), ("E(-7.5, -15.), .4, 2)", "E(-25., -20.), .4, 2)"), ("((-14, -9), 5., 150)", "((-26, -2), 5., 60)"), ("((2, -9), 5., 90)", "((2, -9), 5., 40)")): assert a in src, a; src = src.replace(a, b)
    src = src.rstrip()+"\n    [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.name.startswith('pane')]\n"; ns = ST.__dict__; exec(src, ns); ST.Table.dinner_one = ns['dinner_one']; ST.nine = True; return ST
class Kitchen9:
    """the dinner table when everybody has gone up"""
    def __init__(s, state='nine'):
        ST = dark_table(); s.T = ST.Table('dinner_one'); [setattr(o, 'visible_glossy', False) for o in bpy.data.objects if o.parent and o.parent.name.startswith('pendant')]; s.dot = s.T.dot; s.ev = .80; night_sky('nightsky', (.030, .052, .120), .62); s.T.sky.data.energy *= 3.2; s.T.sky.data.color = (.36, .52, 1.); s.moon = sun(math.degrees(math.atan2(232, 47))+4, 24., .55, (.46, .62, 1.), .02); s.bounce = area('kb', (0, -150, 90), (0, 20, 0), (160, 80), 0., (1., .76, .50)); s.bounce.visible_glossy = False; s.dot.c.hide_render = True; [setattr(o, 'hide_render', True) for o in s.dot.c.all_objects]
    def light(s, v, k=None):
        s.T.pendant_at(v, k); s.bounce.data.energy = 14000.*v; k is None or s.bounce.data.keyframe_insert('energy', frame=k)
class Living9:
    """the bookcase they finished, by the light of the floor lamp"""
    def __init__(s, state='nine'):
        import set_living as LV; s.L = LV.Living('fixed'); s.dot = s.L.dot; s.ev = .85; s.L.sun.data.energy = .9; point_sun(s.L.sun, -15., 24.); s.L.sun.data.color = (.44, .60, 1.); s.L.win.data.energy = 3600.; s.L.win.data.color = (.36, .52, 1.); s.L.win2.data.energy = 3000.; s.L.win2.data.color = (.36, .52, 1.); s.L.kick.data.energy = 0.; s.dot.c.hide_render = True; [setattr(o, 'hide_render', True) for o in s.dot.c.all_objects]; [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.name.startswith(('leaf', 'hexk', 'hk'))]
    def light(s, v, k=None): s.L.lamp_at(v*1.25, k)
class Hall9:
    """the console by the front door"""
    def __init__(s, state='nine'):
        import set_hall as HL; s.H = HL.Hall('ride'); s.dot = s.H.dot; s.ev = .90; s.H.ride_at(0.); s.H.sun.data.energy = 0.; night_sky('outside', (.030, .050, .115), .8); night_sky('garden', (.008, .014, .026), .6)
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.name.startswith('wglow'): o.data.energy *= .20; o.data.color = (.36, .52, 1.)
        [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.name.split('.')[0] in ('pack', 'pocket', 'strap', 'umbrella', 'uh')]
        fm = M_paper('family', picture('family', 520, 730, "for y in range(H): D.line((0, y, W, y), fill=(int(214-70*y/H), int(196-60*y/H), int(168-40*y/H)))\nD.ellipse((330, 90, 420, 180), fill=(250, 236, 205))\nD.polygon([(0, 430), (150, 300), (300, 420), (430, 330), (W, 410), (W, H), (0, H)], fill=(96, 110, 104))\nD.polygon([(0, 560), (200, 470), (W, 570), (W, H), (0, H)], fill=(62, 74, 66))\nD.ellipse((205, 420, 245, 460), fill=(58, 46, 42)); D.rounded_rectangle((196, 456, 254, 590), 22, fill=(150, 62, 48)); D.ellipse((285, 440, 321, 476), fill=(70, 50, 40)); D.rounded_rectangle((276, 472, 330, 590), 20, fill=(224, 210, 180))"), through=0.); [setattr(o, 'data', o.data) or (o.data.materials.clear(), o.data.materials.append(fm)) for o in bpy.data.objects if o.name.split('.')[0] == 'sfp']
        for o in bpy.data.objects:
            if o.name.split('.')[0] == 'sfp':
                me = o.data; uv = me.uv_layers.new(name='u9') if not me.uv_layers else me.uv_layers[0]; co = np.array([v.co[:] for v in me.vertices]); a_, b_ = co.min(0), co.max(0)
                for l in me.loops: v = co[l.vertex_index]; uv.data[l.index].uv = ((v[0]-a_[0])/(b_[0]-a_[0]), (v[2]-a_[2])/(b_[2]-a_[2]))
        # the bolt of the front door: a rose and a little wing that turns
        br = M_metal('bolt9', (.66, .47, .20), .22, .25); W_ = HL.WALL; x, z = 303.5, 18.; rose = lathe('rose', fillet([(0, 0), (2.7, 0), (2.7, .5), (2.1, .95), (0, .95)], .2, 4), br, 64); rose.rotation_euler = (math.pi/2, 0, 0); rose.location = (x, W_+1.7, z); s.wing = empty('wing', None, (x, W_+.7, z)); w1 = rbox('wing', (1.0, 1.7, 4.6), .42, br, None, 5, (0, -.9, 0)); w1.parent = s.wing; k_ = lathe('knob9', fillet([(0, 0), (2.9, 0), (2.9, .5), (1.1, .9), (1.1, 3.), (2.9, 4.), (3.2, 5.6), (1.8, 7.), (0, 7.2)], .3, 5), br, 64); k_.rotation_euler = (math.pi/2, 0, 0); k_.location = (x, W_+1.7, 2.); [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.name.split('.')[0] == 'knob']
        s.boltl = area('boltl', (x-26, W_-60, 46), (x, W_, 10), (24, 24), 5200., (.62, .74, 1.)); s.boltl.visible_glossy = True; s.boltl.visible_camera = False
        s.e0 = 26000.; s.H.lamp.data.energy = s.e0; s.H.side.data.energy = 0.; s.gl = lamp_bulb((370, 60, 50), 0., (1., .72, .44), 8.); s.gl.visible_glossy = False
        s.dot.c.hide_render = True; [setattr(o, 'hide_render', True) for o in s.dot.c.all_objects]
        sh = next(m for m in bpy.data.materials if m.name.startswith('shade')); s.sh = sh
    def light(s, v, k=None):
        s.H.lamp.data.energy = s.e0*v; s.gl.data.energy = 5000.*v
        if k is not None: s.H.lamp.data.keyframe_insert('energy', frame=k); s.gl.data.keyframe_insert('energy', frame=k)
    def bolt(s, v, k=None):
        s.wing.rotation_euler = (0, math.radians(90*v), 0); k is None or key(s.wing, 'rotation_euler', k)
