#pragma once
#include "burst.hpp"
namespace FX {
inline void opening(const Duo& d){
    float t=film.anim,b=d.b;
    if(b>46.6f)return;
    float first=d.s(-.5,-.04);
    look.fade=lerp(.077f,1.f,first);
    if(b<1.93f){
        float k=d.h(-.21,.01,1.88);
        look.flare+=.45f*k;
        look.radial+=.018f*k;
        look.exposure+=.13f*k;
    }
    if(b<6.5f){
        bool ice=b>=4;
        const Rig& r=ice?d.r:d.l;
        float rise=ice?d.h(4.65,5.37,6.41):d.h(2.12,2.87,3.79);
        V iris=r.head.at(ice?.055f:-.055f,-.014f,.129f);
        if(rise>.02f){
            gleam(iris,ice?-1:1,.178f,rise*.64f,ice?.13f:-.13f,.34f);
            look.flare+=.61f*rise;
            look.light(r.head.at(.03f,.006f,.16f),hue(ice?-1:1),.19f,.32f*rise);
        }
    }
    if(b>27.9f&&b<34.94f){
        float age=t-music.sec(28.5f);
        // The rain lands on the same tiles the two runners leave.
        V center={0,.004f,.108f};
        crown(center,age-.049f,2.17f,-1,487,zero,1,true);
        float life=band(.0f,.087f,.314f,.89f,age);
        if(life>.004f){
            look.light(center+V{-.877f,.612f,.47f},hue(1),2.147f,life*1.23f);
            look.light(center+V{.811f,.611f,-.117f},hue(-1),2.311f,life*.892f);
            // Bounce from the white spray grazes the characters as they
            // recoil. An afterglow of the original cast travels with them.
            for(int side:{-1,1}){
                const Rig& body=side>0?d.l:d.r;
                V bounce=body.core()+X*(1.34f*side)+V{0,.311f,.287f};
                look.light(bounce,V{.52f,.819f,1.077f},2.117f,.83f*life);
                look.light(body.hand()+V{-.067f*side,.31f,.31f},light(side),1.143f,.473f*life);
            }
        }
    }
    if(b>29.946f&&b<32.81f){
        float age=t-music.sec(29.953f);
        for(int side:{-1,1}){
            float heel=-side*(8.74f+.639f*(1-sq(1-d.u(29.953,30.878))));
            if(age<.84f){
                V trail={heel,.011f,-.36f};
                for(int i=0;i<106;i++){
                    Rand rd(1863+i*91);
                    float a=age-rd.range(.0f,.547f);
                    if(a<0)continue;
                    V v={-side*rd.range(.41f,1.58f),rd.range(.17f,1.87f),rd.sym()*1.131f};
                    sprayDot(trail+V{.073f*rd.sym(),0,.074f*rd.sym()},v,a,rd.range(.003f,.018f),9.81f,.6f,i);
                }
            }
            V point=V{side*-8.154f,.008f,.207f};
            crown(point,t-music.sec(30.691),.313f,-1,396+side,{-side*.47f,.11f,.281f},.71f);
        }
    }
    if(b>=32.54f&&b<45.44f){
        float dash=d.w(32.6,34.5,39.6,42.3);
        float rush=d.w(38,39.9,44.68,45.35f);
        look.lines=max(look.lines,.4f*dash+.53f*rush);
        for(int side:{-1,1}){
            const Rig& r=side==1?d.l:d.r;
            V p=r.core();
            V lower=p-Y*.22f;
            // Force lines on the outside shoulder. The film cuts inside
            // the arc to the eyes while the charging gesture continues.
            float final=d.w(38.15,39.73,43.77,44.75)*d.s(41.09,40.81);
            Rand rd(163+side);
            for(int j=0;j<6;j++){
                V offset=rd.box()*.338f;
                V a=lower+offset-r.base.z*.19f;
                V c=a-r.base.z*rd.range(1.17f,2.56f)+Y*.11f;
                float shift=rd.f();
                auto path=[&](float u){
                    return lerp(a,c,u)+Y*(u*.082f*wave(u*1.08f-t*2.2f+shift));
                };
                float w=rd.range(.0031f,.016f)*dash;
                if(j%2==0)quill(path,w,side);
                else ray(a,c,w*1.92f,light(side),.67f*dash);
            }
            if(final>.012f)wreath(p,r.base.z,.928f,.097f,side,side*.42f,.59f*side,1.23f,-1.92f,final,4);
            motes(p,-r.base.z*1.55f,side,.883f,.99f*dash,2.35f*side,79);
            if(b>41&&b<44.13f){
                float a=side==1?d.h(42.57,43.09,43.94):d.h(41.02,41.84,42.51);
                gleam(r.head.at(side==1?-.054f:.054f,-.014f,.132f),side,.272f,a*.52f,side*.27f,.34f);
            }
        }
    }
}
}
