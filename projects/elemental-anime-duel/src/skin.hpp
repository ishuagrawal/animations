#pragma once
#include "rebound.hpp"
namespace Score {
inline Pose skate(bool ice){
    Pose p=sweepLow(ice);
    p.pelvis={-.086f,.263f,.017f};
    p.chest={-49,-49,-31};p.hips={-27,-29,14};
    p.head={-17,-16,-22};
    p.arm[0].reach={-.113f,-.31f,-.271f};p.arm[0].pole={-.83f,-.23f,-.84f};
    p.arm[1].reach={.389f,-.473f,.144f};p.arm[1].pole={.87f,.26f,.239f};
    p.leg[0]={{-.271f,.107f,.47f},{-19,-34,16},{-.39f,1,.17f},.613f};
    p.leg[1].goal={.164f,.133f,.836f};
    return p;
}
inline Pose rollBack(bool ice){
    Pose p=Move::leap(ice);
    p.chest={34,-29,3};p.head={31,19,-19};
    p.arm[0]={{-.31f,-.39f,.31f},{-.94f,-1,-.17f},.78f,-17,8,.874f};
    p.arm[1]={{.211f,-.213f,.522f},{.87f,-1,-.17f},.24f,-31,13,.731f};
    p.leg[0].goal={-.161f,.411f,-.526f};
    p.leg[1].goal={.137f,.721f,.379f};
    return p;
}
inline Pose wheelKick(bool ice){
    Pose p=Move::kick(ice,1);
    p.hips={-21,-48,18};p.chest={-31,-54,26};p.head={-3,-29,16};
    p.leg[1].goal={.044f,1.236f,.809f};
    p.arm[1].reach={.31f,-.078f,-.38f};
    return p;
}
inline void taut(Duo& d){
    using namespace Move;
    d.realm=RUIN;float b=d.b;
    d.turn=184;
    // The low slide changes the order of the fighters. They rotate about
    // their own centres and the screen direction stays fixed until takeoff.
    d.a.origin=rail(b,{
        {280.5,{-2.837f,0,.107f},{.124f,0,-.13f}},
        {281,{-2.294f,0,.103f},{2.827f,0,0}},
        {281.76,{-.14548f,0,.103f},{2.827f,0,.292f}},
        {282.19,{1.013f,0,.416f},{2.66f,0,.81f}},
        {282.56,{1.929f,0,.623f},{2.24f,0,.13f}},
        {283,{2.795f,0,.493f},{.866f,0,-.647f}},
        {283.41,{2.928f,0,.184f},{-.342f,0,-.73f}},
        {284,{2.562f,0,.028f},{-.544f,0,.014f}},
        {284.49,{2.557f,0,.086f},{-.268f,.47f,.048f}},
        {285.11,{2.23f,.743f,.086f},{-.497f,.684f,-.061f}},
        {285.44,{2.041f,.887f,.071f},{-.687f,0,.036f}},
        {286,{1.426f,.688f,.011f},{-.76f,-.86f,-.097f}},
        {286.71,{.856f,0,.023f},{-1.26f,-1.38f,.139f}}});
    if(b>286.71)d.a.origin=rail(b,{{286.71,{.856f,0,.023f},{-.974f,0,.14f}},
                {287,{.676f,0,.116f},{-.381f,0,.25f}},{288.5,{-.627f,0,.301f},{-.86f,0,-.06f}}});
    d.beta.origin=rail(b,{
        {280.5,{1.948f,0,-.149f},{}},{281.392,{1.814f,0,-.16f},{-.46f,0,-.079f}},
        {282,{1.526f,0,-.247f},{-.34f,0,-.276f}},
        {282.36,{1.231f,.233f,-.357f},{-1.176f,1.44f,-.196f}},
        {282.61,{.93f,.517f,-.37f},{-.746f,.011f,.046f}},
        {283,{.552f,0,-.314f},{-.427f,-2.43f,.334f}}});
    if(b>283)d.beta.origin=rail(b,{
        {283,{.552f,0,-.314f},{-.427f,0,.334f}},
        {283.27,{.627f,0,-.217f},{.893f,0,.463f}},
        {284,{1.382f,0,-.024f},{.684f,0,.137f}},
        {284.62,{1.67f,0,-.013f},{.93f,0,-.087f}},
        {285.26,{2.579f,0,-.187f},{1.659f,0,-.093f}},
        {285.72,{2.977f,0,-.229f},{.617f,0,.013f}},
        {286.51,{3.037f,0,-.196f},{-.024f,0,.059f}},
        {287,{3.183f,0,-.169f},{-.076f,0,.011f}},
        {288.5,{3.387f,0,-.147f},{}}});
    Pose dash=railRun(false,b-281);dash.head.x=-3;
    Pose skidL=skid(false);skidL.head.x=-9;skidL.chest.z=-36;
    Pose lo=skate(false);
    Pose setL=fold(false);setL.head.x=-2;
    Pose ready=guard(false,.51f);ready.chest.y=-41;
    Pose connect=guard(false,.23f);connect.chest.z=-11;
    Pose risen=airborne(leap(false),tuck(false));risen.head.x=17;
    Pose cut=driveFoot(false);cut.head.x=23;
    Pose stance=set(true,b);
    Pose cover=chamber(true);cover.chest.x=8;
    Pose swing=wheelKick(true);swing.head.x=19;
    Pose hip=hipTurn(true);
    Pose jab=punch(true,.221f);jab.arm[1].grip=.42f;
    Pose fallen=sweepLow(true);fallen.pelvis.y=.246f;fallen.chest.x+=6;
    Pose foldR=fold(true);foldR.head.x=-3;
    Pose guardR=guard(true,.47f);guardR.head.x=-11;
    Pose two=release(true);two.head.x=36;
    Pose cast=conjure(true,.31f);cast.arm[1].reach={.217f,.376f,.361f};
    d.poses(chain(b,{{280.5,setL},{280.784,spring(false)},{281,dash},{281.61,dash},{281.82,duck(false)},
            {282.244,lo},{282.518,lo},{283,skidL},{283.53,ready},{284,connect},{284.41,spring(false)},
            {284.713,risen},{285.081,moonsault(false)},{285.47,hipTurn(false)},{286,cut},
            {286.36,carve(false,-1)},{286.716,fold(false)},{287,guard(false,.76f)},{287.411,stagger(false,-1)},
            {288.044,skid(false)},{288.5,fold(false)}}),
        chain(b,{{280.5,stance},{281.04,rear(true)},{281.586,cover},{282,swing},{282.212,swing},
            {282.546,airborne(hip,tuck(true))},{283,spring(true)},{283.5,rear(true)},
            {284,jab},{284.371,duck(true)},{284.953,fallen},{285.28,skid(true)},
            {285.633,foldR},{286,guardR},{286.4,slip(true)},{287,two},{287.261,two},{287.844,cast},
            {288.5,conjure(true,.69f)}}));
    float first=d.s(282.367,283.041);
    float last=d.s(284.76,285.91);
    turnOver(d.a,{360*d.s(284.47,285.941),180*(first+last),21*d.h(284.6,285.05,285.76)});
    d.beta.angle.y-=180*d.s(282.198,283)-180*d.s(284.934,285.827);
    d.beta.angle.y+=41*d.h(281.329,281.77,282.347);
    d.a.origin.z+=.187f*d.h(284.449,284.861,285.292);
    float glide=d.w(282.08,282.29,282.488,282.751);
    d.strike(false,d.a.origin+V{-.416f,.057f,.357f},glide);
    d.strike(false,d.a.origin+V{-.309f,.054f,-.206f},glide,0);
    d.meet({1.979f,1.279f,-.068f},d.w(283.718,283.981,284.052,284.396),1,1,-.056f-.061f*d.h(284.02,284.16,284.333));
    d.beta.pose.pelvis.y-=.078f*d.h(284.687,285.031,285.358);
    d.strike(true,d.beta.origin+V{.041f,.06f,.093f},d.h(284.688,285,285.394),0);
    d.boot(false,{2.163f,1.37f,-.061f},d.h(285.768,286,286.339));
    d.strike(true,{2.347f,1.233f,-.075f},d.h(285.767,286,286.366));
    d.strike(true,{2.78f,.061f,.031f},d.w(286.73,287,287.207,287.49));
    // During the preparation and recovery the weight is transferred
    // to a single planted foot instead of sliding both feet to the next pose.
    d.boot(true,{1.678f,.095f,-.343f},d.w(280.72,281.228,282.107,282.41),0);
    d.boot(false,{2.179f,.091f,-.054f},d.w(283.384,283.819,284.241,284.539));
    d.boot(true,{1.875f,.091f,-.17f},d.w(283.54,283.91,284.172,284.413));
    d.boot(true,{2.837f,.091f,-.016f},d.w(286.18,286.754,287.948,288.481));
    d.a.flow={.27f,.34f,-1.48f-.56f*d.w(280.5,281,282.38,282.99)+2.714f*d.w(286.51,287.34,288.17,288.73)};
    d.beta.flow={-.371f,.36f,-1.38f};
    d.trackEyes=.737f-.49f*(glide+d.h(284.673,285.09,285.601));
    focus(d.a.face,.873f,.83f,.091f+.44f*d.h(280.5,281,281.85)+.54f*d.h(282.53,283,283.643)
        +.45f*d.h(283.47,284,284.5)+.68f*d.h(285.47,286,286.72)+.43f*d.h(287.12,287.63,288.28),.781f);
    d.a.face.wide=.827f*d.h(281.21,281.91,282.61)+.934f*d.h(286.61,287.08,287.55);
    d.a.face.blink=d.h(282.52,282.791,283.083)+d.h(287.24,287.49,287.87);
    focus(d.beta.face,.91f,.81f,.083f+.67f*d.h(281.52,282,282.46)+.68f*d.h(283.45,284,284.53)
        +.403f*d.h(284.767,285.14,285.78)+.513f*d.h(285.79,286.06,286.61)+.631f*d.h(286.47,287.07,287.84),.881f);
    d.beta.face.blink=d.h(282.697,282.93,283.24)+d.h(285.983,286.27,286.63);
    d.beta.face.smile=.642f*d.h(281.77,282.5,283.26);
}
inline void skinNotes(){
    track.add(280.5,AIR,1,.543f,LCORE);
    track.add(281,STEP,1,.812f,LFOOT);
    track.add(281.5,STEP,1,.863f,LHEEL);
    track.add(281.6,TURN,-1,.64f,RFOOT);
    track.add(282,AIR,-1,1.22f,RFOOT,{},-X);
    track.add(282.31,STEP,1,.681f,LHAND);
    track.add(282.55,TURN,-1,.69f,RFOOT);
    track.add(283,STEP,-1,1.06f,RFOOT);track.add(283,STEP,1,.884f,LFOOT);
    track.add(283.5,AIR,-1,.61f,RHAND);
    track.add(284,HIT,-1,.927f,MEET);
    track.add(284.5,TURN,1,.436f,LFOOT);
    track.add(285,STEP,-1,.948f,RBACK);
    track.add(285,TURN,1,.837f,LFOOT);
    track.add(285.5,TURN,-1,.519f,RHAND);
    track.add(286,HIT,1,1.038f,RHAND);
    track.add(286.73,STEP,1,.716f,LFOOT);
    track.add(287,CRACK,-1,1.13f,RHAND,{},Y);
    track.add(287.5,THRUM,-1,.693f,RHAND);
    track.add(288,STEP,1,.913f,LFOOT);
}
}
