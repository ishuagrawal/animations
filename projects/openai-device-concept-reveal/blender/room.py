"""The home: wood, plaster, sun through a window with moving leaves, and things on a table. Table top is z = 0."""
import bpy, math, random
import numpy as np
from kit import *
from device import M_black, M_glass, M_alu, M_polish, instancer, quats

# ------------------------------------------------------------------ materials
def M_ceramic(name='cer', col=(.70,.655,.585), speck=(.18,.12,.08), rough=.38, amt=.60):
    m = Mat(name, rough=rough, coat=.25, coat_rough=.22); o = m.coord('Object'); v = m.n('ShaderNodeTexVoronoi', {'Vector': o, 'Scale': 3.4}); sz = m.n('ShaderNodeSeparateColor', {0: v.outputs['Color']}).outputs[0]
    dot = m.math('LESS_THAN', v.outputs['Distance'], m.math('MULTIPLY', m.math('SUBTRACT', sz, 1-amt), .28)); m.to('base', m.mix(dot, m.mix(m.noise(o, .8, 3), tuple(c*.92 for c in col), col), speck)).to('Normal', m.bump(m.noise(o, 1.3, 3), .12, .05)); return m.m
def M_linen(name='linen', col=(.72,.67,.60), scale=22., trans=.0):
    m = Mat(name, base=col, rough=.95, sheen=.25, spec=.15); uv = m.coord('UV'); a = m.n('ShaderNodeTexWave', {'Vector': uv, 'Scale': scale, 'Distortion': 1.2, 'Detail': 2.}, wave_type='BANDS', bands_direction='X').outputs['Fac']; b = m.n('ShaderNodeTexWave', {'Vector': uv, 'Scale': scale, 'Distortion': 1.2, 'Detail': 2.}, wave_type='BANDS', bands_direction='Y').outputs['Fac']
    m.to('Normal', m.bump(m.math('ADD', a, b), .35, .02)); m.to('base', m.mix(m.noise(uv, scale*.35, 3), tuple(c*.86 for c in col), col))
    if trans:
        t = m.n('ShaderNodeBsdfTranslucent', {'Color': col}); x = m.n('ShaderNodeMixShader', {0: trans, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0])
    return m.m
def M_leaf(name='leaf', a=(.075,.185,.028), b=(.16,.30,.05), gloss=.34, trans=.38):
    m = Mat(name, rough=gloss, spec=.45); uv = m.n('ShaderNodeSeparateXYZ', {'Vector': m.coord('UV')}); u, v = uv.outputs[0], uv.outputs[1]; av = m.math('ABSOLUTE', v)
    side = m.math('PINGPONG', m.math('SUBTRACT', m.math('MULTIPLY', u, 7.), m.math('MULTIPLY', av, 2.6)), .5); vein = m.ramp(side, [(0, 1), (.07, 0)]); mid = m.ramp(av, [(0, 1), (.05, 0)]); ve = m.math('MAXIMUM', m.math('MULTIPLY', vein, .55), mid)
    rn = m.n('ShaderNodeObjectInfo').outputs['Random']; tone = m.math('ADD', m.math('MULTIPLY', rn, .6), m.math('MULTIPLY', m.noise(m.coord('UV'), 3, 2), .4)); c = m.mix(ve, m.mix(tone, a, b), tuple(min(1, x*1.7+.03) for x in b)); m.to('base', c)
    m.to('Normal', m.bump(m.math('SUBTRACT', m.math('SMOOTH_MIN', side, .22, .15), m.math('MULTIPLY', ve, .15)), .55, .05)); t = m.n('ShaderNodeBsdfTranslucent', {'Color': m.mix(.5, c, (.30,.48,.05))}); x = m.n('ShaderNodeMixShader', {0: trans, 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m
def M_clearglass(name='clear', tint=(1,1,1), ior=1.45):
    """Glass that still lets lamp light through to the table."""
    m = Mat(name, base=tint, trans=1, rough=0., ior=ior); lp = m.n('ShaderNodeLightPath'); t = m.n('ShaderNodeBsdfTransparent', {'Color': (.93,.95,.95)}); x = m.n('ShaderNodeMixShader', {0: lp.outputs['Is Shadow Ray'], 1: m.b.outputs[0], 2: t.outputs[0]}); m.t.links.new(x.outputs[0], m.o.inputs[0]); return m.m

# ------------------------------------------------------------------ plants
def leaf_mesh(name, L=4.2, wid=.62, cup=.30, curl=.35, mat=None, c=None, puff=.05, tip=1.3, n=18, m=11):
    u = np.linspace(0, 1, n); v = np.linspace(-1, 1, m); U, V = np.meshgrid(u, v, indexing='ij'); w = wid*L*.5*np.sin(math.pi*np.clip(U, 0, 1)**.72)**.85*(1-.12*U)**tip
    X = U*L; Y = V*w; Z = cup*np.abs(V)**1.5*w-curl*L*U**2.1*.5+puff*L*np.sin(U*7*math.pi-np.abs(V)*2.6*math.pi)*.18*np.abs(V)*(1-np.abs(V)**3)
    return mesh(name, np.stack([X, Y, Z], -1).reshape(-1,3), grid_faces(n, m), mat, True, c, np.stack([U, V], -1).reshape(-1,2))
def basil(loc, c, seed=2, stems=7, h=11., s=1.):
    lib = coll('leaflib', hidden=True); mat = M_leaf(); L = [leaf_mesh(f'bl{i}', 4.2, .66, .34, .5+.12*i, mat, lib, .09) for i in range(3)]; rng = np.random.default_rng(seed); g = empty('basil', c, loc); stem = Mat('stem', base=(.16,.26,.06), rough=.5).m; parts = []
    for k in range(stems):
        a = rng.uniform(0, TAU); r0 = rng.uniform(.3, 2.0); lean = rng.uniform(.10, .42); H = h*rng.uniform(.70, 1.1); P = [np.array([r0*math.cos(a)+lean*H*t**1.5*math.cos(a), r0*math.sin(a)+lean*H*t**1.5*math.sin(a), H*t]) for t in np.linspace(0, 1, 12)]; parts.append(tube(np.array(P), np.linspace(.16, .07, 12), 7)); tw = rng.uniform(0, TAU); nn = 6
        for j in range(nn):
            t = .30+.70*j/(nn-1); i = min(10, int(t*11)); q = np.array(P[i])*(1-(t*11-i))+np.array(P[min(11, i+1)])*(t*11-i); sz = (1.25-.55*t)*rng.uniform(.8, 1.1)*(1 if j < nn-1 else .7)
            for sd in (0, 1) if j < nn-1 else (0, 1, 2, 3):
                b = tw+j*math.pi/2+sd*(math.pi if j < nn-1 else math.pi/2)+rng.normal(0, .2); o = bpy.data.objects.new('l', L[rng.integers(3)].data); o.location = q+.18*np.array([math.cos(b), math.sin(b), .3]); up = -.58+.95*t**1.7+rng.normal(0, .14); o.rotation_euler = (rng.normal(0,.18), -up, b); o.scale = (sz,)*3; o.parent = g; link(o, c)
    v, f, uv = join(parts); o = mesh('stems', v, f, stem, True, c); o.parent = g; g.scale = (s,)*3; return g
def sway(gobs, t, amp=1., frame=None):
    for g, r, ph, k in gobs:
        g.rotation_euler = (r[0]+amp*(.045*math.sin(.9*k*t+ph)+.020*math.sin(2.3*k*t+ph*2)), r[1]+amp*.05*math.sin(.7*k*t+ph*1.7), r[2]+amp*.05*math.sin(1.1*t*k+ph*.6))
        if frame is not None: key(g, 'rotation_euler', frame)

# ------------------------------------------------------------------ things
def tomato(loc, r, c, seed=0, rot=(0,0,0), mats=None):
    rng = np.random.default_rng(seed); n, m = 72, 40; th = np.linspace(0, math.pi, m); a = np.arange(n)/n*TAU; lob = 1+.030*np.cos(a*5+rng.uniform(0,6))+.016*np.cos(a*3+rng.uniform(0,6)); A, T = np.meshgrid(a, th, indexing='ij'); R = np.sin(T)**.93*(1+(lob[:,None]-1)*(np.sin(T)*.6+.8*np.exp(-(T/.55)**2))); Z = np.cos(T)*.86-.20*np.exp(-(T/.36)**2)
    ob = mesh('tomato', np.stack([R*np.cos(A), R*np.sin(A), Z], -1).reshape(-1,3)*r, grid_faces(n, m, True)[:, ::-1], mats[0], True, c); ob.location = (loc[0], loc[1], loc[2]+r*.80); ob.rotation_euler = rot; P = []
    for k in range(5):
        b = k/5*TAU+rng.uniform(-.2,.2); L = r*rng.uniform(.72, .95); s = np.linspace(0, 1, 9); w = r*.13*np.sin(math.pi*np.clip(s*.88+.12, 0, 1))**.8; x = s*L; z = r*(.70+.13*np.sin(s*3)+.22*s**3*rng.uniform(.3,1.5)); V = []
        for i in range(9):
            for e in (-1, 0, 1): V.append((x[i]*math.cos(b)-e*w[i]*math.sin(b), x[i]*math.sin(b)+e*w[i]*math.cos(b), z[i]+abs(e)*w[i]*.35))
        P.append((np.array(V), grid_faces(9, 3)))
    st = tube(np.array([(0,0,.66*r),(.02*r,0,.82*r),(.09*r,.03*r,1.02*r),(.20*r,.05*r,1.12*r)]), np.array([.075,.06,.055,.065])*r, 8); P.append((st[0], st[1])); v, f, _ = join(P); cx = mesh('calyx', v, f, mats[1], True, c); so = cx.modifiers.new('s', 'SOLIDIFY'); so.thickness = .03*r; cx.parent = ob; return ob
def mug(loc, c, mat, r=4.0, h=8.6, rot=0., coffee=True):
    g = empty('mug', c, loc); g.rotation_euler = (0,0,rot); o = lathe('mugb', fillet([(0,.25),(r*.74,.25),(r*.78,0),(r*.90,0),(r,1.1),(r*1.0,h),(r*.93,h),(r*.92,1.3),(r*.7,.6),(0,.6)], [0,.05,.08,.5,.6,.16,.16,.6,.4,0], 7), mat, 128, c); o.parent = g
    P = catmull([(r*.96,0,h*.80),(r*1.35,0,h*.84),(r*1.74,0,h*.62),(r*1.62,0,h*.36),(r*1.25,0,h*.20),(r*.95,0,h*.20)], 12); v, f, uv = tube(P, .52, 16, up=(0,1,0)); v[:,1] *= 1.25; o = mesh('mugh', v, f, mat, True, c); o.parent = g
    if coffee: q = lathe('cof', [(0,h*.80),(r*.925,h*.80)], Mat('coffee', base=(.030,.012,.005), rough=.06).m, 64, c); q.data.flip_normals(); q.parent = g
    return g
def book(loc, size, col, c, rot=0., page=(.80,.75,.66)):
    g = empty('book', c, loc); g.rotation_euler = (0,0,rot); w, d, h = size; m = M_linen('cover', col, 60); p = Mat('pages', base=page, rough=.9); p.to('Normal', p.bump(p.n('ShaderNodeTexWave', {'Vector': p.coord('Object'), 'Scale': 14., 'Distortion': .6}, bands_direction='Z').outputs['Fac'], .5, .03))
    for z in (.13, h-.13): o = rbox('cv', (w, d, .26), .06, m, c, 3, (0,0,z)); o.parent = g
    o = rbox('sp', (.28, d, h), .08, m, c, 3, (-w/2+.1,0,h/2)); o.parent = g; o = rbox('pg', (w-.7, d-.6, h-.5), .02, p.m, c, 1, (.05,0,h/2)); o.parent = g; return g
def vase(loc, c, mat, prof, seg=128):
    o = lathe('vase', fillet(prof, .25, 5), mat, seg, c); o.location = loc; return o
def tumbler(loc, c, r=3.1, h=9.5, fill=6.2):
    """Glass, and water whose surface can ripple. The water body overlaps the glass slightly, which is how the refraction comes out right."""
    g = empty('tumbler', c, loc); gl = M_clearglass('tumbler'); o = lathe('tum', fillet([(0,0),(r*.86,0),(r,h),(r-.16,h),(r*.86-.17,.9),(0,.9)], [0,.25,.07,.07,.3,0], 7), gl, 160, c); o.parent = g
    n, seg = 64, 128; R = r*.86-.17+(r-.16-(r*.86-.17))*(fill-.9)/(h-.9)+.015; rr = np.linspace(0, 1, n); a = np.arange(seg)/seg*TAU; top = np.stack([np.outer(np.cos(a), rr*R), np.outer(np.sin(a), rr*R), np.tile(fill+.06*np.exp(-(1-rr)*R/.09), (seg,1))], -1); pr = np.array(fillet([(R,fill+.06),(r*.86-.155,.88),(0,.885)], [0,.3,0], 6)); b = np.stack([np.outer(np.cos(a), pr[1:,0]), np.outer(np.sin(a), pr[1:,0]), np.tile(pr[1:,1], (seg,1))], -1)
    V = np.concatenate([top, b], 1); m = V.shape[1]; w = mesh('water', V.reshape(-1,3), grid_faces(seg, m, True)[:, ::-1], M_clearglass('water', (.97,.99,1), 1.33), True, c); w.parent = g; w['n'], w['seg'], w['m'], w['R'], w['fill'] = n, seg, m, R, fill; return g, w
def lamp(loc, c, col=(.62,.55,.47), warm=(1,.62,.32)):
    g = empty('lamp', c, loc); o = lathe('lb', fillet([(0,0),(5.2,0),(6.4,3.0),(6.0,8.5),(2.0,12.6),(1.1,13.5),(1.1,16.5),(0,16.5)], [0,.6,2.5,3,1.2,.5,.2,0], 8), M_ceramic('lampc', col, (.25,.17,.11), .5, .5), 160, c); o.parent = g
    sh = M_linen('shade', (.80,.70,.56), 30, .62); o = lathe('shade', [(11.4,15.0),(8.6,30.0)], sh, 160, c); so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = .12; o.parent = g; l = bpy.data.lights.new('bulb', 'POINT'); l.energy = 15000; l.color = warm; l.shadow_soft_size = 2.6; b = link(bpy.data.objects.new('bulb', l), c); b.location = (0,0,22); b.parent = g; b.visible_camera = False; return g, l
def curtain(c, x0, x1, y, z0, z1, mat, folds=11, amp=3.2, nu=260, nv=24, seed=1):
    """Hanging cloth with two shape keys that beat against each other as slow air."""
    U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); rng = np.random.default_rng(seed); ph = rng.uniform(0, TAU, 4)
    fo = np.sin(U*folds*TAU+ph[0]+.8*np.sin(U*5+ph[1]))+.35*np.sin(U*folds*2.3*TAU+ph[2]); base = np.stack([x0+(x1-x0)*U+.35*amp*np.cos(U*folds*TAU+ph[0]), y+amp*fo*(.55+.45*(1-V)), z0+(z1-z0)*V], -1)
    o = mesh('curtain', base.reshape(-1,3), grid_faces(nu, nv), mat, True, c, np.stack([U*6, V*6], -1).reshape(-1,2)); o.shape_key_add(name='Basis')
    for k, f in (('a', np.sin), ('b', np.cos)):
        d = base.copy(); d[...,1] += 7*(1-V)**1.4*f(U*7+(1-V)*1.5); s = o.shape_key_add(name=k); s.data.foreach_set('co', d.reshape(-1).astype(np.float32))
    return o
def drape(name, x0, x1, y0, y1, hfun, mat, c, nu=220, nv=160, uvs=10):
    U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); X, Y = x0+(x1-x0)*U, y0+(y1-y0)*V; Z = hfun(X, Y); return mesh(name, np.stack([X, Y, Z], -1).reshape(-1,3), grid_faces(nu, nv), mat, True, c, np.stack([U*uvs, V*uvs], -1).reshape(-1,2))
def sun(direction, strength, col=(1,.86,.68), angle=.009):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.color = col; l.angle = angle; o = link(bpy.data.objects.new('sun', l)); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(direction).to_track_quat('-Z', 'Y'); return o
