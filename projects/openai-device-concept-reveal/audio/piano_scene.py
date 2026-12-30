"""the piano scene's two candidate songs on the sampled Steinway: played with one wrong note, then right, then handing over to the film's score"""
import numpy as np, soundfile as sf, os
from score_kit import Track, HALL, cut, shelf, peak, filt, db, env, R, MEDIA, SR
import steinway as P
rs=np.random.default_rng(7); EV=[]
def play(tr,m,t,dur,v,l=0,hand=0.):
    y=P.note(m,l,dur+.35,fade=.32); y=filt(y,'low',6500,1); t=t+rs.normal(0,.006)+hand; tr.add(y,t,v+rs.normal(0,.6),.32,(m-62)/50); EV.append((round(t,3),m))
def canon(tr,t0,bad=False):
    """one chord a second, broken in eighths; bad: the fourth note is a plain C, and she stops there"""
    C=[(38,(57,62,66)),(45,(57,61,64)),(47,(59,62,66)),(42,(57,61,66)),(43,(55,59,62)),(38,(57,62,66)),(43,(55,59,62)),(45,(57,61,64))]; M=[78,76,74,73,71,69,71,73]
    for i,((b,ch),m) in enumerate(zip(C,M)):
        t=t0+i*1.; wrong=bad and i==3; m=72 if wrong else m
        play(tr,m,t,1.6 if wrong else 1.0,-7.5+(1 if i==0 else 0),1,.012)
        play(tr,b,t,1.5 if wrong else 1.05,-13)
        if wrong: play(tr,ch[0],t+.25,1.1,-18); return t+1.9
        for k,q in enumerate((ch[0],ch[1],ch[2])): play(tr,q,t+.25*(k+1),1.0-.25*k,-17.5-(k==1))
    return t0+8.
def elise(tr,t0,bad=False,s=.215):
    """bad: the seventh note goes back to D sharp, and she stops there"""
    for i,m in enumerate((76,75,76,75,76,71,75 if bad else 74,72)):
        if bad and i==7: break
        play(tr,m,t0+i*s,1.3 if bad and i==6 else s*1.25,-9-(i in(1,3))*1.5+(1.5 if i==6 else 0),1)
    if bad: return t0+6*s+1.5
    t=t0+8*s
    for bar,(rh,l1,rr) in enumerate(((69,(45,52,57),(60,64,69)),(71,(40,52,56),(64,68,71)),(72,(45,52,57),None))):
        b=t+bar*6*s; play(tr,rh,b,s*2.6 if rr else 2.4,-8,1); [play(tr,q,b+k*s,s*(5.5-k),-15) for k,q in enumerate(l1)]
        if rr: [play(tr,q,b+(3+k)*s,s*1.4,-10.5,1) for k,q in enumerate(rr)]
    return t+18*s
