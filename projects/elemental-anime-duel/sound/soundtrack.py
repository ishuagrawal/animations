"""Orchestration of the procedural effects for SOLSTICE."""
from storm import *

# Schedule instruments individually. A single accent may be the start of
# several gestures, or simply the sound of a moving material giving way.
SCORE = {
    # The courtyard. Only one of the first four returns is a physical knock.
    18:'extinguish', 19.85:'ricochet', 24:'stream', 28.5:'eclipse',
    45:'join', 48.5:'wrist', 51.5:'splinter', 55.5:'spark', 57.5:'elbow', 59.5:'heel', 62.5:'icefall',
    68:'ricochet',69:'split',70:'splinter',76:'hiss',77:'ember',78:'flare',
    84:'heel',85:'wrist',86:'flash',92:'steam',93:'spark',94:'eclipse',
    101:'hiss',110.86:'split',115.5:'elbow',119.5:'join',123.5:'spark',
    125:'flare',131.5:'splinter',135.5:'stream',139.5:'flash',
    # The wall. A rolling four-note pattern climbs in register.
    147:'eruption',149.5:'spark',150:'wrist',150.5:'ember',151:'flare',163:'boil',
    # Below. The same gesture now travels through a different medium.
    193:'koi',195:'koi',197:'burst',201:'bore',
    202:'knock',202.5:'flick',203:'knock',203.5:'gulp',204:'flick',204.5:'clasp',205:'flick',
    206.5:'clasp',213:'burst',217:'clasp',218:'flick',218.5:'gulp',219:'knock',
    219.5:'flick',220.5:'gulp',221:'clasp',233:'burst',234:'knock',234.5:'sweep',235:'breach',
    # The climb, the mirror and the passing images.
    241:'wrist',242:'spark',243:'flash',249.5:'steam',250:'elbow',250.5:'splinter',251:'eclipse',
    257:'split',258:'ricochet',259:'heel',261:'mirror',262:'collapse',
    268:'ricochet',269:'split',270:'flare',271:'clasp',
    # The drumhead supplies the fundamental for the ground contacts here.
    275:'elbow',276:'split',277:'drum',278:'wrist',279:'drum',284:'hiss',286:'heel',
    287:'drum',292:'chip',293:'splinter',294:'mirror',295:'flash',
    317:'extinguish',317.5:'hiss',320.5:'ricochet',321:'split',325:'bind',328.5:'drum',
    330.5:'drum',334.5:'rend',338.5:'flare',339:'wrist',339.5:'split',340:'spark',
    340.5:'splinter',341:'ember',341.75:'bind',
    356.5:'perch',366.5:'wrist',367:'ember',369:'clasp',371:'flash',375:'bind',
    381:'pane1',382:'pane2',383:'pane3',387:'quill',403:'conduct',405.5:'thunder',
    415:'fin',419:'crossguard',423:'breaker',427:'escapement',
    431:'carillon',433:'elbow',433.5:'wrist',434:'spark',435:'clasp',439:'substrate',
    445:'pearl',449:'deflect',452:'promise',459:'centrifuge',467:'sunburst',
    469:'caughtHeel',471:'caldera',473:'torrent',475:'quench',
    479:'wrapping',481:'checked',483:'decision',484.5:'down',491:'grip'
}

class Soundtrack(Storm):
    def contact(self,n,p,w):
        at=n['time']
        b=n['beat']
        side=int(n['color'])
        major=n['kind']!='hit'
        kind=SCORE.get(round(b,3))
        if kind is None:
            raise ValueError('Choose a contact timbre for count %g'%b)
        self.counts[kind]=self.counts.get(kind,0)+1
        sweep=(p-.361*side,p+.184*side)
        mass=(1.079 if major else .716)*(.61+.47*w)
        a=(.421+.621*w)*self.rand(.89,1.076)
        self.cue(at,w*(1.47 if major else .81),mass*.317)
        # Support and body. Secondary clicks have an independent direction.
        if kind=='fin':
            self.slap(at,.71*a,p,1.19)
            self.pressure(at,.219*a,p,.34,False)
            self.thud(at+.005,.52*a,p,.831,base=147.)
            self.arc(at+.036,.137*a,(p+.13,p-.81),.39)
            self.tide(at+.017,.197*a,p,.31)
        elif kind=='crossguard':
            self.pull(at-.07,.103*a,(.39,-.21),.873)
            self.pop(at,.677*a,p,.971)
            self.ignition(at,.114*a,p,.36)
            self.water(at+.014,.233,.139*a,(p,.57),False,.761)
            self.crystal(at+.031,.116*a,p,987.77,.709)
            self.sub(at+.007,.213*a,p,.741)
        elif kind=='breaker':
            self.arc(at-.086,.136*a,p,.124,True)
            self.slap(at,.486*a,p,.821)
            self.pressure(at,.239*a,p,.531)
            self.frost(at+.009,.127*a,(p-.21,p+.59),.617,.714)
            self.thunder(at+.014,.173*a,p-.27,.647)
            self.boil(at+.056,.586,.151*a,(.11,.71))
        elif kind=='escapement':
            self.stone(at-.006,.217*a,p,1.173)
            self.brass(at,.192*a,(p,-.43),.817)
            self.pressure(at,.263*a,p,.823)
            self.thud(at,.526*a,p,1.673)
            self.brass(at+.066,.087*a,(.43,.86),.583,1.497)
        elif kind=='pearl':
            self.water(at,.194,.183*a,p,False,.364)
            self.pearlescent(at+.009,.068*a,p,830.61,.34)
            self.boil(at+.016,.238,.073*a,(p,.34))
            self.charcoal(at+.079,.17,.044*a,p)
        elif kind=='deflect':
            self.pull(at-.054,.061*a,p,.76)
            self.fabric(at-.026,.157*a,p,1.213)
            self.pop(at,.296*a,p,.717)
            self.slap(at,.237*a,p,.696)
        elif kind=='promise':
            self.fabric(at-.041,.183*a,(.49,-.11),1.37)
            self.pull(at-.007,.064*a,p,.96)
            self.slap(at,.264*a,p,.647)
            self.thud(at+.006,.257*a,p,.513)
            self.crystal(at+.047,.037*a,p,1975.5,.23)
        elif kind=='centrifuge':
            self.arc(at-.193,.107*a,(.671,-.69),.223,True)
            self.ignition(at-.013,.227*a,(-.14,-.79),.387)
            self.pressure(at,.279*a,p,.831)
            self.brass(at+.013,.136*a,.33,.717)
            self.boil(at+.031,.456,.139*a,(.22,.68))
            self.stone(at+.059,.136*a,p,1.21)
            for s in (-1,1):
                self.shear(at+.126,.127*a,(.044*s,.96*s),.421,.537,1)
        elif kind=='sunburst':
            self.pull(at-.073,.118*a,(.37,-.47),.77)
            self.pop(at-.003,.436*a,p,.761)
            self.pressure(at,.261*a,p,.619)
            self.flashover(at,.177*a,(.117,-.394),.31)
            self.frost(at+.041,.129*a,(.031,.616),.61,1.13)
            self.pearlescent(at+.021,.087*a,.137,987.77,.63)
            self.sub(at+.019,.211*a,.11,1.11)
        elif kind=='caughtHeel':
            self.slap(at,.663*a,p,.94)
            self.pop(at+.004,.257*a,p,1.186)
            self.pressure(at+.003,.167*a,p,.277,False)
            self.tide(at+.013,.138*a,(p,-.481),.211)
            self.crystal(at+.026,.108*a,-.293,1479.98,.31)
        elif kind=='caldera':
            self.stone(at,.253*a,p,1.439)
            self.thud(at+.003,.57*a,p,.791,base=119.)
            self.sub(at+.007,.236*a,p,1.161)
            self.flashover(at+.009,.221*a,(-.38,.317),.34)
            self.brass(at+.014,.129*a,-.561,.579,.74915)
            self.splinter(at+.043,.139*a,.71,1.33)
            self.charcoal(at+.087,.367,.087*a,(-.59,-.186))
        elif kind=='torrent':
            self.arc(at-.047,.148*a,(.59,-.39),.139,True)
            self.pop(at,.417*a,p,.669)
            self.pressure(at+.003,.169*a,p,.317,False)
            self.frost(at+.016,.156*a,(.17,-.617),.71,1.239)
            self.water(at+.027,.197,.136*a,(.16,-.81),False,1.019)
            self.pearlescent(at+.039,.091*a,-.211,1318.51,.41)
        elif kind=='quench':
            self.shear(at-.236,.107*a,(-.583,.31),.24,1.4)
            self.sub(at,.311*a,p,.871)
            self.pop(at,.529*a,p,.604)
            self.pressure(at+.005,.26*a,p,.637)
            self.crystal(at+.017,.093*a,-.47,987.77,.69)
            self.ignition(at+.02,.179*a,(.041,-.711),.276)
            self.boil(at+.048,.44,.176*a,(.23,.796),True)
            self.brass(at+.127,.086*a,.713,.551,1.5)
        elif kind=='wrapping':
            self.slap(at,.676*a,p,.813)
            self.thud(at+.003,.574*a,p,.841,base=176.)
            self.fabric(at+.009,.221*a,p,1.29)
            self.pop(at+.017,.187*a,p,1.441)
        elif kind=='checked':
            self.pull(at-.076,.097*a,.44,1.317)
            self.pop(at-.002,.459*a,p,1.28)
            self.slap(at+.012,.611*a,p,1.07)
            self.glass(at+.021,.224,.107*a,.373,1961.,True)
            self.sub(at+.013,.176*a,p,.61)
        elif kind=='decision':
            self.thud(at-.004,.79*a,p,1.36,base=119.)
            self.pop(at,.513*a,p,.719)
            self.fabric(at-.004,.19*a,p,.81)
            self.pressure(at+.001,.271*a,p,.583)
            self.sub(at+.017,.314*a,-.13,1.067)
            self.pull(at+.061,.147*a,(-.06,-.691),.639)
        elif kind=='down':
            self.foot(at,.437*a,p,.841,False)
            self.slap(at,.426*a,p,.764)
            self.stone(at+.009,.119*a,p,.947)
            self.skitter(at+.031,.24,.127*a,(p,-.746))
        elif kind=='grip':
            # Make the old lock recognizable by ear, but remove the attack.
            self.slap(at-.002,.579*a,p,.739)
            self.sub(at+.016,.197*a,p,.84)
            self.fabric(at+.01,.253*a,p,.731)
            self.pull(at+.047,.104*a,(.191,-.197),.681)
            self.pearlescent(at+.029,.083*a,(-.233,.34),1318.51,.579)
        elif kind=='carillon':
            self.frost(at,.211*a,p,.77,.92)
            self.pop(at,.336*a,p,.73)
            self.pressure(at+.011,.176*a,p,.39,False)
            for i,(h,pan) in enumerate([(1661,.13),(1318.51,-.391),(987.76,.611),(659.26,-.819)]):
                self.crystal(at+.006+i*.029,.087*a/(1+.21*i),pan,h,.73+.13*i)
            for x in (-1,1):
                self.splinter(at+.063,.137*a,x*.531,.497)
        elif kind=='substrate':
            self.stone(at,.284*a,p,1.11)
            self.pressure(at+.009,.204*a,p,.47,False)
            self.thud(at,.371*a,p,1.236,base=96)
            self.brass(at+.031,.131*a,(p,.17),.47,.749)
            self.ignition(at-.023,.125*a,p,.218)
            self.stone(at+.108,.081*a,p+.26,.51)
        elif kind=='elbow':
            self.slap(at,.591*a,p,.71)
            self.thud(at+.004,.348*a,p,.73)
            self.pull(at-.043,.081*a,p,.932)
        elif kind=='heel':
            self.shear(at-.093,.131*a,sweep,.217,.751)
            self.thud(at,.737*a,p,1.37)
            self.pop(at+.001,.68*a,p,.8)
            self.ignition(at+.021,.174*a,p,.371)
            self.wake(at,p,.083*a)
        elif kind in ('wrist','knock'):
            self.pull(at-.014,.113*a,p,1.64)
            self.pop(at,.534*a,p,.554)
            self.thud(at+.011,.337*a,p,.516,base=self.rand(126,168))
            if kind=='wrist':
                self.crystal(at+.014,.069*a,p-.14,self.rand(2200,3117),.47)
        elif kind=='clasp':
            self.slap(at,.559*a,p,1.)
            self.thud(at+.002,.412*a,p,.956)
            self.fabric(at+.072,.191*a,p,.758)
            self.pull(at+.01,.107*a,p,.714)
        elif kind=='drum':
            self.pull(at-.046,.097*a,p,.844)
            self.slap(at,.318*a,p,.77)
            self.pop(at+.009,.239*a,p+.13,.532)
            self.skitter(at+.039,.224,.213*a,p)
        elif kind=='conduct':
            self.frost(at,.133*a,p,.716,.88)
            self.boil(at-.023,.531,.166*a,sweep,True)
            self.pressure(at,.219*a,p,.47,False)
            self.arc(at,.153*a,sweep,.27)
            self.pearlescent(at+.011,.081*a,p,739.99,.57)
        elif kind=='thunder':
            self.thunder(at,.287*a,p,.84)
            self.crystal(at+.036,.091*a,sweep,1318.5,.714)
            self.boil(at+.041,.494,.103*a,sweep)
            self.sub(at+.002,.336*a,p,1.086)
        elif kind=='rend':
            self.pull(at+.001,.117*a,p,.553)
            self.flashover(at+.005,.091*a,(-.28,.31),.62)
            self.slap(at,.278*a,p,1.297)
        # Heat. A light spark does not get the reservoir of a large eruption.
        elif kind in ('spark','ember'):
            small=kind=='spark'
            self.ignition(at,(.193 if small else .297)*a,p,.19 if small else .327)
            if small:
                self.arc(at+.004,.131*a,sweep,.136)
                self.slap(at+.012,.213*a,p,.451)
            else:
                self.charcoal(at+.034,.327,.117*a,sweep)
                self.pressure(at,.151*a,p,.411,False)
        elif kind in ('flare','eruption'):
            big=kind=='eruption'
            self.flashover(at,.114*a,sweep,.579 if big else .241)
            self.ignition(at,.302*a,p,.794 if big else .439,big)
            self.sub(at+.007,.529*a,p,1.38 if big else .746)
            self.pop(at,.337*a,p,1.07)
            self.rumble(at+.073,.241*a,p,1.91 if big else .721)
            if big:
                self.stone(at+.016,.29*a,p,1.427)
                self.water(at+.087,1.036,.206*a,p)
            else:
                self.shear(at+.061,.114*a,sweep,.294,.57)
        # Ice. Shards, wind and brittle clicks trade the foreground.
        elif kind in ('split','chip','splinter','ricochet','perch'):
            bend={'split':.819,'chip':.581,'splinter':1.311,'ricochet':.684,'perch':1.059}[kind]
            self.frost(at,.246*a,p,bend,.873)
            if kind=='splinter':
                self.thud(at+.005,.467*a,p,1.091)
                self.splinter(at+.048,.16*a,p,.84)
            if kind=='split':
                self.shear(at+.021,.131*a,sweep,.284,1.37,1)
            if kind=='ricochet':
                self.shear(at+.042,.157*a,sweep,.284,1.133)
                self.crystal(at+.008,.099*a,p,self.rand(1153,2193),1.12)
            if kind=='perch':
                self.pull(at-.009,.162*a,p)
                self.boil(at+.028,.529,.101*a,p)
                self.pressure(at,.213*a,p,.485,False)
        elif kind.startswith('pane'):
            # Three panes, three different modes of a sheet of ice. Each
            # deeper register also has a wider scatter of falling fragments.
            idx=int(kind[-1])-1
            self.frost(at,.194*a,p,(.638,.893,1.41)[idx],.827+idx*.313)
            self.crystal(at+.002,.137*a,p,(1479.98,987.77,622.25)[idx],.76+.124*idx)
            self.pressure(at,.128*a+.036*idx,p,.33+.183*idx,idx==2)
            for k in (-1,1):
                self.splinter(at+self.rand(.014,.053),(.161+.05*idx)*a,.46*p+.369*k,.41+.17*idx)
            if idx==2:
                self.sub(at,.311*a,p,1.124)
                self.tide(at+.033,.11*a,(p,-.61),.461)
                self.shear(at+.076,.104*a,(-.71,.194),.52,.68)
        elif kind=='quill':
            self.pull(at-.013,.157*a,p,1.32)
            self.fabric(at-.044,.211*a,p,.971)
            self.slap(at,.249*a,p,.73)
            self.boil(at+.021,.337,.092*a,p)
            self.frost(at+.023,.103*a,p,.571,1.531)
        elif kind in ('icefall','mirror','collapse'):
            self.frost(at,.239*a,p,1.19,1.54)
            self.rumble(at+.051,.138*a,p,1.33)
            if kind=='icefall':
                self.tide(at+.037,.118*a,p,.37)
                self.crystal(at+.012,.128*a,p,740.,1.489)
                self.water(at+.014,.93,.38*a,p,False,1.67)
                self.splinter(at+.053,.347*a,p,1.51)
                self.pressure(at,.283*a,p,1.06)
            if kind=='mirror':
                self.stone(at,.184*a,p,.861)
                self.sub(at+.037,.393*a,p,1.111)
            if kind=='collapse':
                self.pressure(at,.249*a,p,1.01)
        # Rapid exchanges in the water. Air cavities take on the pitch
        # of their own size and the turn of an eddy.
        elif kind in ('koi','gulp','flick','burst','bore','sweep','stream','breach'):
            if kind=='stream':
                self.water(at,.464,.418*a,p,False,1.27)
                self.frost(at,.132*a,p,.76,.72)
                self.tide(at,.065*a,p,.387)
            if kind=='koi':
                self.tide(at,.209*a,p,.539)
                self.water(at,.581,.243*a,p,True,.67)
                self.pearlescent(at+.046,.083*a,p,415.31 if b==193 else 622.25,.43)
            if kind=='gulp':
                self.tide(at,.201*a,p,.238)
                self.pop(at,.361*a,p,.469)
            if kind=='flick':
                self.shear(at,.194*a,sweep,.17,self.rand(.618,1.18))
                self.water(at+.007,.254,.194*a,p,True,.28)
            if kind=='sweep':
                self.shear(at+.018,.179*a,p,.353,.67,1)
                self.pressure(at,.247*a,p,.44,False)
            if kind in ('burst','bore','breach'):
                self.pressure(at,.36*a,p,1.086,True)
                self.water(at-.017,.911,.413*a,p,True,1.38)
                self.tide(at+.021,.186*a,p,.681)
                self.flashover(at,.081*a,p,.417)
                if kind=='bore':
                    self.arc(at+.018,.186*a,sweep,.646)
                    self.slap(at+.006,.354*a,p,1.28)
                if kind=='breach':
                    self.boil(at+.021,.709,.137*a,p)
                    self.crystal(at+.12,.11*a,p,1479.98,2.71)
        # Change of state.
        elif kind in ('steam','extinguish','hiss','boil'):
            fizz=kind=='hiss'
            big=kind=='boil'
            self.boil(at+.004,1.117 if big else .443,.134*a,sweep)
            self.ignition(at,.157*a,p,.289)
            self.water(at+.032,.811 if big else .37,.293*a,p,False,1.13 if big else .51)
            if kind=='extinguish':
                self.frost(at+.016,.107*a,p,.47)
            if not fizz:
                self.pressure(at,.306*a if big else .173*a,p,1.22 if big else .361,big)
            if big:
                self.flashover(at,.145*a,p,.631)
                self.arc(at+.067,.124*a,p,.737)
                self.shear(at+.197,.136*a,(.49,-.57),.641,.591)
        # The two signatures collide. The broadest bass and longest returns
        # are saved for these points.
        elif kind in ('eclipse','join','flash','bind'):
            small=kind=='join'
            lock=kind=='bind'
            heavy=kind=='eclipse'
            if small:
                self.slap(at,.651*a,p,.91)
                self.thud(at+.008,.679*a,p,1.31)
                self.boil(at+.027,.44,.096*a,p)
                self.pearlescent(at+.026,.071*a,p,493.88)
            else:
                self.flashover(at,.163*a,p,.491 if heavy else .294)
                self.pop(at,.453*a,p,.843)
                self.frost(at,.138*a,p,1.04,1.133)
                self.ignition(at+.007,.216*a,p,.429)
                self.rumble(at+.117,.187*a,p,1.413)
            self.pressure(at,.336*a,p,1.178 if heavy else .717,True)
            self.arc(at+.013,.131*a,sweep,.186 if small else .384)
            if lock:
                self.pearlescent(at,.121*a,p,659.26,1.217)
                self.shear(at+.073,.136*a,p,.419,.717,1)
            if heavy:
                self.charcoal(at+.057,.556,.117*a,(0,.76))
                self.boil(at+.037,.466,.123*a,(.03,-.69))
                self.glass(at+.033,1.416,.197*a,p,246.94,True)
                if n['realm']==1:self.water(at+.086,.873,.203*a,p,False,1.6)
        else:
            raise ValueError('Unknown material '+kind)
    def wake(self,at,p,amp):
        t=time(.569)
        v=self.noise(t,83,424)*.791+.35*self.noise(t,380,1910)
        v*=swell(t/t[-1],.83)
        self.excite(at+.017,v,amp,p,.73)
