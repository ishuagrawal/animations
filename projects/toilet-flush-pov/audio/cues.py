"""The film clock for sound: take start frames, one control value per film frame, and named events in film seconds.
Defaults come from audio/clock.json, which  python audio/cues.py --sync  reads out of the takes themselves; run it whenever a take changes its timing, then audio/mix.py.
Whatever a take does not say keeps its last known clock. Take starts: events.json "takes" > post/edit.json > the takes' own lengths (the drain: as long as its simulated ride).
The director's files win over everything:
  audio/track.npz    arrays named after the tracks below, one value per film frame (any subset; short arrays hold their last value; NaN = keep my estimate); tools/track.py writes it
  audio/events.json  {"takes":{"bowl":0,...,"end":2088}, "events":[{"name":"plop","t":1.29,"az":0.0},...]}
                     a name listed there replaces every default event of that name; events may use "f" (film frame) instead of "t"; {"name":X,"off":true} removes it
                     membranes are named one by one: {"name":"membrane","to":"pvc","t":18.4} moves only that one, {"name":"membrane","to":"pvc","off":true} drops it
python audio/cues.py prints the clock;  python audio/cues.py --bake writes both files from the current state so they can be edited.

EVENTS (az: radians, 0 ahead, + right; * = several, any number, may be absent)
 bathroom  bowl_drip*  drop (we are let go)  plop (we hit the water)  surface (lens comes up)  drip* (az)  lever (CLUNK, az)  rim (water starts to sheet down)  siphon (the pull begins)  tip (over the funnel)  gulp (swallowed, enters the inlet)
 trap      crest (weightless over the weir of the trap)
 pvc       pvc_in  pvc_joint* (couplings)  hanger* (a strap or joist shadow sweeps past)  light* (we pass a patch of light, az)  shower (the branch pours in, az)  heater* (alongside the water heater, az)  laundry* (alongside the washing machines, az)
 stack     lip (over the edge)  iron_joint* (hub rings, az)  branch* (an open side branch, az)  slam (hits the water at the foot)
 clay      clay_in  clay_joint*  roots* (hanging curtain touches us, az)  crack* (daylight through a crack: evening birds, az)
 trunk     mouth (leaves the pipe, hang)  splash  rise (lens comes up)  grate* (street grating overhead, az, "kind": steps car bell cycle)  sidefall* (falling side stream, az; az 0 = straight through it)  hall (the vaults open)  weir (over the edge)  plunge
 plant     bars (between the screen bars)  plume* (a forest of bubbles is crossed, az)  uv (into the lamp channel)  lamp* (a lamp passes the ear, az)  lamps_end
 dawn      gasp (air again, still inside the outfall pipe)  flap (the iron flap swings down and the day goes out)  silence (everything stops, .5 s before the light)  open (the flap is thrown up, the light comes in)  burst (out of the mouth)  plunge2  surface2  bird* (az, "kind": curlew thrush gull warbler sparrow)  last_drop (az)
 every threshold  membrane* with "to": trap pvc stack clay trunk plant uv dawn
Names of the last round still read: sky_joint rib sunflash waterfall gate shaft veil call. Unstarred events carry the mix and must exist."""
import os, sys, json, numpy as np
H=os.path.dirname(os.path.abspath(__file__)); CUES=os.environ.get('AUDIO_CUES',H); ROOT=os.path.dirname(H); sys.path[:0]=[ROOT] if ROOT not in sys.path else []
FPS=24
TAKES=dict(bowl=0,pipes=372,trunk=1080,plant=1416,dawn=1752,end=2088)
SPACES=['bathroom','under','trap','pvc','stack','base','clay','trunk','hall','plant','uv','outfall','dawn']
ALIAS=dict(sky_joint='pvc_joint',rib='hanger',sunflash='light',waterfall='shower',gate='iron_joint',shaft='grate',veil='sidefall',call='bird')
FREE={'bowl_drip','drip','pvc_joint','hanger','light','iron_joint','branch','clay_joint','roots','crack','grate','sidefall','plume','lamp','bird','heater','laundry'}   # these may be absent
DOORS=dict(trap='gulp',pvc='pvc_in',stack='lip',clay='clay_in',trunk='mouth',plant='plunge',uv='uv',dawn='open')   # where each membrane hangs unless told otherwise
# speed true m/s | rate film-to-real time | radius of the place, m | gap ear to nearest wall, m | sub under water 0..1 | turb wetness/violence 0..1
# lat sideways acceleration m/s2 (+ = pushed to the right) | az heading turned since the flush began, rad (laps round the bowl) | s metres down the drain (NaN elsewhere) | space index into SPACES
TRACKS=['speed','rate','radius','gap','sub','turb','lat','az','s','space']
CJ=os.path.join(H,'clock.json')
# what happens in each take, in its own film frames; the pipes in metres down the drain. (name, frame or s, azimuth or None)
EV=dict(bowl=[('bowl_drip',12,.5),('drop',22,None),('plop',31,None),('surface',60,None),('drip',101,-.8),('drip',129,.55),('lever',160,.35),('rim',167,None),('siphon',264,None),('tip',336,None),('gulp',363,None)],
 pipes=[('crest',.245,None),('pvc_in',.7085,None),('heater',3.98,-1.35),('laundry',5.85,-1.2),('lip',8.215,None)]+[('pvc_joint',x,None) for x in (1.015,1.47,1.94,2.62,2.925,3.345,3.623,4.194,4.8,5.69,5.979,6.52,6.764,7.21,7.44,7.86)]+[('hanger',x,None) for x in (1.25,2.3,3.15,3.9,4.62,5.5,6.35,7.08,7.65)]+[('light',x,z) for x,z in ((1.15,1.2),(1.75,1.2),(2.96,-.35),(4.49,-.35),(5.0,-1.6),(6.28,-.35),(7.61,.95))]+[('roots',17.1,-.8),('roots',18.5,.7),('roots',19.85,-.5),('crack',16.45,.8),('crack',17.65,-.7),('crack',19.2,.5)],
 trunk=[('mouth',15.2,None),('splash',84.1,None),('rise',112.4,None),('grate',134,-.4),('grate',160,.4),('grate',184,-.2),('sidefall',149,-1.),('sidefall',173,1.),('hall',205,None),('sidefall',232,-1.1),('sidefall',256,1.),('weir',299.2,None),('plunge',332.9,None)],
 plant=[('bars',70,None),('plume',106,.8),('plume',130,-.7),('plume',154,-.9),('plume',192,.2),('uv',215,None),('lamps_end',302,None)],
 dawn=[('gasp',-20,None),('flap',40,None),('silence',44,None),('open',57,None),('burst',68,None),('plunge2',96,None),('surface2',153,None),('bird',176,-.75),('bird',206,.9),('bird',232,-1.3),('bird',262,.5),('last_drop',300,.25)])
def sync(): # read the clocks the takes really use; each question is asked by itself, so half-changed files still answer what they can
    import re, contextlib, io, importlib; old=json.load(open(CJ)) if os.path.exists(CJ) else {}; az=old.get('az'); note=[]
    for v in old.values(): # last round's names
        if isinstance(v,list): [e.__setitem__(0,ALIAS.get(e[0],e[0])) for e in v if isinstance(e,list)]
    ok={n:{e[0] for e in v}|{'light','branch','iron_joint','lamp'} for n,v in EV.items()}; o={k:[e for e in old.get(k,[]) if e[0] in ok[k]] or [list(e) for e in v] for k,v in EV.items()}
    o['pipes']=[e for e in o['pipes'] if e[0] not in('heater','laundry')]
    for k in o: have={e[0] for e in o[k]}; o[k]+=[list(e) for e in EV[k] if e[0] not in have]
    def ask(n,names,f):
        try:
            with contextlib.redirect_stdout(io.StringIO()): r=[e for e in f() if e[1] is not None and np.isfinite(e[1])]
            got={e[0] for e in r}; o[n]=sorted([e for e in o[n] if e[0] not in got]+[list(e) for e in r],key=lambda e:e[1]); note.append(f'{n}: '+(' '.join(sorted(got)) or 'nothing')+' read')
        except Exception as e: note.append(f'{n}: {names} kept ({e!r:.80})')
    mod=lambda n:importlib.import_module(n)
    def any_of(m,*names): # the first of these tables the module has
        for n in names:
            if getattr(m,n,None) is not None and len(getattr(m,n)): return getattr(m,n)
        raise KeyError(names)
    def rows(v,x0='x',y0='y'): # table of dicts, tuples or numbers -> (x, y) pairs
        for r in v: yield (float(r[x0]),float(r.get(y0,(r.get('y0',0)+r.get('y1',0))/2))) if isinstance(r,dict) else (float(r[0]),float(r[1]) if len(r)>1 else 0.) if np.ndim(r) else (float(r),0.)
    def bowl(): B=mod('layouts.bowl'); a,b=B.SURF,B.LEVER; return [('plop',B.PLOP,None),('surface',a,None),('drip',a+.41*(b-a),-.8),('drip',a+.69*(b-a),.55),('lever',b,.35),('rim',B.RIM,None)]
    ask('bowl','clock',bowl)
    try:
        with contextlib.redirect_stdout(io.StringIO()): W=mod('takes.bowl'); W._build(); t=np.asarray(W._c['th'],float); az=[round(float(x-t[0]),3) for x in t]
        note.append('bowl: laps read')
    except Exception as e: note.append(f'bowl: laps kept ({e!r:.80})')
    # ---- the drain: what the sets hang along it, in metres
    L=mod('layouts.pipes'); head=lambda s:(lambda T:float(np.arctan2(T[1],T[0])))(L.path.frame(np.array([s]))[1][0]); inz=lambda x:.75<x<L.zone['stack'][0]-.1
    ask('pipes','couplings',lambda:[('pvc_joint',float(j[0]),None) for j in mod('sets.pvc').JT if inz(j[0]) and abs(j[0]-L.WYE)>.13])
    src=lambda n: open(mod(n).__file__).read(); num=r'(-?[\d.]+)'
    def hang(): t=src('sets.pvc'); x=[float(q) for q in re.findall(r'strap\('+num+r'[,)]',t)]+[float(q) for m in re.findall(r'clamp\(K,L,s[^\]]*?for s in \(([^)]*)\)',t) for q in m.split(',') if q.strip()]; return [('hanger',q,None) for q in x if inz(q)]
    ask('pipes','hangers',hang)
    def spots(): # every lamp outside the plastic: s, side angle from straight up towards our right hand
        q=[(float(a),float(b)) for a,b in re.findall(r'\bspot\('+num+','+num,src('sets.pvc'))]; return [('light',a,round(float(np.sin(np.radians(b)))*1.35,2)) for a,b in q if inz(a)]
    ask('pipes','light',spots)
    pl_=lambda: mod('sets.geode').places(L)
    side=lambda a: round(float(np.sin(a-pl_()['U']))*1.4,2)          # wall angle -> left or right of the falling picture
    ask('pipes','hub rings',lambda:[('iron_joint',float(x),None) for x in np.unique(np.round(pl_()['rings'],3)) if L.zone['stack'][0]<x<L.zone['base'][0]-.1])
    ask('pipes','branches',lambda:[('branch',float(t['s']),side(t['a'])) for t in pl_()['tees']])
    def crk(): # cracks that sit close together are one window
        g=sorted((float(q['s']),float(q['u'])) for q in any_of(mod('sets.roots'),'GAPS','CRACKS')); o_=[]; [o_[-1].append(q) if o_ and q[0]-o_[-1][-1][0]<.3 else o_.append([q]) for q in g]; return [('crack',float(np.mean([a for a,_ in q])),round(float(np.sin(np.mean([b for _,b in q])))*2,2)) for q in o_]
    ask('pipes','cracks',crk)
    def cur():
        v=next(v for n in('CURTAINS','CURT','CU','HANG','MASS') for v in [getattr(mod('sets.roots'),n,None)] if v is not None); g=lambda q:(float(q.get('s',L.JOINT_CLAY[int(q['j'])] if 'j' in q else np.nan)),float(np.mean(q.get('u',0)))) if isinstance(q,dict) else (float(L.JOINT_CLAY[int(q[0])]) if float(q[0])<12 else float(q[0]),float(np.mean(q[3])) if len(q)>3 and np.ndim(q[3]) else 0.); return [('roots',a+.02,round(float(np.sin(b or .8*(-1)**i))*1.1,2)) for i,(a,b) in enumerate(sorted(map(g,[q for q in v if not isinstance(q,dict) or q.get('mid',1)>=.2]))) if a<L.LEN-.2]
    ask('pipes','roots',cur)
    # ---- the trunk: positions along the river -> frames through its camera
    def tr(): T=mod('layouts.trunk'); q=np.load(os.path.join(ROOT,'cache/trunk/bake/cam.npz')); n=len(q['T']); x=np.maximum.accumulate(np.interp(q['T'],q['t'],q['e'][:,0])); return T,q,(lambda v:float(np.interp(v,x,np.arange(n))))
    def t1(): T,q,at=tr(); return [('mouth',float(q['air']),None),('splash',float(q['hit']),None),('rise',float(q['up']),None),('weir',float(q['lip']),None),('plunge',float(q['plunge']),None)]
    ask('trunk','clock',t1)
    def t2(): T,q,at=tr(); u,l=float(q['up']),float(q['lip']); return [('grate',at(x),float(np.clip(y/3,-1,1))*.8) for x,y in rows(any_of(T,'GRATES','GRATE','OCULI')) if u-10<at(x)<l-8 and abs(y)<9]
    ask('trunk','grates',t2)
    def t3():
        T,q,at=tr(); r=[]; u,l=float(q['up']),float(q['lip'])
        for n in('INLETS','FALLS','VEILS','SIDEFALLS'):
            for k in getattr(T,n,[]): x,y=next(rows([k])); r.append(('sidefall',at(x),0. if abs(y)<.6 else round(float(-np.sign(y))*(1.1 if abs(y)<6 else 1.6),2)))
        v=getattr(T,'VEIL',None); r+=[('sidefall',at(float(v['x'])),0.)] if v else []; assert r; return [e for e in r if u<e[1]<l]
    ask('trunk','side falls',t3)
    def t4(): T,q,at=tr(); return [('hall',float(q['gate']) if 'gate' in q.files else at(float(T.TX)),None)]
    ask('trunk','hall',t4)
    # ---- the works
    pl=lambda:(lambda P:(P,lambda v:float(np.interp(v,P._x,P._t)*FPS)))(mod('sets.plant'))
    def p1(): P,at=pl(); return [('bars',at(P.GAP),None),('uv',at(P.XC),None),('lamps_end',at(P.XE),None)]
    ask('plant','clock',p1)
    def p2(): # what bubbles: the first row of the diffuser grid, every few rows after it, single columns and the last curtain
        P,at=pl(); o_={k[0]:k[3] for k in P.OBJ}; f=o_.get('forest'); x=[float(o_[k][0]) for k in('pillar','curtain') if k in o_]; w=[k[4] for k in P.OBJ if k[0]=='forest']
        if f: n,d=float(w[0][0]),float(w[0][2]); x+=list(np.arange(f[0]+.6,f[0]+(n-1)*d,3.4))
        x=sorted(x); x=[a for i,a in enumerate(x) if i==0 or a-x[i-1]>1.5]; return [('plume',at(a),(-1)**i*(.8 if i%3 else .45)) for i,a in enumerate(x) if at(a)<at(P.XC)-6]
    ask('plant','plumes',p2)
    def p3():
        P,at=pl(); src=open(P.__file__).read(); K={k:float(v) for k,v in re.findall(r'\b(PX|SEG)=([\d.]+)f',src)}
        if hasattr(P,'LAMPS'): return [('lamp',at(x),(-1)**i*.8) for i,(x,_) in enumerate(rows(P.LAMPS))]
        return [('lamp',at(P.B1A+K['PX']*(i+.5)),(-1)**i*.9) for i in range(P.B1N)]+[('lamp',at(P.B2A+K['SEG']*(i+.5)),(-1)**i*.6) for i in range(P.B2N)]
    ask('plant','lamps',p3)
    def dawn(): D=mod('takes.dawn'); u=next(f for f in range(int(D.FP)+8,int(D.FP)+120) if D.eye(f)[2]>0); w=D.FD-u; fl=getattr(D,'flap_deg',None); q=np.arange(0,D.FM); z=np.array([fl(x) for x in q]) if fl else None; lo=q[z<z.min()+5] if fl else [D.FM-26,D.FM-11]; a,b=float(lo[0]),float(lo[-1]); return [('flap',a,None),('silence',max(a+3,b-14),None),('open',b,None),('burst',D.FM,None),('plunge2',D.FP,None),('surface2',u,None),('last_drop',D.FD,.25)]+[('bird',u+w*x,z) for x,z in ((.17,-.75),(.38,.9),(.56,-1.3),(.76,.5))]
    ask('dawn','clock',dawn)
    def nf(n): # some takes only import inside Blender: then their layout or set knows
        for m in('takes.'+n,'layouts.'+n,'sets.'+n):
            try: return int(mod(m).NF)
            except (ImportError,AttributeError): pass
        raise KeyError(n)
    LN=dict(old.get('len',{}))
    for n in('bowl','trunk','plant','dawn'):
        try:
            with contextlib.redirect_stdout(io.StringIO()): LN[n]=nf(n)-(int(getattr(mod('sets.plant'),'OVER',0)) if n=='plant' else 0)
        except Exception as e: note.append(f'{n}: length kept ({e!r:.60})')
    json.dump({'len':LN,**{k:[[e[0],round(float(e[1]),3),e[2]] for e in v] for k,v in o.items()},'az':az},open(CJ,'w')); print('\n'.join(note))
def key(t,k): # smooth breakpoints
    k=np.asarray(k,float); i=np.clip(np.searchsorted(k[:,0],t,'right')-1,0,len(k)-2); u=np.clip((t-k[i,0])/np.maximum(k[i+1,0]-k[i,0],1e-6),0,1); return k[i,1]+(k[i+1,1]-k[i,1])*u*u*(3-2*u)
def pipe_ride(n=None,first=None): # s and speed per film frame of the drain: the simulated ride; what it has not reached yet is estimated from the layout at the pace seen so far. n: frames wanted, None = its own length; first: the edit starts at this frame of the take (otherwise n frames are the whole ride, stretched)
    import layouts.pipes as L; est=lambda x: float(L.speed(np.array([[x,0,0.]]))[0,0]); s,v,rate,r=[.03],[1.3],[.22],[.01]; k=1.; src='layout estimate'
    try:
        z=np.load(os.path.join(ROOT,'cache/pipes2/ride.npz')); lg=z['log']; T=z['T']; g=lambda i: np.interp(T,lg[:,0],lg[:,i]); s,v,rate,r=[list(map(float,x)) for x in (z['S'],g(4),z['RT'],np.hypot(g(2),g(3)))]; done=s[-1]>L.LEN-.45; src='cache/pipes2/ride.npz'+('' if done else f' up to s={s[-1]:.2f}, then an estimate')
        if len(s)>60: k=float(np.clip(np.median([a/est(x) for a,x in zip(v[-60:],s[-60:])]),.4,1.3))
    except Exception: done=False
    while not done and s[-1]<L.LEN-.25:
        w=est(s[-1])*(k if not L.zone['stack'][0]<s[-1]<L.zone['base'][0] else .5+.5*k); s.append(s[-1]+w*float(L.rate(0,s[-1]))/FPS); v.append(w); rate.append(float(L.rate(0,s[-1]))); r.append(np.nan)
    m=len(s); n=n or m; q=np.minimum(first+np.arange(n),m-1) if first is not None else np.arange(n)*(m-1)/max(n-1,1) if abs(m-n)>2 else np.minimum(np.arange(n),m-1); s,v,rate,r=[np.interp(q,np.arange(m),np.asarray(a,float)) for a in (s,v,rate,r)]
    _,T_,N,B=L.path.frame(s); k=L.path.curv(s); right=np.cross(T_,[0,0,1.]); right/=np.maximum(np.linalg.norm(right,axis=1),.3)[:,None]; lat=-v*v*((N*k[:,:1]+B*k[:,1:])*right).sum(1); b=L.bore(s)
    lat=np.convolve(np.pad(lat,3,'edge'),np.ones(7)/7,'valid'); wob=.12*np.sin(s*9)+.08*np.sin(s*23+1); g0=np.maximum(b*(.42-.3*np.clip(np.abs(lat)/14,0,1)+wob*.6),.005); gap=np.where(np.isnan(r),g0,np.maximum(b-r-.012,.004))
    return dict(s=s,speed=v,rate=rate,lat=lat,gap=gap,radius=b),src
class Clock:
    def __init__(c,use_files=True):
        J={}; pj,pt=os.path.join(CUES,'events.json'),os.path.join(CUES,'track.npz')     # AUDIO_CUES=dir reads another pair of files
        if use_files and os.path.exists(pj): J=json.load(open(pj))
        J=dict(events=J) if isinstance(J,list) else J; J['events']=[{**e,'name':ALIAS.get(e['name'],e['name'])} for e in J.get('events',[])]; c.first=dict.fromkeys(TAKES,0); tk={}
        try: # the edit: which frames of each take, in what order, how many shared with the take before
            tot=0
            for e in json.load(open(os.path.join(ROOT,'post/edit.json')))['takes']: tk[e['name']]=tot-e.get('overlap',0); c.first[e['name']]=e['first']; tot=tk[e['name']]+e['last']-e['first']+1
            tk=dict(tk,end=tot) if set(TAKES)<=set(tk)|{'end'} else {}
        except Exception: tk={}
        edit=bool(tk)
        if not tk: # no edit yet: the takes one after another at their own lengths
            LN={**dict(bowl=372,trunk=336,plant=336,dawn=336),**(json.load(open(CJ)).get('len',{}) if os.path.exists(CJ) else {}),'pipes':len(pipe_ride()[0]['s'])}; tot=0; c.first=dict.fromkeys(TAKES,0)
            for k in('bowl','pipes','trunk','plant','dawn'): tk[k]=tot; tot+=LN[k]
            tk['end']=tot
        c.takes={**tk,**J.get('takes',{})}; c.n=int(c.takes['end']); c.dur=c.n/FPS; t=c.ft=np.arange(c.n)/FPS; c.st={k:v/FPS for k,v in c.takes.items()}
        B,P,T,W,D=[c.st[k] for k in ('bowl','pipes','trunk','plant','dawn')]; E=[]; ev=lambda name,q,**k: E.append(dict(name=name,t=float(q),**k))
        X={**EV,**(json.load(open(CJ)) if os.path.exists(CJ) else {})}; o_=lambda a: {} if a is None else dict(az=a); X={k:[(ALIAS.get(e[0],e[0]),*e[1:]) for e in v] if k not in('az','len') else v for k,v in X.items()}
        for n,q,a in X['bowl']: ev(n,B+(q-c.first['bowl'])/FPS,**o_(a))
        # ---- the drain: everything hangs on arc length
        a=c.takes['pipes']; n=min(c.takes['trunk'],c.n)-a; R,c.source=pipe_ride(n,c.first['pipes'] if edit and 'pipes' not in J.get('takes',{}) else None); tr={k:np.full(c.n,np.nan) for k in TRACKS}
        for k,v in R.items(): tr[k][a:a+n]=v
        fl=dict(np.load(pt)) if use_files and os.path.exists(pt) else {}
        fit=lambda v: np.concatenate([v,np.full(max(0,c.n-len(v)),v[-1])])[:c.n].astype(float)
        if 's' in fl: v=fit(fl['s']); tr['s']=np.where(np.isnan(v),tr['s'],v)
        S=np.maximum.accumulate(tr['s'][a:a+n]); at=lambda x: P+float(np.interp(x,S,np.arange(n)))/FPS
        import layouts.pipes as L; Z=L.zone; c.lay=L
        [ev(n,at(x),s=float(x),**o_(a)) for n,x,a in X['pipes']]; ev('shower',at(L.WYE-.05),az=1.1)
        [ev('iron_joint',at(x),s=float(x),az=(-1)**i*.9) for i,x in enumerate(L.JOINT_IRON)] if not any(e[0]=='iron_joint' for e in X['pipes']) else None; ev('slam',at(Z['base'][0]+.16)); ev('clay_in',at(Z['clay'][0])); [ev('clay_joint',at(x),s=float(x)) for x in L.JOINT_CLAY]
        for t0,k in((T,'trunk'),(W,'plant'),(D,'dawn')): [ev(n,t0+(q-c.first[k])/FPS,**o_(a)) for n,q,a in X[k]]
        for e in J.get('events',[]): # the director's word
            if 'f' in e: e['t']=e['f']/FPS
        Je=J.get('events',[]); names={e['name'] for e in Je if e['name']!='membrane'}; old={}; [old.setdefault(e['name'],e) for e in E]; E=[e for e in E if e['name'] not in names]+[{**{k:v for k,v in old.get(e['name'],{}).items() if k in('az','kind')},**e} for e in Je if e['name']!='membrane' and not e.get('off') and 't' in e]; lost=set(old)-{e['name'] for e in E}-FREE; print('audio: these carry the mix and cannot be switched off:',*sorted(lost)) if lost else None; E+=[old[n] for n in lost]
        known=set(old)|{'lamp'}; bad=names-known; print('audio: no such event:',*sorted(bad)) if bad else None; E=[e for e in E if e['name'] not in bad]; first=lambda n: min([e['t'] for e in E if e['name']==n],default=None); mem={e.get('to'):e for e in Je if e['name']=='membrane'}
        for to,at_ in DOORS.items(): # one skin of water per threshold
            e=mem.get(to,{}); q=e.get('t',first(at_))
            if q is not None and not e.get('off'): E.append(dict(name='membrane',t=float(q),to=to))
        if first('lamp') is None and first('uv') is not None: # lamps: one every 55 cm at the speed of the corridor, so they start as breaths and end as a flicker
            a,b=first('uv'),first('lamps_end') or first('silence'); g=np.arange(a,b,.002); u=(g-a)/(b-a); x=np.cumsum(np.interp(u,[0,.24,.55,.86,1],[1.75,2.8,4.05,4.8,4.6]))*.002; [E.append(dict(name='lamp',t=float(np.interp(k*.55,x,g)),az=(-1)**i*.9)) for i,k in enumerate(np.arange(.5,x[-1]/.55,1))]
        for nm,ks in(('grate',('steps','car','bell','cycle')),('bird',('curlew','thrush','gull','sparrow','curlew','warbler'))): # what is heard through each grating, who sings
            for i,e in enumerate(sorted([e for e in E if e['name']==nm],key=lambda e:e['t'])): e.setdefault('kind',ks[i%len(ks)])
        c.events=sorted(E,key=lambda e:e['t']); q=c.t; c.joints=sorted(float(e.get('s',np.interp(e['t'],P+np.arange(n)/FPS,S))) for e in c.events if e['name'] in('pvc_joint','shower'))
        # ---- control tracks for the rest of the film, hung on the events
        def fill(k,v,w=None): w=np.isnan(tr[k]) if w is None else w; tr[k]=np.where(w,v,tr[k])
        pl,sf,rim,tip,gu=q('plop'),q('surface'),q('rim'),q('tip'),q('gulp'); mo,sp,we,pg=q('mouth'),q('splash'),q('weir'),q('plunge'); si,bu,p2,s2,ga=q('silence'),q('burst'),q('plunge2'),q('surface2'),q('gasp'); ba,uv=q('bars'),q('uv'); cr,pv,sl=q('crest'),q('pvc_in'),q('slam'); ha=q('hall')
        fill('speed',key(t,[(0,0),(q('drop'),0),(pl,2.2),(pl+.15,.5),(sf,.1),(rim,.05),(rim+2,.35),(tip,1.),(gu,1.5),(P,1.4),(mo,1.3),(sp,4.4),(sp+.4,1.2),(q('rise')+.3,1.8),(q('rise')+.35*(ha-q('rise')),4.),(ha,4.8),(we,6.5),(pg,7.4),(pg+.5,1.5),(W+1,.6),(ba,.8),(uv,1.7),(uv+2,4.),(si,3.7),(bu,3.6),(p2,4.4),(p2+.4,.6),(s2,.15),(c.dur,.05)]))
        fill('rate',key(t,[(0,.4),(pl,.5),(sf,1),(tip-1,1),(P,.3),(mo,.7),(W,.9),(bu,1),(p2,.5),(p2+.5,1),(c.dur,1)])); fill('radius',key(t,[(0,.15),(tip,.12),(gu,.03),(P,.027),(mo-.01,.076),(mo+.02,1.3),(ha,1.3),(ha+1,6.),(W-.5,6.),(W,2.),(uv,1.),(D,.8),(bu,.8),(bu+.1,99),(c.dur,99)])); fill('gap',key(t,[(0,.14),(rim,.1),(tip,.03),(gu,.01),(P,.01),(mo-.01,.03),(mo+.1,.9),(we,.7),(W+1,.5),(ba-.3,.2),(ba,.012),(ba+.3,.3),(uv,.1),(si,.25),(bu,.3),(bu+.2,5),(c.dur,5)]))
        step=lambda a,b,r=.04: np.clip((t-a)/r+.5,0,1)*np.clip((b-t)/r+.5,0,1); sub=step(pl+.17,sf,.07)+step(gu+.02,cr-.05,.07)+.75*step(cr+.35,pv,.07)+.85*step(sl+.02,sl+.5,.1)+step(sp+.05,q('rise'),.08)+step(pg+.06,ga,.06)+step(p2+.05,s2,.07); fill('sub',np.clip(sub,0,1))
        fill('turb',np.clip(key(t,[(0,0),(pl,.0),(pl+.1,.8),(sf,.15),(rim,.05),(q('siphon'),.5),(tip,.95),(P,.8),(pv,.6),(q('lip'),.55),(q('lip')+1,.6),(sl-.2,1.),(sl+.3,1),(q('clay_in'),.25),(mo-2,.15),(mo,.3),(sp,1),(sp+1.2,.45),(we-1.5,.6),(pg,1),(W+1,.35),(ba,.4),(uv,.1),(si,.5),(bu,.6),(p2,.8),(s2+.6,.12),(c.dur,.04)]),0,1)); fill('lat',0*t)
        fill('az',np.interp(t-B,np.arange(len(X['az']))/FPS,X['az']) if X.get('az') else np.where(t<rim,0,2*np.pi*2.9*np.clip((t-rim-.3)/(gu-rim-.3),0,1.02)**2.1)); names=[(0,'bathroom'),(pl+.1,'under'),(sf,'bathroom'),(gu,'trap'),(pv,'pvc'),(q('lip'),'stack'),(sl,'base'),(q('clay_in'),'clay'),(mo,'trunk'),(ha,'hall'),(pg,'plant'),(uv,'uv'),(ga,'outfall'),(bu,'dawn')]; sid=np.zeros(c.n)
        for a_,nm in names: sid[t>=a_-1e-6]=SPACES.index(nm)
        tr['space']=sid
        for k,v in fl.items():
            if k in TRACKS and k!='s': v=fit(v); v=np.where(np.isnan(v),tr[k],v); tr[k]=v if k in('az','space') else np.median(np.stack([np.roll(np.pad(v,2,'edge'),j)[2:-2] for j in(-1,0,1)]),0)      # one odd frame must not flap the filters
        c.tr=tr
    @staticmethod
    def used(): # the clock of the last finished mix
        import pickle; p=os.path.join(os.environ.get('AUDIO_OUT',H),'.cache/clock.pkl'); return pickle.load(open(p,'rb')) if os.path.exists(p) else Clock()
    def __getstate__(c): return {k:v for k,v in c.__dict__.items() if k!='lay'} # modules do not pickle
    def __setstate__(c,d): import layouts.pipes as L; c.__dict__.update(d); c.lay=L
    def at(c,k,t): return np.interp(t,c.ft,np.nan_to_num(c.tr[k])) # a track at film seconds t
    def all(c,name): return [e for e in c.events if e['name']==name]
    def t(c,name): e=[e['t'] for e in c.events if e['name']==name]; return e[0] if e else None
if __name__=='__main__':
    if '--sync' in sys.argv: sync()
    c=Clock(); print(f"{c.n} frames, {c.dur:.2f} s, pipes from {c.source}; takes {c.takes}")
    for e in c.events: f=e['t']*FPS; i=min(int(f),c.n-1); print(f"{e['t']:7.3f} s  f{f:7.1f}  {e['name']:13s} {SPACES[int(c.tr['space'][i])]:7s} v={c.tr['speed'][i]:.2f} sub={c.tr['sub'][i]:.2f} lat={c.tr['lat'][i]:+.1f} gap={c.tr['gap'][i]*1e3:.0f}mm {({k:round(v,2) if isinstance(v,float) else v for k,v in e.items() if k not in('name','t')} or '')}")
    if '--bake' in sys.argv: np.savez(os.path.join(CUES,'track.npz'),**c.tr); json.dump(dict(takes=c.takes,events=[{k:round(v,4) if isinstance(v,float) else v for k,v in e.items()} for e in c.events]),open(os.path.join(CUES,'events.json'),'w'),indent=1); print('baked')
