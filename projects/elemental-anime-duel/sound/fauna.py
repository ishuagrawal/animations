"""Vocal tracts and displaced air for the great spirits."""
from performance import *

def resonate(x,f,bw):
    b,a=sig.iirpeak(f,f/bw,fs=FS)
    return sig.lfilter(b,a,x)

class Fauna(Performance):
    def cry(self,at,d,amp,pan,take=0):
        # Two independently moving voices of a syrinx. The low channel breaks
        # up into a rough growl under the pure glissando. Add a short answer in
        # the high register to the first call.
        t=time(d);q=t/d
        path=[
            [(0,382),(.126,777),(.21,971),(.346,874),(.459,889),(.714,534),(.813,407),(.86,672),(1,391)],
            [(0,257),(.15,391),(.248,614),(.397,664),(.602,551),(.718,562),(.828,463),(1,231)],
            [(0,137),(.127,313),(.257,394),(.471,428),(.596,483),(.718,639),(.797,673),(.91,535),(1,219)],
            [(0,587),(.142,851),(.29,973),(.345,835),(.49,786),(.643,522),(.713,671),(.767,614),(1,334)]
        ][take%4]
        f=mono7(q,path)
        f*=1+.029*tone(t,11.32,.19)+.008*self.drift(t,127)+.011*tone(t,28.)+.024*self.drift(t,49)
        vibrato=1+.161*tone(t,53)+.092*tone(t,24.7)+.174*self.drift(t,219)
        phase=np.cumsum(f)/FS
        a=tone(phase,1,.39*tone(t,139))+.51*tone(phase,2,.61*tone(t,62))+.18*tone(phase,4)
        b=np.cumsum(f*(.54+.061*tone(t,2.39)+.037*self.drift(t,244)))/FS
        lower=tone(b,1)+.47*tone(b,2)+.23*tone(b,5)
        air=self.noise(t,71,331)
        breath=self.noise(t,350,6800)
        y=sat((a*vibrato+.097*breath+.391*lower)*2.3)
        rasp=lower*(.89+.491*self.drift(t,257)+.27*tone(t,49))
        rasp=sat(rasp*3.7+.41*air+.62*breath)
        tract=resonate(y,971,362)+.711*resonate(y,1720,594)+.527*resonate(y,3460,916)
        # Depth at the onset. The two voices separate as the beak opens.
        echo=osc(f*.317*(1+.153*self.drift(t,91)))
        fore=.71*gust(q,.46,.48)+.26*gust(q,.061,.083)
        tail=gust(q,.875,.051)
        envelope=ramp(q/.14)*ramp((1-q)/.22)
        if take==0:envelope=envelope*(1-.81*gust(q,.799,.042))+.61*tail
        y=(tract*.73+.177*y+.146*lower)*envelope
        y+=(.46*rasp+.091*air+.156*echo)*swell(q,.68)*fore
        y+=.129*breath*gust(q,.74,.151)*swell(q,.58)
        self.excite(at,y,amp,pan,.973)
        for j in range(2):
            z=filt(y,361,2634-j*683)
            self.excite(at+.177+j*.317,z,amp*(.221-.101*j),(-1)**j*.641,.819)
    def feathers(self,at,d,amp,pan):
        t=time(d)
        s=np.zeros_like(t)
        for j in range(16):
            start=d*(.063+.043*j+self.rand(-.028,.029))
            w=d*self.rand(.083,.27)
            x=time(w)
            h=240+j*31
            whish=self.noise(x,h,3.89*h)+self.noise(x,5204,11931)*.327
            song=fm(x,h*1.35,h*.64,w*.34)
            place(s,(whish+song*.831)*swell(x/w,1.73)*self.rand(.61,1.36),start)
        self.excite(at,s*swell(t/d,1.19),amp,pan,.417)
    def wing(self,n,p,w):
        at=n['time']
        if n['realm']!=5:
            self.zip(at,.87,.361*w,(p-.29,p+.23),.373,.19)
            self.fabric(at-.04,.427*w,p,.46)
            self.thud(at,.315*w,p,1.13,71)
            return
        d=self.rand(.737,1.164)
        t=time(d);q=t/d
        luff=env(np.maximum(.0,q-.268),.263,.039)
        jet=gust(q,.473,.191)
        s=(self.noise(t,31,113)+.412*self.noise(t,163,641))*luff
        s+=.69*fm(t,111,32,.237)*jet
        s+=.246*self.noise(t,501,1844)*jet*(1+.33*self.drift(t,29))
        self.excite(at-d*.365,s,.216*w,p*.57,.69)
        self.pull(at-.072,.101*w,p*.53,.436)
        for side in (-1,1):
            flung=(.23*p+.19*side,.964*side)
            self.feathers(at-self.rand(.171,.294),d*.727,.073*w,flung)
            self.charcoal(at+self.rand(-.01,.064),d*.531,.058*w,flung)
    def corona(self):
        sec=self.sec
        self.rng=np.random.default_rng(17633)
        # An inhalation at the wing reveal. The shriek bursts in when the
        # brass releases. Faint far-side return over the following downbeat.
        self.fire(sec(343.24),1.12,.197,(-.46,.21),True)
        self.flashover(sec(345.568),.117,(-.251,.124),.738)
        for s in (-1,1):
            self.feathers(sec(345.794),.594,.149,(.1*s,.958*s))
            self.charcoal(sec(346.03),.492,.094,(0,.89*s))
        self.pressure(sec(346.5),.231,.14,.846)
        self.pearlescent(sec(346.81),.079,-.27,659.26,.761)
        self.cry(sec(347.596),1.219,.196,(-.32,.04),0)
        self.rumble(sec(348),.208,0,1.611)
        self.shear(sec(350.39),.111,(-.631,.329),.731,.43)
        self.sub(sec(351),.467,.24,1.268)
        self.fabric(sec(352.27),.236,-.173,.74)
        self.flashover(sec(353.42),.108,.13,.371)
        self.cry(sec(353.94),.924,.214,(.35,-.51),1)
        self.fire(sec(354.33),1.01,.391,(-.431,.141))
        self.shear(sec(355.831),.174,(-.913,.976),.571,.621)
        self.ignition(sec(355.112),.251,(-.368,.37),.411)
        self.arc(sec(356.41),.102,.19,.239)
        self.feathers(sec(357.41),.613,.093,(.731,-.345))
        self.boil(sec(359),.358,.091,.096)
        self.pearlescent(sec(359.503),.026,.123,1244.51,.317)
        self.shear(sec(361.628),.113,(-.311,.876),.377,1.036)
        self.boil(sec(362.371),.284,.055,(-.12,.34))
        self.pull(sec(364.871),.076,-.231,1.011)
        self.sunwheel()
    def sunwheel(self):
        sec=self.sec
        if self.duration<sec(365):return
        self.rng=np.random.default_rng(978391)
        self.fabric(sec(365.42),.218,(-.23,-.817),.527)
        self.boil(sec(366.511),.329,.116,(-.29,.47))
        self.feathers(sec(367.33),.624,.078,(.36,-.871))
        self.arc(sec(368.87),.064,(-.061,.28),.173)
        self.pull(sec(369.114),.104,(-.23,.51),.691)
        self.shear(sec(370.12),.137,(.78,-.596),.797,.473,1)
        self.shear(sec(370.574),.087,(-.62,.54),.516,.817)
        self.feathers(sec(372.256),.571,.088,(-.31,.79))
        self.tide(sec(373.006),.137,.369,.446)
        self.breeze(sec(373.829),.426,.067,(.89,-.361))
        self.shear(sec(374.579),.143,(-.634,.561),.346,1.07)
        self.boil(sec(375.039),.871,.105,(-.24,.571))
        self.rumble(sec(375.11),.157,-.076,1.33)
        self.cry(sec(376.42),1.066,.174,(.47,-.28),2)
        self.feathers(sec(378.714),.442,.126,(-.12,.43))
        self.pull(sec(378.997),.096,.26,.97)
        self.sub(sec(379),.364,-.1,1.117)
        for i in range(3):
            self.pearlescent(sec(379+i)+.043,.077,(-.379,.527),(1318.51,1661.21,1975.53)[i],.513)
            self.shear(sec(379.894+i),.079,(-.67,.41),.449,.89+.18*i)
            self.boil(sec(381+i)+.017,.377,.086,(.371,-.37))
        self.cry(sec(383.23),.751,.171,(.631,-.119),3)
        self.feathers(sec(384.583),.672,.098,(-.68,.479))
        self.breeze(sec(385.29),.892,.079,(-.719,.69))
        self.pull(sec(387.287),.097,.317,.473)
        self.frost(sec(387.59),.118,(.356,.137),.713,.716)
        self.arc(sec(387.91),.126,(.41,.08),.363)
        self.feathers(sec(388.016),.336,.147,(.218,-.316))
        self.shear(sec(388.674),.094,(-.81,.3),.436,1.019)
        self.arc(sec(389.16),.141,(-.36,.617),.617)
        self.tide(sec(390.036),.063,(-.319,.31),.387)
        self.arc(sec(390.373),.12,(.17,.436),.49,True)
    def sing(self,at,d,amp,pan,take=0):
        # The ray has a pair of slow, coupled resonances. A higher,
        # whistling air passage answers half-way through the call.
        t=time(d);q=t/t[-1]
        pitch=[
           [(0,134),(.14,208),(.36,282),(.52,309),(.693,208),(.85,139),(1,124)],
           [(0,116),(.12,161),(.39,142),(.483,157),(.568,201),(.731,269),(.89,272),(1,312)],
           [(0,217),(.137,244),(.286,241),(.619,161),(.73,107),(.86,81),(1,71)],
           [(0,292),(.083,367),(.319,512),(.5,538),(.87,389),(1,287)]
        ][take%4]
        f=mono7(q,pitch)
        f*=1+.017*tone(t,6.11)+.011*self.drift(t,19)+.007*self.drift(t,121)
        y=osc(f)+.31*osc(f*.497)+.094*osc(f*2.006)
        high=1.831+.35*gust(q,.73,.14)
        voice=osc(f*high+.71)+.321*osc(2*high*f)+.19*osc(3.14*f)
        y= .814*sat(1.86*y)+.483*voice*gust(q,.66,.241)
        y+=.163*resonate(y,421,136)
        air=self.noise(t,79,374)+.47*self.noise(t,1200,4610)
        sing=y*(.953+.047*self.drift(t,43))*swell(q**.77,1.691)
        sing+=.239*air*gust(q,.31,.23)*swell(q,.76)
        whistle=osc(f*3.391*(1.+.034*tone(t,7.79)))
        sing+=.211*whistle*gust(q,.574,.172)
        self.excite(at,sing,amp,pan,.793)
        self.excite(at+.174*d,sing,.293*amp,(-.37,.61),.79)
        self.excite(at+.381*d,sing,.133*amp,(.67,-.46),.87)
    def breeze(self,at,d,amp,pan):
        t=time(d)
        x=t/d
        flutter=.631+.31*self.drift(t,31)+.164*self.drift(t,167)
        air=self.noise(t,233,884)*.361+.141*self.noise(t,1487,5866)
        a=np.zeros_like(t)
        for j in range(int(d*61)):
            pos=self.rand()
            z=time(self.rand(.014,.093))
            p=self.noise(z,1644,8129)
            q=fm(z,self.rand(1871,3543),self.rand(554,1032),.017)
            place(a,(p+q*.83)*swell(z/z[-1],2.417)*self.rand(.31,.99),pos*d)
        s=(air+.719*a)*flutter*swell(x,1.41)
        self.excite(at,s,amp,pan,.46)
    def courtyard(self):
        sec=self.sec
        self.rng=np.random.default_rng(71837)
        self.charcoal(sec(8.67),.78,.048,(.14,.22))
        self.crystal(sec(14.03),.031,-.253,1244.51,.831)
        self.boil(sec(18.069),.56,.064,(.431,.13))
        self.breeze(sec(19.12),.912,.071,(.733,-.884))
        self.breeze(sec(24.6),.732,.074,(-.831,.361))
        self.breeze(sec(28.5),1.63,.067,(.219,-.574))
        self.boil(sec(28.762),.837,.071,(.0,.77))
        self.water(sec(28.55),1.17,.384,(-.12,.263),False,2.37)
        for side in (-1,1):
            self.water(sec(29.24)+.053*side,.934,.214,(.17*side,.924*side),False,2.71)
        self.water(sec(30.63),.397,.196,.031,False,.731)
        self.tide(sec(30.697),.044,-.161,.28)
        self.shear(sec(39.37),.136,(.34,.779),.449,1.12,1)
        self.ignition(sec(39.574),.163,-.539,.417)
        self.breeze(sec(40.22),.469,.063,(-.911,.276))
        # The column touches the hand first, then each ring of hot stones
        # locks around the forearm. An ice fracture cools the fragments.
        for x,y,z,p in ((46.86,47.67,48.5,-.18),(52.5,53.82,55.5,-.436)):
            at=sec(x)
            self.stone(at,.211,p,.947)
            self.ignition(at+.021,.141,p,.313)
            self.boil(at+.036,.373,.093,p)
            for i in range(4):
                tap=.073*i+.051
                self.stone(at+tap,.067+.013*i,p+.061*i,.34+.037*i)
            self.charcoal(at+.111,sec(z)-at-.139,.089,(p,.127))
            self.shear(sec(y),.103,(p,.09),.37,.473)
            self.arc(sec(z)-.061,.097,(-.131,.317),.197,True)
            self.stone(sec(z),.18,.083,.788)
            self.frost(sec(z)+.037,.163,.11,.911,1.117)
            self.boil(sec(z)+.027,.327,.084,(.103,-.351))
        self.boil(sec(59.53),.393,.097,.184)
        self.crystal(sec(61.491),.102,-.309,1318.5,1.06)
        self.breeze(sec(65.51),1.16,.073,(.41,-.791))
        self.breeze(sec(68.16),.81,.079,(-.166,.723))
        for j in range(3):
            self.pearlescent(sec(66.5+j),.067,.21,(987.77,1244.51,1479.98)[j],.373)
            self.stone(sec(74.5+j),.131,-.31,.59+.132*j)
            self.boil(sec(76+j)+.024,.229,.078,.27)
        self.breeze(sec(94.014),.816,.067,(.741,-.83))
