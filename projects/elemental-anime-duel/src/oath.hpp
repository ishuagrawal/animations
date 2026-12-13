#pragma once
#include "prism.hpp"
namespace Score {
inline Pose notice(bool ice,float breath){
    Pose p=Move::set(ice);
    p.pelvis.y=.852f+breath*.016f;
    p.hips={6,-17,0};
    p.chest={12+breath*3,-27,-7};
    p.head={21,4,-12};
    p.arm[1]={{-.121f,.103f+.012f*breath,.284f},{.87,-1,.32},.071f,47,8,.1};
    p.arm[0]={{-.163f,-.345f,-.086f},{-.92,-.56,-.71},.186f,-22,0,.018};
    p.leg[1].goal={.194f,.091f,.317f};
    p.leg[0].goal={-.201f,.091f,-.332f};p.wind=.34f;
    return p;
}
inline Pose swear(bool ice,float sway){
    Pose p=notice(ice,sway);
    p.head={3,5,-9};
    p.chest={5+sway*2,-9,1};
    p.arm[1].reach={-.218f,.055f+.011f*sway,.202f};
    p.arm[1].grip=.94f;p.arm[1].twist=-7;
    p.arm[1].pole={.671f,-.82f,.46f};p.arm[1].bend=-8;
    p.arm[0].reach={-.091f,-.513f,.073f};p.arm[0].grip=.621f;
    return p;
}
inline Pose readiness(bool ice){
    using namespace Move;
    Pose p=fold(ice);
    p.arm[1].reach={-.022f,-.421f,.282f};
    p.arm[1].charge=.69f;
    p.arm[1].grip=.667f;p.arm[0].grip=.156f;
    p.leg[0].goal={-.224f,.091f,-.573f};
    p.leg[1].goal={.249f,.091f,.394f};
    p.chest={41,-23,-18};
    p.head={8,4,-11};p.wind=.841f;
    return p;
}
constexpr float oathRadius=5.79f;
inline V oathStart(bool ice){return {(ice?1.f:-1.f)*oathRadius,0,ice?-.041f:.041f};}
inline void oath(Duo& d){
    using namespace Move;
    float b=d.b;
    d.turn=slabAxis;d.realm=RUIN;
    d.a.origin=rail(b,{
        {296.5,{.859f,0,.076f},{}},
        {296.84,{1.027f,0,.058f},{.03f,0,-.05f}},
        {297.427,{-1.46f,.331f,.381f},{-4.284f,.16f,.498f}},
        {297.97,{-3.867f,0,.43f},{-3.676f,-1.397f,-.25f}}});
    if(b>297.97)d.a.origin=rail(b,{
        {297.97,{-3.867f,0,.43f},{-3.676f,0,-.25f}},
        {298.51,{-5.323f,0,.199f},{-1.614f,0,-.376f}},
        {299.3,oathStart(false),{}},{303.29,oathStart(false),{}}});
    d.beta.origin=rail(b,{
        {296.5,{2.149f,0,-.077f},{}},
        {296.84,{1.999f,0,-.054f},{.13f,0,.06f}},
        {297.241,{3.266f,.218f,-.276f},{3.415f,.064f,-.448f}},
        {297.713,{4.649f,0,-.396f},{2.883f,-1.1f,.058f}}});
    if(b>297.713)d.beta.origin=rail(b,{
        {297.713,{4.649f,0,-.396f},{2.883f,0,.058f}},
        {298.27,{5.617f,0,-.222f},{.676f,0,.327f}},{299.01,oathStart(true),{}}});
    float hold=d.s(297.127,296.919);
    d.meet({1.471f,1.232f-.169f*d.h(296.5,296.84,297.16),.174f},hold,1,1,.064f+.091f*d.h(296.873,297.023,297.184));
    d.meet({1.49f,1.056f-.138f*d.h(296.5,296.84,297.16),-.146f},d.s(297.101,296.892),0,0,.053f+.109f*d.h(296.863,297.011,297.149));
    d.boot(false,{1.31f,.091f,.227f},hold);
    d.boot(true,{1.664f,.091f,.069f},hold);
    auto part=[&](bool ice){
        auto& actor=ice?d.beta:d.a;
        float dir=ice?-1.f:1.f;
        float beat=b-(ice?1.5f:0.f);
        float waveIn=wave(beat*.346f);
        Pose brace=armLock(ice);brace.chest.x=41;brace.pelvis.y=.521f;brace.head.x=13;
        Pose catchAir=airborne(stagger(ice,ice?-1:1),hover(ice,b));
        catchAir.arm[1]={{.211,.316,.267},{.86,-.39,.11},.11f,-33,12,.44};
        catchAir.chest={-7,-24,ice?31.f:-26.f};
        catchAir.head={-13,6,-14};
        Pose slide=skid(ice);slide.arm[1].charge=.78f;slide.arm[1].reach={.166,-.518,.262};
        slide.head={29,9,-21};slide.pelvis.y=.442f;
        Pose pause=slide;pause.chest={27,-16,-19};pause.head={8,6,-11};
        pause.arm[0].reach={-.22f,.016f,-.409f};pause.arm[1].charge=.23f;
        Pose lift=fold(ice);lift.arm[1]={{.059,-.092,.369},{.549,-1,-.123},.07f,31,-4,.214};
        lift.arm[0].charge=.042;lift.head={27,9,-5};
        Pose sign=notice(ice,waveIn);sign.arm[1].reach.y+=.067f;sign.arm[1].grip=.374f;
        sign.arm[1].twist=22;sign.head.x=13;sign.chest.x=6;
        Pose vow=swear(ice,waveIn);
        Pose response=vow;response.head={-8,6,ice?13.f:-11.f};
        response.chest.y=-24;response.chest.x=-5;response.chest.z=4;
        response.arm[0].reach={-.267f,-.361f,-.201f};
        response.arm[1].reach={-.096f,.061f,.313f};
        float settle=ice?297.713f:297.97f;
        actor.pose=chain(b,{{296.5,armLock(ice)},{296.841,brace},{settle-.32f,catchAir},
            {settle+.061f,slide},{298.64,pause}});
        if(b>298.64f)actor.pose=chain(beat,{{298.64f-(ice?1.5f:0.f),pause},{299.557f,lift},
            {300.649f,notice(ice,waveIn)},{301.42f,sign},{302.477f,vow},{303.431f,swear(ice,-waveIn)},
            {305.171f,response},{306.491f,swear(ice,-waveIn)},{307.28f,sign},{308.264f,response}});
        if(b>308.264f+(ice?1.5f:0.f)){
            Pose open=conjure(ice,.24f);open.head={-2,1,-7};open.arm[1].reach.y=.071f;
            open.arm[1].charge=.468f;open.arm[0].charge=.171f;
            actor.pose=chain(b,{{308.264f+(ice?1.5f:0.f),response},{310.44f+(ice?.33f:0.f),open},
                {311.46f+(ice?.25f:0.f),set(ice,b)},{312.5f,readiness(ice)}});
        }
        float look=d.w(298.19f,299.43f+(ice?1.74f:0.f),301.391f+(ice?1.5f:0.f),302.387f+(ice?1.5f:0.f));
        actor.lookAt={lerp((ice?d.a:d.beta).origin+Y*1.463f,actor.origin+V{.493f*dir,1.271f,.155f},look),.723f};
        float pauseWeight=d.w(settle-.159f,settle+.04f,298.722f,299.491f+(ice?.86f:0.f));
        V pinch=V{dir*.126f,.051f,.423f};
        d.strike(ice,actor.origin+pinch,pauseWeight);
        float planted=d.w(300.45f+(ice?1.51f:0),301.317f+(ice?1.41f:0),309.31f+(ice?.41f:0),310.45f+(ice?.316f:0));
        d.boot(ice,oathStart(ice)+V{dir*.317f,.091f,.194f},planted);
        d.boot(ice,oathStart(ice)+V{-dir*.332f,.091f,-.201f},planted,0);
        float breathe=ss(298.26f,300.31f,beat)*ss(311.5f,309.41f,b);
        float rush=d.h(296.769f,297.495f,298.61f);
        float h1=d.h(296.576f,296.901f,297.631f);
        float light=ss(304.37f,305.12f,beat)*ss(310.96f,309.57f,b);
        float intensity=d.s(309.13f,311.67f);
        float mouth=.16f+.476f*h1+.174f*rush+(.093f*waveIn-.049f)*breathe+.131f*light;
        float anger=.906f-.78f*breathe+.081f*intensity;
        focus(actor.face,anger,.82f-.704f*breathe,mouth,.86f-.769f*breathe+.24f*light);
        auto& e=actor.face;
        e.wide=.391f*rush+.867f*pulse(299.29,300.72,302.31,beat)+.539f*pulse(303.64,304.75,305.83,beat);
        e.blink=max(d.h(settle-.31f,settle,settle+.487f),max(pulse(301.51,301.772,302.18,beat),
            pulse(306.127,306.385,306.945,beat)));
        e.squint=.29f*d.h(296.58,296.81,297.26)+.54f*light;
        e.smile=light*(.914f+.048f*waveIn);
        e.side=dir*.61f*light;
        e.gx+=dir*.114f*pulse(301.72,301.88,302.71,beat);
        actor.flow={dir*(.17f+.171f*wave(beat*.214f)),.441f,-1.207f+2.771f*rush};
        actor.pose.wind+=.097f*breathe*waveIn+.391f*intensity;
        actor.pose.head.z+=3.3f*waveIn*breathe;
        actor.pose.chest.x+=4.7f*waveIn*breathe;
    };
    part(false);part(true);
}
inline void oathNotes(){
    track.add(296.874f,THRUM,0,1.064f,MEET);
    track.add(297.216f,AIR,0,1.016f,MEET);
    track.add(297.714f,STEP,-1,.821f,RHAND);
    track.add(297.981f,STEP,1,.941f,LHAND);
    track.add(298.537f,STEP,1,.538f,LFOOT);
    track.add(299.5f,RING,1,.631f,LHAND);track.add(301,CHIME,-1,.619f,RHAND);
    track.add(301.5f,CHIME,1,.413f,LHAND);track.add(302.5f,THRUM,1,.626f,LHAND);
    track.add(303,CHIME,-1,.517f,RHAND);track.add(304,THRUM,-1,.516f,RHAND);
    track.add(304.5f,BELL,0,.581f,MEET);track.add(306.5f,CHIME,1,.403f,EYESL);
    track.add(307.5f,CHIME,-1,.371f,EYESR);track.add(309.5f,TURN,1,.49f,LHAND);
    track.add(310.5f,TURN,-1,.401f,RHAND);
    track.add(311,THRUM,0,.42f,MEET);
}
}
