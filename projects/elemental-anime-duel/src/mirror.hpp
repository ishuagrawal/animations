#pragma once
#include "skyward.hpp"
namespace Score {
constexpr float dialAngle=340;
inline Frame dial(){
    Ax a=basis(dialAngle*DEG);
    return Frame(a(7.247f,4.982f,-.17f),a.yaw(-90*DEG));
}
inline Pose recoil(bool ice){
    using namespace Move;
    Pose p=flung(ice);
    p.arm[1].grip=.17f;p.arm[1].charge=.46f;
    p.chest.x=-53;p.hips.z=4;p.head={-44,11,4};
    p.arm[1].reach={.45f,.418f,.041f};
    p.arm[0].reach={-.36f,-.27f,-.23f};
    p.leg[1].goal.y=.211f;p.leg[0].goal.y=.548f;
    return p;
}
inline Pose cutDown(bool ice,float pitch){
    using namespace Move;
    Pose p=airborne(openHand(punch(ice,-1)),dive(ice));
    p.chest={61,-44,6};p.hips={45,-27,14};
    p.head.x=pitch;
    p.arm[1].reach={-.076f,-.353f,.519f};p.arm[1].twist=-74;
    p.arm[0].reach={-.29f,.374f,-.39f};p.arm[0].charge=.71f;
    return p;
}
inline Pose uppercut(bool ice){
    using namespace Move;
    Pose p=airborne(punch(ice,1),leap(ice));
    p.hips={5,-43,8};p.chest={-9,-56,21};p.head={-18,-7,-9};
    p.arm[1].reach={-.062f,.471f,.297f};p.arm[1].pole={.83f,-.49f,-.28f};
    p.arm[0].reach={-.25f,-.308f,.091f};
    p.leg[0].goal.y=.128f;
    return p;
}
inline Pose threading(bool ice,float b){
    using namespace Move;
    Pose p=airborne(conjure(ice,1),hover(ice,b));
    p.head={-8,12,-10};p.chest={-9,-44,11};
    p.arm[1].reach={-.074f,.052f,.312f};
    p.arm[1].twist=-72;p.arm[1].bend=44;
    p.arm[0].reach={-.415f,-.137f,-.31f};
    p.arm[0].grip=.044f;p.arm[0].charge=.91f;
    p.leg[0].goal.z=-.396f;
    return p;
}
inline void reflection(Duo& d){
    using namespace Move;
    float b=d.b;d.realm=SKYREALM;
    d.a.origin=rail(b,{
        {251,{-.583f,1.98f,0},{.173f,0,0}},
        {251.38,{-1.81f,1.817f,.216f},{-5.94f,-.93f,.74f}},
        {252.34,{-5.714f,.244f,.491f},{-1.81f,-1.34f,-.48f}},
        {253.49,{-6.31f,-.693f,-.54f},{.41f,-.077f,-.64f}},
        {254.31,{-5.48f,-.631f,-.882f},{1.58f,.39f,.078f}},
        {255.46,{-3.678f,-.087f,-.489f},{1.481f,.472f,.489f}},
        {256.24,{-2.677f,.361f,-.178f},{.917f,.647f,.497f}},
        {257,{-2.392f,.597f,.048f},{-.48f,-.219f,.043f}},
        {257.52,{-2.78f,.359f,.08f},{.126f,-.279f,-.02f}},
        {258.2,{-2.33f,.032f,.023f},{.747f,-.494f,-.126f}},
        {258.73,{-1.883f,.009f,-.066f},{1.416f,.631f,-.013f}},
        {259,{-1.293f,.446f,-.022f},{1.37f,1.39f,.12f}},
        {259.68,{-.42f,1.36f,.02f},{2.16f,1.04f,.461f}},
        {261.34,{2.571f,2.411f,.42f},{.873f,-.08f,-.39f}},
        {262.37,{2.89f,1.787f,-.204f},{-.14f,-.646f,-.536f}},
        {263.24,{2.913f,1.51f,-.451f},{.66f,.466f,.238f}},
        {264.5,{4.96f,2.54f,.118f},{2.316f,.979f,.47f}}});
    constexpr float ground=3.339f;
    d.beta.origin=rail(b,{
        {251,{.606f,1.984f,0},{}},
        {251.43,{3.217f,2.049f,-.389f},{8.42f,.923f,-1.417f}},
        {252.28,{7.857f,2.919f,-.897f},{0,1.646f,.199f}},
        {252.5,{7.517f,ground,-.85f},{-2.827f,0,0}},
        {255.18,{-.05936f,ground,-.85f},{-2.827f,0,0}},
        {256.1,{-1.433f,2.046f,-.498f},{-.414f,-2.174f,.78f}},
        {257,{-1.263f,.989f,.011f},{.197f,-.157f,.073f}},
        {257.63,{-1.361f,.39f,.031f},{-.097f,-1.323f,-.126f}},
        {258.394,{-1.207f,-.229f,-.167f},{.791f,-.439f,-.03f}},
        {258.832,{-.69f,.169f,-.118f},{1.64f,2.7f,.23f}},
        {259,{-.295f,.652f,-.069f},{1.954f,2.12f,.197f}},
        {259.46,{.783f,1.523f,-.051f},{4.321f,2.544f,-.146f}},
        {260.71,{5.753f,3.873f,-.16f},{3.882f,.941f,-.218f}},
        {261,{6.695f,4.036f,-.17f},{2.317f,.484f,0}},
        {261.73,{7.529f,4.076f,-.248f},{.916f,-.356f,-.321f}},
        {262.79,{8.101f,3.394f,-.361f},{-.156f,-.611f,.221f}},
        {263.826,{7.933f,2.941f,-.067f},{.003f,-.273f,.296f}},
        {264.5,{7.914f,2.907f,.122f},{.076f,.067f,.192f}}});
    d.turn=curve(b,{{251,174,7},{252.35,180},{255.19,180},{256.43,199,24},{257,219,54},
        {258,299,72},{259,338,11},{259.64,dialAngle},{264.5,dialAngle}});
    Pose left=airborne(push(false),leap(false));left.head.x=-26;
    Pose right=airborne(push(true),dive(true));right.head.x=11;
    Pose a=airborne(rear(false),leap(false));a.head.x=-37;a.chest.x=-19;
    Pose lift=airborne(openHand(punch(false,1).mirror(),0),leap(false));
    lift.head.x=-31;lift.arm[1].reach={.184f,-.318f,-.416f};
    Pose sweep=airborne(guard(false,1),fly(false));sweep.chest.z=21;
    Pose haul=airborne(duck(false),leap(false));haul.head.x=-9;haul.chest.z=-19;
    Pose upper=uppercut(false);
    Pose load=airborne(fold(false),jet(false,b));load.head.x=-23;
    Pose alert=floatGuard(false,.33f);alert.head.x=-17;
    Pose running=railRun(true,b-252.5f);running.head.x=-18;
    running.arm[1].charge=.862f;running.chest.z+=11;running.head.z=9;
    Pose lower=airborne(scythe(true),leap(true));lower.arm[0].charge=.341f;
    Pose coat=airborne(hook(true,-.65f),fly(true));coat.chest.x=53;coat.head.x=31;
    Pose wind=airborne(openHand(punch(true,.2f).mirror(),0),dive(true));
    wind.chest={38,44,14};wind.head={8,-6,19};
    Pose snag=airborne(guard(true,.437f),leap(true));snag.chest.z=17;
    Pose crown=wide(true);crown.head={17,-11,7};crown.arm[0].reach.y=.33f;
    Pose th=threading(true,b);
    d.poses(chain(b,{{251,left},{251.28,floatGuard(false,.13f)},{252.13,recoil(false)},{253.06,tuck(false)},
        {254.22,fly(false)},{255.52,a},{256.29,airborne(chamber(false),leap(false))},
        {257,lift},{257.47,sweep},{258,airborne(slip(false,-1),fly(false))},{258.614,haul},{259,upper},
        {259.526,rising(false)},{260.4,jet(false,b)},{261.41,alert},{262.46,chargeSun(false,.643f)},
        {263.37,load},{264.05,jet(false,b)},{264.5,floatGuard(false,-.39f)}}),
        chain(b,{{251,right},{251.38,recoil(true)},{252.053,tuck(true)},{252.5,running},{255.21,running},
        {255.67,lower},{256.38,airborne(rear(true),tuck(true))},{257,cutDown(true,28)},{257.53,coat},
        {258,wind},{258.51,airborne(spring(true),fly(true))},{259,snag},{259.44,recoil(true)},
        {260.32,hipTurn(true)},{261,recoil(true)},{261.52,flung(true)},{262.17,tuck(true)},{262.76,crown},
        {263.27,airborne(swapGuard(true,-.072f),hover(true,b))},{264,th},{264.5,openHand(airborne(punch(true),fly(true)))}}));
    turnOver(d.a,{-360*d.s(251.49,254.29),0,29*d.h(251.17,252.933,254.28)-32*d.h(257,257.933,258.64)+
              360*d.s(260.04,262.12)});
    turnOver(d.beta,{21*d.h(251.21,251.94,252.46)+31*d.h(255.34,256.28,257.34)-16*d.h(257.26,258.17,258.91)
              -360*d.s(261.34,262.87),0,180*d.s(251.23,252.49)+180*d.s(255.19,257)
              -31*d.h(257.08,258,258.83)+360*d.s(259.23,260.88)});
    d.beta.angle.y+=17*d.h(262.21,263.54,264.51);
    twinRelease(d);
    float grip=d.w(256.438,256.81,257.34,257.81);
    d.a.pose.arm[0].reach.z-=.191f*d.h(256.371,256.642,256.94);
    d.a.pose.arm[0].reach.z-=.371f*d.h(258.234,258.641,258.973);
    V p=rail(b,{{256.53,{-1.943f,2.19f,.198f},{}},{257,{-1.8f,2.057f,-.019f},{-.58f,-.67f,.08f}},
                          {257.639,{-2.111f,1.364f,.044f},{0,-.861f,.097f}},{258,{-1.927f,1.117f,.016f},{}}});
    d.meet(p,grip,0,1,.063f);
    d.meet({-1.985f,1.008f,-.192f},d.h(257.76,258,258.414),1,0,.049f);
    float loose=d.w(258.388,258.758,258.931,259.39);
    auto& freeHand=d.beta.pose.arm[1];
    freeHand.reach=lerp(freeHand.reach,V{.396f,.293f,-.121f},loose);
    freeHand.pole+=V{.401f,.231f,-.53f}*loose;
    float rise=d.s(259,258.777);
    V contact=V{-.426f,1.71f,-.056f}+V{-.628f,-.412f,.136f}*rise;
    d.strike(false,contact,d.h(258.714,259,259.43));
    d.a.flow={.173f,.48f+d.h(257.49,258,258.88),-1.467f+3.68f*d.w(251.28,251.56,252.37,253.47)};
    d.beta.flow={-.311f,.34f,-1.539f+2.886f*(d.w(251.13,251.48,251.83,252.54)+d.w(259,259.41,260.83,262.22))};
    d.trackEyes=.51f;
    focus(d.a.face,.831f,.69f,.117f+.789f*d.s(251.49,251)+.614f*d.h(252.21,252.73,253.77)
        +.524f*d.h(255.57,257,257.6)+.831f*d.h(258.28,259.1,260)+.43f*d.h(263.4,264.3,265),.798f);
    d.a.face.blink=d.h(251.43,251.79,252.68)+d.h(257.19,257.61,257.97);
    d.a.face.wide=.782f*d.h(255.217,256.17,256.93);
    float fierce=d.s(262.73,263.97);
    focus(d.beta.face,.69f+.273f*fierce,.811f,.081f+.779f*d.s(251.97,251)+.586f*d.h(254.41,255.941,257.36)
        +.872f*d.h(258.78,259.44,260.2)+.827f*d.h(260.63,261.19,262.72)+.643f*d.s(264,264.47),.829f);
    d.beta.face.blink=.88f*d.h(251.38,251.81,252.36)+d.w(260.61,261,262.41,262.947);
    d.beta.face.wide=.644f*d.h(258.28,258.821,259.466)+.38f*d.h(262,263.14,264);
    d.beta.face.smile=.41f*d.h(252.59,254.36,255.23)+.581f*d.h(263.11,263.84,264.38);
}
inline void mirrorNotes(){
    track.add(251.39,TURN,-1,.821f,RCORE);
    for(int j=0;j<6;j++)track.add(252.5f+.5f*j,STEP,-1,.63f+.067f*j,j%2?RHEEL:RFOOT);
    track.add(255.44,AIR,-1,.76f,RHAND);track.add(256,TURN,-1,.84f,RCORE);
    track.add(257,HIT,-1,.942f,LBACK);track.add(257.53,TURN,1,.622f,LROOT);
    track.add(258,HIT,-1,.687f,RBACK);
    track.add(259,BREAK,1,1.147f,LHAND);
    track.add(260,AIR,-1,.872f,RCORE);
    track.add(261,CRACK,-1,1.42f,FIXED,dial().o,-dial().z);
    track.add(262,BREAK,0,1.073f,FIXED,dial().o,-dial().z);
    track.add(262.57,TURN,-1,.451f,RFOOT);
    track.add(263,THRUM,-1,.829f,RBACK);
    track.add(263.5,CHIME,-1,.644f,EYESR);
    track.add(264,CALL,-1,.733f,RHAND);
}
}
