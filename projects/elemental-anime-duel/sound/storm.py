"""Flight, raindrop and lightning Foley for the storm chase."""
from fauna import *

class Storm(Fauna):
    def corona(self):
        super().corona()
        if self.duration > self.sec(390.4):self.tempest()
        if self.duration > self.sec(420.1):self.dial()
        if self.duration > self.sec(455):self.sprint()
        if self.duration > self.sec(467.1):self.exchange()
        if self.duration > self.sec(483.127):self.collapse()
        if self.duration > self.sec(491.174):self.sunrise()

    def brass(self,at,amp,pan,scale=1.,pitch=1.):
        # Two close modes beat against one another as the bronze flexes.
        t=time(2.079*scale)
        fundamental=164.81*pitch
        s=modal(t,fundamental,
            [1,1.014,2.047,2.063,2.513,3.79,4.014,5.31,6.706,8.13,11.437,17.93,22.78,34.81],
            [.41,.39,.791,.56,.19,.301,.28,.376,.279,.24,.17,.13,.085,.04],
            np.array([.371,.391,.564,.517,.36,.236,.214,.31,.21,.137,.28,.087,.111,.061])*scale,
            bend=.031,slow=.097*scale)
        s+=self.noise(t,83,553)*env(t,.169*scale,.00047)*.581
        s+=self.noise(t,2568,11131)*env(t,.017*scale,.0001)*.447
        s+=self.noise(t,791,3356)*env(t,.117*scale,.003)*.263
        s*=ramp((t[-1]-t)/(.21*scale))
        self.excite(at,s,amp,pan,.67)
        self.excite(at+.039,s,.213*amp,(-.64,.674),.86)

    def dial(self):
        sec=self.sec
        self.rng=np.random.default_rng(39742)
        self.pull(sec(419.719),.117,(-.231,.179),.731)
        self.tide(sec(420.847),.123,(.31,-.43),.287)
        self.shear(sec(420.577),.143,(.719,-.373),.37,1.34,-1)
        self.arc(sec(422.317),.127,.17,.261,True)
        self.shear(sec(423.41),.171,(.17,-.633),.417,.41,1)
        self.brass(sec(424.139),.127,-.19,.876)
        self.rumble(sec(424.134),.146,.211,.817)
        self.fire(sec(424.941),.376,.26,(-.11,.144),True)
        self.brass(sec(425.641),.083,(.13,-.313),.731,2.0)
        self.breeze(sec(425.867),.583,.063,(-.63,.679))

        if self.duration<=sec(427.25):return
        self.skitter(sec(427.36),.314,.086,-.314)
        self.tide(sec(427.74),.11,(.71,-.19),.294)
        self.frost(sec(428.094),.157,(.71,-.639),.811,.881)
        self.crystal(sec(428.429),.099,(-.34,.417),987.77,.73)
        self.shear(sec(429.271),.094,(-.931,.211),.437,.81)
        self.frost(sec(429.526),.196,(-.21,.811),.716,.74)
        self.pull(sec(430.3),.097,(.19,.713),1.03)
        self.brass(sec(431.697),.077,.47,.497,2.0)
        self.shear(sec(432.293),.089,(.661,-.36),.386,1.173)
        self.pull(sec(435.41),.102,(.431,-.314),.62)
        self.breeze(sec(435.923),.613,.084,(-.741,.847))
        self.fabric(sec(436.473),.121,.29,.781)
        self.shear(sec(437.131),.126,(.717,-.861),.417,.674,1)
        self.shear(sec(438.346),.127,(-.711,-.062),.37,.619,1)
        self.skitter(sec(439.331),.376,.063,-.19)
        self.stone(sec(439.762),.049,-.57,.52)

        if self.duration<=sec(440):return
        self.water(sec(441.019),.411,.117,(.76,.114),False,.231)
        self.pearlescent(sec(441.643),.067,.367,987.76,.481)
        self.tide(sec(443.86),.055,(.47,-.326),.257)
        self.zip(sec(444.394),.223,.121,(.536,-.394),1.579,.134)
        for i in range(3):
            s=(-1)**i
            at=sec(446+i)
            self.pull(at-.019,.041,(-.41*s,.311*s),1.148)
            if i==0:
                self.pop(at,.174,.13,.543)
                self.thud(at,.133,.1,.41,base=137.)
            elif i==1:
                self.brass(at,.046,-.26,.19,5.04)
                self.fabric(at-.019,.167,.19,1.19)
            else:
                self.slap(at,.166,.197,.547)
                self.crystal(at+.011,.058,.31,987.77,.27)
            self.water(at+.003,.196,.069,.27*s,False,.311)
        # Several neighbouring failures localize the sound of a fracture
        # propagating away from the camera. Save the bass for the real collapse.
        self.fault(sec(452.374),sec(454.716)-sec(452.374),.079,(-.64,.3))
        self.brass(sec(454.17),.024,(-.51,-.13),.517,1.511)
    def fault(self,at,d,amp,pan):
        t=time(d)
        a=np.zeros_like(t);b=np.zeros_like(t)
        for i in range(51):
            u=self.rand(0.,.986)
            # Grit strikes taper to the next break. Two large steps crack
            # the shell in different registers and throw secondary splinters.
            fall=.33+.67*abs(np.cos((u-.114)*np.pi*3.74))**5
            delay=(.028+.543*u+.417*u*u)*d
            count=int(.044*FS+.074*FS*fall)
            x=np.arange(count)/FS
            hp=self.rand(1841,7519)*(1.-.41*u)
            scatter=self.noise(x,768,hp)+.43*self.noise(x,126,434)
            stress=fm(x,673+u*126,179+u*313,.012)
            scale=fall*self.rand(.094,.61)
            part=scatter*env(x,.006+.017*fall,.000061)+.31*stress*env(x,.0087,.00074)
            place(b,part*scale,delay-.012)
        for u in [.05,.294,.37,.66,.917]:
            x=time(.189)
            seed=self.rand(87,174)
            tick=fm(x,seed*4,seed,.004)+.83*self.noise(x,87,771)
            place(a,tick*env(x,.029,.00046)*self.rand(.67,.96),u*d)
        pull=self.noise(t,44,181)*(.67+.137*self.drift(t,83))
        floor=pull*swell(t/d,.84)*.311
        self.excite(at,(.73*sat(a)+.71*sat(b*2.73)+floor)*ramp((t[-1]-t)/.039),amp,pan,.31)

    def thunder(self,at,amp,pan,size=1.):
        # Many short, staggered impulses at different distances. Narrow the
        # high end as the arrivals move away from the listener.
        t=time(1.764*size)
        rolling=np.zeros_like(t)
        for j in range(34):
            a=j/34
            delay=(.007*j+.897*a**3+self.rand(.0,.031))*size
            d=(.054+.61*a)*size
            x=time(d)
            cut=self.rand(2301,5317)/(1.+11.*a)
            part=self.noise(x,43,cut)
            cracked=self.noise(x,115,6901)*env(x,.0081,.00019)
            tap=fm(x,246-137*a,29+57*a,.043)*env(x,.051,.00013)
            shake=env(x,d*.23,.000113+.019*a*a)
            place(rolling,((part*.731+tap)*shake+.51*cracked*(1-a))*self.rand(.617,1.3)*(1-.7*a),delay)
        grain=self.noise(t,28,134)*(1+.41*self.drift(t,74))
        noise=sat(rolling*1.76+grain*env(t,.42*size,.041))
        self.excite(at,noise*env(t,.561*size,.00031),amp,pan,.86)
        self.pressure(at+.019,.57*amp,pan,.649*size)
        self.arc(at-.017,.531*amp,pan,.214*size)
        for s in (1,-1):
            roll=.64*self.noise(t,23,83)+.193*self.noise(t,81,131)
            self.excite(at+.11*size,roll*env(t,.641*size,.13),amp*.241,.82*s,.719)
    def wing(self,n,p,w):
        if n['color']>=0 or n['realm']!=5:
            return super().wing(n,p,w)
        at=n['time']
        d=self.rand(.661,.879)
        t=time(d);q=t/d
        # The drum-tight, wet membrane bends with a faint pitch dip.
        hollow=osc(frequency_map(t,[(0,379),(.174,251),(.339,177),(.412,75),(.636,142),(.88,257),(1,182)]))
        ripple=self.noise(t,680,2690)+.423*self.noise(t,2130,10731)
        flukes=hollow+.631*self.noise(t,41,147)
        jet=gust(q,.419,.23)*swell(q,1.35)
        fin=sat(.817*flukes*jet)+ripple*(.311+.174*self.drift(t,93))*gust(q,.563,.147)
        self.excite(at-.39*d,fin,.184*w,p,.83)
        self.tide(at,.117*w,p,d*.711)
        for s in (1,-1):
            sweep=p*.24+.069*s,.841*s
            self.water(at+.039,d*.67,.147*w,sweep,False,.791)
            if w>.9:self.arc(at-.177,.047*w,sweep,d*.46)
    def tempest(self):
        sec=self.sec
        self.rng=np.random.default_rng(120719)
        self.thunder(sec(390.907),.231,.04,1.13)
        self.breeze(sec(391.11),1.186,.047,(-.23,.811))
        self.sing(sec(391.49),1.501,.231,(-.536,.19),0)
        self.pearlescent(sec(392.312),.107,(.094,.437),1661.22,.41)
        self.tide(sec(392.977),.136,(-.461,-.04),.54)
        self.water(sec(393.069),.894,.264,(-.87,.37),False,2.11)
        self.shear(sec(394.417),.104,(-.761,.237),.69,1.11,-1)
        self.tide(sec(395.056),.146,-.114,.413)
        self.sub(sec(395.07),.244,-.217,.716)
        self.arc(sec(395.21),.105,-.057,.286)
        self.pearlescent(sec(395.541),.063,.234,1318.51,.39)
        self.breeze(sec(396.47),.437,.094,(-.76,.591))
        self.sing(sec(396.713),.671,.136,(-.771,-.121),3)
        self.cry(sec(398.27),.826,.144,(.23,.617),1)
        self.feathers(sec(398.461),.326,.093,(.57,-.23))
        # The first pair cross the listener, then the second group shears
        # between the fin tips. The last sound comes to a sudden stop.
        for i in range(6):
            across=1 if i%2==0 else -1
            beat=400.976+.211*i if i<3 else 401.814+.206*(i-3)
            origin=399+.114*i if i<3 else 400+.083*(i-3)
            self.feathers(sec(origin)-.01,.317,.081,(.119,.37*across))
            self.shear(sec(beat),.12 if i%2==0 else .095,(-.47*across,.946*across),.34+.019*i,.91+.096*i)
            self.charcoal(sec(beat),.329,.056,(.316*across,.837*across))
        self.fire(sec(402.179),.286,.314,(-.61,.019),True)
        self.sing(sec(403.716),.81,.116,(-.371,.081),1)
        self.arc(sec(404.013),.141,(-.311,-.173),.176,True)
        self.shear(sec(404.914),.184,(-.871,.613),.427,1.133,1)
        self.arc(sec(404.546),.147,(-.681,.41),.37)
        self.cry(sec(405.518),.653,.166,(.718,.39),2)
        self.feathers(sec(406.11),.534,.147,(.573,-.183))
        self.breeze(sec(406.47),.867,.117,(.91,-.63))
        if self.duration<sec(407): return
        self.shear(sec(407.231),.104,(-.17,-.87),.534,.671)
        self.charcoal(sec(408.618),.439,.047,(.44,.157))
        self.pearlescent(sec(408.991),.074,.273,987.76,.34)
        self.boil(sec(409.657),.264,.084,(.213,-.11),True)
        self.frost(sec(410.672),.071,.021,.423,.67)
        self.cry(sec(411.16),1.079,.197,(-.39,.34),0)
        self.fire(sec(411.44),.749,.199,(.29,-.69),True)
        self.ignition(sec(413.423),.237,(.011,.644),.548)
        self.feathers(sec(413.449),.591,.087,(-.31,.417))
        self.sing(sec(415.13),.719,.147,(-.381,-.69),2)
        self.shear(sec(415.613),.137,(-.736,.636),.373,.784,1)
        self.tide(sec(416.221),.143,(-.37,-.71),.459)
        self.shear(sec(417.145),.126,(-.41,.773),.418,.957,-1)

    def slide_rim(self,at,d,amp,pan,cold):
        t=time(d);u=t/d
        speed=(1-u)**1.413
        grit=np.zeros_like(t)
        # Friction excites partials of the ring beneath each boot. The
        # cadence of the joints decelerates as the two slides come to rest.
        noise=(self.noise(t,109,611)+.39*self.noise(t,737,4189)+.13*self.noise(t,6311,10139))
        f0=329.63 if cold else 246.941
        slip=osc(f0*(.97+.47*speed+.039*self.drift(t,29)))
        string=sat(slip*2.91)*(.143+.37*self.drift(t,44))
        scrape=(.51*noise+string)*(.61+.17*self.drift(t,110)+.24*self.drift(t,17))
        for i in range(237):
            q=self.rand()
            x=time(self.rand(.0023,.019))
            tone_hz=self.rand(741,12734) if cold else self.rand(137,2156)
            click=tone(x,tone_hz)+self.noise(x,246,4241)*.71
            place(grit,click*env(x,x[-1]*.23,.000133)*self.rand(.09,1.13),q*d)
        clicks=(.731*grit+scrape)*swell(u,.31)*(.51+.66*speed)
        self.excite(at,clicks,amp,pan,.39)
        for j,q in enumerate([.072,.249,.493,.861]):
            self.brass(at+q*d,.419*amp,pan[1],.22,.749 if j%2 else 1.498)
    def sprint(self):
        self.rng=np.random.default_rng(230329)
        sec=self.sec
        self.pearlescent(sec(455.079),.07,(-.31,.739),1318.51,.56)
        self.breeze(sec(455.37),.61,.046,(-.416,.267))
        self.fabric(sec(456.17),.104,-.461,.69)
        self.cry(sec(457.34),.789,.138,(-.817,-.31),1)
        self.sing(sec(457.85),.811,.137,(.719,.17),0)
        self.breeze(sec(458.119),.391,.083,(-.44,.617))
        self.slide_rim(sec(460.236),sec(462.413)-sec(460.236),.123,(-.81,-.29),False)
        self.slide_rim(sec(460.479),sec(462.819)-sec(460.479),.117,(.89,.39),True)
        self.charcoal(sec(460.51),.581,.077,(-.19,-.77))
        self.splinter(sec(461.631),.133,.439,.631)
        self.arc(sec(462.273),.089,(.74,.191),.247)
        self.ignition(sec(462.994),.156,(-.817,.173),.357)
        self.tide(sec(463.071),.137,(.616,.29),.233)
        self.shear(sec(463.46),.093,(-.67,.537),.419,.89)
        self.feathers(sec(463.49),.461,.083,(.619,-.61))
        self.sing(sec(464.169),.51,.143,(-.873,.17),3)
        self.shear(sec(465.016),.141,(.481,-.693),.493,1.18,-1)
        self.breeze(sec(465.394),.379,.061,(-.819,.593))
        self.arc(sec(466.311),.091,(.17,-.57),.241)

    def exchange(self):
        self.rng=np.random.default_rng(60303)
        sec=self.sec
        self.fabric(sec(467.29),.154,.387,.834)
        self.shear(sec(467.594),.132,(.49,-.683),.337,1.7,1)
        self.ignition(sec(468.642),.117,(.17,-.341),.18)
        self.cry(sec(469.24),.521,.135,(-.799,-.29),3)
        self.feathers(sec(469.43),.417,.091,(-.711,.153))
        self.shear(sec(469.471),.11,(-.784,.471),.224,1.269,-1)
        self.ignition(sec(470.046),.139,.391,.261)
        self.pull(sec(470.641),.193,(.19,-.449),1.249)
        self.sing(sec(471.231),.581,.132,(.716,.347),2)
        self.arc(sec(471.659),.134,(.611,-.51),.191,True)
        self.tide(sec(472.029),.13,(-.311,.576),.214)
        self.arc(sec(472.314),.096,(-.376,.23),.24)
        self.breeze(sec(473.449),.319,.066,(-.39,.63))
        self.ignition(sec(474.023),.119,(-.771,-.271),.237)
        self.shear(sec(474.47),.117,(.739,.089),.187,1.219,-1)
        # Whistling air on the first brass note. It passes from the near
        # shoulder to the space above the other fighter. No impact layer.
        self.boil(sec(475.41),.347,.136,(-.73,.71))
        self.skitter(sec(475.693),.247,.103,-.597)
        self.breeze(sec(476.097),.251,.054,(-.716,.534))
        self.shear(sec(477.053),.19,(-.831,.811),.29,1.841,1)
        self.pull(sec(477.223),.094,.617,1.34)
        self.fabric(sec(477.709),.179,.274,1.157)
        self.shear(sec(478.836),.119,(.719,-.211),.211,.747)
        self.fabric(sec(479.411),.149,-.61,.677)
        self.breeze(sec(479.74),.268,.064,(.39,-.61))
        self.shear(sec(480.818),.138,(-.73,.371),.297,1.447,-1)
        self.pull(sec(481.713),.124,.471,1.277)
        self.shear(sec(482.657),.167,(.714,-.679),.27,1.479,1)

    def pivot_strain(self,at,d,amp,pan):
        # Friction and the intermittent flex of three dissimilar bars.
        t=time(d)
        u=t/d
        roll=.81+.24*np.sin(TAU*(5.34*t+t*t*10))+.13*self.drift(t,59)
        h=(1.244-.797*u+.031*np.sin(TAU*2.17*u)+.097*self.drift(t,19))
        grain=.17*self.noise(t,336,1096)+.51*self.noise(t,54,241)
        z=.33*osc(211*h)+.26*osc(211*h*1.069)+.227*osc(578*h)+.123*osc(1439*h)
        v=(grain+z)*roll*swell(u**1.43,.779)
        for j in range(21):
            s=self.rand(.551,1.6)
            a=time(.091*s)
            ping=modal(a,339/s,[1.,1.74,4.12,7.6],[.4,.31,.106,.21],
                        [.031,.021,.012,.011],.111,.013)
            grit=self.noise(a,669,8173)*env(a,.008,.00017)
            place(v,(ping+grit*.63)*self.rand(.111,.847),self.rand(.017,.79)*d)
        self.excite(at,v,amp,pan,.83)

    def collapse(self):
        self.rng=np.random.default_rng(43337)
        sec=self.sec
        self.shear(sec(483.517),.096,(.16,-.674),.291,.731)
        self.fabric(sec(484.06),.113,-.571,.867)
        self.brass(sec(484.25),.107,-.419,.514,.741)
        self.stone(sec(484.353),.136,.49,.617)
        self.slide_rim(sec(484.54),.237,.076,(-.41,-.03),False)
        self.rumble(sec(484.691),.141,-.13,.57)
        self.splinter(sec(485.693),.174,.531,.731)
        self.stone(sec(485.91),.121,.43,.57)
        self.frost(sec(486.114),.084,(.04,-.633),.54,1.127)
        self.stone(sec(486.517),.147,-.619,1.131)
        self.pivot_strain(sec(486.733),.37,.121,(-.21,-.671))
        self.brass(sec(487.031),.104,-.47,.791,.5)
        self.skitter(sec(487.309),.237,.083,-.631)
        self.breeze(sec(487.83),.287,.064,(.371,-.319))
        self.fabric(sec(488.363),.189,.381,1.416)
        self.shear(sec(488.491),.073,(.719,-.373),.286,1.267)
        self.pivot_strain(sec(488.491),.284,.107,(-.373,-.761))
        self.splinter(sec(489.091),.279,-.34,1.17)
        self.brass(sec(489.103),.161,-.661,.766,.749)
        self.stone(sec(489.179),.16,-.359,1.173)
        self.rumble(sec(489.266),.223,.11,1.191)
        self.breeze(sec(489.21),.413,.087,(-.39,.53))
        self.fabric(sec(489.866),.166,.187,.748)
        self.slap(sec(490.37),.194,.641,.796)
        self.skitter(sec(490.411),.17,.05,.461)
        self.shear(sec(490.749),.099,(-.619,.37),.257,.673)

    def sunrise(self):
        sec=self.sec
        self.rng=np.random.default_rng(1178539)
        # The pull is cloth and stone, with a second, smaller load on
        # the same catch. Leave the short pause after the hand closes.
        self.pull(sec(491.284),.091,-.197,.51)
        self.breeze(sec(491.164),.47,.034,(-.61,.413))
        self.fabric(sec(492.133),.134,.481,.719)
        self.slap(sec(493.023),.134,-.34,.617)
        self.shear(sec(493.391),.067,(-.51,.33),.347,.634)
        self.pull(sec(493.57),.063,.31,.794)
        self.skitter(sec(494.53),.241,.066,-.57)
        self.feathers(sec(495.441),.46,.033,(-.73,-.37))
        # The two calls move in opposite directions through the stereo
        # field and converge on the cymbal at the centre of the eclipse.
        self.pivot_strain(sec(496.119),.338,.049,(-.38,.39))
        self.flashover(sec(497.0),.073,(-.34,-.03),.371)
        self.ignition(sec(497.031),.129,(-.06,-.636),.39)
        self.tide(sec(497.051),.114,(.11,.639),.416)
        self.cry(sec(497.196),.703,.118,(-.79,-.27),2)
        self.sing(sec(497.361),.78,.12,(.74,.16),1)
        self.shear(sec(498.431),.064,(-.86,.061),.46,.679)
        self.arc(sec(498.809),.083,(.68,.0),.27,True)
        self.pressure(sec(498.979),.174,.023,1.37)
        self.brass(sec(499.012),.103,-.196,1.1,.751)
        self.rumble(sec(499.077),.194,.079,1.11)
        self.pearl_shower(sec(499.17))
        self.breeze(sec(499.241),1.042,.037,(-.69,.57))
        self.feathers(sec(500.117),.767,.036,(-.39,.14))
        # A tiny recollection of the opening gesture. Let the last
        # overtone live with the room, rather than striking another chord.
        self.pearlescent(sec(500.36),.026,-.41,987.77,.937)
        self.charcoal(sec(502.947),.843,.037,-.39)
        self.last_drop(sec(503.37),.022,.43,1.28)
        self.last_drop(sec(504.054),.044,.04,.81)
        self.last_drop(sec(504.276),.016,-.27,1.67)
        for j,s in enumerate((-1,1)):
            t=time(1.68)
            air=self.noise(t,127,481)*.679+self.noise(t,371,1961)*.241
            gust=air*swell(t/1.68,1.187)*(.811+.189*self.drift(t,8))
            self.excite(sec(504.132)+.037*j,gust,.012,s*.767,.61)

    def last_drop(self,at,amp,pan,size):
        # The air cavity shrinks rapidly, followed by the short ring
        # of the pendant echoing the drop from over the courtyard.
        t=time(.35)
        trapped=osc((693+897*(1.-np.exp(-38*t)))*size)
        dip=osc((377+847*np.exp(-107*t))*size)
        q=trapped*env(t,.021,.002)+dip*.31*env(t,.023,.001)
        q+=self.noise(t,461,8573)*env(t,.007,.00042)*.479
        q+=self.noise(t,61,354)*env(t,.041,.004)*.176
        self.excite(at,q,amp,pan,.89)
        v=time(1.19)
        glass=modal(v,987.77*size,[1,1.009,2.281,2.937,4.017,5.14,6.33],
                      [.413,.297,.197,.307,.16,.09,.091],[.209,.194,.131,.173,.201,.143,.093],
                      .015,.013,.0011)
        self.excite(at+.022,glass,amp*.289,(-pan*.33,pan*.69),1.42)

    def pearl_shower(self,at):
        # Short, inharmonic shards at the leading edge, then isolated
        # droplets resolving into octave partials in two directions.
        for i in range(64):
            u=self.rand()
            side=(-1)**i
            f0=self.rand(1351,5011)*(1-u)+1318.51*u
            t=time(.07+.39*u)
            bell=modal(t,f0,[1,1.46,2.4,3.141],
                        [.617,.251,.107,.077],
                        np.array([.096,.068,.03,.014])*(.33+u),.193-.173*u,.027)
            fall=self.noise(t,2117,9784)*env(t,.009,.001)*.253
            self.excite(at+1.639*u*u,bell+fall,self.rand(.007,.019)*(1-.68*u),
                        side*self.rand(.08,.96),.91)
