"""Original procedural sound effects. Input is the solved scene and its score.

Every sound has an origin and an envelope. Bone speeds drive cloth and air,
event impulses drive physical contacts, and rays drive passing sounds.
No field recordings or sample packs.
"""
import math
from pathlib import Path
import csv
from functools import lru_cache
import numpy as np
from scipy import ndimage as nd
from scipy import signal as sig
from scipy.io import wavfile

FS=48000
PI=np.pi
TAU=2*PI
def db(x): return 10**(x/20)
def rms(x): return np.sqrt(np.mean(x*x,dtype=np.float64))
def pk(x): return np.abs(x).max(initial=1.e-9)
def norm(s): return s/pk(s)
def samples(t): return max(1,int(FS*t+.5))
def env(t,d,a=.0003,peak=1): return np.exp(-t/d)*(1-np.exp(-t/a))*peak
def swell(x,n=1): return np.maximum(0.,np.sin(PI*np.clip(x,0,1)))**n
def ramp(x): x=np.clip(x,0,1);return x*x*(3-2*x)
def mono7(t,points): return np.interp(t,*zip(*points))
def sat(x): return np.tanh(x)
def tone(t,hz,phase=0): return np.sin(TAU*t*hz+phase)
def osc(freq): return np.sin(TAU/FS*np.cumsum(freq))
def time(sec):return np.arange(samples(sec),dtype=np.float64)*(1/FS)
def fm(t,f0,f1,rate):return np.sin(TAU*(t*f1+(f0-f1)*(1-np.exp(-t/rate))*rate))
def slide(t,f0,f1):return np.sin(TAU*t*(f0+.5*(f1-f0)*t/max(t[-1],1/FS)))
def anvil(t,h,p,b=1):return np.sin(TAU*h*t+p*np.sin(TAU*(h*b)*t))
@lru_cache(None)
def butter(low,high,n):
    if low and high:return sig.butter(n,[low,high],'bandpass',fs=FS,output='sos')
    if high:return sig.butter(n,high,fs=FS,output='sos')
    return sig.butter(n,low,'highpass',fs=FS,output='sos')
def filt(a,lo,hi,n=2):
    return sig.sosfilt(butter(int(lo),int(hi),n),a,axis=0)
def place(a,x,start):
    start=int(round(FS*start))
    left=max(0,start);right=min(len(a),start+len(x))
    if right>left:a[left:right]+=x[left-start:right-start]

class Foley:
    def __init__(self,duration,root='build'):
        self.duration=duration
        self.size=samples(duration)
        self.dry=np.zeros((self.size,2),np.float32)
        self.send=np.zeros_like(self.dry)
        self.air=np.zeros_like(self.dry)
        self.acc=np.zeros(self.size,np.float32)
        self.directory=Path(root)
        self.counts={}
        self.rng=np.random.default_rng(190621)
        self.map=np.genfromtxt('music/pulse.csv',delimiter=',',names=True)
        self.notes=[]
        for r in csv.DictReader(open(self.directory/'events.csv')):
            if float(r['time'])<duration+1:
                self.notes.append({k:v if k=='kind' else float(v) for k,v in r.items()})
    def sec(self,b):return float(np.interp(b,self.map['count'],self.map['seconds']))
    def rand(self,a=0,b=1):return self.rng.uniform(a,b)
    def noise(self,t,lo,hi,n=2):
        x=filt(self.rng.standard_normal(len(t)),lo,hi,n)
        return x/max(rms(x),.00001)
    def drift(self,t,hz):
        l=max(4,int(t[-1]*hz)+1)
        return np.interp(t,np.linspace(0,t[-1],l),self.rng.normal(size=l))
    def sample(self,at,x,level,pan,send=.29,to_air=False):
        if at>self.duration or at+len(x)/FS<=0 or level<=1e-6:return
        y=x*level
        if len(y)>100:
            length=min(268,max(6,len(y)//10))
            y[-length:]*=ramp(np.linspace(1,0,length))
        if isinstance(pan,tuple):
            pan=np.linspace(*pan,len(x))
        p=.82*np.clip(pan,-1,1)
        for i,s in enumerate([-1,1]):
            channel=y*np.sqrt(1+s*p)
            shift=0 if isinstance(p,np.ndarray) else -.00026*p*s
            place((self.air if to_air else self.dry)[:,i],channel,at+shift)
            if send>.001:place(self.send[:,i],channel*send,at+shift)
    def cue(self,at,size,width=.25):
        if at>self.duration:return
        t=time(.08+width*2.45)-.08
        y=env(np.maximum(0,t),width*.59,.00036)*ramp((t+.079)/.08)
        y[t<=.005]=ramp((t[t<=.005]+.079)/.078)
        place(self.acc,y*size,at-.08)
    def zip(self,at,d,level,pan,scale=1,howl=.09):
        # A short pass by the listener. The skin friction arrives a few
        # milliseconds before the turbulent wake, with an audible pitch bend.
        t=time(d)
        q=t/d
        peak=self.rand(.44,.68)
        stretch=(q-peak)
        a=np.exp(-np.abs(stretch*5.8)**1.67)*swell(q,.49)
        b=np.exp(-np.abs((stretch-.107)*3.6)**1.91)*swell(q,.87)
        lp=scale*self.rand(.82,1.16)
        sweep=fm(t,lp*428,lp*49,d*.37)
        wind=self.noise(t,77*lp,393*lp)
        lash=self.noise(t,790*lp,4160*lp)
        hiss=self.noise(t,2440,13000)
        drag=self.noise(t,265*lp,1250*lp)
        s=(a*(.151*drag+.068*lash+.046*hiss+.28*wind)+b*(.19*wind+.042*drag))
        s+=howl*sweep*b+.018*slide(t,1440*lp,313*lp)*a
        s*=1+.12*self.drift(t,65)
        self.sample(at-d*peak,s,level,pan,.31)
    def fabric(self,at,level,pan,speed=1.):
        t=time(.217/speed);q=t*speed
        rough=self.noise(t,440,1610)
        rustle=self.noise(t,1700,6800)
        fine=self.noise(t,5071,13024)
        pulse=env(q,.043,.003)+.64*env(np.maximum(0,q-.041),.042,.0017)
        self.sample(at,(.22*rough+.14*rustle+.106*fine)*pulse*(.77+.35*self.drift(t,166)),level,pan,.17)
    def thud(self,at,level,pan,weight=1.,base=None):
        t=time(.47*weight)
        f0=self.rand(141,249) if base is None else base*2.42
        f1=self.rand(52,77) if base is None else base
        body=fm(t,f0,f1,.018*weight)
        second=fm(t,2.112*f0,1.72*f1,.029*weight)
        grit=self.noise(t,61,319)
        s=sat((body+.4*second+.51*grit)*1.64)
        self.sample(at,s*env(t,.063*weight,.0012),level,pan,.26)
    def sub(self,at,level,pan,weight=1.):
        # A short pressure impulse and the pitch of the air cavity behind it.
        t=time(1.2*weight)
        q=t/weight
        f=self.rand(33,48)
        hit=fm(t,f*3.43,f,.034*weight)
        roll=self.noise(t,24,91)
        flutter=self.noise(t,79,164)
        sub=.62*hit+.46*sat(roll)+.19*sat(flutter)
        sub+=.19*fm(t,f*6.737,f*1.682,.053*weight)
        self.sample(at,sub*env(q,.188,.0033),level,pan*.32,.18)
    def pop(self,at,level,pan,h=1):
        t=time(.082*h)
        seed=self.rand(247,689)
        attack=.47*fm(t,2028.,426.,.0044)+.52*fm(t,seed*3.31,seed,.0021)
        papery=self.noise(t,633,4630)
        tear=self.noise(t,3522,12500)
        s=env(t,.011*h,.00017)*sat(.68*papery+.46*tear+attack)+env(t,.018*h,.00011)*papery*.13
        self.sample(at,s,level,pan,.45)
    def slap(self,at,level,pan,hard=1.):
        t=time(.205*hard)
        puff=self.noise(t,self.rand(128,300),self.rand(534,1390))
        spike=self.noise(t,810,9744)
        knuckle=sat((.61*spike+.83*puff+.61*fm(t,1231,91,.0056))*1.56)
        s=.94*knuckle*env(t,.016*hard,.0003)
        s+=.41*puff*env(t,.043*hard,.00078)
        self.sample(at,s,level,pan,.24)
        self.pop(at+self.rand(.005,.017),level*.68,pan+self.rand(-.23,.23),hard*.66)
        self.fabric(at+.009,level*.52,pan)
    def rumble(self,at,level,pan,weight=1):
        t=time(1.86*weight)
        pressure=self.noise(t,26,129)
        air=self.noise(t,118,458)
        fizz=self.noise(t,564,2879)
        s=sat((.87*pressure+.34*air+.096*fizz)*(1+.22*self.drift(t,21)))
        rev=env(t,.326*weight,.0137)
        self.sample(at,s*rev,level,pan,.53)
    def splinter(self,at,level,pan,size=1):
        n=int(11+21*size)
        for i in range(n):
            d=self.rand(.013,.104)*size
            t=time(d)
            p=pan+self.rand(-.57,.57)
            k=self.rand()
            delay=.007+size*.42*(k**2.)
            f=self.rand(484,4307)
            r=fm(t,f*1.066,f,.011)
            click=sat(self.rng.normal(size=len(t))*.84+.87*r)*env(t,.003,.00022)
            grit=.31*tone(t,1.482*f)*env(t,d*.29,.0013)+.49*r*env(t,d*.32,.0002)
            if i%2==0:grit+=.22*tone(t,2.79*f)*env(t,d*.44,.002)
            self.sample(at+delay,click+.51*grit,level*self.rand(.08,.77)*(1-k*.76),p,.67)
    def water(self,at,d,level,pan,deep=False,drops=1):
        # Broadband slap with a cloud of chirping resonators. The individual
        # oscillators model trapped air changing radius as it rises.
        t=time(d)
        q=t/d
        wind=self.noise(t,95,555)
        grains=self.noise(t,437,2439)
        high=self.noise(t,2400,10411)
        bubble=self.drift(t,108)
        f=env(q,.242,.0073)
        base=.81*wind*env(q,.144,.0085)+(.66*grains+.46*high)*f*(1+.28*bubble)
        base+=.16*high*env(q,.4,.041)
        self.sample(at,base,level*.51,pan,.35)
        stack=np.zeros_like(t)
        for i in range(int((80 if deep else 222)*drops)):
            delay=self.rand()**1.44
            f=(self.rand(132,1137) if deep else self.rand(366,5427))
            k=self.rand(.16,.61)*(1.1-delay*.87)
            size=.007+self.rand(.013,.083)*(300/f)**.57
            if deep:size*=1.71
            x=time(size)
            y=slide(x,f,f*self.rand(1.14,1.62))*env(x,.173*size,.0009)
            place(stack,y*k,d*.951*delay)
        self.sample(at,stack,level*.73,pan,.56)
        if drops<=.31:return
        for j in range(int(6*drops)):
            k=self.rand(.213,1.23)
            self.pop(at+k*d*.76,level*.157*(1.57-k),float(np.interp(k,[0.,1.],pan)) + self.rand(-.5,.5) if isinstance(pan,tuple) else pan+self.rand(-.5,.5),.613)
    def fire(self,at,d,level,pan,rising=False):
        t=time(d);q=t/d
        w=self.noise(t,42,228)
        mid=self.noise(t,170,814)
        high=self.noise(t,3600,11542)
        flame=self.noise(t,810,3159)
        f=env(q,.29,.029) if not rising else swell(q**1.6,1.35)
        flicker=self.drift(t,27)*.32+self.drift(t,87)*.11
        air=.45*sat(.84*w+.26*mid)+.083*mid+.043*flame+.027*high
        s=f*air*(1.0+flicker)
        self.sample(at,s,level,pan,.387)
        crackle=np.zeros_like(t)
        for i in range(int(32*d+6)):
            delay=self.rand()
            duration=self.rand(.002,.042)
            x=time(duration)
            snap=self.rng.normal(size=len(x))*.47+fm(x,self.rand(3190,7450),self.rand(633,1660),.00176)*.61
            place(crackle,snap*env(x,.216*duration,.00016)*self.rand(.074,.6),d*delay)
        self.sample(at,crackle*f,level*.81,pan,.61)
    def glass(self,at,d,level,pan,hz=1320,metal=False):
        t=time(d)
        s=t*0.
        for i,f in enumerate([1,1.0031,1.478,2.624,3.427,4.133,6.475] if metal else [1,1.0054,1.507,2.013,2.71,3.954]):
            if f*hz>13700:continue
            a=self.rand(.87,1.26)
            ring=tone(t,hz*f,self.rand()*TAU)*env(t,d*.247*a/(f**.623),.00063)
            s+=ring*(.61 if i==0 else .42/a)/f
        self.sample(at,s,level,pan,.86)
        self.pop(at,level*1.5,pan,.39)
    def charge(self,at,d,level,pan,side):
        t=time(d);q=t/d
        pitch=self.rand(.88,1.11)
        f=42+q**2*72
        if side<0:f*=1.48
        hum=osc(f*pitch)+.51*osc(f*pitch*2.013)
        v=self.noise(t,121,717)
        hiss=self.noise(t,1609,7320)
        attack=(.48*hum+.21*v+.09*hiss)*swell(q**2.33,.701)
        self.sample(at-d,attack,level,pan,.36)
        for i in range(2):
            self.zip(at-self.rand(.003,.029),.297*d,level*.44,pan,self.rand(.7,1.2))
    def static(self,at,d,level,pan):
        # Spacing and duty cycle vary across a discharge.
        t=time(d)
        points=np.arange(0,d,.036)
        field=np.zeros_like(t)
        for ti in points:
            gap=self.rand(.004,.061)
            x=time(gap)
            shiver=self.rand(43,372)
            freq=self.rand(421,1249)
            switch=np.pi*np.tanh(np.sin(TAU*x*shiver)*8)
            chirp=np.sin(TAU*x*freq+switch*3.415+np.sin(TAU*x*822)*2.17)
            tail=chirp*env(x,.22*gap,.00014)
            place(field,tail*self.rand(.17,1),ti+self.rand(0,.008))
        self.sample(at,field*env(t,d*.482,.0003),level,pan,.37)
    def foot(self,at,level,pan,w=1,wet=True):
        self.thud(at,level*.93,pan,.51*w,base=self.rand(77,116))
        self.slap(at,level*.68,pan,.56*w)
        self.fabric(at-.058,level*.28,pan,1.34)
        if wet:
            self.water(at+.005,.432*w,level*.571,pan,drops=.57)
        else:
            self.splinter(at+.003,level*.25,pan,.58*w)
    def impatience(self,at,d,level,pan,side,breath=False):
        # Unvoiced inhale / exhale. A small low-frequency rasp, then a
        # glottal pulse train through moving resonances, no spoken words.
        t=time(d);q=t/d
        factor=(1.23 if side<0 else 1)*self.rand(.936,1.073)
        pitch=(1.35 if side<0 else .92)*self.rand(121.,155.)
        pitch*=1.27+.29*np.sin(PI*(q+.086))-.57*q+.033*self.drift(t,113)
        z=np.cumsum(pitch)/FS
        saw=(z%1)
        wave=np.where(saw<.36,np.sin(saw*PI/.36),-.75*np.sin((saw-.36)*PI/.53)*(saw<.89))
        breathiness=self.noise(t,140,7310)
        voiced=ramp(q/.109)*ramp((.72-q)/.44)*(.92+self.drift(t,156)*.16)
        glottis=wave*voiced+.22*breathiness
        if breath:glottis=.34*breathiness
        resonant=0.
        for f,r,volume in ((647,4.2,.487),(1219,5.3,.38),(2520,7.5,.19),(3760,9.4,.128)):
            b,a=sig.iirpeak(f*factor,r,fs=FS)
            resonant+=sig.lfilter(b,a,glottis)*volume
        rasp=filt(glottis,116,2800)
        projection=.67*resonant+.04*rasp+.013*breathiness
        envelope=swell(q**(.87 if breath else .64),1.97)
        self.sample(at,projection*envelope*(.9+.13*self.drift(t,60))/max(.012,rms(projection)),level,pan,.23)
    def events(self):
        for i,n in enumerate(self.notes):
            at=n['time'];s=int(n['color']);k=n['kind']
            self.counts[k]=self.counts.get(k,0)+1
            pan=n['pan']*.85;w=n['power']
            dist=np.clip(1.14-.026*n['depth'],.66,1.089)
            level=w*dist
            self.rng=np.random.default_rng(6413+i*209)
            if k in ('hit','break','crack'):
                self.contact(n,pan,w)
            elif k=='step':
                self.step(n,pan,level)
            elif k=='air':
                if s<0 and w>.6:self.shear(at,.107*level,pan,.347*w+.148,1.07)
                elif w>.45:self.zip(at,.35*w+.14,.228*level,pan,.853)
                self.fabric(at-.035,.162*level,pan)
            elif k=='turn':
                v=self.rand(-.45,.63)
                if w>.82:self.shear(at,.146*level,(pan-v,pan+v),.621*w,.721,-1 if s>0 else 1)
                elif w>.58:self.zip(at,.57*w,.324*level,(pan-v,pan+v),self.rand(.53,1.13),.137)
                else:self.pull(at-.064,.077*level,(pan-v,pan+v),1.18)
                self.fabric(at-.021,.27*level,pan)
                if w>.77:self.pull(at+.047,.067*level,pan,self.rand(1.041,1.623))
            elif k in ('cast','call'):
                self.conjure(n,pan,level)
            elif k=='thrum':
                self.charge(at,.412+.41*w,.196*level,pan,s)
                self.sub(at,.37*level,pan,1.11*w)
                self.slap(at,.23*level,pan,.81)
                if s>0:self.fire(at,.89,.217*level,pan)
            elif k=='bell':
                self.glass(at,3.61,.079*level,pan,622.25,True)
                self.thud(at,.48*level,pan,1.31)
                self.rumble(at,.193*level,pan,1.78)
                self.sub(at,.316*level,pan,1.25)
            elif k in ('chime','ring'):
                hz=(1864.66 if s>0 else 2489.02)*(1 if k=='chime' else .5)
                self.glass(at,1.42,level*.079,pan,hz)
                self.zip(at,.297,.218*level,pan,1.43,.103)
                if k=='ring':
                    self.charge(at,.51,.116*level,pan,s)
                    self.splinter(at,.163*level,pan,.79)
            elif k=='surf':
                self.zip(at,.637,.25*level,pan,.548)
                self.rumble(at,.155*level,pan,1.58)
                self.water(at,1.37,.31*level,pan,drops=1.65)
                self.cue(at,.43*level,.227)
            elif k=='dive' and n['realm']==5:
                self.shear(at-.043,.154*level,(.731,-.49),.586,.396)
                self.sub(at,.271*level,pan,1.17)
                self.pull(at-.071,.077*level,pan,.479)
            elif k=='dive':
                self.sub(at,.438*level,pan,1.69)
                self.water(at-.053,1.388,.36*level,pan,True,1.61)
                self.slap(at,.431*level,pan,1.4)
            elif k=='wing':
                self.wing(n,pan,level)
            elif k=='tail' and n['beat']<500:
                self.rumble(at,.211*level,pan,1.2)
                self.zip(at+.23,.797,.473*level,pan,.6)
    def travel(self):
        self.rng=np.random.default_rng(4712)
        for j in csv.DictReader(open(self.directory/'flights.csv')):
            start=float(j['start']);finish=float(j['stop'])
            if start>self.duration:continue
            q=float(j['color']);w=float(j['power'])
            span=finish-start
            pan0=float(j['pan0']);pan1=float(j['pan1'])
            p=(pan0*.67-q*.22,pan1*.67+q*.22)
            speed=float(j['distance'])/max(span,.1)
            h=self.rand(.911,1.113)*(1.36 if q<0 else .73)
            d=span*self.rand(.91,1.23)
            if speed>14.:
                self.shear(start+span*.52,w*.154,p,d,h)
            elif q<0:
                self.shear(start+span*.57,.141*w,p,d,h,1)
            else:
                self.zip(start+.49*span,d,w*.287,p,h,.273)
            if q>0:
                self.fire(start,span*1.06,w*.281,p)
                self.charcoal(start+.18*span,span*.764,w*.089,p)
            else:
                t=time(span)
                flute=fm(t,self.rand(893,1278),405.,span*.64)
                hiss=self.noise(t,1519,5700)
                self.sample(start,swell(t/span,2)*(.033*flute+.022*hiss),w,p,.46)
                if speed>11:self.boil(finish-.122,.122,w*.097,pan1,True)
    def foley(self):
        self.rng=np.random.default_rng(382)
        m=np.genfromtxt(self.directory/'foley.csv',delimiter=',',names=True)
        for side in (-1,1):
            body=m[(m['color']==side)&(m['sec']<self.duration+.64)]
            if len(body)<5:continue
            ts=body['sec']
            fps=1/np.median(np.diff(ts))
            self.rng=np.random.default_rng(382+side)
            v,p,close=self.bodywork(body,side)
            self.rng=np.random.default_rng(15433+side)
            for i in range(0,self.size,FS*6):
                l=min(self.size-i,6*FS)
                if not l:break
                t=np.arange(l)/FS
                def sample_frames(signal):return np.interp(t+i/FS,ts,signal)
                cloth=sample_frames((.003+.009*np.minimum(.31*v+body['wind']*.27,1.4))*close)
                wet=sample_frames((body['realm']==3)*1.)
                velocity=sample_frames(np.minimum(v*.156,1.7))
                breath=sample_frames(close*body['charge']**2)
                air=self.noise(t,152,739)
                hiss=self.noise(t,899,7431)
                rasp=self.noise(t,47,293)
                s=cloth*(.39*air+.24*hiss+.39*rasp)+velocity*.008*air
                if side==1:s+=(.9*rasp+.14*hiss)*breath*.022
                else:s+=(.66*air+.4*hiss)*breath*.016
                s*=(.93+.23*self.drift(t,53))*(1-.46*wet)
                s[:min(l,197)]*=ramp(np.linspace(0,1,min(l,197)))
                self.sample(i/FS,s,1,sample_frames(p),0,True)
    def design(self):
        self.rng=np.random.default_rng(11779)
        # A few sustained gestures have independent onsets and releases.
        sec=self.sec
        for b,side,d,v in [(1.68,1,.308,.026),(5.93,-1,.24,.024),(27.1,1,.254,.037),(30.61,1,.419,.049),
                           (42.91,1,.216,.026),(96.76,-1,.29,.031),(98.64,1,.22,.04),(102.43,-1,.318,.023)]:
            self.impatience(sec(b),d,v,side*-.31,side,True)
        for b,p,d in [(8.73,.23,1.011),(23.91,-.43,.82),(32.69,-.53,1.07),(36.48,-.58,1.18),(72.55,-.43,1.04),(124.86,-.12,1.441)]:
            self.fire(sec(b),d,.214,p,True)
        for b,d,p in [(12.53,1.047,-.19),(20.36,1.26,.22),(29,.883,0),(76.83,.854,.4),(81.23,1.1,.23),(145.96,.93,.4),(152,3.2,.37),(162,.91,.22)]:
            self.water(sec(b),d,.161,p,False,1.78)
        # The concert stops on the held chord. Let a last splash fall
        # into the space and build the pressure back up from silence.
        self.impatience(sec(29.77),.364,.058,-.29,1,True)
        self.thud(sec(31.91),.319,-.23,.831)
        self.fabric(sec(31.81),.184,-.23,1.21)
        self.charge(sec(32.41),.399,.124,-.21,1)
        self.static(sec(45.02),.311,.17,.12)
        self.rumble(sec(151.7),.176,.32,2.67)
        self.water(sec(155),2.883,.183,-.48,False,2.38)
        self.fire(sec(159),1.371,.17,-.48,True)
        self.static(sec(163),1.034,.171,.38)
        self.water(sec(165.1),1.841,.25,.03,True,2.77)
        self.courtyard()
        if self.duration<sec(167.37):return
        self.below()
        if self.duration>sec(234):self.above()
        if self.duration>sec(264):self.belfry()
        if self.duration>sec(312.5):self.rend()
        if self.duration>sec(343):self.corona()
    def below(self):
        # Rhythmic bubbles and pressure releases. Hits retain their crisp leading
        # edge through a parallel return above the muffled underwater mix.
        sec=self.sec
        for b,p in [(170.81,.31),(173.26,-.27),(177.21,.44),(179.4,.14),(181.1,-.41),(184.9,-.38),(186.7,.25)]:
            self.water(sec(b)-.057,.563,.149,p,True,.63)
        for b in [179.5,181,185,187,189,191]:
            self.zip(sec(b),.79,.218,(-.62,.66) if b%3 else (.5,-.59),.43,.182)
        for b,sign in [(191,1),(191.5,-1),(193,1)]:
            t=time(.81)
            # Harmonic resonances pass from distant and rounded to close and crisp.
            f=round(523.25*(1 if sign>0 else 1.5))
            q=t/t[-1]
            v=osc(f*(1+.419*q+.091*np.sin(TAU*q)))+.43*osc((f*2.63)*(1+q*.17))
            v+=.47*self.noise(t,288,1440)
            self.sample(sec(b),v*swell(q,.93),.041,(.59,-.58*sign),.61)
        self.rumble(sec(199),.099,.07,1.45)
        for e,b in enumerate([178.23,179.5,181.2,183,185.24,188.5,190.21]):
            p=(-1)**e*.48
            for _ in range(11):
                f=self.rand(411,1998)
                dt=self.rand(0,.429)
                a=time(self.rand(.063,.134))
                bubble=slide(a,f,f*1.88)*env(a,.016,.001)
                self.sample(sec(b)+dt,bubble,self.rand(.038,.092),p+self.rand(-.24,.24),.51)
        for b,j in [(207,1),(209,-1),(212,1),(214,-1),(215,1),(216.4,-1)]:
            self.water(sec(b),.771,.094,.41*j,True,.72)
        self.fabric(sec(206.48),.25,.31,.62)
        self.thud(sec(206.51),.216,.12,.49,89)
        self.rumble(sec(207.21),.17,.23,1.88)
        self.charge(sec(208.77),.51,.151,-.31,-1)
        self.zip(sec(209.97),.976,.31,(.74,-.69),.56,.173)
        self.sub(sec(210),.412,.06,1.29)
        self.splinter(sec(212.985),.187,-.32,2.23)
        self.thud(sec(213),.26,-.19,1.18,57)
        self.glass(sec(213.036),.84,.14,-.34,311.,True)
        for i in range(8):
            b=223.74+.71*i
            self.zip(sec(b),.65,.178,(.7,-.7) if i%2 else (-.69,.71),.49+.043*i,.121)
            self.water(sec(b),.542,.082,(-1)**i*.34,True,.48)
        self.water(sec(228.45),1.16,.181,.26,True,1.49)
        self.charge(sec(231.14),.68,.19,0,1)
        t=time(sec(235)-sec(231.02));q=t/t[-1]
        rush=1.096*self.noise(t,61,186)+.6*self.noise(t,261,631)+.287*self.noise(t,890,5660)
        swell1=osc(46+175*q*q)+.36*osc(82+169*q*q)
        self.sample(sec(231.02),(.81*rush+.66*swell1)*(q**2)*ramp((1-q)*11),.166,(-.37,.47),.36)
        self.water(sec(233),.918,.176,.19,True,1.62)
    def above(self):
        sec=self.sec
        self.rng=np.random.default_rng(31153)
        # Breaking through the surface opens into a broad stereo flow. Two
        # individual throws of spray follow the diverging plumes.
        for side in (-1,1):
            p=side*.49
            self.water(sec(235)+self.rand(-.018,.017),.716,.279,p,False,1.4)
            self.zip(sec(235.49),.834,.372,(.093*side,.74*side),.508,.135)
        self.fire(sec(235.47),.413,.238,-.53)
        self.impatience(sec(238.96),.342,.063,-.19,1,True)
        self.fabric(sec(241.09),.337,.17,.831)
        self.rumble(sec(245.61),.097,0,1.38)
        self.impatience(sec(247.83),.177,.034,-.23,1,True)
        self.zip(sec(251.442),.831,.255,(.12,.8),.595,.117)
        self.zip(sec(251.42),.916,.235,(.13,-.8),.788,.131)
        # Palms of basalt answer with a dusty crunch. The inverted run
        # answers sixteen beats later in ice, with a bright pitched click.
        for i in range(6):
            at=sec(236.5+.5*i)
            self.thud(at+.012,.218,-.07,.811,134.+i*4.)
            self.splinter(at+.06,.114,-.429,.55)
            self.fire(at+.024,.197,.137,-.19)
            at=sec(252.5+.5*i)
            p=-.4+.093*i
            self.glass(at+.008,.437,.089,p,1321.-i*72)
            self.splinter(at+.039,.147,.31,.49)
        self.charge(sec(257.96),.372,.151,-.127,1)
        self.impatience(sec(258.78),.261,.086,-.23,1)
        self.sub(sec(259.18),.253,-.03,1.583)
        self.zip(sec(260.26),.87,.321,(-.24,.6),.84,.236)
        self.cascade(261,262,263.87)
    def cascade(self,first,second,returning):
        # One impact, a fracture front, then the outer frame lets go.
        a=self.sec(first);b=self.sec(second);c=self.sec(returning)
        self.glass(a+.026,1.567,.157,.17,880)
        self.glass(a+.003,1.135,.124,.38,1522)
        self.splinter(a,.33,.016,.97)
        self.splinter(b-.033,.261,-.21,1.79)
        self.glass(b+.019,1.874,.131,-.26,172.72,True)
        self.thud(b+.045,.437,.15,1.51,92)
        self.fabric(b+.057,.243,.26,.41)
        for i in range(69):
            u=self.rand()
            delta=(c-a)*u**1.67
            pan=self.rand(-.831,.811)
            freq=self.rand(1401,4988)
            dur=self.rand(.058,.31)
            t=time(dur)
            bend=self.rand(-.113,.13)*freq
            ping=slide(t,freq,freq+bend)+.47*slide(t,freq*1.724,(freq+bend)*1.724)
            self.sample(a+delta,ping*env(t,dur*.24,.00019),self.rand(.011,.057)*(1-.36*u),pan,.77)
        # The rim delays the release. Each big piece makes a few successively
        # weaker, shorter clinks. Their pan positions move with the debris.
        for start,volume in [(a+.026,1.0),(b+.068,.682)]:
            for i in range(32):
                side=(-1)**i
                offset=.58*self.rand()**1.79
                hz=self.rand(937,3108)
                first=self.rand(.238,.594)
                for k in range(self.rng.integers(2,6)):
                    dt=self.rand(.023,.081)
                    t=time(.5*first)
                    h=hz*self.rand(.956,1.064)
                    y=tone(t,h)*env(t,.048,.00024)
                    y+=.484*tone(t,h*2.183)*env(t,.031,.00029)
                    y+=.331*tone(t,h*2.918)*env(t,.016,.000172)
                    y+=.199*tone(t,h*4.131)*env(t,.019,.00019)
                    y+=self.rng.normal(size=len(t))*.724*env(t,.001821,.000052)
                    p=side*(.267+.746*offset)
                    self.sample(start+offset,y,.144*volume*(.651**k)*(.984-offset*.73),p,.428)
                    offset+=dt
        # Each pitched after-ring collapses towards the lifted wrist.
        for j in [-1,1]:
            t=time(.573);q=t/t[-1]
            ring=osc(2140+260*j-897*q**2)+.63*osc(1190-531*q**2)
            self.sample(c-.573,ring*q**1.5*ramp((1-q)*8),.021,(j*.719,.06),.53)
            self.zip(c-.077,.667,.127,(j*.71,.11),1.31,.149)
    def taiko(self,at,force,pan,radius,heavy=False):
        # The first few modal ratios for a struck circular membrane.
        # The off-axis hits excite modes with a node at the centre.
        length=2.146 if heavy else .864
        t=time(length)
        root=61.735 if heavy else 82.41
        f0=root*(1+self.rand(-.016,.016)+.028*radius)
        energy=(.84 if heavy else .39)*force/(.94+force*.21)
        wall=fm(t,f0*.718,f0*.658,.03)*env(t,.283 if heavy else .113,.006)
        s=.354*wall
        for j,(ratio,gain,life) in enumerate([(1,.827,.417),(1.594,.509,.327),(2.135,.296,.212),
                                             (2.296,.287,.176),(2.653,.174,.171),(2.918,.131,.14),
                                             (3.155,.119,.127),(3.496,.077,.091),(3.599,.099,.066)]):
            amp=gain*((1.-.35*radius) if j in (0,3) else (.197+.89*radius))
            hz=f0*ratio
            # Pitch falls with the energy stored in the skin.
            carrier=fm(t,hz*(1.17+.118*force),hz,.021 if heavy else .014)
            s+=amp*carrier*env(t,life*(1.19 if heavy else .437),.0017+.0006*j)
        s=1.07*sat(s*1.34)
        dry=.33*self.noise(t,785,3710)*env(t,.012)
        dry+=.19*self.noise(t,152,413)*env(t,.035)
        s+=dry+.12*fm(t,380,121,.007)*env(t,.047)
        self.sample(at,s,.49*energy,pan,.49)
        if heavy:
            self.sample(at+.044,wall,.114*energy,-pan,.86)
            self.fabric(at+.056,.121*force,pan,.591)
        self.cue(at,.46*force,.231 if heavy else .104)
    def skitter(self,at,d,level,pan):
        t=time(d)
        hard=self.noise(t,288,1601)
        scratch=self.noise(t,2040,9732)
        scrape=self.noise(t,93,351)
        grit=np.maximum(.0,.47+.16*self.drift(t,127)+.13*self.drift(t,29))
        sound=(.44*hard+.197*scratch+.51*scrape)*grit
        self.sample(at,sound*swell(t/d,.54)*(1-.81*t/d),level,pan,.17)
    def belfry(self):
        sec=self.sec
        self.rng=np.random.default_rng(105386)
        for j in range(3):
            at=sec(264.5+j)
            p=(-.48,.39,.54)[j]
            self.glass(at,.841,.113,p,(1318.5,1661.,1975.5)[j])
            self.water(at+.041,.399,.121,p,False,.69)
            self.zip(at+.019,.39,.185,(.04,p),1.47,.111)
            self.splinter(sec(268+j)+.016,.204,p,.52)
        # Passage through the bells. The moving air recedes as the first palm lands.
        self.rumble(sec(271.811),.103,.29,1.57)
        self.zip(sec(273.284),1.64,.196,(.49,-.325),.601,.149)
        self.fabric(sec(273.84),.151,-.423,.868)
        self.glass(sec(274.01),2.43,.061,-.641,415.3,True)
        self.glass(sec(275.59),2.66,.068,.547,329.6,True)
        for q in self.notes:
            if q['realm']!=4 or q['beat']>=334.49:continue
            heavy=q['kind'] in ('crack','break') and q['y']<.86
            if not heavy and q['kind']!='step':continue
            radius=min(.995,math.hypot(q['x'],q['z'])/7.35)
            force=q['power']*(1 if heavy else .83)
            self.taiko(q['time']+.001,force,q['pan']*.74,radius,heavy)
        self.skitter(sec(282.059),.34,.21,(-.54,.409))
        self.impatience(sec(283.207),.133,.047,.19,-1)
        self.impatience(sec(286.795),.176,.073,.17,-1)
        self.static(sec(287.19),1.19,.099,(.53,-.53))
        for j in range(3):
            # The sound of the leading edge grows out of a short grind. High
            # tension ping at full extension, then a cloud of falling chips.
            at=sec(288.5+j)
            p=.369-.219*j
            self.rumble(at,.127,p,.961)
            self.splinter(at,.296,p,.983+j*.151)
            self.slap(at,.217,p,.971)
            self.skitter(at-.027,.297,.191,p)
            self.glass(at+.096,.961,.15,p,988.+j*167)
            self.glass(at+.154,.453,.098,p*.79,1975.5+j*294)
            self.charge(at+.031,.256,.091,p,-1)
            strike=sec(292+j)
            self.glass(strike,.429,.148,.07,1319.+231*j)
            self.splinter(strike+.015,.362,-.07,1.313-.281*j)
            self.splinter(strike+.056,.216,.46,.677)
            for i in range(24):
                p0=self.rand(-.74,.74)
                t=strike+self.rand(.011,.493)
                size=self.rand(.13,.95)
                amp=self.rand(.043,.161)*size
                self.glass(t,.047+.31*size,amp,p0,self.rand(1162.,2986.))
                if i%4==0:self.pop(t,.62*amp,p0,.329)
        self.impatience(sec(290.82),.31,.086,-.29,1)
        self.fire(sec(291.37),1.511,.262,(-.31,.13),True)
        self.static(sec(294.983),.669,.149,.017)
        self.charge(sec(295.627),.631,.117,.014,0)
        for side in (-1,1):
            p=-side*.59
            self.zip(sec(297.196),.46,.236,(0,p),.878)
            self.skitter(sec(297.711 if side<0 else 297.978),.473,.19,(p*.63,p))
            self.fabric(sec(298.087),.13,p,.614)
        # Four harmonics above the same low B. Bright leading notes follow
        # the two cuffs and their overtones sound together above the drum.
        for b,f0,p in [(299.5,987.8,-.29),(301.,1480.,.217),(302.48,740.,-.23),(304.,987.8,.28)]:
            self.glass(sec(b),1.33,.066,p,f0)
            self.glass(sec(b)+.057,.924,.044,p,f0*2.01)
        for j in range(2):
            p=.63 if j else -.63
            self.impatience(sec(300.353+j*1.5),.271,.022,p*.54,1-2*j,True)
            self.zip(sec(305.016+.24*j),.814,.132,(p,-p),1.027,.081)
        self.glass(sec(305.43),1.266,.056,.023,1479.99)
        self.impatience(sec(306.787),.352,.026,-.198,1,True)
        self.impatience(sec(308.714),.317,.021,.276,-1,True)
        self.fabric(sec(310.708),.147,-.282,.671)
        self.skitter(sec(311.48),.238,.131,-.23)
    def rend(self):
        self.rng=np.random.default_rng(93773)
        sec=self.sec
        self.fabric(sec(313.407),.157,.11,.91)
        self.fire(sec(314.32),.61,.129,-.32,True)
        self.impatience(sec(314.827),.217,.041,-.26,1)
        self.impatience(sec(318.174),.173,.056,.29,-1)
        self.zip(sec(318.96),.574,.148,(.39,-.21),1.288,.08)
        self.static(sec(319.21),.557,.125,(.41,-.33))
        self.zip(sec(322.239),.812,.179,(.41,-.27),.739,.114)
        self.impatience(sec(323.258),.232,.055,-.23,1)
        self.impatience(sec(324.011),.204,.051,.26,-1)
        self.fabric(sec(325.947),.184,.314,.761)
        self.glass(sec(326.517),1.297,.091,.193,1318.5)
        self.charge(sec(326.87),.461,.087,.052,0)
        # Follow the orbit under both sides of the cartwheel.
        for j in range(2):
            b=327.35+2*j
            p=.54*(1-2*j)
            self.zip(sec(b),.714,.247,(-p,p),.88,.161)
            self.skitter(sec(b+1.156),.334,.142,(p*.4,.53*p))
            self.zip(sec(b+1.36),.379,.216,(p,-p),.679,.192)
            self.rumble(sec(b+1.138),.186,p*.55,1.113)
        self.fabric(sec(332.66),.239,.274,.729)
        self.impatience(sec(333.528),.363,.059,.33,-1)
        self.taiko(sec(334.5),1.159,.01,.114,True)
        # First a low, widening membrane mode. The hide then gives way in
        # nineteen uneven rips. The timing follows the curling strips.
        at=sec(335)
        t=time(.278)
        suction=swell((t/t[-1])**2,.76)
        s=(fm(t,218,38,.123)+.293*self.noise(t,116,366)+.118*self.noise(t,1160,5623))*suction
        self.sample(at-.275,s,.26,.016,.28)
        self.rumble(at,.39,.04,1.669)
        self.sub(at,.61,.013,1.326)
        self.slap(at,.543,.142,1.876)
        self.static(at-.018,.57,.194,.14)
        for j in range(19):
            p=.87*math.sin(TAU*j/19.)
            length=self.rand(.127,.418)
            t=time(length)
            delay=self.rand(.0,.043)
            tear=self.noise(t,331,1549)+.489*self.noise(t,2210,9980)
            pulse=.513+.487*tone(t,self.rand(83,117),self.rand(0,TAU))
            crackle=sat(self.drift(t,259)*pulse)
            flap=self.noise(t,96,334)
            sound=tear*crackle*env(t,length*.49,.003)+.713*flap*swell(t/length,.69)
            self.sample(at+delay,sound,.103,(p*.16,p),.44)
            self.pop(at+delay*self.rand(1,6),.174,p,self.rand(1.26,1.68))
        self.cue(at,1.446,.292)
        self.glass(at+.067,2.188,.114,-.281,246.941,True)
        self.glass(at+.379,2.62,.098,.418,493.883,True)
        self.zip(sec(336.59),1.79,.297,(-.41,.46),.414,.17)
        self.impatience(sec(337.814),.201,.058,-.33,1)
        self.static(sec(338.51),.246,.124,.074)
        self.fire(sec(339.066),.547,.174,(-.471,.079))
        self.zip(sec(341.45),.371,.249,(.318,-.144),.743,.149)
        self.glass(sec(341.75),1.418,.127,-.28,659.255)
        self.sub(sec(342.137),.353,.033,1.273)
    def environment(self):
        sec=self.sec
        self.rng=np.random.default_rng(482213)
        for k in range(0,self.size,8*FS):
            n=min(self.size-k,8*FS)
            t=np.arange(n)/FS
            f=np.clip(np.minimum((n/FS-t),t)/.028,0,1)
            for c in [0,1]:
                low=self.noise(t,39,166)
                leaves=self.noise(t,229,1065)
                edge=self.noise(t,1106,6712)
                self.air[k:k+n,c]+=(.007*low+.0034*leaves+.0016*edge)*f*(1+.327*self.drift(t,2.59))
        # Space under the surface
        length=max(0,min(self.duration,sec(235.1))-sec(167.46))
        if length:
            t=time(length)
            for i in range(63):
                at=self.rand(0,length)
                self.water(sec(167.46)+at,self.rand(.314,1.15),self.rand(.023,.052),self.rand(-1,1),True,.49)
            water=self.noise(t,52,207)
            deep=self.noise(t,25,77)
            self.sample(sec(167.46),(.71*water+.987*deep)*swell(t/length,.24),.035,(-.29,.29),.21,True)
    def room(self):
        # Independent early reflections, followed by a diffuse three-band tail.
        for c in range(2):
            t=time(1.76)
            ir=np.zeros_like(t)
            for band in [(100,503,.314,.111),(410,3200,.247,.138),(3107,12790,.111,.113)]:
                lo,hi,d,amp=band
                tail=self.noise(t,lo,hi)*env(np.maximum(t-.027,0),d,.023)
                ir+=tail*amp/np.sqrt(np.sum(tail**2))
            for delay,amount in [(.022,.219),(.034,-.136),(.057,.17),(.073,.119),(.116,-.11),(.139,.075)]:
                ir[samples(delay+self.rand(-.003,.004))]+=amount
            wet=sig.oaconvolve(ir.astype(np.float32),self.send[:,c]*.71+self.send[:,1-c]*.29)
            self.dry[:,c]+=wet[:self.size]
    def run(self):
        self.events();self.travel();self.foley();self.design();self.environment();self.room()
        print("Cues:", self.counts)
        fx=self.dry+self.air
        # Resample external waveforms only at the final mix. Effects here
        # were generated at the delivery sample rate.
        if self.duration>self.sec(167.5):
            start=max(0,int(self.sec(166.86)*FS))
            stop=min(self.size,int(self.sec(235.23)*FS))
            t=np.arange(start,stop)/FS
            w=ramp((t-self.sec(166.95))/.317)*ramp((self.sec(235)-t)/.227)
            water=filt(fx[start:stop],31,1770)
            # Leave room for the clarinet's quiet answering phrase during
            # the underwater pass. Restore attack brightness by degrees.
            space=ramp((t-self.sec(176.62))/.43)*ramp((self.sec(197.6)-t)/.72)
            pressure=filt(water,38,287)
            water-=pressure*(.194*space[:,None])
            wet=water*(.923-.247*space[:,None])+fx[start:stop]*.134
            fx[start:stop]+=(wet-fx[start:stop])*w[:,None]
        if self.duration>self.sec(298):
            start=int(self.sec(298.5)*FS)
            stop=min(self.size,int(self.sec(326)*FS))
            t=np.arange(start,stop)/FS
            slope=np.interp(t,[self.sec(b) for b in (298.5,301,304.5,309,312,314,318,323,325)], [0,0,-2.9,-2.1,-4,-5.1,-4,-1.2,0])
            fx[start:stop]*=db(slope)[:,None]
        print("Effects RMS",rms(fx),"Peak",pk(fx))
        return fx,self.acc
