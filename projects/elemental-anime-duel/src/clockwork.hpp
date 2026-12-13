#pragma once
#include "shoal.hpp"
namespace Score {
constexpr float floorTile=-6.269f;
struct BrushHit {
    float at;
    bool ice;
    int arm,block;
    float y,z,bias;
    float force;
};
// The attack passes from one hand to the other on the running woodwinds.
// The answer inverts both the lead and the path through the section.
constexpr BrushHit fallHits[]={
    {202,true,0,0,1.407f,-.229f,-.043f,.61f},
    {202.5f,false,1,1,1.097f,.209f,.039f,.39f},
    {203,false,0,1,1.367f,-.044f,.091f,.71f},
    {203.5f,true,1,1,.931f,.249f,-.056f,.46f},
    {204,true,0,0,1.268f,-.231f,-.073f,.63f},
    {204.5f,false,1,0,1.421f,.101f,.049f,.49f},
    {205,true,1,1,1.143f,.151f,-.106f,.887f}
};
constexpr BrushHit riseHits[]={
    {217,false,1,1,1.331f,.186f,.033f,.89f},
    {218,true,0,1,1.071f,-.115f,-.078f,.51f},
    {218.5f,true,1,0,1.483f,.119f,-.016f,.41f},
    {219,false,1,1,.981f,.276f,.036f,.736f},
    {219.5f,false,0,0,1.227f,-.24f,.047f,.52f},
    {220.5f,true,1,1,1.47f,.169f,-.071f,.49f},
    {221,false,0,0,1.367f,-.186f,.114f,.93f}
};
inline Pose floatGuard(bool ice,float k,bool swap=false){
    using namespace Move;
    Pose p=airborne(swap?swapGuard(ice,k):guard(ice,k),fly(ice),.96f);
    p.arm[swap?0:1].grip=.47f;p.head.z*=-1;
    p.chest.x=17;return p;
}
template<int N> void darts(Duo& d,const BrushHit(&hits)[N],float center,float h,float amount){
    using namespace Move;
    if(amount<=.001f)return;
    for(auto key:hits){
        float timing=d.h(key.at-.367f,key.at,key.at+.36f);
        if(timing<.001f)continue;
        float z=key.y;
        float k=clamp((z-1.229f)*2.73f,-1.f,1.f);
        bool attacker=key.ice;
        Pose drive=airborne(punch(attacker,k),fly(attacker));
        drive.chest.x+=8;drive.chest.z+=14*k;
        drive.head.z=drive.chest.z*.49f;
        drive.arm[0]=guard(attacker,.047f).arm[0];
        drive.leg[0]=dive(attacker).leg[0];
        if(!key.arm)drive=drive.mirror();
        Pose brace=floatGuard(!attacker,k,!key.block);
        brace.chest.x=8+4*k;
        brace.head={13.f*k,11*(2.f*key.block-1),13.f-11*k};
        brace.arm[key.block].grip=.234f;
        brace.arm[key.block].bend=7;
        brace.leg[key.block]=leap(!attacker).leg[key.block];
        float punchTime=ss(.026,1,timing);
        d.a.pose=blend(d.a.pose,attacker?brace:drive,punchTime);
        d.beta.pose=blend(d.beta.pose,attacker?drive:brace,punchTime);
        V joint={center+key.bias,z+h,key.z};
        // Adjacent parries can use the same arm. Combine their weights
        // continuously so the first target doesn't vanish at the hand-off.
        auto pass=[&](Player& p,int j,V pt) {
            auto& prev=p.hands[j];
            float w=prev.amount+(1-prev.amount)*timing;
            prev={lerp(prev.p,pt,timing/w),w};
        };
        float separate=.049f+.136f*arc(timing);
        pass(d.a,attacker?key.block:key.arm,joint-X*separate);
        pass(d.beta,attacker?key.arm:key.block,joint+X*separate);
    }
}
inline Pose grabHeel(bool ice){
    Pose p=Move::guard(ice,-.47f);
    p.chest={21,-38,9};p.hips={7,-33,16};p.head={11,-9,11};
    p.arm[1]={{-.119f,-.142f,.411f},{.87f,-.71f,-.52f},.67f,27,0,.87f};
    p.arm[0]={{-.19f,.213f,-.361f},{-.69f,.47f,-.62f},.16f,4,0,.88f};
    return p;
}
inline Pose pinwheel(bool ice,float v){
    Pose p=Move::kick(ice,.27f);
    p.chest={-47,-57,34};p.head={-13,-11,33};p.hips={-21,-28,16};
    p.leg[0]={{-.28f,.233f-.154f*v,-.176f},{73,-44,-18},{-.7f,.26f,1}};
    p.leg[1].angle={28,6,-12};
    p.arm[1]={{.379f,.269f,-.327f},{.77f,.986f,.44f},.19f,-17,-7,.351f};
    p.arm[0]={{-.288f,.19f,.119f},{-.92f,-.37f,.37f},.19f,41,12,.56f};
    return p;
}
inline Pose runner(bool ice,float b){
    Pose p=Move::run(ice,b*.553f,1,.72f);p.chest.x-=11;
    p.arm[1].charge=.833f;p.arm[0].charge=.73f;return p;
}
inline Pose kneelRising(bool ice){
    Pose p=rising(ice);p.pelvis.y=.715f;
    p.leg[1]=Move::set(ice).leg[1];p.leg[0]=Move::set(ice).leg[0];
    p.chest={-11,-21,2};p.head={-16,-3,4};return p;
}
inline void whorl(Duo& d){
    using namespace Move;
    float b=d.b;
    d.realm=DEEP;d.pivot=nave;
    float y=curve(b,{{201,-2.67f},{201.69,-2.79f,-.52f},{203,-3.99f,-1.18f},
        {204.5,-5.664f,-.97f},{205,-6.121f,-.442f},{205.71,floorTile},{215.85,floorTile},
        {216.62,-5.981f,.552f},{217,-5.73f,.636f},{218.61,-4.37f,1.18f},{220.5,-2.37f,1.73f},{221,-1.83f,.843f},
        {222.5,-1.317f}});
    float x=curve(b,{{201,0},{202,.23f,.19f},{203,.382f,.082f},{204.4,.259f,-.317f},{205.69,-.21f},
        {206.5,-.137f,.063f},{208,.018f},{210,0},{211.63,-1.317f,-.724f},{213,-2.352f,-.29f},
        {214.06,-2.266f,.42f},{215,-1.81f,.773f},{216.56,-.897f,.42f},{217.69,-.542f,.77f},
        {219,.343f,.43f},{220.6,.74f},{221,.647f,-.321f},{222.5,0}});
    float span=curve(b,{{201,.6965f,.21f},{201.48,.834f},{202,.579f},{203.07,.62f},{204,.563f},{205,.632f},
        {205.69,.824f},{206.5,.682f},{208,.701f},{209.52,.689f},{210,.787f,.677f},{211.47,1.713f,.583f},
        {212.67,1.897f},{214,.999f,-.607f},{215,.699f},{215.88,.757f},{217,.614f},
        {218,.633f},{219,.589f},{220,.71f},{220.74,.623f},{221.53,.71f},{222.5,1.31f,1.17f}});
    float l=curve(b,{{201,-.0165f},{202,0},{206.5,0},{208.93,-.021f},{209.67,-.052f},
        {211.01,-.459f,-.46f},{212.19,-.821f},{213,-.217f,1.027f},{214.65,0}});
    float r=curve(b,{{201,-.0165f},{202,0},{206.5,-.116f},{209.3,-.09f},{210,-.123f},
        {211.14,.724f,.782f},{212,1.48f},{213,.317f,-1.51f},{214.62,0}});
    float lift=curve(b,{{206.48,0},{207.62,.048f},{208.63,.203f},{209.54,.019f},
        {210.43,.578f,1.112f},{211.51,1.821f},{212.29,1.21f,-1.623f},{212.93,.0f},{214.79,0},{215.29,.162f,.58f},
        {215.73,.471f},{216.53,.118f},{217,0}});
    float hop=curve(b,{{213,.0f},{213.6,.039f},{214.3,.791f,1.271f},{215,1.389f},
        {215.83,.68f,-1.498f},{216.54,0}});
    float depth=d.h(210.07,211.78,214.83);
    d.place(x-span+l,x+span+r,y+lift,y+hop,.274f*depth,-.41f*depth);
    d.turn=curve(b,{{201,0},{202,-11},{205,39},{206.5,54,27},{207.51,88,62},{209.74,313,129},
        {210.37,373,41},{212,394},{214.69,362},{216.74,333,-13},{218,327},{220.4,374,26},{221,398,46},{222.5,491,73}});
    Pose swept=pinwheel(false,0);
    Pose low=sweepLow(false);
    Pose pivot=grabHeel(true);pivot.leg[0].goal={-.154f,.117f,-.251f};pivot.leg[1].goal={.254f,.117f,.219f};
    Pose thrust=push(true);thrust.head.z=24;thrust.arm[1].bend=16;
    Pose twist=tuck(false);twist.head.x=51;
    Pose cart=moonsault(false);
    cart.leg[0].goal={-.181f,.523f,-.72f};
    cart.leg[1].goal={.244f,.232f,.486f};
    Pose holdA=airborne(rear(false),leap(false)),holdB=airborne(rear(true),dive(true));
    Pose windL=wide(false),windR=wide(true);
    Pose openR=wide(true);openR.head.x=16;openR.chest={-33,-21,-19};
    Pose landR=duck(true);landR.chest.x=38;landR.head.x=-13;
    Pose twistHigh=moonsault(true);twistHigh.leg[1]=kick(true,.31f).leg[1];twistHigh.head.x=24;
    Pose flightPunch=airborne(scythe(true),fly(true));
    Pose flyCatch=floatGuard(false,.23f);
    Pose braced=floatGuard(true,.14f,true);
    d.poses(chain(b,{{201,collide(false)},{201.55,airborne(rear(false),fly(false))},{202.71,flyCatch},
          {204.3,airborne(swapGuard(false,.11f),fly(false))},{205.54,fold(false)},{205.91,chamber(false)},
          {206.47,kick(false,.374f)},{207.61,swept},{208.41,pinwheel(false,1)},
          {209.39,swept},{210.03,flung(false)},{210.72,twist},{211.75,flung(false)},{212.49,tuck(false)},
          {212.94,skid(false)},{213.62,skid(false)},{214.19,fold(false)},{215,low},{215.66,cart},
          {216.39,spring(false)},{216.81,kneelRising(false)},{217.49,flyCatch},{219,holdA},{220,floatGuard(false,.81f)},
          {221.41,collide(false)},{222.5,windL}}),
        chain(b,{{201,collide(true)},{201.46,airborne(swapGuard(true,.34f),leap(true))},{203,braced},
          {204.7,airborne(rear(true),fly(true))},{205.61,set(true)},{206.03,guard(true,-.71f)},
          {206.5,grabHeel(true)},{207.59,pivot},{209.38,pivot},{210,thrust},{210.59,duck(true)},
          {211.21,spring(true)},{211.83,runner(true,b)},{213.48,runner(true,b)},{213.84,fly(true)},
          {214.47,tuck(true)},{215,twistHigh},{215.78,dive(true)},{216.54,landR},{217,braced},{218.19,flightPunch},
          {219.71,holdB},{220.62,openR},{221.29,braced},{222.5,windR}}));
    turnOver(d.a,{-690*d.s(209.53,212.14)-30*d.s(212.14,212.91)+360*d.s(215.04,216.47),
              357*d.s(213.63,214.91)+3*d.s(214.91,216.71),
              -38*d.h(206.73,208.84,210.77)+24*d.h(215.03,215.77,216.73)});
    turnOver(d.beta,{-360*d.s(213.76,216.47),0,31*d.h(213.74,215.18,216.57)});
    d.meet({0,-1.426f,.104f},d.s(201.478,201.233),1,1,.052f);
    darts(d,fallHits,x,y,1);
    darts(d,riseHits,x,y,1);
    // A continuous catch. Follow the boot through the turn, open the
    // fingers during release, and let the sleeve carry the angular momentum.
    float catchTime=d.w(206.04,206.5,209.41,209.91);
    d.beta.pose.arm[1].reach.x+=.223f*d.h(209.311,209.811,210.248);
    if(catchTime>.001f){
        float a=d.u(206.47,209.55);
        V p=V{x+.079f-.122f*wave(.61f*a),floorTile+1.144f+.26f*arc(a),.179f};
        d.boot(false,p-X*.063f-Z*.043f,catchTime);
        d.a.pose.leg[1].angle.y-=17*catchTime;
        d.strike(true,p+X*.018f-Y*.023f+Z*(.041f+.017f*d.s(207.415,208.161)+.058f*d.h(206.14,206.329,206.521)),catchTime);
        d.beta.clasp={Z+Y*.23f,catchTime};
        auto& grip=d.beta.pose.arm[1];
        grip.grip=.57f*d.w(206.352,206.691,209.376,209.634);
    }
    d.beta.pose.arm[0].reach.x-=.268f*d.h(209.617,210.019,210.43);
    float airSpin=d.w(206.67,207.56,210.03,210.98);
    float lookDown=d.w(206.638,207.19,207.767,208.69);
    d.a.pose.chest.x+=15*lookDown;
    d.a.pose.chest.y+=12*lookDown;
    d.a.pose.head.x-=6*lookDown;
    d.a.face.gy-=.22f*lookDown;
    d.a.flow={-.521f*airSpin,.47f-.89f*d.h(211,212,213),-1.143f-1.41f*airSpin+3.99f*d.w(210.04,210.74,212.88,213.91)};
    d.beta.flow={.81f*airSpin,.31f,-1.28f};
    d.trackEyes=.58f;
    focus(d.a.face,.92f,.73f,.25f+.51f*d.h(200.43,201,201.93)+.32f*d.h(202,204,205.27)+.37f*d.h(205.84,206.44,207.61)
        +.34f*d.h(209.71,210.59,212.11)+.58f*d.h(216.56,217.13,218.81)+.54f*d.h(220,221,222.5),.77f);
    focus(d.beta.face,.88f,.781f,.17f+.53f*d.h(200.43,201,201.93)+.41f*d.h(203.14,204.86,205.66)
          +.49f*d.h(208.11,209.81,210.8)+.35f*d.h(214,215,215.83)+.56f*d.h(218.49,219.54,221.21),.74f);
    d.a.face.blink=d.h(205.07,205.36,205.78)+d.h(212.41,212.77,213.317);
    d.a.face.wide=.86f*d.w(206.46,206.87,207.52,208.71);
    d.a.face.anger-=.46f*d.a.face.wide;
    d.beta.face.smile=.72f*d.h(205.72,207.24,208.89);d.beta.face.anger-=.47f*d.beta.face.smile;
    d.beta.face.blink=d.h(215.73,216.29,216.78);
    d.beta.face.wide=.53f*d.h(220.59,221.47,222.39);
}
inline void clockNotes(){
    auto hit=[](BrushHit q){
        track.add(q.at,HIT,q.ice?-1:1,q.force,q.ice?(q.arm?RHAND:RBACK):(q.arm?LHAND:LBACK));
    };
    for(auto e:fallHits)hit(e);
    for(auto e:riseHits)hit(e);
    track.add(205.53,SURF,1,.59,LFOOT);
    track.add(206.5,HIT,-1,.91f,RHAND);
    track.add(208,TURN,-1,.85f,RCORE);track.add(209,TAIL,1,.81f,LCORE);
    track.add(210,CAST,-1,.88f,RHAND);track.add(211,TURN,1,.64f,LCORE);
    track.add(212,SURF,-1,.67f,RFOOT);track.add(213,BREAK,1,1.093f,LHAND,{},Y);
    track.add(214,TURN,-1,.44f,RCORE);
    track.add(215,AIR,1,.92f,LFOOT);track.add(216.5,SURF,-1,.91f,RFOOT);
    track.add(222.5,THRUM,0,1.11f,MEET);
}
}
