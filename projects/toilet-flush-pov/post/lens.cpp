// Kernels behind lens.py / final.py (built on first use by lens.py into cache/post).
// Glass coordinates: the frame is 960 x 540 units, y down, whatever the picture size. The window grid has a margin M all round.
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstdint>
#include <cstring>
using std::vector; using std::min; using std::max;
static const int FW=960, FH=540, M=48, GW=FW+2*M, GH=FH+2*M;
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline uint32_t hs(uint32_t x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
extern "C" {
void dims(int*o){o[0]=FW;o[1]=FH;o[2]=M;o[3]=GW;o[4]=GH;}

// ---- water on the window: 2D particles, double-density relaxation (cohesion makes drops, necks and beads), overdamped, contact line pinned
// X: n x 5 = x y vx vy film(1 = fresh thick film, runs freely; decays to 0 = thin, pinned drop)
// A: ax ay (apparent gravity in the window plane, g, y down), ar (outward rush of air, g away from the middle)
// P: H rho0 k kn mu pinEdge pinIn damp decay(per frame) filmGain cohere(share of the neighbours' velocity taken up per step)
// crowd: out, how much water is around each particle (0 = a lone speck)
void glass_step(int n,float*X,int sub,const float*A,const float*P,const float*dirt,float*crowd){
  if(n<1)return; const float H=P[0],rho0=P[1],k=P[2],kn=P[3],mu=P[4],pe=P[5],pin=P[6],damp=P[7],dec=powf(P[8],1.f/sub),fg=P[9],co=P[10]; const int cw=(int)(GW/H)+3,ch=(int)(GH/H)+3;
  vector<int> st(cw*ch+1),id(n),ce(n); vector<float> S(n*5),rho(n),rn(n),D(n*2),E(n),V(n*2);
  for(int s=0;s<sub;s++){
    std::fill(st.begin(),st.end(),0); for(int i=0;i<n;i++){int a=(int)cl((X[i*5]+M)/H,0,cw-1),b=(int)cl((X[i*5+1]+M)/H,0,ch-1);ce[i]=b*cw+a;st[ce[i]+1]++;}
    for(int c=0;c<cw*ch;c++)st[c+1]+=st[c]; {vector<int> q(st.begin(),st.end()-1); for(int i=0;i<n;i++){int j=q[ce[i]]++;memcpy(&S[j*5],X+i*5,20);id[j]=ce[i];}} memcpy(X,S.data(),n*20);
    auto nb=[&](int i,auto f){int c=id[i],a=c%cw,b=c/cw;for(int y=max(0,b-1);y<=min(ch-1,b+1);y++){int lo=st[y*cw+max(0,a-1)],hi=st[y*cw+min(cw-1,a+1)+1];for(int j=lo;j<hi;j++)if(j!=i){float dx=X[j*5]-X[i*5],dy=X[j*5+1]-X[i*5+1],r2=dx*dx+dy*dy;if(r2<H*H){float r=sqrtf(r2)+1e-5f;f(j,dx/r,dy/r,1-r/H);}}}};
    for(int i=0;i<n;i++){float r=0,q=0,gx=0,gy=0,vx=0,vy=0,w=1e-6f;nb(i,[&](int j,float x,float y,float g){r+=g*g;q+=g*g*g;gx+=x*g;gy+=y*g;vx+=X[j*5+2]*g;vy+=X[j*5+3]*g;w+=g;});rho[i]=r;rn[i]=q;E[i]=w<.05f?1:ss(.12f,.42f,sqrtf(gx*gx+gy*gy)/w);V[i*2]=vx/w;V[i*2+1]=vy/w;}
    for(int i=0;i<n;i++){float p=k*(rho[i]-rho0),q=kn*rn[i],x=0,y=0;nb(i,[&](int j,float a,float b,float g){float f=.5f*((p+k*(rho[j]-rho0))*g+(q+kn*rn[j])*g*g);x-=a*f;y-=b*f;});D[i*2]=x;D[i*2+1]=y;}
    for(int i=0;i<n;i++){float*x=X+i*5,fi=x[4],m=mu*(1+fg*fi)/sub,rx=(x[0]-FW*.5f)/(FW*.5f),ry=(x[1]-FH*.5f)/(FW*.5f),rm=sqrtf(rx*rx+ry*ry)+1e-6f,rg=min(1.f,rm*2.6f)/rm; rx*=rg;ry*=rg; // rushing air spreads from the middle and soon reaches full strength
      float bx=(A[0]+A[2]*rx)*m,by=(A[1]+A[2]*ry)*m; float vx=x[2]+co*(V[i*2]-x[2]),vy=x[3]+co*(V[i*2+1]-x[3]); if(rho[i]<.05f)vx=x[2],vy=x[3];
      float dx=vx*damp+bx*(1-damp)+cl(D[i*2],-1.2f,1.2f),dy=vy*damp+by*(1-damp)+cl(D[i*2+1],-1.2f,1.2f),d=sqrtf(dx*dx+dy*dy)+1e-9f;
      int gx=(int)cl(x[0]+M,0,GW-1),gy=(int)cl(x[1]+M,0,GH-1); float di=dirt[gy*GW+gx],t=(pin+(pe-pin)*E[i])*di*(1-(di>1?.62f:.95f)*fi)*8.f/sub, u=d>t?1-t/d:0; dx*=u;dy*=u;
      x[2]=dx;x[3]=dy;x[0]+=dx;x[1]+=dy;x[4]=fi*dec;if(s==sub-1)crowd[i]=rho[i];}
  }
}
// particles (weight W) -> smooth coverage field (1 inside bulk) and film thickness
void splat(int n,const float*X,const float*W,float R,float bulk,float*cov,float*film){
  std::fill(cov,cov+GW*GH,0.f);std::fill(film,film+GW*GH,0.f);
  for(int i=0;i<n;i++){float x=X[i*5]+M,y=X[i*5+1]+M;int a=max(0,(int)(x-R)),b=min(GW-1,(int)(x+R+1)),c=max(0,(int)(y-R)),d=min(GH-1,(int)(y+R+1));
    for(int v=c;v<=d;v++)for(int u=a;u<=b;u++){float dx=u+.5f-x,dy=v+.5f-y,q=1-(dx*dx+dy*dy)/(R*R);if(q>0){q=q*q*q*W[i];cov[v*GW+u]+=q;film[v*GW+u]+=q*X[i*5+4];}}}
  for(int i=0;i<GW*GH;i++){if(cov[i]>1e-6f)film[i]/=cov[i];cov[i]/=bulk;}
}
// Coverage -> water height. u solves (lap - 1/lam^2) u = -4 with u=0 outside, so sqrt(u) is a hemisphere on a small round drop and a flat
// pancake with a rounded rim on a wide film (capillary length). Then the hemisphere is cut to the contact angle: tan = beta/c (c per cell: a receding edge lies
// down thin, an advancing one stands steep).
void dome(const float*cov,float thr,float lam,float beta,const float*c,float*h){
  struct L{int w,h;vector<uint8_t>m;vector<float>u;}; vector<L> lv; {L a;a.w=GW;a.h=GH;a.m.resize(GW*GH);for(int i=0;i<GW*GH;i++)a.m[i]=cov[i]>thr;for(int x=0;x<GW;x++)a.m[x]=a.m[(GH-1)*GW+x]=0;for(int y=0;y<GH;y++)a.m[y*GW]=a.m[y*GW+GW-1]=0;lv.push_back(a);}
  for(int l=1;l<4;l++){L&p=lv[l-1];L a;a.w=p.w/2;a.h=p.h/2;a.m.assign(a.w*a.h,0);for(int y=1;y<a.h-1;y++)for(int x=1;x<a.w-1;x++){int s=p.m[2*y*p.w+2*x]+p.m[2*y*p.w+2*x+1]+p.m[(2*y+1)*p.w+2*x]+p.m[(2*y+1)*p.w+2*x+1];a.m[y*a.w+x]=s>=3;}lv.push_back(a);}
  for(int l=3;l>=0;l--){L&a=lv[l];float dx=1<<l,d=4+dx*dx/(lam*lam),src=4*dx*dx;a.u.assign(a.w*a.h,0);
    if(l<3){L&p=lv[l+1];for(int y=0;y<a.h;y++)for(int x=0;x<a.w;x++)if(a.m[y*a.w+x]){float fx=cl((x+.5f)/2-.5f,0,p.w-1.01f),fy=cl((y+.5f)/2-.5f,0,p.h-1.01f);int i=fx,j=fy;fx-=i;fy-=j;const float*q=&p.u[j*p.w+i];a.u[y*a.w+x]=(q[0]*(1-fx)+q[1]*fx)*(1-fy)+(q[p.w]*(1-fx)+q[p.w+1]*fx)*fy;}}
    int it=l==3?60:l==0?10:18; float om=l==3?1.6f:1.35f; for(int k=0;k<it;k++)for(int c2=0;c2<2;c2++)for(int y=1;y<a.h-1;y++){float*u=&a.u[y*a.w];const uint8_t*m=&a.m[y*a.w];int w=a.w;for(int x=1+((y+c2)&1);x<w-1;x+=2)if(m[x]){float g=(u[x-1]+u[x+1]+u[x-w]+u[x+w]+src)/d;u[x]+=om*(g-u[x]);}}
  }
  vector<float>&u=lv[0].u; vector<float> e(GW*GH),E(GW*GH); for(int i=0;i<GW*GH;i++)e[i]=E[i]=sqrtf(max(0.f,u[i])); const uint8_t*m=lv[0].m.data(); const float al=.22f,ad=al*1.414f;
  for(int k=0;k<2;k++){for(int y=1;y<GH-1;y++)for(int x=1;x<GW-1;x++){int i=y*GW+x;if(m[i])E[i]=max(max(max(E[i],E[i-1]-al),E[i-GW]-al),max(E[i-GW-1]-ad,E[i-GW+1]-ad));}
    for(int y=GH-2;y>0;y--)for(int x=GW-2;x>0;x--){int i=y*GW+x;if(m[i])E[i]=max(max(max(E[i],E[i+1]-al),E[i+GW]-al),max(E[i+GW+1]-ad,E[i+GW-1]-ad));}}
  for(int i=0;i<GW*GH;i++){float q=c[i]*E[i];h[i]=m[i]?beta*(sqrtf(e[i]*e[i]+q*q)-q):0;}
}
// height (glass units) -> what each window point does to the picture: 6 floats = shift x, shift y, transmission, lod, under water (1 mirrored in a meniscus, 2 plainly under), wet
// line: GW floats, water level per column (glass y, >1e8 = none); men: meniscus height; mag: flat-port magnification; q: aperture sample pitch in picture px
void deflect(const float*h,const float*line,float foc,float men,float mag,float q,float*O){
  const float n=1.333f;
  for(int y=0;y<GH;y++)for(int x=0;x<GW;x++){int i=y*GW+x;float*o=O+i*6;o[0]=o[1]=o[3]=o[4]=o[5]=0;o[2]=1; int xa=max(0,x-1),xb=min(GW-1,x+1),ya=max(0,y-1),yb=min(GH-1,y+1);
    float hx=(h[y*GW+xb]-h[y*GW+xa])*.5f,hy=(h[yb*GW+x]-h[ya*GW+x])*.5f,X=x+.5f-M-FW*.5f,Y=y+.5f-M-FH*.5f,e=line[x]-(y+.5f-M); bool wet=h[i]>0||hx!=0||hy!=0,me=false;
    if(e<=0){float g=1/mag-1;o[0]=X*g;o[1]=Y*g;o[4]=2;o[5]=1;continue;}                                  // seen through water: closer by the flat-port factor
    if(e<men){float s=1-e/men;hy+=tanf(min(1.53f,.32f+1.25f*powf(s,1.3f)));me=true;wet=true;}             // meniscus: the surface climbs the glass and leans to horizontal at the water level
    if(!wet)continue; o[5]=1; float il=1/sqrtf(X*X+Y*Y+foc*foc),tx=X*il/n,ty=Y*il/n,tz=sqrtf(1-tx*tx-ty*ty),im=1/sqrtf(1+hx*hx+hy*hy),nx=-hx*im,ny=-hy*im,nz=im,ci=tx*nx+ty*ny+tz*nz,s2=n*n*(1-ci*ci);
    if(s2>=1||ci<=0){ // total reflection inside the water: mostly the dark inside of the drop; under a meniscus, the water below mirrored
      if(me){o[1]=2*e+18;o[2]=.55f;o[4]=1;}else{float m=1/sqrtf(hx*hx+hy*hy+1e-9f);o[0]=-hx*m*220;o[1]=-hy*m*220;o[2]=.27f;} o[3]=3.5f;continue;}
    float ct=sqrtf(1-s2),k=n*ci-ct,ox=n*tx-k*nx,oy=n*ty-k*ny,oz=n*tz-k*nz; oz=max(oz,.12f); o[0]=cl(foc*ox/oz-X,-1400,1400);o[1]=cl(foc*oy/oz-Y,-1400,1400);
    float rs=(n*ci-ct)/(n*ci+ct),rp=(ci-n*ct)/(ci+n*ct);o[2]=1-.5f*(rs*rs+rp*rp);}
  for(int y=1;y<GH-1;y++)for(int x=1;x<GW-1;x++){float*o=O+(y*GW+x)*6;if(o[5]==0||o[2]<.28f)continue; float a=o[6]-o[-6],b=o[7]-o[-5],c=o[GW*6]-o[-GW*6],d=o[GW*6+1]-o[1-GW*6],J=.5f*sqrtf(.5f*(a*a+b*b+c*c+d*d));o[3]=max(o[3],cl(log2f(max(1.f,J*q)),0,6));}
}
// picture pyramid, RGB float, box filtered. off: start of each level in px
int pyr(const float*S,int w,int h,float*P,int*off,int*ws,int*hs_){
  memcpy(P,S,(size_t)w*h*12);off[0]=0;ws[0]=w;hs_[0]=h;int l=0;size_t o=0; while(l<7&&w>=16&&h>=16){int W=w/2,H=h/2;size_t q=o+(size_t)w*h;const float*a=P+o*3;float*b=P+q*3;for(int y=0;y<H;y++)for(int x=0;x<W;x++)for(int c=0;c<3;c++)b[(y*W+x)*3+c]=.25f*(a[(2*y*w+2*x)*3+c]+a[(2*y*w+2*x+1)*3+c]+a[((2*y+1)*w+2*x)*3+c]+a[((2*y+1)*w+2*x+1)*3+c]);o=q;w=W;h=H;l++;off[l]=(int)o;ws[l]=w;hs_[l]=h;}
  return l+1;
}
struct Pyr{const float*P;const int*o,*w,*h;int n;};
static inline int mir(int i,int n){if(i<0)i=-i-1;int p=2*n;i%=p;return i<n?i:p-1-i;}
static inline void tap(const Pyr&p,int l,float u,float v,float*c){ // bilinear in level l; u v in 0..1, mirrored outside the frame
  l=min(l,p.n-1);int w=p.w[l],h=p.h[l];float x=u*w-.5f,y=v*h-.5f,a=floorf(x),b=floorf(y);int i=(int)a,j=(int)b;x-=a;y-=b;int i1=mir(i+1,w),j1=mir(j+1,h);i=mir(i,w);j=mir(j,h);const float*q=p.P+(size_t)p.o[l]*3,*A=q+(j*w+i)*3,*B=q+(j*w+i1)*3,*C=q+(j1*w+i)*3,*D=q+(j1*w+i1)*3;
  float k0=(1-x)*(1-y),k1=x*(1-y),k2=(1-x)*y,k3=x*y;for(int t=0;t<3;t++)c[t]=A[t]*k0+B[t]*k1+C[t]*k2+D[t]*k3;}
static inline float cub(const float*P,int w,int h,float u,float v,int c){ // Catmull-Rom, held inside the four nearest values so hot glints do not ring
  float x=u*w-.5f,y=v*h-.5f,a=floorf(x),b=floorf(y);int i=(int)a,j=(int)b;x-=a;y-=b;float X[4]={x*(-.5f+x*(1-.5f*x)),1+x*x*(-2.5f+1.5f*x),x*(.5f+x*(2-1.5f*x)),x*x*(-.5f+.5f*x)},Y[4]={y*(-.5f+y*(1-.5f*y)),1+y*y*(-2.5f+1.5f*y),y*(.5f+y*(2-1.5f*y)),y*y*(-.5f+.5f*y)},r=0,lo=1e30f,hi=0;
  for(int t=0;t<4;t++){const float*q=P+(size_t)min(max(j+t-1,0),h-1)*w*3+c;float s=0;for(int k=0;k<4;k++){float g=q[min(max(i+k-1,0),w-1)*3];s+=g*X[k];if(t&&t<3&&k&&k<3){lo=min(lo,g);hi=max(hi,g);}}r+=s*Y[t];}
  return cl(r,lo,hi);}
// The shot through the window. Every pixel averages N rays over the entrance pupil; each crosses the window at its own spot and is bent by the water there.
// That average is what makes drop edges soft and double, dark rims thin and highlights spread to discs; drops smaller than the pupil only smudge, as on a real camera.
// ap: pupil radius in window units; K: barrel; ca: colour fringe; mag/ulod: flat-port magnification and softness under water
// What comes through curved water is soft anyway, so it is gathered at half size; clear glass and plain "under water" are resampled at full size.
void shoot(const float*P,const int*off,const int*ws,const int*hh,int nl,const float*U,const float*G,int N,float ap,float K,float ca,float mag,float ulod,float*O,int W,int H){
  Pyr p{P,off,ws,hh,nl},u{U?U:P,off,ws,hh,nl}; vector<float> Q((size_t)ws[0]*hh[0]*3); for(size_t i=0;i<Q.size();i++)Q[i]=P[i]/(1+P[i]); const float rc=1+.31640625f,iw=1.f/FW,ih=1.f/FH; const int TW=GW/8+1,TH=GH/8+1,w2=(W+1)/2,h2=(H+1)/2; vector<uint8_t> t(TW*TH,0),d(TW*TH,0); vector<float> B; // B: rgb through water, clear share, under share
  auto bar=[&](float gx,float gy,float&qx,float&qy,float&r2){r2=(gx*gx+gy*gy)/(FW*FW*.25f);float s=(1+K*r2)/(1+K*rc);qx=gx*s;qy=gy*s;};
  if(G){B.assign((size_t)w2*h2*5,0.f);
    for(int y=0;y<GH;y++)for(int x=0;x<GW;x++)if(G[(y*GW+x)*6+5]>0)t[(y/8)*TW+x/8]=1; int r=(int)ceilf((ap+2)/8);for(int y=0;y<TH;y++)for(int x=0;x<TW;x++)if(t[y*TW+x])for(int b=max(0,y-r);b<=min(TH-1,y+r);b++)for(int a=max(0,x-r);a<=min(TW-1,x+r);a++)d[b*TW+a]=1;
    vector<float> A(N*2); for(int i=0;i<N;i++){float r=ap*sqrtf((i+.5f)/N),a=i*2.39996323f;A[i*2]=r*cosf(a);A[i*2+1]=r*sinf(a);}
    for(int y=0;y<h2;y++)for(int x=0;x<w2;x++){float*o=&B[((size_t)y*w2+x)*5],qx,qy,r2;bar((x+.5f)/w2*FW-FW*.5f,(y+.5f)/h2*FH-FH*.5f,qx,qy,r2);qx+=FW*.5f;qy+=FH*.5f; if(!d[(int)((qy+M)/8)*TW+(int)((qx+M)/8)]){o[3]=1;continue;}
      float ign=52.9829189f*(.06711056f*x+.00583715f*y-floorf(.06711056f*x+.00583715f*y));ign-=floorf(ign);float an=ign*6.2831853f,cs=cosf(an),sn=sinf(an),a0=0,a1=0,a2=0;int dry=0,un=0;uint32_t hh_=hs(x*73856093u^y*19349663u);
      for(int i=0;i<N;i++){float ax=A[i*2]*cs-A[i*2+1]*sn,ay=A[i*2]*sn+A[i*2+1]*cs;int ix=(int)cl(qx+ax+M,0,GW-1),iy=(int)cl(qy+ay+M,0,GH-1);const float*g=G+(iy*GW+ix)*6;if(g[5]==0){dry++;continue;}if(g[4]==2){un++;continue;}
        float c[3];int l=(int)(max(g[3],.6f)+((hh_&255)+.5f)/256);hh_=hs(hh_+i);tap(g[4]>0?u:p,l,(qx+g[0])*iw,(qy+g[1])*ih,c);a0+=c[0]*g[2];a1+=c[1]*g[2];a2+=c[2]*g[2];}
      float k=1.f/N;o[0]=a0*k;o[1]=a1*k;o[2]=a2*k;o[3]=dry*k;o[4]=un*k;}
    vector<float> T(B.size()); for(int it=0;it<4;it++){int pass=it&1,st=pass?w2:1;for(int y=0;y<h2;y++)for(int x=0;x<w2;x++){size_t i=(size_t)y*w2+x;bool e0=pass?y==0:x==0,e1=pass?y==h2-1:x==w2-1;const float*q=&B[i*5],*m=e0?q:q-st*5,*n=e1?q:q+st*5;for(int c=0;c<5;c++)T[i*5+c]=.25f*m[c]+.5f*q[c]+.25f*n[c];}B.swap(T);}
  }
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){float qx,qy,r2;bar((x+.5f)/W*FW-FW*.5f,(y+.5f)/H*FH-FH*.5f,qx,qy,r2);float*o=O+((size_t)y*W+x)*3,dry=1,un=0;o[0]=o[1]=o[2]=0;
    if(G){float a=cl((x+.5f)*w2/W-.5f,0,w2-1.001f),b=cl((y+.5f)*h2/H-.5f,0,h2-1.001f);int i=(int)a,j=(int)b;a-=i;b-=j;const float*q=&B[((size_t)j*w2+i)*5],*q2=q+w2*5;float v[5];for(int c=0;c<5;c++)v[c]=(q[c]*(1-a)+q[c+5]*a)*(1-b)+(q2[c]*(1-a)+q2[c+5]*a)*b;o[0]=v[0];o[1]=v[1];o[2]=v[2];dry=v[3];un=v[4];}
    if(dry>.002f)for(int c=0;c<3;c++){float k=1+(c-1)*ca*r2/rc;float g=cub(Q.data(),ws[0],hh[0],(qx*k+FW*.5f)*iw,(qy*k+FH*.5f)*ih,c);o[c]+=dry*g/max(1-g,1e-4f);}   // resampled in a compressed space, or edges against lamps turn to stairs
    if(un>.002f){float c[3],e[3],g=1/mag,f=ulod-(int)ulod;int l=(int)ulod;tap(u,l,(qx*g+FW*.5f)*iw,(qy*g+FH*.5f)*ih,c);tap(u,l+1,(qx*g+FW*.5f)*iw,(qy*g+FH*.5f)*ih,e);for(int t2=0;t2<3;t2++)o[t2]+=un*(c[t2]*(1-f)+e[t2]*f);}
  }
}
// triple box blur in place, RGB float (sigma in px)
void blur(float*I,int w,int h,float sig){
  int r=max(1,(int)roundf(sqrtf(sig*sig*4+1)*.5f-.5f)); vector<float> b(max(w,h)*3);
  auto run=[&](float*p,int n,int st){float k=1.f/(2*r+1);for(int pass=0;pass<3;pass++){for(int i=0;i<n;i++)for(int c=0;c<3;c++)b[i*3+c]=p[(size_t)i*st+c];float s[3]={0,0,0};for(int i=-r;i<=r;i++)for(int c=0;c<3;c++)s[c]+=b[min(max(i,0),n-1)*3+c];for(int i=0;i<n;i++)for(int c=0;c<3;c++){p[(size_t)i*st+c]=s[c]*k;s[c]+=b[min(i+r+1,n-1)*3+c]-b[max(i-r,0)*3+c];}}};
  for(int y=0;y<h;y++)run(I+(size_t)y*w*3,w,3); for(int x=0;x<w;x++)run(I+x*3,h,w*3);
}
// add glow image B (bw x bh) to I, bilinear
void addup(float*I,int w,int h,const float*B,int bw,int bh,float k){
  for(int y=0;y<h;y++){float v=cl((y+.5f)*bh/h-.5f,0,bh-1.001f);int j=v;v-=j;for(int x=0;x<w;x++){float u=cl((x+.5f)*bw/w-.5f,0,bw-1.001f);int i=u;u-=i;const float*a=B+(j*bw+i)*3;for(int c=0;c<3;c++)I[((size_t)y*w+x)*3+c]+=k*((a[c]*(1-u)+a[c+3]*u)*(1-v)+(a[bw*3+c]*(1-u)+a[bw*3+c+3]*u)*v);}}
}
// highlights above a soft knee, shrunk by k (box). cap limits single pixels, so a stray firefly cannot light the frame; solid lights may go to top
void hot(const float*I,int w,int h,int k,float lo,float hi,float cap,float top,float*O){
  int W=w/k,H=h/k;std::fill(O,O+(size_t)W*H*3,0.f);float q=1.f/(k*k);
  for(int Y=0;Y<H;Y++)for(int X=0;X<W;X++){float*o=O+((size_t)Y*W+X)*3;int n=0;for(int pass=0;pass<2;pass++){float c=2*n>=k*k?top:cap;for(int y=Y*k;y<Y*k+k;y++)for(int x=X*k;x<X*k+k;x++){const float*a=I+((size_t)y*w+x)*3;float m=max(a[0],max(a[1],a[2]));if(m<=lo)continue;if(!pass){n+=m>hi;continue;}
        float g=ss(lo,hi,m)*(m>c?c/m:1)*q;o[0]+=a[0]*g;o[1]+=a[1]*g;o[2]+=a[2]*g;}}}
}
// vignette + AgX (same numbers as grade.agx) + sensor grain -> 8 bit. N: nw x nh x 3 noise tile (unit variance), ox oy its offset
void finish(const float*I,int w,int h,const double*A,const double*B,float power,float sat,float slope,float vig,float grain,float chroma,const float*N,int nw,int nh,int ox,int oy,uint8_t*O){
  static vector<float> T; static float tp=-1,ts=-1; const int LO=(127-13)<<8,HI=(127+6)<<8; if(tp!=power||ts!=slope){tp=power;ts=slope;T.resize(HI-LO+2);for(int i=0;i<=HI-LO+1;i++){uint32_t b=(uint32_t)(i+LO)<<15;float f;memcpy(&f,&b,4);double x=(log2((double)f)+12.47393)/16.5;x=x<0?0:x>1?1:x;double x2=x*x,x4=x2*x2;x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;T[i]=(float)pow(max(x*slope,0.),power);}}
  float a[9],b[9];for(int i=0;i<9;i++){a[i]=(float)A[i];b[i]=(float)B[i];}
  for(int y=0;y<h;y++){float v=(y+.5f-h*.5f)/(w*.5f);for(int x=0;x<w;x++){const float*p=I+((size_t)y*w+x)*3;float u=(x+.5f-w*.5f)/(w*.5f),r2=u*u+v*v,g=1/(1+vig*r2);g*=g;float q[3],e[3];
      for(int c=0;c<3;c++){float t=(a[c*3]*p[0]+a[c*3+1]*p[1]+a[c*3+2]*p[2])*g;t=t>1.3e-4f?(t<60?t:60):1.3e-4f;uint32_t bt;memcpy(&bt,&t,4);int i=(int)(bt>>15)-LO;float f=(bt&32767)/32768.f;i=min(max(i,0),HI-LO);q[c]=T[i]+(T[i+1]-T[i])*f;}
      float l=.2126f*q[0]+.7152f*q[1]+.0722f*q[2];for(int c=0;c<3;c++)q[c]=l+sat*(q[c]-l); for(int c=0;c<3;c++)e[c]=cl(b[c*3]*q[0]+b[c*3+1]*q[1]+b[c*3+2]*q[2],0,1);
      l=.2126f*e[0]+.7152f*e[1]+.0722f*e[2]; float s=grain*(.30f+.70f*(1-l)*(1-l))*(.45f+.55f*ss(0,.06f,l)); const float*z=N+((size_t)((y+oy)%nh)*nw+(x+ox)%nw)*3; float zl=z[1];
      for(int c=0;c<3;c++)O[((size_t)y*w+x)*3+c]=(uint8_t)(cl(e[c]+s*(zl*(1-chroma)+z[c]*chroma),0,1)*255+.5f);}}
}
}
