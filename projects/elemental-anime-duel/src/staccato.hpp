#pragma once
#include "score.hpp"
namespace Score {
inline void turnOver(Player& p,V angles,float height=.85f){
    // Turn about the mass centre without moving the origin of the orbit.
    V v=Y*height;
    p.origin+=euler(p.angle)(v);
    p.angle+=angles;
    p.origin-=euler(p.angle)(v);
}
inline Pose swapGuard(bool ice,float height){
    Pose p=Move::guard(ice,height);
    for(auto& h:p.arm)h=h.mirror();
    std::swap(p.arm[0],p.arm[1]);
    p.chest.y=32;p.chest.z=-14;p.head.z=-8;
    return p;
}
inline Pose openHand(Pose p,int arm=1){
    p.arm[arm].grip=.13f;p.arm[arm].bend=19;
    p.arm[arm].twist=-38;p.arm[arm].charge=1;
    return p;
}
inline Pose scythe(bool ice,float lean=1){
    Pose p=Move::hook(ice);
    p.chest={32,-66,13*lean};p.hips={12,-49,13};p.head={14,-24,-12};
    p.arm[1]={{-.47f,.12f*lean,.37f},{.32f,.09f,.93f},.22f,-31,4,.98f};
    p.arm[0]={{-.14f,.046f,-.22f},{-.56f,.46f,-1},.37f,14,0,.47f};
    p.wind=1.07f;return p;
}
inline Pose release(bool ice){
    Pose p=Move::skid(ice);
    p.chest={41,-23,-3};p.hips={18,-19,1};p.head={14,0,-4};
    p.arm[1]={{.012f,-.626f,.182f},{.56f,-.16f,-.72f},.19f,-43,40,1};
    p.arm[0]={{-.29f,.234f,-.451f},{-.41f,1,-1},.54f,22,0,.79f};
    p.wind=1.16f;return p;
}
inline void counterpoint(Duo& d){
    using namespace Move;
    float b=d.b;
    float x=curve(b,{{64.5,-1.77f,-1.02f},{66.89,-3.289f,-.08f},{68,-3.19f},{69,-3.38f},{70,-3.54f},{71.65,-3.73f},
                {73.19,-3.61f},{74.5,-2.98f},{75,-3.18f},{75.5,-2.86f},{76.5,-2.81f},{77,-3.04f},{78.5,-3.03f},
                {79.59,-2.75f,.83f},{81.5,-1.39f,.81f},{82.5,-.78f,.47f},{84,.014f,.33f},{85,.25f,.31f},
                {86,.611f,.21f},{87,.289f,-.51f},{88,-.54f,-.82f},{89.47,-1.91f,-.66f},{91.5,-2.82f},
                {93.5,-3.04f},{95,-3.31f,-.37f},{96.5,-3.93f,-.29f}});
    float y=curve(b,{{64.5,1.81f,1.03f},{66.15,2.72f},{66.5,2.61f},{67.5,2.49f},{68.5,2.23f},{69.5,2.34f},{72,2.56f},
                {74.46,2.47f},{76,2.39f},{77,2.81f,.51f},{78.5,3.74f,.42f},{79.79,4.028f},{81,3.493f,-.54f},
                {82.6,2.1f,-.64f},{84,1.33f,-.24f},{85,1.55f,.33f},{86,2.201f,.26f},{87,2.58f,.49f},{88.6,3.201f,.31f},
                {90,3.49f},{91.51,3.207f},{93,3.11f},{94.54,3.24f,.35f},{96.5,4.11f,.28f}});
    float jump=1.62f*arc(d.u(76.59,79.48));
    float air=arc(d.u(81.65,88.88));
    float deflect=d.h(68,69.13,70.33);
    float pounce=d.h(78.5,79.41,80.15);
    d.place(x,y,1.42f*air+.12f*pounce,jump+1.57f*arc(d.u(80.75,88.07)),
                 -.374f*deflect+.14f*pounce+.193f*air,.316f*arc(d.u(76.6,79.54))+.137f*air);
    d.turn=curve(b,{{64.5,0},{71,-14},{76,0},{80,11},{83.5,36},{87.7,53},{91,45},{96.5,34}});
    Pose skidL=skid(false),skidR=skid(true);
    Pose front=guard(false,.86f);front.chest.y=-48;front.chest.z=16;front.head.z=12;
    Pose low=guard(false,-.71f);low.chest.x=32;low.arm[1].charge=.8f;
    Pose other=swapGuard(false,-.32f);other.pelvis.y=.604f;other.arm[0].charge=.92f;
    Pose sling=scythe(false,.38f);sling.arm[1].grip=.973f;sling.chest.y=-89;
    Pose throwL=punch(false,.61f);throwL.arm[1].reach.y=.189f;
    Pose throwR=openHand(punch(true,.37f));
    Pose alt=throwL.mirror();alt.leg[0]=throwL.leg[0];alt.leg[1]=throwL.leg[1];
    Pose circle=wide(true);circle.chest.z=31;circle.head.z=19;
    Pose snap=guard(true,.89f);snap.pelvis.y=.721f;snap.chest={11,-29,24};
    Pose vault=chamber(true);vault.arm[1].reach={.07f,.314f,.382f};vault.chest.x=-26;
    Pose bridge=tuck(true);bridge.arm[1].reach={.271f,-.33f,.348f};bridge.head.x=21;
    Pose sweep=kick(true,.89f);sweep.leg[0]=leap(true).leg[0];
    Pose airkick=kick(false,.96f);airkick.leg[0]=fly(false).leg[0];airkick.leg[1].angle.x=3;
    Pose cross=airborne(punch(true,-.067f),leap(true));
    Pose retreat=airborne(guard(false,.27f),fly(false));
    Pose take=airborne(guard(true,.61f),hover(true,b));
    Pose punchAirL=airborne(punch(false),leap(false)),punchAirR=airborne(punch(true),fly(true));
    Pose powerL=conjure(false,.7f),powerR=conjure(true,.46f);
    powerL.arm[1].reach={-.078f,.237f,.47f};powerL.arm[0]=wide(false).arm[0];powerR.arm[0]=wide(true).arm[0];
    Pose leftRun=run(false,b*.31f-.27f,1,.3f);
    d.a.pose=chain(b,{{64.5,skidL},{66.13,skidL},{66.97,set(false)},{68,front},{68.51,low},{69,other},{69.48,guard(false)},
              {70,push(false)},{70.73,slip(false)},{72.1,fold(false)},{73.73,woundUp(false)},{74.5,throwL},{75.04,rear(false)},
              {75.5,alt},{76,woundUp(false)},{76.5,sling},{77.33,spring(false)},{78.62,spring(false)},{79.39,fly(false)},
              {80.03,leftRun},{81.49,leftRun},{82.33,leap(false)},{83.28,chamber(false)},{84,airkick},{84.53,tuck(false)},
              {85,retreat},{85.47,airborne(woundUp(false),fly(false))},{86,punchAirL},{86.34,punchAirL},{87.53,flung(false)},
              {88.7,fly(false)},{89.23,skidL},{90.1,powerL},{90.93,leap(false)},{91.52,release(false)},{92.28,release(false)},
              {93.14,guard(false)},{94,push(false)},{94.74,stagger(false)},{96.5,skidL}});
    d.beta.pose=chain(b,{{64.5,skidR},{65.31,conjure(true,.54f)},{66.12,rear(true)},{66.5,throwR},{67,conjure(true,.37f)},
                {67.5,scythe(true,-1)},{68,woundUp(true)},{68.5,push(true)},{69.04,push(true)},{71,guard(true)},{73.45,set(true,b)},
                {74.97,conjure(true,1)},{76,snap},{76.45,fold(true)},{77,vault},{77.89,bridge},{78.66,sweep},{79.59,skidR},
                {80.42,spring(true)},{81.49,leap(true)},{82.43,circle},{83.26,fly(true)},{84,take},{84.56,airborne(woundUp(true),leap(true))},
                {85,cross},{85.52,airborne(rear(true),fly(true))},{86,punchAirR},{86.43,punchAirR},{87.41,flung(true)},
                {88.13,skidR},{89.36,skidR},{90.41,powerR},{91,leap(true)},{91.61,release(true)},{92.51,release(true)},
                {93.15,scythe(true)},{94,push(true)},{94.41,push(true)},{95,stagger(true)},{96.5,skidR}});
    turnOver(d.beta,{-360*d.s(76.52,79.58),0,0});
    d.a.angle.y+=360*d.s(82.53,84.04);
    d.boot(false,{.769f,2.754f,.209f},d.h(83.63,84,84.45));
    d.strike(true,{.981f,2.7f,.166f},d.h(83.48,84,84.47));
    d.meet({.784f,2.49f,.155f},d.h(84.46,85,85.48));
    d.meet({1.419f,2.22f,.143f},d.w(85.51,86,86.31,86.79));
    d.a.flow.z+=3.42f*(d.s(66.85f,64.5f)+d.w(86,87,89,90.21f));
    d.beta.flow.z+=3.31f*(d.s(65.63f,64.5f)+d.w(86,87,88.3,89.6f));
    float blast=d.h(91.51,94,96.6);
    d.a.flow.z+=3.14f*blast;d.beta.flow.z+=3.53f*blast;
    focus(d.a.face,.87f,.81f,.31f*d.h(66,69.94,71)+.61f*d.h(74.58,76.48,77.5)+.61f*d.h(83.5,84,84.74)+.59f*blast,.53f+.41f*blast);
    focus(d.beta.face,.69f,.64f,.31f*d.h(65.9,68.6,70.5)+.37f*d.h(75.5,76,76.8)+.811f*d.h(84.72,85.8,86.83)+.7f*blast,.71f);
    d.a.face.blink=d.h(69.9,70.23,70.62)+d.h(86.48,86.95,87.4);
    d.beta.face.blink=d.h(76.09,76.26,76.47);d.beta.face.wide=d.h(73.6,75.29,76);
    d.beta.face.smile=.56f*d.h(70,72.14,73.95);
    d.a.face.gy=-.47f*d.h(76.73,78.25,79.93);
    d.beta.face.gy=.42f*d.h(76.82,78.4,79.71);
}
// Four bars of low answering brass. Test the other fighter's rhythm before the second charge.
inline void breath(Duo& d){
    using namespace Move;
    float b=d.b;
    float da=curve(b,{{96.5,-3.93f,-.29f},{98.5,-4.23f},{99.5,-3.69f},{100,-3.757f},{101,-3.63f},{102.6,-3.453f},
                {104.55,-3.15f},{106.11,-3.14f},{107.5,-2.64f},{108.24,-2.75f},{109,-2.768f},{110.64,-2.34f},{111,-2.21f},{112.5,-2.61f}});
    float db=curve(b,{{96.5,4.11f,.28f},{98.5,4.4f},{99.5,4.18f},{101,3.63f},{102,3.77f},{103,3.43f},{104.91,3.46f},
                {106.43,3.17f},{107.5,3.11f},{108,2.973f},{109,2.31f},{109.52,2.48f},{110.87,2.39f},{111.81,2.111f},{112.5,2.43f}});
    d.place(da,db,.076f*d.h(106.7,107.34,107.64),.085f*d.h(107.7,108.52,109));
    d.turn=curve(b,{{96.5,34},{101,27,-3.7f},{107,6,-3.6f},{112.5,-8}});
    Pose wink=challenge(true,.41f);wink.head={-9,1,-22};wink.arm[1].reach={.321f,-.267f,.323f};wink.arm[1].twist=34;
    Pose fan=scythe(false,.07f);fan.chest={21,-36,17};fan.arm[1].reach={.231f,-.26f,.46f};
    fan.head.z=12;
    Pose mid=set(false,b);mid.arm[1].reach={.13f,-.118f,.31f};mid.arm[0].reach={-.21f,-.21f,-.19f};
    Pose crook=guard(false);crook.chest.x=25;crook.arm[1].reach={.041f,.064f,.262f};
    Pose right=guard(true);right.chest.z=8;right.arm[1].grip=.21f;
    Pose close=conjure(false,.68f);close.arm[1].reach={.012f,-.181f,.291f};close.arm[1].grip=.96f;
    d.a.pose=chain(b,{{96.5,skid(false)},{97.49,skid(false)},{98.5,crook},{99.5,fan},{100.51,mid},{101.54,mid},
              {103,idle(false,b)},{104.5,close},{105.46,close},{106.73,fold(false)},{107.5,rear(false)},{108.49,mid},
              {109,slip(false)},{109.81,guard(false)},{110.5,woundUp(false)},{111,hook(false,-.82f)},{112.5,spring(false)}});
    d.beta.pose=chain(b,{{96.5,skid(true)},{98,skid(true)},{99.5,guard(true)},{100.53,set(true,b)},{101,scythe(true,.36f)},
              {102,idle(true,b)},{103,wink},{104.5,wink},{106,set(true,b)},{107.5,slip(true)},{108.51,rear(true)},
              {109,openHand(punch(true,.78f))},{110.18,guard(true)},{111,duck(true)},{112.5,fold(true)}});
    d.a.pose.arm[1].charge*=.24f+.76f*d.h(98.5,99.5,100.21)+.76f*d.h(104.59,105.5,106.67)+.76f*d.s(106.5,107.5);
    d.beta.pose.arm[1].charge*=.28f+.72f*d.h(100,101,102)+.72f*d.s(105.5,109);
    float k=d.s(106,107.34);
    focus(d.a.face,.36f+.49f*k,.207f+.47f*k,.19f*d.h(97,98.5,100),.33f+.58f*k);
    focus(d.beta.face,.21f+.36f*k,.19f+.34f*k,.12f*d.h(101.3,103,105),.29f+.47f*k);
    d.beta.face.smile=.951f*d.h(101.07,103.49,106.27);
    d.beta.face.blink=.82f*d.h(102.46,102.83,103.16);
    d.a.face.wide=.37f*d.h(101.4,103.61,104.17);
    d.a.face.smile=.92f*d.h(103.55,105.47,107.67);d.a.face.teeth+=.56f*d.h(103.71,105.5,107);
    d.a.face.blink=d.h(103.79,104.16,104.66);
    d.a.face.side=.51f*d.h(102.71,105.44,107.51);
}
inline V midpointArc(int i){
    float z=i==0?-.774f:i==1?1.183f:0;
    return basis(45*DEG)(V{.142f,i==2?1.37f:.746f,z});
}
inline void replyNotes(){
    track.add(64.5f,STEP,-1,.67f,RROOT);
    for(int j=0;j<3;j++){
        Point left=j==1?LBACK:LHAND;
        Point right=j==2?RFOOT:RHAND;
        track.add(66.5f+j,CAST,-1,.54f,RHAND);
        track.add(68+j,HIT,-1,j==2?.86f:.51f,left);
        track.add(74.5f+j,CAST,1,.59f,left);
        track.add(76+j,HIT,1,j==0?.71f:.552f,right);
        track.add(92+j,j==2?BREAK:HIT,0,j==2?1.61f:.884f,FIXED,midpointArc(j),hor(rad(135)));
    }
    track.add(71,STEP,1,.47,LFOOT);
    track.add(72,RING,1,.69,LCORE);
    track.add(73.5,TURN,1,.56,LHAND);
    track.add(76.56,STEP,-1,.91,RHEEL);
    track.add(77.5,AIR,-1,.79,RCORE);
    track.add(78.5,STEP,1,.71,LHEEL);track.add(79.49,STEP,-1,1.01,RFOOT);
    track.add(80,STEP,1,.81,LHEEL);track.add(80.75,STEP,-1,.91,RFOOT);track.add(81.61,STEP,1,1.1,LFOOT);
    track.add(82.5,TURN,1,.56,LFOOT);track.add(83.5,AIR,-1,.62,RHAND);
    track.add(84,HIT,1,.81,LFOOT);track.add(85,HIT,-1,.66,MEET);track.add(86,BREAK,0,1.09,MEET);
    track.add(87.5,AIR,0,.51,MEET);track.add(88,STEP,-1,1.02,RHEEL);track.add(89,STEP,1,1.28,LFOOT);
    track.add(90,THRUM,-1,.95,RCORE);track.add(90.5,THRUM,1,.99,LCORE);
    track.add(91.45,CAST,1,.79,LHAND);track.add(91.56,CAST,-1,.79,RHAND);
    track.add(95.5,SURF,0,.69,FIXED,{0,.36,0});track.add(96.5,STEP,1,.89,LHEEL);
    track.add(97,STEP,-1,.79,RHEEL);track.add(99.5,TURN,1,.62,LHAND);track.add(101,TURN,-1,.59,RHAND);
    track.add(99.5,CAST,1,.63,LHAND);track.add(101,HIT,1,.51,RHAND);track.add(102.49,STEP,-1,.79,FIXED,{-4.56f,.0f,-.86f});
    track.add(107.5,CAST,1,.58,LBACK);track.add(108.79,STEP,1,.86,FIXED,{3.18f,.0f,-.31f});
    track.add(109,CAST,-1,.66,RHAND);track.add(110.86,HIT,-1,.68,LHAND);
    track.add(103,CHIME,-1,.375,EYESR);track.add(105.5,CHIME,1,.36,EYESL);
    track.add(107.5,STEP,1,.68,LFOOT);track.add(109,STEP,-1,.69,RFOOT);track.add(111,AIR,1,.76,LHAND);
}
}
