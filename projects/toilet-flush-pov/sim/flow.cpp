// flow.cpp: APIC liquid solver on a MAC grid whose x axis follows a pipe centre line (curvilinear frame), or plain Cartesian when kappa = 0.
// Exact metric h = 1 - ky*y - kz*z, cut-cell solids, ghost-fluid free surface with surface tension, wall friction, moving window.
#include <dispatch/dispatch.h>
#include <vector>
#include <cmath>
#include <cstring>
#include <cstdlib>
#include <cstdio>
#include <algorithm>
#include <atomic>
#include <chrono>
typedef float F;
template<class T> static void par(int n,const T&f){ dispatch_apply((size_t)n,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^(size_t i){ f((int)i); }); }
static inline bool bad(F x){ uint32_t b; memcpy(&b,&x,4); return (b&0x7f800000u)==0x7f800000u; }
static double now(){ return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
static inline F cl(F x,F a,F b){ return x<a?a:(x>b?b:x); }
struct P { F x,y,z,u,v,w,c[9]; };
static int nx,ny,nz,NX,NY,NZ; static size_t N; static F dx; static F yc,zc; // centre line sits at cell coordinate (yc,zc)
static std::vector<F> U,V,W,WU,WV,WW,phi,phs,pr,rhs,dia,cx,cy,cz,sol,wx,wy,wz,tmp,gx,gy,gz,ky,kz;
static std::vector<unsigned char> mu,mv,mw,m2;
static std::vector<P> p,q; static std::vector<int> start,cid; static std::vector<std::atomic<int>> cnt;
static size_t np=0; static F sigma=0.072f, fric=0.02f, dens=0.15f, visc=0; static int iters=60; static double tm[8]; static F uin=-1; static const int IB=2; // driven upstream face (uin>=0): no pressure outlet behind the window
static void shiftb(int n); static void clearb();
#define I(i,j,k) (((size_t)(i)*NY+(j))*NZ+(k))
struct Body{ F x,y,z,ax,ay,az,r,hl,u,v,w,wx,wy,wz,k; }; static std::vector<Body> bodies;
extern "C" {
void init(int a,int b,int c,F d,F yc_,F zc_){ nx=a;ny=b;nz=c;NX=a+1;NY=b+1;NZ=c+1;N=(size_t)NX*NY*NZ;dx=d;yc=yc_;zc=zc_;
  for(auto*v:{&U,&V,&W,&WU,&WV,&WW,&phi,&phs,&pr,&rhs,&dia,&cx,&cy,&cz,&sol,&wx,&wy,&wz,&tmp}) v->assign(N,0);
  for(auto*v:{&gx,&gy,&gz,&ky,&kz}) v->assign(NX+1,0); for(auto*v:{&mu,&mv,&mw,&m2}) v->assign(N,0); start.assign(N+1,0); cnt=std::vector<std::atomic<int>>(N+1); p.clear(); np=0; bodies.clear(); clearb(); }
void params(F s,F f,F d,int it,F vi){ sigma=s;fric=f;dens=d;iters=it;visc=vi; }
F* solid(){ return sol.data(); } F* arr(int w){ F* a[]={gx.data(),gy.data(),gz.data(),ky.data(),kz.data()}; return a[w]; }
size_t count(){ return np; }
void emit(const F* d,size_t n0){ size_t n=0; p.resize(np+n0); for(size_t i=0;i<n0;i++){ F X=d[6*i],Y=d[6*i+1],Z=d[6*i+2]; if(!(X>1.02f&&X<nx-1.02f&&Y>.02f&&Y<ny-.02f&&Z>.02f&&Z<nz-.02f)) continue; P&a=p[np+n]; n++; memset(&a,0,sizeof(P)); a.x=d[6*i];a.y=d[6*i+1];a.z=d[6*i+2];a.u=d[6*i+3];a.v=d[6*i+4];a.w=d[6*i+5]; } np+=n; p.resize(np); }
void body(int n,const F*d){ bodies.resize(n); memcpy(bodies.data(),d,n*sizeof(Body)); }
void weights(){ // open fraction of each face from the solid distance at nodes (positive = open)
  par(NX,[&](int i){ for(int j=0;j<NY;j++)for(int k=0;k<NZ;k++){ size_t c=I(i,j,k);
    auto fr=[&](F a,F b,F d,F e){ F s=0; F v[4]={a,b,e,d}; for(int q=0;q<4;q++){ F m=v[q],n=v[(q+1)&3]; s+= (m>0&&n>0)?1:((m<=0&&n<=0)?0:std::max(m,n)/(fabsf(m)+fabsf(n)+1e-9f)); } s*=.25f; return s<.05f?0.f:s; };
    wx[c]=(j<ny&&k<nz)?fr(sol[c],sol[c+NZ],sol[c+1],sol[c+NZ+1]):0;
    wy[c]=(i<nx&&k<nz)?fr(sol[c],sol[c+NY*NZ],sol[c+1],sol[c+(size_t)NY*NZ+1]):0;
    wz[c]=(i<nx&&j<ny)?fr(sol[c],sol[c+NY*NZ],sol[c+NZ],sol[c+(size_t)NY*NZ+NZ]):0; } }); }
void shift(int n){ // the window moves n cells downstream; caller refills the last n+1 slices of solid and the per-slice arrays
  if(n<=0) return; size_t s=(size_t)n*NY*NZ; for(auto*v:{&sol,&pr}){ memmove(v->data(),v->data()+s,(N-s)*4); }
  std::fill(pr.end()-s,pr.end(),0.f); size_t m=0; for(size_t i=0;i<np;i++){ p[i].x-=n; if(p[i].x>1.01f) p[m++]=p[i]; } np=m; p.resize(np); for(auto&b:bodies) b.x-=n; shiftb(n); }
}
static inline F tri(const F*a,F x,F y,F z){ x=cl(x,0,NX-1.001f);y=cl(y,0,NY-1.001f);z=cl(z,0,NZ-1.001f); int i=x,j=y,k=z; F fx=x-i,fy=y-j,fz=z-k; size_t c=I(i,j,k),A=(size_t)NY*NZ;
  F a0=a[c]*(1-fz)+a[c+1]*fz,a1=a[c+NZ]*(1-fz)+a[c+NZ+1]*fz,b0=a[c+A]*(1-fz)+a[c+A+1]*fz,b1=a[c+A+NZ]*(1-fz)+a[c+A+NZ+1]*fz; return (a0*(1-fy)+a1*fy)*(1-fx)+(b0*(1-fy)+b1*fy)*fx; }
static inline void sgrad(F x,F y,F z,F*g){ g[0]=tri(sol.data(),x+.5f,y,z)-tri(sol.data(),x-.5f,y,z); g[1]=tri(sol.data(),x,y+.5f,z)-tri(sol.data(),x,y-.5f,z); g[2]=tri(sol.data(),x,y,z+.5f)-tri(sol.data(),x,y,z-.5f); }
static inline F lin(const std::vector<F>&a,F x){ x=cl(x,0,NX-1.001f); int i=x; F f=x-i; return a[i]*(1-f)+a[i+1]*f; }
static inline F met(F x,F y,F z){ return cl(1-(lin(ky,x)*(y-yc)+lin(kz,x)*(z-zc))*dx,.25f,3.f); }
static inline void vel(F x,F y,F z,F*o){ o[0]=tri(U.data(),x,y-.5f,z-.5f); o[1]=tri(V.data(),x-.5f,y,z-.5f); o[2]=tri(W.data(),x-.5f,y-.5f,z); }
static void sortp(){ size_t n=np; cid.resize(n); q.resize(n); const int B=65536; int nb=(int)((n+B-1)/B);
  par(NX,[&](int i){ for(size_t c=I(i,0,0);c<I(i,0,0)+(size_t)NY*NZ;c++) cnt[c].store(0,std::memory_order_relaxed); });
  par(nb,[&](int b){ for(size_t a=(size_t)b*B;a<std::min(n,(size_t)(b+1)*B);a++){ P&r=p[a]; int i=std::max(0,std::min(nx-1,(int)r.x)),j=std::max(0,std::min(ny-1,(int)r.y)),k=std::max(0,std::min(nz-1,(int)r.z)); int c=(int)I(i,j,k); cid[a]=c; cnt[c].fetch_add(1,std::memory_order_relaxed);} });
  int s=0; for(size_t c=0;c<N;c++){ start[c]=s; s+=cnt[c].load(std::memory_order_relaxed); cnt[c].store(start[c],std::memory_order_relaxed);} start[N]=s;
  par(nb,[&](int b){ for(size_t a=(size_t)b*B;a<std::min(n,(size_t)(b+1)*B);a++) q[cnt[cid[a]].fetch_add(1,std::memory_order_relaxed)]=p[a]; }); p.swap(q); }
static void levelset(){ const F r=.95f; par(nx,[&](int i){ for(int j=0;j<ny;j++)for(int k=0;k<nz;k++){ size_t c=I(i,j,k); F m=9; F X=i+.5f,Y=j+.5f,Z=k+.5f;
   for(int a=std::max(0,i-1);a<=std::min(nx-1,i+1);a++)for(int b=std::max(0,j-1);b<=std::min(ny-1,j+1);b++){ int s0=start[I(a,b,std::max(0,k-1))],s1=start[I(a,b,std::min(nz-1,k+1))+1]; for(int s=s0;s<s1;s++){ F d=(p[s].x-X)*(p[s].x-X)+(p[s].y-Y)*(p[s].y-Y)+(p[s].z-Z)*(p[s].z-Z); if(d<m) m=d; } }
   F f=std::min(sqrtf(m)-r,2.f); F so=.125f*(sol[c]+sol[c+1]+sol[c+NZ]+sol[c+NZ+1]+sol[c+(size_t)NY*NZ]+sol[c+(size_t)NY*NZ+1]+sol[c+(size_t)NY*NZ+NZ]+sol[c+(size_t)NY*NZ+NZ+1]); if(f<.6f&&so<0) f=std::min(f,-.5f); phi[c]=f; } }); }
static void blur(std::vector<F>&a,int pass){ size_t A=(size_t)NY*NZ; for(int t=0;t<pass;t++){ par(nx,[&](int i){ for(int j=0;j<ny;j++)for(int k=0;k<nz;k++){ size_t c=I(i,j,k); F s=2*a[c]; s+=a[i?c-A:c]+a[i<nx-1?c+A:c]+a[j?c-NZ:c]+a[j<ny-1?c+NZ:c]+a[k?c-1:c]+a[k<nz-1?c+1:c]; tmp[c]=s*.125f; } }); a.swap(tmp); } }
static void p2g(){ for(auto*v:{&U,&V,&W,&WU,&WV,&WW}) par(NX,[&](int i){ memset(v->data()+I(i,0,0),0,(size_t)NY*NZ*4); });
  const int BW=4; int nb=(nx+BW-1)/BW; auto sp=[&](F*A,F*Wt,F x,F y,F z,F v,const F*c){ int i=x,j=y,k=z; F fx=x-i,fy=y-j,fz=z-k; size_t b=I(i,j,k); size_t S=(size_t)NY*NZ;
    for(int a=0;a<2;a++)for(int e=0;e<2;e++)for(int f=0;f<2;f++){ F w=(a?fx:1-fx)*(e?fy:1-fy)*(f?fz:1-fz); size_t n=b+a*S+e*NZ+f; A[n]+=w*(v+c[0]*(a-fx)+c[1]*(e-fy)+c[2]*(f-fz)); Wt[n]+=w; } };
  for(int col=0;col<2;col++) par((nb+1)/2,[&](int h){ int b=2*h+col; if(b>=nb) return; int i0=b*BW,i1=std::min(nx,i0+BW); for(int s=start[I(i0,0,0)];s<start[I(i1,0,0)];s++){ P&r=p[s]; sp(U.data(),WU.data(),r.x,std::max(0.f,r.y-.5f),std::max(0.f,r.z-.5f),r.u,r.c); sp(V.data(),WV.data(),std::max(0.f,r.x-.5f),r.y,std::max(0.f,r.z-.5f),r.v,r.c+3); sp(W.data(),WW.data(),std::max(0.f,r.x-.5f),std::max(0.f,r.y-.5f),r.z,r.w,r.c+6);} });
  auto nrm=[&](std::vector<F>&A,std::vector<F>&Wt,std::vector<unsigned char>&m){ par(NX,[&](int i){ for(size_t c=I(i,0,0);c<I(i,0,0)+(size_t)NY*NZ;c++){ if(Wt[c]>1e-4f){A[c]/=Wt[c];m[c]=1;}else{A[c]=0;m[c]=0;} } }); }; nrm(U,WU,mu);nrm(V,WV,mv);nrm(W,WW,mw); }
static void applybodies(F dt){ for(auto&b:bodies){ if(b.k<=0) continue; F R=b.r/dx+1,L=b.hl/dx; int i0=std::max(0,(int)(b.x-L-R-1)),i1=std::min(nx,(int)(b.x+L+R+2));
   for(int comp=0;comp<3;comp++) for(int i=i0;i<i1;i++)for(int j=std::max(0,(int)(b.y-L-R-1));j<std::min(ny,(int)(b.y+L+R+2));j++)for(int k=std::max(0,(int)(b.z-L-R-1));k<std::min(nz,(int)(b.z+L+R+2));k++){ F X=i+(comp==0?0:.5f)-b.x,Y=j+(comp==1?0:.5f)-b.y,Z=k+(comp==2?0:.5f)-b.z; F t=cl(X*b.ax+Y*b.ay+Z*b.az,-L,L); F ex=X-t*b.ax,ey=Y-t*b.ay,ez=Z-t*b.az; F d=sqrtf(ex*ex+ey*ey+ez*ez)-b.r/dx; if(d>.5f) continue; F a=b.k*cl(.5f-d,0,1);
     F r[3]={X*dx,Y*dx,Z*dx}; F bv[3]={b.u+b.wy*r[2]-b.wz*r[1],b.v+b.wz*r[0]-b.wx*r[2],b.w+b.wx*r[1]-b.wy*r[0]}; F*A=comp==0?&U[I(i,j,k)]:comp==1?&V[I(i,j,k)]:&W[I(i,j,k)]; *A+=(bv[comp]-*A)*a; } } }
static void friction(F dt){ par(nx,[&](int i){ for(int j=1;j<ny;j++)for(int k=1;k<nz;k++){ size_t c=I(i,j,k); F s=sol[c]; if(s>2.2f||s<-1.5f) continue; F sp=sqrtf(U[c]*U[c]+V[c]*V[c]+W[c]*W[c]); F e=1/(1+fric*sp*dt/dx*cl((2.2f-s)*.6f,0,1)+visc*dt/(dx*dx)); U[c]*=e;V[c]*=e;W[c]*=e; } }); }
static double solve(F dt){ size_t A=(size_t)NY*NZ; F st=sigma*dt/(1000*dx*dx); // pressure in velocity units; curvature in 1/cells
  phs=phi; blur(phs,3);
  auto curv=[&](size_t c,int i,int j,int k){ if(i<1||j<1||k<1||i>nx-2||j>ny-2||k>nz-2) return 0.f; const F*f=phs.data(); F x=(f[c+A]-f[c-A])*.5f,y=(f[c+NZ]-f[c-NZ])*.5f,z=(f[c+1]-f[c-1])*.5f; F xx=f[c+A]-2*f[c]+f[c-A],yy=f[c+NZ]-2*f[c]+f[c-NZ],zz=f[c+1]-2*f[c]+f[c-1]; F xy=.25f*(f[c+A+NZ]-f[c+A-NZ]-f[c-A+NZ]+f[c-A-NZ]),xz=.25f*(f[c+A+1]-f[c+A-1]-f[c-A+1]+f[c-A-1]),yz=.25f*(f[c+NZ+1]-f[c+NZ-1]-f[c-NZ+1]+f[c-NZ-1]); F g=x*x+y*y+z*z+1e-4f; F K=((yy+zz)*x*x+(xx+zz)*y*y+(xx+yy)*z*z-2*(x*y*xy+x*z*xz+y*z*yz))/(g*sqrtf(g)); return cl(K,-.7f,.7f); };
  par(nx,[&](int i){ F h1=1; for(int j=0;j<ny;j++)for(int k=0;k<nz;k++){ size_t c=I(i,j,k); dia[c]=0;rhs[c]=0; cx[c]=cy[c]=cz[c]=0; if(phi[c]>=0||(uin>=0&&i<IB)){ pr[c]=0; continue; }
     F hx=met(i,j+.5f,k+.5f),hX=met(i+1,j+.5f,k+.5f),hy=met(i+.5f,j,k+.5f),hY=met(i+.5f,j+1,k+.5f),hz=met(i+.5f,j+.5f,k),hZ=met(i+.5f,j+.5f,k+1); F w[6]={wx[c]/hx,wx[c+A]/hX,wy[c]*hy,wy[c+NZ]*hY,wz[c]*hz,wz[c+1]*hZ}; 
     F dv=wx[c+A]*U[c+A]-wx[c]*U[c]+wy[c+NZ]*hY*V[c+NZ]-wy[c]*hy*V[c]+wz[c+1]*hZ*W[c+1]-wz[c]*hz*W[c]; int n=start[c+1]-start[c]; F ex=cl(n/8.f-1.f,0,1.5f); if(dens>0&&phi[c]<-.4f) dv-=dens*ex*dx/dt*.3f*(w[0]+w[1]+w[2]+w[3]+w[4]+w[5]>1?1:0);
     F d=0,r=-dv; long off[6]={-(long)A,(long)A,-(long)NZ,(long)NZ,-1,1}; bool in[6]={i>0,i<nx-1,j>0,j<ny-1,k>0,k<nz-1}; F kc=2; for(int q=0;q<6;q++){ if(w[q]<=0) continue; if(!in[q]){ if(q<2){ d+=w[q]; } continue; } if(q==0&&uin>=0&&i==IB) continue; F f=phi[c+off[q]]; if(f<0){ d+=w[q]; } else { F t=std::max(phi[c]/(phi[c]-f),.15f); if(kc>1) kc=curv(c,i,j,k); d+=w[q]/t; r+=w[q]/t*st*kc; } }
     dia[c]=d;rhs[c]=r; if(w[0]>0&&i>0&&phi[c-A]<0&&!(uin>=0&&i==IB)) cx[c]=w[0]; if(w[2]>0&&j>0&&phi[c-NZ]<0) cy[c]=w[2]; if(w[4]>0&&k>0&&phi[c-1]<0) cz[c]=w[4]; } });
  const F om=1.8f; double res=0; std::vector<F> rm(nx);
  for(int it=0;it<iters;it++) for(int col=0;col<2;col++) par((nx+3)/4,[&](int b){ for(int i=b*4;i<std::min(nx,b*4+4);i++) for(int j=0;j<ny;j++){ size_t r=I(i,j,0); for(int k=(i+j+col)&1;k<nz;k+=2){ size_t c=r+k; F d=dia[c]; if(d<=1e-4f) continue; F s=rhs[c]+cx[c]*(i?pr[c-A]:0)+cy[c]*(j?pr[c-NZ]:0)+cz[c]*(k?pr[c-1]:0)+cx[c+A]*pr[c+A]+cy[c+NZ]*pr[c+NZ]+cz[c+1]*pr[c+1]; pr[c]+=om*(s/d-pr[c]); } } });
  par(nx,[&](int i){ F m=0; for(int j=1;j<ny;j++)for(int k=1;k<nz;k++){ size_t c=I(i,j,k); if(i<1||dia[c]<=1e-4f) continue; F s=rhs[c]+cx[c]*pr[c-A]+cy[c]*pr[c-NZ]+cz[c]*pr[c-1]+cx[c+A]*pr[c+A]+cy[c+NZ]*pr[c+NZ]+cz[c+1]*pr[c+1]-dia[c]*pr[c]; m=std::max(m,fabsf(s)); } rm[i]=m; }); for(F m:rm) res=std::max(res,(double)m);
  par(NX,[&](int i){ for(int j=0;j<NY;j++)for(int k=0;k<NZ;k++){ size_t c=I(i,j,k); 
     auto upd=[&](F&u,unsigned char&m,F w,size_t a,bool lo,size_t b,bool hi,F co){ F fa=lo?phi[a]:1,fb=hi?phi[b]:1; if(w<=0||(fa>=0&&fb>=0)){ m=0; if(w<=0) u=0; return; } F pa=(lo&&fa<0)?pr[a]:0,pb=(hi&&fb<0)?pr[b]:0; F g; if(fa<0&&fb<0) g=pb-pa; else if(fa<0){ F t=std::max(fa/(fa-fb),.15f); int ii=(int)(a/A),jj=(int)((a%A)/NZ),kk=(int)(a%NZ); F s=hi?st*curv(a,ii,jj,kk):0; g=(s-pa)/(hi?t:1); } else { F t=std::max(fb/(fb-fa),.15f); int ii=(int)(b/A),jj=(int)((b%A)/NZ),kk=(int)(b%NZ); F s=lo?st*curv(b,ii,jj,kk):0; g=(pb-s)/(lo?t:1); } u-=co*g; m=1; };
     if(uin>=0&&i<=IB){ mu[c]=(j<ny&&k<nz&&wx[c]>0); if(mu[c]) U[c]=uin; else U[c]=0; } else if(j<ny&&k<nz) upd(U[c],mu[c],wx[c],c-A,i>0,c,i<nx,1/met(i,j+.5f,k+.5f)); else mu[c]=0; if(i<nx&&k<nz) upd(V[c],mv[c],wy[c],c-NZ,j>0,c,j<ny,1); else mv[c]=0; if(i<nx&&j<ny) upd(W[c],mw[c],wz[c],c-1,k>0,c,k<nz,1); else mw[c]=0; } }); return res; }
static void extrap(std::vector<F>&a,std::vector<unsigned char>&m,int layers){ size_t A=(size_t)NY*NZ; for(int t=0;t<layers;t++){ par(NX,[&](int i){ for(int j=0;j<NY;j++)for(int k=0;k<NZ;k++){ size_t c=I(i,j,k); m2[c]=m[c]; if(m[c]) continue; F s=0;int n=0; if(i&&m[c-A]==1){s+=a[c-A];n++;} if(i<nx&&m[c+A]==1){s+=a[c+A];n++;} if(j&&m[c-NZ]==1){s+=a[c-NZ];n++;} if(j<ny&&m[c+NZ]==1){s+=a[c+NZ];n++;} if(k&&m[c-1]==1){s+=a[c-1];n++;} if(k<nz&&m[c+1]==1){s+=a[c+1];n++;} if(n){ tmp[c]=s/n; m2[c]=2; } } }); par(NX,[&](int i){ for(size_t c=I(i,0,0);c<I(i,0,0)+A;c++) if(m2[c]==2){ a[c]=tmp[c]; m[c]=1; } }); } }
static void g2p(F dt){ size_t S=(size_t)NY*NZ; const int B=16384; int nb=(int)((np+B-1)/B); auto ga=[&](const F*A,F x,F y,F z,F&v,F*c){ x=cl(x,0,NX-1.001f);y=cl(y,0,NY-1.001f);z=cl(z,0,NZ-1.001f); int i=x,j=y,k=z; F fx=x-i,fy=y-j,fz=z-k; size_t b=I(i,j,k); F a0=A[b],a1=A[b+1],a2=A[b+NZ],a3=A[b+NZ+1],b0=A[b+S],b1=A[b+S+1],b2=A[b+S+NZ],b3=A[b+S+NZ+1]; F gy=1-fy,gz=1-fz,gx_=1-fx;
     F l0=a0*gz+a1*fz,l1=a2*gz+a3*fz,l2=b0*gz+b1*fz,l3=b2*gz+b3*fz; F m0=l0*gy+l1*fy,m1=l2*gy+l3*fy; v=m0*gx_+m1*fx; c[0]=m1-m0; c[1]=(l1-l0)*gx_+(l3-l2)*fx; c[2]=((a1-a0)*gy+(a3-a2)*fy)*gx_+((b1-b0)*gy+(b3-b2)*fy)*fx; };
  par(nb,[&](int b){ for(size_t a=(size_t)b*B;a<std::min(np,(size_t)(b+1)*B);a++){ P&r=p[a]; ga(U.data(),r.x,r.y-.5f,r.z-.5f,r.u,r.c); ga(V.data(),r.x-.5f,r.y,r.z-.5f,r.v,r.c+3); ga(W.data(),r.x-.5f,r.y-.5f,r.z,r.w,r.c+6);
     F v1[3],v2[3]; F s=dt/dx; v1[0]=r.u/met(r.x,r.y,r.z);v1[1]=r.v;v1[2]=r.w; F X=r.x+.5f*s*v1[0],Y=r.y+.5f*s*v1[1],Z=r.z+.5f*s*v1[2]; vel(X,Y,Z,v2); v2[0]/=met(X,Y,Z); r.x+=s*v2[0];r.y+=s*v2[1];r.z+=s*v2[2];
     r.y=cl(r.y,.01f,ny-.02f); r.z=cl(r.z,.01f,nz-.02f); F d=tri(sol.data(),r.x,r.y,r.z); if(d<.15f&&r.x>0&&r.x<nx){ F g[3]; sgrad(r.x,r.y,r.z,g); F l=sqrtf(g[0]*g[0]+g[1]*g[1]+g[2]*g[2])+1e-6f; F e=(.15f-d); e=std::min(e,2.f); r.x+=g[0]/l*e; r.y+=g[1]/l*e; r.z+=g[2]/l*e; F vn=(r.u*g[0]+r.v*g[1]+r.w*g[2])/l; if(vn<0){ r.u-=vn*g[0]/l;r.v-=vn*g[1]/l;r.w-=vn*g[2]/l; } r.y=cl(r.y,.01f,ny-.02f); r.z=cl(r.z,.01f,nz-.02f); } } });
  size_t m=0; for(size_t a=0;a<np;a++) { P&r=p[a]; if(bad(r.x)||bad(r.y)||bad(r.z)||bad(r.u)||bad(r.v)||bad(r.w)) continue; if(!(r.x>1.01f&&r.x<nx-1.01f&&r.y>=0&&r.y<ny&&r.z>=0&&r.z<nz)) continue; F s2=r.u*r.u+r.v*r.v+r.w*r.w; if(!(s2<900.f)) continue; if(m!=a) p[m]=r; if(s2>196.f){ F k=14.f/sqrtf(s2); p[m].u*=k;p[m].v*=k;p[m].w*=k; } m++; } np=m; p.resize(np); }
static void forces(F dt){ const int B=16384; int nb=(int)((np+B-1)/B); par(nb,[&](int b){ for(size_t a=(size_t)b*B;a<std::min(np,(size_t)(b+1)*B);a++){ P&r=p[a]; F x=r.x-.5f; F Ky=lin(ky,x),Kz=lin(kz,x); F sd=r.u/met(r.x,r.y,r.z); F u=r.u,v=r.v,w=r.w; r.u+=dt*(lin(gx,x)+sd*(Ky*v+Kz*w)); r.v+=dt*(lin(gy,x)-u*sd*Ky); r.w+=dt*(lin(gz,x)-u*sd*Kz); } }); }

// ---- bubbles: born where the surface shears and folds, rise at their own terminal speed, sit on the surface as foam, pop ----
struct Bub{ F x,y,z,u,v,w,r,age,life,st; }; static std::vector<Bub> bub; static void clearb(){ bub.clear(); } static void shiftb(int n){ for(auto&o:bub) o.x-=n; } static F bk=0,bs=120; static size_t bmax=60000; static uint32_t seed0=7;
extern "C" { void inflow(F u){ uin=u; } void bubpar(F k,F s,int m){ bk=k;bs=s;bmax=m; } size_t bubn(){ return bub.size(); } void bubget(F*o){ memcpy(o,bub.data(),bub.size()*sizeof(Bub)); }
void bubadd(const F*d,int n){ size_t a=bub.size(); bub.resize(a+n); memcpy(&bub[a],d,n*sizeof(Bub)); } }
static inline F rnd(uint32_t&s){ s^=s<<13;s^=s>>17;s^=s<<5; return (s&0xffffff)/(F)0x1000000; }
static void bubbles(F dt){ if(bk<=0&&bub.empty()) return; const int B=16384; int nb=(int)((np+B-1)/B); std::vector<std::vector<Bub>> nw(nb); seed0=seed0*1664525u+1013904223u;
  if(bub.size()<bmax) par(nb,[&](int b){ uint32_t s=seed0^(b*2654435761u); s|=1; for(size_t a=(size_t)b*B;a<std::min(np,(size_t)(b+1)*B);a++){ P&r=p[a]; F sh=0; for(int q=0;q<9;q++) sh+=r.c[q]*r.c[q]; sh=sqrtf(sh)/dx; if(sh<bs) continue; F ke=r.u*r.u+r.v*r.v+r.w*r.w; F pr_=bk*dt*std::min(4.f,(sh-bs)/bs)*ke/(ke+.6f); if(rnd(s)>pr_) continue; F f=tri(phs.data(),r.x-.5f,r.y-.5f,r.z-.5f); if(f<-2.6f||f>.2f) continue;
     Bub o; o.x=r.x;o.y=r.y;o.z=r.z;o.u=r.u;o.v=r.v;o.w=r.w; F g=rnd(s); o.r=.00028f*powf(1-g*.996f,-.42f); o.r=std::min(o.r,.0032f); o.age=0; o.life=.25f+1.6f*rnd(s); o.st=0; nw[b].push_back(o); } });
  for(auto&v:nw) bub.insert(bub.end(),v.begin(),v.end());
  par((int)((bub.size()+1023)/1024),[&](int b){ for(size_t a=(size_t)b*1024;a<std::min(bub.size(),(size_t)(b+1)*1024);a++){ Bub&o=bub[a]; o.age+=dt; F f=tri(phs.data(),o.x-.5f,o.y-.5f,o.z-.5f); F fl[3]; vel(o.x,o.y,o.z,fl); F X=o.x-.5f; F G[3]={lin(gx,X),lin(gy,X),lin(gz,X)}; F gl=sqrtf(G[0]*G[0]+G[1]*G[1]+G[2]*G[2])+1e-6f; F vr=std::min(.24f,230*o.r); F k=std::min(1.f,dt*40);
     o.u+=(fl[0]-vr*G[0]/gl-o.u)*k; o.v+=(fl[1]-vr*G[1]/gl-o.v)*k; o.w+=(fl[2]-vr*G[2]/gl-o.w)*k; o.x+=dt/dx*o.u/met(o.x,o.y,o.z); o.y+=dt/dx*o.v; o.z+=dt/dx*o.w;
     if(f>-o.r/dx-.2f){ o.st=1; F n[3]={tri(phs.data(),o.x,o.y-.5f,o.z-.5f)-tri(phs.data(),o.x-1,o.y-.5f,o.z-.5f),tri(phs.data(),o.x-.5f,o.y,o.z-.5f)-tri(phs.data(),o.x-.5f,o.y-1,o.z-.5f),tri(phs.data(),o.x-.5f,o.y-.5f,o.z)-tri(phs.data(),o.x-.5f,o.y-.5f,o.z-1)}; F l=n[0]*n[0]+n[1]*n[1]+n[2]*n[2]+1e-3f; F e=cl(-(f+.1f),-1,1)*.5f/l; o.x+=n[0]*e;o.y+=n[1]*e;o.z+=n[2]*e; } else { o.st=0; o.age-=dt*.6f; }
     o.y=cl(o.y,.5f,ny-.6f);o.z=cl(o.z,.5f,nz-.6f); F d=tri(sol.data(),o.x,o.y,o.z),R=o.r/dx; if(d<R){ F g[3]; sgrad(o.x,o.y,o.z,g); F l=sqrtf(g[0]*g[0]+g[1]*g[1]+g[2]*g[2])+1e-6f; F e=std::min(R-d,2.f); o.x+=g[0]/l*e;o.y+=g[1]/l*e;o.z+=g[2]/l*e; } if(f>1.2f) o.age=99; } });
  size_t m=0; for(auto&o:bub) if(!bad(o.x)&&!bad(o.y)&&!bad(o.z)&&o.age<o.life&&o.x>1&&o.x<nx-2&&o.x==o.x) bub[m++]=o; bub.resize(m); }
extern "C" void probe(const F*x,int n,F*o){ for(int a=0;a<n;a++){ o[4*a]=tri(sol.data(),x[3*a],x[3*a+1],x[3*a+2]); sgrad(x[3*a],x[3*a+1],x[3*a+2],o+4*a+1); } }
extern "C" int sink(const F*b){ size_t m=0,o=np; for(size_t a=0;a<np;a++){ P&r=p[a]; if(!(r.x>b[0]&&r.x<b[1]&&r.y>b[2]&&r.y<b[3]&&r.z>b[4]&&r.z<b[5])) p[m++]=r; } np=m; p.resize(np); return (int)(o-m); }
extern "C" {
double step(F dt){ double t=now(),a; auto T=[&](int i){ a=now(); tm[i]+=a-t; t=a; }; forces(dt); sortp(); T(0); levelset(); T(1); p2g(); T(2); applybodies(dt); friction(dt); if(uin>=0) par(IB+1,[&](int i){ for(size_t c=I(i,0,0);c<I(i,0,0)+(size_t)NY*NZ;c++) if(wx[c]>0) U[c]=uin; }); double r=solve(dt); T(3); extrap(U,mu,5); extrap(V,mv,5); extrap(W,mw,5); T(4); g2p(dt); bubbles(dt); T(5); return r; }
F vmax(){ F m=0; for(size_t a=0;a<np;a++) m=std::max(m,p[a].u*p[a].u+p[a].v*p[a].v+p[a].w*p[a].w); return sqrtf(m); }
void timers(double*o){ memcpy(o,tm,sizeof(tm)); memset(tm,0,sizeof(tm)); }
void sample(const F*x,int n,F*o){ for(int a=0;a<n;a++){ vel(x[3*a],x[3*a+1],x[3*a+2],o+4*a); o[4*a+3]=tri(phi.data(),x[3*a]-.5f,x[3*a+1]-.5f,x[3*a+2]-.5f); } }
int nearn(F x){ int n=0; for(size_t a=0;a<np;a++) n+=p[a].x<x; return n; }
void nearp(F x,F*o){ for(size_t a=0;a<np;a++) if(p[a].x<x){ F*d=o; o+=6; d[0]=p[a].x;d[1]=p[a].y;d[2]=p[a].z;d[3]=p[a].u;d[4]=p[a].v;d[5]=p[a].w; } }
void parts(F*o){ for(size_t a=0;a<np;a++){ F*d=o+6*a; d[0]=p[a].x;d[1]=p[a].y;d[2]=p[a].z;d[3]=p[a].u;d[4]=p[a].v;d[5]=p[a].w; } }
}
// ---- surface: Zhu-Bridson field on a grid refined by `up`, pushed into the wall, smoothed, then surface nets ----
static std::vector<F> mv_; static std::vector<int> mq_; static std::vector<F> drops_;
extern "C" void mesh(int up,F rad,F rr,int smooth,int relax,F into,int minn,int*nv,int*nq,int*nd){ sortp(); int mx=nx*up,my=ny*up,mz=nz*up; size_t M=(size_t)mx*my*mz; std::vector<F> f(M,1.f),g(M); auto J=[&](int i,int j,int k){ return ((size_t)i*my+j)*mz+k; };
  int ir=(int)ceilf(rad); F R2=rad*rad; std::vector<unsigned char> near(N,0); par(nx,[&](int i){ for(int j=0;j<ny;j++)for(int k=0;k<nz;k++){ for(int a=std::max(0,i-ir);a<=std::min(nx-1,i+ir)&&!near[I(i,j,k)];a++)for(int b=std::max(0,j-ir);b<=std::min(ny-1,j+ir);b++) if(start[I(a,b,std::min(nz-1,k+ir))+1]>start[I(a,b,std::max(0,k-ir))]){ near[I(i,j,k)]=1; break; } } });
  par(mx,[&](int i){ F X=(i+.5f)/up; int ci=i/up; for(int j=0;j<my;j++){ F Y=(j+.5f)/up; int cj=j/up; for(int k=0;k<mz;k++){ int ck=k/up; if(!near[I(ci,cj,ck)]) continue; F Z=(k+.5f)/up; F w=0,x=0,y=0,z=0; for(int a=std::max(0,ci-ir);a<=std::min(nx-1,ci+ir);a++)for(int b=std::max(0,cj-ir);b<=std::min(ny-1,cj+ir);b++){ int s0=start[I(a,b,std::max(0,ck-ir))],s1=start[I(a,b,std::min(nz-1,ck+ir))+1]; for(int s=s0;s<s1;s++){ F ax=p[s].x-X,ay=p[s].y-Y,az=p[s].z-Z,d=(ax*ax+ay*ay+az*az)/R2; if(d<1){ F e=1-d; e=e*e*e; w+=e;x+=e*ax;y+=e*ay;z+=e*az; } } }
      if(w>1e-6f){ F d=sqrtf(x*x+y*y+z*z)/w-rr; if(w<.35f) d+= (.35f-w)*1.2f; f[J(i,j,k)]=d; } } } });
  // carry the surface a little way into the wall so the water line is cut by the real pipe
  par(mx,[&](int i){ F X=(i+.5f)/up; for(int j=0;j<my;j++)for(int k=0;k<mz;k++){ F Y=(j+.5f)/up,Z=(k+.5f)/up; F s=tri(sol.data(),X,Y,Z); size_t c=J(i,j,k); g[c]=f[c]; if(s<.9f){ F n[3]; sgrad(X,Y,Z,n); F l=sqrtf(n[0]*n[0]+n[1]*n[1]+n[2]*n[2])+1e-6f,e=.9f-s; F a=cl((X+n[0]/l*e)*up-.5f,0,mx-1.001f),b=cl((Y+n[1]/l*e)*up-.5f,0,my-1.001f),d=cl((Z+n[2]/l*e)*up-.5f,0,mz-1.001f); int ii=a,jj=b,kk=d; F fa=a-ii,fb=b-jj,fd=d-kk; F v=0; for(int q=0;q<8;q++) v+=((q&1)?fa:1-fa)*((q&2)?fb:1-fb)*((q&4)?fd:1-fd)*f[J(ii+(q&1),jj+((q>>1)&1),kk+((q>>2)&1))]; g[c]=std::max(v,-s-into); } } }); f.swap(g);
  for(int t=0;t<smooth;t++){ par(mx,[&](int i){ for(int j=0;j<my;j++)for(int k=0;k<mz;k++){ size_t c=J(i,j,k),A=(size_t)my*mz; F s=2*f[c]+f[i?c-A:c]+f[i<mx-1?c+A:c]+f[j?c-mz:c]+f[j<my-1?c+mz:c]+f[k?c-1:c]+f[k<mz-1?c+1:c]; g[c]=s*.125f; } }); f.swap(g); }
  // close the ends
  for(int j=0;j<my;j++)for(int k=0;k<mz;k++){ f[J(0,j,k)]=std::max(f[J(0,j,k)],.5f); f[J(mx-1,j,k)]=std::max(f[J(mx-1,j,k)],.5f);} 
  par(mx,[&](int i){ for(int j=0;j<my;j++){ f[J(i,j,0)]=std::max(f[J(i,j,0)],.5f); f[J(i,j,mz-1)]=std::max(f[J(i,j,mz-1)],.5f);} for(int k=0;k<mz;k++){ f[J(i,0,k)]=std::max(f[J(i,0,k)],.5f); f[J(i,my-1,k)]=std::max(f[J(i,my-1,k)],.5f);} });
  std::vector<int> id(M,-1); mv_.clear(); mq_.clear(); size_t A=(size_t)my*mz;
  for(int i=0;i<mx-1;i++)for(int j=0;j<my-1;j++)for(int k=0;k<mz-1;k++){ size_t c=J(i,j,k); F v[8]; int in=0; for(int q=0;q<8;q++){ v[q]=f[c+(q&1?A:0)+(q&2?mz:0)+(q&4?1:0)]; in+=v[q]<0; } if(!in||in==8) continue; F s[3]={0,0,0}; int n=0; static const int E[12][2]={{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}}; for(auto&e:E){ F a=v[e[0]],b=v[e[1]]; if((a<0)==(b<0)) continue; F t=a/(a-b); for(int d=0;d<3;d++){ F x0=(e[0]>>d)&1,x1=(e[1]>>d)&1; s[d]+=x0+(x1-x0)*t; } n++; } id[c]=(int)(mv_.size()/3); mv_.push_back((i+.5f+s[0]/n)/up); mv_.push_back((j+.5f+s[1]/n)/up); mv_.push_back((k+.5f+s[2]/n)/up); }
  for(int i=1;i<mx-1;i++)for(int j=1;j<my-1;j++)for(int k=1;k<mz-1;k++){ size_t c=J(i,j,k); bool s=f[c]<0; auto qd=[&](size_t a,size_t b,size_t d,size_t e,bool flip){ int v[4]={id[a],id[b],id[d],id[e]}; if(flip) std::swap(v[1],v[3]); for(int x:v) mq_.push_back(x); }; if(s!=(f[c+A]<0)) qd(c-mz-1,c-1,c,c-mz,!s); if(s!=(f[c+mz]<0)) qd(c-A-1,c-A,c,c-1,!s); if(s!=(f[c+1]<0)) qd(c-A-mz,c-mz,c,c-A,!s); }
  size_t nV=mv_.size()/3; std::vector<F> ac(mv_.size()); std::vector<int> ct(nV); for(int t=0;t<relax;t++){ std::fill(ac.begin(),ac.end(),0.f); std::fill(ct.begin(),ct.end(),0); for(size_t a=0;a<mq_.size();a+=4) for(int e=0;e<4;e++){ int v=mq_[a+e],n=mq_[a+((e+1)&3)],m=mq_[a+((e+3)&3)]; for(int d=0;d<3;d++) ac[3*v+d]+=mv_[3*n+d]+mv_[3*m+d]; ct[v]+=2; } F l=(t&1)?-.52f:.5f; par((int)((nV+8191)/8192),[&](int b){ for(size_t v=(size_t)b*8192;v<std::min(nV,(size_t)(b+1)*8192);v++) if(ct[v]) for(int d=0;d<3;d++) mv_[3*v+d]+=l*(ac[3*v+d]/ct[v]-mv_[3*v+d]); }); }
  drops_.clear(); for(size_t a=0;a<np;a++){ P&r=p[a]; int i=r.x,j=r.y,k=r.z,n=0; for(int x=std::max(0,i-1);x<=std::min(nx-1,i+1);x++)for(int y=std::max(0,j-1);y<=std::min(ny-1,j+1);y++) n+=start[I(x,y,std::min(nz-1,k+1))+1]-start[I(x,y,std::max(0,k-1))]; if(n<=minn&&tri(sol.data(),r.x,r.y,r.z)>.3f){ F d[7]={r.x,r.y,r.z,r.u,r.v,r.w,(F)n}; drops_.insert(drops_.end(),d,d+7); } }
  *nv=(int)nV; *nq=(int)(mq_.size()/4); *nd=(int)(drops_.size()/7); }
extern "C" void getmesh(F*v,F*vv,int*q_,F*d){ size_t n=mv_.size()/3; memcpy(v,mv_.data(),mv_.size()*4); memcpy(q_,mq_.data(),mq_.size()*4); memcpy(d,drops_.data(),drops_.size()*4); par((int)((n+4095)/4096),[&](int b){ for(size_t a=(size_t)b*4096;a<std::min(n,(size_t)(b+1)*4096);a++) vel(v[3*a],v[3*a+1],v[3*a+2],vv+3*a); }); }
