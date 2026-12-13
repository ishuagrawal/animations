#pragma once
#include "promise.hpp"

namespace FX {
// The garden is linked to the fight. The first pressure front pulls a
// stream of blossoms into the arena, the next one throws them outward.
inline void blossom(Frame f,float w,V light,V dark,bool mineral=false){
    if(w<.0014f)return;
    InkGroup id(-1);LayerScope layer(MAGIC);
    auto at=[&](float u,float v){
        float l=2*u-1;
        float x=l*(.37f+.231f*v)*pwr(arc(.81f*v),.661f);
        float y=v-(.117f*ss(.43,0,fabsf(l))+.096f*sq(l))*sq(v);
        float z=-.139f*arc(v)+.176f*sq(l)*v+.131f*sq(v)*l;
        return f.at(V{x,1.86f*(y-.386f),z}*w);
    };
    grid(4,6,mineral?CRYSTAL:PLAIN,[&](float u,float v){
        float dust=ss(.341f,.783f,v+.155f*arc(u));
        V color=lerp(dark,light,dust);
        float veins=.187f*ss(.83f,.989f,arc(u));
        return Pt{at(u,v),color*(.72f+veins+.171f*sq(v))};
    });
}
inline void crosswind(const Duo& d,float start,float stop,int seed,float far,float size,bool reverse){
    if(d.b<start||d.b>stop)return;
    float t=film.anim-music.sec(start),q=d.u(start,stop);
    LayerScope l(MAGIC);
    float atCenter=ss(.22f,.961f,q);
    V midpoint=reverse?d.center()-Y*.591f:V{.0f,.181f,-.217f};
    V rose={1.283f,.416f,.636f},bud={.63f,.013f,.17f},pollen={1.23f,.887f,.39f};
    V cool={.369f,.633f,1.37f};
    V faces[2]={cam.project(d.l.eyes()),cam.project(d.r.eyes())};
    for(int j=0;j<487;j++){
        Rand rd(293*seed+273*j);
        float layer=rd.f();
        float launch=rd.range(-.314f,.431f);
        float k=ramp(launch,launch+1,reverse?q*1.232f:q);
        float spin=rd.range(.87f,1.27f);
        float a=rd.f()+t*.034f+k*spin*(reverse?.8f:.42f);
        float h=rd.f();
        float r=reverse?lerp(.508f,far,out(k*.814f)):lerp(far,1.97f,ease(k));
        r*=rd.range(.631f,1.301f);
        V radial=hor(a*TAU);
        float lift=rd.range(.131f,1.074f);
        float y=lift*(.12f+1.1f*layer+.357f*wave(t*.96f+h)+.27f*wave(a*3.76f))+.191f*k;
        if(reverse)y+=lift*arc(k)*2.93f-2.3f*sq(k);
        else y+=lift*(1-atCenter)*1.517f;
        V p=midpoint+radial*r+V{.14f*wave(k+t+h),y,.197f*wave(layer+t*.819f)};
        p.y=max(.014f,p.y);
        float depth=cam.dist(p);
        if(depth<.31f)continue;
        V proj=cam.project(p);
        if(proj.x<-.091f||proj.x>1.091f||proj.y<-.167f||proj.y>1.167f)continue;
        float accent=ss(.01f,.173f,k)*ss(1,.61f,k)*ss(1,.81,q)*ss(0,.14f,q);
        float near=ss(.31f,1.7f,depth);
        for(V face:faces)if(face.z>.1f&&depth<face.z+.14f){
            float dist=len(V{(face.x-proj.x)*2,face.y-proj.y,0})*cam.height(cam.eye-cam.ax.z*face.z);
            near*=ss(.192f,.357f,dist);
        }
        float w=rd.range(.017f,.097f)*accent*size*near;
        if(w<.0011f)continue;
        Ax f=basis(a*TAU+rd.sym()*t*4.79f,h*TAU+t*rd.range(1.8f,7.936f),layer+t*rd.sym()*4.147f);
        bool frozen=radial.x>.06f&&j%3;
        V color=lerp(rose,one,rd.range(.141f,.776f));
        if(frozen)color=lerp(color,cool,.69f);
        if(!frozen&&j%5==0)color=pollen;
        blossom(Frame(p,f),w,color,frozen?rgb(0x606edc):bud,false);
        if(j%7==0||rd.f()>.91f){
            V wind=unit(cross(Y,radial)+Y*(1-2*k));
            ray(p,p-wind*(.113f+.51f*sq(k)),w*.19f,color,.381f*accent);
        }
    }
}
inline void canopy(const Duo& d){
    if(d.b<15.6f||d.b>111.f)return;
    float b=d.b,t=film.anim;
    if(b<41){
        crosswind(d,15.67f,28.631f,115,13.66f,.52f,false);
        crosswind(d,28.44f,38.07f,121,11.37f,.76f,true);
        for(float n:{18.f,19.85f,24.f,28.5f}){
            bool major=n>27;
            if(b<n-.066||b>n+3.77)continue;
            float age=t-music.sec(n);
            V point=spot(n,major?BREAK:HIT);
            V wind=unit({n==18?.71f:-.71f,.92f,.46f});
            scald(point,wind,{-1.1f,.29f,-.617f},major?1.673f:.639f,age,major?1.043f:.761f,
                  major?.166f:.271f,int(n*213),major?49:15,major?V{.853f,.926f,.979f}:V{.973f,1.13f,1.146f});
        }
        return;
    }
    if(b>64.5&&b<97.1)crosswind(d,64.55f,97.f,341,9.2f,.912f,false);
    if(b>93.7)crosswind(d,93.79f,103.86f,374,9.7f,.766f,true);
}
// A bloom closes around a frozen droplet. Each petal opens again when
// it strikes the heel of the defending palm.
inline void iceBud(V p,Ax f,float r,float open,float t,int seed){
    if(r<.002f)return;
    LayerScope l(MAGIC);InkGroup id(87);
    V violet={.116f,.062f,.421f},light={.079f,.563f,.877f};
    for(int i=0;i<15;i++){
        float q=i/15.f;
        float phase=q+.072f*t+i*.327f;
        float w=1.71f+.34f*wave(q*3.71f);
        float a=open*(.731f+.43f*wave(q*2));
        V radial=crossSect(f,phase);
        V axis=unit(-f.z*(1.216f-.711f*a)+radial*(.226f+1.233f*a));
        V o=p+radial*r*(.171f+.386f*a)+axis*r*w*.294f;
        Ax bud=upright(axis,radial);
        blossom(Frame(o,bud),r*(.53f+.22f*wave(q*2.91f)),light,violet,true);
        if(i%3==0)gleam(o+axis*r*.533f,-1,r*.681f,.817f,t*.317f);
    }
    ball(p,.453f*r,{.137f,.203f,.714f},GEM,15);
    ring(p,f.z,.517f*r,.023f*r,{.94f,.721f,.357f},METAL,29,5);
    halo(p,-1,2.871f*r,.513f,r*.327f);
}
inline void snowAndAsh(const Duo& d){
    float t=film.anim,b=d.b;
    if(b<65.f||b>81.4f)return;
    for(auto& f:flights){
        if(f.start<66.4||f.start>76.6)continue;
        bool cool=f.side<0;
        float age=t-music.sec(f.finish);
        float q=f.frac(b);
        if(q<-.317||q>2.36)continue;
        int n=roundf(f.start-(cool?66.5f:74.5f));
        float size=(.183f+.031f*n)*f.power;
        if(q<1.113){
            float k=sat(q);
            V pin=d.point(f.from);
            V at=q<0?pin:f.at(k);
            V dir=f.tangent(k);
            Ax a=facing(dir).roll(t*8.71f);
            float r=size*band(-.233f,.082f,.974f,1.113f,q);
            if(cool){
                float opening=.216f+.71f*ss(.41f,.911f,k)+.214f*ss(.28f,0,k);
                iceBud(at,a,r*1.21f,opening,t,f.seed);
            }else{
                slag(Frame(at,a),V{1,.869f,1.113f}*r,1.051f,f.seed,7);
                for(int i=0;i<8;i++){
                    V orb=crossSect(a,i/8.f+.197f*k);
                    V o=at+orb*r*(1.104f+.293f*wave(i+t))-
                        dir*r*(.57f+.71f*wave(i*.13f));
                    slag(Frame(o,a.roll(i*1.44f)),r*V{.226f,.314f,.217f},.823f,f.seed*3+i,4);
                }
                halo(at,1,2.741f*r,.67f);
            }
            look.light(at,hue(f.side),r*5.73f,.83f);
            for(int i=0;i<5;i++){
                float offset=i/5.f;
                auto path=[&](float v){
                    float m=max(.0f,k-v*.57f);
                    V start=f.at(m);
                    V h=unit(f.tangent(m));
                    V section=crossSect(facing(h),offset+.461f*v+1.63f*t);
                    return start+section*r*(.43f+.684f*arc(v));
                };
                if(k>.066f&&r>.008f)quill(path,r*(i==0?.158f:.051f),f.side,1.349f,23);
            }
        }
        if(age<0||age>1.13f)continue;
        if(cool){
            for(int i=0;i<53;i++){
                Rand rd(f.seed*139+i*63);float v=age/rd.range(.33f,.743f);
                if(v>1)continue;
                V ray=unit(rd.box()+V{.327f,.19f,0})*rd.range(.357f,1.933f);
                V p=f.end+ray*sqrtf(v)-1.269f*Y*v*v;
                if(cam.dist(p)<.141f)continue;
                Ax a=basis(rd.f()*TAU+t*8.3f,v*rd.range(3,14),rd.sym()*v*12);
                float w=.077f*rd.range(.413f,1.15f)*ss(1,.39f,v)*ss(.0f,.036f,v);
                blossom(Frame(p,a),w,rd.f()<.33f?V{1.23,.446,.63}:light(-1),rgb(0x284189),i%3==0);
            }
        }else{
            clasts(f.end,{-1.31f,.67f,.34f},age,.866f,f.seed,.871f,35);
            scald(f.end,unit({.27,.57,-.11}),{.441,.187,.211},.71f,age,.57f,.516f,f.seed,26);
        }
    }
}
}
