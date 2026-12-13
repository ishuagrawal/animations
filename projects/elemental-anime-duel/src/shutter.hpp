#pragma once
#include "audit.hpp"
#include "burst.hpp"
namespace Score {
// Use the same projected joints, lens and camera recoil as the finished
// shot. The camera sees a different speed from the world-space rig.
struct ShutterProbe {
    Lens lens;
    struct Sample{V at;float weight;};
    array<Sample,34> points;
    int n=0,cut=0,set=0;
    ShutterProbe(float t,float ratio){
        film.set(t,ratio);
        auto d=sample(t);
        camera(d);FX::followImpact(d);
        lens=cam;cut=film.id;set=d.realm;
        auto watch=[&](V pos,float weight){points.at(n++)={cam.project(pos),weight};};
        for(auto r:{&d.l,&d.r}){
            watch(r->eyes(),1.24f);watch(r->head.at(.094f,0,.02f),1.f);
            watch(r->head.at(-.094f,0,.02f),1.f);watch(r->core(),1.06f);watch(r->waist.o,.88f);
            for(int i:{0,1}){
                watch(r->arms[i].a,.76f);watch(r->arms[i].b,.78f);
                watch(r->fists[i],1.f);watch(r->legs[i].b,.71f);
                watch(r->legs[i].c,.72f);watch(r->toes[i],.86f);
            }
        }
    }
    float sweep(const ShutterProbe& other)const{
        // Screen distance in picture widths. Ignore off-camera activity
        // and let the background trail farther than the leading pose.
        if(cut!=other.cut||set!=other.set)return 1.f;
        float major=0,second=0;
        auto add=[&](V a,V b,float w){
            if(min(a.z,b.z)<.055f)return;
            V m=(a+b)*.5f;
            float visibility=ss(.725f,.46f,fabsf(m.x-.5f))*ss(.81f,.5f,fabsf(m.y-.5f));
            float speed=std::hypot(a.x-b.x,(a.y-b.y)/lens.aspect)*w*visibility;
            if(speed>major){second=major;major=speed;}
            else second=max(second,speed);
        };
        for(int i=0;i<n;++i)add(points[i].at,other.points[i].at,points[i].weight);
        for(float u:{.13f,.87f})for(float v:{.16f,.84f}){
            V p=lens.unproject(u,v,1.56f*len(lens.eye-lens.aim));
            add(lens.project(p),other.lens.project(p),.413f);
        }
        return .74f*major+.26f*second;
    }
};
struct Exposure {
    float time,start,end,width,travel=0;
    int samples;
    bool adaptive;
    Exposure(float t,float ratio,float span,int n,bool responsive):
        time(t),start(-1e5f),end(1e5f),width(span),samples(n),adaptive(responsive&&n>1){
        if(film.test||samples<2)return;
        auto limits=edit(t,ratio);
        start=min(t,limits.first+.00004f);
        end=max(t,limits.second-.00004f);
        if(!adaptive||width<=0)return;
        float a=max(start,time-.5f*width),b=min(end,time+.5f*width);
        if(b<=a)return;
        ShutterProbe mid(t,ratio),before(a,ratio),after(b,ratio);
        if(mid.set!=before.set||mid.cut!=before.cut)start=a=time;
        if(mid.set!=after.set||mid.cut!=after.cut)end=b=time;
        if(b<=a){width=0;return;}
        travel=((a<t?before.sweep(mid):0)+(b>t?mid.sweep(after):0))*width/(b-a);
        // Soft cap on blur. Preserve the original center of every shot,
        // including shots that freeze for just one or two frames.
        constexpr float streak=.0081f;
        float q=travel/streak;
        width*=max(.045f,1.f/cbrtf(1.f+q*q*q));
        // The lens rides just behind the centre of a free water cast.
        // The two runners are relatively still on screen. Spray passing
        // the lens moves much faster, calling for a short exposure.
        float beat=music.beat(t);
        if(beat>=22.83f&&beat<24.f)width=min(width,.001537f);
    }
    float at(int k)const{
        float u=(k+.5f)*2/samples-1.f;
        if(adaptive)u*=.817f+.183f*u*u;
        return clamp(time+width*.5f*u,start,end);
    }
    void subpixel(int k,int sw,int sh)const{
        if(!adaptive)return;
        // Symmetric subpixel pairs keep the lens center invariant. This
        // distribution covers a single supersample cell, even on a hold.
        float v=k+.5f-.5f*samples;
        float dx=fract(.5f+v*.754877666f)-.5f;
        float dy=fract(.5f+v*.569840296f)-.5f;
        cam.offsetX+=2*dx/sw;
        cam.offsetY+=2*dy/sh;
    }
};
}
