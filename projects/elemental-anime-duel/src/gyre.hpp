#pragma once
#include "clockwork.hpp"
namespace Score {
// The two orbits share one angular track. The delay of each wake is
// measured in beats, so the turns follow the accelerando in the score.
struct Nautilus {
    float b,r,y,tilt,turn;
    explicit Nautilus(float count){
        b=count;
        r=curve(b,{{222.5,1.31f,1.17f},{223.47,2.78f,1.13f},{224.61,3.641f,.25f},{225.5,3.79f},{227.71,3.09f},
            {229.34,3.47f},{230.71,3.12f},{231.39,3.314f},{232.41,1.971f,-1.355f},{233,.694f,-.33f},
            {233.41,.841f},{233.64,.813f},{234,.679f},{234.5,.692f},{235,1.12f,.713f}});
        y=curve(b,{{222.5,-1.317f},{223.71,-1.096f},{224.8,-2.267f,-.71f},{226,-2.881f},
            {227.97,-1.162f,.41f},{229.24,-.93f},{230.67,-2.441f,-.91f},{231.26,-2.61f},
            {232.02,-2.084f,1.39f},{233,.124f,3.19f},{234,3.788f,4.696f},{235,10.f,7.019f}});
        tilt=curve(b,{{222.5,0},{223.63,.439f},{225.12,-.72f},{226.41,.19f,.71f},{227.72,1.141f},
                 {229,.32f},{230.28,-.317f},{231.67,-.733f},{232.8,-.044f},{233,0},{235,0}});
        turn=curve(b,{{222.5,491,73},{223.71,543,22},{224.5,562,33},{226,673,103},{228.5,956,111},
              {229.66,1040,36},{231.11,1080,24},{232.31,1143,51},{233,1164,27},{234,1221,73},{235,1260,14}});
    }
    V local(int side)const{return {-side*r,y+tilt*side,0};}
    V pos(int side)const{return nave+basis(turn*DEG)(local(side));}
};
inline Pose releasePower(bool ice,float b){
    Pose p=Move::leap(ice);
    p.chest={-31,-11,-14};p.hips={-12,-17,3};p.head={-39,7,-14};
    p.arm[0]={{-.32f,.461f,.28f},{-.38f,.061f,-.71f},.09f,-26,6,.78f};
    p.arm[1]={{.21f,.574f,.31f},{.58f,-.07f,.31f},.09f,-71,19,.91f};
    p.leg[1].goal={.146f,.248f,.047f};p.leg[0].goal={-.171f,.124f,-.352f};p.wind=1.21f;
    return p;
}
inline void gyre(Duo& d){
    using namespace Move;
    float b=d.b;
    d.realm=DEEP;
    Nautilus f(b);d.pivot=nave;d.turn=f.turn;
    d.a.origin=f.local(1);d.beta.origin=f.local(-1);
    float sweep=d.w(223.51,225.11,230.79,232.86);
    float speed=d.w(224.41,226.09,228.29,230.59);
    float fire=d.h(228.76,230.3,231.53);
    float risingUp=d.s(231.1,232.88);
    float q=(b-224)*.44f;
    for(Player* p:{&d.a,&d.beta}){
        bool ice=p->ice;
        int s=ice?-1:1;
        float a=s*wave(q+.31f);
        float st=ice?.139f:0.f;
        Pose ready=conjure(ice,.39f);
        ready=airborne(ready,hover(ice,b));
        ready.arm[0].reach={-.383f,.173f,.232f};
        ready.head.x=13;
        Pose launch=airborne(scythe(ice),dive(ice));
        launch.head.x=7;launch.arm[0].reach={-.336f,.117f,-.183f};
        Pose reach=airborne(push(ice),jet(ice,b));
        reach.chest={48,-17,-11};reach.hips.x=61;
        Pose trail=jet(ice,b,1.32f);
        trail.arm[ice?1:0].reach.y+=.184f*a;
        Pose flight=carve(ice,s);
        Pose boil=airborne(guard(ice,.47f),leap(ice));
        boil.chest.x=27;boil.head.x=4;
        Pose crush=airborne(punch(ice,.14f),leap(ice));
        crush.head.x=-14;
        Pose part=airborne(guard(ice,.44f),fly(ice));
        Pose slash=airborne(scythe(ice),leap(ice));slash.head.x=-12;
        Pose pose=chain(b,{{222.5,wide(ice)},{223.26f+st,ready},{223.87f+st,launch},{224.52f+st,dive(ice)},
            {225.34f+st,trail},{226.19f+st,flight},{227.11f+st,trail},{228.46f+st,reach},{229.51f+st,flight},
            {230.51f+st,boil},{231.23f+st,tuck(ice)},{231.91f+st,trail},{232.58f,rising(ice)},
            {233,crush},{233.48,part},{234,slash.mirror()},{234.5,airborne(push(ice),leap(ice))},{235,releasePower(ice,b)}});
        p->pose=pose;
        float expose=d.w(228.59,228.87,230.96,231.53);
        for(auto& hand:p->pose.arm){
            hand.reach.y-=expose*.221f;hand.charge*=1-.783f*expose;
        }
        p->angle.y-=90*sweep+14*s*a*speed;
        // Bank into the paired spiral, then point straight up on the glissando.
        turnOver(*p,{s*(-13.f*a)*speed+12*d.h(223.64,224.27,225.07)-38*d.h(231.61,231.98,232.84),
                    0,s*(47.f+19*a)*speed+360.f*s*d.s(225.61f+st,227.61f+st)-21*s*d.h(230.71,231.97,233)});
        V aim=(ice?d.a:d.beta).origin+Y*1.34f;
        V lead=f.local(s)+V{0,1.26f,3.7f*s};
        p->lookAt={lerp(aim,lead,.98f*sweep),.68f};
        p->flow={.257f+.51f*a*speed,.417f-2.13f*risingUp,-1.16f-.63f*speed};
        focus(p->face,.86f-.28f*d.h(222.5,223.51,224.91)+.117f*speed,.77f,
            .247f+.47f*d.h(223.19,224,225.64)+.368f*d.h(226.53,227.5,228.44)+.19f*fire+.66f*d.h(231.51,233.5,235.46),.56f+.418f*speed);
        p->face.blink=d.h(224.01f+st,224.26f+st,224.67f+st)+d.h(228.76f+5*st,228.99f+5*st,229.45f+5*st);
        p->face.squint=.58f*speed;
        p->face.wide=.73f*d.h(229+5*st,229.48f+5*st,230.61f+5*st);
        p->face.smile=ice?.53f*d.h(229.86,230.46,231.51):.24f*d.h(229.41,229.77,230.11);
    }
    d.meet({0,f.y+1.38f,.146f},d.w(232.59,232.884,233.151,233.46),1,1,.061f);
    float withdraw=d.w(234.07,234.265,234.644,234.816);
    for(Player* p:{&d.a,&d.beta}){
        auto& arm=p->pose.arm[0];
        arm.reach=lerp(arm.reach,V{-.217f,.167f,-.187f},withdraw);
        arm.pole.z-=.384f*withdraw;
    }
    d.meet({0,f.y+1.14f,-.213f},d.h(233.67,234,234.31),0,0,.055f);
    d.meet({0,f.y+1.47f,.16f},d.w(234.27,234.429,234.553,234.83),1,1,.073f);
}
inline void gyreNotes(){
    track.add(223,RING,-1,.763f,RHAND);track.add(224,CAST,1,.74f,LHAND);
    track.add(225,CAST,-1,.71f,RHAND);track.add(226,TURN,1,.84f,LCORE);
    track.add(227,TURN,-1,.81f,RCORE);track.add(228,TAIL,1,.61f,LCORE);
    track.add(229,CHIME,1,.57f,EYESL);track.add(230,CHIME,-1,.61f,EYESR);
    track.add(231,THRUM,0,1.07f,MEET);
    track.add(232,TAIL,0,1.03f,MEET);track.add(233,HIT,0,.766f,MEET);
    track.add(233.5,TURN,1,.581f,LCORE);track.add(234,HIT,-1,.684f,RBACK);
    track.add(234.5,HIT,1,.781f,MEET);
}
}
