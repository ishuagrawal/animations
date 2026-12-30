"""the music on the ninth cut.  In the dark: one low note and four soft piano notes.  The sun: the first chord.  The groove comes with the spin, stops dead at six o'clock, starts again with the hurry.
Her Canon, first through the wall, then in the room, then with the band.  At night one bass note of the same Canon for every light that goes out.  In the morning the band again, one colour to a beat"""
from score_kit import *; import cut as C
def wall(y, h):
    """what is played before we have come round the wall is heard through it"""
    n = len(y); t = np.arange(n)/SR+h; w = np.interp(t, (C.TRUCK-.25, C.TRUCK+.35), (0, 1))[:, None]; return filt(filt(y, 'low', 620, 1), 'low', 1100, 1)*.46*(1-w)+y*w
def her_piano(tr, gr):
    ns = {}; src = open(R+'piano_scene.py').read(); exec(src, ns); t2 = ns['Track'](34); h = C.BAD-.4; ns['canon'](t2, .4, True); ns['play'](t2, 73, C.RIGHTC-h, .9, -9, 1); pl = ns['play']; hold = (C.RIGHT+6.1-h, C.LIFT-.1-h)
    def play_(tr_, m, t, dur, v, l=0, hand=0.):
        if hold[0] < t < hold[1]: return
        pl(tr_, m, t, dur+(2.4 if hold[0]-.3 < t <= hold[0] else 0.), v, l, hand)
    ns['play'] = play_; ns['canon'](t2, C.RIGHT-h, False); ns['play'] = pl; [pl(t2, m, C.RIGHT+6.07-h+.07*i, 2.1, -16.5, 0) for i, m in enumerate((55, 59, 62))]; e = C.LIFT-h; EV = ns['EV']
    for i, m in enumerate((50,57,62,66,69,74,78,81,57,62,66,69,74,78,81,86)): ns['play'](t2, m, e+.25*i, 1.9, -17.+(1.5 if i%4 == 0 else 0)+(i > 7)*.8, 1)
    for i, m in enumerate((38,50,57,62,66,74)): t2.add(filt(P.note(m, 1, 5.), 'low', 7500, 1), e+.012*i, -17.5, .4); EV.append((round(e+.012*i, 3), m))
    tr.add(wall(t2.out(HALL, .8), h), h, PIANO_G); tr.add(cut(gr, 16., 20., .004, .004), C.LIFT, -2.6); tr.add(cut(gr, 48., 54., .004, 2.6), C.LIFT+4., -4.5); return [(round(t+h, 3), m) for t, m in EV]
def build(END):
    s, _ = sf.read(MEDIA+'score.wav', always_2d=True); tr = Track(END); pad_ = shelf(s[:int(16*SR)], 2500, 4.); gr = shelf(peak(s, 180, 420, -2.), 2600, 5.5); r = np.random.default_rng(1)
    # ---- the dark: a low D that nobody hears begin
    n = int(14.6*SR); t = np.arange(n)/SR; sub = .5*np.sin(2*np.pi*36.71*t)+.36*np.sin(2*np.pi*73.42*t+.4)+.20*np.sin(2*np.pi*146.83*t+1.)+.07*np.sin(2*np.pi*220.2*t); sub *= np.interp(t, (0, .7, 4., 9.6, 12.4, C.SUN-.15, C.SUN+.9, 14.6), (0, 0, .30, .62, .30, .22, .10, 0)); tr.add(np.stack([sub, sub], 1), 0, -23.5)
    y = cut(pad_, 0., 14.2, 1.5, .5); tr.add(y*env(len(y), (0, 0), (2.5, 0.), (4.5, .10), (6.5, .24), (C.CLOSED, .62), (C.CLOSED+1.5, .36), (12.3, .08), (C.SUN-.4, .03), (14.2, .0)), 0, -2.5)
    for m, t_, l, v, p in ((62, C.LIGHT+.25, 0, -19.5, -.25), (69, 5.95, 0, -16.5, .2), (74, C.CLOSED, 1, -12.5, 0), (81, C.CLOSED+.012, 0, -17.5, .1), (78, 11.35, 0, -19., .15)): tr.add(felt(m, l, 6.5), t_, v, .6, p)
    # ---- the sun: the first chord of the film
    swell(P.note(62, 1, 4.), C.SUN, 1.1, tr, -15); bloom(tr, C.SUN, (38,50,57,62,66,69,74), 1.); y = cut(pad_, 16-(C.SPIN-C.SUN), 16., 1.0, .03); tr.add(y*env(len(y), (0, .7), (1.4, 1.), (6.4, 1.)), C.SUN, -.5)
    for m, t_, v in ((69, 15.2, -16), (74, 16.2, -15.5), (76, 17.4, -16), (71, 18.4, -17), (78, 21.1, -15), (76, 21.6, -16)): tr.add(felt(m, 0, 4.), t_, v, .6, .2)
    swell(cut(gr, 16., 18., .004, .1), C.SPIN, .5, tr, -8, .15)
    # ---- the house gets going, stops dead at six, goes on
    tr.add(cut(gr, 16., 16.+C.STOP-C.SPIN+.14, .004, .07), C.SPIN, 0.)
    swell(cut(gr, 32., 34., .004, .1), C.GO, .45, tr, -9, .1); tr.add(cut(gr, 32., 48., .004, .03), C.GO, -.5); tr.add(cut(gr, 48., 52., .004, 2.2), C.GO+16, -5.)
    y = cut(pad_, 5., 10., 1.2, 1.6); tr.add(y, C.CLOUD-.9, -9.)
    # ---- the Canon
    NN = her_piano(tr, gr)
    # ---- the same table hours later: no band, a few notes of her Canon, one bass note for every light that goes out: D A B F sharp
    def low(m, t_, v): tr.add(felt(m, 0, 6., 2600), t_, v, .75, 0); tr.add(felt(m+12, 0, 5., 3200), t_+.01, v-6, .75, .1); tr.add(felt(m+19 if m not in (47, 42) else m+24, 0, 5., 3400), t_+.02, v-10, .8, -.2)
    y = cut(pad_, 1.5, 15.5, 2.2, 2.5); q0 = C.LATER-.4; tr.add(y*env(len(y), (0, 0.), (2.2, .34), (C.OUT-q0, .30), (C.ROOMS[2]-q0, .20), (C.LAST-q0, .10), (14., .06)), q0, -4.)
    for m, t_, v in ((78, C.LATER+.15, -19), (76, C.LATER+.90, -20)): tr.add(felt(m, 0, 5.), t_, v, .75, .15)
    for m, t_, v in ((38, C.OUT+.45, -15.5), (45, C.ROOMS[0]+.65, -16.5), (47, C.ROOMS[1]+1.2, -16.5), (42, C.ROOMS[2]+.70, -16.5), (43, C.ROOMS[2]+2.45, -17.)): low(m, t_, v)
    # ---- the line of light again, with the first notes of the film; it rises; the ring; its name
    n = int((C.ALONE+.8-C.LAST)*SR); t = np.arange(n)/SR; sub = (.5*np.sin(2*np.pi*36.71*t)+.36*np.sin(2*np.pi*73.42*t+.4)+.20*np.sin(2*np.pi*146.83*t+1.))*np.interp(t, (0, .5, C.TOP-C.LAST, C.ALONE-C.LAST, C.ALONE+.8-C.LAST), (0, .35, .95, .4, 0)); tr.add(np.stack([sub, sub], 1), C.LAST, -22.5)
    y = cut(pad_, 4., 15.2, 1.2, 2.); tr.add(y*env(len(y), (0, .0), (1.2, .22), (C.TOP-C.LAST, 1.), (C.ALONE-C.LAST, .72), (C.NAME-C.LAST+.6, .72), (11.2, 0.)), C.LAST, -1.); y = cut(pad_, 8., 15.9, 1.6, 2.); tr.add(y*env(len(y), (0, .0), (1.8, .62), (C.END-C.NAME-1.2, .55), (C.END-C.NAME+.9, 0.)), C.NAME-.6, -1.)
    for m, t_, l, v, p in ((62, C.LAST+.10, 0, -18., -.2), (69, C.RISE+.35, 0, -17., .2), (74, C.RISE+1.7, 0, -16., .1), (78, C.RISE+2.75, 0, -16.5, -.1), (50, C.TOP, 0, -14., 0), (81, C.TOP+.02, 0, -16., .2)): tr.add(felt(m, l, 6.), t_, v, .7, p)
    swell(P.note(62, 1, 5.), C.NAME, 1.9, tr, -14); swell(P.note(50, 1, 5.), C.NAME, 1.6, tr, -14)
    for m, t_, l, v, p in ((74, C.ALONE+.05, 0, -14., .1), (69, C.ALONE+.62, 0, -14., -.2), (62, C.NAME, 1, -10.5, 0), (50, C.NAME+.01, 1, -11., -.1), (38, C.NAME+.02, 1, -10., 0), (57, C.NAME+.02, 0, -14., .1), (66, C.NAME+.03, 0, -14., -.1), (69, C.NAME+.03, 0, -13.5, .2), (78, C.NAME+.05, 0, -14.5, .25), (81, C.NAME+1.1, 0, -17., .3), (86, C.NAME+1.75, 0, -19., -.2)): tr.add(felt(m, l, 6.), t_, v, .7, p)
    return tr.out(), NN
