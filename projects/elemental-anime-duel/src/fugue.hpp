#pragma once
#include "mirror.hpp"
namespace Score {
inline Pose whirlPalm(bool ice,int lead,float up,float angle){
    Pose p=Move::airborne(openHand(Move::hook(ice,up)),Move::fly(ice));
    p.chest={44,-51+angle,12+11*up};
    p.arm[1].reach={-.307f,.129f+.19f*up,.439f};
    p.arm[1].pole={.5f,.61f,.471f};
    p.arm[1].twist=-55;p.arm[1].charge=.959f;
    p.arm[0].reach={-.437f,-.091f,-.244f};p.arm[0].charge=.34f;
    p.leg[0].goal.y=.209f;
    return lead?p:p.mirror();
}
inline Pose refuse(bool ice){
    Pose p=floatGuard(ice,.832f);
    p.chest={-9,-26,4};p.head={-6,4,-9};
    p.arm[1].reach={-.016f,.272f,.436f};p.arm[1].grip=.977f;
    p.arm[1].charge=.971f;
    p.arm[0].reach={-.132f,.165f,.24f};p.arm[0].charge=.617f;
    return p;
}
inline void fugue(Duo& d){
    using namespace Move;
    float b=d.b;
    d.realm=SKYREALM;
    d.turn=curve(b,{{264.5,dialAngle},{267.43,dialAngle},{268,348,16},{269,365,21},
        {270,379},{271,363,-22},{272.5,324,-33}});
    d.a.origin=rail(b,{
        {264.5,{4.96f,2.54f,.118f},{2.316f,.979f,.47f}},
        {265.18,{5.613f,2.866f,.437f},{-.289f,.14f,.178f}},
        {266.43,{4.273f,2.031f,.16f},{-1.811f,-.689f,-.41f}},
        {267.54,{2.96f,1.607f,-.241f},{-.874f,.077f,-.163f}},
        {268,{2.637f,1.79f,-.266f},{-.576f,.47f,.148f}},
        {268.47,{2.236f,1.937f,-.376f},{-.37f,.249f,-.134f}},
        {269,{2.102f,2.084f,-.56f},{-.461f,-.057f,.18f}},
        {269.5,{1.537f,1.646f,-.384f},{-1.079f,-.91f,.31f}},
        {270,{1.497f,1.356f,.029f},{.23f,-.047f,.312f}},
        {270.59,{1.271f,1.18f,.048f},{-.553f,-.615f,-.21f}},
        {271,{1.132f,.938f,.09f},{-.567f,-.449f,.17f}},
        {271.68,{.017f,.63f,.364f},{-2.016f,-.812f,.34f}},
        {272.5,{-1.136f,.33f,.223f},{-1.31f,-.214f,-.451f}}});
    d.beta.origin=rail(b,{
        {264.5,{7.914f,2.907f,.122f},{.076f,.067f,.192f}},
        {265.17,{8.331f,3.275f,.331f},{.619f,.433f,.157f}},
        {266.39,{8.63f,3.731f,.307f},{-.14f,.347f,-.177f}},
        {267.56,{8.314f,3.928f,.188f},{-.61f,.074f,-.167f}},
        {268.98,{7.293f,4.067f,-1.131f},{-.93f,-.151f,-.678f}},
        {269.63,{6.311f,3.883f,-1.62f},{-2.176f,-1.07f,.15f}},
        {270.15,{4.931f,3.132f,-1.166f},{-3.917f,-2.892f,1.918f}},
        {270.58,{3.112f,1.567f,-.231f},{-2.311f,-2.59f,.647f}},
        {271,{2.499f,1.07f,-.128f},{-.887f,-.471f,.076f}},
        {271.79,{1.671f,.76f,-.214f},{-.63f,-.316f,-.047f}},
        {272.5,{1.647f,.536f,-.143f},{.066f,-.227f,.14f}}});
    Pose a=floatGuard(false,-.39f);a.head.x=-18;
    Pose high=airborne(swapGuard(false,.842f),leap(false));
    high.head.x=-29;high.chest.x=-12;
    high.arm[0].reach={-.182f,.461f,.284f};high.arm[0].grip=1;high.arm[0].charge=1;
    Pose s=airborne(slip(false),hover(false,b));s.arm[0].charge=.64f;s.head.x=-21;
    Pose kneel=airborne(fold(false),fly(false));
    Pose foot=splitKick(false,.46f);foot.leg[1].angle.x=-6;
    Pose right=openHand(airborne(punch(true),fly(true)));
    Pose single=whirlPalm(true,0,.47f,13);
    Pose cover=airborne(swapGuard(true,.793f),leap(true));
    Pose free=airborne(conjure(true,.631f),hover(true,b));free.chest.y=-63;free.arm[0].charge=.667f;
    Pose twins=wide(true);twins.head.x=9;twins.chest.z=-14;
    Pose aim=airborne(push(true),hover(true,b));
    aim.arm[1].reach={.091f,-.146f,.594f};aim.arm[0].reach={-.079f,.156f,.602f};
    Pose driver=cutDown(true,19);driver.chest.x=36;
    Pose knee=splitKick(true,-.29f);knee.leg[1].angle.x=9;
    Pose arcBack=airborne(stagger(false,-1),leap(false));
    d.poses(chain(b,{{264.5,floatGuard(false,-.39f)},{264.91,a},{265.547,floatGuard(false,.34f)},
        {266.29,airborne(slip(false,-1),leap(false))},{267.11,kneel},{267.62,airborne(rear(false),fly(false))},
        {268,refuse(false)},{268.453,s},{269,high},{269.33,arcBack},{269.68,chamber(false)},{270,foot},
        {270.5,tuck(false)},{271,floatGuard(false,-.741f)},{271.38,arcBack},{272.05,flung(false)},{272.5,tuck(false)}}),
        chain(b,{{264.5,right},{265,single},{265.51,free},{266,cover},{266.5,twins},
        {267.31,aim},{267.81,airborne(challenge(true,1),hover(true,b))},{268.54,free},
        {269.14,airborne(rear(true),fly(true))},{269.63,driver},{270.197,jet(true,b)},
        {270.674,airborne(chamber(true),leap(true))},{271,knee},{271.67,hipTurn(true)},{272.5,wide(true)}}));
    float bridge=d.h(266.21,266.88,267.94);
    d.a.angle.y+=21*bridge-29*d.h(268,269,269.7);
    turnOver(d.a,{18*bridge-19*d.h(268.19,268.93,269.53),
             360*d.s(269.17,269.974),24*bridge-22*d.h(268.07,268.51,269.57)+183*d.s(271.31,272.5)});
    turnOver(d.beta,{27*d.h(264.51,265.53,266.52)+13*d.h(268.81,269.87,270.59),
             -360*d.s(264.61,266.46)-360*d.s(269.54,270.97),
             21*d.h(264.63,265.69,266.41)-31*d.h(266.59,267.63,269.19)+56*d.s(271.16,272.5)});
    float heel=d.h(270.67,271,271.41);
    V hit={1.631f,1.897f,.049f};
    d.strike(false,hit,heel);d.boot(true,hit+V{.213f,.067f,-.042f},heel);
    d.a.flow={.18f,.23f,-1.42f+2.73f*d.w(264.91,265.94,268.53,269.64)+3.29f*d.s(271,271.7)};
    d.beta.flow={-.47f,.523f,-1.337f-.791f*d.w(268.71,269.91,270.5,271.3)};
    focus(d.a.face,.864f,.72f,.09f+.431f*d.h(265.27,266.49,267)+.412f*d.h(267.5,268,268.51)+
          .419f*d.h(268.61,269,269.36)+.713f*d.h(269.66,270,270.64)+.81f*d.h(270.91,271.46,272.54),.843f);
    d.a.face.wide=d.h(264.61,265.83,266.93)+d.h(270.16,270.69,271.2);
    d.a.face.blink=d.h(271.079,271.49,271.93);
    focus(d.beta.face,.926f,.78f,.143f+.48f*d.s(265.22,264.5)+.761f*d.h(265.91,266.63,267.56)+
       .553f*d.h(269.61,271,271.46),.886f);
    d.beta.face.smile=.43f*d.h(265.94,267.81,269.54);
}
inline void fugueNotes(){
    for(int i=0;i<3;i++){
        float b=264.5f+i;
        track.add(b,RING,-1,1.01f+i*.12f,i==1?RBACK:RHAND);
        track.add(b+.49f,AIR,-1,.681f,i==1?RHAND:RBACK);
        track.add(267.5f+i,AIR,-1,.63f+.09f*i,i==0?LHAND:i==1?LBACK:LFOOT);
        track.add(268+i,i==2?BREAK:HIT,i==2?1:-1,i==2?.863f:.64f+.15f*i,i==0?LHAND:i==1?LBACK:LFOOT);
    }
    track.add(270.46f,TURN,-1,.77f,RFOOT);
    track.add(271,HIT,-1,1.16f,LHAND);
    track.add(271.5f,TURN,1,.841f,LCORE);
    track.add(272,CALL,-1,.713f,RBACK);
}
}
