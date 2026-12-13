#pragma once
#include "gyre.hpp"
namespace Score {
inline Pose surfacing(bool ice){
    Pose p=releasePower(ice,0);p.head.x=-27;
    p.arm[1].charge=.93f;p.arm[0].charge=.87f;
    return p;
}
inline Pose railRun(bool ice,float u){
    Pose p=Move::sprint(ice,u,1,.24f);
    float x=wave(u),z=wave(u+.21f);
    p.chest={41+4*z,34*x,-14*z};
    p.arm[0].grip=.86f;p.arm[1].grip=ice?.15f:.89f;
    p.arm[0].charge=ice?.64f:.31f;p.arm[1].charge=ice?.32f:.71f;
    p.wind=1.233f;p.leg[1].charge=.46f;p.leg[0].charge=.46f;
    return p;
}
inline Pose splitKick(bool ice,float height=0){
    Pose p=Move::kick(ice,height);
    p.leg[0]={{-.176f,.621f,-.621f},{48,-36,11},{-.61f,.23f,1}};
    p.chest.x=-34;p.chest.z=31;p.head={-5,-11,26};
    p.arm[0].reach={-.33f,.117f,.18f};p.arm[1].reach={.11f,.36f,-.39f};
    return p;
}
inline Pose chargeSun(bool ice,float height){
    Pose p=Move::airborne(woundUp(ice),Move::fly(ice));
    p.chest={27,-11,-18};p.arm[1].reach={.249f,-.243f,-.22f};
    p.arm[0].reach={-.157f,.087f,.29f};
    p.head.x=-19-21*height;
    p.leg[1]=Move::leap(ice).leg[1];p.arm[1].charge=1;
    return p;
}
constexpr V launchPool{0,-8.57f,0};
inline void twinRelease(Duo& d){
    float tuck=d.w(250.663,250.913,251.067,251.274);
    for(auto p:{&d.a,&d.beta}){
        auto& arm=p->pose.arm[0];
        arm.reach=lerp(arm.reach,V{-.197f,.174f,-.143f},tuck);
        arm.pole.z-=.293f*tuck;
    }
    d.meet({0,3.312f,.006f},d.w(250.73,250.928,251.047,251.209),1,1,.086f);
}
inline void blueSky(Duo& d){
    using namespace Move;
    d.realm=SKYREALM;
    float b=d.b;
    float x=curve(b,{{234.86,-.979f,-.71f},{235.21,-1.528f,-3.17f},{235.93,-6.49f,-5.963f},
             {236.29,-7.99f},{236.5,-7.93f,2.827f},{239.07,-.66861f,2.827f},{239.78,.94f,1.61f},
             {240.67,1.83f,.74f},{241,1.928f},{241.52,1.77f},{242,2.12f,.61f},{242.58,2.63f,.17f},
             {243,2.371f,-.67f},{243.81,1.29f,-1.36f},{245,-1.421f,-1.742f},{246.11,-3.733f,-1.617f},
             {247.87,-5.07f},{248.52,-4.39f,2.87f},{249,-2.867f,3.11f},{249.5,-1.373f,2.666f},
             {250,-.676f},{250.51,-.814f},{251,-.583f,.173f}});
    float y=curve(b,{{234.86,.979f,.71f},{235.21,1.418f,2.54f},{236.6,4.72f},{238.07,3.883f,-.91f},
             {239,3.481f},{240,3.96f},{241,3.36f,-.689f},{241.5,3.261f},{242,3.37f,.57f},
             {242.51,3.94f},{243,3.51f,-1.021f},{244,2.887f},{245.21,3.718f,.61f},{247.33,5.09f},
             {248.25,4.74f,-1.07f},{249,3.316f,-2.22f},{249.5,1.92f,-3.11f},
             {250,.743f},{250.59,.689f},{251,.606f}});
    float h=curve(b,{{234.86,-9.56f,6.93f},{235.37,-5.057f,8.31f},{235.99,-1.069f,2.911f},
             {236.23,-.831f},{236.49,-1.234f},{239.17,-1.234f},{239.89,-.36f,1.744f},{240.63,.727f,.86f},
             {241,.882f},{241.59,.28f,-1.491f},{242,-.164f,-.71f},{243,-.443f},{244.23,-.163f,.661f},
             {245.89,1.017f},{247,.054f,-1.09f},{248.17,-1.26f},{249,-.49f,1.44f},{250,1.207f,1.373f},{251,1.98f}});
    float g=curve(b,{{234.86,-9.56f,6.93f},{235.54,-3.35f,8.49f},{236.5,2.41f,3.f},
             {237.83,4.61f},{239.24,3.907f,-1.317f},{241,1.071f,-1.247f},{242,-.221f,-.83f},{243,-.663f},
             {244.4,-.19f,.74f},{245.81,.437f},{247.55,2.134f,.527f},{248.21,2.376f},{249,2.309f,-.41f},
             {250,1.419f},{251,1.984f}});
    float drop=d.w(235.16,236.42,239.17,241);
    d.place(x,y,h,g,.573f*drop+.232f*d.h(241,241.7,242.91),-.913f*drop-.243f*d.h(243.16,245.9,249.61));
    d.turn=curve(b,{{234.86,-1.94f,14},{235.73,7.41f},{236.5,0},{239.22,0},
           {240.43,31,19},{241.63,21,-28},{243,-13},{244.7,-6,19},{246.27,61,46},
           {247.88,119,33},{249,143,17},{251,174,7}});
    Pose lo=railRun(false,b-236.5f);
    Pose rise=leap(false);rise.head.x=-39;
    Pose cover=floatGuard(false,.261f);cover.head.x=-19;
    Pose grab=cover;grab.arm[1].grip=.719f;grab.arm[1].bend=1;
    Pose blade=airborne(punch(false,-.639f),fly(false));
    Pose hurt=airborne(stagger(false,-1),dive(false));hurt.head.z=31;
    Pose high=leap(true);high.arm[1].reach={.39f,.51f,.28f};
    Pose heel=splitKick(true,.661f);heel.head.x=12;heel.leg[1].angle.x=8;
    Pose rolling=airborne(duck(true),fly(true));rolling.chest.z=22;
    Pose slap=airborne(openHand(hook(true)),fly(true));slap.head.x=13;
    Pose down=airborne(punch(true,-1),dive(true));down.chest.x=64;down.head.x=29;down.arm[1].reach.y=-.32f;
    Pose handstand=moonsault(true);handstand.arm[1].reach={-.118f,.442f,.371f};handstand.head.x=-42;
    Pose left=airborne(push(false),leap(false));left.head.x=-26;
    Pose right=airborne(push(true),dive(true));right.head.x=11;
    d.poses(chain(b,{{234.86,releasePower(false,b)},{235.38,surfacing(false)},{235.83,flung(false)},
          {236.31,tuck(false)},{236.5,lo},{239.24,lo},{239.79,rise},{240.39,airborne(rear(false),fly(false))},
          {241,grab},{241.438,cover},{242,blade},{242.51,airborne(scythe(false),fly(false))},{243,cover},
          {243.49,hurt},{244.19,flung(false)},{245.37,tuck(false)},{246.19,carve(false,1)},{246.76,wide(false)},
          {247.71,chargeSun(false,1)},{248.23,jet(false,b)},{248.74,chargeSun(false,.33f)},
          {249,openHand(punch(false,.851f))},{249.31,dive(false)},{249.64,woundUp(false)},{250,collide(false)},
          {250.29,airborne(swapGuard(false,.54f),dive(false))},{250.5,airborne(punch(false,.15f).mirror(),fly(false))},
          {250.81,airborne(rear(false),fly(false))},{251,left}}),
      chain(b,{{234.86,releasePower(true,b)},{235.59,surfacing(true)},{236.43,high},{237.21,dive(true)},
          {237.79,openHand(hover(true,b))},{239.11,wide(true)},{240.56,hipTurn(true)},{241,heel},
          {241.58,carve(true,1)},{242,rolling},{242.51,airborne(swapGuard(true,.63f),fly(true))},
          {243,slap},{244.03,jet(true,b)},{244.71,handstand},{246.3,wide(true)},{247.56,airborne(rear(true),leap(true))},
          {248.37,dive(true)},{249,down},{249.49,openHand(fly(true))},{250,collide(true)},
          {250.49,airborne(swapGuard(true,.37f),leap(true))},{250.79,airborne(rear(true),fly(true))},{251,right}}));
    turnOver(d.a,{-360*d.s(235.37,236.49)-360.f*d.s(244.39,246.71),
        0,36*d.h(235.53,236.14,236.51)-33*d.h(240.29,241.36,242.06)+360*d.s(243.26,245.91)});
    turnOver(d.beta,{360*d.s(236.17,238.31)+18*d.h(239.86,240.29,241.37)-360*d.s(243.46,246.6),
        0,-41*d.h(235.26,236.41,239.99)+21*d.h(241.1,242.1,243.12)-58*d.h(244.1,245.18,246.84)});
    float body=d.h(241.12,242,242.81);
    d.beta.angle.y+=31*body+360*d.s(239.19,240.94);
    d.a.angle.y-=21*d.h(245.61,247.21,248.49);
    V boot={2.489f,2.152f,.197f};
    float catchFoot=d.h(240.63,241,241.37);
    d.strike(false,boot,catchFoot);d.boot(true,boot+X*.205f+Y*.072f,catchFoot);
    d.beta.origin.x+=.124f*d.h(241.388,241.981,242.548);
    d.beta.origin.z-=.112f*d.h(241.369,241.97,242.522);
    float part=d.h(242.01,242.182,242.472);
    d.a.pose.arm[1].reach.z-=.316f*part;
    d.beta.pose.arm[0].reach.y-=.137f*part;
    d.meet({2.835f,1.013f,.211f},d.w(241.659,241.897,242.061,242.291),1,0,.051f+.112f*part);
    d.meet({2.981f,.583f,.138f},d.h(242.64,243,243.49));
    d.meet({.017f,2.598f,.11f},d.w(249.69,249.903,250.113,250.298),1,1,.056f);
    d.meet({-.024f,2.87f,-.154f},d.h(250.26,250.5,250.73),0,0);
    twinRelease(d);
    float fall=d.w(235.31,236.39,239.11,239.36);
    float tumble=d.w(243,243.59,245.19,246.13);
    d.a.flow={.31f,.31f-1.623f*d.s(236.27,235),-1.69f-.54f*fall+3.14f*tumble};
    d.beta.flow={-.37f,.34f-1.44f*d.s(237.23,235),-1.317f};
    d.trackEyes=.58f-.311f*d.w(235.26,236.11,238.24,239.16);
    focus(d.a.face,.92f,.731f,.143f+.523f*d.h(234,235,236.34)+.62f*d.h(237.6,239.63,240.63)
        +.53f*d.h(241.47,242.34,243.29)+.33f*tumble+.552f*d.h(248.3,249,249.74)+.821f*d.h(250.41,251,252),.843f);
    focus(d.beta.face,.829f,.81f,.137f+.42f*d.h(234,235.6,236.8)+.5f*d.h(240,241,241.77)+.62f*d.h(242.6,243.13,243.99)
        +.432f*d.h(247.68,249.29,249.87)+.67f*d.h(250.2,251,252),.897f);
    d.a.face.blink=d.h(235.66,236.12,236.41)+d.h(243.12,243.47,244.17)+d.h(246.64,246.87,247.21);
    d.a.face.wide=.82f*d.h(240.19,240.67,241.05);
    d.beta.face.wide=.34f*d.h(246.49,247.5,248.26);
    d.beta.face.smile=.61f*d.h(241,241.84,242.86);
}
inline void skyNotes(){
    track.add(235,BREAK,0,1.61f,FIXED,launchPool+Y*.317f,Y);
    track.add(235,SURF,-1,1.34f,RCORE);
    track.add(235.83,TURN,1,.85f,LFOOT);
    for(int i=0;i<6;i++){
        float at=236.5f+i*.5f;
        track.add(at,STEP,1,.61f+.063f*i,i%2?LHEEL:LFOOT);
    }
    track.add(239.5,AIR,1,.641,LCORE);track.add(240,TURN,-1,.681,RFOOT);
    track.add(241,HIT,-1,.76,LHAND);track.add(242,HIT,1,.724,LHAND);
    track.add(243,BREAK,-1,.91f,MEET);
    track.add(244,TURN,1,.73f,LCORE);track.add(245,TURN,-1,.53f,RCORE);
    track.add(246,THRUM,-1,.742f,RHAND);
    track.add(247,THRUM,1,.66f,LHAND);track.add(248,CHIME,1,.436,EYESL);
    track.add(248.5,AIR,1,.91f,LHAND);
    track.add(249,CAST,-1,.91f,RHAND);track.add(249,CAST,1,.867f,LHAND);
    track.add(249.5,CRACK,0,.861f,FIXED,{.211f,2.39f,-.273f});
    track.add(250,HIT,1,.714f,MEET);track.add(250.5,HIT,-1,.571f,RBACK);
    track.add(251,CRACK,0,1.293f,MEET);
}
}
