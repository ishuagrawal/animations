"""Material and vocal synthesis. No sampled performances or dialogue."""
from foley import *

def frequency_map(t, bands):
    return mono7(t/t[-1],bands)

def gust(x, centre, span, power=2):
    return np.exp(-np.abs((x-centre)/span)**power)

def modal(t, hz, ratios, strengths, durations, bend=.01, slow=.1, rise=.00036):
    out = np.zeros(len(t))
    hot = np.exp(-t/slow)
    for a,w,d in zip(ratios,strengths,durations):
        if a*hz>15200:
            continue
        phase = TAU*a*hz*(t+bend*slow*(1-hot))
        out += w*np.sin(phase)*env(t,d,rise)
    return out

class Timbre(Foley):
    def excite(self,at,s,level,pan,send=.44,air=False):
        """level is approximate RMS in the loudest 29 ms before bus compression."""
        n=min(len(s),1432)
        energy=np.cumsum(np.r_[0.,s*s],dtype=np.float64)
        peak=np.sqrt(max(1e-9,np.max(energy[n:]-energy[:-n])/n))
        self.sample(at,s,level/peak,pan,send,air)
    def frost(self,at,amp,pan,depth=1.,fissure=1.):
        # A crack front runs along the surface, with chirped flexural echoes.
        d=.61*depth
        t=time(d)
        ping=self.rand(169,287)/depth
        s=modal(t,ping,[1,1.816,2.18,3.728,6.81,11.55,18.17],
                [.61,.33,.57,.416,.28,.34,.16],np.array([.091,.12,.073,.127,.053,.074,.042])*depth,.081,.017)
        x=t/d
        fracture=self.noise(t,871,8721)*env(t,.018,.0002)+.51*self.noise(t,317,1847)*env(t,.06,.00013)
        s+=fracture+.24*self.noise(t,3711,11698)*env(t,.137,.0034)
        self.excite(at,s,amp,pan,.63)
        stream=np.zeros_like(t)
        for j in range(int(19*fissure)):
            v=self.rand()
            delay=(.011+.666*v**1.77)*d
            a=time(self.rand(.034,.181)*depth)
            f=self.rand(628,3283)/depth
            amp1=(1.03-v*.69)
            ray=fm(a,self.rand(2.8,4)*f,.563*f,.012*depth)
            shard=modal(a,f,[1.,1.79,2.79],[.54,.31,.16],[.033,.022,.013],.019,.011)
            noise=.63*self.rng.normal(size=len(a))
            sparkle=shard+(.69*ray+noise)*env(a,.0083*depth,.000071)
            place(stream,amp1*sparkle,delay)
        p,q=pan if isinstance(pan,tuple) else (pan,pan)
        self.excite(at,stream,.466*amp*fissure,(p,q+self.rand(-.66,.66)),.61)
    def crystal(self,at,amp,pan,hz,scale=1.):
        # Narrow, rising glass partials. A faint initial scrape delays the ring.
        d=scale*.54
        t=time(d)
        z=modal(t,hz,[1.,1.004,1.53,2.74,3.21,4.03,5.2],[.61,.27,.393,.147,.123,.089,.08],
              d*np.array([.336,.213,.273,.284,.161,.149,.036]),-.023,.011,.0016)
        ticks=(self.noise(t,3161,13643)+fm(t,3340,892,.001))*env(t,.006*scale,.00019)
        self.excite(at,z+.434*ticks,amp,pan,.69)
    def boil(self,at,d,amp,pan,condense=False):
        # Fine hiss, then a cluster of high pressure droplets igniting.
        t=time(d)
        q=t/d
        if condense:q=1-q
        opening=ramp(q/.048)*ramp((1-q)/.32)
        mid=self.noise(t,1220,4660)
        air=self.noise(t,3931,12340)
        steam=self.noise(t,382,911)
        froth=(air*.47+.54*mid+.33*steam)*opening*(1-q*.89)
        froth*=.84+.19*self.drift(t,116)+.16*self.drift(t,27)
        small=np.zeros_like(t)
        for i in range(round(d*152)):
            a=time(self.rand(.0031,.026))
            g=self.rand()
            h=self.rand(1900,5400)
            y=(self.rng.standard_normal(len(a))+.88*slide(a,h,h*self.rand(.69,1.49)))*env(a,.00147,.00013)
            place(small,y*self.rand(.54,2.1),d*(g if condense else g**1.72))
        self.excite(at,froth+.82*small*opening,amp,pan,.321)
    def charcoal(self,at,d,amp,pan):
        # Sparking particles spread in small irregular batches.
        t=time(d)
        y=np.zeros_like(t)
        for i in range(int(35*d)+2):
            centre=d*self.rand()**1.41
            hz=self.rand(742,3106)
            for j in range(self.rng.integers(2,6)):
                width=self.rand(.004,.031)
                a=time(width)
                air=self.rng.normal(size=len(a))*.42
                ring=fm(a,2.374*hz, .551*hz,width*.141)
                snap=(air+ring)*env(a,width*.187,.00012)
                place(y,snap*self.rand(.14,1)*(.8**j),centre)
                centre+=self.rand(.0029,.014)
        self.excite(at,y*(1-.841*t/d),amp,pan,.466)
    def ignition(self,at,amp,pan,d=.455,open_end=False):
        # Ignition has a fast, almost hollow bark. Exhaust opens up behind it.
        t=time(d)
        q=t/d
        freq=self.rand(83,117)*(.397/d)**.49
        murmur=(.57*self.noise(t,62,323)+.36*self.noise(t,250,790)+.14*self.noise(t,1019,6070))
        air=(.84+.256*self.drift(t,39)+.12*self.drift(t,92))
        flutter=osc(freq*(1.24-q*.71+.143*self.drift(t,36)))
        flame=sat((murmur+.37*flutter)*air*1.97)
        flow=flame*env(q,.437 if open_end else .263,.024)
        bark=fm(t,784,99,.019)*env(t,.041,.0011)*1.53
        body=flow+.411*murmur*env(q,.271,.096)+bark
        self.excite(at,body,amp,pan,.46)
        self.charcoal(at+.018,d*.97,amp*.293,pan)
    def stone(self,at,amp,pan,mass=1.):
        # Initial fracture and debris with diminishing, accelerating bounces.
        t=time(.69*mass)
        h=self.rand(133,239)/mass
        s=modal(t,h,[1,1.11,1.621,2.37,3.19,6.27],[.77,.32,.43,.39,.21,.144],
                np.array([.049,.034,.039,.052,.024,.013])*mass,.009,.011)
        s+=(self.noise(t,91,737)+.27*self.noise(t,820,5396))*env(t,.042*mass,.00037)
        self.excite(at,sat(s*1.41),amp,pan,.28)
        for throw in (-1,1):
            grit=np.zeros_like(t)
            for i in range(int(19*mass)):
                delay=self.rand(.0,.32)**1.33
                hz=self.rand(274,2572)/mass
                period=self.rand(.039,.132)
                for j in range(self.rng.integers(1,4)):
                    a=time(min(.097,period))
                    puff=self.rng.standard_normal(len(a))*.51+tone(a,hz)+.33*tone(a,hz*2.113)
                    place(grit,puff*env(a,.009,.00039)*self.rand(.24,.8)*(.617**j),delay)
                    delay+=period
                    period*=.718
            self.excite(at+.009,grit,.298*amp,(pan,throw*.98),.49)
    def pressure(self,at,amp,pan,d=.78,tail=True):
        # Compression wave with an almost silent approach, sharp pressure step,
        # short negative lobe and unequal distant returns.
        t=time(d)
        q=t/d
        p=self.rand(31,48)*(.79/d)**.36
        n=self.noise(t,41,136)
        s=fm(t,p*3.238,p,.047)+.413*fm(t,4.81*p,p*2.008,.019)
        s=sat((s+.87*n)*1.19)
        lead=env(q,.213,.0021)
        snap=self.noise(t,217,1374)*env(q,.048,.00017)
        self.excite(at,s*lead+.617*snap,amp,pan,.49)
        if tail:
            for j in (-1,1):
                t=time(.75*d)
                q=t/t[-1]
                air=self.noise(t,49,317)+.19*self.noise(t,317,740)
                self.excite(at+self.rand(.087,.18),air*env(q,.31,.054),amp*.216,pan*.21+.69*j,.91)
    def tide(self,at,amp,pan,d=.59):
        # A rounded gulp with a thin jet and a train of bubbles.
        t=time(d)
        f=self.rand(138,249)
        q=t/d
        bend=frequency_map(t,[(0,1.11),(.081,.44),(.166,.73),(.41,1.31),(.79,1.78),(1,2.127)])
        thick=(osc(f*bend)+.51*osc(f*2.044*bend)+.491*self.noise(t,131,641))*env(q,.19,.0018)
        wake=self.noise(t,2303,9621)*(.17+.119*self.drift(t,124))
        s=thick+wake*env(q,.276,.024)
        swarm=np.zeros_like(t)
        for j in range(34):
            w=self.rand(.018,.11)
            a=time(w)
            f=self.rand(251,2312)
            v=slide(a,f,f*self.rand(1.081,1.527))*env(a,w*.19,w*.024)
            delay=d*self.rand()**1.71
            place(swarm,.67*v*(1-.77*delay/d),delay)
        self.excite(at,s+.757*swarm,amp,pan,.418)
    def arc(self,at,amp,pan,d=.313,reverse=False):
        # Separate stochastic spark channels collect into a moving pitch centre.
        t=time(d)
        y=np.zeros_like(t)
        swarm=np.zeros_like(t)
        freq=self.rand(113,270)
        for j in range(int(d*161)+4):
            k=self.rand()**1.651
            a=time(self.rand(.002,.049))
            h=self.rand(623,3611)
            noise=self.rng.standard_normal(len(a))
            z=tone(a,h,3.67*tone(a,113))+noise*.391
            z+=.73*fm(a,freq*3.862,freq*1.273,self.rand(.002,.013))
            place(swarm,z*env(a,.0045,.00017)*self.rand(.27,1.241),k*d)
        q=t/d
        f=frequency_map(t,[(0,1.7),(.13,1.3),(.37,.73),(.743,1.091),(1,.49)])*freq
        y=osc(f)+.37*osc(2.729*f)
        s=filt(sat(y*1.841)*self.drift(t,297),157,7011)*env(q,.35,.001)
        v=s+swarm*env(q,.64,.001)
        self.excite(at,v[::-1] if reverse else v,amp,pan,.432)
    def shear(self,at,amp,pan,d=.43,height=1.,curl=-1):
        # Doppler whistle. The centre time refers to the nearest point.
        t=time(d)
        q=t/d
        x=(q-.413)*8
        radial=x/np.sqrt(x*x+1)
        phase=.5+.5*radial*curl
        f=(230+618*phase+41*self.drift(t,74))*height
        hiss=self.noise(t,1373*height,6769*height)
        rush=self.noise(t,261*height,937*height)
        whine=osc(f)+.227*osc(f*1.791)
        brush=self.noise(t,3861,13071)*gust(q,.413,.073,1.49)
        s=(.59*whine+.469*hiss+.76*rush)*gust(q,.413,.19,1.53)*swell(q,.61)+.26*brush
        self.excite(at-d*.413,s,amp,pan,.39)
    def pearlescent(self,at,amp,pan,hz,d=.712):
        # The upper overtone opens first. Three staggered reflections linger.
        t=time(d)
        v=0.
        for i,(ratio,loud) in enumerate([(1.,.577),(1.501,.366),(2.009,.247),(3.994,.146),(6.03,.078)]):
            q=np.maximum(.0,t/d-.017*i)
            f0=ratio*hz*(1-.023*np.exp(-q*17)+.003*np.sin(t*31))
            v+=osc(f0)*env(q,.27,.019)*loud*(.71+.29*np.cos(q*TAU*(2+i)))
        self.excite(at,v,amp,pan,.893)
        for j in range(3):
            self.excite(at+d*(.113+.091*j),v,.231*amp/(1+j),(-1)**j*.61,.69)
    def flashover(self,at,amp,pan,d=.72):
        t=time(d)
        q=t/d
        wind=self.noise(t,64,264)
        jet=self.noise(t,317,1274)
        s=wind+jet*.39
        s+=.58*osc(47+181*q**3)
        s*=swell(q**2.51,.84)*(.918+.143*self.drift(t,54))
        self.excite(at-d,s,amp,pan,.38)
        self.boil(at-.58*d,.58*d,amp*.399,pan,True)
    def pull(self,at,amp,pan,stiffness=1.):
        t=time(self.rand(.17,.283)/stiffness)
        q=t/t[-1]
        # Rapid flex, followed by two narrowing bands of rustle.
        winds=.37*self.noise(t,1543,11719)+self.noise(t,166,693)
        knots=self.noise(t,727,2278)
        s=winds*swell(q**.63,3.7)+.67*knots*swell(q,7.4)
        s*=.71+.27*self.drift(t,106)
        snap=fm(t,1743,233,.0071)*env(t,.024,.0001)
        s+=.93*snap
        self.excite(at,s,amp,pan,.19)
    def effort(self,at,d,amp,pan,side,flavour='ha'):
        # Voiced and noisy components excite changing vowel resonances. Shape
        # the pressure, opening and recoil independently for each utterance.
        t=time(d)
        q=t/d
        if flavour=='in':
            self.impatience(at-.611*d,d,amp*.793,pan,side,True)
            return
        female=side<0
        f0=(259 if female else 163)*self.rand(.928,1.063)
        vowel={'ha':[(796,1223,2460),(638,1128,2478)],
              'he':[(501,2152,2710),(718,1594,2522)],
              'kh':[(438,1315,2104),(339,903,2017)],
              'ah':[(627,1427,2490),(865,1261,2450)],
              'oh':[(557,1012,2120),(372,823,2276)]}[flavour]
        grunt=flavour=='kh'
        peak=1.536 if flavour=='ah' else 1.13 if grunt else 1.318
        f=f0*frequency_map(t,[(0,.77),(.129,.926),(.29,peak),(.53,.91*peak),(.746,.831),(1,.61)])
        f*=1.+.034*self.drift(t,127)+.016*tone(t,33)+.037*self.drift(t,66)
        z=np.cumsum(f)/FS
        cycle=z%1
        open_ratio=.422+.123*gust(q,.33,.28)
        glottal=np.where(cycle<open_ratio,np.sin(PI*cycle/open_ratio),-.213*np.exp((open_ratio-cycle)*9))
        glottal*=.89+.147*self.drift(t,189)+.146*tone(t,f0*.31)
        glottal+=.161*tone(z,.491,1.3)
        voiced=swell(np.clip((q-.037)/.83,0,1)**.72,.857)*ramp((.821-q)*7.81)
        breath=self.noise(t,230,8439)*(.793+.29*self.drift(t,179))
        rasp=breath*(.17+.22*gust(q,.14,.143)+.31*gust(q,.713,.371))
        if grunt:rasp*=.61
        excite=glottal*voiced+rasp*.34
        def cavity(x,f,bw):
            b,a=sig.iirpeak(f,f/bw,fs=FS)
            return sig.lfilter(b,a,x)
        signal=0
        scale=(1.144 if female else .983)*self.rand(.963,1.05)
        speech=ramp((q-.136)/.504)
        for j,(a,b) in enumerate(zip(*vowel)):
            first=cavity(excite,a*scale,[166,207,287][j])
            last=cavity(excite,b*scale,[148,251,330][j])
            signal+=((1-speech)*first+speech*last)*[1,.67,.386][j]
        signal+=.169*cavity(excite,3679*scale,466)
        signal+=.073*filt(excite,117,1561)
        signal+=.021*rasp
        pressure=swell(q**.76,1.33 if grunt else 1.16)
        signal=sat(signal*6.9)*pressure
        self.excite(at-.401*d,signal,amp,pan,.297)
