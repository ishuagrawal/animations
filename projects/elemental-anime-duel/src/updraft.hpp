#pragma once
#include "cloudhunt.hpp"

namespace Score {
// The leading edge is a moving contact. Sun slips his hand from the underside
// to the lip as the fin climbs, then converts the lift into an overhand vault.
inline V finGrip(const Manta& m,float b){
    float ride=ss(415.013,415.363,b);
    return m.world(m.sheet(1,.379f,.076f*(1-ride),false))
           -m.root.y*(.059f-.081f*ride)+m.root.z*(.063f*ride);
}
inline V wristRoot(Player a,V target,int arm=1){
    if(!a.ice)a.flip();
    Rig body;body.solve(a);
    return a.origin+target-body.hand(arm);
}
inline Frame upPhase(float b){
    V mid=rail(b,{
        {416.27,{-3.17,4.11,21.88},{5.49,3.719,1.67}},
        {417.25,{2.2,7.45,22.93},{5.1,2.79,-.421}},
        {419,{9.66,10.88,21.07},{3.47,1.28,-1.91}},
        {421.11,{15.64,12.712,16.16},{1.856,-.06,-2.16}},
        {423,{17.92,11.8,11.24},{.627,-1.19,-2.024}},
        {425,{17.14,9.27,9.97},{-1.7,-.434,.733}},
        {427,{14.451,5.37,10.736},{-.581,-3.1,.781}}});
    float yaw=curve(b,{{416.17,-118,19},{417.39,-89,36},{419,-36,19},{420.319,-16,27},
                    {421.517,53,87},{422.48,117,53},{423.49,141,43},{425,218,49},{427,233.4,-3.097}});
    float tip=curve(b,{{416.17,-14},{417.43,9},{419,0,-3},{420.81,-36},{422.49,6},{423.7,13},{425,-19},{427,0}});
    float cant=curve(b,{{416.17,17},{417.73,-19},{419,13,7},{420.33,36},{421.173,-32},{421.856,4,63},{423.003,51,16},{423.767,83},
                   {424.77,21,-61},{425.586,-17},{426.94,0}});
    return Frame(mid,basis(rad(yaw),rad(tip),rad(cant)));
}
// Drive the pelvis along the centre-of-mass path when neither foot has
// support. Folding the knees no longer propels the character through space.
inline void freeBody(Player& a,V at,Ax axes){
    a.parent=axes;a.angle={};
    a.origin=at-axes(a.ice?a.pose.pelvis:mirrorX(a.pose.pelvis));
}
inline void vaultRay(Duo& d,const Phoenix& p,const Manta& m,const Frame& field){
    using namespace Move;
    float b=d.b;
    auto& l=d.a;
    auto deck=p.root.at(sunDeck());
    Pose gathering=conjure(false,.81f);
    gathering.pelvis.y=.681f;gathering.head.x=11;
    Pose rise=windup(false);rise.head={-16,17,-8};
    Pose runUp=surf(false,-.181f);runUp.chest={31,-21,-7};runUp.head={-19,21,14};
    Pose load=skid(false);load.pelvis.y=.409f;load.head={-14,-16,8};
    load.arm[1].charge=1;load.arm[0].grip=.19f;
    Pose thrust=leap(false);thrust.chest={-13,17,-19};thrust.head={-26,-6,3};
    thrust.arm[1]={{.164f,.133f,.244f},{.93f,-1,-.273f},.83f,9,7,1};
    Pose strike=fly(false);strike.chest={-7,-7,-4};strike.head={-38,-13,7};strike.hips={-3,-11,4};
    strike.arm[1]={{-.06f,.69f,.13f},{.72f,.47f,-.91f},1,33,0,1};
    strike.arm[0]={{-.209f,-.576f,-.237f},{-.7f,.33f,-.83f},.139f,-13,11,.87f};
    strike.leg[0]={{-.136f,.211f,-.411f},{61,-18,-16},{-.61f,-.31f,1.f},1};
    strike.leg[1]={{.179f,.144f,-.359f},{51,21,11},{.39f,-.21f,.81f},.917f};
    Pose pendulum=strike;pendulum.hips={-19,13,-7};pendulum.chest={-12,-23,11};
    pendulum.arm[1]={{.013f,.633f,.179f},{.61f,.47f,-.81f},.264f,86,0,.517f};
    pendulum.arm[0]={{-.46f,.231f,-.281f},{-1,.35f,.34f},.11f,-21,6,.83f};
    pendulum.leg[1]={{.21f,.54f,-.37f},{71,-21,11},{.36f,-.31f,.71f},.673f};
    Pose sling=airborne(pendulum,tuck(false));sling.arm[1].reach={-.114f,.513f,.294f};
    sling.arm[1].grip=.7f;sling.head.x=-3;sling.chest={19,-34,17};
    Pose wheel=airborne(wide(false),leap(false));wheel.chest={-11,29,19};
    Pose drop=airborne(duck(false),tuck(false));drop.arm[1].charge=.89f;
    Pose wait=airborne(slip(false),chamber(false));wait.chest.x=-23;
    Pose block=airborne(guard(false,.21f),leap(false));
    block.arm[1]={{.041f,.103f,.529f},{.93f,-.91f,.27f},.273f,-13,0,1};
    block.arm[0].reach={-.077f,.244f,.314f};block.head={-11,8,2};
    Pose stop=block;stop.chest={-16,-33,9};stop.hips={-16,21,-11};
    stop.leg[1].goal.y=.497f;stop.leg[1].goal.z=.169f;stop.leg[0].goal.z=-.617f;
    l.pose=chain(b,{{407,wingLow(false,1)},{407.61,fold(false)},{408.151,guard(false)},
        {408.917,reins(false)},{409.459,wingLow(false,-1)},{410.037,gathering},{410.533,load},
        {411.104,rise},{411.716,runUp},{412.057,wingLow(false,1)},{412.68,woundUp(false)},
        {413.224,load},{413.683,thrust},{414.37,airborne(woundUp(false),fly(false))},
        {414.964,strike},{415.29,pendulum},{415.693,sling},{416.14,wheel},{416.796,tuck(false)},
        {417.24,drop},{417.681,fly(false)},{418.13,wait},{418.446,airborne(woundUp(false),leap(false))},
        {418.969,block},{419.361,stop}});
    float yaw=curve(b,{{407,42,-91},{407.814,0},{408.463,-27},{409.22,8},{410.19,-7},
                  {410.886,12},{411.446,-7},{412.06,16},{412.617,-23},{413.257,-11},
                  {413.744,9},{414.319,21},{415.027,0}});
    float plant=d.s(413.683,413.369);
    l.origin=deck;l.parent=p.root;l.angle.y=yaw;
    if(plant>.0f){
        l.pose.pelvis.y=min(l.pose.pelvis.y,.699f+.124f*d.h(410.44,411,411.67)+.119f*d.s(413.326,413.619));
        float rear=d.s(406.48,407.384);
        gripMantle(l,p,plant,166-166*rear,0,.207f*arc(rear)+.176f*d.s(413.241,413.616),0,yaw);
    }
    if(b>413.386f){
        float rise=d.s(413.386,413.866);
        float swivel=d.s(413.47,414.916);
        Frame match=tween(p.root,m.root,swivel);
        l.parent=match;
        l.angle.x=-21*d.h(413.41,414.343,414.924);
        V phase=rail(b,{{413.407,{-14.13,-6.16,12.73},{2.77,3.13,4.77}},
                    {414.23,{-11.473,-3.54,15.636},{3.873,3.897,3.82}},
                    {415.14,{-7.92,.311,19.044},{4.77,4.472,2.33}}});
        Ax ax=l.stage();V root=deck+ax(mirrorX(l.pose.pelvis));
        freeBody(l,lerp(root,phase,rise),ax);
        if(b>=414.427f){
            float turn=curve(b,{{414.427,0},{414.77,9},{415,0},{415.27,29,164},{415.531,89,253},
                  {415.821,151,181},{416.44,237,132},{417.342,356,41},{417.713,363},{418.42,339},{419,360}});
            float lift=d.s(415.678,416.058);
            float cross=d.s(415.74,417.624);
            float turnHead=curve(b,{{415.757,0},{416.88,-28,-53},{417.93,-109},{418.391,-77},{419,-90}});
            float twist=curve(b,{{415.713,0},{416.33,-29},{417.084,41},{417.916,6},{418.74,-14},{419,0}});
            Ax rel=tween(m.root,{field.o,field.yaw(-PI)},cross).pitch(rad(-turn)).yaw(rad(turnHead)).roll(rad(twist));
            float rotate=d.s(414.427,414.929);
            Ax orient=tween({{},l.stage()},{{},rel},rotate);
            V waist=l.stage().at(mirrorX(l.pose.pelvis));
            freeBody(l,waist,orient);
            V catchPoint=finGrip(m,b);
            float grip=d.s(414.521,414.97);
            l.origin=lerp(l.origin,wristRoot(l,catchPoint),grip);
            V target=field.at(curve(b,{{416.23,-1.471,.17},{417.217,-1.32,.457},{418.281,-1.032,.241},
                        {418.82,-.664,1.13},{419,-.573},{419.36,-.705}}),
                    curve(b,{{416.23,-.407},{417.291,.23},{418.164,.126},{419,-.047},{419.36,-.241}}),
                    curve(b,{{416.23,.287},{417.26,.171},{418.271,-.371},{419,0},{419.36,.091}}));
            V exit=rail(b,{{415.666,{-3.79,4.104,20.617},{3.57,1.86,.291}},
                         {416.39,{-1.119,5.734,20.911},{4.552,2.526,.641}},
                         {417.68,{4.013,8.807,21.18},{4.37,1.97,-.29}}});
            V loose=lerp(exit,target,d.s(416.38,417.62));
            freeBody(l,lerp(l.stage().at(mirrorX(l.pose.pelvis)),loose,lift),orient);
            d.strike(false,catchPoint,d.w(414.89,414.997,415.653,415.786));
        }
    }
    V gaze=lerp(p.beak(),m.brow(),d.s(410.245,411.644));
    gaze=lerp(gaze,finGrip(m,b),d.s(412.416,413.413));
    l.lookAt={lerp(gaze,d.beta.origin+d.beta.parent.y*1.27f,d.s(415.427,416.493)),.716f};
    float grit=d.h(407,407.783,408.62)+d.h(409.41,410.496,411.21)+d.h(412.771,413.209,413.791);
    float yell=d.h(410.57,411.178,411.873)+d.h(413.113,413.777,414.364)
           +d.h(414.404,415.09,415.74)+.76f*d.h(416.286,416.904,417.23)+d.h(418.647,419.173,420.13);
    focus(l.face,.93f,.86f,.043f+.893f*yell,.91f-.277f*grit);
    l.face.blink=d.h(407.511,407.809,408.221)+d.h(409.514,410.417,410.841)+d.h(416.53,416.881,417.142);
    l.face.squint=.821f*grit;l.face.wide=.517f*d.h(417.54,418.14,418.529);
    l.flow=lerp(euler(l.angle).inv({.441f*p.lean,.31f,-1.786f}),
            l.stage().inv({-1.713f,-.179f-1.349f*d.h(413.66,414.984,417.639),-1.011f+1.211f*d.s(416.44,419)}),
            d.s(413.187,414.313));
    l.pose.wind+=.31f;
}
inline void riderTurn(Duo& d,const Manta& m,const Phoenix& p,const Frame& field){
    using namespace Move;
    auto& r=d.beta;float b=d.b;
    Pose peer=reins(true);peer.head={21,19,11};
    Pose palm=guard(true);palm.pelvis.y=.766f;palm.head={11,-3,-11};
    palm.chest={16,-16,9};palm.arm[1]={{.123f,.048f,.452f},{.721f,-1,.09f},.13f,36,13,0};
    palm.arm[0].grip=.334f;palm.arm[0].reach={-.34f,-.279f,-.264f};
    Pose wonder=palm;wonder.arm[1].reach={.106f,.067f,.31f};wonder.chest={-3,-11,7};
    wonder.arm[1].grip=.041f;wonder.head.x=-11;
    Pose wind=stagger(true);wind.pelvis.y=.5f;wind.head={14,41,-21};
    Pose brace=wingLow(true,-1);brace.arm[1].reach={.257f,-.54f,.164f};brace.arm[1].grip=.061f;
    Pose leapOut=leap(true);leapOut.chest={16,-29,9};
    Pose turn=airborne(slip(true,-1),tuck(true));
    Pose tighten=tuck(true);tighten.arm[1].grip=.133f;tighten.head={7,27,6};
    Pose wheel=toeSky(true);wheel.chest={-27,-34,31};wheel.leg[1].angle={2,0,0};
    Pose push=wheel;push.arm[0].reach={-.353f,-.178f,-.244f};push.chest.y=-56;
    r.pose=chain(b,{{407,surf(true,.451f)},{407.661,peer},{408.11,wingLow(true,-1)},
         {408.64,palm},{409.131,wonder},{409.661,palm},{410.23,wind},{410.926,direction(true)},
         {411.57,wingLow(true,1)},{412.09,peer},{412.633,windup(true)},{413.219,reins(true)},
         {413.693,wingLow(true,-1)},{414.23,direction(true)},{414.774,guard(true)},{415.079,wind},
         {415.43,surf(true,.83f)},{415.827,brace},{416.357,leapOut},{416.841,turn},
         {417.303,wide(true)},{417.754,tighten},{418.284,chamber(true)},{418.611,airborne(rear(true),chamber(true))},
         {418.982,wheel},{419.371,push}});
    float yaw=curve(b,{{407,7},{407.517,-21},{408.149,3},{408.726,16},{409.317,-11},{410.174,7},
                  {410.631,26},{411.391,9},{412.419,27},{413.17,49},{413.957,13},{414.59,33},
                  {415.17,51},{415.771,71},{416.413,118,144},{417.35,356,237},
                  {417.967,439,113},{418.56,501},{418.898,460,-94},{419,450,-37},{419.39,414}});
    float deckWeight=d.s(416.433,416.18);
    r.parent=m.root;r.angle.y=yaw;r.origin=moonDeck(m);
    if(deckWeight>.0001f){
        r.pose.pelvis.y=min(r.pose.pelvis.y,.737f+.106f*d.s(415.926,416.3));
        gripRay(r,m,deckWeight,yaw,0,.19f*d.s(415.93,416.346),.121f*d.h(415.273,415.523,415.868));
        r.pose.pelvis.y-=.164f*d.w(415.472,415.686,415.919,416.156);
        float palmDown=d.w(415.572,415.74,415.869,416.025);
        d.strike(true,m.wing(1,.047f,.383f)+m.root.y*.049f,palmDown);
    }
    if(b>416.23f){
        float loose=d.s(416.23,416.716);
        float k=d.s(416.241,417.719);
        Ax guide=tween(m.root,{field.o,field.yaw(-PI)},k);
        float pitch=curve(b,{{416.23,0},{416.773,-41},{417.644,29},{418.293,-24},{419,0}});
        float twist=curve(b,{{416.23,0},{416.683,64},{417.476,36},{418.37,-29},{419,0}});
        Ax orient=guide.yaw(rad(yaw)).roll(rad(twist)).pitch(rad(pitch));
        V sail=rail(b,{{416.218,{-4.233,5.076,24.46},{5.36,2.439,1.373}},
                   {416.941,{-.076,6.981,24.547},{5.94,2.726,-.413}},
                   {417.96,{5.636,9.353,23.643},{5.426,2.01,-1.77}}});
        V target=field.at(curve(b,{{416.61,1.391},{417.546,1.497,-.143},{418.316,1.42,-.36},
                    {418.789,1.106,-1.041},{419,.899},{419.36,.83}}),
                curve(b,{{416.4,.379},{417.96,.116},{418.501,.27},{419,.123,-.37},{419.36,.036}}),
                curve(b,{{416.4,-.44},{417.66,.41},{418.27,-.117},{419,0},{419.36,-.191}}));
        V at=lerp(sail,target,d.s(416.83,417.817));
        freeBody(r,lerp(r.stage().at(r.pose.pelvis),at,loose),orient);
    }
    V at=lerp(p.root.o,r.stage().at(.247f,1.347f,.501f),d.w(407.529,408.417,409.49,410.146));
    at=lerp(at,finGrip(m,b),d.s(413.979,415.137));
    r.lookAt={lerp(at,field.at(-1.23f,.351f,0),d.s(415.68,416.89)),.77f};
    float wake=d.h(409.27,410.04,410.62)+d.h(414.53,415.181,415.773);
    float yell=.51f*wake+.291f*d.h(412.67,413.179,413.82)+.873f*d.h(415.813,416.279,416.883)+d.h(418.39,419,419.861);
    focus(r.face,.81f-.423f*wake,.71f-.389f*wake,.047f+.898f*yell,.74f+.24f*d.s(411.1,412.616));
    r.offer=d.w(408.04,408.683,409.604,410.097);
    r.face.smile=.913f*d.h(405.69,406.49,407.3)+.479f*d.h(408.13,408.891,409.53);
    r.face.blink=d.h(407.719,408.11,408.49)+d.h(411.32,411.618,411.971)+d.h(416.743,417.161,417.487);
    r.face.wide=.97f*wake;r.face.squint=.636f*d.h(411.877,413.16,414.37)+.571f*d.h(417.333,417.916,418.743);
    r.flow=lerp(euler(r.angle).inv({-.761f*m.lean,.194f,-1.841f}),
          r.stage().inv({-1.71f,-.79f,.146f+.431f*d.s(417,419)}),d.s(416.176,416.836));
    r.pose.wind+=.29f;
}
inline void updraft(Duo& d){
    d.realm=CORONA;
    float b=d.b;
    auto m=moonray(b);auto p=sunbird(b);auto field=upPhase(b);
    riderTurn(d,m,p,field);vaultRay(d,p,m,field);
    if(b>=416.4f)for(int i:{0,1}){
        auto& a=i?d.beta:d.a;auto& other=i?d.a:d.beta;
        a.lookAt.p=lerp(a.lookAt.p,other.stage().at(0,1.24f,.0f),d.s(416.4,417.38));
    }
    float guard=d.w(418.68,418.976,419.23,419.41);
    float give=d.s(419,419.317);
    V target=field.at(-.093f-.116f*give,.343f-.197f*give,.141f);
    d.strike(false,target-field.x*.047f,guard);
    d.boot(true,target+field(.196f,.051f,0),guard);
}
inline void draftNotes(){
    track.add(407,WING,1,.933f,LCORE);
    track.add(408,SURF,1,.781f,FIXED,sunbird(408).root.o);
    track.add(409,CHIME,1,.854f,RHAND);
    track.add(410,AIR,1,.834f,RHAND);
    track.add(411,THRUM,1,.949f,FIXED,sunbird(411).eye(1));
    track.add(412,WING,1,1.167f,FIXED,sunbird(412).root.o);
    track.add(413,TURN,1,.771f,LCORE);
    track.add(413.5,STEP,1,1.13f,LFOOT);
    track.add(414,AIR,1,.831f,LFOOT);
    track.add(415,HIT,1,1.33f,LHAND,{},Y);
    track.add(416,WING,-1,.863f,FIXED,moonray(416).root.o);
    track.add(416.25,STEP,-1,.886f,RFOOT);
    track.add(417,TURN,0,.971f,MEET);
    track.add(418,AIR,-1,.788f,RFOOT);
    track.add(419,HIT,-1,1.286f,RFOOT);
}
}
