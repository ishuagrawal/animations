#pragma once
#include "terminus.hpp"
#include "hinge.hpp"

namespace Score {
inline V throwFrom(){return {-.588f,.717f,.098f};}
inline V lastPrint(){return {-3.424f,.054f,.297f};}
inline V looseFoot(int j){return j?V{-2.583f,0,.323f}:V{-3.476f,0,-.41f};}
inline V lastStep(int j){return j?V{-1.784f,0,.286f}:V{-.671f,0,-.231f};}
inline V handPlant(){return {-1.811f,.056f,-.361f};}
inline Pose unseated(){
    Pose p=Move::skid(false);
    p.pelvis={.046f,.343f,0};
    p.hips={-4,-26,7};p.chest={9,9,-36};p.head={21,19,14};
    p.arm[1]={{.279f,-.459f,-.317f},{.87f,-.41f,-.53f},.107f,19,0,.017f};
    p.arm[0]={{-.21f,.113f,.337f},{-.71f,-.613f,.21f},.346f,4,17,.037f};
    p.leg[1].goal={.24f,.144f,.431f};p.leg[1].pole={.156f,1,.71f};
    p.leg[0].goal={-.21f,.149f,-.31f};p.leg[0].pole={-.77f,.379f,.71f};
    p.wind=.49f;return p;
}
inline Pose backFoot(){
    Pose p=Move::stagger(false);p.pelvis={.017f,.647f,.02f};
    p.chest={-17,26,-31};p.hips={6,3,-11};p.head={24,11,13};
    p.arm[1]={{.413f,.17f,.261f},{.661f,-.61f,-.33f},.086f,14,-6,.011f};
    p.arm[0]={{-.394f,.171f,-.219f},{-.711f,.04f,-.7f},.11f,3,9,.018f};
    p.wind=.693f;return p;
}
inline Pose onBrink(){
    Pose p=Move::skid(false);
    p.pelvis={0,.579f,0};p.hips={9,-7,19};
    p.chest={21,-36,-19};p.head={-16,7,-6};
    p.arm[1]={{.119f,.177f,.526f},{.771f,-.613f,.123f},.033f,24,0,.03f};
    p.arm[0]={{-.319f,-.19f,-.33f},{-.91f,-.219f,-.613f},.173f,14,9,.017f};
    p.leg[1].goal={.171f,.131f,.369f};p.leg[0].goal={-.179f,.211f,-.241f};
    p.wind=.77f;return p;
}
inline Pose outOfReach(bool ice){
    Pose p=ice?Move::skid(true):Move::fly(false);
    p.pelvis=ice?V{0,.344f,0}:V{0,.737f,0};
    p.hips=ice?V{26,-19,-13}:V{4,24,-9};
    p.chest=ice?V{69,-23,-17}:V{13,-29,24};
    p.head=ice?V{43,4,13}:V{-33,11,3};
    p.arm[1]={{.131f,ice?-.371f:.459f,.437f},{.841f,-.26f,-.317f},.024f,-19,0,.019f};
    p.arm[0]={{-.127f,-.37f,ice?.041f:-.291f},{-.663f,.137f,-.617f},.069f,19,0,.013f};
    if(ice){
        p.leg[0].pole={-.721f,-.61f,.47f};
        p.leg[1].pole={.671f,.576f,.371f};
    }else{
        p.leg[0].goal={-.214f,.041f,-.276f};p.leg[0].angle={49,-16,-7};
        p.leg[1].goal={.219f,-.017f,.139f};p.leg[1].angle={74,16,4};
    }
    p.wind=.914f;
    return p;
}
inline void thrown(Duo& d){
    using namespace Move;
    float b=d.b;
    Player& l=d.a;
    Frame f=looseDeck(b);
    Pose impact=atDecision(false);
    impact.arm[1].charge=.041f;impact.arm[0].charge=.023f;
    Pose fold=impact;fold.chest={26,17,-24};fold.hips={21,-14,-3};fold.head={39,7,21};
    fold.arm[1].reach={.561f,-.084f,-.11f};fold.arm[1].grip=.131f;
    fold.arm[0].reach={-.41f,-.194f,-.154f};
    fold.leg[0].goal={-.191f,.083f,-.331f};fold.leg[1].goal={.171f,.21f,.337f};
    Pose fly=flung(false);
    fly.chest={-24,-11,21};fly.head={-21,13,-14};fly.pelvis.y=.714f;
    fly.leg[0].goal={-.217f,.177f,.167f};
    fly.leg[1].goal={.119f,.449f,.613f};
    fly.arm[1].reach={.314f,.079f,.44f};fly.arm[1].grip=.147f;
    Pose tryFloor=airborne(stagger(false),tuck(false));
    tryFloor.leg[0].goal={-.173f,.094f,-.357f};
    tryFloor.leg[1].goal={.163f,.391f,.476f};
    tryFloor.arm[1].reach={.479f,-.339f,-.123f};tryFloor.arm[1].grip=.113f;
    tryFloor.chest={-7,-37,27};tryFloor.head={13,-9,24};
    Pose floor=unseated();
    Pose down=floor;down.chest={16,41,-39};down.head={39,13,27};
    down.pelvis.y=.253f;down.arm[0].reach={-.146f,.211f,.139f};
    Pose up=floor;up.head={-4,9,16};up.chest={31,-9,-22};up.pelvis.y=.426f;
    up.arm[0].reach={-.41f,-.317f,-.213f};
    Pose rise=guard(false,.09f);rise.pelvis={.043f,.574f,0};
    rise.chest={36,-33,21};rise.hips={19,-17,11};rise.head={6,9,-4};
    rise.arm[1].grip=.194f;rise.arm[1].reach={.217f,-.231f,.217f};
    rise.arm[0].reach={-.279f,-.267f,-.241f};rise.arm[0].grip=.397f;
    Pose wary=rise;wary.chest={14,-31,9};wary.head={39,17,6};wary.pelvis.y=.664f;
    wary.arm[1].reach={.357f,-.137f,.057f};wary.arm[1].grip=.073f;
    Pose tip=backFoot();
    Pose slip=tip;slip.chest={27,-14,-21};slip.pelvis.y=.479f;
    slip.head={43,24,-16};slip.arm[1].reach={.43f,-.07f,-.314f};
    slip.arm[0].reach={-.374f,.119f,.236f};
    Pose jump=onBrink();
    Pose coil=jump;coil.chest.x+=23;coil.head.x+=11;coil.pelvis.y=.337f;
    coil.arm[1].reach={.184f,-.041f,.391f};
    Pose launch=jump;launch.arm[1].reach={.07f,.339f,.534f};
    launch.head={-29,9,-14};launch.pelvis.y=.696f;
    launch.leg[0].goal={-.244f,.319f,-.329f};launch.leg[0].angle={47,-21,-3};
    Pose fall=outOfReach(false);
    if(b<489.221f){
        l.pose=chain(b,{{483,impact},{483.234,fold},{483.69,fly},{484.106,tryFloor},
               {484.507,floor},{484.766,down},{485.226,floor},{485.593,up},{485.949,rise},
               {486.471,wary},{486.773,wary},{487.217,tip},{487.664,slip},{488.129,jump},
               {488.694,coil},{489.221,launch}});
        V hip=rail(b,{{483,throwFrom(),{-.06,0,0}},{483.159,{-.677,.693,.096},{-1.16,.18,.09}},
           {483.461,{-1.21,.899,.144},{-2.136,.521,.141}},{483.887,{-2.107,.977,.099},{-1.91,-.314,-.217}},
           {484.23,{-2.654,.634,-.027},{-1.214,-1.491,-.497}},
           {484.473,{-2.901,.37,-.109},{-.746,-.41,-.117}},{484.77,{-3.137,.229,-.124},{-.39,.146,.143}},
           {485.246,{-3.161,.341,-.074},{.146,.107,.07}},{485.796,{-3.021,.464,-.069},{.167,.476,.031}},
           {486.46,{-2.959,.651,-.083},{.03,.091,-.03}},
           {486.857,{-3.027,.629,-.073},{-.31,-.261,.041}},{487.197,{-3.213,.634,-.019},{-.14,-.11,.371}},
           {487.673,{-3.164,.479,.087},{.297,-.236,.137}},{488.14,{-2.959,.571,.119},{.276,-.049,.117}},
           {488.716,{-2.947,.337,.144},{.017,.133,.09}},
           {489.221,{-2.839,.697,.163},{.27,.747,.047}}});
        float yaw=curve(b,{{483,90},{483.311,77},{483.983,114},{484.611,80},{485.39,71},
                  {486.419,88},{487.186,54},{487.73,107},{488.494,79},{489.221,94}});
        float pitch=curve(b,{{483,0},{483.209,3},{483.697,-27},{484.184,-11},{484.504,0}});
        float tilt=curve(b,{{483,0},{483.41,13},{483.843,-23},{484.27,0}});
        freeBody(l,f.at(hip),f.yaw(rad(yaw)).pitch(rad(pitch)).roll(rad(tilt)));
        for(int j:{0,1}){
            float contact=d.s(j?483.39f:483.464f,483.07);
            if(contact>.0f)soleAt(l,f,j,j?V{-.291f,0,.239f}:V{-1.096f,0,-.241f},
                      j?14:-23,(j?31:21)*d.s(483.09,483.29),contact);
            float land=d.s(j?484.193f:483.921f,j?484.511f:484.136f);
            V at=looseFoot(j);
            float skid=d.s(j?484.901f:484.71f,j?484.341f:484.109f);
            at+=V{j?.293f:.711f,.0f,.06f}*skid;
            float replant=j?d.s(485.19,485.831):d.s(485.859,486.493);
            at+=V{j?.071f:.139f,.0f,j?.031f:.051f}*replant;
            at.y+=arc(replant)*.123f;
            float roll=j?-21*d.s(485.374,484.399)+11*arc(replant):
                31*d.h(484.096,484.493,485.59)+21*arc(replant)+49*d.s(488.547,489.201);
            float lift=j?1:d.s(489.219,488.839);
            if(land>.001f)soleAt(l,f,j,at,j?17:-31,roll,land*lift);
        }
        V brace=lastPrint();
        brace.x+=.347f*d.s(484.971,484.359);
        float flat=d.w(484.282,484.487,485.166,485.567);
        d.strike(false,f.at(brace),flat);l.support[1]={f.y,flat};
        for(auto& a:l.pose.arm)a.charge*=.119f;
    }else{
        Pose mid=fall;mid.chest={23,-43,9};mid.head={-17,19,-11};
        mid.arm[1].reach={.149f,.269f,.543f};mid.arm[1].grip=.049f;
        mid.arm[0].reach={-.276f,.149f,-.429f};mid.arm[0].grip=.083f;
        mid.leg[1].goal={.127f,.094f,.213f};mid.leg[1].angle.x=47;
        mid.leg[0].goal={-.197f,.131f,-.339f};mid.leg[0].angle.x=51;
        l.pose=chain(b,{{489.221,launch},{489.813,mid},{490.374,fall},{491,fall}});
        auto takeoff=looseDeck(489.221f);
        V p=takeoff.at(-2.839f,.697f,.163f);
        float age=clamp(d.sec-music.sec(489.221f),.0f,music.sec(491)-music.sec(489.221f));
        float duration=music.sec(491)-music.sec(489.221f);
        V target=calendar(b).at(-2.811f,-.934f,.134f);
        V at=lerp(p,target,age/duration)+Y*(5.87f*age*(duration-age));
        Frame move=tween(takeoff,calendar(b),d.s(489.221,490.163));
        float yaw=curve(b,{{489.221,94},{489.697,73},{490.163,111},{491,94}});
        float roll=curve(b,{{489.221,0},{489.903,17},{490.469,-6},{491,-7}});
        freeBody(l,at,move.yaw(rad(yaw)).roll(rad(roll)));
        soleAt(l,takeoff,1,looseFoot(1)+V{.071f,0,.031f},17,31*d.s(489.221,489.349),d.s(489.511,489.221));
    }
}
inline void pursuit(Duo& d){
    using namespace Move;
    auto& r=d.beta;
    float b=d.b;
    Frame f=calendar(b);
    Pose kick=atDecision(true);
    kick.leg[1].charge=.047f;kick.arm[0].charge=.04f;kick.arm[1].charge=.03f;
    Pose follow=kick;follow.hips.y-=9;follow.chest.z+=23;follow.head={14,9,17};
    follow.leg[1].goal={.193f,.713f,.663f};
    follow.arm[1].reach={.367f,-.216f,-.428f};
    Pose tuck=chamber(true);
    tuck.pelvis={.057f,.793f,.041f};tuck.head={7,6,3};tuck.chest={21,-11,36};
    tuck.leg[1].goal={.293f,.633f,.216f};tuck.leg[1].angle={33,16,11};
    tuck.arm[1].reach={.187f,-.064f,.31f};tuck.arm[0].grip=.307f;
    Pose plant=blunt(true);
    plant.pelvis={.03f,.541f,.019f};plant.head={13,11,6};
    plant.chest={19,-31,14};
    plant.arm[1].grip=.09f;plant.arm[0].grip=.279f;
    Pose stand=plant;stand.chest={-6,-21,-3};stand.pelvis={.04f,.807f,.01f};
    stand.head={9,14,9};stand.arm[1].reach={.236f,-.337f,.213f};
    stand.arm[0].reach={-.167f,-.347f,-.27f};stand.arm[0].grip=.121f;
    Pose notice=stand;notice.head={31,21,6};notice.chest={11,-9,4};
    notice.pelvis.y=.711f;
    notice.arm[1].reach={.371f,-.316f,.113f};notice.arm[1].grip=.014f;
    notice.arm[0].reach={-.319f,-.214f,-.31f};
    Pose race=run(true,.73f,1);race.chest={41,31,23};race.head={13,-17,11};
    race.pelvis={-.049f,.593f,.009f};race.arm[0].reach={-.241f,.163f,.371f};
    race.arm[1].reach={.319f,-.137f,-.337f};race.arm[1].grip=.17f;
    Pose ahead=run(true,.19f,1);ahead.pelvis={.037f,.707f,.039f};
    ahead.chest={34,-39,-23};ahead.head={14,19,-7};
    ahead.arm[1].grip=.079f;ahead.arm[1].bend=0;
    ahead.arm[1].reach={.127f,.114f,.411f};
    ahead.arm[0].reach={-.313f,-.079f,-.334f};
    Pose catchIt=outOfReach(true);
    Pose grab=catchIt;grab.chest={41,-33,11};grab.head={18,11,4};
    grab.arm[1].reach={.074f,.271f,.557f};grab.arm[0].reach={-.39f,-.17f,-.17f};
    grab.pelvis.y=.604f;
    Pose skid=catchIt;skid.chest.x=53;skid.head={36,-3,7};skid.pelvis.y=.461f;
    skid.arm[1].reach={.091f,.027f,.604f};
    r.pose=chain(b,{{483,kick},{483.281,follow},{483.683,tuck},{484.193,plant},{484.911,blunt(true)},
         {485.691,stand},{486.31,stand},{486.794,notice},{487.19,stand},{487.591,notice},
         {488.07,race},{488.599,ahead},{489.017,race},{489.461,grab},{490.126,skid},
         {490.611,catchIt},{491,catchIt}});
    for(auto& a:r.pose.arm)a.charge*=.079f;
    r.pose.leg[1].charge*=.113f;
    float x=curve(b,{{483,.573,-.074},{483.217,.537,-.34},{483.87,.316,-.421},{484.39,.109},
        {485.219,.043},{486.38,.039},{486.854,.011},{487.274,.067},{487.67,.021,-.116},
        {488.296,-.264,-.847},{488.779,-.737,-.87},{489.331,-1.138,-.391},
        {489.83,-1.319,-.191},{490.31,-1.374},{491,-1.423,-.061}});
    float z=curve(b,{{483,-.063},{483.76,.017},{484.237,.131},{485.32,-.027},{487.659,-.063},
        {488.037,.031},{488.49,-.094},{489.166,.067},{489.711,-.069},{491,-.083}});
    float yaw=curve(b,{{483,2},{483.521,29},{484.106,-14},{484.971,9},{485.639,-7},
        {486.81,9},{487.31,-4},{487.927,9},{488.427,-9},{488.966,17},{489.613,-7},{490.591,1},{491,0}});
    r.parent=f;r.origin=f.at(x,0,z);r.angle.y=-90+yaw;
    V rear={.733f,0,-.167f},front={-.31f,0,.394f};
    float backPitch=0,frontPitch=0;
    auto step=[&](int j,float left,float right,V end,float rise,float tilt){
        float q=d.s(left,right);
        V& at=j?front:rear;
        at=lerp(at,end,q)+Y*(arc(q)*rise);
        (j?frontPitch:backPitch)+=tilt*arc(q);
    };
    step(0,484.19,484.947,{.429f,0,-.297f},.169f,19);
    step(1,487.719,488.44,{-.831f,0,.213f},.21f,16);
    step(0,488.141,489.07,lastStep(0),.473f,54);
    step(1,488.843,489.643,lastStep(1),.287f,-11);
    backPitch+=29*d.s(489.01,490.46);
    soleAt(r,f,1,front,11,frontPitch,d.s(483.721,484.136));
    soleAt(r,f,0,rear,-31-29*d.s(484.337,483.071),backPitch);
    float flat=d.s(489.869,490.399);
    d.strike(true,f.at(handPlant()),flat,0);r.support[0]={f.y,flat};
}
inline V catchPoint(){return {-2.241f,.064f,.213f};}
inline V catchAxis(){return unit({.56f,.819f,-.109f});}
inline void finalLook(Duo& d){
    Player& l=d.a;Player& r=d.beta;
    Frame f=calendar(d.b);
    V left=l.stage().at(mirrorX(l.pose.pelvis)+Y*.56f);
    V right=r.stage().at(r.pose.pelvis+Y*.46f);
    V alarm=looseDeck(d.b).at(-2.324f,.036f,.397f);
    V catchSpot=f.at(catchPoint());
    V lLook=lerp(right,alarm,d.w(485.89,486.334,487.744,488.26));
    V rLook=lerp(left,alarm,d.w(486.167,486.613,487.19,487.577));
    l.lookAt={lerp(lLook,catchSpot,d.s(489.487,490.704)),.317f+.51f*d.s(484.29,485.836)};
    r.lookAt={lerp(rLook,catchSpot,d.w(489.91,490.616,490.809,491.16)),.819f};
    float concern=d.s(485.736,487.361);
    float threw=d.h(482.911,483.244,483.691);
    float hit=d.h(484.094,484.571,485.297);
    float panic=d.h(486.741,487.334,488.09);
    float exhale=d.h(485.14,485.589,486.14);
    float cry=d.h(487.49,488.093,488.891);
    float gasp=d.h(489.093,490.26,491.397);
    focus(l.face,.929f-.719f*concern,.796f-.51f*concern,.051f+.713f*threw+.531f*hit+.361f*panic+.717f*gasp,.44f-.269f*concern);
    focus(r.face,.94f-.753f*concern+.361f*cry,.717f-.456f*concern,.061f+.737f*d.s(483.519,482.913)+.23f*exhale+.337f*panic+.771f*cry+.417f*gasp,.473f-.193f*concern);
    l.face.blink=d.w(483.089,483.269,483.437,483.799)+d.w(484.193,484.493,484.969,485.26)+d.h(486.786,487.013,487.191);
    l.face.squint=.87f*hit+.419f*d.h(484.966,485.761,486.379);
    r.face.blink=d.h(484.123,484.336,484.613)+d.h(485.29,485.539,485.947)+d.h(487.187,487.41,487.627);
    r.face.squint=.54f*d.h(482.67,483.387,484.039)+.457f*d.h(484.73,485.391,486.371)+.391f*cry;
    r.face.smile=-.739f*concern;
    l.face.smile=-.537f*concern;
    l.face.wide=d.s(483.31,483)+.91f*d.w(486.029,486.49,488.173,488.911)+.924f*gasp;
    r.face.wide=.971f*d.w(486.193,486.793,487.861,488.47)+.671f*gasp;
    l.flow=l.stage().inv(V{-.611f+3.113f*d.w(483.047,483.447,484.17,485.119),
        .41f+.873f*hit+2.37f*d.s(489.371,490.917),.417f+.347f*wave(d.b*.47f)});
    r.flow=r.stage().inv(V{1.11f-3.341f*d.s(484.43,483)+1.67f*d.h(487.33,488.79,490.23),
        .31f+.736f*gasp,-.416f+.61f*wave(d.b*.43f)});
}
inline void fault(Duo& d){
    Frame f=calendar(d.b);
    d.realm=CORONA;
    thrown(d);pursuit(d);finishKick(d,f);finalLook(d);
    float reach=d.s(490.361,491);
    V joint=catchPoint()+V{.107f,.237f,-.034f}*d.s(491,490.601);
    interlock(d,f.at(joint),catchAxis(),unit(Z-Y*.137f),reach,d.s(490.907,491.131));
    float apart=.199f*d.w(490.319,490.701,490.736,490.98);
    d.a.hands[1].p-=f.x*apart;
    d.beta.hands[1].p+=f.x*apart*.691f;
}
inline void faultNotes(){
    track.add(483.5,AIR,1,.619f,LROOT);
    track.add(484,STEP,-1,.83f,RFOOT);
    track.add(484.25,STEP,1,.71f,LHEEL);
    track.add(484.5,HIT,1,.81f,LHAND,{},Y);
    track.add(485,THRUM,1,.431f,LROOT);
    track.add(486,CHIME,-1,.327f,EYESR);
    track.add(486.5,STEP,1,.316f,LHEEL);
    track.add(487,THRUM,0,.619f,FIXED,calendar(487).at(-2,0,.39f));
    track.add(487.5,AIR,1,.491f,LBACK);
    track.add(488,TURN,-1,.779f,RROOT);
    track.add(488.5,STEP,-1,.713f,RFOOT);
    track.add(489,STEP,-1,.697f,RHEEL);
    track.add(489.25,THRUM,1,.917f,LFOOT);
    track.add(489.5,STEP,-1,.943f,RFOOT);
    track.add(490,TURN,1,.449f,LROOT);
    track.add(490.5,AIR,-1,.76f,RHAND);
    track.add(491,HIT,0,1.24f,MEET,{},Y);
}
}
