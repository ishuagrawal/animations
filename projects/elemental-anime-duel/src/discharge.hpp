#pragma once
#include "crystal.hpp"
namespace FX {
// A stepped leader and its return stroke. Each half-interval is perturbed
// perpendicular to the current axis. New fine forks can flash without
// moving the trunk where it enters the hand.
inline void discharge(V a,V b,float w,float amplitude,int seed,float t,int forks,float gain,int side=-1){
    float length=len(b-a);
    if(length<.008f||gain<.013f||w<.00017f)return;
    float clock=t*10.6f;
    int tick=int(clock);
    float sub=ss(.657f,.987f,fract(clock));
    float energy=gain*(.821f+.22f*ss(.74f,.14f,fract(clock)));
    auto point=[&](int index,int frame){
        Rand rd(seed*1247+index*137+frame*4491);
        return rd.box();
    };
    constexpr int count=32;
    V paths[count+1];paths[0]=a;paths[count]=b;
    for(int step=count;step>1;step/=2){
        float j=float(step)/count;
        float q=amplitude*pwr(j,.718f);
        for(int m=0;m<count;m+=step){
            int v=m+step/2;
            V p=(paths[m]+paths[m+step])*.5f;
            V drift=lerp(point(v,tick),point(v,tick+1),sub);
            V axis=unit(paths[m]-paths[m+step]);
            paths[v]=p+(drift-axis*(dot(axis,drift)*.916f))*q;
        }
    }
    InkGroup skip(-1);
    V cold={.116f,.431f,1.31f},rim=side<0?cold:hue(1);
    for(int j=0;j<3;j++){
        LayerScope layer(j==0?MAGIC:LIGHTS);
        V color=j==0?V{1.631f,1.87f,1.931f}:j==1?light(side):rim;
        brush(count,j==0?PLAIN:WIND,[&](float u){
            int ix=clamp(int(u*count+.5f),0,count);
            V p=paths[ix];
            float radius=w*(.37f+.644f*ss(1,.23,u))*(.93f+.46f*hashf(seed+ix*73));
            float depth=cam.dist(p);
            radius=min(radius,.0051f*max(.02f,cam.height(p)));
            float flare=j==0?.756f:j==1?3.717f:13.4f;
            float alpha=energy*ss(.079f,.36f,depth);
            if(j)p+=unit(cam.eye-p)*radius*.43f;
            return Knot{p,radius*flare*alpha,color,alpha*(j==1?.81f:.313f)};
        });
    }
    Ax frame=facing(b-a);
    for(int n=0;n<forks;n++){
        Rand rd(seed*103+n*84+tick*101);
        int i=3+rd.pick(24);
        V root=paths[i];
        float extent=rd.range(.11f,.387f);
        V dir=frame.z*length*extent+crossSect(frame,rd.f())*(rd.range(.29f,1.2f)*amplitude);
        float remain=ss(.977f,.64f,fract(clock));
        discharge(root,root+dir,w*.44f,amplitude*.371f,seed+n+31,t,0,gain*remain,side);
    }
}
}
