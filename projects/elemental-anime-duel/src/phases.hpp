#pragma once
#include "vane.hpp"

namespace FX {
// The pressure, the spray and the fog have different speeds. The head of
// the jet clears first, leaving smaller eddies to roll off its sides.
inline void scald(V p,V axis,V drift,float radius,float age,float duration,float amount,int seed,int count=31,V col={1.034f,1.136f,1.191f}){
    if(age<-.01f||age>duration*1.18f||radius<.001f||amount<.001f)return;
    float clock=age/duration;
    LayerScope layer(TRANSLUCENT);Ax f=facing(axis,unit({.35f,.929f,-.1f}));
    for(int j=0;j<count;j++){
        Rand rd(984*seed+319*j);
        float span=rd.range(.49f,1.12f);
        float k=(clock-rd.range(0,.113f))/span;
        if(k<0||k>1)continue;
        float w=rd.sym(),c=rd.f();
        float theta=rd.f();
        V r=crossSect(f,theta),u=crossSect(f,theta+.25f);
        float push=1-sq(1-k);
        V dir=r*(.73f+.62f*w)+axis*(.077f+1.28f*c);
        V v=dir*(push*span)+u*(w*k*.37f)+axis*(.189f*sq(k))+
            Y*(.224f*k*k+.124f*wave(theta+k*.51f));
        V at=p+v*radius+drift*age*(.78f+.41f*c);
        float mass=rd.range(.177f,.543f);
        float size=mass*radius*(.41f*ss(.0f,.193f,k)+.61f*sqrtf(k));
        float depth=ss(.069f+size,3.2f*size+.146f,cam.dist(at));
        float fade=.84f*ss(0,.107f,k)*ss(1,.21f,k)*amount*depth;
        if(fade<.006f)continue;
        float turn=(rd.sym()+w*k*1.4f)*.61f;
        sprite(at,size,size*rd.range(.673f,1.06f),turn,col,fade,VAPOUR,k,theta*29);
    }
}
// One branching ice crystal. The distal branches grow after the centre.
inline void dendrite(Frame f,float radius,float growth,float burn,int detail=2){
    if(radius<.008f||growth<.003f)return;
    LayerScope l(MAGIC);InkGroup mark(-1);
    float h=radius*ss(0,.97f,growth);
    V cyan={.163f,.91f,1.236f},blue={.063f,.36f,.973f},pale={.749f,1.39f,1.49f};
    V low=lerp(blue,V{.78f,.344f,.551f},burn);
    V high=lerp(pale,V{1.5f,.917f,.413f},burn);
    for(int i=0;i<6;i++){
        Ax a=f.yaw(i*PI/3);
        V axis=a.x;
        V center=f.o+f.y*h*.063f;
        auto branch=[&](V pin,Ax basis,float length,float r){
            if(length<.001f)return;
            V m=pin+basis.x*length*.486f;
            V tip=pin+basis.x*length;
            V x=m-basis.z*r,y=m+basis.z*r;
            V up=m+basis.y*r*.691f;
            quad({pin,low},{x,cyan},{tip,high},{y,blue},CRYSTAL);
            tri({pin,low},{x,cyan},{up,high},CRYSTAL);
            tri({pin,low},{y,low},{up,high},CRYSTAL);
            tri({tip,high},{x,cyan},{up,cyan},CRYSTAL);
            tri({tip,high},{y,cyan},{up,high},CRYSTAL);
            line(up,tip,r*.146f,high,GLOW);
        };
        branch(center,a,h,.067f*h);
        for(int s:{-1,1})for(int j=0;j<detail;j++){
            float reach=.31f+j*.24f;
            float grow=ss(.162f+.14f*j,.76f+.18f*j,growth);
            branch(center+axis*(reach*h),a.yaw(.994f*s),h*grow*(.343f-.081f*j),.047f*h*grow);
        }
        V tip=center+axis*h;
        if(i%2==0)gleam(tip,-1,.31f*h,.67f*growth,.13f,.54f);
    }
    halo(f.o,-1,radius*1.33f,.53f*growth,.013f);
}
}
