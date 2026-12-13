#pragma once
#include "axle.hpp"

namespace Score {
// A flurry of three bucklers. Crack positions are evaluations of the
// beak path. Its derivative determines the plane of each disc at impact.
constexpr float glassNote[]={381.f,382.f,383.f};
inline V glassCentre(int i){return sunbird(glassNote[i]).beak();}
inline Ax glassPlane(int i){
    float n=glassNote[i];
    V z=unit(sunbird(n-.081f).beak()-sunbird(n+.081f).beak());
    return facing(z).roll(.429f-i*.799f);
}
inline V fireTip(const Phoenix& p){return p.wake(1,.923f);}
inline Pose reins(bool ice){
    Pose p=surf(ice,.57f);
    p.chest={17,-14,12};p.head={7,8,17};p.hips={-1,-12,-11};
    p.arm[1]={{.313f,.197f,.316f},{.69f,-.39f,-.52f},.96f,-26,-13,.773f};
    p.arm[0]={{-.281f,-.177f,.451f},{-.49f,-.77f,-.436f},.83f,36,-21,.672f};
    return p;
}
inline void secondRide(Player& a,const Phoenix& p,float b){
    float pivot1=ss(383.949f,384.987f,b);
    float pivot2=ss(384.92f,385.713f,b);
    float pivot3=ss(385.691f,386.657f,b);
    gripMantle(a,p,ss(378.416f,378.979f,b),166.f*pivot2,88.f*pivot1+78.f*pivot3,
          .226f*arc(pivot2)+.11f*pulse(378.63,378.971,379.289,b),
          .233f*arc(pivot1)+.164f*arc(pivot3),a.angle.y);
}
inline void diveMount(Duo& d,const Phoenix& p){
    using namespace Move;
    float b=d.b;
    Player& a=d.a;
    float feet=d.s(377.963f,378.986f);
    V air=rail(b,{{376.44,{10.488,6.431,-7.35},{-1.401,-2.43,-4.531}},
           {377.02,{8.339,4.517,-9.441},{-5.616,-3.857,-2.817}},
           {377.869,{3.257,1.171,-10.713},{-5.891,-3.491,-.419}},
           {378.671,{-.616,-.541,-10.491},{-4.473,1.351,-1.184}},
           {379.11,{-2.641,.574,-11.19},{-4.071,2.67,-2.29}}});
    V seat=p.root.at(sunDeck());
    Ax glider=facing(lerp(unit({-1,-.09f,-.471f}),p.root.z,feet),lerp(Y,p.root.y,feet));
    a.origin=lerp(air,seat,feet);a.parent=glider;
    a.angle.y=curve(b,{{376.44,12},{377.36,23},{378.484,-8},{379.3,5},{381.046,-11},
             {382.41,16},{383.31,-9},{384.77,44,52},{386.621,155,35},{387.356,183},
             {388.341,139},{389.41,169},{391,186}});
    Pose bolt=dive(false);bolt.arm[1].reach={.226f,.126f,-.579f};bolt.chest.y=-17;
    Pose land=surf(false,1);land.chest={44,16,8};land.arm[1].reach.y=-.57f;land.arm[1].grip=.141f;
    Pose pull=reins(false);pull.chest={-14,19,16};pull.arm[0].reach.z=.216f;
    pull.arm[1].reach.y=.323f;pull.pelvis.y=.818f;
    Pose slash=punch(false,-.6f);slash.arm[1].grip=.056f;slash.chest.x=44;
    Pose aim=conjure(false,.109f);aim.arm[0].reach={-.434f,.114f,.193f};
    Pose twist=guard(false);twist.chest={-8,31,-4};twist.head={6,-14,14};
    Pose look=surf(false,-1.09f);look.head={17,19,-8};
    look.arm[0].reach={-.421f,.051f,-.369f};
    a.pose=chain(b,{{376.44,tuck(false)},{376.879,leap(false)},{377.36,bolt},
        {377.879,fly(false)},{378.308,tuck(false)},{378.757,land},{379,skid(false)},
        {379.338,spring(false)},{379.857,pull},{380.314,reins(false)},
        {380.836,land},{381.077,slash},{381.619,twist},{382.014,spring(false)},
        {382.369,aim},{382.724,woundUp(false)},{383,slash},{383.42,duck(false)},
        {384.119,look},{384.553,aim},{385.16,rear(false)},
        {385.647,guard(false)},{386.239,look},{386.913,aim},{387.447,rear(false)},
        {388.089,slip(false)},{388.757,fold(false)},{389.229,twist},{389.814,reins(false)},
        {390.48,spring(false)},{391,surf(false,.03f)}});
    float loop=curve(b,{{376.44,0},{376.991,-28},{377.817,6,118},{378.279,199,453},
                        {378.731,348,118},{379,360}});
    turnOver(a,{loop,0,31*d.h(376.444,376.963,377.673)-51*d.h(377.597,378.126,378.872)},.79f);
    if(b<376.84f){
        Duo q;q.init(b);cartwheelSky(q);
        float k=d.s(376.441f,376.83f);
        Frame f=tween(q.a.stage(),a.stage(),k);
        a.origin=f.o;a.angle={};a.parent=f;
    }
    if(b>378.44f){
        float fix=d.s(378.454,378.927);
        float twist=d.s(384.41,386.54);
        a.pose.pelvis.y=lerp(a.pose.pelvis.y,min(a.pose.pelvis.y,.679f+.059f*twist),fix);
        for(int i=0;i<2;i++){
            float foot=i?1.f:-1.f;
            V to={foot*.161f,.041f+foot*(.092f-.159f*twist),foot*.328f};
            to.y-=.039f+.061f*(i==0)+.031f*twist;
            to.y+=.227f*(i?d.h(384.513,385.136,385.77):d.h(385.526,386.117,386.769));
            a.pose.leg[i].goal=lerp(a.pose.leg[i].goal,to,fix);
            a.pose.leg[i].angle=lerp(a.pose.leg[i].angle, V{8.f-12*twist,foot*16,-3},fix);
        }
    }
    secondRide(a,p,b);
    float turnBack=d.s(383.42,385.224);
    V target=lerp(p.beak(),d.beta.stage().at(0,1.14f,0),turnBack);
    a.lookAt={lerp(seat,target,d.s(378.02,379.247)),.613f+.203f*turnBack};
    float jaw=d.h(379.46,380.021,380.531)+d.h(380.837,381.093,381.393)+d.h(382.63,383.14,383.796);
    focus(a.face,.89f-.361f*turnBack,.81f-.42f*turnBack,.061f+.779f*jaw+.316f*d.w(386.69,387.39,388.33,389.29),.878f);
    a.face.blink=d.h(378.39,378.614,378.866)+d.h(382.976,383.263,383.57)+d.h(387.617,387.839,388.109);
    a.face.wide=.91f*d.w(386.811,387.447,388.041,389.071)+.563f*d.h(389.17,390.011,391);
    a.flow=euler(a.angle).inv({.391f,.43f,-1.773f});
    a.pose.wind+=.312f;
}
inline Pose blockSky(bool ice){
    using namespace Move;
    Pose p=airborne(push(ice),hover(ice,.641f));
    p.chest={3,-1,13};p.head={-8,2,-9};
    p.leg[1].goal={.221f,.634f,.48f};p.leg[0].goal={-.246f,.373f,-.642f};
    p.arm[1].reach={.139f,.127f,.521f};
    p.arm[0].reach={-.092f,-.237f,.537f};p.wind=1.33f;return p;
}
inline Pose catchStar(bool ice){
    using namespace Move;
    Pose a=airborne(conjure(ice,.36f),fly(ice),.89f);
    a.chest={26,-13,19};a.hips={11,-21,13};a.head={11,16,-12};
    a.arm[1]={{.16f,-.11f,.53f},{.72f,-.79f,.189f},.917f,-41,-2,.944f};
    a.arm[0]={{-.45f,.227f,-.293f},{-.79f,.073f,-.81f},.06f,28,13,.31f};
    a.wind=1.301f;return a;
}
inline Pose electric(bool ice){
    using namespace Move;
    Pose a=wide(ice);
    a.chest={-21,-18,16};a.hips={-16,-32,4};a.head={-31,-9,14};
    a.arm[1]={{.221f,.614f,.081f},{.69f,-.22f,-.481f},.11f,-13,-8,1};
    a.arm[0]={{-.411f,-.226f,.19f},{-.713f,-.39f,-.67f},.081f,9,-17,.74f};
    a.leg[1].goal={.161f,.076f,-.122f};a.leg[0].goal={-.191f,.49f,.314f};
    a.wind=1.29f;return a;
}
inline void intercept(Duo& d,const Phoenix& p){
    using namespace Move;
    float b=d.b;
    auto& a=d.beta;
    V air=rail(b,{{376.44,{2.764,2.317,-4.53},{-5.739,-1.014,.011}},
       {377.911,{-6.439,.089,-6.719},{-6.27,.671,-2.749}},
       {379,{-12.681,1.867,-10.267},{-4.927,2.23,-2.81}},
       {380.531,{-18.701,5.527,-13.69},{-3.476,1.047,-.686}},
       {381.717,{-21.116,6.34,-13.491},{-.914,-.306,.997}},
       {382.749,{-21.061,5.206,-12.17},{.719,-1.37,1.628}},
       {383.438,{-20.46,5.341,-10.837},{1.811,2.847,2.686}},
       {384.17,{-18.417,8.583,-9.343},{3.047,4.369,1.136}},
       {385,{-15.612,10.967,-9.016},{3.526,.17,.19}},
       {386,{-13.967,7.29,-8.171},{.139,-5.477,1.072}},
       {386.96,{-14.671,1.484,-6.018},{-.927,-6.037,4.67}},
       {388,{-15.021,-2.61,-1.384},{.711,-1.66,4.11}},
       {388.69,{-13.41,-3.516,1.776},{3.16,.661,4.93}},
       {389.637,{-10.164,-2.021,5.432},{3.178,2.22,2.44}},
       {391,{-6.764,1.67,7.911},{2.211,3.876,1.317}}});
    float brace=d.w(382.296,382.957,383.117,383.973);
    V tip=p.beak();
    V hold=tip+p.root.z*.708f-p.root.y*1.294f;
    a.origin=lerp(air,hold,brace);
    float az=curve(b,{{376.44,119},{377.167,156,109},{377.986,336,241},{378.731,439},
             {379.299,416},{380.647,472,31},{381.39,439},{382.427,501,11},
             {383.266,534,33},{384.416,631,127},{385.873,824,157},{386.584,971,71},
             {387.09,1014,73},{388.13,1109},{389.231,1166,111},{390.41,1431,73},{391,1469}});
    float pitch=curve(b,{{376.44,0},{377.3,-36},{378.306,17},{379,1},{380.76,-9},
                        {382.496,3},{383.023,0},{383.546,-22,-94},{384.434,-226,-303},
                        {385.011,-361,-97},{385.438,-377},{386.344,-342},{386.971,-352},
                        {387.439,-333},{388.39,-372},{389.6,-349},{391,-360}});
    float roll=curve(b,{{376.44,-32},{377.37,-86},{378.347,21},{379.59,-26},{380.629,24},{381.41,-24},
                        {382.756,0},{383.783,51},{384.893,18},{385.51,-49},{386.888,3},{387.426,-39},
                        {388.327,-17},{389.67,31},{390.218,-21},{391,1}});
    float snatch=d.w(386.347,386.937,387.734,388.513);
    V feather=fireTip(p);
    Ax axis=euler({pitch,az,roll});
    V toward=unit(reject(p.root.z-p.root.x*1.66f,Y),-X);
    auto reach=Frame(feather,facing(toward));
    V pull=reach.at(-.169f,-1.203f,-.795f+.238f*d.h(387.036,387.412,387.74));
    a.origin=lerp(a.origin,pull,snatch);
    auto u=tween(Frame({},axis),Frame({},p.root.yaw(PI)),brace);
    a.parent=tween(u,Frame({},reach),snatch);
    a.angle={};
    a.origin+=Y*.801f-a.parent.y*.801f;
    a.origin=lerp(a.origin,hold,brace);
    if(b<376.84f){
        Duo q;q.init(b);cartwheelSky(q);float k=d.s(376.441f,376.83f);
        Frame f=tween(q.beta.stage(),a.stage(),k);a.origin=f.o;a.parent=f;
    }
    Pose spin=airborne(duck(true),tuck(true));
    Pose flex=airborne(conjure(true,.543f),leap(true));flex.arm[0].reach={-.47f,.247f,-.12f};
    Pose back=airborne(rear(true),chamber(true));
    Pose sling=airborne(punch(true,.41f),fly(true));sling.arm[1].grip=.016f;
    Pose block=blockSky(true);
    Pose scoop=airborne(guard(true,-.41f),fly(true));
    scoop.chest={29,9,4};scoop.head={8,-6,-4};
    scoop.arm[1].reach={.079f,-.304f,.324f};scoop.arm[0].reach={.14f,-.373f,.281f};
    Pose flyby=fly(true);flyby.arm[1].reach={.261f,-.427f,.346f};flyby.head={27,-11,8};
    Pose reachup=leap(true);reachup.arm[1].grip=.04f;reachup.arm[1].reach={.283f,.427f,.414f};
    Pose bind=catchStar(true),pulling=bind;
    pulling.chest={-9,22,-8};pulling.arm[0].reach={.097f,-.039f,.434f};
    pulling.leg[0].goal={-.144f,.533f,.34f};
    Pose lift=airborne(conjure(true,.36f),hover(true,b));
    lift.arm[1].reach={-.062f,.142f,.204f};lift.head={23,11,-6};
    lift.arm[0].reach={.047f,-.013f,.291f};
    a.pose=chain(b,{{376.44,wide(true)},{376.896,flung(true)},{377.525,spin},
             {378.091,dive(true)},{378.609,flex},{379,sling},{379.351,back.mirror()},
             {379.765,airborne(hook(true),tuck(true))},{380,sling.mirror()},
             {380.369,openFan(true)},{380.71,scoop},{381,block},
             {381.396,airborne(stagger(true),fly(true))},{381.654,back},{382,flex},{382.405,scoop},
             {382.753,airborne(guard(true),tuck(true))},{383,block},{383.259,flung(true)},
             {383.719,tuck(true)},{384.18,spin},{384.84,wide(true)},{385.249,flyby},
             {385.692,spin},{386.091,openFan(true)},{386.562,reachup},{386.947,bind},
             {387.41,pulling},{387.778,bind},{388.091,scoop},{388.531,lift},{389.021,back},
             {389.543,sling},{390.067,wide(true)},{390.513,scoop},{391,electric(true)}});
    float stop=d.w(382.707,382.962,383.089,383.306);
    d.strike(true,tip-p.root.x*.143f+p.root.z*.074f,stop);
    d.strike(true,tip+p.root.x*.153f+p.root.z*.073f,stop,0);
    d.strike(true,feather,d.w(386.61,386.982,387.829,388.162));
    d.strike(true,feather+reach.x*.071f-reach.z*.079f,d.h(387.101,387.471,387.816),0);
    V target=lerp(tip,feather,d.s(384.423,385.374));
    target=lerp(target,a.stage().at(0,1.371f,.31f),d.s(387.737,388.376));
    a.lookAt={lerp(target,a.origin+Y*8+Z,d.s(389.967,390.896)),.61f+.246f*snatch};
    float cry=d.h(378.414,379,379.45)+.63f*d.h(379.609,380.011,380.317)+d.h(380.76,381.081,381.48)+
             d.h(382.537,383.157,383.761)+.711f*d.h(386.513,387.09,387.67)+d.h(390.431,391,392.133);
    focus(a.face,.89f,.71f,.103f+.749f*cry,.943f);
    a.face.wide=.813f*d.h(381.093,381.863,382.406)+.614f*d.h(383,383.297,383.99)+.474f*d.h(384.571,385.127,385.81);
    a.face.blink=d.h(377,377.641,377.917)+d.h(383.119,383.329,383.741)+d.h(387.116,387.374,387.659)+d.h(389.857,390.24,390.723);
    a.face.smile=.79f*d.h(385,385.76,386.31)+.83f*d.h(387.73,388.44,389.133);
    a.flow={.571f*wave(b*.619f),.79f-2.43f*d.s(388.779,390.639),-1.217f+2.571f*brace};
    a.pose.wind+=.143f;
}
inline void molt(Duo& d){
    d.realm=CORONA;
    auto p=sunbird(d.b);
    intercept(d,p);
    diveMount(d,p);
}
inline void moltNotes(){
    track.add(375.5,WING,1,.734f,LCORE);
    track.add(376,TURN,-1,.843f,RCORE);
    track.add(376.5,THRUM,1,.694f,LHAND);
    track.add(377,DIVE,1,.963f,LCORE);
    track.add(377.5,TURN,-1,.563f,RHEEL);
    track.add(378,AIR,-1,.713f,RHAND);
    track.add(378.5,WING,1,.839f,LCORE);
    track.add(379,STEP,1,1.164f,LFOOT);
    track.add(379,CAST,-1,.967f,RHAND);
    track.add(379.5,THRUM,1,.73f,LHAND);
    track.add(380,CAST,-1,.839f,RBACK);
    track.add(380.5,WING,1,.879f,LCORE);
    track.add(381,CRACK,1,.911f,FIXED,glassCentre(0),-glassPlane(0).z);
    track.add(381,CAST,-1,.784f,RHAND);
    track.add(381.5,TURN,-1,.567f,RCORE);
    track.add(382,CRACK,1,1.067f,FIXED,glassCentre(1),-glassPlane(1).z);
    track.add(382.5,THRUM,-1,.716f,RHAND);
    track.add(383,BREAK,0,1.372f,FIXED,glassCentre(2),-glassPlane(2).z);
    track.add(383.5,WING,1,1.003f,LCORE);
    track.add(384,TURN,-1,.847f,RFOOT);
    track.add(384.5,AIR,1,.797f,LHAND);
    track.add(385,RING,-1,.764f,RCORE);
    track.add(385.5,TURN,-1,.751f,RCORE);
    track.add(386,WING,1,.798f,LCORE);
    track.add(386.5,AIR,-1,.721f,RHAND);
    track.add(387,HIT,-1,.847f,RHAND);
    track.add(387.5,THRUM,-1,.794f,RHAND);
    track.add(388,CHIME,-1,.878f,RHAND);
    track.add(388.5,RING,1,.638f,LHAND);
    track.add(389,CAST,-1,1.073f,RHAND);
    track.add(389.5,WING,1,.823f,LCORE);
    track.add(390,TURN,-1,.739f,RCORE);
    track.add(390.5,THRUM,-1,.863f,RHAND);
}
}
