#pragma once
#include "camera.hpp"
namespace Score {
inline pair<float,float> edit(float t,float aspect){
    film.set(t,aspect);
    Duo d=sample(t);
    Director shot(d,film.b);shot.scene();
    return {music.sec(shot.start),music.sec(shot.end)};
}
// These logs are derived from final IK solutions, including all stage turns.
// They drive the stereo sound mix and allow the edit to be tested without a GPU.
inline void report(const string& dest,float aspect,int fps){
    const char* labels[]={"bell","step","call","air","ring","hit","break","dive","surf","cast","thrum","crack","tail","turn","wing","chime"};
    std::ofstream f(dest+"/events.csv"),a(dest+"/positions.csv"),s(dest+"/edit.csv");
    if(!f||!a||!s)throw std::runtime_error("Cannot write audit data");
    f.setf(std::ios::fixed);a.setf(std::ios::fixed);s.setf(std::ios::fixed);
    f.precision(5);a.precision(5);s.precision(5);
    f<<"beat,time,kind,color,power,point,x,y,z,pan,depth,realm,shot,hands,ltf,rft,lef,ref,legh,legr,sx,sy\n";
    auto error=[](const Rig& p,bool ankle=false){
        float e=0;
        for(int i:{0,1})e=max(e,(ankle?p.legs:p.arms)[i].reachError*(ankle?p.pl.ankles:p.pl.hands)[i].amount);
        return e;
    };
    for(auto& event:events){
        film.set(event.sec,aspect);
        Duo d=sample(event.sec);camera(d);auto c=event.cue;
        auto& l=d.l;auto& r=d.r;
        V p=event.p,q=cam.project(p);
        f<<c.b<<','<<event.sec<<','<<labels[c.kind]<<','<<c.color<<','<<c.force<<','<<c.where<<','<<p.x<<','<<p.y<<','<<p.z<<','
            <<clamp((q.x-.5f)*1.8f,-1.f,1.f)<<','<<q.z<<','<<int(d.realm)<<','<<film.id<<','<<len(l.hand()-r.hand())<<','
            <<len(l.foot()-r.hand())<<','<<len(r.foot()-l.hand())<<','<<error(l)<<','<<error(r)<<','<<error(l,true)<<','<<error(r,true)<<','<<q.x<<','<<q.y<<'\n';
    }
    a<<"id,sec,b,shot,realm";
    for(auto word:{"l","r","left","right","lf","rf","lh","rh","le","re","lb","rb","eye","aim"})
        a<<','<<word<<"x,"<<word<<"y,"<<word<<"z";
    a<<",h,fov,dl,dr,pl,pr,la,ra,lt,rt,ld,rd,dist\n";
    s<<"shot,frame,start,end,beat,endbeat,realm\n";
    std::ofstream m(dest+"/foley.csv"),flying(dest+"/flights.csv");
    m<<"sec,b,shot,realm,color,pan,range,charge,mouth,wind";
    for(auto pt:{"body","palm","other","boot","heel","head","screen","toward"})m<<','<<pt<<"x,"<<pt<<"y,"<<pt<<"z";
    m<<"\n";
    m.setf(std::ios::fixed);m.precision(5);
    flying<<"start,stop,power,color,pan0,pan1,distance\n";
    for(auto& f:flights){
        auto pan=[&](float at){
            float t=music.sec(at);film.set(t,aspect);Duo d=sample(t);camera(d);
            return clamp(1.8f*(cam.project(at==f.start?f.o:f.end).x-.5f),-1.f,1.f);
        };
        flying<<music.sec(f.start)<<','<<music.sec(f.finish)<<','<<f.power<<','<<f.side<<','<<pan(f.start)<<','<<pan(f.finish)<<','<<len(f.end-f.o)<<'\n';
    }
    int last=-1;
    for(int j=0;j<int(std::round(fps*music.times.back()));j++){
        float t=float(j)/fps;
        film.set(t,aspect);
        Duo d=sample(t);
        Director c(d,film.b);c.scene();cam.solve(aspect);
        if(c.shot!=last){
            s<<c.shot<<','<<j<<','<<music.sec(c.start)<<','<<music.sec(c.end)<<','<<c.start<<','<<c.end<<','<<d.realm<<'\n';
            last=c.shot;
        }
        auto &l=d.l,&r=d.r;
        a<<j<<','<<t<<','<<film.b<<','<<film.id<<','<<int(d.realm);
        for(auto pos:{cam.project(l.eyes()),cam.project(r.eyes()),cam.project(l.core()),cam.project(r.core()),
            cam.project(l.foot()),cam.project(r.foot()),cam.project(l.hand()),cam.project(r.hand()),
            l.eyes(),r.eyes(),l.core(),r.core(),cam.eye,cam.aim}){
            if(!std::isfinite(pos.x+pos.y+pos.z))throw std::runtime_error("invalid projection");
            a<<','<<pos.x<<','<<pos.y<<','<<pos.z;
        }
        for(auto& person:{l,r}){
            auto &pl=person.pl;V screen=cam.project(person.core());
            float fire=max(pl.pose.arm[0].charge,pl.pose.arm[1].charge);
            m<<t<<','<<film.b<<','<<film.id<<','<<d.realm<<','<<(pl.ice?-1:1)<<','<<clamp((screen.x-.5f)*1.9f,-1.f,1.f)
             <<','<<len(cam.eye-person.core())<<','<<fire<<','<<pl.face.mouth<<','<<pl.pose.wind;
            for(V q:{person.core(),person.hand(),person.hand(0),person.foot(),person.foot(0),person.head.o,cam.ax.x,cam.ax.z})m<<','<<q.x<<','<<q.y<<','<<q.z;
            m<<'\n';
        }
        auto near=[&](const Rig& p){
            float m=min(len(cam.eye-p.head.o)-.145f,len(cam.eye-p.core())-.22f);
            for(int i:{0,1})for(auto h:{p.arms[i],p.legs[i]})for(auto pt:{h.a,h.b,h.c,(h.b+h.c)*.5f,(h.a+h.b)*.5f})m=min(m,len(pt-cam.eye)-.088f);
            return m;
        };
        a<<','<<cam.height(cam.aim)<<','<<cam.fov<<','<<near(l)<<','<<near(r)<<','<<error(l)<<','<<error(r)<<','<<error(l,true)<<','<<error(r,true)
         <<','<<min(l.foot().y,l.foot(0).y)<<','<<min(r.foot().y,r.foot(0).y)<<','<<dot(l.head.z,unit(cam.eye-l.eyes()))<<','
         <<dot(r.head.z,unit(cam.eye-r.eyes()))<<','<<len(r.core()-l.core())<<'\n';
    }
}
}
