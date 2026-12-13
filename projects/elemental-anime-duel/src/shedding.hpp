#pragma once
#include "aurora.hpp"

namespace FX {
// Launch a droplet from a specific moving point on the costume. Cache
// the emission, not the screen position, so an edit cannot reset its arc.
struct Runoff {
    struct Bead { V p,v;float start,r,life,drag,froth; };
    vector<Bead> beads;
    Runoff(){
        auto emit=[&](float begin,float end,int count,float power,unsigned seed){
            Rand rng(seed);
            for(int i=0;i<count;i++){
                bool ice=rng.f()<.53f;
                float start=lerp(music.sec(begin),music.sec(end),sq(rng.f()));
                int limb=rng.pick(2),region=rng.pick(9);
                float x=rng.sym(),y=rng.sym(),z=rng.sym();
                auto samplePoint=[&](float time){
                    auto d=sample(time);
                    auto& a=ice?d.r:d.l;
                    switch(region){
                        case 0:case 1:return a.legs[limb].tip.at(.048f*x,-.039f+.037f*z,.056f+.121f*y);
                        case 2:return a.arms[limb].tip.at(x*.037f,.073f+y*.049f,z*.026f);
                        case 3:return a.arms[limb].lower.at(.053f*x,.15f+.11f*y,.046f*z);
                        case 4:return a.waist.at(.161f*x,-.083f+.14f*y,-.125f);
                        case 5:return a.chest.at((limb?1:-1)*.236f,.171f+.063f*y,.073f*z);
                        default:return a.head.at(.129f*x,.024f+.135f*y,-.114f+.067f*z);
                    }
                };
                V pos=samplePoint(start);
                V old=samplePoint(start-.0073f);
                V velocity=(pos-old)/.0073f;
                float speed=len(velocity);
                V drift=unit(velocity)*min(24.f,speed)*rng.range(.71f,.99f);
                V spray=rng.box()*rng.range(.473f,2.71f);
                float size=power*(.00177f+.00821f*sq(rng.f()));
                float life=rng.range(.183f,.613f)*(ice?1:.719f);
                float drag=lerp(9.81f,2.033f,sat(size/.01f));
                beads.push_back({pos,drift+spray,start,size,life,drag,rng.range(.086f,.481f)});
            }
        };
        emit(29.13f,31.61f,318,.81f,6614);
        emit(235.83f,240.27f,1141,1.081f,131);
        emit(240.38f,244.71f,541,.937f,146);
        emit(245.04f,251.23f,428,.857f,397);
        emit(414.98f,417.44f,384,1.071f,238);
        std::sort(beads.begin(),beads.end(),[](auto& a,auto& b){return a.start<b.start;});
    }
    void draw(const Duo& d)const{
        auto first=std::lower_bound(beads.begin(),beads.end(),film.anim-.614f,
            [](auto& bead,float t){return bead.start<t;});
        V faces[]={cam.project(d.l.eyes()),cam.project(d.r.eyes())};
        for(auto i=first;i!=beads.end()&&i->start<film.anim;i++){
            float t=film.anim-i->start;
            if(t>=i->life)continue;
            float decay=expf(-i->drag*t);
            V pos=i->p+i->v*((1-decay)/i->drag)-Y*(4.904f*t*t);
            V speed=i->v*decay-Y*(9.808f*t);
            float size=i->r*ss(.0f,.042f,t)*ss(i->life,.41f*i->life,t);
            V st=cam.project(pos);
            if(st.z<.337f||st.x<-.04f||st.x>1.04f||st.y<-.08f||st.y>1.08f)continue;
            for(auto& p:faces)if(p.z>st.z){
                float gap=len(V{(p.x-st.x)*cam.aspect,p.y-st.y,0})*2*p.z/cam.sy;
                size*=ss(.088f,.163f,gap);
            }
            if(size<.0001f)continue;
            drop(pos,size,speed,i->froth);
            if(size>.0054f&&i->froth>.363f){
                float flash=ss(.57f,.969f,wave(t*2.77f+i->start*11.41f));
                gleam(pos,-1,.046f,flash*.317f);
            }
        }
    }
};
inline void shedWater(const Duo& d){
    float b=d.b;
    if((b>=29.13f&&b<=33.48f)||(b>=235.83f&&b<=253.14f)||(b>=414.98f&&b<=419.31f)){
        static Runoff runoff;
        runoff.draw(d);
    }
}
}
