#pragma once
#include "skin.hpp"
namespace Score {
constexpr float slabAxis=184;
inline V facetRoot(int i){
    return V{.219f-1.543f*i,.019f,.05f-.14f*wave(i*.381f)};
}
inline float birthOf(int i){return 288.5f+i;}
inline float fallOf(int i){return 294.f-i;}
inline Point breaker(int i){return i==2?LFOOT:i==1?LBACK:LHAND;}
inline Pose recoilStep(bool ice){
    using namespace Move;
    Pose p=airborne(slip(ice,-1),chamber(ice));
    p.arm[1].charge=.861f;
    p.leg[1].goal.z=.366f;
    p.head={-9,-2,-13};
    return p;
}
inline Pose elbow(bool ice){
    Pose p=Move::airborne(Move::punch(ice).mirror(),Move::dive(ice));
    p.arm[0].reach={-.06f,.035f,.583f};
    p.arm[1].reach={.241f,-.19f,-.224f};
    p.chest={24,42,-14};p.head.z=7;
    return p;
}
inline Pose armLock(bool ice){
    Pose p=Move::push(ice);
    p.pelvis={-.024f,.613f,.031f};p.hips.y=-23;p.chest={26,-19,3};
    p.arm[1].grip=.241f;
    p.arm[1].twist=-41;p.arm[1].bend=12;
    p.arm[0].grip=.196f;
    p.arm[0].twist=-27;p.arm[0].bend=13;
    p.head={4,2,-9};
    p.leg[0].goal={-.229f,.111f,-.537f};p.leg[0].angle={12,-49,0};
    p.leg[1].goal={.149f,.091f,.456f};
    return p;
}
inline void prism(Duo& d){
    using namespace Move;
    float b=d.b;d.realm=RUIN;d.turn=slabAxis;
    d.a.origin=rail(b,{
        {288.5,{-.627f,0,.301f},{-.86f,0,-.06f}},
        {288.82,{-1.094f,.157f,.231f},{-2.04f,.52f,-.38f}},
        {289,{-1.43f,.17f,.064f},{-2.03f,-.44f,-.73f}},
        {289.41,{-2.139f,0,-.236f},{-1.69f,-.42f,-.45f}}});
    if(b>289.41)d.a.origin=rail(b,{
        {289.41,{-2.139f,0,-.236f},{-1.69f,0,-.45f}},
        {289.91,{-3.107f,.332f,-.103f},{-1.99f,1.43f,.71f}},
        {290.47,{-3.997f,.683f,.311f},{-1.17f,-.044f,.41f}},
        {291,{-4.507f,0,.34f},{-.139f,-2.09f,-.054f}}});
    if(b>291)d.a.origin=rail(b,{
        {291,{-4.507f,0,.34f},{-.139f,0,-.054f}},
        {291.37,{-4.336f,.123f,.269f},{1.08f,.616f,-.213f}},
        {292,{-3.837f,.361f,.106f},{1.103f,.44f,-.272f}},
        {292.59,{-2.963f,.476f,.017f},{1.766f,-.114f,-.231f}},
        {293,{-2.18f,.379f,-.239f},{1.687f,-.14f,-.089f}},
        {293.59,{-1.158f,.166f,-.161f},{1.596f,-.373f,.47f}},
        {294,{-.586f,0,.061f},{1.222f,-.561f,.34f}}});
    if(b>294)d.a.origin=rail(b,{{294,{-.586f,0,.061f},{1.222f,0,.34f}},
         {294.513,{.116f,0,.144f},{1.81f,0,-.11f}},
         {295,{.878f,0,.061f},{.317f,0,-.046f}},{295.58,{.914f,0,.037f},{}},{296.5,{.859f,0,.076f},{}}});
    d.beta.origin=rail(b,{
        {288.5,{3.387f,0,-.147f},{}},{289.42,{3.207f,0,-.107f},{-.31f,0,.19f}},
        {290.69,{2.813f,0,-.013f},{-.192f,0,-.07f}},{291.38,{2.818f,0,-.063f},{.093f,0,-.04f}},
        {292.42,{3.117f,0,-.127f},{.144f,0,.014f}},
        {293.86,{2.673f,0,-.116f},{-.39f,0,.041f}},
        {294.467,{2.513f,0,-.058f},{-.497f,0,.013f}},
        {295,{2.063f,0,-.067f},{-.107f,0,-.027f}},
        {295.53,{2.101f,0,-.089f},{.024f,0,-.046f}},{296.5,{2.149f,0,-.077f},{}}});
    Pose hip=hipTurn(false);hip.arm[0].charge=.68f;
    Pose arc=carve(false,-1);arc.arm[1].charge=.718f;
    Pose sinkL=sink(false);sinkL.head.x=19;
    Pose pivot=airborne(rear(false),tuck(false));pivot.head.x=-5;
    Pose heel=splitKick(false,.074f);heel.leg[1].angle.x=11;
    heel.arm[1].charge=.837f;heel.arm[0].charge=.594f;
    Pose lead=punch(false,-.57f);lead.pelvis.y=.689f;
    Pose swipe=whirlPalm(true,0,-.54f,26);
    swipe.leg[1]=set(true,b).leg[1];swipe.leg[0]=set(true,b).leg[0];
    Pose call=conjure(true,.27f);call.arm[1].reach.y=.49f;
    Pose sigil=guard(true,.16f);sigil.arm[0].reach={.113f,.177f,.28f};
    Pose fan=push(true);fan.arm[1].reach={.133f,.209f,.52f};fan.chest.x=13;
    Pose lean=slip(true);lean.head.y=11;
    Pose alert=challenge(true,.49f);alert.head.x=6;alert.chest.x=11;
    Pose high=rear(true);high.chest.z=19;
    d.poses(chain(b,{{288.5,fold(false)},{288.882,recoilStep(false)},{289.41,duck(false)},
        {289.788,rollBack(false)},{290.309,tuck(false)},{290.63,arc},{291,sinkL},{291.32,spring(false)},
        {291.66,hip},{292,heel},{292.38,hip},{292.71,airborne(rear(false).mirror(),fly(false))},
        {293,elbow(false)},{293.426,pivot},{293.76,woundUp(false)},{294,lead},{294.46,fold(false)},
        {294.75,openHand(punch(false,.266f))},{295,armLock(false)},{296.5,armLock(false)}}),
        chain(b,{{288.5,conjure(true,.69f)},{288.96,sigil},{289.5,swipe},{289.938,call},{290.5,fan},
        {291,sigil},{291.58,alert},{292,lean},{292.61,set(true,b)},{293,guard(true)},
        {293.54,high},{294,conjure(true,.83f)},{294.533,fold(true)},{295,armLock(true)},{296.5,armLock(true)}}));
    turnOver(d.a,{-360*d.s(289.53,290.943),-28*d.h(288.5,289.47,290.34)+360*d.s(291.207,291.958),
        -41*d.h(289.642,290.21,290.913)+36*d.h(292.21,292.55,292.933)});
    d.beta.angle.y-=23*d.h(289.839,290.509,291.236);
    d.strike(false,{-4.031f,.059f,.536f},d.h(290.803,291,291.37));
    d.boot(false,facetRoot(2)+V{-.192f,1.317f,.057f},d.h(291.717,292,292.354));
    d.strike(false,facetRoot(1)+V{-.081f,1.631f,-.061f},d.h(292.71,293,293.321),0);
    d.strike(false,facetRoot(0)+V{-.071f,1.131f,.101f},d.h(293.811,294,294.297));
    float lock=d.s(294.61,295);
    d.meet({1.471f,1.232f,.174f},lock,1,1,.064f);
    d.meet({1.49f,1.056f,-.146f},d.s(294.69,294.902),0,0,.053f+.073f*d.h(294.665,294.827,295.092));
    d.boot(false,{1.31f,.091f,.227f},d.s(294.76,295));
    d.boot(true,{1.664f,.091f,.069f},d.s(294.69,295));
    d.boot(true,{2.83f,.091f,.017f},d.w(288.521,288.909,289.66,290.06));
    d.boot(true,{3.316f,.091f,-.221f},d.w(289.819,290.217,291.539,291.929),0);
    d.boot(true,{2.471f,.091f,.114f},d.w(291.71,292.31,293.674,294.339));
    float halt=d.h(294.79,295.417,296.5);
    d.a.pose.chest.x+=6*halt;d.beta.pose.chest.x+=4*halt;
    d.a.pose.head.x+=10*halt;d.beta.pose.head.z+=7*halt;
    d.a.flow={.236f,.419f,-1.593f+3.287f*d.s(291.47,290.64)};
    d.beta.flow={-.36f,.381f,-1.287f};
    focus(d.a.face,.917f,.83f,.095f+.31f*d.h(288.61,289.21,289.716)
       +.46f*d.h(290.45,291,291.31)+.67f*d.h(291.56,292,292.49)
       +.583f*d.h(292.43,293,293.34)+.643f*d.h(293.61,294,294.41)+.724f*d.h(294.53,295,295.86),.89f);
    d.a.face.wide=.889f*d.h(288.41,288.83,289.49)+.467f*d.h(294.21,294.46,294.83);
    d.a.face.blink=.921f*d.h(290.46,290.81,291.214);
    focus(d.beta.face,.88f,.847f,.127f+.43f*d.h(288.71,289.5,290)+.619f*d.h(290.12,290.5,291.36)
        +.376f*d.h(292.443,293.1,293.832)+.571f*d.h(294.57,295,295.88),.868f);
    d.beta.face.wide=.831f*d.h(291.68,292.11,292.68);
    d.beta.face.blink=d.h(293.68,293.928,294.3);
    d.beta.face.smile=.677f*d.h(288.713,289.833,290.63);
}
inline void prismNotes(){
    for(int i=0;i<3;i++){
        track.add(birthOf(i),THRUM,-1,1.024f+.103f*i,FIXED,basis(slabAxis*DEG)(facetRoot(i)),Y);
        track.add(fallOf(i),i==0?CRACK:HIT,1,1.06f-i*.073f,breaker(i));
    }
    track.add(289,TURN,1,.62f,LHAND);track.add(289.41f,STEP,1,.74f,LFOOT);
    track.add(289.91f,TURN,1,.941f,LHEEL);track.add(290.29f,CAST,-1,.68f,RHAND);
    track.add(291,STEP,1,1.14f,LHAND);track.add(291.5,TURN,1,.812f,LFOOT);
    track.add(292.5,TURN,1,.719f,LBACK);track.add(293.5,TURN,1,.633f,LHAND);
    track.add(294,STEP,1,.921f,LFOOT);track.add(294.47,AIR,1,.767f,LHAND);
    track.add(295,CRACK,0,1.533f,MEET);track.add(295.43,RING,0,.573f,RBACK);
}
}
