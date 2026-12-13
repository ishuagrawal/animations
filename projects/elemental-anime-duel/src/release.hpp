#pragma once
#include "pivot.hpp"
namespace Score {
constexpr float liftEnd=31.11f;
inline float climb(float b){
    return curve(b,{{335,.0,4.2f},{335.66,3.49,5.93},{337,11.792f,5.831f},
              {338.83,20.431f,3.719f},{340.58,25.67,2.719f},{342.07,29.806f,2.701f},{343,liftEnd,.09f}});
}
inline float reentry(float b){
    return curve(b,{{335,477,5},{335.91,495,38},{337,554,62},{338.56,633.8,34.37},
              {339.96,677.19,27},{341.51,710.14,14.6f},{343,720,4.f}});
}
inline float climbWidth(float b){
    return curve(b,{{335,.828,.42},{335.637,1.391f,1.524f},{336.351,2.704f,1.717f},{337.026,3.22},
               {337.811,2.349f,-1.737f},{338.5,.734f,-.09f},{338.911,.612f},
               {339.337,.804f},{339.824,.593f},{340.432,.639f},{341,.62},{341.329,.847f,.712f},
               {341.817,.612f},{342.446,1.74f,2.686f},{343,3.377f,2.57f}});
}
inline V rider(bool ice,float b){
    float s=ice?-1.f:1.f;
    float gap=climbWidth(b);
    float separation=curve(b,{{335,0},{335.8,.19},{336.92,.821f},{337.527,.014f,-1.331f},
       {338.049,-.373f},{338.5,-.11f},{339,.227f},{339.513,-.137f},{340.173,.073f},
       {340.673,.153f},{341,-.11f},{341.87,.0f},{342.29,.209f},{343,.339f}});
    float z=.09f*ss(338.607f,337.209f,b)+.121f*wave(b*.641f)*band(335.18f,336,341.2f,341.93f,b);
    return V{-gap*s,.242f+climb(b)+s*separation,z*s};
}
inline Pose openFan(bool ice){
    using namespace Move;
    Pose p=wide(ice);
    p.chest={-32,-21,8};p.hips={-17,-6,-5};p.head={-19,6,3};
    p.arm[1].reach={.46f,.329f,.146f};p.arm[0].reach={-.314f,.391f,-.239f};
    p.arm[0].charge=p.arm[1].charge=.783f;
    p.leg[1].goal={.32f,.52f,.279f};p.leg[0].goal={-.069f,.079f,-.321f};
    return p;
}
inline Pose joinUp(bool ice){
    Pose p=Move::airborne(armLock(ice),Move::hover(ice,1));
    p.chest={14,-21,8};p.arm[1].grip=.109f;
    p.arm[1].charge=.757f;p.arm[0].charge=.613f;
    p.arm[0].reach={-.284f,-.121f,-.471f};
    p.wind=1.34f;return p;
}
inline void released(Duo& d){
    using namespace Move;
    float b=d.b;d.realm=RUIN;d.turn=reentry(b);
    for(bool ice:{false,true}){
        auto& p=ice?d.beta:d.a;float s=ice?-1.f:1.f;
        p.origin=rider(ice,b);
        Pose burst=uncoil(ice);
        burst.chest.x=-12;burst.hips.x=-7;burst.arm[0].reach.y=-.317f;burst.head.x=-31;
        Pose hand=wide(ice);hand.head.x=9;hand.chest.x=13;hand.chest.z=17;
        hand.arm[1].reach={.053f,-.219f,.569f};hand.arm[0].reach={-.396f,.117f,-.453f};
        Pose wind=airborne(woundUp(ice),leap(ice));wind.head={11,9,3};wind.arm[1].charge=1;
        Pose kick0=airborne(kick(ice,.26f),hover(ice,b),.17f);kick0.leg[0].goal.z=-.54f;kick0.chest.z=-8;
        Pose spin=airborne(slip(ice,-1),chamber(ice));
        Pose palm=airborne(punch(ice,.477f),fly(ice));palm.arm[1].grip=.136f;
        Pose catch1=airborne(guard(ice,-.27f),chamber(ice));catch1.arm[1].grip=.18f;
        Pose snap=airborne(hook(ice,.21f).mirror(),tuck(ice));
        Pose quick=airborne(guard(ice,.13f).mirror(),leap(ice));
        Pose link=joinUp(ice);
        Pose recoil=airborne(stagger(ice),fly(ice));
        recoil.arm[1].reach={.207f,.192f,.291f};
        p.pose=chain(b,{{335,spring(ice)},{335.571,burst},{336.491,openFan(ice)},
           {337.114,tuck(ice)},{337.829,hand},{338.209,ice?wind:spin},
           {338.5,ice?palm:kick0},{338.869,ice?quick:wind},
           {339,ice?quick:snap},{339.5,ice?snap:quick},{339.831,link},
           {340.119,ice?catch1:wind},{340.5,ice?kick0:palm},{340.759,ice?spin:quick},
           {341.001,ice?wind:snap},{341.449,ice?wind:wind.mirror()},
           {341.75,link},{342.09,recoil},{342.539,tuck(ice)},{343,openFan(ice)}});
        turnOver(p,{-360*d.s(336.237,337.953)+s*62*d.h(341.989,342.576,343.07),
                    s*17*d.h(335.32,336.3,337.428)+(ice?-31:26)*d.h(339.134,339.497,339.843),
                    s*41*d.h(336.16,337.337,338.186)-s*39*d.h(339.861,340.331,340.849)},.811f);
        p.flow={.281f*s,-.639f-1.47f*d.w(335.246,335.831,337.99,338.632),-1.51f+3.17f*d.s(341.817,342.349)};
        p.pose.wind+=.226f*d.s(335,335.46);
        float repeat=d.w(338.37,338.68,340.988,341.74);
        focus(p.face,.924f,.77f,.103f+.641f*d.h(335.114,335.697,336.42)+.283f*d.h(337.43,337.879,338.2)+
            .611f*d.h(338.156,338.526,338.983)+repeat*(.411f+.28f*wave(b+.2f))+
            .768f*d.h(341.425,341.877,342.517),.907f);
        p.face.blink=.843f*d.h(336.628,337.107,337.483)+d.h(342.06,342.319,342.853);
        p.face.wide=.783f*d.h(339.077,339.452,339.813)+.34f*d.h(340.719,341.1,341.54);
    }
    V p={.0f,climb(b)+1.423f,.174f};
    auto heel=[&](bool ice,float reach,float dash){
        float s=ice?-1.f:1.f;
        V meet=p+V{-.086f*s,reach,.041f};
        d.boot(ice,meet+V{-.194f*s,.088f,.016f},dash);
        d.strike(!ice,meet,dash);
    };
    heel(false,-.054f,d.h(338.196,338.5,338.874));
    d.meet(p+V{.008f,.041f,-.141f},d.h(338.837,339,339.329),0,0,.045f);
    d.meet(p+V{-.039f,-.108f,-.413f},d.h(339.315,339.5,339.754),0,0,.046f);
    d.meet(p,d.w(339.604,339.918,340,340.129),1,1,.057f+.064f*d.h(339.636,339.824,339.977));
    heel(true,-.02f,d.h(340.196,340.5,340.786));
    d.meet(p+V{.118f,.087f,-.338f},d.h(340.747,341,341.304),0,1,.051f);
    d.meet(p+V{0,.068f,.004f},d.h(341.43,341.75,342.07),1,1,.05f);
}
inline void releaseNotes(){
    track.add(335.25,WING,1,.948f,LHAND);track.add(335.5,WING,-1,.83f,RHAND);
    track.add(336,RING,0,.93f,MEET);track.add(336.5,TURN,1,.8f,LFOOT);
    track.add(337,TURN,-1,.891f,RHEEL);track.add(337.5,AIR,1,.822f,LHAND);
    track.add(338,AIR,-1,.731f,RHAND);
    track.add(338.5,HIT,1,1.059f,RHAND);
    track.add(339,HIT,1,.743f,RBACK);track.add(339.5,HIT,-1,.797f,LBACK);
    track.add(340,HIT,0,.626f,MEET);
    track.add(340.5,HIT,-1,1.139f,LHAND);
    track.add(341,HIT,1,.832f,LBACK);
    track.add(341.5,AIR,-1,.631f,RBACK);
    track.add(341.75,BREAK,0,1.336f,MEET);
    track.add(342.391,TURN,1,.841f,LCORE);
    track.add(342.691,TURN,-1,.661f,RCORE);
}
}
