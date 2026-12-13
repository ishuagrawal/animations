#pragma once
#include "descent.hpp"

namespace Score {
// Surface coordinates in the rotating dial. The first and second supports
// stay independent so a pivot can release a heel before the ball of the foot.
inline void soleAt(Player& a,const Frame& f,int leg,V toe,float yaw,float pitch,float load=1){
    if(load<.0001f)return;
    float off=clamp(pitch,-45.f,85.f);
    float boat=off>=0?.171f:-.057f;
    float h=cosf(rad(off))*.091f+sinf(rad(off))*boat;
    V pad=toe+Y*h;
    float flatAngle=(a.ice?1.f:-1.f)*yaw;
    auto& foot=a.pose.leg[leg];
    foot.angle=lerp(foot.angle,V{off,flatAngle,0},load);
    auto& old=a.ankles[leg];
    float total=old.amount+(1-old.amount)*load;
    old={lerp(old.p,f.at(pad),load/total),total};
    // When the knee lifts, keep the leg solver from treating it as support.
    foot.goal.y=lerp(foot.goal.y,pad.y,load);
}
inline float finHeight(float b,int j){
    float v=std::abs(j);
    float height=1.391f-.13f*v-.018f*sq(v);
    float lift=ss(428.057f+v*.231f,429.157f+v*.277f,b);
    return height*lift*(1+.057f*pulse(428.973f+v*.236f,429.167f+v*.271f,429.59f+v*.24f,b));
}
inline V finTop(float b,int j=0){
    return {-.031f+j*.073f,finHeight(b,j),-.27f+j*.311f};
}
inline V iceBase(float b,int j){return V{-.031f+.037f*j,-.011f,-.27f+.169f*j};}
inline V kneeHand(bool ice){return ice?V{-.881f,.061f,.39f}:V{.876f,.061f,-.493f};}
inline Pose kneesBent(bool ice){
    using namespace Move;
    Pose load=touchdown(ice);
    load.pelvis.y=ice?.281f:.311f;load.pelvis.z=.063f;
    load.hips={14,-27,4};load.chest={49,-29,-21};load.head={11,36,-16};
    load.arm[1]={{.191f,-.576f,.143f},{.77f,-.09f,.36f},.143f,-16,0,.95f};
    load.arm[0]={{-.334f,.141f,-.294f},{-.813f,.263f,-1},.247f,13,23,.716f};
    if(ice){
        load.chest={52,31,14};load.head={16,-21,3};
        load.arm[0]={{-.193f,-.546f,.117f},{-.57f,-.19f,.71f},.089f,-17,0,1};
        load.arm[1]={{.366f,.174f,-.351f},{.83f,.41f,-.67f},.147f,9,14,.791f};
    }
    return load;
}
inline Pose pairBlow(bool ice){
    Pose a=Move::punch(ice).mirror();
    a.pelvis.y=.671f;a.pelvis.z=.086f;
    a.chest.x=21;a.chest.y=53;
    a.arm[1].grip=ice?.143f:.889f;a.arm[1].reach={.196f,-.206f,-.294f};
    a.arm[0].grip=.971f;a.arm[0].bend=0;a.arm[0].charge=1;
    a.arm[0].reach={-.083f,.04f,.524f};
    a.leg[1]={{.166f,.091f,.392f},{0,6,0},{.33f,.19f,1}};
    a.leg[0]={{-.172f,.116f,-.424f},{17,-23,0},{-.42f,-.9f,.91f}};
    return a;
}
inline void plantPair(Player& a,const Frame& f,float b){
    bool ice=a.ice;
    float s=ice?-1.f:1.f;
    float back=ss(426.997f,427.59f,b);
    float up=ice?ss(427.82,428.314,b):ss(428.17,428.529,b);
    float launch=ice?ss(428.019,428.363,b):ss(428.281,428.641,b);
    V mark=stepMark(ice)*-1;
    float release=1-launch;
    soleAt(a,f,0,mark+V{.432f*s,0,.206f},s*27.f,18*(1-back)+37*up,1-up);
    soleAt(a,f,1,mark-V{.409f*s,0,.17f},-s*6.f,20*launch,release);
}
inline void brace(Duo& d,bool ice,const Frame& f){
    Player& a=ice?d.beta:d.a;
    float b=d.b;
    plantPair(a,f,b);
    float plant=d.w(427.043,427.371,ice?427.803f:427.581f,ice?428.207f:428.1f);
    d.strike(ice,f.at(kneeHand(ice)),plant,ice?0:1);
}
inline void overTheIce(Duo& d,Frame f){
    using namespace Move;auto& a=d.a;
    float b=d.b;
    Pose gather=fold(false);gather.chest={16,16,3};gather.pelvis.y=.479f;gather.head.x=23;
    gather.arm[0].reach={-.241f,-.194f,-.391f};
    Pose leapUp=leap(false);
    leapUp.arm[0]={{-.173f,.337f,.417f},{-1,.071f,.47f},.031f,-13,0,.413f};
    leapUp.arm[1].reach={.411f,.034f,-.218f};
    Pose arabesque=wide(false);
    arabesque.pelvis.y=.809f;
    arabesque.leg[0]={{-.174f,.251f,-.637f},{71,-19,6},{-.37f,-.09f,1},.961f};
    arabesque.leg[1]={{.289f,.476f,.733f},{26,19,13},{.367f,.63f,.13f},.614f};
    arabesque.chest={7,7,4};arabesque.hips={-9,14,6};
    arabesque.head={-26,-19,14};
    arabesque.arm[0]={{-.007f,.624f,.061f},{-1,.413f,-.271f},.057f,23,0,.276f};
    arabesque.arm[1]={{.431f,-.214f,.137f},{.413f,-.981f,.26f},.197f,-13,19,.69f};
    Pose curl=airborne(hook(false),tuck(false));curl.chest={36,16,-14};
    Pose floatOut=airborne(wide(false),chamber(false));floatOut.head.x=14;
    Pose down=touchdown(false);down.arm[0].reach.y=.453f;down.head.x=-9;
    Pose coil=rear(false);coil.chest={17,-62,14};coil.pelvis.y=.577f;
    coil.arm[0].charge=1;coil.arm[0].reach={-.19f,.023f,-.337f};
    Pose recover=guard(false);recover.chest={31,43,-33};recover.pelvis.y=.441f;
    a.pose=chain(b,{{427,touchdown(false)},{427.336,kneesBent(false)},{427.651,kneesBent(false)},
          {428.013,guard(false)},{428.321,gather},{428.745,leapUp},{429.016,airborne(leapUp,tuck(false))},
          {429.363,arabesque},{429.671,arabesque},{430.074,curl},{430.347,floatOut},
          {430.563,down},{430.755,coil},{430.992,pairBlow(false)},{431.25,recover}});
    float yaw=curve(b,{{427,-90},{427.613,-104},{428.129,-83},{428.573,-99},
                  {429.29,-87},{429.604,-91},{430.026,-39,219},{430.453,103,87},
                  {430.754,123},{431,90}});
    float turn=curve(b,{{427,0},{428.46,0},{428.811,44,131},
                  {429.421,163,173},{429.63,196,147},{430.071,294,236},{430.474,351,77},{430.796,360}});
    float twist=curve(b,{{427,0},{428.334,-13},{428.916,31},{429.473,-4},
                         {429.956,-23},{430.516,0}});
    Ax ax=f.yaw(rad(yaw)).pitch(rad(turn)).roll(rad(twist));
    a.parent=ax;
    a.angle={};
    V prep=-stepMark(false)+V{.131f*d.h(427.34,428.29,428.75)-.237f*d.s(428.314,428.719),0,-.141f*d.s(427.49,428.416)};
    V centre=rail(b,{{428.267,{1.34,.538,-.134},{-.843,1.273,-.41}},
                  {428.746,{.793,1.479,-.326},{-1.21,2.21,-.37}},
                  {429.224,{.214,2.254,-.557},{-1.387,1.039,-.13}},
                  {429.503,{-.094,2.427,-.417},{-1.431,0,.297}},
                  {430.033,{-.96,1.914,-.289},{-1.39,-2.173,.223}},
                  {430.57,{-1.386,.711,-.071},{.41,-1.497,.34}}});
    float free=d.s(428.286,428.727);
    V before=f.at(prep)+ax(mirrorX(a.pose.pelvis));
    freeBody(a,lerp(before,f.at(centre),free),ax);
    float invert=d.w(428.941,429.339,429.669,430.046);
    float attach=d.w(429.166,429.341,429.676,429.917);
    V cap=f.at(finTop(b)+V{0,.051f,0});
    if(invert>0)a.origin=lerp(a.origin,wristRoot(a,cap,0),invert);
    d.strike(false,cap,attach,0);
    brace(d,false,f);
    V finish=rail(b,{{430.29,{-1.374,.51,-.184},{-.11,-2.314,.133}},{430.54,{-1.379,0,-.081},{0,0,.19}},
                       {430.737,{-1.224,0,-.011},{.939,0,.391}},{431,{-.91,0,.028},{}},{431.28,{-1.02,0,-.067},{}}});
    a.origin=lerp(a.origin,f.at(finish),d.s(430.261,430.549));
    float plant=d.s(430.218,430.534);
    float come=d.s(430.49,430.98);
    soleAt(a,f,0,{-1.613f+.114f*come,.067f*arc(come),-.199f},-17,18*come,plant);
    soleAt(a,f,1,{-1.021f+come*.557f,.19f*arc(come),.047f+.173f*come},9,0,d.s(430.381,430.668));
    float vol=d.h(427.297,427.663,428.081)*.361f+d.h(428.333,428.713,429.07)*.613f
            +d.h(429.01,429.461,429.876)*.41f+d.h(430.446,431.041,431.54);
    focus(a.face,.926f,.853f,.069f+.849f*vol,.969f);
    a.face.blink=d.h(427.193,427.453,427.717)+d.h(429.739,430.06,430.248);
    a.face.wide=.733f*d.h(427.733,428.107,428.487);
    a.flow=ax.inv(f({.19f+1.641f*d.w(428.267,428.816,430.03,430.827),
                1.26f*d.s(427.731,427)-1.31f*d.h(428.49,428.943,429.411)+d.h(429.57,430.383,430.841),
                 -.743f+.949f*wave(b*.391f)}));a.pose.wind+=.21f;
}
inline void iceSlide(Duo& d,Frame f){
    using namespace Move;auto& a=d.beta;
    float b=d.b;
    Pose wind=skid(true);wind.chest={36,31,11};wind.arm[1].reach={.173f,.227f,-.379f};
    wind.arm[0].reach={-.34f,-.217f,.194f};
    Pose low=duck(true);low.pelvis.y=.314f;low.chest={61,49,26};low.head={17,-21,11};
    low.arm[1]={{.183f,-.31f,.306f},{.41f,.781f,.23f},.16f,-29,11,1};
    low.arm[0]={{-.317f,.23f,-.317f},{-.87f,.314f,-.341f},.13f,31,-14,.913f};
    Pose sweep=scythe(true,.73f);sweep.pelvis.y=.339f;sweep.head={-13,3,-16};
    sweep.arm[1].bend=0;sweep.arm[1].grip=.07f;
    Pose spin=skid(true).mirror();spin.chest={46,39,-27};spin.pelvis.y=.327f;spin.head={-19,7,-9};
    spin.arm[0].reach={-.311f,-.471f,.173f};spin.arm[0].bend=0;
    Pose up=surf(true,.63f);up.pelvis.y=.593f;up.arm[1].reach={.174f,.341f,.311f};
    Pose wait=rear(true);wait.chest={19,-41,-17};wait.head.y=16;wait.pelvis.y=.579f;
    Pose recoil=guard(true);recoil.pelvis.y=.511f;recoil.chest={-11,-31,-19};recoil.head={-31,11,7};
    a.pose=chain(b,{{427,touchdown(true)},{427.372,kneesBent(true)},{427.639,kneesBent(true)},
        {428.008,wind},{428.29,low},{428.679,skid(true)},{429.016,sweep},{429.51,low},{429.993,spin},
        {430.413,up},{430.718,wait},{430.994,pairBlow(true)},{431.281,recoil}});
    float yaw=curve(b,{{427,90},{427.633,121},{428.161,81},{428.623,31,-193},{429.086,-36,-89},
                      {429.58,-49},{430.074,-117},{430.627,-73},{431,-90}});
    a.angle.y=yaw;a.parent=f;
    V over=rail(b,{{427,-stepMark(true),{}},{427.723,{-1.363,0,.171},{.41,0,.215}},
                 {428.419,{-1.073,0,.496},{.713,0,.891}},{428.923,{-.381,0,.944},{1.816,0,.414}},
                 {429.479,{.493,0,.937},{1.411,0,-.423}},{430.16,{1.419,0,.49},{.69,0,-.91}},
                 {430.43,{1.497,0,.257},{0,0,-.59}},{430.79,{1.269,0,.111},{-1.919,0,-.31}},
                 {431,{.924,0,.029},{}},{431.369,{1.17,0,.084},{}}});
    a.origin=f.at(over);
    brace(d,true,f);
    if(b>427.974f&&b<430.799f){
        float gliss=d.w(428.033,428.294,430.298,430.681);
        float k=d.s(428.331,429.933);
        float wheel=d.h(428.44,429.019,429.64);
        V push={.291f-.547f*k,0,.167f+.137f*wheel};
        V pass=V{-.494f+.864f*k,0,-.175f-.057f*wave(k)};
        V leg=lerp(over+pass,over+V{.786f,.143f,.1f},wheel);
        soleAt(a,f,0,over+push,-21,19+16*wheel,gliss);
        soleAt(a,f,1,leg,17,9-14*wheel,gliss);
        V hand=over+V{-.349f,.061f,.307f};
        d.strike(true,f.at(hand),d.w(428.697,428.917,429.391,429.747),1);
        d.strike(true,f.at(over+V{-.104f,.061f,-.196f}),d.w(429.635,429.861,429.986,430.17),0);
    }
    float plant=d.s(430.3,430.673),shift=d.s(430.496,430.973);
    if(plant>.003f){
        soleAt(a,f,0,{1.61f-.116f*shift,.071f*arc(shift),-.127f},-29,17*shift,plant);
        soleAt(a,f,1,{.969f-.421f*shift,.161f*arc(shift),.473f-.252f*shift},13,0,plant);
    }
    float vox=.47f*d.h(427.18,427.63,428.36)+.679f*d.h(428.577,429.017,429.67)+d.h(430.583,431.033,431.49);
    focus(a.face,.931f,.87f,.074f+.819f*vox,.98f);
    a.face.blink=d.h(427.137,427.413,427.661)+d.h(429.674,429.997,430.271);
    a.face.wide=.817f*d.h(428.06,428.44,428.813)+.611f*d.h(429.161,429.507,429.917);
    a.flow=a.stage().inv(f({-.317f-1.52f*d.w(428.176,428.801,429.961,430.826)+1.6f*d.s(430.629,431.07),
                     1.16f*d.s(427.71,427)+.613f,.56f*wave(.741f*b)}));a.pose.wind+=.17f;
}
inline void keystone(Duo& d){
    float b=d.b;d.realm=CORONA;
    Frame f=calendar(b);
    overTheIce(d,f);iceSlide(d,f);
    V tip=f.at(finTop(b));
    d.a.lookAt={lerp(d.beta.stage().at(0,1.076f,0),tip,d.w(427.61,428.041,429.113,429.63)),.671f};
    d.beta.lookAt={lerp(d.a.stage().at(mirrorX(d.a.pose.pelvis)),tip,d.w(427.13,427.89,428.379,429.14)),.73f};
    V p=f.at(.016f,1.217f,-.171f);
    float hit=d.w(430.729,430.981,431.023,431.256);
    d.strike(false,p-f.x*.061f,hit,0);
    d.strike(true,p+f.x*.061f,hit,0);
}
inline void keyNotes(){
    auto c=calendar(431);
    track.add(427.5,STEP,1,.877f,LHAND);
    track.add(427.75,THRUM,-1,.826f,RBACK);
    track.add(428,SURF,-1,.773f,RROOT);
    track.add(428.5,TURN,1,.63f,LROOT);
    track.add(429,CAST,-1,.94f,FIXED,calendar(429).at(finTop(429)));
    track.add(429.5,STEP,1,.71f,LBACK);
    track.add(430,TURN,1,.79f,LCORE);
    track.add(430.5,STEP,1,.91f,LHEEL);
    track.add(431,CRACK,0,1.331f,FIXED,c.at(.016f,1.217f,-.171f),Y);
}
}
