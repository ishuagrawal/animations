#pragma once
#include "pianissimo.hpp"

namespace Score {
// Displacement is measured along the outer dial. Friction reduces the
// initial tangential impulse and brings the leading foot to a single stop.
inline float furrow(float b,bool ice){
    float offset=ice?.119f:-.11f;
    return curve(b,{{459.059,0},{459.243,.517,5.24},{459.88,3.733,4.797},
        {460.591,6.551,3.174},{461.53,8.633,1.617},{462.466,9.353f+offset,.117},{462.733,9.369f+offset}});
}
inline Frame racingLane(float b,bool ice){
    float s=ice?-1:1;
    float rad=-s*furrow(b,ice)/sunRadius;
    return {hor(rad)*sunRadius+Y*ringRise(b),basis(rad)};
}
inline V oppositeFoot(bool ice,int foot){
    return ice?(foot?V{.271f,0,.291f}:V{1.091f,0,-.161f}):
               (foot?V{-.179f,0,.237f}:V{-1.147f,0,-.19f});
}
inline V planted(float b,bool ice,int foot){
    float s=ice?-1:1;
    V back={-s*(ice?1.193f:1.219f),0,-.267f},lead={-.071f*s,0,.319f};
    float drift=ss(459.043,460.381,b);
    V base=lerp(oppositeFoot(ice,foot),foot?lead:back,drift);
    float catchUp=ss(461.576f,462.476f,b);
    float heel=ss(461.316f,462.019f,b);
    if(foot)base=lerp(base,V{-.183f*s,0,.203f},catchUp);
    else base=lerp(base,V{-1.103f*s,0,-.136f},heel);
    float hop=arc(ramp(459.117f,foot?460.233f:460.469f,b));
    base.y=hop*(foot?.454f:.376f)+(foot?.116f*arc(catchUp):.103f*arc(heel));
    return base;
}
inline Pose launched(bool ice){
    using namespace Move;
    Pose p=airborne(woundUp(ice),leap(ice));
    p.pelvis={.043f,.663f,-.019f};
    p.chest={36,-21,ice?-16.f:11.f};p.head={-3,14,ice?9.f:-7.f};
    p.arm[1].reach={.14f,.114f,.514f};p.arm[1].grip=.91f;p.arm[1].bend=0;
    p.arm[1].pole={.63f,-.74f,-.91f};p.arm[1].charge=.91f;
    p.arm[0].reach={-.193f,.071f,-.484f};p.arm[0].pole={-.92f,.16f,-.79f};p.arm[0].charge=.31f;
    p.leg[1].goal={.257f,.511f,.271f};p.leg[1].angle.x=47;
    p.leg[0].goal={-.197f,.31f,-.673f};p.leg[0].angle.x=61;
    return p;
}
inline V summit(bool ice){
    return ice?V{.819f,3.27f,-1.341f}:V{-.859f,3.317f,-1.137f};
}
inline V summitMeet(){return {.009f,3.763f,-1.103f};}
inline void raiseTheLock(Duo& d,bool ice){
    using namespace Move;
    Player& a=ice?d.beta:d.a;
    float s=ice?-1.f:1.f,b=d.b;
    Pose grip=lockedStance(ice);
    Pose dip=grip;dip.pelvis.y=.531f;dip.chest.x=29;dip.head={11,8,-7};
    dip.arm[0].reach={-.279f,.241f,-.274f};dip.arm[0].grip=.144f;dip.arm[0].charge=.47f;
    Pose resist=grip;resist.chest={7,-46,17};resist.pelvis={.073f,.759f,-.046f};
    resist.arm[0].reach={-.279f,-.317f,-.029f};resist.arm[0].charge=.847f;
    resist.head={-11,31,-14};resist.arm[1].charge=.41f;
    Pose touch=grip;touch.pelvis.y=.571f;touch.chest={21,-7,-16};
    touch.arm[0].reach={-.173f,-.119f,.449f};touch.arm[0].charge=.97f;
    touch.arm[1].charge=.91f;touch.head={9,-14,11};
    Pose extend=push(ice);extend.pelvis={.0f,.721f,.016f};
    extend.arm[0].bend=0;extend.arm[0].reach={.013f,-.034f,.547f};extend.arm[1].bend=0;
    Pose throwBack=flung(ice);
    throwBack.arm[1].reach={.136f,.336f,.361f};throwBack.arm[0].reach={-.486f,.181f,-.211f};
    throwBack.chest.y=ice?16:-27;throwBack.arm[1].charge=.839f;
    Pose brace=guard(ice);brace.pelvis.y=.53f;
    brace.chest={13,-27,-21};brace.head={16,31,-11};brace.arm[1].grip=.13f;
    brace.arm[0].reach={-.167f,-.29f,-.239f};
    Pose skate=skid(ice);skate.pelvis={.063f,.391f,.01f};
    skate.arm[1].bend=0;skate.arm[1].charge=.43f;skate.arm[0].reach={-.283f,.178f,-.357f};
    skate.chest={47,-16,-23};
    Pose reach=skate;reach.pelvis.y=.521f;
    reach.arm[1].reach={.161f,-.266f,.397f};
    reach.arm[0].reach={-.167f,.431f,-.239f};reach.arm[0].charge=.79f;
    reach.head={1,-16,-11};
    Pose wind=woundUp(ice);wind.pelvis={.031f,.494f,-.017f};
    wind.chest={31,21,-17};wind.head={11,-30,11};
    wind.arm[1].reach={.141f,-.163f,-.317f};wind.arm[1].charge=1;
    wind.arm[0].reach={-.111f,-.143f,.417f};wind.arm[0].charge=.11f;
    Pose tension=wind;tension.pelvis.y=.349f;tension.chest={51,17,-33};
    tension.arm[1].reach={.213f,.096f,-.431f};tension.head={13,-17,-13};
    Pose spring=airborne(wind,leap(ice));spring.pelvis={.021f,.709f,.027f};
    spring.chest={43,-7,-11};spring.head={7,7,11};
    spring.arm[1].reach={.189f,-.19f,-.477f};spring.arm[1].charge=1;
    spring.arm[0].reach={-.061f,.117f,.43f};
    spring.leg[0].goal={-.217f,.184f,-.579f};spring.leg[0].angle.x=41;
    spring.leg[1].goal={.191f,.471f,.243f};
    Pose launch=airborne(spring,fly(ice));
    launch.chest={36,24,-16};launch.head={-7,-13,11};
    launch.arm[1].reach={.361f,.061f,-.391f};
    launch.leg[1].goal={.14f,.431f,-.467f};launch.leg[1].angle.x=46;
    Pose chambered=airborne(launch,tuck(ice));chambered.head={16,-13,-14};
    chambered.chest={33,41,17};chambered.arm[0].reach={-.319f,-.079f,.21f};
    chambered.arm[1].reach={.307f,.337f,-.141f};
    Pose swing=airborne(wind,leap(ice));swing.chest={29,49,26};swing.head={1,-21,-9};
    swing.arm[1].reach={.463f,.064f,-.123f};swing.arm[1].charge=1;
    swing.leg[0].goal={-.219f,.413f,-.616f};
    a.pose=chain(b,{{455,grip},{455.891,ice?dip:resist},{456.64,ice?resist:dip},{457.53,resist},
             {458.516,touch},{459.036,extend},{459.59,throwBack},{460.073,brace},{460.491,skate},
             {461.173,reach},{461.751,skate},{462.164,wind},{462.666,tension},{463.149,spring},
             {463.93,launch},{464.717,ice?chambered:launch},{465.663,ice?launch:chambered},
             {466.389,swing},{466.939,launched(ice)}});
    a.pose.wind+=.61f*d.w(455.31,458.73,460.53,462.91);
    float bob=d.w(455.24,457.31,458.677,459.081);
    a.pose.chest.z+=bob*3.21f*wave((b-455)*1.53f);
    a.pose.hips.x+=2.17f*bob*wave((b-455)*1.19f);
    a.pose.head.y+=s*2.711f*bob*wave((b-455)*1.413f);
    float angle=curve(b,{{455,0},{456.06,11},{456.841,-7},{457.566,13},{458.42,-9},
             {459,4},{459.641,ice?-19.f:17.f},{460.57,9},{461.217,-17},{462,11},
             {462.63,-16},{463,7},{463.84,14},{464.746,-9},{465.94,ice?19.f:-24.f},{466.37,13},{467,0}});
    float distance=curve(b,{{455,ice?.621f:.639f},{455.97,ice?.577f:.711f},
             {456.771,ice?.611f:.61f},{457.57,.63},{458.441,.517},{459.034,.714},
             {459.53,.717},{460.46,.631},{461.22,.711},{461.709,.587},{462.61,.72},{463.06,.546}});
    float lateral=curve(b,{{455,0},{456.31,.081},{457.817,-.057},{459,.04},{459.941,.177},
                        {460.81,.036},{461.469,-.083},{462.67,.056},{463.03,0}});
    Frame lane=racingLane(b,ice),hub=calendar(b);
    a.parent=lane;a.angle.y=s*(90+angle);
    a.origin=lane.at(-s*distance,.513f*arc(d.u(459.079,460.391)),s*lateral);
    if(b<463.241f){
        float toe=d.s(463.019,462.631),rear=d.s(463.217,462.983);
        V front=planted(b,ice,1),back=planted(b,ice,0);
        float air=arc(d.u(459.081,460.317)),slide=d.w(460.13,460.514,461.719,462.54);
        soleAt(a,lane,1,front,(ice?9:11)+9*slide,-18*slide+21*air+19*d.s(462.631,462.94),toe);
        soleAt(a,lane,0,back,(ice?-31:-24)-24*slide,17*slide+31*air+29*d.s(462.716,463.01),rear);
    }
    // The landing skid has one hand on the moving ground for balance.
    float scrape=d.w(460.181,460.497,460.724,461.17)+d.w(461.413,461.686,461.874,462.147);
    V touchPoint=lane.at(-s*.341f,.061f,.481f);
    d.strike(ice,touchPoint,scrape);
    if(b>462.971f){
        V start=lane.at(-.667f*s,.716f,.031f*s),end=hub.at(summit(ice));
        float elapsed=d.sec-music.sec(463);
        float duration=music.sec(467)-music.sec(463);
        float u=sat(elapsed/duration);
        float rise=ice?2.966f:2.476f;
        V p=lerp(start,end,u)+(Y*rise+Z*(ice?-.273f:.317f))*arc(u);
        float weight=d.s(462.971,463.272);
        float pitch=curve(b,{{463,0},{464.04,ice?17.f:16.f,ice?41.f:0.f},{464.713,ice?87.f:17.f,ice?166.f:0.f},
            {465.577,ice?251.f:36.f,ice?164.f:0.f},{466.147,ice?333.f:17.f,ice?97.f:11.f},{466.94,ice?360.f:0.f}});
        float bank=curve(b,{{463,0},{463.917,ice?17.f:-19.f},{465.119,ice?-21.f:-47.f},
                          {466.09,ice?-14.f:23.f},{466.933,0}});
        auto direction=lerp(lane.x,hub.x,d.s(463,465.7));
        Ax flight=facing(direction*s).yaw(rad(angle*s)).pitch(rad(pitch)).roll(rad(bank));
        V current=a.stage().at(ice?a.pose.pelvis:mirrorX(a.pose.pelvis));
        freeBody(a,lerp(current,p,weight),flight);
    }
    float vocal=d.h(456.294,457.217,458.143)+.98f*d.h(458.39,459.079,459.54);
    vocal+=.63f*d.h(459.97,460.447,461.03)+.39f*d.h(461.764,462.213,462.573);
    vocal+=.911f*d.h(462.667,463.134,463.826)+.951f*d.h(466.241,466.844,467.339);
    focus(a.face,.84f+.159f*bob,.84f,.091f+.83f*vocal,.61f+.36f*d.w(455,457,459.04,459.6)+.367f*d.s(462,463));
    a.face.wide=.691f*d.h(459.041,459.517,460.073)+.43f*d.h(464.191,464.493,465.363);
    a.face.squint=.531f*d.h(455.29,456.06,456.79)+.73f*d.h(460.127,460.619,461.387)+.614f*d.h(462.291,462.77,463.264);
    a.face.blink=d.h(457.834,458.073,458.367)+d.h(459.147,459.31,459.56)+d.h(461.211,461.514,461.767)+.861f*d.h(464.713,465.114,465.419);
    float horizontal=-s*(1.416f*d.w(455,457.07,458.476,459.146)-1.89f*d.w(459.02,459.393,461.393,462.69)+1.94f*d.s(462.794,463.246));
    a.flow=a.stage().inv(lane(horizontal,.491f+.713f*bob-.719f*d.h(462.296,463.091,464.321),.367f*wave(b*.311f)));
}
inline V shunt(float b){
    return rail(b,{{455,finalHold(),{}},{455.843,{.043,1.124,.247},{}},
           {456.71,{-.033,1.203,.216},{}},{457.671,{.017,1.377,.163},{}},
           {458.46,{.021,.973,.139},{}},{459,{.007,1.196,.171},{.021,.216,-.06}}});
}
inline void crescendo(Duo& d){
    d.realm=CORONA;
    float b=d.b;
    auto f=calendar(b);
    raiseTheLock(d,false);raiseTheLock(d,true);
    float hold=d.s(459.187,459.017);
    V at=shunt(b);
    V axis=unit(f.x+f.y*(.07f+.349f*d.h(455.76,456.69,457.93)-.36f*d.h(457,457.6,458.661)));
    V normal=unit(f.z+f.y*(.33f-.84f*d.s(455.19,457.21)));
    interlock(d,f.at(at),axis,normal,hold,d.s(459.093,458.543));
    togetherOn(d,f,at+V{-.006f,-.056f,-.217f},d.w(457.941,458.373,459.014,459.216),0,0,.051f);
    togetherOn(d,f,summitMeet(),d.w(466.681,466.993,467.071,467.411),1,1,.059f);
    V left=d.a.stage().at(mirrorX(d.a.pose.pelvis)+Y*.627f),right=d.beta.stage().at(d.beta.pose.pelvis+Y*.627f);
    float regard=d.w(460.73,461.217,461.831,462.19);
    V lh=lerp(right,sunbird(b).beak(),regard*.391f);
    V rh=lerp(left,moonray(b).brow(),regard*.31f);
    d.a.lookAt={lh,.837f};d.beta.lookAt={rh,.83f*(1-d.w(464.511,464.897,465.716,466.203))};
}
inline void roarNotes(){
    track.add(455,CHIME,-1,.19f,EYESR);
    track.add(455.75,CHIME,1,.34f,EYESL);
    track.add(456,THRUM,0,.643f,MEET);
    track.add(457,THRUM,1,.631f,LCORE);
    track.add(458,THRUM,-1,.767f,RCORE);
    track.add(458.75,AIR,0,.916f,MEET);
    track.add(459,BREAK,0,1.47f,MEET,{},Y);
    track.add(459.5,WING,1,.873f,FIXED,sunbird(459.5f).perch());
    track.add(460,WING,-1,.971f,FIXED,moonDeck(moonray(460)));
    track.add(460.25,STEP,1,.863f,LFOOT);
    track.add(460.5,STEP,-1,.919f,RHEEL);
    track.add(461,TURN,1,.576f,LCORE);
    track.add(461.5,TURN,-1,.68f,RCORE);
    track.add(462,STEP,-1,.93f,RHEEL);
    track.add(462.5,STEP,1,.773f,LFOOT);
    track.add(463,STEP,1,1.24f,LHEEL);
    track.add(463,STEP,-1,1.19f,RHEEL);
    track.add(463.5,AIR,1,.937f,LCORE);
    track.add(464,CAST,1,1.043f,LHAND);
    track.add(464.5,TURN,-1,.89f,RCORE);
    track.add(465,CAST,-1,.817f,RHAND);
    track.add(465.5,TURN,1,.866f,LROOT);
    track.add(466,TURN,-1,.807f,RROOT);
    track.add(466.5,AIR,0,.751f,MEET);
    track.add(467,CRACK,0,1.474f,MEET,{},X);
}
}
