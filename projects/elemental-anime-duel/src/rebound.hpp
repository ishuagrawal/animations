#pragma once
#include "fugue.hpp"
namespace Score {
// Fall through the throat of the tower. Derivatives are given in metres
// per beat, including opposite signs on either side of the drum strikes.
inline Pose driveFoot(bool ice){
    using namespace Move;
    Pose p=splitKick(ice,-.82f);p.chest={14,-31,21};p.hips={17,-28,-8};
    p.head={23,12,14};
    p.leg[1]={{.03f,.473f,.693f},{29,6,-5},{.371f,.31f,1},1};
    p.arm[1].reach={.416f,.341f,-.191f};p.arm[0].reach={-.316f,.26f,.327f};
    return p;
}
inline Pose sink(bool ice,bool right=false){
    using namespace Move;
    Pose p=spring(ice);p.pelvis.y=.442f;p.pelvis.z=-.061f;
    p.leg[0].goal={-.26f,.147f,-.729f};
    p.leg[1].goal={.217f,.091f,.451f};
    p.chest={59,-27,-29};p.hips={28,-16,-11};
    p.head={33,24,-19};p.arm[1].charge=.93f;
    p.arm[1].reach={.077f,-.634f,.087f};p.arm[1].pole={1,-.77f,-.34f};
    p.arm[0].reach={-.304f,.364f,-.369f};
    p.wind=1.29f;
    return right?p.mirror():p;
}
inline Pose diveFist(bool ice,float high){
    using namespace Move;
    Pose p=cutDown(ice,19);
    p.chest={56+high*11,-51,-24};p.hips={51,-37,9};p.head={28,17,11};
    p.arm[1].reach={-.06f,-.59f,.19f};p.arm[1].grip=1;
    p.leg[1].goal.y+=.14f;
    return p;
}
inline Pose floatPress(bool ice){
    Pose p=Move::airborne(Move::push(ice),Move::leap(ice));
    p.chest={-14,-1,-4};p.head={-31,3,-5};
    p.arm[0].reach={-.077f,.331f,.346f};p.arm[1].reach={.137f,.337f,.443f};
    return p;
}
inline void rebound(Duo& d){
    using namespace Move;
    float b=d.b;
    d.realm=RUIN;
    d.turn=curve(b,{{272.5,324,-33},{273.82,267,-47},{274.94,227,-18},{275.62,221,4},
        {276.83,242,28},{277.43,251},{278,244,-31},{278.953,214,-41},{280.5,184}});
    d.a.origin=rail(b,{
        {272.5,{-1.136f,9.503f,.223f},{-1.31f,-.214f,-.451f}},
        {273.39,{-2.036f,8.576f,.209f},{-.21f,-1.684f,.372f}},
        {274.16,{-1.66f,7.039f,.48f},{1.193f,-1.69f,-.149f}},
        {275,{-.627f,5.911f,.121f},{.347f,-1.629f,-.367f}},
        {275.31,{-.632f,5.287f,.103f},{-.093f,-2.13f,.087f}},
        {276,{-.453f,3.76f,-.038f},{.317f,-2.6f,-.31f}},
        {276.777,{-.411f,2.562f,-.311f},{.173f,-.363f,-.141f}},
        {277.46,{-.31f,2.166f,-.128f},{-.41f,-1.36f,.26f}},
        {278,{-.381f,1.249f,.133f},{-.746f,-.85f,.243f}},
        {278.521,{-1.38f,.946f,.179f},{-2.07f,-.917f,.149f}},
        {279,{-2.313f,0,.182f},{-1.351f,-2.66f,.163f}}});
    if(b>279)d.a.origin=rail(b,{
        {279,{-2.313f,0,.182f},{-1.351f,0,.163f}},
        {279.617,{-2.714f,0,.216f},{-.163f,0,-.128f}},
        {280.5,{-2.837f,0,.107f},{.124f,0,-.13f}}});
    d.beta.origin=rail(b,{
        {272.5,{1.647f,9.709f,-.143f},{.066f,-.227f,.14f}},
        {273.17,{1.989f,9.316f,-.293f},{.163f,-1.073f,-.184f}},
        {274.3,{1.319f,7.06f,-.316f},{-1.47f,-2.61f,.117f}},
        {275,{.602f,5.619f,-.067f},{-.27f,-1.481f,.137f}},
        {275.5,{.593f,4.474f,-.09f},{.121f,-2.91f,-.047f}},
        {276,{.769f,2.82f,-.196f},{.39f,-3.39f,.16f}},
        {277,{1.319f,0,.02f},{.291f,-3.97f,.214f}}});
    if(b>277)d.beta.origin=rail(b,{
        {277,{1.319f,0,.02f},{.291f,0,.214f}},
        {277.25,{1.326f,0,.024f},{-.46f,.14f,-.016f}},
        {278,{.697f,.913f,.037f},{-.773f,1.644f,-.227f}},
        {278.628,{.516f,1.644f,-.227f},{.561f,.184f,-.21f}},
        {279.38,{1.281f,1.171f,-.286f},{.813f,-1.16f,.037f}},
        {280,{1.814f,0,-.107f},{.639f,-2.229f,.133f}}});
    if(b>280)d.beta.origin=rail(b,{{280,{1.814f,0,-.107f},{.639f,0,.133f}},{280.5,{1.948f,0,-.149f},{}}});
    Pose p=airborne(rear(false),dive(false));p.head.x=13;
    Pose swipe=airborne(punch(false,-1),fly(false));swipe.chest.x=41;
    Pose a=driveFoot(false);a.leg[1].angle.x=26;
    Pose c=airborne(chamber(false),tuck(false));c.chest.z=16;
    Pose brace=airborne(guard(false,-1),dive(false));brace.head.x=37;
    Pose guardLow=floatGuard(true,.21f,true);
    Pose block=airborne(guard(true,1),leap(true));block.chest.x=-13;block.head.x=-17;
    Pose push=uppercut(true);push.head.x=-9;push.arm[1].reach={-.091f,.28f,.47f};
    Pose back=moonsault(true);back.arm[1].charge=.747f;
    Pose skidL=skid(false);skidL.arm[1].charge=1;
    Pose finish=fold(false);finish.head.x=-2;
    d.poses(chain(b,{{272.5,tuck(false)},{273.147,moonsault(false)},{273.71,carve(false,-1)},
        {274.268,p},{274.64,airborne(rear(false).mirror(),fly(false))},{275,swipe},
        {275.46,c},{276,a},{276.511,hipTurn(false)},{277,tuck(false)},{277.56,diveFist(false,1)},{278,brace},
        {278.31,airborne(stagger(false),dive(false))},{278.69,carve(false,-1)},
        {279,sink(false)},{279.38,skidL},{279.878,spring(false)},{280.5,finish}}),
        chain(b,{{272.5,wide(true)},{273.21,hipTurn(true)},{273.87,jet(true,b)},{274.548,whirlPalm(true,0,0,4)},
        {275,guardLow},{275.483,airborne(stagger(true,-1),fly(true))},{276,block},{276.471,flung(true)},
        {276.784,fly(true)},{277,sink(true)},{277.271,spring(true)},{278,push},{278.38,back},
        {279,tuck(true)},{279.621,hover(true,b)},{280,spring(true)},{280.5,set(true,b)}}));
    turnOver(d.a,{29*d.h(272.5,273.12,274.27)-360*d.s(276.09,277.823),
        -360*d.s(273.39,274.993),183+177*d.s(272.5,273.851)-58*d.h(275.46,276.31,277.99)
        +360*d.s(278.09,279)});
    turnOver(d.beta,{357*d.s(272.72,274.627)-360*d.s(278.14,279.986),
        27*d.h(274.5,275,275.77),56*(1-d.s(272.5,273.96))-22*d.h(275.12,275.73,276.28)
        +360*d.s(276.24,277)});
    d.beta.angle.x+=3*d.s(274.87,275.37);
    d.meet({.013f,6.847f,-.04f},d.w(274.73,274.982,275.059,275.38),1,0,.064f);
    V heel={.159f,4.172f,-.141f};
    d.boot(false,heel+V{-.177f,.123f,-.018f},d.h(275.57,276,276.51));
    d.strike(true,heel,d.h(275.688,276,276.137));
    d.strike(true,{.82f,.058f,.201f},d.w(276.81,277,277.16,277.46));
    d.meet({.163f,2.18f,.218f},d.h(277.61,278,278.371));
    d.strike(false,{-1.843f,.066f,.394f},d.w(278.83,279,279.123,279.529));
    float descent=d.w(272.5,273.24,276.54,277.09);
    d.a.flow={.268f,.492f+1.39f*descent,-1.28f+2.84f*d.w(278.11,278.441,279.51,280.41)};
    d.beta.flow={-.471f,.388f+1.91f*descent,-1.371f+2.44f*d.w(275.19,275.83,277,277.31)};
    focus(d.a.face,.946f,.772f,.13f+.49f*d.h(272.51,273.73,274.64)+.63f*d.h(274.63,275,275.41)
      +.819f*d.h(275.53,276,276.5)+.61f*d.h(277.39,277.91,278.33)+.41f*d.h(278.72,279.33,280.21),.883f);
    d.a.face.wide=.943f*d.h(277.67,278.07,278.4);
    d.a.face.blink=d.h(278.24,278.56,278.86)+d.h(278.89,279.13,279.624);
    focus(d.beta.face,.919f,.74f,.121f+.348f*d.h(273.317,274.092,274.76)+.631f*d.h(275.53,276.27,277.41)
        +.687f*d.h(277.4,278,278.72)+.452f*d.h(279.48,280,280.5),.798f);
    d.beta.face.blink=d.h(276.23,276.671,277.12);
    d.beta.face.wide=.826f*d.h(274.71,275.52,276.086);
}
inline void reboundNotes(){
    track.add(272.5,TURN,1,.735f,LFOOT);track.add(273,AIR,-1,.69f,RHAND);
    track.add(273.5,TURN,-1,.647f,RCORE);track.add(274,TURN,1,.792f,LHAND);
    track.add(274.5,AIR,1,.718f,LBACK);track.add(275,HIT,1,.828f,LHAND);
    track.add(275.5,TURN,1,.612f,LFOOT);track.add(276,HIT,1,1.011f,RHAND);
    track.add(276.5,AIR,-1,.616f,RCORE);track.add(277,BREAK,-1,1.312f,RHAND,{},Y);
    track.add(277.5,TURN,-1,.78f,RHAND);track.add(278,HIT,-1,1.116f,MEET);
    track.add(278.5,TURN,1,.718f,LCORE);track.add(279,BREAK,1,1.244f,LHAND,{},Y);
    track.add(279.52,AIR,-1,.48f,RFOOT);
    track.add(280,STEP,-1,.941f,RFOOT);
}
}
