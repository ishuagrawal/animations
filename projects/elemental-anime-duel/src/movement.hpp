#pragma once
#include "rig.hpp"

// The two sides use a shared vocabulary in a right-handed stage. Turn the
// pelvis and the shoulders independently and solve the limbs only at the end.
namespace Move {
inline Pose blend(Pose a,Pose b,float u){return mixPose(a,b,sat(u));}
inline Pose via(Pose p,Pose a,float start,float peak,float end,float u){
    return blend(p,a,pulse(start,peak,end,u));
}
inline Pose idle(bool ice,float b){
    Pose p;float breath=wave(b*.133f);
    p.pelvis.y+=.006f*breath;
    p.chest={2+breath*.89f,-13,1};p.hips={0,-9,0};p.head={ice?-4.f:3.f,2,-1};
    p.arm[0]={{-.105f,-.54f,-.061f},{-.94,-1,-.84},ice?.21f:.88f,-19};
    p.arm[1]={{.057f,-.521f,.159f},{.71,-1,-.96},ice?.26f:.77f,-14};
    p.leg[1].goal={.152f,.091f,.214f};p.leg[0].goal={-.169f,.091f,-.21f};
    p.wind=.26f+.043f*breath;
    return p;
}
inline Pose set(bool ice,float b=0){
    float bounce=wave(b*.503f);
    Pose p;
    p.pelvis={-.011f,.815f+.012f*bounce,-.033f};
    p.hips={3,-23,-2};p.chest={12+1.9f*bounce,-29,4};p.head={5,1,-3};
    p.arm[0]={{.013f,.01f+.026f*bounce,.237f},{-.42,-.91,-.72},1,-31,0,.18};
    p.arm[1]={{.009f,.009f-.028f*bounce,.436f},{.63,-1,-.23},ice?.17f:.89f,-35,ice?32.f:0.f,.25};
    p.leg[0]={{-.212,.091,-.458},{0,-46,0},{-.71,-.1,1}};
    p.leg[1]={{.153,.091,.438},{0,12,0},{.21,0,1}};
    p.wind=.41f+.061f*bounce;
    return p;
}
inline Pose challenge(bool ice,float u){
    Pose p=idle(ice,u*4);
    p.chest={-3,-31,8};p.hips.y=-18;p.head={-4,4,-8};
    p.arm[1]={{.065f,.174f,.47f},{.76,-1,.16},.067f,-31,-16,.8f};
    p.arm[0]={{-.27f,-.421f,-.157f},{-.89,-.42,-.78},.15f,21,0,.17f};
    p.wind=.48;return p;
}
inline Pose fold(bool ice){
    Pose p=set(ice);
    p.pelvis={-.1,.599,-.228};p.hips={17,-29,-4};p.chest={34,-16,-7};p.head={17,6,-2};
    p.arm[0]={{-.277,-.149,-.351},{-.8,.13,-.65},1,12,0,.98f};
    p.arm[1]={{-.053,-.286,.425},{.54,-.94,-.32},.12f,-24,21,.25};
    p.leg[0].goal={-.165,.091,-.566};p.leg[1].goal={.199,.091,.391};
    p.wind=.91f;return p;
}
inline Pose spring(bool ice){
    Pose p=fold(ice);
    p.pelvis={.01,.5,-.071};p.hips={33,-12,3};p.chest={55,-19,-13};p.head={12,4,-11};
    p.arm[0]={{-.187,.169,-.456},{-.32,.95,-1},1,0,0,.73};
    p.arm[1]={{-.083,-.439,.237},{.77,-1,-.27},.38,-22,12,.33};
    p.leg[0].goal={-.236,.136,-.72};p.leg[0].angle={28,-27,1};
    p.leg[1].goal={.223,.091,.322};
    p.wind=1;return p;
}
inline Pose run(bool ice,float phase,float amount=1,float trailing=0){
    Pose p;
    float beat=fract(phase);
    float bob=cosw(beat*2-.38f);
    float torsion=cosw(beat+.083f);
    p.pelvis={.038f*torsion,.719f-.069f*bob-.061f*amount,.0f};
    p.hips={12.f+18*amount,-23*torsion,-7*wave(beat)};
    p.chest={26.f+amount*26+3*bob,25*torsion,-11*wave(beat+.14f)};
    p.head={4+2.f*bob,-2*torsion,4*wave(beat)};
    p.wind=.68f+.47f*amount;
    for(int i=0;i<2;i++){
        int s=i*2-1;
        float u=fract(beat+.5f*(1-i));
        // Compact contact phase, trailing heel lift and accelerating knee drive.
        float z,y,toe;
        if(u<.313f){
            z=.344f-2.827f*u;y=.091f;toe=29*ss(.23,.32,u);y+=.068f*ss(.23,.32,u);
        }else if(u<.59f){
            float v=ramp(.313,.59,u);
            z=herm(-.541f,-.59f,-.72f,.87f,v);y=herm(.158f,.618f,.50f,.205f,v);toe=lerp(29.f,86.f,ease(v));
        }else if(u<.857f){
            float v=ramp(.59,.857,u);
            z=herm(-.59f,.492f,.77f,.56f,v);y=herm(.618f,.421f,.198f,-.42f,v);
            toe=lerp(86.f,-6.f,ease(v));
        }else{
            float v=ramp(.857,1,u);
            z=herm(.492f,.344f,.25f,-.404f,v);y=herm(.421f,.091f,-.41f,.0f,v);toe=-6*(1-v);
        }
        // As the ankle passes the pelvis the bend plane must travel
        // with the shin. The thigh leads the foot through its recovery.
        float lift=ss(.23,.5,u)*ss(1,.82,u);
        y-=.138f*pulse(.541,.727,.877,u);
        V guide=unit({s*(.113f-.073f*lift),z+.043f,max(.087f,p.pelvis.y-y)});
        p.leg[i]={{.123f*s+.023f*wave(u),y,z},{toe,8.f*s,0},guide};
        float c=cosw(u+.1f);
        V forward={-s*.116f,.175f,.338f};
        V rear={s*.131f,-.204f,-.395f};
        V reach=lerp(forward,rear,.5f+.5f*c);
        reach.y-=.217f*(1-c*c);
        V pole=unit({s*.67f,-.73f,-1.06f});
        p.arm[i]={lerp(reach,V{.144f*s,-.08f+.109f*c,-.546f},trailing),pole,ice?.21f:.91f,-23,0,.53f};
    }
    return p;
}
// The foot stays fixed during support. Once the heel starts lifting,
// keep the ball of the foot on that same mark. Through the airborne phase
// use one continuous spline for ankle and instep, with the bent leg driving
// through early enough for the shin to unfold before the next downbeat.
inline Pose sprint(bool ice,float phase,float amount=1,float trailing=0){
    Pose p=run(ice,phase,amount,trailing);
    float t=fract(phase);
    p.pelvis={.026f*cosw(t+.09f),.851f-.056f*cosw(t*2-.254f),0};
    p.hips={13+7*amount,-16*cosw(t+.062f),-4*wave(t)};
    for(int i=0;i<2;i++){
        int s=i*2-1;
        float u=fract(t+.5f*(1-i));
        const auto roll=[](float f){
            float a=49*ss(.176f,.363f,f),r=a*DEG;
            return V{.344f-2.827f*f+.171f*(1-cosf(r))+.091f*sinf(r),
                     .091f*cosf(r)+.171f*sinf(r),a};
        };
        constexpr float release=.331f;
        const float h=.0001f;
        struct Key{float u;V p,v;};
        const Key path[]={
            {release,roll(release),(roll(release+h)-roll(release-h))/(2*h)},
            {.437f,{-.674f,.356f,73},{-.846f,2.33f,237}},
            {.553f,{-.593f,.572f,89},{2.47f,.611f,-91}},
            {.672f,{-.192f,.515f,57},{4.14f,-.872f,-373}},
            {.808f,{.323f,.429f,9},{3.14f,-.796f,-272}},
            {.907f,{.483f,.262f,-5},{-.517f,-2.572f,0}},
            {1,{.344f,.091f,0},{-2.827f,0,0}}};
        V ankle=roll(u);
        if(u>release)for(size_t k=1;k<sizeof(path)/sizeof(path[0]);k++){
            auto& a=path[k-1];auto& b=path[k];
            if(u>b.u)continue;
            float d=b.u-a.u;
            ankle=herm(a.p,b.p,a.v*d,b.v*d,(u-a.u)/d);break;
        }
        float sweep=ss(release,.568f,u)*ss(.965f,.636f,u);
        float z=ankle.x,y=ankle.y;
        // Direct the thigh in the same plane as the shin on the return arc.
        V knee=unit({s*(.149f-.121f*sweep),z+.028f,max(.139f,p.pelvis.y-y)});
        p.leg[i]={{s*(.112f+.027f*sweep),y,z},{ankle.z,s*5.f,0},knee};
    }
    return p;
}
inline Pose fly(bool ice,float u=0){
    Pose p;
    p.pelvis={0,.763,0};p.chest={55,-24,9};p.hips={44,-17,-6};p.head={10,4,8};
    p.arm[0]={{-.22f,.146f+.09f*wave(u),-.519f},{-.8,1,-1},.71f,-20,0,.78f};
    p.arm[1]={{-.056,-.132,.478},{.49,-.9,-.08},.18f,-47,13,.59f};
    p.leg[0]={{-.16,.48,-.764},{64,-22,-11},{-.67,-.58,1}};
    p.leg[1]={{.205,.287,.047},{37,17,8},{.41,.38,1}};
    p.wind=1.1f;return p;
}
inline Pose leap(bool ice){
    Pose p=fly(ice);
    p.pelvis.y=.88f;p.hips={11,-21,-11};p.chest={7,-23,-5};p.head={-23,6,8};
    p.arm[1]={{.186,.552,.21},{.85,-.24,.22},.51f,25,0,.74};
    p.arm[0]={{-.213,-.402,-.254},{-.46,-.5,-.33},1,0,0,.65};
    p.leg[0]={{-.146,.113,-.322},{61,-27,-8},{-.37,.06,1}};
    p.leg[1]={{.212,.654,.364},{48,13,13},{.19,.89,.62}};
    return p;
}
inline Pose hover(bool ice,float b){
    Pose p=idle(ice,b);
    p.pelvis.y=.83f+.025f*wave(b*.21f);
    p.chest={1,-17,6};p.hips={-6,-18,2};p.head={8,3,-7};
    p.leg[0]={{-.108,.04,-.231},{57,-23,0},{-.29,.13,1}};
    p.leg[1]={{.175,.32,.122},{51,17,10},{.18f,.42f,1}};
    p.arm[0]={{-.352f,-.416f,-.06f},{-1,-.2,-.15},.18f,24,0,.45f};
    p.arm[1]={{.273f,-.378f,.172f},{.87,-.42,-.4},.2f,-44,0,.45f};
    p.wind=.646f+.14f*wave(b*.17f);return p;
}
inline Pose rear(bool ice){
    Pose p=set(ice);
    p.pelvis={.078f,.747f,-.16f};p.chest={17,-63,-11};p.hips={7,-38,-6};p.head={4,12,-11};
    p.arm[0]={{-.252,-.103,-.23},{-.67,.1,-.84},1,-18,0,1};
    p.arm[1]={{.03,.064,.485},{.55,-.92,.12},.18,-43,28,.29};
    p.wind=.75;return p;
}
inline Pose punch(bool ice,float h=0){
    Pose p=set(ice);
    p.pelvis={-.041,.731,.145};p.hips={7,-26,1};p.chest={21,-49+9*h,8+11*h};p.head={3,4,-6};
    p.arm[1]={{-.031f,.14f*h+.019f,.678f},{.72,.39,-.61},1,-12,0,1.0};
    p.arm[0]={{-.18,-.229,-.166},{-.66,-.14,-1},1,5,0,.19};
    p.leg[0]={{-.177,.134,-.449},{21,-42,0},{-.69,-.12,1}};
    p.leg[1]={{.163,.091,.628},{0,9,0},{.31,.04,1}};
    p.wind=.88;return p;
}
inline Pose hook(bool ice,float h=0){
    Pose p=punch(ice,h);
    p.hips.y=-51;p.chest.y=-75;p.head={-3,-7,-17};
    p.arm[1]={{-.354,.064f+.203f*h,.393},{.75,.45,.83},1,25,0,1};
    p.arm[0]={{.021,.04,.27},{-.44,-1,-.32},.94f,0,0,.34};
    p.wind=1;return p;
}
inline Pose guard(bool ice,float height=0){
    Pose p=set(ice);p.pelvis={.03,.763,-.08};p.chest={10,-11,-6};p.head={7,6,5};
    p.arm[1]={{-.142f,.17f+.21f*height,.411f},{.77,-.85,.35},ice?.32f:1.f,-21,ice?17.f:0.f,.84};
    p.arm[0]={{.131f,.094f+.12f*height,.32f},{-.7,-.9,.19},.92,-2,0,.61};
    p.wind=.61;return p;
}
inline Pose duck(bool ice){
    Pose p=spring(ice);p.pelvis={-.157,.492,-.057};p.hips={23,11,7};
    p.chest={49,27,33};p.head={11,-17,18};
    p.arm[1]={{.213,-.26,-.236},{.92,-.1,-.66},.82f,0,0,.31};
    p.arm[0]={{.061,-.048,.391},{-.58,-.63,-.47},.93f,0,0,.51};
    p.leg[0]={{-.362,.091,-.266},{0,-43,0},{-.85,.07,.56}};
    p.leg[1]={{.365,.126,.391},{13,11,0},{.63,.12,.78}};
    return p;
}
inline Pose slip(bool ice,float s=1){
    Pose p=set(ice);p.pelvis={.047f*s,.725,-.121};p.hips={1,-12,-14*s};
    p.chest={-17,-36*s,-34*s};p.head={-12,4,-26*s};
    p.arm[1]={{.214,-.166,.393},{.69,-.71,-.45},.39f,-36,13,.44};
    p.arm[0]={{-.213,-.243,.011},{-.9,-.47,-.32},1,4,0,.14};p.wind=.84;
    return p;
}
inline Pose kick(bool ice,float height=0){
    Pose p;
    p.pelvis={0,.926f,0};p.hips={-13,-40,17};p.chest={-29-height*15,-57,22};p.head={-3,-3,9};
    p.leg[1]={{.035f,.996f+.314f*height,.841f-.087f*fabsf(height)},{14-14*height,9,3},{.085,.96,.12},1};
    p.leg[0]={{-.147,.097,-.081},{1,-67,0},{-.74,-.16,.76}};
    p.arm[0]={{-.11,.06,.24},{-.61,-1,-.42},.91f,-27,0,.14};
    p.arm[1]={{.402,-.244,-.276},{.96,.03,-.68},.28f,11,0,.27};
    p.wind=.94;return p;
}
inline Pose chamber(bool ice){
    Pose p=kick(ice);
    p.hips={-3,-21,7};p.chest={6,22,-8};p.head={12,0,-5};
    p.leg[1]={{.241,.759,.28},{54,-6,-9},{.46,.84,.92},.74};
    p.arm[1]={{.203,.086,.286},{.91,-.72,-.1},.94f,-14,0,.28};
    return p;
}
inline Pose stagger(bool ice,float direction=1){
    Pose p=slip(ice);
    p.chest={-24,29*direction,21*direction};p.hips={-8,-9,9*direction};p.head={-28,29*direction,17*direction};
    p.arm[0]={{-.353,.038,.346},{-.85,-.41,.21},.14f,-14,0,.17};
    p.arm[1]={{.276,.163,.217},{.9,-.72,-.34},.43f,22,0,.12};
    p.wind=.97;return p;
}
inline Pose flung(bool ice,float u=0){
    Pose p=stagger(ice);
    p.pelvis={0,.73,0};p.chest={-42,18,14};p.hips={-28,1,6};p.head={-24,16,-8};
    p.leg[0]={{-.23,.341,.367},{25,-9,-18},{-.52,.65,.46}};
    p.leg[1]={{.121,.461,.693},{31,13,0},{.29,.71,.65}};
    p.arm[0]={{-.443,-.092,.181},{-1,-.4,.19},.08f,36,0,.1};
    p.arm[1]={{.39,.314,.286},{.68,-.47,.09},.15f,-21,0,.09};return p;
}
inline Pose tuck(bool ice){
    Pose p=fly(ice);
    p.pelvis={0,.779,0};p.chest={47,-20,7};p.hips={11,0,0};p.head={67,12,3};
    p.arm[0]={{-.141,-.282,.046},{-.87,-.98,-.46},1,21,0,.33};
    p.arm[1]={{.159,-.207,.287},{.84,-.9,-.6},.84f,-28,0,.59};
    for(int i:{0,1}){
        float s=2*i-1;
        p.leg[i]={{s*.152f,.551f+.13f*i,.131f+.146f*i},{43,-5*s,0},{s*.32f,1,.67f}};
    }p.wind=1.12;return p;
}
inline Pose skid(bool ice){
    Pose p=duck(ice);p.pelvis={.07,.387,-.123};p.hips={4,-41,-6};p.chest={36,-41,-26};p.head={5,12,-12};
    p.arm[1]={{.193,-.529,.112},{.91,-.26,.11},.19f,9,41,.43};
    p.arm[0]={{-.037,.079,.243},{-.71,-.96,-.31},.89f,-8,0,.21};
    p.leg[0]={{-.339,.144,-.413},{42,-59,-16},{-.81,-.089,.76}};
    p.leg[1]={{.205,.127,.597},{-24,15,1},{.52,.62,.91}};
    p.wind=.96;return p;
}
inline Pose conjure(bool ice,float q){
    Pose p=set(ice);
    p.chest={-4,-37,10};p.hips={2,-28,1};p.head={-3.f+q*9,8,-7};
    p.arm[1]={{.134f-.16f*q,.205f+.124f*q,.436f-.169f*q},{.94,-1,-.01},.019f,-27,31,.98};
    p.arm[0]={{-.281,-.187,-.206},{-.98,-.52,-.71},.14f,19,12,.64};
    p.wind=.76;return p;
}
inline Pose push(bool ice){
    Pose p=punch(ice);
    p.chest={23,3,-5};p.hips={9,-14,0};
    p.arm[0]={{.099,.106,.597},{-.8,-.32,.21},.073f,-53,37,.93};
    p.arm[1]={{-.067,-.022,.592},{.82,-.58,.11},.082f,-49,37,1};
    p.wind=1.12;return p;
}
inline Pose wide(bool ice){
    Pose p=hover(ice,0);p.hips={-7,0,5};p.chest={-14,-9,7};p.head={-17,0,6};
    for(int j:{0,1}){
        float s=2*j-1;
        p.arm[j]={{s*.61f,.184f+.079f*s,-.102f},{.44f*s,-1,-.66},.08f,39,19,1};
    }p.wind=1.12;return p;
}
inline Pose dive(bool ice){
    Pose p=fly(ice);
    p.chest={66,-4,-9};p.hips={60,-13,12};p.head={18,-4,-8};
    p.arm[1]={{-.085f,.146f,.612f},{.63,-.67,-.31},1,-20,0,1};
    p.arm[0]={{-.123,.066,-.517},{-.84,.79,-.72},.14f,0,0,.83};
    p.leg[0]={{-.12,.674,-.807},{86,-9,6},{-.29,-.86,.3}};
    p.leg[1]={{.144,.822,-.722},{91,9,-5},{.21,-.68,.83}};p.wind=1.19;
    return p;
}
inline Pose airborne(Pose pose,Pose legs,float weight=1){
    float y=lerp(pose.pelvis.y,legs.pelvis.y,weight);
    for(int i=0;i<2;i++){
        pose.leg[i].goal=lerp(pose.leg[i].goal,legs.leg[i].goal,weight);
        pose.leg[i].angle=lerp(pose.leg[i].angle,legs.leg[i].angle,weight);
        pose.leg[i].pole=lerp(pose.leg[i].pole,legs.leg[i].pole,weight);
    }
    pose.pelvis.y=y;return pose;
}
}
inline Pose examinePose(int index,bool ice){
    using namespace Move;
    switch(index){
        case 0:return idle(ice,0);
        case 1:return set(ice);
        case 2:return challenge(ice,.5);
        case 3:return fold(ice);
        case 4:return spring(ice);
        case 5:case 6:case 7:case 8:return run(ice,.125f*(index-5));
        case 9:return fly(ice);
        case 10:return leap(ice);
        case 11:return hover(ice,1);
        case 12:return rear(ice);
        case 13:return punch(ice);
        case 14:return hook(ice);
        case 15:return guard(ice);
        case 16:return duck(ice);
        case 17:return slip(ice);
        case 18:return kick(ice,1);
        case 19:return chamber(ice);
        case 20:return stagger(ice);
        case 21:return flung(ice);
        case 22:return tuck(ice);
        case 23:return skid(ice);
        case 24:return conjure(ice,1);
        case 25:return push(ice);
        case 26:return wide(ice);
        case 27:return dive(ice);
        default:return {};
    }
}
