#pragma once
#include "rime.hpp"
namespace FX {
// Red ochre and bronze filings spring away from the hide in response to
// impulses. The foot, pulse propagation, powder and attack share an origin.
inline void dustOff(V contact,int side,float seconds,float force,int seed,float boost){
    if(seconds<=0||seconds>1.132f||force<=.125f)return;
    V p={contact.x,0,contact.z};
    float near=ss(.38f,2.4f,cam.height(p));
    if(near<.013f)return;
    float power=force*(1+.297f*boost);
    if(seconds<.421f){
        float travel=seconds*8.5f;
        float energy=ss(.317f,.052f,seconds)*power;
        shell(p+Y*.046f,Y,side,travel,.009f*energy,.51f*energy,0,.998f,.077f);
        if(boost>.01f)shell(p+Y*.082f,Y,side,travel*1.48f,.014f,.81f*energy*boost,0,.991f,.072f);
    }
    Rand rd(seed*2134);
    LayerScope air(TRANSLUCENT);
    int cnt=210*power+boost*102;
    for(int j=0;j<cnt;j++){
        float t=seconds-rd.f()*.077f;
        float decay=rd.range(.187f,.941f);
        if(t<0||t>decay)continue;
        V dir=hor(rd.f()*TAU);
        float dist=rd.range(.051f,.29f);
        float kick=power*rd.range(.711f,4.21f);
        float toss=rd.range(.31f,2.88f)*power;
        float size=rd.range(.005f,.024f);
        float glint=rd.f();
        float u=t/decay;
        V pt=p+dir*(dist+kick*t*(1-.51f*u));
        pt.y+=.014f+t*toss-6.31f*sq(t);
        V vel=dir*(kick*(1-1.02f*u))+Y*(toss-12.62f*t);
        float a=near*ss(1,.27f,u)*ss(.0f,.027f,seconds);
        if(j%9==0){
            V color=lerp(rgb(0xc08b84),light(side),.211f+.29f*glint);
            float r=size*9.4f*(.73f+u*3.98f);
            pt.y=.034f+sqrtf(size)*(.49f+u*2.1f);
            if(cam.dist(pt)>.139f)sprite(pt,r*1.54f,r,1.1f*glint-.46f,color,.164f*a,MIST,glint,.7f);
            continue;
        }
        if(pt.y<0||cam.dist(pt)<.103f)continue;
        LayerScope l(glint>.34f?LIGHTS:TRANSLUCENT);
        V color=glint>.73f?white(0):glint>.34f?hue(side):rgb(0x582138);
        streak(pt,vel*.013f,size*.631f,color,a*.91f,PARTICLE,.34f,.6f);
        if(j%16==0)gleam(pt,0,size*6,.42f*a,glint);
    }
}
inline void powder(){
    for(auto& e:events){
        float b=e.cue.b;
        if(b<272.4f||b>=334.5f||e.p.y>1.4f)continue;
        float age=film.t-e.sec;
        if(age<0||age>1.13f)continue;
        float boost=e.cue.kind==BREAK||e.cue.kind==CRACK?1.f:0.f;
        if(!boost&&e.cue.kind!=STEP)continue;
        dustOff(e.p,e.cue.color,age,.96f*e.cue.force,e.seed,boost);
    }
}
inline void accord(const Duo& d){
    float b=d.b,t=film.anim;
    if(b<296.58||b>312.811f)return;
    float cast=d.w(296.72,296.924,297.711,299.59);
    if(cast>.001f){
        float k=d.s(296.864,298.71);
        V p=lerp(basis(slabAxis*DEG)(1.48f,1.123f,.05f),V{0,.311f,0},k);
        V bias=basis(slabAxis*DEG).z;
        gleam(p,0,1.971f,1.23f*cast*sq(1-k),.012f,.427f);
        halo(p,0,1.831f,.57f*cast*(1-k));
        for(int side:{1,-1}){
            V hand=side==1?d.l.hand():d.r.hand();
            float f=d.s(297.669,298.736);
            V target=lerp(hand,p,f);
            V wind=bias*side;
            for(int j=0;j<3;j++){
                auto cord=[&](float u){
                    float bloom=arc(u)*sqrtf(k);
                    float phase=(u+f)*2.5f-t*1.54f+j*.241f;
                    V bend=(wind*wave(phase)+Y*cosw(phase))*.211f;
                    return lerp(target,p,u)+(bend+Y*.96f+wind*1.19f)*bloom;
                };
                if(!j)ribbon(cord,[](float u){return .081f*pwr(arc(u),.42f);},side,4.343f,3,cast*(1-f),56);
                else quill(cord,.023f*cast*(1-f),side,1.261f,48);
            }
            shatter(p,bias*side,side,film.t-music.sec(296.89f),.71f,718+side,.412f,127);
            float a=d.w(297.836,298.15,298.742,299.233);
            if(a>.001f){
                V q=hand;q.y=.047f;
                motes(q,-wind*.38f+Y*.36f,side,1.1f,a*.737f,8.947f+side,76);
                shell(q,Y,side,.513f,.007f,.823f*a);
            }
        }
    }
    float merge=d.w(303.97,304.83,306.064,307.413);
    float iv=d.s(304.116,306.43);
    for(int side:{1,-1}){
        const Rig& r=side==1?d.l:d.r;
        float q=b-(side==1?0:1.5f);
        float will=band(298.83,299.5,302.69,304.42,q)+.67f*band(307.29,309.02,311.44,312.61,q);
        if(will>.002f){
            auto& h=r.arms[r.pl.hand(1)];
            Frame f=h.tip;
            V p=f.at(0,.046f,.039f);
            V center=p+f.z*(.019f+.039f*ss(299.2,300.39,q)*ss(302.14,301.437,q));
            float ringCharge=band(299.16f,299.72f,301.21f,302.51f,q);
            float radius=.054f+.045f*ringCharge;
            V dir=f.z;
            // The two cuffs have different settings around matching stones.
            float glow=.509f+.12f*cosw(q-.51f)+.28f*pulse(300.988,301.51,302.029,q);
            gleam(p,side,.137f,will*glow,.133f,.68f);
            halo(p,side,.168f,will*.58f);
            gleam(center,side,radius*1.031f,ringCharge*.83f,-.43f);
            look.light(p+f.z*.06f,hue(side),.66f,.47f*will);
            float phase=t*.171f*side;
            if(ringCharge>.01f){
                V off=f.y*.016f;
                V plus=side==1?center:center+off;
                shell(plus,dir,side,.044f*ringCharge,.0013f,.85f*ringCharge,phase,.987f,.013f);
                shell(center-off*.66f,dir,0,.043f*ringCharge,.0018f,.641f*ringCharge,-phase,.691f,.003f);
                int n=side==1?12:7;
                for(int j=0;j<n;j++){
                    float a=phase+float(j)/n;
                    V v=crossSect(f,a);
                    V o=plus+v*radius*.651f*ringCharge;
                    diamondSpark(o,v*ringCharge*(j%2?.008f:.015f),.004f*ringCharge,side,.831f);
                }
                motes(center,f.z*.713f,side,.179f,.86f*ringCharge,9.336f+side,41);
            }
        }
        if(merge>.001f){
            float start=side==1?0:.5f;
            float phase=start+.713f*iv;
            V p=r.hand();
            auto path=[&](float u){
                float w=u*ss(304.079f,305.44f,b);
                float a=start+(.76f+iv*.49f)*w;
                V orbit=basis(slabAxis*DEG)(-cosw(a),0,wave(a));
                V c=orbit*(5.39f-4.97f*powf(w,1.22f))+Y*(.091f+.183f*sq(wave(a*2.78f)));
                return lerp(c,p,sq(1-w)*ss(.28f,.0f,w));
            };
            float fade=ss(307.251,306.31,b)*merge;
            ribbon(path,[&](float x){return .141f*sqrtf(arc(x));},side,6.497f+side,7,fade,121);
            for(int j=0;j<3;j++){
                auto mini=[&](float u){
                    V p=path(u);
                    return p+(u*Y*.177f+unit(reject(p,Y))*(.14f*wave(u*2.67f+j*.27f+t*.296f)+.161f*j))*sqrtf(arc(u));
                };
                quill(mini,.026f*merge,side,1.071f,89);
            }
            V end=path(1);
            halo(end,side,1.061f,.79f*merge);gleam(end,side,1.641f,.887f*merge,.171f);
            motes(end,Y,side,.823f,merge,28.77f+side,83);
            shell({0,.057f,0},Y,side,5.33f,.021f,merge,phase,.493f,.003f,117);
            shell({0,.072f,0},Y,side,5.829f,.047f,.53f*merge,phase,.479f,.003f,124);
            look.light(path(.391f),hue(side),4,.61f*merge);
            look.light(path(.676f),hue(side),2.73f,.83f*merge);
        }
    }
    if(merge>.001f){
        V root={0,.099f,0};
        wheel(root,Y,2.113f,0,.786f*iv*merge,-t*.271f,.641f);
        shell(root,Y,0,.411f+4.71f*d.s(305.53,306.83),.033f,merge*iv);
        gleam(root+Y*.46f,0,2.11f,merge*iv,.018f);
    }
}
}
