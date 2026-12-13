#pragma once
#include "release.hpp"
#include "firebird.hpp"

namespace Score {
using Celestial::Phoenix;
// The flight path and the feather rig have separate clocks. Each stroke is
// phrased against the brass, including the long glide under the woodwinds.
inline V sunRail(float b){
    return rail(b,{
        {343,{-8,-31,-31},{.36,6.1,3.14}},
        {346.18,{-6.22,-14.7,-21.7},{.4,4.05,2.4}},
        {348.43,{-5.44,-6.01,-16.19},{.33,3.733,2.76}},
        {351,{-4.419,.541,-7.63},{.38,1.119,3.28}},
        {352.81,{-3.574,1.41,-1.87},{.486,0,3.58}},
        {356.51,{-2.681,-2.341,12.709},{.551,-.39,3.951}},
        {359.07,{.19,-1.36,20.164},{2.02,.667,1.99}},
        {362.707,{9.98,1.34,23.09},{2.87,.83,-.34}},
        {366.51,{19.237,4.71,18.594},{1.67,.71,-2.19}},
        {369.53,{22.27,5.939,10.744},{.155,-.62,-3.114}},
        {373.851,{17.214,-2.94,-1.719},{-2.89,-2.061,-2.721}},
        {376.491,{7.21,-6.01,-6.61},{-4.13,.617,-1.717}},
        {379,{-3.263,.094,-11.13},{-3.981,2.79,-2.073}},
        {382.16,{-15.324,6.313,-16.01},{-2.79,.677,.731}},
        {385.531,{-19.46,3.07,-4.781},{1.24,-1.71,5.19}},
        {390,{-6.4,-.642,13.238},{4.28,.79,2.61}},
        {394,{11.341,4.013,14.11},{3.617,1.241,-2.47}},
        {400,{21.31,8.02,-6.73},{-1.23,-.36,-5.18}},
        {402.86,{12.22,5.043,-19.576},{-5.3,-2.2,-2.731}},
        {405.412,{-2.91,1.83,-23.763},{-5.39,-1.74,.741}},
        {407.58,{-13.246,-10.74,-16.398},{-4,-4.311,4.12}},
        {409.91,{-17.97,-16.36,-5.633},{-.536,.849,5}},
        {412.5,{-16.45,-10.37,9.4},{2.13,4.67,5.52}},
        {414.5,{-9.836,-6.46,16.79},{4.35,-.543,1.249}},
        {416.79,{1.31,-8.741,15.03},{5.61,-.069,-2.143}},
        {420,{19.17,-3.717,4.44},{3.91,4.13,-5.079}},
        {422.344,{22.53,7.36,-8.66},{-1.08,3.513,-5.44}},
        {425.63,{9.672,14.69,-23.31},{-5.61,.371,-2.107}},
        {429,{-11.87,16.79,-24.63},{-6.16,-.19,2.91}},
        {432.174,{-30.741,12.743,-7.11},{-2.52,.619,6.141}},
        {435,{-31.617,14.283,9.13},{2.69,1.79,5.91}},
        {438,{-18.739,18.323,22.714},{4.719,2.28,2.23}},
        {441,{-4.74,24.48,28.141},{6.71,1.041,1.117}},
        {445,{21.19,21.963,20.24},{4.23,-2.27,-5.21}},
        {448,{30.73,21.147,-1.22},{-.47,-.73,-7.211}},
        {451,{17.63,22.141,-22.617},{-7.44,2.41,-4.24}},
        {453,{-1.71,23.713,-27.173},{-9.11,2.83,1.63}},
        {455,{-18.61,27.312,-17.51},{-4.19,-.69,6.11}},
        {457,{-20.17,23.18,-5.34},{2.817,-2.67,5.77}},
        {459,{-12.3,21.317,6.5},{3.914,-1.359,4.413}},
        {461,{-8.937,22.84,14.967},{-.37,2.16,4.51}},
        {463,{-11.27,26.14,23.741},{-1.91,3.371,3.21}},
        {465,{-16,31,27.61},{-4.1,1.94,.63}},
        {467,{-22.31,30.87,22.43},{-.414,-1.31,-5.147}},
        {469,{-16.37,26.58,11.346},{4.87,-2.31,-4.114}},
        {471,{-8.443,22.496,7.619},{2.191,-1.41,.614}},
        {472.417,{-6.76,21.137,10.13},{.389,.316,1.744}},
        {473.67,{-7.63,23.916,12.737},{-2.41,4.19,1.49}},
        {475,{-13.1,30.87,12.63},{-5.327,3.717,-1.711}},
        {477,{-23.8,33.86,4.17},{-4.73,-.616,-5.741}},
        {479,{-30.1,27.91,-7.137},{-1.19,-5.41,-5.1}},
        {481.343,{-27.1,13.3,-15.67},{3.67,-5.774,-1.911}},
        {483.67,{-16.13,1.61,-14.9},{4.931,-3.414,2.977}},
        {485.613,{-9.73,-1.69,-3.731},{1.411,-.371,6.481}},
        {487,{-9.691,-1.191,4.714},{-1.46,.944,6.711}},
        {489,{-13.411,1.117,17.63},{-1.21,1.37,5.77}},
        {490.883,{-14.1,6.723,25.97},{.537,4.387,2.317}},
        {492.493,{-12.39,15.713,26.37},{1.071,4.37,-2.69}},
        {494.944,{-10.73,20.317,14.73},{.274,1.137,-5.49}},
        {497,{-10.479,20.23,2.617},{.419,.89,-6.7}},
        {499,{-8.417,24.137,-16.387},{1.39,3.64,-12.43}},
        {501.73,{-2.23,33.17,-52.89},{3.49,3.786,-14.87}},
        {504.381,{2.039,46,-99.761},{.914,4.29,-18.911}},
        {508,{7.641,58.317,-168.731},{2.7,4.37,-19.31}}});
}
inline float sunPhase(float b){
    return curve(b,{{343,-.81,.2},{346.5,.064,.167},{347.653,.317,.09},
        {348,.379,.26},{349,.86,.31},{350,1.269,.36},{351,1.72,.44},
        {352,2.061,.213},{353.468,2.346,.16},{354.86,2.684,.29},
        {356.5,3.147,.407},{357.5,3.597,.415},{359,4.141,.09},
        {361,4.274,.066},{363.3,4.634,.213},{365,5.035,.234},
        {366.227,5.372,.291},{367,5.648,.44},{369.5,6.388,.33},
        {371,6.839,.271},{375,7.311,.079},{377.5,7.581,.517},
        {379,8.173,.274},{381.347,8.477,.117},{383,8.815,.247},
        {385.86,9.301,.121},{387,9.648,.431},{389,10.367,.41},
        {391,11.061,.237},{395,12.273,.391},{396.96,12.931,.33},{399,13.863,.327},{401.5,14.288,.123},
        {403.06,14.716,.317},{405.391,15.114,.113},{406.603,15.617,.53},
        {408.733,16.03,.071},{411.317,16.317,.214},{413.93,16.691,.17},
        {414.5,16.963,.39},{415,17.139,.26},{418.9,18.641,.381},{420,19.03,.379},{422.87,19.984,.429},
        {425.43,20.634,.144},{429,21.49,.211},{431.193,22.373,.39},{434.96,23.43,.213},
        {437,23.774,.29},{441,24.769,.27},{444,25.41,.113},{447.79,25.861,.27},{450.67,26.793,.44},
        {453.31,27.413,.16},{455,27.639,.168},{457,28.173,.367},{459,28.649,.15},
        {461.319,29.37,.29},{463.46,29.783,.369},{465,30.416,.281},
        {467.3,31.077,.379},{469.1,31.43,.104},{470.766,31.943,.377},{471.67,32.311,.311},
        {473,32.649,.17},{474.391,33.17,.41},{477,33.861,.31},
        {479.41,34.44,.151},{481,34.671,.091},{483.711,35.031,.311},{485.791,35.61,.17},
        {487.81,36.071,.331},{489.897,36.713,.267},{491.841,37.39,.27},{493.379,37.764,.317},
        {495,38.341,.31},{496.481,38.76,.247},{497.863,39.451,.42},{499,39.861,.273},
        {501.071,40.347,.184},{503.743,41.139,.431},{508,42.73,.29}});
}
inline Phoenix sunbird(float b){
    Phoenix p;
    V core=sunRail(b);
    V nose=unit(sunRail(b+.084f)-sunRail(b-.084f),Z);
    float bank=curve(b,{{343,-26},{346.14,-15,2},{348.749,11,6},{350.477,12},
        {352.91,-9,-13},{354.91,-31},{356.613,7},{358.794,-16},{360.81,-11},
        {363.527,-22},{366.58,7,7},{367.944,16},{371,-19,-23},
        {373.83,-53},{376.49,-21,15},{379,17,13},{381.391,54},
        {383.43,62,-6},{386.97,-7},{389,-26},{392,-14},{396.334,-42},{398.921,11},{400.43,37,24},
        {402.44,111,71},{404,241,111},{405.391,379,32},{407,413},{409.52,339},
        {412.91,312},{414.46,341,17},{415.277,358},{417.33,339},{420,311},
        {422.317,346},{425.632,371},{429,302},{432.174,287},{435,322},{438,363},{441,386},{444,351},{447,309},{450.7,297},{453.4,331},{455.4,303},
        {457,325},{459,374},{461,403},{463,371},{465,331},
        {466.81,283},{468.9,309},{470.419,351},{471.841,371},{473.19,347},{475.186,289},{477,327},
        {478.847,292},{481.817,343},{483.991,402},{485.241,387},{487.191,341},
        {490.113,361},{492.064,427},{493.123,387},{494.591,347},{496.69,371},
        {498.317,384},{499.14,353},{500.78,297},{502.26,339},{508,386}});
    float glide=band(357.347,358.951,364.52,366.48,b);
    float spear=band(352.81,354.683,355.85,357.49,b)+band(370.3,372.38,375.33,376.79,b);
    p.root=Frame(core,facing(nose).roll(bank*DEG));
    p.t=music.sec(b)-music.sec(343);
    p.phase=sunPhase(b);
    float attitude=bank>85?lerp(bank,bank-360,ss(83,277,bank)):bank;
    p.lean=clamp(-attitude/61.f,-1.104f,1.104f);p.sweep=-p.lean;
    p.scale=1.058f*(1.f-.987f*ss(499.073f,502.146f,b));
    p.fold=.793f*spear+.46f*ss(347.73,346.14,b);
    p.flap=.943f-.646f*glide-.277f*spear;
    p.lift=.613f*pulse(346.81,347.907,349.11,b)+.121f*glide+.47f*pulse(374.41,375.79,378.38,b);
    p.roar=.98f*band(347.41,347.977,348.646,349.54,b)+.81f*band(353.53,354.872,355.79,356.371,b)
             +.94f*band(375.957,377.157,379.173,380.69,b)+.953f*pulse(382.11,383.19,384.66,b);
    p.flare=.277f+.22f*sat(.51f+.49f*cosw(p.phase-.51f))+.383f*p.roar+
             .323f*band(346.47,347.196,351.064,352.98,b)+.246f*band(375.134,376.591,388,392,b);
    p.neck=.21f*wave(p.phase-.09f)+.491f*p.roar-.79f*pulse(355.76,356.43,357.076,b);
    p.twist=.36f*pulse(349.63,350.76,352.36,b)-.181f*pulse(354.233,355.21,356.43,b)
            +.73f*band(356.463,358.267,361.81,364.597,b);
    if(b>=391){
        p.fold+=.49f*band(392.407,394.56,395.47,397.77,b)+.73f*band(400.13,401.73,404.52,405.417,b)
              +.92f*band(405.49,406.38,414.31,416.76,b)+.47f*band(426.7,429.48,430.183,432.27,b);
        p.lift+=.49f*pulse(394.71,396.27,397.06,b)+.47f*pulse(397.19,398.72,399.79,b);
        p.roar+=.73f*pulse(391.024,392.19,393.79,b)+.973f*band(397.52,398.66,399.507,400.78,b)
              +.817f*band(405.32,405.61,406.37,407.73,b)
              +.89f*band(411.117,412.289,413.996,415.33,b)+.67f*pulse(420.8,422.98,424.19,b);
        p.neck+=.411f*p.roar+.39f*wave((b-391)*.183f)*ss(391,394,b);
        p.twist+=.877f*band(396,398.361,399.63,400.91,b)-.637f*band(414.21,415.67,418.19,420.35,b);
        p.flap*=1-.31f*band(413.17,414,415.92,417.57,b);
        p.flare+=.54f*band(410.14,412.78,414.181,415.141,b)-.231f*band(406.57,407.91,410.24,411.071,b);
        p.flare+=.421f*p.roar+.47f*band(396.5,398.87,400.74,402.31,b);
    }
    p.fold+=.39f*band(443,445.6,449.76,451.09,b)+.63f*band(454.67,456.51,458.73,460.7,b);
    p.flap*=1-.47f*band(441,443.61,446.91,448.33,b);
    p.roar+=.91f*band(456.61,457.711,459.46,460.63,b);
    p.flare+=.47f*ss(454,459,b)+.39f*p.roar*ss(454,455,b);
    p.neck+=.491f*p.roar*ss(454,455,b);
    p.fold+=.481f*band(465.31,466.71,469.3,471.021,b);
    p.fold+=.569f*band(491.479,493.237,493.916,495.17,b)+.837f*ss(499.31,501.14,b);
    p.roar+=.61f*band(492.241,493.43,494.31,495.71,b);
    p.roar+=.94f*band(469.037,470.34,472.393,473.64,b);
    p.neck+=.49f*p.roar*ss(467,469,b);
    p.flare+=.33f*p.roar*ss(467,469,b);
    p.flap*=1.-.46f*band(470.127,471.074,472.677,473.44,b);
    p.frost=ss(386.86,387.407,b)*(.586f+.414f*ss(389.794,388.166,b))+.407f*pulse(404.26,405.523,406.413,b);
    p.frost*=ss(411.833,408.91,b);
    p.tension=pulse(386.862,387.713,388.183,b);
    p.broken=ss(388.029,388.173,b);
    p.blink=ss(346.956f,346.577f,b)+pulse(350.831,351,351.3,b)+.911f*pulse(356.296,356.501,356.926,b);
    p.blink+=pulse(393,393.27,393.619,b)+pulse(405.363,405.57,405.927,b)+band(407.33,407.617,410.37,410.913,b);
    return p;
}
// Represents a contact on the right pinion. Coordinates are evaluated on the
// moving feathers, so a planted foot can travel with the wing as it banks.
inline V featherRoad(const Phoenix& p,float stamp){
    auto w=p.wing(1);
    auto base=[&](float u){return w.point(u)*p.scale;};
    auto f=w.spread(1.f);
    auto tip=[&](float u){return f.at(u)*p.scale;};
    V A=tip(.788f)+V{0,.097f,.089f},B=tip(.602f)+V{0,.07f,.054f};
    V C=tip(.262f)+V{0,.636f,.024f},D=base(.955f)+V{0,.112f,-.119f};
    V E=base(.849f)+V{.0f,.187f,-.291f},F=base(.67f)+V{0,.401f,-.344f};
    V G=base(.592f)+V{0,.531f,-.367f},H=base(.46f)+V{0,.389f,-.363f};
    V I=base(.351f)+V{0,.491f,-.41f},J=base(.228f)+V{0,.696f,-.384f};
    V K=base(.156f)+V{.0f,.68f,-.392f};
    return rail(stamp,{{358.67,A+V{.277f,-.28f,0},2*(B-A)},
       {359,A,2*(B-A)},{359.5,B,C-A},{360,C,D-B},{360.5,D,E-C},{361,E,1.23f*(F-E)*.67f},
       {362.641,F,.848f*(G-E)},{363,G,H-F},{363.5,H,I-G},{364,I,J-H},
       {364.5,J,K-I},{365,K,{-.212f,.009f,-.1f}}});
}
inline V runOnSun(const Phoenix& p,float b){
    float launch=arc(ramp(361.069,362.852,b));
    float tilt=ss(360.641,359.16,b);
    float ret=.117f*band(359,359.37,364.27,364.781,b);
    V v=featherRoad(p,b-ret);
    return v+Y*(1.47f*launch+.087f*tilt)+Z*(launch*.627f);
}
inline void mount(Player& a,const Frame& f){
    a.origin=f.at(a.origin);a.parent=f;
}
inline Pose surf(bool ice,float bank){
    Pose p=Move::set(ice);
    p.pelvis={0,.632f,.032f};
    p.leg[1].goal={.159f,.091f,.417f};
    p.leg[0].goal={-.207f,.093f,-.35f};
    p.chest={26,-21,-18*bank};p.hips={8,-31,-9*bank};p.head={4,11,-12*bank};
    p.arm[0]={{-.453f,-.091f,-.313f},{-.92f,.15f,-.91f},.16f,-20,39,.73f};
    p.arm[1]={{.071f,-.327f,.448f},{.61f,-1,.19f},.15f,-27,14,.367f};
    p.wind=1.264f;
    return p;
}
inline V sunDeck(){return {-.047f,.87f,-.765f};}
inline void gripMantle(Player& a,const Phoenix& p,float weight,float yaw0,float yaw1,float lift0,float lift1,float bodyYaw){
    if(weight<=.0001f)return;
    Frame base=a.stage();
    for(int i:{0,1}){
        auto& leg=a.pose.leg[i];
        float sign=i?1.f:-1.f;
        float yaw=i?yaw1:yaw0;
        float lift=i?lift1:lift0;
        Ax deck=basis(DEG*yaw);
        V q=sunDeck()+deck(-.153f*sign,0,.305f*sign);
        float toe=yaw-sign*16.f;
        Ax rot=basis(DEG*toe);
        auto height=[&](V v){return p.mantle(v.x,v.z);};
        float dz=(height(q+rot.z*.17f)-height(q-rot.z*.03f))/.2f;
        float dx=(height(q+rot.x*.04f)-height(q-rot.x*.04f))/.08f;
        q.y=height(q)+.101f+lift;
        V st=mirrorX(base.inv(p.root.at(q)-base.o));
        leg.goal=lerp(leg.goal,st,weight);
        V angle={-atanf(dz)/DEG+lift*56.f,toe-bodyYaw,atanf(dx)/DEG};
        leg.angle=lerp(leg.angle,eulFlip(angle),weight);
    }
}
inline void firstRide(Duo& d,const Phoenix& p){
    float to=d.w(350.584f,350.98f,365.234f,365.697f);
    float left=d.s(356.469,357.439);
    float right=d.s(357.263,358.296);
    gripMantle(d.a,p,to,89*right,89*left,
               .212f*arc(right)+.11f*d.h(350.613,350.992,351.329),.183f*arc(left),d.a.angle.y);
}
inline Pose summoning(bool ice){
    Pose p=Move::hover(ice,0);
    p.chest={28,0,-4};p.hips={14,-11,4};p.head={33,-8,-6};
    for(int i:{0,1}){
        int s=2*i-1;
        p.arm[i]={{-.136f*s,-.126f+.041f*s,.303f},{.59f*s,-.92f,-.36f},.02f,-37,21,.88f};
    }
    p.wind=.827f;return p;
}
inline void kindle(Duo& d,const Phoenix& p){
    using namespace Move;
    float b=d.b;
    Player &l=d.a,&r=d.beta;
    V at=rail(b,{{343,{-3.377,.581,0},{-2.57,.09,0}},
            {344.69,{-5.49,.131,-.319},{-.39,-.27,-.73}},
            {346.54,{-5.848,-1.698,-1.476},{-.09,-1.419,-.44}},
            {347.56,{-5.781,-2.277,-2.123},{.114,.569,-1.11}},
            {349.19,{-5.417,1.839,-5.811},{.33,1.38,-2.447}},
            {350.47,{-4.961,2.12,-8.47},{.419,-1.114,-.55}},
            {351,{-4.441,1.37,-8.471},{.99,-1.48,.72}}});
    float plant=d.s(350.06,351);
    l.origin=lerp(at,p.root.at(sunDeck()),plant);
    l.parent=facing(lerp(Z,p.root.z,plant),lerp(Y,p.root.y,plant));
    l.angle.y=curve(b,{{343,90},{344.391,62,-17},{345.41,25},{346,57},{347,-8,-9},
                  {348.64,-48},{350.317,7,22},{351,11}});
    Pose ignite=summoning(false),draw=airborne(woundUp(false),tuck(false));
    draw.arm[1].reach={.17f,.041f,.182f};draw.head={18,14,9};
    Pose cut=airborne(push(false),leap(false),.91);
    cut.arm[1].reach={.38f,-.489f,.154f};cut.arm[0].reach={-.366f,-.472f,.18f};
    cut.head.x=13;cut.chest={9,-4,4};
    Pose rise=wide(false);rise.arm[1].reach.y=.413f;rise.arm[0].reach.y=.249f;
    Pose wind=airborne(rear(false),chamber(false));wind.head={17,-6,-2};
    l.pose=chain(b,{{343,openFan(false)},{343.684,hover(false,b)},{344.533,ignite},
       {345.183,ignite},{345.671,draw},{345.991,cut},{346.473,rise},
       {347.031,openFan(false)},{347.77,wind},{348.449,leap(false)},{349.071,tuck(false)},
       {349.7,fly(false)},{350.378,wind},{350.79,surf(false,1)},{351,spring(false)}});
    turnOver(l,{curve(b,{{343,2},{344.5,0},{346.93,-13},{347.83,17},{348.33,-27,-172},{349,-192,-314},
              {349.93,-358,-42},{350.47,-368},{351,-360}}),0,
              21*d.h(343,343.83,345.19)-43*d.h(347.317,349.193,350.31)},.809f);
    l.flow={.41f*wave(b*.31f),1.34f-2.61f*d.s(346.73,347.69),1.72f-3.29f*d.s(343.141,344.118)};
    l.lookAt={lerp(l.origin+euler(l.angle)(0,1.233f,.37f),r.origin+Y*1.31f,d.s(345.67,346.47)),.61f};
    float call=d.h(345.438,346.13,347.331);
    focus(l.face,.849f,.77f,.037f+.083f*d.h(343,343.41,344.39)+.937f*call+.42f*d.h(348.1,348.43,349.01),.7f+.431f*call);
    l.face.blink=d.w(343.69,344.49,345.036,345.66)+d.h(348.36,348.93,349.53);
    l.face.wide=.869f*d.h(345.37,345.931,347.12);
}
inline void away(Duo& d,const Phoenix& p){
    using namespace Move;
    float b=d.b;
    Player& r=d.beta;
    V at=rail(b,{{343,{3.377,-.097,0},{2.57,.09,0}},
        {345.33,{5.871,-1.026,1.946},{.05,-.416,1.693}},
        {347.1,{4.713,-1.249,5.931},{-1.612,.861,2.736}},
        {349.47,{.877,.611,9.61},{-1.161,.49,.832}},
        {352.26,{-1.199,.142,12.419},{-.291,-1.12,1.611}},
        {355,{-2.174,-1.841,17.321},{-.09,-.94,1.166}}});
    float blendIn=d.s(353.21,354.793);
    V nose=p.root.at({-.01f,.01f,10.17f});
    V bridge=rail(b,{{354.59,{.19,-.21,10.98},{-.54,.17,-4.179}},
                           {355.473,{-.331,.031,6.362},{-.18,.476,-4.76}}});
    r.origin=lerp(at,lerp(nose,p.root.at(bridge),d.s(354.439,354.793)),blendIn);
    r.pose=chain(b,{{343,openFan(true)},{344.07,flung(true)},{345,tuck(true)},{345.91,fly(true)},
         {348.34,hover(true,b)},{349.81,wide(true)},{351.33,leap(true)},{352.161,hover(true,b)},
         {353.291,airborne(rear(true),hover(true,b))},{354.53,airborne(guard(true),tuck(true))},
         {354.793,fly(true)}});
    r.angle.y=curve(b,{{343,-90},{345,-101},{346.514,-150},{349,-147},{352,-165},{354.793,-180}});
    turnOver(r,{-360*d.s(343.57,346.58),0,34*d.h(343.1,345.13,346.96)+14*d.h(352.31,353.73,354.793)});
    r.flow={-.31f,.781f,.707f};
    r.parent=facing(lerp(Z,p.root.z,blendIn),lerp(Y,p.root.y,blendIn));
    float start=d.s(349,351.746);
    float jump=d.h(352.577,353.631,354.71);
    r.lookAt={lerp(d.a.origin+Y*1.39f,p.beak(),start),.79f};
    focus(r.face,.56f+.341f*d.s(353.37,354.58),.31f,.119f+.294f*jump,.44f+.36f*start);
    r.face.wide=.86f*jump;
    r.face.blink=d.h(346.04,346.23,346.67)+d.h(353.651,353.892,354.061);
    r.face.squint=.48f*d.s(354.06,354.677);
}
inline void crestJump(Duo& d,const Phoenix& p){
    using namespace Move;
    Player& r=d.beta;
    float b=d.b;
    Frame brow=p.crown();
    V horn=brow.at(.034f,.159f,.712f)*p.scale;
    V over=horn+V{.151f,.173f,.093f};
    V launch=rail(b,{{354.59,{.19,-.21,10.98},{-.54,.17,-4.179}},
            {355.473,{-.331,.031,6.362},{-.18,.476,-4.76}},
            {356.17,{-.108,.492,3.614},{.47,.62,-2.85}},
            {356.5,over,{1.27,.79,-.95}},
            {357.27,{2.69,3.076,1.69},{4.32,1.559,-1.97}},
            {358.04,{6.017,3.64,.377},{3.61,-.23,-1.68}},
            {358.65,{8.226,2.903,-.481},{2.41,-1.717,-.76}},
            {359,{8.764,2.31,-.667},{-.12,-2.64,-.39}}});
    float land=d.s(357.87,359);
    r.origin=lerp(launch,runOnSun(p,b)+Y*(.037f*d.s(359,358.653)),land);
    Pose dart=dive(true);
    dart.arm[1].grip=.171f;
    Pose bound=airborne(leap(true),tuck(true),.717f);
    bound.chest={7,16,-7};bound.hips={-4,8,7};bound.head={-11,17,-9};
    bound.arm[1]={{.08f,.623f,.04f},{.89f,0,-.47f},.07f,14,27,1};
    bound.arm[0]={{-.44f,.077f,-.273f},{-.66f,.81f,.27f},.29f,16,21,.581f};
    Pose unlatch=wide(true);unlatch.head={16,9,-8};
    Pose landPose=airborne(surf(true,-1),fly(true),.747f);
    r.pose=chain(b,{{354.889,fly(true)},{355.43,dart},{355.972,tuck(true)},
             {356.411,bound},{356.607,bound},{357.14,tuck(true)},{357.62,unlatch},
             {358.186,fly(true)},{358.697,landPose},{359,spring(true)}});
    r.angle.y=curve(b,{{354.8,180},{355.93,168},{356.531,113,-64},{357.593,22,-97},{358.47,-67,-69},{359,-95}});
    turnOver(r,{curve(b,{{355.2,0},{355.81,44,167},{356.441,171,142},{356.799,217,148},
                  {357.427,347,138},{357.874,373},{358.56,356},{359,360}}),
             0,11*d.h(355.81,356.59,356.943)-57*d.h(356.98,357.684,358.974)},.856f);
    mount(r,p.root);
    d.strike(true,p.root.at(horn),d.w(356.079,356.428,356.549,356.836));
    r.flow={.769f,-.09f,-1.78f+2.37f*d.s(355.36,355.931)};
    r.lookAt={lerp(p.beak(),p.helm(1,.94f),d.s(356.461,357.331)),.63f};
    focus(r.face,.94f,.766f,.146f+.579f*d.h(356.147,356.465,357.154),.824f);
    r.face.blink=.74f*d.h(356.534,356.761,357.067);
    r.face.wide=.671f*d.h(357.39,357.823,358.983);
}
inline void crossingWing(Duo& d,const Phoenix& p){
    using namespace Move;float b=d.b;
    Player& r=d.beta;
    float phase=b-359.5f;
    Pose stride=sprint(true,phase,.936f,.19f+.81f*d.w(360.21,361.669,362.87,364.16));
    stride.leg[0].charge=.537f;stride.leg[1].charge=.621f;
    Pose sail=airborne(wide(true),leap(true));
    sail.chest={27,-19,23};sail.head={18,19,12};sail.arm[1].reach={.29f,.063f,.321f};
    Pose slip=skid(true);
    slip.leg[1].charge=.79f;slip.arm[1].charge=1;
    Pose dive0=fly(true);dive0.head={-11,1,4};
    r.pose=chain(b,{{359,spring(true)},{359.18,fold(true)},{359.472,stride},{361.052,stride},
             {361.52,sail},{361.947,tuck(true)},{362.35,dive0},{362.68,slip},{362.967,stride},
             {364.114,stride},{364.525,slip},{365,spring(true)}});
    Pose brace=r.pose;
    brace.leg[1].goal={.024f,.092f,.056f};brace.leg[1].angle={-17,8,2};
    brace.leg[0].goal={-.113f,.371f,-.482f};brace.leg[0].angle={63,-11,0};
    r.pose=blend(r.pose,brace,d.w(359,359.156,359.21,359.381));
    float phaseTurn=d.s(361.273,362.851);
    float edge=d.h(360.96,361.89,362.768);
    V o=runOnSun(p,b);
    r.origin=o;
    r.angle.y=curve(b,{{359,-95},{359.98,-103},{361.14,-86},{362.08,-77},{363.5,-99},{364.83,-92}});
    turnOver(r,{3*edge,-360*phaseTurn,-46*edge+16*d.h(363.13,363.66,364.81)},.719f);
    mount(r,p.root);
    for(int leg:{0,1}){
        float s=2*leg-1;
        float q=fract(phase+.5f*(1-leg)+.079f)-.079f;
        float k=band(-.076f,.0f,.205f,.366f,q);
        k*=d.w(359.26,359.47,361.031,361.29)+d.w(362.789,362.98,364.044,364.384);
        if(k<.012f)continue;
        float when=b-q;
        V at=featherRoad(p,when);
        V delta=featherRoad(p,when+.17f)-featherRoad(p,when-.17f);
        float slope=clamp(atan2f(delta.y,-delta.x),-.614f,.95f);
        float lean=ss(361,359,b);
        V pos=at+V{.0f,.093f+.03f*lean,.069f*s};
        auto& step=r.pose.leg[leg];
        step.angle.x=lerp(step.angle.x,-slope/DEG,k);
        d.boot(true,p.root.at(pos),k,leg);
    }
    r.flow={.823f,-.317f,-1.831f};
    focus(r.face,.89f,.747f,.103f+.181f*d.h(361,361.927,362.34)+.31f*d.h(364.418,365,365.67),.73f);
    r.face.smile=.53f*d.w(359.23,360.079,361.29,362.67);
    r.face.blink=d.h(361.761,361.992,362.219);
    r.lookAt={p.root.at(sunDeck()+Y*1.16f),.61f};
}
inline void astride(Duo& d,const Phoenix& p){
    using namespace Move;
    float b=d.b;
    Player& l=d.a;
    Pose lead=conjure(false,.37f);
    lead.chest.x=11;lead.arm[1].reach={.18f,.046f,.377f};
    Pose stoop=spring(false);stoop.chest.y=5;
    Pose sweep=hook(false);
    sweep.arm[1].reach={-.427f,.079f,.49f};
    sweep.arm[1].grip=.07f;sweep.chest.y=-44;
    Pose open=surf(false,-1);open.arm[1].reach={.434f,.063f,.261f};open.arm[1].charge=.983f;
    l.origin=sunDeck();
    l.angle.y=curve(b,{{351,11},{352.94,1},{355.21,-14},{356.77,16,40},
                       {358.73,96},{360.33,63},{361.39,104},{362,116},{363.46,67},{365.3,92}});
    l.pose=chain(b,{{351,spring(false)},{351.45,surf(false,.41f)},{352.09,lead},
       {353.13,wide(false)},{353.769,stoop},{354.49,surf(false,.89f)},{355.61,stoop},
       {356.426,duck(false)},{357.11,guard(false)},{358.336,surf(false,-1)},
       {359.54,open},{360.53,woundUp(false)},{361.09,sweep},{361.79,push(false)},
       {362.817,guard(false)},{363.897,rear(false)},{364.721,fold(false)},{365,spring(false)}});
    // The outer foot pivots, but stays on the bird during the turn.
    if(b>351&&b<364.71f){
        float stay=d.w(351.0,351.97,363.91,364.71);
        for(int i=0;i<2;i++){
            auto& leg=l.pose.leg[i];
            float pivot=d.s(356.3,358);
            V goal=i?V{.18f,.162f-.063f*pivot,.357f}:V{-.187f,-.024f-.083f*pivot,-.317f};
            leg.goal=lerp(leg.goal,goal,stay);
        }
        l.pose.pelvis.y=min(l.pose.pelvis.y,.729f);
        V reach=l.pose.leg[0].goal;
        reach.y-=.157f*(1-stay);
        l.pose.leg[0].goal=reach;
    }
    l.flow=euler(l.angle).inv({-.361f,.16f,-1.671f});
    l.pose.wind+=.38f;
    l.pose.leg[0].goal.y-=.17f*d.s(363.75,364.93);
    mount(l,p.root);
    l.lookAt={d.beta.origin+Y*.94f,.759f};
    float shout=d.h(352.164,352.941,353.821)+d.h(360.481,361.192,362.41);
    focus(l.face,.924f,.797f,.063f+.814f*shout,.91f);
    l.face.smile=.84f*d.h(350.996,351.836,352.571);
    l.face.wide=.81f*d.h(356.254,356.879,357.761)+.38f*d.h(362.031,362.82,363.57);
    l.face.blink=d.h(356.061,356.302,356.617)+d.h(359.61,359.871,360.079);
}
inline void dawn(Duo& d){
    float b=d.b;
    d.realm=CORONA;
    Phoenix p=sunbird(b);
    if(b<354.793f)away(d,p);
    else if(b<359)crestJump(d,p);
    else crossingWing(d,p);
    if(b<351)kindle(d,p);else astride(d,p);
    firstRide(d,p);
}
inline void dawnNotes(){
    track.add(343,TURN,1,.943f,LCORE);
    track.add(344.5,THRUM,1,.721f,LHAND);
    track.add(345.5,AIR,1,.813f,LBACK);
    track.add(346,CAST,1,1.137f,LHAND);
    track.add(346.5,CHIME,1,.871f,LBACK);
    track.add(347,CALL,1,1.059f,LCORE);
    track.add(348,WING,1,1.18f,LCORE);
    track.add(349,TURN,1,.714f,LCORE);
    track.add(349.5,THRUM,1,.66f,LHAND);
    track.add(350.5,AIR,1,.717f,LFOOT);
    track.add(351,STEP,1,1.169f,LFOOT);
    track.add(351,WING,1,.96f,LCORE);
    track.add(352,RING,1,.849f,LHAND);
    track.add(353.5,AIR,-1,.71f,RHAND);
    track.add(354,RING,-1,.446f,RHAND);
    track.add(354.5,WING,1,.83f,LCORE);
    track.add(355,AIR,-1,.82f,RHAND);
    track.add(355.5,TURN,-1,.71f,RCORE);
    track.add(356.5,HIT,-1,1.166f,RHAND,{},Y);
    track.add(357.5,TURN,-1,.559f,RFOOT);
    track.add(358,WING,1,.67f,LCORE);
    track.add(358.54,AIR,-1,.638f,RHAND);
    track.add(359,STEP,-1,.754f,RFOOT);
    for(float v:{359.5f,360.f,360.5f,361.f,363.f,363.5f,364.f,364.5f})
        track.add(v,STEP,-1,v==364.5f?.513f:.32f,fract(v)>.01f?RFOOT:RHEEL);
    track.add(360.5,AIR,1,.427f,LHAND);
    track.add(361,CAST,1,.52f,LHAND);
    track.add(361.5,AIR,-1,.35f,RCORE);
    track.add(362,TURN,-1,.39f,RFOOT);
    track.add(362.684,STEP,-1,.491f,RFOOT);
    track.add(364.87,THRUM,-1,.59f,RHAND);
}
}
