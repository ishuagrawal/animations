#pragma once
#include "tides.hpp"
namespace Score {
// Cubic Hermite rails. Each derivative is in metres per musical count.
// The figures, trailing wakes and moving camera can query the same path.
struct Bend { float at;V p,tangent; };
using Route=std::initializer_list<Bend>;
inline V rail(float b,Route path){
    auto p=path.begin();
    if(b<=p->at)return p->p;
    for(auto q=p+1;q!=path.end();p=q++){
        if(b>q->at)continue;
        float span=q->at-p->at;
        return herm(p->p,q->p,p->tangent*span,q->tangent*span,sat((b-p->at)/span));
    }
    return p->p;
}
constexpr V nave{-3,0,-38};
inline V galePath(float b){
    return rail(b,{
        {177,{1.617f,-2.108f,-1.203f},{0,.071f,0}},
        {178,{1.91f,-2.84f,.016f},{-.71f,-.91f,2.42f}},
        {179,{-.135f,-3.16f,2.68f},{-2.89f,.35f,1.82f}},
        {180.5,{-4.49f,-2.04f,2.13f},{-1.89f,.58f,-2.21f}},
        {181.5,{-5.04f,-1.67f,-.58f},{.67f,-.18f,-2.33f}},
        {183,{-3.25f,-2.71f,-4.07f},{1.11f,-.77f,-2.08f}},
        {184.49,{-1.88f,-3.32f,-7.99f},{-.04f,.36f,-3.36f}},
        {186.06,{-3.93f,-3.66f,-13.35f},{-.72f,-.833f,-3.62f}},
        {187,{-3.704f,-4.21f,-16.89f},{.94f,.732f,-3.89f}},
        {188.5,{-2.27f,-3.929f,-23.58f},{1.33f,-.776f,-4.52f}},
        {189.5,{-1.81f,-3.86f,-27.93f},{.134f,1.03f,-3.57f}},
        {191,{-.41f,-1.35f,-31.27f},{.91f,1.22f,-2.253f}},
        {193,{1.08f,.33f,-35.08f},{.21f,.16f,-1.06f}},
        {195,{.57f,-.08f,-36.24f},{-.44f,-.3f,-.97f}},
        {197,{.93f,-1.5f,-38.63f},{.53f,-.84f,-.83f}},
        {198.53,{1.34f,-2.543f,-39.21f},{-.37f,-.224f,.35f}},
        {200.53,{-1.618f,-2.804f,-38.117f},{-1.62f,.153f,.355f}},
        {201,nave+V{.68f,-2.67f,0},{-.46f,.17f,0}}});
}
inline V flarePath(float b){
    return rail(b,{
        {177,{-1.799f,-3.59f,1.181f},{}},
        {178.01,{-1.32f,-3.31f,1.35f},{.89f,.71f,.52f}},
        {179,{-1.03f,-2.517f,1.79f},{-.53f,.91f,.56f}},
        {180.37,{-1.95f,-1.47f,3.69f},{-1.62f,-.239f,.578f}},
        {182,{-4.64f,-2.207f,1.37f},{-.873f,-.374f,-3.119f}},
        {183,{-4.63f,-3.476f,-1.35f},{1.13f,-.74f,-2.23f}},
        {184.79,{-2.64f,-3.792f,-4.09f},{.89f,.26f,-1.14f}},
        {186,{-2.31f,-2.916f,-6.29f},{.17f,.426f,-2.85f}},
        {187.79,{-3.433f,-3.53f,-12.98f},{-.915f,-.654f,-3.91f}},
        {189,{-3.71f,-4.117f,-17.89f},{.63f,.162f,-4.38f}},
        {190.5,{-2.337f,-4.16f,-24.38f},{.71f,.25f,-3.66f}},
        {192,{-3.365f,-3.87f,-28.16f},{-.646f,1.055f,-2.11f}},
        {193,{-4.13f,-2.391f,-30.217f},{-.77f,.58f,-1.89f}},
        {194.57,{-5.77f,-2.947f,-32.825f},{-.44f,.47f,-1.52f}},
        {195,{-5.883f,-2.307f,-33.41f},{-.39f,.971f,-1.51f}},
        {196.15,{-6.733f,-1.99f,-35.13f},{-.36f,-.337f,-1.67f}},
        {197,{-6.82f,-2.65f,-36.72f},{-.067f,-.98f,-1.52f}},
        {198.41,{-6.473f,-3.754f,-38.81f},{.88f,-.031f,-.793f}},
        {200.5,{-4.463f,-2.791f,-38.315f},{1.61f,.337f,.738f}},
        {201,nave+V{-.713f,-2.67f,0},{.44f,.11f,0}}});
}
inline V shoalPath(bool ice,float b){return ice?galePath(b):flarePath(b);}
inline V heading(bool ice,float b){return unit(shoalPath(ice,b+.037f)-shoalPath(ice,b-.037f),-Z);}
inline Pose jet(bool ice,float b,float speed=1){
    Pose p=Move::dive(ice);
    float v=wave(.427f*b),h=wave(.174f*b);
    p.pelvis.y=.84f;
    p.chest={71+6*v,-19+7*h,4*v};p.hips={68+9*v,-6+11*v,18*h};p.head={12-6*v,3,6*v};
    for(int i=0;i<2;i++){
        float s=2*i-1,flap=wave(speed*.37f*b+i*.43f);
        p.leg[i]={{.164f*s+.04f*flap,.571f+.24f*flap,-.739f+.091f*flap},{71-19*flap,s*13,0},{.43f*s,-.911f,1}};
        p.arm[i]={{.193f*s,-.047f+.094f*flap,-.47f},{.69f*s,-.81f,-.51f},ice?.19f:.87f,16,0,.403f};
    }
    p.wind=1.27f;return p;
}
inline Pose carve(bool ice,float s){
    Pose p=jet(ice,4);
    p.chest={47,-48*s,-18*s};p.hips={57,-36*s,-16*s};p.head={11,-12*s,-13*s};
    p.arm[1]={{.384f,.126f,.372f},{.872f,.173f,-.783f},.19f,-68,24,.821f};
    p.arm[0]={{-.363f,.31f,-.289f},{-.62f,.51f,-.45f},.21f,-3,11,.71f};
    if(s<0)p=p.mirror();
    p.leg[1].goal.y=.39f;p.leg[1].goal.z=-.16f;
    p.leg[1].pole={.57f,-.49f,1};return p;
}
inline Pose collide(bool ice){
    Pose p=Move::airborne(Move::punch(ice,.43f),Move::dive(ice));
    p.chest={32,-43,14};p.hips={31,-19,8};p.head={2,3,-6};p.arm[1].grip=.97f;
    p.leg[1].goal={.21f,.541f,.115f};p.leg[1].pole={.326f,.48f,1};return p;
}
inline void chase(Duo& d){
    using namespace Move;
    float b=d.b;
    d.realm=DEEP;
    d.pivot=nave;
    d.a.origin=flarePath(b)-nave;
    d.beta.origin=galePath(b)-nave;
    float rise=d.h(177,179.49,181.83);
    float pass=d.h(178.91,179.84,181.73);
    Pose dash=dive(false);dash.arm[1].reach={.219f,-.216f,.46f};
    Pose split=moonsault(false);split.leg[1]=kick(false,.632f).leg[1];split.arm[1].reach={.32f,.29f,-.018f};
    Pose toss=airborne(openHand(hook(false)),fly(false));
    Pose throwL=airborne(openHand(punch(false,.61f)),fly(false));throwL.head.x=-4;throwL.arm[1].reach={.19f,.24f,.584f};
    Pose signal=airborne(conjure(true,.63f),leap(true));signal.arm[0].charge=.29f;
    Pose high=airborne(openHand(punch(true,.7f)),hover(true,b));high.arm[1].reach.y=.251f;
    Pose charge=airborne(woundUp(false),jet(false,b));
    Pose power=airborne(woundUp(true),jet(true,b));
    d.poses(chain(b,{{177,reaching(false)},{177.75,swimming(false,.48f)},{178.79,reaching(false)},
        {179.21,wide(false)},{179.71,split},{180.6,tuck(false)},{181.29,jet(false,b)},
        {182.27,swimming(false,b*.52f)},{183.62,carve(false,1)},{184.64,airborne(guard(false),fly(false))},
        {185.47,dash},{186.37,jet(false,b)},{188.95,jet(false,b)},
        {189.87,carve(false,-1)},{191.03,dive(false)},{192.31,fly(false)},{192.68,airborne(rear(false),fly(false))},
        {193,throwL},{193.39,toss},{194.52,carve(false,1)},{195,throwL.mirror()},
        {195.63,airborne(swapGuard(false,.81f),dive(false))},{196.44,tuck(false)},
        {197,openHand(kick(false,.711f))},{197.58,hipTurn(false)},{198.4,tuck(false)},
        {199,carve(false,-1)},{200,jet(false,b)},{200.5,charge},{201,collide(false)}}),
        chain(b,{{177,hover(true,b)},{177.57,fly(true)},{178.46,carve(true,-1)},{179.49,jet(true,b)},
        {180.64,swimming(true,b*.54f)},{181.31,dive(true)},{182.87,carve(true,1)},{184.71,swimming(true,b*.37f)},
        {185.41,dive(true)},{186.19,jet(true,b)},{187.19,jet(true,b)},{188.52,carve(true,1)},
        {189.29,tuck(true)},{190.39,signal},{191,high},{191.59,airborne(scythe(true),dive(true)).mirror()},
        {192.4,signal},{193,high},{193.89,wide(true)},{195.29,moonsault(true)},{196.75,hover(true,b)},
        {197.77,carve(true,-1)},{198.47,hipTurn(true)},{199.46,jet(true,b)},{200.5,power},{201,collide(true)}}));
    d.a.angle.y=curve(b,{{177,112},{177.93,62,-69},{179,9,-44},{180.57,-88,-63},{182,-166,-17},{184,-211},
        {185.64,-179,17},{187.25,-166},{189.52,-193},{191.05,-175},{192.42,-217,-21},{193.71,-224,14},{194.56,-202},
        {195.27,-277,-127},{196.53,-567,-216},{197.14,-619,-32},{198.51,-599},{199.72,-641},{201,-630}});
    d.beta.angle.y=curve(b,{{177,-68},{177.74,-8},{179.05,-59,-47},{180.47,-146,-54},{182,-205},{184.1,-197,16},
        {185.95,-160},{187.76,-197},{188.77,-189,53},{190.62,-32,24},{191.66,-24},{193.2,-48},{195.1,-68},
        {197.52,-85},{198.56,-107},{199.66,-67},{201,-90}});
    float tilt=d.h(189.52,190.27,191.74);
    turnOver(d.a,{-360*d.s(178.96,181.24)+11*d.h(181.8,183,184.5)-21*d.h(190.57,192,193.7),
        0,-35*rise+19*pass-36*d.h(181.8,184,185.87)+28*d.h(185.9,187.47,189.1)-360*d.s(188.8,191.37)+32*d.h(193.28,194.31,195.4)});
    turnOver(d.beta,{29*d.h(177.01,177.91,178.54)-23*d.h(178.46,180.2,181.51)+13*d.h(181.63,183.27,184.93)
                        -360*d.s(188.37,190.79)+16*tilt,
        0,61*d.h(177.49,179.79,182.56)-51*d.h(182.27,183.81,185.48)+39*d.h(185.38,186.64,188.3)-26*tilt+360*d.s(193.44,196.69)});
    for(Player* p:{&d.a,&d.beta}){
        bool ice=p->ice;
        float q=d.w(ice?177.24f:179.61f,ice?178.91f:181.21f,ice?188.61f:191.43f,ice?190.19f:192.73f);
        V forward=heading(ice,b);
        V near=(ice?d.a:d.beta).origin+Y*1.214f;
        V at=p->origin+Y*1.32f+forward*3.1f;
        p->lookAt={lerp(near,at,q),.64f-.25f*q};
        V current=euler(p->angle).inv(-forward*1.314f+Y*.38f);
        p->flow=lerp(V{.26f,1.83f,-.38f},lerp(V{.16f,.39f,-1.177f},current,q),d.s(177,178.41));
        float fury=d.s(191,200);
        focus(p->face,(ice?.278f:.523f)*(1-fury)+.94f*fury,.216f+.51f*fury,.13f+.27f*fury+.33f*d.h(200.31,201,201.83),.47f+.38f*fury);
    }
    d.a.face.wide=d.h(178.17,179.12,180.78)+d.h(191.57,192.35,192.9);
    d.a.face.mouth+=.34f*rise;
    d.a.pose.head.x+=6*d.h(184.64,185.12,185.78);
    d.a.face.blink=d.h(179.48,179.77,180.37)+d.h(194.71,195.13,195.33);
    d.a.face.squint=.53f*d.w(184.66,185.12,189.68,191.33);
    d.beta.face.smile=d.h(177.06,178.36,181.38)+.79f*d.w(187.71,190.26,191.81,193.88);
    d.beta.face.blink=.95f*d.h(188.91,189.17,189.83);
    d.meet({0,-1.426f,.104f},d.s(200.736,200.832),1,1,.052f);
}
inline void shoalNotes(){
    track.add(177,TAIL,-1,.81,RCORE);
    track.add(178,DIVE,-1,.61,RFOOT);track.add(179,TURN,-1,.68,RCORE);
    track.add(179.5,AIR,1,.51,LFOOT);
    track.add(181,TURN,1,.91,LCORE);track.add(183,TAIL,-1,.427f,RCORE);
    track.add(185,THRUM,1,.83,LCORE);
    track.add(186,SURF,-1,.51,RCORE);track.add(187,SURF,1,.58,LCORE);
    track.add(188.5,TURN,-1,.81f,RCORE);track.add(189,TAIL,1,.711f,LCORE);
    track.add(191,CAST,-1,.56,RHAND);track.add(191.5,CAST,-1,.61,RBACK);
    track.add(193,HIT,1,.739f,LHAND);
    track.add(193,CAST,-1,.67f,RHAND);
    track.add(195,HIT,1,.814f,LBACK);
    track.add(197,BREAK,1,.941f,LFOOT);
    track.add(198,TURN,1,.59f,LCORE);track.add(198.5,TURN,-1,.67f,RCORE);
    track.add(199,THRUM,0,.82f,MEET);track.add(200.5,AIR,1,.83,LHAND);
    track.add(201,CRACK,0,1.23f,MEET);
}
}
