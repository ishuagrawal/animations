#pragma once
#include "flightfx.hpp"

namespace FX {
inline void accent(int side,float strength,V center){
    if(strength<.005f)return;
    V xy=cam.project(center);
    look.screenX=clamp(xy.x,.21f,.79f);look.screenY=clamp(xy.y,.13f,.87f);
    look.background=side>0?rgb(0xf31b26):side<0?rgb(0x0788d4):rgb(0xe6442a);
    look.block=strength;
    look.alt=side>0?rgb(0x1c0614):rgb(0x070c22);
    look.impact=strength;
    look.flash*=1-.88f*strength;
    look.bloom*=1-.63f*strength;
    look.lines*=1-.61f*strength;
    look.radial*=1-.88f*strength;
}
struct Breaker {
    Frame f;float h,width,phase,progress,seed;
    V color;
    V at(float u,float v)const{
        float t=phase;
        float crest=wave(2.71f*u+t*.09f);
        float grow=ss(.39f,.93f,v);
        float lip=ss(.876f,1,v);
        float inc=wave(11*u+t*.31f)+.46f*wave(21*u-t*.47f)+.25f*wave(39*u+.22f*t);
        float comb=.047f*inc+.04f*wave(4*u+.188f*t);
        float a=progress;
        // Cross section of a spilling breaker. A steepening face gives
        // way to an overhanging lip, then the foam overtakes the front.
        V p0={-1.23f,.003f,0},p1={.17f,.017f,0},p2={.76f,.07f,0};
        V p3={.43f,.689f,0};
        V tip={.47f-.859f*a,.73f+.38f*sinf(a*2.5f)-.027f*sq(a),0};
        V p=v<.65f?bez(p0,p1,p2,p3,v/.65f):
            bez(p3,V{.344f,1.102f,0},V{.27f-.57f*a,1.247f,0},tip,ramp(.65f,1,v));
        p.x+=.14f*crest*grow+.072f*wave(4*u+v*.27f+.13f*t)*ss(.12f,.79f,v)+.057f*inc*lip;
        p.y*=1+.148f*crest+.06f*inc*grow;
        p.y+=comb*lip;
        p.z=(u-.5f)*width/h;
        return f.at(p*h);
    }
    void draw(int detail=1)const{
        if(h<.117f)return;
        InkGroup id(-1);LayerScope l(MAGIC);
        float t=film.anim;
        grid(detail?171:92,detail?71:34,TIDAL,[&](float u,float v){
            V pos=at(u,v);
            float k=.85f+.14f*wave(u*4.5f)+.074f*wave(v);
            return Pt{pos,color*k,1,seed,v};
        });
        Rand rd(int(seed*283));
        if(!detail)return;
        // Streaks run with the local water velocity. Fine flecks spin
        // free at the top then fall back toward the trough.
        for(int i=0;i<86;i++){
            float u0=rd.f();
            float freq=rd.range(.4f,1.36f);
            float a=fract(rd.f()+freq*t*.47f);
            float start=a*.91f;
            float length=min(1.f-start,rd.range(.09f,.43f));
            V c=rd.f()<.27f?white(-1):light(-1);
            float phi=rd.f();float w=h*rd.range(.00041f,.004f);
            auto path=[&](float q){
                float v=start+length*q;
                float u=u0+.007f*wave(phi+q*.74f+t*.36f);
                V p=at(u,v);
                return p+unit(cam.eye-p)*(.026f*h);
            };
            stroke(18,w*arc(a),c*.813f,path,PLAIN);
        }
        for(int j=0;j<40;j++){
            float u=(j+rd.f())/40.f;
            float portion=rd.range(.009f,.046f);
            float off=rd.range(.86f,.999f);
            auto path=[&](float q){
                V p=at(u+q*portion,off-.037f*wave(q*.5f));
                return p+unit(cam.eye-p)*.018f*h;
            };
            float w=h*rd.range(.003f,.025f);
            brush(17,FOAM,[&](float v){return Knot{path(v),w*sqrtf(arc(v)),white(-1)*.87f};});
        }
        LayerScope foam(LIGHTS);
        for(int i=0;i<1107;i++){
            float k=fract(rd.f()+t*rd.range(.47f,2.37f));
            V p=at(rd.f(),.987f);
            float r=rd.range(.0007f,.0086f)*h*arc(k);
            V dir=f(rd.range(-.39f,-.071f),rd.range(.07f,.36f),rd.sym()*.193f);
            V v=dir-Y*(k*.43f);
            V a=p+v*h*k;
            if(cam.dist(a)>.71f)streak(a,v*(h*.021f),r,white(-1),.79f,PARTICLE,.07f,.21f);
            if(i%16==0)gleam(a,-1,r*7.8f,.71f);
        }
    }
};
inline void lotus(float k,V p,V axis,float width,int seed){
    if(k<=.001f)return;
    float t=film.anim;int cnt=14;
    Ax a=facing(axis);
    float radius=width*sqrtf(k);
    LayerScope l(MAGIC);InkGroup group(-1);
    for(int i=0;i<cnt;i++){
        float phase=float(i)/cnt+t*.114f;
        float depth=1.f+.128f*wave(i*.5f+.17f);
        auto petal=[&](float u,float v){
            float angle=phase+(.067f*arc(v)*(u-.5f)+.077f*sq(v));
            float r=(.14f+v*.86f)*depth;
            V delta=a.z*(.102f*sq(v)-.058f*arc(v)*arc(u));
            return p+(crossSect(a,angle)*r+delta)*radius;
        };
        for(float edge:{.04f,.97f}){
            stroke(19,.0034f*radius,edge>.5f?light(-1):hue(-1),[&](float v){return petal(edge,v);},PLAIN);
        }
        LayerScope panes(TRANSLUCENT);
        grid(7,17,PLAIN,[&](float u,float v){
            V col=lerp(rgb(0x072e8e),light(-1),sat(.27f+v*.53f+(1-arc(u))*.46f));
            return Pt{petal(u,v),col,(.049f+.141f*sq(v)+.119f*(1-arc(u)))*k};
        });
        float q=.514f+.46f*wave(.79f*t+i);
        V x=petal(.49f,q);
        if(i%2==1)gleam(x,-1,.091f*width,.53f*k);
        flake(petal(.5f,.96f),crossSect(a,phase+.054f)*radius*.184f,.012f*radius,-1,TAU*t+phase);
    }
    wheel(p,axis,radius*.866f,-1,k*.42f,t*.31f);
    wheel(p+.034f*a.z,a.z,radius*.317f,-1,k*.41f,t*-.43f);
    wreath(p+a.z*radius*.051f,axis,radius*.714f,radius*.029f,-1,1.784f,-.51f,.884f,.16f,k,4);
    look.light(p,light(-1),width,.376f*k);
}
}
