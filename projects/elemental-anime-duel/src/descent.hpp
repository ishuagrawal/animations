#pragma once
#include "updraft.hpp"
namespace Score {
// Gravity brings the pair back to the great calendar. The two paths meet
// at a tangent. The central slab carries the actors after the landing.
constexpr float sunRadius=18.f;
inline float ringAz(float b){
    return curve(b,{{419,68,-1},{423,63,-1.56},{427,53.4,-3.097},
            {429.51,41,-6.613},{432.71,24.51,-4.9},{435.597,10,-4.67},
            {439.317,0},{442.81,-3},{446.13,-1.36},{449.914,1},{452,0}});
}
inline float ringRise(float b){
    return curve(b,{{420,-30},{422,-22.78,5.17},{423.114,-15.93,7.38},
           {425.34,.036,5.67},{427,4.56,1.474},{427.213,4.589,-.56},
           {427.746,4.336},{429,5.621,1.313},{431,8.64,1.216},
           {433.753,11.371,.817},{439,13.417,.124},{441.914,13.487},
           {445,13.243,-.096},{449,13.631},{452,13.477,-.031}});
}
inline Frame calendar(float b){
    float az=rad(ringAz(b));
    return Frame(hor(az)*sunRadius+Y*ringRise(b),basis(az));
}
inline Frame descentSpace(float b){
    auto spring=calendar(b);
    auto phase=upPhase(b);
    spring=Frame(spring.o+Y*.81f,spring.yaw(PI));
    return tween(phase,spring,ss(426.92,427.157,b));
}
inline Pose touchdown(bool ice){
    Pose a=Move::set(ice);
    a.pelvis={.014f,.683f,-.036f};a.hips={8,-24,3};
    a.chest={29,-31,-11};a.head={6,14,3};
    a.leg[1]={{.17f,.091f,.409f},{0,6,0},{.31f,.1f,1}};
    a.leg[0]={{-.206f,.14f,-.432f},{18,-27,-3},{-.37f,-1,.71f}};
    a.arm[1]={{.174f,-.346f,.389f},{.714f,-.61f,.73f},.237f,-16,-7,.717f};
    a.arm[0]={{-.291f,.089f,-.361f},{-.441f,.471f,-1},.197f,43,11,.631f};
    a.wind=1.414f;
    if(ice){
        a.chest={13,18,26};a.head={-4,-16,14};a.hips={14,-11,7};
        a.arm[1]={{.19f,.193f,.443f},{.717f,-.91f,-.33f},.513f,19,3,.731f};
        a.arm[0].reach={-.471f,-.241f,-.191f};
    }
    return a;
}
inline V stepMark(bool ice){return ice?V{1.276f,0,-.096f}:V{-1.231f,0,.097f};}
inline Pose couple(Pose a,bool ice,int type){
    a.arm[0].bend=a.arm[1].bend=0;
    if(type==0){
        a.chest={12,-6,-7};a.hips={7,-27,11};a.head={-9,7,4};
        a.arm[0].reach={.071f,.143f,.489f};
        a.arm[1].reach={-.031f,.179f,.543f};
    }else{
        a.chest={21,-14,9};a.hips={26,-31,-16};a.head={9,13,-14};
        a.arm[0].reach={-.143f,.036f,.614f};a.arm[1].reach={.113f,-.118f,.61f};
    }
    for(auto& arm:a.arm){arm.grip=ice?.069f:.91f;arm.charge=ice?1.f:.719f;}
    return a;
}
inline void forcedFall(Duo& d,bool ice,Frame f){
    using namespace Move;
    auto& a=ice?d.beta:d.a;float b=d.b,s=ice?-1.f:1.f;
    float enter=d.s(419.153,419.481);
    Player motion=a;
    // Catch the ankle, pull the opponent across, then lose the grip as
    // the free leg scissors through. Both hands take the next impact.
    Pose twist=airborne(hook(ice).mirror(),tuck(ice));
    Pose lever=airborne(woundUp(ice),leap(ice));lever.chest.x=14;
    lever.arm[1].grip=.181f;lever.arm[1].bend=0;
    Pose relief=airborne(wide(ice),tuck(ice));relief.head={11,14,-5};
    Pose weightless=airborne(guard(ice,-.39f),leap(ice));weightless.chest={-31,19,-24};if(ice)weightless.arm[0].reach={-.176f,.116f,-.076f};
    Pose gather=windup(ice);gather=airborne(gather,chamber(ice));gather.arm[0].reach={-.314f,.231f,-.121f};
    Pose hit=couple(airborne(ice?push(ice):guard(ice),fly(ice)),ice,ice);
    Pose bear=hit;
    bear.chest=ice?V{43,26,-17}:V{-11,-16,11};bear.head=ice?V{17,-11,9}:V{-21,16,-4};
    bear.leg[0].goal={-.311f,.581f,-.578f};
    Pose thrown=flung(ice);thrown.arm[1].charge=1;thrown.arm[0].grip=.09f;
    Pose carve=airborne(duck(ice),tuck(ice));carve.head={-6,37,-17};
    Pose hang=airborne(wide(ice),leap(ice));
    Pose chop=airborne(hook(ice,-.61f),chamber(ice));chop.arm[1].charge=1;
    Pose prep=airborne(rear(ice),leap(ice));prep.head.x=37;
    Pose flat=touchdown(ice);
    Pose reach=flat;reach.pelvis.y=.814f;reach.arm[0].reach.y=.341f;
    reach.leg[1].angle.x=28;reach.leg[0].goal.z=-.241f;reach.head.x=19;
    if(ice){
        Pose fold=toeSky(true);fold.leg[1].angle={2,0,0};fold.chest={-31,-41,-4};fold.arm[0].reach={-.361f,.067f,-.229f};
        Pose flex=chamber(true);flex.arm[1].reach={.319f,.019f,.347f};
        Pose counter=toeSky(true).mirror();counter.leg[0].charge=1;
        counter.leg[0].goal={-.08f,1.09f,.711f};counter.arm[1].reach={.271f,-.447f,-.19f};
        Pose brace=airborne(direction(true),tuck(true));brace.arm[1].reach={.384f,.197f,.336f};
        motion.pose=chain(b,{{419.161,fold},{419.614,flex},{420.11,twist},{420.48,lever},
                 {420.937,counter},{421.286,carve},{421.78,relief},{422.146,brace},{422.638,gather},
                 {422.987,hit},{423.369,bear},{423.944,downRush(true)},{424.316,prep},
                 {424.91,carve},{425.417,hang},{425.93,chop},{426.49,leap(true)},{426.91,reach},{426.995,flat}});
    }else{
        Pose pull=airborne(rear(false),chamber(false));
        pull.arm[1].grip=.83f;pull.arm[1].bend=0;pull.chest.y=33;pull.arm[0].reach={-.117f,.41f,.094f};
        Pose dodge=airborne(slip(false,-1),tuck(false));
        dodge.chest={-41,-9,-31};dodge.head={-26,0,-8};
        motion.pose=chain(b,{{419.219,weightless},{419.62,lever},{420.123,pull},{420.444,twist},
                {420.95,dodge},{421.314,thrown},{421.76,hang},{422.253,carve},{422.611,weightless},
                {422.987,hit},{423.34,bear},{423.883,thrown},{424.417,carve},
                {424.931,chop},{425.477,hang},{426.08,downRush(false)},{426.466,prep},{426.87,reach},{426.995,flat}});
    }
    float half=curve(b,{{419.21,ice?.856f:.666f},{419.513,ice?.791f:.64f,-.39},
               {420.166,ice?.542f:.593f,-.04},{420.436,ice?.496f:.546f},{420.94,.731,.36},{421.547,1.278,1.047},
               {421.994,1.473},{422.611,1.137,-1.67},{422.993,ice?.759f:.674f},
               {423.346,ice?.611f:.604f},{424.13,ice?.431f:1.29f},
               {424.985,ice?.807f:1.478f,.34f},{426.241,ice?1.417f:1.176f},
               {427,ice?1.276f:1.231f}});
    float y=curve(b,{{419.211,-.201},{419.63,-.157},{420.146,.241,.317},
               {420.87,-.14,-.536},{421.719,-.341},{422.31,-.24,.239},{423,-.011},
               {423.393,-.141},{424.241,-.686},{425.381,-.916},{426.649,-.174,.647},{427,0}});
    float z=curve(b,{{419.217,.131},{419.669,.18},{420.14,-.277,-.46},{420.636,-.331},
               {421.13,.012,.537},{421.976,.461},{422.526,-.087},{423,0},
               {423.33,-.031},{424.479,.631},{425.381,.286,-.61},{426.164,-.166},{427,.1}});
    V waist=f.at(-s*half,s*y-.047f+.164f*d.h(424.211,425.271,426.26),s*z);
    float pitch=ice?
       curve(b,{{419.226,0},{419.86,33},{420.431,-23,-137},{421.12,-99,-221},
               {421.733,-308,-211},{422.394,-373},{422.967,-360},{423.591,-329},
               {424.2,-367,-123},{425.011,-571,-276},{426.146,-713,-33},{427,-720}}):
       curve(b,{{419.213,0},{419.61,-9},{420.21,16},{420.971,-27},{421.493,-76,-139},
             {421.98,-257,-319},{422.62,-367},{423,-360},{423.77,-387,-137},
             {424.68,-614,-245},{425.31,-701,-49},{426.184,-750},{427,-720}});
    float heading=ice?
       curve(b,{{419.211,-16,-121},{419.63,-53},{420.347,-163,-131},
               {421.089,-296,-171},{421.867,-394},{422.43,-327},{423,-360},
               {424.03,-329},{425.147,-402},{426.337,-341},{427,-360}}):
       curve(b,{{419.139,0},{419.97,17},{420.487,-24},{421.237,26},{422.174,-33},
               {423,0},{423.883,-17},{424.651,73,154},{425.46,282,214},{426.4,388},{427,360}});
    float tilt=s*curve(b,{{419.217,0},{420.04,-31},{420.834,21},{421.764,-39},{422.337,23},
                     {423,0},{423.819,-19},{424.419,41},{425.33,-31},{426.16,29},{427,0}});
    Ax attitude=f.yaw(rad(s*90+heading)).pitch(rad(pitch)).roll(rad(tilt));
    auto landing=f.offset(stepMark(ice)-Y*.81f,basis(rad(s*90)));
    float feet=d.s(426.41,426.967);
    waist=lerp(waist,landing.at(ice?flat.pelvis:mirrorX(flat.pelvis)),feet*.83f);
    freeBody(motion,waist,attitude);
    motion.origin=lerp(motion.origin,landing.o,d.s(426.663,427));
    float shout=d.h(419.716,420.393,420.967)+.466f*d.h(420.67,421.21,421.609)+d.h(422.468,423.161,423.857)
            +.871f*d.h(424.57,425.194,426.014)+.579f*d.s(426.63,427.19);
    focus(motion.face,.931f,.877f,.056f+.836f*shout,.993f);
    motion.face.wide=.691f*d.h(420.186,420.84,421.346)+.743f*d.h(423.784,424.133,424.816);
    motion.face.blink=d.h(421.283,421.641,421.986)+d.h(423.336,423.776,424.12);
    motion.face.squint=.471f*d.h(424.773,425.346,425.84);
    V head=lerp(f.at(s*half,.543f-s*y,-s*z),calendar(b).o,d.w(424.04,424.66,426.357,427.13));
    motion.lookAt={head,.743f};
    motion.flow=attitude.inv(lerp(V{-1.319f,-.76f,.616f},V{.551f,1.49f,-.319f},d.s(420.686,423.37)));
    motion.pose.wind+=.24f;
    if(enter<1){
        a.pose=mixPose(a.pose,motion.pose,enter);
        V average=lerp(a.origin+a.stage()(a.ice?a.pose.pelvis:mirrorX(a.pose.pelvis)),waist,enter);
        freeBody(a,average,tween(a.stage(),motion.stage(),enter));
        a.lookAt.p=lerp(a.lookAt.p,motion.lookAt.p,enter);
        a.flow=lerp(a.flow,motion.flow,enter);
        a.face.mouth=lerp(a.face.mouth,motion.face.mouth,enter);
        a.face.squint=lerp(a.face.squint,motion.face.squint,enter);
    }else a=motion;
}
inline void descent(Duo& d){
    float b=d.b;d.realm=CORONA;
    if(b<=419.486f)updraft(d);
    Frame field=descentSpace(b);
    forcedFall(d,false,field);forcedFall(d,true,field);
    // Sun guides the ankle over his shoulder. The other heel breaks the
    // grip. A step of the accompanying woodwinds is left empty for flight.
    float k=d.w(419.239,419.471,420.313,420.69);
    V lock=field.at(-.116f+.291f*d.s(419.637,420.39),.157f+.305f*d.s(419.349,420.07),.147f-.292f*d.s(419.71,420.391));
    float w=d.s(420.641,420.272);
    if(b<419.48f)lock=lerp(field.at(-.093f-.116f*d.s(419,419.317),.343f-.197f*d.s(419,419.317),.141f),lock,k);
    if(b<420.71f){
        d.strike(false,lock-field.x*.053f,w);
        d.boot(true,lock+field.x*(.201f-.157f*d.s(419.279,419.719))+field.y*.023f,w);
    }
    float palms=d.w(422.619,422.974,423.304,423.699);
    for(int i:{0,1}){
        V p=field.at(-.014f-.171f*d.s(423,423.52),.386f+.047f*i-.211f*d.s(423,423.706),(2*i-1)*.176f);
        d.strike(false,p-field.x*.053f,palms,i);
        d.strike(true,p+field.x*.053f,palms,i);
    }
}
inline void descentNotes(){
    track.add(419.75,TURN,1,.836f,LHAND);
    track.add(420.5,TURN,-1,.891f,RROOT);
    track.add(421,AIR,-1,.928f,RHEEL);
    track.add(421.5,TURN,1,.661f,LCORE);
    track.add(422,THRUM,-1,.743f,RHAND);
    track.add(422.5,AIR,-1,.861f,RBACK);
    track.add(423,CRACK,0,1.41f,MEET,{},-Y);
    track.add(424,DIVE,-1,1.141f,RCORE);
    track.add(424.5,TURN,1,.661f,LCORE);
    track.add(425,CAST,1,1.16f,LHAND,{},-Y);
    track.add(425.5,SURF,0,.743f,FIXED,calendar(425.5f).o,Y);
    track.add(426,AIR,1,.916f,LFOOT);
    track.add(427,BREAK,0,1.33f,FIXED,calendar(427).o,Y);
}
}
