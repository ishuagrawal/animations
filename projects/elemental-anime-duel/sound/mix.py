"""Generate the score-aligned stereo effects stem, mix and production audio."""
from soundtrack import Soundtrack
from foley import *
from argparse import ArgumentParser
from subprocess import run,PIPE
import sys

def decode(seconds):
    read=run(['ffmpeg','-v','error','-i','music/Orchestra.flac','-t',str(seconds),'-ac','2','-ar',str(FS),'-f','f32le','-'],check=True,stdout=PIPE)
    return np.frombuffer(read.stdout,dtype=np.float32).reshape(-1,2)

def save(path,x):
    run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(FS),'-i','-','-c:a','pcm_s24le',str(path)],input=np.asarray(x,dtype='<f4').tobytes(),check=True)

def dynamics(x,threshold=-17,ratio=2,attack=.004,release=.109):
    """Linked peak compressor, 1 ms control rate with a smooth lookahead."""
    step=FS//1000
    y=np.max(np.abs(x),1)
    frames=int(math.ceil(len(y)/step))
    p=np.pad(y,(0,frames*step-len(y))).reshape(-1,step).max(1)
    p=nd.maximum_filter1d(p,1+round(attack*2000))
    over=20*np.log10(p+1.e-9)-threshold
    duck=(1-1/ratio)*np.logaddexp(0,over*.75)/.75
    step_up,step_down=np.exp(-.001/np.array([attack,release]))
    gain=0
    for i,v in enumerate(duck):
        a=step_up if v>gain else step_down
        gain=v+(gain-v)*a
        duck[i]=gain
    return x*np.interp(np.arange(len(x))/step,np.arange(frames),db(-duck))[:,None]

def master(x):
    x=dynamics(x,-6.25,3.4,.002,.084)
    # Round peaks without shaving the onset off every transient.
    z=np.abs(x)
    y=np.minimum(z,.62)+.25*sat(np.maximum(0,z-.62)/.25)
    return np.sign(x)*y

def mix(seconds,mg,fg,stem,output,cache=False):
    n=samples(seconds)
    path=Path('build')
    if cache:
        raw=np.load(path/'sound.npy');acc=np.load(path/'side.npy')
        assert len(raw)==n
    else:
        raw,acc=Soundtrack(seconds).run()
        if seconds<=190.501:
            np.save(path/'sound.npy',raw);np.save(path/'side.npy',acc)
    music=decode(seconds)
    assert len(music)==n
    # A modest midrange notch makes room for the pitched instrument section.
    fx=filt(raw,27,18200)
    fx-=.137*filt(fx,702,2860)
    fx=dynamics(fx,-11.,2.47,.004,.089)*db(fg)
    fc=np.ones(n)
    fc[:round(.13*FS)]*=ramp(np.linspace(0,1,round(.13*FS)))
    if seconds>=190.499:fc[-round(1.92*FS):]*=ramp(np.linspace(1,0,round(1.92*FS)))
    # Fader rides marked against the returning phrases. Let the orchestra lead
    # when string attacks come down to a near-whisper or recede to a shimmer.
    timeline=np.genfromtxt('music/pulse.csv',delimiter=',',names=True)
    curve = [(0,-1.4),(5,-1.41),(8,-1.21),(10.31,-2.21),(15.24,-1.74),(17.87,-.24),
             (20.08,-1.19),(23,-.09),(25.71,-.72),(28,0),(30,0),(31.41,-2.17),
             (32.5,-5.27),(37.819,-5.39),(40.43,-4.61),(43.93,-2.19),(44.832,-.37),
             (47.75,-2),(49.17,-3.61),(55.742,-3.17),(58.9,-1.49),(60.74,0),
             (64.41,0),(67,.37),(73.56,-.49),(78,-.18),(82,-.63),(93,-.29),(95.719,0),
             (96.114,-2.33),(99.44,-3.27),(109.58,-3.46),(111.68,-5.13),(116.81,-5.47),
             (121.147,-4.37),(123.73,-2.761),(124.861,-.43),(127.39,-1.39),(129.13,-3.26),
             (134.91,-3.76),(139.17,-2.9),(141.33,0),(144.267,-.19),(149,.38),(157,0),
             (163.89,-.09),(166.1,-.75),(167.47,-3.46),(170.736,-4.29),
             (175.02,-3.57),(176.23,-6.734),(181.2,-6.59),(188.87,-7.23),
             (192.33,-5.91),(197.6,-5.391),(204.26,-5.63),(210,-5.33),
             (218.543,-5.16),(225.94,-3.587),(231.88,-2.731),(233,.17),
             (236.1,0),(240.41,-.73),(245.71,-.9),(248.46,0),(257,-.36),
             (263.81,-.076),(269,.14),(285,.38),(294.86,.02),(296.33,-1.67),
             (299.174,-2.873),(303.4,-2.536),(310.1,-2.396),(313.4,-2.981),
             (319,-4.734),(321.53,-5.67),(324.51,-1.237),(325,.1),(329,-.41),
             (335,-.18),(340,-.671),(342.19,.46),(355.9,.59),(358.736,.159),
             (360,-2.931),(362.1,-2.36),(365.971,-.511),(367,.51),(369,-1.13),
             (370.21,-2.46),(371.04,.396),(374.046,-1.896),(374.906,.137),
             (379,.83),(383.617,.56),(386.191,-1.476),(387.773,-.93),(390.379,.57),
             (393,.581),(397.514,.116),(402.79,.491),(405.7,.91),(407.07,-1.36),
             (408,-3.76),(411,-3.31),(414.74,.37),(418,-.82),(420,.57),
             (428,.74),(433,-.28),(438,.36),(439.91,-2.7),(443.817,-4.161),
             (448,-3.711),(451.313,-4.71),(452.811,-6.291),(454.72,-5.19),
             (455,-3.11),(458.84,-1.07),(460.81,-.931),(464,.41),(476,.77),(483,.381),(484,-2.63),
             (487,-1.16),(489,-.33),(491,.383),(494,.237),(496,.446),
             (497,.21),(499,-.241),(502.83,-1.11),(505,-2.19),(507,-1.43)]
    count,volume=zip(*curve)
    ride=np.interp(np.arange(n)/FS,np.interp(count,timeline['count'],timeline['seconds']),volume)
    fx*=(fc*db(ride))[:,None]

    # Use a fixed detector tap before the final fader. Otherwise lowering
    # the orchestra automatically pulls the practical sounds down with it.
    reference_gain=2.13
    music=music*db(reference_gain)
    if seconds>=188.52:
        # The posted audio cuts off above the room floor. Taper its last 105 ms.
        lt=round(188.52*FS)
        music[lt-5040:lt]*=ramp(np.linspace(1,0,5040))[:,None]
    # Give the quiet gallop room, especially when 24 footsteps and a
    # low string ostinato share an entrance. Follow phrase-level energy
    # on both buses. Leave short spikes intact.
    def meter(x):
        block=FS//100
        power=np.mean(x*x,axis=1)
        p=np.pad(power,(0,(-len(x))%block)).reshape(-1,block).mean(1)
        fast=nd.gaussian_filter1d(p,8)
        slow=nd.gaussian_filter1d(p,21)
        return 10*np.log10(.48*slow+.52*fast+1e-10)
    band=meter(music); impact=meter(fx)
    active=ramp((band+53)/12)
    mask=np.minimum(1.26,acc)
    quieter=np.clip(.531*(-band-22.7),0,8.05)*active
    # Work below the score in the lightest phrases. Allow occasional
    # accents to lead without filling the pauses with background hiss.
    over=impact-(band+quieter)+3.46
    contain=np.clip((.75+.146*ramp((-band-27)/8))*over,0,8.36)*active
    control=nd.gaussian_filter1d(contain,5.2)
    dates=(np.arange(len(control))+.5)*(FS//100)
    music*=db(np.interp(np.arange(n),dates,nd.gaussian_filter1d(quieter,5)))[:,None]
    fx*=db(-np.interp(np.arange(n),dates,control))[:,None]
    if stem is not None:save(stem,master(fx))
    # The production mix favours on-screen sound. Under a sustained tutti
    # the fader settles a little further. The woodwind replies can stay
    # delicate without disappearing behind a sleeve. Never change tempo.
    brass=ramp((band+20.5)/6.9)
    hush=ramp((-band-24.0)/9.1)
    trim=mg-reference_gain-1.19*brass+1.48*hush
    trim=nd.gaussian_filter1d(trim,17)
    # A short, smoothly releasing dip at a marked point of contact leaves
    # the onset above the orchestra. Avoid following individual bow strokes.
    dip=1.97*mask
    music*=db(np.interp(np.arange(n),dates,trim)-dip)[:,None]
    save(path/'concert-fader.wav',music)
    final=master(music+fx)
    print('L/R summed RMS(dBFS) | music %.1f  fx %.1f  mix %.1f  range %.3f..%.3f'%(20*np.log10(rms(music)),20*np.log10(rms(fx)),20*np.log10(rms(final)),min(final[:,0]),max(final[:,0])))
    if not np.all(np.isfinite(final)):raise ArithmeticError
    save(output,final)
if __name__=='__main__':
    p=ArgumentParser()
    p.add_argument('--length',type=float,default=190.5)
    p.add_argument('--concert',type=float,default=-3.07,help='Orchestra trim in dB ahead of phrase and impact rides')
    p.add_argument('--foley',type=float,default=-.25)
    p.add_argument('--stem',default='build/effects.wav')
    p.add_argument('--out',default='build/mix.wav')
    p.add_argument('--remix',action='store_true')
    a=p.parse_args()
    mix(a.length,a.concert,a.foley,a.stem,a.out,a.remix)
