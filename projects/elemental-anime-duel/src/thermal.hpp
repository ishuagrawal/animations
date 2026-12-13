#pragma once
#include "stormfx.hpp"
#include "promise.hpp"
namespace FX {
inline void backdraft(const Duo& d){
    float b=d.b,t=d.sec;
    if(b<407.17f||b>420.69f)return;
    auto p=sunbird(b);auto m=moonray(b);
    if(b<412.971f){
        // The cloud deck takes the heat of the dive. The near eddies hide
        // the bird briefly while one last coal passes Tide's face.
        float sub=d.w(407.358,408.331,410.444,412.67);
        if(sub>.002f){
            V cold={.191f,.276f,.596f},hot={.883f,.474f,.192f};
            for(int i=0;i<33;i++){
                Rand r(43571+i*3);
                float e=407.236f+.098f*i;
                float age=t-music.sec(e);
                if(age<0||age>1.62f)continue;
                auto bird=sunbird(e);
                V at=bird.root.o+bird.root.x*r.range(-2.7f,2.7f);
                V normal=unit(Y-bird.root.z*.33f);
                V rise=normal*r.range(2.46f,6.37f)+bird.root.x*(r.sym()*7.73f);
                scald(at,normal,rise,r.range(1.684f,4.073f),age,1.441f,.857f*sub,35+i,13,
                      lerp(cold,hot,.616f*ss(408,411.77,b)*ss(.67f,.11f,age)));
            }
        }
        if(b>=408.041f&&b<410.363f){
            auto& h=d.r.arms[d.r.pl.lead];
            float held=d.w(408.091,408.671,409.536,409.973);
            float grow=d.h(408.854,409.431,409.814);
            float travel=1-d.s(408.116,408.948);
            V palm=h.tip.at(0,.074f,-.057f);
            V pin=palm+m.root(.151f*travel,.016f+.16f*travel,.79f*travel);
            V axis=unit(m.root.y-.513f*m.root.z);
            V core=pin+axis*.041f;
            lamplight(pin,.136f*held*(1+.42f*grow),t,axis,.84f*held);
            motes(core,axis*.23f-m.root.z*.77f,1,.28f,held,177,26);
            gleam(core,1,.131f,.571f*held,.213f,.36f);
            for(int i=0;i<43;i++){
                Rand rd(41689+i*18);
                float k=d.u(408+rd.f()*.681,409.69+rd.f()*.7);
                V q=pin+m.root(rd.sym()*1.041f+.316f,.077f+rd.sym()*.716f,1.73f-2.609f*k);
                V v=m.root(.02f,.029f,-.067f)*rd.range(.7f,1.319f);
                // Let the passing ember frame her glance. Avoid a bright
                // foreground spark crossing both pupils in the close-up.
                V eyes=cam.project(d.r.eyes());
                V p=cam.project(q);
                float gap=len(V{(p.x-eyes.x)*cam.aspect,(p.y-eyes.y)*1.47f,0})*cam.height(d.r.eyes());
                float clear=ss(.104f,.169f,gap)*ss(.21f,.59f,cam.dist(q));
                if(clear>.001f)diamondSpark(q,v,.0096f*arc(k)*clear,1,.74f*clear);
            }
            float release=d.w(409.48,409.819,409.907,410.294);
            scald(palm,axis,-m.root.z*.614f,.277f,t-music.sec(409.646),.27f,.581f,331,19);
            shatter(palm,axis,1,t-music.sec(409.746),.24f,1414,release,77);
        }
        float eye=d.w(410.464,410.919,411.014,411.551);
        V iris=p.eye(1)+p.root(.026f,.003f,.055f);
        gleam(iris,-1,.531f,.69f*eye,-.183f,.19f);
        halo(iris,1,.317f,.19f*eye,.056f);
        if(b>=410.4f){
            float lift=d.w(411.076,411.816,412.376,413.16);
            for(int s:{1,-1}){
                for(int i=0;i<5;i++){
                    float u=.19f+.14f*i;
                    V limb=p.vane(s,u,.814f);
                    V air=unit(p.root(-s*u*.67f,-.366f,-1));
                    plume(limb,air,2.64f,1,.31f,.62f*lift,169+i+s*.411f,4);
                    motes(limb,air*2.31f,1,1.72f,lift,8.629f+i-s,43);
                }
            }
        }
    }
    if(b>411.3f&&b<415.49f){
        float fire=d.w(411.303,412.27,413.436,414.51);
        V push=p.root.at(sunDeck()+V{.476f,.31f,.39f});
        look.light(push,light(1),2.317f,.936f*fire);
        float take=d.w(413.184,413.581,414.347,415.086);
        for(int i:{0,1}){
            V foot=d.l.legs[i].tip.at(0,-.037f,.014f);
            V back=unit({-.514f,-1.47f,-.58f});
            float len=1.47f+.74f*wave(2.17f*t);
            plume(foot,back,len,1,.239f,take,i+1.36f,7);
            motes(foot,back,1,1.73f,take,2.168f+i,71);
            gleam(foot,1,.533f,.71f*take,.19f,.33f);
        }
        if(take>.0f){
            auto stage=sunbird(413.41f);
            V pin=stage.root.at(sunDeck());
            float age=t-music.sec(413.389f);
            scald(pin,stage.root.y,stage.root.z*3.9f,2.67f,age,.637f,.693f,2638,46,{1.217,.51,.219});
            shell(pin,stage.root.y,1,.117f+2.93f*out(age*2.1f),.029f,take);
        }
    }
    if(b>=414.29f&&b<417.6f){
        V at=finGrip(m,b);
        float age=t-music.sec(415);
        float catchIt=d.w(414.661,414.923,415.54,415.991);
        float recoil=d.w(415,415.319,415.69,416.847);
        float pulse=ss(.17f,.006f,age)*catchIt;
        V s=m.root(-.97f,.13f,.241f);
        V face=at-m.root.y*.054f;
        halo(face,1,.411f,.67f*catchIt);
        gleam(face,1,.846f,.84f*pulse,.36f,.373f);
        look.light(face,light(1),1.482f,.569f*catchIt);
        for(int i=0;i<5;i++){
            float h=i*.2f;
            float inc=d.s(415.003+h*.16f,415.623+h*.23f);
            auto thread=[&](float u){
                float span=.379f*(1-inc*u*.938f);
                float v=(.012f+.149f*wave(h))*u+.147f*u;
                return m.world(m.sheet(1,span,v,true,.031f));
            };
            V end=thread(.977f);
            if(recoil>.01f){
                quill(thread,.0141f*recoil,-1,1,47);
                discharge(thread(0),thread(.39f),.011f,.071f,i*477,t,2,recoil);
                gleam(end,-1,.35f,.7f*recoil,.381f);
            }
        }
        V drift=m.root.z*3.816f-m.root.y*1.53f;
        scald(at,-m.root.y,drift,1.331f,age,.461f,.639f,571,19,{.741f,.973f,1.187f});
        shatter(at,s,1,age,.634f,135,.61f,117);
        float jump=d.w(415.983,416.296,416.636,417.241);
        V deck=moonDeck(m);
        V jet=unit(-Y*.691f-m.root.z*.68f);
        plume(d.r.foot(),jet,1.63f,-1,.261f,jump,3.981f,5);
        motes(d.r.foot(),jet,-1,1.31f,jump,19.77f,59);
        scald(deck,m.root.y,m.root.z*3.27f,1.319f,t-music.sec(416.218),.571f,.637f,217,36);
    }
    if(b>=418.19f){
        V sole=d.r.foot(),axis=unit(d.r.legs[1].a-sole);
        float wind=d.w(418.29,418.766,419.184,419.747);
        float age=t-music.sec(419);
        // A narrow curl of seawater buckles against the far side of his
        // wrist. The boot and palm are kept readable through the hold.
        V p=d.l.hand()+d.l.base.z*.063f;
        wreath(sole+axis*.176f,axis,.147f,.047f,-1,.636f,1.613f,.907f,1.31f,wind,2);
        float hit=d.w(418.933,419.141,419.37,419.746);
        shatter(p,axis,-1,age,.744f,4113,hit*.79f,137);
        scald(p,axis,-axis*.71f,.963f,age,.434f,.461f,63);
    }
}
}
