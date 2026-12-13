#pragma once
#include "filigree.hpp"

namespace FX::Almanac {
// Pressure at the locked wrists, then a pair of skids around the dial.
// All debris is emitted from a point in dial coordinates at an earlier
// sample and integrated forward. None follows the feet after emission.
struct Recoil {
    const Duo& d;
    float b,t;
    Frame floor;
    Recoil(const Duo& d):d(d),b(d.b),t(d.sec),floor(calendar(b)){}
    void transfer(){
        if(b>460.126f)return;
        float load=d.w(455.021,457.846,458.997,459.341);
        V joint=d.point(MEET);
        for(int s:{-1,1}){
            const Rig& r=s==1?d.l:d.r;
            const Link& arm=r.arms[r.pl.lead];
            float shine=s==1?d.h(455.614,456.137,456.573):d.h(454.386,455.031,455.49);
            if(shine>.001f){
                V iris=r.head.at(-s*.053f,-.013f,.116f);
                V glint=iris+r.head.z*.008f;
                gleam(glint,s,.0161f,shine*.667f,.641f,.431f);
                halo(iris,s,.059f,.263f*shine,.016f);
                look.light(iris+r.head.z*.14f,hue(s),.371f,.327f*shine);
            }
            if(load<.004f)continue;
            auto angle=arm.lower;
            float q=d.u(455.1,457.956);
            float twist=(s==1?1:-1)*(.314f*t+q*.319f);
            for(int j=0;j<5;j++){
                float v=j*.2f;
                auto filament=[&](float u){
                    float h=lerp(.111f+q*.241f,.417f+q*.583f,u);
                    float turn=twist+v+h*.591f+.03f*wave(t*2.411f+u*1.641f+j*.673f);
                    V centre=lerp(arm.b,joint,h);
                    V tangent=angle(hor(TAU*turn));
                    float w=.086f+h*.008f+.023f*wave(v+t*.57f)*arc(u);
                    return centre+tangent*w;
                };
                float wavelet=ss(.071f,.883f,q)*(.631f+.31f*wave(v+t*.93f));
                if(j%2)ribbon(filament,[&](float u){return .026f*pwr(arc(u),.571f);},s,41.3f+j,2,wavelet*load,21);
                quill(filament,.0037f*load,s,1.01f,31);
                gleam(filament(.86f),s,.053f,load*.49f,.27f,.391f);
            }
            look.light(arm.c+arm.lower.z*.041f,hue(s),.77f,.734f*load);
            V body=r.hand(0);
            if(b>457.97f)motes(body,r.base.z*.39f, s,.264f,.76f*load,437+s,46);
        }
        if(b>=457.72f&&b<=459.169f){
            float seal=d.w(457.72,458.874,459.017,459.17);
            float shove=d.h(458.521,459,459.166);
            float rad=.593f*seal+.511f*shove;
            for(int s:{-1,1}){
                auto spin=[&](float v){
                    float theta=s*.247f+v*.46f+.241f*(b-458);
                    return joint+floor(rad*cosw(theta),rad*wave(theta),s*.19f*(1-v));
                };
                ribbon(spin,[&](float u){return .107f*arc(u);},s,s*.19f+3.57f,4,seal,43);
                quill(spin,.017f*seal,s,1.031f,37);
            }
            halo(joint,1,.591f*rad,.374f*seal);
            gleam(joint,-1,.91f*rad,.487f*seal,.31f,.471f);
        }
    }
    void pressure(){
        if(b<458.71f||b>462.79f)return;
        V origin=calendar(459).at(shunt(459));
        float dt=t-music.sec(459);
        float life=d.w(458.756,458.997,459.43,461.57);
        float jump=d.w(458.79,459.021,459.201,459.741);
        float easeOut=1-sq(1-ramp(458.937,461.79,b));
        float radius=.31f+8.91f*easeOut;
        V axis=unit(floor.x+floor.y*.21f);
        if(life>.0001f){
            for(int s:{-1,1}){
                float width=.017f+.023f*jump;
                V local=origin-axis*s*.079f;
                for(int i=0;i<2;i++){
                    float offset=radius*(.059f+i*.063f);
                    V centre=local+axis*(s*offset);
                    float dist=radius*(1-i*.163f);
                    shell(centre,unit(axis+floor.z*(.093f*i)),s,dist,width*(1-.216f*i),life*(i?.54f:.93f),t*.031f+i*.16f,.879f,.043f,153);
                }
                // An annulus of opposite-coloured fragments shoots up
                // between the players. Vary its azimuth, radius and launch
                // time so the fan loses coherence after the first pulse.
                for(int i=0;i<17;i++){
                    Rand r(i*137+311+s);float q=(i+r.f())/17.f;
                    float phi=q*TAU+.021f*t;
                    float shift=r.range(-.091f,.051f);
                    float a=dt-shift;
                    if(a<0)continue;
                    float front=r.range(.41f,.911f);
                    float rel=ss(.407,.019,a)*ss(.0,.047,a);
                    if(rel<.009f)continue;
                    V radial=unit(floor(-s*r.range(.21f,.84f),.167f+.81f*std::abs(cosf(phi)),sinf(phi)));
                    float accel=r.range(.7f,1.1f);
                    float start=ss(.007f,.197f,a);
                    float end=(1-expf(-a*5.77f))*accel;
                    V drift=Y*r.range(.41f,1.41f);
                    auto plume=[&](float u){
                        float g=lerp(start*.71f,1.f,u);
                        float reach=.071f+g*end*front*4.84f;
                        return origin+radial*reach+drift*(.79f*arc(u)*sq(end)-.41f*sq(end)*u);
                    };
                    float weight=.037f+.061f*r.f();
                    ribbon(plume,[&](float u){return weight*sqrtf(arc(u));},s,5.087f+i*.339f,1,rel,21);
                    if(i%2==0)quill(plume,.024f*rel,s,.814f,17);
                }
            }
            if(easeOut>.036f){
                V base=floor.o+Y*.021f;
                shell(base,Y,1,1.21f*radius,.047f,.791f*life);
                shell(base,Y,-1,1.29f*radius,.069f,.671f*life);
                wreath(base,Y,radius*.917f,.089f,1,.133f,.217f,.471f,.061f,life*.71f,6);
                wreath(base,Y,radius*.917f,.089f,-1,.633f,.217f,.471f,.061f,life,6);
            }
            look.light(origin+Y*.37f,one,6.417f,1.136f*jump);
            gleam(origin,1,radius*.631f+.611f,jump*.98f,.07f,.37f);
            halo(origin,1,radius*.491f+.531f,life*.24f);
        }
        if(dt<0)return;
        for(int i=0;i<11;i++){
            Rand rd(i*137+109);
            float phi=(i+.16f*rd.sym())/11;
            V drift=hor(TAU*phi)*rd.range(1.471f,4.531f)+Y*rd.range(2.1f,6.37f);
            V colour=lerp(V{.361f,.43f,.711f},V{1.047f,.54f,.347f},ss(.73f,-.73f,drift.x));
            float fade=ss(.731f,.149f,dt);
            scald(origin,Y,drift,rd.range(.719f,1.863f),dt-rd.f()*.093f,.619f,
                  .279f*fade,719+i,9,colour);
        }
        for(int i=0;i<439;i++){
            Rand r(i*539+1951);
            int s=r.sym()>0?1:-1;
            float delay=r.range(.003f,.101f);
            float elapsed=dt-delay;
            if(elapsed<0||elapsed>.93f)continue;
            V dir=unit({r.sym()*.577f,r.range(-.371f,1.12f),r.sym()});
            float speed=r.range(4.77f,24.17f);
            float tr=speed*(1-expf(-2.74f*elapsed))/2.74f;
            V p=origin+dir*tr-Y*(6.141f*sq(elapsed));
            if(p.y<floor.o.y&&fabsf(p.z-floor.o.z)<2.43f)continue;
            float size=r.range(.006f,.031f)*ss(.97f,.191f,elapsed);
            float scale=r.range(.094f,.31f)*expf(-2.f*elapsed);
            if(size<.002f)continue;
            if(i%4)diamondSpark(p,dir*scale,size,s,.721f);
            else if(s==1)slag({p,floor.turn(r.dir(),elapsed*17)},V{.91f,.376f,1.51f}*size*2.19f,.73f*life,i*211+791);
            else drop(p,size*1.31f,dir*speed,.611f);
        }
    }
    V scar(float beat,bool ice,int foot){
        Frame lane=racingLane(beat,ice);
        float s=ice?-1.f:1.f;
        V p=planted(beat,ice,foot);
        p.y=.024f;
        return lane.at(p+X*(s*(foot?-.039f:.117f)));
    }
    void skating(){
        if(b<459.219f||b>466.321f)return;
        for(int s:{1,-1}){
            bool ice=s<0;
            Frame lane=racingLane(b,ice);
            auto& actor=ice?d.r:d.l;
            V axis=lane.x*s;
            float active=d.w(459.214,459.707,461.789,463.219);
            float rising=d.w(462.49,463.097,463.369,464.917);
            float life=d.w(459.231,459.581,463.137,466.321);
            // Colour the path with a temperature gradient. Leave a wider
            // area of plume or spray on the outside of the skid.
            for(int i:{0,1}){
                float start=i?460.226f:460.479f;
                V boot=actor.legs[actor.pl.hand(i)].tip.at(.0f,-.073f,.024f);
                float strip=d.w(459.171,459.437,460.71,461.42);
                if(strip>0){
                    auto path=[&](float u){
                        float history=lerp(b,459.062f,u);
                        float lift=arc(ramp(459.117f,i?460.233f:460.469f,history));
                        V p=scar(history,ice,i)+Y*(lift*(i?.49f:.394f)+.14f*sq(u));
                        p+=Y*(.81f*sq(u)*ss(459.71,459.16,history));
                        return lerp(boot,p,ss(.0,.11,u));
                    };
                    ribbon(path,[](float u){return pwr(arc(u),.54f)*(.149f+.07f*u);},s,4.713f+.3f*i,5,strip,51);
                    quill(path,.027f*strip,s,.94f,41);
                }
                if(b>=start){
                    auto onFloor=[&](float u){
                        float at=lerp(start,min(b,462.73f),u);
                        V p=scar(at,ice,i);
                        float q=wave(u*3+.319f*i);
                        return p+lane.z*(.031f*q+.011f*wave(u*21.f));
                    };
                    auto width=[&](float u){
                        return (.057f+.041f*u+.024f*wave(1.719f*u+i))*pwr(arc(u),.29f);
                    };
                    ribbon(onFloor,width,s,13.37f+i,3,life,56);
                    quill([&](float u){return onFloor(u)+Y*.031f;},.011f*life,s,.831f,41);
                    if(active>.031f){
                        float grit=active*ss(start,start+.21f,b);
                        look.light(boot+Y*.076f,hue(s),.964f,.83f*grit);
                        gleam(boot+Y*.023f,s,.341f*grit,.74f*grit,.219f,.419f);
                    }
                }
            }
            if(b>460.19f){
                for(int i=0;i<289;i++){
                    Rand rd(i*193+13997+s);
                    int foot=i%2;
                    float birth=rd.range(foot?460.226f:460.479f,463.097f);
                    float age=(t-music.sec(birth));
                    if(age<0||age>.91f)continue;
                    float force=rd.range(.631f,1.439f);
                    Frame launch=racingLane(birth,ice);
                    V p=scar(birth,ice,foot)+launch.z*(.069f*rd.sym());
                    float speed=rd.range(.347f,4.47f);
                    V v=launch(rd.range(-.41f,1.f)*s,rd.range(.317f,1.19f),rd.sym())*speed*force;
                    float travel=1.381f*(1-expf(-.724f*age));
                    V q=p+v*travel-Y*(6.541f*sq(age));
                    float h=rd.range(.004f,.033f)*force*ss(.917,.23,age);
                    if(h<.001f)continue;
                    if(q.y<p.y){
                        float bounce=max(0.f,age-v.y/6.54f);
                        float y=max(.0f,bounce*(v.y*.347f-6.54f*bounce));
                        q.y=p.y+h+y;
                        q-=reject(v,Y)*bounce*.61f;
                        h*=ss(.261,.03,bounce);
                    }
                    if(i%4==0){
                        if(h>.002f)slag({q,launch.turn(rd.dir(),age*rd.range(3,34))},
                              V{1.14f,.73f,.879f}*h,.83f*ss(.73,.14,age)*s,i*2+57,5);
                    }else if(ice){
                        drop(q,h,v-Y*10*age,.671f);
                    }else{
                        V drift=v-Y*12.1f*age;
                        diamondSpark(q,drift*.016f,.41f*h,s,.864f);
                    }
                }
                for(int j=0;j<8;j++){
                    float at=460.26f+.376f*j;
                    V place=scar(at,ice,j%2);
                    scald(place,axis,Y*.91f+axis*.67f,.68f,t-music.sec(at),.631f,.417f,6173+j+s,17,ice?V{.571f,.791f,1.116f}:V{1.117f,.791f,.449f});
                }
            }
            if(rising>.001f){
                V root=scar(463,ice,0);
                float age=t-music.sec(463);
                scald(root,Y,-axis*2.13f,1.919f,age,.917f,.611f,391+s,48);
                shatter(root,unit(Y*.37f-axis),s,age,.681f,371+s,.821f,197);
                shell(root+Y*.035f,Y,s,.371f+out(age*1.79f)*2.773f,.017f,rising*.831f,.137f);
                gleam(root,s,.671f*rising,.714f*rising,.171f,.411f);
                V boot=actor.foot(0);
                V end=lerp(root,boot,d.s(463.44,464.93));
                if(b>463){
                    auto trail=[&](float u){
                        return lerp(boot,end,u)-Y*(.431f*arc(u))+lane.z*(.13f*arc(u)*wave(1.71f*u+t));
                    };
                    ribbon(trail,[&](float u){return .217f*pwr(arc(u),.49f)*(1+u);},s,3.74f+s,7,rising,39);
                    quill(trail,.043f*rising,s,1.06f,37);
                }
            }
        }
    }
    void leap(){
        if(b<462.69f||b>467.487f)return;
        for(int s:{-1,1}){
            auto& r=s==1?d.l:d.r;
            V hand=r.hand();
            float urge=s==1?d.w(463.087,463.936,466.317,466.964):d.w(464.23,464.946,466.17,466.97);
            if(urge<.001f||cam.dist(hand)<.141f)continue;
            const auto& a=r.arms[r.pl.lead];
            V toward=unit(a.c-a.b);
            V trailing=unit(-s*X-Y*.173f+Z*.09f);
            V wrist=a.tip.o;
            float radius=.131f+.073f*d.h(464.04,465.483,466.771);
            // A short trail runs out of each articulated finger guard. The
            // leading arm changes direction through the turn, the tail lags.
            for(int j=0;j<7;j++){
                V finger=lerp(wrist,hand,(j+1)/8.f);
                V curl=unit(trailing+toward*.371f);
                float q=j/7.f;
                auto path=[&](float u){
                    V p=bez(finger,finger+curl*.37f,hand+trailing*1.31f+toward*.29f,
                          hand+trailing*(1.73f+.49f*wave(q+t*.813f)),u);
                    float theta=.77f*u-q+t*1.617f*s;
                    float span=radius*(.49f+u*2.37f)*(.813f+.27f*wave(theta-u*.13f));
                    return p+crossSect(facing(trailing),theta)*span;
                };
                if(j%2==0)ribbon(path,[&](float u){return .073f*sqrtf(arc(u));},s,q+7.73f,3,urge,33);
                if(s<0&&j%2)discharge(path(.01f),path(.893f),.006f,.231f,379+j,t,2,urge);
                quill(path,.009f*urge,s,1.113f,38);
            }
            look.light(hand,hue(s),1.114f,urge*.921f);
            motes(hand,trailing*.97f,s,.77f,urge*.731f,317.17f+s,63);
        }
    }
    void draw(){
        if(b<454.34f||b>467.57f)return;
        InkGroup g(-1);
        transfer();
        pressure();
        skating();
        leap();
    }
};
}
