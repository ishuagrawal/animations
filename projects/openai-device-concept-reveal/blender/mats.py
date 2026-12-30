"""Surfaces that have to pass as photographed: grown, thrown, painted, worn. Units are centimetres."""
import sys, os; sys.path[:0] = [os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/blender']
from kit import *
from device import M_black, M_glass, M_alu, M_polish, instancer, quats

def sep(m, v): return m.n('ShaderNodeSeparateXYZ', {'Vector': v}).outputs
def comb(m, x, y, z): return m.n('ShaderNodeCombineXYZ', {0: x, 1: y, 2: z}).outputs[0]
def white(m, w): return m.n('ShaderNodeTexWhiteNoise', {'W': w}, noise_dimensions='1D').outputs['Value']
def smudge(m, o, base, amt=.12, scale=.35):
    """Finger grease and wiping: the roughness is never one number."""
    a = m.noise(m.mapping(o, (1, .45, 1), (0, 0, .5)), scale, 5, .62, .6); b = m.noise(o, scale*7, 3, .7)
    return m.math('ADD', base-amt*.5, m.math('MULTIPLY', m.math('ADD', m.math('MULTIPLY', a, .8), m.math('MULTIPLY', b, .3)), amt))

def M_timber(name='walnut', light=(.300,.165,.085), dark=(.088,.040,.019), plank=17., axis=0, ring=.42, gloss=.34, coat=.0, wear=1., seed=0., gap=1.):
    """Boards sawn out of a tapering log: the rings are real cylinders round a tilted pith, so cathedrals and straight grain both appear."""
    m = Mat(name, rough=gloss, spec=.5, coat=coat, coat_rough=.22); o = m.coord('Object'); s = sep(m, o); u, v, w = (s[0], s[1], s[2]) if axis == 0 else (s[1], s[0], s[2]); nn = sep(m, m.coord('Normal')); side = m.math('GREATER_THAN', m.math('ABSOLUTE', nn[1 if axis == 0 else 0]), .72); mx = lambda a, b: m.math('ADD', m.math('MULTIPLY', a, m.math('SUBTRACT', 1., side)), m.math('MULTIPLY', b, side)); v, w = mx(v, m.math('MULTIPLY_ADD', w, 1., plank*.13+4.)), mx(w, v); v = m.math('ADD', v, 1000*plank+plank*.37)
    q0 = m.math('DIVIDE', v, plank); k = m.math('ADD', m.math('FLOOR', q0), seed); fr = m.math('FRACT', q0); r1 = white(m, k); r2 = white(m, m.math('ADD', k, 71.3)); r3 = white(m, m.math('ADD', k, 19.1))
    x = m.math('MULTIPLY_ADD', r1, 811., u); y = m.math('MULTIPLY', m.math('SUBTRACT', fr, m.math('MULTIPLY_ADD', r2, .9, .05)), plank)
    lowp = comb(m, m.math('MULTIPLY', x, .013), m.math('MULTIPLY', y, .05), m.math('MULTIPLY', r3, 40.)); wob = m.noise(lowp, 1., 3, .5); mid = m.noise(comb(m, m.math('MULTIPLY', x, .06), m.math('MULTIPLY', y, .35), m.math('MULTIPLY', r3, 9.)), 1., 3, .55)
    z = m.math('ADD', m.math('MULTIPLY_ADD', r3, 5., 1.4), m.math('MULTIPLY', m.math('SUBTRACT', wob, .5), 13.)); y2 = m.math('ADD', y, m.math('MULTIPLY', m.math('SUBTRACT', mid, .5), 1.5))
    r = m.math('DIVIDE', m.math('SQRT', m.math('ADD', m.math('MULTIPLY', y2, y2), m.math('MULTIPLY', z, z))), ring); fc = m.math('FRACT', r); idn = white(m, m.math('FLOOR', r))
    late = m.ramp(fc, [(0, 1.), (.07, .10), (.55, .28), (.90, .86), (1., 1.)]); late = m.math('MULTIPLY', late, m.math('MULTIPLY_ADD', idn, .6, .5))
    fib = m.noise(comb(m, m.math('MULTIPLY', x, .22), m.math('MULTIPLY', y, 11.), w), 1., 5, .7); fine = m.noise(comb(m, m.math('MULTIPLY', x, 1.1), m.math('MULTIPLY', y, 60.), w), 1., 2, .6)
    pr = m.noise(comb(m, m.math('MULTIPLY', x, .9), m.math('MULTIPLY', y, 30.), r3), 1., 1, .4); pore = m.ramp(m.math('ADD', pr, m.math('MULTIPLY', m.math('SUBTRACT', .5, late), .10)), [(.60, 0), (.68, 1)])
    fig = m.noise(comb(m, m.math('MULTIPLY', x, .10), m.math('MULTIPLY', y, .22), r2), 1., 4, .6)
    f = m.math('ADD', m.math('MULTIPLY', late, .50), m.math('MULTIPLY', m.math('SUBTRACT', fib, .36), .85)); f = m.math('ADD', f, m.math('MULTIPLY', m.math('SUBTRACT', fig, .5), .55)); f = m.math('ADD', f, m.math('MULTIPLY_ADD', r1, .26, -.10), None, True)
    c = m.mix(f, light, dark); c = m.mix(m.math('MULTIPLY', pore, .72), c, tuple(q*.30 for q in dark)); warm = m.mix(m.math('MULTIPLY', r2, .5), (1, 1, 1), (1.12, .93, .80)); c = m.mix(1., c, warm, 'MULTIPLY')
    ed = m.math('MINIMUM', fr, m.math('SUBTRACT', 1., fr)); g = m.ramp(ed, [(0, 0), (.0022*gap+1e-4, .0), (.0065*gap+2e-4, 1)]); c = m.mix(g, tuple(q*.12 for q in dark), c)
    # wear: rings from cups, scratches, a dull patch where hands rest
    dull = m.noise(o, .055, 4, .6); sc = m.noise(m.mapping(o, (.10, 9, 1), (0, 0, .62)), 1., 2, .5); sc2 = m.noise(m.mapping(o, (.08, 11, 1), (0, 0, -.35)), 1., 2, .5); scr = m.math('MAXIMUM', m.ramp(sc, [(.715, 0), (.735, 1)]), m.ramp(sc2, [(.725, 0), (.745, 1)])); scr = m.math('MULTIPLY', scr, m.ramp(m.noise(o, .12, 2), [(.45, 0), (.6, 1)]))
    c = m.mix(m.math('MULTIPLY', scr, .30*wear), c, tuple(min(1, q*1.5+.03) for q in light))
    rg = m.math('ADD', gloss-.10, m.math('MULTIPLY', dull, .22*wear)); rg = m.math('ADD', rg, m.math('MULTIPLY', m.math('SUBTRACT', fib, .5), .16)); rg = m.math('ADD', rg, m.math('MULTIPLY', pore, .22)); rg = m.math('ADD', rg, m.math('MULTIPLY', scr, .15*wear), None, True)
    h = m.math('ADD', m.math('MULTIPLY', pore, -1.), m.math('MULTIPLY', fine, .22)); h = m.math('ADD', h, m.math('MULTIPLY', late, .22)); h = m.math('ADD', h, m.math('MULTIPLY', scr, -.4*wear)); h = m.math('ADD', h, m.math('MULTIPLY', g, 4.))
    big = m.bump(m.noise(comb(m, m.math('MULTIPLY', x, .04), m.math('MULTIPLY', y, .22), r3), 1., 2), .25, .10); m.to('base', c).to('rough', rg).to('Normal', m.bump(h, .5, .010, big)); return m.m

def M_paint(name='sage', col=(.245,.262,.195), rough=.36, chip=(.52,.47,.38)):
    m = Mat(name, rough=rough, spec=.5); o = m.coord('Object'); a = m.noise(o, .03, 3); b = m.noise(m.mapping(o, (3, 3, .25)), 1.2, 3, .6)
    m.to('base', m.mix(m.math('MULTIPLY', a, .6), col, tuple(c*.80 for c in col))).to('rough', smudge(m, o, rough, .16, .08)).to('Normal', m.bump(b, .16, .03)); return m.m
def M_wall(name='wall', col=(.60,.545,.455), rough=.9):
    m = Mat(name, rough=rough, spec=.2); o = m.coord('Object'); a = m.noise(o, .020, 4, .6); b = m.noise(o, .35, 6, .62); c = m.noise(o, 3.2, 3, .6)
    m.to('base', m.mix(m.ramp(a, [(.32, 0), (.68, 1)]), tuple(q*.86 for q in col), col)).to('Normal', m.bump(m.math('ADD', b, m.math('MULTIPLY', c, .18)), .35, .35)); return m.m
def M_glaze(name='zellige', col=(.66,.615,.52), var=.35, rough=.10):
    """Hand-made tile: every one a different batch, pooled glaze at the edges, tiny craters."""
    m = Mat(name, rough=rough, coat=.5, coat_rough=.05); at = m.n('ShaderNodeAttribute', attribute_name='tone', attribute_type='INSTANCER').outputs['Fac']; o = m.coord('Object'); s = sep(m, o); n = m.noise(m.n('ShaderNodeVectorMath', {0: o, 1: comb(m, m.math('MULTIPLY', at, 91.), 0., m.math('MULTIPLY', at, 37.))}, operation='ADD').outputs[0], .35, 4, .6)
    f = m.math('ADD', m.math('MULTIPLY', at, var), m.math('MULTIPLY', n, .55), None, True); m.to('base', m.mix(f, tuple(min(1, c*1.12) for c in col), (col[0]*.56, col[1]*.55, col[2]*.52))).to('Normal', m.bump(n, .5, .16)); return m.m
def M_stone(name='soap', col=(.115,.112,.105), vein=(.33,.32,.30), rough=.42):
    m = Mat(name, rough=rough); o = m.coord('Object'); a = m.noise(o, .06, 6, .62, 1.6); b = m.noise(o, .5, 5, .7); v = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', m.noise(o, .028, 5, .6, 2.2), .5)), [(0, 1), (.018, .25), (.05, 0)])
    c = m.mix(a, tuple(q*.75 for q in col), tuple(q*1.35 for q in col)); c = m.mix(m.math('MULTIPLY', v, m.math('MULTIPLY', b, .9)), c, vein); m.to('base', c).to('rough', smudge(m, o, rough, .2, .1)).to('Normal', m.bump(b, .1, .02)); return m.m
def M_terra(name='terra', col=(.50,.235,.125)):
    m = Mat(name, rough=.88, spec=.25); o = m.coord('Object'); s = sep(m, o); a = m.noise(o, .22, 5, .65, .4); b = m.noise(m.mapping(o, (1, 1, 5)), .35, 5, .7); c = m.noise(o, 7, 4, .7)
    bloom = m.ramp(m.math('ADD', a, m.math('MULTIPLY', b, .45)), [(.70, 0), (.92, 1)]); base = m.mix(b, tuple(q*.74 for q in col), tuple(q*1.12 for q in col)); base = m.mix(m.math('MULTIPLY', bloom, .55), base, (.66,.55,.46)); base = m.mix(m.math('MULTIPLY', m.ramp(c, [(.62, 0), (.70, 1)]), .35), base, (.20,.09,.05))
    m.to('base', base).to('Normal', m.bump(m.math('ADD', c, m.math('MULTIPLY', b, 1.5)), .42, .025)); return m.m
def M_metal(name, base, rough=.22, brush=0., axis='Z', tarnish=0., tcol=(.18,.09,.05)):
    """Used metal: fine swirl scratches, grease, optional patina."""
    m = Mat(name, base=base, metal=1, rough=rough); o = m.coord('Object'); f = m.noise(m.mapping(o, dict(X=(.05,14,14), Y=(14,.05,14), Z=(14,14,.05))[axis]), 1.6, 3, .7); sw = m.noise(o, 1.8, 6, .8, 3.0)
    r = smudge(m, o, rough, .20, .22); r = m.math('ADD', r, m.math('MULTIPLY', m.math('SUBTRACT', sw, .5), .10)); m.to('rough', r); m.to('Normal', m.bump(m.math('ADD', m.math('MULTIPLY', f, brush), m.math('MULTIPLY', sw, .15)), .10, .01))
    if tarnish: t = m.ramp(m.noise(o, .18, 6, .68, .8), [(.42, 0), (.70, 1)]); m.to('base', m.mix(m.math('MULTIPLY', t, tarnish), base, tcol))
    return m.m
def M_cloth(name='linen', col=(.70,.66,.585), pitch=.085, stripe=None, trans=0., slub=1.):
    """Plain weave in UV centimetres, with slubs, so it holds up close."""
    m = Mat(name, rough=.92, sheen=.18, sheen_rough=.5, spec=.12); uv = sep(m, m.coord('UV')); k = math.pi/pitch; U, V = uv[0], uv[1]
    ju = m.noise(comb(m, m.math('MULTIPLY', U, .25), m.math('MULTIPLY', V, 9.), 0.), 1., 3, .6); jv = m.noise(comb(m, m.math('MULTIPLY', U, 9.), m.math('MULTIPLY', V, .25), 5.), 1., 3, .6)
    su = m.math('SINE', m.math('MULTIPLY', m.math('ADD', U, m.math('MULTIPLY', jv, .05)), k)); sv = m.math('SINE', m.math('MULTIPLY', m.math('ADD', V, m.math('MULTIPLY', ju, .05)), k)); ck = m.math('MULTIPLY', su, sv); h = m.math('ADD', m.math('MULTIPLY', m.math('ABSOLUTE', su), .5), m.math('MULTIPLY', m.math('ABSOLUTE', sv), .5)); h = m.math('ADD', h, m.math('MULTIPLY', ck, .35))
    th = m.math('ADD', m.math('MULTIPLY', ju, m.math('GREATER_THAN', ck, 0.)), m.math('MULTIPLY', jv, m.math('LESS_THAN', ck, 0.))); c = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', th, .25), 1.1, None, True), col, tuple(q*.66 for q in col)); c = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', 1., h), .55, None, True), c, tuple(q*.42 for q in col))
    if stripe:
        sc, sw, sp = stripe; a = m.math('PINGPONG', V, sp); on = m.math('LESS_THAN', a, sw); on2 = m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', a, sw*2.2)), sw*.22); c = m.mix(m.math('MULTIPLY', m.math('MAXIMUM', on, on2), .86), c, m.mix(th, sc, tuple(q*.6 for q in sc)))
    m.to('base', c).to('Normal', m.bump(h, .55, .018))
    if trans: t = m.n('ShaderNodeBsdfTranslucent', {'Color': c}); x = m.n('ShaderNodeMixShader', {0: trans, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0])
    return m.m
def M_leaf(name='leaf', a=(.045,.125,.018), b=(.105,.215,.032), gloss=.30, trans=.34, veins=7., tcol=(.32,.50,.05), pale=1.7):
    m = Mat(name, rough=gloss, spec=.5); uv = sep(m, m.coord('UV')); u, v = uv[0], uv[1]; av = m.math('ABSOLUTE', v); rn = m.n('ShaderNodeObjectInfo').outputs['Random']; at = m.n('ShaderNodeAttribute', attribute_name='tone', attribute_type='INSTANCER').outputs['Fac']; rn = m.math('FRACT', m.math('ADD', rn, at))
    side = m.math('PINGPONG', m.math('SUBTRACT', m.math('MULTIPLY', u, veins), m.math('MULTIPLY', av, 2.4)), .5); vein = m.ramp(side, [(0, 1), (.055, 0)]); mid = m.ramp(av, [(0, 1), (.045, 0)]); ve = m.math('MAXIMUM', m.math('MULTIPLY', vein, .5), mid); cell = m.n('ShaderNodeTexVoronoi', {'Vector': m.coord('UV'), 'Scale': 26.}, feature='DISTANCE_TO_EDGE').outputs['Distance']; cell = m.ramp(cell, [(0, 0), (.10, 1)])
    bl = m.noise(m.coord('UV'), 2.5, 4, .6); tone = m.math('ADD', m.math('MULTIPLY', rn, .6), m.math('MULTIPLY', bl, .45), None, True); c = m.mix(ve, m.mix(tone, a, b), tuple(min(1, x*pale+.02) for x in b)); c = m.mix(m.math('MULTIPLY', m.math('SUBTRACT', 1., cell), .18), c, tuple(x*1.5 for x in b)); back = m.n('ShaderNodeNewGeometry').outputs['Backfacing']; c = m.mix(m.math('MULTIPLY', back, .5), c, (b[0]*1.3+.03, b[1]*1.1+.03, b[2]+.05)); m.to('base', c)
    m.to('rough', m.math('ADD', gloss-.05, m.math('ADD', m.math('MULTIPLY', bl, .14), m.math('MULTIPLY', back, .22)))); m.to('Normal', m.bump(m.math('ADD', m.math('MULTIPLY', m.math('SMOOTH_MIN', side, .22, .15), 1.), m.math('ADD', m.math('MULTIPLY', ve, -.18), m.math('MULTIPLY', cell, .05))), .55, .05))
    t = m.n('ShaderNodeBsdfTranslucent', {'Color': m.mix(.55, c, tcol)}); x = m.n('ShaderNodeMixShader', {0: trans, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_clear(name='clear', tint=(1,1,1), ior=1.46, rough=0., shadow=(.92,.94,.94), smear=0.):
    """Glass or water that still lets light through to what stands behind it."""
    m = Mat(name, base=tint, trans=1, rough=rough, ior=ior)
    if smear: o = m.coord('Object'); m.to('rough', m.math('MULTIPLY', m.ramp(m.noise(o, .4, 5, .7, .8), [(.5, 0), (.8, 1)]), smear))
    lp = m.n('ShaderNodeLightPath'); t = m.n('ShaderNodeBsdfTransparent', {'Color': shadow}); x = m.n('ShaderNodeMixShader', {0: lp.outputs['Is Shadow Ray'], 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_tomato():
    m = Mat('tomato', rough=.27, sss=.30, sss_scale=.30, coat=.22, coat_rough=.07); m.set('sss_r', (1, .16, .05)); o = m.coord('Object'); s = sep(m, o); rn = m.n('ShaderNodeObjectInfo').outputs['Random']
    big = m.noise(o, .33, 4, .55, .4); rip = m.ramp(m.math('ADD', m.math('MULTIPLY', s[2], .16), m.math('ADD', m.math('MULTIPLY', big, .8), m.math('MULTIPLY', rn, .16))), [(.55, 0), (.95, 1)]); c = m.mix(rip, (.44,.014,.006), (.64,.115,.014)); th = m.math('ARCTAN2', s[1], s[0]); st = m.noise(comb(m, m.math('MULTIPLY', th, 9.), m.math('MULTIPLY', s[2], .35), rn), 1., 4, .6); c = m.mix(m.math('MULTIPLY', st, .35), c, (.62,.055,.012))
    v = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 3.6}); sp = m.ramp(v.outputs['Distance'], [(.045, 1), (.085, 0)]); sp = m.math('MULTIPLY', sp, m.n('ShaderNodeSeparateColor', {0: v.outputs['Color']}).outputs[0]); c = m.mix(m.math('MULTIPLY', sp, .5), c, (.78,.36,.10)); m.to('base', c)
    m.to('rough', smudge(m, o, .27, .16, .5)).to('Normal', m.bump(m.math('ADD', m.noise(o, 1.1, 3), m.math('MULTIPLY', m.noise(o, 14, 2), .05)), .10, .05)); return m.m
