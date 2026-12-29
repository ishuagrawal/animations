"""Dawn: the outfall. Shared positions, the jet simulation and the sky/shore painter.
World: metres, +X downstream out of the pipe, Z up, still estuary at z=0, pipe mouth at x=0.
  .venv/bin/python layouts/dawn.py sim [dx]     -> cache/dawn/jet/j%04d.npz   (Cartesian window, plays at 48 real frames a second)
  .venv/bin/python layouts/dawn.py bake [k] [front|sky]  -> cache/dawn/sky.npy (whole sky), front.npy (the part we look at, finer): own atmosphere + ray-marched clouds
  .venv/bin/python layouts/dawn.py shore                 -> cache/dawn/shore.npy: far banks, trees, hills, lighthouse, lying mist (needs front.npy)"""
import sys, os, time, numpy as np
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); C=ROOT+'/cache/dawn'; os.makedirs(C+'/jet',exist_ok=True)
R=.90; INV=.42; ZC=INV+R; DEPTH=.30; ZW=INV+DEPTH; U=4.0; G=9.81      # bore radius, invert, axis, water depth, water level in the pipe, flow speed
X0,X1,YH,ZB,ZT=-1.2,5.0,2.2,-.95,1.10                                   # simulation window
T0,T1=1.80,4.60                                                          # real seconds (0 = first film frame) covered by the saved window
SUN_AZ,SUN_EL=14.,4.6; _a,_e=np.radians([SUN_AZ,SUN_EL]); SUN=np.array([np.cos(_e)*np.cos(_a),np.cos(_e)*np.sin(_a),np.sin(_e)])
# ------------------------------------------------------------------ jet
def sim(dx=.02,warm=2.6):
    sys.path[:0]=[ROOT+'/sim',ROOT]; from flow import Flow
    nx,ny,nz=int((X1-X0)/dx),int(2*YH/dx),int((ZT-ZB)/dx); W=Flow(nx,ny,nz,dx); rng=np.random.default_rng(3); W.params(sigma=.072,fric=.004,dens=.15,iters=70); W.bub(k=10.,shear=45,m=260000)
    xn=X0+np.arange(nx+1)*dx; yn=-YH+np.arange(ny+1)*dx; zn=ZB+np.arange(nz+1)*dx; Xn,Yn,Zn=np.meshgrid(xn,yn,zn,indexing='ij',sparse=True)
    bore=R-np.hypot(Yn,Zn-ZC); s=np.where(Xn<0,np.maximum(bore,-9),np.maximum(np.minimum(np.hypot(np.minimum(bore,0),Xn),9),0)); s=np.where((Xn>=0),np.maximum(s,Xn),s)    # headwall plane at x=0 with the bore through it
    s=np.minimum(s,Zn-(ZB+2.2*dx)); s=np.minimum(s,X1-2.2*dx-Xn); s=np.minimum(s,YH-2.2*dx-np.abs(Yn));   # the solver needs solid borders in y and z
    W.sol[:]=np.broadcast_to(s,W.sol.shape)/dx; W.weights(); W.a[2][:]=-G
    def fill(lo,hi,wet,vel):
        i=np.stack(np.meshgrid(*[np.arange(a,b) for a,b in zip(lo,hi)],indexing='ij'),-1).reshape(-1,3).astype(np.float32); ctr=np.array([X0,-YH,ZB])+(i+.5)*dx; i=i[wet(ctr,dx)]; i=np.repeat(i,8,0)+rng.random((len(i)*8,3),np.float32); q=np.array([X0,-YH,ZB])+i*dx; k=wet(q,0); W.emit(np.concatenate([i[k],vel(q[k])],1))
    pw=lambda q,m: (q[:,0]<.0)&(np.hypot(q[:,1],q[:,2]-ZC)<R-.002+m)&(q[:,2]<ZW+m); po=lambda q,m:(q[:,0]>.01-m)&(q[:,2]<m)&(q[:,2]>ZB+2.4*dx-m)&(q[:,0]<X1-2.4*dx+m)&(np.abs(q[:,1])<YH-2.4*dx+m)
    up=lambda q:np.stack([np.full(len(q),U),0*q[:,1],0*q[:,1]],1); st=lambda q:np.zeros((len(q),3))
    fill((2,0,0),(int(-X0/dx)+1,ny,nz),pw,up)
    for a in range(int(-X0/dx),nx-1,24): fill((a,0,0),(min(nx-1,a+24),ny,int((.02-ZB)/dx)+1),po,st)
    print('grid',nx,ny,nz,'particles',W.count,flush=True); V0=W.count; ph=rng.uniform(0,6.28,(40,3)); kv=rng.normal(size=(40,2))*np.array([7.,9.]); om=rng.normal(size=40)*26; am=rng.normal(size=(40,3))*np.array([.05,.045,.05])*np.array(U)/6
    inwet=np.stack(np.meshgrid(np.arange(2,6),np.arange(ny),np.arange(nz),indexing='ij'),-1).reshape(-1,3); q=np.array([X0,-YH,ZB])+(inwet+.5)*dx; inwet=inwet[pw(q,-.2*dx)]
    def source(t): # keep the upstream slab full, with slow turbulent wobble in speed so the surface is never glassy
        near=W.near(6.); c=np.zeros((7,ny,nz),int); np.add.at(c,tuple(np.clip(near[:,:3].astype(int),0,[6,ny-1,nz-1]).T),1); need=inwet[c[tuple(inwet.T)]<6]
        if len(need): i=np.repeat(need,2,0)+rng.random((len(need)*2,3)); q=np.array([X0,-YH,ZB])+i*dx; a=q[:,1:2]*kv[None,:,0]+q[:,2:3]*kv[None,:,1]+om*t; u=np.stack([U+(np.sin(a+ph[:,0])*am[:,0]).sum(1),(np.sin(a+ph[:,1])*am[:,1]).sum(1),(np.sin(a+ph[:,2])*am[:,2]).sum(1)],1); W.emit(np.concatenate([i,u],1))
    t=T0-warm; k=0; save=T0; t0=time.time(); lev=0.; n=0; box=[(4.1-X0)/dx,nx,0,ny,0,2.2+.10/dx]; org=np.array([X0,-YH,ZB])
    pool0=None
    while t<T1:
        dt=min(2.6*dx/max(W.vmax(),1.),.008); dt=min(dt,save-t) if save-t>1e-6 else dt; source(t); res=W.step(dt); t+=dt; n+=1
        if not W.vmax()<11: # a cell trapped against the border can kick a few particles: drop them before they spread
            p=W.parts(); ok=np.isfinite(p).all(1)&(np.abs(p[:,3:]).max(1)<8); W.sink([-1e9,1e9,-1e9,1e9,-1e9,1e9]); W.emit(p[ok]); print('  dropped',(~ok).sum(),'fast particles',flush=True)
        if n%4==0: # hold the pool level with a slot drain in the bed at the far end
            p=W.parts(); far=p[p[:,0]>(2.6-X0)/dx]; col=far[:,0].astype(int)//2*4096+far[:,1].astype(int)//2; top=np.zeros(4096*(nx//2+1),np.float32); np.maximum.at(top,col,far[:,2]); lev=float(np.median(top[top>1]))*dx+ZB   # real free surface, not particle count: the churned pool is thinner than 8 a cell
        if lev>.012: W.sink([box[0],nx,0,ny,0,2.2+(.12 if lev>.09 else .07 if lev>.045 else .03)/dx])
        if n%40==0: print(f'{n} t={t:.2f} np={W.count/1e6:.2f}M level={lev*100:.1f}cm vmax={W.vmax():.1f} res={res:.3f} bub={len(W.bubbles())} {time.time()-t0:.0f}s',flush=True)
        if t>=save-1e-6:
            v,vv,q,d=W.mesh(up=1,rad=2.,rr=.8,smooth=2,relax=4,into=1.2,minn=5); b=W.bubbles(); np.savez(f'{C}/jet/_t.npz',v=(org+v*dx).astype(np.float32),vel=vv.astype(np.float16),q=q,d=(org+d[:,:3]*dx).astype(np.float32),dv=d[:,3:6].astype(np.float16),dn=d[:,6].astype(np.uint8),b=np.concatenate([org+b[:,:3]*dx,b[:,6:7],b[:,9:10]],1).astype(np.float32),bv=b[:,3:6].astype(np.float16),t=t,dx=dx); os.replace(f'{C}/jet/_t.npz',f'{C}/jet/j{k:04d}.npz'); k+=1; save=T0+k/48
# ------------------------------------------------------------------ sky
FR=(-78.,70.,-.6,50.); FRP=34                      # fine front panel: azimuth and elevation limits (degrees, linear), pixels per degree
AIR=dict(R=1.,M=.85,O=1.35)                        # Earth's air on a clean cold morning, plenty of winter ozone (deeper blue overhead)
SKY_W,SKY_H=7168,1280; EL0,EL1,ELP=-2.,90.,.60   # panorama: u=azimuth/360, v=((el-EL0)/(EL1-EL0))**ELP, so most rows sit near the horizon
def sky(W=SKY_W,H=SKY_H,front=False):
    """Clear-air scattering (Rayleigh, haze, ozone, second-order fill) with two cloud decks marched through it, lit from low down.  Linear RGB, no sun disc.  Returns the light of the air and clouds, and what they let through from space."""
    import taichi as ti; ti.init(arch=ti.cpu,default_fp=ti.f32,fast_math=False,cpu_max_num_threads=8); V3=ti.math.vec3; Re=6360e3; Ra=6460e3
    bR=V3(5.802e-6,13.558e-6,33.1e-6)*AIR["R"]; bM=6.5e-6*AIR["M"]; aM=1.4e-6*AIR["M"]; bO=V3(.65e-6,1.881e-6,.085e-6)*AIR["O"]; hM=900.
    out=ti.Vector.field(3,ti.f32,(H,W)); thr=ti.Vector.field(3,ti.f32,(H,W)); fr=int(front); fa0,fa1,fe0,fe1=FR; LT=ti.Vector.field(3,ti.f32,(256,64)); MS=ti.Vector.field(3,ti.f32,(64,32)); sun=V3(*[float(x) for x in SUN])
    @ti.func
    def dens(h): return ti.exp(-h/8000.),ti.exp(-h/hM),ti.max(0.,1-ti.abs(h-25000)/15000)
    @ti.func
    def top(r,mu): return -r*mu+ti.sqrt(ti.max(0.,r*r*(mu*mu-1)+Ra*Ra))
    @ti.func
    def Tr(h,mu): # transmittance to space, table lookup (mu mapped to give resolution at the horizon)
        x=ti.math.clamp((ti.math.sign(mu)*ti.sqrt(ti.abs(mu))*.5+.5)*255,0,254.99); y=ti.math.clamp(ti.sqrt(ti.math.clamp(h/60000.,0,1))*63,0,62.99); i=int(x);j=int(y);a=x-i;b=y-j
        return (LT[i,j]*(1-a)+LT[i+1,j]*a)*(1-b)+(LT[i,j+1]*(1-a)+LT[i+1,j+1]*a)*b
    @ti.kernel
    def lut():
        for i,j in LT:
            m=(i/255.)*2-1; mu=ti.math.sign(m)*m*m; h=(j/63.)**2*60000.; r=Re+h; D=top(r,mu); od=V3(0); n=80; g=1.; dip=-ti.sqrt(ti.max(0.,1-(Re/r)**2))
            for k in range(n): t=D*((k+.5)/n)**2; dt=D*(((k+1)/n)**2-(k/n)**2); hh=ti.sqrt(r*r+t*t+2*r*t*mu)-Re; a,b,c=dens(ti.max(hh,0.)); od+=dt*(bR*a+(bM+aM)*b+bO*c)
            g=ti.math.smoothstep(dip-.012,dip+.004,mu); LT[i,j]=ti.exp(-od)*g
    @ti.kernel
    def ms(): # Hillaire's isotropic multiple-scattering estimate
        for i,j in MS:
            mus=i/63.*2-1; h=(j/31.)**2*50000.+10; r=Re+h; L2=V3(0); F=V3(0); ss=V3(ti.sqrt(1-mus*mus),0,mus); N=8
            for a in range(N):
                for b in range(N):
                    ct=1-2*(a+.5)/N; st=ti.sqrt(1-ct*ct); ph=6.2832*(b+.5)/N; d=V3(st*ti.cos(ph),st*ti.sin(ph),ct); D=top(r,ct); q=r*r*(ct*ct-1)+Re*Re; hit=(q>0) and (ct<0)
                    if hit: D=-r*ct-ti.sqrt(q)
                    T=V3(1); n=20
                    for k in range(n):
                        t=D*(k+.5)/n; dt=D/n; p=V3(0,0,r)+d*t; rr=p.norm(); hh=ti.max(rr-Re,0.); a1,b1,c1=dens(hh); sc=bR*a1+bM*b1; ex=sc+aM*b1+bO*c1; Ts=Tr(hh,p.dot(ss)/rr); st_=ti.exp(-ex*dt); L2+=T*(1-st_)/ex*sc*Ts/12.566; F+=T*(1-st_)/ex*sc; T*=st_
            L2/=N*N; F/=N*N; MS[i,j]=L2/(1-F)
    @ti.func
    def Ms(mus,h): x=ti.math.clamp((mus*.5+.5)*63,0,62.99); y=ti.math.clamp(ti.sqrt(ti.math.clamp(h/50000.,0,1))*31,0,30.99); i=int(x);j=int(y);a=x-i;b=y-j; return (MS[i,j]*(1-a)+MS[i+1,j]*a)*(1-b)+(MS[i,j+1]*(1-a)+MS[i+1,j+1]*a)*b
    @ti.func
    def air(d,D,n): # in-scatter and transmittance along the first D metres from the ground
        mu=d.dot(sun); pr=.0596831*(1+mu*mu); g=.78; pm=.1193662*(1-g*g)*(1+mu*mu)/((2+g*g)*(1+g*g-2*g*mu)**1.5); L=V3(0); T=V3(1); r=Re+2.
        for k in range(n):
            t=D*((k+.5)/n)**2; dt=D*(((k+1)/n)**2-(k/n)**2); p=V3(0,0,r)+d*t; rr=p.norm(); hh=ti.max(rr-Re,0.); a,b,c=dens(hh); s1=bR*a; s2=bM*b; ex=s1+s2+aM*b+bO*c; mus=p.dot(sun)/rr; Ts=Tr(hh,mus); S=(s1*pr+s2*pm)*Ts+(s1+s2)*Ms(mus,hh); e=ti.exp(-ex*dt); L+=T*S*(1-e)/ex; T*=e
        return L,T
    @ti.func
    def h1(p): q=ti.math.fract(p*V3(.1031,.1030,.0973)); q+=q.dot(V3(q[1],q[2],q[0])+33.33); return ti.math.fract((q[0]+q[1])*q[2])
    @ti.func
    def noi(p):
        i=ti.floor(p); f=p-i; u=f*f*f*(f*(f*6-15)+10); r=0.
        for a in range(2):
            for b in range(2):
                for c in range(2): r+=h1(i+V3(a,b,c))*(u[0] if a else 1-u[0])*(u[1] if b else 1-u[1])*(u[2] if c else 1-u[2])
        return r
    @ti.func
    def fbm(p,n):
        a=.5; r=0.; w=0.
        for k in range(n): r+=a*noi(p); w+=a; a*=.52; p=V3(p[0]*.8-p[1]*.6,p[0]*.6+p[1]*.8,p[2])*2.03+V3(17.3,9.1,4.7)
        return r/w
    B0,B1=2500.,3080.
    @ti.func
    def cloud(p,h,lod): # altocumulus: long broken rolls, puffs inside them, open gaps; h = 0..1 through the deck
        q=p/1000.; w=fbm(V3(q[0]*.11,q[1]*.11,3.),3)-.5; q+=V3(w*3.2,-w*2.6,0); cov=fbm(V3(q[0]*.055+7.7,q[1]*.075+1.,1.),4); big=fbm(V3(q[0]*.62+2.,q[1]*.20,.4),4); a=ti.math.smoothstep(.47,.62,cov); b=big*.62+a*.44-.62
        r=0.
        if b>-.16:
            n=fbm(V3(q[0]*1.7,q[1]*1.1,h*1.1),3+lod); tn=fbm(V3(q[0]*7.+n*3.,q[1]*4.4-n*2.,h*2.4),2+lod); b+=(n-.5)*.62+(tn-.5)*.40; b-=ti.abs(h-.38)**2*.55*1.6; r=ti.math.smoothstep(0.,.34,b)     # torn, feathered edges
        return r
    ls=np.radians(-.4); cs=V3(*[float(x) for x in (np.cos(ls)*np.cos(_a),np.cos(ls)*np.sin(_a),np.sin(ls))]); cmu=float(np.sin(np.radians(CLSUN)))
    @ti.func
    def shell(d,h): r=Re+2; m=d[2]; return -r*m+ti.sqrt(r*r*(m*m-1)+(Re+h)**2)
    @ti.kernel
    def paint():
        for y,x in out:
            el=(EL0+(EL1-EL0)*((y+.5)/H)**(1/ELP)); az=(x+.5)/W*6.2831853
            if fr: el=fe0+(fe1-fe0)*(y+.5)/H; az=ti.math.radians(fa0+(fa1-fa0)*(x+.5)/W)
            e=ti.math.radians(ti.max(el,.05)); d=V3(ti.cos(e)*ti.cos(az),ti.cos(e)*ti.sin(az),ti.sin(e)); D=top(Re+2.,d[2]); L,T=air(d,D,40); mu=d.dot(cs)
            # high thin streaks
            t=shell(d,8600.); p=d*t; q=V3(p[0]*.94+p[1]*.34,-p[0]*.34+p[1]*.94,0)/1000.; wv=fbm(V3(q[0]*.05,q[1]*.05,8.),3); q+=V3(0,(wv-.5)*14,0); c=fbm(V3(q[0]*.045,q[1]*.42,2.),6)*.65+fbm(V3(q[0]*.4,q[1]*1.7,5.),4)*.35; m=fbm(V3(q[0]*.03+3,q[1]*.04,9.),3); a=ti.math.clamp((c-.47)*3.2,0,1)*ti.math.smoothstep(.40,.60,m); a=1-ti.exp(-a*ti.min(1/ti.max(d[2],.12),4.)*.24); La,Ta=air(d,t,20); g=.62; ph=.0795775*(1-g*g)/(1+g*g-2*g*mu)**1.5*.55+.045; Cc=Tr(8600.,cmu)*ph*1.55+Ms(d[2]*0+sun[2],8000.)*1.5; L=La+Ta*Cc*a+(L-La)*(1-a); T*=1-a
            # broken deck, marched
            t0=shell(d,B0); t1=shell(d,B1); n=72; ds=(t1-t0)/n; Tc=1.; S=V3(0); jit=.4+.2*h1(V3(x,y,1.)); sunc=Tr(2800.,cmu); amb=Ms(sun[2],2500.)*3.2
            if t0<95000:
                for k in range(n):
                    p=d*(t0+(k+jit)*ds); h=((V3(0,0,Re)+p).norm()-Re-B0)/(B1-B0); de=cloud(p,h,2)
                    if de>.002:
                        od=de*55.; s=50.
                        for j in range(7): pp=p+cs*s; hh=((V3(0,0,Re)+pp).norm()-Re-B0)/(B1-B0); od+=(cloud(pp,hh,1) if (hh>0 and hh<1) else 0.)*s*.55; s*=1.7
                        k_=.017; g1=.80; g2=.15; p1=.0795775*(1-g1*g1)/(1+g1*g1-2*g1*mu)**1.5; p2=.0795775*(1-g2*g2)/(1+g2*g2-2*g2*mu)**1.5; li=ti.exp(-od*k_)*(p1*.42+p2*.5)+ti.exp(-od*k_*.2)*.034; sg=de*k_; e_=ti.exp(-sg*ds); S+=Tc*(1-e_)*(sunc*li*2.6+amb*(.26+.42*h)); Tc*=e_
                    if Tc<.01: break
                fade=ti.math.smoothstep(95000.,50000.,t0); La,Ta=air(d,t0,20); L=L*(1-fade)+fade*(La+Ta*S+(L-La)*Tc); T*=1-fade*(1-Tc)
            L*=22.; lu=L.dot(V3(.2126,.7152,.0722)); L=lu+(L-lu)*(1-.22*ti.math.smoothstep(.5,4.,lu)); L[1]-=.55*ti.max(0.,L[1]-.5*(L[0]+L[2])); out[y,x]=L; thr[y,x]=T   # less of the green cast where gold meets blue
    t=time.time(); lut(); ms(); paint(); a=out.to_numpy(); T=thr.to_numpy(); print('sky',a.shape,f'{time.time()-t:.0f}s',flush=True); ti.reset()
    from scipy.ndimage import median_filter; lu=a.sum(-1); md=median_filter(lu,5); a*=np.minimum(1,1.04*md/np.maximum(lu,1e-6))[...,None]; return a,T   # drop single-pixel glints left by the march
CLSUN=1.35                                         # how low the sun stands for the clouds (degrees): lower = redder undersides
def bake(k=1.,only=''): # k<1: quick preview
    k=float(k)
    for nm,W,H,fr in (('front',int((FR[1]-FR[0])*FRP*k),int((FR[3]-FR[2])*FRP*k),True),('sky',int(SKY_W*.6*min(1,k)),int(SKY_H*.6*min(1,k)),False)):
        if only and nm!=only: continue
        a,T=sky(W,H,fr); np.savez(f'{C}/{nm}_raw.npz',a=a.astype(np.float32),T=T.astype(np.float32)); develop(nm)
def develop(nm): # colour of the morning: the physics as painted, its saturation raised where cloud and gold are, clouds a little rosier away from the sun
    z=np.load(f'{C}/{nm}_raw.npz'); a,T=z['a'],z['T'].mean(-1,keepdims=True); H,W=a.shape[:2]
    if nm=='front': az=FR[0]+(FR[1]-FR[0])*(np.arange(W)+.5)/W; el=FR[2]+(FR[3]-FR[2])*(np.arange(H)+.5)/H
    else: az=(np.arange(W)+.5)/W*360; az=np.where(az>180,az-360,az); el=EL0+(EL1-EL0)*((np.arange(H)+.5)/H)**(1/ELP)
    A,E=np.meshgrid(az.astype(np.float32),el.astype(np.float32)); far=np.clip(np.hypot((A-SUN_AZ)*np.cos(np.radians(E)),E-SUN_EL)/38,0,1)[...,None]; lu=(a@np.array([.2126,.7152,.0722],np.float32))[...,None]; cl=np.clip(1-T,0,1); hi=np.clip((E-6)/34,0,1)[...,None]
    a=lu+(a-lu)*(1.10+.18*cl); warm=np.clip((a[...,:1]-a[...,2:])/np.maximum(lu,1e-4),0,1); a=a*(1-warm*np.array([0,.045,-.10])); a=a*(1+cl*(.35+.65*far)*(np.array([1.06,.93,1.20])-1)); a=a*(1-hi*(1-cl)*np.array([.34,.27,.14])); np.save(f'{C}/{nm}.npy',np.maximum(a,0).astype(np.float16))
def look(az=9.5,el=3.8,fov=88,ev=-.35,w=1600,h=900): # quick perspective view of front.npy and shore.npy, for judging the composition
    from scipy.ndimage import map_coordinates; sys.path.insert(0,ROOT+'/post'); from grade import simple
    f=w/2/np.tan(np.radians(fov/2)); X,Y=np.meshgrid(np.arange(w)-w/2+.5,h/2-np.arange(h)-.5); e,b=np.radians([el,az]); F=np.array([np.cos(e)*np.cos(b),np.cos(e)*np.sin(b),np.sin(e)]); Rr=np.array([np.sin(b),-np.cos(b),0]); Up=np.cross(Rr,F); d=F+X[...,None]/f*Rr+Y[...,None]/f*Up; d/=np.linalg.norm(d,axis=-1,keepdims=True); E=np.degrees(np.arcsin(d[...,2])); A=np.degrees(np.arctan2(d[...,1],d[...,0])); Em=np.abs(E)
    def samp(im,lim): a0,a1,e0,e1=lim; H,W=im.shape[:2]; return np.stack([map_coordinates(im[...,i].astype(np.float32),[(Em-e0)/(e1-e0)*H-.5,(A-a0)/(a1-a0)*W-.5],order=1,mode='nearest' if im.shape[2]==3 else 'constant') for i in range(im.shape[2])],-1)
    im=samp(np.load(C+'/front.npy'),FR); sd=np.degrees(np.arccos(np.clip(np.stack([d[...,0],d[...,1],np.abs(d[...,2])],-1)@SUN,-1,1))); im+=np.clip((.30-sd)/.05,0,1)[...,None]*np.array([1,.62,.28])*150
    if os.path.exists(C+'/shore.npy'): q=samp(np.load(C+'/shore.npy'),SH); im=im*(1-q[...,3:])+q[...,:3]
    im[E<0]*=(.12+.75*np.exp(-np.abs(E)/9.))[E<0][:,None]; return simple(im.astype(np.float32),ev)      # below the horizon: a flat mirror
# ------------------------------------------------------------------ shore
LH=dict(az=4.2,h=1.75)          # where the lighthouse stands (degrees), how tall it looks
SH=(-80.,104.,-.12,5.4); SHP=62   # azimuth and elevation limits in degrees, pixels per degree
def n2(x,y,seed=0,octv=5,gain=.55): # smooth value noise
    r=np.zeros(np.broadcast(x,y).shape,np.float32); w=0; a=1.; g=np.random.default_rng(seed); T=g.random((256,256)).astype(np.float32)
    for o in range(octv):
        X=x*2.**o+g.random()*99+500; Y=y*2.**o+g.random()*99+500; i=np.floor(X).astype(int); j=np.floor(Y).astype(int); f=(X-i).astype(np.float32); h=(Y-j).astype(np.float32); f=f*f*(3-2*f); h=h*h*(3-2*h); i0,i1,j0,j1=i&255,(i+1)&255,j&255,(j+1)&255; r+=a*((T[i0,j0]*(1-f)+T[i1,j0]*f)*(1-h)+(T[i0,j1]*(1-f)+T[i1,j1]*f)*h); w+=a; a*=gain
    return r/w
def shore(skyimg=None):
    """Far banks as one long painted strip (premultiplied RGBA): two hill ridges, a low far shore, and tree lines that open where the sun rises. Air and mist thicken with distance."""
    a0,a1,e0,e1=SH; w,h=int((a1-a0)*SHP),int((e1-e0)*SHP); az=a0+(np.arange(w)+.5)/SHP; el=e0+(np.arange(h)+.5)/SHP; A,E=np.meshgrid(az,el); S=np.load(C+'/sky.npy').astype(np.float32) if skyimg is None else skyimg; hh,ww=S.shape[:2]
    row=lambda e: S[int(((e-EL0)/(EL1-EL0))**ELP*hh)]; from scipy.ndimage import gaussian_filter1d as g1; hz=(row(.7)+row(1.6)+row(3.))/3; hz=g1(hz,ww/360*2.2,axis=0,mode='wrap'); air=np.stack([np.interp(az%360,(np.arange(ww)+.5)/ww*360,hz[:,i]) for i in range(3)],-1)[None]; av=air.mean(); cool=np.clip((np.abs(az-SUN_AZ)-7)/38,0,1)[None,:,None]; al_=air@np.array([.2126,.7152,.0722]); air=air*.80; air=air*(1-.72*cool)+.72*cool*al_[...,None]*.80*np.array([.86,.93,1.26])     # away from the sun the haze turns from gold to mauve and blue
    sd=np.abs(az-SUN_AZ)[None,:,None]; glow=np.exp(-(sd/9)**2); out=np.zeros((h,w,4),np.float32); px=1./SHP
    def over(col,al): al=al[...,None] if al.ndim==2 else al; out[...,:3]=out[...,:3]*(1-al)+col*al; out[...,3:]=out[...,3:]*(1-al)+al
    def ridge(H,T,tone,soft=1.,fuzz=0.): f=H[None]+(n2(A*9,E*9,31,4)-.5)*fuzz-E; al=np.clip(f/(px*soft)+.5,0,1); t=(.8+.5*n2(A*1.2,E*5,7,5))[...,None]; over(air*(1-T)+np.array(tone)*t*T,al)
    def mist(dist,tau,top,seed,k=1.0): h_=np.maximum(E,0)*np.pi/180*dist; q=n2(A*.16,h_*.10,seed,4)*1.3+n2(A*1.1,h_*.5,seed+1,4)*.7; t=tau*np.exp(-(h_/(top*(.35+q**2*1.3)))**1.3)*(.25+q); over(air*(1.0+.35*glow)*k,1-np.exp(-t))
    n1=lambda x,sc,seed,o=5: n2(x*sc,x*0+.5,seed,o)
    sdw=np.clip(np.abs(az-SUN_AZ-2)/34,0,1)**1.35; fbmr=lambda sc,seed: 1-np.abs(2*n1(az,sc,seed,5)-1)
    ridge(.35+sdw*(2.2+3.6*(n1(az,.050,3,3)-.35)+.75*fbmr(.16,4))+.05*n1(az,1.6,6,4),.30,(.085,.105,.185),2.); mist(9000,.55,95,39)
    ridge(.28+sdw*(1.35+2.7*(n1(az,.075,13,3)-.40)+.55*fbmr(.22,14))+.05*n1(az,2.1,16,4),.46,(.062,.080,.140),1.5); mist(5200,.60,48,40)
    ridge(np.maximum(.16,.10+1.35*n1(az,.035,11,5)-.45*np.exp(-((az-16)/16)**2))+.05*n1(az,2.5,12),.58,(.045,.060,.085),fuzz=.05); mist(2600,.45,16,42)
    ridge(.17+.16*n1(az,.16,21,5)+.10*n1(az,1.6,22,4),.76,(.030,.040,.042),fuzz=.12); mist(1100,.6,5,44)
    def trees(lo,hi,dist,hm,T,tone,seed,step): # one bank: crowns as noisy blobs, taller away from the gap; lo/hi = azimuth where the bank starts and where it reaches full height
        g=np.random.default_rng(seed); sg=np.sign(hi-lo); end=(a1 if sg>0 else a0); a=lo; F=np.full((h,w),-9.,np.float32); B=np.zeros((h,w),np.float32); cen=[]
        while (a-end)*sg<0: k=np.clip((a-lo)/(hi-lo),0,1); ht=np.degrees(hm*(.30+.70*k)*g.uniform(.55,1.18)/dist); cen.append((a,ht,g.uniform(.36,.62)*ht*(1. if g.random()<.86 else .42),g.random())); a+=sg*step*ht*g.uniform(.35,1.1)*(1 if g.random()<.93 else 2.6)
        N=(n2(A*5.5,E*5.5,seed+1,3)-.5)*1.05+(n2(A*24,E*24,seed+2,4)-.5)*1.25; cen=[cen[i] for i in g.permutation(len(cen))]
        for a,ht,wd,b in cen:
            i0,i1=max(0,int((a-1.9*wd-a0)*SHP)),min(w,int((a+1.9*wd-a0)*SHP)+1); 
            if i1<=i0+1: continue
            x=(az[i0:i1]-a)[None]/wd; y=(el-ht*.56)[:,None]/(ht*.5); u=1-np.abs(x)**2.2-np.abs(y)**2.2*np.where(y>0,1.,.55); m=u>F[:,i0:i1]; F[:,i0:i1]=np.where(m,u,F[:,i0:i1]); lit=.62+.5*b+.35*np.clip(y,-1,1)-.18*np.sign(SUN_AZ-a)*(-x); B[:,i0:i1]=np.where(m,lit,B[:,i0:i1])
        k=np.clip((az-lo)*sg/abs(hi-lo),0,1)[None]; bush=np.degrees(1.5*(.35+k)*(.5+n1(az,.9,seed+5,5))/dist)[0]*(((az-lo)*sg)>0); f=np.maximum(F+N,(bush[None]-E)/.10+N*.6); al=np.clip(f/.16,0,1); al*=np.clip((E+.02)/px,0,1)*0+1; shade=np.clip(B,.35,1.6)*(.72+.75*n2(A*8,E*8,seed+3,4)); rim=np.clip(1-f/.45,0,1)*glow[...,0]; c=np.array(tone)*shade[...,None]*T+air*(1-T)+rim[...,None]*air*.16; over(c,al)
    trees(1.5,-15,620,24,.62,(.020,.028,.026),50,.52); mist(620,.85,2.6,46)
    # a small harbour light on the end of the low spit: tapered tower, gallery, lantern still burning
    a_,h_,b_=LH['az'],LH['h'],.10; x=np.abs(A-a_); q=np.clip((E-b_)/h_,0,1); hw=np.where(q<.76,.150-.075*q/.76,np.where(q<.795,.120,np.where(q<.92,.056,.068*np.sqrt(np.clip(1-((q-.92)/.08)**2,0,1))))); fade=np.clip((E+.02)/.62,0,1)**.8; al=np.clip((hw*h_/1.5-x)/px+.5,0,1)*(E<b_+h_)*(E>-.05)*fade; body=np.array([.050,.050,.056])*(1.15+.5*np.clip((A-a_)/.1,-1,1))[...,None]; over(body*.80+air*.20,al); house=np.clip((.16-np.abs(A-a_+.30))/px+.5,0,1)*np.clip((.13+b_+.11*(1-np.abs(A-a_+.30)/.16)-E)/px+.5,0,1)*(E>-.05)*fade; over(np.array([.05,.05,.058])*.72+air*.28,house); spit=.55*np.clip((.085+.05*n1(az,1.1,71,4)[None]*np.exp(-((A-a_-.4)/2.2)**2)*2-.10*np.clip(np.abs(A-a_)/3.6,0,1)**2-E)/px+.5,0,1)*(np.abs(A-a_)<6); over(np.array([.030,.036,.034])*.68+air*.32,spit)
    r2=((A-a_)**2+(E-b_-h_*.865)**2); lamp=np.exp(-r2/.034**2)*9.+np.exp(-r2/.16**2)*.50+.10*np.exp(-np.sqrt(r2)/.35); out[...,:3]+=lamp[...,None]*np.array([1.,.70,.34])
    trees(27,44,430,20,.70,(.019,.026,.020),70,.50); mist(430,.9,1.9,47)
    trees(-19,-40,300,17,.80,(.015,.021,.016),90,.55); mist(300,1.0,1.5,48,1.02)
    out[E<-.0]=out[E<-.0]; np.save(C+'/shore.npy',out.astype(np.float16)); print('shore',out.shape,'trees painted',av); return out
def view(name,*v): # view NAME az,el,fov,ev ...   -> shots/NAME.png
    from PIL import Image; Image.fromarray(np.vstack([(look(*map(float,q.split(',')))*255).astype(np.uint8) for q in v or ('9.5,3.8,88,-.35',)])).save(f'{ROOT}/out/shots/{name}.png')
if __name__=='__main__':
    if sys.argv[1]=='sim': sim(*[float(a) for a in sys.argv[2:]])
    else: globals()[sys.argv[1]](*sys.argv[2:])
