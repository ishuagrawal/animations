"""Foley from solved 3D pose trajectories and the concert cue sheet."""
from timbre import *

# Beat near a mouth opening, vowel, length, and force. A little pre-lap
# lets the breath drive the motion. Leave space between the two players.
EFFORTS = {
  1: [(43.7,'ah',.349,.128),(47.72,'kh',.187,.123),(59.3,'ha',.211,.139),(76.4,'kh',.179,.111),(94,'he',.272,.123),
    (125.5,'ah',.364,.154),(147,'oh',.263,.143),(163.6,'ha',.415,.148),
    (179.5,'in',.311,.078),(206.3,'oh',.236,.094),(224,'kh',.19,.071),(233.5,'ah',.376,.118),
    (242.3,'kh',.16,.124),(250.9,'ah',.238,.149),(259.2,'oh',.233,.139),
    (271.5,'ha',.267,.123),(275,'kh',.161,.116),(286,'oh',.223,.112),
    (292,'he',.159,.134),(294,'ha',.241,.151),(307.1,'in',.277,.044),(324.8,'ah',.273,.109),
    (328.5,'kh',.167,.119),(334.3,'ha',.321,.149),(346.2,'ah',.418,.167),(353,'he',.267,.11),
    (361.2,'ha',.184,.089),(367,'kh',.165,.113),(375,'ha',.341,.139),
    (381.11,'he',.221,.102),(383.14,'oh',.231,.078),(399.06,'ha',.287,.139),(405.9,'oh',.261,.127),
    (411.16,'in',.196,.061),(413.74,'ha',.203,.132),(415.04,'kh',.196,.114),
    (420.35,'ha',.17,.083),(425.18,'ah',.241,.164),(429.04,'kh',.145,.091),(433.11,'he',.147,.097),
    (437.39,'oh',.243,.111),(439.03,'kh',.206,.091),(440.91,'in',.191,.053),
    (446.04,'he',.143,.059),(452.1,'kh',.141,.05),
    (457.217,'he',.289,.123),(460.43,'kh',.189,.077),(463.1,'ha',.271,.134),(466.87,'ah',.247,.157),
    (468.878,'he',.203,.084),(470.91,'ha',.24,.133),(473.207,'kh',.167,.067),(474.893,'ah',.211,.127),
    (476.971,'he',.159,.113),(479.291,'kh',.138,.068),(480.914,'ha',.23,.131),(483.27,'oh',.251,.111),
    (484.631,'kh',.187,.094),(485.953,'in',.211,.061),(490.017,'oh',.317,.111),
    (492.07,'in',.191,.052),(493.29,'kh',.17,.062),(495.32,'in',.197,.059),
    (497.06,'ha',.316,.124),(501.63,'in',.193,.036)],
 -1: [(43.7,'in',.331,.094),(57.4,'he',.213,.117),(85.7,'ha',.248,.141),
    (119.5,'kh',.203,.129),(131.4,'ha',.259,.143),(151.2,'oh',.183,.129),
    (158.8,'ah',.311,.139),(170.6,'in',.413,.088),(209.8,'he',.264,.099),
    (219.6,'ha',.241,.127),(241,'he',.157,.107),(243.2,'ha',.236,.131),
    (249.2,'in',.384,.087),(255.9,'he',.215,.098),(261.3,'ah',.311,.131),
    (266.7,'ha',.228,.119),(278,'he',.143,.12),(284,'kh',.221,.118),
    (287.1,'ha',.212,.117),(290.5,'he',.177,.139),(295.1,'ah',.216,.149),
    (308.6,'in',.297,.043),(319.3,'ha',.147,.084),(330.5,'he',.182,.127),
    (341.1,'ha',.213,.109),(353.6,'in',.31,.084),(356.4,'kh',.215,.118),
    (366.51,'he',.141,.101),(371,'ah',.241,.136),(379,'kh',.147,.124),
    (383.17,'ha',.261,.144),(387.12,'kh',.171,.123),(391,'ah',.419,.144),(395.11,'kh',.157,.083),(404.57,'he',.313,.137),
    (410.04,'in',.193,.083),(416.27,'he',.174,.091),(418.94,'ha',.247,.137),
    (423.14,'he',.273,.149),(427.59,'in',.136,.061),(431.11,'ha',.236,.141),
    (435.09,'he',.171,.109),(436.47,'ah',.284,.133),
    (444.02,'he',.139,.059),(448.98,'ha',.184,.077),(453.73,'in',.211,.061),
    (459.067,'ha',.244,.119),(462.19,'in',.131,.062),(463.14,'he',.171,.093),(466.79,'ha',.237,.127),
    (469.14,'kh',.154,.089),(472.867,'he',.184,.134),(474.817,'ha',.199,.113),
    (478.891,'he',.163,.091),(481.239,'kh',.129,.076),(482.927,'ha',.231,.147),
    (485.371,'he',.163,.057),(487.391,'in',.157,.071),(488.133,'ah',.37,.126),(490.814,'kh',.143,.076),
    (491.61,'in',.169,.047),(493.25,'he',.313,.136),(496.92,'ah',.297,.11),
    (502.49,'in',.231,.034)]
}

class Performance(Timbre):
    def bodywork(self,body,side):
        ts=body['sec']
        fps=1/np.median(np.diff(ts))
        b=body['b']
        realm=body['realm']
        def pts(name):
            return np.stack([body[name+q] for q in 'xyz'],1)
        def velocity(p):
            u=np.diff(p,axis=0)*fps
            u[np.diff(realm)!=0]=0
            return (np.vstack([u[0],u])+np.vstack([u,u[-1]]))*.5
        def speed(v):
            return nd.gaussian_filter1d(np.linalg.norm(v,axis=1),max(.39,.017*fps))
        root=pts('body')
        ground=velocity(root)
        v=speed(ground).clip(0,21)
        close=1/(.78+.073*body['range'])
        pan=nd.gaussian_filter1d(body['pan'],.047*fps).clip(-.88,.88)
        def peaks(z,threshold,seconds):
            return sig.find_peaks(z,prominence=threshold*.46,height=threshold,distance=max(1,int(fps*seconds)))[0]
        def sweep(i,d):
            u=.067*np.dot(pts_x[i],d)
            shift=.65*np.tanh(u*1.56)
            return pan[i]-.83*shift,pan[i]+shift
        pts_x=pts('screen')
        toward=pts('toward')
        # Separate passes of the whole body from the motion of an extremity
        # relative to the thorax. A fast ride should not fire every limb.
        for i in peaks(v,7.82,.44):
            at=ts[i]
            if at>self.duration:break
            vel=ground[i]
            strength=(.413+.523*ramp((v[i]-7.)/10.))*close[i]
            thru=np.dot(vel,toward[i])
            pan_lr=sweep(i,vel)
            if v[i]>15.8:
                self.wake(at-.171,pan_lr,.121*strength)
            if abs(thru)>4.1:
                self.shear(at,.107*strength,pan_lr,self.rand(.381,.677),self.rand(.42,.717),-1 if thru>0 else 1)
            else:
                self.zip(at,self.rand(.371,.711),.224*strength,pan_lr,self.rand(.412,.783),.086)
            self.fabric(at+.047,.117*strength,pan_lr,self.rand(.64,1.09))
        limbs=np.stack([velocity(pts(name)-root) for name in ('palm','other','boot','heel')])
        energy=np.stack([speed(limbs[k])*(.857 if k>1 else 1) for k in range(4)])
        strikes=energy.max(0)
        for i in peaks(strikes,3.417,.174):
            at=ts[i]
            if at>self.duration:break
            k=energy[:,i].argmax()
            flick=limbs[k,i]
            pan_lr=sweep(i,flick+.173*ground[i])
            advance=np.dot(flick,toward[i])
            h=strikes[i]
            reach=ramp((h-3.)/7.1)
            level=(.398+.627*reach)*close[i]
            if 439.61<b[i]<455.14:
                # Separate the detail of each answered note from the bed of
                # sleeve air. On the heel arc the larger sweep can return.
                level*=.59 if 448.5<=b[i]<=450.28 else .347
            if 32.37<=b[i]<38.79 and k>=2:level*=.466
            wet=realm[i]==3
            if wet:level*=.66
            # A broad hem lags a boot. A cuff or silk streamer can snap
            # before a hand changes direction.
            if k>=2:
                self.fabric(at-.012,.179*level,pan_lr,self.rand(.68,1.02))
                if h>7.45:
                    self.zip(at+.011,.293,.204*level,pan_lr,self.rand(.568,.89),.157)
                elif abs(advance)>4.7:
                    self.pull(at-.037,.061*level,pan_lr,.723)
            elif h<5.41:
                self.fabric(at-.044,.224*level,pan_lr,self.rand(1.02,1.47))
            else:
                self.pull(at-self.rand(.016,.051),.085*level,pan_lr,self.rand(.841,1.73))
                if h>7.23 and abs(advance)>1.68:
                    self.shear(at,.096*level,pan_lr,.196,self.rand(.937,1.26),-1 if advance>0 else 1)
                elif body['charge'][i]>.57:
                    if side==1:self.charcoal(at+.014,.172,.048*level,pan_lr)
                    else:self.boil(at-.063,.164,.046*level,pan_lr,advance<0)
        mouths=peaks(body['mouth'],.256,.32)
        sung=[]
        for beat,vowel,length,gain in EFFORTS[side]:
            if beat>b[-1]+.1 or len(mouths)==0:continue
            i=mouths[np.argmin(np.abs(b[mouths]-beat))]
            if abs(beat-b[i])>.34:continue
            sung.append(ts[i])
            self.effort(ts[i]-.011,length,gain*(.57+.419*close[i]),pan[i],side,vowel)
        for i in mouths:
            if body['mouth'][i]<.398 or any(abs(ts[i]-t)<.58 for t in sung):continue
            if b[i]<40 or self.rand()<.58:continue
            d=self.rand(.147,.281)
            self.impatience(ts[i]-.467*d,d,close[i]*.0321,pan[i],side,True)
        return v,pan,close
    def lake_run(self,at,side,step,pan,power):
        # Each quarter is one impact from each runner. Alternate the
        # dominant foot with the camera. Let the bass note through and
        # scatter the small particles on the following sixteenth.
        hot=side>0
        lead=hot==(step<2 or step>=4)
        strength=(.877 if lead else .433)*(1.13 if not step%2 else .91)*power
        t=time(.166)
        toe=self.noise(t,198,987)*env(t,.019,.00041)
        knock=fm(t,self.rand(292.,354.),self.rand(101.,147.),.019)*env(t,.054,.0009)
        whip=self.noise(t,2321,8116)*env(t,.021,.0037)
        s=.51*toe+.769*knock+(.153 if hot else .29)*whip
        self.excite(at,s,.123*strength,pan,.24)
        v=time(.267)
        spray=self.noise(v,691,3713)
        wake=self.noise(v,120,679)
        skid=(.311*spray+.681*wake)*swell(v/v[-1],1.717)
        skid*=.69+.287*self.drift(v,61)
        for j in range(7 if hot else 13):
            a=time(self.rand(.021,.063))
            pitch=self.rand(646,3511)
            y=fm(a,pitch,pitch*1.43,.027)*env(a,.0081,.00048)
            place(skid,y*self.rand(.113,.381),self.rand(.019,.192))
        self.excite(at+.009,skid,.046*strength,(pan,pan-.14*side),.31)
        if hot and step in (0,4,6):
            self.charcoal(at+.009,.144,.039*strength,pan)
        if side<0 and step in (2,3,5):
            self.crystal(at+.029,.041*strength,pan,1396.91 if step%2 else 1108.73,.39)
    def step(self,n,p,w):
        b=n['beat'];s=int(n['color'])
        at=n['time'];realm=n['realm']
        if realm==1:
            paired=32.48<=b<=38.51
            if paired:
                p=np.clip(p*.64-.34*s,-.81,.81)
                if s<0:at+=.014
                self.lake_run(at,s,round(b-32.5),p,w)
                self.cue(at,w*.19,.081)
                return
            m=1.
            if b>=153:
                self.water(at-.022,.36,.321*w,p,False,1.26)
                self.boil(at+.007,.251,.056*w,p)
                self.tide(at,.125*w,p,.29)
            elif w>1.:
                self.thud(at,.414*w,p,1.07)
                self.stone(at,.135*w,p,.75)
                self.water(at+.002,.581,.237*w,p,False,1.138)
                self.sub(at,.186*w,p,.667)
            else:
                self.fabric(at-.042,.114*w,p,1.464)
                self.pop(at,.246*w*m,p,.663)
                self.thud(at+.003,.174*w*m,p,.572)
                self.water(at+.011,self.rand(.211,.449),.206*w*m,p,False,.47)
                if s==1:
                    if b>=32:self.boil(at+.023,.253,.101*w,p)
                    self.charcoal(at+.014,.173,.049*w,p)
                else:
                    self.frost(at+.003,.117*w*m,p,self.rand(.526,.78),.583)
            self.cue(at,w*.31,.086)
        elif realm==2:
            self.fabric(at-.036,.208*w,p)
            if s>0:
                self.stone(at,.176*w,p,.476+.073*(b-236.5))
                self.pull(at+.012,.052*w,p,.92)
            else:
                self.frost(at,.146*w,p,.88-.05*(b-252.5),.731)
        elif realm==4:
            # The drum model supplies the hit and the low end.
            self.fabric(at-.033,.176*w,p,1.211)
            self.pop(at,.149*w,p,.46)
            if w>.71:self.pull(at+.007,.058*w,p,.921)
        elif realm==5 and b>=427:
            hush=.44 if 439.17<b<455 else 1.
            self.fabric(at-.021,.134*w*hush,p,1.227)
            self.thud(at,.211*w*hush,p,.56,base=self.rand(148.,219.))
            self.brass(at+.005,.074*w*hush,p,.224,self.rand(1.47,1.57))
            if s<0 and b<433:
                self.frost(at+.007,.083*w,p,.417,.47)
            elif b>438:
                self.stone(at+.009,.063*w*hush,p,.41)
        elif realm==5:
            if s==1:
                self.pressure(at,.182*w,p,.467,False)
                self.ignition(at+.006,.154*w,p,.334)
            else:
                self.frost(at,.147*w,p,.46,.57)
                self.boil(at+.003,.221,.094*w,p)
                self.crystal(at+.009,.078*w,p,self.rand(1833,2844),.461)
            self.fabric(at-.023,.241*w,p,.78)
        else:
            self.foot(at,.282*w,p,.71,False)
    def conjure(self,n,p,w):
        b=n['beat'];s=int(n['color']);at=n['time']
        call=n['kind']=='call'
        span=1.211 if call else self.rand(.22,.493)
        along=(p-.23*s,p+.37*s)
        if call and b<16:
            if s>0:
                self.ignition(at-.027,.129,p,.319)
                self.fire(at+.039,.937,.113,(.137,.263),True)
                self.pull(self.sec(10.973),.039,.361,1.867)
            else:
                self.water(at-.314,.447,.107,p,True,.617)
                self.tide(at-.023,.066,(-.317,-.06),.347)
                self.pearlescent(at+.057,.033,-.211,987.76,.688)
            return
        if call:
            self.charge(at,span*.67,.214*w,p,s)
            self.sub(at,.384*w,p,1.23)
        elif b<188 or b>200:
            self.pull(at-.029,.071*w,p,.934)
        if s>0:
            if call:
                self.flashover(at,.146*w,along,.473)
                self.ignition(at,.261*w,p,.77,True)
                self.fire(at+.041,span,.243*w,p)
            elif b in (74.5,75.5,76.5) or 315<=b<316:
                self.ignition(at,.16*w,p,.164+.036*(b%3))
                self.arc(at+.011,.109*w,along,.158)
            else:
                self.ignition(at,.196*w,p,span)
                self.charcoal(at+.074,.367,.101*w,along)
        elif n['realm']==3:
            self.pearlescent(at,.082*w,p,311.13+103*(b%2),.62)
            self.tide(at,.146*w,p,.417)
            self.water(at,.63,.201*w,p,True,.617)
        elif call:
            self.frost(at,.213*w,p,1.071,1.491)
            self.water(at-.033,.776,.262*w,p,False,1.113)
            self.pearlescent(at,.091*w,p,987.76,1.13)
        elif b<25 or 108<b<160:
            self.water(at,span,.283*w,p,False,.663)
            self.frost(at,.157*w,p,.761,.937)
            self.boil(at-.147,.166,.091*w,p,True)
        else:
            self.crystal(at,.132*w,p,self.rand(913,1738),.87)
            self.splinter(at+.007,.246*w,p,span*1.7)
            self.shear(at+.019,.102*w,along,.198,1.348)
        self.cue(at,(.65 if call else .32)*w,.16)
