#pragma once
#include "flood.hpp"
namespace FX {
struct Koi {
    Frame f;
    float length;
    float phase;
    V body,deep,red,gold,white;
    bool detailed;
    float bend(float u)const{
        return wave(phase-u*.847f)*.24f*u*u+.053f*u*wave(phase-u*.62f);
    }
    V p(float u,float dx=0,float dy=0,float dz=0)const{
        float s=sin(PI*sat(u));

        return f.at(V{bend(u)+dx,.036f*s+.023f*wave(phase*.59f-u*.54f)*u+dy,-u+dz}*length);
    }
    float width(float u)const{
        return (pwr(arc(u),.51f)*(.167f-.121f*u)+.027f*(1-sq(u))+.047f*ss(.81,1,u));
    }
    V skin(float t,float u,float grow=1)const{
        float w=width(u)*grow;
        return p(u,cosw(t)*w,wave(t)*w*(1.07f+.37f*ss(.07,.31,u)),0);
    }
    void sail(int side,int type){
        float s=float(side);
        auto at=[&](float u,float v){
            float w=sqrtf(arc(v));
            float ph=wave(phase+.31f*u-.61f*v);
            if(type==1){ // divided tail
                float x=.962f+v*(.163f+.167f*u)+w*(.027f+.053f*wave(.46f+u*.93f));
                float h=s*(.024f+.159f*v+.067f*arc(v)+(.193f*w+.062f)*(u-.5f)*(.58f+.59f*v));
                return p(x,.017f*ph+.077f*ph*w,h);
            }
            if(type==2){ // dorsal
                float x=.261f+.49f*v+.173f*u;
                return p(x,.034f*u*ph,width(x)*1.16f+.108f*u*w*(1.54f-v));
            }
            bool front=type==0;
            float x=(front?.306f:.665f)+v*(front?.287f:.187f)+.083f*u*w;
            float reach=ss(-.24f,.95f,v);
            float spread=(.213f+.103f*wave(phase*.639f+u*.16f-.21f*v))*reach;
            float h=(front?.227f:.11f)*(.29f-u)*w-.092f*reach+.091f*ph*reach;
            return p(x,s*(width(x)*.857f+spread*(front?1.f:.52f)+.036f*arc(v)*u),h);
        };
        V tip=type==2?gold:type==1?red:white;
        grid(detailed?15:5,detailed?24:9,PLAIN,[&](float u,float v){
            float vein=ss(.78,.99,cosw(u*6))*arc(v);
            V base=lerp(deep,body,ss(.07f,.73f,u));
            V c=lerp(base,tip,ss(.31f,.96f,v));
            c=lerp(c,white,.39f*vein+.29f*ss(.82,1.,u));
            return Pt{at(u,v),c};
        });
        if(!detailed)return;
        for(int i=0;i<7;i++){
            float u=i/6.f;
            float w=length*(i==0||i==6?.0057f:.0028f);
            V c=i==0?gold:i==6?white:body*1.32f;
            brush(24,PLAIN,[&](float v){V q=at(u,v);return Knot{q+unit(cam.eye-q)*.0027f*length,w*(.13f+sqrtf(1-v)),c};});
        }
    }
    void draw(){
        LayerScope l(MAGIC);InkGroup id(-1);
        if(length<.007f)return;
        // A travelling bending wave passes from the gills to the tail.
        grid(detailed?39:14,detailed?51:16,SCALE,[&](float u,float v){
            V c=lerp(white,body,ss(-.87,.29,wave(u)));
            c=lerp(c,deep,.72f*ss(.0f,.91f,wave(u)));
            if(v<.29f)c=lerp(c,white,.26f);
            return Pt{skin(u,v),c,1,phase,detailed?1.f:0.f};
        },true);
        sail(1,2);
        for(int s:{-1,1}){
            sail(s,0);sail(s,1);
            if(detailed)sail(s,3);
            V o=p(.111f,.099f*s,.023f);
            Ax a=f.roll(-s*.17f);
            ell(o,V{.018f,.041f,.048f}*length,deep,PLAIN,a,13,7);
            V axis=unit(f(s,.2f,.39f));
            V pupil=o+axis*.017f*length;
            ball(pupil,.024f*length,gold,GLOW,10);
            ball(pupil+axis*.011f*length,.0167f*length,rgb(0x05072b),PLAIN,9);
            if(detailed){
                V spark=pupil+axis*.025f*length+f.y*.009f*length;
                ball(spark,.0079f*length,white*1.54f,GLOW,7);
                gleam(spark,-1,.104f*length,.44f);
                brush(21,PLAIN,[&](float u){
                    float k=s==1?-.183f+.388f*u:.687f-.379f*u;
                    V a=skin(k,.195f+.079f*sqrtf(arc(u)),1.011f);
                    return Knot{a,.013f*length*sqrtf(arc(u)),gold};
                });
                // Barbels and the animated soft rays of the caudal fin.
                for(int j=0;j<2;j++){
                    auto whisker=[&](float v){
                        float x=s*(.031f+.287f*v+.089f*wave(.62f*v-phase*.56f)*v);
                        return p(.019f+v*v*(.704f-j*.29f),x,-.017f+(j?.131f:-.257f)*v+.091f*v*wave(v-phase*.84f),.137f*v);
                    };
                    quill(whisker,length*(j?.006f:.009f),-1,.98f,26);
                }
            }
        }
        ell(p(.007f,0,-.016f),V{.041f,.026f,.026f}*length,deep,PLAIN,f);
        if(detailed){
            for(int j=0;j<9;j++){
                V o=skin(.25f,.132f+.068f*j,1.137f);
                float r=(j%3?.0073f:.0127f)*length;
                ball(o,r,white*1.4f,PLAIN,7);
            }
            halo(p(.44f),-1,.58f*length,.19f,.141f*length);
            look.light(p(.25f),body,1.76f*length,.529f);
        }
    }
};
inline Koi carp(Frame f,float size,float phase,bool detail=true,bool warm=false){
    V c=warm?V{1.343f,.31f,.119f}:V{.103f,.691f,.98f};
    V depth=warm?V{.494f,.057f,.143f}:V{.021f,.065f,.318f};
    return {f,size,phase,c,depth,warm?V{.97f,.38f,.55f}:V{.495f,.502f,1.23f},V{1.42f,.77f,.21f},V{.766f,.94f,1.01f},detail};
}
inline void lanternRun(const Flight& flight,float b){
    float u=flight.frac(b);
    if(u<0||u>1.31f)return;
    float strength=ss(-.031f,.307f,u)*ss(1.081f,.971f,u);
    float k=ss(0,.26,u)*ss(1.28f,.88f,u);
    float q=sat(u);
    float t=film.anim;
    V p=flight.at(q),front=flight.tangent(q);
    Frame a=Frame(p,facing(front).roll(.41f*wave(.573f*t)+.38f*(q-.52f)));
    float size=flight.power;
    float phase=t*2.89f+flight.seed*.791f;
    Koi fish=carp(a,size*strength,phase);
    fish.draw();
    auto path=[&](float v){
        float x=lerp(q,max(0.f,u-.49f),v);
        V dir=flight.tangent(x);
        float s=wave(.647f*phase-v*1.41f);
        return flight.at(x)-dir*size*strength*(.879f-.315f*v)+a.x*(.22f*s*size);
    };
    if(k>.01f){
        ribbon(path,[&](float x){return .089f*size*sqrtf(arc(x))*(1-.38f*x);},-1,flight.seed*.297f,4,k);
        for(int j:{-1,1}){
            quill([&](float v){return path(v)+a(j*.19f*wave(v*2+phase*.3f),j*(.19f+.08f*v),0)*size;},size*.014f*k,-1,1.04f);
        }
        motes(path(.1f),-front,-1,size*.91f,k,flight.seed*.381f,104);
    }
}
}
