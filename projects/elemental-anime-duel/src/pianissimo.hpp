#pragma once
#include "trill.hpp"

namespace Score {
// Two opposed palms interlock. The reference plane is also used after
// the slab breaks. Both wrists have to follow the same moving contact.
inline void interlock(Duo& d,V middle,V across,V normal,float amount,float curl){
    V side=unit(reject(normal,across),Z);
    for(Player* a:{&d.a,&d.beta}){
        float s=a->ice?-1.f:1.f;
        auto& arm=a->pose.arm[1];
        a->clasp={side*s,amount};
        arm.bend=lerp(arm.bend,.0f,amount);
        arm.grip=lerp(arm.grip,.136f+.413f*curl,amount);
        V offset=side*(.032f+.018f*(1-curl))+unit(across)*(.019f+.014f*curl);
        d.strike(a->ice,middle+offset*s,amount);
    }
}
inline V coinSpot(){return {-.345f,1.221f,.338f};}
inline V finalHold(){return {.021f,1.171f,.347f};}
inline Pose lockedStance(bool ice){
    Pose p=catchArm(ice);
    p.pelvis={.021f,ice?.621f:.659f,.0f};
    p.hips={8,-21,7};
    p.chest=ice?V{16,-23,13}:V{21,-21,3};
    p.arm[1]={{.061f,.074f,.417f},{.471f,-.731f,-.513f},.49f,-13,0,.117f};
    p.arm[0]={{-.324f,-.146f,-.327f},{-.911f,-.613f,-.289f},.483f,17,16,.107f};
    p.head={4,3,ice?-9.f:7.f};
    p.wind=.457f;return p;
}
inline void measureFeet(Duo& d,const Frame& f,bool ice){
    Player& a=ice?d.beta:d.a;
    auto step=[&](V& sole,float start,float end,V goal,float lift){
        float u=d.s(start,end);
        sole=lerp(sole,goal,u);sole.y+=lift*arc(u);
    };
    if(!ice){
        V front={-1.031f,.0f,.284f},back={-1.981f,0,-.074f};
        step(back,440.831,441.511,{-1.468f,0,-.247f},.133f);
        step(front,441.616,442.477,{-.583f,0,.311f},.167f);
        step(back,443.071,443.917,{-1.134f,0,-.137f},.117f);
        step(front,444.21,445,{-.387f,0,.416f},.141f);
        step(front,446.541,447.047,{-.289f,0,-.019f},.17f);
        step(back,447.207,447.844,{-1.183f,0,-.412f},.207f);
        step(back,448.241,448.936,{-1.269f,0,-.146f},.09f);
        step(front,449.7,450.411,{-.179f,0,.237f},.171f);
        step(back,450.921,451.726,{-1.147f,0,-.19f},.129f);
        soleAt(a,f,1,front,11-7*d.s(446,447.51),19*d.h(449.27,449.97,450.376));
        soleAt(a,f,0,back,-24-17*d.h(447.6,448.79,451.7),29*d.s(441.494,440.294)+27*d.h(445.5,446.969,447.84)+19*d.h(450.37,451.14,451.66));
    }else{
        V front={.217f,0,.067f},back={1.078f,0,-.219f};
        step(back,440.897,441.685,{1.276f,0,-.116f},.116f);
        step(front,442.46,443.05,{.419f,0,.347f},.133f);
        step(front,444.276,444.886,{.073f,0,.116f},.13f);
        step(back,445.589,446.207,{.911f,0,-.28f},.121f);
        step(front,446.537,447.219,{.196f,0,.327f},.184f);
        step(back,447.412,448.17,{.641f,0,.054f},.194f);
        float pivot=d.w(448.171,448.794,449.817,450.671);
        step(back,450.568,451.487,{1.091f,0,-.161f},.156f);
        float set=d.w(447.933,448.459,450.074,450.691);
        if(d.b>=449.23f)front={.271f,0,.291f};
        soleAt(a,f,0,back,-31-37*pivot,17*d.h(447.476,448,448.447)+13*d.h(450.04,450.63,451.46));
        soleAt(a,f,1,front,9,19*d.h(447.844,448.367,448.7),1-set);
    }
}
inline void duettino(Duo& d,Frame f,bool ice){
    using namespace Move;
    auto& a=ice?d.beta:d.a;
    float b=d.b;float s=ice?-1.f:1.f;
    Pose recover=crackedStone(ice);
    recover.chest.x-=ice?19:14;recover.head={-9,-17,-11};
    recover.pelvis.y+=.069f;
    Pose compact=set(ice);compact.pelvis={.021,.691,-.039};
    compact.arm[1].reach={.25f,-.43f,.143f};compact.arm[1].grip=.21f;
    compact.arm[0].reach={-.22f,-.14f,.317f};
    compact.chest={21,-46,-14};compact.head={9,24,-7};
    Pose drawn=guard(ice);drawn.pelvis.y=.714f;
    drawn.arm[1]={{.101f,-.151f,.314f},{.74f,-1,-.47f},.053f,26,0,.316f};
    drawn.arm[0]={{-.209f,.164f,-.183f},{-.86f,.11f,-.81f},.519f,17,2,.131f};
    drawn.head={9,-24,-11};
    Pose high=drawn;high.pelvis.y=.768f;
    high.chest={-6,11,-7};high.arm[1].reach={.111f,.201f,.371f};
    high.arm[0].reach={-.18f,-.243f,-.21f};high.head={-11,-21,9};
    Pose windup=rear(ice);windup.pelvis={-.031f,.619f,-.07f};
    windup.chest={16,23,-17};windup.arm[1].reach={.31f,.157f,-.26f};windup.arm[1].grip=.17f;
    windup.arm[0].reach={-.16f,-.21f,.297f};
    Pose cast=punch(ice);cast.pelvis={.031f,.726f,.041f};
    cast.arm[1].grip=.06f;cast.arm[1].bend=0;cast.arm[1].reach={-.013f,.034f,.57f};
    cast.arm[0].reach={-.207f,-.411f,-.213f};cast.chest={19,-33,7};
    Pose ward=guard(ice);ward.arm[1].bend=0;ward.arm[1].grip=.1f;
    ward.chest={21,-31,-9};ward.pelvis.y=.65f;
    ward.arm[0].reach={-.061f,-.13f,-.247f};
    Pose weave=slip(ice,1);weave.pelvis={.137f,.671f,-.051f};
    weave.arm[0].reach={-.179f,-.334f,-.214f};weave.arm[1].bend=0;
    Pose lean=duck(ice);lean.pelvis.y=.457f;lean.head.y=11;
    Pose feint=pairBlow(ice);feint.chest={24,59,22};feint.arm[0].grip=.176f;
    feint.arm[0].reach={.044f,.101f,.571f};
    Pose hookIn=cast;
    hookIn.arm[1].reach={.071f,.167f,.263f};hookIn.arm[1].pole={.741f,-.676f,-.314f};
    hookIn.chest={19,-14,3};hookIn.head={3,9,4};
    hookIn.arm[1].twist=ice?-31:41;
    Pose lock=lockedStance(ice);
    Pose push=lock;push.pelvis.y-=.117f;push.chest.x+=11.f;
    push.head={14,3,-7};push.arm[0].reach={-.111f,.067f,-.41f};
    Pose notice=lock;notice.chest.x-=7;notice.pelvis.y+=.036f;notice.head={19,-4,6};
    notice.arm[0].reach={-.187f,-.291f,-.141f};notice.arm[0].grip=.217f;
    if(ice){
        Pose recoil=cast;recoil.pelvis.y=.579f;recoil.chest={34,-66,-11};
        recoil.arm[1].reach={-.294f,-.201f,.289f};recoil.arm[1].grip=.386f;
        Pose ready=chamber(true);ready.pelvis.y=.774f;
        ready.arm[0].reach={-.234f,.127f,-.207f};ready.leg[1].goal={.27f,.586f,.207f};
        Pose heel=kick(true,.78f);heel.pelvis.y=.867f;heel.head={1,19,11};
        heel.leg[1].goal={.156f,1.213f,.659f};heel.chest={-31,-33,7};
        Pose highHeel=heel;highHeel.pelvis.y=.927f;highHeel.chest.x=-47;
        highHeel.arm[1].reach={.417f,.117f,-.221f};highHeel.arm[0].reach={-.321f,-.111f,-.362f};
        highHeel.head={-9,29,-19};highHeel.leg[1].goal={.091f,1.681f,.376f};highHeel.leg[1].angle={-41,11,3};
        Pose foldBack=ready;foldBack.hips.y=-59;foldBack.leg[1].goal={-.131f,.773f,.27f};
        foldBack.chest={14,-31,31};foldBack.arm[1].reach={.21f,-.161f,.346f};
        Pose setDown=ward;setDown.pelvis.y=.576f;setDown.chest={31,-31,-19};
        a.pose=chain(b,{{439.36,crackedStone(true)},{440.16,recover},{441.03,compact},{441.67,drawn},
          {442.447,high},{442.88,drawn},{443.247,high},{443.607,windup},{443.939,cast},
          {444.53,recoil},{445.22,ward},{445.79,windup},{446.181,weave},{446.54,lean},
          {447.09,feint},{447.528,ward},{447.999,lean},{448.476,ready},{449,heel},
          {449.65,highHeel},{450.116,foldBack},{450.7,setDown},{451.269,windup},
          {451.624,hookIn},{452,lock},{452.42,push},{453.64,notice},{454.95,lock}});
        a.offer=d.w(440.849,441.693,443.271,443.917);
    }else{
        Pose toss=drawn;toss.chest={26,36,-14};toss.pelvis.y=.618f;
        toss.arm[1].reach={.337f,-.33f,.117f};toss.head={11,-3,7};
        Pose take=guard(false);take.pelvis={.031f,.743f,.016f};
        take.chest={3,-31,11};take.head={13,-16,-16};take.arm[1].bend=0;take.arm[1].grip=.04f;
        take.arm[0].reach={-.103f,-.21f,-.236f};
        Pose close=take;close.pelvis.y=.62f;close.chest={24,-43,-9};
        close.arm[1].reach={.136f,.031f,.21f};close.arm[1].grip=.976f;
        Pose palm=ward;palm.pelvis={-.028f,.523f,.017f};palm.chest={11,-34,-29};
        palm.arm[1].pole={.811f,-.87f,-.39f};palm.head={-14,-4,-13};
        Pose deflect=cast;deflect.pelvis.y=.739f;deflect.chest={11,-39,13};
        deflect.arm[1].reach={.177f,.437f,.331f};deflect.arm[0].reach={-.21f,-.217f,-.349f};
        Pose load=toss;load.chest={34,31,-11};load.arm[1].reach={.243f,-.129f,-.323f};
        a.pose=chain(b,{{439.36,crackedStone(false)},{440.33,recover},{441.03,toss},{441.431,compact},
          {442.38,ward},{443.02,weave},{443.56,compact},{444.09,drawn},{444.51,toss},
          {445,take},{445.407,close},{445.791,load},{446.124,cast},{446.437,ward},
          {446.919,weave},{447.31,lean},{447.559,windup},{447.918,feint},{448.42,ward},
          {448.791,lean},{449,palm},{449.517,deflect},{450.116,ward},{450.637,lean},
          {451.14,load},{451.621,hookIn},{452,lock},{452.337,push},{453.213,notice},{454.79,lock}});
        a.offer=d.w(444.43,444.839,445.04,445.306);
    }
    // Geographical positions are independent of the load and bend of the
    // torso. The ball of the supporting foot carries the heel over the arc.
    float x=ice?curve(b,{{439.36,.68},{440.34,.737},{441.83,.81},{442.53,.71},{443.327,.886},
        {443.93,.677,-.42},{444.846,.467},{445.637,.62},{446.187,.557},{446.693,.434},
        {447.038,.534},{447.51,.657},{448.17,.469},{448.67,.641},{449.061,.562},{449.746,.601},
        {450.31,.471},{450.69,.537},{451.317,.719},{451.97,.589},{452.466,.549},{453.74,.643},{455,.621}}):
        curve(b,{{439.36,-1.489},{440.219,-1.441},{441.04,-1.251,.46},{441.617,-1.097},
        {442.467,-.939},{443.28,-.849},{444.13,-.923},{445,-.787},{445.73,-.811},
        {446.106,-.673},{446.56,-.741},{447.02,-.66},{447.58,-.813},{447.924,-.717},
        {448.531,-.761},{449.018,-.749},{449.723,-.666},{450.51,-.583},{451.147,-.721},
        {452,-.594},{452.271,-.537},{453.6,-.667},{455,-.639}});
    float z=curve(b,{{439.36,.111},{440.79,.126},{441.736,-.011},{442.817,.127},{443.4,.011},
         {444.331,.061},{445.147,.137},{446.156,.271},{447.171,-.176},{447.873,-.128},
         {448.47,.031},{449,.117},{449.611,.179},{450.33,.047},{451.116,.121},{451.991,.036},{455,0}});
    float yaw=curve(b,{{439.36,0},{440.54,-11},{441.66,13},{442.431,-9},{443.01,17},{443.51,12},
        {444.17,-19},{445,7},{445.71,17},{446.217,-11},{446.936,16},{447.317,31},{447.87,-17},
        {448.46,ice?9.f:24.f},{449,ice?-7.f:-11.f},{449.771,ice?-26.f:-17.f},{450.711,9},
        {451.197,19},{452,-6},{452.611,-11},{454.74,0}});
    a.parent=f;a.angle.y=s*(90+yaw);a.origin=f.at(x,0,z*s);
    measureFeet(d,f,ice);
    for(auto& arm:a.pose.arm)arm.charge*=1-.77f*d.w(439.473,440.526,454.694,456);
    if(ice)a.pose.leg[1].charge*=1-.369f*d.w(448.14,448.51,449.79,450.46);
    float inhale=d.h(439.04,439.07,439.89)+.54f*d.h(440.36,440.911,441.47);
    float effort=ice?.52f*d.h(443.512,444.017,444.49)+.56f*d.h(448.713,449.011,449.816):
            .64f*d.h(445.583,446.113,446.476)+.48f*d.h(449.016,449.46,449.798);
    float startle=d.h(452.51,ice?454.319f:453.617f,455.01);
    float strain=d.h(451.631,452.103,452.416);
    focus(a.face,.827f-.747f*startle,.77f-.511f*startle,.047f+.77f*inhale+effort+.47f*startle+.49f*strain,.61f);
    a.face.blink=d.h(439.41,439.68,440.14)+d.h(445.549,445.863,446.113)+d.h(448.156,448.313,448.591)+d.h(452.137,452.31,452.5);
    a.face.wide=.71f*startle+.617f*(ice?d.h(445.047,445.53,446.64):d.h(441.717,442.37,443.41));
    a.face.squint=.397f*d.h(440.226,441.02,442.366)+.547f*d.h(446.067,447.14,447.665)+.36f*strain;
    a.flow=a.stage().inv(f(-s*(.439f+.27f*wave(b*.57f)),.24f+.26f*wave(b*.33f),.67f+.33f*wave(b*.481f)));
    a.pose.wind+=.149f;
}
inline V offerSpot(){return {.109f,1.247f,.181f};}
inline V highToss(float b){
    float u=ramp(443.957,445,b);
    V start=offerSpot()+V{-.047f,.101f,0};
    V finish=coinSpot()+V{.031f,.076f,0};
    return lerp(start,finish,u)+V{-.011f,.183f,.093f}*arc(u);
}
inline void pianissimo(Duo& d){
    d.realm=CORONA;
    float b=d.b;
    auto f=calendar(b);
    duettino(d,f,false);duettino(d,f,true);
    d.strike(false,f.at(groundPrint()),d.s(440.911,440.199));
    d.strike(true,f.at(offerSpot()),d.w(443.57,443.914,443.979,444.276));
    d.strike(false,f.at(coinSpot()),d.w(444.66,444.983,445.039,445.493));
    // A high flick and the answer pass on opposite sides of the lens.
    togetherOn(d,f,{.021f,1.274f,.261f},d.w(445.793,445.977,446.073,446.331),1,1,.061f);
    togetherOn(d,f,{-.119f,1.188f,-.193f},d.w(446.673,446.975,447.098,447.356),0,0,.061f);
    togetherOn(d,f,{-.013f,1.241f,-.216f},d.w(447.641,447.939,448.081,448.369),0,0,.061f);
    // Tide's foot turns upward from Sun's palm. Over the next three
    // drawings the shin departs, the elbow uncoils and the hand drops back.
    if(b>448.527f&&b<449.73f){
        V sole=rail(b,{{448.53,{-.163,.937,.267},{-.47,.77,-.19}},
              {449,{-.309,1.191,.291},{.021,.814,.03}},
              {449.219,{-.254,1.409,.24},{.73,.794,-.31}},
              {449.68,{.29,1.657,.131},{1,.417,-.41}}});
        auto& r=d.beta;
        float foot=d.w(448.537,448.966,449.186,449.673);
        V toe=f.at(sole);
        Ax orient=r.stage()*euler(r.pose.leg[1].angle);
        V pivot=toe-orient(0,-.04f,.177f);
        d.boot(true,pivot,foot);
        d.strike(false,toe-f.y*.084f-f.x*.013f,d.w(448.71,448.982,449.191,449.561));
    }
    float caught=d.s(451.667,451.994);
    V pin=rail(b,{{451.616,{.084,1.394,.223},{.04,-.336,.141}},
               {452,{.034,1.217,.317},{-.33,-.15,.17}},
               {452.3,{-.051,1.081,.331},{}},{452.92,{.09,1.137,.37},{}},
               {453.714,{.013,1.209,.33},{}},{454.89,finalHold(),{}}});
    interlock(d,f.at(pin),unit(f.x+f.y*(.21f-.14f*d.s(452.079,452.61))),unit(f.z+f.y*.331f),caught,d.s(451.927,452.147));
    V left=d.a.stage().at(mirrorX(d.a.pose.pelvis)+Y*.579f);
    V right=d.beta.stage().at(d.beta.pose.pelvis+Y*.579f);
    V floor=f.at(.12f,0,.264f);
    V cue=lerp(f.at(offerSpot()),f.at(coinSpot()),d.s(443.96,445.011));
    V lLook=lerp(right,cue,d.w(441.11,442.09,445.316,445.681));
    V rLook=lerp(left,cue,d.w(441.23,441.857,445.417,446.13));
    lLook=lerp(lLook,f.at(groundPrint()),d.s(440.37,439.66));
    d.a.lookAt={lerp(lLook,floor,d.w(452.167,452.763,453.63,454.514)),.81f};
    d.beta.lookAt={lerp(rLook,floor,d.w(452.41,452.967,454.427,454.981)),.81f};
}
inline void softNotes(){
    track.add(441.5,STEP,1,.43f,LHEEL);
    track.add(442,CHIME,-1,.19f,RHAND);
    track.add(442.5,STEP,1,.371f,LFOOT);
    track.add(443,STEP,-1,.34f,RFOOT);
    track.add(443.95,AIR,-1,.346f,RHAND);
    track.add(444.75,STEP,-1,.37f,RFOOT);
    track.add(445,HIT,1,.29f,LHAND);
    track.add(445.5,AIR,1,.291f,LHAND);
    track.add(446,TURN,1,.37f,LCORE);
    track.add(446.98,STEP,1,.29f,LFOOT);
    track.add(447.5,AIR,-1,.314f,RBACK);
    track.add(448,STEP,-1,.417f,RHEEL);
    track.add(448.5,TURN,-1,.413f,RROOT);
    track.add(449,HIT,-1,.427f,RFOOT);
    track.add(449.5,AIR,1,.347f,LHAND);
    track.add(450,AIR,-1,.447f,RFOOT);
    track.add(450.5,STEP,1,.49f,LFOOT);
    track.add(450.75,STEP,-1,.537f,RFOOT);
    track.add(451,TURN,1,.31f,LROOT);
    track.add(451.5,AIR,0,.391f,MEET);
    track.add(452,HIT,0,.397f,MEET);
}
}
