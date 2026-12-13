#pragma once
#include "dawn.hpp"

namespace Score {
// Move an entire solved two-person task to a travelling basis. Pins and
// targets on the moving floor travel as well. The lenses can still choose
// their own horizon independently of the action.
inline void carry(Duo& d,const Frame& f){
    for(auto* a:{&d.a,&d.beta}){
        mount(*a,f);
        for(auto* pin:{a->hands,a->hands+1,a->ankles,a->ankles+1,&a->lookAt})
            if(pin->amount>.0001f)pin->p=f.at(pin->p);
    }
}
inline Frame tween(Frame a,Frame c,float u){
    return {lerp(a.o,c.o,u),facing(lerp(a.z,c.z,u),lerp(a.y,c.y,u))};
}
// The launch follows the shoulder for the first downstroke. On leaving
// the feathers the pair carry its velocity out above the diving bird.
inline Frame spindle(float b){
    V free=rail(b,{{365,{15.08,4.80,20.98},{2.46,1.24,-1.27}},
       {366.478,{18.247,8.902,18.74},{1.762,3.17,-1.916}},
       {367.109,{19.24,10.977,17.342},{1.386,2.849,-2.33}},
       {369.442,{21.431,14.706,11.647},{.33,.236,-2.416}},
       {371.08,{21.324,13.112,7.496},{-.361,-2.311,-2.61}},
       {372.784,{19.99,9.827,3.279},{-1.59,-1.29,-2.33}},
       {375,{12.27,6.938,-1.938},{-4.684,-1.413,-2.711}},
       {376.7,{5.989,4.876,-6.44},{-3.21,-1.07,-1.78}},
       {378.81,{-2.17,1.361,-10.91},{-3.824,1.832,-2.12}}});
    float az=curve(b,{{365,129,11},{366.165,142.23,11},{367.1,153.734,21},
          {368.138,182.1,41},{369.12,237,67},{370.142,324,111},
          {371.05,395,45},{372.747,442,23},{374.97,516,41},{376.7,561,9}});
    float tilt=curve(b,{{365,-16},{366.331,-13},{367.27,4},{368.449,16},{369.46,-8},
                {370.174,-31},{371,11},{372.33,26},{374.549,-31},{375.79,-11},{376.7,0}});
    float roll=curve(b,{{365,1},{366.48,5,21},{367.16,21},{368.041,-8},{369,-14,29},
           {369.76,73,161},{370.611,253,201},{371,323,103},{371.43,365,51},
           {372.09,386},{374.5,347,-24},{375.68,321},{376.7,345}});
    Frame frame(free,basis(rad(az),rad(tilt),rad(roll)));
    if(b>=366.62f)return frame;
    auto p=sunbird(b);
    V at=lerp(sunDeck(),featherRoad(p,365),.5f);
    return tween(p.root.offset(at+Y*.797f),frame,ss(365.27,366.616,b));
}
inline float halfFlight(float b){
    return curve(b,{{365,.739,-.313},{365.353,.57},{365.734,.741,1.024},
       {366.17,1.068},{366.5,.72,-.487},{366.843,.543,-.28},{367.031,.48},
       {367.644,1.26,1.182},{368.08,1.561},{368.548,1.242,-1.291},
       {369,.609},{369.652,.746,.126},{370.33,.776},{370.867,.591,-.48},
       {371.023,.526},{371.42,1.429,3.38},{372.41,3.423},{373.14,2.892,-1.36},
       {374.17,2.211,-.794f},{374.813,1.363,-2.84},{375,.974},{375.417,1.773,2.896},
       {376.327,4.368,2.19},{377,5.197}});
}
inline Pose toeSky(bool ice){
    using namespace Move;
    Pose p=kick(ice,.379f);
    p.pelvis.y=.817f;p.hips={-17,-16,11};p.chest={-38,-24,26};p.head={-14,-6,12};
    p.arm[0]={{-.491f,.091f,-.37f},{-.31f,-.478f,-1},.17f,-17,9,.919f};
    p.arm[1]={{.385f,.113f,.138f},{.64f,-.83f,-.31f},.494f,23,7,.549f};
    p.leg[1]={{.144f,1.096f,.824f},{9,0,-6},{.13f,1,.3f},1};
    p.leg[0]={{-.23f,.46f,-.661f},{71,-28,19},{-.36f,.74f,.37f},.624f};
    p.wind=1.279f;return p;
}
inline void spindleDancer(Duo& d,bool ice,V from){
    using namespace Move;
    Player& a=ice?d.beta:d.a;
    float b=d.b,s=ice?-1.f:1.f;
    float rise=d.s(365.139,365.829);
    float y=curve(b,{{365,0},{365.427,.131,1.23f},{365.988,.439},{366.5,.107,-.451},
           {367,-.186},{368,.389},{369,-.11},{369.87,.113},{371,0,-.43},{371.621,-.292},
           {372.416,-.591},{373.21,.17,1.47},{373.859,.827},{374.47,.566,-1.137},
           {375,0,-.473},{375.82,-.3,-.138},{377,-.87,-.664}});
    float depth=curve(b,{{365,.0},{365.487,.096},{366.079,-.311},{366.51,-.012},
           {367,.12},{367.75,-.423},{369,.031},{370.38,.117},{371,.041},
           {372.539,.349},{373.98,-.437},{375,0},{376.22,.261}});
    V mark={-s*halfFlight(b),-.797f-s*y,s*depth};
    a.origin=lerp(from,mark,rise);
    Pose springboard=spring(ice);
    if(!ice)springboard.leg[0].goal.y-=.17f;
    Pose coil=airborne(woundUp(ice),chamber(ice));coil.chest.z=-17;
    Pose spin=airborne(slip(ice),tuck(ice));spin.arm[1].charge=1;
    Pose drop=airborne(guard(ice),fly(ice),.83f);
    drop.chest.x=27;drop.arm[1].grip=.079f;
    Pose wheel=toeSky(ice);
    Pose brace=airborne(guard(ice,.31),leap(ice));
    brace.arm[1].grip=.12f;brace.arm[0].reach={-.167f,.251f,.391f};
    Pose back=airborne(hook(ice,.5f).mirror(),chamber(ice));
    Pose dodge=airborne(slip(ice,-1),tuck(ice));dodge.chest={-29,-13,31};
    Pose fan=airborne(wide(ice),leap(ice));
    fan.arm[1].reach.y=.342f;fan.head={7,-14,-22};fan.chest={-17,23,-26};
    Pose drag=joinUp(ice);
    drag.arm[1].grip=.91f;drag.arm[1].bend=0;
    drag.leg[0].goal.y=.371f;drag.leg[0].goal.z=-.607f;
    Pose hang=airborne(drag,dive(ice));hang.chest={39,-18,7};hang.head={11,-8,-9};
    hang.arm[0].reach={-.337f,.419f,-.214f};
    Pose cross=airborne(punch(ice).mirror(),tuck(ice));
    cross.chest={22,18,-9};cross.arm[1].grip=.864f;
    Pose uncoil=airborne(hook(ice).mirror(),leap(ice));
    uncoil.arm[0].reach={-.081f,.13f,.547f};
    Pose rush=dive(ice);
    rush.arm[1].reach={.274f,.108f,-.513f};
    rush.chest={58,11,-14};
    a.pose=chain(b,{
       {365,springboard},{365.319,ice?fold(true):duck(false)},
       {365.689,ice?leap(true):coil},{366.041,ice?chamber(true):fan},
       {366.262,ice?spin:drop},{366.501,ice?wheel:brace},
       {366.764,ice?dodge:coil},{367.017,ice?brace:back},
       {367.419,ice?flung(true):drop},{367.986,ice?tuck(true):fan},
       {368.41,ice?fan:coil},{368.826,ice?fly(true):rush},{369,drag},
       {369.338,ice?hang:drop},{369.719,ice?drag:hang},{370.291,hang},
       {370.607,ice?cross:drag},{370.829,ice?brace:coil},{371,ice?uncoil:cross},
       {371.426,flung(ice)},{371.973,ice?dodge:openFan(false)},
       {372.383,ice?coil:tuck(false)},{372.697,ice?tuck(true):drop},
       {373.09,ice?rush:wide(false)},{373.562,ice?leap(true):fly(false)},
       {373.999,ice?spin:rush},{374.397,ice?dive(true):chamber(false)},
       {374.739,ice?coil:spin},{375,wheel},{375.344,ice?openFan(true):flung(false)},
       {375.897,ice?tuck(true):dodge},{376.44,ice?wide(true):tuck(false)}});
    float roll=s*curve(b,{{365,0},{365.789,26},{366.194,-18},{366.471,ice?-8.f:6.f},{367,6},
            {367.61,-47},{368.357,37},{369,2},{370.21,-16},{371.03,4},{371.743,51},{372.94,-32},
            {373.57,-23},{374.553,51},{375,0},{376.44,32}});
    float pitch=ice?
      curve(b,{{365,0},{365.694,-8},{366.06,-62,-371},{366.272,-201,-646},{366.497,-360,-71},
          {366.837,-378},{367,-363},{367.394,-379,-126},{368.09,-596,-360},{368.597,-719,-93},{369,-720},
          {369.96,-707},{371,-728},{371.629,-739},{372.053,-783,-259},{372.784,-1048,-312},{373.09,-1076},
          {374.33,-1041},{375,-1080},{375.486,-1107,-137},{376.32,-1433,-171},{376.44,-1440}}):
      22*d.h(365.47,366.153,366.51)+12*d.h(366.53,366.83,367.116)-51*d.h(367.11,367.867,368.493)
       +17*d.h(369,370.15,371)-360*d.s(371.36,372.913)+27*d.h(373.031,373.981,374.61)
       -33*d.h(375.04,375.58,376.44);
    float yaw=ice?-2-29*d.h(365.246,365.74,366.59)+19*d.h(366.614,367.2,367.73)-361*d.s(373.059,374.788):
        2+373*d.s(367.236,368.736)-15*d.s(368.739,369.143)-360*d.s(372.911,374.779);
    yaw+=s*27*d.h(370.17,370.77,371.195);
    turnOver(a,{pitch,yaw,roll},.807f);
    a.flow={.87f*s*wave(b*.481f),-.41f+1.23f*d.s(369.44,372.83),-1.414f+3.317f*(d.h(367,367.67,368.41)+d.h(371,371.907,372.883)+d.s(375,375.61))};
    a.pose.wind+=.167f;
    float shout=ice?d.h(366.084,366.477,366.941):d.h(366.614,367.04,367.631);
    shout+=d.h(370.716,371.074,371.811)+d.h(374.439,375.04,375.639);
    focus(a.face,.92f,.79f,.095f+.828f*shout+.277f*d.h(368.51,369.082,369.537),.93f);
    a.face.squint=.536f*d.h(369.226,370.41,370.919);
    a.face.blink=d.h(367.23,367.469,367.632)+d.h(371.17,371.496,371.763);
    a.face.wide=.73f*d.h(368.2,368.751,369.163)+.517f*d.h(373.521,374.217,374.679);
}
inline void cartwheelSky(Duo& d){
    float b=d.b;d.realm=CORONA;
    auto p=sunbird(min(b,365.91f));
    V v=featherRoad(p,365),base=lerp(sunDeck(),v,.5f)+Y*.797f;
    spindleDancer(d,false,sunDeck()-base);spindleDancer(d,true,v-base);
    float catchHeel=d.w(366.246,366.468,366.541,366.81);
    d.boot(true,{-.047f,.41f,.174f},catchHeel);
    d.strike(false,{-.279f,.343f,.182f},catchHeel);
    // Carry the catch around the outside of his shoulder into the wind-up.
    d.a.pose.arm[1].reach+=V{.189f,-.227f,.124f}*d.h(366.493,366.692,366.944);
    d.meet({.121f,.271f,-.21f},d.h(366.789,367,367.326),0,0,.052f);
    float bind=d.w(368.671,368.976,370.54,370.893);
    d.meet({.062f*wave(b-.22f),.278f+.077f*wave(.83f*b),.149f},bind,1,1,.036f);
    d.meet({-.03f,.35f,-.179f},d.h(370.72,371,371.279),0,0,.084f);
    float clap=d.h(374.657,375,375.353);
    d.boot(true,{.199f,.238f,.11f},clap);
    d.boot(false,{-.199f,.238f,.11f},clap);
    d.a.lookAt={d.beta.stage().at(0,1.18f,0),.663f};
    d.beta.lookAt={d.a.stage().at(0,1.19f,0),.649f};
    carry(d,spindle(b));
    if(b<365.7f)firstRide(d,sunbird(b));
}
inline void axleNotes(){
    track.add(365.36f,STEP,-1,.512f,RFOOT);
    track.add(365.54f,WING,1,.696f,LROOT);
    track.add(366,TURN,-1,.724f,RFOOT);
    track.add(366.5,HIT,-1,.848f,LHAND);
    track.add(367,HIT,1,1.173f,RBACK);
    track.add(367.5,WING,1,.858f,LCORE);
    track.add(368,TURN,-1,.757f,RCORE);
    track.add(368.5,AIR,1,.86f,LHAND);
    track.add(369,HIT,0,.631f,MEET);
    track.add(369.5,RING,-1,.561f,RHAND);
    track.add(370,TURN,0,.771f,MEET);
    track.add(370.5,THRUM,1,.78f,LBACK);
    track.add(371,CRACK,0,1.174f,LBACK);
    track.add(371.5,TURN,1,.776f,LFOOT);
    track.add(372,AIR,-1,.716f,RFOOT);
    track.add(372.5,RING,1,.623f,LHAND);
    track.add(373,CAST,-1,.801f,RBACK);
    track.add(373.5,AIR,1,.718f,LHAND);
    track.add(374,TURN,-1,.91f,RFOOT);
    track.add(374.59,AIR,1,.824f,LFOOT);
    track.add(375,BREAK,0,1.341f,LFOOT);
}
}
