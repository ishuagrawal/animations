#pragma once
#include "crescendo.hpp"

namespace Score {
// The full-band chords are far enough apart to carry whole exchanges:
// recoil, turn and a second attack. Use a different trajectory after each
// collision. Both sides must be at the same place on the accent.
inline V heelOnGuard(){return {.379f,2.607f,-.523f};}
inline V hotStone(){return {-.517f,.071f,.127f};}
inline V braceBlock(){return {-.247f,1.174f,.117f};}
inline V farClash(){return {.013f,1.247f,.107f};}
inline V slabFoot(bool ice,int leg){
    return ice?(leg?V{.306f,0,.199f}:V{1.239f,0,-.287f}):
               (leg?V{-.337f,0,.273f}:V{-1.333f,0,-.197f});
}
inline Pose pendulum(bool ice){
    Pose p=Move::push(ice);
    p.pelvis={.013f,.657f,.017f};p.hips={7,-23,-6};
    p.chest={17,-26,-17};p.head={-6,19,-7};
    p.arm[1].grip=ice?.13f:.86f;p.arm[1].bend=0;p.arm[1].charge=.67f;
    p.arm[0].reach={-.347f,-.079f,-.271f};p.arm[0].pole={-.743f,-.873f,-.747f};
    p.arm[0].grip=.153f;p.arm[0].charge=.226f;p.wind=.873f;
    return p;
}
inline Pose compression(bool ice){
    using namespace Move;
    Pose p=launched(ice);p.chest={24,-33,11};
    p.arm[0].reach={-.217f,-.311f,-.274f};
    p.head={13,9,7};p.leg[1].goal.y=.617f;
    return p;
}
inline void attackInAir(Duo& d,const Frame& f){
    using namespace Move;
    float b=d.b;
    Player& l=d.a;Player& r=d.beta;
    Pose flip=tuck(false);
    flip.arm[1].reach={.229f,.113f,.259f};flip.arm[1].charge=.331f;
    flip.arm[0].reach={-.319f,-.137f,.141f};
    Pose tucked=flip;tucked.chest={49,16,-21};tucked.head={37,-9,-11};
    tucked.leg[1].goal={.237f,.486f,.141f};tucked.leg[1].angle.x=67;
    tucked.arm[0].reach={-.093f,.034f,.248f};
    Pose cock=chamber(false);
    cock.pelvis.y=.781f;cock.leg[1].charge=.83f;cock.arm[1].grip=.09f;
    cock.arm[0].reach={-.431f,.073f,-.229f};
    cock.head={27,11,17};cock.leg[0].goal={-.11f,.391f,-.491f};
    cock.leg[0].angle.x=67;
    Pose heel=kick(false);heel.pelvis.y=.793f;
    heel.chest={-24,-31,-21};heel.head={16,14,3};heel.hips={-4,-23,11};
    heel.leg[1].angle={19,7,1};heel.leg[1].goal={.127f,.419f,.737f};
    heel.leg[0].goal={-.236f,.392f,-.571f};heel.leg[0].angle.x=61;
    heel.arm[0].reach={-.321f,-.163f,-.311f};heel.arm[1].reach={.391f,.174f,.033f};
    Pose bounce=airborne(stagger(false),leap(false));
    bounce.arm[1].reach={.144f,.486f,-.071f};bounce.arm[1].charge=.887f;
    bounce.arm[1].grip=.17f;bounce.head={-17,-11,9};
    bounce.chest={-23,24,-21};bounce.pelvis.y=.631f;
    Pose lit=airborne(bounce,tuck(false));
    lit.chest={-7,43,-6};lit.head={-21,-17,4};lit.arm[1].reach={.151f,.473f,-.341f};
    lit.arm[1].grip=.061f;lit.arm[1].charge=1;lit.arm[1].bend=0;
    lit.arm[0].reach={-.31f,-.264f,.146f};
    Pose drop=lit;drop.head={21,-19,11};drop.arm[1].grip=.941f;
    drop.chest={23,29,-41};drop.arm[1].reach={.261f,.124f,-.387f};
    drop.leg[1].goal={.131f,.174f,.317f};drop.leg[1].angle.x=39;
    Pose drive=drop;drive.chest={34,-11,4};drive.hips.x=11;
    drive.arm[1].reach={-.104f,-.274f,.367f};
    drive.leg[0].goal={-.246f,.199f,-.447f};drive.leg[0].angle.x=21;
    Pose low=crackedStone(false);
    low.head={23,24,13};low.arm[0].reach={-.379f,.164f,-.276f};
    low.leg[1].goal={.157f,.091f,.381f};low.leg[1].angle={0,12,0};
    l.pose=chain(b,{{467,launched(false)},{467.186,compression(false)},{467.563,flip},
             {468.164,tucked},{468.49,cock},{468.996,heel},{469.291,heel},{469.703,bounce},
             {470.087,lit},{470.483,drop},{470.766,drive},{471.02,low}});
    Pose thrown=airborne(stagger(true),fly(true));thrown.arm[1].grip=.143f;
    thrown.chest={-16,29,17};thrown.head={-31,-1,21};thrown.pelvis.y=.687f;
    thrown.leg[0].goal={-.237f,.339f,-.369f};thrown.leg[1].goal={.113f,.31f,.431f};
    Pose recovery=airborne(guard(true),tuck(true));
    recovery.head={-21,16,7};recovery.chest={17,-39,-19};
    recovery.arm[0].reach={-.367f,.117f,-.131f};recovery.arm[1].charge=.89f;
    Pose check=airborne(guard(true,1),leap(true));
    check.arm[1].bend=0;check.arm[0].bend=0;check.arm[0].grip=.13f;
    check.arm[1].grip=.173f;check.arm[1].pole={.741f,-.713f,.17f};check.arm[0].pole={-.64f,-.69f,-.21f};
    check.arm[0].charge=.863f;check.pelvis.y=.747f;
    check.chest={-3,-16,-13};check.head={-21,3,-9};
    check.leg[1].goal={.193f,.234f,.311f};check.leg[1].angle.x=31;
    Pose recoil=check;recoil.head={-21,-9,11};recoil.chest={-21,9,22};
    recoil.arm[1].reach={.287f,.343f,.156f};recoil.arm[0].reach={-.17f,.297f,.19f};
    recoil.pelvis.y=.591f;
    recoil.leg[0].goal={-.19f,.128f,-.489f};recoil.leg[1].angle.x=13;
    Pose scoop=crackedStone(true);scoop.head={-11,-19,-13};scoop.chest={34,41,14};
    scoop.arm[0].reach={-.201f,-.417f,.134f};scoop.arm[1].reach={.334f,.379f,-.16f};
    scoop.arm[1].grip=.069f;scoop.arm[0].bend=0;
    Pose ward=guard(true,.39f);ward.chest={14,-43,17};ward.arm[1].grip=.141f;
    ward.pelvis={.037f,.537f,.016f};ward.head={-27,27,3};
    ward.arm[0].reach={-.136f,-.277f,-.33f};
    Pose bend=duck(true);bend.chest={33,-39,26};bend.head={6,-4,-14};
    bend.pelvis={.043f,.449f,-.041f};
    bend.arm[1].grip=.17f;bend.arm[1].bend=0;bend.arm[1].reach={-.071f,.234f,.313f};bend.arm[1].charge=.61f;
    r.pose=chain(b,{{467,launched(true)},{467.22,compression(true)},{467.684,thrown},{468.214,recovery},
            {468.58,check},{469.056,check},{469.396,recoil},{469.837,scoop},
            {470.371,ward},{471.017,bend}});
    V lp=rail(b,{{467,summit(false),{1.32,-.963,.391}},{467.213,{-.879,3.164,-1.061},{-.681,.039,.21}},
          {467.693,{-1.036,3.346,-.873},{.09,.24,.447}},{468.203,{-.813,3.393,-.717},{.31,-.271,.197}},
          {468.991,{-.394,2.909,-.543},{.19,-.81,.316}},{469.289,{-.543,2.863,-.399},{-.77,.329,.197}},
          {469.774,{-1.053,2.896,-.137},{-.73,-.41,.11}},{470.187,{-1.23,2.483,-.116},{.13,-1.53,.047}},
          {470.643,{-1.007,1.521,-.079},{.446,-2.991,.076}},
          {471,{-.93,.361,-.041},{.03,-2.96,.07}}});
    V rp=rail(b,{{467,summit(true),{-1.61,-.961,.071}},{467.236,{.804,3.076,-1.287},{.471,-.416,.386}},
          {467.784,{1.013,2.871,-.931},{.141,-.427,.63}},{468.37,{.893,2.617,-.766},{-.311,-.676,.31}},
          {469,{.713,1.971,-.683},{.04,-1.064,.31}},
          {469.21,{.81,1.696,-.59},{.967,-1.89,.673}},
          {469.663,{1.343,.771,-.326},{.869,-1.71,.211}},
          {469.886,{1.456,.446,-.31},{.31,.089,.123}},{470.31,{1.506,.496,-.33},{}},
          {471,{1.31,.451,-.261},{-.21,-.03,.06}}});
    float flipAngle=curve(b,{{467,0},{467.28,-17},{467.697,57,273},
               {468.23,206,241},{468.517,293,257},{469.017,368,31},
               {469.266,373},{469.837,331},{470.23,343,39},{470.61,368},{470.951,360}});
    float yaw=curve(b,{{467,0},{467.386,14},{468.194,49},{468.996,3},{469.671,-24},
               {470.294,17},{470.714,-11},{471,0}});
    float roll=curve(b,{{467,0},{467.611,-21},{468.079,-39},{468.977,7},{469.711,21},{470.76,-11},{471,0}});
    Ax jump=f.yaw(rad(90+yaw)).pitch(rad(flipAngle)).roll(rad(roll));
    float turn=curve(b,{{467,0},{467.711,-33},{468.237,19},{469,0},{469.61,-9},{470,16},{471,0}});
    float rock=curve(b,{{467,0},{467.561,19},{468.31,-16},{469.091,0},{469.459,13},{469.819,0}});
    Ax guardAngle=f.yaw(rad(-90+turn)).roll(rad(rock));
    freeBody(l,f.at(lp),jump);freeBody(r,f.at(rp),guardAngle);
    if(b>469.317f){
        soleAt(r,f,1,{.907f,0,-.019f},11,0,d.s(469.39,469.823));
        soleAt(r,f,0,{1.937f,0,-.493f},-31,14*d.s(470.529,469.877),d.s(469.504,469.946));
    }
    if(b>470.499f){
        soleAt(l,f,1,{-.603f,0,.233f},14,0,d.s(470.591,470.896));
        soleAt(l,f,0,{-1.473f,0,-.236f},-23,23,d.s(470.719,471));
    }
}
// Carry the exact touchdown out of the air passage, including ankle pins.
inline void afterLanding(Duo& d,const Frame& f){
    Duo start;start.init(471);attackInAir(start,f);
    float b=d.b;
    using namespace Move;
    for(bool ice:{false,true}){
        Player& a=ice?d.beta:d.a;
        const Player& previous=ice?start.beta:start.a;
        float s=ice?-1:1;
        Pose settle=previous.pose;settle.pelvis.y-=ice?.09f:.069f;
        settle.chest.x+=9;settle.head.x+=7;
        Pose pickUp=guard(ice,.317f);pickUp.arm[1].bend=0;
        pickUp.pelvis={-.026f,.59f,-.019f};pickUp.arm[1].grip=.157f;
        pickUp.chest={19,-31,-14};pickUp.head={3,21,14};
        pickUp.arm[0].reach={-.16f,-.19f,-.319f};
        Pose raise=wide(ice);raise.pelvis.y=.766f;
        raise.chest={-13,34,10};raise.head={-19,-19,-9};
        raise.arm[1].reach={.064f,.514f,-.296f};raise.arm[1].grip=.037f;
        raise.arm[1].bend=0;raise.arm[1].charge=.947f;
        raise.arm[0].reach={-.263f,-.341f,.247f};raise.arm[0].charge=.513f;
        Pose cross=pairBlow(ice);cross.arm[0].bend=0;
        cross.arm[1].grip=.211f;cross.arm[1].reach={.277f,.031f,-.331f};
        cross.pelvis={.039f,.671f,.061f};cross.chest={24,41,-6};cross.head={6,-17,7};
        Pose fire=guard(false,.611f);fire.pelvis={-.027f,.681f,0};
        fire.chest={11,7,17};fire.arm[1].bend=0;fire.arm[1].grip=.79f;
        fire.arm[0].grip=.079f;fire.arm[0].reach={-.111f,.187f,.327f};fire.head={19,14,11};
        Pose recoil=slip(ice);recoil.head={-11,-9,17};
        recoil.arm[1].charge=.887f;recoil.arm[1].bend=0;recoil.arm[1].grip=.373f;
        recoil.pelvis.y=.694f;recoil.arm[0].reach={-.217f,-.351f,-.186f};
        Pose back=rear(ice);back.chest={17,44,-23};
        back.pelvis={.101f,.521f,-.107f};back.head={13,-24,7};
        back.arm[1].reach={.314f,-.131f,-.444f};back.arm[1].charge=1;back.arm[1].bend=0;
        back.arm[0].reach={.013f,.077f,.364f};back.arm[0].charge=.31f;back.arm[1].grip=ice?.097f:.863f;
        Pose meet=pendulum(ice);Pose stage=meet;stage.arm[1].reach={.377f,.266f,.144f};
        stage.arm[1].charge=1;stage.chest={11,-11,11};
        if(!ice){
            a.pose=chain(b,{{471,previous.pose},{471.161,settle},{471.634,pickUp},{472.149,back},
                {472.526,raise},{473,fire},{473.39,recoil},{473.784,settle},{474.223,back},{474.677,stage},{475,meet}});
        }else{
            Pose shift=guard(true,.67f);shift.chest={9,31,16};shift.pelvis.y=.627f;
            shift.arm[1].bend=0;shift.arm[1].reach={.274f,.396f,-.104f};
            shift.arm[0].grip=.273f;shift.arm[0].reach={-.103f,-.147f,.331f};
            a.pose=chain(b,{{471,previous.pose},{471.287,settle},{471.657,pickUp},{472.129,raise},
                {472.673,shift},{473,cross},{473.367,pendulum(true)},{473.731,recoil},
                {474.129,back},{474.634,stage},{475,meet}});
        }
        V origin=f.inv(previous.origin-f.o);
        float x=ice?curve(b,{{471,origin.x},{471.419,1.45},{472.031,1.21,-.414},{472.457,.931,-.674},
             {472.951,.611},{473.374,.684},{473.719,.811},{474.313,.817},{475,.673}}):
             curve(b,{{471,origin.x},{471.416,-.861},{471.966,-.964},{472.437,-.821},{473,-.734},
                  {473.394,-1.003},{473.86,-1.097},{474.227,-.947},{475,-.691}});
        float z=curve(b,{{471,origin.z},{471.531,.094f*s},{472.41,.161f*s},{473,-.121f*s},
                {473.484,-.26f*s},{474.126,0},{474.671,.169f*s},{475,.031f*s}});
        float turn=curve(b,{{471,0},{471.731,ice?13.f:-17.f},{472.243,21},{472.857,ice?14.f:-13.f},
                          {473.19,-9},{473.677,ice?-34.f:21.f},{474.363,19},{475,0}});
        a.origin=f.at(x,origin.y*d.s(471.73,471),z);
        a.angle.y=s*(90+turn);a.parent=f;
        for(int j:{0,1}){
            float step=ice?(j?d.s(471.444,472.19):d.s(471.99,472.749)):
                           (j?d.s(471.57,472.383):d.s(472.217,472.983));
            V old=ice?(j?V{.907f,0,-.019f}:V{1.937f,0,-.493f}):
                     (j?V{-.603f,0,.233f}:V{-1.473f,0,-.236f});
            V p=lerp(old,slabFoot(ice,j),step);
            float shift=d.w(473,473.56,473.791,474.49);
            if(!ice&&j==1)p.x-=.271f*shift;
            p.y=(j?.217f:.146f)*arc(step)+(j&&!ice?.147f*d.h(473.746,474.14,474.47):0);
            float yaw=j?(ice?11:14):(ice?-31:-23);
            float pitch=j?11*arc(step):(!ice?23*(1-step):0)+19*arc(step)+23*d.h(474.38,474.926,475.69);
            soleAt(a,f,j,p,yaw,pitch);
        }
    }
}
inline void aphelion(Duo& d){
    d.realm=CORONA;
    Frame f=calendar(d.b);
    float b=d.b;
    if(b<471)attackInAir(d,f);else afterLanding(d,f);
    togetherOn(d,f,summitMeet(),d.s(467.389,467.094),1,1,.059f);
    if(b>468.431f&&b<469.61f){
        auto& leg=d.a.pose.leg[1];
        V mark=heelOnGuard()+V{.143f,-1.263f,.43f}*clamp(b-469,-.347f,.321f);
        V toe=f.at(mark);
        Ax axis=d.a.stage()*euler(eulFlip(leg.angle));
        d.boot(false,toe-axis(0,-.04f,.177f),d.w(468.61,468.829,469.089,469.437));
        d.strike(true,toe+f(.017f,-.079f,.013f),d.w(468.451,468.797,469.113,469.517));
        d.strike(true,toe+f(.127f,-.051f,-.061f),d.w(468.594,468.997,469.091,469.416),0);
    }
    d.strike(false,f.at(hotStone()),d.w(470.798,470.999,471.346,471.747));
    togetherOn(d,f,braceBlock(),d.w(472.63,472.991,473.049,473.389),1,0,.056f);
    togetherOn(d,f,farClash(),d.w(474.621,474.999,475.109,475.39),1,1,.053f);
    for(bool ice:{false,true}){
        auto& a=ice?d.beta:d.a;
        float s=ice?-1:1;
        float loud=d.h(466.24,466.844,467.34)+.51f*d.h(467.563,467.84,468.171)+
           d.h(468.644,469.11,469.647)+.71f*d.h(469.749,470.091,470.371);
        loud+=d.h(470.631,471.076,471.52)+.914f*d.h(472.653,473.014,473.561)+
              .413f*d.h(473.781,474.171,474.41)+d.h(474.556,474.93,475.414);
        focus(a.face,.931f,.871f,.071f+.846f*loud,.949f);
        a.face.squint=.713f*d.h(467.061,467.29,467.744)+.71f*d.h(468.626,469.17,469.693)+.617f*d.h(472.77,473.219,473.731);
        a.face.blink=d.h(467.481,467.693,468.059)+d.h(469.14,469.344,469.583)+d.h(470.971,471.23,471.54)+d.h(473.269,473.51,473.811);
        a.face.wide=.683f*(ice?d.h(470.191,470.811,471.02):d.h(471.827,472.331,472.771));
        V rival=ice?d.a.stage().at(mirrorX(d.a.pose.pelvis)+Y*.376f):d.beta.stage().at(d.beta.pose.pelvis+Y*.419f);
        if(!ice)rival=lerp(rival,sunbird(b).beak(),d.w(469.351,469.801,470.143,470.476));
        else rival=lerp(rival,moonray(b).cleft(),d.h(471.631,472.147,472.64));
        a.lookAt={rival,.819f*(ice?1:1-d.w(467.39,467.739,468.464,468.94))};
        V wind=f(s*(-1.81f+2.731f*d.w(467.09,467.51,468.163,468.873)+1.717f*d.h(470.84,471.13,471.853)),
                 .41f+1.416f*d.h(470.03,470.84,471.611),.749f*wave(.71f*b));
        a.flow=a.stage().inv(wind);
    }
}
inline void flareNotes(){
    track.add(467.5,TURN,1,.741f,LROOT);
    track.add(468,AIR,-1,.674f,RHAND);
    track.add(468.5,AIR,1,.78f,LFOOT);
    track.add(469,HIT,1,1.163f,LFOOT,{},unit({.67f,-1,.037f}));
    track.add(469.75,STEP,-1,.771f,RFOOT);
    track.add(470,CALL,1,.913f,LHAND);
    track.add(470.5,TURN,1,.814f,LCORE);
    track.add(471,BREAK,1,1.397f,LHAND,{},Y);
    track.add(471.5,STEP,-1,.731f,RHEEL);
    track.add(472,CALL,-1,.916f,RHAND);
    track.add(472.5,TURN,-1,.911f,RROOT);
    track.add(473,HIT,-1,1.227f,RBACK,{},-X);
    track.add(473.5,AIR,1,.579f,LHAND);
    track.add(474,STEP,1,.619f,LHEEL);
    track.add(474.5,TURN,0,.841f,MEET);
    track.add(475,CRACK,0,1.534f,MEET,{},Y);
}
}
