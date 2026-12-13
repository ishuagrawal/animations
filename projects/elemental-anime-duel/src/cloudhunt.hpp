#pragma once
#include "stormflight.hpp"
namespace Score {
inline Pose downRush(bool ice){
    Pose p=Move::dive(ice);
    p.chest={53,11,-7};p.head={19,4,11};p.hips={29,9,16};
    p.arm[1]={{.32f,.138f,-.344f},{.783f,.46f,-.29f},.27f,64,-15,.719f};
    p.arm[0]={{-.221f,.316f,-.487f},{-1,-.91f,-.371f},.94f,-31,9,.137f};
    p.leg[0].goal={-.163f,.183f,-.51f};p.wind=1.64f;return p;
}
inline Pose direction(bool ice){
    Pose p=surf(ice,-.51f);
    p.chest={13,-36,14};p.hips={7,-21,-3};p.head={7,17,-16};
    p.arm[1]={{.048f,.094f,.629f},{1,-.57f,.079f},.017f,29,23,.94f};
    p.arm[0]={{-.366f,.11f,-.336f},{-.79f,.433f,.063f},.713f,-17,-29,.69f};
    p.pelvis.y=.723f;return p;
}
inline Pose wingLow(bool ice,int sign){
    Pose p=surf(ice,.71f*sign);
    p.chest={47,-17.f*sign,24.f*sign};p.hips={23,18.f*sign,11.f*sign};
    p.pelvis={.107f*sign,.438f,.097f};
    p.head={14,-24.f*sign,4.f*sign};
    p.arm[1]={{.267f,.261f,-.347f},{.89f,.551f,-.22f},.23f,19,-32,.36f};
    p.arm[0]={{-.307f,-.537f,.141f},{-.673f,.016f,-.51f},.081f,-13,-29,.79f};
    p.wind=1.49f;
    return sign<0?p.mirror():p;
}
inline Pose windup(bool ice){
    Pose p=surf(ice,.39f);
    p.chest={-17,16,-24};p.head={-7,-12,7};p.hips={-7,-4,8};p.pelvis.y=.719f;
    for(int i:{0,1}){
        float s=2*i-1;
        p.arm[i]={{s*.461f,.298f,-.094f},{s,-.63f,-.491f},.089f,-23,13,1};
    }
    p.wind=1.461f;return p;
}
inline void called(Duo& d,const Manta& m,const Phoenix& p){
    using namespace Move;
    auto& r=d.beta;float b=d.b;
    V at=rail(b,{
        {391,{-6.764,1.67,7.911},{2.211,3.876,1.317}},
        {391.901,{-5.03,5.016,9.336},{1.39,2.937,1.976}},
        {393.041,{-4.541,7.164,10.873},{-.271,.53,.631}},
        {394.174,{-5.433,6.51,10.91},{-.74,-1.617,.309}},
        {395,{-5.417,4.84,11.48},{1.41,-2.31,1.19}}});
    float catchUp=ss(394.177,394.967,b);
    V mount=moonDeck(m);
    r.origin=lerp(at,mount,catchUp)+m.root.y*(.916f*d.h(394.18,394.511,394.956));
    r.parent=facing(lerp(Z,m.root.z,ss(393.653,394.926,b)),lerp(Y,m.root.y,catchUp));
    float yaw=curve(b,{{391,29},{391.46,44,63},{392.44,226,192},{393.371,351,17},
                       {393.91,336},{394.64,373},{395.156,342},{395.941,358},
                       {396.49,384},{397.607,394},{398.317,361},{399,373},
                       {399.516,351},{400.497,374},{401.638,332},{402.309,358},
                       {403.241,377},{403.819,342},{404.543,349},{405.144,377},{406.17,344},{407,367}});
    r.angle.y=yaw;
    float spin=curve(b,{{391,0},{392.06,-31},{392.836,11,123},{393.55,207,386},{394.21,351,77},{394.741,360}});
    float cork=curve(b,{{391,1},{391.67,21},{392.314,-37},{393.371,-73},{394.013,29},{394.834,0}});
    turnOver(r,{spin,0,cork},.826f);
    Pose top=leap(true);top.arm[1].grip=.037f;top.arm[1].reach.y=.557f;
    Pose veil=airborne(slip(true),tuck(true));veil.arm[1].reach={.491f,.041f,-.073f};
    Pose yawBack=fly(true,.23f);yawBack.head.x=23;
    Pose cast=direction(true);cast.arm[1].reach={.361f,.043f,.427f};
    Pose brace=skid(true);brace.chest={53,9,-16};brace.head={21,-13,9};brace.pelvis.y=.438f;
    brace.arm[1].reach={.19f,-.571f,.207f};brace.arm[1].grip=.017f;
    Pose knock=guard(true);knock.pelvis.y=.533f;
    Pose arc=windup(true);arc.arm[0].reach={-.307f,-.163f,.211f};
    Pose tuckHead=duck(true);tuckHead.head={19,26,-21};
    Pose deflect=hook(true);deflect.chest.y=-53;deflect.arm[1].reach={-.316f,.191f,.394f};
    deflect.arm[1].grip=.131f;
    Pose pull=reins(true);pull.chest={-14,-21,29};pull.head={-16,31,-13};
    Pose grip=conjure(true,.71f);grip.chest={19,11,0};
    grip.arm[0].reach={.041f,.169f,.284f};grip.arm[0].grip=.26f;
    grip.arm[1].reach={-.074f,.061f,.327f};
    Pose release=push(true);release.chest={36,3,6};release.arm[1].reach={.217f,.061f,.547f};
    r.pose=chain(b,{{391,electric(true)},{391.411,top},{392,wide(true)},{392.581,veil},
        {393.04,yawBack},{393.421,tuck(true)},{393.897,leap(true).mirror()},{394.318,downRush(true)},
        {394.706,fly(true)},{394.931,surf(true,.4)},{395.141,brace},{395.487,wingLow(true,-1)},
        {395.917,knock},{396.313,cast},{396.853,reins(true)},{397.492,pull},
        {398.067,direction(true)},{398.481,grip},{399.024,arc},{399.317,knock},
        {399.874,wingLow(true,1)},{400.354,pull},{400.891,tuckHead},
        {401.541,wingLow(true,-1)},{402.074,deflect},{402.541,reins(true)},
        {403.033,cast},{403.347,stagger(true)},{403.911,grip},{404.286,windup(true)},
        {404.571,release},{404.881,guard(true)},{405.469,direction(true)},
        {406.017,wingLow(true,1)},{406.614,knock},{407,surf(true,.451f)}});
    float fast=d.h(395.03,395.91,396.446)+d.h(398.53,399.041,399.814)
              +d.h(400,400.41,400.87)+d.h(403.314,404.291,404.71);
    if(b>=394.29f){
        float deck=d.s(394.318,394.973);
        auto& hips=r.pose.pelvis;
        hips.y=lerp(hips.y,min(hips.y,.733f+.087f*fast),deck);
        gripRay(r,m,deck,yaw-360,.0f,.187f*d.h(394.678,394.929,395.209),0.f);
    }
    float braceHand=d.w(394.92,395.094,395.343,395.783);
    r.pose.pelvis.y-=braceHand*.122f;
    if(braceHand>.0f)d.strike(true,m.wing(1,.014f,.337f)+m.root.y*.072f,braceHand);
    V sky=at+V{.412f,11.7f,1.17f};
    V target=lerp(sky,m.brow(),d.s(391.371,392.473));
    target=lerp(target,p.root.o,d.s(394.976,395.841));
    r.lookAt={target,.77f};
    float shout=d.s(392.091,391.347)+.561f*d.h(394.16,394.511,395.096)+
                d.h(397.937,398.156,398.65)+.46f*d.h(401.187,401.697,402.39)
                +d.h(404.127,404.59,405.29)+.51f*d.h(405.36,405.57,405.964);
    focus(r.face,.81f+.171f*fast,.71f,.047f+.869f*shout,.74f+.217f*fast);
    r.face.smile=.873f*d.w(395.19,395.774,396.415,397.163)+.913f*d.h(405.69,406.49,407.3);
    r.face.blink=d.h(392.141,392.631,392.937)+d.h(394.851,395.09,395.357)+d.h(399.49,399.783,400.29)+d.h(402.964,403.317,403.591);
    r.face.wide=.77f*d.h(392.583,393.193,393.879)+.83f*d.h(398.031,398.819,399.563);
    r.face.squint=.64f*d.h(400.61,401.633,402.117)+.439f*d.h(405.093,405.57,406.06);
    r.flow=lerp(V{.573f*wave(b*.519f),-1.57f+2.639f*d.s(391.43,392.707),-1.13f},
                euler(r.angle).inv({-.761f*m.lean,.194f,-1.841f}),d.s(393.77,394.91));
    r.pose.wind+=.29f;
}
inline void answering(Duo& d,const Phoenix& p,const Manta& m){
    using namespace Move;
    float b=d.b;
    auto& l=d.a;
    l.origin=p.root.at(sunDeck());l.parent=p.root;
    l.angle.y=curve(b,{{391,186},{392.146,162},{393.024,206},{394.141,214},
              {395.29,179},{396.316,151},{397.13,183},{397.587,196},
              {398.375,167},{399.043,191},{399.5,179},{400,148},{401.381,186},
              {402.283,214},{403.551,151},{404.631,202},{405.413,166},{405.846,144},
              {406.41,97,-126},{407,42,-91},{407.814,0}});
    Pose balance=surf(false,.031f),ducking=wingLow(false,1);
    Pose charge=windup(false);charge.arm[1].charge=1;
    Pose reach=direction(false);
    Pose yank=hook(false);yank.chest.y=-39;yank.arm[1].grip=.051f;
    Pose protect=guard(false);protect.chest={-13,14,-6};
    Pose gather=summoning(false);gather.pelvis.y=.631f;
    Pose letGo=push(false);letGo.chest.x=29;letGo.arm[0].charge=.984f;
    letGo.arm[0].grip=.04f;letGo.arm[1].grip=.03f;
    Pose head=guard(false,-.11f);head.arm[1].reach={.017f,.19f,.27f};head.chest.x=-17;
    Pose crash=stagger(false);crash.chest={-31,43,31};crash.head={-27,-19,34};crash.arm[0].grip=.081f;
    Pose low=skid(false);low.head={7,-18,24};low.pelvis.y=.407f;
    l.pose=chain(b,{{391,balance},{391.641,guard(false)},{392.316,protect},{392.987,ducking},
         {393.617,head},{394.186,conjure(false,.31f)},{395.06,wingLow(false,-1)},
         {395.677,reins(false)},{396.253,direction(false)},{396.693,guard(false)},
         {397.316,yank.mirror()},{397.984,gather},{398.527,charge},{399,letGo},{399.316,ducking},
         {399.781,woundUp(false)},{400.024,yank},{400.453,reins(false)},{401,wingLow(false,-1)},
         {401.436,rear(false)},{401.866,reach},{402.497,skid(false)},{403.086,protect},
         {403.563,charge},{403.949,direction(false)},{404.517,head},{405.086,woundUp(false)},
         {405.488,guard(false)},{405.823,crash},{406.22,low},{406.716,fold(false)},{407.06,wingLow(false,1)}});
    l.pose.pelvis.y=min(l.pose.pelvis.y,.696f+.083f*d.h(397.91,398.47,398.83));
    float front=d.s(405.973,406.769),rear=d.s(406.48,407.384);
    gripMantle(l,p,1,166-166*rear,166-166*front,.207f*arc(rear),.233f*arc(front),l.angle.y);
    V gaze=lerp(m.root.o,p.wake(1,.816f),d.w(404.16,404.947,405.631,406.1));
    l.lookAt={lerp(gaze,p.beak(),d.s(405.87,406.691)),.716f};
    float shock=d.w(391.131,391.944,394.303,395.51)+d.h(404.26,405.481,406.173);
    float yell=.371f*shock+.994f*d.h(398.542,399.076,399.617)+.631f*d.h(399.873,400.033,400.38)
              +d.h(405.473,405.917,406.376);
    focus(l.face,.93f-.44f*shock,.86f-.256f*shock,.043f+.913f*sat(yell),.91f);
    l.face.wide=.92f*shock;
    l.face.blink=d.h(393.074,393.39,393.682)+d.h(397.437,397.869,398.181)+d.h(405.49,405.734,406.113);
    l.face.squint=.61f*d.h(396.576,397.187,398.419)+.527f*d.h(406.116,406.44,407);
    l.flow=euler(l.angle).inv({.441f*p.lean,.31f,-1.786f});
    l.pose.wind+=.31f;
}
inline void cloudHunt(Duo& d){
    d.realm=CORONA;
    auto p=sunbird(d.b);
    auto m=moonray(d.b);
    called(d,m,p);
    answering(d,p,m);
}
inline V brokenTail(float b){return sunbird(b).wake(1,.819f);}
inline void cloudHuntNotes(){
    track.add(391,CALL,-1,1.11f,RHAND);
    track.add(391.5,THRUM,-1,.76f,RCORE);
    track.add(392,CHIME,-1,.831f,FIXED,moonray(392).eye(1));
    track.add(392.5,SURF,-1,.74f,FIXED,moonray(392.5f).brow());
    track.add(393,WING,-1,1.218f,FIXED,moonray(393).root.o);
    track.add(393.5,TURN,-1,.79f,RROOT);
    track.add(394,AIR,-1,.619f,RFOOT);
    track.add(394.5,TURN,-1,.857f,RCORE);
    track.add(395,STEP,-1,1.213f,RFOOT);
    track.add(395.5,WING,-1,.844f,RROOT);
    track.add(396,RING,-1,.77f,RHAND);
    track.add(396.5,WING,1,.719f,LROOT);
    track.add(397,TURN,1,.669f,LBACK);
    track.add(397.5,THRUM,1,.827f,MEET);
    track.add(398,AIR,-1,.89f,RHAND);
    track.add(398.5,THRUM,1,1.15f,LHAND);
    track.add(399,CAST,1,1.203f,LHAND);
    track.add(399.5,WING,-1,.914f,RROOT);
    track.add(400,CAST,1,.936f,LHAND);
    track.add(400.5,TURN,-1,.77f,RCORE);
    track.add(401,WING,1,.837f,LROOT);
    track.add(401.5,AIR,-1,.871f,RHAND);
    track.add(402,AIR,1,.693f,LHAND);
    track.add(402.5,TURN,-1,.887f,RROOT);
    track.add(403,CRACK,-1,1.17f,FIXED,moonray(403).brow(),Y);
    track.add(403.5,THRUM,-1,.88f,RHAND);
    track.add(404,WING,-1,.863f,RROOT);
    track.add(404.5,CAST,-1,1.113f,FIXED,moonray(404.5f).cleft());
    track.add(405,TURN,1,.873f,LCORE);
    track.add(405.5,BREAK,0,1.339f,FIXED,brokenTail(405.5f),Y);
    track.add(406,WING,1,.873f,LROOT);
    track.add(406.5,DIVE,1,1.031f,LCORE);
}
}
