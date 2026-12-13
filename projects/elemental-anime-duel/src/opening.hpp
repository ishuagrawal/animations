#pragma once
#include "staccato.hpp"

namespace Score {
#include "courtyard.inc"
inline void calls(Duo& d){
    using namespace Move;
    float b=d.b;
    d.distance(6.13f);
    d.a.angle.y-=16.f*(1-d.s(12,27));d.beta.angle.y+=19.f*(1-d.s(13,28));
    Pose right=idle(true,b),left=idle(false,b);
    Pose a=challenge(false,d.u(6,11));
    a.arm[1].reach={-.038f,.084f+.101f*d.s(8,10.5),.51f};a.arm[1].pole={.91,-1,.06};
    a.arm[1].twist=lerp(-54.f,14.f,d.s(8.5,10.24));a.arm[1].bend=lerp(-11.f,2.f,d.s(8.3,10.5));
    a.arm[1].grip=.11f+.81f*d.s(10.81,11.91f);a.arm[1].charge=d.s(7.5,10.5);
    Pose c=challenge(true,d.u(10,15));
    c.arm[1].reach={-.081f,.104f+.052f*d.h(11.6,14.2,16.1),.513f};
    c.arm[1].grip=.014f+.59f*d.s(13.8,15.177);
    c.arm[1].bend=11-21*d.h(11.7,13.27,15.33);
    c.arm[1].twist=lerp(31.f,-49.f,d.s(11,15));c.arm[1].charge=d.s(11,14.5);
    left=chain(b,{{0,left},{5.3,left},{8.5,a},{12,a},{16.5,set(false,b)},{20,set(false,b)},
                  {24.5,rear(false)},{27.4,fold(false)},{28.5,spring(false)},{32.25,spring(false)}});
    right=chain(b,{{0,right},{9,right},{12.5,c},{15.5,c},{18,set(true,b)},{22.5,conjure(true,.62)},
                   {25,set(true,b)},{28.5,fold(true)},{30,fold(true)},{32.25,spring(true)}});
    // The horns call at a distance. A cast, a return and a feint
    // ricocheting off the water precede the first charge.
    left=via(left,woundUp(false),12.64,15.09,16.4,b);
    left=via(left,punch(false,.16f),15.09,16.41,17.68,b);
    left=via(left,guard(false,.11f),17.65,19.77,20.53,b);
    left=via(left,slip(false),20.28,21.83,22.61,b);
    left=via(left,guard(false,.29f),22.78,24,24.72,b);
    right=via(right,guard(true,.52f),16.36,18,18.56,b);
    right=via(right,push(true),18,18.71,19.52,b);
    right=via(right,hook(true,-.51f),19.53,20.31,21.19,b);
    right=via(right,push(true),21.71,22.27,23.24,b);
    right.arm[1].reach.x-=.153f*d.h(19.2,22.7,24.9);
    right.arm[1].reach.z+=.176f*d.h(19.2,22.7,24.9);
    right.arm[1].reach.y-=.144f*d.h(19.2,22.7,24.9);
    float charge=d.s(8,11)*d.s(31.5,29.5),cold=d.s(11,13)*d.s(31.5,29.5);
    left.arm[1].charge=max(left.arm[1].charge,charge*.88f);
    right.arm[1].charge=max(right.arm[1].charge,cold);
    left.wind+=.43f*d.h(26,28.5,31.6);right.wind+=.51f*d.h(26,28.5,31.9);
    left=via(left,push(false),26.38,27.28,28.61,b);
    right=via(right,push(true),26.47,27.33,28.61,b);
    d.poses(left,right);
    d.a.face.anger=.23f+.49f*d.s(2,3.7)+.18f*d.s(21,27);
    d.a.face.blink=1-d.s(1.78f,2.5f);
    d.a.face.flare=.56f*d.h(1.92,2.82,5.3)+.47f*charge;
    d.a.face.teeth=.79f*d.h(19,27.7,33.5);
    d.a.face.smile=.52f*d.h(5,10,17);
    d.beta.face.anger=.09f+.27f*d.s(4.25,8)+.51f*d.s(20,27);
    d.beta.face.blink=d.h(4.05,4.47,4.81);
    d.beta.face.smile=.69f*d.h(4.52,6.92,14);
    d.beta.face.flare=.62f*d.h(5,6.5,8)+.53f*cold;
    d.beta.face.squint=.26f*d.s(20,27);
    d.a.face.wide=.12f*d.h(2,3,4);
    d.a.face.gy=-.55f*d.s(28.5,31.2);
    d.beta.face.gy=-.41f*d.s(28.5,31.2);
    d.a.pose.head.x-=10*d.s(30.1,32);
    d.beta.pose.head.x-=9*d.s(30.5,32.27);
    float ember=d.h(8.56f,9.794f,11.59f),mist=d.h(12.319f,13.49f,14.786f);
    d.a.pose.arm[1].reach.x+=.071f*ember;
    d.a.pose.head.x-=14*ember;
    d.a.pose.head.z+=6*ember;
    d.a.face.gy+=.417f*ember;d.a.face.gx-=.299f*ember;
    d.a.face.smile+=.156f*ember;
    d.beta.face.gy+=.459f*mist;d.beta.face.gx+=.449f*mist;
    d.beta.face.smile+=.471f*mist;
    d.beta.pose.arm[1].reach.x-=.028f*mist;
    d.beta.pose.head.x-=11*mist;d.beta.pose.head.z-=8*mist;
    d.a.offer=d.w(6.791,8.493,10.794,12.117);
    d.beta.offer=d.w(10.67,12.163,14.023,15.87);
    d.a.pose.arm[1].reach.y-=.061f*d.w(7.19,8.941,10.21,11.673);
    d.beta.pose.arm[1].reach.y-=.043f*d.w(11.119,12.267,13.43,14.62);
    d.a.pose.arm[1].grip+=.094f*d.h(9.13,9.93,10.61);
    d.beta.pose.arm[1].grip+=.142f*d.h(12.63,13.76,14.621);
    flourishes(d);
}
inline void approach(Duo& d){
    using namespace Move;
    float b=d.b;
    float phase=curve(b,{{32.25,-.117f,.213f},{32.5,0,.471f},{34.5,1,.478f},
               {36.5,2,.536f},{38.5,3,.52f},{39.91,3.68f,.36f},{41,4,.16f}});
    float gap=curve(b,{{32.25,8.69f,-.18f},{32.56,8.4f,-1.11f},{34.51,6.616f,-.976f},
               {36.5,4.73f,-1.09f},{38.5,2.74f,-1.03f},{39.61,2.129f,-.137f},{41.14,1.97f,-.03f},
               {43.5,1.86f,-.088f},{44.33,1.56f,-.831f},{45,1.031f,-.37f},{45.35,1.012f}});
    float lift=d.h(38.77f,42.17f,45.25f);
    d.place(-gap,gap,lift*.62f,lift*.34f,-.13f*(1-d.s(39,44)),.09f*(1-d.s(39,44)));
    for(int i:{0,1}){
        bool ice=i;
        Player& p=ice?d.beta:d.a;
        Pose dash=sprint(ice,phase+.5f*i,1,ice?.35f:.15f);
        Pose flight=fly(ice);
        flight.arm[1]={{.17f,.067f,-.338f},{.91f,.74f,-.86f},ice?.34f:1.f,26,0,1};
        flight.arm[0]={{-.075f,-.04f,.385f},{-.92f,-.61f,-.31f},.34f,-17,18,.49f};
        flight.chest.y=31.f;flight.chest.z=ice?-18:19;
        p.pose=chain(b,{{32.25,spring(ice)},{32.65,dash},{38.71,dash},{40.62,flight},{42.9,flight},
                        {44.12,woundUp(ice)},{45,punch(ice)}});
        p.pose.wind=max(p.pose.wind,1.f);
        p.pose.arm[1].charge=.73f+.27f*d.s(39,44);
        p.pose.arm[0].charge=max(.22f,p.pose.arm[0].charge);
        focus(p.face,ice?.79f:.94f,.79f,.69f*d.h(39+i,43.7,46.3),.41f+.45f*lift);
        p.face.gy=ice?.34f*lift:-.21f*lift;
        crossing(d,p,phase);
    }
    d.meet({0,1.25f,.097f},d.s(44.36,45));
}
inline void exchange(Duo& d){
    using namespace Move;
    float b=d.b;
    float l=curve(b,{{45,-1.031f,.28f},{45.35,-.99f},{46.9,-1.27f},{48.5,-.713f,.27f},{49.5,-.69f},
               {50.62,-.92},{51.5,-.751f},{52.5,-1.139f},{54,-.793f},{55.5,-.609f},
               {56.5,-.91f},{57.5,-.738f},{58.83,-.98f},{59.5,-.719f},{61,-.947f},{62.5,-.72f},{63.5,-.95f},{64.5,-1.77f,-1.02f}});
    float right=curve(b,{{45,1.031f,-.28f},{45.33,.99f},{46.5,1.26f},{47.9,.966f},{48.5,.897f},{49.62,.823f},
               {50.62,.92f},{51.5,.624f,-.115f},{52.7,.77f},{54,.683f},{55.5,.86f},{57.5,.744f},
               {58.5,1.08f},{59.5,.61f},{60.66,.87f},{62.5,.617f},{63.5,1.06f},{64.5,1.81f,1.03f}});
    float spin=d.s(57.2,59.5);
    float rise=d.h(57.5,59.31,60.79);
    d.place(l,right,.21f*rise,0,-.073f*d.h(47,49,54),-.188f*d.h(53,55,58));
    d.turn=curve(b,{{45,0},{48.5,13},{51.5,4},{56,-18},{60,-11},{64.5,0}});
    Pose shed=set(false,b);shed.arm[1].reach={.183f,-.14f,.287f};
    Pose elbow=hook(true,-.31f);elbow.arm[0].charge=.58f;
    Pose high=kick(false,.91f);high.pelvis.y=.84f;
    Pose absorb=guard(true,.24f);absorb.chest={-13,-12,-18};absorb.head.x=-8;
    Pose chill=push(true);chill.pelvis.y=.671f;
    d.a.pose=chain(b,{{45,punch(false)},{45.51,punch(false)},{46.89,woundUp(false)},
        {48.5,punch(false,.82),.5},{49.52,hook(false,.68)},{50.62,guard(false,-.86)},
        {51.5,guard(false,-.68)},{52.38,stagger(false,-1)},{53.16,duck(false)},
        {54,hook(false,-1)},{54.91,woundUp(false)},{55.5,punch(false,.62)},{56.42,slip(false)},
        {57.5,guard(false)},{58.11,chamber(false)},{58.71,tuck(false)},{59.5,high},{59.91,high},
        {60.83,skid(false)},{61.81,shed},{62.5,guard(false,-.31)},{63.5,stagger(false)},{64.5,skid(false)}});
    d.beta.pose=chain(b,{{45,punch(true)},{45.51,punch(true)},{46.7,guard(true)},{48.5,guard(true,.66)},
        {49.39,duck(true)},{50.69,chamber(true)},{51.5,kick(true,.24f)},{52.17,kick(true,.21f)},
        {53.16,set(true,b)},{54,slip(true,-1)},{55.5,guard(true,.48f)},{56.41,woundUp(true)},
        {57.5,elbow},{58.56,set(true)},{59.5,absorb},{60.71,conjure(true,.82f)},
        {61.72,rear(true)},{62.5,chill},{63.21,chill},{64.5,skid(true)}});
    d.a.angle.y+=360*spin;
    d.meet({0,1.25f,.097f},d.s(45.514,45.179));
    d.meet({.28f,1.39f,.112f},d.h(48.113,48.5,49.08));
    d.boot(true,{-.284f,1.126f,.106f},d.h(50.83,51.5,52.33));
    d.strike(false,{-.454f,1.106f,.117f},d.h(50.73,51.5,52.22));
    d.strike(false,{.181f,.968f,.081f},d.h(53.39,54,54.55));
    d.meet({.383f,1.307f,.071f},d.h(55.011,55.5,55.99));
    d.meet({-.183f,1.16f,.191f},d.h(56.74,57.5,57.98));
    d.boot(false,{.12f,1.511f,.122f},d.h(59.09,59.5,60.32));
    d.strike(true,{.31f,1.466f,.087f},d.h(58.8,59.5,60.19));
    d.meet({-.222f,1.126f,.07f},d.h(61.87,62.5,63.53));
    d.a.flow.z+=3.42f*d.h(51.5,52,53.6)+3.11f*d.s(62.42,63.5);
    d.beta.flow.z+=2.98f*d.h(59.5,59.91,61)+2.91f*d.s(62.57,63.7);
    focus(d.a.face,.91,.87,.52f*d.h(44,45,46.3)+.24f*d.h(50.91,52,53)+.76f*d.h(58.9,59.46,60.74),.65);
    focus(d.beta.face,.73f,.64f,.31f*d.h(44,45,46.3)+.58f*d.h(56.72,57.48,58.3)+.49f*d.h(61.74,62.62,64),.5f);
    d.a.face.blink=d.h(51.56,51.8,52.38);d.beta.face.blink=d.h(59.58,59.82,60.22);
    d.beta.face.smile=.51f*d.h(48.5,50.2,51.9);
    against(d);
}
inline void prologueNotes(){
    track.add(0,BELL,0,.88f,FIXED,{0,2.6,-10});
    track.add(2,CHIME,1,.58f,EYESL);track.add(4,CHIME,-1,.53f,EYESR);
    track.add(6.5,AIR,-1,.39f,RHAND);
    track.add(8.5,CALL,1,.86,LHAND);track.add(10.5,THRUM,1,.52,LHAND);
    track.add(12.5,CALL,-1,.91,RHAND);track.add(14,CHIME,-1,.46,RHAND);
    track.add(16,STEP,1,.67,LFOOT);track.add(18,STEP,-1,.67,RFOOT);
    track.add(20,CAST,-1,.67,RHAND);track.add(22,RING,1,.63,LROOT);
    track.add(24,RING,-1,.74,RROOT);track.add(26,AIR,1,.58,LBACK);
    track.add(16.41,CAST,1,.87,LHAND);
    track.add(18,HIT,1,.61,RHAND);track.add(18.71,CAST,-1,.71,RHAND);
    track.add(19.85,HIT,-1,.61,LHAND);track.add(20.31,CAST,-1,.69,RHAND);
    track.add(22.02,STEP,-1,1.315,FIXED,{-6.7f,0,.57f});
    track.add(22.27,CAST,-1,.63,RHAND);track.add(24,HIT,-1,.702,LHAND);
    track.add(27.25,CAST,1,.71,LHAND);track.add(27.33,CAST,-1,.69,RHAND);
    track.add(28.5,BREAK,0,1.47f,FIXED,{0,1.24f,.108f});
    track.add(29.953,STEP,1,.737f,LHEEL);
    track.add(29.963,STEP,-1,.653f,RHEEL);
    track.add(30.5,CHIME,0,.32,MEET);
    for(int j=0;j<4;j++){
        float b=32.5f+j*2;
        track.add(b,STEP,1,.617f,LFOOT);
        track.add(b,STEP,-1,.566f,RHEEL);
        if(j<3){
            track.add(b+1,STEP,1,.44f+.053f*j,LHEEL);
            track.add(b+1,STEP,-1,.43f+.053f*j,RFOOT);
        }
        track.add(b+.5f,AIR,j%2?-1:1,.34f,j%2?RCORE:LCORE);
    }
    track.add(39.5,TURN,1,.75f,LCORE);track.add(40,RING,-1,.78f,RROOT);
    track.add(42.5,AIR,0,.76f,MEET);
    track.add(45,HIT,0,1.29f,MEET);
    track.add(46.86,STEP,1,.524f,LHAND);
    track.add(47,TURN,1,.71f,LHAND);
    track.add(48.5,HIT,1,.65f,MEET);track.add(49.5,AIR,1,.66f,LHAND);
    track.add(51.5,HIT,-1,.86f,RFOOT);track.add(52.5,STEP,1,.65f,LHEEL);
    track.add(54,AIR,1,.79f,LHAND);track.add(55.5,HIT,1,.68f,MEET);
    track.add(57.5,HIT,-1,.61f,MEET);track.add(58.5,TURN,1,.91f,LFOOT);
    track.add(59.5,HIT,1,1.04f,LFOOT);track.add(60.75,STEP,1,.85f,LFOOT);
    track.add(61.5,CAST,-1,.71f,RHAND);
    track.add(62.5,BREAK,-1,1.18f,MEET);track.add(64.5,STEP,0,.84f,LROOT);
}
}
