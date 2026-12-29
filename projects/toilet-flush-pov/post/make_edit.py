"""Writes the edit table: one unbroken move. No cuts, no dips to black. Places meet inside water or air that both of them really contain:
 bowl -> drain      the throat of the whirlpool is the inlet of the trap: same rail, same china, twelve shared frames
 drain -> sewer     the drain's lens eases onto the sewer's path inside the last of the clay pipe: twelve shared frames
 sewer -> works     we fall into white water and come out of it: six shared frames of nothing but bubbles
 works -> outfall   the falling surface crosses the lens; below it the works, above it the outfall, one camera
Every other time the surface crosses the lens, both sides of it are rendered ('alt', 'under') and the water line sweeps over the window.
    make_edit.py [out.json] [frame root]      frame root: out/frames (final) or out/preview"""
import sys,os,json,numpy as np; R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0]=[R,R+'/post']; os.chdir(R)
OUT=sys.argv[1] if len(sys.argv)>1 else 'post/edit.json'; D=sys.argv[2] if len(sys.argv)>2 else 'out/frames'
import final; final.camera_of('pipes'); import takes.pipes as TP
z=np.load('cache/pipes2/ride.npz'); FS=z['S']; n=len(FS); f=lambda s: int(np.argmax(FS>=s)) if (FS>=s).any() else n-1
N0=TP.N0; E=[]; add=lambda **k: E.append(k); d=lambda q: f'{D}/{q}'
add(name='bowl',dir=d('bowl'),first=0,last=383,overlap=0,join='cut',camera='bowl',wet=1.,
  events=[[43,'dive',1,18,0,0],[67,'dry',1,16,0,0],[176,'spray',.08,14,.2,.2],[330,'dive',1,12,0,0]],
  line=[[57,1.9,-.05,.7],[58,1.5,-.05,.7],[62,0.,.05,.8],[66,-1.5,0,.5],[67,None]],under=dict(dir=d('bowl_u')),alt=[dict(dir=d('bowl_p'),a=33,b=39,fade=[0,6])],
  water=dict(col=[.10,.12,.12],ext=[.9,.75,.75],murk=.12),ev=[])
add(name='pipes',dir=d('pipes'),first=0,last=N0-1,overlap=12,join='mix',dip=0,camera='pipes',lag=0.,
  alt=[dict(dir=d('pipes_b'),a=485,b=N0-1,fade=[10,0])] if os.path.isdir(d('pipes_b')) else [],      # the clay pipe rendered by itself: in the long batch the crystal shaft's short light paths turned its drops black
  events=[[0,'dive',1,38,0,0],[f(1.6),'surface',.3,4,0,0],[f(1.62),'dry',.9,10,0,0],[f(3.42),'spray',.16,6,0,-.4],[f(5.30),'splash',.22,5,.5,.35],[f(5.9),'dry',.8,16,0,0],[f(8.30),'spray',.14,6,0,0],[f(12.6),'spray',.12,3,.7,0],[f(14.72),'splash',.30,5,.3,-.5],[f(15.6),'dry',.9,12,0,0],[f(17.95),'spray',.08,4,0,.4]],
  ev=[[0,-1.5],[6,-.95],[12,-.85],[20,-.25],[28,0],[f(.72),0],[f(.95),.3],[f(1.3),.3],[f(2.6),.4],[f(3.7),.45],[f(4.0),.35],[f(5.6),.25],[f(7.6),.2],[f(8.05),.25],[f(8.25),.7],[f(8.4),.55],[f(8.6),.45],[f(9.2),.15],[f(11.9),.2],[f(13.6),.1],[f(14.4),.05],[f(14.8),.15],[f(15.9),.35],[f(17.2),.5],[f(18.6),.35],[f(19.8),.2],[n-1,.2]])
add(name='trunk',dir=d('trunk'),first=-12,last=327,overlap=12,join='mix',dip=0,camera='trunk',sat=1.24,lag=0.,
  wb=[[-12,1,1,1],[0,.97,1.,1.06],[22,.86,1.,1.34],[150,.86,1.,1.30],[215,.96,1.,1.06],[327,1,1,1]],water=dict(col=[.006,.016,.011],ext=[1.6,1.1,1.3],murk=.1),
  alt=[dict(dir=d('trunk_u'),a=82,b=109,fade=[6,0])],under=dict(dir=d('trunk_u')),line=[[109,1.7,.08,.6],[110,1.25,.08,.6],[114,0.,-.06,.8],[118,-1.3,0,.5],[119,None]],
  events=[[86,'dive',1,22,0,0],[119,'dry',1,14,0,0],[209,'splash',.35,4,0,.2],[222,'dry',1,16,0,0]],
  ev=[[-12,.2],[0,.25],[14,.95],[34,.75],[80,.7],[82,.35],[84,-.45],[86,-.55],[89,-.1],[94,.25],[110,.45],[200,.5],[300,.2],[327,.1]])
add(name='plant',dir=d('plant'),first=-24,last=299,overlap=6,join='mix',dip=0,camera='plant',lag=0.,events=[[-24,'dive',1,320,0,0]],ev=[])
add(name='dawn',dir=d('dawn'),first=-24,last=335,overlap=0,join='mix',dip=0,camera='dawn',lag=0.,water=dict(far=3.),
  under=dict(dir=d('dawn_w')),line=[[-25,1.7,.05,.5],[-24,1.2,.05,.5],[-20,0.,-.05,.7],[-15,-1.4,0,.5],[-14,None],[90,None],[91,-1.35,0,.5],[96,0.,.08,.9],[100,1.45,.05,.8],[101,None],[129,None],[130,1.7,.10,.6],[131,1.25,.10,.6],[137,-.1,.06,.7],[143,-1.4,0,.4],[144,None]],
  events=[[-14,'dry',.8,12,0,0],[80,'spray',.14,10,0,-.4],[100,'dive',1,30,0,0],[145,'dry',.8,16,0,0],[168,'splash',.12,5,0,-.6],[186,'dry',1,40,0,0]],ev=[])
for e in E: e['ev']=e['ev'] or []
json.dump(dict(look={},glass=dict(film=.10),takes=E,events=[]),open(OUT,'w'),indent=1); print('film',sum(e['last']-e['first']+1-e['overlap'] for e in E),'frames'); print('N0',N0,{s:f(s) for s in (.3,.72,1.0,2.62,3.72,5.2,8.26,9.35,14.62,15.82,18.0,20.5)})
