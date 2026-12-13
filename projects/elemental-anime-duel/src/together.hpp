#pragma once
#include "lifeline.hpp"

namespace Score {
// The closing chord grows out of the catch. An exchanged glance and a
// shared intake of breath occupy the rest between the two short attacks.
// The left and right arms use a single spatial constraint until release.
inline V highPoint(){return {-.593f,1.896f,-.273f};}
inline V joined(float b){
    return rail(b,{
        {495,safeHands(),{.091,-.37,-.049}},
        {495.27,{-.717,.947,.243},{.013,-.063,.047}},
        {495.873,{-.684,1.111,.291},{.09,.21,-.081}},
        {496.261,{-.633,1.037,.014},{.041,.014,-1.071}},
        {496.637,{-.623,1.34,-.322},{.056,1.26,-.517}},
        {497,highPoint(),{.027,.471,.116}},
        {497.174,{-.591,1.917,-.241},{.016,-.027,.039}},
        {497.701,{-.609,1.91,-.223},{}}
    });
}
inline V peaceFoot(bool ice,int j){
    if(ice)return j?V{-.319f,0,.088f}:V{.211f,0,-.371f};
    return j?V{-.891f,0,.231f}:V{-1.388f,0,-.184f};
}
inline V sunriseHip(bool ice){return ice?V{-.067f,.921f,-.121f}:V{-1.137f,.919f,.021f};}
inline V bearing(float b,bool ice){
    float s=ice?-1.f:1.f;
    V base=savedHip(ice);
    V mark=sunriseHip(ice);
    float lead=ice?0:.039f;
    return rail(b,{
        {495,base,ice?V{.11f,-.496f,.011f}:V{.171f,-.261f,-.13f}},
        {495.217f+lead,base+V{.016f,-.057f,.016f},V{.026f,.021f,-.006f}},
        {495.833f+lead,base+V{.043f,.114f,-.03f},V{.037f,.227f,-.123f}},
        {496.107f+lead,base+V{.036f,.079f,-.089f},V{-.027f,.049f,-.109f}},
        {496.557f+lead,mark+V{-.046f,-.261f,-.041f},V{.143f,.74f,-.149f}},
        {497,mark+V{.026f*s,.023f,-.066f},V{.051f*s,.048f,-.113f}},
        {497.34,mark+V{.045f*s,.021f,-.079f},V{-.031f*s,-.049f,.009f}},
        {498.17,mark+V{-.046f*s,-.058f,.011f},V{-.049f*s,-.014f,.037f}},
        {498.85,mark+V{-.036f*s,-.032f,.033f},V{.019f*s,.017f,.069f}},
        {499.249,mark+V{-.023f*s,-.052f,.077f},V{.056f*s,-.029f,.034f}},
        {500.399,mark+V{.013f*s,-.026f,.021f},V{.014f*s,.018f,-.013f}},
        {501.477,mark+V{.023f*s,-.013f,-.016f},V{.027f*s,-.007f,.004f}},
        {502.93,mark+V{.081f*s,-.037f,.004f},V{.037f*s,-.012f,.027f}},
        {503.363,mark+V{.093f*s,-.059f,.024f},V{.011f*s,.011f,.013f}},
        {504.8,mark+V{.076f*s,-.016f,.019f},V{-.014f*s,.004f,-.006f}},
        {506.37,mark+V{.057f*s,-.031f,.011f},V{.0f,.008f,-.001f}},
        {507.6,mark+V{.064f*s,-.019f,.009f},{}}
    });
}
inline void stand(Duo& d,bool ice){
    auto& a=ice?d.beta:d.a;
    auto f=calendar(d.b);
    float b=d.b;
    Pose ready=saved(ice);
    Pose fold=ready;fold.chest.x+=7;fold.head.x+=ice?16:21;
    fold.arm[0].reach={-.263f,-.233f,-.279f};
    Pose meet=ready;meet.head={-7,7,ice?-7.f:9.f};
    meet.chest={13,-13,ice?-9.f:13.f};meet.arm[0].reach={-.153f,-.469f,-.157f};
    Pose turn=meet;turn.head={-6,-23,-7};turn.chest={27,-33,-7};
    turn.hips={17,-23,-6};turn.arm[0].reach={-.473f,-.153f,-.247f};
    turn.arm[0].grip=.276f;
    turn.arm[1].pole={.029f,-.794f,-.441f};
    turn.leg[1].pole={.43f,-.12f,1};turn.leg[0].pole={-.47f,-.23f,1};
    Pose come=turn;come.chest={17,-7,-13};come.hips={11,6,-9};
    come.head={-27,13,-13};come.arm[1].pole={-.577f,-.511f,-.671f};
    come.arm[0].reach={-.347f,-.416f,-.131f};come.arm[0].grip=.464f;
    come.wind=.761f;
    Pose high=come;high.chest={-2,5,-14};high.head={-29,17,-11};
    high.arm[1].pole={-.521f,-.146f,-.679f};
    high.arm[1].reach={.173f,.587f,.201f};high.arm[1].grip=.08f;high.arm[1].charge=.371f;
    high.arm[0].reach={-.354f,-.297f,-.344f};high.hips={1,13,-4};
    high.arm[0].pole={-.733f,-.37f,-.813f};high.arm[0].grip=.159f;
    high.wind=1.441f;
    Pose letGo=high;letGo.chest={-3,4,7};letGo.head={-31,9,3};
    letGo.hips={-6,-11,4};letGo.arm[1].reach={.024f,.586f,.189f};
    letGo.arm[1].pole={-.147f,.117f,-1};letGo.arm[1].grip=.013f;
    letGo.arm[1].twist=-61;letGo.arm[1].bend=-13;
    letGo.arm[1].charge=.041f;
    letGo.arm[0].reach={-.519f,-.147f,-.149f};
    letGo.wind=1.779f;
    Pose trail=letGo;trail.chest={7,-13,16};trail.hips={7,-9,4};
    trail.head={-19,-11,-19};
    trail.arm[1].reach={-.197f,.387f,.419f};trail.arm[1].bend=-17;
    trail.arm[1].twist=-93;trail.arm[1].pole={-.76f,-.19f,-.67f};
    trail.arm[0].reach={-.427f,-.233f,-.267f};trail.wind=.879f;
    Pose brace=trail;brace.chest={-13,-11,-13};brace.hips={-3,-16,9};
    brace.head={-17,9,-9};brace.arm[1].reach={-.377f,.111f,.291f};
    brace.arm[1].pole={.846f,-.296f,.703f};brace.arm[1].grip=.196f;
    brace.arm[0].reach={-.319f,-.361f,-.106f};brace.wind=2.103f;
    Pose dawn=brace;dawn.chest={-2,7,4};dawn.hips={-4,-7,2};
    dawn.head={-11,14,4};dawn.arm[1].reach={.044f,-.317f,.314f};
    dawn.arm[1].pole={.317f,-.413f,-.871f};
    dawn.arm[1].grip=.176f;dawn.arm[1].bend=-4;dawn.arm[1].twist=-33;
    dawn.arm[0].reach={-.103f,-.53f,-.075f};dawn.wind=.57f;
    Pose still=dawn;still.chest={4,17,-1};still.hips={4,3,-3};
    still.head={-3,21,ice?9.f:-4.f};still.arm[1].reach={.046f,-.531f,.113f};
    still.arm[1].grip=.21f;still.arm[1].twist=-13;still.wind=.277f;
    Pose gift=still;gift.chest={9,21,1};gift.head={14,18,-11};
    gift.hips={6,9,-6};gift.arm[1].grip=.017f;
    gift.arm[1].reach={.193f,-.284f,.337f};gift.arm[1].charge=.057f;
    gift.arm[1].pole={.26f,-.541f,-1};gift.arm[0].reach={-.141f,-.53f,.087f};
    Pose last=gift;last.chest={-2,13,-3};last.head={-13,7,-6};last.hips={-1,4,-4};
    last.arm[1].reach={.183f,-.303f,.376f};last.arm[0].reach={-.131f,-.546f,-.027f};
    last.wind=.194f;
    float lag=ice?.113f:0;
    a.pose=chain(b,{{495,ready},{495.263,fold},{495.81,meet},{496.229,turn},
         {496.644,come},{497.141,high},{497.791,letGo},{498.611f+lag,trail},
         {499.287f+lag,brace},{500.763f+lag,dawn},{501.577f+lag,still},
         {502.091f+lag,still},{503.383f+lag,gift},{504.031f+lag,gift},{505.913f+lag,last},{507,last}});
    float windDown=d.s(499.413,501.277);
    float air=wave(.493f*d.sec+(ice?.19f:.47f))+.159f*wave(1.003f*d.sec);
    a.pose.chest.x-=windDown*air*2.17f;
    a.pose.arm[0].reach.z+=.043f*windDown*wave(d.sec*.437f+.463f*lag);
    float yaw=curve(b,{{495,90},{495.464,ice?86.f:96.f},{495.891,91,11},{496.39,133,117},
            {497,161,11},{497.643,171,21},{498.639,189},{499.643,177,-7},{501.117,166,-14},
            {502.331,143,-11},{503.341,133},{504.331,136,7},{506.351,157},{507.319,161}});
    V hip=bearing(b,ice);
    freeBody(a,f.at(hip),f.yaw(rad(ice?-yaw:yaw)));
    // Separate the elbows in dial space as the local left and right
    // axes turn with the backs. Otherwise the bend can flip through
    // the opposite wrist halfway up the spiral.
    float keep=d.w(495.94,496.266,497.416,497.933);
    float raise=d.s(496.621,497.072);
    float side=ice?1.f:-1.f;
    V away=a.stage().inv(f(side*(.283f+.66f*raise),-1.031f+.776f*raise,.117f+.431f*raise));
    auto& elbow=a.pose.arm[1].pole;
    elbow=lerp(elbow,ice?away:mirrorX(away),keep);
    for(int j:{0,1}){
        float u=j?d.s(496.477,497.161):d.s(495.86,496.46);
        V p=lerp(savedFoot(ice,j),peaceFoot(ice,j),u);
        p.y=arc(u)*(j?.091f:.151f);
        float pitch=(j||ice?0:19)*(1-u)+(j?9:23)*arc(u);
        float turn0=j?ice?11:14:ice?-31:-23;
        float direction=turn0+(ice?-1:1)*(90-yaw);
        // A boot can pivot once the heel unloads. Leave a little turnout
        // at the end so neither knee has to rotate through the planted foot.
        float wheel=d.s(j?496.277:495.691,j?497.207:496.591);
        float toe=(j?-157.f:-187.f)*(ice?1.f:-1.f);
        direction=lerp(direction,toe-(ice?-yaw:yaw),wheel);
        soleAt(a,f,j,p,direction,pitch);
    }
}
inline V vessel(float b){
    float h=.12f*ss(504.109,506.17,b)+.013f*wave(music.sec(b)*.79f);
    return {-.583f,1.136f+h,-.326f-.057f*ss(503,504.317,b)};
}
inline void sunrise(Duo& d){
    d.realm=CORONA;
    float b=d.b;
    auto f=calendar(b);
    stand(d,false);stand(d,true);
    float share=d.s(497.757,497.194);
    float kink=d.s(495.963,496.947);
    V across=unit(X+V{0,.021f,.407f}*d.h(495.344,496.464,497.196));
    V outward=unit(lerp(Z-Y*.137f,Z+Y*.317f,kink));
    interlock(d,f.at(joined(b)),across,outward,share,d.s(497.496,497.143));
    float offer=d.s(502.18,503.207);
    float past=d.s(495.313,495);
    for(auto a:{&d.a,&d.beta}){
        bool ice=a->ice;
        float s=ice?-1.f:1.f;
        auto& e=a->face;
        float strain=d.h(496.157,497.037,497.917);
        float push=d.h(498.634,499.33,500.461);
        float breath=d.h(495.063,495.386,495.941)+.579f*d.h(499.761,500.473,501.717);
        float nod=d.h(495.617,495.966,496.341);
        float answer=ice?d.s(502.521,503.077):d.s(501.463,502.114);
        float lookDown=d.w(503.017,503.433,504.049,505.427);
        float glance=ice?d.w(502.071,502.637,503.283,503.546):d.w(500.996,501.629,502.876,503.497);
        V peer=bearing(b,!ice)+Y*.647f;
        V source={.21f,3.75f,-7};
        V sight=lerp(peer,source,d.s(495.871,496.549)*(1-glance));
        sight=lerp(sight,vessel(b)+.096f*Y,lookDown);
        a->lookAt={f.at(sight),.891f-.31f*strain-.16f*d.h(498.62,499.23,500.1)};
        float release=d.h(495.497,495.796,496.274);
        focus(e,.081f+.53f*strain+.16f*push+.132f*past,
              .219f*past+.367f*strain+.031f*breath,
              .041f+.253f*past+.237f*breath+.671f*strain+.067f*push+
              (ice?.153f:.126f)*glance*(1-answer),.141f+.173f*past+.673f*strain+.179f*offer);
        e.smile=-.18f*past-.343f*breath+.49f*release-.53f*strain+
                 answer*(ice?.946f:.863f)*(1-.37f*lookDown);
        e.side=(ice?-.59f:.77f)*(release+answer);
        e.wide=.327f*past+.263f*breath+.236f*release+.379f*glance*(1-answer)+.157f*lookDown;
        e.squint=.49f*strain+.611f*push+.29f*answer;
        e.blink=ice?d.h(495.79,496.01,496.207)+d.h(496.453,496.657,496.943)+
             d.h(499.004,499.289,499.643)+d.h(501.733,501.943,502.176)+d.h(503.219,503.461,503.706)
            :d.h(494.457,494.827,495.294)+d.h(495.824,496.007,496.263)+d.h(498.893,499.11,499.764)
             +d.h(501.137,501.234,501.407)+d.h(503.11,503.269,503.409);
        a->pose.head.x+=nod*(ice?16:11)-4*glance;
        float draw=d.h(496.35,497.18,498.21);
        float lift=d.h(496.41,497.71,499.297);
        V wind=f(-.17f-1.f*past+.617f*s*draw-.377f*wave(.413f*d.sec),
                 .217f+.119f*past+.617f*lift+.419f*push,
                 .527f*wave(b*.671f)+1.63f*push+.717f*lift);
        a->flow=a->stage().inv(wind);
        if(offer>0){
            V pin=vessel(b)+V{-s*.092f,-.041f,s*.036f};
            d.strike(ice,f.at(pin),offer);
            a->offer=offer;
        }
    }
}
inline void sunriseNotes(){
    track.add(496.125f,TURN,0,.421f,MEET);
    track.add(496.5f,STEP,1,.437f,LHEEL);
    track.add(497,THRUM,0,1.171f,MEET);
    track.add(497.5f,AIR,1,.457f,LHAND);
    track.add(498,WING,-1,.643f,RHAND);
    track.add(499,CHIME,0,1.47f,MEET);
    track.add(503,TAIL,0,.371f,MEET);
}
}
