"""Linear render -> finished 8 bit picture: bloom, filmic curve, colour, vignette, grain."""
import cv2, numpy as np
IN = np.array([[0.856627153315983, 0.0951212405381588, 0.0482516061458583],[0.137318972929847, 0.761241990602591, 0.101439036467562],[0.11189821299995, 0.0767994186031903, 0.811302368396859]], np.float32)
OUT = np.linalg.inv(np.array([[0.899796955911611, 0.0871996192028351, 0.013003424885555],[0.11142098895748, 0.875575586156966, 0.0130034248855548],[0.11142098895748, 0.0871996192028349, 0.901379391888685]], np.float32)).astype(np.float32)
def curve(x):
    x2 = x*x; x4 = x2*x2
    return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232
def bloom(im, amt=.10, thr=.9):
    h, w = im.shape[:2]; hot = np.maximum(im-thr, 0); hot = hot/(1+hot.max(2, keepdims=True)*.02); acc = np.zeros_like(im); cur = hot; tot = 0
    for i, g in enumerate((.42, .28, .17, .09, .04)):
        s = 2**(i+1); small = cv2.resize(hot, (max(2, w//s), max(2, h//s)), interpolation=cv2.INTER_AREA); b = cv2.GaussianBlur(small, (0,0), 2.4*w/1920*1.6)
        acc += g*cv2.resize(b, (w, h), interpolation=cv2.INTER_LINEAR); tot += g
    return im+acc*amt*np.array([1.0,.86,.72], np.float32)*6
def grade(im, ev=0., contrast=1.22, sat=1.10, bl=.085, vig=.20, grain=.0055, seed=0, lift=0., tint=(1,1,1)):
    im = np.maximum(im, 0)*2**ev*np.asarray(tint, np.float32); im = bloom(im, bl)
    x = im@IN.T; x = np.clip((np.log2(np.maximum(x, 1e-10))+12.47393)/(4.026069+12.47393), 0, 1); x = curve(x.astype(np.float32))
    x = np.clip(x, 0, 1)**1.35*1.0; l = x@np.array([.2126,.7152,.0722], np.float32); x = l[...,None]+(x-l[...,None])*sat*1.15; x = x@OUT.T if False else x
    x = np.clip(x, 0, 1); p = .42; x = np.where(x < p, p*(x/p)**contrast, 1-(1-p)*((1-x)/(1-p))**contrast)
    h, w = x.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); r = np.hypot((xx-w/2)/(w/2), (yy-h/2)/(h/2)*.75); x = x*(1-vig*np.clip(r-.35, 0, 1)[...,None]**1.6)
    if grain:
        rng = np.random.default_rng(seed); g = cv2.GaussianBlur(rng.standard_normal((h, w)).astype(np.float32), (0,0), .7*w/1920+.25); g /= g.std(); lum = x.mean(2, keepdims=True); x = x+g[...,None]*grain*(.35+1.2*np.sqrt(np.clip(lum*(1-lum), 0, 1)))
    return (np.clip(x+lift, 0, 1)*255+np.random.default_rng(seed+9).uniform(-.5, .5, x.shape)+.5).clip(0, 255).astype(np.uint8)
LOOK = dict(void=dict(contrast=1.34, ev=.10), foot=dict(contrast=1.34, ev=.25), open=dict(contrast=1.30, ev=.05), alive=dict(contrast=1.32, ev=.15), morning=dict(ev=-.10), music=dict(ev=-.10), kitchen2=dict(ev=-.10), desk=dict(ev=.45), night=dict(ev=.20, contrast=1.24), title={})
