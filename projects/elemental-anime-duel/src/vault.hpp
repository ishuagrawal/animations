#pragma once
#include "staccato.hpp"
namespace Score {
inline Pose rising(bool ice){
    Pose p=Move::leap(ice);p.chest={-14,-47,-16};p.hips={-6,-18,-3};p.head={-39,-2,-8};
    p.arm[1]={{-.124f,.57f,.27f},{.73f,-.59f,-.36f},ice?.08f:1.f,-47,7,1};
    p.arm[0]={{-.158f,-.28f,-.342f},{-.8f,-.12f,-1},.86f,2,7,.58f};
    p.wind=1.19f;return p;
}
inline Pose moonsault(bool ice){
    Pose p=Move::leap(ice);p.chest={-19,-24,-16};p.head={-22,8,11};
    p.arm[1]={{.037f,.526f,.281f},{.62f,-.43f,.54f},.124f,26,-16,1};
    p.arm[0]={{-.431f,.383f,-.117f},{-.91f,.36f,-.54f},.31f,-13,-4,.61f};
    p.leg[1]={{.24f,.28f,-.237f},{71,24,7},{.68f,0,1},.83f};
    p.leg[0]={{-.23f,.64f,-.68f},{58,-13,6},{-.97f,.29f,1},.74f};
    return p;
}
inline Pose sweepLow(bool ice){
    Pose p=Move::skid(ice);
    p.pelvis={-.04f,.343f,.031f};p.hips={-7,-42,-8};p.chest={-17,-37,-32};p.head={-2,9,-17};
    p.leg[1]={{.058f,.117f,.881f},{-11,14,16},{.23f,.69f,1},1};
    p.leg[0]={{-.31,.138,-.138},{38,-73,-12},{-.94,.25,.27}};
    p.arm[0]={{-.23f,-.573f,-.163f},{-.56f,.066f,-.57f},.19f,-69,44,.61f};
    p.arm[1]={{.14f,.23f,.184f},{.79f,-.76f,.15f},.87f,-19,11,.36f};
    p.wind=1;return p;
}
inline Pose hipTurn(bool ice){
    Pose p=Move::chamber(ice);p.pelvis.y=.77f;p.chest={17,-23,-26};p.head={13,-19,-26};
    p.arm[1]={{.424f,.157f,-.183f},{.67f,.93f,-.77f},.56f,-44,9,.891f};
    p.arm[0]={{.041f,.139f,.306f},{-.61f,-.43f,0},.31f,-23,0,.71f};
    p.leg[0]=Move::fly(ice).leg[0];return p;
}
inline Pose invert(bool ice){
    Pose p=Move::tuck(ice);
    p.chest={31,0,-6};p.hips={-21,-3,0};p.head={-36,-14,7};
    p.arm[1]={{.144f,.52f,.28f},{.73f,-.32f,-.51f},.16f,8,8,.98f};
    p.arm[0]={{-.153f,.431f,.202f},{-.66f,.07f,-.43f},.36f,-38,0,.89f};
    p.leg[0]={{-.293f,.12f,-.226f},{76,-11,0},{-.89f,-.12f,.94f},.56f};
    p.leg[1]={{.217f,.331f,.51f},{48,23,8},{.56f,.63f,1},.89f};p.wind=.81;
    return p;
}
// The vault takes place above one intersection. A half turn exchanges the
// fighters' screen directions at the top. The next sweep orbits a planted palm.
inline void reprise(Duo& d){
    using namespace Move;
    float b=d.b;
    float half=d.s(114.46,116.78);
    float l=curve(b,{{112.5,-2.61f},{113.5,-2.05f,.91f},{114.6,-.92f,.85f},{115.5,-.203f,.32f},{115.96,-.079f},
        {116.99,-1.07f,-.81f},{117.64,-1.36f},{118.29,-1.12f,.47f},{119.5,-.929f,.17f},{120.86,-.48f},
        {121.5,-.234f,.42f},{123.5,.68f,.33f},{124.12,.74f},{125,1.092f,.52f},{126,1.408f,.29f},{127.27,1.62f},
        {128,1.46f},{129.5,.94f,-.32f},{131.5,-.236f,-.49f},{132.7,-1.29f,-.79f},{133.55,-2.09f,-.47f},
        {134.5,-2.34f},{135.5,-1.73f},{136.5,-1.99f},{137.7,-1.463f,.57f},{139.5,-.484f,.35f},{140.5,-.529f},
        {142,-1.57f,-.71f},{143.89,-3.32f,-.494f},{145,-3.69f}});
    float y=curve(b,{{112.5,2.43f},{113.29,2.02f,-.74f},{114.52,.774f,-.77f},{115.5,.196f,-.48f},{115.84,.107f},
        {116.73,.89f,1.02f},{117.59,1.32f},{118.5,1.19f,-.83f},{119.5,.996f,-.14f},{120.5,.74f,.42f},{121.59,1.423f},
        {122.57,1.78f},{123.5,1.923f},{124.2,2.02f},{125,2.094f,.22f},{126.44,2.95f,.44f},{127.38,3.14f},
        {129.49,2.62f,-.57f},{131.5,1.18f,-.81f},{132,1.02f,-.43f},{133.48,.419f,-.66f},{134.74,-.21f,-.69f},
        {135.5,-.39f},{136.73,.31f},{138,.71f},{139.5,1.086f},{141,1.55f,.53f},{143.8,3.144f,.44f},{145,3.417f}});
    float hop=1.497f*arc(d.u(113.64,117.52));
    float h1=curve(b,{{112.5,0},{117.2,0},{119.5,.027f,.016f},{120.76,0},{125,0},{126.63,1.689f,.79f},
        {128.78,2.81f},{130.36,2.53f,-.33f},{131.5,1.72f,-.66f},{133.53,.0f},{135.5,.0f},
        {136.9,.68f,.62f},{139.5,1.27f},{141.6,.86f,-.49f},{143.6,0},{145,0}});
    float h2=curve(b,{{112.5,0},{118.63,0},{119.5,.021f},{121.4,0},{125,0},{126.5,2.174f,1.26f},
        {128,3.47f,.27f},{129.17,3.63f},{130.57,2.98f,-.59f},{131.5,2.266f,-.49f},
        {132.76,1.76f},{134.42,1.021f,-.53f},{135.5,.237f},{136.69,.47f},{138.96,1.479f},
        {139.5,1.33f},{141,1.61f},{143.73,0},{145,0}});
    d.place(l,y,h1,h2+hop,.12f*d.h(113,115.5,117.6)-.191f*d.h(118.13,119.5,121),.12f*d.h(113.9,115.5,117.4));
    d.turn=curve(b,{{112.5,-8},{114.46,2},{116.78,182},{120,169},{123.5,193},{125,181},
           {128,226},{131.5,284},{135.5,333},{139.5,351},{145,362}});
    Pose sprint=run(false,(b-112.75f)*.39f,1,.47f);
    Pose fast=run(true,(b-112.44f)*.41f,1,.17f);
    Pose kneel=duck(false);kneel.chest.z=-19;kneel.pelvis.y=.46f;
    kneel.arm[1].reach={.219f,.303f,.11f};kneel.arm[1].grip=.94f;kneel.head.x=-16;
    Pose lower=sweepLow(false);lower.leg[1].goal.z=.8f;lower.leg[1].goal.y=.16f;
    lower.arm[0].reach={-.29f,-.43f,.117f};
    Pose ash=guard(false,-1);ash.head.x=14;ash.pelvis.y=.558f;ash.chest={38,-38,17};
    Pose coil=woundUp(false);coil.pelvis.y=.51f;coil.chest.x=31;coil.arm[1].reach={.206f,-.264f,-.081f};
    Pose upper=rising(false);upper.leg[0]=punch(false).leg[0];upper.leg[1]=punch(false).leg[1];upper.pelvis.y=.809f;
    Pose take=guard(true,-.897f);take.chest={24,-23,21};take.head={14,-9,7};take.arm[1].grip=.31f;
    Pose twist=moonsault(true);twist.head.x=-42;
    Pose fall=flung(false);fall.head.x=-11;
    Pose catchL=airborne(guard(false,.46f),fly(false));
    Pose whip=airborne(kick(true,-.67f),fly(true));whip.leg[1]=kick(true,-.75f).leg[1];whip.chest.z=34;
    Pose cut=airborne(punch(true,-1),dive(true));cut.arm[1].reach.y=-.36f;cut.chest.x=51;cut.head.x=25;
    Pose drive=airborne(hook(false,-.31f),dive(false));drive.chest.x=29;
    Pose pushB=airborne(push(true),fly(true));
    d.a.pose=chain(b,{{112.5,spring(false)},{112.93,sprint},{114.48,sprint},{114.95,duck(false)},{115.5,kneel},{116.23,kneel},
        {117.33,skid(false)},{118.39,chamber(false)},{119.5,lower},{120.1,lower},{120.9,skid(false)},
        {122.27,run(false,1.96f+.36f*(b-121.5f))},{123.5,punch(false,.51f)},{124.49,coil},{125,upper},{125.48,upper},
        {126.72,rising(false)},{127.55,leap(false)},{128.81,dive(false)},{129.53,airborne(scythe(false),fly(false))},
        {130.39,hipTurn(false)},{131.5,catchL},{132.44,fall},{132.99,tuck(false)},{133.58,skid(false)},{134.73,ash},
        {135.5,guard(false,-.38f)},{136.16,rear(false)},{137.26,leap(false)},{138.47,airborne(woundUp(false),leap(false))},
        {139.5,drive},{140.28,drive},{141,flung(false)},{142.62,tuck(false)},{143.54,skid(false)},{145,fold(false)}});
    d.beta.pose=chain(b,{{112.5,fold(true)},{113.13,fast},{113.55,fold(true)},{114.18,leap(true)},{115.5,invert(true)},{116.57,tuck(true)},
        {117.49,skid(true)},{118.4,run(true,1.56f+.29f*(b-118))},{119.5,sweepLow(true)},{119.97,sweepLow(true)},
        {120.7,slip(true)},{121.94,set(true,b)},{122.8,conjure(true,.33f)},{123.5,guard(true,.78f)},
        {124.36,hook(true,-.4f)},{125,take},{125.43,stagger(true)},{126.68,flung(true)},
        {127.96,twist},{128.3,tuck(true)},{129.5,airborne(slip(true,-1),hover(true,b))},{130.51,hipTurn(true)},{131.5,whip},
        {132.08,whip},{133,tuck(true)},{134.45,dive(true)},{135.5,cut},{136.51,airborne(rear(true),fly(true))},
        {137.51,moonsault(true)},{138.74,airborne(conjure(true,.81),hover(true,b))},{139.5,pushB},{140.39,pushB},
        {141.51,wide(true)},{142.93,leap(true)},{143.75,skid(true)},{145,conjure(true,.84f)}});
    turnOver(d.beta,{360*half-360*d.s(126.58f,129.74f),0,0});
    turnOver(d.a,{-360*d.s(131.64,133.71)+360*d.s(141,143.68),0,0});
    d.beta.angle.y-=360*d.s(129.93,131.49);d.a.angle.y+=360*d.s(117.59f,119.48f);
    float pulse=d.h(115.09,115.5,115.96);
    d.strike(false,{-.01f,1.337f,.32f},pulse);
    d.strike(true,{.034f,1.404f,.32f},pulse);
    d.boot(true,{.244f,.194f,.073f},d.h(118.91,119.5,120.17));
    d.boot(false,{-.176f,.215f,.087f},d.h(118.91,119.5,120.17));
    // Fold away from the scuff immediately after contact. The front
    // boots follow separate arcs while the rear palms support the turn.
    float sweepRecoil=d.w(119.58,119.981,120.23,120.693);
    d.a.pose.leg[1].goal+=V{.066f,.041f,-.149f}*sweepRecoil;
    d.beta.pose.leg[1].goal+=V{-.058f,.117f,-.211f}*sweepRecoil;
    d.strike(true,{1.012f,.119f,-.057f},d.h(119,119.5,120.18),0);
    d.strike(false,{-.961f,.109f,-.299f},d.h(119,119.5,120.18),0);
    d.meet({1.481f,1.273f,.138f},d.h(122.73,123.5,124.1));
    d.meet({1.756f,1.417f,.144f},d.h(124.5,125,125.66));
    d.boot(true,{.35f,2.982f,.133f},d.h(131,131.5,132.14));
    d.strike(false,{.14f,2.926f,.123f},d.h(130.87,131.5,132.12));
    d.meet({-1.156f,1.176f,.104f},d.h(134.81,135.5,136.08));
    d.meet({.298f,2.391f,.121f},d.w(138.74,139.5,140.11,140.87));
    d.a.flow.y+=.91f*d.h(131.5,133,134.39);d.beta.flow.y+=.91f*d.h(129,131.87,134.52);
    d.a.flow.z+=3.92f*d.w(140.03f,141.13f,143.68f,144.86f);
    d.beta.flow.z+=3.31f*(d.w(124.99,125.57,127.36,129.31)+d.w(140.07,141.3,142.91,144.61));
    d.a.face.gy=.39f*(hop*.55f+d.h(123.91,125.5,129));
    d.beta.face.gy=-.49f*d.h(125,127.4,130);
    focus(d.a.face,.94f,.87f,.38f*d.h(114,115.53,116.7)+.92f*d.h(124.11,125.51,127.51)+.31f*d.h(131.42,132.1,133.54)+.72f*d.h(138.51,139.78,140.8),.64f);
    focus(d.beta.face,.79f,.84f,.53f*d.h(118,119.5,120.77)+.33f*d.h(125,125.66,127.66)+.69f*d.h(130.29,131.49,132.53)+.71f*d.h(137.52,139.71,140.88),.69f);
    d.a.face.blink=d.h(131.54,131.92,132.7)+.66f*d.h(141,142,143.82);
    d.a.face.wide=.42f*d.h(130,131.27,131.52);
    d.beta.face.blink=d.h(125.13,125.57,126.24);
    d.beta.face.wide=.56f*d.h(124.22,124.82,125.23);
    d.beta.face.squint=.39f*d.h(137.8,139.68,141.31);
}
inline void vaultNotes(){
    track.add(112.5,STEP,1,.88,LFOOT);track.add(113.21,STEP,-1,.81,RFOOT);
    track.add(113.73,STEP,-1,.84,RHEEL);track.add(114.5,TURN,-1,.73,RCORE);
    track.add(115.5,HIT,-1,.719,MEET,{},-Y);
    track.add(116.5,AIR,-1,.53,RFOOT);track.add(117.42,STEP,-1,.94,RHEEL);
    track.add(118,TURN,1,.72,LFOOT);track.add(119.5,HIT,0,.86,LFOOT);
    track.add(120.5,STEP,1,.71,LHEEL);track.add(121.7,STEP,1,.66,LFOOT);
    track.add(122.5,THRUM,1,.56,LCORE);track.add(123.5,HIT,1,.61,MEET);
    track.add(124.5,STEP,1,.82,LHEEL);track.add(125,BREAK,1,1.26,MEET,{},Y);
    track.add(126.1,STEP,1,1.137,LFOOT);track.add(127,TURN,-1,.83,RCORE);track.add(128,CAST,1,.67,LHAND);
    track.add(129.5,AIR,1,.78,LHAND);track.add(130.5,TURN,-1,.62,RFOOT);
    track.add(131.5,HIT,-1,1.08,RFOOT,{},unit(-Y+X*.4f));
    track.add(132.5,AIR,1,.52,LCORE);track.add(133.5,STEP,1,1.33,LROOT);
    track.add(134.55,CAST,-1,.51,RHAND);track.add(135.5,HIT,-1,.97,MEET);
    track.add(136.75,STEP,1,1.07,LHEEL);track.add(137.5,RING,-1,.57,RHAND);
    track.add(138.5,THRUM,1,.89,LHAND);track.add(139.5,BREAK,0,1.22,MEET);
    track.add(141,TURN,1,.86,LCORE);track.add(142.5,TURN,-1,.64,RCORE);
    track.add(143.6,STEP,1,.99,LROOT);track.add(143.8,STEP,-1,.94,RFOOT);
}
}
