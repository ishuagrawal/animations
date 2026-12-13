#pragma once
#include "camera.hpp"

// Elemental ink. The path is evaluated in world space and each nested
// contour, tongue and thrown droplet uses the moving frame of that path.
namespace FX {
using namespace Score;
inline V hue(int side){
    return side>0?V{1.27f,.216f,.022f}:side<0?V{.047f,.65f,1.29f}:V{1.21f,.78f,.34f};
}
inline V light(int side){
    return side>0?V{1.25f,.67f,.087f}:side<0?V{.18f,1.f,1.33f}:V{1.36f,.82f,.51f};
}
inline V white(int side){
    return side>0?V{1.66f,1.29f,.51f}:side<0?V{.81f,1.46f,1.58f}:V{1.48f,1.29f,1.11f};
}
inline V edge(int side){
    return side>0?V{.89f,.014f,.054f}:side<0?V{.075f,.15f,.89f}:V{.85f,.09f,.43f};
}
inline V shade(int side){return side>0?V{.31f,.01f,.079f}:V{.079f,.028f,.28f};}
inline float dice(float x,float seed){return noise1(x,13881+int(seed*317.167f))-.5f;}
inline V crossSect(Ax a,float phi){return a.x*cosw(phi)+a.y*wave(phi);}
inline void halo(V p,int side,float radius,float intensity,float bias=.0f){
    if(radius<.001f||intensity<.001f||cam.dist(p)<.05f)return;
    LayerScope l(LIGHTS);V q=p+unit(cam.eye-p)*bias;
    sprite(q,radius,radius,0,hue(side),intensity,HAZE,1.3f);
    sprite(q,radius*.51f,radius*.43f,-.13f,light(side),intensity*.62f,HAZE);
}
inline void gleam(V p,int side,float size,float alpha,float a=0,float ratio=.67f){
    if(alpha<.002f||cam.dist(p)<.042f)return;
    LayerScope l(LIGHTS);
    sprite(p,size,size*ratio,a,white(side),alpha,GLINT);
    sprite(p,size*.52f,size*.52f,0,hue(side),alpha*.29f,HAZE);
}
inline void ray(V a,V b,float r,V c,float alpha=1){
    LayerScope layer(LIGHTS);
    streak((a+b)*.5f,(a-b)*.5f,r,c,alpha,PARTICLE,.37f,.6f);
}
inline void diamondSpark(V p,V v,float w,int side,float glow){
    if(cam.dist(p)<max(w*8,.06f)||w<.00009f)return;
    V n=unit(cam.eye-p);
    V x=unit(cross(n,v),cam.ax.x);
    InkGroup ink(-1);LayerScope l(MAGIC);
    V c=lerp(hue(side),white(side),glow);
    quad({p-v,edge(side)},{p-w*x,c},{p+v,white(side)},{p+w*x,c},PLAIN);
    if(glow>.51f){
        LayerScope a(LIGHTS);sprite(p+n*.003f,8*w,8*w,0,hue(side),glow*.57f,HAZE);
    }
}
inline void flake(V p,V v,float width,int side,float phase,float bright=1){
    if(cam.dist(p)<max(width*8,.09f)||width<.00018f)return;
    LayerScope l(MAGIC);InkGroup ink(-1);
    Ax a=upright(v,ortho(unit(v))).yaw(phase);
    V top=p+v,bot=p-.76f*v;
    V color=lerp(hue(side),white(side),.46f+.41f*wave(.13f*phase))*bright;
    for(int i=0;i<4;i++){
        auto node=[&](float t){return p+a(width*cosw(t),0,.64f*width*wave(t));};
        V x=node(i*.25f),y=node((i+1)*.25f);
        V w=i==0?white(side):i==1?hue(side):i==2?edge(side):light(side);
        tri({top,color},{x,w*bright},{y,color},PLAIN);
        tri({bot,hue(side)*bright},{x,w*bright},{y,light(side)*bright},PLAIN);
    }
}
// A displaced lightning fork, with independently drawn ground and core strokes.
inline void bolt(V a,V b,int side,float width,float jag,float seed,float t,int forks=1,float alpha=1){
    if(width<=.00006f||alpha<=.0001f||len(a-b)<.01f)return;
    LayerScope l(MAGIC);InkGroup id(-1);
    Ax f=facing(b-a);
    Rand rd(int(seed*701));V elbow=f(rd.sym(),rd.sym(),0)*jag*.63f;
    float tick=t*19;
    auto path=[&](float u){
        auto irregular=[&](int id){
            float hard=noise2(u*15.13f+id*8.57f,tick,id*5743)-.5f;
            float medium=noise2(u*6.9f-id,tick*.52f,id*3283)-.5f;
            return (medium+hard*.41f)*(1.32f+u);
        };
        float taper=arc(u);
        return lerp(a,b,u)+(f(irregular(42),irregular(91),0)*jag+elbow)*sqrtf(taper);
    };
    for(int i:{0,1,2}){
        LayerScope pg(i==2?LIGHTS:MAGIC);
        V c=i==2?hue(side):i?white(side)*1.42f:lerp(hue(side),edge(side),.32f);
        float size=width*(i==2?12.7f:i?.61f:2.45f);
        brush(25,i==2?WIND:PLAIN,[&](float u){
            V p=path(u);if(i==1)p+=unit(cam.eye-p)*width*.52f;
            return Knot{p,size*(.09f+.89f*sqrtf(arc(u)))*(.76f+.46f*hashf(int(u*109)+778))*alpha,c,.44f*alpha};
        });
    }
    for(int j=0;j<forks;j++){
        float split=rd.range(.21f,.74f);
        V s=path(split),end=lerp(a,b,split+.33f)+f(rd.sym(),rd.sym(),0)*jag*2.8f;
        bolt(s,end,side,.43f*width,jag*.43f,seed+j+.35f,t,0,alpha);
    }
}
// A gesture travels from the tip (u=0) to the diminishing wake (u=1).
// Each branch peels off at a different phase, so the effect has a silhouette.
template<class Path,class Width> void ribbon(Path path,Width width,int side,float seed,int branches=5,float life=1.f,int n=38){
    if(life<.003f)return;
    LayerScope layer(MAGIC);InkGroup id(-1);
    float t=film.anim;
    Rand rand(int(5381*seed+196));
    auto frameAt=[&](float u){return facing(path(min(u+.018f,1.f))-path(max(u-.018f,0.f)));};
    auto profile=[&](float u){
        float s=side==1?.134f:.064f;
        float near=film.b>343?ss(.238f,1.01f,cam.dist(path(u))):1.f;
        return max(0.f,width(u))*life*near*(1+s*wave(u*3-t*2+seed)+s*.51f*wave(u*7-t*3.6f));
    };
    brush(n,side<0?STREAM:POWER,[&](float u){
        return Knot{path(u),profile(u),one,1,float(side),fract(seed*.6319f)};
    });
    for(int i=0;i<branches;i++){
        float phase=rand.f(),o=rand.range(.014f,.63f),range=min(1-o,rand.range(.21f,.71f)),freq=rand.range(.35f,.97f);
        float amp=rand.range(.39f,1.f),weight=rand.range(.076f,.36f);
        int m=i%3;
        auto pos=[&](float v){
            float u=o+v*range;auto fx=frameAt(u);
            float a=phase+v*freq*(side<0?.57f:.82f)-t*(side<0?.39f:.77f);
            float r=profile(u);
            V off=crossSect(fx,a)*r*(.37f+amp*sqrtf(v)*1.35f);
            return path(u)+off;
        };
        brush(max(9,int(n*range)),m==2?GLOW:side<0?STREAM:POWER,[&](float v){
            float u=o+v*range;
            float w=profile(u)*weight*(m==2?.24f:1.f)*pwr(arc(v),.63f);
            return Knot{pos(v),w,m==2?white(side):one,1,m==2?0.f:float(side),phase};
        });
        // Discrete incandescent scales shed at the edge of the stroke.
        for(int j=0;j<4;j++){
            float q=fract(rand.f()+t*rand.range(.73f,1.56f));
            float u=o+range*q;
            Ax fx=frameAt(u);
            V o2=crossSect(fx,phase+j*.34f+freq*q);
            float r=profile(u);
            float w=r*rand.range(.012f,.083f)*arc(q);
            V p=pos(q)+o2*r*rand.range(.4f,1.47f);
            diamondSpark(p,(fx.z+o2*.56f)*w*rand.range(1.2f,3.7f),w,side,.7f);
        }
    }
    LayerScope halos(LIGHTS);
    brush(n,WIND,[&](float u){return Knot{path(u),profile(u)*2.38f,hue(side),.24f*life};});
}
// Long curved, inked streaks with a hot inner filament. Works on any turned plane.
template<class F> void quill(F path,float w,int side,float lum=1.f,int n=22){
    if(w<=.00001f)return;
    LayerScope layer(MAGIC);InkGroup id(-1);
    for(int j=0;j<3;j++){
        V tint=j==0?edge(side):j==1?light(side):white(side);
        float mult=j==0?1.f:j==1?.61f:.264f;
        brush(n,PLAIN,[&](float u){
            V p=path(u);
            p+=unit(cam.eye-p)*float(j)*min(.014f,w*.17f);
            float cap=film.b>343?ss(.231f,1.014f,cam.dist(p)):1.f;
            return Knot{p,w*mult*arc(u)*(1.2f-.68f*u)*cap,tint*lum};
        });
    }
}
inline void shell(V center,V normal,int side,float radius,float width,float opacity,float start=0,float turns=1,float rough=.018f,int count=72){
    if(radius<.001f||width<.0002f||opacity<.001f)return;
    LayerScope layer(LIGHTS);Ax f=facing(normal);
    auto path=[&](float u){
        float a=start+turns*u;
        float n=wave(4*a+.13f)*.32f+wave(9*a+.5f)*.29f+wave(19*a)*.13f;
        return center+crossSect(f,a)*radius*(1+rough*n);
    };
    for(int i:{0,1}){
        brush(count,PARTICLE,[&](float u){
            float k=turns>=.999f?1:pwr(arc(u),.53f);
            return Knot{path(u),width*(i?.7f:3.2f)*k,i?white(side):hue(side),opacity*(i?1:.32f),.7f,0};
        });
    }
}
}
