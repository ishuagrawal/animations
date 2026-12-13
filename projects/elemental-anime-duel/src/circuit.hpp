#pragma once
#include "oath.hpp"
namespace Score {
constexpr float axle=341.f;
inline float raceTurn(float b){
    return curve(b,{{312.5f,slabAxis},{313.5f,193.f,13.f},{316.f,231.f,16.4f},{318.5f,271.f,16.f},
        {321.f,312.5f,18.4f},{322.17f,332.79f,13.1f},{323.6f,axle}});
}
inline float raceRadius(float b){
    return curve(b,{{312.5f,oathRadius},{313.66f,5.373f,-.334f},{316.3f,4.973f,-.11f},
                    {318.02f,5.384f,.189f},{320.5f,4.972f,-.35f},{321.96f,4.547f,-.31f},
                    {322.83f,3.741f,-1.49f},{324.f,1.911f,-1.632f},{324.72f,.865f,-1.481f},{325.f,.597f,-.041f}});
}
inline float raceBearing(float b,bool ice){
    float m=curve(b,{{312.5,0},{313.251,67,24},{314.477,81.5},{315.27,57},
        {316.378,77},{317.01,68},{318.067,78},{319.28,63},{320.11,71},
        {321.2,84},{322.1,65,-41},{323.211,7,-17},{324.14,0}});
    float swipe=ice?pulse(316.47,317.19,317.887,b)+pulse(318.53,319.13,319.793,b):
        pulse(314.41,315.19,315.88,b)+pulse(319.997,320.718,321.327,b);
    return m-31.816f*swipe;
}
inline V racePlace(float b,bool ice){
    float m=ss(312.5,313.594,b);
    float z=.041f+.079f*m-.052f*m*wave(b*.5f);
    z=lerp(z,.014f,ss(323.11f,325,b));
    float lift=ice?.408f*pulse(318.449f,319.17f,319.947f,b):.717f*pulse(319.876f,320.72f,321.667f,b);
    return V{(ice?1.f:-1.f)*raceRadius(b),lift,z*(ice?-1.f:1.f)};
}
inline Pose lockStrike(bool ice){
    Pose p=Move::punch(ice,-.274f);
    p.pelvis={.013f,.579f,-.076f};p.hips={19,-26,6};
    p.chest={37,-34,-7};p.head={9,1,-11};
    p.leg[1].goal={.172f,.091f,.465f};
    p.leg[0].goal={-.181f,.198f,-.698f};p.leg[0].angle.x=48;
    p.arm[0].reach={-.232f,.073f,-.381f};p.arm[0].charge=.783f;
    return p;
}
inline void circuit(Duo& d){
    using namespace Move;
    float b=d.b;
    d.turn=raceTurn(b);d.realm=RUIN;
    for(bool ice:{false,true}){
        Player& h=ice?d.beta:d.a;
        float sign=ice?-1.f:1.f;
        h.origin=racePlace(b,ice);
        h.angle.y-=raceBearing(b,ice);
        float q=b-(ice?.269f:0.f);
        float phase=(q-313)*.5f;
        float near=d.s(322.42f,324.24f);
        Pose jog=sprint(ice,phase,.353f+.501f*near,near*.94f);
        jog.head.y=25*sign;jog.head.z=ice?-7:3;
        jog.chest.z+=sign*8.5f;
        jog.arm[0].charge*=.57f;jog.arm[1].charge*=.737f;
        h.pose=blend(readiness(ice),jog,ss(312.5,313.192+(ice?.132:0.),b));
        auto upper=[&](Pose p,float strength,float support=1){
            Pose c=airborne(p,jog,support);
            h.pose=blend(h.pose,c,strength);
        };
        if(ice){
            Pose turn=guard(true,.511f);turn.head.x=-6;
            Pose wind=guard(true,-.499f).mirror();wind.chest={27,24,11};
            wind.head.x=3;wind.arm[0].grip=.11f;
            Pose gate=conjure(true,.17f);gate.chest.y=-54;
            gate.arm[1].reach={.089f,.147f,.467f};
            upper(turn,d.h(316.39,317,317.476));
            upper(wind,d.h(317.042,317.5,317.967));
            upper(gate,d.h(317.54,317.962,318.61));
            if(b>=318.12f&&b<=320.21f){
                Pose reach=hook(true,.879f).mirror();reach.arm[0].grip=.013f;
                reach.arm[0].reach={.197f,.11f,.514f};reach.arm[1].charge=.663f;
                reach.chest={32,62,-24};
                Pose throwHigh=push(true);throwHigh.arm[1].reach={-.25f,.316f,.539f};
                throwHigh.arm[0].reach={-.166f,-.191f,-.277f};
                throwHigh.chest={9,-57,7};
                Pose hover1=airborne(reach,chamber(true));
                Pose hover2=airborne(throwHigh,leap(true));
                h.pose=chain(b,{{318.12,h.pose},{318.48,spring(true)},{318.741,airborne(woundUp(true),fly(true))},
                      {319,hover1},{319.24,airborne(guard(true),tuck(true))},{319.5,hover2},{319.913,fold(true)},{320.21,jog}});
            }
            float snap=d.h(320.65,321.39,322.167);
            upper(rear(true),snap*.714f);
        }else{
            Pose cross=punch(false,.41f).mirror();cross.arm[0].reach={-.082f,.11f,.573f};cross.arm[0].grip=.173f;
            Pose whip=hook(false,.14f);whip.arm[1].grip=.144f;whip.arm[1].reach={-.218f,.093f,.472f};
            Pose swing=rear(false);swing.arm[0].charge=.73f;
            upper(swing,d.h(313.869,314.523,315.0));
            upper(cross,d.h(314.51,315,315.34));
            upper(whip,d.h(315.109,315.5,315.944));
            upper(guard(false),d.h(316.12,316.77,317.499)*.791f);
            upper(fold(false),d.h(317.32,318.69,319.627)*.376f);
            if(b>=319.53f&&b<=321.956f){
                Pose snap=airborne(guard(false,.31f),leap(false));
                snap.arm[1].reach={-.13f,.274f,.433f};
                Pose turn=airborne(rear(false),tuck(false));turn.head.x=14;
                Pose arch=airborne(guard(false).mirror(),fly(false));
                arch.arm[0].charge=.948f;arch.arm[0].reach={.363f,-.161f,.499f};
                h.pose=chain(b,{{319.53,h.pose},{319.876,spring(false)},{320.144,turn},{320.5,snap},
                    {320.764,airborne(conjure(false,.83f),chamber(false))},{321,arch},{321.34,tuck(false)},{321.667,fold(false)},{321.956,jog}});
                turnOver(h,{48*d.h(320.41,321.147,321.554),0,-39*d.h(319.98,320.57,321.232)});
            }
        }
        if(b>321.96f){
            Pose load=fold(ice);load.head.z=-19;
            load.arm[1].reach={.119f,-.399f,.217f};load.arm[1].charge=.713f;
            load.arm[0].charge=.813f;
            upper(load,d.h(321.99,322.448,322.907),.233f);
            Pose squeeze=woundUp(ice);squeeze.chest.x=41;squeeze.head={4,13,-13};
            squeeze.arm[1].charge=1;squeeze.arm[0].charge=.562f;
            upper(squeeze,d.h(323.28,324.397,324.869),.799f);
            h.pose=blend(h.pose,lockStrike(ice),d.s(324.45,324.874));
        }
        // A runner's boot is stationary relative to the hide during support,
        // even though the pair are moving on opposite curved trajectories.
        if(b>=312.751f&&b<324.317f){
            int index=int(floorf(q-313.f+.167f));
            int foot=index%2==0?1:0;
            float first=313+float(index)+(ice?.269f:0.f);
            float contact=band(-.15f,.039f,.419f,.657f,b-first);
            if(ice)contact*=1-d.w(318.137,318.497,319.968,320.33);
            else contact*=1-d.w(319.53,319.943,321.646,321.91);
            if(index>=0&&contact>.001f){
                V offset=basis((sign*90.f-raceBearing(first,ice))*DEG)(sign*(foot==1?-.124f:.124f),.091f,.337f);
                V anchor=basis((raceTurn(first)-d.turn)*DEG)(racePlace(first,ice)+offset);
                d.boot(ice,anchor,contact,foot);
            }
        }
        float active=ice?d.h(318.424,319.31,319.9):d.h(314.427,315.34,315.86);
        float guard=ice?d.h(316.62,317.19,318.03):d.h(320.01,320.67,321.51);
        focus(h.face,.823f+.11f*near,.58f+.26f*active,.071f+.44f*active+.43f*guard+.734f*d.s(324.246,324.92),.557f+.386f*near);
        h.face.wide=.41f*guard;
        h.face.smile=.551f*d.w(312.56,313.477,313.99,315.3)+.46f*d.h(317.379,318.069,318.91);
        h.face.blink=.684f*d.h(316.211,316.478,316.69)+.881f*d.h(322.06,322.417,322.79);
        h.flow={.29f*sign,.192f,-1.1f-.917f*near};
        h.pose.wind+=.247f*near;
    }
    d.trackEyes=.587f;
    d.meet({.0f,1.037f,.189f},d.s(324.537,324.948),1,1,.066f+.071f*d.h(324.518,324.751,324.972));
    d.boot(false,{-.181f,.091f,.318f},d.s(324.59,325));
    d.boot(true,{.113f,.091f,.081f},d.s(324.55,324.97));
}
inline void circuitNotes(){
    for(bool ice:{false,true}){
        for(int i=0;i<11;i++){
            float b=313+i+(ice?.269f:0);
            if(ice?(b>318.5f&&b<319.93f):(b>319.6f&&b<321.68f))continue;
            track.add(b,STEP,ice?-1:1,i==0?.579f:i<8?.414f:.644f,ice?(i%2?RHEEL:RFOOT):(i%2?LHEEL:LFOOT));
        }
    }
    track.add(312.5,TURN,1,.658f,LCORE);
    track.add(314.501,AIR,1,.441f,LBACK);
    track.add(315,CAST,1,.721f,LBACK);track.add(315.5,CAST,1,.736f,LHAND);
    track.add(317,HIT,-1,.581f,RHAND);track.add(317.5,HIT,-1,.643f,RBACK);
    track.add(318,AIR,-1,.613f,RHAND);track.add(318.516,TURN,-1,.621f,RBACK);
    track.add(319,CAST,-1,.827f,RBACK);track.add(319.5,CAST,-1,.931f,RHAND);
    track.add(319.96,STEP,-1,.845f,RFOOT);
    track.add(320,TURN,1,.611f,LHAND);track.add(320.5,HIT,1,.728f,LHAND);
    track.add(321,HIT,1,.814f,LBACK);track.add(321.667,STEP,1,.694f,LFOOT);
    track.add(322.457,TURN,-1,.753f,RHAND);
    track.add(323,THRUM,1,.719f,LHAND);track.add(323.5,THRUM,-1,.721f,RHAND);
    track.add(324,AIR,1,.712f,LHAND);track.add(324.5,AIR,-1,.919f,RHAND);
    track.add(325,CRACK,0,1.339f,MEET,{},Y);
}
inline void curvedFlights(){
    auto send=[](int side,float b,float e,Point from,Point to,float height,float skew,float force){
        Ax turn=basis(raceTurn((b+e)*.5f)*DEG);
        V offset=Y*height+turn.z*skew;
        flights.push_back({b,e,from,to,{},{},offset,turn.x*(.66f*side)+Y*.91f,side,force,int(flights.size())+731});
    };
    send(1,315,317,LBACK,RHAND,.57f,1.84f,.629f);
    send(1,315.5,317.5,LHAND,RBACK,.391f,-1.117f,.658f);
    send(-1,319,320.5,RBACK,LHAND,.786f,.87f,.791f);
    send(-1,319.5,321,RHAND,LBACK,-.893f,-.826f,.863f);
}
}
