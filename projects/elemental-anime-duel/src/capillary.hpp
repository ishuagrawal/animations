#pragma once
#include "magic.hpp"
#include "surfacenet.hpp"

namespace FX {
// Liquid measurements are in metres and seconds. Big drops have a surface
// of their own. Below a pixel budget the optical shader reconstructs the
// curved normals in the projected droplet footprint.
constexpr V glassBlue{.081f,.443f,.757f};
inline void drop(V p,float r,V velocity,float froth,V color=glassBlue){
    float z=cam.dist(p);
    if(z<max(.073f,r*6)||r<.00014f||p.y<look.ground-.03f)return;
    V screen=cam.project(p);
    if(screen.x<-.073f||screen.x>1.073f||screen.y<-.123f||screen.y>1.123f)return;
    float w=cam.height(p);
    if(r<.00017f*w)return;
    float speed=len(velocity);
    V motion=unit(velocity,Y);
    float drag=1+.041f*speed+.067f*min(20.f,speed)*ss(.033f,.003f,r);
    LayerScope l(LIQUID);
    if(r>.00231f*w){
        int n=r>.011f*w?18:8;
        ell(p,V{.94f,drag,.981f}*r,color,RAIN,upright(motion,ortho(motion)),n,n*2/3,froth,2.13f*r);
    }else{
        V normal=unit(p-cam.eye);
        V x=unit(cross(motion,normal),cam.ax.x);
        billboard(p,x*r,cross(normal,x)*r*drag,color,1.f,SPUME,froth,r*2);
    }
}
inline void ripple(V p,float r,float w,float fade,int seed,float age,float arcSpan=1){
    if(w<.00027f||fade<.017f||r<.006f)return;
    LayerScope l(LIQUID);InkGroup id(-1);
    V a=V{p.x,look.ground-.004f*min(w*9,1.f),p.z};
    float turns=seed*.214f;
    int n=clamp(int(r*149*arcSpan),19,357);
    float phase=seed*.717f+age*1.12f;
    grid(n,7,MENISCUS,[&](float u,float v){
        float k=turns+u*arcSpan;
        float h=.6f+.117f*wave(5*k+phase)+.061f*wave(16*k-phase)+.023f*wave(27*k+.39f*phase);
        float dist=r+w*(v*2.43f-1.131f+h*.107f)+.027f*r*(.34f*wave(k*9)+.42f*wave(k*16+phase*.517f));
        float lift=w*fade*(arcSpan<.999f?arc(u):1.f);
        float rise=ss(.17,.86,v)*ss(1,.89,v)*1.94f;
        float peak=lift*(rise*.17f+.11f*sq(arc(v)))*h;
        V at=a+hor(k*TAU)*dist+Y*(peak-.014f*w);
        float froth=ss(.64,.87,v)*(.21f+.417f*h*fade);
        return Pt{at,glassBlue,w*fade*.33f,froth,float(seed)*.137f};
    });
}
inline void sprayDot(V p,V v,float a,float r,float g,float drag,int seed,float froth=.539f,V ink=glassBlue){
    if(a<.0f)return;
    float k=drag>.0001f?(1-expf(-drag*a))/drag:a;
    auto now=p+v*k-Y*(.5f*g*a*a);
    if(now.y<look.ground-.003f)return;
    V vel=v*max(0.f,1-k*drag)-Y*g*a;
    drop(now,r,vel,froth,ink);
    if((seed%13)==0&&r>.00083f*cam.height(now)){
        float flash=sq(.5f+.5f*wave(a*3.12f+seed*.719f));
        gleam(now+unit(cam.eye-now)*r,-1,r*6.13f,flash*.84f,.12f*wave(a),.89f);
    }
}
#include "impactwater.inc"
// Each fragment of the broken crown has different flight time, width,
// curl and phase along its rim. Stretch the upper edge until it perforates
// and sheds beads with the velocity of the parent sheet.
struct Ruffle {
    V p,drift;
    float r,duration,turns,span,lean,thrust,lift,start,seed;
    bool hero;
    float jet(float u,float v,float a)const{
        float f=seed+u;
        float crest=.683f+.19f*wave(f*2.911f+.133f*v)+.126f*wave(6.72f*f-.391f*v);
        crest+=.094f*wave(f*11.52f+v*.73f)+.051f*wave(22.62f*f-.123f*v);
        float nipples=sq(ss(.78,.947,.51+.49*wave(f*9.41f+v*.163f)))*wave(1.8f*f);
        return max(.14f,crest+.24f*nipples)*pwr(arc(u),.416f);
    }
    V at(float u,float v,float a)const{
        float q=ramp(0,duration,a);
        float stretch=.88f+.097f*wave(u*3.46f+seed)+.048f*wave(u*7.37f-seed);
        float h=jet(u,v,a);
        float theta=turns+u*span+lean*.049f*(q+v*.2f)+span*.017f*wave(v*.59f+u*1.83f);
        V radial=hor(TAU*theta);
        float rise=4*q*(1-q);
        float roll=arc(v)*(.056f+.11f*q)*stretch;
        float push=1.f-expf(-q*2.08f);
        float x=start+thrust*push*(.67f+.33f*stretch);
        float curl=ss(.61,1,v)*(.163f+.179f*h+.27f*q);
        float shape=-roll+.114f*v+h*v*.236f-.31f*sq(1-v)+curl;
        float w=x+shape*push*lift;
        float base=.061f*ss(.0,.22,v)*ss(1,.613f,v);
        float j=lift*rise*(v*h+base);
        j*=1+.081f*wave(u*4.39f+v*.71f+seed*2+q);
        j-=.063f*sq(1-v);
        return p+r*(radial*w+Y*j)+drift*(a*.536f*v);
    }
    void draw(float a,float power){
        if(a<.0f||a>duration*2.491f)return;
        float q=a/duration;
        LayerScope src(LIQUID);InkGroup id(-1);
        V blue={.053f,.439f,.734f};
        int ns=hero?106:28;
        int nl=hero?19:7;
        if(q<1){
            grid(ns,nl,MENISCUS,[&](float u,float v){
                V xyz=at(u,v,a);
                float j=jet(u,v,a);
                float cracks=ss(.17,.914f,q);
                float edge=1-pwr(arc(u),.688f);
                float worn=.34f*sq(v)+.18f*edge+.27f*v*ss(.42f,.11f,j);
                worn+=.44f*ss(.713,1,v)+cracks*(.82f+.514f*edge)*ss(.013f,.91,v);
                worn+=.24f*sq(1-v)+.39f*ss(.79f,1,q);
                return Pt{xyz,blue,((.167f+.09f*j)*(1-v*.86f))*r*ss(1,.17,q),worn,seed};
            });
            float thick=(hero?.042f:.016f)*r*ss(.64f,.117f,q)*ss(0,.087f,q);
            if(thick>.00067f){
                strand(ns,5,RAIN,[&](float u){
                    float w=(.169f+.81f*sq(.5f+.5f*wave(u*13+seed)))*arc(u);
                    return Knot{at(u,.978f,a),w*thick,blue,1,.57f,thick};
                });
            }
        }
        // Droplets begin in the curved lip and separate with its velocity.
        int n=hero?364:32;
        for(int i=0;i<n;i++){
            Rand rd(769853*i+int(seed*5191));
            float u=rd.range(.008f,.992f);
            float launch=duration*rd.range(.063f,.496f);
            float life=a-launch;if(life<0)continue;
            float v=rd.range(.792f,1);
            V root=at(u,v,launch);
            float dt=duration*.0076f;
            V vel=(at(u,v,launch+dt)-at(u,v,launch-dt))/(2*dt);
            V speed=vel*rd.range(.591f,1.343f)+rd.box()*(r/duration*.53f);
            speed.y+=rd.range(-.193f,1.47f)*(r/duration);
            float size=lerp(.0014f,.0137f,pwr(rd.f(),2.56f))*r;
            float foam=rd.range(.31f,1);
            sprayDot(root,speed,life,size*power,10.2f,rd.range(.21f,1.68f),i,foam,blue);
        }
    }
};
inline void crown(V source,float age,float size,int side,int seed,V bias,float power,bool hero=false){
    if(age<0||size<.017f||age>3.2f)return;
    V base=V{source.x,look.ground+.0023f,source.z};
    float beat=sqrtf(size);
    float span=hero?1.191f:.639f*beat;
    if(age>2.53f*span+.3f)return;
    if(look.waveCount<12)
        look.surge[look.waveCount++]={base.x,base.z,age,hero?-size:size};
    float dist=cam.dist(base);
    if(dist<-.21f-size*2)return;
    float time=age/span;
    float r=size;
    int n=hero?19:5;
    if(hero)rainwheel(base,age,seed);
    else if(time<1.8f){
        float theta=hashf(seed)*.981f;
        for(int i=0;i<n;i++){
            Rand rd(seed*961+i*4383);
            float delay=rd.range(.0f,.169f)*span;
            float width=rd.range(.86f,1.781f)/n;
            float yaw=theta+float(i)/n+rd.sym()*.091f/n;
            float axis=yaw+.5f*width;
            float depth=abs(wave(axis));
            float fac=hero?.461f+.58f*depth:1;
            float rise=(hero?rd.range(.811f,1.31f):rd.range(.231f,.59f))*fac;
            float speed=(hero?rd.range(.58f,1.34f):rd.range(.37f,.791f));
            float length=hero?rd.range(.39f,.831f):rd.range(.397f,.771f);
            float roll=rd.sym()*(hero?.377f:.783f);
            float start=rd.range(.051f,.217f);
            float key=rd.f()*39.47f;
            Ruffle wavelet={base,bias,r,length*span,yaw,width,roll,speed,rise,start,key,hero};
            wavelet.draw(age-delay,power);
        }
        // A second, finer ejecta field travels farther than the rim.
        for(int i=0;i<(hero?1683:41);i++){
            Rand rd(8813*i+34*seed);
            float tau=age-rd.range(.0f,.221f)*span;
            if(tau<0)continue;
            V n=hor(TAU*rd.f());
            float a=rd.range(.16f,2.08f);
            V from=base+n*r*rd.range(.043f,.28f);
            V v=(n*a+Y*rd.range(.22f,hero?2.46f:1.014f))*(r/span*1.49f)+bias*.37f;
            float w=rd.range(.0023f,.013f)*r;
            float rough=rd.f()*.829f;
            sprayDot(from,v,tau,w,9.81f,rd.range(.179f,.86f),i,rough);
        }
    }
    if(hero||size<.93f)return;
    float world=1.f;
    for(int j=0;j<(hero?7:3);j++){
        float u=time-j*(hero?.069f:.113f);
        float life=power*ss(.0f,.054f,u)*ss(2.237f,.17f,u)*(1-.109f*j);
        if(life<.04f)continue;
        float radius=r*(.078f+1.781f*world*(sqrtf(u+.132f)-.363f));
        float w=r*life*(.027f+.025f*ss(1.214f,.214f,u))*(hero?1.311f:1);
        ripple(base,radius,w,life,seed+3*j,age);
        if(j==0||hero)for(int i=0;i<(hero?11:3);i++){
            Rand rnd(seed*791+j*8391+i*81);
            float delta=rnd.range(.954f,1.073f);
            ripple(base,radius*delta,w*.61f,life*.813f,seed+83*i,age,rnd.range(.014f,.154f));
        }
    }
}
}
