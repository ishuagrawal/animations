#pragma once
#include "seam.hpp"
namespace FX::Almanac {
inline void filigree(const Duo& d){
    if(d.b<440.713f||d.b>455.231f)return;
    float b=d.b,t=d.sec-music.sec(441);
    auto f=calendar(b);
    InkGroup group(-1);
    if(b<446.97f){
        float life=d.w(440.713,441.9,445.017,445.411);
        float a=d.h(441.3,442.469,443.179)+d.h(443.34,443.847,444.31);
        V at=d.r.hand()+f(-.047f,.101f+.051f*a,.016f*wave(t*1.7f));
        if(b>443.957)at=f.at(highToss(b));
        if(b>445)at=lerp(at,d.l.hand()+f(.034f,.061f,.0f),d.s(445,445.203));
        float scale=.054f*life*(1+.183f*a);
        float hit=d.h(444.87,445.041,445.429);
        if(life>.001f)pearl(at,scale,t,life,unit(f.y-f.x*d.w(443.716,444.31,444.67,445)),hit);
        if(b>440.981&&b<443.831){
            for(int i=0;i<7;i++){
                Rand r(i*416+4117);
                float ph=r.f()+t*.631f;
                V from=at+f(hor(TAU*ph)*.21f-Y*.083f);
                float k=d.u(440.96+i*.167f,441.614+i*.134f);
                V p=lerp(from,at,k)+f.y*arc(k)*.041f;
                drop(p,r.range(.009f,.019f)*arc(k),unit(at-p)*.451f,.477f);
            }
        }
        if(b>443.97f&&b<445.21f){
            for(int i=0;i<16;i++){
                Rand r(i*217+441);
                float s=b-r.range(.0f,.287f);
                float w=ss(443.957,444.29,s)*d.s(445.219,444.974);
                V p=f.at(highToss(s))+f(r.dir())*r.range(.02f,.058f);
                drop(p,.008f*w,{-1,.19f,.21f},.381f);
            }
        }
        if(b>444.72f){
            V origin=f.at(highToss(445));
            float age=d.sec-music.sec(445);
            float grip=d.w(444.783,445.017,445.313,445.756);
            lamplight(d.l.hand()+f.y*.049f,.131f*grip,t,unit(f.y+f.x*.133f),.88f*grip);
            if(age>0){
                for(int i=0;i<47;i++){
                    Rand r(i*479+3797);
                    float angle=r.f();
                    V v=f(hor(TAU*angle)*r.range(.271f,2.14f)+Y*r.range(.13f,1.93f));
                    sprayDot(origin+v*.017f,v,age,.009f*r.range(.37f,1.37f)*ss(.306,.087,age),9.81f,2.17f,i,.619f);
                }
                scald(origin,f.y,f.x*.361f,.346f,age,.577f,.361f,395,17);
            }
        }
    }
    if(b>445.55f&&b<451.93f){
        for(int i=0;i<4;i++){
            float beat=446+i;
            float age=d.sec-music.sec(beat);
            if(age<-.011f||age>.239f)continue;
            V at=f.at(i==0?V{.021f,1.274f,.261f}:i==1?V{-.119f,1.188f,-.193f}:
                   i==2?V{-.013f,1.241f,-.216f}:V{-.309f,1.127f,.291f});
            V through=f(.47f,1.399f,-.13f);
            float k=band(-.011,.0,.026,.17,age);
            gleam(at+cam.ax.z*.079f,i%2?1:-1,.191f,k*.791f,.173f);
            look.light(at+f.z*.031f,hue(i%2?1:-1),.613f,k*.881f);
            for(int j=0;j<17;j++){
                Rand r(379*i+j*217+731);
                V v=through+f(r.dir())*r.range(.37f,3.17f);
                V p=at+v*age-Y*(age*age*4.936f);
                if(j%2)diamondSpark(p,v*.016f,.0041f,1,.81f*k);
                else drop(p,r.range(.003f,.007f)*k,v,.391f);
            }
        }
    }
    if(b>451.417&&b<453.117){
        float k=d.w(451.417,451.943,452.05,452.821);
        V centre=d.point(MEET);
        for(int s:{-1,1}){
            const Rig& a=s==1?d.l:d.r;
            const auto& h=a.arms[a.pl.lead];
            V start=lerp(h.b,h.c,.411f);
            float along=d.u(451.417,452.413);
            auto curl=[&](float a){
                float u=lerp(max(0.f,along*1.773f-.786f),along,a);
                float angle=.423f+t*1.39f+u*1.31f;
                return lerp(start,centre,u)+h.lower(hor(TAU*angle))*lerp(.083f,.061f,u);
            };
            quill(curl,.0043f*k,s,.917f,34);
            gleam(curl(1),s,.036f*k,.713f*k,.313f);
            look.light(centre-f.x*.147f*s,light(s),.519f,.453f*k);
        }
    }
}
}
