#pragma once
#include "circuit.hpp"
namespace Score {
// Two dancers turn on a shared axle through the joined hands.
// A free arm plants on the drum twice during the first revolution.
inline float plunge(float b){
    return curve(b,{{332.378,0},{332.6,-.19},{332.97,.079},{333.371,-.047f},{333.68,0},
                   {334.35,0},{334.57,-.23f,-2.36f},{334.82,-.581f},{335.11,.927f,5.41f},{335.41,1.47f}});
}
inline float bearingWheel(float b){
    return curve(b,{{325,axle},{326.57,358,22},{328.5,403,17},{330.5,435,15.58},
                   {332.45,458,8},{333.71,468,8},{335,477,5}});
}
inline float windmill(float b){
    return curve(b,{{325,0},{325.87,-5},{326.396,-3,11},{327.36,31,62},
        {328.5,90,32},{329.5,174,119},{330.5,270,54},{331.48,329,51},
        {332.5,360},{333,360}});
}
inline float holdY(float b){
    return curve(b,{{325,1.037},{325.37,1.034},{326.11,.827},{326.57,1.09,1.2f},
        {327.25,1.976,.756f},{327.729,2.129},{328.5,1.158},{329.351,2.393,.219f},
        {329.531,2.424},{330.5,1.107},{331.23,1.936},{331.854,1.649,-1.06f},
        {332.5,.964},{333.1,1.081,.284f},{333.86,1.214},{334.5,.658f},{334.84,.607f},
        {335,.712f,.731f}})+plunge(b);
}
inline V drumPin(V p,float b){
    return Ax{}.roll(-windmill(b)*DEG)(p-Y*holdY(b));
}
inline Pose linked(bool ice,float k){
    using namespace Move;
    Pose p=fly(ice);
    p.chest={17,-17,7};p.hips={3,-17,-6};p.head={3,5,-11};
    p.pelvis={-.061f,.796f-.071f*k,-.06f};
    p.arm[0]={{-.24f,-.247f,-.456f},{-.81f,.19f,-.68f},.116f,-24,0,.779};
    p.arm[1]={{.056,.043f,.488f},{.86f,-.73f,.123f},.17f,-34,8,.639f};
    p.leg[1]={{.278f,.419f,.239f-.263f*k},{41,4,-6},{.38f,.137f,1}};
    p.leg[0]={{-.193f,.146f,-.379f-.247f*k},{57,-24,-19},{-.32f,-.16f,1}};
    p.wind=1.29;return p;
}
inline Pose cartwheel(bool ice){
    Pose p=linked(ice,.29f);
    p.pelvis={-.036f,.741f,-.05f};
    p.chest={-4,2,23};p.hips={-3,-18,-14};p.head={11,-14,14};
    p.arm[0]={{-.092f,.053f,-.627f},{-.69f,.94f,-.016f},.121f,-33,21,.976f};
    p.leg[0]={{-.31f,.184f,.192f},{29,-17,13},{-.89,.323,1}};
    p.leg[1]={{.346f,.694f,.272f},{78,26,-11},{.76,.425,1}};
    return p;
}
inline Pose uncoil(bool ice){
    Pose p=Move::leap(ice);
    p.chest={5,-41,6};p.hips={-4,-22,9};
    p.arm[1].grip=.096f;p.arm[1].charge=.849f;
    p.arm[0].reach={-.17f,-.139f,-.421f};p.arm[0].charge=.817f;
    p.head={-24,8,7};
    return p;
}
constexpr float openDrum=335.f;
inline void pivot(Duo& d){
    using namespace Move;
    float b=d.b;
    d.realm=RUIN;d.turn=bearingWheel(b);d.bank=windmill(b);
    d.pivot=Y*holdY(b);
    float high=d.w(326.324,327.196,331.674,332.5);
    float roll=d.w(326.24,327.16,331.347,332.416);
    float board=plunge(b);
    auto player=[&](bool ice){
        auto& h=ice?d.beta:d.a;
        float s=ice?-1.f:1.f;
        float t=ice?330.5f:328.5f;
        float u=ice?328.5f:330.5f;
        float hand=d.h(t-.76f,t,t+.737f);
        float leg=d.h(u-.93f,u,u+.79f);
        float lockedY=curve(b,{{325,1.037},{326.096,.827},{326.761,1.102f},{327.26,1.107f},
            {328.5,1.223f},{329.54,1.133f},{330.5,1.193f},{331.69,1.152f},{332.5,.964f}});
        float reach=curve(b,{{325,.597},{325.46,.59},{326.26,.559},{327.35,.673f},
            {328.5,.62f},{329.43,.717f},{330.5,.611f},{331.5,.659f},{332.5,.728},
            {333.17,.846},{333.87,.936},{334.5,.733},{334.83,.76f},{335,.828f,.42f}});
        float stage=lerp(-holdY(b)+board,-lockedY,high);
        h.origin={-s*reach,stage,s*(.014f+.09f*leg+.076f*d.s(332.43,333.418))};
        Pose keeper=lockStrike(ice);
        keeper.chest.x=47;keeper.pelvis.y=.486f;keeper.head.x=17;
        keeper.arm[1].grip=.27f;
        keeper.arm[0].reach={-.162f,.014f,.167f};keeper.arm[0].charge=.411f;
        Pose leap0=linked(ice,.166f);leap0.arm[0].reach.y=.329f;
        leap0.chest.y=11;leap0.arm[1].grip=.07f;
        Pose turn=linked(ice,.48f+.41f*wave((b-327)*.297f));turn.head.x=6;
        Pose tuck1=airborne(turn,tuck(ice));
        tuck1.arm[0].reach={-.171f,.154f,.271f};tuck1.arm[0].charge=.631f;tuck1.head.x=13;
        Pose spiral=airborne(linked(ice,.68f),fly(ice));
        spiral.chest.x=14;spiral.arm[0].reach={-.39f,-.344f,-.288f};
        Pose spin=linked(ice,.93f);spin.leg[1].goal.z=.581f;spin.leg[1].charge=.831f;
        spin.arm[0].reach={-.417f,.317f,-.201f};spin.chest.y=-46;spin.hips.y=-33;
        Pose finish=lockStrike(ice);
        finish.arm[1].grip=.139f;finish.arm[1].charge=.44f;finish.chest.x=29;
        Pose whip=rear(ice);whip.chest={7,-33,9};whip.head={-16,9,-6};
        whip.arm[1].reach={.137f,.534f,.268f};whip.arm[1].grip=.103f;
        whip.arm[1].charge=1.13f;whip.arm[0].reach={-.29f,-.369f,-.293f};
        Pose hit=sink(ice);hit.pelvis.y=.483f;hit.head.x=18;
        hit.arm[0].reach={-.121f,.248f,-.417f};hit.arm[0].charge=.867f;
        Pose coil=hit;coil.chest.x=66;coil.hips.x=38;coil.head.x=32;coil.pelvis.y=.433f;
        h.pose=chain(b,{{325,lockStrike(ice)},{325.456,lockStrike(ice)},{326.097,keeper},
            {326.893,leap0},{327.54,tuck1},{328.17,turn},{328.9,spiral},{329.54,tuck1},
            {330.29,turn},{331,spiral},{331.336,tuck1},{332.049,leap0},{332.5,finish},
            {332.86,keeper},{333.39,conjure(ice,.859f)},{333.923,whip},{334.241,rear(ice)},
            {334.5,hit},{334.81,coil},{335,spring(ice)}});
        h.pose=blend(h.pose,cartwheel(ice),hand);
        h.pose=blend(h.pose,spin,leg);
        h.pose.wind+=.213f*roll;
        float start=d.s(326.643,326.213);
        d.boot(ice,drumPin(ice?V{.113f,.091f,.081f}:V{-.181f,.091f,.318f},b),start);
        d.boot(ice,drumPin({-s*.249f,.091f+board,.163f},b),d.w(332.019,332.5,334.81,335));
        float strike=d.w(t-.416f,t-.043f,t+.009f,t+.493f);
        V pin={ice?.021f:-.114f,.054f,-.16f};
        d.strike(ice,drumPin(pin,b),strike,0);
        d.strike(ice,drumPin({-s*.282f,.049f+board,.396f},b),d.w(334.27,334.5,334.757,335.));
        h.flow={s*(.277f+.46f*roll),.38f+leg*.16f,-1.147f-1.151f*hand};
        focus(h.face,.912f,.759f,.049f+.611f*d.h(325.12,325.62,326.29)+.411f*d.h(326.58,327.017,327.74)+
            .689f*hand+.463f*leg+.58f*d.h(332.02,332.5,332.91)+.726f*d.h(333.47,334.42,334.97),.871f);
        h.face.wide=.641f*d.h(326.67,327.415,328.14)+.38f*d.h(333.07,333.64,334.23);
        h.face.blink=max(d.h(t-.16f,t+.02f,t+.396f),d.h(334.349,334.54,334.889));
    };
    float y=.031f*wave((b-325)*.44f);
    d.meet({.014f*roll,y,.189f+.023f*roll},d.s(333.301f,332.776f),1,1,.066f-.022f*d.s(325.06,325.53)+.113f*d.h(332.773,332.995,333.31));
    player(false);player(true);
}
inline void pivotNotes(){
    track.add(325.537,THRUM,0,.648f,MEET);track.add(326,AIR,1,.62f,LFOOT);
    track.add(326.5,STEP,-1,.839f,RHEEL);
    track.add(327,TURN,-1,.762f,RFOOT);track.add(327.514,TURN,1,.68f,LBACK);
    track.add(328,AIR,-1,.76f,RFOOT);
    track.add(328.5,BREAK,1,1.161f,LBACK,{},Y);track.add(329,TURN,1,.83f,LFOOT);
    track.add(329.5,RING,0,.413f,MEET);track.add(330,AIR,-1,.861f,RBACK);
    track.add(330.5,BREAK,-1,1.33f,RBACK,{},Y);track.add(331,AIR,-1,.933f,RHEEL);
    track.add(331.5,TURN,1,.815f,LBACK);
    track.add(332,TURN,-1,.67f,RHAND);track.add(332.5,STEP,1,1.17f,LFOOT);
    track.add(332.5,STEP,-1,1.12f,RFOOT);
    track.add(333,RING,0,.84f,MEET);track.add(333.5,CALL,1,.73f,LHAND);
    track.add(333.5,CALL,-1,.73f,RHAND);track.add(334,AIR,0,1.1f,MEET);
    track.add(334.5,CRACK,0,1.26f,FIXED,{0,.05f,.071f},Y);
    track.add(334.5,STEP,1,1.14f,LHAND);track.add(334.5,STEP,-1,1.14f,RHAND);
    track.add(335,BELL,0,1.37f,FIXED,zero,Y);
}
}
