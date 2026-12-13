#pragma once
#include "aphelion.hpp"

namespace Score {
// When the light goes out they have four last accents. Sun's arc misses,
// Tide drives underneath, Sun tries to come down from above, Tide checks
// him and pivots. The momentum of the winning contact carries Sun onto
// the slab damaged in the previous phrase.
inline V lowCheck(){return {-.26f,.839f,.207f};}
inline V highCheck(){return {.061f,1.59f,.133f};}
inline V measureMark(){return {-.439f,1.073f,.143f};}
inline Pose blunt(bool ice){
    Pose p=Move::guard(ice,.11f);
    p.pelvis={.021f,.651f,0};p.chest={19,-16,-13};p.head={9,13,4};
    p.arm[0].reach={-.104f,-.121f,.29f};p.arm[0].grip=.763f;
    p.arm[1].grip=ice?.317f:.917f;p.arm[1].bend=0;p.wind=.81f;
    return p;
}
inline Pose checked(bool ice){
    auto p=Move::guard(ice,.74f);
    p.pelvis={-.013f,ice?.64f:.834f,.019f};p.hips={13,-19,ice?-7.f:13.f};
    p.chest=ice?V{13,-29,19}:V{24,-31,-23};
    p.head=ice?V{-28,11,-9}:V{11,3,14};
    p.arm[1]={{.127f,.429f,.271f},{.817f,.071f,.377f},ice?.163f:.981f,-19,0,.21f};
    p.arm[0]={{-.291f,-.179f,-.271f},{-.61f,-.611f,-.791f},ice?.246f:.71f,3,0,.153f};
    if(ice){
        p.arm[0].reach={-.091f,.41f,.139f};p.arm[0].pole={-.821f,.117f,.391f};
    }
    p.wind=.717f;
    return p;
}
inline Pose atDecision(bool ice){
    using namespace Move;
    Pose p=ice?kick(true,.231f):guard(false,.163f);
    if(ice){
        p.pelvis={.013f,.911f,-.019f};
        p.chest={-23,-47,-16};p.hips={-7,-33,11};p.head={4,14,-14};
        p.arm[1].reach={.39f,-.19f,-.319f};p.arm[1].grip=.14f;p.arm[1].bend=0;
        p.arm[0].reach={-.129f,.157f,.296f};p.arm[0].grip=.176f;
        p.leg[1].angle={9,7,-6};p.leg[1].charge=.37f;
    }else{
        p.pelvis={.071f,.718f,0};p.hips={-3,-9,3};
        p.chest={11,9,-16};p.head={11,-17,7};
        p.arm[0].reach={-.384f,.159f,-.21f};p.arm[0].grip=.229f;
        p.arm[1].reach={.419f,.351f,-.217f};p.arm[1].grip=.081f;p.arm[1].bend=-11;
        p.arm[1].pole={.716f,.246f,-.64f};
    }
    p.wind=.951f;return p;
}
inline void lastAccent(Duo& d,Frame f,bool ice){
    using namespace Move;
    float b=d.b,s=ice?-1:1;
    Player& a=ice?d.beta:d.a;
    Pose start=pendulum(ice);
    Pose press=start;
    press.pelvis.y-=.064f;press.chest.x+=9;press.head.x+=4;
    Pose peel=stagger(ice,1);
    peel.pelvis={-.039f,.599f,-.027f};
    peel.hips={-9,21,17};peel.chest={-27,47,24};peel.head={-17,3,29};
    peel.arm[1].reach={.473f,.341f,.133f};peel.arm[1].grip=.119f;
    peel.arm[0].reach={-.441f,-.131f,-.371f};
    Pose guardLow=blunt(ice);
    guardLow.chest={33,13,26};guardLow.head={23,-21,-19};
    guardLow.arm[0].reach={-.364f,-.127f,-.414f};guardLow.pelvis.y=.416f;
    guardLow.arm[1].charge=.13f;
    Pose roll=guardLow;
    roll.chest={49,-23,27};roll.head={-3,11,27};roll.pelvis={.011f,.397f,-.067f};
    roll.arm[1].reach={.177f,-.277f,.33f};roll.arm[1].grip=.23f;
    roll.arm[0].reach={-.347f,-.273f,-.117f};
    Pose arcIn=rear(ice);arcIn.chest={21,57,-13};arcIn.hips={14,22,-13};
    arcIn.pelvis={.093f,.671f,.0f};arcIn.head={13,-24,7};
    arcIn.arm[1].reach={.431f,.193f,-.311f};arcIn.arm[1].bend=0;
    arcIn.arm[0].reach={-.171f,.096f,.337f};arcIn.arm[1].grip=.971f;
    Pose hookOut=hook(false,.91f);
    hookOut.pelvis={.117f,.711f,.071f};hookOut.chest={11,-51,-13};hookOut.head={23,7,18};
    hookOut.arm[1].reach={.391f,.147f,.401f};
    hookOut.arm[0].reach={-.397f,-.117f,-.246f};
    Pose cut=hookOut;cut.chest={16,-63,-9};cut.head={37,13,9};
    cut.arm[1].reach={-.167f,.071f,.57f};cut.hips.y=-47;
    Pose through=cut;through.chest={26,-89,19};through.head={33,27,21};
    through.arm[1].reach={-.41f,.041f,.461f};through.pelvis.y=.637f;
    Pose under=guardLow;under.chest={24,47,-16};under.head={-21,-21,6};
    under.arm[1].reach={.37f,-.171f,-.369f};under.arm[1].grip=.761f;
    under.arm[0].reach={-.014f,.267f,.37f};
    Pose palm=blunt(true);palm.pelvis={.031f,.473f,.049f};
    palm.chest={19,-37,4};palm.hips={7,-27,13};palm.head={-11,13,-3};
    palm.arm[1].grip=.41f;palm.arm[1].reach={.126f,-.147f,.617f};
    palm.arm[0].reach={-.317f,.113f,-.359f};
    Pose check=blunt(false);
    check.chest={24,29,7};check.head={26,-7,6};
    check.arm[0].grip=.291f;check.arm[0].reach={.131f,-.291f,.347f};
    check.arm[0].pole={-.471f,-.717f,-.413f};
    check.arm[1].reach={.243f,-.19f,-.251f};check.arm[1].grip=.879f;
    Pose sway=check;sway.chest={11,39,21};sway.head={-3,-11,14};
    sway.arm[0].reach={.071f,-.131f,.164f};sway.pelvis.y=.549f;
    Pose drive=palm;drive.pelvis.y=.617f;drive.chest={23,-61,23};
    drive.arm[1].reach.y=.177f;drive.arm[1].grip=.149f;
    Pose read=blunt(true);read.chest={3,14,4};read.head={-31,-7,-17};
    read.pelvis.y=.53f;read.arm[0].grip=.33f;read.arm[1].grip=.19f;
    read.arm[1].reach={.091f,.317f,.107f};
    Pose lift=blunt(false);lift.pelvis.y=.791f;
    lift.chest={-14,44,11};lift.head={14,-14,-7};lift.hips={-.3f,31,-11};
    lift.arm[1].reach={.373f,.381f,-.317f};lift.arm[1].pole={.713f,.431f,-.21f};
    lift.arm[0].reach={-.146f,-.131f,.341f};
    Pose high=lift;high.pelvis.y=.974f;high.chest={-3,11,-13};
    high.arm[1].reach={.164f,.617f,-.033f};
    high.arm[0].reach={-.346f,-.191f,-.121f};high.head={27,4,-9};
    Pose overhead=checked(ice);
    Pose dip=overhead;dip.pelvis.y-=.132f;dip.chest.x+=9;
    dip.head.x+=17;dip.arm[1].grip=.179f;
    Pose open=stagger(false,-1);open.pelvis={.011f,.777f,.021f};
    open.head={-21,-21,23};open.chest={-14,13,21};
    open.arm[1].reach={.323f,.39f,.207f};open.arm[1].grip=.26f;
    open.arm[0].reach={-.411f,-.146f,-.134f};
    Pose spread=open;spread.head={-1,-7,26};spread.chest={-6,19,-21};
    spread.arm[1].reach={.571f,.211f,-.131f};spread.arm[1].grip=.091f;
    spread.arm[0].reach={-.491f,.11f,-.131f};
    Pose block=chamber(true);block.pelvis={.039f,.717f,.074f};
    block.hips={9,13,-11};block.chest={24,26,23};block.head={13,7,24};
    block.arm[1].grip=.241f;block.arm[0].grip=.114f;
    block.arm[1].reach={.116f,.497f,.197f};block.arm[0].reach={-.273f,.141f,.141f};
    block.leg[1].goal={.127f,.471f,.231f};block.leg[1].angle.x=51;
    Pose chambered=chamber(true);chambered.chest={-6,-21,29};
    chambered.head={3,-19,14};chambered.arm[0].grip=.091f;
    chambered.arm[1].reach={.367f,.263f,.147f};chambered.arm[1].grip=.14f;
    chambered.leg[1].goal={.233f,.879f,.116f};chambered.leg[1].angle.x=37;
    Pose win=atDecision(ice);
    if(ice){
        a.pose=chain(b,{{475,start},{475.221,press},{475.703,peel},{476.17,guardLow},{476.66,blunt(true)},
            {477.061,roll},{477.553,roll},{478.244,under},{478.611,under},{479,palm},{479.361,drive},
            {479.821,guardLow},{480.397,read},{480.621,read},{481,overhead},{481.34,dip},
            {481.986,block},{482.514,chambered},{483,win}});
    }else{
        a.pose=chain(b,{{475,start},{475.21,press},{475.681,peel},{476.092,guardLow},{476.423,arcIn},
            {476.791,hookOut},{477.106,cut},{477.677,through},{478.149,blunt(false)},
            {478.6,guardLow},{479,check},{479.34,sway},{479.771,guardLow},{480.161,lift},
            {480.59,high},{481,overhead},{481.327,dip},{481.947,open},{482.447,spread},{483,win}});
    }
    float x=ice?curve(b,{{475,.673},{475.167,.616},{475.82,1.129},{476.47,.941,-.391},
          {477,.677,-.361},{477.591,.581},{478.113,.617},{478.61,.511,-.596},{479.174,.283},
          {479.633,.514},{480.216,.654},{481.044,.547},{481.371,.624},{482.073,.681},
          {482.613,.623,-.293},{483,.573,-.074}}):
          curve(b,{{475,-.691},{475.193,-.639},{475.813,-1.124},{476.26,-.961,.647},
          {476.907,-.619,.62},{477.327,-.429},{478.127,-.58},{478.85,-.611},{479.39,-.834},
          {479.756,-.781,.27},{480.46,-.47,.24},{481,-.443},{481.414,-.394},
          {482.241,-.611,-.073},{483,-.588,.03}});
    float twist=ice?curve(b,{{475,0},{475.74,-19},{476.479,16},{477.016,9},
          {477.77,-31},{478.276,-19},{479.091,11},{479.497,-9},{480.471,24},
          {481.073,0},{481.437,-9},{482.041,16},{482.673,-17},{483,2}}):
          curve(b,{{475,0},{475.61,21},{476.19,-17},{476.551,-34},
          {477.147,19,43},{477.514,39},{478.319,4},{479.114,-17},{479.663,-36},
          {480.27,-13},{481.141,7},{481.573,-11},{482.314,24},{483,0}});
    float z=ice?curve(b,{{475,-.031},{475.79,.07},{476.592,.213},{477.185,.067,-.41},
          {477.96,-.239},{478.507,-.117,.279},{479.176,.103},{480.391,-.109},
          {481.137,-.073},{481.821,-.27},{482.457,-.133},{483,-.063}}):
          curve(b,{{475,.031},{475.813,.147},{476.471,.346},{477,.37,-.23},
          {477.646,.186,-.191},{478.379,-.013},{479,.033},{479.714,-.121},
          {480.613,.166},{481,.019},{481.73,.19},{482.413,.04},{483,.027}});
    a.origin=f.at(x,0,z);
    a.parent=f;
    a.angle.y=s*90+twist;
    float returnTime=ice?476.19f:475.996f;
    for(int j:{0,1}){
        V foot=slabFoot(ice,j);
        float pitch=j?0:23*d.h(474.38,474.926,475.69);
        float yaw=j?(ice?11:14):(ice?-31:-23);
        auto step=[&](float from,float to,V next,float lift,float roll){
            float q=d.s(from,to);
            foot=lerp(foot,next,q);
            foot.y+=arc(q)*lift;
            pitch+=arc(q)*roll;
        };
        if(j){
            step(475.179,475.836,{-s*.677f,0,ice?.317f:.381f},.141f,11);
        }else{
            step(475.287,returnTime,{-s*(ice?1.509f:1.374f),0,ice?-.117f:.041f},.094f,-13);
        }
        if(ice){
            if(j){
                step(476.416,477,{.231f,0,.136f},.144f,14);
                step(478.119,478.761,{.011f,0,.051f},.187f,19);
                step(479.361,480.091,{.194f,0,.113f},.146f,9);
                yaw+=31*d.h(476.733,477.613,478.741);
                soleAt(a,f,j,foot,yaw,pitch+23*d.h(481.17,481.61,482.09),d.s(482.026,481.336));
            }else{
                step(477.087,477.863,{1.016f,0,-.39f},.214f,19);
                step(478.791,479.371,{.917f,0,-.236f},.16f,17);
                step(480.131,480.738,{.979f,0,-.31f},.117f,14);
                step(481.173,481.659,{.733f,0,-.167f},.071f,7);
                yaw+=-29*d.s(481.44,482.893);
                pitch+=18*d.h(478.349,478.771,479.354);
                soleAt(a,f,j,foot,yaw,pitch);
            }
        }else{
            if(j){
                step(476.076,476.83,{-.12f,0,.619f},.157f,19);
                step(477.706,478.437,{-.416f,0,.387f},.176f,17);
                step(479.707,480.427,{-.213f,0,.267f},.219f,21);
                step(481.833,482.714,{-.291f,0,.239f},.122f,-9);
                pitch+=14*d.h(480.207,480.696,481.247);
                yaw-=26*d.h(476.491,477.597,478.147);
            }else{
                step(476.552,477.191,{-.816f,0,-.073f},.224f,21);
                step(478.486,479.291,{-1.201f,0,-.223f},.146f,16);
                step(479.921,480.531,{-.821f,0,-.197f},.164f,17);
                step(481.434,482.118,{-1.096f,0,-.241f},.103f,-11);
                pitch+=33*d.h(476.11,476.64,477.31)+23*d.h(480.147,480.591,481.096);
            }
            soleAt(a,f,j,foot,yaw,pitch);
        }
    }
    float clear=d.s(475.117,476.213);
    for(auto& arm:a.pose.arm)arm.charge*=1-.894f*clear;
    for(auto& foot:a.pose.leg)foot.charge*=1-.891f*clear;
    float grunt=ice?d.h(478.579,479.056,479.559)+d.h(482.471,482.933,483.516):
               d.h(476.61,477.077,477.597)+d.h(480.476,480.986,481.479);
    grunt+=.47f*d.h(479.127,479.417,479.743)+.361f*d.h(481.076,481.393,481.73);
    focus(a.face,.943f,.77f,.051f+.791f*grunt+.819f*d.s(475.471,474.941),.91f-.437f*clear);
    a.face.squint=.83f*d.h(475.083,475.31,475.936)+.41f*d.h(478.643,479.117,479.661)+.73f*d.h(481.03,481.349,481.783);
    a.face.blink=d.h(475.219,475.439,475.839)+d.h(477.376,477.633,477.846)
             +d.h(479.317,479.516,479.769);
    a.face.wide=ice?.741f*d.h(479.741,480.431,480.991):
          .69f*d.h(477.433,477.919,478.61)+.997f*d.s(481.813,482.621);
    a.flow=a.stage().inv(f(-s*(1.236f+2.113f*d.h(475,475.666,476.171))+.79f*wave(b),
                  .716f+1.073f*d.h(475.097,475.34,476.614),.93f*wave(.477f*b)));
}
inline void finishKick(Duo& d,Frame f){
    const auto& foot=d.beta.pose.leg[1];
    V at=measureMark()+V{-.37f,-.116f,.09f}*clamp(d.b-483,-.181f,.31f);
    Ax axis=d.beta.stage()*euler(foot.angle);
    at.x+=.129f*d.s(483.009,483.204);
    d.boot(true,f.at(at)-axis(0,-.04f,.177f),d.w(482.604,482.989,483.176,483.517));
}
inline void terminus(Duo& d){
    float b=d.b;
    d.realm=CORONA;
    Frame f=calendar(b);
    lastAccent(d,f,false);lastAccent(d,f,true);
    togetherOn(d,f,farClash(),d.s(475.501,475.237),1,1,.053f+.14f*d.s(475.17,475.473));
    V check=lowCheck()+V{-.346f,.197f,-.11f}*clamp(b-479,-.231f,.316f);
    togetherOn(d,f,check,d.w(478.664,478.969,479.109,479.497),0,1,.057f);
    V high=highCheck()+V{.316f,-.61f,.034f}*clamp(b-481,-.241f,.263f);
    high+=V{-.196f,.259f,.179f}*d.s(481.243,481.991);
    togetherOn(d,f,high,d.w(480.676,480.984,481.243,481.631),1,1,.047f);
    d.strike(true,f.at(high+V{.107f,-.096f,-.103f}),d.w(480.811,481,481.097,481.431),0);
    finishKick(d,f);
    auto point=[&](Player& p){
        return p.stage().at((p.ice?p.pose.pelvis:mirrorX(p.pose.pelvis))+Y*.49f);
    };
    d.a.lookAt={point(d.beta),.851f};d.beta.lookAt={point(d.a),.856f};
}
inline void finalExchangeNotes(){
    track.add(475.5,SURF,0,.737f,MEET);
    track.add(476,STEP,1,.793f,LHEEL);
    track.add(476.5,TURN,1,.739f,LROOT);
    track.add(477,AIR,1,1.39f,LHAND);
    track.add(477.5,TURN,-1,.957f,RROOT);
    track.add(478,STEP,-1,.83f,RHEEL);
    track.add(478.5,AIR,1,.71f,LBACK);
    track.add(479,HIT,-1,1.063f,RHAND,{},unit({-1,.21f,0}));
    track.add(479.5,STEP,1,.617f,LHEEL);
    track.add(480,TURN,1,.786f,LROOT);
    track.add(480.5,AIR,1,.923f,LHAND);
    track.add(481,HIT,1,1.199f,LHAND,{},-Y);
    track.add(481.5,STEP,-1,.643f,RHEEL);
    track.add(482,TURN,-1,.711f,RCORE);
    track.add(482.5,AIR,-1,.917f,RFOOT);
    track.add(483,BREAK,-1,1.381f,RFOOT,{},unit({-1,.174f,.031f}));
}
}
