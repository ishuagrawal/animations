#pragma once
#include "opening.hpp"
#include "arcs.hpp"
#include "together.hpp"
#include "kinetics.hpp"
#include "footing.hpp"
#include "articulation.hpp"
namespace Score {
#include "press.inc"
inline void prepare(){
    track.notes.clear();prologueNotes();replyNotes();vaultNotes();tidesNotes();shoalNotes();clockNotes();gyreNotes();skyNotes();mirrorNotes();fugueNotes();reboundNotes();skinNotes();prismNotes();oathNotes();circuitNotes();pivotNotes();releaseNotes();dawnNotes();axleNotes();moltNotes();cloudHuntNotes();draftNotes();descentNotes();keyNotes();trillNotes();softNotes();roarNotes();flareNotes();finalExchangeNotes();faultNotes();rescueNotes();sunriseNotes();
    flights.clear();summon();curvedFlights();
    track.sort();
}
inline Duo sample(float t){
    float physical=track.physical(t);
    Duo d;d.init(music.beat(physical));
    if(d.b<32.25f)calls(d);
    else if(d.b<45)approach(d);
    else if(d.b<64.5f)exchange(d);
    else if(d.b<96.5f)counterpoint(d);
    else if(d.b<112.5f)breath(d);
    else if(d.b<145)reprise(d);
    else if(d.b<177)riptide(d);
    else if(d.b<201)chase(d);
    else if(d.b<222.5f)whorl(d);
    else if(d.b<234.86f)gyre(d);
    else if(d.b<251)blueSky(d);
    else if(d.b<264.5f)reflection(d);
    else if(d.b<272.5f){fugue(d);if(d.b>=272.37f){d.realm=RUIN;d.pivot={0,9.173f,0};}}
    else if(d.b<280.5f)rebound(d);
    else if(d.b<288.5f)taut(d);
    else if(d.b<296.5f)prism(d);
    else if(d.b<312.5f)oath(d);
    else if(d.b<325.f)circuit(d);
    else if(d.b<335.f)pivot(d);
    else if(d.b<343)released(d);
    else if(d.b<365)dawn(d);
    else if(d.b<376.441f)cartwheelSky(d);
    else if(d.b<391)molt(d);
    else if(d.b<407)cloudHunt(d);
    else if(d.b<419.153f)updraft(d);
    else if(d.b<427)descent(d);
    else if(d.b<431.36f)keystone(d);
    else if(d.b<439.36f)trill(d);
    else if(d.b<455)pianissimo(d);
    else if(d.b<467)crescendo(d);
    else if(d.b<475)aphelion(d);
    else if(d.b<483)terminus(d);
    else if(d.b<491)fault(d);
    else if(d.b<495)lifeline(d);
    else sunrise(d);
    if(d.b>=64.5f&&d.b<167)counterBalance(d);
    if(d.b<167.f)for(auto a:{&d.a,&d.beta})Footwork(d,*a).lake();
    kinetics(d,t);
    d.close(swivel.at(t));return d;
}
struct Performance {
    Duo d;
    array<Duo,6> previous;
    explicit Performance(float t):d(sample(t)){
        float scale=d.realm==DEEP?.7f:1.f;
        int index=0;
        for(auto& x:previous){
            x=sample(t-(.021f+index*.04f)*scale);
            if(x.realm!=d.realm)x=d;
            ++index;
        }
    }
    Wake motion(bool ice)const{
        Wake w;
        auto& last=ice?previous[0].r:previous[0].l;
        auto& now=ice?d.r:d.l;
        for(int i:{0,1})w.curl[i]=last.pl.pose.arm[i].grip-now.pl.pose.arm[i].grip;
        for(int i=0;i<6;i++){
            auto& prev=previous[i];
            V del=ice?prev.r.core()-d.r.core():prev.l.core()-d.l.core();
            float weight=ss(.03,.58,len(del));
            w.pull[i]=unit(del)*weight*1.29f;
        }
        return w;
    }
};
struct Event {
    Cue cue;
    V p,dir;
    float sec;
    int seed;
};
vector<Event> events;
inline void record(){
    prepare();events.clear();
    swivel.trace(sample,music.sec(507));
    for(auto& f:flights){
        f.o=sample(music.sec(f.start)).point(f.from);
        if(f.to!=FIXED)f.end=sample(music.sec(f.finish)).point(f.to);
    }
    int seed=107;
    for(auto& cue:track.notes){
        float t=cue.sec();Duo d=sample(t);V p=d.point(cue.where)+cue.p;
        V v=cue.dir;
        if(len2(v)<.001f){
            v=cue.color==0?X:(cue.color==1?d.l.base.z:d.r.base.z);
        }
        if(cue.kind==STEP&&d.realm==COURT){p.y=0;}
        events.push_back({cue,p,unit(v),t,seed++});
    }
}
}
