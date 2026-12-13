#pragma once
#include "keystone.hpp"

namespace Score {
inline V groundPrint(){return {-1.107f,.064f,.437f};}
inline Frame whirlFloor(float b){
    float a=curve(b,{{435,0},{435.361,-13},{435.868,23,131},{436.523,153,247},
                    {437.17,289,143},{437.713,344,74},{438.063,361,16},{438.73,360}});
    return calendar(b).offset({},basis(rad(a)));
}
inline void togetherOn(Duo& d,Frame f,V p,float k,int left,int right,float gap=.058f){
    if(k<.0001f)return;
    d.strike(false,f.at(p-X*gap),k,left);d.strike(true,f.at(p+X*gap),k,right);
}
inline Pose justCaught(bool ice){
    Pose p=Move::guard(ice);
    p.pelvis.y=ice?.511f:.441f;
    p.chest=ice?V{-11,-31,-19}:V{31,43,-33};
    if(ice)p.head={-31,11,7};
    return p;
}
inline Pose catchArm(bool ice){
    Pose p=Move::guard(ice);
    p.pelvis={.019f,.717f,-.061f};p.chest={19,-19,11};p.hips={6,-31,7};
    p.arm[1]={{.02f,-.016f,.476f},{.671f,-.91f,-.24f},.924f,-11,0,.473f};
    p.arm[0]={{-.071f,.117f,.253f},{-.79f,-.67f,-.6f},.163f,-31,11,.413f};
    p.leg[1].goal={.157f,.091f,.313f};
    p.leg[0].goal={-.168f,.114f,-.413f};
    p.head={-6,11,6};p.wind=.74f;return p;
}
inline Pose crackedStone(bool ice){
    Pose p=ice?Move::skid(true):kneesBent(false);
    p.pelvis.y=ice?.461f:.362f;
    if(!ice){
        p.pelvis.z=.021f;
        p.arm[1].bend=0;p.arm[1].grip=.923f;p.arm[1].charge=1;
        p.arm[0].reach={-.32f,.213f,-.33f};p.chest={53,-19,-17};
        p.leg[0].goal={-.14f,.179f,-.491f};
    }else{
        p.chest={39,16,-7};p.head={4,-13,7};
        p.arm[0].reach={-.133f,-.337f,.391f};
        p.arm[1].reach={.371f,.217f,-.214f};p.arm[1].grip=.06f;
    }
    return p;
}
inline void heelsTurn(Duo& d,bool ice,Frame f,const V at){
    float b=d.b;Player& a=ice?d.beta:d.a;
    float s=ice?-1:1;
    // The recoil lifts one heel, then the foot nearest the ice returns
    // first. The back foot catches the weight just in time for the trill.
    float slide=d.s(431.366,431.97),step=d.s(432.05,432.704);
    float rear=d.s(432.341,432.996);
    float advance=d.s(434.173,434.827);
    if(b<=435.876f){
        V front=lerp(V{ice?.548f:-.464f,0,ice?.221f:.22f},V{-s*.86f,0,.279f},slide);
        front=lerp(front,V{-s*.262f,0,.176f},step);
        front=lerp(front,V{ice?.0f:-.284f,0,ice?.0f:.211f},advance);
        front.y=.107f*arc(slide)+.197f*arc(step)+.148f*arc(advance);
        V back={ice?1.494f:-1.499f,0,ice?-.127f:-.199f};
        back.x-=s*.159f*arc(slide);
        back=lerp(back,V{-s*1.114f,0,-.231f},rear);back.y=.183f*arc(rear);
        float lift=d.s(435.151,435.661);
        soleAt(a,f,0,back,lerp(ice?-29.f:-17.f,-27.f,rear),18*(1-slide)+11*step+23*lift,1-lift);
        if(!ice||b<434.87f)
            soleAt(a,f,1,front,ice?13:9,11*arc(step),ice?1:d.s(435.76,435.187));
    }
    if(ice&&b>=434.87f){
        float extend=d.s(437.061,438.121),step=d.s(438.34,439.013);
        float pivot=d.s(435.13,435.671);
        V planted=f.at(.0f,0,.0f);
        V lead=lerp(planted,calendar(b).at(.217f,.113f*arc(step),.067f),step);
        a.ankles[1]={lead+Y*.091f,1};a.pose.leg[1].goal.y=.091f;
        a.pose.leg[1].angle={0,12+28*pivot-31*extend,0};
        if(b>=435.562f){
            float opening=d.s(435.561,435.817);
            V back=lerp(V{1.057f,.137f,-.183f},V{.876f,.413f,-.437f},d.s(435.67,436.72));
            back=lerp(back,V{1.078f,.0f,-.219f},extend);
            float tap=d.h(436.3,436.579,436.91);
            back.y*=1-tap;
            soleAt(a,f,0,back,-31,24+41*arc(extend)-24*extend,opening);
        }
    }
    if(!ice&&b>=438.234f){
        float rear=d.s(438.444,438.971);
        soleAt(a,f,1,{-1.031f,.0f,.284f},11,0,d.s(438.246,438.783));
        soleAt(a,f,0,{-1.981f,.0f,-.074f},-24,29,rear);
    }
}
inline void turningPlayer(Duo& d,bool ice,Frame f){
    using namespace Move;
    float b=d.b;auto& a=ice?d.beta:d.a;
    float s=ice?-1.f:1.f;
    Pose knocked=stagger(ice);
    knocked.pelvis.y=.613f;knocked.arm[1].grip=.19f;knocked.head.x=-23;
    Pose ready=rear(ice);ready.arm[0].reach.z=-.376f;ready.pelvis.y=.591f;
    Pose springUp=fold(ice);springUp.arm[1].reach.y=.171f;springUp.chest={31,31,-17};
    Pose cross=swapGuard(ice,-.317f);cross.arm[0].bend=0;cross.arm[0].grip=.113f;
    Pose block=guard(ice,.673f);block.arm[1].grip=.17f;block.arm[1].bend=0;
    block.chest={7,-11,-19};block.head={13,9,-11};
    Pose thrust=punch(ice,.41f);thrust.pelvis.z=.021f;thrust.arm[1].grip=.641f;
    Pose tilt=slip(ice,ice?1.f:-1.f);tilt.arm[1].charge=.79f;tilt.pelvis.y=.636f;
    Pose swing=hook(ice,-.27f);swing.chest={11,-44,28};swing.pelvis.y=.633f;
    Pose cut=pairBlow(ice);cut.arm[0].charge=.941f;
    Pose blade=touchdown(ice);blade.chest={17,27,-19};blade.arm[0].reach={-.157f,.178f,.39f};
    Pose grip=catchArm(ice);
    Pose floor=crackedStone(ice);
    if(ice){
        Pose load=grip;load.chest={36,17,16};load.head={16,-14,14};
        load.arm[0].reach={-.31f,.106f,-.327f};load.pelvis.y=.496f;
        Pose sweep=surf(true,.187f);sweep.pelvis.y=.571f;sweep.arm[1].grip=.93f;sweep.arm[1].bend=0;
        Pose spin=grip;spin.chest={-13,-36,13};spin.pelvis.y=.739f;
        spin.arm[0].reach={-.474f,-.016f,-.319f};
        Pose throwOut=scythe(true,-1);throwOut.arm[1].grip=.03f;throwOut.arm[1].bend=0;
        throwOut.chest={39,-71,-16};throwOut.pelvis.y=.519f;
        Pose open=wide(true);open.pelvis.y=.761f;open.head={-16,27,-21};
        a.pose=chain(b,{{431.36,justCaught(true)},{431.814,knocked},{432.19,ready},
               {432.566,fold(true)},{432.801,tilt},{433,block},{433.263,blade},
               {433.501,cut},{433.731,ready},{434.009,thrust},{434.261,cross},
               {434.516,tilt},{434.771,blade},{435,grip},{435.369,load},{435.743,sweep},
               {436.29,spin},{436.663,load},{437.014,spin},{437.449,throwOut},{437.859,open},
               {438.317,skid(true).mirror()},{438.751,blade},{439.076,floor}});
    }else{
        Pose lean=airborne(guard(false),leap(false));lean.pelvis.y=.79f;
        lean.chest={17,-17,-9};lean.arm[1].grip=.351f;
        lean.arm[0].reach={-.419f,-.071f,-.279f};
        Pose sail=airborne(lean,fly(false));sail.chest={27,-19,27};
        sail.leg[1].goal={.191f,.51f,-.496f};sail.leg[1].charge=.87f;
        sail.arm[0].reach={-.141f,.374f,-.269f};sail.arm[0].grip=.081f;
        Pose crest=airborne(wide(false),leap(false));crest.pelvis.y=.743f;crest.head.x=21;
        crest.arm[1].bend=0;crest.arm[1].grip=.14f;
        Pose strike=airborne(woundUp(false),tuck(false));strike.arm[1].charge=1;
        Pose fall=airborne(floor,leap(false));fall.pelvis.y=.733f;fall.arm[1].reach={.154f,.067f,.117f};fall.chest={24,21,4};
        a.pose=chain(b,{{431.36,justCaught(false)},{431.731,knocked},{432.177,springUp},{432.567,rear(false)},
             {432.781,woundUp(false)},{432.997,thrust},{433.283,ready},{433.51,cross},
             {433.741,tilt},{434.006,block},{434.247,swing},{434.527,springUp},{434.722,woundUp(false)},
             {435,grip},{435.377,guard(false)},{435.749,lean},{436.181,sail},{436.673,crest},
             {437.009,sail},{437.476,flung(false)},{437.934,tuck(false)},{438.266,strike},
             {438.633,fall},{438.99,floor}});
    }
    if(b>=432.82f&&b<437.63f){
        float pin=band(432.82,432.97,437.39,437.63,b);
        for(auto& arm:a.pose.arm)arm.bend*=1-pin;
    }
    float edge=curve(b,{{431.36,ice?1.17f:1.02f},{431.949,ice?1.369f:1.31f},{432.517,1.017,-1.231},
            {432.997,.714},{433.317,.659},{433.781,.621},{434.027,.661},
            {434.39,.619},{434.637,ice?.759f:.826f},{435,.659},{435.439,ice?.491f:.633f},
            {435.96,ice?.419f:.791f},{436.447,ice?.357f:.967f},{437.121,ice?.393f:1.023f},
            {437.441,ice?.447f:1.043f},{438.21,ice?.537f:1.617f},{439,ice?.68f:1.489f}});
    float mid=curve(b,{{432.011,0},{433,.077},{433.54,-.076},{434,-.039},{434.494,.111},{435,0}});
    float depth=curve(b,{{431.36,-.076f},{431.673,.017},{432.157,.181},{432.543,-.034},
                 {433,.017},{433.486,-.047},{434.03,-.119},{434.644,.016},{435,-.043f},{435.82,.069},
                 {436.591,-.082},{437.214,.026},{437.734,.176},{438.41,.237},{439,.111}});
    float yaw=s*90+s*curve(b,{{431.36,0},{431.739,23},{432.251,-11},{432.671,17},{433,-11},
                    {433.529,21},{433.976,-9},{434.33,-23},{434.787,16},{435,0},{435.53,ice?26.f:-11.f},
                    {436.141,ice?-19.f:7.f},{436.57,ice?16.f:-21.f},{437.181,ice?-16.f:17.f},
                    {437.697,-41},{438.354,26},{439,0}});
    V at={mid-s*edge,0,depth*s};
    a.origin=f.at(at);a.parent=f;a.angle.y=yaw;
    if(!ice&&b>435.213f&&b<438.946f){
        float rise=d.s(435.213,435.813);
        float fall=d.s(438.957,438.369);
        float on=rise*fall;
        float tilt=curve(b,{{435.216,0},{435.817,19,31},{436.277,53},{436.724,41},{437.141,76,51},
               {437.56,151,263},{438.054,298,216},{438.535,368},{438.942,360}});
        float twist=curve(b,{{435.219,0},{435.761,26},{436.184,-14},{436.77,-51},
                          {437.276,13},{437.937,43},{438.459,-14},{438.653,0},{438.949,0}});
        float height=curve(b,{{435.24,.664},{435.77,1.113,1.12},
                 {436.384,1.641,.37},{436.837,1.576},{437.298,1.846,1.184},
                 {437.81,2.221},{438.361,1.489,-2.217},{438.94,.376,-1.83}});
        float outward=curve(b,{{437.214,.0},{437.646,-.396,-1.11},{438.034,-.686},{438.7,-.071},{438.91,0}});
        V goal=f.at(at.x+outward,height,at.z+.419f*d.h(437.113,437.978,438.814));
        Ax heading=a.stage().pitch(rad(tilt)).roll(rad(twist));
        V before=a.stage().at(mirrorX(a.pose.pelvis));
        freeBody(a,lerp(before,goal,on),heading);
    }
    heelsTurn(d,ice,f,at);
    float loud=d.h(431.427,431.719,432.164)+.541f*d.h(432.833,433.144,433.393)
             +.619f*d.h(433.759,434.034,434.269)+.817f*d.h(434.679,435.113,435.63);
    loud+=d.h(435.977,436.471,436.851)+d.h(436.857,437.361,437.914)+d.h(438.414,439.073,439.831);
    focus(a.face,.87f+.126f*d.h(434.439,435.94,437.66),.83f,.069f+.84f*loud,.91f);
    a.face.squint=.69f*d.h(431.435,432.23,432.711)+.519f*d.h(435.276,435.791,436.271);
    a.face.blink=d.h(431.688,431.917,432.136)+d.h(434.203,434.458,434.678)+d.h(437.467,437.891,438.211);
    a.face.wide=.67f*d.h(433.276,433.52,433.819)+.81f*d.h(437.021,437.457,438.019);
    V flow=f(.516f*wave(b*.481f),.421f+.781f*d.h(437.77,438.76,439.209),-1.47f*s*d.w(435.131,436.031,437.393,438.716));
    flow+=f.x*s*(1.493f*d.h(431.16,431.691,432.379)-1.371f*d.w(432.071,432.731,435.21,435.777));
    a.flow=a.stage().inv(flow);a.pose.wind+=.163f+.41f*d.w(435.21,436.23,437.31,438.79);
}
inline void trill(Duo& d){
    d.realm=CORONA;
    float b=d.b;
    Frame f=whirlFloor(b);
    turningPlayer(d,false,f);turningPlayer(d,true,f);
    togetherOn(d,f,{.139f,1.379f,.196f},d.h(432.763,433,433.291),1,1);
    togetherOn(d,f,{-.179f,1.171f,-.104f},d.h(433.23,433.5,433.824),0,0);
    togetherOn(d,f,{-.041f,1.297f,.147f},d.h(433.773,434,434.254),1,1);
    if(b>434.559f&&b<437.67f){
        V pin=rail(b,{{434.67,{.086,1.389,.27},{}},{435,{.019,1.17,.147},{-.16,-.63,-.1}},
               {435.443,{-.021,.949,.034},{-.076,.21,-.031}},
               {436.13,{-.157,1.28,.061},{-.06,.117,.34}},{436.643,{-.169,1.012,.169},{}},
               {437.144,{-.117,1.248,.227},{.24,.389,.11}},{437.487,{.047,1.121,.496},{.11,-.69,1.178}}});
        float k=d.w(434.721,434.971,437.239,437.618);
        V palm=f.at(pin-X*.047f);
        if(b>435.294f&&b<437.707f){
            float swing=d.w(435.294,435.664,437.206,437.577);
            // Carry the shoulder only as far as the extended arm needs.
            Rig raw;Player temp=d.a;temp.flip();raw.solve(temp);
            V aim=palm-raw.arms[0].a;
            d.a.origin+=unit(aim)*max(0.f,len(aim)-.687f)*swing;
        }
        togetherOn(d,f,pin,k,1,1,.047f);
    }
    d.strike(false,f.at(groundPrint()),d.w(438.759,438.999,439.43,439.61));
    V left=d.a.stage().at(mirrorX(d.a.pose.pelvis)+Y*.541f);
    V right=d.beta.stage().at(d.beta.pose.pelvis+Y*.541f);
    d.a.lookAt={lerp(right,f.at(groundPrint()),d.s(437.634,438.473)),.773f};
    d.beta.lookAt={left,.84f};
}
inline void trillNotes(){
    track.add(431.5,SURF,0,.811f,MEET);
    track.add(432,STEP,-1,.673f,RFOOT);
    track.add(432.5,TURN,1,.917f,LCORE);
    track.add(433,HIT,1,.661f,LHAND);
    track.add(433.25,AIR,-1,.567f,RBACK);
    track.add(433.5,HIT,-1,.597f,RBACK);
    track.add(433.75,AIR,1,.483f,LHAND);
    track.add(434,HIT,-1,.779f,RHAND);
    track.add(434.25,TURN,1,.647f,LCORE);
    track.add(434.5,STEP,-1,.71f,RHEEL);
    track.add(435,HIT,0,.91f,MEET);
    track.add(435.5,STEP,1,.707f,LFOOT);
    track.add(436,TURN,0,.837f,MEET);
    track.add(436.5,STEP,-1,.761f,RHEEL);
    track.add(437,THRUM,-1,.813f,RCORE);
    track.add(437.25,TURN,1,1.121f,LCORE);
    track.add(437.5,AIR,1,.897f,LFOOT);
    track.add(438,TURN,1,.783f,LROOT);
    track.add(438.75,AIR,1,.791f,LHAND);
    track.add(439,BREAK,1,1.39f,LHAND,{},Y);
}
}
