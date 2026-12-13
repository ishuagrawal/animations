#pragma once
#include "vault.hpp"
namespace Score {
inline Pose reaching(bool ice){
    Pose p=Move::hover(ice,0);
    p.arm[1]={{.124f,.123f,.569f},{.83f,-.62f,.11f},.061f,12,11,.83f};
    p.chest={27,-34,6};p.head={7,0,3};
    p.arm[0].reach={-.264f,-.14f,-.41f};p.wind=.59;
    return p;
}
inline Pose swimming(bool ice,float beat){
    Pose p=Move::dive(ice);
    float h=cosw(beat);
    p.chest={58+4*h,17*h,-13*h};p.hips={67-2*h,-14*h,16*h};p.head={21,4*h,3};
    for(int i:{0,1}){
        float v=fract(beat+.5f*i);int s=2*i-1;
        float kick=wave(v+.19f);
        float th=v*TAU;
        p.leg[i].goal={.169f*s,.81f+.219f*kick,-.739f+.072f*kick};
        p.leg[i].angle={78-15*kick,13.f*s,3};
        p.arm[i].reach={s*(.213f+.326f*sq(sinf(th))),.237f*sinf(th)+.066f,.539f*cosf(th)};
        p.arm[i].pole={s*.873f,-.56f,.12f};p.arm[i].grip=.12f;p.arm[i].charge=.58f;
    }
    p.wind=.93f;return p;
}
inline Pose descend(bool ice,float b){
    Pose p=Move::wide(ice);
    p.chest={-32,-17,11};p.hips={-19,-11,9};p.head={-24,8,-4};
    p.leg[0].goal={-.143f,.204f,.413f};
    p.leg[1].goal={.254f,.52f,.554f};
    for(int i=0;i<2;i++){
        float s=2*i-1;
        p.leg[i].angle={56+19*wave(.16f*b+.5f*i),s*18,7};
        p.arm[i].reach={s*(.39f+.061f*wave(b*.26f)),.28f+.117f*wave(b*.14f+i*.25f),-.128f};
        p.arm[i].charge=.17f;p.arm[i].twist=11*wave(.12f*b)+27;
    }
    p.wind=.49f;return p;
}
inline V sealPoint(float b){return {1.25f,.023f+1.229f+.12f*wave(.19f*(b-147.f)),.098f};}
inline void riptide(Duo& d){
    using namespace Move;
    float b=d.b;
    // A catch in the shield, followed by four short, syncopated cracks.
    float quick=0;
    for(int i=0;i<4;i++) quick+=d.h(149.24f+.5f*i,149.5f+.5f*i,149.764f+.5f*i);
    float left=curve(b,{{145,-3.69f},{145.52,-3.33f,1.71f},{146.43,-1.26f,2.91f},{147,.292f,.891f},{147.81,.344f},
            {149.13,.213f},{151,.24f},{151.77,-1.057f,-2.334f},{153.7,-4.17f,-.67f},{154.66,-4.57f},{156,-3.41f,1.24f},
            {158,-1.821f,.67f},{159,-1.61f},{161,-1.752f},{162.5,-1.081f,1.17f},{163,-.73f,.214f},
            {164.69,-.751f},{165.49,-.84f},{166.46,-1.339f,-.61f},{168,-1.89f,-.33f},{171,-2.49f},{177,-2.11f}});
    float right=curve(b,{{145,3.417f},{146.27,2.394f,-.53f},{147,2.164f,-.18f},{147.59,2.099f},{149.37,1.997f},
            {151,2.094f},{152,2.338f},{154,2.01f},{155.5,1.626f,-.51f},{157,1.09f},{158.75,1.41f},
            {160,1.61f},{161.5,1.72f},{163,.729f,-.43f},{164.88,.784f},{165.5,.91f},
            {167,1.791f,.56f},{171,2.47f},{174.5,2.39f},{177,1.95f}});
    float y1=curve(b,{{145,0},{145.41,0},{146.14,.364f},{147,.171f},{148.94,.21f},{151,.11f},
            {152,.701f},{153.1f,.41f,-.79f},{153.63,0},{154.13,0},{155,.59f,.81f},{155.8,1.367f,1.292f},
            {157.48,3.17f,.76f},{159,3.55f},{161,2.58f,-.46f},{163,1.97f},{164.87,2.46f},
            {165.51,2.27f,-1.32f},{167.5,-1.43f,-1.34f},{170,-3.28f,-.36f},{173,-3.83f},{177,-3.59f}});
    float y2=curve(b,{{145,0},{151.48,0},{152.7,.71f,.91f},{154,1.567f,.85f},{156,2.989f,.453f},
            {158.16,3.649f},{160.67,3.28f,-.143f},{162,2.67f,-.746f},{163,1.944f},
            {164.84,2.41f},{165.56,1.966f,-1.585f},{167.5,-1.361f,-1.53f},{171,-3.32f},
            {174.5,-3.003f,.28f},{177,-2.108f,.111f}});
    float drift=d.s(167.5,177);
    d.place(left+.088f*quick,right+.041f*quick,y1,y2,.13f*d.h(145,147,148.7)-.32f*d.h(151.5,157,162.5)+.421f*drift,.054f*quick-.51f*drift);
    d.turn=curve(b,{{145,362},{147,360},{151,360},{154.76,343},{158.51,383},{163,412},{165.26,449},{167.5,483},{171,429},{177,382}});
    Pose grabL=airborne(punch(false),fly(false));
    grabL.leg[0]=dive(false).leg[0];
    Pose flare=push(true);flare.chest.x=9;flare.pelvis.y=.72f;flare.head.x=9;
    Pose stiff=airborne(guard(false),fly(false));stiff.head.z=-17;
    Pose alternate=grabL.mirror();
    alternate.leg[0]=grabL.leg[0];alternate.leg[1]=grabL.leg[1];
    Pose step=blend(run(false,(b-154.35f)*.499f,1,.096f),leap(false),.3f);
    Pose mist=wide(true);mist.chest.x=-26;mist.head.z=-17;
    Pose raise=conjure(true,.79f);raise.arm[1].reach={.156f,.471f,.334f};raise.head.x=-17;
    Pose braceL=airborne(push(false),leap(false)),braceR=airborne(push(true),dive(true));
    Pose bellow=wide(false);bellow.arm[1].grip=.74f;bellow.arm[0].grip=.86f;
    Pose a=descend(false,b),c=descend(true,b);
    d.a.pose=chain(b,{{145,fold(false)},{145.67,fly(false)},{146.43,airborne(woundUp(false),dive(false))},
        {147,grabL},{148.67,grabL},{149.21,stiff},{149.5,alternate},{149.75,stiff},{150,grabL},{150.25,stiff},{150.5,alternate},
        {150.75,stiff},{151,airborne(push(false),leap(false))},{151.61,flung(false)},{152.63,tuck(false)},
        {153.71,skid(false)},{154.47,spring(false)},{155,step},{157.71,step},{158.27,leap(false)},{159,airborne(guard(false),leap(false))},
        {160.22,bellow},{161.41,fly(false)},{162.4,airborne(woundUp(false),fly(false))},{163,braceL},{164.79,braceL},
        {165.58,flung(false)},{166.39,tuck(false)},{167.5,a},{171.91,a},{174,hover(false,b)},{177,reaching(false)}});
    d.beta.pose=chain(b,{{145,conjure(true,.84f)},{145.66,raise},{146.39,rear(true)},{147,flare},{148.79,flare},
        {149.35,flare},{151,flare},{151.65,scythe(true,-1)},{152.52,leap(true)},{153.65,mist},
        {154.19,airborne(rear(true),leap(true))},{155,airborne(raise,leap(true))},{156,wide(true)},{157,airborne(scythe(true),hover(true,b))},
        {158,moonsault(true)},{159,mist},{160,hover(true,b)},{161.2,tuck(true)},{162.53,dive(true)},{163,braceR},{165.01,braceR},
        {165.69,leap(true)},{166.69,dive(true)},{167.45,c},{170.31,c},{173.69,hover(true,b)},{175.11,swimming(true,b*.19f)},{177,hover(true,b)}});
    turnOver(d.a,{-360*d.s(151.43f,153.68f)+31*d.w(165.61,167.71,170.28,173.51),0,-39*d.h(165.31,168.5,174)});
    turnOver(d.beta,{360*d.s(160,162.78)+16*d.h(167.11,169.84,174.5),0,57*d.h(164.99,167.56,172.48)});
    d.beta.angle.y+=360*d.s(155.92,158.67);
    V p=sealPoint(b);float bind=d.w(146.56,147,148.77,149.17);
    d.strike(false,p-X*.072f,bind);d.strike(true,p+X*.148f,d.w(146.6,147,151,151.64));
    for(int j=0;j<4;j++){
        float at=149.5f+j*.5f;
        V pos=p+V{-.086f,.237f*wave(.67f*j),j%2?.239f:-.224f};
        float k=d.h(at-.24f,at,at+.237f);
        if(k>0)d.strike(false,pos,k,j%2);
    }
    d.meet({0,3.136f+y1-1.97f,.115f},d.w(162.57,163,164.78,165.31));
    float waveBack=d.w(146.82,147.1,151.4,153);
    float counter=d.h(161.18,163.2,165.6);
    d.a.flow.z-=waveBack*.87f+counter*1.1f;
    d.a.flow.z+=3.91f*d.w(151,151.68,153.36,154.6);
    d.beta.flow.z+=2.911f*waveBack;
    d.beta.flow.y-=.87f*d.h(152,154,159);
    focus(d.a.face,.96f,.94f,.8f*d.h(145,147,149.1)+.71f*d.h(149.67,151.11,151.9)+.32f*d.h(155,157.3,159)+.91f*d.h(161,163.6,165.53),.91f);
    focus(d.beta.face,.84f,.74f,.46f*d.h(146,147.71,148.9)+.77f*d.h(149,151.09,152.81)+.76f*d.h(156.6,158.8,159.97)+.95f*d.h(161,163.4,165.51),.91f);
    d.a.face.blink=d.h(151.42,151.69,152.5);d.a.face.wide=.49f*d.h(153.69,154.26,155.6);
    d.beta.face.squint=waveBack*.53f;d.beta.face.blink=.87f*d.h(147.22,147.53,148.31);
    if(b>=165.5){
        float w=d.s(165.5,166.69);
        for(auto* p:{&d.a,&d.beta}){
            bool ice=p->ice;
            p->flow=lerp(p->flow,V{.26f,1.83f,-.38f},w);
            Expression& e=p->face;
            e.blink=w*d.s(ice?171.68f:173.78f,ice?170.91f:173.07f);
            e.anger=1-.79f*w;
            e.flare=.07f+.56f*d.s(ice?171.8f:173.6f,177);
            e.mouth=.398f*w*d.s(176.4,174.6);
            e.teeth*=1-w;e.stress=lerp(e.stress,.24f,w);
        }
        d.beta.face.smile=.61f*d.h(171.49,172.79,174.31);
        d.a.face.wide=.91f*d.h(173.24,173.96,175.51);
        d.a.face.gy=.32f*d.s(173.51,176.63);
    }
    if(b>=167.5)d.realm=DEEP;
}
inline void tidesNotes(){
    track.add(145,THRUM,1,1.16,LHAND);
    track.add(145.5,STEP,1,1.02,LROOT);
    track.add(146,CAST,-1,.731,RHAND);track.add(146.5,SURF,-1,.71,RROOT);
    track.add(147,CRACK,1,1.23,FIXED,sealPoint(147),X);
    for(int j=0;j<4;j++)track.add(149.5f+.5f*j,HIT,1,j==3?.916f:.527f,j%2?LHAND:LBACK);
    track.add(151.5,SURF,-1,.84f,RHAND);
    track.add(153,TURN,1,.64,LCORE);track.add(153.65,STEP,1,1.12,LROOT);
    for(int i=0;i<6;i++)track.add(154+i,i%2?CHIME:STEP,i%2?-1:1,.51f+.05f*i,i%2?RHAND:LFOOT);
    track.add(160,THRUM,1,.81,LCORE);
    track.add(161,TURN,-1,1.09,RCORE);track.add(161.5,CAST,1,.79,LHAND);track.add(162,CAST,-1,.61,RHAND);
    track.add(162.5,AIR,0,.89,MEET);track.add(163,CRACK,0,1.39,MEET);
    track.add(165.5,THRUM,-1,1.19,MEET);
    track.add(166,SURF,-1,1.11,RROOT);track.add(166.5,DIVE,1,.91,LCORE);track.add(167,DIVE,-1,1.36,RCORE);
    track.add(168,TAIL,-1,.65,RROOT);track.add(171,CHIME,-1,.41,EYESR);
    track.add(173.5,CHIME,1,.35,EYESL);track.add(175,TURN,-1,.58,RROOT);
}
}
