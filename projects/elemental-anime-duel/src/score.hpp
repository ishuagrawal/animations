#pragma once
#include "movement.hpp"
#include "world.hpp"

namespace Score {
enum Kind { BELL, STEP, CALL, AIR, RING, HIT, BREAK, DIVE, SURF, CAST, THRUM, CRACK, TAIL, TURN, WING, CHIME };
enum Point { FIXED, LHAND, RHAND, LBACK, RBACK, LFOOT, RFOOT, LHEEL, RHEEL, LROOT, RROOT, LCORE, RCORE, MEET, EYESL, EYESR };
struct Cue {
    float b;
    Kind kind;
    int color;  // +1 sun, -1 tide, 0 both
    float force;
    Point where=FIXED;
    V p{};
    V dir{};
    float sec()const{return music.sec(b);}
};
struct Track {
    vector<Cue> notes;
    void add(float b,Kind type,int color,float gain,Point where=FIXED,V p={},V dir={}){
        notes.push_back({b,type,color,gain,where,p,dir});
    }
    void sort(){std::stable_sort(notes.begin(),notes.end(),[](const Cue& a,const Cue& b){return a.b<b.b;});}
    // A narrow speed ramp gives hard contacts time to read without changing
    // the distance between musical cues or the sampling rate of the sound.
    float physical(float t)const{
        float r=t;
        for(auto& cue:notes){
            if(cue.kind!=HIT&&cue.kind!=BREAK&&cue.kind!=CRACK)continue;
            float d=t-cue.sec();
            float mass=ss(.51f,1.41f,cue.force);
            float span=d<0?.049f+.057f*mass:.082f+.046f*mass;
            if(fabsf(d)>span)continue;
            float slow=(.512f+.377f*mass)*(d<0?.924f:1.f);
            // A vault borrows speed from the moving fin. The whole wing
            // keeps travelling during the grip so the swing can read.
            if(cue.b==415.f)slow*=.363f;
            r-=slow*d*ss(span,(d<0?.164f:.261f)*span,fabsf(d));
        }
        return r;
    }
} track;
struct Target {
    float beat,radius;
    Point from,to;
};
struct Duo {
    float b,sec,turn=0,bank=0;
    Player a,beta;
    Rig l,r;
    Setting realm=COURT;
    V pivot{};
    float trackEyes=.64f;
    V center()const{return (l.core()+r.core())*.5f;}
    V point(Point pt)const{
        switch(pt){
            case LHAND:return l.hand();
            case RHAND:return r.hand();
            case LBACK:return l.hand(0);
            case RBACK:return r.hand(0);
            case LFOOT:return l.foot();
            case RFOOT:return r.foot();
            case LHEEL:return l.foot(0);
            case RHEEL:return r.foot(0);
            case LROOT:return l.waist.o;
            case RROOT:return r.waist.o;
            case LCORE:return l.core();
            case RCORE:return r.core();
            case EYESL:return l.eyes();
            case EYESR:return r.eyes();
            case MEET:return (l.hand()+r.hand())*.5f;
            default:return {};
        }
    }
    void place(float left,float right,float y1=0,float y2=0,float z1=0,float z2=0){
        a.origin={left,y1,z1};beta.origin={right,y2,z2};
    }
    void distance(float dist,float midpoint=0){place(midpoint-dist,midpoint+dist);}
    float s(float start,float end)const{return ss(start,end,b);}
    float u(float start,float end)const{return ramp(start,end,b);}
    float h(float start,float top,float end)const{return pulse(start,top,end,b);}
    float w(float start,float top,float hold,float end)const{return band(start,top,hold,end,b);}
    void poses(Pose left,Pose right){a.pose=left;beta.pose=right;}
    void meet(V p,float k,int hl=1,int hr=1,float gap=.042f){
        if(k<=.001f)return;
        a.hands[hl]={p-X*gap,k};beta.hands[hr]={p+X*gap,k};
    }
    void strike(bool ice,V p,float k,int arm=1){
        if(k<=.001f)return;
        (ice?beta:a).hands[arm]={p,k};
    }
    void boot(bool ice,V p,float k,int foot=1){
        if(k<=.001f)return;
        (ice?beta:a).ankles[foot]={p,k};
    }
    void init(float beat){
        b=beat;sec=music.sec(b);
        a.ice=false;beta.ice=true;
        a.angle.y=90;beta.angle.y=-90;
        a.flow={.18f,.34f,-1.17f};beta.flow={-.43f,.41f,-1.1f};
        distance(1.5f);poses(Move::set(false,b),Move::set(true,b));
        a.face.anger=.74f;beta.face.anger=.54f;
        a.face.stress=.23f;beta.face.stress=.13f;
    }
    void close(const array<BendPlane,2>& guide={}){
        // Mirror the fire fighter so both leading limbs are on the near side.
        a.flip();
        std::swap(a.support[0],a.support[1]);std::swap(a.hands[0],a.hands[1]);std::swap(a.ankles[0],a.ankles[1]);
        Ax orbit=basis(turn*DEG).roll(bank*DEG);
        for(Player* p:{&a,&beta}){
            p->origin=pivot+orbit(p->origin);
            if(bank!=0)p->parent=orbit;else p->angle.y+=turn;
            for(auto pins:{p->hands,p->ankles})for(int i=0;i<2;i++){
                auto& pin=pins[i];pin.p=pivot+orbit(pin.p);
            }
            if(p->clasp.amount>0)p->clasp.p=orbit(p->clasp.p);
            if(p->lookAt.amount>0)p->lookAt.p=pivot+orbit(p->lookAt.p);
        }
        if(a.lookAt.amount==0)a.lookAt={beta.origin+Y*1.33f,trackEyes};
        if(beta.lookAt.amount==0)beta.lookAt={a.origin+Y*1.33f,trackEyes};
        l.solve(a,guide[0]);r.solve(beta,guide[1]);
    }
};
struct ActionKey {float at;Pose value;float slope=.0f;};
#include "balance.inc"
inline Pose chain(float b,std::initializer_list<ActionKey> keys){
    auto p=keys.begin();if(b<=p->at)return p->value;
    for(auto q=p+1;q!=keys.end();p=q++){
        if(b>q->at)continue;
        float x=ramp(p->at,q->at,b);
        return phrase(p,keys.begin(),keys.end(),x);
    }
    return p->value;
}
struct CurveKey {float at,value,slope=0;};
inline float curve(float b,std::initializer_list<CurveKey> keys){
    auto p=keys.begin();if(b<=p->at)return p->value;
    for(auto q=p+1;q!=keys.end();p=q++){
        if(b>q->at)continue;
        float u=ramp(p->at,q->at,b),length=q->at-p->at;
        return herm(p->value,q->value,p->slope*length,q->slope*length,u);
    }
    return p->value;
}
inline Pose woundUp(bool ice){
    Pose p=Move::rear(ice);
    std::swap(p.arm[0],p.arm[1]);p.arm[0]=p.arm[0].mirror();p.arm[1]=p.arm[1].mirror();
    p.chest={21,37,11};p.hips={11,9,2};p.head={6,-4,6};
    return p;
}
inline void focus(Expression& e,float anger,float teeth,float mouth,float power=0){
    e.anger=anger;e.teeth=teeth;e.mouth=mouth;e.flare=power;e.stress=teeth*.72f+anger*.16f;
}
}
