"""Take "plant": a sewage works seen from inside its water. Travel is +X, water surface z=0, metres.
Inlet channel with its bar screen, aeration tank (diffuser grid, bubble columns), penstock gate, ultraviolet channel, outfall pipe with day at the end.
Almost everything here is water, light, air bubbles and glass, which a general renderer does slowly and with noise. So this set carries its own renderer:
a Metal compute program (SHADER below, run through a 60-line runner, HOST) that solves exactly these things: light shafts focused by the real waves above, shadowed
by the screen and by the bubble clouds; millions of moving bubbles, near ones as refracting air bodies; quartz sleeves, steel, concrete and the free surface traced exactly;
true motion blur and lens blur. No Blender needed:
    .venv/bin/python -m sets.plant OUTDIR SCALE SPP FRAMES        writes the same f00000.exr + .npz as blender/film.py   (FRAMES 120 | 0:336:4 | 1,2,3)
    .venv/bin/python -m sets.plant join                           re-reads the camera of takes/dawn.py, so that frame NF-OVER+k here is frame k there
takes/plant.py wraps the same picture for film.py."""
import numpy as np, os, sys, time, math, ctypes as C, subprocess, hashlib
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); CACHE=ROOT+'/cache/sets/plant_rt'; FPS=24; NF=336
sstep=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def gsm(a,sig): n=int(4*sig)+1; k=np.exp(-.5*(np.arange(-n,n+1)/sig)**2); k/=k.sum(); return np.convolve(np.pad(a,n,'edge'),k,'valid')
# ------------------------------------------------------------ places along x
GAP=0.; XC=31.; B1A,B1N=32.7,10; B2A,B2N=41.4,3; XE=50.8; OVER=12     # bar screen, end wall with the gate, upright lamps, lamps along the stream, mouth of the outfall pipe; frames shared with "dawn"
XA=XE+4.9                                                             # where the lens is on the first shared frame
SIDE=os.environ.get('SIDE','')                                       # below: the lens stays under the falling surface, for the frames in which the water line crosses the window
JOIN=CACHE+'/join.json'                                               # dawn's camera around its first frames, relative to the pipe mouth on the axis
def readjoin(exr=None):
    """exr: a rendered frame 0 of dawn (linear), from which the colour of the day in the pipe mouth is taken; without it the last known one stays."""
    import json; sys.path[:0]=[ROOT]; import takes.dawn as D, layouts.dawn as L; R=[]
    def key(g):
        q=D.camera(g); p=np.array(q['pos'],float); p[2]-=L.ZC; d=np.array(q['dir'],float); d/=np.linalg.norm(d); r=np.cross(d,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,d); up=np.array(q['up'],float); return np.array([*p,np.arctan2(d[1],d[0]),np.arcsin(d[2]),np.arctan2(up@r,up@u),q['fov'],D.exposure(g),D.shutter(g)],float)
    k0=key(0.); s0=(key(.5)-key(0.))/.5; s0[6:]=0
    for g in np.arange(-24,30.5,.5): k=key(g) if g>=0 else k0-s0*8*(1-np.exp(g/8)); k[0]=k[0] if g>=0 else k0[0]+s0[0]*g; R.append([float(g),*map(float,k)])   # before its first frame dawn has no camera: ease on backwards with the same speeds
    day=[float(x) for x in DAYC]
    if exr: import OpenEXR; a=np.asarray(OpenEXR.File(exr,separate_channels=False).channels()['RGB'].pixels,np.float32); l=a.sum(2); day=[float(x) for x in np.median(a[l>.6*np.percentile(l,99.8)],0)]
    os.makedirs(CACHE,exist_ok=True); json.dump(dict(cam=R,day=day),open(JOIN,'w')); print('join read:',len(R),'keys, day',np.round(day,3))
DAYC=(2.322,.787,.291)
try: import json; _j=json.load(open(JOIN)); _J=np.array(_j['cam']); DAYC=_j['day']
except Exception: _g=np.arange(-24,30.5,.5); _J=np.stack([_g,-11.306+_g/6,0*_g,0*_g-.518,0*_g+.0076,0*_g-.0151,0*_g+.0137,0*_g+104,0*_g+2.5,0*_g+.3],1)
XM=XA-float(np.interp(0,_J[:,0],_J[:,1]))                             # pipe mouth, day
# ------------------------------------------------------------ the ride: speed over time, then side, height and gaze over distance
TJ=(NF-OVER)/FPS; _t=np.arange(-2,NF/FPS+1.5,1/240); _ij=lambda t:int(round((t+2)*240))
_V=lambda k: gsm(np.interp(_t,[-2,-1.2,-.8,-.4,0,.5,1.2,2.2,3.2,4.4,7.2,8.6,9.6,10.6,11.5,12.2,12.7,13.2,15.5],[6.4,6.4,5.4,4.0,3.1,2.6,2.4,2.4,2.7,k,k*1.04,4.4,4.4,5.0,6.2,6.4,5.2,4.0,4.0]),60)
_len=lambda k:(lambda x:x[_ij(TJ)]-x[_ij(0)])(np.cumsum(_V(k))/240)
_k=6.040000000000003                                                              # cruising speed, m/s
_v=_V(_k); _x=np.cumsum(_v)/240; _x-=np.interp(TJ,_t,_x)-XA
def _kn(xs,ys,s): return gsm(np.interp(_x,xs,ys),s)
_y=_kn([-16,-9,-2,2,8,14,20,25,30,34,40,45,50],[.30,.25,0,0,-.4,-1.0,-.9,-.4,0,0,.10,-.10,0],100)
_z=_kn([-16,-13,-11,-9.3,-7.5,0,8,14,20,26,30.5,33.5,40,46,XE],[-6.6,-9.6,-11.55,-12.5,-12.72,-12.4,-11.9,-10.4,-6.9,-3.3,-1.35,-1.12,-1.05,-1.0,-.98],100)
_q=np.maximum(_x-XE,0); _z=np.where(_x>XE,_z-.638*(1-np.exp(-(_q/1.75)**1.7)),_z); _z=gsm(_z,22)
_d=np.stack([_v,np.gradient(_y,1/240),np.gradient(_z,1/240)],1); _d=np.stack([gsm(_d[:,i],50) for i in range(3)],1)
_pit=gsm(np.interp(_t,[-1.1,-.75,-.3,.2,.7,1.4,3,4.2,6,7.6,8.8,10,12,13,15],[-14,-12,-6,1,4,5,5,5,2,-2,-1,1,1,4,0]),90)
_yaw=gsm(np.interp(_t,[-1.2,0,1.6,3.2,5,6.8,8.2,9.4,10.4,11.6,12.6,15],[-1,-3,1.5,2,9,6,-1,-3,4,-3,0,0]),90)
_rol=gsm(np.interp(_t,[-1.2,-.5,0,1.5,2.8,4.6,6.6,8.2,10,11.4,12.6,14],[0,-4,-6,4,-2,7,-7,5,-5,6,-2,0]),100)
_fov=gsm(np.interp(_t,[-1,0,3,5,9,11.4,12.6,14],[104,97,100,102,101,107,105,104]),80)
def _own(t):
    g=lambda a: float(np.interp(t,_t,a)); p=np.array([g(_x),g(_y),g(_z)]); d=np.array([g(_d[:,i]) for i in range(3)]); d/=np.linalg.norm(d); return p,np.arctan2(d[1],d[0])*.8+np.radians(g(_yaw)),np.arcsin(d[2])*.75+np.radians(g(_pit)),np.radians(g(_rol)),g(_fov)
def cam(t):
    p,az,el,ro,fov=_own(t); w=float(sstep(TJ-.75,TJ-.02,t)); w=w*w*(3-2*w)
    if w>0: j=[float(np.interp((t-TJ)*FPS,_J[:,0],_J[:,i])) for i in range(10)]; mx=lambda a,b:a+(b-a)*w; p=mx(p,np.array([XM+j[1],j[2],j[3]-1.1])); az,el,ro,fov=mx(az,j[4]),mx(el,j[5]),mx(ro,j[6]),mx(fov,j[7])
    if SIDE and p[0]>XE: z=-1.70+1.5*math.exp(-max(p[0]-XE,0)/.90); p=np.array([p[0],p[1],min(p[2],z-.16)])
    d=np.array([np.cos(el)*np.cos(az),np.cos(el)*np.sin(az),np.sin(el)]); r=np.cross(d,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,d); return p,d,u*np.cos(ro)+r*np.sin(ro),fov,float(np.interp(t,_t,_v))
def shutter(f): return float(.17+.07*sstep(76,110,f)+.06*sstep(236,262,f)-.09*sstep(282,292,f)+.09*sstep(304,316,f))
_ev=gsm(np.interp(np.arange(-40,NF+40),[-20,0,18,34,60,84,120,150,176,200,232,262,284,294,302,312,324],[.45,.45,.45,.35,.35,.15,.1,.05,-.05,0,-.1,-.05,.25,1.0,1.7,2.3,2.5]),5)
def exposure(f): return float(np.interp(f,np.arange(-40,NF+40),_ev))   # stops: up out of the black, nearly constant, then the eye opens in the dark pipe to where "dawn" starts
# ------------------------------------------------------------ what stands and floats where
SD=np.array([-.69,-.06,-.72]); SD/=np.linalg.norm(SD)                                # travel of the light under water: from ahead and above
_s=-SD; _h=np.hypot(_s[0],_s[1])*1.333; SAIR=np.array([_s[0]*1.333,_s[1]*1.333,math.sqrt(max(1-_h*_h,.0025))])
TUNE=(.35,.020,1.9,0.)                                               # day on the pipe crown near the mouth, mist in the pipe, lamp light on the channel concrete
OBJ=[ # name, type, thousands, 4 rows, clear lane along the ride (m), moment the lane is measured
 ('pillar',0,1300,[16.8,1.5,-14.0,-6.4],[.26,1.25,.36,.22],[.5,.9,0,0],[2,1.1,1.,0],1.6),
 ('galaxy',1,5000,[16.8,1.5,-6.6,9.4],[3.9,2,.08,.16],[.06,-.80,-.05,.15],[0,0,1.,1],0),
 ('forest',4,3600,[4.8,-9.0,-14.01,-.10],[21,13,1.2,1.5],[.5,.18,.045,.07],[0,0,1.0,4],1.5),
 ('curtain',2,700,[28.8,-9.0,28.8,9.0],[-14.0,-.4,.25,.6],[.45,.05,0,0],[0,0,.95,2],1.6),
 ('cloud1',3,500,[23,-4.5,-11,4.],[.55,.10,.10,0],[0,0,0,0],[0,0,1.1,3],1.8),
 ('drift',3,90,[13,0,-7,9],[.30,.18,.0,0],[0,0,0,0],[0,0,1.5,3],1.0)]
NP=sum(o[2] for o in OBJ)*1000
# ------------------------------------------------------------ the renderer
SHADER=r'''#include <metal_stdlib>
using namespace metal;
//UNI
typedef float3 v3; typedef float2 v2; typedef float4 v4;
constexpr sampler Lr(filter::linear,mip_filter::linear,address::repeat); constexpr sampler Lc(filter::linear,mip_filter::linear,address::clamp_to_edge); constexpr sampler Lp(filter::linear,mip_filter::linear,s_address::repeat,t_address::clamp_to_edge);
constant float PI=3.14159265f, TA=14.f, TB=23.7f, TC=3.3f;      // tiles of the wave texture (metres)
struct Rng{ uint s; };
static float rnd(thread Rng& r){ r.s=r.s*747796405u+2891336453u; uint w=((r.s>>((r.s>>28)+4u))^r.s)*277803737u; return float((w>>22)^w)*(1.f/4294967296.f); }
static uint hsh(uint x){ x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16; return x; }
static float h1(int3 i,uint s){ return float(hsh(uint(i.x)*73856093u^hsh(uint(i.y)*19349663u^hsh(uint(i.z)*83492791u^s))))*(1.f/4294967296.f); }
static v2 gauss(thread Rng& r){ float a=sqrt(-2*log(max(rnd(r),1e-7f))),b=2*PI*rnd(r); return a*v2(cos(b),sin(b)); }
static float sst(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.f,1.f); return t*t*(3-2*t); }
static float fres(float c,float n1,float n2){ c=clamp(c,0.f,1.f); float s2=(1-c*c)*n1*n1/(n2*n2); if(s2>=1) return 1; float ct=sqrt(1-s2),a=(n1*c-n2*ct)/(n1*c+n2*ct),b=(n1*ct-n2*c)/(n1*ct+n2*c); return .5f*(a*a+b*b); }
static float hg(float c,float g){ return (1-g*g)/(4*PI*pow(max(1+g*g-2*g*c,1e-4f),1.5f)); }
struct Ctx{ constant Uni& u; texture3d<float> nz; texture2d<float> wav,cau,shd; texture3d<float> lv; texture2d<float> pano,f1,f2; texture3d<float> fx; float dt; };
#define CTX_ARGS constant Uni& u [[buffer(30)]],texture3d<float> nz [[texture(0)]],texture2d<float> wav [[texture(1)]],texture2d<float> cau [[texture(2)]],texture2d<float> shd [[texture(3)]],texture3d<float> lv [[texture(4)]],texture2d<float> pano [[texture(5)]],texture2d<float> f1 [[texture(6)]],texture2d<float> f2 [[texture(7)]],texture3d<float> fx [[texture(8)]]
#define CTX Ctx c{u,nz,wav,cau,shd,lv,pano,f1,f2,fx,0.f}
#define XC c.u.geo.x
#define XE c.u.geo.y
#define XM c.u.pipe.y
#define B1A c.u.bank.x
#define B1N c.u.bank.y
#define B2A c.u.bank.z
#define B2N c.u.bank.w
#define NZ(p) c.nz.sample(Lr,(p),level(0))
// ---------------------------------------------------------------- textures made once or per frame
static float pn(v3 p,int per,uint s){ v3 f=floor(p),w=p-f; int3 i=int3(f); w=w*w*w*(w*(w*6-15)+10); float o=0; for(int k=0;k<8;k++){ int3 q=int3(k&1,(k>>1)&1,k>>2),j=((i+q)%per+per)%per; float a=h1(j,s)*2*PI,z=h1(j,s+77u)*2-1,r=sqrt(1-z*z); v3 g=v3(r*cos(a),r*sin(a),z),e=p-f-v3(q); v3 m=mix(1-w,w,v3(q)); o+=dot(g,e)*m.x*m.y*m.z; } return o; }
kernel void knoise(texture3d<float,access::write> o [[texture(0)]],uint3 g [[thread_position_in_grid]]){ // tileable: fbm low, fbm high, cells, ridged
    v3 p=(v3(g)+.5f)/128.f; float a=0,b=0,r=0,w=1; for(int k=0;k<4;k++){ int n=4<<k; a+=w*pn(p*n,n,k); w*=.5f; } w=1; for(int k=0;k<3;k++){ int n=16<<k; b+=w*pn(p*n,n,k+9); w*=.55f; } w=1; for(int k=0;k<4;k++){ int n=3<<k; r+=w*(1-abs(2.2f*pn(p*n,n,k+21))); w*=.5f; }
    v3 q=p*10; int3 i=int3(floor(q)); float d=9; for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ int3 j=i+int3(x,y,z),m=((j%10)+10)%10; d=min(d,length(v3(j)+v3(h1(m,5),h1(m,6),h1(m,7))-q)); }
    o.write(v4(.5f+.62f*a,.5f+.62f*b,d,r/1.875f),g); }
kernel void kwave(constant Uni& u [[buffer(30)]],constant v4* W [[buffer(0)]],texture2d<float,access::write> o [[texture(0)]],uint2 g [[thread_position_in_grid]]){ // gradient, height, gradient squared (for lost variance)
    v2 p=(v2(g)+.5f)/1024.f; float h=0; v2 s=0; int n=int(u.misc.x); for(int i=0;i<n;i++){ float q=2*PI*dot(W[i].xy,p)+W[i].w; float a=W[i].z; h+=a*cos(q); s-=W[i].xy*(2*PI*a)*sin(q); } s/=TA; o.write(v4(s,h,dot(s,s)),g); }
kernel void kcau(constant Uni& u [[buffer(30)]],device atomic_float* o [[buffer(0)]],texture2d<float> w [[texture(0)]],uint2 g [[thread_position_in_grid]]){ // 2048^2 parallel rays through the surface, counted where they land
    v2 p=(v2(g)+.5f)/2048.f; v2 s=w.sample(Lr,p,level(0)).xy; v2 q=fract(p-s*.25f*u.misc.y/TA)*1024.f-.5f; v2 f=floor(q); v2 e=q-f; int2 i=(int2(f)+1024)%1024; for(int k=0;k<4;k++){ int2 j=(i+int2(k&1,k>>1))%1024; float m=((k&1)?e.x:1-e.x)*((k>>1)?e.y:1-e.y); atomic_fetch_add_explicit(&o[j.y*1024+j.x],m*.25f,memory_order_relaxed); } }
kernel void kcau2(device float* o [[buffer(0)]],texture2d<float,access::write> t [[texture(0)]],uint2 g [[thread_position_in_grid]]){ float s=0,n=0; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ uint2 q=(g+uint2(x+1024,y+1024))%1024; float w=(x?1.f:2.f)*(y?1.f:2.f); s+=w*o[q.y*1024+q.x]; n+=w; } t.write(v4(s/n),g); }
// ---------------------------------------------------------------- light and water of the open part
static v3 key4(float x,v4 a,v4 b,v4 c,v4 d){ return x<b.w?mix(a.xyz,b.xyz,sst(a.w,b.w,x)):x<c.w?mix(b.xyz,c.xyz,sst(b.w,c.w,x)):mix(c.xyz,d.xyz,sst(c.w,d.w,x)); }   // colours placed along x (w = position)
static v3 sunC(thread const Ctx& c,float x){ return key4(x,c.u.sun[0],c.u.sun[1],c.u.sun[2],c.u.sun[3]); }
static v3 sigT(thread const Ctx& c,float x){ return key4(x,c.u.ext[0],c.u.ext[1],c.u.ext[2],c.u.ext[3]); }
static v3 ambC(thread const Ctx& c,v3 p,float up){ v3 lo=key4(p.x,c.u.lo[0],c.u.lo[1],c.u.lo[2],c.u.lo[3]),hi=key4(p.x,c.u.hi[0],c.u.hi[1],c.u.hi[2],c.u.hi[3]); return mix(lo,hi,sst(-1.1f,1.1f,up+.35f+p.z*.03f))*exp(min(p.z,0.f)*.035f); }
static float cauAt(thread const Ctx& c,v2 q,float lod){ float a=c.cau.sample(Lr,q/TA,level(lod)).x,b=c.cau.sample(Lr,v2(q.x*.81f-q.y*.59f,q.x*.59f+q.y*.81f)/TB+.37f,level(lod)).x; return pow(max(a*b,0.f),.85f); }
static v3 sunAt(thread const Ctx& c,v3 p,float lod,v2 j,float soft){ // light of the sun at p: surface focusing, drifting gaps between swells, stones, distance
    v3 sd=c.u.sd.xyz; float k=min(p.z,0.f)/sd.z; v2 q=p.xy-sd.xy*k; float z0=c.shd.sample(Lc,(q+j*(.008f+.004f*k)-c.u.sh0.xy)/c.u.sh0.zw,level(0)).x; float sh=sst(z0+.02f,z0-.3f,p.z)>.5f?0.f:1.f; sh=p.z>z0?1.f:0.f;
    sh*=sst(c.u.geo.x+.3f,c.u.geo.x-.5f,q.x)*sst(2.7f,3.7f,q.x);          // the end wall with the lamp house; the slab over the inlet channel
    float big=NZ(v3(q*.031f,c.u.t.x*.012f)).x*.62f+NZ(v3(q*.083f+.3f,.5f+c.u.t.x*.02f)).x*.38f; big=mix(.10f+2.4f*sst(.44f,.66f,big),1.f,soft);
    float ca=mix(1.f,cauAt(c,q,lod+log2(1+k*.12f)),c.u.misc.z);
    return sunC(c,p.x)*exp(-c.u.sigs.xyz*k)*(sh*big*ca); }
static v3 sky(thread const Ctx& c,v3 d,bool disc){ v3 s=c.u.sair.xyz; float m=max(dot(d,s),0.f),z=max(d.z,0.f); v3 k=mix(c.u.sky0.xyz,c.u.sky1.xyz,pow(z,.55f)); k+=c.u.sky2.xyz*(pow(m,6.f)*.6f+pow(m,60.f)*3.f); if(disc) k+=c.u.sky2.xyz*900.f*sst(.9990f,.99975f,m); return k; }
static float overhead(thread const Ctx& c,v3 p,v3 e){ // what stands above the open tank: the roof slab of the inlet, a grated walkway with its handrails
    if(p.x<3.2f) return .012f; if(e.z<.02f) return 1; float s=1.35f/e.z; v2 q=p.xy+e.xy*s; float b=sst(.66f,.60f,abs(q.x-20.4f)); float o=1-b*.93f; s=2.35f/e.z; q=p.xy+e.xy*s; float x=abs(q.x-20.4f); o*=1-.85f*sst(.045f,.025f,abs(x-.60f)); return o; }
static v3 below(thread const Ctx& c,v3 p,v3 d){ return ambC(c,p,d.z)*.55f; }   // cheap colour of open water, for the pass that makes the panorama
static v3 surf(thread const Ctx& c,v3 p,v3 d,float fp,thread Rng& r,bool pano){ // the surface seen from below
    float la=log2(max(fp*1024.f/TA,.0f)+1e-4f); v4 a=c.wav.sample(Lr,p.xy/TA,level(la)),b=c.wav.sample(Lr,v2(p.x*.62f+p.y*.78f,-p.x*.78f+p.y*.62f)/TB+.2f,level(la-.76f)); v2 gb=v2(b.x*.62f-b.y*.78f,b.x*.78f+b.y*.62f); v2 g=a.xy+gb*.9f; float var=max(a.w-dot(a.xy,a.xy),0.f)+.8f*max(b.w-dot(b.xy,b.xy),0.f); g+=gauss(r)*sqrt(var*.5f); g*=c.u.misc.w;
    v3 n=normalize(v3(g,-1.f)); float ci=-dot(d,n); if(ci<.02f){ n=normalize(n-d*(ci-.02f)*-1.f); ci=max(-dot(d,n),.02f); } float F=fres(ci,1.333f,1.f); v3 rd=reflect(d,n); if(rd.z>-.01f) rd.z=-.01f-rd.z; v3 L=0;
    if(F>.003f) L+=F*(pano?below(c,p,normalize(rd)):c.pano.sample(Lp,v2(atan2(rd.y,rd.x)/(2*PI)+.5f,acos(clamp(normalize(rd).z,-1.f,1.f))/PI),level(1.f)).xyz);
    if(F<1){ v3 e=refract(d,n,1.333f); L+=(1-F)*min(sky(c,e,true),v3(160.f))*overhead(c,p,e); }
    return L; }
// ---------------------------------------------------------------- the works under water: inlet channel with its bar screen, aeration tank, diffuser grid, gates
struct Hit{ float t; v3 n; int m; float a; };             // m: 0 nothing, 1 screen, 2 surface, 3 gate steel, 4 way into the lamp channel, 5 concrete, 6 diffusers, 7 air main;  a: part or weld
constant float ZB=-14.6f, YA=5.4f, YW=9.6f, XI=3.2f;                  // tank floor; half width of inlet channel and tank; face of the inlet wall
constant float PB=.60f, CM=2.7f, SA=.1736f, CA=.9848f, ZR=-12.4f;     // screen: pitch of the bars, of the cross members, lean (10 degrees), height at which it crosses x=0
constant float LX=1.2f, LY=1.5f;                                      // diffuser grid
constant float ZF=-2.2f, WH=2.6f, WS=2.2f, YS=6.75f;                  // lamp channel: floor, half width; closed side gates: half width, place
static float box2(v2 p,v2 h,float r){ v2 q=abs(p)-h+r; return length(max(q,0.f))+min(max(q.x,q.y),0.f)-r; }
static float box3(v3 p,v3 h,float r){ v3 q=abs(p)-h+r; return length(max(q,0.f))+min(max(q.x,max(q.y,q.z)),0.f)-r; }
static float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.f)/k; return min(a,b)-h*h*k*.25f; }
static bool cyl(v2 o,v2 d,float R,thread float& a0,thread float& a1){ float a=dot(d,d); if(a<1e-10f) return false; float b=dot(o,d),q=dot(o,o)-R*R,h=b*b-a*q; if(h<0) return false; h=sqrt(h); a0=(-b-h)/a; a1=(-b+h)/a; return true; }
static v3 toR(v3 p){ float z=p.z-ZR; return v3(p.x*SA+z*CA,p.x*CA-z*SA,p.y); }             // along the bars, through the screen, across it
static v3 vR(v3 d){ return v3(d.x*SA+d.z*CA,d.x*CA-d.z*SA,d.y); }
static v3 fR(v3 q){ return v3(q.x*SA+q.y*CA,q.z,q.x*CA-q.y*SA); }
static float rackD(thread const Ctx& c,v3 q,float lod,thread float& weld){ // flat bars on edge, tie rods with nuts, box beams behind, weld seams
    float k=floor(q.z/PB),y=q.z-(k+.5f)*PB; y+=.010f*(h1(int3(int(k),1,1),3)-.5f)*sin(q.x*.23f+k); float m=floor(q.x/CM),u=q.x-(m+.5f)*CM;
    float bar=box2(v2(q.y,y),v2(.19f,.036f),.008f),beam=box2(v2(u,q.y-.29f),v2(.080f,.10f),.012f); v2 rq=v2(u,q.y+.05f); float rod=length(rq)-.027f; v2 hx=abs(rq); float nut=max(max(hx.x*.866f+hx.y*.5f,hx.y)-.050f,abs(abs(y)-.064f)-.024f);
    float jt=min(beam,rod); weld=sst(.050f,.012f,max(bar,jt)); float d=smin(bar,beam,.040f); d=min(d,min(rod,nut));
    if(lod<1){ float n=NZ(q*v3(.9f,2.4f,2.4f)+k*.13f).y-.5f,f=NZ(q*4.7f+k*.31f).x-.5f,s=sst(.50f,.66f,NZ(q*v3(.35f,.8f,.8f)+k*.17f).x); float f2=NZ(q*17.f).y-.5f; d-=(n*.0022f+f*.0045f+f2*.0030f)*(.10f+1.1f*s)+weld*.0060f*sin((abs(y)+u*.6f)*210.f+n*6); }
    return d; }
static bool rack(thread const Ctx& c,v3 o,v3 d,thread Hit& H,bool fine){
    v3 q=toR(o),e=vR(d); float t0=0,t1=H.t; const float v0=-.21f,v1=.41f; if(abs(e.y)>1e-6f){ float a=(v0-q.y)/e.y,b=(v1-q.y)/e.y; t0=max(t0,min(a,b)); t1=min(t1,max(a,b)); } else if(q.y<v0||q.y>v1) return false; if(t0>=t1) return false;
    float t=t0,w; for(int k=0;k<110&&t<t1;k++){ v3 x=q+e*t; float l=(fine&&t<9)?0.f:1.f,D=rackD(c,x,l,w),ep=.0006f+t*.0004f; if(D<ep){ float E=.0016f+t*.0006f,z; v3 g=v3(rackD(c,x+v3(E,0,0),l,z),rackD(c,x+v3(0,E,0),l,z),rackD(c,x+v3(0,0,E),l,z))-D; H.t=t; H.n=normalize(fR(g)); H.m=1; H.a=w; return true; } t+=max(D*.86f,ep); }
    return false; }
static float difD(v3 p,thread int& part){ // p.z above the floor. laterals along the flow, a membrane disc on each saddle, stands, two cross mains
    float iy=clamp(round(p.y/LY),-6.f,6.f),y=p.y-iy*LY,ix=clamp(round(p.x/LX),4.f,24.f),x=p.x-ix*LX; float ry=length(v2(y,p.z-.40f)); float pipe=max(ry-.080f,abs(p.x-16.8f)-12.9f); float cu=p.x-3.f-6.f*round((p.x-3.f)/6.f); pipe=min(pipe,max(ry-.100f,abs(cu)-.075f)); pipe=min(pipe,max(ry-.092f,abs(abs(p.x-16.8f)-12.9f)-.03f));
    float r=length(v2(x,y)),z=p.z-.565f; float sad=min(box3(v3(x,y,p.z-.44f),v3(.085f,.098f,.075f),.020f),max(r-.045f,abs(p.z-.52f)-.05f)); float dish=box2(v2(r,z+.004f),v2(.262f,.020f),.014f),ring=box2(v2(r-.250f,z-.016f),v2(.014f,.016f),.008f); float mz=.030f+.026f*max(1-r*r*17.f,0.f); float mem=max(r-.240f,abs(z-mz+.014f)-.014f)*.92f;
    float sx=p.x-.6f-2*LX*round((p.x-.6f)/(2*LX)); float ay=abs(y)-.118f; float leg=max(length(v2(sx,ay))-.013f,p.z-.52f); leg=min(leg,box3(v3(sx,y,p.z-.30f),v3(.030f,.135f,.010f),.003f)); leg=min(leg,box3(v3(sx,ay,p.z-.010f),v3(.050f,.045f,.012f),.003f)); leg=min(leg,max(abs(ry-.090f)-.008f,abs(sx)-.022f));
    float xm=p.x<14.4f?9.f:19.8f; float man=max(length(v2(p.x-xm,p.z-.40f))-.140f,abs(p.y)-9.44f);
    part=1; float d=min(pipe,sad); if(ring<d){ d=ring; part=3; } if(dish<d){ d=dish; part=3; } if(mem<d){ d=mem; part=2; } if(leg<d){ d=leg; part=4; } if(man<d){ d=man; part=5; } return d; }
static bool dif(v3 o,v3 d,thread Hit& H){ v3 q=v3(o.xy,o.z-ZB); float t0=0,t1=H.t; if(abs(d.z)>1e-6f){ float a=(0-q.z)/d.z,b=(.63f-q.z)/d.z; t0=max(t0,min(a,b)); t1=min(t1,max(a,b)); } else if(q.z>.63f) return false; if(abs(d.x)>1e-6f){ float a=(3.7f-q.x)/d.x,b=(29.9f-q.x)/d.x; t0=max(t0,min(a,b)); t1=min(t1,max(a,b)); } if(t0>=t1) return false;
    float t=t0; int m,m2; for(int k=0;k<80&&t<t1;k++){ v3 x=q+d*t; float D=difD(x,m),ep=.0008f+t*.0005f; if(D<ep){ float E=.0015f+t*.0005f; H.n=normalize(v3(difD(x+v3(E,0,0),m2),difD(x+v3(0,E,0),m2),difD(x+v3(0,0,E),m2))-D); H.t=t; H.m=6; H.a=m; return true; } t+=max(D*.92f,ep); } return false; }
static bool mains(v3 o,v3 d,thread Hit& H){ // the pipes that bring the air down the walls: stainless, flanged, on brackets
    bool any=false; for(int i=0;i<4;i++){ v3 C=v3(i<2?9.f:19.8f,(i&1)?9.30f:-9.30f,0); float a0,a1; if(!cyl(o.xy-C.xy,d.xy,.23f,a0,a1)||a1<0||a0>H.t) continue; float t=max(a0,0.f); for(int k=0;k<40&&t<min(a1,H.t);k++){ v3 x=o+d*t; float r=length(x.xy-C.xy),f=x.z+1.6f-3.2f*round((x.z+1.6f)/3.2f); float D=min(r-.150f,box2(v2(r-.12f,abs(f)-.022f),v2(.105f,.018f),.004f)); float g=x.z+3.2f-3.2f*round((x.z+3.2f)/3.2f); D=min(D,max(r-.162f,abs(g)-.035f)); D=max(D,ZB+.4f-x.z); if(D<.0008f+t*.0005f){ v2 n=normalize(x.xy-C.xy); H.t=t; H.n=abs(abs(f)-.022f)>.017f&&r>.155f&&abs(f)<.06f?v3(0,0,f>0?1:-1):v3(n,0); H.m=7; H.a=0; any=true; break; } t+=max(D*.95f,.0008f); } } return any; }
static float gateD(v3 q,thread int& part){ // on the end wall: q.x = distance out of the wall. penstock frames; the middle gate is raised, the side ones shut
    float ay=abs(q.y); bool mid=ay<3.7f; float yg=mid?q.y:ay-YS,hw=mid?WH:WS,a=abs(yg); float rail=box2(v2(a-hw-.13f,q.x-.07f),v2(.10f,.10f),.012f); rail=max(rail,-box2(v2(a-hw-.075f,q.x-.085f),v2(.06f,.035f),.004f)); rail=max(rail,ZF-.34f-q.z); float sill=box3(v3(yg,q.z-ZF+.13f,q.x-.05f),v3(hw+.23f,.10f,.09f),.012f);
    float bz=q.z+.15f-.30f*round((q.z+.15f)/.30f); float bolt=max(length(v2(a-hw-.195f,bz))-.021f,q.x-.195f); bolt=max(bolt,ZF-.3f-q.z); float zb=mid?-.36f:ZF+.02f; float pl=box2(v2(a,q.x-.085f),v2(hw+.03f,.012f),.002f); pl=max(pl,zb-q.z); float lip=box3(v3(yg,q.z-zb-.03f,q.x-.115f),v3(hw-.01f,.035f,.045f),.008f);
    float rz=q.z-zb-.03f-.52f*round((q.z-zb-.03f)/.52f); float rib=max(box2(v2(rz,q.x-.115f),v2(.012f,.045f),.003f),max(a-hw+.01f,zb-q.z)); float ry=a-.72f*round(a/.72f); rib=min(rib,max(box2(v2(ry,q.x-.110f),v2(.010f,.035f),.003f),max(a-hw+.01f,zb-q.z))); float sp=mid?9.f:max(length(v2(yg,q.x-.17f))-.028f,-1.05f-q.z); if(!mid) sp=min(sp,box3(v3(yg,q.z+1.12f,q.x-.15f),v3(.10f,.09f,.06f),.01f));
    part=1; float d=min(rail,sill); if(pl<d){ d=pl; part=2; } if(min(lip,rib)<d){ d=min(lip,rib); part=2; } if(bolt<d){ d=bolt; part=3; } if(sp<d){ d=sp; part=3; } return d; }
static bool gate(thread const Ctx& c,v3 o,v3 d,thread Hit& H){ v3 q=v3(XC-o.x,o.y,o.z),e=v3(-d.x,d.y,d.z); if(q.x<0) return false; float t0=0,t1=H.t; if(abs(e.x)>1e-6f){ float a=(-.002f-q.x)/e.x,b=(.21f-q.x)/e.x; t0=max(t0,min(a,b)); t1=min(t1,max(a,b)); } else if(q.x>.21f) return false; if(abs(e.z)>1e-6f){ float a=(ZF-.36f-q.z)/e.z,b=-q.z/e.z; t0=max(t0,min(a,b)); t1=min(t1,max(a,b)); } if(t0>=t1) return false;
    float t=t0; int m,m2; for(int k=0;k<70&&t<t1;k++){ v3 x=q+e*t; float D=gateD(x,m),ep=.0006f+t*.0004f; if(D<ep){ float E=.0015f+t*.0004f; v3 g=v3(gateD(x+v3(E,0,0),m2),gateD(x+v3(0,E,0),m2),gateD(x+v3(0,0,E),m2))-D; H.t=t; H.n=normalize(v3(-g.x,g.y,g.z)); H.m=3; H.a=m; return true; } t+=max(D*.9f,ep); } return false; }
static bool inGate(v2 yz){ return abs(yz.x)<WH&&yz.y>ZF&&yz.y<0; }
static void tank(thread const Ctx& c,v3 o,v3 d,thread Hit& H,bool fine){ // nearest thing around the open water, if nearer than H.t
    if(d.z>1e-5f){ float t=-o.z/d.z; if(t<H.t){ H.t=t; H.m=2; } } else if(d.z<-1e-5f){ float t=(ZB-o.z)/d.z; if(t<H.t){ H.t=t; H.m=5; H.n=v3(0,0,1); H.a=0; } }
    float sy=d.y>0?1.f:-1.f; auto side=[&](float Y,float a){ if(abs(d.y)<1e-6f) return; float t=(sy*Y-o.y)/d.y; if(t>0&&t<H.t){ H.t=t; H.m=5; H.n=v3(0,-sy,0); H.a=a; } };
    if(o.x<XI){ float tx=d.x>1e-6f?(XI-o.x)/d.x:1e9f; if(abs(o.y+d.y*min(tx,200.f))>YA||tx>200) side(YA,1); else side(YW,2); }
    else if(d.x<-1e-6f){ float tx=(XI-o.x)/d.x; float y=o.y+d.y*tx; side(YW,2); if(tx<H.t){ if(abs(y)>YA){ H.t=tx; H.m=5; H.n=v3(1,0,0); H.a=3; } else side(YA,1); } }
    else side(YW,2);
    if(d.x>1e-6f){ float t=(XC-o.x)/d.x; if(t<H.t){ v3 p=o+d*t; H.t=t; H.m=inGate(p.yz)?4:5; H.n=v3(-1,0,0); H.a=4; } }
    rack(c,o,d,H,fine); dif(o,d,H); mains(o,d,H); gate(c,o,d,H); }
static v3 concW(thread const Ctx& c,v2 p,float seed,float dist,thread v2& g){ // cast concrete: shutter boards and panels, tie holes, lime, a thin green bloom. p metres (second = height on walls); g: slope
    v2 P=v2(2.4f,1.2f),k=floor(p/P),f=p-k*P; float id=h1(int3(int(k.x),int(k.y),int(seed)),31); v3 q=v3(p.x*.80f-p.y*.52f,p.x*.42f+p.y*.71f,p.x*.43f+p.y*.47f)+seed*1.7f; float n1=NZ(q*.17f).x,n2=NZ(q*.95f).y,n3=NZ(v3(p.x*1.3f,p.y*.10f,seed)).y,n4=NZ(q*3.1f).x; v2 e=min(f,P-f); float j=min(e.x,e.y)+.006f*(n4-.5f);
    float jt=sst(.013f,.004f,j); v2 hq=abs(f-P*.5f)-v2(.80f,.32f); float hr=length(hq),hole=sst(.036f,.030f,hr),rim=sst(.075f,.045f,hr); float bd=fract(f.y/.15f),bl=sst(.06f,.0f,min(bd,1-bd));
    v3 col=mix(v3(.20f,.195f,.170f),v3(.43f,.42f,.375f),sst(.30f,.70f,n1*.5f+n2*.35f+(id-.5f)*.22f+.075f)); col=mix(col,v3(.58f,.57f,.52f),.55f*sst(.60f,.74f,n3)*sst(.40f,.6f,n1)); col=mix(col,v3(.085f,.125f,.050f),.62f*sst(.50f,.72f,NZ(q*v3(.42f,.20f,1)+.37f).x*.65f+n2*.35f)); col*=(1-.55f*jt)*(1-.18f*rim)*(1-.80f*hole)*(1-.10f*bl);
    float E=.010f; v2 s=v2(NZ((q+v3(E,0,0))*.95f).y-n2,NZ((q+v3(0,E,0))*.95f).y-n2)/E*.016f+v2(NZ((q+v3(E,0,0))*3.1f).x-n4,NZ((q+v3(0,E,0))*3.1f).x-n4)/E*.008f; g=s*2.2f/(1+dist*.12f); g+=v2(sign(f.x-P.x*.5f)*sst(.03f,.0f,e.x),sign(f.y-P.y*.5f)*sst(.03f,.0f,e.y))*.35f; if(hr<.045f) g+=hq/.045f*.9f; g.y+=(bd<.5f?1:-1)*bl*.10f; return col; }
kernel void kshadow(CTX_ARGS,texture2d<float,access::write> o [[texture(9)]],uint2 g [[thread_position_in_grid]]){ CTX; v2 q=u.sh0.xy+(v2(g)+.5f)/v2(o.get_width(),o.get_height())*u.sh0.zw; Hit H; H.t=45; H.m=0; v3 p=v3(q,.0f); bool h=rack(c,p,u.sd.xyz,H,false); o.write(v4(h?p.z+u.sd.z*H.t:-99.f),g); }
// ---------------------------------------------------------------- bubble galaxies: every particle has a fixed place in the moving water
struct Prt{ float a,b,z; uint k; float r,s,w,f; };          // place inside its object, object, radius (m), seed, tint, brightness
static v3 opening(thread const Ctx& c,v3 p){ v3 e=c.u.gate.xyz; v2 d=p.yz-e.yz; float l=length(d)+1e-4f; float k=exp(-l*l/1.7f)*sst(3.6f,.5f,abs(p.x-e.x))*c.u.gate.w; p.yz+=d/l*k; return p; }   // curtains part around the lens
static v3 place(thread const Ctx& c,thread const Prt& q,float t,thread float& vis){
    constant v4* O=&c.u.obj[q.k*4]; int ty=int(O[3].w); vis=1; v3 p;
    if(ty==0){ float z=q.z+O[2].x*t,h=clamp((z-O[0].z)/(O[0].w-O[0].z),0.f,1.f); vis=sst(O[0].z,O[0].z+2.5f,z)*sst(O[0].w,O[0].w-.7f,z); float R=mix(O[1].x,O[1].y,h*h*.55f+h*.45f)*(1+.10f*sin(z*.9f-t*.7f+O[0].x)); float th=q.b+O[1].w*t; float zz=z-O[2].x*.6f*t; v2 ax=O[2].zw*(z-O[0].w)+O[2].y*h*(1.f-h)*2.6f*v2(sin(zz*.31f+O[0].y),cos(zz*.23f+O[0].x*1.7f)); p=v3(O[0].xy+ax+R*q.a*v2(cos(th),sin(th)),z); p.xy+=.05f*v2(sin(z*3.1f+q.s*40),cos(z*2.7f+q.s*70)); }
    else if(ty==1){ float ro=q.a+O[2].x*t*(1-q.a/O[0].w); float th=q.b+O[1].w*t/(1+ro/3.f); p=v3(O[0].xy+ro*v2(cos(th),sin(th)),O[0].z+q.z+O[3].x*(ro<3.f?ro*ro/6.f:ro-1.5f)*exp(-ro*.045f)+O[2].w*sin(th*2+ro*.5f)*ro*.05f+dot(O[2].yz,v2(cos(th),sin(th))*ro)); vis=sst(O[0].w,O[0].w*.42f,ro); }
    else if(ty==2){ float z=q.b+O[2].x*t; vis=sst(O[1].x,O[1].x+3.f,z)*sst(O[1].y,O[1].y-1.2f,z); v2 A=O[0].xy,B=O[0].zw,L=B-A; float ln=length(L); v2 tn=L/ln,n=v2(-tn.y,tn.x); float s=q.a*ln,zz=z-O[2].x*.7f*t,h=z-O[1].x; float fo=O[1].z*(sin(s*O[1].w+zz*.18f+O[0].x)+.55f*sin(s*O[1].w*2.3f-zz*.27f+t*.12f)+.18f*sin(s*O[1].w*6.1f+zz*.6f)); p=v3(A+tn*(s+.25f*sin(zz*.8f+s*3))+n*(fo+q.z*(.4f+h*.05f))+O[2].zw*h,z); }
    else if(ty==4){ int id=int(q.b/7.f); float an=q.b-7.f*id; int nx=int(O[1].x+.5f); v2 C=O[0].xy+v2(id%nx,id/nx)*O[1].zw; float z=q.z+O[2].x*t,h=max(z-O[0].z,0.f); vis=sst(-.002f,.012f,z-O[0].z)*sst(O[0].w,O[0].w-.5f,z); float p1=h1(int3(id,7,0),3)*6.2832f,p2=h1(int3(id,8,0),3)*6.2832f; float zz=z-O[2].x*.55f*t; float R=O[2].y+O[2].z*pow(h,.85f)*(1+.18f*sin(zz*1.3f+p1)); float th=an+(p2>3.14f?.35f:-.35f)*h+(p2>3.14f?.5f:-.5f)*t; v2 ax=O[2].w*h/(1+h*.06f)*v2(sin(zz*.42f+p1)+.4f*sin(zz*1.1f+p2),cos(zz*.37f+p2)); p=v3(C+ax+R*q.a*v2(cos(th),sin(th)),z); }
    else { v3 e=v3(q.a,q.b,q.z); float th=O[1].z*t/(1+length(e.xy)/O[0].w*2); float C=cos(th),S=sin(th); p=O[0].xyz+v3(C*e.x-S*e.y,S*e.x+C*e.y,e.z+O[1].y*t); }
    p=opening(c,p); float lim=p.x<3.3f?5.4f:9.6f; vis*=sst(lim-.02f,lim-.35f,abs(p.y))*sst(-14.6f,-14.5f,p.z); return p; }
static float str3(thread const Ctx& c,v3 p){ return NZ(p).x; }
kernel void kgen(CTX_ARGS,device Prt* P [[buffer(0)]],constant v4* way [[buffer(1)]],uint i [[thread_position_in_grid]]){
    CTX; Rng r{hsh(i*2654435761u+12345u)}; int k=0; while(k<int(u.misc2.x)-1&&float(i)>=u.cnt[k].y) k++; constant v4* O=&u.obj[k*4]; int ty=int(O[3].w); Prt q; q.k=k; q.a=q.b=q.z=0;
    for(int n=0;n<60;n++){ float ok=1;
        if(ty==0){ q.a=pow(rnd(r),.6f)*1.5f; float ph=rnd(r)*2*PI; q.z=O[0].z-O[2].x*15.f+rnd(r)*(O[0].w-O[0].z+O[2].x*15.f); q.b=ph+O[1].z*q.z; float wv=NZ(v3(q.z*.05f,O[0].x,.1f)).x-.5f; float arm=pow(.5f+.5f*cos(ph*O[3].x+wv*7),2.5f); float ra=exp(-pow((q.a-.72f)/.22f,2.f))*(.12f+.88f*arm)+.8f*exp(-pow(q.a/.2f,2.f)); v3 l=v3(q.a*cos(q.b),q.a*sin(q.b),q.z*.22f)*O[3].y+O[0].x; float f=NZ(l*.23f).x; float ff=NZ(l*.9f).x; float pu=.35f+.65f*sst(.36f,.60f,NZ(v3(q.z*.09f,.3f,O[0].y)).x); ok=ra*(sst(.38f,.62f,f)*.85f+.15f)*(.25f+.75f*sst(.40f,.60f,ff))*pu; }
        else if(ty==1){ q.a=O[0].w*sqrt(rnd(r)); float th=rnd(r)*2*PI; q.b=th; float s=q.a/O[0].w; v3 l=v3(q.a*cos(th)+gauss(r).x*.07f,q.a*sin(th)+gauss(r).x*.07f,O[0].x*.37f); float w1=NZ(l*.030f).x-.5f,w2=NZ(l*.105f+.4f).x-.5f; float ph=O[1].y*(th-O[1].x*log(s+.05f))+4.2f*w1+2.0f*w2; ph=ph/(2*PI); ph=(ph-floor(ph)); // 0 at the sharp front of an arm, feathering out behind it
            float wd=mix(.11f,.17f,s); float arm=exp(-ph/wd)*sst(0.f,.035f,ph)+exp(-(1-ph)/.02f)*.6f; float spur=.35f*exp(-abs(ph-.45f-w2)/.05f)*sst(.25f,.5f,s); float f=NZ(l*.060f+.2f).x,g=NZ(l*.24f).x,k=NZ(l*.8f+.1f).y; float cl=(.34f+.66f*sst(.40f,.58f,f))*(.36f+.64f*sst(.42f,.60f,g))*(.45f+.55f*sst(.38f,.62f,k)); float knot=sst(.60f,.72f,g)*sst(.5f,.62f,f);
            ok=(arm+spur)*(cl+.9f*knot)*exp(-s*.7f)*sst(.04f,.16f,s)*.62f+.9f*exp(-s*s/.0035f)+.10f*exp(-s*s/.02f)*(.4f+g)+.0010f*(1-s); v2 e=gauss(r); q.z=e.x*O[1].z*(.5f+2.2f*exp(-s*s/.012f)+.9f*knot); }
        else if(ty==2){ q.a=rnd(r); q.b=O[1].x-O[2].x*15.f+rnd(r)*(O[1].y-O[1].x+O[2].x*15.f); q.z=gauss(r).x*O[2].y; float ln=length(O[0].zw-O[0].xy),s=q.a*ln; float st=NZ(v3(s*.42f,.2f,q.b*.006f+O[0].x)).x*.6f+NZ(v3(s*.115f,.7f,q.b*.012f)).x*.6f; float f=NZ(v3(s*.05f,q.b*.045f,.4f)).x; float g=NZ(v3(s*.23f,q.b*.09f,.8f)).x; ok=sst(.50f,.74f,st)*(.10f+.90f*sst(.40f,.62f,f))*(.4f+.6f*sst(.40f,.6f,g))+.015f; }
        else if(ty==4){ int nt=int(O[1].x*O[1].y+.5f),id=min(int(rnd(r)*nt),nt-1); float sg=h1(int3(id,9,0),3); q.z=O[0].z-O[2].x*15.f+rnd(r)*(O[0].w-O[0].z+O[2].x*15.f); q.a=sqrt(-log(1-rnd(r)*.985f))*.55f; float an=rnd(r)*6.2831f; q.b=id*7.f+an+1e-3f; v3 l=v3(q.a*cos(an)*.5f,q.a*sin(an)*.5f,q.z*.45f)+id*.37f; float f=NZ(l*.9f).x,f2=NZ(v3(q.z*.10f,id*.17f,.3f)).x; ok=(.25f+.75f*sst(.38f,.60f,f))*(.25f+.75f*sst(.36f,.60f,f2))*mix(.12f,1.f,sst(.15f,.75f,sg))*(abs(id/int(O[1].x+.5f)-6)>4?.05f:1.f); }
        else { v2 g1=gauss(r),g2=gauss(r); v3 e=v3(g1,g2.x*O[1].x)*.42f*O[0].w; q.a=e.x; q.b=e.y; q.z=e.z; v3 w=(NZ(e*.035f+O[0].x*.1f).xyz-.5f)*2.2f; float f=NZ(e*.06f+w*.12f+O[0].y*.13f).x,g=NZ(e*.19f+w*.2f).x; ok=sst(.46f,.68f,f)*(.25f+.75f*sst(.42f,.62f,g)); }
        if(rnd(r)>=ok) continue; if(O[2].x*0+u.cnt[k].z>0){ float x0,vi; Prt e=q; e.r=0; e.s=.5f; v3 p=place(c,e,u.cnt[k].w>0?u.cnt[k].w:5.f,vi); x0=clamp((p.x+16)*4,0.f,254.f); int ix=int(x0); v4 w=mix(way[ix],way[ix+1],x0-ix); p=place(c,e,clamp(w.z,0.f,10.f),vi); float l=length(p.yz-w.xy); if(rnd(r)>.02f+.98f*sst(u.cnt[k].z*.35f,u.cnt[k].z,l)) continue; } break; }
    float z=gauss(r).x; q.r=.0030f*exp(.55f*z); if(rnd(r)<.010f) q.r=.008f+.016f*rnd(r)*rnd(r); q.r*=O[3].z; q.s=rnd(r); q.w=rnd(r); q.f=.28f+.5f*rnd(r)+3.2f*pow(rnd(r),9.f); P[i]=q; }
// density of the bubble clouds on a grid: cross-section per volume
kernel void kdep(CTX_ARGS,device const Prt* P [[buffer(0)]],device atomic_float* G [[buffer(1)]],uint i [[thread_position_in_grid]]){ CTX; Prt q=P[i]; float vis; v3 p=place(c,q,u.t.x,vis); v3 g=(p-u.gr0.xyz)/u.gr0.w-.5f; int3 n=int3(u.gr1.xyz); v3 f=floor(g); int3 a=int3(f); if(any(a<0)||any(a>=n-1)) return; v3 e=g-f; float m=PI*q.r*q.r*vis/(u.gr0.w*u.gr0.w*u.gr0.w); for(int k=0;k<8;k++){ int3 d=int3(k&1,(k>>1)&1,k>>2); v3 w=mix(1-e,e,v3(d)); int3 j=a+d; atomic_fetch_add_explicit(&G[(j.z*n.y+j.y)*n.x+j.x],m*w.x*w.y*w.z,memory_order_relaxed); } }
kernel void klv(CTX_ARGS,device const float* G [[buffer(0)]],texture3d<float,access::write> o [[texture(9)]],uint3 g [[thread_position_in_grid]]){ // R density, G light of the sun that survives the clouds, B light from open water around
    int3 n=int3(u.gr1.xyz); float h=u.gr0.w;
#define GD(P_) ({ v3 a_=clamp((P_),v3(0),v3(n)-1.001f); int3 b_=int3(a_); v3 e_=a_-v3(b_); float s_=0; for(int k_=0;k_<8;k_++){ int3 d_=int3(k_&1,(k_>>1)&1,k_>>2),j_=min(b_+d_,n-1); v3 w_=mix(1-e_,e_,v3(d_)); s_+=G[(j_.z*n.y+j_.y)*n.x+j_.x]*w_.x*w_.y*w_.z; } s_; })
    v3 p=v3(g); float d=GD(p); v3 s=-u.sd.xyz; float t=.6f,tau=0; for(int i=0;i<34;i++){ float dt=.5f+i*.12f; v3 x=p+s*(t+dt*.5f); if(x.z>n.z||x.x>n.x||x.y<0||x.y>n.y) break; tau+=GD(x)*dt*h; t+=dt; }
    float ao=0; for(int k=0;k<6;k++){ v3 q=k==0?v3(1,0,0):k==1?v3(-1,0,0):k==2?v3(0,1,0):k==3?v3(0,-1,0):k==4?v3(0,0,1):v3(0,0,-1); float a=0; for(int m=0;m<5;m++) a+=GD(p+q*(1.f+m*1.6f))*1.6f*h; ao+=exp(-a*u.misc2.y); }
    o.write(v4(d,.50f*exp(-tau*u.misc2.y*.7f)+.50f*exp(-tau*u.misc2.y*.16f),ao/6,0),g); }
static v4 LV(thread const Ctx& c,v3 p){ v3 q=(p-c.u.gr0.xyz)/(c.u.gr0.w*c.u.gr1.xyz); if(any(q<0)||any(q>1)) return v4(0,1,1,0); return c.lv.sample(Lc,q,level(0)); }
static float gateGlow(thread const Ctx& c,v3 p,thread v3& dir){ v3 g=v3(c.u.geo.x,0,-1.1f),e=g-p; float x=max(e.x,.0f); v3 q=v3(g.x,clamp(p.y,-WH,WH),clamp(p.z,ZF,-.36f))-p; float d2=dot(q,q)+.9f; dir=normalize(e); return p.x>c.u.geo.x?0:(x+.8f)/sqrt(d2)*17.f/(d2+7)*1.f; }  // light that leaves the lamp hall
static v3 volOpen(thread const Ctx& c,v3 o,v3 d,float t1,float j,thread Rng& r,thread v3& T,int N){ // light scattered towards the lens by water and bubble clouds
    float tm=min(t1,75.f),B=log(1+tm/3.f); v3 L=0,tau=0; float cs=dot(c.u.sd.xyz,-d)*-1.f; cs=dot(-c.u.sd.xyz,d); float pw=.055f+.42f*hg(cs,.80f)+.30f*hg(cs,.45f),pb=.10f+.55f*hg(cs,.72f);
    for(int i=0;i<N;i++){ float x=(i+j)/N,e=3*exp(B*x),t=e-3,dt=e*B/N; v3 p=o+d*t; if(p.x>c.u.geo.x) break; v4 v=LV(c,p); v3 st=sigT(c,p.x); float rho=v.x*c.u.misc2.y; v2 jj=v2(rnd(r),rnd(r))*2-1; v3 S=sunAt(c,p,2.2f,jj,0.f)*v.y; v3 A=ambC(c,p,.0f)*mix(.35f,1.f,v.z); v3 gd; float gg=gateGlow(c,p,gd); v3 G=c.u.lampc.xyz*gg*c.u.lampc.w; float pg=.08f+.5f*hg(dot(gd,d),.7f);
        v3 sc=c.u.sct.x*(S*pw*mix(2.f,1.f,sst(-.5f,6.f,p.x))*mix(v3(1),v3(.34f,.72f,.95f),sst(1.f,8.f,p.x))+A+G*pg)+rho*(S*pb+A*.8f+G*(.1f+.4f*hg(dot(gd,d),.5f))); v3 s2=st+rho; L+=exp(-tau-.5f*s2*dt)*sc*dt; tau+=s2*dt; if(min(tau.x,min(tau.y,tau.z))>7) break; }
    T=exp(-tau); return L; }
// ---------------------------------------------------------------- the lamp channel: concrete, two kinds of UV racks (upright sleeves, then sleeves along the flow) in stainless frames, the underside of the surface as mirror
constant float PX=.72f, QV=.36f, QH=.54f, QZ=.44f, SEG=2.6f, LANE=1.0f; constant float PICK=2.8f;     // lamp pitch along the channel; rows of the upright ones; rows and storeys of the long ones; length of a module; half width of the free lane
constant int NM=5;                                                                                     // upright lamps to a module
static bool row(float y){ return abs(y)>LANE&&abs(y)<WH-.1f; }
static bool cellH(int iy,int iz){ float y=(iy+.5f)*QH; return abs(y)<WH-.1f&&iz>=0&&iz<5&&(abs(y)>.6f||iz==0); }
kernel void kflu1(CTX_ARGS,texture2d<float,access::write> o [[texture(9)]],uint2 g [[thread_position_in_grid]]){ v2 p=(v2(g)+.5f)/v2(o.get_width(),o.get_height())*v2(PX,2*WH)-v2(0,WH); float s=0; for(int i=-9;i<10;i++) for(int j=-8;j<8;j++) if(row((j+.5f)*QV)){ float r=length(p-v2(i+(j>=0?.75f:.25f),j+.5f)*v2(PX,QV)); s+=exp(-.17f*r)/(r+.05f); } o.write(v4(s),g); }
kernel void kflu2(CTX_ARGS,texture2d<float,access::write> o [[texture(9)]],uint2 g [[thread_position_in_grid]]){ v2 p=(v2(g)+.5f)/v2(o.get_width(),o.get_height())*v2(2*WH,-ZF)+v2(-WH,ZF); float s=0; for(int j=-5;j<5;j++) for(int k=0;k<5;k++) if(cellH(j,k)) for(int m=0;m<2;m++){ v2 C=v2((j+.5f)*QH,ZF+(k+.5f)*QZ); if(m) C.y=-C.y; float r=length(p-C); s+=exp(-.17f*r)/(r+.05f); } o.write(v4(s),g); }
static float flux(thread const Ctx& c,v3 p){ // light around the lamps
    float x1=B1A+PX*B1N,w1=sst(B1A-1.7f,B1A+.9f,p.x)*sst(x1+1.5f,x1-.9f,p.x),x2=B2A+SEG*B2N,w2=sst(B2A-1.5f,B2A+.9f,p.x)*sst(x2+1.7f,x2-.9f,p.x); float s=0; if(w1>0) s+=w1*c.f1.sample(Lp,v2((p.x-B1A)/PX,(p.y+WH)/(2*WH)),level(0)).x*.0105f; if(w2>0) s+=w2*c.f2.sample(Lc,v2((p.y+WH)/(2*WH),(p.z-ZF)/-ZF),level(0)).x*.027f; return s; }
static v3 lampE(thread const Ctx& c,float w,float L,float id){ // glow of the arc tube; w = distance along it from its middle, L = half length
    float e=L-abs(w); float b=sst(.01f,.12f,e); return c.u.lampc.xyz*c.u.lamp.x*b*(.80f+.35f*id)+v3(1.f,.55f,.22f)*.9f*exp(-pow((e-.03f)/.02f,2.f)); }
static int sleeve(thread const Ctx& c,thread v3& P,thread v3& D,thread v3& th,thread v3& E,float Rg,float Ri,float Rl,float L,float id,float nin,v3 amb,thread Rng& r){ // exact path through quartz tube, air gap and lamp. xy across, z along. 1: ended on the lamp
    v3 n=v3(P.xy/Rg,0); float F=fres(-dot(D,n),1.333f,1.458f); if(F>.5f){ th*=F; D=reflect(D,n); return 0; } E+=th*F*amb; th*=1-F; D=refract(D,n,1.333f/1.458f); float a,b;
    if(cyl(P.xy,D.xy,Ri,a,b)&&a>0){ P+=D*a; n=v3(P.xy/Ri,0); F=fres(-dot(D,n),1.458f,nin); bool up=F>.5f; if(!up){ E+=th*F*amb; th*=1-F; } else th*=F; if(up) D=reflect(D,n); else { D=refract(D,n,1.458f/nin); if(cyl(P.xy,D.xy,Rl,a,b)&&a>0){ v3 q=P+D*a; if(abs(q.z)<L){ float m=-dot(D,v3(q.xy/Rl,0)); E+=th*lampE(c,q.z,L,id)*(.62f+.38f*m); return 1; } if(abs(q.z)<L+.05f){ E+=th*.02f; return 1; } }
            if(!cyl(P.xy,D.xy,Ri,a,b)) return 0; P+=D*b; n=-v3(P.xy/Ri,0); D=refract(D,n,nin/1.458f); th*=.97f; } }
    for(int k=0;k<3;k++){ if(!cyl(P.xy,D.xy,Rg,a,b)) return 0; P+=D*b; n=-v3(P.xy/Rg,0); v3 e=refract(D,n,1.458f/1.333f); if(dot(e,e)>.5f){ D=e; return 0; } D=reflect(D,n); }
    return 0; }
static v3 volHall(thread const Ctx& c,v3 o,v3 d,float t1,float j,thread v3& T,int N){ v3 L=0,st=c.u.sigh.xyz; for(int i=0;i<N;i++){ float x=(i+j)/N; float t=t1*x*x,dt=t1*2*x/N; L+=exp(-st*t)*flux(c,o+d*t)*dt; } T=exp(-st*t1); return L*c.u.lampc.xyz*c.u.lamp.y; }
static bool barX(v3 o,v3 d,v2 C,v2 h,float x0,float x1,thread float& t,thread v3& n){ // square bar along the channel
    v2 q=o.yz-C,iv=1/v2(abs(d.y)<1e-7f?1e-7f:d.y,abs(d.z)<1e-7f?1e-7f:d.z),a=(-h-q)*iv,b=(h-q)*iv,lo=min(a,b),hi=max(a,b); float t0=max(lo.x,lo.y),t1=min(hi.x,hi.y); if(t0>=t1||t0<1e-4f||t0>=t) return false; float x=o.x+d.x*t0; if(x<x0||x>x1) return false; t=t0; n=lo.x>lo.y?v3(0,-sign(d.y),0):v3(0,0,-sign(d.z)); return true; }
static bool frm(v3 o,v3 d,float xk,float pit,bool up,thread float& t,thread v3& n){ // one rack end: legs at every row, a head beam under the surface, a foot beam
    const float hx=.024f,hw=.021f; float t0=0,t1=t; if(abs(d.x)>1e-6f){ float a=(xk-hx-o.x)/d.x,b=(xk+hx-o.x)/d.x; t0=max(t0,min(a,b)); t1=min(t1,max(a,b)); } else if(abs(o.x-xk)>hx) return false; if(t0>=t1||t1<1e-4f) return false; v3 p=o+d*t0; bool in=t0>1e-4f; bool any=false; float best=t;
    float cy=(floor(p.y/pit)+.5f)*pit; if(in&&abs(p.y-cy)<hw&&abs(cy)>.80f){ best=t0; n=v3(-sign(d.x),0,0); any=true; }
    if(!any&&abs(d.y)>1e-6f){ float s=sign(d.y); float e=cy-s*hw; if((p.y-e)*s>0) { cy+=s*pit; e=cy-s*hw; } float tt=(e-o.y)/d.y; if(tt>t0&&tt<t1&&tt>1e-4f&&abs(cy)>.80f&&abs(cy)<WH){ best=tt; n=v3(0,-s,0); any=true; } }
    for(int k=0;k<2;k++){ float zc=k?ZF+.055f:-.085f,hz=k?.025f:.032f; if(in&&abs(p.z-zc)<hz){ if(t0<best){ best=t0; n=v3(-sign(d.x),0,0); any=true; } } else if(abs(d.z)>1e-6f){ float tt=(zc-sign(d.z)*hz-o.z)/d.z; if(tt>t0&&tt<t1&&tt>1e-4f&&tt<best){ best=tt; n=v3(0,0,-sign(d.z)); any=true; } } }
    if(any) t=best; return any; }
static v3 concrete(thread const Ctx& c,v3 p,thread v3& n,float wet,float dist){ // spun concrete pipe: joints, lime, algae, pits
    float a=atan2(p.y,-(p.z+1.1f)); float u=p.x; v3 q=v3(u,p.y*1.3f,p.z*1.3f+1.7f); float n1=NZ(q*.55f).x,n2=NZ(q*2.1f).y,n3=NZ(q*v3(.25f,2.2f,2.2f)).x; float jx=(c.u.pipe.y-1.1f-u)/1.83f; float dj=abs(fract(jx+.5f)-.5f)*1.83f+.006f*sin(3*a); float jn=sst(.02f,.006f,dj); n=normalize(n+v3(-1.6f*sst(.055f,.022f,dj)*(1-jn),0,0)); float lime=sst(.10f,.0f,dj+(n3-.5f)*.22f)*sst(.42f,.6f,n1); float dn=sst(-.25f,-.60f,p.z+1.1f+(n3-.5f)*.25f);
    v3 col=mix(v3(.20f,.17f,.135f),v3(.35f,.31f,.26f),sst(.3f,.7f,n1*.6f+n2*.4f)); col=mix(col,v3(.055f,.075f,.030f),sst(.40f,.62f,n3*.6f+n2*.4f)*(.10f+.80f*dn)); col=mix(col,v3(.52f,.49f,.43f),lime*.6f); col*=1-.85f*jn;
    float e=.012f; v3 dq=v3(NZ((q+v3(e,0,0))*2.1f).y-n2,NZ((q+v3(0,e,0))*2.1f).y-n2,0)/e*.006f; v3 tb=v3(0,cos(a),sin(a)); n=normalize(n-(v3(1,0,0)*dq.x+tb*dq.y)*1.6f/(1+dist*1.2f)); return col*(1-.35f*wet); }
// ---------------------------------------------------------------- the outfall pipe: the water draws down from under the lamp channel to a shallow fast stream; air above it; daylight at the end
static float discF(float z,float R){ float Z=z/(2*R); return max((Z*Z+.5f)/sqrt(Z*Z+1)-Z,0.f); }                      // share of a wall element's view filled by the open end of the pipe
#define DAY c.u.day.xyz
constant float ZW=-1.70f, UP=4.f;
static float drw(float x){ return 1.5f*exp(-max(x,0.f)/.90f); }
static float zsP(thread const Ctx& c,v2 p,float lod,float k){ float x=p.x-XE; float h=c.wav.sample(Lr,v2(p.x-UP*(c.u.t.x+c.dt),p.y)/TC,level(lod)).z*TC/TA*k; h+=c.wav.sample(Lr,v2((p.x-UP*1.02f*(c.u.t.x+c.dt))*.80f+p.y*.60f,p.y*.80f-(p.x-UP*1.02f*(c.u.t.x+c.dt))*.60f)*2.9f/TC,level(lod+1.5f)).z*TC/TA/2.9f*k*.85f; float z=ZW+drw(x)+h*sst(.0f,1.6f,x)*1.35f; float am=.82f-abs(p.y); for(int i=0;i<3;i++){ float q=XM-1.1f-1.83f*round((XM-1.1f-p.x)/1.83f)+1.83f*(i-1); float s=i&1?1.f:-1.f,dd=(p.x-q)-(.82f-s*p.y)*1.75f; z+=.010f*exp(-pow(dd/.045f,2.f))*clamp(1-(.82f-s*p.y)*.55f,0.f,1.f)*step(XE+3.5f,q); } return z; }
static v3 pipeLit(thread const Ctx& c,v3 p,float ax){ float b=max(p.x-XE,0.f),f=max(XM-p.x,0.f); v3 L=c.u.lampc.xyz*c.u.pipe.w*discF(b,.9f)*exp(-c.u.sigh.xyz*b*.6f)*max(1-ax*1.2f,.2f); v3 W=DAY*(discF(f,.9f)*1.9f+.0100f*exp(-f*.05f))*max(1+ax*1.2f,.2f); return L+W; }
static v3 beam(thread const Ctx& c,v3 p){ float f=XM-p.x,a=atan2(p.y,-(p.z+1.1f)); v2 q=v2(p.x*.42f+.9f*(c.u.t.x+c.dt),a*2.22817f); float k=c.cau.sample(Lr,q/TA,level(1.5f)).x*c.cau.sample(Lr,v2(q.y,q.x*.7f)/TA+.4f,level(2.f)).x; float up=sst(-.75f,.5f,-cos(a)); return DAY*c.u.fine.x*pow(k,1.3f)*exp(-f*.55f)*up; }  // day thrown up on the crown by the ripples near the mouth
static v3 pipeT(thread const Ctx& c,v3 o,v3 d,float j,thread Rng& r,thread float& t1out,bool first){
    v3 th=1,L=0; bool wet=o.z<zsP(c,o.xy,0,1); for(int b=0;b<8;b++){ float a0,a1,t=60; int m=0; if(d.x>1e-5f){ t=min(t,(XM-o.x)/d.x); m=3; } else if(d.x<-1e-5f){ t=min(t,(XE-o.x)/d.x); m=4; } if(cyl(v2(o.y,o.z+1.1f),d.yz,.9f,a0,a1)&&a1>1e-4f&&a1<t){ t=a1; m=1; }
        float s=.0015f,sg=wet?-1.f:1.f,xy=length(d.xy); for(int k=0;k<90;k++){ v3 p=o+d*s; if(s>=t) break; float hh=(p.z-zsP(c,p.xy,log2(1+s*.9f),1))*sg; if(hh<.0005f+s*.0003f){ t=s; m=2; break; } if(d.z*sg>.02f&&hh>.35f&&p.x>XE+3) break; s+=max(.78f*hh/(abs(d.z)+(.30f+1.67f*exp(-max(p.x-XE,0.f)/.9f))*xy),.0016f+s*.0004f); }
        if(b==0&&first) t1out=t; v3 p=o+d*t; if(wet){ v3 st=v3(.55f,.40f,.52f); L+=th*(1-exp(-st*t))*pipeLit(c,o+d*t*.5f,0)*.045f; th*=exp(-st*t); } else { float f0=XM-o.x; for(int i=0;i<4;i++){ v3 x=o+d*t*(i+j)/4; L+=th*DAY*c.u.fine.y*discF(max(XM-x.x,.0f),.9f)*(.3f+1.6f*pow(max(d.x,0.f),24.f))*t/4; } }
        if(m==0) break; if(m==3){ float fl=sst(.79f,.76f,p.z+1.1f+.05f*(p.y*p.y)); L+=th*DAY*(wet?.4f:1.f)*(.012f+.988f*fl); break; }   // a tide flap hangs half open over the mouth if(m==4){ if(wet){ L+=th*c.u.lampc.xyz*c.u.pipe.w*.5f; } else L+=th*c.u.lampc.xyz*.30f*sst(.0f,-.9f,p.z+1.1f-.2f); break; }   // the falling sheet at the inlet glows with the lamps behind it
        if(m==1){ float dist=length(p-c.u.camP[3].xyz); v3 n=normalize(v3(0,-p.y,-(p.z+1.1f))); v3 al=concrete(c,p,n,1.f,dist); v3 lit=pipeLit(c,p,n.x)+(wet?v3(0):beam(c,p)*(1+2*n.x)); if(wet||p.x<XE+3.f){ float ca=cauAt(c,v2(p.x*1.6f-1.5f*c.u.t.x,atan2(p.y,p.z+1.1f)*1.9f)*2.2f,1.f); lit*=mix(1.f,.45f+.75f*ca,sst(XE+5.f,XE,p.x)); } L+=th*al*lit; if(wet) break; float wa=atan2(p.y,p.z+1.1f); float wt=max(sst(.45f,.02f,p.z-ZW)*.8f,.10f+.40f*sst(.32f,.72f,NZ(v3(p.x*.23f,wa*.45f,.3f)).x*.6f+NZ(v3(p.x*1.1f,wa*2.3f,.7f)).y*.4f)); float F=min(fres(-dot(d,n),1.f,1.333f),.45f)*wt*sst(XE+1.5f,XE+4.f,p.x); v3 q=reflect(d,n),e=v3(XM-p.x,-p.y,-1.1f-p.z); float le=length(e),ro=.9f/le,sg=.050f; float an=acos(clamp(dot(q,e)/le,-1.f,1.f)); L+=th*F*DAY*(ro*ro/(ro*ro+sg*sg))*exp(-pow(max(an-ro*.6f,0.f)/sg,2.f)); break; }
        // the free surface
        float fp=t*.0016f/max(abs(d.z),.05f); float la=clamp(log2(fp*1024.f/TC+1e-4f),0.f,7.f); float E=.004f+fp; float z0=zsP(c,p.xy,la,1); v2 g=v2(zsP(c,p.xy+v2(E,0),la,1)-z0,zsP(c,p.xy+v2(0,E),la,1)-z0)/E; v4 w=c.wav.sample(Lr,v2(p.x-UP*(c.u.t.x+c.dt),p.y)/TC,level(la)); float var=max(w.w-dot(w.xy,w.xy),0.f)*1.2f; g+=gauss(r)*sqrt(var*.5f); v3 n=normalize(v3(-g,1))*sg; if(dot(n,d)>-.004f) n=normalize(n-d*(dot(n,d)+.02f)); float F=wet?fres(-dot(d,n),1.333f,1.f):fres(-dot(d,n),1.f,1.333f);
        if(rnd(r)<F){ d=reflect(d,n); if(d.z*sg<0) d.z=-d.z*.5f; d=normalize(d); o=p+n*.0025f; } else { v3 e=refract(d,n,wet?1.333f:.75f); d=normalize(e); o=p-n*.0025f; wet=!wet; } }
    return L; }
// one path through channel and pipe; o inside x>XC. Returns light, never leaves back into the tank except with a plain colour.
static v3 hall(thread const Ctx& c,v3 o,v3 d,float j,thread Rng& r,thread v3& TT,float dist,thread float& t1out){
    v3 L=0,th=1; t1out=1e9; bool thru=false; for(int b=0;b<11;b++){
        if(o.x>=XE-1e-4f){ float q=0; L+=th*pipeT(c,o,d,j,r,q,true); if(b==0) t1out=q; else if(b==1&&thru) t1out+=q; th=0; break; }
        float t=1e9; int m=0; if(d.x>0){ t=(XE-o.x)/d.x; m=1; } else if(d.x<0){ t=(XC-o.x)/d.x; m=2; } float q; q=d.z>0?-o.z/d.z:d.z<0?(ZF-o.z)/d.z:1e9; if(q<t){ t=q; m=d.z>0?3:4; } q=d.y>0?(WH-o.y)/d.y:d.y<0?(-WH-o.y)/d.y:1e9; if(q<t){ t=q; m=5; } t=max(t,0.f);
        float ht=t; v3 hc=0,hn=0; int hk=0; float hid=0;                       // hk: 1 upright sleeve, 2 steel, 3 long sleeve, 4 black sockets and cables
        for(int k=0;k<=int(B1N)/NM;k++) if(frm(o,d,B1A+PX*NM*k,QV,true,ht,hn)) hk=2; for(int k=0;k<=int(B2N);k++) if(frm(o,d,B2A+SEG*k,QH,false,ht,hn)) hk=2;
        { float xa=B1A,xb=B1A+PX*B1N; float s0=0,s1=ht; if(abs(d.x)>1e-6f){ float a=(xa-o.x)/d.x,e=(xb-o.x)/d.x; s0=max(s0,min(a,e)); s1=min(s1,max(a,e)); } else if(o.x<xa||o.x>xb) s1=-1; // upright lamps: walk through the cells
          if(s0<s1){ v3 p=o+d*(s0+1e-5f); int ix=clamp(int(floor((p.x-xa)/PX)),0,int(B1N)-1),iy=int(floor(p.y/QV)),py=-99; int sx=d.x>0?1:-1,sy=d.y>0?1:-1; float tx=d.x!=0?(xa+PX*(ix+(sx>0?1:0))-o.x)/d.x:1e9,ty=d.y!=0?(QV*(iy+(sy>0?1:0))-o.y)/d.y:1e9; float dx=d.x!=0?PX/abs(d.x):1e9,dy=d.y!=0?QV/abs(d.y):1e9;
            for(int k=0;k<48;k++){ float yc=(iy+.5f)*QV; bool got=false; if(row(yc)){ float id=h1(int3(ix,iy,0),5); v3 C=v3(xa+PX*(ix+(yc>0?.75f:.25f))+.006f*(id-.5f),yc+.006f*(h1(int3(ix,iy,1),5)-.5f),0); float a0,a1;
                if(iy!=py){ py=iy; if(barX(o,d,v2(yc,-.105f),v2(.024f,.020f),xa,xb,ht,hn)){ hk=2; got=true; } if(barX(o,d,v2(yc,ZF+.055f),v2(.024f,.020f),xa,xb,ht,hn)){ hk=2; got=true; } if(barX(o,d,v2(yc+.034f,-.070f),v2(.013f,.013f),xa,xb,ht,hn)){ hk=4; got=true; } if(barX(o,d,v2(yc+(yc>0?.058f:-.058f),-.78f),v2(.006f,.022f),xa,xb,ht,hn)){ hk=2; got=true; } }
                if(cyl(o.xy-C.xy,d.xy,.050f,a0,a1)&&a0>1e-4f&&a0<ht){ float z=o.z+d.z*a0; if(z<ZF+.165f||(z>-.27f&&z<-.12f)){ ht=a0; hk=4; hn=v3(normalize(o.xy+d.xy*a0-C.xy),0); got=true; } else if(abs(z+.78f)<.026f){ ht=a0; hk=2; hn=v3(normalize(o.xy+d.xy*a0-C.xy),0); got=true; } }
                { v2 K=C.xy+v2(.040f,.022f); if(cyl(o.xy-K,d.xy,.0065f,a0,a1)&&a0>1e-4f&&a0<ht){ float z=o.z+d.z*a0; if(z>-.26f&&z<-.07f){ ht=a0; hk=4; hn=v3(normalize(o.xy+d.xy*a0-K),0); got=true; } } }
                if(cyl(o.xy-C.xy,d.xy,.036f,a0,a1)&&a0>1e-4f&&a0<ht){ float z=o.z+d.z*a0; if(z<-.12f){ ht=a0; hk=1; hc=C; hid=id; got=true; } } }
                if(min(tx,ty)>min(s1,ht)) break; if(tx<ty){ ix+=sx; tx+=dx; if(ix<0||ix>=int(B1N)) break; } else { iy+=sy; ty+=dy; if(abs((iy+.5f)*QV)>WH) break; } } } }
        { float xa=B2A,xb=B2A+SEG*B2N; float s0=0,s1=min(t,ht); if(abs(d.x)>1e-6f){ float a=(xa-o.x)/d.x,e=(xb-o.x)/d.x; s0=max(s0,min(a,e)); s1=min(s1,max(a,e)); } else if(o.x<xa||o.x>xb) s1=-1; // lamps along the stream
          if(s0<s1){ v3 p=o+d*(s0+1e-5f); int iy=int(floor(p.y/QH)),iz=clamp(int(floor((p.z-ZF)/QZ)),0,4); int sy=d.y>0?1:-1,sz=d.z>0?1:-1; float ty=d.y!=0?(QH*(iy+(sy>0?1:0))-o.y)/d.y:1e9,tz=d.z!=0?(ZF+QZ*(iz+(sz>0?1:0))-o.z)/d.z:1e9; float dy=d.y!=0?QH/abs(d.y):1e9,dz=d.z!=0?QZ/abs(d.z):1e9;
            for(int k=0;k<24;k++){ if(cellH(iy,iz)){ v2 C=v2((iy+.5f)*QH,ZF+QZ*(iz+.5f)); float a0,a1; if(cyl(o.yz-C,d.yz,.050f,a0,a1)&&a1>s0&&a0<ht){ // sockets first: the tube is wider there
                      for(int e=0;e<4;e++){ float a=max(a0,s0+1e-4f)+(e?0:0); (void)a; break; } if(a0>1e-4f&&a0<ht&&a0>=s0&&a0<=s1){ float x=o.x+d.x*a0,f=fract((x-xa)/SEG)*SEG; if(f<.17f||f>SEG-.17f){ ht=a0; hk=4; hn=v3(0,normalize(o.yz+d.yz*a0-C)); } else if(abs(abs(f-SEG*.5f)-.55f)<.022f){ ht=a0; hk=2; hn=v3(0,normalize(o.yz+d.yz*a0-C)); } }
                      float b0,b1; if(cyl(o.yz-C,d.yz,.036f,b0,b1)&&b0<ht&&b0>1e-4f&&b0>=s0&&b0<=s1){ float x=o.x+d.x*b0,f=fract((x-xa)/SEG)*SEG; if(f>=.16f&&f<=SEG-.16f){ hid=h1(int3(iy,iz,int(floor((x-xa)/SEG))),9); ht=b0; hk=3; hc=v3(xa+SEG*(floor((x-xa)/SEG)+.5f),C); } } } }
                if(min(ty,tz)>min(s1,ht)) break; if(ty<tz){ iy+=sy; ty+=dy; if(abs((iy+.5f)*QH)>WH+.1f) break; } else { iz+=sz; tz+=dz; if(iz<0||iz>4) break; } } } }
        t=ht; if(b==0) t1out=t; v3 T; L+=th*volHall(c,o,d,t,j,T,b==0?12:5); th*=T; if(max(th.x,max(th.y,th.z))<.004f) break; v3 p=o+d*t;
        if(hk==1){ v3 P=p-hc; v3 D=d,E=0; float z0=(ZF+.16f-.27f)*.5f; P.z-=z0; int k=sleeve(c,P,D,th,E,.036f,.031f,.0125f,(-ZF-.43f)*.5f,hid,1.f,c.u.lampc.xyz*flux(c,p)*.35f,r); L+=E; if(k==1) break; o=P+hc; o.z+=z0; d=normalize(D); o+=d*1e-4f; continue; }
        if(hk==3){ v3 P=v3(p.yz-hc.yz,p.x-hc.x),D=v3(d.yz,d.x),E=0; int k=sleeve(c,P,D,th,E,.036f,.031f,.0125f,SEG*.5f-.21f,hid,1.f,c.u.lampc.xyz*flux(c,p)*.35f,r); L+=E; if(k==1) break; o=v3(P.z+hc.x,P.xy+hc.yz); d=normalize(v3(D.z,D.xy)); o+=d*1e-4f; continue; }
        if(hk==4){ float F=fres(max(-dot(d,hn),0.f),1.333f,1.5f); L+=th*flux(c,p)*c.u.lampc.xyz*(.020f+F*.25f); break; }
        if(hk==2){ float br=NZ(v3(p.x*9.f,p.y*9.f,p.z*1.1f)).y,lw=NZ(p*v3(1.1f,1.1f,.35f)+2.f*hn).x; float F=pow(1-max(-dot(d,hn),0.f),3.f); L+=th*flux(c,p)*c.u.lampc.xyz*(.19f+.34f*br)*(.35f+1.3f*sst(.32f,.68f,lw))*(.75f+.3f*abs(hn.y)+.8f*F); break; }   // satin stainless
        if(m==1){ float rr=length(v2(p.y,p.z+1.1f)); if(rr<.9f){ o=v3(XE,p.y,p.z); thru=b==0; continue; } v2 g; v3 al=concW(c,p.yz,6.f,t+dist,g); float fl=sst(1.10f,1.085f,rr); if(fl>0){ float a=atan2(p.y,p.z+1.1f),bo=length(v2((fract(a*16/(2*PI))-.5f)*2*PI/16*1.02f,rr-1.02f)); al=mix(al,v3(.24f,.25f,.245f)*(1-.6f*sst(.030f,.022f,bo)),fl)*(1-.7f*sst(.012f,.0f,abs(rr-1.092f))); } float x2=B2A+SEG*B2N; float E=1.f/(1+.55f*(XE-x2)*(XE-x2)); L+=th*al*(c.u.lampc.xyz*c.u.lamp.z*E+DAY*.02f); break; }
        if(m==2){ L+=th*ambC(c,v3(XC,0,-1),d.z)*2; break; }
        if(m==3){ float fp=t*.0015f; v2 g=c.wav.sample(Lr,(p.xy-v2(.5f*c.u.t.x,0))/(TC*1.7f),level(clamp(log2(fp*1024/TC+1e-4f),2.6f,6.f))).xy*c.u.lamp.w; v3 n=normalize(v3(g,-1)); float ci=-dot(d,n); float F=fres(ci,1.333f,1.f); if(F<1) L+=th*(1-F)*c.u.lampc.xyz*.05f; th*=F; d=reflect(d,n); if(d.z>-.002f) d.z=-.002f; d=normalize(d); o=v3(p.xy,-1e-4f); continue; }
        // concrete floor and walls, lit by the lamps beside them
        { v2 g; bool fl=m==4; v3 n=fl?v3(0,0,1):v3(0,-sign(p.y),0); v3 al=concW(c,fl?p.xy:p.xz,fl?7.f:p.y>0?8.f:9.f,t+dist,g); v3 gd=fl?v3(g,0):v3(g.x,0,g.y); n=normalize(n-gd); float sh=.62f+.75f*abs(n.x)+.35f*(fl?n.y*sign(p.y):n.z)*.6f; L+=th*al*flux(c,p)*c.u.lampc.xyz*c.u.fine.z*max(sh,.2f)*mix(1.f,.62f,sst(B2A-1,B2A+1,p.x)); break; }
    }
    TT=th; return L; }
// ---------------------------------------------------------------- everything a ray can meet
static v2 pd(v3 d){ return v2(atan2(d.y,d.x)/(2*PI)+.5f,acos(clamp(d.z,-1.f,1.f))/PI); }
static v3 panoL(thread const Ctx& c,v3 d,float lod){ return c.pano.sample(Lp,pd(normalize(d)),level(lod)).xyz; }
static v3 trace(thread const Ctx& c,v3 o,v3 d,float j,thread Rng& r,bool pano,int N,bool fine,thread float& ts,thread bool& solid){ // light along one ray (near bubbles are handled by the caller)
    solid=false; if(o.x>=XC){ v3 T; solid=true; return hall(c,o,d,j,r,T,0,ts); }
    Hit H; H.t=90; H.m=0; tank(c,o,d,H,fine); ts=H.t; solid=H.m!=0; v3 T; v3 L=volOpen(c,o,d,H.t,j,r,T,N); if(H.m==0||max(T.x,max(T.y,T.z))<.003f) return L; v3 p=o+d*H.t;
    if(H.m==2) return L+T*surf(c,p,d,H.t*c.u.res.w/max(abs(d.z),.08f),r,pano);
    if(H.m==4){ v3 T2; float q; v3 X=hall(c,v3(XC+1e-4f,p.y,p.z),d,j,r,T2,H.t,q); ts=H.t+min(q,99.f); return L+T*X; }
    v3 n=H.n,al=.2f,sd=c.u.sd.xyz; float dist=H.t,gl=0,ao=1,sh=1; int part=int(H.a+.5f);
    if(H.m==5){ v2 g,uv=part==0?p.xy:part<3?p.xz:p.yz; al=concW(c,uv,part+1.f,dist,g); v3 A=part<3?v3(1,0,0):v3(0,1,0),B=part==0?v3(0,1,0):v3(0,0,1); n=normalize(n-A*g.x-B*g.y);
        if(part==0){ al*=1.12f; if(p.x>3.6f&&p.x<30.2f){ int q; float D=difD(v3(p.xy,.20f),q); ao=clamp(.30f+D/.36f,.30f,1.f); float s=.03f; for(int k=0;k<16&&s<.90f;k++){ float D2=difD(v3(p.xy,0)-sd*s,q); sh=min(sh,clamp(D2/(.004f+s*.05f),0.f,1.f)); s+=max(D2*.9f,.02f); } } float w=min(YW-abs(p.y),XC-p.x); ao*=.55f+.45f*sst(0.f,.9f,w); } else ao=.55f+.45f*sst(0.f,1.2f,p.z-ZB); if(p.x<XI) al*=.80f; }
    else if(H.m==1){ v3 q=toR(p); float k=floor(q.z/PB); float n1=NZ(q*v3(.30f,.85f,.85f)+k*.17f).x,n2=NZ(q*2.6f+k*.07f).y,n3=NZ(q*v3(.35f,.8f,.8f)+k*.17f).x; float rs=sst(.40f,.60f,n1*.55f+n2*.30f+n3*.15f); v3 st=mix(v3(.15f,.170f,.175f),v3(.27f,.29f,.285f),n2); st*=1-.35f*sst(.55f,.70f,NZ(q*v3(.5f,7.f,7.f)).y); v3 ru=mix(v3(.10f,.040f,.022f),v3(.40f,.165f,.050f),sst(.32f,.68f,n2)); al=mix(st,ru,rs); al=mix(al,v3(.34f,.31f,.27f)*(.6f+.8f*n2),.75f*H.a*sst(.35f,.6f,n2+.1f)); gl=.75f*(1-.88f*rs); }
    else if(H.m==6){ if(part==2){ float ix=round(p.x/LX),iy=round(p.y/LY); v2 e=p.xy-v2(ix*LX,iy*LY); float rr=length(e); float sl=sst(.30f,.46f,abs(fract(rr/.0205f)-.5f))*sst(.225f,.21f,rr)*sst(.03f,.05f,rr); al=mix(v3(.010f,.013f,.016f),v3(.085f,.105f,.115f),sl); gl=.04f; } else if(part==3){ al=v3(.055f,.20f,.25f); gl=.25f; } else if(part==1){ float s=NZ(p*v3(.5f,2,2)).y; al=mix(v3(.30f,.325f,.315f),v3(.46f,.48f,.46f),s); al*=1-.4f*sst(.55f,.7f,NZ(p*1.3f).x); gl=.12f; } else { al=v3(.27f,.285f,.285f)*(.7f+.6f*NZ(p*3.f).y); gl=.6f; } ao=clamp((p.z-ZB)/.5f,.35f,1.f); if(part==2) ao=1; }
    else { float s=NZ(p*v3(1.2f,1.2f,.25f)).y; al=v3(.25f,.265f,.265f)*(.6f+.8f*s); gl=.6f; if(H.m==3&&part==2){ float w=NZ(v3(p.y*.8f,p.z*.2f,4)).x; al=mix(al,v3(.40f,.40f,.37f),.5f*sst(.5f,.66f,w)); al*=.85f; } }
    v4 lv=LV(c,p+n*.10f); float nl=max(dot(n,-sd),0.f); v3 S=sunAt(c,p+n*.05f,.5f,v2(0),.3f)*lv.y; float side=H.m==1?1.f+.85f*n.x:1.f+.25f*n.x; float wash=.09f+(H.m==5&&(part==1||part==2)?.36f:H.m==5&&part==4?0.f:.20f)*(1-abs(n.z)); v3 lit=S*(nl*1.55f*sh+wash)+ambC(c,p,n.z)*(H.m==5||H.m==3?(part==4||H.m==3?8.0f*exp(p.z*.13f):4.6f):3.8f)*side*ao*mix(.45f,1.f,lv.z);
    v3 gd; float gg=gateGlow(c,p,gd); lit+=c.u.lampc.xyz*gg*(max(dot(n,gd),0.f)*.34f+.05f)*c.u.lampc.w; if(H.m==3||(H.m==5&&part==4)){ v3 to=v3(XC+.15f-p.x,clamp(p.y,-WH,WH)*.6f-p.y,-1.1f-p.z); float l2=dot(to,to); float ed=max(abs(p.y)-WH,max(ZF-p.z,0.f)); lit+=c.u.lampc.xyz*c.u.lamp.x*((.050f*max(dot(n,to)/sqrt(l2),0.f)+.006f)*exp(-max(ed,0.f)*1.6f)+.010f*exp(-max(ed,0.f)*.55f)*(H.m==3?1.6f:1.f)); }
    v3 X=al*lit; if(gl>0){ float ci=max(-dot(d,n),0.f); float F=gl*(.10f+.90f*pow(1-ci,4.f)); v3 rd=reflect(d,n); if(!pano) X=X*(1-F*.5f)+panoL(c,rd,2.6f)*F; if(H.m!=6||part!=2) X+=S*gl*.55f*pow(max(dot(rd,-sd),0.f),40.f); }
    return L+T*X; }
// ---------------------------------------------------------------- bubbles near the lens: air inside water, real refraction
struct Bub{ v4 a,b,c,v,s; };                                 // rows of world->unit sphere + centre; motion over the shutter + seed; radius, cap, phase, 0
static float capD(v3 q,float ph,float sd){ float w=.05f*sin(q.x*5+ph)*cos(q.y*4-ph*1.3f)+.035f*sin(q.y*9+q.x*4+ph*2.1f); float base=-(q.z+.30f)+.22f*exp(-dot(q.xy,q.xy)*2.2f)+w*1.6f; float a=length(q*v3(1,1,1.02f))-1+w*.35f; float k=.16f,h=max(k-abs(a-base),0.f)/k; return max(a,base)+h*h*k*.25f; }

static bool bubHit2(thread const Bub& B,v3 o,v3 d,float s,float tm,thread float& t,thread v3& n){ v3 C=v3(B.a.w,B.b.w,B.c.w)+B.v.xyz*(s-.5f); v3 e=o-C; float b=dot(e,d),R=B.s.x; if(b*b-dot(e,e)+R*R<0) return false; v3 q=v3(dot(B.a.xyz,e),dot(B.b.xyz,e),dot(B.c.xyz,e)),w=v3(dot(B.a.xyz,d),dot(B.b.xyz,d),dot(B.c.xyz,d)); float A=dot(w,w),bb=dot(q,w),cc=dot(q,q)-1.f,h=bb*bb-A*cc; if(h<0) return false; float t0=(-bb-sqrt(h))/A; if(t0>tm) return false;
    if(B.s.y<.5f){ if(t0<1e-4f) return false; v3 x=q+w*t0; float ph=B.s.z; float wb=.10f*min(1.f,B.s.x/.02f); x+=wb*v3(sin(x.y*3+ph),sin(x.z*4+ph*1.2f),sin(x.x*3-ph))*.5f; n=normalize(B.a.xyz*x.x+B.b.xyz*x.y+B.c.xyz*x.z); t=t0; return true; }
    float l=sqrt(A),tt=max(t0*l-.05f,0.f),te=(-bb+sqrt(h))/A*l; v3 u=w/l; for(int k=0;k<36&&tt<te;k++){ float D=capD(q+u*tt,B.s.z,B.v.w); if(D<.002f){ v3 x=q+u*tt; float E=.01f; v3 g=v3(capD(x+v3(E,0,0),B.s.z,0),capD(x+v3(0,E,0),B.s.z,0),capD(x+v3(0,0,E),B.s.z,0))-D; g/=length(g); n=normalize(B.a.xyz*g.x+B.b.xyz*g.y+B.c.xyz*g.z); t=tt/l; return t<tm; } tt+=D*.85f; } return false; }
static bool bubExit(thread const Bub& B,v3 p,v3 d,float s,thread v3& x,thread v3& n){ // from inside to the far wall
    v3 C=v3(B.a.w,B.b.w,B.c.w)+B.v.xyz*(s-.5f); v3 e=p-C,q=v3(dot(B.a.xyz,e),dot(B.b.xyz,e),dot(B.c.xyz,e)),w=v3(dot(B.a.xyz,d),dot(B.b.xyz,d),dot(B.c.xyz,d)); float A=dot(w,w),bb=dot(q,w),h=bb*bb-A*(dot(q,q)-1); if(h<0) return false; float t=(-bb+sqrt(h))/A;
    if(B.s.y>.5f){ float l=sqrt(A),tt=.04f; v3 u=w/l; for(int k=0;k<30;k++){ float D=-capD(q+u*tt,B.s.z,0); if(D<.002f) break; tt+=D*.85f; } t=tt/l; v3 y=q+u*tt; float E=.01f,D=capD(y,B.s.z,0); v3 g=v3(capD(y+v3(E,0,0),B.s.z,0),capD(y+v3(0,E,0),B.s.z,0),capD(y+v3(0,0,E),B.s.z,0))-D; g/=length(g); n=normalize(B.a.xyz*g.x+B.b.xyz*g.y+B.c.xyz*g.z); x=p+d*t; return true; }
    v3 y=q+w*t; n=normalize(B.a.xyz*y.x+B.b.xyz*y.y+B.c.xyz*y.z); x=p+d*t; return true; }
static v3 env(thread const Ctx& c,v3 p,v3 d,float j,thread Rng& r,float lod){ if(p.x>=XC){ v3 T; float t; return hall(c,p,d,j,r,T,0,t); } return panoL(c,d,lod); }
static v3 bubL(thread const Ctx& c,thread const Bub& B,v3 p,v3 n,v3 d,float s,float j,thread Rng& r,float lod){
    if(dot(n,d)>0) n=-n; float F=fres(-dot(d,n),1.333f,1.f); bool far=p.x>=XC; if(F>=1) return env(c,p+n*1e-4f,reflect(d,n),j,r,lod); v3 L=0; if(!far) L=F*panoL(c,reflect(d,n),lod); else if(rnd(r)<F) return env(c,p+n*1e-4f,reflect(d,n),j,r,lod); float w=far?1:1-F; v3 e=refract(d,n,1.333f),x,m; 
    for(int k=0;k<2;k++){ if(!bubExit(B,p,e,s,x,m)) return L+w*panoL(c,e,lod)*float(!far); if(dot(m,e)>0) m=-m; float G=fres(-dot(e,m),1.f,1.333f); L+=w*(1-G)*env(c,x-m*2e-4f,refract(e,m,1/1.333f),j,r,lod); w*=G; if(far||w<.01f) break; e=reflect(e,m); p=x; }
    return L; }
// ---------------------------------------------------------------- lens
static void camAt(thread const Ctx& c,float s,thread v3& P,thread float3x3& M){ float x=clamp(s,0.f,1.f)*7; int i=min(int(x),6); float f=x-i; P=mix(c.u.camP[i].xyz,c.u.camP[i+1].xyz,f); M=float3x3(normalize(mix(c.u.camX[i].xyz,c.u.camX[i+1].xyz,f)),normalize(mix(c.u.camY[i].xyz,c.u.camY[i+1].xyz,f)),normalize(mix(c.u.camZ[i].xyz,c.u.camZ[i+1].xyz,f))); }
kernel void ktile(CTX_ARGS,constant Bub* B [[buffer(0)]],device ushort* O [[buffer(1)]],uint2 g [[thread_position_in_grid]]){ // which bubbles touch a 16 px tile, nearest first (the list arrives sorted)
    CTX; int nx=int(u.til.x),n=int(u.til.z); device ushort* o=O+(g.y*nx+g.x)*64; int k=0; v2 T=(v2(g)*16+8)/u.res.xy*2-1; T*=v2(u.res.z,-u.res.z*u.res.y/u.res.x); float hw=8*1.5f/u.res.x*2*u.res.z; for(int i=0;i<n&&k<63;i++){ bool hit=false; for(int e=0;e<3&&!hit;e++){ v3 P; float3x3 M; camAt(c,e*.5f,P,M); v3 q=(v3(B[i].a.w,B[i].b.w,B[i].c.w)+B[i].v.xyz*(e*.5f-.5f)-P); q=q*M; float z=q.z; float R=B[i].s.x; if(z<-R) continue; z=max(z,.02f); v2 s=q.xy/z; float ra=(R*1.15f+u.lens.x*abs(1-z/u.lens.y)+(e==1?.0f:0.f))/z*(1+dot(s,s)*.6f)+hw; float mo=0; { v3 P2; float3x3 M2; camAt(c,e<2?e*.5f+.5f:.5f,P2,M2); v3 q2=(v3(B[i].a.w,B[i].b.w,B[i].c.w)+B[i].v.xyz*((e<2?e*.5f+.5f:.5f)-.5f)-P2)*M2; v2 s2=q2.xy/max(q2.z,.02f); v2 dd=s2-s; float h=clamp(dot(T-s,dd)/max(dot(dd,dd),1e-9f),0.f,1.f); mo=length(T-s-dd*h); } hit=mo<ra; } if(hit) o[1+k++]=ushort(i); } o[0]=ushort(k); }
static v3 bubGlow(thread const Ctx& c,v3 p,v3 d,float seed,thread Rng& r){ // mean light of a small bubble seen along d
    v4 v=LV(c,p); float cs=dot(-c.u.sd.xyz,d); v3 S=sunAt(c,p,c.u.sct.z,v2(rnd(r),rnd(r))*2-1,.7f)*v.y; float ph=.07f+1.25f*hg(cs,.66f)+.04f*seed; v3 A=ambC(c,p,.25f)*mix(.4f,1.f,v.z); v3 gd; float gg=gateGlow(c,p,gd); return S*ph*c.u.sct.y+A*c.u.sct.w+c.u.lampc.xyz*c.u.lampc.w*gg*(.12f+.5f*hg(dot(gd,d),.5f)); }
struct Acc{ v4 c,a; };                                       // colour + share covered by near bubbles; share of solid, its distance, depth
kernel void kmain(CTX_ARGS,device Acc* A [[buffer(0)]],constant Bub* B [[buffer(1)]],device const ushort* tl [[buffer(2)]],constant v4& pass [[buffer(3)]],uint2 g [[thread_position_in_grid]]){
    CTX; int W=int(u.res.x); uint id=g.y*W+g.x; uint sd=hsh(id*9781u+uint(u.t.z)*6271u+77u); device const ushort* tt=tl+((g.y/16)*int(u.til.x)+g.x/16)*64; int nb=int(u.til.z)>0?tt[0]:0; Acc q=A[id]; if(pass.x==0){ q.c=0; q.a=0; }
    float ox=h1(int3(g.x,g.y,1),uint(u.t.z)),oy=h1(int3(g.x,g.y,2),uint(u.t.z)),oz=h1(int3(g.x,g.y,3),uint(u.t.z)),ow=h1(int3(g.x,g.y,4),uint(u.t.z)),ov=h1(int3(g.x,g.y,5),uint(u.t.z)),ou=h1(int3(g.x,g.y,6),uint(u.t.z));
    int S0=int(pass.x),S1=int(pass.y); for(int s=S0;s<S1;s++){ Rng r{hsh(sd+uint(s)*2246822519u)}; float k=s+1; v2 jp=fract(v2(ox,oy)+k*v2(.7548776662f,.5698402910f)); float tm=fract(oz+k*.6180339887f); v2 le=fract(v2(ow,ov)+k*v2(.8191725134f,.6710436067f)); float jv=fract(ou+k*.4142135624f);
        jp=v2(jp.x<.5f?sqrt(2*jp.x)-1:1-sqrt(2-2*jp.x),jp.y<.5f?sqrt(2*jp.y)-1:1-sqrt(2-2*jp.y))*.75f+.5f; // tent filter
        v2 n=(v2(g)+jp)/u.res.xy*2-1; v3 P; float3x3 M; camAt(c,tm,P,M); v3 dl=v3(n.x*u.res.z,-n.y*u.res.z*u.res.y/u.res.x,1); float a=2*PI*le.x,rr=sqrt(le.y)*u.lens.x; v3 lo=v3(cos(a)*rr,sin(a)*rr,0); v3 d=normalize(M*(dl*u.lens.y-lo)),o=P+M*lo; 
        float tb=1e9,t; v3 bn=0,nn; int bi=-1; for(int i=0;i<nb;i++){ Bub b=B[tt[1+i]]; if(bubHit2(b,o,d,tm,tb,t,nn)&&t>.012f){ tb=t; bn=nn; bi=tt[1+i]; } }
        v3 L; float ts; bool sol; c.dt=(tm-.5f)*u.t.y; 
        if(bi>=0){ // is anything in front of the bubble?
            bool vis=true; Hit H; H.t=tb; H.m=0; if(o.x<XC){ tank(c,o,d,H,true); if(H.m) vis=false; } else { v3 T; float q1; Rng r2=r; hall(c,o,d,jv,r2,T,0,q1); if(q1<tb) vis=false; }
            if(vis){ Bub b=B[bi]; v3 p=o+d*tb; float cc=u.lens.x*abs(1/tb-1/u.lens.y)*960/u.res.z; L=bubL(c,b,p,bn,d,tm,jv,r,clamp(log2(max(cc,.1f)*.35f),0.f,4.5f)); if(o.x<XC){ float px=b.s.x/tb*960/u.res.z; float wg=b.s.w>0?max(sst(34.f,8.f,px),.35f):sst(9.f,3.f,px); if(wg>0) L=mix(L,max(L,bubGlow(c,p,d,.5f,r)*(.35f+1.3f*pow(max(dot(bn,normalize(-c.u.sd.xyz-d)),0.f),3.f))),wg); v3 T; Rng r3=r; v3 V=volOpen(c,o,d,tb,jv,r3,T,6); L=L*T+V; } else L*=exp(-u.sigh.xyz*tb); q.c+=v4(min(L,v3(400)),1); q.a+=v4(0,0,tb,0); continue; } }
        L=trace(c,o,d,jv,r,false,int(u.misc2.z),true,ts,sol); L=min(max(L,0.f),v3(600)); if(any(isnan(L))||any(isinf(L))) L=0; ts=min(ts,200.f); q.c+=v4(L,0); q.a+=v4(1,ts,ts,0); }
    A[id]=q; }
kernel void kpano(CTX_ARGS,texture2d<float,access::write> o [[texture(9)]],device const float* sp [[buffer(0)]],uint2 g [[thread_position_in_grid]]){ CTX; v2 R=v2(o.get_width(),o.get_height()); v3 L=0; const int S=5; float ts; bool sol; v3 mz=0; for(int s=0;s<S;s++){ Rng r{hsh(g.y*4099u+g.x*7u+s*131u)}; v2 q=(v2(g)+v2(rnd(r),rnd(r)))/R; float ph=(q.x-.5f)*2*PI,th=q.y*PI; v3 d=v3(sin(th)*cos(ph),sin(th)*sin(ph),cos(th)); L+=min(trace(c,u.camP[3].xyz*.5f+u.camP[4].xyz*.5f,d,(s+rnd(r))/S,r,true,int(u.misc2.z),false,ts,sol),v3(90)); } uint i=(g.y*uint(R.x)+g.x)*3; float so=max(sin((g.y+.5f)/R.y*PI),.05f); o.write(v4(L/S+v3(sp[i],sp[i+1],sp[i+2])/so,1),g); }
// ---------------------------------------------------------------- millions of far bubbles
kernel void kfrox(CTX_ARGS,texture3d<float,access::write> o [[texture(9)]],uint2 g [[thread_position_in_grid]]){ // how much of the light gets through the clouds, per view ray and distance
    CTX; uint W=o.get_width(),H=o.get_height(),N=o.get_depth(); v2 n=(v2(g)+.5f)/v2(W,H)*2-1; v3 P; float3x3 M; camAt(c,.5f,P,M); v3 d=normalize(M*v3(n.x*u.res.z*1.02f,-n.y*u.res.z*1.02f*u.res.y/u.res.x,1)); float tau=0,t0=0; for(uint i=0;i<N;i++){ float t=60.f*pow((i+1.f)/N,2.f); float a=0; for(int k=0;k<2;k++) a+=LV(c,P+d*mix(t0,t,(k+.5f)*.5f)).x; tau+=a*.5f*(t-t0)*u.misc2.y; o.write(v4(exp(-tau)),uint3(g,i)); t0=t; } }
static void put(device atomic_float* S,int W,int H,v2 x,float rp,v3 L,float w){ // a small round spot of total weight w
    float R=max(rp,.55f)+.55f; int2 a=int2(floor(x-R)),b=int2(floor(x+R)); if(b.x<0||b.y<0||a.x>=W||a.y>=H) return; float s=0; for(int y=a.y;y<=b.y;y++) for(int i=a.x;i<=b.x;i++){ float l=length(v2(i,y)+.5f-x); s+=sst(R,max(R-1.3f,0.f),l); } if(s<=0) return; for(int y=max(a.y,0);y<=min(b.y,H-1);y++) for(int i=max(a.x,0);i<=min(b.x,W-1);i++){ float l=length(v2(i,y)+.5f-x),k=sst(R,max(R-1.3f,0.f),l)/s*w; if(k<=0) continue; uint q=(y*W+i)*3; atomic_fetch_add_explicit(&S[q],L.x*k,memory_order_relaxed); atomic_fetch_add_explicit(&S[q+1],L.y*k,memory_order_relaxed); atomic_fetch_add_explicit(&S[q+2],L.z*k,memory_order_relaxed); } }
kernel void ksplat(CTX_ARGS,device const Prt* P [[buffer(0)]],device atomic_float* S [[buffer(1)]],device const Acc* A [[buffer(2)]],uint i [[thread_position_in_grid]]){
    CTX; Prt q=P[i]; float vis; v3 p=place(c,q,u.t.x,vis); if(vis<.01f||p.z>-.02f||p.x>XC-.2f) return; v3 C; float3x3 M; camAt(c,.5f,C,M); v3 e=(p-C)*M; if(e.z<.25f) return; float W=u.res.x,H=u.res.y,f=W*.5f/u.res.z; v2 x=v2(W*.5f+e.x/e.z*f,H*.5f-e.y/e.z*f); float D=length(p-C); if(x.x<-40||x.y<-40||x.x>W+40||x.y>H+40||D>58) return; 
    float rp=q.r/e.z*f; v3 d=(p-C)/D; Rng r{hsh(i)}; v3 T=exp(-sigT(c,mix(C.x,p.x,.5f))*D)*c.fx.sample(Lc,v3((x/v2(W,H)-.5f)/1.02f+.5f,sqrt(D/60.f)),level(0)).x; if(max(T.x,max(T.y,T.z))<.004f) return; float gl=.5f+.5f*sin(u.t.x*(3+5*fract(q.s*13))+q.s*60); float area=PI*rp*rp*vis*q.f*(.55f+1.3f*gl*gl*gl); if(area*max(T.y,T.x)<2e-4f) return;
    float nearf=sst(.35f,1.1f,D)*(.22f+.78f*sst(1.4f,5.5f,D)); if(nearf<=0) return; v3 L=bubGlow(c,p,d,q.w,r)*T*nearf; float v2_; v3 p0=place(c,q,u.t.x-u.t.y*.5f,v2_),p1=place(c,q,u.t.x+u.t.y*.5f,v2_); v3 C0,C1; float3x3 M0,M1; camAt(c,0,C0,M0); camAt(c,1,C1,M1); v3 e0=(p0-C0)*M0,e1=(p1-C1)*M1; if(e0.z<.2f||e1.z<.2f) return; v2 x0=v2(W*.5f+e0.x/e0.z*f,H*.5f-e0.y/e0.z*f),x1=v2(W*.5f+e1.x/e1.z*f,H*.5f-e1.y/e1.z*f); float ln=length(x1-x0); int n=clamp(int(ceil(ln/max(.9f,rp*.6f))),1,48);
    for(int k=0;k<n;k++){ v2 y=mix(x0,x1,(k+.5f)/n); int2 iy=int2(y); float cov=1; if(iy.x>=0&&iy.y>=0&&iy.x<int(W)&&iy.y<int(H)&&u.t.w>0){ Acc a=A[iy.y*int(W)+iy.x]; float N=u.t.w; cov=1-a.c.w/N; if(a.a.x>0&&a.a.y/a.a.x<D) cov-=a.a.x/N; } if(cov>.01f) put(S,int(W),int(H),y,rp,L*cov,area/n); } }
kernel void ksplatp(CTX_ARGS,device const Prt* P [[buffer(0)]],device atomic_float* S [[buffer(1)]],uint i [[thread_position_in_grid]]){ CTX; Prt q=P[i*3]; float vis; v3 p=place(c,q,u.t.x,vis); if(vis<.01f||p.z>-.02f||p.x>XC-.2f) return; v3 C=u.camP[3].xyz*.5f+u.camP[4].xyz*.5f; v3 e=p-C; float D=length(e); if(D>40||D<.4f) return; v3 d=e/D; Rng r{hsh(i)}; float W=u.til.w,H=W*.5f; v2 x=pd(d)*v2(W,H); float ppr=W/(2*PI); v3 T=exp(-sigT(c,mix(C.x,p.x,.5f))*D); float rp=q.r/D*ppr; if(u.camP[0].w>0) put(S,int(W),int(H),x,rp,bubGlow(c,p,d,q.w,r)*T*exp(-D*.05f),3*PI*rp*rp*vis*q.f); }
// free points with their own light: sparks of the last world, dust in the lamp hall
struct Dot{ v4 p,v,c; };                                      // position + radius; motion over the shutter; colour, mode (0 own light, 1 lit by lamps, 2 lit by the sun)
kernel void kdots(CTX_ARGS,device const Dot* P [[buffer(0)]],device atomic_float* S [[buffer(1)]],device const Acc* A [[buffer(2)]],uint i [[thread_position_in_grid]]){ CTX; Dot q=P[i]; v3 C0,C1,C; float3x3 M0,M1,M; float W=u.res.x,H=u.res.y,f=W*.5f/u.res.z; const int K=6; v3 L=q.c.xyz; v3 p=q.p.xyz; camAt(c,.5f,C,M); v3 e=(p-C)*M; if(e.z<-.3f) return; float D=length(p-C); Rng r{hsh(i)}; v3 d=(p-C)/D; if(q.c.w==1) L*=flux(c,p)*u.lampc.xyz*u.lamp.x*.06f;  if(q.c.w==2) L*=bubGlow(c,p,d,.5f,r); 
    v3 st=p.x>XC?c.u.sigh.xyz:sigT(c,p.x); L*=exp(-st*D); for(int k=0;k<K;k++){ camAt(c,k/float(K),C0,M0); camAt(c,(k+1)/float(K),C1,M1); v3 e0=(p+q.v.xyz*(k/float(K)-.5f)-C0)*M0,e1=(p+q.v.xyz*((k+1)/float(K)-.5f)-C1)*M1; if(e0.z<.03f||e1.z<.03f) continue; v2 x0=v2(W*.5f+e0.x/e0.z*f,H*.5f-e0.y/e0.z*f),x1=v2(W*.5f+e1.x/e1.z*f,H*.5f-e1.y/e1.z*f); float zz=min(e0.z,e1.z); float rp=q.p.w/zz*f; float coc=u.lens.x*abs(1/zz-1/u.lens.y)*f; float R=rp+coc; if(R>60) continue; float area=PI*rp*rp*sst(14.f,5.f,R*1920/W); int n=clamp(int(ceil(length(x1-x0)/max(.8f,R*.35f))),1,60); for(int m=0;m<n;m++){ v2 y=mix(x0,x1,(m+.5f)/n); int2 iy=int2(y); if(iy.x<0||iy.y<0||iy.x>=int(W)||iy.y>=int(H)) continue; Acc a=A[iy.y*int(W)+iy.x]; float N=u.t.w,cov=1-a.c.w/N; if(a.a.x>0&&a.a.y/a.a.x<D) cov-=a.a.x/N; if(cov>.01f) put(S,int(W),int(H),y,R,L*cov,area/(n*K)); } } }
kernel void kout(CTX_ARGS,device const Acc* A [[buffer(0)]],device const float* S [[buffer(1)]],device v4* O [[buffer(2)]],uint2 g [[thread_position_in_grid]]){ uint i=g.y*uint(u.res.x)+g.x; Acc a=A[i]; float N=u.t.w; O[i]=v4(a.c.xyz/N+v3(S[i*3],S[i*3+1],S[i*3+2]),a.a.z/N); }
kernel void kpick(CTX_ARGS,device const Prt* P [[buffer(0)]],device uint* o [[buffer(1)]],uint i [[thread_position_in_grid]]){ // particles that are large on screen become real bubbles
    CTX; Prt q=P[i]; float vis; v3 p=place(c,q,u.t.x,vis); if(vis<.3f||p.z>-.04f||p.x>XC-.1f) return; v3 C; float3x3 M; camAt(c,.5f,C,M); v3 e=(p-C)*M; float D=length(p-C); float f=u.res.x*.5f/u.res.z; if(D<.09f||e.z<-.2f||D>14) return; float rp=q.r/max(e.z,.05f)*f*1920/u.res.x; if(rp<PICK) return; v2 s=abs(e.xy)/max(e.z,.02f); float mg=1.12f+.25f/max(e.z,.1f); if(s.x>u.res.z*mg||s.y>u.res.z*u.res.y/u.res.x*mg) return;
    float v_; v3 p0=place(c,q,u.t.x-u.t.y*.5f,v_),p1=place(c,q,u.t.x+u.t.y*.5f,v_); device atomic_uint* n=(device atomic_uint*)o; uint k=atomic_fetch_add_explicit(n,1,memory_order_relaxed); if(k>=9000) return; device Bub* B=(device Bub*)(o+4); Bub b; float cap=q.r>.0125f&&fract(q.s*37)<.6f?1:0; float ob=cap>0?1:1/(1+pow(q.r/.0095f,1.6f)*1.1f); float ph=q.s*90+u.t.x*(4+3*fract(q.s*7)); float r=q.r; v3 rr=cap>0?r*v3(1.25f):r*v3(1+.10f*sin(ph)*min(1.f,r/.0065f),1-.10f*sin(ph+1)*min(1.f,r/.0065f),ob*(1+.12f*sin(ph*1.3f)*min(1.f,r/.0065f)))*pow(ob,-.33f);
    float a=.35f*sin(u.t.x*2.6f+q.s*50),g=.35f*cos(u.t.x*2.2f+q.s*31),ya=q.s*40+u.t.x*.7f; v3 z=normalize(v3(a,g,1)),x=normalize(cross(v3(sin(ya),cos(ya),0),z)),y=cross(z,x); b.a=v4(x/rr.x,p.x); b.b=v4(y/rr.y,p.y); b.c=v4(z/rr.z,p.z); b.v=v4(p1-p0,q.s*10); b.s=v4(max(rr.x,max(rr.y,rr.z))*1.06f,cap,ph,1); B[k]=b; }
'''
HOST=r'''// Thin Metal runner: buffers, textures, compute dispatches. Everything else lives in the shader and in Python.
#import <Metal/Metal.h>
#import <Foundation/Foundation.h>
#include <vector>
#include <string>
#include <map>
static id<MTLDevice> D; static id<MTLCommandQueue> Q; static id<MTLLibrary> LB; static std::vector<id<MTLBuffer>> B; static std::vector<id<MTLTexture>> T; static std::map<std::string,id<MTLComputePipelineState>> P; static id<MTLCommandBuffer> C; static double gpu;
extern "C" {
int rt_init(const char* src,char* err,int n){ @autoreleasepool{ if(!D){ D=MTLCreateSystemDefaultDevice(); if(!D){ NSArray* a=MTLCopyAllDevices(); if(a.count) D=a[0]; } if(!D){ strlcpy(err,"no Metal device",n); return 1; } Q=[D newCommandQueue]; }
  MTLCompileOptions* o=[MTLCompileOptions new]; o.mathMode=MTLMathModeFast; NSError* e=nil; LB=[D newLibraryWithSource:@(src) options:o error:&e]; P.clear(); if(!LB){ strlcpy(err,e.localizedDescription.UTF8String,n); return 1; } return 0; } }
int rt_buf(size_t b){ B.push_back([D newBufferWithLength:b options:MTLResourceStorageModeShared]); return (int)B.size()-1; }
void* rt_ptr(int i){ return B[i].contents; }
void rt_free(int i){ B[i]=nil; }
int rt_tex(int dim,int fmt,int w,int h,int d,int mips){ MTLTextureDescriptor* t=[MTLTextureDescriptor new]; t.textureType=dim==3?MTLTextureType3D:MTLTextureType2D; t.pixelFormat=fmt==0?MTLPixelFormatRGBA16Float:fmt==1?MTLPixelFormatR16Float:fmt==2?MTLPixelFormatRGBA32Float:MTLPixelFormatR32Float; t.width=w; t.height=h; t.depth=d; t.mipmapLevelCount=mips; t.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite; t.storageMode=MTLStorageModePrivate; T.push_back([D newTextureWithDescriptor:t]); return (int)T.size()-1; }
static id<MTLCommandBuffer> cb(){ if(!C) C=[Q commandBuffer]; return C; }
const char* rt_run(const char* k,int gx,int gy,int gz,const int* b,int nb,const int* t,int nt,const void* by,int nby){ @autoreleasepool{ id<MTLComputePipelineState> p; auto it=P.find(k); if(it==P.end()){ NSError* e=nil; id<MTLFunction> f=[LB newFunctionWithName:@(k)]; if(!f) return "no such kernel"; p=[D newComputePipelineStateWithFunction:f error:&e]; if(!p) return strdup(e.localizedDescription.UTF8String); P[k]=p; } else p=it->second;
  id<MTLComputeCommandEncoder> e=[cb() computeCommandEncoder]; [e setComputePipelineState:p]; for(int i=0;i<nb;i++) [e setBuffer:B[b[i]] offset:0 atIndex:i]; for(int i=0;i<nt;i++) [e setTexture:T[t[i]] atIndex:i]; if(nby) [e setBytes:by length:nby atIndex:30];
  NSUInteger m=p.maxTotalThreadsPerThreadgroup,w=p.threadExecutionWidth; MTLSize g=gz>1?MTLSizeMake(4,4,4):gy>1?MTLSizeMake(8,8,1):MTLSizeMake(m<256?m:256,1,1); if(g.width*g.height*g.depth>m) g=MTLSizeMake(w<m?w:m,1,1); [e dispatchThreads:MTLSizeMake(gx,gy,gz) threadsPerThreadgroup:g]; [e endEncoding]; return nullptr; } }
void rt_mips(int t){ @autoreleasepool{ id<MTLBlitCommandEncoder> e=[cb() blitCommandEncoder]; [e generateMipmapsForTexture:T[t]]; [e endEncoding]; } }
void rt_clear(int b){ @autoreleasepool{ id<MTLBlitCommandEncoder> e=[cb() blitCommandEncoder]; [e fillBuffer:B[b] range:NSMakeRange(0,B[b].length) value:0]; [e endEncoding]; } }
const char* rt_commit(int wait){ @autoreleasepool{ if(!C) return nullptr; id<MTLCommandBuffer> c=C; C=nil; [c commit]; if(wait){ [c waitUntilCompleted]; gpu=c.GPUEndTime-c.GPUStartTime; if(c.error) return strdup(c.error.localizedDescription.UTF8String); } return nullptr; } }
double rt_time(){ return gpu; }
}
'''
# ------------------------------------------------------------ engine
class Eng:
    def __init__(s):
        os.makedirs(CACHE,exist_ok=True); lib=f'{CACHE}/host_{hashlib.md5(HOST.encode()).hexdigest()[:8]}.dylib'
        if not os.path.exists(lib): open(CACHE+'/host.mm','w').write(HOST); subprocess.check_call(['clang++','-std=c++17','-O2','-fobjc-arc','-dynamiclib','-framework','Metal','-framework','Foundation','-framework','CoreGraphics',CACHE+'/host.mm','-o',lib+f'.{os.getpid()}']); os.replace(lib+f'.{os.getpid()}',lib)
        L=s.L=C.CDLL(lib); L.rt_ptr.restype=C.c_void_p; L.rt_run.restype=C.c_char_p; L.rt_commit.restype=C.c_char_p; L.rt_time.restype=C.c_double; L.rt_buf.argtypes=[C.c_size_t]; s.sz={}
        u=s.uni(0,64,36,1); names='struct Uni{ '+' '.join(f'float4 {k}[{len(v)}];' if v.ndim==2 else f'float4 {k};' for k,v in u.items())+' };'
        e=C.create_string_buffer(20000)
        if L.rt_init(SHADER.replace('//UNI',names).encode(),e,20000): raise RuntimeError(e.value.decode())
        T=lambda dim,fmt,w,h=1,d=1,m=1: L.rt_tex(dim,fmt,w,h,d,m)
        s.nz=T(3,0,128,128,128); s.wav=T(2,2,1024,1024,1,11); s.cau=T(2,0,1024,1024,1,11); s.shd=T(2,3,2400,1100); s.gd=(248,126,94); s.lv=T(3,0,*s.gd); s.pw=1536; s.pano=T(2,0,s.pw,s.pw//2,1,8); s.f1=T(2,0,96,512); s.f2=T(2,0,512,220); s.fx=T(3,1,240,135,72); s.dm=T(2,0,4,4); s.d3=T(3,0,4,4,4)
        s.P=s.buf(NP*32); s.G=s.buf(int(np.prod(s.gd))*4); s.cb=s.buf(1024*1024*4); s.WB=s.buf(80*16); s.arr(s.WB)[:]=waves0().ravel(); s.sp=s.buf(s.pw*(s.pw//2)*12); s.pk=s.buf(16+MAXB*80); s.B=s.buf(MAXB*80); s.D=s.buf(MAXD*48); s.res=None
        s.run('knoise',(128,)*3,[],tex={0:s.nz}); s.go(); s.u=u; s.run('kshadow',(2400,1100),[],{9:s.shd,3:s.dm}); s.run('kflu1',(96,512),[],{9:s.f1,6:s.dm}); s.run('kflu2',(512,220),[],{9:s.f2,7:s.dm}); w=s.buf(256*16); xs=np.arange(256)/4-16.; s.arr(w)[:]=np.stack([np.interp(xs,_x,_y),np.interp(xs,_x,_z),np.interp(xs,_x,_t),xs*0],1).astype(np.float32).ravel(); s.run('kgen',(NP,),[s.P,w]); s.go()
    def buf(s,n): i=s.L.rt_buf(int(n)); s.sz[i]=int(n); return i
    def arr(s,i,ty=np.float32): return np.ctypeslib.as_array(C.cast(s.L.rt_ptr(i),C.POINTER(C.c_uint8)),(s.sz[i],)).view(ty)
    def run(s,k,g,b,tex=None):
        t=[s.nz,s.wav,s.cau,s.shd,s.lv,s.pano,s.f1,s.f2,s.fx]; 
        for i,v in (tex or {}).items():
            while len(t)<=i: t.append(s.dm)
            t[i]=v
        g=tuple(g)+(1,)*(3-len(g)); assert all(v.shape[-1]==4 for v in s.u.values()) if hasattr(s,'u') else 1; by=np.concatenate([v.ravel() for v in s.u.values()]).astype(np.float32).tobytes() if hasattr(s,'u') else b'\0'*4096; assert len(by)<=4096,len(by)
        e=s.L.rt_run(k.encode(),*g,(C.c_int*len(b))(*b),len(b),(C.c_int*len(t))(*t),len(t),by,len(by))
        if e: raise RuntimeError(k+': '+e.decode())
    def go(s,wait=1):
        e=s.L.rt_commit(wait)
        if e: raise RuntimeError(e.decode())
        return s.L.rt_time()
    def uni(s,f,W,H,spp):
        t=f/FPS; sh=shutter(f)/FPS; ks=[cam(t+(i/7-.5)*sh) for i in range(8)]; p,d,u,fov,v=cam(t); th=math.tan(math.radians(fov/2)); f4=lambda a: np.array([[*q,0] if len(q)==3 else q for q in a],np.float32); V=lambda *a: np.array(a,np.float32)
        return dict(t=V(t,sh,f,spp),res=V(W,H,th,2*th/W),lens=V(float(np.interp(p[0],[-2,2,30,33,60],[.002,.0022,.0022,.0016,.002])),float(np.interp(p[0],[-2,4,30,34,60],[2.5,1.6,1.6,2.5,4.])),0,0),til=V(0,0,0,s.pw if hasattr(s,'pw') else 1),misc=V(80,6.5,.9,1.),misc2=V(len(OBJ),.40,26,0),
            camP=f4([k[0] for k in ks]),camX=f4([np.cross(k[1],k[2]) for k in ks]),camY=f4([k[2] for k in ks]),camZ=f4([k[1] for k in ks]),sd=V(*SD,0),sair=V(*SAIR,0),sigs=V(.030,.036,.044,0),sh0=V(-9,-11,48,22),geo=V(XC,XE,0,0),fine=V(*TUNE),
            sun=V((1.,.69,.27,-3),(1.,.70,.28,8),(1.,.65,.29,20),(.66,.95,.86,29)),ext=V((.062,.050,.050,0),(.052,.042,.044,10),(.054,.040,.042,19),(.082,.044,.046,28)),
            lo=V((.0012,.0085,.0130,-6),(.0025,.022,.036,6),(.003,.032,.050,19),(.0025,.024,.032,27)),hi=V((.0030,.0130,.0190,-6),(.022,.066,.082,6),(.030,.086,.100,19),(.016,.066,.070,27)),sct=V(.060,11.,5.0,.7),
            sky0=V(.95,.62,.38,0),sky1=V(.36,.50,.66,0),sky2=V(5.,3.3,1.6,0),obj=np.concatenate([[[*o[3]],[*o[4]],[*o[5]],[*o[6]]] for o in OBJ]).astype(np.float32),cnt=np.array([[a-o[2]*1000,a,o[7],0] for a,o in zip(np.cumsum([o[2]*1000 for o in OBJ]),OBJ)],np.float32),
            gate=V(18.8,*[float(np.interp(18.8,_x,q)) for q in (_y,_z)],1.5*float(sstep(3.4,.8,18.8-p[0]))),gr0=V(-8,-10,-14.8,.16),gr1=V(248,126,94,0),lampc=V(.42,1.0,.93,.8),lamp=V(12.,.0036,.20,.085),sigh=V(.30,.095,.120,0),bank=V(B1A,B1N,B2A,B2N),pipe=V(0,XM,0,1.25),day=V(*DAYC,0))
    def frame(s,f,W,H,spp=32,parts=True):
        n=max(8,int(spp)*(2 if f<12 else 3 if f<96 else 4 if f<170 else 6 if f<198 or f>290 else 9)); u=s.u=s.uni(f,W,H,0); p,d,up,fov,v=cam(f/FPS); open_=p[0]<XC+3
        if s.res!=(W,H):
            for b in getattr(s,'rb',[]): s.L.rt_free(b)
            s.res=(W,H); nt=(-(-W//16),-(-H//16)); s.nt=nt; s.rb=[s.buf(W*H*32),s.buf(W*H*12),s.buf(W*H*16),s.buf(nt[0]*nt[1]*128)]
        A,S,O,TL=s.rb; u['til'][:2]=s.nt
        # water surface, its focusing, bubble clouds and the light in them
        w=s.arr(s.WB).reshape(-1,4); w[:]=waves0(); w[:,3]+=w[:,3]*0-WOM*f/FPS*.55; s.L.rt_clear(s.cb); s.run('kwave',(1024,1024),[s.WB],{0:s.wav,1:s.dm}); s.L.rt_mips(s.wav); s.run('kcau',(2048,2048),[s.cb],{0:s.wav}); s.run('kcau2',(1024,1024),[s.cb],{0:s.cau,2:s.dm}); s.L.rt_mips(s.cau); s.go()
        cb=companions(f,p,(W*.5/float(u['res'][2])))
        if open_:
            s.L.rt_clear(s.G); s.run('kdep',(NP,),[s.P,s.G]); s.run('klv',s.gd,[s.G],{9:s.lv,4:s.d3}); s.go(); s.run('kfrox',(240,135),[],{9:s.fx,8:s.d3}); s.L.rt_clear(s.sp); u['camP'][0,3]=1; s.run('ksplatp',(NP//3,),[s.P,s.sp]); s.run('kpano',(s.pw,s.pw//2),[s.sp],{9:s.pano,5:s.dm}); s.L.rt_mips(s.pano); s.go()
            s.arr(s.pk)[:4]=0; s.run('kpick',(NP,),[s.P,s.pk]); s.go(); nb=min(int(s.arr(s.pk,np.uint32)[0]),MAXB); b=s.arr(s.pk)[4:4+nb*20].reshape(-1,20).copy()
        else: b=np.zeros((0,20),np.float32)
        b=np.concatenate([b,cb]); b=b[np.argsort(((b[:,[3,7,11]]-p)**2).sum(1))][:MAXB]; nb=len(b)
        s.arr(s.B)[:nb*20]=b.ravel(); u['til'][2]=nb
        if nb: s.run('ktile',s.nt,[s.B,TL])
        pas=s.buf(16) if not hasattr(s,'pas') else s.pas; s.pas=pas; st=4; tg=0
        for a in range(0,n,st): s.arr(pas)[:4]=[a,min(a+st,n),0,0]; s.run('kmain',(W,H),[A,s.B,TL,pas]); tg+=s.go()
        u['t'][3]=n; s.L.rt_clear(S)
        if open_: s.run('ksplat',(NP,),[s.P,S,A]); tg+=s.go()
        q=dots(f,p); m=len(q)
        if m: s.arr(s.D)[:m*12]=q.ravel(); s.run('kdots',(m,),[s.D,S,A])
        s.run('kout',(W,H),[A,S,O]); tg+=s.go(); r=s.arr(O).reshape(H,W,4).copy(); near=None
        q=plume(f,p)
        if len(q): s.arr(s.D)[:len(q)*12]=q.ravel(); s.run('kdots',(len(q),),[s.D,S,A]); s.run('kout',(W,H),[A,S,O]); s.go(); near=s.arr(O).reshape(H,W,4)[...,:3]-r[...,:3]
        s.info=f'bubbles {nb} dots {m} gpu {tg:.2f}s'; return milk(f,r[...,:3].copy(),r[...,3],near),r[...,3].copy()
MAXB=9000; MAXD=400000
_g=np.random.default_rng(5); _W=[]
for lam,cnt in ((7,4),(4,6),(2.4,9),(1.4,12),(.8,14),(.45,16),(.25,19)):
    for _ in range(cnt): a=_g.normal(.6,.9); m=14./lam*_g.uniform(.8,1.25); _W.append((round(m*np.cos(a)),round(m*np.sin(a)),lam))
WK=np.array(_W); _k=2*np.pi*np.maximum(np.hypot(WK[:,0],WK[:,1]),1)/14; WOM=np.sqrt(9.81*_k+7.3e-5*_k**3); _wp=_g.uniform(0,2*np.pi,len(_k)); _wa=.21/np.sqrt(len(_k))*_g.uniform(.6,1.4,len(_k))/_k**1.12
def waves0(): return np.stack([WK[:,0],WK[:,1],_wa,_wp],1).astype(np.float32)
def companions(f,p,fpx):
    """Real bubbles that ride in the same current as the lens: trains rising past us, loose clusters, a few wobbling caps. Returns records for the ray tracer (struct Bub)."""
    t=f/FPS; g=np.random.default_rng(21); Q=[]; sh=shutter(f)/FPS; fwd=cam(t)[1]; vc=np.array([np.interp(t+.02,_t,q)-np.interp(t-.02,_t,q) for q in (_x,_y,_z)])/.04
    def add(o,w,r,cap,seed): Q.append(np.c_[o,w,r,cap,seed])
    for i in range(60): # trains: one source each, equal-sized bubbles, uneven gaps
        t0=g.uniform(2.6,8.6); d=g.uniform(.45,2.0); a=g.uniform(-1,1)*d*.95; r=.0035*np.exp(g.normal(.35,.42)); w=.20+.16*min(r/.008,1.); n=int(g.integers(10,46)); gap=np.cumsum(g.exponential(1.,n)*r*5+r*2.2); z=-d*.95-.2+w*(t-t0)-gap; ph=g.uniform(0,6.3)+gap*(22+g.uniform(-6,6)); hx=r*2.2+.012; se=g.random(n); back=-.22*(t-t0)*g.uniform(.3,1.3)
        add(np.stack([d+back+hx*np.cos(ph+t*3),a+hx*np.sin(ph+t*3),z],1),np.full(n,w),r*np.exp(g.normal(0,.10,n)),np.zeros(n),se+i)
    for i in range(26): # clusters of fine ones round a big one
        t0=g.uniform(3.0,8.4); d=g.uniform(.7,2.6); a=g.uniform(-1.05,1.05)*d; n=int(g.integers(14,60)); e=g.normal(size=(n,3))*np.array([.09,.09,.16])*(.5+d*.4); r=.0022*np.exp(g.normal(0,.5,n)); w=.16+.12*np.minimum(r/.004,1.5); add(np.stack([d+e[:,0]-.2*(t-t0),a+e[:,1],-d*.8+e[:,2]+w*(t-t0)],1),w,r,np.zeros(n),g.random(n)*9)
        R=g.uniform(.011,.026); w=.34; add(np.array([[d-.2*(t-t0),a,-d*.8-.12+w*(t-t0)+.0]]),np.array([w]),np.array([R]),np.array([1.]),g.random(1)*9)
    q=np.concatenate(Q); az=math.atan2(fwd[1],fwd[0])*.5; o=q[:,:3].copy(); o[:,0],o[:,1]=q[:,0]*math.cos(az)-q[:,1]*math.sin(az),q[:,0]*math.sin(az)+q[:,1]*math.cos(az); ph=q[:,6]*90+t*(4+3*(q[:,6]*7%1)); o[:,0]+=.010*np.sin(t*3.1+q[:,6]*50); o[:,1]+=.010*np.cos(t*2.7+q[:,6]*40)
    r=q[:,4]; e=np.linalg.norm(o,axis=1); fade=sstep(2.5,3.2,t)*sstep(9.3,8.6,t); r=r*sstep(3.1,2.5,e)*fade*sstep(.16,.24,e); c=p+o; k=(r>.0006)&(c[:,2]<-.05)&(c[:,0]<XC-.15)&(o@fwd>.05)&(r*fpx/np.maximum(o@fwd,.05)>.6); c,r,ph,cap,sd=c[k],r[k],ph[k],q[k,5],q[k,6]; vel=vc*sh+np.c_[-.2*np.ones(k.sum())*sh,np.zeros(k.sum()),q[k,3]*sh]
    if not len(r): return np.zeros((0,20),np.float32)
    ob=np.where(cap>0,1,1/(1+(r/.0095)**1.6*1.1)); m=np.minimum(1,r/.0065); wb=np.stack([1+.10*np.sin(ph)*m,1-.10*np.sin(ph+1)*m,ob*(1+.12*np.sin(ph*1.3)*m)],1); wb=np.where(cap[:,None]>0,1.25,wb*ob[:,None]**-.33)*r[:,None]; z=np.stack([.35*np.sin(t*2.6+sd*50),.35*np.cos(t*2.2+sd*31),np.ones(len(r))],1); z/=np.linalg.norm(z,axis=1)[:,None]; ya=sd*40+t*.7; x=np.cross(np.stack([np.sin(ya),np.cos(ya),0*ya],1),z); x/=np.linalg.norm(x,axis=1)[:,None]; y=np.cross(z,x)
    return np.concatenate([x/wb[:,:1],c[:,:1],y/wb[:,1:2],c[:,1:2],z/wb[:,2:],c[:,2:],vel,sd[:,None]*10,wb.max(1,keepdims=True)*1.06,cap[:,None],ph[:,None],0*ph[:,None]],1).astype(np.float32)
from ride.whitewater import white, noise as _wn
PL0=-20.   # frame (own numbering) at which the lens is swallowed
AIRC=np.array([.60,.80,.95],np.float32)
def airy(f): return float(np.interp(f,[PL0,PL0+6,PL0+14,PL0+24,PL0+38,PL0+60],[5.2,3.4,1.5,.62,.20,0.]))
def milk(f,im,z,near=None): # white water: billows of fine bubbles streaming past the lens, lit from above, thinning as we leave the foot of the fall behind
    warm=float(sstep(PL0+18,PL0+52,f)); return white(im,f,cam_f,shutter(f),airy(f),AIRC*(1-warm)+np.array([.62,.74,.50])*warm,near=near,rise=.25/FPS)
def cam_f(f): return cam(f/FPS)[:4]
def plume(f,p): # the bubbles themselves: dragged down in our wake, slowing, rising
    if f>PL0+80: return np.zeros((0,12),np.float32)
    g=np.random.default_rng(31); n=300000; t=f/FPS; sh=shutter(f)/FPS; a=PL0/FPS-.25+1.9*g.random(n)**1.5; c=np.stack([np.interp(a,_t,q) for q in (_x,_y,_z)],1); fwd=np.stack([np.interp(a+.05,_t,q)-np.interp(a-.05,_t,q) for q in (_x,_y,_z)],1)/.1; cl=g.integers(0,900,n); o=g.normal(size=(900,3))[cl]*np.array([.6,.62,.5])+g.normal(size=(n,3))*np.array([.13,.13,.13]); age=np.maximum(t-a,-.6); r=.0013*np.exp(g.normal(0,.62,n)); r=np.where(g.random(n)<.015,g.uniform(.005,.010,n),np.minimum(r,.006)); rise=.12+.16*np.minimum(r/.002,1.2)
    dr=.16*(1-np.exp(-np.maximum(age,0)/.16)); q=c+o+fwd*(dr*.55)[:,None]; q[:,2]+=rise*np.maximum(age,0); vel=(fwd*.55*np.exp(-np.maximum(age,0)/.16)[:,None]+np.stack([0*rise,0*rise,rise],1))*sh; e=np.linalg.norm(q-p,axis=1); warm=float(sstep(PL0+18,PL0+52,f)); lum=(.55+.65*np.clip(o[:,2]+.4,0,1))*np.exp(g.normal(0,.55,n))*sstep(.16,.42,e)*float(np.interp(f,[PL0,PL0+30,PL0+80],[1.,.8,0.]))*np.exp(-np.maximum(age,0)*.25); k=(e<4.5)&(lum>.01)&(q[:,2]<-.1); C_=(AIRC*(1-warm)+np.array([.85,.95,.62])*warm); return np.c_[q,r,vel,np.zeros(n),C_*lum[:,None]*.85,np.zeros(n)][k].astype(np.float32)
def dots(f,p):
    """Free points with their own motion: fine dust in the lamp channel."""
    t=f/FPS; o=[]; sh=shutter(f)/FPS
    if p[0]>XC-9:
        g=np.random.default_rng(9); n=16000; Lx=24.; q=np.stack([g.uniform(0,Lx,n),g.uniform(-2.5,2.5,n),g.uniform(-2.15,-.04,n)],1); q[:,0]=(q[:,0]+.35*t-p[0]+1.5)%Lx+p[0]-1.5; k=(q[:,0]>XC+.1)&(q[:,0]<XE-.1); r=.0007*np.exp(g.normal(0,.5,n)); o.append(np.c_[q,r,np.tile([.35*sh,0,0],(n,1)),np.zeros(n),np.tile([1.,1.,1.],(n,1))*g.uniform(.4,1.6,n)[:,None],np.ones(n)][k])
        if p[0]>XE-7: # air dragged under where the stream draws down: small bubbles under the falling surface, entrained
            g=np.random.default_rng(12); n=5200; u=(g.random(n)*6.+4.*t)%6.; x=XE+.12+u; a=g.uniform(0,2*np.pi,n); R=.86*np.sqrt(g.random(n)); y=R*np.sin(a); zs=-1.7+1.5*np.exp(-u/.9); z=np.minimum(-1.1+R*np.cos(a),zs-.01)-g.exponential(.10,n)*(1+u*.5); k=(y*y+(z+1.1)**2<.87**2); lum=(.55+.8*np.exp(-u/1.3))*np.exp(-u/3.)*np.minimum(1,(6-u)/1.5)*np.exp(g.normal(0,.5,n)); r=.0011*np.exp(g.normal(0,.5,n)); o.append(np.c_[np.stack([x,y,z],1),r,np.tile([4.*sh,0,0],(n,1)),np.zeros(n),np.array([.55,1.,.90])*lum[:,None],np.zeros(n)][k])
    return np.concatenate(o).astype(np.float32) if o else np.zeros((0,12),np.float32)
_E=None
def picture(f,W=1920,H=1080,spp=32):
    global _E; _E=_E or Eng(); return _E.frame(f,W,H,spp)
def main(a):
    if a[0]=='join': return readjoin(*a[1:2])
    import OpenEXR; out,sc,spp,fr=a[0],float(a[1]),int(a[2]),a[3]; os.makedirs(out,exist_ok=True); F=[int(x) for x in fr.split(',')] if ':' not in fr else list(range(*[int(x) if x else d for x,d in zip((fr.split(':')+['',''])[:3],(0,NF,1))]))
    for f in F:
        q=f'{out}/f{f:05d}'
        if os.path.exists(q+'.npz') and 'force' not in a: continue
        t0=time.time(); im,z=picture(f,round(1920*sc),round(1080*sc),spp); OpenEXR.File(dict(compression=OpenEXR.DWAA_COMPRESSION,type=OpenEXR.scanlineimage),dict(RGB=np.ascontiguousarray(im.astype(np.float16)))).write(q+'.part.exr'); os.replace(q+'.part.exr',q+'.exr'); np.savez_compressed(q+'.npz',z=np.minimum(z,6e4).astype(np.float16),ev=exposure(f),take='plant',f=f); print(f'FRAME {f} {time.time()-t0:.1f}s {_E.info}',flush=True)
if __name__=='__main__': main(sys.argv[1:])
