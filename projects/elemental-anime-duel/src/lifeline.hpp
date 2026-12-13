#pragma once
#include "fault.hpp"
namespace Score {
// The fork in the rhythm is also a change of intent. On the exposed
// chord Tide absorbs Sun's weight. The little rising figure starts the
// pull. The free hand, front knee and trailing boot clear the lip in order.
inline V savedHip(bool ice){return ice?V{-.177f,.514f,-.073f}:V{-1.271f,.463f,.073f};}
inline V savedFoot(bool ice,int j){
    if(ice)return j?V{-.516f,0,.173f}:V{.276f,0,-.296f};
    return j?V{-.971f,0,.274f}:V{-1.741f,0,-.149f};
}
inline V safeHands(){return {-.724f,1.021f,.267f};}
inline Pose saved(bool ice){
    Pose p=lockedStance(ice);
    p.pelvis.y=savedHip(ice).y;
    p.chest=ice?V{16,-19,17}:V{24,-16,-17};
    p.hips={6,-14,3};p.head=ice?V{11,7,11}:V{-3,16,-9};
    p.arm[0].reach=ice?V{-.32f,-.147f,-.263f}:V{-.143f,-.39f,-.24f};
    p.arm[0].grip=.061f;p.arm[0].bend=3;p.arm[0].charge=0;p.arm[1].charge=.066f;
    p.arm[1].pole={.619f,-.873f,-.276f};
    p.wind=.443f;
    return p;
}
inline V liftHands(float b){
    return rail(b,{{491,catchPoint(),{-.217,-.763,.091}},
      {491.297,{-2.343,-.125,.223},{-.139,-.146,.069}},
      {491.773,{-2.32,-.083,.261},{.139,.17,.17}},
      {492.29,{-2.217,.137,.293},{.207,.24,.04}},
      {492.573,{-2.227,.156,.246},{.136,.414,-.041}},
      {493.086,{-1.967,.68,.231},{.676,1.229,.07}},
      {493.73,{-1.534,1.161,.357},{.473,.429,.157}},
      {494.141,{-1.207,1.26,.317},{.793,.116,-.179}},
      {494.637,{-.867,1.219,.271},{.597,-.373,-.071}},
      {495,safeHands(),{.091,-.37,-.049}}});
}
inline V liftAxis(float b){
    V direction=lerp(catchAxis(),X,ss(491.871,494.377,b));
    direction+=V{0,.136f,-.163f}*pulse(491.13,492.314,493.761,b);
    return unit(direction);
}
inline void drawUp(Duo& d){
    auto& r=d.beta;
    float b=d.b;
    Frame f=calendar(b);
    Pose took=outOfReach(true);
    Pose arrest=took;arrest.chest={83,-19,-6};arrest.head={46,13,6};
    arrest.hips={33,-14,-11};arrest.arm[1].pole={.337f,-.613f,-.41f};
    Pose lever=arrest;lever.head={36,-6,14};lever.chest={66,-21,13};
    lever.hips={33,-11,13};
    Pose drag=lever;drag.chest={54,-33,17};drag.hips={18,-17,3};drag.head={31,-7,6};
    drag.arm[0].reach={-.113f,-.374f,.123f};drag.arm[0].pole={-.713f,-.174f,-.44f};
    Pose pull=drag;pull.chest={17,-47,-11};pull.head={31,26,-19};pull.hips={7,-31,9};
    pull.arm[1].pole={.74f,-.861f,-.446f};pull.arm[0].reach={-.343f,-.227f,-.216f};
    Pose heave=pull;heave.chest={-2,-11,17};heave.head={11,6,11};heave.hips={-7,-19,6};
    heave.arm[0].reach={-.416f,.113f,-.379f};heave.arm[0].grip=.17f;
    Pose lean=heave;lean.chest={-6,7,11};lean.head={-6,-9,16};
    lean.arm[0].reach={-.241f,-.166f,-.336f};
    Pose ready=saved(true);
    r.pose=chain(b,{{491,took},{491.333,arrest},{491.804,arrest},{492.226,lever},
                    {492.564,arrest},{493.024,drag},{493.559,pull},{494.074,heave},
                    {494.454,lean},{495,ready}});
    V pelvis=rail(b,{{491,{-1.423,.344,-.083},{-.169,-.373,.079}},
       {491.361,{-1.554,.237,-.067},{-.069,-.053,.027}},{491.797,{-1.561,.259,-.046},{.043,.137,.047}},
       {492.279,{-1.443,.377,-.019},{.247,.0,.034}},{492.569,{-1.406,.34,-.017},{.117,.19,-.11}},
       {493.063,{-1.197,.545,-.059},{.593,.661,-.174}},{493.499,{-.981,.704,-.07},{.479,.29,.039}},
       {494,{-.765,.797,-.084},{.574,.057,.131}},{494.433,{-.491,.731,-.093},{.631,-.329,.114}},
       {495,savedHip(true),{.11,-.496,.011}}});
    float turn=curve(b,{{491,-90},{491.539,-97},{492.213,-79},{492.81,-93},{493.39,-101},
                        {494.169,-77},{495,-90}});
    freeBody(r,f.at(pelvis),f.yaw(rad(turn)));
    for(int j:{0,1}){
        V p=lastStep(j);
        float step=d.s(j?493.018f:492.434f,j?493.99f:492.971f);
        float back=j?0:d.s(494.013f,494.889f);
        p=lerp(lerp(p,j?savedFoot(true,1):V{-.497f,0,-.186f},step),savedFoot(true,j),back);
        p.y=(j?.187f:.081f)*arc(step)+.149f*arc(back);
        float pitch=(j?0:29*(1-step))+13*arc(step)+14*arc(back);
        soleAt(r,f,j,p,j?11:-31,pitch);
    }
    float weight=d.s(493.116,492.461);
    d.strike(true,f.at(handPlant()),weight,0);
    r.support[0]={f.y,weight};
}
inline void overLip(Duo& d){
    auto& l=d.a;
    float b=d.b;
    Frame f=calendar(b);
    Pose fall=outOfReach(false);
    Pose drop=fall;drop.hips={-7,-3,-6};drop.chest={4,-19,17};drop.head={-43,9,-19};
    drop.arm[0].reach={-.279f,.11f,-.336f};drop.arm[0].grip=.061f;
    drop.leg[1].goal={.269f,-.067f,.286f};
    drop.leg[0].goal={-.227f,-.081f,.063f};
    Pose swing=drop;swing.chest={11,-33,27};swing.head={-29,16,16};
    swing.leg[0].goal={-.179f,.174f,-.377f};swing.leg[1].goal={.214f,.214f,.477f};
    swing.arm[0].reach={-.331f,.261f,.213f};
    Pose reach=swing;reach.chest={29,21,14};reach.head={-6,-21,-9};
    reach.arm[0].reach={-.126f,.319f,.444f};reach.arm[0].bend=0;
    reach.arm[0].pole={-.717f,-.647f,-.51f};
    reach.leg[1].goal={.163f,.161f,.231f};reach.leg[0].goal={-.213f,.063f,-.441f};
    Pose press=reach;press.chest={47,9,24};press.head={4,-7,4};
    press.hips={19,9,-7};
    press.leg[1].goal={.176f,.558f,.057f};press.leg[1].angle.x=51;
    press.leg[1].pole={.91f,.379f,.21f};
    press.leg[0].goal={-.139f,-.019f,-.34f};
    Pose mount=press;mount.chest={54,-9,27};mount.head={24,9,17};
    mount.hips={14,11,-3};
    mount.arm[0].reach={-.24f,-.373f,.19f};
    mount.leg[1].goal={.279f,.991f,.19f};
    mount.leg[1].angle.x=27;
    mount.leg[0].goal={-.241f,.239f,-.663f};mount.leg[0].angle.x=61;
    Pose vault=mount;vault.chest={33,-11,13};vault.head={6,9,17};
    vault.arm[0].reach={-.296f,-.371f,-.109f};
    vault.leg[0].goal={-.277f,.504f,-.524f};
    vault.leg[1].goal={.31f,.636f,.36f};
    vault.leg[1].angle.x=11;
    Pose settle=saved(false);settle.chest.x+=17;settle.head.x+=24;
    settle.arm[0].reach={-.271f,-.316f,-.351f};
    settle.leg[0].goal={-.179f,.361f,-.39f};settle.leg[0].angle.x=41;
    l.pose=chain(b,{{491,fall},{491.357,drop},{491.777,swing},{492.379,reach},{492.747,reach},
                   {493.201,press},{493.579,mount},{494.17,vault},{494.593,settle},{495,saved(false)}});
    V hip=rail(b,{{491,{-2.811,-.934,.134},{.173,-1.27,.141}},
         {491.344,{-2.697,-1.196,.201},{.343,-.089,.333}},
         {491.843,{-2.62,-1.061,.317},{-.077,.617,.103}},
         {492.317,{-2.613,-.819,.276},{-.073,.156,-.19}},
         {492.609,{-2.653,-.724,.213},{.149,.961,-.313}},
         {493.047,{-2.531,-.293,.163},{.39,.936,-.041}},
         {493.577,{-2.283,.197,.217},{.411,1.163,.261}},
         {494.093,{-1.976,.697,.264},{1.06,.614,-.117}},
         {494.319,{-1.731,.743,.194},{.986,-.117,-.317}},
         {494.701,{-1.391,.61,.089},{.649,-.636,-.091}},
         {495,savedHip(false),{.171,-.261,-.13}}});
    float yaw=curve(b,{{491,94},{491.441,73},{492.12,104},{492.477,98},{493.261,77},
                         {493.91,104},{494.331,131},{494.747,109},{495,90}});
    float roll=curve(b,{{491,-7},{491.359,13},{492.177,-13},{492.76,-1},{493.609,11},
                         {494.271,-9},{495,0}});
    freeBody(l,f.at(hip),f.yaw(rad(yaw)).roll(rad(roll)));
    float support=d.w(492.583,493.131,493.61,494.039);
    d.strike(false,f.at(-1.921f,.073f,-.101f),support,0);
    l.support[0]={f.y,support};
    for(int j:{0,1}){
        V p=savedFoot(false,j);
        if(j){
            float step=d.s(493.624,494.501);
            p=lerp(V{-2.111f,.433f,.461f},p,step);
            float rise=arc(step);
            p.y+=.113f*rise;
            soleAt(l,f,j,p,14,11*rise,d.s(493.616,494.313));
        }else{
            float step=d.s(494.041,494.941);
            V high=lerp(V{-2.617f,.231f,-.11f},p,step);
            high.y+=.317f*arc(step);
            soleAt(l,f,j,high,-23,19+31*arc(step),d.s(493.83,494.541));
        }
    }
}
inline void lifeline(Duo& d){
    auto f=calendar(d.b);
    d.realm=CORONA;
    drawUp(d);overLip(d);
    V axis=liftAxis(d.b);
    float weight=d.s(490.907,491.131);
    V joint=liftHands(d.b);
    V outward=unit(Z-Y*.137f+Y*.671f*d.h(491.37,492.19,493.077));
    interlock(d,f.at(joint),axis,outward,1,weight);
    float effort=d.h(492.267,493.34,494.549);
    float surprise=d.s(491.739,491.004);
    float held=d.s(494.631,495.023);
    for(auto a:{&d.a,&d.beta}){
        bool ice=a->ice;
        Player& other=ice?d.a:d.beta;
        V hip=other.stage().at(ice?mirrorX(other.pose.pelvis):other.pose.pelvis);
        a->lookAt={lerp(hip+Y*.53f,f.at(joint),.614f*surprise),.891f};
        float air=ice?.541f*d.h(491,491.61,492.24):.371f*d.h(491.163,491.97,492.713);
        focus(a->face,.213f+.571f*effort,.219f+.681f*effort,.114f+air+.713f*effort+.17f*held,.316f);
        a->face.smile=-.719f+.539f*held;
        a->face.wide=.391f*surprise+.576f*d.h(491.67,492.183,492.673)+.33f*held;
        a->face.squint=.416f*effort+.61f*d.h(491.081,491.39,491.714);
        a->face.blink=ice?d.h(491.164,491.441,491.814)+d.h(493.03,493.31,493.761):
                        d.h(491.341,491.547,491.831)+d.h(492.69,492.99,493.374)+d.h(494.457,494.827,495.294);
        V flow=f(-1.17f+2.419f*d.s(491.34,491)-.843f*effort,.369f+(ice?.0f:2.21f*d.s(492.31,491.031)),.537f*wave(d.b*.671f));
        a->flow=a->stage().inv(flow);
    }
}
inline void rescueNotes(){
    track.add(491.5,THRUM,-1,.419f,RBACK);
    track.add(492,TURN,1,.317f,LROOT);
    track.add(492.5,AIR,1,.471f,LBACK);
    track.add(493,STEP,-1,.784f,RHEEL);
    track.add(493.5,TURN,-1,.729f,RROOT);
    track.add(494,AIR,1,.831f,LFOOT);
    track.add(494,STEP,-1,.761f,RFOOT);
    track.add(494.875,STEP,-1,.531f,RHEEL);
    track.add(494.5,STEP,1,.81f,LFOOT);
    track.add(495,STEP,1,.84f,LHEEL);
}
}
